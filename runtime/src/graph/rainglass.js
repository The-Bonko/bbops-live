// bbops live — Rain on Glass: Wet Glass (wetglass.js) as a recipe (recipes.js), built from blocks
// (plan/heavy-nodes-as-recipes-28-dec-2026.md, D). Wet Glass stays as it was, beside it.
//
// Three parts, each a fold of its own:
//
//   Glass that remembers   a Block (color) that keeps the water on the glass (r) and how misted it is (g). A Kernel lets
//                          the rain and the mist land, the thin water dry and the mist come back (a formula: code). What the
//                          drops take is cut out of it by an Absorb, and what they leave behind is added again by a Kernel
//                          that breaks it up into beads.
//   Drops that run         a Points block "as source" on a Peaks to Points of the glass: every square of the canvas is a
//                          row, and a drop is born in it as soon as the rain has made a peak there. An Absorb takes up the
//                          water under every drop (the drop grows as a volume), a Fuse lets drops that touch become one, and
//                          a Point Code does what is the drop's own: it sticks until it is heavy enough for the glass under
//                          it, then slips at a speed of its own, curves a little, likes a wet trail, and loses water
//                          into its trail. A drop that runs off or dries up is free again.
//   The picture            a Render Points draws every drop as a dome of water (r: its height, g: the water it leaves), and
//                          a Kernel makes a lens of glass and drops together: the slope bends the view, a highlight, a
//                          caustic and a darker edge; the mist blurs and pales what is behind it.

import { keep, knobs, sketch } from './made.js';
import { LUMA } from '../core/colour.js';

const out = { out: () => '  return vec4f(0.0);' };
// The sliders that the code of the Kernels and the Point Code names, as they come in from outside.
const RATIO = 8; // a drop is eight times as wide as it is high (Wet Glass: HIGH = 1 / 8)

// The rain and the mist that land, the thin water that dries, the mist that comes back. a: the glass, b: the wipe,
// c: water that is poured on. Two sizes of rain, each in tiles twice as wide as the largest drop of it.
const WEATHER = `var w: vec4f = glass;
let first: bool = w.w < 0.5;
for (var kind: u32 = 1u; kind < 3u; kind++) {
  let big: f32 = max(select({size 14.6}, {size 14.6} * 0.12, kind == 2u), 0.5) / U.cell;
  let rate: f32 = select({rain 0.7}, {mist 1.3} * 8.0, kind == 2u);
  let tile: f32 = big * 2.0;
  let t0: vec2i = vec2i(floor(p / tile));
  let chance: f32 = rate * (tile * U.cell / 100.0) * (tile * U.cell / 100.0) * U.dt * select(1.0, 40.0, first);
  for (var j: i32 = 0; j < 9; j++) {
    let tt: vec2i = t0 + vec2i(j % 3 - 1, j / 3 - 1);
    let ta: u32 = u32(tt.x + 65536);
    let tb: u32 = u32(tt.y + 65536) + kind * 131072u;
    let f: u32 = u32(U.frame) * 7u + kind + u32(max({seed 1}, 0.0)) * 104729u;
    if (rnd(ta, tb, f) >= chance) { continue; }
    let mid: vec2f = (vec2f(tt) + vec2f(rnd(ta, tb, f + 1u), rnd(ta, tb, f + 2u))) * tile;
    let sz: f32 = rnd(ta, tb, f + 3u);
    let r: f32 = big * mix(0.3, 1.0, sz * sz);
    let d: vec2f = p - mid;
    let k: f32 = 1.0 - dot(d, d) / (r * r);
    if (k > 0.0) { w.x = w.x + r * U.cell * 0.125 * k; }
  }
}
// Thin water dries; a drop of some height hardly does.
w.x = max(w.x - U.dt * 0.3 / max({dry 21}, 0.01) * (1.0 - smoothstep(0.1, 0.8, w.x)), 0.0);
w.x = w.x + clamp(pour.x, 0.0, 1.0) * 6.0 * U.dt;
// Mist: gone where there is water, back slowly where it is dry; a wipe takes it and some of the water away.
let fog: f32 = clamp({fog 1}, 0.0, 1.0);
w.y = select(w.y + (fog - w.y) * min(U.dt / max({regrow 0.5}, 0.01), 1.0) * (1.0 - smoothstep(0.01, 0.06, w.x)), fog, first);
w.y = w.y * (1.0 - smoothstep(0.4, 1.0, w.x));
let wiped: f32 = clamp(wipe.x, 0.0, 1.0);
w.y = w.y * (1.0 - wiped);
w.x = w.x * (1.0 - 0.3 * wiped);
return vec4f(w.x, w.y, 0.0, 1.0);`;

