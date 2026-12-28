// bbops live — the cells of a pattern: which tile a place lies in, and what a tile knows of itself.
//
// Every layout answers one question, "which tile is this place in", with the middle of that tile and half its size. All
// outputs of a Tile Pattern follow from that, so another layout keeps every wire behind it. A brick wall as it always
// was (tileAt in nodes.js) keeps its own kernel text, so older graphs draw what they drew.
//
//   cell   vec4f   the middle (x, y) and half the size (z, w), in grid cells, in the pattern before it is turned, from the
//                  middle of the canvas. A triangle that points the other way has a negative w
//   id     f32     a random number from 0 to 1 for that tile
//
// "split" cuts a tile in two, again and again. Which way it is cut, where it stops and where it reads "density" go by
// the tile as it is at rest, so a cut that swings never makes a tile jump. A cut that is not wholly there yet (a "levels" between two whole
// numbers, a chance that rises) opens from the side: the one half keeps the number of the tile it came from, so nothing changes colour at once.

import { flowPhase, flowWay, TIDY } from './flowphase.js';

export const LAYOUTS = ['brick', 'grid', 'herringbone', 'basket', 'windmill', 'hopscotch', 'hexagon', 'triangle', 'split', 'polar'];
// "polar": rings around the middle, each cut in wedges. Its cell is another four numbers: the radius of the middle of the
// ring, the angle of the middle of the wedge (0 to 2 pi, from the left, clockwise on the screen), half the width of the
// ring and half the angle of a wedge. POLAR gives ring and wedge as whole numbers, and "da": how far around from the
// middle of the wedge, with its sign.
const TAU = '6.28318531';
const POLAR = (c) => `  let w: f32 = max(${c.u('width')}, 1.0);
  let n: f32 = max(floor(${c.u('wedges')} + 0.5), 1.0);
  let ring: f32 = floor(length(q) / w);
  let turned: f32 = ring * ${c.u('shift')};
  let around: f32 = (atan2(q.y, q.x) + 3.14159265) / ${TAU} * n - turned;
  let wedge: f32 = floor(around);
  let da: f32 = (around - wedge - 0.5) * ${TAU} / n;
`;
const H = '0.8660254';

// With a "flow" wired in, the tiles lie in the frame of the flow (flowphase.js): a block of the layout that repeats
// exactly, four times over each way, is laid along the flow and across it, so every tile keeps its shape and its
// neighbours. "split" cuts from one large tile and "polar" turns around the middle of the canvas: those ignore the flow.
// [along, across] in grid cells, and the spacing of the waves. ("tidy" is a part of a tile, not of the block)
const FLOWING = {
  grid: ['max(${w}, 1.0) * 4.0', 'max(${h}, 1.0) * 4.0', 'min(max(${w}, 1.0), max(${h}, 1.0))'],
  brick: ['max(${w}, 1.0) * 4.0', 'max(${h}, 1.0) * 4.0', 'min(max(${w}, 1.0), max(${h}, 1.0))'],
  herringbone: ['max(${w}, 1.0) * 4.0', 'max(${w}, 1.0) * 4.0', 'max(${w}, 1.0) * 0.5'],
  basket: ['max(${w}, 1.0) * 4.0', 'max(${w}, 1.0) * 4.0', 'max(${w}, 1.0) * 0.5'],
  windmill: ['max(${w}, 1.0) * 6.0', 'max(${w}, 1.0) * 6.0', 'max(${w}, 1.0) * 0.5'],
  hopscotch: ['max(${w}, 1.0) * 5.0', 'max(${w}, 1.0) * 5.0', 'max(${w}, 1.0) * 0.5'],
  hexagon: ['max(${w}, 1.0) * 4.0', 'max(${w}, 1.0) * 3.4641016', 'max(${w}, 1.0) * 0.5'],
  triangle: ['max(${w}, 1.0) * 4.0', 'max(${w}, 1.0) * 3.4641016', 'max(${w}, 1.0) * 0.5'],
};
export const FLOW_LAYOUTS = Object.keys(FLOWING);
const flowed = (c) => c.wired('flow') && FLOWING[c.choice('layout')];
// The turned place q, as every layout sees it.
const place = (c, at = 'p') => {
  const turned = `  let v: vec2f = ${at} - U.grid * 0.5;
  let ang: f32 = ${c.u('turn')} * 0.01745329;
  let cs: vec2f = vec2f(cos(ang), sin(ang));
`;
  if (!flowed(c)) return turned + '  let q: vec2f = vec2f(v.x * cs.x + v.y * cs.y, v.y * cs.x - v.x * cs.y);\n';
  const [along, across, s] = FLOWING[c.choice('layout')].map((e) => e.replaceAll('${w}', c.u('width')).replaceAll('${h}', c.u('height')));
  return `${turned}  let block: vec2f = vec2f(${along}, ${across});
  let fp: vec2f = ${flowPhase(c)}(${at}, ${s}, vec2f(1.0) / block.yx, cs, 1.0 - (1.0 - ${c.u('tidy')}) * 0.25, ${c.has('seed') ? `u32(${c.u('seed')}) * 101u` : '0u'});
  let q: vec2f = fract(fp.yx) * block;
`;
};
const seedOf = (c, n) => (c.has('seed') ? `${n}u + u32(${c.u('seed')}) * 101u` : `${n}u`);
const sides = (c) => `  let w: f32 = max(${c.u('width')}, 1.0);
  let h: f32 = max(${c.u('height')}, 1.0);
`;
const planks = (c) => `  let n: f32 = max(floor(${c.u('planks')} + 0.5), 1.0);
  let s: f32 = max(${c.u('width')}, 1.0) / n;
  let i: vec2f = floor(q / s);
`;

