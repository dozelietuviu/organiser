// ---------- DINNER (rebuild 2 Dec 2026) ----------
// One food decision a day. my own food runs on fixed rails: banana pre-workout, a buckwheat jar breakfast
// (flavour of the day), lunch = her meat + greens from last night's dinner, the set snack, and a "home plate"
// dinner she eats as soon as she's home (omelette variations, cards with home: true).
// your partner gets "Tonight's dinner": picked every morning from what's in, and it becomes tomorrow's lunch for both.
// By 18:00 she marks on time or late: late = something quick, a freezer backup (cards with backup: true)
// or something bought on the way home.
// S.plan[d] adds: v2 (new style day), home (her dinner card), bfast (her breakfast card), late ('on' | 'late'), buy (text), out ('take' | 'eat': take-out or eating out, nothing to cook)
const DINNER_V2 = '2026-12-03';
// cooking for your partner can be switched off (Settings): then food is only your own day, no "Tonight for…", no leftover lunches
const partnerOn = () => S.settings.partnerMeals !== false;
function partnerOffV1() {
  if (S.partnerOffV1) return; S.partnerOffV1 = 1; S.settings.partnerMeals = false;
  for (const [d, p] of Object.entries(S.plan)) if (d >= today() && p.v2) { if (p.meals) { delete p.meals.Dinner; delete p.meals.Lunch; } if (p.left) delete p.left.Lunch; if (p.who) { delete p.who.Dinner; delete p.who.Lunch; } delete p.late; delete p.out; delete p.buy; }
  save();
}
// her lunch: picked for the day, else a different lunch card (lunch: true) each day
const lunchCards = () => S.cards.filter(c => c.lunch).sort((a, b) => a.name.localeCompare(b.name));
function myLunch(d) {
  const p = S.plan[d] || {}; if (p.lunch) return [cardById(p.lunch)].filter(Boolean);
  const l = lunchCards(); return l.length ? [l[Math.floor(parseDay(d) / 864e5) % l.length]] : [];
}
const mySnack = d => [cardById((S.plan[d] || {}).snack) || cardById(S.settings.fixed.Snack)].filter(Boolean);
const BUY_IDEAS = ['Pasta & meatballs', 'Mac & cheese', 'Roast chicken leg + salad', 'Pelmeni', 'Pizza'];
const homeCards = () => S.cards.filter(c => c.home).sort((a, b) => a.name.localeCompare(b.name));
const backupCards = () => S.cards.filter(c => c.backup).sort((a, b) => a.name.localeCompare(b.name));
const partnerDinners = () => S.cards.filter(c => c.slot === 'Meal' && !c.home && !c.backup && c.stars !== 1);
const isQuick = c => c.backup || (!c.long && (!c.prep || c.prep <= 30));
const inStock = c => pantryShare(c) >= 0.999;
// a freezer backup counts as "in" when its main item (the first one, e.g. the nuggets) is in; sides show as "need"
const bkIn = c => { const f = c.items[0] && foodById(c.items[0].foodId); return !!f && pantryHas(f.id); };

