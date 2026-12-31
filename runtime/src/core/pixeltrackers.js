// bbops live — Point Tracker and Blob Tracker while they run (graph/pixeltrackers.js), beside the frames.
//
// As for the Hand Tracker (trackers.js) the graph has a pass that draws the picture to look at, small, and those pixels
// come back from the video card. Then it is plain sums (pixeltrack.js), and the answer is a small table for the kernels.
//
//   live                 every new picture is looked at when the last one is done. With "sync" the picture itself is
//                        drawn at the same moment, and shown together with its points
//   run(), step(),       before every step the picture of that very step is looked at. A tracker goes from one picture to
//   between()            the next, so the answer is exact when the steps are made one after the other from the start
//   a saved track        nothing is looked at: the table is that of the step that is drawn. track() makes one of a film, by
//                        going through it once; take() records one of a camera
//
// The place of a point is kept in pixels of the small picture; everything outside this file counts in parts of the canvas.

import { pane } from './pane.js';
import { PIX_ROWS, PIX_W } from '../graph/pixeltrackers.js';
import { against, backwards, blobsIn, copyBlobs, copyPoints, createMotion, nextBlobs, nextPoints, noBlobs, noPoints, pyramid, SAME, snap } from './pixeltrack.js';
import { colsOf, packTrack, unpackTrack } from './trackfile.js';

const DT = 1 / 60;
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

// What a node knew, kept when its graph is built again: adding a point does not let go of the others.
const kept = new Map(), KEPT_FOR = 4000;
const same = (a, b) => a && b && a.x === b.x && a.y === b.y && a.at === b.at;

