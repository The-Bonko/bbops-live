// bbops live — Time Volume: the last moments of a picture stacked into a block in space, now in front and the oldest
// moment at the back. A thing that moves through the picture becomes a solid of its way through time (a sculpture of its
// motion); a cut through the block at a slant is a slit-scan in space.
//
// It keeps the same ring of small pictures as a Time Field (timefield.js) and gives a volume:
//   density  1 inside the solid, 0 outside, with a soft edge of a pixel
//   color    the colour of the picture at that moment (outside it, that of the nearest place inside)
//   sdf      the solid: where the picture passes "threshold". Every moment keeps how far each place is from its edge,
//            found by jump flooding as it is written (see keep); between moments those distances are joined by a smooth
//            curve (see morph), so a shape slides from one moment to the next. Along time it is not a true distance:
//            "reach" says how much of it a ray may walk; lower it when a ray misses a fast thin part.
// The box is as wide and as high as the canvas and "depth" deep; it lies where "x", "y" and "z" say, turned and scaled
// (see ROOM). A cut (CUT) takes away what lies in front of a plane through the block: at a slant it shows, on its face,
// every place of the picture at another moment: a slit-scan, in space.

import { UNIT } from './box.js';
import { turnedTo, PLACE } from './volume.js';
import { ring, ringTile, ringStep, RING_PARAMS } from './timefield.js';
import { stripRead } from './slitstrip.js';
import { LUMA } from '../core/colour.js';

const W = LUMA;

// Kernel text: from a place in the world (p) to "L", the same place in the room of the block (as if it lay unturned on the
// canvas, now at z = depth / 2), with "k" the scale. A distance in that room times k is one in the world.
const ROOM = (c) => `${turnedTo(c)}  let k: f32 = max(${c.u('scale')}, 0.01);
  let L: vec3f = q / k + vec3f(U.grid * 0.5, 0.0);
  let deep: f32 = max(${c.u('depth')}, 0.01) * ${UNIT};
`;
// Kernel text: "cut", how far L lies in front of the plane of the cut (above 0: taken away). The plane goes through the
// middle of the block at "cut" of the way back, leaning "slant" degrees out of the canvas, towards "spin".
const CUT = (c) => `  let sl: f32 = radians(${c.u('slant')});
  let sp: f32 = radians(${c.u('spin')});
  let cn: vec3f = vec3f(sin(sl) * cos(sp), sin(sl) * sin(sp), cos(sl));
  let cut: f32 = dot(L - vec3f(U.grid * 0.5, deep * 0.5 - clamp(${c.u('cut')}, 0.0, 1.0) * deep), cn);
`;

// The picture at a place of the box, as it was then: kernel text of a function (q: vec3f) -> vec4f, with in w how much
// of it is there; nothing outside the box or before the first moment.
const atTime = (c) => c.fn('then', 'vec4f', () => {
  const r = ring(c), every = +c.choice('every'), tile = ringTile(c);
  return `  let deep: f32 = max(${c.u('depth')}, 0.01) * ${UNIT};
  // (clamped: a surface is found a hair outside the block, and must have the colour of its face)
  let uv: vec2f = clamp(q.xy / U.grid, vec2f(0.0), vec2f(1.0));
  let t: f32 = clamp((deep * 0.5 - q.z) / deep, 0.0, 1.0); // 0 in front (now), 1 at the back (the oldest)
  let now: i32 = i32(floor(U.frame / ${every}.0));
  let reach: f32 = f32(min(${r.n - 1}, now));
  let back: f32 = t * reach;
  let s0: i32 = i32(floor(back));
  let last: i32 = i32(reach);
  // (the same smooth curve over four moments as the shape, see morph: a mix of two moments shows a hard step at every
  // moment where an edge of the picture passes, on a slanted cut a ladder)
  let f: f32 = back - f32(s0);
  let h: f32 = 1.0 - f;
  let w: vec4f = vec4f(h * h * h, 3.0 * f * f * f - 6.0 * f * f + 4.0, -3.0 * f * f * f + 3.0 * f * f + 3.0 * f + 1.0, f * f * f) / 6.0;
  let v: vec4f = w.x * ${tile}(uv, now - max(s0 - 1, 0)) + w.y * ${tile}(uv, now - s0)
    + w.z * ${tile}(uv, now - min(s0 + 1, last)) + w.w * ${tile}(uv, now - min(s0 + 2, last));
  return vec4f(v.rgb, 1.0 - smoothstep(-0.5, 0.5, v.a * U.cell));`;
}, ', q: vec3f');

