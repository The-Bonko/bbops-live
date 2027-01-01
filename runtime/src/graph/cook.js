// bbops live — the cooked tier of the SOP layer (plan/sop-layer-28-dec-2026.md, CONCEPT.md "Geometry"): Boolean, Bevel
// Extrude, Revolve, Sweep and Smooth. What these do cannot be a sum per triangle on the GPU, so they are cooked in a worker
// in plain code (core/cooks.js, core/cookworker.js, core/cookgeo.js; Manifold for the boolean), each time one of their
// numbers or what comes in changes. The result is written into a grid of the node ("cook_<node>", COOK_CELLS texels per
// triangle, core/cookgeo.js says which), and its output "mesh" reads that grid as Mesh In reads its file: a mesh like any
// other, for Render Mesh and every live node after it. The one before stays drawn while the next one cooks.
//
// What comes in: curves (exact, from an SVG In, a Trace of a Text, any Curves node), worked out in plain code as they are
// (curves/run.js), and meshes. A mesh from another cooked node is taken as it is; one from a live node (a Shape 3D, a
// Poly Extrude) is drawn once into a grid of its own ("bake_<node>_<input>") and read back: a still copy, made again
// when a number of that chain changes, not at every frame (the node says so).

import { UNIT } from './box.js';
import { MATERIALS } from './volume.js';
import { COOK_CELLS, COOK_ACROSS, FIELD_ACROSS, bakeLayout, slimOf, FULL } from '../core/cookgeo.js';
import { triCount } from './mesh.js';
import { madeParams } from './groups.js';

import { toLight } from '../core/colour.js';
const COOK = { sop: true, cook: true, rule: 'verb', added: '2026-12-28', topics: ['3D'], group: 'Points' };
const MESH = (name, help) => ({ name, type: 'mesh', help });
const CURVES = (name, help) => ({ name, type: 'curves', help });
const MOST = { tab: 'Advanced', v: 'target', choice: ['target', '16384', '65536', '262144', '1048576'], help: 'how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so' };
const HARD = (v) => ({ v, min: 0, max: 180, soft: [5, 90], help: 'edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge' });
// The look of a shape that a cook makes (in the wire: colour per triangle, rough and metal).
const LOOK = {
  colour: { tab: 'Material', v: [0.85, 0.85, 0.85], help: 'its colour' },
  material: { tab: 'Material', v: 'none', choice: ['none', ...Object.keys(MATERIALS), 'own'], help: 'what it is made of: the highlight of clay, soft plastic, chrome or glass for a Shade behind the Render Mesh. "own" gives it sliders of its own' },
  rough: { tab: 'Material', when: { material: ['own'] }, v: 0.4, min: 0.05, max: 1, help: 'for "own": how wide its highlight is: low is polished, high is dull' },
  metal: { tab: 'Material', when: { material: ['own'] }, v: 0, min: 0, max: 1, help: 'for "own": how much of a metal it is' },
};
// The look as the cook takes it: a colour in linear light, rough and metal.
export function lookOf(p) {
  const m = p.material, own = m === 'own', c = Array.isArray(p.colour) ? p.colour : [0.85, 0.85, 0.85];
  return { col: [...c.map(toLight), 1], look: own ? [Math.min(Math.max(p.rough, 0.05), 1), Math.min(Math.max(p.metal, 0), 1)] : MATERIALS[m] ? [MATERIALS[m][1], MATERIALS[m][2]] : [0.5, 0] };
}

