// bbops live — Hand Tracker and Face Tracker while they run: a model that looks at a picture of the graph, beside the frames.
//
// For every tracker the graph has a pass that draws the picture it looks at (feed_<node>). Those pixels come back from
// the video card, go to a worker (trackworker.js), and what is found there becomes a small table (track_<node>, laid out
// in graph/trackers.js) that the kernels read. When it looks goes as with a Live Depth (depths.js):
//
//   live                 whenever the model is free it takes the newest picture, and the newest answer counts until the next
//   run(), step(),       before every step the picture of that very step is looked at, by itself and not as the next one
//   between()            of a film, and the step waits for it. So an answer does not depend on what was seen before
//
// On a phone (phone: the Web level on a touch screen), live only: it looks at most PHONE_RATE times a second, a Hand
// Tracker looks for one hand (with room for two it looks for the second in every picture in which it does not see one,
// and that is most of what it costs), and in between the points glide on the way they went (glide()). What a step made
// by hand finds is the same as anywhere (plan/phone-trackers-24-dec-2026.md).

import { pane } from './pane.js';
import { BODY_NUMBERS, EXPRESSIONS, FACE_NUMBERS, HAND_NUMBERS, JOINTS, PATHS, ROWS, TRACK_GRID, TRACK_MASK, TRACK_ROWS, TRACK_W } from '../graph/trackers.js';
import { MODELS, TRACKER, inMB, modelBytes, modelState, onModels } from './models.js';

const DT = 1 / 60, NEVER = -1e6;
const PHONE_RATE = 15, GLIDE = 0.1; // (seconds at most that a point glides on, past the last answer)
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

// ------------------------------------------------------------- the engine
// One worker per kind of model, for the whole page. It lives on when a graph is built again.
const engines = new Map(), KEEP = 60000;
function engineOf(kind, own) {
  let en = engines.get(kind);
  if (en) return en;
  const urls = [], address = (part, type) => { const u = URL.createObjectURL(part instanceof Blob ? part : new Blob([part], { type })); urls.push(u); return u; };
  const waits = new Map(); let n = 0;
  en = { users: new Set(), worker: null };
  const close = (why) => { if (engines.get(kind) === en) engines.delete(kind); en.worker?.terminate(); urls.forEach((u) => URL.revokeObjectURL(u)); for (const { fail } of waits.values()) fail(new Error(why)); waits.clear(); };
  const ask = (what, give = []) => new Promise((done, fail) => { const id = ++n; waits.set(id, { done, fail }); en.worker.postMessage({ id, ...what }, give); });
  en.look = (look) => ask({ look }, [look.data.buffer]);
  en.ready = (async () => {
    const { api, glue, wasm } = TRACKER.files;
    const [a, g, w, model] = await Promise.all([api, glue, wasm, MODELS[kind].files.full].map((f) => modelBytes(f, own)));
    if (!a || !g || !w || !model) throw new Error('missing');
    // (through a small script of our own, so it also starts when the runtime comes from another site than the page)
    en.worker = new Worker(address(`importScripts(${JSON.stringify(new URL('./trackworker.js', import.meta.url).href)});`, 'text/javascript'));
    en.worker.onmessage = ({ data }) => { const q = waits.get(data.id); waits.delete(data.id); if (data.wrong !== undefined) q?.fail(new Error(data.wrong)); else q?.done(data.ok); };
    en.worker.onerror = (e) => close(e.message || 'its worker stopped');
    await ask({ start: { kind, api: address(a, 'text/javascript'), glue: address(g, 'text/javascript'), wasm: address(w, 'application/wasm'), model } }, [model]);
  })();
  en.ready.catch((e) => close(e.message));
  en.use = (who) => { clearTimeout(en.closing); en.users.add(who); };
  en.leave = (who) => { en.users.delete(who); if (!en.users.size) { clearTimeout(en.closing); en.closing = setTimeout(() => close('closed'), KEEP); } };
  engines.set(kind, en);
  return en;
}

