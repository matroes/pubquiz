import {
  configured, auth, r, get, set, update, remove, onValue, onAuthStateChanged, loginWithGoogle, signOut,
} from './fb.js';
import {
  DIFFICULTIES, TYPES, SCORE_WHEN, SCORE_WHO, difficulty, newQuestion, changeType, list, cleanQuiz,
  validateQuiz, publicQuestion, answerLabel, answerKey, questionPoints, totals, ranking, parseImport, makePrompt,
  LANGUAGES, langName, translationStatus, validTr, makeTranslatePrompt, applyTranslations, ui, formatNumber,
} from './logic.js';
import { h, mount, toast, notConfigured, podium, scoreboard, diffBadge } from './ui.js';

const app = document.getElementById('app');
let user = null;
let quizzes = {};
let unsubQuizzes = null;
let unsubGame = null;

if (!configured) mount(app, notConfigured());
else onAuthStateChanged(auth, u => {
  if (u && u.isAnonymous) { signOut(auth); return; }
  user = u;
  if (unsubQuizzes) { unsubQuizzes(); unsubQuizzes = null; }
  if (!u) return showLogin();
  unsubQuizzes = onValue(r(`hosts/${u.uid}/quizzes`), snap => {
    quizzes = snap.val() || {};
    if (currentView === 'list') showList();
  });
  const active = localStorage.getItem('activeGame');
  if (active) return showGame(active);
  showList();
});

let currentView = '';
function header(...extra) {
  return h('header', { class: 'top' },
    h('h1', {}, '🍻 Quizmaster'),
    h('div', { class: 'top-actions' }, extra,
      user ? h('button', { class: 'ghost small', onclick: () => signOut(auth) }, 'Uitloggen') : null));
}

function showLogin() {
  currentView = 'login';
  mount(app, header(), h('div', { class: 'card center' },
    h('h2', {}, 'Welkom, quizmaster'),
    h('p', {}, 'Log in met je Google-account om je quizzen te beheren.'),
    h('button', { class: 'big', onclick: () => loginWithGoogle().catch(e => toast('Inloggen mislukt: ' + e.message, 'err')) }, 'Inloggen met Google')));
}

// ---------------- Quiz list ----------------

function showList() {
  currentView = 'list';
  const ids = Object.keys(quizzes).sort((a, b) => (quizzes[b].updated || 0) - (quizzes[a].updated || 0));
  mount(app, header(),
    h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('h2', {}, 'Mijn quizzen'),
        h('button', { onclick: createQuiz }, '+ Nieuwe quiz')),
      ids.length ? h('ul', { class: 'quiz-list' }, ids.map(id => {
        const q = quizzes[id];
        const rounds = list(q.rounds);
        const n = rounds.reduce((s, rd) => s + list(rd.questions).length, 0);
        return h('li', {},
          h('div', {}, h('strong', {}, q.title || 'Naamloze quiz'),
            h('div', { class: 'muted' }, `${rounds.length} ronde(s), ${n} vragen`)),
          h('div', { class: 'row' },
            h('button', { class: 'ghost', onclick: () => showEditor(id) }, 'Bewerken'),
            h('button', { onclick: () => showStart(id) }, '▶ Spelen')));
      })) : h('p', { class: 'muted' }, 'Je hebt nog geen quizzen. Maak er een met de knop hierboven.')),
    h('div', { class: 'card' },
      h('h3', {}, 'Back-up terugzetten'),
      h('p', { class: 'muted' }, 'Heb je eerder een quiz als back-up opgeslagen? Kies het bestand om hem terug te zetten.'),
      h('input', { type: 'file', accept: '.json,application/json', onchange: restoreBackup })));
}

async function createQuiz() {
  const id = 'q' + Date.now().toString(36);
  const quiz = { title: 'Nieuwe quiz', updated: Date.now(), rounds: [{ title: 'Ronde 1', questions: [] }] };
  await set(r(`hosts/${user.uid}/quizzes/${id}`), quiz);
  showEditor(id);
}

