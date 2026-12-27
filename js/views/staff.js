import { esc, staffColor } from '../utils.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function renderSetup(root, store) {
  const a = document.activeElement;
  if (root.contains(a) && a.matches('input,select') && a.closest('[data-shift],[data-leg],[data-staff],[data-branch],[data-loc]')) return; // don't rebuild while typing in a row
  const st = store.state, { staff, shifts, legend } = st;
  const branch = store.currentBranch();
  root.innerHTML = `
  <div class="card"><h2>Branch and locations</h2>
    <p class="hint">You are editing the branch picked at the top. Each branch has its own lineup. Staff and shift hours are shared.</p>
    <label class="f" data-branch>Branch name<input name="branchName" value="${esc(branch.name)}" maxlength="40"></label>
    <ul class="list">${branch.locations.map(l => `<li data-loc="${l.id}"><span class="who"><input name="locName" value="${esc(l.name)}" maxlength="30" aria-label="Location name"></span><button class="btn danger" data-rmloc="${l.id}">Remove</button></li>`).join('')}</ul>
    <form class="add" data-form="loc"><input name="label" placeholder="Location, like Kitchen or Bar" required maxlength="30" autocomplete="off"><button class="btn">Add location</button></form>
    <form class="add" data-form="branch"><input name="label" placeholder="New branch name" required maxlength="40" autocomplete="off"><button class="btn">Add branch</button></form>
    ${branch.id === 'main' ? '' : '<button class="btn danger" data-rmbranch="1">Delete this branch</button>'}
  </div>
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
  <div class="card"><h2>Calendar marks</h2>
    <p class="hint">Color marks show behind the date number. Name what each color means, then pick it when you edit a day.</p>
    <div class="legs">${legend.map(l => `<div class="leg" data-leg="${l.id}"><input type="color" name="color" value="${l.color}" aria-label="Color"><input name="label" value="${esc(l.label)}" placeholder="What this color means" maxlength="24"></div>`).join('')}</div>
    <label class="f closedrow">Regular closed day<select name="closedDow"><option value="-1">No regular closed day</option>${DAYS.map((d, i) => `<option value="${i}" ${st.closedDow === i ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    <p class="hint">That weekday shows CLOSED on the calendar. You can still open a single day when you edit it.</p>
  </div>
  <div class="card"><h2>Staff</h2>
    <form class="add" data-form="staff"><input name="name" placeholder="Name" required maxlength="40" autocomplete="off"><input name="role" placeholder="Roles, like Barista, Cashier" maxlength="80" autocomplete="off"><button class="btn">Add staff</button></form>
    ${staff.length ? `<ul class="list">${staff.map(s => `<li data-staff="${s.id}"><span class="who"><input type="color" data-color="${s.id}" value="${staffColor(st, s)}" aria-label="Color for ${esc(s.name)}"><input name="name" value="${esc(s.name)}" maxlength="40" aria-label="Name"><input name="role" value="${esc(s.role || '')}" maxlength="80" placeholder="Roles, like Barista, Cashier" aria-label="Roles"></span><button class="btn danger" data-rm="${s.id}">Remove</button></li>`).join('')}</ul><p class="hint">The color is how each person's name shows on the calendar and print.</p>` : '<p class="hint">No staff yet. Add the people you schedule.</p>'}
  </div>`;
}
