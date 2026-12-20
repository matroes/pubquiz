// Images in questions: via a link (free for everyone) or uploaded (only with permission from the owner).
// Uploaded images live in images/{owner}/{id}, separate from the quiz, and are only fetched when the
// question appears. A device keeps an image it has already loaded, so it is downloaded once per device.
import { r, get, update } from './fb.js?v=20261220c';
import { h } from './ui.js?v=20261220c';
import { list } from './logic.js?v=20261220c';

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
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const hgt = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = hgt;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hgt); // transparent parts become white (JPEG fallback)
  ctx.drawImage(img, 0, 0, w, hgt);
  let data = c.toDataURL('image/webp', QUALITY[quality] || QUALITY.normal);
  if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/jpeg', QUALITY[quality] || QUALITY.normal);
  return { data, size: data.length, w, h: hgt, format: data.slice(11, data.indexOf(';')) };
}
export { readImage };

// ---------- loading (lazy, with cache) ----------
const memory = new Map();
const cacheKey = img => `img_${img.owner}_${img.id}`;

export async function imageSrc(img) {
  if (!img) return '';
  if (img.url) return img.url;
  const k = cacheKey(img);
  if (memory.has(k)) return memory.get(k);
  try { const s = sessionStorage.getItem(k); if (s) { memory.set(k, Promise.resolve(s)); return s; } } catch { /* ignore */ }
  const p = get(r(`images/${img.owner}/${img.id}/data`)).then(snap => {
    const v = snap.val() || '';
    try { if (v) sessionStorage.setItem(k, v); } catch { /* storage full: memory only */ }
    return v;
  }).catch(() => { memory.delete(k); return ''; });
  memory.set(k, p);
  return p;
}

// The image element for a question. Tap to view it full screen.
// The same element is reused across redraws, so the picture doesn't flicker while answers come in.
const boxes = new Map();
export function imageBox(img, { zoomHint = '', cls = '' } = {}) {
  if (!img || (!img.url && !img.id)) return null;
  const bk = (img.url || cacheKey(img)) + '|' + cls;
  if (boxes.has(bk)) return boxes.get(bk);
  if (boxes.size > 30) boxes.clear();
  const el = h('img', { alt: '', loading: 'lazy' });
  const box = h('div', { class: 'qimg loading ' + cls, title: zoomHint, onclick: () => zoom(el.src) }, el);
  el.onload = () => box.classList.remove('loading');
  el.onerror = () => { box.classList.remove('loading'); box.classList.add('broken'); };
  boxes.set(bk, box);
  Promise.resolve(imageSrc(img)).then(src => { if (src) el.src = src; else { box.classList.remove('loading'); box.classList.add('broken'); } });
  return box;
}

function zoom(src) {
  if (!src) return;
  const o = h('div', { class: 'img-zoom', onclick: () => o.remove() }, h('img', { src, alt: '' }));
  document.body.append(o);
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

// Which quizzes use an uploaded image is kept in imageRefs/{owner}/{id}/{uid}_{quizId}.
// An image is only removed when no quiz (of anyone) refers to it any more. Copies of a quiz just add a reference.
export const refKey = (uid, quizId) => `${uid}_${quizId}`;
const imgKey = i => i.owner + '/' + i.id;

// Saves one upload: the image, its small "meta" record (size, date) and the reference of this quiz, in one go.
export async function saveUpload(uid, quizId, c) {
  const id = newImageId();
  const created = Date.now();
  await update(r('/'), {
    [`images/${uid}/${id}`]: { data: c.data, w: c.w, h: c.h, created },
    [`imagesMeta/${uid}/${id}`]: { size: c.size, created, quizId: quizId || '' },
    [`imageRefs/${uid}/${id}/${refKey(uid, quizId)}`]: true,
  });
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
}

// My uploaded images that no quiz (of anyone) uses any more.
export const orphanImages = (meta, refs) => Object.keys(meta || {}).filter(id => !(refs || {})[id]);
