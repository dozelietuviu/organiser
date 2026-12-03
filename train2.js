/* Organiser: easier training.
   - A muscle-group day (Full body, Upper, Lower, or one group) builds a short session itself:
     one exercise per muscle group (5-6), the one you did longest ago first, so it rotates.
     You see the list first and can swap (↻) or remove any exercise before starting.
   - Logging: each exercise starts as "same as last time" — one tap and it's done.
     Edit opens the per-set rows only if something was different.
   - Progression nudge: if you hit all the reps last time, it suggests a little more weight.
   - Add exercise: search box + muscle-group filter.
   Loaded before app.js; only functions here. */
'use strict';

// which muscle groups a day type uses (5-6 exercises)
const PLAN_GROUPS = {
  // 90-minute mornings: 6 exercises (core + cardio: 4 core and a cardio block)
  'Full body': ['Legs', 'Pull', 'Push', 'Glutes', 'Shoulders', 'Core'],
  'Upper body': ['Pull', 'Push', 'Pull', 'Shoulders', 'Push', 'Arms'],
  'Lower body': ['Legs', 'Glutes', 'Legs', 'Glutes', 'Legs', 'Glutes'],
  'Core + cardio': ['Core', 'Core', 'Core', 'Core'], // + cardio machines picked at the start (pickCardio)
};
// ESTERA's week from 2 Dec 2026: 90 min gym mornings (8:45-10:15), set once; she can still change it in Train
function trainWeekV2() {
  if (S.trainWeekV2) return; const t = T();
  [['Lower body', 'Cardio'], ['Core + cardio', 'Walk'], ['PT with James', 'Cardio'], ['Core + cardio', 'Walk'], ['Upper body', 'Cardio'], ['Full body', 'Walk'], ['Rest', 'Rest']]
    .forEach(([am, pm], i) => t.week[i] = { am, pm });
  S.trainWeekV2 = 1; save();
}
// last date an exercise was done ('' = never), so the longest-rested one comes first
const lastDone = id => { const l = T().logs.filter(x => x.items.some(i => i.ex === id)).map(x => x.date).sort(); return l[l.length - 1] || ''; };
function buildSession(plan, avoid = []) {
  const t = T(), groups = PLAN_GROUPS[plan] || Array(5).fill(plan), picked = [];
  for (const g of groups) {
    const pool = t.ex.filter(e => e.group === g && !picked.includes(e.id) && !avoid.includes(e.id)).sort((a, b) => lastDone(a.id).localeCompare(lastDone(b.id)) || a.name.localeCompare(b.name));
    if (pool[0]) picked.push(pool[0].id);
  }
  return picked;
}
// the next exercise in the same group (for ↻)
function swapFor(id, inList) {
  const e = exById(id), pool = T().ex.filter(x => x.group === e.group && x.id !== id && !inList.includes(x.id)).sort((a, b) => lastDone(a.id).localeCompare(lastDone(b.id)));
  return pool[0] ? pool[0].id : null;
}
// preview: swap / remove before starting
function sessionPreview(plan, ids, start) {
  const row = (id, i) => { const e = exById(id); return `<li><div class="grow">${esc(e.name)}<div class="muted small">${e.group} · ${e.sets}×${esc(e.reps)} · last ${esc(lastTxt(e))}</div></div><button class="mini ghost" data-sw="${i}" title="Swap">↻</button><button class="mini ghost" data-rm="${i}" title="Remove">✕</button></li>`; };
  const body = dialog(`<h2>${esc(plan)}</h2><p class="muted small">${ids.length} exercises, the ones you did longest ago. ↻ swaps for another in the same group.</p><ul class="list" id="spl">${ids.map(row).join('')}</ul><p><button class="mini ghost" id="spAdd">+ Add one</button></p>`, () => { if (!ids.length) { toast('Keep at least one'); return false; } setTimeout(() => start(ids)); }, 'Start');
  const redraw = () => { $('#spl', body).innerHTML = ids.map(row).join(''); bind(); };
  const bind = () => {
    $$('[data-sw]', body).forEach(b => b.onclick = e => { e.preventDefault(); const i = +b.dataset.sw, n = swapFor(ids[i], ids); if (n) { ids[i] = n; redraw(); } else toast('No other exercise in that group'); });
    $$('[data-rm]', body).forEach(b => b.onclick = e => { e.preventDefault(); ids.splice(+b.dataset.rm, 1); redraw(); });
  };
  bind();
  $('#spAdd', body).onclick = e => { e.preventDefault(); exercisePicker(ids, id => { ids.push(id); sessionPreview(plan, ids, start); }); };
}
// search + group filter
function exercisePicker(exclude, onPick) {
  const t = T();
  const body = dialog(`<h2>Add exercise</h2><input name="xq" placeholder="Search exercises" autocomplete="off" enterkeyhint="search">
    <div class="chips">${['All', ...GROUPS.filter(g => g !== 'Cardio')].map(g => `<button class="chip sm ${g === 'All' ? 'on' : ''}" data-xg="${g}">${g}</button>`).join('')}</div><ul class="list" id="xres"></ul>`, null);
  let grp = 'All';
  const draw = () => { const q = fold(body.xq.value);
    const l = t.ex.filter(e => !exclude.includes(e.id) && (grp === 'All' || e.group === grp) && (!q || fold(e.name).includes(q)));
    $('#xres', body).innerHTML = l.map(e => `<li data-xp="${e.id}"><div class="grow">${esc(e.name)}<div class="muted small">${e.group} · last ${esc(lastTxt(e))}</div></div><span>＋</span></li>`).join('') || '<li class="muted small">Nothing found. Add it under Exercise cards.</li>';
    $$('[data-xp]', body).forEach(li => li.onclick = () => { closeDlg(); onPick(li.dataset.xp); }); };
  $$('[data-xg]', body).forEach(b => b.onclick = e => { e.preventDefault(); grp = b.dataset.xg; $$('[data-xg]', body).forEach(x => x.classList.toggle('on', x === b)); draw(); });
  body.xq.oninput = draw; noEnterSubmit(body.xq); draw();
}
// progression: hit the top of the rep range on every set last time -> suggest a bit more
const topReps = r => { const n = String(r || '').match(/\d+/g); return n ? Math.max(...n.map(Number)) : 0; };
function nudge(e) {
  const last = T().logs.slice().reverse().find(l => l.items.some(i => i.ex === e.id)), it = last && last.items.find(i => i.ex === e.id);
  if (!it || !it.sets.length) return null;
  const w = parseFloat(it.sets[0].w), target = topReps(e.reps); if (!(w > 0) || !target) return null;
  if (!it.sets.every(s => parseFloat(s.w) >= w && (parseInt(s.r) || 0) >= target)) return null;
  const step = /db|dumbbell|kettlebell/i.test(e.name) ? 1 : ['Legs', 'Glutes'].includes(e.group) ? 5 : 2.5;
  return { from: w, to: w + step };
}
// one card per exercise in the live session: "same as last time" = one tap
function liveExCard(it, i) {
  const e = exById(it.ex) || { name: '?', sets: 3, reps: '' }, doneN = it.sets.filter(s => s.done).length, all = doneN === it.sets.length && it.sets.length;
  const sum = it.sets.length ? `${esc(it.sets[0].w || '?')}${/^[\d.]+$/.test(it.sets[0].w) ? ' kg' : ''} × ${esc(it.sets[0].r || e.reps)} × ${it.sets.length} sets` : 'no sets';
  const n = !all && nudge(e), fresh = !(e.last && e.last.w), cue = String(e.cues || '').split('|')[0].trim();
  if (!it.open) return `<div class="card exlive ${all ? 'exdone' : ''}"><div class="row"><div class="grow"><div class="h">${all ? '✓ ' : ''}${esc(e.name)}</div><div class="muted small">${sum}${cue ? ' · ' + esc(cue) : ''}</div></div>
      ${all ? `<button class="mini ghost" data-exundo="${i}">Undo</button>` : fresh ? `<button class="primary" data-exopen="${i}">Log it</button>` : `<button class="primary" data-exsame="${i}">✓ Same</button>`}</div>
    ${n ? `<div class="note info sm">↑ You hit all your reps last time. Try ${n.to} kg today. <button class="mini" data-exup="${i}|${n.to}">Use ${n.to} kg</button></div>` : ''}
    ${fresh && !all ? '<p class="muted small">First time: pick a weight you could lift for about 3 more reps, then log it.</p>' : ''}
    ${all ? '' : `<div class="row gap"><button class="mini ghost" data-exopen="${i}">Edit sets</button><span class="grow"></span><button class="mini ghost del" data-rmex="${i}">Skip</button></div>`}</div>`;
  return null; // open: the original per-set editor is shown
}
function bindLiveEasy(v) {
  const L = T().live, at = s => s.split('|');
  $$('[data-exsame]', v).forEach(b => b.onclick = () => { L.items[+b.dataset.exsame].sets.forEach(s => { s.done = true; }); save(); render(); });
  $$('[data-exundo]', v).forEach(b => b.onclick = () => { L.items[+b.dataset.exundo].sets.forEach(s => { s.done = false; }); save(); render(); });
  $$('[data-exopen]', v).forEach(b => b.onclick = () => { L.items[+b.dataset.exopen].open = true; save(); render(); });
  $$('[data-exclose]', v).forEach(b => b.onclick = () => { const it = L.items[+b.dataset.exclose]; it.open = false; if (!it.sets.some(x => x.done)) it.sets.forEach(x => { x.done = true; }); save(); render(); });
  $$('[data-exup]', v).forEach(b => b.onclick = () => { const [i, w] = at(b.dataset.exup); L.items[+i].sets.forEach(s => { s.w = w; }); save(); render(); toast(`${w} kg it is 💪`); });
}

