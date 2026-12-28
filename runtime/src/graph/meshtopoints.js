// bbops live — points from a mesh and from a volume, worked out in the kernel of whoever reads them (no cook).
//
// Mesh to Points puts a point on every face, every corner of a face or every edge of a mesh of the SOP layer, with the
// normal, the colour, the number of the face and its groups. A quad (two triangles) is one face: of its two triangles
// only one gives the point of the middle, and its four corners come once (the triangle whose far corner lies on the
// right of the edge inside, seen along that edge from its lower end: both triangles see the same edge, the far corners
// lie on either side). An edge between two faces of a closed mesh is given by the face that runs along it from its lower
// end to its higher end: the other one runs the other way.
//
// Volume to Points tries places in a box and keeps those inside the volume, or moves them onto its surface along the
// way the distance grows: points in the shape, or on its skin, live as the volume changes.

import { UNIT } from './box.js';

// A colour in linear light as the graph has colours, a part at a time (WebGL2 compares no vectors).
const toScreen = (v) => `vec3f(${['x', 'y', 'z'].map((k) => `select(${v}.${k} * 12.92, 1.055 * pow(max(${v}.${k}, 0.0), 1.0 / 2.4) - 0.055, ${v}.${k} > 0.0031308)`).join(', ')})`;
const PER = { faces: 1, corners: 3, edges: 3 };

// Is a before b (x, then y, then z)? Both triangles of an edge ask it of the same two corners.
const LOWER = `fn mpLower(a: vec3f, b: vec3f) -> bool {
  if (a.x != b.x) { return a.x < b.x; }
  if (a.y != b.y) { return a.y < b.y; }
  return a.z < b.z;
}
// Of a quad, the triangle that speaks for the face: the corner opposite the edge inside lies on the right of that edge
// seen from its lower end. u: the edge bits (7 when the triangle is a face of its own); 3u when it does not speak.
fn mpInner(t: Tri) -> u32 {
  let u: u32 = u32(t.edge + 0.5) & 7u;
  if (u == 6u) { return 0u; } // a-b is inside
  if (u == 5u) { return 1u; } // b-c
  if (u == 3u) { return 2u; } // c-a
  return 3u;
}
fn mpSpeaks(t: Tri) -> bool {
  let e: u32 = mpInner(t);
  if (e == 3u) { return true; }
  var p: vec3f = select(select(t.c, t.b, e == 1u), t.a, e == 0u);
  var q: vec3f = select(select(t.a, t.c, e == 1u), t.b, e == 0u);
  let o: vec3f = select(select(t.b, t.a, e == 1u), t.c, e == 0u);
  if (mpLower(q, p)) { let s: vec3f = p; p = q; q = s; }
  let n: vec3f = cross(t.c - t.a, t.b - t.a);
  return dot(cross(n, q - p), o - (p + q) * 0.5) > 0.0;
}
`;

const SOP = { sop: true, rule: 'verb', added: '2026-12-28', topics: ['3D', 'Particles'] };

