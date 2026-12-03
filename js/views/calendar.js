import { toKey, addDays, startOfWeek, monthGrid, fmtRange, fmtHours, hours, esc, OFF, DOW, shiftColor } from '../utils.js';

export function groups(store, key) {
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
  const dow = DOW[(d.getDay() + 6) % 7];
  const count = g.filter(x => x.shiftId !== OFF).reduce((n, x) => n + x.names.length, 0);
  const miss = missingShifts(store.state, key);
  const shifts = store.state.shifts;
  const body = g.length
    ? g.map(x => {
      const c = shiftColor(shifts, x.shiftId);
      return `<div class="grp"><span class="tag" style="background:${c.bg};color:${c.fg}">${x.shiftId === OFF ? 'Off' : fmtRange(x.start, x.end)}</span><span class="names">${x.names.map(n => `<span>${esc(n)}</span>`).join('')}</span></div>`;
    }).join('') + (!month && miss.length ? `<span class="cov">Needs ${miss.map(esc).join(', ')}</span>` : '')
    : (month ? '' : '<span class="empty">No lineup yet. Tap to add.</span>');
  const head = month
    ? `<span class="dn">${d.getDate()}</span><span class="marks">${count ? `<span class="pill">${count}</span>` : ''}${miss.length ? '<span class="pill warn" title="Understaffed">!</span>' : ''}</span>`
    : `<b>${dow}</b><span class="dn">${d.toLocaleDateString('en', { month: 'short', day: 'numeric' })}</span>`;
  return `<button class="day${out ? ' out' : ''}${key === toKey(new Date()) ? ' today' : ''}" data-day="${key}" aria-label="Edit lineup for ${dow} ${d.toLocaleDateString('en', { month: 'long', day: 'numeric' })}">
    <span class="dh">${head}</span><span class="db">${body}</span></button>`;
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
  return rows ? `<div class="card sum"><h2>Hours this week</h2><table><tr><th>Staff</th><th>Days</th><th>Scheduled</th></tr>${rows}</table></div>` : '';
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
    <div class="nav">
      <button class="btn alt icon" data-act="prev" aria-label="Previous">&#8249;</button>
      <h2>${title}</h2>
      <button class="btn alt icon" data-act="next" aria-label="Next">&#8250;</button>
    </div>
    <button class="btn alt" data-act="today">Today</button>
    <div class="seg"><button data-act="mode" data-v="week" class="${mode === 'week' ? 'on' : ''}">Week</button><button data-act="mode" data-v="month" class="${mode === 'month' ? 'on' : ''}">Month</button></div>
    <span class="grow"></span>
    ${mode === 'week' ? `<button class="btn alt" data-act="copyweek">Copy last week</button>
    <button class="btn alt" data-act="png">Save PNG</button>
    <button class="btn" data-act="print">Print</button>` : ''}
  </div>${mode === 'week' ? '<p class="hint tip">Tap a day to choose who is working.</p>' : ''}${cells}${extra}`;
}
