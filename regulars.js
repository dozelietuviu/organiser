// Household › Regulars: things that come round again and again. Bins (learn how often each one fills),
// dishes (3 times a day, with stars and a streak) and the laundry baskets (laundry.js).
const RG = () => (S.regs ||= { bins: [], dishes: {}, best: 0 });
// [name, room, colour, start gap in days]
const BIN_SEED = [
  ['Bedroom bin', 'Bedrooms', 'yellow', 7], ['Toilet bin', 'Toilet', 'orange', 5], ['Bathroom bin', 'Bathroom', 'black', 7],
  ['Plastic & cardboard', 'Recycling', 'pink', 4], ['Food scraps', 'Kitchen', 'grey', 2], ['Glass', 'Recycling', 'glass', 14]
];
const BIN_COL = { yellow: ['#d6b368', '#ecd9a8'], orange: ['#c98a58', '#e5bd98'], black: ['#3d3833', '#6e665d'], pink: ['#cb9a96', '#e6c9c4'], grey: ['#a09a91', '#cdc8bf'], glass: ['#7f9880', '#b7c8b4'] };
function seedRegs() {
  const R = RG(); if (R.seeded) return;
  R.bins = BIN_SEED.map(([name, room, col, gap]) => ({ id: uid(), name, room, col, gap, log: [], at: Date.now() - gap * .5 * 864e5 }));
  // the old trash chores are replaced by the bins
  if (S.tasks) S.tasks.list = S.tasks.list.filter(c => !['Empty trash', 'Take out recycling'].includes(c.name));
  R.seeded = 1; save();
}
// deposit bag (cans & bottles to return): a spinning gold coin instead of a trash bag, plus a "highest record"
function depositV1() { const R = RG(); if (R.bins.some(b => b.col === 'coin')) return; R.bins.push({ id: uid(), name: 'Deposit', room: 'Cans & bottles to return', col: 'coin', gap: 14, log: [], at: Date.now() }); save(); }
const COIN_ART = ['..............', '..............', '..............', '..............', '....kkkkkk....', '..kkyyyyyykk..', '.kyyhyyyyyyyk.', '.kyhyyddddyyk.', 'kyhyydyyyydyyk', 'kyhyydyyyydyyk', 'kyyyydyyyydyyk', 'kyyyydyyyydddk', '.kyyyyddddydk.', '.kyyyyyyyyddk.', '..kkyyyyddkk..', '....kkkkkk....', '..............'];
const coinSvg = () => `<span class="coinspin">${pxArt(COIN_ART, { k: '#2f2a25', y: '#d1a95f', h: '#ecd9a8', d: '#a17c3a' })}</span>`;
// learned gap: average days between the last 6 emptyings (needs 2), else the start guess
function binGap(b) {
  const ts = (b.log || []).slice(-7); if (ts.length < 3) return b.gap;
  const g = ts.slice(1).map((t, i) => homeMs(ts[i], t) / 864e5); return Math.max(.5, r1(g.reduce((a, x) => a + x, 0) / g.length));
}
const binLevel = b => b.full ? Math.max(1, homeMs(b.at) / 864e5 / binGap(b)) : Math.min(1.4, homeMs(b.at) / 864e5 / (binGap(b) + (b.ext || 0)));
const binState = b => b.full ? (binLevel(b) >= 1.5 || homeMs(b.full) > 864e5 ? ['over', 'Overflowing!'] : ['full', 'Full, take it out']) : binLevel(b) >= 1 ? ['due', 'Probably full'] : binLevel(b) >= .6 ? ['mid', 'Filling up'] : ['low', `in ~${Math.max(1, Math.round(binGap(b) + (b.ext || 0) - homeMs(b.at) / 864e5))} days`];
const binsDue = () => RG().bins.filter(b => !b.off && ['due', 'full', 'over'].includes(binState(b)[0]));
const binsOverflow = () => RG().bins.filter(b => !b.off && binState(b)[0] === 'over').length ? 1 : 0; // a pet poop
function binAct(id, k) {
  const b = RG().bins.find(x => x.id === id); if (!b) return;
  if (k === 'out') { bagUse(b, 1); b.undo = { at: b.at, full: b.full, ext: b.ext }; if (!(b.log || []).length) b.log = [b.at]; b.log.push(Date.now()); b.log = b.log.slice(-12); b.at = Date.now(); b.full = null; b.ext = 0; toast(`${b.name} out ✓`); }
  if (k === 'full') { b.full = Date.now(); toast('Noted: full 🗑️'); }
  if (k === 'notyet') { b.ext = r1(Math.max(b.ext || 0, homeMs(b.at) / 864e5 - binGap(b)) + 1); toast('Ok, pushed back a day'); }
  if (k === 'half') { b.full = null; b.ext = 0; b.at = homeAgo(binGap(b) * .5 * 864e5); toast('Half full, noted'); }
  if (k === 'undo' && b.undo) { bagUse(b, -1); if (b.log.length && b.log[b.log.length - 1] === b.at) b.log.pop(); Object.assign(b, b.undo); b.undo = null; }
  save(); render();
}
// a trash bag in the bin's colour that fills up; tied when full, bits around it when overflowing
const BAG_ART = { low: ['..............', '..............', '..............', '..............', '..............', '..............', '...k......k...', '...kk....kk...', '...kbkkkkbk...', '..kbbbbbbbbk..', '..kbhbbbbbbk..', '.kbbhbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '..kbbbbbbbbk..', '...kkkkkkkk...'], mid: ['..............', '..............', '..............', '..............', '....k....k....', '....kk..kk....', '....kbkkbk....', '...kbbbbbbk...', '..kbhbbbbbbk..', '..kbhbbbbbbk..', '.kbbhbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '..kbbbbbbbbk..', '...kkkkkkkk...'], full: ['....t....t....', '.....t..t.....', '......tt......', '......kk......', '.....kbbk.....', '....kbhbbk....', '...kbhhbbbk...', '..kbhbbbbbbk..', '..kbhbbbbbbk..', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '..kbbbbbbbbk..', '...kkkkkkkk...'], over: ['....t....t....', '.....t..t.....', '......tt......', '......kk......', '.....kbbk.....', '....kbhbbk....', '...kbhhbbbk...', '..kbhbbbbbbk..', '..kbhbbbbbbk..', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', '.kbbbbbbbbbbk.', 'pkbbbbbbbbbbk.', '.kbbbbbbbbbbky', 'y.kbbbbbbbbk.p', 'p..kkkkkkkk.yy'] };
function bagSvg(col, lvl) {
  if (col === 'coin') return coinSvg();
  const [c, h] = BIN_COL[col] || BIN_COL.black;
  return pxArt(BAG_ART[lvl >= 1.5 ? 'over' : lvl >= 1 ? 'full' : lvl >= .5 ? 'mid' : 'low'], { b: c, h, k: '#2f2a25', t: '#c98a58', p: '#a14b38', y: '#d6b368' });
}
function binTile(b) {
  const [st, t0] = binState(b), txt = onHoliday() ? 'paused' : t0;
  const rec = b.col === 'coin' && RG().depBest ? `<span class="xs muted">best ${esc(String(RG().depBest))}</span>` : '';
  return `<button class="bintile ${st}" data-bin="${b.id}">${bagSvg(b.col, binLevel(b) + (st === 'over' ? .6 : 0))}<span class="small">${esc(b.name)}</span><span class="xs ${['full', 'over'].includes(st) ? 'warn' : 'muted'}">${txt}</span>${rec}</button>`;
}
function binDialog(b) {
  const [st, txt] = binState(b), n = (b.log || []).length;
  const body = dialog(`<div class="row"><span class="binbig">${bagSvg(b.col, binLevel(b))}</span><div class="grow"><h2>${esc(b.name)}</h2><div class="muted small">${esc(b.room)} · ${txt}</div></div></div>
    ${b.col === 'coin' ? `<label class="small">How much did you get back? <input name="amt" inputmode="decimal" placeholder="e.g. 2.40" style="width:90px"></label><p class="muted xs">🏆 Highest record: ${RG().depBest ? esc(String(RG().depBest)) : 'none yet'}</p>` : ''}
    <div class="row wrap gap" style="margin-top:10px"><button class="primary" data-ba="out">${b.col === 'coin' ? 'Returned them ✓' : 'Took it out ✓'}</button>${b.full ? '' : '<button data-ba="full">It\'s full</button>'}<button data-ba="half">Half full</button>${binLevel(b) >= .5 ? '<button class="ghost" data-ba="notyet">Not yet (+1 day)</button>' : ''}</div>
    ${bagFood(b) ? `<p class="muted xs">${esc(sn(bagFood(b)))}: ${pantryQty(bagFood(b).id) === Infinity ? '?' : r0(pantryQty(bagFood(b).id))} bags left in the pantry</p>` : ''}
    <p class="small">${n >= 3 ? `Learned: it fills about every ${binGap(b)} days (from ${n - 1} times).` : `Guessing every ${b.gap} days for now. After 2 more emptyings it knows your rhythm.`}</p>
    <div class="row wrap gap">${b.undo ? '<button class="mini ghost" data-ba="undo">Undo last</button>' : ''}<label class="small">Start guess (days) <input name="gap" inputmode="numeric" value="${b.gap}" style="width:60px"></label></div>`, f => { const g = num(f.gap.value); if (g > 0) b.gap = g; });
  $$('[data-ba]', body).forEach(x => x.onclick = e => { e.preventDefault();
    // deposit: only the record is kept; a higher amount replaces it
    const a = b.col === 'coin' && x.dataset.ba === 'out' ? num((body.querySelector('[name=amt]') || {}).value || '') : 0;
    closeDlg(); binAct(b.id, x.dataset.ba);
    if (a > 0 && a > (RG().depBest || 0)) { RG().depBest = a; save(); render(); setTimeout(() => toast(`🏆 New record: ${a}!`), 60); } });
}

// ---- dishes: the goal is an empty sink (morning, after cooking, before bed). No streaks: the sink just fills up
// while you're awake and after meals, and gets gloomy when it's full. "Sink is empty" clears it with a bit of praise.
const DISH_YAY = ['✨ You\'re done! Sparkling kitchen', '✨ Empty sink. Future you says thank you', '✨ Look at that shine', '✨ Done! Kitchen glow-up complete', '✨ Clean slate. Lovely'];
const dishLast = () => { const R = RG(); let last = 0; for (const d of [today(), addDays(today(), -1)]) for (const t of R.dishes[d] || []) last = Math.max(last, t); return last; };
// dish checks: one in the morning, two in the evening. On office days (work bag day) nothing piles up
// while you're out (8:30-21:00). Dirty dishes: one every ~3 hours at home since the last wash, one per meal
// eaten at home since then, and one for each check that passed without a wash (max 5)
const DISH_CHECKS = [['in the morning', '10:00'], ['after dinner', '21:30'], ['before bed', '23:30']];
const officeDay = d => typeof bagOn === 'function' && bagOn('work', d);
const awayWin = () => officeDay(calToday()) ? [atTime(calToday(), '08:30'), atTime(calToday(), '21:00')] : null;
const isAway = t => { const w = awayWin(); return !!w && t >= w[0] && t < w[1]; };
function sinkPile() {
  if (!dayStarted() || onHoliday()) return 0;
  const last = dishLast(), wake = atTime(today(), (B().wake || {})[calToday()] || (B().wake || {})[today()] || '08:00'), from = Math.max(last, wake), now = Date.now(), w = awayWin();
  const home = Math.max(0, now - from - (w ? Math.max(0, Math.min(now, w[1]) - Math.max(from, w[0])) : 0));
  const meals = (S.log[today()] || []).filter(e => e.at && e.at > from && !isAway(e.at)).length;
  const missed = DISH_CHECKS.filter(([, t]) => { const at = atTime(calToday(), t); return at > from && at <= now; }).length;
  return Math.max(0, Math.min(5, Math.floor(home / 108e5) + meals + missed));
}
const nextDishCheck = () => DISH_CHECKS.find(([, t]) => atTime(calToday(), t) > Date.now());
function dishWash() {
  const R = RG(), d = today(); (R.dishes[d] ||= []).push(Date.now());
  for (const k of Object.keys(R.dishes)) if (k < addDays(d, -90)) delete R.dishes[k];
  save(); render(); toast(DISH_YAY[Math.floor(Math.random() * DISH_YAY.length)]);
}
function dishUndo() { const a = RG().dishes[today()]; if (a && a.length) { a.pop(); save(); render(); } }
const SINK_ART = (n, sparkle) => {
  const rows = ['..............', '..............', '..............', '..............', '..............', '..............', '..............', '.kkkkkkkkkkkk.', '.kssssssssssk.', '.kssssssssssk.', '..kssssssssk..', '...kkkkkkkk...', '......kk......', '......kk......'].map(r => [...r]);
  for (let i = 0; i < n; i++) { const y = 7 - i - 1; for (let x = 3; x <= 10; x++) rows[y][x] = x === 3 || x === 10 ? 'k' : i % 2 ? 'q' : 'w'; rows[y][5 + (i % 3)] = 'f'; }
  if (n >= 5) { for (const [x, y] of [[1, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [3, 2]]) rows[y][x] = y === 2 ? 'r' : 'g'; } // a little rain cloud
  if (sparkle && !n) { rows[3][3] = rows[2][4] = rows[3][5] = rows[4][4] = 'y'; rows[1][10] = rows[0][11] = rows[1][12] = rows[2][11] = 'y'; }
  return pxArt(rows.map(r => r.join('')), { s: '#bcc6cb', w: '#fbfaf6', q: '#e6dac4', f: '#b99872', k: '#2f2a25', y: '#d1a95f', g: '#8d877e', r: '#a9bcc9' });
};
function dishesRow() {
  const n = sinkPile(), last = dishLast(), fresh = last && Date.now() - last < 45 * 6e4;
  const msg = onHoliday() ? 'Resting while you\'re away.' : fresh ? '✨ You\'re done! Enjoy the clean kitchen.' : n === 0 ? (last && iso(new Date(last)) < calToday() ? '✨ You woke up to an empty sink. Last-night you is a hero.' : '✨ Empty sink. Lovely.')
    : n <= 2 ? 'A few dishes waiting.' : n <= 4 ? 'The sink is filling up.' : 'The kitchen looks a bit sad 😔 A quick wash and it\'s happy again.';
  const nx = onHoliday() ? null : nextDishCheck(), away = isAway(Date.now());
  return `<div class="dishrow ${n >= 5 ? 'gloom' : ''}"><span class="sink">${SINK_ART(n, !n)}</span><div class="grow"><b>Dishes</b><div class="small ${n >= 5 ? 'warn' : 'muted'}">${msg}</div>${away ? '<div class="muted xs">🏢 You\'re out. Nothing to do until you\'re home</div>' : ''}<div class="muted xs">${[last && `last washed ${hm(last)}`, nx && `next check ${nx[0]}`].filter(Boolean).join(' · ')}</div></div>
    ${n ? '<button class="mini primary" data-dish="1">Sink is empty ✨</button>' : ''}${fresh ? '<button class="mini ghost" data-dish="0" title="Undo">↶</button>' : ''}</div>`;
}

// Household > Upkeep: laundry, dishes, bags, bins and plants. Away: one calm card, the rest folded and standing still
function upkeepView() {
  if (!onHoliday()) return regularsView() + plantsView();
  const h = S.holiday, act = activeLoads().length;
  return `<div class="card"><h2>Upkeep is on holiday</h2><p class="small">Bins, baskets, dishes, bags and plant checks are paused${h && h.to ? ` until ${fmtDay(addDays(h.to, 1))}` : ''}. Everything carries on from where you left it. Only plants keep their real dates, because they still dry out.</p>${act ? `<p class="muted small">${act} laundry load${act > 1 ? 's are' : ' is'} still open below.</p>` : ''}</div>
    <details class="awayfold"><summary class="card"><b>See everything</b></summary>${regularsView()}${plantsView()}</details>`;
}
function regularsView() {
  const R = RG();
  return `<div class="card">${laundryBoard()}</div>
    <div class="card">${dishesRow()}</div>
    <div class="card">${bagsCard(false)}</div>
    <div class="card"><h2>Bins</h2><div class="bins">${R.bins.filter(b => !b.off).map(binTile).join('')}</div>
      <p class="muted xs">Tap a bin when it's full or when you took it out. Each one learns its own rhythm. Overflowing bins give the pet a poop.</p></div>
    ${laundryView(true)}`;
}
function bindRegulars(v) {
  bindLaundry(v); bindBags(v);
  $$('[data-bin]', v).forEach(b => b.onclick = () => binDialog(RG().bins.find(x => x.id === b.dataset.bin)));
  $$('[data-dish]', v).forEach(b => b.onclick = () => +b.dataset.dish ? dishWash() : dishUndo());
}

// bin bags in the pantry, one product per colour (glass has no bag): each emptying uses one bag
const bagFood = b => ['glass', 'coin'].includes(b.col) ? null : S.foods.find(f => f.key === 'bin-bags-' + b.col && S.pantry[f.id]);
function bagUse(b, n) { const f = bagFood(b); if (!f) return; const p = S.pantry[f.id]; if (p.qty == null) return; p.qty = Math.max(0, p.qty - n); p.have = p.qty > 0; }