const WHERE = {
  brick: (c) => `${sides(c)}  let row: f32 = floor(q.y / h);
  let col: f32 = floor(q.x / w + row * ${c.u('shift')});
  return vec4f((col + 0.5 - row * ${c.u('shift')}) * w, (row + 0.5) * h, w * 0.5, h * 0.5);`,
  polar: (c) => `${POLAR(c)}  return vec4f((ring + 0.5) * w, (wedge + 0.5 + turned) * ${TAU} / n, w * 0.5, 3.14159265 / n);`,
  grid: (c) => `${sides(c)}  return vec4f((floor(q.x / w) + 0.5) * w, (floor(q.y / h) + 0.5) * h, w * 0.5, h * 0.5);`,
  herringbone: (c) => `${planks(c)}  let k: f32 = i.x - i.y;
  let m: f32 = k - 2.0 * n * floor(k / (2.0 * n) + 0.0001);
  if (m < n - 0.5) { return vec4f((i.x - m + n * 0.5) * s, (i.y + 0.5) * s, n * 0.5 * s, 0.5 * s); }
  return vec4f((i.x + 0.5) * s, (i.y - (2.0 * n - 1.0 - m) + n * 0.5) * s, 0.5 * s, n * 0.5 * s);`,
  basket: (c) => `${planks(c)}  let b: vec2f = floor(q / (s * n));
  let odd: f32 = fract((b.x + b.y) * 0.5);
  if (odd < 0.25) { return vec4f((b.x + 0.5) * n * s, (i.y + 0.5) * s, n * 0.5 * s, 0.5 * s); }
  return vec4f((i.x + 0.5) * s, (b.y + 0.5) * n * s, 0.5 * s, n * 0.5 * s);`,
  // Four planks around a small square, three by three.
  windmill: (c) => `  let s: f32 = max(${c.u('width')}, 1.0) * 0.5;
  let b: vec2f = floor(q / (s * 3.0)) * 3.0;
  let i: vec2f = floor(q / s) - b;
  var m: vec2f = vec2f(1.5, 1.5);
  var z: vec2f = vec2f(0.5, 0.5);
  if (i.y < 0.5 && i.x < 1.5) { m = vec2f(1.0, 0.5); z = vec2f(1.0, 0.5); }
  else if (i.x > 1.5 && i.y < 1.5) { m = vec2f(2.5, 1.0); z = vec2f(0.5, 1.0); }
  else if (i.y > 1.5 && i.x > 0.5) { m = vec2f(2.0, 2.5); z = vec2f(1.0, 0.5); }
  else if (i.x < 0.5) { m = vec2f(0.5, 2.0); z = vec2f(0.5, 1.0); }
  return vec4f((b + m) * s, z * s);`,
  // Large squares with a small one between them: five units of the grid for every pair.
  hopscotch: (c) => `  let s: f32 = max(${c.u('width')}, 1.0) * 0.5;
  let i: vec2f = floor(q / s);
  let k: f32 = i.x + 3.0 * i.y;
  let m: f32 = k - 5.0 * floor(k / 5.0 + 0.0001);
  if (m > 1.5 && m < 2.5) { return vec4f((i + vec2f(0.5)) * s, vec2f(0.5 * s)); }
  var o: vec2f = vec2f(1.0, 1.0);
  if (m < 0.5) { o = vec2f(0.0, 0.0); } else if (m < 1.5) { o = vec2f(1.0, 0.0); } else if (m < 3.5) { o = vec2f(0.0, 1.0); }
  return vec4f((i - o + vec2f(1.0)) * s, vec2f(s));`,
  hexagon: (c) => `  let w: f32 = max(${c.u('width')}, 1.0);
  let s: vec2f = vec2f(w, w * 1.7320508);
  let a: vec2f = (floor(q / s) + vec2f(0.5)) * s;
  let b: vec2f = floor(q / s + vec2f(0.5)) * s;
  let near: bool = dot(q - a, q - a) < dot(q - b, q - b);
  return vec4f(select(b, a, near), w * 0.5, w * 0.5773503);`,
  triangle: (c) => `  let w: f32 = max(${c.u('width')}, 1.0);
  let g: vec2f = vec2f(q.x / w - q.y / (w * 1.7320508), q.y / (w * ${H}));
  let i: vec2f = floor(g);
  let up: bool = g.x - i.x + g.y - i.y < 1.0;
  let m: vec2f = i + vec2f(select(0.6666667, 0.3333333, up));
  return vec4f((m.x + m.y * 0.5) * w, m.y * w * ${H}, w * 0.5, select(-1.0, 1.0, up) * w * ${H} * 0.5);`,
};

