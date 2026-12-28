/* Organiser: keeps the app itself up to date. Android leaves an app open in the background for days, so a new version would
   only show after a full restart. Coming back to the app (and once in a while) asks the server for a new version. When it has
   arrived, the page reloads itself on the spot you were, but never under an open window or while you're typing.
   Loaded before app.js; only functions here. */
'use strict';

let updateReady = false, updateAsked = 0;
const isBusy = () => $('#dlg').open || (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') && !document.hidden);
function applyUpdate() {
  if (!updateReady || isBusy()) return; updateReady = false;
  try { sessionStorage.setItem('organiser.back', JSON.stringify({ at: Date.now(), tab: UI.tab, sub: Object.fromEntries(Object.keys(SUBTABS).map(k => [k, UI[k]])), y: scrollY })); } catch {}
  location.reload();
}
// after such a reload: the same page at the same height
function resumePage() {
  try { const b = JSON.parse(sessionStorage.getItem('organiser.back')); sessionStorage.removeItem('organiser.back'); if (!b || Date.now() - b.at > 6e4) return; UI.tab = b.tab; Object.assign(UI, b.sub); render(); scrollTo(0, b.y); toast('Updated to the newest version ✓'); } catch {}
}
function watchUpdates() {
  if (!('serviceWorker' in navigator)) return; const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.register('sw.js').then(reg => {
    const ask = () => { if (document.hidden || Date.now() - updateAsked < 6e4) return; updateAsked = Date.now(); reg.update().catch(() => {}); };
    ask(); document.addEventListener('visibilitychange', () => { ask(); applyUpdate(); }); setInterval(ask, 30 * 6e4);
  }).catch(() => {});
  let first = !had; sw.addEventListener('controllerchange', () => { if (first) { first = false; return; } updateReady = true; applyUpdate(); });
  $('#dlg').addEventListener('close', () => setTimeout(applyUpdate, 300));
}
// the version on this phone, for Settings
const appVersion = async () => { try { return (await caches.keys()).filter(k => /^v\d+$/.test(k)).sort((a, b) => b.slice(1) - a.slice(1))[0] || ''; } catch { return ''; } };
