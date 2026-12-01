// Body › Wardrobe: a seasonal capsule wardrobe. Today's outfit from the weather, colour palettes + quiz,
// replace-by dates, wears, laundry, and measurements with a "size dropped, re-measure" check.
// Measurements live only on the phone (never in the repo).
const WD = () => (S.wardrobe ||= { items: [], pal: { winter: [], spring: [], summer: [], autumn: [] }, meas: {}, measHist: [], wore: {} });

// named colours (no grey on purpose)
const WCOL = {
  black: '#121212', white: '#fbfbf8', egret: '#f3ede1', ivory: '#fff6e0', cream: '#f1e4c6', camel: '#c99a5e', toffee: '#94603a', brown: '#74431f', chocolate: '#4a2817', espresso: '#33201a',
  midnight: '#18203f', navy: '#1f3266', denim: '#3a62a8', cobalt: '#1f4fd1', burgundy: '#8e1b3a', merlot: '#6e1028', plum: '#7a2a6b', forest: '#1d6a45', emerald: '#0b8a5a', moss: '#617d34',
  olive: '#6f7a2c', pistachio: '#b7d49c', rust: '#b8521f', clay: '#c4694c', mustard: '#d4a52a', teal: '#0f7f86', red: '#d0132e', tomato: '#e2402c', fuchsia: '#d1247f',
  sage: '#a3b88e', coral: '#ff7f6a', peach: '#ffb38a', pink: '#f2b8c6', rose: '#cf7f8c', lavender: '#b9a6e0', powder: '#a9c9ec', aqua: '#3cc6c6',
  gold: '#d9a521', pearl: '#f3ecdf', tartan: '#1d6a45'
};
// AW 2025/26 runway colours (Pantone NYFW AW26, Marie Claire, Woman & Home, Who What Wear), as 3 neutrals + 3 accents
const TREND_PALS = {
  'Midnight & berry': ['midnight', 'egret', 'espresso', 'merlot', 'cobalt', 'fuchsia'],
  'Chocolate & moss': ['espresso', 'egret', 'camel', 'moss', 'plum', 'tomato'],
  'Navy & pop': ['navy', 'egret', 'toffee', 'pink', 'pistachio', 'teal']
};
const colHex = c => WCOL[c] || '#c19a6b';
const SEASONS = ['winter', 'spring', 'summer', 'autumn'];
const SEASON_ICON = { winter: '❄️', spring: '🌱', summer: '☀️', autumn: '🍂' };
// Vilnius: winter Nov-Mar, spring Apr-May, summer Jun-Aug, autumn Sep-Oct
const seasonNow = (d = today()) => ['winter', 'winter', 'winter', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter'][+d.slice(5, 7) - 1];

// 10x10 pixel icons: '#' = the item's colour, 'o' = outline
const WICON = {
  longtee: ['...##xx##...', '.##########.', '############', '##.######.##', '##.######.##', '##.######.##', '##.######.##', '##.######.##', 'xx.######.xx', '...######...', '...######...', '...######...'],
  tee: ['...##xx##...', '.##########.', '############', '############', 'xx.######.xx', '...######...', '...######...', '...######...', '...######...', '...######...', '...######...', '...######...'],
  turtle: ['....####....', '....xxxx....', '.##########.', '############', '##.######.##', '##.######.##', '##.######.##', '##.######.##', 'xx.######.xx', '...######...', '...######...', '...xxxxxx...'],
  knit: ['...##xx##...', '.##########.', '############', '##.######.##', '##.#x##x#.##', '##.######.##', '##.##x##x.##', '##.######.##', 'xx.#x##x#.xx', '...######...', '...######...', '...xxxxxx...'],
  shirt: ['...xx##xx...', '.####x#####.', '#####x######', '##.##x###.##', '##.##x###.##', '##.##x###.##', '##.##x###.##', '##.##x###.##', 'xx.##x###.xx', '...##x###...', '...##x###...', '...######...'],
  cardi: ['...##..##...', '.###x..x###.', '####x..x####', '##.##xx##.##', '##.##x###.##', '##.##x###.##', '##.##x###.##', '##.##x###.##', 'xx.##x###.xx', '...##x###...', '...##x###...', '...xxxxxx...'],
  hoodie: ['....####....', '...#xxxx#...', '.###x##x###.', '############', '##.######.##', '##.######.##', '##.#xxxx#.##', '##.#x##x#.##', 'xx.######.xx', '...######...', '...######...', '...xxxxxx...'],
  tank: ['...#....#...', '...#....#...', '...##..##...', '...######...', '..########..', '..########..', '..########..', '..########..', '..########..', '..########..', '..########..', '..xxxxxxxx..'],
  coat: ['...##..##...', '.###x..x###.', '#####xx#####', '##.##x###.##', '##.##x###.##', '##.##x###.##', '##.xxxxxx.##', '##.##x###.##', '##.##x###.##', 'xx.##x###.xx', '...##x###...', '..###x####..'],
  puffer: ['...######...', '..##xxxx##..', '.##########.', '############', 'xxx.xxxx.xxx', '###.####.###', '###.####.###', 'xxx.xxxx.xxx', '###.####.###', '###.####.###', '...xxxxxx...', '...######...'],
  robe: ['...##..##...', '.###x..x###.', '####x..x####', '###.#xx#.###', '##..####..##', '....xxxx....', '....#x##....', '...##x###...', '...##x###...', '..###x####..', '..###x####..', '..###x####..'],
  lounge: ['..##xx##....', '.########...', '##.####.##..', '...####.....', '...xxxx.....', '............', '......######', '......xxxxxx', '......##..##', '......##..##', '......##..##', '......##..##'],
  trousers: ['..########..', '..xxxxxxxx..', '..########..', '..########..', '..###..###..', '.####..####.', '.###....###.', '.###....###.', '####....####', '####....####', '####....####', '####....####'],
  jeans: ['..########..', '..xxxxxxxx..', '..#x####x#..', '..##x##x##..', '..###..###..', '.####..####.', '.#x#....#x#.', '.#x#....#x#.', '##x#....#x##', '##x#....#x##', '##x#....#x##', 'xxxx....xxxx'],
  leggings: ['...######...', '...xxxxxx...', '...######...', '...######...', '...##..##...', '...##..##...', '...##..##...', '...##..##...', '...##..##...', '...##..##...', '...##..##...', '...xx..xx...'],
  tights: ['...######...', '...xxxxxx...', '...######...', '...######...', '...##..##...', '...##..##...', '...##..##...', '...##..##...', '...##..##...', '...##..##...', '..###..###..', '..###..###..'],
  skirt: ['............', '...######...', '...xxxxxx...', '...######...', '..########..', '..########..', '.##########.', '.##########.', '############', '############', '............', '............'],
  dress: ['....#xx#....', '.##########.', '############', '##.######.##', '##.######.##', 'xx..xxxx..xx', '...######...', '...######...', '..########..', '..########..', '.##########.', '.##########.'],
  tallboot: ['...xxxxx....', '...#####....', '...####.....', '...####.....', '...####.....', '...####.....', '...####.....', '...####.....', '...#####....', '...#######..', '...########.', '...xxxxxxxx.'],
  ankle: ['............', '............', '............', '............', '...#####....', '...####.....', '...####.....', '...#####....', '...#######..', '...########.', '...########.', '..xxxxxxxxx.'],
  snow: ['............', '............', '............', '..xxxxxx....', '..xxxxxx....', '...#####....', '...#####....', '...######...', '...########.', '..#########.', '..#########.', '..xxxxxxxxx.'],
  trainer: ['............', '............', '............', '............', '............', '...####.....', '...#x##x....', '..###x###...', '.##########.', '############', 'xxxxxxxxxxxx', '............'],
  bag: ['............', '....####....', '...#....#...', '...#....#...', '.##########.', '.##########.', '.####xx####.', '.##########.', '.##########.', '.##########.', '.xxxxxxxxxx.', '............'],
  beanie: ['............', '.....##.....', '.....##.....', '...######...', '..########..', '.##########.', '.##########.', '.##########.', '.x#x#x#x#x#.', '.x#x#x#x#x#.', '............', '............'],
  scarf: ['............', '..########..', '.##########.', '.###....###.', '..###..###..', '...######...', '...###.##...', '...###.##...', '...###.##...', '...###.##...', '...x.x.x.x..', '............'],
  mitten: ['............', '....####....', '...######...', '...######...', '.#.######...', '##.######...', '##.######...', '.#########..', '..#######...', '...######...', '...xxxxxx...', '...xxxxxx...'],
  jewel: ['............', '.#........#.', '.#........#.', '..#......#..', '..#......#..', '...#....#...', '....#..#....', '.....##.....', '....xxxx....', '....xxxx....', '.....xx.....', '............'],
  perfume: ['.....xx.....', '.....xx.....', '....xxxx....', '.....##.....', '..########..', '.##########.', '.##xx######.', '.##x#######.', '.##########.', '.##########.', '..########..', '............'],
  under: ['............', '............', '............', '############', 'xxxxxxxxxxxx', '############', '.##########.', '..########..', '...######...', '....####....', '............', '............'],
  bra: ['............', '..#......#..', '..#......#..', '..#......#..', '.###....###.', '#####..#####', '#####xx#####', '############', 'xxxxxxxxxxxx', '............', '............', '............'],
  sbra: ['............', '...##..##...', '...##..##...', '..###..###..', '.##########.', '############', '############', 'xxxxxxxxxxxx', 'xxxxxxxxxxxx', '............', '............', '............'],
  sock: ['...xxxx.....', '...xxxx.....', '...####.....', '...####.....', '...####.....', '...####.....', '...####.....', '...#####....', '...######...', '...#######..', '....######..', '............']
};
const edge = h => { const n = parseInt(h.slice(1), 16), rgb = [n >> 16, n >> 8 & 255, n & 255], L = (rgb[0] * .3 + rgb[1] * .59 + rgb[2] * .11) / 255;
  const k = L < .3 ? .45 : -.28; return '#' + rgb.map((v, i) => Math.round(k > 0 ? v + ([241, 214, 180][i] - v) * k : v * (1 + k)).toString(16).padStart(2, '0')).join(''); };
const ICON_BY_NAME = [[/turtle/i, 'turtle'], [/hood/i, 'hoodie'], [/cardigan/i, 'cardi'], [/t-?shirt|\btee\b|short.?sleeve/i, 'tee'], [/tank|vest/i, 'tank'], [/puffer|parka/i, 'puffer'], [/jean/i, 'jeans'], [/tights/i, 'tights'], [/legging/i, 'leggings'], [/shirt|blouse/i, 'shirt']];
function wIcon(kind, col, cls = 'wic', name = '') {
  const byName = (ICON_BY_NAME.find(([re]) => re.test(name)) || [])[1];
  const rows = WICON[byName || (WKINDS[kind] || WKINDS.top)[2]] || WICON.longtee, c = col === 'tartan' ? '#1d6a45' : colHex(col); let p = { '#': '', x: '' };
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (p[ch] !== undefined) p[ch] += `M${x} ${y}h1v1h-1z`; }));
  const tart = col === 'tartan';
  return `<svg class="${cls}${edge(c) > c ? ' dk' : ''}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${tart ? '<defs><pattern id="tartan" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#1d6a45"/><rect width="1" height="3" fill="#8e1b3a"/><rect width="3" height="1" y="1" fill="#d9a521" opacity=".7"/></pattern></defs>' : ''}<path d="${p['#']}" fill="${tart ? 'url(#tartan)' : c}"/><path d="${p.x}" fill="${tart ? '#8e1b3a' : edge(c)}"/></svg>`;
}