// What the drops leave behind: the water of their trail (g of the drops), thicker in places, where it breaks up into beads.
const TRAIL = `let bead: f32 = vnoise(vec3f(p * U.cell / (max({size 14.6}, 0.5) * 0.9), 53.0));
return vec4f(glass.x + drops.y * (0.35 + 2.6 * smoothstep(0.55, 0.8, bead)), glass.yzw);`;

// A drop: a: the wipe, b: the glass as it was a step ago. In cells; q.size is its radius.
const DROP = `var r: f32 = q.size;
// Gone at the bottom or the sides, or dried up: free again, to be born where the rain makes a new peak.
if (q.pos.y - 3.0 * r > U.grid.y || q.pos.x < -3.0 * r || q.pos.x > U.grid.x + 3.0 * r || r * U.cell < 1.2) {
  q.life = -1.0;
  q.age = 0.0;
  q.size = 0.0;
  return q;
}
let big: f32 = max({size 14.6}, 0.5) / U.cell;
let film: f32 = max({size 14.6}, 0.5) * 0.125 * 0.04; // the water of a thin trail
var v: f32 = length(q.vel.xy) / U.cell;
// How large it must be before it runs here: "stick", and the glass is not the same everywhere. Wet glass ahead holds
// less, and a drop that runs keeps going more easily than one that stands.
let grain: f32 = vnoise(vec3f(q.pos.xy * U.cell / 40.0, 41.0)) * 0.45 + vnoise(vec3f(q.pos.xy * U.cell * 3.1 / 40.0, 43.0)) * 0.3 + vnoise(vec3f(q.pos.xy * U.cell * 9.0 / 40.0, 45.0)) * 0.25;
let ahead: f32 = (B(q.pos.xy + vec2f(-0.6 * r, r)).x + B(q.pos.xy + vec2f(0.0, 1.2 * r)).x + B(q.pos.xy + vec2f(0.6 * r, r)).x) / 3.0;
let hold: f32 = big * 1.35 * mix(0.45, 1.7, clamp({stick 0.68}, 0.0, 1.0)) * (0.6 + 0.8 * grain) * mix(1.0, 0.6, smoothstep(0.0, film, ahead)) * select(1.0, 0.8, v > 0.0);
// How fast it wants to go: not at all while the glass holds it, faster the heavier it is, each at a speed of its own.
let own: f32 = 1.0 + (rnd(i + 3u, 17u, u32(max({seed 1}, 0.0))) - 0.5) * 1.2 * clamp({spread 0.3}, 0.0, 1.0);
var goal: f32 = 0.0;
if (r > hold) { goal = 260.0 * max({speed 2.8}, 0.0) * own * pow(r / hold - 1.0, 0.6) / U.cell; }
goal = min(goal, 1400.0 / U.cell);
v = v + (goal - v) * min(dt * select(14.0, 5.0, goal > v), 1.0);
if (v < 2.0 / U.cell && goal <= 0.0) { v = 0.0; }
// Which way: down, a curve of its own, and a little toward the wetter side.
let curve: f32 = (vnoise(vec3f(q.pos.y * U.cell / 70.0, f32(i) * 3.7, 51.0)) - 0.5) * 1.6 * clamp({wander 0.11}, 0.0, 1.0);
let left: f32 = B(q.pos.xy + vec2f(-1.3 * r, 1.6 * r)).x + B(q.pos.xy + vec2f(-0.8 * r, 2.6 * r)).x;
let right: f32 = B(q.pos.xy + vec2f(1.3 * r, 1.6 * r)).x + B(q.pos.xy + vec2f(0.8 * r, 2.6 * r)).x;
let pull: f32 = clamp((right - left) / max(right + left, film * 0.5), -1.0, 1.0) * 0.5;
let way: vec2f = normalize(vec2f(curve + pull, 1.0));
// A wipe pushes it aside.
let wx: f32 = A(q.pos.xy + vec2f(1.0, 0.0)).x - A(q.pos.xy - vec2f(1.0, 0.0)).x;
let wy: f32 = A(q.pos.xy + vec2f(0.0, 1.0)).x - A(q.pos.xy - vec2f(0.0, 1.0)).x;
q.pos = q.pos - vec3f(wx, wy, 0.0) * 18.0;
// What it leaves behind in its trail, as it runs.
let lose: f32 = clamp({trail 1}, 0.0, 1.0) * 0.127 * r * r * v * dt;
r = min(pow(max(r * r * r - lose, 0.0), 1.0 / 3.0), big * 2.5);
q.size = r;
q.vel = vec3f(way * v * U.cell, 0.0);
let moving: f32 = smoothstep(0.0, 20.0 / U.cell, v);
// r: how high it stands in its middle (pixels), g: the water it leaves where it was.
q.col = vec4f(r * U.cell * 0.125, r * U.cell * 0.125 * 0.22 * clamp({trail 1}, 0.0, 1.0) * moving, 0.0, 1.0);`;

