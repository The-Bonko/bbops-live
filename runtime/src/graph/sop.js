// bbops live — the live tier of the SOP layer (plan/sop-layer-28-dec-2026.md, CONCEPT.md "Geometry").
//
// Polygons as a second way to make form, beside volumes: only where triangles do what a volume cannot (truly sharp edges,
// exact sizes, cheap on a phone, pieces to click, a file to take elsewhere). Every node here is a sum on the function of the
// mesh wire, fn(i: u32) -> Tri, worked out in the kernel of whoever reads it (a Render Mesh) at every frame, as Copy to Points
// is: each gives a fixed number of triangles per triangle it reads, so its count is known before the frame and a slider moves
// the shape within one frame. Nothing is stored.
//
// The sources are outputs of nodes that are there (no twins): Shape 3D gives its box, sphere, tube, cone and torus as rows
// and columns of quads (shapeMesh), Extrude its flat shape as a solid of cells (extrudeMesh). On the wire: Mesh Transform,
// Mesh Merge, Subdivide, Poly Extrude, Mesh Deform, Mesh Group and Mesh Color.
//
// A graph with one of these has four more rows on a triangle (the wide struct, TRI_WIDE): `face` (the face it belongs to; -1
// is "its own"), `edge` (per edge, a bit that it is an outer edge of its face, and one that it is hard: 1, 2, 4 for the edges
// a-b, b-c, c-a, and 8, 16, 32 for hard), `group` (32 bits) and a colour per corner `ka`, `kb`, `kc`. compile.js puts that
// struct in only for such a graph, so every graph of before keeps its kernel text.

import { UNIT } from './box.js';
import { MATERIALS } from './volume.js';
import { GROUPS_MADE, nameOf, madeKey, madeParams } from './groups.js';

export { GROUPS_MADE, MOST_GROUPS, groupNamesOf, groupTable, groupsUp, madeBy, madeKey, madeParams } from './groups.js';
// The name of the group a node makes as what ("top"), as its parameter says (empty: none).
export const madeName = (c, role) => nameOf(c.choice(madeKey(role)) ?? role);

// The wide struct of a triangle, and noTri for it.
const TRI_FIELDS = 'a: vec3f, obj: f32, b: vec3f, copy: f32, c: vec3f, picture: f32, na: vec3f, nb: vec3f, nc: vec3f, sa: vec3f, sb: vec3f, sc: vec3f, ta: vec2f, tb: vec2f, tc: vec2f, col: vec4f, look: vec4f, glow: vec4f';
export const WIDE_TAIL = ', -1.0, 7.0, 0u, vec4f(1.0), vec4f(1.0), vec4f(1.0)'; // own face, three outer edges, no group, white corners
export const wideTri = (tri) => tri.replace(`struct Tri { ${TRI_FIELDS} };`, `struct Tri { ${TRI_FIELDS}, face: f32, edge: f32, group: u32, ka: vec4f, kb: vec4f, kc: vec4f };`);
export const wideNoTri = (notri) => notri.replace(/\)\); \}\n$/, `)${WIDE_TAIL}); }\n`);

// What the nodes here share (lib "sopkit").
const SOPKIT = `// A triangle from its corners, turned so that cross(c - a, b - a) points the way its normals do (the front of Render Mesh).
fn sopMake(a: vec3f, b: vec3f, c: vec3f, na: vec3f, nb: vec3f, nc: vec3f, sa: vec3f, sb: vec3f, sc: vec3f, ta: vec2f, tb: vec2f, tc: vec2f, col: vec4f, look: vec4f, glow: vec4f, face: f32, edge: f32) -> Tri {
  if (dot(cross(c - a, b - a), na + nb + nc) < 0.0) {
    let u: u32 = u32(edge + 0.5);
    let e: u32 = (u & 18u) | ((u & 1u) << 2u) | ((u & 4u) >> 2u) | ((u & 8u) << 2u) | ((u & 32u) >> 2u);
    return Tri(a, 1.0, c, 0.0, b, -1.0, na, nc, nb, sa, sc, sb, ta, tc, tb, col, look, glow, face, f32(e), 0u, vec4f(1.0), vec4f(1.0), vec4f(1.0));
  }
  return Tri(a, 1.0, b, 0.0, c, -1.0, na, nb, nc, sa, sb, sc, ta, tb, tc, col, look, glow, face, edge, 0u, vec4f(1.0), vec4f(1.0), vec4f(1.0));
}
// The way a triangle faces (outwards), and the middle of its face: of a quad (one edge inside the face) the middle of that
// edge, else the middle of the triangle.
fn sopNormal(t: Tri) -> vec3f {
  let f: vec3f = cross(t.c - t.a, t.b - t.a);
  return f / max(length(f), 0.0000001);
}
fn sopMid(t: Tri) -> vec3f {
  let u: u32 = u32(t.edge + 0.5) & 7u;
  if (u == 6u) { return (t.a + t.b) * 0.5; }
  if (u == 5u) { return (t.b + t.c) * 0.5; }
  if (u == 3u) { return (t.c + t.a) * 0.5; }
  return (t.a + t.b + t.c) / 3.0;
}
// The number of its face: its own, or the number of the triangle where it has none of its own.
fn sopFace(t: Tri, i: u32) -> f32 { return select(f32(i), t.face, t.face >= 0.0); }
// v turned around the axis k (length 1) by the angle a.
fn sopSpin(v: vec3f, k: vec3f, a: f32) -> vec3f { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
`;

// --------------------------------------------------------------------------------------------- the sources
// The look and the colour of a shape (in linear light, as a material of a file has it).
const material = (c) => {
  const m = c.choice('material'), rm = m === 'own' ? `clamp(${c.u('rough')}, 0.05, 1.0), clamp(${c.u('metal')}, 0.0, 1.0)` : MATERIALS[m] ? `${MATERIALS[m][1]}, ${MATERIALS[m][2]}.0` : '0.5, 0.0';
  c.lib('linear');
  return `  let lin: vec3f = toLight(${c.has('colour') ? c.u('colour') : 'vec3f(0.8)'});
  let col: vec4f = vec4f(lin, 1.0);
  let look: vec4f = vec4f(${rm}, -1.0, 1.0);
  let glow: vec4f = vec4f(lin * ${c.has('glow') ? `max(${c.u('glow')}, 0.0)` : '0.0'}, -1.0);
`;
};
// Where the shape stands: its middle, and from its own axes to those of the canvas (as a Shape 3D is turned).
const place = (c, k = c.u) => `  let mid: vec3f = vec3f(U.grid * vec2f(${k('x')}, ${k('y')}) * 0.01, ${k('z')} * ${UNIT});
  let ay: f32 = radians(${k('turn')});
  let ax: f32 = radians(${k('tilt')});
  let az: f32 = radians(${k('roll')});
`;

// How many triangles a shape gives for its rows and columns, by its kind.
export const SHAPE_MESHES = ['box', 'sphere', 'cylinder', 'cone', 'torus'];
// (a box has as many quads each way on every side, so the sides meet corner to corner: a closed solid, for a Boolean)
const shapeTris = (shape, cols, rows) => ({ box: 12 * cols * cols, sphere: 2 * cols * rows, cylinder: 2 * cols * rows + 2 * cols, cone: 2 * cols * rows + 2 * cols, torus: 2 * cols * rows })[shape] || 0;
const CAP = { low: 65536, high: 262144, ultra: 1048576 };
export const capOf = (level) => (level === 'all' ? Infinity : CAP[level] || CAP.high); // ('all': what it would make, for the note at the cap)
export const shapeCount = (get, input, level) => Math.min(capOf(level), shapeTris(String(get('shape')), Math.max(1, Math.round(get('columns'))), Math.max(1, Math.round(get('rows')))));

// The text of a point on the surface (local, in cells) and its normal, for the kind of shape, at (u, v) from 0 to 1 of the
// side `side` (only a box has six).
const surfaceAt = (shape) => ({
  box: `  let axis: u32 = side / 2u;
  let sg: f32 = 1.0 - 2.0 * f32(side % 2u);
  let nn: vec3f = vec3f(f32(axis == 0u), f32(axis == 1u), f32(axis == 2u)) * sg;
  let tu: vec3f = vec3f(f32(axis == 2u), f32(axis == 0u), f32(axis == 1u));
  let tv: vec3f = vec3f(f32(axis == 1u), f32(axis == 2u), f32(axis == 0u));
  let q: vec3f = (nn + tu * (2.0 * uv.x - 1.0) + tv * (2.0 * uv.y - 1.0)) * h;
  return vec4f(q, 0.0);`,
  sphere: `  let th: f32 = uv.y * 3.14159265;
  let ph: f32 = uv.x * 6.28318531;
  return vec4f(vec3f(sin(th) * cos(ph), -cos(th), sin(th) * sin(ph)) * h.x, 0.0);`,
  cylinder: `  let ph: f32 = uv.x * 6.28318531;
  return vec4f(cos(ph) * h.x, (2.0 * uv.y - 1.0) * h.y, sin(ph) * h.x, 0.0);`,
  cone: `  let ph: f32 = uv.x * 6.28318531;
  let r: f32 = mix(h.x * clamp(top, 0.0, 1.0), h.x, uv.y);
  return vec4f(cos(ph) * r, (2.0 * uv.y - 1.0) * h.y, sin(ph) * r, 0.0);`,
  torus: `  let tube: f32 = min(h.z, h.x * 0.5);
  let ring: f32 = h.x - tube;
  let ph: f32 = uv.x * 6.28318531;
  let al: f32 = uv.y * 6.28318531;
  return vec4f((ring + tube * cos(al)) * cos(ph), (ring + tube * cos(al)) * sin(ph), tube * sin(al), 0.0);`,
})[shape];
const normalAt = (shape) => ({
  box: `  let axis: u32 = side / 2u;
  let sg: f32 = 1.0 - 2.0 * f32(side % 2u);
  return vec3f(f32(axis == 0u), f32(axis == 1u), f32(axis == 2u)) * sg;`,
  sphere: `  let th: f32 = uv.y * 3.14159265;
  let ph: f32 = uv.x * 6.28318531;
  return vec3f(sin(th) * cos(ph), -cos(th), sin(th) * sin(ph));`,
  cylinder: `  let ph: f32 = uv.x * 6.28318531;
  return vec3f(cos(ph), 0.0, sin(ph));`,
  cone: `  let ph: f32 = uv.x * 6.28318531;
  let r1: f32 = h.x;
  let r2: f32 = h.x * clamp(top, 0.0, 1.0);
  let n: vec3f = vec3f(cos(ph), -(r1 - r2) / max(2.0 * h.y, 0.0001), sin(ph));
  return n / max(length(n), 0.000001);`,
  torus: `  let ph: f32 = uv.x * 6.28318531;
  let al: f32 = uv.y * 6.28318531;
  return vec3f(cos(al) * cos(ph), cos(al) * sin(ph), sin(al));`,
})[shape];

