// bbops live — Shape to Sheet: any flat shape as a closed skin of points, for balloons and cushions.
//
// Two grids of points lie on top of each other, the front one first and the back one after it, row by row. A point outside
// the shape has size 0. A point near the edge is put on the edge, in both grids in the same place: there they are sewn
// together (Hold Together with "sides" on "two" sees that by the place). With an edge band of exactly one cell no point
// inside has a neighbour outside, so the skin is closed, and the outline follows the shape instead of the steps of the grid.

export const shapeSheetNode = {
  group: 'Points', title: 'Shape to Sheet', also: ['Balloon', 'Inflate', 'Pillow', 'Cushion', 'Puff', 'Foil', 'Inflatable', 'Skin', 'Closed sheet', 'Two sides', 'Letters to surface', '3D letters'],
  help: 'Makes a closed skin of points out of a flat shape: a front and a back that are sewn together along the edge. Wire a distance into it (a Mono to SDF behind a Text, or the "distance" of a Shape). ' +
    'Draw it with a Render Sheet with "sides" on "two". In a Points block, with a Hold Together on "sheet" and "sides" on "two", its "pressure" blows it up as a balloon. ' +
    '"round" gives it a thickness of its own: 0 is flat foil that wrinkles when it is blown up, 1 is a rounded body that does not.',
  uses: ['letters as foil balloons', 'a cushion out of a logo'],
  in: [{ name: 'distance', type: 'mono', label: 'distance', default: 'vec4f(1000000.0)', help: 'the shape, as the distance to its edge in pixels, below 0 inside' },
    { name: 'colour', type: 'color', help: 'a picture that gives every point its colour' }],
  types: { out: 'points' },
  params: {
    columns: { v: 160, min: 8, max: 512, step: 1, port: false, help: 'how many points are beside each other. More follows thin letters and small wrinkles better, and costs more' },
    rows: { v: 90, min: 8, max: 512, step: 1, port: false, help: 'how many points are below each other, on each side' },
    width: { v: 100, min: 1, max: 400, soft: [10, 100], help: 'the part of the canvas it looks at, in % of its width. A smaller part has finer points' },
    height: { v: 100, min: 1, max: 400, soft: [10, 100], help: 'the part of the canvas it looks at, in % of its height' },
    x: { v: 50, min: -50, max: 150, soft: [0, 100], help: 'the middle of that part, in % of the canvas width' },
    y: { v: 50, min: -50, max: 150, soft: [0, 100], help: 'the middle of that part, in % of the canvas height' },
    round: { v: 0, min: 0, max: 1, help: 'how round it is by itself: 0 is two flat sheets, 1 is a body with a round edge' },
    thick: { v: 6, min: 0.1, max: 100, soft: [1, 40], help: 'for "round": how far from the edge it goes on getting thicker, in % of the canvas height. For a circle with its own radius here it is a ball' },
  },
  count: (get) => Math.round(get('columns')) * Math.round(get('rows')) * 2,
  laid: (get) => Math.round(get('columns')),
  out: { out: (c) => {
    const far = c.fn('far', 'f32', () => `  return ${c.in('distance', 'p')}.x / U.cell;`);
    const way = c.fn('way', 'vec2f', () => `  let g: vec2f = vec2f(${far}(p + vec2f(1.0, 0.0)) - ${far}(p - vec2f(1.0, 0.0)), ${far}(p + vec2f(0.0, 1.0)) - ${far}(p - vec2f(0.0, 1.0)));
  return g / max(length(g), 0.0001);`);
    return `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 2.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 2.0);
  let k: f32 = f32(i);
  let row: f32 = floor((k + 0.5) / cols);
  let x: f32 = k - row * cols;
  let back: f32 = step(rows - 0.5, row);
  let y: f32 = row - back * rows;
  let box: vec2f = vec2f(${c.u('width')}, ${c.u('height')}) * 0.01 * U.grid;
  var at: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid + (vec2f(x, y) / (vec2f(cols, rows) - 1.0) - 0.5) * box;
  let cell: f32 = max(box.x / (cols - 1.0), box.y / (rows - 1.0));
  let d: f32 = ${far}(at);
  // (Two rows of nothing all around, so front and back never touch in the list and nothing looks past the edge.)
  let there: bool = d < 0.75 * cell && x > 1.5 && y > 1.5 && x < cols - 2.5 && y < rows - 2.5;
  if (!there) { return mkPoint(vec3f(at, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, k, 0.0); }
  let side: f32 = 1.0 - 2.0 * back;
  var out2: vec2f = ${way}(at);
  var z: f32 = 0.0;
  if (d > -0.25 * cell) {
    for (var t: i32 = 0; t < 3; t++) { at = at - ${way}(at) * ${far}(at); }
  } else {
    // Along a quarter of a circle from the edge up, with the points as far apart on it as they were.
    let wide: f32 = max(${c.u('thick')} * 0.01 * U.grid.y, 0.01);
    let turn: f32 = (1.0 - clamp(-d / wide, 0.0, 1.0)) * 1.5707963;
    let r: f32 = clamp(${c.u('round')}, 0.0, 1.0);
    at = at + out2 * max(-d - wide * (1.0 - sin(turn)), 0.0) * r * step(-d, wide);
    z = wide * cos(turn) * r + 0.02 * cell;
    out2 = out2 * sin(turn) * r;
  }
  var q: Point = mkPoint(vec3f(at, z * side), 0.0, vec3f(0.0), 0.0, ${c.wired('colour') ? c.in('colour', 'at') : 'vec4f(1.0)'}, cell * 0.5, 0.0, k, 0.0);
  q.nrm = vec3f(out2, side * sqrt(max(1.0 - dot(out2, out2), 0.0)));
  return q;`;
  } },
};
