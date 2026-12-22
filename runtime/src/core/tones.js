// bbops live — which notes sound.
//
// The look at the spectrum of audiotable.js is too short to tell two keys of a piano apart that lie next to each other.
// This one is four times as long (186 ms), so it is taken every TONE_EVERY steps: a sound hardly changes faster in it.
//
//   tonesOf(samples, rate, steps) -> TONES numbers for every TONE_EVERY steps: how strong each key sounds, from the C
//       below the middle one (131 Hz) to the B almost three octaves above it (988 Hz). Lower than that a look of this
//       length cannot tell the keys apart, and higher it is mostly overtones.
//   notes(table, { hold, release }) -> a Float32Array(steps) for each of the twelve notes, whatever the octave, from 0
//       to 1, and for the chord: its root (0 is C), whether it is minor, and the seconds since it changed.
//   liveNotes({ hold, release }) -> the same from step to step, for a live sound.
//
// A tone counts when it sounds for at least "hold" seconds, so drums and slides are left out. The strongest of the
// moment is 1, and in silence all are 0. Nothing here depends on the clock: the same file gives the same numbers.

export const NOTES = ['c', 'cs', 'd', 'ds', 'e', 'f', 'fs', 'g', 'gs', 'a', 'as', 'b'];
export const TONE_LOW = 48, TONES = 36, TONE_EVERY = 3, TONE_LOOK = 8192;
const FPS = 60, NEVER = 1e6, QUIET = 0.02; // (below this part of the loudest it is silence)

let kit = null; // the twiddles and the window of the long look
function kitOf() {
  if (kit) return kit;
  const n = TONE_LOOK, bits = Math.log2(n), rev = new Uint32Array(n), cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n; i++) { let x = i, y = 0; for (let b = 0; b < bits; b++) { y = (y << 1) | (x & 1); x >>= 1; } rev[i] = y; }
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(-2 * Math.PI * i / n); sin[i] = Math.sin(-2 * Math.PI * i / n); }
  kit = { rev, cos, sin, hann: Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)), re: new Float64Array(n), im: new Float64Array(n) };
  return kit;
}
// The keys around sample "mid", into out from at.
export function toneLook(samples, mid, rate, out, at) {
  const { rev, cos, sin, hann, re, im } = kitOf(), n = TONE_LOOK, from = mid - n / 2;
  for (let i = 0; i < n; i++) { const j = from + i; re[rev[i]] = j >= 0 && j < samples.length ? samples[j] * hann[i] : 0; }
  im.fill(0);
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) {
      const c = cos[k * step], s = sin[k * step], a = i + k, b = a + half, tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
  for (let k = 0; k < TONES; k++) { // the strongest place within a third of a semitone of the key
    const hz = 440 * 2 ** ((TONE_LOW + k - 69) / 12), lo = Math.round(hz * 2 ** (-1 / 36) * n / rate), hi = Math.round(hz * 2 ** (1 / 36) * n / rate);
    let v = 0; for (let b = lo; b <= hi; b++) v = Math.max(v, re[b] * re[b] + im[b] * im[b]);
    out[at + k] = Math.sqrt(v) * 4 / n;
  }
}
export function tonesOf(samples, rate, steps) {
  const many = Math.ceil(steps / TONE_EVERY), out = new Float32Array(many * TONES);
  for (let i = 0; i < many; i++) toneLook(samples, Math.round(i * TONE_EVERY * rate / FPS), rate, out, i * TONES);
  return out;
}

