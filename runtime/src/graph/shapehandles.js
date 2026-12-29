// bbops live — the handles of each solid of a Shape 3D in the picture, as data (studio/gizmo.js "sides" draws them).
//
// Beside SHAPES3D (volume.js): a new kind of solid says here what is drawn around it and what can be held, or it is held
// as the box it lies in.
// Per kind of solid:
//   outline(h, param): lines in the solid's own space (x right, y down, z towards you; h is half its size, in % of the
//                      canvas height), as lists of points; they follow the real shape
//   handles: { param, kind, axis, … }
//     face  a side along "axis" (x, y or z), as large as "param": a drag moves that side, the side across stays (Alt:
//           both, Shift: every size as much, Ctrl: steps of 5); shape(h, sign) is what lights up (the face of the box),
//           extent(h) half its size along the axis (h of that axis)
//     ring  a circle in the plane "plane" around "axis" at "at" (in h along that axis), of radius r(h, param): a drag
//           changes it from the middle, to(r, h, param) is the new value of "param"
//     dot   a point at(h, param) that moves along "along" (in its own space), to(Q, h, param) the value for the place Q
//           it was moved to; "step" is the step of Ctrl (none: no steps), "small": hidden below so many pixels
// A kind that is not here is held as the box it lies in.
import { ringsOf, BEAN } from './outline.js';
const AXIS = { x: 0, y: 1, z: 2 };
// A circle in the plane across the axis "around", at "at" along it, of radius r: 48 points, the first one again at the end.
export const circle = (around, r, at = 0, part = [0, 1]) => {
  const i = AXIS[around], a = (i + 1) % 3, b = (i + 2) % 3, n = 48, pts = [];
  for (let k = 0; k <= n; k++) {
    const t = (part[0] + (part[1] - part[0]) * (k / n)) * 2 * Math.PI, v = [0, 0, 0];
    v[i] = at; v[a] = Math.cos(t) * r; v[b] = Math.sin(t) * r; pts.push(v);
  }
  return pts;
};
const boxLines = (h) => {
  const lines = [];
  for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) lines.push([i, i | bit].map((k) => h.map((v, j) => (k & (1 << j) ? v : -v))));
  return lines;
};
// the four upright lines of a solid that turns around y, from radius r1 below (+h.y) to r2 above (-h.y)
const uprights = (h, r1, r2) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [[x * r1, h[1], z * r1], [x * r2, -h[1], z * r2]]);
const FACES = ['x', 'y', 'z'].map((axis, i) => ({ param: ['width', 'height', 'depth'][i], kind: 'face', axis }));
const RADIUS = { param: 'width', kind: 'ring', axis: 'y', plane: 'xz', at: () => 0, r: (h) => h[0], to: (r) => 2 * r };
const CAPS = { param: 'height', kind: 'face', axis: 'y', shape: (h, sign) => circle('y', h[0], sign * h[1]) };
const WALL = { param: 'wall', kind: 'dot', step: 1, along: [-1, 0, 0], at: (h, p) => [h[0] - Math.min(+p('wall') || 0, h[0], h[1]), -h[1], 0], to: (Q, h) => h[0] - Q[0] };
const ROUND = { param: 'round', kind: 'dot', small: 24, along: [0, 0.7071, -0.7071],
  at: (h, p) => { const r = Math.max(0, Math.min(1, +p('round') || 0)) * Math.min(...h); return [0, -h[1] + r, h[2] - r]; },
  // (the middle of the round edge lies r from both faces)
  to: (Q, h) => Math.max(0, Math.min(1, (Q[1] + h[1]) / Math.max(Math.min(...h), 1e-6))) };
