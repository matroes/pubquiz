import {
  configured, auth, r, get, set, update, remove, onValue, onAuthStateChanged, loginWithGoogle, signOut, signInAnonymously, serverTimestamp, serverNow,
} from './fb.js?v=20261225b';
import {
  DIFFICULTIES, TYPES, SCORE_WHEN, SCORE_WHO, difficulty, newQuestion, changeType, list, cleanQuiz,
  validateQuiz, publicQuestion, answerLabel, answerKey, questionPoints, totals, ranking, parseImport, makePrompt, openAccepted, normAnswer,
  LANGUAGES, langName, translationStatus, TIMER_MODES, questionSeconds, isExact, roundName, AUTO_NEXT_SECONDS, revealData, buildReview, roundMax, roundSpread, validTr, makeTranslatePrompt, translationItems, applyTranslations, ui, formatNumber,
  quizMinutes, roundMinutes, fmtMinutes, makeCheckPrompt, applyCheck,
  tieGroups, applyTiebreak, localQuestion, questionProblems,
} from './logic.js?v=20261225b';
import { openPreview } from './preview.js?v=20261225b';
import { h, mount, toast, notConfigured, podium, podiumAnnounce, drumLine, confetti, scoreboard, diffBadge, countdown, startTicker, reviewList, shareButton } from './ui.js?v=20261225b';
import { THEMES, CUSTOM, resolveTheme, applyTheme, syncDecor, themeLabel } from './themes.js?v=20261225b';
import { decorThumb, gameDecor, enterStyle, titleSize } from './decor.js?v=20261225b';
import { podiumNow, syncFilm, stopFilm, hasFilm, climbTime, CLIMB_AT, ROLL_WINNER } from './podium.js?v=20261225b';
import { play, playFile, stopFiles, loadSounds, preview, SOUND_NAMES, setSound, soundOn } from './sounds.js?v=20261225b';
import { startMusic, stopMusic, musicBlocked } from './music.js?v=20261225b';
import { setupIdle } from './idle.js?v=20261225b';
import { deviceInfo, deviceKind } from './device.js?v=20261225b';
import {
  MB, imageBox, compress, readImage, saveUpload, deleteImages, orphanImages, quizzesUsage, addRefs, dropRefs, syncRefs, usedBytes, usedSmall, keepImages, addSmallCopies, smallBytes, quizImages, quizImageBytes, fmtBytes, DEFAULT_LIMIT, AVG, DAY_DOWNLOAD,
} from './images.js?v=20261225b';
import qrcode from './qrcode.js?v=20261225b';
import { tr, portalLang, startAutoTranslate, langSwitch } from './i18n.js?v=20261225b';
import { aaButton } from './a11y.js?v=20261225b';
import { installSlot } from './pwa.js?v=20261225b';
import { resultImage, inviteImage, shareCanvas, saveCanvas, downloadBlob } from './share-img.js?v=20261225b';
import { setupConn, redrawConn } from './conn.js?v=20261225b';
import { openFeedback, replyBanner, unreadReplies, tidyReplies } from './feedback.js?v=20261225b';
import { setupUpdate, maybeUpdate, quietFor } from './update.js?v=20261225b';

startAutoTranslate();
// A running quiz always stays connected (timers and test players run here). Otherwise: disconnect after 10 idle minutes.
setupIdle({
  keepAlive: () => currentView === 'screen' || (currentView === 'game' && !!game && (screenMode || game.state?.phase !== 'final' || (game.podiumStep ?? 0) < list(game.final).length)),
  text: () => tr('💤 Verbinding gepauzeerd na 10 minuten zonder activiteit. Klik hier om verder te gaan.'),
});
const PT = () => ui(portalLang);
// A new version is only loaded at a quiet moment: in Mijn quizzen, in the editor after saving (and not while typing),
// or in the waiting room / after the podium when the big screen is off. Never during a running quiz.
setupUpdate({
  safe: () => {
    if (currentView === 'list' || currentView === 'login') return true;
    if (currentView === 'edit') return !saveTimer && !saving && quietFor() > 20000;
    if (currentView === 'game' && game && !tvMode && !wantsStage()) {
      const st = game.state || {};
      return st.phase === 'lobby' || (st.phase === 'final' && podiumView().done);
    }
    return false;
  },
  beforeReload: () => {
    leaving = true; // an update is not an accident: no "leave this site?" question
    if (currentView === 'edit' && editId) { sessionStorage.setItem('resumeEdit', editId); sessionStorage.setItem('resumeOpen', JSON.stringify(openState())); }
  },
});

const app = document.getElementById('app');
// v11: what this device is decides which choices and words it gets. All choices stay reachable if the guess is wrong.
const DEVICE = deviceKind();
const thisDevice = DEVICE === 'pc' ? 'deze computer' : 'dit apparaat';
// Closing the tab by accident during a quiz: the browser asks first. Not when the app reloads by itself.
let leaving = false;
const reloadPage = () => { leaving = true; location.reload(); };
window.addEventListener('beforeunload', e => {
  if (leaving || currentView !== 'game' || !game || game.test) return;
  const st = game.state || {};
  if (st.phase === 'lobby' && !playerCount()) return;
  if (st.phase === 'final' && podiumView().done) return;
  e.preventDefault(); e.returnValue = '';
});
let user = null;
let quizzes = {};
let quizzesLoaded = false; // the help opens by itself only when we know for sure there are no quizzes
let unsubQuizzes = null;
let unsubGame = null;

if (!configured) mount(app, notConfigured());
else onAuthStateChanged(auth, async u => {
  // The big screen ("📺 Groot scherm") never logs in with Google: it gets an anonymous account and waits for the phone.
  if (screenMode) {
    user = u;
    if (!u) { signInAnonymously(auth).catch(e => toast(e.message, 'err')); return; }
    return startScreen();
  }
  if (u && u.isAnonymous) { signOut(auth); return; }
  user = u;
  if (unsubQuizzes) { unsubQuizzes(); unsubQuizzes = null; }
  unsubUploads.forEach(f => f()); unsubUploads = [];
  if (!u) return showLogin();
  if (!(await checkAccess(u))) return;
  watchUploads(u.uid);
  unsubQuizzes = onValue(r(`hosts/${u.uid}/quizzes`), snap => {
    quizzes = snap.val() || {};
    quizzesLoaded = true;
    if (currentView === 'list' && resumeEditor()) return;
    if (currentView === 'list') showList();
  });
  await closeForgottenGames(u.uid);
  // Opened by scanning the QR code of a big screen? Then connect it.
  const pid = sessionStorage.getItem('pairId');
  if (pid) { sessionStorage.removeItem('pairId'); if (await claimPair(pid)) return; }
  const active = localStorage.getItem('activeGame');
  if (active) return showGame(active);
  showList();
  resumeEditor();
});

let currentView = '';
let isAdmin = false;

// ---------- Two screens: the big screen (tv or laptop) and the phone of the quizmaster ----------
// The big screen shows a QR code; the quizmaster scans it with the phone, picks a quiz and starts it there.
// The phone then works as the remote control, the big screen only shows the quiz (with a small ⚙️ panel).
const PAIR_TTL = 10 * 60 * 1000;
{
  const q = new URLSearchParams(location.search);
  if (q.get('koppel')) { sessionStorage.setItem('pairId', q.get('koppel')); history.replaceState(null, '', location.pathname); }
  // From the player page on a tv: straight to the big screen.
  if (q.get('scherm')) { sessionStorage.setItem('screenMode', '1'); history.replaceState(null, '', location.pathname); }
}
let screenMode = sessionStorage.getItem('screenMode') === '1';
let pairId = null;
let unsubPair = null;
let pairTimer = null;
let pairedScreen = null; // on the phone: { id, screen } of a connected big screen, before the quiz starts

const pairUrl = id => new URL(`./quizmaster.html?koppel=${id}`, location.href).href;
const randomId = n => Array.from({ length: n }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

const goFullscreen = () => { try { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch?.(() => {}); } catch { /* not allowed */ } };
function enterScreenMode() {
  goFullscreen(); // the click allows it; no address bar on the big screen
  sessionStorage.setItem('screenMode', '1');
  screenMode = true;
  if (user && !user.isAnonymous) startScreen();
  else if (!user) signInAnonymously(auth).catch(e => toast(e.message, 'err'));
  else startScreen();
}

function exitScreenMode() {
  stopPair(true);
  sessionStorage.removeItem('screenMode');
  sessionStorage.removeItem('screenGame');
  if (unsubGame) { unsubGame(); unsubGame = null; }
  const anon = user?.isAnonymous;
  screenMode = false;
  document.body.classList.remove('tv', 'screen-mode');
  if (anon) signOut(auth); else reloadPage();
}

function stopPair(removeNode) {
  if (unsubPair) { unsubPair(); unsubPair = null; }
  clearTimeout(pairTimer);
  if (removeNode && pairId) remove(r(`pair/${pairId}`)).catch(() => {});
  pairId = null;
}

async function newPair(code = null) {
  const id = randomId(10);
  await set(r(`pair/${id}`), { screen: user.uid, created: serverTimestamp(), game: code });
  return id;
}

async function startScreen() {
  document.body.classList.add('screen-mode');
  const saved = sessionStorage.getItem('screenGame');
  if (saved) {
    try {
      const g = (await get(r(`games/${saved}/screen`))).val();
      if (g === user.uid) return showGame(saved);
    } catch { /* show a new QR code */ }
    sessionStorage.removeItem('screenGame');
  }
  showPairScreen();
}

// v11: this QR code is for the quizmaster. The red edge and the line for players prevent that guests scan it.
const onlyHost = () => h('div', { class: 'only-host' }, '🔒 Alleen voor de quizmaster');
function pairCard(id, ...extra) {
  return h('div', { class: 'card center stage pair-card' }, onlyHost(),
    h('h2', {}, 'Koppel je telefoon om de quiz te bedienen'),
    qrImage(pairUrl(id)),
    h('div', { class: 'players-wait' }, h('strong', {}, '👥 Speel je mee? Nog even wachten.'), h('div', {}, 'De QR-code voor spelers verschijnt hierna op dit scherm.')),
    extra);
}

// "Met mijn telefoon", chosen on a computer: the quiz is open, and this computer first shows the QR code for the phone of
// the quizmaster. Once connected it becomes the big screen and the phone the remote control (see isHelper).
let stage = null;
const wantsStage = () => !screenMode && !!game && sessionStorage.getItem('pairStage') === gameCode && !isRemote();
function openStage() { goFullscreen(); sessionStorage.setItem('pairStage', gameCode); renderGame(); }
function dropStage() {
  sessionStorage.removeItem('pairStage');
  if (!stage) return;
  stage.un?.(); clearTimeout(stage.timer);
  if (stage.id) remove(r(`pair/${stage.id}`)).catch(() => {});
  stage = null;
}
function endStage(connected) {
  dropStage();
  if (connected) { toast(tr('📱 Telefoon gekoppeld')); if (!tvMode) toggleTv(); else renderGame(); return; }
  if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
  renderGame();
}
async function showStage() {
  if (stage?.code === gameCode) return; // every change of the game redraws: keep the same QR code
  const me = stage = { code: gameCode };
  try { me.id = await newPair(gameCode); } catch (e) { if (stage === me) { endStage(false); toast(tr('Kan geen verbinding maken:') + ' ' + e.message, 'err'); } return; }
  if (stage !== me) { remove(r(`pair/${me.id}`)).catch(() => {}); return; }
  mount(app, header(h('button', { class: 'ghost small', onclick: goFullscreen }, '⛶ Volledig scherm'), h('button', { class: 'ghost small stop', onclick: endQuiz }, 'Quiz afsluiten')),
    pairCard(me.id, h('button', { class: 'ghost', onclick: () => endStage(false) }, `💻 Toch met ${thisDevice} bedienen`)));
  me.un = onValue(r(`pair/${me.id}`), snap => { if (stage === me && snap.val()?.host) setTimeout(() => { if (stage === me) endStage(true); }, 0); });
  me.timer = setTimeout(() => { if (stage !== me) return; me.un?.(); remove(r(`pair/${me.id}`)).catch(() => {}); stage = null; if (wantsStage()) showStage(); }, PAIR_TTL - 60 * 1000);
}

// How to connect a big screen to this phone.
const connectSteps = () => h('ol', { class: 'small-steps connect-steps' },
  h('li', {}, 'Open Mr Pubquiz op de tv of laptop.'),
  h('li', {}, 'Kies daar QuizMstR en dan "📺 Gebruik als groot scherm".'),
  h('li', {}, 'Scan de QR-code met deze telefoon.'));
function connectHelp() {
  openModal(h('h3', {}, '📺 ', h('span', {}, 'Groot scherm koppelen')), connectSteps(),
    h('p', { class: 'muted small' }, 'Een groot scherm dat al gekoppeld was, gaat na herladen vanzelf verder.'),
    isRemote() ? null : h('button', { class: 'link-btn', onclick: () => { closeModal(); toggleTv(); } }, 'Laat je dit scherm zelf op de tv zien (casten)? Tik dan hier.'),
    h('button', { class: 'big-btn', onclick: closeModal }, 'Sluiten'));
}

async function showPairScreen() {
  currentView = 'screen';
  game = null;
  document.body.classList.remove('tv');
  applyTheme(null);
  stopPair(true);
  let id;
  try { id = await newPair(); } catch (e) { mount(app, h('div', { class: 'card warn' }, tr('Kan geen verbinding maken:') + ' ' + e.message)); return; }
  pairId = id;
  const status = h('p', { class: 'pair-status muted' }, 'Wacht op je telefoon…');
  mount(app, h('header', { class: 'top screen-top' },
    h('h1', { class: 'brand' }, h('img', { class: 'brand-logo', src: 'icons/logo-128.png', width: 30, height: 30, alt: '' }), h('span', { 'data-notr': '' }, 'Mr Pubquiz')),
    h('div', { class: 'top-actions' }, aaButton(h, portalLang), langSwitch(h, reloadPage),
      h('button', { class: 'ghost small keep-tv', onclick: goFullscreen }, '⛶ Volledig scherm'),
      h('button', { class: 'ghost small keep-tv', onclick: () => openFit() }, '📐 Beeld passend'),
      h('button', { class: 'ghost small', onclick: exitScreenMode }, '✕ Stoppen als groot scherm'))),
  pairCard(id, status, h('p', { class: 'muted small' }, 'Log op je telefoon in als quizmaster, kies een quiz en start hem. Dit scherm laat de quiz dan vanzelf zien.')));
  unsubPair = onValue(r(`pair/${id}`), snap => {
    const p = snap.val();
    if (!p || pairId !== id) return;
    if (p.game) { sessionStorage.setItem('screenGame', p.game); stopPair(true); showGame(p.game); return; }
    if (p.host) status.textContent = tr('📱 Telefoon gekoppeld! Kies op je telefoon een quiz en start hem.');
  });
  // An unused code is replaced after 9 minutes (it works for 10).
  pairTimer = setTimeout(async () => {
    if (currentView !== 'screen' || pairId !== id) return;
    const p = (await get(r(`pair/${id}`)).catch(() => null))?.val();
    if (!p?.host) showPairScreen();
  }, PAIR_TTL - 60 * 1000);
}

// On the phone: the QR code of a big screen was scanned.
async function claimPair(id) {
  let p = null;
  try { p = (await get(r(`pair/${id}`))).val(); } catch { p = null; }
  const usable = p && (p.host === user.uid || (!p.host && serverNow() - Number(p.created || 0) < PAIR_TTL));
  if (!usable) { toast(tr('Deze QR-code is verlopen of al gebruikt. Laat op het grote scherm een nieuwe zien.'), 'err'); return false; }
  if (p.game) {
    // The big screen already shows a quiz: only the quizmaster who started it can take over.
    const host = (await get(r(`games/${p.game}/host`))).val();
    if (host !== user.uid) { notYourQuiz(); return true; }
    await update(r(`pair/${id}`), { host: user.uid });
    localStorage.setItem('activeGame', p.game);
    // Paired with a computer that already runs the quiz: this phone helps (remote), the laptop stays the screen.
    if ((await get(r(`games/${p.game}/settings/display`))).val() !== 'two') sessionStorage.setItem('helperGame', p.game);
    toast(tr('📺 Groot scherm gekoppeld'));
    showGame(p.game);
    return true;
  }
  await update(r(`pair/${id}`), { host: user.uid });
  const active = localStorage.getItem('activeGame');
  if (active && (await get(r(`games/${active}/host`))).val() === user.uid) {
    await update(r(`games/${active}`), { screen: p.screen, 'settings/display': 'two', active: serverTimestamp() });
    await update(r(`pair/${id}`), { game: active });
    toast(tr('📺 Groot scherm gekoppeld'));
    showGame(active);
    return true;
  }
  pairedScreen = { id, screen: p.screen };
  toast(tr('📺 Groot scherm gekoppeld. Kies een quiz en tik op ▶ Spelen.'));
  return false;
}

function notYourQuiz() {
  currentView = 'login';
  mount(app, header(), h('div', { class: 'card center' },
    h('h2', {}, '🚫 Dit is niet jouw quiz'),
    h('p', {}, 'Alleen de quizmaster die deze quiz is begonnen, kan hem bedienen.'),
    h('button', { onclick: () => showList() }, 'Naar Mijn quizzen')));
}

// After an automatic update the editor opens again with the quiz that was open.
function resumeEditor() {
  const id = sessionStorage.getItem('resumeEdit');
  if (!id || !quizzes[id]) return false;
  sessionStorage.removeItem('resumeEdit');
  showEditor(id);
  try { restoreOpen(JSON.parse(sessionStorage.getItem('resumeOpen') || 'null')); } catch { /* everything stays folded in */ }
  sessionStorage.removeItem('resumeOpen');
  return true;
}

// A game in which nothing happened for 24 hours is closed, just like "Quiz afsluiten" (the quiz and the log stay).
// There is no server that can do this at night, so it happens when the quizmaster opens this page.
const FORGOTTEN = 24 * 60 * 60 * 1000;
async function closeForgottenGames(uid) {
  try {
    const mine = (await get(r(`hosts/${uid}/games`))).val() || {};
    const upd = {};
    for (const code of Object.keys(mine)) {
      const g = (await get(r(`games/${code}/host`))).val() === uid ? await Promise.all([get(r(`games/${code}/active`)), get(r(`games/${code}/created`))]) : null;
      const last = g ? Number(g[0].val() || g[1].val() || 0) : 0;
      if (!g || serverNow() - last > FORGOTTEN) {
        if (g) upd[`games/${code}`] = null;
        upd[`hosts/${uid}/games/${code}`] = null;
        if (localStorage.getItem('activeGame') === code) localStorage.removeItem('activeGame');
      }
    }
    if (Object.keys(upd).length) await update(r('/'), upd);
  } catch { /* try again next time */ }
}

// ---------- uploaded images: permission, usage and the request ----------
let unsubUploads = [];
let uploadInfo = null; // { allowed, limit } set by the owner
let myImages = {};     // imagesMeta: { id: { size, created, quizId } }
let myRequest = null;  // { msg, at, status }
function watchUploads(uid) {
  myReplies = {};
  const again = () => { if (currentView === 'list') showList(); };
  const watch = (path, fn) => unsubUploads.push(onValue(r(path), snap => { fn(snap.val()); again(); }, () => {}));
  watch(`uploads/${uid}`, v => { uploadInfo = v; });
  watch(`imagesMeta/${uid}`, v => { myImages = v || {}; });
  watch(`imageRefs/${uid}`, v => { myRefs = v || {}; });
  watch(`uploadRequests/${uid}`, v => { myRequest = v; });
  watch(`users/${uid}/favorites`, v => { favorites = v || {}; });
  watch(`users/${uid}/playSettings`, v => { playSettings = v || {}; });
  // v11.4: an answer to feedback; the owner gets a number on ⚙️ Beheer for new feedback and requests to upload.
  if (!isAdmin) watch(`feedbackReplies/${uid}`, v => { myReplies = v || {}; tidyReplies(uid, myReplies); });
  else {
    watch('feedback', v => { adminTodo.feedback = Object.values(v || {}).flatMap(x => Object.values(x || {})).filter(x => x && !x.item).length; });
    watch('uploadRequests', v => { adminTodo.requests = Object.values(v || {}).filter(q => q && q.status !== 'denied').length; });
  }
  // The owner has no limit, but sees how much of the 1 GB database all images together use.
  if (isAdmin) watch('imagesMeta', v => { allImagesBytes = Object.values(v || {}).reduce((n, m) => n + usedBytes(m) + usedSmall(m), 0); });
}
let allImagesBytes = 0;
let myReplies = {};
const adminTodo = { feedback: 0, requests: 0 };
const giveFeedback = () => openFeedback({ uid: user.uid, name: user.displayName || '', role: 'quizmaster', lang: portalLang, screen: () => currentView, replies: myReplies });
const badge = n => (n ? h('span', { class: 'pill-badge', 'data-notr': '' }, String(n)) : null);
const smallCopies = quiz => { if (uploadAllowed()) addSmallCopies(user.uid, quizImages(quiz), myImages); };
keepImages();
let favorites = {}; // { quizId: true }
let savedImgs = null; // the quiz as last saved, to see which images were added or removed
let myRefs = {}; // which quizzes (of anyone) use my images
const DB_LIMIT = 1024 * MB;
const uploadAllowed = () => isAdmin || uploadInfo?.allowed === true;
const uploadLimit = () => Number(uploadInfo?.limit) || DEFAULT_LIMIT;
const myUsage = () => quizzesUsage(currentView === 'edit' && edit ? { ...quizzes, [editId]: edit } : quizzes);
const uploadUsed = () => myUsage().bytes;
// Does a quiz with these images still fit in my space? (images I already have in another quiz don't count twice)
function fitsMySpace(quiz) {
  if (isAdmin) return true;
  const have = myUsage().keys;
  const extra = quizImages(quiz).filter(i => !have.has(i.owner + '/' + i.id)).reduce((n, i) => n + (Number(i.size) || 0), 0);
  if (!extra || uploadUsed() + extra <= uploadLimit()) return true;
  toast(tr('Deze quiz past niet in je ruimte voor afbeeldingen.') + ` (${fmtBytes(extra)} ${tr('nodig')}, ${fmtBytes(Math.max(0, uploadLimit() - uploadUsed()))} ${tr('vrij')})`, 'err');
  return false;
}

function ownerImagesCard() {
  const used = uploadUsed();
  const n = myUsage().count;
  const free = Math.max(0, DB_LIMIT - allImagesBytes);
  const pct = Math.min(100, allImagesBytes / DB_LIMIT * 100);
  const unused = orphanImages(myImages, myRefs);
  return h('details', { class: 'card images-card' },
    h('summary', {}, h('strong', {}, '🖼️ Afbeeldingen'), ' ', h('span', { class: 'muted', 'data-notr': '' }, `${fmtBytes(used)} · ${tr('geen limiet')}`)),
    h('p', {}, '👑 Als eigenaar heb jij geen limiet.'),
    h('p', { 'data-notr': '' }, `${tr('Jouw afbeeldingen')}: ${fmtBytes(used)} · ${n} ${tr(n === 1 ? 'afbeelding' : 'afbeeldingen')}`),
    h('p', { 'data-notr': '' }, `${tr('Alle afbeeldingen van iedereen samen')}: ${fmtBytes(allImagesBytes)} ${tr('van')} 1 GB`),
    h('div', { class: 'meter' }, h('div', { class: 'meter-fill' + (pct > 80 ? ' high' : ''), style: `width:${Math.max(pct, 0.5)}%` })),
    h('p', {}, `In de database passen nog ongeveer ${Math.floor(free / AVG.normal)} afbeeldingen in normale kwaliteit of ${Math.floor(free / AVG.high)} in hoge kwaliteit bij.`),
    h('p', { class: 'muted' }, 'De rest van de database (quizzen, logboek) is klein. Het precieze totaal zie je op de beheerpagina.'),
    unused.length ? h('button', { class: 'ghost small', onclick: async () => {
      if (!confirm(tr('Afbeeldingen die in geen enkele quiz meer staan weggooien?') + ` (${unused.length})`)) return;
      await deleteImages(user.uid, unused); toast(tr('Opgeruimd ✓'));
    } }, `🧹 ${unused.length} ongebruikte afbeelding(en) weggooien`) : null);
}

function imagesCard() {
  if (isAdmin) return ownerImagesCard();
  const used = uploadUsed();
  const limit = uploadLimit();
  const n = myUsage().count;
  const pct = Math.min(100, used / limit * 100);
  const free = Math.max(0, limit - used);
  const meter = h('div', {},
    h('div', { class: 'meter' }, h('div', { class: 'meter-fill' + (pct > 85 ? ' high' : ''), style: `width:${Math.max(pct, 0.5)}%` })),
    h('p', { 'data-notr': '' }, `${fmtBytes(used)} ${tr('van')} ${fmtBytes(limit)} ${tr('gebruikt')} · ${n} ${tr(n === 1 ? 'afbeelding' : 'afbeeldingen')}`));
  const unused = orphanImages(myImages, myRefs);
  let content;
  if (uploadAllowed()) {
    content = [meter,
      h('p', {}, `Er passen nog ongeveer ${Math.floor(free / AVG.normal)} afbeeldingen in normale kwaliteit of ${Math.floor(free / AVG.high)} in hoge kwaliteit bij.`),
      h('p', { class: 'muted' }, 'De ruimte geldt voor al je quizzen samen, ook voor afbeeldingen in quizzen die je van iemand anders hebt gekregen. Elke afbeelding telt één keer. Afbeeldingen via een link tellen niet mee en kun je onbeperkt gebruiken.'),
      unused.length ? h('button', { class: 'ghost small', onclick: async () => {
        if (!confirm(tr('Afbeeldingen die in geen enkele quiz meer staan weggooien?') + ` (${unused.length})`)) return;
        await deleteImages(user.uid, unused); toast(tr('Opgeruimd ✓'));
      } }, `🧹 ${unused.length} ongebruikte afbeelding(en) weggooien`) : null];
  } else {
    const msg = h('textarea', { rows: 2, maxlength: 300, placeholder: tr('Bericht aan de beheerder (mag leeg), bijvoorbeeld waarvoor je afbeeldingen wilt gebruiken') });
    const pending = myRequest && myRequest.status !== 'denied';
    content = [
      h('p', {}, 'Afbeeldingen via een link kun je altijd gebruiken. Zelf afbeeldingen uploaden staat standaard op slot, omdat de gratis opslag gedeeld wordt.'),
      n ? [meter, h('p', { class: 'muted' }, 'Je bestaande afbeeldingen blijven gewoon werken.')] : null,
      pending ? h('p', { class: 'ok-inline' }, `⏳ Je aanvraag is verstuurd (${new Date(myRequest.at).toLocaleDateString()}). De beheerder bekijkt hem.`)
        : [myRequest?.status === 'denied' ? h('p', { class: 'warn-inline' }, 'Je vorige aanvraag is niet goedgekeurd. Je kunt het opnieuw proberen.') : null,
          msg,
          h('button', { onclick: async () => {
            try {
              await set(r(`uploadRequests/${user.uid}`), { msg: msg.value.trim().slice(0, 300), at: Date.now(), name: user.displayName || '' });
              toast(tr('Aanvraag verstuurd ✓'));
            } catch (e) { toast(e.message, 'err'); }
          } }, '🔓 Toegang aanvragen')]];
  }
  return h('details', { class: 'card images-card' },
    h('summary', {}, h('strong', {}, '🖼️ Afbeeldingen'), ' ',
      h('span', { class: 'muted', 'data-notr': '' }, uploadAllowed() || n ? `${fmtBytes(used)} / ${fmtBytes(limit)}` : tr('uploaden op slot'))),
    content);
}

// ---------- images in the editor ----------
// key = 'image' (shown with the question) or 'answerImage' (shown when the answer is revealed).
const hasImg = i => !!(i && (i.url || i.id));
function imageArea(q, key = 'image') {
  const img = q[key];
  if (hasImg(img)) {
    return h('div', { class: 'img-edit' },
      imageBox(img, { cls: 'small' }),
      h('div', { class: 'row wrap' },
        h('span', { class: 'muted small' }, img.url ? '🔗 Afbeelding via link' : `📤 Geüploade afbeelding (${fmtBytes(img.size)})`),
        h('button', { class: 'ghost small', onclick: () => removeImage(q, key) }, '🗑 Afbeelding weghalen')),
      img.url ? h('p', { class: 'muted small' }, 'Zie je hierboven geen afbeelding? Dan staat die website het niet toe. Kies dan een andere link, of zoek de afbeelding op bijvoorbeeld Wikimedia Commons.') : null);
  }
  return h('div', { class: 'row wrap img-add' },
    h('button', { class: 'ghost small', onclick: () => addImageLink(q, key) }, '🖼️ Afbeelding via link'),
    h('button', { class: 'ghost small', onclick: () => (uploadAllowed() ? pickUpload(q, key) : toast(tr('Uploaden staat op slot. Vraag toegang aan onder 🖼️ Afbeeldingen op je startpagina. Een afbeelding via een link kan altijd.'))) },
      uploadAllowed() ? '📤 Afbeelding uploaden' : '🔒 Afbeelding uploaden'));
}

// v11: no picture yet = a small text link; after a tap you choose between a link and uploading.
const imgOpen = { image: new WeakSet(), answerImage: new WeakSet() };
const showsImage = (q, key) => hasImg(q[key]) || imgOpen[key].has(q);
function imageBlock(q, key) {
  if (!showsImage(q, key)) return null;
  const answer = key === 'answerImage';
  return fld(key, h('div', { class: 'answer-img' },
    h('div', { class: 'row between' }, h('strong', { class: 'small' }, answer ? '🖼️ Afbeelding bij het antwoord' : '🖼️ Afbeelding bij de vraag'),
      hasImg(q[key]) ? null : h('button', { class: 'ghost small', title: tr('Sluiten'), onclick: () => { imgOpen[key].delete(q); renderEditor(); } }, '✕')),
    // The second picture is optional and replaces the first one once the answer is revealed.
    answer ? h('p', { class: 'muted small' }, 'Verschijnt pas als je het antwoord laat zien, in plaats van de afbeelding bij de vraag. Bijvoorbeeld de originele foto.') : null,
    imageArea(q, key)));
}
function imageLinks(q) {
  const link = (key, label) => (showsImage(q, key) ? null : h('button', { type: 'button', class: 'link-btn', onclick: () => { imgOpen[key].add(q); renderEditor(); } }, label));
  const links = [link('image', '+ Afbeelding bij de vraag'), link('answerImage', '+ Afbeelding bij het antwoord')].filter(Boolean);
  return links.length ? h('div', { class: 'row wrap img-links' }, links) : null;
}

function addImageLink(q, key = 'image') {
  const url = (prompt(tr('Plak de link van de afbeelding (begint met https://). Tip: klik met rechts op een afbeelding en kies "Adres van afbeelding kopiëren".')) || '').trim();
  if (!url) return;
  if (!/^https?:\/\/\S+$/i.test(url)) return toast(tr('Dat is geen geldige link. Hij moet beginnen met https://'), 'err');
  q[key] = { url: url.slice(0, 1000) };
  renderEditor(); scheduleSave();
}

async function removeImage(q, key = 'image') {
  delete q[key];
  renderEditor();
  await saveNow(); // the image itself is removed once no quiz uses it any more
}

function pickUpload(q, key = 'image') {
  const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none', onchange: () => { const f = inp.files[0]; inp.remove(); if (f) uploadDialog(q, f, key); } });
  document.body.append(inp);
  inp.click();
}

async function uploadDialog(q, file, key = 'image') {
  let img;
  try { img = await readImage(file); } catch (e) { return toast(tr(e.message), 'err'); }
  let quality = 'normal';
  let result = null;
  const preview = h('div', { class: 'upload-preview' });
  const info = h('p', { 'data-notr': '' });
  const saveBtn = h('button', { class: 'big' }, 'Opslaan');
  const close = () => { URL.revokeObjectURL(img.src); dlg.remove(); };
  const refresh = async () => {
    result = await compress(img, quality);
    preview.replaceChildren(h('img', { src: result.data, alt: '' }));
    const after = uploadUsed() + result.size;
    const over = isAdmin ? allImagesBytes + result.size > DB_LIMIT : after > uploadLimit();
    info.textContent = isAdmin ? `${result.w} × ${result.h} px · ${fmtBytes(result.size)} · ${tr('geen limiet')}`
      : `${result.w} × ${result.h} px · ${fmtBytes(result.size)} · ${tr('daarna')} ${fmtBytes(after)} ${tr('van')} ${fmtBytes(uploadLimit())} ${tr('gebruikt')}`;
    info.className = over ? 'warn-inline' : 'muted';
    if (over) info.textContent += ' · ' + tr('Dit past niet meer. Kies normale kwaliteit of ruim afbeeldingen op.');
    saveBtn.disabled = over ? true : null;
  };
  const qBtn = (key, label) => h('label', { class: 'inline block' },
    h('input', { type: 'radio', name: 'upq', checked: key === quality ? true : null, onchange: () => { quality = key; refresh(); } }), ' ', label);
  saveBtn.onclick = async () => {
    if (!result) return;
    saveBtn.disabled = true; saveBtn.textContent = tr('Bezig…');
    try {
      q[key] = await saveUpload(user.uid, editId, result);
      close(); renderEditor(); scheduleSave(); toast(tr('Afbeelding opgeslagen ✓'));
    } catch (e) { toast(tr('Opslaan mislukt:') + ' ' + e.message, 'err'); saveBtn.disabled = false; saveBtn.textContent = tr('Opslaan'); }
  };
  const dlg = h('div', { class: 'modal', onclick: e => { if (e.target === dlg) close(); } },
    h('div', { class: 'card modal-body' },
      h('div', { class: 'row between' }, h('h2', {}, '📤 Afbeelding uploaden'), h('button', { class: 'ghost small', onclick: close }, '✕')),
      preview,
      h('p', { class: 'warn-inline' }, '⚠️ De afbeelding wordt verkleind (maximaal 1200 pixels breed of hoog) en iets minder scherp opgeslagen. Kleine details en kleine tekst kunnen daardoor onleesbaar worden. Bekijk het voorbeeld hierboven goed.'),
      h('div', { class: 'radios' }, qBtn('normal', 'Normale kwaliteit (kleiner, past vaker)'), qBtn('high', 'Hoge kwaliteit (scherper, kost meer ruimte)')),
      info,
      h('div', { class: 'row' }, saveBtn, h('button', { class: 'ghost', onclick: close }, 'Annuleren'))));
  document.body.append(dlg);
  refresh();
}

// Blocked accounts stop here; everyone else gets a login log entry (at most one per day).
async function checkAccess(u) {
  try {
    if ((await get(r(`blocked/${u.uid}`))).exists()) {
      mount(app, header(), h('div', { class: 'card center' },
        h('h2', {}, '🚫'),
        h('p', {}, 'Je account is geblokkeerd door de beheerder.')));
      return false;
    }
  } catch { /* old rules without a blocked list: just continue */ }
  try { isAdmin = (await get(r(`admins/${u.uid}`))).val() === true; } catch { isAdmin = false; }
  const day = new Date().toISOString().slice(0, 10);
  const now = Date.now();
  const upd = {
    [`users/${u.uid}/profile/name`]: u.displayName || '',
    [`users/${u.uid}/profile/email`]: u.email || '',
    [`users/${u.uid}/profile/last`]: now,
    [`users/${u.uid}/logins/${day}`]: now,
  };
  try {
    const first = await get(r(`users/${u.uid}/profile/first`));
    if (!first.exists()) upd[`users/${u.uid}/profile/first`] = now;
    if (!localStorage.getItem('loginLogged_' + u.uid + '_' + day)) {
      await update(r('/'), upd);
      localStorage.setItem('loginLogged_' + u.uid + '_' + day, '1');
    }
  } catch { /* logging must never block the quizmaster */ }
  logVisit(u.uid);
  return true;
}
// Every visit (once per browser tab) with time and device, for the owner's login overview.
async function logVisit(uid) {
  const key = 'visitLogged_' + uid;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    const dev = await deviceInfo();
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    await set(r(`users/${uid}/visits/${id}`), { t: Date.now(), ...dev });
  } catch { /* never block the quizmaster */ }
}

