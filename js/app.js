import { Store } from './store.js';
import { connectCloud } from './adapters/firestoreAdapter.js';
import { watchAuth, signIn, signUp, signInGoogle, resetPassword, signOut } from './auth.js';
import { toast, renderClipbar } from './views/dock.js';
import { openSaved } from './views/saved.js';
import { renderCalendar } from './views/calendar.js';
import { renderSetup } from './views/staff.js';
import { openLineup } from './views/lineup.js';
import { addDays, startOfWeek, toKey, esc } from './utils.js';
import { savePng, printSheet } from './print.js';

const store = new Store(connectCloud);
const ui = { mode: 'week', cursor: new Date() };
const $ = id => document.getElementById(id);
const sched = $('schedule'), setup = $('setup'), dlg = $('lineup');

const render = () => {
  const a = document.activeElement;
  const typing = a?.dataset?.note && { ...a.dataset, value: a.value, at: a.selectionStart };
  $('branch').innerHTML = store.state.branches.map(b => `<option value="${b.id}" ${b.id === store.branch ? 'selected' : ''}>${esc(b.name)}</option>`).join('');
  renderCalendar(sched, store, ui); renderSetup(setup, store); renderClipbar(ui, sched);
  if (!typing) return;
  const el = sched.querySelector(`[data-month="${typing.month}"][data-note="${typing.note}"]`);
  if (el) { el.value = typing.value; el.focus(); el.setSelectionRange(typing.at, typing.at); }
};
store.subscribe(render);

const report = (result, ok, fail) => result ? toast(ok, result.undo) : toast(fail);
const monday = () => startOfWeek(ui.cursor);
function copyDay(key) {
  const entries = store.state.schedule[key];
  if (!entries?.length) return toast('Add someone to this day before copying.');
  ui.clip = { type: 'day', from: key, entries: structuredClone(entries) };
  render();
}
function stopCopy() { ui.clip = null; render(); }
$('clipbar').addEventListener('click', e => {
  const x = e.target.dataset.x;
  if (x === 'done') stopCopy();
  if (x === 'paste') report(store.pasteWeek(ui.clip.week, monday()), 'Week pasted', 'Nothing to paste. Days are closed or staff were removed.');
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.clip && !document.querySelector('dialog[open]')) stopCopy(); });

function move(dir) {
  ui.cursor = ui.mode === 'week' ? addDays(ui.cursor, 7 * dir) : new Date(ui.cursor.getFullYear(), ui.cursor.getMonth() + dir, 1);
  render();
}

sched.addEventListener('click', e => {
  const day = e.target.closest('[data-day]');
  if (day) {
    const key = day.dataset.day;
    if (ui.clip?.type === 'day') return report(store.paste({ [key]: ui.clip.entries }), 'Lineup pasted', 'Not pasted. The day is closed or those staff were removed.');
    return openLineup(store, key, dlg, { onCopy: copyDay, onClear: undo => toast('Day cleared', undo) });
  }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'mode') ui.mode = b.dataset.v;
  else if (a === 'today') ui.cursor = new Date();
  else if (a === 'prev') return move(-1);
  else if (a === 'next') return move(1);
  else if (a === 'print') return printSheet(store, ui);
  else if (a === 'png') return savePng(store, ui);
  else if (a === 'copyday') return copyDay(b.dataset.k);
  else if (a === 'copyweek') {
    const week = store.getWeek(monday());
    if (!Object.keys(week).length) return toast('This week has no lineup to copy.');
    ui.clip = { type: 'week', from: toKey(monday()), week };
  }
  else if (a === 'repeat') return report(store.pasteWeek(store.getWeek(addDays(monday(), -7)), monday()), 'Last week copied here', 'Last week has no lineup to copy.');
  else if (a === 'saved') return openSaved(store, monday(), $('saved'), report);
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

$('branch').addEventListener('change', e => store.switchBranch(e.target.value));

setup.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.elements, kind = e.target.dataset.form;
  if (kind === 'loc' || kind === 'branch') {
    const name = f.label.value;
    f.label.value = '';
    document.activeElement.blur();
    kind === 'loc' ? store.addLocation(name) : store.addBranch(name);
    return setup.querySelector(`form[data-form=${kind}] input`)?.focus();
  }
  if (e.target.dataset.form === 'shift') {
    await store.addShift(f.label.value, f.start.value, f.end.value, f.min.value);
    return setup.querySelector('form[data-form=shift] input[name=label]')?.focus();
  }
  await store.addStaff(f.name.value, f.role.value);
  setup.querySelector('input[name=name]')?.focus();
});
setup.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.rmloc && confirm('Remove this location? People scheduled there will show as No location.')) store.removeLocation(b.dataset.rmloc);
  if (b.dataset.rmbranch && confirm('Delete this branch and all of its lineups? This cannot be undone.')) store.removeBranch();
  if (b.dataset.rm && confirm('Remove this person and all of their scheduled shifts?')) store.removeStaff(b.dataset.rm);
  if (b.dataset.rmshift && confirm('Remove this shift? Days already saved keep their times.')) store.removeShift(b.dataset.rmshift);
});
setup.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.color) return store.setStaffColor(t.dataset.color, t.value);
  if (t.name === 'closedDow') return store.setClosedDow(parseInt(t.value));
  if (t.name === 'branchName') { t.blur(); return store.renameBranch(t.value); }
  if (t.name === 'locName') { const id = t.closest('[data-loc]').dataset.loc; t.blur(); return store.renameLocation(id, t.value); }
  const person = t.closest('[data-staff]');
  if (person) return store.updateStaff(person.dataset.staff, { name: person.querySelector('[name=name]').value, role: person.querySelector('[name=role]').value });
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
  sched.hidden = t !== 'schedule'; setup.hidden = t !== 'setup'; render();
});
for (const d of [dlg, $('saved')]) d.addEventListener('click', e => { if (e.target === d) d.close(); });

