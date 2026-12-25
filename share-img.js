// v10: images to share (result and invitation), drawn on a canvas in the colours and emoji of the theme.
// Nothing is stored: the image is made on the device and shared or downloaded from there.

import { decorSvg } from './decor.js?v=20261225b';

const W = 1080;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

// The background is the decor of the theme, with a soft dark glow so white letters always stand out.
async function background(ctx, w, hgt, theme) {
  const g = ctx.createLinearGradient(0, 0, 0, hgt);
  g.addColorStop(0, theme.bg || '#14213d');
  g.addColorStop(1, theme.bg2 || '#1d2d50');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, hgt);
  const img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(decorSvg(theme, w, hgt)));
  if (img) ctx.drawImage(img, 0, 0, w, hgt);
  const top = ctx.createLinearGradient(0, 0, 0, 420);
  top.addColorStop(0, '#000000a0'); top.addColorStop(1, '#00000000');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, 420);
}
const glow = (ctx, on = true) => { ctx.shadowColor = on ? '#000000b0' : 'transparent'; ctx.shadowBlur = on ? 22 : 0; ctx.shadowOffsetY = on ? 4 : 0; };
// A rounded box around one line of text; returns its width.
function chip(ctx, s, cx, cy, font, bg, color, padX = 26, hgt = 60) {
  ctx.font = font;
  const w = ctx.measureText(s).width + padX * 2;
  glow(ctx, false);
  ctx.fillStyle = bg;
  roundRect(ctx, cx - w / 2, cy - hgt / 2, w, hgt, hgt / 2);
  ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s, cx, cy + 2);
  return w;
}

function lines(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const out = [];
  let cur = '';
  words.forEach(wd => {
    const next = cur ? cur + ' ' + wd : wd;
    if (ctx.measureText(next).width > maxW && cur) { out.push(cur); cur = wd; } else cur = next;
  });
  if (cur) out.push(cur);
  return out;
}

function fit(ctx, text, maxW) {
  let s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}

async function brand(ctx, y, extra = '') {
  const logo = await loadImg('icons/logo-128.png');
  glow(ctx, false);
  ctx.font = `bold 32px Georgia, serif`;
  const text = 'Mr Pubquiz' + (extra ? ' · ' + extra : '');
  const tw = ctx.measureText(text).width;
  const size = 52;
  const x = (W - (size + 14 + tw)) / 2;
  ctx.fillStyle = '#000000a0';
  roundRect(ctx, x - 18, y - 38, size + 14 + tw + 44, 76, 38);
  ctx.fill();
  if (logo) {
    ctx.save();
    roundRect(ctx, x, y - size / 2, size, size, 12);
    ctx.clip();
    ctx.drawImage(logo, x, y - size / 2, size, size);
    ctx.restore();
  }
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.92;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + size + 14, y + 1);
  ctx.globalAlpha = 1;
}

function roundRect(ctx, x, y, w, hgt, rad) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + hgt, rad);
  ctx.arcTo(x + w, y + hgt, x, y + hgt, rad);
  ctx.arcTo(x, y + hgt, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color = '#ffffff', align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

// mode: 'player' (podium, red lantern, own line), 'podium' (podium and red lantern) or 'full' (podium and everyone).
// t: { result, lantern, you, youLine, ptsLong }
export async function resultImage({ title, date, theme = {}, rows, myUid = null, mode = 'podium', t }) {
  const n = rows.length;
  const lantern = n > 3 ? rows[n - 1] : null;
  const rest = mode === 'full' ? rows.slice(3) : [];
  const me = myUid ? rows.find(x => x.uid === myUid) : null;
  const ownLine = mode === 'player' && me && rows.indexOf(me) >= 3 && me !== lantern;
  const two = rest.length > 9;
  const perCol = two ? Math.ceil(rest.length / 2) : rest.length;
  const rowH = 62;
  const listH = rest.length ? perCol * rowH + 40 : 0;
  const hgt = Math.max(1350, 990 + listH + 130);
  const c = document.createElement('canvas');
  c.width = W; c.height = hgt;
  const ctx = c.getContext('2d');
  await background(ctx, W, hgt, theme);
  const accent = theme.accent || '#fca311', ink = theme.accentInk || '#1b1b1f';
  chip(ctx, [t.result, date].filter(Boolean).join(' · '), W / 2, 120, `800 34px ${FONT}`, accent, ink, 34, 68);
  glow(ctx);
  ctx.font = `900 74px ${FONT}`;
  const head = lines(ctx, title, W - 150).slice(0, 2);
  head.forEach((l, i) => { ctx.font = `900 74px ${FONT}`; text(ctx, fit(ctx, l, W - 120), W / 2, 248 + i * 82, `900 74px ${FONT}`); });
  // Podium: 2 left, 1 middle, 3 right.
  const cols = [[1, '#d3d9e2', '#8f99a7', 250], [0, '#ffd75e', '#d9a400', 350], [2, '#dd9048', '#9c5a24', 180]];
  const bw = 286, gap = 14, base = 920;
  const x0 = (W - (bw * 3 + gap * 2)) / 2;
  cols.forEach(([i, c1, c2, bh], k) => {
    const row = rows[i];
    if (!row) return;
    const x = x0 + k * (bw + gap), topY = base - bh, mid = x + bw / 2;
    const g = ctx.createLinearGradient(0, topY, 0, base);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.shadowColor = '#00000070'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, base); ctx.lineTo(x, topY + 24); ctx.arcTo(x, topY, x + 24, topY, 24); ctx.lineTo(x + bw - 24, topY); ctx.arcTo(x + bw, topY, x + bw, topY + 24, 24); ctx.lineTo(x + bw, base);
    ctx.closePath(); ctx.fill();
    glow(ctx, false);
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(x + 24, topY, bw - 48, 4);
    glow(ctx); ctx.shadowBlur = 8;
    text(ctx, String(row.rank ?? i + 1), mid, topY + 122, `900 112px ${FONT}`);
    glow(ctx);
    text(ctx, `${row.score} ${t.ptsLong}`, mid, topY - 26, `700 32px ${FONT}`);
    ctx.font = `800 40px ${FONT}`;
    chip(ctx, (i === 0 ? '🏆 ' : '') + fit(ctx, row.name, bw - (i === 0 ? 110 : 50)), mid, topY - 102, `800 40px ${FONT}`, '#000000b8', '#ffffff', 24, 66);
  });
  let y = base;
  if (rest.length) {
    glow(ctx); ctx.fillStyle = '#fffffff5';
    roundRect(ctx, 80, y, W - 160, listH, 28); ctx.fill(); glow(ctx, false);
    const cw = two ? (W - 160 - 90) / 2 : W - 160 - 60;
    rest.forEach((row, k) => {
      const x = 110 + Math.floor(k / perCol) * (cw + 30), yy = y + 20 + (k % perCol) * rowH;
      const isL = row === lantern;
      if (isL) { ctx.fillStyle = '#ffe3e3'; roundRect(ctx, x - 10, yy + 3, cw + 20, rowH - 6, 14); ctx.fill(); }
      else if ((k + 1) % perCol) { ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x, yy + rowH - 2, cw, 2); }
      ctx.font = `600 34px ${FONT}`;
      text(ctx, fit(ctx, `${row.rank}. ${row.name}${isL ? ' 🏮' : ''}`, cw - 90), x + 4, yy + 43, `600 34px ${FONT}`, '#1b1b1f', 'left');
      text(ctx, String(row.score), x + cw - 4, yy + 43, `800 34px ${FONT}`, '#1b1b1f', 'right');
    });
  } else {
    // Under the podium: your own place and the red lantern.
    y += 76;
    if (ownLine) { ctx.font = `800 38px ${FONT}`; chip(ctx, fit(ctx, t.youLine.replace('{rank}', me.rank).replace('{n}', n).replace('{score}', me.score), W - 240), W / 2, y, `800 38px ${FONT}`, accent, ink, 40, 84); y += 108; }
    if (lantern) { ctx.font = `700 34px ${FONT}`; chip(ctx, fit(ctx, `🏮 ${t.lantern}: ${lantern.name}, ${lantern.score} ${t.ptsLong}`, W - 240), W / 2, y, `700 34px ${FONT}`, '#ffffff', '#b3202f', 36, 76); }
  }
  glow(ctx);
  await brand(ctx, hgt - 66);
  return c;
}