// The output "mesh" of a cooked node: the triangles in its grid. Slot 0 holds how many there are.
const cookedMesh = (c, grid = null) => {
  c.lib('notri');
  const g = grid || c.cooked(triCount(c.choice('triangles'), c.level)), T = (k) => `${g}Raw(at + vec2i(${k}, 0))`;
  const unpack = UNPACK;
  return `  let head: vec4f = ${g}Raw(vec2i(0, 0));
  if (f32(i) >= head.x) { return noTri(i); }
  let j: u32 = i + 1u;
  let at: vec2i = vec2i(i32(j % ${COOK_ACROSS}u) * ${COOK_CELLS}, i32(j / ${COOK_ACROSS}u));
  let t0: vec4f = ${T(0)};
  let t1: vec4f = ${T(1)};
  let t2: vec4f = ${T(2)};
  let t3: vec4f = ${T(3)};
  let t4: vec4f = ${T(4)};
  let t5: vec4f = ${T(5)};
  let t6: vec4f = ${T(6)};
  let t7: vec4f = ${T(7)};
  let t8: vec4f = ${T(8)};
  let t9: vec4f = ${T(9)};
  if (t9.w < 0.5) { return noTri(i); }
  // (in % of the height of the canvas from its middle, as the cook made it)
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  let unit: f32 = ${UNIT};
  return Tri(mid + t0.xyz * unit, 1.0, mid + t1.xyz * unit, 0.0, mid + t2.xyz * unit, -1.0, octDir(t3.xy), octDir(t3.zw), octDir(t4.xy), octDir(t4.zw), octDir(t5.xy), octDir(t5.zw),
    t6.xy, t6.zw, t7.xy, t8, vec4f(t7.z, t7.w, -1.0, 1.0), vec4f(0.0, 0.0, 0.0, -1.0), t0.w, t1.w, u32(t2.w + 0.5), ${unpack('t9.x')}, ${unpack('t9.y')}, ${unpack('t9.z')});`;
};
// The output "mesh" of a smart bake (smartbake.js): the triangles in its grid once they are baked (the head says so in
// its second number), and until then the mesh that comes in, as it is.
// (its grid is as wide as its triangles are: one texel for a table, four and up for a bake that is only drawn, slimOf)
const layOf = (c) => bakeLayout(c.choice('mode'), c.choice('keeps'));
const bakeGrid = (c) => c.cooked(Math.max(1, c.roomIn('mesh')), layOf(c).cells);
const UNPACK = (v) => `vec4f(floor(${v} / 65536.0), floor(${v} / 256.0) - floor(${v} / 65536.0) * 256.0, ${v} - floor(${v} / 256.0) * 256.0, 255.0) / 255.0`;
export const bakedMesh = (c) => {
  c.lib('notri');
  const g = bakeGrid(c), lay = layOf(c);
  // (a table of real triangles, "slots": the triangle of the live chain that stands at place i of the table)
  if (c.choice('mode') === 'slots') return `  let head: vec4f = ${g}Raw(vec2i(0, 0));
  if (head.y < 0.5) { return ${c.tris('mesh')}(i); }
  if (f32(i) >= head.x) { return noTri(i); }
  let j: u32 = i + 1u;
  return ${c.tris('mesh')}(u32(${g}Raw(vec2i(i32(j % ${COOK_ACROSS}u), i32(j / ${COOK_ACROSS}u))).x + 0.5));`;
  if (!lay.at) return cookedMesh(c, g).replace('  if (f32(i) >= head.x) { return noTri(i); }', `  if (head.y < 0.5) { return ${c.tris('mesh')}(i); }\n  if (f32(i) >= head.x) { return noTri(i); }`);
  return slimMesh(c, g, lay, `${c.tris('mesh')}(i)`);
};
// The triangles of a grid in a layout of slimOf: what it holds, and for the rest what a triangle has when nobody said
// otherwise (its own face, three outer edges, no group, white corners, no picture: what nothing that takes it reads).
// live: what to give while the grid is not filled (a bake); a frozen mesh has none.
export const slimMesh = (c, g, lay, live = '') => {
  c.lib('notri');
  const F = (name, or) => { const f = lay.at[name]; return f ? `t${f[0]}.${'xyzw'.slice(f[1], f[1] + f[2])}` : or; };
  const oct = (name, other) => (lay.at[name] ? `octDir(${F(name)})` : lay.at[other] ? `octDir(${F(other)})` : 'vec3f(0.0, 0.0, 1.0)');
  const k = (name) => (lay.at[name] ? UNPACK(F(name)) : 'vec4f(1.0)');
  return `  let head: vec4f = ${g}Raw(vec2i(0, 0));
${live ? `  if (head.y < 0.5) { return ${live}; }\n` : ''}  if (f32(i) >= head.x) { return noTri(i); }
  let j: u32 = i + 1u;
  let at: vec2i = vec2i(i32(j % ${COOK_ACROSS}u) * ${lay.cells}, i32(j / ${COOK_ACROSS}u));
${Array.from({ length: lay.cells }, (_, q) => `  let t${q}: vec4f = ${g}Raw(at + vec2i(${q}, 0));\n`).join('')}  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  let unit: f32 = ${UNIT};
  return Tri(mid + ${F('a')} * unit, ${F('obj', '1.0')}, mid + ${F('b')} * unit, 0.0, mid + ${F('c')} * unit, ${F('picture', '-1.0')}, ${oct('na', 'sa')}, ${oct('nb', 'sb')}, ${oct('nc', 'sc')}, ${oct('sa', 'na')}, ${oct('sb', 'nb')}, ${oct('sc', 'nc')},
    ${F('ta', 'vec2f(0.0)')}, ${F('tb', 'vec2f(0.0)')}, ${F('tc', 'vec2f(0.0)')}, ${F('col')}, vec4f(${F('rough')}, ${F('metal')}, ${F('lookz', '-1.0')}, ${F('lookw', '1.0')}), ${F('glow', 'vec4f(0.0, 0.0, 0.0, -1.0)')}, ${F('face', '-1.0')}, ${F('edge', '7.0')}, ${lay.at.group ? `u32(${F('group')} + 0.5)` : '0u'}, ${k('ka')}, ${k('kb')}, ${k('kc')});`;
};
// (the whole of a triangle: a Mesh Out that a frozen mesh with pictures is made of, and the node that reads its file)
export const fullLayout = () => slimOf(FULL);
export const bakedMany = (c) => `  let head: vec4f = ${bakeGrid(c)}Raw(vec2i(0, 0));
  if (head.y < 0.5) { return ${c.trisMany('mesh')}; }
  return head.x;`;
