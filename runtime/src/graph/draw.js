// bbops live — Draw: curves you draw yourself, with a pen on the canvas of the studio.
//
// The drawing is kept as SVG path data in "path", with places in % of the canvas (x of its width, y of its height),
// so it stays where it was drawn at every size of the canvas, and a path from another program can be pasted in. Only
// M, C and Z are written (one anchor alone as a bend to itself); parsePath reads every command of SVG (curves/geometry.js).
//
// The pen (studio/gizmo.js, kind "pen") works on anchors, as the pen of a drawing program does: a click adds a sharp
// point, a drag a smooth one, a click on the first anchor closes the path, Shift + click begins a new one. A point is
// "smooth" (two handles in one line), "corner" (two handles, each on its own) or "sharp" (none). That is not stored:
// it is read from where the handles are, so the text stays plain SVG. anchorsOf and writePen turn the text into anchors
// and back; pointType, setPoint, cutAt, removeAt, joinEnds and closeEnds are what the pen does to them.

import { parsePath, transform } from '../curves/geometry.js';

const r2 = (v) => Math.round(v * 100) / 100;

// The paths of a text as anchors: [{ closed, pts: [{ x, y, ix, iy, ox, oy }] }], the grips in the same units as the
// places (a corner has its grips on itself).
export function anchorsOf(d) {
  return parsePath(d || '').map(({ p, closed }) => {
    const pts = [{ x: p[0], y: p[1], ix: p[0], iy: p[1], ox: p[0], oy: p[1] }];
    for (let i = 2; i + 5 < p.length; i += 6) {
      const last = pts[pts.length - 1];
      last.ox = p[i]; last.oy = p[i + 1];
      pts.push({ x: p[i + 4], y: p[i + 5], ix: p[i + 2], iy: p[i + 3], ox: p[i + 4], oy: p[i + 5] });
    }
    // A closed path ends where it began: that last anchor is the first one, with the grip it came in with.
    if (closed && pts.length > 1) { const end = pts.pop(); pts[0].ix = end.ix; pts[0].iy = end.iy; }
    // One anchor alone is written as a bend to itself (parsePath keeps no path without a bend).
    if (!closed && pts.length === 2 && Math.abs(pts[0].x - pts[1].x) < 1e-9 && Math.abs(pts[0].y - pts[1].y) < 1e-9) { const [q, back] = pts; q.ix = back.ix; q.iy = back.iy; pts.pop(); }
    return { closed: closed && pts.length > 1, pts }; // (two anchors closed by two bends is a closed shape too)
  });
}

export function writePen(paths) {
  return paths.filter((q) => q.pts.length).map(({ closed, pts }) => {
    const out = [`M ${r2(pts[0].x)} ${r2(pts[0].y)}`];
    const seg = (a, b) => out.push(`C ${r2(a.ox)} ${r2(a.oy)} ${r2(b.ix)} ${r2(b.iy)} ${r2(b.x)} ${r2(b.y)}`);
    for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i]);
    if (pts.length === 1) seg(pts[0], pts[0]);
    if (closed && pts.length > 1) { seg(pts[pts.length - 1], pts[0]); out.push('Z'); }
    return out.join(' ');
  }).join(' ');
}

// The handles of a point from the point itself, in pixels of the canvas (sx, sy: pixels in one % of it).
const arms = (q, sx, sy) => [[(q.ix - q.x) * sx, (q.iy - q.y) * sy], [(q.ox - q.x) * sx, (q.oy - q.y) * sy]];
const long = (v) => Math.hypot(v[0], v[1]);
const NONE = 0.5; // a handle shorter than this (pixels) is no handle

export function pointType(q, sx, sy) {
  const [i, o] = arms(q, sx, sy), li = long(i), lo = long(o);
  if (li < NONE && lo < NONE) return 'sharp';
  if (li < NONE || lo < NONE) return 'corner';
  // In one line and on opposite sides. The room grows for short handles: the text keeps two decimals.
  const off = Math.abs(i[0] * o[1] - i[1] * o[0]) / (li * lo);
  return i[0] * o[0] + i[1] * o[1] < 0 && off < Math.max(0.02, 0.5 / Math.min(li, lo)) ? 'smooth' : 'corner';
}

