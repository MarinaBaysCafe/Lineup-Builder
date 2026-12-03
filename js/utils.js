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
