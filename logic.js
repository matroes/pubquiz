// Pure quiz logic: no Firebase, no DOM. Shared by the quizmaster and player pages.

export const DIFFICULTIES = [
  { key: 'makkelijk', label: 'Makkelijk', points: 1 },
  { key: 'gemiddeld', label: 'Gemiddeld', points: 2 },
  { key: 'moeilijk', label: 'Moeilijk', points: 3 },
  { key: 'niemand', label: 'Niemand weet dit', points: 4 },
];

export const TYPES = [
  { key: 'mc', label: 'Meerkeuze', short: '🔘 Meerkeuze', help: 'Spelers kiezen uit 2 tot 6 antwoorden.' },
  { key: 'tf', label: 'Waar / niet waar', short: '✔️ Waar / niet waar', help: 'Spelers kiezen waar of niet waar.' },
  { key: 'estimate', label: 'Schatvraag (dichtstbij wint)', short: '🔢 Schatvraag', help: 'Spelers typen een getal. Wie het dichtst bij het juiste antwoord zit, krijgt de punten.' },
  { key: 'open', label: 'Open vraag (jij keurt goed of fout)', short: '✍️ Open vraag', help: 'Spelers typen zelf een antwoord. Antwoorden die gelijk zijn aan het goede antwoord of een van de andere goede antwoorden, keurt de app alvast goed. De rest keur jij goed of fout voordat het antwoord verschijnt.' },
];

export const SCORE_WHEN = [
  { key: 'question', label: 'Na elke vraag' },
  { key: 'round', label: 'Na elke ronde' },
  { key: 'end', label: 'Alleen aan het einde' },
];

export const TIMER_MODES = [
  { key: 'off', label: 'Geen timer: jij bepaalt het tempo' },
  { key: 'lock', label: 'Timer: als de tijd om is, gaan de antwoorden op slot. Jij klikt zelf verder.' },
  { key: 'auto', label: 'Timer: als de tijd om is, verschijnt het antwoord en gaat de quiz vanzelf door' },
];
export const AUTO_NEXT_SECONDS = 10;

// Seconds for this question, or 0 when there is no timer.
export function questionSeconds(q, settings) {
  const t = settings && settings.timer;
  if (!t || t.mode === 'off') return 0;
  return Number(q.seconds) > 0 ? Number(q.seconds) : (Number(t.seconds) || 30);
}

export const SCORE_WHO = [
  { key: 'own', label: 'Iedereen ziet alleen zijn eigen score' },
  { key: 'all', label: 'Iedereen ziet de hele stand' },
];

export function difficulty(key) {
  return DIFFICULTIES.find(d => d.key === key) || DIFFICULTIES[1];
}

export function newQuestion(type = 'mc', diff = 'gemiddeld') {
  const q = { type, text: '', difficulty: diff, points: difficulty(diff).points, explanation: '' };
  if (type === 'mc') { q.options = ['', '', '', '']; q.answer = null; } // no right answer yet: the editor asks for it
  if (type === 'tf') { q.answer = true; }
  if (type === 'estimate') { q.answer = ''; q.unit = ''; }
  if (type === 'open') { q.answer = ''; q.alternatives = ''; }
  return q;
}

export function changeType(q, type) {
  const n = newQuestion(type, q.difficulty);
  n.text = q.text; n.points = q.points; n.explanation = q.explanation;
  if (q.image) n.image = q.image;
  if (q.answerImage) n.answerImage = q.answerImage;
  if (type === 'mc' && Array.isArray(q.options)) n.options = q.options;
  return n;
}

// Firebase turns arrays into objects in some cases; always read lists through this.
export function list(x) {
  if (!x) return [];
  if (Array.isArray(x)) return x.filter(v => v !== undefined && v !== null);
  return Object.keys(x).sort((a, b) => Number(a) - Number(b)).map(k => x[k]);
}

export function cleanQuiz(quiz) {
  const rounds = list(quiz.rounds).map(r => ({
    title: r.title || '',
    tr: r.tr || {},
    ...(r.theme && r.theme.key ? { theme: { key: r.theme.key } } : {}), // v11.5: a decor for this round only
    questions: list(r.questions).map(q => ({ ...q, tr: q.tr || {}, options: q.type === 'mc' ? list(q.options) : undefined })),
  }));
  rounds.forEach(r => r.questions.forEach(q => { if (q.options === undefined) delete q.options; }));
  const tb = quiz.tiebreaker && String(quiz.tiebreaker.text || '').trim() && Number.isFinite(Number(quiz.tiebreaker.answer)) && String(quiz.tiebreaker.answer) !== ''
    ? { text: String(quiz.tiebreaker.text).trim(), answer: Number(quiz.tiebreaker.answer), unit: quiz.tiebreaker.unit || '' } : null;
  return { title: quiz.title || 'Naamloze quiz', theme: quiz.theme && quiz.theme.key ? quiz.theme : null, baseLang: quiz.baseLang || 'nl', languages: list(quiz.languages).filter(l => l !== (quiz.baseLang || 'nl')), rounds, tiebreaker: tb };
}

export function validateQuiz(quiz) {
  const problems = [];
  const rounds = list(quiz.rounds);
  if (!rounds.some(r => list(r.questions).length)) problems.push('De quiz heeft nog geen vragen.');
  rounds.forEach((r, ri) => list(r.questions).forEach((q, qi) => {
    const where = `Ronde ${ri + 1}, vraag ${qi + 1}`;
    if (!String(q.text || '').trim()) problems.push(`${where}: de vraag is leeg.`);
    if (q.type === 'mc') {
      const opts = list(q.options);
      if (opts.filter(o => String(o).trim()).length < 2) problems.push(`${where}: vul minstens 2 antwoordopties in.`);
      if (!String(opts[q.answer] ?? '').trim()) problems.push(`${where}: het goede antwoord is leeg.`);
    }
    if (q.type === 'estimate' && !isNumber(q.answer)) problems.push(`${where}: vul een getal in als antwoord.`);
    if (q.type === 'open' && !String(q.answer || '').trim()) problems.push(`${where}: vul het goede antwoord in.`);
  }));
  return problems;
}

const isNumber = v => String(v ?? '').trim() !== '' && Number.isFinite(Number(v));