// Puts the handle of one side ('i' or 'o') at pixels [dx, dy] from the point.
export function setArm(q, side, [dx, dy], sx, sy) { q[side + 'x'] = q.x + dx / sx; q[side + 'y'] = q.y + dy / sy; }

// Makes point i of a path 'smooth', 'corner' or 'sharp'. Handles it has stay as long as they are; handles it lacks
// reach a third of the way to the neighbouring points.
export function setPoint(path, i, type, sx, sy) {
  const { pts, closed } = path, q = pts[i], n = pts.length;
  if (type === 'sharp') { Object.assign(q, { ix: q.x, iy: q.y, ox: q.x, oy: q.y }); return; }
  const to = (j) => { const r = closed ? pts[(j + n) % n] : pts[j]; return r && r !== q ? [(r.x - q.x) * sx, (r.y - q.y) * sy] : null; };
  const prev = to(i - 1), next = to(i + 1), [a, b] = arms(q, sx, sy);
  let li = long(a), lo = long(b);
  if (type === 'corner') {
    if (li < NONE && prev) setArm(q, 'i', [prev[0] / 3, prev[1] / 3], sx, sy);
    if (lo < NONE && next) setArm(q, 'o', [next[0] / 3, next[1] / 3], sx, sy);
    if (li < NONE && !prev && lo < NONE && !next) { setArm(q, 'i', [-40, 0], sx, sy); setArm(q, 'o', [0, 40], sx, sy); }
    return;
  }
  // The line the handles lie on (pointing the way the path goes): from the handles it has, else from the neighbours.
  const unit = (v) => (v && long(v) > 1e-6 ? [v[0] / long(v), v[1] / long(v)] : null);
  const ua = li >= NONE ? unit(a) : null, ub = lo >= NONE ? unit(b) : null;
  const dir = unit(ua && ub ? [ub[0] - ua[0], ub[1] - ua[1]] : ub || (ua && [-ua[0], -ua[1]])) || (ub ? ub : null)
    || unit([(next || [0, 0])[0] - (prev || [0, 0])[0], (next || [0, 0])[1] - (prev || [0, 0])[1]]) || [1, 0];
  const had = li >= NONE ? li : lo >= NONE ? lo : 0;
  if (li < NONE) li = had || (prev ? long(prev) / 3 : next ? long(next) / 3 : 40);
  if (lo < NONE) lo = had || (next ? long(next) / 3 : prev ? long(prev) / 3 : 40);
  setArm(q, 'i', [-dir[0] * li, -dir[1] * li], sx, sy); setArm(q, 'o', [dir[0] * lo, dir[1] * lo], sx, sy);
}

// May the path be cut at point i? Not at an end of an open one.
export const canCut = (path, i) => path.closed || (i > 0 && i < path.pts.length - 1);

// Breaks path k at point i: a closed path opens there, an open one falls apart in two. The point is then there twice.
export function cutAt(paths, k, i) {
  const path = paths[k];
  if (!path || !canCut(path, i)) return false;
  const copy = (q) => ({ ...q }), bare = (q, side) => ({ ...q, [side + 'x']: q.x, [side + 'y']: q.y });
  if (path.closed) {
    const round = [...path.pts.slice(i), ...path.pts.slice(0, i)].map(copy);
    paths[k] = { closed: false, pts: [bare(round[0], 'i'), ...round.slice(1), bare(round[0], 'o')] };
  } else paths.splice(k, 1, { closed: false, pts: [...path.pts.slice(0, i).map(copy), bare(path.pts[i], 'o')] }, { closed: false, pts: [bare(path.pts[i], 'i'), ...path.pts.slice(i + 1).map(copy)] });
  return true;
}

// Takes point i of path k away; true when the path went with it.
export function removeAt(paths, k, i) {
  const path = paths[k];
  if (!path?.pts[i]) return false;
  path.pts.splice(i, 1);
  if (path.pts.length < 3) path.closed = false;
  if (path.pts.length) return false;
  paths.splice(k, 1);
  return true;
}

// The same path walked the other way.
const reversed = ({ closed, pts }) => ({ closed, pts: [...pts].reverse().map((q) => ({ x: q.x, y: q.y, ix: q.ox, iy: q.oy, ox: q.ix, oy: q.iy })) });
export const samePlace = (a, b, sx, sy) => Math.hypot((a.x - b.x) * sx, (a.y - b.y) * sy) < NONE;
// Two ends that lie on each other become one point, with the handle it came in by and the one it leaves by.
const welded = (into, from) => ({ ...into, ox: from.ox, oy: from.oy });

