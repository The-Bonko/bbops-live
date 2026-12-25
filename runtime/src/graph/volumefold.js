// bbops live — Volume Fold: a solid that folds space into itself.
//
// Before the shape is asked, the place is folded: mirrored onto one side of each axis (or of a few planes), moved, turned
// and made larger, again and again. Each fold makes copies of everything that lies on the other side, so a ball becomes a
// crystal, a box a fractal of rooms, a torus a knot of rings (a kaleidoscopic IFS, the folding of the shaders of Leon Denise
// and many in the demoscene). Every fold is a mirror, a move or a turn, which keep distances as they are, and a scale, by
// which the distance is divided at the end: so it stays a true distance or less, and a ray never walks through a wall.
//
// "folds" says how often; every fold costs a few lines per step of every ray, not a copy of the shape. Turn and shift
// are the same for every fold, so a slider changes the whole crystal at once; drive them and it unfolds.

import { UNIT } from './box.js';
import { PLACE } from './volume.js';

const FAR = '1000000000.0';
const PLANES = {
  // mirrored onto the positive side of x, y and z
  box: '    q = abs(q);\n',
  // the three planes of a tetrahedron: a Sierpinski kind of fold
  tetra: `    if (q.x + q.y < 0.0) { q = vec3f(-q.y, -q.x, q.z); }
    if (q.x + q.z < 0.0) { q = vec3f(-q.z, q.y, -q.x); }
    if (q.y + q.z < 0.0) { q = vec3f(q.x, -q.z, -q.y); }
`,
  // left and right only, and the upright axis turned into a wedge of "wedges": a kaleidoscope around it
  kaleidoscope: (c) => `    let wedge: f32 = 6.2831853 / max(floor(${c.u('wedges')} + 0.5), 1.0);
    var a: f32 = atan2(q.z, q.x);
    a = abs(a - wedge * floor(a / wedge + 0.5));
    let r: f32 = length(q.xz);
    q = vec3f(r * cos(a), abs(q.y), r * sin(a));
`,
};
// The place, folded "folds" times: q in the space around the middle of the fold, s how much larger it was made in all.
const folded = (c) => c.fn('folded', 'vec4f', () => {
  const plane = PLANES[c.choice('mirror')] || PLANES.box;
  return `  var q: vec3f = w3 - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  var s: f32 = 1.0;
  let shift: vec3f = vec3f(${c.u('shiftX')}, ${c.u('shiftY')}, ${c.u('shiftZ')}) * ${UNIT};
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  let grow: f32 = max(${c.u('scale')}, 1.0);
  let n: i32 = i32(clamp(floor(${c.u('folds')} + 0.5), 0.0, 12.0));
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loop out)
  let many: i32 = min(n, i32(U.view.x) + 12);
  for (var k: i32 = 0; k < many; k++) {
${typeof plane === 'function' ? plane(c) : plane}    q = q - shift;
    q = vec3f(q.x * cos(az) + q.y * sin(az), q.y * cos(az) - q.x * sin(az), q.z);
    q = vec3f(q.x, q.y * cos(ax) + q.z * sin(ax), q.z * cos(ax) - q.y * sin(ax));
    q = vec3f(q.x * cos(ay) - q.z * sin(ay), q.y, q.z * cos(ay) + q.x * sin(ay));
    q = q * grow;
    s = s * grow;
  }
  return vec4f(q, s);`;
}, ', w3: vec3f');
// Where the shape is asked: back around the middle of the fold.
const at = (c) => `  let f: vec4f = ${folded(c)}(p.xy, p);
  let src: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT}) + f.xyz;
`;
const row = (name) => (c) => (c.wired('volume') ? `${at(c)}  return ${c.vol('volume', name)}(src);` : '  return vec4f(0.0);');

export const volumeFold = {
  group: 'Volume', title: 'Volume Fold', gizmo: { kind: 'space' },
  also: ['Fold', 'Fractal', 'KIFS', 'Kaleidoscopic IFS', 'IFS', 'Kaleidoscope 3D', 'Crystal', 'Mandelbox', 'Sierpinski', 'Mirror fold', 'Symmetry', 'Demoscene', 'Recursive'],
  help: 'Folds space into itself before the shape is asked: mirrored, moved, turned and made larger, again and again, so one ball becomes a crystal, a box a fractal of rooms and a torus a knot of rings. ' +
    'Wire a Shape 3D or an Extrude into it and put it in the middle of the fold ("x", "y", "z"). "shift" and the turns are the same for every fold, so one slider changes all of it at once: drive them and it unfolds. ' +
    'Every fold costs a few lines per step of every ray, and stays sharp: behind it a Volume Surface and a Shade, as for any solid.',
  topics: ['3D>volumerepeat'], after: ['volumesurface', 'shade', 'volumecombine', 'volumedisplace'],
  icon: '<path d="M12 3l8 9-8 9-8-9z"/><path d="M12 3v18M4 12h16"/><path d="M8 7.5l8 9M16 7.5l-8 9"/>',
  uses: ['a crystal or a fractal that unfolds while its turns are driven, behind a title', 'a kaleidoscopic tunnel of rings and balls as a slow background for a screen'],
  in: [{ name: 'volume', type: 'volume', help: 'the solid that is folded: a ball, a box, a torus or a few of them in a Volume Combine' }],
  types: { out: 'volume' },
  params: {
    mirror: { v: 'box', choice: ['box', 'tetra', 'kaleidoscope'], help: 'how each fold mirrors. "box": onto the positive side of every axis, as a crystal. "tetra": over the three planes of a tetrahedron, a Sierpinski kind. "kaleidoscope": in wedges around the upright axis, and up and down' },
    folds: { v: 3, min: 0, max: 12, step: 1, help: 'how often space is folded. Every fold doubles what you see, and costs a little per step of a ray' },
    wedges: { show: { mirror: ['kaleidoscope'] }, v: 6, min: 1, max: 24, step: 1, help: 'for "kaleidoscope": in how many wedges each fold cuts the turn around the upright axis' },
    shiftX: { label: 'shift x', v: 12, min: -200, max: 200, soft: [-50, 50], help: 'how far every fold moves the place to the right, in % of the canvas height: the space between the copies' },
    shiftY: { label: 'shift y', v: 12, min: -200, max: 200, soft: [-50, 50], help: 'the same, upwards' },
    shiftZ: { label: 'shift z', v: 12, min: -200, max: 200, soft: [-50, 50], help: 'the same, towards you' },
    turn: { v: 20, min: -180, max: 180, help: 'how far every fold turns around the upright axis, in degrees' },
    tilt: { v: 10, min: -180, max: 180, help: 'how far every fold turns forwards, in degrees' },
    roll: { v: 0, min: -180, max: 180, help: 'how far every fold turns in the plane of the canvas, in degrees' },
    scale: { v: 1.3, min: 1, max: 3, help: 'how much larger every fold makes the place, so each copy is smaller than the one before it: 1 keeps them all the same size' },
    ...PLACE,
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => (c.wired('volume') ? `${at(c)}  let d: vec4f = ${c.vol('volume')}(src);
  return vec4f(d.x / f.w);` : `  return vec4f(${FAR});`),
    color: row('color'), look: row('look'), density: row('density'), heat: row('heat'), own: row('own'), frame: row('frame'), layer: row('layer'), id: row('id'),
  },
};
