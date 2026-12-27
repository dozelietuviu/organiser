/* Organiser: plants (Household › Plants). Each plant is a little pixel picture on a shelf, sorted by light
   (window -> low). Checks use the soil meter: Wet / Normal / Dry. Dry asks "Watered?", and yes logs a watering.
   Due checks show in the chore list. Until a plant has 3 waterings it's checked every 3 days; after that it comes
   up on its own average days between waterings. Loaded before app.js; only data + functions here. Data: S.plants. */
'use strict';
const PLANT_COL = { e: '#4d6350', m: '#68805f', f: '#9fb085', t: '#b98563', q: '#8f6248', c: '#e6dccb', j: '#bfb3a0', h: '#4a433b', x: '#322d28', u: '#7d9580', i: '#5a7263', r: '#a8604f', w: '#fbfaf6', s: '#b8bcae', n: '#86674b', p: '#cfa399', y: '#d1a95f' };
const POTS = {
  t: ['...qqqqqqqqqq...', '...tttttttttt...', '....tttttttt....', '....tttttttt....', '.....tttttt.....'],
  c: ['...jjjjjjjjjj...', '...cccccccccc...', '....cccccccc....', '....cccccccc....', '.....cccccc.....'],
  h: ['...xxxxxxxxxx...', '...hhhhhhhhhh...', '....hhhhhhhh....', '....hhhhhhhh....', '.....hhhhhh.....'],
  u: ['...iiiiiiiiii...', '...uuuuuuuuuu...', '....uuuuuuuu....', '....uuuuuuuu....', '.....uuuuuu.....'],
  w: ['...jjjjjjjjjj...', '...wwwwwwwwww...', '....wwwwwwww....', '....wwwwwwww....', '.....wwwwww.....'],
};
// foliage: 11 rows above the pot (16 wide). 'hang' = a hanging pot, drawn whole (16 rows).
const PLANT_ART = {
  hibiscus: ['t', ['....mmmmmmm.....', '..mmemmrmmemm...', '.mmrmmememmrmm..', '.memmmmrmmmmemm.', '.mmmrmmemmrmmm..', '..mmemmmmmmem...', '....mmmnmmm.....', '.......n........', '.......n.n......', '......nn........', '.......n........']],
  hanging: ['hang', ['.......s........', '.....s...s......', '...s.......s....', '..jjjjjjjjjjj...', '..ccccccccccc...', '..mmccccccccm...', '.mem.ccccc.mem..', '.me...mm...me...', '..m..meem...m...', '.mem.m..m.mem...', '.me...me..m.e...', '..m...m...mem...', '.mem.mem...m....', '..e...m...mem...', '.......m...e....', '......mem.......']],
  spider: ['w', ['................', '................', '................', '......f..f......', '..f..fw..wf..f..', '.fw..fw..wf..wf.', 'fw..fw.ff.wf..wf', 'f..fw.fwwf.wf..f', '..fw.fwfwfw.wf..', '.fw.fwffffw.wf..', '....ffffffff....']],
  monstera: ['t', ['....mm....ee....', '...mmmm..eeee...', '..mm.mmm.e.eee..', '.mmmm.mm.eee.ee.', '.mm.mmm..ee.eee.', '..mmm.m.eeee.e..', '...mm.n.n.ee....', '....m..nn..e....', '..ee...n.n..mm..', '.eeee..nn..mmmm.', '..ee...nn...mm..']],
  babymonstera: ['c', ['................', '................', '................', '................', '......mm........', '.....mmmm..ee...', '.....m.mm.eeee..', '......mm..e.ee..', '...ee..n.n..e...', '..eeee..nn......', '...ee...n.......']],
  lily: ['c', ['.......w........', '......www...w...', '..w...www..www..', '.www..ew...www..', '.www.eee.e..we..', '..we.eeeeee.e...', '..eeeee.eeeee...', '.eeee.eee.eeee..', 'eee..eeeee..eee.', '.e..eeeeeee..e..', '....eeeeeeee....']],
  babylily: ['t', ['................', '................', '................', '................', '.......w........', '......www.......', '..w...ew..w.....', '.wwe.eee.ewe....', '..eeeee.eeee....', '.eee.eeeee.ee...', '....eeeeeee.....']],
  dracaena: ['h', ['..r.e.r....r.e.r', '...eee......eee.', '..reeer....reeer', '.e..e..e..e..e..', '....n.......n...', '....n......n....', '.....n.....n....', '.....n....n.....', '......n...n.....', '......n..n......', '.......nn.......']],
  evergreen: ['c', ['................', '................', '......ms........', '..sm..mss..sm...', '.mssm.mssm.mssm.', '.msssmmsssmmsssm', '..mssmsmsssmssm.', '...mmsmmmsmmsm..', '..sm.mmsmmm.ms..', '.mssm.msssm.mss.', '..mm..mmmmm..mm.']],
  succulent: ['t', ['................', '................', '................', '................', '................', '.......p........', '......fmf.......', '...p.fmfmf.p....', '....fmfmfmf.....', '..pfmfmmmfmfp...', '...fmfmfmfmf....']],
  basil: ['t', ['................', '................', '................', '......ff........', '....ffmff.ff....', '...fmffmffmff...', '..ffmfffmfffmf..', '..fmffmffmffmf..', '...ffmffmfffm...', '....fffnnfff....', '.....ff..ff.....']],
  rosemary: ['t', ['................', '......e.....e...', '..e...se...es...', '..se..es..e.s...', '...es.se..se.e..', '..e.s.es.es.se..', '..se.sese.se.s..', '...es.ses.es.e..', '....esesesese...', '.....eseesee....', '......n..n......']],
  generic: ['t', ['................', '................', '................', '.......m........', '.....m.mm.m.....', '....mmemmemm....', '...mem.mm.mem...', '....mm.mm.mm....', '.....mmemmm.....', '......mmmm......', '.......nn.......']],
};
const PLANT_ART_NAMES = { hibiscus: 'Hibiscus tree', hanging: 'Hanging vine', spider: 'Spider plant', monstera: 'Big monstera', babymonstera: 'Baby monstera', lily: 'Peace lily', babylily: 'Small peace lily', dracaena: 'Dracaena', evergreen: 'Chinese evergreen', succulent: 'Succulent', basil: 'Basil', rosemary: 'Rosemary', generic: 'Leafy plant' };
const LIGHTS = [['☀️', 'Window', 'full sun'], ['🌤', 'Bright', 'near the window'], ['⛅', 'Medium', 'middle of the room'], ['☁️', 'Low', 'far from light']];
const PLANT_SEED = [['Hibiscus tree', 'hibiscus', 2], ['Hanging monstera', 'hanging', 2], ['Spider plant', 'spider', 2], ['Big monstera', 'monstera', 2], ['Baby monstera', 'babymonstera', 1], ['Peace lily', 'lily', 1],
  ['Peace lily baby', 'babylily', 1], ['Dracaena', 'dracaena', 1], ['Chinese evergreen', 'evergreen', 2], ['Succulent', 'succulent', 0], ['Basil', 'basil', 0], ['Rosemary', 'rosemary', 0]];
