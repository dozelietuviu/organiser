/* Organiser: the shopping list and the pantry.
   Stock is Have / Low / Out. Only a few things are counted: freezer meat, cat food, bin bags, prepped foods, and
   anything you switch to "Count it". Uncounted lines have qty null; amounts are never made up.
   The list is one list from three sources: planned plates, things marked Low / Out, and what you add yourself.
   Ticking an item puts it in the pantry straight away and in "In the basket" (untick = everything back as it was).
   Loaded before app.js; only functions here. */
'use strict';

// ---------- stock ----------
const counted = f => { const p = S.pantry[f.id] || {}; return p.count ?? (countLow(f) != null || isPrepped(f) || ((p.place || f.place) === 'Freezer' && suOf(f).su === 'g')); };
// keeps every line in shape: counted lines have a number, the others only have / low / out
function tidyStock() {
  for (const [id, p] of Object.entries(S.pantry)) {
    const f = foodById(id); if (!f) continue;
    if (!counted(f)) { if (p.qty != null) { p.have = p.have !== false && p.qty > 0; p.qty = null; } }
    else if (p.qty == null) p.qty = p.have === false ? 0 : defaultQty(f);
    else if (!p.qty && !p.mark && (p.buys || []).length) p.mark = 'out'; // used up: goes on the list
  }
}
// 26 Dec 2026: amounts were guessed (a full pack on every ✓) and drifted, so items went missing from the list.
// The old numbers stay in S.archive. "Low" is kept only where you marked it or it's an always-in-the-house item.
function stockV3() {
  if (S.stockV3) return; S.stockV3 = 1;
  (S.archive ||= {}).pantryAmounts = JSON.parse(JSON.stringify(S.pantry));
  for (const [id, p] of Object.entries(S.pantry)) { const f = foodById(id); if (!f || counted(f) || p.mark) continue;
    const lv = stockLevel(f); if (lv === 'out' && (isAlways(f) || (p.buys || []).length)) p.mark = 'out'; else if (lv === 'low' && isAlways(f)) p.mark = 'low'; }
  S.basket = []; tidyStock(); save();
}
// bought or found at home: g grams for counted lines
function gotIt(f, g) {
  const id = pid(f.id), h = foodById(id), p = S.pantry[id] ||= { place: h.place || 'Cupboard', have: false };
  logStock(id, 'buys'); delete p.mark; delete p.snooze; delete p.wait; p.qty = counted(h) ? (p.have === false ? 0 : p.qty || 0) + (g || defaultQty(h)) : null; p.have = true;
}
// eating or packing takes counted things down (freezer meat, prepped foods); dir -1 puts them back.
// A cooked food comes off the raw one unless there is cooked stock of its own
function eatStock(items, dir = 1) {
  for (const i of items || []) {
    let f = foodById(i.foodId), g = i.g; const raw = rawOf(f); if (raw && !(S.pantry[f.id] || {}).qty) { g *= f.buyAs.ratio; f = raw; }
    const h = f && foodById(pid(f.id)), p = h && S.pantry[h.id]; if (!p || p.qty == null || !counted(h)) continue;
    p.qty = Math.max(0, r1(p.qty - g * dir)); if (!p.qty) { p.have = false; p.mark = 'out'; logStock(h.id, 'outs'); } else if (dir < 0) { p.have = true; if (p.mark === 'out') delete p.mark; }
  }
}
// cooking for two is off for now: its snacks stay in the data and out of the lists
const FOR_TWO = 'Partner snacks';

