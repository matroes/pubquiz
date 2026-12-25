import {
  configured, auth, r, get, set, update, remove, onAuthStateChanged, loginWithGoogle, signOut,
} from './fb.js?v=20261225b';
import { list, cleanQuiz, answerLabel, difficulty, roundName } from './logic.js?v=20261225b';
import { h, mount, toast, notConfigured } from './ui.js?v=20261225b';
import { tr, startAutoTranslate, langSwitch } from './i18n.js?v=20261225b';
import { setupIdle } from './idle.js?v=20261225b';
import { aaButton } from './a11y.js?v=20261225b';
import { setupUpdate, quietFor } from './update.js?v=20261225b';
import { TYPE_ICON, TYPE_NAME } from './device.js?v=20261225b';
import { firebaseConfig } from './config.js?v=20261225b';
import { KINDS, REPLY_DAYS } from './feedback.js?v=20261225b';
import { usedBytes, usedSmall, DEFAULT_LIMIT, DAY_DOWNLOAD, MB, AVG, quizImages, refKey, quizzesUsage, imageBox, missingCopies, makeCopies, zoom } from './images.js?v=20261225b';

startAutoTranslate();
setupIdle({ text: () => tr('💤 Verbinding gepauzeerd na 10 minuten zonder activiteit. Klik hier om verder te gaan.') });
// A new version is only loaded when no dialog is open and nobody clicked or typed for a minute.
setupUpdate({ safe: () => quietFor() > 60000 });
const app = document.getElementById('app');
const LIMIT = 1024 * 1024 * 1024; // Spark plan: 1 GB stored data
const CONSOLE = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/database`;
let user = null;
let data = null;
// v11.4: five tabs; some have pills of their own (sub).
let tab = 'home'; // home | feedback | masters | games | store
const sub = { feedback: 'new', masters: 'people', games: 'quizzes', store: 'images' };
const go = (t, s) => { tab = t; if (s) sub[t] = s; selected.clear(); render(); };
const openUsers = new Set(); // which quizmasters are folded open
let filterUid = ''; // '' = all quizmasters
let showArchive = false; // games tab: false | true (archived) | 'months'
let visitView = 'now';    // logins tab: 'now' | 'archived' | 'months'
const selected = new Set();

function header() {
  return h('header', { class: 'top' },
    h('h1', { class: 'brand' }, h('img', { class: 'brand-logo', src: 'icons/logo-128.png', width: 30, height: 30, alt: '' }), '⚙️ Beheer'),
    h('div', { class: 'top-actions' },
      h('a', { class: 'btn ghost small', href: './quizmaster.html', title: tr('Quizmaster') }, '🍻', h('span', { class: 'wide-only' }, ' Quizmaster')),
      aaButton(h, document.documentElement.lang === 'en' ? 'en' : 'nl'), langSwitch(h, () => location.reload()),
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
    const parts = ['users', 'hosts', 'gamelog', 'blocked', 'games', 'shared', 'uploads', 'uploadRequests', 'imagesMeta', 'imageRefs', 'gamelogArchive', 'adminSettings', 'feedback', 'feedbackItems', 'feedbackReplies'];
    const snaps = await Promise.all(parts.map(p => get(r(p)).then(s => s.val(), e => { if (p === 'users' || p === 'hosts') throw e; return null; })));
    data = Object.fromEntries(parts.map((p, i) => [p, snaps[i] || {}]));
    if (await autoArchive()) return load();
    if (await autoCloseGames()) return load();
    await tidyFeedback();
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
const shotBytes = () => feedbackRows().reduce((n, x) => n + (Number(x.v.shotSize) || 0), 0);
function storageCard(stats = false) {
  const parts = [
    ['up', 'Uploads van quizmasters', imageBytesTotal()],
    ['copy', 'Kopie op telefoonformaat', Object.values(data.imagesMeta || {}).reduce((n, m) => n + usedSmall(m), 0)],
    ['shot', 'Schermafbeeldingen feedback', shotBytes()],
    ['rest', 'Quizzen en de rest', bytes(data)],
  ];
  const used = parts.reduce((n, p) => n + p[2], 0);
  const pct = Math.min(100, used / LIMIT * 100);
  return h('div', { class: 'card' },
    h('div', { class: 'row between' },
      h('h2', {}, '💾 Opslag'),
      h('button', { class: 'ghost small', onclick: load }, '🔄 Vernieuwen')),
    h('div', { class: 'meter store-meter' }, parts.map(([k, , n]) => (n ? h('div', { class: 'store-' + k, style: `width:${Math.max(n / LIMIT * 100, 0.3)}%` }) : null))),
    h('p', { class: pct > 80 ? 'warn-inline' : '' }, `${fmtBytes(used)} ${tr('gebruikt van')} 1 GB · ${fmtBytes(Math.max(0, LIMIT - used))} ${tr('vrij')} (${pct < 0.01 ? '< 0,01' : pct.toFixed(2)}%)`),
    h('div', { class: 'store-legend' }, parts.map(([k, label, n]) => h('span', {}, h('i', { class: 'store-' + k }), h('span', {}, label), ' ', h('strong', { 'data-notr': '' }, fmtBytes(n))))),
    h('p', { class: 'muted' }, 'Dit is een schatting. Het precieze getal zie je in de ',
      h('a', { href: CONSOLE + '/usage', target: '_blank', rel: 'noopener' }, 'Firebase-console onder Gebruik'), '.'),
    !stats ? null : h('div', { class: 'row muted small-stats' },
      `${tr('Quizmasters')}: ${allUids().length}`, ' · ',
      `${tr('Quizzen')}: ${Object.values(hosts()).reduce((n, x) => n + Object.keys(x.quizzes || {}).length, 0)}`, ' · ',
      `${tr('Gespeeld')}: ${Object.keys(gamelog()).length}`, ' · ',
      `${tr('Open spellen')}: ${Object.keys(data.games || {}).length}`));
}
// Pills inside a tab.
const subPills = items => h('div', { class: 'row wrap sub-pills' }, items.map(([k, label, n]) =>
  h('button', { class: 'pill small' + (sub[tab] === k ? ' active' : ''), onclick: () => go(tab, k) }, h('span', {}, label), n === undefined ? null : h('span', { 'data-notr': '' }, ` (${n})`))));

function render() {
  const nNew = newFeedback().length, nReq = openRequests().length;
  const tabs = h('div', { class: 'tabs' },
    [['home', '🏠 Overzicht'], ['feedback', '💬 Feedback', nNew], ['masters', '👤 Quizmasters', nReq], ['games', '🎮 Quizzen en spellen'], ['store', '💾 Opslag']].map(([k, l, n]) =>
      h('button', { class: 'pill' + (tab === k ? ' active' : ''), onclick: () => { filterUid = ''; go(k); } }, h('span', {}, l), n ? h('span', { class: 'pill-badge', 'data-notr': '' }, String(n)) : null)));
  const body = { home: renderHome, feedback: renderFeedback, masters: renderMastersTab, games: renderGamesTab, store: renderStore }[tab]();
  mount(app, header(), tabs, body);
  if (archiveNote || gamesNote) { toast([gamesNote, archiveNote].filter(Boolean).join(' ')); archiveNote = ''; gamesNote = ''; }
}

// ---------- tab: overview ----------
function renderHome() {
  const nNew = newFeedback().length, nReq = openRequests().length;
  const week = Object.values(gamelog()).filter(g => (g.started || 0) > Date.now() - 7 * DAY);
  const players = week.reduce((n, g) => n + (Number(g.players) || 0), 0);
  const tile = (icon, title, big, small, fn, hot) => h('button', { class: 'tile' + (hot ? ' hot' : ''), onclick: fn },
    h('span', { class: 'tile-t' }, icon, ' ', h('span', {}, title)), h('b', { 'data-notr': '' }, String(big)), h('small', {}, small));
  const acts = [
    ...Object.values(gamelog()).map(g => ({ t: g.started, icon: '🎮', who: g.title || '–', what: `${tr('gespeeld door')} ${g.hostName || nameOf(g.host || '')}`, more: g.players ? `${g.players} ${tr('spelers')}` : '' })),
    ...allUids().flatMap(u => Object.values(users()[u]?.visits || {}).map(v => ({ t: v.t, icon: '🔑', who: nameOf(u), what: tr('ingelogd'), more: devText(v) }))),
    ...feedbackRows().map(x => ({ t: x.v.at, icon: '💬', who: x.v.name, what: tr('stuurde feedback'), more: tr(KIND_NAME[x.v.kind]) })),
  ].filter(a => a.t).sort((a, b) => b.t - a.t).slice(0, 8);
  return h('div', {},
    h('div', { class: 'tiles' },
      tile('💬', 'Feedback', nNew, nNew ? 'nieuw, nog te bekijken' : 'niets nieuws', () => go('feedback', 'new'), nNew),
      tile('📨', 'Aanvragen', nReq, nReq ? 'wil afbeeldingen uploaden' : 'niets te doen', () => go('masters', 'people'), nReq),
      tile('🎮', 'Deze week', week.length, `${tr('gespeeld')} · ${players} ${tr('spelers')}`, () => go('games', 'log')),
      tile('📶', 'Vandaag', mbText(todayDownload()), 'van 360 MB download', () => go('store', 'downloads'))),
    storageCard(true),
    h('div', { class: 'card' }, h('h2', {}, 'Laatste activiteit'),
      acts.length ? h('div', { class: 'acts' }, acts.map(a => h('div', { class: 'act' }, h('span', {}, a.icon), h('div', { 'data-notr': '' }, h('strong', {}, a.who), ' ', a.what, h('div', { class: 'muted small' }, [fmtTime(a.t), a.more].filter(Boolean).join(' · ')))))) : h('p', { class: 'muted' }, 'Nog niets gebeurd.')));
}

// ---------- tab: feedback ----------
const KIND_NAME = { idea: 'Idee of wens', bug: 'Werkt niet goed', love: 'Compliment' };
const SCREEN_NAME = { lobby: 'wachtkamer', roundIntro: 'begin van een ronde', question: 'vraag', locked: 'tijd om', judge: 'nakijken', roundJudge: 'nakijken', reveal: 'antwoord', roundEnd: 'einde van een ronde', final: 'eindstand', list: 'Mijn quizzen' };
const feedbackRows = () => Object.entries(data.feedback || {}).flatMap(([uid, m]) => Object.entries(m || {}).filter(([, v]) => v && v.text).map(([id, v]) => ({ uid, id, v }))).sort((a, b) => (b.v.at || 0) - (a.v.at || 0));
const points = () => Object.entries(data.feedbackItems || {}).map(([id, p]) => ({ id, p })).sort((a, b) => (a.p.order || 0) - (b.p.order || 0));
// On the list = linked to a point that exists; everything else is new.
const newFeedback = () => feedbackRows().filter(x => !data.feedbackItems?.[x.v.item]);
const ofPoint = id => feedbackRows().filter(x => x.v.item === id);
const openPoints = new Set();
const shotOnly = new Map(); // `${uid}/${id}` => dataURL, fetched once

// Saves and shows it at once, without downloading everything again.
async function save(upd, msg) {
  try { await update(r('/'), upd); } catch (e) { toast(e.message, 'err'); return false; }
  for (const [path, v] of Object.entries(upd)) {
    const ks = path.split('/'); let n = data;
    ks.slice(0, -1).forEach(k => { if (typeof n[k] !== 'object' || !n[k]) n[k] = {}; n = n[k]; });
    if (v === null) delete n[ks.at(-1)]; else n[ks.at(-1)] = v;
  }
  if (msg) toast(tr(msg));
  render();
  return true;
}

// Answers disappear 7 days after they were read (also when the quizmaster does not come back).
async function tidyFeedback() {
  const upd = {};
  for (const [uid, m] of Object.entries(data.feedbackReplies || {})) for (const [id, x] of Object.entries(m || {})) {
    if (x?.readAt && x.readAt < Date.now() - REPLY_DAYS * DAY) { upd[`feedbackReplies/${uid}/${id}`] = null; delete m[id]; }
  }
  if (Object.keys(upd).length) try { await update(r('/'), upd); } catch { /* next time */ }
}

const metaLine = v => [fmtTime(v.at), devText(v.dev || {}), v.dev?.br, v.dev?.scr, v.v ? `${tr('versie')} ${v.v}` : '',
  v.screen ? `${tr('scherm')}: ${screenText(v.screen)}` : '', v.quiz ? `${tr('quiz')}: ${v.quiz}` : ''].filter(Boolean).join(' · ');
function screenText(s) {
  const [k, q] = String(s).split(' ');
  const m = /^(\d+)_(\d+)/.exec(q || '');
  return tr(SCREEN_NAME[k] || k) + (m ? ` ${Number(m[1]) + 1}.${Number(m[2]) + 1}` : '');
}
function shotThumb(x) {
  if (!x.v.shotSize) return null;
  const k = `${x.uid}/${x.id}`;
  const img = h('img', { alt: tr('Schermafbeelding'), title: tr('Schermafbeelding'), class: 'shot-thumb', onclick: () => img.src && zoom(img.src) });
  if (shotOnly.has(k)) img.src = shotOnly.get(k);
  else get(r(`feedbackShots/${k}`)).then(s => { const v = s.val() || ''; if (v) { shotOnly.set(k, v); img.src = v; } }).catch(() => {});
  return img;
}
const dropFeedback = (upd, x) => { upd[`feedback/${x.uid}/${x.id}`] = null; upd[`feedbackShots/${x.uid}/${x.id}`] = null; return upd; };

function messageRow(x, inPoint = false) {
  const { uid, id, v } = x;
  const reply = data.feedbackReplies?.[uid]?.[id];
  return h('div', { class: 'fb-row' },
    h('span', { class: 'fb-ic', title: tr(KIND_NAME[v.kind] || '') }, KINDS[v.kind] || '💬'),
    h('div', { class: 'fb-main' },
      h('div', {}, h('strong', { 'data-notr': '' }, v.name), ' · ', h('span', {}, v.role === 'quizmaster' ? 'quizmaster' : 'speler')),
      h('div', { class: 'fb-text', 'data-notr': '' }, v.text),
      h('div', { class: 'muted small', 'data-notr': '' }, metaLine(v)),
      reply ? h('div', { class: 'fb-replied' }, h('strong', {}, 'Jouw antwoord:'), ' ', h('span', { 'data-notr': '' }, reply.text), ' ', h('span', { class: 'muted small' }, reply.readAt ? '✓ Gelezen' : 'Nog niet gelezen')) : null,
      h('div', { class: 'row wrap fb-actions' },
        v.role === 'quizmaster' && !reply ? h('button', { class: 'ghost small', onclick: () => replyModal(x) }, '↩️ Antwoorden') : null,
        inPoint ? h('button', { class: 'ghost small', onclick: () => save({ [`feedback/${uid}/${id}/item`]: null }, 'Staat weer bij Nieuw ✓') }, '↪️ Losmaken')
          : h('button', { class: 'ghost small', onclick: () => listModal(x) }, '📌 Op de lijst'),
        inPoint ? null : h('button', { class: 'ghost small', onclick: () => {
          if (confirm(tr('Dit bericht definitief verwijderen, met de schermafbeelding?'))) save(dropFeedback({}, x), 'Verwijderd ✓');
        } }, '✅ Klaar en verwijderen'))),
    shotThumb(x));
}

function dialog(title, ...body) {
  const close = () => dlg.remove();
  const dlg = h('div', { class: 'modal', onclick: e => { if (e.target === dlg) close(); } },
    h('div', { class: 'card modal-body' }, h('div', { class: 'row between' }, h('h2', {}, title), h('button', { class: 'ghost small', 'aria-label': tr('Sluiten'), onclick: close }, '✕')), ...body));
  document.body.append(dlg);
  return close;
}
function replyModal(x) {
  const area = h('textarea', { rows: 4, maxlength: 500, 'aria-label': tr('Jouw antwoord:') });
  const close = dialog('↩️ Antwoorden',
    h('p', { 'data-notr': '' }, h('strong', {}, x.v.name + ': '), x.v.text),
    h('p', { class: 'muted' }, 'De quizmaster ziet je antwoord met een gele balk boven Mijn quizzen. Je kunt één keer antwoorden.'), area,
    h('button', { class: 'big', onclick: async () => {
      const text = area.value.trim();
      if (!text) return toast(tr('Typ eerst een antwoord.'), 'err');
      if (await save({ [`feedbackReplies/${x.uid}/${x.id}`]: { q: x.v.text, asked: x.v.at, text, at: Date.now() } }, 'Antwoord verstuurd ✓')) close();
    } }, 'Versturen'));
  area.focus();
}
const newPoint = title => {
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  return { id, p: { title: title.trim().slice(0, 120), at: Date.now(), order: Math.max(0, ...points().map(x => Number(x.p.order) || 0)) + 1 } };
};
function listModal(x) {
  const title = h('input', { maxlength: 120, value: x.v.text.replace(/\s+/g, ' ').slice(0, 80), 'aria-label': tr('Titel') });
  const link = (id, extra = {}) => save({ ...extra, [`feedback/${x.uid}/${x.id}/item`]: id }, 'Op de lijst gezet ✓').then(ok => ok && close());
  const close = dialog('📌 Op de lijst',
    h('h3', {}, 'Nieuw punt'), title,
    h('button', { style: 'margin-top:8px', onclick: () => {
      if (!title.value.trim()) return toast(tr('Typ eerst een titel.'), 'err');
      const n = newPoint(title.value); link(n.id, { [`feedbackItems/${n.id}`]: n.p });
    } }, '+ Nieuw punt maken'),
    points().length ? [h('h3', {}, 'Of voeg toe aan een punt'), h('div', { class: 'pick-list' }, points().map(({ id, p }) =>
      h('button', { class: 'ghost', onclick: () => link(id) }, h('span', { 'data-notr': '' }, p.title), h('span', { class: 'muted small', 'data-notr': '' }, ` (${ofPoint(id).length})`))))] : null);
}

function pointCard({ id, p }, i, all) {
  const msgs = ofPoint(id);
  const isOpen = openPoints.has(id);
  const swap = j => { const o = {}; const order = all.map(x => x.id); [order[i], order[j]] = [order[j], order[i]]; order.forEach((k, n) => { o[`feedbackItems/${k}/order`] = n + 1; }); save(o); };
  const kinds = [...new Set(msgs.map(x => KINDS[x.v.kind]))].join('');
  const title = h('input', { class: 'point-title', maxlength: 120, value: p.title || '', 'aria-label': tr('Titel'), onchange: e => { const v = e.target.value.trim(); if (v) save({ [`feedbackItems/${id}/title`]: v }, 'Opgeslagen ✓'); else e.target.value = p.title; } });
  return h('div', { class: 'point' },
    h('div', { class: 'point-head' },
      h('div', { class: 'point-move' }, h('button', { class: 'ghost small', disabled: i === 0, title: tr('Omhoog'), 'aria-label': tr('Omhoog'), onclick: () => swap(i - 1) }, '↑'),
        h('button', { class: 'ghost small', disabled: i === all.length - 1, title: tr('Omlaag'), 'aria-label': tr('Omlaag'), onclick: () => swap(i + 1) }, '↓')),
      h('button', { class: 'point-open', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { if (isOpen) openPoints.delete(id); else openPoints.add(id); render(); } },
        isOpen ? '▾ ' : '▸ ', h('strong', { 'data-notr': '' }, `${i + 1}. ${p.title}`),
        h('span', { class: 'muted small', 'data-notr': '' }, ` ${kinds} ${msgs.length ? `${msgs.length} ${tr(msgs.length === 1 ? 'melding' : 'meldingen')}` : tr('eigen idee')}`))),
    !isOpen ? (p.note ? h('div', { class: 'muted small point-note', 'data-notr': '' }, '📝 ', p.note) : null) : h('div', { class: 'point-body' },
      h('label', {}, 'Titel'), title,
      h('label', {}, 'Notitie'), h('textarea', { rows: 2, maxlength: 1000, value: p.note || '', onchange: e => save({ [`feedbackItems/${id}/note`]: e.target.value.trim() || null }, 'Opgeslagen ✓') }),
      msgs.map(x => messageRow(x, true)),
      h('button', { class: 'ghost small', style: 'margin-top:10px', onclick: () => {
        if (!confirm(msgs.length ? tr('Dit punt definitief verwijderen, met alle meldingen en schermafbeeldingen?') + ` (${msgs.length})` : tr('Dit punt definitief verwijderen?'))) return;
        openPoints.delete(id);
        save(msgs.reduce(dropFeedback, { [`feedbackItems/${id}`]: null }), 'Verwijderd ✓');
      } }, '✅ Klaar en verwijderen')));
}

// Plain text to paste in a chat with Claude: everything that is on this tab, with all details.
function copyText() {
  const line = x => `  - [${KIND_NAME[x.v.kind] || x.v.kind}] ${x.v.name} (${x.v.role === 'quizmaster' ? 'quizmaster' : 'speler'}): "${x.v.text}"\n    ${metaLine(x.v)}${x.v.shotSize ? ' · met schermafbeelding' : ''}`;
  if (sub.feedback === 'list') return `Lijst met punten voor Mr Pubquiz (${points().length})\n\n` + points().map(({ id, p }, i) => [`${i + 1}. ${p.title}`, p.note ? `  Notitie: ${p.note}` : '', ...ofPoint(id).map(line)].filter(Boolean).join('\n')).join('\n\n');
  return `Nieuwe feedback voor Mr Pubquiz (${newFeedback().length})\n\n` + newFeedback().map(line).join('\n');
}
function renderFeedback() {
  const news = newFeedback(), list = points(), shots = feedbackRows().filter(x => x.v.shotSize);
  const view = sub.feedback;
  let body;
  if (view === 'new') body = news.length ? news.map(x => messageRow(x)) : h('p', { class: 'muted' }, 'Geen nieuwe feedback. Spelers en quizmasters sturen het via de knop 💬 Feedback.');
  else if (view === 'list') {
    const inp = h('input', { maxlength: 120, placeholder: tr('Zelf een punt toevoegen…'), 'aria-label': tr('Zelf een punt toevoegen…') });
    body = [h('form', { class: 'row add-point', onsubmit: e => { e.preventDefault(); if (!inp.value.trim()) return; const n = newPoint(inp.value); save({ [`feedbackItems/${n.id}`]: n.p }, 'Op de lijst gezet ✓'); } }, inp, h('button', { type: 'submit' }, '+ Toevoegen')),
      list.length ? list.map(pointCard) : h('p', { class: 'muted' }, 'De lijst is nog leeg. Kies bij een bericht 📌 Op de lijst, of voeg zelf een punt toe.')];
  } else body = shotGrid(shots);
  return h('div', { class: 'card' },
    h('div', { class: 'row between wrap' }, h('h2', {}, '💬 Feedback'),
      h('div', { class: 'row' }, view !== 'shots' && (view === 'list' ? list : news).length ? h('button', { class: 'ghost small', onclick: async () => { try { await navigator.clipboard.writeText(copyText()); toast(tr('Gekopieerd ✓')); } catch { toast(tr('Kopiëren lukte niet'), 'err'); } } }, '📋 Kopieer voor Claude') : null,
        h('button', { class: 'ghost small', onclick: load }, '🔄 Vernieuwen'))),
    subPills([['new', 'Nieuw', news.length], ['list', '📌 Op de lijst', list.length], ['shots', '🖼️ Schermafbeeldingen', shots.length]]), body);
}
function shotGrid(shots) {
  if (!shots.length) return h('p', { class: 'muted' }, 'Er zijn geen schermafbeeldingen.');
  return [h('p', { class: 'muted' }, 'Verwijder je hier een schermafbeelding, dan blijft het bericht gewoon staan.'),
    h('div', { class: 'gallery' }, [...shots].sort((a, b) => b.v.shotSize - a.v.shotSize).map(x => h('div', { class: 'gal' }, shotThumb(x),
      h('strong', { 'data-notr': '' }, x.v.name), h('div', { class: 'muted small', 'data-notr': '' }, `${fmtDate(x.v.at)} · ${fmtBytes(x.v.shotSize)}`), h('div', { class: 'small gal-text', 'data-notr': '' }, x.v.text),
      h('button', { class: 'ghost small danger', onclick: () => { if (confirm(tr('Deze schermafbeelding definitief verwijderen? Het bericht blijft staan.'))) { shotOnly.delete(`${x.uid}/${x.id}`); save({ [`feedbackShots/${x.uid}/${x.id}`]: null, [`feedback/${x.uid}/${x.id}/shotSize`]: null }, 'Verwijderd ✓'); } } }, '🗑️ Verwijderen'))))];
}

// ---------- tab: quizmasters ----------
function renderMastersTab() {
  const nVisits = allUids().reduce((n, u) => n + Object.keys(users()[u]?.visits || {}).length, 0);
  return h('div', {}, h('div', { class: 'card sub-card' }, subPills([['people', '👤 Quizmasters', allUids().length], ['logins', '🔑 Inlogs', nVisits]])),
    sub.masters === 'logins' ? renderLogins() : [requestsCard(), renderMasters()]);
}
function requestsCard() {
  const reqs = openRequests();
  if (!reqs.length) return null;
  return h('div', { class: 'card hot-card' },
    h('h2', {}, '📨 Aanvragen'), h('p', { class: 'muted' }, 'Deze quizmasters vragen of ze afbeeldingen mogen uploaden.'),
    h('ul', { class: 'req-list' }, reqs.map(([uid, q]) => h('li', {},
      h('div', {}, h('strong', { 'data-notr': '' }, nameOf(uid)), h('span', { class: 'muted small' }, ' · ', fmtTime(q.at))),
      q.msg ? h('div', { class: 'req-msg', 'data-notr': '' }, `"${q.msg}"`) : h('div', { class: 'muted small' }, 'Geen bericht.'),
      h('div', { class: 'row' },
        h('button', { class: 'ghost small', onclick: () => allowUploads(uid, true) }, '✅ Toestaan'),
        h('button', { class: 'ghost small', onclick: () => denyRequest(uid) }, '❌ Afwijzen'))))));
}
function renderMasters() {
  const uids = allUids();
  const asks = new Set(openRequests().map(([u]) => u));
  return h('div', { class: 'card' },
    h('h2', {}, 'Quizmasters'),
    h('p', { class: 'muted' }, `Klik op een naam voor alle gegevens en knoppen. Standaard limiet voor uploads: ${mbText(DEFAULT_LIMIT)} per persoon. Een afbeelding is gemiddeld ongeveer ${Math.round(AVG.normal / 1024)} KB (normaal) of ${Math.round(AVG.high / 1024)} KB (hoog).`),
    uids.length ? h('div', { class: 'admin-list' }, uids.map(uid => masterItem(uid, asks))) : h('p', { class: 'muted' }, 'Nog niemand ingelogd.'));
}
function masterItem(uid, asks) {
  const p = users()[uid]?.profile || {};
  const nQuiz = Object.keys(hosts()[uid]?.quizzes || {}).length;
  const nGames = Object.values(gamelog()).filter(g => g.host === uid).length;
  const nVisits = Object.keys(users()[uid]?.visits || {}).length;
  const isBlocked = !!blocked()[uid];
  const isMe = uid === user.uid;
  const up = data.uploads?.[uid] || {};
  const { bytes: used, count: n } = quizzesUsage(hosts()[uid]?.quizzes);
  const limit = Number(up.limit) || DEFAULT_LIMIT;
  const pct = Math.min(100, used / limit * 100);
  const limitInp = h('input', { type: 'number', min: 1, max: 500, step: 1, class: 'points', value: Math.round(limit / MB), 'aria-label': tr('Limiet') });
  const isOpen = openUsers.has(uid);
  const state = isBlocked ? h('span', { class: 'tag bad' }, 'geblokkeerd') : isMe ? h('span', { class: 'tag' }, 'jij') : asks.has(uid) ? h('span', { class: 'tag ask' }, '📨 Vraagt om uploaden')
    : up.allowed ? h('span', { class: 'tag good' }, '🔓 Uploaden mag') : h('span', { class: 'tag' }, '🔒 Geen uploads');
  return h('div', { class: 'admin-item master' + (isBlocked ? ' blocked' : '') },
    h('button', { class: 'master-head', 'aria-expanded': isOpen ? 'true' : 'false', onclick: () => { if (isOpen) openUsers.delete(uid); else openUsers.add(uid); render(); } },
      h('span', { class: 'muted' }, isOpen ? '▾' : '▸'),
      h('span', { class: 'admin-main' }, h('strong', { 'data-notr': '' }, p.name || tr('(onbekend)')),
        h('span', { class: 'muted' }, `${tr('Laatst')}: ${fmtDate(p.last)} · ${nQuiz} ${tr('quiz(zen)')} · ${nGames}× ${tr('gespeeld')}`)), state),
    !isOpen ? null : h('div', { class: 'master-body' },
      h('div', { class: 'row between wrap' }, h('div', { class: 'small' }, h('div', { 'data-notr': '' }, p.email || ''), h('div', { class: 'muted' }, `${tr('Eerste keer')}: ${fmtDate(p.first)}`), h('div', { class: 'muted' }, 'De balkjes laten zien op hoeveel dagen per maand iemand heeft ingelogd.')), timeline(uid)),
      h('p', { class: 'small', 'data-notr': '' }, `🖼️ ${mbText(used)}${isMe ? '' : ` ${tr('van')} ${mbText(limit)}`} · ${n} ${tr(n === 1 ? 'afbeelding' : 'afbeeldingen')}`),
      isMe ? null : h('div', { class: 'meter' }, h('div', { class: 'meter-fill' + (pct > 85 ? ' high' : ''), style: `width:${Math.max(pct, 0.5)}%` })),
      h('div', { class: 'row wrap' },
        h('button', { class: 'ghost small', onclick: () => { filterUid = uid; go('games', 'quizzes'); } }, `📝 ${tr('Quizzen')} (${nQuiz})`),
        h('button', { class: 'ghost small', onclick: () => { filterUid = uid; go('games', 'log'); } }, `🎮 ${tr('Spellen')} (${nGames})`),
        h('button', { class: 'ghost small', onclick: () => { filterUid = uid; visitView = 'now'; go('masters', 'logins'); } }, `🔑 ${tr('Inlogs')} (${nVisits})`),
        n ? h('button', { class: 'ghost small', onclick: () => { filterUid = uid; go('store', 'images'); } }, `🖼️ ${tr('Afbeeldingen')} (${n})`) : null,
        Object.keys(users()[uid]?.logins || {}).length || nVisits || Object.keys(users()[uid]?.visitArchive || {}).length
          ? h('button', { class: 'ghost small', onclick: () => clearLogins(uid) }, '🧹 Inloghistorie wissen') : null),
      isMe ? null : h('div', { class: 'row wrap' },
        up.allowed ? h('button', { class: 'ghost small', onclick: () => allowUploads(uid, false) }, '🔒 Uploaden uitzetten')
          : h('button', { class: 'ghost small', onclick: () => allowUploads(uid, true) }, '🔓 Uploaden toestaan'),
        h('label', { class: 'inline' }, 'Limiet ', limitInp, ' MB'),
        h('button', { class: 'ghost small', onclick: () => setLimit(uid, Number(limitInp.value)) }, '💾 Opslaan')),
      h('div', { class: 'row wrap' },
        n ? h('button', { class: 'ghost small danger', onclick: () => deleteAllImages(uid, n) }, `🗑️ Afbeeldingen uit zijn quizzen halen (${n})`) : null,
        isMe ? null : h('button', { class: 'ghost small', onclick: () => toggleBlock(uid, isBlocked) }, isBlocked ? '✅ Deblokkeren' : '🚫 Blokkeren'),
        isMe ? null : h('button', { class: 'ghost small danger', onclick: () => deleteUser(uid) }, '🗑️ Verwijderen'))));
}

// ---------- tab: quizzes and games ----------
function renderGamesTab() {
  return h('div', {}, h('div', { class: 'card sub-card' }, subPills([['quizzes', '📝 Quizzen', Object.values(hosts()).reduce((n, x) => n + Object.keys(x.quizzes || {}).length, 0)], ['log', '🎮 Gespeelde spellen', Object.keys(gamelog()).length]])),
    sub.games === 'log' ? renderLog() : renderQuizzes());
}

// ---------- tab: storage ----------
function renderStore() {
  const nImg = Object.values(data.imagesMeta || {}).reduce((n, m) => n + Object.keys(m || {}).length, 0);
  const nShot = feedbackRows().filter(x => x.v.shotSize).length;
  return h('div', {}, storageCard(),
    h('div', { class: 'card sub-card' }, subPills([['images', '🖼️ Afbeeldingen in quizzen', nImg], ['shots', '📷 Schermafbeeldingen feedback', nShot], ['downloads', '📶 Downloads'], ['clean', '🧹 Opruimen']])),
    { images: renderGallery, downloads: renderDownloads, clean: renderClean, shots: () => h('div', { class: 'card' }, h('h2', {}, '📷 Schermafbeeldingen feedback'), shotGrid(feedbackRows().filter(x => x.v.shotSize))) }[sub.store]());
}
let galShown = 12;
let copying = '';
let copyProblem = '';
function renderGallery() {
  // Where is every image used? (the first quiz of the owner, or of somebody who copied it)
  const used = new Map();
  for (const [uid, x] of Object.entries(hosts())) for (const q of Object.values(x.quizzes || {})) {
    list(q.rounds).forEach((rd, ri) => list(rd.questions).forEach((qq, qi) => [qq.image, qq.answerImage].forEach(i => {
      if (!i?.id) return;
      const k = `${i.owner}/${i.id}`;
      used.set(k, [...(used.get(k) || []), { uid, label: `${q.title || '–'}, ${tr('vraag')} ${ri + 1}.${qi + 1}` }]);
    })));
  }
  const all = Object.entries(data.imagesMeta || {}).flatMap(([owner, m]) => Object.entries(m || {}).map(([id, v]) => ({ owner, id, v, where: used.get(`${owner}/${id}`) || [] })))
    .filter(x => !filterUid || x.owner === filterUid || x.where.some(w => w.uid === filterUid))
    .sort((a, b) => (Number(b.v.size) || 0) - (Number(a.v.size) || 0));
  const miss = missingCopies(data.imagesMeta);
  return h('div', { class: 'card' },
    h('div', { class: 'row between wrap' }, h('h2', {}, '🖼️ Afbeeldingen in quizzen'), filterBar()),
    miss.length ? h('div', { class: 'copy-box' }, h('span', {}, `${miss.length} ${tr(miss.length === 1 ? 'afbeelding heeft nog geen kleine kopie voor telefoons.' : 'afbeeldingen hebben nog geen kleine kopie voor telefoons.')}`), ' ',
      h('button', { class: 'small', disabled: !!copying, onclick: () => copyMissing(miss) }, copying || '📱 Kopieën nu maken')) : null,
    copyProblem ? h('p', { class: 'warn-inline', 'data-notr': '' }, copyProblem) : null,
    h('p', { class: 'muted' }, 'De grootste eerst. Je ziet de grootte van de afbeelding en daarna die van de kleine kopie. Klik op een afbeelding om hem groot te zien.'),
    all.length ? h('div', { class: 'gallery' }, all.slice(0, galShown).map(x => h('div', { class: 'gal' }, imageBox({ owner: x.owner, id: x.id }, { small: true, cls: 'gal-img' }),
      h('strong', { 'data-notr': '' }, x.where[0]?.label || tr('Nergens gebruikt')), x.where.length > 1 ? h('div', { class: 'muted small', 'data-notr': '' }, `+ ${x.where.length - 1}`) : null,
      h('div', { class: 'muted small', 'data-notr': '' }, `${nameOf(x.owner)} · ${fmtBytes(Number(x.v.size) || 0)}${x.v.smallSize ? ` + ${fmtBytes(x.v.smallSize)}` : ''}`)))) : h('p', { class: 'muted' }, 'Nog geen geüploade afbeeldingen.'),
    all.length > galShown ? h('button', { class: 'ghost', style: 'margin-top:12px', onclick: () => { galShown += 12; render(); } }, `${tr('Meer tonen')} (${all.length - galShown})`) : null);
}
async function copyMissing(items) {
  copyProblem = '';
  const step = (i, n) => { copying = `⏳ ${i} / ${n}`; if (tab === 'store' && sub.store === 'images') { const b = document.querySelector('.copy-box button'); if (b) { b.textContent = copying; b.disabled = true; } } };
  const res = await makeCopies(items, step);
  copying = '';
  if (res.failed) copyProblem = `⚠️ ${res.failed} ${tr('kopie(ën) mislukt. Staan de nieuwste databaseregels in Firebase? Melding:')} ${res.error}`;
  else toast(tr('Kopieën gemaakt ✓'));
  load();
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
  if (showArchive === 'months') return renderGameMonths();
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
      h('button', { class: 'pill small' + (showArchive ? ' active' : ''), onclick: () => { showArchive = true; selected.clear(); render(); } }, `📦 ${tr('Archief')} (${nArch})`),
      monthsPill(gameMonthRows().length, () => { showArchive = 'months'; selected.clear(); render(); }, false)),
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
  if (!confirm(tr('De inloghistorie van deze quizmaster wissen, ook het maandoverzicht? Naam en e-mailadres blijven bewaard.'))) return;
  try { await update(r(`users/${uid}`), { logins: null, visits: null, visitArchive: null }); toast(tr('Gewist ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

const DAY = 24 * 60 * 60 * 1000;
// Forgotten games: nothing happened for 24 hours (the last step of the quizmaster, or the start for older games).
function oldGames() {
  const cutoff = Date.now() - DAY;
  const pub = Object.entries(data.games || {}).filter(([, g]) => (Number(g.active) || g.created || 0) < cutoff).map(([c]) => c);
  const priv = [];
  for (const [uid, x] of Object.entries(hosts())) {
    for (const c of Object.keys(x.games || {})) if (!data.games?.[c] || pub.includes(c)) priv.push(`hosts/${uid}/games/${c}`);
  }
  return { pub, priv };
}

// Opening this page closes forgotten games by itself (there is no server that can do it at night).
let gamesNote = '';
async function autoCloseGames() {
  // Unused QR codes of big screens (older than a day) are removed too.
  try {
    const pairs = (await get(r('pair'))).val() || {};
    const upd = {};
    Object.entries(pairs).forEach(([id, p]) => { if (!p || Number(p.created || 0) < Date.now() - DAY) upd[`pair/${id}`] = null; });
    if (Object.keys(upd).length) await update(r('/'), upd);
  } catch { /* next time */ }
  const { pub, priv } = oldGames();
  if (!pub.length && !priv.length) return false;
  const upd = {};
  pub.forEach(c => { upd[`games/${c}`] = null; });
  priv.forEach(p => { upd[p] = null; });
  try { await update(r('/'), upd); } catch { return false; }
  gamesNote = `🧹 ${pub.length} ${tr(pub.length === 1 ? 'vergeten spel afgesloten' : 'vergeten spellen afgesloten')} ${tr('(24 uur niets gebeurd).')}`;
  return true;
}

function renderClean() {
  const { pub, priv } = oldGames();
  const oldLog = Object.entries(gamelog()).filter(([, g]) => (g.started || 0) < Date.now() - 365 * DAY).map(([k]) => k);
  return h('div', { class: 'card' },
    h('h2', {}, 'Opruimen'),
    h('p', {}, 'Elk spel dat wordt gestart blijft in de database staan tot de quizmaster op "Quiz afsluiten" klikt. Een spel waarin 24 uur niets is gebeurd, wordt vanzelf afgesloten zodra de quizmaster de app opent of jij deze pagina opent. Met de knop kun je het ook zelf doen. Quizzen zelf en het logboek blijven gewoon bewaard.'),
    h('p', {}, `${tr('Spellen zonder activiteit in de laatste 24 uur')}: ${pub.length} · ${tr('losse spelkopieën')}: ${priv.length}`),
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
    h('h3', {}, '📚 Oude inlogs en spellen'),
    h('p', {}, 'Inlogs en gespeelde spellen ouder dan een jaar worden vanzelf samengevat per persoon per maand, zodra je deze beheerpagina opent. De losse regels worden dan verwijderd. Het maandoverzicht is heel klein.'),
    h('label', { class: 'inline' }, tr('Maandoverzicht bewaren: '),
      h('select', { onchange: e => setKeepYears(Number(e.target.value)) },
        [[0, 'altijd'], [1, '1 jaar'], [2, '2 jaar'], [3, '3 jaar'], [5, '5 jaar'], [10, '10 jaar']].map(([v, l]) =>
          h('option', { value: v, selected: keepYears() === v ? 'selected' : null }, tr(l))))),
    h('p', { class: 'muted' }, 'Ouder dan dit wordt het maandoverzicht vanzelf verwijderd. Je kunt het ook zelf opruimen bij 🔑 Inlogs en 🎮 Gespeelde spellen onder 📚 Maandoverzicht.'));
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
        roundName(rd.title) ? h('h3', { 'data-notr': '' }, `${ri + 1}. ${rd.title}`) : h('h3', {}, `Ronde ${ri + 1}`),
        h('ol', { class: 'view-questions', 'data-notr': '' }, rd.questions.map(qq => h('li', {},
          h('div', {}, qq.text || '–', qq.image ? h('span', { class: 'muted small' }, qq.image.url ? ' 🔗🖼️' : ' 📤🖼️') : null,
            qq.answerImage ? h('span', { class: 'muted small', title: tr('Afbeelding bij het antwoord') }, qq.answerImage.url ? ' · ✅🔗🖼️' : ' · ✅📤🖼️') : null),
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
  const upd = { [`hosts/${uid}`]: null, [`users/${uid}`]: null, [`uploads/${uid}`]: null, [`uploadRequests/${uid}`]: null,
    [`feedback/${uid}`]: null, [`feedbackShots/${uid}`]: null, [`feedbackReplies/${uid}`]: null, [`feedbackCount/${uid}`]: null };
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
  const big = Number(g.imageBytes) || 0;
  return { players, bytes: big + (Number(g.imageSmall) || big) * (players || 10), guessed: !g.players && !live };
}

const todayDownload = () => Object.values(gamelog()).filter(g => g.started && new Date(g.started).toDateString() === today()).reduce((n, g) => n + gameDownload(g).bytes, 0);
function renderDownloads() {
  // Download meter
  const logs = Object.values(gamelog()).sort((a, b) => (b.started || 0) - (a.started || 0));
  const todayBytes = todayDownload();
  const pct = Math.min(100, todayBytes / DAY_DOWNLOAD * 100);
  const withImgs = logs.filter(g => Number(g.imageBytes) > 0).slice(0, 15);
  return h('div', { class: 'card' },
    h('h2', {}, '📶 Downloads door afbeeldingen'),
    h('p', {}, `Vandaag (schatting): ${mbText(todayBytes)} van 360 MB per dag`),
    h('div', { class: 'meter' }, h('div', { class: 'meter-fill' + (pct > 70 ? ' high' : ''), style: `width:${Math.max(pct, 0.5)}%` })),
    h('p', { class: 'muted' }, 'Het scherm van de quizmaster laadt de grote afbeelding, elke telefoon de kleine kopie. Schatting = grote afbeeldingen + kleine kopieën × spelers. Staan de afbeeldingen nog op het apparaat van de quizmaster, dan is het echt minder. Bij een spel dat nog loopt of zonder bekend aantal spelers reken ik met 10. Afbeeldingen via een link tellen niet mee, en de rest van een quiz is klein. Het echte getal zie je in de ',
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
        if (qq?.answerImage?.id) upd[`hosts/${uid}/quizzes/${qid}/rounds/${ri}/questions/${qi}/answerImage`] = null;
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

// ---------- logins (visits) and the month overview ----------
let archiveNote = '';
const YEAR = 365 * DAY;
const keepYears = () => Number(data.adminSettings?.archiveYears) || 0;
const monthOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const safeKey = s => String(s || '?').replace(/[.#$/[\]]/g, ',').slice(0, 80) || '?';
const monthLabel = m => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const devText = v => [v.model || tr(TYPE_NAME[v.type] || ''), v.os].filter(Boolean).join(' · ');

async function setKeepYears(y) {
  try { await update(r('adminSettings'), { archiveYears: y }); toast(tr('Opgeslagen ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

// Runs every time the admin page loads: summarize everything older than a year, drop old summaries.
async function autoArchive() {
  const cutoff = Date.now() - YEAR;
  const upd = {};
  let nV = 0, nG = 0, nOld = 0;
  for (const [uid, u] of Object.entries(users())) {
    const add = {};
    for (const [id, v] of Object.entries(u.visits || {})) {
      if (!v || (v.t || 0) >= cutoff) continue;
      const m = monthOf(v.t || 0);
      const cur = add[m] || (add[m] = JSON.parse(JSON.stringify(u.visitArchive?.[m] || { n: 0, types: {}, devices: {} })));
      cur.n++; cur.first = Math.min(cur.first || Infinity, v.t); cur.last = Math.max(cur.last || 0, v.t);
      cur.types[v.type || 'pc'] = (cur.types[v.type || 'pc'] || 0) + 1;
      const dk = safeKey(devText(v));
      cur.devices[dk] = (cur.devices[dk] || 0) + 1;
      upd[`users/${uid}/visits/${id}`] = null; nV++;
    }
    Object.entries(add).forEach(([m, v]) => { upd[`users/${uid}/visitArchive/${m}`] = v; });
    for (const day of Object.keys(u.logins || {})) if (new Date(day).getTime() < cutoff) upd[`users/${uid}/logins/${day}`] = null;
  }
  const gAdd = {};
  for (const [id, g] of Object.entries(gamelog())) {
    if (!g || (g.started || 0) >= cutoff) continue;
    const m = monthOf(g.started || 0), host = g.host || 'onbekend';
    const k = m + '/' + host;
    const cur = gAdd[k] || (gAdd[k] = JSON.parse(JSON.stringify(data.gamelogArchive?.[m]?.[host] || { n: 0, players: 0, finished: 0, titles: {} })));
    cur.n++; cur.players += Number(g.players) || 0; if (g.finished) cur.finished++;
    if (g.hostName) cur.hostName = g.hostName;
    const tk = safeKey(g.title);
    cur.titles[tk] = (cur.titles[tk] || 0) + 1;
    upd[`gamelog/${id}`] = null; nG++;
  }
  Object.entries(gAdd).forEach(([k, v]) => { upd[`gamelogArchive/${k}`] = v; });
  const keep = keepYears();
  if (keep) {
    const oldest = monthOf(Date.now() - keep * YEAR);
    for (const [uid, u] of Object.entries(users())) for (const m of Object.keys(u.visitArchive || {})) if (m < oldest) { upd[`users/${uid}/visitArchive/${m}`] = null; nOld++; }
    for (const m of Object.keys(data.gamelogArchive || {})) if (m < oldest) { upd[`gamelogArchive/${m}`] = null; nOld++; }
  }
  if (!Object.keys(upd).length) return false;
  try {
    await update(r('/'), upd);
    archiveNote = [nV ? `${nV} ${tr(nV === 1 ? 'oude inlog' : 'oude inlogs')}` : '', nG ? `${nG} ${tr(nG === 1 ? 'oud spel' : 'oude spellen')}` : ''].filter(Boolean).join(' + ');
    archiveNote = (archiveNote ? `📚 ${archiveNote} ${tr('samengevat in het maandoverzicht.')}` : '') + (nOld ? ` ${tr('Maandoverzicht ouder dan de bewaartermijn opgeruimd')} (${nOld}).` : '');
    return true;
  } catch { return false; }
}

function monthsPill(n, onclick, active) {
  return h('button', { class: 'pill small' + (active ? ' active' : ''), onclick }, `📚 ${tr('Maandoverzicht')} (${n})`);
}

function visitRows() {
  const rows = [];
  for (const [uid, u] of Object.entries(users())) {
    if (filterUid && uid !== filterUid) continue;
    for (const [id, v] of Object.entries(u.visits || {})) if (v) rows.push({ uid, id, v });
  }
  return rows.sort((a, b) => (b.v.t || 0) - (a.v.t || 0));
}
function visitMonthRows() {
  const rows = [];
  for (const [uid, u] of Object.entries(users())) {
    if (filterUid && uid !== filterUid) continue;
    for (const [m, v] of Object.entries(u.visitArchive || {})) rows.push({ uid, m, v, key: `${uid}|${m}` });
  }
  return rows.sort((a, b) => b.m.localeCompare(a.m) || nameOf(a.uid).localeCompare(nameOf(b.uid)));
}
function gameMonthRows() {
  const rows = [];
  for (const [m, hostsOfMonth] of Object.entries(data.gamelogArchive || {})) {
    for (const [host, v] of Object.entries(hostsOfMonth || {})) {
      if (filterUid && host !== filterUid) continue;
      rows.push({ uid: host, m, v, key: `${host}|${m}` });
    }
  }
  return rows.sort((a, b) => b.m.localeCompare(a.m) || nameOf(a.uid).localeCompare(nameOf(b.uid)));
}

const topList = obj => Object.entries(obj || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} (${n})`).join(', ');

