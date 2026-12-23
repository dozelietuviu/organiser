/* Organiser: 2027 skin plan (barrier first, then one active at a time).
   S.beauty.plan = { start, v, ready: {}, r4, r8 }. Steps carry from/until dates and ph (phases they belong to):
   the routine you have now runs until the start date, then the phased routine takes over by itself.
     Phase 1  weeks 1-2  calm the "burnt" baseline: cleanser + barrier cream only
     Phase 2  weeks 3-4  one active: azelaic acid in the morning
     Phase 3  weeks 5-6  retinol 2 nights a week (sandwiched)
     Phase 4  week 7+    maintenance: retinol 2-4 nights as tolerated, then audit
   Sunscreen stays every morning (retinol and azelaic acid make skin more sun-sensitive).
   Loaded before app.js (after beauty.js); only functions here. */
'use strict';

const PLAN_START = '2027-01-01';
const PHASES = [
  ['Calm the "burnt" baseline', 'Stop winter stinging and tightness. Get used to the oil without flooding T-zone pores.'],
  ['Introduce ONE active', 'Test azelaic acid for redness and clogged pores, with no retinol in the mix.'],
  ['Add retinol 2 nights a week', 'Build retinol tolerance while keeping redness in check.'],
  ['Maintenance & audit', 'Retinol 2-4 nights a week as tolerated (more isn\'t needed for results). Judge the real trend.'],
];
const planPhase = (d = today()) => { const p = BEA().plan; if (!p || d < p.start) return 0; const w = Math.floor(daysBetween(p.start, d) / 7) + 1; return w <= 2 ? 1 : w <= 4 ? 2 : w <= 6 ? 3 : 4; };
const skinWeek = (d = today()) => { const p = BEA().plan; return p && d >= p.start ? Math.floor(daysBetween(p.start, d) / 7) + 1 : 0; };
// a step is in today's routine if it's inside its dates and phases
const stepInPlan = (s, d) => (!s.from || d >= s.from) && (!s.until || d < s.until) && (!s.ph || s.ph.includes(planPhase(d)));

const PLAN_PRODUCTS = [
  ['CeraVe Hydrating Facial Cleanser', 'Skin', 12, 'Creamy, non-foaming cleanser with ceramides and hyaluronic acid. Cleans without stripping, so a windburnt barrier can recover.'],
  ['La Roche-Posay Toleriane barrier cream', 'Skin', 12, 'Minimal-ingredient barrier moisturiser (ceramides, niacinamide, thermal water). The base of the whole plan: every morning and night, and the buffer under retinol.'],
  ['The Ordinary Azelaic Acid Suspension 10%', 'Skin', 12, 'Calms redness and unclogs pores, evens out post-blemish marks. Mild tingle for 10-15 min is normal. Thick suspension that pills: thin layer, let it dry a minute, press don\'t rub.'],
  ['CeraVe Resurfacing Retinol Serum', 'Skin', 12, 'Encapsulated retinol with soothing helpers, for texture and post-blemish marks. Pea-sized, sandwiched between thin layers of cream, sunscreen every morning.'],
  ['The Ordinary Rose Hip Seed Oil', 'Skin', 6, 'Unrefined plant oil: a wind shield for dry cheeks and jawline, not all over (it can clog pores and oxidises: keep it cool and closed).'],
];
function skinPlanV1() {
  const b = BEA(); if (b.plan) return;
  const st = PLAN_START, mk = x => Object.assign({ id: uid(), days: null, rule: '', opt: false, active: '', note: '', from: st }, x);
  for (const s of b.steps) if (!s.until) s.until = st; // today's routine runs until the plan starts
  b.steps.push(
    mk({ name: 'Lukewarm rinse', when: 'am', note: 'or a tiny splash' }),
    mk({ name: 'Azelaic Acid 10%', when: 'am', ph: [2, 3, 4], active: 'aza', note: 'thin layer · over a light layer of cream if it tingles · skip any morning your skin feels raw' }),
    mk({ name: 'LRP Toleriane barrier cream', when: 'am' }),
    mk({ name: 'Rose hip oil', when: 'am', opt: true, rule: 'cold', active: 'oil', note: 'pea-sized, cheeks and jaw only, for harsh wind · not over azelaic unless heading into freezing wind' }),
    mk({ name: 'Sunscreen', when: 'am', note: 'every morning: retinol and azelaic make skin more sun-sensitive' }),
    mk({ name: 'Makeup remover', when: 'pm', opt: true, note: 'eye shadow nights only' }),
    mk({ name: 'CeraVe Hydrating Cleanser', when: 'pm' }),
    mk({ name: 'LRP Toleriane barrier cream', when: 'pm' }),
    mk({ name: 'CeraVe Retinol Serum', when: 'pm', ph: [3, 4], days: [0, 3], active: 'ret', note: 'pea-sized, after the cream (sandwich) · optional thin cream seal on top' }),
  );
  for (const [name, cat, pao, about] of PLAN_PRODUCTS) if (!b.products.some(p => p.name === name)) b.products.push({ id: uid(), name, cat, pao, opened: null, spare: 0, hist: [], about });
  b.plan = { start: st, v: 1, ready: {} }; b.actStart = st; b.thirdAsked = 0; delete b.thirdLater;
  save();
}

