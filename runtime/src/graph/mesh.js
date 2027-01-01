// bbops live — triangles on a wire of their own ("mesh"), and Render Mesh, which draws them into the light of a Shade.
//
// A mesh is a function of the number of a triangle, fn(i: u32) -> Tri (CONCEPT.md, "Geometry"): its three corners in grid
// cells as a point has them (from the top left of the canvas, z towards the viewer), a normal per corner as the file has it
// and one where the corners that lie on each other are welded, a place on a picture per corner, its colour and its
// material, and the number of its object (from 1; 0 is no triangle). How many there are is counted as points are.
//
// Mesh In gives one (meshInMesh below): the triangles of every mesh of its file once, in a grid the runtime writes
// (core/meshtris.js), and a table of objects that says which triangles each draws, moved where. Triangle i is found by a
// search over that table, so an object that the file shows twice costs its triangles once.
//
// Render Mesh draws them with a depth test, once, into every grid that is asked for (plan/viewport-1-jan-2027.md, J): the
// colour, the way it faces and its depth, and when wired or shown its glow, its wireframe and its material with the number
// of the object. That is a surface like any other (surfacerig.js): a Shade lights it with everything else. Its corners go
// to the backend before the division by w (the pass flag "tri" in webgpu.js and webgl2.js), so a triangle is clipped near
// the eye and what lies on it follows the perspective.

import { cellOf, extOf, lastOf, LENS, nearestOf, sheetOf, surfaceOut } from './shade.js';
import { STEP } from './step.js';
import { meshTraceSize } from './meshtrace.js';
import { UNIT } from './box.js';
import { WIDE_TAIL } from './sop.js';
import { PLACE } from './volume.js';
import { mapOf as shadowMapOf } from './pointshadow.js';
import { TRI_CELLS, TRI_ACROSS, OBJ_CELLS, OBJ_ACROSS, MAT_CELLS, TEX_SLOT, TEX_SIDE, CDF_ACROSS, GLOW_CELLS, GLOW_MOST } from '../core/meshtris.js';

// A picture of a slot of "meshtex" at a uv (repeating), between its four nearest texels.
const MESH_TEX_TEXT = `fn meshTexAt(slot: i32, uv: vec2f) -> vec4f {
  let o: vec2f = vec2f(f32(slot % ${TEX_SIDE}), f32(slot / ${TEX_SIDE})) * ${TEX_SLOT}.0;
  let f: vec2f = fract(uv) * ${TEX_SLOT}.0 - 0.5;
  let f0: vec2f = floor(f);
  let ft: vec2f = f - f0;
  let x0: i32 = (i32(f0.x) + ${TEX_SLOT}) % ${TEX_SLOT};
  let y0: i32 = (i32(f0.y) + ${TEX_SLOT}) % ${TEX_SLOT};
  let x1: i32 = (x0 + 1) % ${TEX_SLOT};
  let y1: i32 = (y0 + 1) % ${TEX_SLOT};
  let ox: i32 = i32(o.x);
  let oy: i32 = i32(o.y);
  return mix(mix(meshtexRaw(vec2i(ox + x0, oy + y0)), meshtexRaw(vec2i(ox + x1, oy + y0)), ft.x), mix(meshtexRaw(vec2i(ox + x0, oy + y1)), meshtexRaw(vec2i(ox + x1, oy + y1)), ft.x), ft.y);
}
`;

// The struct of a triangle and what goes with it (in a kernel only where a mesh is read).
export const TRI_LIBS = {
  tri: `struct Tri { a: vec3f, obj: f32, b: vec3f, copy: f32, c: vec3f, picture: f32, na: vec3f, nb: vec3f, nc: vec3f, sa: vec3f, sb: vec3f, sc: vec3f, ta: vec2f, tb: vec2f, tc: vec2f, col: vec4f, look: vec4f, glow: vec4f };
// A way it faces as two numbers from -1 to 1 (octahedral), and back.
fn octOf(v: vec3f) -> vec2f {
  let a: vec3f = v / max(abs(v.x) + abs(v.y) + abs(v.z), 0.0000001);
  var e: vec2f = a.xy;
  if (a.z < 0.0) { e = (1.0 - abs(a.yx)) * vec2f(select(-1.0, 1.0, a.x >= 0.0), select(-1.0, 1.0, a.y >= 0.0)); }
  return e;
}
fn octDir(e: vec2f) -> vec3f {
  var v: vec3f = vec3f(e.x, e.y, 1.0 - abs(e.x) - abs(e.y));
  if (v.z < 0.0) { v = vec3f((1.0 - abs(e.y)) * select(-1.0, 1.0, e.x >= 0.0), (1.0 - abs(e.x)) * select(-1.0, 1.0, e.y >= 0.0), v.z); }
  let l: f32 = length(v);
  if (l < 0.000001) { return vec3f(0.0, 0.0, 1.0); }
  return v / l;
}
// From the space of a model to that of the canvas: turned as a Shape 3D is (the other way round of turnedTo in volume.js).
fn meshTurn(v: vec3f, ay: f32, ax: f32, az: f32) -> vec3f {
  var q: vec3f = vec3f(v.x * cos(ay) + v.z * sin(ay), v.y, v.z * cos(ay) - v.x * sin(ay));
  q = vec3f(q.x, q.y * cos(ax) - q.z * sin(ax), q.z * cos(ax) + q.y * sin(ax));
  return vec3f(q.x * cos(az) - q.y * sin(az), q.y * cos(az) + q.x * sin(az), q.z);
}
`,
  nopick: 'fn noPick(u: f32) -> u32 { return 0u; }\n',
  noplace: 'fn noPlace(q: vec4f) -> vec4f { return vec4f(0.0); }\n',
  noglow: 'fn noGlow(i: u32) -> vec4f { return vec4f(0.0); }\n',
  meshtex: MESH_TEX_TEXT,
  notri: 'fn noTri(i: u32) -> Tri { return Tri(vec3f(0.0), 0.0, vec3f(0.0), 0.0, vec3f(0.0), -1.0, vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0), vec2f(0.0), vec2f(0.0), vec2f(0.0), vec4f(0.0), vec4f(0.0, 0.0, -1.0, 1.0), vec4f(0.0, 0.0, 0.0, -1.0)); }\n',
};