// The output "mesh" of Shape 3D: rows and columns of quads, two triangles each, one face each; a tube and a cone have a cap
// of "columns" triangles at both ends, one face each. Edges where two sides of a box meet, and the rims of the caps, are hard.
export const shapeMesh = (c) => {
  const shape = c.choice('shape');
  c.lib('notri'); c.lib('sopkit');
  if (!SHAPE_MESHES.includes(shape)) return '  return noTri(i);';
  const top = shape === 'cone' ? `, ${c.u('top')}` : '', topArg = shape === 'cone' ? ', top: f32' : '';
  const at = c.fn('sopat', 'vec4f', () => surfaceAt(shape), `, side: u32, uv: vec2f, h: vec3f${topArg}`);
  const nrm = c.fn('sopnrm', 'vec3f', () => normalAt(shape), `, side: u32, uv: vec2f, h: vec3f${topArg}`);
  const capped = shape === 'cylinder' || shape === 'cone';
  return `  let C: u32 = u32(max(${c.u('columns')}, 1.0) + 0.5);
  let R: u32 = ${shape === 'box' ? 'C' : `u32(max(${c.u('rows')}, 1.0) + 0.5)`};
  let quads: u32 = C * R;
  let h: vec3f = vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * 0.5 * ${UNIT};
${place(c)}${material(c)}  let sides: u32 = ${shape === 'box' ? '6u' : '1u'};
  if (i >= sides * quads * 2u${capped ? ' + 2u * C' : ''}) { return noTri(i); }
  let p: vec2f = vec2f(0.0);${capped ? `
  if (i >= quads * 2u) {
    // a cap: the middle, and two neighbours on the rim (the top is the end at -y)
    let k: u32 = i - quads * 2u;
    let lower: bool = k >= C;
    let j: u32 = k % C;
    let y: f32 = select(-h.y, h.y, lower);
    let r: f32 = select(${shape === 'cone' ? `h.x * clamp(${c.u('top')}, 0.0, 1.0)` : 'h.x'}, h.x, lower);
    let a0: f32 = f32(j) / f32(C) * 6.28318531;
    let a1: f32 = f32(j + 1u) / f32(C) * 6.28318531;
    let la: vec3f = vec3f(0.0, y, 0.0);
    let lb: vec3f = vec3f(cos(a0) * r, y, sin(a0) * r);
    let lc: vec3f = vec3f(cos(a1) * r, y, sin(a1) * r);
    let n: vec3f = meshTurn(vec3f(0.0, select(-1.0, 1.0, lower), 0.0), ay, ax, az);
    return sopMake(mid + meshTurn(la, ay, ax, az), mid + meshTurn(lb, ay, ax, az), mid + meshTurn(lc, ay, ax, az), n, n, n, n, n, n,
      vec2f(0.5), vec2f(0.5) + vec2f(cos(a0), sin(a0)) * 0.5, vec2f(0.5) + vec2f(cos(a1), sin(a1)) * 0.5, col, look, glow, f32(quads) + select(0.0, 1.0, lower), 18.0);
  }` : ''}
  let side: u32 = i / (quads * 2u);
  let r: u32 = i - side * quads * 2u;
  let q: u32 = r / 2u;
  let second: bool = r % 2u == 1u;
  let cu: u32 = q % C;
  let cv: u32 = q / C;
  let u0: vec2f = vec2f(f32(cu) / f32(C), f32(cv) / f32(R));
  let u1: vec2f = vec2f(f32(cu + 1u) / f32(C), f32(cv + 1u) / f32(R));
  // the corners of the quad: 00, 10, 11 and 00, 11, 01
  let ua: vec2f = u0;
  let ub: vec2f = select(vec2f(u1.x, u0.y), u1, second);
  let uc: vec2f = select(u1, vec2f(u0.x, u1.y), second);
  var edge: f32 = select(3.0, 6.0, second);${shape === 'box' ? `
  // hard where two sides meet
  if (!second && cv == 0u) { edge = edge + 8.0; }
  if (!second && cu == C - 1u) { edge = edge + 16.0; }
  if (second && cv == R - 1u) { edge = edge + 16.0; }
  if (second && cu == 0u) { edge = edge + 32.0; }` : shape === 'sphere' ? `
  // at a pole one triangle of the quad is nothing, and the other is the whole face
  if (second && cv == 0u) { edge = 7.0; }
  if (!second && cv == R - 1u) { edge = 7.0; }` : capped ? `
  // the rims of the caps are hard
  if (!second && cv == 0u) { edge = edge + 8.0; }
  if (second && cv == R - 1u) { edge = edge + 16.0; }` : ''}
  let la: vec3f = ${at}(p, side, ua, h${top}).xyz;
  let lb: vec3f = ${at}(p, side, ub, h${top}).xyz;
  let lc: vec3f = ${at}(p, side, uc, h${top}).xyz;
  let na: vec3f = meshTurn(${nrm}(p, side, ua, h${top}), ay, ax, az);
  let nb: vec3f = meshTurn(${nrm}(p, side, ub, h${top}), ay, ax, az);
  let nc: vec3f = meshTurn(${nrm}(p, side, uc, h${top}), ay, ax, az);
  // welded: of a box the way from its middle to the corner, of the others as made
  let sa: vec3f = ${shape === 'box' ? 'normalize(meshTurn(la / max(h, vec3f(0.0001)), ay, ax, az))' : 'na'};
  let sb: vec3f = ${shape === 'box' ? 'normalize(meshTurn(lb / max(h, vec3f(0.0001)), ay, ax, az))' : 'nb'};
  let sc: vec3f = ${shape === 'box' ? 'normalize(meshTurn(lc / max(h, vec3f(0.0001)), ay, ax, az))' : 'nc'};
  return sopMake(mid + meshTurn(la, ay, ax, az), mid + meshTurn(lb, ay, ax, az), mid + meshTurn(lc, ay, ax, az), na, nb, nc, sa, sb, sc, ua, ub, uc, col, look, glow, f32(side * quads + q), edge);`;
};
const shapeManyOf = (c) => {
  const s = c.choice('shape'), C = `max(${c.u('columns')}, 1.0)`, R = `max(${c.u('rows')}, 1.0)`;
  const n = { box: `12.0 * ${C} * ${C}`, sphere: `2.0 * ${C} * ${R}`, cylinder: `2.0 * ${C} * ${R} + 2.0 * ${C}`, cone: `2.0 * ${C} * ${R} + 2.0 * ${C}`, torus: `2.0 * ${C} * ${R}` }[s];
  return n ? `floor(${n} + 0.5)` : '0.0';
};
export const shapeMany = (c) => `  return ${shapeManyOf(c)};`;
// Scattering on a shape: a triangle at random (the quads of one side are about as large as each other).
export const uniformPick = (many) => (c) => `  return u32(min(floor(u * ${many(c)}), max(${many(c)} - 1.0, 0.0)));`;

// The parameters Shape 3D gets for its mesh.
export const SHAPE_MESH_PARAMS = {
  columns: { tab: 'Mesh', late: true, fromOut: 'mesh', port: false, v: 24, min: 1, max: 256, step: 1, help: 'for "mesh": how many quads go around a sphere, a tube, a cone or a torus, or each way across every side of a box' },
  rows: { tab: 'Mesh', late: true, fromOut: 'mesh', port: false, v: 12, min: 1, max: 256, step: 1, help: 'for "mesh": how many quads go from top to bottom (around the tube of a torus); a box has "columns" each way, so its sides meet corner to corner' },
};

