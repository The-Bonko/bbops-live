// bbops live — sound from a file: Audio In and the Bands behind it (graph/nodes.js).
//
// When the file is loaded it is worked out once into a table, a row for every step of 1/60 s (audiotable.js, in a
// worker). A Band is one column of numbers from that table: the loudness between its two frequencies, smoothed with
// its attack and release. All columns of a graph stand in one grid on the video card ("audio"), and a kernel reads
// the cell of its step there. So no number of the sound comes from the clock of the browser: scrubbing, a loop, a
// delay on a wire and a render are exact, and WebGPU and WebGL2 read the very same numbers.
//
// Moving the range, the attack or the release of a Band works its column out again (a few ms) and sends the grid
// again: the kernels stay. While the timeline plays the sound is heard, and it follows when you scrub or jump.
// A render, run() and step() are silent.
//
// spec (from compile.js): { grid, width, rows, inputs: [{ id, src, end, hear }], columns: [{ id, of, row, out, type, cuts }],
//   spectra: { grid, rows, ring, readers: [{ id, of, at, length }] } | null }
//   a column is one output (out) of a block (id, of this type) and the Audio In it reads (of); "level" of an Audio In is
//   its own. Four steps stand in one cell. spectra: every Spectrum (id) has a ring of the last `ring` steps of the
//   file (of) as it hears it (at: the Audio In or its twin, when the wire has a delay), filled here step by step;
//   length: the key of its length in opt, or null when a wire gives it (then the longest).

import { readFile } from './files.js';
import { TONE_LOOK, liveNotes, notes, tonesOf } from './tones.js';
import { analyse, column, mono, RATE, FPS, onsets, drums, DRUMS, ages, beat, beats, sections, cutsOf, parts } from './audiotable.js';
import { SPECTRUM_LONGEST } from '../graph/audio.js';
import { createLive, liveBlock, LIVE } from './audiolive.js';
import { keepFile } from './files.js';
import { LOOK } from './audiotable.js';

// Tables of files that were loaded, by address: a graph that is built again finds them here.
const known = new Map(); // src -> Promise<{ table, buffer }>
const besides = (what, plain) => new Promise((done, fail) => {
  const w = new Worker(new URL('./audioworker.js', import.meta.url), { type: 'module' });
  w.onmessage = (e) => { w.terminate(); if (e.data.error) fail(new Error(e.data.error)); else done(e.data); }; w.onerror = (e) => fail(new Error(e.message)); w.postMessage(what);
}).catch(plain); // (no worker here: the same sum on the page)
// Which keys sound in a file: only worked out when a Notes asks for it, and kept with its table.
const tonesIn = (table, buffer) => (table.toned ||= besides({ samples: mono(buffer), rate: RATE, tones: table.steps }, () => ({ tones: tonesOf(mono(buffer), RATE, table.steps) })).then((t) => { table.tones = t.tones; }));
function tableOf(src) {
  if (!known.has(src)) {
    if (known.size > 6) known.delete(known.keys().next().value);
    const got = (async () => {
      const blob = await readFile(src);
      let buffer;
      try { buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer()); }
      catch { throw new Error('this browser cannot read this sound file (mp3, wav, ogg, m4a and flac work)'); }
      const samples = mono(buffer);
      let table;
      try {
        const w = new Worker(new URL('./audioworker.js', import.meta.url), { type: 'module' });
        table = await new Promise((done, fail) => { w.onmessage = (e) => (e.data.error ? fail(new Error(e.data.error)) : done(e.data)); w.onerror = (e) => fail(new Error(e.message)); w.postMessage({ samples, rate: RATE }); });
        w.terminate();
      } catch { table = analyse(samples, RATE); } // (no worker here: the same sum on the page)
      return { table, buffer };
    })();
    got.catch(() => known.delete(src));
    known.set(src, got);
  }
  return known.get(src);
}