// How many triangles the grid of a Mesh In holds, by the target of the project: Web, Desktop, Render.
const BY_TARGET = { low: 65536, high: 262144, ultra: 1048576 };
export const triCount = (choice, level) => (choice === 'target' ? BY_TARGET[level] || 262144 : +choice || 65536);

// The triangle of a Mesh In that a number u from 0 to 1 falls on, each as likely as it is large: the first whose added-up
// area (the grid "cdf", core/meshtris.js) is at least u. And how many triangles it draws.
export const meshInPick = (c) => {
  const g = c.meshData(triCount(c.choice('triangles'), c.level)), cdf = c.meshAreas();
  return `  let n: i32 = i32(${g.obj}Raw(vec2i(7, 0)).w + 0.5);
  var lo: i32 = 0;
  var hi: i32 = max(n - 1, 0);
  for (var k: i32 = 0; k < 21; k++) {
    if (lo >= hi) { break; }
    let m: i32 = (lo + hi) / 2;
    if (${cdf}Raw(vec2i(m % ${CDF_ACROSS}, m / ${CDF_ACROSS})).x < u) { lo = m + 1; } else { hi = m; }
  }
  return u32(lo);`;
};
// Where the objects with the numbers q.x to q.y stand (counted from 1): the middle of the middles of their boxes (as the
// file gives them, core/meshtris.js), put where the Mesh In puts the model. w is 1 when there is one of them, else 0.
export const meshInPlace = (c) => {
  const g = c.meshData(triCount(c.choice('triangles'), c.level));
  c.lib('tri');
  const O = (k) => `${g.obj}Raw(vec2i((o % ${OBJ_ACROSS}) * ${OBJ_CELLS} + ${k}, o / ${OBJ_ACROSS}))`;
  return `  let many: i32 = i32(${g.obj}Raw(vec2i(7, 0)).z + 0.5);
  let first: i32 = max(i32(q.x + 0.5), 1);
  let last: i32 = min(i32(q.y + 0.5), many);
  var sum: vec3f = vec3f(0.0);
  var n: f32 = 0.0;
  for (var k: i32 = 0; k < 256; k++) {
    let o: i32 = first - 1 + k;
    if (o >= last) { break; }
    sum = sum + vec3f(${O(4)}.w, ${O(5)}.w, ${O(6)}.w);
    n = n + 1.0;
  }
  if (n < 0.5) { return vec4f(0.0); }
  let unit: f32 = max(${c.u('size')}, 0.0) * ${UNIT};
  let mid: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  return vec4f(mid + meshTurn(sum / n * unit, radians(${c.u('turn')}), radians(${c.u('tilt')}), radians(${c.u('roll')})), 1.0);`;
};
// The parts of a Mesh In that glow (core/meshtris.js, "glow"), put where the Mesh In puts the model: part i / 2, an even i
// its middle (xyz) and how large it is (w), in cells; an odd one its light (rgb, linear) and 1 when it is there.
export const meshInGlow = (c) => {
  const g = c.meshGlows(triCount(c.choice('triangles'), c.level));
  c.lib('tri');
  return `  if (i >= ${GLOW_CELLS * GLOW_MOST}u) { return vec4f(0.0); }
  let e: vec4f = ${g}Raw(vec2i(i32(i), 0));
  if (i % 2u == 1u) { return e; }
  let unit: f32 = max(${c.u('size')}, 0.0) * ${UNIT};
  let mid: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  return vec4f(mid + meshTurn(e.xyz * unit, radians(${c.u('turn')}), radians(${c.u('tilt')}), radians(${c.u('roll')})), e.w * unit);`;
};
export const meshInMany = (c) => `  return ${c.meshData(triCount(c.choice('triangles'), c.level)).obj}Raw(vec2i(7, 0)).w;`;

