// App state shape, and how it maps to Firestore documents.
import { DEFAULT_SHIFTS, DEFAULT_LEGEND } from './config.js';

export const normalize = (d = {}) => ({
  branches: d.branches?.length ? d.branches : [{ id: 'main', name: 'Main branch', locations: [] }],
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

// Each branch has its own lineup. 'main' keeps plain keys so older data still loads;
// other branches are stored as "2026-12-28~branchId".
const PARTS = ['schedule', 'days', 'monthNotes'];
const owner = k => k.split('~')[1] || 'main';
export function branchView(full, branch) {
  const view = { ...full, templates: full.templates.filter(t => (t.branch || 'main') === branch) };
  for (const p of PARTS) view[p] = Object.fromEntries(Object.entries(full[p]).filter(([k]) => owner(k) === branch).map(([k, v]) => [k.split('~')[0], v]));
  return view;
}
export function mergeView(full, view, branch) {
  const next = { ...view, templates: [...full.templates.filter(t => (t.branch || 'main') !== branch), ...view.templates.map(t => ({ ...t, branch }))] };
  for (const p of PARTS) next[p] = Object.fromEntries([
    ...Object.entries(full[p]).filter(([k]) => owner(k) !== branch),
    ...Object.entries(view[p]).map(([k, v]) => [branch === 'main' ? k : `${k}~${branch}`, v]),
  ]);
  return next;
}

// Key-order independent JSON, used to detect real changes.
export const stable = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
