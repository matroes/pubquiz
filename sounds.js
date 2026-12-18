// Little sound effects, made in the browser itself (no sound files, nothing to download).
let ctx = null;
let enabled = true;

export const setSound = on => { enabled = !!on; };
export const soundOn = () => enabled;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// Browsers only allow sound after a click or key press, so wake the audio on the first one.
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { if (enabled) ac(); }, { passive: true }));

function tone(freq, at, dur, { type = 'sine', vol = 0.18, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(at, dur, vol = 0.12, hp = 800) {
  const c = ac(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(c.currentTime + at);
}

const drumroll = (len = 1, vol = 0.09) => { for (let t = 0; t < len; t += 0.045) noise(t, 0.05, vol * (0.6 + t / len), 300); };
const claps = (at, n = 6) => { for (let i = 0; i < n; i++) noise(at + i * 0.13 + Math.random() * 0.03, 0.08, 0.22, 1200); };

const SOUNDS = {
  join: () => { tone(880, 0, 0.09, { vol: 0.12 }); tone(1320, 0.07, 0.12, { vol: 0.1 }); },
  question: () => { tone(660, 0, 0.18); tone(990, 0.15, 0.3); },
  tick: () => tone(1200, 0, 0.05, { type: 'square', vol: 0.06 }),
  timeUp: () => { tone(440, 0, 0.25, { type: 'triangle', vol: 0.2 }); tone(330, 0.22, 0.4, { type: 'triangle', vol: 0.2 }); },
  reveal: () => { drumroll(0.6); [523, 659, 784].forEach(f => tone(f, 0.62, 0.6, { type: 'triangle', vol: 0.12 })); },
  roundEnd: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.35, { type: 'triangle', vol: 0.14 })),
  drum: () => drumroll(1.2),
  // The red lantern gets a cheerful little tune with applause: a party, not a punishment.
  lantern: () => {
    [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.11, 0.22, { type: 'square', vol: 0.07 }));
    tone(784, 0.5, 0.35, { type: 'square', vol: 0.07, slide: 40 });
    claps(0.55, 8);
  },
  place: () => { drumroll(0.5, 0.07); tone(784, 0.52, 0.5, { type: 'triangle', vol: 0.16 }); tone(1175, 0.52, 0.5, { vol: 0.08 }); },
  fanfare: () => {
    drumroll(0.9, 0.08);
    const seq = [[523, 0.9, 0.16], [659, 1.06, 0.16], [784, 1.22, 0.16], [1047, 1.4, 0.9]];
    seq.forEach(([f, at, d]) => { tone(f, at, d, { type: 'sawtooth', vol: 0.07 }); tone(f / 2, at, d, { type: 'triangle', vol: 0.08 }); });
    claps(1.5, 12);
  },
};

export function play(name) {
  if (!enabled || !SOUNDS[name]) return;
  try { SOUNDS[name](); } catch { /* sound is a bonus, never an error */ }
}