// Cut in two, again and again. base, rest: where the tile is and how large, when no cut swings.
// (a number nested in selects: the one of the list that r points at)
const pick = (r, list) => list.slice(1).reduce((e, v, i) => `select(${e}, ${v}, ${r} == ${i + 1}u)`, list[0]);
const split = (c, back) => {
  const turn = [c.has('phase') && c.u('phase'), c.has('speed') && `U.time * ${c.u('speed')}`].filter(Boolean).join(' + ');
  // (how a cut swings: a wave, or "wander", two waves that never quite repeat)
  const wave = (r) => (c.choice('path') === 'wander'
    ? `(0.6 * sin(6.2831853 * (${r}${turn ? ` + fract(${turn})` : ''})) + 0.4 * sin(6.2831853 * (${r} * 1.7${turn ? ` + 1.618 * (${turn})` : ''}) + 1.3))`
    : `sin(6.2831853 * (${r}${turn ? ` + fract(${turn})` : ''}))`);
  const more = c.wired('density') ? ` * clamp(${c.in('density', 'U.grid * 0.5 + vec2f(m.x * cs.x - m.y * cs.y, m.y * cs.x + m.x * cs.y)')}.x, 0.0, 1.0)` : '';
  return `${sides(c)}  let root: vec2f = floor(q / vec2f(w, h));
  var lo: vec2f = root * vec2f(w, h);
  var size: vec2f = vec2f(w, h);
  var base: vec2f = lo;
  var rest: vec2f = size;
  var key: u32 = pcg(u32(i32(root.x)) ^ pcg(u32(i32(root.y)) ^ pcg(${seedOf(c, 7)})));
  for (var k: i32 = 0; k < 10; k++) {
    let there: f32 = clamp(${c.u('levels')} - f32(k), 0.0, 1.0);
    let step: u32 = u32(k);
${c.choice('cuts') === 'five' ? five(c, more, wave) : ''}    let wide: bool = rest.x > rest.y;
    if (there <= 0.0 || select(rest.y, rest.x, wide) < 2.0 * ${c.u('smallest')}) { break; }
    let m: vec2f = base + rest * 0.5;
    let open: f32 = clamp((select(${c.u('chance')}${more}, 1.0, k < 2) - rnd(key, step, 1u) * 0.999) * 20.0, 0.0, 1.0) * there;
    if (open <= 0.0) { break; }
    let at: f32 = 0.5 + (rnd(key, step, 2u) - 0.5) * 0.7 * ${c.u('uneven')};
    let cut: f32 = 1.0 - (1.0 - at - min(at, 1.0 - at) * 0.9 * ${c.u('swing')} * ${wave('rnd(key, step, 3u)')}) * open;
    let far: bool = select((q.y - lo.y) / size.y, (q.x - lo.x) / size.x, wide) >= cut;
    let part: f32 = select(cut, 1.0 - cut, far);
    let still: f32 = select(at, 1.0 - at, far);
    if (wide) {
      if (far) { lo.x = lo.x + size.x * cut; }
      size.x = size.x * part;
      if (far) { base.x = base.x + rest.x * at; }
      rest.x = rest.x * still;
    } else {
      if (far) { lo.y = lo.y + size.y * cut; }
      size.y = size.y * part;
      if (far) { base.y = base.y + rest.y * at; }
      rest.y = rest.y * still;
    }
    if (far) { key = pcg(key ^ pcg(step + 71u)); }
  }
  return ${back};`;
};

