import {
  configured, auth, r, get, set, update, remove, onAuthStateChanged, loginWithGoogle, signOut,
} from './fb.js?v=20261218v';
import { list, cleanQuiz, answerLabel, difficulty, roundName } from './logic.js?v=20261218v';
import { h, mount, toast, notConfigured } from './ui.js?v=20261218v';
import { tr, startAutoTranslate, langSwitch } from './i18n.js?v=20261218v';
import { setupIdle } from './idle.js?v=20261218v';
import { firebaseConfig } from './config.js?v=20261218v';
import { usedBytes, DEFAULT_LIMIT, DAY_DOWNLOAD, MB, AVG, quizImages, refKey, quizzesUsage } from './images.js?v=20261218v';

startAutoTranslate();
setupIdle({ text: () => tr('💤 Verbinding gepauzeerd na 10 minuten zonder activiteit. Klik hier om verder te gaan.') });
const app = document.getElementById('app');
const LIMIT = 1024 * 1024 * 1024; // Spark plan: 1 GB stored data
const CONSOLE = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/database`;
let user = null;
let data = null;
let tab = 'masters';
let filterUid = ''; // '' = all quizmasters
let showArchive = false;
const selected = new Set();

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
    // Fetch every part separately: never the images themselves (that would cost a lot of download).
    const parts = ['users', 'hosts', 'gamelog', 'blocked', 'games', 'shared', 'uploads', 'uploadRequests', 'imagesMeta', 'imageRefs'];
    const snaps = await Promise.all(parts.map(p => get(r(p)).then(s => s.val(), e => { if (p === 'users' || p === 'hosts') throw e; return null; })));
    data = Object.fromEntries(parts.map((p, i) => [p, snaps[i] || {}]));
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

const imageBytesTotal = () => Object.values(data.imagesMeta || {}).reduce((n, m) => n + usedBytes(m), 0);

function allUids() {
  return [...new Set([...Object.keys(users()), ...Object.keys(hosts()), ...Object.keys(data.uploadRequests || {})])]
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
  const used = bytes(data) + imageBytesTotal();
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
    [['masters', '👤 Quizmasters'], ['quizzes', '📝 Quizzen'], ['log', '🎮 Gespeelde spellen'], ['images', '🖼️ Afbeeldingen'], ['clean', '🧹 Opruimen']].map(([k, l]) => {
      const nReq = k === 'images' ? openRequests().length : 0;
      return h('button', { class: 'pill' + (tab === k ? ' active' : ''), onclick: () => { tab = k; render(); } }, l, nReq ? h('span', { class: 'pill-badge' }, String(nReq)) : null);
    }));
  const body = { masters: renderMasters, quizzes: renderQuizzes, log: renderLog, images: renderImages, clean: renderClean }[tab]();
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
        h('div', { class: 'row wrap' },
          h('button', { class: 'ghost small', onclick: () => { filterUid = uid; tab = 'quizzes'; render(); } }, `📝 ${tr('Quizzen')} (${nQuiz})`),
          h('button', { class: 'ghost small', onclick: () => { filterUid = uid; tab = 'log'; selected.clear(); render(); } }, `🎮 ${tr('Spellen')} (${nGames})`),
          Object.keys(users()[uid]?.logins || {}).length ? h('button', { class: 'ghost small', onclick: () => clearLogins(uid) }, '🧹 Inloghistorie wissen') : null),
        isMe ? null : h('div', { class: 'row' },
          h('button', { class: 'ghost small', onclick: () => toggleBlock(uid, isBlocked) }, isBlocked ? '✅ Deblokkeren' : '🚫 Blokkeren'),
          h('button', { class: 'ghost small danger', onclick: () => deleteUser(uid) }, '🗑️ Verwijderen')));
    })) : h('p', { class: 'muted' }, 'Nog niemand ingelogd.'));
}

function filterBar() {
  return h('label', { class: 'inline filter-bar' }, tr('Quizmaster: '),
    h('select', { onchange: e => { filterUid = e.target.value; selected.clear(); render(); } },
      h('option', { value: '', selected: !filterUid ? 'selected' : null }, tr('Iedereen')),
      allUids().map(u => h('option', { value: u, selected: filterUid === u ? 'selected' : null }, nameOf(u)))));
}

function renderQuizzes() {
  const rows = [];
  for (const [uid, x] of Object.entries(hosts())) {
    if (filterUid && uid !== filterUid) continue;
    for (const [id, q] of Object.entries(x.quizzes || {})) rows.push({ uid, id, q });
  }
  rows.sort((a, b) => (b.q.updated || 0) - (a.q.updated || 0));
  return h('div', { class: 'card' },
    h('div', { class: 'row between wrap' }, h('h2', {}, 'Quizzen'), filterBar()),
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
          h('td', { class: 'nowrap' },
            h('button', { class: 'ghost small', title: tr('Bekijken'), onclick: () => viewQuiz(uid, id) }, '👁'), ' ',
            h('button', { class: 'ghost small', title: tr('Kopie naar mijn quizzen'), onclick: () => copyQuiz(uid, id) }, '📥'), ' ',
            h('button', { class: 'ghost small danger', title: tr('Verwijderen'), onclick: () => deleteQuiz(uid, id, q.title) }, '🗑️')));
      })))) : h('p', { class: 'muted' }, 'Nog geen quizzen.'));
}

function renderLog() {
  const all = Object.entries(gamelog()).filter(([, g]) => !filterUid || g.host === filterUid);
  const nArch = all.filter(([, g]) => g.archived).length;
  const rows = all.filter(([, g]) => showArchive ? g.archived : !g.archived).sort((a, b) => (b[1].started || 0) - (a[1].started || 0));
  [...selected].forEach(k => { if (!rows.some(([id]) => id === k)) selected.delete(k); });
  const allChecked = rows.length && rows.every(([id]) => selected.has(id));
  const bulk = selected.size ? h('div', { class: 'row wrap bulk-bar' },
    h('strong', {}, `${selected.size} ${tr('geselecteerd')}`),
    h('button', { class: 'ghost small', onclick: () => archiveLogs([...selected], !showArchive) }, showArchive ? '↩️ Terugzetten' : '📦 Archiveren'),
    h('button', { class: 'ghost small danger', onclick: () => deleteLogs([...selected]) }, '🗑️ Verwijderen')) : null;
  return h('div', { class: 'card' },
    h('div', { class: 'row between wrap' }, h('h2', {}, showArchive ? '📦 Archief' : 'Gespeelde spellen'), filterBar()),
    h('div', { class: 'row wrap' },
      h('button', { class: 'pill small' + (!showArchive ? ' active' : ''), onclick: () => { showArchive = false; selected.clear(); render(); } }, `🎮 ${tr('Actueel')} (${all.length - nArch})`),
      h('button', { class: 'pill small' + (showArchive ? ' active' : ''), onclick: () => { showArchive = true; selected.clear(); render(); } }, `📦 ${tr('Archief')} (${nArch})`)),
    h('p', { class: 'muted' }, 'Gearchiveerde spellen tellen nog wel mee bij "gespeeld", maar staan niet meer in de lijst. Verwijderde spellen tellen niet meer mee.'),
    bulk,
    rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'admin-table' },
      h('thead', {}, h('tr', {},
        h('th', {}, h('input', { type: 'checkbox', checked: allChecked, title: tr('Alles selecteren'), onchange: e => { rows.forEach(([id]) => (e.target.checked ? selected.add(id) : selected.delete(id))); render(); } })),
        ['Wanneer', 'Quiz', 'Quizmaster', 'Spelers', 'Vragen', 'Uitgespeeld', ''].map(t => h('th', {}, t)))),
      h('tbody', {}, rows.map(([id, g]) => h('tr', { class: selected.has(id) ? 'sel' : '' },
        h('td', {}, h('input', { type: 'checkbox', checked: selected.has(id), onchange: e => { if (e.target.checked) selected.add(id); else selected.delete(id); render(); } })),
        h('td', {}, fmtTime(g.started)),
        h('td', { 'data-notr': '' }, g.title || '–'),
        h('td', { 'data-notr': '' }, g.hostName || nameOf(g.host || '')),
        h('td', {}, g.players ?? '–'),
        h('td', {}, g.questions ?? '–'),
        h('td', {}, g.finished ? '✅' : '–'),
        h('td', { class: 'nowrap' },
          h('button', { class: 'ghost small', title: tr(showArchive ? 'Terugzetten' : 'Archiveren'), onclick: () => archiveLogs([id], !showArchive) }, showArchive ? '↩️' : '📦'), ' ',
          h('button', { class: 'ghost small danger', title: tr('Verwijderen'), onclick: () => deleteLogs([id]) }, '🗑️'))))))) : h('p', { class: 'muted' }, showArchive ? 'Het archief is leeg.' : 'Er is nog niets gespeeld.'));
}

async function archiveLogs(ids, on) {
  const upd = {};
  ids.forEach(id => { upd[`gamelog/${id}/archived`] = on ? true : null; });
  try { await update(r('/'), upd); selected.clear(); toast(tr(on ? 'Gearchiveerd ✓' : 'Teruggezet ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

async function deleteLogs(ids) {
  if (!confirm(tr('Deze logregels definitief verwijderen?') + ` (${ids.length})`)) return;
  const upd = {};
  ids.forEach(id => { upd[`gamelog/${id}`] = null; });
  try { await update(r('/'), upd); selected.clear(); toast(tr('Verwijderd ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

async function clearLogins(uid) {
  if (!confirm(tr('De inloghistorie van deze quizmaster wissen? Naam en e-mailadres blijven bewaard.'))) return;
  try { await remove(r(`users/${uid}/logins`)); toast(tr('Gewist ✓')); load(); } catch (e) { toast(e.message, 'err'); }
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

// ---------- view / copy another quizmaster's quiz ----------
function viewQuiz(uid, id) {
  const q = cleanQuiz(hosts()[uid]?.quizzes?.[id] || {});
  const close = () => dlg.remove();
  const dlg = h('div', { class: 'modal', onclick: e => { if (e.target === dlg) close(); } },
    h('div', { class: 'card modal-body' },
      h('div', { class: 'row between' }, h('h2', { 'data-notr': '' }, q.title), h('button', { class: 'ghost small', onclick: close }, 'Sluiten')),
      h('p', { class: 'muted', 'data-notr': '' }, `${tr('Maker')}: ${nameOf(uid)}`),
      q.rounds.map((rd, ri) => h('div', { class: 'view-round' },
        h('h3', { 'data-notr': '' }, `${ri + 1}. ${roundName(rd.title) || ''}`),
        h('ol', { class: 'view-questions', 'data-notr': '' }, rd.questions.map(qq => h('li', {},
          h('div', {}, qq.text || '–', qq.image ? h('span', { class: 'muted small' }, qq.image.url ? ' 🔗🖼️' : ' 📤🖼️') : null),
          qq.type === 'mc' ? h('div', { class: 'muted small' }, list(qq.options).map((o, i) => `${'ABCDEF'[i]}. ${o}`).join(' · ')) : null,
          h('div', { class: 'small' }, '✔ ', h('strong', {}, answerLabel(qq, qq.answer, q.baseLang)), ` · ${difficulty(qq.difficulty).label} · ${qq.points} pnt`),
          qq.explanation ? h('div', { class: 'muted small' }, '💡 ', qq.explanation) : null))))),
      h('button', { onclick: () => { close(); copyQuiz(uid, id); } }, '📥 Kopie naar mijn quizzen')));
  document.body.append(dlg);
}

async function copyQuiz(uid, id) {
  const src = hosts()[uid]?.quizzes?.[id];
  if (!src) return;
  const copy = cleanQuiz(src);
  copy.title = `${copy.title} (${tr('kopie')})`;
  const now = Date.now();
  try {

    const newId = 'q' + now.toString(36);
    const upd = { [`hosts/${user.uid}/quizzes/${newId}`]: { ...copy, created: now, updated: now } };
    // No copies of the images: the copy refers to the same images. They are only removed when no quiz uses them.
    quizImages(copy).forEach(i => { upd[`imageRefs/${i.owner}/${i.id}/${refKey(user.uid, newId)}`] = true; });
    await update(r('/'), upd);
    toast(tr('Gekopieerd naar je eigen quizzen ✓'));
    load();
  } catch (e) { toast(e.message, 'err'); }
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
  const upd = { [`hosts/${uid}`]: null, [`users/${uid}`]: null, [`uploads/${uid}`]: null, [`uploadRequests/${uid}`]: null };
  // Their quizzes stop using images; images nobody uses any more are removed. Images of theirs that
  // other people's quizzes still use are kept, so those quizzes keep working.
  dropRefsLocal(upd, Object.keys(hosts()[uid]?.quizzes || {}).map(q => refKey(uid, q)));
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
  dropRefsLocal(upd, [refKey(uid, id)]);
  const code = hosts()[uid]?.quizzes?.[id]?.shareCode;
  if (code && data.shared?.[code]?.owner === uid) upd[`shared/${code}`] = null;
  try {
    await update(r('/'), upd);
    toast(tr('Verwijderd ✓'));
    load();
  } catch (e) { toast(e.message, 'err'); }
}

// ---------- images: requests, per-person limits and the download meter ----------
const openRequests = () => Object.entries(data.uploadRequests || {}).filter(([, q]) => q && q.status !== 'denied').sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
const mbText = n => (n / MB).toFixed(1).replace('.', ',') + ' MB';
const today = () => new Date().toDateString();

// Rough download per played quiz: every phone and the quizmaster's screen load each uploaded image once.
function gameDownload(g) {
  const live = g.code && data.games?.[g.code]?.players ? Object.keys(data.games[g.code].players).length : 0;
  const players = g.players ?? live ?? 0;
  return { players, bytes: (Number(g.imageBytes) || 0) * ((players || 10) + 1), guessed: !g.players && !live };
}

function renderImages() {
  const reqs = openRequests();
  const up = data.uploads || {};
  const meta = data.imagesMeta || {};
  const usage = uid => quizzesUsage(hosts()[uid]?.quizzes);
  const uids = [...new Set([...Object.keys(up), ...Object.keys(meta), ...allUids().filter(u => usage(u).count)])].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const requestsCard = h('div', { class: 'card' },
    h('h2', {}, '📨 Aanvragen'),
    reqs.length ? h('ul', { class: 'req-list' }, reqs.map(([uid, q]) => h('li', {},
      h('div', {}, h('strong', { 'data-notr': '' }, nameOf(uid)), h('span', { class: 'muted small' }, ' · ', fmtTime(q.at))),
      q.msg ? h('div', { class: 'req-msg', 'data-notr': '' }, `"${q.msg}"`) : h('div', { class: 'muted small' }, 'Geen bericht.'),
      h('div', { class: 'row' },
        h('button', { class: 'small', onclick: () => allowUploads(uid, true) }, '✅ Toestaan'),
        h('button', { class: 'ghost small', onclick: () => denyRequest(uid) }, '❌ Afwijzen')))))
      : h('p', { class: 'muted' }, 'Geen openstaande aanvragen. Quizmasters vragen toegang aan via 🖼️ Afbeeldingen op hun startpagina.'));
  const others = allUids().filter(u => !up[u]?.allowed);
  const pick = h('select', {}, h('option', { value: '' }, tr('Kies een quizmaster…')), others.map(u => h('option', { value: u }, nameOf(u))));
  const usersCard = h('div', { class: 'card' },
    h('h2', {}, '👤 Ruimte per quizmaster'),
    h('p', { class: 'muted' }, `Standaard limiet: ${mbText(DEFAULT_LIMIT)} per persoon, voor al zijn of haar quizzen samen. Een afbeelding is gemiddeld ongeveer ${Math.round(AVG.normal / 1024)} KB (normaal) of ${Math.round(AVG.high / 1024)} KB (hoog).`),
    uids.length ? h('div', { class: 'img-users' }, uids.map(uid => {
      const u = up[uid] || {};
      const { bytes: used, count: n } = usage(uid);
      const limit = Number(u.limit) || DEFAULT_LIMIT;
      const pct = Math.min(100, used / limit * 100);
      const limitInp = h('input', { type: 'number', min: 1, max: 500, step: 1, class: 'points', value: Math.round(limit / MB) });
      return h('div', { class: 'img-user' },
        h('div', { class: 'row between wrap' },
          h('strong', { 'data-notr': '' }, nameOf(uid)),
          h('span', { class: u.allowed ? 'ok-inline small' : 'muted small' }, u.allowed ? '🔓 Uploaden toegestaan' : '🔒 Op slot')),
        h('div', { class: 'meter' }, h('div', { class: 'meter-fill' + (pct > 85 ? ' high' : ''), style: `width:${Math.max(pct, 0.5)}%` })),
        h('p', { class: 'small', 'data-notr': '' }, `${mbText(used)} ${tr('van')} ${mbText(limit)} · ${n} ${tr(n === 1 ? 'afbeelding' : 'afbeeldingen')}`),
        h('div', { class: 'row wrap' },
          h('label', { class: 'inline' }, 'Limiet ', limitInp, ' MB'),
          h('button', { class: 'ghost small', onclick: () => setLimit(uid, Number(limitInp.value)) }, '💾 Opslaan'),
          u.allowed ? h('button', { class: 'ghost small', onclick: () => allowUploads(uid, false) }, '🔒 Op slot zetten')
            : h('button', { class: 'ghost small', onclick: () => allowUploads(uid, true) }, '🔓 Toestaan'),
          n ? h('button', { class: 'ghost small danger', onclick: () => deleteAllImages(uid, n) }, `🗑️ Afbeeldingen uit zijn quizzen halen (${n})`) : null));
    })) : h('p', { class: 'muted' }, 'Nog niemand mag uploaden.'),
    h('div', { class: 'row wrap' }, pick, h('button', { class: 'ghost small', onclick: () => pick.value && allowUploads(pick.value, true) }, '🔓 Toegang geven')));
  // Download meter
  const logs = Object.values(gamelog()).sort((a, b) => (b.started || 0) - (a.started || 0));
  const todays = logs.filter(g => g.started && new Date(g.started).toDateString() === today());
  const todayBytes = todays.reduce((n, g) => n + gameDownload(g).bytes, 0);
  const pct = Math.min(100, todayBytes / DAY_DOWNLOAD * 100);
  const withImgs = logs.filter(g => Number(g.imageBytes) > 0).slice(0, 15);
  const dlCard = h('div', { class: 'card' },
    h('h2', {}, '📶 Downloads door afbeeldingen'),
    h('p', {}, `Vandaag (schatting): ${mbText(todayBytes)} van 360 MB per dag`),
    h('div', { class: 'meter' }, h('div', { class: 'meter-fill' + (pct > 70 ? ' high' : ''), style: `width:${Math.max(pct, 0.5)}%` })),
    h('p', { class: 'muted' }, 'Elke telefoon en het scherm van de quizmaster laden een geüploade afbeelding één keer. Schatting = afbeeldingen van de quiz × (spelers + 1). Bij een spel dat nog loopt of zonder bekend aantal spelers reken ik met 10. Afbeeldingen via een link tellen niet mee, en de rest van een quiz is klein. Het echte getal zie je in de ',
      h('a', { href: CONSOLE + '/usage', target: '_blank', rel: 'noopener' }, 'Firebase-console onder Gebruik'), '.'),
    withImgs.length ? h('table', { class: 'dl-table', 'data-notr': '' },
      h('tr', {}, ['Datum', 'Quiz', 'Quizmaster', 'Afbeeldingen', 'Spelers', 'Download'].map(x => h('th', {}, tr(x)))),
      withImgs.map(g => {
        const d = gameDownload(g);
        const heavy = d.bytes > DAY_DOWNLOAD * 0.25;
        return h('tr', { class: heavy ? 'heavy' : '' },
          h('td', {}, fmtTime(g.started)), h('td', {}, g.title || '–'), h('td', {}, nameOf(g.host || '')),
          h('td', {}, mbText(Number(g.imageBytes) || 0)), h('td', {}, d.guessed ? '≈10' : String(d.players)),
          h('td', {}, (heavy ? '⚠️ ' : '') + mbText(d.bytes)));
      })) : h('p', { class: 'muted' }, 'Nog geen gespeelde quizzen met geüploade afbeeldingen.'),
    withImgs.some(g => gameDownload(g).bytes > DAY_DOWNLOAD * 0.25) ? h('p', { class: 'warn-inline' }, '⚠️ Gemarkeerde spellen gebruiken meer dan een kwart van de dagelijkse download. Een paar van zulke spellen op één dag kan de limiet halen; dan pauzeert de database tot de volgende dag (het kost niets).') : null);
  return h('div', {}, requestsCard, usersCard, dlCard);
}

async function allowUploads(uid, allowed) {
  const upd = { [`uploads/${uid}/allowed`]: allowed };
  if (allowed) {
    if (!data.uploads?.[uid]?.limit) upd[`uploads/${uid}/limit`] = DEFAULT_LIMIT;
    upd[`uploadRequests/${uid}`] = null;
  }
  try { await update(r('/'), upd); toast(tr(allowed ? 'Toegestaan ✓' : 'Op slot gezet ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

async function denyRequest(uid) {
  try { await update(r(`uploadRequests/${uid}`), { status: 'denied' }); toast(tr('Afgewezen')); load(); } catch (e) { toast(e.message, 'err'); }
}

async function setLimit(uid, mb) {
  if (!(mb > 0)) return toast(tr('Vul een getal in'), 'err');
  try { await update(r(`uploads/${uid}`), { limit: Math.round(mb * MB) }); toast(tr('Opgeslagen ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

// Takes the uploaded images out of all quizzes of this person. Images that other people's quizzes
// still use stay; the rest is deleted.
async function deleteAllImages(uid, n) {
  if (!confirm(tr('De geüploade afbeeldingen uit alle quizzen van deze quizmaster halen? Afbeeldingen die anderen nog in hun quizzen gebruiken blijven bestaan.') + ` (${n})`)) return;
  const upd = {};
  const qs = hosts()[uid]?.quizzes || {};
  for (const [qid, q] of Object.entries(qs)) {
    for (const [ri, rd] of Object.entries(q.rounds || {})) {
      for (const [qi, qq] of Object.entries(rd?.questions || {})) {
        if (qq?.image?.id) upd[`hosts/${uid}/quizzes/${qid}/rounds/${ri}/questions/${qi}/image`] = null;
      }
    }
  }
  dropRefsLocal(upd, Object.keys(qs).map(q => refKey(uid, q)));
  try { await update(r('/'), upd); toast(tr('Verwijderd ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

// Removes the given quiz references from imageRefs (in the update object) and deletes images that end up unused.
function dropRefsLocal(upd, keys) {
  const drop = new Set(keys);
  for (const [owner, imgs] of Object.entries(data.imageRefs || {})) {
    for (const [id, refs] of Object.entries(imgs || {})) {
      const mine = Object.keys(refs || {}).filter(k => drop.has(k));
      if (!mine.length) continue;
      const left = Object.keys(refs).filter(k => !drop.has(k));
      if (left.length) mine.forEach(k => { upd[`imageRefs/${owner}/${id}/${k}`] = null; });
      else Object.assign(upd, { [`imageRefs/${owner}/${id}`]: null, [`images/${owner}/${id}`]: null, [`imagesMeta/${owner}/${id}`]: null });
    }
  }
}