// How far a place of the canvas is from the edge of the solid in one moment, in cells, as the ring keeps it.
// Kernel text of a function (uv: vec2f, slot: i32) -> f32 (uv as "p").
const guess = (c) => c.fn('guess', 'f32', () => `  return ${ringTile(c)}(p, slot).a;`, ', slot: i32');
// The same, read smoothly (a cubic B-spline over 4 x 4 pixels of the tile). Mixed straight between four pixels, as
// "guess" does, the distance bends at every pixel, and a surface lit from the side shows those pixels as dimples; this one
// does not bend, and costs four times the reads, so it is only asked near the surface. (The 16 reads are written out: a
// weight picked by a number that changes in a loop is slow on WebGL2, where the vector is copied to an array first.)
const smooth = (c) => c.fn('smooth', 'f32', () => {
  const r = ring(c);
  return `  let k: i32 = ((slot % ${r.n}) + ${r.n}) % ${r.n};
  let o: vec2i = vec2i(k % ${r.cols}, k / ${r.cols}) * vec2i(${r.w}, ${r.h});
  let at: vec2f = p * vec2f(${r.w}.0, ${r.h}.0) - 0.5;
  let c0: vec2i = vec2i(floor(at));
  let f: vec2f = at - floor(at);
  let g: vec2f = 1.0 - f;
  let wx: vec4f = vec4f(g.x * g.x * g.x, 3.0 * f.x * f.x * f.x - 6.0 * f.x * f.x + 4.0, -3.0 * f.x * f.x * f.x + 3.0 * f.x * f.x + 3.0 * f.x + 1.0, f.x * f.x * f.x) / 6.0;
  let wy: vec4f = vec4f(g.y * g.y * g.y, 3.0 * f.y * f.y * f.y - 6.0 * f.y * f.y + 4.0, -3.0 * f.y * f.y * f.y + 3.0 * f.y * f.y + 3.0 * f.y + 1.0, f.y * f.y * f.y) / 6.0;
  var sum: f32 = 0.0;
${Array.from({ length: 16 }, (_, j) => `  sum = sum + ${c.grid}Raw(o + clamp(c0 + vec2i(${j % 4 - 1}, ${(j >> 2) - 1}), vec2i(0), vec2i(${r.w - 1}, ${r.h - 1}))).a * wx.${'xyzw'[j % 4]} * wy.${'xyzw'[j >> 2]};`).join('\n')}
  return sum;`;
}, ', slot: i32');

