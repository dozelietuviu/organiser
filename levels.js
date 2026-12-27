/* Organiser: how an ingredient is kept, and where it's bought.
   Levels: ess = always at home (goes on the list when low or out), often = bought when a plate needs it, treat = pricier
   or seasonal (in ideas only while it's at home), hard = hard to get (never in ideas). The first levels come from
   data/foods.json (lvl); your own choice is in S.levels[key]. A shared pantry line takes the level of its foods.
   Shops: Lidl every week. Maxima has its own part of the list and comes up every 14 days, or sooner if a plate needs it.
   Loaded before app.js; only functions here. */
'use strict';

const LEVELS = [['ess', 'Essential'], ['often', 'When a plate needs it'], ['treat', 'Treat'], ['hard', 'Hard to get']];
const foodKey = f => f.key || f.id;
const lineFoods = f => [f, ...S.foods.filter(x => x.stockAs === f.id)];
function levelOf(f0) {
  if (!f0) return ''; const f = foodById(pid((rawOf(f0) || f0).id)), l = lineFoods(f), own = l.find(x => (S.levels || {})[foodKey(x)] != null);
  if (own) return S.levels[foodKey(own)]; if (alwaysSet(f)) return 'ess'; const y = l.find(x => x.lvl); if (!y) return '';
  return y.lvl === 'ess' && S.always && S.always[foodKey(f)] === false ? 'often' : y.lvl;
}
const setLevel = (f, lv) => { for (const x of lineFoods(f)) if (S.levels) delete S.levels[foodKey(x)]; (S.levels ||= {})[foodKey(f)] = lv; if (S.always) delete S.always[foodKey(f)]; const p = S.pantry[f.id]; if (p) delete p.wait; };
const isAlways = f => levelOf(f) === 'ess';
// a food you put on plates: not a drink, salt, shampoo or cat food
const onShelf = f => !!f && !f.hidden && f.kind !== 'item' && f.kcal > 5 && (!f.cat || f.cat === 'Food' || f.cat === 'Snacks') && !/^cat\b|\bcat (dry|wet|food|litter)|shampoo|soap|toothpaste/i.test(sn(f)) && foodLook(f).grp !== 'drink';
// every ingredient with a level gets a pantry line once. New ones start as out and wait: they stay off the list until you've gone through it
function levelsSync() {
  S.lvlSeen ||= {};
  for (const f of S.foods) { if (!f.lvl || !f.key || f.hidden || S.lvlSeen[f.key]) continue; S.lvlSeen[f.key] = 1;
    if (f.key === 'kimchi' && S.foods.some(x => x !== f && !x.hidden && /kimchi/i.test(x.name))) { f.hidden = true; continue; } // your own kimchi is already here
    if (!S.pantry[pid(f.id)] && !joinGroup(f)) S.pantry[f.id] = { place: f.place || guessPlace(f), qty: null, have: false, wait: true };
    else { const h = foodById(pid(f.id)), p = S.pantry[h.id]; if (p && stockLevel(h) === 'out' && !p.mark && !alwaysSet(h)) p.wait = true; } }
}
const waiting = () => Object.entries(S.pantry).filter(([id, p]) => { const f = foodById(id); return p.wait && f && onShelf(f) && levelOf(f) && levelOf(f) !== 'hard'; }).map(([id]) => foodById(id)).sort((a, b) => sn(a).localeCompare(sn(b)));
// go through the new ingredients once: tap what's at home; essentials you don't have go on the list
function levelsCheck() {
  const list = waiting(), have = new Set(), hard = new Set();
  const body = dialog(`<h2 tabindex="-1" autofocus>Your ingredients</h2><p class="muted small">Tap what you have at home. Essentials you don't tap go on the shopping list. Tap twice if something is hard to get.</p>
    ${LEVELS.slice(0, 3).map(([k, l]) => { const x = list.filter(f => levelOf(f) === k); return x.length ? `<h3>${l}</h3><div class="shelf">${x.map(f => shelfTile(f, `data-lc="${f.id}"`)).join('')}</div>` : ''; }).join('')}`, () => {
    for (const f of list) { const p = S.pantry[f.id]; delete p.wait; if (hard.has(f.id)) setLevel(f, 'hard'); else if (have.has(f.id)) setStock(f, 'ok'); else if (isAlways(f)) setStock(f, 'out'); }
    toast('Pantry is set ✓'); }, 'Done');
  $$('[data-lc]', body).forEach(b => b.onclick = () => { const id = b.dataset.lc; if (have.has(id)) { have.delete(id); hard.add(id); } else if (hard.has(id)) hard.delete(id); else have.add(id); b.className = `sh ${have.has(id) ? 'on' : hard.has(id) ? 'no' : 'ask'}`; $('small', b).textContent = have.has(id) ? 'at home' : hard.has(id) ? 'hard to get' : ''; });
}
// one ingredient as a small picture with its name and stock. Out = an empty outline and a dashed edge: the place is there, the food isn't
function shelfTile(f, attr, line = '') {
  const check = attr.startsWith('data-lc'), lv = check ? 'ask' : stockLevel(foodById(pid((rawOf(f) || f).id)) || f), out = lv === 'out';
  return `<button type="button" class="sh ${lv}" ${attr} data-n="${esc(fold(plainFood(f)))}" aria-label="${esc(plainFood(f))}, ${check ? 'tap if at home' : lv || 'at home'}">${foodIco(f, out)}<span>${esc(plainFood(f))}</span>${out ? '<small class="tagout">Out</small>' : `<small>${line || (lv === 'low' ? 'low' : '')}</small>`}</button>`;
}

// ---------- shops ----------
const shopOf = f => (S.shops || {})[foodKey(f)] || f.shop || 'Lidl';
const MAXIMA_DAYS = 14;
const maximaDue = () => { const l = (S.shopTrip || {}).Maxima; return l ? addDays(l, MAXIMA_DAYS) : today(); };

// meal times changed on 27 Dec 2026 (gym at 7, dessert in the evening): plates planned under the old "Recovery" become dessert
function mealTimesV1() {
  if (S.mealTimesV1) return; S.mealTimesV1 = 1;
  for (const p of Object.values(S.plan)) if (p.plates && p.plates.Recovery) { p.plates.Dessert = [...(p.plates.Dessert || []), ...p.plates.Recovery]; delete p.plates.Recovery; }
  for (const l of Object.values(S.log)) for (const e of l) if (e.slot === 'Recovery') e.slot = 'Dessert';
}