// ESTERA's exercise cards, renamed 2 Dec 2026 to what's on the gym floor at Gym+ Europa (machines first).
// Same ids, so past logs stay linked. w: true = the equipment changed, so the last weight is cleared.
const EX_V2 = {
  'lowbar-squat': ['Smith machine squat', 'Legs', 4, '8-10', 'Bar on upper back, feet a little forward, sit down between heels, drive up', true],
  'highbar-eccentric': ['Smith machine squat, slow down (5 s)', 'Legs', 4, '5', 'Count 5 seconds on the way down, drive up fast'],
  'seated-db-press': ['Shoulder press machine', 'Shoulders', 3, '8-10', 'Back flat on the pad, press up without locking elbows', true],
  'pull-up': ['Assisted pull-up machine', 'Pull', 3, '8-12', 'Weight = help. Less help over time. Chest up, pull elbows down'],
  'bb-sldl': ['Romanian deadlift (dumbbells)', 'Glutes', 3, '10', 'Soft knees, push hips back until hamstrings stretch, squeeze glutes up'],
  'hammer-curl': ['Hammer curl (dumbbells)', 'Arms', 3, '10-12', 'Palms facing in, elbows at your sides'],
  'weighted-crunch': ['Ab crunch machine', 'Core', 3, '12-15', 'Curl ribs to hips, slow on the way back', true],
  'flat-bench': ['Smith machine bench press', 'Push', 4, '8', 'Bar to mid-chest, shoulder blades pinched'],
  'cable-row-traps': ['Cable face pull (rope)', 'Pull', 3, '12', 'Rope at face height, pull to your eyes, elbows high'],
  'rfe-lunge': ['Bulgarian split squat (back foot on bench)', 'Legs', 3, '8 each leg', 'Front knee over toes, drop straight down'],
  'cable-delt-fly': ['Cable lateral raise', 'Shoulders', 3, '12 each side', 'Cable low, raise arm to shoulder height'],
  'close-grip-tri': ['Close-grip press (triceps)', 'Arms', 3, '10', 'Hands shoulder-width, elbows close to body'],
  'sl-hip-thrust': ['Single-leg hip thrust (bench)', 'Glutes', 3, '8-10 each leg', 'Upper back on bench, push through heel, pause at top'],
  'plate-twist': ['Russian twist (weight plate)', 'Core', 3, '16', 'Lean back a little, turn shoulders side to side'],
  'bb-deadlift': ['Trap bar deadlift', 'Glutes', 4, '6-8', 'Stand in the middle, flat back, push the floor away'],
  'low-incline-db': ['Incline dumbbell press', 'Push', 3, '8-10', 'Bench low incline, lower to upper chest'],
  'bb-row': ['Smith machine bent-over row', 'Pull', 3, '10', 'Hinge forward, pull bar to belly button', true],
  'ffe-lunge': ['Lunge, front foot on step', 'Legs', 3, '10 each leg', 'Front foot on a step, back knee down slow'],
  'cable-rdl': ['Cable Romanian deadlift', 'Glutes', 3, '12', 'Low cable between legs, hips back, squeeze up'],
  'db-lateral': ['Lateral raise (dumbbells)', 'Shoulders', 3, '10-12', 'Raise to shoulder height, soft elbows'],
  'seated-cable-row': ['Seated cable row', 'Pull', 3, '10-12', 'Tall chest, pull handle to lower ribs, squeeze'],
  'incline-bb': ['Incline Smith machine press', 'Push', 4, '8', 'Bench at 30°, bar to upper chest', true],
  'incline-curl': ['Incline dumbbell curl', 'Arms', 3, '10-12', 'Bench at 45-60°, arms hang straight, curl slow'],
  'plank-pullthrough': ['Plank with dumbbell pull-through', 'Core', 3, '30 s', 'High plank, drag the dumbbell under you, hips still'],
  'push-up': ['Push-ups', 'Push', 4, '8-10', 'Knees down is fine. Chest to floor'],
  'inverted-row': ['Inverted row (Smith machine bar)', 'Pull', 4, '10-12', 'Bar at hip height, body straight, chest to bar'],
  'split-squat': ['Smith machine split squat', 'Legs', 4, '6-8 each leg', 'Long stance, drop back knee straight down'],
  'rear-delt-fly': ['Reverse pec deck (rear delts)', 'Shoulders', 3, '12-15', 'Face the pad, sweep arms back wide', true],
  'oh-tricep': ['Cable overhead triceps extension', 'Arms', 3, '10-12', 'Rope, face away, elbows by ears'],
  'v-situp': ['V-sit-ups', 'Core', 3, '10-12', 'Arms and legs meet in the middle'],
  'lying-leg-curl': ['Lying leg curl machine', 'Legs', 3, '10-12', 'Hips down on the pad, curl heels to glutes'],
  'lat-pulldown': ['Lat pulldown machine', 'Pull', 3, '8-12', 'Bar to upper chest, elbows down and back'],
  'leg-press': ['Leg press machine', 'Legs', 4, '10-12', 'Feet mid-plate, lower to 90°, push through heels'],
  'bb-hip-thrust': ['Hip thrust machine', 'Glutes', 4, '8-10', 'Upper back on pad, pause 1 s at the top'],
  'chest-supported-row': ['Seated row machine (chest pad)', 'Pull', 3, '10-12', 'Chest on pad, pull handles back, pause'],
  'cable-crunch': ['Cable crunch (rope)', 'Core', 3, '12-15', 'Kneel, rope by head, crunch elbows to thighs'],
  'chest-press-machine': ['Chest press machine', 'Push', 4, '8-10', 'Handles at mid-chest, press out, slow back'],
  'seated-cable-row-sternum': ['Wide-grip seated cable row', 'Pull', 3, '10-12', 'Wide bar, pull to lower chest'],
  'cable-tricep-pushdown': ['Triceps pushdown (cable)', 'Arms', 3, '10-12', 'Elbows pinned, push rope down'],
  'leg-extension': ['Leg extension machine', 'Legs', 3, '10-12', 'Knee lines up with the pivot, lift and lower slow'],
  'standing-calf-raise': ['Calf raise machine', 'Legs', 3, '12-15', 'Deep stretch at the bottom, pause at the top'],
  'cardio-stretch-block': ['Cardio machine + stretch', 'Cardio', 1, '45 min', 'Treadmill, bike or stair climber 30 min, then 15 min stretch'],
};
const EX_NEW = [
  ['abductor-machine', 'Hip abductor machine (outer thigh)', 'Glutes', 3, '12-15', 'Sit tall, push knees out, slow back in'],
  ['adductor-machine', 'Hip adductor machine (inner thigh)', 'Legs', 3, '12-15', 'Squeeze knees together, slow back out'],
  ['glute-kickback-machine', 'Glute kickback machine', 'Glutes', 3, '12 each leg', 'Push the pad back with your heel, squeeze at the top'],
  ['seated-leg-curl', 'Seated leg curl machine', 'Legs', 3, '10-12', 'Pad above heels, curl down, slow up'],
  ['back-extension', 'Back extension bench', 'Glutes', 3, '12-15', 'Hips on the pad, round down, squeeze glutes up'],
  ['pec-deck', 'Pec deck (chest fly machine)', 'Push', 3, '12', 'Elbows soft, bring pads together, slow back'],
  ['plank', 'Plank', 'Core', 3, '30-45 s', 'Elbows under shoulders, squeeze glutes, breathe'],
  ['knee-raise', 'Knee raises (captain\'s chair)', 'Core', 3, '10-12', 'Back on the pad, lift knees to chest, no swinging'],
  ['incline-walk', 'Incline treadmill walk', 'Cardio', 1, '20-30 min', 'Incline 8-12, speed 4.5-5.5, no holding on'],
  ['stair-climber', 'Stair climber', 'Cardio', 1, '15-20 min', 'Light hands, steady pace'],
];
function exercisesV2() {
  if (S.exV2) return; const t = T();
  for (const e of t.ex) { const v = EX_V2[e.id]; if (!v) continue; Object.assign(e, { name: v[0], group: v[1], sets: v[2], reps: v[3], cues: v[4] }); if (v[5] && e.last) e.last.w = ''; }
  for (const [id, name, group, sets, reps, cues] of EX_NEW) if (!t.ex.some(e => e.id === id)) t.ex.push({ id, name, group, sets, reps, cues, src: 'own' });
  // Gemini's own sessions (Full Body A, Focus…) go: days are built from the cards above. James's PT sessions stay.
  t.sessions = t.sessions.filter(s => s.src === 'PT');
  S.exV2 = 1; save();
}

