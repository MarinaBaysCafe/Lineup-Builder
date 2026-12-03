import { DEFAULT_SHIFTS } from './config.js';
import { uid, toKey, addDays } from './utils.js';

// Single source of truth. Views read state, call actions, and re-render on change.
export class Store {
  constructor(adapter) {
    this.adapter = adapter;
    this.state = { staff: [], shifts: structuredClone(DEFAULT_SHIFTS), schedule: {} };
    this.subs = new Set();
    this.onStatus = () => {};
  }
  async init() {
    const saved = await this.adapter.load();
    if (saved) this.state = { ...this.state, ...saved };
    if (!this.state.shifts?.length) this.state.shifts = structuredClone(DEFAULT_SHIFTS);
    this.emit();
  }
  subscribe(fn) { this.subs.add(fn); }
  emit() { this.subs.forEach(fn => fn(this.state)); }
  async commit() {
    this.emit();
    try { await this.adapter.save(this.state); this.onStatus('saved'); } catch { this.onStatus('error'); }
  }
  addStaff(name, role = '') {
    name = name.trim();
    if (!name) return;
    this.state.staff.push({ id: uid(), name, role: role.trim() });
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
  setDay(key, entries) {
    if (entries.length) this.state.schedule[key] = entries; else delete this.state.schedule[key];
    return this.commit();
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
