// bbops live — Poly Divide (plan/build-nodes-1-jan-2027.md): every face of a mesh divided into rows and columns of faces of
// their own, live: a sum per triangle, no cook, in the tier of Subdivide and Poly Extrude (sop.js).
//
// The rows and columns lie in the face's own way up: rows are stacked along the up of the canvas as it lies on the face
// (on the wall of a building the rows are floors), columns go across from left to right as seen from outside. A face that
// looks straight up or down takes "away from the viewer" as its up. So every wall of a box is divided alike, and its
// rows line up around the corners.
//
// A quad (two triangles with the edge between them inside the face) is divided as one face: each of its two triangles
// knows the quad as a unit square through its three corners ((s, t) 0 or 1: s across, t up), and gives the cells whose
// middle lies on its side of the edge inside. A corner of such a cell is worked out from the triangle's own three corners,
// so the division is exact on every parallelogram (a box, a wall, a roof of a Poly Extrude); on a strongly tapered quad
// (the walls of a Poly Extrude with inset, the quads of a sphere near a pole) the cells along the edge inside the quad
// may not quite meet. A triangle that is a face of its own is a square with its top (or bottom) edge drawn together into
// its upper (lower) corner: rows run parallel to its most level edge, columns narrow towards the corner.
//
// Each cell is a quad of two triangles, a face of its own: face = face before × rows × columns + row × columns + column,
// so a Mesh Group "index" with every = columns and offset k takes column k (counted from 0, left), and "code" reaches any
// row: (face / columns) % rows == r (r from 0, the bottom). What the triangle carried (normals, uv, the colours of its
// corners, its look and its groups) goes along by where the corner lies on it. Edges on the rim of the face stay hard when
// that edge was hard. 2 × rows × columns triangles per triangle: a quad uses half of them, a lone triangle all.
//
// Groups it makes itself (only written when something reads them, as every made group): firstrow, lastrow, evenrows (the
// 2nd, 4th… from the bottom), firstcol, lastcol, evencols (the 2nd, 4th… from the left).

import { SOP, MESH_IN, GROUP_PARAMS, groupTest, maskOf, capOf, madeParams, madeName } from './sop.js';

const MADE = ['firstrow', 'lastrow', 'evenrows', 'firstcol', 'lastcol', 'evencols'];
const most = (v) => Math.max(1, Math.min(64, Math.round(+v || 1)));
export const divideFactor = (get) => 2 * most(get('rows')) * most(get('columns'));

// What the kernels share (lib "pdkit").
const PDKIT = `// The barycentric weights of q in the triangle A, B, C (places on the unit square of the face).
fn pdBary(q: vec2f, A: vec2f, B: vec2f, C: vec2f) -> vec3f {
  let v0: vec2f = B - A;
  let v1: vec2f = C - A;
  let v2: vec2f = q - A;
  let d: f32 = v0.x * v1.y - v1.x * v0.y;
  let wb: f32 = (v2.x * v1.y - v1.x * v2.y) / d;
  let wc: f32 = (v0.x * v2.y - v2.x * v0.y) / d;
  return vec3f(1.0 - wb - wc, wb, wc);
}
// One of three corners by number: e0 picks a, e1 b, e2 c.
fn pdPick(a: vec3f, b: vec3f, c: vec3f, k: u32) -> vec3f { return select(select(c, b, k == 1u), a, k == 0u); }
fn pdUnit(k: u32) -> vec3f { return vec3f(f32(k == 0u), f32(k == 1u), f32(k == 2u)); }
// t when c, else f (WebGL2 has select() only for floats).
fn pdSel(f: u32, t: u32, c: bool) -> u32 { if (c) { return t; } return f; }
`;

