// bbops live — Measure: how much of a field there is inside a box or a mask, as numbers. The brother of Point Measure.
//
// "80% of the wall is painted", "the smoke is nearly gone", "the picture is dark here": the effect itself becomes a number
// that a Director can win on, a Text can write and a slider can follow. It looks at the same 64 by 64 places inside the
// box at every step, in a memory of 65 by 1 cells (as Auto Levels does, autolevels.js):
//
//   cells 1 to 64   each looks at one column of 64 places and adds up its weight, its value, what is above "above" and
//                   its highest value
//   cell 0          the sums of those 64 cells as they were a step before
//
// So the numbers are one step late, always the same places and so the same to the last bit at every run, on both
// backends. A mask in "mask" weighs every place (0 leaves it out), so the box can be any shape.
import { LUMA } from '../core/colour.js';

const SIDE = 64;

// The number of a place that is measured: of a mono field its value, of a colour its brightness or its coverage.
const valueOf = (c, s) => (c.typeOf('source') !== 'color' ? `${s}.x`
  : c.choice('of') === 'coverage' ? `${s}.a` : `dot(${s}.rgb, ${LUMA})`);

export const fieldMeasureNode = {
  group: 'Utility', title: 'Measure', added: '2026-12-29', rule: 'verb',
  topics: ['Layout>pointmeasure'], after: ['text', 'director', 'compare'],
  also: ['Field Measure', 'Coverage', 'Covered', 'Percent covered', 'How much', 'Average', 'Mean', 'Brightness', 'Fill rate', 'Area', 'Amount', 'Analyze picture', 'Histogram', 'Goal', 'Progress', 'Win condition'],
  icon: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 14h16"/><path d="M8 18v-4M12 18v-4M16 18v-4"/>',
  uses: ['a game where the player wins once 80% of a wall is painted, or smoke has to be blown away until the logo shows', 'a museum screen whose music gets louder as the picture gets brighter, measured in one part of it'],
  help: 'How much of a field there is inside a box: "covered" is the part of it above "above" (0 to 1, 0.8 is 80%), "mean" the average value and "highest" the brightest place. ' +
    'Wire them into a Text ({a:0}% with a range of 0 to 100), the input of a Director ("play > won when a > 0.8"), or any slider. ' +
    'Of a colour it measures the brightness, or with "of: coverage" how much is covered at all (paint on an empty canvas). A mask in "mask" says which places count and how much, so the box can be the letters of a Text or any shape. ' +
    'It looks at the same 64 by 64 places every step, one step late, so it is the same at every run.',
  in: [
    { name: 'source', help: 'the field to measure: a painting, smoke, a mask, a picture' },
    { name: 'mask', type: 'mono', label: 'mask', default: 'vec4f(1.0)', help: 'which places count, and how much (0 leaves a place out); every place in the box when nothing is wired' },
  ],
  types: { covered: 'value', mean: 'value', highest: 'value' },
  params: {
    of: { v: 'brightness', choice: ['brightness', 'coverage'], help: 'a colour: measure its brightness, or how much it covers (its alpha). A mono field is measured as it is' },
    above: { v: 0.5, min: 0, max: 1, help: 'a place counts as covered when its value is above this' },
    left: { tab: 'Box', v: 0, min: 0, max: 100, help: 'the left of the box, in % of the canvas width' },
    top: { tab: 'Box', v: 0, min: 0, max: 100, help: 'the top of the box, in % of the canvas height' },
    right: { tab: 'Box', v: 100, min: 0, max: 100, help: 'the right of the box, in % of the canvas width' },
    bottom: { tab: 'Box', v: 100, min: 0, max: 100, help: 'the bottom of the box, in % of the canvas height' },
  },
  state: {
    prec: 'f32', size: [SIDE + 1, 1],
    step: (c) => `  // (numbers of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loops out)
  let n: i32 = min(${SIDE}, i32(U.view.x) + ${SIDE});
  if (c.x == 0) {
    var w: f32 = 0.0;
    var sum: f32 = 0.0;
    var cov: f32 = 0.0;
    var top: f32 = 0.0;
    for (var i: i32 = 1; i <= n; i++) {
      let s: vec4f = ${c.grid}Raw(vec2i(i, 0));
      w = w + s.x;
      sum = sum + s.y;
      cov = cov + s.z;
      top = max(top, s.w);
    }
    return vec4f(w, sum, cov, top);
  }
  let lo: vec2f = vec2f(${c.u('left')}, ${c.u('top')}) * 0.01;
  let hi: vec2f = vec2f(${c.u('right')}, ${c.u('bottom')}) * 0.01;
  let col: f32 = f32(c.x - 1);
  var w: f32 = 0.0;
  var sum: f32 = 0.0;
  var cov: f32 = 0.0;
  var top: f32 = 0.0;
  for (var j: i32 = 0; j < n; j++) {
    let f: vec2f = vec2f((col + 0.5) / ${SIDE}.0, (f32(j) + 0.5) / ${SIDE}.0);
    let q: vec2f = mix(lo, hi, f) * U.grid;
    let k: f32 = clamp(${c.in('mask', 'q')}.x, 0.0, 1.0);
    let s: vec4f = ${c.in('source', 'q')};
    let v: f32 = ${valueOf(c, 's')};
    w = w + k;
    sum = sum + k * v;
    cov = cov + k * select(0.0, 1.0, v > ${c.u('above')});
    if (k > 0.0) { top = max(top, v); }
  }
  return vec4f(w, sum, cov, top);`,
  },
  out: Object.fromEntries(Object.entries({
    covered: 'm.z / max(m.x, 0.0001)',
    mean: 'm.y / max(m.x, 0.0001)',
    highest: 'm.w',
  }).map(([k, text]) => [k, (c) => `  let m: vec4f = ${c.grid}Raw(vec2i(0));
  return vec4f(${text});`])),
};
