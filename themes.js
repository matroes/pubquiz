import { decorLayer, setDecorMode } from './decor.js?v=20261225a';

// Themes: colours plus a few floating emoji in the background. Used on the TV, the players' phones and in the editor preview.
export const THEMES = [
  { key: 'standaard', nl: 'Standaard', en: 'Default', emoji: '🍻', bg: '#14213d', bg2: '#1d2d50', accent: '#fca311', deco: [] },
  { key: 'kerst', nl: 'Kerst', en: 'Christmas', emoji: '🎄', bg: '#0f3d2e', bg2: '#7a1020', accent: '#f2c94c', deco: ['🎄', '⭐', '❄️', '🎁', '🔔'] },
  { key: 'oudnieuw', nl: 'Oud & Nieuw', en: "New Year's Eve", emoji: '🎆', bg: '#0b0b1e', bg2: '#2a1a4a', accent: '#ffd166', deco: ['🎆', '🥂', '✨', '🎇', '🍾'] },
  { key: 'pasen', nl: 'Pasen', en: 'Easter', emoji: '🐣', bg: '#3f7d5c', bg2: '#a65d9e', accent: '#ffe066', deco: ['🐣', '🥚', '🌷', '🐰', '🌼'] },
  { key: 'sinterklaas', nl: 'Sinterklaas', en: 'Sinterklaas', emoji: '🎁', bg: '#7a0f1c', bg2: '#3d0a10', accent: '#f2c94c', deco: ['🎁', '🐴', '📜', '🍫', '⭐'] },
  { key: 'halloween', nl: 'Halloween', en: 'Halloween', emoji: '🎃', bg: '#1a0b2e', bg2: '#3b1a00', accent: '#ff7518', deco: ['🎃', '👻', '🦇', '🕸️', '🍬'] },
  { key: 'zomer', nl: 'Zomer', en: 'Summer', emoji: '☀️', bg: '#0077b6', bg2: '#00a8c6', accent: '#ffd60a', deco: ['☀️', '🌴', '🍉', '🏖️', '🍦'] },
  { key: 'oranje', nl: 'Oranje', en: 'Orange (Dutch)', emoji: '🦁', bg: '#e85d04', bg2: '#9d2a00', accent: '#ffffff', accentInk: '#c2410c', deco: ['🦁', '🧡', '🇳🇱', '⚽', '🎉'] },
  { key: 'verjaardag', nl: 'Verjaardag', en: 'Birthday', emoji: '🎂', bg: '#5e2a84', bg2: '#d63384', accent: '#ffd166', deco: ['🎂', '🎈', '🎉', '🎁', '🥳'] },
  { key: 'casino', nl: 'Casino', en: 'Casino', emoji: '🎰', bg: '#0b4d2c', bg2: '#062a18', accent: '#d4af37', deco: ['🎰', '🃏', '🎲', '♠️', '💰'] },
  { key: 'carnaval', nl: 'Carnaval', en: 'Carnival', emoji: '🎭', bg: '#b71c1c', bg2: '#1b5e20', accent: '#ffd600', deco: ['🎭', '🎉', '🎺', '🤡', '🎊'] },
  { key: 'valentijn', nl: 'Valentijn', en: "Valentine's", emoji: '❤️', bg: '#8b1e3f', bg2: '#d6336c', accent: '#ffd1dc', deco: ['❤️', '💘', '🌹', '💌', '💕'] },
  { key: 'voetbal', nl: 'Voetbal', en: 'Football', emoji: '⚽', bg: '#1b5e20', bg2: '#2e7d32', accent: '#ffffff', accentInk: '#1b5e20', deco: ['⚽', '🏆', '🥅', '📣', '🧤'] },
  { key: 'bruiloft', nl: 'Bruiloft', en: 'Wedding', emoji: '💍', bg: '#6d597a', bg2: '#b56576', accent: '#f4e1c1', deco: ['💍', '💐', '🥂', '🤍', '🕊️'] },
  { key: 'vrijgezellen', nl: 'Vrijgezellenfeest', en: 'Bachelor(ette) party', emoji: '👑', bg: '#c2185b', bg2: '#4a148c', accent: '#00e5ff', deco: ['🍾', '👑', '💃', '🎉', '🕺'] },
  { key: 'retro', nl: 'Retro', en: 'Retro', emoji: '📼', bg: '#264653', bg2: '#e76f51', accent: '#e9c46a', deco: ['📼', '🕹️', '📻', '🎞️', '☎️'] },
  { key: 'disco', nl: 'Disco', en: 'Disco', emoji: '🪩', bg: '#12005e', bg2: '#7b1fa2', accent: '#00e5ff', deco: ['🪩', '🕺', '💃', '✨', '🎶'] },
  { key: 'bruincafe', nl: 'Bruin café', en: 'Pub', emoji: '🍺', bg: '#3e2723', bg2: '#6d4c41', accent: '#d7a86e', deco: ['🍺', '🎯', '🎲', '🍻', '🧀'] },
];
export const CUSTOM = 'eigen';

