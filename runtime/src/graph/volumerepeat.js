// bbops live — Volume Repeat: one solid, many times.
//
// Nothing is copied: a place asks which copies are nearest, and asks the shape where that place is in each of them. So a
// hundred copies cost what a few do. In a grid that is the nearest cell and the next one along every axis that repeats
// (8 looks at most), in a ring the nearest two, for a mirror every side. A copy that is larger than its cell, or pushed
// far from it, can be nearer than those: keep copies about within their gap.
//
// Every copy has a number of its own (a hash of where it is in the pattern), for a size, a turn and a colour that vary.
// A copy is made smaller around the middle of the pattern ("x", "y", "z"): put the shape there. A picture in "falloff"
// sets the size of each copy by where it stands: a Falloff, a Ramp, a noise that moves.
// With "smooth" neighbours melt into each other, as in a Volume Combine.

import { UNIT } from './box.js';
import { PLACE } from './volume.js';

const FAR = '1000000000.0';
const GRID = { show: { mode: ['grid'] } }, RING = { show: { mode: ['ring'] } }, VARY = { tab: 'Vary' };

// One copy: its middle "ci" (from the middle of the pattern), its number "h"; "turnBack" brings a place into its space.
// mul: a factor in front of the size (0 leaves the copy out without a branch around it)
const copy = (c, turnBack = '', mul = '') => `    var s: f32 = ${mul}max(1.0 + ${c.u('varySize')} * spbyte(h, 0u), 0.05)${c.wired('falloff') ? ` * clamp(${c.in('falloff', 'piv.xy + ci.xy')}.x, 0.0, 4.0)` : ''};
    var l: vec3f = q - ci${c.has('varyPlace') ? ` - spdir(sph(h + 13u)) * (${c.u('varyPlace')} * ${UNIT} * (0.5 + 0.5 * spbyte(h, 3u)))` : ''};
${turnBack}${c.has('varyTurn') ? `    l = spturn(l, spdir(sph(h + 7u)), radians(${c.u('varyTurn')}) * spbyte(h, 1u));\n` : ''}    if (s > 0.02) {
      let src: vec3f = piv + l / s;
      let d: f32 = ${c.vol('volume')}(src).x * s;
${c.has('smooth') ? `      let kk: f32 = max(${c.u('smooth')}, 0.0001);
      let t: f32 = clamp(0.5 + 0.5 * (d - sd) / kk, 0.0, 1.0);
      sd = mix(d, sd, t) - kk * t * (1.0 - t);
` : ''}      if (d < bd) { bd = d; bq = src; bh = h; }
    }
`;

