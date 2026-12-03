import { fmtRange, esc, OFF } from '../utils.js';
import { missingShifts } from './calendar.js';

export function openLineup(store, key, dlg) {
  const { staff, shifts, schedule } = store.state;
  const cur = new Map((schedule[key] || []).map(e => [e.staffId, e]));
  const date = new Date(key + 'T00:00').toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });

  const rows = staff.map(s => {
    const e = cur.get(s.id);
    const sid = e ? e.shiftId : shifts[0].id;
    const base = shifts.find(x => x.id === sid) || shifts[0];
    const st = e?.start || base.start, en = e?.end || base.end;
    const opt = (v, t) => `<option value="${v}" ${sid === v ? 'selected' : ''}>${t}</option>`;
    return `<div class="row${e ? ' on' : ''}" data-id="${s.id}">
      <label><input type="checkbox" ${e ? 'checked' : ''}><span>${esc(s.name)} <span class="role">${esc(s.role || '')}</span></span></label>
      <select aria-label="Shift for ${esc(s.name)}">${shifts.map(x => opt(x.id, `${esc(x.label)} (${fmtRange(x.start, x.end)})`)).join('')}${opt('custom', 'Custom')}${opt(OFF, 'Day off')}</select>
      <span class="cust" ${sid === 'custom' ? '' : 'hidden'}><input type="time" value="${st}"> to <input type="time" value="${en}"></span></div>`;
  }).join('');

  dlg.innerHTML = `<div class="dlg"><h2>${date}</h2>
    ${staff.length ? `<p class="hint">Check the people working. Pick a shift or set custom hours.</p><button class="linkbtn" data-x="all">Select all</button><p class="warnline" id="warn" hidden></p><div class="rows">${rows}</div>` : '<p>Add staff in Staff &amp; shifts first.</p>'}
    <div class="acts"><button class="btn alt" data-x="cancel">Cancel</button>
    ${staff.length ? '<button class="btn danger" data-x="clear">Clear day</button><button class="btn" data-x="save">Save lineup</button>' : ''}</div></div>`;

  const collect = () => [...dlg.querySelectorAll('.row')].filter(r => r.querySelector('[type=checkbox]').checked).map(row => {
    const sid = row.querySelector('select').value;
    let start = '', end = '';
    if (sid === 'custom') [start, end] = [...row.querySelectorAll('.cust input')].map(i => i.value);
    else if (sid !== OFF) { const sh = shifts.find(s => s.id === sid); start = sh.start; end = sh.end; }
    return { staffId: row.dataset.id, shiftId: sid, start, end };
  });
  const warn = () => {
    const w = dlg.querySelector('#warn'); if (!w) return;
    const miss = missingShifts({ shifts, schedule: { [key]: collect() } }, key);
    w.hidden = !miss.length; w.textContent = miss.length ? `Below minimum staff: ${miss.join(', ')}` : '';
  };

  dlg.onchange = e => {
    const row = e.target.closest('.row'); if (!row) return;
    const box = row.querySelector('[type=checkbox]'), sel = row.querySelector('select');
    if (e.target === sel) box.checked = true;
    row.classList.toggle('on', box.checked);
    row.querySelector('.cust').hidden = sel.value !== 'custom';
    warn();
  };
  dlg.onclick = async e => {
    const x = e.target.dataset.x; if (!x) return;
    if (x === 'all') {
      const boxes = [...dlg.querySelectorAll('.row [type=checkbox]')], on = !boxes.every(b => b.checked);
      boxes.forEach(b => { b.checked = on; b.closest('.row').classList.toggle('on', on); });
      e.target.textContent = on ? 'Select none' : 'Select all';
      return warn();
    }
    if (x === 'save') {
      const entries = collect();
      if (entries.some(en => en.shiftId !== OFF && (!en.start || !en.end))) return;
      await store.setDay(key, entries);
    } else if (x === 'clear') await store.setDay(key, []);
    dlg.close();
  };
  warn();
  dlg.showModal();
}
