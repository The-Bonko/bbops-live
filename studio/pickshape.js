// bbops live studio — which shape lies under a point of the picture, as plain sums (tested in Node: tools/pickshape.mjs).
//
// The studio picks a shape in the picture with Ctrl + click (Cmd + click on a Mac), the X mode and the menu of the
// picture (studio/gizmo.js shapesAt). gizmo.js knows where each shape is drawn; this file only says which of the shapes
// that a point falls in comes first, and which one a click on the same spot takes next. The modelling mode and the
// snapping of shapes use the same.
//
// A hit: { id, depth, area }. depth: how far along the ray of the eye the point meets it (a shape in space, as
// modelparts.js hitPart gives it), or null for a flat one (a Shape, a Text, an Image on the canvas: they lie in front of
// what is in space). area: how much of the picture its outline covers, in square pixels (the smaller of two flat ones
// that overlap is the one you can not reach otherwise).

// Is the point p inside the polygon pts (a list of [x, y])? Even-odd, so a hole in a ring counts as outside.
export function inPolygon(pts, [x, y]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi) inside = !inside;
  }
  return inside;
}

// The area of a polygon, in square pixels (its sign dropped).
export function areaOf(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return Math.abs(a) / 2;
}

// The hits in the order a click takes them: the flat ones first (smallest first), then those in space, nearest first.
export function ordered(hits) {
  const flat = hits.filter((h) => h.depth == null).sort((a, b) => (a.area ?? Infinity) - (b.area ?? Infinity));
  const deep = hits.filter((h) => h.depth != null).sort((a, b) => a.depth - b.depth);
  return [...flat, ...deep].map((h) => h.id);
}

// Which one a click takes: the first, or after a click on (nearly) the same spot that found the same shapes, the one
// after the one it took then (and round again). last: what the click before gave back ({ at, ids, id }) or null;
// near: how far in pixels the spot may lie from the last one. Gives { id, at, ids } (id null: nothing there).
export function nextPick(last, at, ids, near = 4) {
  if (!ids.length) return { id: null, at, ids };
  const same = last && last.id != null && Math.hypot(at[0] - last.at[0], at[1] - last.at[1]) <= near && last.ids.length === ids.length && last.ids.every((x, i) => x === ids[i]);
  const id = same ? ids[(ids.indexOf(last.id) + 1) % ids.length] : ids[0];
  return { id, at, ids };
}

// The modifier that picks with a click: Cmd on a Mac (where Ctrl + click is the right button), Ctrl elsewhere.
export const isMac = (nav = globalThis.navigator) => /Mac|iPhone|iPad/.test(nav?.platform || nav?.userAgent || '');
export const picks = (e, mac = isMac()) => (mac ? !!e.metaKey : !!e.ctrlKey) && !e.altKey && !e.shiftKey;