const walk = (c) => {
  c.lib('space');
  const mode = c.choice('mode'), seed = `u32(max(${c.u('seed')}, 0.0))`;
  let t = `  let piv: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  let q: vec3f = p - piv;
  var bd: f32 = ${FAR};
  var sd: f32 = ${FAR};
  var bq: vec3f = p;
  var bh: u32 = 0u;
`;
  if (mode === 'ring') {
    const flat = c.choice('plane') === 'flat', along = c.choice('face') === 'along';
    t += `  let n: f32 = max(floor(${c.u('count')} + 0.5), 1.0);
  let stepA: f32 = 6.2831853 / n;
  let u: f32 = atan2(q.x, ${flat ? '-q.y' : 'q.z'}) / stepA;
  let k0: f32 = floor(u + 0.5);
  let many: i32 = min(2, i32(U.view.x) + 2);
  for (var k: i32 = 0; k < many; k++) {
    let kn: f32 = k0 + f32(k) * select(-1.0, 1.0, u > k0);
    let a: f32 = kn * stepA;
    let ci: vec3f = ${c.u('radius')} * ${UNIT} * ${flat ? 'vec3f(sin(a), -cos(a), 0.0)' : 'vec3f(sin(a), 0.0, cos(a))'};
    let h: u32 = sph3(vec3i(i32(kn - n * floor(kn / n)), 0, 0), ${seed});
${copy(c, along ? (flat ? '    l = vec3f(l.x * cos(a) + l.y * sin(a), l.y * cos(a) - l.x * sin(a), l.z);\n' : '    l = vec3f(l.x * cos(a) - l.z * sin(a), l.y, l.x * sin(a) + l.z * cos(a));\n') : '')}  }
`;
  } else if (mode === 'mirror') {
    const axes = c.choice('across'), m = axes.length;
    t += `  let many: i32 = min(${2 ** m}, i32(U.view.x) + ${2 ** m});
  for (var k: i32 = 0; k < many; k++) {
    let flip: vec3f = vec3f(${['x', 'y', 'z'].map((ax) => (axes.includes(ax) ? `1.0 - 2.0 * f32((k >> ${axes.indexOf(ax)}u) & 1)` : '1.0')).join(', ')});
    let ci: vec3f = vec3f(0.0);
    let h: u32 = sph3(vec3i(k, 0, 0), ${seed});
${copy(c, '    l = l * flip;\n')}  }
`;
  } else {
    // "endless": along those axes there is no first and no last cell (the idea of the cells of blobs in "Mana Battery", BSD).
    const endless = c.choice('endless'), free = (ax) => endless !== 'off' && endless.includes(ax), open = endless !== 'off';
    t += `  let gap: vec3f = max(vec3f(${c.u('gapX')}, ${c.u('gapY')}, ${c.u('gapZ')}) * ${UNIT}, vec3f(0.001));
  let n: vec3f = max(floor(vec3f(${free('x') ? '1.0' : c.u('columns')}, ${free('y') ? '1.0' : c.u('rows')}, ${free('z') ? '1.0' : c.u('layers')}) + 0.5), vec3f(1.0));
  let u: vec3f = q / gap + (n - 1.0) * 0.5;
${open ? `  let lo: vec3f = vec3f(${['x', 'y', 'z'].map((ax) => (free(ax) ? '-100000.0' : '0.0')).join(', ')});
  let hi: vec3f = n - 1.0 - lo;
` : ''}  let i0: vec3f = clamp(floor(u + 0.5), ${open ? 'lo, hi' : 'vec3f(0.0), n - 1.0'});
  let i1: vec3f = clamp(i0 + sign(u - i0), ${open ? 'lo, hi' : 'vec3f(0.0), n - 1.0'});
  let same: vec3f = vec3f(1.0) - abs(sign(i1 - i0));
  let many: i32 = min(8, i32(U.view.x) + 8);
  for (var k: i32 = 0; k < many; k++) {
    let bit: vec3f = vec3f(f32(k & 1), f32((k >> 1u) & 1), f32((k >> 2u) & 1));
    // (an axis with one cell to choose from has no second one). A size of 0, not a "continue": with the continue the
    // compiler of Chrome on Windows (DXC) gave a kernel that did not give the same numbers twice on an NVIDIA card (22 Dec 2026).
    let keep: f32 = select(1.0, 0.0, dot(bit, same) > 0.5);
    let idx: vec3f = mix(i0, i1, bit);
    let ci: vec3f = (idx - (n - 1.0) * 0.5) * gap;
    let h: u32 = sph3(vec3i(idx), ${seed});
${copy(c, '', 'keep * ')}  }
`;
  }
  return t;
};
const row = (name) => (c) => (c.wired('volume') ? `${walk(c)}  return ${c.vol('volume', name)}(bq);` : '  return vec4f(0.0);');