const TOP = { param: 'top', kind: 'dot', along: [1, 0, 0], at: (h, p) => [h[0] * Math.max(0, Math.min(1, +p('top') || 0)), -h[1], 0], to: (Q, h) => Math.max(0, Math.min(1, Q[0] / Math.max(h[0], 1e-6))) };
export const SHAPE_HANDLES = {
  sphere: { silhouette: true, handles: [{ param: 'width', kind: 'ring', silhouette: true }] },
  box: { outline: boxLines, handles: [...FACES, ROUND] },
  // an outline that swells (outline.js): its line, in the plane across the middle
  outline: { outline: (h, p) => ringsOf(String(p('outline') ?? BEAN)).map((r) => [...r, r[0]].map(([x, y]) => [x * h[0], y * h[1], 0])), handles: FACES },
  frame: { outline: boxLines, handles: [...FACES, { ...WALL, at: (h, p) => { const e = Math.min(+p('wall') || 0, ...h); return [h[0] - e, -h[1], h[2]]; } }] },
  capsule: { outline: (h) => { const r = Math.min(h[0], h[1]), y = Math.max(h[1] - r, 0); return [circle('y', r, y), circle('y', r, -y), ...uprights([r, y, r], r, r), circle('z', r, 0, [0.5, 1]).map(([x, yy, z]) => [x, yy - y, z]), circle('z', r, 0, [0, 0.5]).map(([x, yy, z]) => [x, yy + y, z])]; },
    handles: [{ ...RADIUS, r: (h) => Math.min(h[0], h[1]) }, CAPS] },
  cylinder: { outline: (h) => [circle('y', h[0], h[1]), circle('y', h[0], -h[1]), ...uprights(h, h[0], h[0])], handles: [RADIUS, CAPS] },
  cup: { outline: (h, p) => { const w = Math.min(+p('wall') || 4, h[0], h[1]); return [circle('y', h[0], h[1]), circle('y', h[0], -h[1]), circle('y', h[0] - w, -h[1]), ...uprights(h, h[0], h[0])]; }, handles: [RADIUS, CAPS, WALL] },
  cone: { outline: (h, p) => { const t = h[0] * Math.max(0, Math.min(1, +p('top') || 0)); return [circle('y', h[0], h[1]), ...(t > 0 ? [circle('y', t, -h[1])] : []), ...uprights(h, h[0], t)]; },
    handles: [{ ...RADIUS, at: (h) => h[1] }, { ...CAPS, shape: (h, sign) => (sign > 0 ? circle('y', h[0], h[1]) : null) }, TOP] },
  torus: { outline: (h) => { const tube = Math.min(h[2], h[0] * 0.5); return [circle('z', h[0]), circle('z', Math.max(h[0] - 2 * tube, 0)), circle('z', h[0] - tube, tube), circle('z', h[0] - tube, -tube)]; },
    handles: [{ ...RADIUS, axis: 'z', plane: 'xy' },
      // the second ring: the hole, whose edge the tube makes (depth is how thick the tube is)
      { param: 'depth', kind: 'ring', axis: 'z', plane: 'xy', at: () => 0, r: (h) => Math.max(h[0] - 2 * Math.min(h[2], h[0] * 0.5), 0), to: (r, h) => Math.max(0, h[0] - r) }] },
  pyramid: { outline: (h) => { const b = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * h[0], h[1], z * h[0]]); return [[...b, b[0]], ...b.map((q) => [q, [0, -h[1], 0]])]; },
    // (its base is "width" wide both ways; a side is a triangle up to the tip, the tip has only its dot)
    handles: [{ param: 'width', kind: 'face', axis: 'x', shape: (h, s) => [[s * h[0], h[1], -h[0]], [s * h[0], h[1], h[0]], [0, -h[1], 0]] },
      { param: 'height', kind: 'face', axis: 'y', shape: (h, s) => (s > 0 ? [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * h[0], h[1], z * h[0]]) : null) },
      { param: 'width', kind: 'face', axis: 'z', extent: (h) => h[0], shape: (h, s) => [[-h[0], h[1], s * h[0]], [h[0], h[1], s * h[0]], [0, -h[1], 0]] }] },
  octahedron: { outline: (h) => { const s = h[0], P = [[s, 0, 0], [-s, 0, 0], [0, s, 0], [0, -s, 0], [0, 0, s], [0, 0, -s]], L = []; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if (Math.floor(a / 2) !== Math.floor(b / 2)) L.push([P[a], P[b]]); return L; },
    handles: [{ ...RADIUS }] },
  'cut sphere': { outline: (h, p) => { const r = h[0], hc = Math.max(-0.999, Math.min(0.999, +p('cut') || 0)) * r, w = Math.sqrt(r * r - hc * hc), keep = (pts) => pts.filter((q) => q[1] <= -hc + 1e-6); return [circle('y', w, -hc), keep(circle('z', r)), keep(circle('x', r))]; },
    handles: [{ ...RADIUS, r: (h, p) => { const r = h[0], hc = Math.max(-0.999, Math.min(0.999, +p('cut') || 0)) * r; return Math.sqrt(r * r - hc * hc); }, at: (h, p) => -Math.max(-0.999, Math.min(0.999, +p('cut') || 0)) * h[0],
      to: (r, h, p) => { const c = Math.max(-0.999, Math.min(0.999, +p('cut') || 0)); return 2 * r / Math.sqrt(1 - c * c); } }] },
};
