/* Organiser: plates. A plate is what you eat at one meal: foods with their weight, for one person.
   Planned -> Packed -> Eaten. Planned and packed plates live in S.plan[day].plates[meal] = [{ id, name, items: [{ foodId, g }], state,
   taken }]; an eaten plate becomes log entries that share a plate id. S.usuals = plates you chose to keep. Plates you
   eat often are found in the log, and ideas are worked out from the kitchen each time: neither is stored.
   Weights are what is on the plate (cooked). A cooked food knows its raw one (f.buyAs), so the list buys raw.
   Loaded before app.js; only functions here. */
'use strict';

const PLATE_STATES = [['planned', 'Planned'], ['packed', 'Packed'], ['eaten', 'Eaten']];
const dayPlan = d => { const p = S.plan[d] ||= {}; p.plates ||= {}; return p; };
const platesFor = (d, slot) => ((S.plan[d] || {}).plates || {})[slot] || [];
const plateG = items => items.reduce((a, i) => a + (i.g || 0), 0);
const rawOf = f => f && f.buyAs ? S.foods.find(x => x.key === f.buyAs.key) : null;
const foodHome = f => { const raw = rawOf(f); return pantryHas(f.id) || (!!raw && pantryHas(raw.id)); };
const plainFood = f => { const n = sn(f).replace(/\s*\([^)]*\)|\s*\d+\s*%/g, '').replace(/,? (cooked|boiled|grains)$/i, '').replace(/^(frozen|mixed frozen|mixed) /i, ''); return n[0].toUpperCase() + n.slice(1); };
const plateMiss = items => { const s = new Set(); return items.map(i => foodById(i.foodId)).filter(f => f && !foodHome(f) && !s.has(sn(f)) && s.add(sn(f))); };
const plateSig = items => [...new Set(items.map(i => pid(i.foodId)))].sort().join();
// "Tuna, eggs and cucumber": the first three foods, protein first
function plateName(items) {
  const at = f => PLATE_GROUPS.findIndex(([k]) => k === foodLook(f).grp), n = [...new Set(items.map(i => foodById(i.foodId)).filter(Boolean).sort((a, b) => at(a) - at(b)).map(plainFood))].slice(0, 3).map((x, i) => i ? x[0].toLowerCase() + x.slice(1) : x);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0] || 'Plate';
}
const plateLine = items => { const t = itemsTotals(items); return `${r0(plateG(items))} g · ${r0(t.kcal)} kcal · P ${r0(t.p)}`; };

// ---------- eaten plates (log entries with the same plate id) ----------
const entryFood = e => e.foodId || (S.foods.find(f => f.name === e.name) || {}).id;
function eatenPlates(d, slot) {
  const m = new Map(); for (const e of S.log[d] || []) if (e.plate && (!slot || e.slot === slot)) (m.get(e.plate) || m.set(e.plate, { id: e.plate, name: e.plateName || 'Plate', slot: e.slot, at: e.at, es: [] }).get(e.plate)).es.push(e);
  return [...m.values()].map(p => ({ ...p, items: p.es.map(e => ({ foodId: entryFood(e), g: r1(e.g) })).filter(i => i.foodId && i.g) }));
}
// plates you ate at least twice in the last 60 days, most often first (the newest weights)
function oftenPlates() {
  const m = {}, kept = new Set((S.usuals || []).map(u => plateSig(u.items)));
  for (let i = 0; i < 60; i++) for (const p of eatenPlates(addDays(today(), -i))) { const k = plateSig(p.items); if (p.items.length < 2 || kept.has(k)) continue; const e = m[k] ||= { id: 'often:' + k, name: p.name, items: p.items, n: 0 }; e.n++; }
  return Object.values(m).filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 6);
}
const timesEaten = (sig, days = 6) => { let n = 0; for (let i = 0; i <= days; i++) for (const p of eatenPlates(addDays(today(), -i))) if (plateSig(p.items) === sig) n++; return n; };
const myPlates = () => [...(S.usuals || []), ...oftenPlates()];

