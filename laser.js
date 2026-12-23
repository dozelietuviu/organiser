/* Organiser: face laser sessions, set up like the hair roots card.
   S.beauty.laser = { sessions: [dates], appt, start: 30 (days between sessions), lead: 7 (remind to book, days ahead) }
   - Log a session (today or an earlier date), book the next one.
   - Next one = last session + the usual gap (your real average once there are 2+ sessions, else monthly).
   - Today line: book by, 3 days before, tomorrow, today, and afterwards "did the laser happen?".
   - Retinol / azelaic: 5 days before, a reminder to check with the clinic when to stop them, with a pause button.
   Loaded before app.js (after beauty.js); only functions here. */
'use strict';

const LZ = () => { const b = BEA(); return b.laser ||= { sessions: [], appt: null, start: 30, lead: 7 }; };
function laserState() {
  const z = LZ(), s = z.sessions.slice().sort(), last = s[s.length - 1]; if (!last) return null;
  const gaps = s.slice(1).map((d, i) => daysBetween(s[i], d)).filter(n => n >= 14 && n <= 120);
  const gap = gaps.length ? Math.round(avg(gaps.slice(-4))) : z.start;
  const due = addDays(last, gap);
  return { last, n: s.length, since: daysBetween(last, today()), gap, learned: gaps.length > 0, due, bookBy: addDays(due, -z.lead), appt: z.appt && z.appt >= today() ? z.appt : null };
}
const laserPast = () => { const z = LZ(), a = z.appt; return !!a && a < today() && daysBetween(a, today()) <= 14 && !z.sessions.includes(a); };

function laserCard() {
  const z = LZ(), ls = laserState(), t = today(), ad = z.appt && z.appt >= t ? daysBetween(t, z.appt) : null;
  const actives = BEA().steps.some(s => s.active && s.when !== 'body' && s.active !== 'oil' && stepInPlan(s, t));
  return `<div class="card"><div class="row"><h2 class="grow">Face laser</h2><button class="mini ghost" id="zEdit">✎</button></div>
    ${ls ? `<p>Last session ${fmtDay(ls.last)} · ${ls.since} days ago <span class="muted small">· session ${ls.n}</span></p>
      <p class="muted small">Next around ${fmtDay(ls.due)} (every ~${ls.gap} days${ls.learned ? ', your real gap' : ', monthly'})${ls.appt ? ` · 📅 booked ${fmtDay(ls.appt)}` : ` · book by ${fmtDay(ls.bookBy)}`}</p>`
    : '<p class="muted small">Log your first session to start. It plans monthly and learns your real gap.</p>'}
    ${laserPast() ? `<div class="note sm">📅 Laser was booked for ${fmtDay(z.appt)}. Did it happen?<div class="chips"><button class="chip sm on" data-zappt="yes">Yes, that day</button><button class="chip sm" data-zappt="moved">Moved it</button><button class="chip sm" data-zappt="no">Didn't go</button></div></div>`
      : !ls && z.appt ? `<p class="muted small">📅 Booked ${fmtDay(z.appt)}</p>` : ''}
    ${ad != null && ad <= 5 && actives ? `<div class="note warn sm">Laser ${ad === 0 ? 'today' : ad === 1 ? 'tomorrow' : DOW(z.appt)}: check with the clinic when to stop retinol and azelaic acid (often several days before), and keep sunscreen on after. ${paused() ? '' : '<button class="mini" id="zPause">Pause actives until 2 days after</button>'}</div>` : ''}
    <div class="row wrap gap"><button class="mini primary" id="zDone">✨ Session today</button><button class="mini" id="zPastD">Earlier date</button><button class="mini" id="zBook">${z.appt && z.appt >= t ? 'Change booking' : '📅 Booked'}</button></div></div>`;
}
function bindLaser(v) {
  const z = LZ(), t = today(); if (!$('#zDone', v)) return;
  const had = d => { if (!z.sessions.includes(d)) z.sessions.push(d); z.appt = null; save(); render(); toast('Session logged ✓'); };
  $('#zDone', v).onclick = () => had(t);
  $('#zPastD', v).onclick = () => dialog(`<h2>Laser session on</h2><input type="date" name="d" value="${t}">`, f => { if (f.d.value) had(f.d.value); });
  $('#zBook', v).onclick = () => dialog(`<h2>Laser booked</h2><label>Date</label><input type="date" name="d" value="${(laserState() || {}).due || t}">`, f => { z.appt = f.d.value || null; });
  $$('[data-zappt]', v).forEach(x => x.onclick = () => { const k = x.dataset.zappt; if (k === 'yes') had(z.appt); else if (k === 'no') { z.appt = null; save(); render(); } else $('#zBook', v).click(); });
  const zp = $('#zPause', v); if (zp) zp.onclick = () => { BEA().pauseUntil = addDays(z.appt, 3); save(); render(); toast(`Actives paused until ${fmtDay(addDays(z.appt, 2))}`); };
  $('#zEdit', v).onclick = () => { const body = dialog(`<h2>Face laser</h2><label>Usual gap, days</label><input name="g" inputmode="numeric" value="${z.start}"><label>Remind me to book, days ahead</label><input name="lead" inputmode="numeric" value="${z.lead}">
    <h3>Sessions</h3><ul class="list">${z.sessions.slice().sort().reverse().map(d => `<li><div class="grow">${fmtDay(d)}</div><button class="mini del" data-zdel="${d}">✕</button></li>`).join('') || '<li class="muted small">None yet</li>'}</ul>`, f => {
    z.start = Math.max(14, Math.round(num(f.g.value)) || 30); z.lead = Math.max(0, Math.round(num(f.lead.value))); });
    $$('[data-zdel]', body).forEach(x => x.onclick = e => { e.preventDefault(); z.sessions = z.sessions.filter(d => d !== x.dataset.zdel); x.closest('li').remove(); save(); }); };
}
// Today: one bit for the beauty line
function laserToday() {
  const z = LZ(), ls = laserState(), t = today(), ad = z.appt && z.appt >= t ? daysBetween(t, z.appt) : null;
  if (ad === 0) return '<b>✨ laser today</b>'; if (ad === 1) return '<b>✨ laser tomorrow</b>'; if (ad != null && ad <= 3) return `✨ laser ${DOW(z.appt)}`;
  if (laserPast()) return 'did the laser happen?';
  if (ls && !ls.appt && t >= ls.bookBy) return '<b>book the laser</b>';
  return '';
}
