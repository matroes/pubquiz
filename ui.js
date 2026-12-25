import { list, localQuestion, ui, roundName } from './logic.js?v=20261225b';
// Small DOM helpers. All user text goes in via text nodes, never as HTML.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === undefined || c === null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function mount(parent, ...children) {
  parent.replaceChildren(...children.flat(Infinity).filter(Boolean));
}

let toastTimer, toastPlace;
export function toast(msg, kind = '') {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast' }); document.body.append(t); }
  t.textContent = msg;
  t.className = 'show ' + kind;
  // v11: never over the fixed bar at the bottom of the start screen, but just above it.
  // Checked again while it shows, because the start screen can open in the meantime.
  const place = () => { const bar = document.querySelector('.start-bar'); t.style.bottom = bar ? `${bar.offsetHeight + 14}px` : ''; };
  place();
  clearTimeout(toastTimer); clearInterval(toastPlace);
  toastPlace = setInterval(place, 150);
  toastTimer = setTimeout(() => { t.className = ''; clearInterval(toastPlace); }, 3500);
}

export function notConfigured() {
  return h('div', { class: 'card warn' },
    h('h2', {}, 'Nog niet gekoppeld aan Firebase'),
    h('p', {}, 'Vul eerst config.js in (zie HANDLEIDING.md, stap 3). Daarna werkt deze pagina.'));
}

// F1-style podium: 2 left, 1 middle (highest), 3 right. Rest in a list, last one is the "rode lantaarn".
// shown = how many players are revealed, counting from the bottom (last place first, the winner last).
export const revealOrder = (i, n) => (i >= 3 ? n - 1 - i : Math.max(0, n - 3) + (Math.min(n, 3) - 1 - i));
export const lanternUid = rows => (rows.length >= 3 ? rows[rows.length - 1].uid : null);

export function podium(rows, myUid, t = { pts: 'pnt', lantern: 'Rode lantaarn' }, shown = Infinity, opts = {}) {
  const n = rows.length;
  const lastUid = lanternUid(rows);
  const visible = i => revealOrder(i, n) < shown;
  const place = (row, pos) => {
    const i = pos - 1;
    if (!row) return h('div', { class: `step step-${pos} empty` });
    if (!visible(i)) return h('div', { class: `step step-${pos} hidden` },
      h('div', { class: 'step-name' }, '❓'), h('div', { class: 'step-score' }, '\u00a0'),
      h('div', { class: 'step-block' }, h('span', {}, String(pos))));
    return h('div', { class: `step step-${pos} shown` + (row.uid === myUid ? ' me' : '') },
      h('div', { class: 'step-name' }, row.uid === myUid && myUid && t.you ? `${t.you} (${row.name})` : row.name, row.uid === lastUid ? ' 🏮' : ''),
      h('div', { class: 'step-score' }, `${row.score} ${t.pts}`),
      h('div', { class: 'step-block' }, h('span', {}, String(row.rank))));
  };
  const rest = opts.top3Only || opts.noRest ? [] : rows.slice(3).map((row, k) => ({ row, i: k + 3 })).filter(x => visible(x.i));
  return h('div', { class: 'podium-wrap', 'data-notr': '' },
    h('div', { class: 'podium' }, place(rows[1], 2), place(rows[0], 1), place(rows[2], 3)),
    rest.length ? h('ol', { class: 'rest' }, rest.map(({ row }) =>
      h('li', { class: 'shown ' + (row.uid === lastUid ? 'lantern' : '') + (row.uid === myUid ? ' me' : '') },
        h('span', { class: 'rank' }, `${row.rank}.`),
        h('span', { class: 'nm' }, row.name),
        h('span', { class: 'sc' }, `${row.score} ${t.pts}`),
        row.uid === lastUid ? h('span', { class: 'lantern-tag' }, `🏮 ${t.lantern}`) : null))) : null,
    n === 3 && visible(2) && !opts.top3Only ? h('p', { class: 'muted center' }, `🏮 ${t.lantern}: ${rows[2].name}`) : null);
}

// The big line above the podium during the reveal: who was just revealed.
export function podiumAnnounce(rows, shown, t) {
  const n = rows.length;
  if (shown <= 0) return h('div', { class: 'announce intro' }, t.revealIntro);
  if (n > 3 && shown <= n - 3) return h('div', { class: 'announce intro' }, t.top3Intro);
  const i = rows.findIndex((_, k) => revealOrder(k, n) === Math.min(shown, n) - 1);
  const row = rows[i];
  if (!row) return null;
  const fill = s => s.replace('{name}', row.name);
  let text;
  if (row.rank === 1 && i === 0) text = t.winner.replace('{name}', rows.filter(x => x.rank === 1).map(x => x.name).join(' & '));
  else if (row.rank === 1) text = `🏆 ${t.place} 1: ${row.name}`;
  else if (row.uid === lanternUid(rows)) text = fill(t.lanternCheer);
  else if (i < 3) text = `${i === 1 ? '🥈' : '🥉'} ${t.place} ${row.rank}: ${row.name}`;
  else text = `${t.place} ${row.rank}: ${row.name}`;
  return h('div', { class: 'announce' + (row.rank === 1 && i === 0 ? ' winner' : row.uid === lanternUid(rows) ? ' lantern' : ''), 'data-notr': '' }, text);
}

