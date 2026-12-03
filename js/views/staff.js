import { esc } from '../utils.js';

export function renderSetup(root, store) {
  if (root.contains(document.activeElement) && ['time', 'number'].includes(document.activeElement.type)) return;
  const { staff, shifts } = store.state;
  root.innerHTML = `
  <div class="card"><h2>Staff</h2>
    <form class="add"><input name="name" placeholder="Name" required maxlength="40" autocomplete="off"><input name="role" placeholder="Role (optional)" maxlength="30" autocomplete="off"><button class="btn">Add staff</button></form>
    ${staff.length ? `<ul class="list">${staff.map(s => `<li><span>${esc(s.name)} <span class="role">${esc(s.role || '')}</span></span><button class="btn danger" data-rm="${s.id}">Remove</button></li>`).join('')}</ul>` : '<p class="hint">No staff yet. Add the people you schedule.</p>'}
  </div>
  <div class="card"><h2>Default shifts</h2>
    ${shifts.map(s => `<div class="shift" data-shift="${s.id}"><strong>${esc(s.label)}</strong>
      <input type="time" value="${s.start}" aria-label="${esc(s.label)} start"> to
      <input type="time" value="${s.end}" aria-label="${esc(s.label)} end">
      <label>Min staff <input type="number" min="0" max="50" value="${s.min ?? 1}"></label></div>`).join('')}
    <p class="hint">Times apply to new lineups; saved days keep the times they were built with. Days below the minimum are flagged on the calendar.</p>
  </div>`;
}
