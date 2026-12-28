// bbops live — the neighbour grid: which points are near a place. A block for nodes that let points feel each other
// (holdsheet.js: pieces of a skin that bump into each other; pointrelax.js: points that keep their distance).
//
// Space is cut into cells as large as the distance a node looks over. Every point writes its number in the cell it is in,
// and a point that wants its neighbours reads the 27 cells around it. The cells have no end, so they are folded into a
// square sheet: cell (x, y, z) lies at (x + 73 z, y + 151 z), wrapped around. The 27 cells around a place never fold onto
// each other, so no neighbour is met twice, and a flat layer of points lies in the sheet as it lies in space.
//
// A cell keeps the SLOTS lowest numbers of the points in it, one layer each. The first layer draws every point as one
// pixel with its number as the depth, so the lowest wins. Every next layer draws only the points with a higher number
// than the layer before holds there. That is the same on WebGPU and WebGL2 and in whatever order the points are drawn:
// no sums, and nothing that depends on who came first. A cell with more points than SLOTS leaves out the highest numbers.
//
//   const near = nearGrid({ key: 'n', count: 'points', side, size: (c) => text, place: (c, i) => text });
//   near.steps(c)     the passes that fill the layers, for the list of steps of a node that holds a result
//   near.each(c, me, (j) => text)   kernel text: for every point j (an i32) near the place "me" (a vec3f) ...
//
// size: the width of a cell, kernel text (an f32). place: where point i (an i32) is, kernel text of a vec4f with w below
// -0.5 for no point. flat: (c) => true when all points have the same z: only the 9 cells of that layer are read. Both are asked for in the passes of the layers and in the kernel that reads, and must say c.read()
// for the grids they read. The layers are the grids key0, key1, ... of the node.

export const SLOTS = 4;
// For a room of at most this many points the layers are not drawn one by one but gathered: every cell looks at every
// point, in the order of their numbers, and keeps the first ones that lie in it, four layers a pass. The same numbers in
// the same layers as drawing them, in two passes instead of eight (a phone pays for every pass more than for the work in
// it): 64 x 64 cells and 1024 points are four million looks a pass, a fraction of a millisecond even on a phone.
export const GATHER_MOST = 1024;

// How wide the sheet is for so many points: a power of two with at least two cells a point.
export const sideFor = (points) => Math.min(2048, Math.max(64, 2 ** Math.ceil(Math.log2(Math.sqrt(2 * Math.max(points, 1))))));

