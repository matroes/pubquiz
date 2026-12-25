// Feedback from players and quizmasters to the owner of the app (v11.4).
// feedback/{uid}/{id}        the message with the kind of device, browser, version and screen (only the owner reads it)
// feedbackShots/{uid}/{id}   the screenshot, apart, so the admin page only downloads it when it is shown
// feedbackCount/{uid}        how many messages today; the database rules allow 5 a day
// feedbackReplies/{uid}/{id} the answer of the owner to a quizmaster; gone 7 days after it was read
import { r, get, update, remove, serverNow } from './fb.js?v=20261225a';
import { h, toast } from './ui.js?v=20261225a';
import { compressShot, fmtBytes } from './images.js?v=20261225a';
import { deviceInfo } from './device.js?v=20261225a';
import { APP_VERSION } from './update.js?v=20261225a';

const DAY = 24 * 60 * 60 * 1000;
export const MAX_TEXT = 500;
export const MAX_PER_DAY = 5;
export const REPLY_DAYS = 7;
export const KINDS = { idea: '💡', bug: '🐞', love: '❤️' };

const TXT = {
  nl: {
    title: '💬 Feedback', close: 'Sluiten', intro: 'Heb je een idee of werkt er iets niet goed? Laat het de kroegbaas weten.',
    idea: 'Idee of wens', bug: 'Werkt niet goed', love: 'Compliment', ph: 'Vertel het maar…', shot: '📷 Schermafbeelding toevoegen', shotName: 'Schermafbeelding', shotDel: 'Schermafbeelding weghalen',
    send: 'Versturen', sending: 'Versturen…', as: 'Verstuurd als', along: 'We sturen mee: je soort apparaat, browser, versie van de app en op welk scherm je was.', alongQuiz: 'We sturen mee: je soort apparaat, browser, versie van de app, de naam van de quiz en op welk scherm je was.',
    thanks: 'Bedankt! De kroegbaas gaat ernaar kijken 🍺', back: 'Terug', pickKind: 'Kies eerst waar het over gaat.', noText: 'Typ eerst een bericht.',
    limit: 'Je hebt vandaag al 5 berichten gestuurd. Morgen kan het weer.', fail: 'Versturen lukte niet. Je bericht staat er nog, probeer het later opnieuw.', badShot: 'Dit bestand kan ik niet als afbeelding openen.',
    answer: 'Antwoord voor jou', you: 'Jij', boss: 'Matthijs, kroegbaas van Mr Pubquiz 🍺', stays: 'Een antwoord blijft na het lezen nog 7 dagen staan.', again: 'Nieuwe feedback',
    newQ: '⏱️ Er is een nieuwe vraag', toQuiz: 'Terug naar de quiz', banner: 'Je hebt antwoord op je feedback', view: 'Bekijken',
  },
  en: {
    title: '💬 Feedback', close: 'Close', intro: 'Do you have an idea, or is something not working? Let the landlord know.',
    idea: 'Idea or wish', bug: 'Not working well', love: 'Compliment', ph: 'Tell us…', shot: '📷 Add a screenshot', shotName: 'Screenshot', shotDel: 'Remove screenshot',
    send: 'Send', sending: 'Sending…', as: 'Sent as', along: 'We also send: your kind of device, browser, app version and which screen you were on.', alongQuiz: 'We also send: your kind of device, browser, app version, the name of the quiz and which screen you were on.',
    thanks: 'Thank you! The landlord will have a look 🍺', back: 'Back', pickKind: 'First choose what it is about.', noText: 'Type a message first.',
    limit: 'You have already sent 5 messages today. You can send more tomorrow.', fail: 'Sending failed. Your message is still here, please try again later.', badShot: 'I cannot open this file as an image.',
    answer: 'An answer for you', you: 'You', boss: 'Matthijs, landlord of Mr Pubquiz 🍺', stays: 'An answer stays for 7 days after you read it.', again: 'New feedback',
    newQ: '⏱️ There is a new question', toQuiz: 'Back to the quiz', banner: 'You have an answer to your feedback', view: 'View',
  },
};
const words = lang => TXT[lang === 'nl' ? 'nl' : 'en'];

