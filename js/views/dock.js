import { dayLabel, startOfWeek, toKey, esc } from '../utils.js';
let timer;
export function toast(message, undo) {
  const el = document.getElementById('toast');
  el.textContent = message;
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Undo';
    b.onclick = () => { undo(); el.hidden = true; };
    el.append(b);
  }
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { el.hidden = true; }, 7000);
}

export function renderClipbar(ui, sched) {
  const el = document.getElementById('clipbar'), c = ui.clip;
  el.hidden = !c || sched.hidden;
  sched.classList.toggle('pasting', c?.type === 'day');
  if (!c) return;
  const label = esc(dayLabel(c.from)), week = ui.mode === 'week';
  const here = week && toKey(startOfWeek(ui.cursor)) !== c.from;
  el.innerHTML = (c.type === 'day'
    ? `<span>Copied <b>${label}</b>. Tap any day to paste.</span>`
    : `<span>Copied week of <b>${label}</b>. ${week ? 'Go to another week to paste.' : 'Switch to Week view to paste.'}</span>${here ? '<button data-x="paste">Paste here</button>' : ''}`)
    + '<button data-x="done">Done</button>';
}
