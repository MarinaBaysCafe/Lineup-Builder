import { esc } from '../utils.js';

export function openSaved(store, monday, dlg, report) {
  const draw = () => {
    const items = store.state.templates.map(t => `<li><span>${esc(t.name)} <span class="role">${Object.keys(t.week).length} days</span></span>
      <span><button class="btn" data-use="${t.id}">Use</button> <button class="btn danger" data-del="${t.id}">Delete</button></span></li>`).join('');
    dlg.innerHTML = `<div class="dlg"><h2>Saved weeks</h2>
      <p class="hint">Save the week on screen, then use it on any other week.</p>
      <form class="add"><input name="label" placeholder="Name, like Regular week" required maxlength="40" autocomplete="off"><button class="btn">Save this week</button></form>
      <p class="err" role="alert"></p>
      ${items ? `<ul class="list">${items}</ul>` : '<p class="hint">Nothing saved yet.</p>'}
      <div class="acts"><button class="btn alt" data-close>Close</button></div></div>`;
  };
  dlg.onsubmit = e => {
    e.preventDefault();
    const name = e.target.elements.label.value.trim();
    const exists = store.state.templates.some(t => t.name.toLowerCase() === name.toLowerCase());
    if (exists && !confirm(`Replace the saved week "${name}"?`)) return;
    if (store.saveTemplate(name, monday)) draw();
    else dlg.querySelector('.err').textContent = 'Enter a name and add a lineup to this week first.';
  };
  dlg.onclick = e => {
    const { use, del, close } = e.target.dataset;
    if (close !== undefined) dlg.close();
    if (del && confirm('Delete this saved week?')) { store.removeTemplate(del); draw(); }
    if (use) {
      const t = store.state.templates.find(x => x.id === use);
      dlg.close();
      if (t) report(store.pasteWeek(t.week, monday), `"${t.name}" applied`, 'Not applied. Days are closed or staff were removed.');
    }
  };
  draw();
  dlg.showModal();
}