// How far a place of the box (in the box's own room, see ROOM) is from the edge of the solid, in cells: the guesses of
// the four moments around it, joined by a smooth curve (a B-spline). Mixing distances, not values, lets a shape that
// moves slide from one moment to the next instead of fading, so a moving dot is a tube, not a stack of coins.
// Kernel text of a function (q: vec3f) -> f32.
const morph = (c) => c.fn('morph', 'f32', () => {
  const r = ring(c), every = +c.choice('every'), g = guess(c), sm = smooth(c);
  return `  let deep: f32 = max(${c.u('depth')}, 0.01) * ${UNIT};
  // (just outside the block, as on its face: the box term of the sdf keeps a ray there)
  let uv: vec2f = clamp(q.xy / U.grid, vec2f(0.0), vec2f(1.0));
  let t: f32 = clamp((deep * 0.5 - q.z) / deep, 0.0, 1.0);
  let now: i32 = i32(floor(U.frame / ${every}.0));
  let last: i32 = min(${r.n - 1}, now);
  let back: f32 = t * f32(last);
  let s0: i32 = i32(floor(back));
  let f: f32 = back - f32(s0);
  // The moments a (newer), b, cc and d (older) around the place; at the ends of the ring the nearest one stands in.
  let sa: i32 = now - max(s0 - 1, 0);
  let sb: i32 = now - s0;
  let sc: i32 = now - min(s0 + 1, last);
  let sd: i32 = now - min(s0 + 2, last);
  // (a cubic B-spline, not a curve through the moments: a shape that moves on between two moments is a little thinner
  // there when its distances are mixed, and a curve through the moments would show that as a ring at every moment. The
  // B-spline mixes as much of the neighbours in at a moment as between two, so the tube is evenly smooth. Its weights are
  // never below 0, so it never overshoots into a ghost.)
  let h: f32 = 1.0 - f;
  let w: vec4f = vec4f(h * h * h, 3.0 * f * f * f - 6.0 * f * f + 4.0, -3.0 * f * f * f + 3.0 * f * f + 3.0 * f + 1.0, f * f * f) / 6.0;
  // The four moments, each asked from one place in the text, in a loop with a count the compiler does not know: the compiler
  // under WebGL2 on Windows writes a function out for every place it is asked from (plan/shade-build-webgl2-26-dec-2026.md).
  let four: i32 = min(4, i32(U.view.x) + 4);
  var gs: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < four; j++) {
    var slot: i32 = sa;
    if (j == 1) { slot = sb; } else if (j == 2) { slot = sc; } else if (j == 3) { slot = sd; }
    let one1: f32 = ${g}(uv, slot);
    if (j == 0) { gs.x = one1; } else if (j == 1) { gs.y = one1; } else if (j == 2) { gs.z = one1; } else { gs.w = one1; }
  }
  let b: f32 = gs.y;
  let cc: f32 = gs.z;
  var m: f32 = dot(w, gs);
  // Near the surface, the same read smoothly, so the light shows no pixels of the kept pictures.
  if (abs(m) < 3.0 * U.grid.x / ${r.w}.0) {
    for (var j: i32 = 0; j < four; j++) {
      var slot: i32 = sa;
      if (j == 1) { slot = sb; } else if (j == 2) { slot = sc; } else if (j == 3) { slot = sd; }
      let one1: f32 = ${sm}(uv, slot);
      if (j == 0) { gs.x = one1; } else if (j == 1) { gs.y = one1; } else if (j == 2) { gs.z = one1; } else { gs.w = one1; }
    }
    m = dot(w, gs);
  }
  // Along time the distance can change by much more than the moments lie apart (a fast shape): divided by how steep it
  // is there, it is nearer a distance a ray can trust.
  // And far from the solid in this moment, it may lie near in the next: a ray walks at most a moment and a half at once.
  let apart: f32 = deep / max(f32(last), 1.0);
  let steep: f32 = (cc - b) / apart;
  return min(m / sqrt(1.0 + steep * steep), 1.5 * apart);`
}, ', q: vec3f');

