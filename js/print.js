import { toKey, addDays, fmtRange, OFF, DOW, SHOP, shiftColor } from './utils.js';
import { groups } from './views/calendar.js';

// US Letter landscape (11 x 8.5 in) at 300 dpi
const W = 3300, H = 2550, M = 110, GAP = 18;
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const C = { espresso: '#2a1810', tan: '#a67c52', tanSoft: '#e9dcc9', teal: '#164a5f', cream: '#f4f0e8' };

const loadLogo = () => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/logo.png'; });

function fit(ctx, text, size, weight, maxW) {
  let s = size;
  ctx.font = `${weight} ${s}px ${SANS}`;
  while (ctx.measureText(text).width > maxW && s > size * 0.62) { s -= 1; ctx.font = `${weight} ${s}px ${SANS}`; }
  while (text.length > 1 && ctx.measureText(text).width > maxW) text = text.slice(0, -1).trimEnd() + '…';
  return text;
}

const colHeight = (gs, f) => gs.reduce((h, g) => h + f * 1.5 + g.names.length * f * 1.3 + f * 0.8, 0);

export async function renderWeekCanvas(store, monday) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);

  // Header
  const logo = await loadLogo(), LS = 190, top = M - 20;
  if (logo) ctx.drawImage(logo, M - 10, top, LS, LS);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.espresso; ctx.font = `bold 100px ${SERIF}`;
  ctx.fillText(SHOP, M + LS + 10, top + 100);
  ctx.fillStyle = C.tan; ctx.font = `bold 50px ${SANS}`;
  ctx.fillText('WEEKLY LINEUP', M + LS + 14, top + 165);
  const sun = addDays(monday, 6);
  const fmt = (d, y) => d.toLocaleDateString('en', { month: 'short', day: 'numeric', ...(y ? { year: 'numeric' } : {}) });
  ctx.textAlign = 'right'; ctx.fillStyle = C.teal; ctx.font = `bold 84px ${SERIF}`;
  ctx.fillText(`${fmt(monday)} to ${fmt(sun, true)}`, W - M, top + 125);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.espresso; ctx.fillRect(M, top + LS + 12, W - 2 * M, 8);
  ctx.fillStyle = C.teal; ctx.fillRect(M, top + LS + 24, W - 2 * M, 8);

  // Grid
  const gy = top + LS + 70, gh = H - M - gy, colW = (W - 2 * M - 6 * GAP) / 7, HEAD = 130, PAD = 24;
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(monday, i); return { d, g: groups(store, toKey(d)) }; });
  let f = 76;
  while (f > 24 && Math.max(...days.map(x => colHeight(x.g, f))) > gh - HEAD - PAD * 2) f -= 2;

  const shifts = store.state.shifts;
  days.forEach(({ d, g }, i) => {
    const x = M + i * (colW + GAP);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, gy, colW, gh, 28); ctx.clip();
    ctx.fillStyle = '#fffdf8'; ctx.fillRect(x, gy, colW, gh);
    ctx.fillStyle = C.espresso; ctx.fillRect(x, gy, colW, HEAD);
    ctx.restore();
    ctx.lineWidth = 6; ctx.strokeStyle = C.espresso;
    ctx.beginPath(); ctx.roundRect(x, gy, colW, gh, 28); ctx.stroke();

    ctx.fillStyle = C.cream; ctx.font = `bold 64px ${SERIF}`;
    ctx.fillText(DOW[i], x + PAD, gy + 84);
    ctx.textAlign = 'right'; ctx.fillStyle = C.tanSoft; ctx.font = `bold 46px ${SANS}`;
    ctx.fillText(fmt(d), x + colW - PAD, gy + 82);
    ctx.textAlign = 'left';

    let y = gy + HEAD + PAD;
    if (!g.length) {
      ctx.fillStyle = '#9a9186'; ctx.font = `italic ${f * 0.85}px ${SANS}`;
      ctx.fillText('No lineup', x + PAD, y + f);
    }
    for (const grp of g) {
      const col = shiftColor(shifts, grp.shiftId), off = grp.shiftId === OFF;
      const label = off ? 'Off' : fmtRange(grp.start, grp.end);
      const ph = f * 1.2, maxW = colW - PAD * 2;
      const txt = fit(ctx, label, f * 0.82, 'bold', maxW - 28);
      const pw = Math.min(maxW, ctx.measureText(txt).width + 28);
      ctx.fillStyle = col.bg; ctx.beginPath(); ctx.roundRect(x + PAD, y, pw, ph, ph / 2.6); ctx.fill();
      ctx.fillStyle = col.fg; ctx.textBaseline = 'middle';
      ctx.fillText(txt, x + PAD + 14, y + ph / 2 + 2);
      ctx.textBaseline = 'alphabetic';
      y += ph + f * 0.3;
      for (const n of grp.names) {
        ctx.fillStyle = off ? '#6b655c' : C.espresso;
        ctx.fillText(fit(ctx, n, f, '', maxW), x + PAD, y + f * 0.95);
        y += f * 1.3;
      }
      y += f * 0.8;
    }
  });
  return cv;
}

export async function savePng(store, monday) {
  const cv = await renderWeekCanvas(store, monday);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `lineup-${toKey(monday)}.png`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

export async function printWeek(store, monday) {
  const cv = await renderWeekCanvas(store, monday);
  let img = document.getElementById('printSheet');
  if (!img) { img = document.createElement('img'); img.id = 'printSheet'; img.alt = 'Weekly lineup'; document.body.append(img); }
  img.src = cv.toDataURL('image/png');
  await img.decode();
  window.print();
}
