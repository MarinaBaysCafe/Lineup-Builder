import { esc, OFF, isClosed, staffColor, rolesOf, entryRole, overlaps, sameLength } from '../utils.js';
import { missingShifts } from './calendar.js';

const NEW = '__new';
const opt = (value, text, current) => `<option value="${esc(value)}" ${value === current ? 'selected' : ''}>${esc(text)}</option>`;

export function openLineup(store, key, dlg, { onCopy, onClear }) {
  const { staff, shifts, schedule, legend, days } = store.state;
  const meta = days[key] || {};
  const closedDefault = isClosed({ days: {}, closedDow: store.state.closedDow }, key);
  const date = new Date(key + 'T00:00').toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });
  const allRoles = [...new Set(staff.flatMap(rolesOf))];
  // Working copy: staffId -> that person's shifts for the day. Nothing is saved until Save.
  const draft = new Map(staff.map(s => [s.id, (schedule[key] || []).filter(e => e.staffId === s.id)
    .map(e => ({ shiftId: e.shiftId, start: e.start, end: e.end, role: entryRole(e, s), loc: e.loc || '' }))]));

  const locs = store.currentBranch().locations;
  // First shift uses the first preset. The next one starts where the last ended, same length, next role.
  const nextShift = (s, list) => {
    const own = rolesOf(s), role = own.find(r => !list.some(e => e.role === r)) ?? own[0] ?? '';
    const last = list.at(-1);
    const loc = last?.loc || locs[0]?.id || '';
    if (!last?.start || !last.end) return { shiftId: shifts[0].id, start: shifts[0].start, end: shifts[0].end, role, loc };
    return { shiftId: shifts.find(x => x.start === last.end)?.id ?? 'custom', start: last.end, end: sameLength(last, last.end), role, loc };
  };

  const line = (e, i, s) => {
    const roles = [...new Set([...rolesOf(s), ...allRoles, e.role].filter(Boolean))];
    return `<div class="line" data-i="${i}">
      <select data-f="shiftId" aria-label="Shift">${shifts.map(x => opt(x.id, x.label, e.shiftId)).join('')}${opt('custom', 'Custom', e.shiftId)}${opt(OFF, 'Day off', e.shiftId)}</select>
      ${e.shiftId === OFF || !locs.length ? '' : `<select data-f="loc" aria-label="Location">${opt('', 'No location', e.loc)}${locs.map(l => opt(l.id, l.name, e.loc)).join('')}</select>`}
      ${e.shiftId === OFF ? '' : `<input type="time" data-f="start" value="${e.start}" aria-label="Start"><input type="time" data-f="end" value="${e.end}" aria-label="End">
      <select data-f="role" aria-label="Role">${opt('', 'No role', e.role)}${roles.map(r => opt(r, r, e.role)).join('')}${opt(NEW, 'New role...', e.role)}</select>`}
      <button class="btn danger" data-x="drop" aria-label="Remove shift">&times;</button></div>`;
  };
  const person = s => {
    const list = draft.get(s.id);
    return `<div class="person${list.length ? ' on' : ''}" data-id="${s.id}">
      <div class="phead"><b style="color:${staffColor(store.state, s)}">${esc(s.name)}</b><span class="role">${esc(rolesOf(s).join(', '))}</span>
      <button class="btn alt" data-x="add">${list.some(e => e.shiftId !== OFF) ? '+ Another shift' : '+ Add shift'}</button></div>
      ${list.map((e, i) => line(e, i, s)).join('')}</div>`;
  };

  dlg.innerHTML = `<div class="dlg"><h2>${date}</h2>
    <div class="opts">
      <label class="chk"><input type="checkbox" id="closed" ${isClosed(store.state, key) ? 'checked' : ''}>Closed <span class="hint">(no lineup)</span></label>
      <label class="chk"><input type="checkbox" id="crossed" ${meta.crossed ? 'checked' : ''}>Cross out date</label>
      <div class="marks" role="radiogroup" aria-label="Color mark"><span class="mlabel">Color mark</span>
        <label class="sw"><input type="radio" name="mark" value="" ${!meta.mark ? 'checked' : ''}><span>None</span></label>
        ${legend.map(l => `<label class="sw"><input type="radio" name="mark" value="${l.id}" ${meta.mark === l.id ? 'checked' : ''}><span><i style="background:${l.color}"></i>${esc(l.label || 'Color')}</span></label>`).join('')}
      </div>
    </div>
    <div id="lineupBody">
      ${staff.length ? '<p class="hint">Add a shift for each person working. One person can have several.</p><button class="linkbtn" data-x="all">Add everyone</button><p class="warnline" id="warn" role="alert" hidden></p><div class="rows"></div>' : '<p>Add staff in Staff &amp; shifts to build a lineup.</p>'}
    </div>
    <div class="acts"><button class="btn alt" data-x="cancel">Cancel</button>
    <button class="btn danger" data-x="clear">Clear day</button><button class="btn alt" data-x="copy">Save &amp; copy</button><button class="btn" data-x="save">Save</button></div></div>`;

  const $ = q => dlg.querySelector(q);
  const draw = () => { if (staff.length) $('.rows').innerHTML = staff.map(person).join(''); };
  const entries = () => staff.flatMap(s => draft.get(s.id).map(e => ({ staffId: s.id, ...e })));
  const problem = () => {
    for (const s of staff) {
      const work = draft.get(s.id).filter(e => e.shiftId !== OFF);
      if (work.some(e => !e.start || !e.end || e.start === e.end)) return `${s.name}: set a start and end time that differ.`;
      if (work.some((a, i) => work.slice(i + 1).some(b => overlaps(a, b)))) return `${s.name} has overlapping shifts.`;
    }
    return '';
  };
  const check = () => {
    const w = $('#warn'); if (!w) return;
    const miss = missingShifts({ staff, shifts, schedule: { [key]: entries() } }, key);
    const text = problem() || (miss.length ? `Below minimum staff: ${miss.join(', ')}` : '');
    w.hidden = !text; w.textContent = text;
  };
  const syncClosed = () => { $('#lineupBody').hidden = $('#closed').checked; check(); };

  dlg.onchange = ev => {
    const t = ev.target;
    if (t.id === 'closed') return syncClosed();
    const f = t.dataset.f; if (!f) return;
    const s = staff.find(x => x.id === t.closest('.person').dataset.id);
    const e = draft.get(s.id)[+t.closest('.line').dataset.i];
    if (f === 'shiftId') {
      const preset = shifts.find(x => x.id === t.value), wasOff = e.shiftId === OFF;
      e.shiftId = t.value;
      if (t.value === OFF) draft.set(s.id, [{ shiftId: OFF, start: '', end: '', role: '' }]);
      else {
        if (preset) Object.assign(e, { start: preset.start, end: preset.end });
        else { e.start ||= shifts[0].start; e.end ||= shifts[0].end; }
        if (wasOff) { e.role = rolesOf(s)[0] ?? ''; e.loc = locs[0]?.id || ''; }
      }
      draw();
    } else if (f === 'role' && t.value === NEW) {
      const role = (prompt('Role name') || '').trim().slice(0, 30);
      if (role) { e.role = role; if (!allRoles.includes(role)) allRoles.push(role); }
      draw();
    } else e[f] = t.value; // no redraw, so typing a time is not interrupted
    check();
  };

  dlg.onclick = ev => {
    const b = ev.target.closest('[data-x]'); if (!b) return;
    const x = b.dataset.x;
    if (x === 'add' || x === 'drop') {
      const s = staff.find(p => p.id === b.closest('.person').dataset.id);
      if (x === 'drop') draft.get(s.id).splice(+b.closest('.line').dataset.i, 1);
      else {
        const work = draft.get(s.id).filter(e => e.shiftId !== OFF);
        draft.set(s.id, [...work, nextShift(s, work)]);
      }
      draw(); return check();
    }
    if (x === 'all') {
      for (const s of staff) if (!draft.get(s.id).length) draft.set(s.id, [nextShift(s, [])]);
      draw(); return check();
    }
    if (x === 'save' || x === 'copy') {
      const closed = $('#closed').checked;
      if (!closed && problem()) return check();
      const m = { crossed: $('#crossed').checked, mark: $('[name=mark]:checked')?.value || '' };
      if (closed !== closedDefault) m.closed = closed;
      store.setDay(key, closed ? [] : entries(), m);
    }
    dlg.close();
    if (x === 'copy') onCopy(key);
    if (x === 'clear') onClear(store.clearDay(key));
  };
  draw();
  syncClosed();
  dlg.showModal();
}
