// bbops live — a sound file as a table, one row for every step of 1/60 s.
//
// An Audio In node does not listen while it runs: when its file is loaded, the whole of it is worked out here once, in
// plain code (in a worker, see audioworker.js). A Band reads the row of its step from that table. So scrubbing, a loop,
// a delay on a wire and a render all give the same number at the same step, and the same on WebGPU and WebGL2.
//
//   analyse(samples, rate)   -> { steps, rate, wave, bands }
//     samples  one channel (the channels of the file mixed), at "rate" samples per second
//     steps    how many steps of 1/60 s the sound lasts
//     wave     2 numbers a step: the lowest and the highest sample in it (for drawing)
//     bands    BANDS numbers a step: the power in BANDS bands from LOW to HIGH Hz, spaced as the ear hears them
//
//   column(table, { low, high, attack, release }) -> Float32Array(steps), 0 to 1
//     The loudness between two frequencies at every step, smoothed: attack and release are seconds. 1 is the loudest
//     that band gets in the whole file, so a quiet song moves as much as a loud one; gain on the node is for the rest.
//
// Nothing here depends on the clock or on the order things happen in: the same file gives the same table, to the bit.

export const FPS = 60;
export const BANDS = 64, LOW = 20, HIGH = 20000;
export const RATE = 44100; // the file is read at this rate
const SIZE = 2048; // samples in one look at the spectrum (46 ms at 44.1 kHz), centred on the step

// The edges of the bands, in Hz: BANDS + 1 numbers from LOW to HIGH.
export const EDGES = Array.from({ length: BANDS + 1 }, (_, i) => LOW * (HIGH / LOW) ** (i / BANDS));
// Which band a frequency falls in, as a number with a fraction (0 at LOW, BANDS at HIGH).
export const bandAt = (hz) => Math.log(Math.max(LOW, Math.min(HIGH, hz)) / LOW) / Math.log(HIGH / LOW) * BANDS;
export const hzAt = (band) => LOW * (HIGH / LOW) ** (band / BANDS);

// An FFT of SIZE real samples, in place on re and im (radix 2).
const REV = (() => { const r = new Uint32Array(SIZE), bits = Math.log2(SIZE); for (let i = 0; i < SIZE; i++) { let x = i, y = 0; for (let b = 0; b < bits; b++) { y = (y << 1) | (x & 1); x >>= 1; } r[i] = y; } return r; })();
const COS = new Float64Array(SIZE / 2), SIN = new Float64Array(SIZE / 2);
for (let i = 0; i < SIZE / 2; i++) { COS[i] = Math.cos(-2 * Math.PI * i / SIZE); SIN[i] = Math.sin(-2 * Math.PI * i / SIZE); }
const HANN = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / SIZE));
function fft(re, im) {
  for (let i = 0; i < SIZE; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= SIZE; len <<= 1) {
    const half = len >> 1, step = SIZE / len;
    for (let i = 0; i < SIZE; i += len) for (let k = 0; k < half; k++) {
      const c = COS[k * step], s = SIN[k * step], a = i + k, b = a + half;
      const tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c;
      re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
    }
  }
}

