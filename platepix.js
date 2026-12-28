/* Organiser: draws food in pixels. Every food has its real size in cm and as many pieces as its weight makes.
   <canvas class="plate" data-plate="foodId:grams,..." data-dish="bowl"> is a dish seen from above, filled in by drawPlates()
   after a page or window opens; data-empty shows it after you've eaten. <canvas class="ico" data-food="foodId"> is one food.
   Dishes: a side plate (20 cm), bowl, toast, yoghurt bowl and lunch box. Bases (rice, yoghurt, bread) lie underneath, vegetables
   and fruit beside each other, protein in front and on top, small things sprinkled over.
   FOOD_LOOKS also says which group a food belongs to and a sensible first weight. The colours are pixel art, so they
   live here and not in the stylesheet. Loaded before app.js; only functions and constants here. */
'use strict';

const PLATE_GROUPS = [['prot', 'Protein'], ['veg', 'Veg and fruit'], ['carb', 'Carbs'], ['extra', 'Extras']];
// [name pattern, group, first weight in g, colours]. The first match wins.
const FOOD_LOOKS = [
  [/^milk|\bmilk$|juice|\bcola\b|\bgira\b|drink|\bwater$|coffee|espresso|\btea\b|\bwine\b|\bbeer\b/, 'drink', 200, { a: '#efe6d6', b: '#d9c9b0' }], // not offered for a plate
  [/shake|protein powder/, 'extra', 25, { a: '#e8dcc4', b: '#cdbb99' }],
  [/chocolate/, 'extra', 10, { a: '#4a3027', b: '#6b4a3c' }],
  [/soy sauce/, 'extra', 10, { a: '#4a2f22', b: '#7a5540' }],
  [/gochujang|chil+i sauce|ketchup/, 'extra', 10, { a: '#a8372a', b: '#d06a50' }],
  [/\boil\b/, 'extra', 5, { a: '#d3b64a', b: '#efdc92' }],
  [/pesto/, 'extra', 15, { a: '#5f7f3a', b: '#8aa65a' }],
  [/spring onion|chives?\b/, 'extra', 5, { a: '#86a86c', b: '#d5e0b5' }],
  [/garlic|ginger/, 'extra', 5, { a: '#efe6d0', b: '#cdb98e' }], // flavour, a few grams
  [/dill|\bherbs?\b|basil|parsley|coriander|\bmint\b|thyme|rosemary/, 'extra', 5, { a: '#5f8250', b: '#88a86c' }],
  [/pickle(?!.*beet)|gherkin/, 'extra', 40, { K: '#66702f', l: '#c3cb8a', s: '#99a457' }],
  [/tinned tomato|canned.*tomato|passata/, 'veg', 120, { a: '#b8452f', b: '#d46a4a' }],
  [/peanut butter|\bmayo|mustard|sauce|gochujang|honey|butter\b|paste|vinegar|syrup|\bjam\b/, 'extra', 10, { a: '#c89a5b', b: '#e2c08a' }],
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
  [/halloumi/, 'prot', 50, { a: '#dba95c', b: '#f3e3bd' }],
  [/feta/, 'extra', 25, { a: '#f7f2e6', b: '#ddd3bf' }],
  [/parmesan|hard cheese|gouda|cheddar|mozzarella|cheese/, 'extra', 15, { a: '#efdca2', b: '#dcc27a' }],
  [/cucumber|courgette|zucchini/, 'veg', 80, { K: '#4d6b42', l: '#d8e4b8', s: '#a9c088' }],
  [/tomato/, 'veg', 80, { a: '#c4503f', b: '#dc7f63', o: '#e8b27e' }],
  [/broccoli/, 'veg', 80, { a: '#58794c', b: '#7c9c63', s: '#b9c98e' }],
  [/cauliflower/, 'veg', 80, { a: '#e9e0c8', b: '#fbf6e8', s: '#c9d3a0' }],
  [/kiwi/, 'veg', 80, { K: '#7a5a34', l: '#a3c257', s: '#40401f', c: '#eef0cf' }],
  [/mango/, 'veg', 80, { a: '#e0982f', b: '#f2be5a' }],
  [/peach|nectarine/, 'veg', 80, { a: '#c9563f', b: '#f0b45c' }],
  [/apple/, 'veg', 80, { a: '#b8423a', b: '#f3ead0' }],
  [/lemon|\blimes?\b/, 'extra', 10, { a: '#e2b92f', b: '#fdf8e0', o: '#f5d94f' }],
  [/blueberr/, 'veg', 60, { a: '#46517c', b: '#7d88b3' }],
  [/strawberr/, 'veg', 80, { a: '#c23f3c', b: '#ec9a8b' }],
  [/mixed.*berr|berr.*mix/, 'veg', 80, { a: '#a8425a', b: '#dd8b9b', a2: '#46517c', b2: '#7d88b3' }],
  [/green bean|asparagus/, 'veg', 80, { a: '#67894f', b: '#86a567' }],
  [/pepper(?!corn)|paprika/, 'veg', 80, { a: '#c4503f', b: '#d98a4a' }],
  [/\bpeas\b|edamame|soy bean/, 'veg', 80, { a: '#86a95b', b: '#b4cd86' }],
  [/kimchi/, 'extra', 40, { a: '#d0623f', b: '#e9b07c' }],
  [/spinach|lettuce|rocket|salad|kale|cabbage/, 'veg', 50, { a: '#5f8250', b: '#88a86c' }],
  [/carrot/, 'veg', 70, { K: '#8a4f22', l: '#e08a3f', s: '#c9702b' }],
  [/beet/, 'veg', 70, { K: '#4a1f33', l: '#8f3a5c', s: '#a95578' }],
  [/mushroom/, 'veg', 70, { a: '#b79a7c', b: '#ead9c2' }],
  [/onion/, 'veg', 30, { K: '#8d6f86', l: '#efe4ea', s: '#cdb2c4' }],
  [/sweetcorn|\bcorn\b/, 'carb', 60, { a: '#e5bd4f', b: '#f3dc8e' }],
  [/sweet potato/, 'carb', 80, { a: '#cf7f3f', b: '#e8a868' }],
  [/potato/, 'carb', 80, { a: '#d9b45f', b: '#efd68e' }],
  [/buckwheat|lentil|quinoa|\boats?\b|granola|muesli|bulgur/, 'carb', 80, { a: '#a77d56', b: '#805a3c' }],
  [/\brice\b(?! cake)/, 'carb', 60, { a: '#fbf8ef', b: '#ddd4c0' }],
  [/white bean|butter bean|cannellini/, 'carb', 60, { a: '#e8dcc0', b: '#faf4e2' }],
  [/hummus/, 'extra', 40, { a: '#d9bd86', b: '#efdcb0' }],
  [/chickpea|\bbeans?\b/, 'carb', 80, { a: '#d6b77d', b: '#ecd7a8' }],
  [/pasta|noodle|spaghetti/, 'carb', 80, { a: '#e6c77c', b: '#f3e0ab' }],
  [/wrap|tortilla/, 'carb', 60, { a: '#d3b27c', b: '#efdcb4' }],
  [/bread|toast|cracker|rice cake|bagel|\bbun\b/, 'carb', 35, { a: '#a87442', b: '#dfb984' }],
  [/avocado/, 'extra', 40, { K: '#48593a', a: '#a9bf6d', b: '#dbe0a0' }],
  [/raspberr|strawberr|berr|cherr/, 'veg', 60, { a: '#a8425a', b: '#d27a8c' }],
  [/banana/, 'veg', 100, { K: '#a5813a', l: '#f6e7b2', s: '#dcc27a', c: '#fdf6d8' }],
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
const CM = 4.4; // canvas pixels per cm
// [name pattern, shape, length cm, width cm, g per piece, how much they overlap (0-1)]. Heaps: [shape, cm² per g]
const FOOD_SHAPES = [
  [/shake|protein powder/, 'heap', .4], [/spring onion|chives?\b|dill|\bherbs?\b|basil|parsley|coriander|\bmint\b|thyme|rosemary/, 'crumb', 1, .75, .3, 0], [/chocolate/, 'cube', 2.6, 2.2, 5, .1], [/^butter$/, 'cube', 2, 1.6, 8, 0], [/tinned tomato|canned.*tomato|passata/, 'cream', .75], [/pesto|hummus|\boil\b|\bmayo|mustard|sauce|gochujang|honey|peanut butter|\bjam\b/, 'cream', .45],
  [/\beggs?\b|kiauš/, 'egg', 5.2, 4.1, 25, 0], [/tuna|sardine|mackerel/, 'flake', 2.7, 1.9, 8, .3], [/salmon|trout|\bcod\b|\bfish\b|pollock|hake/, 'fillet', 8, 4.2, 100, 0],
  [/mince/, 'heap', .5], [/shrimp|prawn/, 'curl', 3.4, 3.1, 11, .12], [/tofu/, 'cube', 2.6, 2.6, 17, .05], [/ham\b|bacon|sliced/, 'cube', 5, 4, 18, .5], [/halloumi/, 'grill', 5, 3, 25, .1],
  [/liver|turkey|chicken|beef|steak|veal|lamb|pork|sausage|chorizo/, 'cut', 6, 1.8, 15, .16],
  [/cottage|varšk|skyr|yogh?urt|\byog\b|quark|kefir/, 'cream', .42], [/feta/, 'crumb', 1.6, 1.5, 3, 0], [/parmesan|hard cheese|gouda|cheddar|mozzarella|cheese/, 'crumb', 1.8, .8, 1.8, 0],
  [/cucumber|courgette|zucchini|pickle/, 'disc', 3.6, 3.6, 9, .42], [/tomato/, 'disc', 2.6, 2.6, 8, .12], [/broccoli|cauliflower/, 'floret', 3.8, 3.8, 13, .22],
  [/kiwi/, 'disc', 4, 4, 13, .35], [/lemon|\blimes?\b|orange|grapefruit/, 'citrus', 4.6, 4.6, 10, .3], [/mango/, 'cube', 2.2, 2, 8, .1], [/peach|nectarine|apple/, 'wedge', 5.6, 2.2, 14, .15], [/strawberr/, 'wedge', 3, 2.4, 8, .1], [/berr|cherr/, 'ball', 1.7, 1.7, 3.6, .1],
  [/green bean|asparagus|spring onion/, 'stick', 7.5, .9, 7, .05], [/pepper(?!corn)|paprika/, 'stick', 5.5, 1.3, 8, .1], [/\bpeas\b|sweetcorn|\bcorn\b/, 'ball', 1.25, 1.25, 2.4, .08], [/chickpea/, 'ball', 1.2, 1.2, 2, .1], [/edamame|\bbeans?\b/, 'bean', 1.7, 1.1, 2, .15],
  [/kimchi/, 'leaf', 3, 2, 6, .35], [/spinach|lettuce|rocket|salad|kale|cabbage/, 'leaf', 4.4, 3, 4, .4], [/carrot|beetroot/, 'disc', 2.8, 2.8, 7, .3], [/mushroom/, 'floret', 3, 2.6, 10, .15], [/onion/, 'disc', 3.4, 3.4, 8, .3],
  [/potato/, 'cube', 3, 2.7, 17, .15], [/\brice\b(?! cake)|buckwheat|lentil|quinoa|\boats?\b|bulgur/, 'heap', .62], [/granola|\bnuts?\b|nut mix|walnut|almond|seeds?\b/, 'crumb', 1.2, 1, 1.6, 0],
  [/pasta|noodle|spaghetti/, 'tube', 3.4, 1.15, 4, .4], [/wrap|tortilla/, 'roll', 8.5, 4.2, 30, 0], [/bread|toast|cracker|bagel|\bbun\b|rice cake/, 'bread', 9.5, 7.5, 35, 0],
  [/avocado/, 'cut', 6, 1.4, 8, .3], [/banana/, 'disc', 3, 3, 8, .3],
];
const SHAPE_BY_GROUP = { prot: ['cut', 6, 1.8, 15, .16], veg: ['leaf', 3.6, 2.4, 6, .35], carb: ['heap', .62], extra: ['crumb', 1.3, 1, 2, 0], drink: ['cream', .3] };
const foodShape = f => { const find = t => FOOD_SHAPES.find(([re]) => re.test(String(t).toLowerCase())), h = find(sn(f)) || find(f.name); return h ? h.slice(1) : SHAPE_BY_GROUP[foodLook(f).grp]; };
const mixHex = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const pxNoise = (a, b) => { const n = Math.sin(a * 12.99 + b * 78.23) * 43758.5; return n - Math.floor(n); };

// one piece of food. rim(X, Y) > 0 = outside the dish. It leaves a soft shadow, has a darker edge of its own colour and light top left
function drawPiece(x, cx, cy, rot, L, Wd, kind, col, rim) {
  const a = L / 2, b = Wd / 2, co = Math.cos(rot), si = Math.sin(rot), r = Math.ceil(Math.hypot(a, b)) + 1, A = col.a || col.l || col.w, B = col.b || col.s || A, K = mixHex(A, '#33261e', kind === 'stick' || kind === 'crumb' ? .32 : .48);
  const box = (u, v, c) => { const p = Math.abs(u) - a + c, q = Math.abs(v) - b + c; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - c; }, oval = (u, v) => (Math.hypot(u / a, v / b) - 1) * Math.min(a, b);
  const sd = (u, v) => kind === 'floret' ? Math.min(Math.hypot(u, v + b * .25) - a * .62, Math.hypot(u - a * .48, v) - a * .45, Math.hypot(u + a * .48, v) - a * .45, Math.max(Math.abs(u) - a * .22, Math.abs(v - b * .5) - b * .5))
    : { cut: b * .9, fillet: b * .6, stick: b, tube: b, cube: 2, bread: 8, roll: b * .55, grill: 2 }[kind] ? box(u, v, Math.min(b, { cut: b * .9, fillet: b * .6, stick: b, tube: b, cube: 2, bread: 8, roll: b * .55, grill: 2 }[kind]))
    : kind === 'leaf' ? Math.abs(v) - b * (1 - (u / a) ** 2) * (1 + .15 * Math.sin(u * 1.3)) + (Math.abs(u) > a ? 9 : 0)
    : kind === 'wedge' ? Math.max((Math.hypot(u / a, (v + b) / (2 * b)) - 1) * b * 1.4, -(v + b) - .3)
    : kind === 'curl' ? Math.max(Math.abs(Math.hypot(u, v) - a * .66) - a * .34, u > 0 && Math.abs(v) < a * .42 ? 2 : -9) : oval(u, v);
  const at = (i, j) => { const up = kind === 'floret'; return up ? [i, j] : [i * co + j * si, -i * si + j * co]; };
  x.fillStyle = 'rgba(70,50,35,.24)';
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(cx) + i, Y = Math.round(cy) + j; if (sd(...at(i, j)) <= 0 && rim(X + 1, Y + 1) <= 0) x.fillRect(X + 1, Y + 1, 1, 1); }
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const X = Math.round(cx) + i, Y = Math.round(cy) + j, [u, v] = at(i, j), d = sd(u, v); if (d > 0 || rim(X, Y) > 0) continue;
    const lit = i + j < -r * .35, n = pxNoise(X, Y); let c = d > -1 ? K : lit ? mixHex(A, '#ffffff', .22) : A;
    if (d <= -1) {
      if (kind === 'egg') { const e = Math.hypot(u - a * .1, v); c = e < b * .56 ? (e < b * .3 && i + j < 0 ? '#f5cf78' : '#e6a93a') : e < b * .66 ? '#efd9a0' : '#fdfaf2'; }
      else if (kind === 'disc') { const e = Math.hypot(u, v) / a; if (col.l) c = e > .76 ? mixHex(col.s, col.K, .35) : col.c && e < .28 ? col.c : e < .58 && (Math.round(u) * 3 + Math.round(v) * 5) % 4 === 0 ? col.s : col.l; else if (col.o) c = e > .72 ? A : Math.abs(u) < .8 || Math.abs(v) < .8 ? B : Math.round(u + v) % 3 === 0 ? col.o : B; }
      else if (kind === 'citrus') { const e = Math.hypot(u, v) / a, t = Math.atan2(v, u) / (Math.PI / 4), q = Math.abs(t - Math.round(t)) * e * a * Math.PI / 4; c = e > .8 ? A : e > .7 || e < .12 || q < .55 ? col.b : col.o || A; } // rind, pith, eight segments
      else if (kind === 'ball') c = i < 0 && j < 0 && Math.hypot(i + a * .35, j + b * .35) < 1.3 ? B : n > .75 ? mixHex(A, K, .3) : A;
      else if (kind === 'cut') c = d > -2 ? (lit ? mixHex(A, '#ffffff', .15) : A) : (Math.round(u) + (Math.round(v) > 0 ? 1 : 0)) % 5 === 0 ? mixHex(B, A, .35) : B;
      else if (kind === 'fillet') c = Math.abs((u + Math.abs(v) * .7) % 6) < 1 ? B : n > .9 ? mixHex(A, K, .35) : lit ? mixHex(A, B, .45) : A;
      else if (kind === 'grill') c = Math.abs(((u + 40) % 6) - 3) < 1 ? A : B;
      else if (kind === 'floret') c = v > b * .35 && Math.abs(u) < a * .3 ? col.s || B : n > .62 ? B : n < .2 ? mixHex(A, K, .4) : A;
      else if (kind === 'leaf') c = Math.abs(v) < .6 ? B : (Math.round(u) + Math.round(Math.abs(v))) % 5 === 0 ? mixHex(A, B, .5) : c;
      else if (kind === 'wedge') c = v < -b * .72 ? mixHex(B, K, .12) : d > -2.1 ? A : n > .88 ? mixHex(B, A, .3) : B;
      else if (kind === 'curl') c = Math.round(Math.atan2(v, u) * 4) % 3 === 0 ? A : B;
      else if (kind === 'tube') c = u > a - 1.6 ? K : v < 0 ? B : A;
      else if (kind === 'bean') c = lit ? B : A;
      else if (kind === 'stick') c = v < 0 ? B : A;
      else if (kind === 'bread') c = d > -2.4 ? A : n > .86 ? mixHex(B, A, .45) : B;
      else if (kind === 'roll') { const e = Math.hypot((u - a + b * .75) / (b * .62), v / (b * .82)); c = e < 1 ? (e > .72 ? B : ['#86ad5f', '#d98a5a', '#f0e2c4', '#c94b3b'][Math.floor(pxNoise(X >> 1, Y >> 1) * 4)]) : e < 1.25 ? K : pxNoise(X >> 1, Y >> 1) > .86 ? mixHex(A, K, .25) : v < -b * .2 ? B : mixHex(B, A, .45); } // cut open: the filling shows
      else if (kind === 'cube') c = j < 0 ? B : A; else c = n > .6 ? B : c;
    }
    x.fillStyle = c; x.fillRect(X, Y, 1, 1);
  }
}
// ground covered by a loose food (rice, yoghurt, peas): cells = [[X, Y], ...]
function drawHeap(x, cells, kind, col) {
  const set = new Set(cells.map(([u, v]) => u + ',' + v)), A = col.a || '#c9b08a', B = col.b || A, K = mixHex(A, '#33261e', kind === 'cream' ? .3 : .45), has = (u, v) => set.has(u + ',' + v);
  x.fillStyle = 'rgba(70,50,35,.2)'; for (const [u, v] of cells) if (!has(u + 1, v + 1)) x.fillRect(u + 1, v + 1, 1, 1);
  for (const [u, v] of cells) { const n = pxNoise(u, v); let q = kind === 'cream' ? (Math.sin(u * .42 + Math.sin(v * .5) * 1.6) > .8 ? B : A) : n > .66 ? B : n < .16 ? mixHex(A, K, .35) : A;
    if (kind === 'peas') { const m = ((u % 4) + 4) % 4, k = ((v + (Math.floor(u / 4) % 2 ? 2 : 0)) % 4 + 4) % 4; q = m === 3 || k === 3 ? mixHex(A, K, m === 3 && k === 3 ? .85 : .45) : m === 0 && k === 0 ? B : A; }
    if (!has(u, v + 1) || !has(u - 1, v) || !has(u + 1, v) || !has(u, v - 1)) q = K; x.fillStyle = q; x.fillRect(u, v, 1, 1); }
}

