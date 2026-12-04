import { DEFAULT_SHIFTS, DEFAULT_LEGEND, STAFF_COLORS } from './config.js';
import { uid, toKey, addDays } from './utils.js';

const blank = () => ({
  staff: [], shifts: structuredClone(DEFAULT_SHIFTS), schedule: {},
  days: {},            // { "YYYY-MM-DD": { closed?, crossed?, mark? } }
  legend: structuredClone(DEFAULT_LEGEND),
  closedDow: -1,       // regular closed weekday, Monday = 0, none = -1
  monthNotes: {},      // { "YYYY-MM": { todo, notes } }
});

// Single source of truth. Views read state, call actions, and re-render on change.
export class Store {
  constructor(adapter) {
    this.adapter = adapter;
    this.state = blank();
    this.subs = new Set();
    this.onStatus = () => {};
  }
  async init() {
    const saved = await this.adapter.load();
    if (saved) this.state = { ...this.state, ...saved };
    const s = this.state;
    if (!s.shifts?.length) s.shifts = structuredClone(DEFAULT_SHIFTS);
    if (!s.legend?.length) s.legend = structuredClone(DEFAULT_LEGEND);
    s.days ??= {}; s.monthNotes ??= {}; s.closedDow ??= -1;
    this.emit();
  }
  subscribe(fn) { this.subs.add(fn); }
  emit() { this.subs.forEach(fn => fn(this.state)); }
  async commit(silent = false) {
    if (!silent) this.emit();
    try { await this.adapter.save(this.state); this.onStatus('saved'); } catch { this.onStatus('error'); }
  }
  addStaff(name, role = '') {
    name = name.trim();
    if (!name) return;
    const color = STAFF_COLORS[this.state.staff.length % STAFF_COLORS.length];
    this.state.staff.push({ id: uid(), name, role: role.trim(), color });
    return this.commit();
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
  hasWeek(monday) {
    return Array.from({ length: 7 }, (_, i) => toKey(addDays(monday, i))).some(k => this.state.schedule[k]);
  }
  copyWeek(from, to) {
    const ids = new Set(this.state.staff.map(s => s.id));
    for (let i = 0; i < 7; i++) {
      const src = this.state.schedule[toKey(addDays(from, i))] || [], dst = toKey(addDays(to, i));
      const copy = src.filter(e => ids.has(e.staffId)).map(e => ({ ...e }));
      if (copy.length) this.state.schedule[dst] = copy; else delete this.state.schedule[dst];
    }
    return this.commit();
  }
}
