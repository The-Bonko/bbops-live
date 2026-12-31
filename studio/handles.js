// bbops live studio: what a drag on a side of a shape does to its size and its middle (studio/gizmo.js draws the handles).
//
// A shape lies in a frame: a middle and half a size along each of its own axes (two on the canvas, three in space). A
// handle is a side of that frame, named by which way it points along each axis (-1, 0 or 1): the right side of a flat
// shape is [1, 0], its top right corner [1, -1], the front face of a box in space [0, 0, 1]. Nothing here knows of a
// Shape, a Box or a Shape 3D: a kind of gizmo says which parameters its size and middle are (and the modelling mode can
// use the same sums).
//
// The rules (design round "vormen vervormen", 28 Dec 2026, B said yes to A-P):
//   a drag moves one side: the side across stays where it is, so the size changes and the middle moves half as far
//   both (Alt)  both sides from the middle: the middle stays
//   keep (Shift) the proportions stay: on a side the other axes grow as much around their middle, on a corner the
//               larger of the two wins
//   step (Ctrl) the size in steps (of 5 % of the canvas height)
//   magnet      on a corner, without keep or step: a width and a height within a few pixels of each other become equal
//               (a square, a circle): `equal` says so
//   middle      false when the middle cannot be written (a wire or a Drive moves it): then a drag is always from the middle
//   exact       a number typed while the side is held (and Enter): the size along the first axis of the side, exactly

// A side by its name on the canvas: e(ast) is to the right, s(outh) down, as the screen has it.
export const SIDES = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] };
// What a cursor says for a side of a flat shape that is turned by t degrees.
export function cursorOf(side, t = 0) {
  const a = ((Math.atan2(side[1], side[0]) * 180) / Math.PI + t + 360) % 180;
  return a < 22.5 || a >= 157.5 ? 'ew-resize' : a < 67.5 ? 'nwse-resize' : a < 112.5 ? 'ns-resize' : 'nesw-resize';
}

// half: half the size along every axis; side: the side in the hand; d: how far the pointer moved since the press, along
// every axis (in the units of half); unit: how many of those units one step of the parameter is (the step is in it).
// Gives full (the whole size along every axis), shift (how far the middle moves along every axis), equal and both
// (whether it went from the middle after all).
export function resize({ half, side, d, both = false, keep = false, step = 0, unit = 1, magnet = 0, middle = true, exact = null }) {
  const n = half.length, on = side.map((s) => s !== 0), mid = both || !middle, first = on.indexOf(true);
  const full = half.map((h, i) => (on[i] ? Math.max(0, 2 * h + (mid ? 2 : 1) * side[i] * d[i]) : 2 * h));
  let equal = false;
  if (exact !== null && first >= 0) { full[first] = Math.max(0, exact * unit); for (let i = 0; i < n; i++) if (i !== first) full[i] = 2 * half[i]; step = 0; magnet = 0; }
  if (keep) {
    // the factor of the side (or the larger of a corner; of the number typed), for every axis
    const ks = half.map((h, i) => ((exact !== null ? i === first : on[i]) && h > 1e-9 ? full[i] / (2 * h) : null)).filter((k) => k !== null);
    const k = ks.length ? Math.max(...ks) : 1;
    for (let i = 0; i < n; i++) full[i] = 2 * half[i] * k;
  }
  if (step > 0 && keep) {
    // proportions kept: the largest side goes to the step, the others with it (each on its own would change the proportions)
    const big = full.reduce((b, f, i) => (f > full[b] ? i : b), 0), to = Math.max(0, Math.round(full[big] / unit / step) * step * unit);
    const r = full[big] > 0 ? to / full[big] : 0;
    for (let i = 0; i < n; i++) full[i] *= r;
  } else if (step > 0) for (let i = 0; i < n; i++) if (on[i]) full[i] = Math.max(0, Math.round(full[i] / unit / step) * step * unit);
  if (magnet > 0 && !keep && !step && n === 2 && on[0] && on[1] && Math.abs(full[0] - full[1]) < magnet) {
    const m = (full[0] + full[1]) / 2; full[0] = full[1] = m; equal = true;
  }
  // the side across stays where it was: the middle moves half of what the size grew, towards the side in the hand
  const shift = full.map((f, i) => (mid || !on[i] ? 0 : (side[i] * (f - 2 * half[i])) / 2));
  return { full, shift, equal, both: mid };
}

// The rim of a circle or an ellipse: the size grows as the pointer goes away from the middle, measured in the ellipse's
// own proportions, so an ellipse keeps them and the middle stays. from, to: the pointer at the press and now, along the
// axes, from the middle.
export function rim({ half, from, to, step = 0, unit = 1, magnet = 0, exact = null }) {
  const r = (q) => Math.hypot(...q.map((v, i) => v / Math.max(half[i], 1e-9)));
  const k = exact !== null ? Math.max(0, exact * unit) / Math.max(2 * half[0], 1e-9) : r(to) / Math.max(r(from), 1e-9);
  if (exact !== null) { step = 0; magnet = 0; }
  const full = half.map((h) => 2 * h * k);
  let equal = false;
  if (step > 0) { const big = Math.max(...full), s = Math.max(0, Math.round(big / unit / step) * step * unit) / Math.max(big, 1e-9); for (let i = 0; i < full.length; i++) full[i] *= s; }
  else if (magnet > 0 && full.length === 2 && Math.abs(full[0] - full[1]) < magnet) { const m = Math.max(full[0], full[1]); full[0] = full[1] = m; equal = true; }
  return { full, shift: full.map(() => 0), equal, both: true };
}

// A move that Shift keeps to one axis: the larger of the two moves wins, the other stays where it was.
export const lockAxis = (d) => (Math.abs(d[0]) >= Math.abs(d[1]) ? [d[0], 0] : [0, d[1]]);
// A number in steps.
export const inSteps = (v, step = 5) => Math.round(v / step) * step;
// The note at the cursor while a side is dragged: what changes, by how much, and what the keys do.
export function label(names, values, how = {}, unit = ' %') {
  const fmt = (v) => (Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  const main = names.map((k, i) => `${k} ${fmt(values[i])}${unit}`).join(' × ');
  return main + (how.equal ? '  =' : '') + (how.note ? `  · ${how.note}` : '');
}