const PLAN_STOP = [
  ['Red flags: pause that product', 'Sharp burning (beyond a mild 10-15 min azelaic tingle), hives, swelling, puffy eyelids, a spreading rash.'],
  ['Barrier breach / over-exfoliated', 'Skin feels shiny-tight or "plastic", stings with plain water or the Toleriane, peels in sheets, raw red patches.'],
  ['Congestion / oil mismatch', 'Clusters of tiny closed bumps or inflamed spots exactly where the rose hip oil or thick layers sit.'],
];
const PLAN_WORKING = [[1, 2, 'Less tightness after washing; windy commutes sting less.'], [4, 8, 'Calmer baseline redness, softer surface, less "sandpaper" flaking.'], [8, 16, 'Pores look less packed (not erased), marks even out, fine texture smoother.']];
const PLAN_REVISIT = [
  ['Week 4', 'Azelaic acid still burning or flaking even buffered? Switch to a 15% prescription azelaic gel/foam, or drop it and keep retinol + barrier care.'],
  ['Week 8-12', 'Pores still filling heavily with steady cleansing and retinol nights? Ask a dermatologist about prescription retinoids, or a BHA once winter irritation is gone.'],
  ['Any time', 'If the redness is mostly flushing (heat, alcohol, spicy food, stress, visible little vessels mid-face) rather than dry windburn, get checked for rosacea before more anti-aging actives.'],
];
const PLAN_READY = [
  ['calm', 'Baseline calm: no burnt feeling, rawness, oozing or wind-chapped peeling for 2-4 weeks'],
  ['tolerate', 'Cleanser and barrier cream don\'t sting going on'],
  ['flush', 'Any flushing / rosacea tendency is quiet and managed, not flaring'],
  ['paused', 'Irritating topicals paused as the clinic says (usually several days to a week before)'],
  ['clear', 'No active infection or cold sore, no recent sunburn or tan, and a phototype-safe plan from a board-certified dermatologist'],
];

