import { fmtRange, esc, OFF, isClosed, staffColor } from '../utils.js';
import { missingShifts } from './calendar.js';

export function openLineup(store, key, dlg, { onCopy, onClear }) {
  const { staff, shifts, schedule, legend, days } = store.state;
  const meta = days[key] || {};
  const closed0 = isClosed(store.state, key);
  const closedDefault = isClosed({ days: {}, closedDow: store.state.closedDow }, key);
  const cur = new Map((schedule[key] || []).map(e => [e.staffId, e]));
  const date = new Date(key + 'T00:00').toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' });

  const rows = staff.map(s => {
    const e = cur.get(s.id);
    const sid = e ? e.shiftId : shifts[0].id;
    const base = shifts.find(x => x.id === sid) || shifts[0];
    const st = e?.start || base.start, en = e?.end || base.end;
    const opt = (v, t) => `<option value="${v}" ${sid === v ? 'selected' : ''}>${t}</option>`;
    return `<div class="row${e ? ' on' : ''}" data-id="${s.id}">
      <label><input type="checkbox" ${e ? 'checked' : ''}><span><span style="color:${staffColor(store.state, s)}">${esc(s.name)}</span> <span class="role">${esc(s.role || '')}</span></span></label>
      <select aria-label="Shift for ${esc(s.name)}">${shifts.map(x => opt(x.id, `${esc(x.label)} (${fmtRange(x.start, x.end)})`)).join('')}${opt('custom', 'Custom')}${opt(OFF, 'Day off')}</select>
      <span class="cust" ${sid === 'custom' ? '' : 'hidden'}><input type="time" value="${st}"> to <input type="time" value="${en}"></span></div>`;
  }).join('');

  dlg.innerHTML = `<div class="dlg"><h2>${date}</h2>
    <div class="opts">
      <label class="chk"><input type="checkbox" id="closed" ${closed0 ? 'checked' : ''}>Closed <span class="hint">(no lineup)</span></label>
      <label class="chk"><input type="checkbox" id="crossed" ${meta.crossed ? 'checked' : ''}>Cross out date</label>
      <div class="marks" role="radiogroup" aria-label="Color mark"><span class="mlabel">Color mark</span>
        <label class="sw"><input type="radio" name="mark" value="" ${!meta.mark ? 'checked' : ''}><span>None</span></label>
        ${legend.map(l => `<label class="sw"><input type="radio" name="mark" value="${l.id}" ${meta.mark === l.id ? 'checked' : ''}><span><i style="background:${l.color}"></i>${esc(l.label || 'Color')}</span></label>`).join('')}
      </div>
    </div>
    <div id="lineupBody">
      ${staff.length ? `<p class="hint">Check the people working. Pick a shift or set custom hours.</p><button class="linkbtn" data-x="all">Select all</button><p class="warnline" id="warn" hidden></p><div class="rows">${rows}</div>` : '<p>Add staff in Staff &amp; shifts to build a lineup.</p>'}
    </div>
    <div class="acts"><button class="btn alt" data-x="cancel">Cancel</button>
    <button class="btn danger" data-x="clear">Clear day</button><button class="btn alt" data-x="copy">Save &amp; copy</button><button class="btn" data-x="save">Save</button></div></div>`;

  const $ = s => dlg.querySelector(s);
  const collect = () => [...dlg.querySelectorAll('.row')].filter(r => r.querySelector('[type=checkbox]').checked).map(row => {
    const sid = row.querySelector('select').value;
    let start = '', end = '';
    if (sid === 'custom') [start, end] = [...row.querySelectorAll('.cust input')].map(i => i.value);
    else if (sid !== OFF) { const sh = shifts.find(s => s.id === sid); start = sh.start; end = sh.end; }
    return { staffId: row.dataset.id, shiftId: sid, start, end };
  });
  const warn = () => {
    const w = $('#warn'); if (!w) return;
    const miss = $('#closed').checked ? [] : missingShifts({ shifts, schedule: { [key]: collect() } }, key);
    w.hidden = !miss.length; w.textContent = miss.length ? `Below minimum staff: ${miss.join(', ')}` : '';
  };
  const syncClosed = () => { $('#lineupBody').hidden = $('#closed').checked; warn(); };

  dlg.onchange = e => {
    if (e.target.id === 'closed') return syncClosed();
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
    if (x === 'save' || x === 'copy') {
      const closed = $('#closed').checked;
      const entries = closed ? [] : collect();
      if (entries.some(en => en.shiftId !== OFF && (!en.start || !en.end))) return;
      const m = { crossed: $('#crossed').checked, mark: dlg.querySelector('[name=mark]:checked')?.value || '' };
      if (closed !== closedDefault) m.closed = closed;
      store.setDay(key, entries, m);
    }
    dlg.close();
    if (x === 'copy') onCopy(key);
    if (x === 'clear') onClear(store.clearDay(key));
  };
  syncClosed();
  dlg.showModal();
}