// While the drums roll: which place is coming.
export function drumLine(rows, view, t) {
  const i = rows.findIndex((_, k) => revealOrder(k, rows.length) === view.step - 1);
  return h('div', { class: 'announce intro', 'data-notr': '' }, i === 0 ? t.drumWinner : t.drumPlace.replace('{n}', rows[i]?.rank ?? ''));
}

// Confetti rain for the winner.
export function confetti(duration = 5000) {
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  const colors = ['#f94144', '#f3722c', '#f9c74f', '#90be6d', '#43aa8b', '#577590', '#ff6fb5', '#ffffff'];
  for (let i = 0; i < 160; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 1.6 + 's';
    p.style.animationDuration = 2.6 + Math.random() * 2.4 + 's';
    p.style.setProperty('--drift', (Math.random() * 30 - 15) + 'vw');
    p.style.setProperty('--spin', (Math.random() * 1440 - 720) + 'deg');
    if (i % 3 === 0) p.style.borderRadius = '50%';
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), duration + 2500);
}

// prev: { uid: rank } of the previous standings. Then every row gets ▲ (up), ▼ (down) or – (same),
// and with animate the rows slide from their old place to the new one.
export function scoreboard(rows, myUid, t = { pts: 'pnt' }, prev = null, animate = false) {
  const oldIndex = {};
  if (prev) Object.entries(prev).sort((a, b) => a[1] - b[1]).forEach(([u], i) => { oldIndex[u] = i; });
  return h('ol', { class: 'scoreboard' + (prev && animate ? ' moving' : ''), 'data-notr': '' }, rows.map((row, i) => {
    const was = prev ? prev[row.uid] : undefined;
    const move = was === undefined ? null : was - row.rank;
    const from = prev && animate && oldIndex[row.uid] !== undefined ? oldIndex[row.uid] - i : 0;
    return h('li', { class: row.uid === myUid ? 'me' : '', style: from ? `--from:${from}` : null },
      h('span', { class: 'rank' }, `${row.rank}.`),
      h('span', { class: 'nm' }, row.name),
      move === null ? null : h('span', { class: 'move ' + (move > 0 ? 'up' : move < 0 ? 'down' : 'same') }, move > 0 ? `▲${move}` : move < 0 ? `▼${-move}` : '–'),
      h('span', { class: 'sc' }, `${row.score} ${t.pts}`));
  }));
}

export function diffBadge(d) {
  return h('span', { class: `badge diff-${d.key}` }, d.label);
}

// ---------- Countdown ----------
// <span data-deadline="ms"> elements are updated every 250 ms. nowFn gives the server-corrected time.
let tickStarted = false;
export function startTicker(nowFn, onZero) {
  if (tickStarted) return;
  tickStarted = true;
  setInterval(() => {
    document.querySelectorAll('[data-deadline]').forEach(el => {
      const left = Math.max(0, Math.ceil((Number(el.dataset.deadline) - nowFn()) / 1000));
      if (el.dataset.shown !== String(left)) {
        el.dataset.shown = String(left);
        el.querySelector('.num').textContent = el.dataset.fmt === 'mmss' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
        el.classList.toggle('urgent', left <= 5 && el.dataset.fmt !== 'mmss');
        if (left === 0 && onZero) onZero(el);
      }
    });
  }, 250);
}

export function countdown(deadline, label = 'sec') {
  return h('div', { class: 'countdown', 'data-deadline': String(deadline) },
    '⏱ ', h('span', { class: 'num' }, ''), ` ${label}`);
}