function skinPlanCard() {
  const b = BEA(), p = b.plan; if (!p) return '';
  const t = today(), ph = planPhase(t), wk = skinWeek(t), base = b.basicsUntil && t < b.basicsUntil;
  const irritated = [0, 1, 2].map(i => b.skin[addDays(t, -i)]).filter(k => k === 'irritated').length >= 2;
  const ask4 = wk >= 4 && !p.r4, ask8 = wk >= 8 && !p.r8;
  const head = ph ? `Phase ${ph} of 4 · week ${wk}${wk > 8 ? '' : ' of 8'}: <b>${PHASES[ph - 1][0]}</b>` : `Starts ${fmtDay(p.start)} · your current routine until then`;
  const li = (a, b2) => `<li><div class="grow"><b>${a}</b><div class="muted small">${b2}</div></div></li>`;
  return `<div class="card"><div class="row"><h2 class="grow">Skin plan 2027</h2></div>
    <p class="small">${head}</p>${ph ? `<p class="muted small">${PHASES[ph - 1][1]}</p>` : ''}
    ${base ? `<div class="note warn sm">🤍 Back to basics until ${fmtDay(b.basicsUntil)}: cleanser and barrier cream only. Then bring back one product at a time. <button class="mini ghost" id="spBaseEnd">End early</button></div>` : ''}
    ${irritated && !base ? '<div class="note warn sm">Irritated 2 of the last 3 days. If it stings with plain water or the cream, go back to basics. <button class="mini" id="spBase2">Back to basics 7 days</button></div>' : ''}
    ${ask4 ? `<div class="note sm">🔁 Week 4 check: how is the azelaic acid?<div class="chips"><button class="chip sm" data-sp4="ok">Fine / mild tingle</button><button class="chip sm" data-sp4="bad">Still burning or flaking</button></div></div>` : ''}
    ${ask8 ? `<div class="note sm">🔁 Week 8 check: are pores still filling heavily?<div class="chips"><button class="chip sm" data-sp8="ok">Better</button><button class="chip sm" data-sp8="bad">Still heavy</button></div></div>` : ''}
    ${p.r4 === 'bad' ? `<div class="note info sm">Azelaic acid isn't agreeing with you. Options: ask for a 15% prescription azelaic gel/foam, or drop it. <button class="mini" id="spDropAza">Drop azelaic</button></div>` : ''}
    ${p.r8 === 'bad' ? '<div class="note info sm">Time to ask a dermatologist about prescription retinoids, or a BHA once winter irritation has settled.</div>' : ''}
    <details><summary class="small"><b>The 4 phases</b></summary><ul class="list">${PHASES.map(([n, g], i) => li(`${i + 1}. ${n} <span class="muted small">weeks ${['1-2', '3-4', '5-6', '7+'][i]}</span>${ph === i + 1 ? ' ◀' : ''}`, g)).join('')}</ul></details>
    <details><summary class="small"><b>🚨 Stop or back off if…</b></summary><ul class="list">${PLAN_STOP.map(([a, x]) => li(a, x)).join('')}</ul>
      <p class="muted small">What to do: cleanser + barrier cream only for 5-7 days, then bring back one product at a time.</p>${base ? '' : '<button class="mini" id="spBase">🤍 Back to basics 7 days</button>'}</details>
    <details><summary class="small"><b>✨ Signs it's working</b></summary><ul class="list">${PLAN_WORKING.map(([a, z, x]) => li(`Weeks ${a}-${z}${wk >= a && wk <= z ? ' ◀ now' : ''}`, x)).join('')}</ul></details>
    <details><summary class="small"><b>🔁 When to revisit</b></summary><ul class="list">${PLAN_REVISIT.map(([a, x]) => li(a, x)).join('')}</ul></details>
    <details><summary class="small"><b>✅ Ready for a resurfacing procedure?</b> <span class="muted small">${Object.keys(p.ready).length}/${PLAN_READY.length}</span></summary>
      <p class="muted small">For non-ablative fractional resurfacing (or similar), matched to your skin type by a board-certified dermatologist. Tick what's true for you now:</p>
      <ul class="list">${PLAN_READY.map(([k, x]) => `<li><input type="checkbox" data-spready="${k}" ${p.ready[k] ? 'checked' : ''}><div class="grow small">${x}</div></li>`).join('')}</ul>
      ${Object.keys(p.ready).length === PLAN_READY.length ? '<p class="small">✓ All signs are there: worth booking a consultation.</p>' : ''}</details></div>`;
}
function bindSkinPlan(v) {
  const b = BEA(), p = b.plan; if (!p) return; const t = today();
  const basics = () => { b.basicsUntil = addDays(t, 7); b.pauseUntil = b.basicsUntil; save(); render(); toast('Back to basics for 7 days 🤍'); };
  for (const id of ['#spBase', '#spBase2']) { const x = $(id, v); if (x) x.onclick = basics; }
  const e = $('#spBaseEnd', v); if (e) e.onclick = () => { b.basicsUntil = null; b.pauseUntil = null; save(); render(); };
  $$('[data-sp4]', v).forEach(x => x.onclick = () => { p.r4 = x.dataset.sp4; save(); render(); });
  $$('[data-sp8]', v).forEach(x => x.onclick = () => { p.r8 = x.dataset.sp8; save(); render(); });
  const da = $('#spDropAza', v); if (da) da.onclick = () => { for (const s of b.steps) if (s.active === 'aza' && !s.until) s.until = t; p.r4 = 'dropped'; save(); render(); toast('Azelaic acid out of the routine'); };
  $$('[data-spready]', v).forEach(c => c.onchange = () => { if (c.checked) p.ready[c.dataset.spready] = 1; else delete p.ready[c.dataset.spready]; save(); render(); });
}
// before the start date: the new routine, listed but not active yet (no ticks)
function skinPlanPreview() {
  const b = BEA(), p = b.plan, t = today(); if (!p || t >= p.start) return '';
  const st = b.steps.filter(s => s.from === p.start && s.when !== 'body');
  const li = s => `<li><div class="grow">${esc(s.name)}${s.opt ? ' <span class="muted small">optional</span>' : ''}${s.ph ? ` <span class="muted small">from week ${s.ph[0] === 2 ? 3 : 5}${s.days ? ', ' + s.days.map(i => DOWS[i]).join(' + ') : ''}</span>` : ''}${s.note ? `<div class="muted small">${esc(s.note)}</div>` : ''}</div></li>`;
  const empty = !b.steps.some(s => s.when !== 'body' && s.when !== 'oral' && stepToday(s, t));
  return `${empty ? `<p class="muted small">No routine until ${fmtDay(p.start)}: the new one starts then.</p>` : ''}<details class="preview" ${empty ? 'open' : ''}><summary><b>🗓 New routine from ${fmtDay(p.start)}</b> <span class="muted small">not active yet</span></summary>
    <p class="muted small">☀️ Morning</p><ul class="list">${st.filter(s => s.when === 'am').map(li).join('')}</ul>
    <p class="muted small">🌙 Evening</p><ul class="list">${st.filter(s => s.when === 'pm').map(li).join('')}</ul>
    <p class="muted small">Weeks 1-2 are cleanser + barrier cream only. It switches over by itself on ${fmtDay(p.start)}.</p></details>`;
}
// Dec 23: the old routine is retired now instead of on the start date
function oldRoutineOffV1() {
  const b = BEA(), p = b.plan; if (!p || b.oldOff || today() >= p.start) return;
  for (const s of b.steps) if (s.until === p.start) s.until = today();
  b.oldOff = 1; save();
}