// kind: [label, category, icon, outfit slot]
const WKINDS = {
  coat: ['Coat', 'coat', 'coat', 'outer'], parka: ['Parka / puffer', 'coat', 'puffer', 'outer'],
  knit: ['Jumper', 'knit', 'knit', 'mid'], cardi: ['Cardigan', 'knit', 'cardi', 'mid'],
  top: ['Long-sleeve top', 'top', 'longtee', 'top'], tee: ['T-shirt', 'top', 'tee', 'top'], shirt: ['Shirt', 'top', 'shirt', 'top'],
  jeans: ['Jeans', 'bottom', 'jeans', 'bottom'], trousers: ['Trousers', 'bottom', 'trousers', 'bottom'], skirt: ['Skirt', 'bottom', 'skirt', 'bottom'],
  dress: ['Dress', 'dress', 'dress', 'dress'],
  tallboot: ['Knee boots', 'shoes', 'tallboot', 'shoes'], wpboot: ['Waterproof boots', 'shoes', 'ankle', 'shoes'], snowboot: ['Snow boots', 'shoes', 'snow', 'shoes'], trainer: ['Trainers', 'shoes', 'trainer', 'shoes'],
  scarf: ['Scarf', 'acc', 'scarf', 'scarf'], beanie: ['Hat', 'acc', 'beanie', 'hat'], gloves: ['Gloves', 'acc', 'mitten', 'gloves'], bag: ['Bag', 'acc', 'bag', 'bag'], jewel: ['Jewellery', 'acc', 'jewel', 'jewel'], perfume: ['Perfume', 'acc', 'perfume', null],
  under: ['Underwear', 'basics', 'under', null], bra: ['Bra', 'basics', 'bra', null], tights: ['Fleece tights', 'basics', 'tights', 'tights'],
  thermtop: ['Thermal top', 'basics', 'longtee', 'thermtop'], thermleg: ['Thermal leggings', 'basics', 'leggings', 'thermleg'], socks: ['Wool socks', 'basics', 'sock', null],
  sbra: ['Sports bra', 'gym', 'sbra', null], leggings: ['Leggings', 'gym', 'leggings', null], gymtop: ['Gym top', 'gym', 'tank', null], gymshoe: ['Gym trainers', 'gym', 'trainer', null], hoodie: ['Hoodie', 'gym', 'hoodie', null],
  robe: ['Robe', 'sleep', 'robe', null], lounge: ['Lounge set', 'sleep', 'lounge', null]
};
// category: [label, replace after (months), wears before a wash (0 = never washed after wearing)]
const WCATS = {
  coat: ['Outerwear', 60, 0], knit: ['Knitwear', 36, 3], top: ['Tops', 18, 1], bottom: ['Bottoms', 30, 3], dress: ['Dresses', 36, 2],
  shoes: ['Shoes', 24, 0], acc: ['Accessories', 60, 0], basics: ['Underwear & basics', 9, 1], gym: ['Gym & Muay Thai', 12, 1], sleep: ['Sleep & lounge', 24, 3]
};
const KIND_REP = { perfume: 9,  trainer: 12, gymshoe: 12, bra: 12, sbra: 12, tights: 12, thermtop: 24, thermleg: 24 };
const KIND_WASH = { jeans: 4, tights: 1, thermtop: 2, thermleg: 2, hoodie: 3, robe: 6 };
const wCat = it => (WKINDS[it.kind] || WKINDS.top)[1];
const monthsBetween = (a, b) => daysBetween(a, b) / 30.4;
// learned gap (months) from the replacement log: needs the bought month + 1 replacement, or 2 replacements
function repLearned(it) {
  const ds = [...(it.got0 ? [it.got0 + '-15'] : []), ...(it.rlog || []).map(r => r.d)].sort(); if (ds.length < 2) return null;
  const gaps = ds.slice(1).map((d, i) => monthsBetween(ds[i], d)).filter(g => g > 0.5); return gaps.length ? Math.max(1, Math.round(gaps.reduce((a, g) => a + g, 0) / gaps.length)) : null;
}
const wRep = it => repLearned(it) || KIND_REP[it.kind] || WCATS[wCat(it)][1];
function logReplaced(it, n = 1) { (it.rlog ||= []).push({ d: today(), n }); if (!it.got0 && it.got) it.got0 = it.got; it.got = today().slice(0, 7); it.fit = null; }
const repTxt = it => { const l = repLearned(it), n = (it.rlog || []).length; return n ? `replaced ${n}×${l ? ` · your rhythm: every ~${l} months` : ''}` : ''; };
const wWash = it => KIND_WASH[it.kind] ?? WCATS[wCat(it)][2];
const isMulti = it => (it.qty || 0) > 1;
const owned = it => isMulti(it) ? (it.own || 0) + (it.out || 0) > 0 : it.st === 'have' || it.st === 'replace';
const multiSt = it => (it.out || 0) > 0 ? 'replace' : (it.own || 0) < it.qty ? 'need' : 'have';
const pillTxt = it => isMulti(it) ? `${it.own || 0}/${it.qty}${it.out ? ' · ' + it.out + ' old' : ''}` : it.st;
function countsDialog(it) {
  const f = [['own', 'Good ones I have'], ['out', 'Worn out (to replace)'], ['qty', 'How many I want']];
  const body = dialog(`<h2>${esc(it.name)}</h2>${f.map(([k, l]) => `<div class="row" style="margin:8px 0"><div class="grow">${l}</div><button class="mini" data-cn="${k}|-1">−</button><b class="wcnt" id="wc_${k}">${it[k] || 0}</b><button class="mini" data-cn="${k}|1">＋</button></div>`).join('')}
    <p class="muted small" id="wcNeed"></p><p class="muted xs">Bought replacements? Lower "worn out" and raise "good ones".</p>`, () => { const fresh = Math.min(Math.max(0, (it.out || 0) - v.out), Math.max(0, v.own - (it.own || 0))); if (fresh) logReplaced(it, fresh); Object.assign(it, v); it.st = multiSt(it); if (!it.got && v.own) it.got = today().slice(0, 7); }, 'Save');
  const v = { own: it.own || 0, out: it.out || 0, qty: it.qty };
  const show = () => { for (const k in v) $('#wc_' + k, body).textContent = v[k]; const n = Math.max(0, v.qty - v.own); $('#wcNeed', body).textContent = n ? `To get: ${n}${v.out ? ` (${v.out} of them replace worn-out ones)` : ''}` : 'All set ✓'; };
  $$('[data-cn]', body).forEach(b => b.onclick = e => { e.preventDefault(); const [k, d] = b.dataset.cn.split('|'); v[k] = Math.max(k === 'qty' ? 2 : 0, v[k] + +d); show(); }); show();
}
// one-time: "Underwear ×10" → counted item
function wardrobeCountsV1() {
  const w = WD(); if (w.countsV1) return;
  for (const it of w.items || []) { const m = /\s*×(\d+)$/.exec(it.name); if (m && +m[1] > 1) { it.qty = +m[1]; it.name = it.name.replace(m[0], ''); it.own = it.st === 'have' ? it.qty : 0; it.out = it.st === 'replace' ? it.qty : 0; it.st = multiSt(it); } }
  // the old default palette goes to the clearer trend one
  if ((w.pal.winter || []).join() === 'black,cream,brown,burgundy,forest,rust') w.pal.winter = ['black', 'egret', 'espresso', 'merlot', 'forest', 'cobalt'];
  w.countsV1 = 1; save();
}

