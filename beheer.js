import {
  configured, auth, r, get, set, update, remove, onAuthStateChanged, loginWithGoogle, signOut,
} from './fb.js?v=20261218m';
import { list } from './logic.js?v=20261218m';
import { h, mount, toast, notConfigured } from './ui.js?v=20261218m';
import { tr, startAutoTranslate, langSwitch } from './i18n.js?v=20261218m';
import { firebaseConfig } from './config.js?v=20261218m';

startAutoTranslate();
const app = document.getElementById('app');
const LIMIT = 1024 * 1024 * 1024; // Spark plan: 1 GB stored data
const CONSOLE = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/database`;
let user = null;
let data = null;
let tab = 'masters';

function header() {
  return h('header', { class: 'top' },
    h('h1', {}, '⚙️ Beheer'),
    h('div', { class: 'top-actions' },
      h('a', { class: 'btn ghost small', href: './quizmaster.html' }, '🍻 Quizmaster'),
      langSwitch(h, () => location.reload()),
      user ? h('button', { class: 'ghost small', onclick: () => signOut(auth) }, 'Uitloggen') : null));
}

if (!configured) mount(app, notConfigured());
else onAuthStateChanged(auth, async u => {
  if (u && u.isAnonymous) { signOut(auth); return; }
  user = u;
  if (!u) return mount(app, header(), h('div', { class: 'card center' },
    h('h2', {}, 'Beheerpagina'),
    h('p', {}, 'Alleen voor de eigenaar van de app.'),
    h('button', { class: 'big', onclick: () => loginWithGoogle().catch(e => toast(e.message, 'err')) }, 'Inloggen met Google')));
  let admin = false;
  try { admin = (await get(r(`admins/${u.uid}`))).val() === true; } catch { admin = false; }
  if (!admin) return showSetup();
  load();
});

// Shown to anyone who is not (yet) an admin. The owner uses it once to make themselves admin.
function showSetup() {
  mount(app, header(), h('div', { class: 'card' },
    h('h2', {}, 'Geen toegang'),
    h('p', {}, 'Deze pagina is alleen voor de beheerder. Ben jij de eigenaar? Maak jezelf dan één keer beheerder:'),
    h('ol', { class: 'steps' },
      h('li', {}, 'Open de ', h('a', { href: CONSOLE, target: '_blank', rel: 'noopener' }, 'Firebase-console > Realtime Database'), '.'),
      h('li', {}, 'Ga met je muis op de bovenste regel staan (de link van je database) en klik op het plusje (+).'),
      h('li', {}, 'Vul bij Sleutel in: admins'),
      h('li', {}, 'Klik bij die nieuwe regel nog een keer op het plusje. Vul bij Sleutel je code hieronder in en bij Waarde: true'),
      h('li', {}, 'Klik op Toevoegen en laad deze pagina opnieuw.')),
    h('p', {}, 'Jouw code:'),
    h('div', { class: 'row' },
      h('code', { class: 'uid', 'data-notr': '' }, user.uid),
      h('button', { class: 'ghost small', onclick: async () => { try { await navigator.clipboard.writeText(user.uid); toast(tr('Code gekopieerd ✓')); } catch { toast(tr('Kopiëren lukte niet')); } } }, '📋 Kopieer code'))));
}

async function load() {
  mount(app, header(), h('div', { class: 'card center' }, h('p', {}, 'Laden…')));
  try {
    const snap = await get(r('/'));
    data = snap.val() || {};
    render();
  } catch (e) {
    mount(app, header(), h('div', { class: 'card warn' },
      h('h2', {}, 'Laden mislukt'),
      h('p', {}, 'Heb je de nieuwe databaseregels al gepubliceerd? Zie de handleiding.'),
      h('p', { class: 'muted', 'data-notr': '' }, e.message)));
  }
}

// ---------- helpers ----------
const fmtDate = t => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
const fmtTime = t => (t ? new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–');
const bytes = v => new Blob([JSON.stringify(v ?? null)]).size;
function fmtBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  if (n < 1000 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
}
const users = () => data.users || {};
const hosts = () => data.hosts || {};
const gamelog = () => data.gamelog || {};
const blocked = () => data.blocked || {};
const nameOf = uid => (users()[uid]?.profile?.name) || (uid.slice(0, 6) + '…');
const playedCount = (uid, quizId) => Object.values(gamelog()).filter(g => g.host === uid && g.quizId === quizId).length;

function allUids() {
  return [...new Set([...Object.keys(users()), ...Object.keys(hosts())])]
    .sort((a, b) => (users()[b]?.profile?.last || 0) - (users()[a]?.profile?.last || 0));
}

// Login timeline: number of login days per month, last 12 months.
function timeline(uid) {
  const days = Object.keys(users()[uid]?.logins || {});
  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months.push({ key, label: d.toLocaleDateString(undefined, { month: 'short' }), n: days.filter(x => x.startsWith(key)).length });
  }
  const max = Math.max(1, ...months.map(m => m.n));
  return h('div', { class: 'timeline', 'data-notr': '' }, months.map(m =>
    h('div', { class: 'tl-col', title: `${m.key}: ${m.n} ${tr('dag(en) ingelogd')}` },
      h('div', { class: 'tl-bar' + (m.n ? '' : ' empty'), style: `height:${m.n ? 6 + Math.round(34 * m.n / max) : 3}px` }),
      h('div', { class: 'tl-lbl' }, m.label.slice(0, 3)))));
}

// ---------- render ----------
function render() {
  const used = bytes(data);
  const pct = Math.min(100, used / LIMIT * 100);
  const meter = h('div', { class: 'card' },
    h('div', { class: 'row between' },
      h('h2', {}, '💾 Opslag'),
      h('button', { class: 'ghost small', onclick: load }, '🔄 Vernieuwen')),
    h('div', { class: 'meter' }, h('div', { class: 'meter-fill' + (pct > 80 ? ' high' : ''), style: `width:${Math.max(pct, 0.5)}%` })),
    h('p', {}, `${fmtBytes(used)} ${tr('gebruikt van')} 1 GB · ${fmtBytes(Math.max(0, LIMIT - used))} ${tr('vrij')} (${pct < 0.01 ? '< 0,01' : pct.toFixed(2)}%)`),
    h('p', { class: 'muted' }, 'Dit is een schatting. Het precieze getal zie je in de ',
      h('a', { href: CONSOLE + '/usage', target: '_blank', rel: 'noopener' }, 'Firebase-console onder Gebruik'), '.'),
    h('div', { class: 'row muted small-stats' },
      `${tr('Quizmasters')}: ${allUids().length}`, ' · ',
      `${tr('Quizzen')}: ${Object.values(hosts()).reduce((n, x) => n + Object.keys(x.quizzes || {}).length, 0)}`, ' · ',
      `${tr('Gespeeld')}: ${Object.keys(gamelog()).length}`, ' · ',
      `${tr('Open spellen')}: ${Object.keys(data.games || {}).length}`));
  const tabs = h('div', { class: 'tabs' },
    [['masters', '👤 Quizmasters'], ['quizzes', '📝 Quizzen'], ['log', '🎮 Gespeelde spellen'], ['clean', '🧹 Opruimen']].map(([k, l]) =>
      h('button', { class: 'pill' + (tab === k ? ' active' : ''), onclick: () => { tab = k; render(); } }, l)));
  const body = { masters: renderMasters, quizzes: renderQuizzes, log: renderLog, clean: renderClean }[tab]();
  mount(app, header(), meter, tabs, body);
}

function renderMasters() {
  const uids = allUids();
  return h('div', { class: 'card' },
    h('h2', {}, 'Quizmasters'),
    h('p', { class: 'muted' }, 'De balkjes laten per maand zien op hoeveel dagen iemand heeft ingelogd (laatste 12 maanden).'),
    uids.length ? h('div', { class: 'admin-list' }, uids.map(uid => {
      const p = users()[uid]?.profile || {};
      const nQuiz = Object.keys(hosts()[uid]?.quizzes || {}).length;
      const nGames = Object.values(gamelog()).filter(g => g.host === uid).length;
      const isBlocked = !!blocked()[uid];
      const isMe = uid === user.uid;
      return h('div', { class: 'admin-item' + (isBlocked ? ' blocked' : '') },
        h('div', { class: 'admin-main' },
          h('strong', { 'data-notr': '' }, p.name || tr('(onbekend)')), isMe ? h('span', { class: 'tag' }, 'jij') : null, isBlocked ? h('span', { class: 'tag bad' }, 'geblokkeerd') : null,
          h('div', { class: 'muted', 'data-notr': '' }, p.email || ''),
          h('div', { class: 'muted' }, `${tr('Eerste keer')}: ${fmtDate(p.first)} · ${tr('Laatst')}: ${fmtDate(p.last)} · ${nQuiz} ${tr('quiz(zen)')} · ${nGames}× ${tr('gespeeld')}`)),
        timeline(uid),
        isMe ? null : h('div', { class: 'row' },
          h('button', { class: 'ghost small', onclick: () => toggleBlock(uid, isBlocked) }, isBlocked ? '✅ Deblokkeren' : '🚫 Blokkeren'),
          h('button', { class: 'ghost small danger', onclick: () => deleteUser(uid) }, '🗑️ Verwijderen')));
    })) : h('p', { class: 'muted' }, 'Nog niemand ingelogd.'));
}

function renderQuizzes() {
  const rows = [];
  for (const [uid, x] of Object.entries(hosts())) {
    for (const [id, q] of Object.entries(x.quizzes || {})) rows.push({ uid, id, q });
  }
  rows.sort((a, b) => (b.q.updated || 0) - (a.q.updated || 0));
  return h('div', { class: 'card' },
    h('h2', {}, 'Quizzen'),
    rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'admin-table' },
      h('thead', {}, h('tr', {}, ['Quiz', 'Maker', 'Gemaakt', 'Aangepast', 'Gespeeld', 'Grootte', ''].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(({ uid, id, q }) => {
        const n = list(q.rounds).reduce((s, rd) => s + list(rd.questions).length, 0);
        return h('tr', {},
          h('td', { 'data-notr': '' }, h('strong', {}, q.title || '–'), h('div', { class: 'muted' }, `${list(q.rounds).length} r · ${n} v`)),
          h('td', { 'data-notr': '' }, nameOf(uid)),
          h('td', {}, fmtDate(q.created)),
          h('td', {}, fmtDate(q.updated)),
          h('td', {}, `${playedCount(uid, id)}×`),
          h('td', {}, fmtBytes(bytes(q))),
          h('td', {}, h('button', { class: 'ghost small danger', onclick: () => deleteQuiz(uid, id, q.title) }, '🗑️')));
      })))) : h('p', { class: 'muted' }, 'Nog geen quizzen.'));
}

function renderLog() {
  const rows = Object.entries(gamelog()).sort((a, b) => (b[1].started || 0) - (a[1].started || 0));
  return h('div', { class: 'card' },
    h('h2', {}, 'Gespeelde spellen'),
    rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'admin-table' },
      h('thead', {}, h('tr', {}, ['Wanneer', 'Quiz', 'Quizmaster', 'Spelers', 'Vragen', 'Uitgespeeld'].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(([, g]) => h('tr', {},
        h('td', {}, fmtTime(g.started)),
        h('td', { 'data-notr': '' }, g.title || '–'),
        h('td', { 'data-notr': '' }, g.hostName || nameOf(g.host || '')),
        h('td', {}, g.players ?? '–'),
        h('td', {}, g.questions ?? '–'),
        h('td', {}, g.finished ? '✅' : '–')))))) : h('p', { class: 'muted' }, 'Er is nog niets gespeeld.'));
}

const DAY = 24 * 60 * 60 * 1000;
function oldGames() {
  const cutoff = Date.now() - DAY;
  const pub = Object.entries(data.games || {}).filter(([, g]) => (g.created || 0) < cutoff).map(([c]) => c);
  const priv = [];
  for (const [uid, x] of Object.entries(hosts())) {
    for (const c of Object.keys(x.games || {})) if (!data.games?.[c] || pub.includes(c)) priv.push(`hosts/${uid}/games/${c}`);
  }
  return { pub, priv };
}

function renderClean() {
  const { pub, priv } = oldGames();
  const oldLog = Object.entries(gamelog()).filter(([, g]) => (g.started || 0) < Date.now() - 365 * DAY).map(([k]) => k);
  return h('div', { class: 'card' },
    h('h2', {}, 'Opruimen'),
    h('p', {}, 'Elk spel dat wordt gestart blijft in de database staan tot de quizmaster op "Quiz afsluiten" klikt. Vergeten spellen kun je hier weggooien. Quizzen zelf blijven gewoon bewaard.'),
    h('p', {}, `${tr('Spellen ouder dan 1 dag')}: ${pub.length} · ${tr('losse spelkopieën')}: ${priv.length}`),
    h('button', { disabled: pub.length + priv.length ? null : true, onclick: async () => {
      if (!confirm(tr('Oude spellen weggooien?'))) return;
      const upd = {};
      pub.forEach(c => { upd[`games/${c}`] = null; });
      priv.forEach(p => { upd[p] = null; });
      await update(r('/'), upd);
      toast(tr('Opgeruimd ✓'));
      load();
    } }, '🧹 Oude spellen weggooien'),
    h('hr'),
    h('p', {}, `${tr('Logregels ouder dan 1 jaar')}: ${oldLog.length}`),
    h('button', { class: 'ghost', disabled: oldLog.length ? null : true, onclick: async () => {
      if (!confirm(tr('Oude logregels weggooien?'))) return;
      const upd = {};
      oldLog.forEach(k => { upd[`gamelog/${k}`] = null; });
      await update(r('/'), upd);
      toast(tr('Opgeruimd ✓'));
      load();
    } }, '🧹 Oude logregels weggooien'));
}

// ---------- actions ----------
async function toggleBlock(uid, isBlocked) {
  if (!isBlocked && !confirm(tr('Deze quizmaster blokkeren? Diegene kan dan niet meer inloggen op de quizmasterpagina. Quizzen blijven bewaard.'))) return;
  try {
    if (isBlocked) await remove(r(`blocked/${uid}`));
    else await set(r(`blocked/${uid}`), Date.now());
    toast(tr(isBlocked ? 'Gedeblokkeerd ✓' : 'Geblokkeerd ✓'));
    load();
  } catch (e) { toast(e.message, 'err'); }
}

async function deleteUser(uid) {
  if (!confirm(tr('Deze quizmaster en AL zijn of haar quizzen definitief verwijderen? Dit kan niet ongedaan worden gemaakt.'))) return;
  const upd = { [`hosts/${uid}`]: null, [`users/${uid}`]: null };
  for (const [c, s] of Object.entries(data.shared || {})) if (s.owner === uid) upd[`shared/${c}`] = null;
  for (const [c, g] of Object.entries(data.games || {})) if (g.host === uid) upd[`games/${c}`] = null;
  try {
    await update(r('/'), upd);
    toast(tr('Verwijderd ✓'));
    load();
  } catch (e) { toast(e.message, 'err'); }
}

async function deleteQuiz(uid, id, title) {
  if (!confirm(tr('Quiz verwijderen?') + ` "${title || ''}"`)) return;
  const upd = { [`hosts/${uid}/quizzes/${id}`]: null };
  const code = hosts()[uid]?.quizzes?.[id]?.shareCode;
  if (code && data.shared?.[code]?.owner === uid) upd[`shared/${code}`] = null;
  try {
    await update(r('/'), upd);
    toast(tr('Verwijderd ✓'));
    load();
  } catch (e) { toast(e.message, 'err'); }
}