// ------------------------------------------------------------- what was found
// Which hand or face is which: by its side, or by its place. It goes by this one picture only. The model names the hand
// as it looks: in a mirrored picture, such as that of a Camera In, the left hand looks like a right one.
export function inOrder(found, { many, order, swap, tracks }) {
  const mid = (f) => { let s = 0; for (let i = 0; i < f.places.length; i += 3) s += f.places[i]; return s * 3 / f.places.length; };
  const list = [...found].sort((a, b) => mid(a) - mid(b));
  if (tracks !== 'hand' || order !== 'by side') return Array.from({ length: many }, (_, i) => list[i] || null);
  const out = Array(many).fill(null), rest = [];
  for (const f of list) { const k = { Left: 1, Right: 0 }[f.side] ?? -1, at = k >= 0 && swap ? 1 - k : k; if (at >= 0 && at < many && !out[at]) out[at] = f; else rest.push(f); }
  for (const f of rest) { const at = out.indexOf(null); if (at >= 0) out[at] = f; }
  return out;
}
const nobody = () => ({ places: null, parts: null, matrix: null, seen: false, gone: 0, down: 0, click: NEVER, release: NEVER });
export const nothing = (many) => Array.from({ length: many }, nobody);

// What is known of every hand or face after this picture. was: before it. dt: seconds in between, time: of the simulation.
// shape: how wide the picture is for its height.
export function follow(was, list, { dt, time, smooth, hold, pinch, shape, tracks }) {
  return was.map((old, i) => {
    const f = list[i], s = { ...old };
    if (!f) {
      s.gone += dt;
      if (s.seen && s.gone > hold + 1e-6) { s.seen = false; if (s.down) { s.down = 0; s.release = time; } }
      return s;
    }
    s.places = Float32Array.from(f.places); s.gone = 0;
    // Calm at rest, quick when it goes: the further it is from where it was, the more the new place counts.
    if (old.seen && smooth > 0) for (let k = 0; k < s.places.length; k += 3) {
      const a = old.places, b = f.places, off = Math.hypot((b[k] - a[k]) * shape, b[k + 1] - a[k + 1]);
      const part = 1 - Math.exp(-dt * (1 + off * 100) / (smooth * 0.25));
      for (let j = k; j < k + 3; j++) s.places[j] = a[j] + (b[j] - a[j]) * part;
    }
    const part = old.seen && smooth > 0 ? 1 - Math.exp(-dt / (smooth * 0.1)) : 1, glide = (a, b) => (a === undefined ? b : a + (b - a) * part);
    if (tracks === 'face') {
      s.parts = Object.fromEntries(EXPRESSIONS.map((k) => [k, glide(old.parts?.[k], f.parts[k] || 0)]));
      s.matrix = f.matrix.length === 16 ? f.matrix.map((v, k) => glide(old.matrix?.[k], v)) : old.matrix;
    } else if (tracks === 'hand') {
      const near = handOf(s.places, shape).near, down = near < (old.down && old.seen ? pinch * 1.4 : pinch) ? 1 : 0;
      if (down && !(old.down && old.seen)) s.click = time;
      if (!down && old.down) s.release = time;
      s.down = down;
    }
    s.seen = true;
    return s;
  });
}

// Distances in a hand, as BB Body Track measures them: for the length of the palm, so it does not matter how far away it is.
function handOf(p, shape) {
  const far = (a, b) => Math.hypot((p[a * 3] - p[b * 3]) * shape, p[a * 3 + 1] - p[b * 3 + 1]), size = Math.max(1e-6, far(0, 9));
  const out = [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([tip, knuckle]) => far(tip, 0) > 1.1 * far(knuckle, 0)).length;
  return { size, near: far(4, 8) / size, fingers: out + (far(4, 17) > 1.15 * far(3, 17) ? 1 : 0) };
}
// How a head is held, in degrees, out of its matrix (column by column).
function headOf(m) {
  if (!m) return { turn: 0, tilt: 0, roll: 0 };
  const at = (row, col) => m[col * 4 + row], deg = 180 / Math.PI;
  return { turn: Math.asin(clamp(at(0, 2), -1, 1)) * deg, tilt: Math.atan2(at(1, 2), at(2, 2)) * deg, roll: Math.atan2(at(0, 1), at(0, 0)) * deg };
}

