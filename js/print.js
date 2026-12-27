import { toKey, addDays, startOfWeek, monthGrid, monthKey, fmtRange, OFF, DOW, SHOP, shiftColor, isClosed } from './utils.js';
import { groups, dayLines } from './views/calendar.js';

// US Letter landscape (11 x 8.5 in) at 300 dpi
const W = 3300, H = 2550, M = 110, GAP = 18;
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const C = { espresso: '#2a1810', tan: '#a67c52', tanSoft: '#e9dcc9', teal: '#164a5f', cream: '#f4f0e8', red: '#9b2c20' };

const branchName = store => store.state.branches.length > 1 ? store.currentBranch().name : '';
const loadLogo = () => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/logo.png'; });

function fit(ctx, text, size, weight, maxW, family = SANS) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > size * 0.6) { s -= 1; ctx.font = `${weight} ${s}px ${family}`; }
  while (text.length > 1 && ctx.measureText(text).width > maxW) text = text.slice(0, -1).trimEnd() + '…';
  return text;
}

function newCanvas() {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  return { cv, ctx };
}

// Thick gray slash from the top left corner to the bottom right corner, like a pen stroke.
function cross(ctx, x, y, w, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(60,60,60,.6)'; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 14, y + 14); ctx.lineTo(x + w - 14, y + h - 14); ctx.stroke();
  ctx.restore();
}

