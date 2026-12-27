// Household › Laundry: two baskets (darks, lights) that fill a little every day. A load goes Washing → Hung → Folded.
// The fill speed is learned from your loads. Darks and lights on separate days; Wednesday (WFH) is a nice day but not fixed.
const LA = () => { const L = (S.laundry ||= { piles: { dark: { base: .5, at: Date.now() }, light: { base: .5, at: Date.now() } }, rate: { dark: 4, light: 4 }, loads: [], skips: [], ignore: {} });
  if (!L.piles.mix) { L.piles.mix = { base: .3, at: Date.now() }; L.rate.mix = 7; } return L; }; // third basket: mixed colours
const LKINDS = ['dark', 'light', 'mix'];
const LCOL = { dark: ['Darks', '#3f4652', '#66707f'], light: ['Lights', '#e6dac4', '#f8f3e9'], mix: ['Mix', '#a87a72', '#8aa0a3'] };
const LOTHER = { dark: 'light', light: 'dark' };
const DAY_MS = 864e5;

// how full a basket is, in loads (1 = a full machine)
const pileLevel = c => { const p = LA().piles[c]; return Math.max(0, p.base + homeMs(p.at) / (laRate(c) * DAY_MS)); };
const pileState = c => { const l = pileLevel(c); return l >= 1.5 ? ['over', 'Overflowing!'] : l >= 1 ? ['full', 'Full load ready'] : l >= .5 ? ['mid', 'Getting full'] : ['low', 'Fine for now']; };
// learned: days it takes to make one full load = days covered / loads done (last 60 days, from 3 loads)
function laRate(c) {
  const L = LA(), ls = L.loads.filter(l => l.c === c && l.start > Date.now() - 60 * DAY_MS).sort((a, b) => a.start - b.start);
  if (ls.length < 3) return L.rate[c] || 4;
  const days = homeMs(ls[0].start) / DAY_MS, size = ls.slice(1).reduce((a, l) => a + l.size, 0) + pileLevelRaw(c);
  return Math.min(14, Math.max(2, r1(days / Math.max(.5, size))));
}
const pileLevelRaw = c => { const p = LA().piles[c]; return Math.max(0, p.base + homeMs(p.at) / ((LA().rate[c] || 4) * DAY_MS)); };
const laOverflow = () => LKINDS.some(c => pileLevel(c) >= 1.5) ? 1 : 0; // a pet poop
const activeLoads = () => LA().loads.filter(l => !l.fold);
const startedToday = c => LA().loads.some(l => l.c === c && iso(new Date(l.start)) === calToday());
const ignoredToday = c => LA().ignore[c] === today();
// for the wardrobe: the last time a load of this group was folded (YYYY-MM-DD)
const lastFolded = c => { const ls = LA().loads.filter(l => l.fold && (!c || l.c === c)); return ls.length ? iso(new Date(Math.max(...ls.map(l => l.fold)))) : ''; };

function startLoad(c, size) {
  const L = LA(), lvl = pileLevel(c), p = L.piles[c];
  L.rate[c] = laRate(c); p.base = Math.max(0, lvl - size); p.at = Date.now();
  L.loads.push({ id: uid(), c, size, start: Date.now(), lvl: r1(lvl) });
  delete L.ignore[c]; save(); render(); toast(`${LCOL[c][0]} in the machine 🫧`);
}
function loadStep(id) {
  const l = LA().loads.find(x => x.id === id); if (!l) return;
  if (!l.hung) { l.hung = Date.now(); toast('Hung up to dry ✓'); } else { l.fold = Date.now(); toast(`${LCOL[l.c][0]} off the line. Load complete ✨`); }
  save(); render();
}
function undoLoad(id) {
  const L = LA(), l = L.loads.find(x => x.id === id); if (!l) return;
  if (l.fold) delete l.fold; else if (l.hung) delete l.hung;
  else { L.loads = L.loads.filter(x => x !== l); const p = L.piles[l.c]; p.base = pileLevel(l.c) + l.size; p.at = Date.now(); }
  save(); render();
}