// The output "mesh" of Extrude: its flat shape on a lattice of cells over the canvas, each cell the part of the shape in it
// (the corners inside it and where its edges cross the outline, as marching squares finds them) as a front, a back and the
// walls between them. 12 triangles per cell: four for the front and four for the back (a fan of at most six corners), two
// quads of wall. A cell that has nothing gives nothing. The outline is as sharp as the lattice; a bevel is the cooked Extrude.
export const latticeOf = (choice, level) => (choice === 'target' ? ({ low: 64, high: 128, ultra: 256 })[level] || 128 : +choice || 128);
export const extrudeCount = (get, input, level) => { const n = latticeOf(String(get('cells')), level); return Math.min(capOf(level), n * n * 12); };
const CELL_KIT = `// A corner of the part of a cell that is inside (d below 0), in the order of the edge of the cell: k from 0. xy in the cell
// (0 to 1), z 1 when it is where the outline crosses an edge of the cell, 0 at a corner of the cell; w -1 when there is no k.
fn sopCellCorner(d: vec4f, k: u32) -> vec4f {
  var n: u32 = 0u;
  for (var j: u32 = 0u; j < 4u; j++) {
    let a: f32 = select(select(select(d.w, d.z, j == 2u), d.y, j == 1u), d.x, j == 0u);
    let b: f32 = select(select(select(d.x, d.w, j == 2u), d.z, j == 1u), d.y, j == 0u);
    let pa: vec2f = select(select(select(vec2f(0.0, 1.0), vec2f(1.0, 1.0), j == 2u), vec2f(1.0, 0.0), j == 1u), vec2f(0.0, 0.0), j == 0u);
    let pb: vec2f = select(select(select(vec2f(0.0, 0.0), vec2f(0.0, 1.0), j == 2u), vec2f(1.0, 1.0), j == 1u), vec2f(1.0, 0.0), j == 0u);
    if (a < 0.0) {
      if (n == k) { return vec4f(pa, 0.0, 1.0); }
      n = n + 1u;
    }
    if ((a < 0.0) != (b < 0.0)) {
      if (n == k) { return vec4f(mix(pa, pb, clamp(a / (a - b), 0.0, 1.0)), 1.0, 1.0); }
      n = n + 1u;
    }
  }
  return vec4f(0.0, 0.0, 0.0, -1.0);
}
fn sopCellCount(d: vec4f) -> u32 {
  var n: u32 = 0u;
  for (var k: u32 = 0u; k < 6u; k++) { if (sopCellCorner(d, k).w > 0.0) { n = n + 1u; } }
  return n;
}
`;
export const extrudeMesh = (c, standing) => {
  c.lib('notri'); c.lib('sopkit'); c.lib('sopcell');
  if (c.choice('as') === 'around' || !c.wired('distance')) return '  return noTri(i);';
  const N = latticeOf(c.choice('cells'), c.level);
  const field = c.fn('sopd', 'vec4f', () => `  return vec4f(${c.in('distance', 'p')}.x / U.cell);`);
  // (from the place on the canvas and the depth to the world: straight out of the canvas, or moved and turned as the volume is)
  const world = standing ? `  let mid: vec3f = vec3f(U.grid * vec2f(${c.has('x') ? c.u('x') : '50.0'}, ${c.has('y') ? c.u('y') : '50.0'}) * 0.01, ${c.u('z')} * ${UNIT});
  let ay: f32 = radians(${c.has('turn') ? c.u('turn') : '0.0'});
  let ax: f32 = radians(${c.has('tilt') ? c.u('tilt') : '0.0'});
  let az: f32 = radians(${c.has('roll') ? c.u('roll') : '0.0'});
  let size: f32 = max(${c.has('scale') ? c.u('scale') : '1.0'}, 0.0001);
` : `  let mid: vec3f = vec3f(U.grid * 0.5, ${c.u('z')} * ${UNIT});
  let ay: f32 = 0.0;
  let ax: f32 = 0.0;
  let az: f32 = 0.0;
  let size: f32 = 1.0;
`;
  const W = (v) => `mid + meshTurn((${v}) * size, ay, ax, az)`, Nt = (v) => `meshTurn(${v}, ay, ax, az)`;
  return `  let cells: u32 = ${N}u;
  if (i >= cells * cells * 12u) { return noTri(i); }
  let cell: u32 = i / 12u;
  let k: u32 = i % 12u;
  let gx: u32 = cell % cells;
  let gy: u32 = cell / cells;
  let step: vec2f = U.grid / f32(cells);
  let o: vec2f = vec2f(f32(gx), f32(gy)) * step;
  let d: vec4f = vec4f(${field}(o).x, ${field}(o + vec2f(step.x, 0.0)).x, ${field}(o + step).x, ${field}(o + vec2f(0.0, step.y)).x);
  let n: u32 = sopCellCount(d);
  if (n < 3u) { return noTri(i); }
  let thick: f32 = ${c.u('depth')} * 0.5 * ${UNIT};
${material(c)}${world}  let cm: vec3f = vec3f(U.grid * 0.5, 0.0);
  if (k < 8u) {
    // the front (towards the viewer) or the back: a fan of the corners of the part inside
    let j: u32 = k % 4u;
    if (j + 2u >= n) { return noTri(i); }
    let back: bool = k >= 4u;
    let z: f32 = select(thick, -thick, back);
    let p0: vec4f = sopCellCorner(d, 0u);
    let p1: vec4f = sopCellCorner(d, j + 1u);
    let p2: vec4f = sopCellCorner(d, j + 2u);
    let a: vec3f = vec3f(o + p0.xy * step, z) - cm;
    let b: vec3f = vec3f(o + p1.xy * step, z) - cm;
    let cc: vec3f = vec3f(o + p2.xy * step, z) - cm;
    let nn: vec3f = ${Nt('vec3f(0.0, 0.0, select(1.0, -1.0, back))')};
    // an edge between two corners that are on the outline is an outer edge of the face, and hard
    var e: f32 = 0.0;
    if (j == 0u && p0.z > 0.5 && p1.z > 0.5) { e = e + 9.0; }
    if (p1.z > 0.5 && p2.z > 0.5) { e = e + 18.0; }
    if (j + 3u == n && p2.z > 0.5 && p0.z > 0.5) { e = e + 36.0; }
    let ua: vec2f = (a.xy + cm.xy) / U.grid;
    let ub: vec2f = (b.xy + cm.xy) / U.grid;
    let uc: vec2f = (cc.xy + cm.xy) / U.grid;
    return sopMake(${W('a')}, ${W('b')}, ${W('cc')}, nn, nn, nn, nn, nn, nn, ua, ub, uc, col, look, glow, select(1.0, 2.0, back), e);
  }
  // a wall: the s-th edge of the part that runs along the outline (two corners in a row that both lie on it)
  let s: u32 = (k - 8u) / 2u;
  let second: bool = (k - 8u) % 2u == 1u;
  var found: u32 = 0u;
  var pa: vec4f = vec4f(-1.0);
  var pb: vec4f = vec4f(-1.0);
  for (var m: u32 = 0u; m < 6u; m++) {
    if (m >= n) { break; }
    let x0: vec4f = sopCellCorner(d, m);
    let x1: vec4f = sopCellCorner(d, (m + 1u) % n);
    if (x0.z > 0.5 && x1.z > 0.5) {
      if (found == s) { pa = x0; pb = x1; }
      found = found + 1u;
    }
  }
  if (pa.w < 0.0) { return noTri(i); }
  let qa: vec2f = o + pa.xy * step;
  let qb: vec2f = o + pb.xy * step;
  // the way out of the shape at both ends (where the distance grows), so a round letter is round
  // (over half a cell of the lattice each way: a distance worked out on a grid is not smooth over less)
  let hx: vec2f = vec2f(step.x * 0.5, 0.0);
  let hy: vec2f = vec2f(0.0, step.y * 0.5);
  let ea: vec2f = vec2f(${field}(qa + hx).x - ${field}(qa - hx).x, ${field}(qa + hy).x - ${field}(qa - hy).x);
  let eb: vec2f = vec2f(${field}(qb + hx).x - ${field}(qb - hx).x, ${field}(qb + hy).x - ${field}(qb - hy).x);
  let wa: vec3f = ${Nt('vec3f(ea / max(length(ea), 0.000001), 0.0)')};
  let wb: vec3f = ${Nt('vec3f(eb / max(length(eb), 0.000001), 0.0)')};
  let A0: vec3f = vec3f(qa, -thick) - cm;
  let B0: vec3f = vec3f(qb, -thick) - cm;
  let B1: vec3f = vec3f(qb, thick) - cm;
  let A1: vec3f = vec3f(qa, thick) - cm;
  let along: f32 = (qa.x + qa.y) / max(U.grid.y, 1.0);
  let past: f32 = (qb.x + qb.y) / max(U.grid.y, 1.0);
  let face: f32 = 3.0 + f32(cell * 2u + s);
  if (!second) { return sopMake(${W('A0')}, ${W('B0')}, ${W('B1')}, wa, wb, wb, wa, wb, wb, vec2f(along, 0.0), vec2f(past, 0.0), vec2f(past, 1.0), col, look, glow, face, 11.0); }
  return sopMake(${W('A0')}, ${W('B1')}, ${W('A1')}, wa, wb, wa, wa, wb, wa, vec2f(along, 0.0), vec2f(past, 1.0), vec2f(along, 1.0), col, look, glow, face, 22.0);`;
};
export const EXTRUDE_MESH_PARAMS = {
  cells: { tab: 'Mesh', late: true, v: 'target', choice: ['target', '64', '128', '256', '512'], help: 'for "mesh": how many cells across and down the canvas the flat shape is laid on. "target" follows the target of the project: Web 64, Desktop 128, Render 256. Every cell is at most 12 triangles, so 512 needs the Render target' },
};

// --------------------------------------------------------------------------------------------- on the wire
export const MESH_IN = { name: 'mesh', type: 'mesh', help: 'the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node' };
const passPick = { mesh: (c) => `  return ${c.trisPick('mesh')}(u);` };
const passMany = { mesh: (c) => `  return ${c.trisMany('mesh')};` };
const passPlace = { mesh: (c) => `  return ${c.trisPlace('mesh')}(q);` };
const same = (get, input) => input('mesh');
export const SOP = { sop: true, rule: 'verb', added: '2026-12-28', topics: ['3D'] };

// A turn of a vector with three angles in degrees times w (as a Shape 3D turns).
const turnBy = (v, w) => `meshTurn(${v}, radians(TURN.x) * ${w}, radians(TURN.y) * ${w}, radians(TURN.z) * ${w})`;

