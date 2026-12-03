import { toKey, addDays, startOfWeek, monthGrid, fmtRange, fmtHours, hours, esc, OFF } from '../utils.js';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function groups(store, key) {
  const { staff, schedule } = store.state;
  const map = new Map();
  for (const e of schedule[key] || []) {
    const s = staff.find(x => x.id === e.staffId);
    if (!s) continue;
    const id = `${e.shiftId}|${e.start}|${e.end}`;
    if (!map.has(id)) map.set(id, { shiftId: e.shiftId, start: e.start, end: e.end, names: [] });
    map.get(id).names.push(s.name);
  }
  return [...map.values()].sort((a, b) => (a.shiftId === OFF) - (b.shiftId === OFF) || a.start.localeCompare(b.start));
}

// Shifts below their minimum staff, only for days that already have a lineup.
export function missingShifts(state, key) {
  const work = (state.schedule[key] || []).filter(e => e.shiftId !== OFF);
  if (!work.length) return [];
  return state.shifts.filter(sh => work.filter(e => e.shiftId === sh.id).length < (sh.min ?? 1)).map(sh => sh.label);
}

function dayCell(store, d, ui) {
  const key = toKey(d), g = groups(store, key), month = ui.mode === 'month';
  const out = month && d.getMonth() !== ui.cursor.getMonth();
  const label = month ? d.getDate() : `${DOW[(d.getDay() + 6) % 7]} ${d.getDate()}`;
  const count = g.filter(x => x.shiftId !== OFF).reduce((n, x) => n + x.names.length, 0);
  const miss = missingShifts(store.state, key);
  const body = g.length
    ? g.map(x => `<div class="grp"><span class="tag s-${esc(x.shiftId)}">${x.shiftId === OFF ? 'Off' : fmtRange(x.start, x.end)}</span><span class="names">${x.names.map(n => `<span>${esc(n)}</span>`).join('')}</span></div>`).join('')
      + (!month && miss.length ? `<span class="cov">Needs ${miss.map(esc).join(', ')}</span>` : '')
    : (month ? '' : '<span class="empty">No lineup</span>');
  return `<button class="day${out ? ' out' : ''}${key === toKey(new Date()) ? ' today' : ''}" data-day="${key}">
    <span class="num">${label} ${month && count ? `<span class="pill">${count}</span>` : ''}${month && miss.length ? '<span class="pill warn" title="Understaffed">!</span>' : ''}</span>${body}</button>`;
}

function summary(store, start) {
  const t = new Map();
  for (let i = 0; i < 7; i++) for (const e of store.state.schedule[toKey(addDays(start, i))] || []) {
    if (e.shiftId === OFF) continue;
    const r = t.get(e.staffId) || { d: 0, h: 0 };
    r.d++; r.h += hours(e.start, e.end); t.set(e.staffId, r);
  }
  const rows = store.state.staff.filter(s => t.has(s.id)).map(s =>
    `<tr><td>${esc(s.name)} <span class="role">${esc(s.role || '')}</span></td><td>${t.get(s.id).d}</td><td>${fmtHours(t.get(s.id).h)}</td></tr>`).join('');
  return rows ? `<div class="card" style="margin-top:16px"><h2>Hours this week</h2><table><tr><th>Staff</th><th>Days</th><th>Scheduled</th></tr>${rows}</table></div>` : '';
}

export function renderCalendar(root, store, ui) {
  const { mode, cursor } = ui;
  let title, cells, extra = '';
  if (mode === 'week') {
    const s = startOfWeek(cursor), e = addDays(s, 6);
    title = `${s.toLocaleDateString('en', { month: 'short', day: 'numeric' })} to ${e.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    cells = `<div class="week">${Array.from({ length: 7 }, (_, i) => dayCell(store, addDays(s, i), ui)).join('')}</div>`;
    extra = summary(store, s);
  } else {
    title = cursor.toLocaleDateString('en', { month: 'long', year: 'numeric' });
    cells = `<div class="month">${DOW.map(d => `<div class="dow">${d}</div>`).join('')}${monthGrid(cursor).map(d => dayCell(store, d, ui)).join('')}</div>`;
  }
  root.innerHTML = `<div class="bar">
    <h2>${title}</h2>
    <div class="seg"><button data-act="mode" data-v="week" class="${mode === 'week' ? 'on' : ''}">Week</button><button data-act="mode" data-v="month" class="${mode === 'month' ? 'on' : ''}">Month</button></div>
    <button class="btn alt" data-act="prev">Prev</button>
    <button class="btn alt" data-act="today">Today</button>
    <button class="btn alt" data-act="next">Next</button>
    ${mode === 'week' ? '<button class="btn alt" data-act="copyweek">Copy last week</button>' : ''}
    <button class="btn" data-act="print">Print</button></div>${cells}${extra}`;
}
