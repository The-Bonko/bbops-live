// bbops live — Wet Glass: rain on a window. Drops land and stay; where enough water has come together a drop starts to
// run, each at a speed of its own: a heavy drop runs fast, a light one creeps and stops where the glass holds it, until
// the rain or another drop makes it heavy enough again. On its way it takes the drops it meets along (they merge), and
// it leaves a thin trail behind it that breaks up into small beads; a later drop likes to follow a wet trail. The glass
// mists over where it is dry, and every drop is a small lens that shows the picture behind it upside down. Wiping
// pushes the water aside, into a ridge along the edge of the wipe, and the drops in the way are pushed with it.
//
// Two kinds of state:
//   the field (the grid of the glass): r the water that sits (rain, mist, trails, beads), g how misted it is, b the
//     water of the running drops drawn into it (for the picture, and to know where a drop has just left), a whether it
//     has started (1 + how much it is wiped)
//   the runners (_d, one texel each): where a running drop is, its radius and its speed. They are few, so each one
//     looks at all the others to merge; a tile grid (_t) lists the runners near each tile, so a cell of the field only
//     looks at eight of them. A runner that is free waits and then takes the largest drop it finds on the glass (_s:
//     per tile the wettest of a few places).
//
// The picture: the slope of the water bends the view (a drop is a lens), its edge is darker, it catches a highlight on
// the side of the light and a caustic on the other side; the mist blurs and lightens what is behind it.

import { STEP } from './step.js';
import { LUMA } from '../core/colour.js';

// How high the water of a drop of radius r (px) stands in its middle: r / 8. A slope of 1 is then the edge of a drop.
const HIGH = '0.125';
const RUNNERS = 512; // the most drops that run at a time
const TILES = 64; // the tile grid of the runners, along each side of the canvas
const TT = TILES * TILES;

const grain = (c) => c.fn('glass', 'f32', () => `  let q: vec2f = p * U.cell / 40.0;
  return vnoise(vec3f(q, 41.0)) * 0.45 + vnoise(vec3f(q * 3.1, 43.0)) * 0.3 + vnoise(vec3f(q * 9.0, 45.0)) * 0.25;`);
// How large (radius, in cells) a drop must be before it runs here: "stick", and the glass is not the same everywhere.
const holds = (c) => c.fn('holds', 'f32', () => `  let base: f32 = max(${c.u('size')}, 0.5) / U.cell * mix(0.45, 1.7, clamp(${c.u('stick')}, 0.0, 1.0));
  return base * (0.6 + 0.8 * ${grain(c)}(p));`);
// The height of the water of a running drop at p; d: the runner (x, y, radius, speed), k: its number. Round in front,
// drawn out behind as it runs faster, with an edge that is not quite round.
const body = (c) => c.fn('wgBody', 'f32', () => `  let r: f32 = d.z;
  if (r <= 0.0) { return 0.0; }
  var q: vec2f = p - d.xy;
  let fast: f32 = clamp(d.w * U.cell / 300.0, 0.0, 1.0);
  q.y = q.y * select(1.08, 1.0 / (1.0 + (1.0 + 7.0 * clamp(${c.u('tail')}, 0.0, 1.0)) * fast), q.y < 0.0);
  if (dot(q, q) > r * r * 1.4) { return 0.0; }
  let a: f32 = atan2(q.y, q.x) + f32(k) * 1.7;
  let rr: f32 = r * (1.0 + 0.05 * sin(3.0 * a) + 0.03 * sin(5.0 * a + 1.0));
  let t: f32 = 1.0 - dot(q, q) / (rr * rr);
  return max(t, 0.0) * r * U.cell * ${HIGH};`, ', d: vec4f, k: u32');