// The triangles of a Mesh In (its output "mesh").
export const meshInMesh = (c) => {
  const g = c.meshData(triCount(c.choice('triangles'), c.level));
  c.lib('notri');
  const O = (k) => `${g.obj}Raw(vec2i((o % ${OBJ_ACROSS}) * ${OBJ_CELLS} + ${k}, o / ${OBJ_ACROSS}))`;
  return `  let head: vec4f = ${g.obj}Raw(vec2i(7, 0));
  let many: i32 = i32(head.z + 0.5);
  if (many < 1 || f32(i) >= head.w) { return noTri(i); }
  // The object this triangle is of: the last one that starts at or before it.
  var lo: i32 = 0;
  var hi: i32 = many - 1;
  for (var k: i32 = 0; k < 13; k++) {
    if (lo >= hi) { break; }
    let m: i32 = (lo + hi + 1) / 2;
    if (${g.obj}Raw(vec2i((m % ${OBJ_ACROSS}) * ${OBJ_CELLS} + 3, m / ${OBJ_ACROSS})).z <= f32(i)) { lo = m; } else { hi = m - 1; }
  }
  let o: i32 = lo;
  let r0: vec4f = ${O(0)};
  let r1: vec4f = ${O(1)};
  let r2: vec4f = ${O(2)};
  let info: vec4f = ${O(3)};
  let n0: vec3f = ${O(4)}.xyz;
  let n1: vec3f = ${O(5)}.xyz;
  let n2: vec3f = ${O(6)}.xyz;
  let who: vec4f = ${O(7)};
  let j: i32 = i32(info.x + f32(i) - info.z + 0.5);
  let at: vec2i = vec2i((j % ${TRI_ACROSS}) * ${TRI_CELLS}, j / ${TRI_ACROSS});
  let t0: vec4f = ${g.tri}Raw(at);
  let t1: vec4f = ${g.tri}Raw(at + vec2i(1, 0));
  let t2: vec4f = ${g.tri}Raw(at + vec2i(2, 0));
  let t3: vec4f = ${g.tri}Raw(at + vec2i(3, 0));
  let t4: vec4f = ${g.tri}Raw(at + vec2i(4, 0));
  let t5: vec4f = ${g.tri}Raw(at + vec2i(5, 0));
  let t6: vec4f = ${g.tri}Raw(at + vec2i(6, 0));
  let t7: vec4f = ${g.tri}Raw(at + vec2i(7, 0));
  let m0: vec4f = ${g.mat}Raw(vec2i(i32(t0.w + 0.5) * ${MAT_CELLS}, 0));
  let m1: vec4f = ${g.mat}Raw(vec2i(i32(t0.w + 0.5) * ${MAT_CELLS} + 1, 0));
  let m2: vec4f = ${g.mat}Raw(vec2i(i32(t0.w + 0.5) * ${MAT_CELLS} + 2, 0));
  let m3: vec4f = ${g.mat}Raw(vec2i(i32(t0.w + 0.5) * ${MAT_CELLS} + 3, 0));
  // Into the box of the model (its longest side 1), then as large as "size", turned and put in its place.
  let unit: f32 = max(${c.u('size')}, 0.0) * ${UNIT};
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  let mid: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  let pa: vec3f = mid + meshTurn(vec3f(dot(r0.xyz, t0.xyz) + r0.w, dot(r1.xyz, t0.xyz) + r1.w, dot(r2.xyz, t0.xyz) + r2.w) * unit, ay, ax, az);
  let pb: vec3f = mid + meshTurn(vec3f(dot(r0.xyz, t1.xyz) + r0.w, dot(r1.xyz, t1.xyz) + r1.w, dot(r2.xyz, t1.xyz) + r2.w) * unit, ay, ax, az);
  let pc: vec3f = mid + meshTurn(vec3f(dot(r0.xyz, t2.xyz) + r0.w, dot(r1.xyz, t2.xyz) + r1.w, dot(r2.xyz, t2.xyz) + r2.w) * unit, ay, ax, az);
  let fa: vec3f = octDir(t3.xy);
  let fb: vec3f = octDir(t3.zw);
  let fc: vec3f = octDir(t4.xy);
  let wa: vec3f = octDir(t4.zw);
  let wb: vec3f = octDir(t5.xy);
  let wc: vec3f = octDir(t5.zw);
  let rgb: f32 = t7.z;
  let red: f32 = floor(rgb / 65536.0);
  let green: f32 = floor(rgb / 256.0) - red * 256.0;
  let tint: vec3f = vec3f(red, green, rgb - floor(rgb / 256.0) * 256.0) / 255.0;
  return Tri(pa, who.x, pb, 0.0, pc, m1.z,
    normalize(meshTurn(vec3f(dot(n0, fa), dot(n1, fa), dot(n2, fa)), ay, ax, az) + vec3f(0.0, 0.0, 0.0000001)),
    normalize(meshTurn(vec3f(dot(n0, fb), dot(n1, fb), dot(n2, fb)), ay, ax, az) + vec3f(0.0, 0.0, 0.0000001)),
    normalize(meshTurn(vec3f(dot(n0, fc), dot(n1, fc), dot(n2, fc)), ay, ax, az) + vec3f(0.0, 0.0, 0.0000001)),
    normalize(meshTurn(vec3f(dot(n0, wa), dot(n1, wa), dot(n2, wa)), ay, ax, az) + vec3f(0.0, 0.0, 0.0000001)),
    normalize(meshTurn(vec3f(dot(n0, wb), dot(n1, wb), dot(n2, wb)), ay, ax, az) + vec3f(0.0, 0.0, 0.0000001)),
    normalize(meshTurn(vec3f(dot(n0, wc), dot(n1, wc), dot(n2, wc)), ay, ax, az) + vec3f(0.0, 0.0, 0.0000001)),
    t6.xy, t6.zw, t7.xy, vec4f(m0.rgb * tint, m0.a), vec4f(m1.x, m1.y, m1.w, m3.x), m2${c.sop ? WIDE_TAIL : ''});`;
};

// ------------------------------------------------------------------ Render Mesh
const MID = 'U.grid * 0.5';
// The camera's numbers (camerarig.js wires them in, as into a Volume Surface): straight from the front without one.
const ROWS = (c) => ['row0', 'row1', 'row2'].map((k, j) => `  let ${k}: vec4f = ${c.wired(k) ? c.in(k, MID) : `vec4f(${[0, 1, 2, 3].map((x) => (x === j ? '1.0' : '0.0')).join(', ')})`};\n`).join('');
// The light of the plain picture "out": one soft lamp from the upper left, as the eye sees it (no Shade needed to look at it).
const LAMP = 'vec3f(-0.42, -0.58, 0.70)';

