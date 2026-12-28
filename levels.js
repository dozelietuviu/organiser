/* Organiser: how an ingredient is kept, and where it's bought.
   Shelves: ingredients are sorted by kind (kindOf). How a food is bought is only a mark on its tile, the level:
   ess = always at home (goes on the list when low or out), often = bought when a planned plate needs it or you add it,
   hard = hard to get (never in ideas, last on its shelf). The first levels come from data/foods.json (lvl); your own
   choice is in S.levels[key]. A shared pantry line takes the level of its foods.
   Shops: Lidl every week. Maxima has its own part of the list and comes up every 14 days, or sooner if a plate needs it.
   Loaded before app.js; only functions here. */
'use strict';

const LEVELS = [['ess', 'Always at home'], ['often', 'For a plate'], ['hard', 'Hard to get']];
const KINDS = [['prot', 'Protein'], ['veg', 'Vegetables'], ['fruit', 'Fruit'], ['carb', 'Carbs'], ['dairy', 'Dairy'], ['extra', 'Flavour and extras']];
function kindOf(f) {
  const n = `${sn(f)} ${f.name}`.toLowerCase(), g = foodLook(f).grp;
  if (/shake|protein powder/.test(n)) return 'prot'; if (/avocado/.test(n)) return 'veg';
  if (g !== 'carb' && /skyr|yogh?urt|\byog\b|quark|kefir|varšk|cheese|feta|parmesan|gouda|cheddar|mozzarella|halloumi|\bmilk\b|cream\b|(?<!peanut |nut )butter\b/.test(n) && !/chocolate|ice cream/.test(n)) return 'dairy';
  if (g === 'veg' && !/tomato/.test(n) && /apple|banana|kiwi|mango|peach|nectarine|berr|cherr|lemon|\blimes?\b|orange|mandarin|grape|\bpears?\b|plum|melon/.test(n)) return 'fruit';
  return g;
}
// small marks on a tile: a house = always at home, a mountain = hard to get
const LV_ICO = { ess: 'M2.5 7.2 8 2.6l5.5 4.6M4 6.4v7h8v-7', hard: 'M1.5 13 6 4.5l2.6 4.6L10.4 6.6 14.5 13z' };
const lvIco = lv => LV_ICO[lv] ? `<svg class="lvico ${lv}" viewBox="0 0 16 16" aria-hidden="true"><path d="${LV_ICO[lv]}"/></svg>` : '';
const STAR_ICO = '<svg class="starico" viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1.6 2 4.1 4.5.6-3.3 3.1.8 4.5L8 11.7l-4 2.2.8-4.5L1.5 6.3 6 5.7z"/></svg>';
const foodKey = f => f.key || f.id;
const lineFoods = f => [f, ...S.foods.filter(x => x.stockAs === f.id)];
function levelOf(f0) {
  if (!f0) return ''; const f = foodById(pid((rawOf(f0) || f0).id)), l = lineFoods(f), own = l.find(x => (S.levels || {})[foodKey(x)] != null);
  if (own) return S.levels[foodKey(own)] === 'treat' ? 'often' : S.levels[foodKey(own)]; if (alwaysSet(f)) return 'ess'; const y = l.find(x => x.lvl); if (!y) return '';
  return y.lvl === 'treat' || y.lvl === 'ess' && S.always && S.always[foodKey(f)] === false ? 'often' : y.lvl;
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
  const body = dialog(`<h2 tabindex="-1" autofocus>Your ingredients</h2><p class="muted small">Tap what you have at home. Foods with ${lvIco('ess')} are always at home, so they go on the shopping list if you don't tap them. Tap twice if something is hard to get.</p>
    ${KINDS.map(([k, l]) => { const x = list.filter(f => kindOf(f) === k); return x.length ? `<h3>${l}</h3><div class="shelf">${x.map(f => shelfTile(f, `data-lc="${f.id}"`)).join('')}</div>` : ''; }).join('')}`, () => {
    for (const f of list) { const p = S.pantry[f.id]; delete p.wait; if (hard.has(f.id)) setLevel(f, 'hard'); else if (have.has(f.id)) setStock(f, 'ok'); else if (isAlways(f)) setStock(f, 'out'); }
    toast('Pantry is set ✓'); }, 'Done');
  $$('[data-lc]', body).forEach(b => b.onclick = () => { const id = b.dataset.lc; if (have.has(id)) { have.delete(id); hard.add(id); } else if (hard.has(id)) hard.delete(id); else have.add(id); b.className = `sh ${have.has(id) ? 'on' : hard.has(id) ? 'no' : 'ask'}`; $('small', b).textContent = have.has(id) ? 'at home' : hard.has(id) ? 'hard to get' : ''; });
}
// one ingredient as a small picture with its name and stock. Out = an empty outline and a dashed edge: the place is there, the food isn't
// star = it suits the plate you're building, or you have it often
function shelfTile(f, attr, line = '', star = false) {
  const check = attr.startsWith('data-lc'), lv = check ? 'ask' : stockLevel(foodById(pid((rawOf(f) || f).id)) || f), out = lv === 'out', lvl = levelOf(f), listed = out && attr.startsWith('data-st') && onList(f);
  return `<button type="button" class="sh ${lv}${star ? ' star' : ''}" ${attr} data-n="${esc(fold(plainFood(f)))}" aria-label="${esc(plainFood(f))}, ${check ? 'tap if at home' : listed ? 'out, on the list' : lv || 'at home'}${lvl === 'ess' ? ', always at home' : lvl === 'hard' ? ', hard to get' : ''}${star ? ', suggested' : ''}">${star ? STAR_ICO : ''}${lvIco(lvl)}${foodIco(f, out)}<span>${esc(plainFood(f))}</span>${out ? `<small class="tagout">${listed ? 'On list' : 'Out'}</small>` : `<small>${line || (lv === 'low' ? 'low' : '')}</small>`}</button>`;
}

