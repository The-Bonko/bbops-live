// bbops live — Transform on a volume.
//
// A Transform moves, turns and scales a picture around the middle of the canvas. With a volume in its "source" (a
// Shape 3D, an Extrude, a Mesh In, a Volume Combine) it does the same in space: "x" and "y" move it as far as they move
// a picture, "turn" turns it in the plane of the canvas as it turns a picture, so seen from the front both look alike.
// Only with a volume it has three more: "z" (towards you), "spin" (around the upright axis) and "tilt" (forwards).
//
// Nothing is moved: for a place in space it works out where that was before (the turns back, the scale back) and asks
// the volume there, row by row. The distance grows with the scale, so it stays a distance a ray can walk; a speed is
// turned and scaled the other way round. The space of a texture (own, ownb, frame) goes along, so a Map stays on it.
//
// It is an engine (fronts.js): the library shows one Transform, and only while a volume goes into it does the compiler
// put this node in its place. So every graph with a flat Transform keeps its kernels to the letter.

import { UNIT } from './box.js';
import { VOLUME_ROWS } from './volume.js';

const has = (c, k) => (c.has(k) ? c.u(k) : '0.0');

// q: where the place p was before the transform.
const back = (c) => `  let s: f32 = max(${c.u('scale')}, 0.001);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  var v: vec3f = p - mid - vec3f(vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid, ${has(c, 'z')} * ${UNIT});
${c.has('stretch') ? `  let k: f32 = max(${c.u('stretch')}, 0.001);
  v.y = v.y / k;
` : ''}  let ta: f32 = ${c.u('turn')} * 0.01745329;
  v = vec3f(v.x * cos(ta) + v.y * sin(ta), v.y * cos(ta) - v.x * sin(ta), v.z);
${c.has('tilt') ? `  let tb: f32 = ${c.u('tilt')} * 0.01745329;
  v = vec3f(v.x, v.y * cos(tb) + v.z * sin(tb), v.z * cos(tb) - v.y * sin(tb));
` : ''}${c.has('spin') ? `  let tc: f32 = ${c.u('spin')} * 0.01745329;
  v = vec3f(v.x * cos(tc) + v.z * sin(tc), v.y, v.z * cos(tc) - v.x * sin(tc));
` : ''}  let q: vec3f = mid + v / s;
`;
// A direction of the volume as it is seen after the transform: the turns the other way round, times the scale.
const ahead = (c, d) => `  var w: vec3f = ${d} * s;
${c.has('spin') ? '  w = vec3f(w.x * cos(tc) - w.z * sin(tc), w.y, w.z * cos(tc) + w.x * sin(tc));\n' : ''}${c.has('tilt') ? '  w = vec3f(w.x, w.y * cos(tb) - w.z * sin(tb), w.z * cos(tb) + w.y * sin(tb));\n' : ''}  w = vec3f(w.x * cos(ta) - w.y * sin(ta), w.y * cos(ta) + w.x * sin(ta), w.z);
`;

// Where the place q of the volume was one step ago, after the transform of then (c.was): the way of back() the other
// way round, with the sliders of a step ago. From that and p, the speed of the Transform itself.
const MOTION = ['x', 'y', 'z', 'turn', 'tilt', 'spin', 'scale', 'stretch'];
const was = (c, k) => (['x', 'y', 'turn', 'scale'].includes(k) || c.has(k) ? c.was(k) : k === 'stretch' ? '1.0' : '0.0'); // (as back() reads them)
const before = (c) => `  var o: vec3f = (q - mid) * max(${was(c, 'scale')}, 0.001);
${c.has('spin') ? `  let oc: f32 = ${was(c, 'spin')} * 0.01745329;
  o = vec3f(o.x * cos(oc) - o.z * sin(oc), o.y, o.z * cos(oc) + o.x * sin(oc));
` : ''}${c.has('tilt') ? `  let ob: f32 = ${was(c, 'tilt')} * 0.01745329;
  o = vec3f(o.x, o.y * cos(ob) - o.z * sin(ob), o.z * cos(ob) + o.y * sin(ob));
` : ''}  let oa: f32 = ${was(c, 'turn')} * 0.01745329;
  o = vec3f(o.x * cos(oa) - o.y * sin(oa), o.y * cos(oa) + o.x * sin(oa), o.z);
${c.has('stretch') ? `  o.y = o.y * max(${was(c, 'stretch')}, 0.001);
` : ''}  let then: vec3f = mid + o + vec3f(vec2f(${was(c, 'x')}, ${was(c, 'y')}) * 0.01 * U.grid, ${was(c, 'z')} * ${UNIT});
  let moved: vec3f = select(vec3f(0.0), (p - then) * U.cell / U.dt, U.dt > 0.0);
`;
// Does the Transform move by itself: "motion" always (a hand that drags it, a wire that drives it), or keys on a slider
// of its place, or on the Value it is wired from (a knob of a Model)? Then a collider reads how fast it goes (the row
// "velocity", c.moving in compile.js). A wire from anything else than a Value is read one step ago by a Step Ago (stepago.js).
export const MOVES = (param) => param('motion') === 'always';
const carries = (param, speaks, n, fromOf) => MOVES(param) || MOTION.some((k) => n.keys?.[k]?.length || (fromOf(k)?.type === 'value' && fromOf(k).keys?.value?.length));
export { MOTION };

const row = (name) => (c) => {
  if (!c.wired('source')) return name === 'sdf' ? '  return vec4f(1000000000.0);' : '  return vec4f(0.0);';
  const at = `${c.vol('source', name)}(q)`;
  // (y of the distance is how fast it may grow, which a scale does not change; x, z and w are lengths)
  if (name === 'sdf') return `${back(c)}  let d: vec4f = ${at};
  return vec4f(d.x * s${c.has('stretch') ? ' * min(k, 1.0)' : ''}, d.y, d.z * s, d.w * s);`; // (stretched, a distance is at most as long as the shorter way: it stays on the safe side)
  if (name === 'velocity') return `${back(c)}  let d: vec4f = ${at};
${ahead(c, 'd.xyz')}${c.carries() ? `${before(c)}  return vec4f(w + moved, d.w);` : '  return vec4f(w, d.w);'}`;
  return `${back(c)}  return ${at};`;
};

// def: the Transform of the library. The engine has the same sliders, all shown.
export function volumeTransform(def) {
  return {
    ...def, hidden: true, gizmo: undefined, mask: false, also: undefined,
    in: [{ ...def.in[0], type: 'volume', takes: undefined }],
    types: { out: 'volume' }, out: { out: () => '' },
    params: Object.fromEntries(Object.entries(def.params).map(([k, p]) => [k, p.volume ? { ...p, volume: undefined } : p])),
    volume: { through: 'source', ...Object.fromEntries([...VOLUME_ROWS, 'age'].map((r) => [r, row(r)])), carries },
  };
}
