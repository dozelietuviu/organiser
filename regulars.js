// Household › Regulars: things that come round again and again. Bins (learn how often each one fills),
// dishes (3 times a day, with stars and a streak) and the laundry baskets (laundry.js).
const RG = () => (S.regs ||= { bins: [], dishes: {}, best: 0 });
// [name, room, colour, start gap in days]
const BIN_SEED = [
  ['Bedroom bin', 'Bedrooms', 'yellow', 7], ['Toilet bin', 'Toilet', 'orange', 5], ['Bathroom bin', 'Bathroom', 'black', 7],
  ['Plastic & cardboard', 'Recycling', 'pink', 4], ['Food scraps', 'Kitchen', 'grey', 2], ['Glass', 'Recycling', 'glass', 14]
];
const BIN_COL = { yellow: ['#ffd23f', '#fff1a8'], orange: ['#ff8c2a', '#ffc08a'], black: ['#2b2b33', '#5d5d6e'], pink: ['#ff7eb6', '#ffc4de'], grey: ['#8f8f9c', '#c9c9d4'], glass: ['#2fa36b', '#8fe0b5'] };
function seedRegs() {
  const R = RG(); if (R.seeded) return;
  R.bins = BIN_SEED.map(([name, room, col, gap]) => ({ id: uid(), name, room, col, gap, log: [], at: Date.now() - gap * .5 * 864e5 }));
  // the old trash chores are replaced by the bins
  if (S.tasks) S.tasks.list = S.tasks.list.filter(c => !['Empty trash', 'Take out recycling'].includes(c.name));
  R.seeded = 1; save();
}
// learned gap: average days between the last 6 emptyings (needs 2), else the start guess
function binGap(b) {
  const ts = (b.log || []).slice(-7); if (ts.length < 3) return b.gap;
  const g = ts.slice(1).map((t, i) => (t - ts[i]) / 864e5); return Math.max(.5, r1(g.reduce((a, x) => a + x, 0) / g.length));
}
const binLevel = b => b.full ? Math.max(1, (Date.now() - b.at) / 864e5 / binGap(b)) : Math.min(1.4, (Date.now() - b.at) / 864e5 / (binGap(b) + (b.ext || 0)));
const binState = b => b.full ? (binLevel(b) >= 1.5 || Date.now() - b.full > 864e5 ? ['over', 'Overflowing!'] : ['full', 'Full, take it out']) : binLevel(b) >= 1 ? ['due', 'Probably full'] : binLevel(b) >= .6 ? ['mid', 'Filling up'] : ['low', `in ~${Math.max(1, Math.round(binGap(b) + (b.ext || 0) - (Date.now() - b.at) / 864e5))} days`];
const binsDue = () => RG().bins.filter(b => !b.off && ['due', 'full', 'over'].includes(binState(b)[0]));
const binsOverflow = () => RG().bins.filter(b => !b.off && binState(b)[0] === 'over').length ? 1 : 0; // a pet poop
function binAct(id, k) {
  const b = RG().bins.find(x => x.id === id); if (!b) return;
  if (k === 'out') { b.undo = { at: b.at, full: b.full, ext: b.ext }; if (!(b.log || []).length) b.log = [b.at]; b.log.push(Date.now()); b.log = b.log.slice(-12); b.at = Date.now(); b.full = null; b.ext = 0; toast(`${b.name} out ✓`); }
  if (k === 'full') { b.full = Date.now(); toast('Noted: full 🗑️'); }
  if (k === 'notyet') { b.ext = r1((Date.now() - b.at) / 864e5 - binGap(b) + 1); toast('Ok, I\'ll wait a bit longer'); }
  if (k === 'undo' && b.undo) { if (b.log.length && b.log[b.log.length - 1] === b.at) b.log.pop(); Object.assign(b, b.undo); b.undo = null; }
  save(); render();
}
// a trash bag in the bin's colour that fills up; tied when full, bits around it when overflowing
const BAG_ART = { low: ['..............', '..............', '..............', '..............', '..............', '..............', '...k......k...', '...kk....kk...', '...kbkkkkbk...', '..kbbbbbbbbk..', '..kbhbbbbbbk..', '.kbbhbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '..kbbbbbbbbk..', '...kkkkkkkk...'], mid: ['..............', '..............', '..............', '..............', '....k....k....', '....kk..kk....', '....kbkkbk....', '...kbbbbbbk...', '..kbhbbbbbbk..', '..kbhbbbbbbk..', '.kbbhbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '..kbbbbbbbbk..', '...kkkkkkkk...'], full: ['....t....t....', '.....t..t.....', '......tt......', '......kk......', '.....kbbk.....', '....kbhbbk....', '...kbhhbbbk...', '..kbhbbbbbbk..', '..kbhbbbbbbk..', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '..kbbbbbbbbk..', '...kkkkkkkk...'], over: ['....t....t....', '.....t..t.....', '......tt......', '......kk......', '.....kbbk.....', '....kbhbbk....', '...kbhhbbbk...', '..kbhbbbbbbk..', '..kbhbbbbbbk..', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', 'pkbbbbbbbbbbk.', '.kbbbbbbbbbbky', 'y.kbbbbbbbbk.p', 'p..kkkkkkkk.yy'] };
function bagSvg(col, lvl) {
  const [c, h] = BIN_COL[col] || BIN_COL.black;
  return pxArt(BAG_ART[lvl >= 1.5 ? 'over' : lvl >= 1 ? 'full' : lvl >= .5 ? 'mid' : 'low'], { b: c, h, k: '#14121f', t: '#ff8c2a', p: '#e2402c', y: '#ffd23f' });
}
function binTile(b) {
  const [st, txt] = binState(b);
  return `<button class="bintile ${st}" data-bin="${b.id}">${bagSvg(b.col, binLevel(b) + (st === 'over' ? .6 : 0))}<span class="small">${esc(b.name)}</span><span class="xs ${['full', 'over'].includes(st) ? 'warn' : 'muted'}">${txt}</span></button>`;
}
function binDialog(b) {
  const [st, txt] = binState(b), n = (b.log || []).length;
  const body = dialog(`<div class="row"><span class="binbig">${bagSvg(b.col, binLevel(b))}</span><div class="grow"><h2>${esc(b.name)}</h2><div class="muted small">${esc(b.room)} · ${txt}</div></div></div>
    <div class="row wrap gap" style="margin-top:10px"><button class="primary" data-ba="out">Took it out ✓</button>${b.full ? '' : '<button data-ba="full">It\'s full</button>'}${st === 'due' ? '<button class="ghost" data-ba="notyet">Not yet</button>' : ''}</div>
    <p class="small">${n >= 3 ? `Learned: it fills about every ${binGap(b)} days (from ${n - 1} times).` : `Guessing every ${b.gap} days for now. After 2 more emptyings it knows your rhythm.`}</p>
    <div class="row wrap gap">${b.undo ? '<button class="mini ghost" data-ba="undo">Undo last</button>' : ''}<label class="small">Start guess (days) <input name="gap" inputmode="numeric" value="${b.gap}" style="width:60px"></label></div>`, f => { const g = num(f.gap.value); if (g > 0) b.gap = g; });
  $$('[data-ba]', body).forEach(x => x.onclick = e => { e.preventDefault(); closeDlg(); binAct(b.id, x.dataset.ba); });
}

// ---- dishes: at least 3 times a day. Each wash is a plate; 3 plates = a star for the day, stars make a streak ----
const DISH_GOAL = 3;
const dishesOn = d => (RG().dishes[d] || []).length;
function dishStreak(d = today()) { let n = 0, x = dishesOn(d) >= DISH_GOAL ? d : addDays(d, -1); while (dishesOn(x) >= DISH_GOAL) { n++; x = addDays(x, -1); } return n; }
// dirty dishes pile up from the last wash (a plate every ~2.5 h while you're up)
function sinkPile() { const ts = RG().dishes[today()] || [], last = ts.length ? ts[ts.length - 1] : null, from = last || (dayStarted() ? atTime(today(), (B().wake || {})[calToday()] || '08:00') : Date.now()); return Math.max(0, Math.min(5, Math.floor((Date.now() - from) / 9e6))); }
function dishWash() {
  const R = RG(), d = today(); (R.dishes[d] ||= []).push(Date.now()); const n = dishesOn(d), s = dishStreak(d);
  if (n === DISH_GOAL) { R.best = Math.max(R.best || 0, s); toast(s > 1 ? `⭐ 3 for 3! ${s}-day streak 🔥` : '⭐ 3 for 3! Sparkling kitchen'); } else toast(n < DISH_GOAL ? `Dishes ✓ ${n}/${DISH_GOAL}` : 'Extra clean ✨');
  // keep 90 days
  for (const k of Object.keys(R.dishes)) if (k < addDays(d, -90)) delete R.dishes[k];
  save(); render();
}
function dishUndo() { const a = RG().dishes[today()]; if (a && a.length) { a.pop(); save(); render(); } }
const SINK_ART = (n, done) => {
  const rows = ['..............', '..............', '..............', '..............', '..............', '..............', '..............', '.kkkkkkkkkkkk.', '.kssssssssssk.', '.kssssssssssk.', '..kssssssssk..', '...kkkkkkkk...', '......kk......', '......kk......'].map(r => [...r]);
  for (let i = 0; i < n; i++) { const y = 7 - i - 1; for (let x = 3; x <= 10; x++) rows[y][x] = x === 3 || x === 10 ? 'k' : i % 2 ? 'q' : 'w'; rows[y][5 + (i % 3)] = 'f'; }
  if (done && !n) { rows[3][3] = rows[2][4] = rows[3][5] = rows[4][4] = 'y'; rows[1][10] = rows[0][11] = rows[1][12] = rows[2][11] = 'y'; }
  return pxArt(rows.map(r => r.join('')), { s: '#a9c9ec', w: '#fbfbf8', q: '#f1e4c6', f: '#c99a5e', k: '#14121f', y: '#ffd23f' });
};
function dishesRow() {
  const d = today(), n = dishesOn(d), s = dishStreak(d), pile = sinkPile(), week = Array.from({ length: 7 }, (_, i) => addDays(d, i - 6));
  return `<div class="dishrow"><span class="sink">${SINK_ART(pile, n >= DISH_GOAL)}</span><div class="grow"><b>Dishes</b> <span class="plates">${Array.from({ length: Math.max(DISH_GOAL, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span> <span class="small muted">${n}/${DISH_GOAL}</span>
    <div class="muted xs">${s ? `🔥 ${s}-day streak` : 'Do 3 today to start a streak'}${RG().best ? ` · best ${RG().best}` : ''} · ${week.map(x => dishesOn(x) >= DISH_GOAL ? '⭐' : x === d ? '·' : '☆').join('')}</div></div>
    <button class="mini primary" data-dish="1">Did the dishes</button>${n ? '<button class="mini ghost" data-dish="0" title="Undo">↶</button>' : ''}</div>`;
}

// ---- Today: one "Regulars" card: dishes always, plus full baskets, loads on the go and full bins ----
function regularsToday(d) {
  if (d !== today() || onHoliday(d) || !dayStarted()) return '';
  const lau = laundryBits(d), due = binsDue();
  return `<div class="card"><div class="row"><h2 class="grow">Regulars</h2><button class="mini ghost" data-go="laundry">Open</button></div>
    ${dishesRow()}${due.length ? `<div class="bins">${due.map(binTile).join('')}</div>` : ''}${lau ? `<div class="laintoday"><div class="muted small">Laundry</div>${lau}</div>` : ''}</div>`;
}
function regularsView() {
  const R = RG();
  return `<div class="card">${dishesRow()}</div>
    <div class="card"><h2>Bins</h2><div class="bins">${R.bins.filter(b => !b.off).map(binTile).join('')}</div>
      <p class="muted xs">Tap a bin when it's full or when you took it out. Each one learns its own rhythm. Overflowing bins give the pet a poop.</p></div>
    ${laundryView()}`;
}
function bindRegulars(v) {
  bindLaundry(v);
  $$('[data-bin]', v).forEach(b => b.onclick = () => binDialog(RG().bins.find(x => x.id === b.dataset.bin)));
  $$('[data-dish]', v).forEach(b => b.onclick = () => +b.dataset.dish ? dishWash() : dishUndo());
}