// "five": a tile is cut in five at once, a tile in the middle and four around it like the blades of a windmill. The
// four open from the sides: while a cut is not wholly there, the middle is the whole tile and keeps its number.
const five = (c, more, wave) => {
  const v = (r, x1, y1, x2, y2) => pick(r, [x1, '0.0', x2, x1, '0.0']) + ', ' + pick(r, [y1, '0.0', '0.0', y2, y1]) + ', ' + pick(r, [x2, x2, '1.0', '1.0', x1]) + ', ' + pick(r, [y2, y1, y2, '1.0', '1.0']);
  return `    {
    if (there <= 0.0 || min(rest.x, rest.y) < 3.0 * ${c.u('smallest')}) { break; }
    let m: vec2f = base + rest * 0.5;
    let open: f32 = clamp((select(${c.u('chance')}${more}, 1.0, k < 1) - rnd(key, step, 1u) * 0.999) * 20.0, 0.0, 1.0) * there;
    if (open <= 0.0) { break; }
    let mid: vec2f = vec2f(0.5) + (vec2f(rnd(key, step, 2u), rnd(key, step, 4u)) - vec2f(0.5)) * 0.4 * ${c.u('uneven')};
    let halves: vec2f = vec2f(0.12) + vec2f(rnd(key, step, 6u), rnd(key, step, 7u)) * 0.14;
    let still: vec4f = vec4f(mid - halves, mid + halves);
    let sway: vec2f = vec2f(${wave('rnd(key, step, 3u)')}, ${wave('rnd(key, step, 8u)')}) * 0.1 * ${c.u('swing')};
    let now: vec4f = mix(vec4f(0.0, 0.0, 1.0, 1.0), still + vec4f(sway, sway), open);
    let u: vec2f = (q - lo) / size;
    var r: u32 = 0u;
    if (u.y < now.y && u.x < now.z) { r = 1u; } else if (u.x >= now.z && u.y < now.w) { r = 2u; } else if (u.y >= now.w && u.x >= now.x) { r = 3u; } else if (u.x < now.x && u.y >= now.y) { r = 4u; }
    let a: vec4f = vec4f(${v('r', 'now.x', 'now.y', 'now.z', 'now.w')});
    let b: vec4f = vec4f(${v('r', 'still.x', 'still.y', 'still.z', 'still.w')});
    lo = lo + size * a.xy;
    size = size * (a.zw - a.xy);
    base = base + rest * b.xy;
    rest = rest * (b.zw - b.xy);
    if (r != 0u) { key = pcg(key ^ pcg(step * 5u + r + 71u)); }
    continue;
    }
`;
};

