// v10: images to share (result and invitation), drawn on a canvas in the colours and emoji of the theme.
// Nothing is stored: the image is made on the device and shared or downloaded from there.

const W = 1080;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

function background(ctx, w, hgt, theme) {
  const g = ctx.createLinearGradient(0, 0, w * 0.6, hgt);
  g.addColorStop(0, theme.bg || '#14213d');
  g.addColorStop(1, theme.bg2 || '#1d2d50');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, hgt);
  const deco = (theme.deco || []).slice(0, 5);
  if (!deco.length) return;
  const spots = [[60, 80], [w - 70, 90], [70, hgt - 150], [w - 80, hgt - 160], [w / 2, 50]];
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.font = `64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  spots.forEach(([x, y], i) => ctx.fillText(deco[i % deco.length], x, y));
  ctx.restore();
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
  ctx.font = `bold 32px Georgia, serif`;
  const text = 'Mr Pubquiz' + (extra ? ' · ' + extra : '');
  const tw = ctx.measureText(text).width;
  const size = 52;
  const x = (W - (size + 14 + tw)) / 2;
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
  const meIdx = me ? rows.indexOf(me) : -1;
  const ownLine = mode === 'player' && me && meIdx >= 3 && me !== lantern;
  const rowH = 64;
  const listH = mode === 'full' ? rest.length * rowH + 30 : 0;
  const hgt = Math.max(W, 700 + listH + (mode === 'full' ? 170 : 0));
  const c = document.createElement('canvas');
  c.width = W; c.height = hgt;
  const ctx = c.getContext('2d');
  background(ctx, W, hgt, theme);
  text(ctx, [String(title || '').toUpperCase(), date].filter(Boolean).join(' · '), W / 2, 110, `500 30px ${FONT}`, '#ffffffd0');
  text(ctx, t.result, W / 2, 180, `bold 56px ${FONT}`);
  // Podium: 2 left, 1 middle, 3 right.
  const cols = [[1, '#c0c7d1', 240, '🥈'], [0, '#f5c542', 320, '🥇'], [2, '#cd7f32', 190, '🥉']];
  const bw = 270, gap = 24, base = 600;
  const x0 = (W - (bw * 3 + gap * 2)) / 2;
  cols.forEach(([i, col, bh, medal], k) => {
    const row = rows[i];
    if (!row) return;
    const x = x0 + k * (bw + gap);
    ctx.fillStyle = col;
    roundRect(ctx, x, base - bh, bw, bh + 20, 18);
    ctx.fill();
    text(ctx, medal, x + bw / 2, base - bh + 58, `44px ${FONT}`, '#3e2723');
    ctx.font = `bold 36px ${FONT}`;
    text(ctx, fit(ctx, row.name, bw - 24), x + bw / 2, base - bh + 108, `bold 36px ${FONT}`, '#2b1d16');
    text(ctx, String(row.score), x + bw / 2, base - bh + 150, `bold 30px ${FONT}`, '#2b1d16b0');
  });
  ctx.fillStyle = '#00000033';
  ctx.fillRect(x0 - 10, base + 20, bw * 3 + gap * 2 + 20, 4);
  let y = base + 60;
  const pill = (s, bg, color) => {
    ctx.fillStyle = bg;
    roundRect(ctx, 150, y, W - 300, 84, 20);
    ctx.fill();
    ctx.font = `500 36px ${FONT}`;
    text(ctx, fit(ctx, s, W - 360), W / 2, y + 55, `500 36px ${FONT}`, color);
    y += 104;
  };
  if (mode === 'full') {
    ctx.textBaseline = 'alphabetic';
    rest.forEach((row, k) => {
      const yy = y + k * rowH;
      const isL = row === lantern;
      if (isL) { ctx.fillStyle = '#e6394650'; roundRect(ctx, 170, yy, W - 340, rowH - 6, 14); ctx.fill(); }
      else { ctx.fillStyle = '#ffffff22'; ctx.fillRect(170, yy + rowH - 4, W - 340, 2); }
      ctx.font = `36px ${FONT}`;
      text(ctx, fit(ctx, `${isL ? '🏮 ' : ''}${row.rank}. ${row.name}`, W - 560), 195, yy + 44, `36px ${FONT}`, isL ? '#ffc2c6' : '#ffffff', 'left');
      text(ctx, String(row.score), W - 195, yy + 44, `bold 36px ${FONT}`, isL ? '#ffc2c6' : '#ffffff', 'right');
    });
    y += rest.length * rowH + 30;
  } else {
    if (lantern) pill(`🏮 ${t.lantern}: ${lantern.name}, ${lantern.score} ${t.ptsLong}`, '#e6394640', '#ffc2c6');
    if (ownLine) pill(t.youLine.replace('{rank}', me.rank).replace('{n}', n).replace('{score}', me.score), '#ffffff2e', '#ffffff');
  }
  await brand(ctx, mode === 'full' ? y + 70 : hgt - 70);
  return c;
}

// The invitation: everything is optional except the big line.
export async function inviteImage({ theme = {}, emoji = '🍻', heading, title, when, place, message, link }) {
  const c = document.createElement('canvas');
  c.width = W; c.height = W;
  const ctx = c.getContext('2d');
  background(ctx, W, W, theme);
  const accent = theme.accent || '#fca311';
  const parts = [];
  parts.push({ h: 170, draw: y => text(ctx, emoji, W / 2, y + 140, `130px ${FONT}`) });
  ctx.font = `bold 70px ${FONT}`;
  const head = lines(ctx, heading, W - 160);
  head.forEach(l => parts.push({ h: 84, draw: y => text(ctx, l, W / 2, y + 70, `bold 70px ${FONT}`) }));
  if (title) {
    ctx.font = `italic 600 44px ${FONT}`;
    lines(ctx, `“${title}”`, W - 200).slice(0, 2).forEach((l, i) => parts.push({ h: i ? 54 : 74, draw: y => text(ctx, l, W / 2, y + (i ? 46 : 66), `italic 600 44px ${FONT}`, '#ffffffe0') }));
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
