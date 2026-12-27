/* Organiser: draws a plate in pixels. Every food is drawn at its real size, as many pieces as its weight makes.
   <canvas class="plate" data-plate="foodId:grams,foodId:grams"> is filled in by drawPlates() after a page or window
   opens; data-empty shows the plate after you've eaten. FOOD_LOOKS also says which group a food belongs to and a
   sensible first weight. The colours are pixel art, so they live here and not in the stylesheet.
   Loaded before app.js; only functions and constants here. */
'use strict';

const PLATE_GROUPS = [['prot', 'Protein'], ['veg', 'Vegetables'], ['carb', 'Carbs'], ['extra', 'Extras']];
// [name pattern, group, first weight in g, colours]. The first match wins.
const FOOD_LOOKS = [
  [/^milk|\bmilk$|juice|\bcola\b|\bgira\b|drink|\bwater$|coffee|espresso|\btea\b|\bwine\b|\bbeer\b/, 'drink', 200, { a: '#efe6d6', b: '#d9c9b0' }], // not offered for a plate
  [/peanut butter|\boil\b|\bmayo|mustard|sauce|gochujang|honey|butter\b|pesto|paste|vinegar|syrup|\bjam\b/, 'extra', 10, { a: '#c89a5b', b: '#e2c08a' }],
  [/\beggs?\b|kiauš/, 'prot', 50, { w: '#fbf8ef', y: '#e3a93c' }],
  [/tuna|sardine|mackerel/, 'prot', 80, { a: '#d3a493', b: '#b98371' }],
  [/salmon|trout/, 'prot', 90, { a: '#c9764f', b: '#eda583' }],
  [/liver/, 'prot', 60, { a: '#5d352d', b: '#8a5548' }],
  [/turkey|chicken/, 'prot', 80, { a: '#b98a55', b: '#ecd6b4' }],
  [/mince/, 'prot', 90, { a: '#8a5a45', b: '#6b4334' }],
  [/beef|steak|veal|lamb/, 'prot', 90, { a: '#6b4334', b: '#bf6f66' }],
  [/pork|ham\b|bacon|sausage|chorizo/, 'prot', 60, { a: '#c07d6c', b: '#e6b3a2' }],
  [/\bcod\b|\bfish\b|pollock|hake/, 'prot', 100, { a: '#cfc3ab', b: '#f4efe2' }],
  [/shrimp|prawn/, 'prot', 80, { a: '#e39a7c', b: '#f3c9b2' }],
  [/tofu/, 'prot', 90, { a: '#dccfae', b: '#f3ecd8' }],
  [/cottage|varšk/, 'prot', 100, { a: '#fdfbf4', b: '#e6e0d1' }],
  [/skyr|yogh?urt|\byog\b|quark|kefir/, 'prot', 150, { a: '#fdfbf4', b: '#e6e0d1' }],
  [/parmesan|hard cheese|gouda|cheddar|feta|mozzarella|cheese/, 'extra', 15, { a: '#efdca2', b: '#dcc27a' }],
  [/cucumber|courgette|zucchini|pickle/, 'veg', 80, { K: '#4d6b42', l: '#d8e4b8', s: '#a9c088' }],
  [/tomato/, 'veg', 80, { a: '#c4503f', b: '#dc7f63', o: '#e8b27e' }],
  [/broccoli/, 'veg', 80, { a: '#58794c', b: '#7c9c63', s: '#b9c98e' }],
  [/cauliflower/, 'veg', 80, { a: '#e9e0c8', b: '#fbf6e8', s: '#c9d3a0' }],
  [/green bean|asparagus|spring onion/, 'veg', 80, { a: '#67894f', b: '#86a567' }],
  [/pepper(?!corn)|paprika/, 'veg', 80, { a: '#c4503f', b: '#d98a4a' }],
  [/\bpeas\b|edamame|soy bean/, 'veg', 80, { a: '#86a95b', b: '#b4cd86' }],
  [/kimchi/, 'extra', 40, { a: '#d0623f', b: '#e9b07c' }],
  [/spinach|lettuce|rocket|salad|kale|cabbage|dill|herb|basil|parsley/, 'veg', 50, { a: '#5f8250', b: '#88a86c' }],
  [/carrot/, 'veg', 70, { K: '#8a4f22', l: '#e08a3f', s: '#c9702b' }],
  [/beetroot/, 'veg', 70, { K: '#4a1f33', l: '#8f3a5c', s: '#a95578' }],
  [/mushroom/, 'veg', 70, { a: '#b79a7c', b: '#ead9c2' }],
  [/onion|garlic|ginger/, 'veg', 30, { K: '#8d6f86', l: '#efe4ea', s: '#cdb2c4' }],
  [/sweetcorn|\bcorn\b/, 'carb', 60, { a: '#e5bd4f', b: '#f3dc8e' }],
  [/sweet potato/, 'carb', 80, { a: '#cf7f3f', b: '#e8a868' }],
  [/potato/, 'carb', 80, { a: '#d9b45f', b: '#efd68e' }],
  [/buckwheat|lentil|quinoa|\boats?\b|granola|muesli|bulgur/, 'carb', 80, { a: '#a77d56', b: '#805a3c' }],
  [/\brice\b(?! cake)/, 'carb', 60, { a: '#fbf8ef', b: '#ddd4c0' }],
  [/chickpea|\bbeans?\b|hummus/, 'carb', 80, { a: '#d6b77d', b: '#ecd7a8' }],
  [/pasta|noodle|spaghetti/, 'carb', 80, { a: '#e6c77c', b: '#f3e0ab' }],
  [/bread|toast|cracker|rice cake|bagel|\bbun\b|wrap|tortilla/, 'carb', 35, { a: '#a87442', b: '#dfb984' }],
  [/avocado/, 'extra', 40, { K: '#48593a', a: '#a9bf6d', b: '#dbe0a0' }],
  [/raspberr|strawberr|berr|cherr/, 'extra', 60, { a: '#a8425a', b: '#d27a8c' }],
  [/banana/, 'carb', 100, { K: '#a5813a', l: '#f6e7b2', s: '#dcc27a' }],
  [/\bnuts?\b|nut mix|walnut|almond|seeds?\b|chia|sesame|olive/, 'extra', 15, { a: '#8c6239', b: '#c09a68' }],
];
const LOOK_BY_GROUP = { prot: [{ a: '#a9805c', b: '#d8b997' }, 80], veg: [{ a: '#6d8a58', b: '#a0b884' }, 80], carb: [{ a: '#d8bd8c', b: '#b89562' }, 70], extra: [{ a: '#b89a76', b: '#dcc7a6' }, 20] };
const looksCache = {};
// how a food looks on the plate: { grp, g (first weight), col }
function foodLook(f) {
  const n = fold(`${sn(f)} ${f.name}`), c = looksCache[n]; if (c) return c;
  const own = String(sn(f)).toLowerCase(), hit = FOOD_LOOKS.find(([re]) => re.test(own)) || FOOD_LOOKS.find(([re]) => re.test(String(f.name).toLowerCase()));
  if (hit) return looksCache[n] = { grp: hit[1], g: hit[2], col: hit[3] };
  const grp = f.p >= 12 && f.p * 4 >= f.kcal * .25 ? 'prot' : f.kcal <= 60 ? 'veg' : f.c >= 15 && f.f < 15 ? 'carb' : 'extra', [col, g] = LOOK_BY_GROUP[grp];
  return looksCache[n] = { grp, g, col };
}

