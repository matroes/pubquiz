import { configured, auth, r, get, set, update, onValue, onAuthStateChanged, signInAnonymously, serverNow } from './fb.js?v=20261225b';
import { difficulty, list, ranking, formatNumber, localQuestion, langName, ui, roundName, normAnswer } from './logic.js?v=20261225b';
import { h, mount, toast, notConfigured, podium, podiumAnnounce, drumLine, confetti, scoreboard, countdown, startTicker, reviewList, shareButton, flag } from './ui.js?v=20261225b';
import { setupIdle } from './idle.js?v=20261225b';
import { applyTheme } from './themes.js?v=20261225b';
import { podiumNow, syncFilm } from './podium.js?v=20261225b';
import { gameDecor, enterStyle, titleSize } from './decor.js?v=20261225b';
import { imageBox } from './images.js?v=20261225b';
import { aaButton } from './a11y.js?v=20261225b';
import { installSlot, installBanner } from './pwa.js?v=20261225b';
import { resultImage, shareCanvas } from './share-img.js?v=20261225b';
import { deviceKind } from './device.js?v=20261225b';
import { setupConn, isOffline } from './conn.js?v=20261225b';
import { openFeedback, feedbackNotice } from './feedback.js?v=20261225b';
import { setupUpdate, maybeUpdate } from './update.js?v=20261225b';

const app = document.getElementById('app');
let uid = null;
let game = null;
let code = null;
let unsub = null;
let estimateDraft = '';
let openDraft = '';
let lastSig = '';
let lastStep = null;
const openRounds = new Set(); // v10: which rounds of the question overview are open
let fullOpen = false;          // v10: the full result list is open
const browserLang = (navigator.language || 'nl').slice(0, 2).toLowerCase();
let lang = localStorage.getItem('lang') || (browserLang === 'nl' ? 'nl' : browserLang);
const T = () => ui(lang);
// While a quiz is being played and the screen is visible, stay connected. Otherwise disconnect after 10 idle minutes.
setupIdle({
  keepAlive: ({ hidden }) => {
    if (hidden || !game) return false;
    const st = game.state || {};
    if (st.phase !== 'final') return true;
    return !podiumView().done;
  },
  text: () => T().idle,
});
// A new version of the app is only loaded at a quiet moment: before joining, in the waiting room or after the podium.
setupUpdate({
  safe: () => {
    if (!game) return true;
    const st = game.state || {};
    if (st.phase === 'lobby') return true;
    return st.phase === 'final' && podiumView().done;
  },
});
// The connection dropped: an orange bar at the top, and an answer that is still waiting says so.
setupConn({ text: () => T().conn, back: () => T().connBack, onChange: () => updateHint() });
const uiLang = () => (lang === 'nl' ? 'nl' : 'en');
const logo = (size = 28, cls = 'brand-logo') => h('img', { class: cls, src: 'icons/logo-128.png', width: size, height: size, alt: '' });

// Keep the phone screen on while playing, so nobody misses a question.
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch { /* not supported */ }
}
document.addEventListener('visibilitychange', () => { if (game) keepAwake(); });

let lastQuestionKey = null;
function onNewQuestion(key) {
  if (key === lastQuestionKey) return;
  lastQuestionKey = key;
  feedbackNotice();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  try { navigator.vibrate?.(120); } catch { /* ignore */ }
}

function setLang(l) {
  lang = l;
  localStorage.setItem('lang', l);
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  lastSig = '';
  if (game) render();
}

if (!configured) mount(app, notConfigured());
else {
  onAuthStateChanged(auth, u => {
    if (!u) { signInAnonymously(auth).catch(e => mount(app, h('div', { class: 'card warn' }, 'Kan niet verbinden / Cannot connect: ' + e.message))); return; }
    uid = u.uid;
    const saved = JSON.parse(localStorage.getItem('player_' + uid) || 'null');
    const params = new URLSearchParams(location.search);
    const urlCode = params.get('code');
    // Scanned the 🔁 QR code of the quizmaster: continue as that player on this phone.
    if (urlCode && params.get('terug')) { history.replaceState(null, '', location.pathname); claimFromQr(urlCode.toUpperCase(), params.get('terug')); return; }
    if (saved && (!urlCode || urlCode.toUpperCase() === saved.code)) join(saved.code, saved.name, true);
    else showJoin(urlCode || '');
  });
}

