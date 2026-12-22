// bbops live — keys on a slider, a colour or a choice.
//
// A parameter that moves by itself keeps a track at its node, in the graph:
//
//   n5: { type: 'blur', params: { radius: 12 },
//         keys: { radius: [{ f: 0, v: 2 }, { f: 120, v: 40, to: 'linear' }, { f: 180, v: 0 }] },
//         after: { radius: 'loop' } }
//
//   f      the moment, in steps of 1/60 s (a whole number, so it always lies on a step)
//   v      the value there: a number, a colour [r, g, b], or one of the words of a choice
//   to     the way to the next key: 'smooth' (the default, left out), 'linear', 'constant', 'ease in',
//          'ease out', or a curve of your own [x1, y1, x2, y2]: the two handles of a cubic bezier from
//          (0, 0) to (1, 1), as in CSS. A choice jumps, whatever its way is.
//   after  what happens after the last key: 'hold' (the default, left out), 'loop' or 'pingpong'
//   in     only on the "pick" of a Scenes: the transition into the scene of this key, when it is another than the
//          node has. { transition: 'cut' | 'fade' | 'wipe', duration: seconds, angle: degrees }; what is left out
//          is what the node says. See transitionOf.
//
// A track is a pure function of the step and of nothing else. The runtime reads it once per step and
// hands the number to the kernels in the place the slider already had (index.js), so a graph with keys
// runs the very same kernels, and scrubbing, playing and rendering give the same picture. A choice is
// written into the kernels: choices.js builds one version of the node for every word its keys use.
//
// The length of the project and whether it starts again at its end live in the graph too:
// graph.duration (seconds) and graph.loop.
//
// A track can also leave its slider and become a node: Keys (nodes.js), with the track on its slider "value".
// Left alone that is the same thing. With a wire into its input "time" the track counts on that instead of on
// the clock, and only the kernels know that number: then the track travels to them as two rows of a small
// table (tableRows), and KEY_TABLE reads it there. trackAt is the same sum in plain code: change one and
// change the other.
//
// This file is shared by the runtime and the studio.

export const FPS = 60;
export const EASES = ['smooth', 'linear', 'ease in', 'ease out', 'constant'];
export const AFTERS = ['hold', 'loop', 'pingpong'];
export const DURATION = 10; // seconds, for a graph that does not say

// Which parameters can have keys: every number with a slider, every colour, and the choices that describe()
// marks with "steps". (Not a count that is part of the kernel text, not the numbers of a render.)
export const keyable = (p) => !!p && (p.choice ? !!p.steps : (typeof p.v === 'number' || Array.isArray(p.v)) && !p.code && !p.text && !p.out && !p.hidden && !p.file && p.port !== false);

export const trackOf = (node, k) => (node?.keys?.[k]?.length ? node.keys[k] : null);
export const afterOf = (node, k) => node?.after?.[k] || 'hold';
// The track as it travels to a running graph: the list of keys, or { keys, after } when it goes on after the last one.
export const liveTrack = (node, k) => { const t = trackOf(node, k); return t && afterOf(node, k) !== 'hold' ? { keys: t, after: afterOf(node, k) } : t; };

// The handles that draw each of the named ways exactly.
const T = 1 / 3, TT = 2 / 3;
export const HANDLES = { linear: [T, T, TT, TT], smooth: [T, 0, TT, 1], 'ease in': [T, 0, TT, T], 'ease out': [T, TT, TT, 1] };
export const handlesOf = (to) => (Array.isArray(to) ? to : HANDLES[to || 'smooth'] || HANDLES.smooth);

// How far along (0 to 1, a curve may go past both) at a part t of the way.
export function wayAt(to, t) {
  if (Array.isArray(to)) {
    const x1 = Math.min(1, Math.max(0, to[0])), x2 = Math.min(1, Math.max(0, to[2]));
    if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1;
    const at = (a, b, s) => ((1 - 3 * b + 3 * a) * s + (3 * b - 6 * a)) * s * s + 3 * a * s;
    // x only goes up with s: halving always finds the place, and takes the same steps everywhere.
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const s = (lo + hi) / 2; if (at(x1, x2, s) < t) lo = s; else hi = s; }
    return at(to[1], to[3], (lo + hi) / 2);
  }
  if (to === 'constant') return 0;
  if (to === 'linear') return t;
  if (to === 'ease in') return t * t;
  if (to === 'ease out') return t * (2 - t);
  return t * t * (3 - 2 * t);
}

