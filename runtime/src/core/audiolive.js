// bbops live — an Audio In that listens live: the microphone, or the sound of the page.
//
// A file is worked out once, whole (audiotable.js). A live sound has no whole: every step of the timeline that is
// new, the last samples are looked at once (look() in audiotable.js) and become the next row of a table that goes
// round, LIVE steps long (18 minutes). For the kernels that table is a file of LIVE steps that loops, and core/audio.js
// moves its start so that the step that runs now reads the row just made. A delay on a wire then reads an older row,
// so it costs nothing, as with a file.
//
// The blocks behind it go on from step to step here, with only what came before: a Band follows its loudness (1 at
// the loudest of the last half minute or so, not of a whole file), an Onset ticks one step after the peak of a rise,
// a Beat tells its tempo again every second from the last eight, and a Sections counts its parts from the moment it
// started to listen, by the seconds in "cuts" ("auto" finds none live). What was heard can be kept as a take
// (input.js): a take is a file, and a file is exact again.

import { BANDS, FPS, LOW, HIGH, bandAt, look, beat, DRUMS, drumRise, drumLeast, loudOf } from './audiotable.js';

export const LIVE = 65536; // steps in the table, as many as a column of the grid "audio" holds (graph/audio.js)
const NEVER = 1e6;
const FADE = 0.9995; // the loudest it remembers fades so: in about half a minute to a third

export function createLive() {
  const table = { steps: LIVE, wave: new Float32Array(LIVE * 2), bands: new Float32Array(LIVE * BANDS), live: true };
  let count = 0, top = 1e-9;
  return {
    table,
    get count() { return count; },
    get top() { return top; }, // the loudest band lately: the spectrum shows 1 there
    // One new step from the last samples; gives its number (counted on, so modulo LIVE in the table).
    push(win, rate) {
      const k = count++, at = (k % LIVE) * BANDS;
      const [lo, hi] = win ? look(win, rate, table.bands, at) : [0, 0];
      if (!win) table.bands.fill(0, at, at + BANDS);
      table.wave[(k % LIVE) * 2] = lo; table.wave[(k % LIVE) * 2 + 1] = hi;
      let most = 0;
      for (let b = 0; b < BANDS; b++) most = Math.max(most, table.bands[at + b]);
      top = Math.max(top * FADE, most, 1e-9);
      return k;
    },
  };
}

const bandsOf = (low, high) => {
  const lo = bandAt(Math.min(low, high)), hi = Math.max(bandAt(Math.max(low, high)), lo + 0.25), w = [];
  for (let b = Math.floor(lo); b < Math.min(BANDS, Math.ceil(hi)); b++) { const x = Math.min(hi, b + 1) - Math.max(lo, b); if (x > 0) w.push([b, x]); }
  return w;
};
const row = (t, k) => ((k % LIVE) + LIVE) % LIVE * BANDS;