async function restoreBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const res = parseImport(await file.text());
    if (!res.quiz) throw new Error('Dit is geen back-upbestand van een hele quiz.');
    const id = 'q' + Date.now().toString(36);
    await set(r(`hosts/${user.uid}/quizzes/${id}`), { ...res.quiz, updated: Date.now() });
    toast('Quiz teruggezet ✓');
  } catch (err) { toast(err.message, 'err'); }
}

// ---------------- Editor ----------------

let editId = null;
let edit = null;
let saveTimer = null;

function showEditor(id) {
  currentView = 'edit';
  editId = id;
  edit = cleanQuiz(quizzes[id] || {});
  if (!edit.rounds.length) edit.rounds.push({ title: 'Ronde 1', questions: [] });
  renderEditor();
}

function scheduleSave() {
  const status = document.getElementById('savestatus');
  if (status) status.textContent = 'Opslaan…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 600);
}

async function saveNow() {
  clearTimeout(saveTimer);
  try {
    await set(r(`hosts/${user.uid}/quizzes/${editId}`), { ...edit, updated: Date.now() });
    const status = document.getElementById('savestatus');
    if (status) status.textContent = 'Opgeslagen ✓';
  } catch (e) { toast('Opslaan mislukt: ' + e.message, 'err'); }
}

function structural(fn) { return () => { fn(); renderEditor(); scheduleSave(); }; }

function renderEditor() {
  const scrollY = window.scrollY;
  mount(app, header(h('span', { id: 'savestatus', class: 'muted' }, 'Opgeslagen ✓')),
    h('div', { class: 'row' },
      h('button', { class: 'ghost', onclick: async () => { await saveNow(); showList(); } }, '← Terug naar mijn quizzen'),
      h('button', { onclick: async () => { await saveNow(); showStart(editId); } }, '▶ Spelen')),
    h('div', { class: 'card' },
      h('label', {}, 'Naam van de quiz'),
      h('input', { class: 'title-input', value: edit.title, oninput: e => { edit.title = e.target.value; scheduleSave(); } })),
    translationCard(),
    edit.rounds.map((round, ri) => roundCard(round, ri)),
    h('button', { class: 'wide', onclick: structural(() => edit.rounds.push({ title: `Ronde ${edit.rounds.length + 1}`, questions: [] })) }, '+ Ronde toevoegen'),
    h('div', { class: 'card danger-zone' },
      h('button', { class: 'ghost', onclick: downloadBackup }, '💾 Back-up downloaden'),
      h('button', { class: 'danger', onclick: deleteQuiz }, '🗑 Quiz verwijderen')));
  window.scrollTo(0, scrollY);
}