function showJoin(prefill, name = '') {
  applyTheme(null);
  if (unsub) { unsub(); unsub = null; }
  game = null;
  const t = T();
  const codeIn = h('input', { class: 'code-input', maxlength: 4, value: prefill.toUpperCase(), placeholder: 'CODE', autocapitalize: 'characters' });
  const nameIn = h('input', { maxlength: 24, value: name, placeholder: t.namePh });
  const go = () => {
    const c = codeIn.value.trim().toUpperCase();
    const n = nameIn.value.trim();
    if (c.length !== 4) return toast(t.fillCode, 'err');
    if (!n) return toast(t.fillName, 'err');
    join(c, n, false);
  };
  const uiLang = lang === 'nl' ? 'nl' : 'en';
  // A tv with its own browser: most likely it should become the big screen, so offer that first.
  const tvCard = deviceKind() !== 'tv' ? null : h('div', { class: 'card center' }, h('p', {}, uiLang === 'nl' ? 'Laat de quiz op deze tv zien en bedien hem met je telefoon.' : 'Show the quiz on this tv and control it with your phone.'),
    h('a', { class: 'btn big', href: 'quizmaster.html?scherm=1' }, uiLang === 'nl' ? '📺 Gebruik als groot scherm' : '📺 Use as big screen'));
  mount(app, h('header', { class: 'top' }, h('span'), h('div', { class: 'top-actions' }, aaButton(h, uiLang))), tvCard,
    h('form', { class: 'card center', onsubmit: e => { e.preventDefault(); go(); } },
      h('div', { class: 'brand-hero', 'data-notr': '' }, logo(96, 'brand-hero-logo'), h('div', { class: 'brand-name' }, 'Mr Pubquiz')),
      h('div', { class: 'lang-pills' }, [['nl', 'Nederlands'], ['en', 'English']].map(([l, label]) =>
        h('button', { type: 'button', class: 'pill' + (uiLang === l ? ' active' : ''), onclick: () => { setLang(l); showJoin(codeIn.value, nameIn.value); } }, flag(l), label))),
      h('p', { class: 'muted' }, uiLang === 'nl' ? 'Andere talen kun je kiezen zodra je meedoet.' : 'More languages may be available after joining.'),
      h('h2', {}, t.join),
      h('label', {}, t.code), codeIn,
      h('label', {}, t.name), nameIn,
      h('button', { class: 'big', type: 'submit' }, t.go)),
    installSlot(h, uiLang),
    shareButton({ btn: t.shareBtn, text: t.shareText, copied: t.shareCopied }),
    h('div', { class: 'qm-entry' },
      h('a', { class: 'qm-btn', href: 'quizmaster.html', 'data-notr': '' },
        h('img', { src: 'icons/quizmaster-128.png', width: 40, height: 40, alt: '' }),
        h('span', {}, h('strong', {}, 'QuizMstR'), h('small', {}, uiLang === 'nl' ? 'Zelf een quiz maken en beheren' : 'Make and manage your own quiz')))));
  maybeUpdate();
}

async function join(c, name, rejoin) {
  const hostSnap = await get(r(`games/${c}/host`));
  if (!hostSnap.exists()) {
    localStorage.removeItem('player_' + uid);
    if (rejoin) return showJoin(new URLSearchParams(location.search).get('code') || '');
    return toast(T().badCode, 'err');
  }
  if ((await get(r(`games/${c}/kicked/${uid}`))).exists()) {
    localStorage.removeItem('player_' + uid);
    showJoin('');
    return toast(T().kicked, 'err');
  }
  // Every name only once (capitals, spaces and accents don't matter). The same name again is only possible
  // when the quizmaster opened the "door" for it with 🔁 Opnieuw koppelen.
  if (!rejoin) {
    const ps = (await get(r(`games/${c}/players`))).val() || {};
    const n = normAnswer(name);
    const other = n ? Object.keys(ps).find(u => u !== uid && normAnswer(ps[u]?.name) === n) : null;
    if (other) {
      const rc = (await get(r(`games/${c}/reclaim`))).val();
      if (rc && rc.uid === other && !rc.claimedBy && Number(rc.until) > serverNow()) return claim(c, ps[other].name);
      return toast(T().nameTaken, 'err');
    }
  }
  try {
    await set(r(`games/${c}/players/${uid}`), { name });
  } catch (e) { return toast(e.message, 'err'); }
  code = c;
  localStorage.setItem('player_' + uid, JSON.stringify({ code: c, name }));
  if (unsub) unsub();
  lastSig = '';
  let first = true;
  unsub = onValue(r(`games/${c}`), snap => {
    game = snap.val();
    if (!game) { localStorage.removeItem('player_' + uid); showJoin(''); toast(T().closed); return; }
    if (game.kicked?.[uid] || !game.players?.[uid]) { localStorage.removeItem('player_' + uid); showJoin(''); toast(T().kicked, 'err'); return; }
    if (first) {
      first = false;
      const langs = [game.baseLang || 'nl', ...list(game.languages)];
      if (!langs.includes(lang)) setLang(langs.includes(browserLang) ? browserLang : langs[0]);
    }
    // Only redraw when something this player sees changed (keeps the keyboard open while others answer).
    const st = game.state || {};
    const sig = JSON.stringify([lang, game.title, st, game.current, game.reveal, game.scores, game.final, game.review, game.podiumStep, game.podiumAt, game.theme, game.jokers, game.test, !!game.pause, game.pause?.until, game.tiebreak, game.settings?.secret, game.votes?.[uid], game.award,
      st.phase === 'lobby' ? game.players : game.players?.[uid], game.answers?.[st.key]?.[uid]]);
    if (sig === lastSig) return;
    lastSig = sig;
    keepAwake();
    if (st.phase === 'question') onNewQuestion(st.key);
    podiumTurn();
    render();
  });
}