// How far a finger is stretched out, 0 (bent into the palm) to 1, as BB Body Track tells a finger that is out: its tip
// further from the wrist than its middle joint (the thumb: further from the little finger's knuckle than its own joint).
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function stretchedOf(p, shape, tip) {
  const far = (a, b) => Math.hypot((p[a * 3] - p[b * 3]) * shape, p[a * 3 + 1] - p[b * 3 + 1]);
  return tip === 4 ? smooth(1.05, 1.2, far(4, 17) / Math.max(far(3, 17), 1e-6)) : smooth(1.04, 1.18, far(tip, 0) / Math.max(far(tip - 2, 0), 1e-6));
}

// The table for the kernels (graph/trackers.js says how it is laid out).
export function fillTable(data, state, { tracks, gives, expression, shape }) {
  data.fill(0);
  const rows = ROWS[tracks][gives], row = TRACK_W * 4, paths = PATHS[tracks], list = { hand: HAND_NUMBERS, face: FACE_NUMBERS, body: BODY_NUMBERS }[tracks];
  state.forEach((s, i) => {
    rows.forEach(({ joint, path, along }, k) => {
      const n = i * rows.length + k, o = ((n % TRACK_W) + Math.floor(n / TRACK_W) * 2 * TRACK_W) * 4, p = s.places;
      if (p) data.set([p[joint * 3], p[joint * 3 + 1], -p[joint * 3 + 2], s.seen ? 1 : 0], o);
      // A fingertip has no place along a line: its second number is how far its finger is stretched out.
      const second = gives === 'fingertips' ? (p && s.seen ? stretchedOf(p, shape, joint) : 0) : along;
      data.set([path + i * paths, second, joint, i], o + row);
    });
    const p = s.places, put = (name, v) => { const [k, j] = list[name]; data[(TRACK_ROWS * TRACK_W + i * 8 + k) * 4 + j] = v; };
    put('seen', s.seen ? 1 : 0);
    if (tracks === 'hand') { put('click', s.click); put('release', s.release); }
    if (!p) { put('x', 0.5); put('y', 0.5); if (tracks === 'hand') { put('tipx', 0.5); put('tipy', 0.5); } if (tracks === 'body') for (const k of ['head', 'left', 'right']) { put(k + 'x', 0.5); put(k + 'y', 0.5); } return; }
    if (tracks === 'body') {
      // The middle between shoulders and hips; left and right as the picture shows them (the model names them as the person has them).
      const at = (j) => [p[j * 3], p[j * 3 + 1]], mid = (a, b) => [(at(a)[0] + at(b)[0]) / 2, (at(a)[1] + at(b)[1]) / 2], top = mid(11, 12), hips = mid(23, 24);
      const wrists = [at(15), at(16)].sort((a, b) => a[0] - b[0]), size = Math.hypot((top[0] - hips[0]) * shape, top[1] - hips[1]);
      put('x', (top[0] + hips[0]) / 2); put('y', (top[1] + hips[1]) / 2); put('size', size);
      put('headx', p[0]); put('heady', p[1]); put('leftx', wrists[0][0]); put('lefty', wrists[0][1]); put('rightx', wrists[1][0]); put('righty', wrists[1][1]);
      // Both hands above the nose is 1, at the shoulders 0.
      const up = (w) => clamp((top[1] - w[1]) / Math.max(top[1] - p[1], 1e-6), 0, 1);
      put('arms', s.seen ? Math.min(up(wrists[0]), up(wrists[1])) : 0);
      put('lean', Math.atan2((top[0] - hips[0]) * shape, hips[1] - top[1]) * 180 / Math.PI);
      return;
    }
    if (tracks === 'hand') {
      const h = handOf(p, shape);
      put('x', (p[12] + p[24]) / 2); put('y', (p[13] + p[25]) / 2); put('tipx', p[24]); put('tipy', p[25]);
      put('down', s.down); put('open', clamp((h.near - 0.15) / 1.1, 0, 1)); put('size', h.size); put('fingers', s.seen ? h.fingers : 0);
    } else {
      const b = s.parts, two = (k) => clamp((b[k + 'Left'] + b[k + 'Right']) / 2, 0, 1), head = headOf(s.matrix);
      put('x', p[3]); put('y', p[4]); put('size', Math.hypot((p[30] - p[456]) * shape, p[31] - p[457]));
      for (const k of ['turn', 'tilt', 'roll']) put(k, head[k]);
      put('mouth', b.jawOpen); put('smile', two('mouthSmile')); put('blink', two('eyeBlink')); put('brows', b.browInnerUp); put('expression', b[expression] || 0);
    }
  });
  return data;
}