function translationCard() {
  const langs = edit.languages;
  const paste = h('textarea', { rows: 5, placeholder: 'Plak hier het antwoord van Claude (het JSON-blok)…' });
  return h('details', { class: 'card', open: langs.length ? true : null },
    h('summary', {}, h('strong', {}, '🌍 Andere talen voor spelers'),
      h('span', { class: 'muted' }, langs.length ? ` · ${langs.map(langName).join(', ')}` : ' · alleen Nederlands')),
    h('p', { class: 'muted' }, 'Spelers kiezen op hun telefoon hun taal. Vink aan welke talen je wilt aanbieden.'),
    h('div', { class: 'row wrap' }, LANGUAGES.map(l => h('label', { class: 'inline lang-pick' },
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
      h('button', { onclick: async () => {
        const text = makeTranslatePrompt(edit, langs);
        if (!text) return toast('Alles is al vertaald ✓');
        try { await navigator.clipboard.writeText(text); toast('Vertaalopdracht gekopieerd. Plak hem in een gesprek met Claude.'); }
        catch { paste.value = text; toast('Kopiëren lukte niet; de opdracht staat in het vak hieronder.'); }
      } }, '📋 Kopieer vertaalopdracht'),
      paste,
      h('button', { onclick: () => {
        try { const n = applyTranslations(edit, paste.value); renderEditor(); scheduleSave(); toast(`${n} vertalingen toegevoegd ✓`); }
        catch (e) { toast(e.message, 'err'); }
      } }, 'Vertalingen toevoegen')) : null);
}

function roundCard(round, ri) {
  return h('section', { class: 'card round' },
    h('div', { class: 'row between' },
      h('h2', {}, `Ronde ${ri + 1}`),
      h('div', { class: 'row' },
        ri > 0 ? h('button', { class: 'ghost small', title: 'Omhoog', onclick: structural(() => swap(edit.rounds, ri, ri - 1)) }, '↑') : null,
        ri < edit.rounds.length - 1 ? h('button', { class: 'ghost small', title: 'Omlaag', onclick: structural(() => swap(edit.rounds, ri, ri + 1)) }, '↓') : null,
        h('button', { class: 'ghost small', title: 'Ronde verwijderen', onclick: () => {
          if (round.questions.length && !confirm(`Ronde ${ri + 1} met ${round.questions.length} vragen verwijderen?`)) return;
          structural(() => edit.rounds.splice(ri, 1))();
        } }, '🗑'))),
    h('label', {}, 'Onderwerp / naam van de ronde'),
    h('input', { value: round.title, placeholder: 'Bijv. "De vishobby van oom Kees"', oninput: e => { round.title = e.target.value; scheduleSave(); } }),
    round.questions.map((q, qi) => questionCard(round, q, qi)),
    h('div', { class: 'row wrap' },
      TYPES.map(t => h('button', { class: 'ghost', onclick: structural(() => round.questions.push(newQuestion(t.key))) }, `+ ${t.label.split(' (')[0]}`)),
      h('button', { onclick: () => openSuggest(ri) }, '✨ Vragen laten voorstellen / importeren')));
}

function questionCard(round, q, qi) {
  const qs = round.questions;
  const replace = nq => { qs[qi] = nq; };
  const groupName = 'ans' + Math.random().toString(36).slice(2);
  const answerArea = () => {
    if (q.type === 'mc') {
      return h('div', { class: 'options' },
        h('div', { class: 'muted' }, 'Antwoordopties (zet het rondje bij het goede antwoord):'),
        q.options.map((opt, oi) => h('div', { class: 'opt-row' },
          h('input', { type: 'radio', name: groupName, checked: q.answer === oi, onchange: () => { q.answer = oi; scheduleSave(); } }),
          h('input', { value: opt, placeholder: `Optie ${'ABCDEF'[oi]}`, oninput: e => { q.options[oi] = e.target.value; scheduleSave(); } }),
          q.options.length > 2 ? h('button', { class: 'ghost small', title: 'Optie weghalen', onclick: structural(() => {
            q.options.splice(oi, 1);
            if (q.answer >= q.options.length) q.answer = 0; else if (q.answer > oi) q.answer--;
          }) }, '✕') : null)),
        q.options.length < 6 ? h('button', { class: 'ghost small', onclick: structural(() => q.options.push('')) }, '+ optie') : null);
    }
    if (q.type === 'tf') {
      const name = groupName;
      return h('div', { class: 'row' },
        h('label', { class: 'inline' }, h('input', { type: 'radio', name, checked: q.answer === true, onchange: () => { q.answer = true; scheduleSave(); } }), ' Waar'),
        h('label', { class: 'inline' }, h('input', { type: 'radio', name, checked: q.answer === false, onchange: () => { q.answer = false; scheduleSave(); } }), ' Niet waar'));
    }
    return h('div', { class: 'row' },
      h('div', {}, h('label', {}, 'Juiste antwoord (getal)'),
        h('input', { type: 'number', step: 'any', value: q.answer, oninput: e => { q.answer = Number(e.target.value); scheduleSave(); } })),
      h('div', {}, h('label', {}, 'Eenheid (mag leeg)'),
        h('input', { value: q.unit || '', placeholder: 'bijv. km, jaar, kg', oninput: e => { q.unit = e.target.value; scheduleSave(); } })));
  };
  return h('div', { class: 'question' },
    h('div', { class: 'row between wrap' },
      h('strong', {}, `Vraag ${qi + 1}`),
      h('div', { class: 'row wrap' },
        h('select', { onchange: e => { replace(changeType(q, e.target.value)); renderEditor(); scheduleSave(); } },
          TYPES.map(t => h('option', { value: t.key, selected: t.key === q.type ? 'selected' : null }, t.label))),
        h('select', { onchange: e => { q.difficulty = e.target.value; q.points = difficulty(q.difficulty).points; renderEditor(); scheduleSave(); } },
          DIFFICULTIES.map(d => h('option', { value: d.key, selected: d.key === q.difficulty ? 'selected' : null }, d.label))),
        h('label', { class: 'inline' }, 'Punten ',
          h('input', { type: 'number', min: 1, class: 'points', value: q.points, oninput: e => { q.points = Math.max(1, Number(e.target.value) || 1); scheduleSave(); } })),
        qi > 0 ? h('button', { class: 'ghost small', onclick: structural(() => swap(qs, qi, qi - 1)) }, '↑') : null,
        qi < qs.length - 1 ? h('button', { class: 'ghost small', onclick: structural(() => swap(qs, qi, qi + 1)) }, '↓') : null,
        h('button', { class: 'ghost small', title: 'Vraag verwijderen', onclick: structural(() => qs.splice(qi, 1)) }, '🗑'))),
    h('textarea', { rows: 2, placeholder: 'Typ hier de vraag…', oninput: e => { q.text = e.target.value; scheduleSave(); } }, q.text),
    answerArea(),
    h('textarea', { rows: 2, class: 'explain', placeholder: 'Uitleg of "wist je dat…" (wordt getoond na het antwoord)', oninput: e => { q.explanation = e.target.value; scheduleSave(); } }, q.explanation || ''));
}

function swap(arr, a, b) { [arr[a], arr[b]] = [arr[b], arr[a]]; }

function downloadBackup() {
  const blob = new Blob([JSON.stringify({ format: 'quiz-backup', quiz: edit }, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `${(edit.title || 'quiz').replace(/[^\w\- ]/g, '')}.json` });
  document.body.append(a); a.click(); a.remove();
}

async function deleteQuiz() {
  if (!confirm(`Quiz "${edit.title}" echt verwijderen? Dit kan niet ongedaan worden.`)) return;
  clearTimeout(saveTimer);
  await remove(r(`hosts/${user.uid}/quizzes/${editId}`));
  showList();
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
    h('option', { value: 'schatting' }, 'Alleen schatvragen'));
  const paste = h('textarea', { rows: 8, placeholder: 'Plak hier het antwoord van Claude (het JSON-blok)…' });
  const close = () => dlg.remove();
  const dlg = h('div', { class: 'modal', onclick: e => { if (e.target === dlg) close(); } },
    h('div', { class: 'card modal-body' },
      h('div', { class: 'row between' }, h('h2', {}, `✨ Vragen voor ronde ${ri + 1}`), h('button', { class: 'ghost small', onclick: close }, '✕')),
      h('h3', {}, '1. Opdracht voor Claude maken'),
      h('label', {}, 'Onderwerp'), topic,
      h('div', { class: 'row wrap' },
        h('div', {}, h('label', {}, 'Aantal vragen'), count),
        h('div', {}, h('label', {}, 'Moeilijkheid'), diff),
        h('div', {}, h('label', {}, 'Vraagvorm'), types)),
      h('button', { onclick: async () => {
        const text = makePrompt({ topic: topic.value || round.title || 'algemene kennis', count: Number(count.value) || 8, diff: diff.value, types: types.value });
        try { await navigator.clipboard.writeText(text); toast('Opdracht gekopieerd. Plak hem in een gesprek met Claude.'); }
        catch { paste.value = text; toast('Kopiëren lukte niet; de opdracht staat in het vak hieronder.'); }
      } }, '📋 Kopieer opdracht'),
      h('p', { class: 'muted' }, 'Plak de opdracht in Claude (app of claude.ai) en kopieer het antwoord terug naar hieronder.'),
      h('h3', {}, '2. Antwoord van Claude importeren'),
      paste,
      h('button', { onclick: () => {
        try {
          const res = parseImport(paste.value);
          if (res.quiz) throw new Error('Dit is een back-up van een hele quiz. Gebruik "Back-up terugzetten" op de startpagina.');
          const qs = res.rounds.flatMap(x => x.questions);
          if (!qs.length) throw new Error('Geen vragen gevonden.');
          round.questions.push(...qs);
          if ((!round.title || /^Ronde \d+$/.test(round.title)) && res.rounds[0].title) round.title = res.rounds[0].title;
          close(); renderEditor(); scheduleSave();
          toast(`${qs.length} vragen toegevoegd. Controleer ze even ✓`);
        } catch (e) { toast(e.message, 'err'); }
      } }, 'Vragen toevoegen aan deze ronde')));
  document.body.append(dlg);
}

// ---------------- Start a game ----------------

function showStart(id) {
  currentView = 'start';
  const quiz = cleanQuiz(quizzes[id] || {});
  const problems = validateQuiz(quiz);
  const settings = { scoreWhen: 'round', scoreWho: 'all' };
  const radios = (opts, key) => h('div', { class: 'radios' }, opts.map(o => h('label', { class: 'inline block' },
    h('input', { type: 'radio', name: key, checked: settings[key] === o.key, onchange: () => { settings[key] = o.key; } }), ' ', o.label)));
  mount(app, header(),
    h('button', { class: 'ghost', onclick: showList }, '← Terug'),
    h('div', { class: 'card' },
      h('h2', {}, `▶ ${quiz.title}`),
      h('p', { class: 'muted' }, quiz.rounds.map((rd, i) => `Ronde ${i + 1}: ${rd.title || '(geen naam)'} (${rd.questions.length})`).join(' · ')),
      problems.length ? h('div', { class: 'warn' }, h('strong', {}, 'Nog even nakijken:'), h('ul', {}, problems.map(p => h('li', {}, p)))) : null,
      h('h3', {}, 'Wanneer zien spelers de score?'), radios(SCORE_WHEN, 'scoreWhen'),
      h('h3', {}, 'Welke score zien ze?'), radios(SCORE_WHO, 'scoreWho'),
      h('p', { class: 'muted' }, 'Aan het einde ziet iedereen altijd het podium.'),
      h('button', { class: 'big', disabled: problems.length ? true : null, onclick: () => startGame(quiz, settings) }, 'Quiz openen voor spelers')));
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
async function startGame(quiz, settings) {
  let code;
  for (let i = 0; i < 10; i++) {
    code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    if (!(await get(r(`games/${code}/host`))).exists()) break;
  }
  const rounds = quiz.rounds.filter(rd => rd.questions.length);
  const playQuiz = { title: quiz.title, languages: quiz.languages || [], rounds };
  await set(r(`hosts/${user.uid}/games/${code}`), playQuiz);
  await set(r(`games/${code}`), {
    host: user.uid, title: quiz.title, created: Date.now(), settings,
    languages: quiz.languages || [],
    structure: rounds.map(rd => {
      const tr = {};
      Object.entries(rd.tr || {}).forEach(([l, t]) => { if (t && t.title && t.src === rd.title) tr[l] = t.title; });
      return { title: rd.title || '', count: rd.questions.length, tr };
    }),
    state: { phase: 'lobby', r: 0, q: 0, key: '' },
  });
  localStorage.setItem('activeGame', code);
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
  const qsnap = await get(r(`hosts/${user.uid}/games/${code}`));
  if (!qsnap.exists()) { localStorage.removeItem('activeGame'); return showList(); }
  playQuiz = cleanQuiz(qsnap.val());
  if (unsubGame) unsubGame();
  unsubGame = onValue(r(`games/${code}`), snap => {
    game = snap.val();
    if (!game) { stopGame(); return; }
    renderGame();
  });
}

function stopGame() {
  if (unsubGame) { unsubGame(); unsubGame = null; }
  localStorage.removeItem('activeGame');
  game = null; peek = false;
  showList();
}

const joinUrl = () => new URL(`index.html?code=${gameCode}`, location.href).href;
const players = () => game.players || {};
const playerCount = () => Object.keys(players()).length;
const cur = () => playQuiz.rounds[game.state.r].questions[game.state.q];

function currentTotals(lastR, lastQ) {
  return totals(playQuiz, game.answers, lastR, lastQ, players());
}

function publishScores(lastR, lastQ, label) {
  return { scores: currentTotals(lastR, lastQ), scoresLabel: label };
}

async function goQuestion(ri, qi) {
  const q = playQuiz.rounds[ri].questions[qi];
  await update(r(`games/${gameCode}`), {
    state: { phase: 'question', r: ri, q: qi, key: answerKey(ri, qi) },
    current: publicQuestion(q),
    reveal: null,
  });
}

async function revealAnswer() {
  const { r: ri, q: qi } = game.state;
  const q = cur();
  const reveal = { answerText: answerLabel(q, q.answer), explanation: q.explanation || '', tr: {} };
  Object.entries(validTr(q)).forEach(([l, t]) => {
    let answerText = reveal.answerText;
    if (q.type === 'mc') answerText = list(t.options)[q.answer] || answerText;
    if (q.type === 'tf') answerText = ui(l)[q.answer ? 'true' : 'false'].slice(2);
    if (q.type === 'estimate') answerText = formatNumber(q.answer) + ((t.unit || q.unit) ? ' ' + (t.unit || q.unit) : '');
    reveal.tr[l] = { answerText, explanation: t.explanation || reveal.explanation };
  });
  const upd = { 'state/phase': 'reveal' };
  if (game.settings.scoreWhen === 'question') {
    reveal.pts = questionPoints(q, (game.answers || {})[answerKey(ri, qi)]);
    Object.assign(upd, publishScores(ri, qi, `Na ronde ${ri + 1}, vraag ${qi + 1}`));
  }
  upd.reveal = reveal;
  await update(r(`games/${gameCode}`), upd);
}

async function next() {
  const { r: ri, q: qi } = game.state;
  if (qi + 1 < playQuiz.rounds[ri].questions.length) return goQuestion(ri, qi + 1);
  const upd = { state: { phase: 'roundEnd', r: ri, q: qi, key: '' }, current: null, reveal: null };
  if (game.settings.scoreWhen !== 'end') Object.assign(upd, publishScores(ri, qi, `Na ronde ${ri + 1}`));
  await update(r(`games/${gameCode}`), upd);
}

async function nextRound() {
  const ri = game.state.r;
  if (ri + 1 < playQuiz.rounds.length) return goQuestion(ri + 1, 0);
  const lastR = playQuiz.rounds.length - 1;
  const lastQ = playQuiz.rounds[lastR].questions.length - 1;
  const scores = currentTotals(lastR, lastQ);
  await update(r(`games/${gameCode}`), {
    state: { phase: 'final', r: ri, q: 0, key: '' }, current: null, reveal: null,
    scores, scoresLabel: 'Eindstand', final: ranking(scores, players()),
  });
}

function hostStandings() {
  const { r: ri, q: qi, phase } = game.state;
  const lastQ = phase === 'question' ? qi - 1 : qi;
  return ranking(currentTotals(ri, lastQ), players());
}

function renderGame() {
  const st = game.state;
  const s = game.structure || [];
  const endBtn = h('button', { class: 'ghost small', onclick: async () => {
    if (!confirm('Quiz afsluiten? Spelers worden eruit gegooid.')) return;
    await remove(r(`games/${gameCode}`));
    await remove(r(`hosts/${user.uid}/games/${gameCode}`));
    stopGame();
  } }, 'Quiz afsluiten');
  const showPublicBoard = game.scores && game.settings.scoreWho === 'all' && (st.phase === 'roundEnd' || (st.phase === 'reveal' && game.settings.scoreWhen === 'question'));
  const peekBox = h('div', { class: 'card peek' },
    h('button', { class: 'ghost small', onclick: () => { peek = !peek; renderGame(); } }, peek ? 'Verberg stand' : '👀 Stand bekijken (alleen voor jou)'),
    peek ? scoreboard(hostStandings()) : null);

  let body;
  if (st.phase === 'lobby') {
    const ps = Object.values(players());
    body = h('div', { class: 'card center stage' },
      h('h2', {}, game.title),
      h('p', {}, 'Ga op je telefoon naar'),
      h('p', { class: 'url' }, joinUrl()),
      h('p', {}, 'en vul deze code in:'),
      h('div', { class: 'code' }, gameCode),
      h('h3', {}, `${ps.length} speler(s)`),
      h('div', { class: 'chips' }, ps.map(p => h('span', { class: 'chip' }, p.name))),
      h('button', { class: 'big', disabled: ps.length ? null : true, onclick: () => goQuestion(0, 0) }, 'Start de quiz'));
  } else if (st.phase === 'question' || st.phase === 'reveal') {
    const q = cur();
    const answers = (game.answers || {})[st.key] || {};
    const answered = Object.keys(answers).length;
    const pts = st.phase === 'reveal' ? questionPoints(q, answers) : {};
    const right = Object.keys(pts).length;
    body = h('div', { class: 'card stage' },
      h('div', { class: 'row between' },
        h('span', { class: 'muted' }, `Ronde ${st.r + 1}: ${s[st.r]?.title || ''} · Vraag ${st.q + 1}/${s[st.r]?.count}`),
        h('span', {}, diffBadge(difficulty(q.difficulty)), ` ${q.points} pnt`)),
      h('h2', { class: 'qtext' }, q.text),
      q.type === 'mc' ? h('ol', { class: 'host-opts', type: 'A' }, list(q.options).map((o, i) =>
        h('li', { class: st.phase === 'reveal' && i === q.answer ? 'correct' : '' }, o))) : null,
      q.type === 'tf' ? h('p', { class: 'muted' }, 'Waar of niet waar?') : null,
      q.type === 'estimate' ? h('p', { class: 'muted' }, `Schatvraag: wie het dichtstbij zit, wint${q.unit ? ` (in ${q.unit})` : ''}.`) : null,
      st.phase === 'question'
        ? h('div', {},
          h('p', { class: 'answered' }, `${answered} van ${playerCount()} spelers hebben geantwoord`),
          h('button', { class: 'big', onclick: revealAnswer }, 'Toon het antwoord'))
        : h('div', {},
          h('div', { class: 'reveal' }, h('div', { class: 'muted' }, 'Het juiste antwoord'), h('div', { class: 'big-answer' }, answerLabel(q, q.answer))),
          q.explanation ? h('p', { class: 'explanation' }, '💡 ', q.explanation) : null,
          h('p', { class: 'muted' }, q.type === 'estimate'
            ? `Dichtstbij: ${Object.keys(pts).map(u => `${players()[u]?.name} (${answerLabel(q, answers[u])})`).join(', ') || 'niemand'}`
            : `${right} van ${answered} hadden het goed`),
          showPublicBoard ? h('div', {}, h('h3', {}, 'Tussenstand'), scoreboard(ranking(game.scores, players()))) : null,
          h('button', { class: 'big', onclick: next },
            st.q + 1 < s[st.r].count ? 'Volgende vraag →' : 'Einde van de ronde')));
  } else if (st.phase === 'roundEnd') {
    const last = st.r + 1 >= s.length;
    body = h('div', { class: 'card center stage' },
      h('h2', {}, `Einde van ronde ${st.r + 1}`),
      h('p', { class: 'muted' }, s[st.r]?.title || ''),
      showPublicBoard ? h('div', {}, h('h3', {}, 'Tussenstand'), scoreboard(ranking(game.scores, players()))) :
        h('p', {}, game.settings.scoreWhen === 'end' ? 'De stand blijft geheim tot het einde 🤫' : 'Spelers zien nu hun eigen score op hun telefoon.'),
      h('button', { class: 'big', onclick: nextRound }, last ? '🏆 Naar de uitslag' : `Start ronde ${st.r + 2}: ${s[st.r + 1]?.title || ''}`));
  } else if (st.phase === 'final') {
    body = h('div', { class: 'card center stage' },
      h('h2', {}, '🏁 Eindstand'),
      podium(list(game.final)));
  }
  mount(app, header(endBtn), body, st.phase !== 'lobby' && st.phase !== 'final' ? peekBox : null);
}