const PL = () => (S.plants ||= { list: [] });
const plantById = id => PL().list.find(p => p.id === id);
const pxCachePl = {};
function plantSvg(key, cls = 'pxplant') {
  const k = cls + key; if (pxCachePl[k]) return pxCachePl[k];
  const [pot, fol] = PLANT_ART[key] || PLANT_ART.generic, rows = (pot === 'hang' ? fol : [...fol, ...POTS[pot]]).map(r => (r + '.'.repeat(16)).slice(0, 16)), paths = {};
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') (paths[c] ||= []).push(`M${x} ${y}h1v1h-1z`); }));
  return (pxCachePl[k] = `<svg class="${cls}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(paths).map(([c, d]) => `<path fill="${PLANT_COL[c] || '#888'}" d="${d.join('')}"/>`).join('')}</svg>`);
}
function seedPlants() {
  // the old one-size "Water plants" chore is gone: the per-plant checks replace it
  if (!S.plantsV2 && S.tasks) { S.plantsV2 = 1; S.tasks.list = (S.tasks.list || []).filter(c => c.name !== 'Water plants'); save(); }
  if (S.plantsSeeded) return; S.plantsSeeded = 1; const t = today();
  PLANT_SEED.forEach(([name, art, light], i) => PL().list.push({ id: uid(), name, art, light, log: [], due: addDays(t, i % 3) }));
  save();
}
// ---- learning ----
const plantWaters = p => (p.log || []).filter(x => x.v === 'water').map(x => x.d).sort();
function plantGap(p) {
  const w = plantWaters(p); if (w.length < 3) return 3;
  const gaps = w.slice(1).map((d, i) => dayDiff(w[i], d)).filter(g => g > 0).slice(-6);
  return gaps.length ? Math.max(1, Math.round(gaps.reduce((a, g) => a + g, 0) / gaps.length)) : 3;
}
const plantLearned = p => plantWaters(p).length >= 3;
const plantsDue = () => onHoliday() ? [] : PL().list.filter(p => !p.off && (p.due <= today() || p.ask === today())).sort((a, b) => a.light - b.light);
const lastOf = (p, v) => [...(p.log || [])].reverse().find(x => !v || x.v === v);
function plantTap(p, v) {
  const t = today(), g = plantGap(p);
  p.undo = { due: p.due, ask: p.ask, n: (p.log || []).length };
  if (v === 'dry') { p.ask = t; (p.log ||= []).push({ d: t, v }); save(); render(); toast(`${p.name} is dry. Watered?`); return; }
  if (v === 'notyet') { p.ask = null; p.due = addDays(t, 1); save(); render(); toast(`${p.name}: back tomorrow`); return; }
  (p.log ||= []).push({ d: t, v }); if (p.log.length > 80) p.log = p.log.slice(-80); p.ask = null;
  if (v === 'water') p.due = addDays(t, plantGap(p));
  else if (v === 'normal') p.due = addDays(t, Math.max(1, Math.round(g * .35)));
  else p.due = addDays(t, Math.max(2, Math.round(g * .6))); // wet
  save(); render();
  toast(v === 'water' ? `💧 ${p.name} watered ✓ next check ${dueTxt2(p.due)}` : `${p.name}: ${v}. Next check ${dueTxt2(p.due)}`);
}
// ---- chore list rows ----
const plantBtns = p => p.ask === today()
  ? [['water', '💧 Watered? Yes'], ['notyet', 'Not yet']]
  : [['wet', 'Wet'], ['normal', 'Normal'], ['dry', 'Dry'], ['water', '💧 Watered']];
