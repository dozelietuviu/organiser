/* Organiser: the look and the status screen.
   Look: light or dark, or Auto (switches at sunrise / sunset where you are, worked out on the phone,
   no internet needed). It only sets data-look="day|night" on <html>; all colours are in style.css.
   Status screen: the cat at the top of Today with the bars energy, thirsty, fed, happy, health, home.
   Loaded before app.js; only functions here. */
'use strict';

const LOOKS = [['pixel', 'Auto: light by day, dark after sunset'], ['pixel-day', 'Light'], ['pixel-night', 'Dark']];
// sunrise / sunset (NOAA simplified), Vilnius. Returns local Date objects for the given day.
// where you are, roughly, from the phone's time zone (no location permission needed); Vilnius if unknown
const TZ_PLACES = { 'Europe/Vilnius': [54.69, 25.28], 'Europe/Riga': [56.95, 24.11], 'Europe/Tallinn': [59.44, 24.75], 'Europe/Warsaw': [52.23, 21.01], 'Europe/Zurich': [47.37, 8.54],
  'Europe/Paris': [48.86, 2.35], 'Europe/Berlin': [52.52, 13.4], 'Europe/London': [51.5, -0.13], 'Europe/Amsterdam': [52.37, 4.9], 'Europe/Vienna': [48.21, 16.37], 'Europe/Rome': [41.9, 12.5],
  'Europe/Madrid': [40.42, -3.7], 'Europe/Lisbon': [38.72, -9.14], 'Europe/Stockholm': [59.33, 18.07], 'Europe/Helsinki': [60.17, 24.94], 'Europe/Athens': [37.98, 23.73],
  'Asia/Seoul': [37.57, 126.98], 'Asia/Tokyo': [35.68, 139.69], 'Asia/Bangkok': [13.76, 100.5], 'Australia/Sydney': [-33.87, 151.21], 'Australia/Melbourne': [-37.81, 144.96] };
function here() {
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  if (TZ_PLACES[tz]) return TZ_PLACES[tz];
  const off = -new Date().getTimezoneOffset() / 60; return off === 2 ? TZ_PLACES['Europe/Vilnius'] : [48, off * 15]; // unknown zone: longitude from the offset
}
function sunTimes(day = new Date(), lat = here()[0], lon = here()[1]) {
  const rad = Math.PI / 180, start = new Date(day.getFullYear(), 0, 0), n = Math.floor((day - start) / 864e5);
  const g = 2 * Math.PI / 365 * (n - 1);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.min(1, Math.max(-1, Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)))) / rad;
  const utcMin = m => { const d = new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())); d.setUTCMinutes(Math.round(m)); return d; };
  return { rise: utcMin(720 - 4 * (lon + ha) - eq), set: utcMin(720 - 4 * (lon - ha) - eq) };
}
const isNight = (now = new Date()) => { const s = sunTimes(now); return now < s.rise || now >= s.set; };
setInterval(() => { if (!document.hidden) applyTheme(); }, 60000); // Auto switches at sunset while the app is open
document.addEventListener('visibilitychange', () => { if (!document.hidden && typeof applyTheme === 'function') applyTheme(); });
function applyTheme() {
  const t = (S.settings || {}).theme, look = t === 'pixel-night' || (t !== 'pixel-day' && isNight()) ? 'night' : 'day';
  document.documentElement.dataset.look = look;
  try { localStorage.setItem('organiser-look', look); } catch {} // index.html reads this first, so the app never flashes the wrong look
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = look === 'night' ? '#1a1816' : '#f1eee7';
}

