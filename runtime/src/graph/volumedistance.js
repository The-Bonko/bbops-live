// bbops live — Volume Distance: a true distance out of any volume.
//
// A Math on a distance, a noise that is added, a density that a block kept: what comes out is no longer "how far to the
// surface", only "inside or outside". A ray, a soft shadow, a Volume Combine with a round seam and points that collide
// all want the real thing. This node works it out again, in a box of cells, for the whole box and not only near the
// surface.
//
// Jump flooding, spread over the pictures. Every cell keeps the place of the nearest point of the surface it knows of.
// Each step it asks 26 cells around it, a jump away, what they know, and keeps the nearest. The jump halves from step to
// step (half the box, a quarter, ... one cell) and then starts again, so a still shape is right after about eight
// steps, and a shape that moves is followed a few steps behind.
//
//   xyz  the nearest point of the surface this cell knows, in cells of the box (a cell's middle is at its number + 0.5)
//   w    1 once it knows one, and 2 more when the cell itself lies inside
//
// A cell is on the surface when it is inside and a neighbour is not, or the other way round. Its point is not its
// middle but that middle moved onto the surface (along the slope of what comes in), so the result is as smooth as the
// volume that went in and not a heap of cells. A point a cell knows is dropped when the cell it came from is no longer
// on the surface: what moves leaves no ghost.

import { boxOf } from './box.js';
import { BOX, atlasOf, cellPlace, inBox } from './volume.js';

const cellAt = (g, q) => `${g}Cell((${q}).xy, (${q}).z)`;
const SIX = ['vec3i(1, 0, 0)', 'vec3i(-1, 0, 0)', 'vec3i(0, 1, 0)', 'vec3i(0, -1, 0)', 'vec3i(0, 0, 1)', 'vec3i(0, 0, -1)'];
const AXES = [['x', 'vec3f(h.x, 0.0, 0.0)'], ['y', 'vec3f(0.0, h.y, 0.0)'], ['z', 'vec3f(0.0, 0.0, h.z)']];

const step = (c, a) => {
  const g = c.grid, n = a.n, rounds = Math.ceil(Math.log2(n)) + 1;
  if (!c.wired('volume')) return '  return vec4f(0.0);';
  // What comes in as one number that is 0 on the surface and below 0 inside, about one a cell.
  const value = (at) => (c.choice('from') === 'density' ? `(${c.u('level')} - ${c.vol('volume', 'density')}(${at}).x)` : `(${c.vol('volume')}(${at}).x / hm)`);
  return `${cellPlace(c, a)}  if (layer >= ${n}) { return vec4f(0.0); }
  let q: vec3i = vec3i(c - tile * ${n}, layer);
  let h: vec3f = size / ${n}.0;
  let hm: f32 = min(h.x, min(h.y, h.z));
  let mid: vec3f = vec3f(q) + 0.5;
  let v: f32 = ${value('at')};
  let inside: bool = v < 0.0;
  // On the surface: a neighbour lies on the other side (as it said one step ago).
  var edge: bool = false;
${SIX.map((e) => `  if ((${cellAt(g, `q + ${e}`)}.w > 1.5) != inside) { edge = true; }`).join('\n')}
  var best: vec3f = vec3f(0.0);
  var far: f32 = 1.0e9;
  var known: bool = false;
  if (edge) {
    let slope: vec3f = vec3f(${AXES.map(([, e]) => `${value(`at + ${e}`)} - ${value(`at - ${e}`)}`).join(', ')}) * 0.5;
    best = mid + clamp(-slope * v / max(dot(slope, slope), 0.0001), vec3f(-0.5), vec3f(0.5));
    far = length((best - mid) * h);
    known = true;
  }
  // The jump of this step: half the box, a quarter, ... one cell, one cell again, and round.
  let turn: i32 = i32(round(U.time / max(U.dt, 0.000001))) % ${rounds};
  let jump: i32 = max(i32(floor(${n}.0 / exp2(f32(turn + 1)) + 0.5)), 1);
  for (var k: i32 = -1; k <= 1; k++) {
    for (var j: i32 = -1; j <= 1; j++) {
      for (var i: i32 = -1; i <= 1; i++) {
        let o: vec4f = ${cellAt(g, 'q + vec3i(i, j, k) * jump')};
        let w: i32 = i32(o.w + 0.5);
        if (w != 1 && w != 3) { continue; }
        let d: f32 = length((o.xyz - mid) * h);
        if (d < far) { far = d; best = o.xyz; known = true; }
      }
    }
  }
  // Is the cell that point came from still on the surface? (It then holds a point inside itself.)
  if (known && !edge) {
    let home: vec3i = vec3i(floor(best));
    let there: vec4f = ${cellAt(g, 'home')};
    let w: i32 = i32(there.w + 0.5);
    let own: vec3i = vec3i(floor(there.xyz));
    if ((w != 1 && w != 3) || own.x != home.x || own.y != home.y || own.z != home.z) { known = false; } // (written out: GLSL compares no vectors)
  }
  return vec4f(best, select(0.0, 1.0, known) + select(0.0, 2.0, inside));`;
};