// The same grid for a table of real triangles (smartbake.js, "slots"): only the last cell of a triangle, and only
// whether it is there. The chain is worked out once a triangle instead of ten times.
export const slotsBody = (c, name, n) => {
  c.lib('tri');
  return `  let j: i32 = c.y * ${COOK_ACROSS} + c.x;
  if (j < 1 || j > ${n}) { return vec4f(f32(${n}), 0.0, 0.0, 0.0); }
  let t: Tri = ${c.tris(name)}(u32(j - 1));
  return vec4f(0.0, 0.0, 0.0, select(0.0, 1.0, t.obj > 0.5));`;
};
// The still copy of a bake that is only drawn: the texels of its layout (cookgeo.js slimOf), each number as bakeBody
// below writes it in the ten.
export const slimBody = (c, name, n, lay) => {
  c.lib('tri'); c.lib('sopkit');
  const pack = (v) => `dot(floor(clamp(${v}.rgb, vec3f(0.0), vec3f(1.0)) * 255.0 + 0.5), vec3f(65536.0, 256.0, 1.0))`;
  const text = { a: '(t.a - mid) / unit', b: '(t.b - mid) / unit', c: '(t.c - mid) / unit', ka: pack('t.ka'), kb: pack('t.kb'), kc: pack('t.kc'), rough: 't.look.x', metal: 't.look.y', there: 'select(0.0, 1.0, t.obj > 0.5)',
    edge: 't.edge', group: 'f32(t.group)', face: 'sopFace(t, i)', picture: 't.picture', lookz: 't.look.z', lookw: 't.look.w', obj: 't.obj', col: 't.col', glow: 't.glow',
    na: 'octOf(t.na)', nb: 'octOf(t.nb)', nc: 'octOf(t.nc)', sa: 'octOf(t.sa)', sb: 'octOf(t.sb)', sc: 'octOf(t.sc)', ta: 't.ta', tb: 't.tb', tc: 't.tc' };
  const cell = (q) => {
    const here = Object.entries(lay.at).filter(([, f]) => f[0] === q).sort((x, y) => x[1][1] - y[1][1]), used = here.reduce((s, [, f]) => s + f[2], 0);
    // (a texel of uv alone: times exactly 1, as in bakeBody, where the compiler of WebGL2 on Windows gave the head for it)
    return `vec4f(${[...here.map(([k]) => text[k]), ...Array(4 - used).fill('0.0')].join(', ')})${here.every(([k]) => /^t[abc]$/.test(k)) ? ' * (1.0 + 0.0 * unit)' : ''}`;
  };
  return `  let j: i32 = c.y * ${COOK_ACROSS} + c.x / ${lay.cells};
  let k: i32 = c.x % ${lay.cells};
  if (j < 1 || j > ${n}) { return vec4f(f32(${n}), 0.0, 0.0, 0.0); }
  let i: u32 = u32(j - 1);
  let t: Tri = ${c.tris(name)}(i);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  let unit: f32 = ${UNIT};
${Array.from({ length: lay.cells - 1 }, (_, q) => `  if (k == ${q}) { return ${cell(q)}; }\n`).join('')}  return ${cell(lay.cells - 1)};`;
};
// The kernel of a still copy of a live mesh: one texel of the cook layout per cell, triangle (y * across + x / cells).
export const bakeBody = (c, name, n) => {
  c.lib('tri'); c.lib('sopkit');
  const pack = (v) => `dot(floor(clamp(${v}.rgb, vec3f(0.0), vec3f(1.0)) * 255.0 + 0.5), vec3f(65536.0, 256.0, 1.0))`;
  return `  let j: i32 = c.y * ${COOK_ACROSS} + c.x / ${COOK_CELLS};
  let k: i32 = c.x % ${COOK_CELLS};
  if (j < 1 || j > ${n}) { return vec4f(f32(${n}), 0.0, 0.0, 0.0); }
  let i: u32 = u32(j - 1);
  let t: Tri = ${c.tris(name)}(i);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  let unit: f32 = ${UNIT};
  if (k == 0) { return vec4f((t.a - mid) / unit, sopFace(t, i)); }
  if (k == 1) { return vec4f((t.b - mid) / unit, t.edge); }
  if (k == 2) { return vec4f((t.c - mid) / unit, f32(t.group)); }
  if (k == 3) { return vec4f(octOf(t.na), octOf(t.nb)); }
  if (k == 4) { return vec4f(octOf(t.nc), octOf(t.sa)); }
  if (k == 5) { return vec4f(octOf(t.sb), octOf(t.sc)); }
  // (times exactly 1: the compiler of WebGL2 on Windows gave the head here for vec4f(t.ta, t.tb) as it is, also as four
  // numbers or worked out before the branches; a sum it cannot leave out keeps it right, and changes no bit)
  if (k == 6) { return vec4f(t.ta, t.tb) * (1.0 + 0.0 * unit); }
  if (k == 7) { return vec4f(t.tc, t.look.x, t.look.y); }
  if (k == 8) { return t.col; }
  return vec4f(${pack('t.ka')}, ${pack('t.kb')}, ${pack('t.kc')}, select(0.0, 1.0, t.obj > 0.5));`;
};

