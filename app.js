/* Organiser, phase 1: food.
   All your data is stored on this phone (localStorage). Settings > Backup saves a copy.
   data/foods.json (foods + meal cards, no prices or names) is kept up to date by Claude and merged in on start. */
'use strict';

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const calToday = () => iso(new Date());
// the app's day follows your sleep, not the clock: after midnight it's still yesterday until you tap
// Good night (or I'm up), and from the day-start hour (09:00) it's the new day anyway.
const today = () => {
  const now = new Date(), cal = iso(now), st = typeof S !== 'undefined' && S && S.settings && S.settings.dayStartH != null ? S.settings.dayStartH : 9;
  if (now.getHours() >= st || typeof S === 'undefined' || !S) return cal;
  const b = S.body || {}, prev = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  return (b.wake || {})[cal] || (b.bed || {})[prev] ? cal : prev;
};
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return iso(d); };
const monday = s => { const d = parseDay(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
const r0 = n => Math.round(n || 0);
const r1 = n => Math.round((n || 0) * 10) / 10;
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const fmtDay = s => parseDay(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const DOW = s => parseDay(s).toLocaleDateString('en-GB', { weekday: 'short' });
const hm = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const eur = n => '€' + (n || 0).toFixed(2);

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2000);
}

// ---------- constants ----------
const SLOTS = [
  { id: 'Pre-workout', time: '08:15', main: false },
  { id: 'Breakfast', time: '10:00', main: true },
  { id: 'Lunch', time: '14:00', main: true },
  { id: 'Snack', time: '18:00', main: false },
  { id: 'Dinner', time: '21:00', main: true },
];
const SLOT_IDS = SLOTS.map(s => s.id);
const PLAN_SLOTS = ['Breakfast', 'Lunch', 'Dinner'];
// unplanned eating: logged with a reason so patterns can be spotted (no guilt, just info)
const UNPL = 'Unplanned';
const SKIP = [['full', 'Still full'], ['nothungry', 'Not hungry'], ['busy', 'Busy / not a good time'], ['asleep', '😴 Still asleep']];
const skipOf = (d, slot) => ((S.day[d] || {}).skip || {})[slot];
function skipDialog(slot) {
  const body = dialog(`<h2>Skip ${slot.toLowerCase()}?</h2><p class="muted small">Why? It helps spot patterns.</p>
    <div class="chips">${SKIP.map(([k, l]) => `<button class="chip" data-sk="${k}">${l}</button>`).join('')}</div>`, null);
  $$('[data-sk]', body).forEach(b => b.onclick = e => { e.preventDefault(); const dd = S.day[UI.day] ||= {}; (dd.skip ||= {})[slot] = b.dataset.sk; save(); closeDlg(); render(); toast('Skipped'); });
}
const WHY = [['offered', 'Someone offered'], ['road', 'On the go'], ['badday', 'Bad day'], ['craving', 'Craving'], ['social', 'Social'], ['bored', 'Bored'], ['hungry', 'Too hungry']];
const WHY_TIP = {
  offered: 'Saying "I just ate, thank you" or taking half is fine.',
  road: 'Keep a shake or protein bar in your bag for these days.',
  badday: 'Bad days happen. Check sleep, stress and where you are in your cycle. Tomorrow is a normal day.',
  craving: 'Put a small planned treat on a card so it is part of the plan.',
  social: 'Look at the menu before you go and pick the protein option.',
  bored: 'Try water or a short walk first, then see if you are still hungry.',
  hungry: 'Too long between meals. Keep gaps under 5 hours and make the meal before more filling.',
};
const UNPL_PRESETS = ['Slice of cake', 'Donut', 'Cinnamon bun', 'Chocolate bar', 'Crisps', 'Biscuits', 'Burger', 'Pizza', 'Flavoured latte', 'Glass of wine', 'Ice cream'].map(n => [n]);
const CARD_TYPES = ['Pre-workout', 'Breakfast', 'Meal', 'Snack', 'Extra', 'Dessert'];
const JONAS_ONLY = ['Extra', 'Dessert'];
// cook days with time for 60+ min cards (Tue WFH, Thu evening)
const LONG_DAYS = [2, 4];
// Meal cards can be cooked for lunch or dinner. Older Lunch/Dinner cards become Meal.
const cardType = slot => ['Lunch', 'Dinner'].includes(slot) ? 'Meal' : slot;
const isMeal = c => c && c.slot === 'Meal';
function migrateCards() { for (const c of S.cards) c.slot = cardType(c.slot); for (const k of ['Lunch', 'Dinner']) delete S.settings.fixed[k]; }
const PLACES = ['Fridge', 'Freezer', 'Cupboard', 'Spice rack', 'Household'];
const SHOPS = ['Lidl', 'IKI', 'Maxima', 'Other'];
const FULL = [['finished', 'Finished'], ['left', 'Left some'], ['toofull', 'Too full'], ['hungry', 'Still hungry']];
const slotAt = (h, m = 0) => { const t = h * 60 + m; let s = SLOTS[0].id; for (const x of SLOTS) { const [a, b] = x.time.split(':').map(Number); if (t >= a * 60 + b - 60) s = x.id; } return s; };
const nowSlot = () => { const d = new Date(); return slotAt(d.getHours(), d.getMinutes()); };

// ---------- data ----------
const KEY = 'organiser.v2';
function blank() {
  return {
    v: 2,
    settings: {
      kcal: 1750, p: 132, c: 158, f: 66, fib: 30, water: 12,
      portionStart: 400, gapH: 6, minP: 20,
      partnerDinner: 900, partnerLunch: 800,
      sheetUrl: '', sheetSeen: '', offLT: true,
      fixed: {}, // slot -> card id (Pre-workout, Snack)
    },
    foods: [], cards: [], plan: {}, pantry: {}, bought: {},
    log: {}, day: {}, recent: [], dataUpdated: '',
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { S = null; }
const firstRun = !S;
S = Object.assign(blank(), S || {});
S.settings = Object.assign(blank().settings, S.settings);
// names shown in the app come from your private data (Settings > Paste data), never from the public code
const PN = () => S.settings.partner || 'Partner', MN = () => S.settings.me || 'Me';
// older data used a person's name in field names and labels: rename them to neutral ones (partner, PT). Safe to run again.
function neutralNames() {
  const st = S.settings, m = Object.keys(st).map(k => /^([a-z]+)Lunch$/.exec(k)).find(x => x && x[1] !== 'partner');
  if (S.neutralV1 && !m) return;
  const pre = m && m[1], Pre = pre && pre[0].toUpperCase() + pre.slice(1);
  if (pre) {
    for (const s of ['Lunch', 'Dinner']) if (pre + s in st) { st['partner' + s] = st[pre + s]; delete st[pre + s]; }
    for (const c of S.cards || []) for (const [a, b] of [[pre, 'partner'], [pre + 'Kcal', 'partnerKcal']]) if (a in c) { c[b] = c[a]; delete c[a]; }
  }
  const fix = v => typeof v !== 'string' || v.startsWith('data:') ? v : /^PT (with [A-Z][a-z]+|\([A-Z][a-z]+\))$/.test(v) ? 'PT' : Pre && v === Pre + ' snacks' ? 'Partner snacks' : v;
  const walk = o => { if (!o || typeof o !== 'object') return o;
    if (Array.isArray(o)) { o.forEach((x, i) => { o[i] = typeof x === 'object' ? walk(x) : fix(x); }); return o; }
    for (const k of Object.keys(o)) { const v = typeof o[k] === 'object' ? walk(o[k]) : fix(o[k]), nk = fix(k); if (nk !== k) delete o[k]; o[nk] = v; }
    return o; };
  walk(S); S.neutralV1 = 1; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
}
neutralNames();
// private data Claude sends: { kind:'organiser-private', names:{ me, partner }, prices:{ foodKey: EUR per pack } }
function importPrivate(d) {
  if (d.names) { if (d.names.me) S.settings.me = d.names.me; if (d.names.partner) S.settings.partner = d.names.partner; }
  let n = 0; for (const f of S.foods) if (d.prices && f.key in d.prices) { f.price = +d.prices[f.key]; n++; }
  save(); return n;
}
// the browser gives the app about 5 MB. If a save doesn't fit (usually too many big photos), say so loudly
// instead of failing silently, and shrink the photos so the next save fits.
let saveWarned = 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); S._saveFail = false; }
  catch (e) { if (Date.now() - saveWarned > 8000) { saveWarned = Date.now(); toast('⚠️ Not saved: the app\'s phone storage is full. Shrinking photos…'); } squeezePhotos(true); } };
const storeSize = () => (localStorage.getItem(KEY) || '').length;
// re-compress vision board photos (smaller + lighter JPEG). Runs once when storage is getting full, or after a failed save.
let squeezing = false;
async function squeezePhotos(retrySave) {
  if (squeezing) return; squeezing = true;
  const re = src => new Promise(ok => { if (!src || !src.startsWith('data:image')) return ok(src); const img = new Image();
    img.onload = () => { const k = Math.min(1, 560 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const out = c.toDataURL('image/jpeg', .6); ok(out.length < src.length ? out : src); };
    img.onerror = () => ok(src); img.src = src; });
  try { for (const x of (S.goals || {}).board || []) { x.img = await re(x.img); if (x.mine) x.mine = await re(x.mine); }
    S.photosSqueezed = 1; localStorage.setItem(KEY, JSON.stringify(S)); if (retrySave) toast('Saved ✓ (photos made smaller)'); }
  catch { toast('⚠️ Still full. Archive or remove a few vision board photos.'); }
  squeezing = false;
}
// another open copy of the app (second tab, or the home-screen app + a browser tab) may have saved newer data:
// always pick that up before showing or changing anything, so an old copy can't overwrite it
function reloadS() { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x) { S = Object.assign(blank(), x); S.settings = Object.assign(blank().settings, S.settings); neutralNames(); } } catch {} }
// another open copy of the app saved. If a dialog is open here, wait: reloading now would swap the data under the
// dialog, so its Save would change a copy that's thrown away (that's how Settings "didn't save" with 3 tabs open).
let reloadLater = false;
addEventListener('storage', e => { if (e.key !== KEY) return; if ($('#dlg').open) { reloadLater = true; return; } reloadS(); render(); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

const foodById = id => S.foods.find(f => f.id === id);
const cardById = id => S.cards.find(c => c.id === id);
const macroFor = (food, g) => ({ kcal: food.kcal * g / 100, p: food.p * g / 100, c: food.c * g / 100, f: food.f * g / 100, fib: (food.fib || 0) * g / 100 });
const sumM = list => list.reduce((a, x) => ({ kcal: a.kcal + (x.kcal || 0), p: a.p + (x.p || 0), c: a.c + (x.c || 0), f: a.f + (x.f || 0), fib: a.fib + (x.fib || 0) }), { kcal: 0, p: 0, c: 0, f: 0, fib: 0 });
const itemsTotals = items => sumM(items.map(i => { const f = foodById(i.foodId); return f ? macroFor(f, i.g) : {}; }));
// Plate card: items = your portion, each part weighed. Batch card (pie, soup): items = the WHOLE recipe,
// batch = { serv, cookedG, left }: one serving = your portion; left = servings in the fridge/freezer.
const isBatch = c => !!(c && c.batch && c.batch.serv > 0);
// Split plate card: each item may have a part (meat, greens, carb, sauce). Carb and sauce go to your partner only,
// so your portion = the untagged + meat + greens items, and your partner's portion = every item, scaled to his kcal.
const PARTS = { meat: '🥩 Meat', greens: '🥦 Greens', carb: '🍚 Carb · J', sauce: '🥫 Sauce · J' };
const mine = i => !i.part || i.part === 'meat' || i.part === 'greens';
const isSplit = c => !isBatch(c) && (c.items || []).some(i => !mine(i));
const myItems = c => isBatch(c) ? c.items.map(i => ({ foodId: i.foodId, g: i.g / c.batch.serv })) : isSplit(c) ? c.items.filter(mine) : c.items;
// grams to cook for `me` of your portions and `j` your partner portions (j counts whole-plate portions)
// first guess of a food's part from its name (you check it on the card)
const PART_RE = [['meat', /chicken|beef|pork|lamb|turkey|salmon|tuna|fish|sausage|chorizo|bacon|ham\b|mince|brisket|egg|prawn|shrimp|steak|chop/],
  ['carb', /rice|potato|pasta|noodle|tortilla|wrap|bread|pastry|puff|couscous|bulgur|quinoa|buckwheat|orzo|gnocchi|chickpea|bean|lentil|corn|crumb|bun|pita/],
  ['sauce', /oil|butter|honey|mustard|mayo|hellmann|sauce|paste|pesto|gochujang|soy|cream|yog|milk|cheese|parmesan|feta|gouda|cottage|avocado|salsa|chipotle|pur[eé]e|flour|sugar|syrup|vinegar|dressing|hummus/],
  ['greens', /broccoli|cucumber|cabbage|pea|tomato|pepper|mushroom|asparagus|sprout|lettuce|spinach|carrot|beet|courgette|zucchini|kale|rocket|cauliflower|celery|leek|green/]];
const guessPart = f => { const n = ((f && (f.name + ' ' + (f.key || ''))) || '').toLowerCase(); const m = PART_RE.find(([, re]) => re.test(n)); return m ? m[0] : ''; };
// once (2 Dec 2026): tag the partner meal cards so your portion is meat + greens and carb + sauce go to your partner.
// Soups and stews stay whole.
function cardPartsV1() {
  if (S.cardPartsV1) return;
  for (const c of S.cards) { if (c.slot !== 'Meal' || !c.partner || isBatch(c) || /soup|borscht|stew/i.test(c.name) || c.items.some(i => i.part)) continue;
    for (const i of c.items) { const p = guessPart(foodById(i.foodId)); if (p) i.part = p; }
    if (!c.items.some(mine) || !c.items.some(i => !mine(i))) c.items.forEach(i => delete i.part); }
  S.cardPartsV1 = 1; save();
}
const scaledItems = (c, me, j) => c.items.map(i => ({ foodId: i.foodId, g: i.g * ((mine(i) ? me : 0) + j) }));
const cardTotals = c => itemsTotals(myItems(c));
const cardGrams = c => isBatch(c) && c.batch.cookedG ? c.batch.cookedG / c.batch.serv : myItems(c).reduce((a, i) => a + i.g, 0);
const amountText = (food, g) => food && food.unit && food.unitG && g % food.unitG === 0 ? `${g / food.unitG} ${food.unit}` : `${r0(g)} g`;

// merge Claude-maintained food list (foods + prices)
async function syncFoodData() {
  try {
    const r = await fetch('data/foods.json', { cache: 'no-cache' }); if (!r.ok) return;
    const j = await r.json();
    if (j.updated === S.dataUpdated && S.foods.length) return;
    for (const src of j.foods || []) {
      let f = S.foods.find(x => x.key === src.key) || (src.barcode && S.foods.find(x => x.barcode === src.barcode));
      if (!f) { f = { id: uid(), kind: 'food' }; S.foods.push(f); }
      const keepMacros = f.edited;
      for (const [k, v] of Object.entries(src)) {
        if (keepMacros && ['name', 'sname', 'kcal', 'p', 'c', 'f', 'fib', 'unit', 'unitG', 'su', 'suG'].includes(k)) continue;
        f[k] = v;
      }
      // regular buys from receipts go into the pantry once (then you manage them)
      S.pantryAdded ||= {};
      if (src.pantry && !S.pantryAdded[src.key]) { S.pantryAdded[src.key] = 1; if (!S.pantry[f.id]) S.pantry[f.id] = { place: f.place || 'Cupboard', qty: defaultQty(f), have: true }; }
    }
    // foods I've retired (merged into another): hide them and take them out of the pantry
      for (const k of j.removed || []) { const o = S.foods.find(x => x.key === k); if (o) { o.hidden = true; o.regular = false; delete S.pantry[o.id]; } }
    S.regulars = j.regulars || [];
    S.dataUpdated = j.updated; save();
    if (firstRun) seedCards();
    // cards Claude adds for you: added once by key, never overwrite a card with the same name
    S.cardsAdded ||= {};
    for (const c of j.cards || []) { if (S.cardsAdded[c.key]) continue; S.cardsAdded[c.key] = 1; if (!S.cards.some(x => x.name.toLowerCase() === c.name.toLowerCase())) importCards([c]); }
    prepCards(); cardsIntoPantry(); save();
    render();
  } catch {}
}
function seedCards() {
  if (S.cards.length) return;
  const k = key => (S.foods.find(f => f.key === key) || {}).id;
  const mk = (name, slot, items, stars = 4, extra = {}) => { const c = Object.assign({ id: uid(), name, slot, items: items.filter(i => i.foodId), stars }, extra); S.cards.push(c); return c; };
  const pre = mk('Banana', 'Pre-workout', [{ foodId: k('banana'), g: 120 }]);
  const snk = mk('Protein shake', 'Snack', [{ foodId: k('shake'), g: 30 }, { foodId: k('milk'), g: 250 }]);
  mk('Buckwheat breakfast bowl', 'Breakfast', [{ foodId: k('buckwheat'), g: 120 }, { foodId: k('coconut-yog'), g: 200 }, { foodId: k('nut-mix'), g: 20 }, { foodId: k('raspberries'), g: 80 }, { foodId: k('honey'), g: 7 }], 5, { note: 'Locked breakfast. Never swap.' });
  mk('Eggs, peas & parmesan', 'Snack', [{ foodId: k('egg'), g: 100 }, { foodId: k('peas'), g: 80 }, { foodId: k('parmesan'), g: 10 }], 4);
  mk('Chicken thigh soup', 'Dinner', [{ foodId: k('chicken-thigh'), g: 150 }, { foodId: k('napa'), g: 150 }, { foodId: k('ginger'), g: 5 }, { foodId: k('garlic'), g: 5 }, { foodId: k('gochujang'), g: 10 }, { foodId: k('soy-sauce'), g: 10 }], 4, { partner: true });
  S.settings.fixed = { 'Pre-workout': pre.id, Snack: snk.id };
  migrateCards(); save();
}

// ---------- learned portion size ----------
// Used only for the "over your comfortable X g" note. Starts at your setting.
// Learns from Finished / Too full taps on main meals (breakfast, lunch, dinner) in the last 21 days, skipping
// PMS and period days. Finished meals can raise it; it only drops after 2+ Too full meals (to just under the smaller one).
function portionTaps() {
  const out = [], from = addDays(today(), -21);
  for (const [d, dd] of Object.entries(S.day)) { if (d < from) continue;
    for (const [slot, v] of Object.entries(dd.full || {})) { if (!PLAN_SLOTS.includes(slot) || !['finished', 'toofull'].includes(v)) continue;
      const g = (S.log[d] || []).filter(e => e.slot === slot).reduce((a, e) => a + (e.g || 0), 0); if (!g) continue;
      const ci = S.body ? cycleInfo(d) : null, skip = isPMS(d) || (ci && ci.onPeriod);
      out.push({ d, slot, v, g, skip }); } }
  return out.sort((a, b) => a.d < b.d ? 1 : -1);
}
function portionLimit() {
  const taps = portionTaps().filter(x => !x.skip), fin = taps.filter(x => x.v === 'finished').map(x => x.g).sort((a, b) => a - b), full = taps.filter(x => x.v === 'toofull').map(x => x.g).sort((a, b) => a - b);
  let g = Math.max(S.settings.portionStart, fin.length >= 3 ? fin[Math.floor(fin.length * 0.75)] : 0);
  if (full.length >= 2) g = Math.min(g, full[1] - 10);
  return { g: Math.max(120, r0(g)), learned: fin.length >= 3 || full.length >= 2, n: taps.length };
}

// ---------- UI ----------
// on Sat/Sun you plan the coming week, so Plan/Shop open on next week
const planWeek = () => [0, 6].includes(new Date().getDay()) ? addDays(monday(today()), 7) : monday(today());
const UI = { tab: 'today', day: today(), food: 'log', home: 'tasks', body: 'body', week: planWeek(), search: '' };
const TITLES = { goals: 'Goals', train: 'Train', body: 'Body', today: 'Today', log: 'Log', plan: 'Plan', cards: 'Meal cards', tasks: 'Chores', laundry: 'Regular household', plants: 'Plants', pantry: 'Pantry', shop: 'Shopping', beauty: 'Beauty' };
const VIEWS = {}, BIND = {};
// bottom tabs with sub-pages (the segmented bar at the top): Food = log/plan/cards, Household = chores/pantry/shop
const SUBTABS = { food: ['log', 'plan', 'cards'], home: ['tasks', 'laundry', 'plants', 'pantry', 'shop'], body: ['body', 'train', 'beauty'] };
const SUB_LABELS = { log: 'Log', plan: 'Plan', cards: 'Cards', tasks: 'Chores', laundry: 'Regulars', plants: 'Plants', pantry: 'Pantry', shop: 'Shop', body: 'Body', train: 'Train', beauty: 'Beauty' };
function render() {
  applyTheme(); if (UI.tab === 'train') { UI.tab = 'body'; UI.body = 'train'; }
  const sub = SUBTABS[UI.tab], view = sub ? UI[UI.tab] : UI.tab;
  $('#title').textContent = TITLES[view];
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
  const seg = sub ? `<div class="seg">${sub.map(t => `<button data-seg="${t}" class="${view === t ? 'on' : ''}">${SUB_LABELS[t]}</button>`).join('')}</div>` : '';
  const v = $('#view'); v.innerHTML = seg + VIEWS[view](); BIND[view] && BIND[view](v); pxEmoji(v);
  $$('[data-seg]', v).forEach(b => b.onclick = () => { UI[UI.tab] = b.dataset.seg; render(); scrollTo(0, 0); });
  if (S.alerts && S.alerts.topic) alertSoon();
}
const go = tab => { for (const [k, l] of Object.entries(SUBTABS)) if (l.includes(tab)) { UI[k] = tab; tab = k; } UI.tab = tab; render(); scrollTo(0, 0); };
$$('.tabs button').forEach(b => b.onclick = () => go(b.dataset.tab));
$('#btnSettings').onclick = () => openSettings();

function dialog(html, onOk, okLabel = 'Save') {
  const d = $('#dlg'), body = $('#dlgBody');
  if (d.open) { d.onclose && d.onclose(); d.onclose = null; d.close(); }
  setTimeout(() => pxEmoji(body), 0);
  body.innerHTML = html + `<div class="dlg-actions"><button value="cancel" class="ghost">${onOk ? 'Cancel' : 'Close'}</button>${onOk ? `<button value="ok" class="primary">${okLabel}</button>` : ''}</div>`;
  d.onclose = null;
  body.onsubmit = e => {
    if (e.submitter && e.submitter.value === 'ok' && onOk) {
      if (onOk(body) === false) { e.preventDefault(); return; }
      reloadLater = false; save(); render();
    }
  };
  d.showModal(); return body;
}
const closeDlg = () => $('#dlg').open && $('#dlg').close();
// a search box inside a dialog: Enter / the keyboard's search key only hides the keyboard, it must not close the dialog
const noEnterSubmit = inp => inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
$('#dlg').addEventListener('close', () => { if (reloadLater) { reloadLater = false; reloadS(); render(); } });
// Enter / Go on the phone keyboard only closes the keyboard. (It used to press the first button in the window,
// which could be an ingredient's ✕, so entries vanished while typing.)
$('#dlgBody').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });
// the phone's back swipe doesn't throw away a window you're filling in: use Cancel to leave it
$('#dlg').addEventListener('cancel', e => { if ($('#dlgBody input:not([type=checkbox]):not([type=time]), #dlgBody textarea')) e.preventDefault(); });
// the field you tap scrolls into view above the keyboard
$('#dlgBody').addEventListener('focusin', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300); });
function confirmInline(btn) { if (btn.dataset.sure) return true; btn.dataset.sure = 1; btn.textContent = 'Tap again to confirm'; return false; }
function dayBar() {
  return `<div class="row daybar"><button class="mini" data-day="-1">‹</button><div class="grow center">${UI.day === today() ? 'Today · ' : ''}${fmtDay(UI.day)}</div><button class="mini" data-day="1">›</button></div>`;
}
const bindDayBar = v => $$('[data-day]', v).forEach(b => b.onclick = () => { UI.day = addDays(UI.day, +b.dataset.day); render(); });
const stars = n => `<span class="stars">${'★'.repeat(n || 0)}<i>${'★'.repeat(5 - (n || 0))}</i></span>`;

// ---------- warnings ----------
function lastAte() {
  let t = 0;
  for (const d of [today(), addDays(today(), -1)]) for (const e of S.log[d] || []) if (e.at > t) t = e.at;
  return t;
}
// each note says where it shows: 'today' (Today screen) or 'log' (Food › Log). Weekly patterns (busy skips,
// unplanned habits) are in the weekly report, and the freezer reminder is a chore (tasks.js).
// the day starts at 09:00 (Settings), or earlier when you tap I'm up. Before that, Today stays quiet:
// no chores, beauty reminders or Today warnings just because the clock passed midnight.
const dayStarted = () => today() !== calToday() || new Date().getHours() >= (S.settings.dayStartH ?? 9) || !!((S.body || {}).wake || {})[today()];
function warnings(day, where = 'today') {
  if (day !== today() || onHoliday(day)) return [];
  const s = S.settings, out = [], h = new Date().getHours(), push = out.push.bind(out);
  out.push = (x, place = 'log') => push(Object.assign(x, { place }));
  const last = lastAte();
  if (h >= 7 && h < 23) {
    const gap = last ? (Date.now() - last) / 36e5 : null;
    if (gap != null && gap >= s.gapH) out.push(['warn', `It's been ${Math.floor(gap)} hours since you last ate. Have something small, even a shake.`]);
  }
  const tot = sumM(S.log[day] || []);
  const passed = SLOTS.filter(x => { const [a, b] = x.time.split(':').map(Number); return h * 60 + new Date().getMinutes() >= a * 60 + b + 30; }).length;
  if (h >= 15 && tot.p < s.p * (passed / SLOTS.length) * 0.8) out.push(['warn', `Protein is behind: ${r0(tot.p)} of ${s.p} g. Pick a protein-rich meal next.`]);
  if (typeof plan27Warns === 'function') plan27Warns(day, tot, h).forEach(x => out.push(x));
  // skipped meals: today, and a 'busy' pattern over 7 days
  const sk = (S.day[day] || {}).skip || {}, skMain = Object.keys(sk).filter(x => PLAN_SLOTS.includes(x));
  if (skMain.length >= 2) out.push(['warn', `${skMain.length} meals skipped today. Have a shake or a small protein snack so you don't end up too hungry later.`]);
  // unplanned eating: today's total, then patterns over the last 7 days
  const un = (S.log[day] || []).filter(e => e.slot === UNPL), unK = sumM(un).kcal;
  if (unK >= 250) out.push(['info', `${r0(unK)} kcal unplanned today. No need to skip meals: keep the next one protein-first and a bit lighter.`]);
  if (un.length) { const w = un[un.length - 1].why; if (w && WHY_TIP[w]) out.push(['info', WHY_TIP[w]]); }
  // cycle: appetite pattern (from the Body tab)
  const ct = S.body && cycleTip(cycleInfo(day)); if (ct) out.push(['info', ct], 'today');
  const sw = S.body && sleepWarning(day); if (sw) out.push(['warn', sw], 'today');
  if (S.body && !(moodForecast(day) || []).some(m => m.k === 'glow')) { const soon = [1, 2].find(n => (moodForecast(addDays(day, n)) || []).some(m => m.k === 'glow'));
    if (soon) out.push(['info', `🖤 Your glow days start ${soon === 1 ? 'tomorrow' : DOW(addDays(day, soon))}. Save something bold for them: the date, the haircut, the hard conversation.`], 'today'); }
  if (S.body) for (const m of moodForecast(day) || []) out.push([m.k === 'stab' ? 'warn' : 'info', `${m.k === 'stab' ? '🔪' : '✨'} <b>${m.msg}</b> <span class="muted small">${m.k === 'stab' ? 'Stab-a-bitch' : 'GLOWING'} forecast · ${m.why}</span>`], 'today');
  // freezer: things to take out tonight for tomorrow
  for (const [k, t, place] of energyNotes(day)) out.push([k, t], place);
  const gw = goalsTodayWarn(); if (gw) out.push(['warn', gw], 'today');
  return out.filter(x => x.place === where && !(where === 'today' && day === today() && !dayStarted()));
}
function freezerFor(day) {
  const names = new Set();
  for (const slot of PLAN_SLOTS) for (const c of mealCards(day, slot)) {
    if (isCooked(day, slot)) continue;
    for (const i of c.items) { const f = foodById(i.foodId); const pi = f && S.pantry[pid(f.id)]; if (pi && pi.place === 'Freezer' && pantryHas(f.id)) names.add(f.name); }
  }
  return [...names];
}

// ---------- TODAY ----------
function bars(tot, d = UI.day) {
  const s = Object.assign({}, S.settings, { kcal: kcalFor(d) }), burned = burnedOn(d);
  const bar = (label, val, target, unit) => `<div><div class="muted small">${label}</div><div><b>${r0(val)}</b><span class="muted small"> / ${r0(target)}${unit}</span></div><div class="bar ${val > target * 1.08 && label !== 'Protein' && label !== 'Fibre' ? 'over' : ''}"><i style="width:${Math.min(100, target ? val / target * 100 : 0)}%"></i></div></div>`;
  const left = s.kcal - tot.kcal;
  return `<div class="big">${r0(Math.abs(left))}</div><div class="muted">${left >= 0 ? 'kcal left' : 'kcal over'} · ${r0(tot.kcal)} of ${s.kcal} eaten${burned ? ` · <span class="fire">🔥</span> ${r0(burned)} burned` : ''}</div>${isPMS(d) ? `<div class="muted small">🩸 PMS week: +${PMS_EXTRA} kcal, best spent on protein and fibre</div>` : ''}
    <div class="bar ${left < 0 ? 'over' : ''}"><i style="width:${Math.min(100, tot.kcal / s.kcal * 100)}%"></i></div>
    <div class="macros">${bar('Protein', tot.p, s.p, 'g')}${s.c ? bar('Carbs', tot.c, s.c, 'g') : ''}${s.f ? bar('Fat', tot.f, s.f, 'g') : ''}${bar('Fibre', tot.fib, s.fib, 'g')}</div>`;
}
function barsLine(tot, d = UI.day) {
  const s = Object.assign({}, S.settings, { kcal: kcalFor(d) }), left = s.kcal - tot.kcal;
  const m = (l, v, t) => `<span class="${v >= t * .9 ? 'good' : ''}">${l} ${r0(v)}/${r0(t)}</span>`;
  return `<div class="row"><div class="grow"><b>${r0(Math.abs(left))}</b> <span class="muted small">${left >= 0 ? 'kcal left' : 'kcal over'}</span></div><span class="muted">›</span></div>
    <div class="bar ${left < 0 ? 'over' : ''}"><i style="width:${Math.min(100, tot.kcal / s.kcal * 100)}%"></i></div>
    <div class="muted small macroline">${m('P', tot.p, s.p)} · ${s.c ? m('C', tot.c, s.c) + ' · ' : ''}${s.f ? m('F', tot.f, s.f) + ' · ' : ''}${m('Fib', tot.fib, s.fib)}</div>`;
}
function waterRow(day) {
  const w = (S.day[day] || {}).water || 0, n = S.settings.water, gl = S.settings.glassMl || 250;
  const bc = S.settings.bottleCups || 4, bt = (S.day[day] || {}).bottle || 0, sips = ((S.day[day] || {}).sips || []).length;
  return `<div class="row"><div class="grow"><div class="muted small">Water · ${gl / 1000} L a tap · goal ${(S.settings.waterMl || n * gl) / 1000} L</div><div class="drops">${Array.from({ length: n }, (_, i) => `<button class="drop ${i < w ? 'on' : ''}" data-w="${i + 1}" aria-label="glass ${i + 1}"></button>`).join('')}</div></div><b>${r1(w * gl / 1000)} L</b></div>
    <div class="row gap bottlerow"><button class="mini" data-sip>💧 I'm sipping</button><button class="mini primary" data-bottle>Bottle empty</button><span class="grow"></span><button class="mini ghost" data-bsize title="Bottle size"><span class="bottlebar">${Array.from({ length: bc }, (_, i) => `<i class="${i < bt ? 'on' : ''}"></i>`).join('')}</span></button></div>
    ${sips ? `<div class="muted small">${sips} sip${sips > 1 ? 's' : ''} today · last ${hm(((S.day[day] || {}).sips || []).slice(-1)[0])}</div>` : ''}`;
}
// bottle drinking: each "I'm sipping" fills one step of the bottle bar only (glasses stay as they are);
// "Bottle empty" adds the whole bottle to the glasses and resets the bar. Glass taps are separate glasses.
// The water reminder counts from the last sip.
function bottleTap(kind) {
  const dd = S.day[UI.day] ||= {}, bc = S.settings.bottleCups || 4, bt = dd.bottle || 0; dd.waterAt = Date.now();
  if (kind === 'sip') { (dd.sips ||= []).push(Date.now()); if (bt < bc) dd.bottle = bt + 1; save(); render(); toast('💧 Sip logged'); return; }
  dd.water = (dd.water || 0) + bc; dd.bottle = 0; save(); render(); toast(`Bottle done ✓ +${bc} glass${bc > 1 ? 'es' : ''}`);
}
const bindWater = v => { $$('[data-w]', v).forEach(b => b.onclick = () => { const dd = S.day[UI.day] ||= {}; const n = +b.dataset.w; dd.water = dd.water === n ? n - 1 : n; dd.waterAt = Date.now(); save(); render(); });
  $$('[data-sip]', v).forEach(b => b.onclick = () => bottleTap('sip')); $$('[data-bottle]', v).forEach(b => b.onclick = () => bottleTap('empty'));
  $$('[data-bsize]', v).forEach(b => b.onclick = () => dialog(`<h2>Your bottle</h2><label>How many cups (${(S.settings.glassMl || 250) / 1000} L each) fill it?</label><input name="bc" inputmode="numeric" value="${S.settings.bottleCups || 4}">`, f => { const n = Math.round(num(f.bc.value)); if (!(n > 0)) return false; S.settings.bottleCups = n; })); };
function nextMeal() {
  const d = today(), cur = nowSlot(), idx = SLOT_IDS.indexOf(cur);
  for (const slot of SLOT_IDS.slice(idx)) {
    if ((S.log[d] || []).some(e => e.slot === slot) || skipOf(d, slot)) continue;
    const c = plannedCard(d, slot);
    return { slot, card: c };
  }
  return null;
}
const plannedCard = (d, slot) => cardById(Object.keys((((S.plan[d] || {}).packed) || {})[slot] || {})[0]) || myCards(d, slot)[0] || null; // packed food first

// ---------- BODY ----------
// S.body = { weights:{day:kg}, meas:{day:{waist,hips}}, start, periods:[{start,end}], sym:{day:{dis,mood}}, vit:{day:{id:true}}, vitSlots, smoke:{since,best,slips}, coffee:{day:n}, alcohol:{day:n} }
const DIS = [['clear', 'Clear', '#cfe8ef'], ['white', 'White / creamy', '#f3ecd9'], ['paleyellow', 'Pale yellow', '#f2e39b'], ['yellowgreen', 'Yellow-green', '#b9c96a'], ['pink', 'Pink', '#f2a7b8'], ['brown', 'Red / brown', '#8a3b2e'], ['grey', 'Grey', '#8b939a']];
const MOODS = [['muggle', '🧙 Muggle', ''], ['glow', '✨ GLOWING', '#e6c48a'], ['vibes', '🎀 Good vibes', '#f4a7c4'], ['low', '☁️ Low mood', '#7fb3ff'], ['stab', '🔪 Stab a bitch', '#ff7a66']];
const moodOf = s => s && (s.mood === true ? 'low' : s.mood || '');
// a day that ends with no mood logged counts as 🧙 Muggle (from the first day you ever logged a mood)
function moodFill() {
  const sym = B().sym, first = Object.keys(sym).filter(d => moodOf(sym[d])).sort()[0]; if (!first) return;
  const y = addDays(today(), -1); let n = 0;
  for (let d = first; d <= y && n < 400; d = addDays(d, 1), n++) { const x = sym[d] ||= {}; if (!moodOf(x)) { x.mood = 'muggle'; x.autoMood = 1; } }
}
const B = () => { const b = S.body ||= {}; for (const [k, v] of Object.entries({ weights: {}, meas: {}, periods: [], sym: {}, vit: {}, vitSlots: [], coffee: {}, alcohol: {} })) b[k] ||= v; return b; };
// starting Body data (health history) is NOT in the public repo: it comes in as a private file via Settings → Restore
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
// cycle: day number, average length (last 6 normal cycles), next start, phase
function cycleInfo(d = today()) {
  const ps = B().periods.filter(p => p.start <= d).sort((a, b) => a.start.localeCompare(b.start)); if (!ps.length) return null;
  const lens = ps.slice(1).map((p, i) => daysBetween(ps[i].start, p.start)).filter(n => n >= 21 && n <= 45).slice(-6);
  const avg = lens.length ? Math.round(lens.reduce((a, x) => a + x, 0) / lens.length) : 32;
  const last = ps[ps.length - 1], day = daysBetween(last.start, d) + 1, next = addDays(last.start, avg), toNext = daysBetween(d, next);
  const onPeriod = last.end ? d <= last.end : day <= 6;
  const phase = onPeriod ? 'Period' : toNext <= 7 ? 'PMS week' : day <= 13 ? 'Follicular' : Math.abs(toNext - 14) <= 1 ? 'Ovulation' : 'Luteal';
  return { day, avg, next, toNext, phase, last, onPeriod };
}
// appetite pattern me described: hungry the week before, little appetite the week after it starts
function cycleTip(ci) {
  if (!ci) return '';
  if (ci.phase === 'PMS week') return 'PMS week: hunger goes up. Make portions bigger on protein and fibre, and plan a treat so it isn\'t unplanned.';
  if (ci.day <= 7) return 'Period week: appetite is usually low. Shakes, soups and yoghurt count. Small liquid meals beat skipping.';
  return '';
}
// mood forecast: works on "days before the next period" (the luteal phase is steady even when cycles vary 30-37 days).
// Learns from your own logs once a mood shows up at the same point in 2+ cycles; until then uses the usual pattern.
const MOOD_MSG = {
  stab: ['Time to disappear into the forest 🌲', 'Try not to commit a felony today 🔪', 'Protect your peace. And everyone else\'s.', 'Snacks ready, people at arm\'s length 🐍', 'Today you are the storm. Warn the villagers.'],
  glow: ['Let\'s go find a sugar daddy ✨', 'Time to go on a date 💋', 'Hair, skin, mood: main character day ✨', 'Take the selfie. Book the thing. Say yes.', 'Siren mode on 🧜‍♀️',
    // dark feminine: strong, unapologetic
    'You are not too much. They are not enough. 🖤', 'Walk in like you own the building. 🖤', 'Red lipstick. No explanations. 💄', 'Your energy is the dress code today 🌑',
    'Ask for the raise. Send the email. Take the room.', 'Soft voice, sharp edges. Use both 🗡️', 'Queen of the coven today. Broom optional 🌙', 'You set the price today. No discounts 🖤',
    'The moon is on your side. Make the move 🌕', 'Be the plot twist 🖤', 'Magnetic, mysterious, a little dangerous. Perfect 🐍', 'Say no without explaining. Say yes without apologising.',
    'Nobody tells you where to stand today 🌑', 'Glow like you know a secret. You do ✨', 'Let them stare. That\'s what it\'s for 🖤'],
};
function moodForecast(d = today()) {
  const ci = cycleInfo(d); if (!ci || ci.onPeriod) return null;
  const starts = B().periods.map(p => p.start).sort(), dbp = ci.toNext, out = [];
  for (const k of ['stab', 'glow']) {
    const hits = new Set();
    for (const [day, sy] of Object.entries(B().sym)) {
      if (moodOf(sy) !== k) continue;
      const nx = starts.find(x => x > day); if (!nx) continue;
      if (Math.abs(daysBetween(day, nx) - dbp) <= 1) hits.add(nx);
    }
    const learned = hits.size >= 2;
    const usual = k === 'stab' ? dbp >= 0 && dbp <= 5 : Math.abs(dbp - 14) <= 1;
    if (learned || usual) {
      const msgs = MOOD_MSG[k], h = [...d].reduce((a, c) => a + c.charCodeAt(0), 0);
      out.push({ k, msg: msgs[h % msgs.length], why: learned ? `you felt this at the same point in ${hits.size} past cycles` : k === 'stab' ? 'PMS days' : 'around ovulation' });
    }
  }
  return out;
}
const isPeriodDay = d => B().periods.some(p => d >= p.start && d <= (p.end || addDays(p.start, 4)));
const avgW = (to, n = 7) => { const v = Array.from({ length: n }, (_, i) => B().weights[addDays(to, -i)]).filter(x => x); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; };
function weightSpark() {
  const pts = Object.entries(B().weights).filter(([d]) => d >= addDays(today(), -59)).sort();
  if (pts.length < 2) return '';
  const ws = pts.map(p => p[1]), lo = Math.min(...ws) - .3, hi = Math.max(...ws) + .3, W = 300, H = 60, x0 = addDays(today(), -59);
  const xy = pts.map(([d, w]) => `${(daysBetween(x0, d) / 59 * W).toFixed(1)},${(H - (w - lo) / (hi - lo) * H).toFixed(1)}`);
  return `<svg viewBox="0 0 ${W} ${H + 4}" class="spark" preserveAspectRatio="none"><polyline points="${xy.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>${xy.map(p => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="2.5" fill="var(--accent)"/>`).join('')}</svg>`;
}
function heatmap() {
  const end = addDays(monday(today()), 6), start = addDays(end, -83), sym = B().sym, ps = B().periods.map(p => p.start);
  let cells = '';
  for (let i = 0; i < 84; i++) {
    const d = addDays(start, i), s = sym[d] || {}, dis = DIS.find(x => x[0] === s.dis), mo = MOODS.find(x => x[0] === moodOf(s));
    const bg = isPeriodDay(d) ? '#c9566a' : dis ? dis[2] : '';
    cells += `<i class="hm ${d > today() ? 'fut' : ''} ${d === today() ? 'now' : ''} ${mo && mo[2] ? 'mood' : ''} ${mo && mo[0] === 'muggle' ? 'mug' : ''}" style="${bg ? 'background:' + bg + ';' : ''}${mo && mo[2] ? '--mc:' + mo[2] : ''}" data-e="${mo && mo[2] ? mo[1].split(' ')[0] : ''}" title="${d}${ps.includes(d) ? ' · period started' : ''}${dis ? ' · ' + dis[1] : ''}${mo ? ' · ' + mo[1] : ''}"></i>`;
  }
  return `<div class="hmgrid">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<b>${x}</b>`).join('')}${cells}</div>
    <div class="muted small hmkey"><span><i class="hm" style="background:#c9566a"></i> period</span>${MOODS.filter(m => m[2]).map(m => `<span><i class="hm mood" data-e="${m[1].split(' ')[0]}"></i> ${m[1].replace(/^\S+ /, '')}</span>`).join('')}<span>colour = discharge</span></div>`;
}
const vitDue = (it, d) => !it.every || daysBetween(it.from || d, d) % it.every === 0;
// habits: each one can be adjusted (limit, note) and paused
const HAB_DEF = {
  smoke: { icon: '🚭', name: 'Smoke-free', note: '' },
  coffee: { icon: '☕', name: 'Coffee', per: 'day', limit: 1, note: 'before 12:00' },
  fairy: { icon: '🧚', name: 'Fairy dust', per: 'month', limit: 0, note: '' },
  alcohol: { icon: '🍷', name: 'Alcohol', per: 'week', limit: 0, note: 'birthdays & weddings only' },
};
const habCfg = k => Object.assign({}, HAB_DEF[k], (B().habits || {})[k] || {});
function habCount(k, d) {
  const o = B()[k] || {}, c = habCfg(k);
  if (c.per === 'month') return Object.entries(o).filter(([x]) => x.slice(0, 7) === d.slice(0, 7)).reduce((a, [, n]) => a + n, 0);
  if (c.per === 'week') return Array.from({ length: 7 }, (_, i) => o[addDays(d, -i)] || 0).reduce((a, x) => a + x, 0);
  return o[d] || 0;
}
function habitRows(d) {
  const b = B();
  return Object.keys(HAB_DEF).map(k => {
    const c = habCfg(k), head = `<button class="linkish plain" data-hcfg="${k}">${c.icon} ${esc(c.name)}</button>`;
    if (c.paused) return `<div class="row pslot paused"><div class="grow">${head}<div class="muted small">⏸ paused</div></div></div>`;
    if (k === 'smoke') { const smk = b.smoke, sf = smk ? daysBetween(smk.since, today()) : 0;
      const n = (b.smoked || {})[d] || 0, wk = Array.from({ length: 7 }, (_, i) => (b.smoked || {})[addDays(d, -i)] || 0).reduce((x, y) => x + y, 0);
      if (n) return `<div class="row pslot"><div class="grow">${head}<div class="muted small warnc">Slipped ${d === today() ? 'today' : 'this day'} · ${n} smoked${wk > n ? ` · ${wk} this week` : ''} · best ${smk.best || 0} days</div></div><button class="mini" data-smk="-1">−</button><span class="qty">${n}</span><button class="mini" data-smk="1">+</button></div>`;
      return `<div class="row pslot"><div class="grow">${head}<div class="muted small">${smk ? `${sf} day${sf === 1 ? '' : 's'} · best ${Math.max(smk.best || 0, sf)}` : 'Not started'}${wk ? ` · ${wk} smoked this week` : ''}${c.note ? ' · ' + esc(c.note) : ''}</div></div><button class="mini ghost" id="slip">${smk ? 'I slipped' : 'Start today'}</button></div>`; }
    const today_n = (b[k] || {})[d] || 0, tot = habCount(k, d), over = c.limit && tot > c.limit;
    // alcohol: each drinking day has an occasion; "freestyle" days get a ❗
    const free = k === 'alcohol' ? Array.from({ length: 7 }, (_, i) => addDays(d, -i)).filter(x => (b[k] || {})[x] && (b.drinkWhy || {})[x] === 'free').length : 0;
    const why = k === 'alcohol' && today_n ? (b.drinkWhy || {})[d] : '';
    const per = c.per === 'day' ? 'today' : c.per === 'week' ? 'this week' : 'this month';
    const lim = c.limit ? `${c.limit} a ${c.per}` : '';
    return `<div class="row pslot"><div class="grow">${head}<div class="muted small ${over || free ? 'warnc' : ''}">${[lim, c.note && esc(c.note), c.per !== 'day' ? `${tot} ${per}` : over ? `that's ${tot} today` : '', why && why !== 'free' ? DRINK_WHY[why] : '', free ? `❗ ${free} freestyle day${free > 1 ? 's' : ''} this week` : ''].filter(Boolean).join(' · ')}</div></div>
      <button class="mini" data-hab="${k}|-1">−</button><span class="qty">${c.per === 'month' ? '×' + tot : today_n}${why === 'free' ? ' ❗' : ''}</span><button class="mini" data-hab="${k}|1">+</button></div>`;
  }).join('');
}
function bindHabits(v, d) {
  const b = B();
  // slip: resets the streak and starts a count for that day; taking the count back to 0 undoes the slip
  const sl = $('#slip', v); if (sl) sl.onclick = () => {
    if (!b.smoke) { b.smoke = { since: today(), best: 0, slips: [] }; save(); render(); return; }
    b.smoke.prev = { since: b.smoke.since, best: b.smoke.best };
    b.smoke.best = Math.max(b.smoke.best || 0, daysBetween(b.smoke.since, d)); b.smoke.slips.push(d); b.smoke.since = addDays(d, 1) > today() ? today() : addDays(d, 1);
    (b.smoked ||= {})[d] = 1; save(); toast('Counted. Tomorrow is day 1 💪'); render(); };
  $$('[data-smk]', v).forEach(x => x.onclick = () => {
    const o = b.smoked ||= {}; o[d] = Math.max(0, (o[d] || 0) + +x.dataset.smk);
    if (!o[d]) { o[d] = undefined; b.smoke.slips = b.smoke.slips.filter(y => y !== d); if (b.smoke.prev) { Object.assign(b.smoke, b.smoke.prev); b.smoke.prev = undefined; } toast('Slip undone'); }
    save(); render(); });
  $$('[data-hcfg]', v).forEach(x => x.onclick = () => habitEdit(x.dataset.hcfg));
  $$('[data-hab]', v).forEach(x => x.onclick = () => { const [k, n] = x.dataset.hab.split('|'); const o = b[k] ||= {}, was = o[d] || 0;
    const add = () => { o[d] = Math.max(0, was + +n); if (HAB_FOOD[k] && o[d] !== was) habDrink(d, +n, k); if (k === 'alcohol' && !o[d] && b.drinkWhy) delete b.drinkWhy[d]; save(); render(); };
    // first drink of the day: what's the occasion?
    if (k === 'alcohol' && +n > 0 && !(b.drinkWhy || {})[d]) return drinkWhy(d, add);
    if (k === 'alcohol' && +n > 0 && b.drinkWhy[d] === 'free') toast('❗ Still freestyle: birthdays & weddings only');
    add(); });
}
const DRINK_WHY = { birthday: '🎂 birthday', wedding: '💍 wedding', free: '❗ freestyle' };
function drinkWhy(d, then) {
  const body = dialog(`<h2>🍷 What's the occasion?</h2><p class="muted small">Your habit: birthdays & weddings only. Asked once a day.</p>
    <div class="chips">${Object.entries({ birthday: '🎂 Birthday', wedding: '💍 Wedding', free: '🍷 Freestyle' }).map(([k, l]) => `<button class="chip" data-why="${k}">${l}</button>`).join('')}</div>`, null);
  $$('[data-why]', body).forEach(x => x.onclick = e => { e.preventDefault(); (B().drinkWhy ||= {})[d] = x.dataset.why; closeDlg(); then();
    if (x.dataset.why === 'free') setTimeout(() => toast('❗ Off-habit: birthdays & weddings only. Logged anyway'), 50); });
}
// alcohol +1 logs a standard glass of red wine (150 ml, about 125 kcal) as Unplanned; −1 takes the last one off
// coffee +1 logs a single black espresso (30 ml, about 3 kcal) the same way
const WINE = { name: 'Red wine, 1 glass (150 ml)', kcal: 125, p: .1, c: 3.8, f: 0, fib: 0 };
const ESPRESSO = { name: 'Black espresso (30 ml)', kcal: 3, p: .1, c: 0, f: .1, fib: 0 };
const HAB_FOOD = { alcohol: [WINE, '🍷', 20], coffee: [ESPRESSO, '☕', 9] };
function habDrink(d, n, k = 'alcohol') {
  const L = S.log[d] ||= [], [food, ic, hr] = HAB_FOOD[k];
  if (n > 0) { L.push(Object.assign({ id: uid(), at: d === today() ? Date.now() : parseDay(d).getTime() + hr * 36e5, slot: UNPL, g: 0, hab: k }, food)); toast(`${ic} +${food.kcal} kcal added to the log`); }
  else { const i = L.map(e => e.hab).lastIndexOf(k); if (i >= 0) L.splice(i, 1); }
}
function habitEdit(k) {
  const b = B(), c = habCfg(k);
  const body = dialog(`<h2>${c.icon} ${esc(c.name)}</h2>
    <label class="row tick"><input type="checkbox" name="pz" ${c.paused ? 'checked' : ''}> ⏸ Pause this habit</label>
    ${k === 'smoke' ? `<label>Smoke-free since</label><input type="date" name="since" value="${(b.smoke || {}).since || today()}"><label>Best streak (days)</label><input name="best" inputmode="numeric" value="${(b.smoke || {}).best || 0}">`
      : `<div class="row"><div class="grow"><label>Limit (0 = none)</label><input name="lim" inputmode="numeric" value="${c.limit || 0}"></div><div class="grow"><label>Counted per</label><select name="per">${['day', 'week', 'month'].map(x => `<option ${x === c.per ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>`}
    <label>Note</label><input name="note" value="${esc(c.note || '')}" placeholder="e.g. before 12:00">`, f => {
    b.habits ||= {}; const h = b.habits[k] ||= {};
    h.paused = f.pz.checked; h.note = f.note.value.trim();
    if (k === 'smoke') { if (f.since.value) { b.smoke ||= { slips: [] }; b.smoke.since = f.since.value; b.smoke.best = parseInt(f.best.value) || 0; } }
    else { h.limit = parseInt(f.lim.value) || 0; h.per = f.per.value; }
  });
}
// vitamins shown inside the Log meal boxes (same ticks as the Body tab)
const VIT_MEAL = { wake: 'Pre-workout', bfast: 'Breakfast', lunch: 'Lunch', eve: 'Dinner', bed: 'Dinner' };
// vitamin ticks: tap = taken ✓, tap again = skipped ⏭ (forgot them / didn't take), tap again = clear
const vitCls = v => v === 'skip' ? 'skip' : v ? 'on' : '', vitMark = v => v === 'skip' ? '⏭ ' : v ? '✓ ' : '';
function vitTap(d, id) { const t = B().vit[d] ||= {}; if (!t[id]) t[id] = true; else if (t[id] === true) t[id] = 'skip'; else delete t[id]; save(); render(); }
// "⏭ Skipped" button: everything due in the row that isn't ticked becomes skipped
function vitSkipAll(d, ids) { const t = B().vit[d] ||= {}; let n = 0; for (const id of ids) if (!t[id]) { t[id] = 'skip'; n++; } save(); render(); if (n) toast(`⏭ ${n} skipped. Bring them tomorrow 💊`); }
document.addEventListener('click', e => { const b = e.target.closest('[data-vskip]'); if (!b) return; e.preventDefault(); const [d, ids] = b.dataset.vskip.split('|'); vitSkipAll(d, ids.split(',')); });
const vitSkipBtn = (d, ids) => { const t = B().vit[d] || {}; return ids.some(id => !t[id]) ? `<button class="chip sm ghost" data-vskip="${d}|${ids.join(',')}">⏭ Skipped</button>` : ''; };
function vitChipsFor(d, slot) {
  if (!S.body) return '';
  const vt = B().vit[d] || {}, its = B().vitSlots.filter(sl => (sl.meal || VIT_MEAL[sl.id]) === slot).flatMap(sl => sl.items.filter(it => vitDue(it, d)).map(it => ({ it, bed: sl.id === 'bed' })));
  if (!its.length) return '';
  return `<div class="chips vitrow"><span class="muted small">💊</span>${its.map(({ it, bed }) => `<button class="chip sm ${vitCls(vt[it.id])}" data-vit="${it.id}">${vitMark(vt[it.id])}${esc(it.name)}${bed ? ' <span class="muted">· bed</span>' : ''}</button>`).join('')}${vitSkipBtn(d, its.map(x => x.it.id))}</div>`;
}
VIEWS.body = () => {
  const b = B(), d = UI.day, w = b.weights[d], m = b.meas[d] || {}, ci = cycleInfo(d), s = b.sym[d] || {}, st = b.start || {};
  const a7 = avgW(d), aPrev = avgW(addDays(d, -7)), lastM = Object.entries(b.meas).filter(([x]) => x <= d).sort().pop();
  const fri = parseDay(d).getDay() === 5, vt = b.vit[d] || {};
  return `${dayBar()}
  <div class="card"><div class="row"><h2 class="grow">Weight</h2><span class="muted small">judged by the weekly average</span></div>
    <div class="row gap"><input id="bw" class="grow" inputmode="decimal" placeholder="kg today" value="${w ?? ''}"><button class="primary mini" id="bwSave">Save</button></div>
    <div class="row gap"><div class="grow"><div class="muted small">7-day average</div><div class="big">${a7 ? r1(a7) : '—'}<span class="muted small"> kg</span></div></div>
      <div class="grow right"><div class="muted small">vs last week</div><div>${a7 && aPrev ? `${a7 <= aPrev ? '▼' : '▲'} ${r1(Math.abs(a7 - aPrev))} kg` : '—'}</div>
      ${st.weight && a7 ? `<div class="muted small ${a7 < st.weight ? 'good' : ''}">${r1(st.weight - a7)} kg down since ${fmtDay(st.date)}</div>` : ''}</div></div>
    ${weightSpark()}
    <h3>Waist & hips ${fri ? '· it\'s Friday' : '<span class="muted small">· Fridays</span>'}</h3>
    <div class="row gap"><input id="bwa" inputmode="decimal" placeholder="waist cm" value="${m.waist ?? ''}"><input id="bhi" inputmode="decimal" placeholder="hips cm" value="${m.hips ?? ''}"><button class="mini" id="bmSave">Save</button></div>
    ${lastM && st.waist ? `<p class="muted small">Last: waist ${lastM[1].waist} cm (${r1(lastM[1].waist - st.waist) <= 0 ? '' : '+'}${r1(lastM[1].waist - st.waist)}), hips ${lastM[1].hips} cm (${r1(lastM[1].hips - st.hips) <= 0 ? '' : '+'}${r1(lastM[1].hips - st.hips)}) since the start.</p>` : ''}
  </div>
  ${plan27Card(d)}
  ${sleepBodyCard()}
  <div class="card"><div class="row"><h2 class="grow">Cycle</h2>${ci ? `<span class="chip sm">${ci.phase}</span>` : ''}</div>
    ${ci ? `<div class="row gap"><div class="grow"><div class="muted small">Cycle day</div><div class="big">${ci.day}</div></div><div class="grow right"><div class="muted small">Next period around</div><div>${fmtDay(ci.next)}</div><div class="muted small">${ci.toNext > 0 ? `in ${ci.toNext} days` : ci.toNext === 0 ? 'today' : `${-ci.toNext} days late`} · avg ${ci.avg} days</div></div></div>` : '<p class="muted small">Tap below when your period starts.</p>'}
    ${flowRow(d, ci)}
    ${cycleTip(ci) ? `<div class="note info sm">${cycleTip(ci)}</div>` : ''}
    ${(moodForecast(d) || []).map(m => `<div class="note ${m.k === 'stab' ? 'warn' : 'info'} sm">${m.k === 'stab' ? '🔪' : '✨'} <b>${m.msg}</b> <span class="muted small">· ${m.why}</span></div>`).join('')}
    ${ci && !ci.onPeriod ? `<p class="muted small">${(() => { const st = addDays(ci.next, -5), gl = addDays(ci.next, -14); return `${gl >= d ? `✨ Glow days around ${fmtDay(gl)}. ` : ''}${st >= d ? `🔪 Stab-a-bitch risk from ${fmtDay(st)}.` : ''}`; })()}</p>` : ''}
    <div class="row gap">${ci && ci.onPeriod && !ci.last.end ? `<button class="grow" id="pEnd">Period ended today</button>` : `<button class="grow" id="pStart">Period started today</button>`}<button class="mini ghost" id="pList">History</button></div>
    <h3>Today</h3><div class="chips">${DIS.map(([k, l, c]) => `<button class="chip sm ${s.dis === k ? 'on' : ''}" data-dis="${k}"><i class="dot" style="background:${c}"></i>${l}</button>`).join('')}</div>
    <label>Mood</label><div class="chips">${MOODS.map(([k, l]) => `<button class="chip sm ${moodOf(s) === k ? 'on' : ''}" data-mood="${k}">${l}</button>`).join('')}</div>
    <h3>Last 12 weeks</h3>${heatmap()}
  </div>
  <div class="card"><div class="row"><h2 class="grow">Vitamins</h2><button class="mini ghost" id="vEdit">Edit list</button></div>
    ${b.vitSlots.map(sl => { const its = sl.items.filter(it => vitDue(it, d)); if (!its.length) return '';
      return `<div class="vslot"><span class="slot">${esc(sl.title)}</span> <span class="muted small">${esc(sl.time || '')}</span><div class="chips">${its.map(it => `<button class="chip sm ${vitCls(vt[it.id])}" data-vit="${it.id}" title="${esc(it.hint || '')}">${vitMark(vt[it.id])}${esc(it.name)}</button>`).join('')}${vitSkipBtn(d, its.map(it => it.id))}</div></div>`; }).join('') || '<p class="muted small">No vitamins yet. Tap Edit list.</p>'}
    ${b.vitSlots.some(sl => sl.items.some(it => !vitDue(it, d))) ? `<p class="muted small">Not today: ${b.vitSlots.flatMap(sl => sl.items.filter(it => !vitDue(it, d)).map(it => esc(it.name))).join(', ')}.</p>` : ''}
  </div>
  <div class="card"><div class="row"><h2 class="grow">Habits</h2><span class="muted small">tap a name to change or pause</span></div>
    ${habitRows(d)}
  </div>`;
};
BIND.body = v => {
  bindFlow(v, UI.day);
  bindDayBar(v); const b = B(), d = UI.day;
  $('#bwSave', v).onclick = () => { const x = num($('#bw', v).value); if (x) { b.weights[d] = x; b.start ||= { date: d, weight: x }; } else delete b.weights[d]; save(); toast('Saved ✓'); render(); };
  $('#bmSave', v).onclick = () => { const wa = num($('#bwa', v).value), hi = num($('#bhi', v).value); if (wa || hi) { b.meas[d] = { waist: wa, hips: hi }; if (b.start && !b.start.waist) Object.assign(b.start, { waist: wa, hips: hi }); } else delete b.meas[d]; save(); toast('Saved ✓'); render(); };
  const ps = $('#pStart', v); if (ps) ps.onclick = () => { b.periods = b.periods.filter(p => p.start !== d); b.periods.push({ start: d }); save(); toast('Logged. Be gentle with yourself 🌊'); render(); };
  const pe = $('#pEnd', v); if (pe) pe.onclick = () => { const p = cycleInfo(d).last; p.end = d; save(); toast('Period end logged'); render(); };
  $('#pList', v).onclick = () => {
    const list = b.periods.slice().sort((x, y) => y.start.localeCompare(x.start));
    const body = dialog(`<h2>Period history</h2><ul class="list">${list.map(p => `<li><div class="grow">${fmtDay(p.start)} – ${p.end ? fmtDay(p.end) : '…'}</div><button class="mini del" data-pdel="${p.start}">✕</button></li>`).join('')}</ul>
      <label>Add a past period</label><div class="row gap"><input type="date" name="s"><input type="date" name="e"></div>`, f => { if (f.s.value) { b.periods = b.periods.filter(p => p.start !== f.s.value); b.periods.push({ start: f.s.value, end: f.e.value || undefined }); } }, 'Add');
    $$('[data-pdel]', body).forEach(x => x.onclick = e => { e.preventDefault(); b.periods = b.periods.filter(p => p.start !== x.dataset.pdel); save(); x.closest('li').remove(); render(); });
  };
  $$('[data-dis]', v).forEach(x => x.onclick = () => { const s = b.sym[d] ||= {}; s.dis = s.dis === x.dataset.dis ? undefined : x.dataset.dis; save(); render(); });
  $$('[data-mood]', v).forEach(x => x.onclick = () => { const s = b.sym[d] ||= {}; s.mood = moodOf(s) === x.dataset.mood ? '' : x.dataset.mood; save(); render(); });
  $$('[data-vit]', v).forEach(x => x.onclick = () => vitTap(d, x.dataset.vit));
  $('#vEdit', v).onclick = vitEdit;
  bindHabits(v, d);
};
// edit vitamins: one line per item, "Name | hint | every N days"
// import keeps what you've already tapped in the app and adds the history around it
function mergeBody(x) {
  const b = B();
  for (const k of ['weights', 'meas', 'sym', 'coffee', 'alcohol', 'fairy', 'vit']) if (x[k]) b[k] = Object.assign({}, x[k], b[k] || {});
  for (const p of x.periods || []) if (!b.periods.some(q => q.start === p.start)) b.periods.push(p);
  if (x.vitSlots && !b.vitSlots.some(sl => sl.items.length)) b.vitSlots = x.vitSlots;
  if (x.smoke && (!b.smoke || b.smoke.since >= today() && !b.smoke.slips.length)) b.smoke = x.smoke;
  if (x.start && !b.start) b.start = x.start;
}
function vitEdit() {
  const b = B();
  if (!b.vitSlots.length) b.vitSlots = [['wake', 'On waking', '07:00'], ['bfast', 'Breakfast', '10:00'], ['lunch', 'Lunch', '14:00'], ['eve', 'Dinner', '21:00'], ['bed', 'Before bed', '22:30']].map(([id, title, time]) => ({ id, title, time, items: [] })); const line = it => [it.name, it.hint || '', it.every ? 'every ' + it.every : ''].filter((x, i) => x || i === 0).join(' | ');
  const body = dialog(`<h2>Vitamins</h2><p class="muted small">One per line. Optional: <i>Name | tip | every 2</i> (every 2nd day).</p>
    ${b.vitSlots.map((sl, i) => `<label>${esc(sl.title)} ${esc(sl.time || '')}</label><textarea name="v${i}" rows="${Math.max(2, sl.items.length + 1)}">${esc(sl.items.map(line).join('\n'))}</textarea>`).join('')}`, f => {
    b.vitSlots.forEach((sl, i) => {
      sl.items = f['v' + i].value.split('\n').map(x => x.trim()).filter(Boolean).map(x => {
        const [name, hint, ev] = x.split('|').map(y => (y || '').trim()), old = sl.items.find(it => it.name === name), every = parseInt((ev || '').replace(/\D/g, '')) || 0;
        return { id: old ? old.id : uid(), name, hint, every: every || undefined, from: every ? (old && old.from) || today() : undefined };
      });
    });
  });
}

// ---------- TRAIN ----------
// S.train = { ex:[{id,name,group,src,sets,reps,cues,last:{w,r}}], sessions:[{id,name,src,ex:[id]}], week:{0..6: plan}, logs:[{id,date,name,items:[{ex,name,sets:[{w,r}]}]}], live, watch:{day:{steps,kcal}} }
const GROUPS = ['Legs', 'Glutes', 'Push', 'Pull', 'Shoulders', 'Arms', 'Core', 'Cardio'];
// the day types in the week planner: just what's in the plan (muscle groups stay for picking cards)
// Dec 2026 weekly program: cardio mornings, Muay Thai 20:00 Mon/Wed/Fri, PT Tue, full body Thu + Sat evening
function weekV3() {
  const t = T(); if (t.weekV3) return;
  const W = [['Cardio', 'Muay Thai'], ['PT', 'Cardio'], ['Cardio', 'Muay Thai'], ['Cardio', 'Full body'], ['Cardio', 'Muay Thai'], ['Rest', 'Full body'], ['Rest', 'Rest']];
  W.forEach(([am, pm], i) => { t.week[i] = { am, pm }; }); t.weekV3 = 1; save();
}
function weekOptV1() { const t = T(); if (t.weekOptV1) return; (t.weekOpt ||= {})['4|pm'] = 1; t.weekOptV1 = 1; save();
}
const DAY_PLANS = ['Rest', 'Lower body', 'Upper body', 'Full body', 'Core + cardio', 'Cardio', 'Walk', 'PT', 'Muay Thai'];
const T = () => { const t = S.train ||= {}; for (const [k, v] of Object.entries({ ex: [], sessions: [], week: {}, logs: [], watch: {} })) t[k] ||= v;
  for (const k of Object.keys(t.week)) { const w = t.week[k]; if (typeof w === 'string') t.week[k] = { am: w, pm: '' }; else if (Array.isArray(w)) t.week[k] = { am: w[0] || '', pm: w[1] || '' }; } return t; };
// each day has a morning and an evening slot (Core in the morning + Muay Thai in the evening)
const AMPM = [['am', 'Morning'], ['pm', 'Evening']];
// on holiday nothing is planned (training pauses; you can still start a session)
const dayPlans = d => { if (onHoliday(d)) return []; const w = T().week[dowIdx(d)] || {}; return [w.am, w.pm].filter(x => x && x !== 'Rest'); };
const TICK_ONLY = ['Muay Thai', 'Walk', 'PT'];
const canStart = x => x === 'Cardio' || (!TICK_ONLY.includes(x) && planExercises(x).length > 0);
const MACHINES = ['Bike', 'Stair master', 'Treadmill walk', 'Treadmill incline walk', 'Treadmill run', 'Cross trainer', 'Rowing machine', 'Ski erg', 'Air bike', 'Recumbent bike', 'Skipping rope', 'Swimming'];
const cardioTxt = c => [c.min && c.min + ' min', c.kcal && c.kcal + ' kcal', c.dist && c.dist + ' km', c.lvl && 'level ' + c.lvl].filter(Boolean).join(' · ');
// the last logged session on a machine (with its date)
function lastCardio(name) { for (const l of T().logs.slice().reverse()) { const c = l.items.find(i => i.cardio && i.name === name && (i.min || i.kcal)); if (c) return { c, date: l.date }; }
  const c = (T().cardioLast || {})[name]; return c ? { c, date: null } : null; }
// what went better than last time: more minutes, kcal, km or a higher level
function cardioBetter(c, prev) {
  if (!prev) return null; const out = [];
  for (const [k, u] of [['min', ' min'], ['kcal', ' kcal'], ['dist', ' km'], ['lvl', ' levels']]) { const a = parseFloat(c[k]), b = parseFloat(prev[k]); if (a > 0 && b > 0 && a > b) out.push(`+${r1(a - b)}${u}`); }
  return out;
}
// cardio: pick one or more machines, fill in time / kcal / km / level after
function pickCardio(add) {
  const t = T(), own = (t.machines || []), all = [...MACHINES, ...own];
  const body = dialog(`<h2>${add ? 'Add a machine' : 'Cardio'}</h2><p class="muted small">Pick the machines for today. You fill in minutes and kcal after.</p>
    <div class="chips">${all.map(m => `<label class="chip"><input type="checkbox" name="m" value="${esc(m)}" hidden> ${esc(m)}</label>`).join('')}</div>
    ${(() => { const ls = all.map(m => [m, lastCardio(m)]).filter(x => x[1]); return ls.length ? `<h3>Last time</h3><ul class="list">${ls.map(([m, x]) => `<li><div class="grow small">${esc(m)}</div><span class="muted small">${esc(cardioTxt(x.c))}${x.date ? ' · ' + fmtDay(x.date) : ''}</span></li>`).join('')}</ul>` : ''; })()}
    <label>Something else</label><input name="other" placeholder="e.g. Spin class">`, f => {
    const ms = [...f.querySelectorAll('[name=m]:checked')].map(x => x.value), o = f.other.value.trim();
    if (o) { ms.push(o); if (!all.includes(o)) (t.machines ||= []).push(o); }
    if (!ms.length) { toast('Pick a machine'); return false; }
    const items = ms.map(m => ({ cardio: m, min: '', kcal: '', dist: '', lvl: '' }));
    if (add && t.live) t.live.items.push(...items); else t.live = { name: 'Cardio', date: UI.day, items };
    setTimeout(() => scrollTo(0, 0));
  }, add ? 'Add' : 'Start');
  $$('.chip input', body).forEach(x => x.onchange = () => x.parentElement.classList.toggle('on', x.checked));
}
const doneOn = (d, x) => T().logs.some(l => l.date === d && l.name === x);
// skipped a planned workout: logged, with a disappointed cat (or your own picture: S.settings.skipPic)
const SKIP_CAT = ['.k............k.', '.kk..........kk.', '.kgk........kgk.', '.kggkkkkkkkkggk.', 'kggggggggggggggk', 'kgkkkkggggkkkkgk', 'kgkwkkggggkwkkgk', 'kgkkkkggggkkkkgk', 'kgkkkkggggkkkkgk', 'kggkkggllggkkggk', 'kggggglkklgggggk', 'kgggggllllgggggk', '.kggggggggggggk.', '..kkggggggggkk..', '....kkkkkkkk....', '................'];
const SKIP_GUILT = ['The dumbbells will remember this.', 'Future you just sighed.', 'You said you would go. 👀', 'Not even a walk?', 'The cat is disappointed.', 'Your leggings were ready.', 'One set. Just one?'];
// optional slots (Fri Muay Thai): skipping them is no-guilt and doesn't count as a skip (kept apart in optSkips)
const slotOpt = (d, k) => !!(T().weekOpt || {})[`${dowIdx(d)}|${k}`];
const skippedOn = (d, x) => ((T().skips || {})[d] || []).includes(x) || ((T().optSkips || {})[d] || []).includes(x);
function skipWorkout(d, x) {
  const pic = S.settings.skipPic ? `<img src="${S.settings.skipPic}" alt="" class="skippic">` : `<div class="skipcat">${pxArt(SKIP_CAT, { k: '#111', g: '#8d8d8d', l: '#d6d6d6', w: '#fff' })}<b>go gym</b></div>`;
  const body = dialog(`<div class="center">${pic}<p class="h">${SKIP_GUILT[Math.floor(Math.random() * SKIP_GUILT.length)]}</p><p class="muted small">Skip ${esc(x.toLowerCase())}?</p></div>
    <p class="row gap"><label class="btn mini ghost">🖼 Use my own picture<input type="file" accept="image/*" id="skipPicIn" hidden></label>${S.settings.skipPic ? '<button class="mini ghost" id="skipPicRm">Back to the cat</button>' : ''}</p>`, () => {
    const s = (T().skips ||= {}); (s[d] ||= []).includes(x) || s[d].push(x); toast('Skipped. Tomorrow then 💪'); }, 'Skip anyway');
  $('#skipPicIn', body).onchange = async e => { const f = e.target.files[0]; if (!f) return; S.settings.skipPic = await shrink(f, 480); save(); closeDlg(); skipWorkout(d, x); };
  const rm = $('#skipPicRm', body); if (rm) rm.onclick = e => { e.preventDefault(); delete S.settings.skipPic; save(); closeDlg(); skipWorkout(d, x); };
}

async function loadTrainSeed() {
  if (S.train && S.train.ex && S.train.ex.length) return;
  try { const r = await fetch('data/train.json', { cache: 'no-cache' }); if (!r.ok) return; const j = await r.json();
    const t = T(); t.ex = j.ex.map(e => Object.assign({ src: 'PT' }, e)); t.sessions = j.sessions; save(); render(); } catch {}
}
const exById = id => T().ex.find(e => e.id === id);
const dowIdx = d => (parseDay(d).getDay() + 6) % 7; // Mon = 0
const DOWS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const lastTxt = e => e.last ? `${e.last.w}${/^[\d.]+$/.test(e.last.w) ? ' kg' : ''} × ${e.last.r}` : 'no log yet';
// exercises for a plan: a PT session's list, or every card in that muscle group
function planExercises(plan) {
  const t = T(), s = t.sessions.find(x => x.name === plan);
  if (s) return s.ex.map(exById).filter(Boolean);
  const g = plan === 'Upper body' ? ['Push', 'Pull', 'Shoulders', 'Arms'] : plan === 'Lower body' ? ['Legs', 'Glutes'] : plan === 'Full body' ? GROUPS : plan === 'Core + cardio' ? ['Core', 'Cardio'] : [plan];
  return t.ex.filter(e => g.includes(e.group));
}
VIEWS.train = () => {
  const t = T(), d = UI.day;
  if (t.live) return liveView();
  const plans = dayPlans(d), w = t.watch[d] || {};
  const wkSteps = Array.from({ length: 7 }, (_, i) => (t.watch[addDays(d, -i)] || {}).steps).filter(Boolean);
  const done = t.logs.filter(l => l.date === d);
  return `${dayBar()}
  <div class="card ${plans.length ? 'is-today' : ''}">${(() => { const w = t.week[dowIdx(d)] || {}, rows = onHoliday(d) ? [] : AMPM.filter(([k]) => w[k]);
      if (onHoliday(d)) return `<div class="muted small">${DOWS[dowIdx(d)]} plan</div><div class="row"><div class="h grow">🌴 Paused for the holiday</div><button class="mini" id="startAny">Start a session anyway</button></div>`;
      if (!rows.length) return `<div class="muted small">${DOWS[dowIdx(d)]} plan</div><div class="row"><div class="h grow">Nothing planned</div><button class="mini" id="startAny">Start a session</button></div>`;
      return rows.map(([k, lab]) => { const x = w[k], ok = doneOn(d, x);
        const op = slotOpt(d, k);
        return `<div class="muted small" style="margin-top:6px">${DOWS[dowIdx(d)]} ${lab.toLowerCase()}${op ? ' · optional' : ''}</div><div class="row"><div class="h grow">${esc(x)}</div>${x === 'Rest' ? '' : ok ? '<span class="good">✓</span>' : skippedOn(d, x) ? `<button class="mini ghost" data-unskip="${esc(x)}">${op ? '✿ not tonight · undo' : '😿 skipped · undo'}</button>` : `${canStart(x) ? `<button class="primary" data-st="${esc(x)}">Start</button>` : `<button class="mini" data-tk="${esc(x)}">Mark done</button>`}${op ? `<button class="mini ghost" data-oskip="${esc(x)}">Not tonight</button>` : `<button class="mini ghost" data-tskip="${esc(x)}">Skip</button>`}`}</div>`; }).join(''); })()}
    ${done.length ? `<p class="good small">✓ Done today: ${done.map(l => esc(l.name)).join(', ')}</p>` : ''}</div>
  <div class="card"><div class="row"><h2 class="grow">Watch</h2><span class="muted small">${wkSteps.length ? `avg ${r0(wkSteps.reduce((a, x) => a + x, 0) / wkSteps.length)} steps this week` : 'goal 10k steps'}</span></div>
    <div class="row gap"><input id="wSteps" inputmode="numeric" placeholder="steps" value="${w.steps ?? ''}"><input id="wKcal" inputmode="numeric" placeholder="workout kcal" value="${w.kcal ?? ''}"><button class="mini" id="wSave">Save</button></div>
    ${w.steps ? `<div class="bar"><i style="width:${Math.min(100, w.steps / 100)}%"></i></div>` : ''}</div>
  <div class="card"><div class="row"><h2 class="grow">My week</h2></div>
    <div class="row pslot"><span class="slot w"></span><span class="grow muted small">Morning</span><span class="grow muted small">Evening</span></div>
    ${DOWS.map((n, i) => `<div class="row pslot"><span class="slot w">${n}</span>${AMPM.map(([k]) => `<select class="grow" data-wk="${i}|${k}"><option value="">—</option>${[...new Set([...DAY_PLANS, (t.week[i] || {})[k]].filter(Boolean))].map(x => `<option ${(t.week[i] || {})[k] === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`).join('')}</div>`).join('')}</div>
  <details class="card fold"><summary class="row"><h2 class="grow">Exercise cards</h2><span class="muted small">${t.ex.length} ▾</span></summary><p><button class="primary mini" id="exNew">+ New</button></p>
    ${GROUPS.map(g => { const l = t.ex.filter(e => e.group === g); return l.length ? `<h3>${g}</h3><ul class="list">${l.map(e => `<li data-ex="${e.id}"><div class="grow">${esc(e.name)} <span class="chip sm">${e.src === 'own' ? 'own' : 'PT'}</span><div class="muted small">${e.sets}×${esc(e.reps)} · last ${esc(lastTxt(e))}${e.cues ? ' · ' + esc(e.cues) : ''}</div></div><span>›</span></li>`).join('')}</ul>` : ''; }).join('')}</details>
  <details class="card fold"><summary class="row"><h2 class="grow">History</h2><span class="muted small">${t.logs.length} ▾</span></summary>${t.logs.length ? `<ul class="list">${t.logs.slice(-10).reverse().map(l => `<li data-log="${l.id}"><div class="grow">${esc(l.name)}<div class="muted small">${fmtDay(l.date)} · ${l.items.length ? l.items.some(i => i.cardio) && l.items.every(i => i.cardio) ? esc(l.items.map(i => i.name + (i.min ? ' ' + i.min + ' min' : '')).join(', ')) : `${l.items.length} exercises · ${l.items.reduce((a, i) => a + i.sets.length, 0)} sets` : 'done'}</div></div><span>›</span></li>`).join('')}</ul>` : '<p class="muted small">Finished sessions show here.</p>'}</details>`;
};
BIND.train = v => {
  const t = T(), d = UI.day;
  if (t.live) return bindLive(v);
  bindDayBar(v);
  $$('[data-st]', v).forEach(b => b.onclick = () => startSession(b.dataset.st));
  $$('[data-tk]', v).forEach(b => b.onclick = () => tickPlan(d, b.dataset.tk));
  $$('[data-tskip]', v).forEach(b => b.onclick = () => skipWorkout(d, b.dataset.tskip));
  $$('[data-unskip]', v).forEach(b => b.onclick = () => { for (const o of [t.skips, t.optSkips]) if (o && o[d]) o[d] = o[d].filter(x => x !== b.dataset.unskip); save(); render(); });
  $$('[data-oskip]', v).forEach(b => b.onclick = () => { const o = (t.optSkips ||= {}); (o[d] ||= []).includes(b.dataset.oskip) || o[d].push(b.dataset.oskip); save(); render(); toast('No worries, it was optional ✿'); });
  const sa = $('#startAny', v); if (sa) sa.onclick = pickSession;
  $('#wSave', v).onclick = () => { const s = parseInt($('#wSteps', v).value) || 0, k = parseInt($('#wKcal', v).value) || 0; if (s || k) t.watch[d] = { steps: s, kcal: k }; else t.watch[d] = undefined; save(); toast('Saved ✓'); render(); };
  $$('[data-wk]', v).forEach(x => x.onchange = () => { const [i, k] = x.dataset.wk.split('|'); (t.week[i] ||= { am: '', pm: '' })[k] = x.value; save(); render(); });
  $('#exNew', v).onclick = () => exEdit({});
  $$('[data-ex]', v).forEach(li => li.onclick = () => exEdit(exById(li.dataset.ex)));
  $$('[data-log]', v).forEach(li => li.onclick = () => { const l = t.logs.find(x => x.id === li.dataset.log);
    const body = dialog(`<h2>${esc(l.name)}</h2><p class="muted small">${fmtDay(l.date)}</p>${l.items.map(i => `<h3>${esc(i.name)}</h3><div class="muted">${i.cardio ? esc(cardioTxt(i) || 'done') : ''}${i.sets.map(s => `${esc(s.w)}${/^[\d.]+$/.test(s.w) ? ' kg' : ''} × ${esc(s.r)}`).join(' · ')}</div>`).join('')}${l.items.some(i => i.cardio) ? '<p><button class="mini" id="lEdit">Edit minutes / kcal</button></p>' : ''}<p><button class="del mini" id="lDel">Remove this session</button></p>`, null);
    const le = $('#lEdit', body); if (le) le.onclick = e => { e.preventDefault(); const cs = l.items.filter(i => i.cardio);
      dialog(`<h2>${esc(l.name)}</h2>${cs.map((c, n) => `<h3>${esc(c.name)}</h3><div class="grid4">${[['min', 'Minutes'], ['kcal', 'kcal'], ['dist', 'km'], ['lvl', 'Level']].map(([k, lab]) => `<div><label>${lab}</label><input name="${k}${n}" value="${esc(c[k] || '')}" inputmode="decimal"></div>`).join('')}</div>`).join('')}`, f => {
        cs.forEach((c, n) => { for (const k of ['min', 'kcal', 'dist', 'lvl']) c[k] = f[k + n].value.trim(); if (c.min || c.kcal) (t.cardioLast ||= {})[c.name] = { min: c.min, kcal: c.kcal, dist: c.dist, lvl: c.lvl }; }); }); };
    $('#lDel', body).onclick = e => { e.preventDefault(); t.logs = t.logs.filter(x => x !== l); save(); closeDlg(); render(); }; });
};
function pickSession() {
  const t = T();
  const body = dialog(`<h2>Start a session</h2>
    <h3>By muscle group</h3><div class="chips">${['Full body', 'Upper body', 'Lower body', ...GROUPS].map(g => `<button class="chip" data-ps="${g}">${g}</button>`).join('')}</div>`, null);
  $$('[data-ps]', body).forEach(b => b.onclick = e => { e.preventDefault(); closeDlg(); startSession(b.dataset.ps); });
  $$('[data-qk]', body).forEach(b => b.onclick = e => { e.preventDefault(); closeDlg(); if (!doneOn(UI.day, b.dataset.qk)) tickPlan(UI.day, b.dataset.qk); });
}
// ○/✓ on a plan line: marks it done without logging sets (untick removes that quick entry; a logged gym session stays)
function tickPlan(d, x) {
  const t = T(), i = t.logs.findIndex(l => l.date === d && l.name === x);
  if (i >= 0) { if (t.logs[i].items.length) { toast('Logged session: remove it under History'); return; } t.logs.splice(i, 1); }
  else { t.logs.push({ id: uid(), date: d, name: x, items: [] }); toast('Done ✓'); }
  save(); render();
}
// a session from a muscle group lets you tick which cards to do; a PT session starts straight away
function startSession(plan) {
  if (plan === 'Cardio') return pickCardio();
  const t = T(), list = planExercises(plan), isPT = t.sessions.some(s => s.name === plan);
  const go = ids => { t.live = { name: plan, date: UI.day, items: ids.map(id => { const e = exById(id); return { ex: id, sets: Array.from({ length: e.sets || 3 }, () => ({ w: e.last ? e.last.w : '', r: e.last ? e.last.r : String(e.reps).replace(/\D.*$/, ''), done: false })) }; }) }; save(); render(); scrollTo(0, 0); if (plan === 'Core + cardio') setTimeout(() => pickCardio(true), 60); }; // core exercises + the cardio machine picker in one session
  if (isPT) return go(list.map(e => e.id));
  if (!list.length) { toast('No cards for that yet. Add one under Exercise cards.'); return; }
  // short session: one exercise per muscle group, longest-rested first (train2.js)
  sessionPreview(plan, buildSession(plan), go);
}
function liveView() {
  const L = T().live;
  return `<div class="card is-today"><div class="row"><div class="grow"><div class="muted small">Session · ${fmtDay(L.date)}</div><div class="h">${esc(L.name)}</div></div><button class="primary" id="finish">Finish</button></div>
    <p class="muted small">${L.items.every(i => i.cardio) ? 'Fill in minutes and kcal from the machine or your watch. You can also add them later in History.' : 'Same as last time? Tap ✓ Same. Something different? Tap Edit sets.'}</p></div>
  ${L.items.map((it, i) => { if (it.cardio) { const last = (T().cardioLast || {})[it.cardio];
      return `<div class="card"><div class="row"><h2 class="grow">${esc(it.cardio)}</h2><button class="mini del ghost" data-rmex="${i}">Remove</button></div>
      ${(() => { const lc = lastCardio(it.cardio); return lc ? `<div class="muted small">Last time${lc.date ? ' (' + fmtDay(lc.date) + ')' : ''}: <b>${esc(cardioTxt(lc.c))}</b>. Beat any one of them today.</div>` : last ? `<div class="muted small">Last: ${esc(cardioTxt(last))}</div>` : ''; })()}
      <div class="grid4">${[['min', 'Minutes'], ['kcal', 'kcal'], ['dist', 'km'], ['lvl', 'Level']].map(([k, lab]) => `<div><label>${lab}</label><input data-cv="${i}|${k}" value="${esc(it[k])}" inputmode="decimal"></div>`).join('')}</div></div>`; }
    const e = exById(it.ex) || { name: '?' };
    const easy = liveExCard(it, i); if (easy) return easy;
    return `<div class="card"><div class="row"><h2 class="grow">${esc(e.name)}</h2><button class="mini" data-exclose="${i}">✓ Done</button></div><div class="row"><span class="grow"></span><span class="muted small">${e.sets}×${esc(e.reps)}</span></div>
      <div class="muted small">Last: ${esc(lastTxt(e))}${e.cues ? ' · ' + esc(e.cues) : ''}</div>
      ${it.sets.map((s, j) => `<div class="row pslot setrow ${s.done ? 'sdone' : ''}"><span class="muted small" style="width:3em">Set ${j + 1}</span><input data-sw="${i}|${j}" value="${esc(s.w)}" placeholder="kg" inputmode="decimal"><span class="muted">×</span><input data-sr="${i}|${j}" value="${esc(s.r)}" placeholder="reps" inputmode="numeric"><button class="mini ${s.done ? 'on' : ''}" data-sd="${i}|${j}">${s.done ? '✓' : 'Done'}</button></div>`).join('')}
      <div class="row gap"><button class="mini ghost" data-addset="${i}">+ set</button><button class="mini ghost" data-rmset="${i}">− set</button><span class="grow"></span><button class="mini del ghost" data-rmex="${i}">Skip exercise</button></div></div>`; }).join('')}
  <div class="row gap"><button class="mini ghost" id="addEx">+ Add exercise</button><button class="mini ghost" id="addCardio">+ Add machine</button><span class="grow"></span><button class="mini del" id="cancelS">Cancel session</button></div>`;
}
function bindLive(v) {
  const t = T(), L = t.live, at = s => s.split('|').map(Number);
  $$('[data-sw]', v).forEach(x => x.oninput = () => { const [i, j] = at(x.dataset.sw); L.items[i].sets[j].w = x.value.trim(); save(); });
  $$('[data-sr]', v).forEach(x => x.oninput = () => { const [i, j] = at(x.dataset.sr); L.items[i].sets[j].r = x.value.trim(); save(); });
  $$('[data-sd]', v).forEach(x => x.onclick = () => { const [i, j] = at(x.dataset.sd); const s = L.items[i].sets[j]; s.done = !s.done; save(); render(); });
  $$('[data-addset]', v).forEach(x => x.onclick = () => { const it = L.items[+x.dataset.addset], last = it.sets[it.sets.length - 1] || { w: '', r: '' }; it.sets.push({ w: last.w, r: last.r, done: false }); save(); render(); });
  $$('[data-rmset]', v).forEach(x => x.onclick = () => { L.items[+x.dataset.rmset].sets.pop(); save(); render(); });
  $$('[data-rmex]', v).forEach(x => x.onclick = () => { L.items.splice(+x.dataset.rmex, 1); save(); render(); });
  bindLiveEasy(v);
  $('#addEx', v).onclick = () => exercisePicker(L.items.map(i => i.ex), id => { const e = exById(id); L.items.push({ ex: e.id, sets: Array.from({ length: e.sets || 3 }, () => ({ w: e.last ? e.last.w : '', r: e.last ? e.last.r : String(e.reps).replace(/\D.*$/, ''), done: false })) }); save(); render(); });
  $$('[data-cv]', v).forEach(x => x.oninput = () => { const [i, k] = x.dataset.cv.split('|'); L.items[+i][k] = x.value.trim(); save(); });
  $('#addCardio', v).onclick = () => pickCardio(true);
  $('#cancelS', v).onclick = () => { t.live = null; save(); render(); };
  $('#finish', v).onclick = () => {
    // ticked sets count; if nothing was ticked, keep every filled-in set
    const anyDone = L.items.some(it => (it.sets || []).some(x => x.done));
    const cardio = L.items.filter(it => it.cardio).map(({ cardio: c, min, kcal, dist, lvl }) => ({ name: c, cardio: true, min, kcal, dist, lvl, sets: [] }));
    const wins = cardio.map(c => { const p = lastCardio(c.name), b = cardioBetter(c, p && p.c); return b && b.length ? `${c.name}: ${b.join(', ')}` : null; }).filter(Boolean);
    for (const c of cardio) if (c.min || c.kcal) (t.cardioLast ||= {})[c.name] = { min: c.min, kcal: c.kcal, dist: c.dist, lvl: c.lvl };
    const items = L.items.filter(it => !it.cardio).map(it => ({ ex: it.ex, name: (exById(it.ex) || {}).name, sets: it.sets.filter(x => anyDone ? x.done : (x.w || x.r)).map(({ w, r }) => ({ w, r })) })).filter(i => i.sets.length);
    if (!items.length && !cardio.length) { toast('Fill in or tick at least one set'); return; }
    for (const i of items) { const e = exById(i.ex), top = i.sets.reduce((m, x) => (parseFloat(x.w) || 0) >= (parseFloat(m.w) || 0) ? x : m, i.sets[0]); if (e) e.last = { w: top.w, r: top.r }; }
    t.logs.push({ id: uid(), date: L.date, name: L.name, items: [...cardio, ...items] }); t.live = null; save(); render();
    if (wins.length) dialog(`<h2>🔥 Better than last time</h2><ul class="list">${wins.map(w => `<li><div class="grow">${esc(w)}</div></li>`).join('')}</ul><p class="muted small">Session saved 💪</p>`, null); else toast('Session saved 💪');
  };
}
function exEdit(e) {
  const t = T(), isNew = !e.id;
  const body = dialog(`<h2>${isNew ? 'New exercise' : 'Edit exercise'}</h2>
    <label>Name</label><input name="name" value="${esc(e.name || '')}">
    <div class="row"><div class="grow"><label>Muscle group</label><select name="group">${GROUPS.map(g => `<option ${g === e.group ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
      <div class="grow"><label>From</label><select name="src"><option value="PT" ${e.src !== 'own' ? 'selected' : ''}>PT</option><option value="own" ${e.src === 'own' ? 'selected' : ''}>My own</option></select></div></div>
    <div class="row"><div class="grow"><label>Sets</label><input name="sets" inputmode="numeric" value="${e.sets || 3}"></div><div class="grow"><label>Reps</label><input name="reps" value="${esc(e.reps || '10')}"></div></div>
    <label>Cues / notes</label><input name="cues" value="${esc(e.cues || '')}" placeholder="e.g. 5 kg next, lay on the floor">
    <div class="row"><div class="grow"><label>Last weight</label><input name="lw" value="${esc((e.last || {}).w || '')}" placeholder="kg or BW"></div><div class="grow"><label>Last reps</label><input name="lr" value="${esc((e.last || {}).r || '')}"></div></div>
    ${isNew ? '' : '<p><button class="del mini" id="exDel">Delete card</button></p>'}`, f => {
    if (!f.name.value.trim()) return false;
    const o = isNew ? { id: uid() } : e;
    Object.assign(o, { name: f.name.value.trim(), group: f.group.value, src: f.src.value, sets: parseInt(f.sets.value) || 3, reps: f.reps.value.trim() || '10', cues: f.cues.value.trim(), last: f.lw.value.trim() ? { w: f.lw.value.trim(), r: f.lr.value.trim() } : undefined });
    if (isNew) t.ex.push(o);
  }, isNew ? 'Add' : 'Save');
  const del = $('#exDel', body); if (del) del.onclick = ev => { ev.preventDefault(); t.ex = t.ex.filter(x => x !== e); for (const s of t.sessions) s.ex = s.ex.filter(x => x !== e.id); save(); closeDlg(); render(); };
}

// ---------- ENERGY + WEEKLY REPORT ----------
// Science used here (Nov 2026 notes in concept-notes.md):
// - watch "calories burned" is unreliable (often 25%+ off), so burned kcal is shown for info and is NOT added back to "kcal left"
// - real daily burn = average eaten + (weight lost × 7700 kcal/kg) / days, over 2-3 weeks (adaptive TDEE)
// - the week before a period burns ~100-200 kcal/day more and weight holds water, so the target gets +150 and weigh-ins are read with that in mind
const PMS_EXTRA = 150, KCAL_PER_KG = 7700;
const isPMS = d => { const ci = cycleInfo(d); return !!ci && ci.phase === 'PMS week'; };
const kcalFor = d => S.settings.kcal + (isPMS(d) ? PMS_EXTRA : 0);
function burnedOn(d) {
  const t = S.train || {}, w = ((t.watch || {})[d] || {}).kcal || 0;
  const cardio = (t.logs || []).filter(l => l.date === d).flatMap(l => l.items).filter(i => i.cardio).reduce((a, i) => a + num(i.kcal), 0);
  return Math.max(w, cardio);
}
const mealsOn = d => (S.log[d] || []);
const loggedDay = d => !onHoliday(d) && mealsOn(d).filter(e => e.slot !== UNPL).length >= 2;
// real burn from food logs + weight trend, over the 21 days ending on `end`
function realBurn(end) {
  const start = addDays(end, -20), days = Array.from({ length: 21 }, (_, i) => addDays(start, i)).filter(loggedDay);
  const w0 = avgW(addDays(start, 6)), w1 = avgW(end);
  if (days.length < 12 || !w0 || !w1) return null;
  const eat = days.reduce((a, d) => a + sumM(mealsOn(d)).kcal, 0) / days.length;
  return { burn: r0(eat + (w0 - w1) * KCAL_PER_KG / 14), eat: r0(eat), days: days.length };
}
function weekReport(mon) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), s = S.settings, end = days[6];
  const logged = days.filter(loggedDay), tots = logged.map(d => sumM(mealsOn(d)));
  const avgEat = logged.length ? r0(tots.reduce((a, t) => a + t.kcal, 0) / logged.length) : 0;
  const avgTarget = logged.length ? r0(logged.reduce((a, d) => a + kcalFor(d), 0) / logged.length) : s.kcal;
  const pDays = tots.filter(t => t.p >= s.p * .9).length, fibDays = tots.filter(t => t.fib >= s.fib * .9).length;
  const unpl = days.flatMap(d => mealsOn(d).filter(e => e.slot === UNPL)), unplK = r0(unpl.reduce((a, e) => a + e.kcal, 0));
  const whyC = {}; unpl.forEach(e => e.why && (whyC[e.why] = (whyC[e.why] || 0) + 1)); const topWhy = Object.entries(whyC).sort((a, b) => b[1] - a[1])[0];
  const hungry = days.reduce((a, d) => a + Object.values(((S.day[d] || {}).full) || {}).filter(x => x === 'hungry').length, 0);
  const busy = days.flatMap(d => Object.values(((S.day[d] || {}).skip) || {})).filter(r => r === 'busy').length;
  const tooFull = days.flatMap(d => Object.entries(((S.day[d] || {}).full) || {}).filter(([, v]) => v === 'toofull').map(([sl]) => mealsOn(d).filter(e => e.slot === sl).reduce((a, e) => a + (e.g || 0), 0)));
  const patterns = [];
  if (tooFull.length >= 2) patterns.push(`Too full ${tooFull.length} times, at about ${r0(tooFull.reduce((a, x) => a + x, 0) / tooFull.length)} g a meal. Your comfortable size is ${portionLimit().g} g: plate that much, stop, wait 20 minutes.`);
  if (busy >= 3) patterns.push(`Skipped ${busy} meals for being busy. Keep a shake or a protein snack within reach for those days.`);
  if (unpl.length >= 3) patterns.push(`${unpl.length} unplanned (${unplK} kcal).${topWhy && topWhy[1] >= 2 ? ` Mostly "${(WHY.find(w => w[0] === topWhy[0]) || [, topWhy[0]])[1]}": ${WHY_TIP[topWhy[0]] || ''}` : ''}`);
  const t = S.train || {}, sess = (t.logs || []).filter(l => days.includes(l.date));
  const cardioMin = r0(sess.flatMap(l => l.items).filter(i => i.cardio).reduce((a, i) => a + num(i.min), 0));
  const steps = days.map(d => ((t.watch || {})[d] || {}).steps).filter(Boolean), avgSteps = steps.length ? r0(steps.reduce((a, x) => a + x, 0) / steps.length) : 0;
  const burned = r0(days.reduce((a, d) => a + burnedOn(d), 0));
  const wEnd = avgW(end), wPrev = avgW(addDays(end, -7)), dW = wEnd && wPrev ? r1(wEnd - wPrev) : null;
  const pmsEnd = isPMS(end) || (cycleInfo(end) || {}).day <= 3, rb = realBurn(end);
  const smokeFree = B().smoke && daysBetween(B().smoke.since, end) >= 7;
  // wins: things that went right
  const wins = [];
  if (dW != null && dW < 0) wins.push(`⚖ −${Math.abs(dW)} kg on your 7-day average`);
  if (logged.length >= 6) wins.push(`📒 ${logged.length}/7 days logged`);
  if (pDays >= 5) wins.push(`💪 protein hit on ${pDays} days`);
  if (sess.length >= 3) wins.push(`◇ ${sess.length} sessions done`);
  if (avgSteps >= 8000) wins.push(`👟 ${avgSteps.toLocaleString('en-GB')} steps a day`);
  if (fibDays >= 4) wins.push(`🌾 fibre hit on ${fibDays} days`);
  if (smokeFree) wins.push('🚭 smoke-free all week');
  if (logged.length >= 4 && Math.abs(avgEat - avgTarget) <= 100) wins.push('🎯 right on your calorie target');
  // one fix: the biggest gap, in priority order
  let fix = '';
  if (logged.length < 5) fix = `Only ${logged.length} days logged. Log at least 5 so the report (and your real burn) can see the truth. Rough guesses are fine.`;
  else if (avgEat < 1300) fix = `You averaged ${avgEat} kcal. That's too low for the sleeve plan and makes you lose muscle. Add a shake or an extra protein snack.`;
  else if (pDays < 4) fix = `Protein hit on only ${pDays} days. Protein first at each meal, and a shake on gym days, protects muscle while you lose fat.`;
  else if (unplK >= 600) fix = `Unplanned food added ${unplK} kcal${topWhy ? `, mostly "${(WHY.find(w => w[0] === topWhy[0]) || [, topWhy[0]])[1]}"` : ''}. Plan a treat into that moment instead.`;
  else if (hungry >= 4) fix = `You were still hungry after ${hungry} meals. Make those meals bigger on protein and fibre (eggs, peas, lentils, chia), not more snacks.`;
  else if (avgEat > avgTarget + 120) fix = `You averaged ${avgEat - avgTarget} kcal a day over target. Check portion sizes on the biggest meal.`;
  else if (rb && (rb.burn - avgTarget) * 7 / KCAL_PER_KG < .5) fix = `Your real burn is about ${rb.burn} kcal, so ${avgTarget} kcal only loses ~${r1(Math.max(0, (rb.burn - avgTarget) * 7 / KCAL_PER_KG))} kg a week. Try ${Math.max(1500, r0((rb.burn - 880) / 50) * 50)} kcal, or add 2,000 steps a day.`;
  else if (sess.length < 3) fix = `Only ${sess.length} session${sess.length === 1 ? '' : 's'} this week. Strength training keeps the weight you lose as fat, not muscle.`;
  return { days, logged, avgEat, avgTarget, pDays, unplK, hungry, patterns, sess, cardioMin, avgSteps, burned, wEnd, dW, pmsEnd, rb, wins, fix };
}
function reportDialog(mon = addDays(monday(today()), -7)) {
  const r = weekReport(mon), s = S.settings;
  const kgWeek = r.rb ? r1((r.rb.burn - r.avgTarget) * 7 / KCAL_PER_KG) : null;
  const body = dialog(`<div class="row"><button class="mini" data-rw="-7">‹</button><h2 class="grow center" style="margin:0">Week of ${fmtDay(mon)}</h2><button class="mini" data-rw="7" ${addDays(mon, 7) > today() ? 'disabled' : ''}>›</button></div>
    ${r.wins.length ? `<h3>Wins</h3><div class="chips">${r.wins.map(w => `<span class="chip win">${w}</span>`).join('')}</div>` : ''}
    <h3>Your numbers</h3>
    <ul class="list rep">
      <li><span class="grow">Eaten (avg, logged days)</span><b>${r.logged.length ? r.avgEat + ' / ' + r.avgTarget : '—'}</b></li>
      <li><span class="grow">Weight (7-day avg)</span><b>${r.wEnd ? r1(r.wEnd) + ' kg' : '—'}${r.dW != null ? ` <span class="${r.dW <= 0 ? 'good' : 'muted'}">${r.dW <= 0 ? '▼' : '▲'} ${Math.abs(r.dW)}</span>` : ''}</b></li>
      <li><span class="grow">Plan pace</span><b>−0.8 kg/week</b></li>
      <li><span class="grow">Protein days</span><b>${r.pDays}/${r.logged.length || 7}</b></li>
      <li><span class="grow">Sessions · cardio</span><b>${r.sess.length} · ${r.cardioMin} min</b></li>
      <li><span class="grow">Steps a day</span><b>${r.avgSteps ? r.avgSteps.toLocaleString('en-GB') : '—'}</b></li>
      <li><span class="grow"><span class="fire">🔥</span> Burned (watch)</span><b>${r.burned ? r.burned + ' kcal' : '—'}</b></li>
      ${r.unplK ? `<li><span class="grow">Unplanned</span><b>${r.unplK} kcal</b></li>` : ''}
    </ul>
    ${r.pmsEnd && r.dW != null && r.dW > 0 ? '<div class="note sm">🩸 The week ended in PMS/period days. Weight holds water then, so a rise now is mostly water, not fat. Judge it next week.</div>' : ''}
    <h3>Your real burn</h3>
    ${r.rb ? `<p class="small">From ${r.rb.days} logged days and your weight trend, your body burns about <b>${r.rb.burn} kcal a day</b>. At ${r.avgTarget} kcal that's about <b>${Math.max(0, kgWeek)} kg a week</b>.</p>`
      : '<p class="muted small">Needs about 2–3 weeks of food logs and weigh-ins. It gets more accurate every week.</p>'}
    ${r.patterns.length ? `<h3>Patterns</h3>${r.patterns.map(x => `<div class="note info sm">${x}</div>`).join('')}` : ''}
    ${sleepReport(r.days)}
    ${energyReport(r.days)}
    <h3>One fix for this week</h3><div class="note ${r.fix ? 'warn' : ''} sm">${r.fix || 'Nothing to fix. Keep doing exactly this. ✨'}</div>
    <p class="muted small">Watch calories are shown for interest only and aren't added back to your food: watches often overcount by 25% or more.</p>`, null);
  $$('[data-rw]', body).forEach(b => b.onclick = e => { e.preventDefault(); reportDialog(addDays(mon, +b.dataset.rw)); });
}

// ---------- WAKE-UP ----------
// S.body.wake = { day: 'HH:MM' }, target S.settings.wakeBy (default 07:00, 10 min grace).
// Streak = on-time days in a row; today doesn't break it until it's logged late.
const WAKE_GRACE = 10;
const wakeBy = () => S.settings.wakeBy || '08:00';
// 2 Dec 2026: new wake-up goal 8:00
function wakeV2() { if (S.wakeV2) return; S.settings.wakeBy = '08:00'; if (typeof ensureWakeGoal === 'function') try { ensureWakeGoal(); } catch (e) {} S.wakeV2 = 1; save(); }
const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const onTime = d => { const t = (B().wake || {})[d]; return !!t && mins(t) <= mins(wakeBy()) + WAKE_GRACE; };
// the 7:00 goal is for weekdays at home; weekends and holidays don't count and don't break the streak
// (the I'm up button stays: it starts the day and measures sleep, goal there is 8 h+)
const wakeGoalDay = d => { const w = parseDay(d).getDay(); return w > 0 && w < 6 && !onHoliday(d); };
const SLEEP_GOAL = 8;
function wakeStreak(to = today()) {
  let d = to, n = 0;
  if (!(B().wake || {})[d]) d = addDays(d, -1);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) { if (!wakeGoalDay(d)) continue; if (!onTime(d)) break; n++; }
  return n;
}
function ensureWakeGoal() {
  const L = G().list, old = L.find(g => g.id === 'wake7' && g.s === 'Up by 7:00 every day'); if (old) { old.s = 'Up by 7:00 on weekdays (weekends and holidays: 8 h+ sleep)'; save(); }
  if (L.some(g => g.track === 'wake')) return;
  L.push({ id: 'wake7', icon: '🌅', title: 'Wake up at 7:00', track: 'wake', start: 0, target: 21, unit: 'days', log: [],
    s: 'Up by 7:00 on weekdays (weekends and holidays: 8 h+ sleep)', m: '21 days in a row, logged on Today', a: 'Phone across the room, bed by 23:00', r: 'Calm mornings, time for the gym and breakfast' });
  save();
}
function wakeCard(d) {
  const wt = (B().wake || {})[d], dd = S.day[d] ||= {};
  if (wt && dd.wakeSkipFor !== wt) { wakeSkips(d); dd.wakeSkipFor = wt; save(); }
  const t = (B().wake || {})[d], st = wakeStreak(d), by = wakeBy();
  if (!wakeGoalDay(d)) { // weekend / holiday: no alarm goal, just 8 h+ sleep
    const why = onHoliday(d) ? 'holiday' : 'weekend', h = typeof sleepHours === 'function' ? sleepHours(addDays(d, -1)) : null;
    const streak = st ? ` · <span class="fire">🔥</span> ${st}/21 paused` : '';
    if (!t) return d === today() ? `<div class="card compact"><div class="row"><div class="grow"><div class="muted small">Woke up · ${why}, no alarm · goal ${SLEEP_GOAL} h+ sleep${streak}</div><div>🌅 Good morning</div></div><button class="primary mini" id="wakeNow">I'm up</button><button class="mini ghost" id="wakeSet">Set time</button></div></div>` : '';
    return `<div class="card compact"><div class="row"><div class="grow"><div class="muted small">Woke up · ${why}, no alarm${streak}</div><div>🌅 ${t}${h != null ? ` · 😴 ${fmtH(h)} ${h >= SLEEP_GOAL ? '✓' : `<span class="muted small">under ${SLEEP_GOAL} h</span>`}` : ''}</div></div><button class="mini ghost" id="wakeSet">Edit</button></div></div>`;
  }
  if (!t) return d === today() ? `<div class="card compact"><div class="row"><div class="grow"><div class="muted small">Woke up · goal ${by}${st ? ` · <span class="fire">🔥</span> ${st} day streak` : ''}</div><div>🌅 Good morning</div></div><button class="primary mini" id="wakeNow">I'm up</button><button class="mini ghost" id="wakeSet">Set time</button></div></div>` : '';
  const ok = onTime(d);
  return `<div class="card compact"><div class="row"><div class="grow"><div class="muted small">Woke up · goal ${by}</div><div>🌅 ${t} ${ok ? '✓' : '<span class="muted small">late</span>'} · ${st >= 21 ? '🏆 21 days!' : `<span class="fire">🔥</span> ${st}/21`}</div></div><button class="mini ghost" id="wakeSet">Edit</button></div></div>`;
}
// meals whose time was before you woke up are marked skipped ("Still asleep"); moving the wake time earlier undoes it
function wakeSkips(d) {
  const t = (B().wake || {})[d]; if (!t) return [];
  const dd = S.day[d] ||= {}, sk = dd.skip ||= {}, out = [];
  for (const sl of SLOTS) {
    // breakfast moves to when you wake, unless lunch is under 2 h away
    const before = sl.id === 'Breakfast' ? mins(SLOTS.find(x => x.id === 'Lunch').time) - mins(t) < 120 : mins(sl.time) < mins(t), eaten = (S.log[d] || []).some(e => e.slot === sl.id);
    if (before && !eaten && !sk[sl.id]) { sk[sl.id] = 'asleep'; out.push(sl.id); }
    if (!before && sk[sl.id] === 'asleep') delete sk[sl.id];
  }
  return out;
}
function bindWake(v, d) {
  const w = () => (B().wake ||= {});
  const n = $('#wakeNow', v); if (n) n.onclick = () => { w()[d] = new Date().toTimeString().slice(0, 5); ensureWakeGoal(); const sk = wakeSkips(d); save(); render(); if (d === today() && S.affDay !== today()) { S.affDay = today(); save(); setTimeout(() => affirmations(true), 700); } toast(!wakeGoalDay(d) ? 'Good morning 🌅 No alarm today' : onTime(d) ? `On time 🌅 ${wakeStreak(d)} in a row` : `Logged${sk.length ? '. Skipped ' + sk.join(', ') : ''}. Tomorrow is a new start`); };
  const e = $('#wakeSet', v); if (e) e.onclick = () => dialog(`<h2>Woke up</h2><label>Time</label><input type="time" name="t" value="${w()[d] || wakeBy()}"><label>Goal time</label><input type="time" name="by" value="${wakeBy()}">${w()[d] ? '<p><button class="mini del" id="wakeDel">Remove</button></p>' : ''}`, f => {
    if (f.t.value) w()[d] = f.t.value; if (f.by.value) S.settings.wakeBy = f.by.value; ensureWakeGoal(); const sk = wakeSkips(d); if (sk.length) toast('Skipped ' + sk.join(', ') + ' (asleep)'); });
  const del = $('#wakeDel'); if (del) del.onclick = ev => { ev.preventDefault(); delete w()[d]; const sk = (S.day[d] || {}).skip || {}; for (const k of Object.keys(sk)) if (sk[k] === 'asleep') delete sk[k]; save(); closeDlg(); render(); };
}

// ---------- GOALS ----------
// S.goals = { list:[goal], board:[{id,img,cap,goal,done}] }
// goal = { id, icon, title, s, m, a, r, due, track:'weight'|'smoke'|'manual'|'check'|'habit', per:'day'|'week', start, target, unit, log:[{d,v}], checks:[names], ticks:{'YYYY-MM':[i]}, todos:[{t,done}], done, sort }
// No points: progress is the reward (flags on the bar, streaks, how far you've come, photos).
const G = () => { const g = S.goals ||= {}; g.list ||= []; g.board ||= []; return g; };
const TRACKS = { habit: 'Habit: an amount every day or week', manual: 'A number I log (saved €, %, score)', weight: 'Weight (reads Body)', check: 'Monthly checklist', smoke: 'Smoke-free days (reads Body)', wake: 'Wake-up streak (reads Today)' };
const TRACK_HELP = { habit: 'Log what you did (minutes, questions). The bar fills each day or week; hitting the target builds the 🔥 streak.',
  manual: 'Log the number as it is now (e.g. 450 € saved). The bar goes from Start to Target, with ⚑ flags at 25, 50 and 75%.',
  weight: 'Reads your weigh-ins on Body (7-day average). A ⚑ flag every 2 kg.', check: 'A short test you tick each month. Each tick is its share of 100%.',
  smoke: 'Counts days since your smoke-free date on Body.', wake: 'Counts mornings in a row you tapped "I\'m up" on time.' };
// habit goals: amounts add up per day or per week (g.per). Streak = periods in a row the target was hit.
const perKey = (g, d) => g.per === 'day' ? d : monday(d);
const habitSum = (g, d = today()) => { const k = perKey(g, d); return r1((g.log || []).filter(x => perKey(g, x.d) === k).reduce((a, x) => a + x.v, 0)); };
function habitStreak(g) { const step = g.per === 'day' ? 1 : 7; let d = today(), n = 0;
  if (habitSum(g, d) < g.target) d = addDays(d, -step);
  while (n < 400 && g.target && habitSum(g, d) >= g.target) { n++; d = addDays(d, -step); }
  return n; }
const habitDots = g => { const step = g.per === 'day' ? 1 : 7; return Array.from({ length: 7 }, (_, i) => { const d = addDays(today(), -step * (6 - i)), v = habitSum(g, d); return `<i class="${v >= g.target ? 'on' : v > 0 ? 'part' : ''}" title="${fmtDay(perKey(g, d))}: ${v}"></i>`; }).join(''); };
const ym = d => d.slice(0, 7);
function goalNow(g) {
  if (g.track === 'weight') { const ds = Object.keys(B().weights).sort(), last = ds[ds.length - 1]; return last ? r1(avgW(last) || B().weights[last]) : null; }
  if (g.track === 'smoke') return B().smoke ? daysBetween(B().smoke.since, today()) : null;
  if (g.track === 'wake') return wakeStreak();
  if (g.track === 'habit') return habitSum(g);
  if (g.track === 'check') { const n = (g.checks || []).length; if (!n) return null; const t = g.ticks || {}, m = Object.keys(t).sort().pop(); return m ? Math.round(t[m].length / n * 100) : 0; }
  const l = (g.log || []).slice().sort((a, b) => a.d.localeCompare(b.d)); return l.length ? l[l.length - 1].v : null;
}
function goalStart(g) {
  if (g.track === 'weight') return g.start ?? (B().start || {}).weight ?? goalNow(g);
  return g.start ?? 0;
}
const goalTarget = g => g.track === 'check' ? 100 : g.target;
function goalPct(g) {
  const a = goalStart(g), b = goalTarget(g), c = goalNow(g);
  if (c == null || a == null || b == null || a === b) return 0;
  return Math.max(0, Math.min(1, (c - a) / (b - a)));
}
// flags: every 2 kg for weight, otherwise at 25 / 50 / 75 %
function goalFlags(g) {
  const a = goalStart(g), b = goalTarget(g); if (a == null || b == null || a === b) return [];
  if (g.track === 'weight') { const out = [], dir = b < a ? -1 : 1; for (let k = 2; k < Math.abs(b - a); k += 2) out.push(k); return out.map(k => ({ v: r1(a + dir * k), p: k / Math.abs(b - a), label: `${dir < 0 ? '−' : '+'}${k} kg (${r1(a + dir * k)})` })); }
  if (g.track === 'habit') return [];
  if (g.track === 'wake') return [7, 14].filter(x => x < b).map((x, i) => ({ v: x, p: x / b, label: `${i + 1} week${i ? 's' : ''}` }));
  return [.25, .5, .75].map(p => { const v = r1(a + (b - a) * p); return { v, p, label: g.track === 'check' || g.unit === '%' ? v + '%' : v + (g.unit ? ' ' + g.unit : '') }; });
}
// weeks in a row with something logged (manual / checklist goals)
function goalStreak(g) {
  const ds = ['check', 'habit'].includes(g.track) ? [] : (g.log || []).map(x => x.d); if (!ds.length) return 0;
  const wk = new Set(ds.map(monday)); let w = monday(today()), n = 0;
  if (!wk.has(w)) w = addDays(w, -7);
  while (wk.has(w)) { n++; w = addDays(w, -7); }
  return n;
}
function goalLine(g) {
  const c = goalNow(g), a = goalStart(g), b = goalTarget(g), u = g.unit ? (g.unit === '%' ? '' : ' ') + g.unit : '';
  if (c == null && g.track !== 'habit') return g.track === 'weight' ? 'Log a weight on Body to start.' : g.track === 'smoke' ? 'Starts when you set a smoke-free date on Body.' : 'Nothing logged yet.';
  const bits = [];
  if (g.track === 'weight') {
    const lost = r1(a - c), left = r1(c - b);
    bits.push(`<b>${c} kg</b> (7-day avg)`, lost > 0 ? `−${lost} kg so far` : 'Starting line', left > 0 ? `${left} to go` : 'Target reached 🎉');
    if (g.due && left > 0) { const wks = Math.max(1, daysBetween(today(), g.due) / 7); bits.push(`~${r1(left / wks)} kg/week needed`); }
  } else if (g.track === 'habit') { const st = habitStreak(g); bits.push(`<b>${c} / ${b}${u}</b> ${g.per === 'day' ? 'today' : 'this week'}`, c >= b ? 'target hit ✓' : `${r1(b - c)}${u} to go`, st ? `<span class="fire">🔥</span> ${st} ${g.per === 'day' ? 'day' : 'week'}${st > 1 ? 's' : ''} in a row` : 'streak starts when you hit it'); }
  else if (g.track === 'wake') bits.push(`<b>${c} day${c === 1 ? '' : 's'}</b> in a row up by ${wakeBy()}`, `target ${b}`);
  else if (g.track === 'smoke') bits.push(`<b>${c} days</b> smoke-free`, `best ${Math.max(B().smoke.best || 0, c)}`);
  else if (g.track === 'check') bits.push(`<b>${c}%</b> done this month`);
  else bits.push(`<b>${c}${u}</b> now`, `started at ${a}${u}`, `target ${b}${u}`);
  return bits.join(' · ');
}
const dueTxt = d => { if (!d) return ''; const n = daysBetween(today(), d); return n < 0 ? 'past the deadline' : n < 60 ? n + ' days left' : Math.round(n / 7) + ' weeks left'; };
function goalBar(g) {
  const p = goalPct(g), fl = goalFlags(g);
  return `<div class="gbar"><i style="width:${(p * 100).toFixed(1)}%"></i>${fl.map(f => `<span class="flag ${p >= f.p - 1e-9 ? 'hit' : ''}" style="left:${(f.p * 100).toFixed(1)}%" title="${esc(f.label)}">⚑</span>`).join('')}</div>`;
}
// "Not right now": parked goals wait in their own list, with no warnings or "did nothing" checks.
// Optional comeback date: on that day the goal returns to the list with a note to check the deadline.
const LATER_OPTS = [['', 'No date, I\'ll bring it back'], [1, 'In 1 month'], [3, 'In 3 months'], [6, 'In 6 months'], [12, 'In a year']];
function goalLater(g) {
  dialog(`<h2>💤 Not right now</h2><p class="muted small">${esc(g.title)} moves to its own list. No warnings and no "Did nothing" while it waits. Progress so far is kept.</p>
    <label>Bring it back</label><select name="m">${LATER_OPTS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`, f => {
    g.later = today(); const m = +f.m.value;
    if (m) { const d = parseDay(today()); d.setMonth(d.getMonth() + m); g.laterUntil = iso(d); } else delete g.laterUntil;
    toast('Parked 💤 It\'ll be here when you\'re ready'); }, 'Not now');
}
function goalBack(g, auto) { delete g.later; delete g.laterUntil; g.resumed = today(); g.back = auto ? today() : undefined; markActed(g); }
function laterWake() { for (const g of G().list) if (g.later && g.laterUntil && g.laterUntil <= today()) { goalBack(g, true); save(); } }
function goalCard(g) {
  if (g.later) return `<div class="card goal parked"><div class="row"><div class="gicon">${esc(g.icon || '☆')}</div><div class="grow"><div class="h">${esc(g.title)}</div>
    <div class="muted small">💤 since ${fmtDay(g.later)}${g.laterUntil ? ` · back ${fmtDay(g.laterUntil)}${g.laterUntil.slice(0, 4) !== today().slice(0, 4) ? ' ' + g.laterUntil.slice(0, 4) : ''}` : ''}</div></div>
    <button class="mini" data-gback="${g.id}">Bring it back</button></div></div>`;
  const fl = goalFlags(g), p = goalPct(g), hit = fl.filter(f => p >= f.p - 1e-9).length, next = fl.find(f => p < f.p - 1e-9), st = goalStreak(g);
  const photo = G().board.find(x => x.goal === g.id && x.done);
  const smart = [['Specific', g.s], ['Measurable', g.m], ['Achievable', g.a], ['Relevant', g.r]].filter(x => x[1]);
  const month = ym(today()), ticks = ((g.ticks || {})[month]) || [];
  return `<div class="card goal ${g.done ? 'won' : ''} ${goalDanger(g) === 2 ? 'danger' : ''}" data-g="${g.id}">
    <div class="row"><div class="gicon">${esc(g.icon || '☆')}</div><div class="grow"><div class="h">${esc(g.title)}</div>
      <div class="muted small">${g.done ? '🏆 Achieved ' + fmtDay(g.done) : [dueTxt(g.due), g.due ? 'by ' + fmtDay(g.due) + (g.due.slice(0, 4) !== today().slice(0, 4) ? ' ' + g.due.slice(0, 4) : '') : ''].filter(Boolean).join(' · ')}</div></div>
      <button class="icon" data-gedit="${g.id}" title="Edit">✎</button></div>
    ${g.back ? `<div class="note info sm">💤 Back from Not right now.${g.due && g.due < addDays(today(), 30) ? ' Check the deadline, it may need moving.' : ''} <button class="mini" data-gbackok="${g.id}">OK</button></div>` : ''}
    ${goalWarn(g)}
    ${photo ? `<div class="polaroid small-p"><img src="${photo.mine || photo.img}" alt=""><div class="cap">${esc(photo.cap || '')}</div></div>` : ''}
    ${goalBar(g)}
    <div class="small">${goalLine(g)}</div>
    ${g.track === 'habit' ? `<div class="hdots" title="last 7 ${g.per === 'day' ? 'days' : 'weeks'}">${habitDots(g)}<span class="muted small">last 7 ${g.per === 'day' ? 'days' : 'weeks'}</span></div>` : ''}
    ${(g.todos || []).length ? `<div class="muted small" style="margin-top:8px">To do (${g.todos.filter(t => t.done).length}/${g.todos.length})</div><ul class="list todo">${g.todos.map((t, i) => `<li data-gtodo="${g.id}|${i}" class="${t.done ? 'done' : ''}"><span>${t.done ? '☑' : '☐'}</span><div class="grow small">${esc(t.t)}</div>${t.done ? `<span class="muted small">${fmtDay(t.done)}</span>` : ''}</li>`).join('')}</ul>` : ''}
    ${fl.length ? `<div class="muted small">⚑ ${hit} of ${fl.length} flags${next ? ` · next: ${esc(next.label)}` : ''}${st > 1 ? ` · <span class="fire">🔥</span> ${st} weeks in a row` : ''}</div>` : st > 1 ? `<div class="muted small"><span class="fire">🔥</span> ${st} weeks in a row</div>` : ''}
    ${g.track === 'check' && !g.done ? `<div class="muted small" style="margin-top:8px">Log ${new Date().toLocaleDateString('en-GB', { month: 'long' })}: tap what's done (starts fresh each month)</div><div class="row wrap gap">${(g.checks || []).map((c, i) => `<button class="chip ${ticks.includes(i) ? 'on' : ''}" data-gtick="${g.id}|${i}">${ticks.includes(i) ? '✓ ' : ''}${esc(c)}</button>`).join('')}</div>` : ''}
    ${smart.length ? `<details><summary class="muted small">SMART</summary>${smart.map(([k, t]) => `<div class="small"><b>${k}:</b> ${esc(t)}</div>`).join('')}</details>` : ''}
    ${g.done ? '' : `<div class="row gap">${['manual', 'habit'].includes(g.track) ? `<button class="mini primary" data-glog="${g.id}">＋ Log ${esc(g.unit || 'progress')}</button>` : g.track === 'weight' ? '<button class="mini primary" data-gweigh="1">＋ Weigh in</button>' : ''}${nothingBtn(g)}</div><div class="row gap goalmeta"><div class="grow"></div><button class="mini ghost" data-glater="${g.id}">💤 Not now</button><button class="mini ghost" data-gwin="${g.id}">🏆 Achieved</button></div>`}
  </div>`;
}
function farCard() {
  const b = B(), st = b.start || {}, bits = [];
  const ds = Object.keys(b.weights).sort(), last = ds[ds.length - 1];
  if (st.weight && last) { const lost = r1(st.weight - (avgW(last) || b.weights[last])); if (lost > 0) bits.push(['⚖', `−${lost} kg`]); }
  const ms = Object.keys(b.meas).sort(), lm = b.meas[ms[ms.length - 1]] || {};
  if (st.waist && lm.waist && st.waist > lm.waist) bits.push(['〰', `−${r1(st.waist - lm.waist)} cm waist`]);
  if (st.hips && lm.hips && st.hips > lm.hips) bits.push(['〰', `−${r1(st.hips - lm.hips)} cm hips`]);
  if (b.smoke) { const n = daysBetween(b.smoke.since, today()); if (n > 0) bits.push(['🚭', `${n} days smoke-free`]); }
  const tl = S.train && S.train.logs ? S.train.logs.length : 0; if (tl) bits.push(['◇', `${tl} session${tl > 1 ? 's' : ''} trained`]);
  const won = G().list.filter(g => g.done).length; if (won) bits.push(['🏆', `${won} goal${won > 1 ? 's' : ''} achieved`]);
  if (!bits.length) return '';
  return `<div class="card compact far"><div class="muted small">How far you've come${st.date ? ' since ' + fmtDay(st.date) : ''}</div><div class="row wrap gap">${bits.map(([i, t]) => `<span class="chip">${i} ${t}</span>`).join('')}</div></div>`;
}
const winName = (x, i) => (String(x.cap || '').toLowerCase().replace(/[^a-z0-9ąčęėįšųūž]+/g, '_').replace(/^_|_$/g, '').slice(0, 14) || 'dream_' + String((i || 0) + 1).padStart(2, '0')) + '.jpeg';
const polaroid = (x, i) => `<div class="polaroid" data-vb="${x.id}" style="--r:${(i * 7 % 9 - 4) * .6}deg"><div class="wbar nopx"><span>${esc(winName(x, i))}</span><span>▢ ‒ ✕</span></div><img src="${x.mine || x.img}" alt="">${x.mine ? `<img class="inset" src="${x.img}" alt="">` : ''}${x.done ? '<span class="won-tag">🏆</span>' : ''}<div class="cap">${esc(x.cap || '')}</div></div>`;
// ---------- MORNING AFFIRMATIONS ----------
// First open of the day before 10:00: the vision board slides up as a carousel (swipe), caption = affirmation.
// Also on the Goals board with ▶. Shown once a day (S.affDay).
// morning affirmations: old-school pop-up windows piled on the screen, shown when you tap "I'm up"; close each one with ✕ (say it out loud first)
function affirmations(force) {
  const list = G().board.filter(x => !x.arch && (x.mine || x.img));
  if (!list.length || $('#aff')) return;
  if (!force) { if (S.affDay === today() || new Date().getHours() >= 10) return; S.affDay = today(); save(); }
  const el = document.createElement('div'); el.id = 'aff';
  const W = Math.min(innerWidth - 40, 340);
  el.innerHTML = `<div class="aff-hint">Good morning ✨ Say each one out loud, then ✕ it</div>` + list.map((x, i) => {
    const left = 12 + ((i * 37) % Math.max(20, innerWidth - W - 24)), top = 60 + ((i * 53) % Math.max(40, innerHeight - 460));
    return `<div class="popwin" style="left:${left}px;top:${top}px;width:${W}px;z-index:${i + 1};--r:${(i * 5 % 7 - 3) * .5}deg">
      <div class="wbar nopx"><span>${esc(winName(x, i).replace('.jpeg', '.exe'))}</span><button class="popx" aria-label="Close">✕</button></div>
      <img src="${x.mine || x.img}" alt=""><p class="aff-cap">${esc(x.cap || '')}</p></div>`; }).join('');
  document.body.appendChild(el); pxEmoji(el);
  $$('.popx', el).forEach(b => b.onclick = () => { b.closest('.popwin').remove(); if (!$('.popwin', el)) { el.remove(); toast('All closed. Go get it ✨'); } });
  el.onclick = e => { if (e.target === el) el.remove(); };
}
function boardView() {
  const all = G().board, bd = all.filter(x => !x.arch), ar = all.filter(x => x.arch);
  return `<div class="row" style="margin:18px 2px 8px"><h2 class="grow">Vision board</h2>${bd.length ? '<button class="mini" id="affPlay">▶</button>' : ''}<label class="btn mini">＋ Photo<input type="file" id="vbAdd" accept="image/*" multiple hidden></label></div>
    ${bd.length ? `<div class="board">${bd.map(polaroid).join('')}</div>`
      : `<div class="card muted small">Add photos that pull you toward your goals: the body, the fight, the places, the life. When you achieve a goal, its photo lands here too.</div>`}
    ${ar.length ? `<details class="card"><summary>🗄 Archived photos (${ar.length})</summary><div class="board" style="margin-top:10px">${ar.map(polaroid).join('')}</div></details>` : ''}`;
}
VIEWS.goals = () => {
  laterWake();
  const L = G().list, arch = L.filter(g => g.arch), later = L.filter(g => g.later && !g.done && !g.arch), open = L.filter(g => !g.done && !g.arch && !g.later).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), won = L.filter(g => g.done && !g.arch);
  return `${farCard()}
    <div class="row" style="margin:-4px 0 12px"><button class="mini ${dowIdx(today()) <= 1 ? 'primary' : ''}" id="gRep">📈 Weekly report${dowIdx(today()) <= 1 ? ' · last week is ready' : ''}</button></div>
    ${(() => { const main = open.find(g => g.id === 'weight'), rest = open.filter(g => g !== main);
      return (main ? `<h2 class="gsec">Main goal</h2>${goalCard(main)}${weekCheck()}` : '') + (rest.length ? `<h2 class="gsec">${main ? 'Also on the go' : 'Goals'}</h2>${rest.map(goalCard).join('')}` : '')
        || '<div class="card muted">No goals yet. Tap ＋ Goal, or paste the goals Claude sent you in Settings → 📋 Paste data.</div>'; })()}
    <div class="row"><button class="mini" id="gAdd">＋ Goal</button></div>
    ${later.length ? `<details class="card"><summary>💤 Not right now (${later.length})</summary>${later.map(goalCard).join('')}</details>` : ''}
    ${won.length ? `<details class="card"><summary>🏆 Achieved (${won.length})</summary>${won.map(goalCard).join('')}</details>` : ''}
    ${arch.length ? `<details class="card"><summary>🗄 Archived goals (${arch.length})</summary>${arch.map(goalCard).join('')}</details>` : ''}
    ${boardView()}`;
};
BIND.goals = v => {
  bindGoalPush(v);
  $('#gAdd', v).onclick = () => goalEdit();
  $('#gRep', v).onclick = () => reportDialog();
  $$('[data-gedit]', v).forEach(x => x.onclick = () => goalEdit(x.dataset.gedit));
  $$('[data-glog]', v).forEach(x => x.onclick = () => goalLog(x.dataset.glog));
  $$('[data-gwin]', v).forEach(x => x.onclick = () => goalWin(x.dataset.gwin));
  $$('[data-glater]', v).forEach(x => x.onclick = () => goalLater(gById(x.dataset.glater)));
  $$('[data-gback]', v).forEach(x => x.onclick = () => { const g = gById(x.dataset.gback); goalBack(g); g.back = today(); save(); render(); toast('Back on your list ✨'); });
  $$('[data-gbackok]', v).forEach(x => x.onclick = () => { delete gById(x.dataset.gbackok).back; save(); render(); });
  $$('[data-gtick]', v).forEach(x => x.onclick = () => {
    const [id, i] = x.dataset.gtick.split('|'), g = G().list.find(y => y.id === id), m = ym(today()), t = (g.ticks ||= {})[m] ||= [], n = +i;
    t.includes(n) ? t.splice(t.indexOf(n), 1) : t.push(n); markActed(g); S.goalsTouched = today(); save(); render(); });
  $$('[data-gweigh]', v).forEach(x => x.onclick = () => { const b = B(); dialog(`<h2>⚖ Weigh in</h2><div class="row"><div class="grow"><label>Weight (kg)</label><input name="w" inputmode="decimal" autofocus></div><div class="grow"><label>Date</label><input type="date" name="d" value="${today()}"></div></div><p class="muted small">Same as logging it on Body. The goal uses your 7-day average.</p>`, f => { const w = num(f.w.value), d = f.d.value || today(); if (!w) return false; b.weights[d] = w; b.start ||= { date: d, weight: w }; toast('Saved ✓'); }, 'Save'); });
  $$('[data-gtodo]', v).forEach(x => x.onclick = () => { const [id, i] = x.dataset.gtodo.split('|'), t = gById(id).todos[+i]; t.done = t.done ? undefined : today(); if (t.done) markActed(gById(id)); save(); render(); if (t.done) toast('Done ✓'); });
  $$('[data-vb]', v).forEach(x => x.onclick = () => photoEdit(x.dataset.vb));
  const ap = $('#affPlay', v); if (ap) ap.onclick = () => affirmations(true);
  $('#vbAdd', v).onchange = async e => { for (const f of e.target.files) await addPhoto(f, {}); render(); };
};
const gById = id => G().list.find(g => g.id === id);
function goalEdit(id) {
  const g = id ? gById(id) : { icon: '☆', track: 'manual' }, ck = (g.checks || []).join('\n');
  const body = dialog(`<h2>${id ? 'Edit goal' : 'New goal'}</h2>
    <div class="row"><div style="width:4.5em"><label>Icon</label><input name="icon" value="${esc(g.icon || '')}"></div><div class="grow"><label>Goal</label><input name="title" value="${esc(g.title || '')}" placeholder="e.g. Pass the driving theory exam"></div></div>
    <label>Specific: what exactly?</label><textarea name="s" rows="2">${esc(g.s || '')}</textarea>
    <label>Measurable: how will you know?</label><textarea name="m" rows="2">${esc(g.m || '')}</textarea>
    <label>Achievable: why it's realistic</label><textarea name="a" rows="2">${esc(g.a || '')}</textarea>
    <label>Relevant: why it matters to you</label><textarea name="r" rows="2">${esc(g.r || '')}</textarea>
    <label>Time-bound: deadline</label><input type="date" name="due" value="${g.due || ''}">
    <label>Check in</label><select name="cadence"><option value="">Automatic (${({ day: 'daily', week: 'weekly', month: 'monthly' })[cadence(g)]})</option>${[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']].map(([k, l]) => `<option value="${k}" ${g.cadence === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <p class="muted small">How often "Did nothing" and the recommit warning look at this goal.</p>
    <label>Track progress by</label><select name="track">${Object.entries(TRACKS).map(([k, t]) => `<option value="${k}" ${g.track === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <p class="muted small" id="thelp"></p>
    <div id="perW"><label>Target is per</label><select name="per"><option value="week" ${g.per !== 'day' ? 'selected' : ''}>Week (Mon to Sun)</option><option value="day" ${g.per === 'day' ? 'selected' : ''}>Day</option></select></div>
    <div class="grid3" id="nums"><div id="startW"><label>Start</label><input name="start" inputmode="decimal" value="${g.start ?? ''}" placeholder="${g.track === 'weight' ? 'from Body' : '0'}"></div><div><label>Target</label><input name="target" inputmode="decimal" value="${g.target ?? ''}"></div><div><label>Unit</label><input name="unit" value="${esc(g.unit || '')}" placeholder="kg, %, min"></div></div>
    <div id="cks"><label>Checklist (one per line; each one ticked = its share of 100%)</label><textarea name="checks" rows="4">${esc(ck)}</textarea></div>
    <label>To do: one-off steps (one per line, tick them on the card)</label><textarea name="todos" rows="3" placeholder="e.g. Book the theory exam">${esc((g.todos || []).map(t => t.t).join('\n'))}</textarea>
    ${id ? `<div class="row gap">${g.done ? '<button class="mini" id="gReopen">Not achieved yet</button>' : ''}<button class="mini" id="gArch">${g.arch ? 'Unarchive' : '🗄 Archive'}</button><div class="grow"></div><button class="mini del" id="gDel">Delete goal</button></div>` : ''}`, f => {
    if (!f.title.value.trim()) { toast('Give it a name'); return false; }
    Object.assign(g, { icon: f.icon.value.trim() || '☆', title: f.title.value.trim(), s: f.s.value.trim(), m: f.m.value.trim(), a: f.a.value.trim(), r: f.r.value.trim(), due: f.due.value || undefined, track: f.track.value,
      start: f.start.value.trim() === '' ? undefined : num(f.start.value), target: f.target.value.trim() === '' ? undefined : num(f.target.value), unit: f.unit.value.trim() || undefined,
      checks: f.checks.value.split('\n').map(x => x.trim()).filter(Boolean), per: f.track.value === 'habit' ? f.per.value : undefined, cadence: f.cadence.value || undefined,
      todos: f.todos.value.split('\n').map(x => x.trim()).filter(Boolean).map(t => ({ t, done: ((g.todos || []).find(o => o.t === t) || {}).done })) });
    if (g.track === 'habit' && !g.target) { toast('Set a target, e.g. 450'); return false; }
    if (g.track === 'smoke' && g.unit == null) g.unit = 'days';
    if (!id) { g.id = uid(); g.log = []; g.created = today(); G().list.push(g); }
  });
  const sync = () => { const t = body.track.value; $('#cks', body).hidden = t !== 'check'; $('#nums', body).hidden = t === 'check'; $('#perW', body).hidden = t !== 'habit'; $('#startW', body).hidden = t === 'habit'; $('#thelp', body).textContent = TRACK_HELP[t] || ''; };
  body.track.onchange = sync; sync();
  const del = $('#gDel', body); if (del) del.onclick = e => { e.preventDefault(); if (!confirmInline(del)) return; S.goals.list = G().list.filter(x => x.id !== id); S.goals.board = G().board.filter(x => x.goal !== id || !x.done); save(); closeDlg(); render(); toast('Goal deleted'); };
  const ga = $('#gArch', body); if (ga) ga.onclick = e => { e.preventDefault(); g.arch = g.arch ? undefined : today(); save(); closeDlg(); render(); toast(g.arch ? 'Archived' : 'Back on your list'); };
  const ro = $('#gReopen', body); if (ro) ro.onclick = e => { e.preventDefault(); g.done = undefined; save(); closeDlg(); render(); };
}
function goalLog(id) {
  const g = gById(id), hab = g.track === 'habit', hist = (g.log || []).slice().sort((a, b) => b.d.localeCompare(a.d)).slice(0, 8);
  const quick = !hab ? [] : g.unit === 'min' ? [15, 30, 45, 90] : [...new Set([r0(g.target / 4), r0(g.target / 2), r0(g.target)])].filter(x => x > 0);
  const body = dialog(`<h2>${esc(g.icon || '')} ${esc(g.title)}</h2>
    ${hab ? `<p class="muted small">Adds to that day. ${g.per === 'day' ? 'Today' : 'This week'}: ${habitSum(g)} / ${g.target}${g.unit ? ' ' + esc(g.unit) : ''}</p><div class="chips">${quick.map(q => `<button class="chip" data-q="${q}">+${q}</button>`).join('')}</div>` : ''}
    <div class="row"><div class="grow"><label>${hab ? 'Amount' : 'Value now'}${g.unit ? ' (' + esc(g.unit) + ')' : ''}</label><input name="v" inputmode="decimal" autofocus></div><div class="grow"><label>Date</label><input type="date" name="d" value="${today()}"></div></div>
    ${hist.length ? `<h3>Recent</h3>${hist.map(x => `<div class="row small"><span class="grow">${fmtDay(x.d)}</span><b>${x.v}${g.unit ? ' ' + esc(g.unit) : ''}</b><button class="mini ghost" data-lx="${x.d}">✕</button></div>`).join('')}` : ''}`, f => {
    if (f.v.value.trim() === '') return false;
    markActed(g);
    const d = f.d.value || today(), v = num(f.v.value), old = (g.log || []).find(x => x.d === d);
    g.log = (g.log || []).filter(x => x.d !== d); g.log.push({ d, v: hab ? r1((old ? old.v : 0) + v) : v });
    toast(hab && habitSum(g) >= g.target ? 'Target hit 🔥' : 'Logged ✓');
  }, 'Log');
  $$('[data-q]', body).forEach(b => b.onclick = e => { e.preventDefault(); body.v.value = b.dataset.q; body.requestSubmit($('button[value=ok]', body)); });
  $$('[data-lx]', body).forEach(x => x.onclick = e => { e.preventDefault(); g.log = g.log.filter(y => y.d !== x.dataset.lx); save(); x.parentElement.remove(); render(); });
}
function goalWin(id) {
  const g = gById(id);
  const body = dialog(`<h2>🏆 ${esc(g.title)}</h2><p class="muted small">You did it. Add a photo of the moment for your board (optional).</p>
    <label>Achieved on</label><input type="date" name="d" value="${today()}">
    <label class="btn mini" style="margin-top:10px">📷 Add photo<input type="file" name="ph" accept="image/*" hidden></label> <span class="muted small" id="phn"></span>
    <label>Caption</label><input name="cap" value="${esc(g.title)}">`, async f => {
    g.done = f.d.value || today();
    const file = f.ph.files[0]; if (file) { await addPhoto(file, { goal: g.id, done: true, cap: f.cap.value.trim() }); render(); }
    toast('Achieved 🏆');
  }, 'Achieved');
  body.ph.onchange = () => { $('#phn', body).textContent = body.ph.files[0] ? '✓ ' + body.ph.files[0].name : ''; };
}
// photos are shrunk (max 720 px, JPEG) so many fit on the phone; they're in the backup too
function shrink(file, max = 720) {
  return new Promise((ok, bad) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .72)); };
    img.onerror = bad; img.src = url;
  });
}
async function addPhoto(file, extra) {
  try { const img = await shrink(file), x = Object.assign({ id: uid(), img, cap: '' }, extra); G().board.push(x);
    try { save(); } catch { G().board.pop(); save(); toast('Phone storage is full. Remove a photo first.'); } }
  catch { toast('Couldn\'t read that photo'); }
}
function photoEdit(pid) {
  const x = G().board.find(y => y.id === pid);
  const body = dialog(`<div class="${x.mine ? 'row' : ''}" style="gap:10px"><div class="polaroid big-p ${x.mine ? 'grow' : ''}"><img src="${x.img}" alt="">${x.mine ? '<div class="cap">Inspo</div>' : ''}</div>${x.mine ? `<div class="polaroid big-p grow"><img src="${x.mine}" alt=""><div class="cap">Me 🏆 ${fmtDay(x.done)}</div></div>` : ''}</div>
    <label>Caption</label><input name="cap" value="${esc(x.cap || '')}">
    <label>Goal</label><select name="goal"><option value="">None</option>${G().list.map(g => `<option value="${g.id}" ${x.goal === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select>
    <div class="row gap"><button class="mini" data-mv="-1">‹ Move</button><button class="mini" data-mv="1">Move ›</button><div class="grow"></div><button class="mini del" id="phDel">Remove photo</button></div>
    <div class="row gap"><label class="btn mini">${x.mine ? '📷 Replace my photo' : '🏆 Achieved: add my own photo'}<input type="file" id="phMine" accept="image/*" hidden></label>${x.mine ? '<button class="mini ghost" id="phUndo">Not achieved</button>' : ''}<div class="grow"></div><button class="mini" id="phArch">${x.arch ? 'Unarchive' : '🗄 Archive'}</button></div>`, f => {
    x.cap = f.cap.value.trim(); x.goal = f.goal.value || undefined;
  });
  $('#phMine', body).onchange = async e => { const file = e.target.files[0]; if (!file) return;
    try { const old = { mine: x.mine, done: x.done }; x.mine = await shrink(file); x.done = x.done && old.mine ? x.done : today(); x.cap = body.cap.value.trim() || x.cap;
      try { save(); } catch { Object.assign(x, old); toast('Phone storage is full. Remove a photo first.'); return; }
      closeDlg(); render(); toast('Achieved 🏆'); } catch { toast('Couldn\'t read that photo'); } };
  const un = $('#phUndo', body); if (un) un.onclick = e => { e.preventDefault(); x.mine = undefined; x.done = undefined; save(); closeDlg(); render(); };
  $('#phArch', body).onclick = e => { e.preventDefault(); x.arch = x.arch ? undefined : today(); save(); closeDlg(); render(); toast(x.arch ? 'Archived' : 'Back on the board'); };
  $$('[data-mv]', body).forEach(b => b.onclick = e => { e.preventDefault(); const bd = G().board, i = bd.indexOf(x), j = i + +b.dataset.mv; if (j < 0 || j >= bd.length) return; bd.splice(i, 1); bd.splice(j, 0, x); save(); render(); toast('Moved'); });
  const del = $('#phDel', body); del.onclick = e => { e.preventDefault(); if (!confirmInline(del)) return; S.goals.board = G().board.filter(y => y !== x); save(); closeDlg(); render(); };
}
// bulk meal cards (from Gemini or Claude) pasted in Settings → Paste data.
// { kind:'organiser-cards', cards:[{ name, slot, stars, note, partner, partnerKcal, items:[{ food, g, kcal, p, c, f, fib }] }] }
// Foods are matched by name to ones already in the app; new ones are added with the per-100 g macros given.
// A card whose name is already in the app is updated (so a tweaked card can be pasted again); its stars stay.
// training plan pasted from Gemini (Settings → Paste data or Train). Exercises merge by id (sets/reps/cues updated, your
// last weights kept); sessions replace one with the same name; week (optional) sets Mon..Sun morning/evening.
function importTrain(d) {
  const t = T(), slug = x => String(x).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let ex = 0, ses = 0;
  for (const e of d.ex || []) { if (!e.name) continue; const id = e.id || slug(e.name), old = t.ex.find(x => x.id === id || x.name.toLowerCase() === e.name.toLowerCase());
    const o = { id: old ? old.id : id, name: e.name, group: GROUPS.includes(e.group) ? e.group : 'Core', sets: +e.sets || 3, reps: String(e.reps || '10'), cues: e.cues || '', src: e.src || 'own' };
    if (old) Object.assign(old, o); else t.ex.push(o); ex++; }
  for (const s of d.sessions || []) { if (!s.name) continue; const ids = (s.ex || []).map(x => { const e = t.ex.find(y => y.id === x || y.id === slug(x) || y.name.toLowerCase() === String(x).toLowerCase()); return e && e.id; }).filter(Boolean);
    const old = t.sessions.find(x => x.name.toLowerCase() === s.name.toLowerCase()); if (old) old.ex = ids; else t.sessions.push({ id: uid(), name: s.name, src: s.src || 'own', ex: ids }); ses++; }
  let wk = 0; for (const [k, v] of Object.entries(d.week || {})) { const i = DOWS.indexOf(String(k).slice(0, 3)); if (i < 0) continue; t.week[i] = { am: (v && v.am) || '', pm: (v && v.pm) || '' }; wk++; }
  return { ex, ses, wk };
}
// pantry stock Claude sends: { kind:'organiser-pantry', items:[{ food, g (omit = have it, amount unknown; 0 = out), place, item, soon (needs eating), kcal,p,c,f,fib }], shop:[food names] }
function importPantry(d) {
  const low = x => (x || '').trim().toLowerCase(), live = S.foods.filter(f => !f.hidden);
  const find = n => live.find(f => low(f.name) === low(n)) || live.find(f => low(sn(f)) === low(n));
  let n = 0, nw = 0, sh = 0;
  for (const it of d.items || []) {
    if (!it || !it.food) continue; let f = find(it.food);
    if (!f) { f = { id: uid(), kind: it.item ? 'item' : 'food', name: it.food.trim(), brand: '', kcal: num(it.kcal), p: num(it.p), c: num(it.c), f: num(it.f), fib: num(it.fib), unit: '', unitG: 0, shop: it.shop || 'Lidl', place: it.place || 'Cupboard', cat: it.cat || (it.item ? 'Household' : 'Food'), src: 'import', su: it.item ? 'pc' : 'g', suG: 1 }; S.foods.push(f); nw++; }
    const p = S.pantry[pid(f.id)] ||= { place: it.place || f.place || 'Cupboard' };
    if (it.place) p.place = it.place;
    p.qty = it.g == null ? null : num(it.g); p.have = it.g !== 0; n++;
    if (it.soon && typeof useFirst === 'function') useFirst()[pid(f.id)] = today(); // needs eating: Tonight's dinner picks it first
  }
  S.extras ||= [];
  for (const x of d.shop || []) { const f = find(x), name = f ? sn(f) : x; if (S.extras.some(e => xName(e) === name)) continue; S.extras.push({ id: uid(), ...(f ? { key: f.key || f.id } : {}), name, qty: 1, cat: (f && f.cat) || 'Food' }); sh++; }
  save(); return { n, nw, sh };
}
function importCards(list) {
  const low = x => (x || '').trim().toLowerCase();
  const live = S.foods.filter(f => !f.hidden), findFood = n => live.find(f => low(f.name) === low(n)) || live.filter(f => low(f.sname) === low(n)).sort((a, b) => (b.key ? 1 : 0) - (a.key ? 1 : 0))[0];
  let added = 0, updated = 0, skipped = 0, newFoods = 0;
  for (const c of list || []) {
    // older prompts named the partner field after a person: "<name>": true, "<name>Kcal": 900
    const nk = Object.keys(c).find(k => k !== 'partner' && k + 'Kcal' in c); if (nk && !('partner' in c)) { c.partner = c[nk]; c.partnerKcal = c[nk + 'Kcal']; }
    if (!c || !c.name) { skipped++; continue; }
    const old = S.cards.find(x => low(x.name) === low(c.name));
    const items = [];
    for (const it of c.items || []) {
      const n = it.food || it.name, g = num(it.g); if (!n || !g) continue;
      let f = findFood(n);
      if (!f && it.kcal != null) { f = { id: uid(), kind: 'food', name: n.trim(), brand: '', kcal: num(it.kcal), p: num(it.p), c: num(it.c), f: num(it.f), fib: num(it.fib), unit: '', unitG: 0, shop: it.shop || 'Lidl', place: it.place || 'Cupboard', src: 'import' }; S.foods.push(f); newFoods++; }
      if (f) items.push(Object.assign({ foodId: f.id, g }, PARTS[it.part] ? { part: it.part } : {}));
    }
    if (!items.length) { skipped++; continue; }
    const slot = CARD_TYPES.includes(cardType(c.slot)) ? cardType(c.slot) : 'Meal';
    const note = c.note || '', method = c.method || (Array.isArray(c.steps) ? c.steps.map((x, i) => `${i + 1}. ${x}`).join('\n') : c.steps || ''), prep = num(c.prepMin || c.prep) || 0;
    const o = { name: c.name.trim(), slot, stars: old ? old.stars : Math.min(5, Math.max(1, +c.stars || 3)), items, partner: c.partner !== false && slot === 'Meal', partnerKcal: num(c.partnerKcal) || 0, long: !!c.long || prep >= 60, prep, method, note, ...(c.ahead ? { ahead: c.ahead, aheadDay: c.aheadDay ?? 6 } : {}), ...(c.home ? { home: true } : {}), ...(c.backup ? { backup: true } : {}) };
    const sv = num(c.servings); o.batch = !sv && old && isBatch(old) ? old.batch : sv > 1 ? { serv: sv, cookedG: num(c.cookedG) || (old && old.batch ? old.batch.cookedG : 0) || 0, left: old && old.batch ? old.batch.left || 0 : 0 } : undefined;
    if (old) { Object.assign(old, o); updated++; } else { S.cards.push(Object.assign({ id: uid() }, o)); added++; }
  }
  return { added, updated, skipped, newFoods };
}
const cardsToast = r => toast([r.added && `${r.added} card${r.added > 1 ? 's' : ''} added`, r.updated && `${r.updated} updated`, r.skipped && `${r.skipped} skipped`, r.newFoods && `${r.newFoods} new foods`].filter(Boolean).join(' · ') + ' ✓');
// quick paste on the Cards tab: stays on Cards so you can paste the next one straight away
function pasteCardsDialog() {
  const b = dialog(`<h2>Paste meal cards</h2><p class="muted small">Paste the JSON from Gemini. Pasting a card again with the same name updates it.</p><textarea name="t" rows="8"></textarea>`, f => {
    try { const cards = parsePasted(f.t.value).flatMap(d => Array.isArray(d) ? d : d.cards || []); if (!cards.length) throw 0; cardsToast(importCards(cards)); }
    catch { toast('That text didn\'t work. Copy the whole JSON block.'); return false; }
  }, 'Import');
  b.t.focus();
}
// Gemini often wraps JSON in ``` fences, and you may paste several blocks at once
function parsePasted(t) {
  t = t.replace(/```(json)?/gi, '').trim();
  try { return [JSON.parse(t)]; } catch {}
  return JSON.parse('[' + t.replace(/}\s*{/g, '},{') + ']');
}
// private goals import (Settings → Paste data): adds goals by id, never overwrites ones already in the app
// a goal marked replace:true updates the one with the same id (its progress log, ticks and achieved date are kept)
function mergeGoals(list) { const L = G().list; let n = 0;
  for (const g of list || []) { const old = L.find(x => x.id === g.id);
    if (!old) { L.push(Object.assign({ log: [] }, g)); n++; }
    else if (g.replace) { const keep = { log: old.log, ticks: old.ticks, done: old.done, arch: old.arch }; for (const k of Object.keys(old)) delete old[k]; Object.assign(old, g, keep); n++; } }
  return n; }

// ---------- CAT ----------
// "Did you feed the cat?": ticking it takes 1 wet food out of the pantry; warns at 3 or fewer.
const CAT_LOW = 6; // under a week of packets
const catFood = () => S.foods.find(f => f.key === 'cat-wet');
const CAT_SVG = `<svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
  <path d="M12 28 L10 8 L25 18 Q32 16 39 18 L54 8 L52 28 Q56 36 52 44 Q44 56 32 56 Q20 56 12 44 Q8 36 12 28 Z" fill="rgba(94,211,195,.08)"/>
  <path d="M15 13 L22 18 M49 13 L42 18" stroke-width="1.6" opacity=".6"/>
  <ellipse cx="24" cy="34" rx="3.2" ry="4" fill="currentColor" stroke="none"/><ellipse cx="40" cy="34" rx="3.2" ry="4" fill="currentColor" stroke="none"/>
  <circle cx="25" cy="32.5" r="1" fill="#06121b" stroke="none"/><circle cx="41" cy="32.5" r="1" fill="#06121b" stroke="none"/>
  <path d="M30 41 L34 41 L32 43.5 Z" fill="currentColor"/><path d="M32 43.5 Q32 47 28 47 M32 43.5 Q32 47 36 47"/>
  <path d="M6 38 L20 40 M6 45 L20 43 M58 38 L44 40 M58 45 L44 43" stroke-width="1.4" opacity=".7"/></svg>`;
function trainToday(d) {
  if (!S.train) return '';
  const t = T(), plans = dayPlans(d), done = t.logs.filter(l => l.date === d), all = [...new Set([...plans, ...done.map(l => l.name)])];
  if (!all.length && !t.live) return '';
  return `<div class="card compact" data-goto="train"><div class="row"><div class="grow"><div class="muted small">Training</div><div>${t.live ? '⏱ Session in progress: ' + esc(t.live.name) : all.map(x => (doneOn(d, x) ? '✓ ' : '') + esc(x)).join(' · ')}</div></div><button class="mini" id="goTrain">${t.live ? 'Continue' : 'Open'}</button></div></div>`;
}
// litter scooping, twice a day: from 07:00 a poop appears (morning), from 21:00 another (evening).
// "Poop was scooped" bags the oldest one. The times are kept for your own data, there's no "missed".
const SCOOP = [['am', 'Morning', 7], ['pm', 'Evening', 21]];
function scoopState(d) {
  const sc = ((S.day[d] || {}).scoop) || {}, h = d !== today() ? 24 : new Date().getHours() + (today() !== calToday() ? 24 : 0); // still 'yesterday' after midnight
  return SCOOP.map(([k, l, a]) => ({ k, l, a, at: sc[k], started: h >= a }));
}
const scoopsMissed = d => onHoliday(d) ? 0 : scoopState(d).filter(x => x.started && !x.at).length; // poops lying around (also shown on the pet)
function scoopRow(d) {
  const st = scoopState(d), todo = st.find(x => x.started && !x.at);
  const slot = x => `<span class="scoop ${x.at ? 'done' : x.started ? 'poop' : 'later'}" title="${x.l}${x.at ? ' scooped ' + x.at : ''}">${x.at ? pxSvg(PX_TABS.bag, 'pxi') : x.started ? pxSvg(PX_ICONS['💩'], 'pxi') : '<span class="muted small">' + String(x.a).padStart(2, '0') + ':00</span>'}</span>`;
  return `<div class="row scooprow"><div class="grow small"><span class="muted">Litter</span> ${st.map(slot).join('')}</div>${todo ? `<button class="mini primary" data-scoop="${todo.k}">Poop was scooped</button>` : ''}</div>`;
}
// cat meals: half a packet in the morning (from 07:00) and half in the evening (from 20:00). She cries while a
// started meal isn't given, like the litter poops. ＋1 still adds a whole extra packet any time.
const CAT_MEALS = [['am', 'Morning', 7], ['pm', 'Evening', 20]];
function catMealState(d) {
  const dd = S.day[d] || {}, m = dd.catMeals || (dd.catFed && !dd.catLog ? { am: 'fed' } : {}), h = d !== today() ? 24 : new Date().getHours() + (today() !== calToday() ? 24 : 0);
  return CAT_MEALS.map(([k, l, a]) => ({ k, l, a, at: m[k], started: h >= a }));
}
const catHungry = d => !onHoliday(d) && catMealState(d).some(x => x.started && !x.at);
function catFeed(d, k, n) {
  const dd = S.day[d] ||= {}, f = catFood(), p = f && S.pantry[f.id];
  if (k === 'undo') { const last = (dd.catLog || []).pop(); if (!last) return; if (last.k !== 'extra') delete (dd.catMeals || {})[last.k]; n = -last.n; dd.catFed = Math.max(0, r1((dd.catFed || 0) + n)); if (p && p.qty != null) { p.qty = r1(p.qty + (last.took ?? last.n)); p.have = p.qty > 0; } save(); render(); return; }
  else { (dd.catLog ||= []).push({ k, n, took: p && p.qty != null ? Math.min(n, p.qty) : n, at: new Date().toTimeString().slice(0, 5) }); if (k !== 'extra') (dd.catMeals ||= {})[k] = new Date().toTimeString().slice(0, 5); }
  dd.catFed = Math.max(0, r1((dd.catFed || 0) + n));
  if (p && p.qty != null) { p.qty = Math.max(0, r1(p.qty - n)); p.have = p.qty > 0; }
  save(); render();
}
function catCard(d) {
  if (onHoliday(d)) return catHotelCard(d);
  const f = catFood(), dd = S.day[d] || {}, fed = dd.catFed || 0, left = f && S.pantry[f.id] ? pantryQty(f.id) : null;
  const low = left != null && left <= CAT_LOW, st = catMealState(d), todo = st.find(x => x.started && !x.at), hungry = !!todo, extra = (dd.catLog || []).filter(x => x.k === 'extra').length;
  const slot = x => `<span class="scoop ${x.at ? 'done' : x.started ? 'poop' : 'later'}" title="${x.l}${x.at ? ' fed ' + x.at : ''}">${x.at ? '🍽️' : x.started ? '😿' : '<span class="muted small">' + String(x.a).padStart(2, '0') + ':00</span>'}</span>`;
  return `<div class="card cat ${hungry ? '' : 'fed'}"><div class="row"><span class="cathead">${!hungry ? pxSvg(PX_TABS.catface, 'pxcathead') : `<span class="catcry">${pxSvg(PX_TABS.catcry1, 'pxcathead f1')}${pxSvg(PX_TABS.catcry2, 'pxcathead f2')}</span>`}</span>
    <div class="grow"><div class="h">${hungry ? `${todo.l} food time!` : st.every(x => x.at) ? 'Cat is fed for today ✓' : st[0].at ? 'Breakfast done ✓' : 'Cat is fine'}</div>
      <div class="muted small">${left == null ? 'Add wet cat food to the pantry to count it' : `${left === Infinity ? '' : r1(left)} wet food left`}${fed ? ` · ${r1(fed)} packet${fed === 1 ? '' : 's'} today` : ''}${extra ? ` (${extra} extra)` : ''}</div></div>
    ${(dd.catLog || []).length ? '<button class="mini ghost" data-catf="undo">Undo</button>' : ''}</div>
    <div class="row scooprow"><div class="grow small"><span class="muted">Food ½</span> ${st.map(slot).join('')}</div>${todo ? `<button class="mini primary" data-catf="${todo.k}">Fed ½</button>` : ''}<button class="mini" data-catf="extra" title="A whole extra packet">＋1</button></div>
    ${scoopRow(d)}
    ${low ? `<div class="note warn sm">Only ${r1(left)} wet food left. <button class="mini" id="catShop">Add to shopping</button></div>` : ''}</div>`;
}
function bindCat(v, d) {
  $$('[data-catf]', v).forEach(b => b.onclick = () => { const k = b.dataset.catf; catFeed(d, k, k === 'extra' ? 1 : .5); if (k === 'am' || k === 'pm') toast('Nom nom ✓ half a packet'); });
  $$('[data-scoop]', v).forEach(b => b.onclick = () => { const dd = S.day[d] ||= {}; (dd.scoop ||= {})[b.dataset.scoop] = new Date().toTimeString().slice(0, 5); save(); render(); toast('Bagged ✓ Fresh litter, happy cat'); });
  const cs = $('#catShop', v); if (cs) cs.onclick = () => { const f = catFood(); S.extras ||= []; if (!S.extras.some(x => x.key === f.key)) S.extras.push({ id: uid(), key: f.key, name: sn(f), qty: 1, cat: f.cat || 'Cat', price: f.price || 0 }); save(); toast('On the shopping list ✓'); render(); };
}
// red weigh-in alert at the top of Today until today's weight is in (best first thing, before food)
const AM_ICON = { Breakfast: '🥣', Lunch: '🍱', 'Water bottle with creatine': '💧' };
const weighAlert = d => { if (d !== today() || onHoliday(d)) return ''; const ad = calToday(), am = new Date().getHours() >= 5 && new Date().getHours() < 13 && typeof amLeft === 'function' ? amList(ad) : [], left = am.length ? amLeft(ad) : [];
  if (B().weights[d] && !left.length) return '';
  const chips = left.length ? `<div class="h" style="margin-top:6px">🚨 Before you leave</div><div class="chips">${am.map(i => `<button class="chip ${left.includes(i) ? '' : 'on'}" data-ami="${esc(i)}">${left.includes(i) ? '' : '✓ '}${AM_ICON[i] || ''} ${esc(i === 'Breakfast' || i === 'Lunch' ? i + ' from the fridge' : i === 'Water bottle with creatine' ? 'Creatine in your water bottle' : i)}</button>`).join('')}</div>` : '';
  return B().weights[d] ? `<div class="card weighalert">${chips}</div>` : weighCard(chips); };
const weighCard = chips => `<div class="card weighalert"><div class="h">🚨 Weigh in! ⚖️</div>
  <div class="small">Before you eat or drink. Every day, so the weekly average is right.</div>
  <div class="row gap"><input id="waIn" inputmode="decimal" placeholder="kg" class="grow"><button class="primary" id="waSave">Save</button></div>${chips}</div>`;
VIEWS.today = () => {
  holidayCheck(); moodFill();
  const d = UI.day, hol = onHoliday(d), tot = sumM(S.log[d] || []), nm = d === today() && !hol ? nextMeal() : null;
  const ws = warnings(d, 'today');
  return `${dayBar()}
  ${weighAlert(d)}
  ${pixelStatus(d)}
  ${holidayCard(d)}
  ${ws.map(([k, t]) => `<div class="note ${k}">${t}</div>`).join('')}
  ${sleepCard(d)}
  <div class="card">${waterRow(d)}</div>
  ${trainToday(d)}
  ${hol ? '' : tonightToday(d)}
  ${hol ? '' : `<div class="card compact" data-gofood>${barsLine(tot)}</div>`}
  ${d === today() && !hol ? '<div class="row" style="margin:-4px 0 12px"><button class="mini" id="ateSmth">🍓 Ate something</button></div>' : ''}
  ${nm ? `<div class="card nextmeal"><div class="row"><div class="grow"><div class="muted small">Next · ${nm.slot} ${SLOTS.find(s => s.id === nm.slot).time}</div><div class="h">${nm.card ? esc(nm.card.name) : 'Nothing planned'}</div>
    ${nm.card ? `<div class="muted small">${r0(cardTotals(nm.card).kcal)} kcal · P ${r0(cardTotals(nm.card).p)} g · ${r0(cardGrams(nm.card))} g</div>` : ''}</div>
    <div class="row" style="flex-direction:column;align-items:stretch;gap:6px">${nm.card ? `<button class="primary mini" data-lognext="${nm.slot}">Log it</button>` : `<button class="mini" data-gofood>Add</button>`}<button class="mini ghost" data-skip="${nm.slot}">Skipped</button></div></div></div>` : ''}
  ${catCard(d)}
  <div class="card"><h2>Habits</h2>${habitRows(d)}</div>
  ${beautyToday(d)}
  ${regularsToday(d)}
  ${bagsToday(d)}
  ${choresToday(d)}`;
};
BIND.today = v => {
  bindTonight(v);
  // tap anywhere on a card with data-goto (not its buttons or fields) to open that page
  $$('[data-goto]', v).forEach(c => c.onclick = e => { if (e.target.closest('button,input,select,textarea,label,a')) return; go(c.dataset.goto); });
  $$('[data-ami]', v).forEach(b => b.onclick = () => { const d = calToday(), p = amTicks(d), i = b.dataset.ami, at = p.indexOf(i); at >= 0 ? p.splice(at, 1) : p.push(i); save(); render(); });
  const wa = $('#waSave', v); if (wa) wa.onclick = () => { const x = num($('#waIn', v).value); if (!(x > 20 && x < 300)) { toast('Type your weight in kg'); return; } const b = B(); b.weights[today()] = x; b.start ||= { date: today(), weight: x }; save(); render(); toast('⚖️ Logged ✓'); };
  bindDayBar(v); bindWater(v); bindCat(v, UI.day); bindHoliday(v);
  const pk = $('#chPeek', v); if (pk) pk.onclick = () => { UI.choresPeek = true; render(); }; bindWake(v, UI.day); bindSleep(v); bindChores(v); bindRegulars(v); bindBeautyToday(v); bindPixelStatus(v);
  const gt = $('#goTrain', v); if (gt) gt.onclick = () => go('train');
  bindHabits(v, UI.day);
  const at = $('#ateSmth', v); if (at) at.onclick = () => quickUnpl();
  $$('[data-gofood]', v).forEach(b => b.onclick = () => go('log'));
  $$('.nextmeal', v).forEach(c => c.addEventListener('click', e => { if (!e.target.closest('button')) go('log'); }));
  $$('[data-skip]', v).forEach(b => b.onclick = () => skipDialog(b.dataset.skip));
  $$('[data-lognext]', v).forEach(b => b.onclick = () => { const slot = b.dataset.lognext; logCardDialog(plannedCard(today(), slot), slot); });
};

// ---------- LOG ----------
VIEWS.log = () => {
  const d = UI.day, es = S.log[d] || [], dd = S.day[d] || {}, pl = portionLimit();
  const recent = S.recent.map(foodById).filter(Boolean).slice(0, 8);
  return `${dayBar()}
  ${onHoliday(d) ? holidayCard(d) : ''}
  <div class="card compact">${bars(sumM(es))}</div>
  ${warnings(d, 'log').map(([k, t]) => `<div class="note ${k}">${t}</div>`).join('')}
  ${d === today() ? (() => { const last = lastAte(); return `<div class="card compact"><div class="row"><div class="grow"><div class="muted small">Last ate</div><div>${last ? hm(last) + (iso(new Date(last)) !== today() ? ' yesterday' : '') : '—'}</div></div>
    <div class="grow right"><div class="muted small">Comfortable meal</div><div>${pl.g} g${pl.learned ? ' <span class="muted small">learned</span>' : ''}</div></div></div></div>`; })() : ''}
  <div class="card"><div class="row"><input id="q" class="grow" placeholder="Search foods and cards" value="${esc(UI.search)}" autocomplete="off"><button class="mini" id="gdOpen" title="Several foods at once">🧀 Plate</button></div>
    <div class="row wrap gap"><button id="scan">📷 Scan</button><button id="newFood">+ New food</button></div>
    ${recent.length ? `<div class="chips recents">${recent.map(f => `<button class="chip sm" data-food="${f.id}">${esc(f.name)}</button>`).join('')}</div>` : ''}
    <div id="results"></div><div id="shopRes"></div></div>
  ${SLOTS.map(s => {
    const pkd = ((((S.plan[d] || {}).packed) || {})[s.id]) || {};
    const list = es.filter(e => e.slot === s.id), t = sumM(list), g = list.reduce((a, e) => a + (e.g || 0), 0), pkc = Object.keys(pkd).map(cardById).filter(Boolean), pls = (((S.plan[d] || {}).plates) || {})[s.id] || [], pcs = pkc.length || pls.length ? pkc : myCards(d, s.id); // packed food replaces the plan for that slot
    const plateBtns = pls.map(pl => `<button class="planned" data-logplate="${d}|${s.id}|${pl.id}">📦 Packed: <b>${esc(pl.name)}</b> · ${r0(itemsTotals(pl.items).kcal)} kcal · tap to log</button>`).join('');
    const planBtn = pc => { const pk = pkd[pc.id], k = pk ? itemsTotals(myItems(pc).map(i => ({ foodId: i.foodId, g: pk[i.foodId] ?? i.g }))).kcal : cardTotals(pc).kcal;
      return `<button class="planned" data-logcard="${pc.id}" data-slot="${s.id}">${pk ? '📦 Packed' : 'Planned'}: <b>${esc(pc.name)}</b> · ${r0(k)} kcal · tap to log</button>`; };
    // planned cards still to eat; once you've logged something that isn't on the plan, the plan for this slot is done
    const offPlan = list.some(e => !e.card || !pcs.some(pc => pc.id === e.card)), rest = list.length && !offPlan ? pcs.filter(pc => !list.some(e => e.card === pc.id)) : [];
    const over = g > pl.g, lowP = s.main && list.length && t.p < S.settings.minP;
    return `<div class="card slotcard"><div class="row"><div class="grow"><span class="slot">${s.id}</span> <span class="muted small">${list.length ? 'ate ' + hm(Math.min(...list.map(e => e.at))) : s.time}</span></div><span class="muted small">${t.kcal ? r0(t.kcal) + ' kcal · P ' + r0(t.p) : ''}</span>${!list.length && !skipOf(d, s.id) ? `<button class="mini ghost" data-skip="${s.id}">Skip</button>` : ''}<button class="mini" data-add="${s.id}">+</button></div>
      ${list.length ? `<ul class="list">${list.map(e => `<li><div class="grow">${esc(e.name)}<div class="muted small"><button class="linkish" data-at="${e.id}">${hm(e.at)}</button> · ${e.g ? r0(e.g) + ' g · ' : ''}${r0(e.kcal)} kcal · P ${r1(e.p)} · C ${r1(e.c)} · F ${r1(e.f)} · Fib ${r1(e.fib)}</div></div><button class="mini del" data-del="${e.id}">✕</button></li>`).join('')}</ul>${rest.map(planBtn).join('')}${plateBtns}`
        : skipOf(d, s.id) ? `<div class="row gap"><span class="muted grow">Skipped · ${SKIP.find(x => x[0] === skipOf(d, s.id))[1]}</span><button class="mini ghost" data-unskip="${s.id}">Undo</button></div>`
        : pcs.map(planBtn).join('') + plateBtns}
      ${over && !(dd.full || {})[s.id] ? `<p class="muted small">${r0(g)} g, more than your usual ${pl.g} g. How did it feel? Your taps teach the app your real comfortable size.</p>`
        : over && (dd.full || {})[s.id] === 'toofull' ? `<div class="note info sm">Too full at ${r0(g)} g. Noted: meals around this size will get flagged before you eat them.</div>` : ''}
      ${lowP ? `<div class="note warn sm">Only ${r0(t.p)} g protein in this meal (aim for ${S.settings.minP} g+).</div>` : ''}
      ${list.length ? `<div class="chips">${FULL.map(([k, l]) => `<button class="chip sm feel ${(dd.full || {})[s.id] === k ? 'on' : ''}" data-full="${s.id}|${k}">${l}</button>`).join('')}</div>` : ''}
      ${vitChipsFor(d, s.id)}
    </div>`;
  }).join('')}
  ${unplCard(es)}
  <div class="card">${waterRow(d)}</div>`;
};
function unplCard(es) {
  const list = es.filter(e => e.slot === UNPL), t = sumM(list);
  return `<div class="card slotcard"><div class="row"><div class="grow"><span class="slot">Unplanned</span> <span class="muted small">cake, snacks on the go…</span></div><span class="muted small">${t.kcal ? r0(t.kcal) + ' kcal' : ''}</span><button class="mini" id="unplAdd">+</button></div>
    ${list.length ? `<ul class="list">${list.map(e => `<li style="flex-wrap:wrap"><div class="grow" data-uedit="${e.id}">${esc(e.name)}<div class="muted small">${e.est ? '≈ ' : ''}${r0(e.kcal)} kcal · P ${r1(e.p)} · C ${r1(e.c)} · F ${r1(e.f)}${e.c || e.f ? '' : ' · <u>tap to estimate</u>'}</div></div><button class="mini del" data-del="${e.id}">✕</button>
      <div class="chips" style="width:100%">${sizeChips(e)}${WHY.map(([k, l]) => `<button class="chip sm ${e.why === k ? 'on' : ''}" data-why="${e.id}|${k}">${l}</button>`).join('')}</div></li>`).join('')}</ul>` : '<p class="muted small">Ate something you didn\'t plan? Log it here. It counts in your day, and the reason helps spot patterns.</p>'}</div>`;
}
// rough estimates for unplanned food: typical portion with kcal and macros (P, C, F, fibre).
// Matched on words in the name; Small / Normal / Big scales it. Not exact, just better than nothing.
const ESTIMATES = [
  [/banana ?bread/, 'Banana bread, slice', 300, 5, 45, 11, 2],
  [/cheese ?cake/, 'Cheesecake, slice', 400, 7, 32, 27, 0],
  [/cake|torte|tort/, 'Cake, slice', 380, 5, 50, 18, 1],
  [/brownie/, 'Brownie', 280, 3, 35, 15, 1],
  [/muffin/, 'Muffin', 400, 6, 50, 20, 1],
  [/do(ugh)?nut|spurg/, 'Donut', 300, 4, 35, 16, 1],
  [/croissant/, 'Croissant', 250, 5, 26, 14, 1],
  [/cinnamon|bun|bandel|pastry|danish/, 'Sweet bun / pastry', 350, 6, 50, 14, 2],
  [/cookie|biscuit|sausain/, 'Biscuits (3)', 150, 2, 20, 7, 1],
  [/šakot|sakot/, 'Šakotis, piece', 230, 4, 24, 13, 0],
  [/sūrel|surel/, 'Sūrelis', 160, 4, 14, 10, 0],
  [/chocolate bar|snickers|mars|twix|kitkat/, 'Chocolate bar', 250, 3, 30, 13, 1],
  [/chocolate|šokolad|sokolad/, 'Chocolate, 4 squares', 220, 3, 22, 14, 3],
  [/sweets|candy|gummy|saldain/, 'Sweets, handful', 160, 1, 38, 0, 0],
  [/ice ?cream|ledai/, 'Ice cream, scoop or cone', 220, 4, 26, 11, 0],
  [/pancake|blyn/, 'Pancakes (3)', 350, 9, 50, 12, 2],
  [/crisp|chips/, 'Crisps, handful', 160, 2, 15, 10, 1],
  [/popcorn/, 'Popcorn, bowl', 200, 3, 22, 11, 4],
  [/nuts|riešut|riesut/, 'Nuts, handful', 180, 6, 6, 16, 2],
  [/fries|bulvyt/, 'Fries, medium', 340, 4, 44, 16, 4],
  [/burger|mcdonald/, 'Burger', 550, 28, 45, 28, 3],
  [/pizza/, 'Pizza, 2 slices', 600, 24, 70, 24, 4],
  [/kebab|shawarma|doner|döner|wrap/, 'Kebab / wrap', 700, 35, 65, 32, 5],
  [/kibin|čebure|cebure/, 'Kibinas / čeburekas', 520, 18, 50, 28, 2],
  [/hot ?dog/, 'Hot dog', 300, 11, 25, 17, 1],
  [/sushi/, 'Sushi, 8 pieces', 350, 12, 60, 6, 2],
  [/sandwich|sumušt|sumust|baguette/, 'Sandwich', 450, 20, 45, 20, 3],
  [/(pumpkin|spice|caramel|vanilla|syrup|flavou?r).*(latte|coffee)|latte.*(pumpkin|spice|caramel)/, 'Flavoured latte', 300, 10, 42, 10, 0],
  [/latte|cappuc|flat white/, 'Latte / cappuccino', 150, 8, 13, 7, 0],
  [/hot choc|kakava|cocoa/, 'Hot chocolate', 280, 8, 38, 10, 2],
  [/frappe|milkshake|kokteil/, 'Milkshake / frappé', 450, 10, 65, 16, 0],
  [/smoothie/, 'Smoothie', 250, 4, 55, 2, 4],
  [/cola|soda|lemonade|fanta|sprite/, 'Soft drink, can', 140, 0, 35, 0, 0],
  [/wine|vynas/, 'Wine, glass', 125, 0, 4, 0, 0],
  [/beer|alus/, 'Beer, 0.5 l', 215, 2, 18, 0, 0],
  [/cocktail|spritz|mojito/, 'Cocktail', 220, 0, 25, 0, 0],
];
// if nothing matches: split the kcal like a typical treat (sweet) or snack (savoury) or drink
const SPLITS = { sweet: [.05, .55, .40], savoury: [.15, .40, .45], drink: [.10, .70, .20] };
const SIZES = [['s', 'Small', .7], ['m', 'Normal', 1], ['l', 'Big', 1.4]];
const findEstimate = name => ESTIMATES.find(([re]) => re.test((name || '').toLowerCase()));
function unplDialog(entry) {
  const e0 = entry || {};
  const body = dialog(`<h2>${entry ? 'Edit unplanned food' : 'Unplanned food'}</h2>
    ${entry ? '' : `<div class="chips">${UNPL_PRESETS.map(([n, k]) => `<button class="chip sm" data-pre="${esc(n)}">${esc(n)}</button>`).join('')}</div>`}
    <label>What was it?</label><input name="name" value="${esc(e0.name || '')}" placeholder="e.g. banana bread, pumpkin latte" autocomplete="off">
    <div class="note sm" id="uEst" hidden></div>
    <div class="chips" id="uSize">${SIZES.map(([k, l]) => `<button class="chip sm ${k === 'm' ? 'on' : ''}" data-sz="${k}">${l}</button>`).join('')}</div>
    <div class="grid4"><div><label>kcal</label><input name="kcal" inputmode="decimal" value="${e0.kcal ? r0(e0.kcal) : ''}"></div><div><label>Protein</label><input name="p" inputmode="decimal" value="${e0.p ? r1(e0.p) : ''}"></div><div><label>Carbs</label><input name="c" inputmode="decimal" value="${e0.c ? r1(e0.c) : ''}"></div><div><label>Fat</label><input name="f" inputmode="decimal" value="${e0.f ? r1(e0.f) : ''}"></div></div>
    <div class="row" id="uKind"><span class="muted small">If unknown, it was</span>${Object.keys(SPLITS).map(k => `<button class="chip sm ${k === 'sweet' ? 'on' : ''}" data-kind="${k}">${k}</button>`).join('')}</div>
    ${entry ? '' : `<label>Why?</label><div class="chips">${WHY.map(([k, l]) => `<button class="chip sm" data-w2="${k}">${l}</button>`).join('')}</div>
    <p><button class="mini" id="uSearch">Or find it in your foods / scan it</button></p>`}`, b => {
    let kcal = num(b.kcal.value); if (!b.name.value.trim() || !kcal) { toast('Add a name and kcal'); return false; }
    let p = num(b.p.value), c = num(b.c.value), f = num(b.f.value);
    if (!c && !f) { const sp = SPLITS[body.dataset.kind || 'sweet']; p = p || r1(kcal * sp[0] / 4); c = r1(kcal * sp[1] / 4); f = r1(kcal * sp[2] / 9); }
    const o = { name: b.name.value.trim(), kcal, p, c, f, fib: num(body.dataset.fib) || e0.fib || 0, est: true };
    if (entry) { Object.assign(entry, o); toast('Updated ✓'); }
    else { addLog(Object.assign({ slot: UNPL, g: 0, why: body.dataset.why || '' }, o)); toast('Logged ✓'); }
  }, entry ? 'Save' : 'Log it');
  let est = null, size = 1;
  const fill = () => { if (!est) return; const [, , k, P, C, F, fib] = est;
    body.kcal.value = r0(k * size); body.p.value = r1(P * size); body.c.value = r1(C * size); body.f.value = r1(F * size); body.dataset.fib = r1(fib * size); };
  const look = (force) => { const m = findEstimate(body.name.value), box = $('#uEst', body);
    if (m) { est = m; box.hidden = false; box.textContent = `≈ ${m[1]}: ${r0(m[2] * size)} kcal · P ${r0(m[3] * size)} · C ${r0(m[4] * size)} · F ${r0(m[5] * size)}. A rough guess: change the numbers if you know better.`; if (force || !body.kcal.value || body.kcal.dataset.auto) { fill(); body.kcal.dataset.auto = 1; } }
    else { est = null; box.hidden = true; } };
  body.name.oninput = () => look(false);
  body.kcal.oninput = () => { delete body.kcal.dataset.auto; };
  $$('[data-sz]', body).forEach(x => x.onclick = ev => { ev.preventDefault(); size = SIZES.find(z => z[0] === x.dataset.sz)[2]; $$('[data-sz]', body).forEach(y => y.classList.toggle('on', y === x)); look(true); });
  $$('[data-kind]', body).forEach(x => x.onclick = ev => { ev.preventDefault(); body.dataset.kind = x.dataset.kind; $$('[data-kind]', body).forEach(y => y.classList.toggle('on', y === x)); });
  $$('[data-pre]', body).forEach(x => x.onclick = ev => { ev.preventDefault(); body.name.value = x.dataset.pre; look(true); });
  $$('[data-w2]', body).forEach(c => c.onclick = ev => { ev.preventDefault(); body.dataset.why = c.dataset.w2; $$('[data-w2]', body).forEach(x => x.classList.toggle('on', x === c)); });
  const us = $('#uSearch', body); if (us) us.onclick = ev => { ev.preventDefault(); pickForSlot(UNPL); };
  if (!entry) look(false);
}
// lower case, Lithuanian accents ignored: "suris" finds "Sūris"
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function searchLocal(q) {
  q = fold(q).trim(); if (!q) return '';
  const words = q.split(/\s+/), hit = s => words.every(w => fold(s).includes(w));
  // best matches first: exact name, then name starts with it, then a word starts with it; recently logged foods win ties.
  // (Before, the first 20 in list order were shown, so with many shop foods the right one often fell off the list.)
  const recent = new Map(S.recent.map((id, i) => [id, i]));
  const rank = (name, id) => { const n = fold(name); return (n === q ? 0 : n.startsWith(q) ? 1 : n.split(/[\s,(]+/).some(x => x.startsWith(words[0])) ? 2 : 3) * 100 + (recent.has(id) ? recent.get(id) : 50); };
  const best = (list, n) => list.map(x => [rank(x.name, x.id), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  const foods = best(S.foods.filter(f => f.kind !== 'item' && !f.hidden && hit(f.name + ' ' + (f.sname || '') + ' ' + (f.brand || ''))), 20), cards = best(S.cards.filter(c => hit(c.name)), 3);
  if (!foods.length && !cards.length) return `<p class="muted small">Not in your foods yet.</p>`;
  return `<ul class="list">${foods.map(f => `<li data-food="${f.id}"><div class="grow">${f.kind === 'recipe' ? '🥣 ' : ''}${esc(f.name)}<div class="muted small">${f.brand ? esc(f.brand) + ' · ' : ''}${r0(f.kcal)} kcal · P ${r1(f.p)} /100 g</div></div><span>›</span></li>`).join('')}</ul>${cards.length ? `<h3 class="muted small">Meal cards</h3><ul class="list">${cards.map(c => `<li data-card="${c.id}"><div class="grow">🍱 ${esc(c.name)}<div class="muted small">${c.slot} card · ${r0(cardTotals(c).kcal)} kcal</div></div><span>›</span></li>`).join('')}</ul>` : ''}`;
}
const bindPick = (v, slot) => {
  $$('[data-food]', v).forEach(b => b.onclick = () => logFoodDialog(foodById(b.dataset.food), slot));
  $$('[data-card]', v).forEach(b => b.onclick = () => logCardDialog(cardById(b.dataset.card), slot));
};
BIND.log = v => {
  bindHoliday(v);
  bindDayBar(v); bindWater(v);
  const res = $('#results', v), q = $('#q', v);
  const run = () => { UI.search = q.value; res.innerHTML = searchLocal(q.value); bindPick(res); };
  const shops = autoShops(q, $('#shopRes', v), f => logFoodDialog(f));
  q.oninput = () => { run(); shops(); }; run(); if (UI.search) shops(); bindPick($('.chips', v) || document.createElement('div'));
  $('#scan', v).onclick = () => scanDialog();
  $('#newFood', v).onclick = () => foodDialog({}, true);
  $$('[data-del]', v).forEach(b => b.onclick = () => { S.log[UI.day] = S.log[UI.day].filter(e => e.id !== b.dataset.del); save(); render(); });
  $$('[data-add]', v).forEach(b => b.onclick = () => pickForSlot(b.dataset.add));
  $('#unplAdd', v).onclick = () => quickUnpl(); $('#gdOpen', v).onclick = () => girlsDinner(); bindSizeChips(v);
  $$('[data-uedit]', v).forEach(x => x.onclick = () => { const e = (S.log[UI.day] || []).find(y => y.id === x.dataset.uedit); if (e) unplDialog(e); });
  $$('[data-vit]', v).forEach(x => x.onclick = () => vitTap(UI.day, x.dataset.vit));
  $$('[data-skip]', v).forEach(b => b.onclick = () => skipDialog(b.dataset.skip));
  $$('[data-at]', v).forEach(b => b.onclick = () => {
    const e = (S.log[UI.day] || []).find(x => x.id === b.dataset.at); if (!e) return;
    dialog(`<h2>${esc(e.name)}</h2><label>Ate at</label><input name="t" type="time" value="${hm(e.at)}">`, f => {
      const [h, m] = f.t.value.split(':').map(Number); if (isNaN(h)) return false; const x = new Date(e.at); x.setHours(h, m, 0, 0); e.at = x.getTime();
    });
  });
  $$('[data-unskip]', v).forEach(b => b.onclick = () => { delete ((S.day[UI.day] || {}).skip || {})[b.dataset.unskip]; save(); render(); });
  $$('[data-why]', v).forEach(b => b.onclick = () => { const [id, k] = b.dataset.why.split('|'); const e = (S.log[UI.day] || []).find(x => x.id === id); if (e) { e.why = e.why === k ? '' : k; save(); render(); } });
  $$('[data-logcard]', v).forEach(b => b.onclick = () => logCardDialog(cardById(b.dataset.logcard), b.dataset.slot));
  $$('[data-logplate]', v).forEach(b => b.onclick = () => { const [d, sl, id] = b.dataset.logplate.split('|'), pl = ((S.plan[d].plates || {})[sl] || []).find(x => x.id === id); if (!pl) return;
    girlsDinner(null, 0, sl, { name: pl.name, card: false, packed: { d, sl, id }, items: pl.items.map(i => ({ food: foodById(i.foodId), amt: i.g, unit: 'g' })).filter(i => i.food) }); });
  $$('[data-full]', v).forEach(b => b.onclick = () => { const [slot, k] = b.dataset.full.split('|'); const dd = S.day[UI.day] ||= {}; dd.full ||= {}; dd.full[slot] = dd.full[slot] === k ? undefined : k; save(); render(); });
};
function pickForSlot(slot) {
  // cards for this meal first, then snack cards (toppings like the nut mix go with any meal)
  const cards = S.cards.filter(c => c.slot === cardType(slot) || c.slot === 'Snack').sort((a, b) => (b.slot === cardType(slot)) - (a.slot === cardType(slot)) || (b.stars || 0) - (a.stars || 0));
  // search box sits at the top so results show right under it (above the phone keyboard).
  // While typing, the full card list hides: matching cards already show in the results.
  const body = dialog(`<h2>Add to ${slot}</h2>
    <input name="q" placeholder="Search foods and cards" autocomplete="off" enterkeyhint="search"><div id="sres"></div><div id="sshop"></div>
    <div class="row wrap gap"><button class="mini" id="sScan">📷 Scan</button></div>
    <div id="sCards">${cards.length ? `<h3>Cards</h3><ul class="list">${cards.map(c => `<li data-card="${c.id}"><div class="grow">🍱 ${esc(c.name)} ${stars(c.stars)}<div class="muted small">${r0(cardTotals(c).kcal)} kcal · P ${r0(cardTotals(c).p)} g</div></div><span>›</span></li>`).join('')}</ul>` : ''}</div>`, null);
  UI.pendingSlot = slot;
  const res = $('#sres', body), cardList = $('#sCards', body);
  const shops = autoShops(body.q, $('#sshop', body), f => logFoodDialog(f, slot));
  body.q.oninput = () => { res.innerHTML = searchLocal(body.q.value); cardList.hidden = !!body.q.value.trim(); bindPick(res, slot); shops(); };
  noEnterSubmit(body.q);
  bindPick(body, slot);
  $('#sScan', body).onclick = e => { e.preventDefault(); scanDialog(slot); };
}
function addLog(entry) {
  // time eaten: from the dialog's "Ate at" box (so 'Last ate' and the gap warning are right when you log late)
  const t = ($('#dlgBody').at || {}).value; let at = UI.day === today() ? Date.now() : parseDay(UI.day).getTime() + 12 * 36e5;
  if (/^\d\d:\d\d$/.test(t || '')) { const [h, m] = t.split(':').map(Number); const x = parseDay(UI.day); x.setHours(h, m, 0, 0); at = x.getTime(); }
  (S.log[UI.day] ||= []).push(Object.assign({ id: uid(), at }, entry));
}
const slotSelect = sel => `<label>Ate at</label><input name="at" type="time" value="${UI.day === today() ? new Date().toTimeString().slice(0, 5) : '12:00'}"><label>Meal</label><select name="slot">${[...SLOT_IDS, UNPL].map(s => `<option ${s === sel ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
function logFoodDialog(food, slot) {
  if (!food) return;
  const unit = food.unit && food.unitG;
  const body = dialog(`<h2>${esc(food.name)}</h2>
    <div class="muted small">${food.brand ? esc(food.brand) + ' · ' : ''}per 100 g: ${r0(food.kcal)} kcal · P ${r1(food.p)} · C ${r1(food.c)} · F ${r1(food.f)} · Fib ${r1(food.fib)}</div>
    <div class="row"><div class="grow"><label>Amount</label><input name="amt" inputmode="decimal" value="${unit ? 1 : 100}"></div>
      <div class="grow"><label>Unit</label><select name="unit"><option value="g">grams</option>${unit ? `<option value="u" selected>${esc(food.unit)} (${food.unitG} g)</option>` : ''}</select></div></div>
    ${slotSelect(slot || UI.pendingSlot || nowSlot())}<p class="muted" id="prev"></p>
    <p><button class="mini ghost" id="gdMore">🧀 Add more foods (girls dinner)</button></p>`, b => {
    const g = grams(b); if (!g) return false;
    addLog(Object.assign({ slot: b.slot.value, name: food.name, g }, macroFor(food, g)));
    S.recent = [food.id, ...S.recent.filter(x => x !== food.id)].slice(0, 12);
    UI.pendingSlot = null; toast('Logged ✓');
  }, 'Log it');
  const grams = b => num(b.amt.value) * (b.unit.value === 'u' ? food.unitG : 1);
  const upd = () => { const m = macroFor(food, grams(body)); $('#prev', body).textContent = `${r0(grams(body))} g = ${r0(m.kcal)} kcal · P ${r1(m.p)} · Fib ${r1(m.fib)}`; };
  body.amt.oninput = upd; body.unit.onchange = upd; upd();
  $('#gdMore', body).onclick = e => { e.preventDefault(); const sl = body.slot.value, g = grams(body); closeDlg(); girlsDinner(food, g, sl); };
}
// grams per ingredient can be changed (weighed). 📦 Packed saves them on the day's plan; logging later uses them.
// batch card: log by servings (1 = 1/serv of the recipe) or by the weight on your plate (needs the cooked weight)
function logBatchDialog(c, slot) {
  const b = c.batch, sl0 = slot || nowSlot(), sg = b.cookedG ? b.cookedG / b.serv : 0;
  const body = dialog(`<h2>🍲 ${esc(c.name)}</h2>
    <div class="chips"><button class="chip ${sg ? '' : 'on'}" data-bm="s">By serving</button>${sg ? '<button class="chip on" data-bm="g">By plate weight</button>' : ''}</div>
    <div id="bS" ${sg ? 'hidden' : ''}><label>Servings (the recipe makes ${b.serv})</label><div class="chips">${[['½', .5], ['1', 1], ['1½', 1.5], ['2', 2]].map(([l, n]) => `<button class="chip ${n === 1 ? 'on' : ''}" data-svq="${n}">${l}</button>`).join('')}</div><input name="sv" inputmode="decimal" value="1"></div>
    <div id="bG" ${sg ? '' : 'hidden'}><label>Weight on your plate, g</label><input name="pg" inputmode="decimal" value="${sg ? r0(sg) : ''}"><p class="muted small">Your serving is about ${r0(sg)} g. Weigh the plate empty first, or zero the scale with it on.</p></div>
    ${sg ? '' : '<p class="muted small">Weigh the whole dish once after cooking and add it on the card (✎ → Cooked weight) to log by plate weight.</p>'}
    <p class="muted" id="lsum"></p>
    ${b.left ? `<label class="row tick"><input type="checkbox" name="fromStock"> 🧊 Took it from stock (${r1(b.left)} left), not from a planned cook</label>` : ''}
    ${c.method ? `<details><summary class="muted small">📖 Method${c.prep ? ` · ${c.prep} min` : ''}</summary><p class="small" style="white-space:pre-line">${esc(c.method)}</p></details>` : ''}
    ${slotSelect(sl0)}`, f => {
    const k = frac(); if (!(k > 0)) { toast('Add the servings or grams'); return false; }
    const it = c.items.map(i => ({ foodId: i.foodId, g: i.g * k })), t = itemsTotals(it), g = mode === 'g' ? num(f.pg.value) : sg ? sg * num(f.sv.value) : it.reduce((a, x) => a + x.g, 0);
    addLog({ slot: f.slot.value, card: c.id, name: c.name + (mode === 'g' ? ` (${r0(g)} g)` : num(f.sv.value) !== 1 ? ` (${r1(num(f.sv.value))} servings)` : ''), g, kcal: t.kcal, p: t.p, c: t.c, f: t.f, fib: t.fib, items: it });
    if (f.fromStock && f.fromStock.checked) b.left = Math.max(0, r1(b.left - k * b.serv));
    UI.pendingSlot = null; toast('Logged ✓');
  }, 'Log it');
  let mode = sg ? 'g' : 's';
  const frac = () => mode === 'g' ? num(body.pg.value) / b.cookedG : num(body.sv.value) / b.serv;
  const upd = () => { const t = itemsTotals(c.items), k = frac() || 0, pg = sg ? sg * (num(body.sv.value) || 0) : 0, plate = body.pg && !$('#bG', body).hidden ? num(body.pg.value) : pg, lim = portionLimit().g;
    $('#lsum', body).textContent = `${r0(t.kcal * k)} kcal · P ${r0(t.p * k)} · C ${r0(t.c * k)} · F ${r0(t.f * k)} · Fib ${r0(t.fib * k)}${plate > lim ? ` · ⚠ about ${r0(plate)} g, over your comfortable ${lim} g` : ''}`; };
  $$('[data-bm]', body).forEach(x => x.onclick = e => { e.preventDefault(); mode = x.dataset.bm; $$('[data-bm]', body).forEach(y => y.classList.toggle('on', y === x)); $('#bS', body).hidden = mode !== 's'; $('#bG', body).hidden = mode !== 'g'; upd(); });
  $$('[data-svq]', body).forEach(x => x.onclick = e => { e.preventDefault(); body.sv.value = x.dataset.svq; $$('[data-svq]', body).forEach(y => y.classList.toggle('on', y === x)); upd(); });
  body.sv.oninput = upd; body.pg.oninput = upd; upd();
}
// packing in the evening (from 17:00) is for tomorrow's meals
const packDay = day => day !== today() ? day : today() !== calToday() ? calToday() : new Date().getHours() >= 17 ? addDays(calToday(), 1) : day;
function logCardDialog(c, slot) {
  if (!c) return;
  if (isBatch(c)) return logBatchDialog(c, slot);
  if (looksWhole(c)) return wholeAsk(c, () => logCardDialog(c, slot));
  const day = UI.day, sl0 = slot || (SLOT_IDS.includes(c.slot) ? c.slot : nowSlot());
  const pk = (((S.plan[day] || {}).packed || {})[sl0] || {})[c.id];
  const base = myItems(c).map(i => ({ foodId: i.foodId, g: pk && pk[i.foodId] != null ? pk[i.foodId] : i.g }));
  const body = dialog(`<h2>🍱 ${esc(c.name)}</h2>${pk ? '<p class="muted small">📦 Packed amounts</p>' : '<p class="muted small">⚖ Bowl on the scale, zero it, then add each part until the scale reads the number on the right. Used more or less? Change the grams.</p>'}
    <ul class="list">${base.map((i, n) => { const f = foodById(i.foodId); return f ? `<li><div class="grow">${esc(f.name)}</div><input class="gin" data-gi="${n}" inputmode="decimal" value="${r1(i.g)}"> g<span class="scl" data-sc="${n}"></span></li>` : ''; }).join('')}</ul>
    <p class="muted" id="lsum"></p>
    ${c.method ? `<details><summary class="muted small">📖 Method${c.prep ? ` · ${c.prep} min` : ''}</summary><p class="small" style="white-space:pre-line">${esc(c.method)}</p></details>` : ''}
    ${slotSelect(sl0)}
    <div class="row gap"><button class="mini" id="packIt">📦 Packed for ${packDay(day) === day ? 'today' : DOW(packDay(day))}</button>${packDay(day) === day ? '' : `<button class="mini ghost" id="packToday">for ${DOW(day)}</button>`}</div>`, b => {
    const it = items(), t = itemsTotals(it), g = it.reduce((a, x) => a + x.g, 0), changed = it.some((x, n) => Math.abs(x.g - c.items[n].g) > 0.4);
    addLog({ slot: b.slot.value, card: c.id, name: c.name + (changed ? ' (weighed)' : ''), g, kcal: t.kcal, p: t.p, c: t.c, f: t.f, fib: t.fib, items: it });
    const pd = (S.plan[day] || {}).packed; if (pd && pd[sl0]) delete pd[sl0][c.id];
    UI.pendingSlot = null; toast('Logged ✓');
  }, 'Log it');
  const items = () => base.map((x, n) => ({ foodId: x.foodId, g: num(($(`[data-gi="${n}"]`, body) || {}).value) || 0 }));
  const upd = () => { const it = items(), t = itemsTotals(it); let run = 0; it.forEach((x, n) => { run += x.g; const e = $(`[data-sc="${n}"]`, body); if (e) e.textContent = '⚖ ' + r0(run); }); $('#lsum', body).textContent = `${r0(t.kcal)} kcal · P ${r0(t.p)} · C ${r0(t.c)} · F ${r0(t.f)} · Fib ${r0(t.fib)} · ${r0(it.reduce((a, x) => a + x.g, 0))} g`; };
  $$('.gin', body).forEach(x => x.oninput = upd); upd();
  const pack = pd => { const p = dayPlan(pd); p.packed ||= {}; const m = (p.packed[sl0] ||= {}); m[c.id] = Object.fromEntries(items().map(x => [x.foodId, x.g])); save(); closeDlg(); render(); toast(`📦 Packed for ${pd === calToday() ? 'today' : fmtDay(pd)}. Tap it in Log to log when you eat`); };
  $('#packIt', body).onclick = e => { e.preventDefault(); pack(packDay(day)); };
  const pt = $('#packToday', body); if (pt) pt.onclick = e => { e.preventDefault(); pack(day); };
}

// ---------- barcode + Open Food Facts ----------
const OFF_FIELDS = 'code,product_name,product_name_lt,product_name_en,brands,nutriments,serving_quantity';
function offToFood(p) {
  const n = p.nutriments || {};
  const kcal = n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : null);
  if (kcal == null) return null;
  return { id: uid(), kind: 'food', barcode: p.code || '', name: p.product_name_en || p.product_name || p.product_name_lt || 'Unnamed product',
    brand: (p.brands || '').split(',')[0].trim(), kcal: r1(kcal), p: r1(n.proteins_100g), c: r1(n.carbohydrates_100g), f: r1(n.fat_100g), fib: r1(n.fiber_100g),
    unit: p.serving_quantity ? 'serving' : '', unitG: num(p.serving_quantity) || 0, shop: 'Lidl', place: 'Cupboard' };
}
function keepFood(food) { const ex = food.barcode && S.foods.find(f => f.barcode === food.barcode); if (ex) return ex; S.foods.push(food); save(); return food; }
async function lookupBarcode(code) {
  code = String(code).replace(/\D/g, '');
  const mine = S.foods.find(f => f.barcode === code); if (mine) return mine;
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`);
  const j = await r.json(); if (j.status !== 1 || !j.product) return null;
  const f = offToFood(Object.assign({ code }, j.product)); return f ? keepFood(f) : null;
}
// scanDialog(slot, onFound): onFound(food) is used by the pantry; default logs it.
async function scanDialog(slot, onFound) {
  const done = onFound || (f => logFoodDialog(f, slot));
  const body = dialog(`<h2>Scan barcode</h2><video class="scan" playsinline muted></video><p class="muted small" id="scanMsg">Point the camera at the barcode.</p>
    <label>Or type the number</label><div class="row"><input name="code" inputmode="numeric" class="grow"><button value="ok" class="mini">Look up</button></div>`, b => { const code = b.code.value.trim(); if (!code) return false; stop(); find(code); }, 'Look up');
  const video = $('video', body), msg = $('#scanMsg', body); let stream, alive = true;
  const stop = () => { alive = false; stream && stream.getTracks().forEach(t => t.stop()); };
  $('#dlg').onclose = stop;
  const find = async code => {
    msg.textContent = 'Looking up ' + code + '…';
    try { const f = await lookupBarcode(code); closeDlg(); if (f) done(f); else { foodDialog({ barcode: code }, !onFound, onFound); toast('Not found: add it from the label'); } }
    catch { toast('No connection'); }
  };
  if (!('BarcodeDetector' in window)) { msg.textContent = 'Camera scanning isn\'t supported here. Type the number instead.'; video.remove(); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream; await video.play();
    const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    const tick = async () => { if (!alive) return; try { const c = await det.detect(video); if (c.length) { stop(); return find(c[0].rawValue); } } catch {} setTimeout(tick, 250); };
    tick();
  } catch { msg.textContent = 'Camera not available. Type the number instead.'; video.remove(); }
}
// Shop search (Open Food Facts), automatic: Lithuanian products first, the rest of the world only if few are found.
// Results are grouped: "Strawberry jam · 9 brands" instead of nine near-identical lines. Tap a group to use a typical
// (average) value or to pick the exact brand. Answers are remembered, and a slow server times out instead of hanging.
const OFF_CACHE = {};
const timed = (url, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(url, { signal: c.signal }).finally(() => clearTimeout(t)); };
// returns ready-to-use foods. Fast search server first; if it gives nothing usable (it sometimes leaves out
// the nutrition numbers), the classic Open Food Facts search is used instead.
const txt = v => v && typeof v === 'object' ? (v.en || v.lt || Object.values(v)[0] || '') : v;
async function offQuery(q, lt) {
  const tag = lt ? ' countries_tags:"en:lithuania"' : '';
  try {
    const r = await timed(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q + tag)}&page_size=40&fields=${OFF_FIELDS}`, 5000);
    if (r.ok) { const j = await r.json();
      const foods = (j.hits || []).map(h => offToFood(Object.assign({}, h, { product_name: txt(h.product_name), product_name_en: txt(h.product_name_en), product_name_lt: txt(h.product_name_lt), brands: Array.isArray(h.brands) ? h.brands.join(',') : txt(h.brands) }))).filter(Boolean);
      if (foods.length) return foods; }
  } catch {}
  const ltq = lt ? '&tagtype_0=countries&tag_contains_0=contains&tag_0=lithuania' : '';
  const r = await timed(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=40${ltq}&fields=${OFF_FIELDS}`, 15000);
  return ((await r.json()).products || []).map(offToFood).filter(Boolean);
}
async function offSearch(q) {
  const k = q.trim().toLowerCase(); if (OFF_CACHE[k]) return OFF_CACHE[k];
  let items = [], err;
  try { items = await offQuery(k, true); } catch (e) { err = e; }
  if (items.length < 6) { try { items = items.concat(await offQuery(k, false)); err = null; } catch (e) { err = err || e; } }
  if (!items.length && err) throw err;
  const seen = new Set(); items = items.filter(f => { const id = f.barcode || f.name + f.kcal; if (seen.has(id)) return false; seen.add(id); return true; });
  if (items.length) OFF_CACHE[k] = items;
  return items;
}
// "Bonne Maman Confiture extra fraises 370g" → "confiture extra fraises"
function coreName(f) {
  let n = (f.name || '').toLowerCase();
  for (const b of (f.brand || '').toLowerCase().split(/[,&]/)) if (b.trim().length > 2) n = n.split(b.trim()).join(' ');
  n = n.replace(/\d+[.,]?\d*\s*(g|kg|ml|l|%|x)\b/g, ' ').replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  return n.split(' ').slice(0, 4).join(' ') || (f.name || '').toLowerCase();
}
function groupFoods(items) {
  const m = new Map();
  for (const f of items) { const k = coreName(f); if (!m.has(k)) m.set(k, []); m.get(k).push(f); }
  return [...m.entries()].map(([k, list]) => ({ k, list, name: list[0].name.length < 40 ? cap1(k) : cap1(k) })).sort((a, b) => b.list.length - a.list.length);
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
// typical value = average of the group, saved as one plain food without a brand
function typicalFood(g) {
  const L = g.list, av = k => r1(L.reduce((a, f) => a + (f[k] || 0), 0) / L.length);
  const ex = S.foods.find(f => f.typical && f.name === g.name); if (ex) return ex;
  const o = { id: uid(), kind: 'food', typical: true, name: g.name, brand: '', kcal: av('kcal'), p: av('p'), c: av('c'), f: av('f'), fib: av('fib'), unit: '', unitG: 0, shop: 'Lidl', place: 'Cupboard' };
  S.foods.push(o); save(); return o;
}
function shopResults(out, items, onPick, more) {
  const gs = groupFoods(items), show = more ? gs : gs.slice(0, 8);
  const rng = l => { const k = l.map(f => f.kcal), lo = r0(Math.min(...k)), hi = r0(Math.max(...k)); return lo === hi ? lo + ' kcal' : `${lo}–${hi} kcal`; };
  out.innerHTML = `<h3>From shops</h3><ul class="list">${show.map((g, i) => `<li data-g="${i}"><div class="grow">${esc(g.list.length > 1 ? g.name : g.list[0].name)}<div class="muted small">${g.list.length > 1 ? g.list.length + ' brands · ' + rng(g.list) : esc(g.list[0].brand || 'no brand') + ' · ' + r0(g.list[0].kcal) + ' kcal'} /100 g</div></div><span>›</span></li>`).join('')}</ul>
    ${!more && gs.length > 8 ? '<button class="mini ghost" id="gMore">Show more</button>' : ''}`;
  $$('[data-g]', out).forEach(li => li.onclick = () => { const g = show[+li.dataset.g];
    if (g.list.length === 1) return onPick(keepFood(g.list[0]));
    const t = g;
    const body = dialog(`<h2>${esc(g.name)}</h2><button class="primary" id="gTyp" style="width:100%">Use a typical one · ${r0(g.list.reduce((a, f) => a + f.kcal, 0) / g.list.length)} kcal /100 g</button>
      <h3>Or the exact brand</h3><ul class="list">${g.list.map((f, i) => `<li data-b="${i}"><div class="grow">${esc(f.name)}<div class="muted small">${esc(f.brand || '—')} · ${r0(f.kcal)} kcal · P ${r1(f.p)}</div></div><span>›</span></li>`).join('')}</ul>`, null);
    $('#gTyp', body).onclick = e => { e.preventDefault(); const f = typicalFood(t); closeDlg(); onPick(f); };
    $$('[data-b]', body).forEach(x => x.onclick = () => { const f = keepFood(t.list[+x.dataset.b]); closeDlg(); onPick(f); }); });
  const mb = $('#gMore', out); if (mb) mb.onclick = () => shopResults(out, items, onPick, true);
}
// hook a search box: your own foods show at once, shops follow automatically after a short pause
function autoShops(input, out, onPick) {
  let timer, seq = 0;
  return () => {
    clearTimeout(timer); const q = input.value.trim(), my = ++seq;
    if (q.length < 3) { out.innerHTML = ''; return; }
    out.innerHTML = '<p class="muted small">Looking in shops…</p>';
    timer = setTimeout(async () => {
      try { const items = await offSearch(q); if (my !== seq) return;
        if (!items.length) { out.innerHTML = '<p class="muted small">Nothing in shops for that. Try fewer words, or + New food.</p>'; return; }
        shopResults(out, items, onPick); }
      catch { if (my === seq) out.innerHTML = '<p class="muted small">Shops aren\'t answering right now (slow internet or their server). Your own foods still work. <button class="mini ghost" id="sRetry">Try again</button></p>'; const rb = $('#sRetry', out); if (rb) rb.onclick = () => input.dispatchEvent(new Event('input')); }
    }, 700);
  };
}
function onlineDialog(q0, slot, onFound) {
  const done = onFound || (f => logFoodDialog(f, slot));
  const body = dialog(`<h2>Search shops</h2><input name="q" value="${esc(q0 || '')}" placeholder="e.g. Pilos skyr" autocomplete="off"><div id="offRes"></div>`, null);
  const run = autoShops(body.q, $('#offRes', body), f => { closeDlg(); done(f); });
  body.q.oninput = run; noEnterSubmit(body.q); if (q0) run();
}
function foodDialog(f, logAfter = false, onSaved) {
  const isNew = !f.id;
  const body = dialog(`<h2>${isNew ? 'New food' : 'Edit food'}</h2>
    <label>Name</label><input name="name" value="${esc(f.name || '')}">
    <p class="muted small">Per 100 g, from the label:</p>
    <div class="grid4"><div><label>kcal</label><input name="kcal" inputmode="decimal" value="${f.kcal ?? ''}"></div><div><label>Protein</label><input name="p" inputmode="decimal" value="${f.p ?? ''}"></div>
      <div><label>Carbs</label><input name="c" inputmode="decimal" value="${f.c ?? ''}"></div><div><label>Fat</label><input name="f" inputmode="decimal" value="${f.f ?? ''}"></div></div>
    <div class="grid4"><div><label>Fibre</label><input name="fib" inputmode="decimal" value="${f.fib ?? ''}"></div><div><label>Unit</label><input name="unit" value="${esc(f.unit || '')}" placeholder="egg"></div>
      <div><label>g per unit</label><input name="unitG" inputmode="decimal" value="${f.unitG || ''}"></div><div><label>Pack g</label><input name="packG" inputmode="decimal" value="${f.packG || ''}"></div></div>
    <div class="row"><div class="grow"><label>Shop</label><select name="shop">${SHOPS.map(s => `<option ${s === (f.shop || 'Lidl') ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="grow"><label>Kept in</label><select name="place">${PLACES.map(s => `<option ${s === (f.place || 'Cupboard') ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="grow"><label>Price €</label><input name="price" inputmode="decimal" value="${f.price || ''}"></div></div>
    <label>Brand / barcode (optional)</label><div class="row"><input name="brand" class="grow" value="${esc(f.brand || '')}"><input name="barcode" class="grow" inputmode="numeric" value="${esc(f.barcode || '')}"></div>
    ${isNew ? '' : '<p><button class="del mini" id="delFood">Delete food</button></p>'}`, b => {
    if (!b.name.value.trim()) { toast('Add a name'); return false; }
    const o = isNew ? { id: uid(), kind: 'food' } : f;
    Object.assign(o, { name: b.name.value.trim(), kcal: num(b.kcal.value), p: num(b.p.value), c: num(b.c.value), f: num(b.f.value), fib: num(b.fib.value), unit: b.unit.value.trim(), unitG: num(b.unitG.value), packG: num(b.packG.value), shop: b.shop.value, place: b.place.value, price: num(b.price.value) || o.price, brand: b.brand.value.trim(), barcode: b.barcode.value.trim(), edited: true });
    if (isNew) S.foods.push(o);
    if (onSaved) setTimeout(() => onSaved(o), 50); else if (logAfter) setTimeout(() => logFoodDialog(o), 50);
  });
  const del = $('#delFood', body);
  if (del) del.onclick = e => { e.preventDefault(); if (confirmInline(del)) { S.foods = S.foods.filter(x => x.id !== f.id); delete S.pantry[f.id]; save(); closeDlg(); render(); } };
}

// ---------- CARDS + recipes ----------
// ---------- CARD BALANCE CHECK (Cards tab) ----------
// Rules from the targets: a meal is 380-480 kcal, 30 g+ protein, 6 g+ fibre, max 400 g; a snack 20 g+ protein;
// pre-workout light (under 180 kcal). Shuffle needs about 10 meals so a week never repeats last week.
const PROT_NAMES = { chicken: 'chicken', beef: 'beef', pork: 'pork', fish: 'fish', egg: 'eggs', dairy: 'cottage cheese / yoghurt', veg: 'veggie (tofu, lentils, beans)' };
function cardReview() {
  const by = t => S.cards.filter(c => c.slot === t), meals = by('Meal'), tips = [], fixes = [];
  const T = c => cardTotals(c), G = c => cardGrams(c);
  if (meals.length < 10) tips.push(`Add ${10 - meals.length} more meal${10 - meals.length > 1 ? 's' : ''}. Shuffle needs about 10 so a week never repeats last week (you have ${meals.length}).`);
  const groups = {}; for (const c of meals) { const g = protGroup(c); groups[g] = (groups[g] || 0) + 1; }
  const missing = ['chicken', 'beef', 'fish', 'veg'].filter(g => !groups[g]);
  if (missing.length) tips.push(`No ${missing.map(g => PROT_NAMES[g]).join(', ')} meal yet. Shuffle avoids the same meat two nights running, so more variety helps.`);
  const top = Object.entries(groups).sort((a, b) => b[1] - a[1])[0];
  if (top && meals.length >= 4 && top[1] / meals.length > 0.5) tips.push(`${top[1]} of ${meals.length} meals are ${PROT_NAMES[top[0]] || top[0]}. Add a different protein.`);
  for (const c of meals) { const t = T(c), g = G(c), w = [];
    if (t.p < 30) w.push(`${r0(t.p)} g protein (aim 30+)`);
    if (t.kcal > 520) w.push(`${r0(t.kcal)} kcal (aim 380-480)`); else if (t.kcal < 330) w.push(`only ${r0(t.kcal)} kcal`);
    if (g > 400) w.push(`${r0(g)} g (over your 400 g)`);
    if (t.fib < 6) w.push(`${r1(t.fib)} g fibre (aim 6+)`);
    if (w.length) fixes.push([c, w]); }
  for (const c of by('Snack')) { const t = T(c); if (t.p < (plan27On() ? 13 : 20) && c.id !== S.settings.fixed.Snack && !/nut mix/i.test(c.name)) fixes.push([c, [`${r0(t.p)} g protein (snacks aim 20+)`]]); }
  for (const c of by('Pre-workout')) { const t = T(c); if (t.kcal > 180) fixes.push([c, [`${r0(t.kcal)} kcal (pre-workout aim under 180)`]]); }
  if (by('Breakfast').length < 2) tips.push('Only one breakfast. Shuffle uses the same one all week. Add a second for variety if you want it.');
  if (by('Snack').length < 3) tips.push('Add a few more snack cards with 20 g+ protein.');
  if (!meals.some(c => /soup/i.test(c.name))) tips.push('No soup in Meals. Soups are gentle on the sleeve for late dinners.');
  const pmsOk = meals.filter(c => T(c).fib >= 8 && T(c).p >= 30).length;
  if (pmsOk < 2) tips.push('Add 2 extra-filling meals (8 g+ fibre, 30 g+ protein) for the PMS week when you are hungrier.');
  return { tips, fixes, groups, n: meals.length };
}
function reviewCard() {
  const r = cardReview(), cnt = r.tips.length + r.fixes.length;
  const mix = Object.entries(r.groups).map(([g, n]) => `${PROT_NAMES[g] || g} ${n}`).join(' · ');
  return `<details class="card"><summary>🔍 Balance check ${cnt ? `<span class="muted small">· ${cnt} note${cnt > 1 ? 's' : ''}</span>` : '<span class="muted small">· all good ✓</span>'}</summary>
    <p class="muted small">${r.n} meal${r.n === 1 ? "" : "s"}${mix ? ': ' + mix : ''}</p>
    ${r.tips.length ? `<h3>To add</h3><ul class="list">${r.tips.map(t => `<li><div class="grow small">${t}</div></li>`).join('')}</ul>` : ''}
    ${r.fixes.length ? `<h3>To adjust</h3><ul class="list">${r.fixes.map(([c, w]) => `<li data-edit="${c.id}"><div class="grow">${esc(c.name)}<div class="muted small">${w.join(' · ')}</div></div><span>✎</span></li>`).join('')}</ul>` : ''}
  </details>`;
}
// ---------- RECIPE VIEW (step 1) ----------
// Upcoming cooks from the plan (next 7 days). A dinner that also covers tomorrow's leftover lunch is one cook.
function upcomingCooks() {
  const out = [], by = {}; // one row per card: repeats in the week merge into it
  for (let i = 0; i < 7; i++) { const d = addDays(today(), i), p = S.plan[d] || {};
    for (const slot of PLAN_SLOTS) {
      if (slot === 'Lunch' && (p.left || {}).Lunch) continue; // cooked with the dinner before
      if (isCooked(d, slot)) continue;
      for (const c of mealCards(d, slot)) {
        const w = whoOf(d, slot), parts = [[d, slot, portions(d, slot, c), w, portionPair(d, slot, c)]];
        const n = addDays(d, 1), np = S.plan[n] || {};
        if (slot === 'Dinner' && (np.left || {}).Lunch && mealCards(n, 'Lunch').some(x => x.id === c.id)) parts.push([n, 'Lunch', portions(n, 'Lunch', c), whoOf(n, 'Lunch'), portionPair(n, 'Lunch', c)]);
        let k = by[c.id]; if (!k) { k = by[c.id] = { c, d, parts: [], mult: 0, pair: [0, 0] }; out.push(k); }
        k.parts.push(...parts); k.mult += parts.reduce((a, x) => a + x[2], 0); for (const x of parts) { k.pair[0] += x[4][0]; k.pair[1] += x[4][1]; }
      } } }
  return out;
}
const whoName = w => w.includes('me') && w.includes('j') ? 'you + ' + PN() + '' : w.includes('j') ? '' + PN() + '' : 'you';
const cookLabel = k => { const g = {}; for (const [d, sl, , w] of k.parts) (g[sl.toLowerCase() + ' (' + whoName(w) + ')'] ||= []).push(DOW(d));
  return Object.entries(g).map(([t, ds]) => `${ds.join(' + ')} ${t}`).join(' · '); };
function splitRecipeView(c, label, pair, jk) {
  const opts = [[pair, label || 'As planned'], [[1, 0], 'Just me'], [[0, jk], 'Just ' + PN() + ''], [[1, jk], 'Me + ' + PN() + '']].filter((o, i, a) => a.findIndex(x => Math.abs(x[0][0] - o[0][0]) < .01 && Math.abs(x[0][1] - o[0][1]) < .01) === i);
  const t = cardTotals(c), show = ([m, j]) => `<ul class="list">${scaledItems(c, m, j).map((i, n) => { const f = foodById(i.foodId), it = c.items[n]; return f && i.g ? `<li><div class="grow">${esc(sn(f))}${!mine(it) ? ' <span class="muted xs">' + PN() + '</span>' : ''}</div><b>${amountText(f, r0(i.g))}</b></li>` : ''; }).join('')}</ul>
    <p class="muted small">Your portion (meat + greens): ${r0(cardGrams(c))} g · ${r0(t.kcal)} kcal · P ${r0(t.p)}. Carb and sauce are for ${PN()}.</p>`;
  const body = dialog(`<h2>📖 ${esc(c.name)}</h2>${c.prep ? `<p class="muted small">⏱ ${c.prep} min</p>` : ''}
    <div class="chips">${opts.map(([m, l], i) => `<button class="chip ${i ? '' : 'on'}" data-rm="${i}">${esc(l)}</button>`).join('')}</div>
    <div id="rIng">${show(opts[0][0])}</div>
    ${c.method ? `<h3>Method</h3><p style="white-space:pre-line">${esc(c.method)}</p>` : '<p class="muted small">No method yet. Add it on the card (✎).</p>'}
    ${c.note ? `<p class="muted small">${esc(c.note)}</p>` : ''}`, null);
  $$('[data-rm]', body).forEach(b => b.onclick = e => { e.preventDefault(); $$('[data-rm]', body).forEach(x => x.classList.toggle('on', x === b)); $('#rIng', body).innerHTML = show(opts[+b.dataset.rm][0]); });
}
// read-only recipe card: ingredients scaled to what you're cooking, plus the method
function recipeView(c, mult = 1, label = '', pair) {
  const t = cardTotals(c), jk = partnerPortion(c, 'Dinner');
  if (isSplit(c)) return splitRecipeView(c, label, pair || [1, 0], jk);
  const bt = isBatch(c), opts = [...(bt ? [[c.batch.serv, `Whole recipe (${c.batch.serv} servings)`]] : []), [mult, label || 'As planned'], [1, bt ? '1 serving' : 'Just me'], [1 + jk, 'Me + ' + PN() + '']].filter((o, i, a) => a.findIndex(x => Math.abs(x[0] - o[0]) < .01) === i);
  const show = m => `<ul class="list">${myItems(c).map(i => { const f = foodById(i.foodId); return f ? `<li><div class="grow">${esc(sn(f))}</div><b>${amountText(f, r0(i.g * m))}</b></li>` : ''; }).join('')}</ul>
    <p class="muted small">${bt ? `${r1(m)} of ${c.batch.serv} servings${c.batch.cookedG ? ` · about ${r0(cardGrams(c) * m)} g cooked` : ''}. One serving: ${c.batch.cookedG ? r0(cardGrams(c)) + ' g · ' : ''}${r0(t.kcal)} kcal · P ${r0(t.p)}${c.batch.left ? ` · 🧊 ${r1(c.batch.left)} in stock` : ''}` : `Total ${r0(cardGrams(c) * m)} g · that's ${r1(m)} × your portion. Your portion: ${r0(cardGrams(c))} g · ${r0(t.kcal)} kcal · P ${r0(t.p)}`}</p>`;
  const body = dialog(`<h2>📖 ${esc(c.name)}</h2>${c.prep ? `<p class="muted small">⏱ ${c.prep} min</p>` : ''}
    <div class="chips">${opts.map(([m, l], i) => `<button class="chip ${i ? '' : 'on'}" data-rm="${m}">${esc(l)}</button>`).join('')}</div>
    <div id="rIng">${show(opts[0][0])}</div>
    ${c.method ? `<h3>Method</h3><p style="white-space:pre-line">${esc(c.method)}</p>` : '<p class="muted small">No method yet. Add it on the card (✎).</p>'}
    ${c.note ? `<p class="muted small">${esc(c.note)}</p>` : ''}`, null);
  $$('[data-rm]', body).forEach(b => b.onclick = e => { e.preventDefault(); $$('[data-rm]', body).forEach(x => x.classList.toggle('on', x === b)); $('#rIng', body).innerHTML = show(+b.dataset.rm); });
}
function upcomingCard() {
  const ks = upcomingCooks();
  return `<div class="card"><div class="row"><h2 class="grow">Coming up</h2><button class="mini" id="pasteCards">📋 Paste</button><button class="primary mini" id="newCard">+ Card</button></div>
    ${ks.length ? `<ul class="list">${ks.map((k, i) => `<li data-upc="${i}"><div class="grow">${esc(k.c.name)}<div class="muted small">${cookLabel(k)}</div></div><span class="muted small">×${r1(k.mult)}</span><span>📖</span></li>`).join('')}</ul>`
      : '<p class="muted small">Nothing planned for the next 7 days. Plan or shuffle the week, and the recipes show here.</p>'}</div>`;
}
VIEWS.cards = () => {
  const groups = CARD_TYPES.filter(t => partnerOn() || !JONAS_ONLY.includes(t)).map(t => [t, S.cards.filter(c => c.slot === t).sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.name.localeCompare(b.name))]);
  const recipes = S.foods.filter(f => f.kind === 'recipe' || isPrepped(f)).sort((a, b) => !!b.prep - !!a.prep || a.name.localeCompare(b.name));
  return `${upcomingCard()}
  ${reviewCard()}
  ${groups.map(([t, list]) => `<div class="card"><h2>${t === 'Extra' ? 'Extras (' + PN() + ' only)' : t === 'Dessert' ? 'Desserts <span class="muted small">· ' + PN() + '</span>' : t === 'Meal' ? 'Meals <span class="muted small">· lunch or dinner</span>' : t}${S.settings.fixed[t] ? ' <span class="muted small">· set</span>' : ''}</h2>
    ${list.length ? `<ul class="list">${list.map(c => { const x = cardTotals(c); return `<li data-edit="${c.id}"><div class="grow">${esc(c.name)} ${stars(c.stars)}${S.settings.fixed[t] === c.id ? ' <span class="chip sm on">fixed</span>' : ''}${c.home ? ' <span class="chip sm">🏠 my dinner</span>' : ''}${c.backup ? ' <span class="chip sm">🧊 backup</span>' : ''}<div class="muted small">${r0(x.kcal)} kcal · P ${r0(x.p)} · Fib ${r0(x.fib)} · ${isBatch(c) ? `🍲 ${c.batch.serv} servings${c.batch.cookedG ? ` of ${r0(cardGrams(c))} g` : ''}${c.batch.left ? ` · 🧊 ${r1(c.batch.left)} in stock` : ''}` : r0(cardGrams(c)) + ' g'}${c.partner ? ' · + ' + PN() + '' : ''}${c.prep ? ` · ⏱ ${c.prep} min` : c.long ? ' · ⏱ 60+ min' : ''} · ${haveText(c)}</div>${looksWhole(c) ? `<button class="note warn sm wholebtn" data-whole="${c.id}">⚠️ Looks like a whole recipe. Tap to set servings</button>` : ''}</div><button class="mini ghost" data-view="${c.id}">📖</button><span>✎</span></li>`; }).join('')}</ul>` : '<p class="muted small">None yet.</p>'}</div>`).join('')}
  <div class="card"><div class="row"><h2 class="grow">Prepped foods</h2><button class="mini" id="newRec">+ New</button></div><p class="muted small">Things you make in bulk and use inside meal cards: marinated eggs, cooked buckwheat, kimchi, sauces. Prep chores and fridge stock come from these.</p>
    ${recipes.length ? `<ul class="list">${recipes.map(f => `<li data-rec="${f.id}"><div class="grow">${esc(f.name)}<div class="muted small">${f.prep ? `${DOWS[f.prep.day]} · keeps ${f.prep.keeps || '?'} days · ${pantryQty(f.id) > 0 && pantryQty(f.id) < 1e9 ? esc(stockText(f, pantryQty(f.id))) + ' left' : 'none left'}` : 'sauce / recipe'} · ${r0(f.kcal)} kcal /100 g</div></div><span>✎</span></li>`).join('')}</ul>` : ''}</div>
  <div class="card"><div class="row"><h2 class="grow">All foods</h2><button class="mini" id="foods">Open</button></div></div>`;
};
BIND.cards = v => {
  $$('[data-whole]', v).forEach(b => b.onclick = e => { e.stopPropagation(); wholeAsk(cardById(b.dataset.whole)); });
  const ks = upcomingCooks(); $$('[data-upc]', v).forEach(li => li.onclick = () => { const k = ks[+li.dataset.upc]; recipeView(k.c, k.mult, cookLabel(k), k.pair); });
  $('#pasteCards', v).onclick = pasteCardsDialog;
  $('#newCard', v).onclick = () => cardDialog({ items: [], stars: 3, slot: 'Meal' });
  $$('[data-edit]', v).forEach(li => li.onclick = () => cardDialog(cardById(li.dataset.edit)));
  $$('[data-view]', v).forEach(b => b.onclick = e => { e.stopPropagation(); recipeView(cardById(b.dataset.view)); });
  $('#newRec', v).onclick = () => newPrepped();
  $$('[data-rec]', v).forEach(li => li.onclick = () => recipeDialog(foodById(li.dataset.rec)));
  $('#foods', v).onclick = foodsList;
};
function foodsList() {
  const list = S.foods.filter(f => f.kind !== 'recipe').sort((a, b) => a.name.localeCompare(b.name));
  const body = dialog(`<h2>All foods</h2><button class="mini" id="nf">+ New food</button><ul class="list">${list.map(f => `<li data-f="${f.id}"><div class="grow">${esc(f.name)}<div class="muted small">${r0(f.kcal)} kcal · P ${r1(f.p)} · Fib ${r1(f.fib)} · ${esc(f.shop || 'Lidl')}${f.price ? ' ' + eur(f.price) : ''}</div></div><span>✎</span></li>`).join('')}</ul>`, null);
  $('#nf', body).onclick = e => { e.preventDefault(); closeDlg(); foodDialog({}); };
  $$('[data-f]', body).forEach(li => li.onclick = () => { closeDlg(); foodDialog(foodById(li.dataset.f)); });
}
const foodOptions = (sel, ex) => S.foods.filter(f => f.id !== ex && f.kind !== 'item' && (!f.hidden || f.id === sel)).sort((a, b) => a.name.localeCompare(b.name)).map(f => `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
const partSel = p => `<select name="part" class="partsel" title="Who eats it"><option value="">Both</option>${Object.entries(PARTS).map(([k, l]) => `<option value="${k}" ${p === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const itemRow = (it, ex, parts) => `<div class="row item ${parts ? 'wrap' : ''}"><select class="grow" name="fid"><option value="">Choose food…</option>${foodOptions(it.foodId, ex)}</select><input name="g" inputmode="decimal" class="gin" value="${it.g || ''}" placeholder="g">${parts ? partSel(it.part) : ''}<button class="mini del rm">✕</button></div>`;
const itemsEditor = (items, ex, parts) => `<div id="items" ${parts ? 'data-parts="1"' : ''}>${items.map(it => itemRow(it, ex, parts)).join('')}</div><button class="mini" id="addItem">+ Ingredient</button>${parts ? '<p class="muted xs">Who eats it: Both, or tag 🥩 meat and 🥦 greens (yours + ' + PN() + ') and 🍚 carb and 🥫 sauce (' + PN() + ' only). Your portion is everything except carb and sauce.</p>' : ''}`;
function bindItems(body, ex, onChange) {
  const box = $('#items', body);
  const wire = () => { $$('.rm', box).forEach(b => b.onclick = e => { e.preventDefault(); b.parentElement.remove(); onChange(); }); $$('select,input', box).forEach(i => i.oninput = onChange); };
  $('#addItem', body).onclick = e => { e.preventDefault(); box.insertAdjacentHTML('beforeend', itemRow({}, ex, !!box.dataset.parts)); wire(); onChange(); };
  wire(); onChange();
}
const readItems = body => $$('.item', body).map(r => { const p = $('[name=part]', r); return Object.assign({ foodId: $('select', r).value, g: num($('input', r).value) }, p && p.value ? { part: p.value } : {}); }).filter(i => i.foodId && i.g > 0);
const partnerFactor = c => { const t = isSplit(c) ? itemsTotals(c.items).kcal : cardTotals(c).kcal; if (!c.partner || !t) return 0; const k = (c.partnerKcal || S.settings.partnerDinner) / t; return isBatch(c) ? Math.max(.5, Math.round(k * 2) / 2) : k; };

function cardDialog(c) {
  const isNew = !c.id;
  const body = dialog(`<h2>${isNew ? 'New meal card' : 'Edit meal card'}</h2>
    <label>Name</label><input name="name" value="${esc(c.name || '')}" placeholder="e.g. Peanut chilli noodles">
    <div class="row"><div class="grow"><label>Meal</label><select name="slot">${CARD_TYPES.map(s => `<option ${s === c.slot ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="grow"><label>Stars</label><select name="stars">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${n === (c.stars || 3) ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select></div></div>
    <label>Made as</label><select name="kind"><option value="plate" ${isBatch(c) ? '' : 'selected'}>Plate: weigh each part (bowls, breakfast)</option><option value="batch" ${isBatch(c) ? 'selected' : ''}>Batch: one dish in servings (pie, soup, stew)</option></select>
    <div id="bbox"><div class="grid3"><div><label>Servings</label><input name="serv" inputmode="numeric" value="${isBatch(c) ? c.batch.serv : ''}" placeholder="8"></div><div><label>Cooked weight, g</label><input name="ckg" inputmode="decimal" value="${(c.batch || {}).cookedG || ''}" placeholder="weigh it"></div><div><label>🧊 In stock</label><input name="left" inputmode="decimal" value="${(c.batch || {}).left || ''}" placeholder="0"></div></div>
      <p class="muted small">One serving = your portion. Weigh the whole dish once after cooking (minus the dish) so you can log by plate weight. In stock = servings left in the fridge or freezer; the plan and shopping list use these first.</p></div>
    <h3 id="ihead">${isBatch(c) ? 'Whole recipe' : 'Your portion'}</h3>${itemsEditor(c.items || [], undefined, !isBatch(c))}
    <p class="muted" id="sum"></p>
    <div id="jbox"><label class="row tick"><input type="checkbox" name="partner" ${c.partner ? 'checked' : ''}> Also cook a ${PN()} portion</label>
      <div id="jkbox"><label>${PN()} portion kcal (empty = ${S.settings.partnerDinner} at dinner, ${S.settings.partnerLunch} at lunch)</label><input name="jk" inputmode="numeric" value="${c.partnerKcal || ''}"><p class="muted small" id="jsum"></p></div><div id="jcook"></div></div>
    <div id="rolebox"><label>Meal role</label><select name="role"><option value="">${partnerOn() ? `Dinner for ${PN()} (and lunch for both)` : 'Just a meal card'}</option><option value="lunch" ${c.lunch ? 'selected' : ''}>🥗 My lunch</option><option value="home" ${c.home ? 'selected' : ''}>🏠 My home plate (my dinner)</option><option value="backup" ${c.backup ? 'selected' : ''}>🧊 Freezer backup (late nights)</option></select></div>
    <label class="row tick" id="fixbox"><input type="checkbox" name="fixed" ${S.settings.fixed[c.slot] === c.id && c.id ? 'checked' : ''}> Use as the set ${esc(c.slot || '')} every day</label>
    <h3>Make ahead</h3><div id="prepd"></div>
    <div class="row"><div class="grow"><label>Other prep step <span class="muted small">(optional)</span></label><input name="ahead" value="${esc(c.ahead || '')}" placeholder="e.g. Make 4 yoghurt jars"></div>
      <div><label>Prep day</label><select name="aheadDay">${DOWS.map((d, i) => `<option value="${i}" ${(c.aheadDay ?? 6) === i ? 'selected' : ''}>${d}</option>`).join('')}</select></div></div>
    <p class="muted small">For something that isn't a prepped food, like packing jars. When this card is planned, it shows up as a chore on the prep day before it. Empty it to remove it.</p>
    <h3>Recipe</h3>
    <div class="row"><div class="grow"><label>Prep time, min</label><input name="prep" inputmode="numeric" value="${c.prep || ''}" placeholder="e.g. 25"></div></div>
    <label class="row tick"><input type="checkbox" name="long" ${c.long ? 'checked' : ''}> ⏱ Takes 60+ min (shuffle only puts it on Tue or Thu)</label>
    <label>Method</label><textarea name="method" rows="5" placeholder="1. Fry the chicken…&#10;2. …">${esc(c.method || '')}</textarea>
    <label>Note (optional)</label><input name="note" value="${esc(c.note || '')}">
    ${isNew ? '' : '<p class="row gap"><button class="mini" id="dupCard">Duplicate</button><button class="del mini" id="delCard">Delete card</button></p>'}`, b => {
    const items = readItems(b); if (!b.name.value.trim() || !items.length) { toast('Add a name and foods'); return false; }
    const o = isNew ? { id: uid() } : c;
    const bt = b.kind.value === 'batch' && num(b.serv.value) > 0;
    if (b.kind.value === 'batch' && !bt) { toast('How many servings does it make?'); return false; }
    o.batch = bt ? { serv: num(b.serv.value), cookedG: num(b.ckg.value) || 0, left: num(b.left.value) || 0 } : undefined;
    Object.assign(o, { ahead: b.ahead.value.trim(), aheadDay: +b.aheadDay.value, name: b.name.value.trim(), slot: b.slot.value, stars: +b.stars.value, items, partner: b.partner.checked && b.slot.value === 'Meal', partnerKcal: num(b.jk.value) || 0, prep: num(b.prep.value) || 0, long: b.long.checked || num(b.prep.value) >= 60, method: b.method.value.trim(), note: b.note.value.trim() });
    const role = b.slot.value === 'Meal' ? b.role.value : ''; o.home = role === 'home' || undefined; o.lunch = role === 'lunch' || undefined; o.backup = role === 'backup' || undefined;
    if (isNew) S.cards.push(o);
    for (const k in S.settings.fixed) if (S.settings.fixed[k] === o.id) delete S.settings.fixed[k];
    if (b.fixed.checked && o.slot !== 'Meal') S.settings.fixed[o.slot] = o.id;
  });
  const upd = () => {
    const bt = body.kind.value === 'batch', sv = num(body.serv.value) || 0;
    $('#bbox', body).hidden = !bt; $('#ihead', body).textContent = bt ? 'Whole recipe' : 'Your portion';
    const all = readItems(body), items = bt && sv ? all.map(i => ({ foodId: i.foodId, g: i.g / sv })) : all.filter(mine), t = itemsTotals(items);
    const tmp = { items: all, batch: bt && sv ? { serv: sv } : undefined, partner: body.partner.checked, partnerKcal: num(body.jk.value), slot: body.slot.value }, k = partnerFactor(tmp);
    $('#sum', body).textContent = bt ? (sv ? `Per serving: ${r0(t.kcal)} kcal · P ${r0(t.p)} · C ${r0(t.c)} · F ${r0(t.f)} · Fib ${r0(t.fib)}${num(body.ckg.value) ? ` · ${r0(num(body.ckg.value) / sv)} g cooked` : ''}. Whole recipe ${r0(t.kcal * sv)} kcal.` : 'Add the servings.') : `${r0(t.kcal)} kcal · P ${r0(t.p)} · C ${r0(t.c)} · F ${r0(t.f)} · Fib ${r0(t.fib)} · ${r0(items.reduce((a, i) => a + i.g, 0))} g`;
    $('#jkbox', body).classList.toggle('hidden', !body.partner.checked);
    $('#jcook', body).innerHTML = k && !bt ? `<h3>Cooking for you + ${PN()}</h3><ul class="list">${all.map(i => { const f = foodById(i.foodId); return f ? `<li><div class="grow small">${esc(sn(f))}</div><span class="small">${amountText(f, r0(i.g * ((mine(i) ? 1 : 0) + k)))}</span></li>` : ''; }).join('')}</ul>` : '';
    $('#jsum', body).textContent = k && bt ? `${PN()} gets about ${r1(k)} servings (${r0(t.kcal * k)} kcal).` : k ? `${PN()} gets about ${r0(t.kcal * k)} kcal (${r1(k)}× your portion, about ${r0(items.reduce((a, i) => a + i.g, 0) * k)} g). In Plan, set For: ${PN()} or Both to cook it and add it to the shopping list.` : '';
    const pf = [...new Set(all.map(i => foodById(i.foodId)).filter(isPrepped))];
    $('#prepd', body).innerHTML = pf.length ? `<p class="small">Prepped: ${pf.map(f => `<b>${esc(f.name)}</b> (${DOWS[f.prep.day]})`).join(', ')}</p><p class="muted small">Their prep chores come by themselves when this card is planned. Change them under Meal cards › Prepped foods.</p>` : '<p class="muted small">Using a prepped food (Korean eggs, cooked buckwheat…) as an ingredient brings its prep chore by itself.</p>';
    $('#jbox', body).classList.toggle('hidden', body.slot.value !== 'Meal'); $('#rolebox', body).classList.toggle('hidden', body.slot.value !== 'Meal'); $('#fixbox', body).classList.toggle('hidden', ['Meal', ...JONAS_ONLY].includes(body.slot.value));
  };
  bindItems(body, null, upd); body.slot.onchange = upd; body.partner.onchange = upd; body.jk.oninput = upd; body.ckg.oninput = upd;
  // switching Plate <-> Batch converts the amounts (your portion x servings = whole recipe) until you edit a gram yourself
  let conv = null; const gIns = () => $$('#items input[name=g]', body);
  body.kind.onchange = () => { if (body.kind.value === 'batch') { if (!num(body.serv.value)) body.serv.value = 4; conv = gIns().map(x => num(x.value)); gIns().forEach((x, n) => x.value = r1(conv[n] * num(body.serv.value))); }
    else { const sv = num(body.serv.value) || 1; gIns().forEach(x => x.value = r1(num(x.value) / sv)); conv = null; } upd(); };
  body.serv.oninput = () => { if (conv && num(body.serv.value)) gIns().forEach((x, n) => { if (conv[n] != null) x.value = r1(conv[n] * num(body.serv.value)); }); upd(); };
  $('#items', body).addEventListener('input', e => { if (e.target.name === 'g') conv = null; });
  const del = $('#delCard', body);
  if (del) del.onclick = e => { e.preventDefault(); if (confirmInline(del)) { S.cards = S.cards.filter(x => x.id !== c.id); save(); closeDlg(); render(); } };
  const dup = $('#dupCard', body);
  if (dup) dup.onclick = e => { e.preventDefault(); const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.name += ' (copy)'; S.cards.push(n); save(); closeDlg(); cardDialog(n); };
}
function recipeDialog(r, asPrep) {
  const isNew = !r.id;
  const base = !isNew && r.kind !== 'recipe', pr = r.prep || {}; // base = a normal food (kimchi) you also make yourself
  const body = dialog(`<h2>${isNew ? 'New prepped food' : esc(r.name)}</h2>
    <label>Name</label><input name="name" value="${esc(r.name || '')}" placeholder="e.g. Korean marinated eggs">
    <label class="row tick"><input type="checkbox" name="isprep" ${r.prep || isNew || asPrep ? 'checked' : ''}> I make this in bulk</label>
    <div id="pbox"><div class="grid3"><div><label>Prep day</label><select name="pday">${DOWS.map((d, i) => `<option value="${i}" ${(pr.day ?? 6) === i ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
      <div><label>Keeps, days</label><input name="keeps" inputmode="numeric" value="${pr.keeps || ''}" placeholder="4"></div>
      <div><label>One batch, g</label><input name="makes" inputmode="decimal" value="${pr.makes || ''}" placeholder="${r.cookedG || 'weigh'}"></div></div>
      <p class="muted small">The chore shows on the prep day only if your planned meals need more than the fridge has.</p></div>
    <h3>Ingredients for one batch${base ? ' <span class="muted small">(optional)</span>' : ''}</h3>${base ? '<p class="muted small">Add them to put them on the shopping list before a prep. Empty = keep the food\'s own nutrition.</p>' : ''}${itemsEditor(r.items || [], r.id)}
    <label>Weight after cooking, g (empty = ingredients' total)</label><input name="cooked" inputmode="decimal" value="${r.cookedG || ''}">
    <div class="row"><div class="grow"><label>Unit</label><input name="unit" value="${esc(r.unit || '')}" placeholder="tbsp"></div><div class="grow"><label>g per unit</label><input name="unitG" inputmode="decimal" value="${r.unitG || ''}"></div></div>
    <p class="muted" id="sum"></p>${isNew || base ? '' : '<p><button class="del mini" id="delRec">Delete</button></p>'}`, b => {
    const items = readItems(b); if (!b.name.value.trim() || (!items.length && !base)) { toast('Add a name and ingredients'); return false; }
    const o = isNew ? { id: uid(), kind: 'recipe', place: 'Fridge', shop: 'Other' } : r;
    Object.assign(o, { name: b.name.value.trim(), items, cookedG: num(b.cooked.value), unit: b.unit.value.trim(), unitG: num(b.unitG.value) });
    if (items.length) { const t = itemsTotals(items), w = num(b.cooked.value) || items.reduce((a, i) => a + i.g, 0);
      Object.assign(o, { kcal: r1(t.kcal / w * 100), p: r1(t.p / w * 100), c: r1(t.c / w * 100), f: r1(t.f / w * 100), fib: r1(t.fib / w * 100) }); }
    o.prep = b.isprep.checked ? { day: +b.pday.value, keeps: num(b.keeps.value) || 0, makes: num(b.makes.value) || 0 } : undefined;
    if (isNew) S.foods.push(o);
    if (o.prep && !S.pantry[o.id]) S.pantry[o.id] = { place: 'Fridge', qty: 0, have: false };
  });
  const upd = () => { const items = readItems(body), t = itemsTotals(items), w = num(body.cooked.value) || items.reduce((a, i) => a + i.g, 0); $('#sum', body).textContent = items.length ? `Batch ${r0(t.kcal)} kcal · P ${r0(t.p)} g. Per 100 g: ${r0(t.kcal / w * 100)} kcal · P ${r1(t.p / w * 100)} g` : ''; $('#pbox', body).hidden = !body.isprep.checked; };
  bindItems(body, r.id, upd); body.cooked.oninput = upd; body.isprep.onchange = upd;
  const del = $('#delRec', body);
  if (del) del.onclick = e => { e.preventDefault(); if (confirmInline(del)) { S.foods = S.foods.filter(x => x.id !== r.id); save(); closeDlg(); render(); } };
}
// + New: make one from scratch, or mark a food you already have (kimchi, nut mix) as one you make
function newPrepped() {
  const list = S.foods.filter(f => f.kind !== 'item' && f.kind !== 'recipe' && !f.prep && !f.hidden).sort((a, b) => a.name.localeCompare(b.name));
  const body = dialog(`<h2>New prepped food</h2><p><button class="primary" id="npNew">Start from scratch</button></p><label>…or a food you already have</label><select name="npf"><option value="">Choose food…</option>${list.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select>`, null);
  $('#npNew', body).onclick = e => { e.preventDefault(); closeDlg(); recipeDialog({ items: [] }); };
  body.npf.onchange = () => { const f = foodById(body.npf.value); if (f) { closeDlg(); recipeDialog(f, true); } };
}

// ---------- PANTRY ----------
// S.pantry[foodId] = {place, qty, have}. qty is in grams for food (so cooking can use it up) and in units for household items.
// Each food has a stock unit (su) and its size (suG): eggs, loaves, litres, bags, pieces, or plain grams for meat.
const suOf = f => f.prep ? (f.unit && f.unitG ? { su: f.unit, g: f.unitG } : { su: 'g', g: 1 }) : f.su ? { su: f.su, g: f.suG || 1 } : f.unit && f.unitG ? { su: f.unit, g: f.unitG } : f.packG ? { su: 'pack', g: f.packG } : { su: 'g', g: 1 };
const NOPLURAL = ['g', 'kg', 'L'];
const plural = (u, n) => NOPLURAL.includes(u) || n === 1 ? u : /(ch|sh|x)$/.test(u) ? u + 'es' : u === 'loaf' ? 'loaves' : u + 's';
function stockText(f, qty) {
  const { su, g } = suOf(f);
  if (su === 'g') return qty >= 1000 ? `${r1(qty / 1000)} kg` : `${r0(qty)} g`;
  const n = r1(qty / g); return `${n} ${plural(su, n)}`;
}
const stepOf = f => { const { su, g } = suOf(f); return su === 'g' ? 100 : g; };
const defaultQty = f => { const { su, g } = suOf(f); return su === 'g' ? (f.packG || 500) : (f.packG > g ? Math.max(1, Math.round(f.packG / g)) * g : g); };
const pantryHas = id => { id = pid(id); const p = S.pantry[id]; return !!p && p.have !== false && (p.qty == null || p.qty > 0); };
const pantryQty = id => { id = pid(id); const p = S.pantry[id]; if (!p || p.have === false || (p.made && prepStale(foodById(id) || {}))) return 0; return p.qty == null ? Infinity : p.qty; };
function fixPantryAmounts() { for (const [id, p] of Object.entries(S.pantry)) { const f = foodById(id); if (f && p.qty == null) p.qty = p.have === false ? 0 : defaultQty(f); } }
function haveText(c) {
  const ings = c.items.map(i => foodById(i.foodId)).filter(Boolean);
  const miss = ings.filter(f => !pantryHas(f.id));
  return miss.length ? `missing ${miss.length}/${ings.length}` : 'all in pantry';
}
VIEWS.pantry = () => {
  cardsIntoPantry(); fixPantryAmounts();
  const ids = Object.keys(S.pantry).filter(id => foodById(id) && !foodById(id).hidden);
  return `<div class="card"><div class="row"><p class="muted small grow">Tap <b>Low</b> when it's nearly gone (2 cups of buckwheat left) or <b>Out</b> when it's finished: it goes on the shopping list by itself. Ticking it off there sets it back to ✓. Tap a name for the exact amount.</p><button class="primary mini" id="addP">+ Add</button></div></div>
  ${PLACES.map(pl => { const list = ids.filter(id => (S.pantry[id].place || foodById(id).place) === pl).map(foodById).sort((a, b) => sn(a).localeCompare(sn(b)));
    return `<div class="card"><h2>${pl === 'Freezer' ? '❄︎ ' : ''}${pl}</h2>${list.length ? `<ul class="list">${list.map(f => { const p = S.pantry[f.id], has = pantryHas(f.id);
      const lv = stockLevel(f);
      return `<li class="${lv}"><div class="grow" data-pe="${f.id}">${esc(sn(f))}${isAlways(f) ? ' <span class="alw" title="Always in the house">★</span>' : ''}${lv === 'low' ? ' <span class="lvl">low</span>' : ''}${isPrepped(f) && keepsTill(f) && has ? prepStale(f) ? ' <span class="lvl">past its date</span>' : ` <span class="muted small">keeps till ${DOW(keepsTill(f))}</span>` : ''}${has && p.qty != null && p.qty < 1e9 ? `<div class="muted small">${stockText(f, p.qty)}</div>` : ''}</div>${['ok', 'low', 'out'].map(k => `<button class="chip sm st-${k} ${lv === k || (!lv && k === 'ok') ? 'on' : ''}" data-st="${f.id}|${k}">${{ ok: '✓', low: 'Low', out: 'Out' }[k]}</button>`).join('')}</li>`; }).join('')}</ul>` : '<p class="muted small">Empty.</p>'}</div>`; }).join('')}`;
};
BIND.pantry = v => {
  $('#addP', v).onclick = () => pantryAdd();
  $$('[data-st]', v).forEach(b => b.onclick = () => { const [id, k] = b.dataset.st.split('|'), f = foodById(id);
    if (k === 'ok' && countLow(f) != null) { // counted things: ✓ asks how many you have
      const p = S.pantry[f.id], u = plural(suOf(f).su, 2);
      const body = dialog(`<h2>${esc(sn(f))}</h2><label>How many ${u} do you have?</label><input name="n" inputmode="numeric" value="${p.qty > 0 ? r0(p.qty) : ''}"><p class="muted xs">Low (and on the shopping list) under ${countLow(f)} ${u}.</p>`, fm => {
        const n = Math.round(num(fm.n.value)); if (!(n >= 0)) return false; if ((p.mark || p.have === false) && n > 0) logStock(f.id, 'buys'); p.qty = n; p.have = n > 0; delete p.mark; if (n === 0) p.mark = 'out';
        if (n >= countLow(f)) S.extras = (S.extras || []).filter(x => x.key !== (f.key || f.id)); }, 'Save');
      return; }
    setStock(f, k); save(); render(); if (k !== 'ok') toast('On the shopping list ✓'); });
  $$('[data-pe]', v).forEach(el => el.onclick = () => pantryEdit(foodById(el.dataset.pe)));
};
function pantryEdit(f, isAdd) {
  const p = S.pantry[f.id] || { place: f.place || 'Cupboard', qty: defaultQty(f), have: true };
  const { su, g } = suOf(f);
  const body = dialog(`<label>Name</label><input name="nm" value="${esc(sn(f))}">${S.pantry[f.id] ? `<p class="muted small">⏱ ${lastsTxt(S.pantry[f.id])}</p>` : ''}
    <label>Kept in</label><select name="place">${PLACES.map(s => `<option ${s === p.place ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <div class="row"><div class="grow"><label>How much you have</label><input name="amt" inputmode="decimal" value="${r1((p.qty ?? defaultQty(f)) / g)}"></div>
      <div class="grow"><label>Counted in</label><input name="su" value="${esc(su)}" placeholder="g, loaf, L, bag, pc"></div>
      <div class="grow"><label>g per ${esc(su)}</label><input name="sug" inputmode="decimal" value="${g}"></div></div>
    <p class="muted small">Meat: keep it in g. Bread: "loaf" and its weight. Household items: g per unit = 1.</p>
    <label class="row tick"><input type="checkbox" name="alw" ${isAlways(f) ? 'checked' : ''}> ★ Always in the house: add to shopping when low</label>
    ${isAdd ? '' : '<p class="row wrap gap"><button class="mini" id="macP">Edit macros</button><button class="del mini" id="rmP">Remove from pantry</button></p>'}`, b => {
    if (b.alw.checked !== isAlways(f)) { S.always ||= {}; S.always[f.key || f.id] = b.alw.checked; }
    const nm = b.nm.value.trim(); if (nm && nm !== sn(f)) { if (f.gname) f.gname = nm; else f.name = f.sname = nm; f.edited = true; }
    const nsu = b.su.value.trim() || 'g', ng = nsu === 'g' ? 1 : (num(b.sug.value) || 1);
    if (nsu !== su || ng !== g) { f.su = nsu; f.suG = ng; f.edited = true; }
    const qty = num(b.amt.value) * ng;
    const was = S.pantry[f.id]; if (was && was.have === false && qty > 0) logStock(f.id, 'buys');
    S.pantry[f.id] = Object.assign(was || {}, { place: b.place.value, qty, have: qty > 0 }); delete S.pantry[f.id].mark;
  }, isAdd ? 'Add' : 'Save');
  const mp = $('#macP', body); if (mp) mp.onclick = e => { e.preventDefault(); foodDialog(f, false, () => render()); };
  const rm = $('#rmP', body); if (rm) rm.onclick = e => { e.preventDefault(); delete S.pantry[f.id]; save(); closeDlg(); render(); };
}
function pantryAdd() {
  const body = dialog(`<h2>Add to pantry</h2><input name="q" placeholder="Search foods" autocomplete="off"><div id="pres"></div>
    <div class="row wrap gap"><button class="mini" id="pScan">📷 Scan</button><button class="mini" id="pOnline">🔎 Search shops</button><button class="mini" id="pNew">+ New food</button></div>`, null);
  const pick = f => { closeDlg(); pantryEdit(f, true); };
  const run = () => { const q = body.q.value.trim().toLowerCase(); const list = q ? S.foods.filter(f => f.name.toLowerCase().includes(q)).slice(0, 20) : [];
    $('#pres', body).innerHTML = `<ul class="list">${list.map(f => `<li data-pf="${f.id}"><div class="grow">${esc(f.name)}${S.pantry[f.id] ? ' <span class="muted small">(in pantry)</span>' : ''}</div><span>›</span></li>`).join('')}</ul>`;
    $$('[data-pf]', body).forEach(li => li.onclick = () => pick(foodById(li.dataset.pf))); };
  body.q.oninput = run;
  $('#pScan', body).onclick = e => { e.preventDefault(); scanDialog(null, pick); };
  $('#pOnline', body).onclick = e => { e.preventDefault(); onlineDialog(body.q.value, null, pick); };
  $('#pNew', body).onclick = e => { e.preventDefault(); closeDlg(); foodDialog({ name: body.q.value }, false, pick); };
}
// ---------- PLAN ----------
// S.plan[day] = { meals: {slot: [cardId…]}, who: {slot: ['me','j']}, left: {Lunch: true}, cooked: {slot: bool}, extras: [cardId] }
// Lunch with left = leftovers of the day before's dinner: cooking that dinner also covers it.
const WHO_DEFAULT = { Breakfast: ['me'], Lunch: ['me', 'j'], Dinner: ['me', 'j'] };
function migratePlan() {
  for (const p of Object.values(S.plan)) {
    p.meals ||= {}; p.who ||= {};
    for (const slot of PLAN_SLOTS) if (typeof p[slot] === 'string') {
      const c = cardById(p[slot]); p.meals[slot] = c ? [c.id] : [];
      p.who[slot] = slot === 'Breakfast' ? ['me'] : c && c.partner ? ['me', 'j'] : ['me']; delete p[slot];
    }
  }
}
const dayPlan = d => { const p = S.plan[d] ||= {}; p.meals ||= {}; p.who ||= {}; p.cooked ||= {}; p.left ||= {}; return p; };
const mealCards = (d, slot) => (((S.plan[d] || {}).meals || {})[slot] || []).map(cardById).filter(Boolean);
const whoOf = (d, slot) => ((S.plan[d] || {}).who || {})[slot] || WHO_DEFAULT[slot];
const isCooked = (d, slot) => !!((S.plan[d] || {}).cooked || {})[slot];
// what I eat from a slot (my Today / my day totals)
const myCards = (d, slot) => !partnerOn() ? (slot === 'Breakfast' ? myBreakfast(d) : slot === 'Lunch' ? myLunch(d) : slot === 'Dinner' ? myDinner(d) : slot === 'Snack' ? mySnack(d) : [cardById(S.settings.fixed[slot])].filter(Boolean)) : slot === 'Breakfast' ? myBreakfast(d) : slot === 'Dinner' ? myDinner(d) : PLAN_SLOTS.includes(slot) ? (whoOf(d, slot).includes('me') ? mealCards(d, slot) : []) : [cardById(S.settings.fixed[slot])].filter(Boolean);
// portions to cook for one card in a slot: my portion = the card, your partner's = scaled to his kcal
const partnerPortion = (c, slot) => { const t = isSplit(c) ? itemsTotals(c.items).kcal : cardTotals(c).kcal; if (!t) return 0; const k = (c.partnerKcal || (slot === 'Lunch' ? S.settings.partnerLunch : S.settings.partnerDinner)) / t; return isBatch(c) ? Math.max(.5, Math.round(k * 2) / 2) : k; };
const portionPair = (d, slot, c) => { const w = whoOf(d, slot); return [w.includes('me') ? 1 : 0, w.includes('j') ? partnerPortion(c, slot) : 0]; };
const portions = (d, slot, c) => { const [m, j] = portionPair(d, slot, c); return m + j; };
// servings of a batch card needed now -> whole batches to cook, given what's in stock
const batchesFor = (c, mult, stock) => stock >= mult - .01 ? 0 : Math.ceil((mult - stock) / c.batch.serv - 1e-9);
function useUp(card, mult = 1, pr) {
  if (pr && isSplit(card)) { for (const i of scaledItems(card, pr[0], pr[1])) { const p = S.pantry[pid(i.foodId)]; if (!p || p.qty == null) continue; p.qty = Math.max(0, p.qty - i.g); if (!p.qty) p.have = false; } return; }
  if (isBatch(card)) { const b = card.batch, st = b.left || 0, n = batchesFor(card, mult, st);
    for (const i of card.items) { const p = S.pantry[pid(i.foodId)]; if (!n || !p || p.qty == null) continue; p.qty = Math.max(0, p.qty - i.g * n); if (!p.qty) p.have = false; }
    b.left = Math.max(0, r1(st + n * b.serv - mult)); return; }
  for (const i of card.items) { const p = S.pantry[pid(i.foodId)]; if (!p || p.qty == null) continue; p.qty = Math.max(0, p.qty - i.g * mult); if (!p.qty) p.have = false; }
}
// main protein of a card, for "don't repeat the same meat two dinners in a row"
function protGroup(c) {
  let best = null, bp = 0;
  for (const i of c.items) { const f = foodById(i.foodId); if (!f) continue; const pg = f.p * i.g / 100; if (pg > bp) { bp = pg; best = f; } }
  if (!best) return '';
  const k = (best.key || best.name || '').toLowerCase();
  for (const [g, re] of [['chicken', /chicken|poultry/], ['beef', /beef|mince/], ['pork', /pork|bacon|ham/], ['fish', /salmon|tuna|fish/], ['egg', /egg/], ['dairy', /varske|yog|cheese|cottage/], ['veg', /tofu|lentil|bean/]]) if (re.test(k)) return g;
  return k;
}
const pantryShare = c => { const ings = c.items.map(i => foodById(i.foodId)).filter(Boolean); return ings.length ? ings.filter(f => pantryHas(f.id)).length / ings.length : 0; };
const usedBetween = (c, a, b) => Object.entries(S.plan).some(([d, p]) => d >= a && d <= b && PLAN_SLOTS.some(s => ((p.meals || {})[s] || []).includes(c.id)));
// Shuffle: C pantry first > D different protein from the last dinner > B not used in the past week > A stars > F protein for the day
function pickCard(pool, { prevProt, usedSet, needP } = {}) {
  let cands = pool.filter(c => c.stars !== 1);
  if (!cands.length) return null;
  const strict = cands.filter(c => (!prevProt || protGroup(c) !== prevProt) && !usedSet.has(c.id));
  const noProt = cands.filter(c => !prevProt || protGroup(c) !== prevProt);
  cands = strict.length ? strict : noProt.length ? noProt : cands;      // relax B first, then D
  const best = Math.max(...cands.map(pantryShare));
  cands = cands.filter(c => pantryShare(c) >= best - 0.25);             // C: close to the best pantry match
  if (needP) { const ok = cands.filter(c => cardTotals(c).p >= needP); if (ok.length) cands = ok; } // F
  const w = cands.map(c => (c.stars || 3) ** 2);                        // A: 5★ ≈ 3× as likely as 3★
  let r = Math.random() * w.reduce((a, x) => a + x, 0);
  for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) return cands[i]; }
  return cands[cands.length - 1];
}
function shuffleWeek() {
  const days = Array.from({ length: 5 }, (_, i) => addDays(UI.week, i));
  const used = new Set(S.cards.filter(c => usedBetween(c, addDays(UI.week, -7), addDays(UI.week, -1))).map(c => c.id));
  const brk = pickCard(S.cards.filter(c => c.slot === 'Breakfast'), { usedSet: used });
  const dinners = S.cards.filter(isMeal);
  // 60+ min cards only on Tue/Thu; other days get quick ones (or anything if there are no quick ones)
  const fits = d => { if (LONG_DAYS.includes(parseDay(d).getDay())) return dinners; const q = dinners.filter(c => !c.long); return q.length ? q : dinners; };
  const sun = addDays(UI.week, -1);
  let prev = isCooked(sun, 'Dinner') || mealCards(sun, 'Dinner').length ? mealCards(sun, 'Dinner') : [];
  const fixedP = ['Pre-workout', 'Snack'].reduce((a, s) => a + (cardById(S.settings.fixed[s]) ? cardTotals(cardById(S.settings.fixed[s])).p : 0), 0);
  for (const d of days) {
    if (d < today()) continue; // never re-plan days that are over
    const p = dayPlan(d);
    if (brk && !p.cooked.Breakfast) { p.meals.Breakfast = [brk.id]; p.who.Breakfast = WHO_DEFAULT.Breakfast.slice(); }
    if (!p.cooked.Lunch) {
      if (prev.length) { p.meals.Lunch = prev.map(c => c.id); p.left.Lunch = true; }
      else { const l = pickCard(fits(d), { usedSet: used }); p.meals.Lunch = l ? [l.id] : []; p.left.Lunch = false; }
      p.who.Lunch = WHO_DEFAULT.Lunch.slice();
    }
    if (!p.cooked.Dinner) {
      const have = (brk ? cardTotals(brk).p : 0) + mealCards(d, 'Lunch').reduce((a, c) => a + cardTotals(c).p, 0) + fixedP;
      const c = pickCard(fits(d), { prevProt: prev[0] && protGroup(prev[0]), usedSet: used, needP: S.settings.p - have });
      p.meals.Dinner = c ? [c.id] : []; p.who.Dinner = WHO_DEFAULT.Dinner.slice();
      if (c) used.add(c.id);
    }
    prev = mealCards(d, 'Dinner');
  }
  save(); render(); toast('Shuffled 🎲 Tap any meal to change it.');
}
function suggest(slot, day) {
  const s = S.cards.filter(c => c.slot === cardType(slot));
  return s.map(c => {
    const ings = c.items.map(i => foodById(i.foodId)).filter(Boolean);
    const need = ings.filter(f => !pantryHas(f.id));
    const have = ings.length ? (ings.length - need.length) / ings.length : 0;
    const recentUse = usedBetween(c, addDays(day, -6), addDays(day, -1)) ? 1 : 0;
    return { c, need, score: have * 3 + (c.stars || 0) * 0.6 - recentUse * 0.8 };
  }).sort((a, b) => b.score - a.score);
}
function dayTotals(day) { return sumM(SLOT_IDS.flatMap(s => myCards(day, s)).map(cardTotals)); }
VIEWS.plan = () => {
  migratePlan();
  const days = Array.from({ length: 7 }, (_, i) => addDays(UI.week, i)), s = S.settings;
  return `<div class="row daybar"><button class="mini" data-wk="-7">‹</button><div class="grow center">Week of ${fmtDay(UI.week)}</div><button class="mini" data-wk="7">›</button></div>
  <div class="row gap"><button class="grow" id="canMake">What can I make now?</button><button class="grow primary" id="shuffle">🎲 Shuffle week</button></div>
  ${days.some(d => !PLAN_SLOTS.some(sl => mealCards(d, sl).length) && PLAN_SLOTS.some(sl => mealCards(addDays(d, -7), sl).length)) ? '<button class="mini" id="copyWk">⧉ Fill empty days from last week\'s plan</button>' : ''}
  <p class="muted small">Shuffle picks one breakfast for the week and a different dinner each night, and the dinner becomes the next day's lunch. It goes for what's in your pantry first, then a different meat each night, nothing from last week, and your favourites.</p>
  ${days.map((d, i) => { const p = S.plan[d] || {}, t = dayTotals(d), wknd = i > 4;
    return `<div class="card ${wknd ? 'weekend' : ''} ${d === today() ? 'is-today' : ''}"><div class="row"><h2 class="grow">${DOW(d)} <span class="muted small">${parseDay(d).getDate()}</span></h2><span class="muted small ${Math.abs(t.kcal - s.kcal) < 150 ? 'good' : ''}">${r0(t.kcal)} / ${s.kcal} kcal · P ${r0(t.p)}</span></div>
      ${PLAN_SLOTS.map(slot => { const cs = mealCards(d, slot), cooked = isCooked(d, slot), w = whoOf(d, slot), left = (p.left || {})[slot];
        const whoTxt = `${w.includes('me') ? '' + MN() + '' : ''}${w.length > 1 ? ' + ' : ''}${w.includes('j') ? '' + PN() + '' : ''}`;
        return `<div class="row pslot"><span class="slot w">${slot}</span>${cs.length ? `<button class="grow pcard" data-pick="${d}|${slot}">${cs.map(c => esc(c.name)).join(' + ')}<span class="muted small"> · ${left ? 'leftovers · ' : ''}${whoTxt}</span></button>${left ? (cooked ? '<span class="chip sm on">✓ Cooked</span>' : '') : `<button class="mini ${cooked ? 'on' : ''}" data-cook="${d}|${slot}">${cooked ? '✓ Cooked' : 'Cooked?'}</button>`}` : `<button class="grow pcard empty" data-pick="${d}|${slot}">${wknd ? 'Pick if you like' : '+ Choose'}</button>`}</div>`; }).join('')}
      ${(p.extras || []).length ? `<div class="muted small">${PN()} extras: ${p.extras.map(id => esc((cardById(id) || {}).name)).join(', ')}</div>` : ''}
    </div>`; }).join('')}`;
};
BIND.plan = v => {
  $$('[data-wk]', v).forEach(b => b.onclick = () => { UI.week = addDays(UI.week, +b.dataset.wk); render(); });
  $$('[data-pick]', v).forEach(b => b.onclick = () => { const [d, slot] = b.dataset.pick.split('|'); planPick(d, slot); });
  $$('[data-cook]', v).forEach(b => b.onclick = () => {
    const [d, slot] = b.dataset.cook.split('|'), p = dayPlan(d), next = dayPlan(addDays(d, 1));
    const leftNext = slot === 'Dinner' && next.left.Lunch;
    if (p.cooked[slot]) { p.cooked[slot] = false; if (leftNext) next.cooked.Lunch = false; save(); render(); return; }
    for (const c of mealCards(d, slot)) useUp(c, portions(d, slot, c), portionPair(d, slot, c));
    if (slot === 'Dinner') for (const id of p.extras || []) { const x = cardById(id); x && useUp(x); }
    if (leftNext) { for (const c of mealCards(addDays(d, 1), 'Lunch')) useUp(c, portions(addDays(d, 1), 'Lunch', c), portionPair(addDays(d, 1), 'Lunch', c)); next.cooked.Lunch = true; }
    p.cooked[slot] = true; save(); toast(leftNext ? 'Cooked ✓ incl. tomorrow\'s lunch' : 'Cooked ✓ pantry updated'); render();
  });
  $('#canMake', v).onclick = canMakeDialog;
  $('#shuffle', v).onclick = shuffleWeek;
  const cw = $('#copyWk', v); if (cw) cw.onclick = () => { for (let i = 0; i < 7; i++) { const from = S.plan[addDays(UI.week, i - 7)], to = addDays(UI.week, i); if (!from || PLAN_SLOTS.some(sl => mealCards(to, sl).length)) continue; const c = JSON.parse(JSON.stringify(from)); c.cooked = {}; delete c.packed; S.plan[addDays(UI.week, i)] = c; } save(); render(); toast('Copied ✓ Tap any meal to change it'); };
};
function syncLeftFor(d) { const p = dayPlan(d), n = dayPlan(addDays(d, 1)); if (n.left.Lunch) { n.meals.Lunch = (p.meals.Dinner || []).slice(); n.who.Lunch = (p.who.Dinner || WHO_DEFAULT.Dinner).slice(); n.cooked.Lunch = false; } }
function planPick(d, slot) {
  const p = dayPlan(d), list = suggest(slot, d), extras = S.cards.filter(c => JONAS_ONLY.includes(c.slot)).sort((a, b) => a.slot.localeCompare(b.slot));
  p.meals[slot] ||= []; p.who[slot] ||= WHO_DEFAULT[slot].slice();
  const prevDinner = mealCards(addDays(d, -1), 'Dinner');
  const nd = addDays(d, 1), next = dayPlan(nd), main = slot !== 'Breakfast';
  const both = slot === 'Dinner' && next.left.Lunch, cf = both ? 'both' : slot, w = p.who[slot];
  const who = w.includes('me') && w.includes('j') ? 'both' : w.includes('j') ? 'j' : 'me';
  const body = dialog(`<h2>${slot} · ${fmtDay(d)}</h2>
    ${main ? `<label>Cook for</label><div class="chips">${[['Lunch', 'Lunch'], ['Dinner', 'Dinner'], ['both', 'Both']].map(([k, l]) => `<button class="chip ${cf === k ? 'on' : ''}" data-cf="${k}">${l}</button>`).join('')}</div>
    ${cf === 'both' ? '<p class="muted small">Cook once tonight: dinner plus tomorrow\'s lunch.</p>' : ''}
    <label>For</label><div class="chips">${[['me', '' + MN() + ''], ['j', '' + PN() + ''], ['both', 'Both']].map(([k, l]) => `<button class="chip ${who === k ? 'on' : ''}" data-for="${k}">${l}</button>`).join('')}</div>` : ''}
    ${slot === 'Lunch' && prevDinner.length ? `<div class="chips"><button class="chip ${p.left.Lunch ? 'on' : ''}" id="leftC">Leftovers: ${prevDinner.map(c => esc(c.name)).join(' + ')}</button></div>` : ''}
    <p class="muted small">Tap one or more cards. Best matches first: what's in your pantry, then your favourites.</p>
    ${list.length ? `<ul class="list">${list.map(({ c, need }) => `<li data-pc="${c.id}" class="${p.meals[slot].includes(c.id) ? 'sel' : ''}"><div class="grow">${p.meals[slot].includes(c.id) ? '✓ ' : ''}${esc(c.name)} ${stars(c.stars)}<div class="muted small">${r0(cardTotals(c).kcal)} kcal · P ${r0(cardTotals(c).p)} · ${need.length ? 'need: ' + need.slice(0, 3).map(f => esc(sn(f))).join(', ') + (need.length > 3 ? '…' : '') : '✓ all in pantry'}</div></div></li>`).join('')}</ul>` : `<p class="muted">No ${slot.toLowerCase()} cards yet. Make one under Cards.</p>`}
    ${slot === 'Dinner' && extras.length ? `<h3>${PN()} extras & desserts</h3><div class="chips">${extras.map(x => `<button class="chip ${(p.extras || []).includes(x.id) ? 'on' : ''}" data-ex="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}
    ${p.meals[slot].length ? '<p><button class="del mini" id="clr">Clear this meal</button></p>' : ''}`, null);
  // "Both" keeps tomorrow's lunch as leftovers of tonight's dinner
  const syncLeft = () => { if (slot === 'Dinner' && next.left.Lunch) { next.meals.Lunch = p.meals.Dinner.slice(); next.who.Lunch = p.who.Dinner.slice(); next.cooked.Lunch = false; } };
  const changed = () => { p.cooked[slot] = false; syncLeft(); save(); render(); };
  $$('[data-for]', body).forEach(b => b.onclick = e => { e.preventDefault(); const k = b.dataset.for; p.who[slot] = k === 'both' ? ['me', 'j'] : [k]; changed(); planPick(d, slot); });
  $$('[data-cf]', body).forEach(b => b.onclick = e => { e.preventDefault(); const k = b.dataset.cf;
    if (k === cf) return;
    if (k === 'Lunch') { if (slot === 'Dinner' && next.left.Lunch) { next.left.Lunch = false; next.meals.Lunch = []; } save(); render(); planPick(d, 'Lunch'); return; }
    if (k === 'Dinner') { if (slot === 'Dinner') { next.left.Lunch = false; next.meals.Lunch = []; save(); render(); } planPick(d, 'Dinner'); return; }
    next.left.Lunch = true; p.meals.Dinner ||= []; p.who.Dinner ||= WHO_DEFAULT.Dinner.slice();
    if (slot === 'Dinner') changed(); else { syncLeftFor(d); save(); render(); }
    planPick(d, 'Dinner'); });
  $$('[data-pc]', body).forEach(li => li.onclick = () => { const id = li.dataset.pc, m = p.meals[slot]; p.meals[slot] = m.includes(id) ? m.filter(x => x !== id) : [...m, id]; p.left[slot] = false; changed(); planPick(d, slot); });
  const lc = $('#leftC', body); if (lc) lc.onclick = e => { e.preventDefault(); p.left.Lunch = !p.left.Lunch; if (p.left.Lunch) p.meals.Lunch = prevDinner.map(c => c.id); changed(); planPick(d, slot); };
  $$('[data-ex]', body).forEach(b => b.onclick = e => { e.preventDefault(); p.extras ||= []; const id = b.dataset.ex; p.extras = p.extras.includes(id) ? p.extras.filter(x => x !== id) : [...p.extras, id]; b.classList.toggle('on'); save(); });
  const clr = $('#clr', body); if (clr) clr.onclick = e => { e.preventDefault(); p.meals[slot] = []; p.left[slot] = false; changed(); closeDlg(); };
}
function canMakeDialog() {
  const rows = S.cards.filter(c => ['Breakfast', 'Meal'].includes(c.slot)).map(c => { const ings = c.items.map(i => foodById(i.foodId)).filter(Boolean); return { c, need: ings.filter(f => !pantryHas(f.id)) }; })
    .filter(x => x.need.length <= 2).sort((a, b) => a.need.length - b.need.length || (b.c.stars || 0) - (a.c.stars || 0));
  dialog(`<h2>What can I make now?</h2>${rows.length ? `<ul class="list">${rows.map(({ c, need }) => `<li><div class="grow">${esc(c.name)} ${stars(c.stars)}<div class="muted small">${c.slot} · ${need.length ? 'quick shop: ' + need.map(f => esc(f.name)).join(', ') : '✓ everything is here'}</div></div></li>`).join('')}</ul>` : '<p class="muted">Nothing is close yet. Add cards and fill your pantry.</p>'}`, null);
}

// ---------- SHOPPING ----------
// days the Shop list covers: this week = the next 7 days from today (so on Sunday it already shows next week's meals),
// another week = that week's 7 days
const shopDays = () => UI.week === monday(today()) ? Array.from({ length: 7 }, (_, i) => addDays(today(), i))
  : UI.week < monday(today()) ? [] : Array.from({ length: 7 }, (_, i) => addDays(UI.week, i));
// emergency = only what one day needs: its breakfast, a lunch that isn't leftovers, its dinner
// (plus tomorrow's lunch if that's tonight's leftovers), and the set snacks
function shoppingNeeds(days = shopDays(), emergency = false) {
  const need = planNeed(days, emergency);
  prepExpand(need); // prepped foods: fridge stock first, then a batch's ingredients (prep.js)
  return needsToList(need);
}
// grams of each food the planned meals on these days use
function planNeed(days, emergency = false) {
  const need = {}; // foodId -> grams
  const stock = {};
  const add = (c, mult, pr) => {
    if (pr && isSplit(c)) { for (const i of scaledItems(c, pr[0], pr[1])) need[i.foodId] = (need[i.foodId] || 0) + i.g; return; }
    if (isBatch(c)) { const st = stock[c.id] ?? (c.batch.left || 0), n = batchesFor(c, mult, st); stock[c.id] = st + n * c.batch.serv - mult;
      for (const i of c.items) need[i.foodId] = (need[i.foodId] || 0) + i.g * n; return; }
    for (const i of c.items) need[i.foodId] = (need[i.foodId] || 0) + i.g * mult; };
  for (const d of days.filter(x => !onHoliday(x))) { // away: nothing planned is eaten at home
    const p = S.plan[d] || {};
    if (!partnerOn()) { for (const sl of SLOT_IDS) for (const c of myCards(d, sl)) add(c, 1); continue; }
    for (const slot of PLAN_SLOTS) {
      if (isCooked(d, slot) || (emergency && slot === 'Lunch' && (p.left || {}).Lunch)) continue;
      for (const c of mealCards(d, slot)) add(c, portions(d, slot, c), portionPair(d, slot, c));
      if (slot === 'Dinner') { for (const id of p.extras || []) { const x = cardById(id); x && add(x, 1); }
        const n = addDays(d, 1), np = S.plan[n] || {};
        if (emergency && (np.left || {}).Lunch && !isCooked(n, 'Lunch')) for (const c of mealCards(n, 'Lunch')) add(c, portions(n, 'Lunch', c), portionPair(n, 'Lunch', c)); }
    }
    for (const slot of ['Pre-workout', 'Snack']) { const c = cardById(S.settings.fixed[slot]); if (c) add(c, 1); }
  }
  return need;
}
function needsToList(need) {
  // one line per kind of food (milk 2.5% and 3.2% -> Milk)
  for (const [id, g] of Object.entries({ ...need })) { const h = pid(id); if (h !== id) { delete need[id]; need[h] = (need[h] || 0) + g; } }
  // cooked foods (e.g. cooked buckwheat) are bought dry: convert, after using what's already cooked in the pantry
  for (const [id, g] of Object.entries({ ...need })) {
    const f = foodById(id); if (!f || !f.buyAs) continue;
    const raw = S.foods.find(x => x.key === f.buyAs.key); if (!raw) continue;
    const short = g - Math.min(g, pantryQty(id)); delete need[id];
    if (short > 0) need[raw.id] = (need[raw.id] || 0) + short * f.buyAs.ratio;
  }
  const out = [];
  for (const [id, g] of Object.entries(need)) {
    const f = foodById(id); if (!f || f.kind === 'recipe') continue;
    const short = g - Math.min(g, pantryQty(id));
    if (short <= 0) continue;
    const packs = f.packG ? Math.ceil(short / f.packG) : null;
    out.push({ f, g: short, packs, cost: f.price ? (packs || 1) * f.price : null });
  }
  return out;
}
const REG_CATS = ['Food', 'Partner snacks', 'Drinks', 'Cat', 'Household'];
// shopping name: generic, no brand (e.g. "Yoghurt snacks"); foods sharing one are a single line/chip
const sn = f => f.gname || f.sname || f.name; // gname: the generic pantry name (pantry-tidy.js)
const xName = x => { const f = x.key && S.foods.find(y => (y.key || y.id) === x.key); return f ? sn(f) : x.name; };
const allRegulars = () => { const seen = new Set(); return S.foods.filter(f => f.regular && !seen.has(sn(f)) && seen.add(sn(f))).map(f => ({ key: f.key || f.id, id: f.id, name: sn(f), cat: f.cat || 'Food', price: f.price || 0 })); };
// regulars unticked (run out) in the pantry and not already on the list
// stock level: 'out', 'low' (part of the last pack left, 150 g loose, 3 cat food, 2 rolls) or ''
// ✓ / Low / Out from the pantry. Low and Out that you mark yourself go on the shopping list (Running low),
// whether or not it's an always-in-the-house item. Cooking still takes grams off in the background.
const countLow = f => f.key === 'cat-wet' ? 7 : /^bin-bags-/.test(f.key || '') ? 6 : null;
function setStock(f, k) {
  const p = S.pantry[f.id], { g } = suOf(f), pack = g > 1 ? g : defaultQty(f) || 500;
  if (k !== 'ok' && (!p.mark || p.mark === 'soon') && p.have !== false) logStock(f.id, 'outs'); // ran low / out
  if (k === 'ok' && (p.mark === 'low' || p.mark === 'out' || p.have === false)) logStock(f.id, 'buys'); // restocked without the list
  if (k === 'ok') { delete p.mark; p.have = true; if (p.qty != null && p.qty < pack) p.qty = pack; }
  else if (k === 'low') { p.mark = 'low'; p.have = true; p.qty = p.qty == null ? null : Math.max(1, Math.min(p.qty || pack, r1(pack * .3))); }
  else { p.mark = 'out'; p.have = false; p.qty = 0; }
}
function stockLevel(f) {
  const p = S.pantry[f.id]; if (!p) return '';
  if ((p.mark === 'low' || p.mark === 'soon') && pantryHas(f.id)) return 'low';
  if (!pantryHas(f.id)) return 'out';
  if (p.qty == null) return '';
  const { su, g } = suOf(f);
  if (countLow(f) != null) return p.qty < countLow(f) ? 'low' : ''; // counted: cat food < 7 packets (a week), bin bags 5 or fewer
  if (su === 'roll') return p.qty <= 2 ? 'low' : '';
  if (su === 'g') return p.qty <= 150 ? 'low' : '';
  return p.qty < g ? 'low' : ''; // less than one whole pack/bottle/loaf left
}
// "always in the house": these go on the shopping list by themselves when low or out; everything else only turns coral
const isAlways = f => S.always && (f.key || f.id) in S.always ? S.always[f.key || f.id] : !!f.always;
// worst stock level among pantry foods sharing a shopping name (for the Regulars chips)
const regLevel = name => { const lv = S.foods.filter(f => !f.hidden && sn(f) === name).map(stockLevel); return lv.includes('out') ? 'out' : lv.includes('low') ? 'low' : ''; };
const restock = (skip = []) => { const seen = new Set(skip.map(x => sn(x.f))); return S.foods.filter(f => !f.hidden && (isAlways(f) || (S.pantry[f.id] || {}).mark) && S.pantry[f.id] && stockLevel(f) && !(S.extras || []).some(x => xName(x) === sn(f)) && !seen.has(sn(f)) && seen.add(sn(f))); };
const regCats = () => { const m = {}; for (const r of allRegulars()) (m[r.cat] ||= []).push(r); return [...REG_CATS, ...Object.keys(m).filter(c => !REG_CATS.includes(c))].filter(c => m[c]).map(c => [c, m[c]]); };
VIEWS.shop = () => {
  const items = shoppingNeeds(), extras = S.extras || [], rs = restock(items), ros = runOutSoon().filter(x => !items.some(i => sn(i.f) === sn(x.f)) && !extras.some(e => xName(e) === sn(x.f))), xTotal = extras.reduce((a, x) => a + (x.price || 0) * x.qty, 0) + rs.reduce((a, f) => a + (f.price || 0), 0);
  const byShop = SHOPS.map(s => [s, items.filter(x => (x.f.shop || 'Lidl') === s)]).filter(([, l]) => l.length);
  const total = items.reduce((a, x) => a + (x.cost || 0), 0) + xTotal, missing = items.filter(x => !x.cost).length;
  const ticked = S.bought[UI.week] || {};
  return `<div class="row daybar"><button class="mini" data-wk="-7">‹</button><div class="grow center">Week of ${fmtDay(UI.week)}</div><button class="mini" data-wk="7">›</button></div>
  <p class="muted small">${UI.week === monday(today()) ? 'The next 7 days' : 'This week'} of planned meals ${partnerOn() ? `(your portions + ${PN()}'s)` : '(your own meals)'}, minus what's in the pantry.</p>
  <div class="row gap"><span class="muted small grow">🚨 Emergency shop</span><button class="mini" data-emg="0">Today</button><button class="mini" data-emg="1">Tomorrow</button></div>
  ${byShop.length ? byShop.map(([s, l]) => { const st = l.reduce((a, x) => a + (x.cost || 0), 0);
    return `<div class="card"><div class="row"><h2 class="grow">${s}</h2><span class="muted">${st ? '≈ ' + eur(st) : ''}</span></div><ul class="list">${l.map(x => `<li class="${ticked[x.f.id] ? 'done' : ''}"><input type="checkbox" data-buy="${x.f.id}" ${ticked[x.f.id] ? 'checked' : ''}><div class="grow">${esc(sn(x.f))}<div class="muted small">${x.packs ? `${x.packs} × ${x.f.packG} g` : amountText(x.f, x.g)}${x.cost ? ' · ≈ ' + eur(x.cost) : ''}</div></div></li>`).join('')}</ul></div>`; }).join('')
    : '<div class="card"><p class="muted">Nothing to buy. Plan some meals first, or your pantry already covers them.</p></div>'}
  ${ros.length ? `<div class="card"><div class="row"><h2 class="grow">Might run out soon</h2><span class="muted small">learned</span></div><ul class="list">${ros.map(({ f, when }) => `<li><div class="grow">${esc(sn(f))}<div class="muted small">usually gone by ${when <= today() ? 'now' : DOW(when)}</div></div><button class="chip sm on" data-ros="${f.id}">+ List</button><button class="chip sm" data-rosno="${f.id}">Not now</button></li>`).join('')}</ul></div>` : ''}
  ${rs.length ? `<div class="card"><div class="row"><h2 class="grow">Running low</h2><span class="muted small">from the pantry</span></div><ul class="list">${rs.map(f => `<li><input type="checkbox" data-rs="${f.id}"><div class="grow">${esc(sn(f))}<div class="muted small">${esc(f.place || '')}${f.price ? ' · ≈ ' + eur(f.price) : ''}</div></div></li>`).join('')}</ul><p class="muted small">Tick when bought and it goes back in the pantry.</p></div>` : ''}
  <div class="card"><div class="row"><h2 class="grow">Also buy</h2><span class="muted">${xTotal ? '≈ ' + eur(xTotal) : ''}</span></div>
    ${extras.length ? `<ul class="list">${extras.map(x => `<li><input type="checkbox" data-xgot="${x.id}"><div class="grow">${esc(xName(x))}<div class="muted small">${esc(x.cat)}${x.price ? ' · ≈ ' + eur(x.price * x.qty) : ''}</div></div><button class="mini" data-xm="${x.id}">−</button><span class="qty">${x.qty}</span><button class="mini" data-xq="${x.id}">+</button><button class="icon del" data-xdel="${x.id}" aria-label="Remove">✕</button></li>`).join('')}</ul><p class="muted small">Tick it when it's in the basket and it disappears. − or ✕ fixes a wrong tap.</p>` : '<p class="muted small">Tap regulars below (coral = low or out at home), or type anything (light bulbs…).</p>'}
    <div class="row"><input id="xt" class="grow" placeholder="Misc: e.g. light bulbs"><button class="mini" id="xa">Add</button></div></div>
  <div class="card"><div class="row"><h2 class="grow">Regulars</h2><button class="mini" id="myReg">+ My own</button></div>
    ${regCats().map(([c, list]) => `<h3>${esc(c)}</h3><div class="chips">${list.map(r => `<button class="chip ${extras.some(x => xName(x) === r.name) ? 'on' : regLevel(r.name)}" data-reg="${esc(r.key)}">${esc(r.name)}${r.price ? ` <span class="muted small">€${r.price.toFixed(2)}</span>` : ''}</button>`).join('')}</div>`).join('')}</div>
  <div class="card total"><div class="row"><div class="grow"><div class="muted small">Estimated shop</div><div class="big">≈ ${eur(total)}</div></div>
    ${missing ? `<div class="muted small right">${missing} item${missing > 1 ? 's have' : ' has'} no price yet.<br>Send me your receipts monthly.</div>` : ''}</div>
    ${Object.values(ticked).some(Boolean) ? '<button class="primary" id="putAway">Put ticked items in the pantry</button>' : ''}</div>`;
};
function emergencyDialog(d) {
  const items = shoppingNeeds([d], true), total = items.reduce((a, x) => a + (x.cost || 0), 0);
  const byShop = SHOPS.map(s => [s, items.filter(x => (x.f.shop || 'Lidl') === s)]).filter(([, l]) => l.length);
  const meals = PLAN_SLOTS.map(sl => [sl, mealCards(d, sl)]).filter(([, l]) => l.length).map(([sl, l]) => `${sl}: ${l.map(c => esc(c.name)).join(' + ')}`).join(' · ');
  dialog(`<h2>🚨 Shop for ${d === today() ? 'today' : 'tomorrow'}</h2><p class="muted small">${meals || 'Nothing planned that day.'}</p>
    ${byShop.length ? byShop.map(([s, l]) => `<h3>${s}</h3><ul class="list">${l.map(x => `<li><div class="grow">${esc(sn(x.f))}<div class="muted small">${r0(x.g)} g needed${x.packs ? ` · ${x.packs} pack${x.packs > 1 ? 's' : ''}` : ''}</div></div><span class="muted">${x.cost ? eur(x.cost) : ''}</span></li>`).join('')}</ul>`).join('') + `<p class="right"><b>≈ ${eur(total)}</b></p>` : '<p>Your pantry already covers it ✓</p>'}`, null);
}
BIND.shop = v => {
  $$('[data-emg]', v).forEach(b => b.onclick = () => emergencyDialog(addDays(today(), +b.dataset.emg)));
  $$('[data-wk]', v).forEach(b => b.onclick = () => { UI.week = addDays(UI.week, +b.dataset.wk); render(); });
  $$('[data-buy]', v).forEach(c => c.onchange = () => { const t = S.bought[UI.week] ||= {}; t[c.dataset.buy] = c.checked; save(); render(); });
  const addX = (name, extra = {}) => { S.extras ||= []; const ex = extra.key && S.extras.find(x => xName(x) === name); if (ex) { S.extras = S.extras.filter(x => x !== ex); toast('Taken off'); } else S.extras.push(Object.assign({ id: uid(), name, qty: 1, cat: 'Misc' }, extra)); save(); render(); };
  $('#xa', v).onclick = () => { const t = $('#xt', v).value.trim(); if (t) addX(t); };
  $('#xt', v).onkeydown = e => { if (e.key === 'Enter') $('#xa', v).click(); };
  $$('[data-reg]', v).forEach(b => b.onclick = () => { const r = allRegulars().find(x => x.key === b.dataset.reg); if (r) addX(r.name, { key: r.key, cat: r.cat, price: r.price || 0 }); });
  $$('[data-xq]', v).forEach(b => b.onclick = () => { const x = S.extras.find(y => y.id === b.dataset.xq); x.qty++; save(); render(); });
  $$('[data-xm]', v).forEach(b => b.onclick = () => { const x = S.extras.find(y => y.id === b.dataset.xm); if (--x.qty < 1) S.extras = S.extras.filter(y => y !== x); save(); render(); });
  $$('[data-xdel]', v).forEach(b => b.onclick = () => { S.extras = S.extras.filter(y => y.id !== b.dataset.xdel); save(); render(); });
  $$('[data-ros]', v).forEach(b => b.onclick = () => { S.pantry[b.dataset.ros].mark = 'soon'; save(); render(); toast('On the list ✓'); });
  $$('[data-rosno]', v).forEach(b => b.onclick = () => { S.pantry[b.dataset.rosno].snooze = addDays(today(), 4); save(); render(); });
  $$('[data-xgot]', v).forEach(c => c.onchange = () => { const x = S.extras.find(y => y.id === c.dataset.xgot), f = x && (S.foods.find(y => x.key && y.key === x.key) || S.foods.find(y => sn(y) === xName(x))), p = f && S.pantry[pid(f.id)];
    if (p) { logStock(f.id, 'buys'); delete p.mark; p.have = true; if (p.qty != null && p.qty <= 0) p.qty = defaultQty(f); }
    S.extras = S.extras.filter(x => x.id !== c.dataset.xgot); save(); toast('Got it ✓'); render(); });
  $$('[data-rs]', v).forEach(c => c.onchange = () => { const p = S.pantry[c.dataset.rs]; const f = foodById(c.dataset.rs); logStock(f.id, 'buys'); delete p.mark; p.have = true; p.qty = (p.qty || 0) + defaultQty(f); save(); toast('Back in the pantry ✓'); render(); });
  $('#myReg', v).onclick = () => dialog(`<h2>Add a regular</h2><label>Name</label><input name="n" placeholder="e.g. Oat milk"><div class="row"><div class="grow"><label>Group</label><select name="c">${REG_CATS.map(c => `<option>${c}</option>`).join('')}</select></div><div class="grow"><label>Kept in</label><select name="pl">${PLACES.map(c => `<option>${c}</option>`).join('')}</select></div></div><label>Price € (optional)</label><input name="p" inputmode="decimal"><p class="muted small">It goes in your pantry too. Untick it there when it runs out and it lands on this list.</p>`, b => {
    if (!b.n.value.trim()) return false;
    const f = { id: uid(), key: 'my-' + uid(), kind: ['Food', 'Partner snacks'].includes(b.c.value) ? 'food' : 'item', name: b.n.value.trim(), cat: b.c.value, place: b.pl.value, price: num(b.p.value) || 0, regular: true, shop: 'Lidl', kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
    S.foods.push(f); f.su = f.kind === 'item' ? 'pc' : 'g'; f.suG = 1; S.pantry[f.id] = { place: f.place, qty: f.kind === 'item' ? 1 : 500, have: true }; }, 'Add');
  const pa = $('#putAway', v);
  if (pa) pa.onclick = () => {
    const t = S.bought[UI.week] || {}, items = shoppingNeeds();
    for (const x of items) if (t[x.f.id]) { const p = S.pantry[x.f.id] ||= { place: x.f.place || 'Cupboard', qty: 0, have: true }; logStock(x.f.id, 'buys'); delete p.mark; if (p.qty != null) p.qty += x.packs ? x.packs * x.f.packG : x.g; p.have = true; }
    S.bought[UI.week] = {}; save(); toast('In the pantry ✓'); render();
  };
};

// ---------- trainer Sheet ----------
function sheetCsvUrl(url) {
  const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/); if (!m) return url;
  return `https://docs.google.com/spreadsheets/d/${m[1]}/gviz/tq?tqx=out:csv&sheet=Nutrition`;
}
function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const KEYS = { kcal: /current cal|calor|kcal/i, p: /protein/i, c: /carb/i, f: /^\s*fat/i };
function targetsFromRows(rows) {
  const out = {}, firstNum = s => { const m = String(s).replace(',', '.').match(/\d+(\.\d+)?/); return m ? +m[0] : null; };
  for (const [k, re] of Object.entries(KEYS)) {
    outer: for (const r of rows) for (let c = 0; c < r.length; c++) { if (!re.test(r[c])) continue; for (let c2 = c + 1; c2 < r.length; c2++) { const n = firstNum(r[c2]); if (n != null) { out[k] = n; break outer; } } }
  }
  return out;
}
async function checkSheet() {
  const url = S.settings.sheetUrl; if (!url) return null;
  const r = await fetch(sheetCsvUrl(url)); if (!r.ok) throw 0;
  return targetsFromRows(parseCsv(await r.text()));
}
function applySplit(t) {
  const s = S.settings, k = t.p * 4 + t.c * 4 + t.f * 9; if (!k) return;
  s.p = r0(s.kcal * (t.p * 4 / k) / 4); s.c = r0(s.kcal * (t.c * 4 / k) / 4); s.f = r0(s.kcal * (t.f * 9 / k) / 9);
}
async function sheetWatch() {
  try {
    const t = await checkSheet(); if (!t || !t.p) return;
    const sig = JSON.stringify(t);
    if (!S.settings.sheetSeen) { S.settings.sheetSeen = sig; save(); return; }
    if (sig === S.settings.sheetSeen) return;
    const n = $('#sheetNote'); n.hidden = false;
    n.innerHTML = `Your trainer updated the Sheet: ${t.kcal || '?'} kcal · P ${t.p} · C ${t.c} · F ${t.f}. <button class="mini" id="sApply">Use his split at ${S.settings.kcal} kcal</button> <button class="mini ghost" id="sIgnore">Ignore</button>`;
    $('#sApply').onclick = () => { applySplit(t); S.settings.sheetSeen = sig; save(); n.hidden = true; render(); toast('Targets updated ✓'); };
    $('#sIgnore').onclick = () => { S.settings.sheetSeen = sig; save(); n.hidden = true; };
  } catch {}
}

// ---------- PHONE ALERTS (ntfy) ----------
// Real Android notifications even when this app is closed: the app hands ntfy.sh a delayed message
// ("At:" = when), using a fixed sequence ID per alert so it can be moved or cancelled later.
// Wording stays generic (no weights, no health details) because messages pass through ntfy's server.
// S.alerts = { topic, on:{stop,drink,gap,water}, sent:{seq: unixSeconds} }
const ALERT_KINDS = [['stop', '🚱 Stop drinking, 30 min before meals'], ['drink', '💧 Drink again, 30 min after eating'], ['gap', '⏰ Too long since you ate'], ['water', '💧 Water reminder when you\'re behind'], ['eat', '🍴 Eating time, at each meal time'], ['meal', '🍽 Log your meal, 15 min after meal time'], ['mood', '🔮 Mood + cycle heads-up (mood ones start once you have 2+ cycles of moods logged)'], ['goals', '🎯 Log your goals, 10 PM (skipped if you already logged one that day)'], ['laundry', '🧺 Take the washing off, 8 PM on the day it should be dry (from the weather)']];
const alOn = (a, k) => a.on[k] ?? (k === 'goals' || k === 'laundry'); // goals reminder is on unless turned off
const DRINK_SLOTS = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];
const AL = () => { const a = S.alerts ||= {}; a.on ||= {}; a.sent ||= {}; return a; };
const atTime = (d, hhmm) => { const [h, m] = hhmm.split(':').map(Number); const x = parseDay(d); x.setHours(h, m, 0, 0); return x.getTime(); };
// what should be scheduled right now: seq -> { at (ms), title, msg }
function wantedAlerts() {
  const a = AL(), out = {}, now = Date.now(), d0 = today();
  if (a.on.stop) for (const d of [d0, addDays(d0, 1)]) for (const s of SLOTS.filter(x => DRINK_SLOTS.includes(x.id))) {
    if ((S.log[d] || []).some(e => e.slot === s.id) || skipOf(d, s.id)) continue;
    out[`stop-${d}-${s.id}`] = { at: atTime(d, s.time) - 30 * 6e4, title: 'Stop drinking', tag: 'no_entry_sign', msg: `${s.id} in 30 min. Last sips now.` };
  }
  if (a.on.drink) for (const d of [d0, addDays(d0, -1)]) for (const sl of DRINK_SLOTS) {
    const es = (S.log[d] || []).filter(e => e.slot === sl); if (!es.length) continue;
    out[`drink-${d}-${sl}`] = { at: Math.max(...es.map(e => e.at)) + 30 * 6e4, title: 'Drink again', tag: 'droplet', msg: '30 min since you ate. Water is back on.' };
  }
  if (a.on.gap) { const last = lastAte(); if (last) { const at = last + S.settings.gapH * 36e5, h = new Date(at).getHours();
    if (h >= 8 && h < 22) out.gap = { at, title: 'Time to eat', tag: 'alarm_clock', msg: `${S.settings.gapH} h since you last ate. Have something with protein.` }; } }
  if (a.on.water) { const dd = S.day[d0] || {}, w = dd.water || 0;
    if (w < S.settings.water) { let at = (dd.waterAt || atTime(d0, '08:00')) + 2 * 36e5; if (at < now + 6e4) at = Math.ceil((now + 6e4) / 18e5) * 18e5; const h = new Date(at).getHours();
      if (h >= 8 && h < 21) out.water = { at, title: 'Water', tag: 'droplet', msg: `Time for a glass. ${r1(w * (S.settings.glassMl || 250) / 1000)} of ${(S.settings.waterMl || S.settings.water * 250) / 1000} L so far.` }; } }
  if (a.on.eat) for (const d of [d0, addDays(d0, 1)]) for (const s of SLOTS.filter(x => DRINK_SLOTS.includes(x.id))) {
    if ((S.log[d] || []).some(e => e.slot === s.id) || skipOf(d, s.id)) continue;
    out[`eat-${d}-${s.id}`] = { at: atTime(d, s.time), title: 'Eating time', tag: 'fork_and_knife', msg: `${s.id} time. Protein first, small bites, slowly.` };
  }
  if (a.on.meal) for (const d of [d0, addDays(d0, 1)]) for (const s of SLOTS.filter(x => DRINK_SLOTS.includes(x.id))) {
    if ((S.log[d] || []).some(e => e.slot === s.id) || skipOf(d, s.id)) continue;
    out[`meal-${d}-${s.id}`] = { at: atTime(d, s.time) + 15 * 6e4, title: `Log your ${s.id.toLowerCase()}`, tag: 'pencil', msg: 'Tap to log it, or mark it skipped.' };
  }
  if (a.on.mood) for (const d of [d0, addDays(d0, 1), addDays(d0, 2)]) {
    // mood: only patterns learned from your own logs; cycle: a heads-up 2 days before the next start
    for (const f of (moodForecast(d) || []).filter(x => /past cycles/.test(x.why))) out[`mood-${d}-${f.k}`] = { at: atTime(d, '08:30'), title: f.k === 'stab' ? 'Mood forecast: storm' : 'Mood forecast: glow', tag: f.k === 'stab' ? 'knife' : 'sparkles', msg: f.msg };
    const ci = cycleInfo(d); if (ci && !ci.onPeriod && ci.toNext === 2) out[`cyc-${d}`] = { at: atTime(d, '09:00'), title: 'Cycle heads-up', tag: 'ribbon', msg: 'New cycle in about 2 days. Pack the essentials and plan cosy evenings.' };
  }
  if (alOn(a, 'goals')) for (const d of [d0, addDays(d0, 1), addDays(d0, 2)]) {
    const done = G().list.some(g => (g.log || []).some(x => x.d === d) || (g.todos || []).some(t => t.done === d)) || (d === d0 && S.goalsTouched === d0);
    if (!done) out[`goals-${d}`] = { at: atTime(d, '22:00'), title: 'Goals check-in', tag: 'dart', msg: 'Log today: minutes, questions, ticks. Small steps count.', click: location.origin + location.pathname };
  }
  if (alOn(a, 'laundry')) laundryAlerts(out);
  for (const k of Object.keys(out)) if (out[k].at < now + 15e3 || out[k].at > now + 2.9 * 864e5) delete out[k];
  return out;
}
let alertBusy = false;
async function syncAlerts() {
  const a = AL(); if (!a.topic || alertBusy || !navigator.onLine) return;
  alertBusy = true;
  try {
    const want = wantedAlerts(), base = `https://ntfy.sh/${a.topic}/`, now = Date.now() / 1000;
    for (const [seq, w] of Object.entries(want)) {
      const at = Math.round(w.at / 1000); if (a.sent[seq] === at) continue;
      const r = await fetch(base + seq, { method: 'POST', body: w.msg, headers: Object.assign({ Title: w.title, Tags: w.tag, Priority: '5', At: String(at) }, w.click ? { Click: w.click } : {}) }).catch(() => ({ ok: false }));
      if (r.ok) { a.sent[seq] = at; save(); }
    }
    for (const [seq, at] of Object.entries(a.sent)) {
      if (want[seq]) continue;
      if (at > now) { const r = await fetch(base + seq, { method: 'DELETE' }).catch(() => ({ ok: false, status: 0 })); if (!r.ok && r.status !== 404) continue; }
      delete a.sent[seq]; save();
    }
  } catch {} finally { alertBusy = false; }
}
let alertT; const alertSoon = () => { clearTimeout(alertT); alertT = setTimeout(syncAlerts, 2000); };
function alertsDialog() {
  const a = AL(); a.topic ||= 'organiser-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(36).padStart(2, '0')).join('').slice(0, 20);
  save();
  const body = dialog(`<h2>Phone alerts</h2>
    <p class="small">Alerts arrive through the free <b>ntfy</b> app, even when this app is closed.</p>
    <ol class="small" style="padding-left:18px;margin:6px 0">
      <li>In ntfy tap <b>＋</b>, paste this topic, keep server <b>ntfy.sh</b>, tap Subscribe:</li></ol>
    <div class="row"><input name="topic" class="grow" value="${esc(a.topic)}" readonly><button class="mini" id="alCopy">Copy</button></div>
    <ol class="small" start="2" style="padding-left:18px;margin:6px 0"><li>Tap <b>Send test</b> below. When it arrives, open the topic's settings in ntfy and allow pop-up notifications.</li></ol>
    <button class="mini" id="alTest">Send test</button>
    <h3>Alerts</h3>${ALERT_KINDS.map(([k, l]) => `<label class="row tick"><input type="checkbox" name="${k}" ${alOn(a, k) ? 'checked' : ''}> ${l}</label>`).join('')}
    <p class="muted small">Keep the topic private: anyone who knows it could read the alerts. The texts are kept general on purpose.</p>`, f => {
    for (const [k] of ALERT_KINDS) a.on[k] = f[k].checked;
    alertSoon(); toast('Alerts updated ✓');
  });
  $('#alCopy', body).onclick = e => { e.preventDefault(); navigator.clipboard && navigator.clipboard.writeText(a.topic).then(() => toast('Copied ✓'), () => body.topic.select()); };
  $('#alTest', body).onclick = async e => { e.preventDefault();
    try { const r = await fetch(`https://ntfy.sh/${a.topic}`, { method: 'POST', body: 'Alerts are working ✨', headers: { Title: 'Organiser', Tags: 'sparkles', Priority: '5' } }); toast(r.ok ? 'Sent. Check your phone.' : 'ntfy said no. Try again.'); }
    catch { toast('No connection'); } };
}

// ---------- settings ----------
function openSettings() {
  const s = S.settings;
  const look = s.theme || 'pixel', hol = S.holiday;
  const body = dialog(`<h2>Settings</h2>
    <section class="sset"><h3>Appearance</h3>
      <div class="seg">${LOOKS.map(([k, l]) => `<button class="${look === k ? 'on' : ''}" data-look="${k}">${l.split(':')[0]}</button>`).join('')}</div>
      <p class="muted small">Auto is light during the day and dark after sunset where you are.</p></section>
    <section class="sset"><h3>Your day</h3>
      <div class="fgrid"><div><label>Day starts</label><input name="dayStartH" type="number" min="4" max="14" value="${s.dayStartH ?? 9}"></div>
        <div><label>Chores from <span class="muted">(weekdays)</span></label><input name="choreH" type="number" min="5" max="23" value="${s.choreH ?? 20}"></div></div>
      <button class="srow" id="holSet"><span class="grow">Holiday</span><span class="muted">${hol ? `${fmtDay(hol.from)}${hol.to ? ' – ' + fmtDay(hol.to) : ''}` : 'Going away?'}</span><span class="chev">›</span></button></section>
    <section class="sset"><h3>Daily targets</h3>
      <div class="fgrid"><div><label>Calories</label><input name="kcal" inputmode="decimal" value="${s.kcal}"></div><div><label>Protein, g</label><input name="p" inputmode="decimal" value="${s.p}"></div>
        <div><label>Fibre, g</label><input name="fib" inputmode="decimal" value="${s.fib}"></div><div><label>Water, L</label><input name="waterL" inputmode="decimal" value="${(s.waterMl || s.water * 250) / 1000}"></div></div>
      <details class="sdet"><summary>More food settings</summary>
        <div class="fgrid"><div><label>Carbs, g <span class="muted">(0 = off)</span></label><input name="c" inputmode="decimal" value="${s.c}"></div><div><label>Fat, g <span class="muted">(0 = off)</span></label><input name="f" inputmode="decimal" value="${s.f}"></div>
          <div><label>Protein per meal, g</label><input name="minP" inputmode="numeric" value="${s.minP}"></div><div><label>Gap warning, h</label><input name="gapH" inputmode="numeric" value="${s.gapH}"></div>
          <div><label>One water tap, L</label><input name="glassL" inputmode="decimal" value="${(s.glassMl || 250) / 1000}"></div><div><label>Starting meal size, g</label><input name="portionStart" inputmode="numeric" value="${s.portionStart}"></div></div>
        <p class="muted small">Comfortable meal size now: ${portionLimit().g} g, learned from your Finished / Too full taps (last 3 weeks, PMS and period days skipped).</p>
        <ul class="list">${portionTaps().slice(0, 6).map(x => `<li><div class="grow small">${fmtDay(x.d)} · ${x.slot} · ${r0(x.g)} g</div><span class="muted small">${x.v === 'toofull' ? 'Too full' : 'Finished'}${x.skip ? ' · skipped' : ''}</span></li>`).join('') || '<li class="muted small">No taps yet.</li>'}</ul></details>
      <details class="sdet"><summary>Work out targets from a mode</summary>${modesBlock(s).replace('<h3>Mode</h3>', '')}</details></section>
    <section class="sset"><h3>Connections</h3>
      <button class="srow" id="alerts"><span class="grow">Phone alerts</span><span class="chev">›</span></button>
      <details class="sdet"><summary>Trainer's Sheet</summary>
        <label>Link (shared "anyone with the link"). You get a note when he changes it.</label><input name="sheetUrl" value="${esc(s.sheetUrl)}" placeholder="https://docs.google.com/spreadsheets/d/…">
        <button class="mini" id="split">Apply his macro split to my calories</button></details>
      <details class="sdet"><summary>Cooking for ${PN()}</summary>
        <label class="row tick"><input type="checkbox" name="partnerMeals" ${s.partnerMeals !== false ? 'checked' : ''}> Plan dinners for ${PN()} too</label>
        <div class="fgrid"><div><label>His dinner, kcal</label><input name="partnerDinner" inputmode="numeric" value="${s.partnerDinner}"></div><div><label>His lunch, kcal</label><input name="partnerLunch" inputmode="numeric" value="${s.partnerLunch}"></div></div></details></section>
    <section class="sset"><h3>Your data</h3>
      <p class="muted small">Everything lives on this phone only. Download a backup now and then.</p>
      <div class="row wrap gap"><button class="mini" id="exp">Download backup</button><label class="btn mini">Restore<input type="file" id="imp" accept=".json,application/json" hidden></label><button class="mini" id="paste">Paste data</button></div>
      <p class="muted xs">Food list updated ${esc(S.dataUpdated || '—')} · storage ${Math.round(storeSize() / 2.5e4)}% used${storeSize() > 2e6 ? ' (nearly full: remove some photos)' : ''}</p></section>`, b => {
    for (const k of ['kcal', 'p', 'c', 'f', 'fib', 'minP', 'gapH', 'portionStart', 'partnerDinner', 'partnerLunch']) s[k] = num(b[k].value) || s[k];
    if (s.partnerMeals !== false !== b.partnerMeals.checked) s.partnerMeals = b.partnerMeals.checked;
    saveModes(b, s); const dh = parseInt(b.dayStartH.value); if (dh >= 4 && dh <= 14) s.dayStartH = dh; const chh = parseInt(b.choreH.value); if (chh >= 5 && chh <= 23) s.choreH = chh;
    s.waterMl = Math.round(num(b.waterL.value) * 1000) || s.waterMl; s.glassMl = Math.round(num(b.glassL.value) * 1000) || s.glassMl || 250;
    s.water = Math.max(1, Math.ceil(s.waterMl / s.glassMl)); // taps (glasses) to reach the ml goal
    if (b.sheetUrl.value.trim() !== s.sheetUrl) { s.sheetUrl = b.sheetUrl.value.trim(); s.sheetSeen = ''; setTimeout(sheetWatch, 100); }
  });
  bindModes(body, s);
  $('#holSet', body).onclick = e => { e.preventDefault(); closeDlg(); setTimeout(holidayDialog, 50); };
  $$('[data-look]', body).forEach(x => x.onclick = e => { e.preventDefault(); s.theme = x.dataset.look; save(); applyTheme(); $$('[data-look]', body).forEach(y => y.classList.toggle('on', y === x)); render(); });
  $('#split', body).onclick = async e => { e.preventDefault(); s.kcal = num(body.kcal.value) || s.kcal; s.sheetUrl = body.sheetUrl.value.trim();
    try { const t = await checkSheet(); if (!t || !t.p) throw 0; applySplit(t); S.settings.sheetSeen = JSON.stringify(t); save(); closeDlg(); render(); toast(`P ${s.p} · C ${s.c} · F ${s.f} ✓`); } catch { toast('Couldn\'t read the Sheet. Is it shared by link?'); } };
  $('#alerts', body).onclick = e => { e.preventDefault(); alertsDialog(); };
  $('#exp', body).onclick = e => { e.preventDefault(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `organiser-backup-${today()}.json`; a.click(); };
  $('#paste', body).onclick = e => { e.preventDefault();
    const pb = dialog(`<h2>Paste data</h2><p class="muted small">Paste the text Claude or Gemini sent you (meal cards, pantry, goals, body data). Several blocks at once is fine.</p><textarea name="t" rows="8"></textarea>`, f => {
      try { const blocks = parsePasted(f.t.value);
        const cards = blocks.flatMap(d => Array.isArray(d) ? d : d.kind === 'organiser-cards' ? d.cards || [] : []);
        if (cards.length) { const r = importCards(cards); cardsToast(r); go('cards'); return; }
        const d = blocks[0];
        const pv = blocks.filter(x => x.kind === 'organiser-private');
        if (pv.length) { const n = pv.map(importPrivate).reduce((a, x) => a + x, 0); toast(`Names${n ? ` · ${n} prices` : ''} added ✓`); render(); return; }
        const pn = blocks.filter(x => x.kind === 'organiser-pantry');
        if (pn.length) { const r = pn.map(importPantry).reduce((a, x) => ({ n: a.n + x.n, nw: a.nw + x.nw, sh: a.sh + x.sh })); toast(`${r.n} in the pantry${r.nw ? ` · ${r.nw} new foods` : ''}${r.sh ? ` · ${r.sh} on the Shop list` : ''} ✓`); go('pantry'); return; }
        const tr = blocks.filter(x => x.kind === 'organiser-train');
        if (tr.length) { const r = tr.map(importTrain).reduce((a, x) => ({ ex: a.ex + x.ex, ses: a.ses + x.ses, wk: a.wk + x.wk })); toast(`${r.ex} exercises · ${r.ses} sessions${r.wk ? ` · ${r.wk} days planned` : ''} ✓`); go('train'); return; }
        if (d.kind === 'organiser-goals' && d.goals) { const n = mergeGoals(d.goals); toast(n ? `${n} goals added or updated ✓` : 'Those goals are already in'); go('goals'); return; }
        if (d.kind !== 'organiser-body' || !d.body) throw 0; mergeBody(d.body); toast('Body data imported ✓'); } catch { toast('That text didn\'t work. Copy the whole block.'); return false; }
    }, 'Import'); };
  $('#imp', body).onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (d.kind === 'organiser-body' && d.body) { mergeBody(d.body); save(); closeDlg(); render(); toast('Body data imported ✓'); return; } if (d.kind === 'organiser-goals' && d.goals) { mergeGoals(d.goals); save(); closeDlg(); go('goals'); toast('Goals imported ✓'); return; } if (!d.settings || !d.foods) throw 0; S = Object.assign(blank(), d); S.settings = Object.assign(blank().settings, S.settings); neutralNames(); save(); closeDlg(); render(); toast('Backup restored ✓'); } catch { toast('That isn\'t an Organiser backup'); } };
}

// ---------- start ----------
VIEWS.tasks = choresView; BIND.tasks = v => { bindChores(v); bindChoresPage(v); };
VIEWS.plan = dinnerView; BIND.plan = bindDinner; // meal planning rebuilt 2 Dec 2026 (dinner.js)
VIEWS.plants = plantsView; BIND.plants = bindPlants;
VIEWS.laundry = regularsView; BIND.laundry = bindRegulars;
plan27Slots(); partnerOffV1(); seedChores(); laundryV1(); seedRegs(); bagsV2(); wakeV2(); exercisesV2(); coreV3(); cardPartsV1(); trainWeekV2(); depositV1(); seedPlants(); cardsIntoPantry(); seedBeauty(); skinPlanV1(); oldRoutineOffV1(); if (S.train) { weekV3(); weekOptV1(); } bodyPlanV1(); oralV1(); productsV2(); beautyWeather(); pxTabs(); fixCardsV1(); prepSetupV1(); seedBody(); pantryGenericV1(); tidyV1(); plan27GoalsV1(); plan27VitsV1(); plan27V1();
// goals made before 'did nothing' existed start counting from today, so their past isn't held against them
if ((G().list || []).some(g => !g.created)) { G().list.forEach(g => { g.created ||= today(); }); save(); }
VIEWS.beauty = beautyView; BIND.beauty = bindBeauty;
// mature sleeve: 300-400 g is comfortable (22 Nov), so the old 250 g default moves to 400 once
if (!S.settings.portion400) { if (S.settings.portionStart === 250) S.settings.portionStart = 400; S.settings.portion400 = 1; }
if (!S.settings.waterMl) { S.settings.glassMl ||= 250; S.settings.waterMl = (S.settings.water || 12) * S.settings.glassMl; }
migratePlan(); migrateCards(); save();
if (!S.photosSqueezed && storeSize() > 1.6e6) squeezePhotos();
ensureWakeGoal();
render();
syncFoodData();
loadTrainSeed();
if (S.settings.sheetUrl) sheetWatch();
let lastDay = today();
// coming back to the app: pick up newer data, but not under an open dialog (same reason as the 'storage' listener:
// a card or food being edited would be saved to a copy that's thrown away). It reloads when the dialog closes.
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if ($('#dlg').open) { reloadLater = true; return; } reloadS(); if (today() !== lastDay) { if (UI.day === lastDay) UI.day = today(); lastDay = today(); } render(); affirmations(); });
setInterval(() => { if (today() !== lastDay) { if (UI.day === lastDay) UI.day = today(); lastDay = today(); } if (!document.hidden && UI.tab === 'today' && !$('#dlg').open) render(); else applyTheme(); }, 60e3);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