// What the keys of one moment say of the twelve notes. A key only counts where it is stronger than both beside it,
// because one tone shows on more than one key. most: the loudest there is.
function chroma(keys, at, most, into) {
  let top = 0; into.fill(0);
  for (let k = 0; k < TONES; k++) top = Math.max(top, keys[at + k]);
  const quiet = most * QUIET + 1e-6;
  if (top <= quiet) return into;
  const there = Math.min(1, top / quiet - 1);
  for (let k = 0; k < TONES; k++) {
    const v = keys[at + k];
    if (v < (k ? keys[at + k - 1] : 0) || v < (k < TONES - 1 ? keys[at + k + 1] : 0)) continue;
    const n = (TONE_LOW + k) % 12;
    into[n] = Math.max(into[n], Math.max(0, v / top - 0.2) / 0.8 * there);
  }
  return into;
}
// The chord that fits best, as [root, minor]. It stays the one it was until another is clearly better.
function chordOf(now, was) {
  const fit = (r, m) => now[r] * 1.1 + now[(r + (m ? 3 : 4)) % 12] + now[(r + 7) % 12];
  let best = null, most = 0;
  for (let r = 0; r < 12; r++) for (const m of [0, 1]) { const v = fit(r, m); if (v > most) { most = v; best = [r, m]; } }
  if (!best || most < 0.3) return was;
  return was && fit(...was) * 1.15 >= most ? was : best;
}
// From the notes of each look to numbers that rise at once and fall in "release" seconds.
function follower(release) {
  const goal = new Float32Array(12), y = new Float32Array(12), up = 1 - Math.exp(-1 / (FPS * 0.04)), down = release > 0 ? 1 - Math.exp(-1 / (FPS * release)) : 1;
  let chord = null, age = NEVER;
  return {
    look(keys, at, most) { chroma(keys, at, most, goal); const next = chordOf(goal, chord); if (next !== chord) { chord = next; age = -1 / FPS; } },
    step(put) {
      if (age < NEVER) age += 1 / FPS;
      for (let n = 0; n < 12; n++) { y[n] += (goal[n] - y[n]) * (goal[n] > y[n] ? up : down); put(NOTES[n], y[n]); }
      put('root', chord ? chord[0] : 0); put('minor', chord ? chord[1] : 0); put('age', Math.max(0, age));
    },
  };
}
export function notes(table, { hold = 0.25, release = 0.4 } = {}) {
  const { steps, tones } = table, many = tones.length / TONES, w = Math.max(1, Math.round(hold * FPS / TONE_EVERY));
  let most = 0; for (const v of tones) if (v > most) most = v;
  // What sounds for less than "hold" goes: the least of the next w looks, then the most of the last w of those.
  const least = new Float32Array(tones.length), kept = new Float32Array(tones.length);
  for (let i = 0; i < many; i++) for (let k = 0; k < TONES; k++) { let v = Infinity; for (let j = 0; j < w; j++) v = Math.min(v, i + j < many ? tones[(i + j) * TONES + k] : 0); least[i * TONES + k] = v; }
  for (let i = 0; i < many; i++) for (let k = 0; k < TONES; k++) { let v = 0; for (let j = 0; j < w && j <= i; j++) v = Math.max(v, least[(i - j) * TONES + k]); kept[i * TONES + k] = v; }
  const outs = Object.fromEntries([...NOTES, 'root', 'minor', 'age'].map((n) => [n, new Float32Array(steps)])), f = follower(release);
  for (let s = 0; s < steps; s++) {
    if (s % TONE_EVERY === 0) f.look(kept, s / TONE_EVERY * TONES, most);
    f.step((n, v) => { outs[n][s] = v; });
  }
  return outs;
}
// Live there is no "next": a tone counts once it has sounded for "hold". win(): the last TONE_LOOK samples, or null.
export function liveNotes({ hold = 0.25, release = 0.4 } = {}) {
  const w = Math.max(1, Math.round(hold * FPS / TONE_EVERY)), looks = [], kept = new Float32Array(TONES), f = follower(release);
  let most = 1e-5;
  return { next(table, k) {
    if (k % TONE_EVERY === 0) {
      const keys = new Float32Array(TONES), win = table.heard;
      if (win) toneLook(win.samples, win.samples.length - TONE_LOOK / 2, win.rate, keys, 0);
      looks.push(keys); if (looks.length > w) looks.shift();
      for (let n = 0; n < TONES; n++) { kept[n] = looks.length < w ? 0 : looks.reduce((v, l) => Math.min(v, l[n]), Infinity); most = Math.max(most, keys[n]); }
      most *= 0.9985; // (the loudest of the last half minute)
      f.look(kept, 0, most);
    }
    const out = {}; f.step((n, v) => { out[n] = v; }); return out;
  } };
}
