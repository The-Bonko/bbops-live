// bbops live — points on a mesh, and a mesh on points.
//
// Scatter on Surface puts points on the triangles of a mesh: each triangle as likely as it is large (the added-up areas
// that Mesh In keeps, core/meshtris.js), and then a place in it. A point carries the normal of the surface where it lies
// and its colour. A field ("density") says where more and where fewer fall; it is read where the point lies, seen from
// above, from the front, or by the uv of the model.
//
// Copy to Points puts a mesh on every point: its triangles once for each point, moved there, turned up along the normal
// of the point when asked, as large as the point when asked, and tinted by its colour. It is a mesh again, so a Render
// Mesh draws all of them at once (instancing: the triangles are kept once, the copies are worked out as they are drawn),
// an Object Pick feels them and a Scatter on Surface can scatter on them.

// A colour in linear light (of a material) as the graph has colours, a part at a time (WebGL2 compares no vectors).
const toScreen = (v) => `vec3f(${['x', 'y', 'z'].map((k) => `select(${v}.${k} * 12.92, 1.055 * pow(${v}.${k}, 1.0 / 2.4) - 0.055, ${v}.${k} > 0.0031308)`).join(', ')})`;

export const scatterOnSurface = {
  group: 'Points', title: 'Scatter on Surface', added: '2026-12-27',
  also: ['Scatter on mesh', 'Points on surface', 'Surface points', 'Distribute', 'Spread on model', 'Grass', 'Foliage', 'Trees on terrain', 'Sample surface'],
  help: 'Spreads points over the surface of a mesh: as many on a part as it is large, each with the normal of the surface where it lies and its colour. ' +
    'Wire a field into "density" for many where it is 1 and none where it is 0, read where the point lies: seen from above (map "top": x and depth of the world on the canvas), from the front, or by the uv of the model. ' +
    '"up" keeps only the places that face up (1: only flat ground), for grass and trees on the land and not on walls. Put a Copy to Points behind it to stand a model on every point.',
  uses: ['trees and rocks spread over a low-poly island, more where a Noise says so and only on the flat parts', 'sparks or dust that start on the skin of a model'],
  in: [
    { name: 'mesh', type: 'mesh', help: 'the surface: the "mesh" of a Mesh In' },
    { name: 'density', type: 'mono', label: 'mask', help: 'where more fall: 1 as many as "count" gives, 0 none. Read where each point lies, by "map"' },
  ],
  types: { out: 'points' },
  params: {
    count: { v: 2000, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'how many points try a place on the surface' },
    size: { v: 3, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels' },
    colours: { v: 'surface', choice: ['surface', 'own'], help: '"surface": the colour of the material where it lies, "own": "colour" for all' },
    colour: { v: [1.0, 1.0, 1.0], help: 'for "own": the colour of every point; for "surface": times this' },
    map: { v: 'top', choice: ['top', 'front', 'uv'], help: 'where "density" is read: "top" as if seen from above (the canvas is the ground, its top is far away), "front" where the point is on the canvas, "uv" by the uv of the model (the picture of its material)' },
    up: { v: 0, min: 0, max: 1, help: 'only where the surface faces up: 0 everywhere, 0.7 not on slopes steeper than about 45 degrees, 1 only flat ground' },
    on: { v: '', text: true, line: true, help: 'only on this object of the model, or this group of the file (its name as in the file, not upper or lower case); empty is all of it' },
    from: { v: 1, hidden: true }, to: { v: 1000000, hidden: true }, // the numbers of the objects "on" stands for: filled in by the runtime (core/meshes.js)
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other places' },
  },
  topics: ['3D', 'Particles'],
  after: ['copytopoints', 'renderpoints', 'litpoints'],
  icon: '<path d="M3 17l6-7 4 4 3-3 5 6z"/><circle cx="8" cy="7" r="1"/><circle cx="14" cy="9" r="1"/><circle cx="18" cy="6" r="1"/><circle cx="11" cy="4" r="1"/>',
  count: (get) => Math.max(1, Math.round(get('count'))),
  out: {
    out: (c) => {
      const tri = c.tris('mesh'), pick = c.trisPick('mesh');
      const at = { top: 'vec2f(pos.x, U.grid.y * 0.5 + pos.z)', front: 'pos.xy', uv: '(t.ta * w + t.tb * r1 + t.tc * r2) * U.grid' }[c.choice('map')];
      return `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 131u;
  let t: Tri = ${tri}(${pick}(rnd(i, s, 41u)));
  var r1: f32 = rnd(i, s, 42u);
  var r2: f32 = rnd(i, s, 43u);
  if (r1 + r2 > 1.0) { r1 = 1.0 - r1; r2 = 1.0 - r2; }
  let w: f32 = 1.0 - r1 - r2;
  let pos: vec3f = t.a * w + t.b * r1 + t.c * r2;
  let n: vec3f = normalize(t.na * w + t.nb * r1 + t.nc * r2 + vec3f(0.0, 0.0, 0.0000001));
  var keep: bool = t.obj > 0.5 && (${c.u('up')} <= 0.0 || -n.y >= ${c.u('up')}) && t.obj >= ${c.u('from')} - 0.5 && t.obj <= ${c.u('to')} + 0.5;
${c.wired('density') ? `  keep = keep && ${c.in('density', at)}.x > rnd(i, s, 44u);
` : ''}  let lit: vec3f = max(t.col.rgb, vec3f(0.0));
  let col: vec3f = ${c.choice('colours') === 'own' ? c.u('colour') : `${toScreen('lit')} * ${c.u('colour')}`};
  var q: Point = mkPoint(pos, 0.0, vec3f(0.0), 0.0, vec4f(col, 1.0), select(0.0, ${c.u('size')}, keep), 0.0, f32(i), t.obj);
  q.nrm = n;
  return q;`;
    },
  },
};

// A turn as three columns: where x, y and z of the model go (y is downwards, so the up of a model is -y).
const UPRIGHT = `fn meshBy(v: vec3f, x: vec3f, y: vec3f, z: vec3f) -> vec3f { return x * v.x + y * v.y + z * v.z; }
`;

// How copy k (on point p) lies: its three axes sx, ay, sz and how large it is (big).
const frame = (c) => `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 137u;
  let ang: f32 = radians(${c.u('spin')}) * (rnd(k, s, 51u) * 2.0 - 1.0);
${c.choice('align') === 'normal' ? `  // its up along the normal of the point, and its own x and z across it
  let up: vec3f = normalize(p.nrm + vec3f(0.0, -0.0000001, 0.0));
  let other: vec3f = select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 0.0, 1.0), abs(up.x) > 0.9);
  let ax: vec3f = normalize(cross(other, up));
  let az: vec3f = cross(ax, up);
  let ay: vec3f = -up;` : `  let ax: vec3f = vec3f(1.0, 0.0, 0.0);
  let ay: vec3f = vec3f(0.0, 1.0, 0.0);
  let az: vec3f = vec3f(0.0, 0.0, 1.0);`}
  // and turned around that up by "spin"
  let sx: vec3f = ax * cos(ang) - az * sin(ang);
  let sz: vec3f = ax * sin(ang) + az * cos(ang);
  let big: f32 = max(${c.u('scale')}, 0.0)${c.choice('bysize') === 'yes' ? ` * p.size / max(${c.u('base')}, 0.0001)` : ''};
`;

