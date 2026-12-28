/* Organiser: "Goes well with ..." in the plate window. For each protein: pairs that make a plate (food keys joined by +),
   and flavours that suit it. a|b = the first one that's at home. The line follows the plate: only protein on it = whole
   pairs, one side missing = foods for that side, both there = flavours. Pairs you eat yourself come first. Nothing hard to
   get, and what's at home comes before what's out. Only shown, never stored. Loaded before app.js; only functions here. */
'use strict';

// [name pattern of the protein, pairs, flavours, pairs at breakfast]
const PAIRINGS = [
  [/salmon|trout|\bcod\b|\bfish\b/, 'broccoli+rice cucumber+rice green-beans+potato spinach+buckwheat edamame|peas+rice courgette+potato', 'lemon dill soy-sauce sesame-sauce kimchi avocado olive-oil'],
  [/tuna/, 'cucumber+white-beans cherry-tomatoes+potato green-beans+potato cucumber+rice lettuce+wrap pepper+pasta-cooked', 'lemon olive-oil avocado feta soy-sauce dill'],
  [/shrimp|prawn/, 'courgette+rice pepper+rice broccoli+buckwheat cherry-tomatoes+pasta-cooked lettuce+wrap', 'garlic lemon olive-oil gochujang soy-sauce avocado'],
  [/mince/, 'tomatoes-can+white-beans pepper+rice courgette+pasta-cooked tomatoes-can+rice lettuce+wrap mushrooms+buckwheat', 'garlic parmesan gochujang soy-sauce feta kimchi'],
  [/chicken|turkey/, 'cucumber+buckwheat broccoli+rice cherry-tomatoes+pasta-cooked carrot+potato pepper+rice lettuce+wrap mushrooms+buckwheat', 'hummus pesto feta avocado garlic lemon parmesan soy-sauce'],
  [/liver/, 'pepper+potato broccoli+buckwheat beetroot-cooked+potato rocket+buckwheat', 'lemon garlic olive-oil dill'],
  [/beef|steak|pork|veal|lamb/, 'green-beans+potato broccoli+rice pepper+rice mushrooms+potato rocket+sweet-potato', 'garlic parmesan kimchi gochujang soy-sauce olive-oil'],
  [/\beggs?\b/, 'peas+potato spinach+potato cucumber+buckwheat tomatoes-can+white-beans mushrooms+rice', 'feta parmesan kimchi avocado soy-sauce olive-oil', 'cucumber+buckwheat mushrooms+rye-bread cherry-tomatoes+rye-bread spinach+rye-bread tomatoes-can+rye-bread'],
  [/tofu/, 'broccoli+rice pepper+rice spinach+buckwheat edamame|peas+rice mushrooms+rice', 'soy-sauce sesame-sauce gochujang ginger garlic kimchi'],
  [/cottage|varšk/, 'cucumber+rye-bread cherry-tomatoes+rye-bread berries-mix+oats banana+rye-bread cucumber+potato', 'dill pumpkin-seeds walnuts olive-oil honey'],
  [/skyr|yogh?urt|kefir|quark/, 'berries-mix+oats banana+oats apple+oats berries-mix+granola mango|kiwi+granola', 'nut-mix walnuts pumpkin-seeds dark-choc honey'],
  [/halloumi/, 'cucumber+chickpeas-can cherry-tomatoes+chickpeas-can courgette+buckwheat rocket+sweet-potato pepper+wrap', 'hummus lemon olive-oil pesto'],
];
const pairSide = f => { const g = foodLook(f).grp; return g === 'prot' || g === 'extra' ? '' : g; };
// everything that goes with the proteins on the plate, as pantry ids: these come first on the shelf
function pairIds(items, slot) {
  const ids = new Set(); for (const i of items) { const f = foodById(i.foodId), p = f && foodLook(f).grp === 'prot' && PAIRINGS.find(([re]) => re.test(plainFood(f).toLowerCase())); if (!p) continue;
    for (const k of `${slot === 'Breakfast' && p[3] || p[1]} ${p[2]}`.split(/[ +|]/)) { const g = keyFood(k); if (g) ids.add(pid((rawOf(g) || g).id)); } }
  return ids;
}
function pairLine(items, slot) {
  const on = items.map(i => foodById(i.foodId)).filter(Boolean), main = on.find(f => foodLook(f).grp === 'prot' && PAIRINGS.some(([re]) => re.test(plainFood(f).toLowerCase()))); if (!main) return null;
  const [, base, flav, early] = PAIRINGS.find(([re]) => re.test(plainFood(main).toLowerCase())), ids = new Set(on.map(f => pid(f.id))), veg = on.some(f => pairSide(f) === 'veg'), carb = on.some(f => pairSide(f) === 'carb');
  const get = ks => { const l = ks.split('|').map(keyFood).filter(f => f && levelOf(f) !== 'hard'); return l.find(foodHome) || l[0]; }, free = f => !ids.has(pid(f.id));
  const sets = (slot === 'Breakfast' && early || base).split(' ').map(p => p.split('+').map(get)).filter(p => p.every(Boolean)), raw = f => pid((rawOf(f) || f).id);
  // your own plates with this protein
  const own = myPlates().filter(u => u.items.some(i => foodById(i.foodId) && raw(foodById(i.foodId)) === raw(main))).map(u => u.items.map(i => foodById(i.foodId)).filter(f => f && pairSide(f))).filter(p => p.length && p.length < 4);
  const all = [...own, ...sets], single = side => all.flat().filter(f => pairSide(f) === side).map(f => [f]);
  let l = !veg && !carb ? all.filter(p => p.length > 1) : !veg ? single('veg') : !carb ? single('carb') : flav.split(' ').map(get).filter(Boolean).map(f => [f]);
  const seen = new Set(), out = p => p.filter(f => !foodHome(f)).length;
  l = l.filter(p => p.every(free)).filter(p => { const k = p.map(f => pid(f.id)).sort().join(); return !seen.has(k) && seen.add(k); });
  return l.length ? { main, sets: l.map((p, i) => [p, i]).sort(([a, i], [b, j]) => out(a) - out(b) || i - j).map(([p]) => p).slice(0, 6) } : null;
}
const pairHtml = ({ main, sets }) => `<h3>Goes well with ${esc(plainFood(main).toLowerCase())}</h3><div class="pairs">${sets.map((p, i) => { const miss = p.filter(f => !foodHome(f)), n = p.map(plainFood); return `<button type="button" class="pair" data-pair="${i}"><span class="row">${p.map(f => foodIco(f, !foodHome(f))).join('')}</span><span>${esc(n.map((x, k) => k ? x.toLowerCase() : x).join(', ').replace(/, ([^,]*)$/, ' and $1'))}</span>${miss.length ? `<small>${miss.length === p.length ? 'out' : 'no ' + esc(plainFood(miss[0]).toLowerCase())}</small>` : ''}</button>`; }).join('')}</div>`;