// The rain of one size: in tiles twice as wide as the largest drop, a tile gets a drop in a step by chance; a place
// looks at the nine tiles around it. kind: 1 the rain, 2 the mist.
const rain = (c, kind, size, rate) => `  {
    let big: f32 = max(${size}, 0.5) / U.cell; // the largest radius, in cells
    let tile: f32 = big * 2.0;
    let t0: vec2i = vec2i(floor(p / tile));
    let chance: f32 = ${rate} * (tile * U.cell / 100.0) * (tile * U.cell / 100.0) * ${STEP} * select(1.0, 40.0, first);
    for (var j: i32 = 0; j < 9; j++) {
      let t: vec2i = t0 + vec2i(j % 3 - 1, j / 3 - 1);
      let a: u32 = u32(t.x + 65536);
      let b: u32 = u32(t.y + 65536) + ${kind}u * 131072u;
      let f: u32 = u32(U.frame) * 7u + ${kind}u + u32(max(${c.u('seed')}, 0.0)) * 104729u;
      if (rnd(a, b, f) >= chance) { continue; }
      let mid: vec2f = (vec2f(t) + vec2f(rnd(a, b, f + 1u), rnd(a, b, f + 2u))) * tile;
      let sz: f32 = rnd(a, b, f + 3u);
      let r: f32 = big * mix(0.3, 1.0, sz * sz);
      let d: vec2f = p - mid;
      let k: f32 = 1.0 - dot(d, d) / (r * r);
      if (k > 0.0) { w.x = w.x + r * U.cell * ${HIGH} * k; }
    }
  }
`;

// The tile of the runner grid a place (cells) is in.
const tileOf = (q) => `clamp(vec2i(floor(${q} / (U.grid / ${TILES}.0))), vec2i(0), vec2i(${TILES - 1}))`;

// ---- the steps
// _s: per tile the wettest of six places, new places every step.
const spots = (k) => { k.read(k.grid); return `  let size: vec2f = U.grid / ${TILES}.0;
  var best: vec4f = vec4f(0.0);
  let fr: u32 = u32(U.frame) * 6u + u32(max(${k.u('seed')}, 0.0)) * 7919u;
  for (var j: u32 = 0u; j < 6u; j++) {
    let a: u32 = u32(c.x) + 7u;
    let b: u32 = u32(c.y) + 3001u;
    let at: vec2f = (vec2f(c) + vec2f(rnd(a, b, fr + j * 2u), rnd(a, b, fr + j * 2u + 1u))) * size;
    let x: f32 = ${k.grid}At(at).x;
    if (x > best.x) { best = vec4f(x, at, 0.0); }
  }
  return best;`; };