function checkboxCell(key) {
  return h('td', {}, h('input', { type: 'checkbox', checked: selected.has(key), onchange: e => { if (e.target.checked) selected.add(key); else selected.delete(key); render(); } }));
}
function checkAllCell(keys) {
  const all = keys.length && keys.every(k => selected.has(k));
  return h('th', {}, h('input', { type: 'checkbox', checked: all, title: tr('Alles selecteren'), onchange: e => { keys.forEach(k => (e.target.checked ? selected.add(k) : selected.delete(k))); render(); } }));
}

function renderLogins() {
  const rowsAll = visitRows();
  const nArch = rowsAll.filter(x => x.v.archived).length;
  const months = visitMonthRows();
  const pills = h('div', { class: 'row wrap' },
    h('button', { class: 'pill small' + (visitView === 'now' ? ' active' : ''), onclick: () => { visitView = 'now'; selected.clear(); render(); } }, `🔑 ${tr('Actueel')} (${rowsAll.length - nArch})`),
    h('button', { class: 'pill small' + (visitView === 'archived' ? ' active' : ''), onclick: () => { visitView = 'archived'; selected.clear(); render(); } }, `📦 ${tr('Archief')} (${nArch})`),
    monthsPill(months.length, () => { visitView = 'months'; selected.clear(); render(); }, visitView === 'months'));
  const head = h('div', { class: 'row between wrap' }, h('h2', {}, '🔑 Inlogs'), filterBar());
  if (visitView === 'months') {
    const keys = months.map(x => x.key);
    [...selected].forEach(k => { if (!keys.includes(k)) selected.delete(k); });
    return h('div', { class: 'card' }, head, pills,
      h('p', { class: 'muted' }, 'Inlogs ouder dan een jaar, samengevat per persoon per maand.'),
      selected.size ? h('div', { class: 'row wrap bulk-bar' }, h('strong', {}, `${selected.size} ${tr('geselecteerd')}`),
        h('button', { class: 'ghost small danger', onclick: () => deleteVisitMonths([...selected]) }, '🗑️ Verwijderen')) : null,
      months.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'admin-table' },
        h('thead', {}, h('tr', {}, checkAllCell(keys), ['Maand', 'Quizmaster', 'Bezoeken', 'Apparaten', 'Eerste – laatste', ''].map(t => h('th', {}, tr(t))))),
        h('tbody', {}, months.map(({ uid, m, v, key }) => h('tr', { class: selected.has(key) ? 'sel' : '' },
          checkboxCell(key),
          h('td', {}, monthLabel(m)),
          h('td', { 'data-notr': '' }, nameOf(uid)),
          h('td', {}, String(v.n || 0)),
          h('td', { class: 'small', 'data-notr': '' }, Object.entries(v.types || {}).map(([t, n]) => `${TYPE_ICON[t] || ''}${n}`).join(' '), h('div', { class: 'muted' }, topList(v.devices))),
          h('td', { class: 'small' }, `${fmtDate(v.first)} – ${fmtDate(v.last)}`),
          h('td', {}, h('button', { class: 'ghost small danger', title: tr('Verwijderen'), onclick: () => deleteVisitMonths([key]) }, '🗑️'))))))) 
        : h('p', { class: 'muted' }, 'Nog geen maandoverzicht. Dat ontstaat vanzelf als inlogs ouder dan een jaar zijn.'));
  }
  const rows = rowsAll.filter(x => (visitView === 'archived') === !!x.v.archived);
  const keys = rows.map(x => `${x.uid}|${x.id}`);
  [...selected].forEach(k => { if (!keys.includes(k)) selected.delete(k); });
  const arch = visitView === 'archived';
  return h('div', { class: 'card' }, head, pills,
    h('p', { class: 'muted' }, 'Elke keer dat iemand de quizmasterpagina opent, met tijd en apparaat. Een iPhone zegt alleen "iPhone", en een computer geeft geen merk of naam door.'),
    selected.size ? h('div', { class: 'row wrap bulk-bar' }, h('strong', {}, `${selected.size} ${tr('geselecteerd')}`),
      h('button', { class: 'ghost small', onclick: () => archiveVisits([...selected], !arch) }, arch ? '↩️ Terugzetten' : '📦 Archiveren'),
      h('button', { class: 'ghost small danger', onclick: () => deleteVisits([...selected]) }, '🗑️ Verwijderen')) : null,
    rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'admin-table' },
      h('thead', {}, h('tr', {}, checkAllCell(keys), ['Wanneer', 'Quizmaster', 'Apparaat', 'Systeem', 'Browser', ''].map(t => h('th', {}, tr(t))))),
      h('tbody', {}, rows.map(({ uid, id, v }) => {
        const key = `${uid}|${id}`;
        return h('tr', { class: selected.has(key) ? 'sel' : '' },
          checkboxCell(key),
          h('td', { class: 'nowrap' }, fmtTime(v.t)),
          h('td', { 'data-notr': '' }, nameOf(uid)),
          h('td', { 'data-notr': '' }, `${TYPE_ICON[v.type] || ''} ${v.model || tr(TYPE_NAME[v.type] || '')}`, v.scr ? h('div', { class: 'muted small' }, v.scr) : null),
          h('td', { 'data-notr': '' }, v.os || '–'),
          h('td', { 'data-notr': '' }, v.br || '–'),
          h('td', { class: 'nowrap' },
            h('button', { class: 'ghost small', title: tr(arch ? 'Terugzetten' : 'Archiveren'), onclick: () => archiveVisits([key], !arch) }, arch ? '↩️' : '📦'), ' ',
            h('button', { class: 'ghost small danger', title: tr('Verwijderen'), onclick: () => deleteVisits([key]) }, '🗑️')));
      })))) : h('p', { class: 'muted' }, arch ? 'Het archief is leeg.' : 'Nog geen inlogs.'));
}

