// bbops live — Point Measure: where a set of points is, as numbers. The brother of Volume Measure.
//
// The box around all points that are there (with their size, or only their middles), worked out afresh every picture
// in two rounds: PARTS cells each take every PARTS-th point, and one cell takes those together. Its numbers go into a
// slider: a second Text that stands beside the real width of the first, also when its words come from data.

const PARTS = 256;

export const pointMeasureNode = {
  group: 'Points', title: 'Point Measure', also: ['Bounds', 'Bounding box', 'Bound', 'Measure', 'Extent', 'Size of points', 'Width of text', 'Text width', 'Count', 'Centroid', 'Middle'],
  help: 'Where a set of points is, as numbers: the box around them ("low" is its left top corner, "high" the right bottom one, "middle" its middle, all three 0 to 1 over the canvas as a Pointer gives a place), its "width" and "height" in pixels, and how many points there are. ' +
    'Wire them into sliders: a second Text beside the real width of the first (wire "high" into its place, with a range of 0 to 100), a frame that grows with the words, a camera that keeps everything in view. ' +
    '"by: size" counts each point with its size, so the box holds the letters and not only their middles.',
  in: [{ name: 'points', type: 'points', help: 'the points to measure: the letters of a Text, copies, the points of a block' }],
  types: { middle: 'vector', low: 'vector', high: 'vector', width: 'value', height: 'value', count: 'value' },
  params: {
    by: { v: 'size', choice: ['size', 'middles'], help: '"size": the box holds every point with its size (half of it on each side). "middles": only the middles of the points' },
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: [
      // Cells 2k and 2k + 1: the lowest x and y and the number, and the highest x and y, of every PARTS-th point from k.
      { to: 'p', size: [PARTS * 2, 1], body: (c) => `  let k: i32 = c.x / 2;
  let n: i32 = i32(${c.many('points')});
  var lo: vec2f = vec2f(1e9);
  var hi: vec2f = vec2f(-1e9);
  var many: f32 = 0.0;
  for (var j: i32 = k; j < n; j = j + ${PARTS}) {
    let q: Point = ${c.pts('points')}(u32(j));
    if (q.size <= 0.0 || q.life < 0.0) { continue; }
    let r: f32 = ${c.choice('by') === 'size' ? 'q.size * 0.5' : '0.0'};
    lo = min(lo, q.pos.xy - vec2f(r));
    hi = max(hi, q.pos.xy + vec2f(r));
    many = many + 1.0;
  }
  if ((c.x & 1) == 0) { return vec4f(lo, many, 0.0); }
  return vec4f(hi, 0.0, 0.0);` },
      // Cell 0: the lowest x and y and the number of all of them; cell 1: the highest x and y.
      { to: '', size: [2, 1], body: (c) => { c.read(c.grid + '_p'); return `  var lo: vec2f = vec2f(1e9);
  var hi: vec2f = vec2f(-1e9);
  var many: f32 = 0.0;
  for (var k: i32 = 0; k < ${PARTS}; k++) {
    let a: vec4f = ${c.grid}_pRaw(vec2i(k * 2, 0));
    let b: vec4f = ${c.grid}_pRaw(vec2i(k * 2 + 1, 0));
    if (a.z < 0.5) { continue; }
    lo = min(lo, a.xy);
    hi = max(hi, b.xy);
    many = many + a.z;
  }
  if (many < 0.5) { lo = U.grid * 0.5; hi = U.grid * 0.5; }
  if (c.x == 0) { return vec4f(lo, many, 0.0); }
  return vec4f(hi, 0.0, 0.0);`; } },
    ],
  },
  out: Object.fromEntries(Object.entries({
    middle: 'vec4f((lo + hi) * 0.5 * U.cell / U.view, 0.0, 0.0)',
    low: 'vec4f(lo * U.cell / U.view, 0.0, 0.0)',
    high: 'vec4f(hi * U.cell / U.view, 0.0, 0.0)',
    width: 'vec4f((hi.x - lo.x) * U.cell)',
    height: 'vec4f((hi.y - lo.y) * U.cell)',
    count: 'vec4f(many)',
  }).map(([k, text]) => [k, (c) => { c.read(c.grid); return `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let lo: vec2f = a.xy;
  let hi: vec2f = ${c.grid}Raw(vec2i(1, 0)).xy;
  let many: f32 = a.z;
  return ${text};`; }])),
  uses: ['a frame that fits around a text, for a list or a camera', 'the middle or the width of a set of points for a slider'],
};