// One corner k of triangle i, as the camera sees it, with what every grid of the pass needs of it (parts: PARTS below).
// Every corner works out the whole triangle (it has to know which way it faces); the GPU throws the rest away.
const corner = (c, parts) => {
  const at = placesOf(parts);
  const tri = c.tris('mesh'), facets = c.choice('facets');
  const pick = (a, b, cc) => `select(${a}, select(${b}, ${cc}, k == 2), k >= 1)`;
  return `  var s: Splat;
  s.pos = vec4f(0.0, 0.0, -1.0, 1.0);
  s.col = vec4f(0.0);
  s.fw = 0.0;
  s.more = vec4f(0.0);
${Array.from({ length: at.n }, (_, k) => `  vary${k + 1} = vec4f(0.0);\n`).join('')}  let t: Tri = ${tri}(i);
  if (t.obj < 0.5) { return s; }
  let k: i32 = i32(corner.x + 0.5);
  let lens: vec4f = ${LENS(c)};
${ROWS(c)}  let mid: vec3f = vec3f(${MID}, 0.0);
  // x and y across, z towards the eye: the camera's space (CONCEPT.md, the one camera contract)
  let ca: vec3f = vec3f(dot(t.a - mid, row0.xyz) + row0.w, dot(t.a - mid, row1.xyz) + row1.w, dot(t.a - mid, row2.xyz) + row2.w);
  let cb: vec3f = vec3f(dot(t.b - mid, row0.xyz) + row0.w, dot(t.b - mid, row1.xyz) + row1.w, dot(t.b - mid, row2.xyz) + row2.w);
  let cc: vec3f = vec3f(dot(t.c - mid, row0.xyz) + row0.w, dot(t.c - mid, row1.xyz) + row1.w, dot(t.c - mid, row2.xyz) + row2.w);
  // Which way it faces: y downwards turns the order of the corners round (a file has them anticlockwise from the front).
  let face: vec3f = cross(cc - ca, cb - ca);
  if (length(face) < 0.0000000001) { return s; }
  let fn0: vec3f = normalize(face);
  let mc: vec3f = (ca + cb + cc) / 3.0;
  let eye: vec3f = vec3f(mc.xy * -lens.z, max(lens.x - mc.z, 0.01 * lens.x) * lens.z + (1.0 - lens.z));
  let away: bool = dot(fn0, eye) < 0.0;${c.choice('cull') === 'back' ? `
  if (away) { return s; }` : ''}
  let turn: f32 = select(1.0, -1.0, away); // the back of a face that is drawn faces the eye as well
  let cs: vec3f = ${pick('ca', 'cb', 'cc')};
${facets === 'flat' ? `  var nw: vec3f = fn0;
` : `  let nwc: vec3f = ${facets === 'smooth' ? pick('t.sa', 't.sb', 't.sc') : pick('t.na', 't.nb', 't.nc')};
  var nw: vec3f = normalize(vec3f(dot(nwc, row0.xyz), dot(nwc, row1.xyz), dot(nwc, row2.xyz)) + vec3f(0.0, 0.0, 0.0000001));
`}  nw = nw * turn;
  // Before the division by w: near is 2% of the lens, far a thousand lenses away (the depth buffer only orders them).
  let far: f32 = lens.x - cs.z;
  let near: f32 = 0.02 * lens.x;
  let deep: f32 = 1000.0 * lens.x;
  let w: f32 = (1.0 - lens.z) + lens.z * far / lens.x;
  let ext: vec2f = ${extOf(c)};
  let sx: f32 = (U.grid.x * 0.5 * w + cs.x * lens.y) / ext.x;
  let sy: f32 = (U.grid.y * 0.5 * w + cs.y * lens.y) / ext.y;
  var z: f32 = (far - near) / (deep - near) * w;
  // (z has to be a straight function of the corner, also behind the eye: the card cuts a triangle that crosses the near
  // plane where z = 0, and a z bent by a max() there cut it in the wrong place or threw it away)
  if (lens.z > 0.5) { z = deep / (deep - near) * (far - near) / lens.x; }
  s.pos = vec4f(sx * 2.0 - w, w - sy * 2.0, z, w);
  // the colour (the first grid)
  let uv: vec2f = ${pick('t.ta', 't.tb', 't.tc')};
  s.col = t.col${c.sop ? ` * ${pick('t.ka', 't.kb', 't.kc')}` : ''};${c.sop ? ' // (a graph of the SOP layer: the colour of every corner)' : ''}
${colourBy(c)}${c.tint ? `  if ((t.group & ${c.tint}u) != 0u) { s.col = vec4f(mix(s.col.rgb, vec3f(1.0, 0.11, 0.03), 0.75), s.col.a); } // (the group of the node chosen in the studio, tinted orange)
` : ''}  s.more = vec4f(uv, t.picture, 1.0);
${at.v ? `  // where it is and where it was one step ago ("v")
  let traced: vec2i = vec2i(${((w, h) => `i32((i * 3u + u32(k)) % ${w}u), i32((i * 3u + u32(k)) / ${w}u) + ${h}`)(...meshTraceSize(Math.max(c.roomIn('mesh'), 1)))});
  vary${at.v} = ${c.in('trace', 'vec2f(traced) + 0.5')};
  vary${at.v + 1} = vec4f(cs.xy * lens.y, w, 1.0);
` : ''}  // the way it faces and its depth ("s")
  vary${at.s} = vec4f(nw, far);
  vary${at.s + 1} = vec4f(-1.0, 0.0, 0.0, 0.0);
  if (t.look.z > -0.5) {
    // the way u runs over the triangle (its tangent) and whether v runs up or down beside it (its hand), as the eye sees them
    let e1: vec3f = cb - ca;
    let e2: vec3f = cc - ca;
    let d1: vec2f = t.tb - t.ta;
    let d2: vec2f = t.tc - t.ta;
    let r: f32 = d1.x * d2.y - d1.y * d2.x;
    if (abs(r) > 0.0000000001) {
      let tg: vec3f = normalize((e1 * d2.y - e2 * d1.y) / r + vec3f(0.0000001, 0.0, 0.0));
      let up: vec3f = (e1 * d2.x - e2 * d1.x) / r; // (where v grows: down the picture, so its up is the other way)
      let hand: f32 = select(0.0, 32.0, dot(cross(fn0 * turn, tg), up) < 0.0);
      let e: vec2f = octOf(tg);
      let q: vec2f = floor((e * 0.5 + 0.5) * 255.0 + 0.5);
      vary${at.s + 1} = vec4f(t.look.z + hand + 64.0 * floor(clamp(t.look.w, 0.0, 4.0) * 100.0 + 0.5), q.x * 256.0 + q.y, 0.0, 0.0);
    }
  }
${at.g ? `  vary${at.g} = t.glow; // the light it gives of itself ("g"), in w the picture it has
` : ''}${at.w ? `  // (the wireframe "w", plan/viewport-1-jan-2027.md: every corner says how far it lies from the edge across from it on the
  // screen, in cells, so at every pixel it is how far it is from each of the three edges; w: which of them are drawn)
  let wpa: f32 = max((1.0 - lens.z) + lens.z * (lens.x - ca.z) / lens.x, 0.0001);
  let pa: vec2f = (U.grid * 0.5 * wpa + ca.xy * lens.y) / wpa;
  let wpb: f32 = max((1.0 - lens.z) + lens.z * (lens.x - cb.z) / lens.x, 0.0001);
  let pb: vec2f = (U.grid * 0.5 * wpb + cb.xy * lens.y) / wpb;
  let wpc: f32 = max((1.0 - lens.z) + lens.z * (lens.x - cc.z) / lens.x, 0.0001);
  let pc: vec2f = (U.grid * 0.5 * wpc + cc.xy * lens.y) / wpc;
  let twice: f32 = abs((pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x));
  let h: vec3f = vec3f(twice / max(length(pc - pb), 0.0001), twice / max(length(pa - pc), 0.0001), twice / max(length(pb - pa), 0.0001));
  vary${at.w} = vec4f(${pick('vec3f(h.x, 0.0, 0.0)', 'vec3f(0.0, h.y, 0.0)', 'vec3f(0.0, 0.0, h.z)')}, ${c.sop && c.choice('wire') === 'faces' ? 'f32(u32(t.edge + 0.5) & 7u)' : '7.0'});
` : ''}${at.m ? `  vary${at.m} = vec4f(t.look.xy, t.obj, 1.0 + t.copy); // its material ("m"; w: 1, and the number of the copy: Copy to Points)
` : ''}  return s;`;
};