export const meshTransform = {
  ...SOP, group: 'Points', title: 'Mesh Transform', shapeOnly: true,
  also: ['Transform', 'Move mesh', 'Rotate mesh', 'Scale mesh', 'Xform', 'Translate', 'Per piece', 'Explode', 'Shatter apart'],
  help: 'Moves, turns and scales a mesh, around a point or every piece around its own middle. ' +
    'Wire a Falloff (or any mask) into "mask" and only what lies inside it moves, fading out with it: with "around" on "each piece" the faces near the Falloff fly apart while the rest stays, with "a point" the mesh bends softly where the mask fades.',
  uses: ['the faces of a title that fly apart where a Falloff passes over them', 'a model put in its place and turned to the camera, with exact numbers'],
  in: [MESH_IN, { name: 'mask', type: 'mono', label: 'mask', help: 'where it works: 1 fully, 0 not at all. Read at every corner (around a point) or at the middle of every piece, in space when it is a Falloff in space' }],
  types: { mesh: 'mesh' },
  params: {
    around: { v: 'a point', choice: ['a point', 'each piece'], help: '"a point": the whole mesh turns and scales around the point below. "each piece": every face turns and scales around its own middle (a piece of two triangles is a quad)' },
    px: { label: 'point x', when: { around: ['a point'] }, v: 50, min: -100, max: 200, soft: [0, 100], help: 'for "a point": where it turns, in % of the canvas width' },
    py: { label: 'point y', when: { around: ['a point'] }, v: 50, min: -100, max: 200, soft: [0, 100], help: 'in % of the canvas height' },
    pz: { label: 'point z', when: { around: ['a point'] }, v: 0, min: -400, max: 400, soft: [-100, 100], help: 'in % of the canvas height, above 0 towards you' },
    x: { v: 0, min: -200, max: 200, soft: [-50, 50], help: 'how far it moves to the right, in % of the canvas height' },
    y: { v: 0, min: -200, max: 200, soft: [-50, 50], help: 'how far it moves down, in % of the canvas height' },
    z: { v: 0, min: -400, max: 400, soft: [-50, 50], help: 'how far it moves towards you, in % of the canvas height' },
    turn: { v: 0, min: -720, max: 720, soft: [-180, 180], help: 'around the upright axis, in degrees' },
    tilt: { v: 0, min: -720, max: 720, soft: [-180, 180], help: 'forwards or backwards, in degrees' },
    roll: { v: 0, min: -720, max: 720, soft: [-180, 180], help: 'in the plane of the canvas, in degrees' },
    scale: { v: 1, min: 0, max: 20, soft: [0, 4], help: 'how large: 1 as it comes in' },
  },
  after: ['rendermesh', 'polyextrude'],
  icon: '<path d="M4 14l6-3 6 3-6 3z"/><path d="M10 4v7"/><path d="M8 6l2-2 2 2"/><path d="M16 9l4-2"/>',
  count: same,
  out: {
    mesh: (c) => {
      c.lib('sopkit');
      const each = c.choice('around') === 'each piece', w = (at) => (c.wired('mask') ? `clamp(${c.in('mask', `${at}.xy`, at)}.x, 0.0, 1.0)` : '1.0');
      const move = (v, wv) => `piv + ${turnBy(`(${v} - piv) * mix(1.0, max(${c.u('scale')}, 0.0), ${wv})`, wv)} + off * ${wv}`.replaceAll('TURN', `vec3f(${c.u('turn')}, ${c.u('tilt')}, ${c.u('roll')})`);
      const nrm = (v, wv) => turnBy(v, wv).replaceAll('TURN', `vec3f(${c.u('turn')}, ${c.u('tilt')}, ${c.u('roll')})`);
      return `  var t: Tri = ${c.tris('mesh')}(i);
  if (t.obj < 0.5) { return t; }
  let off: vec3f = vec3f(${c.u('x')}, ${c.u('y')}, ${c.u('z')}) * ${UNIT};
${each ? `  let piv: vec3f = sopMid(t);
  let wa: f32 = ${w('piv')};
  let wb: f32 = wa;
  let wc: f32 = wa;` : `  let piv: vec3f = vec3f(U.grid * vec2f(${c.u('px')}, ${c.u('py')}) * 0.01, ${c.u('pz')} * ${UNIT});
  let wa: f32 = ${w('t.a')};
  let wb: f32 = ${w('t.b')};
  let wc: f32 = ${w('t.c')};`}
  t.a = ${move('t.a', 'wa')};
  t.b = ${move('t.b', 'wb')};
  t.c = ${move('t.c', 'wc')};
  t.na = ${nrm('t.na', 'wa')}; t.nb = ${nrm('t.nb', 'wb')}; t.nc = ${nrm('t.nc', 'wc')};
  t.sa = ${nrm('t.sa', 'wa')}; t.sb = ${nrm('t.sb', 'wb')}; t.sc = ${nrm('t.sc', 'wc')};
  return t;`;
    },
  },
  pick: passPick, many: passMany,
};

const MERGED = ['a', 'b', 'c', 'd'];
export const meshMerge = {
  ...SOP, group: 'Points', title: 'Mesh Merge',
  also: ['Merge', 'Combine meshes', 'Join meshes', 'Append', 'Group meshes', 'Union mesh', 'Together'],
  help: 'Up to four meshes as one: first all triangles of "a", then of "b", "c" and "d". One Render Mesh draws them all, and every node after it works on all of them. ' +
    'For a mesh in the place of what two solids share or cut out, that is a Boolean (it cooks); this only puts them together.',
  uses: ['a title and its base drawn as one mesh, so one Poly Extrude works on both', 'boxes and tubes put together into one low-poly prop'],
  in: MERGED.map((k, j) => ({ name: k, type: 'mesh', label: 'mesh', help: j ? 'the triangles that come after those before' : 'the first triangles' })),
  types: { mesh: 'mesh' },
  params: {},
  after: ['rendermesh', 'meshtransform'],
  icon: '<path d="M4 6h6v6H4z"/><path d="M14 12h6v6h-6z"/><path d="M10 9h4v6"/>',
  count: (get, input) => MERGED.reduce((n, k) => n + input(k), 0),
  out: {
    mesh: (c) => {
      c.lib('notri');
      const on = MERGED.filter((k) => c.wired(k));
      let text = '  var at: u32 = i;\n';
      for (const k of on) text += `  let n_${k}: u32 = u32(${c.trisMany(k)} + 0.5);\n  if (at < n_${k}) { return ${c.tris(k)}(at); }\n  at = at - n_${k};\n`;
      return text + '  return noTri(i);';
    },
  },
  many: { mesh: (c) => `  return ${MERGED.filter((k) => c.wired(k)).map((k) => c.trisMany(k)).join(' + ') || '0.0'};` },
  pick: {
    mesh: (c) => {
      const on = MERGED.filter((k) => c.wired(k));
      if (!on.length) return '  return 0u;';
      // (each mesh as likely as it has triangles)
      let text = `  let all: f32 = max(${on.map((k) => c.trisMany(k)).join(' + ')}, 1.0);\n  var x: f32 = u * all;\n  var base: u32 = 0u;\n`;
      for (const k of on) text += `  if (x < ${c.trisMany(k)}) { return base + ${c.trisPick(k)}(clamp(x / max(${c.trisMany(k)}, 1.0), 0.0, 0.999999)); }\n  x = x - ${c.trisMany(k)};\n  base = base + u32(${c.trisMany(k)} + 0.5);\n`;
      return text + '  return 0u;';
    },
  },
};

// Subdivide: every triangle into four (the middles of its edges), once to three times. Linear: the shape stays as it is,
// with more corners for a Mesh Deform to bend. What lies on the triangle (normals, uv, the colours of its corners) goes along.
export const subdivide = {
  ...SOP, group: 'Points', title: 'Subdivide',
  also: ['Subdivision', 'Divide', 'Refine', 'Tessellate', 'More polygons', 'Split triangles', 'Remesh'],
  help: 'Splits every triangle into four, "levels" times: 4, 16 or 64 triangles for each. The shape stays as it is, but it has more corners, so a Mesh Deform bends it smoothly and a Poly Extrude works on smaller faces. ' +
    'It stays within the triangles the target allows (Web 65 536, Desktop 262 144, Render 1 048 576). For a rounder shape, Smooth (cooked) is the one.',
  uses: ['a box with enough corners for a Twist or a Bend of Mesh Deform', 'a sphere made of many small faces for Poly Extrude on a sound'],
  in: [MESH_IN],
  types: { mesh: 'mesh' },
  params: { levels: { v: 1, min: 1, max: 3, step: 1, port: false, help: 'how many times every triangle is split into four' } },
  after: ['meshdeform', 'polyextrude'],
  icon: '<path d="M12 3 3 20h18z"/><path d="M7.5 11.5h9L12 20z"/>',
  count: (get, input, level) => Math.min(capOf(level), input('mesh') * 4 ** Math.max(1, Math.min(3, Math.round(get('levels'))))),
  out: {
    mesh: (c) => { c.lib('sopkit'); return `  let L: u32 = u32(clamp(${c.u('levels')}, 1.0, 3.0) + 0.5);
  var t: Tri = ${c.tris('mesh')}(i >> (2u * L));
  if (t.obj < 0.5) { return t; }
  // the three corners as weights of a, b and c, and on which edge of the triangle each edge lies (3: inside)
  var A: vec3f = vec3f(1.0, 0.0, 0.0);
  var B: vec3f = vec3f(0.0, 1.0, 0.0);
  var C: vec3f = vec3f(0.0, 0.0, 1.0);
  var o0: u32 = 0u;
  var o1: u32 = 1u;
  var o2: u32 = 2u;
  for (var l: u32 = 0u; l < 3u; l++) {
    if (l >= L) { break; }
    let digit: u32 = (i >> (2u * (L - 1u - l))) & 3u;
    let ab: vec3f = (A + B) * 0.5;
    let bc: vec3f = (B + C) * 0.5;
    let ca: vec3f = (C + A) * 0.5;
    if (digit == 0u) { B = ab; C = ca; o1 = 3u; }
    else if (digit == 1u) { A = ab; C = bc; o2 = 3u; }
    else if (digit == 2u) { A = ca; B = bc; o0 = 3u; }
    else { A = ab; B = bc; C = ca; o0 = 3u; o1 = 3u; o2 = 3u; }
  }
  let pa: vec3f = t.a;
  let pb: vec3f = t.b;
  let pc: vec3f = t.c;
  t.a = pa * A.x + pb * A.y + pc * A.z;
  t.b = pa * B.x + pb * B.y + pc * B.z;
  t.c = pa * C.x + pb * C.y + pc * C.z;
  let na: vec3f = t.na; let nb: vec3f = t.nb; let nc: vec3f = t.nc;
  t.na = normalize(na * A.x + nb * A.y + nc * A.z + vec3f(0.0, 0.0, 0.0000001));
  t.nb = normalize(na * B.x + nb * B.y + nc * B.z + vec3f(0.0, 0.0, 0.0000001));
  t.nc = normalize(na * C.x + nb * C.y + nc * C.z + vec3f(0.0, 0.0, 0.0000001));
  let sa: vec3f = t.sa; let sb: vec3f = t.sb; let sc: vec3f = t.sc;
  t.sa = normalize(sa * A.x + sb * A.y + sc * A.z + vec3f(0.0, 0.0, 0.0000001));
  t.sb = normalize(sa * B.x + sb * B.y + sc * B.z + vec3f(0.0, 0.0, 0.0000001));
  t.sc = normalize(sa * C.x + sb * C.y + sc * C.z + vec3f(0.0, 0.0, 0.0000001));
  let ta: vec2f = t.ta; let tb: vec2f = t.tb; let tc: vec2f = t.tc;
  t.ta = ta * A.x + tb * A.y + tc * A.z; t.tb = ta * B.x + tb * B.y + tc * B.z; t.tc = ta * C.x + tb * C.y + tc * C.z;
  let ka: vec4f = t.ka; let kb: vec4f = t.kb; let kc: vec4f = t.kc;
  t.ka = ka * A.x + kb * A.y + kc * A.z; t.kb = ka * B.x + kb * B.y + kc * B.z; t.kc = ka * C.x + kb * C.y + kc * C.z;
  // an edge on an edge of the triangle keeps what that one was; one inside it is inside the face
  let e: u32 = u32(t.edge + 0.5);
  var f: u32 = 0u;
  if (o0 < 3u) { f = f | ((e >> o0) & 1u) | (((e >> (o0 + 3u)) & 1u) << 3u); }
  if (o1 < 3u) { f = f | (((e >> o1) & 1u) << 1u) | (((e >> (o1 + 3u)) & 1u) << 4u); }
  if (o2 < 3u) { f = f | (((e >> o2) & 1u) << 2u) | (((e >> (o2 + 3u)) & 1u) << 5u); }
  t.face = sopFace(t, i >> (2u * L));
  t.edge = f32(f);
  return t;`; },
  },
  pick: { mesh: (c) => `  let L: u32 = u32(clamp(${c.u('levels')}, 1.0, 3.0) + 0.5);
  let n: u32 = 1u << (2u * L);
  return (${c.trisPick('mesh')}(u) << (2u * L)) + min(u32(fract(u * 7919.0) * f32(n)), n - 1u);` },
  many: { mesh: (c) => `  return ${c.trisMany('mesh')} * f32(1u << (2u * u32(clamp(${c.u('levels')}, 1.0, 3.0) + 0.5)));` },
};