function dinnerSetup() {
  if (!S.preShake) { const ps = S.cards.find(c => c.name === 'Protein shake (pre-gym)'); if (ps) { S.settings.fixed['Pre-workout'] = ps.id; S.preShake = 1; save(); } }
  // the old shuffled week goes: from 3 Dec days are planned one at a time (3 Dec keeps its leftover lunch)
  if (!S.planV2Clear) { for (const [d, p] of Object.entries(S.plan)) { if (d > DINNER_V2) delete S.plan[d]; else if (d === DINNER_V2 && p.meals) { delete p.meals.Dinner; delete p.meals.Breakfast; } } S.planV2Clear = 1; save(); }
  if (S.dinnerV2) return;
  const jar = S.cards.find(c => c.name === 'PB & raspberry buckwheat jar'); if (!jar) return; // cards not loaded yet
  S.settings.fixed.Breakfast = jar.id; S.dinnerV2 = 1; save();
}
function myBreakfast(d) {
  const p = S.plan[d] || {};
  if (d < DINNER_V2) return (p.who || {}).Breakfast && !p.who.Breakfast.includes('me') ? [] : mealCards(d, 'Breakfast');
  return [cardById(p.bfast) || cardById(S.settings.fixed.Breakfast)].filter(Boolean);
}
// her home plate: picked for the day, else a different one each day
function myDinner(d) {
  const p = S.plan[d] || {};
  if (d < DINNER_V2) return whoOf(d, 'Dinner').includes('me') ? mealCards(d, 'Dinner') : [];
  if (p.home) return [cardById(p.home)].filter(Boolean);
  const h = homeCards(); return h.length ? [h[Math.floor(parseDay(d) / 864e5) % h.length]] : [];
}
const tonightCard = d => (S.plan[d] || {}).v2 ? mealCards(d, 'Dinner')[0] || null : null;

