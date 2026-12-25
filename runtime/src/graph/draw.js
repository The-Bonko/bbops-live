// bbops live — Draw: curves you draw yourself, with a pen on the canvas of the studio.
//
// The drawing is kept as SVG path data in "path", with places in % of the canvas (x of its width, y of its height),
// so it stays where it was drawn at every size of the canvas, and a path from another program can be pasted in. Only
// M, C and Z are written (one anchor alone as a bend to itself); parsePath reads every command of SVG (curves/geometry.js).
//
// The pen (studio/gizmo.js, kind "pen") works on anchors: a click on the canvas adds a corner to the open path, a click
// on its first anchor closes it, Shift + click begins a new path. Dragging an anchor moves it, dragging its grip bends
// it (both sides together; Alt for one side), a double click on an anchor takes it away, on a grip makes it a corner
// again. anchorsOf and writePen turn the text into anchors and back.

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
    return { closed: closed && pts.length > 2, pts };
  });
}

export function writePen(paths) {
  return paths.filter((q) => q.pts.length).map(({ closed, pts }) => {
    const out = [`M ${r2(pts[0].x)} ${r2(pts[0].y)}`];
    const seg = (a, b) => out.push(`C ${r2(a.ox)} ${r2(a.oy)} ${r2(b.ix)} ${r2(b.iy)} ${r2(b.x)} ${r2(b.y)}`);
    for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i]);
    if (pts.length === 1) seg(pts[0], pts[0]);
    if (closed && pts.length > 2) { seg(pts[pts.length - 1], pts[0]); out.push('Z'); }
    return out.join(' ');
  }).join(' ');
}

export const drawNode = {
  // Its place in the library, said here and not in the shared lists (catalogue.js, studio/follow.js, studio/icons.js).
  topics: ['Charts and icons>svgin', 'Hair and lines'], after: ['curvestyle', 'curvetrim', 'textoncurve', 'rasterize'],
  icon: '<path d="M4 19c3-9 7-13 16-14"/><path d="M4 19l2-5 3 3z"/><circle cx="20" cy="5" r="1.5"/><path d="M11 9h5"/>',
  uses: ['an icon or a house that no rule makes, drawn over a picture', 'a path for words to run along or for a Follow Curve to fly down'],
  group: 'Curves', title: 'Draw', also: ['Pen', 'Pen tool', 'Bezier', 'Path', 'Vector drawing', 'Sketch', 'Polygon', 'Lasso', 'Shape by hand', 'Illustrator'],
  help: 'Curves you draw yourself. Select the node and draw on the canvas: a click adds a corner, a click on the first anchor closes the path, ' +
    'Shift + click begins a new one. Drag an anchor to move it and its round grip to bend it (Alt bends one side), double-click an anchor to take it away. ' +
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
