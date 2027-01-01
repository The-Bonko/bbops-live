// bbops live — Render Lines: points as lines that run through them.
//
// The points of a line follow each other in their rows. Which rows belong together is said by the points: a Route
// gives every point "id" (which route) and "u" (how far along), Curves to Points gives "path" and "along". Points
// without such a name are one line, from the first row to the last.
//
// Every piece from a point to the next is a quad. At a bend the two quads share their corners (a mitre), so they
// meet in one edge: nothing lies on top of itself and nothing is left open. The line is therefore as even with
// "add" as with "over", also when it is see-through.

// With a pattern (dashes, pulses) every point has to know how far along its line it is. That is a sum over the points
// before it, and it is made by halving: every row holds how long the way is to a row before it, and then each pass
// adds what that row holds. 10 passes do for 1024 points, 16 for 65536; no more run than the points ask for.

// Sorted by depth ("blend" on depth, and all lines a Shade lights) the lines go into a picture with four cells for every
// pixel, and a cell is a line or it is not. A line thinner than a cell is drawn as wide as one, and leaves cells out in an
// even rhythm along its way: as many as it is thinner. So the mean over a pixel is right, without a blend that would ask
// for the lines to be sorted first.
//
// With "strands" every line is drawn that many times, each beside it at a place of its own. That happens here and not in
// the points, so ten times the hair costs no more points.

import { FINER } from '../core/dialect.js';
import { LENS } from './shade.js';

const THIN = '0.5'; // what a cell of a very thin sorted line covers
export const ACROSS = 512, MOST_ROWS = 1024; // the grid of the lengths: 524288 points at most
export const MANY = { strands: ['2', '4', '8', '16', '32'] };
const DASH = { pattern: ['dash'] }, PULSE = { pattern: ['pulse'] }, BOTH = { pattern: ['dash', 'pulse'] };
const dashed = (c) => c.choice('pattern') !== 'solid';

const SHARP = 0.4; // the least a corner is cut: a sharper one than about 130 degrees would give a spike