export function nearGrid({ key = 'n', count = 'points', slots = SLOTS, side, size, place, flat = () => false }) {
  const sideOf = (c) => (typeof side === 'function' ? side(c) : side);
  // The cell of a place, and where a cell lies in the sheet.
  const cellOf = (c) => c.fn(key + 'cell', 'vec3i', () => '  return vec3i(clamp(floor(at / max(size, 0.000001)), vec3f(-8000.0), vec3f(8000.0)));', ', at: vec3f, size: f32');
  const spotOf = (c) => c.fn(key + 'spot', 'vec2i', () => `  return vec2i(i32(u32(v.x + 73 * v.z + 1048576) % ${sideOf(c)}u), i32(u32(v.y + 151 * v.z + 2097152) % ${sideOf(c)}u));`, ', v: vec3i');
  const layer = (c, k) => { c.read(`${c.grid}_${key}${k}`); return `${c.grid}_${key}${k}Raw`; };
  // Layer k: of the points in a cell with a higher number than layer k - 1 holds, the lowest.
  const fill = (c, k) => `  var s: Splat;
  s.col = vec4f(f32(i) + 1.0, 0.0, 0.0, 1.0);
  s.fw = 1.0;
  let here: vec4f = ${place(c, 'i32(i)')};
  let spot: vec2i = ${spotOf(c)}(vec2f(0.0), ${cellOf(c)}(vec2f(0.0), here.xyz, ${size(c)}));
  var there: bool = here.w > -0.5;
${k ? `  let before: f32 = ${layer(c, k - 1)}(spot).x;
  if (before < 0.5 || f32(i) + 0.5 < before) { there = false; }
` : ''}  s.pos = vec4f((vec2f(spot) + 0.5 + corner * 0.4999) / ${sideOf(c)}.0, select(0.0, 1.0, there), (f32(i) + 0.5) / f32(${c.many(count)}));
  return s;`;
  // The number of the point in a layer of a cell, or -1.
  const who = (c) => c.fn(key + 'who', 'i32', () => `${Array.from({ length: slots - 1 }, (_, k) => `  if (k == ${k}) { return i32(${layer(c, k)}(spot).x + 0.5) - 1; }\n`).join('')}  return i32(${layer(c, slots - 1)}(spot).x + 0.5) - 1;`, ', spot: vec2i, k: i32');
  // Layers "from" to "from" + 3 (as far as there are): the first points of the cell, in the order of their numbers.
  const gather = (c, from, many) => `${Array.from({ length: many - 1 }, (_, k) => `  more${k + 1} = vec4f(0.0);\n`).join('')}  var got: vec4f = vec4f(0.0);
  var seen: i32 = 0;
  let nearMany: i32 = i32(${c.many(count)});
  for (var nearI: i32 = 0; nearI < nearMany; nearI++) {
    let here: vec4f = ${place(c, 'nearI')};
    if (!(here.w > -0.5)) { continue; }
    let spot: vec2i = ${spotOf(c)}(vec2f(0.0), ${cellOf(c)}(vec2f(0.0), here.xyz, ${size(c)}));
    if (spot.x != c.x || spot.y != c.y) { continue; }
    let s: i32 = seen - ${from};
    let it: vec4f = vec4f(f32(nearI) + 1.0, 0.0, 0.0, 1.0);
${Array.from({ length: many }, (_, k) => `    if (s == ${k}) { ${k ? `more${k} = it;` : 'got = it;'}${k === many - 1 ? ' break;' : ''} }\n`).join('')}    seen++;
  }
  return got;`;
  const gathered = (c) => c.room(count) <= GATHER_MOST;
  return {
    slots,
    steps: (c) => (gathered(c) ? Array.from({ length: Math.ceil(slots / 4) }, (_, g) => {
      const from = g * 4, many = Math.min(4, slots - from);
      return { to: key + from, also: Array.from({ length: many - 1 }, (_, k) => key + (from + k + 1)), prec: 'f32', size: [sideOf(c), sideOf(c)], body: (c2) => gather(c2, from, many) };
    }) : Array.from({ length: slots }, (_, k) => ({ to: key + k, prec: 'f32', size: [sideOf(c), sideOf(c)], count, blend: () => 'nearest', splat: (c2) => fill(c2, k), frag: () => '  return col;' }))),
    // For every point near "me": the text that body(j) gives, with j the name of an i32. The body may say "continue".
    each: (c, me, body, j = 'j') => { const cells = flat(c) ? 9 : 27; return `  { let nearBase: vec3i = ${cellOf(c)}(vec2f(0.0), ${me}, ${size(c)});
    var nearGone: bool = false;
    for (var nearK: i32 = 0; nearK < ${cells * slots}; nearK++) {
      let nearSlot: i32 = nearK % ${slots};
      if (nearSlot == 0) { nearGone = false; }
      if (nearGone) { continue; }
      let nearCell: i32 = nearK / ${slots};
      let nearSpot: vec2i = ${spotOf(c)}(vec2f(0.0), nearBase + vec3i(nearCell % 3 - 1, (nearCell / 3) % 3 - 1, ${cells > 9 ? 'nearCell / 9 - 1' : '0'}));
      let ${j}: i32 = ${who(c)}(vec2f(0.0), nearSpot, nearSlot);
      if (${j} < 0) { nearGone = true; continue; }
${body(j)}
    } }
`; },
    // The same over a square of cells in the plane, "span" (kernel text of an i32) cells on each side of the cell of "me",
    // for a node that looks further than one cell: the cells stay small, so a cell keeps room for the points in it. A cell
    // further than "far" (kernel text of an f32, in the units of the places) from "me" is passed over.
    within: (c, me, span, far, body, j = 'j') => `  { let nearBase: vec3i = ${cellOf(c)}(vec2f(0.0), ${me}, ${size(c)});
    let nearSpan: i32 = clamp(${span}, 0, ${sideOf(c) / 2 - 1});
    let nearSize: f32 = max(${size(c)}, 0.000001);
    let nearIn: vec2f = (${me}).xy / nearSize - vec2f(nearBase.xy);
    for (var nearY: i32 = -nearSpan; nearY <= nearSpan; nearY++) {
      for (var nearX: i32 = -nearSpan; nearX <= nearSpan; nearX++) {
        let nearOff: vec2f = max(vec2f(f32(nearX), f32(nearY)) - nearIn, nearIn - vec2f(f32(nearX + 1), f32(nearY + 1)));
        if (length(max(nearOff, vec2f(0.0))) * nearSize > ${far}) { continue; }
        let nearSpot: vec2i = ${spotOf(c)}(vec2f(0.0), nearBase + vec3i(nearX, nearY, 0));
        for (var nearSlot: i32 = 0; nearSlot < ${slots}; nearSlot++) {
          let ${j}: i32 = ${who(c)}(vec2f(0.0), nearSpot, nearSlot);
          if (${j} < 0) { break; }
${body(j)}
        }
      }
    } }
`,
  };
}