// 3 Dec 2026: core is mat + dumbbells only (ESTERA). Same ids so past logs stay linked; equipment changed = last weight cleared.
const CORE_V3 = {
  'weighted-crunch': ['Dumbbell crunch (mat)', 3, '12-15', 'Lie on the mat, dumbbell on your chest, curl ribs to hips, slow down', true],
  'plate-twist': ['Russian twist (dumbbell)', 3, '16', 'Sit on the mat, lean back a little, turn the dumbbell side to side', true],
  'plank-pullthrough': ['Plank with dumbbell pull-through', 3, '30 s', 'High plank on the mat, drag the dumbbell under you, hips still'],
  'v-situp': ['V-sit-ups (mat)', 3, '10-12', 'Arms and legs meet in the middle'],
  'cable-crunch': ['Dead bug with dumbbell', 3, '10 each side', 'On your back, dumbbell held up over your chest, lower opposite arm and leg slowly, back flat', true],
  'plank': ['Plank (mat)', 3, '30-45 s', 'Elbows under shoulders, squeeze glutes, breathe'],
  'knee-raise': ['Reverse crunch (mat)', 3, '12', 'On your back, knees bent, roll hips off the mat, slow down', true],
};
const CORE_NEW = [
  ['hollow-hold', 'Hollow hold (mat)', 3, '20-30 s', 'Lower back pressed into the mat, arms and legs long, hold'],
  ['db-side-bend', 'Dumbbell side bend', 3, '12 each side', 'Stand tall, dumbbell in one hand, bend to the side and back up slowly'],
];
function coreV3() {
  if (S.coreV3) return; const t = T();
  for (const e of t.ex) { const v = CORE_V3[e.id]; if (!v) continue; Object.assign(e, { name: v[0], group: 'Core', sets: v[1], reps: v[2], cues: v[3] }); if (v[4] && e.last) e.last.w = ''; }
  for (const [id, name, sets, reps, cues] of CORE_NEW) if (!t.ex.some(e => e.id === id)) t.ex.push({ id, name, group: 'Core', sets, reps, cues, src: 'own' });
  S.coreV3 = 1; save();
}