// ---------- drawing, to scale ----------
// The plate is 24 cm across and every piece has its real size in cm, so what you see is about what lies on the table.
// It is divided like a portion plate: vegetables on the left half, protein top right, carbs bottom right, extras in a free part, or in the middle.
const PLATE_CM = 24, PLATE_PX = 88, CM = PLATE_PX / PLATE_CM, WELL = 9.6 * CM;
// [name pattern, shape, length cm, width cm, g per piece, how much they overlap (0-1)]. Heaps: cm² per g instead of g per piece
const FOOD_SHAPES = [
  [/\beggs?\b|kiauš/, 'egg', 5.4, 4.2, 25, 0], [/tuna|sardine|mackerel/, 'flake', 2.6, 1.7, 7, .3], [/salmon|trout|\bcod\b|\bfish\b|pollock|hake/, 'fillet', 8.5, 4.4, 100, 0],
  [/mince/, 'heap', .55], [/shrimp|prawn/, 'flake', 3, 1.5, 9, .15], [/tofu/, 'cube', 2.6, 2.6, 17, .05], [/ham\b|bacon|sliced/, 'cube', 5, 4, 18, .5],
  [/liver|turkey|chicken|beef|steak|veal|lamb|pork|sausage|chorizo/, 'cut', 6, 1.7, 15, .12],
  [/cottage|varšk|skyr|yogh?urt|\byog\b|quark/, 'cream', .42], [/parmesan|hard cheese|gouda|cheddar|feta|mozzarella|cheese/, 'shave', 1.7, .8, 1.8, .1],
  [/cucumber|courgette|zucchini|pickle/, 'disc', 3.7, 3.7, 9, .42], [/tomato/, 'disc', 2.6, 2.6, 8, .08], [/broccoli|cauliflower/, 'floret', 3.8, 3.8, 14, .15],
  [/green bean|asparagus|spring onion/, 'stick', 7.5, .9, 7, 0], [/pepper(?!corn)|paprika/, 'stick', 6, 1.4, 9, 0], [/\bpeas\b|edamame|sweetcorn|\bcorn\b|chickpea|\bbeans?\b/, 'peas', .62],
  [/kimchi/, 'leaf', 3, 2, 6, .35], [/spinach|lettuce|rocket|salad|kale|cabbage|dill|herb|basil|parsley/, 'leaf', 4.2, 2.8, 5, .4], [/carrot|beetroot/, 'disc', 2.8, 2.8, 7, .3], [/mushroom/, 'floret', 3, 2.6, 10, .1],
  [/potato/, 'cube', 3, 2.7, 18, .08], [/rice(?! cake)|buckwheat|lentil|quinoa|\boats?\b|granola|bulgur|hummus/, 'heap', .62], [/pasta|noodle|spaghetti/, 'stick', 4, .9, 4, .5], [/bread|toast|cracker|bagel|\bbun\b|rice cake/, 'bread', 8.5, 7, 35, .3],
  [/avocado/, 'cut', 6, 1.5, 10, .2], [/berr|cherr/, 'disc', 1.8, 1.8, 5, .05], [/banana/, 'disc', 3, 3, 8, .2],
];
const SHAPE_BY_GROUP = { prot: ['cut', 6, 1.7, 15, .12], veg: ['leaf', 3.6, 2.4, 6, .35], carb: ['heap', .62], extra: ['shave', 1.4, .9, 2, .1], drink: ['cream', .3] };
const foodShape = f => { const n = `${sn(f)} ${f.name}`.toLowerCase(), h = FOOD_SHAPES.find(([re]) => re.test(n)); return h ? h.slice(1) : SHAPE_BY_GROUP[foodLook(f).grp]; };
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

