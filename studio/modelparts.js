// bbops live studio — the parts of a Model in space, for the hands of its workspace (studio/modelspace.js).
//
// Plain sums without a page, so tools/model.mjs tests them in Node. A part is a Shape 3D of the level of a Model (or a
// Model inside it, as the shapes it holds): where it stands, how large it is, how it is turned, and what it does in the
// model (its op and blend, as modelSteps of runtime/src/graph/model.js lists them). Space is that of view3d.js: % of the
// canvas height from the middle of the canvas, x right, y down, z towards you. The distances follow the kernels of
// Shape 3D (SHAPES3D in runtime/src/graph/volume.js) for the sphere, box, capsule, cylinder and torus; the other kinds
// count as the box they lie in.
//
// A Model counts one unit of space (1 % of the canvas height) as 1 cm: cm() writes a length that way.

import { dot, plus, turned } from './view3d.js';
import { modelSteps } from '../runtime/src/graph/model.js';

const rad = (d) => ((+d || 0) * Math.PI) / 180;
const len = (v) => Math.hypot(v[0], v[1], v[2]);
const norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// turned() the other way round: from space into the part's own space.
export function unturned([x, y, z], { turn, tilt, roll }) {
  const a = rad(turn), b = rad(tilt), c = rad(roll), { sin, cos } = Math;
  [x, y] = [x * cos(c) + y * sin(c), y * cos(c) - x * sin(c)];
  [y, z] = [y * cos(b) + z * sin(b), z * cos(b) - y * sin(b)];
  [x, z] = [x * cos(a) - z * sin(a), z * cos(a) + x * sin(a)];
  return [x, y, z];
}

// A length in units as a person reads it: under 1 cm in mm, else cm with one decimal below 10.
export function cm(v) {
  const a = Math.abs(+v || 0), s = +v < 0 && a >= 0.05 ? '-' : '';
  if (a < 0.05) return '0 cm';
  if (a < 1) return `${s}${Math.round(a * 10)} mm`;
  return `${s}${a < 10 ? Math.round(a * 10) / 10 : Math.round(a)} cm`;
}
// The size of a part as words: a ball by its width, the rest as width × height × depth.
export const sizeWords = (p) => (p.shape === 'sphere' ? `⌀ ${cm(p.h[0] * 2)}` : `${p.h.map((v) => +(v * 2).toFixed(v * 2 < 10 ? 1 : 0)).join(' × ')} cm`);

// The parts of a level: g its graph, def(node) the definition of a node, wh the canvas width over its height,
// now(id, node) the node as it is at this moment (keys and drives; default: as it is saved).
export function partsOf(g, def, wh, now = (id, n) => n) {
  const steps = (() => { try { return modelSteps(g, def); } catch { return []; } })(), byId = new Map(steps.map((s) => [s.id, s]));
  const out = [];
  const add = (id, n, owner, prefix) => {
    const d = def(n), q = now(id, n)?.params || {}, v = (k) => +(q[k] ?? d?.params?.[k]?.v ?? 0);
    if (!d) return;
    const step = byId.get(owner || id), op = step?.op && step.op !== 'as mode' ? step.op : null;
    out.push({ id: owner || id, own: id, prefix, title: n.title || '', shape: q.shape ?? d.params.shape?.v ?? 'sphere', P: [(v('x') - 50) * wh, v('y') - 50, v('z')],
      h: [v('width') / 2, v('height') / 2, v('depth') / 2], turn: { turn: v('turn'), tilt: v('tilt'), roll: v('roll') }, round: v('round'), param: (k) => q[k] ?? d.params[k]?.v,
      op, blend: step?.blend ?? null, of: step?.of ?? null, input: step?.input ?? null, role: step?.role ?? 'more',
      cuts: ['subtract', 'push', 'groove'].includes(op) || (op === null && /subtract/.test(g.nodes[step?.of]?.params?.mode || '')), model: !!owner });
  };
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (n.bypass) continue;
    if (n.type === 'shape3d') add(id, n, null, '');
    // a Model inside this one: its shapes, which a double click opens
    else if (n.type === 'subnet' && n.kind === 'model') for (const [k, m] of Object.entries(n.graph?.nodes || {})) if (m.type === 'shape3d' && !m.bypass) add(k, m, id, id + '/');
  }
  return out;
}
// The parameters x, y, z of a place in space (the other way round from partsOf).
export const placeParams = (P, wh) => ({ x: 50 + P[0] / wh, y: 50 + P[1], z: P[2] });

