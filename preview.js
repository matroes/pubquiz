// v6: preview mode. Walk through a quiz as the tv and a player's phone show it, without starting a game.
// Nothing is saved or logged: answers on the phone only live in this window.
import { h } from './ui.js?v=20261225a';
import { list, difficulty, publicQuestion, localQuestion, revealData, answerLabel, ui, langName, roundName, roundMax, normAnswer, openAccepted, formatNumber } from './logic.js?v=20261225a';
import { imageBox } from './images.js?v=20261225a';
import { tr } from './i18n.js?v=20261225a';
import { resolveTheme } from './themes.js?v=20261225a';
import { decorLayer, titleSize } from './decor.js?v=20261225a';

function parseNum(raw) {
  let x = String(raw || '').trim().replace(/[^0-9.,-]/g, '');
  if (!x) return NaN;
  if (x.includes('.') && x.includes(',')) x = x.replace(/\./g, '').replace(',', '.');
  else if (x.includes(',')) x = x.replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, '');
  return Number(x);
}

// Steps: round screen, then per question the question and the answer.
export function previewSteps(quiz) {
  const steps = [];
  list(quiz.rounds).forEach((rd, r) => {
    const qs = list(rd.questions);
    if (!qs.length) return;
    steps.push({ kind: 'round', r });
    qs.forEach((_, q) => { steps.push({ kind: 'q', r, q }); steps.push({ kind: 'a', r, q }); });
  });
  return steps;
}