// What a block gives at every new step. n: its numbers (as for a file, core/audio.js). next(table, k) gives all its
// outputs at step k; marks are for the Audio view.
export function liveBlock(type, n) {
  if (type === 'audioin' || type === 'band') { // a loudness that follows
    const w = bandsOf(type === 'band' ? n.low : LOW, type === 'band' ? n.high : HIGH), attack = type === 'band' ? n.attack : 0.01, release = type === 'band' ? n.release : 0.15;
    const up = attack > 0 ? 1 - Math.exp(-1 / (FPS * attack)) : 1, down = release > 0 ? 1 - Math.exp(-1 / (FPS * release)) : 1;
    let y = 0, most = 1e-6;
    return { next(t, k) { const r = row(t, k); let p = 0; for (const [b, x] of w) p += t.bands[r + b] * x; const v = Math.sqrt(p); y += (v - y) * (v > y ? up : down); most = Math.max(most * FADE, y, 1e-6); const out = y / most; return type === 'band' ? { out } : { level: out }; } };
  }
  // The rise between two frequencies, as flux() in audiotable.js says it, at step k.
  const rise = (t, k, w) => { let v = 0; for (const [b] of w) { const L = (s) => Math.log1p(1000 * Math.sqrt(t.bands[row(t, s) + b])); const d = L(k) - (k >= 2 ? L(k - 2) : 0); if (d > 0) v += d; } return v; };
  if (type === 'onset' && DRUMS.includes(n.drum)) { // the same sums as drums() in audiotable.js, one step late
    const apart = Math.max(1, Math.round(n.gap * FPS)), e = [0, 0, 0, 0], ticks = []; let most = 1e-9, loud = 1e-9, last = -1e9, count = 0, since = NEVER;
    return {
      marks: () => ({ onsets: ticks.slice() }),
      next(t, k) {
        const v = drumRise(n.drum, t.bands, row(t, k), k >= 2 ? row(t, k - 2) : -1);
        most = Math.max(most * FADE, v); loud = Math.max(loud * FADE, loudOf(t.bands, row(t, k))); e.push(v); e.shift();
        if (since < NEVER) since += 1 / FPS;
        const p = e[2];
        if (p > 0 && p >= e[1] && p >= e[0] && p > e[3] && p >= drumLeast(n.sensitivity, most, loud) && k - 1 - last >= apart) { last = k - 1; count++; since = 1 / FPS; ticks.push(k - 1); if (ticks.length > 400) ticks.shift(); }
        return { hit: since, count };
      },
    };
  }
  if (type === 'onset') {
    const w = bandsOf(n.low, n.high), s = Math.min(1, Math.max(0, n.sensitivity)), f = 1.15 + (1 - s) * 1.6, floor = 0.02 + (1 - s) * 0.2, apart = Math.max(1, Math.round(n.gap * FPS));
    const e = [], ticks = []; let most = 1e-9, last = -1e9, count = 0, since = NEVER;
    return {
      marks: () => ({ onsets: ticks.slice() }),
      next(t, k) {
        const v = rise(t, k, w); most = Math.max(most * FADE, v, 1e-9); e.push(v / most); if (e.length > 61) e.shift();
        // The step before is a peak when it is above both sides of it: then it ticked, one step late.
        const m = e.length, p = e[m - 2] ?? 0;
        if (since < NEVER) since += 1 / FPS;
        if (m >= 4 && p >= e[m - 3] && p >= e[m - 4] && p > e[m - 1]) {
          const mean = e.reduce((a, b) => a + b, 0) / m;
          if (p >= mean * f + floor && k - 1 - last >= apart) { last = k - 1; count++; since = 1 / FPS; ticks.push(k - 1); if (ticks.length > 400) ticks.shift(); }
        }
        return { hit: since, count };
      },
    };
  }
  if (type === 'beat') {
    let tempo = n.tempo > 0 ? n.tempo : 120, anchor = 0, seen = 0, found = false;
    return {
      marks: () => ({ tempo, first: anchor / FPS + n.nudge, bar: n.bar, live: true }),
      next(t, k) {
        seen++;
        if (seen >= 4 * FPS && seen % FPS === 0) { // the last eight seconds (or what there is), once a second
          const m = Math.min(seen, 8 * FPS), part = { steps: m, bands: new Float32Array(m * BANDS) };
          for (let i = 0; i < m; i++) part.bands.set(t.bands.subarray(row(t, k - m + 1 + i), row(t, k - m + 1 + i) + BANDS), i * BANDS);
          const got = beat(part, n.tempo);
          // (the first beat of the window moves on with it: the anchor goes to the beat of it nearest to the one before, so
          // the count of beats and bars goes on, and does not jump back every second)
          const a = k - m + 1 + Math.round(got.first * FPS), P = 60 / got.tempo * FPS;
          tempo = got.tempo; anchor = found ? a - Math.round((a - anchor) / P) * P : a; found = true;
        }
        const per = 60 / tempo, b = ((k - anchor) / FPS - n.nudge) / per, c = Math.floor(b), beats = Math.max(1, Math.round(n.bar) || 4);
        return { phase: b - c, beat: Math.max(0, c), bar: Math.floor(Math.max(0, c) / beats), hit: b < 0 ? NEVER : (b - c) * per, tempo };
      },
    };
  }
  if (type === 'sections') { // from the moment it listens: the seconds in cuts; the energy of a part against the loudest
    const cuts = (Array.isArray(n.starts) ? n.starts : []).map((x) => Math.round(x * FPS)), level = liveBlock('audioin', {});
    let first = null, part = -1, sum = 0, steps = 0, best = 1e-9;
    return {
      marks: () => ({ starts: cuts.map((c) => c / FPS), auto: false, live: true }),
      next(t, k) {
        if (first === null) first = k;
        const s = k - first; let i = 0; while (i < cuts.length && cuts[i] <= s) i++;
        if (i !== part) { part = i; sum = 0; steps = 0; }
        const v = level.next(t, k).level; sum += v; steps++; best = Math.max(best, sum / steps);
        const from = i ? cuts[i - 1] : 0, to = cuts[i];
        return { index: i, age: (s - from) / FPS, progress: to ? (s - from) / Math.max(1, to - from) : 0, energy: sum / steps / best };
      },
    };
  }
  return { next: () => ({}) };
}