// v11: the check while typing in the editor. Every problem names the field it belongs to:
// 'text', 'answer', 'image', 'answerImage' or 'opt0' … 'opt5'. imageFails(url) tells whether a linked picture didn't load.
export function questionProblems(q, imageFails = () => false) {
  const out = [];
  const add = (f, msg) => out.push({ f, msg });
  if (!String(q.text || '').trim()) add('text', 'Typ hier de vraag.');
  if (q.type === 'mc') {
    const opts = list(q.options).map(o => String(o).trim());
    const seen = new Map();
    if (opts.filter(Boolean).length < 2) add('answer', 'Vul minstens 2 antwoorden in.');
    else opts.forEach((o, i) => { if (!o) add('opt' + i, 'Deze optie is leeg. Vul hem in of haal hem weg met ✕.'); });
    opts.forEach((o, i) => {
      const k = o.toLowerCase();
      if (!k) return;
      if (seen.has(k)) add('opt' + i, `Dit antwoord staat er twee keer (ook bij ${'ABCDEF'[seen.get(k)]}).`);
      else seen.set(k, i);
    });
    if (q.answer === null || q.answer === undefined || !(q.answer in opts)) add('answer', 'Zet het rondje bij het goede antwoord.');
  }
  if (q.type === 'estimate' && !isNumber(q.answer)) add('answer', 'Vul het juiste getal in.');
  if (q.type === 'open' && !String(q.answer || '').trim()) add('answer', 'Vul het goede antwoord in, anders kan niemand punten krijgen.');
  for (const f of ['image', 'answerImage']) if (q[f]?.url && imageFails(q[f].url)) add(f, 'Deze afbeelding laadt niet. Kies een andere link.');
  return out;
}

// What players may see before the reveal (no answer!).
export function publicQuestion(q) {
  const p = { type: q.type, text: q.text, difficulty: q.difficulty, points: Number(q.points) || 1 };
  if (q.type === 'mc') p.options = list(q.options).map(String);
  if (q.type === 'estimate') p.unit = q.unit || '';
  if (q.image && (q.image.url || q.image.id)) p.image = q.image.url ? { url: String(q.image.url) } : { id: q.image.id, owner: q.image.owner };
  const tr = {};
  Object.entries(validTr(q)).forEach(([lang, t]) => {
    tr[lang] = { text: t.text || '' };
    if (q.type === 'mc') tr[lang].options = list(t.options).map(String);
    if (q.type === 'estimate') tr[lang].unit = t.unit || '';
  });
  if (Object.keys(tr).length) p.tr = tr;
  return p;
}

export function answerLabel(q, value, lang = 'nl') {
  if (value === undefined || value === null) return ui(lang).noAnswer;
  if (q.type === 'mc') return list(q.options)[value] ?? '?';
  if (q.type === 'tf') return ui(lang)[value ? 'true' : 'false'].slice(2);
  if (q.type === 'estimate') return formatNumber(value) + (q.unit ? ' ' + q.unit : '');
  return String(value);
}

