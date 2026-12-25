// bbops live — cells that let go: Cells to Points and Render Cells.
//
// Cells to Points gives every cell of a pattern a point, in its middle. From there on it is a point like any other: a
// Points block makes it fall, a Point Target brings it home. Render Cells draws the piece of the picture that belongs to
// the cell on that point, as a card with a thickness (the card of cells.js).
//
// Finding the cells. A pattern is a function: it has no list of its cells. So the canvas is divided in squares, one per row,
// and every row looks at a few places in its square for a cell with its middle in that same square. A middle lies in one
// square only, so no cell comes twice. Two middles in one square give one point: then "look" has to be higher.
//
// What a piece looks like is read from the pattern at the home of its point, not at the point. So the pattern has to stand
// still while the pieces fly.

import { CELLS, TURN, edge, halfOf, middle, outside, part, slab } from './cells.js';
import { sized, unitPct } from './box.js';

// In how many places a row looks for its cell.
const SPOTS = 9; // three by three

// The circle around the cell with its middle at p. A pattern that does not say how large its cells are is felt out: from
// the middle in all directions, in steps as long as the distance to the edge. Its half size is then the mean of what was
// found: the point of a Cellular Noise can lie right next to a border, so the distance there says nothing about the cell.
// Gives the half size (x, y) and the circle around it (z), and for a cell that was felt out both in one number (w). That
// takes hundreds of looks at the pattern, so it is done once for every point, which carries that number as "reach": half
// sizes in halves of a grid cell and circles in steps of two, so it holds them exactly.
const roundOf = (c) => c.fn('round', 'vec4f', () => (c.wired('cell_size') || !c.wired('cell_distance') ? `  let half2: vec2f = ${halfOf(c, 'p', 'p')};
  return vec4f(half2, length(half2), 0.0);` : `  let half2: vec2f = ${halfOf(c, 'p', 'p')};
  let id: f32 = ${part(c, 'id', 'vec4f(0.0)')}.x;
  var most: f32 = half2.x;
  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < 32; k++) {
    let way: vec2f = vec2f(cos(f32(k) * 0.19634954), sin(f32(k) * 0.19634954));
    var t: f32 = half2.x;
    for (var j: i32 = 0; j < 20; j++) {
      let d: f32 = ${outside(c)}(p + way * t, id, 0.0);
      if (d >= 0.0) { break; }
      t = t + max(-d, 0.25);
    }
    most = max(most, t);
    sum = sum + t * t;
  }
  let mean: f32 = clamp(floor(sqrt(sum / 32.0) * 2.0 + 0.5), 1.0, 4095.0);
  let around: f32 = clamp(ceil(most * 0.625), 1.0, 2047.0);
  return vec4f(vec2f(mean * 0.5), around * 2.0, around * 4096.0 + mean);`));

// Do the points bring that number along? (Points of a pattern that says its sizes do not need it.)
const carries = (c) => !c.wired('cell_size') && c.wired('cell_distance') && !!c.named('reach') && c.slot('reach') === 'd';

