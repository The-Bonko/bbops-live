// bbops live — Auto Levels: a Remap on "levels" with "ends: auto" (fronts.js puts this engine in its place).
//
// It finds the darkest and the brightest of the picture by itself, on the video card, in a memory of 33 by 1 cells:
//
//   cells 1 to 32   each looks at one column of 32 places of the picture and keeps the lowest and the highest value
//   cell 0          the lowest and the highest of those 32 cells as they were a step before, and 1 in w once it has them
//
// So the range is one step late, always the same 1024 places and so the same to the last bit at every run. Before the
// first step has been worked out it stretches from 0 to 1, as a Levels by hand at its defaults.

const SIDE = 32;

// The lowest and the highest component of v that the type carries: a picture by its colour without its coverage.
const ends = (c, v) => ({
  color: [`min(min(${v}.r, ${v}.g), ${v}.b)`, `max(max(${v}.r, ${v}.g), ${v}.b)`],
  vector: [`min(${v}.x, ${v}.y)`, `max(${v}.x, ${v}.y)`],
})[c.typeOf('source')] || [`${v}.x`, `${v}.x`];

export const autoLevels = {
  hidden: true,
  group: 'Adjust', title: 'Levels',
  help: 'A Levels that finds its own black and white: the darkest and the brightest of the picture become 0 and 1, a step later, then bent with gamma.',
  in: [{ name: 'source', help: 'the values to stretch' }],
  types: { out: { from: 'source' } },
  params: {
    low: { v: 0, min: 0, max: 1, help: 'how far into the range that was found black begins' },
    high: { v: 1, min: 0, max: 1, help: 'how far into the range that was found white begins' },
    gamma: { v: 1, min: 0.1, max: 5, help: 'above 1 keeps only the peaks' },
  },
  state: {
    prec: 'f32', size: [SIDE + 1, 1],
    step: (c) => {
      const [lo, hi] = ends(c, 'v');
      const colour = c.typeOf('source') === 'color';
      return `  if (c.x == 0) {
    var lo: f32 = 3.0e38;
    var hi: f32 = -3.0e38;
    var seen: f32 = 0.0;
    // (numbers of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loops out)
    let n: i32 = min(${SIDE}, i32(U.view.x) + ${SIDE});
    for (var i: i32 = 1; i <= n; i++) {
      let s: vec4f = ${c.grid}Raw(vec2i(i, 0));
      if (s.w > 0.5) { lo = min(lo, s.x); hi = max(hi, s.y); seen = 1.0; }
    }
    return vec4f(lo, hi, 0.0, seen);
  }
  let col: f32 = f32(c.x - 1);
  var lo: f32 = 3.0e38;
  var hi: f32 = -3.0e38;
  var seen: f32 = 0.0;
  let n: i32 = min(${SIDE}, i32(U.view.x) + ${SIDE});
  for (var j: i32 = 0; j < n; j++) {
    let q: vec2f = vec2f((col + 0.5) / ${SIDE}.0, (f32(j) + 0.5) / ${SIDE}.0) * U.grid;
    let s: vec4f = ${c.in('source', 'q')};
${colour ? `    if (s.a < 0.01) { continue; }
    let v: vec4f = vec4f(s.rgb / s.a, 1.0);
` : '    let v: vec4f = s;\n'}    lo = min(lo, ${lo});
    hi = max(hi, ${hi});
    seen = 1.0;
  }
  return vec4f(lo, hi, 0.0, seen);`;
    },
  },
  out: { out: (c) => {
    const colour = c.typeOf('source') === 'color';
    return `  let s: vec4f = ${c.in('source')};
${colour ? '  let v: vec4f = vec4f(s.rgb / max(s.a, 0.0001), 1.0);\n' : '  let v: vec4f = s;\n'}  let m: vec4f = ${c.grid}Raw(vec2i(0));
  let found: vec2f = select(vec2f(0.0, 1.0), m.xy, m.w > 0.5);
  let lo: f32 = found.x + (found.y - found.x) * ${c.u('low')};
  let hi: f32 = found.x + (found.y - found.x) * ${c.u('high')};
  let t: vec4f = clamp((v - lo) / max(hi - lo, 0.0001), vec4f(0.0), vec4f(1.0));
  let r: vec4f = pow(t, vec4f(${c.u('gamma')}));
  return ${colour ? 'vec4f(r.rgb * s.a, s.a)' : 'r'};`;
  } },
};