const hex = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : null);
function mix(c, other, amount) {
  const a = parseInt(c.slice(1), 16), b = parseInt(other.slice(1), 16);
  const ch = (x, s) => (x >> s) & 255;
  const m = s => Math.round(ch(a, s) * (1 - amount) + ch(b, s) * amount);
  return '#' + ((1 << 24) + (m(16) << 16) + (m(8) << 8) + m(0)).toString(16).slice(1);
}
function luminance(c) {
  const n = parseInt(c.slice(1), 16);
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}

// Turns what is stored with a quiz ({ key } or { key: 'eigen', bg, accent, emoji }) into ready-to-use colours.
export function resolveTheme(spec) {
  const s = spec || {};
  if (s.key === CUSTOM) {
    const bg = hex(s.bg) || '#14213d';
    const accent = hex(s.accent) || '#fca311';
    const emoji = String(s.emoji || '').trim().slice(0, 8);
    // A very light background would make the white header text unreadable, so darken it a bit.
    const safeBg = luminance(bg) > 0.35 ? mix(bg, '#000000', 0.45) : bg;
    return { key: CUSTOM, bg: safeBg, bg2: mix(safeBg, '#000000', 0.35), accent,
      accentInk: luminance(accent) > 0.45 ? '#1b1b1f' : '#ffffff', deco: emoji ? [emoji] : [] };
  }
  const t = THEMES.find(x => x.key === s.key) || THEMES[0];
  return { key: t.key, bg: t.bg, bg2: t.bg2, accent: t.accent, accentInk: t.accentInk || (luminance(t.accent) > 0.45 ? '#1b1b1f' : '#ffffff'), deco: t.deco };
}

export const themeLabel = (spec, lang = 'nl') => {
  if (spec?.key === CUSTOM) return lang === 'nl' ? 'Eigen thema' : 'Custom theme';
  const t = THEMES.find(x => x.key === spec?.key) || THEMES[0];
  return lang === 'nl' ? t.nl : t.en;
};

let current = '';
let decor = null;
let decorMode = null;
// Applies a resolved theme to the page: colours via CSS variables.
// During a quiz (mode 'full' or 'dim') the drawn decor of the theme fills the background; elsewhere a few emoji float there.
export function applyTheme(theme, mode = null) {
  const t = theme && theme.bg ? theme : resolveTheme(null);
  decorMode = mode;
  const sig = JSON.stringify([t, !!mode]);
  if (sig !== current) {
    current = sig;
    const root = document.documentElement.style;
    root.setProperty('--bg', t.bg);
    root.setProperty('--bg2', t.bg2);
    root.setProperty('--accent', t.accent);
    root.setProperty('--accent-ink', t.accentInk || '#14213d');
    document.body.dataset.theme = t.key || 'standaard';
    document.getElementById('deco')?.remove();
    const old = decor;
    decor = null;
    if (mode) {
      decor = decorLayer(t, mode);
      if (old) decor.classList.add('decor-in-soft');
      document.body.prepend(decor);
      // The next decor fades in over the previous one.
      if (old) { document.body.prepend(old); setTimeout(() => old.remove(), 900); }
    } else {
      old?.remove();
      emojiLayer(t);
    }
  }
  if (decor) setDecorMode(decor, mode);
  syncDecor();
}
// With high contrast the background stays plain and the cards stay white. The big screen never uses that setting.
export function syncDecor() {
  const c = document.body.classList;
  const plain = c.contains('view-contrast') && !c.contains('tv');
  c.toggle('has-decor', !!decorMode && !plain);
  c.toggle('decor-full', decorMode === 'full' && !plain);
}
window.addEventListener('a11y', syncDecor);

function emojiLayer(t) {
  const deco = (t.deco || []).filter(Boolean);
  if (!deco.length) return;
  const layer = document.createElement('div');
  layer.id = 'deco';
  layer.setAttribute('aria-hidden', 'true');
  // Fixed pseudo-random spots, so the layout looks the same on every redraw.
  const spots = [[4, 8], [88, 6], [14, 38], [94, 32], [6, 70], [84, 64], [46, 90], [26, 92], [70, 88], [50, 4], [96, 92], [2, 94], [34, 20], [66, 24]];
  spots.forEach(([x, y], i) => {
    const s = document.createElement('span');
    s.textContent = deco[i % deco.length];
    s.style.left = x + 'vw';
    s.style.top = y + 'vh';
    s.style.animationDelay = `${-(i * 1.7) % 9}s`;
    s.style.fontSize = `${28 + ((i * 13) % 26)}px`;
    layer.append(s);
  });
  document.body.prepend(layer);
}
