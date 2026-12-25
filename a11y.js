// "Aa" button: font size and display (normal, dark, high contrast) for this device only.
// The TV mode on the quizmaster page ignores these choices and keeps following the quiz theme.
const KEY = 'a11y';
const SIZES = ['normal', 'large', 'xl'];
const VIEWS = ['normal', 'dark', 'contrast'];
const TXT = {
  nl: { title: 'Aa Weergave', size: 'Lettergrootte', view: 'Weergave', normal: 'Normaal', large: 'Groot', xl: 'Extra groot', dark: '🌙 Donker', contrast: '◐ Hoog contrast',
    note: 'Dit geldt alleen voor dit apparaat en wordt onthouden. Het tv-scherm blijft het thema van de quiz volgen.', close: 'Klaar', btn: 'Lettergrootte en weergave' },
  en: { title: 'Aa Display', size: 'Text size', view: 'Display', normal: 'Normal', large: 'Large', xl: 'Extra large', dark: '🌙 Dark', contrast: '◐ High contrast',
    note: 'This only applies to this device and is remembered. The TV screen keeps following the quiz theme.', close: 'Done', btn: 'Text size and display' },
};

export function getA11y() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* ignore */ }
  return { size: SIZES.includes(s.size) ? s.size : 'normal', view: VIEWS.includes(s.view) ? s.view : 'normal' };
}

export function applyA11y() {
  const s = getA11y();
  const b = document.body;
  if (!b) return;
  b.classList.remove('fs-large', 'fs-xl', 'view-dark', 'view-contrast');
  if (s.size !== 'normal') b.classList.add('fs-' + s.size);
  if (s.view !== 'normal') b.classList.add('view-' + s.view);
  window.dispatchEvent(new Event('a11y')); // themes.js: the decor hides with high contrast
}

function save(patch) {
  localStorage.setItem(KEY, JSON.stringify({ ...getA11y(), ...patch }));
  applyA11y();
}

// h: the DOM helper; lang: 'nl' or anything else (English). The dialog translates itself.
export function aaButton(h, lang = 'nl') {
  const t = TXT[lang === 'nl' ? 'nl' : 'en'];
  return h('button', { type: 'button', class: 'ghost small aa-btn', title: t.btn, 'aria-label': t.btn, 'data-notr': '', onclick: () => openA11y(h, t) }, 'Aa');
}

function openA11y(h, t) {
  document.querySelector('.a11y-modal')?.remove();
  const box = h('div', { class: 'modal a11y-modal', 'data-notr': '', onclick: e => { if (e.target === box) box.remove(); } });
  const draw = () => {
    const s = getA11y();
    const pills = (key, values, labels) => h('div', { class: 'lang-pills' }, values.map(v =>
      h('button', { type: 'button', class: 'pill' + (s[key] === v ? ' active' : ''), 'aria-pressed': s[key] === v ? 'true' : 'false', onclick: () => { save({ [key]: v }); draw(); } }, labels[v])));
    box.replaceChildren(h('div', { class: 'modal-body' }, h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', {}, t.title), h('button', { type: 'button', class: 'ghost small', onclick: () => box.remove() }, '✕')),
      h('h3', {}, t.size),
      pills('size', SIZES, { normal: 'A', large: h('span', { style: 'font-size:1.2em' }, 'A'), xl: h('span', { style: 'font-size:1.45em' }, 'A') }),
      h('div', { class: 'muted' }, [t.normal, t.large, t.xl].join(' · ')),
      h('h3', {}, t.view),
      pills('view', VIEWS, { normal: '☀️ ' + t.normal, dark: t.dark, contrast: t.contrast }),
      h('p', { class: 'muted' }, t.note),
      h('button', { type: 'button', onclick: () => box.remove() }, t.close))));
  };
  draw();
  document.body.append(box);
}

if (document.body) applyA11y();
else document.addEventListener('DOMContentLoaded', applyA11y);