// suggested winter capsule (all start as "need"; she flags what she has)
const WD_SEED = [
  ['Long wool coat', 'coat', 'black'], ['Parka / puffer (-15)', 'parka', 'black'],
  ['Chunky jumper', 'knit', 'cream'], ['Jumper', 'knit', 'burgundy'], ['Jumper', 'knit', 'forest'], ['Fine turtleneck', 'knit', 'black'], ['Cardigan', 'cardi', 'brown'],
  ['Long-sleeve top', 'top', 'black'], ['Long-sleeve top', 'top', 'cream'], ['Long-sleeve top', 'top', 'white'], ['Collared shirt', 'shirt', 'white'], ['Collared shirt', 'shirt', 'cream'],
  ['Dark wide-leg jeans', 'jeans', 'denim'], ['Wide-leg trousers', 'trousers', 'black'], ['Trousers', 'trousers', 'brown'], ['Tartan knee skirt', 'skirt', 'tartan'], ['Knee skirt', 'skirt', 'black'],
  ['Knit dress, knee length', 'dress', 'burgundy'],
  ['Knee-high boots', 'tallboot', 'black'], ['Waterproof ankle boots', 'wpboot', 'brown'], ['Snow boots', 'snowboot', 'black'], ['Everyday trainers', 'trainer', 'white'],
  ['Wool scarf', 'scarf', 'burgundy'], ['Beanie', 'beanie', 'cream'], ['Gloves', 'gloves', 'brown'], ['Bag', 'bag', 'black'], ['Gold or pearl jewellery', 'jewel', 'gold'], ['Perfume', 'perfume', 'pink'],
  ['Underwear', 'under', 'black', 10], ['Bras', 'bra', 'black', 3], ['Fleece-lined tights', 'tights', 'black', 3], ['Thermal leggings', 'thermleg', 'black', 2], ['Thermal tops', 'thermtop', 'cream', 2], ['Wool socks', 'socks', 'cream', 6],
  ['Sports bras', 'sbra', 'black', 3], ['Leggings', 'leggings', 'black', 3], ['Gym tops', 'gymtop', 'black', 3], ['Gym trainers', 'gymshoe', 'white'], ['Hoodie', 'hoodie', 'forest'],
  ['Silk robe', 'robe', 'burgundy'], ['Silk lounge set', 'lounge', 'cream']
];
function seedWardrobe() {
  const w = WD(); if (w.seeded) return;
  w.items = WD_SEED.map(([name, kind, col, qty]) => ({ id: uid(), name, kind, col, seasons: ['winter'], st: 'need', w: [], ...(qty ? { qty, own: 0, out: 0 } : {}) }));
  w.countsV1 = 1; w.pal = { winter: ['black', 'egret', 'espresso', 'merlot', 'forest', 'cobalt'], spring: [], summer: [], autumn: [] };
  w.start = today(); w.measAsk = 1; w.seeded = 1;
  // start from the waist/hips already logged in Body (on this phone only)
  const b = B(), ks = Object.keys(b.meas || {}).sort(), lm = ks.length ? b.meas[ks[ks.length - 1]] : null;
  if (lm) w.meas = { d: ks[ks.length - 1], waist: lm.waist, hips: lm.hips };
  save();
}