// The shape of one drop, as a stamp for Render Points: a dome whose water stands highest in its middle and falls off
// steeply at its edge (1 - d squared), so the edge bends the view hard and shows as a rim. Its edge is not quite round.
const DOME = `let domeQ: vec2f = (p - U.grid * 0.5) / (min(U.grid.x, U.grid.y) * 0.5);
let domeA: f32 = atan2(domeQ.y, domeQ.x);
let domeR: f32 = 0.92 * (1.0 + 0.05 * sin(3.0 * domeA) + 0.03 * sin(5.0 * domeA + 1.0));
let domeT: f32 = max(1.0 - dot(domeQ, domeQ) / (domeR * domeR), 0.0);
return vec4f(domeT, domeT, domeT, 1.0);`;

// The picture: a: the glass, b: the drops (r their height), c: what is behind it.
const LENS = `let e: f32 = 0.5;
let h: f32 = glass.x + drops.x;
let gx: f32 = (glass_at(p + vec2f(e, 0.0)).x + drops_at(p + vec2f(e, 0.0)).x) - (glass_at(p - vec2f(e, 0.0)).x + drops_at(p - vec2f(e, 0.0)).x);
let gy: f32 = (glass_at(p + vec2f(0.0, e)).x + drops_at(p + vec2f(0.0, e)).x) - (glass_at(p - vec2f(0.0, e)).x + drops_at(p - vec2f(0.0, e)).x);
// The slope of the water, 1 at the edge of a drop.
let slope: vec2f = vec2f(gx, gy) / (2.0 * e * U.cell) / 0.125 * 0.25;
let lens: f32 = smoothstep(0.05, 0.3, h);
// A drop shows what lies behind it and around it, upside down.
let seen: vec3f = behind_at(p + slope * {bend 0.27} * 250.0 / U.cell).rgb;
let mist: f32 = clamp(glass.y, 0.0, 1.0) * (1.0 - lens);
let thick: f32 = clamp({fog 1}, 1.0, 3.0);
var back: vec3f = behind.rgb;
if (mist > 0.001 && {blur 20} > 0.0) {
  var sum: vec3f = back;
  for (var j: i32 = 0; j < 12; j++) {
    let ang: f32 = f32(j) * 2.39996;
    let rr: f32 = sqrt((f32(j) + 0.5) / 12.0) * {blur 20} / U.cell * mist * sqrt(thick);
    sum = sum + behind_at(p + vec2f(cos(ang), sin(ang)) * rr).rgb;
  }
  back = sum / 13.0;
  back = mix(back, vec3f(dot(back, ${LUMA})) * 0.85 + vec3f(0.11, 0.12, 0.13), min(0.5 * thick, 0.95) * mist);
}
var col: vec3f = mix(back, seen, lens);
// A darker edge, a highlight from the light above left, and the light it gathers on its lower right.
let steep: f32 = length(slope);
col = col * (1.0 - 0.3 * lens * smoothstep(0.35, 1.0, steep));
let nrm: vec3f = normalize(vec3f(-slope * 1.5, 1.0));
let hi: f32 = pow(max(dot(nrm, normalize(vec3f(-0.45, -0.6, 1.0))), 0.0), 60.0) * lens * {shine 1.3};
let side: f32 = max(dot(slope / max(steep, 0.0001), normalize(vec2f(-0.6, -0.8))), 0.0);
let caustic: f32 = side * side * smoothstep(0.08, 0.4, steep) * (1.0 - smoothstep(0.7, 1.1, steep)) * lens * 0.35 * {shine 1.3};
col = col + seen * caustic;
return vec4f(col + vec3f(hi), behind.a);`;