// How many triangles to draw: as many as the last cook made once it is there (core/cooks.js sets <node>_held among the
// numbers of the runtime: no slider, so no place among the parameters), else its room. A
// copy of it (Copy to Points) then draws its copies of those, not of the room (a Model copied 200 times, modelbake.js).
const count = (get, input, level) => { const held = +get('held'); return held > 0 ? Math.min(held, triCount(get('triangles'), level)) : triCount(get('triangles'), level); };
const out = { mesh: cookedMesh };
// How many triangles the cook made (slot 0), for a Poly Extrude or a Subdivide after it, and anything that counts them.
const many = { mesh: (c) => `  return ${c.cooked(triCount(c.choice('triangles'), c.level))}Raw(vec2i(0, 0)).x;` };

export const boolean = {
  ...COOK, title: 'Boolean',
  also: ['Boolean', 'Subtract', 'Union', 'Intersect', 'Difference', 'CSG', 'Cut out', 'Carve', 'Bool', 'Minus'],
  help: 'Cuts one mesh out of another, joins them, or keeps what they share, with sharp edges where they meet: a title with a tube cut through it, a box with round holes. ' +
    'Both meshes have to be closed solids (a Shape 3D, an Extrude, a Bevel Extrude). It is cooked: a number moved cooks it again in the background, and the one before stays drawn until the new one is there. A mesh from a live node is taken as a still copy.',
  uses: ['the letters of a bevelled title with a tube cut through them', 'a plate with a pattern of holes punched out, then extruded per face on the sound'],
  in: [MESH('a', 'the first solid: what is cut, or one of the two to join'), MESH('b', 'the second solid: what cuts')],
  types: { mesh: 'mesh' },
  params: {
    ...madeParams('boolean'),
    op: { label: 'operation', v: 'subtract', choice: ['subtract', 'union', 'intersect'], help: '"subtract": a without b. "union": the two as one, inner walls gone. "intersect": only what lies in both' },
    hard: HARD(30),
    triangles: MOST,
  },
  after: ['rendermesh', 'smooth', 'polyextrude'],
  icon: '<circle cx="9" cy="12" r="6"/><path d="M15 6.5a6 6 0 0 1 0 11"/><path d="M13 9a6 6 0 0 1 0 6"/>',
  count, out, many,
};