// _d: the runners.
const runners = (k) => {
  k.read(k.grid); k.read(k.grid + '_s');
  return `  let i: u32 = u32(c.x);
  let d: vec4f = ${k.grid}_dRaw(c);
  let runs: f32 = clamp(${k.u('runs')}, 0.0, ${RUNNERS}.0);
  if (f32(i) >= runs) { return vec4f(0.0, 0.0, 0.0, 0.5); }
  let K: f32 = 1.5707963 * ${HIGH} * U.cell; // the water of a drop of radius r (cells): K r^3
  let fr: u32 = u32(U.frame) + u32(max(${k.u('seed')}, 0.0)) * 104729u;
  let film: f32 = max(${k.u('size')}, 0.5) * ${HIGH} * 0.04; // the water of a thin trail
  if (d.z <= 0.0) {
    // Free: wait, then take the largest drop on the glass, if it is large enough.
    if (d.w > 0.0) { return vec4f(0.0, 0.0, 0.0, d.w - ${STEP}); }
    var best: vec4f = vec4f(0.0);
    for (var j: u32 = 0u; j < 8u; j++) {
      let t: u32 = min(u32(rnd(i + 11u, j, fr) * ${TT}.0), ${TT - 1}u);
      let s: vec4f = ${k.grid}_sRaw(vec2i(i32(t % ${TILES}u), i32(t / ${TILES}u)));
      if (s.x > best.x) { best = s; }
    }
    let r: f32 = best.x / (U.cell * ${HIGH});
    if (r > 0.55 * ${holds(k)}(best.yz) && r > 0.6) { return vec4f(best.yz, r, 0.0); }
    return vec4f(0.0, 0.0, 0.0, 0.05 + 0.3 * rnd(i + 5u, 77u, fr));
  }
  var pos: vec2f = d.xy;
  var r: f32 = d.z;
  var v: f32 = d.w;
  var water: f32 = K * r * r * r;
  // The rain that fell on it since the last step, and the drops it runs into.
  var on: f32 = ${k.grid}At(pos).x;
  for (var j: i32 = 0; j < 4; j++) {
    let s: f32 = f32(1 - 2 * (j & 1));
    on = on + ${k.grid}At(pos + vec2f(s * f32(1 - j / 2), s * f32(j / 2)) * r * 0.55).x;
  }
  water = water + on / 5.0 * 3.14159 * r * r;
  let reach: f32 = v * ${STEP};
  var ahead: f32 = 0.0;
  var left: f32 = 0.0;
  var right: f32 = 0.0;
  for (var j: i32 = -1; j <= 1; j++) {
    ahead = ahead + ${k.grid}At(pos + vec2f(f32(j) * 0.6 * r, r + 0.5 * reach)).x;
  }
  ahead = ahead / 3.0;
  left = ${k.grid}At(pos + vec2f(-1.3 * r, 1.6 * r)).x + ${k.grid}At(pos + vec2f(-0.8 * r, 2.6 * r)).x;
  right = ${k.grid}At(pos + vec2f(1.3 * r, 1.6 * r)).x + ${k.grid}At(pos + vec2f(0.8 * r, 2.6 * r)).x;
  water = water + ahead * 2.0 * r * reach;
  // What it leaves behind in its trail.
  water = water - clamp(${k.u('trail')}, 0.0, 1.0) * 0.2 * ${HIGH} * U.cell * r * r * reach;
  // Two runners that touch become one: the larger one takes the water of the other, which is free again.
  for (var j: u32 = 0u; j < ${RUNNERS}u; j++) {
    if (f32(j) >= runs) { break; }
    if (j == i) { continue; }
    let o: vec4f = ${k.grid}_dRaw(vec2i(i32(j), 0));
    if (o.z <= 0.0) { continue; }
    let gap: vec2f = o.xy - pos;
    let touch: f32 = (r + o.z) * 0.8;
    if (dot(gap, gap) > touch * touch) { continue; }
    if (o.z > r || (o.z == r && j < i)) { return vec4f(0.0, 0.0, 0.0, 0.1 + 0.3 * rnd(i + 9u, j, fr)); }
    water = water + K * o.z * o.z * o.z;
    v = max(v, o.w);
  }
  r = min(pow(max(water, 0.0) / K, 1.0 / 3.0), max(${k.u('size')}, 0.5) / U.cell * 4.0);
  // How fast it wants to go: not at all while the glass holds it, faster the heavier it is. Glass that is wet already
  // holds less, and a drop that runs keeps going more easily than one that stands.
  var hold: f32 = ${holds(k)}(pos) * mix(1.0, 0.6, smoothstep(0.0, film, ahead)) * select(1.0, 0.8, v > 0.0);
  let own: f32 = 1.0 + (rnd(i + 3u, 17u, u32(max(${k.u('seed')}, 0.0))) - 0.5) * 1.2 * clamp(${k.u('spread')}, 0.0, 1.0);
  var goal: f32 = 0.0;
  if (r > hold) { goal = 260.0 * max(${k.u('speed')}, 0.0) * own * pow(r / hold - 1.0, 0.6) / U.cell; }
  goal = min(goal, 1400.0 / U.cell);
  v = v + (goal - v) * min(${STEP} * select(14.0, 5.0, goal > v), 1.0);
  if (v < 2.0 / U.cell && goal <= 0.0) { v = 0.0; }
  // Which way: down, a curve of its own, and a little toward the wetter side.
  let wander: f32 = clamp(${k.u('wander')}, 0.0, 1.0);
  let bend: f32 = (vnoise(vec3f(pos.y * U.cell / 70.0, f32(i) * 3.7, 51.0)) - 0.5) * 1.6 * wander;
  let pull: f32 = clamp((right - left) / max(right + left, film * 0.5), -1.0, 1.0) * 0.5;
  let way: vec2f = normalize(vec2f(bend + pull, 1.0));
  pos = pos + way * v * ${STEP};
${k.wired('wipe') ? `  // A wipe pushes it aside, and smears it where it is wiped hard.
  let e: f32 = ${k.scaleOfState};
  let wx: f32 = ${k.grid}At(pos + vec2f(e, 0.0)).w - ${k.grid}At(pos - vec2f(e, 0.0)).w;
  let wy: f32 = ${k.grid}At(pos + vec2f(0.0, e)).w - ${k.grid}At(pos - vec2f(0.0, e)).w;
  pos = pos - vec2f(wx, wy) * 18.0;
  let wiped: f32 = clamp(${k.grid}At(pos).w - 1.0, 0.0, 1.0);
  r = r * (1.0 - 0.15 * smoothstep(0.4, 0.9, wiped));
` : ''}  // Gone at the bottom, or run dry.
  if (pos.y - 3.0 * r > U.grid.y || pos.x < -3.0 * r || pos.x > U.grid.x + 3.0 * r || r * U.cell < 1.2) { return vec4f(0.0, 0.0, 0.0, 0.1); }
  return vec4f(pos, r, v);`;
};