// ---- the black cat: its mood comes from how well you looked after yourself today (drawing: catpet.js) ----
const tipsyDrinks = (d = today()) => (((S.body || {}).alcohol || {})[d]) || 0;
// no drinks around meals
function drinkPause(d = today()) {
  if (d !== calToday() || typeof SLOTS === 'undefined') return false;
  const now = Date.now(), log = S.log[d] || [];
  if (log.some(e => e.at && now - e.at < 30 * 6e4 && now >= e.at)) return true; // 30 min after eating
  return SLOTS.filter(x => ['Breakfast', 'Lunch', 'Snack', 'Dinner'].includes(x.id)).some(sl => { if (log.some(e => e.slot === sl.id)) return false;
    const [h, m] = sl.time.split(':').map(Number), t = new Date(); t.setHours(h, m, 0, 0); return now >= t - 30 * 6e4 && now < +t; });
}
// winter: snow falls outside Dec-Feb
const SNOW_MONTHS = [11, 0, 1];
const PET_SAY = {
  holiday: ['out of office ✿', 'sun. snacks. naps.', 'no chores today ✿', 'postcard sent.', 'holiday mode.'],
  happy: ['you looked after us today ♥', 'thriving. look at us.', 'best owner ever', 'we are SO back'],
  ok: ['doing alright', 'mrrp?', 'steady', 'more water and we\'re golden'],
  hungry: ['feed meeee', 'my bowl is EMPTY', 'is that a protein shake? for me?'],
  thirsty: ['water. now. please.', 'i am a raisin', 'hydrate or diedrate'],
  sad: ['it\'s ok. tomorrow.', 'sending a tiny hug', 'here for you'],
  vits: ['X.x … vitamins?', 'missing my pills', 'one tiny vitamin. for me.', 'vitamins. please. i\'m begging.'],
  sick: ['i feel… pixelated.', 'call the pet vet', 'need water, food, sleep. anything.', 'cough. cough. dramatic cough.'],
  sleepy: ['zzz…', 'lights out?'],
  proud: ['trained today. strong.', 'look at these muscles (^-^)', 'warrior mode ✓', 'we moved. we\'re proud.'],
  dead: ['💀 you let me die. i respawn tomorrow.', 'R.I.P. me. eat, drink, sleep, then revive me.', 'ghost mode. this is on you.', 'i\'m haunting you until you drink water'],
  asleep: ['zzz…', 'shh. sleeping.', 'see you in the morning'],
  tipsy: ['hic! ♥', 'the room is spinning (@_@)', 'i love you. i love EVERYONE.', 'water, then bed?', 'one more? no. water.'],
  glow: ['main character energy ✨', 'glowing. obviously.', 'siren mode on', 'we look GOOD today'],
  angry: ['storm warning ⚡', 'do not perturb', 'snacks. distance. now.', 'everyone is annoying today'],
  goal: ['your goals are crying. so am i.', 'recommit or i stay dramatic', 'deadline is coming. i can smell it.'],
};
// ---- status screen (top of Today) ----
function statusBars(d = today()) {
  const s = S.settings, dd = S.day[d] || {}, tot = sumM(mealsOn(d)), h = new Date().getHours();
  const sleep = typeof sleepHours === 'function' ? sleepHours(addDays(d, -1)) : null;
  const sym = (B().sym || {})[d] || {}, mood = moodOf(sym), fc = (moodForecast(d) || [])[0];
  const happy = { glow: 1, vibes: .85, muggle: .6, low: .3, stab: .15 }[mood] ?? (fc ? (fc.k === 'glow' ? .9 : .3) : .6);
  const vs = (B().vitSlots || []).flatMap(x => (x.items || []).filter(it => vitDue(it, d) && !it.opt)), vt = (B().vit || {})[d] || {}, vd = vs.filter(it => vt[it.id] === true).length;
  const habOk = Object.keys(HAB_DEF).filter(k => !habCfg(k).paused);
  const habGood = habOk.filter(k => k === 'smoke' ? !((B().smoked || {})[d]) : !(habCfg(k).limit != null && habCount(k, d) > habCfg(k).limit)).length;
  const health = vs.length ? (Math.min(1, vd / vs.length) + (habOk.length ? habGood / habOk.length : 1)) / 2 : habOk.length ? habGood / habOk.length : 1;
  // chores due today only count against the pet from 22:00 (they're done around 20:00); older ones count straight away
  const dn = typeof dueNow === 'function' ? dueNow() : [], late = h >= 22 || h < 6, over = dn.filter(c => c.due < today()).length, due = late ? dn.length : over, later = dn.length - due, hol = onHoliday(d), ate = (S.log[d] || []).filter(e => e.hol).length;
  return [
    ['energy', 'Energy', sleep == null ? null : Math.min(1, sleep / 8), 'body', sleep == null ? 'tap Good night / I\'m up' : `${fmtH(sleep)} sleep`],
    ['thirsty', 'Thirsty', Math.min(1, (dd.water || 0) / (s.water || 8)), 'today', `${dd.water || 0}/${s.water} glasses`],
    hol ? ['hungry', 'Fed', Math.min(1, ate / 3), 'log', `ate ${ate}× today (holiday)`] : ['hungry', 'Fed', Math.min(1, tot.p / (s.p || 1)), 'log', `protein ${r0(tot.p)}/${s.p} g · ${r0(tot.kcal)} kcal`],
    ['happy', 'Happy', happy, 'body', mood ? MOODS.find(m => m[0] === mood)?.[1] || mood : fc ? (fc.k === 'glow' ? 'glow forecast' : 'storm forecast') : 'no mood logged'],
    ['health', 'Health', health, 'body', `${vd}/${vs.length || 0} vitamins · ${habGood}/${habOk.length} habits`],
    ['home', 'Home', hol ? 1 : Math.max(0, 1 - due / 6), 'tasks', hol ? 'resting while you\'re away' : [due && `${due} chore${due > 1 ? 's' : ''} overdue`, later && `${later} to do by 10 PM`].filter(Boolean).join(' · ') || 'all done'],
  ];
}
// how well today went: average of the bars that have data, minus goals in trouble
// how well today went: average of the bars that have data, minus goals in trouble.
// Range: asleep, sleepy, happy, glow, ok, hungry, thirsty, stormy, sad, sick, dead.
function petMood(bars) {
  const v = k => (bars.find(b => b[0] === k) || [])[2], h = new Date().getHours(), d = today();
  const vals = bars.map(b => b[2]).filter(x => x != null), score = (vals.length ? vals.reduce((a, x) => a + x, 0) / vals.length : .6) - Math.min(.2, goalsInTrouble() * .08);
  const catUnfed = dayStarted() && !onHoliday() && h >= 7 && (typeof catHungry === 'function' ? catHungry(d) : !((S.day[d] || {}).catFed)) ? 1 : 0; // a started cat meal (07:00 / 20:00) counts like a poop until she's fed
  const poops = Math.min(3, (v('home') != null && v('home') < .5 ? (v('home') < .2 ? 2 : 1) : 0) + (typeof scoopsMissed === 'function' ? scoopsMissed(d) : 0) + catUnfed + (typeof laOverflow === 'function' && !onHoliday() ? laOverflow() : 0) + (typeof binsOverflow === 'function' && !onHoliday() ? binsOverflow() : 0)), pick = k => PET_SAY[k][(new Date().getDate() + h) % PET_SAY[k].length];
  const leaf = !(dayStarted() && h >= 11 && v('thirsty') != null && v('thirsty') < .4);
  const sym = ((S.body || {}).sym || {})[d] || {}, mood = typeof moodOf === 'function' ? moodOf(sym) : '', fc = S.body ? (moodForecast(d) || []).map(m => m.k) : [];
  const bar = k => bars.find(b => b[0] === k) || [], low = bars.filter(b => b[2] != null && b[2] < .6).sort((a, b) => a[2] - b[2]);
  const help = m => { const l = low.filter(b => b[0] !== ({ thirsty: 'thirsty', hungry: 'hungry', sad: 'happy', sleepy: 'energy' })[m]); return l.length ? ' What helps most: ' + l.slice(0, 2).map(b => `${b[1].toLowerCase()} (${b[4]})`).join(', then ') + '.' : ''; };
  const poo = poops ? ' The poops: ' + [catUnfed && 'the cat is waiting for her food', typeof scoopsMissed === 'function' && scoopsMissed(d) && 'the litter needs scooping', v('home') != null && v('home') < .5 && 'chores are piling up', typeof laOverflow === 'function' && laOverflow() && 'the laundry basket is overflowing', typeof binsOverflow === 'function' && binsOverflow() && 'a bin is overflowing'].filter(Boolean).join(', ') + '.' : '';
  const r = (m, say, why = '') => [m, say || pick(m), poops, leaf, why + (['happy', 'glow', 'proud', 'asleep', 'holiday'].includes(m) ? '' : help(m)) + poo];
  if (onHoliday()) return [dayStarted() ? 'holiday' : 'asleep', dayStarted() ? pick('holiday') : pick('asleep'), 0, true, 'You\'re on holiday, so I am too. No chores, no guilt.'];
  if (!dayStarted()) return r('asleep', 0, 'I\'m asleep until you tap I\'m up.');                                  // after Good night, until I'm up
  if ((h >= 18 && score < .3) || (h >= 21 && score < .38)) return r('dead', 0, `I died because today went badly overall (${Math.round(score * 10)}/10 across the bars) and it's evening. I come back tomorrow.`);
  if (tipsyDrinks(d) > 2) return r('tipsy', 0, `I'm tipsy: ${tipsyDrinks(d)} glasses of wine today. A big glass of water before bed?`);
  if (vitsMissed()) return r('vits', 0, 'I\'m X.x because a vitamin slot is more than an hour late. Tick them in Body.');                                     // X.x with floating + : vitamins not taken
  if (h >= 13 && score < .42) return r('sick', 0, `I'm sick because most of the bars are low (${Math.round(score * 10)}/10 on average).`);
  if (goalsInTrouble() && h >= 10) return r('sad', pick('goal'), `I'm sad because ${goalsInTrouble()} goal${goalsInTrouble() > 1 ? 's are' : ' is'} falling behind. Log it in Goals.`);
  if (h >= 22 || h < 6 || (v('energy') != null && v('energy') < .7 && h < 10)) return r('sleepy', 0, h >= 22 || h < 6 ? 'I\'m sleepy because it\'s late. Bedtime?' : `I'm sleepy because we only got ${bar('energy')[4]}.`);
  if (!leaf) return r('thirsty', 0, `I'm thirsty: only ${bar('thirsty')[4]} so far.`);
  if (v('hungry') != null && v('hungry') < .25 && h >= 13) return r('hungry', 0, `I'm hungry: ${bar('hungry')[4]}. Protein, please.`);
  if (mood === 'stab' || (!mood && fc.includes('stab'))) return r('angry', 0, mood === 'stab' ? 'I\'m stormy because you logged a stormy mood today. Be gentle with us.' : 'I\'m stormy because your cycle forecast says storm days. Snacks, space, early night.');
  if (mood === 'low' || (v('happy') != null && v('happy') <= .3)) return r('sad', 0, mood === 'low' ? 'I\'m sad because you logged a low mood today. I\'m sending you a hug.' : `I'm feeling down because of the ${bar('happy')[4] || 'mood'}. Log how you really feel in Body.`);
  if (mood === 'glow' || (!mood && fc.includes('glow'))) return r('glow', 0, mood === 'glow' ? 'I\'m glowing because you logged a glow mood ✨' : 'I\'m glowing because your cycle forecast says glow days ✨');
  if (((S.train || {}).logs || []).some(l => l.date === d)) return r('proud', 0, 'I\'m proud because you trained today 💪'); // trained today: stars + (^-^)
  if (score >= .75) return r('happy', 0, `I'm happy because you're looking after us (${Math.round(score * 10)}/10 across the bars).`);
  return r('ok', 0, `I'm ok. Not bad, not great (${Math.round(score * 10)}/10).`);
}
// vitamins: a slot counts as missed an hour after its time if something due in it isn't ticked
function vitsMissed(d = today()) {
  if (!S.body || onHoliday() || d !== calToday()) return false;
  const vt = (B().vit || {})[d] || {}, now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  return (B().vitSlots || []).some(sl => { const its = (sl.items || []).filter(it => vitDue(it, d) && !it.opt); if (!its.length || !/^\d\d:\d\d$/.test(sl.time || '')) return false;
    const [hh, mm] = sl.time.split(':').map(Number); return mins >= hh * 60 + mm + 60 && its.some(it => !vt[it.id]); });
}
function pixelStatus(d) {
  if (d !== today()) return '';
  const bars = statusBars(d), [mood, say, poops, leaf] = petMood(bars), seg = v => Array.from({ length: 10 }, (_, i) => `<i class="${v != null && i < Math.round(v * 10) ? 'on' : ''}"></i>`).join('');
  return `<div class="card pxstatus wide mood-${mood}"><div class="catlcd"><svg class="catstage" id="catStage" viewBox="0 0 64 24" shape-rendering="crispEdges" aria-label="Your cat: ${esc(mood)}"></svg></div>
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><pattern id="lcdgrid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0V1H0" fill="none" stroke="#000" stroke-opacity=".10" stroke-width=".08"/></pattern></defs></svg>
    <button class="pxsay nopx" id="pxSay">${esc(say)}</button>
    <div class="pxbars">${bars.map(([k, l, v, go_, note]) => `<button class="pxbar ${v != null && v < .34 ? 'lowb' : ''}" data-pxgo="${go_}" title="${esc(note)}"><b>${l}</b><span class="seg">${seg(v)}</span></button>`).join('')}</div>
    <div class="pxwhy" id="pxWhy" hidden></div><p class="muted small pxnote" id="pxNote" hidden></p></div>`;
}
// the black cat on the wide screen: app moods -> cat moods, bars -> the room (bowls, mess, night, snow)
let CAT = null;
function catCtx(bars, mood, poops) {
  const v = k => (bars.find(b => b[0] === k) || [])[2], h = new Date().getHours(), d = today();
  const home = Math.min(v('home') ?? 1, [1, .55, .35, .15][Math.min(3, poops || 0)]);
  const fed = v('hungry'), health = v('health');
  const skeleton = !['dead', 'asleep', 'holiday', 'sleepy'].includes(mood) && ((health != null && health < .25) || (fed != null && fed < .15 && h >= 17));
  return { fed: fed ?? 1, thirsty: v('thirsty') ?? 1, home, skeleton, night: mood === 'asleep' || h >= 21 || h < 6,
    weather: SNOW_MONTHS.includes(new Date().getMonth()) ? 'snow' : null, nodrink: mood !== 'asleep' && mood !== 'dead' && drinkPause(d) };
}
function catStart(svg, bars) {
  if (CAT) CAT.stop();
  const [mood, , poops] = petMood(bars), m = { angry: 'stormy' }[mood] || mood;
  CAT = createCatPet(svg, { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
  CAT.setMood(m, catCtx(bars, mood, poops)); CAT.start();
}
function bindPixelStatus(v) {
  const bars = statusBars(), note = $('#pxNote', v), why = $('#pxWhy', v), sb = $('#pxSay', v);
  const showWhy = () => { if (!why) return; if (!why.hidden) { why.hidden = true; return; } why.textContent = petMood(bars)[4] || ''; why.hidden = false; };
  const stage = $('#catStage', v); if (sb) sb.onclick = showWhy; if (stage) { stage.onclick = showWhy; catStart(stage, bars); }
  $$('[data-pxgo]', v).forEach((b, i) => b.onclick = () => {
    if (note && note.dataset.k !== String(i)) { note.dataset.k = i; note.hidden = false; note.textContent = `${bars[i][1]}: ${bars[i][4]} · tap again to open`; return; }
    const g = b.dataset.pxgo; if (g === 'today') { const w = $('.drops', v); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'center' }); } else go(g);
  });
}