// Joins open path j to open path k: from the end of k at its start (head) or its finish, to the end of j at its start
// (jHead) or finish. Path k keeps the way it runs. Gives the number the joined path has afterwards.
export function joinEnds(paths, k, head, j, jHead, sx, sy) {
  const a = paths[k], other = paths[j];
  if (!a || !other || k === j || a.closed || other.closed) return k;
  const b = head === jHead ? reversed(other) : other, [first, second] = head ? [b.pts, a.pts] : [a.pts, b.pts];
  const end = first[first.length - 1], begin = second[0];
  const pts = samePlace(end, begin, sx, sy) ? [...first.slice(0, -1), welded(end, begin), ...second.slice(1)] : [...first, ...second];
  paths[k] = { closed: false, pts };
  paths.splice(j, 1);
  return j < k ? k - 1 : k;
}

// Closes a path. Ends that lie on each other become one point (as after a cut).
export function closeEnds(path, sx, sy) {
  const { pts } = path;
  if (path.closed) return false;
  if (pts.length > 3 && samePlace(pts[0], pts[pts.length - 1], sx, sy)) { const end = pts.pop(); pts[0] = { ...pts[0], ix: end.ix, iy: end.iy }; }
  if (pts.length < 3) return false;
  path.closed = true;
  return true;
}

export const drawNode = {
  // Its place in the library, said here and not in the shared lists (catalogue.js, studio/follow.js, studio/icons.js).
  topics: ['Charts and icons>svgin', 'Hair and lines'], after: ['curvestyle', 'curvetrim', 'textoncurve', 'rasterize'],
  icon: '<path d="M4 19c3-9 7-13 16-14"/><path d="M4 19l2-5 3 3z"/><circle cx="20" cy="5" r="1.5"/><path d="M11 9h5"/>',
  uses: ['an icon or a house that no rule makes, drawn over a picture', 'a path for words to run along or for a Follow Curve to fly down'],
  group: 'Curves', title: 'Draw', also: ['Pen', 'Pen tool', 'Bezier', 'Path', 'Vector drawing', 'Sketch', 'Polygon', 'Lasso', 'Shape by hand', 'Illustrator'],
  help: 'Curves you draw yourself. Select the node and draw on the canvas: a click adds a sharp point, a drag a smooth one, a click on the first point closes the path, ' +
    'Shift + click or Esc begins a new one. Click an end of an open line to go on from there; while drawing, click an end of another line to join the two. Click a point to choose its kind here in the parameters: smooth (handles in one line), corner (each handle on its own) or sharp (no handles); ' +
    'or cut the line there, or delete it (also the Delete key). Double-click or Alt + click swaps sharp and smooth, Alt + drag on a handle moves that one only. ' +
    'Closed paths are filled with "colour", open ones are a line of "width". The drawing is SVG path data in "path", in % of the canvas, so you can paste a path from another program.',
  gizmo: { kind: 'pen' },
  types: { out: 'curves' },
  params: {
    path: { v: '', text: true, code: true, dom: true, help: 'the drawing as SVG path data, x in % of the width of the canvas and y in % of its height. The pen on the canvas writes it' },
    colour: { v: [1.0, 1.0, 1.0], help: 'what closed paths are filled with, and the colour of the line of open ones' },
    width: { v: 3, min: 0, max: 100, soft: [0, 20], help: 'how thick an open path is drawn, in pixels of the canvas. A Curve Style after this gives closed paths a line as well' },
  },
  curves: { out: (c) => {
    const [w, h] = c.view, colour = [...c.colour('colour'), 1], paths = transform(parsePath(c.choice('path') || '').map((q) => ({ paths: [q] })), [w / 100, 0, 0, h / 100, 0, 0]);
    return paths.map((s) => (s.paths[0].closed ? { ...s, fill: colour, line: null, rule: 'nonzero' } : { ...s, fill: null, line: { colour, width: c.num('width'), cap: 'round', join: 'round' } }));
  } },
  out: { out: () => '  return vec4f(0.0);' }, // never asked for: curves do not reach a kernel
};