// Phone or tablet? Then show tap instructions instead of keyboard shortcuts.
const isPhone = matchMedia('(pointer: coarse)').matches;
const PASTE = isPhone ? 'houd je vinger in het berichtvak, tik op Plakken en verstuur' : 'plak met Ctrl + V en druk op Enter';
const tap = text => (isPhone ? text.replace(/Klik/g, 'Tik').replace(/klikt/g, 'tikt') : text);
const claudeLink = () => h('a', { href: 'https://claude.ai/new', target: '_blank', rel: 'noopener' }, isPhone ? 'de Claude-app of claude.ai' : 'claude.ai');
function header(...extra) {
  return h('header', { class: 'top' },
    // During a game the TV sees the plain logo, small in the corner; elsewhere the quizmaster logo with the crown.
    h('h1', { class: 'brand' }, h('img', { class: 'brand-logo', src: currentView === 'game' ? 'icons/logo-128.png' : 'icons/quizmaster-128.png', width: 30, height: 30, alt: '' }),
      h('span', { 'data-notr': '' }, 'Mr Pubquiz'), currentView === 'game' ? null : h('span', { class: 'brand-sub', 'data-notr': '' }, 'QuizMstR'),
      currentView === 'game' && game?.test ? h('span', { class: 'test-badge' }, '🧪 Proef') : null),
    h('div', { class: 'top-actions' }, extra, aaButton(h, portalLang), langSwitch(h, reloadPage),
      user ? h('button', { class: 'ghost small', onclick: () => signOut(auth) }, 'Uitloggen') : null));
}

function showLogin() {
  currentView = 'login';
  mount(app, header(), DEVICE === 'tv' ? screenCard() : null, h('div', { class: 'card center' },
    h('h2', {}, 'Welkom, quizmaster'),
    h('p', {}, 'Log in met je Google-account om je quizzen te beheren.'),
    h('button', { class: 'big', onclick: () => loginWithGoogle().catch(e => toast(tr('Inloggen mislukt: ') + e.message, 'err')) }, 'Inloggen met Google'),
    h('p', { class: 'muted privacy' }, 'We bewaren je naam, e-mailadres, je quizzen en wanneer en met welk soort apparaat je inlogt, zodat de beheerder de app kan onderhouden en verbeteren.')),
    DEVICE === 'tv' ? null : screenCard(),
    playerLink());
}

// Use this laptop or tv as the big screen, controlled with the phone. No login needed here.
const screenCard = () => h('div', { class: 'card center screen-entry' },
  h('h3', {}, '📺 Groot scherm'),
  h('p', { class: 'muted' }, 'Laat de quiz op deze laptop of tv zien en bedien hem met je telefoon. Je logt hier niet in: je scant een QR-code met je telefoon.'),
  h('button', { class: DEVICE === 'tv' ? 'big' : 'ghost', onclick: enterScreenMode }, '📺 Gebruik als groot scherm'));

// Back to the player screen (the app opens there).
const playerLink = () => h('div', { class: 'qm-entry' }, h('a', { class: 'player-link', href: './index.html' }, '← Naar het spelersscherm (meedoen met een code)'));

// ---------------- Quiz list ----------------

function showList() {
  currentView = 'list';
  applyTheme(null);
  const byName = (a, b) => String(quizzes[a].title || '').localeCompare(String(quizzes[b].title || ''), undefined, { sensitivity: 'base', numeric: true });
  const ids = Object.keys(quizzes).sort(byName);
  const favIds = ids.filter(id => favorites[id]);
  const otherIds = ids.filter(id => !favorites[id]);
  const quizItem = id => {
    const q = quizzes[id];
    const rounds = list(q.rounds);
    const n = rounds.reduce((s, rd) => s + list(rd.questions).length, 0);
    const fav = !!favorites[id];
    return h('li', {},
      h('div', { class: 'quiz-name' },
        h('button', { class: 'fav-btn' + (fav ? ' on' : ''), title: tr(fav ? 'Uit favorieten halen' : 'Favoriet maken'), 'aria-pressed': fav ? 'true' : 'false', onclick: () => toggleFavorite(id) }, fav ? '★' : '☆'),
        h('div', {}, h('strong', { 'data-notr': '' }, q.title || tr('Naamloze quiz')),
          h('div', { class: 'muted' }, `${rounds.length} ronde(s), ${n} vragen`,
            n ? h('span', { class: 'dur', title: tr('Geschatte speelduur') }, ` · ⏱️ ${fmtMinutes(quizMinutes(q), portalLang)}`) : null))),
      h('div', { class: 'row' },
        h('button', { onclick: () => showStart(id) }, '▶ Spelen'),
        h('button', { class: 'ghost', onclick: () => showEditor(id) }, '✏️ Bewerken'),
        moreMenu(id)));
  };
  mount(app, header(isAdmin
    ? h('a', { class: 'btn ghost small', href: './beheer.html', title: tr('Beheer') }, '⚙️', h('span', { class: 'wide-only' }, ' ', h('span', {}, 'Beheer')), badge(adminTodo.feedback + adminTodo.requests))
    : h('button', { class: 'ghost small feedback-btn', title: 'Feedback', onclick: giveFeedback }, '💬', h('span', { class: 'wide-only', 'data-notr': '' }, ' Feedback'), badge(unreadReplies(myReplies)))),
    replyBanner(myReplies, portalLang, giveFeedback),
    DEVICE === 'phone' ? null : h('div', { class: 'card screen-bar' }, h('span', { class: 'screen-bar-ic' }, '📺'),
      h('div', { class: 'screen-bar-text' }, h('strong', {}, 'Staat de quiz op je telefoon?'), h('div', { class: 'muted' }, 'Laat hem op dit scherm zien en bedien hem met je telefoon.')),
      h('button', { class: 'ghost', onclick: enterScreenMode }, '📺 Gebruik als groot scherm')),
    pairedScreen ? h('div', { class: 'card paired-banner' }, h('strong', {}, '📺 Groot scherm gekoppeld.'), ' ', h('span', {}, 'Kies een quiz en tik op ▶ Spelen.'),
      h('button', { class: 'ghost small', onclick: () => { pairedScreen = null; showList(); } }, 'Ontkoppelen')) : null,
    h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('h2', {}, 'Mijn quizzen'),
        h('div', { class: 'row list-actions' }, h('button', { class: 'ghost small', onclick: showHelp }, '❓ Hoe werkt het?'), h('button', { onclick: createQuiz }, '+ Nieuwe quiz'))),
      favIds.length ? [h('h3', { class: 'list-head' }, '⭐ Favorieten'), h('ul', { class: 'quiz-list' }, favIds.map(quizItem)),
        otherIds.length ? h('h3', { class: 'list-head' }, 'Overige quizzen') : null] : null,
      otherIds.length ? h('ul', { class: 'quiz-list' }, otherIds.map(quizItem))
        : ids.length ? null : h('p', { class: 'muted' }, 'Je hebt nog geen quizzen. Maak er een met de knop hierboven.')),
    imagesCard(),
    receiveCard(h('div', { class: 'backup-part' },
      h('h3', {}, 'Back-up terugzetten'),
      h('p', { class: 'muted' }, 'Heb je eerder een quiz als back-up opgeslagen? Kies het bestand om hem terug te zetten.'),
      h('input', { type: 'file', accept: '.json,application/json', onchange: restoreBackup }))),
    h('div', { class: 'list-foot' }, installSlot(h, portalLang), shareButton({ btn: tr('📤 Deel Mr Pubquiz'), text: tr('Speel mee met Mr Pubquiz! Gratis pubquiz-app voor op je telefoon 🍺'), copied: tr('Link gekopieerd ✓') }), playerLink(),
      DEVICE === 'phone' ? h('button', { class: 'link-btn on-dark', onclick: enterScreenMode }, '📺 Dit apparaat als groot scherm gebruiken') : null));
  maybeUpdate();
  // A brand-new quizmaster gets the explanation once by itself.
  if (quizzesLoaded && !ids.length && !localStorage.getItem('helpShown')) { localStorage.setItem('helpShown', '1'); showHelp(); }
}

// ---------- The ⋯ menu of a quiz: the options you need now and then ----------
function moreMenu(id) {
  const item = (label, fn, cls = '') => h('button', { class: cls, onclick: () => { closeMenus(); fn(); } }, label);
  const menu = h('div', { class: 'more-menu' },
    item('💌 Uitnodiging maken', () => inviteModal(id)),
    item('🔗 Delen', () => shareQuiz(id)),
    item('💾 Back-up downloaden', () => downloadBackup(quizzes[id])),
    item('🗑 Quiz verwijderen', () => deleteQuiz(id), 'danger-text'));
  return h('div', { class: 'more-wrap' },
    h('button', { class: 'ghost more-btn', title: tr('Meer opties'), 'aria-label': tr('Meer opties'), onclick: e => { e.stopPropagation(); const open = menu.classList.contains('open'); closeMenus(); if (!open) { menu.classList.remove('left'); menu.classList.add('open'); if (menu.getBoundingClientRect().left < 8) menu.classList.add('left'); } } }, '⋯'),
    menu);
}
function closeMenus() { document.querySelectorAll('.more-menu.open').forEach(m => m.classList.remove('open')); }
document.addEventListener('click', e => { if (!e.target.closest?.('.more-wrap')) closeMenus(); });

async function toggleFavorite(id) {
  const on = !favorites[id];
  favorites = { ...favorites, [id]: on || undefined };
  showList();
  try { await update(r(`users/${user.uid}/favorites`), { [id]: on ? true : null }); } catch (e) { toast(e.message, 'err'); }
}

function showHelp() {
  openModal(h('div', { class: 'row between' }, h('h3', {}, '❓ Hoe werkt het?'), h('button', { class: 'ghost small', onclick: closeModal }, '✕')), ...helpContent());
  modalEl?.querySelector('.modal-body')?.classList.add('help-modal');
}
function helpContent() {
  const step = (n, title, text) => h('li', {}, h('strong', {}, title), h('div', { class: 'muted' }, tap(text)));
  return [
    h('ol', { class: 'steps' },
      step(1, 'Maak een quiz', 'Klik op "+ Nieuwe quiz". Een quiz bestaat uit rondes, bijvoorbeeld één ronde per onderwerp.'),
      step(2, 'Vul de rondes met vragen', 'Kies uit meerkeuze, waar/niet waar, een open vraag of een schatvraag, en voeg eventueel een plaatje toe. Je kunt de vragen ook door Claude laten bedenken (zie hieronder).'),
      step(3, 'Optioneel: andere talen', 'Spreken niet alle gasten Nederlands? Vink bij "🌍 Andere talen voor spelers" een taal aan. ' + (isPhone ? 'Laat Claude daarna de vragen vertalen (zie hieronder).' : 'Klik daarna op "⚡ Vertaal automatisch" (Chrome of Edge op een computer) of laat Claude vertalen (zie hieronder).')),
      step(4, 'Spelen', 'Klik op "▶ Spelen" en kies wanneer spelers de stand zien, of er een timer en een joker is, en waarmee je de quiz bedient. Spelers scannen de QR-code of typen de code in.'),
      step(5, 'Op de tv', 'Sluit je laptop met HDMI aan op de tv en klik in de wachtkamer op "📺 Groot scherm aan". Liever met je telefoon bedienen? Kies dan bij het starten "Met mijn telefoon" en scan de QR-code voor de quizmaster. Met de spatiebalk ga je een stap verder.'),
      step(6, 'Tijdens de quiz', 'Met ◀ Terug, ⏸️ Pauze en 👥 Spelers beheren kun je een naam aanpassen, een speler verwijderen of iemand op een andere telefoon verder laten spelen.'),
      step(7, 'Delen en meer', 'Onder "⋯" bij een quiz vind je 🔗 Delen, 💾 Back-up downloaden en 🗑 Verwijderen. Met Delen krijg je een code; een andere quizmaster vult die in bij "Quiz ontvangen" en krijgt een eigen kopie.')),
    h('h3', {}, '🤖 Werken met Claude (vragen bedenken en vertalen)'),
    claudeHelp()];
}

function claudeHelp() {
  return h('div', { class: 'claude-help' },
    h('p', {}, 'Claude is een AI-assistent die vragen voor je kan bedenken en vertalen. Je hebt alleen een ',
      h('strong', {}, 'gratis account'), ' nodig op ', h('a', { href: 'https://claude.ai', target: '_blank', rel: 'noopener' }, 'claude.ai'),
      ' (inloggen kan ook met je Google-account). De gratis versie heeft een daglimiet aan berichten, maar dat is ruim genoeg voor een quiz.'),
    h('ol', {},
      h('li', {}, (isPhone ? 'Tik' : 'Klik') + ' in deze app op "📋 Kopieer opdracht" (bij ✨ Vragen laten voorstellen) of "📋 Kopieer vertaalopdracht" (bij 🌍 Andere talen).'),
      h('li', {}, 'Open ', claudeLink(), ', ', PASTE, '.'),
      h('li', {}, isPhone ? 'Claude antwoordt met een blok tekst dat begint met {. Tik op het kopieer-icoontje van dat blok.' : 'Claude antwoordt met een blok tekst dat begint met {. Klik op het kopieer-icoontje van dat blok.'),
      h('li', {}, isPhone ? 'Ga terug naar deze app, houd je vinger in het vak, tik op Plakken en tik op de knop eronder.' : 'Plak het terug in het vak in deze app (Ctrl + V) en klik op de knop eronder.')),
    h('p', { class: 'muted' }, 'Tip: controleer de vragen altijd even. Claude doet zijn best om alleen kloppende feiten te gebruiken, maar een tweede blik kan geen kwaad.'));
}


let receiveDraft = '';
function receiveCard(extra = null) {
  const inp = h('input', { class: 'share-input', maxlength: 6, placeholder: 'DEELCODE', autocapitalize: 'characters', value: receiveDraft, oninput: e => { receiveDraft = e.target.value; } });
  return h('div', { class: 'card' },
    h('h2', {}, '📦 Quiz ontvangen of terugzetten'),
    h('h3', {}, '📥 Quiz ontvangen'),
    h('p', { class: 'muted' }, 'Heeft iemand een quiz met je gedeeld? Vul de deelcode in, dan krijg je een eigen kopie die je kunt aanpassen.'),
    h('form', { class: 'row', onsubmit: async e => {
      e.preventDefault();
      const code = inp.value.trim().toUpperCase();
      if (code.length !== 6) return toast('Een deelcode heeft 6 tekens.', 'err');
      try {
        const snap = await get(r(`shared/${code}`));
        if (!snap.exists()) return toast('Deze deelcode bestaat niet. Kijk nog eens goed.', 'err');
        const quiz = cleanQuiz(snap.val().quiz || {});
        const id = 'q' + Date.now().toString(36);
        if (!fitsMySpace(quiz)) return;
        await set(r(`hosts/${user.uid}/quizzes/${id}`), { ...quiz, updated: Date.now() });
        addRefs(user.uid, id, quizImages(quiz)).catch(() => {});
        toast(`"${quiz.title}" staat nu bij je quizzen ✓`);
        inp.value = ''; receiveDraft = '';
      } catch (err) { toast('Ophalen mislukt: ' + err.message, 'err'); }
    } }, inp, h('button', { class: 'ghost', type: 'submit' }, 'Ophalen')),
    extra);
}

async function shareQuiz(id) {
  const inEditor = currentView === 'edit' && id === editId;
  if (inEditor) await saveNow();
  const source = inEditor ? { ...edit } : { ...cleanQuiz(quizzes[id] || {}), shareCode: quizzes[id]?.shareCode };
  try {
    let code = source.shareCode;
    if (code) {
      const snap = await get(r(`shared/${code}/owner`));
      if (!snap.exists() || snap.val() !== user.uid) code = null;
    }
    if (!code) {
      for (let i = 0; i < 10; i++) {
        code = Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
        if (!(await get(r(`shared/${code}`))).exists()) break;
      }
    }
    const copy = { ...source };
    delete copy.shareCode;
    await set(r(`shared/${code}`), { owner: user.uid, quiz: copy, updated: Date.now() });
    if (inEditor) { edit.shareCode = code; scheduleSave(); }
    else await update(r(`hosts/${user.uid}/quizzes/${id}`), { shareCode: code });
    const close = () => dlg.remove();
    const dlg = h('div', { class: 'modal', onclick: e => { if (e.target === dlg) close(); } },
      h('div', { class: 'card modal-body center' },
        h('h2', {}, '🔗 Quiz delen'),
        h('p', {}, 'Geef deze deelcode aan een andere quizmaster:'),
        h('div', { class: 'code' }, code),
        h('p', { class: 'muted' }, 'Die gaat naar de quizmasterpagina, logt in met Google en vult de code in bij "📥 Quiz ontvangen". Diegene krijgt een eigen kopie; jouw quiz blijft van jou.'),
        h('p', { class: 'muted' }, 'Pas je de quiz later aan? Klik dan in Mijn quizzen opnieuw op "🔗 Delen", dan krijgt de code de nieuwste versie. Wie de quiz al had opgehaald, moet hem opnieuw ophalen.'),
        h('div', { class: 'row center-row' },
          h('button', { onclick: async () => { try { await navigator.clipboard.writeText(code); toast('Code gekopieerd ✓'); } catch { toast('Kopiëren lukte niet'); } } }, '📋 Kopieer code'),
          h('button', { class: 'ghost', onclick: close }, 'Sluiten'))));
    document.body.append(dlg);
  } catch (e) { toast('Delen mislukt: ' + e.message, 'err'); }
}

