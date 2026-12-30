// bbops live — Hologram: the "projection" look of Holo (holo.js) as a recipe of blocks (plan/heavy-nodes-as-recipes-28-
// dec-2026.md, E). Holo stays as it is, and old graphs draw what they drew.
//
// The blocks: a Kernel for what is a formula (the tilt and a band of the picture that slips now and then, the picture as
// light), a Channel Split with two Transforms and a Channel Join that set red and blue apart, an Edge Detect for the edge
// that glows, a Line Pattern for the lines that run, and a Kernel that puts it together with flicker and grain, and makes
// what is dark let the ground through.

import { keep, knobs, sketch } from './made.js';
import { LUMA } from '../core/colour.js';

const out = { out: () => '  return vec4f(0.0);' };
const W = LUMA;

// a: the picture. The tilt moves it a little; now and then a band of it slips sideways for a few frames. Out: how light
// it is, and its alpha.
const SLIP = `let tilt: vec2f = vec2f({tiltx 0}, {tilty 0}) + vec2f(sin(U.time * 0.37), sin(U.time * 0.23 + 1.3)) * {sway 0.3};
let beat: u32 = u32(max(U.frame, 0.0)) / 4u + u32(max({seed 1}, 0.0)) * 7919u;
let slips: bool = rnd(beat, 11u, 3u) < {glitch 0.3} * 0.12;
let band: f32 = rnd(beat, 12u, 3u) * U.grid.y;
let wide: f32 = (0.02 + 0.08 * rnd(beat, 13u, 3u)) * U.grid.y;
var at: vec2f = p + tilt * vec2f(6.0, 4.0) / U.cell;
if (slips && abs(p.y - band) < wide) { at.x = at.x + (rnd(beat, 14u, 3u) - 0.5) * 0.15 * U.grid.x; }
let seen: vec4f = picture_at(at);
let lum: f32 = dot(seen.rgb, ${W});
return vec4f(lum, lum, lum, seen.a);`;

// a: the light, its colours apart and tinted; b: the edge in the colour of the edge; c: the lines; d: the picture.
const FINISH = `let line: f32 = select(1.0, 0.35 + 0.65 * lines.x, {lines 4} > 0.0);
let fr: u32 = u32(max(U.frame, 0.0));
let flick: f32 = 1.0 - {flicker 0.3} * (0.25 * rnd(fr, 21u, 3u) + 0.5 * select(0.0, 1.0, rnd(fr / 3u, 22u, 3u) < 0.05));
let grain: f32 = 0.92 + 0.16 * rnd(u32(p.x * 7.0 + 50000.0), u32(p.y * 7.0 + 50000.0), fr);
let lit: vec3f = (light.rgb * 0.8 + min(edge.rgb, vec3f(1.5))) * line * flick * grain;
let alpha: f32 = clamp(max(max(lit.x, lit.y), lit.z), 0.0, 1.0);
return mix(picture, vec4f(lit, alpha), {amount 1});`;

// The foil of a hologram sticker: a: the picture, b: a relief. Where on the rainbow a place lies (0 to 1): bands across
// the canvas that move with the tilt, bent by the relief and by how light the picture is. A Ramp makes it a colour.
const TILT = 'let tilt: vec2f = vec2f({tiltx 0}, {tilty 0}) + vec2f(sin(U.time * 0.37), sin(U.time * 0.23 + 1.3)) * {sway 0.3};';
const PHASE = `${TILT}
let s: vec4f = picture;
let lum: f32 = dot(s.rgb / max(s.a, 0.0001), ${W});
let h: f32 = dot(p / U.grid.y, vec2f(0.8, 0.6)) * {bands 3} + dot(tilt, vec2f(1.3, 0.9)) + lum * 0.6 + relief.x * 0.6;
return vec4f(fract(h));`;
// a: the picture, b: the rainbow. Foil is silver first, the rainbow lies over it, and fine flecks of glitter each catch
// the light at an angle of their own.
const FOIL = `${TILT}
let s: vec4f = picture;
let col: vec3f = s.rgb / max(s.a, 0.0001);
let lum: f32 = dot(col, ${W});
let fleck: vec2f = floor(p * U.cell / 3.0);
let turn: f32 = rnd(u32(fleck.x + 32768.0), u32(fleck.y + 32768.0), 5u) * 6.2831853;
let catches: f32 = pow(max(dot(vec2f(cos(turn), sin(turn)), normalize(tilt + vec2f(0.0001))), 0.0), 40.0) * smoothstep(0.05, 0.4, length(tilt));
let silver: vec3f = vec3f(0.55 + 0.45 * lum) * (0.85 + 0.3 * dot(tilt, vec2f(0.5, -0.5)));
let foil: vec3f = col * mix(silver, rainbow.rgb * 1.3, 0.55) + vec3f(catches * {glitter 0.5});
return vec4f(mix(col, foil, {amount 1}) * s.a, s.a);`;
// The stops of the rainbow, as Holo has it: 0.5 + 0.5 cos(2 pi (h + 0, 1/3, 2/3)).
const RAINBOW = Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [0, 0.33, 0.67].map((o) => +(0.5 + 0.5 * Math.cos(6.2831853 * (t + o))).toFixed(4)); });

