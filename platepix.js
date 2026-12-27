/* Organiser: draws a plate in pixels. Each food has a small sprite; how many pieces you see follows its weight.
   <canvas class="plate" data-plate="foodId:grams,foodId:grams"> is filled in by drawPlates() after a page or window
   opens; data-empty shows the plate after you've eaten. FOOD_LOOKS also says which group a food belongs to and a
   sensible first weight. The colours are pixel art, so they live here and not in the stylesheet.
   Loaded before app.js; only functions and constants here. */
'use strict';

const PX = {
  slab: '.KKKKKK.|KaaaaaaK|KabbbbaK|KbbbbbbK|KabbbbaK|KaaaaaaK|.KKKKKK.',
  grain: '..KKKKK..|.KababbK.|KabbabaaK|KbabbabbK|.KabbabK.|..KKKKK..',
  leaf: '..KKKK...|.KaabaKK.|KaabaaabK|KabaabaaK|.KKaaaKK.|...KKK...',
  flake: '.KKKKK..|KabaabK.|KaabaabK|.KbaaaK.|..KKKK..',
  egg: '..KKKK..|.KwwwwK.|KwwyywwK|KwyyyywK|KwyyyywK|KwwyywwK|.KwwwwK.|..KKKK..',
  slice: '..KKK..|.KlllK.|KlslslK|KllsllK|KlslslK|.KlllK.|..KKK..',
  round: '..KKKK..|.KaaaaK.|KaobboaK|KabooboK|.KaaaaK.|..KKKK..',
  floret: '..KKKK...|.KabbaKK.|KabaabaaK|KaabaabaK|.KKaaaKK.|...KssK..|...KssK..|....KK...',
  pod: '.KKKKKKKKK.|KabaaaabaaK|.KKKKKKKKK.',
  strip: 'KKK......|KabKKK...|.KaabbKK.|..KKaaabK|....KKKK.',
  dot: '.KKK.|KabaK|KaaaK|KaaaK|.KKK.',
  chunk: '..KKKK..|.KababbK|KabbbabK|KabbabaK|.KaaaaK.|..KKKK..',
  half: '..KKKKKK..|KKaaaaaaKK|KabbbbbbaK|.KKbbbbKK.|...KKKK...',
  bit: '.KKKK|KabaK|KKKK.',
  spoon: '..KKKKKK..|.KaaaabbK.|KaabbaaaaK|KaaaabbaaK|.KaaaaaaK.|..KKKKKK..',
  toast: 'KKKKKKKKK|KaaaaaaaK|KabbbbbaK|KabbbbbaK|KabbbbbaK|KaaaaaaaK|KKKKKKKKK',
};
const PLATE_GROUPS = [['prot', 'Protein'], ['veg', 'Vegetables'], ['carb', 'Carbs'], ['extra', 'Extras']];
// [name pattern, group, first weight in g, sprite, colours, g per piece]. The first match wins.
const FOOD_LOOKS = [
  [/^milk|\bmilk$|juice|\bcola\b|\bgira\b|drink|\bwater$|coffee|espresso|\btea\b|\bwine\b|\bbeer\b/, 'drink', 200, 'spoon', { a: '#efe6d6', b: '#d9c9b0' }, 60], // not offered for a plate
  [/peanut butter|\boil\b|\bmayo|mustard|sauce|gochujang|honey|butter\b|pesto|paste|vinegar|syrup|\bjam\b/, 'extra', 10, 'bit', { a: '#c89a5b', b: '#e2c08a' }, 6],
  [/\beggs?\b|kiauš/, 'prot', 50, 'egg', { w: '#fbf8ef', y: '#e3a93c' }, 50],
  [/tuna|sardine|mackerel/, 'prot', 80, 'flake', { a: '#d3a493', b: '#b98371' }, 8],
  [/salmon|trout/, 'prot', 90, 'slab', { a: '#c9764f', b: '#eda583' }, 10],
  [/liver/, 'prot', 60, 'slab', { a: '#5d352d', b: '#8a5548' }, 10],
  [/turkey|chicken/, 'prot', 80, 'slab', { a: '#b98a55', b: '#ecd6b4' }, 10],
  [/mince/, 'prot', 90, 'grain', { a: '#8a5a45', b: '#6b4334' }, 7],
  [/beef|steak|veal|lamb/, 'prot', 90, 'slab', { a: '#6b4334', b: '#bf6f66' }, 10],
  [/pork|ham\b|bacon|sausage|chorizo/, 'prot', 60, 'slab', { a: '#c07d6c', b: '#e6b3a2' }, 10],
  [/\bcod\b|\bfish\b|pollock|hake/, 'prot', 100, 'slab', { a: '#cfc3ab', b: '#f4efe2' }, 10],
  [/shrimp|prawn/, 'prot', 80, 'bit', { a: '#e39a7c', b: '#f3c9b2' }, 5],
  [/tofu/, 'prot', 90, 'toast', { a: '#dccfae', b: '#f3ecd8' }, 22],
  [/cottage|varšk/, 'prot', 100, 'grain', { a: '#fdfbf4', b: '#e6e0d1' }, 9],
  [/skyr|yogh?urt|\byog\b|quark|kefir/, 'prot', 150, 'spoon', { a: '#fdfbf4', b: '#e6e0d1' }, 40],
  [/parmesan|hard cheese|gouda|cheddar|feta|mozzarella|cheese/, 'extra', 15, 'bit', { a: '#efdca2', b: '#dcc27a' }, 2],
  [/cucumber|courgette|zucchini|pickle/, 'veg', 80, 'slice', { K: '#4d6b42', l: '#d8e4b8', s: '#a9c088' }, 7],
  [/tomato/, 'veg', 80, 'round', { a: '#c4503f', b: '#dc7f63', o: '#e8b27e' }, 8],
  [/broccoli/, 'veg', 80, 'floret', { a: '#58794c', b: '#7c9c63', s: '#b9c98e' }, 9],
  [/cauliflower/, 'veg', 80, 'floret', { a: '#e9e0c8', b: '#fbf6e8', s: '#c9d3a0' }, 9],
  [/green bean|asparagus|spring onion/, 'veg', 80, 'pod', { a: '#67894f', b: '#86a567' }, 5],
  [/pepper(?!corn)|paprika/, 'veg', 80, 'strip', { a: '#c4503f', b: '#d98a4a' }, 7],
  [/\bpeas\b|edamame|soy bean/, 'veg', 80, 'dot', { a: '#86a95b', b: '#b4cd86' }, 4.3],
  [/kimchi/, 'extra', 40, 'leaf', { a: '#d0623f', b: '#e9b07c' }, 7],
  [/spinach|lettuce|rocket|salad|kale|cabbage|dill|herb|basil|parsley/, 'veg', 50, 'leaf', { a: '#5f8250', b: '#88a86c' }, 7],
  [/carrot/, 'veg', 70, 'slice', { K: '#8a4f22', l: '#e08a3f', s: '#c9702b' }, 7],
  [/beetroot/, 'veg', 70, 'slice', { K: '#4a1f33', l: '#8f3a5c', s: '#a95578' }, 8],
  [/mushroom/, 'veg', 70, 'half', { a: '#b79a7c', b: '#ead9c2' }, 10],
  [/onion|garlic|ginger/, 'veg', 30, 'slice', { K: '#8d6f86', l: '#efe4ea', s: '#cdb2c4' }, 8],
  [/sweetcorn|\bcorn\b/, 'carb', 60, 'dot', { a: '#e5bd4f', b: '#f3dc8e' }, 4.3],
  [/sweet potato/, 'carb', 80, 'chunk', { a: '#cf7f3f', b: '#e8a868' }, 10],
  [/potato/, 'carb', 80, 'chunk', { a: '#d9b45f', b: '#efd68e' }, 10],
  [/buckwheat|lentil|quinoa|\boats?\b|granola|muesli|bulgur/, 'carb', 80, 'grain', { a: '#a77d56', b: '#805a3c' }, 8],
  [/\brice\b(?! cake)/, 'carb', 60, 'grain', { a: '#fbf8ef', b: '#ddd4c0' }, 7],
  [/chickpea|\bbeans?\b|hummus/, 'carb', 80, 'dot', { a: '#d6b77d', b: '#ecd7a8' }, 4.3],
  [/pasta|noodle|spaghetti/, 'carb', 80, 'strip', { a: '#e6c77c', b: '#f3e0ab' }, 6],
  [/bread|toast|cracker|rice cake|bagel|\bbun\b|wrap|tortilla/, 'carb', 35, 'toast', { a: '#a87442', b: '#dfb984' }, 35],
  [/avocado/, 'extra', 40, 'half', { K: '#48593a', a: '#a9bf6d', b: '#dbe0a0' }, 10],
  [/raspberr|strawberr|berr|cherr/, 'extra', 60, 'dot', { a: '#a8425a', b: '#d27a8c' }, 5],
  [/banana/, 'carb', 100, 'slice', { K: '#a5813a', l: '#f6e7b2', s: '#dcc27a' }, 10],
  [/\bnuts?\b|nut mix|walnut|almond|seeds?\b|chia|sesame|olive/, 'extra', 15, 'bit', { a: '#8c6239', b: '#c09a68' }, 2.5],
];
const LOOK_BY_GROUP = { prot: ['slab', { a: '#a9805c', b: '#d8b997' }, 10, 80], veg: ['leaf', { a: '#6d8a58', b: '#a0b884' }, 8, 80], carb: ['grain', { a: '#d8bd8c', b: '#b89562' }, 8, 70], extra: ['bit', { a: '#b89a76', b: '#dcc7a6' }, 4, 20] };
const looksCache = {};
// how a food looks on the plate: { grp, g (first weight), sp (rows), col, per }
function foodLook(f) {
  const n = fold(`${sn(f)} ${f.name}`), c = looksCache[n]; if (c) return c;
  const own = String(sn(f)).toLowerCase(), hit = FOOD_LOOKS.find(([re]) => re.test(own)) || FOOD_LOOKS.find(([re]) => re.test(String(f.name).toLowerCase()));
  if (hit) return looksCache[n] = { grp: hit[1], g: hit[2], sp: PX[hit[3]].split('|'), col: hit[4], per: hit[5] };
  const grp = f.p >= 12 && f.p * 4 >= f.kcal * .25 ? 'prot' : f.kcal <= 60 ? 'veg' : f.c >= 15 && f.f < 15 ? 'carb' : 'extra', [k, col, per, g] = LOOK_BY_GROUP[grp];
  return looksCache[n] = { grp, g, sp: PX[k].split('|'), col, per };
}

