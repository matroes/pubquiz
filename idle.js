import { disconnect, reconnect } from './fb.js?v=20261223f';

// Closes the database connection after 10 minutes without activity, so forgotten or minimised tabs
// don't stay connected. The page keeps showing what it showed. Any tap, click or key reconnects.
// keepAlive() can say "not now", for example while a quiz is being played.
const LIMIT = 10 * 60 * 1000;
let lastActive = Date.now();
let hiddenSince = document.hidden ? Date.now() : 0;
let offline = false;
let opts = { keepAlive: () => false, text: () => '💤' };

export const isIdle = () => offline;

export function setupIdle(o) {
  opts = { ...opts, ...o };
}

function banner(show) {
  let b = document.getElementById('idle-banner');
  if (!show) { if (b) b.remove(); return; }
  if (!b) {
    b = document.createElement('button');
    b.id = 'idle-banner';
    b.type = 'button';
    b.addEventListener('click', wake);
    document.body.append(b);
  }
  b.textContent = opts.text();
}

function wake() {
  lastActive = Date.now();
  if (!offline) return;
  offline = false;
  reconnect();
  banner(false);
}

['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, wake, { passive: true }));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenSince = Date.now();
  else { hiddenSince = 0; wake(); }
});

setInterval(() => {
  if (offline) return;
  const now = Date.now();
  const hiddenTooLong = hiddenSince && now - hiddenSince >= LIMIT;
  const idleTooLong = now - lastActive >= LIMIT;
  if (!hiddenTooLong && !idleTooLong) return;
  if (opts.keepAlive({ hidden: document.hidden })) return;
  offline = true;
  disconnect();
  banner(true);
}, 15000);
