// bbops live — the short sounds of Play Sound (graph/playsound.js): made in the browser, or a file, on an event.
//
// fire(entry, count, step) is called by plain code at the step an event of that node was heard (index.js). The pitch of
// each one is worked out from the count and the seed alone, so the same round sounds the same. What was played is kept
// in a short list (played), for the tests and for the studio, also where nothing may sound (a render, a muted page).

import { readFile } from './files.js';
import { hearing } from './audio.js';

// A number from 0 to 1 for the count of a node and its seed: always the same for the same two.
export function chance(count, seed) {
  let h = (Math.imul(count | 0, 0x9e3779b1) ^ Math.imul((seed | 0) + 0x632be5ab, 0x85ebca77)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// The semitones a sound is moved by: pitch, plus up to vary up or down.
export const semitonesOf = (s, count) => s.pitch + s.vary * (chance(count, s.seed) * 2 - 1);

const files = new Map(); // src -> Promise<AudioBuffer of that context>
function bufferOf(ctx, src) {
  const key = src;
  if (!files.has(key)) {
    const p = readFile(src).then((b) => b.arrayBuffer()).then((a) => ctx.decodeAudioData(a));
    p.catch(() => files.delete(key));
    files.set(key, p);
  }
  return files.get(key);
}

// A sound made in the browser: oscillators with a short envelope. rate: 2 is an octave higher.
function synth(ctx, what, rate, volume) {
  const t = ctx.currentTime + 0.005, out = ctx.createGain();
  out.gain.value = volume; out.connect(ctx.destination);
  const tone = (type, f0, f1, len, peak = 1, at = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0 * rate, t + at); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * rate), t + at + len);
    g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(peak, t + at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    o.connect(g).connect(out); o.start(t + at); o.stop(t + at + len + 0.02);
  };
  if (what === 'blip') tone('square', 880, 880, 0.07, 0.25);
  else if (what === 'pop') tone('sine', 620, 180, 0.09, 0.9);
  else if (what === 'chime') { tone('triangle', 1320, 1320, 0.6, 0.6); tone('sine', 1980, 1980, 0.35, 0.25, 0.01); }
  else if (what === 'thud') tone('sine', 140, 48, 0.18, 1);
  else { // tick: a short burst of noise
    const n = Math.round(ctx.sampleRate * 0.025), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (chance(i, 7) * 2 - 1) * (1 - i / n) ** 3;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(out); s.start(t);
  }
}

// silent(): true while nothing may sound (a render, a test that steps by hand). opt: the numbers of the page, for the
// sliders of a Play Sound that takes part.
export function createSfx({ opt, silent = () => false }) {
  const played = [];
  return {
    played,
    fire(d, count, step) {
      const s = { ...d.sound };
      for (const [k, key] of Object.entries(s.keys || {})) if (Number.isFinite(opt[key])) s[k] = opt[key];
      const semitones = semitonesOf(s, count), rate = 2 ** (semitones / 12);
      played.push({ node: d.of, step, count, what: s.what, semitones });
      if (played.length > 200) played.shift();
      if (silent() || !(s.volume > 0)) return;
      const ctx = hearing();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const volume = Math.min(1, Math.max(0, s.volume));
      if (s.what !== 'file') { synth(ctx, s.what, rate, volume); return; }
      if (!s.src) return;
      bufferOf(ctx, s.src).then((buffer) => {
        const src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = buffer; src.playbackRate.value = rate; g.gain.value = volume;
        src.connect(g).connect(ctx.destination); src.start();
      }, () => {});
    },
  };
}
