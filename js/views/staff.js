import { esc } from '../utils.js';

export function renderSetup(root, store) {
  const a = document.activeElement;
  if (root.contains(a) && a.closest('[data-shift]')) return; // don't rebuild while typing in a shift row
  const { staff, shifts } = store.state;
  root.innerHTML = `
  <div class="card"><h2>Shift hours</h2>
    <p class="hint">These are the usual shifts. Pick one when you build a day. You can add more, like a mid shift or weekend hours.</p>
    <div class="shifts">
    ${shifts.map(s => `<div class="shift" data-shift="${s.id}">
      <label class="f">Name<input name="label" value="${esc(s.label)}" maxlength="24"></label>
      <label class="f">Start<input name="start" type="time" value="${s.start}"></label>
      <label class="f">End<input name="end" type="time" value="${s.end}"></label>
      <label class="f sm">Min staff<input name="min" type="number" min="0" max="50" value="${s.min ?? 1}"></label>
      ${shifts.length > 1 ? `<button class="btn danger" data-rmshift="${s.id}" aria-label="Remove ${esc(s.label)}">Remove</button>` : ''}
    </div>`).join('')}
    </div>
    <form class="add shiftadd" data-form="shift"><strong>Add a shift</strong>
      <input name="label" placeholder="Name, like Mid" required maxlength="24" autocomplete="off">
      <input name="start" type="time" value="10:00" required aria-label="Start">
      <input name="end" type="time" value="19:00" required aria-label="End">
      <input name="min" type="number" min="0" max="50" value="1" aria-label="Min staff" class="num">
      <button class="btn">Add shift</button></form>
    <p class="hint">Changing hours only affects new lineups. Days you already saved keep their times. Days below the minimum staff are flagged on the calendar.</p>
  </div>
  <div class="card"><h2>Staff</h2>
    <form class="add" data-form="staff"><input name="name" placeholder="Name" required maxlength="40" autocomplete="off"><input name="role" placeholder="Role (optional)" maxlength="30" autocomplete="off"><button class="btn">Add staff</button></form>
    ${staff.length ? `<ul class="list">${staff.map(s => `<li><span>${esc(s.name)} <span class="role">${esc(s.role || '')}</span></span><button class="btn danger" data-rm="${s.id}">Remove</button></li>`).join('')}</ul>` : '<p class="hint">No staff yet. Add the people you schedule.</p>'}
  </div>`;
}
