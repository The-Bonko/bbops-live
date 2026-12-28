// bbops live — Pond: Water Surface (water.js) as a recipe of blocks (plan/heavy-nodes-as-recipes-28-dec-2026.md, E).
// Water Surface stays as it is, and old graphs draw what they drew.
//
// The blocks: a Block remembers the water (x: its height now, y: a small step ago) and runs a few times a step; inside
// it a Kernel takes one small step of the wave equation, with what pushes the water (the pointer where it moves, a
// stone where it is pressed, a slow rain, and what is wired into "push"): a formula, so code. After the block, a Kernel
// gives the height and a Kernel its tilt, a Warp bends what lies under it by that tilt, and a Kernel lights it a little
// where it tilts towards the light.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const SIDE = '(0.01 * min(U.grid.x, U.grid.y))';

// a: the water as it was, b: what pushes it (the Kernel "pushes"). One small step of the wave equation, as in Water
// Surface; the Block runs three of them in a step.
const step = (open) => `let side: f32 = ${SIDE};
let dt: f32 = U.dt / 3.0;
let run: f32 = {speed 30} * side * dt;
let r2: f32 = min(run * run, 0.45);
${open
    ? `let inner: vec2f = U.grid - vec2f(0.5);
let qa: vec2f = p + vec2f(1.0, 0.0);
let qb: vec2f = p - vec2f(1.0, 0.0);
let qc: vec2f = p + vec2f(0.0, 1.0);
let qd: vec2f = p - vec2f(0.0, 1.0);
let around: f32 = select(0.0, water_at(qa).x, qa.x <= inner.x) + select(0.0, water_at(qb).x, qb.x >= 0.5) + select(0.0, water_at(qc).x, qc.y <= inner.y) + select(0.0, water_at(qd).x, qd.y >= 0.5);`
    : `let around: f32 = water_at(p + vec2f(1.0, 0.0)).x + water_at(p - vec2f(1.0, 0.0)).x + water_at(p + vec2f(0.0, 1.0)).x + water_at(p - vec2f(0.0, 1.0)).x;`}
var h: f32 = 2.0 * water.x - water.y + r2 * (around - 4.0 * water.x);
var keep: f32 = exp(-3.0 * dt / max({fade 2.5}, 0.01));
${open ? `let toEdge: f32 = min(min(p.x, p.y), min(U.grid.x - p.x, U.grid.y - p.y));
keep = keep * mix(0.82, 1.0, smoothstep(0.0, 5.0 * side, toEdge));
` : ''}h = (h - water.x) * keep + water.x * mix(1.0, keep, 0.02);
h = clamp(h - push.x * dt, -6.0, 6.0);
return vec4f(h, water.x, 0.0, 1.0);`;

// What pushes the water down, in this step: the pointer where it moves (as fast as it moves), a stone in the first step
// of a press, a drop of the rain in the step its moment falls in, and a: what is wired into "push".
const pushes = (pressed) => `let side: f32 = ${SIDE};
var shove: f32 = 0.0;
let po: vec2f = p - U.pointer;
let pr: f32 = max({reach 3} * side, 0.5);
let fast: f32 = min(length(U.pointerVel) / (100.0 * side), 4.0);
shove = shove + {drag 1} * 4.0 * fast * exp(-dot(po, po) / (2.0 * pr * pr)) * U.pointerOn${pressed ? ' * U.pointerDown' : ''};
if (U.pressAt > -100000.0 && U.time - U.pressAt < U.dt * 0.999 && U.time >= U.pressAt) {
  let so: vec2f = p - vec2f(U.pressX, U.pressY);
  let sr: f32 = max({size 3} * side, 0.5);
  shove = shove + {stone 1} * 30.0 * exp(-dot(so, so) / (2.0 * sr * sr));
}
let rate: f32 = {rain 2};
if (rate > 0.0) {
  let k: f32 = floor(U.time * rate);
  if (U.time - k / rate < U.dt * 0.999) {
    let sd: f32 = k + {seed 0} * 101.0;
    let da: vec2f = vec2f(fract(0.5 + sd * 0.7548777), fract(0.5 + sd * 0.5698403)) * U.grid;
    let dd: vec2f = p - da;
    let dr: f32 = max({dropsize 1.2} * side, 0.5);
    shove = shove + {drop 0.25} * 30.0 * exp(-dot(dd, dd) / (2.0 * dr * dr));
  }
}
return vec4f(shove + push.x * 2.0);`;

const TILT = `return vec4f(vec2f(height_at(p + vec2f(1.0, 0.0)).x - height_at(p - vec2f(1.0, 0.0)).x, height_at(p + vec2f(0.0, 1.0)).x - height_at(p - vec2f(0.0, 1.0)).x) * 0.5 * ${SIDE}, 0.0, 0.0);`;

