// bbops live — the box a stored volume lies in, for the nodes that keep one (volume.js) and those that look for one (rays.js).

export const UNIT = '(0.01 * U.grid.y)'; // 1% of the height of the canvas, in cells
// Where the box of a stored volume is, in cells: "size", and its corner "lo". Its sliders take no wire, so every
// kernel that reads the box can work it out from the numbers alone.
export const boxOf = (c) => `  let size: vec3f = vec3f(U.grid * vec2f(max(U.${c.id}_width, 1.0), max(U.${c.id}_height, 1.0)) * 0.01, max(U.${c.id}_depth, 1.0) * ${UNIT});
  let lo: vec3f = vec3f(U.grid * 0.5, 0.0) - size * 0.5;
`;