// The name a quiz gets when the quizmaster leaves the field empty: "Quiz van 23 december".
function dateTitle(ts) {
  const d = new Date(Number(ts) || Date.now());
  return portalLang === 'en' ? `Quiz of ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : `Quiz van ${d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}`;
}

async function createQuiz() {
  const id = 'q' + Date.now().toString(36);
  const autoTitle = dateTitle(Date.now());
  const quiz = { title: autoTitle, autoTitle, baseLang: portalLang, created: Date.now(), updated: Date.now(), rounds: [{ title: '', questions: [] }] };
  await set(r(`hosts/${user.uid}/quizzes/${id}`), quiz);
  quizzes = { ...quizzes, [id]: quiz };
  showEditor(id);
  openRds.add(edit.rounds[0]); // a new quiz starts with its first round open
  renderEditor();
}

async function restoreBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const res = parseImport(await file.text());
    if (!res.quiz) throw new Error('Dit is geen back-upbestand van een hele quiz.');
    const id = 'q' + Date.now().toString(36);
    if (!fitsMySpace(res.quiz)) return;
    await set(r(`hosts/${user.uid}/quizzes/${id}`), { ...res.quiz, updated: Date.now() });
    addRefs(user.uid, id, quizImages(res.quiz)).catch(() => {});
    toast('Quiz teruggezet ✓');
  } catch (err) { toast(err.message, 'err'); }
}

// ---------------- Editor ----------------

let editId = null;
let edit = null;
let saveTimer = null;

function showEditor(id) {
  currentView = 'edit';
  langOpen = false; themeOpen = false;
  foldAll();
  editId = id;
  edit = cleanQuiz(quizzes[id] || {});
  edit.autoTitle = quizzes[id]?.autoTitle || dateTitle(quizzes[id]?.created);
  savedImgs = JSON.parse(JSON.stringify(edit));
  smallCopies(edit);
  if (quizzes[id] && quizzes[id].shareCode) edit.shareCode = quizzes[id].shareCode;
  if (!edit.rounds.length) edit.rounds.push({ title: '', questions: [] });
  // A round without its own name is simply "Ronde N" (N follows its place), so a default name is stored empty.
  edit.rounds.forEach(rd => { if (!roundName(rd.title)) rd.title = ''; });
  applyTheme(resolveTheme(edit.theme));
  renderEditor();
}

function scheduleSave() {
  setSaved('busy');
  updateChecks();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 600);
}

// The round tick in the bar of the editor: green ✓ = saved. Hover (computer) or tap (phone) and it says so in words.
const SAVE_TIPS = { ok: 'Opgeslagen', busy: 'Opslaan…', err: 'Niet opgeslagen. Tik om het opnieuw te proberen.' };
let saveState = 'ok';
let tipTimer = null;
function setSaved(state) {
  saveState = state;
  const el = document.getElementById('savestatus');
  if (!el) return;
  el.classList.remove('ok', 'busy', 'err'); el.classList.add(state);
  el.dataset.tip = tr(SAVE_TIPS[state]);
  el.setAttribute('aria-label', tr(SAVE_TIPS[state]));
  el.textContent = state === 'ok' ? '✓' : state === 'err' ? '!' : '';
}
function saveDot() {
  return h('button', { type: 'button', id: 'savestatus', class: 'save-dot', 'data-notr': '', onclick: e => {
    if (saveState === 'err') { setSaved('busy'); saveNow(); return; }
    const el = e.currentTarget;
    el.classList.add('tip');
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => el.classList.remove('tip'), 3000);
  } });
}

let saving = false;
async function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  saving = true;
  try {
    await set(r(`hosts/${user.uid}/quizzes/${editId}`), { ...edit, updated: Date.now() });
    const before = savedImgs;
    savedImgs = JSON.parse(JSON.stringify(edit));
    syncRefs(user.uid, editId, before, savedImgs).catch(() => {});
    if (!saveTimer) setSaved('ok');
  } catch (e) { setSaved('err'); toast('Opslaan mislukt: ' + e.message, 'err'); }
  saving = false;
  setTimeout(maybeUpdate, 21000);
}
// Without a connection a save waits until it is back; the quizmaster should not have to wait for that to leave the editor.
const saveAndGo = () => Promise.race([saveNow(), new Promise(ok => setTimeout(ok, 2500))]);

function structural(fn) { return () => { fn(); renderEditor(); scheduleSave(); }; }

// ---------- v11: rounds and questions folded in to one line ----------
// Opening a quiz shows everything folded in; what you add yourself is open.
let openRds, openQs, freshQs, infoOpen;
function foldAll() { openRds = new WeakSet(); openQs = new WeakSet(); freshQs = new WeakSet(); infoOpen = new WeakSet(); }
foldAll();
const eachQuestion = fn => edit.rounds.forEach((rd, ri) => rd.questions.forEach((q, qi) => fn(q, ri, qi, rd)));
function openState() {
  const qs = [];
  eachQuestion((q, ri, qi) => { if (openQs.has(q)) qs.push([ri, qi]); });
  return { rds: edit.rounds.map((rd, i) => (openRds.has(rd) ? i : -1)).filter(i => i >= 0), qs, y: window.scrollY };
}
function restoreOpen(s) {
  if (!s) return;
  s.rds.forEach(i => { if (edit.rounds[i]) openRds.add(edit.rounds[i]); });
  s.qs.forEach(([ri, qi]) => { const q = edit.rounds[ri]?.questions[qi]; if (q) openQs.add(q); });
  renderEditor();
  window.scrollTo(0, s.y || 0);
}
function openQuestion(ri, qi, field = null) {
  const q = edit.rounds[ri]?.questions[qi];
  if (!q) return;
  openRds.add(edit.rounds[ri]); openQs.add(q); freshQs.delete(q);
  renderEditor();
  const el = document.querySelector(`.question[data-ri="${ri}"][data-qi="${qi}"]`);
  const f = field && el?.querySelector(`.fld[data-f="${field}"]`);
  (f || el)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  f?.querySelector('textarea, input:not([type=radio]), input')?.focus({ preventScroll: true });
}
function addQuestion(round, type) {
  eachQuestion(q => freshQs.delete(q));
  const q = newQuestion(type);
  round.questions.push(q);
  openQs.add(q); freshQs.add(q);
  renderEditor(); scheduleSave();
  const el = document.querySelector(`.question[data-ri="${edit.rounds.indexOf(round)}"][data-qi="${round.questions.length - 1}"]`);
  el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  if (!isPhone) el?.querySelector('.fld[data-f="text"] textarea')?.focus({ preventScroll: true });
}

// ---------- v11: the check while typing ----------
// A question you just added is left alone until you move on to something else (freshQs). Only a broken picture is told at once.
const linkState = new Map(); // picture link → 'busy' | 'ok' | 'bad'
function imageFails(url) {
  if (!linkState.has(url)) {
    linkState.set(url, 'busy');
    const img = new Image();
    img.onload = () => linkState.set(url, 'ok');
    img.onerror = () => { linkState.set(url, 'bad'); updateChecks(); };
    img.src = url;
  }
  return linkState.get(url) === 'bad';
}
function allProblems() {
  const out = [];
  eachQuestion((q, ri, qi) => { questionProblems(q, imageFails).forEach(p => { if (!freshQs.has(q) || /image/i.test(p.f)) out.push({ ri, qi, ...p }); }); });
  return out;
}
// A field with room for its warning. f is the name used by questionProblems.
const fld = (f, ...els) => h('div', { class: 'fld', 'data-f': f }, els, h('div', { class: 'fld-msg' }));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const roundMeta = rd => {
  const n = rd.questions.length, p = roundMax(rd), m = roundMinutes(rd), en = portalLang === 'en';
  return [plural(n, en ? 'question' : 'vraag', en ? 'questions' : 'vragen'), n ? plural(p, en ? 'point' : 'punt', en ? 'points' : 'punten') : null, m ? fmtMinutes(m, portalLang) : null].filter(Boolean).join(' · ');
};
// Updates the lines, the warnings and the bar without redrawing, so the cursor stays where it is.
function updateChecks() {
  if (currentView !== 'edit' || !edit) return;
  const problems = allProblems();
  const by = {};
  problems.forEach(p => { (by[`${p.ri}_${p.qi}`] ||= []).push(p); });
  const bar = document.getElementById('ed-warn');
  if (bar) {
    bar.hidden = !problems.length;
    bar.replaceChildren('⚠️ ', h('span', {}, String(problems.length)), h('span', { class: 'wide-only' }, ' ' + (portalLang === 'en' ? (problems.length === 1 ? 'thing to check' : 'things to check') : (problems.length === 1 ? 'ding nakijken' : 'dingen nakijken'))));
  }
  const name = document.getElementById('ed-name');
  if (name) name.textContent = edit.title;
  document.querySelectorAll('section.round').forEach(el => {
    const ri = Number(el.dataset.ri), rd = edit.rounds[ri];
    if (!rd) return;
    const n = problems.filter(p => p.ri === ri).length;
    el.querySelector('.r-name').textContent = roundName(rd.title) ? ` · ${rd.title}` : '';
    el.querySelector('.r-meta').textContent = roundMeta(rd);
    const w = el.querySelector('.r-warn');
    w.hidden = !n; w.textContent = `⚠️ ${n}`;
  });
  document.querySelectorAll('.question[data-qi]').forEach(el => {
    const q = edit.rounds[Number(el.dataset.ri)]?.questions[Number(el.dataset.qi)];
    if (!q) return;
    const mine = by[`${el.dataset.ri}_${el.dataset.qi}`] || [];
    el.classList.toggle('has-problem', mine.length > 0);
    el.querySelector('.q-text').textContent = q.text || tr('Nieuwe vraag');
    el.querySelector('.q-text').classList.toggle('empty', !q.text);
    const badAnswer = mine.some(p => p.f === 'answer') || freshQs.has(q);
    el.querySelector('.q-ans').textContent = badAnswer ? '' : `✓ ${answerLabel(q, q.answer, edit.baseLang)}`;
    el.querySelector('.q-warn').hidden = !mine.length;
    el.querySelector('.q-pts').textContent = `${Number(q.points) || 1} ${PT().pts}`;
    el.querySelectorAll('.fld').forEach(f => {
      const msgs = mine.filter(p => p.f === f.dataset.f);
      f.classList.toggle('bad', msgs.length > 0);
      const box = f.querySelector(':scope > .fld-msg');
      const key = msgs.map(m => m.msg).join('|');
      if (box.dataset.key !== key) { box.dataset.key = key; box.replaceChildren(...msgs.map(m => h('p', {}, '⚠️ ', h('span', {}, m.msg)))); }
    });
  });
}

function renderEditor() {
  const scrollY = window.scrollY;
  const actions = [
    ['👁️ Voorbeeld', () => previewQuiz(), 'De quiz bekijken zoals de tv en een speler hem zien, zonder spel'],
    ['🔍 AI Quizcheck', openCheck, 'Claude (AI) controleert of je vragen en antwoorden kloppen en duidelijk zijn. Je krijgt een gecheckte kopie; je origineel blijft hetzelfde.'],
    ['⤒ Alles inklappen', () => { openRds = new WeakSet(); openQs = new WeakSet(); freshQs = new WeakSet(); renderEditor(); window.scrollTo(0, 0); }, 'Alle rondes en vragen inklappen'],
  ];
  const menu = h('div', { class: 'more-menu' }, actions.map(([label, fn]) => {
    const [icon, ...words] = tr(label).split(' '); // the icon has its own column, so the words line up
    return h('button', { 'data-notr': '', onclick: () => { closeMenus(); fn(); } }, h('span', { class: 'menu-ic' }, icon), words.join(' '));
  }));
  mount(app,
    h('div', { class: 'ed-bar' },
      h('button', { class: 'ghost small ed-back', title: tr('Terug naar mijn quizzen'), 'aria-label': tr('Terug naar mijn quizzen'), onclick: async () => { await saveAndGo(); showList(); } }, h('span', { class: 'ed-arrow', 'aria-hidden': 'true' }), h('span', { class: 'wide-only' }, 'Mijn quizzen')),
      h('span', { class: 'ed-title' }, h('strong', { id: 'ed-name', 'data-notr': '' }, edit.title), saveDot()),
      h('button', { id: 'ed-warn', class: 'warn-pill', hidden: true, 'data-notr': '', title: tr('Ga naar het eerste punt'), onclick: () => { const p = allProblems()[0]; if (p) openQuestion(p.ri, p.qi, p.f); } }),
      actions.map(([label, fn, title]) => h('button', { class: 'ghost small wide-only', title: tr(title), onclick: fn }, label)),
      h('div', { class: 'more-wrap narrow-only' },
        h('button', { class: 'ghost small ed-more', title: tr('Meer opties'), 'aria-label': tr('Meer opties'), onclick: e => { e.stopPropagation(); const open = menu.classList.contains('open'); closeMenus(); if (!open) menu.classList.add('open'); } }, h('span', { class: 'ed-dots', 'aria-hidden': 'true' })), menu)),
    h('div', { class: 'card' },
      h('label', { for: 'quiz-title' }, 'Naam van de quiz'),
      h('input', { id: 'quiz-title', class: 'title-input', value: edit.title === edit.autoTitle ? '' : edit.title, placeholder: edit.autoTitle, 'data-notr': '',
        oninput: e => { edit.title = e.target.value.trim() ? e.target.value : edit.autoTitle; scheduleSave(); } }),
      h('p', { class: 'muted summary' }, summaryText(),
        quizMinutes(edit) ? h('span', { class: 'dur', title: tr('Geschatte speelduur: per vraag de tijd om te antwoorden (de timer, anders ongeveer 30 seconden) plus ongeveer 30 seconden voor het antwoord; open vragen een minuut extra om na te kijken; elke ronde een minuut voor het rondescherm.') }, ` · ⏱️ ${fmtMinutes(quizMinutes(edit), portalLang)}`) : null),
      (() => { const sp = roundSpread(edit); return sp ? h('p', { class: 'warn-inline' }, `⚠️ Je rondes verschillen veel in punten (van ${sp.min} tot ${sp.max}). Speel je met een joker, dan is een grote ronde veel meer waard.`) : null; })()),
    checkCard(),
    themeCard(),
    translationCard(),
    edit.rounds.map((round, ri) => roundCard(round, ri)),
    h('button', { class: 'wide ghost', onclick: () => { const rd = { title: '', questions: [] }; edit.rounds.push(rd); openRds.add(rd); renderEditor(); scheduleSave(); } }, '+ Ronde toevoegen'),
    tiebreakerCard(),
    h('div', { class: 'card danger-zone' },
      h('button', { class: 'ghost', onclick: () => downloadBackup() }, '💾 Back-up downloaden'),
      h('button', { class: 'danger', onclick: () => deleteQuiz() }, '🗑 Quiz verwijderen')));
  setSaved(saveTimer || saving ? 'busy' : saveState);
  updateChecks();
  window.scrollTo(0, scrollY);
  showFlash();
}

// ⚖️ Tiebreaker: an extra estimate question, only used when players share a place on the podium.
let tbOpen = false;
function tiebreakerCard() {
  const tb = edit.tiebreaker || {};
  const upd = (k, v) => { edit.tiebreaker = { ...(edit.tiebreaker || {}), [k]: v }; scheduleSave(); };
  const num = v => { const x = String(v).trim().replace(/\s/g, '').replace(',', '.'); return x !== '' && Number.isFinite(Number(x)) ? Number(x) : String(v); };
  const filled = !!(String(tb.text || '').trim() || String(tb.answer ?? '').trim());
  const badAnswer = String(tb.text || '').trim() && !(String(tb.answer ?? '').trim() !== '' && Number.isFinite(Number(tb.answer)));
  return h('details', { class: 'card ed-opt tb-edit', open: tbOpen ? true : null, ontoggle: e => { tbOpen = e.target.open; } },
    h('summary', {}, h('strong', {}, '⚖️ Tiebreaker'), ' ', h('span', { class: 'muted' }, filled ? '(ingevuld)' : '(optioneel)')),
    h('p', { class: 'muted' }, 'Alleen nodig als spelers gelijk staan op plek 1, 2 of 3. Wie het dichtst bij zit, wint.'),
    h('label', {}, h('span', {}, 'Vraag (een schatvraag)'),
      h('input', { value: tb.text || '', maxlength: 300, placeholder: tr('Bijv. "Hoeveel snoepjes zitten er in de pot?"'), oninput: e => upd('text', e.target.value), onchange: () => renderEditor() })),
    h('div', { class: 'row tb-row' },
      h('label', {}, h('span', {}, 'Antwoord (een getal)'),
        h('input', { type: 'text', inputmode: 'decimal', value: tb.answer ?? '', oninput: e => upd('answer', num(e.target.value)), onchange: () => renderEditor() })),
      h('label', {}, h('span', {}, 'Eenheid (mag leeg)'),
        h('input', { value: tb.unit || '', maxlength: 30, placeholder: tr('bijv. km'), oninput: e => upd('unit', e.target.value) }))),
    badAnswer ? h('p', { class: 'warn-inline' }, '⚠️ Vul bij het antwoord een getal in, anders wordt de tiebreaker niet gebruikt.') : null,
    filled ? h('button', { class: 'ghost small', onclick: structural(() => { edit.tiebreaker = null; }) }, '🗑 Tiebreaker weghalen') : null);
}

let themeOpen = false;
function themeCard() {
  const cur = edit.theme || { key: 'standaard' };
  const pick = spec => { edit.theme = spec; applyTheme(resolveTheme(spec)); renderEditor(); scheduleSave(); };
  const custom = cur.key === CUSTOM ? cur : { key: CUSTOM, bg: '#14213d', accent: '#fca311', emoji: '🎉' };
  const setCustom = (k, v) => { const next = { ...custom, [k]: v }; edit.theme = next; applyTheme(resolveTheme(next)); scheduleSave(); };
  return h('details', { class: 'card ed-opt', open: themeOpen ? true : null, ontoggle: e => { if (themeOpen === e.target.open) return; themeOpen = e.target.open; if (themeOpen) renderEditor(); } },
    h('summary', {}, h('strong', {}, '🎨 Thema'), h('span', { class: 'muted', 'data-notr': '' }, ` · ${themeLabel(cur, portalLang)}`)),
    h('p', { class: 'muted' }, 'Het thema geeft de tv en de telefoons van de spelers kleur en een eigen bewegend decor. In een ronde kun je een ander decor kiezen.'),
    h('div', { class: 'theme-grid', 'data-notr': '' }, THEMES.map(t => {
      const r = resolveTheme({ key: t.key });
      return h('button', { class: 'theme-swatch pic' + (cur.key === t.key ? ' active' : ''), style: `--sw-accent: ${r.accent}`,
        onclick: () => pick({ key: t.key }) }, themeOpen ? decorThumb(r) : null, h('span', { class: 'sw-name' }, portalLang === 'nl' ? t.nl : t.en));
    }),
    h('button', { class: 'theme-swatch custom' + (cur.key === CUSTOM ? ' active' : ''), onclick: () => pick(custom) },
      h('span', { class: 'sw-emoji' }, '🎨'), h('span', { class: 'sw-name' }, portalLang === 'nl' ? 'Eigen thema' : 'Custom theme'))),
    cur.key === CUSTOM ? h('div', { class: 'row wrap custom-theme' },
      h('label', { class: 'inline' }, 'Achtergrond ', h('input', { type: 'color', value: custom.bg, oninput: e => setCustom('bg', e.target.value) })),
      h('label', { class: 'inline' }, 'Knoppen ', h('input', { type: 'color', value: custom.accent, oninput: e => setCustom('accent', e.target.value) })),
      h('label', { class: 'inline' }, 'Emoji ', h('input', { class: 'emoji-input', value: custom.emoji || '', maxlength: 8, placeholder: '🎉', oninput: e => setCustom('emoji', e.target.value) })),
      h('p', { class: 'muted' }, 'Tip: in Windows open je emoji met de Windows-toets + punt (.).')) : null);
}

function summaryText() {
  const n = edit.rounds.reduce((a, rd) => a + rd.questions.length, 0);
  const pts = edit.rounds.reduce((a, rd) => a + rd.questions.reduce((b, q) => b + (Number(q.points) || 0), 0), 0);
  return `${edit.rounds.length} ronde(s) · ${n} vragen · maximaal ${pts} punten te verdienen`;
}

let langOpen = false;
function translationCard() {
  const langs = edit.languages;
  const paste = h('textarea', { rows: 5, placeholder: 'Plak hier het antwoord van Claude (het JSON-blok)…' });
  return h('details', { class: 'card ed-opt', open: langOpen ? true : null, ontoggle: e => { langOpen = e.target.open; } },
    h('summary', {}, h('strong', {}, '🌍 Andere talen voor spelers'),
      h('span', { class: 'muted' }, langs.length ? ` · ${langs.map(langName).join(', ')}` : ' · alleen Nederlands')),
    h('label', { class: 'inline' }, 'Taal van deze quiz: ',
      h('select', { onchange: e => { edit.baseLang = e.target.value; edit.languages = edit.languages.filter(l => l !== edit.baseLang); renderEditor(); scheduleSave(); } },
        LANGUAGES.map(l => h('option', { value: l.code, selected: l.code === edit.baseLang ? 'selected' : null }, l.name)))),
    h('p', { class: 'muted' }, 'Spelers kiezen op hun telefoon hun taal. Vink aan welke talen je wilt aanbieden.'),
    h('div', { class: 'row wrap' }, LANGUAGES.filter(l => l.code !== edit.baseLang).map(l => h('label', { class: 'inline lang-pick' },
      h('input', { type: 'checkbox', checked: langs.includes(l.code), onchange: e => {
        if (e.target.checked) langs.push(l.code); else langs.splice(langs.indexOf(l.code), 1);
        renderEditor(); scheduleSave();
      } }), ' ', l.name))),
    langs.length ? h('div', {},
      h('ul', { class: 'tr-status' }, langs.map(l => {
        const st = translationStatus(edit, l);
        return h('li', { class: st.done === st.total ? 'ok' : '' }, `${langName(l)}: ${st.done} van ${st.total} vragen vertaald${st.done === st.total ? ' ✓' : ''}`);
      })),
      h('p', { class: 'muted' }, 'Ontbrekende vertalingen ziet de speler in het Nederlands. Pas je later een vraag aan, dan moet die opnieuw vertaald worden.'),
      'Translator' in self ? h('div', { class: 'auto-tr' },
        h('button', { class: 'ghost', onclick: e => autoTranslate(langs, e.target) }, '⚡ Vertaal automatisch'),
        h('span', { class: 'muted' }, ' Gratis, direct in je browser (Chrome of Edge op een computer).')) : null,
      h('h3', {}, 'Vertalen met Claude', h('span', { class: 'muted' }, ' (beste kwaliteit)')),
      h('ol', { class: 'muted small-steps' },
        h('li', {}, (isPhone ? 'Tik' : 'Klik') + ' op "Kopieer vertaalopdracht".'),
        h('li', {}, 'Open ', claudeLink(), ' (gratis account is genoeg), ', PASTE, '.'),
        h('li', {}, 'Kopieer het antwoord van Claude, plak het in het vak hieronder en klik op "Vertalingen toevoegen".')),
      h('button', { class: 'ghost', onclick: async () => {
        const text = makeTranslatePrompt(edit, langs, portalLang);
        if (!text) return toast('Alles is al vertaald ✓');
        try { await navigator.clipboard.writeText(text); toast('Vertaalopdracht gekopieerd. Plak hem in een gesprek met Claude.'); }
        catch { paste.value = text; toast('Kopiëren lukte niet; de opdracht staat in het vak hieronder.'); }
      } }, '📋 Kopieer vertaalopdracht'),
      paste,
      h('button', { class: 'ghost', onclick: () => {
        try { const n = applyTranslations(edit, paste.value); renderEditor(); scheduleSave(); toast(`${n} vertalingen toegevoegd ✓`); }
        catch (e) { toast(e.message, 'err'); }
      } }, 'Vertalingen toevoegen')) : null);
}

async function autoTranslate(langs, btn) {
  const items = translationItems(edit, langs);
  const ids = Object.keys(items);
  if (!ids.length) return toast('Alles is al vertaald ✓');
  btn.disabled = true;
  const out = {};
  const skipped = [];
  try {
    for (const lang of langs) {
      const opts = { sourceLanguage: edit.baseLang || 'nl', targetLanguage: lang };
      if ((await Translator.availability(opts)) === 'unavailable') { skipped.push(langName(lang)); continue; }
      btn.textContent = `⏳ ${langName(lang)} voorbereiden…`;
      const tr = await Translator.create({ ...opts, monitor(m) { m.addEventListener('downloadprogress', e => { btn.textContent = `⏳ Taalpakket ${langName(lang)} downloaden: ${Math.round(e.loaded * 100)}%`; }); } });
      out[lang] = {};
      let i = 0;
      for (const id of ids) {
        btn.textContent = `⏳ ${langName(lang)}: ${++i} van ${ids.length}`;
        const it = items[id];
        const t = {};
        if (it.titel) t.titel = await tr.translate(it.titel);
        if (it.vraag) t.vraag = await tr.translate(it.vraag);
        if (it.opties) t.opties = await Promise.all(it.opties.map(o => /^[\d\s.,%-]+$/.test(o) ? o : tr.translate(o)));
        if (it.uitleg) t.uitleg = await tr.translate(it.uitleg);
        if (it.eenheid) t.eenheid = await tr.translate(it.eenheid);
        out[lang][id] = t;
      }
      tr.destroy?.();
    }
    const n = Object.keys(out).length ? applyTranslations(edit, JSON.stringify(out)) : 0;
    renderEditor(); scheduleSave();
    toast(`${n} vertalingen toegevoegd ✓` + (skipped.length ? ` ${skipped.join(', ')} kan je browser niet; gebruik daarvoor Claude.` : ''));
  } catch (e) {
    btn.disabled = false; btn.textContent = '⚡ Vertaal automatisch';
    toast('Automatisch vertalen lukte niet: ' + e.message, 'err');
  }
}

// After moving, the moved question or round lights up briefly, so you see where it went.
let flash = null;
function showFlash() {
  if (!flash) return;
  const f = flash; flash = null;
  const el = document.querySelector(f.kind === 'r' ? `.round[data-ri="${f.ri}"]` : `.question[data-ri="${f.ri}"][data-qi="${f.qi}"]`);
  if (!el) return;
  el.classList.add('flash');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  setTimeout(() => el.classList.remove('flash'), 1600);
}

function moveTools(kind, ri, qi, len) {
  const i = kind === 'r' ? ri : qi;
  const arr = () => kind === 'r' ? edit.rounds : edit.rounds[ri].questions;
  return h('span', { class: 'move-tools' },
    h('span', { class: 'drag-handle', title: tr('Slepen om te verplaatsen'), 'data-kind': kind, 'data-ri': ri, 'data-qi': qi ?? '', onpointerdown: startDrag }, '⠿'),
    h('button', { class: 'mini', title: tr('Omhoog'), disabled: i > 0 ? null : true, onclick: structural(() => { swap(arr(), i, i - 1); flash = { kind, ri: kind === 'r' ? i - 1 : ri, qi: i - 1 }; }) }, '↑'),
    h('button', { class: 'mini', title: tr('Omlaag'), disabled: i < len - 1 ? null : true, onclick: structural(() => { swap(arr(), i, i + 1); flash = { kind, ri: kind === 'r' ? i + 1 : ri, qi: i + 1 }; }) }, '↓'));
}

// v11.5: a round can have its own decor. One folded line; choosing a picture folds it shut again.
let decorOpen = null;
function decorPicker(round) {
  const open = decorOpen === round;
  const cur = round.theme?.key || '';
  const choose = key => { if (key) round.theme = { key }; else delete round.theme; decorOpen = null; renderEditor(); scheduleSave(); };
  const option = (key, thumb, name) => h('button', { type: 'button', class: 'decor-opt' + (cur === key ? ' active' : ''), 'aria-pressed': cur === key ? 'true' : 'false', onclick: () => choose(key) },
    thumb, h('span', { class: 'decor-name' }, cur === key ? '✓ ' : '', name));
  return h('div', { class: 'decor-pick' },
    h('button', { type: 'button', class: 'decor-line', 'aria-expanded': open ? 'true' : 'false', onclick: () => { decorOpen = open ? null : round; renderEditor(); } },
      h('span', { class: 'caret' }, open ? '▾' : '▸'),
      cur ? decorThumb(resolveTheme(round.theme)) : null,
      h('span', {}, '🎨 Decor: '), h('span', { class: 'decor-cur' }, cur ? h('span', { 'data-notr': '' }, themeLabel(round.theme, portalLang)) : 'zelfde als de quiz')),
    open ? [h('div', { class: 'decor-grid' }, option('', decorThumb(resolveTheme(edit.theme)), 'Zelfde als de quiz'),
      THEMES.map(t => option(t.key, decorThumb(resolveTheme({ key: t.key })), h('span', { 'data-notr': '' }, portalLang === 'nl' ? t.nl : t.en)))),
    h('p', { class: 'muted small' }, 'Alleen deze ronde krijgt dit decor en deze kleuren. De wachtkamer en het podium houden altijd het thema van de quiz.')] : null);
}

function roundCard(round, ri) {
  const open = openRds.has(round);
  const toggle = () => { if (open) openRds.delete(round); else openRds.add(round); renderEditor(); };
  return h('section', { class: 'card round' + (open ? ' open' : ''), 'data-ri': ri },
    h('div', { class: 'fold-head' }, moveTools('r', ri, null, edit.rounds.length),
      h('button', { type: 'button', class: 'fold-line', 'aria-expanded': open ? 'true' : 'false', onclick: toggle },
        h('span', { class: 'caret' }, open ? '▾' : '▸'),
        !open && round.theme?.key ? h('span', { class: 'r-decor', title: tr('Decor') + ': ' + themeLabel(round.theme, portalLang) }, decorThumb(resolveTheme(round.theme))) : null,
        h('span', { class: 'r-title' }, h('strong', {}, h('span', {}, `Ronde ${ri + 1}`), h('span', { class: 'r-name', 'data-notr': '' })), ' ', h('span', { class: 'r-meta muted', 'data-notr': '' })),
        h('span', { class: 'r-warn warn-pill', hidden: true, 'data-notr': '' })),
      open ? h('button', { class: 'ghost small', title: tr('Ronde verwijderen'), 'aria-label': tr('Ronde verwijderen'), onclick: () => {
        if (round.questions.length && !confirm(tr(`Ronde ${ri + 1} met ${round.questions.length} vragen verwijderen?`))) return;
        structural(() => edit.rounds.splice(ri, 1))();
      } }, '🗑') : null),
    !open ? null : [
      h('input', { class: 'round-title-input', value: round.title, placeholder: tr('Onderwerp van deze ronde (mag leeg)'), 'aria-label': tr('Onderwerp van deze ronde (mag leeg)'), 'data-notr': '', oninput: e => { round.title = e.target.value; scheduleSave(); } }),
      decorPicker(round),
      round.questions.length ? null : h('p', { class: 'empty-hint' }, 'Deze ronde heeft nog geen vragen. Voeg hieronder zelf een vraag toe, of laat Claude vragen voorstellen.'),
      round.questions.map((q, qi) => questionCard(round, q, qi)),
      h('div', { class: 'row wrap add-row' },
        TYPES.map(t => h('button', { class: 'ghost small', title: tr(t.help), onclick: () => addQuestion(round, t.key) }, `+ ${t.short}`)),
        h('button', { class: 'ghost small', onclick: () => openSuggest(ri) }, '✨ Vragen laten voorstellen'))]);
}

// The explanation of a question type sits behind ⓘ. The first time a quizmaster meets a type it opens by itself.
const TYPE_INFO = {
  mc: ['Spelers kiezen uit 2 tot 6 antwoorden.', 'Zet het rondje bij het goede antwoord.'],
  tf: ['Spelers kiezen waar of niet waar.'],
  estimate: ['Spelers typen een getal. Wie het dichtst bij het juiste antwoord zit, krijgt de punten.', 'Spelers zien de eenheid naast het invulvak. Bij "miljoen" vullen ze dus 49,6 in, niet 49600000.'],
  open: [TYPES.find(t => t.key === 'open').help, 'Hoofdletters, spaties, accenten en leestekens maken niet uit. Andere antwoorden keur je tijdens de quiz zelf goed of fout.'],
};
function firstTimeInfo(q) {
  const key = 'infoSeen_' + (user?.uid || '');
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(key) || '[]'); } catch { /* start over */ }
  if (seen.includes(q.type)) return;
  localStorage.setItem(key, JSON.stringify([...seen, q.type]));
  infoOpen.add(q);
}

function questionCard(round, q, qi) {
  const qs = round.questions;
  const ri = edit.rounds.indexOf(round);
  const open = openQs.has(q);
  const typeInfo = TYPES.find(t => t.key === q.type) || TYPES[0];
  const toggle = () => { freshQs.delete(q); if (open) openQs.delete(q); else openQs.add(q); renderEditor(); };
  const head = h('div', { class: 'fold-head' }, moveTools('q', ri, qi, qs.length),
    h('button', { type: 'button', class: 'fold-line', 'aria-expanded': open ? 'true' : 'false', onclick: toggle },
      h('span', { class: 'q-n', 'data-notr': '' }, String(qi + 1)),
      h('span', { class: 'q-ic', title: tr(typeInfo.label) }, typeInfo.short.split(' ')[0]),
      h('span', { class: 'q-text', 'data-notr': '' }),
      Number(q.stars) > 0 ? h('span', { class: 'star-count', title: tr('Sterren van spelers: zo vaak vonden spelers dit de leukste vraag') }, `⭐ ${q.stars}`) : null,
      q.check ? h('span', { class: 'q-check', title: tr('🔍 Gecheckt door Claude') }, '🔍') : null,
      h('span', { class: 'q-ans', 'data-notr': '' }),
      h('span', { class: 'q-warn', hidden: true, title: tr('Nog even nakijken') }, '⚠️'),
      h('span', { class: 'q-pts muted', 'data-notr': '' }),
      h('span', { class: 'caret' }, open ? '▾' : '▸')));
  const cls = `question diff-border-${q.difficulty}` + (q.check ? ' checked' : '') + (open ? ' open' : ' closed');
  if (!open) return h('div', { class: cls, 'data-ri': ri, 'data-qi': qi }, head);
  firstTimeInfo(q);

  const groupName = 'ans' + Math.random().toString(36).slice(2);
  const answerArea = () => {
    if (q.type === 'mc') {
      return fld('answer', h('div', { class: 'options' },
        q.options.map((opt, oi) => fld('opt' + oi, h('div', { class: 'opt-row' },
          h('input', { type: 'radio', name: groupName, checked: q.answer === oi, title: tr('Dit is het goede antwoord'), 'aria-label': tr('Dit is het goede antwoord'), onchange: () => { q.answer = oi; scheduleSave(); } }),
          h('input', { value: opt, placeholder: tr(`Optie ${'ABCDEF'[oi]}`), 'data-notr': '', oninput: e => { q.options[oi] = e.target.value; scheduleSave(); } }),
          q.options.length > 2 ? h('button', { class: 'ghost small', title: tr('Optie weghalen'), 'aria-label': tr('Optie weghalen'), onclick: structural(() => {
            q.options.splice(oi, 1);
            if (q.answer === oi) q.answer = null; else if (q.answer > oi) q.answer--;
          }) }, '✕') : null))),
        q.options.length < 6 ? h('button', { class: 'ghost small', onclick: structural(() => q.options.push('')) }, '+ optie') : null));
    }
    if (q.type === 'tf') {
      return h('div', { class: 'row tf-row' },
        h('label', { class: 'inline' }, h('input', { type: 'radio', name: groupName, checked: q.answer === true, onchange: () => { q.answer = true; scheduleSave(); } }), ' Waar'),
        h('label', { class: 'inline' }, h('input', { type: 'radio', name: groupName, checked: q.answer === false, onchange: () => { q.answer = false; scheduleSave(); } }), ' Niet waar'));
    }
    if (q.type === 'open') {
      return h('div', {},
        h('label', {}, 'Goede antwoord'),
        fld('answer', h('input', { value: q.answer || '', maxlength: 100, placeholder: tr('bijv. Parijs'), 'data-notr': '', oninput: e => { q.answer = e.target.value; scheduleSave(); } })),
        h('label', {}, 'Ook goed (mag leeg, scheid met ;)'),
        h('input', { value: q.alternatives || '', placeholder: tr('bijv. Paris; Parys'), 'data-notr': '', oninput: e => { q.alternatives = e.target.value; scheduleSave(); } }));
    }
    return h('div', { class: 'row est-row' },
      h('div', {}, h('label', {}, 'Juiste antwoord (getal)'),
        fld('answer', h('input', { type: 'number', step: 'any', value: q.answer ?? '', placeholder: tr('bijv. 42'), oninput: e => { q.answer = e.target.value.trim() === '' ? '' : Number(e.target.value); scheduleSave(); } }))),
      h('div', {}, h('label', {}, 'Eenheid (mag leeg)'),
        h('input', { value: q.unit || '', placeholder: tr('bijv. km, jaar, miljoen'), 'data-notr': '', oninput: e => { q.unit = e.target.value; scheduleSave(); } })));
  };
  const info = h('div', { class: 'type-info', hidden: infoOpen.has(q) ? null : true }, (TYPE_INFO[q.type] || []).map(x => h('p', {}, x)));
  const infoBtn = h('button', { type: 'button', class: 'info-btn' + (infoOpen.has(q) ? ' on' : ''), title: tr('Uitleg over dit soort vraag'), 'aria-label': tr('Uitleg over dit soort vraag'), onclick: () => {
    if (infoOpen.has(q)) infoOpen.delete(q); else infoOpen.add(q);
    info.hidden = !infoOpen.has(q); infoBtn.classList.toggle('on', infoOpen.has(q));
  } }, 'i');
  const switchType = type => {
    const nq = changeType(q, type);
    ['stars', 'seconds'].forEach(k => { if (q[k]) nq[k] = q[k]; });
    qs[qi] = nq;
    openQs.add(nq);
    if (freshQs.has(q)) freshQs.add(nq);
    renderEditor(); scheduleSave();
  };
  const card = h('div', { class: cls, 'data-ri': ri, 'data-qi': qi }, head,
    h('div', { class: 'q-body' },
      h('div', { class: 'row wrap q-settings' },
        h('select', { 'aria-label': tr('Soort vraag'), onchange: e => switchType(e.target.value) },
          TYPES.map(t => h('option', { value: t.key, selected: t.key === q.type ? 'selected' : null }, t.short))),
        infoBtn,
        h('select', { 'aria-label': tr('Moeilijkheid'), onchange: e => { q.difficulty = e.target.value; q.points = difficulty(q.difficulty).points; renderEditor(); scheduleSave(); } },
          DIFFICULTIES.map(d => h('option', { value: d.key, selected: d.key === q.difficulty ? 'selected' : null }, d.label))),
        h('label', { class: 'inline', title: tr('Hoeveel punten een goed antwoord oplevert. Wordt automatisch ingevuld bij het kiezen van de moeilijkheid, maar je mag het aanpassen.') }, 'Punten ',
          h('input', { type: 'number', min: 1, class: 'points', value: q.points, oninput: e => { q.points = Math.max(1, Number(e.target.value) || 1); scheduleSave(); } })),
        h('label', { class: 'inline', title: tr('Alleen als je bij het spelen een timer kiest. Leeg = de standaardtijd die je bij het starten kiest.') }, '⏱ ',
          h('input', { type: 'number', min: 5, max: 600, class: 'points', placeholder: 'std', value: q.seconds || '', oninput: e => { const v = Number(e.target.value); if (v > 0) q.seconds = v; else delete q.seconds; scheduleSave(); } }), ' sec'),
        h('button', { class: 'ghost small', title: tr('Vraag verwijderen'), 'aria-label': tr('Vraag verwijderen'), onclick: structural(() => qs.splice(qi, 1)) }, '🗑')),
      info,
      q.check ? checkLabel(q) : null,
      fld('text', h('textarea', { rows: 2, placeholder: tr('Typ hier de vraag…'), oninput: e => { q.text = e.target.value; scheduleSave(); } }, q.text)),
      imageBlock(q, 'image'),
      answerArea(),
      imageBlock(q, 'answerImage'),
      imageLinks(q),
      h('textarea', { rows: 2, class: 'explain', placeholder: tr('Uitleg of "wist je dat…" (wordt getoond na het antwoord)'), oninput: e => { q.explanation = e.target.value; scheduleSave(); } }, q.explanation || '')));
  // Leaving a new question: from now on it takes part in the check.
  card.addEventListener('focusout', e => {
    if (!freshQs.has(q) || (e.relatedTarget && card.contains(e.relatedTarget))) return;
    setTimeout(() => { if (freshQs.has(q) && card.isConnected && document.hasFocus() && !card.contains(document.activeElement) && document.activeElement !== document.body) { freshQs.delete(q); updateChecks(); } }, 0);
  });
  return card;
}

function swap(arr, a, b) { [arr[a], arr[b]] = [arr[b], arr[a]]; }

// ---------- v6: drag and drop (mouse and touch) ----------
let drag = null;
function startDrag(e) {
  if (e.button !== undefined && e.button !== 0) return;
  const hd = e.currentTarget;
  const kind = hd.dataset.kind;
  const src = hd.closest(kind === 'r' ? '.round' : '.question');
  if (!src) return;
  e.preventDefault();
  const rect = src.getBoundingClientRect();
  const ghost = src.cloneNode(true);
  ghost.classList.add('drag-ghost');
  ghost.style.width = rect.width + 'px';
  ghost.style.left = rect.left + 'px';
  ghost.style.top = rect.top + 'px';
  document.body.append(ghost);
  src.classList.add('drag-src');
  drag = { kind, ri: Number(hd.dataset.ri), qi: hd.dataset.qi === '' ? null : Number(hd.dataset.qi), ghost, src, dy: e.clientY - rect.top, target: null, y: e.clientY };
  document.addEventListener('pointermove', moveDrag);
  document.addEventListener('pointerup', endDrag, { once: true });
  document.addEventListener('pointercancel', endDrag, { once: true });
  drag.scroller = setInterval(() => {
    if (!drag) return;
    const edge = 70;
    if (drag.y < edge) window.scrollBy(0, -12);
    else if (drag.y > window.innerHeight - edge) window.scrollBy(0, 12);
  }, 16);
}
function clearMarks() { document.querySelectorAll('.drop-before, .drop-after, .drop-into').forEach(el => el.classList.remove('drop-before', 'drop-after', 'drop-into')); }
function moveDrag(e) {
  if (!drag) return;
  drag.y = e.clientY;
  drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
  drag.ghost.style.display = 'none';
  const el = document.elementFromPoint(e.clientX, e.clientY);
  drag.ghost.style.display = '';
  clearMarks();
  drag.target = null;
  if (!el) return;
  if (drag.kind === 'q') {
    const qel = el.closest('.question');
    if (qel && qel !== drag.src) {
      const r = qel.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      qel.classList.add(after ? 'drop-after' : 'drop-before');
      drag.target = { ri: Number(qel.dataset.ri), qi: Number(qel.dataset.qi) + (after ? 1 : 0) };
      return;
    }
    const rel = el.closest('.round');
    if (rel && !qel) {
      rel.classList.add('drop-into');
      drag.target = { ri: Number(rel.dataset.ri), qi: edit.rounds[Number(rel.dataset.ri)].questions.length };
    }
  } else {
    const rel = el.closest('.round');
    if (rel && rel !== drag.src) {
      const r = rel.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      rel.classList.add(after ? 'drop-after' : 'drop-before');
      drag.target = { ri: Number(rel.dataset.ri) + (after ? 1 : 0) };
    }
  }
}
function endDrag() {
  if (!drag) return;
  const d = drag;
  drag = null;
  clearInterval(d.scroller);
  document.removeEventListener('pointermove', moveDrag);
  d.ghost.remove();
  d.src.classList.remove('drag-src');
  clearMarks();
  const t = d.target;
  if (!t) return;
  if (d.kind === 'q') {
    const from = edit.rounds[d.ri].questions;
    const [q] = from.splice(d.qi, 1);
    let to = t.qi;
    if (t.ri === d.ri && to > d.qi) to--;
    edit.rounds[t.ri].questions.splice(to, 0, q);
    openRds.add(edit.rounds[t.ri]); // dropped on a folded round: open it, so you see where the question went
    flash = { kind: 'q', ri: t.ri, qi: to };
  } else {
    const [rd] = edit.rounds.splice(d.ri, 1);
    let to = t.ri;
    if (to > d.ri) to--;
    edit.rounds.splice(to, 0, rd);
    flash = { kind: 'r', ri: to };
  }
  renderEditor(); scheduleSave();
}

// ---------- v6: preview and quiz check ----------
function previewQuiz(start) {
  if (!openPreview(edit, start)) toast('De quiz heeft nog geen vragen.', 'err');
}

function checkLabel(q) {
  const c = q.check;
  return h('div', { class: 'check-label' },
    c.change ? h('div', {}, h('strong', {}, '✏️ Aangepast door Claude: '), h('span', { 'data-notr': '' }, c.change),
      c.before ? h('div', { class: 'muted small' }, h('span', {}, 'Was: '), h('span', { 'data-notr': '' }, c.before)) : null) : null,
    c.remark ? h('div', {}, h('strong', {}, '💬 Opmerking van Claude: '), h('span', { 'data-notr': '' }, c.remark)) : null,
    h('button', { class: 'ghost small', onclick: structural(() => { delete q.check; }) }, '✓ Gezien, label weghalen'));
}

function checkCard() {
  const items = [];
  edit.rounds.forEach((rd, ri) => rd.questions.forEach((q, qi) => { if (q.check) items.push({ ri, qi, q }); }));
  if (!items.length) return null;
  const changed = items.filter(x => x.q.check.change).length;
  return h('div', { class: 'card check-card' },
    h('h3', {}, '🔍 Gecheckt door Claude'),
    h('p', { class: 'muted' }, `Dit is een kopie die Claude heeft nagekeken. ${changed} vraag/vragen aangepast, ${items.length - changed} alleen een opmerking. Je originele quiz is niet veranderd.`),
    h('ul', { class: 'check-list' }, items.map(({ ri, qi, q }) => h('li', {},
      h('a', { href: '#', onclick: e => { e.preventDefault(); openQuestion(ri, qi); } },
        `Ronde ${ri + 1}, vraag ${qi + 1}`),
      ': ', q.check.change ? '✏️ ' : '💬 ', h('span', { 'data-notr': '' }, q.check.change || q.check.remark)))),
    h('button', { class: 'ghost small', onclick: structural(() => items.forEach(x => delete x.q.check)) }, 'Alle labels weghalen'));
}

function openCheck() {
  const paste = h('textarea', { rows: 8, placeholder: 'Plak hier het antwoord van Claude (het JSON-blok)…' });
  const close = () => dlg.remove();
  const dlg = h('div', { class: 'modal', onclick: e => { if (e.target === dlg) close(); } },
    h('div', { class: 'card modal-body' },
      h('div', { class: 'row between' }, h('h2', {}, '🔍 AI Quizcheck door Claude'), h('button', { class: 'ghost small', onclick: close }, '✕')),
      h('p', { class: 'muted' }, 'Claude kijkt je quiz na op foute of verouderde feiten, vragen die je op twee manieren kunt lezen, te makkelijke antwoordopties en de moeilijkheid. Je krijgt een nagekeken kopie; je originele quiz blijft zoals hij is.'),
      h('h3', {}, '1. Opdracht kopiëren'),
      h('button', { onclick: async () => {
        await saveNow();
        const text = makeCheckPrompt(edit, portalLang);
        try { await navigator.clipboard.writeText(text); toast('Opdracht gekopieerd. Plak hem in een gesprek met Claude.'); }
        catch { paste.value = text; toast('Kopiëren lukte niet; de opdracht staat in het vak hieronder.'); }
      } }, '📋 Kopieer checkopdracht'),
      h('p', { class: 'muted' }, 'Open ', claudeLink(), ' (een gratis account is genoeg), ', PASTE,
        '. Kopieer daarna het antwoord van Claude (het blok dat begint met {) en plak het hieronder.'),
      h('h3', {}, '2. Antwoord van Claude plakken'),
      paste,
      h('button', { class: 'ghost', onclick: async () => {
        try {
          await saveNow();
          const res = applyCheck(edit, paste.value, portalLang);
          if (!res.changes && !res.remarks) { close(); return toast(res.skipped ? `${res.skipped} verbetering(en) van Claude kon ik niet lezen. Vraag Claude het nog eens.` : 'Claude vond niets om te verbeteren ✓', res.skipped ? 'err' : ''); }
          if (!fitsMySpace(res.quiz)) return;
          const id = 'q' + Date.now().toString(36);
          const quiz = { ...res.quiz, created: Date.now(), updated: Date.now() };
          await set(r(`hosts/${user.uid}/quizzes/${id}`), quiz);
          addRefs(user.uid, id, quizImages(quiz)).catch(() => {});
          quizzes = { ...quizzes, [id]: quiz };
          close();
          showEditor(id);
          window.scrollTo(0, 0);
          toast(`Nagekeken kopie gemaakt: ${res.changes} aangepast, ${res.remarks} opmerking(en). Je origineel is niet veranderd ✓`);
          if (res.skipped) setTimeout(() => toast(`${res.skipped} verbetering(en) van Claude kon ik niet lezen en heb ik overgeslagen.`, 'err'), 3500);
        } catch (e) { toast(e.message, 'err'); }
      } }, 'Maak nagekeken kopie')));
  document.body.append(dlg);
}

function downloadBackup(quiz = edit) {
  const blob = new Blob([JSON.stringify({ format: 'quiz-backup', quiz: cleanQuiz(quiz) }, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `${(quiz.title || 'quiz').replace(/[^\w\- ]/g, '')}.json` });
  document.body.append(a); a.click(); a.remove();
}

async function deleteQuiz(id = editId) {
  const inEditor = currentView === 'edit' && id === editId;
  const title = inEditor ? edit.title : quizzes[id]?.title;
  if (!(await askConfirm(`Quiz "${title}" echt verwijderen? Dit kan niet ongedaan worden.`, '🗑 Verwijderen', true))) return;
  const imgs = quizImages(inEditor ? savedImgs : quizzes[id] || {});
  if (inEditor) clearTimeout(saveTimer);
  await remove(r(`hosts/${user.uid}/quizzes/${id}`));
  if (favorites[id]) update(r(`users/${user.uid}/favorites`), { [id]: null }).catch(() => {});
  // Uploaded images go too, unless another quiz (also a copy by someone else) still uses them.
  dropRefs(user.uid, id, imgs).catch(() => {});
  if (inEditor) showList(); else toast('Quiz verwijderd');
}

// ---------------- Suggestions / import ----------------

function openSuggest(ri) {
  const round = edit.rounds[ri];
  const topic = h('input', { value: round.title, placeholder: 'Bijv. "Formule 1 in de jaren 90"' });
  const count = h('input', { type: 'number', min: 1, max: 30, value: 8 });
  const diff = h('select', {}, h('option', { value: 'mix' }, 'Mix van alles'),
    DIFFICULTIES.map(d => h('option', { value: d.key }, d.label)));
  const types = h('select', {},
    h('option', { value: 'mix' }, 'Mix van vraagvormen'),
    h('option', { value: 'meerkeuze' }, 'Alleen meerkeuze'),
    h('option', { value: 'waar-niet-waar' }, 'Alleen waar / niet waar'),
    h('option', { value: 'schatting' }, 'Alleen schatvragen'),
    h('option', { value: 'open' }, 'Alleen open vragen'));
  const paste = h('textarea', { rows: 8, placeholder: 'Plak hier het antwoord van Claude (het JSON-blok)…' });
  const close = () => dlg.remove();
  const dlg = h('div', { class: 'modal', onclick: e => { if (e.target === dlg) close(); } },
    h('div', { class: 'card modal-body' },
      h('div', { class: 'row between' }, h('h2', {}, `✨ Vragen voor ronde ${ri + 1}`), h('button', { class: 'ghost small', onclick: close }, '✕')),
      h('p', { class: 'muted' }, 'Je kunt Claude (een gratis AI-assistent) vragen laten bedenken. Vul hieronder in waarover, kopieer de opdracht en plak het antwoord terug.'),
      h('h3', {}, '1. Opdracht voor Claude maken'),
      h('label', {}, 'Onderwerp'), topic,
      h('div', { class: 'row wrap' },
        h('div', {}, h('label', {}, 'Aantal vragen'), count),
        h('div', {}, h('label', {}, 'Moeilijkheid'), diff),
        h('div', {}, h('label', {}, 'Vraagvorm'), types)),
      h('button', { onclick: async () => {
        const text = makePrompt({ topic: topic.value || round.title || (portalLang === 'en' ? 'general knowledge' : 'algemene kennis'), count: Number(count.value) || 8, diff: diff.value, types: types.value, lang: portalLang, quizLang: edit.baseLang || 'nl' });
        try { await navigator.clipboard.writeText(text); toast('Opdracht gekopieerd. Plak hem in een gesprek met Claude.'); }
        catch { paste.value = text; toast('Kopiëren lukte niet; de opdracht staat in het vak hieronder.'); }
      } }, '📋 Kopieer opdracht'),
      h('p', { class: 'muted' }, 'Open ', claudeLink(), ' (een gratis account is genoeg), ', PASTE,
        '. Kopieer daarna het antwoord van Claude (het blok dat begint met {) en plak het hieronder.'),
      h('h3', {}, '2. Antwoord van Claude importeren'),
      paste,
      h('button', { class: 'ghost', onclick: () => {
        try {
          const res = parseImport(paste.value);
          if (res.quiz) throw new Error('Dit is een back-up van een hele quiz. Gebruik "Back-up terugzetten" op de startpagina.');
          const qs = res.rounds.flatMap(x => x.questions);
          if (!qs.length) throw new Error('Geen vragen gevonden.');
          round.questions.push(...qs);
          openRds.add(round);
          if ((!round.title || /^Ronde \d+$/.test(round.title)) && res.rounds[0].title) round.title = res.rounds[0].title;
          close(); renderEditor(); scheduleSave();
          toast(`${qs.length} vragen toegevoegd. Controleer ze even ✓`);
        } catch (e) { toast(e.message, 'err'); }
      } }, 'Vragen toevoegen aan deze ronde')));
  document.body.append(dlg);
}

// ---------------- Start a game ----------------

// Tiles, switches and the explanation that goes with the current choice.
const WHEN_TILES = [
  { key: 'question', icon: '⚡', label: 'Na elke vraag', sub: 'Spannend, veel tussenstanden', text: 'Na elk antwoord zien spelers de score.' },
  { key: 'round', icon: '🔁', label: 'Na elke ronde', sub: 'Het klassieke pubquizgevoel', text: 'Aan het einde van elke ronde zien spelers de score.' },
  { key: 'end', icon: '🤫', label: 'Alleen aan het einde', sub: 'Tot het podium geheim', text: 'Spelers zien pas bij het podium hoe ze ervoor staan. Na afloop zien ze per vraag wie het goed had.' },
];
const WHO_TILES = [
  { key: 'own', label: 'Alleen hun eigen score', sub: 'Niemand weet hoe de rest ervoor staat', text: 'Ze zien alleen hun eigen score, niet die van anderen.' },
  { key: 'all', label: 'De hele stand', sub: 'Iedereen ziet de ranglijst', text: 'Ze zien de hele stand.' },
];
const TIMER_TILES = [
  { key: 'off', icon: '🙋', label: 'Geen timer', sub: 'Jij bepaalt het tempo', text: 'Je klikt zelf door naar het antwoord en de volgende vraag. Handig als je tussendoor wilt praten of uitleggen.' },
  { key: 'lock', icon: '🔒', label: 'Timer, dan op slot', sub: 'Jij klikt zelf verder', text: 'Als de tijd om is, gaan de antwoorden op slot. Daarna klik jij zelf naar het antwoord.' },
  { key: 'auto', icon: '⏩', label: 'Timer, vanzelf door', sub: 'De quiz loopt vanzelf', text: `Als de tijd om is, verschijnt het antwoord. Na ${AUTO_NEXT_SECONDS} seconden gaat de quiz vanzelf door. Aan het einde van elke ronde wacht de quiz altijd op jou.` },
];
// One question about the screen, asked from the device you are holding. 'two' always means: big screen + phone.
const phoneRole = () => DEVICE === 'phone' || !!pairedScreen;
const displayTiles = () => (phoneRole() ? [
  { key: 'one', icon: '📱', label: 'Alleen mijn telefoon', sub: 'Zonder groot scherm', text: 'Spelers zien de vragen op hun eigen telefoon, jij bedient alles hier.' },
  { key: 'two', icon: '📺', label: 'Met een groot scherm', sub: 'Tv of laptop erbij', text: 'Het grote scherm laat de quiz zien, jij bedient alles met je telefoon.' },
] : [
  { key: 'one', icon: '💻', label: `Met ${thisDevice}`, sub: 'Je klikt hier zelf verder', text: 'Speel je op een tv? Klik dan in de wachtkamer op "📺 Groot scherm aan".' },
  { key: 'two', icon: '📱', label: 'Met mijn telefoon', sub: 'Dit scherm wordt het grote scherm', text: 'Na het openen koppel je eerst je telefoon met een QR-code. Daarna zien spelers hier de quiz.' },
]);
const ANSWER_TILES = [
  { key: 'question', icon: '💡', label: 'Na elke vraag', sub: 'Het klassieke pubquizgevoel', text: 'Na elke vraag toon je het goede antwoord op de tv. Spelers zien op hun telefoon of ze het goed hadden.' },
  { key: 'end', icon: '🔒', label: 'Pas aan het einde', sub: 'Tot het podium geheim', text: 'Na een vraag gaat de quiz meteen door naar de volgende. Spelers zien de antwoorden pas na het podium. Jij ziet stiekem alles, en open vragen kijk je na aan het einde van elke ronde.' },
];
const DEFAULT_SETTINGS = { scoreWhen: 'round', scoreWho: 'all', timer: { mode: 'off', seconds: 30 }, showClosest: true, sounds: true, joker: false, display: 'one', secret: false };
let playSettings = {}; // users/uid/playSettings: the last choices per quiz

function tiles(items, value, onPick, cls = '', off = false) {
  return h('div', { class: 'tiles ' + cls + (off ? ' off' : ''), role: 'radiogroup', 'aria-disabled': off ? 'true' : null }, items.map(o =>
    h('button', { type: 'button', class: 'tile' + (value === o.key && !off ? ' on' : ''), role: 'radio', disabled: off ? true : null, 'aria-checked': value === o.key ? 'true' : 'false', onclick: () => onPick(o.key) },
      o.icon ? h('span', { class: 'tile-ic' }, o.icon) : null, h('b', {}, o.label), h('span', { class: 'tile-sub' }, o.sub))));
}
function switchRow(icon, label, sub, on, onToggle, extra = null) {
  return h('div', { class: 'sw-row' },
    h('div', { class: 'sw-text' }, h('b', {}, icon, ' ', h('span', {}, label)), h('small', {}, sub), extra),
    h('button', { type: 'button', class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': tr(label), onclick: onToggle }));
}

function showStart(id, tab = 'play') {
  // The test mode with bots is only for the owner (to check that everything works); others have the preview.
  if (!isAdmin) tab = 'play';
  currentView = 'start';
  const quiz = cleanQuiz(quizzes[id] || {});
  const problems = validateQuiz(quiz);
  smallCopies(quiz);
  applyTheme(resolveTheme(quiz.theme));
  const saved = playSettings[id] || {};
  const settings = { ...DEFAULT_SETTINGS, ...saved, timer: { ...DEFAULT_SETTINGS.timer, ...(saved.timer || {}) } };
  if (pairedScreen) settings.display = 'two';
  const spread = roundSpread(quiz);
  let testCount = 6;
  let extrasOpen = false;
  const remember = () => { playSettings[id] = JSON.parse(JSON.stringify(settings)); update(r(`users/${user.uid}/playSettings`), { [id]: playSettings[id] }).catch(() => {}); };
  const set = patch => { Object.assign(settings, patch); remember(); draw(); };
  const hasQuestions = quiz.rounds.some(rd => rd.questions.length);
  const fixFirst = problems.length ? h('p', { class: 'warn-inline' }, '⚠️ Eerst de punten bij "Nog even nakijken" hierboven oplossen.') : null;

  const draw = () => {
    const y = window.scrollY;
    const when = WHEN_TILES.find(o => o.key === settings.scoreWhen) || WHEN_TILES[1];
    const who = WHO_TILES.find(o => o.key === settings.scoreWho) || WHO_TILES[1];
    const timer = TIMER_TILES.find(o => o.key === settings.timer.mode) || TIMER_TILES[0];
    const atEnd = settings.scoreWhen === 'end';
    const ans = ANSWER_TILES.find(o => o.key === (settings.secret ? 'end' : 'question'));
    const summary = [settings.display === 'two' ? '📺 + 📱' : null, settings.secret ? '🔒 Antwoorden geheim' : null, when.label, atEnd ? null : who.label, timer.key === 'off' ? timer.label : `${timer.label} (${settings.timer.seconds} sec)`,
      settings.joker ? '🃏 Joker' : null, settings.sounds ? '🔊 Geluid' : '🔇 Geen geluid'].filter(Boolean);
    const dTiles = displayTiles();
    const disp = dTiles.find(o => o.key === settings.display) || dTiles[0];
    const playTab = [
      h('div', { class: 'set-card' },
        h('h3', {}, phoneRole() ? '📺 ' : '🎛️ ', h('span', {}, phoneRole() ? 'Waar zien spelers de quiz?' : 'Waarmee bedien je de quiz?')),
        tiles(dTiles, settings.display, k => set({ display: k }), 'two'),
        h('div', { class: 'explain-now' }, h('span', {}, disp.text),
          settings.display === 'two' && phoneRole() ? (pairedScreen ? [' ', h('strong', {}, '✅ Groot scherm gekoppeld.')]
            : [h('div', { class: 'steps-title' }, h('strong', {}, 'Zo koppel je het grote scherm:')), connectSteps(), h('span', {}, 'Dat kan ook nog in de wachtkamer.')]) : null)),
      h('div', { class: 'set-card' },
        h('h3', {}, '✅ ', h('span', {}, 'Wanneer zien spelers het goede antwoord?')),
        tiles(ANSWER_TILES, ans.key, k => set(k === 'end' ? { secret: true, scoreWhen: 'end' } : { secret: false }), 'two'),
        h('div', { class: 'explain-now' }, h('span', {}, ans.text))),
      h('div', { class: 'set-card' },
        h('h3', {}, '🏆 ', h('span', {}, 'Wanneer zien spelers de score?')),
        (() => {
          const t = tiles(WHEN_TILES, settings.scoreWhen, k => set({ scoreWhen: k }));
          if (settings.secret) t.querySelectorAll('.tile:not(.on)').forEach(b => { b.disabled = true; b.classList.add('locked'); });
          return t;
        })(),
        settings.secret ? h('p', { class: 'muted tiles-off-note' }, 'Staat vast op "Alleen aan het einde", omdat een tussenstand anders verklapt wie het goed had.') : null,
        h('h3', {}, '👀 ', h('span', {}, 'Welke score zien ze?')),
        tiles(WHO_TILES, settings.scoreWho, k => set({ scoreWho: k }), 'two', atEnd),
        atEnd ? h('p', { class: 'muted tiles-off-note' }, 'Niet nodig bij "Alleen aan het einde"') : null,
        h('div', { class: 'explain-now' }, h('span', {}, when.text), ' ',
          atEnd ? null : [h('span', {}, who.text), ' ', h('span', {}, 'Aan het einde ziet iedereen het podium en per vraag wie het goed had.'), ' '],
          h('span', {}, 'Jij kunt tijdens de quiz altijd stiekem de stand bekijken.'))),
      h('div', { class: 'set-card' },
        h('h3', {}, '⏱️ ', h('span', {}, 'Tijd per vraag')),
        tiles(TIMER_TILES, settings.timer.mode, k => set({ timer: { ...settings.timer, mode: k } })),
        settings.timer.mode !== 'off' ? h('label', { class: 'inline sec-row' }, 'Standaard aantal seconden per vraag: ',
          h('input', { type: 'number', min: 5, max: 600, class: 'points', value: settings.timer.seconds,
            onchange: e => set({ timer: { ...settings.timer, seconds: Math.min(600, Math.max(5, Number(e.target.value) || 30)) } }) })) : null,
        h('div', { class: 'explain-now' }, h('span', {}, timer.text),
          settings.timer.mode !== 'off' ? [' ', h('span', {}, 'Een vraag met een eigen tijd (⏱ in de editor) gebruikt die tijd.')] : null)),
      h('details', { class: 'set-card extras', open: extrasOpen ? true : null, ontoggle: e => { extrasOpen = e.target.open; } },
        h('summary', {}, h('span', { class: 'caret' }, '▸'), h('strong', {}, '⚙️ ', h('span', {}, "Extra's")),
          h('span', { class: 'extras-sum muted' }, [['🃏', 'Joker', settings.joker], ['📺', 'Dichtstbij', settings.showClosest], ['🔊', 'Geluiden', settings.sounds]].map(([ic, label, on], i) =>
            h('span', { class: 'extra-item' }, i ? '· ' : '', ic, ' ', h('span', {}, label), ' ', h('b', {}, on ? 'aan' : 'uit')))),
          h('span', { class: 'extras-edit muted' }, 'Aanpassen')),
        switchRow('🃏', 'Spelen met een joker', 'Elke speler krijgt één joker per quiz. Voor het begin van een ronde kiest een speler op zijn telefoon of hij hem inzet: dan tellen zijn punten in die ronde dubbel. Op het rondescherm en op de tv zie je wie zijn joker heeft ingezet.',
          settings.joker, () => set({ joker: !settings.joker }),
          settings.joker && spread ? h('p', { class: 'warn-inline' }, `⚠️ Je rondes verschillen veel in punten (van ${spread.min} tot ${spread.max}). Met een joker is een grote ronde dan veel meer waard. Spelers zien op het rondescherm hoeveel punten er te verdienen zijn.`) : null),
        switchRow('📺', 'Dichtstbij tonen bij schatvragen', 'Bij schattingsvragen op de tv laten zien wie het dichtst bij zat.', settings.showClosest, () => set({ showClosest: !settings.showClosest })),
        switchRow('🔊', 'Geluiden', 'Via de laptop of tv. Tijdens de quiz zet je ze aan of uit met 🔊.', settings.sounds, () => set({ sounds: !settings.sounds }),
          h('details', { class: 'sound-test' }, h('summary', {}, '🎧 Geluiden testen'),
            h('div', { class: 'row wrap' }, SOUND_NAMES.map(n => h('button', { type: 'button', class: 'ghost small', onclick: () => preview(n) }, SOUND_LABELS[n])),
              h('button', { type: 'button', class: 'ghost small', onclick: () => preview('roundStart', resolveTheme(quiz.theme)?.key || '') }, '🎬 Start van een ronde (thema)'))))),
      h('details', { class: 'set-card tips' },
        h('summary', {}, '💡 ', h('span', {}, 'Tips voor de avond'), ' ', h('span', { class: 'muted' }, '(QR-code, tv, stand bekijken)')),
        h('ul', { class: 'tips-list' },
          h('li', {}, 'Na het openen krijg je een code en een QR-code. Zet dat scherm op de tv of laat het zien, dan kunnen spelers meedoen.'),
          h('li', {}, '📺 Tip: speel op de tv voor de beste sfeer. Sluit je laptop aan met een HDMI-kabel of cast het tabblad vanuit Chrome (menu ⋮ → Casten), en klik in de wachtkamer op "📺 Groot scherm aan".'),
          h('li', {}, 'Hoeveel spelers een vraag goed hadden, zie je op het grote scherm nooit. Dat houdt het spannend. Jij ziet het wel op je eigen scherm.'),
          h('li', {}, 'Aan het einde ziet iedereen altijd het podium. Jij kunt tijdens de quiz altijd stiekem de stand bekijken.'),
          h('li', {}, `🎨 Thema: ${themeLabel(quiz.theme, portalLang)}. Kies een ander thema in de editor.`))),
      h('div', { class: 'start-bar' },
        h('div', { class: 'sum' }, '✔ ', summary.map((x, i) => [i ? ' · ' : '', h('span', {}, x)])),
        h('div', { class: 'start-btn' },
          h('button', { class: 'big', disabled: problems.length ? true : null, onclick: () => { if (settings.display === 'two' && !phoneRole()) goFullscreen(); startGame(quiz, settings, id); } }, 'Quiz openen voor spelers'),
          fixFirst)),
    ];
    const practiceTab = [
      h('div', { class: 'set-card' },
        h('h3', {}, '👁️ ', h('span', {}, 'Voorbeeld')),
        h('p', { class: 'muted' }, 'Voorbeeld: snel door je vragen bladeren zoals ze op de tv (quizmaster) én op de telefoon van een speler eruitzien. Er start geen spel en er wordt niets opgeslagen.'),
        h('button', { class: 'ghost', disabled: hasQuestions ? null : true, onclick: () => openPreview(quiz) }, '👁️ Voorbeeld bekijken')),
      h('div', { class: 'set-card' },
        h('h3', {}, '🧪 ', h('span', {}, 'Proefmodus')),
        h('p', { class: 'muted' }, 'Speel de quiz eerst zelf door met nep-spelers die vanzelf antwoorden. Zo zie je hoe alles werkt, tot en met het podium en de rode lantaarn. Een proefronde telt niet mee in het logboek. Je kunt ook zelf meedoen met je telefoon.'),
        h('p', {}, h('strong', {}, 'De proefronde gebruikt de keuzes van het tabblad "Echt spelen".')),
        h('div', { class: 'row wrap' },
          h('label', { class: 'inline' }, 'Aantal testspelers: ',
            h('input', { type: 'number', min: 1, max: 20, value: testCount, class: 'points', oninput: e => { testCount = Math.min(20, Math.max(1, Number(e.target.value) || 6)); } })),
          h('button', { disabled: problems.length ? true : null, onclick: () => startGame(quiz, settings, id, testCount) }, '🧪 Start proefronde')),
        fixFirst ? fixFirst.cloneNode(true) : null),
    ];
    mount(app, header(),
      h('button', { class: 'ghost', onclick: showList }, '← Terug'),
      h('div', { class: 'start-head' },
        h('div', { class: 'muted' }, 'Klaar om te spelen'),
        h('h2', { 'data-notr': '' }, `▶ ${quiz.title}`),
        h('div', { class: 'muted' }, quiz.rounds.map((rd, i) => h('span', {}, i ? ' · ' : '', roundName(rd.title) ? [h('span', {}, `Ronde ${i + 1}:`), ' ', h('span', { 'data-notr': '' }, `${rd.title} (${rd.questions.length})`)] : h('span', {}, `Ronde ${i + 1} (${rd.questions.length})`))),
          quizMinutes(quiz) ? h('span', { class: 'dur' }, ` · ⏱️ ${fmtMinutes(quizMinutes(quiz), portalLang)}`) : null),
        isAdmin ? null : h('button', { class: 'ghost small start-preview', disabled: hasQuestions ? null : true, title: tr('De quiz bekijken zoals de tv en een speler hem zien, zonder spel'), onclick: () => openPreview(quiz) }, '👁️ Voorbeeld bekijken')),
      problems.length ? h('div', { class: 'warn start-warn' }, h('strong', {}, 'Nog even nakijken:'), h('ul', {}, problems.map(p => h('li', {}, p)))) : null,
      imageEstimate(quiz),
      !isAdmin ? null : h('div', { class: 'seg', role: 'tablist' },
        h('button', { type: 'button', role: 'tab', class: tab === 'play' ? 'on' : '', 'aria-selected': tab === 'play' ? 'true' : 'false', onclick: () => { tab = 'play'; draw(); } }, '🎉 Echt spelen'),
        h('button', { type: 'button', role: 'tab', class: tab === 'practice' ? 'on' : '', 'aria-selected': tab === 'practice' ? 'true' : 'false', onclick: () => { tab = 'practice'; draw(); } }, '🧪 Eerst oefenen')),
      tab === 'play' ? playTab : practiceTab);
    window.scrollTo(0, y);
  };
  draw();
}

// Every phone downloads the small copy of an uploaded image, the quizmaster's screen the big one.
function imageEstimate(quiz) {
  const imgs = quizImages(quiz);
  if (!imgs.length) return null;
  const bytes = quizImageBytes(quiz);
  const per10 = bytes + 10 * smallBytes(imgs, user.uid, myImages);
  const heavy = per10 > DAY_DOWNLOAD * 0.25;
  return h('p', { class: heavy ? 'warn-inline' : 'muted', 'data-notr': '' },
    `🖼️ ${tr('Deze quiz heeft')} ${imgs.length} ${tr('geüploade afbeelding(en)')} (${fmtBytes(bytes)}). ${tr('Telefoons laden een kleine kopie. Met 10 spelers is dat samen ongeveer')} ${fmtBytes(per10)} ${tr('van de 360 MB die per dag gratis gedownload mag worden.')}`,
    heavy ? ' ' + tr('Dat is veel: speel deze quiz liever niet meerdere keren op één dag, of gebruik normale kwaliteit of links.') : '');
}

const SOUND_LABELS = { question: '🔔 Nieuwe vraag', tick: '⏱ Laatste 5 seconden', timeUp: '⏰ Tijd om', reveal: '🥁 Antwoord', roundEnd: '🎵 Einde ronde', lantern: '🏮 Rode lantaarn', place: '🥉 Podiumplek', fanfare: '🏆 Winnaar' };
const BOT_NAMES = ['🤖 Anna', '🤖 Bram', '🤖 Chantal', '🤖 Daan', '🤖 Eva', '🤖 Freek', '🤖 Gijs', '🤖 Hanna', '🤖 Ilse', '🤖 Joost',
  '🤖 Kim', '🤖 Lars', '🤖 Mila', '🤖 Noah', '🤖 Olga', '🤖 Pim', '🤖 Quinty', '🤖 Ruben', '🤖 Saar', '🤖 Teun'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
async function startGame(quiz, settings, quizId = '', test = 0) {
  let code;
  for (let i = 0; i < 10; i++) {
    code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    if (!(await get(r(`games/${code}/host`))).exists()) break;
  }
  // On a computer "with my phone" means: this computer keeps running the quiz and becomes the big screen, the phone joins as remote.
  const withPhone = settings.display === 'two' && !phoneRole();
  if (withPhone) settings = { ...settings, display: 'one' };
  const rounds = quiz.rounds.filter(rd => rd.questions.length);
  // v10: quizId and roundMap (the round numbers in the saved quiz) so the stars of the vote can be added to the quiz afterwards.
  const roundMap = quiz.rounds.map((rd, i) => (rd.questions.length ? i : -1)).filter(i => i >= 0);
  const playQuiz = { title: quiz.title, baseLang: quiz.baseLang || 'nl', languages: quiz.languages || [], rounds, tiebreaker: quiz.tiebreaker || null, quizId: test ? '' : quizId, roundMap };
  if (settings.secret) settings = { ...settings, scoreWhen: 'end' };
  await set(r(`hosts/${user.uid}/games/${code}`), playQuiz);
  const logId = test ? '' : Date.now().toString(36) + code;
  if (!test) try {
    await set(r(`gamelog/${logId}`), { host: user.uid, hostName: user.displayName || '', quizId, title: quiz.title, code, started: Date.now(), questions: rounds.reduce((n, rd) => n + rd.questions.length, 0), imageBytes: quizImageBytes({ rounds }), imageSmall: smallBytes(quizImages({ rounds }), user.uid, myImages) });
  } catch { /* logging is optional */ }
  await set(r(`games/${code}`), {
    host: user.uid, title: quiz.title, created: Date.now(), active: serverTimestamp(), settings, logId, theme: resolveTheme(quiz.theme), test: test ? true : null,
    players: test ? Object.fromEntries(BOT_NAMES.slice(0, test).map((n, i) => [`bot_${i + 1}`, { name: n }])) : null,
    baseLang: quiz.baseLang || 'nl', languages: quiz.languages || [],
    screen: settings.display === 'two' && pairedScreen ? pairedScreen.screen : null,
    structure: rounds.map(rd => {
      const tr = {};
      Object.entries(rd.tr || {}).forEach(([l, t]) => { if (t && t.title && t.src === rd.title) tr[l] = t.title; });
      return { title: rd.title || '', count: rd.questions.length, max: roundMax(rd), tr, theme: rd.theme && rd.theme.key ? resolveTheme(rd.theme) : null };
    }),
    state: { phase: 'lobby', r: 0, q: 0, key: '' },
  });
  localStorage.setItem('activeGame', code);
  if (settings.display === 'two' && pairedScreen) { update(r(`pair/${pairedScreen.id}`), { game: code }).catch(() => {}); pairedScreen = null; }
  if (withPhone) sessionStorage.setItem('pairStage', code);
  showGame(code);
}

// ---------------- Run a game ----------------

let game = null;
let playQuiz = null;
let gameCode = null;
let peek = false;

async function showGame(code) {
  currentView = 'game';
  gameCode = code;
  let qsnap = null;
  try {
    const hostUid = screenMode ? (await get(r(`games/${code}/host`))).val() : user.uid;
    if (hostUid) qsnap = await get(r(`hosts/${hostUid}/games/${code}`));
  } catch { qsnap = null; }
  if (!qsnap?.exists()) {
    if (screenMode) { sessionStorage.removeItem('screenGame'); return showPairScreen(); }
    localStorage.removeItem('activeGame'); return showList();
  }
  playQuiz = cleanQuiz(qsnap.val());
  playQuiz.quizId = qsnap.val().quizId || '';
  playQuiz.roundMap = list(qsnap.val().roundMap);
  // Reloaded while this computer was the big screen: stay the big screen, so nothing private shows up on the tv.
  if (!screenMode && sessionStorage.getItem('tvOn') === code) { tvMode = true; document.body.classList.add('tv'); }
  if (unsubGame) unsubGame();
  unsubGame = onValue(r(`games/${code}`), snap => {
    game = snap.val();
    if (!game || (screenMode && game.screen !== user.uid)) { stopGame(); return; }
    renderGame();
  }, () => { if (screenMode) stopGame(); });
}

// Every step of the quizmaster also stores when the game was last active (see closeForgottenGames).
const gameUpdate = upd => update(r(`games/${gameCode}`), { ...upd, active: serverTimestamp() });

// ---------- v10: voting for the nicest question, the audience award and sharing the result ----------
const hostOpenRounds = new Set();
function voteTally() {
  const tally = {};
  let voters = 0;
  Object.values(game?.votes || {}).forEach(v => {
    const keys = Object.keys(v || {}).filter(k => v[k]);
    if (keys.length) voters++;
    keys.forEach(k => { tally[k] = (tally[k] || 0) + 1; });
  });
  return { tally, voters };
}
async function showAward() {
  const { tally } = voteTally();
  const max = Math.max(0, ...Object.values(tally));
  if (!max) return toast(tr('Er is nog niet gestemd.'));
  await gameUpdate({ award: { keys: Object.keys(tally).filter(k => tally[k] === max), stars: max } });
}
function awardBox() {
  const keys = list(game.award?.keys);
  if (!keys.length) return null;
  const review = list(game.review);
  return h('div', { class: 'award-box' },
    h('div', { class: 'award-title' }, '🏆 Publieksprijs'),
    keys.map(k => {
      const i = review.findIndex(it => `${it.r}_${it.q}` === k);
      return i < 0 ? null : h('div', { class: 'award-q' }, h('span', {}, `Vraag ${i + 1}: `), h('span', { 'data-notr': '' }, localQuestion(review[i].question, playQuiz.baseLang).text));
    }),
    h('div', { class: 'award-stars' }, `${game.award.stars} ⭐`));
}
// Buttons for the quizmaster at the end: share the result and the audience award. Never on the big screen itself.
function endTools(small = false) {
  const { voters } = voteTally();
  const cls = small ? 'ghost small' : 'ghost';
  return [
    h('button', { class: cls, onclick: shareResultModal }, '📸 Deel uitslag'),
    voters ? h('button', { class: cls, onclick: game.award ? () => gameUpdate({ award: null }) : showAward }, game.award ? '⭐ Publieksprijs verbergen' : '⭐ Publieksprijs tonen') : null,
    h('span', { class: 'muted small vote-count' }, voters ? `⭐ ${voters} speler(s) hebben gestemd` : '⭐ Nog niemand heeft gestemd'),
  ];
}
function shareResultModal() {
  const go = async mode => {
    closeModal();
    try {
      const t = PT();
      const canvas = await resultImage({ title: game.title, date: new Date().toLocaleDateString('nl-NL'), theme: game.theme || {}, rows: list(game.final), mode,
        t: { result: t.resultTitle, lantern: t.lantern, youLine: t.youLine, ptsLong: t.ptsLong } });
      const res = await shareCanvas(canvas, mode === 'full' ? 'mr-pubquiz-hele-uitslag.png' : 'mr-pubquiz-uitslag.png', t.shareResultText);
      if (res === 'saved') toast(tr('Plaatje opgeslagen ✓'));
    } catch (e) { toast(e.message, 'err'); }
  };
  openModal(h('div', { class: 'row between' }, h('h3', {}, '📸 Deel uitslag'), h('button', { class: 'ghost small', onclick: closeModal }, '✕')),
    h('button', { class: 'big-btn', onclick: () => go('podium') }, '🏆 Podium en rode lantaarn'),
    h('button', { class: 'ghost big-btn', onclick: () => go('full') }, '📋 De hele lijst'),
    h('p', { class: 'muted small' }, 'Spelers kunnen hun eigen plaatje delen vanaf hun telefoon.'));
}
// When the quiz is closed: add the stars to the questions of the saved quiz (only if the question is still the same).
async function saveVotes() {
  if (!game || game.test || !playQuiz?.quizId || !user) return;
  const { tally } = voteTally();
  if (!Object.keys(tally).length) return;
  const base = `hosts/${user.uid}/quizzes/${playQuiz.quizId}`;
  const rounds = (await get(r(`${base}/rounds`))).val();
  if (!rounds) return;
  const upd = {};
  Object.entries(tally).forEach(([k, n]) => {
    const [ri, qi] = k.split('_').map(Number);
    const orig = list(playQuiz.roundMap)[ri] ?? ri;
    const q = list(list(rounds)[orig]?.questions)[qi];
    const pq = list(playQuiz.rounds[ri]?.questions)[qi];
    if (!q || !pq || q.text !== pq.text) return;
    upd[`rounds/${orig}/questions/${qi}/stars`] = (Number(q.stars) || 0) + n;
  });
  if (Object.keys(upd).length) await update(r(base), upd);
}

// ---------- v10: 💌 invitation ----------
function themeEmoji(spec) {
  if (spec?.key === CUSTOM) return String(spec.emoji || '').trim() || '🍻';
  return (THEMES.find(x => x.key === spec?.key) || THEMES[0]).emoji;
}
function inviteModal(id) {
  const quiz = quizzes[id];
  if (!quiz) return;
  const key = 'invite_' + id;
  let v = {};
  try { v = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { v = {}; }
  const theme = resolveTheme(quiz.theme);
  const canvasBox = h('div', { class: 'invite-preview' });
  const link = new URL('./', location.href).href;
  const whenText = () => {
    const parts = [];
    if (v.date) {
      const d = new Date(v.date + 'T12:00:00');
      if (!isNaN(d)) parts.push('📅 ' + d.toLocaleDateString(portalLang === 'nl' ? 'nl-NL' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'long' }));
    }
    if (v.time) parts.push('🕗 ' + v.time);
    return parts.join(' · ');
  };
  let drawn = null;
  let timer = null;
  const draw = async () => {
    const c = await inviteImage({ theme, emoji: themeEmoji(quiz.theme), heading: tr('Je bent uitgenodigd voor een pubquiz!'), title: v.showTitle ? quiz.title : '',
      when: whenText(), place: (v.place || '').trim(), message: (v.msg || '').trim(), link: link.replace(/^https?:\/\//, '').replace(/\/$/, '') });
    drawn = c;
    c.className = 'invite-canvas';
    canvasBox.replaceChildren(c);
    agendaBtn.style.display = v.date ? '' : 'none';
  };
  const change = (k, val) => { v[k] = val; localStorage.setItem(key, JSON.stringify(v)); clearTimeout(timer); timer = setTimeout(draw, 150); };
  const shareText = () => [tr('Je bent uitgenodigd voor een pubquiz!'), v.showTitle ? `“${quiz.title}”` : '', whenText().replace(/[📅🕗] /gu, ''), v.place ? '📍 ' + v.place : '', v.msg || '', link].filter(Boolean).join('\n');
  const agendaBtn = h('button', { class: 'ghost', onclick: () => downloadBlob(new Blob([inviteIcs(v, quiz, link)], { type: 'text/calendar' }), 'pubquiz.ics') }, '📅 Zet in je agenda');
  // A wide tile with a switch: off = surprise, on = the quiz name is on the image.
  const tileSub = h('div', { class: 'tt-sub' });
  const titleTile = h('button', { type: 'button', class: 'toggle-tile', role: 'switch', onclick: () => { change('showTitle', !v.showTitle); paintTile(); } },
    h('div', { class: 'tt-text' }, h('strong', {}, '🏷️ Titel van de quiz tonen'), tileSub), h('span', { class: 'tt-switch', 'aria-hidden': 'true' }));
  const paintTile = () => {
    titleTile.classList.toggle('on', !!v.showTitle);
    titleTile.setAttribute('aria-checked', v.showTitle ? 'true' : 'false');
    tileSub.textContent = tr(v.showTitle ? 'Aan: de naam staat op het plaatje' : 'Uit: het blijft een verrassing');
  };
  paintTile();
  openModal(
    h('div', { class: 'row between modal-head' }, h('h3', {}, '💌 Uitnodiging maken'), h('button', { class: 'ghost small modal-x', title: tr('Sluiten'), 'aria-label': tr('Sluiten'), onclick: closeModal }, '✕')),
    h('p', { class: 'muted small' }, 'Alles is optioneel. Je ziet het plaatje meteen veranderen.'),
    h('div', { class: 'invite-grid' },
      h('div', {}, h('label', {}, '📅 Datum'), h('input', { type: 'date', value: v.date || '', oninput: e => change('date', e.target.value) })),
      h('div', {}, h('label', {}, '🕗 Tijd'), h('input', { type: 'time', value: v.time || '', oninput: e => change('time', e.target.value) }))),
    h('label', {}, '📍 Plek'), h('input', { value: v.place || '', maxlength: 60, placeholder: tr('bijv. Café De Gouden Leeuw'), oninput: e => change('place', e.target.value) }),
    h('label', {}, '💬 Berichtje'), h('input', { value: v.msg || '', maxlength: 120, placeholder: tr('bijv. Neem je slimste vrienden mee!'), oninput: e => change('msg', e.target.value) }),
    titleTile,
    canvasBox,
    h('div', { class: 'invite-btns' },
      h('button', { onclick: async () => { if (!drawn) return; const res = await shareCanvas(drawn, 'mr-pubquiz-uitnodiging.png', shareText()); if (res === 'saved') toast(tr('Plaatje opgeslagen ✓')); } }, '📤 Delen'),
      h('button', { class: 'ghost', onclick: () => drawn && saveCanvas(drawn, 'mr-pubquiz-uitnodiging.png') }, '💾 Opslaan'),
      agendaBtn));
  modalEl?.querySelector('.modal-body')?.classList.add('invite-modal');
  draw();
}
function inviteIcs(v, quiz, link) {
  const esc = x => String(x || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const d = String(v.date || '').replace(/-/g, '');
  let start, end;
  if (v.time) {
    const [hh, mm] = v.time.split(':').map(Number);
    const s0 = new Date(`${v.date}T${v.time}:00`);
    const e0 = new Date(s0.getTime() + 3 * 3600 * 1000);
    const f = x => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}T${String(x.getHours()).padStart(2, '0')}${String(x.getMinutes()).padStart(2, '0')}00`;
    start = `DTSTART:${d}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    end = `DTEND:${f(e0)}`;
  } else {
    const nd = new Date(v.date + 'T12:00:00'); nd.setDate(nd.getDate() + 1);
    start = `DTSTART;VALUE=DATE:${d}`;
    end = `DTEND;VALUE=DATE:${nd.getFullYear()}${String(nd.getMonth() + 1).padStart(2, '0')}${String(nd.getDate()).padStart(2, '0')}`;
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mr Pubquiz//NL', 'BEGIN:VEVENT', `UID:${Date.now()}@mrpubquiz`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`, start, end,
    `SUMMARY:${esc(v.showTitle ? `Pubquiz: ${quiz.title}` : 'Pubquiz')}`, v.place ? `LOCATION:${esc(v.place)}` : '',
    `DESCRIPTION:${esc([v.msg, link].filter(Boolean).join('\n'))}`, 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
}