// The distance from Q to the surface of a part (below 0: inside).
export function sdf(p, Q) {
  const q = unturned(plus(Q, p.P, -1), p.turn), h = p.h.map((v) => Math.max(v, 1e-4)), a = q.map(Math.abs);
  switch (p.shape) {
    case 'sphere': return len(q) - h[0];
    case 'capsule': { const r = Math.min(h[0], h[1]), y = Math.max(r - h[1], Math.min(h[1] - r, q[1])); return len([q[0], q[1] - y, q[2]]) - r; }
    case 'cylinder': case 'cup': case 'cone': case 'round cone': {
      const e = [Math.hypot(q[0], q[2]) - h[0], a[1] - h[1]];
      return Math.hypot(Math.max(e[0], 0), Math.max(e[1], 0)) + Math.min(Math.max(e[0], e[1]), 0);
    }
    case 'torus': { const tube = Math.min(h[2], h[0] * 0.5); return Math.hypot(Math.hypot(q[0], q[1]) - (h[0] - tube), q[2]) - tube; }
    default: {
      const r = (p.shape === 'box' ? Math.max(0, Math.min(1, p.round || 0)) : 0) * Math.min(...h), e = [0, 1, 2].map((i) => a[i] - h[i] + r);
      return len(e.map((x) => Math.max(x, 0))) + Math.min(Math.max(...e), 0) - r;
    }
  }
}
// The way out of the surface at Q.
export function normal(p, Q) {
  const e = 0.01, g = [0, 1, 2].map((i) => { const a = [...Q], b = [...Q]; a[i] += e; b[i] -= e; return sdf(p, a) - sdf(p, b); });
  return norm(g);
}
// Where a ray { o, d } first meets a part: the distance along d (of length 1), or null. Sphere tracing from the ball it
// lies in, so every kind of solid is met the same way.
export function hitPart(p, { o, d }) {
  d = norm(d);
  const R = len(p.h) * 1.05 + 0.5, q = plus(o, p.P, -1), b = dot(q, d), c = dot(q, q) - R * R, k = b * b - c;
  if (k < 0) return null;
  let t = Math.max(0, -b - Math.sqrt(k)), far = -b + Math.sqrt(k);
  if (far < 0) return null;
  for (let i = 0; i < 96 && t <= far; i++) {
    const s = sdf(p, plus(o, d, t));
    if (s < 0.02) return t;
    t += Math.max(s, 0.02);
  }
  return null;
}
// What lies under a ray: the nearest part that adds to the model; a part that cuts only where nothing that adds is hit
// (a cutter is mostly air). { part, t, Q } or null.
export function pick(parts, ray, skip = null) {
  let best = null, cut = null;
  for (const p of parts) {
    if (p.id === skip) continue;
    const t = hitPart(p, ray);
    if (t === null) continue;
    if (p.cuts) { if (!cut || t < cut.t) cut = { part: p, t }; } else if (!best || t < best.t) best = { part: p, t };
  }
  const got = best || cut;
  return got && { ...got, Q: plus(ray.o, norm(ray.d), got.t) };
}

// What a part sits on: the other part that adds whose surface is nearest to its middle ({ part, d } with d the distance of
// the middle from that surface), or null when there is no other.
export function supportOf(parts, p) {
  let best = null;
  if (p.role !== 'part') return null; // (the first shape and the steps are what the parts sit on: they move with the screen)
  for (const s of parts) {
    if (s.id === p.id || s.cuts) continue;
    const d = sdf(s, p.P);
    if (!best || d < best.d) best = { part: s, d };
  }
  return best;
}
// Slide a part over the surface it sits on: its middle goes to P + delta and back to the distance d it had from the
// surface of "on", so it keeps touching it. Without a support it simply goes to P + delta.
export function slide(P, delta, on, d) {
  let Q = plus(P, delta);
  if (!on) return Q;
  for (let i = 0; i < 3; i++) { const N = normal(on, Q), s = sdf(on, Q); Q = plus(Q, N, d - s); }
  return Q;
}
// Where a part meets what it sits on: the point of that surface nearest to its middle, and the way out of it there.
export function seamOf(p, on) {
  if (!on) return null;
  const N = normal(on, p.P), K = plus(p.P, N, -sdf(on, p.P));
  // how wide the seam is: the part across N, as far as it reaches
  const r = Math.max(1, Math.min(...p.h.filter((v) => v > 0)) * 0.8);
  return { K, N, r };
}
// The places a part's middle snaps to with Ctrl, per axis: steps of "grid", the middles of the other parts, and the
// mirror plane x = 0 (a Volume Deform with mirror, behind a Volume Combine, mirrors around the middle of the canvas).
// Gives the place and which snaps held.
export function snapPlace(Q, parts, self, { grid = 5, near = 2.5, mirror = true } = {}) {
  const out = [...Q], why = [];
  for (let i = 0; i < 3; i++) {
    const marks = [];
    if (mirror && i === 0) marks.push({ v: 0, why: 'on the mirror' });
    for (const p of parts) if (p.id !== self) marks.push({ v: p.P[i], why: `middle of ${p.title || p.shape}` });
    const hit = marks.filter((m) => Math.abs(m.v - Q[i]) < near).sort((a, b) => Math.abs(a.v - Q[i]) - Math.abs(b.v - Q[i]))[0];
    if (hit) { out[i] = hit.v; why.push(`${'xyz'[i]} ${hit.why}`); } else out[i] = Math.round(Q[i] / grid) * grid;
  }
  return { Q: out, why };
}
// A circle of radius r around K, across the way N: 40 points in space.
export function ringAround(K, N, r) {
  const a = norm(Math.abs(N[1]) < 0.9 ? [N[2], 0, -N[0]] : [0, N[2], -N[1]]), b = [N[1] * a[2] - N[2] * a[1], N[2] * a[0] - N[0] * a[2], N[0] * a[1] - N[1] * a[0]];
  return Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * 2 * Math.PI; return plus(plus(K, a, Math.cos(t) * r), b, Math.sin(t) * r); });
}
// From a blend in pixels of the canvas to units of space (cm), and back: hpx is the height of the canvas in its pixels.
export const pxToUnits = (px, hpx) => ((+px || 0) / Math.max(hpx, 1)) * 100;
export const unitsToPx = (u, hpx) => ((+u || 0) / 100) * Math.max(hpx, 1);
export { turned };