// Where the podium is right now. While the film or the drums run, this phone redraws by itself at the right moment.
const podiumView = () => podiumNow(game, list(game.final), serverNow());
let podiumTimer = null;
function podiumTurn() {
  clearTimeout(podiumTimer);
  if (game.state?.phase !== 'final') { lastStep = null; return; }
  const v = podiumView();
  if (v.done && lastStep !== null && lastStep < v.shown) { confetti(); fullOpen = true; }
  lastStep = v.shown;
  if (v.left > 0) podiumTimer = setTimeout(() => { if (game?.state?.phase === 'final') { podiumTurn(); render(); } }, v.left * 1000 + 30);
}

// Take over a player whose phone dropped out. The quizmaster's phone moves the name, score and joker to this phone.
async function claim(c, name) {
  const t = T();
  try { await set(r(`games/${c}/reclaim/claimedBy`), uid); } catch { showJoin(c, name); return toast(t.claimClosed, 'err'); }
  mount(app, h('div', { class: 'card center' }, logo(64, 'brand-hero-logo'), h('p', {}, t.reclaiming)));
  let done = false;
  const stop = onValue(r(`games/${c}/players/${uid}`), snap => {
    if (done || !snap.exists()) return;
    done = true;
    setTimeout(() => stop(), 0);
    join(c, snap.val().name, true);
    toast(t.welcomeBack.replace('{name}', snap.val().name));
  });
  setTimeout(() => { if (!done) { done = true; stop(); showJoin(c, name); toast(t.claimClosed, 'err'); } }, 20000);
}

async function claimFromQr(c, oldUid) {
  try {
    const [rc, ps] = await Promise.all([get(r(`games/${c}/reclaim`)), get(r(`games/${c}/players`))]);
    const rv = rc.val();
    const p = (ps.val() || {})[oldUid];
    if (oldUid === uid && p) return join(c, p.name, true);
    if (rv && rv.uid === oldUid && !rv.claimedBy && Number(rv.until) > serverNow() && p) return claim(c, p.name);
  } catch { /* fall through */ }
  showJoin(c);
  toast(T().claimClosed, 'err');
}

async function playJoker() {
  const t = T();
  if (!confirm(t.jokerConfirm)) return;
  if (game.state?.phase !== 'roundIntro') return toast(t.jokerTooLate, 'err');
  try { await update(r(`games/${code}/jokers`), { [uid]: game.state.r }); } catch (e) { toast(t.jokerTooLate, 'err'); }
}

// Understands 49,6 and 49.6 and 1.000.000 and 1 000 000; ignores words such as "miljoen" typed after the number.
function parseEstimate(raw) {
  let x = String(raw || '').trim().replace(/[^0-9.,-]/g, '');
  if (!x) return NaN;
  if (x.includes('.') && x.includes(',')) x = x.replace(/\./g, '').replace(',', '.');
  else if (x.includes(',')) x = /^-?\d{1,3}(,\d{3}){2,}$/.test(x) ? x.replace(/,/g, '') : x.replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, '');
  const v = Number(x);
  return Number.isFinite(v) ? v : NaN;
}

function leave() {
  if (game && game.state?.phase !== 'final' && !confirm(T().leaveSure)) return;
  localStorage.removeItem('player_' + uid);
  showJoin('', game?.players?.[uid]?.name || '');
}

const me = () => game.players?.[uid]?.name || '';

// v11.4: feedback for the owner. The window lies over the quiz; what you typed stays when a new question arrives.
const giveFeedback = () => openFeedback({ uid, name: me(), role: 'player', lang: uiLang(), quiz: () => game?.title || '',
  screen: () => [game?.state?.phase, game?.state?.phase === 'question' ? game.state.key : ''].filter(Boolean).join(' ') });