// ---- laundry: a worn piece is in the wash until the Laundry chore is done (after its wears-per-wash) ----
// light colours go in the Lights load, the rest in Darks; clean again once a load of that group is folded
const LIGHT_COLS = ['white', 'egret', 'ivory', 'cream', 'pearl', 'pink', 'powder', 'peach', 'pistachio', 'sage', 'lavender', 'camel', 'aqua', 'coral', 'gold'];
const laundryLast = it => typeof lastFolded === 'function' ? lastFolded(it && LIGHT_COLS.includes(it.col) ? 'light' : 'dark') : '';
const wearsSince = it => { const l = laundryLast(it); return (it.w || []).filter(d => d > l).length; };
const isDirty = it => wWash(it) > 0 && wearsSince(it) >= wWash(it);
const lastWorn = it => (it.w || []).slice(-1)[0];
const replaceBy = it => it.got ? addMonths(it.got + '-01', wRep(it)) : null;
const addMonths = (d, m) => { const x = new Date(d + 'T12:00'); x.setMonth(x.getMonth() + m); return x.toISOString().slice(0, 10); };

// ---- sizes (EU women's) from waist / hips ----
const EU_SIZES = [[34, 66, 90], [36, 70, 94], [38, 74, 98], [40, 78, 102], [42, 82, 106], [44, 86, 110], [46, 92, 116], [48, 98, 122], [50, 104, 128], [52, 110, 134], [54, 116, 140]];
const euSize = m => { if (!m || !(m.waist || m.hips)) return null; const f = (v, i) => (EU_SIZES.find(s => v <= s[i]) || EU_SIZES[EU_SIZES.length - 1])[0]; return Math.max(m.waist ? f(m.waist, 1) : 0, m.hips ? f(m.hips, 2) : 0); };
const MEAS_F = [['bust', 'Bust', 'cm'], ['under', 'Underbust', 'cm'], ['waist', 'Waist', 'cm'], ['hips', 'Hips', 'cm'], ['thigh', 'Thigh', 'cm'], ['arm', 'Upper arm', 'cm'], ['inseam', 'Inseam', 'cm'], ['height', 'Height', 'cm'], ['shoe', 'Shoe', 'EU'], ['bra', 'Bra size', ''], ['shein', 'Shein Curve', '']];
function measDue() {
  const w = WD(), m = w.meas || {}, now = avgW(today());
  if (w.measAsk) return 'Measure yourself once so sizes and fit checks start right.';
  if (m.kg && now && now <= m.kg - 4) return `You're about ${r0(m.kg - now)} kg down since you last measured. Time to measure again?`;
  return null;
}
function measDialog() {
  const w = WD(), m = w.meas || {};
  dialog(`<h2>Measurements</h2><p class="muted small">Soft tape, snug not tight. Bust at the fullest, underbust right under, waist at the narrowest, hips at the widest, thigh and upper arm at the widest.</p>
    <div class="wgrid">${MEAS_F.map(([k, l, u]) => `<div><label>${l}${u ? ` (${u})` : ''}</label><input name="${k}" ${u ? 'inputmode="decimal"' : ''} value="${esc(m[k] ?? '')}"></div>`).join('')}</div>`, f => {
    const n = { d: today() }; for (const [k, , u] of MEAS_F) { const v = f[k].value.trim(); if (v) n[k] = u ? num(v) : v; }
    saveMeas(n);
  });
}
function saveMeas(n) {
  const w = WD(), old = w.meas || {}, before = euSize(old), after = euSize(n);
  if (old.d) (w.measHist ||= []).push(old);
  n.kg = avgW(today()) || old.kg || null; w.meas = n; w.measAsk = 0;
  if (n.waist || n.hips) B().meas[today()] = { waist: n.waist || old.waist, hips: n.hips || old.hips };
  if (before && after && after < before) { let k = 0; for (const it of w.items) if (owned(it) && !['acc', 'shoes'].includes(wCat(it)) && (!it.got || it.got + '-31' < today())) { it.fit = 'check'; k++; } setTimeout(() => toast(`Size ${before} → ${after} 🎉 ${k} pieces to check for fit`), 300); }
  save();
}
// pasted { kind: 'organiser-wardrobe', meas: {...} } from Settings → Paste data
function wardrobeMeas(m) { const w = WD(); w.meas = Object.assign({}, w.meas, m, { kg: m.kg || (w.meas || {}).kg || null }); w.measAsk = 1; save(); }