// ------------------------------------------------------------------ the checks of Look (and of tools/agent.mjs model)
// How far apart the surfaces of two parts are (below 0: they overlap that deep), found by going back and forth between
// the nearest points of each, from the middle of a.
export function gapOf(a, b) {
  let X = plus(a.P, normal(b, a.P), -sdf(b, a.P)), Y = X;
  for (let i = 0; i < 12; i++) { Y = plus(X, normal(a, X), -sdf(a, X)); X = plus(Y, normal(b, Y), -sdf(b, Y)); }
  const d = len(plus(X, Y, -1));
  return sdf(b, Y) < 0 || sdf(a, X) < 0 ? -d : d;
}
// The box a part lies in, in space: [lo, hi] per axis (from its outline: the corners of its own box, turned).
function boundsOf(p) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < 8; k++) { const c = plus(p.P, turned(p.h.map((v, i) => (k & (1 << i) ? v : -v)), p.turn)); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i]); hi[i] = Math.max(hi[i], c[i]); } }
  if (p.shape === 'sphere') for (let i = 0; i < 3; i++) { lo[i] = p.P[i] - p.h[0]; hi[i] = p.P[i] + p.h[0]; }
  return [lo, hi];
}
// What Look says of a model: loose parts, the thinnest place, its size, whether it is closed, whether it stands on the
// floor, whether it is symmetric. parts: partsOf; shaping: { mirror, shell, round } of its Volume Deform (shell and round
// in units); floor: the height (y in space) of the top of the floor around it, or null; hpx: the canvas height in pixels
// (for the blends). Each check: { name, ok, words }; sentence(): all of it in one line, for an agent.
export function checkModel(parts, { mirror = 'off', shell = 0, round = 0, floor = null, hpx = 1080 } = {}) {
  const adds = parts.filter((p) => !p.cuts), list = [], gapWord = (g) => (g <= 0 ? 'touching' : `${cm(g)} apart`);
  // loose: a part that adds and reaches none of the others (a blend bridges about a quarter of its width)
  const loose = adds.filter((p) => adds.length > 1 && adds.every((q) => q === p || gapOf(p, q) > Math.max(0.3, pxToUnits(Math.max(+p.blend || 0, +q.blend || 0), hpx) * 0.25)));
  list.push({ name: 'loose parts', ok: !loose.length, words: loose.length ? `${loose.map((p) => p.title || p.id).join(', ')} ${loose.length > 1 ? 'touch' : 'touches'} nothing` : 'none: every part touches another' });
  // the thinnest place: the wall of a shell, else the thinnest part that adds
  const thin = adds.map((p) => ({ p, t: (p.shape === 'sphere' ? p.h[0] : p.shape === 'torus' ? Math.min(p.h[2], p.h[0] * 0.5) : Math.min(...p.h)) * 2 + 2 * round })).sort((a, b) => a.t - b.t)[0];
  const wall = shell > 0 ? Math.min(shell, thin?.t ?? shell) : null;
  list.push({ name: 'thinnest place', ok: (wall ?? thin?.t ?? 1) >= 0.2, words: wall != null ? `the wall of the shell, ${cm(wall)}` : thin ? `${thin.p.title || thin.p.id}, ${cm(thin.t)} across` : 'no parts' });
  // its size, with what the mirror adds
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of adds) { const [a, b] = boundsOf(p); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i]); hi[i] = Math.max(hi[i], b[i]); } }
  for (const [i, axis] of ['x', 'y', 'z'].entries()) if (String(mirror).includes(axis) && Number.isFinite(lo[i])) { const m = Math.max(Math.abs(lo[i]), Math.abs(hi[i])); lo[i] = -m; hi[i] = m; } // (around the middle of the canvas)
  const size = adds.length ? [0, 1, 2].map((i) => hi[i] - lo[i] + 2 * round) : [0, 0, 0];
  list.push({ name: 'size', ok: adds.length > 0, words: adds.length ? `${size.map((v) => cm(v).replace(/ (cm|mm)$/, '')).join(' × ')} cm (width × height × depth)` : 'empty' });
  // closed: a distance field always is; a cut through a shell shows the wall, which is closed too
  const cutsShell = shell > 0 && parts.some((p) => p.cuts);
  list.push({ name: 'closed', ok: true, words: cutsShell ? 'yes: the cut opens the shell, its wall stays a closed solid' : 'yes: a solid of shapes is always closed' });
  // on the floor: its lowest point (y is down) against the top of the floor
  if (floor != null && adds.length) {
    const bottom = hi[1] + round, g = floor - bottom;
    list.push({ name: 'on the floor', ok: Math.abs(g) <= 1, words: Math.abs(g) <= 1 ? 'yes' : g > 0 ? `no: ${cm(g)} above it` : `no: ${cm(-g)} into it` });
  } else list.push({ name: 'on the floor', ok: true, words: 'there is no floor around it' });
  // symmetric left and right: a mirror in x, or every part has its mirror image (or stands on the middle)
  const twin = (p) => Math.abs(p.P[0]) < 0.5 && Math.abs(p.turn.turn % 180) < 1 && Math.abs(p.turn.roll % 180) < 1 || parts.some((q) => q !== p && q.shape === p.shape && Math.abs(q.P[0] + p.P[0]) < 0.5 && Math.abs(q.P[1] - p.P[1]) < 0.5 && Math.abs(q.P[2] - p.P[2]) < 0.5 && q.h.every((v, i) => Math.abs(v - p.h[i]) < 0.25));
  const odd = String(mirror).includes('x') ? [] : parts.filter((p) => !twin(p));
  list.push({ name: 'symmetric', ok: !odd.length, words: String(mirror).includes('x') ? 'yes: mirrored in x' : odd.length ? `no: ${odd.map((p) => p.title || p.id).join(', ')} ${odd.length > 1 ? 'have' : 'has'} no mirror image` : 'yes, left and right' });
  return { list, size, sentence: () => list.map((c) => `${c.name}: ${c.words}`).join('; ') + '.' };
}

