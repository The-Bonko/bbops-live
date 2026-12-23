// bbops live — the box a stored volume lies in, for the nodes that keep one (volume.js) and those that look for one (rays.js).

export const UNIT = '(0.01 * U.grid.y)'; // 1% of the height of the canvas, in cells
// A length (or a push in pixels per second) that counts in % of the shorter side of the canvas when "unit" is on "%": the
// height of a wide canvas, the width of a phone in portrait, so a piece fitted to either looks the same on both. Only for nodes with that choice; on "pixels" the kernel is as before.
export const SHORT = '(0.01 * min(U.grid.x, U.grid.y))'; // 1% of the shorter side of the canvas, in cells
export const sized = (c, k) => (c.choice('unit') === '%' ? `(${c.u(k)} * U.cell * ${SHORT})` : c.u(k));
export const unitPct = (what) => ({ v: 'pixels', choice: ['pixels', '%'], help: `what ${what} counts in: pixels, or % of the shorter side of the canvas (the height of a wide one, the width of a phone in portrait), so it looks the same on every canvas (1 is about 11 pixels on a canvas of 1920 by 1080)` });
// Where the box of a stored volume is, in cells: "size", and its corner "lo". Its sliders take no wire, so every
// kernel that reads the box can work it out from the numbers alone.
export const boxOf = (c) => `  let size: vec3f = vec3f(U.grid * vec2f(max(U.${c.id}_width, 1.0), max(U.${c.id}_height, 1.0)) * 0.01, max(U.${c.id}_depth, 1.0) * ${UNIT});
  let lo: vec3f = vec3f(U.grid * 0.5, 0.0) - size * 0.5;
`;