// Your own name at the top right. A tap opens a small menu with "leave the quiz", so nobody leaves by accident.
let meOpen = false;
function meMenu() {
  const t = T();
  const menu = h('div', { class: 'me-menu', hidden: meOpen ? null : true },
    h('div', { class: 'muted' }, t.playAs, ' ', h('strong', {}, me())),
    h('button', { type: 'button', class: 'ghost me-feedback', onclick: () => { meOpen = false; menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); giveFeedback(); } }, uiLang() === 'nl' ? '💬 Feedback geven' : '💬 Give feedback'),
    h('button', { type: 'button', class: 'leave-btn', onclick: () => { meOpen = false; menu.hidden = true; leave(); } }, t.leaveQuiz));
  const btn = h('button', { type: 'button', class: 'me-btn', 'aria-expanded': meOpen ? 'true' : 'false', onclick: () => { meOpen = !meOpen; menu.hidden = !meOpen; btn.setAttribute('aria-expanded', String(meOpen)); } },
    '👤 ', h('span', { class: 'me-name' }, me()), ' ▾');
  return h('div', { class: 'me-wrap' }, btn, menu);
}
document.addEventListener('click', e => {
  if (!meOpen || e.target.closest?.('.me-wrap')) return;
  meOpen = false;
  document.querySelector('.me-menu')?.setAttribute('hidden', '');
  document.querySelector('.me-btn')?.setAttribute('aria-expanded', 'false');
});

// Waiting room: everyone who joined. Somebody new pops up with a small bounce.
let lobbySeen = null; // { code, uids }
function lobbyBox() {
  const t = T();
  const ps = Object.entries(game.players || {}).sort((a, b) => a[1].name.localeCompare(b[1].name));
  const seen = lobbySeen?.code === code ? lobbySeen.uids : null;
  lobbySeen = { code, uids: new Set(ps.map(([u]) => u)) };
  return h('div', { class: 'lobby-box' },
    h('strong', {}, ps.length === 1 ? t.inLobby1 : t.inLobby.replace('{n}', ps.length)),
    h('div', { class: 'lobby-names' }, ps.map(([u, p]) =>
      h('span', { class: 'lobby-name' + (u === uid ? ' me' : '') + (seen && !seen.has(u) ? ' new' : '') }, p.name, u === uid ? ` ${t.youTag}` : ''))));
}