// a wrap as in a deli: rolled, cut in half, both cut sides facing you. fill = what's inside [{ L: look, s: shape, f, share }],
// shown as chunks, bigger foods in more of them. at = [x, y] of the middle, k = size. Returns the pixels it covers
function drawWrap(x, fill, col, at, k, rnd) {
  const rx = 15.5 * k, ry = 12 * k, len = 37 * k, A = col.a, B = col.b, K = mixHex(A, '#33261e', .5), done = [], put = (X, Y, c) => { x.fillStyle = c; x.fillRect(X, Y, 1, 1); };
  const sum = fill.reduce((a, i) => a + i.share, 0) || 1, bag = fill.flatMap(i => Array(Math.max(1, Math.round(i.share / sum * 11))).fill(i));
  [[-15.5 * k, -1 * k, .2], [15.5 * k, 1 * k, -.2]].forEach(([dx, dy, rot], h) => {
    const cx = at[0] + dx, cy = at[1] + dy - 11 * k, co = Math.cos(rot), si = Math.sin(rot), r = Math.ceil(len + rx + 4);
    const spots = Array.from({ length: 9 }, () => [(rnd() - .5) * rx * 1.7, ry * .7 + rnd() * len * .8, 1 + rnd() * 2]);
    const left = [...bag].map(i => [rnd(), i]).sort((a, b) => a[0] - b[0]).map(y => y[1]), seeds = left.map((i, n) => { const a = n * 2.4 + h, d = Math.sqrt((n + .5) / left.length) * .82; return [Math.cos(a) * d * rx * .82, Math.sin(a) * d * ry * .8, i]; });
    const half = v => v <= 0 ? rx : v < len - 7 * k ? rx * (1 - .14 * (v / len) ** 2) : rx * .86 * Math.sqrt(Math.max(0, 1 - ((v - len + 7 * k) / (7 * k)) ** 2)), body = (u, v) => v >= 0 && v <= len && Math.abs(u) <= half(v), face = (u, v) => (u / rx) ** 2 + (v / ry) ** 2;
    const at2 = (X, Y) => { const i = X - cx, j = Y - cy; return [i * co + j * si, -i * si + j * co]; }, inside = (X, Y) => { const [u, v] = at2(X, Y); return body(u, v) || face(u, v) <= 1; };
    const X0 = Math.round(cx), Y0 = Math.round(cy);
    x.fillStyle = 'rgba(70,50,35,.24)'; for (let Y = Y0 - r; Y <= Y0 + r; Y++) for (let X = X0 - r; X <= X0 + r; X++) if (inside(X, Y) && !inside(X + 1, Y + 1)) x.fillRect(X + 1, Y + 1, 1, 1);
    for (let Y = Y0 - r; Y <= Y0 + r; Y++) for (let X = X0 - r; X <= X0 + r; X++) {
      if (!inside(X, Y)) continue; done.push([X, Y]); const [u, v] = at2(X, Y), e = Math.sqrt(face(u, v)), rim = !(inside(X - 1, Y) && inside(X + 1, Y) && inside(X, Y - 1) && inside(X, Y + 1));
      if (rim) { put(X, Y, K); continue; }
      if (e > 1) { const sp = Math.min(...spots.map(([a, b, z]) => Math.hypot(u - a, v - b) - z)), side = u / half(v), seam = Math.abs(u - rx * .35 + v * .22) < .6; put(X, Y, e < 1.08 ? mixHex(A, '#33261e', .28) : seam ? mixHex(A, '#33261e', .18) : sp < -.6 ? mixHex(A, '#8a5a2c', .5) : sp < .3 ? A : side > .62 ? mixHex(B, A, .75) : side > .2 ? mixHex(B, A, .35) : B); continue; }
      if (e > .84) { put(X, Y, e < .885 ? mixHex(A, '#33261e', .12) : mixHex(B, '#ffffff', .25)); continue; }
      let d1 = 1e9, d2 = 1e9, q = null, q2 = null; for (const [a, b, i] of seeds) { const leaf = i.s[0] === 'leaf', d = Math.hypot((u - a) * (leaf ? .75 : 1), (v - b) * (leaf ? 1.5 : 1)); if (d < d1) { d2 = d1; q2 = q; d1 = d; q = [a, b, i]; } else if (d < d2) { d2 = d; q2 = [a, b, i]; } }
      const [a, b, i] = q, c = i.L.col, P = c.a || c.l || c.w, Q = c.b || c.s || c.y, n = pxNoise(X, Y), D = c.K || mixHex(P, '#33261e', .42), lit = u - a + v - b < -1;
      put(X, Y, d2 - d1 < (q2 && q2[2] === i ? .7 : 1.1) ? q2 && q2[2] === i ? mixHex(P, D, .5) : D : c.w ? (d1 < 2.6 ? c.y : c.w) : i.s[0] === 'leaf' ? (Math.round(u + Math.sin(v * 1.3)) % 3 === 0 ? Q : P) : i.heap ? (n > .66 ? Q : n < .2 ? mixHex(P, D, .45) : P) : c.o ? (n > .8 ? c.o : lit ? Q : P) : lit ? Q : n > .85 ? mixHex(P, D, .3) : P);
    }
  });
  return done;
}

