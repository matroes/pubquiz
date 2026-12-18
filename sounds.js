// Little sound effects, made in the browser itself (no sound files, nothing to download).
let ctx = null;
let master = null;
let room = null;
let enabled = true;

export const setSound = on => { enabled = !!on; };
export const soundOn = () => enabled;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    // A soft compressor keeps everything round and never too loud.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.8;
    master.connect(comp).connect(ctx.destination);
    // A small room reverb, so drums sound like they are played in a real room instead of a game console.
    const len = Math.floor(ctx.sampleRate * 1.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    room = ctx.createGain(); room.gain.value = 0.35;
    room.connect(conv).connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// Browsers only allow sound after a click or key press, so wake the audio on the first one.
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { if (enabled) ac(); }, { passive: true }));

let noiseBuf = null;
function noiseBuffer(c) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

// A soft bell / marimba note: a sine with a quiet overtone and a natural fade-out.
function bell(freq, at, { dur = 1.2, vol = 0.16, overtone = 0.25 } = {}) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  [[freq, vol], [freq * 2.01, vol * overtone], [freq * 3.0, vol * overtone * 0.3]].forEach(([f, v], k) => {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur / (k + 1));
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  });
}

// A short filtered noise hit: the basis of drums, claps and the clock tick.
function hit(at, { dur = 0.08, vol = 0.3, type = 'bandpass', freq = 2000, q = 1, wet = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master);
  if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(room); }
  src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.02);
}

// Bass drum: a sine that drops quickly in pitch.
function kick(at, vol = 0.5) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator(); const g = c.createGain();
  o.frequency.setValueAtTime(130, t0);
  o.frequency.exponentialRampToValueAtTime(45, t0 + 0.25);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
  o.connect(g).connect(master);
  const w = c.createGain(); w.gain.value = 0.4; g.connect(w).connect(room);
  o.start(t0); o.stop(t0 + 0.45);
}

// One snare stroke: drum head (a short falling tone), drum body and the rattling snare wires.
function snare(at, vol) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(200, t0); o.frequency.exponentialRampToValueAtTime(150, t0 + 0.06);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol * 0.6, t0 + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
  o.connect(g).connect(master); o.start(t0); o.stop(t0 + 0.1);
  hit(at, { dur: 0.09, vol: vol * 0.7, type: 'lowpass', freq: 1400, q: 0.7, wet: 0.5 });
  hit(at, { dur: 0.16 + Math.random() * 0.04, vol: vol * 0.55, type: 'bandpass', freq: 4200, q: 0.6, wet: 0.6 });
}

// Crash cymbal: bright noise with a long, shimmering fade.
function crash(at, vol = 0.16) {
  hit(at, { dur: 2.6, vol, type: 'highpass', freq: 5000, q: 0.4, wet: 0.8 });
  hit(at, { dur: 1.4, vol: vol * 0.6, type: 'bandpass', freq: 8500, q: 1.5, wet: 0.6 });
  hit(at, { dur: 0.6, vol: vol * 0.5, type: 'bandpass', freq: 3200, q: 0.8, wet: 0.5 });
}

const cymbal = (at, vol = 0.12) => crash(at, vol);

// Snare roll like a real drummer: about 20 strokes per second with tiny human differences in timing
// and strength, overlapping so it sounds like one continuous roll that swells, then bass drum + crash.
function drumroll(len = 1.4, end = true) {
  let t = 0; let i = 0;
  while (t < len) {
    const p = t / len;
    const v = (0.05 + 0.2 * p * p) * (0.85 + Math.random() * 0.3) * (i % 2 ? 0.92 : 1);
    snare(t + (Math.random() - 0.5) * 0.008, v);
    t += 0.05 - 0.008 * p; i++;
  }
  if (end) { kick(len, 0.6); snare(len, 0.4); crash(len, 0.17); }
  return len;
}

const applause = (at, len = 1.8) => {
  for (let t = 0; t < len; t += 0.025) {
    const fade = t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / (len - 0.3);
    hit(at + t + Math.random() * 0.02, { dur: 0.05, vol: 0.05 + 0.12 * fade * Math.random(), freq: 1200 + Math.random() * 1500, q: 1.2 });
  }
};

// Clock: a crazy fast woodblock "tikketikketik" that speeds up and climbs in pitch as time runs out.
function woodblock(at, high, lift = 1) {
  hit(at, { dur: 0.04, vol: 0.3, freq: (high ? 2600 : 1900) * lift, q: 6 });
  bell((high ? 1250 : 940) * lift, at, { dur: 0.07, vol: 0.06, overtone: 0 });
}
const TICKS = { 5: 4, 4: 5, 3: 6, 2: 8, 1: 12 };

const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, A5 = 880, D5 = 587.33, B4 = 493.88, G4 = 392;

const SOUNDS = {
  join: () => { bell(G5, 0, { dur: 0.5, vol: 0.1 }); bell(C6, 0.08, { dur: 0.7, vol: 0.09 }); },
  question: () => { bell(E5, 0, { dur: 0.9, vol: 0.13 }); bell(A5, 0.14, { dur: 1.2, vol: 0.13 }); },
  tick: (left = 5) => {
    const n = TICKS[left] || 4;
    const lift = 1 + (5 - Math.min(5, left)) * 0.06;
    for (let i = 0; i < n; i++) woodblock(i / n, i % 2 === 0, lift);
  },
  timeUp: () => { bell(G4, 0, { dur: 1.0, vol: 0.14 }); bell(D5, 0, { dur: 1.0, vol: 0.08 }); },
  reveal: () => { const t = drumroll(1.1); [C5, E5, G5].forEach((f, i) => bell(f, t + i * 0.03, { dur: 1.4, vol: 0.1 })); },
  roundEnd: () => [C5, E5, G5, C6].forEach((f, i) => bell(f, i * 0.13, { dur: 1.2, vol: 0.12 })),
  drum: () => drumroll(1.6),
  // The red lantern gets a cheerful little melody with applause: a party, not a punishment.
  lantern: () => {
    [G4, B4, D5, G5].forEach((f, i) => bell(f, i * 0.12, { dur: 0.6, vol: 0.13, overtone: 0.4 }));
    bell(G5, 0.5, { dur: 1.2, vol: 0.12 }); bell(B4, 0.5, { dur: 1.2, vol: 0.08 });
    applause(0.55, 2.2);
  },
  place: () => { const t = drumroll(0.9); bell(G5, t, { dur: 1.3, vol: 0.13 }); bell(C6, t + 0.02, { dur: 1.3, vol: 0.08 }); },
  fanfare: () => {
    const t = drumroll(1.8);
    [[C5, 0], [E5, 0.16], [G5, 0.32], [C6, 0.5]].forEach(([f, at]) => { bell(f, t + at, { dur: 1.6, vol: 0.14, overtone: 0.5 }); bell(f / 2, t + at, { dur: 1.6, vol: 0.07 }); });
    cymbal(t + 0.5, 0.12);
    applause(t + 0.6, 3);
  },
};

export const SOUND_NAMES = ['question', 'tick', 'timeUp', 'reveal', 'roundEnd', 'lantern', 'place', 'fanfare'];

export function play(name, force = false, arg) {
  if ((!enabled && !force) || !SOUNDS[name]) return;
  try { SOUNDS[name](arg); } catch { /* sound is a bonus, never an error */ }
}

// For the "test sounds" buttons: a few ticks in a row, the rest once.
export function preview(name) {
  ac();
  if (name === 'tick') { for (let i = 0; i < 5; i++) setTimeout(() => play('tick', true, 5 - i), i * 1000); return; }
  play(name, true);
}