// ---------- v10: the end page: podium, own place, the full result folded in, share, install bar, voting, questions ----------
const MEDAL = { 1: '🥇', 2: '🥈', 3: '🥉' };
function finalPage(rows) {
  const t = T();
  const n = rows.length;
  const mine = rows.find(x => x.uid === uid);
  const lantern = n > 3 ? rows[n - 1] : null;
  const youLine = row => t.youLine.replace('{rank}', row.rank).replace('{n}', n).replace('{score}', row.score);
  let mineBox = null;
  if (mine) {
    if (mine.rank <= 3) mineBox = h('div', { class: 'my-final' }, `${MEDAL[mine.rank] || ''} `, h('strong', {}, t.youPlace.replace('{rank}', mine.rank)), ' ', h('span', { class: 'muted' }, `${mine.score} ${t.ptsLong}`));
    else mineBox = h('div', { class: 'my-final' + (mine === lantern ? ' lantern' : '') }, mine === lantern ? '🏮 ' : '', h('strong', {}, youLine(mine)));
  }
  const full = h('details', { class: 'full-result', open: fullOpen ? true : null, ontoggle: e => { fullOpen = e.target.open; } },
    h('summary', {}, h('strong', {}, t.fullResult), h('span', { class: 'muted' }, t.playersN.replace('{n}', n))),
    h('ol', { class: 'rest', 'data-notr': '' }, rows.map(row => h('li', { class: (row === lantern ? 'lantern' : '') + (row.uid === uid ? ' me' : '') },
      h('span', { class: 'rank' }, `${row.rank}.`), h('span', { class: 'nm' }, row.name), h('span', { class: 'sc' }, `${row.score} ${t.pts}`)))));
  const result = h('div', { class: 'card center scene final-card' }, h('h2', {}, t.resultTitle),
    podium(rows, uid, t, Infinity, { top3Only: true }),
    mineBox,
    lantern && lantern !== mine ? h('p', { class: 'muted' }, `🏮 ${t.lantern}: `, h('span', { 'data-notr': '' }, lantern.name)) : null,
    n > 3 ? full : null);
  const shareBtn = h('button', { class: 'big share-result', onclick: () => shareResult(rows) }, t.shareResult);
  const feedbackBtn = h('button', { class: 'feedback-end', onclick: giveFeedback }, uiLang() === 'nl' ? '💬 Wat vond je ervan? Geef feedback' : '💬 What did you think? Give feedback');
  const banner = sessionStorage.getItem('ibx_' + code) ? null : installBanner(h, uiLang(), t, () => sessionStorage.setItem('ibx_' + code, '1'));
  const review = game.review ? list(game.review) : [];
  const award = awardLine(review, t);
  const vote = review.length ? h('div', { class: 'card vote-card' }, h('strong', {}, t.voteTitle), h('div', { class: 'muted' }, t.voteHint), award) : null;
  const overview = review.length ? h('div', { class: 'card' }, reviewList(review, { lang, myUid: uid, answers: game.answers, players: game.players, showNames: true, t, structure: game.structure,
    openRounds, votes: game.votes?.[uid] || {}, onVote: (key, on) => update(r(`games/${code}/votes/${uid}`), { [key]: on ? true : null }).catch(e => toast(e.message, 'err')) })) : null;
  return [result, shareBtn, feedbackBtn, banner, vote, overview];
}
function awardLine(review, t) {
  const keys = list(game.award?.keys);
  if (!keys.length) return null;
  const parts = keys.map(k => {
    const i = review.findIndex(it => `${it.r}_${it.q}` === k);
    return i < 0 ? null : `${i + 1}. ${localQuestion(review[i].question, lang).text}`;
  }).filter(Boolean);
  return h('div', { class: 'award-line' }, h('strong', {}, t.awardTitle), ' ', h('span', { 'data-notr': '' }, parts.join(' · ')), ' ', h('span', { class: 'muted' }, t.awardStars.replace('{n}', game.award.stars || 0)));
}
async function shareResult(rows) {
  const t = T();
  try {
    const canvas = await resultImage({ title: game.title, date: new Date().toLocaleDateString(lang === 'nl' ? 'nl-NL' : undefined), theme: game.theme || {}, rows, myUid: uid, mode: 'player',
      t: { result: t.resultTitle, lantern: t.lantern, youLine: t.youLine, ptsLong: t.ptsLong } });
    const res = await shareCanvas(canvas, 'mr-pubquiz-uitslag.png', t.shareResultText);
    if (res === 'saved') toast(t.imgSaved);
  } catch (e) { toast(e.message, 'err'); }
}
const roundTitle = i => { const s = (game.structure || [])[i] || {}; return roundName((s.tr && s.tr[lang]) || s.title); };

let lastBoard = '';
function myScoreBox(withMove = false) {
  const t = T();
  if (!game.scores) return null;
  const label = scoresLabel();
  if (game.settings.scoreWho === 'all') {
    // ▲▼ compared with the previous standings; the rows slide only the first time.
    const rows = ranking(game.scores, game.players);
    const prev = game.prevScores ? Object.fromEntries(ranking(game.prevScores, game.players).map(x => [x.uid, x.rank])) : null;
    // Only at the end of a round (withMove): the arrows, the slide and "you moved up". After a question just the standings.
    if (!withMove) return h('div', {}, h('h3', {}, label), scoreboard(rows, uid, t));
    const k = code + '|' + game.scoresLabel;
    const animate = k !== lastBoard; lastBoard = k;
    const now = rows.find(x => x.uid === uid)?.rank;
    const was = prev?.[uid];
    const d = was && now ? was - now : null;
    return h('div', {}, h('h3', {}, label),
      d === null ? null : h('p', { class: 'my-move ' + (d > 0 ? 'up' : d < 0 ? 'down' : 'same') }, d > 0 ? t.moveUp.replace('{n}', d) : d < 0 ? t.moveDown.replace('{n}', -d) : t.moveSame),
      scoreboard(rows, uid, t, prev, animate));
  }
  const mine = game.scores[uid] ?? 0;
  return h('div', { class: 'my-score' }, h('div', { class: 'muted' }, label), h('div', { class: 'big-answer' }, `${mine} ${t.points}`));
}

function scoresLabel() {
  if (lang === 'nl') return game.scoresLabel || 'Stand';
  return T().standings;
}

function answerText(q, v) {
  const t = T();
  if (v === undefined || v === null) return t.noAnswer;
  if (q.type === 'mc') return list(q.options)[v] ?? '?';
  if (q.type === 'tf') return (v ? t.true : t.false).slice(2);
  if (q.type === 'open') return String(v);
  return formatNumber(v) + (q.unit ? ' ' + q.unit : '');
}