// a: the tilt. The tilt the Warp bends by, made shorter where a steep crest would bend more than "most" pixels.
const MOST = `let bendBy: f32 = length(tilt.xy) * {bend 12};
return vec4f(tilt.xy * min(1.0, {most 20} / max(bendBy, 0.000001)), 0.0, 0.0);`;
// a: the tilt. The light on its own: 1 where the water tilts towards the light, -1 where it tilts away.
const LIGHT = `let towardsLight: f32 = radians({angle 135});
return vec4f(clamp(-dot(tilt.xy, vec2f(cos(towardsLight), -sin(towardsLight))), -1.0, 1.0));`;

// a: what lies under the water, bent by the Warp; b: the slope of the water. Lighter where it tilts towards the light.
const SHINE = `let towards: f32 = radians({angle 135});
let lit: f32 = clamp(-dot(tilt.xy, vec2f(cos(towards), -sin(towards))), -1.0, 1.0) * {shine 0.25};
return vec4f(select(under.rgb * (1.0 + lit), mix(under.rgb, vec3f(1.0) * under.a, lit), lit > 0.0), under.a);`;

const word = (params, k) => { const p = POND.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) || (typeof p.v === 'number' && !Number.isFinite(+v)) ? p.v : typeof p.v === 'number' ? +v : v; };

export const POND = {
  moves: true,
  group: 'Recipes', title: 'Pond', rule: 'scene', added: '2026-12-28', topics: ['Simulate>watersurface', 'Recipes'], after: ['glow', 'blend'],
  icon: '<path d="M3 15c3-2 6 2 9 0s6-2 9 0"/><path d="M5 19c2.5-1.4 5 1.4 7 0s4.5-1.4 7 0" opacity=".55"/><circle cx="12" cy="9" r="2.2"/><circle cx="12" cy="9" r="5" opacity=".45"/>',
  also: ['Water', 'Ripples', 'Pond', 'Pool', 'Puddle', 'Wave equation', 'Water Surface', 'Under water'],
  help: 'A thin film of water over what lies under it, made of blocks: waves that run, bounce off the edges and fade. The pointer pushes the water where it moves, a press drops a stone, a slow rain keeps it alive, and anything wired into "push" makes waves where it is bright. ' +
    'Inside are a Block with a Kernel for one small step of the waves, and Kernels for its height and tilt, a Warp and a Kernel for what is seen through it: press I to see them, and "Make editable" to change them.',
  uses: ['letters under water that a visitor stirs with a hand on a museum screen', 'a photo as the bottom of a pond, with rain on it and a beat that drops stones'],
  in: [{ name: 'under', type: 'color', help: 'what lies under the water, seen through it' },
    { name: 'push', type: 'mono', help: 'where something else pushes the water down, while it is bright (a mask that moves, a sound); a Math in front makes it push harder' }],
  types: { out: 'color', height: 'mono', slope: { type: 'vector', label: 'direction' }, light: 'mono' },
  outs: {
    height: { help: 'the height of the water, for a Light Cast or anything of your own' },
    slope: { help: 'how the water tilts, as a direction: into a Warp of something else, or a Point Force' },
    light: { help: 'the light on the water on its own, from -1 to 1: where it tilts towards the light and away from it' },
  },
  params: {
    speed: { v: 30, min: 1, max: 200, soft: [5, 80], help: 'how fast a wave runs: % of the shorter side of the canvas a second' },
    fade: { v: 2.5, min: 0.1, max: 60, soft: [0.3, 10], help: 'about how many seconds a wave takes to die away' },
    rain: { v: 2, min: 0, max: 60, soft: [0, 10], help: 'how many drops fall by themselves a second; 0 none' },
    drag: { v: 1, min: 0, max: 10, help: 'how hard the pointer pushes the water where it moves; 0 not at all' },
    bend: { v: 12, min: 0, max: 100, soft: [0, 40], help: 'how far what lies under the water is bent by its slope, in pixels' },
    edges: { tab: 'More', v: 'bounce', choice: ['bounce', 'open'], fixed: true, help: 'what a wave does at the edge of the canvas: it comes back, or it runs out' },
    when: { tab: 'More', v: 'always', choice: ['always', 'pressed'], fixed: true, help: 'the pointer pushes whenever it moves over the water, or only while it is pressed' },
    reach: { tab: 'More', v: 3, min: 0.2, max: 30, soft: [0.5, 10], help: 'how wide the push of the pointer is, in % of the shorter side' },
    stone: { tab: 'More', v: 1, min: 0, max: 10, help: 'how deep the stone of a press goes; 0 drops none' },
    size: { tab: 'More', v: 3, min: 0.2, max: 30, soft: [0.5, 10], help: 'how wide the stone is, in % of the shorter side' },
    drop: { tab: 'More', v: 0.25, min: 0, max: 5, help: 'how deep a drop of the rain goes' },
    dropsize: { tab: 'More', label: 'drop size', v: 1.2, min: 0.2, max: 20, soft: [0.3, 5], help: 'how wide a drop of the rain is, in % of the shorter side' },
    most: { tab: 'More', v: 20, min: 0, max: 200, soft: [0, 80], help: 'how far at most what lies under the water is bent, in pixels, so a steep crest does not tear it' },
    shine: { tab: 'More', v: 0.25, min: 0, max: 2, help: 'how much lighter the water is where it tilts towards the light, and darker where it tilts away' },
    angle: { tab: 'More', v: 135, min: -180, max: 180, help: 'where the light comes from, in degrees (135: the top left)' },
    seed: { tab: 'More', v: 0, min: 0, max: 99, step: 1, help: 'another seed, the rain falls elsewhere' },
  },
  presets: [
    { name: 'Pond', help: 'the water as it comes: a slow rain, waves that bounce and fade', params: {} },
    { name: 'Still pool', help: 'no rain, long waves that only the hand makes', params: { rain: 0, fade: 6, speed: 22 } },
    { name: 'Shower', help: 'many small drops on fast water', params: { rain: 9, drop: 0.12, dropsize: 0.7, fade: 1.2, speed: 45 } },
  ],
  out: { out: out.out, height: out.out, slope: out.out, light: out.out },
  inside: 'made',
};