export function analyse(samples, rate = RATE) {
  const steps = Math.max(1, Math.ceil(samples.length / rate * FPS));
  const wave = new Float32Array(steps * 2), bands = new Float32Array(steps * BANDS);
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  // For every bin of the FFT: the band it adds to, or -1 outside LOW to HIGH. A narrow low band that holds no bin gets
  // the bin nearest to its middle, so no band stays empty for ever.
  const bin = new Int16Array(SIZE / 2).fill(-1), hz = rate / SIZE;
  for (let k = 1; k < SIZE / 2; k++) { const f = k * hz; if (f >= LOW && f < HIGH) bin[k] = Math.min(BANDS - 1, Math.floor(bandAt(f))); }
  const lone = []; // [band, bin] for the bands without a bin of their own
  for (let b = 0; b < BANDS; b++) if (!bin.includes(b)) lone.push([b, Math.max(1, Math.min(SIZE / 2 - 1, Math.round(Math.sqrt(EDGES[b] * EDGES[b + 1]) / hz)))]);
  const norm = 4 / (SIZE * SIZE); // a sine of amplitude 1 gives about 1 in its band
  for (let s = 0; s < steps; s++) {
    const mid = Math.round(s * rate / FPS), from = mid - SIZE / 2;
    // The wave: the samples of this step.
    let lo = 0, hi = 0;
    const a = Math.round(s * rate / FPS), e = Math.min(samples.length, Math.round((s + 1) * rate / FPS));
    for (let i = a; i < e; i++) { const v = samples[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    wave[s * 2] = lo; wave[s * 2 + 1] = hi;
    for (let i = 0; i < SIZE; i++) { const j = from + i; re[i] = j >= 0 && j < samples.length ? samples[j] * HANN[i] : 0; im[i] = 0; }
    fft(re, im);
    const row = s * BANDS;
    for (let k = 1; k < SIZE / 2; k++) if (bin[k] >= 0) bands[row + bin[k]] += (re[k] * re[k] + im[k] * im[k]) * norm;
    for (const [b, k] of lone) bands[row + b] = (re[k] * re[k] + im[k] * im[k]) * norm;
  }
  return { steps, rate, wave, bands };
}

// The bands of one look at a live sound: the last SIZE samples (win), the same sums as analyse() makes for a step of
// a file. Into out from at; gives the lowest and the highest of the last step of samples (for the wave).
const binsOf = new Map(); // rate -> { bin, lone }
export function look(win, rate, out, at) {
  if (!binsOf.has(rate)) {
    const bin = new Int16Array(SIZE / 2).fill(-1), hz = rate / SIZE;
    for (let k = 1; k < SIZE / 2; k++) { const f = k * hz; if (f >= LOW && f < HIGH) bin[k] = Math.min(BANDS - 1, Math.floor(bandAt(f))); }
    const lone = [];
    for (let b = 0; b < BANDS; b++) if (!bin.includes(b)) lone.push([b, Math.max(1, Math.min(SIZE / 2 - 1, Math.round(Math.sqrt(EDGES[b] * EDGES[b + 1]) / hz)))]);
    binsOf.set(rate, { bin, lone });
  }
  const { bin, lone } = binsOf.get(rate), re = new Float64Array(SIZE), im = new Float64Array(SIZE), norm = 4 / (SIZE * SIZE);
  for (let i = 0; i < SIZE; i++) re[i] = (win[win.length - SIZE + i] || 0) * HANN[i];
  fft(re, im);
  for (let b = 0; b < BANDS; b++) out[at + b] = 0;
  for (let k = 1; k < SIZE / 2; k++) if (bin[k] >= 0) out[at + bin[k]] += (re[k] * re[k] + im[k] * im[k]) * norm;
  for (const [b, k] of lone) out[at + b] = (re[k] * re[k] + im[k] * im[k]) * norm;
  let lo = 0, hi = 0;
  for (let i = Math.max(0, win.length - Math.round(rate / FPS)); i < win.length; i++) { const v = win[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  return [lo, hi];
}
export const LOOK = SIZE;

// The loudness between two frequencies, at every step: the square root of the power of the bands that lie between
// them (a band half inside counts for half), smoothed by attack and release, and 1 at its loudest.
export function column(table, { low = LOW, high = HIGH, attack = 0.01, release = 0.15 } = {}) {
  const { steps, bands } = table, out = new Float32Array(steps);
  const lo = bandAt(Math.min(low, high)), hi = Math.max(bandAt(Math.max(low, high)), lo + 0.25); // at least a quarter of a band
  const weights = [];
  for (let b = Math.floor(lo); b < Math.min(BANDS, Math.ceil(hi)); b++) { const w = Math.min(hi, b + 1) - Math.max(lo, b); if (w > 0) weights.push([b, w]); }
  const up = attack > 0 ? 1 - Math.exp(-1 / (FPS * attack)) : 1, down = release > 0 ? 1 - Math.exp(-1 / (FPS * release)) : 1;
  let y = 0, most = 0;
  for (let s = 0; s < steps; s++) {
    let p = 0;
    for (const [b, w] of weights) p += bands[s * BANDS + b] * w;
    const x = Math.sqrt(p);
    y += (x - y) * (x > y ? up : down);
    out[s] = y;
    if (y > most) most = y;
  }
  if (most > 0) for (let s = 0; s < steps; s++) out[s] /= most;
  return out;
}

// One channel of a decoded sound (an AudioBuffer): its channels mixed.
export function mono(buffer) {
  const n = buffer.length, out = new Float32Array(n), k = 1 / buffer.numberOfChannels;
  for (let c = 0; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[i] * k; }
  return out;
}

// ------------------------------------------------------------------ hits, beats and sections
// All worked out over the whole table, so they too are the same at the same step whatever happened before.

const NEVER = 1e6; // the age of what has not happened yet (as NO_EVENT in graph/nodes.js)
// How hard the sound rises at every step between two frequencies: the sum over the bands of how much louder each got
// than two steps before (a look at the spectrum lasts three steps, so one step shows little). 1 at the hardest rise.
export function flux(table, low = LOW, high = HIGH) {
  const { steps, bands } = table, out = new Float32Array(steps);
  const lo = Math.max(0, Math.floor(bandAt(Math.min(low, high)))), hi = Math.min(BANDS, Math.max(lo + 1, Math.ceil(bandAt(Math.max(low, high)))));
  const L = (s, b) => Math.log1p(1000 * Math.sqrt(bands[s * BANDS + b]));
  let most = 0;
  for (let s = 0; s < steps; s++) { // (before the file: silence, so a file that starts with a hit has one at 0)
    let v = 0;
    for (let b = lo; b < hi; b++) { const d = L(s, b) - (s >= 2 ? L(s - 2, b) : 0); if (d > 0) v += d; }
    out[s] = v; if (v > most) most = v;
  }
  if (most > 0) for (let s = 0; s < steps; s++) out[s] /= most;
  return out;
}

// The steps at which something starts (a hit, a note): where the rise is a peak and stands out above what is usual
// around it. sensitivity 0 to 1: 1 finds the softest hits. gap: seconds that at least lie between two.
export function onsets(table, { low = LOW, high = HIGH, sensitivity = 0.5, gap = 0.1 } = {}) {
  const e = flux(table, low, high), n = e.length, W = 30, s = Math.min(1, Math.max(0, sensitivity));
  const k = 1.15 + (1 - s) * 1.6, floor = 0.02 + (1 - s) * 0.2, apart = Math.max(1, Math.round(gap * FPS));
  // The mean of the rise around every step (a second wide), with running sums.
  const sum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + e[i];
  const out = [];
  let last = -1e9;
  for (let i = 0; i < n; i++) {
    const v = e[i];
    if (v < (i > 0 ? e[i - 1] : 0) || v < (i < n - 1 ? e[i + 1] : 0) || v < (i > 1 ? e[i - 2] : 0) || v < (i < n - 2 ? e[i + 2] : 0)) continue;
    const a = Math.max(0, i - W), b = Math.min(n, i + W + 1), mean = (sum[b] - sum[a]) / (b - a);
    if (v < mean * k + floor || i - last < apart) continue;
    out.push(i); last = i;
  }
  return Int32Array.from(out);
}

// The drums. What tells them apart is where the sound rises, and how: a kick low and in the body above it at once (a bass
// note has only the low), a clap or a snare all over the upper middle (a note rises there in a few bands only), a hi-hat
// at the top with little below it.
export const DRUMS = ['kick', 'clap', 'hi-hat'];
const part = (low, high) => [Math.floor(bandAt(low)), Math.ceil(bandAt(high))], LOWS = part(45, 130), BODY = part(130, 400), MIDS = part(2500, 6000), TOPS = part(8000, 16000), ALL = [0, BANDS];
const sum = (bands, [a, b], at) => { let p = 0; if (at >= 0) for (let i = a; i < b; i++) p += bands[at + i]; return p; };
export const loudOf = (bands, at) => Math.sqrt(sum(bands, ALL, at));
// How hard this drum starts between two rows of bands: now is where the row of this step begins, was that of two steps
// before (-1: silence).
export function drumRise(drum, bands, now, was) {
  const rise = (r) => Math.max(0, Math.sqrt(sum(bands, r, now)) - Math.sqrt(sum(bands, r, was)));
  if (drum === 'kick') return Math.sqrt(rise(LOWS) * rise(BODY));
  const mid = rise(MIDS), top = rise(TOPS);
  if (drum === 'hi-hat') return mid < 0.42 * top ? top : 0;
  let up = 0;
  for (let i = MIDS[0]; i < MIDS[1]; i++) if (bands[now + i] > (was >= 0 ? 2 * bands[was + i] : 0) + 1e-9) up++;
  return mid > 0.42 * top && up >= 0.7 * (MIDS[1] - MIDS[0]) ? mid : 0;
}
// From where on a rise is a hit. most: how hard this drum gets, loud: how loud the sound gets (a sound without this drum
// has rises too, but small ones).
export const drumLeast = (sensitivity, most, loud) => { const s = 1 - Math.min(1, Math.max(0, sensitivity)); return Math.max((0.1 + 0.6 * s) * most, (0.004 + 0.032 * s) * loud); };
// The steps at which a drum is hit.
export function drums(table, { drum = 'kick', sensitivity = 0.5, gap = 0.1 } = {}) {
  const { steps, bands } = table, e = new Float32Array(steps), out = [], apart = Math.max(1, Math.round(gap * FPS));
  let loud = 0;
  for (let s = 0; s < steps; s++) { e[s] = drumRise(drum, bands, s * BANDS, s >= 2 ? (s - 2) * BANDS : -1); loud = Math.max(loud, loudOf(bands, s * BANDS)); }
  const least = drumLeast(sensitivity, e.reduce((a, b) => Math.max(a, b), 0), loud);
  for (let i = 0, last = -1e9; i < steps; i++) {
    const v = e[i];
    if (!(v > 0) || v < least || v < (e[i - 1] ?? 0) || v < (e[i - 2] ?? 0) || v <= (e[i + 1] ?? 0) || v < (e[i + 2] ?? 0) || i - last < apart) continue;
    out.push(i); last = i;
  }
  return Int32Array.from(out);
}

// From a list of steps (in order): the age in seconds at every step since the last one, and how many there were.
export function ages(list, steps) {
  const age = new Float32Array(steps), count = new Float32Array(steps);
  let j = -1;
  for (let s = 0; s < steps; s++) {
    while (j + 1 < list.length && list[j + 1] <= s) j++;
    age[s] = j < 0 ? NEVER : (s - list[j]) / FPS; count[s] = j + 1;
  }
  return { age, count };
}

// The beat of the music: beats in a minute (tempo) and the second of the first beat. The rise over all frequencies,
// minus what is usual around it, is compared with itself a beat later (between 60 and 200 beats in a minute, with a
// slight preference for 120, as a person taps along); then the tempo and the first beat are fine-tuned so that the
// beats over the whole file fall on the most rise. A tempo that is given is only placed.
export function beat(table, tempo = 0) {
  const raw = flux(table), n = raw.length, e = new Float32Array(n), W = 12;
  const sum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + raw[i];
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - W), b = Math.min(n, i + W + 1); e[i] = Math.max(0, raw[i] - (sum[b] - sum[a]) / (b - a)); }
  let bpm = +tempo > 0 ? Math.min(400, Math.max(20, +tempo)) : 0;
  if (!bpm) {
    let best = -1;
    for (let lag = Math.floor(FPS * 60 / 200); lag <= Math.ceil(FPS * 60 / 60); lag++) {
      let r = 0;
      for (let i = lag; i < n; i++) r += e[i] * e[i - lag];
      const b = FPS * 60 / lag, w = Math.exp(-0.5 * (Math.log2(b / 120) / 1.0) ** 2), v = r * w;
      if (v > best) { best = v; bpm = b; }
    }
    if (!(best > 0)) return { tempo: 120, first: 0, sure: 0 };
  }
  const at = (x) => { const i = Math.floor(x), f = x - i; return i < 0 || i + 1 >= n ? 0 : e[i] * (1 - f) + e[i + 1] * f; };
  const score = (b, phase) => { const p = FPS * 60 / b; let v = 0; for (let x = phase; x < n - 1; x += p) v += at(x); return v; };
  const place = (b) => { const p = FPS * 60 / b; let bestP = 0, best = -1; for (let ph = 0; ph < p; ph += 0.5) { const v = score(b, ph); if (v > best) { best = v; bestP = ph; } } return [bestP, best]; };
  let phase = 0, top = -1;
  if (+tempo > 0) [phase, top] = place(bpm);
  else {
    let found = bpm;
    for (let b = bpm * 0.96; b <= bpm * 1.04; b += Math.max(0.02, bpm * 0.0004)) { const [ph, v] = place(b); if (v > top) { top = v; found = b; phase = ph; } }
    bpm = Math.round(found * 100) / 100; [phase, top] = place(bpm);
  }
  const mean = (sum[n] - sum[0]) / Math.max(1, n);
  return { tempo: bpm, first: phase / FPS, sure: Math.min(1, top / Math.max(1e-9, mean * n / (FPS * 60 / bpm)) / 4) };
}

// The beat at every step: where in the beat (0 to 1), which beat and which bar (from 0 at the first beat), the
// seconds since the last beat, and the tempo. Before the first beat: beat and bar 0, no age yet.
export function beats(table, { tempo, first, bar = 4, nudge = 0 }) {
  const { steps } = table, phase = new Float32Array(steps), count = new Float32Array(steps), bars = new Float32Array(steps), age = new Float32Array(steps), bpm = new Float32Array(steps).fill(tempo);
  const per = 60 / tempo, beatsIn = Math.max(1, Math.round(bar) || 4);
  for (let s = 0; s < steps; s++) {
    const b = (s / FPS - first - nudge) / per, k = Math.floor(b);
    phase[s] = b - k; count[s] = Math.max(0, k); bars[s] = Math.floor(Math.max(0, k) / beatsIn); age[s] = b < 0 ? NEVER : (b - k) * per;
  }
  return { phase, beat: count, bar: bars, hit: age, tempo: bpm };
}

// The parts of a piece (intro, verse, chorus, a drop): where the sound changes for longer than a moment. Every half
// second is described by its loudness in 16 wide bands; a part starts where the eight seconds before differ most from
// the eight after (Foote's novelty), at least "least" seconds after the one before. A start falls on the nearest beat
// when there is one (beat()). amount 0 to 1: more finds more parts. Gives the second of every start after 0.
export function sections(table, { amount = 0.5, least = 8, grid = null } = {}) {
  const { steps, bands } = table, H = FPS / 2, frames = Math.floor(steps / H), D = 16;
  if (frames < 8) return [];
  const f = Array.from({ length: frames }, (_, i) => {
    const v = new Float64Array(D + 1);
    for (let s = i * H; s < (i + 1) * H; s++) for (let b = 0; b < BANDS; b++) v[b >> 2] += bands[s * BANDS + b];
    let len = 0;
    for (let d = 0; d < D; d++) { v[d] = Math.log1p(1e4 * v[d] / H); v[D] += v[d] / D; }
    for (let d = 0; d < D; d++) len += v[d] * v[d];
    len = Math.sqrt(len) || 1; for (let d = 0; d < D; d++) v[d] /= len;
    return v;
  });
  const loud = f.map((v) => v[D]), most = Math.max(...loud, 1e-9);
  const like = (a, b) => { let v = 0; for (let d = 0; d < D; d++) v += f[a][d] * f[b][d]; return v - Math.abs(loud[a] - loud[b]) / most; };
  const L = 16, nov = new Float64Array(frames); // eight seconds a side
  for (let i = 1; i < frames - 1; i++) {
    let v = 0, w = 0;
    for (let a = -L; a < L; a++) for (let b = -L; b < L; b++) {
      const x = i + a, y = i + b;
      if (x < 0 || y < 0 || x >= frames || y >= frames) continue;
      const g = Math.exp(-0.5 * ((a + 0.5) ** 2 + (b + 0.5) ** 2) / (L * L / 4)), sign = (a < 0) === (b < 0) ? 1 : -1;
      v += sign * g * like(x, y); w += g;
    }
    nov[i] = Math.max(0, v / (w || 1));
  }
  const top = Math.max(...nov, 1e-9), want = 0.5 - 0.4 * Math.min(1, Math.max(0, amount)), apart = Math.max(1, Math.round(least * 2));
  const peaks = [];
  for (let i = 2; i < frames - 2; i++) if (nov[i] >= nov[i - 1] && nov[i] >= nov[i + 1] && nov[i] >= nov[i - 2] && nov[i] >= nov[i + 2] && nov[i] / top >= want) peaks.push(i);
  peaks.sort((a, b) => nov[b] - nov[a]);
  const kept = [];
  for (const p of peaks) if (p >= apart && frames - p >= apart / 2 && kept.every((q) => Math.abs(q - p) >= apart)) kept.push(p);
  kept.sort((a, b) => a - b);
  const snap = (sec) => { if (!grid) return sec; const per = 60 / grid.tempo, k = Math.round((sec - grid.first) / per); return k < 0 ? sec : grid.first + k * per; };
  return kept.map((p) => Math.round(snap(p / 2) * 100) / 100);
}
// The cuts of a Sections node as text: "auto", or seconds apart by spaces or commas.
export const cutsOf = (text) => (String(text ?? 'auto').trim().toLowerCase() === 'auto' || !String(text ?? '').trim() ? null : String(text).split(/[\s,;]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b));
// The part at every step: which (from 0), the seconds since it began, how far it is (0 to 1), and how loud it is
// against the loudest part (0 to 1), so a drop can be told from a quiet bridge.
export function parts(table, starts) {
  const { steps } = table, at = [0, ...starts.map((s) => Math.round(s * FPS)).filter((s) => s > 0 && s < steps)], ends = [...at.slice(1), steps];
  const index = new Float32Array(steps), age = new Float32Array(steps), progress = new Float32Array(steps), energy = new Float32Array(steps);
  const level = column(table), means = at.map((a, i) => { let v = 0; for (let s = a; s < ends[i]; s++) v += level[s]; return v / Math.max(1, ends[i] - a); }), most = Math.max(...means, 1e-9);
  for (let i = 0; i < at.length; i++) for (let s = at[i]; s < ends[i]; s++) { index[s] = i; age[s] = (s - at[i]) / FPS; progress[s] = (s - at[i]) / Math.max(1, ends[i] - at[i]); energy[s] = means[i] / most; }
  return { index, age, progress, energy };
}