// The database shows your own answer right away, also without a connection. So we keep track of what has really
// arrived: until then the line under the answers says "will be sent".
let pending = null; // { key, n, slow }
let sendCount = 0;
async function sendAnswer(value) {
  const mine = pending = { key: game.state.key, n: ++sendCount, slow: false };
  const slow = setTimeout(() => { mine.slow = true; updateHint(); }, 1500);
  try {
    await set(r(`games/${code}/answers/${mine.key}/${uid}`), value);
  } catch (e) { toast(T().sendFail, 'err'); }
  clearTimeout(slow);
  if (pending === mine) { pending = null; updateHint(); }
}
const waitingToSend = key => !!pending && pending.key === key && (pending.slow || isOffline());
function updateHint() {
  const el = document.querySelector('.answer-hint[data-key]');
  if (!el || !el.dataset.got) return;
  const wait = waitingToSend(el.dataset.key);
  el.textContent = wait ? T().sending : T().received;
  el.classList.toggle('wait', wait);
  el.classList.toggle('got', !wait);
}

function langSelect() {
  const langs = [game.baseLang || 'nl', ...list(game.languages)];
  if (langs.length < 2) return null;
  return h('label', { class: 'lang-chip', title: T().chooseLang }, '🌍 ',
    h('select', { onchange: e => setLang(e.target.value) },
      langs.map(l => h('option', { value: l, selected: l === lang ? 'selected' : null }, langName(l)))));
}

function langPills() {
  const langs = [game.baseLang || 'nl', ...list(game.languages)];
  if (langs.length < 2) return null;
  return h('div', { class: 'lang-box' }, h('h3', {}, T().chooseLang),
    h('div', { class: 'lang-pills' }, langs.map(l =>
      h('button', { class: 'pill' + (l === lang ? ' active' : ''), onclick: () => setLang(l) }, langName(l)))));
}

