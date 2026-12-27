import { toKey, addDays, startOfWeek, monthGrid, monthKey, fmtRange, fmtShortRange, fmtHours, hours, esc, OFF, DOW, shiftColor, isClosed, staffColor, entryRole } from '../utils.js';

const locations = (store) => store.currentBranch().locations;
// Position of an entry's location. Unassigned comes after the named ones, days off last.
const rank = (locs, e) => {
  if (e.shiftId === OFF) return locs.length + 1;
  const i = locs.findIndex(l => l.id === e.loc);
  return i < 0 ? locs.length : i;
};
const heading = (locs, i) => locs[i]?.name ?? (i > locs.length ? 'Day off' : locs.length ? 'No location' : '');

// Staff working on a day, grouped by location, then shift (week view and week print).
export function groups(store, key) {
  const { staff, schedule, shifts } = store.state, locs = locations(store);
  const map = new Map();
  for (const e of schedule[key] || []) {
    const s = staff.find(x => x.id === e.staffId);
    if (!s) continue;
    const at = rank(locs, e), id = `${at}|${e.shiftId}|${e.start}|${e.end}`;
    const label = e.shiftId === OFF ? '' : shifts.find(x => x.id === e.shiftId)?.label ?? 'Custom';
    if (!map.has(id)) map.set(id, { at, loc: heading(locs, at), label, shiftId: e.shiftId, start: e.start, end: e.end, names: [] });
    map.get(id).names.push({ n: s.name, r: entryRole(e, s), c: staffColor(store.state, s) });
  }
  return [...map.values()].sort((a, b) => a.at - b.at || a.start.localeCompare(b.start));
}