export function pond(params) {
  const open = word(params, 'edges') === 'open', pressed = word(params, 'when') === 'pressed';
  return keep('pond', [open, pressed], () => {
    const g = sketch(), d = POND.params, live = Object.fromEntries(Object.entries(d).filter(([, p]) => !p.choice));
    g.put('in', 0, 1, 'subin', { ports: POND.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs({ params: live }) });
    g.put('pushes', 2, 1, 'kernel', { title: 'What pushes the water', params: { code: pushes(pressed), names: 'push', gives: 'mono' } }); g.wire(['in', 'push'], 'pushes', 'a');
    ['reach', 'drag', 'size', 'stone', 'rain', 'seed', 'dropsize', 'drop'].forEach((k, n) => g.knob(k, 'pushes', 'n' + (n + 1)));
    g.put('water', 2, 0, 'blockbegin', { block: 'kept' });
    g.put('wave', 3, 0, 'kernel', { title: 'A small step of the waves', params: { code: step(open), names: 'water, push', gives: 'color' } });
    g.wire('water', 'wave', 'a'); g.wire('pushes', 'wave', 'b');
    ['speed', 'fade'].forEach((k, n) => g.knob(k, 'wave', 'n' + (n + 1)));
    g.put('kept', 4, 0, 'blockend', { params: { type: 'color', grid: 'full', iterations: 3, precision: 'full' } }); g.wire('wave', 'kept', 'source');
    g.put('height', 5, 0, 'kernel', { title: 'Its height', params: { code: 'return vec4f(water.x);', names: 'water', gives: 'mono' } }); g.wire('kept', 'height', 'a');
    // (its tilt as in Water Surface: how much the height changes over 1% of the shorter side)
    g.put('tilt', 6, 0, 'kernel', { title: 'Its tilt', params: { code: TILT, names: 'height', gives: 'vector' } }); g.wire('height', 'tilt', 'a');
    g.put('most', 7, 0, 'kernel', { title: 'No further than most', params: { code: MOST, names: 'tilt', gives: 'vector' } }); g.wire('tilt', 'most', 'a');
    ['bend', 'most'].forEach((k, n) => g.knob(k, 'most', 'n' + (n + 1)));
    g.put('bent', 8, 1, 'warp', { params: { amount: 12 } }); g.wire(['in', 'under'], 'bent', 'source'); g.wire('most', 'bent', 'by'); g.knob('bend', 'bent', 'amount');
    g.put('shine', 9, 1, 'kernel', { title: 'Light on the water', params: { code: SHINE, names: 'under, tilt', gives: 'color' } }); g.wire('bent', 'shine', 'a'); g.wire('tilt', 'shine', 'b');
    ['angle', 'shine'].forEach((k, n) => g.knob(k, 'shine', 'n' + (n + 1)));
    g.put('light', 9, -0.5, 'kernel', { title: 'The light on its own', params: { code: LIGHT, names: 'tilt', gives: 'mono' } }); g.wire('tilt', 'light', 'a'); g.knob('angle', 'light', 'n1');
    g.put('out', 10, 0.5, 'subout', { ports: [{ name: 'out' }, { name: 'height' }, { name: 'slope' }, { name: 'light' }] });
    g.wire('shine', 'out', 'out'); g.wire('height', 'out', 'height'); g.wire('tilt', 'out', 'slope'); g.wire('light', 'out', 'light');
    return { nodes: g.nodes, wires: g.wires };
  });
}