// "colours" on groups or objects: every group of faces (the 32 bits of a Mesh Group, as one number), or every object of
// the file, a colour of its own, to see what is what (plan/viewport-1-jan-2027.md). Faces in no group stay light grey.
const colourBy = (c) => {
  const by = c.choice('colours');
  if (by === 'groups' && !c.sop) return '  s.col = vec4f(0.7, 0.7, 0.7, 1.0);\n';
  if (by !== 'groups' && by !== 'objects') return '';
  const h = by === 'groups' ? 't.group' : 'u32(t.obj + 0.5)';
  return `  { let h: u32 = ${h}; s.col = select(vec4f(0.18 + 0.72 * vec3f(rnd(h, 11u, 3u), rnd(h, 12u, 5u), rnd(h, 13u, 7u)), 1.0), vec4f(0.7, 0.7, 0.7, 1.0), h == 0u); }
`;
};
// The lines of the wireframe where the triangle is: 1 on a drawn edge, fading out over a cell beside it.
const wiring = (c, v) => `  let f: u32 = u32(${v}.w + 0.5);
  var d: f32 = 100000.0;
  if ((f & 2u) != 0u) { d = min(d, ${v}.x); }
  if ((f & 4u) != 0u) { d = min(d, ${v}.y); }
  if ((f & 1u) != 0u) { d = min(d, ${v}.z); }
  let hw: f32 = max(${c.u('wireWidth')}, 0.05) * 0.5;
  return vec4f(1.0 - smoothstep(hw - 0.5, hw + 0.5, d), 0.0, 0.0, 1.0);`;
// The lines laid over a colour (the plain picture, and the colour a Shade lights).
const wiredOver = (c, col) => (c.choice('wire') === 'off' ? col : (c.read(c.grid + '_w'), `${c.fn('wired', 'vec4f', () => `  let col: vec4f = ${col};
  let l: f32 = clamp(${c.grid}_wAt(p).x, 0.0, 1.0) * col.a;
  return vec4f(mix(col.rgb, ${c.u('wireColour')} * col.a, l), col.a);`)}(p)`));
// The colour where the triangle is: its own times its picture (in linear light, as the graph has colours: sRGB).
const coloured = (c) => {
  c.read('meshtex'); c.lib('meshtex');
  return `  var base: vec3f = col.rgb;
  if (more.z > -0.5) { base = base * meshTexAt(i32(more.z + 0.5), more.xy).rgb; }
  let lit: vec3f = max(base, vec3f(0.0));
  let srgb: vec3f = mix(lit * 12.92, 1.055 * pow(lit, vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), lit));
  return vec4f(srgb * ${c.u('gain')}, 1.0);`;
};

