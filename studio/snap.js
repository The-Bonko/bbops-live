// bbops live studio — snapping: a shape that is dragged clicks onto the edges, corners and middles of the others when it
// comes close, as plain sums (tested in Node: tools/snap.mjs). The handles of 2D shapes and of shapes in space use it
// (studio/gizmo.js), and the workspace of a Model can use it unchanged (it passes planes and points of its own, such as
// its mirror plane).
//
// The idea: every drag moves along one or more axes (x and y on the screen; in space the direction of an arrow or of a
// face). Along each axis the moving thing has a few values (its left side, its middle, its right side) and every other
// shape has values too (its sides, its middle, its corners, a plane of a face that is parallel). The nearest pair closer
// than the reach wins, and the whole drag shifts by that difference along that axis. Each axis snaps on its own, so a
// box can lie against one shape left and right and against another one above.
//
// Values are numbers along the axis in one unit (pixels on the screen, or units in space), reach is in that unit too:
// for space the caller turns its pixels into units (perPixel).
//
//   snapAxes(axes)              axes: [{ name, moving: [{ v, what }], targets: [{ v, what, label, ...anything }], reach }]
//                               gives { by: { [name]: shift }, hits: [{ axis, moving, target, d }] }
//   rectFeatures(r, label)      a rectangle { l, t, r, b } on the screen as targets (or moving values) for x and y
//   pointsFeatures(pts, label)  the same for any outline: its box, its middle and its corners
//   solidAlong(part, a, label)  a solid in space (modelparts.js partsOf) as values along the direction a
//   planeTarget(P, n, a, label) a plane of your own (a mirror, a floor) as a value along a, when it is parallel to a
//   pointTarget(P, a, label)    a point of your own along a
//   held                        which keys are down: held.x is the X that switches snapping off during a drag
//   snapPlace(Q, parts, self)   Ctrl in the workspace of a Model: a place in steps of 5 (or onto middles and the mirror)

import { dot, plus, turned } from './view3d.js';

// How near is near: about 7 pixels on the screen (the coordinator's 6 to 8).
export const REACH = 7;
// The order in which kinds win a tie: a face or a side lies against another before a middle meets a middle.
const RANK = { face: 0, edge: 0, side: 0, plane: 0, corner: 1, extreme: 1, point: 1, centre: 2, middle: 2 };

// Snap along each axis on its own. A target with a value of NaN is left out.
export function snapAxes(axes) {
  const by = {}, hits = [];
  for (const ax of axes) {
    let best = null;
    const reach = ax.reach ?? REACH;
    for (const m of ax.moving || []) for (const t of ax.targets || []) {
      if (!Number.isFinite(m.v) || !Number.isFinite(t.v)) continue;
      const d = t.v - m.v, a = Math.abs(d);
      if (a > reach) continue;
      const rank = (RANK[t.what] ?? 3) + (RANK[m.what] ?? 3);
      if (!best || a < best.a - 1e-9 || (Math.abs(a - best.a) <= 1e-9 && rank < best.rank)) best = { a, d, m, t, rank };
    }
    by[ax.name] = best ? best.d : 0;
    if (best) {
      // every pair that meets at this shift (two shapes lined up with each other: both guides)
      for (const m of ax.moving) for (const t of ax.targets) if (Number.isFinite(m.v) && Number.isFinite(t.v) && Math.abs(m.v + best.d - t.v) < 1e-6 * Math.max(1, reach)) hits.push({ axis: ax.name, moving: m, target: t, d: best.d });
    }
  }
  return { by, hits };
}

// A rectangle as values: x has its left side, its middle and its right side, y its top, middle and bottom.
export function rectFeatures({ l, t, r, b }, label = '') {
  const box = { l, t, r, b };
  return {
    x: [{ v: l, what: 'side', label, box }, { v: (l + r) / 2, what: 'middle', label, box }, { v: r, what: 'side', label, box }],
    y: [{ v: t, what: 'side', label, box }, { v: (t + b) / 2, what: 'middle', label, box }, { v: b, what: 'side', label, box }],
  };
}
// Any outline (a turned box, a polygon): the box around it, its middle and its corners.
export function pointsFeatures(pts, label = '') {
  if (!pts.length) return { x: [], y: [] };
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const box = { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) }, f = rectFeatures(box, label);
  if (pts.length <= 8) for (const p of pts) { f.x.push({ v: p[0], what: 'corner', label, box }); f.y.push({ v: p[1], what: 'corner', label, box }); }
  return f;
}

