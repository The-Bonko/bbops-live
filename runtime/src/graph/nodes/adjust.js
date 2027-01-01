// bbops live — the node library, part "adjust, filter and combine". runtime/src/graph/nodes.js puts the parts together.

import { MATH, straight, covered, RAMP_STOPS, upTo, RAMP_WAYS, rampStops, HOUSE, RAMP_MAX, SPOT, TURN, DRIVE_IN, DRIVE, driven, falloffPlain, falloffOld, falloffNew, falloffDist, falloffDist3, BLEND, blurPass, UNREACHED, FIELD_AT } from '../nodekit.js';
import { EXPR_HELP, parseExpression } from '../expr.js';
import { EDGE, SMOOTH_EDGE, smoothAt } from '../smoothedge.js';
import { unnamed, inputNames } from '../codesliders.js';
import { codeBody } from '../codebody.js';
import { fromShadertoy } from '../shadertoy.js';
import { ON } from '../perpoint.js';
import { unitPct } from '../box.js';
import { LUMA } from '../../core/colour.js';
import { NONE, floodPass } from '../nodes.js'; // (used inside functions only: nodes.js is not done when this file loads)

// A Remap that moves a range, or one that does what Levels did (fronts.js).
const RANGE = { as: ['range'] }, LEVELS = { as: ['levels'] };
// Height Blend: how far b lies on top of a, from 0 to 1, by comparing their heights (the brightness of a picture).
const HEIGHT = { mode: ['height'] };
// Slope and Edge Detect read their input at places around every pixel. With "keep input" on the compiler puts a Cache in
// front of them (compile.js, keptInputs), so a long chain is worked out once per cell instead of once per read.
const KEPT_INPUT = (n) => ({ tab: 'Advanced', v: 'off', choice: ['off', 'full', 'fine'],
  help: `off reads the input ${n} times at every pixel, so a long chain in front is worked out ${n} times. "full" keeps it once in a grid of the canvas first (much quicker to build and run, a little softer); "fine" keeps it twice as sharp (four times the memory)` });
const heightOf = (c, k, v) => (c.typeOf(k) === 'color' ? `dot(${v}.rgb, ${LUMA})` : `${v}.x`);
function heightWhich(c, a, b) {
  const k = `clamp(${c.in('mask')}.x, 0.0, 1.0) * ${c.u('amount')}`;
  if (c.choice('mode') !== 'height') return k;
  const ha = heightOf(c, 'a', a || c.in('a')), hb = heightOf(c, 'b', b || c.in('b'));
  return `clamp((${hb} + ${c.u('offset')} - ${ha}) / max(1.0 - ${c.u('contrast')}, 0.0005) + 0.5, 0.0, 1.0) * ${k}`;
}

// What the code of a Kernel has around it, for the names and types it may use (codebody.js).
const KERNEL_AROUND = ['a', 'b', 'c', 'd'].map((n) => `fn ${n.toUpperCase()}(q: vec2f) -> vec4f {}\n`).join('') +
  'fn kernel(p: vec2f) -> vec4f {\nlet px: vec2f = p;\nlet t: f32 = 0.0;\nlet k1: f32 = 0.0;\nlet k2: f32 = 0.0;\nlet a: vec4f = vec4f(0.0);\nlet b: vec4f = vec4f(0.0);\nlet c: vec4f = vec4f(0.0);\nlet d: vec4f = vec4f(0.0);\n-> vec4f {';
// A Kernel whose code is Shadertoy GLSL (language: shadertoy, shadertoy.js): what it cannot carry over is said on the node.
function shadertoyCode(c) {
  const { code, not } = fromShadertoy(c.choice('code'));
  if (not.length) throw c.fail(`Shadertoy: ${not.slice(0, 4).map((n) => `line ${n.line}: ${n.what}`).join('; ')}${not.length > 4 ? ` and ${not.length - 4} more` : ''}`);
  return codeBody(code, c, { letter: 'n', around: KERNEL_AROUND, given: { U: 'U', p: 'vec2f' } });
}

// Where a Transform reads its input (at), by its "edges": as it is, wrapped around the canvas, or wrapped and faded into
// itself half a canvas further on along every seam, so a picture that does not tile repeats without one.

// Mono to SDF, the output "colour": inside the shape the colour that is wired in, outside it that colour at the nearest
// place of the edge, a little inside (Distance with a source colour, of Substance Designer). The flood already knows that
// place: the nearest cell inside ("cells"), or the nearest piece of the edge ("smooth"), in the second grid.
function nearestColour(c) {
  if (!c.wired('colour')) return '  return vec4f(0.0);';
  c.read(c.gridB);
  const smooth = c.choice('edge') === 'smooth';
  return `  if (${c.in('source')}.x > ${c.u('threshold')}) { return ${c.in('colour')}; }
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let me: vec2f = p / ${c.scale} - vec2f(0.5);
  let v: vec4f = ${c.gridB}Raw(clamp(vec2i(floor(p / ${c.scale})), vec2i(0), last));
  if (v.x < -100000.0) { return vec4f(0.0); }
${smooth ? `  let way: vec2f = v.zw - v.xy;
  let e: vec2f = v.xy + way * clamp(dot(me - v.xy, way) / max(dot(way, way), 0.0000001), 0.0, 1.0);
  let into: vec2f = (e - me) / max(length(e - me), 0.0001);
  // A little inside, and further in where that still misses the shape. A place that lies on the piece itself has no way
  // to it: then across the piece, either side.
  let across: vec2f = vec2f(-way.y, way.x) / max(length(way), 0.0001);
  var k: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < 3; j++) {
    var d: vec2f = into;
    if (j == 1) { d = across; }
    if (j == 2) { d = -across; }
    var found: bool = false;
    for (var i: i32 = 1; i <= 3; i++) {
      let q: vec2f = (e + d * f32(i) * 0.75 + vec2f(0.5)) * ${c.scale};
      if (${c.in('source', 'q')}.x > ${c.u('threshold')}) { k = ${c.in('colour', 'q')}; found = true; break; }
    }
    if (found) { break; }
  }
  return k;` : `  let q: vec2f = (v.xy + vec2f(0.5)) * ${c.scale};
  return ${c.in('colour', 'q')};`}`;
}


// Blend on "normals": the detail b bent along the relief a (reoriented normal mapping), as much as amount and mask say.
// Both are normals as a Height to Normal gives them, x and y from -1 to 1 and z towards you.
const NORMALS = (c) => `  let a: vec4f = ${c.in('a')};
  let b: vec4f = ${c.in('b')};
  let k: f32 = clamp(${c.in('mask')}.x, 0.0, 1.0) * ${c.u('amount')};
  let t: vec3f = a.xyz + vec3f(0.0, 0.0, 1.0);
  let u: vec3f = normalize(mix(vec3f(0.0, 0.0, 1.0), b.xyz, k)) * vec3f(-1.0, -1.0, 1.0);
  let n: vec3f = t * dot(t, u) / max(t.z, 0.0001) - u;
  return vec4f(normalize(n), max(a.w, b.w));`;

function EDGES(c, at) {
  const edges = c.choice('edges');
  if (edges !== 'wrap' && edges !== 'seamless') return `  return ${c.in('source', at)};`;
  const wrap = (q) => `${q} - floor((${q}) / U.grid) * U.grid`;
  if (edges === 'wrap') return `  let at: vec2f = ${at};\n  return ${c.in('source', wrap('at'))};`;
  return `  let at: vec2f = ${wrap(at)};
  let h: vec2f = U.grid * 0.5;
  let e: vec2f = max(U.grid * ${c.u('seam')}, vec2f(0.0001));
  let f: vec2f = vec2f(1.0) - smoothstep(vec2f(0.0), e, min(at, U.grid - at));
  let s0: vec4f = ${c.in('source', 'at')};
  let ax: vec2f = at + vec2f(h.x, 0.0);
  let s1: vec4f = ${c.in('source', wrap('ax'))};
  let ay: vec2f = at + vec2f(0.0, h.y);
  let s2: vec4f = ${c.in('source', wrap('ay'))};
  let axy: vec2f = at + h;
  let s3: vec4f = ${c.in('source', wrap('axy'))};
  return mix(mix(s0, s1, f.x), mix(s2, s3, f.x), f.y);`;
}