// ---------- Tv mode (one screen): judging open answers in a window, only when the quizmaster opens it ----------
let judgeModalOpen = false;
function openJudgeModal() { judgeModalOpen = true; drawJudgeModal(); }
function drawJudgeModal() {
  const st = game?.state;
  if (!st || (st.phase !== 'judge' && st.phase !== 'roundJudge')) { if (judgeModalOpen) { judgeModalOpen = false; closeModal(); } return; }
  const keep = modalEl?.scrollTop || 0;
  const close = () => { judgeModalOpen = false; closeModal(); };
  const q = st.phase === 'judge' ? cur() : null;
  openModal(
    h('div', { class: 'row between modal-head' }, h('h3', {}, '🧐 Antwoorden nakijken'), h('button', { class: 'ghost small modal-x', title: tr('Sluiten'), 'aria-label': tr('Sluiten'), onclick: close }, '✕')),
    q ? [h('p', { class: 'muted' }, `Goede antwoord: ${answerLabel(q, q.answer, playQuiz.baseLang)}${q.alternatives ? ` (ook goed: ${q.alternatives})` : ''}`), judgeList(q, (game.answers || {})[st.key] || {}, true)] : roundJudgeList(),
    h('button', { class: 'big-btn', onclick: () => { close(); if (st.phase === 'judge') revealAnswer(); else nextRound(); } }, st.phase === 'judge' ? 'Toon het antwoord' : 'Klaar met nakijken →'),
    h('button', { class: 'ghost big-btn', onclick: close }, 'Sluiten'));
  modalEl.querySelector('.modal-body')?.classList.add('judge-modal');
  modalEl.scrollTop = keep;
}

