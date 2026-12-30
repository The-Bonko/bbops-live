// bbops live — Line Pattern: stripes, waves, a weave, Truchet and a maze.
//
// The node was called Stripes, and its type still is: an old graph with plain stripes compiles to the very same kernel.
//
// All of it is worked out in periods, w = the place from the middle of the canvas, turned, divided by "period".
//
//   line(w)    how far w is outside the nearest line (x, in periods, negative inside), how far along the line (y, 0 to 1
//              in every period), how high the line is there (z, round like a tube) and the number of the line (w)
//   middle(w)  the middle of that line, or of its tile, in periods
//
// The picture makes the lines thinner where it is dark: an engraving.

import { flowPhase, TIDY } from './flowphase.js';
import { FIELD_AT } from './fieldat.js';

export const LINES = ['stripes', 'waves', 'weave', 'truchet', 'maze'];
const TILED = ['truchet', 'maze'];

const seed = (c, n) => (c.has('seed') ? `${n}u + u32(${c.u('seed')}) * 101u` : `${n}u`);
const turned = (c, v, back = false) => `  let ang: f32 = ${c.u('turn')} * 0.01745329;
  let cs: vec2f = vec2f(cos(ang), sin(ang));
  let q: vec2f = vec2f(${v}.x * cs.x ${back ? '-' : '+'} ${v}.y * cs.y, ${v}.y * cs.x ${back ? '+' : '-'} ${v}.x * cs.y);
`;
const size = (c) => `max(${c.u('period')}, 0.5)`;
// How far the pattern has come, in periods or in quarter turns.
const phase = (c) => [c.has('phase') && c.u('phase'), c.has('speed') && `U.time * ${c.u('speed')}`].filter(Boolean).join(' + ');

// From the canvas to periods: the middle of the canvas is the corner of a tile, except for the stripes of old, where one begins.
const into = (c) => c.fn('periods', 'vec2f', () => `  let v: vec2f = p - U.grid * 0.5;
${turned(c, 'v')}  return q / ${size(c)};`);

// A field wired into "width" with "fieldat: each" is read at every pixel. Then the functions that work in periods (where p
// is not the pixel) take it as an argument "wide", worked out in the body of an output, and a stripe is centred on its
// place instead of beginning there, so a line grows to both sides and keeps its number. Otherwise the kernel is as before.
const perWidth = (c) => c.wired('p:width') && c.choice('fieldat') === 'each';
const wd = (c) => (perWidth(c) ? 'wide' : `clamp(${c.u('width')}, 0.0, 1.0)`);
const wideLet = (c) => (perWidth(c) ? `  let wide: f32 = clamp(${c.u('width')}, 0.0, 1.0);\n` : '');
const wideArg = (c) => (perWidth(c) ? ', wide' : '');
// Where a stripe begins: half a width after the middle of the canvas; with a width per pixel the line lies around it.
const start = (c) => (perWidth(c) ? '' : ` - clamp(${c.u('width')}, 0.0, 1.0) * 0.5`);

// Half of the width of a line at a place, in periods.
const half = (c, share = 0.5) => `${wd(c)} * ${share}${c.wired('picture') ? ' * thin' : ''}`;

// The waves: how far a line is pushed at a place, and how steep it is there.
const swing = (c) => c.fn('swing', 'vec2f', () => `  let k: f32 = 6.2831853 / max(${c.u('length')}, 0.5);
  let a: f32 = p.x * k + (${phase(c) || '0.0'}) * 6.2831853;
  let b: f32 = p.x * k * 2.7 - (${phase(c) || '0.0'}) * 6.2831853 + 1.0;
  return vec2f(sin(a) + 0.3 * sin(b), k * (cos(a) + 0.81 * cos(b))) * ${c.u('bend')};`);
// Where a stripe or a strand is after a while.
const passed = (c, both) => (phase(c) ? ` - ${both ? `vec2f(${phase(c)})` : `vec2f(${phase(c)}, 0.0)`}` : '');

// A tile that has turned a number of quarters: each at its own moment, and all of them lie still at a whole number.
const inTile = (c) => `  let i: vec2f = floor(p);
  let l: vec2f = p - i - vec2f(0.5);
  let a: u32 = u32(i32(i.x));
  let b: u32 = u32(i32(i.y));
  let id: f32 = rnd(a, b, ${seed(c, 5)});
${phase(c) ? `  let far: f32 = ${phase(c)};
  let late: f32 = rnd(a, b, ${seed(c, 9)}) * 0.6;
  let tt: f32 = (floor(far) + smoothstep(late, late + 0.4, fract(far))) * 1.57079633;
  var q: vec2f = vec2f(l.x * cos(tt) + l.y * sin(tt), l.y * cos(tt) - l.x * sin(tt));
  let odd: f32 = floor(tt / 1.57079633 + 0.5);
