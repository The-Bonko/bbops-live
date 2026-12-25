// bbops live — Transform on points.
//
// A Transform moves, turns and scales a picture around the middle of the canvas, and a volume in space (voltransform.js).
// With Points in its "source" it does the same to every point: "x" and "y" move them as far as they move a picture,
// "turn" turns them in the plane of the canvas, "scale" makes the set larger around the middle, and "z", "spin" and
// "tilt" move and turn them in space, as they do a volume. So a grid of points laid flat on the floor is a tilt of 90.
//
// Every point goes along whole: its place and its home (so a Point Target brings it to its new home), its speed and its
// normal turn with it, its size grows with the scale, and its own turn gets "turn" on top. It works where it stands:
// before a Points block it moves what is born, inside one it moves the points again every step.
//
// It is an engine (fronts.js): the library shows one Transform, and only while Points go into it does the compiler put
// this node in its place. So every graph with a flat Transform, or one on a volume, keeps its kernels to the letter.

import { UNIT } from './box.js';

const has = (c, k) => (c.has(k) ? c.u(k) : '0.0');

// The turns of the Transform, forwards (the volume works them out backwards): spin, then tilt, then turn.
function turns(c, v) {
  return `${c.has('spin') ? `  ${v} = vec3f(${v}.x * cos(tc) - ${v}.z * sin(tc), ${v}.y, ${v}.z * cos(tc) + ${v}.x * sin(tc));\n` : ''}${c.has('tilt') ? `  ${v} = vec3f(${v}.x, ${v}.y * cos(tb) - ${v}.z * sin(tb), ${v}.z * cos(tb) + ${v}.y * sin(tb));\n` : ''}  ${v} = vec3f(${v}.x * cos(ta) - ${v}.y * sin(ta), ${v}.y * cos(ta) + ${v}.x * sin(ta), ${v}.z);
`;
}

// "stretch": taller (or wider) on the canvas, after the turns; the size of a point stays.
const up = (c, v) => (c.has('stretch') ? `  ${v}.y = ${v}.y * ${c.u('stretch')};\n` : '');

function body(c) {
  return `  var q: Point = ${c.pts('source')}(i);
  let s: f32 = max(${c.u('scale')}, 0.001);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  let shift: vec3f = vec3f(vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid, ${has(c, 'z')} * ${UNIT});
  let ta: f32 = ${c.u('turn')} * 0.01745329;
${c.has('tilt') ? `  let tb: f32 = ${c.u('tilt')} * 0.01745329;\n` : ''}${c.has('spin') ? `  let tc: f32 = ${c.u('spin')} * 0.01745329;\n` : ''}  var at: vec3f = (q.pos - mid) * s;
${turns(c, 'at')}${up(c, 'at')}  q.pos = mid + at + shift;
  var home: vec3f = (q.home - mid) * s;
${turns(c, 'home')}${up(c, 'home')}  q.home = mid + home + shift;
  var vel: vec3f = q.vel * s;
${turns(c, 'vel')}${up(c, 'vel')}  q.vel = vel;
  var nrm: vec3f = q.nrm;
${turns(c, 'nrm')}  q.nrm = nrm;
  q.size = q.size * s;
  q.turn = q.turn + ta;
  return q;`;
}

// def: the Transform of the library. The engine has the same sliders, all shown.
export function pointTransform(def) {
  return {
    ...def, hidden: true, gizmo: undefined, mask: false, also: undefined,
    in: [{ ...def.in[0], type: 'points', takes: undefined }],
    types: { out: 'points' },
    params: Object.fromEntries(Object.entries(def.params).map(([k, p]) => [k, p.volume ? { ...p, volume: undefined, pointsToo: undefined } : p])),
    reads: () => ['home'],
    out: { out: body },
  };
}
