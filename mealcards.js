/* Organiser: Food › Meals. Browse and search meal cards, open one to read it, cook it, log it or plan it;
   edit it in one short window. The rarely used fields sit in folded sections.
   Ingredients: type, tap, done. The amount starts at what you usually use of that food in your other cards.
   Loaded before app.js; only functions here. */
'use strict';

// 26 Dec 2026: a clean start. All meal cards, "every day" presets and planned meals step aside into S.archive.cleared
// (Meals › Old meals brings single ones back). Pantry lines that only existed because of a card go too.
function freshCardsV1() {
  if (S.freshCards) return; S.freshCards = 1; S.preShake = S.dinnerV2 = 1;
  const t = today(), plan = {}, gone = {};
  for (const [d, p] of Object.entries(S.plan || {})) if (d >= t) { plan[d] = p; if (p.plates) S.plan[d] = { plates: p.plates }; else delete S.plan[d]; }
  for (const [id, p] of Object.entries(S.pantry)) { const f = foodById(id); if (f && p.have === false && !p.mark && !isAlways(f) && !f.regular && !isPrepped(f) && !(p.buys || []).length) { gone[id] = p; delete S.pantry[id]; } }
  (S.archive ||= {}).cleared = { date: t, cards: S.cards, fixed: { ...S.settings.fixed }, plan, pantry: gone };
  S.cards = []; S.settings.fixed = {}; save();
}
const oldCards = () => (((S.archive || {}).cleared || {}).cards || []).filter(c => !S.cards.some(x => x.id === c.id));
const cardMiss = c => { const s = new Set(); return myItems(c).map(i => foodById(i.foodId)).filter(f => f && !pantryHas(f.id) && !s.has(sn(f)) && s.add(sn(f))); };
const CARD_LABEL = { Meal: 'Lunch & dinner', Extra: 'Extras', Dessert: 'Desserts' };
function cardRow(c) {
  const x = cardTotals(c), m = cardMiss(c), have = !m.length || (isBatch(c) && c.batch.left > 0);
  return `<li data-open="${c.id}" data-n="${esc(fold(c.name + ' ' + c.items.map(i => { const f = foodById(i.foodId); return f ? sn(f) : ''; }).join(' ')))}"><div class="grow">${esc(c.name)}<div class="muted small">${r0(x.kcal)} kcal · P ${r0(x.p)} g${S.settings.fixed[c.slot] === c.id ? ' · every day' : ''}${c.backup ? ' · freezer backup' : ''}</div></div><span class="small ${have ? 'good' : 'muted'}">${isBatch(c) && c.batch.left > 0 ? `${r1(c.batch.left)} left` : have ? 'all in' : m.length === 1 ? `no ${esc(sn(m[0]).toLowerCase())}` : `${m.length} missing`}</span></li>`;
}
function mealsView() {
  const types = CARD_TYPES.filter(t => (partnerOn() || !JONAS_ONLY.includes(t)) && S.cards.some(c => c.slot === t)), f = UI.cardF || 'all';
  const live = S.cards.filter(c => !c.arch && types.includes(c.slot)), list = live.filter(c => f === 'all' ? true : f === 'now' ? !cardMiss(c).length || (isBatch(c) && c.batch.left > 0) : c.slot === f);
  const grp = (f === 'all' || f === 'now' ? types : [f]).map(t => [t, list.filter(c => c.slot === t).sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.name.localeCompare(b.name))]).filter(([, l]) => l.length);
  const ks = upcomingCooks(), prep = S.foods.filter(x => x.kind === 'recipe' || isPrepped(x)).sort((a, b) => !!b.prep - !!a.prep || a.name.localeCompare(b.name));
  return `<div class="searchbar"><input id="cq" placeholder="Find a meal or ingredient" autocomplete="off" aria-label="Find a meal or ingredient"><button class="primary" id="newCard">New</button></div>
  ${live.length ? `<div class="chips scroller">${[['all', 'All'], ['now', 'Can make now'], ...types.map(t => [t, CARD_LABEL[t] || t])].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-cf="${k}">${l}</button>`).join('')}</div>` : ''}
  <div class="card">${grp.length ? grp.map(([t, l]) => `<div data-grp>${grp.length > 1 ? `<h3>${CARD_LABEL[t] || t}</h3>` : ''}<ul class="list tap">${l.map(cardRow).join('')}</ul></div>`).join('') : `<div class="center empty"><div class="h">${f === 'now' ? 'Nothing complete right now' : 'No meals yet'}</div><p class="muted small">${f === 'now' ? 'Check the pantry, or pick a meal and add what\'s missing to the list.' : 'Tap New to add your first one. Name, ingredients, done.'}</p></div>`}</div>
  <div class="card lines">
    ${ks.length ? lineRow('cooks', 'Coming up', `${ks.length} to cook`, false, `<ul class="list tap">${ks.map((k, i) => `<li data-upc="${i}"><div class="grow">${esc(k.c.name)}<div class="muted small">${cookLabel(k)}</div></div><span class="muted small">×${r1(k.mult)}</span></li>`).join('')}</ul>`) : ''}
    ${lineRow('prepped', 'Prepped foods', `${prep.length}`, false, `<p class="muted small">Things you make in bulk and use in meals: marinated eggs, cooked buckwheat, sauces.</p><ul class="list tap">${prep.map(x => `<li data-rec="${x.id}"><div class="grow">${esc(x.name)}<div class="muted small">${x.prep ? `${DOWS[x.prep.day]} · keeps ${x.prep.keeps || '?'} days` : 'recipe'}</div></div><span class="muted small">${x.prep ? (pantryQty(x.id) > 0 && pantryQty(x.id) < 1e9 ? esc(stockText(x, pantryQty(x.id))) : 'none left') : ''}</span></li>`).join('')}</ul><button class="mini" id="newRec">New prepped food</button>`)}
    ${oldCards().length ? lineRow('oldcards', 'Old meals', `${oldCards().length} put away`, false, `<ul class="list">${oldCards().slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => `<li><div class="grow">${esc(c.name)}</div><button class="mini ghost" data-back="${c.id}">Bring back</button></li>`).join('')}</ul>`) : ''}
    ${lineLink('id="foods"', 'All foods', `${S.foods.filter(x => !x.hidden).length}`)}
    ${lineLink('id="pasteCards"', 'Paste meals from Claude', '')}</div>
  ${S.cards.length > 4 ? reviewCard() : ''}`;
}
function bindMeals(v) {
  $('#newCard', v).onclick = () => cardDialog({ items: [], stars: 3, slot: CARD_TYPES.includes(UI.cardF) ? UI.cardF : 'Meal' });
  $$('[data-cf]', v).forEach(b => b.onclick = () => { UI.cardF = b.dataset.cf; render(); });
  $$('[data-back]', v).forEach(b => b.onclick = () => { const u = snap(), c = oldCards().find(x => x.id === b.dataset.back); S.cards.push(JSON.parse(JSON.stringify(c))); save(); render(); toast(`${c.name} is back`, u); });
  $('#cq', v).oninput = e => { const w = fold(e.target.value).trim().split(/\s+/).filter(Boolean); $$('[data-open]', v).forEach(li => li.hidden = !w.every(x => li.dataset.n.includes(x))); $$('[data-grp]', v).forEach(g => g.hidden = !$('[data-open]:not([hidden])', g)); };
  $$('[data-open]', v).forEach(li => li.onclick = () => cardView(cardById(li.dataset.open)));
  $$('[data-edit]', v).forEach(li => li.onclick = () => cardDialog(cardById(li.dataset.edit)));
  const ks = upcomingCooks(); $$('[data-upc]', v).forEach(li => li.onclick = () => { const k = ks[+li.dataset.upc]; recipeView(k.c, k.mult, cookLabel(k), k.pair); });
  $$('[data-rec]', v).forEach(li => li.onclick = () => recipeDialog(foodById(li.dataset.rec)));
  $('#newRec', v).onclick = () => newPrepped(); $('#foods', v).onclick = foodsList; $('#pasteCards', v).onclick = pasteCardsDialog; bindLines(v);
}
// ---------- one meal: read, cook, log, plan ----------
const PLAN_FIELD = { Breakfast: ['bfast'], Snack: ['snack'], Meal: ['lunch', 'home'] };
function cardView(c) {
  const x = cardTotals(c), miss = cardMiss(c), plan = partnerOn() ? null : PLAN_FIELD[c.slot];
  const opts = isBatch(c) ? [[c.batch.serv, `Whole batch (${c.batch.serv})`], [1, '1 serving']] : [[1, '1 portion'], [2, '2'], [4, '4']];
  const ing = m => `<ul class="list">${(isSplit(c) ? myItems(c) : c.items).map(i => { const f = foodById(i.foodId); return f ? `<li><div class="grow">${esc(sn(f))}</div>${pantryHas(f.id) ? '' : '<span class="small muted">not at home</span>'}<b>${amountText(f, r0(i.g * m))}</b></li>` : ''; }).join('')}</ul>`;
  const body = dialog(`<div class="row"><h2 class="grow">${esc(c.name)}</h2><button type="button" class="mini ghost" id="cvEdit">Edit</button></div>
    <p class="muted small">${r0(x.kcal)} kcal · P ${r0(x.p)} · C ${r0(x.c)} · F ${r0(x.f)} · Fib ${r0(x.fib)}${isBatch(c) ? ' per serving' : ''}${c.prep ? ` · ${c.prep} min` : ''}</p>
    <div class="row wrap gap"><button type="button" class="primary" id="cvLog">Log it</button>${plan ? '<button type="button" id="cvPlan">Plan it</button>' : ''}${isSplit(c) && partnerOn() ? '<button type="button" id="cvBoth">Cook for both</button>' : ''}${miss.length ? `<button type="button" id="cvMiss">Add ${miss.length} missing to list</button>` : ''}</div>
    <div id="cvDays" hidden></div>
    <div class="row ingh"><h3 class="grow">Ingredients</h3><div class="chips">${opts.map(([m, l], i) => `<button type="button" class="chip ${i ? '' : 'on'}" data-rm="${m}">${l}</button>`).join('')}</div></div><div id="cvIng">${ing(opts[0][0])}</div>
    ${c.method ? `<h3>Method</h3><p class="method">${esc(c.method)}</p>` : ''}${c.note ? `<p class="muted small">${esc(c.note)}</p>` : ''}`, null);
  $$('[data-rm]', body).forEach(b => b.onclick = () => { $$('[data-rm]', body).forEach(y => y.classList.toggle('on', y === b)); $('#cvIng', body).innerHTML = ing(+b.dataset.rm); });
  $('#cvEdit', body).onclick = () => cardDialog(c);
  $('#cvLog', body).onclick = () => { UI.day = today(); logCardDialog(c); };
  const bo = $('#cvBoth', body); if (bo) bo.onclick = () => recipeView(c, 1, 'For both', [1, partnerPortion(c, 'Dinner')]);
  const ms = $('#cvMiss', body); if (ms) ms.onclick = () => { miss.forEach(f => shopAdd(sn(f), foodById(pid(f.id)))); closeDlg(); render(); toast(`${miss.length} on the shopping list ✓`); };
  const pl = $('#cvPlan', body); if (pl) pl.onclick = () => { const box = $('#cvDays', body); box.hidden = !box.hidden; if (box.innerHTML) return;
    box.innerHTML = plan.map(k => `<h3>${{ bfast: 'Breakfast', snack: 'Snack', lunch: 'Lunch', home: 'Dinner' }[k]}</h3><div class="chips">${Array.from({ length: 7 }, (_, i) => addDays(today(), i)).map((d, i) => `<button type="button" class="chip ${(S.plan[d] || {})[k] === c.id ? 'on' : ''}" data-pd="${k}|${d}">${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DOW(d)}</button>`).join('')}</div>`).join('');
    $$('[data-pd]', box).forEach(b => b.onclick = () => { const [k, d] = b.dataset.pd.split('|'), p = dayPlan(d), on = p[k] === c.id; if (on) delete p[k]; else p[k] = c.id; save(); $$(`[data-pd="${b.dataset.pd}"]`, box).forEach(y => y.classList.toggle('on', !on)); }); };
  $('#dlg').addEventListener('close', () => render(), { once: true });
}
// ---------- ingredients editor (meal cards and prepped foods) ----------
const usualG = id => { const n = {}; for (const c of S.cards) if (!isBatch(c)) for (const i of c.items) if (i.foodId === id) n[i.g] = (n[i.g] || 0) + 1; const b = Object.entries(n).sort((x, y) => y[1] - x[1])[0], f = foodById(id) || {}; return b ? +b[0] : f.unitG || 100; };
const itemRow = (it, ex, parts) => { const f = foodById(it.foodId); return f ? `<div class="item"><span class="grow">${esc(sn(f))}</span><input type="hidden" name="fid" value="${f.id}"><input name="g" inputmode="decimal" class="gin" value="${it.g || ''}" aria-label="Grams of ${esc(sn(f))}"><span class="muted small">g</span><button type="button" class="icon rm" aria-label="Remove ${esc(sn(f))}">✕</button>${parts ? (partnerOn() ? partSel(it.part) : `<input type="hidden" name="part" value="${it.part || ''}">`) : ''}</div>` : ''; };
const itemsEditor = (items, ex, parts) => `<div id="items" ${parts ? 'data-parts="1"' : ''}>${items.map(it => itemRow(it, ex, parts)).join('')}</div>
  <input id="addItem" placeholder="Add an ingredient" autocomplete="off" enterkeyhint="search" aria-label="Add an ingredient"><div id="addRes"></div>${parts && partnerOn() ? '<p class="muted xs">Your portion is everything except carb and sauce.</p>' : ''}`;
const readItems = body => $$('.item', body).map(r => { const p = $('[name=part]', r); return Object.assign({ foodId: $('[name=fid]', r).value, g: num($('[name=g]', r).value) }, p && p.value ? { part: p.value } : {}); }).filter(i => i.foodId && i.g > 0);
function bindItems(body, ex, onChange) {
  const box = $('#items', body), q = $('#addItem', body), res = $('#addRes', body), parts = !!box.dataset.parts;
  const wire = () => { $$('.rm', box).forEach(b => b.onclick = () => { b.closest('.item').remove(); onChange(); }); $$('select,input', box).forEach(i => i.oninput = onChange); };
  const add = f => { box.insertAdjacentHTML('beforeend', itemRow({ foodId: f.id, g: usualG(f.id) }, ex, parts)); q.value = ''; res.innerHTML = ''; wire(); box.dispatchEvent(new Event('added')); onChange(); const g = $$('.item', box).pop().querySelector('[name=g]'); g.focus(); g.select(); };
  const show = () => { const t = q.value.trim(), w = fold(t).split(/\s+/).filter(Boolean); if (!w.length) { res.innerHTML = ''; return; }
    const uses = id => S.cards.filter(c => c.items.some(i => i.foodId === id)).length;
    const l = S.foods.filter(f => f.id !== ex && f.kind !== 'item' && !f.hidden && w.every(x => fold(sn(f) + ' ' + f.name).includes(x))).sort((a, b) => fold(sn(b)).startsWith(w[0]) - fold(sn(a)).startsWith(w[0]) || uses(b.id) - uses(a.id)).slice(0, 6);
    res.innerHTML = `<ul class="list tap">${l.map(f => `<li data-ai="${f.id}"><div class="grow">${esc(sn(f))}<div class="muted small">${f.name !== sn(f) ? esc(f.name) + ' · ' : ''}${r0(f.kcal)} kcal · P ${r1(f.p)} per 100 g</div></div></li>`).join('')}</ul>
      <details class="newfood"><summary class="small">New food: ${esc(t)}</summary><div class="grid3"><div><label>kcal /100 g</label><input id="nfK" inputmode="decimal"></div><div><label>Protein</label><input id="nfP" inputmode="decimal"></div><div><button type="button" class="mini" id="nfAdd">Add</button></div></div></details>`;
    $$('[data-ai]', res).forEach(li => li.onclick = () => add(foodById(li.dataset.ai)));
    $('#nfAdd', res).onclick = () => { const f = { id: uid(), kind: 'food', name: t[0].toUpperCase() + t.slice(1), kcal: num($('#nfK', res).value), p: num($('#nfP', res).value), c: 0, f: 0, fib: 0, unit: '', unitG: 0, packG: 0, shop: 'Lidl', place: 'Cupboard', brand: '' }; if (!f.kcal) { toast('Add the kcal from the label'); return; } S.foods.push(f); add(f); }; };
  q.oninput = show; wire(); onChange();
}
// ---------- edit ----------
function cardDialog(c) {
  const isNew = !c.id, bt0 = isBatch(c), fold_ = (t, st, html, open) => `<details class="sdet" ${open ? 'open' : ''}><summary><span class="grow">${t}</span><span class="muted small">${st}</span></summary>${html}</details>`;
  const body = dialog(`<h2>${isNew ? 'New meal' : 'Edit meal'}</h2>
    <label>Name</label><input name="name" value="${esc(c.name || '')}" placeholder="e.g. Peanut chilli noodles">
    <input type="hidden" name="slot" value="${esc(c.slot || 'Meal')}"><div class="chips" id="slotC">${CARD_TYPES.filter(t => partnerOn() || !JONAS_ONLY.includes(t) || t === c.slot).map(t => `<button type="button" class="chip ${t === (c.slot || 'Meal') ? 'on' : ''}" data-sl="${t}">${CARD_LABEL[t] || t}</button>`).join('')}</div>
    <h3 id="ihead">Ingredients</h3>${itemsEditor(c.items || [], undefined, !bt0)}
    <p class="sum" id="sum"></p>
    ${fold_('Method', c.method ? 'added' : c.prep ? c.prep + ' min' : 'optional', `<label>Minutes</label><input name="prep" inputmode="numeric" value="${c.prep || ''}" placeholder="25"><label>Steps</label><textarea name="method" rows="5" placeholder="1. Fry the chicken">${esc(c.method || '')}</textarea><label>Note</label><input name="note" value="${esc(c.note || '')}">`)}
    ${fold_('Cook in a batch', bt0 ? `${c.batch.serv} servings` : 'off', `<input type="hidden" name="kind" value="${bt0 ? 'batch' : 'plate'}"><label class="tick"><input type="checkbox" id="kindT" ${bt0 ? 'checked' : ''}> One dish with several servings (soup, pie, stew)</label>
      <div id="bbox"><div class="grid3"><div><label>Servings</label><input name="serv" inputmode="numeric" value="${bt0 ? c.batch.serv : ''}" placeholder="4"></div><div><label>Cooked, g</label><input name="ckg" inputmode="decimal" value="${(c.batch || {}).cookedG || ''}"></div><div><label>In stock</label><input name="left" inputmode="decimal" value="${(c.batch || {}).left || ''}"></div></div><p class="muted small">Weigh the whole dish once after cooking, so you can log by plate weight. The list uses servings in stock first.</p></div>`, bt0)}
    <div id="jbox">${fold_(`Cook for ${PN()} too`, c.partner ? 'on' : 'off', `<label class="tick"><input type="checkbox" name="partner" ${c.partner ? 'checked' : ''}> Add a ${PN()} portion</label><div id="jkbox"><label>${PN()} portion, kcal</label><input name="jk" inputmode="numeric" value="${c.partnerKcal || ''}" placeholder="${S.settings.partnerDinner}"><p class="muted small" id="jsum"></p></div>`)}</div>
    ${fold_('Planning', c.lunch ? 'lunch' : c.home ? 'dinner' : c.backup ? 'freezer backup' : 'optional', `<div id="rolebox"><label>Use it for</label><select name="role"><option value="">Lunch or dinner</option><option value="lunch" ${c.lunch ? 'selected' : ''}>Lunch only</option><option value="home" ${c.home ? 'selected' : ''}>Dinner at home</option><option value="backup" ${c.backup ? 'selected' : ''}>Freezer backup for late nights</option></select></div>
      <label class="tick" id="fixbox"><input type="checkbox" name="fixed" ${S.settings.fixed[c.slot] === c.id && c.id ? 'checked' : ''}> Eat this every day</label>
      <label>Stars</label><select name="stars">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${n === (c.stars || 3) ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select>
      <label>Prep the day before (becomes a chore)</label><div class="row"><input name="ahead" class="grow" value="${esc(c.ahead || '')}" placeholder="e.g. Make 4 yoghurt jars"><select name="aheadDay" class="dow">${DOWS.map((d, i) => `<option value="${i}" ${(c.aheadDay ?? 6) === i ? 'selected' : ''}>${d}</option>`).join('')}</select></div>`)}
    ${isNew ? '' : '<div class="row wrap gap"><button type="button" class="mini" id="dupCard">Duplicate</button><button type="button" class="del mini" id="delCard">Delete</button></div>'}`, b => {
    const items = readItems(b); if (!b.name.value.trim() || !items.length) { toast('Add a name and ingredients'); return false; }
    const o = isNew ? { id: uid() } : c, bt = b.kind.value === 'batch' && num(b.serv.value) > 0, sl = b.slot.value, was = c.slot;
    if (b.kind.value === 'batch' && !bt) { toast('How many servings does it make?'); return false; }
    o.batch = bt ? { serv: num(b.serv.value), cookedG: num(b.ckg.value) || 0, left: num(b.left.value) || 0 } : undefined;
    Object.assign(o, { ahead: b.ahead.value.trim(), aheadDay: +b.aheadDay.value, name: b.name.value.trim(), slot: sl, stars: +b.stars.value, items, partner: b.partner.checked && sl === 'Meal', partnerKcal: num(b.jk.value) || 0, prep: num(b.prep.value) || 0, long: num(b.prep.value) >= 60 || (!!c.long && !num(b.prep.value)), method: b.method.value.trim(), note: b.note.value.trim() });
    const role = sl === 'Meal' ? b.role.value : ''; o.home = role === 'home' || undefined; o.lunch = role === 'lunch' || undefined; o.backup = role === 'backup' || undefined;
    if (isNew) S.cards.push(o);
    if (!isNew || b.fixed.checked) { for (const k in S.settings.fixed) if (S.settings.fixed[k] === o.id && (k === was || k === sl)) delete S.settings.fixed[k]; if (b.fixed.checked && sl !== 'Meal') S.settings.fixed[sl] = o.id; }
    cardsIntoPantry(); toast('Meal saved ✓');
  });
  const upd = () => {
    const bt = body.kind.value === 'batch', sv = num(body.serv.value) || 0; $('#bbox', body).hidden = !bt; $('#ihead', body).textContent = bt ? 'Ingredients for the whole dish' : 'Ingredients for one portion';
    const all = readItems(body), items = bt && sv ? all.map(i => ({ foodId: i.foodId, g: i.g / sv })) : all.filter(mine), t = itemsTotals(items);
    const tmp = { items: all, batch: bt && sv ? { serv: sv } : undefined, partner: body.partner.checked, partnerKcal: num(body.jk.value), slot: body.slot.value }, k = partnerFactor(tmp);
    $('#sum', body).innerHTML = !all.length ? '' : bt && !sv ? 'Add the number of servings below.' : `<b>${r0(t.kcal)} kcal</b> · P ${r0(t.p)} · C ${r0(t.c)} · F ${r0(t.f)} · Fib ${r0(t.fib)}${bt ? ' per serving' : ` · ${r0(items.reduce((a, i) => a + i.g, 0))} g`}`;
    $('#jkbox', body).hidden = !body.partner.checked; $('#jsum', body).textContent = k ? `About ${r0(t.kcal * k)} kcal, ${r1(k)} × your portion.` : '';
    $('#jbox', body).hidden = body.slot.value !== 'Meal' || !partnerOn(); $('#rolebox', body).hidden = body.slot.value !== 'Meal'; $('#fixbox', body).hidden = ['Meal', ...JONAS_ONLY].includes(body.slot.value);
  };
  bindItems(body, null, upd);
  $$('[data-sl]', body).forEach(b => b.onclick = () => { body.slot.value = b.dataset.sl; $$('[data-sl]', body).forEach(x => x.classList.toggle('on', x === b)); upd(); });
  body.partner.onchange = upd; body.jk.oninput = upd; body.ckg.oninput = upd;
  // plate <-> batch converts the amounts (one portion x servings = whole dish) until you change a gram yourself
  let conv = null; const gIns = () => $$('#items input[name=g]', body);
  $('#kindT', body).onchange = e => { const on = e.target.checked; body.kind.value = on ? 'batch' : 'plate';
    if (on) { if (!num(body.serv.value)) body.serv.value = 4; conv = gIns().map(x => num(x.value)); gIns().forEach((x, n) => x.value = r1(conv[n] * num(body.serv.value))); } else { const sv = num(body.serv.value) || 1; gIns().forEach(x => x.value = r1(num(x.value) / sv)); conv = null; } upd(); };
  body.serv.oninput = () => { if (conv && num(body.serv.value)) gIns().forEach((x, n) => { if (conv[n] != null) x.value = r1(conv[n] * num(body.serv.value)); }); upd(); };
  $('#items', body).addEventListener('input', e => { if (e.target.name === 'g') conv = null; }); $('#items', body).addEventListener('added', () => conv = null);
  const del = $('#delCard', body); if (del) del.onclick = () => { const s = snap(); S.cards = S.cards.filter(x => x.id !== c.id); save(); closeDlg(); render(); toast(`${c.name} deleted`, s); };
  const dup = $('#dupCard', body); if (dup) dup.onclick = () => { const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.name += ' (copy)'; S.cards.push(n); save(); closeDlg(); render(); cardDialog(n); };
}