export const cellsToPoints = {
  group: 'Points', title: 'Cells to Points', also: ['Tiles to points', 'Pattern to points', 'Point per cell', 'Point per tile', 'Shatter', 'Break up', 'Pieces', 'Centroids'],
  help: 'Gives every cell of a pattern a point in its middle, as large as the cell. The points are like any others: draw something on each of them, or wire them into a Points Begin (with "number" on "as source") so the cells fall, blow away and come back. ' +
    'A Render Cells after that draws the pieces of the picture on them. The point carries the number of its cell as "id".',
  uses: ['a floor of tiles that falls down where you click', 'a dot, a letter or an arrow in the middle of every tile'],
  in: [CELLS,
    { name: 'colour', type: 'color', help: 'a picture that gives every point the colour it has in the middle of the cell' },
    { name: 'mask', type: 'mono', label: 'mask', help: 'which cells get a point: those where it is above 0.5 in the middle, or anywhere in the cell (see "keep")' }],
  types: { out: 'points' },
  names: () => [{ name: 'id', slot: 'c' }, { name: 'reach', slot: 'd' }],
  params: {
    look: { v: 8192, min: 16, max: 65536, soft: [256, 16384], step: 1, port: false, help: 'in how many squares of the canvas it looks for a cell. More finds smaller cells: raise it when cells are left out' },
    margin: { v: 300, min: 0, max: 4000, soft: [0, 1000], px: true, help: 'how far outside the canvas it looks as well, in pixels: a cell that is only partly in sight can have its middle out there' },
    size: { v: 1, min: 0, max: 10, soft: [0, 2], help: 'how large the points are: 1 is as large as the cell' },
    keep: { needs: 'mask', v: 'middle', choice: ['middle', 'any part'], help: 'which cells the mask keeps: those whose middle is in it, or every cell that has any part in it. "any part" with the letters of a Text as the mask and a Render Cells with those letters as its "source" cuts the letters themselves into pieces: the outer edge of every piece is the edge of the letter, as sharp as the letter' },
  },
  count: (get) => Math.max(1, Math.round(get('look'))),
  out: { out: (c) => {
    // the middle of the cell at a place, and its number
    const find = c.fn('cell', 'vec3f', () => `  return vec3f(${middle(c)}, ${part(c, 'id', 'vec4f(0.0)')}.x);`);
    return `  let whole: vec2f = U.grid + 2.0 * ${c.u('margin')};
  let look: f32 = max(floor(${c.u('look')} + 0.5), 1.0);
  let nx: f32 = clamp(floor(sqrt(look * whole.x / whole.y)), 1.0, look);
  let ny: f32 = max(floor(look / nx), 1.0);
  let row: f32 = floor((f32(i) + 0.5) / nx);
  let col: f32 = f32(i) - row * nx;
  let sq: vec2f = whole / vec2f(nx, ny);
  let lo: vec2f = vec2f(col, row) * sq - ${c.u('margin')};
  var at: vec3f = vec3f(0.0);
  var ok: f32 = 0.0;
  for (var k: i32 = 0; k < ${SPOTS}; k++) {
    if (row >= ny) { break; } // (a half row at the end has no square)
    let j: i32 = (k + 4) % ${SPOTS}; // the middle first
    let m: vec3f = ${find}(lo + sq * (vec2f(f32(j % 3), f32(j / 3)) * 2.0 + vec2f(1.0)) / 6.0);
    if (m.x >= lo.x && m.y >= lo.y && m.x < lo.x + sq.x && m.y < lo.y + sq.y) { at = m; ok = 1.0; break; }
  }
${!c.wired('mask') ? '' : c.choice('keep') === 'any part' ? `  // any part of the cell in the mask: the middle, and two rings of places that belong to this same cell
  var touched: bool = ${c.in('mask', 'at.xy')}.x > 0.5;
  let reach: vec4f = select(vec4f(0.0), ${roundOf(c)}(at.xy), ok > 0.5);
  for (var k: i32 = 0; k < 24; k++) {
    if (touched || ok < 0.5) { break; }
    let r: f32 = reach.z * select(0.45, 0.9, k >= 8);
    let w: f32 = select(f32(k) * 0.7853982, f32(k - 8) * 0.3926991, k >= 8); // eight places half way out, sixteen near the edge
    let s: vec2f = at.xy + vec2f(cos(w), sin(w)) * r;
    if (${c.in('mask', 's')}.x > 0.5 && abs(${find}(s).z - at.z) < 0.00001) { touched = true; }
  }
  if (!touched) { ok = 0.0; }
` : `  if (${c.in('mask', 'at.xy')}.x <= 0.5) { ok = 0.0; }\n`}  // (no cell here: the age says how long a Points Begin waits before it asks again. Most rows have none, and looking costs
  // the most of all. Rows next to each other wait as long, so a video card can leave them out together)
  if (ok < 0.5) { return mkPoint(vec3f(0.0), -0.25 - 0.25 * rnd(i / 512u, 3u, 71u), vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, f32(i), 0.0); }
  let felt: vec4f = ${roundOf(c)}(at.xy);
  let half2: vec2f = felt.xy;
  var q: Point = mkPoint(vec3f(at.xy, 0.0), 0.0, vec3f(0.0), 0.0, ${c.wired('colour') ? c.in('colour', 'at.xy') : 'vec4f(1.0)'}, min(half2.x, half2.y) * ${c.u('size')}, 0.0, f32(i), 0.0);
  q.c = at.z;
  q.d = felt.w;
  return q;`;
  } },
};

// Whether the pieces at home read the pattern from the grid of the first step (a pattern with cells of its own), and how:
// the pixel the place lies in, read as the function outside() of cells.js would work it out with no gap.
const atHome = (c) => c.wired('cell_distance');
const homeAt = (c, at, own) => `${c.fn('homed', 'f32', () => { c.read(c.gridB); return `  let e: vec4f = ${c.gridB}Raw(clamp(vec2i(floor(p * U.cell * U.render / U.view)), vec2i(0), vec2i(U.render) - vec2i(1)));
  if (abs(e.y - own) > 0.00001) { return abs(e.x) + 1.0; }
  return e.x;`; }, ', own: f32')}(${at}, ${own})`;