// The step inside the keys that a step after the last one shows.
export function foldAt(keys, after, f) {
  const a = keys[0].f, L = keys[keys.length - 1].f - a;
  if (f <= a + L || L <= 0 || (after !== 'loop' && after !== 'pingpong')) return f;
  if (after === 'loop') return a + (f - a) % L;
  const r = (f - a) % (2 * L);
  return a + (r > L ? 2 * L - r : r);
}

// The value of a track at a step: before the first key the first value, after the last key what "after" says.
// track: a list of keys, or { keys, after }. limits: { min, max } of the slider, which a curve may not leave.
export function valueAt(track, f, limits = null) {
  if (!Array.isArray(track)) { f = foldAt(track.keys, track.after, f); track = track.keys; }
  if (f <= track[0].f) return track[0].v;
  let i = track.length - 1;
  while (track[i].f > f) i--;
  const a = track[i], b = track[i + 1];
  if (!b || a.to === 'constant' || typeof a.v === 'string' || a.f === f) return a.v;
  const t = wayAt(a.to, (f - a.f) / (b.f - a.f));
  if (Array.isArray(a.v)) return a.v.map((x, k) => Math.min(1, Math.max(0, x + (b.v[k] - x) * t)));
  const v = a.v + (b.v - a.v) * t;
  return Array.isArray(a.to) && limits ? Math.min(limits.max ?? Infinity, Math.max(limits.min ?? -Infinity, v)) : v;
}

// Where a curve of your own has to stay: what the slider takes, or (within) what two other parameters of the node say.
export const limitsOf = (p, get) => (p?.within ? { min: +get(p.within[0]), max: +get(p.within[1]) } : p);

// ---------------------------------------------------------------- a track on another clock
export const NEVER = 500000; // seconds: the age of something that never happened (NO_EVENT in nodes.js is above it)
// The value of a track at a number of seconds that did not come from the clock, such as the age of a click. What
// lies on a step up to the rounding of 32-bit floats is that step, so a jump falls where it does on the slider.
export function trackAt(track, seconds, limits = null) {
  const keys = Array.isArray(track) ? track : track.keys;
  if (!(seconds < NEVER)) return keys[0].v;
  const f = seconds * FPS, near = Math.floor(f + 0.5);
  return valueAt(track, Math.abs(f - near) < 0.02 ? near : f, limits);
}