function drawPlate(cv, items, empty) {
  cv.width = 96; cv.height = 84; const x = cv.getContext('2d'); if (!x) return;
  const px = (a, b, c, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), w, h); }, ink = '#4a433b';
  for (let j = 0; j < 84; j++) for (let i = 8; i < 88; i++) { const d = Math.hypot(i - 47.5, j - 41.5); if (d < 40) px(i, j, d > 38.6 ? ink : d > 37 ? '#fbfaf6' : d > 31 ? '#ece6da' : d > 29.8 ? '#cfc5b4' : '#f7f3ea'); }
  if (empty) { for (const [a, b] of [[39, 48], [44, 52], [55, 36], [58, 45], [36, 35]]) px(a, b, '#c4b69f', 2, 1); }
  // fork and knife: beside a full plate, laid across an empty one's edge
  px(2, 22, ink, 4, 44); px(3, 23, '#b8afa2', 2, 42); px(1, 14, ink, 6, 10); px(2, 14, '#b8afa2', 4, 9); px(3, 14, ink, 1, 5); px(5, 14, ink, 1, 5);
  px(90, 22, ink, 4, 44); px(91, 23, '#b8afa2', 2, 42); px(90, 12, ink, 4, 22); px(91, 13, '#d9d3c8', 2, 20);
  if (empty) return;
  const list = items.filter(i => i.f && i.g > 0), total = list.reduce((a, i) => a + Math.sqrt(i.g), 0); let ang = -Math.PI * .8;
  for (const { f, g } of list) {
    const L = foodLook(f), share = Math.sqrt(g) / total, mid = ang + share * Math.PI, r = list.length > 1 ? 17 : 0, cx = 48 + Math.cos(mid) * r, cy = 42 + Math.sin(mid) * r, w = L.sp[0].length, h = L.sp.length;
    ang += share * 2 * Math.PI;
    const n = Math.min(34, Math.max(1, Math.round(g / L.per))), pts = [];
    for (let i = 0; i < n; i++) { const q = i * 2.4, d = Math.sqrt(i) * (w + h) * .235; let a = cx + Math.cos(q) * d, b = cy + Math.sin(q) * d; const e = Math.hypot(a - 48, b - 42); if (e > 25) { a = 48 + (a - 48) * 25 / e; b = 42 + (b - 42) * 25 / e; } pts.push([a, b]); }
    for (const [a, b] of pts.sort((p, q) => p[1] - q[1])) L.sp.forEach((row, j) => { for (let c = 0; c < row.length; c++) if (row[c] !== '.') px(Math.round(a - w / 2) + c, Math.round(b - h / 2) + j, L.col[row[c]] || '#3a322b'); });
  }
}
const plateCanvas = (items, cls = '', empty) => `<canvas class="plate ${cls}" width="96" height="84" data-plate="${items.map(i => `${i.foodId}:${r1(i.g)}`).join(',')}" ${empty ? 'data-empty' : ''} aria-hidden="true"></canvas>`;
const drawPlates = v => $$('canvas[data-plate]', v).forEach(c => drawPlate(c, c.dataset.plate.split(',').filter(Boolean).map(x => { const [id, g] = x.split(':'); return { f: foodById(id), g: +g }; }), 'empty' in c.dataset));
