// Service worker of the Mr Pubquiz app. It caches nothing (so updates arrive right away);
// it only shows a friendly page when a page is opened without internet.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const OFFLINE = '<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mr Pubquiz</title></head>'
  + '<body style="margin:0;min-height:100vh;font-family:system-ui,sans-serif;background:linear-gradient(160deg,#1d2b53,#0e1630);color:#fff;text-align:center;padding:60px 20px">'
  + '<img src="icons/icon-192.png" width="96" height="96" alt=""><h1>Mr Pubquiz</h1>'
  + '<p>Geen internetverbinding. Controleer je wifi of mobiele data en probeer het opnieuw.</p><p style="opacity:.7">No internet connection. Check your connection and try again.</p>'
  + '<button onclick="location.reload()" style="font:inherit;font-weight:700;border:0;border-radius:10px;padding:12px 22px;background:#f2b632;color:#1d2b53">Opnieuw / Retry</button></body></html>';
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