// ------------------------------------------------------------------- the edge of every moment
// Jump flooding (Rong and Tan 2006) in the grid "jf", one tile large: every place keeps the nearest place inside the
// picture (xy, for its colour) and the nearest point of the edge (zw), in pixels of the tile, 30000 when it knows none
// yet. The edge is found between the pixels: at a pixel where inside and outside meet, it lies where the picture, softened
// over two pixels, passes "threshold". So the distance is true to a fraction of a pixel, and a tube shows no pits of
// whole pixels. Six rounds of jumps reach 63 pixels of the tile, about a sixth of the canvas; further than that the
// distance is cut off.
const JUMPS = [32, 16, 8, 4, 2, 1];
const NONE = '30000.0';
const valueOf = (x) => `clamp(v.a * mix(1.0, dot(v.rgb / max(v.a, 0.0001), ${W}), ${x.u('bright')}), 0.0, 1.0)`;
const seeds = (x, r) => {
  const thr = x.u('threshold');
  // Inside at a pixel of the tile (k: its index), as one look at the picture there.
  const isIn = x.fn('isin', 'f32', () => `  let v: vec4f = ${x.in('source', `(vec2f(k) + 0.5) / vec2f(${r.w}.0, ${r.h}.0) * U.grid`)};
  return select(0.0, 1.0, ${valueOf(x)} > max(${thr}, 0.0001) || (${thr} <= 0.0 && v.a > 0.0));`, ', k: vec2i');
  // How much of a place counts as inside, softened over two pixels of the tile (a mean of 4 x 4 looks), so a hard edge
  // becomes a ramp whose middle lies between the pixels. at: in pixels of the tile, the middle of pixel k at k + 0.5.
  const cover = x.fn('cover', 'f32', () => `  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < 16; k++) {
    let o: vec2f = vec2f(f32(k % 4), f32(k / 4)) * 0.5 - 0.75;
    let v: vec4f = ${x.in('source', `(at + o) / vec2f(${r.w}.0, ${r.h}.0) * U.grid`)};
    sum = sum + ${valueOf(x)};
  }
  return sum / 16.0;`, ', at: vec2f');
  const near = (dx, dy) => `${isIn}(vec2f(c), clamp(c + vec2i(${dx}, ${dy}), vec2i(0), vec2i(${r.w - 1}, ${r.h - 1})))`;
  const at = (dx, dy) => `${cover}(vec2f(c), me + vec2f(${dx}, ${dy}))`;
  return `  let me: vec2f = vec2f(c);
  let mine: f32 = ${isIn}(vec2f(c), c);
  var seed: vec4f = select(vec4f(${NONE}, ${NONE}, ${NONE}, ${NONE}), vec4f(me, ${NONE}, ${NONE}), mine > 0.5);
  let edge: bool = ${near(1, 0)} != mine || ${near(-1, 0)} != mine || ${near(0, 1)} != mine || ${near(0, -1)} != mine;
  if (edge) {
    var e: vec2f = me;
    if (${thr} > 0.0) {
      // Where the softened picture passes "threshold", along the way it rises, at most a pixel away.
      let a0: f32 = ${at('0.5', '0.5')};
      let g: vec2f = vec2f(${at('1.0', '0.5')} - ${at('0.0', '0.5')}, ${at('0.5', '1.0')} - ${at('0.5', '0.0')});
      let slope: f32 = length(g);
      if (slope > 0.02) { e = me + g / slope * clamp((${thr} - a0) / slope, -1.0, 1.0); }
    }
    seed = vec4f(seed.xy, e);
  }
  return seed;`;
};
const jump = (x, r, j) => `  var best: vec4f = ${x.grid}_jfRaw(c);
  let me: vec2f = vec2f(c);
  for (var k: i32 = 0; k < 9; k++) {
    let at: vec2i = c + vec2i(k % 3 - 1, k / 3 - 1) * ${j};
    if (k == 4 || at.x < 0 || at.y < 0 || at.x >= ${r.w} || at.y >= ${r.h}) { continue; }
    let o: vec4f = ${x.grid}_jfRaw(at);
    if (distance(o.xy, me) < distance(best.xy, me)) { best = vec4f(o.xy, best.zw); }
    if (distance(o.zw, me) < distance(best.zw, me)) { best = vec4f(best.xy, o.zw); }
  }
  return best;`;