// ---------- aisles ----------
const AISLES = ['Fruit & veg', 'Bread', 'Meat & fish', 'Dairy & eggs', 'Cupboard', 'Snacks', 'Drinks', 'Frozen', 'Home & care', 'Cat', 'Other'];
function aisleOf(name, f, cat) {
  if (f && f.aisle) return f.aisle; const n = String(name).toLowerCase(), c = cat || (f && f.cat) || '';
  if (c === 'Cat' || /\bcat\b/.test(n)) return 'Cat';
  if (['Household', 'Beauty'].includes(c) || /paper|clean|soap|shampoo|bulb|batter|sponge|foil|detergent/.test(n) && !f) return 'Home & care';
  if (c === 'Drinks' || /juice|\bcola\b|coffee|\btea\b|\bwine\b|\bbeer\b|\bwater\b/.test(n) && !/tuna/.test(n)) return 'Drinks';
  if (/frozen|green bean|edamame|shrimp|ice cream|dumpling|cepelin/.test(n)) return 'Frozen';
  if (/tinned|tuna|paste|sauce|powder|peanut|dried|\boil\b|vinegar|crumbs|pickles|kimchi/.test(n)) return 'Cupboard';
  if (/chicken|beef|pork|mince|turkey|\bham\b|bacon|sausage|salmon|\bfish\b|liver|prawn|steak/.test(n)) return 'Meat & fish';
  if (/bread|baguette|\bbuns?\b|tortilla|\bwraps?\b/.test(n)) return 'Bread';
  if (/\beggs?\b|milk|yogh?urt|skyr|cheese|butter|cream|feta|gouda|parmesan|mozzarella|mascarpone|sūrelis|kefir|halloumi/.test(n)) return 'Dairy & eggs';
  if (/potato|broccoli|spinach|cabbage|pepper|onion|garlic|ginger|banana|avocado|carrot|mushroom|tomato|cucumber|rocket|dill|beetroot|lemon|lime|apple|berr|salad|lettuce|courgette|aubergine|herb|parsley|coriander|mint|basil|chives|tofu|hummus|mango|kiwi|peach/.test(n)) return 'Fruit & veg';
  if (c === 'Snacks' || c === FOR_TWO || /crisps|chocolate|cracker|biscuit|cookie|dessert/.test(n)) return 'Snacks';
  return f ? 'Cupboard' : 'Other';
}