export const ADJUST = {
  math: {
    perPoint: {},
    movesIf: (p) => p.op === 'expression' && /(^|[^.\w])(t|time)(?!\w)/.test(String(p.expr ?? '')), // (an expression that reads the seconds: stillness.js)
    group: 'Adjust', title: 'Math', also: ['Modulo', 'Mod', 'Remainder', 'Arithmetic', 'Multiply', 'Add', 'Subtract', 'Divide', 'Min', 'Max', 'Pow', 'Power', 'Minimum', 'Maximum'],
    help: 'Combines two fields. With nothing wired into b it uses the number. "brighten" is a × (1 + b), "cut" is a × (1 − b), "mod" is what is left of a after the whole times b: with b = 3 a count runs 0, 1, 2, 0, 1, 2. Wire into c and d as well and the same operation goes on with them, so three Adds in a row are one.',
    in: [{ name: 'a', help: 'the first number or picture' }, { name: 'b', default: (c) => `vec4f(${c.u('value')})`, help: 'the number below when nothing is wired in' },
      { name: 'c', help: 'a third one, combined in the same way (optional)' }, { name: 'd', help: 'a fourth one (optional)' }],
    grow: { names: ['a', 'b', 'c', 'd'], min: 2 }, // the editor shows c once b is wired, d once c is
    types: { out: { widest: ['a', 'b', 'c', 'd'] } },
    params: {
      op: { v: 'multiply', choice: [...Object.keys(MATH), 'expression'], help: '"expression" mixes the inputs the way you write it, for example (a + c) * d' },
      expr: { show: { op: ['expression'] }, v: 'a + b * c', code: true, line: true, help: 'the inputs a to d, ' + EXPR_HELP },
      value: { v: 1, min: -5, max: 5, help: 'b, when nothing is wired into b' },
    },
    out: { out: (c) => {
      if (c.choice('op') === 'expression') {
        // Own text: the inputs it names, mixed as written (a mistake is an error on this node)
        const { code, uses, lib } = parseExpression(c.choice('expr'));
        for (const k of uses) if (k !== 'b' && !c.wired(k)) throw new Error('Math: "' + k + '" is in the expression but nothing is wired into ' + k);
        if (lib) { c.lib('wander'); c.lib('expr'); }
        return uses.map((k) => `  let ${k}: vec4f = ${c.in(k)};
`).join('') + `  return ${code};`;
      }
      const op = MATH[c.choice('op')] || MATH.multiply, more = ['c', 'd'].filter((k) => c.wired(k));
      if (!more.length) return `  let a: vec4f = ${c.in('a')};
  let b: vec4f = ${c.in('b')};
  return ${op};`;
      return `  var a: vec4f = ${c.in('a')};
  var b: vec4f = ${c.in('b')};
  var r: vec4f = ${op};
` + more.map((k) => `  a = r;
  b = ${c.in(k)};
  r = ${op};
`).join('') + '  return r;';
    } },
    uses: ['two masks multiplied', 'a number per point turned into seconds'],
  },
  // Since 25 December it is in the library as a Blend on "mix" (fronts.js): this is its engine, hidden.
  mix: {
    hidden: true,
    group: 'Combine', title: 'Mix', also: ['Lerp', 'Crossfade', 'Interpolate', 'Matte', 'Key'], help: 'Blends from a to b. "by" says how far, per place; without it the amount does.',
    in: [{ name: 'a', help: 'what you see at 0' }, { name: 'b', help: 'what you see at 1' }, { name: 'by', type: 'mono', default: (c) => `vec4f(${c.u('amount')})`, help: 'how far from a to b, per place; it takes the place of the amount' }],
    types: { out: { widest: ['a', 'b'] } },
    params: { amount: { v: 0.5, min: 0, max: 1, help: 'how far towards b, when nothing is wired into "by"' } },
    out: { out: (c) => `  return mix(${c.in('a')}, ${c.in('b')}, clamp(${c.in('by')}.x, 0.0, 1.0));` },
  },
  // Since 25 December it is in the library as a Remap on "levels" (fronts.js): this is its engine, hidden.
  levels: {
    hidden: true,
    perPoint: {},
    group: 'Adjust', title: 'Levels', help: 'Stretches the values between low and high to 0…1, then bends them with gamma. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source', help: 'the values to stretch' }],
    types: { out: { from: 'source' } },
    params: {
      low: { v: 0, min: 0, max: 1, help: 'this value becomes 0' },
      high: { v: 1, min: 0, max: 1, help: 'this value becomes 1' },
      gamma: { v: 1, min: 0.1, max: 5, help: 'above 1 keeps only the peaks' },
    },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let t: vec4f = clamp((v - ${c.u('low')}) / max(${c.u('high')} - ${c.u('low')}, 0.0001), vec4f(0.0), vec4f(1.0));
  let r: vec4f = pow(t, vec4f(${c.u('gamma')}));
  return ${covered(c, 's', 'r')};` },
  },
  tonemap: {
    group: 'Adjust', title: 'Tone Map', also: ['Tonemap', 'Filmic', 'ACES', 'Reinhard', 'Exposure', 'HDR', 'Highlights', 'Film curve'],
    help: 'Brings light that is brighter than white back into the picture, the way film does: bright parts roll off softly and keep their colour, where they would clip to flat white. Put it last, behind a Volume Render or a Shade and its Glow. ' +
      '"exposure" makes the whole picture brighter or darker first, in stops.',
    in: [{ name: 'source', type: 'color', help: 'the picture, with light that may be brighter than white' }],
    types: { out: 'color' },
    params: {
      exposure: { v: 0, min: -8, max: 8, soft: [-3, 3], help: 'brighter or darker before the curve, in stops: +1 is twice the light' },
      curve: { v: 'filmic', choice: ['filmic', 'soft', 'none'], help: '"filmic" has the contrast of film, with deep darks and a long shoulder; "soft" only bends the bright end and leaves the rest as it is; "none" is the exposure alone' },
      light: { v: 'screen', choice: ['screen', 'linear'], help: 'what the numbers of the picture are: "screen" bends them as they come; "linear" first turns them into real light and back again after the curve, for a Shade with "tone" on open' },
      white: { show: { curve: ['soft'] }, v: 4, min: 1, max: 64, soft: [1, 16], help: 'for "soft": how bright light has to be to come out white' },
    },
    out: { out: (c) => { const curve = c.choice('curve'), linear = c.choice('light') === 'linear'; if (linear) c.lib('linear'); return `  let s: vec4f = ${c.in('source')};
  // (the light as it is seen, over black: a glow has much light and little coverage, and that light is what clips)
  let x: vec3f = ${linear ? 'toLight(s.rgb)' : 'max(s.rgb, vec3f(0.0))'} * exp2(${c.u('exposure')});