function stopGame() {
  closeModal();
  stopMusic();
  if (unsubGame) { unsubGame(); unsubGame = null; }
  if (screenMode) {
    // The big screen waits for the next quiz with a new QR code.
    sessionStorage.removeItem('screenGame');
    game = null;
    clearTimers();
    showPairScreen();
    return;
  }
  dropStage();
  if (tvMode) toggleTv();
  else if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
  localStorage.removeItem('activeGame');
  game = null; peek = false;
  showList();
}

// The phone is the remote control when the quiz is played with two screens.
// helperCode: this phone was paired to a quiz in tv mode on the laptop (one screen). It works as a remote
// (judging open answers, next step), but the laptop keeps the timers and test players.
const isHelper = () => !!game && sessionStorage.getItem('helperGame') === gameCode;
const isRemote = () => !screenMode && (game?.settings?.display === 'two' || isHelper());
// The big screen and the tv mode show the quiz without any quizmaster information, with a small ⚙️ panel.
const isTvLike = () => screenMode || tvMode;

function qrImage(text) {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return h('img', { class: 'qr', width: 220, height: 220, src: qr.createDataURL(8, 2), alt: tr('QR-code om mee te doen') });
  } catch { return null; }
}

const joinUrl = () => new URL(`./?code=${gameCode}`, location.href).href;
const players = () => game.players || {};
const playerCount = () => Object.keys(players()).length;
const tbQuestion = () => ({ type: 'estimate', text: playQuiz.tiebreaker?.text || '', answer: Number(playQuiz.tiebreaker?.answer), unit: playQuiz.tiebreaker?.unit || '', points: 0, difficulty: 'gemiddeld' });
const cur = () => (game.state.tb ? tbQuestion() : playQuiz.rounds[game.state.r].questions[game.state.q]);
// "Answers secret until the end" (the tiebreaker is always shown normally).
const secret = () => !!game?.settings?.secret;
const secretQ = () => secret() && !game.state.tb;

function currentTotals(lastR, lastQ) {
  return totals(playQuiz, game.answers, lastR, lastQ, players(), game.jokers || {}, game.judge || {});
}