// _t and _u: per tile the first eight runners that can reach it (their number + 1, 0 when none).
const tiles = (skip) => (k) => { k.read(k.grid + '_d'); return `  let size: vec2f = U.grid / ${TILES}.0;
  let lo: vec2f = vec2f(c) * size;
  let hi: vec2f = lo + size;
  let runs: f32 = clamp(${k.u('runs')}, 0.0, ${RUNNERS}.0);
  var slot: vec4f = vec4f(0.0);
  var n: i32 = -${skip};
  for (var j: u32 = 0u; j < ${RUNNERS}u; j++) {
    if (f32(j) >= runs || n >= 4) { break; }
    let o: vec4f = ${k.grid}_dRaw(vec2i(i32(j), 0));
    if (o.z <= 0.0) { continue; }
    let reach: f32 = o.z * (2.6 + 7.0 * clamp(${k.u('tail')}, 0.0, 1.0)) + 1.0;
    let q: vec2f = clamp(o.xy, lo, hi) - o.xy;
    if (dot(q, q) > reach * reach) { continue; }
    if (n >= 0) { slot[n] = f32(j + 1u); }
    n = n + 1;
  }
  return slot;`; };

// The field: rain, mist, the running drops, their trails, drying, mist and wiping.
const field = (k) => { k.read(k.grid + '_d'); k.read(k.grid + '_t'); k.read(k.grid + '_u'); return `  var w: vec4f = ${k.grid}Raw(c);
  let first: bool = w.w < 0.5;
  // The running drops here now.
  let tile: vec2i = ${tileOf('p')};
  let list0: vec4f = ${k.grid}_tRaw(tile);
  let list1: vec4f = ${k.grid}_uRaw(tile);
  var run: f32 = 0.0;
  for (var j: i32 = 0; j < 8; j++) {
    var n: f32 = list1[j & 3];
    if (j < 4) { n = list0[j]; }
    if (n < 0.5) { break; }
    let u: u32 = u32(n) - 1u;
    run = max(run, ${body(k)}(p, ${k.grid}_dRaw(vec2i(i32(u), 0)), u));
  }
  let was: f32 = w.z;
  if (run > 0.0 && run >= was - 0.0001) {
    // A drop takes up what is under it (it took that water already).
    w.x = 0.0;
  } else if (was > run) {
    // A drop has just left: a thin trail, thicker in places, where it will break up into beads.
    let bead: f32 = vnoise(vec3f(p * U.cell / (max(${k.u('size')}, 0.5) * 0.9), 53.0));
    // (only the middle of the drop leaves water: a trail is narrower than the drop)
    let mid: f32 = smoothstep(0.25, 0.7, was / (max(${k.u('size')}, 0.5) * ${HIGH}));
    w.x = w.x + (was - run) * mid * clamp(${k.u('trail')}, 0.0, 1.0) * 0.22 * (0.35 + 2.6 * smoothstep(0.55, 0.8, bead));
  }
${rain(k, 1, k.u('size'), k.u('rain'))}${rain(k, 2, `${k.u('size')} * 0.12`, `${k.u('mist')} * 8.0`)}  // Thin water dries; a drop of some height hardly does.
  w.x = max(w.x - ${STEP} * 0.3 / max(${k.u('dry')}, 0.01) * (1.0 - smoothstep(0.1, 0.8, w.x)), 0.0);
${k.wired('water') ? `  w.x = w.x + clamp(${k.in('water')}.x, 0.0, 1.0) * 6.0 * ${STEP};
` : ''}  // Mist: gone where there is water, back slowly where it is dry.
  let fog: f32 = clamp(${k.u('fog')}, 0.0, 1.0);
  // (a wet trail stays clear until it has dried; the mist of tiny drops is part of the mist)
  w.y = select(w.y + (fog - w.y) * min(${STEP} / max(${k.u('regrow')}, 0.01), 1.0) * (1.0 - smoothstep(0.01, 0.06, w.x)), fog, first);
  w.y = w.y * (1.0 - smoothstep(0.0, 0.05, run)) * (1.0 - smoothstep(0.4, 1.0, w.x));
  var wipe: f32 = 0.0;
${k.wired('wipe') ? `  wipe = clamp(${k.in('wipe')}.x, 0.0, 1.0);
  w.y = w.y * (1.0 - wipe);
` : ''}  return vec4f(w.x, w.y, run, 1.0 + wipe);`; };