// Open answers: compare without capitals, spaces, accents and punctuation ("Parijs!" = "parijs").
export function normAnswer(v) {
  return String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
// Normalized answers that count as right: the main answer plus the alternatives (one per line or separated by ;).
export function openAccepted(q) {
  const trAnswers = Object.values(validTr(q)).map(t => t.answer);
  return [...new Set([q.answer, ...String(q.alternatives || '').split(/[;\n]/), ...trAnswers].map(normAnswer).filter(Boolean))];
}

export function formatNumber(n) {
  const x = Number(n);
  return Number.isFinite(x) ? x.toLocaleString('nl-NL') : String(n);
}

// Round name without a repeated default name like "Ronde 2".
export const roundName = t => (/^(ronde|round) \d+$/i.test(String(t || '').trim()) ? '' : (t || ''));

export const answerKey = (r, q) => `${r}_${q}`;

// Points per player for one question. answers = { uid: value }.
// judged = the normalized open answers the quizmaster marked as right (open questions only).
export function questionPoints(q, answers, judged) {
  const pts = {};
  if (!answers) return pts;
  const points = Number(q.points) || 1;
  const entries = Object.entries(answers);
  if (q.type === 'estimate') {
    const target = Number(q.answer);
    let best = Infinity;
    const diffs = entries.map(([u, v]) => [u, Math.abs(Number(v) - target)]).filter(([, d]) => Number.isFinite(d));
    diffs.forEach(([, d]) => { if (d < best) best = d; });
    diffs.forEach(([u, d]) => { if (d === best) pts[u] = points; });
  } else if (q.type === 'open') {
    const ok = new Set(judged ? Object.keys(judged).filter(k => judged[k]) : openAccepted(q));
    entries.forEach(([u, v]) => { if (ok.has(normAnswer(v))) pts[u] = points; });
  } else {
    entries.forEach(([u, v]) => { if (v === q.answer) pts[u] = points; });
  }
  return pts;
}

// Totals for all questions up to and including (lastR, lastQ).
// A joker (jokers[uid] = round index) doubles that player's points in that round.
// Players who were removed by the quizmaster no longer count.
export function totals(quiz, allAnswers, lastR, lastQ, players = {}, jokers = {}, judge = {}) {
  const t = {};
  const only = Object.keys(players || {}).length ? players : null;
  Object.keys(players || {}).forEach(u => { t[u] = 0; });
  list(quiz.rounds).forEach((round, r) => list(round.questions).forEach((q, qi) => {
    if (r > lastR || (r === lastR && qi > lastQ)) return;
    const pts = questionPoints(q, (allAnswers || {})[answerKey(r, qi)], (judge || {})[answerKey(r, qi)]);
    Object.entries(pts).forEach(([u, p]) => {
      if (only && !only[u]) return;
      t[u] = (t[u] || 0) + p * ((jokers || {})[u] === r ? 2 : 1);
    });
  }));
  return t;
}

export const roundMax = round => list(round.questions).reduce((a, q) => a + (Number(q.points) || 0), 0);

// Rounds that differ a lot in points make the joker unfair: warn when the biggest round is worth 2x the smallest.
export function roundSpread(quiz) {
  const maxes = list(quiz.rounds).filter(r => list(r.questions).length).map(roundMax);
  if (maxes.length < 2) return null;
  const min = Math.min(...maxes), max = Math.max(...maxes);
  return max >= 2 * Math.max(1, min) ? { min, max } : null;
}

// [{uid, name, score, rank}] sorted; equal scores share a rank.
export function ranking(scores, players) {
  const rows = Object.entries(scores || {}).map(([uid, score]) => ({
    uid, score, name: (players && players[uid] && players[uid].name) || 'Onbekend',
  }));
  rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  rows.forEach((row, i) => { row.rank = i > 0 && rows[i - 1].score === row.score ? rows[i - 1].rank : i + 1; });
  return rows;
}

// ---------- Import (questions written by Claude, or a backup) ----------

const TYPE_ALIASES = {
  mc: 'mc', meerkeuze: 'mc', multiplechoice: 'mc', 'multiple choice': 'mc',
  tf: 'tf', 'true-false': 'tf', 'true/false': 'tf', 'true or false': 'tf', 'multiple-choice': 'mc', 'waar-niet-waar': 'tf', 'waar/niet waar': 'tf', 'waar of niet waar': 'tf', waarnietwaar: 'tf', truefalse: 'tf',
  estimate: 'estimate', schatting: 'estimate', schatvraag: 'estimate', getal: 'estimate',
  open: 'open', 'open vraag': 'open', 'open-vraag': 'open', 'open question': 'open', openvraag: 'open',
};
const DIFF_ALIASES = {
  makkelijk: 'makkelijk', gemakkelijk: 'makkelijk', easy: 'makkelijk',
  gemiddeld: 'gemiddeld', normaal: 'gemiddeld', medium: 'gemiddeld',
  moeilijk: 'moeilijk', hard: 'moeilijk',
  niemand: 'niemand', 'nobody knows this': 'niemand', 'nobody knows': 'niemand', 'niemand weet dit': 'niemand', 'niemand-weet-dit': 'niemand', onmogelijk: 'niemand',
};

function parseNumber(v) {
  if (typeof v === 'number') return v;
  const s = String(v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return Number(s.replace(/[^0-9.\-eE]/g, ''));
}

function importQuestion(raw, i) {
  const where = `Vraag ${i + 1}`;
  const typeKey = TYPE_ALIASES[String(raw.type || '').toLowerCase().trim()] ||
    (Array.isArray(raw.opties || raw.options) ? 'mc' : null);
  if (!typeKey) throw new Error(`${where}: onbekend type "${raw.type}".`);
  const diff = DIFF_ALIASES[String(raw.moeilijkheid || raw.difficulty || 'gemiddeld').toLowerCase().trim()] || 'gemiddeld';
  const q = newQuestion(typeKey, diff);
  q.text = String(raw.vraag || raw.question || raw.text || '').trim();
  q.explanation = String(raw.uitleg || raw.explanation || '').trim();
  if (raw.punten || raw.points) q.points = Number(raw.punten || raw.points) || q.points;
  const ans = raw.antwoord ?? raw.answer;
  if (typeKey === 'mc') {
    q.options = (raw.opties || raw.options || []).map(o => String(o));
    let idx = typeof ans === 'number' ? ans : q.options.findIndex(o => o.trim().toLowerCase() === String(ans).trim().toLowerCase());
    if (idx < 0 || idx >= q.options.length) throw new Error(`${where}: het antwoord "${ans}" staat niet tussen de opties.`);
    q.answer = idx;
  } else if (typeKey === 'tf') {
    if (typeof ans === 'boolean') q.answer = ans;
    else {
      const s = String(ans).toLowerCase().trim();
      if (['waar', 'true', 'ja', 'juist', 'yes', 'correct'].includes(s)) q.answer = true;
      else if (['niet waar', 'onwaar', 'false', 'nee', 'onjuist', 'niet-waar', 'no', 'incorrect'].includes(s)) q.answer = false;
      else throw new Error(`${where}: antwoord moet "waar" of "niet waar" zijn.`);
    }
  } else if (typeKey === 'open') {
    q.answer = String(ans ?? '').trim();
    const alt = raw.alternatieven || raw.alternatives || raw.ook_goed || [];
    q.alternatives = Array.isArray(alt) ? alt.map(String).join('; ') : String(alt);
    if (!q.answer) throw new Error(`${where}: vul het goede antwoord in.`);
  } else {
    q.answer = parseNumber(ans);
    if (!Number.isFinite(q.answer)) throw new Error(`${where}: het antwoord "${ans}" is geen getal.`);
    q.unit = String(raw.eenheid || raw.unit || '');
  }
  const img = raw.afbeelding || raw.image;
  if (img && /^https?:\/\//.test(String(img))) q.image = { url: String(img) };
  if (!q.text) throw new Error(`${where}: de vraag is leeg.`);
  return q;
}

// Returns { rounds: [...] } or { quiz } (for a full backup). Throws Error with a Dutch message.
export function parseImport(text) {
  let s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.search(/[[{]/);
  if (start < 0) throw new Error('Ik vind geen JSON in de geplakte tekst.');
  s = s.slice(start);
  let data;
  try { data = JSON.parse(s); } catch (e) { throw new Error('De tekst is geen geldige JSON. Plak het hele blok, van de eerste { tot de laatste }.'); }
  if (data && data.format === 'quiz-backup' && data.quiz) return { quiz: cleanQuiz(data.quiz) };
  let rawRounds;
  if (Array.isArray(data)) rawRounds = data.every(x => x && (x.vragen || x.questions)) ? data : [{ ronde: '', vragen: data }];
  else if (data.rondes || data.rounds) rawRounds = data.rondes || data.rounds;
  else if (data.vragen || data.questions) rawRounds = [data];
  else throw new Error('Ik herken het formaat niet. Verwacht: { "ronde": "...", "vragen": [ ... ] }');
  const rounds = rawRounds.map(r => ({
    title: String(r.ronde || r.round || r.titel || r.title || ''),
    questions: (r.vragen || r.questions || []).map(importQuestion),
  }));
  return { rounds };
}

export function makePrompt({ topic, count, diff, types, lang = 'nl', quizLang = 'nl' }) {
  if (lang === 'en') {
    const dEn = { makkelijk: 'easy', gemiddeld: 'medium', moeilijk: 'hard', niemand: 'nobody knows this' };
    const diffText = diff === 'mix' ? 'a mix of difficulties (easy, medium, hard and a few "nobody knows this")' : `difficulty "${dEn[diff] || 'medium'}"`;
    const typeText = { meerkeuze: 'multiple choice only', 'waar-niet-waar': 'true/false only', schatting: 'estimates only', open: 'open questions only (short answers of 1 to 3 words)' }[types] || 'a mix of multiple choice, true/false and estimates';
    return `Create ${count} pub quiz questions in ${langNameEn(quizLang)} about the topic: ${topic}.
Use ${diffText} and ${typeText}.
They should be fun, special or impressive facts. For "nobody knows this", almost nobody should know the answer, but the answer should amaze.
Only use facts that are correct. If in doubt, leave the question out.
Give every question a short explanation ("did you know...") that is shown after the answer.

Answer ONLY with JSON in exactly this format, without any text around it:
{
  "round": "name of the round",
  "questions": [
    {"type": "multiple-choice", "question": "...", "options": ["A", "B", "C", "D"], "answer": "the correct option, literally", "difficulty": "easy", "explanation": "..."},
    {"type": "true-false", "question": "...", "answer": "true", "difficulty": "medium", "explanation": "..."},
    {"type": "estimate", "question": "...", "answer": 1234, "unit": "km", "difficulty": "nobody knows this", "explanation": "..."},
    {"type": "open", "question": "...", "answer": "short answer", "alternatives": ["other correct spelling"], "difficulty": "medium", "explanation": "..."}
  ]
}
Only use "open" when open questions are asked for.
Difficulty is one of: easy, medium, hard, nobody knows this.`;
  }
  const diffText = diff === 'mix'
    ? 'een mix van moeilijkheden (makkelijk, gemiddeld, moeilijk en een paar "niemand weet dit")'
    : `moeilijkheid "${difficulty(diff).label.toLowerCase()}"`;
  const typeText = {
    mix: 'een mix van meerkeuze, waar-niet-waar en schatting',
    meerkeuze: 'alleen meerkeuze', 'waar-niet-waar': 'alleen waar-niet-waar', schatting: 'alleen schatting', open: 'alleen open vragen (korte antwoorden van 1 tot 3 woorden)',
  }[types] || 'een mix van meerkeuze, waar-niet-waar en schatting';
  return `Maak ${count} pubquizvragen in het ${langNameNl(quizLang)} over het onderwerp: ${topic}.
Gebruik ${diffText} en ${typeText}.
Het moeten leuke, bijzondere of indrukwekkende feitjes zijn. Bij "niemand weet dit" mag bijna niemand het antwoord weten, maar moet het antwoord verbazen.
Gebruik alleen feiten die kloppen. Twijfel je, laat de vraag dan weg.
Geef bij elke vraag een korte uitleg ("wist je dat...") die na het antwoord wordt getoond.

Antwoord ALLEEN met JSON in precies dit formaat, zonder tekst eromheen:
{
  "ronde": "naam van de ronde",
  "vragen": [
    {"type": "meerkeuze", "vraag": "...", "opties": ["A", "B", "C", "D"], "antwoord": "de juiste optie, letterlijk", "moeilijkheid": "makkelijk", "uitleg": "..."},
    {"type": "waar-niet-waar", "vraag": "...", "antwoord": "waar", "moeilijkheid": "gemiddeld", "uitleg": "..."},
    {"type": "schatting", "vraag": "...", "antwoord": 1234, "eenheid": "km", "moeilijkheid": "niemand weet dit", "uitleg": "..."},
    {"type": "open", "vraag": "...", "antwoord": "kort antwoord", "alternatieven": ["andere goede schrijfwijze"], "moeilijkheid": "gemiddeld", "uitleg": "..."}
  ]
}
Gebruik "open" alleen als er om open vragen wordt gevraagd.
Moeilijkheid is een van: makkelijk, gemiddeld, moeilijk, niemand weet dit.`;
}

const NAMES_NL = { nl: 'Nederlands', en: 'Engels', de: 'Duits', fr: 'Frans', es: 'Spaans', it: 'Italiaans', pt: 'Portugees', pl: 'Pools', tr: 'Turks', ar: 'Arabisch', uk: 'Oekraïens', ro: 'Roemeens', fy: 'Fries' };
const NAMES_EN = { nl: 'Dutch', en: 'English', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', pt: 'Portuguese', pl: 'Polish', tr: 'Turkish', ar: 'Arabic', uk: 'Ukrainian', ro: 'Romanian', fy: 'Frisian' };
export const langNameNl = c => NAMES_NL[c] || c;
export const langNameEn = c => NAMES_EN[c] || c;

// ---------- Translations ----------

export const LANGUAGES = [
  { code: 'nl', name: 'Nederlands' }, { code: 'en', name: 'English' }, { code: 'de', name: 'Deutsch' }, { code: 'fr', name: 'Français' },
  { code: 'es', name: 'Español' }, { code: 'it', name: 'Italiano' }, { code: 'pt', name: 'Português' },
  { code: 'pl', name: 'Polski' }, { code: 'tr', name: 'Türkçe' }, { code: 'ar', name: 'العربية' },
  { code: 'uk', name: 'Українська' }, { code: 'ro', name: 'Română' }, { code: 'fy', name: 'Frysk' },
];
export const langName = code => code === 'nl' ? 'Nederlands' : (LANGUAGES.find(l => l.code === code)?.name || code);

// Only translations that still match the current Dutch text.
export function validTr(q) {
  const out = {};
  Object.entries(q.tr || {}).forEach(([l, t]) => { if (t && t.text && t.src === sourceOf(q)) out[l] = t; });
  return out;
}

// Text that a translation was made from; if the Dutch changed since, the translation is outdated.
const sourceOf = q => JSON.stringify([q.text || '', q.type === 'mc' ? list(q.options) : [], q.explanation || '', q.unit || '', ...(q.type === 'open' ? [q.answer || ''] : [])]);

export function translationStatus(quiz, lang) {
  let done = 0, total = 0;
  list(quiz.rounds).forEach(r => list(r.questions).forEach(q => {
    total++;
    if (q.tr && q.tr[lang] && q.tr[lang].src === sourceOf(q)) done++;
  }));
  return { done, total };
}

// Texts that still need a translation in at least one of langs: { r0: {titel}, r0q1: {vraag, opties, uitleg, eenheid} }
export function translationItems(quiz, langs) {
  const items = {};
  list(quiz.rounds).forEach((r, ri) => {
    if (r.title && langs.some(l => !(r.tr && r.tr[l]) || r.tr[l].src !== r.title)) items[`r${ri}`] = { titel: r.title };
    list(r.questions).forEach((q, qi) => {
      if (!langs.some(l => !(q.tr && q.tr[l]) || q.tr[l].src !== sourceOf(q))) return;
      const it = { vraag: q.text };
      if (q.type === 'mc') it.opties = list(q.options);
      if (q.explanation) it.uitleg = q.explanation;
      if (q.unit) it.eenheid = q.unit;
      if (q.type === 'open') it.antwoord = q.answer;
      items[`r${ri}q${qi}`] = it;
    });
  });
  return items;
}

export function makeTranslatePrompt(quiz, langs, lang = 'nl') {
  const items = translationItems(quiz, langs);
  const count = Object.keys(items).length;
  if (!count) return null;
  const base = quiz.baseLang || 'nl';
  const example = `{ "${langs[0]}": { "r0q0": { "vraag": "...", "opties": ["..."], "uitleg": "..." }, "r0": { "titel": "..." } }${langs.length > 1 ? `, "${langs[1]}": { ... }` : ''} }`;
  if (lang === 'en') {
    return `Translate the pub quiz texts below from ${langNameEn(base)} into: ${langs.map(l => `"${l}" (${langNameEn(l)})`).join(', ')}.
Rules:
- Translate naturally and clearly, not word for word.
- For "opties" keep exactly the same number and order.
- Do not change numbers, years or names.
- Keep the field names exactly as they are (titel, vraag, opties, uitleg, eenheid, antwoord) and only return the fields that exist in the original.

Answer ONLY with JSON in this format, without any text around it:
${example}

Texts:
${JSON.stringify(items, null, 1)}`;
  }
  return `Vertaal de onderstaande pubquiz-teksten vanuit het ${langNameNl(base)} naar: ${langs.map(l => `"${l}" (${langNameNl(l)})`).join(', ')}.
Regels:
- Vertaal natuurlijk en begrijpelijk, niet woord voor woord.
- Houd bij "opties" precies hetzelfde aantal en dezelfde volgorde aan.
- Verander geen getallen, jaartallen of namen.
- Geef bij elk item alleen de velden terug die er in het origineel ook zijn (titel, vraag, opties, uitleg, eenheid, antwoord).

Antwoord ALLEEN met JSON in dit formaat, zonder tekst eromheen:
${example}

Teksten:
${JSON.stringify(items, null, 1)}`;
}

// Applies pasted translations to the quiz (mutates). Returns number of items applied.
export function applyTranslations(quiz, text) {
  let s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.indexOf('{');
  if (start < 0) throw new Error('Ik vind geen JSON in de geplakte tekst.');
  let data;
  try { data = JSON.parse(s.slice(start)); } catch { throw new Error('De tekst is geen geldige JSON. Plak het hele blok, van de eerste { tot de laatste }.'); }
  let n = 0;
  for (const [lang, items] of Object.entries(data)) {
    if (!/^[a-z]{2,3}$/.test(lang) || typeof items !== 'object') continue;
    for (const [id, t] of Object.entries(items || {})) {
      const m = /^r(\d+)(?:q(\d+))?$/.exec(id);
      if (!m || !t) continue;
      const round = quiz.rounds[Number(m[1])];
      if (!round) continue;
      if (m[2] === undefined) {
        round.tr = round.tr || {};
        round.tr[lang] = { title: String(t.titel || t.title || ''), src: round.title };
        n++; continue;
      }
      const q = round.questions[Number(m[2])];
      if (!q) continue;
      const tr = { text: String(t.vraag || t.text || ''), explanation: String(t.uitleg || ''), src: sourceOf(q) };
      if (q.type === 'mc') {
        const opts = (t.opties || t.options || []).map(String);
        if (opts.length !== list(q.options).length) throw new Error(`${langName(lang)}, ronde ${Number(m[1]) + 1} vraag ${Number(m[2]) + 1}: aantal opties klopt niet.`);
        tr.options = opts;
      }
      if (q.type === 'estimate') tr.unit = String(t.eenheid || t.unit || q.unit || '');
      if (q.type === 'open') tr.answer = String(t.antwoord || t.answer || '');
      q.tr = q.tr || {};
      q.tr[lang] = tr;
      n++;
    }
    if (lang !== (quiz.baseLang || 'nl') && !quiz.languages.includes(lang)) quiz.languages.push(lang);
  }
  if (!n) throw new Error('Geen vertalingen gevonden in de geplakte tekst.');
  return n;
}

// Localised view of a public question for a player.
export function localQuestion(p, lang) {
  const t = p && p.tr && p.tr[lang];
  if (!t || !t.text) return p;
  return { ...p, text: t.text, options: p.type === 'mc' && list(t.options).length === list(p.options).length ? list(t.options) : p.options, unit: p.type === 'estimate' ? (t.unit || p.unit) : p.unit };
}

// Player-interface texts. Languages without their own set use English.
const UI = {
  nl: {
    join: 'Doe mee!', code: 'Code van de quiz', name: 'Jouw naam', namePh: 'Jouw naam', go: 'Meedoen', lang: 'Taal',
    leave: 'Verlaten', hi: 'Hoi', waitStart: 'Je doet mee. Wacht tot de quizmaster begint…', round: 'Ronde', roundOf: 'Ronde {a} van {b}', pts: 'pnt',
    received: '✓ Je antwoord is binnen. Je hoeft niets meer te doen. Zolang de vraag loopt, mag je nog wisselen.', choose: '👆 Tik op je antwoord. Dat is genoeg: je hoeft niets te bevestigen. Zolang de vraag loopt, mag je nog wisselen.', chooseType: '✍️ Typ je antwoord en tik op Verstuur. Zolang de vraag loopt, mag je het nog wijzigen.',
    true: '✔ Waar', false: '✘ Niet waar', estimatePh: 'Jouw schatting', estimateIn: 'Jouw schatting in', unitHint: '✏️ Vul alleen het getal in. Het antwoord is in:', idle: '💤 Verbinding gepauzeerd na 10 minuten zonder activiteit. Tik hier om verder te gaan.', openPh: 'Typ je antwoord', judging: '🧐 De quizmaster kijkt de antwoorden na…', zoom: 'Tik op de afbeelding om te vergroten', youAnswer: 'Jouw antwoord:', send: 'Verstuur', change: 'Wijzig',
    good: 'Goed!', bad: 'Helaas…', correct: 'Het juiste antwoord', yousaid: 'Jij zei', noAnswer: '(geen antwoord)',
    roundEnd: 'Einde van ronde', secret: 'De stand blijft geheim tot het einde 🤫', waitNext: 'Wacht op de volgende ronde…',
    timeUp: '⏰ De tijd is om!', secondsLeft: 'sec', review: 'Vragen, antwoorden en uitleg', rightBy: 'Goed', nobody: 'niemand', exact: 'Exact goed', closest: 'Dichtstbij', nearly: '🎯 Bijna goed! Jij zat het dichtstbij, dus de punten zijn voor jou', nearlyMore: '🎯 Bijna goed! Jullie zaten het dichtstbij, dus jij krijgt ook de punten', estimateRule: 'Exact goed? Dan krijg je de punten. Heeft niemand het exact, dan krijgt wie het dichtstbij zit de punten (bij gelijke afstand iedereen).', chooseLang: '🌍 Kies je taal',
    final: '🏁 Eindstand', yourScore: 'Jouw score', points: 'punten', standings: 'Stand', waiting: 'Even wachten…', lantern: 'Rode lantaarn',
    questions: 'vragen', maxPts: 'max. {n} punten', jokerTitle: '🃏 Joker',
    jokerExplain: 'Zet je joker in en je punten in deze ronde tellen dubbel. Je hebt er maar één per quiz, dus kies slim!',
    jokerPlay: '🃏 Zet mijn joker in voor deze ronde', jokerConfirm: 'Weet je het zeker? Je kunt je joker maar één keer gebruiken.',
    jokerActive: '🃏 Je joker is ingezet voor deze ronde: dubbele punten!', jokerUsed: 'Je joker is al gebruikt in ronde {n}.',
    jokersPlayed: 'Joker ingezet door:', jokerNone: 'Nog niemand heeft zijn joker ingezet.',
    jokerLobby: 'Deze quiz heeft een joker 🃏. Voor elke ronde kies je of je hem inzet: dan tellen je punten in die ronde dubbel. Je hebt er één per quiz.',
    jokerTooLate: 'De ronde is al begonnen.', waitRound: 'Wacht tot de quizmaster de ronde start…',
    kicked: 'De quizmaster heeft je uit de quiz gehaald.', test: '🧪 Proef',
    revealIntro: '🥁 En dan nu… de uitslag!', lanternCheer: '🏮 Een groot applaus voor onze rode lantaarn: {name}! 👏 Volgende keer beter!', top3Intro: '🥁 Wie staan er op het podium?', drumPlace: '🥁 Op plaats {n} staat…', drumWinner: '🥁 En de winnaar is…', youShort: 'jij', place: 'Plaats', winner: '🏆 De winnaar is… {name}!', watchScreen: 'Kijk naar het scherm! 👀',
    badCode: 'Deze code bestaat niet (meer). Kijk nog eens goed.', fillCode: 'Vul de code van 4 tekens in.', fillName: 'Vul je naam in.', fillNumber: 'Vul een getal in.',
    closed: 'De quizmaster heeft de quiz afgesloten.', sendFail: 'Antwoord kwam niet aan. Probeer opnieuw.',
    paused: 'Even pauze', pausedSub: 'We gaan zo verder.',
    roundScore: '{n} van {m} goed', questionsN: '{n} vragen', voteStar: 'Leukste vraag', voteTitle: '⭐ Welke vraag vond je het leukst?', voteHint: 'Klik op het sterretje naast de vragen hieronder. Meerdere mag.', voteThanks: 'Bedankt voor je stem! ⭐', awardTitle: '🏆 Publieksprijs', awardStars: '{n} ⭐', resultTitle: '🏆 Uitslag', youPlace: 'Jij bent {rank}e!', youLine: 'Jij: {rank}e van {n}, {score} punten', ptsLong: 'punten', you: 'Jij', fullResult: 'Toon de hele uitslag', playersN: '{n} spelers', shareResult: '📸 Deel uitslag', shareResultText: 'De uitslag van onze pubquiz! 🏆', imgSaved: 'Plaatje opgeslagen ✓', installTitle: 'Leuk gespeeld!', installText: 'Zet Mr Pubquiz op je beginscherm voor de volgende keer.', installBtn: '📲 Installeren', close: 'Sluiten',
    pauseUntil: 'Pauze tot {time}', tbTitle: '⚖️ Gelijkspel! Tiebreaker', tbYou: 'Je staat gelijk met anderen op het podium. Wie het dichtst bij zit, wint!', tbWatch: 'Een paar spelers staan gelijk. Zij beantwoorden nu de tiebreaker:', tbRule: 'Wie het dichtst bij zit, wint.', moveUp: 'Je bent {n} plek(ken) gestegen! 🚀', moveDown: 'Je bent {n} plek(ken) gezakt.', moveSame: 'Je staat nog op dezelfde plek.', shareBtn: '📤 Deel Mr Pubquiz', shareText: 'Speel mee met Mr Pubquiz! Gratis pubquiz-app voor op je telefoon 🍺', shareCopied: 'Link gekopieerd ✓', conn: '📡 Geen verbinding, we proberen het opnieuw…', connBack: '✅ Weer verbonden', sending: '⏳ Wordt verstuurd zodra je weer verbinding hebt…', playAs: 'Je speelt als', leaveQuiz: '🚪 Quiz verlaten', leaveSure: 'Weet je zeker dat je de quiz wilt verlaten?', inLobby: '👥 {n} spelers doen mee', inLobby1: '👥 1 speler doet mee', youTag: '(jij)', nameTaken: 'Deze naam is al bezet. Kies een andere naam.', claimClosed: 'Opnieuw koppelen kan niet (meer). Vraag de quizmaster om op 🔁 bij je naam te tikken.', welcomeBack: 'Welkom terug, {name}! 👋', reclaiming: '🔁 Even geduld, je wordt weer gekoppeld…',
    diff: { makkelijk: 'Makkelijk', gemiddeld: 'Gemiddeld', moeilijk: 'Moeilijk', niemand: 'Niemand weet dit' },
  },
  en: {
    join: 'Join in!', code: 'Quiz code', name: 'Your name', namePh: 'Your name', go: 'Join', lang: 'Language',
    leave: 'Leave', hi: 'Hi', waitStart: "You're in. Wait for the quizmaster to start…", round: 'Round', roundOf: 'Round {a} of {b}', pts: 'pts',
    received: '✓ Your answer is in. Nothing else to do. While the question is running, you can still change it.', choose: '👆 Tap your answer. That is all: no need to confirm. While the question is running, you can still change it.', chooseType: '✍️ Type your answer and tap Send. While the question is running, you can still change it.',
    true: '✔ True', false: '✘ False', estimatePh: 'Your estimate', estimateIn: 'Your estimate in', unitHint: '✏️ Only type the number. The answer is in:', idle: '💤 Connection paused after 10 minutes without activity. Tap here to continue.', openPh: 'Type your answer', judging: '🧐 The quizmaster is checking the answers…', zoom: 'Tap the image to enlarge', youAnswer: 'Your answer:', send: 'Send', change: 'Change',
    good: 'Correct!', bad: 'Too bad…', correct: 'The correct answer', yousaid: 'You said', noAnswer: '(no answer)',
    roundEnd: 'End of round', secret: 'The scores stay secret until the end 🤫', waitNext: 'Waiting for the next round…',
    timeUp: "⏰ Time's up!", secondsLeft: 'sec', review: 'Questions, answers and explanations', rightBy: 'Correct', nobody: 'nobody', exact: 'Spot on', closest: 'Closest', nearly: '🎯 So close! You were the closest, so the points are yours', nearlyMore: '🎯 So close! You were among the closest, so you get the points too', estimateRule: 'Exactly right? You get the points. If nobody is exact, whoever is closest gets the points (ties all score).', chooseLang: '🌍 Choose your language',
    final: '🏁 Final standings', yourScore: 'Your score', points: 'points', standings: 'Standings', waiting: 'Please wait…', lantern: 'Red lantern',
    questions: 'questions', maxPts: 'max. {n} points', jokerTitle: '🃏 Joker',
    jokerExplain: 'Play your joker and your points in this round count double. You only have one per quiz, so choose wisely!',
    jokerPlay: '🃏 Play my joker for this round', jokerConfirm: 'Are you sure? You can only use your joker once.',
    jokerActive: '🃏 Your joker is played for this round: double points!', jokerUsed: 'You already used your joker in round {n}.',
    jokersPlayed: 'Joker played by:', jokerNone: 'Nobody has played their joker yet.',
    jokerLobby: 'This quiz has a joker 🃏. Before each round you choose whether to play it: your points in that round then count double. You have one per quiz.',
    jokerTooLate: 'The round has already started.', waitRound: 'Waiting for the quizmaster to start the round…',
    kicked: 'The quizmaster removed you from the quiz.', test: '🧪 Test',
    revealIntro: '🥁 And now… the results!', lanternCheer: '🏮 A big round of applause for our red lantern: {name}! 👏 Better luck next time!', top3Intro: '🥁 Who made it to the podium?', drumPlace: '🥁 In place {n}…', drumWinner: '🥁 And the winner is…', youShort: 'you', place: 'Place', winner: '🏆 And the winner is… {name}!', watchScreen: 'Watch the screen! 👀',
    badCode: "This code doesn't exist (anymore). Please check it.", fillCode: 'Enter the 4-character code.', fillName: 'Enter your name.', fillNumber: 'Enter a number.',
    closed: 'The quizmaster has closed the quiz.', sendFail: "Your answer didn't arrive. Please try again.",
    paused: 'Short break', pausedSub: 'We will continue in a moment.',
    roundScore: '{n} of {m} right', questionsN: '{n} questions', voteStar: 'Nicest question', voteTitle: '⭐ Which question did you like best?', voteHint: 'Tap the star next to the questions below. You may pick more than one.', voteThanks: 'Thanks for your vote! ⭐', awardTitle: '🏆 Audience award', awardStars: '{n} ⭐', resultTitle: '🏆 Result', youPlace: 'You came #{rank}!', youLine: 'You: #{rank} of {n}, {score} points', ptsLong: 'points', you: 'You', fullResult: 'Show the full result', playersN: '{n} players', shareResult: '📸 Share result', shareResultText: 'The result of our pub quiz! 🏆', imgSaved: 'Image saved ✓', installTitle: 'Well played!', installText: 'Put Mr Pubquiz on your home screen for next time.', installBtn: '📲 Install', close: 'Close',
    pauseUntil: 'Break until {time}', tbTitle: '⚖️ A tie! Tiebreaker', tbYou: 'You share a place on the podium with others. Closest answer wins!', tbWatch: 'A few players are tied. They now answer the tiebreaker:', tbRule: 'Closest answer wins.', moveUp: 'You moved up {n} place(s)! 🚀', moveDown: 'You moved down {n} place(s).', moveSame: 'You are still in the same place.', shareBtn: '📤 Share Mr Pubquiz', shareText: 'Play along with Mr Pubquiz! Free pub quiz app for your phone 🍺', shareCopied: 'Link copied ✓', conn: '📡 No connection, trying again…', connBack: '✅ Connected again', sending: '⏳ Will be sent as soon as you are back online…', playAs: 'You play as', leaveQuiz: '🚪 Leave the quiz', leaveSure: 'Are you sure you want to leave the quiz?', inLobby: '👥 {n} players have joined', inLobby1: '👥 1 player has joined', youTag: '(you)', nameTaken: 'This name is already taken. Choose another name.', claimClosed: 'Reconnecting is not possible (anymore). Ask the quizmaster to tap 🔁 next to your name.', welcomeBack: 'Welcome back, {name}! 👋', reclaiming: '🔁 One moment, reconnecting you…',
    diff: { makkelijk: 'Easy', gemiddeld: 'Medium', moeilijk: 'Hard', niemand: 'Nobody knows this' },
  },
};
export const ui = lang => UI[lang] || UI.en;

// What players see when the answer is revealed, in every available language.
export function isExact(q, answers) {
  return q.type === 'estimate' && Object.values(answers || {}).some(v => Number(v) === Number(q.answer));
}

export function revealData(q, answers, baseLang = 'nl') {
  const reveal = { answerText: answerLabel(q, q.answer, baseLang), explanation: q.explanation || '', tr: {}, exact: isExact(q, answers) };
  const ai = q.answerImage;
  if (ai && (ai.url || ai.id)) reveal.image = ai.url ? { url: String(ai.url) } : { id: ai.id, owner: ai.owner };
  Object.entries(validTr(q)).forEach(([l, t]) => {
    let answerText = reveal.answerText;
    if (q.type === 'mc') answerText = list(t.options)[q.answer] || answerText;
    if (q.type === 'tf') answerText = ui(l)[q.answer ? 'true' : 'false'].slice(2);
    if (q.type === 'estimate') answerText = formatNumber(q.answer) + ((t.unit || q.unit) ? ' ' + (t.unit || q.unit) : '');
    if (q.type === 'open' && t.answer) answerText = t.answer;
    reveal.tr[l] = { answerText, explanation: t.explanation || reveal.explanation };
  });
  return reveal;
}

// Overview of all questions for after the quiz.
export function buildReview(quiz, allAnswers, judge = {}) {
  const base = quiz.baseLang || 'nl';
  const items = [];
  list(quiz.rounds).forEach((round, ri) => list(round.questions).forEach((q, qi) => {
    const a = (allAnswers || {})[answerKey(ri, qi)];
    items.push({ r: ri, q: qi, question: publicQuestion(q), reveal: revealData(q, a, base), pts: questionPoints(q, a, (judge || {})[answerKey(ri, qi)]) });
  }));
  return items;
}

// ---------- v6: playing time estimate ----------
// Per question: the timer (or about 30 s to answer) plus about 30 s for the answer; open questions 1 min extra for judging;
// every round 1 min for its round screen. Returns minutes.
export const PER_ANSWER = 30;
export function questionMinutes(q) {
  const ask = Number(q.seconds) > 0 ? Number(q.seconds) : 30;
  return (ask + PER_ANSWER + (q.type === 'open' ? 60 : 0)) / 60;
}
export function roundMinutes(round) {
  const qs = list(round.questions);
  return qs.length ? 1 + qs.reduce((a, q) => a + questionMinutes(q), 0) : 0;
}
export function quizMinutes(quiz) {
  return list(quiz.rounds).reduce((a, rd) => a + roundMinutes(rd), 0);
}
// "± 75 min": rounded to 5 minutes from 15 minutes on, to whole minutes below that.
export function fmtMinutes(m, lang = 'nl') {
  if (m <= 0) return '';
  const v = m >= 15 ? Math.round(m / 5) * 5 : Math.max(1, Math.round(m));
  if (v < 60) return `± ${v} min`;
  const hh = Math.floor(v / 60), mm = v % 60;
  return `± ${hh} ${lang === 'nl' ? 'u' : 'h'}${mm ? ' ' + mm + ' min' : ''}`;
}

// ---------- v6: quiz check by Claude ----------
function checkItem(q) {
  const t = { mc: 'meerkeuze', tf: 'waar-niet-waar', estimate: 'schatting', open: 'open' }[q.type];
  const o = { type: t, vraag: q.text || '', moeilijkheid: difficulty(q.difficulty).label.toLowerCase() };
  if (q.type === 'mc') { o.opties = list(q.options); o.antwoord = list(q.options)[q.answer] ?? ''; }
  if (q.type === 'tf') o.antwoord = q.answer ? 'waar' : 'niet waar';
  if (q.type === 'estimate') { o.antwoord = Number(q.answer); if (q.unit) o.eenheid = q.unit; }
  if (q.type === 'open') { o.antwoord = q.answer || ''; if (q.alternatives) o.alternatieven = String(q.alternatives).split(/[;\n]/).map(s => s.trim()).filter(Boolean); }
  if (q.explanation) o.uitleg = q.explanation;
  return o;
}

export function makeCheckPrompt(quiz, lang = 'nl') {
  const rounds = list(quiz.rounds).map((rd, ri) => ({ ronde: ri + 1, naam: rd.title || '', vragen: list(rd.questions).map((q, qi) => ({ nr: qi + 1, ...checkItem(q) })) }));
  const data = JSON.stringify({ quiz: quiz.title || '', rondes: rounds }, null, 1);
  const ql = quiz.baseLang || 'nl';
  if (lang === 'en') {
    return `Check this pub quiz (in ${langNameEn(ql)}) carefully, like a critical quiz editor. Per question, look at:
- facts that are wrong or outdated (also the explanation);
- questions that can be read in two ways, or with more than one correct answer;
- multiple choice options that make the answer too easy to guess;
- whether the difficulty (makkelijk = easy, gemiddeld = medium, moeilijk = hard, niemand weet dit = nobody knows this) fits;
- for open questions: missing alternative correct spellings.
Only mention real problems. A good question gets no remark.

Answer ONLY with JSON in exactly this format, without any text around it:
{
  "opmerkingen": [ { "ronde": 1, "vraag": 2, "opmerking": "short explanation of the problem" } ],
  "verbeteringen": [ { "ronde": 1, "vraag": 2, "wijziging": "what you changed, in one short sentence", "nieuw": { the complete improved question, in the same format as below } } ]
}
Keep the field names (ronde, vraag, opmerking, wijziging, nieuw, type, vraag, opties, antwoord, alternatieven, eenheid, uitleg, moeilijkheid) exactly in Dutch. Write all texts in ${langNameEn(ql)}.
"verbeteringen" only contains questions you actually changed. "antwoord" for multiple choice is the correct option, literally. Do not change the type of a question.

The quiz:
${data}`;
  }
  return `Controleer deze pubquiz (in het ${langNameNl(ql)}) zorgvuldig, als een kritische quizredacteur. Kijk per vraag naar:
- feiten die niet kloppen of verouderd zijn (ook in de uitleg);
- vragen die je op twee manieren kunt lezen, of met meer dan één goed antwoord;
- meerkeuze-opties waardoor het antwoord te makkelijk te raden is;
- of de moeilijkheid (makkelijk, gemiddeld, moeilijk, niemand weet dit) klopt;
- bij open vragen: ontbrekende andere goede schrijfwijzen.
Noem alleen echte problemen. Een goede vraag krijgt geen opmerking.

Antwoord ALLEEN met JSON in precies dit formaat, zonder tekst eromheen:
{
  "opmerkingen": [ { "ronde": 1, "vraag": 2, "opmerking": "korte uitleg van het probleem" } ],
  "verbeteringen": [ { "ronde": 1, "vraag": 2, "wijziging": "wat je hebt veranderd, in één korte zin", "nieuw": { de complete verbeterde vraag, in hetzelfde formaat als hieronder } } ]
}
In "verbeteringen" staan alleen vragen die je echt hebt veranderd. "antwoord" bij meerkeuze is de juiste optie, letterlijk. Verander het type van een vraag niet.

De quiz:
${data}`;
}

// Reads Claude's answer and returns a checked copy of the quiz (the original is not touched).
// Every question with a remark or change gets q.check = { remark?, change?, before? }.
export function applyCheck(quiz, text, lang = 'nl') {
  let s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.indexOf('{');
  if (start < 0) throw new Error('Ik vind geen JSON in de geplakte tekst.');
  let data;
  try { data = JSON.parse(s.slice(start, s.lastIndexOf('}') + 1)); } catch { throw new Error('De tekst is geen geldige JSON. Plak het hele blok, van de eerste { tot de laatste }.'); }
  if (!data || (!Array.isArray(data.opmerkingen) && !Array.isArray(data.verbeteringen))) throw new Error('Dit is geen antwoord op de quizcheck. Verwacht: { "opmerkingen": [...], "verbeteringen": [...] }');
  const copy = cleanQuiz(JSON.parse(JSON.stringify(quiz)));
  const find = (ri, qi) => copy.rounds[Number(ri) - 1]?.questions[Number(qi) - 1];
  let changes = 0, remarks = 0, skipped = 0;
  list(data.verbeteringen).forEach(v => {
    const q = find(v.ronde, v.vraag);
    if (!q || !v.nieuw) { skipped++; return; }
    let nq;
    try { nq = parseImport(JSON.stringify({ vragen: [{ type: checkItem(q).type, ...v.nieuw }] })).rounds[0].questions[0]; } catch { skipped++; return; }
    if (nq.type !== q.type) { skipped++; return; }
    const ci = checkItem(q);
    const before = `${ci.vraag} (antwoord: ${ci.antwoord}${ci.eenheid ? ' ' + ci.eenheid : ''})`;
    const keep = { image: q.image, answerImage: q.answerImage, seconds: q.seconds, tr: q.tr || {} };
    const pts = nq.difficulty === q.difficulty ? q.points : difficulty(nq.difficulty).points;
    Object.keys(q).forEach(k => delete q[k]);
    Object.assign(q, nq, { points: pts, tr: keep.tr });
    if (keep.image) q.image = keep.image;
    if (keep.answerImage) q.answerImage = keep.answerImage;
    if (keep.seconds) q.seconds = keep.seconds;
    q.check = { change: String(v.wijziging || 'Aangepast'), before };
    changes++;
  });
  list(data.opmerkingen).forEach(o => {
    const q = find(o.ronde, o.vraag);
    if (!q || !o.opmerking) return;
    q.check = { ...(q.check || {}), remark: String(o.opmerking) };
    remarks++;
  });
  copy.title = `${quiz.title || 'Quiz'} ${lang === 'en' ? '(checked)' : '(gecheckt)'}`;
  return { quiz: copy, changes, remarks, skipped };
}

// ---------- Tiebreaker ----------
// Groups of players who share a place on the podium (1, 2 or 3): [[uid, uid], ...]. Lower places don't matter.
export function tieGroups(rows) {
  const byRank = {};
  rows.forEach(r => { (byRank[r.rank] = byRank[r.rank] || []).push(r.uid); });
  return Object.entries(byRank).filter(([rank, uids]) => Number(rank) <= 3 && uids.length > 1).map(([, uids]) => uids);
}

// Within each tied group the one closest to the tiebreaker answer gets the best place; exactly as close = shared place.
// No answer counts as the farthest away. Returns new rows (same order rules as ranking()).
export function applyTiebreak(rows, answer, answers) {
  const groups = tieGroups(rows);
  if (!groups.length) return rows;
  const dist = u => { const v = Number((answers || {})[u]); return Number.isFinite(v) && (answers || {})[u] !== undefined ? Math.abs(v - answer) : Infinity; };
  const out = rows.map(r => ({ ...r }));
  groups.forEach(uids => {
    const members = out.filter(r => uids.includes(r.uid));
    const base = members[0].rank;
    members.sort((a, b) => dist(a.uid) - dist(b.uid) || a.name.localeCompare(b.name));
    members.forEach((m, i) => { m.rank = i > 0 && dist(members[i - 1].uid) === dist(m.uid) ? members[i - 1].rank : base + i; m.tb = true; });
  });
  return out.sort((a, b) => a.rank - b.rank || b.score - a.score || a.name.localeCompare(b.name));
}