// The previous standings are kept too, for the ▲▼ arrows (not when the same standings are shown again).
function publishScores(lastR, lastQ, label) {
  return { scores: currentTotals(lastR, lastQ), scoresLabel: label, prevScores: game.scoresLabel === label ? game.prevScores || null : game.scores || null };
}
const rankMap = sc => (sc ? Object.fromEntries(ranking(sc, players()).map(x => [x.uid, x.rank])) : null);
let lastBoardAnim = '';
// The standings everyone sees, with arrows; the rows slide only the first time these standings appear.
function publicBoard(withMove = true) {
  // After a question only the standings; the arrows and the slide only at the end of a round.
  if (!withMove) return scoreboard(ranking(game.scores, players()), null, PT());
  const k = gameCode + '|' + game.scoresLabel;
  const animate = k !== lastBoardAnim;
  lastBoardAnim = k;
  return scoreboard(ranking(game.scores, players()), null, PT(), rankMap(game.prevScores), animate);
}

// The round screen before every round (also round 1): topic, number of questions, max points, and the joker moment.
async function goRoundIntro(ri) {
  await gameUpdate({ state: { phase: 'roundIntro', r: ri, q: 0, key: '' }, current: null, reveal: null });
}

async function goQuestion(ri, qi) {
  const q = playQuiz.rounds[ri].questions[qi];
  // A question that was already closed (time up, judged or answered) stays closed, also after going back.
  if (game.done?.[answerKey(ri, qi)]) return gameUpdate({ state: { phase: 'locked', r: ri, q: qi, key: answerKey(ri, qi), closed: true }, current: publicQuestion(q), reveal: null });
  const duration = questionSeconds(q, game.settings);
  await gameUpdate({
    state: { phase: 'question', r: ri, q: qi, key: answerKey(ri, qi), duration, startedAt: duration ? serverTimestamp() : null },
    current: publicQuestion(q),
    reveal: null,
  });
}

// Host-side timers: lock or reveal when time is up; auto-advance after the reveal.
let timerKey = null;
let timerHandle = null;
let autoNextHandle = null;
let autoNextAt = 0;
let autoPaused = false;

function clearTimers() {
  clearTimeout(timerHandle); clearTimeout(autoNextHandle);
  timerHandle = autoNextHandle = null; timerKey = null; autoNextAt = 0;
}

function syncTimers() {
  const st = game.state;
  const mode = game.settings.timer?.mode || 'off';
  if (game.pause) { clearTimers(); return; }
  if (st.phase === 'question' && st.duration && st.startedAt) {
    const key = 'q' + st.key + ':' + st.startedAt;
    if (timerKey === key) return;
    clearTimers(); timerKey = key; autoPaused = false;
    const ms = st.startedAt + st.duration * 1000 - serverNow();
    timerHandle = setTimeout(async () => {
      if (game?.state?.phase !== 'question' || game.state.key !== st.key || game.pause) return;
      if (secretQ()) await gameUpdate({ 'state/phase': 'locked', [`done/${st.key}`]: true });
      else if (mode === 'auto' && cur().type !== 'open') await revealAnswer();
      else if (mode === 'auto') await goJudge();
      else await gameUpdate({ 'state/phase': 'locked', [`done/${st.key}`]: true });
    }, Math.max(0, ms));
  } else if (secretQ() && st.phase === 'locked' && !st.closed && st.duration) {
    // Answers secret: "⏰ Time is up" for a moment, then on to the next question by itself.
    const key = 'l' + st.key;
    if (timerKey === key) return;
    clearTimers(); timerKey = key;
    autoNextHandle = setTimeout(() => {
      if (game?.state?.phase === 'locked' && 'l' + game.state.key === key && !game.pause && !game.state.closed) secretNext();
    }, 3000);
  } else if (st.phase === 'reveal' && mode === 'auto' && !st.closed) {
    const key = 'r' + st.key;
    if (timerKey === key) return;
    clearTimers(); timerKey = key;
    if (autoPaused) return;
    autoNextAt = Date.now() + AUTO_NEXT_SECONDS * 1000;
    autoNextHandle = setTimeout(() => {
      if (game?.state?.phase === 'reveal' && 'r' + game.state.key === key && !autoPaused && !game.pause && !game.state.closed) next();
    }, AUTO_NEXT_SECONDS * 1000);
  } else {
    clearTimers();
  }
}

// What the players see when the answer of question qi in round ri is shown (also used by the back button).
function revealUpdate(ri, qi) {
  const q = playQuiz.rounds[ri].questions[qi];
  const key = answerKey(ri, qi);
  const judged = (game.judge || {})[key];
  const reveal = revealData(q, (game.answers || {})[key]);
  const upd = {};
  if (q.type === 'open' || q.type === 'estimate') reveal.right = Object.fromEntries(Object.keys(questionPoints(q, (game.answers || {})[key], judged)).map(u => [u, true]));
  if (game.settings.scoreWhen === 'question') {
    reveal.pts = questionPoints(q, (game.answers || {})[key], judged);
    Object.keys(reveal.pts).forEach(u => { if ((game.jokers || {})[u] === ri) reveal.pts[u] *= 2; });
    Object.assign(upd, publishScores(ri, qi, `Na ronde ${ri + 1}, vraag ${qi + 1}`));
  }
  upd.reveal = reveal;
  return upd;
}

async function revealAnswer() {
  if (game.state.tb) return revealTiebreak();
  const { r: ri, q: qi } = game.state;
  await gameUpdate({ 'state/phase': 'reveal', [`done/${answerKey(ri, qi)}`]: true, ...revealUpdate(ri, qi) });
}

// ---------- Back: one step back. A question that was closed never opens again (everyone may have seen the answer). ----------
const lastQ = ri => playQuiz.rounds[ri].questions.length - 1;
// Secret standings: there is nothing to show at the end of a round, so the quiz skips that screen.
// No "end of round" screen when the standings stay secret, and never after the last round: then straight on to the podium.
const skipRoundEnd = (r = game.state.r) => game.settings.scoreWhen === 'end' || r + 1 >= (game.structure || playQuiz.rounds || []).length;
const afterRoundLabel = r => (r + 1 >= (game.structure || []).length ? '🏆 Naar de uitslag' : `Naar ronde ${r + 2}`);
function showRevealOf(ri, qi) {
  const q = playQuiz.rounds[ri].questions[qi];
  return gameUpdate({ state: { phase: 'reveal', r: ri, q: qi, key: answerKey(ri, qi), closed: true }, current: publicQuestion(q), ...revealUpdate(ri, qi) });
}
// Answers secret: going back shows the question again, closed, without the answer.
function showLockedOf(ri, qi) {
  const q = playQuiz.rounds[ri].questions[qi];
  return gameUpdate({ state: { phase: 'locked', r: ri, q: qi, key: answerKey(ri, qi), closed: true }, current: publicQuestion(q), reveal: null });
}
const showAgain = (ri, qi) => (secret() ? showLockedOf(ri, qi) : showRevealOf(ri, qi));
function showRoundEndOf(ri) {
  const upd = { state: { phase: 'roundEnd', r: ri, q: lastQ(ri), key: '', closed: true }, current: null, reveal: null, final: null, review: null, podiumStep: null, podiumAt: null };
  if (game.settings.scoreWhen !== 'end') Object.assign(upd, publishScores(ri, lastQ(ri), `Na ronde ${ri + 1}`));
  return gameUpdate(upd);
}
const prevPodiumStep = (shown, n) => (shown <= n - 3 ? 0 : shown - 1);
function canGoBack() {
  if (!game || game.pause) return false;
  const st = game.state;
  if (st.phase === 'lobby' || st.tb) return false;
  if (st.phase === 'roundIntro') return st.r > 0;
  return true;
}
async function goBack() {
  if (!canGoBack()) return;
  const st = game.state;
  clearTimers();
  if (st.phase === 'roundIntro') return skipRoundEnd(st.r - 1) ? showAgain(st.r - 1, lastQ(st.r - 1)) : showRoundEndOf(st.r - 1);
  if (st.phase === 'roundJudge') return showLockedOf(st.r, lastQ(st.r));
  if (st.phase === 'question' || st.phase === 'locked') {
    if (st.q > 0) return showAgain(st.r, st.q - 1);
    return gameUpdate({ state: { phase: 'roundIntro', r: st.r, q: 0, key: '', closed: true }, current: null, reveal: null });
  }
  if (st.phase === 'judge' || st.phase === 'reveal') return gameUpdate({ 'state/phase': 'locked', 'state/closed': true, reveal: null });
  if (st.phase === 'roundEnd') return showRevealOf(st.r, st.q);
  if (st.phase === 'final') {
    const n = list(game.final).length;
    const shown = game.podiumStep ?? n;
    if (shown > 0) return setPodiumStep(prevPodiumStep(shown, n), false);
    const lr = playQuiz.rounds.length - 1;
    return skipRoundEnd(lr) ? showAgain(lr, lastQ(lr)) : showRoundEndOf(lr);
  }
}

// ---------- Pause: the timer stops, the answer buttons disappear, everyone sees "⏸️ Even pauze". ----------
function pauseData() {
  const st = game.state;
  const p = { since: serverTimestamp() };
  if (st.phase === 'question' && st.duration && st.startedAt) p.left = Math.max(0, st.startedAt + st.duration * 1000 - serverNow());
  return p;
}
async function togglePause() {
  if (!game) return;
  if (game.pause) return resumeGame();
  clearTimers();
  await gameUpdate({ pause: pauseData() });
}
async function resumeGame() {
  if (!game?.pause) return;
  const st = game.state;
  const upd = { pause: null };
  if (st.phase === 'question' && st.duration && st.startedAt && game.pause.left != null) upd['state/startedAt'] = serverNow() - (st.duration * 1000 - game.pause.left);
  autoPaused = false;
  await gameUpdate(upd);
}

// Who still has to answer the question on screen (only while the answers are open, not in the tiebreaker).
function answerWait() {
  const st = game.state;
  if (st.phase !== 'question' || st.tb || !st.key || game.pause) return null;
  const ans = (game.answers || {})[st.key] || {};
  const all = Object.entries(players());
  if (!all.length) return null;
  const missing = all.filter(([u]) => ans[u] === undefined).map(([, p]) => p.name).sort((a, b) => a.localeCompare(b));
  return { n: all.length - missing.length, m: all.length, missing };
}
// The main button while answers come in: grey with "(3 of 5)", green with a pulse once everyone has answered.
// Clicking on before everyone has answered asks first (not when the time is up: then the phase is "locked").
function guardAnswers(act) {
  const w = act && answerWait();
  if (!w) return act;
  if (!w.missing.length) return { ...act, cls: 'all-in', label: [h('span', {}, '✅ Iedereen is er!'), ' ', h('span', {}, act.label)] };
  return {
    ...act, cls: 'waiting', label: [h('span', {}, act.label), ' ', h('span', { class: 'wait-count' }, `(${w.n} van ${w.m})`)],
    fn: async () => {
      const now = answerWait();
      if (now && now.missing.length) {
        const names = now.missing.length > 5 ? `${now.missing.slice(0, 5).join(', ')} +${now.missing.length - 5}` : now.missing.join(', ');
        if (!(await askConfirm([h('span', {}, 'Nog niet iedereen heeft geantwoord.'), ' ', h('span', { 'data-notr': '' }, `(${names})`), ' ', h('span', {}, 'Toch doorgaan?')], 'Toch doorgaan'))) return;
      }
      return act.fn();
    },
  };
}
// The main step of the moment, the same for the big button, the phone and the ⚙️ panel.
function primaryAction() { return guardAnswers(baseAction()); }
function baseAction() {
  const st = game.state;
  const s = game.structure || [];
  if (game.pause) return { label: '▶ Verder', fn: resumeGame };
  if (st.phase === 'lobby') return { label: 'Start de quiz', fn: () => goRoundIntro(0), disabled: !playerCount() };
  if (st.phase === 'roundIntro') return { label: `Start ronde ${st.r + 1}`, fn: () => goQuestion(st.r, 0) };
  if (secretQ() && (st.phase === 'question' || st.phase === 'locked')) return { label: secretNextLabel(), fn: secretNext };
  if (st.phase === 'roundJudge') return { label: 'Klaar met nakijken →', fn: nextRound };
  if (st.phase === 'reveal' && st.tb) return { label: '🏆 Naar de uitslag', fn: () => goFinal() };
  if (st.phase === 'question' || st.phase === 'locked') return cur().type === 'open' ? { label: '🧐 Antwoorden nakijken', fn: goJudge } : { label: 'Toon het antwoord', fn: revealAnswer };
  if (st.phase === 'judge') return { label: 'Toon het antwoord', fn: revealAnswer };
  if (st.phase === 'reveal') return { label: st.q + 1 < (s[st.r]?.count || 0) ? 'Volgende vraag →' : skipRoundEnd() ? afterRoundLabel(st.r) : 'Einde van de ronde', fn: () => { autoPaused = false; return next(); } };
  if (st.phase === 'roundEnd') {
    const last = st.r + 1 >= s.length;
    return { label: last ? '🏆 Naar de uitslag' : `Start ronde ${st.r + 2}`, fn: nextRound };
  }
  if (st.phase === 'final') {
    const rows = list(game.final);
    const shown = game.podiumStep ?? rows.length;
    const view = podiumView();
    if (view.film) return { label: '⏩ Naar het podium', fn: () => setPodiumStep(shown, false) };
    if (shown >= rows.length) return null;
    // The button waits while the drums roll, so a double click never skips a place.
    return { label: podiumLabel(shown, rows), disabled: view.rolling, fn: () => setPodiumStep(nextPodiumStep(shown, rows.length)) };
  }
  return null;
}

// Open questions: before the answer is shown, the quizmaster judges the typed answers.
// Equal answers (ignoring capitals, spaces, accents) are grouped; the right answer and the "also right" ones are pre-approved.
async function goJudge() {
  const { r: ri, q: qi } = game.state;
  const q = cur();
  const key = answerKey(ri, qi);
  const ok = new Set(openAccepted(q));
  const prev = (game.judge || {})[key] || {};
  const judge = {};
  Object.values((game.answers || {})[key] || {}).forEach(v => {
    const n = normAnswer(v);
    if (n) judge[n] = prev[n] ?? ok.has(n);
  });
  ok.forEach(n => { if (judge[n] === undefined) judge[n] = true; });
  await gameUpdate({ [`judge/${key}`]: judge, 'state/phase': 'judge', [`done/${key}`]: true });
}

function setJudge(key, n, val) {
  update(r(`games/${gameCode}/judge/${key}`), { [n]: val }).catch(e => toast(e.message, 'err'));
}

// Groups of typed answers: [{ n, label, uids }] sorted by most given.
function answerGroups(answers) {
  const groups = new Map();
  Object.entries(answers || {}).forEach(([u, v]) => {
    const n = normAnswer(v);
    const key = n || '∅';
    if (!groups.has(key)) groups.set(key, { n, label: '', forms: {}, uids: [] });
    const g = groups.get(key);
    g.uids.push(u);
    const f = String(v).trim() || '…';
    g.forms[f] = (g.forms[f] || 0) + 1;
  });
  // Show the spelling most players used (on a tie: the neatest one, with a capital and without "!").
  const messy = f => (/^\p{Lu}/u.test(f) ? 0 : 1) + (f.slice(1).match(/\p{Lu}/gu) || []).length + (f.match(/[^\p{L}\p{N} ]/gu) || []).length;
  groups.forEach(g => { g.label = Object.entries(g.forms).sort((a, b) => b[1] - a[1] || messy(a[0]) - messy(b[0]) || a[0].localeCompare(b[0]))[0][0]; });
  return [...groups.values()].sort((a, b) => b.uids.length - a.uids.length || a.label.localeCompare(b.label));
}

// Small spelling difference (Parys vs Parijs)? Then the answer is marked as "looks like it"; you still decide.
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const looksLike = (n, accepted) => accepted.some(a => {
  const x = n.replace(/ /g, '').replace(/ij/g, 'y'), y = a.replace(/ /g, '').replace(/ij/g, 'y');
  return x === y || editDistance(x, y) <= (y.length >= 7 ? 2 : y.length >= 4 ? 1 : 0);
});

function judgeList(q, answers, editable, key = game.state.key) {
  const judged = (game.judge || {})[key] || {};
  const accepted = openAccepted(q);
  const rank = g => (g.n && judged[g.n] ? 0 : g.n && looksLike(g.n, accepted) ? 1 : 2);
  const groups = answerGroups(answers).sort((a, b) => rank(a) - rank(b));
  if (!groups.length) return h('p', { class: 'muted' }, 'Niemand heeft een antwoord ingevuld.');
  return h('ul', { class: 'judge-list', 'data-notr': '' }, groups.map(g => {
    const good = !!(g.n && judged[g.n]);
    const near = !good && rank(g) === 1;
    return h('li', { class: good ? 'good' : near ? 'bad near' : 'bad' },
      h('span', { class: 'judge-ans' }, g.label, g.uids.length > 1 ? h('span', { class: 'judge-count' }, ` ×${g.uids.length}`) : null,
        near ? h('span', { class: 'near-tag host-only' }, tr('≈ lijkt op het goede antwoord')) : null),
      h('span', { class: 'judge-names muted small host-only' }, g.uids.map(u => players()[u]?.name || '?').join(', ')),
      editable && g.n ? h('span', { class: 'judge-btns' },
        h('button', { class: 'judge-btn ok' + (good ? ' on' : ''), title: tr('Goed'), onclick: () => setJudge(key, g.n, true) }, '✓'),
        h('button', { class: 'judge-btn no' + (good ? '' : ' on'), title: tr('Fout'), onclick: () => setJudge(key, g.n, false) }, '✗'))
        : h('span', { class: 'judge-mark' }, good ? '✅' : '❌'));
  }));
}

async function next() {
  if (game.state.tb) return goFinal();
  const { r: ri, q: qi } = game.state;
  if (qi + 1 < playQuiz.rounds[ri].questions.length) return goQuestion(ri, qi + 1);
  if (skipRoundEnd()) return nextRound();
  const upd = { state: { phase: 'roundEnd', r: ri, q: qi, key: '' }, current: null, reveal: null };
  if (game.settings.scoreWhen !== 'end') Object.assign(upd, publishScores(ri, qi, `Na ronde ${ri + 1}`));
  await gameUpdate(upd);
}

async function nextRound() {
  const ri = game.state.r;
  if (ri + 1 < playQuiz.rounds.length) return goRoundIntro(ri + 1);
  const lastR = playQuiz.rounds.length - 1;
  const rows = ranking(currentTotals(lastR, lastQ(lastR)), players());
  // Players tied on the podium and a tiebreaker in the quiz? Then first the tiebreaker.
  if (playQuiz.tiebreaker?.text && tieGroups(rows).length) return startTiebreak(rows);
  return goFinal();
}

async function goFinal() {
  const lastR = playQuiz.rounds.length - 1;
  const scores = currentTotals(lastR, lastQ(lastR));
  let rows = ranking(scores, players());
  if (game.tiebreak && playQuiz.tiebreaker) rows = applyTiebreak(rows, Number(playQuiz.tiebreaker.answer), (game.answers || {}).tb);
  await gameUpdate({
    state: { phase: 'final', r: lastR, q: 0, key: '' }, current: null, reveal: null,
    scores, scoresLabel: 'Eindstand', final: rows,
    review: buildReview(playQuiz, game.answers, game.judge || {}), podiumStep: 0, podiumAt: null,
  });
  if (game.logId) update(r(`gamelog/${game.logId}`), { finished: Date.now(), players: playerCount() }).catch(() => {});
}

// ---------- ⚖️ Tiebreaker: only the players who share a podium place answer; closest wins. ----------
async function startTiebreak(rows) {
  const lastR = playQuiz.rounds.length - 1;
  const uids = tieGroups(rows).flat();
  const duration = game.settings.timer?.mode && game.settings.timer.mode !== 'off' ? Number(game.settings.timer.seconds) || 30 : 0;
  const tb = tbQuestion();
  await gameUpdate({
    state: { phase: 'question', r: lastR, q: lastQ(lastR), key: 'tb', tb: true, duration, startedAt: duration ? serverTimestamp() : null },
    current: { type: 'estimate', text: tb.text, unit: tb.unit, points: 0, difficulty: tb.difficulty, tr: {} },
    reveal: null, tiebreak: Object.fromEntries(uids.map(u => [u, true])), 'answers/tb': null,
  });
}
async function revealTiebreak() {
  const tb = tbQuestion();
  await gameUpdate({ 'state/phase': 'reveal', reveal: { tb: true, answerText: `${formatNumber(tb.answer, playQuiz.baseLang)}${tb.unit ? ' ' + tb.unit : ''}` } });
}
// Who shares a place, as "Ann & Bob · Cor & Dirk".
function tieNames() {
  const rows = ranking(currentTotals(playQuiz.rounds.length - 1, lastQ(playQuiz.rounds.length - 1)), players());
  return tieGroups(rows).filter(g => g.some(u => game.tiebreak?.[u])).map(g => g.map(u => players()[u]?.name || '?').join(' & ')).join(' · ');
}

// ---------- 🔒 Answers secret until the end ----------
const roundOpenKeys = ri => playQuiz.rounds[ri].questions.map((q, qi) => (q.type === 'open' ? answerKey(ri, qi) : null)).filter(Boolean);
function secretNextLabel() {
  const { r: ri, q: qi } = game.state;
  if (qi + 1 < playQuiz.rounds[ri].questions.length) return 'Volgende vraag →';
  return roundOpenKeys(ri).length ? '🧐 Antwoorden nakijken' : afterRoundLabel(ri);
}
// The judgement suggested for an open question: the right answer and the "also right" ones are approved.
function judgeDefaults(q, key) {
  const ok = new Set(openAccepted(q));
  const prev = (game.judge || {})[key] || {};
  const judge = {};
  Object.values((game.answers || {})[key] || {}).forEach(v => { const n = normAnswer(v); if (n) judge[n] = prev[n] ?? ok.has(n); });
  ok.forEach(n => { if (judge[n] === undefined) judge[n] = true; });
  return judge;
}
async function secretNext() {
  const { r: ri, q: qi, key } = game.state;
  clearTimers();
  if (key && !game.done?.[key]) await gameUpdate({ [`done/${key}`]: true, 'state/phase': 'locked' });
  if (qi + 1 < playQuiz.rounds[ri].questions.length) return goQuestion(ri, qi + 1);
  const keys = roundOpenKeys(ri);
  if (!keys.length) return nextRound();
  // Open questions of this round: the quizmaster judges them now, secretly.
  const upd = { state: { phase: 'roundJudge', r: ri, q: qi, key: '' }, current: null, reveal: null };
  playQuiz.rounds[ri].questions.forEach((q, i) => { if (q.type === 'open') upd[`judge/${answerKey(ri, i)}`] = judgeDefaults(q, answerKey(ri, i)); });
  await gameUpdate(upd);
}
// All open questions of the round with their answers, to approve or reject (only for the quizmaster).
function roundJudgeList() {
  const ri = game.state.r;
  return h('div', { class: 'round-judge' }, playQuiz.rounds[ri].questions.map((q, qi) => {
    if (q.type !== 'open') return null;
    const key = answerKey(ri, qi);
    return h('div', { class: 'rj-q' },
      h('h3', { 'data-notr': '' }, `${tr('Vraag')} ${qi + 1}: ${q.text}`),
      h('p', { class: 'muted' }, `Goede antwoord: ${answerLabel(q, q.answer, playQuiz.baseLang)}${q.alternatives ? ` (ook goed: ${q.alternatives})` : ''}`),
      judgeList(q, (game.answers || {})[key] || {}, true, key));
  }));
}
// While answers are secret, the quizmaster can peek: the right answer and who answered what.
function secretPeek(q, answers) {
  return h('details', { class: 'card host-only secret-peek' },
    h('summary', {}, h('strong', {}, '🔒 Antwoord bekijken'), h('span', { class: 'muted' }, ' (alleen voor jou)')),
    h('p', {}, 'Goede antwoord: ', h('strong', { 'data-notr': '' }, answerLabel(q, q.answer, playQuiz.baseLang))),
    answerBars(q, answers),
    h('ul', { class: 'peek-answers', 'data-notr': '' }, Object.entries(answers).map(([u, v]) => h('li', {}, h('strong', {}, players()[u]?.name || '?'), ': ', answerLabel(q, v, playQuiz.baseLang)))));
}

function hostStandings() {
  const { r: ri, q: qi, phase } = game.state;
  const lastQ = phase === 'question' ? qi - 1 : qi;
  return ranking(currentTotals(ri, lastQ), players());
}

let tvMode = false;
let whoOpen = false;
function toggleTv() {
  tvMode = !tvMode;
  if (tvMode) sessionStorage.setItem('tvOn', gameCode); else sessionStorage.removeItem('tvOn');
  document.body.classList.toggle('tv', tvMode);
  try {
    if (tvMode && !document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch?.(() => {});
    if (!tvMode && document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
  } catch { /* fullscreen not allowed */ }
  redrawConn();
  if (game) renderGame();
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && tvMode) { tvMode = false; sessionStorage.removeItem('tvOn'); redrawConn(); document.body.classList.remove('tv'); if (game) renderGame(); }
});
// Space bar or Enter = the main button of the current game step.
document.addEventListener('keydown', e => {
  if (currentView !== 'game' || !game || fitOpen || modalEl) return;
  if (e.key !== ' ' && e.key !== 'Enter') return;
  if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) return;
  const btn = document.querySelector('[data-primary]:not([disabled])');
  if (btn) { e.preventDefault(); btn.click(); }
});

// Sound effects follow what happens in the game. The first render after (re)loading stays silent.
let lastSoundSig = null;
let lastPlayers = 0;
let lastJokers = 0;
let lastTick = null;
let lastStep = null;
let lastAt = null;
let soundInit = false;
function gameSounds() {
  const st = game.state;
  // On the big screen the phone decides about the sound (⚙️ → Geluid).
  if (!soundInit || screenMode) { setSound(game.settings.sounds !== false); soundInit = true; }
  const sig = st.phase + '|' + st.key;
  const step = game.podiumStep ?? null;
  const n = playerCount();
  // The recordings for the podium: fetched during the last round, so they are ready in time.
  if (st.phase !== 'lobby' && (st.r ?? 0) >= (game.structure || []).length - 1) loadSounds();
  if (lastSoundSig === null) { lastSoundSig = sig; lastPlayers = n; lastStep = step; lastAt = game.podiumAt ?? null; return; }
  if (sig !== lastSoundSig) {
    if (st.phase === 'question') play('question');
    else if (st.phase === 'locked') play('timeUp');
    else if (st.phase === 'reveal') play('reveal');
    else if (st.phase === 'roundEnd') play('roundEnd');
    else if (st.phase === 'roundIntro') play('roundStart', false, gameDecor(game)[0]?.key);
    else if (st.phase === 'final') playFile('klim', { from: 7.4 }) || play('drum');
  } else if (st.phase === 'final' && (step !== lastStep || (game.podiumAt ?? null) !== lastAt)) {
    if (step > (lastStep ?? 0)) podiumSound(step); else stopFiles();
  }
  if (st.phase === 'lobby' && n > lastPlayers) play('join');
  const nj = Object.keys(game.jokers || {}).length;
  if (st.phase === 'roundIntro' && nj > lastJokers) play('join');
  lastJokers = nj;
  lastSoundSig = sig; lastPlayers = n; lastStep = step; lastAt = game.podiumAt ?? null;
}
// Ticking clock in the last 5 seconds of a timed question.
setInterval(() => {
  const st = game?.state;
  if (currentView !== 'game' || !st || st.phase !== 'question' || !st.duration || !st.startedAt || game.pause || isRemote()) return;
  const left = Math.ceil((st.startedAt + st.duration * 1000 - serverNow()) / 1000);
  const k = st.key + ':' + left;
  if (left > 0 && left <= 5 && k !== lastTick) { lastTick = k; play('tick', false, left); }
}, 200);

function jokerLine(ri) {
  if (!game.settings.joker) return null;
  const names = Object.entries(game.jokers || {}).filter(([u, r]) => r === ri && players()[u]).map(([u]) => players()[u].name);
  return names.length ? h('p', { class: 'joker-line', 'data-notr': '' }, `🃏 ${names.join(', ')}`) : null;
}

// Bar chart of the chosen answers. Only for the quizmaster: hidden in TV mode, so it doesn't spoil anything.
function answerBars(q, answers) {
  if (q.type === 'estimate' || q.type === 'open') return null;
  const opts = q.type === 'mc' ? list(q.options).map((o, i) => [i, `${'ABCDEF'[i]}. ${o}`]) : [[true, tr('Waar')], [false, tr('Niet waar')]];
  const counts = opts.map(([v]) => Object.values(answers).filter(a => a === v).length);
  const max = Math.max(1, ...counts);
  return h('div', { class: 'bars host-only', 'data-notr': '' },
    h('div', { class: 'muted small' }, tr('📊 Gekozen antwoorden (alleen voor jou)')),
    opts.map(([v, label], i) => h('div', { class: 'bar-row' + (v === q.answer ? ' correct' : '') },
      h('span', { class: 'bar-label' }, label),
      h('span', { class: 'bar-track' }, h('span', { class: 'bar-fill', style: `width:${Math.round(counts[i] / max * 100)}%` })),
      h('span', { class: 'bar-count' }, String(counts[i])))));
}