export const bevelextrude = {
  ...COOK, title: 'Bevel Extrude',
  also: ['Extrude with bevel', 'Bevel', 'Caps', 'Fillet', 'Chamfer', 'Logo 3D', 'Title 3D', 'Text 3D', 'Extrude curves', 'Extrude SVG', 'Extrude text', 'Linear extrude'],
  help: 'Makes curves a solid with a round bevel on both faces, as a title in Cinema 4D: an SVG logo, the outlines of a Trace of a Text, or any shape of Curves. ' +
    'The outlines are moved inwards along their corners in rows of a quarter circle; where the bevel is wider than the narrowest part of a letter it breaks, as it does there. It is cooked in the background; the result is a closed solid for a Boolean.',
  uses: ['a logo from an SVG In as a bevelled solid, lit by a Shade', 'the outlines of a title (Text into a Trace) as letters with rounded edges, cut by a Boolean'],
  in: [CURVES('curves', 'the closed shapes to extrude: holes stay holes')],
  types: { mesh: 'mesh' },
  params: {
    ...madeParams('bevelextrude'),
    depth: { v: 10, min: 0.1, max: 200, soft: [1, 40], help: 'how deep it is, in % of the canvas height' },
    bevel: { v: 1.2, min: 0, max: 50, soft: [0, 5], help: 'how wide the round of the bevel is, in % of the canvas height: 0 is a straight edge' },
    rows: { v: 4, min: 1, max: 24, step: 1, help: 'how many rows the round of the bevel has: more is rounder' },
    ...LOOK,
    hard: HARD(30),
    triangles: MOST,
  },
  after: ['rendermesh', 'boolean', 'meshdeform'],
  icon: '<path d="M5 17V9l4-4h10v8l-4 4z"/><path d="M5 9h10v8"/><path d="M15 9l4-4"/>',
  count, out, many,
};

export const revolve = {
  ...COOK, title: 'Revolve',
  also: ['Lathe', 'Revolve', 'Spin', 'Turn around an axis', 'Vase', 'Bottle', 'Surface of revolution', 'Rotate profile'],
  help: 'Turns a profile of curves around an upright axis into a solid: a vase, a bottle, a ring, a chess piece. The profile is drawn on one side of the axis; a closed one makes a solid, an open one that starts and ends on the axis too. ' +
    'Turned less than all the way round, a closed profile gets its two ends filled. It is cooked in the background.',
  uses: ['a glass or a vase from one drawn line, in chrome on a table', 'a ring of a logo turned 270 degrees, its cut ends showing'],
  in: [CURVES('curves', 'the profile: the shape of half the outline, beside the axis')],
  types: { mesh: 'mesh' },
  params: {
    ...madeParams('revolve'),
    axis: { v: 50, min: -100, max: 200, soft: [0, 100], help: 'where the upright axis stands, in % of the canvas width' },
    angle: { v: 360, min: 1, max: 360, help: 'how far it turns, in degrees' },
    steps: { v: 64, min: 3, max: 512, step: 1, soft: [8, 128], help: 'in how many steps it turns: more is rounder' },
    ...LOOK,
    hard: HARD(30),
    triangles: MOST,
  },
  after: ['rendermesh', 'boolean', 'smooth'],
  icon: '<path d="M12 3v18"/><path d="M12 5c4 0 3 4 5 6s-1 8-5 8"/><ellipse cx="12" cy="19" rx="5" ry="1.5"/>',
  count, out, many,
};