const splitKey = k => { const i = k.indexOf('|'); return [k.slice(0, i), k.slice(i + 1)]; };
async function archiveVisits(keys, on) {
  const upd = {};
  keys.forEach(k => { const [uid, id] = splitKey(k); upd[`users/${uid}/visits/${id}/archived`] = on ? true : null; });
  try { await update(r('/'), upd); selected.clear(); toast(tr(on ? 'Gearchiveerd ✓' : 'Teruggezet ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}
async function deleteVisits(keys) {
  if (!confirm(tr('Deze inlogs definitief verwijderen?') + ` (${keys.length})`)) return;
  const upd = {};
  keys.forEach(k => { const [uid, id] = splitKey(k); upd[`users/${uid}/visits/${id}`] = null; });
  try { await update(r('/'), upd); selected.clear(); toast(tr('Verwijderd ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}
async function deleteVisitMonths(keys) {
  if (!confirm(tr('Deze maanden uit het overzicht verwijderen?') + ` (${keys.length})`)) return;
  const upd = {};
  keys.forEach(k => { const [uid, m] = splitKey(k); upd[`users/${uid}/visitArchive/${m}`] = null; });
  try { await update(r('/'), upd); selected.clear(); toast(tr('Verwijderd ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}

function renderGameMonths() {
  const all = Object.entries(gamelog()).filter(([, g]) => !filterUid || g.host === filterUid);
  const nArch = all.filter(([, g]) => g.archived).length;
  const months = gameMonthRows();
  const keys = months.map(x => x.key);
  [...selected].forEach(k => { if (!keys.includes(k)) selected.delete(k); });
  return h('div', { class: 'card' },
    h('div', { class: 'row between wrap' }, h('h2', {}, '📚 Maandoverzicht'), filterBar()),
    h('div', { class: 'row wrap' },
      h('button', { class: 'pill small', onclick: () => { showArchive = false; selected.clear(); render(); } }, `🎮 ${tr('Actueel')} (${all.length - nArch})`),
      h('button', { class: 'pill small', onclick: () => { showArchive = true; selected.clear(); render(); } }, `📦 ${tr('Archief')} (${nArch})`),
      monthsPill(months.length, () => {}, true)),
    h('p', { class: 'muted' }, 'Gespeelde spellen ouder dan een jaar, samengevat per quizmaster per maand.'),
    selected.size ? h('div', { class: 'row wrap bulk-bar' }, h('strong', {}, `${selected.size} ${tr('geselecteerd')}`),
      h('button', { class: 'ghost small danger', onclick: () => deleteGameMonths([...selected]) }, '🗑️ Verwijderen')) : null,
    months.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'admin-table' },
      h('thead', {}, h('tr', {}, checkAllCell(keys), ['Maand', 'Quizmaster', 'Spellen', 'Spelers', 'Quizzen', ''].map(t => h('th', {}, tr(t))))),
      h('tbody', {}, months.map(({ uid, m, v, key }) => h('tr', { class: selected.has(key) ? 'sel' : '' },
        checkboxCell(key),
        h('td', {}, monthLabel(m)),
        h('td', { 'data-notr': '' }, v.hostName || nameOf(uid)),
        h('td', {}, `${v.n || 0} (${v.finished || 0} ✅)`),
        h('td', {}, String(v.players || 0)),
        h('td', { class: 'small', 'data-notr': '' }, topList(v.titles)),
        h('td', {}, h('button', { class: 'ghost small danger', title: tr('Verwijderen'), onclick: () => deleteGameMonths([key]) }, '🗑️'))))))) 
      : h('p', { class: 'muted' }, 'Nog geen maandoverzicht. Dat ontstaat vanzelf als spellen ouder dan een jaar zijn.'));
}
async function deleteGameMonths(keys) {
  if (!confirm(tr('Deze maanden uit het overzicht verwijderen?') + ` (${keys.length})`)) return;
  const upd = {};
  keys.forEach(k => { const [host, m] = splitKey(k); upd[`gamelogArchive/${m}/${host}`] = null; });
  try { await update(r('/'), upd); selected.clear(); toast(tr('Verwijderd ✓')); load(); } catch (e) { toast(e.message, 'err'); }
}