` : `  var q: vec2f = l;
  let odd: f32 = 0.0;
`}  if (id > 0.5) { q.x = -q.x; }
`;

// Which way the wall of a tile lies: 1 or -1.
const way = (c) => c.fn('way', 'f32', () => `  let a: u32 = u32(i32(p.x));
  let b: u32 = u32(i32(p.y));
  var w: f32 = select(1.0, -1.0, rnd(a, b, ${seed(c, 5)}) > 0.5);
${phase(c) ? `  let far: f32 = ${phase(c)};
  let late: f32 = rnd(a, b, ${seed(c, 9)}) * 0.6;
  let odd: f32 = floor(far) + step(late + 0.2, fract(far));
  if (abs(odd - 2.0 * floor(odd * 0.5)) > 0.5) { w = -w; }
` : ''}  return w;`);

const LINE = {
  stripes: (c) => `  let y: f32 = p.x${phase(c) ? ` - (${phase(c)})` : ''}${start(c)};
  let j: f32 = floor(y + 0.5);
  let h: f32 = ${half(c)};
  let d: f32 = abs(y - j) - h;
  return vec4f(d, fract(p.y), sqrt(max(1.0 - (d + h) * (d + h) / max(h * h, 0.000001), 0.0)), rnd(u32(i32(j)), 3u, ${seed(c, 5)}));`,
  waves: (c) => `  let s: vec2f = ${swing(c)}(p);
  let y: f32 = p.y + s.x;
  let j: f32 = floor(y);
  let h: f32 = ${half(c)};
  let d: f32 = abs(y - j - 0.5) - h;
  return vec4f(d / sqrt(1.0 + s.y * s.y), fract(p.x), sqrt(max(1.0 - (d + h) * (d + h) / max(h * h, 0.000001), 0.0)), rnd(u32(i32(j)), 3u, ${seed(c, 5)}));`,
  // Two strands meet in every tile, and one of them lies on top. Under it the other one ends at its edge.
  weave: (c) => `  let q: vec2f = p${passed(c, true)};
  let i: vec2f = floor(q);
  let l: vec2f = q - i - vec2f(0.5);
  let h: f32 = ${half(c)};
  let up: bool = abs(i.x + i.y - 2.0 * floor((i.x + i.y) * 0.5)) < 0.5; // the strand that goes down lies on top
  let over: f32 = select(abs(l.y), abs(l.x), up) - h;
  let under: f32 = max(select(abs(l.x), abs(l.y), up) - h, -over);
  let top: bool = over < under;
  let down: bool = top == up;
  let across: f32 = select(abs(l.y), abs(l.x), down);
  let along: f32 = select(l.x, l.y, down);
  let rise: f32 = select(0.12 + 0.4 * smoothstep(0.3, 0.5, abs(along)), 0.55 + 0.45 * cos(along * 3.14159265), top);
  let round: f32 = sqrt(max(1.0 - across * across / max(h * h, 0.000001), 0.0));
  return vec4f(min(over, under), along + 0.5, rise * (0.4 + 0.6 * round) * select(0.0, 1.0, round > 0.0), select(rnd(u32(i32(i.y)), 4u, ${seed(c, 5)}), rnd(u32(i32(i.x)), 3u, ${seed(c, 5)}), down));`,
  // Two quarter circles, around two corners that lie across from each other.
  truchet: (c) => `${inTile(c)}  let k: vec2f = vec2f(select(0.5, -0.5, q.x + q.y < 0.0));
  let w: vec2f = abs(q - k);
  let h: f32 = ${half(c)};
  let d: f32 = abs(length(w) - 0.5) - h;
  // (counted from the upright edges in one tile and from the level ones in the next, so it runs on over the edges)
  var t: f32 = atan2(w.x, w.y) / 1.57079633;
  let sum: f32 = i.x + i.y + odd;
  if (abs(sum - 2.0 * floor(sum * 0.5)) > 0.5) { t = 1.0 - t; }
  return vec4f(d, t, sqrt(max(1.0 - (d + h) * (d + h) / max(h * h, 0.000001), 0.0)), id);`,
  // A diagonal, this way or that way. A wall of a tile next door that goes through the nearest corner reaches in, with its side or its round end.
  maze: (c) => `${inTile(c)}  let h: f32 = ${half(c, 0.35)};
  let to: vec2f = vec2f(select(-1.0, 1.0, l.x > 0.0), select(-1.0, 1.0, l.y > 0.0));
  let slant: f32 = to.x * to.y; // which way a wall lies that goes through this corner: 1 in the tile across, -1 in the two beside
  let r: vec2f = l - to * 0.5;
  let off: f32 = (r.x * to.x - r.y * to.y) * 0.5; // how far along the wall of the tile beside
  let beside: vec2f = vec2f(to.x, -to.y);
  var near: f32 = abs(q.x - q.y) * 0.70710678;
  if (${way(c)}(i + to) == slant) { near = min(near, length(r)); }
  if (${way(c)}(i + vec2f(to.x, 0.0)) == -slant) { near = min(near, length(r - beside * max(off, 0.0))); }
  if (${way(c)}(i + vec2f(0.0, to.y)) == -slant) { near = min(near, length(r - beside * min(off, 0.0))); }
  return vec4f(near - h, clamp((q.x + q.y) * 0.5 + 0.5, 0.0, 1.0), sqrt(max(1.0 - near * near / max(h * h, 0.000001), 0.0)), id);`,
};