export const sweep = {
  ...COOK, title: 'Sweep',
  also: ['Sweep', 'Loft along a path', 'Tube', 'Pipe', 'Extrude along a curve', 'Rail', 'Neon tube', 'Profile along a path'],
  help: 'Carries a profile of curves along a path of curves: a tube along a line, a neon sign from a handwritten word, a ribbon that twists. The profile is taken around its own middle; the path lies in the plane of the canvas. ' +
    'A closed path makes a ring; an open one gets its two ends filled. It is cooked in the background.',
  uses: ['a neon word: the path of a handwritten line, a circle as the profile', 'a twisted ribbon along a spiral, its width shrinking to the end'],
  in: [CURVES('profile', 'the shape that is carried: its closed outlines, around their own middle'), CURVES('path', 'the way it goes: the first path of these curves')],
  types: { mesh: 'mesh' },
  params: {
    ...madeParams('sweep'),
    size: { v: 1, min: 0, max: 20, soft: [0.1, 4], help: 'how large the profile is: 1 as it is drawn' },
    twist: { v: 0, min: -3600, max: 3600, soft: [-720, 720], help: 'how far it turns around the path from start to end, in degrees' },
    end: { v: 1, min: 0, max: 10, soft: [0, 2], help: 'how large it is at the end, times its size at the start' },
    ...LOOK,
    hard: HARD(30),
    triangles: MOST,
  },
  after: ['rendermesh', 'boolean'],
  icon: '<path d="M4 18c4-10 10 2 16-10"/><circle cx="4" cy="18" r="2"/><circle cx="20" cy="8" r="2"/>',
  count, out, many,
};

export const smooth = {
  ...COOK, title: 'Smooth',
  also: ['Subdivision surface', 'Catmull-Clark', 'Subdivide smooth', 'SubD', 'Rounder', 'Soften', 'Smooth mesh', 'Turbosmooth', 'Meshsmooth'],
  help: 'Makes a mesh round by Catmull-Clark: every face splits into quads and every corner moves towards the mean of those around it, levels times. Edges stay sharp where two faces meet at more than "hard" degrees, and open edges. ' +
    'So a box with its edges hard stays a box, and below "hard" it becomes a pebble. It is cooked in the background; a mesh from a live node is taken as a still copy.',
  uses: ['a low box of a few faces smoothed to a pebble or a pillow', 'the result of a Boolean with its cut edges kept sharp and the rest rounded'],
  in: [MESH('mesh', 'the mesh to smooth: its faces (the quads of a Shape 3D) are kept as faces')],
  types: { mesh: 'mesh' },
  params: {
    levels: { v: 2, min: 1, max: 4, step: 1, help: 'how many times: each one makes four times as many quads' },
    hard: HARD(40),
    triangles: MOST,
  },
  after: ['rendermesh', 'meshdeform'],
  icon: '<rect x="5" y="5" width="14" height="14" rx="1"/><rect x="7" y="7" width="10" height="10" rx="5"/>',
  count, out, many,
};

export const meshcompact = {
  ...COOK, title: 'Mesh Compact', added: '2026-12-28',
  also: ['Compact', 'Clean', 'Pack', 'Remove empty', 'Delete unused', 'Bake mesh', 'Freeze', 'Collapse', 'Consolidate', 'Tidy mesh'],
  help: 'Keeps only the triangles a mesh really has, packed tight: what a Poly Extrude on a group left empty (its walls of the faces outside the group), what a Mesh Group deleted, the room after the end. ' +
    'Each live node has room for as many triangles as it could make, and a chain of extrudes multiplies that room until the target has none left; after a Mesh Compact the next one starts from the real count. ' +
    'Faces, hard edges, groups (their names too), uv and the colours of the corners stay as they come in. It is cooked: the mesh comes in as a still copy, made again when a number before it changes, so what moves there by itself does not move here.',
  uses: ['between the extrudes of a tower of floors, so the third one still fits the Web', 'a mesh with the faces of a group deleted, before a Smooth or a Mesh Out'],
  in: [MESH('mesh', 'the mesh to pack: the live nodes before it are drawn once and read back')],
  types: { mesh: 'mesh' },
  params: {
    hard: HARD(30),
    triangles: MOST,
  },
  after: ['polyextrude', 'rendermesh', 'smooth'],
  rule: 'verb',
  icon: '<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="2 2"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  count, out, many,
};

