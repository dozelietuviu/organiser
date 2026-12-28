/* Organiser: one small pixel picture per ingredient, drawn as you'd see it in the kitchen: a beetroot with leaves, a knob of
   ginger, a jar of mustard. (platepix.js draws food on a plate, to scale.) A picture is a list of shapes on a 30 x 30 grid:
     ['e', colour, x, y, radius x, radius y, turn]   an oval          ['p', colour, x, y, x, y, ...]   straight corners
     ['b', colour, x, y, x, y, ...]   a soft shape through the points  ['l', colour, width, x, y, x, y, ...]   a thick line
   Each gets a darker edge and light from the top left. In capitals (E, P, B, L) it's a flat detail without an edge.
   Out of stock = the same drawing in lines only. No picture here = platepix.js draws a few pieces instead.
   Pixel art, so the colours live here. Loaded before app.js; only functions and constants here. */
'use strict';

const LEAF = '#6f9154', LEAF_D = '#4f7044', STEM = '#8a6a45', GLASS = '#dfe3dc', TIN = '#b9c0bf';
// things that come in the same container
const icoJar = (c, lid = '#8d7b66', label = '#f3ecdd') => [['p', GLASS, 7, 9, 23, 9, 24, 12, 24, 26, 6, 26, 6, 12], ['P', c, 8, 12, 23, 12, 23, 25, 8, 25], ['P', mixHex(c, '#ffffff', .25), 8, 12, 10, 12, 10, 25, 8, 25], ['p', label, 8, 16, 23, 16, 23, 22, 8, 22], ['p', lid, 7, 4, 23, 4, 23, 9, 7, 9]];
const icoBottle = (c, cap, label = '#f3ecdd') => [['b', c, 11, 11, 19, 11, 21, 14, 21, 20, 21, 27, 15, 28, 9, 27, 9, 20, 9, 14], ['p', c, 12, 5, 18, 5, 18, 12, 12, 12], ['p', label, 9, 17, 22, 17, 22, 23, 9, 23], ['p', cap, 12, 2, 18, 2, 18, 6, 12, 6]];
const icoBowl = (a, b, more = [], bowl = '#9fb0b3') => [['b', bowl, 3, 14, 27, 14, 25, 21, 19, 26, 11, 26, 5, 21], ['e', mixHex(bowl, '#ffffff', .35), 15, 14, 12.5, 5], ['e', a, 15, 12, 10.5, 5], ...[[9, 12], [12, 9], [14, 12], [17, 9], [20, 11], [17, 13], [11, 14], [22, 13], [14, 15], [19, 15]].map(([x, y]) => ['L', b, 1.4, x, y, x + 1.4, y + .6]), ...more];
const icoTub = (band, top = '#fdfaf2') => [['p', '#f1ebdf', 5, 10, 25, 10, 23, 26, 7, 26], ['P', band, 6, 15, 24, 15, 23.5, 21, 6.5, 21], ['e', '#e3dccd', 15, 10, 11, 4.5], ['E', top, 15, 10, 9, 3], ['L', '#d9d0bd', 1.2, 10, 10, 14, 9, 18, 11, 20, 10]];
const icoTin = (label, more = []) => [['b', TIN, 5, 8, 25, 8, 25, 23, 20, 27, 10, 27, 5, 23], ['P', label, 5, 12, 25, 12, 25, 22, 5, 22], ['L', mixHex(label, '#33261e', .35), 1, 5, 12, 25, 12], ['e', '#d3d8d5', 15, 8, 10.3, 4], ['E', TIN, 15, 8, 7.5, 2.4], ...more];
const icoBag = (c, label) => [['p', c, 7, 7, 23, 7, 25, 27, 5, 27], ['p', mixHex(c, '#33261e', .12), 8, 3, 22, 3, 23, 8, 7, 8], ['p', label, 9, 13, 21, 13, 21, 21, 9, 21]];
const icoBlock = (top, left, right) => [['p', left, 4, 12, 15, 17, 15, 27, 4, 21], ['p', right, 15, 17, 26, 12, 26, 21, 15, 27], ['p', top, 15, 6, 26, 12, 15, 18, 4, 12]];
const icoWedge = (c, rind, dots) => [['p', mixHex(c, '#33261e', .1), 3, 17, 27, 13, 27, 22, 3, 25], ['p', c, 3, 17, 20, 6, 27, 13], ['L', rind, 2, 26.5, 13.5, 26.5, 21.5], ...dots.map(([x, y, r]) => ['E', mixHex(c, '#6b4a1e', .3), x, y, r, r * .8])];
const icoMince = c => [['e', c, 15, 18, 12, 8], ...[[5, 17, 10, 14, 14, 16], [9, 21, 14, 19, 19, 22], [13, 12, 17, 14, 21, 12], [17, 17, 21, 16, 25, 19], [8, 13, 11, 11, 14, 12], [6, 21, 9, 24, 13, 24], [18, 24, 22, 23, 24, 21]].map((p, i) => ['l', mixHex(c, i % 2 ? '#ffffff' : '#33261e', .14), 3.6, ...p])];
const icoSlice = (crust, crumb, dots) => [['b', crust, 5, 9, 9, 4, 15, 5, 21, 4, 25, 9, 23, 14, 23, 25, 15, 26, 7, 25, 7, 14], ['B', crumb, 7.5, 10, 10, 7, 15, 7.5, 20, 7, 22.5, 10, 20.5, 14, 20.5, 23, 15, 23.5, 9.5, 23, 9.5, 14], ...dots.map(([x, y]) => ['L', mixHex(crumb, '#33261e', .3), 1.2, x, y, x + 1, y])];
const icoBeans = (c, spots) => [[9, 10, .5], [20, 9, -.5], [14, 16, .2], [7, 21, -.3], [22, 20, .7], [15, 25, -.1]].flatMap(([x, y, r]) => [['e', c, x, y, 5, 3.6, r], ['L', spots, 1.2, x - 1, y + 1, x + 1, y + 1]]);
const icoBall = (c, x, y, r) => [['e', c, x, y, r, r]];
const icoBerry = (x, y, r, c) => [['e', c, x, y, r, r], ['E', mixHex(c, '#1c2036', .45), x, y - r * .25, r * .42, r * .32]];
const icoRasp = (x, y, k = 1, c = '#b8435a') => [[0, 5], [-3, 2], [3, 2], [0, 1], [-4, -2], [4, -2], [0, -3]].map(([a, b]) => ['e', c, x + a * k, y + b * k, 2.7 * k, 2.7 * k]).concat([['l', LEAF, 2.4, x - 4 * k, y - 6 * k, x, y - 4.6 * k, x + 4 * k, y - 6 * k]]);
const icoStraw = (x, y, k = 1) => [['b', '#c8443f', x - 7 * k, y - 4 * k, x, y - 6 * k, x + 7 * k, y - 4 * k, x + 5 * k, y + 4 * k, x, y + 9 * k, x - 5 * k, y + 4 * k], ...[[-3, -1], [3, -1], [0, 2], [-2, 5], [2.4, 4.6], [0, -3]].map(([a, b]) => ['L', '#f2cf8e', 1.1, x + a * k, y + b * k, x + a * k, y + b * k + .8]), ['b', LEAF, x - 6 * k, y - 6 * k, x, y - 9 * k, x + 6 * k, y - 6 * k, x + 2 * k, y - 4.6 * k, x, y - 3 * k, x - 2 * k, y - 4.6 * k]];
const icoLeaf = (c, x, y, x2, y2, w) => { const dx = x2 - x, dy = y2 - y, n = Math.hypot(dx, dy), a = -dy / n * w, b = dx / n * w, at = (t, k) => [x + dx * t + a * k, y + dy * t + b * k]; return [['b', c, x, y, ...at(.3, .8), ...at(.6, 1), x2, y2, ...at(.6, -1), ...at(.3, -.8)], ['L', mixHex(c, '#ffffff', .4), 1.1, x, y, ...at(.8, 0)]]; };
const icoRoot = () => [['L', '#a8566f', 2, 14, 12, 9, 3], ['L', '#a8566f', 2, 15, 12, 16, 2], ['L', '#a8566f', 2, 16, 12, 22, 4]];
const icoGarlic = [['b', '#f3ecdf', 15, 5, 17, 11, 24, 16, 24, 23, 15, 26, 6, 23, 6, 16, 13, 11], ['l', '#e2d6c0', 3.4, 15, 10, 15, 3], ['L', '#c9b3b4', 1.1, 13, 12, 10, 18, 11, 25], ['L', '#c9b3b4', 1.1, 17, 12, 20, 18, 19, 25], ['L', '#b59a7a', 1.2, 13, 26, 17, 26]];
const icoEgg = (shell, white) => [['b', shell, 20, 3, 25, 9, 25, 15, 20, 18, 15, 15, 15, 9], ['e', white, 11.5, 18.5, 9, 7.8, -.15], ['E', '#e3a336', 11.5, 18.5, 4.6, 4.6], ['E', '#f4cd74', 10.3, 17.2, 1.6, 1.4]];
const icoFlorets = (c, l, s) => [['p', s, 12, 16, 18, 16, 19, 27, 11, 27], ['l', s, 3.4, 13, 21, 8, 16], ['l', s, 3.4, 17, 21, 22, 16], ['e', c, 7, 13, 5, 4.6], ['e', c, 23, 13, 5, 4.6], ['e', c, 11, 8, 5.4, 5], ['e', c, 19, 8, 5.4, 5], ['e', c, 15, 13, 6, 5], ...[[6, 12], [10, 6], [13, 9], [18, 6], [21, 9], [23, 12], [14, 12], [17, 14], [9, 15]].map(([x, y]) => ['L', l, 1.5, x, y, x + .8, y])];