// ---- pixel art ----
const LA_PX = { k: '#2f2a25', w: '#f4f1ea', b: '#a9bcc9', B: '#6d869b', r: '#b99872', R: '#8f6f4d', y: '#d1a95f', t: '#7d5e40' };
function pxArt(rows, extra = {}) {
  const col = { ...LA_PX, ...extra }, paths = {};
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch]) (paths[ch] ||= []).push(`M${x} ${y}h1v1h-1z`); }));
  return `<svg class="lapx" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(paths).map(([ch, d]) => `<path fill="${col[ch]}" d="${d.join('')}"/>`).join('')}</svg>`;
}
// red dotted basket (like a laundry hamper) with a heap of clothes that grows with the level
function basketSvg(c) {
  const lvl = Math.min(2, pileLevel(c)), h = Math.round(lvl * 4), W = 16, rows = Array.from({ length: 18 }, () => Array(W).fill('.'));
  const top = 10 - h; // heap rows from `top` to 10
  for (let y = Math.max(1, top); y <= 10; y++) { const inset = Math.max(0, 3 - (y - top)) + 1; for (let x = inset; x < W - inset; x++) rows[y][x] = (x + y) % 5 === 0 ? 'h' : 'c'; }
  if (lvl >= 1.5) { rows[16][0] = rows[16][1] = rows[17][1] = 'c'; rows[2][13] = rows[2][14] = 'c'; } // a sock escaped
  for (let y = 10; y <= 16; y++) { const inset = y === 16 ? 2 : 1; for (let x = inset; x < W - inset; x++) rows[y][x] = y === 10 ? 'R' : (x + y) % 3 === 0 ? 'w' : 'r'; }
  rows[10][0] = rows[10][W - 1] = 'R';
  return pxArt(rows.map(r => r.join('')), { c: LCOL[c][1], h: LCOL[c][2] });
}
const LOAD_ART = {
  wash: ['kkkkkkkkkkkk', 'kwwwwwwwyrwk', 'kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kwwwkkkkwwwk', 'kwwkbbbbkwwk', 'kwkbbBBbbkwk', 'kwkbccccbkwk', 'kwkbccccbkwk', 'kwwkbbbbkwwk', 'kwwwkkkkwwwk', 'kkkkkkkkkkkk'],
  hung: ['............', 'tttttttttttt', '.c.cc..c.cc.', '.c.cc..c.cc.', '.c.hh..c.hh.', '...cc....cc.', '...cc.......', '.t........t.', '..t......t..', '...t....t...', '..t.t..t.t..', '.t...tt...t.'],
  fold: ['............', '............', '..cccccccc..', '..hhhhhhhh..', '..cccccccc..', '..hhhhhhhh..', '..cccccccc..', '..hhhhhhhh..', '..cccccccc..', '..cccccccc..', '.tttttttttt.', '............']
};
const loadArt = l => pxArt(LOAD_ART[l.fold ? 'fold' : l.hung ? 'hung' : 'wash'], { c: LCOL[l.c][1], h: LCOL[l.c][2] });
const agoTxt = ms => { const h = (Date.now() - ms) / 36e5; return h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : h < 24 ? Math.round(h) + ' h' : Math.round(h / 24) + ' day' + (h >= 36 ? 's' : ''); };
// air-drying time from the weather (same forecast as the skin card): cold and damp = slow
function dryDays() {
  const w = typeof wxToday === 'function' ? wxToday() : null, t = w ? w.tmax : [-2, -1, 4, 11, 17, 21, 23, 22, 17, 10, 4, 0][new Date().getMonth()], rh = w ? w.rh : 80;
  return Math.min(3.5, (t < 5 ? 2.5 : t < 12 ? 2 : t < 20 ? 1.5 : 1) + (rh >= 85 ? .5 : 0));
}
const dryAt = l => l.hung + dryDays() * 864e5;
const dryTxt = l => { const left = dryAt(l) - Date.now(); return left <= 0 ? 'should be dry' : left < 864e5 ? 'dry by ' + (iso(new Date(dryAt(l))) === calToday() ? 'tonight' : 'tomorrow') : 'dry ~' + DOW(iso(new Date(dryAt(l)))); };
function loadCard(l) {
  const step = l.hung ? 'Hanging' : 'Washing', since = l.hung || l.start, long = l.hung ? Date.now() > dryAt(l) + 864e5 : Date.now() - l.start > 3 * 36e5;
  return `<div class="laload ${long ? 'late' : ''}">${loadArt(l)}<div class="grow"><b class="small">${LCOL[l.c][0]} · ${l.size === 1 ? 'full' : 'half'} load</b>
    <div class="muted xs">${step.toLowerCase()} ${agoTxt(since)}${l.hung ? ' · ' + dryTxt(l) : ''}${long ? (l.hung ? '. Take it off today?' : '. Ready to hang!') : ''}</div></div>
    <button class="mini primary" data-lstep="${l.id}">${l.hung ? 'Taken off ✓' : 'Hung it'}</button><button class="mini ghost" data-lundo="${l.id}" title="Undo">↶</button></div>`;
}
function basketCol(c, compact) {
  const [st, t0] = pileState(c), txt = onHoliday() ? 'paused' : t0, lvl = pileLevel(c), other = LOTHER[c] && startedToday(LOTHER[c]), ign = ignoredToday(c), busy = activeLoads().some(l => l.c === c && !l.hung);
  const btns = ign ? `<span class="muted xs">Ignored today</span> <button class="mini ghost" data-lign="${c}|0">↶</button>`
    : `${other && !busy ? `<div class="muted xs" style="width:100%">${LOTHER[c] === 'dark' ? 'Darks' : 'Lights'} went in today, ${LCOL[c][0].toLowerCase()} tomorrow is nicer 🙂</div>` : ''}<button class="mini primary" data-lload="${c}|1">Full load</button><button class="mini" data-lload="${c}|0.5">Half load</button>${st === 'low' ? '' : `<button class="mini ghost" data-lign="${c}|1">I'm ignoring it</button>`}`;
  return `<div class="labasket ${st}"><button class="labtn" data-lset="${c}" title="How full is it really?">${basketSvg(c)}</button><div class="grow"><b>${LCOL[c][0]}</b> <span class="small ${st === 'over' ? 'warn' : 'muted'}">${txt}</span>
    <div class="labar"><i style="width:${Math.min(100, lvl / 1.5 * 100)}%"></i></div>${compact && st === 'low' ? '' : `<div class="row wrap gap">${btns}</div>`}</div></div>`;
}
// Today: only when a basket is full (and not ignored) or a load is on the go
function laundryBits(d) {
  if (d !== today() || onHoliday(d)) return '';
  const act = activeLoads(), show = LKINDS.filter(c => pileLevel(c) >= 1 && !ignoredToday(c));
  if (!act.length && !show.length) return '';
  const tue = dowIdx(d) === 2 && show.length ? '<div class="muted xs">Wednesday at home, laundry day? 🫧</div>' : '';
  return `${tue}${act.length ? laundryBoard(true) : ''}${show.map(c => basketCol(c, true)).join('')}`;
}
function laundryView(noBoard) {
  const L = LA(), act = activeLoads(), since = Date.now() - 30 * DAY_MS, recent = L.loads.filter(l => l.start > since);
  const st = c => { const ls = recent.filter(l => l.c === c); return `${ls.length} load${ls.length === 1 ? '' : 's'} (${ls.filter(l => l.size === 1).length} full, ${ls.filter(l => l.size < 1).length} half) · about every ${laRate(c)} days`; };
  const folds = L.loads.filter(l => l.fold && l.hung && l.start > since), hang = folds.length ? r1(folds.reduce((a, l) => a + (l.fold - l.hung), 0) / folds.length / DAY_MS) : null;
  const skips = (L.skips || []).filter(s => s.d >= iso(new Date(since))).length;
  return `${noBoard ? '' : `<div class="card">${laundryBoard()}</div>`}
    <div class="card"><h2>Baskets</h2>${basketCol('dark')}${basketCol('light')}${basketCol('mix')}
      <p class="muted xs">Tap a basket to set how full it really is. One dark and one light load on separate days keeps it from piling up. Wednesday (at home) works well, any day is fine.</p></div>
    <div class="card"><h2>Last 30 days</h2><ul class="list"><li><div class="grow small">Darks</div><span class="small">${st('dark')}</span></li><li><div class="grow small">Lights</div><span class="small">${st('light')}</span></li><li><div class="grow small">Mix</div><span class="small">${st('mix')}</span></li>
      ${hang != null ? `<li><div class="grow small">Hung → folded</div><span class="small">${hang} days on average</span></li>` : ''}<li><div class="grow small">Ignored</div><span class="small">${skips}×</span></li></ul>
      <p class="muted xs">The baskets learn how fast they fill from your loads (after 3 of each). Towels and bedding stay as chores.</p></div>`;
}
function bindLaundry(v) {
  $$('[data-lload]', v).forEach(b => b.onclick = () => { const [c, s] = b.dataset.lload.split('|'); startLoad(c, +s); });
  $$('[data-lset]', v).forEach(b => b.onclick = () => { const c = b.dataset.lset;
    const body = dialog(`<h2>${LCOL[c][0]}: how full is it really?</h2><div class="chips">${[[0, 'Empty'], [.5, 'Half'], [1, 'Full load'], [1.6, 'Overflowing']].map(([x, l]) => `<button class="chip" data-lv="${x}">${l}</button>`).join('')}</div><p class="muted xs">Sets the basket to match real life. It keeps filling from here.</p>`, null);
    $$('[data-lv]', body).forEach(x => x.onclick = e => { e.preventDefault(); LA().piles[c] = { base: +x.dataset.lv, at: Date.now() }; save(); closeDlg(); render(); }); });
  $$('[data-lstep]', v).forEach(b => b.onclick = () => loadStep(b.dataset.lstep));
  $$('[data-lall]', v).forEach(b => b.onclick = () => { const h = b.dataset.lall === 'hang'; for (const l of activeLoads().filter(l => !!l.hung === h)) h ? l.fold = Date.now() : l.hung = Date.now(); save(); render(); toast(h ? 'All off the line ✨' : 'All hung up ✓'); });
  $$('[data-lundo]', v).forEach(b => b.onclick = () => undoLoad(b.dataset.lundo));
  $$('[data-lany]', v).forEach(b => b.onclick = () => { UI['lAny' + b.dataset.lany] = 1; render(); });
  $$('[data-lign]', v).forEach(b => b.onclick = () => { const [c, on] = b.dataset.lign.split('|'), L = LA();
    if (+on) { L.ignore[c] = today(); (L.skips ||= []).push({ c, d: today(), lvl: r1(pileLevel(c)) }); toast('Ignored for today. It keeps growing 👀'); }
    else { delete L.ignore[c]; L.skips = (L.skips || []).filter(s => !(s.c === c && s.d === today())); }
    save(); render(); });
  $$('[data-go="laundry"]', v).forEach(b => b.onclick = () => go('laundry'));
}
// one-time: the Laundry chore (and any folding chore) is replaced by this tab
function laundryV1() {
  if (S.laundryV1) return; S.laundryV1 = 1; LA();
  if (S.tasks) S.tasks.list = S.tasks.list.filter(c => !(c.name === 'Laundry' || c.area === 'Laundry' && !/towel|bedding/i.test(c.name) || /\bfold/i.test(c.name)));
  save();
}
// phone alert: the evening after a load was hung, if it isn't folded yet
function laundryAlerts(out) {
  for (const l of activeLoads().filter(l => l.hung)) { const d = iso(new Date(dryAt(l) + 6 * 36e5)); // the evening it should be dry
    if (onHoliday(d)) continue;
    out[`fold-${l.id}`] = { at: atTime(d, '20:00'), title: 'Laundry', tag: 'basket', msg: 'The washing on the rack is dry by now. Fold it?' }; }
}