// The kernel of a still copy of a volume: its distance (in units) and colour at N by N by N places in the box of the
// Volume to Mesh, one texel each (index y * across + x; x fastest, then y, then z). The outer layer is kept outside, so
// what the box cuts off is closed there.
export const fieldBody = (c, name, N) => {
  const sdf = c.vol(name), col = c.tinted(name) ? c.vol(name, 'color') : null; // (a volume with no colours of its own: -1, and the cook takes "colour")
  return `  let k: i32 = c.y * ${FIELD_ACROSS} + c.x;
  if (k >= ${N * N * N}) { return vec4f(0.0); }
  let ix: i32 = k % ${N};
  let iy: i32 = (k / ${N}) % ${N};
  let iz: i32 = k / ${N * N};
  let t: vec3f = vec3f(f32(ix), f32(iy), f32(iz)) / ${N - 1}.0 - vec3f(0.5);
  let unit: f32 = ${UNIT};
  let mid: vec3f = vec3f(U.grid.x * ${c.u('x')} * 0.01, U.grid.y * ${c.u('y')} * 0.01, ${c.u('z')} * unit);
  let p: vec3f = mid + t * vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * unit;
  var d: f32 = ${sdf}(p).x / unit;
  if (ix == 0 || iy == 0 || iz == 0 || ix == ${N - 1} || iy == ${N - 1} || iz == ${N - 1}) { d = max(d, 0.001); }
  return vec4f(d, ${col ? `${col}(p).rgb` : 'vec3f(-1.0)'});`;
};
export const RESOLUTIONS = ['48', '64', '96', '128', '160'];
export const LODS = ['full', 'half', 'quarter'];
// The still copy as a volume (the output "volume" when it is baked, modelbake.js): its distances between the eight places
// around, as fieldBody laid them out; beyond the box the side of the box and the way to it.
const bakedSdf = (c) => {
  const N = +c.choice('detail'), g = `bake_${c.id}_volume`;
  c.cooked(triCount(c.choice('triangles'), c.level)); // (so the node cooks, and its still copy is made: core/cooks.js)
  c.read(g);
  const F = (o) => `${g}Raw(vec2i((k${o}) % ${FIELD_ACROSS}, (k${o}) / ${FIELD_ACROSS})).x`;
  return `  let unit: f32 = ${UNIT};
  let mid: vec3f = vec3f(U.grid.x * ${c.u('x')} * 0.01, U.grid.y * ${c.u('y')} * 0.01, ${c.u('z')} * unit);
  let size: vec3f = vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * unit;
  let lo: vec3f = mid - size * 0.5;
  let b: vec3f = clamp(p, lo, lo + size);
  let g: vec3f = (b - lo) / size * ${N - 1}.0;
  let i: vec3i = clamp(vec3i(floor(g)), vec3i(0), vec3i(${N - 2}));
  let t: vec3f = clamp(g - vec3f(i), vec3f(0.0), vec3f(1.0));
  let k: i32 = i.x + ${N} * (i.y + ${N} * i.z);
  let a: f32 = mix(mix(${F('')}, ${F(' + 1')}, t.x), mix(${F(` + ${N}`)}, ${F(` + ${N + 1}`)}, t.x), t.y);
  let e: f32 = mix(mix(${F(` + ${N * N}`)}, ${F(` + ${N * N + 1}`)}, t.x), mix(${F(` + ${N * N + N}`)}, ${F(` + ${N * N + N + 1}`)}, t.x), t.y);
  return vec4f(mix(a, e, t.z) * unit + length(p - b));`;
};

