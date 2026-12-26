/* Organiser: meal and weight plan 2027 (starts 1 Jan 2027).
   Targets: 1,700-1,750 kcal (never under 1,400), protein 90-120 g (Fed bar fills at 110), 0.5-0.7 kg a week.
   18 Jun 2027: 82 kg (stretch 80), hold 4 weeks. Mar-May 2028: 65 kg.
   Meals: 09:00 shake + berries, 12:30 chicken + veg + kimchi, 16:00 one snack, 18:00 beef/fish/tofu + veg + buckwheat,
   around workouts banana or egg, after training (20:00 on rest days) skyr or half a shake.
   Everything here waits until 1 Jan: plan27V1() runs once on or after that day; plan27Slots() moves the meal times on every load.
   Loaded before app.js; only functions here. */
'use strict';

const PLAN27 = '2027-01-01';
const plan27On = () => today() >= PLAN27;
const P27 = { kcal: 1750, floor: 1400, p: 110, pMin: 90, pMax: 120, start: 96, startDate: PLAN27, goal: 82, stretch: 80, goalDate: '2027-06-18', marchCheck: '2027-03-31' };
const P27_SLOTS = [
  { id: 'Breakfast', time: '09:00', main: true },
  { id: 'Lunch', time: '12:30', main: true },
  { id: 'Snack', time: '16:00', main: false },
  { id: 'Dinner', time: '18:00', main: true },
  { id: 'Pre-workout', time: '19:15', main: false },
  { id: 'Recovery', time: '20:00', main: false },
];
const P27_RULES = [
  'Protein first, then veg, then carbs.',
  '20 minutes per meal. Stop at the first sign of fullness.',
  'No drinks with meals or for 30 minutes after.',
  'No grazing: the planned meals and one snack.',
  'Liver: 50-75 g, at most once a week (every 2 weeks if the multivitamin has retinol).',
  'Iron on waking with water and vitamin C. Coffee at least 1 hour after; calcium at least 2 hours away (ideally 4).',
];

// meal times move on 1 Jan, and an after-training slot appears
function plan27Slots() {
  if (!plan27On()) return;
  SLOTS.splice(0, SLOTS.length, ...P27_SLOTS.map(x => ({ ...x })));
  SLOT_IDS.splice(0, SLOT_IDS.length, ...SLOTS.map(x => x.id));
  if (!CARD_TYPES.includes('Recovery')) CARD_TYPES.splice(CARD_TYPES.indexOf('Snack') + 1, 0, 'Recovery');
}