// The last answer of every node, kept when its graph is built again so the points do not blink.
const kept = new Map(), KEPT_FOR = 4000;

// ------------------------------------------------------------- for one graph
// list: "trackers" of the graph (compile.js). The rest as for createDepths (depths.js).
export function createTrackers(list, { opt, backend, feed, changed, offline, own, playing, phone = false, overlap = true }) {
  const me = {}; // who uses an engine and what is kept of a node
  let dead = false, version = 0, pictures = 0, byHand = 0, made = null, waits = 0, at = 0;
  const items = list.map((l) => {
    const old = kept.get(l.id), same = old && old.tracks === l.tracks && old.state.length === l.many;
    if (old) clearTimeout(old.closing);
    return { ...l, state: 'loading', message: '', missing: 0, busy: false, sig: '', last: 0, runs: 0, ms: 0, perSecond: 0, size: null, fresh: true, en: null,
      now: same && !offline ? old.state : nothing(l.many), before: null, step: NaN, told: -1, news: 0, table: new Float32Array(TRACK_GRID[0] * TRACK_GRID[1] * 4),
      matte: l.mask ? new Float32Array(TRACK_MASK * TRACK_MASK * 4) : null, matteTold: -1, matteNews: 0, speed: null, answered: 0, gap: 0, reading: false, queued: 0, readMs: 0 };
  });
  const stop = onModels(() => items.forEach((x) => { if (x.state !== 'on') load(x); else check(x); }));
  const view = () => `${pane.w}x${pane.h}`, shape = () => pane.w / pane.h;
  const what = (x) => ({ hand: 'hands', face: 'faces', body: 'people' }[x.tracks]);
  const show = (x, state) => { fillTable(x.table, state, { ...x, shape: shape() }); x.news++; };
  items.forEach((x) => show(x, x.now));

  const fail = (x, e) => {
    if (dead) return;
    x.state = 'failed'; x.message = `the model does not run on this computer: ${String(e.message || e).slice(0, 200)}`;
    console.warn('bbops live: ' + x.message); changed();
  };
  async function load(x) {
    if (!x.wired) { x.state = 'idle'; return; }
    if (x.loading) return x.loading;
    return x.loading = (async () => {
      try {
        const got = await modelState(x.tracks, 'full').catch(() => ({ ready: false, bytes: 0 }));
        x.missing = got.bytes;
        if (!got.ready && !own) { x.state = 'missing'; x.message = `the model that finds ${what(x)} is not on this computer yet (${inMB(got.bytes)}): press Download in the panel of this node`; return; }
        x.state = 'preparing'; x.message = '';
        if (dead) return;
        x.en = engineOf(x.tracks, own); x.en.use(me);
        await x.en.ready;
        x.state = 'on'; x.sig = '';
      } catch (e) { if (e.message === 'missing') { x.state = 'missing'; x.message = `the model that finds ${what(x)} is not on this computer`; } else fail(x, e); }
      finally { x.loading = null; if (!dead) changed(); }
    })();
  }
  const check = async (x) => { x.missing = (await modelState(x.tracks, 'full').catch(() => ({ bytes: 0 }))).bytes; };

  // The picture that is in the feed, looked at: what is found in it, in order.
  // read(): when the picture is back from the video card, before the model looks at it.
  async function look(x, live, read = null) {
    const k = x.side / Math.max(pane.w, pane.h), w = Math.max(1, Math.round(pane.w * k)), h = Math.max(1, Math.round(pane.h * k));
    // (only the part the picture fills: a phone held upright fills less than half of the square)
    const t0 = performance.now(), { data } = await backend.readLater(x.feed, h, w);
    x.readMs = performance.now() - t0; read?.();
    if (dead || backend.lost) return null;
    const { found, ms, mask } = await x.en.look({ data, side: w, w, h, many: live && phone && x.tracks === 'hand' ? 1 : x.many, live });
    if (dead || backend.lost) return null;
    if (x.matte && mask) { for (let i = 0; i < mask.length; i++) x.matte[i * 4] = mask[i]; x.matteNews++; }
    x.size = [w, h]; if (x.runs++) x.ms = ms; // (the first one also makes the model)
    return inOrder(found.filter((f) => f.places.length === JOINTS[x.tracks] * 3), x);
  }
  const ways = (x, dt, time) => ({ dt, time, smooth: opt[x.id + '_smooth'], hold: opt[x.id + '_hold'], pinch: opt[x.id + '_pinch'], shape: shape(), tracks: x.tracks });

  // How fast every point went from the answer before to this one, per millisecond, for glide().
  function speedOf(x, was, now) {
    const dt = now - x.answered;
    x.speed = dt > 0 && dt < 500 ? x.now.map((s, i) => (s.seen && was[i]?.seen && s.places && was[i].places ? s.places.map((v, k) => (v - was[i].places[k]) / dt) : null)) : null;
    x.gap = dt; x.answered = now;
  }
  // On a phone, right before a picture: the points where they would be by now, at the speed they had, for as long as one
  // answer takes to the next and no more than GLIDE.
  function glide(x, now) {
    if (!x.speed || byHand || !playing()) return;
    const ahead = Math.min(now - x.answered, x.gap, GLIDE * 1000);
    if (!(ahead > 0)) return;
    show(x, x.now.map((s, i) => (x.speed[i] ? { ...s, places: s.places.map((v, k) => v + x.speed[i][k] * ahead) } : s)));
  }

  items.forEach(load);
  return {
    touch() { version++; },
    film() { pictures++; },
    again() { for (const x of items) { x.fresh = true; x.sig = ''; x.step = NaN; x.now = nothing(x.many); x.speed = null; show(x, x.now); if (x.matte) { x.matte.fill(0); x.matteNews++; } } }, // back at the start
    // Right before a frame: what is new goes to the video card.
    update() {
      const now = phone ? performance.now() : 0;
      for (const x of items) {
        if (phone) glide(x, now);
        if (x.told !== x.news) { x.told = x.news; backend.writeRows(x.grid, TRACK_GRID[1], x.table); }
        if (x.matte && x.matteTold !== x.matteNews) { x.matteTold = x.matteNews; backend.writeRows(x.mask, TRACK_MASK, x.matte); }
      }
    },
    // After a frame, live (see depths.js for when it stands aside).
    live(step, inView = null, still = false) {
      at = step;
      if (byHand) return;
      if (still && made && made.version === version && made.size === view() && step >= made.step && step <= made.step + 1) return;
      const now = performance.now();
      for (const x of items) {
        // On a phone the next picture is read back while the model still looks at the one before (the video card of a
        // phone that also draws the paint can take longer to give it back than the model takes to look): one waits at most.
        const taken = phone && overlap ? x.reading || x.queued > 1 : x.busy; // (overlap: false, the Player's ?looks=serial: one after the other, to compare)
        if (x.state !== 'on' || taken || dead || (inView && !inView.has('m:' + x.id))) continue;
        const sig = `${version} ${x.moves ? step + ' ' + pictures : ''} ${view()}`;
        if (sig === x.sig) continue;
        const rate = Math.max(1, opt[x.id + '_rate'] || 30), gap = 1000 / (phone ? Math.min(rate, PHONE_RATE) : rate) - 2, wait = gap - (now - x.last);
        if (wait > 0) { clearTimeout(waits); waits = setTimeout(changed, wait + 1); continue; }
        const since = x.last ? (now - x.last) / 1000 : 1;
        x.sig = sig; x.last = now; x.busy = true; x.reading = true; x.queued++;
        if (since < 1) x.perSecond += (1 / since - x.perSecond) * 0.1;
        feed(x.feed, step);
        // A picture that stands still is looked at by itself, and nothing glides.
        const runs = x.moves && playing();
        let read = false;
        look(x, runs, () => { read = true; x.reading = false; if (!dead) changed(); }).then((found) => {
          if (!found || byHand) return; // (a step made by hand goes its own way)
          const was = x.now;
          x.now = follow(runs ? x.now : nothing(x.many), found, ways(x, Math.min(since, 1), at * DT));
          x.fresh = true; show(x, x.now);
          if (phone && runs) speedOf(x, was, performance.now());
        }).catch((e) => fail(x, e)).finally(() => { x.queued--; if (!read) x.reading = false; x.busy = x.queued > 0; if (!dead) changed(); });
      }
    },
    // What is in the picture of exactly this step, there before this is done. whole: a step of the simulation, and not a moment in between.
    async exact(step, whole = true) {
      byHand++;
      for (const x of items) x.speed = null;
      try { await this.make(step, whole); if (whole) made = { version, step, size: view() }; } finally { byHand--; }
    },
    async make(step, whole) {
      for (const x of items) {
        if (x.state === 'loading' || x.state === 'preparing') await x.loading;
        if (x.state !== 'on' || dead) continue;
        try {
          if (!feed(x.feed, step)) continue;
          const found = await look(x, false);
          if (!found) continue;
          if (!whole) { show(x, follow(x.before || nothing(x.many), found, ways(x, clamp(step - (x.step - 1), 0, 1) * DT, step * DT))); continue; }
          // After a jump there is nothing to go on from.
          x.before = x.fresh || step !== x.step + 1 ? nothing(x.many) : x.now;
          x.now = follow(x.before, found, ways(x, DT, step * DT));
          x.fresh = false; x.step = step; show(x, x.now);
        } catch (e) { fail(x, e); }
      }
    },
    loaded: () => Promise.all(items.map((x) => x.loading)),
    saved: async () => {}, // (nothing of it is kept)
    get problems() { return items.filter((x) => x.message).map((x) => [x.id, x.message]); },
    status: () => items.map((x) => ({ node: x.id, state: x.state, missing: x.missing, size: x.size, ms: x.ms, perSecond: x.perSecond, quality: x.quality, found: x.now.filter((s) => s.seen).length, looks: x.runs, shown: x.news, readMs: x.readMs, phone })),
    destroy() {
      if (dead) return;
      dead = true; stop(); clearTimeout(waits);
      for (const x of items) {
        x.en?.leave(me);
        const k = { tracks: x.tracks, state: x.now }; kept.set(x.id, k);
        k.closing = setTimeout(() => { if (kept.get(x.id) === k) kept.delete(x.id); }, KEPT_FOR);
      }
    },
  };
}

// A graph with a Live Depth and a tracker: both as if they were one. They work in this order.
export const together = (list) => ({
  ...Object.fromEntries(['touch', 'film', 'again', 'update', 'live', 'destroy'].map((k) => [k, (...a) => { for (const x of list) x[k](...a); }])),
  async exact(...a) { for (const x of list) await x.exact(...a); },
  loaded: () => Promise.all(list.map((x) => x.loaded())),
  saved: () => Promise.all(list.map((x) => x.saved())),
  get problems() { return list.flatMap((x) => x.problems); },
  status: () => list.flatMap((x) => x.status()),
});