export const volumeDistance = {
  moves: true,
  group: 'Volume', title: 'Volume Distance', also: ['Redistance', 'SDF', 'Signed distance', 'Jump flood', 'JFA', 'VDB Reshape', 'Rebuild', 'Renormalize', 'Density to SDF', 'Fog to SDF', 'Convert'],
  help: 'Makes a true distance out of any volume: how far every place is from its surface, in the whole box and not only near the shape. Put it behind a Math or a noise on a distance, behind a Volume Code that only says inside or outside, or behind smoke ("from: density") to make a solid of it. Then a Volume Surface, soft shadows, a round seam of a Volume Combine and points that collide work as they should. It is kept in a box of cells and finds the distance in about eight steps, so a shape that moves is followed a few steps behind. It asks the volume before it 7 times: a Cache or a Block before it keeps that cheap.',
  in: [{ name: 'volume', type: 'volume', help: 'the volume: a shape whose distance is no longer true, or a density' }],
  types: { out: 'volume' },
  params: {
    from: { v: 'distance', choice: ['distance', 'density'], help: 'what says where the surface is: the distance of the volume (below 0 is inside), or its density (above "level" is inside)' },
    level: { port: true, show: { from: ['density'] }, v: 0.5, min: 0, max: 1, help: 'for "density": how much there must be to count as inside' },
    resolution: { v: '96', choice: ['32', '48', '64', '96', '128', '192'], help: 'how many cells the box has each way: more is sharper, and eight times the work for twice the number' },
    ...BOX,
  },
  state: {
    prec: 'f32',
    steps: (c0) => { const a = atlasOf(+c0.choice('resolution')); return [{ to: '', size: a.size, atlas: (c) => ({ ...a, box: boxOf(c) }), body: (c) => step(c, a) }]; },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    // Between the cells: each of the eight cells around a place says how far that place is from the point it knows,
    // and those eight answers are mixed. So the surface is smooth, and not a step at every cell.
    sdf: (c) => {
      const n = +c.choice('resolution');
      const one = c.fn('one', 'f32', () => `${boxOf(c)}  let o: vec4f = ${cellAt(c.grid, 'q')};
  let w: i32 = i32(o.w + 0.5);
  var d: f32 = max(size.x, max(size.y, size.z)); // (it knows no surface: there is none in the box, or the first steps have not found it yet)
  if (w == 1 || w == 3) { d = length(b - (lo + o.xyz / ${n}.0 * size)); }
  return select(d, -d, w > 1);`, ', q: vec3i, b: vec3f');
      return `${inBox(c)}  let v: vec3f = (b - lo) / size * ${n}.0 - 0.5;
  let q: vec3i = vec3i(floor(v));
  let t: vec3f = v - floor(v);
  let x00: f32 = mix(${one}(p.xy, q, b), ${one}(p.xy, q + vec3i(1, 0, 0), b), t.x);
  let x10: f32 = mix(${one}(p.xy, q + vec3i(0, 1, 0), b), ${one}(p.xy, q + vec3i(1, 1, 0), b), t.x);
  let x01: f32 = mix(${one}(p.xy, q + vec3i(0, 0, 1), b), ${one}(p.xy, q + vec3i(1, 0, 1), b), t.x);
  let x11: f32 = mix(${one}(p.xy, q + vec3i(0, 1, 1), b), ${one}(p.xy, q + vec3i(1, 1, 1), b), t.x);
  return vec4f(mix(mix(x00, x10, t.y), mix(x01, x11, t.y), t.z) + length(p - b));`;
    },
  },
  uses: ['smoke of a block that becomes a solid you can light', 'a shape after a noise on its distance, with soft shadows that are right again'],
};