export const TABLE_W = 256, MOST_KEYS = TABLE_W - 1; // keys of one track in the table
const WAYS = ['smooth', 'linear', 'ease in', 'ease out', 'constant'];
// Write a track into the table. Row 2 * at: the number of keys and what comes after the last one, then per key its
// step, its value and its way (5: a curve of your own). The row below: the handles of those curves.
export function tableRows(data, at, track) {
  const keys = (Array.isArray(track) ? track : track?.keys || []).slice(0, MOST_KEYS), row = at * 2 * TABLE_W * 4;
  data.fill(0, row, row + 2 * TABLE_W * 4);
  data[row] = keys.length; data[row + 1] = Math.max(0, AFTERS.indexOf(track?.after || 'hold'));
  keys.forEach((k, i) => {
    const own = Array.isArray(k.to), o = row + (i + 1) * 4;
    data.set([k.f, k.v, own ? 5 : Math.max(0, WAYS.indexOf(k.to || 'smooth')), 0], o);
    if (own) data.set([Math.min(1, Math.max(0, k.to[0])), k.to[1], Math.min(1, Math.max(0, k.to[2])), k.to[3]], o + TABLE_W * 4);
  });
}
// at: the number of the track. rest: the slider, for when it has no keys (or they are muted).
export const KEY_TABLE = /* wgsl */ `
fn keyWay(s: f32, a: f32, b: f32) -> f32 {
  return ((1.0 - 3.0 * b + 3.0 * a) * s + (3.0 * b - 6.0 * a)) * s * s + 3.0 * a * s;
}
fn keysAt(at: i32, seconds: f32, rest: f32, low: f32, high: f32) -> f32 {
  let head: vec4f = keytableRaw(vec2i(0, at * 2));
  let n: i32 = i32(head.x + 0.5);
  if (n < 1) { return rest; }
  let first: vec4f = keytableRaw(vec2i(1, at * 2));
  let last: vec4f = keytableRaw(vec2i(n, at * 2));
  if (seconds >= ${NEVER}.0) { return first.y; }
  var f: f32 = seconds * ${FPS}.0;
  let near: f32 = floor(f + 0.5);
  if (abs(f - near) < 0.02) { f = near; }
  if (f <= first.x) { return first.y; }
  let span: f32 = last.x - first.x;
  if (f > last.x && span > 0.0 && head.y > 0.5) {
    // Again from the start, or back and forth: the step inside the keys.
    let round: f32 = select(span, span * 2.0, head.y > 1.5);
    let r: f32 = max(f - first.x - floor((f - first.x) / round + 0.000001) * round, 0.0);
    f = first.x + select(r, span * 2.0 - r, r > span);
  }
  // The key before: halving, always as many times.
  var lo: i32 = 1;
  var hi: i32 = n + 1;
  for (var k: i32 = 0; k < 8; k++) {
    let mid: i32 = (lo + hi) / 2;
    if (mid > lo) {
      if (keytableRaw(vec2i(mid, at * 2)).x <= f) { lo = mid; } else { hi = mid; }
    }
  }
  let a: vec4f = keytableRaw(vec2i(lo, at * 2));
  if (lo >= n || a.x == f || (a.z > 3.5 && a.z < 4.5)) { return a.y; }
  let b: vec4f = keytableRaw(vec2i(lo + 1, at * 2));
  let t: f32 = (f - a.x) / (b.x - a.x);
  if (a.z > 4.5) {
    let h: vec4f = keytableRaw(vec2i(lo, at * 2 + 1));
    var s0: f32 = 0.0;
    var s1: f32 = 1.0;
    for (var k: i32 = 0; k < 22; k++) {
      let s: f32 = (s0 + s1) * 0.5;
      if (keyWay(s, h.x, h.z) < t) { s0 = s; } else { s1 = s; }
    }
    return clamp(a.y + (b.y - a.y) * keyWay((s0 + s1) * 0.5, h.y, h.w), low, high);
  }
  var w: f32 = t * t * (3.0 - 2.0 * t);
  if (a.z > 2.5) { w = t * (2.0 - t); } else if (a.z > 1.5) { w = t * t; } else if (a.z > 0.5) { w = t; }
  return a.y + (b.y - a.y) * w;
}
`;

// ---------------------------------------------------------------- a montage
// A number that jumps (the "pick" of a Scenes) is a row of blocks: each lasts until the next key, the last one until
// the end of the project (end, in steps). What comes back is a new list of keys; the whole stays as long as it was.
export const blocksOf = (keys, end) => keys.map((k, i) => ({ v: k.v, from: i ? k.f : 0, to: i + 1 < keys.length ? keys[i + 1].f : Math.max(end, k.f) })); // (before the first key its value holds already)
// The cut in front of block i goes to step f. The blocks on both sides give and take; with ripple everything after it
// moves along and the last block gives. least: the shortest a block may become (one that is shorter already stays so),
// a number or one for each block.
export function moveCut(keys, i, f, end, { ripple = false, least = 1 } = {}) {
  const b = blocksOf(keys, end), room = (n) => Math.max(0, b[n].to - b[n].from - (Array.isArray(least) ? least[n] : least));
  const by = Math.round(Math.min(room(ripple ? b.length - 1 : i), Math.max(-room(i - 1), f - keys[i].f)));
  return keys.map((k, n) => (n === i || ripple && n > i ? { ...k, f: k.f + by } : { ...k }));
}
// Block i goes to another place in the row; every block keeps its length.
export function moveBlock(keys, i, to, end) {
  const row = blocksOf(keys, end).map((b, n) => ({ key: keys[n], long: b.to - b.from }));
  row.splice(to, 0, ...row.splice(i, 1));
  let f = 0;
  return row.map(({ key, long }) => { const k = { ...key, f }; f += long; return k; });
}

// ---------------------------------------------------------------- editing the row like a film editor
// What a clip is: a block. A key may also say where its scene starts in its own time ("start", seconds; see
// startOf). These rules make new lists of keys and leave the one they are given as it is. null: nothing to do.
export const LEAST_CLIP = 6; // steps