function playerChip(u, p) {
  return h('span', { class: 'chip manage' + (u.startsWith('bot_') ? ' bot' : '') }, p.name,
    h('button', { class: 'chip-btn host-only', title: tr('Naam veranderen'), onclick: () => renamePlayer(u, p.name) }, '✏️'),
    h('button', { class: 'chip-btn host-only', title: tr('Opnieuw koppelen'), onclick: () => reconnectPlayer(u, p.name) }, '🔁'),
    h('button', { class: 'chip-btn host-only', title: tr('Verwijderen'), onclick: () => removePlayer(u, p.name) }, '✕'));
}

// ---------- Small dialogs with big buttons (instead of the browser's confirm and prompt) ----------
let modalEl = null;
function closeModal() { if (modalEl) { modalEl.remove(); modalEl = null; } }
function openModal(...content) {
  closeModal();
  modalEl = h('div', { class: 'modal sheet', onclick: e => { if (e.target === modalEl) closeModal(); } }, h('div', { class: 'card modal-body' }, content));
  document.body.append(modalEl);
  return modalEl;
}
function askConfirm(text, okLabel, danger = false) {
  return new Promise(resolve => {
    const done = v => { closeModal(); resolve(v); };
    openModal(h('p', { class: 'ask-text' + (danger ? ' danger' : '') }, text),
      h('div', { class: 'ask-btns' },
        h('button', { class: 'ghost big-btn', onclick: () => done(false) }, 'Annuleren'),
        h('button', { class: 'big-btn' + (danger ? ' danger' : ''), onclick: () => done(true) }, okLabel)));
  });
}
function askName(name) {
  return new Promise(resolve => {
    const inp = h('input', { maxlength: 24, value: name });
    const done = v => { closeModal(); resolve(v); };
    openModal(h('h3', {}, '✏️ ', h('span', {}, 'Naam veranderen')), h('label', {}, tr('Nieuwe naam voor') + ` ${name}:`), inp,
      h('div', { class: 'ask-btns' },
        h('button', { class: 'ghost big-btn', onclick: () => done(null) }, 'Annuleren'),
        h('button', { class: 'big-btn', onclick: () => done(inp.value) }, 'Opslaan')));
    inp.focus(); inp.select();
  });
}

async function renamePlayer(u, name) {
  const n = String(await askName(name) || '').trim().slice(0, 24);
  if (!n || n === name) return;
  await update(r(`games/${gameCode}/players/${u}`), { name: n });
}

async function removePlayer(u, name) {
  if (!(await askConfirm(`${name} verwijderen? Deze speler kan dan niet meer meedoen met deze telefoon.`, 'Ja, verwijderen', true))) return;
  await update(r(`games/${gameCode}`), { [`players/${u}`]: null, [`jokers/${u}`]: null, [`kicked/${u}`]: true });
}

// ---------- A player continues on another phone ----------
// The quizmaster taps 🔁: the game pauses and for 2 minutes a "door" opens for that one name.
// The player scans the QR code, or fills in the game code and the same name (capitals, spaces and accents don't matter).
// The first one who comes in gets the name, score and joker back; then the door closes immediately.
const RECLAIM_MS = 2 * 60 * 1000;
async function reconnectPlayer(u, name) {
  if (!(await askConfirm(`${name} opnieuw koppelen? Het spel pauzeert even.`, '🔁 Opnieuw koppelen'))) return;
  const upd = { reclaim: { uid: u, name, until: serverNow() + RECLAIM_MS } };
  if (!game.pause) { clearTimers(); upd.pause = pauseData(); }
  await gameUpdate(upd);
  showReclaim(u, name);
}
function showReclaim(u, name) {
  const url = new URL(`./?code=${gameCode}&terug=${encodeURIComponent(u)}`, location.href).href;
  const site = new URL('./', location.href).href.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const status = h('p', { class: 'reclaim-status' }, h('span', { 'data-deadline': String(serverNow() + RECLAIM_MS) }, 'Nog ', h('span', { class: 'num' }, ''), ` sec open voor ${name}`));
  openModal(h('h3', {}, '🔁 ', h('span', {}, 'Opnieuw koppelen')),
    h('p', {}, `Laat ${name} deze QR-code scannen met de nieuwe telefoon.`),
    qrImage(url),
    h('p', { class: 'muted' }, 'Kan scannen niet? Ga naar', ' ', h('strong', { 'data-notr': '' }, site), ' · ', 'spelcode', ' ', h('strong', { 'data-notr': '' }, gameCode), ' · ', `vul de naam "${name}" in.`),
    status,
    h('button', { class: 'big-btn', onclick: closeModal }, 'Sluiten'));
  modalEl.dataset.reclaim = u;
}
let reclaimBusy = false;
async function processReclaim() {
  const rc = game.reclaim;
  if (!rc?.claimedBy || reclaimBusy) return;
  reclaimBusy = true;
  const old = rc.uid, nu = rc.claimedBy;
  const name = players()[old]?.name || rc.name;
  const upd = { reclaim: null, [`players/${nu}`]: { name }, [`kicked/${old}`]: true };
  if (old !== nu) upd[`players/${old}`] = null;
  Object.entries(game.answers || {}).forEach(([k, a]) => { if (a && a[old] !== undefined && old !== nu) { upd[`answers/${k}/${nu}`] = a[old]; upd[`answers/${k}/${old}`] = null; } });
  if ((game.jokers || {})[old] !== undefined && old !== nu) { upd[`jokers/${nu}`] = game.jokers[old]; upd[`jokers/${old}`] = null; }
  if (game.scores && game.scores[old] !== undefined && old !== nu) { upd[`scores/${nu}`] = game.scores[old]; upd[`scores/${old}`] = null; }
  ['pts', 'right'].forEach(f => { if (game.reveal?.[f]?.[old] !== undefined && old !== nu) { upd[`reveal/${f}/${nu}`] = game.reveal[f][old]; upd[`reveal/${f}/${old}`] = null; } });
  try {
    await update(r(`games/${gameCode}`), upd);
    if (modalEl?.dataset.reclaim === old) {
      openModal(h('h3', {}, '✅ ', h('span', { 'data-notr': '' }, name), ' ', h('span', {}, 'is opnieuw gekoppeld')),
        h('p', { class: 'muted' }, 'Klopt dat niet? Tik dan nog een keer op 🔁 bij deze naam.'),
        h('button', { class: 'big-btn', onclick: () => { closeModal(); resumeGame(); } }, '▶ Verder met de quiz'),
        h('button', { class: 'ghost big-btn', onclick: closeModal }, 'Sluiten'));
    } else toast(`🔁 ${name} ${tr('is opnieuw gekoppeld')}`);
  } catch (e) { toast(e.message, 'err'); } finally { reclaimBusy = false; }
}

// ---------- ⚙️ menu on the phone ----------
function managePlayers() {
  // During a question or its answer the quiz pauses, so no timer runs while you fix something.
  // Not in the waiting room, on the round screens or on the podium: nothing is running there.
  if (game && !game.pause && ['question', 'locked', 'judge', 'reveal'].includes(game.state.phase)) togglePause();
  const rows = Object.entries(players()).sort((a, b) => a[1].name.localeCompare(b[1].name));
  openModal(h('div', { class: 'row between' }, h('h3', {}, '👥 ', h('span', {}, 'Spelers beheren')), h('button', { class: 'ghost small', onclick: closeModal }, '✕')),
    rows.length ? h('ul', { class: 'manage-list' }, rows.map(([u, p]) => h('li', {},
      h('div', { class: 'manage-name', 'data-notr': '' }, p.name, (game.jokers || {})[u] !== undefined ? ' 🃏' : ''),
      h('div', { class: 'manage-btns' },
        h('button', { class: 'ghost', onclick: () => renamePlayer(u, p.name) }, '✏️ Hernoemen'),
        h('button', { class: 'ghost', onclick: () => reconnectPlayer(u, p.name) }, '🔁 Koppelen'),
        h('button', { class: 'ghost danger-text', onclick: () => removePlayer(u, p.name) }, '✕ Verwijderen')))))
      : h('p', { class: 'muted' }, 'Nog geen spelers.'));
}
// The quizmaster plays on a phone without a big screen: a short top bar (logo, Quiz afsluiten, ⚙️), the rest under ⚙️.
const narrowMq = matchMedia('(max-width: 640px)');
const narrowHost = () => narrowMq.matches;
narrowMq.addEventListener?.('change', () => { if (currentView === 'game' && game) renderGame(); });
function phoneHeader(endBtn) {
  return h('header', { class: 'top phone-top' },
    h('h1', { class: 'brand' }, h('img', { class: 'brand-logo', src: 'icons/logo-128.png', width: 30, height: 30, alt: '' }), h('span', { 'data-notr': '' }, 'Mr Pubquiz'),
      game?.test ? h('span', { class: 'test-badge' }, '🧪 Proef') : null),
    h('div', { class: 'top-actions' }, endBtn, h('button', { class: 'ghost gear-btn', title: tr('Instellingen'), onclick: hostGearMenu }, '⚙️')));
}
function hostGearMenu() {
  const aa = aaButton(h, portalLang);
  aa.addEventListener('click', closeModal, { capture: true });
  openModal(h('div', { class: 'row between' }, h('h3', {}, '⚙️ ', h('span', {}, 'Instellingen')), h('button', { class: 'ghost small', onclick: closeModal }, '✕')),
    h('div', { class: 'gear-list' },
      h('button', { class: 'ghost', onclick: () => { closeModal(); setSound(!soundOn()); renderGame(); } },
        soundOn() ? '🔊 Geluid is aan (tik om uit te zetten)' : '🔇 Geluid is uit (tik om aan te zetten)'),
      h('button', { class: 'ghost', onclick: () => { if (DEVICE === 'phone') connectHelp(); else { closeModal(); toggleTv(); } } }, DEVICE === 'phone' ? '📺 Groot scherm koppelen' : '📺 Groot scherm aan'),
      h('div', { class: 'gear-row' }, h('span', {}, '🌐 Taal'), langSwitch(h, reloadPage)),
      h('div', { class: 'gear-row' }, h('span', {}, '🔠 Tekstgrootte en contrast'), aa),
      user ? h('button', { class: 'ghost', onclick: () => { closeModal(); signOut(auth); } }, '🚪 Uitloggen') : null));
}
function gearMenu() {
  openModal(h('div', { class: 'row between' }, h('h3', {}, '⚙️ ', h('span', {}, 'Instellingen')), h('button', { class: 'ghost small', onclick: closeModal }, '✕')),
    h('div', { class: 'gear-list' },
      h('button', { class: 'ghost', onclick: managePlayers }, '👥 Spelers beheren'),
      game.screen ? h('button', { class: 'ghost', onclick: remoteFit }, '📐 Beeld passend maken (tv)') : null,
      h('button', { class: 'ghost', onclick: async () => { closeModal(); await update(r(`games/${gameCode}/settings`), { sounds: game.settings.sounds === false }); } },
        game.settings.sounds === false ? '🔇 Geluid is uit (tik om aan te zetten)' : '🔊 Geluid is aan (tik om uit te zetten)'),
      h('button', { class: 'ghost', onclick: connectHelp }, '📺 Groot scherm (opnieuw) koppelen'),
      h('button', { class: 'ghost danger-text', onclick: endQuiz }, '⏹️ Quiz stoppen')));
}
async function endQuiz() {
  if (!(await askConfirm(tr('Quiz afsluiten? Spelers worden eruit gegooid.'), 'Ja, afsluiten', true))) return;
  try { await saveVotes(); } catch { /* the stars are a nice extra */ }
  await remove(r(`games/${gameCode}`));
  await remove(r(`hosts/${user.uid}/games/${gameCode}`));
  stopGame();
}

// ---------- The phone as remote control ----------
let standOpen = false;
function renderRemote() {
  const st = game.state;
  const s = game.structure || [];
  const act = primaryAction();
  const answersNow = (st.phase === 'question' || st.phase === 'locked') ? ((game.answers || {})[st.key] || {}) : null;
  const inQuestion = ['question', 'locked', 'judge', 'reveal'].includes(st.phase);
  const q = inQuestion ? cur() : null;
  let line;
  if (game.pause) line = '⏸️ Gepauzeerd';
  else if (st.tb) line = '⚖️ Tiebreaker';
  else if (st.phase === 'roundJudge') line = `🧐 Nakijken, ronde ${st.r + 1}`;
  else if (st.phase === 'lobby') line = `Wachtkamer · ${playerCount()} speler(s)`;
  else if (st.phase === 'roundIntro') line = `Rondescherm ${st.r + 1} van ${s.length}`;
  else if (inQuestion) line = `Ronde ${st.r + 1} · Vraag ${st.q + 1} van ${s[st.r]?.count}`;
  else if (st.phase === 'roundEnd') line = `Einde van ronde ${st.r + 1}`;
  else line = podiumView().film ? '🎬 Het filmpje speelt nu op de schermen' : '🏁 Eindstand';
  const shown = game.podiumStep ?? list(game.final).length;
  const status = h('div', { class: 'remote-status' },
    h('span', {}, line),
    answersNow ? h('span', {}, ' · ', `${Object.keys(answersNow).length} van ${playerCount()} hebben geantwoord`) : null,
    answersNow && st.phase === 'question' && st.duration && st.startedAt && !game.pause ? [' · ', h('span', { class: 'remote-clock', 'data-deadline': String(st.startedAt + st.duration * 1000) }, h('span', { class: 'num' }, ''), ' sec')] : null,
    st.phase === 'locked' && !st.closed ? ' · ⏰' : null);
  const screenNote = game.screen || isHelper() ? h('p', { class: 'screen-ok' }, '📺 Groot scherm gekoppeld')
    : h('div', { class: 'warn-inline connect-box' }, h('strong', {}, '📺 Nog geen groot scherm. Zo koppel je het:'), connectSteps());
  const qBox = q ? h('div', { class: 'remote-q' },
    h('div', { class: 'remote-qtext', 'data-notr': '' }, q.text),
    st.phase === 'reveal' || secretQ() ? h('div', { class: 'remote-answer' }, h('span', {}, secretQ() ? '🔒 Antwoord (alleen voor jou):' : 'Antwoord:'), ' ', h('strong', { 'data-notr': '' }, answerLabel(q, q.answer, playQuiz.baseLang))) : null,
    st.phase === 'judge' ? [h('p', { class: 'muted' }, `Goede antwoord: ${answerLabel(q, q.answer, playQuiz.baseLang)}${q.alternatives ? ` (ook goed: ${q.alternatives})` : ''}`), judgeList(q, (game.answers || {})[st.key] || {}, true)] : null) : null;
  const lobbyBox = st.phase === 'lobby' ? h('div', { class: 'remote-code' }, h('span', {}, 'Spelcode'), ' ', h('strong', { 'data-notr': '' }, gameCode),
    h('div', { class: 'muted small' }, 'Spelers scannen de QR-code op het grote scherm.'), h('div', {}, lobbyMusicBtn())) : null;
  const finalBox = st.phase === 'final' ? [h('p', { class: 'muted' }, shown >= list(game.final).length ? 'Het podium is helemaal onthuld. 🎉' : `Podium: ${shown} van ${list(game.final).length} getoond`),
    shown >= list(game.final).length ? h('div', { class: 'end-tools' }, endTools()) : null] : null;
  const controls = h('div', { class: 'remote-controls' },
    h('div', { class: 'remote-small' },
      h('button', { class: 'ghost', disabled: canGoBack() ? null : true, onclick: goBack }, '◀ Terug'),
      game.pause || !['lobby', 'final'].includes(st.phase) ? h('button', { class: 'ghost', onclick: togglePause }, game.pause ? '▶ Verder' : '⏸️ Pauze') : null),
    act ? h('button', { class: 'big remote-next' + (act.cls ? ' ' + act.cls : ''), 'data-primary': '', disabled: act.disabled ? true : null, onclick: act.fn }, act.label)
      : h('button', { class: 'big remote-next danger', onclick: endQuiz }, '⏹️ Quiz afsluiten'),
    st.phase === 'final' && shown < list(game.final).length ? h('button', { class: 'ghost small', onclick: () => setPodiumStep(list(game.final).length, false) }, '⏩ Alles tonen') : null);
  const stand = st.phase !== 'lobby' ? h('details', { class: 'card remote-stand', open: standOpen ? true : null, ontoggle: e => { standOpen = e.target.open; } },
    h('summary', {}, h('strong', {}, '📊 Stand'), h('span', { class: 'muted' }, ' (alleen voor jou)')),
    standOpen ? scoreboard(st.phase === 'final' ? list(game.final) : hostStandings(), null, PT()) : null) : null;
  const bubbles = h('div', { class: 'card remote-players' },
    h('div', { class: 'muted small' }, answersNow ? '👥 Wie heeft geantwoord? (groen ✓ = geantwoord)' : '👥 Spelers'),
    h('div', { class: 'bubbles', 'data-notr': '' }, Object.entries(players()).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([u, p]) => {
      const yes = answersNow && answersNow[u] !== undefined;
      return h('span', { class: 'bubble' + (yes ? ' yes' : answersNow ? ' no' : '') }, yes ? '✓ ' : '', p.name, (game.jokers || {})[u] === st.r && inQuestion ? ' 🃏' : '');
    })));
  mount(app,
    h('header', { class: 'top remote-top' },
      h('h1', { class: 'brand' }, h('img', { class: 'brand-logo', src: 'icons/logo-128.png', width: 26, height: 26, alt: '' }), h('span', { 'data-notr': '' }, game.title),
        game.test ? h('span', { class: 'test-badge' }, '🧪 Proef') : null),
      h('div', { class: 'top-actions' }, aaButton(h, portalLang), h('button', { class: 'ghost gear-btn', title: tr('Instellingen'), onclick: gearMenu }, '⚙️'))),
    h('div', { class: 'card remote-main' }, status, screenNote, lobbyBox, qBox, finalBox,
      st.phase === 'roundJudge' ? roundJudgeList() : null,
      game.pause ? pauseControls() : null, controls),
    stand, bubbles);
}

// ---------- ⚙️ panel on the big screen (and in tv mode) ----------
let panelPinned = localStorage.getItem('panelPin') === '1';
let panelShown = false;
let panelHideTimer = null;
function showPanel() {
  panelShown = true;
  document.querySelector('.screen-panel')?.classList.add('open');
  clearTimeout(panelHideTimer);
  panelHideTimer = setTimeout(() => {
    if (panelPinned) return;
    panelShown = false;
    document.querySelector('.screen-panel')?.classList.remove('open');
  }, 3000);
}
document.addEventListener('mousemove', () => { if (currentView === 'game' && isTvLike() && !modalEl) showPanel(); });
async function pairPhone() {
  const id = await newPair(gameCode);
  openModal(onlyHost(), h('h3', {}, '📱 ', h('span', {}, 'Koppel je telefoon')),
    h('p', {}, 'Scan deze QR-code met de telefoon waarop je als quizmaster bent ingelogd.'),
    qrImage(pairUrl(id)),
    h('p', { class: 'muted small' }, 'Werkt één keer en een paar minuten. Alleen de quizmaster die deze quiz is begonnen, kan hem bedienen.'),
    h('button', { class: 'big-btn', onclick: () => { closeModal(); remove(r(`pair/${id}`)).catch(() => {}); } }, 'Sluiten'));
  const un = onValue(r(`pair/${id}`), snap => {
    const p = snap.val();
    if (p?.host) { un(); closeModal(); remove(r(`pair/${id}`)).catch(() => {}); toast(tr('📱 Telefoon gekoppeld')); }
  });
}
function screenPanel() {
  const act = primaryAction();
  const fs = () => { try { if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {}); else document.documentElement.requestFullscreen?.()?.catch?.(() => {}); } catch { /* not allowed */ } };
  return h('div', { class: 'screen-gear-wrap' },
    h('div', { class: 'screen-panel' + (panelShown || panelPinned ? ' open' : '') },
      h('div', { class: 'panel-row' },
        h('button', { class: 'ghost', disabled: canGoBack() ? null : true, onclick: goBack }, '◀ Terug'),
        game.pause || !['lobby', 'final'].includes(game.state.phase) ? h('button', { class: 'ghost', onclick: togglePause }, game.pause ? '▶ Verder' : '⏸️ Pauze') : null,
        act ? h('button', { class: 'panel-next' + (act.cls ? ' ' + act.cls : ''), disabled: act.disabled ? true : null, onclick: act.fn }, act.label) : null),
      game.pause ? h('div', { class: 'panel-row' }, pauseControls()) : null,
      game.state.phase === 'lobby' && !game.pause ? h('div', { class: 'panel-row' }, lobbyMusicBtn()) : null,
      !screenMode && game.state.phase === 'final' && (game.podiumStep ?? list(game.final).length) >= list(game.final).length ? h('div', { class: 'panel-row' }, endTools(true)) : null,
      !screenMode && (game.state.phase === 'judge' || game.state.phase === 'roundJudge') ? h('div', { class: 'panel-row' },
        h('button', { class: 'ghost small', onclick: openJudgeModal }, '🧐 Nakijken'), h('span', { class: 'muted small vote-count' }, 'Let op: dit is ook op de tv te zien.')) : null,
      h('div', { class: 'panel-row' },
        h('button', { class: 'ghost small', title: tr('Geluid aan/uit'), onclick: () => (screenMode ? update(r(`games/${gameCode}/settings`), { sounds: game.settings.sounds === false }) : (setSound(!soundOn()), renderGame())) }, soundOn() ? '🔊' : '🔇'),
        h('button', { class: 'ghost small', onclick: fs }, '⛶ Volledig scherm'),
        h('button', { class: 'ghost small', onclick: () => openFit() }, '📐 Beeld passend'),
        h('button', { class: 'ghost small', onclick: pairPhone }, '📱 Koppel je telefoon'),
        screenMode ? null : h('button', { class: 'ghost small', onclick: toggleTv }, '✕ Groot scherm uit'),
        h('button', { class: 'ghost small pin' + (panelPinned ? ' on' : ''), title: tr(panelPinned ? 'Losmaken' : 'Vastpinnen'), 'aria-pressed': panelPinned ? 'true' : 'false',
          onclick: () => { panelPinned = !panelPinned; localStorage.setItem('panelPin', panelPinned ? '1' : '0'); renderGame(); if (!panelPinned) showPanel(); } }, '📌'))),
    h('button', { class: 'screen-gear', title: tr('Bediening'), onclick: () => { if (panelShown || panelPinned) { panelShown = false; panelPinned = false; localStorage.setItem('panelPin', '0'); renderGame(); } else showPanel(); } }, '⚙️'));
}

function showFilm() {
  const on = game.state.phase === 'final' && podiumView().film;
  syncFilm(on, on ? {
    rows: list(game.final), startAt: game.podiumAt, now: serverNow, theme: game.theme, t: PT(),
    // The big screen that hangs on a phone has no button: the phone has it.
    skip: screenMode ? null : { label: tr('⏩ Naar het podium'), fn: () => setPodiumStep(game.podiumStep, false) },
  } : null);
}
// First the film (the red lantern and everyone except the top 3), then places 3, 2 and 1.
const nextPodiumStep = (shown, n) => (shown < n - 3 ? n - 3 : shown + 1);
const podiumLabel = (shown, rows) => (shown === 0 ? '🥁 Onthullen' : shown === rows.length - 1 ? '🏆 De winnaar' : shown === rows.length - 2 ? '🥈 Nummer 2' : '🥉 Nummer 3');
const podiumView = () => podiumNow(game, list(game.final), serverNow());

// live = with the film or the drum roll. Without: back, skip and "Alles tonen" show it right away.
async function setPodiumStep(step, live = true) {
  await gameUpdate({ podiumStep: step, podiumAt: live ? Math.round(serverNow()) : null });
}
// While the film or the drums run, this screen redraws by itself at the right moment.
let podiumTimer = null;
let lastShown = null;
function podiumTurn() {
  clearTimeout(podiumTimer);
  if (game.state?.phase !== 'final') { lastShown = null; return; }
  const v = podiumView();
  if (v.done && lastShown !== null && lastShown < v.shown && !isRemote()) confetti();
  lastShown = v.shown;
  if (v.left > 0) podiumTimer = setTimeout(() => { if (currentView === 'game' && game?.state?.phase === 'final') renderGame(); }, v.left * 1000 + 30);
}
// The sound of a step, in time with what the screen shows. Loaded recordings if possible, otherwise the made-up sounds.
function podiumSound(step) {
  stopFiles();
  const rows = list(game.final);
  const n = rows.length;
  const gone = game.podiumAt ? (serverNow() - game.podiumAt) / 1000 : null;
  if (hasFilm(n) && step === n - 3) {
    if (gone === null) return; // the film was skipped
    playFile('applaus', { at: 0.9 - gone }) || play('lantern');
    const climb = climbTime(n);
    playFile('klim', { at: CLIMB_AT - gone, from: Math.max(0, 9.6 - climb) });
    return;
  }
  if (step >= n) playFile('winnaar', gone === null ? { from: ROLL_WINNER } : { at: -gone }) || play('fanfare');
  else if (step > 0 && gone !== null) {
    playFile('plek', { at: -gone }) || play('place');
  }
}

// Test players ("bots") in test mode: they answer by themselves, some better than others,
// so you see every situation (podium, ties, red lantern). They sometimes play their joker too.
const botPlanned = new Set();
function runBots() {
  if (!game.test) return;
  const st = game.state;
  const bots = Object.keys(players()).filter(u => u.startsWith('bot_') && (!st.tb || game.tiebreak?.[u])).sort();
  if (st.phase === 'question') {
    const q = cur();
    const maxWait = st.duration ? Math.max(1, Math.min(st.duration - 1, 8)) : 6;
    bots.forEach((u, i) => {
      const k = gameCode + st.key + u;
      if (botPlanned.has(k) || (game.answers?.[st.key] || {})[u] !== undefined) return;
      botPlanned.add(k);
      const skill = 0.85 - 0.7 * (i / Math.max(1, bots.length - 1));
      if (Math.random() < 0.04) return; // now and then a bot forgets to answer, like in real life
      setTimeout(() => {
        if (game?.state?.phase !== 'question' || game.state.key !== st.key || !players()[u]) return;
        let v;
        if (q.type === 'mc') {
          const n = list(q.options).length;
          v = Math.random() < skill ? q.answer : Math.floor(Math.random() * n);
        } else if (q.type === 'tf') v = Math.random() < skill ? q.answer : !q.answer;
        else if (q.type === 'open') {
          const right = String(q.answer || '');
          const wrong = ['Geen idee', 'Amsterdam', '42', 'Napoleon', 'Geen flauw idee', 'De Beatles'];
          if (Math.random() < skill) {
            const k = Math.random();
            v = k < 0.5 ? right : k < 0.75 ? right.toLowerCase() : right.length > 3 ? right.slice(0, -1) : right + 'e'; // sometimes a typo
          } else v = wrong[Math.floor(Math.random() * wrong.length)];
        } else {
          const target = Number(q.answer) || 0;
          const spread = (1 - skill) * 0.8 + 0.05;
          v = Math.round(target * (1 + (Math.random() * 2 - 1) * spread) * 10) / 10;
          if (Math.random() < skill * 0.15) v = target;
        }
        set(r(`games/${gameCode}/answers/${st.key}/${u}`), v).catch(() => {});
      }, 600 + Math.random() * maxWait * 1000);
    });
  } else if (st.phase === 'roundIntro' && game.settings.joker) {
    const lastRound = st.r === (game.structure || []).length - 1;
    bots.forEach(u => {
      const k = gameCode + 'j' + st.r + u;
      if (botPlanned.has(k) || (game.jokers || {})[u] !== undefined) return;
      botPlanned.add(k);
      if (Math.random() < (lastRound ? 1 : 0.35)) {
        setTimeout(() => {
          if (game?.state?.phase === 'roundIntro' && game.state.r === st.r && players()[u]) update(r(`games/${gameCode}/jokers`), { [u]: st.r }).catch(() => {});
        }, 500 + Math.random() * 2500);
      }
    });
  }
}

// ---------- Pause: optional time and music ----------
const clockTime = ts => new Date(ts + (Date.now() - serverNow())).toLocaleTimeString(portalLang === 'en' ? 'en-GB' : 'nl-NL', { hour: '2-digit', minute: '2-digit' });
async function setPauseTime(min) {
  if (!game?.pause) return;
  await update(r(`games/${gameCode}/pause`), { until: min ? serverNow() + min * 60000 : null, min: min || null });
}
function customPauseTime() {
  const inp = h('input', { type: 'number', min: 1, max: 180, value: 20, class: 'points' });
  openModal(h('h3', {}, '⏱️ ', h('span', {}, 'Eigen pauzetijd')),
    h('label', { class: 'inline' }, inp, ' ', h('span', {}, 'minuten')),
    h('div', { class: 'ask-btns' },
      h('button', { class: 'ghost big-btn', onclick: closeModal }, 'Annuleren'),
      h('button', { class: 'big-btn', onclick: () => { const m = Math.min(180, Math.max(1, Math.round(Number(inp.value) || 0))); closeModal(); setPauseTime(m); } }, 'Start')));
  setTimeout(() => inp.select(), 50);
}
function pauseControls() {
  const p = game.pause || {};
  return h('div', { class: 'pause-ctrl' },
    h('div', { class: 'row center-row wrap' },
      h('span', { class: 'muted' }, '⏱️ Pauzetijd:'),
      [5, 10, 15].map(m => h('button', { class: 'ghost small' + (p.min === m ? ' on' : ''), onclick: () => setPauseTime(m) }, `${m} min`)),
      h('button', { class: 'ghost small' + (p.min && ![5, 10, 15].includes(p.min) ? ' on' : ''), onclick: customPauseTime }, 'Eigen tijd'),
      p.until ? h('button', { class: 'ghost small', onclick: () => setPauseTime(0) }, 'Geen tijd') : null,
      h('button', { class: 'ghost small', onclick: () => update(r(`games/${gameCode}/pause`), { music: p.music === false }) }, p.music === false ? '🔇 Muziek uit' : '🎵 Muziek aan')));
}
// The device that shows the quiz to the players plays the music (not the phone used as remote):
// in the pause, and in the waiting room (on by default, the quizmaster can switch it off).
let pauseEndTimer = null;
let musicChecked = '';
const lobbyMusicOn = () => game?.lobbyMusic !== false;
const musicWanted = () => !!game && !isRemote() && !wantsStage() && currentView === 'game'
  && (game.pause ? game.pause.music !== false : game.state?.phase === 'lobby' && lobbyMusicOn());