// [name pattern, picture]. The first match wins, so mixtures and packed things come before the plain food
const FOOD_ICONS = [
  [/shake|protein powder/, [...icoTin('#6d5a66', [['P', '#e9dfd2', 9, 15, 21, 15, 21, 19, 9, 19]])]],
  [/chocolate|cocoa/, [['p', '#5a392c', 6, 5, 24, 5, 24, 25, 6, 25], ...[8.5, 14, 19.5].flatMap(x => [8.5, 14, 19.5].map(y => ['P', '#75503f', x - 1.4, y - 1.4, x + 2.6, y - 1.4, x + 2.6, y + 2.4, x - 1.4, y + 2.4])), ['p', '#c9b48f', 5, 19, 25, 17, 25, 27, 5, 27]]],
  [/\bmilk\b/, icoBottle('#f8f4ea', '#6b86a8', '#a9c4d6')],
  [/soy sauce/, icoBottle('#4c3024', '#a8483a')], [/gochujang/, [['p', '#b23c30', 4, 11, 26, 11, 24, 26, 6, 26], ['p', '#c95445', 3, 7, 27, 7, 27, 12, 3, 12], ['P', '#f0dcb6', 9, 15, 21, 15, 20.5, 22, 9.5, 22]]],
  [/sesame sauce|dressing/, icoBottle('#c9a06a', '#e9e0cf')], [/ketchup|chil+i sauce|bbq/, icoBottle('#96392c', '#e9e0cf')], [/vinegar/, icoBottle('#8c6a50', '#4c3024')], [/vanilla/, icoBottle('#6b4a35', '#2f2622')],
  [/\boil\b(?!,)(?!.*tuna)|^olive oil/, icoBottle('#b9a840', '#4f5b35')], [/pesto/, icoJar('#6f8b42', '#4f5b35')], [/mustard/, icoJar('#cf9f3a', '#6e4b3a')], [/mayo/, icoJar('#f2e8cd', '#6f86a0')], [/garlic paste/, icoJar('#e6d9bb', '#7d8f5a')], [/ginger paste/, icoJar('#d5b67c', '#8d6b45')],
  [/honey|syrup/, icoJar('#d8962f', '#c9b48f')], [/peanut butter|tahini|nut butter/, icoJar('#b98348', '#a8483a')], [/\bjam\b|confiture/, icoJar('#9c3348', '#e3d2b4')], [/tomato paste/, icoTin('#a8372a')],
  [/tinned tomato|canned.*tomato|passata/, icoTin('#e9dfd0', [['e', '#c4503f', 15, 17, 4.4, 4], ['L', LEAF, 1.6, 13, 13.6, 15, 14.4, 17, 13.6]])], [/tinned pea/, icoTin('#7f9f5a')], [/sweetcorn|\bcorn\b/, [['b', '#e6bd4c', 15, 2, 20, 8, 20, 18, 15, 25, 10, 18, 10, 8], ...[6, 10, 14, 18].flatMap(y => [12, 15, 18].map(x => ['L', '#c4942c', 1, x, y, x, y + 1])), ...icoLeaf(LEAF, 14, 28, 5, 12, 4), ...icoLeaf(LEAF, 16, 28, 25, 12, 4)]],
  [/hummus/, icoBowl('#dfc592', '#dfc592', [['L', '#b8965c', 1.4, 9, 12, 13, 9.5, 19, 10, 20, 13, 15, 14.4, 12.5, 12.6], ['E', '#b8893a', 15.4, 12, 1.6, 1.2]], '#b98d6b')],
  [/kimchi/, icoJar('#c8523a', '#b8b0a2', '#dd8a62')], [/nori|seaweed/, [['p', '#2f4238', 5, 7, 21, 4, 25, 23, 9, 26], ['L', '#4e6656', 1.1, 9, 10, 20, 8], ['L', '#4e6656', 1.1, 10, 15, 21, 13], ['L', '#4e6656', 1.1, 11, 20, 22, 18]]],
  // protein
  [/marinated egg/, icoEgg('#a8744a', '#d9b389')], [/\beggs?\b|kiauš/, icoEgg('#d9ad84', '#fdfaf2')],
  [/tuna|sardine|mackerel/, [['b', TIN, 3, 13, 27, 13, 27, 19, 22, 24, 8, 24, 3, 19], ['e', '#d9ddda', 15, 13, 12.3, 6], ['E', '#d6a48e', 15, 13, 9.8, 4.3], ['L', '#b67c67', 1.2, 8, 13, 12, 11], ['L', '#b67c67', 1.2, 13, 15, 17, 12.4], ['L', '#b67c67', 1.2, 18, 15, 22, 12.6], ['L', '#efcdbd', 1.2, 11, 14, 14, 12]]],
  [/salmon|trout/, [['b', '#8b9494', 3, 18, 8, 10, 22, 6, 28, 10, 27, 16, 21, 22, 8, 26], ['b', '#e58a60', 3, 16, 8, 8, 21, 4, 27, 8, 25, 14, 19, 20, 7, 23], ...[[8, 10, 11, 14, 9, 21], [13, 8, 16, 12, 14, 19], [18, 6.6, 21, 10, 19.5, 17]].map(p => ['L', '#f9cdb2', 1.5, ...p])]],
  [/\bcod\b|\bfish\b|pollock|hake/, [['p', '#8fa0a3', 21, 15, 28, 8, 26, 15, 28, 22], ['b', '#b4c2c3', 2, 15, 8, 9, 16, 9, 23, 15, 16, 21, 8, 21], ['E', '#2f2a25', 7, 14, 1, 1], ['L', '#7d8f92', 1.1, 11, 11, 12, 15, 11, 19]]],
  [/shrimp|prawn/, [['l', '#e8946f', 7, 21, 8, 14, 7, 9, 11, 9, 18, 14, 22, 20, 22], ['p', '#c8603f', 20, 18, 27, 17, 24, 22, 27, 27, 20, 25], ['L', '#f8cdb4', 1.2, 14, 5, 15, 10], ['L', '#f8cdb4', 1.2, 7, 9, 11.4, 12], ['L', '#f8cdb4', 1.2, 6, 17, 11, 16], ['L', '#f8cdb4', 1.2, 12, 24, 14, 20], ['E', '#2f2a25', 20.5, 7, 1, 1], ['L', '#c8603f', 1.1, 23, 6, 28, 3]]],
  [/turkey mince|chicken mince/, icoMince('#dba78f')], [/mince/, icoMince('#a9584a')], [/shashlik|kebab|skewer/, [['L', STEM, 1.6, 3, 27, 27, 3], ['e', '#a8644a', 9, 21, 4.6, 4.2, .8], ['e', '#7f9f5a', 13.6, 16.4, 2.4, 4.4, .8], ['e', '#a8644a', 18, 12, 4.6, 4.2, .8], ['e', '#c4503f', 22.4, 7.6, 2.2, 4, .8]]],
  [/bacon/, [['l', '#b85d50', 6, 3, 11, 9, 8, 15, 12, 21, 9, 27, 12], ['L', '#f3dcc6', 1.8, 4, 11, 9, 8, 15, 12, 21, 9, 26, 12], ['l', '#b85d50', 6, 3, 20, 9, 17, 15, 21, 21, 18, 27, 21], ['L', '#f3dcc6', 1.8, 4, 20, 9, 17, 15, 21, 21, 18, 26, 21]]],
  [/\bham\b|sliced|slices/, [['e', '#d98f86', 17, 12, 10, 8, .2], ['e', '#e8aea2', 12, 17, 10, 8, .2], ['L', '#f6d9cf', 1.3, 6, 17, 11, 13, 17, 14], ['L', '#f6d9cf', 1.3, 9, 21, 14, 18, 19, 18]]],
  [/sausage|chorizo/, [['l', '#a85a42', 7, 5, 11, 12, 16, 21, 15, 26, 9], ['l', '#bb6c50', 7, 4, 20, 12, 25, 21, 24, 26, 19]]],
  [/liver/, [['b', '#73392f', 3, 14, 8, 6, 17, 6, 26, 9, 27, 16, 20, 19, 15, 18, 12, 24, 6, 23], ['L', '#9a5a4c', 1.4, 8, 11, 14, 9, 20, 11], ['L', '#572820', 1.2, 14, 17, 11, 13]]],
  [/drumstick|wing|leg|thigh/, [['l', '#f2e8d5', 3.6, 17, 18, 24, 25], ['e', '#f2e8d5', 25, 23, 2.3, 2.3], ['e', '#f2e8d5', 23, 26, 2.3, 2.3], ['b', '#c68a50', 4, 11, 9, 4, 17, 5, 21, 12, 20, 20, 12, 20, 6, 17], ['L', '#e5b983', 1.6, 8, 10, 11, 7]]],
  [/chicken|turkey/, [['b', '#ecc0a4', 3, 19, 5, 11, 13, 5, 22, 5, 27, 11, 24, 17, 16, 21, 9, 26, 4, 24], ['L', '#d29a7a', 1.3, 8, 20, 13, 14, 21, 10], ['L', '#f8dfcd', 1.5, 8, 13, 13, 9, 18, 8]]],
  [/beef|steak|veal|lamb|pork/, [['b', '#eedac2', 3, 14, 7, 6, 16, 5, 25, 7, 27, 15, 22, 21, 16, 21, 11, 26, 5, 23], ['B', '#a8483f', 5.5, 14, 9, 8.5, 16, 7.5, 23, 9, 24.5, 15, 20.5, 18.5, 15, 18.5, 10.5, 23, 7, 21], ['L', '#dda596', 1.2, 9, 12, 13, 14, 12, 18], ['L', '#dda596', 1.2, 16, 10, 18, 13, 22, 12], ['L', '#dda596', 1.2, 16, 16, 19, 16]]],
  [/tofu/, icoBlock('#fbf5e6', '#e9dfc6', '#d9cdae')],
  // dairy
  [/cottage|varšk/, icoBowl('#fdfaf2', '#d9d0bd', [[9, 11], [13, 9], [18, 9], [21, 11], [16, 12], [12, 13]].map(([x, y]) => ['e', '#fffdf6', x, y, 2.6, 2]), '#8fa3b5')],
  [/kefir|drinking yog/, [['b', '#f6f1e6', 11, 9, 19, 9, 22, 14, 22, 26, 15, 27.5, 8, 26, 8, 14], ['P', '#8fae7c', 8.6, 15, 21.4, 15, 21.4, 21, 8.6, 21], ['p', '#6f9154', 11, 3, 19, 3, 19, 9, 11, 9]]],
  [/greek/, icoTub('#6b86a8')], [/skyr|quark/, icoTub('#a9b7bd')], [/yogh?urt|\byog\b|dessert pot|pudding/, icoTub('#c98a97')], [/mascarpone|cream(?! )|sour cream/, icoTub('#c9b48f')],
  [/halloumi/, [['p', '#e9c98a', 4, 12, 22, 5, 27, 16, 9, 24], ['L', '#9c6a35', 1.7, 9, 11, 14, 21], ['L', '#9c6a35', 1.7, 14, 9, 19, 19], ['L', '#9c6a35', 1.7, 19, 7.4, 24, 17]]],
  [/feta/, [...icoBlock('#fdfaf0', '#ebe4d3', '#dad1bc'), ...[[12, 11], [18, 12], [15, 14], [8, 18], [11, 22], [19, 20], [22, 17]].map(([x, y]) => ['L', '#bfb49c', 1.3, x, y, x + .8, y])]],
  [/mozzarella/, [['e', '#fdfaf2', 11, 13, 8, 7.4], ['e', '#fdfaf2', 20, 19, 7, 6.4], ...icoLeaf(LEAF, 8, 25, 14, 20, 2.4)]], [/parmesan|hard cheese/, icoWedge('#eeda9c', '#b98a4a', [])], [/gouda|cheddar|cheese/, icoWedge('#ecc263', '#c4643c', [[12, 15, 1.6], [19, 11, 1.4], [9, 21, 1.6], [18, 19, 2]])],
  [/butter\b(?! bean)/, [...icoBlock('#f5e2a0', '#e9ce7c', '#dcbc64'), ['L', '#c9a850', 1.1, 9, 14.6, 9, 24]]],
  // flavour
  [/spring onion|chive/, [['L', LEAF, 2.4, 13, 17, 22, 3], ['L', LEAF_D, 2.4, 12, 17, 15, 3], ['L', LEAF, 2.4, 14, 18, 26, 9], ['l', '#f4efdf', 4.6, 13, 16, 7, 24], ['l', '#f4efdf', 4.6, 16, 18, 12, 26]]],
  [/garlic/, icoGarlic], [/ginger/, [['b', '#d3ab72', 3, 19, 6, 14, 11, 15, 11, 9, 14, 5, 18, 8, 16, 13, 21, 13, 23, 8, 27, 9, 27, 14, 22, 19, 17, 20, 16, 25, 11, 25, 11, 21, 6, 23], ['E', '#ecd59b', 14.6, 7.6, 2.2, 1.7], ['L', '#a8804c', 1.1, 6, 18, 9, 20], ['L', '#a8804c', 1.1, 13, 14, 16, 17], ['L', '#a8804c', 1.1, 20, 15, 22, 17]]],
  [/dill|fennel/, [['L', LEAF_D, 1.6, 15, 28, 15, 5], ...[[8, 3], [12, 5], [16, 6], [20, 5]].flatMap(([y, w]) => [['L', LEAF, 1.5, 15, y + 3, 15 - w - 2, y - 3], ['L', LEAF, 1.5, 15, y + 3, 15 + w + 2, y - 3], ['L', LEAF, 1.2, 15 - w, y, 15 - w - 3, y + 2], ['L', LEAF, 1.2, 15 + w, y, 15 + w + 3, y + 2]])]],
  [/basil|mint|parsley|coriander|herb|thyme|rosemary/, [['L', LEAF_D, 1.6, 15, 28, 15, 14], ...icoLeaf('#5d8a4c', 15, 22, 4, 17, 3.6), ...icoLeaf('#5d8a4c', 15, 22, 26, 17, 3.6), ...icoLeaf(LEAF, 15, 16, 6, 7, 3.8), ...icoLeaf(LEAF, 15, 16, 24, 7, 3.8), ...icoLeaf('#86a967', 15, 14, 15, 2, 3)]],
  [/lemon|lime/, [['b', '#ecc94e', 2, 14, 6, 9, 13, 6, 20, 9, 23, 14, 20, 18, 13, 21, 6, 19], ['e', '#dcb23a', 20, 20, 7, 7], ['E', '#fbf0bd', 20, 20, 5.4, 5.4], ...[0, 1, 2].map(k => ['L', '#e0bd4c', 1.1, 20 - 5 * Math.cos(k * 1.047), 20 - 5 * Math.sin(k * 1.047), 20 + 5 * Math.cos(k * 1.047), 20 + 5 * Math.sin(k * 1.047)])]],
  // vegetables
  [/pickled beetroot|beetroot.*(pickled|jar)/, icoJar('#8c2f55', '#8d7b66')],
  [/beet/, [...icoRoot(), ...icoLeaf(LEAF_D, 11, 9, 4, 1, 3), ...icoLeaf(LEAF, 16, 9, 16, 0, 3), ...icoLeaf(LEAF_D, 20, 9, 27, 2, 3), ['l', '#8c3054', 2.6, 15, 24, 17, 29], ['b', '#8c3054', 15, 10, 22, 12, 24, 18, 20, 24, 15, 26, 10, 24, 6, 18, 8, 12], ['L', '#b65c7e', 1.4, 10, 15, 12, 13]]],
  [/pickle|gherkin/, [['l', '#8a9440', 8, 7, 20, 11, 11, 17, 6], ['l', '#79843a', 8, 14, 24, 20, 20, 24, 12], ...[[9, 15], [13, 8], [11, 12], [17, 22], [21, 18], [23, 14]].map(([x, y]) => ['L', '#bcc278', 1.3, x, y, x + .6, y])]],
  [/cucumber/, [['l', '#557a48', 9, 5, 21, 13, 14, 23, 7], ['L', '#8bab6c', 1.2, 5, 19, 13, 12, 22, 5], ['e', '#557a48', 20, 20, 7, 7], ['E', '#dce8bc', 20, 20, 5.5, 5.5], ...[[20, 17], [23, 20], [20, 23], [17, 20]].map(([x, y]) => ['L', '#9fbb7c', 1.4, x, y, x + .6, y])]],
  [/courgette|zucchini/, [['l', '#789a55', 8, 6, 23, 13, 17, 21, 9], ['L', '#a9c283', 1.2, 5, 21, 12, 15, 19, 8], ['L', '#5d7d42', 1.2, 9, 24, 15, 19, 23, 11], ['l', '#c3bd77', 4.4, 22, 8, 25, 4]]],
  [/tomato/, [['L', LEAF_D, 1.6, 10, 12, 15, 4, 21, 10], ['e', '#c94b3b', 10, 18, 7.4, 7], ['e', '#c94b3b', 21, 16, 6.4, 6.2], ['L', LEAF, 1.8, 7, 12, 10, 13, 13, 12], ['L', LEAF, 1.8, 18.4, 10.6, 21, 11.4, 23.6, 10.6], ['E', '#eda08c', 7.6, 15.6, 1.4, 1.2], ['E', '#eda08c', 19, 14, 1.2, 1]]],
  [/broccoli/, icoFlorets('#5b8050', '#86a86c', '#b5c58a')], [/cauliflower/, icoFlorets('#efe7d0', '#cfc4a4', '#a9bf86')],
  [/green bean/, [['l', '#6f9654', 4.6, 3, 20, 10, 13, 20, 5], ['l', '#7fa562', 4.6, 6, 25, 15, 18, 25, 9], ['l', '#6f9654', 4.6, 13, 27, 21, 22, 27, 15], ['L', LEAF_D, 1.4, 20, 5, 22, 3], ['L', LEAF_D, 1.4, 25, 9, 27, 7]]],
  [/asparagus/, [[8, 24, 5], [14, 25, 11], [20, 27, 17]].flatMap(([x, y, z]) => [['l', '#84a662', 4, x - 3, y, z + 7, 8], ['e', '#5f7f56', z + 8, 5, 2.6, 4, .4]])],
  [/pepper(?!corn)|paprika/, [['l', LEAF_D, 2.8, 15, 9, 15, 5, 18, 3], ['e', '#c94a3a', 9, 17, 6, 9], ['e', '#c94a3a', 21, 17, 6, 9], ['e', '#d65a47', 15, 17.5, 6, 9.5], ['L', '#f0a48f', 1.6, 8, 12, 7, 16], ['b', LEAF, 11, 8, 15, 7, 19, 8, 15, 10.4]]],
  [/edamame|soy bean/, [['b', '#8fae5c', 3, 21, 7, 13, 14, 10, 20, 5, 27, 5, 26, 12, 20, 17, 15, 22, 8, 25], ['e', '#b7cd7e', 9.4, 19, 3.6, 3.4], ['e', '#b7cd7e', 16, 14, 3.6, 3.4], ['e', '#b7cd7e', 22, 9.4, 3, 2.8]]],
  [/\bpeas?\b/, [['b', '#6b9350', 2, 11, 9, 14, 17, 14, 28, 8, 26, 16, 18, 22, 9, 21], ...[8.4, 13.4, 18.4, 23].map((x, i) => ['e', '#9cc06c', x, 16.4 + [0, .8, .2, -2][i], 3, 3]), ['l', '#7fa75f', 2.6, 2, 12, 9, 20.4, 18, 21, 26, 15.4]]],
  [/spinach/, [...icoLeaf('#4f7d45', 15, 28, 5, 6, 6), ...icoLeaf('#4f7d45', 16, 28, 26, 7, 6), ...icoLeaf('#64935a', 15, 28, 15, 3, 6)]],
  [/rocket|arugula/, [['b', '#5f8f4a', 15, 2, 18, 6, 16.6, 9, 23, 9, 19, 13, 17, 14, 25, 17, 20, 19, 16.4, 19.6, 15, 28, 13.6, 19.6, 10, 19, 5, 17, 13, 14, 11, 13, 7, 9, 13.4, 9, 12, 6], ['L', '#b9d199', 1.2, 15, 28, 15, 6]]],
  [/napa|chinese cabbage|pak choi/, [['b', '#a9c67c', 15, 2, 22, 5, 24, 13, 21, 22, 15, 28, 9, 22, 6, 13, 8, 5], ['B', '#f3f0dc', 15, 9, 18, 17, 18, 24, 15, 26, 12, 24, 12, 17], ['L', '#dfe8bd', 1.3, 15, 14, 10, 8], ['L', '#dfe8bd', 1.3, 15, 14, 20, 8], ['L', '#dfe8bd', 1.3, 13, 18, 8, 14], ['L', '#dfe8bd', 1.3, 17, 18, 22, 14]]],
  [/lettuce|salad|kale|cabbage/, [['e', '#86ad5f', 8, 13, 6, 6], ['e', '#86ad5f', 22, 13, 6, 6], ['e', '#86ad5f', 15, 8, 7, 5.4], ['e', '#9cc074', 9, 20, 6.4, 6], ['e', '#9cc074', 21, 20, 6.4, 6], ['e', '#c2d998', 15, 17, 7, 7.6], ['L', '#eef3d3', 1.4, 15, 24, 15, 12], ['L', '#eef3d3', 1.2, 15, 18, 11.6, 14.6], ['L', '#eef3d3', 1.2, 15, 18, 18.4, 14.6]]],
  [/carrot/, [['L', LEAF, 2, 20, 10, 20, 2], ['L', LEAF, 2, 20, 10, 25, 3], ['L', LEAF_D, 2, 20, 10, 28, 8], ['b', '#dd8036', 3, 27, 8, 17, 15, 9, 20, 8, 22, 11, 20, 16, 12, 22], ['L', '#b8622a', 1.2, 14, 11, 16, 13], ['L', '#b8622a', 1.2, 13, 18, 15, 20], ['L', '#b8622a', 1.2, 9, 17, 11, 19]]],
  [/mushroom/, [['b', '#efe4d0', 12, 14, 18, 14, 19, 24, 15, 26, 11, 24], ['b', '#b9936c', 3, 15, 5, 8, 15, 3, 25, 8, 27, 15, 21, 17, 15, 16, 9, 17], ['E', '#dcc3a3', 10, 8.6, 2, 1.4], ['E', '#dcc3a3', 17, 7, 1.6, 1.2], ['E', '#dcc3a3', 21, 11, 1.6, 1.2]]],
  [/onion|shallot/, [['l', '#a8743c', 2.6, 15, 8, 14, 2], ['b', '#cf9450', 15, 6, 19, 9, 26, 15, 24, 23, 15, 26, 6, 23, 4, 15, 11, 9], ['L', '#a8703a', 1.2, 13, 10, 9, 17, 11, 25], ['L', '#a8703a', 1.2, 17, 10, 21, 17, 19, 25], ['L', '#eabf85', 1.4, 7, 17, 9, 12], ['L', '#8c6a45', 1.2, 13, 27, 12, 29], ['L', '#8c6a45', 1.2, 16, 27, 17, 29]]],
  // fruit
  [/mixed.*berr|berr.*mix|frozen berr/, [...icoStraw(10, 13, .95), ...icoBerry(21, 9, 5, '#56639a'), ...icoRasp(20, 20, .95), ...icoBerry(9, 25, 3.8, '#56639a')]],
  [/blueberr|bilberr|currant/, [...icoBerry(10, 11, 6, '#56639a'), ...icoBerry(21, 12, 5.6, '#4c588c'), ...icoBerry(15, 21, 6.4, '#6070a8'), ...icoLeaf(LEAF, 16, 6, 24, 2, 2.4)]], [/raspberr/, [...icoRasp(10, 13, 1.1), ...icoRasp(20.6, 19, 1.15, '#c24f66')]], [/strawberr/, [...icoStraw(20, 12, .9), ...icoStraw(10.5, 17, 1.1)]],
  [/cherr/, [['L', STEM, 1.5, 9, 18, 14, 4, 21, 17], ['e', '#a83245', 9, 21, 6, 5.8], ['e', '#a83245', 21, 20, 6, 5.8], ['E', '#dd8792', 7, 19, 1.4, 1.2], ['E', '#dd8792', 19, 18, 1.4, 1.2]]], [/grape/, [['L', STEM, 1.6, 15, 7, 15, 2], ...[[9, 9], [15, 8], [21, 9], [12, 14], [18, 14], [15, 20], [15, 25]].flatMap(([x, y]) => icoBall('#8a5a86', x, y, 3.7))]],
  [/apple(?!.*pine)/, [['l', STEM, 2, 15, 9, 16, 3], ...icoLeaf(LEAF, 16, 6, 24, 3, 2.4), ['b', '#c4473c', 15, 9, 21, 7, 26, 12, 25, 20, 19, 27, 15, 26, 11, 27, 5, 20, 4, 12, 9, 7], ['L', '#ee9f8c', 1.8, 8, 13, 9, 11], ['L', '#8f2f2a', 1.2, 13, 9.6, 15, 10.6, 17, 9.6]]],
  [/pear\b/, [['l', STEM, 2, 15, 7, 17, 2], ['b', '#b9bb58', 15, 5, 19, 9, 24, 17, 22, 25, 15, 27, 8, 25, 6, 17, 11, 9]]], [/orange|mandarin|clementine/, [['e', '#e2893a', 15, 16, 11, 10.6], ...icoLeaf(LEAF, 15, 7, 23, 3, 2.6), ['L', '#b8642a', 1.2, 14, 7, 16, 7]]],
  [/banana/, [['l', '#e0b944', 6.4, 6, 6, 8, 15, 15, 22, 26, 22], ['l', '#efcf63', 6.4, 10, 5, 13, 12, 19, 17, 27, 17], ['l', '#7d5d33', 3.6, 7, 6, 10, 3], ['L', '#7d5d33', 2.4, 27, 17, 28, 17], ['L', '#7d5d33', 2.4, 27, 22, 28, 22]]],
  [/kiwi/, [['b', '#8a6a42', 3, 11, 9, 5, 17, 6, 20, 12, 16, 18, 8, 19], ['e', '#8a6a42', 18, 19, 9, 8.4], ['E', '#9fc254', 18, 19, 7.4, 6.8], ['E', '#eef0cf', 18, 19, 2.4, 2.1], ...Array.from({ length: 8 }, (_, k) => [18 + 4 * Math.cos(k * .785), 19 + 3.7 * Math.sin(k * .785)]).map(([x, y]) => ['L', '#3a3a1e', 1, x, y, x, y + .4])]],
  [/mango|papaya/, [['b', '#e39a35', 5, 17, 9, 8, 18, 4, 25, 9, 26, 18, 20, 25, 11, 25], ['B', '#cf5f3c', 18, 6, 23.5, 9.5, 24.5, 16, 20, 14, 17, 10], ['l', STEM, 2.2, 18, 5, 20, 2], ['L', '#f8d48c', 1.8, 9, 16, 12, 11]]],
  [/peach|nectarine|apricot|plum/, [...icoLeaf(LEAF, 15, 7, 25, 3, 2.8), ['e', '#eba05c', 15, 17, 10.6, 9.8], ['E', '#d9694a', 20, 18, 5, 6], ['L', '#b5573a', 1.3, 15, 8, 12, 14, 13, 21], ['E', '#f9d6a2', 9, 13, 1.8, 1.4]]],
  // carbs
  [/sweet potato/, [['b', '#b3603c', 2, 21, 7, 13, 16, 7, 24, 5, 27, 8, 23, 16, 14, 22, 7, 25], ['e', '#b3603c', 21, 20, 6, 5.4], ['E', '#eda053', 21, 20, 4.6, 4], ['L', '#8a4428', 1.1, 9, 17, 11, 18], ['L', '#8a4428', 1.1, 15, 11, 17, 12]]],
  [/potato|cepelin/, [['b', '#c9a055', 4, 12, 9, 5, 18, 5, 22, 10, 19, 17, 10, 19], ['b', '#dbb468', 9, 20, 13, 13, 21, 12, 27, 17, 25, 24, 16, 27], ...[[9, 10], [15, 8], [14, 19], [21, 17], [19, 23]].map(([x, y]) => ['L', '#94703a', 1.3, x, y, x + 1, y])]],
  [/rice cake/, [['e', '#e4d6b4', 17, 12, 10, 7], ['e', '#f1e7cd', 13, 18, 10, 7.4], ...[[8, 17], [12, 15], [16, 17], [12, 20], [17, 21], [8, 21]].map(([x, y]) => ['L', '#c9b88f', 1.4, x, y, x + .8, y])]],
  [/granola|muesli|cereal|amaranth/, icoBowl('#c08d52', '#8a5c30', [['e', '#a8425a', 11, 10, 2, 1.8], ['e', '#e8cf9c', 19, 10, 2.4, 1.6]])], [/buckwheat|bulgur|quinoa/, icoBowl('#a27850', '#6f4c30')], [/lentil/, icoBowl('#d3784a', '#a8522f')], [/\boats?\b|porridge/, icoBowl('#e8d8b4', '#bfa877')], [/\brice\b/, icoBowl('#fdfaf2', '#d6ccb6')],
  [/white bean|butter bean|cannellini/, icoBeans('#f0e6cd', '#c9b88f')], [/chickpea/, [[9, 9], [20, 9], [14.5, 15.5], [7, 20], [22, 20], [15, 24]].flatMap(([x, y]) => [['e', '#deb878', x, y, 4.4, 4.2], ['L', '#a87f42', 1.3, x, y - 1.4, x + 1.2, y]])], [/\bbeans?\b/, icoBeans('#8c4a3a', '#c98a74')],
  [/pasta|noodle|spaghetti/, [['l', '#e3bd62', 6, 5, 11, 15, 5], ['E', '#9c7430', 5, 11, 1.6, 2.4, .5], ['l', '#edcc78', 6, 13, 14, 25, 9], ['E', '#9c7430', 13, 14, 1.6, 2.4, .4], ['l', '#e3bd62', 6, 6, 22, 19, 23], ['E', '#9c7430', 6, 22, 1.4, 2.4]]],
  [/wrap|tortilla|pita/, [['e', '#d6b57c', 15, 20, 12.4, 6], ['e', '#dfc08a', 15, 17, 12.4, 6.4], ['e', '#f0dcb2', 15, 13.6, 12.4, 7], ...[[9, 12], [15, 10], [20, 14], [13, 16], [22, 11]].map(([x, y]) => ['L', '#b98a4e', 1.6, x, y, x + 1.6, y])]],
  [/baguette/, [['b', '#cf9448', 2, 24, 6, 17, 18, 7, 25, 3, 28, 6, 22, 14, 10, 25, 5, 28], ['L', '#f0d29a', 1.8, 8, 18, 12, 20], ['L', '#f0d29a', 1.8, 13, 13, 17, 15], ['L', '#f0d29a', 1.8, 18, 9, 22, 11]]],
  [/\brye\b|dark bread/, icoSlice('#5c3a28', '#93643f', [[12, 11], [17, 10], [14, 15], [18, 17], [12, 20], [16, 21]])], [/bread(?!crumb)|toast|bagel|\bbun\b/, icoSlice('#b9803f', '#f3e2bd', [[13, 12], [17, 16], [12, 19]])],
  [/cracker|crispbread/, [['p', '#d9ae68', 4, 9, 19, 5, 24, 19, 9, 24], ...[[10, 11], [15, 9.6], [12, 16], [17, 14.6], [14, 20], [19, 18.4]].map(([x, y]) => ['L', '#94692f', 1.4, x, y, x + .6, y])]], [/crisp|chips/, [['e', '#e9c25c', 10, 11, 7, 5, .5], ['e', '#f0cf74', 20, 14, 7, 5, -.4], ['e', '#e9c25c', 13, 21, 7.4, 5, .1]]],
  [/dumpling/, [['b', '#f0e4c8', 3, 14, 8, 6, 18, 6, 24, 13, 14, 15], ['b', '#f6ecd4', 6, 24, 10, 16, 20, 15, 27, 22, 17, 26], ['L', '#c9b88f', 1.2, 11, 17, 12, 20], ['L', '#c9b88f', 1.2, 16, 16, 17, 19]]], [/flour|sugar|breadcrumb|starch/, icoBag('#efe5d2', '#c9b48f')], [/ladyfinger|biscuit|cookie/, [['l', '#dcae66', 7, 5, 20, 20, 5], ['l', '#e8c07c', 7, 11, 25, 26, 11]]], [/ice cream/, [['p', '#cf9a52', 9, 15, 21, 15, 15, 28], ['e', '#f3dcc6', 15, 10, 8, 7.4]]],
  // nuts, seeds and the rest
  [/avocado/, [['b', '#4c5e3a', 15, 2, 20, 7, 24, 16, 22, 24, 15, 27.5, 8, 24, 6, 16, 10, 7], ['B', '#a9c06a', 15, 4, 18.6, 8, 22, 16, 20.4, 23, 15, 25.6, 9.6, 23, 8, 16, 11.4, 8], ['B', '#dfe6a4', 15, 7, 17.6, 11, 20, 17, 18.6, 22, 15, 23.6, 11.4, 22, 10, 17, 12.4, 11], ['e', '#8a5a36', 15, 18, 4, 4]]],
  [/walnut|pecan/, [['e', '#b9824a', 15, 15, 11, 10.4], ['L', '#7a5230', 1.8, 15, 5, 15, 25], ...[[8, 10, 12, 12], [6, 15, 12, 16], [9, 20, 12, 19], [22, 10, 18, 12], [24, 15, 18, 16], [21, 20, 18, 19]].map(p => ['L', '#8a5e36', 1.5, ...p])]],
  [/pumpkin seed|sunflower/, [[8, 9, .6], [19, 7, -.5], [14, 15, .1], [23, 16, .9], [7, 21, -.6], [18, 24, .4]].map(([x, y, r]) => ['e', '#8a9c56', x, y, 4.6, 2.8, r])],
  [/black sesame/, icoBowl('#4a423d', '#8a7f74')], [/chia|flax/, icoBowl('#75604f', '#b09a84')], [/sesame|hemp|seeds?\b/, icoBowl('#e3cf9f', '#a88a52')], [/almond/, [[10, 11, .7], [20, 13, -.5], [14, 22, .2]].map(([x, y, r]) => ['e', '#b87b44', x, y, 7, 4.4, r])],
  [/\bnuts?\b|cashew|peanut|hazelnut/, [['e', '#b9824a', 10, 11, 7, 6.6], ['L', '#7a5230', 1.6, 10, 5, 10, 17], ['L', '#8a5e36', 1.3, 5, 10, 8, 11], ['L', '#8a5e36', 1.3, 15, 10, 12, 11], ['e', '#c98a4f', 21, 11, 5.6, 3.8, 1.1], ['e', '#9c5f34', 20, 21, 5.4, 5.2], ['E', '#e0bd8c', 20, 18.4, 2.8, 1.6], ['b', '#ecd6a6', 4, 22, 8, 19, 13, 21, 12, 25, 9, 23, 6, 26]]],
  [/spice|pepper|paprika|cumin|oregano|cinnamon|turmeric|curry|seasoning/, icoJar('#b5653a', '#4a423d')],
];
const icoCache = {};
const foodPicture = f => { const own = String(sn(f)).toLowerCase(), h = FOOD_ICONS.find(([re]) => re.test(own)) || FOOD_ICONS.find(([re]) => re.test(String(f.name).toLowerCase())); return h && h[1]; };
// the shapes as a grid of [colour, 2 = edge, 1 = detail, 0 = fill]
function icoGrid(shapes) {
  const N = 30, G = Array(N * N).fill(null);
  for (const [k, c, ...a] of shapes) {
    const kind = k.toLowerCase(), flat = k !== kind, on = new Uint8Array(N * N); let test, w = 0, q = a;
    if (kind === 'e') { const [x, y, rx, ry, r = 0] = a, co = Math.cos(r), si = Math.sin(r); test = (X, Y) => { const u = (X - x) * co + (Y - y) * si, v = -(X - x) * si + (Y - y) * co; return (u / rx) ** 2 + (v / ry) ** 2 <= 1; }; }
    else {
      if (kind === 'l') { w = a[0]; q = a.slice(1); }
      let P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]);
      if (kind === 'b') { const n = P.length, S0 = P; P = []; for (let i = 0; i < n; i++) { const [p0, p1, p2, p3] = [-1, 0, 1, 2].map(d => S0[(i + d + n) % n]); for (let t = 0; t < 1; t += .2) P.push([0, 1].map(z => .5 * (2 * p1[z] + (p2[z] - p0[z]) * t + (2 * p0[z] - 5 * p1[z] + 4 * p2[z] - p3[z]) * t * t + (3 * p1[z] - p0[z] - 3 * p2[z] + p3[z]) * t ** 3))); } }
      if (kind === 'l') test = (X, Y) => P.slice(1).some(([x2, y2], i) => { const [x1, y1] = P[i], dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((X - x1) * dx + (Y - y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(X - x1 - t * dx, Y - y1 - t * dy) <= w / 2; });
      else test = (X, Y) => { let z = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > Y) !== (P[j][1] > Y) && X < (P[j][0] - P[i][0]) * (Y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) z = !z; return z; };
    }
    let x0 = N, x1 = 0, y0 = N, y1 = 0; for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) if (test(X + .01, Y + .01)) { on[Y * N + X] = 1; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    const big = on.reduce((n, v) => n + v, 0) > 24, at = (X, Y) => X >= 0 && Y >= 0 && X < N && Y < N && on[Y * N + X], K = mixHex(c, '#33261e', .45), hi = mixHex(c, '#ffffff', .2), lo = mixHex(c, '#33261e', .13);
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { if (!at(X, Y)) continue; if (flat && !big) { G[Y * N + X] = [c, 1]; continue; }
      const edge = !(at(X - 1, Y) && at(X + 1, Y) && at(X, Y - 1) && at(X, Y + 1)), t = (X - x0) / (x1 - x0 || 1) + (Y - y0) / (y1 - y0 || 1); if (flat) { G[Y * N + X] = [c, edge ? 1 : 0]; continue; } G[Y * N + X] = edge ? [K, 2] : [t < .62 ? hi : t > 1.5 ? lo : c, 0]; }
  }
  return G;
}
// draws the picture; out = the lines only, in the text colour of the tile. false = there is no picture for this food
function drawIngredient(cv, f, out) {
  const p = foodPicture(f), x = cv.getContext('2d'), N = 30; if (!p || !x) return false;
  const G = icoCache[sn(f) + f.name] ||= icoGrid(p); cv.width = cv.height = N;
  if (out) { x.fillStyle = getComputedStyle(cv).color; G.forEach((g, i) => { if (g && g[1]) { x.globalAlpha = g[1] === 2 ? 1 : .35; x.fillRect(i % N, i / N | 0, 1, 1); } }); x.globalAlpha = 1; return true; }
  x.fillStyle = 'rgba(70,50,35,.2)'; G.forEach((g, i) => { if (g && i % N < N - 1) x.fillRect(i % N + 1, (i / N | 0) + 1, 1, 1); });
  G.forEach((g, i) => { if (g) { x.fillStyle = g[0]; x.fillRect(i % N, i / N | 0, 1, 1); } }); return true;
}