export const copyToPoints = {
  group: 'Points', title: 'Copy to Points', added: '2026-12-27',
  also: ['Instance', 'Instancing', 'Copy mesh', 'Clone mesh', 'Mesh on points', 'Scatter models', 'Forest', 'Duplicate on points', 'Copy stamp', 'Points on points', 'Copy points', 'Duplicate a pattern', 'Repeat pattern', 'Pattern on points'],
  help: 'Puts the mesh on every point: its triangles once for each point, moved to the point. The mesh is taken as it lies around the middle of the canvas (a Mesh In at x 50, y 50, z 0), so make it there and as large as one copy should be. ' +
    '"align" "normal" stands its up along the normal of the point (out of a Scatter on Surface: upright on the ground, straight out of a wall), "upright" keeps it standing as it is. "spin" turns every copy around its up by a different amount. ' +
    '"by size" makes a copy as large as its point ("base" pixels is the size as made), and "tint" colours it by the colour of the point. It is one mesh again: a Render Mesh draws all copies at once. An Object Pick feels them all as one, or with "copies" "each" every copy by itself. ' +
    'Points into "shape" instead of a mesh are copied the same way: the pattern on every point, out of "points" (a ring of a Point Pattern on every point of a grid), each copy turned, scaled and tinted as a mesh would be, with its number as @copy for a Point Code or a Point Value. Then the mesh is left out.',
  uses: ['a forest of low-poly trees on the points of a Scatter on Surface on an island', 'a crowd of small models that a simulation of points moves around'],
  in: [
    { name: 'mesh', type: 'mesh', help: 'what is copied: the "mesh" of a Mesh In, around the middle of the canvas' },
    { name: 'points', type: 'points', help: 'where it goes: a Scatter on Surface, a Point Pattern, a simulation' },
    { name: 'shape', type: 'points', aside: true, help: 'optional: points to copy instead of a mesh (a pattern around the middle of the canvas), out of "points"' },
  ],
  types: { mesh: 'mesh', points: 'points' },
  outs: { points: { help: 'the points of "shape" on every point: as many as both counts times each other' } },
  onAsk: ['points'], // (made only when something reads it)
  names: () => ['copy'],
  params: {
    scale: { v: 1, min: 0, max: 20, soft: [0, 4], help: 'how large every copy is, against the mesh as it comes in' },
    align: { v: 'normal', choice: ['normal', 'upright'], help: '"normal": its up along the normal of the point, "upright": standing as it is' },
    spin: { v: 180, min: 0, max: 180, help: 'how far each copy turns around its up, at random, in degrees either way' },
    bysize: { v: 'no', choice: ['no', 'yes'], help: '"yes": a copy is as large as its point, a point of "base" pixels giving the mesh as made' },
    base: { show: { bysize: ['yes'] }, v: 3, min: 0.1, max: 100, px: true, help: 'for "by size": the radius of a point, in pixels, that gives a copy as large as the mesh' },
    tint: { v: 0, min: 0, max: 1, help: 'how much the colour of the point colours the copy: 0 not, 1 fully' },
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, another spin' },
  },
  topics: ['3D', 'Particles'],
  after: ['rendermesh', 'objectpick'],
  icon: '<path d="M7 3l3 5H4z"/><path d="M17 3l3 5h-6z"/><path d="M12 13l3 5H9z"/><circle cx="7" cy="11" r="1"/><circle cx="17" cy="11" r="1"/><circle cx="12" cy="21" r="1"/>',
  count: (get, input) => (input('shape') ? input('shape') : input('mesh')) * input('points'), // (with points in "shape" those are copied)
  out: {
    mesh: (c) => {
      c.lib('notri'); c.lib('meshby');
      const pts = c.pts('points'), tri = c.tris('mesh');
      if (c.wired('shape')) return '  return noTri(i);'; // (points in "shape": those are copied, the mesh is left out)
      return `  let n: u32 = max(u32(${c.trisMany('mesh')} + 0.5), 1u);
  let k: u32 = i / n;
${c.cookedIn('mesh') ? `  if (k >= ${c.many('points')}) { return noTri(i); } // (a cooked mesh holds fewer triangles than its room: no copies past the last point)
` : ''}  let p: Point = ${pts}(k);
  if (p.size <= 0.0 || p.life < 0.0) { return noTri(i); }
  var t: Tri = ${tri}(i - k * n);
${frame(c)}  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  t.a = p.pos + meshBy((t.a - mid) * big, sx, ay, sz);
  t.b = p.pos + meshBy((t.b - mid) * big, sx, ay, sz);
  t.c = p.pos + meshBy((t.c - mid) * big, sx, ay, sz);
  t.copy = f32(k) + 1.0; // (its number, for an Object Pick that feels every copy by itself)
  t.na = meshBy(t.na, sx, ay, sz); t.nb = meshBy(t.nb, sx, ay, sz); t.nc = meshBy(t.nc, sx, ay, sz);
  t.sa = meshBy(t.sa, sx, ay, sz); t.sb = meshBy(t.sb, sx, ay, sz); t.sc = meshBy(t.sc, sx, ay, sz);
  let lin: vec3f = pow(max(p.col.rgb, vec3f(0.0)), vec3f(2.2));
  t.col = vec4f(mix(t.col.rgb, t.col.rgb * lin, clamp(${c.u('tint')}, 0.0, 1.0)), t.col.a);
  return t;`;
    },
    points: (c) => {
      c.lib('meshby');
      if (!c.wired('shape')) return '  return mkPoint(vec3f(0.0), 0.0, vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, 0.0, 0.0);';
      return `  let n: u32 = max(${c.many('shape')}, 1u);
  let k: u32 = i / n;
  let p: Point = ${c.pts('points')}(k);
  var q: Point = ${c.pts('shape')}(i - k * n);
${frame(c).replace('  let up: vec3f = normalize(p.nrm + vec3f(0.0, -0.0000001, 0.0));', '  let up: vec3f = select(vec3f(0.0, -1.0, 0.0), normalize(p.nrm + vec3f(0.0, -0.0000001, 0.0)), length(p.nrm) > 0.001);').replace(/let ax: vec3f = normalize\(cross\(other, up\)\);\n  let az: vec3f = cross\(ax, up\);/, 'var ax: vec3f = normalize(cross(other, up));\n  var az: vec3f = cross(ax, up);\n  if (length(p.nrm) <= 0.001) { ax = vec3f(1.0, 0.0, 0.0); az = vec3f(0.0, 0.0, 1.0); } // (a point without a normal: upright)')}  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  // the pattern turned in the plane of the canvas by the turn of the point it goes on
  let off: vec3f = q.pos - mid;
  let ct: f32 = cos(p.turn);
  let st: f32 = sin(p.turn);
  q.pos = p.pos + meshBy(vec3f(off.x * ct - off.y * st, off.x * st + off.y * ct, off.z) * big, sx, ay, sz);
  q.vel = meshBy(q.vel, sx, ay, sz) * big;
  q.nrm = meshBy(q.nrm, sx, ay, sz);
  q.home = p.pos + meshBy((q.home - mid) * big, sx, ay, sz);
  if (p.size <= 0.0 || p.life < 0.0) { q.size = 0.0; } else { q.size = q.size * big; }
  q.turn = q.turn + p.turn;
  q.col = vec4f(mix(q.col.rgb, q.col.rgb * p.col.rgb, clamp(${c.u('tint')}, 0.0, 1.0)), q.col.a);
  q.${c.slot('copy')} = f32(k); // (which copy, from 0: for a Point Code, a Point Value)
  return q;`;
    },
  },
  // Scattering on the copies: which copy (as likely as any other), and then a triangle of the mesh in it.
  pick: {
    mesh: (c) => `  let n: u32 = max(u32(${c.trisMany('mesh')} + 0.5), 1u);
  let many: f32 = f32(${c.many('points')});
  let k: f32 = min(floor(u * many), many - 1.0);
  return u32(k) * n + ${c.trisPick('mesh')}(fract(u * many));`,
  },
  many: { mesh: (c) => `  return ${c.trisMany('mesh')} * f32(${c.many('points')});` },
  // Where the objects stand in copy q.z (from 1; 0 is the first copy): where they stand in the mesh, moved as that copy is.
  place: {
    mesh: (c) => {
      c.lib('meshby');
      return `  let inner: vec4f = ${c.trisPlace('mesh')}(vec4f(q.xy, 0.0, 0.0));
  let k: u32 = u32(max(q.z - 1.0, 0.0) + 0.5);
  if (inner.w < 0.5 || f32(k) >= f32(${c.many('points')})) { return vec4f(0.0); }
  let p: Point = ${c.pts('points')}(k);
  if (p.size <= 0.0 || p.life < 0.0) { return vec4f(0.0); }
${frame(c)}  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  return vec4f(p.pos + meshBy((inner.xyz - mid) * big, sx, ay, sz), 1.0);`;
    },
  },
};

export const MESH_POINT_LIBS = { meshby: UPRIGHT };