// Everything Look and an agent read of the graph g of a Model: its parts and its checks. outer: the graph around it (a
// floor there is the widest flat box: its top counts as the floor); hpx: the canvas height in pixels (shell, round and
// blends are pixels of the canvas).
export function modelFacts(g, def, wh, { outer = null, hpx = 1080, now } = {}) {
  const parts = partsOf(g, def, wh, now), dn = Object.values(g?.nodes || {}).find((n) => n.type === 'volumedeform' && !n.bypass), dp = dn?.params || {};
  let floor = null;
  for (const n of Object.values(outer?.nodes || {})) {
    if (n.type !== 'shape3d' || n.bypass || (n.params?.shape ?? 'sphere') !== 'box') continue;
    const q = n.params, w = +q.width || 0, h = +(q.height ?? 0), d = +(q.depth ?? 0);
    if (w >= 10 * h && d >= 10 * h && h > 0 && (floor === null || w > floor.w)) floor = { w, top: (+(q.y ?? 50) - 50) - h / 2 };
  }
  const checks = checkModel(parts, { mirror: dp.mirror || 'off', shell: pxToUnits(dp.shell, hpx), round: pxToUnits(dp.round, hpx), floor: floor?.top ?? null, hpx });
  return { parts, checks };
}

// The tilt and roll that stand a shape's own y axis along N (turn stays 0): turned([0, 1, 0]) is then N.
export function uprightTo(N) {
  const n = norm(N), tilt = (Math.asin(Math.max(-1, Math.min(1, n[2]))) * 180) / Math.PI, roll = (Math.atan2(-n[0], n[1]) * 180) / Math.PI;
  return { turn: 0, tilt, roll };
}