export const linesNode = {
  version: 2, // 1: a new one drew on "fine", twice the grid of the canvas (migrate() gives it that); now on "picture"
  counts: 'points',
  moves: 'speed',
  group: 'Points', title: 'Render Lines', also: ['Polyline', 'Connect points', 'Wires', 'Stroke', 'Path', 'Trails', 'Render Route', 'Dashes', 'Dotted line', 'Pulses', 'Marching ants', 'Flow along a line'],
  help: 'Draws points as lines that run through them, from each point to the next. The points of a Route become a line per route, those of a Curves to Points a line per path; other points are one line in the order of their rows. ' +
    'A line is as wide as its points are large and takes their colour, so a Point Style in front of it makes it wider or changes its colour on the way. A point of size 0 breaks the line. "pattern" cuts the line into dashes or lets pulses of light run along it.',
  in: [{ name: 'points', type: 'points', help: 'the points the lines run through: a Route, a Curves to Points, a Point Pattern' },
    { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front' }],
  types: { out: 'color', surface: 'surface' },
  params: {
    width: { v: 1, min: 0, max: 50, soft: [0, 10], help: 'how wide the lines are: 1 is as wide as the points themselves' },
    start: { v: 1, min: 0, max: 10, soft: [0, 4], help: 'how wide a line is at its start, as a part of "width": 0 is a point' },
    end: { v: 1, min: 0, max: 10, soft: [0, 4], help: 'how wide a line is at its end, as a part of "width": 0 is a point' },
    ends: { v: 'open', choice: ['open', 'closed'], help: '"closed" also draws from the last point of a line back to its first, for a circle or the outline of a shape' },
    pattern: { v: 'solid', choice: ['solid', 'dash', 'pulse'], help: '"dash" cuts the lines into dashes, "pulse" lets soft bright spots run along them. Both are measured along the line, in pixels' },
    dash: { when: BOTH, port: true, v: 24, min: 0, max: 2000, soft: [0, 200], px: true, help: 'how long a dash or a pulse is; 0 with round caps makes dots' },
    gap: { when: BOTH, port: true, v: 24, min: 0, max: 2000, soft: [0, 200], px: true, help: 'how much room there is between two of them' },
    caps: { when: DASH, v: 'round', choice: ['round', 'flat'], help: 'the ends of a dash; a round end comes on top of its length' },
    rest: { when: PULSE, port: true, v: 0.15, min: 0, max: 1, help: 'how bright the line is between the pulses' },
    speed: { when: BOTH, v: 80, min: -2000, max: 2000, soft: [-400, 400], port: false, px: true, help: 'how fast they run towards the end of the line, in pixels per second; below 0 they run back. To speed up on the way, set this to 0 and give "offset" keys' },
    offset: { when: BOTH, port: true, v: 0, min: -10000, max: 10000, soft: [-200, 200], px: true, help: 'moves them along the line, in pixels' },
    vary: { when: BOTH, port: true, v: 0, min: 0, max: 1, help: 'lets every line begin at another place, so they do not all run in step' },
    soft: { v: 0, min: 0, max: 1, help: 'how soft the two sides are: 0 is a sharp line, 1 fades from the middle' },
    gain: { v: 1, min: 0, max: 10, help: 'brightness' },
    blend: { v: 'over', choice: ['over', 'add', 'depth'], help: '"over" lays lines on top of each other in the order of their rows, "add" sums their light where they cross, "depth" lets the nearest one cover what is behind it: for lines in space with a Camera' },
    grid: { v: 'picture', choice: ['picture', 'fine', 'full', 'half'], help: 'how fine the picture of the lines is; "picture" goes with the pixels you see, two cells along each side of one, so a thin line is as sharp as the screen; "fine" is twice as fine as the grid of the canvas, cheaper on a phone' },
    strands: { v: '1', choice: ['1', '2', '4', '8', '16', '32'], help: 'draws every line this many times, beside each other, for a lot of hair out of few points. The points are worked out once, so this is much cheaper than more points' },
    spread: { when: MANY, port: true, late: true, v: 12, min: 0, max: 1000, soft: [0, 60], px: true, help: 'for "strands": how far they lie apart, in pixels' },
    clump: { when: MANY, port: true, late: true, v: 0.6, min: -1, max: 1, help: 'for "strands": 1 brings them together at the end of the line, as a lock of wet hair; 0 keeps them apart all the way; below 0 they fan out' },
    shadowAt: { label: 'shadow at', when: MANY, v: 'every line', choice: ['every line', 'every strand'], help: 'for "strands", in the light of a Shade with a "world": the shadow of the shapes of that world on the lines, worked out at every line, or once for the point of the strand they are drawn round (far cheaper, as many times as there are strands; the shadow of a shape is about as wide as a strand, so it hardly shows)' },
    layer: { late: true, v: 'picture', choice: ['picture', 'page'], fixed: true, help: '"page" draws the lines on the page itself, over the picture and under real letters and cards, at every pixel of the screen: as sharp as text, also where the picture is worked out coarser (on a phone, or when a computer has to slow down). It draws them flat, without a camera, with "width", "pattern", "gain" and "blend" (over or add) as they are set, and for at most 8192 points. Wires, routes and diagrams beside cards' },
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
  },
  hold: {
    prec: 'f16',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c) => {
      if (onPage(c)) return [PAGE_ROW];
      if (c.choice('blend') === 'depth') return [...lengths(c), sorted(c, (k) => piece(k, 'depth'))];
      const draw = { to: '', count: 'points', blend: (k) => k.choice('blend'), splat: piece, frag: side, ...(manyOf(c) > 1 ? { per: manyOf(c) } : null), ...(c.choice('grid') === 'picture' ? { full: 'one', twice: true } : null) };
      if (!dashed(c)) return [draw];
      return [...lengths(c), { ...draw, more: true }];
    },
  },
  // What the names of the points may be, so a Points block keeps them.
  reads: () => ['id', 'u', 'path', 'along'],
  out: { out: (c) => (onPage(c) ? '  return vec4f(0.0);' : `  return ${c.grid}At(p);`), surface: () => '  return vec4f(0.0);' }, // (a Shade gets all of it through lineslight.js),
  uses: ['traffic on a map', 'the bones of a hand that a camera sees'],
};

// "layer: page": the points go to the page (type.js draws them there, as a Render Type does its letters). Two rows of
// the grid per 256 points: where it is, how wide (in pixels) and which line it is on; its colour.
export const PAGE_ROWS = 32, onPage = (c) => c.choice('layer') === 'page';
const PAGE_ROW = { to: '', prec: 'f32', size: [256, PAGE_ROWS * 2], body: (c) => {
  const line = lineOf(c);
  return `  let i: u32 = u32((c.y / 2) * 256 + c.x);
  if (f32(i) + 0.5 > ${c.u('n')}) { return vec4f(0.0); }
  let q: Point = ${c.pts('points')}(i);
  if (c.y % 2 == 1) { return q.col; }
  return vec4f(q.pos.xy * U.cell, q.size * U.cell * ${c.u('width')}, ${line ? `q.${line}` : '0.0'});`;
} };
export const manyOf = (c) => +c.choice('strands') || 1;
// A picture of lines that are sorted by depth: see above.
export const sorted = (c, splat, more = {}) => ({
  to: '', count: 'points', per: manyOf(c), blend: () => 'depth', more: 4, splat, frag: cut, ...more,
  ...({ picture: { full: 'one', twice: true }, fine: { full: 'one', twice: true }, full: { full: 'one' } }[c.choice('grid')] || null),
});
// How large a cell of such a picture is, in cells of the canvas.
const cellOf = (c) => ({ picture: `U.view.x / (U.cell * U.render.x * ${FINER})`, fine: `U.view.x / (U.cell * U.render.x * ${FINER})`, full: 'U.view.x / (U.cell * U.render.x)' }[c.choice('grid')] || c.scale);
// The passes that say how far every point is along its line, for a pattern.
export function lengths(c) {
  if (!dashed(c)) return [];
  const rows = Math.min(MOST_ROWS, Math.ceil(c.most('points') / ACROSS)), size = [ACROSS, rows];
  const list = [{ to: 'l', prec: 'f32', size, body: before }, { to: 'l', prec: 'f32', size, body: further, count: 'points', above: 2 }];
  for (let k = 2; k < rows * ACROSS; k *= 2) list.push({ again: 1, count: 'points', above: k + 1 });
  return list;
}

const lineOf = (c) => c.named('id') || c.named('path');

// x: how long the way is from row y to this one. The first row of a line points at itself.
function before(c) {
  const pts = c.pts('points'), line = lineOf(c);
  return `  let i: i32 = c.y * ${ACROSS} + c.x;
  let own: vec4f = vec4f(0.0, f32(i), 0.0, 0.0);
  if (i == 0 || f32(i) + 0.5 > ${c.u('n')}) { return own; }
  let a: Point = ${pts}(u32(i - 1));
  let b: Point = ${pts}(u32(i));
${line ? `  if (abs(a.${line} - b.${line}) > 0.5) { return own; }\n` : ''}  return vec4f(length(b.pos.xy - a.pos.xy), f32(i - 1), 0.0, 0.0);`;
}
function further(c) {
  c.read(c.grid + '_l');
  return `  let s: vec4f = ${c.grid}_lRaw(c);
  let at: i32 = i32(s.y + 0.5);
  if (at == c.y * ${ACROSS} + c.x) { return s; }
  let t: vec4f = ${c.grid}_lRaw(vec2i(at % ${ACROSS}, at / ${ACROSS}));
  return vec4f(s.x + t.x, t.y, 0.0, 0.0);`;
}

// Where a place on the canvas with a depth is in front of the camera, from the middle of the picture, in cells.
export const spotOf = (c) => c.fn('lineSpot', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  return vec3f((at.xy - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(lens.x - at.z, 0.01 * lens.x), lens.z), 0.0001), at.z);`, ', at: vec3f');
// The place of line "child" beside the line of the points: out of the middle by chance, turned along with the camera.
const beside = (c) => c.fn('beside', 'vec3f', () => `  if (child == 0u) { return at; }
  let who: u32 = u32(abs(line) + 0.5);
  let far: f32 = pow(rnd(who, child, 91u), 0.5) * ${c.u('spread')} * max(1.0 - ${c.u('clump')} * along, 0.0);
  let up: f32 = rnd(who, child, 92u) * 2.0 - 1.0;
  let ang: f32 = 6.2831853 * rnd(who, child, 93u);
  let o: vec3f = vec3f(vec2f(cos(ang), sin(ang)) * sqrt(max(1.0 - up * up, 0.0)), up) * far;
${c.wired('row0') ? `  let r: vec3f = vec3f(dot(${c.in('row0', 'U.grid * 0.5')}.xyz, o), dot(${c.in('row1', 'U.grid * 0.5')}.xyz, o), dot(${c.in('row2', 'U.grid * 0.5')}.xyz, o));
` : '  let r: vec3f = o;\n'}  let lens: vec4f = ${LENS(c)};
  let k: f32 = max(lens.y * mix(1.0, lens.x / max(lens.x - at.z, 0.01 * lens.x), lens.z), 0.0);
  return at + vec3f(r.xy * k, r.z);`, ', at: vec3f, line: f32, along: f32, child: u32');

// mode: '' in the order of the rows; 'depth' sorted, in its own colour; 'far' how far it is; or a function that gives
// kernel text for the colour, sorted (lineslight.js): it may name spot (where this end is in front of the camera), run
// (the way of the line there) and tint (the colour of the point, with its coverage in it).
export function piece(c, mode = '') {
  const many = manyOf(c), deep = !!mode, light = typeof mode === 'function', pic = c.choice('grid') === 'picture';
  const place = (q, i) => (many > 1 ? `  ${q}.pos = ${beside(c)}(vec2f(0.0), ${q}.pos, ${line ? `${q}.${line}` : '0.0'}, ${far(q, i)}, child);\n` : '');
  const at = (q) => `${spotOf(c)}(vec2f(0.0), ${q}.pos)`;
  const pts = c.pts('points'), line = lineOf(c), along = c.named('id') ? c.named('u') : c.named('along');
  const closed = c.choice('ends') === 'closed';
  const other = (a, b) => (line ? `abs(${a}.${line} - ${b}.${line}) > 0.5` : 'false');
  const far = (q, i) => (along ? `clamp(${q}.${along}, 0.0, 1.0)` : `clamp(f32(${i}) / max(${c.u('n')} - 1.0, 1.0), 0.0, 1.0)`);
  // The first (or the last) row of the line that point q is of. The rows of a line lie together, so it is found by halving.
  const end = (name, q, first) => (!line ? `${name} = ${first ? '0' : 'count - 1'};` : `
    var lo: i32 = ${first ? '0' : 'k'};
    var hi: i32 = ${first ? 'k' : 'count - 1'};
    for (var t: i32 = 0; t < 20; t++) {
      if (lo >= hi) { break; }
      let mid: i32 = ${first ? '(lo + hi) / 2' : '(lo + hi + 1) / 2'};
      let m: Point = ${pts}(u32(mid));
      if (${other('m', q)}) { ${first ? 'lo = mid + 1' : 'hi = mid - 1'}; } else { ${first ? 'hi = mid' : 'lo = mid'}; }
    }
    ${name} = lo;`);
  // The row after (or before) row "at" of the same line as q, or -1.
  const step = (name, at, q, next) => `  var ${name}: i32 = ${at} ${next ? '+' : '-'} 1;
  if (${name} ${next ? '>= count' : '< 0'}) { ${name} = -1; }
  if (${name} >= 0) { let o: Point = ${pts}(u32(${name})); if (${other('o', q)}) { ${name} = -1; } }
` + (closed ? `  if (${name} < 0) { ${end(name, q, next)} }
` : '');
  return `  var s: Splat;
  s.pos = vec4f(0.0);
  s.col = vec4f(0.0);
  s.fw = 1.0;
  let count: i32 = i32(${c.u('n')} + 0.5);
  let k: i32 = i32(i${many > 1 ? ` / ${many}u` : ''});
${many > 1 ? `  let child: u32 = i % ${many}u;\n` : ''}  if (k >= count) { return s; }
  ${many > 1 ? 'var' : 'let'} a: Point = ${pts}(${many > 1 ? 'u32(k)' : 'i'});
  if (a.size <= 0.0) { return s; }
${step('kb', 'k', 'a', true)}  if (kb < 0 || kb == k) { return s; }
  ${many > 1 ? 'var' : 'let'} b: Point = ${pts}(u32(kb));
  if (b.size <= 0.0) { return s; }
${place('a', 'k')}${place('b', 'kb')}  let d: vec2f = b.pos.xy - a.pos.xy;
  if (length(d) < 0.0001) { return s; }
  let way: vec2f = d / length(d);
  let last: bool = corner.x > 0.0; // this corner of the quad is at b
  // The point on the other side of this end: the bend there is shared with the next piece.
  var bend: vec2f = way;
${light ? `  let ends0: vec3f = ${at('a')};
  let onto: vec3f = ${at('b')};
  let part: vec3f = (onto - ends0) / max(length(onto - ends0), 0.00001);
  var run: vec3f = part;
` : ''}  if (last) {
  ${step('kq', 'kb', 'b', true)}
    if (kq >= 0) {
      ${many > 1 ? 'var' : 'let'} q: Point = ${pts}(u32(kq));
${place('q', 'kq')}      let e: vec2f = q.pos.xy - b.pos.xy;
      if (q.size > 0.0 && length(e) > 0.0001) { bend = way + e / length(e);${light ? ` let f: vec3f = ${at('q')} - onto; run = part + f / max(length(f), 0.00001);` : ''} }
    }
  } else {
  ${step('kq', 'k', 'a', false)}
    if (kq >= 0) {
      ${many > 1 ? 'var' : 'let'} q: Point = ${pts}(u32(kq));
${place('q', 'kq')}      let e: vec2f = a.pos.xy - q.pos.xy;
      if (q.size > 0.0 && length(e) > 0.0001) { bend = way + e / length(e);${light ? ` let f: vec3f = ends0 - ${at('q')}; run = part + f / max(length(f), 0.00001);` : ''} }
    }
  }
  if (length(bend) < 0.01) { bend = way; } // it turns right back
  bend = bend / length(bend);
  let cellsz: f32 = ${(deep || pic) && mode !== 'far' ? cellOf(c) : c.scale};
  let ext: vec2f = ${(deep || pic) && mode !== 'far' && c.choice('grid') !== 'half' ? 'U.view / U.cell' : 'ceil(U.grid / cellsz) * cellsz'};
  let t: f32 = select(${far('a', 'k')}, ${far('b', 'kb')}, last);
  let want: f32 = select(a.size, b.size, last) * ${c.u('width')} * mix(${c.u('start')}, ${c.u('end')}, t);
  // Never narrower than a cell of this grid: a thin line then is fainter, not broken. Half a cell more for the rim.
  let r: f32 = max(want, 0.5 * cellsz);
  let wide: f32 = r + 0.5 * cellsz;
  let off: vec2f = vec2f(-bend.y, bend.x) * (corner.y * wide / max(dot(bend, way), ${SHARP}));
  let here: f32 = select(0.0, 1.0, last);
  s.pos = vec4f((mix(a.pos.xy, b.pos.xy, here) + off) / ext, 1.0, 0.5);
  s.col = mix(a.col, b.col, here) * (${c.u('gain')} * want / r);
  s.fw = cellsz / wide;
${dashed(c) ? pattern(c, line, end, deep) : ''}${deep ? `  let z: f32 = mix(a.pos.z, b.pos.z, here);
  s.pos.w = 0.5 - atan(z / U.grid.y) * 0.3183099;
` : ''}${mode === 'far' ? `  // (a cell wider than the line, so every bit of its picture has a depth)
  // A line that lies on a surface is in front of it, by its own thickness and what a cell of a slope is off.
  s.col = vec4f(vec3f(${LENS(c)}.x - z - r - 2.0 * cellsz), s.col.a);
` : deep ? `  let tint: vec4f = mix(a.col, b.col, here);
  // How see-through it is here, and its colour on its own.
  s.col = vec4f(tint.rgb / max(tint.a, 0.0001) * ${c.u('gain')}, tint.a * min(want / r, 1.0));
  // A place in the rhythm of its own, and how far along in cells of the picture.
  s.more.z = rnd(${line ? `u32(abs(a.${line}) + 0.5)` : '0u'}, ${many > 1 ? 'child + 1u' : '1u'}, 94u) + f32(k) * 0.754877;
  s.more.w = length(d) * here / cellsz;
${light ? `  let spot: vec3f = mix(ends0, onto, here);
  run = run / max(length(run), 0.00001);
${mode(c)}` : ''}` : ''}  return s;`;
}

// Where this corner is along its line, counted in the pattern, and half the width of the quad there.
function pattern(c, line, end, deep = false) {
  c.read(c.grid + '_l');
  const at = (row) => `${c.grid}_lRaw(vec2i(${row} % ${ACROSS}, ${row} / ${ACROSS})).x`;
  return `  let whole: f32 = max(${c.u('dash')} + ${c.u('gap')}, 0.01);
  var far: f32 = ${at('k')} + length(d) * here;
` + (c.choice('ends') === 'closed' ? `  // A closed line takes a whole number of them, so there is no seam.
  var tail: i32 = k;
  { ${end('tail', 'a', false)} }
  var head: i32 = k;
  { ${end('head', 'a', true)} }
  let h: Point = ${pts(c)}(u32(head));
  let e2: Point = ${pts(c)}(u32(tail));
  let all: f32 = ${at('tail')} + length(h.pos.xy - e2.pos.xy);
  far = far * max(floor(all / whole + 0.5), 1.0) * whole / max(all, 0.0001);
` : '') + `  let shift: f32 = (${c.u('offset')} + ${c.u('speed')} * U.time) / whole + ${c.u('vary')} * rnd(${line ? `u32(abs(a.${line}) + 0.5)` : '0u'}, 41u, 7u);
  s.more${deep ? '.x' : ''} = ${deep ? 'far - (shift - floor(shift)) * whole;\n  s.more.y = wide' : 'vec2f(far - (shift - floor(shift)) * whole, wide)'};
`;
}
const pts = (c) => c.pts('points');

// Across the line: whole up to a cell from the side, or fading from the middle.
function side(c) {
  if (dashed(c)) return `  let whole: f32 = max(${c.u('dash')} + ${c.u('gap')}, 0.01);
  // From the middle of the nearest dash.
  let x: f32 = abs(more.x - ${c.u('dash')} * 0.5 - whole * floor((more.x - ${c.u('dash')} * 0.5) / whole + 0.5));
` + (c.choice('pattern') === 'pulse'
    ? `  let near: f32 = 0.5 + 0.5 * cos(3.14159265 * clamp(2.0 * x / max(${c.u('dash')}, 0.01), 0.0, 1.0));
  return col * clamp((1.0 - abs(uv.y)) / max(fw, ${c.u('soft')}), 0.0, 1.0) * mix(${c.u('rest')}, 1.0, near);`
    : (c.choice('caps') === 'round'
      ? `  let past: f32 = max(x - ${c.u('dash')} * 0.5, 0.0);
  return col * clamp((1.0 - length(vec2f(past / more.y, uv.y))) / max(fw, ${c.u('soft')}), 0.0, 1.0);`
      : `  return col * clamp((1.0 - abs(uv.y)) / max(fw, ${c.u('soft')}), 0.0, 1.0) * clamp(max(0.5 - (x - ${c.u('dash')} * 0.5) / (fw * more.y), 1.0 - ${c.u('gap')} / (fw * more.y)), 0.0, 1.0);`));
  return `  return col * clamp((1.0 - abs(uv.y)) / max(fw, ${c.u('soft')}), 0.0, 1.0);`;
}

// The same for lines that are sorted: a cell is the line or it is not.
export function cut(c) {
  return `${side(c).replace('  return col * ', '  var cover: f32 = ')}
${c.choice('pattern') === 'solid' ? `  if (${c.u('soft')} <= 0.001) { cover = select(0.0, 1.0, cover >= 0.5); }\n` : ''}  let gone: f32 = fract(more.z + floor(more.w) * 0.6180340);
  // (a cell of a very thin line covers for a part, so its tip fades and does not fall apart in dots)
  let part: f32 = clamp(cover * col.a, 0.0, 1.0);
  let much: f32 = select(1.0, ${THIN}, part < 0.4);
  if (part <= min(gone, 0.996) * much) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(col.rgb * much, much);`;
}
