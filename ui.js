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

let toastTimer;
export function toast(msg, kind = '') {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast' }); document.body.append(t); }
  t.textContent = msg;
  t.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 3500);
}

export function notConfigured() {
  return h('div', { class: 'card warn' },
    h('h2', {}, 'Nog niet gekoppeld aan Firebase'),
    h('p', {}, 'Vul eerst config.js in (zie HANDLEIDING.md, stap 3). Daarna werkt deze pagina.'));
}

// F1-style podium: 2 left, 1 middle (highest), 3 right. Rest in a list, last one is the "rode lantaarn".
export function podium(rows, myUid, t = { pts: 'pnt', lantern: 'Rode lantaarn' }) {
  const top = rows.slice(0, 3);
  const lastUid = rows.length >= 3 ? rows[rows.length - 1].uid : null;
  const place = (row, pos) => row ? h('div', { class: `step step-${pos}` + (row.uid === myUid ? ' me' : '') },
    h('div', { class: 'step-name' }, row.name, row.uid === lastUid ? ' 🏮' : ''),
    h('div', { class: 'step-score' }, `${row.score} ${t.pts}`),
    h('div', { class: 'step-block' }, h('span', {}, String(row.rank)))) : h('div', { class: `step step-${pos} empty` });
  const rest = rows.slice(3);
  return h('div', { class: 'podium-wrap' },
    h('div', { class: 'podium' }, place(top[1], 2), place(top[0], 1), place(top[2], 3)),
    rest.length ? h('ol', { class: 'rest', start: 4 }, rest.map(row =>
      h('li', { class: (row.uid === lastUid ? 'lantern' : '') + (row.uid === myUid ? ' me' : '') },
        h('span', { class: 'rank' }, `${row.rank}.`),
        h('span', { class: 'nm' }, row.name),
        h('span', { class: 'sc' }, `${row.score} ${t.pts}`),
        row.uid === lastUid ? h('span', { class: 'lantern-tag' }, `🏮 ${t.lantern}`) : null))) : null,
    rows.length >= 3 && rows.length <= 3 ? h('p', { class: 'muted center' }, `🏮 ${t.lantern}: ${rows[2].name}`) : null);
}

export function scoreboard(rows, myUid, t = { pts: 'pnt' }) {
  return h('ol', { class: 'scoreboard' }, rows.map(row =>
    h('li', { class: row.uid === myUid ? 'me' : '' },
      h('span', { class: 'rank' }, `${row.rank}.`),
      h('span', { class: 'nm' }, row.name),
      h('span', { class: 'sc' }, `${row.score} ${t.pts}`))));
}

export function diffBadge(d) {
  return h('span', { class: `badge diff-${d.key}` }, d.label);
}