const TINT = [0.35, 0.9, 1.0];
const word = (params, k) => { const v = params?.[k]; return Array.isArray(v) && v.length >= 3 ? v.slice(0, 3).map(Number) : HOLOGRAM.params[k].v; };

export const HOLOGRAM = {
  moves: true,
  group: 'Recipes', title: 'Hologram', rule: 'scene', added: '2026-12-28', topics: ['Stylize>holo', 'Recipes'], after: ['glow', 'blend'],
  icon: '<path d="M6 21h12M9 21l3-4 3 4"/><path d="M7 4h10l-2 13H9z" opacity=".55"/><path d="M8 8h8M8.5 11h7M9 14h6"/>',
  also: ['Hologram', 'Projection', 'Sci-fi', 'Scanlines', 'Glitch', 'Flicker', 'Holo'],
  help: 'A picture as the light of a projector in the air, made of blocks: one tint, lines that run, red and blue a little apart, an edge that glows, flicker and now and then a band that slips sideways. What is dark lets the ground through, so it lies over anything. ' +
    'Inside are a Kernel for the slip and the tilt, a Channel Split, two Transforms and a Channel Join for the colours, an Edge Detect, a Line Pattern and a Kernel that puts it together: press I to see them, and "Make editable" to change them.',
  uses: ['a title that hangs in the air as a hologram over a dark room', 'a logo on a museum screen that flickers and slips like a broken projection'],
  in: [{ name: 'source', type: 'color', help: 'the picture that becomes a hologram: a Text, a logo, a film' },
    { name: 'height', type: 'mono', label: 'mask', help: 'for "foil": a relief the rainbow follows, as if pressed into the foil: a Noise, a Text' }],
  types: { out: 'color' },
  params: {
    look: { v: 'projection', choice: ['projection', 'foil'], fixed: true, help: '"projection": light in the air with lines and flicker. "foil": the rainbow of a foil card that moves as it tilts' },
    tint: { when: { look: ['projection'] }, v: TINT, port: false, fixed: true, help: 'the colour of the light' },
    lines: { when: { look: ['projection'] }, v: 4, min: 0, max: 40, soft: [0, 12], help: 'how far apart the lines are, in pixels; 0 is none' },
    split: { when: { look: ['projection'] }, v: 3, min: 0, max: 40, soft: [0, 12], help: 'how far red and blue lie apart, in pixels on a canvas 1920 wide' },
    edge: { when: { look: ['projection'] }, v: 0.6, min: 0, max: 2, help: 'how much the edges of the picture glow' },
    glitch: { when: { look: ['projection'] }, v: 0.3, min: 0, max: 1, help: 'how often a band of the picture slips sideways' },
    run: { when: { look: ['projection'] }, tab: 'More', v: 5, min: -100, max: 100, soft: [-20, 20], help: 'how fast the lines run, in lines per second' },
    flicker: { when: { look: ['projection'] }, tab: 'More', v: 0.3, min: 0, max: 1, help: 'how much the light flickers' },
    bands: { when: { look: ['foil'] }, v: 3, min: 0.2, max: 20, soft: [0.5, 8], help: 'how many rainbows lie across the canvas' },
    glitter: { when: { look: ['foil'] }, v: 0.5, min: 0, max: 2, help: 'how much fine glitter lights up as it tilts' },
    amount: { tab: 'More', v: 1, min: 0, max: 1, help: 'how much of the effect: 0 is the picture as it was' },
    tiltx: { tab: 'More', v: 0, min: -1, max: 1, help: 'how far it is tilted to the side: wire the x of a Pointer into it, with a range from -1 to 1' },
    tilty: { tab: 'More', v: 0, min: -1, max: 1, help: 'how far it is tilted forward' },
    sway: { tab: 'More', v: 0.3, min: 0, max: 1, help: 'how much it tilts on its own, slowly' },
    seed: { tab: 'More', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other flicker and glitches' },
  },
  presets: [
    { name: 'Projection', help: 'the hologram as it comes: running lines, a glowing edge, a glitch now and then', params: {} },
    { name: 'Calm', help: 'steady light without glitches, fine lines', params: { lines: 3, split: 1, glitch: 0, flicker: 0.05 } },
    { name: 'Foil card', help: 'the rainbow of a foil card with glitter, that moves as the pointer tilts it', params: { look: 'foil' } },
    { name: 'Broken signal', help: 'wide lines, colours far apart, slipping and flickering often', params: { lines: 8, split: 9, edge: 1.2, glitch: 0.9, flicker: 0.8 } },
  ],
  out,
  inside: 'made',
};

export function hologram(params) {
  const tint = word(params, 'tint'), rim = tint.map((c) => (c + 1) * 0.5), look = params?.look === 'foil' ? 'foil' : 'projection';
  return keep('hologram', [JSON.stringify(tint), look], () => {
    const g = sketch(), d = HOLOGRAM.params;
    g.put('in', 0, 1, 'subin', { ports: HOLOGRAM.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs({ params: Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'tint' && k !== 'look')) }) });
    if (look === 'foil') {
      // Foil: where on the rainbow (a Kernel), the rainbow itself (a Ramp of seven stops, to make your own), and silver
      // with glitter over the picture (a Kernel).
      g.put('phase', 1, 1, 'kernel', { title: 'Where on the rainbow', params: { code: PHASE, names: 'picture, relief', gives: 'mono' } });
      g.wire(['in', 'source'], 'phase', 'a'); g.wire(['in', 'height'], 'phase', 'b');
      ['tiltx', 'tilty', 'sway', 'bands'].forEach((k, n) => g.knob(k, 'phase', 'n' + (n + 1)));
      g.put('rainbow', 2, 1, 'rampgen', { params: { stops: '7', interpolation: 'smooth', low: RAINBOW[0], at0: 0, ...Object.fromEntries(RAINBOW.slice(1).flatMap((c, k) => [[`colour${k + 1}`, c], [`at${k + 1}`, (k + 1) / 6]])) } });
      g.wire('phase', 'rainbow', 'source');
      g.put('foil', 3, 1, 'kernel', { title: 'Silver, rainbow and glitter', params: { code: FOIL, names: 'picture, rainbow', gives: 'color' } });
      g.wire(['in', 'source'], 'foil', 'a'); g.wire('rainbow', 'foil', 'b');
      ['tiltx', 'tilty', 'sway', 'glitter', 'amount'].forEach((k, n) => g.knob(k, 'foil', 'n' + (n + 1)));
      g.put('out', 4, 1, 'subout', { ports: [{ name: 'out' }] }); g.wire('foil', 'out', 'out');
      return { nodes: g.nodes, wires: g.wires };
    }
    g.put('slip', 1, 1, 'kernel', { title: 'Tilt and slip', params: { code: SLIP, names: 'picture', gives: 'color' } }); g.wire(['in', 'source'], 'slip', 'a');
    ['tiltx', 'tilty', 'sway', 'seed', 'glitch'].forEach((k, n) => g.knob(k, 'slip', 'n' + (n + 1)));
    // The colours apart: red one way, blue the other (x of a Transform is in % of the canvas width).
    g.put('split', 2, 0, 'split'); g.wire('slip', 'split', 'source');
    g.put('red', 3, -0.6, 'transform'); g.wire(['split', 'r'], 'red', 'source'); g.knob('split', 'red', 'x', [0, 100 / 1920]);
    g.put('blue', 3, 0.6, 'transform'); g.wire(['split', 'b'], 'blue', 'source'); g.knob('split', 'blue', 'x', [0, -100 / 1920]);
    g.put('join', 4, 0, 'join'); g.wire('red', 'join', 'r'); g.wire(['split', 'g'], 'join', 'g'); g.wire('blue', 'join', 'b'); g.wire(['split', 'a'], 'join', 'a');
    g.put('tint', 4, 1.2, 'colour', { params: { colour: tint } });
    g.put('light', 5, 0, 'blend', { params: { mode: 'multiply' } }); g.wire('join', 'light', 'a'); g.wire('tint', 'light', 'b');
    // The edge that glows, in the colour of the light made paler.
    g.put('find', 2, 2, 'edge', { params: { reach: 3, strength: 0.6 } }); g.wire('slip', 'find', 'source'); g.knob('edge', 'find', 'strength', [0, 1.6]);
    g.put('rimtint', 3, 2.8, 'colour', { params: { colour: rim } });
    g.put('rim', 4, 2.2, 'blend', { params: { mode: 'multiply' } }); g.wire('find', 'rim', 'a'); g.wire('rimtint', 'rim', 'b');
    // The lines that run.
    g.put('lines', 4, 3.4, 'stripes', { params: { period: 4, width: 0.55, edge: 1, turn: 90, speed: 5 } }); g.knob('lines', 'lines', 'period'); g.knob('run', 'lines', 'speed');
    g.put('finish', 6, 1.2, 'kernel', { title: 'Light in the air', params: { code: FINISH, names: 'light, edge, lines, picture', gives: 'color' } });
    g.wire('light', 'finish', 'a'); g.wire('rim', 'finish', 'b'); g.wire('lines', 'finish', 'c'); g.wire(['in', 'source'], 'finish', 'd');
    ['lines', 'flicker', 'amount'].forEach((k, n) => g.knob(k, 'finish', 'n' + (n + 1)));
    // (kept in a grid twice as fine as the canvas: a node after it that reads it many times, such as a Glow, then reads
    // the grid, and does not hold the whole chain again at every read; under WebGL2 on Windows that took a minute to build)
    g.put('kept', 7, 1.2, 'cache', { params: { grid: 'fine', between: 'smooth' } }); g.wire('finish', 'kept', 'source');
    g.put('out', 8, 1.2, 'subout', { ports: [{ name: 'out' }] }); g.wire('kept', 'out', 'out');
    return { nodes: g.nodes, wires: g.wires };
  });
}