export const polyDivide = {
  ...SOP, group: 'Points', title: 'Poly Divide', added: '2027-01-01',
  topics: ['3D>subdivide'],
  also: ['Divide faces', 'Grid faces', 'Facade', 'Floors', 'Windows grid', 'Split faces', 'Rows and columns', 'Panels grid', 'Quad grid', 'Divide', 'Tile faces'],
  help: 'Divides every face of a mesh into rows and columns of faces of their own: a wall into floors and bays, a panel into a grid of tiles. ' +
    'The rows lie in the face\'s own way up (on a wall they are level, counted from the bottom), the columns go across from the left as seen from outside, so every side of a box is divided alike and the rows meet around its corners. ' +
    'The new faces are real quads: a Poly Extrude after it insets and pushes out each one (windows), a Mesh to Points puts a point on each (details by a Copy to Points). ' +
    'It writes groups (Writes groups): firstrow, lastrow, evenrows, firstcol, lastcol, evencols; any other row or column is a Mesh Group: "index" every = columns, offset = the column (from 0); "code" (face / 4u) % 8u == 2u is the third row of 8 rows by 4 columns. ' +
    'With "only" it divides the faces of one group alone; the rest passes as it is. It makes two triangles per cell of every triangle (a quad uses half of them): a Mesh Compact after it keeps only those that are there. A sharply tapered quad may show hairlines along its diagonal.',
  uses: ['the walls of a box divided into floors and bays, then a Poly Extrude with inset for windows and the ground floor in a group of its own', 'a flat panel as a grid of tiles, every other column pushed out by a Falloff'],
  in: [MESH_IN],
  types: { mesh: 'mesh' },
  params: {
    rows: { v: 4, min: 1, max: 64, step: 1, port: false, help: 'how many rows each face gets, stacked from the bottom up (on a wall: the floors)' },
    columns: { v: 4, min: 1, max: 64, step: 1, port: false, help: 'how many columns each face gets, from the left across (on a wall: the bays)' },
    ...GROUP_PARAMS,
    ...madeParams('polydivide'),
  },
  after: ['polyextrude', 'meshgroup', 'meshtopoints'],
  rule: 'verb',
  icon: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>',
  count: (get, input, level) => Math.min(capOf(level), input('mesh') * divideFactor(get)),
  out: {
    mesh: (c) => {
      c.lib('notri'); c.lib('sopkit'); c.lib('pdkit');
      const only = c.choice('only') !== 'all';
      const bits = MADE.map((r) => [r, maskOf(c, madeName(c, r))]);
      const any = bits.some(([, b]) => b !== '0u');
      const bitOf = (r) => bits.find(([k]) => k === r)[1];
      const clear = any ? `${(~bits.reduce((m, [r]) => { const n = madeName(c, r), b = n && c.groupBit?.(n); return m | (b ? 2 ** (b - 1) : 0); }, 0)) >>> 0}u` : '';
      const set = (r, test) => (bitOf(r) !== '0u' ? `  if (${test}) { g = g | ${bitOf(r)}; }\n` : '');
      return `  let R: u32 = u32(clamp(${c.u('rows')}, 1.0, 64.0) + 0.5);
  let C: u32 = u32(clamp(${c.u('columns')}, 1.0, 64.0) + 0.5);
  let per: u32 = 2u * R * C;
  let p: u32 = i / per;
  let k: u32 = i - p * per;
  var t: Tri = ${c.tris('mesh')}(p);
  if (t.obj < 0.5) { return noTri(i); }
${only ? `  if (!(${groupTest(c)})) { if (k == 0u) { return t; } return noTri(i); } // (a face of another group stays as it is)
` : ''}  let cell: u32 = k / 2u;
  let second: bool = k % 2u == 1u;
  let row: u32 = cell / C;
  let col: u32 = cell - row * C;
  // the way up and the way right as they lie on the face (a face that looks up or down: away from the viewer is up)
  let n: vec3f = sopNormal(t);
  var up0: vec3f = vec3f(0.0, -1.0, 0.0);
  if (abs(n.y) > 0.95) { up0 = vec3f(0.0, 0.0, -1.0); }
  let upv: vec3f = normalize(up0 - n * dot(up0, n) + vec3f(0.0, 0.0, 0.0000001));
  let rt: vec3f = normalize(cross(n, upv) + vec3f(0.0000001, 0.0, 0.0));
  // (a little askew, only to choose between two sides that are equally level: both triangles of a quad choose alike)
  let upc: vec3f = normalize(upv + rt * 0.0131);
  let e: u32 = u32(t.edge + 0.5);
  let inner: u32 = pdSel(pdSel(pdSel(3u, 2u, (e & 7u) == 3u), 1u, (e & 7u) == 5u), 0u, (e & 7u) == 6u); // 0 a-b, 1 b-c, 2 c-a, 3: none
  let quad: bool = inner < 3u;
  // the place of each corner on the unit square of the face: (s across, t up)
  var qa: vec2f = vec2f(0.0);
  var qb: vec2f = vec2f(0.0);
  var qc: vec2f = vec2f(0.0);
  var below: bool = false;
  // of a lone triangle: which corner is the left end of its base (i0), the right end (i1) and the far corner (i2)
  var i0: u32 = 0u;
  var i1: u32 = 1u;
  var i2: u32 = 2u;
  if (quad) {
    // P, Q the ends of the edge inside, O the far corner; the fourth corner of the quad would be P + Q - O
    let P: vec3f = pdPick(t.a, t.b, t.c, inner);
    let Q: vec3f = pdPick(t.a, t.b, t.c, (inner + 1u) % 3u);
    let O: vec3f = pdPick(t.a, t.b, t.c, (inner + 2u) % 3u);
    let s1: vec3f = O - P;
    let s2: vec3f = Q - O;
    let first: bool = abs(dot(normalize(s1), upc)) >= abs(dot(normalize(s2), upc));
    var U: vec3f = select(s2, s1, first);
    var V: vec3f = select(s1, s2, first);
    if (dot(U, upv) < 0.0) { U = -U; }
    if (dot(V, rt) < 0.0) { V = -V; }
    let M: vec3f = (P + Q) * 0.5;
    let g11: f32 = dot(V, V);
    let g12: f32 = dot(V, U);
    let g22: f32 = dot(U, U);
    let det: f32 = max(g11 * g22 - g12 * g12, 0.0000000001);
    let ra: vec3f = t.a - M;
    let rb: vec3f = t.b - M;
    let rc: vec3f = t.c - M;
    qa = vec2f(select(0.0, 1.0, g22 * dot(ra, V) - g12 * dot(ra, U) > 0.0), select(0.0, 1.0, g11 * dot(ra, U) - g12 * dot(ra, V) > 0.0));
    qb = vec2f(select(0.0, 1.0, g22 * dot(rb, V) - g12 * dot(rb, U) > 0.0), select(0.0, 1.0, g11 * dot(rb, U) - g12 * dot(rb, V) > 0.0));
    qc = vec2f(select(0.0, 1.0, g22 * dot(rc, V) - g12 * dot(rc, U) > 0.0), select(0.0, 1.0, g11 * dot(rc, U) - g12 * dot(rc, V) > 0.0));
    // only the cells whose middle lies on this side of the edge inside (a hair off the middle: one side, never both)
    let mid: vec2f = vec2f((f32(col) + 0.5) / f32(C), (f32(row) + 0.5) / f32(R)) + vec2f(0.000011, 0.000007);
    let w: vec3f = pdBary(mid, qa, qb, qc);
    if (min(w.x, min(w.y, w.z)) < 0.0) { return noTri(i); }
  } else {
    // the base: the most level edge; its left end, its right end, and the far corner above or below it
    let la: f32 = abs(dot(normalize(t.b - t.a), upc));
    let lb: f32 = abs(dot(normalize(t.c - t.b), upc));
    let lc: f32 = abs(dot(normalize(t.a - t.c), upc));
    var j: u32 = 0u;
    if (lb < la && lb <= lc) { j = 1u; } else if (lc < la && lc < lb) { j = 2u; }
    let x0: vec3f = pdPick(t.a, t.b, t.c, j);
    let x1: vec3f = pdPick(t.a, t.b, t.c, (j + 1u) % 3u);
    let x2: vec3f = pdPick(t.a, t.b, t.c, (j + 2u) % 3u);
    i0 = j; i1 = (j + 1u) % 3u; i2 = (j + 2u) % 3u;
    if (dot(x1 - x0, rt) < 0.0) { i0 = (j + 1u) % 3u; i1 = j; }
    below = dot(x2 - (x0 + x1) * 0.5, upv) < 0.0;
  }
  // the four corners of the cell as weights of a, b and c
  let s0: f32 = f32(col) / f32(C);
  let s1c: f32 = f32(col + 1u) / f32(C);
  let t0: f32 = f32(row) / f32(R);
  let t1: f32 = f32(row + 1u) / f32(R);
  var w00: vec3f = vec3f(0.0);
  var w10: vec3f = vec3f(0.0);
  var w11: vec3f = vec3f(0.0);
  var w01: vec3f = vec3f(0.0);
  if (quad) {
    w00 = pdBary(vec2f(s0, t0), qa, qb, qc);
    w10 = pdBary(vec2f(s1c, t0), qa, qb, qc);
    w11 = pdBary(vec2f(s1c, t1), qa, qb, qc);
    w01 = pdBary(vec2f(s0, t1), qa, qb, qc);
  } else {
    // a square drawn together at the far corner: the base at t = 0 (corner above) or t = 1 (corner below)
    let A0: vec3f = pdUnit(i0);
    let A1: vec3f = pdUnit(i1);
    let A2: vec3f = pdUnit(i2);
    let h0: f32 = select(t0, 1.0 - t0, below);
    let h1: f32 = select(t1, 1.0 - t1, below);
    w00 = mix(mix(A0, A1, s0), A2, h0);
    w10 = mix(mix(A0, A1, s1c), A2, h0);
    w11 = mix(mix(A0, A1, s1c), A2, h1);
    w01 = mix(mix(A0, A1, s0), A2, h1);
  }
  // which rims of the face are hard: left, right, bottom, top (bits 1, 2, 4, 8), from the edges of this triangle; a rim
  // that is the other triangle's of the quad takes the one across from it
  var hard: u32 = 0u;
  var known: u32 = 0u;
  for (var m: u32 = 0u; m < 3u; m++) {
    if (((e >> m) & 1u) == 0u) { continue; }
    let ua: vec2f = select(select(qc, qb, m == 1u), qa, m == 0u);
    let ub: vec2f = select(select(qa, qc, m == 1u), qb, m == 0u);
    var side: u32 = 0u;
    if (quad) {
      if (ua.x == ub.x) { side = pdSel(1u, 2u, ua.x > 0.5); } else if (ua.y == ub.y) { side = pdSel(4u, 8u, ua.y > 0.5); }
    } else {
      // the base, and the two edges from its ends to the far corner (edge m runs from corner m to corner m + 1)
      let ea: u32 = m;
      let eb: u32 = (m + 1u) % 3u;
      if ((ea == i0 && eb == i1) || (ea == i1 && eb == i0)) { side = pdSel(4u, 8u, below); }
      else if (ea == i0 || eb == i0) { side = 1u; } else { side = 2u; }
    }
    known = known | side;
    if (((e >> (m + 3u)) & 1u) == 1u) { hard = hard | side; }
  }
  hard = hard | ((((hard & 1u) << 1u) | ((hard & 2u) >> 1u) | ((hard & 4u) << 1u) | ((hard & 8u) >> 1u)) & ~known);
  let onL: bool = col == 0u && (hard & 1u) != 0u;
  let onR: bool = col == C - 1u && (hard & 2u) != 0u;
  let onB: bool = row == 0u && (hard & 4u) != 0u;
  let onT: bool = row == R - 1u && (hard & 8u) != 0u;
  // the two triangles of the cell: 00 10 11 and 00 11 01; a row drawn together into the far corner has one of them
  let shut0: bool = !quad && below && row == 0u;
  let shut1: bool = !quad && !below && row == R - 1u;
  if ((shut0 && !second) || (shut1 && second)) { return noTri(i); }
  var WA: vec3f = w00;
  var WB: vec3f = select(w10, w11, second);
  var WC: vec3f = select(w11, w01, second);
  var edge: u32 = pdSel(3u | pdSel(0u, 8u, onB) | pdSel(0u, 16u, onR), 6u | pdSel(0u, 16u, onT) | pdSel(0u, 32u, onL), second);
  if (shut1) { edge = 7u | pdSel(0u, 8u, onB) | pdSel(0u, 16u, onR) | pdSel(0u, 32u, col == 0u && (hard & 1u) != 0u); }
  if (shut0) { edge = 7u | pdSel(0u, 8u, col == C - 1u && (hard & 2u) != 0u) | pdSel(0u, 16u, onT) | pdSel(0u, 32u, onL); }
  let pa: vec3f = t.a * WA.x + t.b * WA.y + t.c * WA.z;
  var pb: vec3f = t.a * WB.x + t.b * WB.y + t.c * WB.z;
  var pc: vec3f = t.a * WC.x + t.b * WC.y + t.c * WC.z;
  // turned so that it faces the way the face does (as sopMake turns one), with what lies on its corners
  if (dot(cross(pc - pa, pb - pa), n) < 0.0) {
    let sw: vec3f = pb; pb = pc; pc = sw;
    let ws: vec3f = WB; WB = WC; WC = ws;
    edge = (edge & 18u) | ((edge & 1u) << 2u) | ((edge & 4u) >> 2u) | ((edge & 8u) << 2u) | ((edge & 32u) >> 2u);
  }
  if (length(cross(pc - pa, pb - pa)) < 0.0000001) { return noTri(i); }
  let fid: f32 = sopFace(t, p) * f32(R * C) + f32(row * C + col);
  var g: u32 = t.group${any ? ` & ${clear}` : ''};
${set('firstrow', 'row == 0u')}${set('lastrow', 'row == R - 1u')}${set('evenrows', 'row % 2u == 1u')}${set('firstcol', 'col == 0u')}${set('lastcol', 'col == C - 1u')}${set('evencols', 'col % 2u == 1u')}  return Tri(pa, t.obj, pb, t.copy, pc, t.picture,
    normalize(t.na * WA.x + t.nb * WA.y + t.nc * WA.z + vec3f(0.0, 0.0, 0.0000001)), normalize(t.na * WB.x + t.nb * WB.y + t.nc * WB.z + vec3f(0.0, 0.0, 0.0000001)), normalize(t.na * WC.x + t.nb * WC.y + t.nc * WC.z + vec3f(0.0, 0.0, 0.0000001)),
    normalize(t.sa * WA.x + t.sb * WA.y + t.sc * WA.z + vec3f(0.0, 0.0, 0.0000001)), normalize(t.sa * WB.x + t.sb * WB.y + t.sc * WB.z + vec3f(0.0, 0.0, 0.0000001)), normalize(t.sa * WC.x + t.sb * WC.y + t.sc * WC.z + vec3f(0.0, 0.0, 0.0000001)),
    t.ta * WA.x + t.tb * WA.y + t.tc * WA.z, t.ta * WB.x + t.tb * WB.y + t.tc * WB.z, t.ta * WC.x + t.tb * WC.y + t.tc * WC.z,
    t.col, t.look, t.glow, fid, f32(edge), g,
    t.ka * WA.x + t.kb * WA.y + t.kc * WA.z, t.ka * WB.x + t.kb * WB.y + t.kc * WB.z, t.ka * WC.x + t.kb * WC.y + t.kc * WC.z);`;
    },
  },
  many: { mesh: (c) => `  return ${c.trisMany('mesh')} * 2.0 * clamp(floor(${c.u('rows')} + 0.5), 1.0, 64.0) * clamp(floor(${c.u('columns')} + 0.5), 1.0, 64.0);` },
  pick: { mesh: (c) => `  let per: u32 = 2u * u32(clamp(${c.u('rows')}, 1.0, 64.0) + 0.5) * u32(clamp(${c.u('columns')}, 1.0, 64.0) + 0.5);
  return ${c.trisPick('mesh')}(u) * per + min(u32(fract(u * 7919.0) * f32(per)), per - 1u);` },
};

export const POLY_DIVIDE_LIBS = { pdkit: PDKIT };
