// Images in questions: via a link (free for everyone) or uploaded (only with permission from the owner).
// Uploaded images live in images/{owner}/{id}, separate from the quiz, and are only fetched when the
// question appears. A device loads an image once per tab; the quizmaster and the big screen keep it longer (keepImages).
import { r, get, update } from './fb.js?v=20261223g';
import { h } from './ui.js?v=20261223g';
import { list } from './logic.js?v=20261223g';

export const MB = 1024 * 1024;
export const DEFAULT_LIMIT = 10 * MB;
export const DAY_DOWNLOAD = 360 * 1000 * 1000; // Spark plan: 360 MB downloads per day
export const MAX_SIDE = 1200;
export const QUALITY = { normal: 0.6, high: 0.85 };
// Average stored size of one image (base64 text) for the "how many still fit" estimate.
export const AVG = { normal: 170 * 1024, high: 450 * 1024 };

export function fmtBytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + ' B';
  if (n < MB) return (n / 1024).toFixed(0) + ' KB';
  if (n < 1000 * MB) return (n / MB).toFixed(1).replace('.', ',') + ' MB';
  return (n / 1024 / MB).toFixed(2).replace('.', ',') + ' GB';
}

// ---------- compressing an upload ----------
function readImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Dit bestand kan ik niet als afbeelding openen.')); };
    img.src = url;
  });
}

// Returns { data (dataURL), size (stored bytes), w, h, format } for the chosen quality.
export async function compress(fileOrImg, quality = 'normal') {
  const img = fileOrImg instanceof Image ? fileOrImg : await readImage(fileOrImg);
  return draw(img, MAX_SIDE, QUALITY[quality] || QUALITY.normal);
}
function draw(img, side, quality) {
  const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const hgt = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = hgt;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hgt); // transparent parts become white (JPEG fallback)
  ctx.drawImage(img, 0, 0, w, hgt);
  let data = c.toDataURL('image/webp', quality);
  if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/jpeg', quality);
  return { data, size: data.length, w, h: hgt, format: data.slice(11, data.indexOf(';')) };
}
export { readImage };

// v11.4: a screenshot with feedback. Small letters must stay readable, so rather a bit more compression than fewer
// pixels. Aims for about 150 KB (200,000 characters as text); the database accepts at most 400,000.
export async function compressShot(file) {
  const img = await readImage(file);
  let best = null;
  for (const [side, q] of [[1600, 0.75], [1600, 0.55], [1400, 0.5], [1200, 0.45], [1000, 0.4], [800, 0.35]]) {
    best = draw(img, side, q);
    if (best.size <= 200000) break;
  }
  URL.revokeObjectURL(img.src);
  if (best.size > 400000) throw new Error('image');
  return best;
}

// ---------- v11.3: the small copy for phones ----------
// Every upload also gets a small copy next to the big one (images/{owner}/{id}/small). Players load that one, the big
// screen the big one. smallSize in the "meta" record: its size, or 0 when a copy would hardly be smaller (then there is none).
export const SMALL_SIDE = 640;
async function makeSmall(src) {
  const img = new Image();
  await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('image')); img.src = src; });
  const small = draw(img, SMALL_SIDE, 0.5).data;
  return small.length < src.length * 0.8 ? small : '';
}
// Images from before v11.3 get their copy when their owner opens the quiz. One at a time, quietly in the background.
const smallTried = new Set();
async function addSmall(owner, id) {
  const src = await imageSrc({ owner, id });
  if (!src) throw new Error('image');
  const small = await makeSmall(src);
  await update(r('/'), { [`images/${owner}/${id}/small`]: small || null, [`imagesMeta/${owner}/${id}/smallSize`]: small.length });
}
export async function addSmallCopies(uid, imgs, meta) {
  for (const i of imgs) {
    const m = meta?.[i.id];
    if (i.owner !== uid || !m || m.smallSize !== undefined || smallTried.has(i.id)) continue;
    smallTried.add(i.id);
    try { await addSmall(uid, i.id); } catch { /* no permission or no connection: players simply get the big image */ }
  }
}
// v11.4: the owner can make all missing copies at once on the admin page, and sees what went wrong.
export const missingCopies = allMeta => Object.entries(allMeta || {}).flatMap(([owner, m]) => Object.entries(m || {}).filter(([, x]) => x && x.smallSize === undefined).map(([id]) => ({ owner, id })));
export async function makeCopies(items, onStep) {
  let failed = 0, error = '';
  for (let i = 0; i < items.length; i++) {
    onStep?.(i + 1, items.length);
    try { await addSmall(items[i].owner, items[i].id); } catch (e) { failed++; error = e.message; }
  }
  return { done: items.length - failed, failed, error };
}
// What one player downloads for these images; without a known copy that is the big image.
export const smallBytes = (imgs, uid, meta) => imgs.reduce((n, i) => n + ((i.owner === uid && Number(meta?.[i.id]?.smallSize)) || Number(i.size) || 0), 0);