// Along a "flow": where the place lies across the flow (x) and along it (y), in cycles of the frequencies f (in periods:
// 1 is a cycle a period). See flowphase.js.
const flowAt = (c, f) => `${flowPhase(c)}(p, ${size(c)}, ${f} / ${size(c)}, vec2f(cos(${c.u('turn')} * 0.01745329), sin(${c.u('turn')} * 0.01745329)), ${c.u('tidy')}, ${c.has('seed') ? `u32(${c.u('seed')}) * 101u` : '0u'})`;

const MIDDLE = {
  stripes: (c) => `  let go: f32 = ${perWidth(c) ? '0.0' : `clamp(${c.u('width')}, 0.0, 1.0) * 0.5`}${phase(c) ? ` + ${phase(c)}` : ''};
  return vec2f(floor(p.x - go + 0.5) + go, 0.0);`,
  waves: (c) => `  return vec2f(0.0, floor(p.y + ${swing(c)}(p).x) + 0.5 - ${swing(c)}(vec2f(0.0)).x);`,
  // The middle of a piece is where it lies on top: this tile, or the one that the end under the other strand comes from.
  weave: (c) => `  let q: vec2f = p${passed(c, true)};
  let i: vec2f = floor(q);
  let l: vec2f = q - i - vec2f(0.5);
  let h: f32 = ${wd(c)} * 0.5;
  let up: bool = abs(i.x + i.y - 2.0 * floor((i.x + i.y) * 0.5)) < 0.5;
  let over: f32 = select(abs(l.y), abs(l.x), up) - h;
  let under: f32 = max(select(abs(l.x), abs(l.y), up) - h, -over);
  var m: vec2f = i + vec2f(0.5);
  if (over >= under) { m = m + select(vec2f(0.0, sign(l.y)), vec2f(sign(l.x), 0.0), up); }
  return m${passed(c, true).replace('-', '+')};`,
  truchet: () => '  return floor(p) + vec2f(0.5);',
  maze: () => '  return floor(p) + vec2f(0.5);',
};

// With a "flow" wired in: stripes and waves across the phase of the waves instead of across the canvas, and the weave in
// the frame of the flow: four strands each way, which keeps the over and under of every crossing.
const FLOWS = ['stripes', 'waves', 'weave'];
const flowing = (c) => FLOWS.includes(c.choice('type')) && c.wired('flow');
LINE.flow = (c) => `  let y: f32 = ${flowAt(c, 'vec2f(1.0, 0.0)')}.x${phase(c) ? ` - (${phase(c)})` : ''};
  let j: f32 = floor(y + 0.5);
  let h: f32 = ${half(c)};
  let d: f32 = abs(y - j) - h;
  return vec4f(d, 0.0, sqrt(max(1.0 - (d + h) * (d + h) / max(h * h, 0.000001), 0.0)), rnd(u32(i32(j) + 4096), 3u, ${seed(c, 5)}));`;
// (a wave of "length" periods along the flow, whose swing pushes the stripes across it)
LINE.flowwaves = (c) => `  let f: vec2f = ${flowAt(c, `vec2f(1.0, 1.0 / max(${c.u('length')}, 0.5))`)};
  let a: f32 = (f.y${phase(c) ? ` - (${phase(c)})` : ''}) * 6.2831853;
  let y: f32 = f.x + sin(a) * ${c.u('bend')};
  let slope: f32 = cos(a) * ${c.u('bend')} * 6.2831853 / max(${c.u('length')}, 0.5);
  let j: f32 = floor(y);
  let h: f32 = ${half(c)};
  let d: f32 = abs(y - j - 0.5) - h;
  return vec4f(d / sqrt(1.0 + slope * slope), fract(f.y), sqrt(max(1.0 - (d + h) * (d + h) / max(h * h, 0.000001), 0.0)), rnd(u32(i32(j) + 4096), 3u, ${seed(c, 5)}));`;