// On the Web target a piece that has left home reads that grid too, where the place lies on the canvas: the distance
// mixed between the four pixels around it (it goes on smoothly over an edge), the number of the pixel it lies in. The
// pattern itself is asked up to 29 times for a pixel beside a thick piece, by every piece whose square holds that pixel:
// most of what Render Cells costs on a weak video card. An edge can lie half a pixel off. Beyond the canvas: the pattern.
const keptOutside = (c, out) => c.fn('keptOutside', 'f32', () => { c.read(c.gridB); return `  let q: vec2f = p * U.cell * U.render / U.view;
  if (q.x < 0.5 || q.y < 0.5 || q.x > U.render.x - 0.5 || q.y > U.render.y - 0.5) { return ${out}(p, own, gap); }
  let last: vec2i = vec2i(U.render) - vec2i(1);
  let o: vec2i = vec2i(floor(q - 0.5));
  let t: vec2f = fract(q - 0.5);
  let d: f32 = mix(mix(${c.gridB}Raw(min(o, last)).x, ${c.gridB}Raw(min(o + vec2i(1, 0), last)).x, t.x), mix(${c.gridB}Raw(min(o + vec2i(0, 1), last)).x, ${c.gridB}Raw(min(o + vec2i(1, 1), last)).x, t.x), t.y);
  if (abs(${c.gridB}Raw(min(vec2i(floor(q)), last)).y - own) > 0.00001) { return abs(d) + 1.0 + gap; }
  return d + gap;`; }, ', own: f32, gap: f32');