function lobbyMusicBtn() {
  return h('button', { class: 'ghost small', onclick: () => gameUpdate({ lobbyMusic: !lobbyMusicOn() }) }, lobbyMusicOn() ? '🎵 Muziek aan' : '🔇 Muziek uit');
}
function musicStartBtn() {
  return musicWanted() && musicBlocked() ? h('button', { class: 'ghost', onclick: () => { stopMusic(); startMusic(); setTimeout(renderGame, 600); } }, '🎵 Klik hier om de muziek te starten') : null;
}
function syncPauseMusic() {
  if (musicWanted()) {
    startMusic();
    const k = game.pause ? String(game.pause.since) : 'lobby';
    if (musicChecked !== k) { musicChecked = k; setTimeout(() => { if (musicWanted() && musicBlocked()) renderGame(); }, 900); }
  } else stopMusic();
  clearTimeout(pauseEndTimer);
  if (game?.pause?.until > serverNow()) pauseEndTimer = setTimeout(() => { if (game?.pause) renderGame(); }, game.pause.until - serverNow() + 400);
}

// ---------- ⚖️ Tiebreaker on the big screen ----------
function tiebreakStage() {
  const st = game.state;
  const tb = tbQuestion();
  const ids = Object.keys(game.tiebreak || {}).filter(u => players()[u]);
  const ans = (game.answers || {}).tb || {};
  const answered = ids.filter(u => ans[u] !== undefined).length;
  const dist = u => (ans[u] === undefined ? Infinity : Math.abs(Number(ans[u]) - tb.answer));
  const act = primaryAction();
  return h('div', { class: 'card center stage tb-card' },
    h('div', { class: 'tb-badge' }, '⚖️ Gelijkspel! Tiebreaker'),
    h('p', { class: 'tb-names', 'data-notr': '' }, tieNames()),
    h('p', { class: 'muted' }, 'Wie het dichtst bij zit, wint.'),
    h('h2', { class: 'qtext', 'data-notr': '' }, tb.text),
    tb.unit ? h('p', { class: 'unit-big', 'data-notr': '' }, `${PT().unitHint} `, h('strong', {}, tb.unit)) : null,
    st.phase === 'question' && st.duration && st.startedAt ? countdown(st.startedAt + st.duration * 1000, 'sec') : null,
    st.phase === 'locked' ? h('p', { class: 'timeup' }, '⏰ De tijd is om! De antwoorden staan op slot.') : null,
    st.phase !== 'reveal' ? h('p', { class: 'answered' }, `${answered} van ${ids.length} hebben geantwoord`) : null,
    st.phase === 'reveal' ? [
      h('div', { class: 'reveal' }, h('div', { class: 'muted' }, 'Het juiste antwoord'), h('div', { class: 'big-answer', 'data-notr': '' }, game.reveal?.answerText || '')),
      h('ol', { class: 'tb-order', 'data-notr': '' }, [...ids].sort((a, b) => dist(a) - dist(b)).map(u => h('li', {},
        h('strong', {}, players()[u].name), ': ',
        ans[u] === undefined ? tr('geen antwoord') : `${formatNumber(ans[u])}${tb.unit ? ' ' + tb.unit : ''} (${tr('verschil')} ${formatNumber(dist(u))})`)))] : null,
    act ? h('button', { class: 'big', 'data-primary': '', onclick: act.fn }, act.label) : null);
}

// ---------- 📐 Fit the picture on every tv ----------
// 1. In tv mode everything shrinks to fit the window. 2. Some tvs cut off the edges (overscan); a website cannot see that,
// so the quizmaster moves the corners of a frame until they are on screen. Remembered per device.
let overscan = Math.min(10, Math.max(0, Number(localStorage.getItem('overscan')) || 0));
let fitOpen = false;
let fitEl = null;
const applyOverscan = () => document.documentElement.style.setProperty('--overscan', String(overscan));
applyOverscan();
function fitStage() {
  const el = app;
  if (!el) return;
  el.style.zoom = '';
  if (!document.body.classList.contains('tv')) return;
  const cs = getComputedStyle(document.body);
  const avail = window.innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 4;
  // Measure the real content: the stage normally stretches to fill the screen, that should not count.
  document.body.classList.add('fit-measure');
  const need = el.getBoundingClientRect().height;
  document.body.classList.remove('fit-measure');
  if (need > avail && avail > 0) el.style.zoom = String(Math.max(0.45, avail / need));
  // A picture (QR code, question image) that is not loaded yet counts as 0 high: measure again once it is there.
  el.querySelectorAll('img').forEach(img => { if (!img.complete && !img.dataset.fitWait) { img.dataset.fitWait = '1'; img.addEventListener('load', fitSoon, { once: true }); } });
}
document.fonts?.ready?.then(() => fitSoon());
let fitRaf = 0;
function fitSoon() { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fitStage); }
window.addEventListener('resize', fitSoon);
document.addEventListener('load', e => { if (e.target?.tagName === 'IMG') fitSoon(); }, true);
function setOverscan(v) {
  overscan = Math.round(Math.min(10, Math.max(0, v)) * 2) / 2;
  localStorage.setItem('overscan', String(overscan));
  applyOverscan(); drawFit(); fitSoon();
}
function drawFit(byPhone = false) {
  if (!fitOpen) { fitEl?.remove(); fitEl = null; return; }
  if (!fitEl) { fitEl = h('div', { class: 'fit-overlay' }); document.body.append(fitEl); }
  if (byPhone) fitEl.dataset.phone = '1';
  const phone = fitEl.dataset.phone === '1';
  fitEl.replaceChildren(h('div', { class: 'fit-frame' },
    ['tl', 'tr', 'bl', 'br'].map(c => h('span', { class: 'fit-corner ' + c })),
    h('div', { class: 'fit-box' },
      h('h2', {}, '📐 ', h('span', {}, 'Beeld passend maken')),
      h('p', {}, 'Zie je alle vier de hoekjes helemaal? Dan past het beeld. Valt er een hoekje weg, maak het beeld dan kleiner.'),
      phone ? h('p', { class: 'muted' }, 'Bedien dit met je telefoon.')
        : h('div', { class: 'row center-row' },
          h('button', { class: 'ghost big-btn', onclick: () => setOverscan(overscan + 0.5) }, '– Kleiner'),
          h('button', { class: 'ghost big-btn', onclick: () => setOverscan(overscan - 0.5) }, '+ Groter'),
          h('button', { class: 'big-btn', onclick: closeFit }, '✓ Klaar')),
      h('p', { class: 'muted small' }, `${tr('Rand')}: ${overscan}%`))));
}
function openFit(byPhone = false) { fitOpen = true; panelShown = false; drawFit(byPhone); }
function closeFit() { fitOpen = false; drawFit(); }
document.addEventListener('keydown', e => {
  if (!fitOpen) return;
  if (['ArrowDown', 'ArrowLeft', '-'].includes(e.key)) { e.preventDefault(); setOverscan(overscan + 0.5); }
  else if (['ArrowUp', 'ArrowRight', '+', '='].includes(e.key)) { e.preventDefault(); setOverscan(overscan - 0.5); }
  else if (['Enter', 'Escape', ' '].includes(e.key)) { e.preventDefault(); closeFit(); }
});
// The phone (remote) sends – / + / ready to the big screen through the game.
let lastFitT = null;
function handleFitCommand() {
  const f = game.fit;
  if (lastFitT === null) { lastFitT = f?.t ?? 0; return; } // an old command from before this page was opened
  if (!f) return;
  if (f.t === lastFitT) return;
  lastFitT = f.t;
  if (!f.on) return closeFit();
  if (!fitOpen) openFit(true);
  if (f.d) setOverscan(overscan + f.d); else drawFit(true);
}
function remoteFit() {
  const send = (on, d = 0) => update(r(`games/${gameCode}/fit`), { on, d, t: Date.now() }).catch(e => toast(e.message, 'err'));
  send(true);
  openModal(h('h3', {}, '📐 ', h('span', {}, 'Beeld passend maken')),
    h('p', {}, 'Op de tv staat nu een kader met vier hoekjes. Zie je ze alle vier helemaal? Dan past het beeld.'),
    h('div', { class: 'ask-btns' },
      h('button', { class: 'ghost big-btn', onclick: () => send(true, 0.5) }, '– Kleiner'),
      h('button', { class: 'ghost big-btn', onclick: () => send(true, -0.5) }, '+ Groter')),
    h('button', { class: 'big-btn', onclick: () => { send(false); closeModal(); } }, '✓ Klaar'));
}

// The quizmaster's phone buzzes briefly when the last player has answered (no sound: that would be heard on the tv too).
let allInKey = null;
function buzzAllIn() {
  const w = answerWait();
  const k = w && !w.missing.length ? game.state.key : null;
  if (k && allInKey !== null && k !== allInKey && !screenMode && !tvMode) { try { navigator.vibrate?.([150, 80, 150]); } catch { /* not supported */ } }
  allInKey = k || '';
}
// The screen stays on during the game: the big screen (laptop or tv browser) and the quizmaster's phone or laptop.
let screenLock = null;
async function keepScreenOn() {
  const want = currentView === 'game' && !!game && document.visibilityState === 'visible';
  try {
    if (want && !screenLock && 'wakeLock' in navigator) { screenLock = 'busy'; screenLock = await navigator.wakeLock.request('screen'); screenLock.addEventListener('release', () => { screenLock = null; }); }
    else if (!want && screenLock && screenLock !== 'busy') { const l = screenLock; screenLock = null; await l.release(); }
  } catch { screenLock = null; }
}
document.addEventListener('visibilitychange', () => { if (game) keepScreenOn(); });
// Every redraw makes new elements: start their slow drift where the old ones were, so nothing jumps.
const syncDrift = () => document.body.style.setProperty('--tv-drift-at', `-${((performance.now() / 1000) % 240).toFixed(2)}s`);
function renderGame() {
  const st = game.state;
  syncDrift();
  keepScreenOn();
  // The remote control keeps the decor calm in the background; the screens the players see show it in full.
  const [decorTheme, decorMode] = gameDecor(game);
  applyTheme(decorTheme, isRemote() || wantsStage() ? 'dim' : decorMode);
  if (!isRemote()) gameSounds();
  podiumTurn();
  if (st.phase !== 'final' || isRemote()) stopFilm();
  if (!screenMode && !isHelper()) { runBots(); processReclaim(); }
  if (!isHelper()) syncTimers();
  syncPauseMusic();
  buzzAllIn();
  startTicker(serverNow);
  if (screenMode) handleFitCommand();
  if (isRemote()) { document.body.classList.remove('tv'); syncDecor(); return renderRemote(); }
  if (wantsStage()) return showStage();
  if (screenMode) document.body.classList.add('tv');
  syncDecor();
  const s = game.structure || [];
  const endBtn = h('button', { class: 'ghost small stop', onclick: endQuiz }, 'Quiz afsluiten');
  const showPublicBoard = game.scores && game.settings.scoreWho === 'all' && (st.phase === 'roundEnd' || (st.phase === 'reveal' && game.settings.scoreWhen === 'question'));
  const answersNow = (st.phase === 'question' || st.phase === 'locked') ? ((game.answers || {})[st.key] || {}) : null;
  const whoBox = answersNow ? h('details', { class: 'card host-only who', open: whoOpen ? true : null, ontoggle: e => { whoOpen = e.target.open; } },
    h('summary', {}, h('strong', {}, '👥 Wie heeft geantwoord?'), ` ${Object.keys(answersNow).length}/${st.tb ? Object.keys(game.tiebreak || {}).length : playerCount()}`),
    h('p', { class: 'muted small manage-hint' }, '✏️ naam aanpassen · 🔁 verder op een andere telefoon · ✕ verwijderen'),
    h('ul', { class: 'who-list', 'data-notr': '' }, Object.entries(players()).filter(([u]) => !st.tb || game.tiebreak?.[u]).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([u, p]) =>
      h('li', { class: answersNow[u] !== undefined ? 'yes' : 'no' }, answersNow[u] !== undefined ? '✅ ' : '⏳ ', p.name, (game.jokers || {})[u] === st.r ? ' 🃏' : '',
        h('button', { class: 'chip-btn', title: tr('Naam veranderen'), onclick: () => renamePlayer(u, p.name) }, '✏️'),
        h('button', { class: 'chip-btn', title: tr('Opnieuw koppelen'), onclick: () => reconnectPlayer(u, p.name) }, '🔁'),
        h('button', { class: 'chip-btn', title: tr('Verwijderen'), onclick: () => removePlayer(u, p.name) }, '✕'))))) : null;
  const tvBtn = [h('button', { class: 'ghost small keep-tv', title: tr('Geluid aan/uit'), onclick: () => { setSound(!soundOn()); renderGame(); } }, soundOn() ? '🔊' : '🔇'),
    h('button', { class: 'ghost small tv-toggle', onclick: toggleTv }, tvMode ? '✕ Groot scherm uit' : '📺 Groot scherm aan')];
  const peekBox = h('div', { class: 'card peek host-only' },
    h('button', { class: 'ghost small', onclick: () => { peek = !peek; renderGame(); } }, peek ? 'Verberg stand' : '👀 Stand bekijken (alleen voor jou)'),
    peek ? scoreboard(hostStandings(), null, PT()) : null);

  let body;
  if (game.pause) {
    const until = game.pause.until;
    const running = until && serverNow() < until;
    body = h('div', { class: 'card center stage pause-card scene' },
      h('div', { class: 'brand-row', 'data-notr': '' }, h('img', { src: 'icons/logo-128.png', width: 48, height: 48, alt: '' }), h('span', {}, 'Mr Pubquiz')),
      h('div', { class: 'pause-icon' }, '⏸️'),
      h('h2', {}, 'Even pauze'),
      running ? [h('p', { class: 'pause-at' }, `We gaan verder om ${clockTime(until)}`),
        h('div', { class: 'pause-clock', 'data-deadline': String(until), 'data-fmt': 'mmss' }, h('span', { class: 'num' }, ''))]
        : h('p', { class: 'muted' }, 'We gaan zo verder.'),
      musicStartBtn(),
      !isTvLike() ? h('div', { class: 'host-only scene-box' }, pauseControls()) : null,
      h('button', { class: 'big host-only', 'data-primary': '', onclick: resumeGame }, '▶ Verder'));
  } else if (st.phase === 'lobby') {
    const ps = Object.values(players());
    body = h('div', { class: 'card center stage scene' },
      h('div', { class: 'brand-row', 'data-notr': '' }, h('img', { src: 'icons/logo-128.png', width: 56, height: 56, alt: '' }), h('span', {}, 'Mr Pubquiz')),
      h('h2', {}, game.title),
      h('div', { class: 'join-box' },
        h('div', {},
          h('p', {}, '📱 Scan de QR-code met je telefooncamera'),
          qrImage(joinUrl())),
        h('div', {},
          h('p', {}, 'of ga naar'),
          h('p', { class: 'url' }, joinUrl().replace(/^https?:\/\//, '').replace(/\?code=.*$/, '').replace(/\/$/, '')),
          h('p', {}, 'en vul deze code in:'),
          h('div', { class: 'code' }, gameCode))),
      h('div', { class: 'scene-players' },
        h('h3', {}, `${ps.length} speler(s)`),
        h('div', { class: 'chips', 'data-notr': '' }, Object.entries(players()).map(([u, p]) => playerChip(u, p))),
        ps.length ? h('p', { class: 'muted host-only manage-hint' }, '✏️ naam aanpassen · 🔁 verder op een andere telefoon · ✕ verwijderen') : null),
      musicStartBtn(),
      game.settings.joker ? h('p', { class: 'joker-note' }, '🃏 Deze quiz heeft een joker. Voor elke ronde kiezen spelers of ze hem inzetten: dan tellen hun punten in die ronde dubbel. Eén keer per quiz.') : null,
      h('button', { class: 'big', 'data-primary': '', disabled: ps.length ? null : true, onclick: () => goRoundIntro(0) }, 'Start de quiz'));
  } else if (st.phase === 'roundIntro') {
    const rs = s[st.r] || {};
    const jk = Object.entries(game.jokers || {}).filter(([u, ri]) => ri === st.r && players()[u]);
    const title = roundName(rs.title) || tr(`Ronde ${st.r + 1}`);
    body = h('div', { class: 'card center stage scene round-intro', style: enterStyle(`${gameCode}_${st.r}`) },
      st.r > 0 && skipRoundEnd(st.r - 1) ? h('p', { class: 'round-done' }, `✅ Ronde ${st.r} is klaar`) : null,
      h('div', { class: 'round-no' }, `Ronde ${st.r + 1} van ${s.length}`),
      h('h2', { class: 'round-title' + titleSize(title), 'data-notr': '' }, title),
      h('div', { class: 'round-pills' }, h('span', {}, `❓ ${rs.count} vragen`), h('span', {}, `⭐ max. ${rs.max ?? '?'} punten`)),
      game.settings.joker ? h('div', { class: 'joker-box' },
        h('p', {}, '🃏 Spelers kunnen nu op hun telefoon hun joker inzetten. Hun punten in deze ronde tellen dan dubbel.'),
        jk.length ? h('div', { class: 'chips', 'data-notr': '' }, jk.map(([u]) => h('span', { class: 'chip joker' }, '🃏 ', players()[u].name)))
          : h('p', { class: 'muted' }, 'Nog niemand heeft zijn joker ingezet.')) : null,
      h('button', { class: 'big', 'data-primary': '', onclick: () => goQuestion(st.r, 0) }, `Start ronde ${st.r + 1}`));
  } else if (st.tb) {
    body = tiebreakStage();
  } else if (st.phase === 'roundJudge') {
    body = h('div', { class: 'card center stage scene' },
      h('div', { class: 'pause-icon' }, '🧐'),
      h('h2', {}, 'De quizmaster kijkt de antwoorden na…'),
      h('p', { class: 'muted' }, `Ronde ${st.r + 1}`),
      !isTvLike() ? h('div', { class: 'host-only scene-box wide' }, roundJudgeList()) : null,
      h('button', { class: 'big', 'data-primary': '', onclick: nextRound }, 'Klaar met nakijken →'));
  } else if (st.phase === 'question' || st.phase === 'locked' || st.phase === 'judge' || st.phase === 'reveal') {
    const q = cur();
    const answers = (game.answers || {})[st.key] || {};
    const answered = Object.keys(answers).length;
    const pts = st.phase === 'reveal' ? questionPoints(q, answers, (game.judge || {})[st.key]) : {};
    const right = Object.keys(pts).length;
    body = h('div', { class: 'card stage' },
      h('div', { class: 'row between' },
        h('span', { class: 'muted' }, `${[`Ronde ${st.r + 1}`, roundName(s[st.r]?.title)].filter(Boolean).join(': ')} · Vraag ${st.q + 1}/${s[st.r]?.count}`),
        h('span', {}, diffBadge(difficulty(q.difficulty)), ` ${q.points} pnt`)),
      h('h2', { class: 'qtext', 'data-notr': '' }, q.text),
      imageBox(st.phase === 'reveal' && hasImg(q.answerImage) ? q.answerImage : q.image, { cls: 'stage-img' }),
      jokerLine(st.r),
      q.type === 'mc' ? h('ol', { class: 'host-opts', type: 'A', 'data-notr': '' }, list(q.options).map((o, i) =>
        h('li', { class: st.phase === 'reveal' && i === q.answer ? 'correct' : '' }, o))) : null,
      q.type === 'tf' ? h('p', { class: 'muted' }, 'Waar of niet waar?') : null,
      q.type === 'estimate' && q.unit ? h('p', { class: 'unit-big', 'data-notr': '' }, `${PT().unitHint} `, h('strong', {}, q.unit)) : null,
      q.type === 'estimate' ? h('p', { class: 'muted' }, `🎯 Schatvraag${q.unit ? ` (in ${q.unit})` : ''}: exact goed = punten. Heeft niemand het exact, dan krijgt wie het dichtstbij zit de punten (bij gelijke afstand iedereen).`) : null,
      q.type === 'open' && st.phase !== 'reveal' && st.phase !== 'judge' ? h('p', { class: 'muted' }, '✍️ Open vraag: spelers typen hun antwoord.') : null,
      st.phase === 'judge' && isTvLike()
        ? h('div', { class: 'judge-wait' }, h('h3', {}, '🧐 De quizmaster kijkt de antwoorden na…'))
        : st.phase === 'judge'
        ? h('div', { class: 'judge' },
          h('h3', {}, '🧐 Antwoorden nakijken'),
          h('p', { class: 'muted host-only' }, 'Gelijke antwoorden staan bij elkaar. Het goede antwoord en de "ook goed"-antwoorden zijn al goedgekeurd. Klik op ✓ of ✗ om dat te veranderen.'),
          h('p', { class: 'muted' }, `Goede antwoord: ${answerLabel(q, q.answer, playQuiz.baseLang)}${q.alternatives ? ` (ook goed: ${q.alternatives})` : ''}`),
          judgeList(q, answers, true),
          h('button', { class: 'big', 'data-primary': '', onclick: revealAnswer }, 'Toon het antwoord'))
        : st.phase !== 'reveal'
        ? h('div', {},
          st.phase === 'question' && st.duration && st.startedAt ? countdown(st.startedAt + st.duration * 1000, 'sec') : null,
          st.phase === 'locked' && !st.closed ? h('p', { class: 'timeup' }, '⏰ De tijd is om! De antwoorden staan op slot.') : null,
          answered && answered >= playerCount() && st.phase === 'question' ? h('p', { class: 'all-answered host-only' }, '✅ Iedereen heeft geantwoord!') : null,
          h('p', { class: 'answered host-only' }, `${answered} van ${playerCount()} spelers hebben geantwoord`),
          (() => { const act = primaryAction(); return act ? h('button', { class: 'big' + (act.cls ? ' ' + act.cls : ''), 'data-primary': '', onclick: act.fn }, act.label) : null; })(),
          secretQ() && !isTvLike() ? secretPeek(q, answers) : null)
        : h('div', {},
          h('div', { class: 'reveal' }, h('div', { class: 'muted' }, 'Het juiste antwoord'), h('div', { class: 'big-answer', 'data-notr': '' }, answerLabel(q, q.answer, playQuiz.baseLang))),
          q.explanation ? h('p', { class: 'explanation', 'data-notr': '' }, '💡 ', q.explanation) : null,
          answerBars(q, answers),
          q.type === 'open' ? h('div', { class: 'host-only' }, judgeList(q, answers, false)) : null,
          h('p', { class: 'muted' + (q.type === 'estimate' && game.settings.showClosest !== false ? '' : ' host-only') }, q.type === 'estimate'
            ? `${isExact(q, answers) ? 'Exact goed' : 'Dichtstbij'}: ${Object.keys(pts).map(u => `${players()[u]?.name} (${answerLabel(q, answers[u], playQuiz.baseLang)})`).join(', ') || 'niemand'}`
            : `${right} van ${answered} hadden het goed`),
          showPublicBoard ? h('div', {}, h('h3', {}, 'Tussenstand'), publicBoard(false)) : null,
          game.settings.timer?.mode === 'auto' && autoNextAt && !autoPaused
            ? h('p', { class: 'muted' }, h('span', { 'data-deadline': String(autoNextAt - Date.now() + serverNow()) }, 'Gaat vanzelf verder over ', h('span', { class: 'num' }, ''), ' sec '),
              h('button', { class: 'ghost small', onclick: () => { autoPaused = true; clearTimeout(autoNextHandle); autoNextAt = 0; renderGame(); } }, '⏸ Wacht even'))
            : null,
          h('button', { class: 'big', 'data-primary': '', onclick: () => { autoPaused = false; next(); } },
            st.q + 1 < s[st.r].count ? 'Volgende vraag →' : skipRoundEnd() ? afterRoundLabel(st.r) : 'Einde van de ronde')));
  } else if (st.phase === 'roundEnd') {
    const last = st.r + 1 >= s.length;
    body = h('div', { class: 'card center stage scene' },
      h('h2', {}, `Einde van ronde ${st.r + 1}`),
      h('p', { class: 'muted' }, roundName(s[st.r]?.title)),
      showPublicBoard ? h('div', { class: 'scene-box' }, h('h3', {}, 'Tussenstand'), publicBoard()) :
        h('p', {}, game.settings.scoreWhen === 'end' ? 'De stand blijft geheim tot het einde 🤫' : 'Spelers zien nu hun eigen score op hun telefoon.'),
      h('button', { class: 'big', 'data-primary': '', onclick: nextRound }, last ? '🏆 Naar de uitslag' : roundName(s[st.r + 1]?.title) ? `Start ronde ${st.r + 2}: ${s[st.r + 1].title}` : `Start ronde ${st.r + 2}`));
  } else if (st.phase === 'final') {
    const rows = list(game.final);
    const view = podiumView();
    const { shown, done } = view;
    const act = primaryAction();
    body = h('div', { class: 'card center stage scene final-card' + (done ? '' : ' final-live') + (done && view.gone < ROLL_WINNER + 1.5 ? ' fresh' : '') },
      h('h2', {}, '🏁 Eindstand'),
      done && rows.length ? null : view.rolling ? drumLine(rows, view, PT()) : podiumAnnounce(rows, shown, PT()),
      done && rows[0] ? h('div', { class: 'announce winner', 'data-notr': '' }, PT().winner.replace('{name}', rows.filter(x => x.rank === 1).map(x => x.name).join(' & '))) : null,
      done ? awardBox() : null,
      podium(rows, null, PT(), shown, { noRest: !done }),
      !done ? h('div', { class: 'row center-row' },
        act ? h('button', { class: 'big', 'data-primary': view.film ? null : '', disabled: act.disabled ? true : null, onclick: act.fn }, act.label) : null,
        h('button', { class: 'ghost small host-only', onclick: () => setPodiumStep(rows.length, false) }, '⏩ Alles tonen')) : null,
      done && !screenMode ? h('div', { class: 'host-only end-tools scene-box wide' }, endTools()) : null,
      done && game.review ? h('div', { class: 'scene-box wide' }, reviewList(game.review, { lang: playQuiz.baseLang, t: PT(), players: players(), showNames: true, structure: s, openRounds: hostOpenRounds, stars: voteTally().tally })) : null);
  }
  // In the waiting room: the one place to turn on the big screen. Playing without a tv? Then you just skip it.
  const bigScreenBar = st.phase === 'lobby' && !isTvLike() && DEVICE !== 'phone' && !narrowHost() ? h('div', { class: 'card host-only big-screen-bar' }, h('span', { class: 'screen-bar-ic' }, '📺'),
    h('div', { class: 'screen-bar-text' }, h('strong', {}, 'Speel je op een tv of beamer?'), h('div', { class: 'muted' }, 'Vult het hele scherm en verbergt wat alleen jij mag zien.'),
      h('button', { class: 'link-btn', onclick: openStage }, 'Liever bedienen met je telefoon?')),
    h('button', { class: 'ghost big-screen-btn', onclick: toggleTv }, '📺 Groot scherm aan')) : null;
  const manageBtn = h('button', { class: 'ghost', onclick: managePlayers }, '👥 Spelers beheren');
  const ctrlRow = !isTvLike() ? h('div', { class: 'row center-row host-only game-ctrl' },
    st.phase !== 'lobby' && !game.pause ? h('button', { class: 'ghost', disabled: canGoBack() ? null : true, onclick: goBack }, '◀ Terug') : null,
    st.phase !== 'lobby' && st.phase !== 'final' && !game.pause ? h('button', { class: 'ghost', onclick: togglePause }, '⏸️ Pauze') : null,
    st.phase === 'lobby' && !game.pause ? lobbyMusicBtn() : null,
    manageBtn) : null;
  if (screenMode) {
    // The big screen: only the quiz itself, never the standings or who answered.
    mount(app, header(), body, screenPanel());
    showFilm();
  } else {
    mount(app, narrowHost() && !tvMode ? phoneHeader(endBtn) : header(tvBtn, endBtn), bigScreenBar, body, ctrlRow, game.pause ? null : whoBox, st.phase !== 'lobby' && st.phase !== 'final' && !game.pause ? peekBox : null,
      !tvMode && !isPhone && st.phase !== 'final' ? h('p', { class: 'muted center kbd-tip' }, 'Tip: druk op de spatiebalk om door te gaan.') : null,
      tvMode ? screenPanel() : null);
    showFilm();
  }
  fitSoon();
  if (judgeModalOpen) drawJudgeModal();
  if (st.phase === 'final') clearTimers();
}

setupConn({
  text: () => tr('📡 Geen verbinding, we proberen het opnieuw…'),
  back: () => tr('✅ Weer verbonden'),
  small: () => isTvLike(),
});