export function openPreview(quiz, start = { r: 0, q: null }) {
  const steps = previewSteps(quiz);
  if (!steps.length) return false;
  const base = quiz.baseLang || 'nl';
  const langs = [base, ...list(quiz.languages)];
  const rounds = list(quiz.rounds);
  const usedRounds = rounds.map((rd, i) => i).filter(i => list(rounds[i].questions).length);
  let lang = base;
  const answers = {};
  const drafts = {};
  const findStep = (r, q) => Math.max(0, steps.findIndex(s => s.r === r && (q === null || q === undefined ? s.kind === 'round' : s.kind === 'q' && s.q === q)));
  let idx = findStep(start.r, start.q);

  const close = () => { document.removeEventListener('keydown', onKey); dlg.remove(); };
  const go = i => { idx = Math.max(0, Math.min(steps.length - 1, i)); render(); };
  const onKey = e => {
    if (e.target.matches('input, textarea, select')) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(idx + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
    else if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  const startSelect = () => h('select', { class: 'pv-start', onchange: e => { const [r, q] = e.target.value.split('_'); go(findStep(Number(r), q === '' ? null : Number(q))); } },
    usedRounds.map(ri => [
      h('option', { value: `${ri}_`, selected: steps[idx].r === ri && steps[idx].kind === 'round' ? 'selected' : null, 'data-notr': '' }, `${tr('Ronde')} ${ri + 1}${roundName(rounds[ri].title) ? ': ' + rounds[ri].title : ''}`),
      list(rounds[ri].questions).map((qq, qi) => h('option', { value: `${ri}_${qi}`, selected: steps[idx].r === ri && steps[idx].kind !== 'round' && steps[idx].q === qi ? 'selected' : null, 'data-notr': '' },
        `\u00a0\u00a0 ${tr('Vraag')} ${qi + 1}: ${String(qq.text || '').slice(0, 50)}`)),
    ]));

  function tvPane(st) {
    const rd = rounds[st.r];
    if (st.kind === 'round') {
      const title = roundName(rd.title) || tr(`Ronde ${usedRounds.indexOf(st.r) + 1}`);
      return h('div', { class: 'card center stage scene round-intro' },
        h('div', { class: 'round-no' }, `Ronde ${usedRounds.indexOf(st.r) + 1} van ${usedRounds.length}`),
        h('h2', { class: 'round-title' + titleSize(title), 'data-notr': '' }, title),
        h('div', { class: 'round-pills' }, h('span', {}, `❓ ${list(rd.questions).length} vragen`), h('span', {}, `⭐ max. ${roundMax(rd)} punten`)));
    }
    const q = list(rd.questions)[st.q];
    const reveal = st.kind === 'a';
    return h('div', { class: 'card stage' },
      h('div', { class: 'row between' },
        h('span', { class: 'muted' }, `Vraag ${st.q + 1}/${list(rd.questions).length}`),
        h('span', {}, h('span', {}, difficulty(q.difficulty).label), ` · ${q.points} pnt`)),
      h('h2', { class: 'qtext', 'data-notr': '' }, q.text || '…'),
      imageBox(reveal && q.answerImage && (q.answerImage.url || q.answerImage.id) ? q.answerImage : q.image, { cls: 'stage-img' }),
      q.type === 'mc' ? h('ol', { class: 'host-opts', type: 'A', 'data-notr': '' }, list(q.options).map((o, i) =>
        h('li', { class: reveal && i === q.answer ? 'correct' : '' }, o))) : null,
      q.type === 'tf' ? h('p', { class: 'muted' }, 'Waar of niet waar?') : null,
      q.type === 'estimate' && q.unit ? h('p', { class: 'unit-big', 'data-notr': '' }, `${ui(base).unitHint} `, h('strong', {}, q.unit)) : null,
      q.type === 'open' && !reveal ? h('p', { class: 'muted' }, '✍️ Open vraag: spelers typen hun antwoord.') : null,
      reveal ? h('div', {},
        h('div', { class: 'reveal' }, h('div', { class: 'muted' }, 'Het juiste antwoord'), h('div', { class: 'big-answer', 'data-notr': '' }, answerLabel(q, q.answer, base))),
        q.type === 'open' && q.alternatives ? h('p', { class: 'muted', 'data-notr': '' }, `${tr('Ook goed')}: ${q.alternatives}`) : null,
        q.explanation ? h('p', { class: 'explanation', 'data-notr': '' }, '💡 ', q.explanation) : null) : null);
  }

  function rightFor(q, v) {
    if (v === undefined || v === null) return false;
    if (q.type === 'open') return openAccepted(q).map(normAnswer).includes(normAnswer(v));
    if (q.type === 'estimate') return Number(v) === Number(q.answer);
    return v === q.answer;
  }

  function phonePane(st) {
    const t = ui(lang);
    const rd = rounds[st.r];
    const s = rd.tr && rd.tr[lang] && rd.tr[lang].src === rd.title ? rd.tr[lang].title : rd.title;
    if (st.kind === 'round') {
      const title = roundName(s) || `${t.round} ${usedRounds.indexOf(st.r) + 1}`;
      return h('div', { class: 'card center scene round-intro' },
        h('div', { class: 'round-no' }, t.roundOf.replace('{a}', usedRounds.indexOf(st.r) + 1).replace('{b}', usedRounds.length)),
        h('h2', { class: 'round-title' + titleSize(title) }, title),
        h('div', { class: 'round-pills' }, h('span', {}, `❓ ${list(rd.questions).length} ${t.questions}`), h('span', {}, `⭐ ${t.maxPts.replace('{n}', roundMax(rd))}`)),
        h('p', { class: 'scene-wait' }, t.waitRound));
    }
    const full = list(rd.questions)[st.q];
    const q = localQuestion(publicQuestion(full), lang);
    const key = `${st.r}_${st.q}`;
    const mine = answers[key];
    const has = mine !== undefined;
    const locked = st.kind === 'a';
    const send = v => { answers[key] = v; render(); };
    let answerUi;
    if (q.type === 'mc') {
      answerUi = h('div', { class: 'answers' }, list(q.options).map((o, i) =>
        h('button', { class: `ans ans-${i}` + (mine === i ? ' picked' : ''), disabled: locked ? true : null, onclick: () => send(i) }, h('span', { class: 'letter' }, 'ABCDEF'[i]), o)));
    } else if (q.type === 'tf') {
      answerUi = h('div', { class: 'answers two' },
        h('button', { class: 'ans ans-2' + (mine === true ? ' picked' : ''), disabled: locked ? true : null, onclick: () => send(true) }, t.true),
        h('button', { class: 'ans ans-0' + (mine === false ? ' picked' : ''), disabled: locked ? true : null, onclick: () => send(false) }, t.false));
    } else {
      const est = q.type === 'estimate';
      const inp = h('input', { type: 'text', inputmode: est ? 'decimal' : null, maxlength: 100, autocomplete: 'off', disabled: locked ? true : null,
        value: has ? (est ? formatNumber(mine) : String(mine)) : (drafts[key] || ''), placeholder: est ? t.estimatePh : t.openPh, oninput: e => { drafts[key] = e.target.value; } });
      answerUi = h('form', { class: 'estimate-wrap', onsubmit: e => {
        e.preventDefault();
        if (est) { const v = parseNum(inp.value); if (Number.isFinite(v)) send(v); }
        else if (inp.value.trim()) send(inp.value.trim().slice(0, 100));
      } },
      est && q.unit ? h('p', { class: 'unit-hint' }, t.unitHint, ' ', h('strong', {}, q.unit)) : null,
      h('div', { class: 'estimate' },
        h('div', { class: 'est-field' }, inp, est && q.unit ? h('span', { class: 'est-unit' }, q.unit) : null),
        locked ? null : h('button', { type: 'submit' }, has ? t.change : t.send)));
    }
    let revealBox = null;
    if (locked) {
      const rv = revealData(full, {}, base);
      const rt = rv.tr[lang] || rv;
      const ok = rightFor(full, mine);
      revealBox = h('div', { class: 'reveal' },
        h('div', { class: 'verdict ' + (ok ? 'good' : 'bad') }, ok ? `✓ ${t.good}` : `✗ ${t.bad}`),
        h('div', { class: 'muted' }, t.correct),
        h('div', { class: 'big-answer' }, rt.answerText),
        h('div', { class: 'muted' }, `${t.yousaid}: ${has ? answerLabel(q, mine, lang) : t.noAnswer}`),
        rt.explanation ? h('p', { class: 'explanation' }, '💡 ', rt.explanation) : null);
    }
    const d = difficulty(q.difficulty);
    return h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('span', { class: 'muted' }, `${t.round} ${usedRounds.indexOf(st.r) + 1} · ${st.q + 1}/${list(rd.questions).length}`),
        h('span', {}, h('span', { class: `badge diff-${d.key}` }, t.diff[d.key]), ` ${q.points} ${t.pts}`)),
      h('h2', { class: 'qtext' }, q.text || '…'),
      imageBox(locked && full.answerImage && (full.answerImage.url || full.answerImage.id) ? full.answerImage : q.image, { zoomHint: t.zoom }),
      answerUi,
      !locked ? h('p', { class: 'muted center' }, has ? t.received : t.choose) : null,
      revealBox);
  }

  const dlg = h('div', { class: 'modal preview-modal' });
  function render() {
    const st = steps[idx];
    // The decor of this round (or of the quiz), just like during a real quiz.
    const own = rounds[st.r].theme;
    const theme = resolveTheme(own && own.key ? own : quiz.theme);
    const mode = st.kind === 'round' ? 'full' : 'dim';
    const vars = `--bg: ${theme.bg}; --bg2: ${theme.bg2}; --accent: ${theme.accent}; --accent-ink: ${theme.accentInk}`;
    const paneCls = `has-decor${mode === 'full' ? ' decor-full' : ''}`;
    const label = st.kind === 'round' ? 'Rondescherm' : st.kind === 'q' ? 'Vraag' : 'Antwoord';
    dlg.replaceChildren(h('div', { class: 'preview' },
      h('div', { class: 'pv-bar' },
        h('strong', {}, '👁️ Voorbeeld'),
        h('label', { class: 'inline' }, 'Begin bij ', startSelect()),
        langs.length > 1 ? h('div', { class: 'lang-pills', 'data-notr': '' }, langs.map(l =>
          h('button', { class: 'pill small' + (l === lang ? ' active' : ''), onclick: () => { lang = l; render(); } }, langName(l)))) : null,
        h('button', { class: 'ghost small pv-close', onclick: close }, '✕ Sluiten')),
      h('p', { class: 'muted pv-note' }, 'Alleen om te bekijken: er wordt niets opgeslagen en er start geen spel. Antwoord gerust op de telefoon om te zien wat spelers zien.'),
      h('div', { class: 'pv-panes' },
        h('div', {}, h('div', { class: 'pv-label' }, '📺 Tv'), h('div', { class: `pv-tv ${paneCls}`, style: vars }, decorLayer(theme, mode),
          // The same header as during a real quiz: logo and name small in the corner.
          h('div', { class: 'pv-head', 'data-notr': '' }, h('img', { src: 'icons/logo-128.png', width: 26, height: 26, alt: '' }), h('span', {}, 'Mr Pubquiz')),
          tvPane(st))),
        h('div', { class: 'pv-phone-wrap' }, h('div', { class: 'pv-label' }, `📱 Telefoon van een speler`),
          h('div', { class: `pv-phone ${paneCls}`, style: vars, 'data-notr': '' }, decorLayer(theme, mode),
            h('div', { class: 'pv-head' }, h('img', { src: 'icons/logo-128.png', width: 22, height: 22, alt: '' }), h('span', {}, quiz.title || 'Mr Pubquiz')),
            phonePane(st)))),
      h('div', { class: 'pv-nav' },
        h('button', { class: 'ghost', disabled: idx === 0 ? true : null, onclick: () => go(idx - 1) }, '◀ Vorige'),
        h('span', { class: 'muted' }, h('span', {}, label), ` · ${idx + 1}/${steps.length}`),
        h('button', { disabled: idx === steps.length - 1 ? true : null, onclick: () => go(idx + 1) }, 'Volgende ▶'))));
  }
  render();
  document.body.append(dlg);
  return true;
}