// The sound is heard through one AudioContext. In the studio the page is a frame of it: the context of the studio
// itself is used where it may, because the browser lets a page make sound only after a click in it.
let shared = null;
export function hearing() {
  if (shared) return shared;
  let W = window;
  try { if (window.parent !== window && window.parent.AudioContext && window.parent.location.origin === location.origin) W = window.parent; } catch { /* another address */ }
  try { shared = new W.AudioContext(); } catch { shared = null; }
  return shared;
}

// Which step of a looping file belongs to a step of the timeline, as the kernel says it (graph/audio.js).
const fileStepLoop = (step, start, n) => { const k = Math.floor((step / FPS + start) * FPS + 0.5); return ((k % n) + n) % n; };
// Which second of the file belongs to a step: start, and round again (loop) or stay at the end (hold).
export function fileSecond(step, start, end, seconds) {
  const t = start + step / FPS;
  return end === 'loop' ? ((t % seconds) + seconds) % seconds : Math.min(Math.max(t, 0), seconds);
}

export function createAudio(spec, { opt, backend, offline, changed, behind = () => 0, ear = null }) {
  const { grid, width, rows } = spec;
  const data = new Float32Array(width * rows * spec.columns.length * 4);
  const inputs = spec.inputs.map((x) => ({ ...x, table: null, buffer: null, problem: '', ready: null, version: 0, found: null }));
  const cols = spec.columns.map((c) => ({ ...c, sig: '', values: null }));
  const texts = Object.fromEntries(cols.filter((c) => c.cuts !== undefined).map((c) => [c.id + '_cuts', c.cuts])); // the cuts of every Sections
  const R = spec.spectra?.ring || 0;
  const spectra = spec.spectra ? spec.spectra.readers.map((r) => ({ ...r, has: new Float64Array(R).fill(NaN) })) : []; // has: the step in each place
  const sheet = spectra.length ? new Float32Array(width * spec.spectra.rows * spectra.length * 4) : null;
  let sent = '', sentSheet = '', version = 0;
  const by = (id) => inputs.find((x) => x.id === id);
  const q = (id, k, v) => (Number.isFinite(+opt[id + '_' + k]) ? +opt[id + '_' + k] : v);
  // What the numbers of a column depend on, besides the file.
  // (c.follows: a parameter that follows a knob of an Audio Hub, by the key of that knob)
  const numbers = (c) => { const p = (id, k, v) => (c.follows?.[k] && Number.isFinite(+opt[c.follows[k]]) ? +opt[c.follows[k]] : q(id, k, v)); return ({
    band: () => ({ low: p(c.id, 'low', 60), high: p(c.id, 'high', 250), attack: p(c.id, 'attack', 0.01), release: p(c.id, 'release', 0.15) }),
    audioin: () => ({}),
    onset: () => ({ low: p(c.id, 'low', 20), high: p(c.id, 'high', 20000), sensitivity: p(c.id, 'sensitivity', 0.5), gap: p(c.id, 'gap', 0.1), ...(DRUMS.includes(c.drum) ? { drum: c.drum } : null) }),
    beat: () => ({ tempo: p(c.id, 'tempo', 0), nudge: p(c.id, 'nudge', 0), bar: p(c.id, 'bar', 4) }),
    notes: () => ({ hold: p(c.id, 'hold', 0.25), release: p(c.id, 'release', 0.4) }),
    sections: () => ({ cuts: texts[c.id + '_cuts'] ?? 'auto', amount: p(c.id, 'amount', 0.5), least: p(c.id, 'least', 8) }),
  }[c.type]?.() ?? {}); };
  // The beat of a file at a tempo (0: found in it): kept, because Beat and Sections both ask for it.
  function beatOf(x, tempo) {
    const key = x.version + ' ' + tempo;
    if (x.found?.key !== key) x.found = { key, ...beat(x.table, tempo) };
    return x.found;
  }
  // What a block makes of the file, for all its outputs at once; kept per block. marks: what the Audio view shows.
  const made = new Map(); // id -> { sig, outs: { out: Float32Array }, marks }
  function make(c, x, n) {
    const sig = x.version + JSON.stringify(n), was = made.get(c.id);
    if (was?.sig === sig) return was;
    const t = x.table;
    let got;
    if (c.type === 'audioin') got = { outs: { level: column(t, { attack: 0.01, release: 0.15 }) } };
    else if (c.type === 'band') got = { outs: { out: column(t, n) } };
    else if (c.type === 'onset') { const list = n.drum ? drums(t, n) : onsets(t, n), a = ages(list, t.steps); got = { outs: { hit: a.age, count: a.count }, marks: { onsets: Array.from(list) } }; }
    else if (c.type === 'beat') { const b = beatOf(x, n.tempo); got = { outs: beats(t, { tempo: b.tempo, first: b.first, bar: n.bar, nudge: n.nudge }), marks: { tempo: b.tempo, first: b.first + n.nudge, bar: n.bar } }; }
    else if (c.type === 'notes') got = { outs: notes(t, n) };
    else if (c.type === 'sections') {
      const own = cutsOf(n.cuts), starts = own || sections(t, { amount: n.amount, least: n.least, grid: beatOf(x, 0) });
      got = { outs: parts(t, starts), marks: { starts, auto: !own } };
    } else got = { outs: {} };
    got.sig = sig; made.set(c.id, got);
    return got;
  }

  function load(x, src) {
    if (x.from === 'mic' || x.from === 'page') return listen(x);
    x.src = src; x.table = null; x.buffer = null; x.played = null; x.problem = ''; x.version++; // (played: the sound of the file before)
    opt[x.id + '_steps'] = 0; // 0: no sound (yet), every Band gives 0
    stop(x);
    const v = x.version;
    x.ready = !src ? Promise.resolve() : tableOf(src).then(async (got) => { if (cols.some((c) => c.of === x.id && c.type === 'notes')) await tonesIn(got.table, got.buffer); return got; }).then(({ table, buffer }) => {
      if (v !== x.version) return;
      // (a column of the grid holds width * rows * 4 steps, some 18 minutes: a longer file plays as far as that, and says so)
      const room = width * rows * 4;
      if (table.steps > room) { x.problem = `the sound is longer than ${Math.floor(room / FPS / 60)} minutes: its blocks stop there`; console.warn('bbops live: ' + x.problem); }
      x.table = table; x.buffer = buffer; opt[x.id + '_steps'] = Math.min(table.steps, room);
      for (const c of cols) if (c.of === x.id) c.sig = '';
      x.top = 1e-12; for (const v of table.bands) if (v > x.top) x.top = v; // (the spectrum shows 1 at the loudest of the file)
      for (const q of spectra) if (q.of === x.id) q.has.fill(NaN);
      work(); changed();
    }, (e) => { if (v === x.version) { x.problem = e.message; console.warn('bbops live: ' + e.message); changed(); } });
  }

  // Every column whose numbers or file changed, worked out again; then the grid, if anything is new.
  function work() {
    let any = false;
    for (const c of cols) {
      const x = by(c.of), n = numbers(c), sig = x?.table ? x.version + JSON.stringify(n) : '';
      if (x?.live) { if (sig !== c.sig) { c.sig = sig; c.block = c.type === 'notes' ? liveNotes(n) : liveBlock(c.type, c.type === 'sections' ? { ...n, starts: cutsOf(n.cuts) || [] } : n); } continue; } // (from the next step on)
      if (sig === c.sig) continue;
      c.sig = sig; any = true;
      c.values = x?.table ? make(c, x, n).outs[c.out] || null : null;
      const at = c.row * width * rows * 4, most = width * rows * 4; // four steps to a cell
      data.fill(0, at, at + most);
      if (c.values) data.set(c.values.subarray(0, Math.min(c.values.length, most)), at);
    }
    if (any) { sent = ''; version++; }
    const at = `${backend.allocW} ${backend.allocH}`; // (a grid that was made again is empty)
    // (before the first frame there are no grids yet: then it goes at that frame)
    if (sent !== at && cols.length && backend.allocW) { backend.writeRows(grid, rows * cols.length, data); sent = at; }
  }

  // The rings of the Spectrum nodes: the steps they can show at this step of the timeline, put in their place (the
  // step modulo the ring) where they are not yet, and sent when one is new. Only a frame of one step or a jump sends:
  // what is there already stays.
  const BANDS4 = 16; // cells for a step (64 bands, four to a cell)
  function ring(step) {
    if (!sheet) return;
    const at = `${backend.allocW} ${backend.allocH}`;
    if (sentSheet !== at) for (const q of spectra) q.has.fill(NaN); // (a grid that was made again is empty)
    let fresh = false;
    for (const [i, q] of spectra.entries()) {
      const x = by(q.of);
      if (!x?.table) continue;
      const n = x.table.steps, b = x.table.bands, start = +opt[x.id + '_start'] || 0, loop = x.end === 'loop';
      const raw = Math.floor(((step - behind(q.at)) / FPS + start) * FPS + 0.5); // as the kernel of Audio In says it
      const len = q.length ? Math.min(Math.max(+opt[q.length] || 0, 0), SPECTRUM_LONGEST) : SPECTRUM_LONGEST;
      const top = loop ? raw : Math.min(Math.max(raw, 0), n - 1), L = Math.floor(len * FPS);
      const base = i * width * spec.spectra.rows * 4;
      for (let j = 0; j <= L; j++) {
        const k = top - j;
        if (k < 0 && !loop) break;
        const place = ((k % R) + R) % R;
        if (q.has[place] === k) continue;
        q.has[place] = k; fresh = true;
        const row = ((k % n) + n) % n, to = base + place * BANDS4 * 4;
        for (let c = 0; c < BANDS4 * 4; c++) sheet[to + c] = b[row * BANDS4 * 4 + c] / x.top;
      }
    }
    if ((fresh || sentSheet !== at) && backend.allocW) { backend.writeRows(spec.spectra.grid, spec.spectra.rows * spectra.length, sheet); sentSheet = at; }
  }

  // ------------------------------------------------------------ hearing it
  const voice = new Map(); // input -> { source, gain, from (second of the file), at (time of the context) }
  function stop(x) { const v = voice.get(x); if (v) { try { v.source.stop(); } catch { /* not started */ } v.source.disconnect(); voice.delete(x); } }
  function play(x, second) {
    const ctx = hearing();
    if (!ctx || !x.buffer) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!x.played || x.played.ctx !== ctx) { // the sound in the realm of that context
      const b = ctx.createBuffer(x.buffer.numberOfChannels, x.buffer.length, x.buffer.sampleRate);
      for (let i = 0; i < x.buffer.numberOfChannels; i++) b.copyToChannel(x.buffer.getChannelData(i), i);
      x.played = { ctx, b };
    }
    stop(x);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = x.played.b; source.loop = x.end === 'loop';
    gain.gain.value = Math.max(0, opt[x.id + '_gain'] ?? 1);
    source.connect(gain).connect(ctx.destination);
    source.start(0, Math.min(second, x.buffer.duration - 0.001));
    voice.set(x, { source, gain, from: second, at: ctx.currentTime, ctx });
  }
  // Right before a frame. playing: the timeline runs by itself.
  function hear(step, playing) {
    for (const x of inputs) {
      const on = playing && !offline && x.buffer && x.hear !== 'off';
      if (!on) { stop(x); continue; }
      const seconds = x.buffer.duration, want = fileSecond(step, opt[x.id + '_start'] || 0, x.end, seconds);
      if (x.end !== 'loop' && want >= seconds - 0.01) { stop(x); continue; }
      const v = voice.get(x);
      if (v) {
        let is = v.from + (v.ctx.currentTime - v.at);
        if (x.end === 'loop') is %= seconds;
        let off = want - is;
        if (x.end === 'loop' && Math.abs(off) > seconds / 2) off -= Math.sign(off) * seconds;
        v.gain.gain.value = Math.max(0, opt[x.id + '_gain'] ?? 1);
        if (Math.abs(off) < 0.08 || (v.ctx.state !== 'running' && Math.abs(off) < 0.5)) continue; // close enough: a jump would click
      }
      play(x, want);
    }
  }

  // ------------------------------------------------------------ live
  // An Audio In on the microphone or the sound of the page: a table that goes round, a row for every new step.
  const win = new Float32Array(cols.some((c) => c.type === 'notes') ? TONE_LOOK : LOOK);
  function listen(x) {
    x.live = createLive(); x.table = x.live.table; x.buffer = null; x.problem = ''; x.version++; x.top = 1e-9; x.last = null;
    opt[x.id + '_steps'] = LIVE; opt[x.id + '_start'] = 0;
    for (const c of cols) if (c.of === x.id) { c.sig = ''; c.values = new Float32Array(LIVE); }
    for (const q of spectra) if (q.of === x.id) q.has.fill(NaN);
    x.ready = Promise.resolve();
    if (!ear) x.problem = 'this page cannot listen';
    else if (x.from === 'page' && !offline && !ear.active) { // (one that plays already; one that starts later is heard by input.js)
      const el = [...document.querySelectorAll('audio[data-live-audio], video[data-live-audio]')].find((m) => !m.paused);
      if (el) try { ear.element(el); } catch (e) { x.problem = 'no sound from this element: ' + e.message; }
    } else if (x.from === 'mic' && !offline && !ear.active) ear.mic().catch((e) => { x.problem = e.name === 'NotAllowedError' ? 'the microphone is blocked for this page' : 'no microphone: ' + e.message; changed(); });
    work();
  }
  // A new step of the timeline: the next row of every live table, and of the blocks behind it.
  const cell = (c, k) => { const i = k % LIVE, q = i >> 2; return { at: c.row * width * rows * 4 + i, x: q % width, y: c.row * rows + Math.floor(q / width), from: c.row * width * rows * 4 + (q << 2) }; };
  // (the ear moves on by a step at every call: once a step, the same samples for every live input)
  let heardStep = NaN, hearsNow = false;
  function heardAt(step) {
    for (const x of inputs) {
      if (!x.live || x.last === step) continue;
      x.last = step;
      if (heardStep !== step) { heardStep = step; hearsNow = !!ear?.samples(win); }
      const hears = hearsNow, k = x.live.push(hears ? win : null, ear?.rate || RATE);
      x.table.heard = hears ? { samples: win, rate: ear?.rate || RATE } : null; // (for a Notes)
      opt[x.id + '_start'] = (k - step) / FPS; // the kernel of Audio In then says k at this step (graph/audio.js)
      x.top = x.live.top;
      for (const c of cols) {
        if (c.of !== x.id || !c.block) continue;
        const got = c.block.next(x.table, k), v = got[c.out] ?? 0, at = cell(c, k);
        c.values[k % LIVE] = v; c.now = v; data[at.at] = v;
        if (backend.allocW && sent) backend.writeSpan?.(grid, at.x, at.y, 1, data, at.from);
      }
    }
  }

  inputs.forEach((x) => load(x, x.src));
  return {
    has: (key) => inputs.some((x) => key === x.id + '_src') || key in texts,
    load(key, src) {
      if (key in texts) { if (texts[key] !== src) { texts[key] = src; changed(); } return; }
      const x = inputs.find((y) => key === y.id + '_src'); if (x && x.src !== src) { load(x, src); changed(); }
    },
    // The numbers of the blocks at a step of the timeline, as "<id>~<out>" in opt: a Scenes that picks by one of
    // them reads it there (graph/scenes.js), so a part of a song is in view from its very first step.
    at(step) {
      if (!offline) heardAt(step);
      ring(step);
      for (const c of cols) {
        const x = by(c.of);
        if (x?.live) { opt[c.id + '~' + c.out] = (c.now ?? 0) * (c.out === 'level' || c.type === 'band' ? Math.max(0, +opt[x.id + '_gain'] || 0) * (c.type === 'band' ? +opt[c.id + '_gain'] : 1) : 1); continue; }
        if (!c.values || !x?.table) { opt[c.id + '~' + c.out] = 0; continue; }
        const k = x.end === 'loop' ? fileStepLoop(step, opt[x.id + '_start'] || 0, c.values.length) : Math.min(Math.max(Math.floor((step / FPS + (+opt[x.id + '_start'] || 0)) * FPS + 0.5), 0), c.values.length - 1);
        opt[c.id + '~' + c.out] = c.values[k] * (c.out === 'level' || c.type === 'band' ? Math.max(0, +opt[x.id + '_gain'] || 0) * (c.type === 'band' ? +opt[c.id + '_gain'] : 1) : 1);
      }
    },
    loaded: () => Promise.all(inputs.map((x) => x.ready)),
    get problems() { return inputs.filter((x) => x.problem).map((x) => [x.id, x.problem]); },
    update(step, playing) { work(); hear(step, playing); },
    // For the studio: what changed last, the table of every file, and the column of every Band.
    get version() { return version; },
    tables: () => Object.fromEntries(inputs.filter((x) => x.table && x.buffer).map((x) => [x.id, { steps: x.table.steps, wave: x.table.wave, bands: x.table.bands, seconds: x.buffer.duration, src: x.src }])),
    columns: () => Object.fromEntries(cols.filter((c) => c.values && !by(c.of)?.live).map((c) => [c.id + '.' + c.out, c.values])),
    // What the Audio view draws of each block: the ticks of an Onset, the tempo of a Beat, the parts of a Sections.
    marks: () => Object.fromEntries([...[...made].filter(([id, m]) => m.marks && cols.some((c) => c.id === id && c.values && !by(c.of)?.live)).map(([id, m]) => [id, m.marks]),
      ...cols.filter((c) => c.block?.marks).map((c) => [c.id, c.block.marks()])]),
    // The live inputs: how many steps each has heard, and whether a take is being recorded.
    live: () => Object.fromEntries(inputs.filter((x) => x.live).map((x) => [x.id, { from: x.from, steps: x.live.count, recording: !!ear?.recording, hears: !!ear?.active, ear: !!ear?.ear }])),
    // What the live inputs heard lately, for the studio to draw (the node, the Audio view): the last n steps, the newest
    // last. k: the number of the newest; step: the step of the timeline it was heard at; columns: "<id>.<out>".
    recent(n = 300) {
      const got = {};
      for (const x of inputs) {
        if (!x.live || !x.live.count) continue;
        const k = x.live.count - 1, m = Math.min(n, x.live.count), t = x.table, wave = new Float32Array(m * 2), bands = new Float32Array(m * 64), columns = {};
        for (let i = 0; i < m; i++) {
          const r = ((k - m + 1 + i) % LIVE + LIVE) % LIVE;
          wave[i * 2] = t.wave[r * 2]; wave[i * 2 + 1] = t.wave[r * 2 + 1]; bands.set(t.bands.subarray(r * 64, r * 64 + 64), i * 64);
        }
        for (const c of cols) if (c.of === x.id && c.values) { const v = new Float32Array(m); for (let i = 0; i < m; i++) v[i] = c.values[((k - m + 1 + i) % LIVE + LIVE) % LIVE]; columns[c.id + '.' + c.out] = v; }
        got[x.id] = { k, step: x.last, steps: m, wave, bands, top: x.live.top, columns };
      }
      return got;
    },
    // A take of what a live input hears: record(true) starts it, record(false) stops it and keeps it as a file in this
    // browser; it gives the address of that file (local:…), for the "src" of an Audio In on "file".
    async record(on) {
      if (!ear) return null;
      if (on) return ear.record() ? 'recording' : null;
      const blob = await ear.done();
      if (!blob?.size) return null;
      const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
      return keepFile(new File([blob], `take-${stamp}.${/ogg/.test(blob.type) ? 'ogg' : /mp4/.test(blob.type) ? 'm4a' : 'webm'}`, { type: blob.type }));
    },
    destroy() { for (const x of inputs) { stop(x); x.version++; } },
  };
}
