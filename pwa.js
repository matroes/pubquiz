// Installable app ("Mr Pubquiz"): service worker, install button and the iPhone explanation.
const TXT = {
  nl: { install: '📲 Installeer als app', ios: '📲 Zet op je beginscherm', iosTitle: 'Mr Pubquiz op je beginscherm',
    iosSteps: ['Tik onderin Safari op de deelknop (vierkantje met pijl omhoog).', 'Kies "Zet op beginscherm".', 'Tik op "Voeg toe". Je vindt Mr Pubquiz nu tussen je apps.'], close: 'Klaar' },
  en: { install: '📲 Install as app', ios: '📲 Add to Home Screen', iosTitle: 'Mr Pubquiz on your Home Screen',
    iosSteps: ['Tap the share button at the bottom of Safari (square with an arrow up).', 'Choose "Add to Home Screen".', 'Tap "Add". Mr Pubquiz is now among your apps.'], close: 'Done' },
};
let deferred = null;
const slots = new Set();
const redraw = () => slots.forEach(f => f());

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; redraw(); });
window.addEventListener('appinstalled', () => { deferred = null; redraw(); });

export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// A spot that shows the install button once the browser allows installing (it can come a bit later).
export function installSlot(h, lang = 'nl') {
  const t = TXT[lang === 'nl' ? 'nl' : 'en'];
  const slot = h('div', { class: 'install-slot', 'data-notr': '' });
  const fill = () => {
    if (!slot.isConnected && slot.dataset.drawn) { slots.delete(fill); return; }
    slot.dataset.drawn = '1';
    let btn = null;
    if (!isStandalone() && deferred) {
      btn = h('button', { type: 'button', class: 'ghost install-btn', onclick: async () => {
        const ev = deferred;
        if (!ev) return;
        ev.prompt();
        try { await ev.userChoice; } catch { /* ignore */ }
        deferred = null; redraw();
      } }, t.install);
    } else if (!isStandalone() && isIOS()) {
      btn = h('button', { type: 'button', class: 'ghost install-btn', onclick: () => iosHelp(h, t) }, t.ios);
    }
    slot.replaceChildren(...(btn ? [btn] : []));
  };
  slots.add(fill);
  fill();
  return slot;
}

function iosHelp(h, t) {
  const box = h('div', { class: 'modal', 'data-notr': '', onclick: e => { if (e.target === box) box.remove(); } },
    h('div', { class: 'modal-body' }, h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', {}, t.iosTitle), h('button', { type: 'button', class: 'ghost small', onclick: () => box.remove() }, '✕')),
      h('ol', {}, t.iosSteps.map(s => h('li', {}, s))),
      h('button', { type: 'button', onclick: () => box.remove() }, t.close))));
  document.body.append(box);
}