const lineKind = (c) => (!flowing(c) ? c.choice('type') : ({ stripes: 'flow', waves: 'flowwaves' })[c.choice('type')] || c.choice('type'));
// Where the line of a kind is looked up: in periods on the canvas, or in the frame of the flow.
const lookAt = (c) => (!flowing(c) ? `${into(c)}(p)` : c.choice('type') === 'weave' ? `fract(${flowAt(c, 'vec2f(0.25)')}.yx) * 4.0` : 'p');
const line = (c) => c.fn('line', 'vec4f', () => LINE[lineKind(c)](c), (c.wired('picture') ? ', thin: f32' : '') + (perWidth(c) ? ', wide: f32' : ''));
const at = (c) => `${line(c)}(${lookAt(c)}${c.wired('picture') ? `, clamp(${c.in('picture')}.x, 0.0, 1.0)` : ''}${wideArg(c)})`;
const middle = (c, kind) => c.fn('middle', 'vec2f', () => MIDDLE[kind](c), perWidth(c) ? ', wide: f32' : '');
const plain = (c) => c.choice('type') === 'stripes' && !c.wired('picture') && !phase(c) && !flowing(c);

export const stripes = {
  moves: 'speed',
  group: 'Generate', title: 'Line Pattern', also: ['Stripes', 'Waves', 'Weave', 'Truchet', 'Maze', 'Labyrinth', 'Fabric', 'Basket', 'Engraving', 'Hatching', 'Blinds', 'Lines', 'Phasor noise', 'Fingerprint', 'Zebra', 'Flow lines', 'Stripes along a flow', 'Reaction diffusion look'],
  help: 'Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a maze, where every tile lies one way or the other. ' +
    '"distance" is how far a place is from the edge of a line, "along" runs from 0 to 1 along it in every period, "height" is how high it lies, for a Shade, and "id" is a random number for every stripe, wave or strand, and for every tile of Truchet and the maze. ' +
    '"cells" is all of that on one wire: a Cell Transform turns stripes as the slats of a blind. ' +
    'With a "flow" wired in the stripes follow it: a fingerprint or zebra stripes along the lines of a photo, contour lines that flow around a logo.',
  in: [{ name: 'picture', type: 'mono', help: 'makes the lines thinner where it is dark, and leaves them away at black: a picture engraved in lines' },
    { name: 'flow', type: 'vector', help: 'for "stripes", "waves" and "weave": a direction at every place (an Edge Flow of a photo, the curl of a Slope around a logo) that the lines follow, a period apart, splitting and ending where it turns, as the lines of a finger. "turn" then turns them against it: 90 runs them across. Truchet and the maze are tiles that lie one way or the other on a square grid and ignore it' }],
  types: { out: { type: 'mono', label: 'mask' }, distance: 'mono', along: 'mono', height: 'mono', id: 'mono', centre: 'vector', size: 'vector', cells: 'cells' },
  tabs: { Motion: true },
  together: ['seed'],
  params: {
    type: { v: 'stripes', choice: LINES, help: 'which lines: "stripes" are straight, "waves" swing, "weave" is cloth, "truchet" is loops of quarter circles, "maze" is walls that go one way or the other' },
    period: { v: 60, min: 4, max: 800, px: true, help: 'from the start of one line to the start of the next, or how large a tile is, in pixels' },
    width: { v: 0.5, min: 0, max: 1, perPixel: true, help: 'how much of the period is a line. A field wired into it is read at every pixel: a Falloff makes the lines thick near it and thin away from it' },
    turn: { v: 0, min: -180, max: 180, help: 'turns the whole pattern around the middle of the canvas, in degrees' },
    edge: { v: 1, min: 0, max: 40, px: true, help: 'how soft the edges are' },
    bend: { when: { type: ['waves'] }, port: true, v: 0.8, min: 0, max: 10, soft: [0, 3], help: 'for "waves": how far they swing, in periods' },
    length: { when: { type: ['waves'] }, port: true, v: 9, min: 0.5, max: 100, soft: [2, 30], help: 'for "waves": how long a wave is, in periods' },
    seed: { wakes: true, v: 0, min: 0, max: 99, step: 1, help: 'other numbers, and for "truchet" and "maze" another way through' },
    phase: { wakes: true, tab: 'Motion', v: 0, min: -100, max: 100, soft: [0, 4], help: 'how far it has moved: periods for the stripes, the waves and the weave, quarter turns for the tiles of "truchet" and "maze". They lie still at every whole number. For keys' },
    tidy: TIDY,
    speed: { wakes: true, tab: 'Motion', v: 0, min: -10, max: 10, soft: [-1, 1], help: 'how fast it moves by itself, in periods or quarter turns per second' },
    fieldat: FIELD_AT,
  },
  fresh: { fieldat: 'each' }, // a Line Pattern made in the editor reads a field in "width" per pixel; an older one keeps the middle
  out: {
    // Every kind is drawn as a box filter over a pixel (lineCover): the edge is "edge" wide, and never less than a pixel of
    // the picture, also when the canvas is shown smaller than its format. A line thinner than that gets fainter instead
    // of falling between the pixels, so thin lines neither vanish nor flicker; with a picture that goes down to nothing at black.
    out: (c) => {
      c.lib('cover');
      const e = `max(max(${c.u('edge')}, 0.05), pixelCells())`;
      if (plain(c)) return `  let v: vec2f = p - U.grid * 0.5;
  let ang: f32 = ${c.u('turn')} * 0.01745329;
  let cs: vec2f = vec2f(cos(ang), sin(ang));
  let q: vec2f = vec2f(v.x * cs.x + v.y * cs.y, v.y * cs.x - v.x * cs.y);
  let s: f32 = max(${c.u('period')}, 0.5);
  let hw: f32 = clamp(${c.u('width')}, 0.0, 1.0) * s * 0.5;
  let x: f32 = q.x${perWidth(c) ? '' : ' - hw'};
  let t: f32 = x - s * floor(x / s + 0.5);
  return vec4f(lineCover(abs(t) - hw, hw, ${e}));`;
      const share = c.choice('type') === 'maze' ? 0.35 : 0.5;
      return `${wideLet(c)}  let h: f32 = ${wd(c)} * ${share}${c.wired('picture') ? ` * clamp(${c.in('picture')}.x, 0.0, 1.0)` : ''} * ${size(c)};
  return vec4f(lineCover(${at(c)}.x * ${size(c)}, h, ${e}));`;
    },
    distance: (c) => `${wideLet(c)}  return vec4f(${at(c)}.x * ${size(c)} * U.cell);`,
    along: (c) => `${wideLet(c)}  return vec4f(${at(c)}.y);`,
    height: (c) => `${wideLet(c)}  return vec4f(${at(c)}.z);`,
    id: (c) => `${wideLet(c)}  return vec4f(${at(c)}.w);`,
    centre: (c) => `${wideLet(c)}  let v: vec2f = ${middle(c, c.choice('type'))}(${into(c)}(p)${wideArg(c)}) * ${size(c)};
${turned(c, 'v', true)}  return vec4f(q / U.grid + vec2f(0.5), 0.0, 0.0);`,
    // (a stripe and a wave have no end: longer than the canvas; along the axes of the pattern)
    size: (c) => {
      const s = size(c), w = `clamp(${c.u('width')}, 0.0, 1.0) * ${s}`, long = '(U.grid.x + U.grid.y) * 1.5', type = c.choice('type');
      if (type === 'stripes') return `  return vec4f(vec2f(${w}, ${long}) * U.cell, 0.0, 0.0);`;
      if (type === 'waves') return `  return vec4f(vec2f(${long}, ${w}) * U.cell, 0.0, 0.0);`;
      if (type !== 'weave') return `  return vec4f(vec2f(${s}) * U.cell, 0.0, 0.0);`;
      return `${wideLet(c)}  let m: vec2f = floor(${middle(c, 'weave')}(${into(c)}(p)${wideArg(c)})${passed(c, true)} + vec2f(0.0001));
  let up: bool = abs(m.x + m.y - 2.0 * floor((m.x + m.y) * 0.5)) < 0.5;
  let w: f32 = ${w};
  return vec4f(select(vec2f(2.0 * ${s} - w, w), vec2f(w, 2.0 * ${s} - w), up) * U.cell, 0.0, 0.0);`;
    },
    cells: (c) => `${wideLet(c)}  return vec4f(${at(c)}.w);`, // all of it on one wire (cells.js); seen by itself it is the id
  },
  uses: ['an awning or a barcode', 'slats through which a picture is revealed'],
};