export const meshToPoints = {
  ...SOP, group: 'Points', title: 'Mesh to Points',
  also: ['Points from mesh', 'Vertices', 'Mesh vertices', 'Face centres', 'Face centers', 'Primitive centres', 'Edge points', 'Add points', 'Convert mesh', 'Points on corners'],
  help: 'A point on every face, every corner or every edge of a mesh, live: with the normal there, the colour of the mesh, and the number of the face and its groups as @face and @group (for a Point Code, a Point Value or a Falloff by name). ' +
    '"faces": the middle of every face (a quad is one face). "corners": every corner of every face, once per face (a corner that four faces share gives four points, as the vertices of a mesh do). "edges": the middle of every edge, once on a closed mesh (on an open border about half of them). ' +
    'Put a Copy to Points behind it to stand something on every face or corner, or a Render Points to see them. For points spread over the surface, Scatter on Surface.',
  uses: ['a small sphere on every corner of a low-poly title, as a lattice', 'sparks that start from the middle of every panel of a Poly Extrude'],
  in: [{ name: 'mesh', type: 'mesh', help: 'the mesh: a Shape 3D, an Extrude, a Poly Extrude, any mesh node' }],
  types: { out: 'points' },
  params: {
    on: { v: 'faces', choice: ['faces', 'corners', 'edges'], fixed: true, help: 'where the points go: the middle of every face, every corner of every face, or the middle of every edge' },
    size: { v: 3, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels' },
    colours: { v: 'mesh', choice: ['mesh', 'own'], help: '"mesh": the colour of the mesh there, "own": "colour" for all' },
    colour: { v: [1.0, 1.0, 1.0], help: 'for "own": the colour of every point; for "mesh": times this' },
  },
  names: () => ['face', 'group'],
  after: ['copytopoints', 'renderpoints', 'pointcode'],
  icon: '<path d="M4 18 12 5l8 13z"/><circle cx="12" cy="5" r="1.6"/><circle cx="4" cy="18" r="1.6"/><circle cx="20" cy="18" r="1.6"/><circle cx="12" cy="13.5" r="1.2"/>',
  count: (get, input) => input('mesh') * (PER[get('on')] || 1),
  out: {
    out: (c) => {
      c.lib('sopkit'); c.lib('mppoints');
      const on = c.choice('on'), K = PER[on] || 1;
      const where = on === 'faces' ? `  let keep: bool = mpSpeaks(t);
  let pos: vec3f = sopMid(t);
  let nrm: vec3f = sopNormal(t);
  let lin: vec3f = t.col.rgb * (t.ka.rgb + t.kb.rgb + t.kc.rgb) / 3.0;
` : on === 'corners' ? `  // the triangle that speaks for its face gives its three corners, the other only the one across the edge inside
  let e: u32 = mpInner(t);
  let keep: bool = mpSpeaks(t) || (e == 0u && j == 2u) || (e == 1u && j == 0u) || (e == 2u && j == 1u);
  let pos: vec3f = select(select(t.c, t.b, j == 1u), t.a, j == 0u);
  let nrm: vec3f = select(select(t.nc, t.nb, j == 1u), t.na, j == 0u);
  let lin: vec3f = t.col.rgb * select(select(t.kc.rgb, t.kb.rgb, j == 1u), t.ka.rgb, j == 0u);
` : `  // edge j (a-b, b-c, c-a): if it is an outer one, and this face runs along it from its lower end
  let u: u32 = u32(t.edge + 0.5);
  let p0: vec3f = select(select(t.c, t.b, j == 1u), t.a, j == 0u);
  let p1: vec3f = select(select(t.a, t.c, j == 1u), t.b, j == 0u);
  let keep: bool = ((u >> j) & 1u) == 1u && mpLower(p0, p1);
  let pos: vec3f = (p0 + p1) * 0.5;
  let nrm: vec3f = sopNormal(t);
  let lin: vec3f = t.col.rgb * (t.ka.rgb + t.kb.rgb + t.kc.rgb) / 3.0;
`;
      return `  let p: u32 = i / ${K}u;
  let j: u32 = i - p * ${K}u;
  let t: Tri = ${c.tris('mesh')}(p);
${where}  let col: vec3f = ${c.choice('colours') === 'own' ? c.u('colour') : `${toScreen('max(lin, vec3f(0.0))')} * ${c.u('colour')}`};
  var q: Point = mkPoint(pos, 0.0, vec3f(0.0), 0.0, vec4f(col, 1.0), select(0.0, ${c.u('size')}, keep && t.obj > 0.5), 0.0, f32(i), t.obj);
  q.nrm = nrm;
  q.${c.slot('face')} = sopFace(t, p);
  q.${c.slot('group')} = f32(t.group);
  return q;`;
    },
  },
};

export const volumeToPoints = {
  group: 'Points', title: 'Volume to Points', rule: 'verb', added: '2026-12-28', topics: ['3D', 'Particles'],
  also: ['Points in volume', 'Scatter in volume', 'Fill with points', 'Points on surface of volume', 'Volume scatter', 'Points from SDF', 'Points on skin'],
  help: 'Points in a volume, or on its surface, live: as many tries as "count" in a box (tab Box), and those inside the shape are kept ("inside"), or every try is moved onto the surface along the way the distance grows ("surface", with the normal there). ' +
    'With the colour of the volume where it has one. For a Points block that starts from the shape, sand that fills a letter, dust on the skin of a rock. When the volume moves or changes, the points follow at once.',
  uses: ['a Text as a volume filled with grains that a Points block lets fall', 'sparks on the skin of a moving shape, with its normal for a Copy to Points'],
  in: [{ name: 'volume', type: 'volume', help: 'the volume: a Shape 3D, an Extrude, a Volume Combine, any volume' }],
  types: { out: 'points' },
  params: {
    count: { v: 4000, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'how many points try a place (inside: about the part of the box the shape fills is kept)' },
    on: { v: 'inside', choice: ['inside', 'surface'], help: '"inside": the tries inside the shape, "surface": every try moved onto the surface (a try far from it lands where the surface is nearest)' },
    shell: { when: { on: ['surface'] }, v: 100, min: 0.1, max: 400, soft: [1, 100], late: true, help: 'for "surface": only tries nearer to the surface than this, in % of the canvas height (smaller: more even over a shape that fills little of its box)' },
    size: { v: 2, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels' },
    colours: { v: 'volume', choice: ['volume', 'own'], help: '"volume": the colour of the volume there (white without one), "own": "colour" for all' },
    colour: { v: [1.0, 1.0, 1.0], help: 'for "own": the colour of every point; for "volume": times this' },
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other places' },
    x: { tab: 'Box', v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle of the box the points are tried in, in % of the width of the canvas' },
    y: { tab: 'Box', v: 50, min: -100, max: 200, soft: [0, 100], help: 'its middle, in % of the height' },
    z: { tab: 'Box', v: 0, min: -200, max: 200, soft: [-50, 50], help: 'how far towards you, in % of the height' },
    width: { tab: 'Box', v: 100, min: 1, max: 400, soft: [10, 200], help: 'how wide the box is, in % of the canvas height: as small as the shape makes the most of the tries' },
    height: { tab: 'Box', v: 100, min: 1, max: 400, soft: [10, 200], help: 'how tall' },
    depth: { tab: 'Box', v: 100, min: 1, max: 400, soft: [10, 200], help: 'how deep' },
  },
  after: ['renderpoints', 'copytopoints', 'pointsbegin'],
  icon: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="10" r="1"/><circle cx="11" cy="15" r="1"/><circle cx="16" cy="15" r="1"/>',
  count: (get) => Math.max(1, Math.round(get('count'))),
  out: {
    out: (c) => {
      const sdf = c.vol('volume'), col = c.tinted('volume') ? c.vol('volume', 'color') : null, surface = c.choice('on') === 'surface';
      return `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 149u;
  let unit: f32 = ${UNIT};
  let mid: vec3f = vec3f(U.grid.x * ${c.u('x')} * 0.01, U.grid.y * ${c.u('y')} * 0.01, ${c.u('z')} * unit);
  var pos: vec3f = mid + (vec3f(rnd(i, s, 71u), rnd(i, s, 72u), rnd(i, s, 73u)) - vec3f(0.5)) * vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * unit;
  let d: f32 = ${sdf}(pos).x;
  // the way the distance grows: its normal
  let h: f32 = 0.5 * unit;
  let g: vec3f = vec3f(${sdf}(pos + vec3f(h, 0.0, 0.0)).x - ${sdf}(pos - vec3f(h, 0.0, 0.0)).x, ${sdf}(pos + vec3f(0.0, h, 0.0)).x - ${sdf}(pos - vec3f(0.0, h, 0.0)).x, ${sdf}(pos + vec3f(0.0, 0.0, h)).x - ${sdf}(pos - vec3f(0.0, 0.0, h)).x);
  let nrm: vec3f = g / max(length(g), 0.0000001);
${surface ? `  var keep: bool = abs(d) < ${c.u('shell')} * unit && length(g) > 0.0;
  pos = pos - nrm * d;
  // (a second step, for a distance that is only nearly one)
  let d2: f32 = ${sdf}(pos).x;
  pos = pos - nrm * d2;
  keep = keep && abs(${sdf}(pos).x) < unit;
` : '  let keep: bool = d < 0.0;\n'}  let tint: vec3f = ${col ? `${col}(pos).rgb` : 'vec3f(1.0)'};
  let shown: vec3f = ${c.choice('colours') === 'own' ? c.u('colour') : `tint * ${c.u('colour')}`};
  var q: Point = mkPoint(pos, 0.0, vec3f(0.0), 0.0, vec4f(shown, 1.0), select(0.0, ${c.u('size')}, keep), 0.0, f32(i), 0.0);
  q.nrm = nrm;
  return q;`;
    },
  },
};

export const MESH_TO_POINTS_LIBS = { mppoints: LOWER };
