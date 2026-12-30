// bbops live — Splat In: a Gaussian splat capture (.ply, .splat or .spz) as plain points.
//
// A splat is a point with two rows more (see Point in core/dialect.js): "spin", how it is turned in space, and "axes",
// its three sizes in parts of "size". Everything that works on points works on it; a Render Points with the shape
// "splat" and the blend "sorted" draws it as it was captured.
//
// The capture is read once (core/splats.js, beside the picture), tidied (loose specks away, in the middle, as large as
// one), laid out along a curve through space (so that row 5 of one capture and row 5 of another lie in about the same
// part of each: a Point Blend between two of them goes to nearby places) and put in the grid "splat_<id>": four cells
// per splat, SPLAT_ACROSS splats in a row. Until it is there the points have size 0.
//
// On Desktop and Render the colour also changes with the side it is seen from, as in the capture (its spherical
// harmonics, all three bands, in a grid of its own, "splatsh_<id>": twelve cells per splat, in half precision). The
// point says where that is (cap) and how
// it has been turned since (frame); the Camera looks it up from the side it sees it from. On Web the colour is the same
// from every side.

import { UNIT } from './box.js';
import { PLACE } from './volume.js';

export const SPLAT_ACROSS = 512;
export const SPLAT_CELLS = 12; // of the colour by the angle, per splat
export const splatGrid = (n) => [SPLAT_ACROSS * 4, Math.ceil(n / SPLAT_ACROSS)];
export const splatBandsGrid = (n) => [SPLAT_ACROSS * SPLAT_CELLS, Math.ceil(n / SPLAT_ACROSS)];
export const splatAngles = (level) => level !== 'low'; // the colour by the angle: not on Web
// How many splats at most, by the target of the project: Web, Desktop, Render.
const BY_TARGET = { low: 65536, high: 262144, ultra: 1048576 };
export const splatCount = (choice, level) => (choice === 'target' ? BY_TARGET[level] || 262144 : +choice || 65536);

export const splatIn = {
  group: 'Points', title: 'Splat In',
  also: ['Gaussian splat', 'Gaussian splatting', '3DGS', 'Splat', 'PLY', 'SPZ', 'Capture', 'Scan', 'Radiance field', 'Polycam', 'Luma', 'Scaniverse'],
  help: 'A Gaussian splat capture from outside (a .ply, .splat or .spz file you choose, or an address), as points: every splat a point with its place, colour and size, and also how it is stretched and turned in space. ' +
    'Draw them with a Render Points with the shape "splat" and the blend "sorted", through a Camera. Every node for points works on them: a Point Blend between two captures is a morph. ' +
    'On Desktop and Render the colour also changes with the side you look from, as it does in the capture (where the file has it). It is tidied when it is read: loose specks far away are left out, and the capture stands in the middle, as large as "size". The rows run along a curve through space, so the rows of two captures that are blended go to nearby places. A chosen file stays in this browser, as a film does.',
  in: [], types: { out: 'points' },
  params: {
    src: { v: '', text: true, file: '.ply,.splat,.spz', asset: true, help: 'the address of a .ply (as Gaussian splatting writes it), a .splat or a .spz, or choose a file' },
    ...PLACE,
    size: { tab: 'Place', v: 60, min: 1, max: 400, soft: [5, 150], help: 'how large the capture is: across most of it, in % of the canvas height' },
    turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'around the upright axis, in degrees' },
    tilt: { tab: 'Place', v: 0, min: -180, max: 180, help: 'forwards or backwards, in degrees' },
    roll: { tab: 'Place', v: 0, min: -180, max: 180, help: 'in the plane of the canvas, in degrees' },
    points: { v: 'target', choice: ['target', '16384', '65536', '262144', '1048576'], help: 'how many splats at most. A capture with more is thinned evenly, one with fewer leaves rows empty. "target" follows the target of the project: Web 65536, Desktop 262144, Render 1048576' },
    keep: { tab: 'Advanced', v: 'tidy', choice: ['tidy', 'everything'], help: '"tidy" leaves out splats you can hardly see and loose specks far from the rest, as a capture has around it; "everything" keeps them all' },
    ready: { v: 0, hidden: true }, // 1 once the capture is in its grid (core/meshes.js)
  },
  count: (get, into, level) => splatCount(String(get('points')), level),
  out: { out: (c) => {
    c.lib('quat');
    const sh = splatAngles(c.level), g = c.splats(splatCount(c.choice('points'), c.level), sh);
    return `  let at: vec2i = vec2i(i32(i % ${SPLAT_ACROSS}u) * 4, i32(i / ${SPLAT_ACROSS}u));
  let a: vec4f = ${g}Raw(at);
  let col: vec4f = ${g}Raw(at + vec2i(1, 0));
  let axes: vec4f = ${g}Raw(at + vec2i(2, 0));
  let spin: vec4f = ${g}Raw(at + vec2i(3, 0));
  let unit: f32 = max(${c.u('size')}, 0.0) * ${UNIT};
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  let turned: vec4f = qTurn(ay, ax, az);
  let mid: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  let there: bool = ${c.u('ready')} > 0.5 && a.w > 0.0;
  var q: Point = mkPoint(mid + qRot(turned, a.xyz) * unit, 0.0, vec3f(0.0), 0.0, select(vec4f(0.0), col, there), select(0.0, a.w * unit, there), 0.0, f32(i), 0.0);
  q.spin = qMul(turned, spin);
  q.axes = axes.xyz;${sh ? `
  q.frame = turned;
  q.cap = select(vec4f(0.0), vec4f(${c.splatSlot() + 1}.0, f32(i), 1.0, 0.0), there);` : ''}
  return q;`;
  } },
  uses: ['a scanned object or room drawn sharp from every side', 'one capture that turns into another (a morph)'],
};