// (named groups: groups.js, apart so that the studio reads it without the library)
// The mask of a name as a WGSL number, 0u when the graph does not know it.
export const maskOf = (c, name) => { const b = c.groupBit?.(name) || 0; return b ? `${(2 ** (b - 1)) >>> 0}u` : '0u'; };

// How much a node works on a face: 1, or only on the faces of a group, times a mask read at the middle of the face.
export const GROUP_PARAMS = {
  only: { v: 'all', choice: ['all', 'group', 'name'], help: '"all": every face. "name": only the faces of the group "named" (made by a Mesh Group, or by a node itself: "top" and "side" of a Poly Extrude, "front", "back", "bevel" and "side" of a Bevel Extrude, "cut" of a Boolean, "caps" of a Revolve or Sweep). "group": only those of a group by its number, 1 to 32' },
  bit: { label: 'group', when: { only: ['group'] }, v: 1, min: 1, max: 32, step: 1, port: false, help: 'which group, 1 to 32 (as a Mesh Group says it)' },
  named: { label: 'named', when: { only: ['name'] }, v: '', text: true, groups: true, help: 'the name of the group: one a node before it makes (the list) or a Mesh Group wrote' },
};
export const groupTest = (c) => (c.choice('only') === 'group' ? `((t.group >> (u32(${c.u('bit')} + 0.5) - 1u)) & 1u) == 1u` : c.choice('only') === 'name' ? `(t.group & ${maskOf(c, c.choice('named'))}) != 0u` : 'true');
const weightOf = (c, at) => `${c.choice('only') === 'all' ? '1.0' : `select(0.0, 1.0, ${groupTest(c)})`}${c.wired('amount') ? ` * ${c.in('amount', `${at}.xy`, at)}.x` : ''}`;