// A wipe pushes the water away from where it is wiped most, into a ridge along its edge: every cell sends its water a
// little way down the slope of the wipe, and gets what its neighbours send to it (so none is made on the way). The
// finger takes up a little of it, too.
const push = (k) => `  let me: vec4f = ${k.grid}Raw(c);
  let last: vec2i = vec2i(ceil(U.grid / ${k.scaleOfState})) - vec2i(1);
  var got: f32 = 0.0;
  for (var j: i32 = 0; j < 9; j++) {
    let q: vec2i = c + vec2i(j % 3 - 1, j / 3 - 1);
    if (q.x < 0 || q.y < 0 || q.x > last.x || q.y > last.y) { continue; }
    let x: f32 = ${k.grid}Raw(q).x;
    if (x <= 0.0) { continue; }
    let gx: f32 = ${k.grid}Raw(clamp(q + vec2i(1, 0), vec2i(0), last)).w - ${k.grid}Raw(clamp(q - vec2i(1, 0), vec2i(0), last)).w;
    let gy: f32 = ${k.grid}Raw(clamp(q + vec2i(0, 1), vec2i(0), last)).w - ${k.grid}Raw(clamp(q - vec2i(0, 1), vec2i(0), last)).w;
    var v: vec2f = -vec2f(gx, gy) * 12.0;
    let m: f32 = max(abs(v.x), abs(v.y));
    if (m > 0.95) { v = v * 0.95 / m; }
    let to: vec2f = vec2f(q - c) + v;
    let share: f32 = max(1.0 - abs(to.x), 0.0) * max(1.0 - abs(to.y), 0.0);
    got = got + x * share * (1.0 - 0.04 * clamp(${k.grid}Raw(q).w - 1.0, 0.0, 1.0));
  }
  return vec4f(got, me.yzw);`;