export const volumetomesh = {
  ...COOK, title: 'Volume to Mesh',
  also: ['Convert volume', 'Polygonize', 'Isosurface', 'Dual contouring', 'Marching cubes', 'Meshing', 'VDB to polygons', 'Remesh', 'SDF to mesh', 'Volume to polygons'],
  help: 'Makes polygons of a volume: its surface in a box, with sharp edges where the volume has them (dual contouring). So what was made of distances (a Volume Combine of shapes, a Volume Noise, a Text with depth) can go on as a mesh: through Poly Extrude, a Boolean, or out as a file with Mesh Out. ' +
    'It looks at the volume at "detail" places each way in the box, on the video card, and makes the polygons in the background. What moves in the volume by itself is taken as a still copy, made again when a number changes.',
  uses: ['a Volume Combine of soft shapes as a mesh, to save as a GLB for another program', 'a rock of Volume Noise with sharp facets, cut with a Boolean'],
  in: [{ name: 'volume', type: 'volume', help: 'the volume to make polygons of: its surface, where the distance is 0' }],
  types: { mesh: 'mesh', volume: 'volume' },
  params: {
    detail: { v: '64', choice: RESOLUTIONS, fixed: true, help: 'how many places each way it looks at the volume: more follows smaller things and gives more triangles (160 looks at 4 million places)' },
    x: { tab: 'Box', v: 50, min: -50, max: 150, help: 'the middle of the box, in % of the canvas width' },
    y: { tab: 'Box', v: 50, min: -50, max: 150, help: 'the middle of the box, in % of the canvas height' },
    z: { tab: 'Box', v: 0, min: -100, max: 100, help: 'the middle of the box towards you, in % of the canvas height' },
    width: { tab: 'Box', v: 100, min: 1, max: 400, help: 'how wide the box is, in % of the canvas height: what lies outside is cut off, and closed there' },
    height: { tab: 'Box', v: 100, min: 1, max: 400, help: 'how high the box is, in % of the canvas height' },
    depth: { tab: 'Box', v: 100, min: 1, max: 400, help: 'how deep the box is, in % of the canvas height' },
    hard: HARD(35),
    colours: { tab: 'Material', v: 'of the volume', choice: ['of the volume', 'one'], help: '"of the volume": every corner takes the colour of the volume there (a volume with no colours of its own, such as a plain Shape 3D, takes "colour"). "one": the colour below' },
    ...LOOK,
    triangles: MOST,
    bake: { label: 'output', tab: 'Bake', v: 'live', choice: ['live', 'baked', 'auto'], late: true, help: 'what its output "volume" gives (in a Model: what the Model gives). "live": the volume as it comes in, worked out again at every step of every ray. "baked": the still copy it made its polygons from, read between its places: one look-up in place of the whole chain, and its mesh from the same copy; made again in the background when a number before it changes, the one before staying meanwhile. "auto": baked where that pays, live elsewhere: when its mesh is copied by a Copy to Points or a Scatter on Surface, and on a phone (the Web level on a small device)' },
    lod: { label: 'level of detail', tab: 'Bake', v: 'full', choice: [...LODS, 'auto'], late: true, help: 'how many places of the still copy the polygons are made from: "full" all of them ("detail" each way), "half" every second (a quarter of the triangles), "quarter" every fourth (a sixteenth). "auto": full, half when its mesh is copied or on a phone, a quarter when both' },
  },
  after: ['rendermesh', 'meshout', 'polyextrude'],
  icon: '<path d="M12 4a8 8 0 1 0 0.01 0"/><path d="M6 9l6-3 6 3v6l-6 3-6-3z"/>',
  count, many,
  out: { ...out, volume: () => '' },
  // (the output "volume": when it is live, modelbake.js wires what reads it to what comes in, so only a baked one is here)
  volume: { through: 'volume', sdf: bakedSdf },
};

// (for a cooked node in a file of its own, branches.js)
export { COOK, LOOK, MOST, HARD, count as cookCount, cookedMesh, many as cookMany };

export const COOK_NODES = { boolean, bevelextrude, revolve, sweep, smooth, volumetomesh, meshcompact };
