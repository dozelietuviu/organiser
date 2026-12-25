/* Organiser: body routine (Dec 2026) for papery winter skin, strawberry legs, friction bumps and chafing.
   Targeted BHA + heavy barrier care, never daily all-over acid. Shave Thu + Sun; the SA cleanser only on
   non-shave days (Mon, Wed, Sat), never right before or after shaving.
   The steps live with the skin routine (S.beauty.steps, when: 'body') and are ticked in Body › Beauty › Body care.
   They replace the old Shave / Moisturise body / Body scrub chore cards (a scrub on top of BHA is too much).
   Threading and tweezing stay learning chore cards.
   Loaded before app.js (after beauty.js); only functions here. */
'use strict';

const BODY_PRODUCTS = [
  ['CeraVe SA Smoothing Cleanser', 'Body', 12, 'Wash-off salicylic acid (BHA) + ceramides. Clears the follicles behind strawberry legs and friction bumps; short contact and rinsed off, so it\'s gentle on papery skin. Legs and outer thighs, 2-3x a week, never on shave days or broken bumps.'],
  ['CeraVe Moisturizing Cream', 'Body', 12, 'Rich, fragrance-free barrier cream with ceramides and hyaluronic acid. Every day on damp skin straight after the shower; also works as the shave glide.'],
];
function bodyPlanV1() {
  const b = BEA(); if (b.bodyPlan) return;
  const t = today(), mk = x => Object.assign({ id: uid(), days: null, rule: '', opt: false, active: '', note: '', when: 'body', from: t }, x);
  b.steps.push(
    mk({ name: 'SA Cleanser on legs', days: [0, 2, 5], active: 'bha', note: 'legs + outer thighs, lather 1-2 min, rinse · skip inner thighs or any tender bumps' }),
    mk({ name: 'Gentle wash', days: [1, 4], note: 'or plain water on dry zones · Fri: lets freshly shaved follicles settle' }),
    mk({ name: 'Shave', days: [3, 6], note: 'warm shower → slick glide (the cream or a plain conditioner on wet legs) → with the grain → rinse · no BHA today' }),
    mk({ name: 'CeraVe Moisturizing Cream', note: 'all over, on damp skin straight after the shower' }),
    mk({ name: 'Anti-chafe', opt: true, note: 'anti-chafe shorts or a thin balm on inner thighs on commute / work days · a thin occlusive dab on chafing patches' }),
  );
  for (const [name, cat, pao, about] of BODY_PRODUCTS) if (!b.products.some(p => p.name === name)) b.products.push({ id: uid(), name, cat, pao, opened: null, spare: 0, hist: [], about });
  // the old chore cards this replaces (kept in the archive), and face hair removal as learning cards
  const A = S.archive ||= {}, old = ['Shave', 'Moisturise body', 'Body scrub'];
  const go = CH().list.filter(c => isBody(c) && old.includes(c.name)); A.chores = (A.chores || []).concat(go); CH().list = CH().list.filter(c => !go.includes(c));
  const back = (name, nm, gap, labels) => {
    if (CH().list.some(c => c.name === nm)) return;
    const i = (A.chores || []).findIndex(c => c.name === name), c = i >= 0 ? A.chores.splice(i, 1)[0] : { id: uid(), area: 'Body care', fixed: false, must: false, log: [] };
    Object.assign(c, { keep: true, name: nm, gap: c.gap || gap, labels, off: false, due: addDays(t, 2), last: addDays(t, 2 - gap) }); CH().list.push(c);
  };
  back('Pluck eyebrows', 'Tweezing: brows + stray face hairs', 7, ['Overgrown', 'Done', 'Still neat', 'Barely any']);
  back('Upper lip threading', 'Threading: upper lip / face', 21, ['Visible', 'Done', 'Still smooth', 'Barely any']);
  b.bodyPlan = { v: 1, start: t }; save();
}
const BODY_GUARD = [
  ['Inner-thigh spots', 'Keep BHA off broken or inflamed bumps. Tender or oozing: barrier cream and keep the skin apart (fabric), no acid.'],
  ['Deep, painful lumps', 'Lumps that keep coming back, hurt, scar or tunnel need a dermatologist (folliculitis vs. hidradenitis suppurativa), not more acid.'],
  ['Darkening from rubbing', 'Friction beats formulas: soft, non-chafing layers on commute and work days do more than extra acid.'],
];
// oral care: a daily list like the body one; clay toothpaste is made monthly (a learning card)
function oralV1() {
  const b = BEA(); if (b.oral) return;
  const t = today(), mk = x => Object.assign({ id: uid(), days: null, rule: '', opt: false, active: '', note: '', when: 'oral', from: t }, x);
  b.steps.push(
    mk({ name: 'Coconut oil pulling', note: 'morning, before brushing · 1 tbsp, swish 5-10 min · spit into the bin, not the sink (it sets and blocks pipes)' }),
    mk({ name: 'Brush: clay toothpaste', alt: 0, note: 'homemade, alternate days with the dental-grade one' }),
    mk({ name: 'Brush: dental-grade toothpaste', alt: 1, note: 'alternate days with the clay one' }),
    mk({ name: 'Floss', note: 'every day, before the last brush' }),
    mk({ name: 'Mouthwash: cinnamon + clove water', note: 'homemade rinse' }),
  );
  if (!CH().list.some(c => c.name === 'Make clay toothpaste')) CH().list.push({ id: uid(), keep: true, name: 'Make clay toothpaste', area: 'Body care', gap: 30, fixed: false, must: false, labels: ['Ran out', 'Done', 'Still some left', 'Plenty left'], due: addDays(t, 3), last: addDays(t, -27), log: [] });
  b.oral = { v: 1, start: t }; save();
}
function oralBlock() {
  if (!BEA().oral) return '';
  const t = today(), dn = BEA().done[t] || {}, l = routine('oral', t), need = l.filter(s => !s.opt), left = need.filter(s => !dn[s.id]).length;
  const li = s => `<li><input type="checkbox" data-bstep="${s.id}" ${dn[s.id] ? 'checked' : ''}><div class="grow">${esc(s.name)}${s.note ? `<div class="muted small">${esc(s.note)}</div>` : ''}</div></li>`;
  return `<details><summary><b>🦷 Oral care</b> <span class="muted small">${need.length - left}/${need.length}${!left && need.length ? ' ✓' : ''}</span></summary><ul class="list">${l.map(li).join('')}</ul></details>`;
}
function bodyRoutineBlock() {
  if (!BEA().bodyPlan) return oralBlock();
  const t = today(), dn = BEA().done[t] || {}, l = routine('body', t), need = l.filter(s => !s.opt), left = need.filter(s => !dn[s.id]).length;
  const li = s => `<li><input type="checkbox" data-bstep="${s.id}" ${dn[s.id] ? 'checked' : ''}><div class="grow">${s.active ? '<b>' + esc(s.name) + '</b>' : esc(s.name)}${s.opt ? ' <span class="muted small">optional</span>' : ''}${s.note ? `<div class="muted small">${esc(s.note)}</div>` : ''}</div></li>`;
  return `<details open><summary><b>🚿 Shower & body · ${DOWS[dowIdx(t)]}</b> <span class="muted small">${need.length - left}/${need.length}${!left && need.length ? ' ✓' : ''}</span></summary><ul class="list">${l.map(li).join('')}</ul>
    <details><summary class="muted small">The week & guardrails</summary>
      <p class="muted small">Shave Thu + Sun · SA cleanser Mon, Wed, Sat · gentle wash Tue, Fri · cream every day. Never BHA right before or after shaving.</p>
      <ul class="list">${BODY_GUARD.map(([a, x]) => `<li><div class="grow"><b>${a}</b><div class="muted small">${x}</div></div></li>`).join('')}</ul></details></details>${oralBlock()}`;
}
// Dec 25: products to match the routines (skin plan, shower & body, oral care); old routine products to the archive
const ROUTINE_PRODUCTS = [
  ['Gentle body wash', 'Body', 12, 'Mild, fragrance-free wash for the Tue / Fri gentle days (or just water on dry zones).'],
  ['Razor', 'Body', 0, 'For the Thu + Sun shave. Shave with the grain over a slick glide of the cream or a plain conditioner.'],
  ['Dental-grade toothpaste', 'Oral', 12, 'Alternate days with the clay toothpaste.'],
  ['Dental floss', 'Oral', 0, 'Every day.'],
  ['Coconut oil (oil pulling)', 'Oral', 0, '1 tbsp in the morning before brushing, swish 5-10 min, spit into the bin.'],
  ['Bentonite clay (for toothpaste)', 'Oral', 0, 'For the clay toothpaste you make each month.'],
  ['Cinnamon + cloves (mouthwash)', 'Oral', 0, 'For the cinnamon and clove water rinse.'],
];
function productsV2() {
  const b = BEA(); if (b.productsV2) return;
  const old = ['Round Lab 1025 Dokdo Cleanser', 'The Ordinary Salicylic Acid 2% Solution', 'The Ordinary NMF + PhytoCeramides'];
  const A = S.archive ||= {}, go = b.products.filter(p => old.includes(p.name));
  A.beautyProducts = (A.beautyProducts || []).concat(go); b.products = b.products.filter(p => !go.includes(p));
  for (const [name, cat, pao, about] of ROUTINE_PRODUCTS) if (!b.products.some(p => p.name === name)) b.products.push({ id: uid(), name, cat, pao, opened: null, spare: 0, hist: [], about });
  b.productsV2 = 1; save();
}