// ---------- ideas ----------
// one thing per place, choices split by |: the first one that's at home is used. Never saved as plates.
const PLATE_IDEAS = [
  ['tuna|tuna-oil:80', 'egg:50', 'cucumber:80', 'cherry-tomatoes:80'],
  ['egg:100', 'varske-grain|varske:100', 'cherry-tomatoes|cucumber:80', 'avocado:40'],
  ['salmon-cooked:90', 'potato:80', 'green-beans|broccoli|peas:80'],
  ['steak-cooked:90', 'rice|potato:60', 'pepper|broccoli:80'],
  ['chicken-cooked:80', 'egg:50', 'broccoli|green-beans:80', 'cucumber:50', 'lettuce|rocket|spinach:20'],
  ['peas:100', 'egg:100', 'parmesan|hard-cheese:15'],
  ['liver-cooked:60', 'broccoli|pepper:80', 'potato|buckwheat:80'],
  ['salmon-cooked:90', 'buckwheat|rice:80', 'spinach|cucumber:50'],
  ['chicken-cooked:80', 'buckwheat|potato:80', 'cucumber|cherry-tomatoes:80', 'greek-yog|skyr:30'],
  ['tuna|tuna-oil:80', 'potato:80', 'green-beans|peas:80', 'egg:50'],
  ['egg:100', 'spinach|mushrooms:60', 'rye-bread:35', 'avocado:30'],
  ['skyr|greek-yog:170', 'berries-mix|raspberries:80', 'nut-mix|walnuts:15'],
  ['chicken-cooked:80', 'peas:100', 'parmesan|hard-cheese:10'],
  ['tofu:100', 'rice|buckwheat:60', 'broccoli|napa:80'],
];
const keyFood = k => S.foods.find(f => f.key === k && !f.hidden);
function plateIdeas() {
  const need = dayNeed(today()), kept = new Set(myPlates().map(u => plateSig(u.items))), out = [], seen = new Set();
  const liver = Array.from({ length: 7 }, (_, i) => S.log[addDays(today(), -i)] || []).flat().some(e => /liver/i.test(e.name)) || Object.entries(S.plan).some(([d, p]) => d >= today() && Object.values(p.plates || {}).flat().some(x => x.items.some(i => /liver/i.test((foodById(i.foodId) || {}).name))));
  for (const parts of PLATE_IDEAS) {
    if (liver && parts[0].startsWith('liver')) continue; // once a week is enough
    const items = parts.map(x => { const [ks, g] = x.split(':'), fs = ks.split('|').map(keyFood).filter(Boolean), f = fs.find(foodHome) || fs[0]; return f && { foodId: f.id, g: +g }; }).filter(Boolean);
    const sig = plateSig(items); if (items.length < parts.length || kept.has(sig) || seen.has(sig)) continue; seen.add(sig);
    const miss = plateMiss(items), t = itemsTotals(items);
    out.push({ id: 'idea:' + sig, name: plateName(items), items, miss, score: (1 - miss.length / items.length) * 4 + Math.min(1, t.p / Math.max(15, need.p / 2)) + Math.min(1, t.fib / Math.max(4, need.fib / 2)) - timesEaten(sig) });
  }
  return out.sort((a, b) => b.score - a.score);
}
// what the day still needs after what's eaten, planned and packed
function dayTotal(d) { return sumM([...(S.log[d] || []), ...SLOT_IDS.flatMap(sl => platesFor(d, sl)).map(p => itemsTotals(p.items))]); }
const dayNeed = d => { const t = dayTotal(d); return { p: Math.max(0, S.settings.p - t.p), fib: Math.max(0, S.settings.fib - t.fib), kcal: kcalFor(d) - t.kcal }; };

// ---------- the week's needs ----------
// grams of each food on plates still to be made on these days (a packed plate is already out of the pantry)
function planNeed(days) {
  const need = {};
  for (const d of days.filter(x => !onHoliday(x))) for (const sl of SLOT_IDS) { if (skipOf(d, sl)) continue;
    for (const p of platesFor(d, sl)) if (p.state !== 'packed') for (const i of p.items) need[i.foodId] = (need[i.foodId] || 0) + i.g; }
  return need;
}
// things to take out of the freezer tonight for plates on this day
function freezerFor(day) {
  const names = new Set();
  for (const sl of SLOT_IDS) for (const p of platesFor(day, sl)) if (p.state !== 'packed') for (const i of p.items) { const f0 = foodById(i.foodId), f = rawOf(f0) || f0, x = f && S.pantry[pid(f.id)]; if (x && x.place === 'Freezer' && pantryHas(f.id) && foodLook(f).grp === 'prot') names.add(sn(f)); }
  return [...names];
}
function nextMeal() {
  const d = today();
  for (const slot of SLOT_IDS.slice(SLOT_IDS.indexOf(nowSlot()))) { if ((S.log[d] || []).some(e => e.slot === slot) || skipOf(d, slot)) continue; return { slot, plate: platesFor(d, slot)[0] || null }; }
  return null;
}