// The ring: in the tile of the moment that is written now, the colour as it is seen over black (a grey field of half its
// coverage stays grey, not white; outside the picture: that of the nearest place inside, so an edge seen up close has
// the right colour) and in alpha the signed distance to the edge, in cells of the canvas, below 0 inside. The other
// tiles stay as they are.
const keep = (x, r) => { x.read(`${x.grid}_jf`); const every = +x.choice('every');
  return `  let t: i32 = c.x / ${r.w} + (c.y / ${r.h}) * ${r.cols};
  if (t >= ${r.n}) { return vec4f(0.0, 0.0, 0.0, 1000.0); }
  let slot: i32 = i32(floor(U.frame / ${every}.0));
  if (U.frame > 0.5 && t != slot % ${r.n}) { return ${x.grid}Raw(c); }
  let cc: vec2i = vec2i(c.x % ${r.w}, c.y % ${r.h});
  let f: vec4f = ${x.grid}_jfRaw(cc);
  let me: vec2f = vec2f(cc);
  let px: f32 = U.grid.x / ${r.w}.0; // cells per pixel of the tile
  let inside: bool = distance(f.xy, me) < 0.5;
  let away: f32 = distance(f.zw, me);
  let d: f32 = select(away, -away, inside) * px;
  // The colour: here, or outside at the nearest place inside; and near the edge the most whole of the places a pixel and a
  // half around that, where the picture is not mixed with what lies outside it (an edge pixel of a white dot is grey).
  let inner: vec2f = select(f.xy, me, inside || f.x > 20000.0);
  var v: vec4f = ${x.in('source', '(inner + 0.5) / vec2f(' + r.w + '.0, ' + r.h + '.0) * U.grid')};
  if (f.z < 20000.0 && distance(inner, f.zw) < 2.5) {
    for (var k: i32 = 0; k < 8; k++) {
      // (eight ways round, every other one a pixel further)
      let o: vec2f = vec2f(cos(f32(k) * 0.7854), sin(f32(k) * 0.7854)) * select(1.5, 2.5, k % 2 == 1);
      let w: vec4f = ${x.in('source', '(inner + o + 0.5) / vec2f(' + r.w + '.0, ' + r.h + '.0) * U.grid')};
      if (w.a > v.a) { v = w; }
    }
  }
  return vec4f(v.rgb, clamp(d, -64.0 * px, 64.0 * px));`;
};

// ------------------------------------------------------------------- the shell: a box whose faces show time
// With "show" at shell the block is a plain box, and its faces carry the picture: in front the picture as it is now (as
// sharp as the picture itself), at the back the oldest moment of the ring, and on the four sides the edges of the picture
// through time. The edges are kept as a Slit Strip keeps its line (slitstrip.js): every step one column of the grid
// "strips" is written with the four edges as they are now, so the sides have every step and the full sharpness of an edge,
// for little memory, where the ring has a moment every "every" steps and small pictures. A cut shows the ring inside.
// The rows of "strips": the left edge, the right edge (each "sh" long), the top edge, the bottom edge (each "sw").
const shellOf = (c) => { const r = ring(c), every = +c.choice('every'); return { n: r.n * every, sw: r.w * 2, sh: r.h * 2, every, size: [r.n * every, (r.w + r.h) * 4] }; };
const edges = (x, s) => `  let slot: i32 = i32(floor(U.frame)) % ${s.n};
  if (U.frame > 0.5 && c.x != slot) { return ${x.grid}_stripsRaw(c); }
  let y: i32 = c.y;
  var q: vec2f = vec2f(0.5, (f32(y) + 0.5) / ${s.sh}.0 * U.grid.y);
  if (y >= ${s.sh} && y < ${2 * s.sh}) { q = vec2f(U.grid.x - 0.5, (f32(y - ${s.sh}) + 0.5) / ${s.sh}.0 * U.grid.y); }
  else if (y >= ${2 * s.sh} && y < ${2 * s.sh + s.sw}) { q = vec2f((f32(y - ${2 * s.sh}) + 0.5) / ${s.sw}.0 * U.grid.x, 0.5); }
  else if (y >= ${2 * s.sh + s.sw}) { q = vec2f((f32(y - ${2 * s.sh + s.sw}) + 0.5) / ${s.sw}.0 * U.grid.x, U.grid.y - 0.5); }
  return ${x.in('source', 'q')};`;