${curve === 'filmic' && linear ? '  let y: vec3f = filmCurve(x);' : curve === 'filmic' ? '  let y: vec3f = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));' : curve === 'soft' ? `  let w: f32 = max(${c.u('white')}, 1.0);
  let y: vec3f = clamp(x * (1.0 + x / (w * w)) / (1.0 + x), vec3f(0.0), vec3f(1.0));` : '  let y: vec3f = x;'}
  return vec4f(${linear ? 'toScreen(y)' : 'y'}, s.a);`; } },
    uses: ['bright fire without white spots', 'a whole scene with light, made soft at the top'],
  },
  ramp: {
    group: 'Adjust', title: 'Colour ramp', panel: 'ramp',
    hidden: true, // older graphs keep it; a new one is the Ramp node (rampgen)
    help: 'Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them. ' +
      'Click the bar to add a colour, drag a stop to move it. "interpolation" says how one colour goes over into the next; a stop can have its own way to the next one.',
    in: [{ name: 'source', type: 'mono' }],
    types: { out: 'color' },
    params: {
      ...RAMP_STOPS,
      // The stops as plain numbers: what the bar in the studio writes.
      stops: { tab: 'Numbers', v: '2', choice: upTo(2, 8), count: [2, 8], help: 'how many colours' },
      low: { tab: 'Numbers', v: [0.0, 0.0, 0.0], help: 'the colour at 0' },
      colour1: { tab: 'Numbers', v: [0.5, 0.2, 0.3], help: 'a colour in between (3 stops or more)' },
      at1: { tab: 'Numbers', v: 0.33, min: 0, max: 1, help: 'where that colour sits' },
      colour2: { tab: 'Numbers', v: [0.9, 0.4, 0.2], help: 'a second colour in between (4 stops or more)' },
      at2: { tab: 'Numbers', v: 0.66, min: 0, max: 1, help: 'where it sits' },
      colour3: { tab: 'Numbers', v: [1.0, 0.8, 0.4], help: 'a third colour in between (5 stops)' },
      at3: { tab: 'Numbers', v: 0.85, min: 0, max: 1, help: 'where it sits' },
      high: { tab: 'Numbers', v: [1.0, 0.62, 0.3], help: 'the colour at 1' },
      // More colours in between: they only exist with that many stops, so a
      // ramp of five or fewer is the kernel it always was.
      colour4: { tab: 'Numbers', when: { stops: ['6', '7', '8'] }, v: [1.0, 0.9, 0.6], help: 'a fourth colour in between (6 stops or more)' },
      at4: { tab: 'Numbers', when: { stops: ['6', '7', '8'] }, v: 0.9, min: 0, max: 1, help: 'where it sits' },
      colour5: { tab: 'Numbers', when: { stops: ['7', '8'] }, v: [1.0, 0.95, 0.8], help: 'a fifth colour in between (7 stops or more)' },
      at5: { tab: 'Numbers', when: { stops: ['7', '8'] }, v: 0.94, min: 0, max: 1, help: 'where it sits' },
      colour6: { tab: 'Numbers', when: { stops: ['8'] }, v: [1.0, 1.0, 0.9], help: 'a sixth colour in between (8 stops)' },
      at6: { tab: 'Numbers', when: { stops: ['8'] }, v: 0.97, min: 0, max: 1, help: 'where it sits' },
      // The first and the last stop away from 0 and 1: the bar sets "ends" when one of them is moved.
      ends: { hidden: true, v: 'fixed', choice: ['fixed', 'free'] },
      at0: { tab: 'Numbers', when: { ends: ['free'] }, late: true, v: 0, min: 0, max: 1, help: 'where the first colour sits' },
      atHigh: { tab: 'Numbers', when: { ends: ['free'] }, late: true, v: 1, min: 0, max: 1, help: 'where the last colour sits' },
      // How each stop goes over into the next one; "auto" follows "interpolation".
      // The bar in the studio writes these (the choice under the picked stop).
      ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => ['ease' + i, { hidden: true, v: 'auto', choice: ['auto', ...RAMP_WAYS] }])),
    },
    out: { out: (c) => rampStops(c, `clamp(${c.in('source')}.x, 0.0, 1.0)`, '', c.choice('ends') === 'free') + '  return vec4f(col, 1.0);' },
  },
  rampgen: {
    perPoint: { on: 'row', to: 'colour', fresh: true },
    group: 'Generate', title: 'Ramp', panel: 'ramp', gizmo: { kind: 'ramp' },
    fresh: { low: HOUSE.ink, high: HOUSE.lime },
    also: ['Gradient', 'Colour ramp', 'Color ramp', 'Palette', 'Colour per point', 'Color per point', 'Swatches', 'Gradient map', 'Mono to RGB', 'Mono to Color', 'Colorize', 'Curve', 'Response curve', 'Lookup curve', 'Value curve', 'Curve Mapper'],
    help: 'One ramp, as a picture or as a map. With nothing wired in it draws a shape ("type": linear, radial, angular, square or mirrored) through the stops of the bar. ' +
      'With a Mono wired into "source" it maps that picture through the same stops instead: 0 is the left end of the bar, 1 the right end. That is the way from Mono to Color. ' +
      '"output" says what comes out: Color (RGBA: every stop has a colour and an alpha) or Mono (the brightness of the stops). Every stop can have its own way to the next one. Click the bar to add a stop, drag a stop to move it; before the first and after the last one the colour holds.',
    in: [{ name: 'source', type: 'mono', help: 'optional: a picture to map through the ramp, instead of a shape' }],
    types: { out: { param: 'output' } },
    params: {
      type: { free: 'source', v: 'linear', choice: ['linear', 'radial', 'angular', 'square', 'mirrored'], help: 'the shape of the ramp: across, outward from the centre, around the centre, outward as a square, or across and back' },
      output: { v: 'color', choice: ['color', 'mono'], help: 'what comes out: a colour (RGBA) or one number, the brightness of the ramp' },
      x: { free: 'source', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { free: 'source', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      size: { free: 'source', show: { type: ['linear', 'radial', 'square', 'mirrored'] }, v: 100, min: 1, max: 300, help: 'length of the ramp, in % of the canvas height' },
      turn: { free: 'source', v: 0, min: -180, max: 180, help: 'direction of the ramp, in degrees' },
      interpolation: { ...RAMP_STOPS.interpolation, help: 'the way from each stop to the next, for every stop that does not have its own ("to next" on the stop). ' + RAMP_STOPS.interpolation.help },
      stops: { tab: 'Numbers', v: '2', choice: upTo(2, RAMP_MAX), count: [2, 12], help: 'how many stops (the slider goes to 12, type a number for more, up to ' + RAMP_MAX + ')' },
      // Stop by stop, one line of the panel each (row): its colour, where it sits, its coverage, and how it goes over into the next.
      ...Object.fromEntries(Array.from({ length: RAMP_MAX }, (_, i) => i).flatMap((i) => {
        const high = i === RAMP_MAX - 1, end = i === 0 || high, when = end ? {} : { when: { stops: upTo(i + 2, RAMP_MAX) } };
        const at = { tab: 'Numbers', row: high ? 'last' : String(i + 1), ...when }, n = high ? 'High' : i;
        return [
          [i === 0 ? 'low' : high ? 'high' : 'colour' + i, { ...at, v: i === 0 ? [0.0, 0.0, 0.0] : high ? [1.0, 1.0, 1.0] : [0.5, 0.5, 0.5], help: 'its colour' }],
          ['at' + n, { ...at, ...(end ? { late: true, port: false } : {}), v: high ? 1 : Math.min(1, i / 7), min: 0, max: 1, help: 'where it sits' }],
          ['alpha' + n, { ...at, port: false, show: { output: ['color'] }, v: 1, min: 0, max: 1, help: 'its coverage: 1 covers, 0 is see-through' }],
          ...(high ? [] : [['ease' + i, { ...at, v: 'auto', choice: ['auto', ...RAMP_WAYS], help: 'how it goes over into the next stop; "auto" follows "interpolation"' }]]),
        ];
      })),
    },
    out: { out: (c) => {
      let at;
      if (c.wired('source')) at = `  let f: f32 = ${c.in('source')}.x;\n`;
      else {
        const f = { radial: 'length(q) / len * 2.0', angular: 'atan2(q.y, q.x) / 6.2831853 + 0.5', square: 'max(abs(q.x), abs(q.y)) / len * 2.0', mirrored: 'abs(q.x) / len * 2.0' }[c.choice('type')] || 'q.x / len + 0.5';
        at = `  let v: vec2f = (p - ${SPOT(c)}) * U.cell;\n${TURN(c, 'v', c.u('turn'))}  let len: f32 = max(${c.u('size')} * 0.01 * U.view.y, 0.01);\n  let f: f32 = ${f};\n`;
      }
      const mono = c.choice('output') === 'mono';
      return at + rampStops(c, 'clamp(f, 0.0, 1.0)', mono ? '' : 'cov', true) +
        (mono ? `  return vec4f(dot(col, ${LUMA}));` : '  return vec4f(col * cov, cov);');
    } },
    uses: ['a sky at dusk', 'a mask that fades a picture to one side'],
  },
  remap: {
    perPoint: {},
    group: 'Adjust', title: 'Remap', also: ['Range Mapper', 'Map range', 'Fit range', 'Rescale', 'Normalize', 'Levels', 'Gamma', 'Input levels', 'Black point', 'White point', 'Auto Levels', 'Auto contrast', 'Histogram Scan', 'Histogram Range', 'Stretch to fit'],
    help: 'Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion. ' +
      'With limit "clamp" nothing leaves the new range. Of a picture it changes the colour and leaves the coverage alone. ' +
      'With "as" on "levels" it stretches the values between "low" and "high" to 0…1 and bends them with "gamma" (Levels); with "ends: auto" it finds the darkest and the brightest of the picture by itself (Auto Levels, Normalize).',
    in: [{ name: 'source', help: 'the values to move' }],
    types: { out: { from: 'source' } },
    params: {
      fromLow: { show: RANGE, v: 0, min: -2, max: 2, help: 'this value becomes "to low"' },
      fromHigh: { show: RANGE, v: 1, min: -2, max: 2, help: 'this value becomes "to high"' },
      toLow: { show: RANGE, v: 0, min: -2, max: 2, help: 'where "from low" ends up' },
      toHigh: { show: RANGE, v: 1, min: -2, max: 2, help: 'where "from high" ends up' },
      limit: { show: RANGE, v: 'clamp', choice: ['clamp', 'none'], help: 'clamp keeps the result between "to low" and "to high"' },
      // "levels" is the Levels (fronts.js), with "low", "high" and "gamma".
      as: { v: 'range', choice: ['range', 'levels'], help: '"range": from one range to another. "levels": the values between low and high stretched to 0…1 and bent with gamma' },
      // "auto" is a Levels that finds its black and white in the picture (autolevels.js).
      ends: { show: LEVELS, v: 'by hand', choice: ['by hand', 'auto'], help: 'levels: "by hand" stretches from "low" to "high". "auto" finds the darkest and the brightest of the picture itself, a step later, and stretches those to 0 and 1: a Distance or a cellular F2 that goes above 1, a camera whose light changes. "low" and "high" then cut into that range' },
      low: { show: LEVELS, when: LEVELS, v: 0, min: 0, max: 1, help: 'levels: this value becomes 0. With "ends: auto": how far into the range that was found black begins' },
      high: { show: LEVELS, when: LEVELS, v: 1, min: 0, max: 1, help: 'levels: this value becomes 1. With "ends: auto": how far into the range that was found white begins' },
      gamma: { show: LEVELS, when: LEVELS, v: 1, min: 0.1, max: 5, help: 'levels: above 1 keeps only the peaks' },
    },
    out: { out: (c) => {
      const raw = `(v - vec4f(${c.u('fromLow')})) / den`;
      const k = c.choice('limit') === 'none' ? raw : `clamp(${raw}, vec4f(0.0), vec4f(1.0))`;
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let span: f32 = ${c.u('fromHigh')} - ${c.u('fromLow')};
  let den: f32 = select(span, 0.0001, abs(span) < 0.0001);
  let r: vec4f = mix(vec4f(${c.u('toLow')}), vec4f(${c.u('toHigh')}), ${k});
  return ${covered(c, 's', 'r')};`;
    } },
    uses: ['sound from 0 to 1 turned into pixels', 'depth turned into an amount of blur'],
  },
  clamp: {
    perPoint: {},
    group: 'Adjust', title: 'Clamp', also: ['Limit', 'Min max', 'Bound', 'Saturate'],
    help: 'Keeps values between low and high: anything below becomes low, anything above becomes high. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source', help: 'the values to keep in' }],
    types: { out: { from: 'source' } },
    params: {
      low: { v: 0, min: -2, max: 2, help: 'the lowest value that comes out' },
      high: { v: 1, min: -2, max: 2, help: 'the highest value that comes out' },
    },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = clamp(v, vec4f(min(${c.u('low')}, ${c.u('high')})), vec4f(max(${c.u('low')}, ${c.u('high')})));
  return ${covered(c, 's', 'r')};` },
    uses: ['a slider that may not go past an edge', 'points that may not get too large'],
  },
  function: {
    perPoint: {},
    group: 'Adjust', title: 'Function', also: ['Floor', 'Ceil', 'Ceiling', 'Fract', 'Fraction', 'Abs', 'Absolute', 'Sign', 'Round', 'Step', 'Smoothstep', 'Sqrt', 'Square root', 'Sine', 'Cosine', 'Exp', 'Unary', 'Math function', 'Compare', 'Threshold', 'Key', 'Matte', 'Mask from brightness', 'Cutoff', 'Above', 'Below'],
    help: 'A simple function of every value. "low" and "high" are what the function needs: the edge of step, the two edges of smoothstep, ' +
      'the frequency (cycles per 1.0) and phase (in cycles) of sin and cos, which come out between 0 and 1. The others ignore them. ' +
      '"above" and "below" are a threshold (Compare): 1 where a value is above (or below) "value" and 0 elsewhere, with an edge as wide as "softness".',
    in: [{ name: 'source', help: 'the values it works on' }],
    types: { out: { from: 'source' } },
    params: {
      // "above" and "below" are the Compare (fronts.js), with "value" and "softness".
      mode: { v: 'abs', choice: ['abs', 'floor', 'ceil', 'round', 'fract', 'sqrt', 'square', 'sign', 'sin', 'cos', 'step', 'smoothstep', 'exp', 'above', 'below'], help: 'which function; "above" and "below" give 1 where the values are above or below "value" (the Compare of before)' },
      low: { show: { mode: ['step', 'smoothstep', 'sin', 'cos', 'exp'] }, v: 0.5, min: -5, max: 5, help: 'step: the edge. smoothstep: where it starts. sin, cos: the frequency. exp: times what (-3 is a decay that is near 0 at 1)' },
      high: { show: { mode: ['smoothstep', 'sin', 'cos'] }, v: 1, min: -5, max: 5, help: 'smoothstep: where it ends. sin, cos: the phase' },
      value: { show: { mode: ['above', 'below'] }, when: { mode: ['above', 'below'] }, v: 0.5, min: -2, max: 2, help: 'above, below: the value to compare with' },
      softness: { show: { mode: ['above', 'below'] }, when: { mode: ['above', 'below'] }, v: 0, min: 0, max: 1, help: 'above, below: the width of the edge; 0 is hard' },
    },
    out: { out: (c) => {
      const lo = c.u('low'), hi = c.u('high');
      const f = {
        abs: 'abs(v)', floor: 'floor(v)', ceil: 'ceil(v)', round: 'floor(v + vec4f(0.5))', fract: 'fract(v)',
        sqrt: 'sqrt(max(v, vec4f(0.0)))', square: 'v * v', sign: 'sign(v)',
        sin: `vec4f(0.5) + 0.5 * sin(6.2831853 * (v * ${lo} + vec4f(${hi})))`,
        cos: `vec4f(0.5) + 0.5 * cos(6.2831853 * (v * ${lo} + vec4f(${hi})))`,
        step: `step(vec4f(${lo}), v)`,
        smoothstep: `smoothstep(vec4f(${lo}), vec4f(${lo} + max(${hi} - ${lo}, 0.0001)), v)`,
        exp: `exp(min(v * ${lo}, vec4f(80.0)))`,
      }[c.choice('mode')] || 'v';
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = ${f};
  return ${covered(c, 's', 'r')};`;
    } },
    uses: ['a sine over a distance, for rings', 'an ease on a mask'],
  },
  hsv: {
    perPoint: { only: 'colour' },
    group: 'Adjust', title: 'HSV Adjust', also: ['HSV', 'Hue', 'Saturation'],
    help: 'Changes a colour as hue, saturation and value: "hue" turns the colours round the wheel (in degrees), "saturation" 0 is grey and 2 twice as vivid, ' +
      '"value" is the brightness. A number coming in is first made white. The coverage is left alone. "drive" changes the hue shift per place.',
    in: [{ name: 'source', type: 'color', help: 'the picture to colour' }, DRIVE_IN('the hue shift')],
    types: { out: 'color' },
    params: {
      hue: { v: 0, min: -180, max: 180, help: 'degrees round the colour wheel' },
      saturation: { v: 1, min: 0, max: 2, help: '0 is grey, 1 leaves it, 2 is twice as vivid' },
      value: { v: 1, min: 0, max: 2, help: 'brightness: 0 is black, 1 leaves it' },
      drive: DRIVE('"hue"'),
    },
    out: { out: (c) => { c.lib('hsv'); return `  let s: vec4f = ${c.in('source')};
  let plain: vec3f = s.rgb / max(s.a, 0.0001);
  let hsv: vec3f = rgb2hsv(plain);
  let r: vec3f = hsv2rgb(hsv.x + ${driven(c, 'hue')} / 360.0, clamp(hsv.y * ${c.u('saturation')}, 0.0, 1.0), hsv.z * ${c.u('value')});
  return vec4f(r * s.a, s.a);`; } },
    uses: ['a photo in another hue', 'sparks that each have a slightly different colour'],
  },
  contrast: {
    perPoint: {},
    group: 'Adjust', title: 'Contrast',
    help: 'Pushes values away from "pivot" (above 1) or towards it (below 1): the light gets lighter and the dark darker. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source', help: 'the picture or the values to change' }],
    types: { out: { from: 'source' } },
    params: {
      amount: { v: 1.5, min: 0, max: 5, help: '1 leaves it, 0 makes everything the pivot' },
      pivot: { v: 0.5, min: 0, max: 1, help: 'the value that stays where it is' },
    },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = (v - vec4f(${c.u('pivot')})) * ${c.u('amount')} + vec4f(${c.u('pivot')});
  return ${covered(c, 's', 'r')};` },
    uses: ['a dull film made stronger', 'a depth map with a clearer front and back'],
  },
  // Since 25 December it is in the library as a Function on "above" or "below" (fronts.js): this is its engine, hidden.
  compare: {
    hidden: true,
    perPoint: {},
    group: 'Adjust', title: 'Compare', also: ['Threshold', 'Key', 'Matte', 'Mask from brightness', 'Cutoff', 'Above', 'Below'],
    help: 'Gives 1 where a value is above (or below) "value" and 0 elsewhere: a threshold. "softness" makes the edge gradual instead of hard. Of a picture it works on the colour and leaves the coverage alone.',
    in: [{ name: 'source', help: 'the values to compare' }],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'above', choice: ['above', 'below'], help: 'gives 1 above the value, or below it' },
      value: { v: 0.5, min: -2, max: 2, help: 'the value to compare with' },
      softness: { v: 0, min: 0, max: 1, help: 'the width of the edge: 0 is hard' },
    },
    out: { out: (c) => {
      const w = `max(${c.u('softness')} * 0.5, 0.0001)`;
      const on = `smoothstep(vec4f(${c.u('value')} - ${w}), vec4f(${c.u('value')} + ${w}), v)`;
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = ${c.choice('mode') === 'below' ? `vec4f(1.0) - ${on}` : on};
  return ${covered(c, 's', 'r')};`;
    } },
  },
  quantize: {
    // Places: whole steps from the middle of the canvas.
    perPoint: { place: (c) => `  let cell: f32 = max(${c.u('step')}, 0.0001);
  let mid: vec2f = U.grid * 0.5;
  let at: vec2f = mid + ${{ nearest: ['floor', ' + 0.5'], down: ['floor', ''], up: ['ceil', ''] }[c.choice('rounding')].join('((q.pos.xy - mid) / cell')}) * cell;
` },
    group: 'Adjust', title: 'Quantize', also: ['Posterize', 'Snap to Grid', 'Snap', 'Grid', 'Round'],
    help: 'Rounds values to a number of steps between 0 and 1: 2 levels is black and white, 4 gives four greys. Of a picture it changes the colour and leaves the coverage alone. With Points wired in, "on: place" puts every point on the nearest crossing of a grid (Snap to Grid).',
    in: [{ name: 'source', help: 'the values to round' }],
    types: { out: { from: 'source' } },
    params: {
      step: { points: true, when: { on: ['place'] }, port: true, late: true, v: 40, min: 1, max: 1000, soft: [4, 200], px: true, help: 'for "on: place": how far the lines of the grid are apart, in pixels. One of them goes through the middle of the canvas' },
      levels: { show: { on: ON }, v: 4, min: 2, max: 64, step: 1, help: 'how many different values are left' },
      rounding: { v: 'nearest', choice: ['nearest', 'down', 'up'], help: 'to the nearest step, always down, or always up' },
    },
    out: { out: (c) => {
      const n = `max(floor(${c.u('levels')} + 0.5), 2.0)`;
      const f = {
        nearest: `floor(v * (${n} - 1.0) + vec4f(0.5)) / (${n} - 1.0)`,
        down: `min(floor(v * ${n}), vec4f(${n} - 1.0)) / (${n} - 1.0)`,
        up: `ceil(v * (${n} - 1.0)) / (${n} - 1.0)`,
      }[c.choice('rounding')];
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = ${f};
  return ${covered(c, 's', 'r')};`;
    } },
    uses: ['a poster with four tones', 'a movement that goes in steps, like a clock'],
  },
  falloff: {
    group: 'Adjust', title: 'Falloff', also: ['Influence', 'Weight', 'Soft spot', 'Radial falloff', 'Linear falloff', 'Field', 'Soft mask', 'Vignette', 'Ripples', 'Rings', 'Ragged edge', 'Grow', 'Falloff 3D', '3D falloff', 'Sphere falloff', 'Wipe', 'Falloff in space'], gizmo: { kind: 'falloff', inSpace: 'in' },
    // ("in space": the points and volumes that read it hand over their xyz, see place3 in compile.js)
    spaceIn: (n) => n.params?.in === 'space',
    moves: ['grow', 'evolve', 'speed'], // it only changes by itself while one of these is above 0 (or wired)
    fresh: { ease: 'smooth' }, // a new one fades without a kink at either end; an older one keeps "linear"
    help: 'Says where something counts: 1 inside a shape, fading to 0 over "reach". Drag the shape on the canvas, or wire the "pos" of a Pointer into it. ' +
      'Wire it into the "drive" of a Point Style and only the copies near it change, or into the "mask" of any node. ' +
      'With a "distance" wired in (of a Shape, or of the Distance node) that is the shape: 1 where it is 0 and inside. ' +
      'Under Edge the rim gets ragged with noise, under Rings it becomes ripples, under Grow it spreads out from a moment on. Wire another Falloff into "with" to put two together. ' +
      'With "in" on space it is a sphere, a box or a wipe that stands in space: points, and the places of a volume, read it where they are in depth too, so a ball of light can pass through a cloud of points. ' +
      'With "solid" volume the shape is any volume wired into "volume": the corners of a mesh, points and places read how far they are from it.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: 'vec4f(1000000.0)', help: 'in pixels: a shape of your own in the place of the one below' },
      { name: 'pos', type: 'vector', help: 'where the middle is, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y' },
      { name: 'with', type: 'mono', label: 'mask', aside: true, help: 'another Falloff (or any mask) to put together with this one, as "combine" says' },
      { name: 'volume', type: 'volume', aside: true, help: 'for "in" space and "solid" volume: the shape, any volume (a Shape 3D, an Extrude of a Text, a Volume Combine). 1 inside it, fading over "reach" outside' }],
    types: { out: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' }, direction: { type: 'vector', label: 'direction' } },
    outs: {
      distance: { help: 'how far each place is from the edge of the shape, in pixels, below 0 inside: with "offset", Grow and a ragged edge in it' },
      direction: { help: 'the way away from the shape, with length 1: to push points out, or for a Warp. In space it is the way in x, y and z' },
    },
    tabs: { Edge: false, Rings: false, Grow: false },
    params: {
      in: { without: 'distance', v: 'canvas', choice: ['canvas', 'space'], help: '"canvas": a shape on the flat picture. "space": a sphere, a box or a wipe in space; points and volumes read it at their own depth (x, y and z), a flat picture reads it on the plane of the canvas' },
      shape: { without: 'distance', show: { in: ['canvas'] }, v: 'circle', choice: ['circle', 'box', 'linear'], help: '"circle" and "box" are 1 inside and fade all around. "linear" is 1 on one side of a line and fades on the other' },
      solid: { without: 'distance', when: { in: ['space'] }, v: 'sphere', choice: ['sphere', 'box', 'wipe', 'volume'], help: 'in space: "sphere" and "box" are 1 inside and fade all around, "wipe" is 1 on one side of a plane and fades on the other, "volume" is the shape of the volume wired into "volume" (where it stands: x, y and z do not move it)' },
      x: { without: 'distance', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { without: 'distance', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      z: { without: 'distance', when: { in: ['space'] }, port: true, v: 0, min: -400, max: 400, soft: [-100, 100], help: 'in space: where the middle is in depth, in % of the canvas height; above 0 is towards you' },
      width: { without: 'distance', show: { shape: ['circle', 'box'], solid: ['sphere', 'box'] }, v: 20, min: 0, max: 300, soft: [0, 100], help: 'the part where it counts fully, in % of the canvas height' },
      height: { without: 'distance', show: { shape: ['circle', 'box'], solid: ['sphere', 'box'] }, v: 20, min: 0, max: 300, soft: [0, 100], help: 'the part where it counts fully, in % of the canvas height' },
      depth: { without: 'distance', when: { in: ['space'] }, port: true, show: { solid: ['sphere', 'box'] }, v: 20, min: 0, max: 300, soft: [0, 100], help: 'in space: how deep the part is where it counts fully, in % of the canvas height' },
      round: { without: 'distance', show: { shape: ['box'] }, wakes: true, late: true, v: 0, min: 0, max: 1, help: 'rounds the corners of the box: 1 is as round as it can be' },
      turn: { without: 'distance', v: 0, min: -180, max: 180, help: 'degrees; for "linear" the way it fades: 0 is to the right, 90 is down' },
      tilt: { without: 'distance', when: { in: ['space'] }, port: true, show: { solid: ['wipe'] }, v: 0, min: -90, max: 90, help: 'in space, for "wipe": degrees the way it fades turns out of the canvas, towards you; 90 fades from the back to the front' },
      reach: { v: 120, min: 1, max: 2000, help: 'pixels over which it fades' },
      ease: { v: 'linear', choice: ['linear', 'smooth', 'smoother', 'ease in', 'ease out'], help: 'how it fades from 1 to 0: "smooth" eases in and out, so there is no kink where the fade starts and ends (which shows when it moves); "linear" has one at both ends' },
      curve: { v: 1, min: 0.1, max: 6, help: 'above 1 it stays close to the edge, below 1 it reaches further' },
      offset: { wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-300, 300], help: 'pixels: above 0 the shape grows, below 0 it shrinks' },
      strength: { wakes: true, late: true, v: 1, min: 0, max: 1, help: 'the most it gives: 0.5 is half everywhere' },
      invert: { v: 'off', choice: ['off', 'on'], help: '"on": 0 inside and 1 far away' },
      combine: { v: 'multiply', choice: ['multiply', 'max', 'add', 'subtract', 'min'], wired: 'with', needs: 'with', help: 'with a mask in "with": "multiply" keeps where both count, "max" where either does (two spots), "add" adds them up, "subtract" cuts this one out of the other, "min" keeps the weaker' },
      edge: { tab: 'Edge', v: 'off', choice: ['off', 'ragged', 'multiply', 'add'], help: 'noise on the falloff: "ragged" moves the edge in and out, "multiply" makes holes in it, "add" lays noise on top' },
      amount: { tab: 'Edge', when: { edge: ['ragged', 'multiply', 'add'] }, late: true, v: 0.5, min: 0, max: 1, help: 'how strong the noise is; for "ragged" how far the edge moves, as a part of "size"' },
      size: { tab: 'Edge', when: { edge: ['ragged', 'multiply', 'add'] }, late: true, v: 80, min: 2, max: 1000, soft: [5, 400], help: 'size of the noise, in pixels' },
      evolve: { tab: 'Edge', when: { edge: ['ragged', 'multiply', 'add'] }, late: true, v: 0, min: 0, max: 4, help: 'how fast the noise changes; 0 holds it still' },
      rings: { tab: 'Rings', v: 'off', choice: ['off', 'sine', 'triangle', 'saw', 'pulse'], help: 'turns the falloff into ripples: rings around a circle, bands along a line, contours around a box or a shape of your own' },
      wavelength: { tab: 'Rings', when: { rings: ['sine', 'triangle', 'saw', 'pulse'] }, late: true, v: 60, min: 2, max: 1000, soft: [4, 300], help: 'from one ring to the next, in pixels' },
      speed: { tab: 'Rings', when: { rings: ['sine', 'triangle', 'saw', 'pulse'] }, late: true, v: 0, min: -4, max: 4, help: 'rings per second; above 0 they run outwards' },
      area: { tab: 'Rings', v: 'within', choice: ['within', 'everywhere'], help: '"within": the rings fade out with the falloff; "everywhere": they go on as far as the canvas' },
      grow: { tab: 'Grow', wakes: true, late: true, v: 0, min: -2000, max: 2000, soft: [-300, 300], help: 'pixels per second that the shape grows, from "start" on; below 0 it shrinks' },
      start: { tab: 'Grow', wakes: true, late: true, v: 0, min: 0, max: 600, soft: [0, 30], help: 'the second it starts to grow' },
    },
    out: {
      out: (c) => (falloffPlain(c) ? falloffOld(c) : falloffNew(c)),
      distance: (c) => `  return vec4f(${falloffDist(c)}(p));`,
      direction: (c) => {
        if (c.choice('in') === 'space' && !c.wired('distance')) { // (the way away from it in space: x, y and z)
          const f = falloffDist3(c);
          return `  let x: vec3f = ${c.space3()};
  let g: vec3f = vec3f(${f}(p, x + vec3f(1.0, 0.0, 0.0)) - ${f}(p, x - vec3f(1.0, 0.0, 0.0)), ${f}(p, x + vec3f(0.0, 1.0, 0.0)) - ${f}(p, x - vec3f(0.0, 1.0, 0.0)), ${f}(p, x + vec3f(0.0, 0.0, 1.0)) - ${f}(p, x - vec3f(0.0, 0.0, 1.0)));
  return vec4f(g / max(length(g), 0.000001), 0.0);`;
        }
        const f = falloffDist(c); return `  let g: vec2f = vec2f(${f}(p + vec2f(1.0, 0.0)) - ${f}(p - vec2f(1.0, 0.0)), ${f}(p + vec2f(0.0, 1.0)) - ${f}(p - vec2f(0.0, 1.0)));
  return vec4f(g / max(length(g), 0.000001), 0.0, 0.0);`; },
    },
  },
  light: {
    group: 'Adjust', title: 'As Light', also: ['Light', 'Glow', 'Ink', 'Tone'],
    help: 'Draws the input as light: every channel saturates softly by itself and adds to a dark page. On a light page it becomes ink, ' +
      'which keeps its hue and gets more opaque. "gain" is the brightness. Put it before the Output for a picture that glows.',
    in: [{ name: 'source', type: 'color', help: 'the picture to draw as light' }],
    params: { gain: { v: 1, min: 0, max: 4, help: 'brightness' } },
    types: { out: 'color' },
    out: {
      out: (c) => `  let v: vec4f = ${c.in('source')};
  let col: vec3f = max(v.rgb, vec3f(0.0)) * ${c.u('gain')};
  let peak: f32 = max(col.r, max(col.g, col.b));
  let a: f32 = (1.0 - exp(-peak * 1.4)) * U.ink;
  return vec4f(mix(1.0 - exp(-col * 1.4), col / max(peak, 0.0001) * a, U.ink), a);`,
    },
    uses: ['one picture that works on a dark and a light page', 'a simulation shown as light'],
  },
  invert: {
    perPoint: {},
    group: 'Adjust', title: 'Invert', also: ['Negate', 'One minus', 'Reverse'], help: 'One minus the input: what was 1 becomes 0. Of a picture it inverts the colour and leaves the coverage alone.',
    in: [{ name: 'source', help: 'what to turn round' }],
    types: { out: { from: 'source' } },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
  return ${c.typeOf('source') === 'color' ? 'vec4f(vec3f(s.a) - s.rgb, s.a)' : 'vec4f(1.0) - s'};` },
    uses: ['a negative', 'a mask that keeps the outside instead of the inside'],
  },
  blend: {
    group: 'Combine', title: 'Blend', also: ['Composite', 'Over', 'Add', 'Multiply', 'Screen', 'Layer', 'Merge', 'Comp', 'Darken', 'Min', 'Mix', 'Lerp', 'Crossfade', 'Interpolate', 'Height Blend', 'Height mix', 'Height merge'],
    help: 'Lays b on top of a. "over" covers, "add" adds light, "multiply" darkens, "screen" brightens, "max" keeps the brightest, "pigment" mixes them as paint: blue and yellow give green, at amount 1 in equal parts. "min" keeps the darkest of the two, as ink that does not cover ink: feed a Blend in min back through a Feedback and a moving mark leaves a trail. ' +
      '"mask" says where b counts, the amount how much. "mix" goes from a to b in proportion (Mix): at amount 0.5 half of each, coverage and all; "mask" then says how far, per place, in the place of the amount. ' +
      '"normals" lays the normal b over the normal a, as finer bumps on a larger relief (Normal Combine of Substance Designer, reoriented): two Height to Normals, or a normal of your own, with "amount" and "mask" for how much. ' +
      '"height" lays b on a where b stands higher, as stones that come up through sand (Height Blend of Substance Designer): a and b are heights, or pictures whose brightness is their height. "offset" lifts b, "contrast" makes the border hard. ' +
      'Of two heights the output is the height of both together; the output "which" is where b lies on top, for the "mask" of a second Blend that lays the colours of the two over each other the same way.',
    in: [{ name: 'a', help: 'below' }, { name: 'b', help: 'on top' }, { name: 'mask', type: 'mono', label: 'mask', default: 'vec4f(1.0)', help: 'where b counts; for "mix": how far from a to b, per place' }],
    types: { out: { widest: ['a', 'b'] }, which: { type: 'mono', label: 'mask' } },
    params: {
      // "mix" is the Mix (fronts.js), with "mask" as its "by".
      mode: { v: 'over', choice: [...Object.keys(BLEND), 'mix', 'height', 'normals'], help: 'how b comes on top of a; "mix" fades from a to b by the amount, or per place by what is wired into "mask" (the Mix of before); "height" lays b where it stands higher than a (Height Blend)' },
      amount: { v: 1, min: 0, max: 1, help: 'how much of b' },
      offset: { late: true, when: HEIGHT, show: HEIGHT, v: 0, min: -1, max: 1, help: 'height: lifts b above a (above 0) or sinks it (below 0), so more or less of it comes through' },
      contrast: { late: true, when: HEIGHT, show: HEIGHT, v: 0.9, min: 0, max: 1, help: 'height: how hard the border is where b comes through a. 0 is a soft fade over the whole range of heights, 1 a sharp edge' },
    },
    out: { out: (c) => { if (c.choice('mode') === 'normals') return NORMALS(c); if (c.choice('mode') === 'height') return `  let a: vec4f = ${c.in('a')};
  let b: vec4f = ${c.in('b')};
  let k: f32 = ${heightWhich(c, 'a', 'b')};
  return mix(a, b, k);`; if (c.choice('mode') === 'pigment') c.lib('pigment'); return `  let a: vec4f = ${c.in('a')};
  let top: vec4f = ${c.in('b')};
  let k: f32 = clamp(${c.in('mask')}.x, 0.0, 1.0) * ${c.u('amount')};
  let b: vec4f = top * k;
  return ${BLEND[c.choice('mode')] || BLEND.over};`; },
    which: (c) => `  return vec4f(${heightWhich(c)});` },
    uses: ['a glow added to a picture', 'a title over a film'],
  },
  transform: {
    group: 'Filter', title: 'Transform', gizmo: { kind: 'transform' }, also: ['Move', 'Rotate', 'Scale', 'Translate', 'Offset', 'Transform points', 'Move points', 'Tilt', 'Lay flat', 'Curve Transform', 'Move curves', 'Transform curves'],
    help: 'Moves, turns and scales the input around the middle of the canvas. A volume (a Shape 3D, an Extrude, a Mesh In) too: then it moves, turns and scales it in space, ' +
      'around the middle of the canvas, and has "z", "spin" and "tilt" besides. And Points: every point goes along, with its home, its speed and its turn, and "z", "spin" and "tilt" move and turn them in space (a tilt of 90 lays a flat grid down on the floor). ' +
      'And curves (an SVG In, a Draw): they stay lines, so nothing gets soft, and "around" says which middle they turn around (Curve Transform).',
    // With curves in it the engine is the Curve Transform (fronts.js).
    in: [{ name: 'source', takes: ['volume', 'points', 'curves'], help: 'what to move' }],
    types: { out: { from: 'source' } },
    params: {
      x: { v: 0, min: -100, max: 100, help: 'move, in % of the canvas width' },
      y: { v: 0, min: -100, max: 100, help: 'move, in % of the canvas height' },
      turn: { v: 0, min: -3600, max: 3600, soft: [-180, 180], help: 'degrees. A volume: in the plane of the canvas' },
      scale: { v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
      stretch: { wakes: true, late: true, v: 1, min: 0.05, max: 5, soft: [0.25, 4], help: 'how much taller than wide, on top of "scale", up and down on the canvas: 2 makes it twice as high and no wider, 0.5 half as high. A view of points that fills a tall screen, a squash before a bounce' },
      // (only with a volume or points; they exist once they are set, so a flat Transform keeps its kernel: voltransform.js, pointtransform.js)
      z: { volume: true, pointsToo: true, wakes: true, late: true, v: 0, min: -400, max: 400, soft: [-100, 100], help: 'a volume or points: move towards you (above 0) or away, in % of the canvas height' },
      spin: { volume: true, pointsToo: true, wakes: true, late: true, v: 0, min: -180, max: 180, help: 'a volume or points: turn around the upright axis, in degrees' },
      tilt: { volume: true, pointsToo: true, wakes: true, late: true, v: 0, min: -180, max: 180, help: 'a volume or points: tilt forwards or backwards, in degrees' },
      // (a Transform made in the editor says how fast it moves however it moves; one of a graph from before only by keys: voltransform.js)
      motion: { volume: true, late: true, v: 'keys', choice: ['keys', 'always'], help: 'a volume: how a Point Collide, a Point Force, a Smoke 3D or a Fluid 3D knows how fast this Transform moves it, so a wall that moves pushes and drags what it meets. "keys": only while keys on its sliders move it. "always": also while you drag it by hand or a wire drives it (a Drive, an Oscillator, a Pointer): from where it was one step ago' },
      around: { onType: ['curves'], v: 'canvas', choice: ['canvas', 'all', 'each shape'], help: 'curves: the middle they turn and scale around: that of the canvas, of everything together, or each shape its own' },
      // (Safe Transform and Make It Tile of Substance Designer, 28 Dec: plan/atomics-28-dec-2026.md)
      edges: { offType: ['volume', 'points', 'curves'], late: true, v: 'hold', choice: ['hold', 'wrap', 'seamless'], help: 'what comes in where the input is moved away: "hold" repeats its edge, "wrap" brings in what went out at the other side, so a pattern that tiles is moved and turned without a seam (Safe Transform). "seamless" also hides the seams of a picture that does not tile, by fading it into itself half a canvas further on (Make It Tile): a texture of your own that repeats' },
      seam: { when: { edges: ['seamless'] }, offType: ['volume', 'points', 'curves'], late: true, v: 0.2, min: 0.02, max: 0.5, help: '"seamless": how wide the fade along each seam is, as a part of the canvas: wider hides more, and blurs more of the picture into itself' },
    },
    fresh: { motion: 'always' },
    out: { out: (c) => `  let mid: vec2f = U.grid * 0.5;
  let v: vec2f = p - mid - vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
${c.has('stretch') ? `  v.y = v.y / max(${c.u('stretch')}, 0.001);\n` : ''}${TURN(c, 'v', c.u('turn'))}${EDGES(c, `mid + q / max(${c.u('scale')}, 0.001)`)}` },
    uses: ['a logo moved and turned', 'a noise zoomed in to'],
  },
  warp: {
    group: 'Filter', title: 'Warp', also: ['Distort', 'Displace', 'Distortion', 'Offset by noise', 'Ripple'], help: 'Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.',
    in: [{ name: 'source', help: 'what to push aside' }, { name: 'by', type: 'vector', label: 'direction', help: 'a direction (x, y), for example from Slope' }],
    types: { out: { from: 'source' } },
    params: { amount: { v: 40, min: 0, max: 400, px: true, perPixel: true, help: 'how far, in pixels, for a direction of length 1. A field wired into it is read at every pixel: a Falloff pushes only where it counts' }, fieldat: FIELD_AT },
    fresh: { fieldat: 'each' },
    out: { out: (c) => `  let by: vec4f = ${c.in('by')};
  return ${c.in('source', `p + by.xy * ${c.u('amount')}`)};` },
    uses: ['heat haze over a photo', 'a straight pattern made to look like wood'],
  },
  slope: {
    group: 'Filter', title: 'Slope',
    help: 'The direction in which a field rises (x, y), per 100 pixels. "curl" turns that a quarter: a flow that goes around the hills instead of up.',
    in: [{ name: 'source', type: 'mono', help: 'the heights' }],
    types: { out: { type: 'vector', label: 'direction' } },
    params: {
      mode: { v: 'gradient', choice: ['gradient', 'curl'], help: '"gradient" points up the hill, "curl" goes around it' },
      reach: { v: 6, min: 1, max: 60, px: true, help: 'how far apart it compares' },
      gain: { v: 1, min: 0, max: 500, help: 'strength', soft: [0, 20] },
      kept: KEPT_INPUT('four'),
    },
    out: { out: (c) => `  let e: f32 = max(${c.u('reach')}, 0.5);
  let dx: f32 = ${c.in('source', 'p + vec2f(e, 0.0)')}.x - ${c.in('source', 'p - vec2f(e, 0.0)')}.x;
  let dy: f32 = ${c.in('source', 'p + vec2f(0.0, e)')}.x - ${c.in('source', 'p - vec2f(0.0, e)')}.x;
  let g: vec2f = vec2f(dx, dy) / (2.0 * e * U.cell) * 100.0 * ${c.u('gain')};
  return vec4f(${c.choice('mode') === 'curl' ? 'g.y, -g.x' : 'g.x, g.y'}, 0.0, 0.0);` },
    uses: ['the direction water runs off a relief', 'a flow around a shape, for points'],
  },
  blur: {
    group: 'Filter', title: 'Blur', also: ['Gaussian', 'Soften', 'Defocus', 'Smooth'],
    help: 'Softens the input. It keeps its result in a grid of its own, so it asks the input once per cell however wide it is. ' +
      'For a very wide blur choose half or quarter: that is faster and smoother. "drive" changes the radius per place.',
    in: [{ name: 'source', help: 'what to soften' }, { name: 'drive', type: 'mono', help: 'how much of the radius, per place (see Drive)' }],
    types: { out: { from: 'source' } },
    params: {
      radius: { v: 12, min: 0, max: 300, px: true, perPixel: true, help: 'how soft, in pixels (or in % of the canvas: "unit"). A field wired into it is read at every pixel: a Falloff blurs only where it counts', soft: [0, 100] },
      unit: unitPct('"radius"'),
      drive: { v: 1, min: -2, max: 2, help: 'how strongly "drive" steers the radius: 0 is off, 1 is radius times drive, negative turns it around' },
      fieldat: FIELD_AT,
      grid: { v: 'full', choice: ['auto', 'fine', 'full', 'half', 'quarter'], help: 'the resolution it blurs at; "fine" is twice as sharp as the canvas grid, for a small blur over letters or thin lines (four times the work). "auto" is fine for a small blur over letters and full otherwise' },
    },
    fresh: { grid: 'auto', fieldat: 'each' }, // what a Blur made in the editor starts with; an older graph keeps "full" (and a field in "radius" as one number)
    hold: {
      prec: 'f16',
      scale: (c) => (c.choice('grid') === 'auto' ? (c.fromText('source') && +c.choice('radius') * (c.choice('unit') === '%' ? 10.8 : 1) < 24 ? 0.5 : 1) : ({ fine: 0.5, half: 2, quarter: 4 })[c.choice('grid')] || 1),
      steps: [
        { to: '', body: (c) => `  return ${c.in('source')};` },
        { to: 'b', body: (c) => blurPass(c, c.grid, 'vec2f(1.0, 0.0)', 'radius', c.choice('unit') === '%') },
        { to: '', body: (c) => blurPass(c, c.gridB, 'vec2f(0.0, 1.0)', 'radius', c.choice('unit') === '%') },
      ],
    },
    out: { out: (c) => `  return ${c.grid}At(p);` },
    uses: ['a background out of focus', 'a hard mask with a soft edge'],
  },
  sdfblend: {
    group: 'Combine', title: 'SDF Blend', also: ['SDF Combine', 'Union', 'Intersect', 'Subtract'],
    help: 'Joins two distance fields (a Shape\'s "distance", or Mono to SDF): "union" is both shapes, "intersect" only where they overlap, ' +
      '"subtract" is a without b. "smooth" is a union that rounds the join over "radius" pixels.',
    in: [
      { name: 'a', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'the first distance field' },
      { name: 'b', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'the second distance field' },
    ],
    types: { out: { type: 'mono', label: 'distance' } },
    params: {
      mode: { v: 'union', choice: ['union', 'intersect', 'subtract', 'smooth'], help: 'both shapes, only where they overlap, a without b, or both with a rounded join' },
      radius: { show: { mode: ['smooth'] }, v: 30, min: 0.5, max: 400, help: 'smooth: how far from the join it rounds, in pixels' },
    },
    out: { out: (c) => {
      const f = {
        union: 'min(a, b)', intersect: 'max(a, b)', subtract: 'max(a, -b)',
        smooth: `min(a, b) - pow(max(${c.u('radius')} - abs(a - b), 0.0), 2.0) / (4.0 * ${c.u('radius')})`,
      }[c.choice('mode')] || 'min(a, b)';
      return `  let a: f32 = ${c.in('a')}.x;
  let b: f32 = ${c.in('b')}.x;
  return vec4f(${f});`;
    } },
    uses: ['two drops that melt together', 'a hole cut out of a shape'],
  },
  sdfadjust: {
    group: 'Adjust', title: 'SDF Adjust', also: ['SDF Offset', 'Grow', 'Shrink', 'Outline'],
    help: 'Changes a distance field: "offset" grows (above 0) or shrinks (below 0) the shape, "shell" keeps only an outline of "thickness", "invert" swaps inside and outside.',
    in: [{ name: 'source', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'a distance, in pixels' }],
    types: { out: { type: 'mono', label: 'distance' } },
    params: {
      mode: { v: 'offset', choice: ['offset', 'shell', 'invert'], help: 'move the edge, keep only an outline, or swap inside and outside' },
      offset: { show: { mode: ['offset'] }, v: 20, min: -300, max: 300, help: 'offset: pixels to grow (shrink when negative)', soft: [-100, 100] },
      thickness: { show: { mode: ['shell'] }, v: 20, min: 0, max: 300, help: 'shell: the width of the outline, in pixels' },
    },
    out: { out: (c) => {
      const f = { offset: `d - ${c.u('offset')}`, shell: `abs(d) - ${c.u('thickness')} * 0.5`, invert: '-d' }[c.choice('mode')] || 'd';
      return `  let d: f32 = ${c.in('source')}.x;
  return vec4f(select(${f}, d, d >= ${UNREACHED} * 0.5));`;
    } },
    uses: ['an outline around letters', 'a shape that grows evenly'],
  },
  monosdf: {
    group: 'Filter', title: 'Mono to SDF', also: ['SDF', 'Jump flood', 'Distance field', 'Signed distance'],
    help: 'The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside. ' +
      'It works it out afresh every picture in a few steps (jump flooding) at a resolution of its own: choose half or quarter for a large canvas. ' +
      'With "edge" on cells the edge is as sharp as the grid, so it has steps, and a quarter grid gives rough ones; on smooth it runs between the cells.',
    in: [{ name: 'source', type: 'mono', label: 'mask', help: 'the shape: above "threshold" is inside' },
      { name: 'colour', type: 'color', help: 'for the output "colour": the colours of the shape, that it carries out to every place around it' }],
    types: { out: { type: 'mono', label: 'distance' }, colour: 'color' }, onAsk: ['colour'], // (built only when read: older graphs keep their previews)
    mask: false,
    fresh: { edge: 'smooth' },
    params: {
      threshold: { v: 0.5, min: 0, max: 1, help: 'above this value is inside the shape' },
      grid: { tab: 'Advanced', v: 'half', choice: ['fine', 'full', 'half', 'quarter'], help: 'the resolution it works at; "fine" is twice as fine as the grid of the canvas (four times the work)' },
      edge: EDGE,
    },
    hold: {
      prec: 'f32',
      scale: (c) => ({ fine: 0.5, half: 2, quarter: 4 })[c.choice('grid')] || 1,
      // Every cell remembers the nearest cell inside (x, y) and the nearest
      // cell outside (z, w), −1e6 while it knows none. The jumps halve from
      // 1024 to 1; the last pass turns the cells into a distance in pixels.
      steps: (c0) => (c0.choice('edge') === 'smooth' ? SMOOTH_EDGE : [
        { to: '', body: (c) => `  let me: vec2f = vec2f(c);
  if (${c.in('source')}.x > ${c.u('threshold')}) { return vec4f(me.x, me.y, ${NONE}, ${NONE}); }
  return vec4f(${NONE}, ${NONE}, me.x, me.y);` },
        ...[1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1].map((jump, k) => ({
          to: k % 2 === 0 ? 'b' : '',
          body: (c) => floodPass(c, k % 2 === 0 ? c.grid : c.gridB, jump),
        })),
        { to: '', body: (c) => {
          c.read(c.gridB);
          return `  let me: vec2f = vec2f(c);
  let v: vec4f = ${c.gridB}Raw(c);
  let inside: bool = length(v.xy - me) < 0.5;
  let edge: vec2f = select(v.xy, v.zw, inside);
  if (edge.x < -100000.0) { return vec4f(${UNREACHED}); }
  let cells: f32 = max(length(edge - me) - 0.5, 0.0);
  return vec4f(select(cells, -cells, inside) * ${c.scale} * U.cell);`;
        } },
      ]),
    },
    out: { out: (c) => (c.choice('edge') === 'smooth' ? smoothAt(c) : `  return ${c.grid}At(p);`), colour: nearestColour },
    uses: ['a drawn mask that gets rounded corners', 'the distance to letters, for rings around them'],
  },
  edge: {
    group: 'Filter', title: 'Edge Detect', also: ['Edges', 'Sobel'],
    help: 'Finds edges: 0 where the input is flat, bright where it changes quickly. A picture is first made a number (its brightness).',
    in: [{ name: 'source', type: 'mono', help: 'where to look for edges' }],
    types: { out: 'mono' },
    params: {
      reach: { v: 2, min: 0.5, max: 40, px: true, help: 'how far apart it compares: wider finds thicker edges' },
      strength: { v: 1, min: 0, max: 20, help: 'how bright the edges are' },
      kept: KEPT_INPUT('eight'),
    },
    out: { out: (c) => {
      const at = (x, y) => `${c.in('source', `p + vec2f(${x}, ${y}) * e`)}.x`;
      return `  let e: f32 = max(${c.u('reach')}, 0.5);
  let gx: f32 = (${at(1, -1)} + 2.0 * ${at(1, 0)} + ${at(1, 1)}) - (${at(-1, -1)} + 2.0 * ${at(-1, 0)} + ${at(-1, 1)});
  let gy: f32 = (${at(-1, 1)} + 2.0 * ${at(0, 1)} + ${at(1, 1)}) - (${at(-1, -1)} + 2.0 * ${at(0, -1)} + ${at(1, -1)});
  return vec4f(length(vec2f(gx, gy)) * 0.25 * ${c.u('strength')});`;
    } },
    uses: ['a line drawing from a photo', 'a mask of the places where something changes'],
  },
  sharpedge: {
    group: 'Filter', title: 'Sharp Edge', also: ['Edge', 'Threshold', 'Crisp', 'Step', 'Cut', 'Hard edge', 'Antialias'],
    help: 'Cuts a soft mask at a level, with an edge one pixel of the screen wide: where it is above "level" it is 1, below it 0. ' +
      'A soft mask from a Trail, a Cache or a simulation (read "smooth") becomes as sharp as the screen again, at any size. "soft" widens the edge by that many pixels.',
    in: [{ name: 'source', type: 'mono', label: 'mask', help: 'the soft mask to cut' }],
    types: { out: 'mono' },
    params: {
      level: { v: 0.5, min: 0, max: 1, help: 'where it cuts: above this is inside' },
      soft: { v: 0, min: 0, max: 50, soft: [0, 10], help: 'how many pixels wider the edge is than one' },
    },
    out: { out: (c) => (c.lib('valueedge'), `  let v: f32 = ${c.in('source')}.x;
  return vec4f(clamp(0.5 - (${c.u('level')} - v) / (valueEdge(v) * (1.0 + max(${c.u('soft')}, 0.0))), 0.0, 1.0));`) },
    uses: ['a soft trail cut sharp again', 'blobs from a simulation with crisp outlines'],
  },
  sharpen: {
    group: 'Filter', title: 'Sharpen',
    help: 'Makes edges crisper: adds what the input has more than its surroundings. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source', help: 'what to make crisper' }],
    types: { out: { from: 'source' } },
    params: {
      amount: { v: 1, min: 0, max: 5, help: 'how much to add' },
      reach: { v: 2, min: 0.5, max: 30, px: true, help: 'how wide a detail is that gets sharper' },
    },
    out: { out: (c) => {
      const at = (x, y) => c.in('source', `p + vec2f(${x}, ${y}) * e`);
      return `  let e: f32 = max(${c.u('reach')}, 0.5);
  let s: vec4f = ${c.in('source')};
  let around: vec4f = (${at(1, 0)} + ${at(-1, 0)} + ${at(0, 1)} + ${at(0, -1)}) * 0.25;
  let r: vec4f = s + (s - around) * ${c.u('amount')};
  return ${c.typeOf('source') === 'color' ? 'vec4f(max(r.rgb, vec3f(0.0)) * min(s.a, 1.0), s.a)' : 'r'};`;
    } },
    uses: ['a soft film made crisper', 'a simulation with clearer threads'],
  },
  dilate: {
    group: 'Filter', title: 'Dilate Erode', also: ['Dilate', 'Erode', 'Grow', 'Shrink'],
    help: 'Makes the bright parts wider ("dilate") or narrower ("erode"). It looks at about fifty places around every place, so put a Cache in front of it when its input is a long chain. "drive" changes the radius per place.',
    in: [{ name: 'source', help: 'what to make wider or narrower' }, DRIVE_IN('the radius')],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'dilate', choice: ['dilate', 'erode'], help: 'make the bright parts wider, or narrower' },
      radius: { v: 12, min: 0, max: 200, px: true, help: 'how far, in pixels' },
      drive: DRIVE('"radius"'),
    },
    out: { out: (c) => {
      const grow = c.choice('mode') !== 'erode';
      return `  var best: vec4f = ${c.in('source')};
  let e: f32 = ${driven(c, 'radius')} / 4.0;
  for (var j: i32 = -4; j <= 4; j++) {
    for (var i: i32 = -4; i <= 4; i++) {
      if (i * i + j * j > 16 || (i == 0 && j == 0)) { continue; }
      best = ${grow ? 'max' : 'min'}(best, ${c.in('source', 'p + vec2f(f32(i), f32(j)) * e')});
    }
  }
  return best;`;
    } },
    uses: ['letters made bolder', 'small holes in a mask closed'],
  },
  mirror: {
    group: 'Filter', title: 'Mirror', gizmo: { kind: 'mirror' }, also: ['Tile', 'Repeat', 'Kaleidoscope'],
    help: 'Mirrors the input across a line, or repeats it side by side ("tile"). "x" shows the right side mirrored onto the left, "y" the lower side onto the upper, "both" does both. ' +
      '"flip" mirrors the other way round. "kaleido" cuts the picture in wedges around the point x, y and mirrors every wedge onto the next, as in a kaleidoscope.',
    in: [{ name: 'source', help: 'what to mirror' }],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'x', choice: ['x', 'y', 'both', 'tile', 'kaleido'], help: 'mirror left and right, up and down, both, or repeat it side by side' },
      x: { show: { mode: ['x', 'both', 'kaleido'] }, v: 50, min: 0, max: 100, help: 'the mirror line, in % of the canvas width' },
      y: { show: { mode: ['y', 'both', 'kaleido'] }, v: 50, min: 0, max: 100, help: 'the mirror line, in % of the canvas height' },
      flip: { show: { mode: ['x', 'y', 'both'] }, v: 'no', choice: ['no', 'yes'], help: 'mirror the other side' },
      count: { show: { mode: ['tile'] }, v: 3, min: 1, max: 16, step: 1, help: 'tile: how many times it is repeated across the canvas' },
      segments: { show: { mode: ['kaleido'] }, when: { mode: ['kaleido'] }, late: true, port: true, v: 6, min: 1, max: 48, soft: [2, 16], step: 1, help: 'kaleido: how many mirrors around the point: 6 gives twelve wedges, six of them mirrored' },
      spin: { show: { mode: ['kaleido'] }, when: { mode: ['kaleido'] }, late: true, v: 0, min: -180, max: 180, help: 'kaleido: turns the mirrors around the point, in degrees. A key or a Drive on it turns the kaleidoscope' },
    },
    out: { out: (c) => {
      const mode = c.choice('mode'), sign = c.choice('flip') === 'yes' ? '-' : '';
      if (mode === 'kaleido') {
        return `  let mid: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
  let d: vec2f = p - mid;
  let turn: f32 = ${c.u('spin')} * 0.01745329;
  let w: f32 = 3.14159265 / max(floor(${c.u('segments')} + 0.5), 1.0);
  let a: f32 = atan2(d.y, d.x) - turn;
  let b: f32 = abs(a - 2.0 * w * floor(a / (2.0 * w)) - w) + turn;
  return ${c.in('source', 'mid + length(d) * vec2f(cos(b), sin(b))')};`;
      }
      if (mode === 'tile') {
        return `  let n: f32 = max(floor(${c.u('count')} + 0.5), 1.0);
  return ${c.in('source', 'fract(p / U.grid * n) * U.grid')};`;
      }
      return `  let mid: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
  let d: vec2f = p - mid;
  let m: vec2f = vec2f(${mode === 'y' ? 'd.x' : `${sign}abs(d.x)`}, ${mode === 'x' ? 'd.y' : `${sign}abs(d.y)`});
  return ${c.in('source', 'mid + m')};`;
    } },
    uses: ['a kaleidoscope', 'a texture repeated over a wall'],
  },
  crop: {
    group: 'Filter', title: 'Crop', gizmo: { kind: 'crop' }, also: ['Rectangle'],
    help: 'Keeps a rectangle of the input and clears the rest. "edge" softens the sides.',
    in: [{ name: 'source', help: 'what to cut' }],
    types: { out: { from: 'source' } },
    params: {
      x: { v: 50, min: 0, max: 100, help: 'the middle of the rectangle, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'the middle of the rectangle, in % of the canvas height' },
      width: { v: 60, min: 0, max: 200, help: 'in % of the canvas width' },
      height: { v: 60, min: 0, max: 200, help: 'in % of the canvas height' },
      edge: { v: 1, min: 0, max: 100, px: true, help: 'how soft the sides are' },
    },
    out: { out: (c) => `  let mid: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
  let half2: vec2f = vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.grid;
  let d: vec2f = half2 - abs(p - mid);
  let e: f32 = max(${c.u('edge')}, 0.05);
  return ${c.in('source')} * (clamp(d.x / e, 0.0, 1.0) * clamp(d.y / e, 0.0, 1.0));` },
    uses: ['a film in another format', 'an effect that stays in one half of the canvas'],
  },
  polar: {
    group: 'Filter', title: 'Polar', gizmo: { kind: 'polar' }, also: ['UV to Polar', 'Polar to UV'],
    help: '"unwrap" lays a ring of the input out as a rectangle (the angle runs along the width, the distance from the middle up the height, so the bottom of the picture is the middle of the ring); ' +
      '"wrap" bends a rectangle into a ring. "radius" is the size of the ring.',
    in: [{ name: 'source', help: 'what to bend' }],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'wrap', choice: ['wrap', 'unwrap'], help: 'a rectangle into a ring, or a ring into a rectangle' },
      x: { v: 50, min: 0, max: 100, help: 'the middle, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'the middle, in % of the canvas height' },
      radius: { v: 50, min: 1, max: 200, help: 'the size of the ring, in % of the canvas height' },
    },
    out: { out: (c) => {
      const mid = `vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid`, rad = `max(${c.u('radius')} * 0.01 * U.grid.y, 0.5)`;
      if (c.choice('mode') === 'unwrap') {
        return `  let ang: f32 = (p.x / U.grid.x) * 6.2831853;
  let r: f32 = (1.0 - p.y / U.grid.y) * ${rad};
  return ${c.in('source', `${mid} + vec2f(cos(ang), sin(ang)) * r`)};`;
      }
      return `  let d: vec2f = p - ${mid};
  let ang: f32 = atan2(d.y, d.x) / 6.2831853 + 0.5;
  let r: f32 = clamp(length(d) / ${rad}, 0.0, 1.0);
  return ${c.in('source', 'vec2f(ang * U.grid.x, (1.0 - r) * U.grid.y)')};`;
    } },
    uses: ['a bar graph bent into a ring', 'a tunnel from a flat pattern'],
  },
  kernel: {
    moves: true,
    group: 'Utility', title: 'Kernel', also: ['Shader', 'GLSL', 'WGSL', 'Fragment shader', 'Pixel shader', 'ShaderToy', 'Own code', 'Code', 'GLSL TOP', 'VOP'],
    help: 'Your own lines of WGSL, like a wrangle. You have a, b, c, d (the inputs here, vec4f), p (the place in cells), ' +
      'px (the place in CSS pixels), t (seconds), k1 and k2 (the sliders), and A(q) … D(q) to ask an input at another place. ' +
      'End with return vec4f(…). bbops fills in what WGSL wants beyond that: the type of a let or var, the point of a whole number (let r = 2 * x is fine), vec3<f32> as vec3f, a name WebGL2 keeps for itself; and it says a name or function it does not know on the node, with its line. Functions of your own (fn name(x: f32) -> f32 { … }) go before the lines that use them. With language: shadertoy the code is a Shadertoy (mainImage). ' +
      'Units: a place is in cells, and U.cell is the CSS pixels of a cell, so 10 pixels is 10.0 / U.cell. U.grid is the canvas in cells, so p / U.grid runs from 0 to 1 ' +
      '(the x, y and pos of a Pointer), and U.grid.x / U.grid.y is its shape. U.view is the canvas in CSS pixels, U.render in pixels of the picture. ' +
      'U.pointer is the mouse in cells, U.pointerDown 1 while it is pressed, U.dt the seconds of one step. A colour comes in with its coverage multiplied in (premultiplied). ' +
      'A number written as {name 40} becomes a slider with that name (eight at most); {name 40 0 200} gives it a range: every number somebody may want to move gets a name, and nobody has to read the code to tune it. As inputs for a wire they are "p:n1", "p:n2" ... in the order the code names them. Give the node a "title" that says what it makes.',
    in: [{ name: 'a', help: 'a in your code, and A(q) at another place' }, { name: 'b', help: 'b in your code, and B(q) at another place' }, { name: 'c', help: 'c in your code, and C(q) at another place' }, { name: 'd', help: 'd in your code, and D(q) at another place' }],
    types: { out: { param: 'gives' } },
    params: {
      code: { v: 'return a;', code: true, help: 'the lines of WGSL; the last one returns a vec4f' },
      language: { v: 'wgsl', choice: ['wgsl', 'shadertoy'], help: 'how the code is written: wgsl (the lines of a kernel), or shadertoy (GLSL with mainImage(out vec4 fragColor, in vec2 fragCoord), iTime, iResolution, iMouse, and texture(iChannel0, uv) for the input a). What it cannot carry over is said on the node: a struct, an array, out parameters, switch, iDate, texelFetch, the other buffers' },
      gives: { v: 'color', choice: ['color', 'mono', 'vector'], help: 'what your code returns: a picture, one number (in all four), or a direction (x, y)' },
      slots: { v: '', hidden: true, code: true, help: 'which slot each slider of the code is kept in ("radius:n1 tint:nc1"): written by bbops when the code changes, so a tuned value, a wire or a key stays with its name. A graph without it keeps its sliders by order' },
      names: { v: '', code: true, line: true, help: 'names for the inputs, with commas: "ink, flow" names a ink and b flow. In the code ink is then what a is, and ink_at(q) what A(q) is; the name stands on the port' },
      k1: { v: 0.5, min: 0, max: 1, help: 'a number for your code' },
      k2: { v: 0.5, min: 0, max: 1, help: 'a second number' },
    },
    out: { out: (c) => {
      let code = c.choice('language') === 'shadertoy' ? shadertoyCode(c) : codeBody(unnamed(c.choice('code'), inputNames({ params: { names: c.choice('names') } }, ['a', 'b', 'c', 'd'])), c, { letter: 'n', around: KERNEL_AROUND, given: { U: 'U', p: 'vec2f' } }); // (names of the inputs, and {name 40}: a slider with a name; codesliders.js)
      let pre = '  let px: vec2f = p * U.cell;\n  let t: f32 = U.time;\n';
      pre += `  let k1: f32 = ${c.u('k1')};\n  let k2: f32 = ${c.u('k2')};\n`;
      for (const n of ['a', 'b', 'c', 'd']) {
        if (new RegExp(`\\b${n}\\b`).test(code)) pre += `  let ${n}: vec4f = ${c.in(n)};\n`;
        const up = new RegExp(`\\b${n.toUpperCase()}\\(`, 'g');
        if (up.test(code)) code = code.replace(up, c.inFn(n) + '(');
      }
      // A picture with hard edges in its code (select, step, floor, if ...) is worked out at places inside the
      // pixel and averaged, so the edges it makes are as smooth as drawn ones. Where two places agree it stops.
      // Not for code with a loop (too dear), and not for a number or a direction, which is data.
      const hard = c.choice('gives') === 'color' && /\b(?:select|step|floor|ceil|round|sign)\s*\(|\bif\b/.test(code) && !/\b(?:for|while|loop)\b/.test(code);
      if (!hard) return pre + code;
      c.lib('cover');
      const one = c.fn('one', 'vec4f', () => pre + code);
      return `  let e: f32 = pixelCells();
  var first: vec4f = vec4f(0.0);
  var acc: vec4f = vec4f(0.0);
  var n: f32 = 0.0;
  for (var j: i32 = 0; j < 4; j++) {
    var o: vec2f = vec2f(-0.125, -0.375);
    if (j == 1) { o = vec2f(0.125, 0.375); }
    if (j == 2) { o = vec2f(-0.375, 0.125); }
    if (j == 3) { o = vec2f(0.375, -0.125); }
    let v: vec4f = ${one}(p + o * e);
    if (j == 0) { first = v; }
    acc = acc + v;
    n = n + 1.0;
    let d: vec4f = abs(v - first);
    if (j == 1 && max(max(d.x, d.y), max(d.z, d.w)) < 0.004) { break; }
  }
  return acc / n;`;
    } },
    uses: ['a formula that no node has', 'an old shader brought in'],
  },
};