// ---------- changing a plate ----------
function dropPlanned(d, slot, id) { const p = platesFor(d, slot).find(x => x.id === id); if (!p) return; if (p.taken) eatStock(p.items, -1); S.plan[d].plates[slot] = platesFor(d, slot).filter(x => x !== p); }
function logPlate({ day, slot, name, items, at }) {
  const plate = uid();
  for (const i of items) { const f = foodById(i.foodId); if (!f) continue; (S.log[day] ||= []).push(Object.assign({ id: uid(), at, slot, name: f.name, foodId: f.id, g: r1(i.g), plate, plateName: name }, macroFor(f, i.g))); S.recent = [f.id, ...S.recent.filter(x => x !== f.id)].slice(0, 12); }
}
const slotAtTime = (d, slot, now) => now && d === today() ? Date.now() : atTime(d, (SLOTS.find(s => s.id === slot) || { time: '12:00' }).time);
// one tap from the page: packed (food leaves the pantry) or eaten
function packPlate(d, slot, id) { const p = platesFor(d, slot).find(x => x.id === id), u = snap(); if (!p) return; const on = p.state !== 'packed'; p.state = on ? 'packed' : 'planned'; eatStock(p.items, on ? 1 : -1); p.taken = on || undefined; save(); render(); toast(on ? 'Packed ✓' : 'Back to planned', u); }
function eatPlate(d, slot, id) {
  const p = platesFor(d, slot).find(x => x.id === id), u = snap(); if (!p) return;
  if (!p.taken) eatStock(p.items); S.plan[d].plates[slot] = platesFor(d, slot).filter(x => x !== p);
  logPlate({ day: d, slot, name: p.name, items: p.items, at: slotAtTime(d, slot, true) }); save(); render(); toast(`${p.name} logged ✓`, u);
}

