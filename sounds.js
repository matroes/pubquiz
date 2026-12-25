// Little sound effects, made in the browser itself. Only the podium uses recordings (geluid-*.mp3).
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

// A plain tone with an optional slide, for the theme sounds (whistle, horn, 8-bit, harp).
function tone(freq, at, { type = 'sine', dur = 0.3, vol = 0.12, to = 0, vib = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + at;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  if (vib) { const l = c.createOscillator(); const lg = c.createGain(); l.frequency.value = vib; lg.gain.value = freq * 0.04; l.connect(lg).connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  g.gain.setValueAtTime(vol, t0 + Math.max(0.02, dur - 0.06));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}
const jingle = (at, len = 0.9) => { for (let i = 0; i < len * 14; i++) hit(at + i / 14 + Math.random() * 0.02, { dur: 0.06, vol: 0.12, type: 'highpass', freq: 7000, wet: 0.2 }); };

// One short sound per theme when a round starts. A theme without its own sound uses the standard one.
const ROUND_START = {
  kerst: () => { jingle(0, 1.1); [G5, E5, G5, C6].forEach((f, i) => bell(f, 0.1 + i * 0.16, { dur: 0.8, vol: 0.11, overtone: 0.5 })); },
  oudnieuw: () => { tone(400, 0, { dur: 0.7, vol: 0.05, to: 1600 }); hit(0.72, { dur: 0.5, vol: 0.4, type: 'lowpass', freq: 900, wet: 0.6 }); crash(0.75, 0.14); jingle(0.8, 0.7); },
  pasen: () => [C5, D5, E5, G5, C6].forEach((f, i) => bell(f, i * 0.09, { dur: 0.6, vol: 0.12, overtone: 0.6 })),
  sinterklaas: () => [G4, C5, E5, C5, G5].forEach((f, i) => bell(f, i * 0.18, { dur: 0.9, vol: 0.12, overtone: 0.35 })),
  halloween: () => { [E5, D5, B4, G4].forEach((f, i) => tone(f, i * 0.22, { type: 'triangle', dur: 0.5, vol: 0.1, vib: 6 })); tone(110, 0.9, { type: 'sawtooth', dur: 0.9, vol: 0.04, to: 80 }); },
  zomer: () => [C5, E5, G5, E5, A5].forEach((f, i) => bell(f, i * 0.12, { dur: 0.5, vol: 0.13, overtone: 0.9 })),
  oranje: () => { tone(330, 0, { type: 'sawtooth', dur: 0.25, vol: 0.06 }); tone(330, 0.32, { type: 'sawtooth', dur: 0.25, vol: 0.06 }); tone(392, 0.64, { type: 'sawtooth', dur: 0.6, vol: 0.07 }); kick(0.64, 0.4); },
  verjaardag: () => { tone(300, 0, { type: 'sawtooth', dur: 0.5, vol: 0.05, to: 900, vib: 18 }); jingle(0.45, 0.5); [C6, G5, E5].forEach((f, i) => bell(f, 0.5 + i * 0.07, { dur: 0.6, vol: 0.08 })); },
  casino: () => { for (let i = 0; i < 16; i++) woodblock(Math.pow(i / 16, 1.6) * 1.2, i % 2 === 0, 1.1); bell(C6, 1.3, { dur: 1.2, vol: 0.14, overtone: 0.6 }); },
  carnaval: () => { [[98, 0], [147, 0.25], [98, 0.5], [147, 0.75]].forEach(([f, at]) => { tone(f, at, { type: 'sawtooth', dur: 0.2, vol: 0.08 }); snare(at + 0.12, 0.12); }); },
  valentijn: () => [C5, E5, G5, B4 * 2, C6, E5 * 2].forEach((f, i) => bell(f, i * 0.06, { dur: 1.2, vol: 0.08, overtone: 0.2 })),
  voetbal: () => { tone(2600, 0, { dur: 0.12, vol: 0.07, vib: 40 }); tone(2600, 0.2, { dur: 0.12, vol: 0.07, vib: 40 }); tone(2600, 0.42, { dur: 0.6, vol: 0.07, vib: 40 }); },
  bruiloft: () => [G5, E5, C5, G4].forEach((f, i) => bell(f, i * 0.28, { dur: 1.6, vol: 0.12, overtone: 0.5 })),
  vrijgezellen: () => { tone(300, 0, { type: 'sawtooth', dur: 0.45, vol: 0.05, to: 900, vib: 18 }); kick(0.5, 0.45); snare(0.75, 0.2); kick(1, 0.45); },
  retro: () => [C5, E5, G5, C6, G5, C6].forEach((f, i) => tone(f, i * 0.08, { type: 'square', dur: 0.08, vol: 0.05 })),
  disco: () => { [0, 0.25, 0.5, 0.75].forEach(at => { kick(at, 0.45); hit(at + 0.125, { dur: 0.05, vol: 0.15, type: 'highpass', freq: 8000 }); }); bell(G5, 1, { dur: 0.8, vol: 0.1 }); },
  bruincafe: () => { bell(2093, 0, { dur: 0.9, vol: 0.07, overtone: 0.1 }); bell(2637, 0.03, { dur: 0.9, vol: 0.05, overtone: 0.1 }); bell(2093, 0.35, { dur: 0.9, vol: 0.06, overtone: 0.1 }); },
};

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
  // Start of a round: the sound of the theme (arg = theme key), otherwise the standard one.
  roundStart: (theme) => (ROUND_START[theme] || SOUNDS.place)(),
  place: () => { const t = drumroll(0.9); bell(G5, t, { dur: 1.3, vol: 0.13 }); bell(C6, t + 0.02, { dur: 1.3, vol: 0.08 }); },
  fanfare: () => {
    const t = drumroll(1.8);
    [[C5, 0], [E5, 0.16], [G5, 0.32], [C6, 0.5]].forEach(([f, at]) => { bell(f, t + at, { dur: 1.6, vol: 0.14, overtone: 0.5 }); bell(f / 2, t + at, { dur: 1.6, vol: 0.07 }); });
    cymbal(t + 0.5, 0.12);
    applause(t + 0.6, 3);
  },
};

// v11.6: real drums and a real audience for the podium (recordings, free to use: see HANDLEIDING.md).
// Loaded once, when the quiz gets near the end. Not loaded (yet)? Then the made-up sounds above take over.
const FILES = { applaus: 'geluid-applaus.mp3', klim: 'geluid-klim.mp3', plek: 'geluid-plek.mp3', winnaar: 'geluid-winnaar.mp3' };
const buffers = {};
const loading = {};
const loadFile = name => (loading[name] ??= (async () => {
  const c = ac(); if (!c) return;
  const res = await fetch(FILES[name]);
  if (!res.ok) throw new Error(res.status);
  const raw = await res.arrayBuffer();
  buffers[name] = await new Promise((yes, no) => { c.decodeAudioData(raw, yes, no); }); // the old form also works in tv browsers
})().catch(() => { setTimeout(() => { delete loading[name]; }, 10000); }));
export const loadSounds = () => { if (enabled) Object.keys(FILES).forEach(loadFile); };

let playing = [];
export function stopFiles() {
  const c = ctx;
  playing.forEach(({ src, g }) => { try { g.gain.setTargetAtTime(0, c.currentTime, 0.08); src.stop(c.currentTime + 0.4); } catch { /* already done */ } });
  playing = [];
}
// Plays a recording. at = seconds from now (negative: already that far on its way), from = where in the recording to begin.
// Returns false when it isn't loaded, so the caller can use another sound.
export function playFile(name, { at = 0, from = 0, vol = 1, force = false } = {}) {
  if (!enabled && !force) return true;
  const c = ac(); const buf = buffers[name];
  if (!c || !buf) return false;
  const skip = from + Math.max(0, -at);
  if (skip >= buf.duration) return true;
  const t0 = c.currentTime + Math.max(0, at);
  const src = c.createBufferSource(); const g = c.createGain();
  src.buffer = buf;
  g.gain.setValueAtTime(skip > 0 ? 0.0001 : vol, t0);
  if (skip > 0) g.gain.exponentialRampToValueAtTime(vol, t0 + 0.15);
  src.connect(g).connect(master);
  src.start(t0, skip);
  const p = { src, g };
  playing.push(p);
  src.onended = () => { playing = playing.filter(x => x !== p); };
  return true;
}

export const SOUND_NAMES = ['question', 'tick', 'timeUp', 'reveal', 'roundEnd', 'lantern', 'place', 'fanfare'];
export const THEME_SOUNDS = Object.keys(ROUND_START);

export function play(name, force = false, arg) {
  if ((!enabled && !force) || !SOUNDS[name]) return;
  try { SOUNDS[name](arg); } catch { /* sound is a bonus, never an error */ }
}

// For the "test sounds" buttons: a few ticks in a row, the rest once.
export function preview(name, arg) {
  ac();
  if (arg !== undefined) return play(name, true, arg);
  if (name === 'tick') { for (let i = 0; i < 5; i++) setTimeout(() => play('tick', true, 5 - i), i * 1000); return; }
  const file = { lantern: 'applaus', place: 'plek', fanfare: 'winnaar' }[name];
  if (!file) return play(name, true);
  loadFile(file).then(() => { stopFiles(); if (!playFile(file, { force: true })) play(name, true); });
}