function plantRow(p) {
  const late = p.due < today() ? dayDiff(p.due, today()) : 0, lw = lastOf(p, 'water');
  return `<li class="chore plantchore"><div class="row"><span class="plthumb" data-plant="${p.id}">${plantSvg(p.art, 'pxplant sm')}</span><div class="grow" data-plant="${p.id}">Check ${esc(p.name)}<div class="muted small">${LIGHTS[p.light][0]} ${LIGHTS[p.light][1]}${lw ? ` · watered ${dueTxt3(lw.d)}` : ''}${late ? ` · <span class="warnc">${late} day${late > 1 ? 's' : ''} late</span>` : ''}</div></div></div>
    <div class="chips">${plantBtns(p).map(([k, l]) => `<button class="chip sm ${k === 'water' ? 'on' : ''}" data-ptap="${p.id}|${k}">${esc(l)}</button>`).join('')}</div></li>`;
}
const dueTxt3 = d => { const n = dayDiff(d, today()); return n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
function bindPlantTaps(v) {
  $$('[data-ptap]', v).forEach(b => b.onclick = () => { const [id, k] = b.dataset.ptap.split('|'), p = plantById(id); if (p) plantTap(p, k); });
  $$('[data-plant]', v).forEach(b => b.onclick = () => plantDialog(plantById(b.dataset.plant)));
}
// ---- Household › Plants ----
function plantsView() {
  const L = PL().list.filter(p => !p.off), due = plantsDue();
  const shelf = (l, i) => { const ps = L.filter(p => p.light === i); return `<div class="plshelf"><div class="muted small">${l[0]} <b>${l[1]}</b> · ${l[2]}</div>
    <div class="plrow">${ps.map(p => `<button class="plant ${due.includes(p) ? 'due' : ''}" data-plant="${p.id}">${plantSvg(p.art)}<span class="small">${esc(p.name)}</span><span class="muted xs">${due.includes(p) ? (p.ask === today() ? '💧 water?' : 'check') : onHoliday() ? 'paused' : dueTxt2(p.due)}</span></button>`).join('') || '<span class="muted small">Nothing here</span>'}</div></div>`; };
  const off = PL().list.filter(p => p.off);
  return `${due.length ? `<div class="card"><h2>Check today</h2><ul class="list">${due.map(plantRow).join('')}</ul></div>` : ''}
    <div class="card"><div class="row"><h2 class="grow">My plants</h2><button class="mini" id="plAdd">+ Plant</button></div>
    ${LIGHTS.map(shelf).join('')}
    <p class="muted small">Tap a plant to check it, move it, or see its watering history. Checks start every 3 days; after 3 waterings each plant comes up on its own rhythm.</p></div>
    ${off.length ? `<div class="card"><details><summary class="muted">Resting / gone <span class="small">${off.length}</span></summary><div class="plrow">${off.map(p => `<button class="plant" data-plant="${p.id}">${plantSvg(p.art)}<span class="small">${esc(p.name)}</span></button>`).join('')}</div></details></div>` : ''}`;
}
function bindPlants(v) { bindPlantTaps(v); $('#plAdd', v).onclick = () => plantEdit({ art: 'generic', light: 2 }); }
function plantDialog(p) {
  if (!p) return;
  const w = plantWaters(p), hist = (p.log || []).slice(-10).reverse(), lbl = { wet: 'Wet', normal: 'Normal', dry: 'Dry', water: '💧 Watered' };
  const body = dialog(`<div class="row"><span class="plbig">${plantSvg(p.art, 'pxplant lg')}</span><div class="grow"><h2>${esc(p.name)}</h2><div class="muted small">${LIGHTS[p.light][0]} ${LIGHTS[p.light][1]} · next check ${dueTxt2(p.due)}</div></div></div>
    <p class="small" style="margin-top:10px">What does the meter say?</p>
    <div class="chips">${plantBtns(p).map(([k, l]) => `<button class="chip ${k === 'water' ? 'on' : ''}" data-ptap="${p.id}|${k}">${esc(l)}</button>`).join('')}</div>
    <p class="small">${plantLearned(p) ? `Learned: watered about every ${plantGap(p)} days (from ${w.length} waterings).` : `Learning: checks every 3 days for now. ${3 - w.length} more watering${3 - w.length === 1 ? '' : 's'} until it knows this plant.`}</p>
    ${hist.length ? `<h3>Recent</h3><ul class="list">${hist.map(x => `<li><div class="grow small">${fmtDay(x.d)}</div><span class="muted small">${lbl[x.v] || x.v}</span></li>`).join('')}</ul>` : ''}
    <div class="row wrap gap">${p.undo ? '<button class="mini ghost" id="plUndo">Undo last tap</button>' : ''}<button class="mini" id="plEdit">✎ Edit / move</button></div>`, null);
  $$('[data-ptap]', body).forEach(b => b.onclick = e => { e.preventDefault(); const k = b.dataset.ptap.split('|')[1]; closeDlg(); plantTap(p, k); if (k === 'dry') plantDialog(p); });
  const u = $('#plUndo', body); if (u) u.onclick = e => { e.preventDefault(); Object.assign(p, { due: p.undo.due, ask: p.undo.ask }); p.log = (p.log || []).slice(0, p.undo.n); p.undo = null; save(); closeDlg(); render(); toast('Undone'); };
  $('#plEdit', body).onclick = e => { e.preventDefault(); plantEdit(p); };
}
function plantEdit(p) {
  const isNew = !p.id;
  const body = dialog(`<h2>${isNew ? 'New plant' : 'Edit plant'}</h2>
    <label>Name</label><input name="name" value="${esc(p.name || '')}" placeholder="e.g. Pothos">
    <label>Light</label><select name="light">${LIGHTS.map((l, i) => `<option value="${i}" ${i === p.light ? 'selected' : ''}>${l[0]} ${l[1]} (${l[2]})</option>`).join('')}</select>
    <label>Picture</label><div class="plpick">${Object.keys(PLANT_ART).map(k => `<button class="plant ${k === p.art ? 'on' : ''}" data-art="${k}" title="${PLANT_ART_NAMES[k]}">${plantSvg(k, 'pxplant sm')}</button>`).join('')}</div>
    ${isNew ? '' : `<div class="row wrap gap" style="margin-top:10px"><button class="mini ghost" id="plOff">${p.off ? 'Back on the shelf' : 'Rest (gone / outside)'}</button><button class="del mini" id="plDel">Delete plant</button></div>`}`, f => {
    const name = f.name.value.trim(); if (!name) { toast('Give it a name'); return false; }
    const o = isNew ? { id: uid(), log: [], due: today() } : p;
    Object.assign(o, { name, light: +f.light.value, art: art });
    if (isNew) PL().list.push(o);
  });
  let art = p.art || 'generic';
  $$('[data-art]', body).forEach(b => b.onclick = e => { e.preventDefault(); art = b.dataset.art; $$('[data-art]', body).forEach(x => x.classList.toggle('on', x === b)); });
  const off = $('#plOff', body); if (off) off.onclick = e => { e.preventDefault(); p.off = !p.off; if (!p.off && p.due < today()) p.due = today(); save(); closeDlg(); render(); };
  const del = $('#plDel', body); if (del) del.onclick = e => { e.preventDefault(); if (!confirmInline(del)) return; S.plants.list = PL().list.filter(x => x !== p); save(); closeDlg(); render(); toast('Plant removed'); };
}