export const volumeRepeat = {
  group: 'Volume', title: 'Volume Repeat', gizmo: { kind: 'space' }, also: ['Cloner', 'Array', 'Duplicate', 'Copies', 'Instances', 'Mirror', 'Symmetry', 'Radial', 'Ring', 'Grid', 'Pattern', 'Tile 3D', 'Domain repetition'],
  help: 'One solid, many times: in a grid, round a ring, or mirrored. Nothing is copied, so a hundred copies cost what a few do. Every copy can have its own size, turn and colour (tab Vary), a picture in "falloff" sets the size of each copy by where it stands, and with "smooth" neighbours melt into each other. ' +
    'Put the shape in the middle of the pattern ("x", "y", "z": the middle of the canvas at first), and keep the copies about within their gap: a copy much larger than that is cut off. Behind it a Volume Surface and a Shade, or a Studio Look.',
  in: [{ name: 'volume', type: 'volume', help: 'the solid that is repeated' },
    { name: 'falloff', type: 'mono', help: 'how large each copy is, read where that copy stands: 1 is as it is, 0 is gone. A Falloff, a Ramp or a noise' }],
  types: { out: 'volume' },
  params: {
    mode: { v: 'grid', choice: ['grid', 'ring', 'mirror'], help: '"grid": rows and columns, and layers in depth. "ring": round a circle. "mirror": the shape and its mirror image' },
    columns: { ...GRID, v: 3, min: 1, max: 100, soft: [1, 12], step: 1, help: 'how many copies from left to right' },
    rows: { ...GRID, v: 1, min: 1, max: 100, soft: [1, 12], step: 1, help: 'how many copies from top to bottom' },
    layers: { ...GRID, v: 1, min: 1, max: 100, soft: [1, 12], step: 1, help: 'how many copies from front to back' },
    gapX: { ...GRID, label: 'gap x', v: 30, min: 0.1, max: 400, soft: [5, 100], help: 'how far the copies are apart from left to right, in % of the canvas height' },
    gapY: { ...GRID, label: 'gap y', v: 30, min: 0.1, max: 400, soft: [5, 100], help: 'the same from top to bottom' },
    gapZ: { ...GRID, label: 'gap z', v: 30, min: 0.1, max: 400, soft: [5, 100], help: 'the same from front to back' },
    endless: { ...GRID, late: true, v: 'off', choice: ['off', 'x', 'xz', 'xy', 'xyz'], help: 'along which axes the grid never ends: "xz" is a floor of copies to the horizon, "xyz" fills all of space. The count along such an axis is not used. It costs the same as a few copies: a place only asks the cells nearest to it. Every cell keeps its own number for "vary" and for the row "id"' },
    count: { ...RING, v: 8, min: 1, max: 200, soft: [2, 24], step: 1, help: 'how many copies round the ring' },
    radius: { ...RING, v: 30, min: 0, max: 400, soft: [0, 100], help: 'how large the ring is, in % of the canvas height' },
    plane: { ...RING, v: 'flat', choice: ['flat', 'upright'], help: '"flat": a ring in the canvas, as a clock. "upright": a ring that lies down, as a carousel' },
    face: { ...RING, v: 'along', choice: ['along', 'same'], help: '"along": every copy turns with the ring, as the numbers of a clock that all point outwards. "same": they all stand as the shape does' },
    across: { show: { mode: ['mirror'] }, v: 'x', choice: ['x', 'y', 'z', 'xy', 'xz', 'xyz'], help: 'mirrored from left to right (x), from top to bottom (y), from front to back (z), or several of those' },
    smooth: { v: 0, wakes: true, min: 0, max: 400, soft: [0, 100], px: true, help: 'how wide the rounded join between neighbours is, in pixels: copies that touch melt into each other' },
    ...PLACE,
    varySize: { ...VARY, label: 'vary size', v: 0, min: 0, max: 1, help: 'how much the size differs from copy to copy' },
    varyTurn: { ...VARY, label: 'vary turn', v: 0, wakes: true, min: 0, max: 360, soft: [0, 180], help: 'how far every copy is turned its own way, in degrees' },
    varyPlace: { ...VARY, late: true, label: 'vary place', v: 0, wakes: true, min: 0, max: 200, soft: [0, 30], help: 'how far every copy is moved from its place, each its own way, in % of the canvas height. Keep it well below the gap, or a copy is cut off where its cell ends' },
    varyColour: { ...VARY, label: 'vary color', v: 0, wakes: true, min: 0, max: 1, help: 'how much of "tint" every copy gets: each its own share. The shape needs a colour of its own' },
    tint: { ...VARY, v: [0.231, 0.357, 1], help: 'the colour for "vary color"' },
    seed: { ...VARY, v: 0, min: 0, max: 1000, step: 1, help: 'another number is another variation' },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => (c.wired('volume') ? `${walk(c)}  return vec4f(${c.has('smooth') ? 'sd' : 'bd'});` : `  return vec4f(${FAR});`),
    color: (c) => (!c.wired('volume') ? '  return vec4f(0.0);' : !c.has('varyColour') ? row('color')(c) : `${walk(c)}  let own: vec4f = ${c.vol('volume', 'color')}(bq);
  return vec4f(mix(own.rgb, ${c.u('tint')}, clamp(${c.u('varyColour')} * (0.5 + 0.5 * spbyte(bh, 2u)), 0.0, 1.0)), own.a);`),
    look: row('look'), density: row('density'), heat: row('heat'), own: row('own'), ownb: row('ownb'), frame: row('frame'), velocity: row('velocity'), layer: row('layer'),
    id: (c) => (c.wired('volume') ? `${walk(c)}  return vec4f(f32(bh & 65535u));` : '  return vec4f(0.0);'),
  },
  uses: ['a wall of the same letter, each a little different', 'petals round a middle that melt into one flower'],
};