// The invitation: everything is optional except the big line.
export async function inviteImage({ theme = {}, emoji = '🍻', heading, title, when, place, message, link }) {
  const c = document.createElement('canvas');
  c.width = W; c.height = W;
  const ctx = c.getContext('2d');
  await background(ctx, W, W, theme);
  const soft = ctx.createRadialGradient(W / 2, W / 2, 80, W / 2, W / 2, W * 0.62);
  soft.addColorStop(0, '#00000085'); soft.addColorStop(0.6, '#00000050'); soft.addColorStop(1, '#00000000');
  ctx.fillStyle = soft; ctx.fillRect(0, 0, W, W);
  glow(ctx);
  const accent = theme.accent || '#fca311';
  const parts = [];
  parts.push({ h: 170, draw: y => text(ctx, emoji, W / 2, y + 140, `130px ${FONT}`) });
  ctx.font = `bold 70px ${FONT}`;
  const head = lines(ctx, heading, W - 160);
  head.forEach(l => parts.push({ h: 84, draw: y => text(ctx, l, W / 2, y + 70, `bold 70px ${FONT}`) }));
  if (title) {
    ctx.font = `800 62px ${FONT}`;
    lines(ctx, title, W - 180).slice(0, 2).forEach((l, i) => parts.push({ h: i ? 72 : 96, draw: y => text(ctx, l, W / 2, y + (i ? 62 : 84), `800 62px ${FONT}`, accent) }));
  }
  if (when) parts.push({ h: 84, draw: y => { ctx.font = `bold 46px ${FONT}`; text(ctx, fit(ctx, when, W - 160), W / 2, y + 72, `bold 46px ${FONT}`, accent); } });
  if (place) parts.push({ h: 62, draw: y => { ctx.font = `42px ${FONT}`; text(ctx, fit(ctx, '📍 ' + place, W - 160), W / 2, y + 52, `42px ${FONT}`); } });
  if (message) {
    ctx.font = `italic 40px ${FONT}`;
    lines(ctx, `“${message}”`, W - 220).slice(0, 3).forEach((l, i) => parts.push({ h: i ? 52 : 80, draw: y => text(ctx, l, W / 2, y + (i ? 44 : 72), `italic 40px ${FONT}`, '#ffffffe6') }));
  }
  const total = parts.reduce((a, p) => a + p.h, 0);
  let y = Math.max(40, (W - 120 - total) / 2);
  parts.forEach(p => { p.draw(y); y += p.h; });
  await brand(ctx, W - 64, link || '');
  return c;
}

// Share the image (phone: share menu with WhatsApp etc.), otherwise download it. Returns 'shared', 'saved' or ''.
export async function shareCanvas(canvas, filename, shareText) {
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  if (!blob) return '';
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text: shareText }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return ''; }
  }
  downloadBlob(blob, filename);
  return 'saved';
}
export function saveCanvas(canvas, filename) {
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
}
export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