// list: "pixels" of the graph (compile.js). The rest as for createDepths (depths.js).
// work: the work the page shows (mount option work): what is kept of a node is that of the same node in the same work.
export function createPixelTrackers(list, { opt, backend, feed, changed, offline, playing, ready, span, work = '' }) {
  const keyOf = (id) => work + '\n' + id;
  let dead = false, version = 0, pictures = 0, byHand = 0, made = null;
  const view = () => `${pane.w}x${pane.h}`, shape = () => pane.w / pane.h;
  const num = (x, k) => opt[`${x.id}_${k}`];
  const signed = (x) => x.sig(opt, shape().toFixed(2));
  const fresh = (x) => (x.tracks === 'point' ? noPoints(x.many) : noBlobs(x.many));
  const items = list.map((l) => {
    const old = kept.get(keyOf(l.id)), x = { ...l, state: 'on', message: '', busy: false, seenAt: '', last: 0, ms: 0, perSecond: 0, size: null, step: NaN, told: -1, news: 0, cut: 0, track: null, loading: null, job: null, take: null,
      table: new Float32Array(PIX_W * PIX_ROWS * 4), out: null };
    if (old) clearTimeout(old.closing);
    x.s = fresh(x); x.move = createMotion(); x.m = SAME;
    if (old && !offline && old.tracks === l.tracks && old.choose === l.choose && old.looks === l.looks && old.side === l.side) {
      // Every slot of before that still has its place (clicked points), or simply the first ones.
      x.s = { ...old.s, slots: x.s.slots.map((none, i) => { const j = l.choose === 'by hand' ? old.places.findIndex((q) => same(q, l.places[i])) : i, t = old.s.slots[j]; return t ? { ...t, ...(l.choose === 'by hand' && t.begun ? { id: i + 1 } : null) } : none; }) };
      if (l.choose !== 'by hand' || (old.places.length === l.places.length && old.places.every((q, i) => same(q, l.places[i])))) { x.move = old.move; x.m = old.m; }
      x.step = old.step;
    }
    return x;
  });

  // ------------------------------------------------------------- the table
  // rows: [{ x, y, id, seen, w, h, area, on, vx, vy, age } or null] in parts of the canvas, m: how they moved together, around
  // the middle of the canvas and in heights of it.
  function show(x, rows, m) {
    const d = x.table, W = PIX_W * 4; let count = 0;
    d.fill(0);
    for (let i = 0; i < PIX_W; i++) { d[i * 4] = 0.5; d[i * 4 + 1] = 0.5; }
    rows.forEach((r, i) => {
      if (!r || i >= PIX_W) return;
      d[i * 4] = r.x; d[i * 4 + 1] = r.y; d[i * 4 + 2] = r.seen; d[i * 4 + 3] = r.on ? 1 : 0;
      d[W + i * 4] = r.id; d[W + i * 4 + 1] = r.w || 0; d[W + i * 4 + 2] = r.h || 0; d[W + i * 4 + 3] = r.area || 0;
      d[2 * W + i * 4] = r.vx || 0; d[2 * W + i * 4 + 1] = r.vy || 0; d[2 * W + i * 4 + 2] = r.age || 0;
      if (r.seen > 0) count++;
    });
    const q = x.still ? backwards(m) : m;
    d.set([q.x / shape() * 100, q.y * 100, Math.atan2(q.b, q.a) * 180 / Math.PI, Math.hypot(q.a, q.b), count], 3 * W);
    x.rows = rows; x.news++;
  }
  // The state in parts of the canvas.
  const rowsOf = (x, s, dt) => s.slots.map((t) => (t.begun ? { x: (t.x + 0.5) / s.w, y: (t.y + 0.5) / s.h, id: t.id, seen: t.seen, on: t.on, vx: t.vx / s.w / dt, vy: t.vy / s.h / dt, age: t.age, ...(x.tracks === 'blob' ? { w: t.w / s.w, h: t.h / s.h, area: t.area / s.w / s.h } : null) } : null));
  const centred = (rows) => rows.flatMap((r) => (r ? [{ on: r.on, id: r.id, x: (r.x - 0.5) * shape(), y: r.y - 0.5 }] : []));
  // Calm at rest and quick when it goes, live. The state itself stays as it was seen.
  function calm(x, rows, dt) {
    const smooth = x.tracks === 'point' ? num(x, 'smooth') : 0;
    if (!(smooth > 0)) { x.out = null; return rows; }
    const was = x.out || [];
    x.out = rows.map((r, i) => {
      const a = was[i]; if (!r || !a || a.id !== r.id) return r && { ...r };
      const part = 1 - Math.exp(-dt * (1 + Math.hypot((r.x - a.x) * shape(), r.y - a.y) * 100) / (smooth * 0.25));
      return { ...r, x: a.x + (r.x - a.x) * part, y: a.y + (r.y - a.y) * part };
    });
    return x.out;
  }

  // ------------------------------------------------------------- one picture
  // What is in the feed now: { w, h, value (0 to 1), mask, seeds }.
  async function read(x) {
    const k = x.side / Math.max(pane.w, pane.h), w = Math.max(8, Math.round(pane.w * k)), h = Math.max(8, Math.round(pane.h * k)), wired = x.choose === 'wired in' ? 1 : 0;
    const { data } = await backend.readLater(x.feed, Math.min(h + wired, x.side + 1));
    if (dead || backend.lost) return null;
    const value = new Float32Array(w * h), mask = x.masked ? new Float32Array(w * h) : null, up = x.tracks === 'point' ? 255 : 1;
    for (let y = 0, o = 0; y < h; y++) for (let i = 0, j = (y + wired) * x.side * 4; i < w; i++, o++, j += 4) { value[o] = data[j] * up; if (mask) mask[o] = data[j + 1]; }
    const seeds = wired ? Array.from({ length: x.many }, (_, i) => (data[i * 4 + 2] > 0 ? [data[i * 4] * w - 0.5, data[i * 4 + 1] * h - 0.5] : null)) : null;
    x.size = [w, h];
    return { w, h, value, mask, seeds };
  }
  // The state s one picture further. at: its step. anew: the places clicked in exactly this step begin again.
  function advance(x, s, pic, { dt, at, anew = false, started = (q) => x.live || q.at <= at + 0.5 }) {
    const { w, h } = pic, tall = h / 100;
    if (x.tracks === 'point') {
      const A = pyramid(pic.value, w, h), again = new Set();
      let seeds = pic.seeds;
      if (x.choose === 'by hand') seeds = x.places.map((q, i) => {
        if (!started(q)) { if (s.slots[i]?.begun) s.slots[i] = noPoints(1).slots[0]; return null; }
        const p = [q.x / 100 * w - 0.5, q.y / 100 * h - 0.5];
        if (anew && !x.live && Math.abs(q.at - at) < 0.5) again.add(i);
        return x.snap && (again.has(i) || !s.slots[i].begun) ? snap(A, ...p, Math.round(4 * Math.max(1, w / 320))) : p;
      });
      return nextPoints(s, A, { dt, how: x.choose, seeds, again, hold: num(x, 'hold'), fade: num(x, 'fade'), match: num(x, 'match'), apart: Math.max(2, num(x, 'apart') * tall), mask: pic.mask });
    }
    let v = x.looks === 'what moves' ? against(s, pic.value, dt, num(x, 'learn')) : pic.value;
    if (pic.mask) { if (v === pic.value) v = Float32Array.from(v); for (let i = 0; i < v.length; i++) if (pic.mask[i] < 0.5) v[i] = -1; }
    const area = (k) => (num(x, k) * tall) ** 2;
    const found = blobsIn(v, w, h, { threshold: num(x, 'threshold'), least: Math.max(1, area('smallest')), most: num(x, 'largest') >= 200 ? Infinity : area('largest'), join: num(x, 'join') * tall });
    return nextBlobs(s, found, w, h, { dt, hold: num(x, 'hold'), fade: num(x, 'fade'), far: num(x, 'reach') * tall, smooth: num(x, 'smooth') });
  }
  // The clock of the studio runs on past the end of the timeline, and a track ends there. A film is then followed from where
  // the track left it, provisional again. past(): whether this step is there; carryOn(): the state it begins with.
  const past = (x, step) => !x.live && step > x.track.from + x.track.steps - 0.5;
  function carryOn(x, pic) {
    const t = x.track, last = t.steps - 1, rows = Array.from({ length: x.many }, (_, i) => (i < t.n ? rowAt(t, last, i) : null)), on = rows.map((r, i) => { const q = r && last ? rowAt(t, last - 1, i) : null; return q?.id === r?.id && r ? { ...r, x: 2 * r.x - q.x, y: 2 * r.y - q.y } : r; }), { w, h } = pic, s = fresh(x);
    x.move = createMotion(); x.base = (([a, b, X, Y]) => ({ a, b, x: X, y: Y }))(x.moves.subarray(last * 4, last * 4 + 4)); x.out = null;
    if (x.tracks === 'blob') { s.w = w; s.h = h; on.forEach((r, i) => { if (r) Object.assign(s.slots[i], { id: r.id, x: r.x * w - 0.5, y: r.y * h - 0.5, w: r.w * w, h: r.h * h, area: r.area * w * h, on: r.on, begun: true, seen: r.seen }); }); }
    else { nextPoints(s, pyramid(pic.value, w, h), { dt: DT, how: 'by hand', seeds: on.map((r) => r && [r.x * w - 0.5, r.y * h - 0.5]), again: new Set(rows.keys()), hold: 1, fade: 1, match: 0.6, apart: 2, mask: null }); rows.forEach((r, i) => { if (r && s.slots[i].begun) s.slots[i].id = r.id; }); }
    s.next = Math.max(0, ...rows.map((r) => r?.id || 0)) + 1;
    x.move(centred(rows));
    return s;
  }
  const onto = (m, n) => (n ? { a: m.a * n.a - m.b * n.b, b: m.a * n.b + m.b * n.a, x: m.a * n.x - m.b * n.y + m.x, y: m.b * n.x + m.a * n.y + m.y } : m);
  const pictureToo = (x, step) => { if (x.seen) feed('full_' + x.id, step); }, shown = (x, step) => { if (x.seen) feed(x.seen, step); };
  const reset = (x) => { x.cut++; x.s = fresh(x); x.move = createMotion(); x.m = SAME; x.out = null; x.step = NaN; x.seenAt = ''; x.base = null; x.trackAt = NaN; }; // (trackAt: the table of a saved track is made again)

  // ------------------------------------------------------------- a saved track
  const load = (x, text) => (x.loading = (async () => {
    x.message = ''; x.saved = text;
    const turn = x.loadTurn = (x.loadTurn || 0) + 1; // (a track given after this one wins, also when this one is read later)
    try {
      const track = text ? await unpackTrack(text) : null;
      if (turn !== x.loadTurn) return;
      x.track = track;
      if (x.track && x.track.kind !== x.tracks) throw new Error('it was made by another kind of tracker');
      if (x.track) { x.bytes = text.length; x.ages = agesOf(x.track); x.moves = movesOf(x); if (!x.live && x.track.sig !== signed(x)) x.message = 'the picture or the points changed since this track was made: press Track again'; }
    } catch (e) { if (turn !== x.loadTurn) return; x.track = null; x.message = `the saved track cannot be read: ${e.message}`; }
    x.told = -1; x.trackAt = NaN;
  })().finally(() => { x.loading = null; if (!dead) changed(); }));
  // How long every point is there already, and how all of them moved, at every step.
  function agesOf({ n, steps, cols }) { const out = new Float32Array(n * steps); for (let s = 0; s < steps; s++) for (let i = 0, k = s * n; i < n; i++, k++) out[k] = cols.id[k] > 0 && s && cols.id[k - n] === cols.id[k] ? out[k - n] + DT : 0; return out; }
  const rowAt = (t, s, i) => { const k = s * t.n + i, id = t.cols.id[k]; return id > 0 ? { x: t.cols.x[k], y: t.cols.y[k], id, seen: t.cols.seen[k], on: t.cols.seen[k] > 0.99, w: t.cols.w?.[k], h: t.cols.h?.[k], area: t.cols.area?.[k] } : null; };
  function movesOf(x) { const t = x.track, go = createMotion(), out = new Float64Array(t.steps * 4); for (let s = 0; s < t.steps; s++) { const m = go(centred(Array.from({ length: t.n }, (_, i) => rowAt(t, s, i)))); out.set([m.a, m.b, m.x, m.y], s * 4); } return out; }
  // The table at a step, which may lie between two. With "smooth" a place is the mean of what is around it in time: calm, and not late.
  function fromTrack(x, step) {
    const t = x.track, at = step - t.from, smooth = x.tracks === 'point' ? num(x, 'smooth') : 0, key = `${step} ${smooth} ${x.still} ${view()}`;
    if (x.trackAt === key) return;
    x.trackAt = key;
    if (at < -0.5 || t.steps < 1) return show(x, [], SAME);
    const last = t.steps - 1, a = clamp(Math.floor(at + 1e-6), 0, last), b = Math.min(a + 1, last), f = clamp(at - a, 0, 1), reach = Math.round(smooth * 20);
    const place = (s, i) => {
      const r = rowAt(t, s, i); if (!r || !reach) return r;
      let sum = 0, px = 0, py = 0;
      for (let o = -reach; o <= reach; o++) { const q = s + o < 0 || s + o > last ? null : rowAt(t, s + o, i); if (!q || q.id !== r.id) continue; const g = Math.exp(-3 * (o / reach) ** 2); sum += g; px += q.x * g; py += q.y * g; }
      return { ...r, x: px / sum, y: py / sum };
    };
    const over = at > last + 1; // (past the end of the track there is nothing)
    show(x, over ? [] : Array.from({ length: Math.min(t.n, x.many) }, (_, i) => {
      const p = place(a, i), q = f > 1e-4 ? place(b, i) : p, k = a * t.n + i; if (!p) return null;
      const go = q && q.id === p.id, mix = (n) => (go && p[n] !== undefined ? p[n] + (q[n] - p[n]) * f : p[n]), nx = a < last ? rowAt(t, a + 1, i) : null, v = nx && nx.id === p.id;
      return { ...p, x: mix('x'), y: mix('y'), w: mix('w'), h: mix('h'), area: mix('area'), seen: mix('seen'), vx: v ? (nx.x - t.cols.x[k]) / DT : 0, vy: v ? (nx.y - t.cols.y[k]) / DT : 0, age: x.ages[k] };
    }), (() => { const m = (s) => x.moves.subarray(s * 4, s * 4 + 4), [p, q] = [m(a), m(b)], g = (n) => p[n] + (q[n] - p[n]) * f; return { a: g(0), b: g(1), x: g(2), y: g(3) }; })());
  }
  // Rows of parts of the canvas, one list for every step, as the text of a track.
  const pack = (x, from, list) => {
    const n = x.many, steps = list.length, cols = Object.fromEntries(colsOf(x.tracks).map((k) => [k, new Float32Array(n * steps)]));
    list.forEach((rows, s) => rows.forEach((r, i) => { if (r && i < n) for (const k in cols) cols[k][s * n + i] = r[k] || 0; }));
    return packTrack({ kind: x.tracks, from, n, steps, sig: signed(x), cols });
  };

  for (const x of items) { show(x, x.s.w ? rowsOf(x, x.s, DT) : [], x.m); if (x.saved) load(x, x.saved); if (!x.wired) x.state = 'idle'; }
  const by = (id) => items.find((x) => x.id === id);

  return {
    touch() { version++; },
    film() { pictures++; },
    again() { for (const x of items) if (!x.live) { reset(x); show(x, [], SAME); } }, // back at the start (a camera goes on)
    // Right before a frame of this step: what is new goes to the video card.
    update(step = 0) {
      for (const x of items) {
        x.drawn = step;
        if (x.track && !x.job && !past(x, step)) { if (x.base) reset(x); fromTrack(x, step); }
        if (x.told !== x.news) { x.told = x.news; backend.writeRows(x.grid, PIX_ROWS, x.table); }
      }
    },
    live(step, inView = null) {
      if (byHand || dead) return;
      for (const x of items) {
        if (!x.wired || (x.track && !past(x, step)) || x.loading || x.busy || x.job || (inView && !inView.has('m:' + x.id))) continue;
        const key = `${version} ${x.moves || x.live ? step + ' ' + pictures : ''} ${view()}`;
        if (key === x.seenAt) continue;
        const now = performance.now(), since = now - x.last, cut = x.cut, runs = playing();
        x.seenAt = key; x.last = now; x.busy = true;
        if (since < 1000) x.perSecond += (1000 / since - x.perSecond) * 0.1;
        // (a step made by hand goes before this one: then what was seen here does not count)
        if (made && made === key) { x.busy = false; continue; }
        feed(x.feed, step); pictureToo(x, step);
        read(x).then((pic) => {
          if (!pic || byHand || cut !== x.cut || x.job) return;
          if (!x.live && step < x.step - 0.5) reset(x);
          if (x.track && !x.base) x.s = carryOn(x, pic);
          const dt = Number.isNaN(x.step) ? DT : clamp((step - x.step) * DT, x.live ? DT : 0, 1), t0 = performance.now();
          x.s = advance(x, x.s, pic, { dt, at: step, anew: !runs });
          const rows = rowsOf(x, x.s, Math.max(dt, DT));
          x.m = onto(x.move(centred(rows)), x.base); x.trackAt = NaN; x.ms += (performance.now() - t0 - x.ms) * (x.ms ? 0.1 : 1);
          x.step = step; x.seenAt = x.cut === cut ? x.seenAt : key;
          if (x.take) { const { list: l, from } = x.take, n = Math.round(step) - from; if (n >= 0) { while (l.length < n) l.push(l[l.length - 1] || rows); l[n] = rows; } }
          show(x, calm(x, rows, Math.max(dt, DT)), x.m); shown(x, step);
        }).catch((e) => { if (!dead) { x.state = 'failed'; x.message = String(e.message || e); console.warn('bbops live: ' + x.message); } }).finally(() => { x.busy = false; if (!dead) changed(); });
      }
    },
    async exact(step, whole = true) {
      byHand++;
      try {
        for (const x of items) {
          if (x.loading) await x.loading;
          if (!x.wired || (x.track && !past(x, step)) || dead || !feed(x.feed, step)) continue;
          pictureToo(x, step);
          const pic = await read(x); if (!pic) continue;
          if (whole && step < x.step - 0.5 && !x.live) reset(x);
          if (x.track && !x.base) x.s = carryOn(x, pic);
          const dt = Number.isNaN(x.step) ? DT : clamp((step - x.step) * DT, 0, 1), s = advance(x, whole ? x.s : (x.tracks === 'point' ? copyPoints : copyBlobs)(x.s), pic, { dt, at: step }), rows = rowsOf(x, s, Math.max(dt, DT));
          if (whole) { x.s = s; x.m = onto(x.move(centred(rows)), x.base); x.trackAt = NaN; x.step = step; x.seenAt = made = `${version} ${step} ${pictures} ${view()}`; show(x, calm(x, rows, Math.max(dt, DT)), x.m); }
          else { const out = x.out; show(x, calm(x, rows, dt), onto(x.move(centred(rows), true), x.base)); x.out = out; }
          shown(x, step);
        }
      } finally { byHand--; }
    },
    // Goes through the film once, from the first step to the last, and gives the track as text (null when it was stopped).
    // A point that was clicked later on is followed from there to the end, and back to the start as well.
    async track(id, { progress = () => {}, signal } = {}) {
      const x = by(id); if (!x) throw new Error('there is no such tracker');
      if (x.live) throw new Error('a camera cannot be gone through: record a take');
      if (!x.steady) throw new Error('what comes in here remembers what was before (a Trail, a simulation), so it cannot be gone through: it is tracked while it plays, and in a render');
      const last = Math.max(1, Math.round(span() / DT)) - 1, late = x.choose === 'by hand' ? Math.max(0, ...x.places.map((q) => q.at)) : 0, all = last + 1 + Math.min(late, last);
      byHand++; x.job = { done: 0, all }; x.message = '';
      try {
        let s = fresh(x), done = 0; const rec = [];
        const see = async (step) => {
          await ready(step); if (dead || signal?.aborted) return null;
          feed(x.feed, step); const pic = await read(x); if (!pic) return null;
          x.job = { done: ++done, all }; progress(done, all); return pic;
        };
        for (let step = 0; step <= last; step++) { const pic = await see(step); if (!pic) return null; s = advance(x, s, pic, { dt: DT, at: step }); rec.push(rowsOf(x, s, DT)); }
        if (late > 0) {
          s = fresh(x);
          for (let step = Math.min(late, last); step >= 0; step--) {
            const pic = await see(step); if (!pic) return null;
            s = advance(x, s, pic, { dt: DT, at: step, started: (q) => q.at >= step - 0.5 });
            rowsOf(x, s, DT).forEach((r, i) => { if (r && step < x.places[i].at) rec[step][i] = r; });
          }
        }
        return await pack(x, 0, rec);
      } finally { byHand--; x.job = null; reset(x); if (!dead) changed(); }
    },
    // Records what a tracker sees while it plays: true begins, false gives the track as text (null when there was nothing).
    async take(id, on) {
      const x = by(id); if (!x) throw new Error('there is no such tracker');
      if (on) { x.take = { from: Math.round(Number.isNaN(x.step) ? 0 : x.step) + 1, list: [] }; changed(); return null; }
      const t = x.take; x.take = null; changed();
      return t?.list.length ? pack(x, t.from, t.list) : null;
    },
    // A track that comes in while it runs, or '' to follow the picture again.
    has: (key) => items.some((x) => key === x.id + '_track'),
    give(key, text) { const x = items.find((q) => key === q.id + '_track'); if (x.saved === text) return; reset(x); load(x, text); },
    // What plain code can know of the points (a Text with them in "data"): places in pixels of the canvas.
    rows(id) {
      const x = by(id); if (!x?.rows) return null;
      return { v: `p${x.news} ${view()}`, list: Array.from({ length: x.many }, (_, i) => { const r = x.rows[i]; return r && r.seen > 0 ? { x: r.x * pane.w, y: r.y * pane.h, z: 0, id: r.id, seen: r.seen, age: r.age || 0, speed: Math.hypot((r.vx || 0) * pane.w, (r.vy || 0) * pane.h), ...(r.w !== undefined ? { width: r.w * pane.w, height: r.h * pane.h, area: r.area * 100 } : null) } : null; }) };
    },
    loaded: () => Promise.all(items.map((x) => x.loading)),
    saved: async () => {},
    get problems() { return items.filter((x) => x.message).map((x) => [x.id, x.message]); },
    status: () => items.map((x) => ({ node: x.id, pixels: x.tracks, state: x.state, size: x.size, ms: x.ms, perSecond: x.perSecond, live: !!x.live, steady: !!x.steady, job: x.job, take: x.take ? x.take.list.length * DT : null,
      step: Math.round(x.drawn || 0), places: x.choose === 'by hand' ? x.places.map((q, i) => { const r = x.rows?.[i]; return r ? [r.x, r.y, r.seen] : null; }) : null,
      many: x.many, found: (x.rows || []).filter((r) => r && r.seen > 0).length, held: (x.rows || []).filter((r) => r && r.on).length, track: x.track ? { from: x.track.from, steps: x.track.steps, bytes: x.bytes, stale: !x.live && x.track.sig !== signed(x) } : null })),
    destroy() {
      if (dead) return;
      dead = true;
      for (const x of items) { const k = { tracks: x.tracks, choose: x.choose, looks: x.looks, side: x.side, places: x.places, s: x.s, move: x.move, m: x.m, step: x.step }; kept.set(keyOf(x.id), k); k.closing = setTimeout(() => { if (kept.get(keyOf(x.id)) === k) kept.delete(keyOf(x.id)); }, KEPT_FOR); }
    },
  };
}
