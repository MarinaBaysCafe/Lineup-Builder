import { STAFF_COLORS } from './config.js';
export const toKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfWeek = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); }; // Monday start
export function monthGrid(d) {
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil(((first.getDay() + 6) % 7 + days) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(startOfWeek(first), i));
}
export function fmtTime(t) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h >= 12 ? 'pm' : 'am'}`;
}
export const fmtRange = (a, b) => `${fmtTime(a)} - ${fmtTime(b)}`;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Math.random().toString(36).slice(2, 10);
export const OFF = 'off';
export function hours(start, end) {
  const [a, b] = [start, end].map(t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; });
  return ((b - a + 1440) % 1440) / 60; // handles shifts past midnight
}
export const fmtHours = h => `${+h.toFixed(1)}h`;

export const DOW = ['Mon', 'Tues', 'Wed', 'Thurs', 'Fri', 'Sat', 'Sun'];
export const SHOP = "Marina Bay's Cafe";
// Colors for shift tags, picked by the shift's position in the list.
const PALETTE = [
  { bg: '#e9dcc9', fg: '#5b3d1c' }, { bg: '#d3e2e7', fg: '#164a5f' }, { bg: '#f1d9b5', fg: '#7a4a12' },
  { bg: '#cfe3d6', fg: '#1f5a3a' }, { bg: '#e6d3e3', fg: '#5b2a57' }, { bg: '#f3d3cc', fg: '#8a2a1c' },
];
export function shiftColor(shifts, id) {
  if (id === OFF) return { bg: '#e4e0d8', fg: '#555555' };
  const i = shifts.findIndex(s => s.id === id);
  return i < 0 ? { bg: '#2a1810', fg: '#f4f0e8' } : PALETTE[i % PALETTE.length];
}

export const fmtShort = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}`; };
export const fmtShortRange = (a, b) => `${fmtShort(a)}-${fmtShort(b)}`;
export const monthKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const dowIndex = d => (d.getDay() + 6) % 7; // Monday = 0
// A day is closed if marked closed, or if it falls on the regular closed weekday (unless marked open).
export function isClosed(state, key) {
  const m = state.days?.[key];
  if (typeof m?.closed === 'boolean') return m.closed;
  const dc = state.closedDow ?? -1;
  return dc >= 0 && dowIndex(new Date(key + 'T00:00')) === dc;
}
export function staffColor(state, s) {
  return s.color || STAFF_COLORS[Math.max(state.staff.indexOf(s), 0) % STAFF_COLORS.length];
}
export const dayLabel = key => new Date(key + 'T00:00').toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' });
export const rolesOf = s => (s.role || '').split(',').map(r => r.trim()).filter(Boolean);
// Entries saved before per-shift roles fall back to the person's first role.
export const entryRole = (e, s) => e.shiftId === OFF ? '' : e.role ?? rolesOf(s)[0] ?? '';
const span = e => { const [h, m] = e.start.split(':').map(Number); return [h * 60 + m, h * 60 + m + Math.round(hours(e.start, e.end) * 60)]; };
export const overlaps = (a, b) => { const [s1, e1] = span(a), [s2, e2] = span(b); return s1 < e2 && s2 < e1; };
export const sameLength = (e, start) => { const x = (span({ start, end: start })[0] + span(e)[1] - span(e)[0]) % 1440; return [Math.floor(x / 60), x % 60].map(n => String(n).padStart(2, '0')).join(':'); };