// a food bought fresh: fruit, vegetables, meat and fish that aren't kept at home all the time
const isFresh = f => ['prot', 'veg', 'fruit'].includes(kindOf(f)) && onShelf(f) && !isAlways(f) && !isPrepped(f) && levelOf(f) !== 'hard' && ['Fruit & veg', 'Meat & fish'].includes(aisleOf(sn(f), f));
// nothing fresh on the plates, on the list or bought in the last 4 days
function freshMissing(items) {
  const from = addDays(today(), -4); if (items.some(i => i.f && isFresh(i.f))) return false;
  return !Object.keys(planNeed(shopDays())).some(id => { const f = foodById(id); return f && isFresh(rawOf(f) || f); }) && !Object.entries(S.pantry).some(([id, p]) => { const f = foodById(id); return f && (p.buys || []).some(d => d >= from) && isFresh(f); });
}
function freshDialog() {
  const pick = new Set(), l = Object.keys(S.pantry).map(foodById).filter(f => f && !f.hidden && f.kind !== 'recipe' && f.cat !== FOR_TWO && levelOf(f) && isFresh(f)).sort(shelfOrder());
  const body = dialog(`<h2 tabindex="-1" autofocus>Pick fresh food</h2><p class="muted small">About 2 proteins and 3 vegetables last one person a week.</p>
    ${KINDS.slice(0, 3).map(([k, t]) => { const x = l.filter(f => kindOf(f) === k); return x.length ? `<h3>${t}</h3><div class="shelf">${x.map(f => shelfTile(f, `data-lc="${f.id}"`)).join('')}</div>` : ''; }).join('')}`, () => {
    if (!pick.size) return; const s = snap(); for (const id of pick) shopAdd(sn(foodById(id)), foodById(id)); toast(`${pick.size} added to the list`, s); }, 'Add to the list');
  $$('[data-lc]', body).forEach(b => b.onclick = () => { const id = b.dataset.lc; pick.has(id) ? pick.delete(id) : pick.add(id); b.classList.toggle('on', pick.has(id)); });
}
// how often you had or bought each food in the last 60 days
function useCounts() {
  const n = {}, from = addDays(today(), -60), add = (id, k) => { const f = foodById(id); if (f) { const h = pid((rawOf(f) || f).id); n[h] = (n[h] || 0) + k; } };
  for (const [d, l] of Object.entries(S.log)) if (d >= from) for (const e of l) if (e.foodId) add(e.foodId, 1);
  for (const [id, p] of Object.entries(S.pantry)) add(id, (p.buys || []).filter(d => d >= from).length);
  return n;
}
// order on a shelf: what you eat and buy most comes first, hard to get last
function shelfOrder() {
  const n = useCounts(), hard = f => levelOf(f) === 'hard';
  return (a, b) => hard(a) - hard(b) || (n[b.id] || 0) - (n[a.id] || 0) || sn(a).localeCompare(sn(b));
}

// ---------- shops ----------
const shopOf = f => (S.shops || {})[foodKey(f)] || f.shop || 'Lidl';
const MAXIMA_DAYS = 14;
const maximaDue = () => { const l = (S.shopTrip || {}).Maxima; return l ? addDays(l, MAXIMA_DAYS) : today(); };

// 28 Dec 2026: Treat is gone; what you had set to it is bought when a plate needs it
function levelsV2() {
  if (S.levelsV2) return; S.levelsV2 = 1; const t = Object.entries(S.levels || {}).filter(([, v]) => v === 'treat').map(([k]) => k);
  if (t.length) { (S.archive ||= {}).treats = t; for (const k of t) S.levels[k] = 'often'; }
}
// meal times changed on 27 Dec 2026 (gym at 7, dessert in the evening): plates planned under the old "Recovery" become dessert
function mealTimesV1() {
  if (S.mealTimesV1) return; S.mealTimesV1 = 1;
  for (const p of Object.values(S.plan)) if (p.plates && p.plates.Recovery) { p.plates.Dessert = [...(p.plates.Dessert || []), ...p.plates.Recovery]; delete p.plates.Recovery; }
  for (const l of Object.values(S.log)) for (const e of l) if (e.slot === 'Recovery') e.slot = 'Dessert';
}