// One line per person, with a heading line per location (month view and month print).
export function dayLines(store, key) {
  const st = store.state, locs = locations(store), rows = [];
  for (const e of st.schedule[key] || []) {
    const s = st.staff.find(x => x.id === e.staffId);
    if (!s) continue;
    const off = e.shiftId === OFF;
    const time = off ? 'off' : fmtShortRange(e.start, e.end);
    const line = role => `${s.name}${role ? `, ${role}` : ''} (${time})`;
    const role = entryRole(e, s);
    rows.push({ at: rank(locs, e), text: line(role), line, role, name: s.name, color: staffColor(st, s), off, start: e.start || '' });
  }
  rows.sort((a, b) => a.at - b.at || a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  if (!locs.length) return rows;
  return rows.flatMap((r, i) => {
    if (r.at === rows[i - 1]?.at) return [r];
    const name = heading(locs, r.at);
    return [{ header: true, text: name, line: () => name, role: '', color: '#2a1810' }, r];
  });
}

// Shifts below their minimum staff, only for days that already have a lineup.
export function missingShifts(state, key) {
  const work = (state.schedule[key] || []).filter(e => e.shiftId !== OFF);
  if (!work.length) return [];
  return state.shifts.filter(sh => new Set(work.filter(e => e.shiftId === sh.id).map(e => e.staffId)).size < (sh.min ?? 1)).map(sh => sh.label);
}

function dayCell(store, d, ui) {
  const st = store.state, key = toKey(d), month = ui.mode === 'month';
  const out = month && d.getMonth() !== ui.cursor.getMonth();
  const dow = DOW[(d.getDay() + 6) % 7];
  const meta = st.days[key] || {}, closed = isClosed(st, key);
  const mk = st.legend.find(l => l.id === meta.mark);
  const g = groups(store, key);
  const count = new Set((st.schedule[key] || []).filter(e => e.shiftId !== OFF && st.staff.some(s => s.id === e.staffId)).map(e => e.staffId)).size;
  const miss = closed ? [] : missingShifts(st, key);
  let body;
  if (closed) body = '<span class="closedtxt">CLOSED</span>';
  else if (month) body = dayLines(store, key).map(r => `<div class="ln${r.off ? ' off' : ''}${r.header ? ' lh' : ''}" style="color:${r.color}">${esc(r.text)}</div>`).join('');
  else body = g.length
    ? g.map((x, i) => {
      const head = x.loc && x.at !== g[i - 1]?.at ? `<div class="loc">${esc(x.loc)}</div>` : '';
      const c = shiftColor(st.shifts, x.shiftId);
      return `${head}<div class="grp"><span class="tag" style="background:${c.bg};color:${c.fg}">${x.shiftId === OFF ? 'Off' : `${esc(x.label)} ${fmtRange(x.start, x.end)}`}</span><span class="names">${x.names.map(n => `<span style="color:${n.c}">${esc(n.n)}${n.r ? ` <span class="role">${esc(n.r)}</span>` : ''}</span>`).join('')}</span></div>`;
    }).join('') + (miss.length ? `<span class="cov">Needs ${miss.map(esc).join(', ')}</span>` : '')
    : '<span class="empty">No lineup yet. Tap to add.</span>';
  const num = month ? d.getDate() : d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
  const dn = `<span class="dn${mk ? ' mk' : ''}"${mk ? ` style="background:${mk.color}" title="${esc(mk.label)}"` : ''}>${num}</span>`;
  const head = month
    ? `${dn}<span class="marks">${count && !closed ? `<span class="pill">${count}</span>` : ''}${miss.length ? '<span class="pill warn" title="Understaffed">!</span>' : ''}</span>`
    : `<b>${dow}</b>${dn}`;
  const cls = ['day', out && 'out', key === toKey(new Date()) && 'today', meta.crossed && 'x', closed && 'closed'].filter(Boolean).join(' ');
  const cell = `<button class="${cls}" data-day="${key}" aria-label="Edit ${dow} ${d.toLocaleDateString('en', { month: 'long', day: 'numeric' })}">
    <span class="dh">${head}</span><span class="db">${body}</span></button>`;
  if (month) return cell;
  return `<div class="cell">${cell}${count && !closed ? `<button class="copyday" data-act="copyday" data-k="${key}">Copy day</button>` : ''}</div>`;
}

const legendHtml = st => {
  const items = st.legend.filter(l => l.label);
  return items.length ? `<div class="legend">${items.map(l => `<span><i style="background:${l.color}"></i>${esc(l.label)}</span>`).join('')}</div>` : '';
};

function side(store, ui) {
  const mk = monthKey(ui.cursor), n = store.state.monthNotes[mk] || {};
  return `<aside class="side">
    <div class="sh">TO DO LIST:</div><textarea data-month="${mk}" data-note="todo" rows="6" aria-label="To do list" placeholder="Things to do this month">${esc(n.todo || '')}</textarea>
    <div class="sh">NOTES:</div><textarea data-month="${mk}" data-note="notes" rows="8" aria-label="Notes" placeholder="Notes for this month">${esc(n.notes || '')}</textarea>
    ${legendHtml(store.state) ? `<div class="sh">LEGEND:</div>${legendHtml(store.state)}` : ''}
  </aside>`;
}

function summary(store, start) {
  const t = new Map();
  for (let i = 0; i < 7; i++) for (const e of (isClosed(store.state, toKey(addDays(start, i))) ? [] : store.state.schedule[toKey(addDays(start, i))] || [])) {
    if (e.shiftId === OFF) continue;
    const r = t.get(e.staffId) || { d: new Set(), h: 0 };
    r.d.add(i); r.h += hours(e.start, e.end); t.set(e.staffId, r);
  }
  const rows = store.state.staff.filter(s => t.has(s.id)).map(s =>
    `<tr><td>${esc(s.name)} <span class="role">${esc(s.role || '')}</span></td><td>${t.get(s.id).d.size}</td><td>${fmtHours(t.get(s.id).h)}</td></tr>`).join('');
  return rows ? `<div class="card sum"><h2>Hours this week</h2><table><tr><th>Staff</th><th>Days</th><th>Scheduled</th></tr>${rows}</table></div>` : '';
}

export function renderCalendar(root, store, ui) {
  const { mode, cursor } = ui;
  let title, cells, extra = '';
  if (mode === 'week') {
    const s = startOfWeek(cursor), e = addDays(s, 6);
    title = `${s.toLocaleDateString('en', { month: 'short', day: 'numeric' })} to ${e.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    cells = `${legendHtml(store.state)}<div class="week">${Array.from({ length: 7 }, (_, i) => dayCell(store, addDays(s, i), ui)).join('')}</div>`;
    extra = summary(store, s);
  } else {
    title = cursor.toLocaleDateString('en', { month: 'long', year: 'numeric' });
    cells = `<div class="monthwrap"><div class="month">${DOW.map(d => `<div class="dow">${d}</div>`).join('')}${monthGrid(cursor).map(d => dayCell(store, d, ui)).join('')}</div>${side(store, ui)}</div>`;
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
    ${mode === 'week' ? '<button class="btn alt" data-act="copyweek">Copy week</button><button class="btn alt" data-act="repeat">Repeat last week</button><button class="btn alt" data-act="saved">Saved weeks</button>' : ''}
    <button class="btn alt" data-act="png">Save PNG</button>
    <button class="btn" data-act="print">Print</button>
  </div>${mode === 'week' ? '<p class="hint tip">Tap a day to edit it. Use Copy day or Copy week to reuse a lineup.</p>' : ''}${cells}${extra}`;
}