// The way it faces where the triangle is: of its corners, bent by its normal map where it has one. A normal map says how
// far right (its red) and up in the picture (its green) a place faces, against the way the triangle runs in its uv.
// (v: the way it faces and how far it is; w: what its picture is and how it runs, as corner packed them)
const facing = (c, v, w) => {
  c.read('meshtex'); c.lib('meshtex'); c.lib('tri');
  return `  var n: vec3f = normalize(${v}.xyz + vec3f(0.0, 0.0, 0.0000001));
  if (${w}.x > -0.5) {
    let code: f32 = floor(${w}.x + 0.5);
    let slot: i32 = i32(code - floor(code / 32.0) * 32.0);
    let hand: f32 = select(1.0, -1.0, code - floor(code / 64.0) * 64.0 >= 32.0);
    let bumps: f32 = floor(code / 64.0) / 100.0;
    let pk: f32 = floor(${w}.y + 0.5);
    let tx: f32 = floor(pk / 256.0);
    var tg: vec3f = octDir(vec2f(tx, pk - tx * 256.0) / 255.0 * 2.0 - 1.0);
    tg = normalize(tg - n * dot(n, tg) + vec3f(0.0000001, 0.0, 0.0));
    let bt: vec3f = cross(n, tg) * hand;
    let m: vec3f = meshTexAt(slot, more.xy).xyz * 2.0 - 1.0;
    n = normalize(tg * (m.x * bumps) + bt * (m.y * bumps) + n * max(m.z, 0.0001));
  }
  if (n.z < 0.0) { n = vec3f(n.xy / max(length(n.xy), 0.00001), 0.0); }
  return vec4f(n.xy, ${v}.w * U.cell, 1.0);`;
};

// The light it gives of itself where the triangle is, in linear light: of its material, times its picture.
const glowing = (c, v) => {
  c.read('meshtex'); c.lib('meshtex');
  return `  var g: vec3f = ${v}.rgb;
  if (${v}.w > -0.5) { g = g * meshTexAt(i32(${v}.w + 0.5), more.xy).rgb; }
  return vec4f(g, 1.0);`;
};

// How the triangle moves over the screen where it is, in pixels a second (as the "motion" of Render Points): from where
// it is now and where it was one step ago, both as the camera saw them before the division (so they run straight over a
// triangle that lies in depth). Nothing where a corner was not there, or was behind the eye.
const moving = (was, now) => `  var go: vec2f = vec2f(0.0);
  if (${was}.w > 0.999 && ${was}.z > 0.0001 && ${now}.z > 0.0001) { go = (${now}.xy / ${now}.z - ${was}.xy / ${was}.z) * U.cell / ${STEP}; }
  return vec4f(go, 0.0, 1.0);`;