// ---- today's outfit ----
const MONTH_T = [-4, -3, 1, 8, 14, 18, 20, 19, 14, 8, 2, -2]; // Vilnius typical max °C
function wxNow() {
  const x = wxToday(); if (x) return x;
  const t = MONTH_T[+today().slice(5, 7) - 1]; return { tmin: t - 5, tmax: t, guess: 1 };
}
const isSnow = c => [71, 73, 75, 77, 85, 86].includes(c), isRain = c => c >= 51 && c <= 67 || c >= 80 && c <= 82 || c >= 95;
function rng(seed) { let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507), h = Math.imul(h ^ (h >>> 13), 3266489909), (h ^= h >>> 16) >>> 0) / 4294967296); }
function outfitFor(d = today()) {
  const w = WD(), x = wxNow(), lo = x.tmin, hi = x.tmax, wet = isRain(x.code) || (x.pr || 0) >= 1, snow = isSnow(x.code) || (wet && lo <= 0);
  const R = rng(d + '|' + (UI.wSwap || 0)), season = seasonNow(d), pal = w.pal[season] || [], acc = pal.slice(3);
  const pool = slot => { const all = w.items.filter(it => owned(it) && (WKINDS[it.kind] || [])[3] === slot && !isDirty(it) && it.fit !== 'big'); const s = all.filter(it => (it.seasons || []).includes(season)); return s.length ? s : all; };
  const used = [];
  const pick = (slot, pref) => {
    const forced = (UI.wPick || {})[slot]; let c = pool(slot); if (pref) { const p = c.filter(pref); if (p.length) c = p; }
    if (!c.length) return null;
    const recent = it => (it.w || []).filter(dd => dd > addDays(d, -14)).length;
    const clash = it => acc.includes(it.col) && used.some(u => acc.includes(u.col)) ? 2 : 0;
    const f = forced && c.find(it => it.id === forced);
    const it = f || c.map(it => [it, recent(it) + clash(it) + R() * 1.5]).sort((a, b) => a[1] - b[1])[0][0];
    used.push(it); return it;
  };
  const o = {}, why = [];
  const dress = pool('dress').length && (UI.wPick || {}).dress !== 'no' && (R() < 0.25 || (UI.wPick || {}).dress);
  if (dress) o.dress = pick('dress'); else { o.top = pick('top'); o.bottom = pick('bottom'); }
  const legsOut = o.dress || (o.bottom && o.bottom.kind === 'skirt');
  if (hi < 12) { o.mid = pick('mid'); if (o.mid) why.push('a warm layer'); }
  if (lo < 0) { o.thermtop = pick('thermtop'); if (!legsOut) o.thermleg = pick('thermleg'); if (o.thermtop || o.thermleg) why.push('thermals under, it\'s below zero'); }
  if (legsOut && lo < 12) { o.tights = pick('tights'); if (o.tights) why.push(o.dress ? 'tights under the dress' : 'tights with the skirt'); }
  if (hi < 15) { o.outer = pick('outer', lo <= -8 ? it => it.kind === 'parka' : it => it.kind !== 'parka'); if (o.outer && o.outer.kind === 'parka') why.push('parka, it\'s ' + r0(lo) + '°'); }
  const shoe = snow ? (it => it.kind === 'snowboot' || it.kind === 'wpboot') : wet ? (it => it.kind === 'wpboot' || it.kind === 'snowboot') : hi < 5 ? (it => it.kind !== 'trainer') : null;
  o.shoes = pick('shoes', shoe); if (snow) why.push('snow boots for snow'); else if (wet) why.push('waterproof boots, it\'s wet');
  if (hi < 5) { o.scarf = pick('scarf'); o.hat = pick('hat'); }
  if (lo < 2) o.gloves = pick('gloves');
  o.bag = pick('bag'); if (R() < 0.5 || (UI.wPick || {}).jewel) o.jewel = pick('jewel');
  for (const k in o) if (!o[k]) delete o[k];
  const wl = x.guess ? `About ${r0(hi)}°C (no forecast, going by the month)` : `${r0(lo)}…${r0(hi)}°C${snow ? ' · snow' : wet ? ' · rain' : ''}`;
  return { o, line: wl + (why.length ? '. ' + why.join(', ') + '.' : '.') };
}
const SLOT_ORDER = ['outer', 'mid', 'top', 'dress', 'bottom', 'thermtop', 'thermleg', 'tights', 'shoes', 'scarf', 'hat', 'gloves', 'bag', 'jewel'];
function outfitCard() {
  const w = WD(), d = today(), worn = (w.wore || {})[d];
  if (worn) { const its = worn.map(id => w.items.find(i => i.id === id)).filter(Boolean);
    return `<div class="card"><div class="row"><h2 class="grow">Today's outfit</h2><button class="mini ghost" id="wUnwear">Undo</button></div><div class="wfit">${its.map(it => `<div class="wpiece">${wIcon(it.kind, it.col, 'wic', it.name)}<span class="xs">${esc(it.name)}</span></div>`).join('')}</div><p class="muted small">Worn ✓ Washables go in the wash until a load of their colour is folded.</p></div>`; }
  const { o, line } = outfitFor(d), ps = SLOT_ORDER.filter(s => o[s]);
  if (!o.top && !o.dress) return `<div class="card"><h2>Today's outfit</h2><p class="muted small">Mark what you have in the list below (tap the <b>need</b> pill) and outfits start showing here.</p></div>`;
  return `<div class="card"><h2>Today's outfit</h2><p class="small">${esc(line)}</p>
    <div class="wfit">${ps.map(s => `<button class="wpiece" data-wslot="${s}">${wIcon(o[s].kind, o[s].col, 'wic', o[s].name)}<span class="xs">${esc(o[s].name)}</span></button>`).join('')}</div>
    <div class="row gap"><button class="primary mini" id="wWore">Wore it</button><button class="mini" id="wSwap">↻ Swap</button><span class="muted xs grow">Tap a piece to change just that one</span></div></div>`;
}

