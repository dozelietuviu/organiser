/* Organiser: the short Today. What needs you now keeps its own card; the rest is one line each in a single
   card ("lines") that opens on tap. A line you leave open stays open, on this phone, until you close it.
   Loaded before app.js; only functions here. */
'use strict';

const OPEN_KEY = 'organiser-open';
const openLines = () => { try { return JSON.parse(localStorage.getItem(OPEN_KEY)) || []; } catch { return []; } };
function setLine(k, on) { const l = openLines().filter(x => x !== k); if (on) l.push(k); try { localStorage.setItem(OPEN_KEY, JSON.stringify(l)); } catch {} }
// one line: name on the left, where it stands on the right (red only when it needs you)
const lineRow = (k, name, state, warn, body) => `<details class="line" data-line="${k}" ${openLines().includes(k) ? 'open' : ''}><summary><span>${name}</span><span class="state ${warn ? 'warnc' : ''}">${state}</span></summary><div class="line-body">${body}</div></details>`;
const lineLink = (attr, name, state) => `<button class="line-link" ${attr}><span>${name}</span><span class="state">${state}</span></button>`;

function habitsLine(d) {
  const b = B(), on = Object.keys(HAB_DEF).filter(k => !habCfg(k).paused), bits = [];
  let warn = false;
  for (const k of on) {
    const c = habCfg(k);
    if (k === 'smoke') { const n = (b.smoked || {})[d] || 0; if (n) { bits.push(`${n} smoked`); warn = true; } else if (b.smoke) bits.push(`smoke-free ${daysBetween(b.smoke.since, today())} d`); continue; }
    const n = (b[k] || {})[d] || 0; if (c.limit && habCount(k, d) > c.limit) warn = true;
    if (n) bits.push(`${esc(c.name.toLowerCase())} ${n}`);
  }
  return lineRow('habits', 'Habits', bits.join(' · ') || 'nothing logged', warn, habitRows(d));
}
function goalsLine(d) {
  const L = G().list.filter(g => !g.done && !g.arch && !g.later), g = L.find(x => x.track === 'weight') || L[0]; if (!g || d !== today()) return '';
  const now = goalNow(g), to = goalTarget(g), u = g.unit && g.unit !== '%' ? ' ' + g.unit : g.track === 'weight' ? ' kg' : g.unit || '', bad = goalsInTrouble();
  return `<button class="line-link" id="goGoals"><span>Goals</span><span class="state ${bad ? 'warnc' : ''}">${bad ? `${bad} falling behind` : now == null ? esc(g.title || g.name || '') : `${g.track === 'weight' ? '' : esc(g.title || g.name || '') + ' · '}${now} → ${to}${esc(u)}`}</span></button>`;
}
function regularsLine(d) {
  if (d !== today() || onHoliday(d) || !dayStarted()) return '';
  const lau = laundryWarn(), due = binsDue(), n = sinkPile();
  const bits = [n >= 5 ? 'sink is full' : n ? 'some dishes' : 'sink is empty', due.length && `${due.length} bin${due.length > 1 ? 's' : ''}`, lau && 'check laundry'].filter(Boolean);
  return lineRow('regulars', 'Regulars', bits.join(' · '), n >= 5 || due.length || lau, `${dishesRow()}${due.length ? `<div class="bins">${due.map(binTile).join('')}</div>` : ''}
    ${lau ? `<button class="lawarn" data-go="laundry">Check laundry <span class="muted xs">${esc(lau)}</span></button>` : ''}`);
}
// bags: a line while there is something to pack, a red card at the top from 22:30 (bagsToday)
function bagsLine(d) {
  if (d !== today() || (onHoliday(d) && onHoliday(bagDay())) || bagsLate()) return '';
  const h = new Date().getHours() + new Date().getMinutes() / 60, bd = bagDay(), left = ['work', 'gym'].filter(k => bagOn(k, bd)).reduce((n, k) => n + bagLeft(k, bd), 0), wash = gymCheckDue();
  if (!(left && (h >= 19 || h < 9.5)) && !wash) return '';
  return lineRow('bags', 'Bags', [left && `${left} to pack`, wash && 'gym bag wash due'].filter(Boolean).join(' · '), wash, bagsCard(true));
}
const todayLines = d => { const rows = [goalsLine(d), trainLine(d), habitsLine(d), beautyLine(d), regularsLine(d), bagsLine(d)].filter(Boolean); return rows.length ? `<div class="card lines">${rows.join('')}</div>` : ''; };
function bindLines(v) { const g = $('#goGoals', v); if (g) g.onclick = () => go('goals'); $$('[data-line]', v).forEach(x => x.addEventListener('toggle', () => setLine(x.dataset.line, x.open))); }

// food in one card: what's left today, the next meal, and "Ate something"
function foodToday(d, tot) {
  const nm = d === today() ? nextMeal() : null, c = nm && nm.card;
  return `<div class="card nextmeal">${barsLine(tot)}
    ${nm ? `<div class="nextrow"><div class="muted small">Next${c ? ` · ${nm.slot}` : ''} · ${SLOTS.find(s => s.id === nm.slot).time}</div><div class="h">${c ? esc(c.name) : nm.slot}</div>
      ${c ? `<div class="muted small">${r0(cardTotals(c).kcal)} kcal · P ${r0(cardTotals(c).p)} g · ${r0(cardGrams(c))} g</div>` : ''}</div>` : ''}
    ${d === today() ? `<div class="row wrap gap">${nm ? (c ? `<button class="primary mini" data-lognext="${nm.slot}">Log it</button>` : '<button class="primary mini" data-gofood>Add</button>') : ''}<button class="mini" id="ateSmth">Ate something</button>${nm ? `<span class="grow"></span><button class="mini ghost" data-skip="${nm.slot}">Skipped</button>` : ''}</div>` : ''}</div>`;
}