// The grids of a Render Mesh beside its colour, in the order they are drawn into: how many fours each needs of a corner
// (the globals vary1, vary2, …) and how precise it is. "s" is always there (depth, normal and "out" read it), the others when asked.
// ("v": how it moves over the screen, only while "motion" is read: meshtrace.js keeps where every corner was)
const PARTS = { s: { prec: 'f32', fours: 2 }, g: { fours: 1 }, w: { fours: 1 }, m: { prec: 'f32', fours: 1 }, v: { prec: 'f32', fours: 2 } };
const asksMotion = (c) => c.asked('motion') && c.wired('trace');
const partsOf = (c) => ['s', ...(asksGlow(c) ? ['g'] : []), ...(c.choice('wire') !== 'off' ? ['w'] : []), ...(asksLook(c) ? ['m'] : []), ...(asksMotion(c) ? ['v'] : [])];
// Which of the fours each part has (from 1), and how many there are.
const placesOf = (parts) => { const at = { n: 0 }; for (const k of parts) { at[k] = at.n + 1; at.n += PARTS[k].fours; } return at; };
// Which fours each grid is made of, the colour first (it has none of them: it is made of col and more).
const needsOf = (parts) => { const at = placesOf(parts); return [[], ...parts.map((k) => Array.from({ length: PARTS[k].fours }, (_, j) => at[k] + j))]; };
// What is drawn where a triangle is: the colour (what the function gives), and more1, more2, … for the other grids.
const drawn = (c, parts) => {
  const at = placesOf(parts), text = { s: () => facing(c, `v${at.s}`, `v${at.s + 1}`), g: () => glowing(c, `v${at.g}`), w: () => wiring(c, `v${at.w}`), m: () => `  return vec4f(v${at.m}.xyz, floor(v${at.m}.w + 0.5));`, v: () => moving(`v${at.v}`, `v${at.v + 1}`) };
  return parts.map((k, j) => `  {\n${text[k]().replace(/\n  return ([^;]+);$/, (all, v) => `\n  more${j + 1} = ${v};`).replace(/^  return ([^;]+);$/, (all, v) => `  more${j + 1} = ${v};`)}\n  }\n`).join('') + coloured(c);
};
const asksLook = (c) => c.asked('look') || c.asked('metal') || c.asked('id');
const asksGlow = (c) => c.choice('emission') !== 'off' && (c.asked('glow') || c.asked('out'));
export const renderMesh = {
  group: 'Points', title: 'Render Mesh', added: '2026-12-27',
  also: ['Mesh', 'Triangles', 'Polygons', 'Rasterize mesh', 'Draw model', 'Low poly', 'glTF', 'GLB', 'Model', 'Geometry', 'Render 3D', 'Object'],
  help: 'Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file. ' +
    'Wire its "surface" into a Shade: then it stands in the same light as everything else (lamps, shadows, Fog, glass), and the nearest thing wins at every pixel. "out" is the plain picture with one soft lamp, to look at it without a Shade. ' +
    'For shadows and mirrors of the model in a Shade, wire the volume of the same Mesh In into the "world" of that Shade.',
  uses: ['a low-poly world you can walk through', 'a product model in the light of a scene'],
  topics: ['3D'], after: ['shade'],
  icon: '<path d="M12 3 4 8v8l8 5 8-5V8z"/><path d="M4 8l8 5 8-5M12 13v8"/>',
  in: [{ name: 'mesh', type: 'mesh', help: 'the triangles to draw: the "mesh" of a Mesh In' },
    { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front, or through the camera of the project' }],
  types: { out: 'color', surface: 'surface', depth: { type: 'mono', label: 'depth' }, normal: { type: 'color', label: 'normal' }, id: { type: 'mono', label: 'id' }, albedo: { type: 'color', label: 'albedo' }, motion: { type: 'vector', label: 'flow' } },
  onAsk: ['id', 'motion'],
  // What it reads of a triangle beside its corners, its colour, rough and metal and, when it has them, its pictures:
  // for a bake that is only drawn (smartbake.js, cookgeo.js slimOf). As corner() above reads them.
  takes: (get, graph) => ({ flat: '', smooth: 's' }[get('facets')] ?? 'n') + (get('wire') === 'faces' ? 'e' : '') + (get('colours') === 'groups' || graph?.tint != null ? 'g' : ''),
  fresh: { bake: 'auto' }, // (a graph from before keeps its kernels; a Render Mesh added now bakes what stands still)
  params: {
    facets: { v: 'as made', choice: ['as made', 'flat', 'smooth'], help: 'how the light falls on the faces. "as made": as the file says (a low-poly model is mostly made with flat faces). "flat": every triangle one face, sharp edges. "smooth": corners that lie on each other share one way they face, so it is round' },
    cull: { v: 'none', choice: ['none', 'back'], help: '"back" leaves out the faces that turn away from the camera: a little faster, for a closed model. "none" draws both sides, for a model with open sides (a plane, a leaf)' },
    grid: { v: 'picture', choice: ['picture', 'fine', 'full', 'half'], help: 'how fine it is drawn: "picture" goes with the pixels of the picture, two cells along each side of one, so edges are smooth; "fine" is twice as fine as the grid of the canvas' },
    gain: { v: 1, min: 0, max: 10, help: 'brightness of its colours' },
    bake: { tab: 'Advanced', v: 'off', choice: ['auto', 'off'], help: '"auto": the part of the mesh chain before it that stands still is worked out once and kept, with only the triangles that are really there (a Poly Extrude on a group leaves most of its room empty), instead of again in every corner at every picture. ' +
      'Where a node of the chain moves, the part before that node is kept; and where the part that moves only moves its triangles without making or losing any (the distance of a Poly Extrude on a sound, a Mesh Deform), that part is worked out live for the triangles that are there alone. While you change a number of the still part the mesh is live, so the picture answers at once, and it is baked again a moment after. "off": the whole chain is worked out at every picture, as before. ' +
      'Not baked: a mesh with the pictures of a Mesh In, the copies of a Copy to Points, or parts that glow' },
    colours: { late: true, fixed: true, v: 'file', choice: ['file', 'groups', 'objects'], help: 'the colours it is drawn in. "file": as the file and the nodes before it say. "groups": every group of faces (of a Mesh Group, a Poly Extrude, a Bevel Extrude) a colour of its own, faces in no group light grey, to see what is what. "objects": every object of the file a colour of its own' },
    wire: { late: true, fixed: true, v: 'off', choice: ['off', 'faces', 'triangles'], help: 'lines on the edges, as a wireframe. "faces": the edges of the faces as they were made (a quad is one face, not two triangles), in a graph of the SOP layer; elsewhere every triangle. "triangles": every triangle. Only the nearest faces show their lines, so what is behind stays hidden' },
    wireWidth: { label: 'wire width', late: true, when: { wire: ['faces', 'triangles'] }, v: 1.5, min: 0.25, max: 12, soft: [0.5, 4], px: true, help: 'how wide the lines of the wireframe are, in pixels' },
    wireColour: { label: 'wire colour', late: true, when: { wire: ['faces', 'triangles'] }, v: [0.06, 0.06, 0.07], help: 'the colour of the lines of the wireframe' },
    emission: { v: 'file', choice: ['file', 'off'], help: '"file": what the file says gives light of itself (an emissive material, a lamp, a screen) shines in its colour, also where no lamp reaches; "off": nothing shines of itself' },
  },
  hold: {
    prec: 'f16',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    // One pass that draws the triangles into every grid that is asked for (the backend draws it in two where the card
    // does not take that many at once: core/webgpu.js and core/webgl2.js, "also").
    steps: (c) => { const parts = partsOf(c); return [{ to: '', ...sheetOf(c), also: parts.map((k) => ({ to: k, ...(PARTS[k].prec ? { prec: PARTS[k].prec } : null) })), count: 'mesh', blend: () => 'nearest', more: 4, vary: placesOf(parts).n, needs: needsOf(parts), tri: true, splat: (k) => corner(k, parts), frag: (k) => drawn(k, parts) }]; },
  },
  out: {
    // With one soft lamp: what the colour is, times how much it faces that lamp.
    out: (c) => { c.read(c.grid + '_s'); if (asksGlow(c)) { c.read(c.grid + '_g'); c.lib('linear'); } return `  let col: vec4f = ${wiredOver(c, `${c.grid}At(p)`)};
  let s: vec4f = ${c.grid}_sAt(p);
  let m: vec2f = s.xy / max(s.w, 0.0001);
  let n: vec3f = vec3f(m, sqrt(max(1.0 - dot(m, m), 0.0)));
  let lit: f32 = select(1.0, 0.35 + 0.65 * max(dot(n, normalize(${LAMP})), 0.0), s.w > 0.001);${asksGlow(c) ? `
  let g: vec3f = max(${c.grid}_gAt(p).rgb, vec3f(0.0));
  return vec4f(col.rgb * lit + toScreen(g), col.a);` : `
  return vec4f(col.rgb * lit, col.a);`}`; },
    surface: surfaceOut.surface, depth: surfaceOut.depth, normal: surfaceOut.normal,
    albedo: (c) => `  return ${c.grid}At(p);`, // (its colour before any light: the Layer above the picture)
    // how it moves over the screen, in pixels a second: of the nearest of the four cells around a place that holds a triangle
    motion: (c) => { if (!asksMotion(c)) return '  return vec4f(0.0);'; c.read(c.grid + '_v'); return `  let last: vec2i = ${lastOf(c)};
  let q: vec2f = p / ${cellOf(c)} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  var best: f32 = -1.0;
  var got: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let s: vec4f = ${c.grid}_vRaw(clamp(o + a, vec2i(0), last));
    let w: f32 = mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y));
    if (s.w > 0.5 && w > best) { best = w; got = s; }
  }
  return vec4f(got.xy, 0.0, got.w);`; },
    // the number of the object, and in y the number of the copy (from 1; 0 when it is not one of Copy to Points)
    id: (c) => nearestOf(c, 'vec4f(got.z, max(got.w - 1.0, 0.0), 0.0, 0.0)'),
  },
  // What surfacerig.js wires into a Shade: the colour without light, and the material of every pixel.
  parts: {
    plain: (c) => `  return ${wiredOver(c, `${c.grid}At(p)`)};`,
    look: (c) => { c.read(c.grid + '_m'); return `  let m: vec4f = ${c.grid}_mAt(p);
  let w: f32 = min(m.w, 1.0);
  let r: f32 = clamp(m.x / max(w, 0.0001), 0.05, 1.0);
  return vec4f(mix(1.2, 0.3, r) * w, r * w, 0.5 * w, 0.0);`; },
    metal: (c) => { c.read(c.grid + '_m'); return `  let m: vec4f = ${c.grid}_mAt(p);
  return vec4f(m.y);`; },
    // the light it gives of itself, in linear light (a Shade adds it to what it lights)
    glow: (c) => (asksGlow(c) ? (c.read(c.grid + '_g'), `  return ${c.grid}_gAt(p);`) : '  return vec4f(0.0);'),
  },
};

// The triangles as the first Light of a Shade sees them, for its "point shadows" (pointShadows.js puts this node in, as it
// does a Point Shadow for points and a Sheet Shadow for a sheet, and the Shade reads all of them in the same way): how far
// the nearest triangle is from the lamp in every cell of the map. A sun looks along straight lines, so a triangle is
// exact in its map; around a lamp only its corners are, which a low-poly world hardly shows.
export const meshShadow = {
  hidden: true, group: 'Utility', title: 'Mesh Shadow', help: 'A mesh as the lamp sees it.',
  takes: () => '', // (of a triangle it reads its corners and no more: smartbake.js)
  in: [{ name: 'mesh', type: 'mesh' }, { name: 'room' }, { name: 'la' }, { name: 'lb' }, { name: 'lc' }], types: { out: 'value' }, params: {},
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c0) => [{ to: '', size: [shadowMapOf(c0), shadowMapOf(c0)], count: 'mesh', blend: () => 'nearest', more: 4, tri: true,
      splat: (c) => {
        c.lib('lights'); c.lib('seenbylamp');
        const side = shadowMapOf(c);
        return `  var s: Splat;
  s.pos = vec4f(0.0, 0.0, -1.0, 1.0);
  s.col = vec4f(0.0);
  s.fw = 0.0;
  s.more = vec4f(0.0);
  let t: Tri = ${c.tris('mesh')}(i);
  if (t.obj < 0.5) { return s; }
  let k: i32 = i32(corner.x + 0.5);
  let la: vec4f = ${c.in('la', MID)};
  let lb: vec4f = ${c.in('lb', MID)};
  let lc: vec4f = ${c.in('lc', MID)};
  let q: vec3f = select(t.a, select(t.b, t.c, k == 2), k >= 1);
  let m: vec4f = seenByLamp(la, lb, lc, ${c.in('room', MID)}.x, q - vec3f(${MID}, 0.0));
  // Further from the lamp the more it is seen from its side, or a slope would lie in its own shadow.
  let face: vec3f = cross(t.c - t.a, t.b - t.a);
  if (length(face) < 0.0000000001) { return s; }
  let l: vec3f = lampAt(la, lb, lc, q).xyz;
  let lean: f32 = clamp(abs(dot(normalize(face), l)), 0.12, 1.0);
  let slope: f32 = sqrt(1.0 - lean * lean) / lean;
  let far: f32 = m.z + slope * min(4.0 / (m.w * ${side}.0) + 0.3, 1.5);
  // (a row of the map runs down, as y of clip space runs up. The depth goes along with "far" in a straight line: the card
  // lays it straight across a triangle, and a curve of it, such as far / (far + grid.y), bends it there, so that the middle
  // of a large floor came out nearer than a block that stands on it, and covered it in the map. far * m.w lies within
  // 0 and 8 for all that is within four times the room of the map)
  s.pos = vec4f(m.x, -m.y, far * m.w * 0.0625, 1.0);
  s.col = vec4f(far, 0.0, 0.0, 1.0);
  return s;`;
      },
      frag: () => '  return vec4f(col.x, 0.0, 0.0, 1.0);',
    }],
  },
  out: { out: (c) => `  return ${c.grid}Raw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${shadowMapOf(c) - 1})));` },
};

// The parameters Mesh In gets for its triangles.
export const MESH_PARAMS = {
  triangles: { tab: 'Advanced', late: true, v: 'target', choice: ['target', '16384', '65536', '262144', '1048576'], help: 'for "mesh": how many triangles of the model are kept at most. "target" follows the target of the project: Web 65536, Desktop 262144, Render 1048576. A model with more says so' },
  // How many triangles the mesh gives, and how many objects it has: filled in by the runtime (core/meshes.js), for the
  // number of triangles to draw. They are not among the numbers of the kernels (runtime): the grid of the objects says it itself.
  tris: { v: 0, hidden: true, runtime: true },
  objs: { v: 0, hidden: true, runtime: true },
};
export { PLACE };
