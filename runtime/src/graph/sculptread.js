// bbops live — the clay of a Sculpt on bricks, as the page read it back once (core/sculpts.js readClay), at a place in
// space: for the brush ring of the workspace (studio/modelspace.js), which otherwise only knows the adds and carves.
//
// Space as in studio/modelparts.js: % of the canvas height from the middle, x right, y down, z towards you.

import { BRICK, SPAN, TILE } from './sculptbricks.js';

// A function Q -> the distance to the clay (in the same %), or null where no brick is kept (the volume that goes in is
// the clay there, as it was before the strokes).
export function clayReader(r) {
  if (!r) return null;
  const { n, B, cols, lo, size, aspect, unit, index, atlas } = r;
  const cell = (s, x, y, z) => {
    const tx = (s % cols) * TILE + (z % 3) * SPAN + x, ty = Math.floor(s / cols) * TILE + Math.floor(z / 3) * SPAN + y;
    if (tx >= atlas.w || ty >= atlas.h) return NaN;
    return atlas.data[(ty * atlas.w + tx) * 4];
  };
  return (Q) => {
    const p = [Q[0] + 50 * aspect, Q[1] + 50, Q[2]], g = p.map((v, k) => ((v - lo[k]) / size[k]) * n);
    if (g.some((v) => v < 0 || v > n)) return null;
    const b = g.map((v) => Math.min(B - 1, Math.max(0, Math.floor(v / BRICK))));
    const s = index[((b[2] * B + b[1]) * B + b[0]) * 4];
    if (!(s > 0.5)) return null;
    const slot = Math.round(s), f = g.map((v, k) => Math.min(v - b[k] * BRICK, BRICK - 0.001)), i = f.map(Math.floor), t = f.map((v, k) => v - i[k]);
    let d = 0;
    for (let c = 0; c < 8; c++) {
      const o = [c & 1, (c >> 1) & 1, (c >> 2) & 1], w = o.reduce((a, on, k) => a * (on ? t[k] : 1 - t[k]), 1);
      if (w) d += w * cell(slot, i[0] + o[0], i[1] + o[1], i[2] + o[2]);
    }
    return Number.isFinite(d) ? d / unit : null;
  };
}