// Poly Extrude: every face pushed out along the way it faces, as far as "distance", with a wall on each of its outer edges.
// 7 triangles per triangle: the roof (the triangle moved), and two for the wall of each of its three edges; an edge inside the
// face (the diagonal of a quad) gets no wall. The face it stood on is gone: the roof and the walls are joined to the rest.
export const polyExtrude = {
  ...SOP, group: 'Points', title: 'Poly Extrude',
  also: ['Extrude faces', 'PolyExtrude', 'Push faces', 'Inset', 'Greebles', 'Extrude polygons', 'Faces out', 'Panels'],
  help: 'Pushes every face of the mesh out along the way it faces, with walls around it: the panels of a sci-fi box, a title whose faces pulse, a sphere that grows spikes on a sound. "inset" makes the face smaller before it goes out, "twist" turns it. ' +
    'Wire a Falloff, a Noise or any mask into "amount" for more where it is light (read at the middle of every face), or a sound into "distance" itself. With "only" on name it works on the faces of one group alone. A quad (two triangles) goes out as one face, and its roof is a quad again. ' +
    'The faces it makes are groups of their own: "top" (the roofs) and "side" (the walls), so a second Poly Extrude on group "top" goes on from the roofs, and a third from those: a tower, a greeble. Their names are under Writes groups: rename them ("top2" for a second one) or empty one to write none.',
  uses: ['the faces of a sphere that push out on the beat of a sound', 'panels of a box that rise where a Falloff passes'],
  // (shape: it changes where the triangles are, never which ones are there: smartbake.js, the table of real triangles)
  in: [MESH_IN, { name: 'amount', type: 'mono', label: 'mask', shape: true, help: 'how far each face goes, as a part of "distance": read at its middle (1 fully, 0 not). It also scales inset and twist' },
    { name: 'insets', type: 'mono', label: 'mask', aside: true, shape: true, help: 'how much of "inset" each face gets, read at its middle: a Falloff, a Noise, a Falloff in space with a volume' },
    { name: 'twists', type: 'mono', label: 'mask', aside: true, shape: true, help: 'how much of "twist" each face gets, read at its middle' }],
  types: { mesh: 'mesh' },
  params: {
    distance: { v: 5, min: -100, max: 100, soft: [-20, 20], shape: true, help: 'how far the faces go out, in % of the canvas height; below 0 they go in' },
    inset: { v: 0, min: 0, max: 1, shape: true, help: 'how much smaller the face gets towards its middle before it goes out: 0 as large, 1 a point' },
    twist: { v: 0, min: -360, max: 360, soft: [-90, 90], shape: true, help: 'how far the face turns around the way it faces, in degrees' },
    ...GROUP_PARAMS,
    ...madeParams('polyextrude'),
    numbers: { v: 'times four', choice: ['times four', 'kept'], hidden: true, help: 'how the faces it makes are numbered: "kept" (a new node) gives a roof the number of the face it came from and the walls numbers after all those, so the numbers stay as many as the triangles (for "index" of a Mesh Group); "times four" is that of before' },
  },
  fresh: { numbers: 'kept' },
  after: ['rendermesh', 'polyextrude', 'meshgroup'],
  icon: '<path d="M4 16l8 4 8-4-8-4z"/><path d="M8 10l4 2 4-2-4-2z"/><path d="M8 10v4M16 10v4"/>',
  count: (get, input, level) => Math.min(capOf(level), input('mesh') * 7),
  out: {
    mesh: (c) => {
      c.lib('notri'); c.lib('sopkit');
      // (old ones: walls of faces of other groups that do not go out; every number four times that of before)
      const only = c.choice('only') === 'name', kept = c.choice('numbers') === 'kept';
      const tn = madeName(c, 'top'), sn = madeName(c, 'side'), top = maskOf(c, tn), side = maskOf(c, sn), made = top !== '0u' || side !== '0u', made_ = made;
      const clear = made ? `${(~(c.groupBit(tn) ? 2 ** (c.groupBit(tn) - 1) : 0) & ~(c.groupBit(sn) ? 2 ** (c.groupBit(sn) - 1) : 0)) >>> 0}u` : '';
      const wallId = kept ? 'many + f32(p) * 3.0 + f32(e)' : 'fid * 4.0 + f32(e) + 1.0';
      return `  let p: u32 = i / 7u;
  let k: u32 = i - p * 7u;
  var t: Tri = ${c.tris('mesh')}(p);
  if (t.obj < 0.5) { return noTri(i); }
  let n: vec3f = sopNormal(t);
  let m: vec3f = sopMid(t);
  let w: f32 = ${weightOf(c, 'm')};
  let go: vec3f = n * ${c.u('distance')} * ${UNIT} * w;
  let ins: f32 = clamp(${c.u('inset')}${c.wired('insets') ? ` * ${c.in('insets', 'm.xy', 'm')}.x` : ''}, 0.0, 1.0) * w;
  let ang: f32 = radians(${c.u('twist')}) * w${c.wired('twists') ? ` * ${c.in('twists', 'm.xy', 'm')}.x` : ''};
  let ra: vec3f = m + sopSpin((t.a - m) * (1.0 - ins), n, ang) + go;
  let rb: vec3f = m + sopSpin((t.b - m) * (1.0 - ins), n, ang) + go;
  let rc: vec3f = m + sopSpin((t.c - m) * (1.0 - ins), n, ang) + go;
  let fid: f32 = sopFace(t, p);
${only ? `  if (!(${groupTest(c)})) { if (k == 0u) { return t; } return noTri(i); } // (a face of another group stays as it is, and makes no walls)
` : ''}${kept ? `  let many: f32 = ${c.trisMany('mesh')};
` : ''}  if (k == 0u) {
    // the roof: the face, moved; its normals turned with it
    t.a = ra; t.b = rb; t.c = rc;
    t.na = sopSpin(t.na, n, ang); t.nb = sopSpin(t.nb, n, ang); t.nc = sopSpin(t.nc, n, ang);
    t.sa = sopSpin(t.sa, n, ang); t.sb = sopSpin(t.sb, n, ang); t.sc = sopSpin(t.sc, n, ang);
    t.face = ${kept ? 'fid' : 'fid * 4.0'};${made ? `
    t.group = (t.group & ${clear}) | ${top}; // (the roofs are "top", and nothing it was: a wall of before)` : ''}
    return t;
  }
  // a wall on edge e, from P to Q: P Q Q' and P Q' P'
  let e: u32 = (k - 1u) / 2u;
  let second: bool = (k - 1u) % 2u == 1u;
  let flags: u32 = u32(t.edge + 0.5);
  if (((flags >> e) & 1u) == 0u) { return noTri(i); }
  let P: vec3f = select(select(t.c, t.b, e == 1u), t.a, e == 0u);
  let Q: vec3f = select(select(t.a, t.c, e == 1u), t.b, e == 0u);
  let P1: vec3f = select(select(rc, rb, e == 1u), ra, e == 0u);
  let Q1: vec3f = select(select(ra, rc, e == 1u), rb, e == 0u);
  let tp: vec2f = select(select(t.tc, t.tb, e == 1u), t.ta, e == 0u);
  let tq: vec2f = select(select(t.ta, t.tc, e == 1u), t.tb, e == 0u);
  var wn: vec3f = cross(Q - P, n);
  if (dot(wn, (P + Q) * 0.5 - m) < 0.0) { wn = -wn; }
  if (length(wn) < 0.0000001) { return noTri(i); }
  wn = normalize(wn);
  var made: Tri;
  if (!second) { made = sopMake(P, Q, Q1, wn, wn, wn, wn, wn, wn, tp, tq, tq, t.col, t.look, t.glow, ${wallId}, 11.0); }
  else { made = sopMake(P, Q1, P1, wn, wn, wn, wn, wn, wn, tp, tq, tp, t.col, t.look, t.glow, ${wallId}, 22.0); }
  made.obj = t.obj; made.copy = t.copy; made.picture = t.picture; made.group = ${made_ ? `(t.group & ${clear}) | ${side}` : 't.group'};
  made.ka = t.ka; made.kb = t.ka; made.kc = t.ka;
  return made;`;
    },
  },
  many: { mesh: (c) => `  return ${c.trisMany('mesh')} * 7.0;` },
};

// The ways a Mesh Deform bends space: fn(x) -> x' in cells.
const DEFORMS = {
  noise: (c) => { c.lib('noises'); return `  let s: f32 = max(${c.u('size')}, 0.1) * ${UNIT};
  let tt: f32 = U.time * ${c.u('speed')};
  let g: vec3f = vec3f(snoise(x / s + vec3f(0.0, 0.0, tt)), snoise(x / s + vec3f(17.3, 4.1, tt)), snoise(x / s + vec3f(3.7, 29.9, tt))) - vec3f(0.5);
  return x + g * 2.0 * ${c.u('amount')} * ${UNIT} * w;`; },
  bend: (c) => `  // bent around the axis across: the straight line along "axis" becomes an arc of "amount" degrees per % of the canvas height
  let r: vec3f = x - ctr;
  let along: f32 = dot(r, ax);
  let k: f32 = radians(${c.u('amount')}) * w / max(${UNIT}, 0.0001);
  if (abs(k) < 0.000001) { return x; }
  let up: vec3f = bx;
  let off: f32 = dot(r, up);
  let rest: vec3f = r - ax * along - up * off;
  let rad: f32 = 1.0 / k;
  let a: f32 = along * k;
  return ctr + rest + ax * (sin(a) * (rad - off)) + up * (rad - cos(a) * (rad - off));`,
  twist: (c) => `  let r: vec3f = x - ctr;
  let along: f32 = dot(r, ax);
  return ctr + sopSpin(r, ax, radians(${c.u('amount')}) * w * along / max(${UNIT}, 0.0001));`,
  taper: (c) => `  let r: vec3f = x - ctr;
  let along: f32 = dot(r, ax);
  let f: f32 = max(1.0 + ${c.u('amount')} * 0.01 * w * along / max(${UNIT}, 0.0001), 0.0);
  return ctr + ax * along + (r - ax * along) * f;`,
};
export const meshDeform = {
  ...SOP, group: 'Points', title: 'Mesh Deform', moves: 'speed', shapeOnly: true,
  also: ['Deform', 'Bend', 'Twist', 'Taper', 'Noise deform', 'Displace mesh', 'Mountain', 'Wobble', 'Warp mesh', 'Push along normal'],
  help: 'Bends a mesh as space bends: "noise" wobbles it, "bend" curves it along "axis", "twist" turns it more the further along, "taper" makes it narrower towards one end, "along normal" pushes every corner out along the way it faces by a field (wire a Noise into "field"). ' +
    'The way the faces face follows the bending, so the light falls right. Wire a Falloff or any mask into "mask" for only a part. A plain box has too few corners to bend: put a Subdivide before it, or give the Shape 3D more rows and columns.',
  uses: ['a title that twists along its length as it comes in', 'a sphere that wobbles with noise like a blob, lit sharp'],
  in: [MESH_IN, { name: 'field', type: 'mono', help: 'for "along normal": how far each corner goes out, as a part of "amount", read at the corner (front, or in space for a Falloff in space)' },
    { name: 'mask', type: 'mono', label: 'mask', help: 'where it bends: 1 fully, 0 not at all, read at every corner' }],
  types: { mesh: 'mesh' },
  params: {
    mode: { v: 'noise', choice: ['noise', 'bend', 'twist', 'taper', 'along normal'], help: 'how it bends' },
    amount: { v: 5, min: -720, max: 720, soft: [-90, 90], help: 'how much: for noise and along normal how far, in % of the canvas height; for bend and twist degrees per % of the canvas height along "axis"; for taper % narrower per % along' },
    size: { when: { mode: ['noise'] }, v: 20, min: 0.5, max: 400, soft: [2, 100], help: 'for noise: how large its waves are, in % of the canvas height' },
    speed: { when: { mode: ['noise'] }, v: 0, min: 0, max: 4, help: 'for noise: how fast it changes; 0 holds it still' },
    axis: { when: { mode: ['bend', 'twist', 'taper'] }, v: 'x', choice: ['x', 'y', 'z'], help: 'along which line it bends, twists or narrows: x across, y down, z towards you' },
    cx: { label: 'middle x', when: { mode: ['bend', 'twist', 'taper'] }, v: 50, min: -100, max: 200, soft: [0, 100], help: 'where the middle of the bend is, in % of the canvas width' },
    cy: { label: 'middle y', when: { mode: ['bend', 'twist', 'taper'] }, v: 50, min: -100, max: 200, soft: [0, 100], help: 'in % of the canvas height' },
    cz: { label: 'middle z', when: { mode: ['bend', 'twist', 'taper'] }, v: 0, min: -400, max: 400, soft: [-100, 100], help: 'in % of the canvas height, above 0 towards you' },
  },
  after: ['rendermesh', 'meshcolor'],
  icon: '<path d="M4 18c4 0 4-12 8-12s4 12 8 12"/><path d="M4 12h16" stroke-dasharray="2 2"/>',
  count: same,
  out: {
    mesh: (c) => {
      c.lib('sopkit');
      const mode = c.choice('mode'), w = (at) => (c.wired('mask') ? `clamp(${c.in('mask', `${at}.xy`, at)}.x, 0.0, 1.0)` : '1.0');
      const axes = { x: ['vec3f(1.0, 0.0, 0.0)', 'vec3f(0.0, 1.0, 0.0)'], y: ['vec3f(0.0, 1.0, 0.0)', 'vec3f(1.0, 0.0, 0.0)'], z: ['vec3f(0.0, 0.0, 1.0)', 'vec3f(0.0, 1.0, 0.0)'] }[c.choice('axis')] || ['vec3f(1.0, 0.0, 0.0)', 'vec3f(0.0, 1.0, 0.0)'];
      const body = mode === 'along normal' ? `  return x + nn * ${c.u('amount')} * ${UNIT} * w${c.wired('field') ? ` * ${c.in('field', 'x.xy', 'x')}.x` : ''};` : mode === 'noise' ? DEFORMS.noise(c) : `  let ctr: vec3f = vec3f(U.grid * vec2f(${c.u('cx')}, ${c.u('cy')}) * 0.01, ${c.u('cz')} * ${UNIT});
  let ax: vec3f = ${axes[0]};
  let bx: vec3f = ${axes[1]};
${(DEFORMS[mode] || DEFORMS.noise)(c)}`;
      const D = c.fn('sopdeform', 'vec3f', () => `  let x: vec3f = q.xyz;\n  let w: f32 = q.w;\n${body}`, ', q: vec4f, nn: vec3f');
      // the way a corner faces after the bending: two short steps across it, bent as well
      const N = c.fn('sopdeformn', 'vec3f', () => `  let o: vec3f = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0), abs(n.x) > 0.9);
  let t1: vec3f = normalize(cross(n, o));
  let t2: vec3f = cross(n, t1);
  let e: f32 = 0.5;
  let x0: vec3f = ${D}(p, vec4f(x, w), n);
  let g: vec3f = cross(${D}(p, vec4f(x + t2 * e, w), n) - x0, ${D}(p, vec4f(x + t1 * e, w), n) - x0);
  if (length(g) < 0.0000001) { return n; }
  return normalize(g) * select(-1.0, 1.0, dot(g, n) * dot(cross(t2, t1), n) >= 0.0);`, ', x: vec3f, w: f32, n: vec3f');
      return `  var t: Tri = ${c.tris('mesh')}(i);
  if (t.obj < 0.5) { return t; }
  let p: vec2f = vec2f(0.0);
  let wa: f32 = ${w('t.a')};
  let wb: f32 = ${w('t.b')};
  let wc: f32 = ${w('t.c')};
  let a: vec3f = t.a; let b: vec3f = t.b; let cc: vec3f = t.c;
  t.na = ${N}(p, a, wa, t.na); t.nb = ${N}(p, b, wb, t.nb); t.nc = ${N}(p, cc, wc, t.nc);
  t.sa = ${N}(p, a, wa, t.sa); t.sb = ${N}(p, b, wb, t.sb); t.sc = ${N}(p, cc, wc, t.sc);
  t.a = ${D}(p, vec4f(a, wa), t.sa); t.b = ${D}(p, vec4f(b, wb), t.sb); t.c = ${D}(p, vec4f(cc, wc), t.sc);
  return t;`;
    },
  },
  pick: passPick, many: passMany,
};

// Mesh Group: chooses faces, and puts them in a group (a bit on the triangle), or keeps or deletes them.
const GROUP_WORDS = ['P', 'N', 'face', 'area', 'rand', 'object', 'uv', 't'];
const asked = (code, word) => new RegExp(`(^|[^.\\w])${word}(?!\\w)`).test(code);
export const meshGroup = {
  ...SOP, group: 'Points', title: 'Mesh Group',
  also: ['Group', 'Select faces', 'Selection', 'Delete faces', 'Blast', 'Keep faces', 'Faces facing', 'Random faces', 'Group by normal', 'Group expression', 'Group by bounding box', 'Every nth', 'Group range', 'Group by size', 'Group combine'],
  help: 'Chooses faces of a mesh and puts them in a group by name, keeps only them or deletes them. A face is chosen by the way it faces ("facing", also any direction), where it lies (in a box or ball), where a mask or Falloff is light, at random, every so many by its number, by its size, by the object of a file, or by a line of code. ' +
    '"within" chooses only among the faces of a group (every third of the "top" of a Poly Extrude), and "mode" puts them in the group, adds them to it, takes them out or keeps those in both. A node after it works on the group with "only" on name; when this node is chosen, its faces show tinted. A quad (two triangles) is chosen as one face.',
  uses: ['only the faces of a title that face the camera get a Poly Extrude', 'every other roof of a first Poly Extrude goes out again: a tower of floors', 'a third of the faces of a sphere deleted at random, for a broken look'],
  in: [MESH_IN, { name: 'mask', type: 'mono', label: 'mask', help: 'for "by" mask: which faces, where it is above "above", read at the middle of each face (a Falloff in space reads where the face is)' }],
  types: { mesh: 'mesh' },
  params: {
    by: { v: 'facing', choice: ['facing', 'mask', 'random', 'name', 'box', 'sphere', 'index', 'size', 'group', 'code'], help: 'how faces are chosen: "facing" by the way they face, "mask" where a mask or Falloff is light, "random", "name" by the object of a file, "box" or "sphere" by where their middle lies, "index" every so many by their number, "size" by their area, "group" all those of "within", "code" by a line of code' },
    facing: { when: { by: ['facing'] }, v: 'up', choice: ['up', 'down', 'left', 'right', 'front', 'back', 'direction'], help: 'for "facing": which way (front is towards you); "direction" the one below' },
    dx: { label: 'x', when: { by: ['facing'], facing: ['direction'] }, v: 0, min: -1, max: 1, late: true, help: 'for "facing" direction: how much the way goes to the right (x, y and z need not make a length of 1)' },
    dy: { label: 'y', when: { by: ['facing'], facing: ['direction'] }, v: 1, min: -1, max: 1, late: true, help: 'for "facing" direction: how much it goes up' },
    dz: { label: 'z', when: { by: ['facing'], facing: ['direction'] }, v: 1, min: -1, max: 1, late: true, help: 'for "facing" direction: how much it goes towards you' },
    spread: { when: { by: ['facing'] }, v: 45, min: 0, max: 180, help: 'for "facing": how far from that way a face may turn and still count, in degrees' },
    above: { when: { by: ['mask'] }, v: 0.5, min: 0, max: 1, help: 'for "mask": a face counts where the mask is above this' },
    part: { when: { by: ['random'] }, v: 0.5, min: 0, max: 1, help: 'for "random": how many of the faces, as a part' },
    seed: { when: { by: ['random', 'code'] }, v: 1, min: 0, max: 99, step: 1, help: 'for "random" (and rand in "code"): another seed, other faces' },
    name: { when: { by: ['name'] }, v: '', text: true, line: true, help: 'for "name": the object or group of the file (as in the file, not upper or lower case)' },
    from: { v: 1, hidden: true }, to: { v: 1000000, hidden: true }, // the numbers of the objects "name" stands for: filled in by the runtime (core/meshes.js)
    x: { tab: 'Where', when: { by: ['box', 'sphere'] }, v: 50, min: -100, max: 200, soft: [0, 100], late: true, help: 'for "box" and "sphere": the middle, in % of the width of the canvas' },
    y: { tab: 'Where', when: { by: ['box', 'sphere'] }, v: 50, min: -100, max: 200, soft: [0, 100], late: true, help: 'for "box" and "sphere": the middle, in % of the height (0 the top)' },
    z: { tab: 'Where', when: { by: ['box', 'sphere'] }, v: 0, min: -200, max: 200, soft: [-50, 50], late: true, help: 'for "box" and "sphere": how far towards you, in % of the canvas height' },
    width: { tab: 'Where', when: { by: ['box', 'sphere'] }, v: 40, min: 0, max: 400, soft: [1, 100], late: true, help: 'for "box" and "sphere": how wide, in % of the canvas height' },
    height: { tab: 'Where', when: { by: ['box', 'sphere'] }, v: 40, min: 0, max: 400, soft: [1, 100], late: true, help: 'for "box" and "sphere": how tall' },
    depth: { tab: 'Where', when: { by: ['box', 'sphere'] }, v: 40, min: 0, max: 400, soft: [1, 100], late: true, help: 'for "box" and "sphere": how deep' },
    turn: { tab: 'Where', when: { by: ['box', 'sphere'] }, v: 0, min: -360, max: 360, soft: [-180, 180], late: true, help: 'for "box" and "sphere": turned around the upright axis, in degrees' },
    every: { when: { by: ['index'] }, v: 2, min: 1, max: 1000, soft: [1, 12], step: 1, late: true, help: 'for "index": one face of every so many, by the number of the face (2: every other)' },
    offset: { when: { by: ['index'] }, v: 0, min: 0, max: 1000, soft: [0, 12], step: 1, late: true, help: 'for "index": which one of those, from 0' },
    first: { when: { by: ['index'] }, v: 0, min: 0, max: 1000000, soft: [0, 1000], step: 1, late: true, help: 'for "index": the number of the first face that may count' },
    last: { when: { by: ['index'] }, v: 1000000, min: 0, max: 1000000, soft: [0, 1000], step: 1, late: true, help: 'for "index": the number of the last face that may count' },
    smallest: { when: { by: ['size'] }, v: 0, min: 0, max: 10000, soft: [0, 100], late: true, help: 'for "size": the smallest area that counts, in square % of the canvas height (a face 10 by 10 is 100)' },
    largest: { when: { by: ['size'] }, v: 100, min: 0, max: 10000, soft: [0, 400], late: true, help: 'for "size": the largest area that counts' },
    code: { when: { by: ['code'] }, v: 'P.y > 0.0 && N.y > 0.5', code: true, help: 'for "code": one line of WGSL that is true for the faces to choose. P is the middle of the face (in % of the canvas height from its middle; x to the right, y up, z towards you), N the way it faces, face its number and i that of the triangle (u32: face % 3u == 0u), area its size in square %, rand a chance from 0 to 1 per face (by "seed"), object the number of its object, uv its place on its picture, t the seconds. && is and, || or, ! not' },
    within: { v: '', text: true, groups: true, empty: 'all faces', help: 'only among the faces of this group (empty: all faces): every other "top" of a Poly Extrude' },
    invert: { v: 'off', choice: ['off', 'on'], help: '"on": the faces that are not chosen (within "within")' },
    then: { v: 'group', choice: ['group', 'keep', 'delete'], help: '"group": they are put in the group "called" and nothing else changes. "keep": only they are left. "delete": they are gone' },
    called: { label: 'called', when: { then: ['group'] }, v: '', text: true, groups: 'new', help: 'for "group": its name, for the nodes after it ("only" on name). Empty: the group by its number below' },
    bit: { label: 'group', when: { then: ['group'], called: [''] }, v: 1, min: 1, max: 32, step: 1, port: false, help: 'for "group" without a name: which group, 1 to 32' },
    mode: { when: { then: ['group'] }, v: 'add', choice: ['replace', 'add', 'subtract', 'intersect'], help: 'for "group": "replace" the group is the faces chosen, "add" they join those already in it, "subtract" they leave it, "intersect" only those in it and chosen stay' },
  },
  fresh: { called: 'chosen', mode: 'replace' },
  after: ['polyextrude', 'meshcolor', 'meshgroup'],
  icon: '<path d="M4 4h16v16H4z" stroke-dasharray="2 2"/><path d="M8 8h8v8H8z"/>',
  count: same,
  out: {
    mesh: (c) => {
      c.lib('sopkit'); c.lib('notri');
      const dirs = { up: '0.0, -1.0, 0.0', down: '0.0, 1.0, 0.0', left: '-1.0, 0.0, 0.0', right: '1.0, 0.0, 0.0', front: '0.0, 0.0, 1.0', back: '0.0, 0.0, -1.0' };
      const by = c.choice('by'), toward = c.choice('facing');
      const where = (inside) => `  let wl: vec3f = sopSpin(sopMid(t) - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT}), vec3f(0.0, 1.0, 0.0), -radians(${c.u('turn')}));
  let wh: vec3f = max(vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * 0.5 * ${UNIT}, vec3f(0.000001));
  let chosen: bool = ${inside};