export const RAINGLASS = {
  moves: true,
  group: 'Recipes', title: 'Rain on Glass', rule: 'scene', added: '2026-12-28', topics: ['Stylize>wetglass', 'Recipes'], after: ['glow', 'blend'],
  icon: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 7c-1.2 1.6-1.2 3 0 3s1.2-1.4 0-3zM15 11c-1.4 1.9-1.4 3.5 0 3.5s1.4-1.6 0-3.5z"/><path d="M15 15v4M9 10v3" opacity=".5"/>',
  also: ['Rain', 'Raindrops', 'Drops', 'Droplets', 'Window', 'Condensation', 'Mist', 'Rivulets', 'Water on glass', 'Rainy window', 'Wet Glass'],
  help: 'Rain on a window in front of the picture, made of blocks: drops land and stay, and where the rain has made a drop heavy enough for the glass under it, it starts to run, each at a speed of its own. It takes up the water it runs through and the drops it meets, leaves a trail that breaks up into beads, and stops where the glass holds it. Every drop is a lens, and where the glass is dry it mists over. ' +
    'Inside are a Block for the glass with a Kernel for the weather, a Points block on a Peaks to Points with an Absorb, a Fuse and a Point Code for the drops, and a Render Points and a Kernel for the picture: press I to see them, and "Make editable" to let the drops run another way. Wire a Pointer glow into "wipe" to wipe the window.',
  uses: ['a window in the rain in front of a title or a film, whose drops you can open up and make run your own way', 'a steamed-up shop window that a visitor wipes clear with a hand'],
  in: [{ name: 'source', type: 'color', help: 'what is seen through the glass' },
    { name: 'wipe', type: 'mono', label: 'mask', help: 'where the window is wiped: the mist goes and the drops are pushed aside. A Pointer glow, a Shape' },
    { name: 'water', type: 'mono', label: 'mask', help: 'where water is poured on the glass, as long as it is bright: a Brush, a Text' }],
  types: { out: 'color' },
  params: {
    rain: { v: 0.7, min: 0, max: 10, soft: [0, 3], help: 'how many drops land, per second on a square of 100 by 100 pixels' },
    size: { v: 14.6, min: 1, max: 100, soft: [2, 40], help: 'the radius of the largest drops that land, in pixels. Where they come together they grow and run' },
    stick: { v: 0.68, min: 0, max: 1, help: 'how firmly the glass holds a drop: 0 lets even small drops run, 1 only the largest' },
    mist: { v: 1.3, min: 0, max: 20, soft: [0, 5], help: 'how many tiny drops land, that stay where they are until a running drop takes them along' },
    bend: { v: 0.27, min: 0, max: 4, help: 'how strongly a drop bends the view: 1 is about water' },
    speed: { tab: 'More', v: 2.8, min: 0, max: 4, help: 'how fast a running drop goes; a heavier drop always goes faster' },
    spread: { tab: 'More', v: 0.3, min: 0, max: 1, help: 'how much the speed of one drop differs from that of another of the same size' },
    wander: { tab: 'More', v: 0.11, min: 0, max: 1, help: 'how much a run curves: 0 is straight down' },
    trail: { tab: 'More', v: 1, min: 0, max: 1, help: 'how much water a running drop leaves behind, in a trail that breaks up into beads' },
    dry: { tab: 'More', v: 21, min: 0.1, max: 120, soft: [1, 30], help: 'seconds before a thin trail of water has dried' },
    shine: { tab: 'More', v: 1.3, min: 0, max: 2, help: 'how bright the highlight on a drop is, and the caustic on its other side' },
    fog: { tab: 'More', v: 1, min: 0, max: 3, soft: [0, 2], help: 'how misted the dry glass is: 0 is clear, 1 misted all over, above 1 denser mist' },
    blur: { tab: 'More', v: 20, min: 0, max: 40, soft: [0, 20], help: 'how blurred the picture is behind mist, in pixels' },
    regrow: { tab: 'More', v: 0.5, min: 0.1, max: 120, soft: [0.5, 30], help: 'seconds before wiped glass has misted over again' },
    seed: { tab: 'More', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other drops' },
  },
  presets: [
    { name: 'Rain', help: 'the rain as it comes: drops that land, run in streaks and leave beads', params: {} },
    { name: 'Drizzle', help: 'fine rain that hardly runs, many small drops on a lightly misted window', params: { rain: 0.5, size: 8, stick: 0.8, mist: 2.5, fog: 0.7 } },
    { name: 'Downpour', help: 'heavy rain: large drops that run fast and often, little mist', params: { rain: 2.6, size: 19, stick: 0.45, mist: 0.6, speed: 3.4, fog: 0.4 } },
    { name: 'Misted window', help: 'a window misted over, a drop now and then, slow to clear where it is wiped', params: { rain: 0.15, size: 12, mist: 4, fog: 1.4, blur: 20, regrow: 8 } },
  ],
  out,
  inside: 'made',
};

export function rainGlass() {
  return keep('rainglass', [], () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: RAINGLASS.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(RAINGLASS) });
    // Glass that remembers.
    g.put('glass', 1, 0, 'blockbegin', { block: 'kept' });
    g.put('weather', 2, 0, 'kernel', { title: 'Rain, mist and drying', params: { code: WEATHER, names: 'glass, wipe, pour', gives: 'color' } });
    g.wire('glass', 'weather', 'a'); g.wire(['in', 'wipe'], 'weather', 'b'); g.wire(['in', 'water'], 'weather', 'c');
    ['size', 'rain', 'mist', 'seed', 'dry', 'fog', 'regrow'].forEach((k, n) => g.knob(k, 'weather', 'n' + (n + 1)));
    // Drops that run.
    g.put('peaks', 3, 1, 'peakpoints', { params: { across: 32, ratio: RATIO } }); g.wire('weather', 'peaks', 'field'); g.knob('size', 'peaks', 'least', [0, 0.07]); // (a drop of at least about half of "size": the smaller ones stay water on the glass)
    g.put('begin', 4, 1, 'pointsbegin', { block: 'end', params: { number: 'as source', points: '1024', life: 0, stagger: 0 } }); g.wire('peaks', 'begin', 'source');
    g.put('take', 5, 1, 'absorb', { params: { reach: 1, ratio: RATIO } }); g.wire('begin', 'take', 'points'); g.wire('weather', 'take', 'field');
    g.put('fuse', 6, 1, 'fuse', { params: { touch: 0.8, speed: 'fastest' } }); g.wire('take', 'fuse', 'points'); g.knob('size', 'fuse', 'reach', [0, 2]);
    g.put('drop', 7, 1, 'pointcode', { title: 'Stick and slip', params: { code: DROP } }); g.wire('fuse', 'drop', 'points'); g.wire(['in', 'wipe'], 'drop', 'a'); g.wire('glass', 'drop', 'b');
    ['size', 'stick', 'seed', 'spread', 'speed', 'wander', 'trail'].forEach((k, n) => g.knob(k, 'drop', 'n' + (n + 1)));
    g.put('end', 8, 1, 'pointsend', { params: { drag: 0, fade: 0 } }); g.wire('drop', 'end', 'points');
    // The picture: the drops as domes of water.
    g.put('dome', 8, 4, 'kernel', { title: 'One drop', params: { code: DOME, gives: 'color' } });
    g.put('domes', 8, 2, 'renderpoints', { params: { shape: 'stamp', blend: 'add', grid: 'fine', streaks: 'on', stretch: 0.012 } }); g.wire('drop', 'domes', 'points'); g.wire('dome', 'domes', 'stamp');
    g.put('trail', 9, 0, 'kernel', { title: 'Trails that bead', params: { code: TRAIL, names: 'glass, drops', gives: 'color' } });
    // (the trail is narrower than the drop: its middle leaves the water)
    g.put('wake', 8, 3, 'renderpoints', { params: { shape: 'disc', soft: 1, blend: 'add', scale: 0.45, grid: 'fine' } }); g.wire('drop', 'wake', 'points');
    g.wire(['take', 'field'], 'trail', 'a'); g.wire('wake', 'trail', 'b'); g.knob('size', 'trail', 'n1');
    g.put('kept', 10, 0, 'blockend', { params: { type: 'color', grid: 'fine' } }); g.wire('trail', 'kept', 'source');
    g.put('lens', 11, 1, 'kernel', { title: 'Drops as lenses, mist', params: { code: LENS, names: 'glass, drops, behind', gives: 'color' } });
    g.wire('kept', 'lens', 'a'); g.wire('domes', 'lens', 'b'); g.wire(['in', 'source'], 'lens', 'c');
    ['bend', 'fog', 'blur', 'shine'].forEach((k, n) => g.knob(k, 'lens', 'n' + (n + 1)));
    g.put('out', 12, 1, 'subout', { ports: [{ name: 'out' }] }); g.wire('lens', 'out', 'out');
    g.fold('glasspart', 'Glass that remembers', 'the water and the mist on the glass: rain lands, thin water dries, mist comes back; what the drops take is cut out and what they leave is added', ['glass', 'weather', 'trail', 'kept'], 1, 0);
    g.fold('dropspart', 'Drops that run', 'a drop is born on every peak the rain makes; it takes up the water under it, fuses with the drops it touches, sticks until it is heavy enough and then runs', ['peaks', 'begin', 'take', 'fuse', 'drop', 'end', 'wake'], 3, 1);
    g.fold('picture', 'The picture', 'every drop a dome of water; glass and drops together are a lens over what is behind, and the dry glass is misted', ['dome', 'domes', 'lens'], 8, 1);
    return { nodes: g.nodes, wires: g.wires };
  });
}