export const wetGlassNode = {
  group: 'Filter', title: 'Wet Glass', also: ['Rain', 'Raindrops', 'Drops', 'Droplets', 'Window', 'Condensation', 'Mist', 'Fog on glass', 'Steam', 'Rivulets', 'Water on glass', 'Rainy window'],
  help: 'Rain on a window in front of the picture: drops land and stay, and where enough water comes together a drop starts to run, each at a speed of its own. A running drop takes the drops it meets along, leaves a thin trail that breaks up into beads, and stops where the glass holds it until it is heavy enough again. Every drop is a lens that shows what is behind it, and where the glass is dry it mists over. ' +
    'Wire a Pointer glow into "wipe" to wipe the window with a finger: the water is pushed aside into a ridge. Wire a Brush or a Text into "water" to pour water on it. It remembers: the rain builds up as it plays.',
  uses: ['a rainy window in front of a city, a film or a title', 'a misted window someone wipes with a finger', 'letters written in water that run down'],
  in: [{ name: 'source', type: 'color', help: 'what is seen through the glass' },
    { name: 'wipe', type: 'mono', label: 'mask', help: 'where the window is wiped: the water is pushed aside and the mist goes, and comes back slowly. A Pointer glow, a Shape' },
    { name: 'water', type: 'mono', label: 'mask', help: 'where water is poured on the glass, as long as it is bright: a Brush, a Text' }],
  types: { out: 'color', height: 'mono', wet: { type: 'mono', label: 'mask' } },
  moves: true,
  tabs: { Glass: true },
  params: {
    rain: { v: 0.7, min: 0, max: 10, soft: [0, 3], help: 'how many drops land, per second on a square of 100 by 100 pixels' },
    size: { v: 14.6, min: 1, max: 100, soft: [2, 40], help: 'the radius of the largest drops that land, in pixels. Where they come together they grow and run' },
    mist: { v: 1.3, min: 0, max: 20, soft: [0, 5], help: 'how many tiny drops land, that stay where they are until a running drop takes them along' },
    stick: { v: 0.68, min: 0, max: 1, help: 'how firmly the glass holds a drop: 0 lets even small drops run, 1 only the largest' },
    speed: { v: 2.8, min: 0, max: 4, help: 'how fast a running drop goes; a heavier drop always goes faster' },
    spread: { v: 0.3, min: 0, max: 1, help: 'how much the speed of one drop differs from that of another of the same size' },
    runs: { v: 400, min: 0, max: RUNNERS, step: 1, help: `how many drops can run at the same time, at most ${RUNNERS}` },
    wander: { v: 0.11, min: 0, max: 1, help: 'how much a run curves: 0 is straight down' },
    tail: { v: 0.5, min: 0, max: 1, help: 'how far a running drop is drawn out behind it: the faster it runs, the longer its tail' },
    trail: { v: 1, min: 0, max: 1, help: 'how much water a running drop leaves behind, in a trail that breaks up into beads' },
    dry: { v: 21, min: 0.1, max: 120, soft: [1, 30], help: 'seconds before a thin trail of water has dried' },
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other drops' },
    bend: { tab: 'Glass', v: 0.27, min: 0, max: 4, help: 'how strongly a drop bends the view: 1 is about water' },
    shine: { tab: 'Glass', v: 1.3, min: 0, max: 2, help: 'how bright the highlight on a drop is, and the caustic on its other side' },
    fog: { tab: 'Glass', v: 1, min: 0, max: 3, soft: [0, 2], help: 'how misted the dry glass is: 0 is clear, 1 misted all over, above 1 denser mist' },
    blur: { tab: 'Glass', v: 20, min: 0, max: 40, soft: [0, 20], px: true, help: 'how blurred the picture is behind mist, in pixels' },
    regrow: { tab: 'Glass', v: 0.5, min: 0.1, max: 120, soft: [0.5, 30], help: 'seconds before wiped glass has misted over again' },
    grid: { tab: 'Glass', v: 'fine', choice: ['fine', 'full', 'half'], help: 'how fine the water is: "fine" is twice as fine as the grid of the canvas, "half" is cheap' },
  },
  state: {
    prec: 'f32', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c0) => [
      { to: 's', prec: 'f32', size: [TILES, TILES], body: spots },
      { to: 'd', prec: 'f32', size: [RUNNERS, 1], body: runners },
      { to: 't', prec: 'f32', size: [TILES, TILES], body: tiles(0) },
      { to: 'u', prec: 'f32', size: [TILES, TILES], body: tiles(4) },
      { to: '', body: field },
      ...(c0.wired('wipe') ? [{ to: '', times: 2, body: push }] : []),
    ],
  },
  out: {
    out: (c) => {
      const taps = 12;
      return `  let e: f32 = ${c.scaleOfState};
  let w: vec4f = ${c.grid}At(p);
  let h: f32 = w.x + w.z;
  // The slope of the water, per pixel; 1 at the edge of a drop.
  let gx: f32 = (${c.grid}At(p + vec2f(e, 0.0)).x + ${c.grid}At(p + vec2f(e, 0.0)).z) - (${c.grid}At(p - vec2f(e, 0.0)).x + ${c.grid}At(p - vec2f(e, 0.0)).z);
  let gy: f32 = (${c.grid}At(p + vec2f(0.0, e)).x + ${c.grid}At(p + vec2f(0.0, e)).z) - (${c.grid}At(p - vec2f(0.0, e)).x + ${c.grid}At(p - vec2f(0.0, e)).z);
  let slope: vec2f = vec2f(gx, gy) / (2.0 * e * U.cell) / ${HIGH} * 0.25;
  let lens: f32 = smoothstep(0.05, 0.3, h);
  // A drop shows what lies behind it and around it, upside down: further out than the drop itself.
  let seen: vec3f = ${c.in('source', `p + slope * ${c.u('bend')} * 250.0 / U.cell`)}.rgb;
  // Mist: the picture blurred and a little lighter.
  let mist: f32 = clamp(w.y, 0.0, 1.0) * (1.0 - lens);
  let thick: f32 = clamp(${c.u('fog')}, 1.0, 3.0); // above 1 the mist gets denser: paler and more blurred
  var back: vec3f = ${c.in('source', 'p')}.rgb;
  if (mist > 0.001 && ${c.u('blur')} > 0.0) {
    var sum: vec3f = back;
    for (var j: i32 = 0; j < ${taps}; j++) {
      let a: f32 = f32(j) * 2.39996;
      let r: f32 = sqrt((f32(j) + 0.5) / ${taps}.0) * ${c.u('blur')} * mist * sqrt(thick);
      sum = sum + ${c.in('source', 'p + vec2f(cos(a), sin(a)) * r')}.rgb;
    }
    back = sum / ${taps + 1}.0;
    // (the light of the room on the misted glass: paler, a little cool)
    back = mix(back, vec3f(dot(back, ${LUMA})) * 0.85 + vec3f(0.11, 0.12, 0.13), min(0.5 * thick, 0.95) * mist);
  }
  var col: vec3f = mix(back, seen, lens);
  // The edge of a drop is darker; a highlight sits where the light from above left meets it, and the light it gathers
  // falls as a bright crescent on its lower right.
  let steep: f32 = length(slope);
  col = col * (1.0 - 0.3 * lens * smoothstep(0.35, 1.0, steep));
  let n: vec3f = normalize(vec3f(-slope * 1.5, 1.0));
  let hi: f32 = pow(max(dot(n, normalize(vec3f(-0.45, -0.6, 1.0))), 0.0), 60.0) * lens * ${c.u('shine')};
  let side: f32 = max(dot(slope / max(steep, 0.0001), normalize(vec2f(-0.6, -0.8))), 0.0);
  let caustic: f32 = side * side * smoothstep(0.08, 0.4, steep) * (1.0 - smoothstep(0.7, 1.1, steep)) * lens * 0.35 * ${c.u('shine')};
  col = col + seen * caustic;
  return vec4f(col + vec3f(hi), ${c.in('source', 'p')}.a);`;
    },
    height: (c) => `  let w: vec4f = ${c.grid}At(p);
  return vec4f((w.x + w.z) * 0.5);`,
    wet: (c) => `  let w: vec4f = ${c.grid}At(p);
  return vec4f(smoothstep(0.05, 0.3, w.x + w.z));`,
  },
};