// Cut the block under step f in two. The second half is the same scene, and goes on in its own time where the first
// half was (when the key says "start"). Not on a cut, and not so near one that a part would be shorter than least.
export function splitAt(keys, f, end, least = LEAST_CLIP) {
  f = Math.round(f);
  const b = blocksOf(keys, end), i = b.findIndex((q) => f > q.from && f < q.to);
  if (i < 0 || f - b[i].from < least || b[i].to - f < least) return null;
  const { in: _, f: __, ...rest } = keys[i], key = { ...rest, f };
  if (rest.start !== undefined) key.start = +(rest.start + (f - b[i].from) / FPS).toFixed(4);
  if (key.to === undefined && keys[i].to !== undefined) key.to = keys[i].to;
  const out = keys.map((k) => ({ ...k }));
  out.splice(i + 1, 0, key);
  return out;
}
// Take block i out. close: what comes after it moves up into its place, and the whole gets as much shorter (gives
// { keys, by: the steps it got shorter }). Else the block before it (or after it, for the first) takes its place.
export function dropBlock(keys, i, end, { close = false } = {}) {
  if (keys.length < 2 || i < 0 || i >= keys.length) return null;
  const b = blocksOf(keys, end), by = close ? b[i].to - b[i].from : 0;
  const out = keys.filter((_, n) => n !== i).map((k, n) => (n >= i && by ? { ...k, f: Math.max(0, k.f - by) } : { ...k }));
  if (i === 0) { delete out[0].in; out[0].f = Math.min(out[0].f, keys[0].f); }
  return { keys: out, by };
}
// A block of scene v, long steps long, laid over the row at step f, as on a layer: what was there is covered and comes
// back after it, going on in its own time (start); nothing moves and the whole stays as long. Gives { keys, at }.
export function placeBlock(keys, f, v, long, end, extra = {}) {
  const a = Math.max(0, Math.min(end - 1, Math.round(f))), z = Math.min(end, a + Math.max(1, Math.round(long)));
  const own = (k) => (keys.indexOf(k) === 0 ? 0 : k.f); // (the first block starts at 0)
  const at = (x) => { let j = 0; for (let i = 0; i < keys.length; i++) if (own(keys[i]) <= x) j = i; return j; };
  const goOn = (x) => { const k = keys[at(x)], { in: _, f: __, ...rest } = k, key = { ...rest, f: x }; if (rest.start !== undefined) key.start = +(rest.start + (x - own(k)) / FPS).toFixed(4); return key; };
  const out = keys.filter((k) => own(k) < a).map((k) => ({ ...k }));
  const { f: _f, in: _in, start: _s, volume: _vol, ...like } = keys[at(a)] || {}; // (a new clip has its own in-point and volume)
  out.push({ to: 'constant', ...like, f: a, v, ...extra });
  if (z < end) out.push(goOn(z));
  for (const k of keys) if (own(k) > z) out.push({ ...k });
  return { keys: out, at: a };
}
// A new block of scene v, long steps long, at the cut nearest to step f (or the end). What comes after it moves on
// by as much: the whole gets that much longer. extra: what else the key says (start).
export function insertBlock(keys, f, v, long, end, extra = {}) {
  long = Math.max(LEAST_CLIP, Math.round(long));
  const b = blocksOf(keys, end), edges = [...b.map((q) => q.from), end];
  const at = edges.reduce((best, x) => (Math.abs(x - f) < Math.abs(best - f) ? x : best), edges[0]);
  const key = { f: at, v, to: 'constant', ...extra };
  const out = keys.map((k, n) => (n && b[n].from >= at ? { ...k, f: k.f + long } : { ...k }));
  // The first block starts at 0 whatever step its key has: a block put in front of it makes it start where the new one ends.
  if (at === 0 && out.length) out[0].f = long;
  out.push(key);
  out.sort((p, q) => p.f - q.f);
  return { keys: out, by: long, at };
}
// The cut before or after step f (dir -1 or 1), or null. The start of the project counts as a cut.
export function cutNear(keys, f, end, dir) {
  const edges = [0, ...blocksOf(keys, end).slice(1).map((q) => q.from), end];
  return dir < 0 ? edges.filter((x) => x < f).pop() ?? null : edges.find((x) => x > f) ?? null;
}
// Where the scene of a block is in its own time at its start: the seconds the key says, null when it says nothing
// (then a film in it follows the timeline, as it always did).
export const startOf = (key) => (key && Number.isFinite(key.start) ? key.start : null);
// The volume of the sound of a clip (key.volume): 1 when it says nothing. Set one, or take it away with 1.
export const volumeOf = (key) => (key && Number.isFinite(key.volume) ? key.volume : 1);
export function setVolume(keys, i, volume) {
  if (!keys[i]) return null;
  const out = keys.map((k) => ({ ...k })), v = Math.max(0, Math.min(2, +volume || 0));
  if (Math.abs(v - 1) < 1e-6) delete out[i].volume; else out[i].volume = +v.toFixed(3);
  return out;
}