const cellAt = (c) => { const l = c.choice('layout'); return c.fn('cellof', 'vec4f', () => place(c) + (l === 'split' ? split(c, 'vec4f(lo + size * 0.5, size * 0.5)') : WHERE[l](c))); };
// With a flow: where the middle of the tile of this place lies on the grid. The tile lies in the frame of the flow at this
// place (along it, across it), so the way back from the place to the middle of its tile is that frame times how far the
// place is from that middle in the tile. Where the flow runs straight it is the same at every place of a tile.
const flowMid = (c) => c.fn('flowmid', 'vec2f', () => `${place(c)}  let t: vec4f = ${cellAt(c)}(p);
  let k: vec2f = ${flowWay(c)}(${c.in('flow')}.xy, cs);
  let a: vec2f = vec2f(k.y, -k.x);
  return p - a * (q.x - t.x) - k * (q.y - t.y);`);
const idAt = (c) => c.fn('cellid', 'f32', () => {
  const l = c.choice('layout');
  // With a flow the tiles of a block repeat every block: what tells them apart is the tile in the block and where the
  // middle of the tile lies, counted in half blocks of the canvas. Two tiles of the same place in their blocks lie a
  // block apart, so never in the same half block; a tile has one middle, so one number.
  if (flowed(c)) {
    const [along, across] = FLOWING[l].map((e) => e.replaceAll('${w}', c.u('width')).replaceAll('${h}', c.u('height')));
    return `  let t: vec4f = ${cellAt(c)}(p);
  let m: vec2f = floor(t.xy / max(min(${along}, ${across}), 1.0) * 32.0 + vec2f(0.5));
  let at: vec2f = floor(${flowMid(c)}(p) / max(min(${along}, ${across}) * 0.5, 1.0));
  return rnd(u32(i32(m.x) + 256 * (i32(at.x) + 4096)), u32(i32(m.y) + 256 * (i32(at.y) + 4096)), ${seedOf(c, 5)});`;
  }
  if (l === 'split') return place(c) + split(c, 'rnd(key, 5u, 5u)');
  if (l === 'polar') return `${place(c)}${POLAR(c)}  return rnd(u32(i32(wedge - n * floor(wedge / n))), u32(i32(ring)), ${seedOf(c, 5)});`;
  if (l === 'brick') return `${place(c)}${sides(c)}  let row: f32 = floor(q.y / h);
  return rnd(u32(i32(floor(q.x / w + row * ${c.u('shift')}))), u32(i32(row)), ${seedOf(c, 5)});`;
  // The middle of a tile, counted in sixths of the pattern's own unit, is a whole number of its own for every tile.
  const unit = { grid: `vec2f(max(${c.u('width')}, 1.0), max(${c.u('height')}, 1.0))`, triangle: `vec2f(max(${c.u('width')}, 1.0), max(${c.u('width')}, 1.0) * ${H})`, hexagon: `vec2f(max(${c.u('width')}, 1.0), max(${c.u('width')}, 1.0) * ${H})` }[l]
    || (l === 'herringbone' || l === 'basket' ? `vec2f(max(${c.u('width')}, 1.0) / max(floor(${c.u('planks')} + 0.5), 1.0))` : `vec2f(max(${c.u('width')}, 1.0) * 0.5)`);
  return `  let m: vec2f = floor(${cellAt(c)}(p).xy / ${unit} * 6.0 + vec2f(0.5));
  return rnd(u32(i32(m.x)), u32(i32(m.y)), ${seedOf(c, 5)});`;
});

