// bbops live — Holo: a picture as a hologram. Two looks:
//
//   projection  the light of a projector in the air: one tint, lines that run, the three colours a little apart, an edge
//               that glows, flicker and now and then a band that slips sideways. What is dark lets the ground through
//               (the colour out is light, with an alpha), so it lies over anything.
//   foil        the rainbow of a hologram sticker or a foil card: bands of colour that move as the card tilts, a fine
//               glitter that lights up at some angles only, over the picture.
//
// Tilt is "tiltx" and "tilty" (from -1 to 1): wire the x and y of a Pointer into them, or let it sway on its own.
import { LUMA } from '../core/colour.js';

const W = LUMA;

export const holoNode = {
  group: 'Filter', title: 'Holo', also: ['Hologram', 'Holographic', 'Projection', 'Sci-fi', 'Scanlines', 'Foil', 'Iridescent', 'Rainbow', 'Prism', 'Chrome', 'Sticker', 'Trading card', 'Glitch', 'Flicker'],
  help: 'Makes a picture a hologram. "projection" is the light of a projector in the air: one tint, running lines, the colours a little apart, a glowing edge, flicker and a band that slips now and then; what is dark lets the ground through. ' +
    '"foil" is the rainbow of a foil card: bands of colour that move as it tilts, and glitter that lights up at some angles. Wire the x and y of a Pointer into "tiltx" and "tilty" to tilt it by hand.',
  uses: ['a title that hangs in the air as a hologram', 'a foil card that shines as the pointer moves over it', 'a logo with a glitch'],
  in: [{ name: 'source', type: 'color', help: 'the picture that becomes a hologram: a Text, a logo, a film' },
    { name: 'height', type: 'mono', label: 'mask', help: 'for "foil": a relief the rainbow follows, as if pressed into the foil: a Noise, a Text, a Height to Normal of a picture' }],
  types: { out: 'color' },
  moves: true,
  tabs: { Glitch: true },
  params: {
    look: { v: 'projection', choice: ['projection', 'foil'], help: '"projection": light in the air with lines and flicker. "foil": the rainbow of a foil card' },
    tint: { show: { look: ['projection'] }, v: [0.35, 0.9, 1.0], help: 'the colour of the light' },
    amount: { v: 1, min: 0, max: 1, help: 'how much of the effect: 0 is the picture as it was' },
    lines: { show: { look: ['projection'] }, v: 4, min: 0, max: 40, soft: [0, 12], px: true, help: 'how far apart the lines are, in pixels; 0 is none' },
    run: { show: { look: ['projection'] }, v: 20, min: -400, max: 400, soft: [-100, 100], help: 'how fast the lines run, in pixels per second' },
    split: { show: { look: ['projection'] }, v: 3, min: 0, max: 40, soft: [0, 12], px: true, help: 'how far red and blue lie apart, in pixels' },
    edge: { show: { look: ['projection'] }, v: 0.6, min: 0, max: 2, help: 'how much the edges of the picture glow' },
    bands: { show: { look: ['foil'] }, v: 3, min: 0.2, max: 20, soft: [0.5, 8], help: 'how many rainbows lie across the canvas' },
    glitter: { show: { look: ['foil'] }, v: 0.5, min: 0, max: 2, help: 'how much fine glitter lights up as it tilts' },
    tiltx: { v: 0, min: -1, max: 1, help: 'how far it is tilted to the side: wire the x of a Pointer into it, with a range from -1 to 1' },
    tilty: { v: 0, min: -1, max: 1, help: 'how far it is tilted forward' },
    sway: { v: 0.3, min: 0, max: 1, help: 'how much it tilts on its own, slowly' },
    flicker: { tab: 'Glitch', v: 0.3, min: 0, max: 1, help: 'how much the light flickers' },
    glitch: { tab: 'Glitch', v: 0.3, min: 0, max: 1, help: 'how often a band of the picture slips sideways' },
    seed: { tab: 'Glitch', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other flicker and glitches' },
  },
  out: {
    out: (c) => {
      const tilt = `(vec2f(${c.u('tiltx')}, ${c.u('tilty')}) + vec2f(sin(U.time * 0.37), sin(U.time * 0.23 + 1.3)) * ${c.u('sway')})`;
      if (c.choice('look') === 'foil') return `  let s: vec4f = ${c.in('source', 'p')};
  let col: vec3f = s.rgb / max(s.a, 0.0001);
  let tilt: vec2f = ${tilt};
  let uv: vec2f = p / U.grid.y;
  let lum: f32 = dot(col, ${W});
  // The rainbow: bands across the canvas that move with the tilt, bent by the relief and by how light the picture is.
  let rise: f32 = ${c.wired('height') ? `${c.in('height', 'p')}.x` : '0.0'};
  let h: f32 = dot(uv, vec2f(0.8, 0.6)) * ${c.u('bands')} + dot(tilt, vec2f(1.3, 0.9)) + lum * 0.6 + rise * 0.6;
  let rainbow: vec3f = 0.5 + 0.5 * cos(6.2831853 * (h + vec3f(0.0, 0.33, 0.67)));
  // Glitter: fine flecks, each catches the light at an angle of its own.
  let fleck: vec2f = floor(p * U.cell / 3.0);
  let a: f32 = rnd(u32(fleck.x + 32768.0), u32(fleck.y + 32768.0), 5u) * 6.2831853;
  let catches: f32 = pow(max(dot(vec2f(cos(a), sin(a)), normalize(tilt + vec2f(0.0001))), 0.0), 40.0) * smoothstep(0.05, 0.4, length(tilt));
  // Foil is silver first: the rainbow lies over it, strongest where the light falls in at a slant.
  let silver: vec3f = vec3f(0.55 + 0.45 * lum) * (0.85 + 0.3 * dot(tilt, vec2f(0.5, -0.5)));
  let foil: vec3f = col * mix(silver, rainbow * 1.3, 0.55) + vec3f(catches * ${c.u('glitter')});
  return vec4f(mix(col, foil, ${c.u('amount')}) * s.a, s.a);`;
      return `  let tilt: vec2f = ${tilt};
  let t: f32 = U.time;
  // Now and then a band slips sideways: a few frames long, at a height of its own.
  let beat: u32 = u32(max(U.frame, 0.0)) / 4u + u32(max(${c.u('seed')}, 0.0)) * 7919u;
  let slips: bool = rnd(beat, 11u, 3u) < ${c.u('glitch')} * 0.12;
  let band: f32 = rnd(beat, 12u, 3u) * U.grid.y;
  let thick: f32 = (0.02 + 0.08 * rnd(beat, 13u, 3u)) * U.grid.y;
  var at: vec2f = p + tilt * vec2f(6.0, 4.0) / U.cell;
  if (slips && abs(p.y - band) < thick) { at.x = at.x + (rnd(beat, 14u, 3u) - 0.5) * 0.15 * U.grid.x; }
  // The three colours a little apart.
  let off: vec2f = vec2f(${c.u('split')} * (1.0 + 2.0 * select(0.0, 1.0, slips)), 0.0);
  let r: vec4f = ${c.in('source', 'at + off')};
  let g: vec4f = ${c.in('source', 'at')};
  let b: vec4f = ${c.in('source', 'at - off')};
  var lum: vec3f = vec3f(dot(r.rgb, ${W}), dot(g.rgb, ${W}), dot(b.rgb, ${W}));
  // The edge glows: where the picture changes fast.
  let e: f32 = max(${c.u('split')}, 1.0);
  let gx: f32 = dot(${c.in('source', 'at + vec2f(e, 0.0)')}.rgb - ${c.in('source', 'at - vec2f(e, 0.0)')}.rgb, ${W});
  let gy: f32 = dot(${c.in('source', 'at + vec2f(0.0, e)')}.rgb - ${c.in('source', 'at - vec2f(0.0, e)')}.rgb, ${W});
  let rim: f32 = clamp(length(vec2f(gx, gy)) * ${c.u('edge')}, 0.0, 1.5);
  // Lines that run, and flicker.
  let period: f32 = ${c.u('lines')};
  let line: f32 = select(1.0, 0.35 + 0.65 * smoothstep(-0.3, 0.6, sin(6.2831853 * (p.y * U.cell - t * ${c.u('run')}) / max(period * U.cell, 0.5))), period > 0.0);
  let flick: f32 = 1.0 - ${c.u('flicker')} * (0.25 * rnd(u32(max(U.frame, 0.0)), 21u, 3u) + 0.5 * select(0.0, 1.0, rnd(u32(max(U.frame, 0.0)) / 3u, 22u, 3u) < 0.05));
  let grain: f32 = 0.92 + 0.16 * rnd(u32(p.x * 7.0 + 50000.0), u32(p.y * 7.0 + 50000.0), u32(max(U.frame, 0.0)));
  let light: vec3f = (lum * 0.8 * ${c.u('tint')} + vec3f(rim) * mix(${c.u('tint')}, vec3f(1.0), 0.5)) * line * flick * grain;
  let a: f32 = clamp(max(max(light.x, light.y), light.z), 0.0, 1.0);
  let s: vec4f = ${c.in('source', 'p')};
  // (amount 0: the picture as it was)
  return mix(s, vec4f(light, a), ${c.u('amount')});`;
    },
  },
};
