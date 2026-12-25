// v11.6: the podium film at the end of the quiz. First the red lantern, then one move up along all players to the podium.
// The big screen and the phones each play it themselves, from the same moment (podiumAt, server time), so they run in step.
import { decorLayer } from './decor.js?v=20261225b';

// Seconds. The drum roll in the sound files comes before the hit; a place appears exactly on that hit.
export const CLIMB_AT = 4.6;
const FADE = 0.6;
export const ROLL_PLACE = 1.1;
export const ROLL_WINNER = 2.4;
export const hasFilm = n => n > 3;
// About ten seconds, also with 40 players. With only a few names in between it is shorter.
export const climbTime = n => Math.min(9.6, 2.6 + Math.max(0, n - 4) * 1.4);
export const filmTime = n => CLIMB_AT + climbTime(n);

// What the screens show right now: the quizmaster's step, or a little less while the drums are still rolling.
export function podiumNow(game, rows, now) {
  const n = rows.length;
  const step = Math.min(game.podiumStep ?? n, n);
  const gone = game.podiumAt ? (now - game.podiumAt) / 1000 : Infinity;
  const film = hasFilm(n) && step === n - 3 && gone < filmTime(n) + FADE;
  const roll = film || step <= 0 || (hasFilm(n) && step <= n - 3) ? 0 : step >= n ? ROLL_WINNER : ROLL_PLACE;
  const rolling = gone < roll;
  const shown = rolling ? step - 1 : step;
  const left = film ? filmTime(n) + FADE - gone : rolling ? roll - gone : 0;
  return { step, shown, film, rolling, done: shown >= n, gone, left };
}

const clamp = x => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const back = x => (x <= 0 ? 0 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);
const mix = (a, b, k) => a + (b - a) * k;
const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text !== undefined) d.textContent = text; return d; };

let film = null;
export function stopFilm() {
  if (!film) return;
  cancelAnimationFrame(film.raf);
  window.removeEventListener('resize', film.resize);
  film.root.remove();
  document.body.classList.remove('has-film');
  film = null;
}

// Call this after every redraw. A film that is already running just goes on.
// opts: { rows, startAt, now, theme, t, myUid, skip: { label, fn } }
export function syncFilm(on, opts) {
  if (!on || matchMedia('(prefers-reduced-motion: reduce)').matches) return stopFilm();
  if (film && film.startAt === opts.startAt) return;
  stopFilm();
  const { rows, startAt, now, theme, t, myUid } = opts;
  const n = rows.length;
  const root = el('div', 'film');
  root.setAttribute('data-notr', '');
  root.append(decorLayer(theme, 'full'));
  const shade = el('div', 'film-shade');
  const world = el('div', 'film-world');
  root.append(shade, world);

  const last = rows[n - 1];
  const lan = el('div', 'film-lantern');
  const lamp = el('div', 'film-lamp', '🏮');
  const clap = el('div', 'film-clap', '👏👏👏');
  lan.append(lamp, el('h1', '', last.uid === myUid ? `${last.name} (${t.youShort})` : last.name), el('div', 'film-tag', `${t.lantern} · ${last.score} ${t.ptsLong}`), clap);
  world.append(lan);

  // From the second last up to place 4. Only the names near the screen are drawn.
  const pills = [];
  for (let i = n - 2; i >= 3; i--) {
    const row = rows[i];
    const me = row.uid === myUid;
    const d = el('div', 'film-row' + (me ? ' me' : ''));
    d.append(el('b', '', String(row.rank)), el('span', 'nm', me ? `${row.name} (${t.youShort})` : row.name), el('span', 'sc', `${row.score} ${t.pts}`));
    world.append(d);
    pills.push({ d, k: n - 1 - i, shown: null });
  }
  if (opts.skip) {
    const b = el('button', 'film-skip ghost small', opts.skip.label);
    b.type = 'button';
    b.setAttribute('data-primary', '');
    b.onclick = opts.skip.fn;
    root.append(b);
  }
  window.scrollTo(0, 0);
  document.body.append(root);
  document.body.classList.add('has-film');

  // The empty podium at the top is a copy of the real one below the film, on exactly the same spot, so the film flows over into the page.
  let H = 0; let sp = 0; let topY = 0; let narrow = false; let copies = [];
  const measure = () => {
    H = root.clientHeight; narrow = root.clientWidth < 700;
    sp = H * (narrow ? 0.17 : 0.25);
    topY = H * 0.75 + (n - 4) * sp + H * 0.55;
    lan.style.top = `${H * 0.16}px`;
    pills.forEach(p => { p.y = H * 0.25 - p.k * sp; p.d.style.top = `${p.y}px`; });
    copies.forEach(c => c.remove());
    copies = [...document.querySelectorAll('#app .final-live > h2, #app .final-live .podium')].map(src => {
      const b = src.getBoundingClientRect();
      const box = el('div', 'film-copy scene');
      box.style.cssText = `left:${b.left}px;top:${b.top + scrollY - topY}px;width:${b.width}px`;
      const c = src.cloneNode(true);
      c.style.cssText = 'margin:0;max-width:none;width:100%;animation:none';
      box.append(c);
      world.append(box);
      return box;
    });
  };
  const climb = climbTime(n);
  const draw = () => {
    if (!film) return;
    const s = (now() - startAt) / 1000;
    if (s >= CLIMB_AT + climb + FADE || !document.querySelector('.final-live')) return stopFilm();
    const k = seg(s, CLIMB_AT, CLIMB_AT + climb);
    const c = k * k * (3 - 2 * k);
    const cam = topY * c;
    world.style.transform = `translate3d(0,${cam}px,0)`;
    shade.style.opacity = mix(0.9, 0, c ** 1.3);
    root.style.opacity = 1 - seg(s, CLIMB_AT + climb, CLIMB_AT + climb + FADE);
    lan.style.opacity = seg(s, 0.4, 0.7);
    lan.style.transform = `scale(${back(seg(s, 0.4, 1.2))})`;
    lamp.style.transform = `rotate(${Math.sin(s * 3) * 13}deg)`;
    clap.style.opacity = seg(s, 1.2, 1.6);
    clap.style.transform = `scale(${1 + 0.12 * Math.abs(Math.sin(s * 9))})`;
    for (const p of pills) {
      const at = p.y + cam;
      const near = 1 - Math.min(1, Math.abs(at - H * 0.45) / (H * 0.55));
      const show = s > CLIMB_AT - 0.2 && near > 0;
      if (show !== p.shown) { p.d.style.visibility = show ? 'visible' : 'hidden'; p.shown = show; }
      if (!show) continue;
      p.d.style.opacity = clamp(near * 3);
      p.d.style.transform = `translate(-50%,-50%) scale(${mix(0.7, narrow ? 1.12 : 1.4, near)})`;
    }
    film.raf = requestAnimationFrame(draw);
  };
  film = { root, startAt, raf: 0, resize: measure };
  measure();
  window.addEventListener('resize', measure);
  draw();
}