// foods that need eating soon (she taps them): cards that use them go first. Cleared after 4 days.
function useFirst() { const u = S.useFirst ||= {}; for (const k in u) if (u[k] < addDays(today(), -4)) delete u[k]; return u; }
const fridgeMeats = () => S.foods.filter(f => !f.hidden && f.kind !== 'recipe' && f.p >= 12 && ['Fridge', 'Freezer'].includes(f.place) && pantryHas(f.id) && !/egg|yog|cheese|varšk|varsk|curd|ham|kumpis|milk/i.test(f.name));
function rankDinners(d, quick) {
  const prev = mealCards(addDays(d, -1), 'Dinner')[0], pg = prev && protGroup(prev), uf = useFirst();
  return partnerDinners().filter(c => !quick || isQuick(c)).map(c => {
    const ings = c.items.map(i => foodById(i.foodId)).filter(Boolean), need = ings.filter(f => !pantryHas(f.id));
    const urgent = c.items.some(i => uf[i.foodId]) ? 1 : 0, used = usedBetween(c, addDays(d, -6), addDays(d, -1)) ? 1 : 0;
    return { c, need, score: urgent * 6 + pantryShare(c) * 4 + (c.stars || 3) * .5 - used * 1.5 - (pg && protGroup(c) === pg ? 1 : 0) };
  }).sort((a, b) => b.score - a.score);
}
function setTonight(d, id, extra = {}) {
  const p = dayPlan(d), n = dayPlan(addDays(d, 1)), c = cardById(id);
  p.v2 = 1; p.meals.Dinner = c ? [c.id] : []; p.who.Dinner = ['j']; p.cooked.Dinner = false; delete p.buy; delete p.out; Object.assign(p, extra);
  if (c && !c.backup) { n.meals.Lunch = [c.id]; n.left.Lunch = true; n.who.Lunch = ['me', 'j']; n.cooked.Lunch = false; }
  else if (n.left.Lunch) { n.meals.Lunch = []; n.left.Lunch = false; }
  save();
}
// every morning: pick tonight's dinner if nothing is set yet (top match, a little random among the close ones)
function autoTonight(d = today()) {
  const p = S.plan[d] || {}; if (!partnerOn() || p.v2 || d < DINNER_V2 || onHoliday(d) || d !== today()) return;
  const r = rankDinners(d); if (!r.length) return;
  const close = r.filter(x => x.score >= r[0].score - .6).slice(0, 3);
  setTonight(d, close[Math.floor(Math.random() * close.length)].c.id);
}
function cookTonight(d) {
  const p = dayPlan(d), next = dayPlan(addDays(d, 1)), leftNext = next.left.Lunch;
  if (p.cooked.Dinner) { p.cooked.Dinner = false; if (leftNext) next.cooked.Lunch = false; save(); render(); return; }
  for (const c of mealCards(d, 'Dinner')) useUp(c, portions(d, 'Dinner', c), portionPair(d, 'Dinner', c));
  if (leftNext) { for (const c of mealCards(addDays(d, 1), 'Lunch')) useUp(c, portions(addDays(d, 1), 'Lunch', c), portionPair(addDays(d, 1), 'Lunch', c)); next.cooked.Lunch = true; }
  p.cooked.Dinner = true; save(); toast(leftNext ? 'Cooked ✓ tomorrow\'s lunch too' : 'Done ✓'); render();
}
// meat that has to come out of the freezer this morning
const takeOut = c => c ? c.items.map(i => foodById(i.foodId)).filter(f => f && f.place === 'Freezer' && f.p >= 10 && !c.backup) : [];
const OUT = { take: '🥡 Take-out', eat: '🍽️ Eating out' };
function tonightLine(d) {
  const p = dayPlan(d), c = tonightCard(d);
  if (p.out) return `<div class="h">${OUT[p.out]}</div><div class="muted small">nothing to cook · no leftovers for tomorrow's lunch</div>`;
  if (p.buy) return `<div class="h">🛒 ${esc(p.buy)}</div><div class="muted small">buy on the way home</div>`;
  if (!c) return '<div class="h">Nothing picked</div>';
  const to = takeOut(c), need = c.items.map(i => foodById(i.foodId)).filter(f => f && !pantryHas(f.id));
  return `<div class="h">${c.backup ? '🧊 ' : ''}${esc(c.name)}</div>
    <div class="muted small">${c.backup ? 'freezer backup' : 'also tomorrow\'s lunch'}${c.prep ? ` · ${c.prep} min` : ''}${need.length ? ` · need: ${need.slice(0, 3).map(f => esc(sn(f))).join(', ')}` : ''}</div>
    ${to.length && !p.cooked.Dinner ? `<div class="small">🧊 Take out of the freezer: <b>${to.map(f => esc(sn(f))).join(', ')}</b></div>` : ''}`;
}
// Today card: tonight's dinner for your partner, and from 15:00 "home on time?" (red from 17:30 until marked)
function tonightToday(d) {
  if (!partnerOn() || d !== today() || d < DINNER_V2 || onHoliday(d)) return '';
  dinnerSetup(); autoTonight(d);
  const p = dayPlan(d), h = new Date().getHours() + new Date().getMinutes() / 60, ask = !p.late && !p.out && !p.cooked.Dinner && h >= 15 && h < 21, red = ask && h >= 17.5;
  return `<div class="card${red ? ' redalert' : ''}" data-goto="plan">${red ? '<div class="h">🚨 On time or late tonight? Mark it by 18:00</div>' : ''}
    <div class="row"><div class="grow"><div class="muted small">Tonight for ${PN()}${p.late === 'late' ? ' · 🏃 late' : ''}</div>${tonightLine(d)}</div>
    ${p.cooked.Dinner ? '<span class="good">✓</span>' : ''}</div>
    ${ask ? '<div class="row gap"><button class="mini" data-late="on">🏠 On time</button><button class="mini" data-late="late">🏃 Late</button></div>'
      : p.cooked.Dinner ? '' : `<div class="row gap"><button class="mini ghost" data-tswap>Change</button>${tonightCard(d) ? '<button class="mini primary" data-tcook>Cooked ✓</button>' : ''}</div>`}</div>`;
}
function bindTonight(v, d = today()) {
  $$('[data-late]', v).forEach(b => b.onclick = () => { const p = dayPlan(d); p.late = b.dataset.late; save();
    render(); if (p.late === 'late') pickTonight(d, true); });
  $$('[data-tswap]', v).forEach(b => b.onclick = () => pickTonight(d, (S.plan[d] || {}).late === 'late'));
  $$('[data-tcook]', v).forEach(b => b.onclick = () => cookTonight(d));
}
// the one picker: needs-eating chips, then cards ranked by what's in; late = quick ones, freezer backups, buy on the way
function pickTonight(d, quick) {
  const uf = useFirst(), meats = fridgeMeats();
  const row = ({ c, need }) => `<li data-tpick="${c.id}"><div class="grow">${esc(c.name)} ${stars(c.stars)}<div class="muted small">${need.length ? 'need: ' + need.slice(0, 3).map(f => esc(sn(f))).join(', ') + (need.length > 3 ? '…' : '') : '✓ all in'}${c.prep ? ` · ${c.prep} min` : ''}</div></div></li>`;
  const bk = backupCards().map(c => ({ c, need: c.items.map(i => foodById(i.foodId)).filter(f => f && !pantryHas(f.id)) }));
  const body = dialog(`<h2>${quick ? '🏃 Late tonight' : 'Tonight for ' + PN() + ''} · ${fmtDay(d)}</h2>
    <div class="row gap">${Object.entries(OUT).map(([k, l]) => `<button class="mini ${(S.plan[d] || {}).out === k ? 'primary' : 'ghost'}" data-tout="${k}">${l}</button>`).join('')}</div>
    ${quick ? '' : meats.length ? `<label>Needs eating?</label><div class="chips">${meats.map(f => `<button class="chip sm ${uf[f.id] ? 'on' : ''}" data-uf="${f.id}">${esc(sn(f))}</button>`).join('')}</div>` : ''}
    ${quick && bk.length ? `<h3>🧊 Freezer backups</h3><ul class="list">${bk.filter(x => bkIn(x.c)).map(row).join('') || '<li class="muted small">None in the freezer</li>'}</ul>` : ''}
    <h3>${quick ? 'Quick to cook' : 'Best matches'}</h3><input name="tq" placeholder="🔍 Search cards or an ingredient (mince…)" autocomplete="off" enterkeyhint="search"><ul class="list" id="tList"></ul>
    ${quick ? `<h3>🛒 Buy on the way home</h3><div class="chips">${BUY_IDEAS.map(x => `<button class="chip sm" data-tbuy="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : '<p><button class="mini ghost" id="tLate">🏃 Late: quick, freezer or buy</button></p>'}`, null, 'Close');
  $$('[data-uf]', body).forEach(b => b.onclick = e => { e.preventDefault(); const k = b.dataset.uf; uf[k] ? delete uf[k] : uf[k] = today(); save(); closeDlg(); pickTonight(d, quick); });
  const all = [...rankDinners(d), ...bk], top = rankDinners(d, quick).slice(0, quick ? 5 : 8);
  const bindPick = () => $$('[data-tpick]', body).forEach(b => b.onclick = () => { setTonight(d, b.dataset.tpick); closeDlg(); render(); toast('Tonight: ' + cardById(b.dataset.tpick).name); });
  const drawList = () => { const q = body.tq.value.trim().toLowerCase(), l = q ? all.filter(x => (x.c.name + ' ' + x.c.items.map(i => (foodById(i.foodId) || {}).name || '').join(' ')).toLowerCase().includes(q)).slice(0, 25) : top;
    $('#tList', body).innerHTML = l.map(row).join('') || `<li class="muted small">${q ? 'No card matches' : 'No cards yet'}</li>`; bindPick(); };
  body.tq.oninput = drawList; if (typeof noEnterSubmit === 'function') noEnterSubmit(body.tq); drawList();
  $$('[data-tout]', body).forEach(b => b.onclick = e => { e.preventDefault(); setTonight(d, null, { out: b.dataset.tout }); closeDlg(); render(); toast('Tonight: ' + OUT[b.dataset.tout]); });
  $$('[data-tbuy]', body).forEach(b => b.onclick = e => { e.preventDefault(); setTonight(d, null, { buy: b.dataset.tbuy }); closeDlg(); render(); });
  const tl = $('#tLate', body); if (tl) tl.onclick = e => { e.preventDefault(); closeDlg(); pickTonight(d, true); };
}

// Food › Plan: today, tomorrow, my rails, freezer backups
function dinnerView() {
  dinnerSetup(); if (!partnerOn()) return myDayView();
  const d = today(), t = addDays(d, 1), p = S.plan[d] || {}, pt = S.plan[t] || {};
  autoTonight(d);
  const bf = S.cards.filter(c => c.slot === 'Breakfast').sort((a, b) => (b.stars || 0) - (a.stars || 0));
  const chips = (list, cur, attr, day) => list.map(c => `<button class="chip sm ${cur && cur.id === c.id ? 'on' : ''}" data-${attr}="${day}|${c.id}">${esc(c.name)}</button>`).join('');
  const lunch = dd => { const l = mealCards(dd, 'Lunch')[0]; return l ? `${esc(l.name)} <span class="muted small">· your meat + greens</span>` : '<span class="muted small">no leftovers: log what you eat</span>'; };
  const bk = backupCards(), have = bk.filter(bkIn);
  return `<div class="card"><div class="muted small">Tonight for ${PN()} · ${fmtDay(d)}</div>${tonightLine(d)}
    <div class="row gap">${p.cooked && p.cooked.Dinner ? '<button class="mini" data-tcook>✓ Cooked · undo</button>' : `<button class="mini" data-tswap>Change</button><button class="mini ghost" data-late="late">🏃 Late</button>${tonightCard(d) ? '<button class="mini primary" data-tcook>Cooked ✓</button>' : ''}`}</div></div>
  <div class="card"><h2>Your day</h2>
    <label>Pre-workout</label><div class="chips">${chips(S.cards.filter(c => c.slot === 'Pre-workout'), cardById(S.settings.fixed['Pre-workout']), 'pw', d)}</div>
    <label>Breakfast</label><div class="chips">${chips(bf, myBreakfast(d)[0], 'bf', d)}</div>
    <div class="pslot"><span class="muted small">Lunch</span> ${lunch(d)}</div>
    <div class="pslot"><span class="muted small">Snack</span> ${esc((cardById(S.settings.fixed.Snack) || {}).name || '-')}</div>
    <label>Dinner when you get home</label><div class="chips">${chips(homeCards(), myDinner(d)[0], 'hp', d) || '<span class="muted small">Open a meal, Edit, Planning: Dinner at home</span>'}</div></div>
  <div class="card"><h2>Tomorrow · ${fmtDay(t)}</h2>
    <label>Breakfast jar to make tonight</label><div class="chips">${chips(bf, myBreakfast(t)[0], 'bf', t)}</div>
    <div class="pslot"><span class="muted small">Lunch</span> ${lunch(t)}</div>
    <p class="muted small">Tomorrow's dinner for ${PN()} is picked in the morning from what's in.</p></div>
  <div class="card"><h2>🧊 Freezer backups <span class="muted small">${have.length} in</span></h2>
    ${bk.length ? `<ul class="list">${bk.map(c => `<li><div class="grow">${esc(c.name)}</div>${bkIn(c) ? '<span class="good small">✓ in</span>' : `<button class="mini ghost" data-bkshop="${c.id}">+ Shop</button>`}</li>`).join('')}</ul>` : ''}
    <p class="muted small">Keep 2-3 in for late nights. To add one: open a meal, Edit, Planning.</p></div>
  <div class="row gap"><button class="grow" id="canMake">What can I make now?</button></div>`;
}
function bindDinner(v) {
  bindTonight(v);
  $$('[data-bf]', v).forEach(b => b.onclick = () => { const [d, id] = b.dataset.bf.split('|'); dayPlan(d).bfast = id; save(); render(); });
  $$('[data-pw]', v).forEach(b => b.onclick = () => { S.settings.fixed['Pre-workout'] = b.dataset.pw.split('|')[1]; save(); render(); });
  $$('[data-hp]', v).forEach(b => b.onclick = () => { const [d, id] = b.dataset.hp.split('|'); dayPlan(d).home = id; save(); render(); });
  $$('[data-ln]', v).forEach(b => b.onclick = () => { const [d, id] = b.dataset.ln.split('|'); dayPlan(d).lunch = id; save(); render(); });
  $$('[data-sn]', v).forEach(b => b.onclick = () => { const [d, id] = b.dataset.sn.split('|'); dayPlan(d).snack = id; save(); render(); });
  $$('[data-rc]', v).forEach(b => b.onclick = () => { S.settings.fixed.Recovery = b.dataset.rc.split('|')[1]; save(); render(); });
  $$('[data-bkshop]', v).forEach(b => b.onclick = () => { const c = cardById(b.dataset.bkshop); S.extras ||= [];
    for (const i of c.items) { const f = foodById(i.foodId); if (f && !S.extras.some(x => xName(x) === sn(f))) S.extras.push({ id: uid(), key: f.key || f.id, name: sn(f), qty: 1, cat: f.cat || 'Food' }); }
    save(); toast('Added to Shop ✓'); });
  const cm = $('#canMake', v); if (cm) cm.onclick = canMakeDialog;
}

// Food › Plan when you only plan for yourself: your day and tomorrow, one row of choices per meal
function myDayView() {
  if (!S.cards.length) return `<div class="card center empty"><div class="h">No meals to plan yet</div><p class="muted small">Add a few under Meals. Then you can put them on a day here, and the shopping list follows.</p></div>`;
  const d = today(), t = addDays(d, 1), fx = S.settings.fixed;
  const chips = (list, cur, attr, day) => list.map(c => `<button class="chip sm ${cur && cur.id === c.id ? 'on' : ''}" data-${attr}="${day}|${c.id}">${esc(c.name)}</button>`).join('') || '<span class="muted small">No cards yet</span>';
  const of = type => S.cards.filter(c => c.slot === type && !c.arch).sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.name.localeCompare(b.name));
  const kc = cs => { const t2 = cs.reduce((a, c) => { const x = cardTotals(c); return { kcal: a.kcal + x.kcal, p: a.p + x.p }; }, { kcal: 0, p: 0 }); return t2; };
  const day = dd => { const all = SLOTS.flatMap(sl => myCards(dd, sl.id)), tt = kc(all);
    return `<p class="muted small">Planned: ${r0(tt.kcal)} kcal · ${r0(tt.p)} g protein (target ${S.settings.kcal} kcal · ${S.settings.p} g)</p>
    <label>Breakfast</label><div class="chips">${chips(of('Breakfast'), myBreakfast(dd)[0], 'bf', dd)}</div>
    <label>Lunch</label><div class="chips">${chips(lunchCards().length ? lunchCards() : of('Meal').filter(c => !c.home && !c.backup), myLunch(dd)[0], 'ln', dd)}</div>
    <label>Snack</label><div class="chips">${chips(of('Snack'), mySnack(dd)[0], 'sn', dd)}</div>
    <label>Dinner</label><div class="chips">${chips(homeCards(), myDinner(dd)[0], 'hp', dd)}</div>
    ${SLOT_IDS.includes('Recovery') ? `<label>After training</label><div class="chips">${chips(of('Recovery'), cardById(fx.Recovery), 'rc', dd)}</div>` : ''}
    <label>Pre-workout</label><div class="chips">${chips(of('Pre-workout'), cardById(fx['Pre-workout']), 'pw', dd)}</div>`; };
  return `<div class="card"><h2>Today · ${fmtDay(d)}</h2>${day(d)}</div>
  <div class="card"><h2>Tomorrow · ${fmtDay(t)}</h2>${day(t)}</div>
  <p class="muted small">Pick a card to change that meal for the day. Lunch and dinner choices are set under Edit, Planning on each meal.</p>
  <div class="row gap"><button class="grow" id="canMake">What can I make now?</button></div>`;
}
