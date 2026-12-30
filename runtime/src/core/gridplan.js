// bbops live — the plan of the grids, the same for both backends (webgpu.js, webgl2.js): how large each grid is, which
// grids a new size of the canvas makes again, what an allocation keeps, how much room a grid gets to grow, and how many
// corners a splat draws. The backends only make the textures. (Until 30 Dec 2026 each backend wrote these rules itself.)
import { finer, cellsOf } from './dialect.js';

// The size of a grid that is as large as the picture: half, one cell for two pixels each way; twice, finer than the picture.
export const fullOf = (g, w, h) => { if (g.half) return [Math.ceil(w / 2), Math.ceil(h / 2)]; const k = g.twice ? finer(w, h) : 1; return [w * k, h * k]; };
// The size of any grid: as large as the picture (full), a size of its own (points, a cell per button), or cells of the page.
export const gridSize = (g, w, h, fullW, fullH) => (g.full ? fullOf(g, fullW, fullH) : g.size ? g.size : cellsOf(g, w, h));
// How many textures a grid has: two when a pass both reads and writes it (twin), else one.
export const copiesOf = (g) => (g.twin ? 2 : 1);
// The grids that are as large as the picture and have another size now: [name, w, h] each.
export const refits = (specs, grids, rw, rh) => Object.entries(specs).flatMap(([name, g]) => {
  if (!g.full) return [];
  const [w, h] = fullOf(g, rw, rh);
  return grids[name].w === w && grids[name].h === h ? [] : [[name, w, h]];
});
// What an allocation does with grid "name": null, it stays as it is; else { old }, the grid made again, and old the grid
// whose numbers are copied into it from the left top corner (a grid of the page that only grows), or null.
// all: every grid again, empty. missing: only the grids that are not there. kept: a Set of names of grids of a size of their
// own that stay over a rewind (what they hold does not depend on the time, core/sculpts.js).
export function allocOf(name, g, grids, { all = false, missing = false, kept = null } = {}) {
  // A grid of a size of its own does not depend on the page: it keeps what it holds when the page grows.
  if (missing ? grids[name] : g.size && grids[name] && !all) return null;
  if (kept?.has(name) && g.size && grids[name]) return null;
  return { old: !all && !g.full && !g.size ? grids[name] || null : null };
}
// The room the grids get for a page of gridW by gridH cells, or null when the room they have is enough.
// exact: an offline render has one size and needs no room to grow. snug: a canvas with a format is larger or smaller
// than the screen, so some room, and more when it needs it. Else room for the whole screen: resizing then allocates nothing.
export function roomFor({ allocW, allocH, exact, snug }, gridW, gridH, cell, screen) {
  if (!(gridW > allocW || gridH > allocH)) return null;
  if (exact) return [Math.max(gridW, allocW), Math.max(gridH, allocH)];
  if (snug) return [Math.max(Math.ceil(gridW * (gridW > allocW ? 1.2 : 1)), allocW), Math.max(Math.ceil(gridH * (gridH > allocH ? 1.2 : 1)), allocH)];
  return [Math.max(gridW, allocW, Math.ceil(screen.width * 1.1 / cell) + 2), Math.max(gridH, allocH, Math.ceil(screen.height * 1.1 / cell) + 2)];
}
// The corners one splat draws: a triangle, rows of squares in one strip (cols, patchCorner in the kernels), or one square.
export const splatCorners = (p) => (p.tri ? 3 : p.cols ? p.cols[1] * (p.cols[0] * 2 + 4) : 4);