`;
      let pre = '', chosen;
      if (by === 'facing') chosen = `dot(sopNormal(t), ${toward === 'direction' ? `normalize(vec3f(${c.u('dx')}, -(${c.u('dy')}), ${c.u('dz')}) + vec3f(0.0, 0.0, 0.0000001))` : `vec3f(${dirs[toward] || dirs.up})`}) >= cos(radians(${c.u('spread')}))`;
      else if (by === 'mask') chosen = c.wired('mask') ? `${c.in('mask', 'sopMid(t).xy', 'sopMid(t)')}.x > ${c.u('above')}` : 'false';
      else if (by === 'random') chosen = `rnd(u32(sopFace(t, i) + 0.5), u32(max(${c.u('seed')}, 0.0) + 0.5) * 167u, 61u) < ${c.u('part')}`;
      else if (by === 'name') chosen = `t.obj >= ${c.u('from')} - 0.5 && t.obj <= ${c.u('to')} + 0.5`;
      else if (by === 'box') { pre = where('abs(wl.x) <= wh.x && abs(wl.y) <= wh.y && abs(wl.z) <= wh.z'); chosen = 'chosen'; }
      else if (by === 'sphere') { pre = where('length(wl / wh) <= 1.0'); chosen = 'chosen'; }
      else if (by === 'index') {
        pre = `  let fi: i32 = i32(sopFace(t, i) + 0.5) - i32(${c.u('first')} + 0.5);
  let every: i32 = max(i32(${c.u('every')} + 0.5), 1);
`;
        chosen = `fi >= 0 && fi <= i32(${c.u('last')} + 0.5) - i32(${c.u('first')} + 0.5) && fi % every == i32(${c.u('offset')} + 0.5) % every`;
      } else if (by === 'size') { c.lib('soparea'); pre = `  let area: f32 = sopArea(t);
`; chosen = `area >= ${c.u('smallest')} && area <= ${c.u('largest')}`; }
      else if (by === 'group') chosen = 'true';
      else { // code
        const code = String(c.choice('code') || 'false').replace(/\/\/[^\n]*/g, '').replace(/[;\s]+$/, '').replace(/\n/g, ' ') || 'false';
        const lets = {
          P: `  let P: vec3f = (sopMid(t) - vec3f(U.grid * 0.5, 0.0)) / ${UNIT} * vec3f(1.0, -1.0, 1.0);
