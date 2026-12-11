import { STAFF_COLORS } from './config.js';
import { normalize, stable } from './model.js';
import { uid, toKey, addDays, isClosed, OFF } from './utils.js';

// Single source of truth. Views read state, call actions, and re-render on change.
export class Store {
  constructor(connector) {
    this.connector = connector;
    this.state = normalize();
    this.subs = new Set();
    this.ready = false;
  }
  async connect(uid, { onStatus, onReady }) {
    this.cloud = await this.connector(uid, {
      onStatus,
      onData: (data, isNew) => {
        const first = !this.ready;
        if (!first && stable(data) === stable(this.state)) return; // our own write echoing back
        this.state = data; this.ready = true; this.emit();
        if (first) onReady(isNew);
      },
    });
  }
  disconnect() { this.cloud?.stop(); }
  subscribe(fn) { this.subs.add(fn); }
  emit() { this.subs.forEach(fn => fn(this.state)); }
  commit(silent = false) {
    if (!silent) this.emit();
    this.cloud?.save(this.state);
  }
  addStaff(name, role = '') {
    name = name.trim();
    if (!name) return;
    const color = STAFF_COLORS[this.state.staff.length % STAFF_COLORS.length];
    this.state.staff.push({ id: uid(), name, role: role.trim(), color });
    return this.commit();
  }
  // Silent, so moving between fields is not interrupted by a redraw.
  updateStaff(id, { name, role }) {
    const s = this.state.staff.find(x => x.id === id);
    if (!s) return;
    if (name.trim()) s.name = name.trim();
    s.role = role.trim();
    this.commit(true);
  }
  setStaffColor(id, color) {
    const s = this.state.staff.find(x => x.id === id);
    if (s) s.color = color;
    return this.commit();
  }
  removeStaff(id) {
    this.state.staff = this.state.staff.filter(s => s.id !== id);
    for (const k of Object.keys(this.state.schedule)) {
      this.state.schedule[k] = this.state.schedule[k].filter(e => e.staffId !== id);
      if (!this.state.schedule[k].length) delete this.state.schedule[k];
    }
    return this.commit();
  }
  updateShift(id, { label, start, end, min }) {
    const s = this.state.shifts.find(x => x.id === id);
    if (s) {
      if (label && label.trim()) s.label = label.trim();
      if (start && end) Object.assign(s, { start, end });
      s.min = Math.max(0, parseInt(min) || 0);
    }
    return this.commit();
  }
  addShift(label, start, end, min) {
    label = label.trim();
    if (!label || !start || !end) return;
    this.state.shifts.push({ id: 'sh-' + uid(), label, start, end, min: Math.max(0, parseInt(min) || 0) });
    return this.commit();
  }
  // Days already scheduled keep their times; they just become custom.
  removeShift(id) {
    if (this.state.shifts.length <= 1) return;
    this.state.shifts = this.state.shifts.filter(s => s.id !== id);
    for (const list of Object.values(this.state.schedule)) for (const e of list) if (e.shiftId === id) e.shiftId = 'custom';
    return this.commit();
  }
  // Entries store resolved times, so changing a default never rewrites past schedules.
  // meta (optional) replaces the day's marks: { closed?: bool, crossed?: bool, mark?: legendId }
  setDay(key, entries, meta) {
    if (entries.length) this.state.schedule[key] = entries; else delete this.state.schedule[key];
    if (meta) {
      const m = {};
      if (typeof meta.closed === 'boolean') m.closed = meta.closed;
      if (meta.crossed) m.crossed = true;
      if (meta.mark) m.mark = meta.mark;
      if (Object.keys(m).length) this.state.days[key] = m; else delete this.state.days[key];
    }
    return this.commit();
  }
  setLegend(id, { label, color }) {
    const l = this.state.legend.find(x => x.id === id);
    if (l) { l.label = (label || '').trim(); if (color) l.color = color; }
    return this.commit();
  }
  setClosedDow(n) { this.state.closedDow = Number.isInteger(n) ? n : -1; return this.commit(); }
  // Notes save quietly so typing is never interrupted by a redraw.
  setMonthNote(monthKey, field, value) {
    const n = this.state.monthNotes[monthKey] ??= { todo: '', notes: '' };
    n[field] = value;
    if (!n.todo && !n.notes) delete this.state.monthNotes[monthKey];
    return this.commit(true);
  }
  // Runs a change on some dates and returns an undo() that restores only those dates.
  change(keys, fn) {
    const before = keys.map(k => [k, structuredClone(this.state.schedule[k]), structuredClone(this.state.days[k])]);
    fn();
    this.commit();
    return () => {
      for (const [k, list, meta] of before) {
        if (list) this.state.schedule[k] = list; else delete this.state.schedule[k];
        if (meta) this.state.days[k] = meta; else delete this.state.days[k];
      }
      this.commit();
    };
  }
  clearDay(key) {
    return this.change([key], () => { delete this.state.schedule[key]; delete this.state.days[key]; });
  }
  // { 0: entries, ..., 6: entries }, Monday = 0. An object because Firestore rejects nested arrays.
  getWeek(monday) {
    const week = {};
    for (let i = 0; i < 7; i++) {
      const k = toKey(addDays(monday, i)), list = this.state.schedule[k];
      if (list?.length && !isClosed(this.state, k)) week[i] = structuredClone(list);
    }
    return week;
  }
  // Never empties a day: closed dates and lineups with no current staff are skipped.
  paste(changes) {
    const staff = new Set(this.state.staff.map(s => s.id));
    const shifts = new Set([...this.state.shifts.map(s => s.id), OFF, 'custom']);
    const todo = Object.entries(changes)
      .filter(([k]) => !isClosed(this.state, k))
      .map(([k, list]) => [k, list.filter(e => staff.has(e.staffId)).map(e => ({ ...e, shiftId: shifts.has(e.shiftId) ? e.shiftId : 'custom' }))])
      .filter(([, list]) => list.length);
    if (!todo.length) return null;
    return { undo: this.change(todo.map(([k]) => k), () => todo.forEach(([k, list]) => { this.state.schedule[k] = list; })) };
  }
  pasteWeek(week, monday) {
    return this.paste(Object.fromEntries(Object.entries(week).map(([i, list]) => [toKey(addDays(monday, +i)), list])));
  }
  saveTemplate(name, monday) {
    const week = this.getWeek(monday);
    name = name.trim();
    if (!name || !Object.keys(week).length) return false;
    const old = this.state.templates.find(t => t.name.toLowerCase() === name.toLowerCase());
    if (old) Object.assign(old, { name, week }); else this.state.templates.push({ id: uid(), name, week });
    this.commit();
    return true;
  }
  removeTemplate(id) {
    this.state.templates = this.state.templates.filter(t => t.id !== id);
    this.commit();
  }
}