// Kernel text: the colour of a place L on the shell (see ROOM): the face it lies on, or the ring inside.
const shellColor = (c) => {
  const r = ring(c), s = shellOf(c), g = `${c.grid}_strips`; c.read(g);
  const read = stripRead(c, g, 'edge');
  return `${ROOM(c)}  let d: vec3f = vec3f(U.grid * 0.5, deep * 0.5) - abs(L - vec3f(U.grid * 0.5, 0.0)); // how far inside each pair of faces
  let side: f32 = min(d.x, d.y);
  // (no integer select: WebGL2 has none)
  if (d.z < side && d.z < 2.0 && L.z > 0.0) { return vec4f(${c.in('source', 'clamp(L.xy, vec2f(0.5), U.grid - 0.5)')}.rgb, 1.0); }
  if (side < 2.0 && side < d.z) {
    // How many steps back this depth is: as far as the ring reaches there (see then), counted from this step.
    let t: f32 = clamp((deep * 0.5 - L.z) / deep, 0.0, 1.0);
    let step: i32 = i32(floor(U.frame));
    let tiles: i32 = step / ${s.every};
    let back: f32 = min(t * f32(min(${r.n - 1}, tiles) * ${s.every}) + f32(step - tiles * ${s.every}), f32(min(${s.n - 1}, step)));
    let s0: i32 = i32(floor(back));
    let c0: i32 = ((step - s0) % ${s.n} + ${s.n}) % ${s.n};
    let c1: i32 = ((step - s0 - 1) % ${s.n} + ${s.n}) % ${s.n};
    var v: vec4f;
    if (d.x < d.y) { v = ${read}(vec2f(back - f32(s0), L.y / U.grid.y), c0, c1, i32(select(0.0, ${s.sh}.0, L.x > U.grid.x * 0.5)), ${s.sh}); }
    else { v = ${read}(vec2f(back - f32(s0), L.x / U.grid.x), c0, c1, i32(select(${2 * s.sh}.0, ${2 * s.sh + s.sw}.0, L.y > U.grid.y * 0.5)), ${s.sw}); }
    return vec4f(v.rgb, 1.0);
  }
  return vec4f(${atTime(c)}(L.xy, L).rgb, 1.0);`;
};
const shell = (c) => c.choice('show') === 'shell';

