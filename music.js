// Pause music: a playlist of lounge-jazz songs (royalty-free, from Pixabay Music) in the folder "muziek".
// Random order, the songs fade into each other. A song that cannot be loaded is skipped.
export const SONGS = [
  'sunny-cafe-music-564270', 'sunny-cafe-563577', 'chill-nu-jazz-restaurant-587425', 'lounge-621603',
  'jazz-piano-restaurant-music-564275', 'jazz-fusion-piano-cocktail-bar-560074', 'jazz-midnight-club-music-556242', 'jazz-rainy-night-music-556239',
];
const FADE = 4; // seconds of crossfade
const VOLUME = 0.6;

let playing = false;
let order = [];
let pos = 0;
let current = null;
let failures = 0;
let ticker = null;
let blocked = false;

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function fade(audio, from, to, secs, done) {
  const steps = Math.max(1, Math.round(secs * 20));
  let i = 0;
  audio.volume = from;
  const t = setInterval(() => {
    i++;
    audio.volume = Math.max(0, Math.min(1, from + (to - from) * (i / steps)));
    if (i >= steps) { clearInterval(t); done?.(); }
  }, 50);
}

function startSong() {
  if (!playing) return;
  if (failures >= SONGS.length) { playing = false; return; }
  if (pos >= order.length) { order = shuffle([...SONGS]); pos = 0; }
  const name = order[pos++];
  const a = new Audio(`muziek/${name}.mp3`);
  a.preload = 'auto';
  a.volume = 0;
  a.onerror = () => { failures++; if (current === a) { current = null; startSong(); } };
  current = a;
  a.play().then(() => { failures = 0; blocked = false; fade(a, 0, VOLUME, FADE); }).catch(e => {
    if (e?.name === 'NotAllowedError') { blocked = true; current = null; playing = false; return; }
    failures++; if (current === a) { current = null; startSong(); }
  });
}

// Every second: when the song is almost over, the next one fades in while this one fades out.
function watch() {
  clearInterval(ticker);
  ticker = setInterval(() => {
    if (!playing || !current) return;
    const a = current;
    if (a.duration && !a.fading && a.duration - a.currentTime <= FADE) {
      a.fading = true;
      fade(a, a.volume, 0, FADE, () => a.pause());
      startSong();
    }
  }, 1000);
}

export function startMusic() {
  if (playing) return;
  playing = true; failures = 0;
  if (!order.length) order = shuffle([...SONGS]);
  startSong();
  watch();
}

export function stopMusic() {
  if (!playing && !current) return;
  playing = false;
  clearInterval(ticker);
  const a = current; current = null;
  if (a) fade(a, a.volume, 0, 1.5, () => a.pause());
}

// The browser refused to start the music (no click on this page yet).
export const musicBlocked = () => blocked;
export const musicPlaying = () => playing;
