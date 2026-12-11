// App state shape, and how it maps to Firestore documents.
import { DEFAULT_SHIFTS, DEFAULT_LEGEND } from './config.js';

export const normalize = (d = {}) => ({
  staff: d.staff ?? [],
  shifts: d.shifts?.length ? d.shifts : structuredClone(DEFAULT_SHIFTS),
  legend: d.legend?.length ? d.legend : structuredClone(DEFAULT_LEGEND),
  closedDow: d.closedDow ?? -1,
  templates: d.templates ?? [],
  schedule: d.schedule ?? {},
  days: d.days ?? {},
  monthNotes: d.monthNotes ?? {},
});

// users/{uid} holds settings. users/{uid}/months/{YYYY-MM} holds one month,
// which keeps every document far below Firestore's 1 MiB limit.
export function toDocs(state) {
  const { schedule, days, monthNotes, ...settings } = normalize(state);
  const months = {};
  const month = id => months[id] ??= { schedule: {}, days: {}, todo: '', notes: '' };
  for (const [k, v] of Object.entries(schedule)) if (v.length) month(k.slice(0, 7)).schedule[k] = v;
  for (const [k, v] of Object.entries(days)) month(k.slice(0, 7)).days[k] = v;
  for (const [id, n] of Object.entries(monthNotes)) if (n.todo || n.notes) Object.assign(month(id), { todo: n.todo || '', notes: n.notes || '' });
  return { settings, months };
}

export function fromDocs(settings, months) {
  const state = { ...settings, schedule: {}, days: {}, monthNotes: {} };
  for (const [id, m] of Object.entries(months)) {
    Object.assign(state.schedule, m.schedule);
    Object.assign(state.days, m.days);
    if (m.todo || m.notes) state.monthNotes[id] = { todo: m.todo, notes: m.notes };
  }
  return normalize(state);
}

// Key-order independent JSON, used to detect real changes.
export const stable = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