function drawPlate(cv, items, empty) {
  const big = cv.classList.contains('big'), W = big ? 116 : 92, H = 92; cv.width = W; cv.height = H; const x = cv.getContext('2d'); if (!x) return;
  const ox = W / 2, oy = H / 2, dot = (a, b, c, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(a, b, w, h); }, ink = '#5a5148';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, noise = (a, b) => { const n = Math.sin(a * 12.99 + b * 78.23) * 43758.5; return n - Math.floor(n); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i + .5 - ox, v = j + .5 - oy, d = Math.hypot(u, v), R = PLATE_PX / 2; if (d > R) continue;
    dot(i, j, d > R - 1 ? ink : d > R - 2.2 ? '#fffdf8' : d > WELL + 1 ? '#f1ebdf' : d > WELL ? '#d6ccbb' : v < -WELL * .55 && d > WELL - 2.5 ? '#e9e1d3' : '#faf6ee'); }
  // the portion lines: half vegetables, a quarter protein, a quarter carbs
  if (!empty) { for (let k = -WELL + 1; k < WELL - 1; k++) dot(ox, Math.round(oy + k), '#ddd3c3'); for (let k = 1; k < WELL - 1; k++) dot(Math.round(ox + k), oy, '#ddd3c3'); }
  if (big) { const s = '#b8afa2', l = '#d9d3c8'; // fork and knife, 20 cm
    dot(1, 20, ink, 7, 14); dot(3, 33, ink, 3, 42); dot(4, 32, s, 1, 42); for (const k of [2, 4, 6]) dot(k, 21, s, 1, 12); dot(2, 29, s, 5, 4);
    dot(W - 7, 18, ink, 5, 30); dot(W - 6, 19, l, 3, 28); dot(W - 6, 46, ink, 4, 29); dot(W - 5, 47, s, 2, 27); }
  if (empty) { for (const [a, b] of [[-9, 7], [-3, 12], [8, -6], [12, 5], [-14, -8], [3, 3]]) dot(Math.round(ox + a), Math.round(oy + b), '#cbbca4', 2, 1); return; }
  const put = (cx, cy, rot, L, Wd, kind, col) => { // one piece: a shape with its own darker edge and a light top-left
    const a = L / 2, b = Wd / 2, co = Math.cos(rot), si = Math.sin(rot), r = Math.ceil(Math.hypot(a, b)) + 1, A = col.a || col.l || col.w, B = col.b || col.s || A, K = mixHex(A, '#33261e', kind === 'stick' ? .3 : .5);
    const sd = (u, v) => kind === 'floret' ? Math.min(Math.hypot(u, v + b * .25) - a * .62, Math.hypot(u - a * .48, v) - a * .45, Math.hypot(u + a * .48, v) - a * .45, Math.max(Math.abs(u) - a * .22, Math.abs(v - b * .5) - b * .5))
      : kind === 'cut' || kind === 'cube' || kind === 'bread' || kind === 'fillet' || kind === 'stick' ? (() => { const c = Math.min(b, kind === 'cube' ? 2 : kind === 'bread' ? 6 : b * .9), p = Math.abs(u) - a + c, q = Math.abs(v) - b + c; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - c; })()
      : kind === 'leaf' ? Math.abs(v) - b * (1 - (u / a) ** 2) * (1 + .15 * Math.sin(u * 1.3)) + (Math.abs(u) > a ? 9 : 0) : (Math.hypot(u / a, v / b) - 1) * Math.min(a, b);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(cx) + i, Y = Math.round(cy) + j; if (Math.hypot(X - ox, Y - oy) > WELL + 1.5) continue;
      const up = kind === 'floret', u = up ? i : i * co + j * si, v = up ? j : -i * si + j * co, d = sd(u, v); if (d > 0) continue;
      let c = d > -1 ? K : i + j < -r * .35 ? mixHex(A, '#ffffff', .22) : A;
      if (d <= -1) {
        if (kind === 'egg') { const e = Math.hypot(u - a * .12, v); c = e < b * .56 ? (e < b * .25 && i + j < 0 ? '#f3c869' : '#e6a93a') : e < b * .66 ? '#efd9a0' : '#fdfaf2'; }
        else if (kind === 'disc') { const e = Math.hypot(u, v) / a; if (col.l) c = e > .74 ? mixHex(col.s, col.K, .3) : e < .5 && (Math.round(u) * 3 + Math.round(v) * 5) % 4 === 0 ? col.s : col.l; else if (col.o) c = e > .72 ? A : (Math.abs(u) < .8 || Math.abs(v) < .8) ? B : (Math.round(u + v)) % 3 === 0 ? col.o : B; }
        else if (kind === 'cut') c = d > -2 ? A : (Math.round(u) + (Math.round(v) > 0 ? 1 : 0)) % 5 === 0 ? mixHex(B, A, .35) : B;
        else if (kind === 'fillet') c = Math.abs((u + Math.abs(v) * .7) % 5) < 1 ? B : i + j < -r * .4 ? mixHex(A, B, .5) : A;
        else if (kind === 'floret') c = v > b * .35 && Math.abs(u) < a * .3 ? col.s || B : noise(X, Y) > .62 ? B : noise(X, Y) < .2 ? mixHex(A, K, .4) : A;
        else if (kind === 'leaf') c = Math.abs(v) < .6 ? B : c; else if (kind === 'stick') c = v < 0 ? B : A; else if (kind === 'bread') c = d > -2.4 ? A : noise(X, Y) > .85 ? mixHex(B, A, .4) : B; else if (kind === 'cube') c = j < 0 ? B : A; else c = noise(X, Y) > .6 ? B : c; }
      dot(X, Y, c); } };
  // each food gets a slice of its part of the plate, as wide as it is large
  const list = items.filter(i => i.f && i.g > 0).map(({ f, g }) => { const s = foodShape(f), heap = s.length === 2; return { f, g, s, heap, L: foodLook(f), px: (heap ? g * s[1] : Math.max(1, Math.round(g / s[3])) * s[1] * s[2] * (1 - s[4])) * CM * CM }; });
  const P = { veg: [Math.PI / 2, Math.PI * 1.5], prot: [-Math.PI / 2, 0], carb: [0, Math.PI / 2] };
  for (const [grp, [a0, a1]] of Object.entries(P)) { const l = list.filter(i => i.L.grp === grp), t = l.reduce((a, i) => a + Math.sqrt(i.px), 0); let a = a0; for (const i of l) { const w = (a1 - a0) * Math.sqrt(i.px) / t; i.span = [a, a + w]; a += w; } }
  const ex = list.filter(i => !P[i.L.grp]), free = ['carb', 'prot', 'veg'].find(k => !list.some(i => i.L.grp === k));
  ex.forEach((i, n) => { if (free) { const [a0, a1] = P[free], w = (a1 - a0) / ex.length; i.span = [a0 + n * w, a0 + (n + 1) * w]; return; } const a = Math.PI * (.75 + n * .9); i.mid = ex.length > 1 ? [Math.cos(a) * WELL * .3, Math.sin(a) * WELL * .3] : [0, 0]; });
  for (const i of [...list.filter(y => !ex.includes(y)), ...ex]) {
    const { L, s, heap, g } = i, col = L.col; let c = i.mid, th = 0;
    if (!c) { th = (i.span[0] + i.span[1]) / 2; const h = (i.span[1] - i.span[0]) / 2, r = WELL * (h > 1.2 ? .47 : h > .5 ? .56 : .6); c = [Math.cos(th) * r, Math.sin(th) * r]; }
    // the ground this food covers, growing out from its middle: heaps are drawn from it, pieces are laid on it
    const cells = [], inside = (u, v) => { if (Math.hypot(u, v) > WELL - 2) return false; if (!i.span) return true; let a = Math.atan2(v, u); while (a < i.span[0]) a += 2 * Math.PI; return a <= i.span[1]; };
    for (let v = -WELL | 0; v <= WELL; v++) for (let u = -WELL | 0; u <= WELL; u++) if (Math.hypot(u, v) < WELL - 1) cells.push([u, v, Math.hypot(u - c[0], v - c[1]) + (inside(u, v) ? 0 : 14) + (heap ? noise(u >> 1, v >> 1) * 1.6 : 0)]);
    cells.sort((p, q) => p[2] - q[2]); const on = cells.slice(0, Math.round(i.px));
    if (heap) {
      const set = new Set(on.map(([u, v]) => u + ',' + v)), A = col.a || '#c9b08a', B = col.b || A, K = mixHex(A, '#33261e', .45), has = (u, v) => set.has(u + ',' + v);
      for (const [u, v] of on) { const X = Math.round(ox + u), Y = Math.round(oy + v), n = noise(u, v); let q = s[0] === 'cream' ? (Math.sin(u * .5 + v * .8) > .75 ? B : A) : n > .68 ? B : n < .16 ? mixHex(A, K, .35) : A;
        if (s[0] === 'peas') { const m = ((u % 3) + 3) % 3, k = ((v + ((Math.floor(u / 3) % 2) ? 1 : 0)) % 3 + 3) % 3; q = m === 0 && k === 0 ? B : m === 2 || k === 2 ? mixHex(A, K, m === 2 && k === 2 ? .8 : .35) : A; }
        if (!has(u, v + 1) || !has(u - 1, v) || !has(u + 1, v) || !has(u, v - 1)) q = K; dot(X, Y, q); }
      continue; }
    const n = Math.max(1, Math.round(g / s[3])), len = s[1] * CM, wid = s[2] * CM, long = len / wid > 2.2, pos = [];
    if (long) { // slices and sticks lie side by side
      const step = Math.max(1.6, wid * (1 - s[4])), per = Math.max(1, Math.min(n, Math.floor(Math.sqrt(i.px) * 1.5 / step))), rows = Math.ceil(n / per), rot = L.grp === 'veg' ? .35 : -.5;
      for (let k = 0; k < n; k++) { const q = Math.floor(k / per), inRow = Math.min(per, n - q * per), a = (k % per - (inRow - 1) / 2) * step, b = (q - (rows - 1) / 2) * len * .5; pos.push([c[0] + b * Math.cos(rot) - a * Math.sin(rot), c[1] + b * Math.sin(rot) + a * Math.cos(rot), rot + (rnd() - .5) * (s[0] === 'stick' ? .34 : .16)]); }
    } else { // the rest is scattered over its ground, as far apart as it can be
      const gap = Math.sqrt(len * wid) * (1 - s[4]) * 1.06; let need = gap;
      while (pos.length < n && need > 1) { pos.length = 0; for (const [u, v] of cells) { if (pos.length >= n) break; if (Math.hypot(u, v) > WELL - Math.min(len, wid) * .42) continue; if (pos.every(p => Math.hypot(p[0] - u, p[1] - v) >= need)) pos.push([u, v, s[0] === 'fillet' ? -.45 : s[0] === 'cube' || s[0] === 'bread' ? (rnd() - .5) * .7 : rnd() * Math.PI]); } need *= .92; } }
    for (const [u, v, rot] of pos.sort((p, q) => long ? 0 : p[1] - q[1])) put(ox + u, oy + v, rot, len, wid, s[0], col);
  }
}
const plateCanvas = (items, cls = '', empty) => `<canvas class="plate ${cls}" width="92" height="92" data-plate="${items.map(i => `${i.foodId}:${r1(i.g)}`).join(',')}" ${empty ? 'data-empty' : ''} aria-hidden="true"></canvas>`;
const drawPlates = v => $$('canvas[data-plate]', v).forEach(c => drawPlate(c, c.dataset.plate.split(',').filter(Boolean).map(x => { const [id, g] = x.split(':'); return { f: foodById(id), g: +g }; }), 'empty' in c.dataset));