// How far a place is from the edge of its tile, in grid cells, negative inside. The corners round off with "round".
const edgeAt = (c) => c.fn('celledge', 'f32', () => {
  const l = c.choice('layout'), round = c.has('round') ? `clamp(${c.u('round')}, 0.0, 1.0)` : '';
  const head = `${place(c)}  let t: vec4f = ${cellAt(c)}(p);
  let gap: f32 = ${c.u('gap')} * 0.5;
`;
  // (two sides that meet, with the corner between them rounded: a smooth maximum)
  const meet = (a, b, r) => (round ? `  let a: f32 = ${a};
  let b: f32 = ${b};
  let r: f32 = max(${round} * ${r}, 0.0001);
  let s: f32 = max(r - abs(a - b), 0.0) / r;
  return max(a, b) + s * s * r * 0.25` : `  return max(${a}, ${b})`);
  // (a wedge: the two rings it lies between, and its two straight sides, each as far as the place is from that line)
  if (l === 'polar') return `${head}${POLAR(c)}  let far: f32 = length(q);
${meet('abs(far - t.x) - t.z', '-far * sin(clamp(t.w - abs(da), -1.5707963, 1.5707963))', 't.z * 0.7')} + gap;`;
  if (l === 'hexagon') return `${head}  let d: vec2f = abs(q - t.xy);
${meet('d.x', `d.x * 0.5 + d.y * ${H}`, 't.z * 0.7')} - t.z + gap;`;
  if (l === 'triangle') return `${head}  let d: vec2f = vec2f(abs(q.x - t.x), (q.y - t.y) * sign(t.w));
${meet('-d.y', `d.x * ${H} + d.y * 0.5`, 't.z * 0.6')} - t.z * 0.5773503 + gap;`;
  return `${head}  let half2: vec2f = t.zw - vec2f(gap);
${round ? `  let r: f32 = ${round} * max(min(half2.x, half2.y), 0.0);
  let e: vec2f = abs(q - t.xy) - half2 + vec2f(r);
  return length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r;` : `  let e: vec2f = abs(q - t.xy) - half2;
  return length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0);`}`;
});

// A Tile Pattern that says nothing of the new sliders is the brick wall it always was, with the kernel it had.
export const isOldWall = (c) => c.choice('layout') === 'brick' && !c.has('round') && !c.has('seed') && !c.wired('flow');

const polar = (c) => c.choice('layout') === 'polar';
export const TILE_OUT = {
  out: (c) => `  return vec4f(1.0 - smoothstep(-0.5, 0.5, ${edgeAt(c)}(p)));`,
  distance: (c) => `  return vec4f(${edgeAt(c)}(p) * U.cell);`,
  id: (c) => `  return vec4f(${idAt(c)}(p));`,
  cells: (c) => TILE_OUT.id(c), // all of it on one wire (cells.js); seen by itself it is the id
  centre: (c) => (flowed(c) ? `  return vec4f(${flowMid(c)}(p) / U.grid, 0.0, 0.0);` : `  let ${polar(c) ? 'k' : 't'}: vec4f = ${cellAt(c)}(p);
${polar(c) ? '  let t: vec2f = -vec2f(cos(k.y), sin(k.y)) * k.x;\n' : ''}  let ang: f32 = ${c.u('turn')} * 0.01745329;
  let cs: vec2f = vec2f(cos(ang), sin(ang));
  return vec4f(vec2f(t.x * cs.x - t.y * cs.y, t.y * cs.x + t.x * cs.y) / U.grid + vec2f(0.5), 0.0, 0.0);`),
  size: (c) => (polar(c) ? `  let t: vec4f = ${cellAt(c)}(p);
  return vec4f(max(vec2f(2.0 * t.x * sin(min(t.w, 1.5707963)), t.z * 2.0) - vec2f(${c.u('gap')}), vec2f(0.0)) * U.cell, 0.0, 0.0);` : SIZE(c)),
  // (the same promise as every layout: the place, seen from the middle and times the size, is where it is on the canvas)
  place: (c) => (polar(c) ? `${place(c)}  let t: vec4f = ${cellAt(c)}(p);
  let m: vec2f = -vec2f(cos(t.y), sin(t.y)) * t.x;
  return vec4f((q - m) / max(vec2f(2.0 * t.x * sin(min(t.w, 1.5707963)), t.z * 2.0) - vec2f(${c.u('gap')}), vec2f(0.001)) + vec2f(0.5), 0.0, 0.0);` : PLACE(c)),
};
const SIZE = (c) => `  let t: vec4f = ${cellAt(c)}(p);
  return vec4f(max(abs(t.zw) * 2.0 - vec2f(${c.u('gap')}), vec2f(0.0)) * U.cell, 0.0, 0.0);`;
