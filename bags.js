// Household › Regulars › Bags: pack the work bag and the gym bag for the next day, and wash & refill the
// gym bag every few days. Work-from-home days and rest days have no bag (and can be switched off per day).
const BAG_DEF = {
  work: { icon: '💼', name: 'Work bag', days: [0, 1, 3, 4], items: ['Laptop', 'iPad', 'Vitamins', 'Water bottle with creatine', 'Breakfast', 'Lunch', 'Glasses', 'Headphones', 'Wallet', 'House keys', 'Lip balm'] },
  gym: { icon: '🏋️', name: 'Gym bag', days: [0, 1, 2, 3, 4], items: ['Gym bra', 'Bottoms', 'Top', 'Spare socks', 'Spare underwear', 'Shoes', 'Toiletry bag', 'Hairbrush', 'Towel (dry)'] },
};
const CHECK_DEF = ['Wash gym clothes', 'Towel dry or swapped', 'Soap filled', 'Face wash filled', 'Moisturiser filled', 'Sunscreen filled', 'Deodorant', 'Toothbrush', 'Toothpaste'];
const BG = () => { const g = S.bags ||= { lists: {}, days: {}, skip: {}, packed: {}, check: { at: 0, every: 3, ticks: {} } };
  for (const k of Object.keys(BAG_DEF)) { g.lists[k] ||= BAG_DEF[k].items.slice(); g.days[k] ||= BAG_DEF[k].days.slice(); }
  g.check.list ||= CHECK_DEF.slice(); return g; };
// before 14:00 you're packing for today, after that for tomorrow
const bagDay = () => new Date().getHours() < 14 ? calToday() : addDays(calToday(), 1);
const bagOn = (k, d) => BG().days[k].includes(dowIdx(d)) && !(BG().skip[d] || {})[k] && !onHoliday(d);
const bagTicks = (k, d) => ((BG().packed[d] || {})[k] || []);
// morning checks on the red card with the weigh-in: breakfast + lunch out of the fridge, creatine in the bottle.
// Breakfast and lunch stay on the evening list too (that's when they're made); creatine is morning only.
const AM_ITEMS = ['Breakfast', 'Lunch', 'Water bottle with creatine'], AM_ONLY = ['Water bottle with creatine'];
const nightList = k => BG().lists[k].filter(i => !AM_ONLY.includes(i));
const amTicks = d => ((BG().packed[d] ||= {}).am ||= []);
const amList = d => bagOn('work', d) ? BG().lists.work.filter(i => AM_ITEMS.includes(i)) : [];
const amLeft = d => amList(d).filter(i => !((BG().packed[d] || {}).am || []).includes(i));
const bagLeft = (k, d) => nightList(k).filter(i => !bagTicks(k, d).includes(i)).length;
const gymCheckDue = () => { const c = BG().check; return Date.now() - (c.at || 0) >= c.every * 864e5; };
// 2 Dec 2026: WFH moved from Tuesday to Wednesday: work bag Mon/Tue/Thu/Fri, gym bag Mon-Fri (PT on Wednesday)
function bagsV2() { if (S.bagsV2 > 1) return; const g = BG(); if (String(g.days.work) === '0,2,3,4') g.days.work = [0, 1, 3, 4]; if (['0,2,3,4', '0,1,3,4'].includes(String(g.days.gym))) g.days.gym = [0, 1, 2, 3, 4]; S.bagsV2 = 2; save(); }
function bagsTidy() { const g = BG(), keep = addDays(calToday(), -3); for (const o of [g.skip, g.packed]) for (const d of Object.keys(o)) if (d < keep) delete o[d]; }