// The transition into a scene: what its key says (key.in), and for what that leaves out what the node says.
// node: { transition, duration, angle, pattern: is there a picture on "pattern" }. way: 'cut', 'fade', 'wipe' or 'pattern'.
// The ways a cut can go, in the order the kernel of the Scenes numbers them ("way", nodes.js): fade 0, wipe 1, along
// its "pattern" 2, and the mattes a cut of a montage can have of its own: iris 3, dissolve 4, luma (the light of the new scene) 5.
export const MATTE_WAYS = ['fade', 'wipe', 'pattern', 'iris', 'dissolve', 'luma'];
export function transitionOf(own, node) {
  const way = own?.transition || (node.transition !== 'cut' && node.pattern ? 'pattern' : node.transition);
  const seconds = way === 'cut' ? 0 : Math.max(0, +(own?.duration ?? node.duration) || 0);
  return { way: seconds > 0 ? way : 'cut', seconds, angle: +(own?.angle ?? node.angle) || 0 };
}
// What the key that counts at a step says about the transition (its "in"), or null.
export function cutAt(track, f) {
  const keys = Array.isArray(track) ? track : track?.keys;
  if (!keys?.length) return null;
  f = Array.isArray(track) ? f : foldAt(keys, track.after, f);
  return (keys.findLast((k) => k.f <= f) || keys[0]).in || null;
}
export const ownCuts = (track) => !!(Array.isArray(track) ? track : track?.keys)?.some((k) => k.in);

// The part of the timeline that plays again and again while you work: two steps, or null for all of it. It is kept
// with what belongs to the editor (graph.ui.range), so a page that plays the project and a render never look at it.
export const LEAST_RANGE = 6;
export function playRange(graph) {
  const r = graph?.ui?.range, end = Math.round((graph?.duration || DURATION) * FPS);
  if (!Array.isArray(r) || !r.every(Number.isFinite)) return null;
  const a = Math.max(0, Math.round(r[0])), b = Math.min(end, Math.round(r[1]));
  return b - a < LEAST_RANGE || a === 0 && b === end ? null : [a, b];
}

export const keyAt = (track, f) => track?.find((k) => k.f === f) || null;

// Put a key at a step (or change the one that is there). It keeps the way out of the key before it.
export function putKey(node, k, f, v, to) {
  const track = ((node.keys ||= {})[k] ||= []);
  f = Math.max(0, Math.round(f));
  const had = keyAt(track, f);
  if (had) { had.v = v; if (to) had.to = to; return had; }
  const before = track.findLast((x) => x.f < f), key = { f, v }, way = to || before?.to;
  if (way && way !== 'smooth') key.to = Array.isArray(way) ? [...way] : way;
  track.push(key);
  track.sort((a, b) => a.f - b.f);
  return key;
}
export function dropKey(node, k, f) {
  const track = trackOf(node, k);
  if (!track) return;
  setTrack(node, k, track.filter((x) => x.f !== f));
}
// A whole track at once; an empty one takes it away.
export function setTrack(node, k, track) {
  if (track?.length) { (node.keys ||= {})[k] = track; return; }
  setAfter(node, k, 'hold');
  if (!node.keys) return;
  delete node.keys[k];
  if (!Object.keys(node.keys).length) delete node.keys;
}
// What a track does after its last key.
export function setAfter(node, k, after) {
  if (after && after !== 'hold') { (node.after ||= {})[k] = after; return; }
  if (!node.after) return;
  delete node.after[k];
  if (!Object.keys(node.after).length) delete node.after;
}