const DISHES = [['plate', 'Plate'], ['bowl', 'Bowl'], ['toast', 'Toast'], ['pot', 'Yoghurt'], ['box', 'Box']];
// the dish that suits what's on it, when you haven't chosen one
function guessDish(items) {
  const f = items.map(i => i.f || foodById(i.foodId)).filter(Boolean), sh = f.map(y => foodShape(y)[0]), cream = f.some(y => /skyr|yogh?urt|\byog\b|kefir/i.test(sn(y) + y.name)) && !f.some(y => /tomato|cucumber|chicken|beef|salmon|tuna/i.test(sn(y)));
  return cream ? 'pot' : sh.includes('bread') ? 'toast' : f.some(y => /tinned tomato/i.test(sn(y))) || (f.length > 2 && f.some((y, i) => foodLook(y).grp === 'carb' && ['heap', 'ball', 'bean'].includes(sh[i]))) ? 'bowl' : 'plate';
}
function drawPlate(cv, items, empty, dish) {
  const big = cv.classList.contains('big'), W = big ? 116 : 92, H = 92; cv.width = W; cv.height = H; const x = cv.getContext('2d'); if (!x) return;
  dish = DISHES.some(([k]) => k === dish) ? dish : guessDish(items);
  const ox = W / 2 - .5, oy = H / 2 - .5, dot = (a, b, c, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), w, h); }, ink = '#5a5148';
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // the dish. well(X, Y) = distance outside its flat part (minus = inside)
  const isBox = dish === 'box', deep = dish === 'bowl' || dish === 'pot', R = deep ? 40 : 44, wellR = deep ? 34 : 36.5, bw = 42, bh = 31;
  const rbox = (X, Y, a, b, c) => { const p = Math.abs(X - ox) - a + c, q = Math.abs(Y - oy) - b + c; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - c; };
  const well = isBox ? (X, Y) => rbox(X, Y, bw - 4, bh - 4, 8) : (X, Y) => Math.hypot(X - ox, Y - oy) - wellR;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    if (isBox) { const d = rbox(X, Y, bw, bh, 11); if (d > 0) continue; const w = well(X, Y); dot(X, Y, d > -1 ? '#7f8f92' : d > -2 ? '#f4faf9' : w > 0 ? '#d3dfdf' : w > -1 ? '#a9babb' : w > -3 && Y < oy ? '#dfe9e8' : '#eef3f1'); continue; }
    const d = Math.hypot(X - ox, Y - oy); if (d > R) continue; const w = d - wellR;
    dot(X, Y, d > R - 1 ? ink : d > R - 2.2 ? '#fffdf8' : w > 1 ? (deep ? '#e9e1d2' : '#f1ebdf') : w > 0 ? (deep ? '#bfb29d' : '#d6ccbb') : w > -(deep ? 5 : 2.5) && Y - oy < (deep ? 4 : -14) ? '#e6ddcd' : pxNoise(X, Y) > .994 ? '#d8cdb9' : '#faf6ee');
  }
  if (big && !isBox) { const s = '#b8afa2', l = '#d9d3c8';
    if (deep) { for (let j = 0; j < 17; j++) for (let i = 0; i < 11; i++) { const e = Math.hypot((i - 5) / 5, (j - 8) / 8); if (e <= 1.02) dot(W - 11 + i, 17 + j, e > .74 ? ink : i < 5 && j < 9 ? '#efeae1' : l); } dot(W - 7, 33, ink, 3, 42); dot(W - 6, 32, s, 1, 42); }
    else { dot(1, 20, ink, 7, 14); dot(3, 33, ink, 3, 42); dot(4, 32, s, 1, 42); for (const k of [2, 4, 6]) dot(k, 21, s, 1, 12); dot(2, 29, s, 5, 4); dot(W - 7, 18, ink, 5, 30); dot(W - 6, 19, l, 3, 28); dot(W - 6, 46, ink, 4, 29); dot(W - 5, 47, s, 2, 27); } }
  if (empty) { for (const [a, b] of [[-9, 7], [-3, 12], [8, -6], [12, 5], [-14, -8], [3, 3]]) dot(ox + a, oy + b, '#cbbca4', 2, 1); return; }

  const list = items.filter(i => i.f && i.g > 0 && !/\boil$/i.test(sn(i.f))).map(({ f, g }) => { const s = foodShape(f), heap = s.length === 2, L = foodLook(f), n = heap ? 0 : Math.max(1, Math.round(g / s[3])); return { f, g, s, heap, L, n, px: (heap ? g * s[1] : n * s[1] * s[2] * (1 - s[4])) * CM * CM }; });
  const cells = []; for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) if (well(X, Y) < -1) cells.push([X, Y]);
  const taken = new Uint8Array(W * H), cap = cells.length, asp = isBox ? 1.32 : 1, vasp = isBox ? .74 : 1, wr = isBox ? 32 : wellR;
  // what goes underneath: bread on toast, yoghurt in its bowl, grains or sauce in a bowl
  // a wrap with something in it is rolled round everything but fruit, yoghurt and other carbs. Those lie beside it
  const wrap = list.find(i => i.s[0] === 'roll'), fill = wrap ? list.filter(i => i !== wrap && i.L.grp !== 'carb' && i.L.grp !== 'drink' && kindOf(i.f) !== 'fruit' && !(i.s[0] === 'cream' && i.L.grp === 'prot')) : [], rolled = fill.length > 0;
  if (rolled) list.splice(0, list.length, ...list.filter(i => i !== wrap && !fill.includes(i)));
  const isBase = i => i.s[0] === 'roll' && !isBox ? true : dish === 'toast' ? i.s[0] === 'bread' : dish === 'pot' ? i.s[0] === 'cream' && i.L.grp !== 'extra' : dish === 'bowl' ? (i.s[0] === 'cream' && i.g > 60) || i.s[0] === 'heap' && i.L.grp === 'carb' : false;
  const small = i => i.s[0] === 'crumb' || i.s[0] === 'cube' && /chocolate/i.test(i.f.name) || i.heap && i.g <= 30 || i.L.grp === 'extra' && i.g <= 20;
  let base = list.filter(isBase).slice(0, 2); if (dish === 'toast' && !base.length) base = [];
  const top = list.filter(i => !base.includes(i) && small(i)), main = list.filter(i => !base.includes(i) && !top.includes(i));
  let bread = null;
  for (const i of base) {
    if (i.s[0] === 'bread') { const n = Math.min(2, i.n), l = i.s[1] * CM, w = i.s[2] * CM; bread = []; for (let k = 0; k < n; k++) { const c = n > 1 ? [ox - 13 + k * 26, oy + (k ? 5 : -5)] : [ox, oy], rot = n > 1 ? 1.35 : -.35; drawPiece(x, c[0], c[1], rot, l, w, 'bread', i.L.col, (X, Y) => well(X, Y) - 3); bread.push([c, rot, l / 2 - 3, w / 2 - 3]); } }
    else if (i.s[0] === 'roll') { // a wrap lies flat and open, with everything on it
      const rr = Math.min(wellR - 1.5, 27 + i.g * .1), A = i.L.col.a, B = i.L.col.b, spots = Array.from({ length: 15 }, () => { const a = rnd() * 6.3, d = Math.sqrt(rnd()) * rr * .92; return [ox + Math.cos(a) * d, oy + Math.sin(a) * d, 1.2 + rnd() * 2.2]; });
      for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const q = Math.atan2(Y - oy, X - ox), e = Math.hypot(X - ox, Y - oy) - rr - Math.sin(q * 5) * .6 - Math.sin(q * 3 + 1) * .6; if (e > 1.6) continue; if (e > 0) { if (X - ox + Y - oy > 0) dot(X, Y, 'rgba(70,50,35,.24)'); continue; } const sp = Math.min(...spots.map(([a, b, z]) => Math.hypot(X - a, Y - b) - z)); dot(X, Y, e > -1 ? mixHex(A, '#33261e', .35) : e > -2.4 ? mixHex(B, A, .6) : sp < -.8 ? mixHex(A, '#8a5a2c', .45) : sp < .3 ? A : B); } }
    else { const full = dish === 'pot' || i.s[0] === 'cream' ? 1 : .82, px = Math.min(cap, Math.max(i.px, cap * full)), o = dish === 'bowl' && i.s[0] !== 'cream' ? -5 : 0; drawHeap(x, [...cells].sort((p, q) => Math.hypot(p[0] - ox - o, p[1] - oy - o) + pxNoise(p[0] >> 1, p[1] >> 1) * 1.5 - Math.hypot(q[0] - ox - o, q[1] - oy - o) - pxNoise(q[0] >> 1, q[1] >> 1) * 1.5).slice(0, px), i.s[0], i.L.col); }
  }
  if (rolled) for (const [X, Y] of drawWrap(x, fill.map(i => ({ ...i, share: i.g })), wrap.L.col, main.length ? [ox - (isBox ? 13 : 11), oy - 2] : [ox, oy - 2], (isBox ? .8 : 1) * (main.length ? .76 : 1), rnd)) for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) if (X + a >= 0 && Y + b >= 0 && X + a < W && Y + b < H) taken[(Y + b) * W + X + a] = 1;
  const onBread = (X, Y) => bread.some(([c, rot, l, w]) => { const u = (X - c[0]) * Math.cos(rot) + (Y - c[1]) * Math.sin(rot), v = -(X - c[0]) * Math.sin(rot) + (Y - c[1]) * Math.cos(rot); return Math.abs(u) < l && Math.abs(v) < w; });
  // the rest stand round the middle, touching: carbs at the back, vegetables beside them, protein in front and on top
  const spread = i => dish === 'toast' && bread && (i.s[0] === 'cream' || /avocado/i.test(i.f.name)); // covers the bread, the rest goes on it
  const ord = { carb: 0, veg: 1, extra: 2, drink: 2, prot: 3 }, tot = main.reduce((a, i) => a + Math.sqrt(i.px), 0) || 1; main.sort((a, b) => spread(b) - spread(a) || ord[a.L.grp] - ord[b.L.grp]);
  let ang = 0; for (const i of main) { const w = 2 * Math.PI * Math.sqrt(i.px) / tot; i.a = ang + w / 2; ang += w; }
  const lead = main.filter(i => i.L.grp === 'prot').pop() || main[main.length - 1], turn = lead ? (dish === 'toast' ? 2.2 : 1.05) - lead.a : 0, load = main.reduce((a, i) => a + i.px, 0) / cap;
  for (const i of main) {
    const { L, s, heap } = i, col = L.col, rad = main.length === 1 || spread(i) ? 0 : wr * (main.length === 2 ? .42 : .52) * (L.grp === 'prot' ? .86 : 1) * Math.min(1, .72 + load * .45), th = i.a + turn, c = rolled ? [ox + (isBox ? 27 : 26), oy + (main.length > 1 ? (main.indexOf(i) - (main.length - 1) / 2) * 22 : 4)] : [ox + Math.cos(th) * rad * asp, oy + Math.sin(th) * rad * vasp];
    const free = cells.map(([X, Y]) => [X, Y, Math.hypot(X - c[0], Y - c[1]) + (taken[Y * W + X] ? rolled ? 60 : L.grp === 'prot' ? 3 : 9 : 0) + (bread && !onBread(X, Y) ? 16 : 0) + (heap ? pxNoise(X >> 1, Y >> 1) * 1.6 : 0)]).sort((p, q) => p[2] - q[2]), on = free.slice(0, Math.round(i.px));
    for (const [X, Y] of on) taken[Y * W + X] = 1;
    if (spread(i)) { for (const [X, Y] of on) taken[Y * W + X] = 0; drawHeap(x, on.filter(([X, Y]) => onBread(X, Y)), 'cream', col); continue; }
    if (heap) { drawHeap(x, on, s[0], col); continue; }
    const len = s[1] * CM, wid = s[2] * CM, long = s[0] === 'cut' || s[0] === 'stick', n = i.n, pos = [];
    if (long) { // slices and sticks lie side by side, a little fanned
      const step = Math.max(1.6, wid * (1 - s[4])), per = Math.max(1, Math.min(n, Math.max(3, Math.floor(Math.sqrt(i.px) * 1.6 / step)))), rows = Math.ceil(n / per), rot = s[0] === 'stick' ? .4 : -.75;
      for (let k = 0; k < n; k++) { const q = Math.floor(k / per), inRow = Math.min(per, n - q * per), t = k % per - (inRow - 1) / 2, a = t * step, b = (q - (rows - 1) / 2) * len * .55; pos.push([c[0] + b * Math.cos(rot) - a * Math.sin(rot), c[1] + b * Math.sin(rot) + a * Math.cos(rot), rot + (s[0] === 'cut' ? t * .07 : (rnd() - .5) * .34)]); }
    } else {
      let need = Math.sqrt(len * wid) * (1 - s[4]) * 1.04;
      while (pos.length < n && need > 1) { pos.length = 0; for (const [X, Y] of free) { if (pos.length >= n) break; if (well(X, Y) > -Math.min(len, wid) * .5) continue; if (pos.every(p => Math.hypot(p[0] - X, p[1] - Y) >= need)) pos.push([X, Y, s[0] === 'fillet' ? -.5 : s[0] === 'roll' ? -.6 : s[0] === 'cube' || s[0] === 'grill' ? (rnd() - .5) * .8 : rnd() * Math.PI * (s[0] === 'wedge' || s[0] === 'curl' ? 2 : 1)]); } need *= .93; }
      pos.sort((p, q) => p[1] - q[1]);
    }
    // a fan of slices too long for its place moves in, so nothing is cut off at the rim
    if (long) for (let k = 0; k < 24 && pos.some(([X, Y, rot]) => [-1, 1].some(e => well(X + e * Math.cos(rot) * len / 2, Y + e * Math.sin(rot) * len / 2) > -wid * .4)); k++) { const mx = pos.reduce((a, p) => a + p[0], 0) / n - ox, my = pos.reduce((a, p) => a + p[1], 0) / n - oy, h = Math.hypot(mx, my); if (h < 1) break; for (const p of pos) { p[0] -= mx / h; p[1] -= my / h; } }
    pos.forEach(([X, Y, rot], k) => drawPiece(x, X, Y, rot, len, wid, s[0], col.a2 && k % 3 === 1 ? { a: col.a2, b: col.b2 } : col, (a, b) => well(a, b) - 1.5));
  }
  // sprinkled over: cheese, nuts, seeds, herbs, chocolate, a spoon of something thick; thin sauces are a drizzle
  top.forEach((i, t) => {
    const { s, L } = i, c = [ox + (t % 2 ? 7 : -3), oy + (t % 2 ? -8 : 3)];
    if (s[0] === 'cream' && /honey|syrup|sauce|gochujang|ketchup/i.test(i.f.name)) { const m = new Map(), w = Math.min(44, 18 + i.g * 1.6); for (let k = 0; k <= 400; k++) { const q = k / 400, X = Math.round(ox + (q - .5) * w), Y = Math.round(oy + 2 + Math.sin(q * w * .5) * 9); for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) if (well(X + a, Y + b) < -1) m.set(`${X + a},${Y + b}`, [X + a, Y + b, a + b]); } for (const [X, Y, d] of m.values()) dot(X, Y, d ? mixHex(L.col.a, '#33261e', .22) : L.col.a); return; }
    if (i.heap || !['crumb', 'cube', 'leaf', 'disc', 'citrus'].includes(s[0])) { const px = Math.max(24, (i.heap ? i.px : i.g * 9)), l = [...cells].sort((p, q) => Math.hypot(p[0] - c[0], (p[1] - c[1]) * 1.3) - Math.hypot(q[0] - c[0], (q[1] - c[1]) * 1.3)).slice(0, px); return drawHeap(x, l, i.heap ? s[0] : 'cream', L.col); }
    const n = Math.min(26, i.n), rr = wr * (n > 12 ? .72 : .56), done = [];
    for (let k = 0, tries = 0; k < n && tries < 400; tries++) { const a = rnd() * 2 * Math.PI, d = Math.sqrt(rnd()) * rr, X = c[0] + Math.cos(a) * d * asp, Y = c[1] + Math.sin(a) * d * vasp; if (bread && !onBread(X, Y) && tries < 250) continue; if (done.some(p => Math.hypot(p[0] - X, p[1] - Y) < s[1] * CM * .75) && tries < 300) continue; done.push([X, Y]); k++; drawPiece(x, X, Y, rnd() * 3, s[1] * CM, s[2] * CM, s[0], L.col, well); }
  });
}
// one food as a small picture: a few pieces, or a little heap
function drawFood(cv, f) {
  const N = 30, x = cv.getContext('2d'); cv.width = cv.height = N; if (!x || !f) return;
  const s = foodShape(f), col = foodLook(f).col, no = () => -1, m = N / 2 - .5;
  if (s.length === 2) { const l = []; for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) if (Math.hypot((X - m) / 12.5, (Y - m - 1) / 9.5) + pxNoise(X >> 1, Y >> 1) * .1 < 1) l.push([X, Y]); return drawHeap(x, l, s[0], col); }
  const [kind, L, Wd] = s, one = ['fillet', 'bread', 'roll'].includes(kind), long = kind === 'cut' || kind === 'stick', k = (one ? 25 : long ? 22 : kind === 'crumb' ? 8 : kind === 'egg' ? 19 : 14) / L, l = L * k, w = Math.max(kind === 'stick' ? 4 : 3, Wd * k);
  const at = one ? [[0, 0, -.4]] : long ? [-1, 0, 1].map(q => [q * w * .55, q * w * .75, -.7]) : kind === 'egg' ? [[-4, -3, .5], [5, 4, -.4]] : kind === 'crumb' ? [[-7, 2, .4], [0, -5, 1], [6, 1, 2], [-1, 5, .2], [7, 7, 1.2], [-7, 8, 2]] : [[-5, -4, .3], [6, -1, 1.2], [-2, 6, 2.2]];
  at.forEach(([a, b, rot], q) => drawPiece(x, m + a, m + b, rot, l, w, kind, col.a2 && q === 1 ? { a: col.a2, b: col.b2 } : col, no));
}
const foodIco = (f, out) => `<canvas class="ico" width="30" height="30" data-food="${f.id}" ${out ? 'data-out' : ''} aria-hidden="true"></canvas>`;
// not at home: only the outline stays, in the text colour of its tile
function outlineOnly(cv) {
  const x = cv.getContext('2d'), N = cv.width, src = x.getImageData(0, 0, N, N).data, on = (i, j) => i >= 0 && j >= 0 && i < N && j < N && src[(j * N + i) * 4 + 3] > 200; x.clearRect(0, 0, N, N); x.fillStyle = getComputedStyle(cv).color;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (on(i, j) && !(on(i - 1, j) && on(i + 1, j) && on(i, j - 1) && on(i, j + 1))) x.fillRect(i, j, 1, 1);
}
const plateCanvas = (items, cls = '', empty, dish) => `<canvas class="plate ${cls}" width="92" height="92" data-plate="${items.map(i => `${i.foodId}:${r1(i.g)}`).join(',')}" data-dish="${dish || ''}" ${empty ? 'data-empty' : ''} aria-hidden="true"></canvas>`;
function drawPlates(v) {
  $$('canvas[data-plate]', v).forEach(c => drawPlate(c, c.dataset.plate.split(',').filter(Boolean).map(x => { const [id, g] = x.split(':'); return { f: foodById(id), g: +g }; }), 'empty' in c.dataset, c.dataset.dish));
  $$('canvas[data-food]', v).forEach(c => { const f = foodById(c.dataset.food), out = 'out' in c.dataset; if (f && drawIngredient(c, f, out)) return; drawFood(c, f); if (out) outlineOnly(c); });
}
