import { onConnected } from './fb.js?v=20261223g';
import { h } from './ui.js?v=20261223g';
import { isIdle } from './idle.js?v=20261223g';

// v11: says so when the connection drops, so nobody thinks an answer was sent while it wasn't.
// After 3 seconds without a connection an orange bar appears at the top; when it is back, "connected again" for a moment.
// The big screen only gets a small orange dot in the corner, so the question stays undisturbed.
const WAIT = 3000;
let opts = { text: () => '', back: () => '', small: () => false, onChange: () => {} };
let connected = true;
let shown = false;
let waitTimer = null;
let backTimer = null;

export const isOffline = () => !connected;

function draw(kind) {
  const old = document.getElementById('conn-bar');
  if (!kind) { old?.remove(); document.body.classList.remove('conn-on'); return; }
  const small = opts.small();
  if (small && kind === 'back') return draw(null);
  const bar = h('div', { id: 'conn-bar', class: (small ? 'dot ' : '') + kind, role: 'status', title: small ? opts.text() : null, 'data-notr': '' },
    small ? '📡' : kind === 'off' ? opts.text() : opts.back());
  if (old) old.replaceWith(bar); else document.body.prepend(bar);
  document.body.classList.toggle('conn-on', !small);
}

function check() {
  clearTimeout(waitTimer); waitTimer = null;
  if (connected) {
    if (shown) { shown = false; draw('back'); clearTimeout(backTimer); backTimer = setTimeout(() => { if (!shown) draw(null); }, 2000); }
    return;
  }
  if (shown) return;
  waitTimer = setTimeout(() => {
    // Not when the app paused the connection itself (that has its own message), and not in the background.
    if (connected || isIdle() || document.hidden) return;
    clearTimeout(backTimer);
    shown = true;
    draw('off');
  }, WAIT);
}

export function setupConn(o) {
  opts = { ...opts, ...o };
  onConnected(on => { if (on === connected) return; connected = on; check(); opts.onChange(on); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
// Bar or dot: the page may switch to the big screen while the connection is away.
export const redrawConn = () => { if (shown) draw('off'); };