// ---------- Review after the quiz ----------
// opts: { lang, myUid, answers, players, showNames, t, structure }
// v10: one block with the rounds below each other, all folded in by default. Per round the own score (players)
// or the number of questions. opts.openRounds (a Set) keeps which rounds are open across redraws.
// opts.votes / opts.onVote: the ☆/★ behind every question to vote for the nicest question (players, at the end).
export function reviewList(items, opts) {
  const t = opts.t || ui(opts.lang || 'nl');
  const lang = opts.lang || 'nl';
  const open = opts.openRounds || new Set();
  const groups = [];
  list(items).forEach((it, i) => {
    if (!groups.length || groups[groups.length - 1].r !== it.r) groups.push({ r: it.r, rows: [] });
    groups[groups.length - 1].rows.push({ it, i });
  });
  const item = ({ it, i }) => {
    const q = localQuestion(it.question, lang);
    const rv = (it.reveal.tr && it.reveal.tr[lang]) || it.reveal;
    const pts = it.pts || {};
    const key = `${it.r}_${it.q}`;
    const mine = opts.myUid ? opts.answers?.[key]?.[opts.myUid] : undefined;
    let mineLabel = null;
    if (opts.myUid) {
      let txt = t.noAnswer;
      if (mine !== undefined && mine !== null) {
        if (q.type === 'mc') txt = list(q.options)[mine] ?? '?';
        else if (q.type === 'tf') txt = (mine ? t.true : t.false).slice(2);
        else txt = String(mine) + (q.unit ? ' ' + q.unit : '');
      }
      const tag = q.type === 'estimate' && pts[opts.myUid] ? ` (${it.reveal.exact ? t.exact : t.closest}!)` : '';
      mineLabel = h('div', { class: 'review-mine ' + (pts[opts.myUid] ? 'good' : 'bad') }, `${pts[opts.myUid] ? '✅' : '❌'} ${t.yousaid}: ${txt}${tag}`);
    }
    const right = Object.keys(pts);
    const voted = !!opts.votes?.[key];
    return h('div', { class: 'review-item' },
      h('div', { class: 'review-main' },
        h('div', { class: 'review-q' }, `${i + 1}. `, q.text),
        mineLabel,
        h('div', { class: 'review-a' }, `✔ ${rv.answerText}`),
        opts.showNames ? h('div', { class: 'muted' }, `${q.type === 'estimate' ? (it.reveal.exact ? t.exact : t.closest) : t.rightBy}: ${right.map(u => opts.players?.[u]?.name || '?').join(', ') || t.nobody}`) : null,
        rv.explanation ? h('div', { class: 'explanation' }, '💡 ', rv.explanation) : null),
      opts.onVote ? h('button', { type: 'button', class: 'star-btn' + (voted ? ' on' : ''), 'aria-pressed': voted ? 'true' : 'false', title: t.voteStar, 'aria-label': t.voteStar,
        onclick: () => opts.onVote(key, !voted) }, voted ? '★' : '☆') : null,
      opts.stars?.[key] ? h('span', { class: 'star-count' }, `⭐ ${opts.stars[key]}`) : null);
  };
  const boxes = groups.map(g => {
    const s = (opts.structure || [])[g.r] || {};
    const name = [`${t.round} ${g.r + 1}`, roundName((s.tr && s.tr[lang]) || s.title)].filter(Boolean).join(': ');
    const good = opts.myUid ? g.rows.filter(({ it }) => (it.pts || {})[opts.myUid]).length : 0;
    const side = opts.myUid ? t.roundScore.replace('{n}', good).replace('{m}', g.rows.length) : t.questionsN.replace('{n}', g.rows.length);
    const d = h('details', { class: 'review-round', open: open.has(g.r) ? true : null, ontoggle: e => { if (e.target.open) open.add(g.r); else open.delete(g.r); } },
      h('summary', {}, h('strong', {}, name), h('span', { class: 'muted' }, side)),
      g.rows.map(item));
    return d;
  });
  return h('div', { class: 'review', 'data-notr': '' }, h('h3', { class: 'review-title' }, t.review), boxes);
}

// ---------- Share the app ----------
// t: { btn, text, copied }. On a phone the share menu of the phone opens (WhatsApp etc.); elsewhere the link is copied.
export async function shareApp(t) {
  const url = new URL('./', location.href).href;
  if (navigator.share) {
    try { await navigator.share({ title: 'Mr Pubquiz', text: t.text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${t.text} ${url}`); toast(t.copied); } catch { toast(url); }
}
export const shareButton = t => h('button', { class: 'ghost share-app', onclick: () => shareApp(t) }, t.btn);

// Drawn flags, because Windows has no flag emoji: it shows two letters instead ("NL NL").
const FLAGS = {
  nl: '<rect width="24" height="16" fill="#fff"/><rect width="24" height="5.33" fill="#ae1c28"/><rect y="10.67" width="24" height="5.33" fill="#21468b"/>',
  en: '<rect width="24" height="16" fill="#012169"/><path d="M0 0l24 16M24 0L0 16" stroke="#fff" stroke-width="3.2"/><path d="M0 0l24 16M24 0L0 16" stroke="#c8102e" stroke-width="1.3"/><path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="5.2"/><path d="M12 0v16M0 8h24" stroke="#c8102e" stroke-width="3"/>',
};
export const flag = lang => h('img', { class: 'flag', alt: '', width: 24, height: 16, src: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 16">${FLAGS[lang]}</svg>`) });