function plan27V1() {
  if (S.plan27 || !plan27On() || !S.foods.length) return;
  const s = S.settings, food = (name, o) => { let f = S.foods.find(x => x.name === name); if (!f) { f = { id: uid(), kind: 'food', name, brand: '', fib: 0, ...o }; S.foods.push(f); } return f.id; };
  const byName = (re) => (S.foods.find(f => re.test(f.name)) || {}).id;
  // 1. targets: calories + protein only
  s.kcal = P27.kcal; s.cutKcal = P27.kcal; s.p = P27.p; s.c = 0; s.f = 0;
  // 2. foods the plan needs
  const skyr = food('Skyr, natural', { kcal: 63, p: 11, c: 4, f: .2, place: 'Fridge', shop: 'Lidl', sname: 'Skyr' });
  const edam = food('Edamame, shelled', { kcal: 121, p: 11.9, c: 8.9, f: 5.2, fib: 5.2, place: 'Freezer', shop: 'Lidl', sname: 'Edamame' });
  const rawChicken = byName(/^Chicken fillet/i);
  const chicken = food('Chicken breast, cooked', { kcal: 165, p: 31, c: 0, f: 3.6, place: 'Fridge', shop: 'Lidl', sname: 'Chicken', prep: { day: 6, keeps: 4, makes: 600 }, items: rawChicken ? [{ foodId: rawChicken, g: 800 }] : [] });
  const beef = food('Beef, lean, cooked', { kcal: 215, p: 27, c: 0, f: 12, place: 'Fridge', shop: 'Lidl', sname: 'Beef' });
  const fish = food('White fish, cooked', { kcal: 105, p: 23, c: 0, f: .9, place: 'Freezer', shop: 'Lidl', sname: 'White fish' });
  const veg = food('Vegetables, mixed', { kcal: 35, p: 2, c: 5, f: .3, fib: 2.6, place: 'Fridge', shop: 'Lidl', sname: 'Vegetables' });
  const powder = byName(/^Protein shake powder/i), berries = byName(/^Mixed berries/i) || byName(/berries/i), banana = byName(/^Banana$/i);
  const eggs = byName(/^Korean marinated eggs/i) || byName(/^Eggs/i), cottage = byName(/^Cottage cheese \(var/i) || byName(/^Cottage cheese/i);
  const apple = byName(/^Apples?$/i), kimchi = byName(/^Kimchi$/i), bw = byName(/^Buckwheat, cooked/i), oil = byName(/^Olive oil$/i), tofu = byName(/^Tofu/i);
  // 3. meal cards
  const card = (name, slot, items, extra = {}) => { let c = S.cards.find(x => x.name === name); if (!c) { c = { id: uid(), name, slot, items: items.filter(i => i.foodId), stars: 4, prep: 0, long: false, method: '', note: '', partner: false, partnerKcal: 0, plan27: 1, ...extra }; S.cards.push(c); } return c; };
  const bfast = card('Protein shake + berries', 'Breakfast', [{ foodId: powder, g: 30 }, { foodId: berries, g: 150 }], { note: '1 scoop + water, berries blended in or on the side. About 200 kcal, 25 g protein.' });
  card('Chicken, veg & kimchi', 'Meal', [{ foodId: chicken, g: 100 }, { foodId: veg, g: 250 }, { foodId: oil, g: 15 }, { foodId: kimchi, g: 50 }], { note: 'Lunch: 100 g cooked chicken (Sunday prep), veg with olive oil, kimchi.', lunch: true });
  card('Eggs, chicken & kimchi', 'Meal', [{ foodId: eggs, g: 100 }, { foodId: chicken, g: 50 }, { foodId: veg, g: 200 }, { foodId: oil, g: 10 }, { foodId: kimchi, g: 50 }], { note: 'Lunch: 2 eggs + 50 g chicken, veg with olive oil, kimchi.', lunch: true });
  const dinners = [
    card('Beef, veg & buckwheat', 'Meal', [{ foodId: beef, g: 110 }, { foodId: veg, g: 200 }, { foodId: bw, g: 80 }, { foodId: oil, g: 5 }], { home: true, note: '100-120 g cooked beef, veg, 80 g cooked buckwheat.' }),
    card('Fish, veg & buckwheat', 'Meal', [{ foodId: fish, g: 120 }, { foodId: veg, g: 200 }, { foodId: bw, g: 80 }, { foodId: oil, g: 10 }], { home: true, note: '100-120 g cooked fish, veg, 80 g cooked buckwheat.' }),
    card('Tofu, veg & buckwheat', 'Meal', [{ foodId: tofu, g: 120 }, { foodId: veg, g: 200 }, { foodId: bw, g: 80 }, { foodId: oil, g: 5 }], { home: true, note: '120 g tofu, veg, 80 g cooked buckwheat.' })];
  const snack = card('Skyr + berries', 'Snack', [{ foodId: skyr, g: 200 }, { foodId: berries, g: 80 }]);
  card('Cottage cheese + fruit', 'Snack', [{ foodId: cottage, g: 150 }, { foodId: apple, g: 100 }]);
  card('2 boiled eggs + fruit', 'Snack', [{ foodId: eggs, g: 100 }, { foodId: apple, g: 120 }]);
  card('Edamame', 'Snack', [{ foodId: edam, g: 150 }]);
  const rec = card('Skyr (after training)', 'Recovery', [{ foodId: skyr, g: 150 }], { note: '100-150 g skyr after training, or at 20:00 on rest days.' });
  card('Half protein shake', 'Recovery', [{ foodId: powder, g: 15 }], { note: 'Half a scoop with water.' });
  card('Boiled egg', 'Pre-workout', [{ foodId: eggs, g: 50 }]);
  // the old home plates step aside (kept, just not in the dinner rotation)
  S.plan27Old = { home: S.cards.filter(c => c.home && !dinners.includes(c)).map(c => c.id), fixed: { ...s.fixed } };
  for (const c of S.cards) if (c.home && !dinners.includes(c)) delete c.home;
  const bananaCard = S.cards.find(c => c.name === 'Banana' && c.slot === 'Pre-workout');
  Object.assign(s.fixed, { Breakfast: bfast.id, Snack: snack.id, Recovery: rec.id }); if (bananaCard) s.fixed['Pre-workout'] = bananaCard.id;
  // Sunday prep: chicken, buckwheat, eggs
  for (const f of S.foods) if (f.prep && [chicken, bw, eggs].includes(f.id)) f.prep.day = 6;
  // 6. new start point for "kg down since"
  const b = B(); b.start = { ...(b.start || {}), weight: P27.start, date: P27.startDate };
  S.plan27 = 1; save();
}

// the supplement list changes straight away too (vitamins aren't part of the 1 Jan food switch)
function plan27VitsV1() {
  if (S.plan27Vits || !(B().vitSlots || []).length) return;
  // 4. supplements (totals include the multivitamin; confirm after the blood test)
  const b = B(), slot = id => b.vitSlots.find(x => x.id === id);
  S.vitsOld = JSON.parse(JSON.stringify(b.vitSlots));
  const set = (id, title, time, items) => { let x = slot(id); if (!x) { x = { id, title, time, items: [] }; b.vitSlots.push(x); } Object.assign(x, { title, time, items }); };
  set('wake', 'On waking', '07:00', [{ id: 'iron', name: 'Iron + vitamin C', hint: '45-60 mg total, with water. Coffee 1 h later, calcium 2+ h away' }]);
  set('bfast', 'Breakfast', '09:00', []);
  set('lunch', 'Lunch', '12:30', [{ id: 'bmulti', name: 'Bariatric multivitamin' }, { id: 'b12', name: 'B12', hint: '350-1,000 mcg' }, { id: 'd3', name: 'D3', hint: '3,000 IU' }, { id: 'folate', name: 'Folate', hint: '400-800 mcg' }]);
  set('eve', 'Dinner', '18:00', [{ id: 'calc', name: 'Calcium citrate', hint: 'Max 500 mg, only if food was short of 1,200-1,500 mg', opt: true }]);
  set('bed', 'Before bed', '22:30', []);
  S.plan27Vits = 1; save();
}
// the goals change straight away (the plan itself starts 1 Jan)
function plan27GoalsV1() {
  if (S.plan27Goals || !S.goals) return;
  const G = (S.goals ||= {}).list ||= [], w = G.find(g => g.id === 'weight');
  if (w) Object.assign(w, { icon: '⚔️', title: '82 kg by 18 June (stretch 80)', track: 'weight', target: P27.goal, unit: 'kg', due: P27.goalDate,
    s: 'From 96 kg on 1 Jan to 82 kg by 18 Jun 2027 (stretch 80), then hold it for 4 weeks.',
    m: '7-day average on Body, losing 0.5-0.7 kg a week. 1,700-1,750 kcal and 90-120 g protein most days.',
    a: 'Shake breakfast, chicken lunch, one snack, beef/fish/tofu dinner with buckwheat, skyr after training. Protein first, 20-minute meals, no grazing.',
    r: 'Aistė\'s wedding, PCOS health, and the body to fight in.',
    todos: [...(w.todos || []), ...['Book blood test', 'Check multivitamin label', 'Ask the bariatric team or a dietitian to review this plan'].filter(t => !(w.todos || []).some(o => o.t === t)).map(t => ({ t }))] });
  if (!G.some(g => g.id === 'weight28')) G.push({ id: 'weight28', icon: '🏔️', title: '65 kg by spring 2028', track: 'weight', target: 65, unit: 'kg', due: '2028-05-31', log: [], checks: [], todos: [],
    s: 'After the 4-week hold, keep going to 65 kg between March and May 2028.', m: '7-day average on Body.', a: 'Same plan; adjust with the team.', r: 'Long-term health.', created: today(), later: today(), laterUntil: '2027-07-16' });
  S.plan27Goals = 1; save();
}
// Today warnings (added to the day's notes in app.js)
function plan27Warns(day, tot, h) {
  if (!plan27On() || day !== today() || onHoliday(day)) return [];
  const out = [];
  if (h >= 20 && tot.kcal > 0 && tot.kcal < P27.floor) out.push(['warn', `Only ${r0(tot.kcal)} kcal so far. Never go under ${P27.floor.toLocaleString('en')}: have the after-training skyr or a snack.`]);
  const adj = plan27Adjust(); if (adj && new Date().getDay() === 1) out.push(['info', adj]);
  return out;
}
// the ADJUST rules, judged on the 7-day average
function plan27Adjust(d = today()) {
  if (d < addDays(PLAN27, 14)) return '';
  const now = avgW(d), wk = avgW(addDays(d, -7)), w3 = avgW(addDays(d, -21));
  if (now && wk && wk - now > wk * .01) return `You lost ${r1(wk - now)} kg this week, over 1% of your weight. Add 150-200 kcal a day (also if you feel dizzy).`;
  if (d >= addDays(PLAN27, 21) && now && w3 && Math.abs(w3 - now) < .3) return 'Flat for 3 weeks. Check portions first (weigh everything for a week), then cut 100 kcal.';
  if (d >= P27.marchCheck && d <= '2027-04-30' && now && P27.start - now < 5) return `${r1(P27.start - now)} kg down by the end of March, under 5 kg. Ask your doctor about medication.`;
  return '';
}
// Body: the plan at a glance, progress against the line, the adjust check and the rules
function plan27Card(d = today()) {
  if (!plan27On()) return '';
  const now = avgW(d), weeks = Math.max(0, daysBetween(PLAN27, d) / 7), lineLo = P27.start - weeks * .7, lineHi = P27.start - weeks * .5;
  const left = daysBetween(d, P27.goalDate), need = now && left > 0 ? (now - P27.goal) / (left / 7) : null, adj = plan27Adjust(d);
  const where = !now ? 'Weigh in to see where you are on the line.' : now <= lineLo ? 'Ahead of the line (faster than 0.7 kg a week). Make sure you eat at least 1,700.' : now <= lineHi + .3 ? 'On track.' : `Behind the line by ${r1(now - lineHi)} kg.`;
  return `<div class="card plan27"><div class="row"><h2 class="grow">Plan 2027</h2><span class="muted small">to ${P27.goal} kg by ${fmtDay(P27.goalDate)}</span></div>
    <div class="row gap"><div class="grow"><div class="muted small">Now</div><div class="big">${now ? r1(now) : '—'}<span class="muted small"> kg</span></div></div>
      <div class="grow"><div class="muted small">On the line</div><div>${r1(lineLo)}-${r1(lineHi)} kg</div></div>
      <div class="grow right"><div class="muted small">Needed</div><div>${need != null ? (need > 0 ? `${r1(need)} kg/wk` : 'there ✓') : '—'}</div></div></div>
    <p class="small">${where}</p>${adj ? `<div class="note warn sm">${esc(adj)}</div>` : ''}
    <p class="muted small">${P27.kcal.toLocaleString('en')} kcal (never under ${P27.floor.toLocaleString('en')}) · protein ${P27.pMin}-${P27.pMax} g · 0.5-0.7 kg a week</p>
    <details><summary class="small">Rules</summary><ul class="small">${P27_RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details></div>`;
}
// period heaviness (low iron): a chip row on period days
const FLOWS = [['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy'], ['vheavy', 'Very heavy']];
function flowRow(d, ci) {
  if (!ci || ci.phase !== 'Period') return '';
  const f = ((B().sym || {})[d] || {}).flow;
  return `<div class="chips flowrow"><span class="muted small">Flow</span>${FLOWS.map(([k, l]) => `<button class="chip sm ${f === k ? 'on' : ''}" data-flow="${k}">${l}</button>`).join('')}</div>`;
}
function bindFlow(v, d) {
  $$('[data-flow]', v).forEach(b => b.onclick = () => { const s = (B().sym[d] ||= {}); s.flow = s.flow === b.dataset.flow ? undefined : b.dataset.flow; save(); render(); });
}

// Goals › Main goal: this week (Mon-today) against the plan: calories in range, protein, weigh-ins, training
function weekCheck(d = today()) {
  const mon = addDays(d, -dowIdx(d)), days = Array.from({ length: dowIdx(d) + 1 }, (_, i) => addDays(mon, i)).filter(x => !onHoliday(x));
  const kc = S.settings.kcal || P27.kcal, tots = days.map(x => ({ d: x, t: sumM(S.log[x] || []) })).filter(x => x.t.kcal > 0 || x.d < d);
  const inRange = tots.filter(x => x.t.kcal >= P27.floor && x.t.kcal <= kc + 100).length, prot = tots.filter(x => x.t.p >= P27.pMin).length;
  const weighed = days.filter(x => B().weights[x]).length, trained = ((S.train || {}).logs || []).filter(l => l.date >= mon && l.date <= d).length;
  const row = (l, n, of, ok) => `<div class="row"><span class="grow small">${l}</span><b class="${n >= ok ? 'good' : ''}">${n}/${of}</b></div>`;
  return `<div class="card compact weekcheck"><div class="muted small">This week so far</div>
    ${row(`Calories ${P27.floor.toLocaleString('en')}-${(kc + 100).toLocaleString('en')}`, inRange, days.length, days.length)}
    ${row(`Protein ${P27.pMin} g+`, prot, days.length, days.length)}
    ${row('Weighed in', weighed, days.length, Math.min(days.length, 5))}
    ${row('Training sessions', trained, 4, 4)}
    ${plan27On() && plan27Adjust(d) ? `<div class="note warn sm">${esc(plan27Adjust(d))}</div>` : ''}</div>`;
}