`,
          N: '  let N: vec3f = sopNormal(t) * vec3f(1.0, -1.0, 1.0);\n',
          face: '  let face: u32 = u32(sopFace(t, i) + 0.5);\n',
          area: '  let area: f32 = sopArea(t);\n',
          rand: `  let rand: f32 = rnd(u32(sopFace(t, i) + 0.5), u32(max(${c.u('seed')}, 0.0) + 0.5) * 167u, 61u);
`,
          object: '  let object: f32 = t.obj;\n',
          uv: '  let uv: vec2f = (t.ta + t.tb + t.tc) / 3.0;\n',
          t: '  let tsec: f32 = U.time;\n',
        };
        if (asked(code, 'area')) c.lib('soparea');
        pre = GROUP_WORDS.filter((w) => asked(code, w)).map((w) => lets[w]).join('');
        chosen = asked(code, 't') ? code.replace(/(^|[^.\w])t(?!\w)/g, '$1tsec') : code;
      }
      const within = nameOf(c.choice('within')), then = c.choice('then'), mode = c.choice('mode') || 'add', called = nameOf(c.choice('called'));
      const bit = called ? maskOf(c, called) : `(1u << (u32(clamp(${c.u('bit')}, 1.0, 32.0) + 0.5) - 1u))`;
      const test = `(${chosen}) != ${c.choice('invert') === 'on' ? 'true' : 'false'}${within ? ` && (t.group & ${maskOf(c, within)}) != 0u` : ''}`;
      const write = then === 'keep' ? '  if (!yes) { return noTri(i); }' : then === 'delete' ? '  if (yes) { return noTri(i); }'
        : mode === 'replace' ? `  if (yes) { t.group = t.group | ${bit}; } else { t.group = t.group & ~${bit}; }`
        : mode === 'subtract' ? `  if (yes) { t.group = t.group & ~${bit}; }`
        : mode === 'intersect' ? `  if (!yes) { t.group = t.group & ~${bit}; }`
        : called ? `  if (yes) { t.group = t.group | ${bit}; }` : `  if (yes) { t.group = t.group | (1u << (u32(clamp(${c.u('bit')}, 1.0, 32.0) + 0.5) - 1u)); }`;
      return `  var t: Tri = ${c.tris('mesh')}(i);
  if (t.obj < 0.5) { return t; }
${pre}  let yes: bool = ${test};
${write}
  t.face = sopFace(t, i);
  return t;`;
    },
  },
  pick: passPick, many: passMany,
  tint: (get) => ((get('then') ?? 'group') !== 'group' ? null : nameOf(get('called')) || +get('bit') || 1), // (the group the viewport tints while this node is chosen)
};

// Mesh Color: a colour per corner from a field, and a new uv from a projection.
const PROJECT = {
  front: 'x.xy / U.grid',
  top: 'vec2f(x.x / U.grid.x, 0.5 + x.z / U.grid.y)',
  side: 'vec2f(0.5 + x.z / U.grid.y, x.y / U.grid.y)',
  sphere: 'vec2f(0.5 + atan2(r.z, r.x) / 6.28318531, acos(clamp(-r.y / max(length(r), 0.000001), -1.0, 1.0)) / 3.14159265)',
  cylinder: 'vec2f(0.5 + atan2(r.z, r.x) / 6.28318531, x.y / U.grid.y)',
  // (box: of the three above, front, top and side, the one the face looks at most; nn its normal)
  box: 'select(select(vec2f(0.5 + x.z / U.grid.y, x.y / U.grid.y), vec2f(x.x / U.grid.x, 0.5 + x.z / U.grid.y), abs(nn.y) >= abs(nn.x)), x.xy / U.grid, abs(nn.z) >= max(abs(nn.x), abs(nn.y)))',
};
export const meshColor = {
  ...SOP, group: 'Points', title: 'Mesh Color', shapeOnly: true,
  also: ['Color mesh', 'Vertex color', 'Paint mesh', 'Attribute color', 'UV', 'UV project', 'Projection', 'Texture coordinates', 'Point color'],
  help: 'Colours the corners of a mesh by a picture or a field wired into "color", read where each corner is: on the canvas (front), by the uv of the mesh, or in space (a Falloff in space, a Noise). Between corners the colour blends, so a Subdivide first gives finer colour. ' +
    '"uv" lays a new place on a picture over the mesh: from the front, from the top, from the side, around a sphere or a cylinder, or as a box (every face from the side it faces), for a field or a picture read "by uv" after it. With "only" on group it colours the faces of a Mesh Group alone.',
  uses: ['a title coloured by a Ramp from left to right, sharp at every face', 'a low-poly hill coloured by its height with a gradient'],
  in: [MESH_IN, { name: 'color', type: 'color', help: 'the colour: a picture, a Ramp, a Noise. Without it "colour" below' }],
  types: { mesh: 'mesh' },
  params: {
    read: { v: 'front', choice: ['front', 'uv', 'space'], help: 'where "color" is read: "front" where the corner is on the canvas, "uv" by the uv of the mesh (after "uv" below), "space" at its place in space (for a Falloff or Noise in space)' },
    colour: { v: [1.0, 1.0, 1.0], help: 'the colour without a wire in "color", or times what comes in' },
    amount: { v: 1, min: 0, max: 1, help: 'how much of the new colour: 0 none, 1 all' },
    uv: { v: 'keep', choice: ['keep', 'front', 'top', 'side', 'sphere', 'cylinder', 'box'], help: 'a new uv: "keep" as it comes in, "front" as the canvas lies, "top" seen from above, "side" from the left, "sphere" around the middle of the canvas, "cylinder" around the line up through the middle (as a label on a can), "box" for every face front, top or side, whichever it looks at most (as a crate: no stretching on any side)' },
    ...GROUP_PARAMS,
  },
  after: ['rendermesh'],
  icon: '<path d="M12 3 4 20h16z"/><circle cx="12" cy="7" r="1.5"/><circle cx="7" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/>',
  count: same,
  out: {
    mesh: (c) => {
      c.lib('sopkit'); c.lib('linear');
      const uv = c.choice('uv'), read = c.choice('read');
      const proj = PROJECT[uv] ? c.fn('sopproj', 'vec2f', () => `  let r: vec3f = x - vec3f(U.grid * 0.5, 0.0);\n  return ${PROJECT[uv]};`, uv === 'box' ? ', x: vec3f, nn: vec3f' : ', x: vec3f') : null, nn = uv === 'box' ? ', sopNormal(t)' : '';
      const colourAt = (x, tv) => (c.wired('color') ? `${c.in('color', read === 'uv' ? `${tv} * U.grid` : `${x}.xy`, read === 'space' ? x : null)}.rgb * ${c.u('colour')}` : c.u('colour'));
      return `  var t: Tri = ${c.tris('mesh')}(i);
  if (t.obj < 0.5) { return t; }
${proj ? `  t.ta = ${proj}(vec2f(0.0), t.a${nn}); t.tb = ${proj}(vec2f(0.0), t.b${nn}); t.tc = ${proj}(vec2f(0.0), t.c${nn});\n${uv === 'cylinder' ? `  // (a face across the seam: its corners on the far side go round once more, so it does not show all of the picture)\n  let um: f32 = max(t.ta.x, max(t.tb.x, t.tc.x));\n  t.ta.x = select(t.ta.x, t.ta.x + 1.0, um - t.ta.x > 0.5); t.tb.x = select(t.tb.x, t.tb.x + 1.0, um - t.tb.x > 0.5); t.tc.x = select(t.tc.x, t.tc.x + 1.0, um - t.tc.x > 0.5);\n` : ''}` : ''}  let w: f32 = clamp(${c.u('amount')}, 0.0, 1.0) * ${weightOf(c, 'sopMid(t)')};
  // (a colour of the graph is a screen colour: the corners are kept in linear light, as a material is)
  t.ka = vec4f(mix(t.ka.rgb, toLight(${colourAt('t.a', 't.ta')}), w), 1.0);
  t.kb = vec4f(mix(t.kb.rgb, toLight(${colourAt('t.b', 't.tb')}), w), 1.0);
  t.kc = vec4f(mix(t.kc.rgb, toLight(${colourAt('t.c', 't.tc')}), w), 1.0);
  return t;`;
    },
  },
  pick: passPick, many: passMany,
};

const AREA_KIT = `// The area of its face, in square % of the canvas height: of a quad (one edge inside the face) twice that of the triangle.
fn sopArea(t: Tri) -> f32 {
  let a: f32 = length(cross(t.c - t.a, t.b - t.a)) * 0.5 / (${UNIT} * ${UNIT});
  return select(a, a * 2.0, (u32(t.edge + 0.5) & 7u) != 7u);
}
`;
export const SOP_LIBS = { sopkit: SOPKIT, sopcell: CELL_KIT, soparea: AREA_KIT };

// Shape 3D and Extrude get an output "mesh" (no twins: their solid as polygons). Called once by nodes.js.
export function withMeshes(NODES) {
  const s = NODES.shape3d, e = NODES.extrude;
  s.types = { ...s.types, mesh: 'mesh' };
  s.outs = { ...s.outs, mesh: { help: 'the same solid as polygons, with truly sharp edges, for a Render Mesh and the mesh nodes (Poly Extrude, Mesh Deform): a box, a sphere, a cylinder, a cone or a torus, as many quads as "columns" and "rows" (tab Mesh). The other kinds give no mesh' } };
  s.params = { ...s.params, ...SHAPE_MESH_PARAMS };
  s.count = shapeCount;
  s.out = { ...s.out, mesh: shapeMesh };
  s.many = { mesh: shapeMany };
  s.pick = { mesh: uniformPick(shapeManyOf) };
  e.types = { ...e.types, mesh: 'mesh' };
  e.outs = { ...e.outs, mesh: { help: 'the same solid as polygons, for a Render Mesh and the mesh nodes: the flat shape laid on a lattice of cells (tab Mesh), a front, a back and walls with sharp edges between them, that follow a Text as it changes. Straight only; "round" and "around" are for the volume. For a round bevel, Extrude with bevel (it cooks)' } };
  e.params = { ...e.params, ...EXTRUDE_MESH_PARAMS };
  e.count = extrudeCount;
  e.out = { ...e.out, mesh: (c) => extrudeMesh(c, ['x', 'y', 'turn', 'tilt', 'roll', 'scale'].some((k) => c.has(k))) };
  e.many = { mesh: (c) => { const n = latticeOf(c.choice('cells'), c.level); return `  return ${n * n * 12}.0;`; } };
}