// ---- colour quiz ----
const QUIZ = [
  ['The veins on your inner wrist look…', [['Blue or purple', { t: -2 }], ['Green or olive', { t: 2 }], ['Hard to say', {}]]],
  ['Which jewellery makes your skin glow?', [['Silver', { t: -2 }], ['Gold', { t: 2 }], ['Both are fine', {}]]],
  ['Your natural hair colour', [['Black or very dark brown', { d: 2 }], ['Medium brown', { d: 0.5 }], ['Red or auburn', { t: 2, d: 0.5 }], ['Blonde or light brown', { d: -2 }]]],
  ['Your eyes', [['Very dark brown', { d: 2 }], ['Bright, clear blue or green', { c: 2 }], ['Hazel or warm green', { t: 1, c: -1 }], ['Soft blue, grey-green, muted', { c: -2 }]]],
  ['Contrast between your hair, skin and eyes', [['High (dark hair, light skin)', { c: 1.5, d: 1 }], ['Medium', {}], ['Low, everything blends', { c: -1.5, d: -1 }]]],
  ['Near your face, which looks better?', [['Pure bright white', { t: -1, c: 1 }], ['Soft cream', { t: 1, c: -1 }]]],
  ['In the sun you…', [['Burn, rarely tan', { t: -1, d: -0.5 }], ['Burn, then tan', {}], ['Tan easily', { t: 1, d: 0.5 }]]],
  ['Black right by your face looks…', [['Sharp and striking', { d: 1, c: 1 }], ['Fine', {}], ['Heavy, makes me look tired', { d: -1.5, c: -1 }]]]
];
const QUIZ_SEASONS = {
  'Deep Winter': ['black', 'white', 'chocolate', 'burgundy', 'emerald', 'royal'], 'Deep Autumn': ['chocolate', 'cream', 'camel', 'rust', 'forest', 'burgundy'],
  'Bright Winter': ['black', 'white', 'navy', 'fuchsia', 'emerald', 'red'], 'Bright Spring': ['cream', 'camel', 'navy', 'coral', 'aqua', 'red'],
  'Light Spring': ['ivory', 'camel', 'peach', 'coral', 'aqua', 'pink'], 'Light Summer': ['ivory', 'powder', 'navy', 'pink', 'lavender', 'aqua'],
  'Soft Summer': ['navy', 'cream', 'rose', 'sage', 'plum', 'teal'], 'Soft Autumn': ['camel', 'cream', 'olive', 'sage', 'rust', 'teal']
};
function quizResult(s) {
  const cool = s.t < 0, dims = [['d', Math.abs(s.d)], ['c', Math.abs(s.c)], ['t', Math.abs(s.t) - 0.5]].sort((a, b) => b[1] - a[1]);
  let k = dims[0][0]; if (k === 't') k = dims[1][0];
  if (k === 'd') return s.d >= 0 ? (cool ? 'Deep Winter' : 'Deep Autumn') : (cool ? 'Light Summer' : 'Light Spring');
  return s.c >= 0 ? (cool ? 'Bright Winter' : 'Bright Spring') : (cool ? 'Soft Summer' : 'Soft Autumn');
}
function quizDialog() {
  const body = dialog(`<h2>Colour quiz</h2><p class="muted small">Answer in daylight, no make-up. 8 quick questions.</p>
    ${QUIZ.map(([q, as], i) => `<label>${i + 1}. ${q}</label><div class="chips">${as.map((a, j) => `<label class="chip"><input type="radio" name="q${i}" value="${j}" hidden> ${a[0]}</label>`).join('')}</div>`).join('')}`, f => {
    const s = { t: 0, d: 0, c: 0 };
    for (let i = 0; i < QUIZ.length; i++) { const v = f['q' + i].value; if (v === '') { toast(`Question ${i + 1} is empty`); return false; } const e = QUIZ[i][1][+v][1]; for (const k in e) s[k] += e[k]; }
    const r = quizResult(s); WD().quiz = { d: today(), r }; setTimeout(() => quizDone(r), 50);
  }, 'See my colours');
  $$('.chip input', body).forEach(i => i.onchange = () => $$(`input[name=${i.name}]`, body).forEach(x => x.parentElement.classList.toggle('on', x.checked)));
}
function quizDone(r) {
  const s = UI.wSeason || seasonNow(), cols = QUIZ_SEASONS[r];
  const body = dialog(`<h2>You're a ${r}</h2><div class="wpal">${cols.map((c, i) => `<span class="wsw ${i > 2 ? 'acc' : ''}" style="background:${colHex(c)}" title="${c}"></span>`).join('')}</div>
    <p class="muted small">First 3 are neutrals (the base of every outfit), last 3 accents. Use them as your ${s} palette? You can change any swatch after.</p>`, f => { WD().pal[s] = cols.slice(); }, `Use for ${s}`);
}
function swatchDialog(season, i) {
  const pal = WD().pal[season] ||= [];
  const body = dialog(`<h2>${i < 3 ? 'Neutral' : 'Accent'} ${i % 3 + 1} · ${season}</h2><div class="wpick">${Object.keys(WCOL).filter(c => c !== 'tartan').map(c => `<button class="wsw ${pal[i] === c ? 'on' : ''}" data-col="${c}" style="background:${WCOL[c]}" title="${c}"></button>`).join('')}</div>
    <div class="row gap" style="margin-top:8px"><button class="mini ghost" id="wsClear">Clear</button></div>`, null);
  $$('[data-col]', body).forEach(b => b.onclick = e => { e.preventDefault(); pal[i] = b.dataset.col; save(); closeDlg(); render(); });
  $('#wsClear', body).onclick = e => { e.preventDefault(); pal[i] = null; save(); closeDlg(); render(); };
}
const COL_FAMILY = { black: 'dark', midnight: 'dark', navy: 'dark', espresso: 'brown', chocolate: 'brown', brown: 'brown', toffee: 'brown', camel: 'brown', white: 'light', egret: 'light', ivory: 'light', cream: 'light', pearl: 'light', burgundy: 'berry', merlot: 'berry', plum: 'berry', forest: 'green', emerald: 'green', moss: 'green', olive: 'green' };
const offPalette = it => { if (it.kind === 'perfume') return false; const pal = (WD().pal[seasonNow()] || []).filter(Boolean); return pal.length && (it.seasons || []).includes(seasonNow()) && !['gold', 'pearl', 'tartan', 'denim'].includes(it.col) && !pal.includes(it.col) && !(COL_FAMILY[it.col] && pal.some(p => COL_FAMILY[p] === COL_FAMILY[it.col])); };