function closedText(ctx, cx, cy, size) {
  ctx.save();
  ctx.fillStyle = C.red; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${size}px ${HAND}`;
  ctx.fillText('CLOSED', cx, cy);
  ctx.restore();
}

// ---------- Week ----------
async function weekCanvas(store, monday) {
  const { cv, ctx } = newCanvas(), st = store.state;
  const logo = await loadLogo(), LS = 190, top = M - 20;
  if (logo) ctx.drawImage(logo, M - 10, top, LS, LS);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.espresso; ctx.font = `bold 100px ${SERIF}`;
  ctx.fillText(SHOP, M + LS + 10, top + 100);
  ctx.fillStyle = C.tan; ctx.font = `bold 50px ${SANS}`;
  ctx.fillText(['WEEKLY LINEUP', branchName(store).toUpperCase()].filter(Boolean).join(' - '), M + LS + 14, top + 165);
  const sun = addDays(monday, 6);
  const fmt = (d, y) => d.toLocaleDateString('en', { month: 'short', day: 'numeric', ...(y ? { year: 'numeric' } : {}) });
  ctx.textAlign = 'right'; ctx.fillStyle = C.teal; ctx.font = `bold 84px ${SERIF}`;
  ctx.fillText(`${fmt(monday)} to ${fmt(sun, true)}`, W - M, top + 125);
  ctx.textAlign = 'left';
  ctx.fillStyle = C.espresso; ctx.fillRect(M, top + LS + 12, W - 2 * M, 8);
  ctx.fillStyle = C.teal; ctx.fillRect(M, top + LS + 24, W - 2 * M, 8);

  const legend = st.legend.filter(l => l.label);
  const LEG = legend.length ? 80 : 0;
  const gy = top + LS + 70, gh = H - M - gy - LEG, colW = (W - 2 * M - 6 * GAP) / 7, HEAD = 130, PAD = 24;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i), key = toKey(d);
    return { d, key, g: groups(store, key), closed: isClosed(st, key), meta: st.days[key] || {} };
  });
  const colHeight = (gs, f) => gs.reduce((h, g, i) => h + (g.loc && g.at !== gs[i - 1]?.at ? f * 1.3 : 0) + f * 1.5 + g.names.length * f * 1.3 + f * 0.8, 0);
  let f = 76;
  while (f > 24 && Math.max(...days.map(x => x.closed ? 0 : colHeight(x.g, f))) > gh - HEAD - PAD * 2) f -= 2;

  days.forEach(({ d, g, closed, meta }, i) => {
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
    // date, with a color mark behind it
    const mk = st.legend.find(l => l.id === meta.mark);
    ctx.font = `bold 46px ${SANS}`;
    const dt = fmt(d), tw = ctx.measureText(dt).width, tx = x + colW - PAD;
    if (mk) { ctx.fillStyle = mk.color; ctx.beginPath(); ctx.roundRect(tx - tw - 16, gy + 30, tw + 32, 64, 32); ctx.fill(); }
    ctx.textAlign = 'right'; ctx.fillStyle = mk ? C.espresso : C.tanSoft;
    ctx.fillText(dt, tx, gy + 82);
    ctx.textAlign = 'left';

    let y = gy + HEAD + PAD;
    if (closed) closedText(ctx, x + colW / 2, gy + HEAD + 120, Math.min(80, colW / 4.6));
    else if (!g.length) {
      ctx.fillStyle = '#9a9186'; ctx.font = `italic ${f * 0.85}px ${SANS}`;
      ctx.fillText('No lineup', x + PAD, y + f);
    }
    if (!closed) for (const [j, grp] of g.entries()) {
      if (grp.loc && grp.at !== g[j - 1]?.at) {
        ctx.fillStyle = C.espresso;
        ctx.fillText(fit(ctx, grp.loc.toUpperCase(), f * 0.95, 'bold', colW - PAD * 2), x + PAD, y + f * 0.9);
        y += f * 1.3;
      }
      const col = shiftColor(st.shifts, grp.shiftId), off = grp.shiftId === OFF;
      const label = off ? 'Off' : `${grp.label} ${fmtRange(grp.start, grp.end)}`;
      const ph = f * 1.2, maxW = colW - PAD * 2;
      const txt = fit(ctx, label, f * 0.82, 'bold', maxW - 28);
      const pw = Math.min(maxW, ctx.measureText(txt).width + 28);
      ctx.fillStyle = col.bg; ctx.beginPath(); ctx.roundRect(x + PAD, y, pw, ph, ph / 2.6); ctx.fill();
      ctx.fillStyle = col.fg; ctx.textBaseline = 'middle';
      ctx.fillText(txt, x + PAD + 14, y + ph / 2 + 2);
      ctx.textBaseline = 'alphabetic';
      y += ph + f * 0.3;
      for (const n of grp.names) {
        // Shrink name and role together so both fit on one line.
        ctx.font = `${f}px ${SANS}`;
        let width = ctx.measureText(n.n).width;
        if (n.r) { ctx.font = `${f * 0.65}px ${SANS}`; width += ctx.measureText(n.r).width + f * 0.25; }
        const k = Math.max(0.6, Math.min(1, maxW / width));
        ctx.fillStyle = off ? '#8a847b' : n.c;
        const name = fit(ctx, n.n, f * k, '', maxW);
        ctx.fillText(name, x + PAD, y + f * 0.95);
        const used = ctx.measureText(name).width + f * 0.25 * k;
        if (n.r && maxW - used > f) {
          ctx.fillStyle = '#8a847b';
          ctx.fillText(fit(ctx, n.r, f * 0.65 * k, '', maxW - used), x + PAD + used, y + f * 0.95);
        }
        y += f * 1.3;
      }
      y += f * 0.8;
    }
    if (meta.crossed) cross(ctx, x, gy, colW, gh);
  });

  if (legend.length) {
    let lx = M; const ly = H - M - 20;
    ctx.font = `bold 40px ${SANS}`; ctx.textBaseline = 'middle';
    for (const l of legend) {
      ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(lx + 20, ly, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.espresso; ctx.fillText(l.label, lx + 52, ly + 2);
      lx += 52 + ctx.measureText(l.label).width + 50;
    }
    ctx.textBaseline = 'alphabetic';
  }
  return cv;
}

// ---------- Month ----------
function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + word : word;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

async function monthCanvas(store, cursor) {
  const { cv, ctx } = newCanvas(), st = store.state;
  const logo = await loadLogo(), LS = 170, top = M - 10;
  if (logo) ctx.drawImage(logo, M - 10, top, LS, LS);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.espresso; ctx.font = `bold 170px ${SERIF}`;
  ctx.fillText(cursor.toLocaleDateString('en', { month: 'long' }), M + LS + 20, top + 140);
  ctx.fillStyle = C.tan; ctx.font = `bold 40px ${SANS}`;
  ctx.fillText([SHOP, branchName(store)].filter(Boolean).join(' - ').toUpperCase(), M + LS + 26, top + 200);
  ctx.textAlign = 'right'; ctx.fillStyle = '#dedede'; ctx.font = `bold 150px ${SERIF}`;
  ctx.fillText(String(cursor.getFullYear()), W - M, top + 140);
  ctx.textAlign = 'left';

  // Grid
  const grid = monthGrid(cursor), rows = grid.length / 7;
  const gx = M, gy = top + LS + 50, gridW = 2290, DH = 80;
  const cw = gridW / 7, ch = (H - M - gy - DH) / rows;
  ctx.fillStyle = '#e6e6e6'; ctx.fillRect(gx, gy, gridW, DH);
  ctx.fillStyle = C.espresso; ctx.font = `bold 38px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  DOW.forEach((n, i) => ctx.fillText(n.toUpperCase(), gx + cw * i + cw / 2, gy + DH / 2 + 2));
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  const inMonth = grid.map(d => d.getMonth() === cursor.getMonth());
  const lines = grid.map((d, i) => inMonth[i] && !isClosed(st, toKey(d)) ? dayLines(store, toKey(d)) : []);
  const NUM = 62, maxLines = Math.max(1, ...lines.map(l => l.length));
  let f = 46;
  while (f > 20 && NUM + maxLines * f * 1.2 + 10 > ch) f -= 1;

  grid.forEach((d, i) => {
    const x = gx + (i % 7) * cw, y = gy + DH + Math.floor(i / 7) * ch, key = toKey(d);
    ctx.strokeStyle = '#bdbdbd'; ctx.lineWidth = 3; ctx.strokeRect(x, y, cw, ch);
    if (!inMonth[i]) return;
    const meta = st.days[key] || {}, mk = st.legend.find(l => l.id === meta.mark);
    // date number, with a color mark behind it
    const nx = x + cw - 44, ny = y + 40;
    if (mk) { ctx.fillStyle = mk.color; ctx.beginPath(); ctx.arc(nx, ny - 2, 30, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = C.espresso; ctx.font = `42px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(d.getDate()), nx, ny); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (isClosed(st, key)) closedText(ctx, x + cw / 2, y + ch / 2 + 20, Math.min(64, cw / 4.4));
    let ly = y + NUM;
    for (const r of lines[i]) {
      // If the line is too long, abbreviate the role so the shift time stays visible.
      ctx.font = `${f * 0.6}px ${SANS}`;
      let role = r.role, text = r.text;
      while (role && ctx.measureText(text).width > cw - 24) { role = role.slice(0, -1).trimEnd(); text = r.line(role && role + '.'); }
      ctx.fillStyle = r.off ? '#8a847b' : r.color;
      ctx.fillText(fit(ctx, text, f, r.header ? 'bold' : '', cw - 24), x + 12, ly + f * 0.9);
      ly += f * 1.2;
    }
    if (meta.crossed) cross(ctx, x, y, cw, ch);
  });

  // Side panel: to do, notes, legend
  const sx = gx + gridW + 40, sw = W - M - sx, SH = 70, n = st.monthNotes[monthKey(cursor)] || {};
  const legend = st.legend.filter(l => l.label);
  const avail = H - M - gy, LEGH = legend.length ? SH + 40 + legend.length * 66 + 20 : 0;
  const todoH = Math.round((avail - LEGH - 2 * SH - 40) * 0.38), noteH = avail - LEGH - 2 * SH - 40 - todoH;
  const panel = (title, text, y, h) => {
    ctx.fillStyle = '#e6e6e6'; ctx.fillRect(sx, y, sw, SH);
    ctx.fillStyle = C.espresso; ctx.font = `38px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillText(title, sx + 18, y + SH / 2 + 2); ctx.textBaseline = 'alphabetic';
    const ty = y + SH, LH = 64;
    ctx.save(); ctx.beginPath(); ctx.rect(sx, ty, sw, h); ctx.clip();
    ctx.strokeStyle = '#d4d4d4'; ctx.lineWidth = 3;
    for (let ly = ty + LH; ly <= ty + h; ly += LH) { ctx.beginPath(); ctx.moveTo(sx, ly); ctx.lineTo(sx + sw, ly); ctx.stroke(); }
    ctx.fillStyle = C.teal; ctx.font = `38px ${SANS}`;
    wrapLines(ctx, text, sw - 36).forEach((ln, i) => ctx.fillText(ln, sx + 18, ty + LH * (i + 1) - 16));
    ctx.restore();
  };
  panel('TO DO LIST:', n.todo, gy, todoH);
  panel('NOTES:', n.notes, gy + SH + todoH + 40, noteH);
  if (legend.length) {
    const ly0 = gy + 2 * SH + todoH + noteH + 80;
    ctx.fillStyle = '#e6e6e6'; ctx.fillRect(sx, ly0, sw, SH);
    ctx.fillStyle = C.espresso; ctx.font = `38px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillText('LEGEND:', sx + 18, ly0 + SH / 2 + 2);
    legend.forEach((l, i) => {
      const yy = ly0 + SH + 50 + i * 66;
      ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(sx + 40, yy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.espresso; ctx.font = `38px ${SANS}`; ctx.fillText(fit(ctx, l.label, 38, '', sw - 110), sx + 82, yy + 2);
    });
    ctx.textBaseline = 'alphabetic';
  }
  return cv;
}

// ---------- Output ----------
const build = async (store, ui) => ui.mode === 'month'
  ? { cv: await monthCanvas(store, ui.cursor), name: `lineup-${monthKey(ui.cursor)}.png` }
  : (m => ({ cv: null, m, name: `lineup-${toKey(m)}.png` }))(startOfWeek(ui.cursor));

async function render(store, ui) {
  const b = await build(store, ui);
  if (!b.cv) b.cv = await weekCanvas(store, b.m);
  return b;
}

export async function savePng(store, ui) {
  const { cv, name } = await render(store, ui);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

export async function printSheet(store, ui) {
  const { cv } = await render(store, ui);
  let img = document.getElementById('printSheet');
  if (!img) { img = document.createElement('img'); img.id = 'printSheet'; img.alt = 'Lineup'; document.body.append(img); }
  img.src = cv.toDataURL('image/png');
  await img.decode();
  window.print();
}