// The words for a hit: "side of Box 2", "middle of Text".
export const words = (hit) => `${{ side: 'edge', edge: 'edge', face: 'face', plane: '', corner: 'corner', extreme: 'edge', point: '', centre: 'middle', middle: 'middle' }[hit.target.what] ?? ''}${hit.target.what === 'plane' || hit.target.what === 'point' ? '' : ' of '}${hit.target.label}`.trim();

// ---------------------------------------------------------------- in space
// A part as modelparts.js partsOf gives it: { P, h: half sizes, turn: { turn, tilt, roll }, shape }.
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const len = (v) => Math.hypot(...v);
const unit = (v) => { const l = len(v) || 1; return v.map((x) => x / l); };
// The directions of its faces (a box has three pairs), turned as it stands.
export const faceNormals = (part) => AXES.map((a) => turned(a, part.turn || { turn: 0, tilt: 0, roll: 0 }));
// How far it reaches along the direction a from its middle (its support): a ball its radius, the rest as their box.
export function reachAlong(part, a) {
  a = unit(a);
  if (part.shape === 'sphere') return part.h[0];
  return faceNormals(part).reduce((s, n, i) => s + Math.abs(dot(n, a)) * part.h[i], 0);
}
// The values of a solid along the direction a: its middle, its two extremes, and where a face is parallel to a (a face
// whose normal is a, or minus a) that face as a "face"; the corners of a box that is not turned along a too.
export function solidAlong(part, a, label = '', parallel = 0.999) {
  a = unit(a);
  const c = dot(part.P, a), r = reachAlong(part, a), out = [{ v: c, what: 'centre', label, part }];
  const flat = part.shape !== 'sphere' && faceNormals(part).some((n) => Math.abs(dot(n, a)) >= parallel);
  const round = ['sphere', 'capsule', 'cylinder', 'cup', 'cone', 'round cone', 'torus'].includes(part.shape);
  out.push({ v: c - r, what: flat && !round ? 'face' : 'extreme', label, part }, { v: c + r, what: flat && !round ? 'face' : 'extreme', label, part });
  if (!flat && !round) for (const s of corners(part)) out.push({ v: dot(s, a), what: 'corner', label, part });
  return out;
}
// The eight corners of the box a part lies in.
export function corners(part) {
  const t = part.turn || { turn: 0, tilt: 0, roll: 0 }, out = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push(plus(part.P, turned([x * part.h[0], y * part.h[1], z * part.h[2]], t)));
  return out;
}
// A plane of the caller's own (point P, normal n): a value along a only when it is parallel (else it is no place to stop).
export function planeTarget(P, n, a, label = '', parallel = 0.999) {
  return Math.abs(dot(unit(n), unit(a))) >= parallel ? { v: dot(P, unit(a)), what: 'plane', label } : { v: NaN, what: 'plane', label };
}
export const pointTarget = (P, a, label = '') => ({ v: dot(P, unit(a)), what: 'point', label });

// ---------------------------------------------------------------- the key that switches it off
// X held down during a drag: no snapping while it is down. watchKeys(window) once per window that gets keys.
export const held = { x: false };
export function watchKeys(win) {
  const set = (down) => (e) => { if (e.key?.toLowerCase() === 'x' && !e.ctrlKey && !e.metaKey && !e.altKey) held.x = down; };
  win.addEventListener('keydown', set(true), true);
  win.addEventListener('keyup', set(false), true);
  win.addEventListener('blur', () => { held.x = false; });
}

// ---------------------------------------------------------------- steps (Ctrl in the workspace of a Model)
// The places a part's middle goes to, per axis: steps of "grid", and, when near is above 0, the middles of the other
// parts and the mirror plane x = 0 (a Volume Deform with mirror, behind a Volume Combine, mirrors around the middle of the
// canvas). Gives the place and which of these held. Ctrl in the workspace asks for steps alone (near 0, mirror false):
// the faces, corners and middles click without a key (modelspace.js).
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