// ---- item editor ----
function itemDialog(it) {
  const isNew = !it.id, w = WD();
  const body = dialog(`<h2>${isNew ? 'New piece' : esc(it.name)}</h2>
    ${isNew ? '' : `<p class="muted small">${(it.w || []).length} wears${lastWorn(it) ? ' · last ' + fmtDay(lastWorn(it)) : ''}${isDirty(it) ? ' · in the wash' : ''}${replaceBy(it) ? ' · replace by ' + replaceBy(it).slice(0, 7) : ''}${repTxt(it) ? ' · ' + repTxt(it) : ''}${it.brand ? ' · ' + esc(it.brand) : ''}</p>`}
    <label>Name</label><input name="name" value="${esc(it.name || '')}" placeholder="e.g. Cream chunky jumper">
    <label>Type</label><select name="kind">${Object.entries(WKINDS).map(([k, v]) => `<option value="${k}" ${k === it.kind ? 'selected' : ''}>${v[0]} (${WCATS[v[1]][0]})</option>`).join('')}</select>
    <label>Colour</label><div class="wpick">${Object.keys(WCOL).map(c => `<button class="wsw ${c === it.col ? 'on' : ''}" data-col="${c}" style="background:${c === 'tartan' ? 'repeating-linear-gradient(90deg,#1d6a45 0 4px,#8e1b3a 4px 8px)' : WCOL[c]}" title="${c}"></button>`).join('')}</div>
    <label>Seasons</label><div class="chips">${SEASONS.map(s => `<label class="chip ${(it.seasons || []).includes(s) ? 'on' : ''}"><input type="checkbox" name="se" value="${s}" ${(it.seasons || []).includes(s) ? 'checked' : ''} hidden> ${SEASON_ICON[s]} ${s}</label>`).join('')}</div>
    <label>How many (1 for a single piece)</label><input name="qty" inputmode="numeric" value="${it.qty || 1}">
    <div ${isMulti(it) ? 'hidden' : ''}><label>Status</label><select name="st">${[['have', 'I have it'], ['replace', 'Have it, needs replacing'], ['need', 'Need to get']].map(([k, l]) => `<option value="${k}" ${k === it.st ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${isMulti(it) ? `<p class="small">Have ${it.own || 0} of ${it.qty}${it.out ? `, ${it.out} worn out` : ''}. <button class="mini" id="wiCnt">Change counts</button></p>` : ''}
    <label>Brand (optional)</label><input name="brand" value="${esc(it.brand || '')}" placeholder="e.g. Zara, Le Labo">
    <label>Bought (month)</label><input name="got" type="month" value="${esc(it.got || '')}">
    ${isNew ? '' : `<label>Fit</label><select name="fit">${[['', 'Fits'], ['check', 'Check the fit'], ['big', 'Too big now']].map(([k, l]) => `<option value="${k}" ${k === (it.fit || '') ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="row wrap gap" style="margin-top:10px"><button class="mini" id="wiWore">Wore it today</button>${isMulti(it) || it.st === 'need' ? '' : '<button class="mini" id="wiRep">🔁 Replaced it</button>'}${(it.w || []).length ? '<button class="mini ghost" id="wiUnwear">Remove last wear</button>' : ''}<button class="del mini" id="wiDel">Delete</button></div>`}`, f => {
    const name = f.name.value.trim(); if (!name) { toast('Give it a name'); return false; }
    const o = isNew ? { id: uid(), w: [] } : it, st = f.st.value;
    Object.assign(o, { name, kind: f.kind.value, col, seasons: $$('input[name=se]:checked', f).map(x => x.value), st, got: f.got.value || '', brand: f.brand.value.trim() });
    if (!isNew && it.st === 'replace' && st === 'have') logReplaced(o);
    if (f.fit) { o.fit = f.fit.value || null; if (o.fit === 'big' && o.st === 'have') o.st = 'replace'; }
    const q = Math.max(1, Math.round(num(f.qty.value) || 1));
    if (q > 1) { if (!isMulti(o)) { o.own = st === 'need' ? 0 : q; o.out = st === 'replace' ? 1 : 0; } o.qty = q; o.own = Math.min(o.own, q); o.st = multiSt(o); } else if (isMulti(o)) { o.qty = 1; delete o.own; delete o.out; }
    if (isNew) w.items.push(o);
  });
  let col = it.col || 'black';
  const wr = $('#wiRep', body); if (wr) wr.onclick = e => { e.preventDefault(); logReplaced(it); it.st = 'have'; save(); closeDlg(); render(); toast(`Replacement logged ✓ ${repLearned(it) ? 'You replace it about every ' + repLearned(it) + ' months' : ''}`); };
  const wc = $('#wiCnt', body); if (wc) wc.onclick = e => { e.preventDefault(); countsDialog(it); };
  $$('[data-col]', body).forEach(b => b.onclick = e => { e.preventDefault(); col = b.dataset.col; $$('[data-col]', body).forEach(x => x.classList.toggle('on', x === b)); });
  $$('.chip input', body).forEach(i => i.onchange = () => i.parentElement.classList.toggle('on', i.checked));
  const wo = $('#wiWore', body); if (wo) wo.onclick = e => { e.preventDefault(); wearIt(it, today()); save(); closeDlg(); render(); toast('Wear logged ✓'); };
  const uw = $('#wiUnwear', body); if (uw) uw.onclick = e => { e.preventDefault(); it.w.pop(); save(); closeDlg(); render(); };
  const del = $('#wiDel', body); if (del) del.onclick = e => { e.preventDefault(); if (!confirmInline(del)) return; w.items = w.items.filter(x => x !== it); save(); closeDlg(); render(); toast('Removed'); };
}
const wearIt = (it, d) => { it.w ||= []; if (!it.w.includes(d)) { it.w.push(d); it.w.sort(); } };

// ---- the view ----
const ST_NEXT = { need: 'have', have: 'replace' };
function wardrobeView() {
  const w = WD(), sNow = seasonNow(), ps = UI.wSeason || sNow, pal = w.pal[ps] || [], md = measDue(), flt = UI.wFilter || 'all';
  const soon = w.items.filter(it => it.st === 'replace' || (it.st === 'have' && replaceBy(it) && replaceBy(it) <= addDays(today(), 31)));
  const fit = w.items.filter(it => owned(it) && it.fit === 'check');
  const never = daysBetween(w.start || today(), today()) >= 60 ? w.items.filter(it => it.st === 'have' && !(it.w || []).some(d => d > addDays(today(), -60)) && (!it.got || it.got + '-01' < addDays(today(), -60))) : [];
  const row = it => `<li data-witem="${it.id}">${wIcon(it.kind, it.col, 'wic', it.name)}<div class="grow small">${esc(it.name)}<div class="muted xs">${[(it.w || []).length ? (it.w.length + ' wear' + (it.w.length > 1 ? 's' : '')) : '', isDirty(it) ? '🧺 in the wash' : '', it.fit === 'check' ? '📏 check fit' : '', offPalette(it) ? 'off palette' : '', it.brand ? esc(it.brand) : '', repLearned(it) ? '🔁 every ~' + repLearned(it) + ' mo' : '', replaceBy(it) && it.st === 'have' ? 'replace ' + replaceBy(it).slice(0, 7) : ''].filter(Boolean).join(' · ')}</div></div><button class="wst ${it.st}" data-wst="${it.id}">${pillTxt(it)}</button></li>`;
  const shown = w.items.filter(it => flt === 'all' || it.st === flt), cats = Object.keys(WCATS).filter(c => shown.some(it => wCat(it) === c));
  const cnt = k => w.items.filter(it => it.st === k).length, m = w.meas || {};
  return `${md ? `<div class="note warn"><div class="row"><div class="grow small">📏 ${esc(md)}</div><button class="mini primary" id="wMeas1">Measure</button></div></div>` : ''}
    ${outfitCard()}
    ${soon.length ? `<div class="card"><h2>Replace soon <span class="muted small">${soon.length}</span></h2><ul class="list wlist">${soon.map(row).join('')}</ul></div>` : ''}
    ${fit.length ? `<div class="card"><h2>Check the fit <span class="muted small">${fit.length}</span></h2><p class="muted small">You dropped a size. Try these on: tap one and set Fit.</p><ul class="list wlist">${fit.map(row).join('')}</ul></div>` : ''}
    ${never.length ? `<div class="card"><h2>Not worn in 60 days</h2><p class="muted small">Wear it this week, or let it go.</p><ul class="list wlist">${never.map(row).join('')}</ul></div>` : ''}
    <div class="card"><div class="row"><h2 class="grow">Colours</h2><button class="mini" id="wTrend">✨ Trends</button><button class="mini" id="wQuiz">🎨 Quiz</button></div>
      <div class="seg small">${SEASONS.map(s => `<button data-wseason="${s}" class="${s === ps ? 'on' : ''}">${SEASON_ICON[s]} ${s}</button>`).join('')}</div>
      <div class="wpal">${[0, 1, 2, 3, 4, 5].map(i => `<button class="wsw ${i > 2 ? 'acc' : ''} ${pal[i] ? '' : 'empty'}" data-wsw="${i}" ${pal[i] ? `style="background:${colHex(pal[i])}"` : ''} title="${pal[i] || 'empty'}">${pal[i] ? '' : '+'}</button>`).join('')}</div>
      <p class="muted xs">3 neutrals + 3 accents${w.quiz ? ` · quiz said ${esc(w.quiz.r)}` : ''}. High contrast, no grey, no patterns (the tartan skirt is the exception).</p></div>
    <div class="card"><div class="row"><h2 class="grow">Clothes</h2><button class="mini" id="wAdd">+ Piece</button></div>
      <div class="seg small">${[['all', 'All ' + w.items.length], ['have', 'Have ' + cnt('have')], ['need', 'Need ' + cnt('need')], ['replace', 'Replace ' + cnt('replace')]].map(([k, l]) => `<button data-wflt="${k}" class="${flt === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${cats.map(c => { const its = w.items.filter(it => wCat(it) === c), pcs = it => isMulti(it) ? it.qty : 1, hv = it => isMulti(it) ? it.own || 0 : owned(it) ? 1 : 0;
        return `<h3>${WCATS[c][0]} <span class="muted small">${its.reduce((a, it) => a + hv(it), 0)}/${its.reduce((a, it) => a + pcs(it), 0)} have</span></h3><ul class="list wlist">${shown.filter(it => wCat(it) === c).map(row).join('')}</ul>`; }).join('') || '<p class="muted small">Nothing here.</p>'}
      <p class="muted xs">Tap the pill to flip need → have → replace (for packs like underwear it opens the counts). Tap a piece for colour, seasons, bought date and wears.</p></div>
    ${wardrobeStats()}
    <div class="card"><details><summary><b>Measurements</b> <span class="muted small">${m.d ? fmtDay(m.d) : 'not yet'}${euSize(m) ? ' · about EU ' + euSize(m) : ''}</span></summary>
      <ul class="list">${MEAS_F.filter(([k]) => m[k]).map(([k, l, u]) => `<li><div class="grow small">${l}</div><span class="small">${esc(m[k])} ${u === 'cm' ? 'cm' : ''}</span></li>`).join('') || '<li class="muted small">No measurements yet.</li>'}</ul>
      <button class="mini" id="wMeas">📏 Measure again</button><p class="muted xs">Stays on this phone only. It asks again when you drop about 4 kg.</p></details></div>`;
}
function bindWardrobe(v) {
  const w = WD(), byId = id => w.items.find(i => i.id === id);
  $$('[data-witem]', v).forEach(li => li.onclick = () => itemDialog(byId(li.dataset.witem)));
  $$('[data-wst]', v).forEach(b => b.onclick = e => { e.stopPropagation(); const it = byId(b.dataset.wst); if (isMulti(it)) return countsDialog(it); if (it.st === 'replace') { logReplaced(it); it.st = 'have'; save(); render(); toast('Replaced ✓ logged'); return; } it.st = ST_NEXT[it.st] || 'have'; save(); render(); });
  $$('[data-wflt]', v).forEach(b => b.onclick = () => { UI.wFilter = b.dataset.wflt; render(); });
  $$('[data-wseason]', v).forEach(b => b.onclick = () => { UI.wSeason = b.dataset.wseason; render(); });
  $$('[data-wsw]', v).forEach(b => b.onclick = () => swatchDialog(UI.wSeason || seasonNow(), +b.dataset.wsw));
  $$('[data-wslot]', v).forEach(b => b.onclick = () => { // next clean piece for just this slot
    const s = b.dataset.wslot, cur = outfitFor().o[s], c = w.items.filter(it => owned(it) && (WKINDS[it.kind] || [])[3] === s && !isDirty(it));
    if (c.length < 2) { toast('No other clean one'); return; } (UI.wPick ||= {})[s] = c[(c.indexOf(cur) + 1) % c.length].id; render(); });
  const on = (id, f) => { const el = $('#' + id, v); if (el) el.onclick = f; };
  on('wSwap', () => { UI.wSwap = (UI.wSwap || 0) + 1; UI.wPick = {}; render(); });
  on('wWore', () => { const o = outfitFor().o, ids = Object.values(o).map(it => it.id); for (const it of Object.values(o)) wearIt(it, today()); (w.wore ||= {})[today()] = ids; UI.wPick = {}; save(); render(); toast('Outfit logged ✓'); });
  on('wUnwear', () => { for (const id of w.wore[today()] || []) { const it = byId(id); if (it) it.w = (it.w || []).filter(d => d !== today()); } delete w.wore[today()]; save(); render(); });
  on('wQuiz', quizDialog); on('wTrend', trendDialog); on('wMeas', measDialog); on('wMeas1', measDialog);
  on('wAdd', () => itemDialog({ kind: 'top', col: 'black', seasons: [seasonNow()], st: 'have' }));
}

function trendDialog() {
  const s = UI.wSeason || seasonNow();
  const body = dialog(`<h2>This winter's colours</h2><p class="muted small">From the AW26 runways: midnight navy instead of black, chocolate and espresso browns, berry and merlot, cobalt, moss green, powder pink and fuchsia. Each set is 3 neutrals + 3 accents, picked to stay clear rather than murky.</p>
    ${Object.entries(TREND_PALS).map(([n, cols]) => `<button class="wtrend" data-trend="${esc(n)}"><b class="small">${n}</b><span class="wpal">${cols.map((c, i) => `<span class="wsw ${i > 2 ? 'acc' : ''}" style="background:${colHex(c)}" title="${c}"></span>`).join('')}</span></button>`).join('')}
    <p class="muted xs">Tap one to use it for ${s}. You can still change any swatch.</p>`, null);
  $$('[data-trend]', body).forEach(b => b.onclick = e => { e.preventDefault(); WD().pal[s] = TREND_PALS[b.dataset.trend].slice(); save(); closeDlg(); render(); toast(`${b.dataset.trend} set for ${s} ✓`); });
}

// what the wardrobe has learned: most worn, favourite colours, replacement rhythm per category
function wardrobeStats() {
  const w = WD(), its = w.items, worn = its.filter(it => (it.w || []).length), reps = its.filter(it => (it.rlog || []).length);
  if (!worn.length && !reps.length) return '';
  const top = worn.slice().sort((a, b) => b.w.length - a.w.length).slice(0, 3);
  const cols = {}; for (const it of worn) cols[it.col] = (cols[it.col] || 0) + it.w.length; const fav = Object.entries(cols).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const cat = {}; for (const it of reps) { const l = repLearned(it); if (l) (cat[wCat(it)] ||= []).push(l); }
  return `<div class="card"><details><summary><b>What it's learned</b> <span class="muted small">${worn.reduce((a, it) => a + it.w.length, 0)} wears · ${reps.reduce((a, it) => a + it.rlog.length, 0)} replacements</span></summary>
    ${top.length ? `<h3>Most worn</h3><ul class="list">${top.map(it => `<li>${wIcon(it.kind, it.col, 'wic', it.name)}<div class="grow small">${esc(it.name)}</div><span class="small">${it.w.length}×</span></li>`).join('')}</ul>` : ''}
    ${fav.length ? `<h3>Colours you reach for</h3><div class="wpal">${fav.map(([c, n]) => `<span class="wsw" style="background:${colHex(c)}" title="${c} ${n}×"></span>`).join('')}</div>` : ''}
    ${Object.keys(cat).length ? `<h3>How often you replace</h3><ul class="list">${Object.entries(cat).map(([c, ls]) => `<li><div class="grow small">${WCATS[c][0]}</div><span class="small">every ~${Math.round(ls.reduce((a, x) => a + x, 0) / ls.length)} months <span class="muted">(default ${WCATS[c][1]})</span></span></li>`).join('')}</ul>` : reps.length ? '<p class="muted small">Replace something twice and it learns your real rhythm (replace-by dates then follow you, not the default).</p>' : ''}
  </details></div>`;
}
// one-time: add Perfume for phones that already have the wardrobe
function wardrobePerfumeV1() { const w = WD(); if (w.perfumeV1) return; if (!w.items.some(i => i.kind === 'perfume')) w.items.push({ id: uid(), name: 'Perfume', kind: 'perfume', col: 'pink', seasons: ['winter'], st: 'need', w: [] }); w.perfumeV1 = 1; save(); }