// How much nearer than the circle around a card its eye can bring an edge: the eye is "eye" times that circle away.
const EYE = (c) => `exp2(mix(6.0, 1.3, clamp(${c.u('perspective')}, 0.0, 1.0)))`;
export const renderCells = {
  group: 'Points', title: 'Render Cells', also: ['Draw pieces', 'Shards', 'Tiles on points', 'Shatter', 'Debris', 'Fragments', 'Render tiles'],
  help: 'Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it goes, with its size and turn. Wire the same "cells" into both. ' +
    'A piece is a card with a thickness: "tumble" tips it over as it gets further from home. A later point lies over an earlier one. The pattern has to stand still, because a piece is cut out of it anew in every picture.',
  uses: ['a photo that breaks into pieces and falls', 'tiles that blow away in the wind and fly back into place'],
  in: [{ name: 'points', type: 'points', help: 'the points of a Cells to Points, after anything that moves them' },
    CELLS,
    { name: 'source', type: 'color', help: 'the picture that is cut up. Nothing wired: pieces in the colour of their point' },
    { name: 'back', type: 'color', help: 'what is on the back of a piece. Nothing wired: the same picture, darker' }],
  types: { out: 'color' },
  reads: () => ['home', 'reach'],
  params: {
    scale: { v: 1, min: 0, max: 10, soft: [0, 2], help: 'makes every piece larger or smaller; at 1 a point that has not changed gives a piece that fits' },
    gap: { v: 0, min: 0, max: 200, soft: [0, 40], px: true, help: 'takes this much off the edges, in pixels, so there is room between the pieces' },
    tumble: { v: 120, min: -3600, max: 3600, soft: [-720, 720], help: 'how far a piece has tipped over once it is its own size away from home, in degrees. 0 keeps it flat' },
    turn: { v: 40, min: -3600, max: 3600, soft: [-360, 360], help: 'the same in the plane of the canvas: how far it has turned, half of the pieces to the left and half to the right' },
    thickness: { v: 12, min: 0, max: 400, soft: [0, 100], px: true, help: 'how thick a piece is, in pixels' },
    unit: unitPct('"gap" and "thickness"'),
    side: { v: [0.85, 0.84, 0.80], help: 'the colour of the edge of a piece' },
    perspective: { v: 0.4, min: 0, max: 1, help: 'how strongly the part of a piece that comes near looks larger' },
    shade: { v: 0.6, min: 0, max: 1, help: 'makes a piece darker as it turns away from you' },
  },
  hold: {
    prec: 'f16', scale: () => 1,
    // First the pattern at every pixel, once: how far its edge is and the number of its cell. A piece at home reads that
    // instead of working out the pattern again, and the pieces around a pixel overlap many times over (their squares hold
    // the circle around a long shard). The same numbers as the pattern gives there, to the last bit but where a pixel
    // lies within a millionth of an edge.
    steps: (c) => [...(atHome(c) ? [{ to: 'b', full: 'one', prec: 'f32', body: (c) => `  return vec4f(${edge(c)}, ${part(c, 'id', 'vec4f(0.0)')}.x, 0.0, 0.0);` }] : []), {
      to: '', full: 'one', count: 'points', blend: () => 'over', more: 4,
      // more: the home of the piece, how far it has tipped, and in one number how much larger it is than its cell (in
      // sixteenths) and, behind the point, the number of the cell. So no pixel has to work that number out at the home again.
      splat: (c) => {
        return `  let q: Point = ${c.pts('points')}(i);
  if (q.size <= 0.0) { return Splat(vec4f(0.0), vec4f(0.0), 1.0, vec4f(0.0)); }
  ${carries(c) ? `let known: f32 = floor(q.d / 4096.0);
  let cell: vec3f = max(vec3f(vec2f(q.d - known * 4096.0) * 0.5, known * 2.0), vec3f(0.5));` : `let cell: vec3f = max(${roundOf(c)}(q.home.xy).xyz, vec3f(0.5));`}
  let small: f32 = min(cell.x, cell.y);
  let grow: f32 = q.size * ${c.u('scale')} / small;
  // (a piece that comes home on a spring is there once nobody can see the difference)
  let off: vec3f = select(q.pos - q.home, vec3f(0.0), length(q.pos - q.home) * U.cell < 0.1);
  let far: f32 = length(off) / (2.0 * small);
  let spin: f32 = q.turn + far * ${c.u('turn')} * 0.01745329 * select(-1.0, 1.0, rnd(i, 7u, 91u) > 0.5) * (0.4 + 0.6 * rnd(i, 7u, 92u));
  // (0 is only for a piece that has not moved at all: see below)
  let tilt: f32 = select(0.0001, 0.0, far == 0.0 && q.turn == 0.0) + far * ${c.u('tumble')} * 0.01745329 * (0.4 + 0.6 * rnd(i, 7u, 93u));
  // the circle around the card, as the eye sees it when an edge comes near
  let eye: f32 = ${EYE(c)};
  let r: f32 = (cell.z + ${sized(c, 'thickness')} * 0.5) * eye / (eye - 1.0);
  let ca: f32 = cos(spin);
  let sa: f32 = sin(spin);
  let to: vec2f = vec2f(corner.x * ca - corner.y * sa, corner.x * sa + corner.y * ca) * r * grow;
  var s: Splat;
  s.pos = vec4f((q.home.xy + off.xy + to) * U.cell / U.view, select(0.0, 1.0, grow > 0.0), 0.0);
  s.col = q.col;
  s.more = vec4f(q.home.xy, tilt, ceil(clamp(grow, 0.0, 4000.0) * 16.0) + clamp(${part(c, 'id', 'vec4f(0.0)', 'q.home.xy')}.x, 0.0, 1.0) * 0.999);
  s.fw = r;
  return s;`;
      },
      frag: (c) => {
        const out = outside(c), walked = atHome(c) && c.level === 'low' ? keptOutside(c, out) : out;
        const card = c.fn('card', 'vec4f', () => `  let m: vec2f = more.xy;
  let id: f32 = fract(more.w) / 0.999;
  let axis: f32 = id * 6.2831853;
  let gap: f32 = max(${sized(c, 'gap')}, 0.0) * 0.5;
  let h: f32 = max(${sized(c, 'thickness')}, 0.0) * 0.5;
  let ct: f32 = cos(more.z);
  let st: f32 = sin(more.z);
  let far1: f32 = ${EYE(c)};
  let reach: f32 = fw * (far1 - 1.0) / far1 - h; // the circle around the cell
  let eye: f32 = far1 * reach;
  let size: f32 = floor(more.w) / 16.0 * U.render.x * U.cell / U.view.x; // pixels of the picture in a grid cell of the card
  let v: vec2f = ${TURN('p', 'axis')};
${slab(c, walked, 'reach')}`, ', fw: f32, more: vec4f');
        const src = c.wired('source') ? c.in('source', 'at') : 'vec4f(1.0)';
        return `  var hit: vec4f = vec4f(0.0);
  // At home every pixel belongs to one piece, wholly (one that lies right on the edge to both): two soft edges next to each other would show as a line.
  if (more.z == 0.0 && ${sized(c, 'gap')} <= 0.0) {
    let d: f32 = ${atHome(c) ? homeAt(c, 'more.xy + uv * fw', 'fract(more.w) / 0.999') : `${out}(more.xy + uv * fw, fract(more.w) / 0.999, 0.0)`}; // (from 1 on it is in another cell)
    hit = vec4f(uv * fw, 1.0, select(0.0, 1.0, d < 0.02 || (d >= 1.0 && d < 1.02)));
  } else { hit = ${card}(uv * fw, fw, more); }
  if (hit.w <= 0.0) { return vec4f(0.0); }
  let at: vec2f = more.xy + hit.xy;
  let facing: f32 = abs(cos(more.z));
  var got: vec4f = vec4f(${c.u('side')}, 1.0) * mix(1.0, 0.6 + 0.4 * abs(sin(more.z)), ${c.u('shade')});
  if (hit.z > 0.5) { got = ${src}; got = vec4f(got.rgb * mix(1.0, facing, ${c.u('shade')}), got.a); }
  if (hit.z < -0.5) { got = ${c.wired('back') ? c.in('back', 'at') : `${src} * vec4f(vec3f(0.45), 1.0)`}; got = vec4f(got.rgb * mix(1.0, facing, ${c.u('shade')}), got.a); }
  return got * hit.w * col;`;
      },
    }],
  },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
