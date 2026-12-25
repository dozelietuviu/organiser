/* Organiser: one-off tidy-up (Dec 2026), asked for after the usage review.
   Keeps what was used regularly before the holiday and moves the rest out of sight into S.archive
   (nothing is lost: it's still in the backup and can be brought back).
   - Chores never tapped (except the litter box wash)
   - Body care tapped fewer than 2 times
   - Beauty routine steps ticked on fewer than 2 days (actives on set days: fewer than 1); products never opened and not in a kept step
   - Meal cards eaten + planned fewer than 2 times (cards set as a fixed breakfast/snack/pre-workout stay)
   - Pantry lines not tied to a kept card, never marked Low/Out, never bought, not a regular
   Loaded before app.js; only functions here. */
'use strict';

function tidyV1() {
  if (S.tidyV1) return;
  const A = S.archive ||= {}, before = '2026-12-14';
  // chores
  const tapped = c => (c.log || []).filter(e => e.d < before).length;
  // (the 3-weekly litter box wash stays: it simply hadn't come round yet)
  const goC = CH().list.filter(c => !c.off && !MUST_DO.includes(c.name) && !c.keep && (tapped(c) === 0 || (isBody(c) && tapped(c) < 2)));
  A.chores = (A.chores || []).concat(goC); CH().list = CH().list.filter(c => !goC.includes(c));
  // beauty routine + products
  const b = S.beauty;
  if (b) {
    const days = id => Object.entries(b.done || {}).filter(([d, x]) => d < before && x[id]).length;
    // twice-a-week actives count with one tick
    const goS = b.steps.filter(s => !s.from && days(s.id) < ((s.days || []).length ? 1 : 2)), keepS = b.steps.filter(s => !goS.includes(s));
    const words = n => String(n).toLowerCase().match(/[a-z]{4,}/g) || [];
    const inStep = p => keepS.some(s => words(s.name).some(w => words(p.name).includes(w)));
    const goP = (b.products || []).filter(p => ![...PLAN_PRODUCTS, ...BODY_PRODUCTS, ...ROUTINE_PRODUCTS].some(x => x[0] === p.name) && !p.opened && !(p.hist || []).length && !p.spare && !inStep(p));
    A.beautySteps = goS; A.beautyProducts = goP;
    b.steps = keepS; b.products = (b.products || []).filter(p => !goP.includes(p));
  }
  // meal cards
  const use = {}, fixed = new Set(Object.values(S.settings.fixed || {}));
  for (const [d, es] of Object.entries(S.log)) if (d < before) for (const e of es) if (e.card) use[e.card] = (use[e.card] || 0) + 1;
  for (const [d, p] of Object.entries(S.plan)) if (d < before) for (const v of Object.values(p.meals || {})) for (const id of [].concat(v)) use[id] = (use[id] || 0) + 1;
  const goK = S.cards.filter(c => (use[c.id] || 0) < 2 && !fixed.has(c.id));
  A.cards = (A.cards || []).concat(goK); S.cards = S.cards.filter(c => !goK.includes(c));
  const gone = new Set(goK.map(c => c.id));
  for (const [d, p] of Object.entries(S.plan)) if (d >= today()) for (const [slot, v] of Object.entries(p.meals || {})) {
    const left = [].concat(v).filter(id => !gone.has(id)); if (left.length) p.meals[slot] = Array.isArray(v) ? left : left[0]; else delete p.meals[slot];
  }
  // pantry: ingredients of kept cards (and of their prepped foods), anything you marked or bought, regulars, counted items
  const keep = new Set();
  const addFood = id => { const f = foodById(id); if (!f || keep.has(f.id)) return; keep.add(f.id); if (f.stockAs) keep.add(f.stockAs); for (const i of f.items || []) addFood(i.foodId); if (f.buyAs) { const raw = S.foods.find(x => x.key === f.buyAs.key); if (raw) keep.add(raw.id); } };
  for (const c of S.cards) for (const i of c.items) addFood(i.foodId);
  const goP = {};
  for (const [id, p] of Object.entries(S.pantry)) {
    const f = foodById(id);
    if (!f || keep.has(id) || p.mark || (p.buys || []).length || (p.outs || []).length || f.kind === 'item' || f.prep || isAlways(f)) continue;
    goP[id] = p; delete S.pantry[id];
  }
  A.pantry = Object.assign(A.pantry || {}, goP);
  A.date = today(); S.tidyV1 = { chores: goC.length, steps: (A.beautySteps || []).length, products: (A.beautyProducts || []).length, cards: goK.length, pantry: Object.keys(goP).length };
  save();
}