// ---------- v11.3: keep images on this device ----------
// Only on the page of the quizmaster (also as big screen), so nothing stays behind on the phones of players.
// The images are in the storage of the browser: at most 20 MB, and gone when not used for 30 days.
const KEEP_BYTES = 20 * MB;
const KEEP_DAYS = 30;
let store = null; // promise of the opened store, or null: do not keep
const wait = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
export function keepImages() {
  if (store || typeof indexedDB === 'undefined') return;
  store = new Promise((ok, no) => {
    const q = indexedDB.open('mrpubquiz-images', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('images', { keyPath: 'k' });
    q.onsuccess = () => ok(q.result);
    q.onerror = q.onblocked = () => no(q.error);
  });
  store.then(tidyKept).catch(() => { store = null; });
}
const table = async mode => (await store).transaction('images', mode).objectStore('images');
async function tidyKept() {
  const all = await wait((await table('readonly')).getAll());
  const old = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
  let sum = 0;
  const gone = all.sort((a, b) => b.used - a.used).filter(x => { sum += x.v.length; return x.used < old || sum > KEEP_BYTES; });
  if (!gone.length) return;
  const t = await table('readwrite');
  gone.forEach(x => t.delete(x.k));
}
async function kept(k) {
  if (!store) return '';
  try {
    const x = await wait((await table('readonly')).get(k));
    if (!x) return '';
    table('readwrite').then(t => t.put({ ...x, used: Date.now() })).catch(() => {});
    return x.v;
  } catch { return ''; }
}
async function keep(k, v) {
  if (!store) return;
  try { await wait((await table('readwrite')).put({ k, v, used: Date.now() })); await tidyKept(); } catch { /* no room: then not */ }
}
function forget(owner, id) {
  const k = cacheKey({ owner, id });
  memory.delete(k); memory.delete(k + '_small');
  if (store) table('readwrite').then(t => t.delete(k)).catch(() => {});
}

// ---------- loading (lazy, with cache) ----------
const memory = new Map();
const cacheKey = img => `img_${img.owner}_${img.id}`;

// small: the copy for phones; when there is none, the big image.
export async function imageSrc(img, small = false) {
  if (!img) return '';
  if (img.url) return img.url;
  const k = cacheKey(img) + (small ? '_small' : '');
  if (memory.has(k)) return memory.get(k);
  try { const s = sessionStorage.getItem(k); if (s) { memory.set(k, Promise.resolve(s)); return s; } } catch { /* ignore */ }
  const p = (async () => {
    const mine = small ? '' : await kept(k);
    if (mine) return mine;
    const v = (await get(r(`images/${img.owner}/${img.id}/${small ? 'small' : 'data'}`))).val() || '';
    if (!v) return small ? imageSrc(img) : '';
    if (store && !small) keep(k, v);
    else try { sessionStorage.setItem(k, v); } catch { /* storage full: memory only */ }
    return v;
  })().catch(() => { memory.delete(k); return ''; });
  memory.set(k, p);
  return p;
}

// The image element for a question. Tap to view it full screen.
// The same element is reused across redraws, so the picture doesn't flicker while answers come in.
const boxes = new Map();
export function imageBox(img, { zoomHint = '', cls = '', small = false } = {}) {
  if (!img || (!img.url && !img.id)) return null;
  const bk = (img.url || cacheKey(img)) + '|' + cls + (small ? '|small' : '');
  if (boxes.has(bk)) return boxes.get(bk);
  if (boxes.size > 30) boxes.clear();
  const el = h('img', { alt: '', loading: 'lazy' });
  const box = h('div', { class: 'qimg loading ' + cls, title: zoomHint, onclick: () => zoom(el.src, small ? img : null) }, el);
  el.onload = () => box.classList.remove('loading');
  el.onerror = () => { box.classList.remove('loading'); box.classList.add('broken'); };
  boxes.set(bk, box);
  Promise.resolve(imageSrc(img, small)).then(src => { if (src) el.src = src; else { box.classList.remove('loading'); box.classList.add('broken'); } });
  return box;
}

// big: a phone shows the small copy; the sharp image is only fetched when somebody really zooms in.
export function zoom(src, big = null) {
  if (!src) return;
  const el = h('img', { src, alt: '' });
  const o = h('div', { class: 'img-zoom', onclick: () => o.remove() }, el);
  document.body.append(o);
  if (big && !big.url) imageSrc(big).then(s => { if (s) el.src = s; });
}

// ---------- bookkeeping ----------
export const newImageId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Uploaded images in one quiz (unique), with their total size.
export function quizImages(quiz) {
  const seen = new Map();
  list(quiz?.rounds).forEach(rd => list(rd.questions).forEach(q => {
    [q.image, q.answerImage].forEach(i => { if (i && i.id) seen.set(i.owner + '/' + i.id, i); });
  }));
  return [...seen.values()];
}
export const quizImageBytes = quiz => quizImages(quiz).reduce((n, i) => n + (Number(i.size) || 0), 0);
// Space someone uses: every uploaded image in their quizzes counts once, also images that someone else
// uploaded (a copied or received quiz). Whoever removes their last quiz with an image gets that space back.
export function quizzesUsage(quizzes) {
  const m = new Map();
  Object.values(quizzes || {}).forEach(q => quizImages(q).forEach(i => m.set(i.owner + '/' + i.id, Number(i.size) || 0)));
  let bytes = 0; m.forEach(v => { bytes += v; });
  return { bytes, count: m.size, keys: new Set(m.keys()) };
}
export const usedBytes = meta => Object.values(meta || {}).reduce((n, m) => n + (Number(m.size) || 0), 0);
export const usedSmall = meta => Object.values(meta || {}).reduce((n, m) => n + (Number(m.smallSize) || 0), 0);

// Which quizzes use an uploaded image is kept in imageRefs/{owner}/{id}/{uid}_{quizId}.
// An image is only removed when no quiz (of anyone) refers to it any more. Copies of a quiz just add a reference.
export const refKey = (uid, quizId) => `${uid}_${quizId}`;
const imgKey = i => i.owner + '/' + i.id;

// Saves one upload: the image, its small "meta" record (size, date) and the reference of this quiz, in one go.
export async function saveUpload(uid, quizId, c) {
  const id = newImageId();
  const created = Date.now();
  const small = await makeSmall(c.data).catch(() => '');
  await update(r('/'), {
    [`images/${uid}/${id}`]: { data: c.data, small: small || null, w: c.w, h: c.h, created },
    [`imagesMeta/${uid}/${id}`]: { size: c.size, smallSize: small.length, created, quizId: quizId || '' },
    [`imageRefs/${uid}/${id}/${refKey(uid, quizId)}`]: true,
  });
  const k = cacheKey({ owner: uid, id });
  memory.set(k, Promise.resolve(c.data)); keep(k, c.data); // this device already has it: no download needed
  return { id, owner: uid, size: c.size };
}

export async function addRefs(uid, quizId, imgs) {
  if (!imgs.length) return;
  const upd = {};
  imgs.forEach(i => { upd[`imageRefs/${i.owner}/${i.id}/${refKey(uid, quizId)}`] = true; });
  await update(r('/'), upd);
}

// Removes this quiz's references; images that nobody uses any more are deleted.
export async function dropRefs(uid, quizId, imgs) {
  if (!imgs.length) return;
  const upd = {};
  imgs.forEach(i => { upd[`imageRefs/${i.owner}/${i.id}/${refKey(uid, quizId)}`] = null; });
  await update(r('/'), upd);
  for (const i of imgs) {
    try {
      const left = (await get(r(`imageRefs/${i.owner}/${i.id}`))).val();
      if (!left || !Object.keys(left).length) {
        await update(r('/'), { [`images/${i.owner}/${i.id}`]: null, [`imagesMeta/${i.owner}/${i.id}`]: null });
        forget(i.owner, i.id);
      }
    } catch { /* not allowed or already gone: leave it */ }
  }
}

// After saving a quiz: add references for new images, drop them for images that were taken out.
export async function syncRefs(uid, quizId, before, after) {
  const b = new Map(quizImages(before).map(i => [imgKey(i), i]));
  const a = new Map(quizImages(after).map(i => [imgKey(i), i]));
  await addRefs(uid, quizId, [...a].filter(([k]) => !b.has(k)).map(([, i]) => i));
  await dropRefs(uid, quizId, [...b].filter(([k]) => !a.has(k)).map(([, i]) => i));
}

export async function deleteImages(uid, ids) {
  if (!ids.length) return;
  const upd = {};
  ids.forEach(id => { upd[`images/${uid}/${id}`] = null; upd[`imagesMeta/${uid}/${id}`] = null; });
  await update(r('/'), upd);
  ids.forEach(id => forget(uid, id));
}

// My uploaded images that no quiz (of anyone) uses any more.
export const orphanImages = (meta, refs) => Object.keys(meta || {}).filter(id => !(refs || {})[id]);
