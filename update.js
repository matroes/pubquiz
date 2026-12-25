// Automatic update: every few minutes (and when you come back to the app) we look at version.json.
// Is there a newer version, the page reloads itself, but only at a quiet moment the page says is safe
// (never during a running quiz). Costs nothing from Firebase: version.json comes from GitHub.
export const APP_VERSION = '20261225a';
let safe = () => false;
let beforeReload = () => {};
let pending = null;
let lastInput = Date.now();
export const quietFor = () => Date.now() - lastInput;
['pointerdown', 'keydown', 'input'].forEach(ev => window.addEventListener(ev, () => { lastInput = Date.now(); }, true));

// Remove the ?u= marker of an update reload from the address bar.
(() => {
  const u = new URL(location.href);
  if (!u.searchParams.has('u')) return;
  u.searchParams.delete('u');
  history.replaceState(history.state, '', u.toString());
})();

export const typing = () => {
  const a = document.activeElement;
  return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable);
};
const dialogOpen = () => !!document.querySelector('.modal');

async function check() {
  try {
    const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const v = String((await res.json()).v || '');
    if (v && v !== APP_VERSION) { pending = v; maybeUpdate(); }
  } catch { /* offline or no file: try later */ }
}

export function maybeUpdate() {
  if (!pending) return;
  if (typing() || dialogOpen() || !safe()) return;
  // If the browser still served the old version after a reload, wait a while before trying again.
  const tried = (sessionStorage.getItem('updTried') || '').split('|');
  if (tried[0] === pending && Date.now() - Number(tried[1] || 0) < 15 * 60 * 1000) return;
  sessionStorage.setItem('updTried', pending + '|' + Date.now());
  try { beforeReload(); } catch { /* ignore */ }
  const u = new URL(location.href);
  u.searchParams.set('u', pending);
  location.replace(u.toString());
}

export function setupUpdate(o = {}) {
  safe = o.safe || safe;
  beforeReload = o.beforeReload || beforeReload;
  if (location.protocol === 'file:') return;
  setTimeout(check, 4000);
  setInterval(check, 3 * 60 * 1000);
  setInterval(maybeUpdate, 20 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