function bagsCard(compact) {
  const g = BG(), d = bagDay(), when = d === calToday() ? 'today' : 'tomorrow';
  const one = k => { const def = BAG_DEF[k], on = bagOn(k, d), left = bagLeft(k, d), n = nightList(k).length;
    if (!on) return `<div class="row bagrow"><div class="grow"><b>${def.icon} ${def.name}</b> <span class="muted small">not needed ${when}</span></div>${(g.skip[d] || {})[k] ? `<button class="mini ghost" data-bagskip="${k}">Need it</button>` : ''}</div>`;
    if (compact && !left) return `<div class="row bagrow"><b class="grow">${def.icon} ${def.name}</b><span class="small">✓ packed</span></div>`;
    return `<div class="bagrow"><div class="row"><div class="grow"><b>${def.icon} ${def.name}</b> <span class="muted small">${left ? `${n - left}/${n} packed` : '✓ all packed'}</span></div><button class="mini ghost" data-bagskip="${k}">${k === 'work' ? 'WFH' : 'No gym'}</button></div>
      <div class="chips">${nightList(k).map(i => `<button class="chip sm ${bagTicks(k, d).includes(i) ? 'on' : ''}" data-bagi="${k}|${esc(i)}">${bagTicks(k, d).includes(i) ? '✓ ' : ''}${esc(i)}</button>`).join('')}</div></div>`; };
  const c = g.check, due = gymCheckDue(), ago = c.at ? Math.floor((Date.now() - c.at) / 864e5) : null;
  const chk = !due && compact ? '' : `<div class="bagrow"><div class="row"><div class="grow"><b>🧼 Wash & refill gym bag</b> <span class="small ${due ? 'warnc' : 'muted'}">${due ? 'due' : 'done'}${ago != null ? ` · last ${ago ? ago + ' day' + (ago > 1 ? 's' : '') + ' ago' : 'today'}` : ''} · every ${c.every} days</span></div></div>
    ${due ? `<div class="chips">${c.list.map(i => `<button class="chip sm ${c.ticks[i] ? 'on' : ''}" data-bagc="${esc(i)}">${c.ticks[i] ? '✓ ' : ''}${esc(i)}</button>`).join('')}</div><div class="right"><button class="mini primary" data-bagcdone>All checked ✓</button></div>` : ''}</div>`;
  return `<div class="row"><h2 class="grow">🎒 Bags for ${when}</h2>${compact ? '<button class="mini ghost" data-go="laundry">Open</button>' : '<button class="mini ghost" data-bagedit>Edit</button>'}</div>${one('work')}${one('gym')}${chk}`;
}
// Today: from 19:00 (and in the morning before 9:30) while something still needs packing, or the gym bag check is due
function bagsToday(d) {
  // away: the bags sleep too (the evening before you're back, tomorrow's bags show again)
  if (d !== today() || (onHoliday(d) && onHoliday(bagDay()))) return '';
  const h = new Date().getHours() + new Date().getMinutes() / 60, bd = bagDay();
  const need = ['work', 'gym'].some(k => bagOn(k, bd) && bagLeft(k, bd));
  // from 22:30 (back from evening cardio) still unpacked: red alert, bags done by 23:00
  const late = need && h >= 22.5, red = late ? '<div class="h">🚨 Pack your bags by 23:00</div>' : '';
  return (need && (h >= 19 || h < 9.5)) || gymCheckDue() ? `<div class="card${late ? ' redalert' : ''}" data-goto="laundry">${red}${bagsCard(true)}</div>` : '';
}
function bindBags(v) {
  const g = BG(), d = bagDay();
  $$('[data-bagi]', v).forEach(b => b.onclick = () => { const [k, i] = b.dataset.bagi.split('|'); const p = ((g.packed[d] ||= {})[k] ||= []);
    const at = p.indexOf(i); at >= 0 ? p.splice(at, 1) : p.push(i); bagsTidy(); save(); render(); if (!bagLeft(k, d)) toast(`${BAG_DEF[k].icon} ${BAG_DEF[k].name} packed ✓`); });
  $$('[data-bagskip]', v).forEach(b => b.onclick = () => { const k = b.dataset.bagskip, s = (g.skip[d] ||= {}); s[k] = s[k] ? 0 : 1; bagsTidy(); save(); render(); });
  $$('[data-bagc]', v).forEach(b => b.onclick = () => { const t = g.check.ticks, i = b.dataset.bagc; t[i] = !t[i]; save(); render(); });
  $$('[data-bagcdone]', v).forEach(b => b.onclick = () => { g.check.at = Date.now(); g.check.ticks = {}; save(); render(); toast('🧼 Gym bag fresh ✓'); });
  $$('[data-bagedit]', v).forEach(b => b.onclick = bagsEdit);
}
function bagsEdit() {
  const g = BG(), days = k => `<div class="chips">${DOWS.map((n, i) => `<label class="chip sm"><input type="checkbox" name="${k}d${i}" ${g.days[k].includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div>`;
  dialog(`<h2>🎒 Bags</h2>
    <label>💼 Work bag days</label>${days('work')}<label>Work bag items (one per line)</label><textarea name="work" rows="6">${esc(g.lists.work.join('\n'))}</textarea>
    <label>🏋️ Gym bag days</label>${days('gym')}<label>Gym bag items</label><textarea name="gym" rows="6">${esc(g.lists.gym.join('\n'))}</textarea>
    <label>🧼 Wash & refill every (days)</label><input name="every" inputmode="numeric" value="${g.check.every}">
    <label>Wash & refill checklist</label><textarea name="check" rows="6">${esc(g.check.list.join('\n'))}</textarea>`, f => {
    const lines = s => s.split('\n').map(x => x.trim().replace(/\|/g, '/')).filter(Boolean);
    for (const k of ['work', 'gym']) { g.lists[k] = lines(f[k].value); g.days[k] = DOWS.map((_, i) => i).filter(i => f[k + 'd' + i].checked); }
    g.check.list = lines(f.check.value); const e = Math.round(num(f.every.value)); if (e > 0) g.check.every = e;
  }, 'Save');
}