// laundry day board: several loads at once, each Washing → Hanging → Taken off
function laundryBoard(compact) {
  const L = LA(), act = activeLoads(), wash = act.filter(l => !l.hung), hang = act.filter(l => l.hung), done = L.loads.filter(l => l.fold && iso(new Date(l.fold)) === calToday());
  const stage = (t, ls, all) => ls.length ? `<div class="lastage"><div class="row"><b class="small grow">${t} <span class="muted">${ls.length}</span></b>${ls.length > 1 ? `<button class="mini ghost" data-lall="${all}">${all === 'wash' ? 'All hung' : 'All taken off'}</button>` : ''}</div>${ls.map(loadCard).join('')}</div>` : '';
  const cnt = c => done.filter(l => l.c === c).length;
  return `${compact ? '' : '<h2>Laundry on the go</h2>'}
    ${stage('🫧 Washing', wash, 'wash')}${stage('👕 Hanging', hang, 'hang')}
    ${done.length ? `<div class="muted xs">✓ Done today: ${[cnt('dark') && cnt('dark') + ' dark', cnt('light') && cnt('light') + ' light', cnt('mix') && cnt('mix') + ' mix'].filter(Boolean).join(', ')}</div>` : ''}
    ${compact ? '' : `<div class="row wrap gap" style="margin-top:6px"><button class="mini primary" data-lload="dark|1">+ Dark load</button><button class="mini primary" data-lload="light|1">+ Light load</button><button class="mini primary" data-lload="mix|1">+ Mix load</button><button class="mini" data-lload="dark|0.5">+ ½ dark</button><button class="mini" data-lload="light|0.5">+ ½ light</button><button class="mini" data-lload="mix|0.5">+ ½ mix</button></div>`}
    ${!compact && !act.length ? '<p class="muted xs">Start a load and it shows here: washing → hanging → taken off. Several at once is fine.</p>' : ''}`;
}

// Today only shows a warning when laundry has been left too long: a basket overflowing,
// a load still in the machine after 3 h, or hanging for more than a day
function laundryWarn() {
  if (onHoliday()) return ''; const out = [], act = activeLoads();
  for (const c of LKINDS) if (pileLevel(c) >= 1.5) out.push(`${LCOL[c][0].toLowerCase()} basket overflowing`);
  if (act.some(l => !l.hung && Date.now() - l.start > 3 * 36e5)) out.push('a load is waiting in the machine');
  if (act.some(l => l.hung && Date.now() > dryAt(l) + 864e5)) out.push('washing dry for a day, take it off');
  return out.join(' · ');
}
