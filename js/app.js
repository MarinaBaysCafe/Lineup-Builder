import { Store } from './store.js';
import { firestoreAdapter as adapter } from './adapters/firestoreAdapter.js';
import { watchAuth, signIn, signOut } from './auth.js';
import { STORAGE_KEY } from './config.js';
import { renderCalendar } from './views/calendar.js';
import { renderSetup } from './views/staff.js';
import { openLineup } from './views/lineup.js';
import { addDays, startOfWeek } from './utils.js';
import { savePng, printSheet } from './print.js';

const store = new Store(adapter);
const ui = { mode: 'week', cursor: new Date() };
const $ = id => document.getElementById(id);
const sched = $('schedule'), setup = $('setup'), dlg = $('lineup');

const render = () => { renderCalendar(sched, store, ui); renderSetup(setup, store); };
store.subscribe(render);
store.onStatus = s => { $('status').textContent = s === 'saved' ? 'Saved' : 'Not saved. Check your connection.'; };

function move(dir) {
  ui.cursor = ui.mode === 'week' ? addDays(ui.cursor, 7 * dir) : new Date(ui.cursor.getFullYear(), ui.cursor.getMonth() + dir, 1);
  render();
}

sched.addEventListener('click', e => {
  const day = e.target.closest('[data-day]');
  if (day) return openLineup(store, day.dataset.day, dlg);
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'mode') ui.mode = b.dataset.v;
  else if (a === 'today') ui.cursor = new Date();
  else if (a === 'prev') return move(-1);
  else if (a === 'next') return move(1);
  else if (a === 'print') return printSheet(store, ui);
  else if (a === 'png') return savePng(store, ui);
  else if (a === 'copyweek') {
    const to = startOfWeek(ui.cursor), from = addDays(to, -7);
    if (store.hasWeek(to) && !confirm('This week already has lineups. Replace them with last week?')) return;
    return store.copyWeek(from, to);
  }
  render();
});

const noteTimers = {};
const saveNote = t => { clearTimeout(noteTimers[t.dataset.month + t.dataset.note]); store.setMonthNote(t.dataset.month, t.dataset.note, t.value); };
sched.addEventListener('input', e => {
  const t = e.target; if (!t.dataset.note) return;
  clearTimeout(noteTimers[t.dataset.month + t.dataset.note]);
  const { month, note } = t.dataset, v = t.value;
  noteTimers[month + note] = setTimeout(() => store.setMonthNote(month, note, v), 500);
});
sched.addEventListener('change', e => { if (e.target.dataset.note) saveNote(e.target); });

setup.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.elements;
  if (e.target.dataset.form === 'shift') {
    await store.addShift(f.label.value, f.start.value, f.end.value, f.min.value);
    return setup.querySelector('form[data-form=shift] input[name=label]')?.focus();
  }
  await store.addStaff(f.name.value, f.role.value);
  setup.querySelector('input[name=name]')?.focus();
});
setup.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.rm && confirm('Remove this person and all of their scheduled shifts?')) store.removeStaff(b.dataset.rm);
  if (b.dataset.rmshift && confirm('Remove this shift? Days already saved keep their times.')) store.removeShift(b.dataset.rmshift);
});
setup.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.color) return store.setStaffColor(t.dataset.color, t.value);
  if (t.name === 'closedDow') return store.setClosedDow(parseInt(t.value));
  const leg = t.closest('[data-leg]');
  if (leg) {
    t.blur();
    return store.setLegend(leg.dataset.leg, { label: leg.querySelector('[name=label]').value, color: leg.querySelector('[name=color]').value });
  }
  const wrap = t.closest('[data-shift]'); if (!wrap) return;
  const g = n => wrap.querySelector(`[name=${n}]`).value;
  t.blur();
  store.updateShift(wrap.dataset.shift, { label: g('label'), start: g('start'), end: g('end'), min: g('min') });
});

document.querySelector('.tabs').addEventListener('click', e => {
  const t = e.target.dataset.tab; if (!t) return;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b === e.target));
  sched.hidden = t !== 'schedule'; setup.hidden = t !== 'setup';
});
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

// Auth gate
const MSG = {
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
};
let started = false;
watchAuth(user => {
  document.body.classList.toggle('authed', !!user);
  $('login').hidden = !!user;
  if (user && !started) { started = true; store.init(); }
});
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.elements;
  $('loginErr').textContent = '';
  try { await signIn(f.email.value.trim(), f.password.value); f.password.value = ''; }
  catch (err) { $('loginErr').textContent = MSG[err.code] || 'Could not sign in. Try again.'; }
});
$('signout').addEventListener('click', async () => {
  await signOut();
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
});