// What somebody typed stays when the window is closed, until it is sent.
let draft = { kind: '', text: '', shot: null };
let dlg = null;
let noticeEl = null;

export function closeFeedback() { dlg?.remove(); dlg = null; noticeEl = null; }
// While a player is typing, the quiz goes on: say so when there is a new question.
export function feedbackNotice() { if (noticeEl) noticeEl.hidden = false; }

const when = (t, lang) => new Date(t).toLocaleDateString(lang === 'nl' ? 'nl-NL' : 'en-GB', { day: 'numeric', month: 'short' });

// o: { uid, name, role: 'player' | 'quizmaster', lang, screen: () => text, quiz: () => title, replies }
export function openFeedback(o) {
  closeFeedback();
  const t = words(o.lang);
  const replies = Object.entries(o.replies || {}).filter(([, x]) => x?.text).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  noticeEl = h('div', { class: 'fb-notice', hidden: true }, h('strong', {}, t.newQ), h('button', { type: 'button', class: 'small', onclick: closeFeedback }, t.toQuiz));
  const box = h('div', { class: 'card modal-body fb-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t.title });
  dlg = h('div', { class: 'modal', 'data-notr': '', onclick: e => { if (e.target === dlg) closeFeedback(); } }, box);
  const head = () => h('div', { class: 'row between' }, h('h2', {}, t.title), h('button', { type: 'button', class: 'ghost small', 'aria-label': t.close, onclick: closeFeedback }, '✕'));

  const kinds = h('div', { class: 'fb-kinds' });
  const drawKinds = () => kinds.replaceChildren(...Object.entries(KINDS).map(([k, icon]) =>
    h('button', { type: 'button', class: 'fb-kind' + (draft.kind === k ? ' on' : ''), 'aria-pressed': draft.kind === k ? 'true' : 'false', onclick: () => { draft.kind = k; drawKinds(); } }, h('span', {}, icon), t[k])));
  drawKinds();
  const count = h('span', { class: 'muted small' });
  const area = h('textarea', { rows: 4, maxlength: MAX_TEXT, placeholder: t.ph, 'aria-label': t.ph, value: draft.text, oninput: e => { draft.text = e.target.value; drawCount(); } });
  const drawCount = () => { count.textContent = `${draft.text.length} / ${MAX_TEXT}`; };
  drawCount();
  const shotBox = h('div', { class: 'fb-shot' });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    try { draft.shot = await compressShot(f); drawShot(); } catch { toast(t.badShot, 'err'); }
  } });
  const drawShot = () => shotBox.replaceChildren(...(draft.shot
    ? [h('img', { src: draft.shot.data, alt: '' }), h('span', { class: 'muted small' }, `${t.shotName} · ${fmtBytes(draft.shot.size)}`), h('button', { type: 'button', class: 'ghost small', 'aria-label': t.shotDel, onclick: () => { draft.shot = null; drawShot(); } }, '✕')]
    : [h('button', { type: 'button', class: 'ghost small', onclick: () => file.click() }, t.shot)]));
  drawShot();
  const btn = h('button', { type: 'button', class: 'big fb-send', onclick: async () => {
    if (!draft.kind) return toast(t.pickKind, 'err');
    if (!draft.text.trim()) { area.focus(); return toast(t.noText, 'err'); }
    btn.disabled = true; btn.textContent = t.sending;
    let res = 'fail';
    try { res = await send(o); } catch { /* no connection, or the new database rules are not there yet */ }
    if (res === 'ok') {
      draft = { kind: '', text: '', shot: null };
      const n = noticeEl;
      box.replaceChildren(...[n, head(), h('p', { class: 'fb-thanks' }, t.thanks), h('button', { type: 'button', class: 'big', onclick: closeFeedback }, t.back)].filter(Boolean));
      return;
    }
    btn.disabled = false; btn.textContent = t.send;
    toast(res === 'limit' ? t.limit : t.fail, 'err');
  } }, t.send);

  box.append(noticeEl, head(),
    ...(replies.length ? [h('h3', {}, t.answer), ...replies.map(([, x]) => h('div', { class: 'fb-chat' },
      h('div', { class: 'fb-mine' }, h('small', {}, `${t.you} · ${when(x.asked || x.at, o.lang)}`), h('div', {}, x.q || '')),
      h('div', { class: 'fb-boss' }, h('small', {}, `${t.boss} · ${when(x.at, o.lang)}`), h('div', {}, x.text)))),
    h('p', { class: 'muted small' }, t.stays), h('hr'), h('h3', {}, t.again)] : [h('p', { class: 'muted' }, t.intro)]),
    kinds, area, h('div', { class: 'row between' }, shotBox, count), file, btn,
    h('p', { class: 'muted small' }, `${t.as} `, h('strong', {}, o.name || '–'), `. ${o.quiz ? t.alongQuiz : t.along}`));
  document.body.append(dlg);
  // Opening the window is reading the answer: no extra button needed.
  const unread = replies.filter(([, x]) => !x.readAt);
  if (unread.length) update(r(`feedbackReplies/${o.uid}`), Object.fromEntries(unread.map(([id]) => [`${id}/readAt`, serverNow()]))).catch(() => {});
}