function render() {
  const t = T();
  const st = game.state;
  applyTheme(...gameDecor(game));
  const s = game.structure || [];
  const head = h('header', { class: 'top' }, h('h1', {}, logo(26), ' ', game.title, game.test ? h('span', { class: 'test-badge' }, t.test) : null),
    h('div', { class: 'top-actions player-actions' }, langSelect(), aaButton(h, uiLang()), meMenu()));
  let body;
  if (game.pause) {
    const until = game.pause.until;
    const running = until && serverNow() < until;
    const at = until ? new Date(until + (Date.now() - serverNow())).toLocaleTimeString(lang === 'nl' ? 'nl-NL' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
    body = h('div', { class: 'card center pause-card scene' }, h('div', { class: 'pause-icon' }, '⏸️'), h('h2', {}, running ? t.pauseUntil.replace('{time}', at) : t.paused),
      running ? h('div', { class: 'pause-clock', 'data-deadline': String(until), 'data-fmt': 'mmss' }, h('span', { class: 'num' }, '')) : null,
      h('p', { class: 'muted' }, t.pausedSub));
  } else if (st.tb && !game.tiebreak?.[uid] && game.current) {
    // Tiebreaker: only the tied players answer, the others watch.
    const names = Object.keys(game.tiebreak || {}).map(u => game.players?.[u]?.name).filter(Boolean).join(', ');
    body = h('div', { class: 'card center' },
      h('div', { class: 'tb-badge' }, t.tbTitle),
      h('p', {}, t.tbWatch), h('p', { class: 'tb-names' }, names),
      h('h2', { class: 'qtext' }, game.current.text),
      st.phase === 'reveal' && game.reveal ? h('div', { class: 'reveal' }, h('div', { class: 'muted' }, t.correct), h('div', { class: 'big-answer' }, game.reveal.answerText)) : null);
  } else if (st.phase === 'roundJudge') {
    body = h('div', { class: 'card center scene' }, h('div', { class: 'pause-icon' }, '🧐'), h('p', { class: 'judging' }, t.judging));
  } else if (st.phase === 'lobby') {
    body = h('div', { class: 'card center scene' },
      h('h2', {}, `${t.hi} ${me()}! 👋`),
      h('p', {}, t.waitStart),
      langPills(),
      game.settings.joker ? h('p', { class: 'joker-note' }, t.jokerLobby) : null,
      lobbyBox());
  } else if (st.phase === 'roundIntro') {
    const rs = (game.structure || [])[st.r] || {};
    const used = (game.jokers || {})[uid];
    const jk = Object.entries(game.jokers || {}).filter(([u, ri]) => ri === st.r && game.players?.[u]).map(([u]) => game.players[u].name);
    const title = roundTitle(st.r) || `${t.round} ${st.r + 1}`;
    body = h('div', { class: 'card center scene round-intro', style: enterStyle(`${code}_${st.r}`) },
      h('div', { class: 'round-no' }, t.roundOf.replace('{a}', st.r + 1).replace('{b}', (game.structure || []).length)),
      h('h2', { class: 'round-title' + titleSize(title) }, title),
      h('div', { class: 'round-pills' }, h('span', {}, `❓ ${rs.count} ${t.questions}`), h('span', {}, `⭐ ${t.maxPts.replace('{n}', rs.max ?? '?')}`)),
      game.settings.joker ? h('div', { class: 'joker-box' },
        h('h3', {}, t.jokerTitle),
        used === st.r ? h('p', { class: 'joker-active' }, t.jokerActive)
          : used !== undefined ? h('p', { class: 'muted' }, t.jokerUsed.replace('{n}', used + 1))
            : st.closed ? null : [h('p', {}, t.jokerExplain), h('button', { class: 'big joker-btn', onclick: playJoker }, t.jokerPlay)],
        h('p', { class: 'muted small' }, jk.length ? `${t.jokersPlayed} ${jk.map(n => '🃏 ' + n).join(', ')}` : t.jokerNone)) : null,
      h('p', { class: 'scene-wait' }, t.waitRound));
  } else if ((st.phase === 'question' || st.phase === 'locked' || st.phase === 'judge' || st.phase === 'reveal') && game.current) {
    const q = localQuestion(game.current, lang);
    const mine = game.answers?.[st.key]?.[uid];
    const has = mine !== undefined && mine !== null;
    const deadline = st.phase === 'question' && st.duration && st.startedAt ? st.startedAt + st.duration * 1000 : 0;
    const locked = st.phase !== 'question' || (deadline && serverNow() >= deadline);
    let answerUi;
    if (q.type === 'mc') {
      answerUi = h('div', { class: 'answers' }, list(q.options).map((o, i) =>
        h('button', { class: `ans ans-${i}` + (mine === i ? ' picked' : ''), disabled: locked ? true : null, onclick: () => sendAnswer(i) },
          h('span', { class: 'letter' }, 'ABCDEF'[i]), o)));
    } else if (q.type === 'tf') {
      answerUi = h('div', { class: 'answers two' },
        h('button', { class: 'ans ans-2' + (mine === true ? ' picked' : ''), disabled: locked ? true : null, onclick: () => sendAnswer(true) }, t.true),
        h('button', { class: 'ans ans-0' + (mine === false ? ' picked' : ''), disabled: locked ? true : null, onclick: () => sendAnswer(false) }, t.false));
    } else if (q.type === 'open') {
      const inp = h('input', { type: 'text', maxlength: 100, autocomplete: 'off', autocapitalize: 'sentences', value: has ? String(mine) : openDraft, disabled: locked ? true : null,
        placeholder: t.openPh, oninput: e => { openDraft = e.target.value; } });
      answerUi = h('form', { class: 'estimate-wrap', onsubmit: e => {
        e.preventDefault();
        const v = inp.value.trim().slice(0, 100);
        if (!v) return toast(t.openPh, 'err');
        sendAnswer(v);
      } },
      h('div', { class: 'estimate' },
        h('div', { class: 'est-field' }, inp),
        locked ? null : h('button', { type: 'submit' }, has ? t.change : t.send)));
    } else {
      const preview = h('div', { class: 'est-preview' });
      const showPreview = raw => {
        const v = parseEstimate(raw);
        preview.textContent = raw.trim() === '' ? '' : Number.isFinite(v) ? `${t.youAnswer} ${formatNumber(v)}${q.unit ? ' ' + q.unit : ''}` : t.fillNumber;
      };
      const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: has ? formatNumber(mine) : estimateDraft, disabled: locked ? true : null,
        placeholder: t.estimatePh, oninput: e => { estimateDraft = e.target.value; showPreview(e.target.value); } });
      answerUi = h('form', { class: 'estimate-wrap', onsubmit: e => {
        e.preventDefault();
        const v = parseEstimate(inp.value);
        if (!Number.isFinite(v)) return toast(t.fillNumber, 'err');
        sendAnswer(v);
      } },
      q.unit ? h('p', { class: 'unit-hint' }, t.unitHint, ' ', h('strong', {}, q.unit)) : null,
      // With a long unit (spuitelementen) the button goes under the field, so the field stays wide enough for the number.
      h('div', { class: 'estimate' + (q.unit && [...q.unit].length > 6 ? ' long-unit' : '') },
        h('div', { class: 'est-field' }, inp, q.unit ? h('span', { class: 'est-unit' }, q.unit) : null),
        locked ? null : h('button', { type: 'submit' }, has ? t.change : t.send)),
      preview);
      if (!has && estimateDraft) showPreview(estimateDraft);
    }
    let revealBox = null;
    if (locked && game.reveal) {
      const pts = game.reveal.pts;
      const rt = (game.reveal.tr && game.reveal.tr[lang]) || game.reveal;
      const right = game.reveal.right;
      const won = pts || right || {};
      // Nobody had the estimate exactly right: the closest player(s) win, and that deserves its own words.
      const nearly = q.type === 'estimate' && !game.reveal.exact;
      revealBox = h('div', { class: 'reveal' },
        pts || right ? h('div', { class: 'verdict ' + (won[uid] ? 'good' : 'bad') + (won[uid] && nearly ? ' nearly' : '') }, !won[uid] ? t.bad
          : nearly ? (Object.keys(won).length > 1 ? t.nearlyMore : t.nearly) + (pts ? `: +${pts[uid]}` : '!')
          : `${q.type === 'estimate' ? t.exact : t.good}!${pts ? ` +${pts[uid]}` : ''}`.replace('!!', '!')) : null,
        h('div', { class: 'muted' }, t.correct),
        h('div', { class: 'big-answer' }, rt.answerText),
        h('div', { class: 'muted' }, `${t.yousaid}: ${answerText(q, mine)}`),
        rt.explanation ? h('p', { class: 'explanation' }, '💡 ', rt.explanation) : null,
        myScoreBox());
    }
    const d = difficulty(q.difficulty);
    body = h('div', { class: 'card' },
      h('div', { class: 'row between' },
        st.tb ? h('span', { class: 'tb-badge' }, t.tbTitle) : h('span', { class: 'muted' }, `${[`${t.round} ${st.r + 1}`, roundTitle(st.r)].filter(Boolean).join(': ')} · ${st.q + 1}/${s[st.r]?.count}`),
        st.tb ? null : h('span', {}, h('span', { class: `badge diff-${d.key}` }, t.diff[d.key]), ` ${q.points} ${t.pts}`)),
      st.tb ? h('p', { class: 'center' }, t.tbYou) : null,
      h('h2', { class: 'qtext' }, q.text),
      imageBox(locked && game.reveal?.image ? game.reveal.image : q.image, { zoomHint: t.zoom, small: true }),
      deadline && !locked ? countdown(deadline, t.secondsLeft) : null,
      answerUi,
      q.type === 'estimate' && !locked ? h('p', { class: 'muted center rule' }, '🎯 ', st.tb ? t.tbRule : t.estimateRule) : null,
      !locked ? h('p', { class: 'center answer-hint' + (!has ? '' : waitingToSend(st.key) ? ' wait' : ' got'), 'data-key': st.key, 'data-got': has ? '1' : null }, has ? (waitingToSend(st.key) ? t.sending : t.received) : (q.type === 'mc' || q.type === 'tf' ? t.choose : t.chooseType)) : null,
      st.phase === 'judge' ? h('p', { class: 'judging center' }, t.judging) : null,
      locked && st.phase !== 'reveal' && st.phase !== 'judge' && !st.closed ? h('p', { class: 'timeup center' }, t.timeUp) : null,
      revealBox);
  } else if (st.phase === 'roundEnd') {
    body = h('div', { class: 'card center scene' },
      h('h2', {}, `${t.roundEnd} ${st.r + 1}`),
      game.settings.scoreWhen === 'end' ? h('p', {}, t.secret) : h('div', { class: 'scene-box' }, myScoreBox(true)),
      h('p', { class: 'muted' }, t.waitNext));
  } else if (st.phase === 'final') {
    const rows = list(game.final);
    const view = podiumView();
    body = view.done ? finalPage(rows) : h('div', { class: 'card center scene final-live' }, h('h2', {}, t.final),
      view.rolling ? drumLine(rows, view, t) : podiumAnnounce(rows, view.shown, t),
      podium(rows, uid, t, view.shown, { noRest: true }));
  } else {
    body = h('div', { class: 'card center' }, h('p', {}, t.waiting));
  }
  if (st.phase !== 'question') { estimateDraft = ''; openDraft = ''; }
  mount(app, head, body);
  const film = st.phase === 'final' && podiumView().film;
  syncFilm(film, film ? { rows: list(game.final), startAt: game.podiumAt, now: serverNow, theme: game.theme, t, myUid: uid } : null);
  if (st.phase === 'lobby' || st.phase === 'final') setTimeout(maybeUpdate, 500);
  startTicker(serverNow, () => { lastSig = ''; if (game) render(); });
}