// Auth gate
const MSG = {
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/weak-password': 'Use at least 6 characters.',
  'auth/popup-blocked': 'Allow pop-ups for this site, then try again.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase.',
  'auth/unauthorized-domain': 'Add this domain to Firebase authorized domains.',
  'auth/popup-closed-by-user': '',
};
const STATUS = { saved: 'Saved', saving: 'Saving...', offline: 'Offline. Will sync later.', error: 'Not saved. Check your connection.' };
let current = null, leaving = false, creating = false;

watchAuth(user => {
  if (leaving) return;
  if (current && user?.uid !== current) return location.reload(); // changed in another tab
  document.body.classList.toggle('authed', !!user);
  $('login').hidden = !!user;
  $('boot').hidden = !user;
  if (!user || current) return;
  current = user.uid;
  $('who').textContent = user.email;
  store.connect(user.uid, {
    onReady: () => { document.body.classList.add('ready'); $('boot').hidden = true; },
    onStatus: s => {
      if (s === 'denied') { $('boot').hidden = false; $('boot').textContent = 'Could not load your data. Check that the Firestore rules are published, then refresh.'; }
      $('status').textContent = STATUS[s] || '';
    },
  });
}).catch(() => { $('boot').textContent = 'Could not load. Check your internet and refresh.'; });

const attempt = async fn => {
  $('loginErr').textContent = '';
  try { await fn(); } catch (err) { $('loginErr').textContent = MSG[err.code] ?? 'Something went wrong. Try again.'; }
};
$('loginForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements;
  attempt(async () => { await (creating ? signUp : signIn)(f.email.value.trim(), f.password.value); f.password.value = ''; });
});
$('google').addEventListener('click', () => attempt(signInGoogle));
$('toggle').addEventListener('click', () => {
  creating = !creating;
  $('submit').textContent = creating ? 'Create account' : 'Sign in';
  $('toggle').textContent = creating ? 'Have an account? Sign in' : 'New here? Create an account';
  $('loginForm').elements.password.autocomplete = creating ? 'new-password' : 'current-password';
  $('forgot').hidden = creating;
  $('loginErr').textContent = '';
});
$('forgot').addEventListener('click', () => attempt(async () => {
  const email = $('loginForm').elements.email.value.trim();
  if (!email) { $('loginErr').textContent = 'Type your email first.'; return; }
  await resetPassword(email);
  $('loginErr').textContent = 'If that account exists, a reset link was sent.';
}));
$('signout').addEventListener('click', async () => {
  leaving = true;
  const done = await signOut(() => confirm('Some changes have not synced yet. Sign out and lose them?'), () => store.disconnect());
  if (done) location.reload(); else leaving = false;
});