async function send(o) {
  const now = serverNow();
  const day = now - (now % DAY);
  const c = (await get(r(`feedbackCount/${o.uid}`))).val();
  const n = c?.day === day ? Number(c.n) || 0 : 0;
  if (n >= MAX_PER_DAY) return 'limit';
  const id = 'f' + now.toString(36) + Math.random().toString(36).slice(2, 6);
  const d = await deviceInfo().catch(() => ({}));
  const dev = Object.fromEntries(['type', 'os', 'br', 'model', 'scr'].filter(k => d[k]).map(k => [k, String(d[k]).slice(0, 80)]));
  const msg = { kind: draft.kind, text: draft.text.trim().slice(0, MAX_TEXT), name: String(o.name || '–').slice(0, 60), role: o.role, at: now, v: APP_VERSION, lang: String(o.lang || '').slice(0, 10) };
  if (Object.keys(dev).length) msg.dev = dev;
  const scr = o.screen?.(); if (scr) msg.screen = String(scr).slice(0, 60);
  const quiz = o.quiz?.(); if (quiz) msg.quiz = String(quiz).slice(0, 120);
  if (draft.shot) msg.shotSize = draft.shot.size;
  const upd = { [`feedback/${o.uid}/${id}`]: msg, [`feedbackCount/${o.uid}`]: { day, n: n + 1, last: id } };
  if (draft.shot) upd[`feedbackShots/${o.uid}/${id}`] = draft.shot.data;
  await update(r('/'), upd);
  return 'ok';
}

// ---------- the answer of the owner, at the quizmaster ----------
export const unreadReplies = replies => Object.values(replies || {}).filter(x => x?.text && !x.readAt).length;
export function replyBanner(replies, lang, open) {
  const x = Object.values(replies || {}).filter(v => v?.text && !v.readAt).sort((a, b) => b.at - a.at)[0];
  if (!x) return null;
  const t = words(lang);
  const q = String(x.q || '');
  return h('div', { class: 'fb-banner', 'data-notr': '' }, h('span', { class: 'fb-banner-ic' }, '💬'),
    h('div', { class: 'fb-banner-text' }, h('strong', {}, t.banner), h('div', { class: 'muted' }, `"${q.length > 60 ? q.slice(0, 57) + '…' : q}"`)),
    h('button', { onclick: open }, t.view));
}
export const oldReplies = replies => Object.entries(replies || {}).filter(([, x]) => x?.readAt && x.readAt < serverNow() - REPLY_DAYS * DAY).map(([id]) => id);
export const tidyReplies = (uid, replies) => oldReplies(replies).forEach(id => remove(r(`feedbackReplies/${uid}/${id}`)).catch(() => {}));