// ---------- the plate window: build, plan, pack, log, change ----------
// st = { name, items, day, slot, state, keep: usual id, from: { d, slot, id } a planned plate, ate: { d, id } an eaten one, at }
function plateDialog(st) {
  st = Object.assign({ items: [], day: UI.day, slot: null, state: 'planned' }, st);
  st.slot ||= nowSlot(); st.items = st.items.map(i => ({ foodId: i.foodId, g: i.g })).filter(i => foodById(i.foodId)); st.keep ||= ((S.usuals || []).find(u => st.items.length && plateSig(u.items) === plateSig(st.items)) || {}).id; st.grp ||= st.items.length ? 'veg' : 'prot';
  const days = [...new Set([st.day, ...Array.from({ length: 7 }, (_, i) => addDays(today(), i))])].sort(), dayTxt = d => d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : fmtDay(d);
  const body = dialog(`<h2 id="plT" tabindex="-1" autofocus></h2>
    <canvas class="plate big" width="116" height="92" aria-hidden="true"></canvas>
    <p class="center" id="plSum" aria-live="polite"></p>
    <div id="plItems"></div>
    <input name="pq" placeholder="Add a food" autocomplete="off" enterkeyhint="search" aria-label="Add a food"><div id="plRes"></div><div id="plShop"></div>
    <div id="plPick"><div class="chips" id="plGrp">${PLATE_GROUPS.map(([k, l]) => `<button type="button" class="chip" data-grp="${k}">${l}</button>`).join('')}</div><div class="chips" id="plAdd"></div></div>
    <label>This plate is</label><div class="seg" id="plSt">${PLATE_STATES.map(([k, l]) => `<button type="button" data-pst="${k}">${l}</button>`).join('')}</div>
    <div class="row"><div class="grow"><label>Day</label><select name="day">${days.map(d => `<option value="${d}" ${d === st.day ? 'selected' : ''}>${dayTxt(d)}</option>`).join('')}</select></div>
      <div class="grow"><label>Meal</label><select name="slot">${[...SLOT_IDS, UNPL].map(s => `<option ${s === st.slot ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="grow" id="plAtBox"><label>Time</label><input name="at" type="time" value="${st.at ? hm(st.at) : new Date().toTimeString().slice(0, 5)}"></div></div>
    <label>Name</label><input name="nm" value="${esc(st.name || '')}">
    <label class="tick"><input type="checkbox" name="keep" ${st.keep ? 'checked' : ''}> Keep in my plates</label>
    ${st.from || st.ate || (st.keep && st.keep !== 'new') ? '<p><button type="button" class="del mini" id="plDel">Remove this plate</button></p>' : ''}`, () => {
    const items = st.items.filter(i => i.g > 0), name = body.nm.value.trim() || plateName(items); let { state } = st; const day = body.day.value, slot = body.slot.value;
    if (!items.length) { toast('Put something on the plate first'); return false; }
    if (state === 'eaten' && day > today()) { toast('That day is still to come. Plan it instead'); return false; }
    if (st.from) dropPlanned(st.from.d, st.from.slot, st.from.id);
    if (st.ate) { eatStock(st.items0, -1); S.log[st.ate.d] = S.log[st.ate.d].filter(e => e.plate !== st.ate.id); }
    if (body.keep.checked) { const u = (S.usuals ||= []).find(x => x.id === st.keep || plateSig(x.items) === plateSig(items)); if (u) Object.assign(u, { name, items }); else S.usuals.push({ id: uid(), name, items }); }
    else if (st.keep) S.usuals = (S.usuals || []).filter(x => x.id !== st.keep);
    if (state === 'eaten') { const [h, m] = body.at.value.split(':').map(Number), x = parseDay(day); x.setHours(h || 0, m || 0, 0, 0); logPlate({ day, slot, name, items, at: body.at.value ? +x : slotAtTime(day, slot) }); eatStock(items); }
    else { const to = slot === UNPL ? 'Snack' : slot, p = dayPlan(day).plates; if (state === 'packed') eatStock(items); (p[to] ||= []).push({ id: uid(), name, items, state, ...(state === 'packed' ? { taken: true } : {}) }); }
    cardsIntoPantry(); toast(`${{ planned: 'Planned', packed: 'Packed', eaten: 'Logged' }[state]} ✓`);
  }, 'Save');
  st.items0 ||= st.items.map(i => ({ ...i }));
  const okB = $('.dlg-actions .primary', body), res = $('#plRes', body), cv = $('canvas.plate', body), main = () => PLAN_SLOTS.includes(body.slot.value);
  const hold = () => { st.name = body.nm.value; st.day = body.day.value; st.slot = body.slot.value; if (body.keep.checked && !st.keep) st.keep = 'new'; };
  const live = () => {
    const t = itemsTotals(st.items), g = plateG(st.items), lim = portionLimit().g, miss = st.state === 'eaten' ? [] : plateMiss(st.items);
    drawPlate(cv, st.items.map(i => ({ f: foodById(i.foodId), g: i.g })));
    $('#plSum', body).innerHTML = st.items.length ? `<b class="big">${r0(t.kcal)}</b> kcal <span class="muted">· ${r0(g)} g</span><br><span class="muted small">protein ${r0(t.p)} g · fibre ${r0(t.fib)} g · carbs ${r0(t.c)} g · fat ${r0(t.f)} g</span>
      ${main() && g > lim ? `<span class="note warn sm">${r0(g)} g is more than your comfortable ${lim} g.</span>` : ''}${miss.length ? `<span class="muted small missing">Not at home, goes on the list: ${miss.map(f => esc(plainFood(f))).join(', ')}</span>` : ''}` : '<span class="muted small">Start with a protein, then add a vegetable.</span>';
    body.nm.placeholder = plateName(st.items);
  };
  const chips = () => { const on = new Set(st.items.map(i => pid(i.foodId))), seen = new Set(), rec = new Map(S.recent.map((id, i) => [pid(id), i]));
    const l = S.foods.filter(f => !f.hidden && f.kind !== 'item' && f.kcal != null && !on.has(pid(f.id)) && foodLook(f).grp === st.grp && foodHome(f) && !(S.foods.some(x => x.buyAs && x.buyAs.key === f.key)) && f.cat !== FOR_TWO)
      .sort((a, b) => (rec.get(pid(a.id)) ?? 99) - (rec.get(pid(b.id)) ?? 99) || sn(a).localeCompare(sn(b))).filter(f => !seen.has(sn(f)) && seen.add(sn(f))).slice(0, 14);
    $$('[data-grp]', body).forEach(b => b.classList.toggle('on', b.dataset.grp === st.grp));
    $('#plAdd', body).innerHTML = l.map(f => `<button type="button" class="chip" data-pladd="${f.id}">${esc(plainFood(f))}</button>`).join('') || '<span class="muted small">None at home. Search above.</span>';
    $$('[data-pladd]', body).forEach(b => b.onclick = () => add(foodById(b.dataset.pladd))); };
  const draw = () => {
    $('#plItems', body).innerHTML = st.items.map((i, n) => { const f = foodById(i.foodId); return `<div class="plitem"><span class="grow">${esc(sn(f))}</span><button type="button" class="step" data-st="${n}|-1" aria-label="Less ${esc(sn(f))}">−</button><input inputmode="decimal" data-g="${n}" value="${r1(i.g)}" aria-label="${esc(sn(f))}, grams"><span class="muted small">g</span><button type="button" class="step" data-st="${n}|1" aria-label="More ${esc(sn(f))}">+</button></div>`; }).join('');
    $$('[data-g]', body).forEach(x => { x.oninput = () => { st.items[+x.dataset.g].g = num(x.value); live(); }; noEnterSubmit(x); x.onfocus = () => x.select(); });
    $$('[data-st]', body).forEach(b => b.onclick = () => { const [n, k] = b.dataset.st.split('|').map(Number), i = st.items[n], f = foodById(i.foodId), stp = f.unit && f.unitG && f.unitG >= 25 ? f.unitG : i.g < 30 || (i.g === 30 && k < 0) ? 5 : 10; i.g = Math.max(0, r1(i.g + k * stp)); if (!i.g) { st.items.splice(n, 1); draw(); chips(); } else { $(`[data-g="${n}"]`, body).value = i.g; live(); } });
    live();
  };
  const add = f => { if (!f) return; if (!st.items.some(i => i.foodId === f.id)) st.items.push({ foodId: f.id, g: usualG(f.id) }); body.pq.value = ''; res.innerHTML = $('#plShop', body).innerHTML = ''; $('#plPick', body).hidden = false; draw(); chips(); };
  const state = () => { const eaten = st.state === 'eaten'; $$('[data-pst]', body).forEach(b => b.classList.toggle('on', b.dataset.pst === st.state)); $('#plAtBox', body).hidden = !eaten; okB.textContent = eaten ? (st.ate ? 'Save' : 'Log it') : st.state === 'packed' ? 'Pack it' : 'Plan it';
    $('#plT', body).textContent = st.from || st.ate ? 'Change the plate' : 'Build a plate'; live(); };
  $$('[data-pst]', body).forEach(b => b.onclick = () => { st.state = b.dataset.pst; state(); });
  $$('[data-grp]', body).forEach(b => b.onclick = () => { st.grp = b.dataset.grp; chips(); });
  // a shop pick or a new food opens its own window, so the plate comes back with everything on it
  const back = f => { hold(); if (f) st.items.push({ foodId: f.id, g: usualG(f.id) }); closeDlg(); plateDialog(st); };
  const shops = autoShops(body.pq, $('#plShop', body), back);
  body.pq.oninput = () => { const q = body.pq.value.trim(); $('#plPick', body).hidden = !!q; res.innerHTML = q ? searchLocal(q) : ''; $$('[data-food]', res).forEach(x => x.onclick = () => add(foodById(x.dataset.food))); $$('[data-usual]', res).forEach(x => x.closest('ul').remove()); shops(); };
  body.slot.onchange = live; noEnterSubmit(body.pq); noEnterSubmit(body.nm);
  const del = $('#plDel', body); if (del) del.onclick = () => { const u = snap(), nm = st.name || 'Plate';
    if (st.from) dropPlanned(st.from.d, st.from.slot, st.from.id); else if (st.ate) S.log[st.ate.d] = S.log[st.ate.d].filter(e => e.plate !== st.ate.id); else S.usuals = S.usuals.filter(x => x.id !== st.keep);
    save(); closeDlg(); render(); toast(`${nm} removed`, u); };
  draw(); chips(); state();
}
// the weight you usually have of a food: from your plates, else a sensible first one
function usualG(id) {
  const n = {}; for (const p of [...(S.usuals || []), ...Object.values(S.plan).flatMap(x => Object.values(x.plates || {}).flat())]) for (const i of p.items) if (i.foodId === id) n[i.g] = (n[i.g] || 0) + 1;
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0], f = foodById(id), last = (S.lastAmt || {})[id];
  return best ? +best[0] : last ? last.n * (last.u === 'u' ? f.unitG : 1) : f.unit && f.unitG >= 25 ? f.unitG : foodLook(f).g;
}
const usualById = id => myPlates().find(u => u.id === id) || plateIdeas().find(u => u.id === id);
// open one of your plates or an idea, ready for a day
function useUsual(id, x = {}) { const u = usualById(id); if (u) plateDialog({ name: id.startsWith('idea:') ? '' : u.name, items: u.items, day: today(), keep: (S.usuals || []).includes(u) ? u.id : null, ...x }); }
// the + of a meal: search one food, or take one of your plates
function addToMeal(slot) {
  const d = UI.day, past = d < today() || (d === today() && (slot === UNPL || Date.now() > atTime(d, SLOTS.find(s => s.id === slot).time) - 15 * 6e4)), same = sameAs(d, slot), mine = myPlates(), x = { day: d, slot, state: past ? 'eaten' : 'planned' };
  const body = dialog(`<h2 tabindex="-1" autofocus>${slot}</h2><div class="searchbar"><input name="q" placeholder="Log one food" autocomplete="off" enterkeyhint="search" aria-label="Search foods"><button type="button" id="sScan">Scan</button></div><div id="sres"></div><div id="sshop"></div>
    <div id="sMine"><button type="button" class="primary wide" id="sNew">Build a plate</button>${same.length && past ? `<button type="button" class="planned" id="sSame">Same as yesterday: <b>${esc([...new Set(same.map(e => e.plateName || e.name))].join(', '))}</b></button>` : ''}
      ${mine.length ? `<h3>Your plates</h3><div class="plgrid">${mine.map(plateTile).join('')}</div>` : ''}<h3>Ideas</h3><div class="plgrid">${plateIdeas().slice(0, 4).map(plateTile).join('')}</div></div>`, null);
  const res = $('#sres', body), shops = autoShops(body.q, $('#sshop', body), f => logFoodDialog(f, slot)); UI.pendingSlot = slot;
  body.q.oninput = () => { const q = body.q.value.trim(); res.innerHTML = q ? searchLocal(q) : ''; $('#sMine', body).hidden = !!q; bindPick(res, slot); shops(); };
  noEnterSubmit(body.q); const sm = $('#sSame', body); if (sm) sm.onclick = () => logSame(slot);
  $('#sScan', body).onclick = () => scanDialog(slot); $('#sNew', body).onclick = () => plateDialog(x);
  $$('[data-usual]', body).forEach(b => b.onclick = () => useUsual(b.dataset.usual, x));
}

// ---------- pages ----------
const plateTile = u => { const m = u.miss || plateMiss(u.items); return `<button type="button" class="pltile" data-usual="${esc(u.id)}">${plateCanvas(u.items)}<b>${esc(u.name)}</b><span class="muted xs">${plateLine(u.items)}</span><span class="xs ${m.length ? 'muted' : 'good'}">${m.length ? `needs ${m.slice(0, 2).map(f => esc(plainFood(f).toLowerCase())).join(', ')}${m.length > 2 ? ` +${m.length - 2}` : ''}` : 'all at home'}</span></button>`; };
// a planned or packed plate on the Food page
const plannedRow = (d, slot, p) => { const packed = p.state === 'packed', m = packed ? [] : plateMiss(p.items); return `<div class="plated"><button class="plopen" data-plopen="${d}|${slot}|${p.id}">${plateCanvas(p.items)}<span class="grow"><b>${esc(p.name)}</b><span class="muted small">${plateLine(p.items)}</span><span class="xs ${m.length ? 'muted' : 'good'}">${packed ? 'Packed' : m.length ? `needs ${m.map(f => esc(plainFood(f).toLowerCase())).join(', ')}` : 'Planned, all at home'}</span></span></button>
  <div class="row placts"><button class="mini ghost" data-plpack="${d}|${slot}|${p.id}">${packed ? 'Not packed' : 'Pack'}</button>${d <= today() ? `<button class="mini primary" data-pleat="${d}|${slot}|${p.id}">Eat</button>` : ''}</div></div>`; };
const eatenRow = (d, p) => `<div class="plated"><button class="plopen" data-plate-ate="${d}|${p.id}">${plateCanvas(p.items, '', true)}<span class="grow"><b>${esc(p.name)}</b><span class="muted small">${plateLine(p.items)}</span><span class="muted xs">${p.items.map(i => `${esc(plainFood(foodById(i.foodId)))} ${r0(i.g)}`).join(' · ')}</span></span></button></div>`;
function bindPlateRows(v) {
  const at = x => x.split('|');
  $$('[data-plopen]', v).forEach(b => b.onclick = () => { const [d, slot, id] = at(b.dataset.plopen), p = platesFor(d, slot).find(x => x.id === id); if (p) plateDialog({ name: p.name, items: p.items, day: d, slot, state: p.state || 'planned', from: { d, slot, id } }); });
  $$('[data-plate-ate]', v).forEach(b => b.onclick = () => { const [d, id] = at(b.dataset.plateAte), p = eatenPlates(d).find(x => x.id === id); if (p) plateDialog({ name: p.name, items: p.items, day: d, slot: p.slot, state: 'eaten', at: p.at, ate: { d, id } }); });
  $$('[data-plpack]', v).forEach(b => b.onclick = () => packPlate(...at(b.dataset.plpack)));
  $$('[data-pleat]', v).forEach(b => b.onclick = () => eatPlate(...at(b.dataset.pleat)));
}
// Health > Plates: yours, then ideas from what's at home, then the lists behind them
function platesView() {
  const mine = myPlates(), ideas = plateIdeas(), n = dayNeed(today()), prep = S.foods.filter(x => x.kind === 'recipe' || isPrepped(x)).sort((a, b) => !!b.prep - !!a.prep || a.name.localeCompare(b.name)), old = oldMeals();
  return `<div class="card"><div class="row"><div class="grow">${n.p > 5 || n.fib > 3 ? `<div class="muted small">Today still needs</div><div class="h">${[n.p > 5 && `${r0(n.p)} g protein`, n.fib > 3 && `${r0(n.fib)} g fibre`].filter(Boolean).join(', ')}</div>` : '<div class="h">Today is covered</div><div class="muted small">Protein and fibre are both planned or eaten.</div>'}</div><button class="primary" id="plNew">Build a plate</button></div></div>
  <div class="card"><h2>Your plates</h2>${mine.length ? `<div class="plgrid">${mine.map(plateTile).join('')}</div>` : '<p class="muted small">None yet. Tick "Keep in my plates" when you build one. A plate you eat twice shows up here by itself.</p>'}</div>
  <div class="card"><h2>Ideas from your kitchen</h2><div class="plgrid">${ideas.slice(0, UI.ideasAll ? 99 : 4).map(plateTile).join('')}</div>${ideas.length > 4 ? `<button class="mini ghost wide" id="plMore">${UI.ideasAll ? 'Show fewer' : `Show ${ideas.length - 4} more`}</button>` : ''}</div>
  <div class="card lines">
    ${lineRow('prepped', 'Prepped foods', `${prep.length}`, false, `<p class="muted small">Things you make in bulk and put on plates: marinated eggs, cooked buckwheat, sauces.</p><ul class="list tap">${prep.map(x => `<li data-rec="${x.id}"><div class="grow">${esc(x.name)}<div class="muted small">${x.prep ? `${DOWS[x.prep.day]} · keeps ${x.prep.keeps || '?'} days` : 'recipe'}</div></div></li>`).join('')}</ul><button class="mini" id="newRec">New prepped food</button>`)}
    ${old.length ? lineRow('oldcards', 'Old meals', `${old.length} put away`, false, `<ul class="list">${old.map(c => `<li><div class="grow">${esc(c.name)}</div><button class="mini ghost" data-back="${c.id}">Bring back</button></li>`).join('')}</ul>`) : ''}
    ${lineLink('id="foods"', 'All foods', `${S.foods.filter(x => !x.hidden).length}`)}</div>`;
}
function bindPlatesPage(v) {
  $('#plNew', v).onclick = () => plateDialog({ day: today() }); $$('[data-usual]', v).forEach(b => b.onclick = () => useUsual(b.dataset.usual));
  const m = $('#plMore', v); if (m) m.onclick = () => { UI.ideasAll = !UI.ideasAll; render(); };
  $$('[data-back]', v).forEach(b => b.onclick = () => { const u = snap(), c = oldMeals().find(x => x.id === b.dataset.back); (S.usuals ||= []).push({ id: c.id, name: c.name, items: ownItems(c) }); cardsIntoPantry(); save(); render(); toast(`${c.name} is back`, u); });
  $$('[data-rec]', v).forEach(li => li.onclick = () => recipeDialog(foodById(li.dataset.rec)));
  $('#newRec', v).onclick = () => newPrepped(); $('#foods', v).onclick = foodsList; bindLines(v);
}

// ---------- from meal cards to plates (27 Dec 2026) ----------
// one portion of an old card for one person: a batch per serving, a shared dinner without the other person's part
const ownItems = c => { const s = c.batch && c.batch.serv > 0 ? c.batch.serv : 0; return (c.items || []).filter(i => s || !i.part || i.part === 'meat' || i.part === 'greens').map(i => ({ foodId: i.foodId, g: r1(s ? i.g / s : i.g) })).filter(i => foodById(i.foodId)); };
const oldMeals = () => { const A = S.archive || {}, have = new Set((S.usuals || []).map(u => u.id)), seen = new Set(); return [...((A.cleared || {}).cards || []), ...(((A.mealCards || {}).cards) || [])].filter(c => !have.has(c.id) && !seen.has(c.id) && seen.add(c.id) && ownItems(c).length).sort((a, b) => a.name.localeCompare(b.name)); };
// 26 Dec 2026: a clean start on request. All meal cards, presets and planned meals stepped aside into S.archive.cleared
function freshCardsV1() {
  if (S.freshCards) return; S.freshCards = 1;
  const t = today(), plan = {}, gone = {};
  for (const [d, p] of Object.entries(S.plan || {})) if (d >= t) { plan[d] = p; if (p.plates) S.plan[d] = { plates: p.plates }; else delete S.plan[d]; }
  for (const [id, p] of Object.entries(S.pantry)) { const f = foodById(id); if (f && p.have === false && !p.mark && !isAlways(f) && !f.regular && !isPrepped(f) && !(p.buys || []).length) { gone[id] = p; delete S.pantry[id]; } }
  (S.archive ||= {}).cleared = { date: t, cards: S.cards, fixed: { ...S.settings.fixed }, plan, pantry: gone };
  S.cards = []; S.settings.fixed = {}; save();
}
// 27 Dec 2026: meal cards made since then become plates to keep, planned and packed cards become plates on their day.
// Cooking for two is off for now: the originals (cards, plan, portions for the other person) stay in S.archive.mealCards.
function platesV1() {
  S.usuals ||= []; if (S.platesV1) return; S.platesV1 = 1;
  const t = today(), cards = S.cards || [], fx = S.settings.fixed || {}, byId = id => cards.find(c => c.id === id), old = {};
  for (const [d, p] of Object.entries(S.plan)) { if (d < t) continue;
    old[d] = JSON.parse(JSON.stringify(p)); const pl = p.plates || {}, put = (slot, x) => (pl[slot] ||= []).push(x);
    for (const l of Object.values(pl)) for (const x of l) x.state = 'packed';
    for (const [slot, m] of Object.entries(p.packed || {})) for (const [id, gs] of Object.entries(m)) { const c = byId(id); if (c) put(slot, { id: uid(), name: c.name, items: ownItems(c).map(i => ({ foodId: i.foodId, g: gs[i.foodId] ?? i.g })), state: 'packed' }); }
    for (const [slot, id] of [['Breakfast', p.bfast || fx.Breakfast], ['Lunch', p.lunch], ['Snack', p.snack || fx.Snack], ['Dinner', p.home]]) { const c = byId(id); if (c && !(pl[slot] || []).length && !(S.log[d] || []).some(e => e.slot === slot)) put(slot, { id: uid(), name: c.name, items: ownItems(c), state: 'planned' }); }
    S.plan[d] = { plates: pl }; }
  for (const c of cards) { const items = ownItems(c); if (items.length) S.usuals.push({ id: c.id, name: c.name, items }); }
  (S.archive ||= {}).mealCards = { date: t, cards, fixed: fx, plan: old }; S.cards = []; S.settings.fixed = {}; save();
}
// Settings > Paste data: { kind: 'organiser-cards', cards: [{ name, servings, items: [{ food, g, kcal, p, c, f, fib }] }] } become plates to keep
function importPlates(list) {
  const low = x => (x || '').trim().toLowerCase(), live = S.foods.filter(f => !f.hidden), find = n => live.find(f => low(f.name) === low(n)) || live.find(f => low(sn(f)) === low(n)); let n = 0;
  for (const c of list || []) { if (!c || !c.name) continue; const items = [], sv = num(c.servings) || 1;
    for (const it of c.items || []) { const nm = it.food || it.name, g = num(it.g) / sv; if (!nm || !g) continue; let f = find(nm);
      if (!f && it.kcal != null) { f = { id: uid(), kind: 'food', name: nm.trim(), brand: '', kcal: num(it.kcal), p: num(it.p), c: num(it.c), f: num(it.f), fib: num(it.fib), unit: '', unitG: 0, shop: it.shop || 'Lidl', place: it.place || 'Cupboard', src: 'import' }; S.foods.push(f); live.push(f); }
      if (f) items.push({ foodId: f.id, g: r1(g) }); }
    if (!items.length) continue; const old = (S.usuals ||= []).find(u => low(u.name) === low(c.name)); if (old) old.items = items; else S.usuals.push({ id: uid(), name: c.name.trim(), items }); n++; }
  cardsIntoPantry(); save(); return n;
}