// ---------- the list ----------
const shopSpan = () => S.settings.shopSpan || 7;
const shopDays = () => Array.from({ length: shopSpan() }, (_, i) => addDays(today(), i));
const nKey = s => String(s).trim().toLowerCase();
const buyText = x => { const g = x.packs ? x.packs * x.f.packG : x.g; const { su, g: u } = suOf(x.f); return su === 'g' ? (x.packs > 1 ? `${x.packs} × ${stockText(x.f, x.f.packG)}` : stockText(x.f, g)) : stockText(x.f, Math.max(1, Math.ceil(g / u - .05)) * u); };
// Low and out go on the list by themselves only for what's always at home, for things that aren't ingredients, and
// for ingredients a planned plate needs. Any other ingredient that's out just waits on its shelf
function shopItems() {
  const need = new Set(Object.keys(planNeed(shopDays())).flatMap(id => { const f = foodById(id), r = rawOf(f); return r ? [pid(id), pid(r.id)] : [pid(id)]; }));
  const m = new Map(), t = today(), skip = S.shopSkip || {};
  const put = (name, o) => { const k = nKey(name); if ((skip[k] || '') > t && !o.x) return; const e = m.get(k); if (!e) m.set(k, { k, name, why: [], ...o, aisle: aisleOf(name, o.f, o.x && o.x.cat), shop: o.f ? shopOf(o.f) : 'Lidl' }); else { e.f ||= o.f; e.x ||= o.x; e.qty ||= o.qty; e.g ||= o.g; e.cost ||= o.cost; } if (o.w) m.get(k).why.push(o.w); };
  for (const x of shoppingNeeds()) put(sn(x.f), { f: x.f, g: x.packs ? x.packs * x.f.packG : x.g, qty: buyText(x), cost: x.cost || 0, w: 'planned plates' });
  for (const f of S.foods) { const p = S.pantry[f.id]; if (f.hidden || f.cat === FOR_TWO || !p || p.wait || !(isAlways(f) || p.mark && (p.mark === 'soon' || !onKind(f) || need.has(f.id)))) continue; const lv = stockLevel(f); if (lv) put(sn(f), { f, cost: f.price || 0, w: lv === 'low' ? 'running low' : 'run out' }); }
  for (const x of S.extras || []) put(xName(x), { x, f: S.foods.find(f => x.key && (f.key || f.id) === x.key), qty: x.qty > 1 ? `× ${x.qty}` : '', cost: (x.price || 0) * x.qty, w: 'added by you' });
  return [...m.values()].sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name));
}
const basket = () => (S.basket = (S.basket || []).filter(b => Date.now() - b.t < 12 * 36e5));
function shopTick(it) {
  if (it.shop === 'Maxima') (S.shopTrip ||= {}).Maxima = today();
  const id = it.f && pid(it.f.id), p = id && S.pantry[id], x = (S.extras || []).filter(e => nKey(xName(e)) === it.k);
  basket().push({ t: Date.now(), k: it.k, name: it.name, qty: it.qty || '', id: id || '', p: p ? JSON.stringify(p) : '', x });
  if (it.f && (p || it.f.kind !== 'item')) gotIt(it.f, it.g);
  S.extras = (S.extras || []).filter(e => !x.includes(e)); save();
}
function shopUntick(b) { if (b.id) { if (b.p) S.pantry[b.id] = JSON.parse(b.p); else delete S.pantry[b.id]; } S.extras = [...(S.extras || []), ...b.x]; S.basket = S.basket.filter(y => y !== b); save(); }
function shopAdd(text, f) {
  const m = String(text).trim().match(/^(?:(\d{1,2})\s*[x×]?\s+)?(.+?)(?:\s*[x×]\s*(\d{1,2}))?$/); if (!m || !m[2]) return false;
  const name = m[2], q = +(m[1] || m[3] || 1); f ||= S.foods.find(y => !y.hidden && nKey(sn(y)) === nKey(name)) || S.foods.find(y => !y.hidden && nKey(y.name) === nKey(name));
  const nm = f ? sn(f) : name[0].toUpperCase() + name.slice(1), old = (S.extras ||= []).find(x => nKey(xName(x)) === nKey(nm));
  if (old) old.qty = Math.max(old.qty, q); else S.extras.push({ id: uid(), ...(f ? { key: f.key || f.id } : {}), name: nm, qty: q, cat: (f && f.cat) || (f ? 'Food' : 'Misc'), price: (f && f.price) || 0 });
  if (S.shopSkip) delete S.shopSkip[nKey(nm)]; save(); return true;
}
// what the plan and the house need and the app believes is at home: a quick look in the cupboard before you go
function shopCheckList() {
  const need = planNeed(shopDays()); prepExpand(need);
  const seen = new Set(), out = [], add = (f, g) => { const h = foodById(pid(f.id)); if (!h || counted(h) || h.hidden || !S.pantry[h.id] || stockLevel(h) || seen.has(sn(h))) return; seen.add(sn(h)); out.push({ f: h, g }); };
  for (const x of needsToList(need, true)) add(x.f, x.packs > 1 ? buyText(x) : '');
  for (const f of S.foods) if (isAlways(f) && f.cat !== FOR_TWO) add(f);
  return out.sort((a, b) => AISLES.indexOf(aisleOf(sn(a.f), a.f)) - AISLES.indexOf(aisleOf(sn(b.f), b.f)));
}
function shopCheck() {
  const list = shopCheckList(), miss = new Set();
  const body = dialog(`<h2>Look in the kitchen</h2><p class="muted small">Your plates need these and they should be at home. Tap what's missing or not enough.</p>
    ${AISLES.map(a => { const l = list.map((x, i) => [x, i]).filter(([x]) => aisleOf(sn(x.f), x.f) === a); return l.length ? `<h3>${a}</h3><div class="chips">${l.map(([x, i]) => `<button type="button" class="chip" data-miss="${i}">${esc(sn(x.f))}${x.g ? `&nbsp;<span class="muted">${esc(x.g)}</span>` : ''}</button>`).join('')}</div>` : ''; }).join('')}`,
  () => { miss.forEach(i => setStock(list[i].f, 'out')); toast(miss.size ? `${miss.size} added to the list` : 'All there ✓'); }, 'Done');
  $$('[data-miss]', body).forEach(b => b.onclick = () => { const i = +b.dataset.miss; miss.has(i) ? miss.delete(i) : miss.add(i); b.classList.toggle('on', miss.has(i)); });
}
function shopItemDialog(it) {
  const f = it.f, x = it.x;
  const body = dialog(`<h2>${esc(it.name)}</h2><p class="muted small">On the list: ${it.why.join(', ')}</p>
    ${x ? `<label>How many</label><div class="row"><button type="button" class="mini" id="siM">−</button><b class="qty" id="siQ">${x.qty}</b><button type="button" class="mini" id="siP">+</button></div>` : ''}
    <label>Aisle</label><select name="aisle">${AISLES.map(a => `<option ${a === it.aisle ? 'selected' : ''}>${a}</option>`).join('')}</select>
    ${f ? `<label>Shop</label><select name="shop">${SHOPS.map(s => `<option ${s === it.shop ? 'selected' : ''}>${s}</option>`).join('')}</select>` : ''}
    <div class="row wrap gap">${f ? '<button type="button" class="mini" id="siHave">I have it</button>' : ''}<button type="button" class="mini" id="siSkip">${x && it.why.length === 1 ? 'Remove' : 'Skip this week'}</button></div>`, b => {
    if (b.aisle.value !== it.aisle) { if (f) { f.aisle = b.aisle.value; f.edited = true; } else if (x) x.cat = { Cat: 'Cat', 'Home & care': 'Household', Drinks: 'Drinks', Snacks: 'Snacks' }[b.aisle.value] || x.cat; } if (x) x.qty = q; if (f && b.shop.value !== it.shop) (S.shops ||= {})[foodKey(f)] = b.shop.value; });
  let q = x ? x.qty : 1; const show = n => { q = Math.max(1, Math.min(99, n)); $('#siQ', body).textContent = q; };
  if (x) { $('#siM', body).onclick = () => show(q - 1); $('#siP', body).onclick = () => show(q + 1); }
  const act = (id, msg, fn) => { const b = $(id, body); if (b) b.onclick = () => { const s = snap(); fn(); save(); closeDlg(); render(); toast(msg, s); }; };
  const drop = () => { S.extras = (S.extras || []).filter(e => nKey(xName(e)) !== it.k); };
  act('#siHave', 'Marked as at home', () => { drop(); if (S.pantry[pid(f.id)]) setStock(foodById(pid(f.id)), 'ok'); else gotIt(f); });
  act('#siSkip', `${it.name} off the list`, () => { drop(); if (it.why.some(w => w !== 'added by you')) (S.shopSkip ||= {})[it.k] = addDays(today(), 7); });
}
function shopView() {
  cardsIntoPantry(); tidyStock();
  const items = UI.shopL = shopItems(), bk = basket(), chk = shopCheckList().length, soon = runOutSoon().filter(x => x.f.cat !== FOR_TWO && !items.some(i => i.k === nKey(sn(x.f)))).slice(0, 8), list1 = items.filter(i => i.shop !== 'Maxima' && i.shop !== 'IKI'), due = maximaDue(), fresh = freshMissing(items), total = list1.reduce((a, i) => a + (i.cost || 0), 0), noP = list1.filter(i => !i.cost).length;
  const groups = AISLES.map(a => [a, items.map((it, i) => [it, i]).filter(([it]) => it.aisle === a && list1.includes(it))]).filter(([, l]) => l.length);
  const other = s => items.map((it, i) => [it, i]).filter(([it]) => it.shop === s), mx = other('Maxima'), iki = other('IKI'), soonMx = mx.filter(([it]) => it.why.includes('planned plates')), openMx = due <= today() || soonMx.length > 0;
  const mxCard = mx.length ? `<details class="card fold" id="mxBox" ${UI.mxOpen ?? openMx ? 'open' : ''}><summary><span class="row"><b class="grow">Maxima</b><span class="muted small">${mx.length} · ${due <= today() ? 'time for a trip' : `trip from ${fmtDay(due)}`}</span></span></summary>${due > today() && soonMx.length ? `<p class="muted small">A plate this week needs ${soonMx.map(([it]) => esc(it.name.toLowerCase())).join(', ')}. Go earlier, or move it to IKI under ⋯.</p>` : ''}<ul class="list">${mx.map(([it, i]) => buyRow(it, i)).join('')}</ul></details>` : '';
  const ikiCard = iki.length ? `<div class="card"><h2>IKI</h2><ul class="list">${iki.map(([it, i]) => buyRow(it, i)).join('')}</ul></div>` : '';
  return `<div class="searchbar"><input id="xt" placeholder="Add anything, e.g. 2 milk" autocomplete="off" enterkeyhint="done" aria-label="Add to the list"><button class="primary" id="xa">Add</button></div><div class="chips" id="xs" hidden></div>
  <div class="row spanrow"><span class="muted small grow">Plates to shop for</span><div class="seg">${[[1, 'Today'], [3, '3 days'], [7, 'Week']].map(([n, l]) => `<button data-span="${n}" class="${shopSpan() === n ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  ${chk || fresh ? `<div class="card lines">${chk ? lineLink('id="shopChk"', 'Check the kitchen first', `${chk} should be at home`) : ''}${fresh ? lineLink('id="shopFresh"', 'Nothing fresh planned', 'pick some') : ''}</div>` : ''}
  <div class="card shoplist">${list1.length ? `<div class="row"><h2 class="grow">Lidl <span class="muted small">${list1.length} to buy</span></h2>${total ? `<span class="muted small">≈ ${eur(total)}${noP ? ` + ${noP} without a price` : ''}</span>` : ''}<button class="mini ghost" id="shopSend">Send</button></div>
    ${groups.map(([a, l]) => `<h3>${a}</h3><ul class="list">${l.map(([it, i]) => buyRow(it, i)).join('')}</ul>`).join('')}`
    : `<div class="center empty"><div class="h">Nothing to buy at Lidl</div><p class="muted small">Everything for ${shopSpan() === 1 ? 'today' : shopSpan() === 3 ? 'the next 3 days' : 'this week'} is at home.</p></div>`}</div>
  ${mxCard}${ikiCard}
  ${bk.length ? `<details class="card fold" ${UI.basketOpen ? 'open' : ''} id="bkBox"><summary><span class="row"><b class="grow">In the basket</b><span class="muted small">${bk.length} · in the pantry ✓</span></span></summary><ul class="list">${bk.map((b, i) => `<li class="buy done"><button class="buytap" data-untick="${i}"><i class="tickbox on"></i><span class="grow">${esc(b.name)}</span></button></li>`).join('')}</ul></details>` : ''}
  ${soon.length ? `<div class="card"><h2>Probably running low</h2><p class="muted small">Going by how long they usually last. Tap to add.</p><div class="chips">${soon.map(({ f }) => `<button class="chip" data-soon="${f.id}">${esc(sn(f))}</button>`).join('')}</div></div>` : ''}
  <details class="card fold" id="regBox" ${UI.regOpen ? 'open' : ''}><summary><span class="row"><b class="grow">Regulars</b><span class="muted small">tap to add</span></span></summary>
    ${regCats().map(([c, l]) => `<h3>${esc(c)}</h3><div class="chips">${l.map(r => `<button class="chip ${items.some(i => i.k === nKey(r.name)) ? 'on' : ''}" data-reg="${esc(r.key)}">${esc(r.name)}</button>`).join('')}</div>`).join('')}</details>`;
}
const buyRow = (it, i) => `<li class="buy"><button class="buytap" data-tick="${i}"><i class="tickbox"></i><span class="grow">${esc(it.name)}<span class="why">${[it.qty, ...it.why.filter(w => w !== 'added by you' && (w !== 'planned plates' || !it.qty))].filter(Boolean).map(esc).join(' · ')}</span></span></button><button class="icon" data-more="${i}" aria-label="Options for ${esc(it.name)}">⋯</button></li>`;
function bindShop(v) {
  const inp = $('#xt', v), sug = $('#xs', v), again = () => { render(); const x = $('#xt'); if (x) x.focus(); };
  const add = () => { if (shopAdd(inp.value)) again(); };
  $('#xa', v).onclick = add; inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  inp.oninput = () => { const q = fold(inp.value.replace(/^\d+\s*[x×]?\s*/, '')).trim(), seen = new Set(), l = q.length < 2 ? [] : S.foods.filter(f => !f.hidden && fold(sn(f)).split(/\s+/).some(w => w.startsWith(q)) && !seen.has(sn(f)) && seen.add(sn(f))).slice(0, 6);
    sug.hidden = !l.length; sug.innerHTML = l.map(f => `<button class="chip" data-sg="${f.id}">${esc(sn(f))}</button>`).join('');
    $$('[data-sg]', sug).forEach(b => b.onclick = () => { const f = foodById(b.dataset.sg), n = inp.value.match(/^\d+/); shopAdd(`${n ? n[0] + ' ' : ''}${sn(f)}`, f); again(); }); };
  $$('[data-span]', v).forEach(b => b.onclick = () => { S.settings.shopSpan = +b.dataset.span; save(); render(); });
  $$('[data-tick]', v).forEach(b => b.onclick = () => { const it = UI.shopL[+b.dataset.tick]; b.closest('li').classList.add('done'); $('.tickbox', b).classList.add('on'); b.disabled = true; shopTick(it); setTimeout(() => { if (page() === 'shop') render(); }, 260); });
  $$('[data-untick]', v).forEach(b => b.onclick = () => { shopUntick(basket()[+b.dataset.untick]); render(); });
  $$('[data-more]', v).forEach(b => b.onclick = () => shopItemDialog(UI.shopL[+b.dataset.more]));
  $$('[data-soon]', v).forEach(b => b.onclick = () => { const f = foodById(b.dataset.soon); if (onKind(f) && !isAlways(f)) shopAdd(sn(f), f); else { S.pantry[f.id].mark = 'soon'; save(); } render(); });
  $$('[data-reg]', v).forEach(b => b.onclick = () => { const r = allRegulars().find(x => x.key === b.dataset.reg), ex = (S.extras || []).find(x => xName(x) === r.name); if (ex) { S.extras = S.extras.filter(x => x !== ex); save(); } else shopAdd(r.name, foodById(r.id)); render(); });
  for (const [id, k] of [['#mxBox', 'mxOpen'], ['#regBox', 'regOpen'], ['#bkBox', 'basketOpen']]) { const d = $(id, v); if (d) d.addEventListener('toggle', () => UI[k] = d.open); }
  const c = $('#shopChk', v); if (c) c.onclick = shopCheck; const fr = $('#shopFresh', v); if (fr) fr.onclick = freshDialog;
  const s = $('#shopSend', v); if (s) s.onclick = async () => { const text = [...AISLES.map(a => [a, UI.shopL.filter(i => i.aisle === a && !['Maxima', 'IKI'].includes(i.shop))]), ...['Maxima', 'IKI'].map(s => [s, UI.shopL.filter(i => i.shop === s)])].filter(([, l]) => l.length).map(([h, l]) => `${h}\n${l.map(i => `- ${i.name}${i.qty ? ` (${i.qty})` : ''}`).join('\n')}`).join('\n\n');
    try { if (navigator.share) await navigator.share({ title: 'Shopping list', text }); else { await navigator.clipboard.writeText(text); toast('List copied ✓'); } } catch {} };
}

// ---------- pantry ----------
const NEXT_LV = { '': 'low', low: 'out', out: 'ok' };
// ingredients and things you make are pictures, the rest are names
const youMake = f => onShelf(f) && !levelOf(f) && (f.kind === 'recipe' || isPrepped(f));
// ingredients have a shelf by kind. Snacks without a level stay with the other food
const onKind = f => onShelf(f) && !youMake(f) && (!!levelOf(f) || f.cat !== 'Snacks');
const onTile = f => onKind(f) || youMake(f);
// the parts of the pantry under the ingredient shelves
const REST = ['Other food', 'Drinks', 'Household'];
const restOf = f => f.cat === 'Drinks' || (f.kind !== 'item' && foodLook(f).grp === 'drink') ? 'Drinks' : f.kind === 'item' || (f.cat && !['Food', 'Snacks'].includes(f.cat)) || /^cat\b|\bcat (dry|wet|food|litter)|shampoo|soap|toothpaste/i.test(sn(f)) || /bath|clean/i.test((S.pantry[f.id] || {}).place || '') ? 'Household' : 'Other food';
const onList = f => (UI.listK || new Set()).has(nKey(sn(f)));
const listKeys = () => { const l = shopItems(); UI.listK = new Set(l.map(i => i.k)); return l.length; };
// one part of the pantry: what's at home first, then what's out
function stockCard(title, l, order) {
  if (!l.length) return ''; const x = [...l].sort(order), at = x.filter(f => stockLevel(f) !== 'out'), off = x.filter(f => stockLevel(f) === 'out'), box = y => `<div class="${onTile(y[0]) ? 'shelf' : 'chips'}">${y.map(stockChip).join('')}</div>`, part = (h, y) => y.length ? `<h3 class="outhead">${h}</h3>${box(y)}` : '', make = youMake(l[0]);
  return `<div class="card" data-grp><div class="row"><h2 class="grow">${title}</h2><span class="muted small">${at.length} of ${x.length} at home</span></div>${at.length ? box(at) : ''}${part(make ? 'Out, make more' : 'Out', off)}</div>`;
}
function stockChip(f) {
  const lv = stockLevel(f), p = S.pantry[f.id], stale = isPrepped(f) && prepStale(f), c = counted(f) && lv !== 'out' ? stockText(f, p.qty) : '';
  if (onTile(f)) return shelfTile(f, `data-st="${f.id}"`, stale ? 'past its date' : [c, lv].filter(Boolean).join(' · '));
  return `<button class="chip stock ${lv ? 'st-' + lv : ''}" data-st="${f.id}" data-n="${esc(fold(sn(f)))}">${esc(sn(f))}${stale ? '<small>past its date</small>' : c || lv ? `<small>${[c, lv === 'out' && onList(f) ? 'on list' : lv].filter(Boolean).join(' · ')}</small>` : ''}</button>`;
}
function pantryView() {
  cardsIntoPantry(); tidyStock();
  const all = Object.keys(S.pantry).map(foodById).filter(f => f && !f.hidden && f.cat !== FOR_TWO), by = (a, b) => sn(a).localeCompare(sn(b)), buy = listKeys(), wait = waiting().length;
  const shelf = all.filter(onKind), use = shelfOrder(), made = all.filter(youMake), rest = all.filter(f => !onTile(f));
  return `<div class="searchbar"><input id="pq" placeholder="Find in the pantry" autocomplete="off" aria-label="Find in the pantry"><button id="addP">Add</button><button id="pEdit" class="${UI.pantryEdit ? 'primary' : ''}">${UI.pantryEdit ? 'Done' : 'Edit'}</button></div>
  ${wait && !UI.pantryEdit ? `<div class="card"><div class="row"><div class="grow"><div class="h">Go through your ingredients</div><div class="muted small">${wait} are new. They stay off the shopping list until you've done this once.</div></div><button class="primary" id="lvChk">Start</button></div></div>` : ''}
  <p class="muted small hint">${UI.pantryEdit ? 'Tap a food to change how it\'s bought, its shop or its place, to add it to the list or to remove it.' : `Tap to change: at home, low, out. ${lvIco('ess')} always at home, goes on the list by itself. ${lvIco('hard')} hard to get. Everything else is bought when a plate needs it.`}</p>
  ${KINDS.map(([k, l]) => stockCard(l, shelf.filter(f => kindOf(f) === k), use)).join('')}
  ${stockCard('You make these', made, by)}
  ${REST.map(g => stockCard(g, rest.filter(f => restOf(f) === g), by)).join('')}
  <div class="card lines">${lineLink('id="toList"', 'Shopping list', `${buy} to buy`)}</div>`;
}
function countDialog(f) {
  const p = S.pantry[f.id], { su, g } = suOf(f), low = countLow(f);
  dialog(`<h2>${esc(sn(f))}</h2><label>How much is there${su === 'g' ? ', g' : ` (${esc(plural(su, 2))})`}?</label><input name="n" inputmode="decimal" value="${p.qty > 0 ? r1(p.qty / g) : ''}">${low != null ? `<p class="muted small">Goes on the list under ${low}.</p>` : ''}`, b => {
    const n = num(b.n.value) * g; if (!(n >= 0)) return false; if ((p.mark || p.have === false) && n > 0) logStock(f.id, 'buys'); p.qty = n; p.have = n > 0; delete p.mark; if (!n) { p.mark = 'out'; logStock(f.id, 'outs'); } if (isPrepped(f) && n > 0 && prepStale(f)) p.made = today(); });
}
function bindPantry(v) {
  $('#addP', v).onclick = () => pantryAdd();
  $('#pEdit', v).onclick = () => { UI.pantryEdit = !UI.pantryEdit; render(); };
  $('#toList', v).onclick = () => go('shop');
  $('#pq', v).oninput = e => { const q = fold(e.target.value).trim(); $$('[data-st]', v).forEach(b => b.hidden = !!q && !b.dataset.n.includes(q)); $$('[data-grp]', v).forEach(c => c.hidden = !!q && !$('[data-st]:not([hidden])', c)); };
  const lc = $('#lvChk', v); if (lc) lc.onclick = levelsCheck;
  const tap = {}, bind = b => b.onclick = () => {
    const f = foodById(b.dataset.st), p = S.pantry[f.id]; if (UI.pantryEdit) return pantryEdit(f); if (counted(f)) return countDialog(f);
    const k = NEXT_LV[stockLevel(f)], s = tap[f.id];
    // tapped round again within a minute: put the line back exactly, so a wrong tap doesn't teach a wrong rhythm
    if (k === 'ok' && s && Date.now() - s.t < 6e4) { S.pantry[f.id] = JSON.parse(s.p); delete tap[f.id]; } else { if (!s || Date.now() - s.t >= 6e4) { if (!stockLevel(f)) tap[f.id] = { t: Date.now(), p: JSON.stringify(p) }; else delete tap[f.id]; } setStock(f, k); }
    save(); const buy = listKeys(), n = document.createElement('div'); n.innerHTML = stockChip(f); const c = n.firstChild; b.replaceWith(c); drawPlates(c.parentNode); bind(c); c.focus({ preventScroll: true });
    const t = $('#toList .state', v); if (t) t.textContent = `${buy} to buy`; };
  $$('[data-st]', v).forEach(bind);
}
function pantryEdit(f, isAdd) {
  const old = S.pantry[f.id], p = old || { place: f.place || 'Cupboard', have: true }, { su, g } = suOf(f), cnt = old ? counted(f) : false, a0 = aisleOf(sn(f), f), ing = onShelf(f) && !youMake(f), lv0 = levelOf(f) || (ing ? 'often' : '');
  const body = dialog(`<h2>${isAdd ? 'Add to pantry' : 'Edit'}</h2><label>Name</label><input name="nm" value="${esc(sn(f))}">
    <div class="row"><div class="grow"><label>Kept in</label><select name="place">${PLACES.map(s => `<option ${s === p.place ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="grow"><label>Shop aisle</label><select name="aisle">${AISLES.map(s => `<option ${s === a0 ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
    <div class="row"><div class="grow"><label>Buy it</label><select name="lvl">${(ing || lv0 && lv0 !== 'ess' ? LEVELS : [LEVELS[0], ['', 'When I mark it']]).map(([v, l]) => `<option value="${v}" ${v === lv0 ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="grow"><label>Shop</label><select name="shop">${SHOPS.map(s => `<option ${s === shopOf(f) ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
    <label class="tick"><input type="checkbox" name="cnt" ${cnt ? 'checked' : ''}> Count how much is left</label>
    <div id="cntBox"><div class="grid3"><div><label>How much</label><input name="amt" inputmode="decimal" value="${r1((p.qty ?? defaultQty(f)) / g)}"></div><div><label>Counted in</label><input name="su" value="${esc(su)}" placeholder="g, bag, pc"></div><div><label>g in one</label><input name="sug" inputmode="decimal" value="${g}"></div></div></div>
    ${old ? `<p class="muted small">${lastsTxt(old)}</p>` : ''}
    ${isAdd ? '' : '<div class="row wrap gap"><button type="button" class="mini" id="listP">Add to the list</button><button type="button" class="mini" id="macP">Nutrition</button><button type="button" class="del mini" id="rmP">Remove</button></div>'}`, b => {
    if (b.lvl.value !== lv0) setLevel(f, b.lvl.value); if (b.shop.value !== shopOf(f)) (S.shops ||= {})[foodKey(f)] = b.shop.value;
    const nm = b.nm.value.trim(); if (nm && nm !== sn(f)) { if (f.gname) f.gname = nm; else f.name = f.sname = nm; f.edited = true; }
    if (b.aisle.value !== a0) { f.aisle = b.aisle.value; f.edited = true; }
    const q = S.pantry[f.id] = Object.assign(old || { have: true }, { place: b.place.value }); if (b.cnt.checked !== counted(f)) q.count = b.cnt.checked;
    if (b.cnt.checked) { const nsu = b.su.value.trim() || 'g', ng = nsu === 'g' ? 1 : num(b.sug.value) || 1; if (nsu !== su || ng !== g) { f.su = nsu; f.suG = ng; f.edited = true; }
      const n = num(b.amt.value) * ng; if (old && old.have === false && n > 0) logStock(f.id, 'buys'); q.qty = n; q.have = n > 0; if (n > 0) delete q.mark; }
    else q.qty = null;
    if (isAdd) { delete q.mark; q.have = true; logStock(f.id, 'buys'); }
  }, isAdd ? 'Add' : 'Save');
  const show = () => $('#cntBox', body).hidden = !body.cnt.checked; body.cnt.onchange = show; show();
  const lp = $('#listP', body); if (lp) lp.onclick = () => { const u = snap(); shopAdd(sn(f), f); closeDlg(); render(); toast(`${sn(f)} is on the list`, u); };
  const mp = $('#macP', body); if (mp) mp.onclick = () => foodDialog(f, false, () => render());
  const rm = $('#rmP', body); if (rm) rm.onclick = () => { const s = snap(); delete S.pantry[f.id]; save(); closeDlg(); render(); toast(`${sn(f)} removed`, s); };
}