export const timeVolumeNode = {
  group: 'Volume', title: 'Time Volume', also: ['Time block', 'Space-time', 'Spacetime', 'Motion sculpture', 'Slit-scan 3D', 'Chronophotography', 'Time stack', 'Frames as volume', 'Video cube', 'Time Machine'],
  help: 'Stacks the last moments of a picture into a block in space: now in front, the oldest moment at the back. Something that moves becomes a solid of its way through time. ' +
    'Look at it with a Volume Surface and a Shade (the solid where the picture is brighter than "threshold"), or with a Volume Render as glowing smoke, and turn a Camera around it. ' +
    'In the tab Cut, a plane takes the front away: at a slant its face shows every place of the picture at another moment, a slit-scan in space. Set "threshold" and "bright" to 0 to keep a whole film as a solid block. "threshold" and "bright" work on the moments that are kept from then on.',
  uses: ['a moving word as a sculpture of its way', 'a film as a block you can turn and cut', 'a dancer as a ribbon through time'],
  in: [{ name: 'source', type: 'color', help: 'the picture that is kept: a moving Text, a film, a camera' }],
  types: { out: 'volume' },
  moves: true, gizmo: { kind: 'space' }, tinted: true, // (it always has the colours of its picture)
  params: {
    show: { v: 'solid', choice: ['solid', 'shell'], help: 'solid: a solid where the picture is brighter than "threshold". shell: a box whose faces show the picture: now in front, the oldest moment at the back, and on the sides the edges of the picture through time, at every step and as sharp as the picture' },
    depth: { v: 120, min: 1, max: 600, soft: [10, 300], help: 'how deep the block is, in % of the canvas height: the oldest moment lies that far behind now' },
    threshold: { when: { show: ['solid'] }, v: 0.4, min: 0, max: 1, help: 'for a solid: where the picture is brighter than this, it is inside. It works on the moments kept from then on' },
    bright: { when: { show: ['solid'] }, v: 1, min: 0, max: 1, help: 'how much the brightness counts besides the alpha: 0 is only the alpha (every part of a picture with coverage is solid)' },
    cut: { tab: 'Cut', v: 0, min: 0, max: 1, help: 'takes away the front of the block, down to this part of the way back: 0 keeps it all, 0.5 cuts it through the middle' },
    slant: { tab: 'Cut', v: 0, min: -80, max: 80, help: 'leans the cut, in degrees: 0 is one moment, at a slant every place of the face is another moment (a slit-scan)' },
    spin: { tab: 'Cut', v: 0, min: -180, max: 180, help: 'which way the cut leans: 0 from left to right, 90 from top to bottom' },
    ...PLACE,
    turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'around the upright axis, in degrees' },
    tilt: { tab: 'Place', v: 0, min: -180, max: 180, help: 'forwards or backwards, in degrees' },
    roll: { tab: 'Place', v: 0, min: -180, max: 180, help: 'in the plane of the canvas, in degrees' },
    scale: { tab: 'Place', v: 1, min: 0.05, max: 10, soft: [0.2, 3], help: 'how large the whole block is: 0.5 is half as wide, high and deep' },
    reach: { when: { show: ['solid'] }, v: 3, min: 0.2, max: 4, help: 'how much of the guessed distance a ray may walk at once: 4 is all of it and fastest, lower misses fewer thin parts' },
    ...RING_PARAMS('Memory'),
  },
  state: {
    prec: 'f16',
    // First the edge of the picture as it is now, by jump flooding in a grid of one tile ("jf"), then the ring: every
    // moment keeps its colour and how far each place is from the edge, so the edge of an old moment costs one read.
    steps: (c) => {
      const r = ring(c), tile = [r.w, r.h];
      if (shell(c)) { const s = shellOf(c); return [{ to: 'strips', size: s.size, body: (x) => edges(x, s) }, { to: '', size: r.size, body: (x) => ringStep(x) }]; }
      return [{ to: 'jf', size: tile, body: (x) => seeds(x, r) }, ...JUMPS.map((j) => ({ to: 'jf', size: tile, body: (x) => jump(x, r, j) })),
        { to: '', size: r.size, body: (x) => keep(x, r) }];
    },
  },
  out: { out: () => '' },
  volume: {
    density: (c) => shell(c) ? `${ROOM(c)}${CUT(c)}  let e: vec3f = abs(L - vec3f(U.grid * 0.5, 0.0)) - vec3f(U.grid * 0.5, deep * 0.5);
  return vec4f(select(1.0, 0.0, cut > 0.0 || max(e.x, max(e.y, e.z)) > 0.0));` : `${ROOM(c)}${CUT(c)}  let e: vec3f = abs(L - vec3f(U.grid * 0.5, 0.0)) - vec3f(U.grid * 0.5, deep * 0.5);
  if (cut > 0.0 || max(e.x, max(e.y, e.z)) > 0.0) { return vec4f(0.0); }
  return vec4f(${atTime(c)}(L.xy, L).w);`,
    color: (c) => shell(c) ? shellColor(c) : `${ROOM(c)}  let v: vec4f = ${atTime(c)}(L.xy, L);
  return vec4f(v.rgb, 1.0);`,
    // Outside the box: the distance to it. Inside: the guess of morph, a little shorter than it says (the slope between
    // moments is a guess too), and never in front of the cut.
    sdf: (c) => shell(c) ? `${ROOM(c)}${CUT(c)}  let e: vec3f = abs(L - vec3f(U.grid * 0.5, 0.0)) - vec3f(U.grid * 0.5, deep * 0.5);
  return vec4f(max(length(max(e, vec3f(0.0))) + min(max(e.x, max(e.y, e.z)), 0.0), cut) * k);` : `${ROOM(c)}${CUT(c)}  let e: vec3f = abs(L - vec3f(U.grid * 0.5, 0.0)) - vec3f(U.grid * 0.5, deep * 0.5);
  let box: f32 = length(max(e, vec3f(0.0))) + min(max(e.x, max(e.y, e.z)), 0.0);
  // (also outside the box the cut counts: the part it took away casts no shadow, and a ray walks past it)
  if (box > 1.0) { return vec4f(max(box, cut) * k); }
  return vec4f(max(max(box, cut), ${morph(c)}(L.xy, L) * clamp(${c.u('reach')} * 0.25, 0.05, 1.0)) * k);`,
    own: (c) => `${ROOM(c)}  return vec4f(q / k, 1.0);`,
  },
};