const PLACE = (c) => `${place(c)}  let t: vec4f = ${cellAt(c)}(p);
  let m: vec2f = ${c.choice('layout') === 'triangle' ? 't.xy + vec2f(0.0, t.w / 3.0)' : 't.xy'};
  return vec4f((q - m) / max(abs(t.zw) * 2.0 - vec2f(${c.u('gap')}), vec2f(0.001)) + vec2f(0.5), 0.0, 0.0);`;

export const TILE_TYPES = { out: { type: 'mono', label: 'mask' }, distance: 'mono', id: 'mono', centre: 'vector', size: 'vector', place: 'vector', cells: 'cells' };
const SPLIT = { when: { layout: ['split'] }, late: true };
export const TILE_PARAMS = {
  round: { wakes: true, late: true, v: 0, min: 0, max: 1, help: 'how round the corners are' },
  wedges: { when: { layout: ['polar'] }, late: true, port: true, v: 12, min: 1, max: 96, soft: [2, 36], step: 1, help: 'how many wedges a ring is cut in' },
  planks: { when: { layout: ['herringbone', 'basket'] }, late: true, v: 3, min: 2, max: 8, step: 1, help: 'how many times as long as wide a plank is' },
  levels: { ...SPLIT, tab: 'Split', v: 6, min: 0, max: 10, help: 'how often a tile may be cut in two. Between two whole numbers the last cut opens, so with keys the tiles grow out of each other' },
  chance: { ...SPLIT, tab: 'Split', v: 0.8, min: 0, max: 1, help: 'how likely a tile is to be cut again after the first two cuts: low leaves large tiles among the small ones' },
  uneven: { ...SPLIT, tab: 'Split', v: 0.7, min: 0, max: 1, help: '0 cuts through the middle, 1 anywhere' },
  smallest: { ...SPLIT, tab: 'Split', v: 12, min: 2, max: 400, soft: [2, 100], px: true, help: 'a side that would become shorter than this is not cut' },
  cuts: { ...SPLIT, tab: 'Split', v: 'two', choice: ['two', 'five'], help: '"two" cuts a tile in two, "five" at once in five: a tile in the middle and four around it, as the blades of a windmill' },
  path: { ...SPLIT, tab: 'Motion', v: 'wave', choice: ['wave', 'wander'], help: 'how a cut swings: to and fro as a wave, or "wander", a path that never quite comes back the same' },
  swing: { ...SPLIT, tab: 'Motion', v: 0.5, min: 0, max: 1, help: 'how far the cuts go to and fro, each in its own time' },
  speed: { ...SPLIT, wakes: true, tab: 'Motion', v: 0, min: -3, max: 3, soft: [0, 1], help: 'how fast the cuts swing, in rounds per second: 0.25 is back where it began after 4 seconds, without a jump' },
  phase: { ...SPLIT, wakes: true, tab: 'Motion', v: 0, min: -100, max: 100, soft: [0, 1], help: 'where in their round the cuts are: 1 is all the way round. For keys or a wire' },
  seed: { wakes: true, late: true, v: 0, min: 0, max: 99, step: 1, help: 'another seed gives every tile another "id", and with "split" other tiles' },
  tidy: { ...TIDY, v: 0.9, help: 'with a "flow": 0 lets the rows shift and break often, as cobbles laid by hand; 1 keeps them whole where the flow runs straight' },
};
