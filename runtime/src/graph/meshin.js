// bbops live — Mesh In: a model from outside (glTF or GLB) as a volume.
//
// The model is turned once into a distance in a box of cells, with its colour beside it (core/meshvolume.js, in a worker;
// core/meshes.js puts it in the grid "mesh_<id>"). From then on it is a volume as a Shape 3D is: a place, a turn and a
// space of its own, so a Map, a Shade, rays, Surface Masks, Volume Displace and the rest work on it as they do on a ball.
//
// The box is a cube of n cells each way, its sides at -0.5 and 0.5 of "size"; the grid holds the distance in sides of
// that box. Outside the box: the distance to the box plus what its side holds, as a Volume Cache does.

import { NOTHING } from './shade.js';
import { UNIT } from './box.js';
import { MATERIAL, ownLook, PLACE, shapeId, turnedTo } from './volume.js';
import { meshInMesh, meshInPick, meshInMany, meshInPlace, meshInGlow, MESH_PARAMS, triCount } from './mesh.js';
import { BVH_ACROSS } from '../core/meshbvh.js';
import { meshLook } from '../core/meshlooks.js';
import { TRI_CELLS, TRI_ACROSS, OBJ_CELLS, OBJ_ACROSS, MAT_CELLS } from '../core/meshtris.js';

// How many cells each way, by the target the graph is made for: Web, Desktop, Render.
const BY_TARGET = { low: 128, high: 256, ultra: 384 };
export const meshCells = (choice, level) => (choice === 'target' ? BY_TARGET[level] || 256 : +choice || 128);
const BOX = '  let lo: vec3f = vec3f(-0.5);\n  let size: vec3f = vec3f(1.0);\n';

// p in the box of the model: u, between -0.5 and 0.5 where the model is; k: how many cells one side of the box is. The
// model fills the box but for three cells on every side (meshvolume.js), and its longest side is "size".
const inBox = (c) => { const n = meshCells(c.choice('resolution'), c.level); return `${turnedTo(c)}  let k: f32 = max(${c.u('size')}, 0.01) * ${UNIT} * ${(n / (n - 6)).toFixed(6)};
  let u: vec3f = q / k;
  let b: vec3f = clamp(u, vec3f(-0.5), vec3f(0.5));
`; };
const gridOf = (c) => c.mesh(meshCells(c.choice('resolution'), c.level), BOX);

// "rays" on triangles: a ray of a Shade (a mirror, glass, light that bounces: rays.js) meets the triangles of the model
// themselves, through a tree of boxes over them (core/meshbvh.js), in place of walking this volume. While such a ray
// walks the rest of the world (rayTris 1) this volume is far away; the picture itself, the shadows and the rest keep it.
export const MESH_RAY_LIBS = {
  raytris: 'var<private> rayTris: f32 = 0.0;\n',
  // Where a ray met the triangles last (rayTriAt, in the world), with the colour of the model there (rayTriHue: of its
  // material, corners and picture, as a colour of the graph; w 1 when there is one), and how far that was (rayTriFar).
  // rays.js forgets them before the triangles of every Mesh In are asked; the colour of a Mesh In says it at that place.
  // (and rayTriLook: the rough and metal of its material there, w 1 when there is one)
  rayhue: 'var<private> rayTriHue: vec4f = vec4f(0.0);\nvar<private> rayTriAt: vec3f = vec3f(0.0);\nvar<private> rayTriFar: f32 = 1000000.0;\nvar<private> rayTriLook: vec4f = vec4f(0.0);\n',
  meshray: `// Into the space of a model and back out of it: the turn of a Mesh In (turnedTo in volume.js, meshTurn in mesh.js).
fn meshInto(v: vec3f, ay: f32, ax: f32, az: f32) -> vec3f {
  var q: vec3f = vec3f(v.x * cos(az) + v.y * sin(az), v.y * cos(az) - v.x * sin(az), v.z);
  q = vec3f(q.x, q.y * cos(ax) + q.z * sin(ax), q.z * cos(ax) - q.y * sin(ax));
  return vec3f(q.x * cos(ay) - q.z * sin(ay), q.y, q.z * cos(ay) + q.x * sin(ay));
}
fn meshOutOf(v: vec3f, ay: f32, ax: f32, az: f32) -> vec3f {
  var q: vec3f = vec3f(v.x * cos(ay) + v.z * sin(ay), v.y, v.z * cos(ay) - v.x * sin(ay));
  q = vec3f(q.x, q.y * cos(ax) - q.z * sin(ax), q.z * cos(ax) + q.y * sin(ax));
  return vec3f(q.x * cos(az) - q.y * sin(az), q.y * cos(az) + q.x * sin(az), q.z);
}
`,
};
const onTriangles = (c) => c.choice('rays') === 'triangles';
// Has the file a metal or a normal map, as far as this page has read it (core/meshlooks.js)? Without, its kernels leave
// out the normal map, and the rough and metal of its materials (they are its own once the file says it has them).
const fileLooks = (c) => { const h = meshLook(c.choice('src')); return !!(h?.metal || h?.maps); };
// How many boxes of the tree a ray may look at, at most (a ray through a model of 82 000 triangles looks at about a hundred).
const WALKS = 1024;
// The ray from o along d (of length 1) against the triangles: x how far it goes (below 0: it meets none), yzw the way the
// face it meets faces, towards where the ray comes from. Without a hit of its own in the model's box, a nearer one is kept.
const triRay = (c) => {
  const most = triCount(c.choice('triangles'), c.level), g = c.meshBVH(most), m = c.meshData(most);
  c.lib('meshray'); c.lib('tri'); c.lib('rayhue'); c.read('meshtex'); c.lib('meshtex');
  const T = (k) => `${m.tri}Raw(tat + vec2i(${k}, 0))`, O = (k) => `${m.obj}Raw(vec2i((ok % ${OBJ_ACROSS}) * ${OBJ_CELLS} + ${k}, ok / ${OBJ_ACROSS}))`;
  // The way it faces where the ray met it: as the file says (its corners, else its face), the corners welded, or the face.
  const facets = c.choice('facets');
  const has = meshLook(c.choice('src')), looks = !!(has?.metal || has?.maps);
  // A normal map of its material (its slot in w of the second row) bends that way, as on a Render Mesh (mesh.js, facing):
  // red along the way u runs over the triangle, green along v, as strong as the scale of the map.
  // Both pictures (its colour, its normal map: slots z and w of its second row) at its uv are read in one loop of two, so
  // the reading stands in the kernel once: on WebGL2 every place that calls a function is the whole function once more.
  const bumpy = () => `  let tm: vec4f = ${m.mat}Raw(vec2i(i32(${T(0)}.w + 0.5) * ${MAT_CELLS} + 1, 0));
  let ua: vec4f = ${T(6)};
  let ub: vec2f = ${T(7)}.xy;
  let uvAt: vec2f = ua.xy * wa + ua.zw * bu + ub * bv;
  var texColour: vec4f = vec4f(1.0);
  var texNormal: vec4f = vec4f(0.5, 0.5, 1.0, 1.0);
  let both: i32 = i32(head.w + 0.5) * 2;
  for (var w: i32 = 0; w < both; w++) {
    if (w >= 2) { break; }
    let slot: f32 = select(tm.z, tm.w, w == 1);
    if (slot > -0.5) {
      let got: vec4f = meshTexAt(i32(slot + 0.5), uvAt);
      if (w == 0) { texColour = got; } else { texNormal = got; }
    }
  }
  {
    if (tm.w > -0.5) {
      let e1: vec3f = ${R('met + 1')}.xyz - ${R('met')}.xyz;
      let e2: vec3f = ${R('met + 2')}.xyz - ${R('met')}.xyz;
      let d1: vec2f = ua.zw - ua.xy;
      let d2: vec2f = ub - ua.xy;
      let r: f32 = d1.x * d2.y - d1.y * d2.x;
      if (abs(r) > 0.0000000001) {
        let up: vec3f = n;
        var tg: vec3f = (e1 * d2.y - e2 * d1.y) / r;
        let vg: vec3f = (e1 * d2.x - e2 * d1.x) / r;
        let hand: f32 = select(1.0, -1.0, dot(cross(up, tg), vg) < 0.0);
        tg = normalize(tg - up * dot(up, tg) + vec3f(0.0000001, 0.0, 0.0));
        let bt: vec3f = cross(up, tg) * hand;
        let bumps: f32 = clamp(${m.mat}Raw(vec2i(i32(${T(0)}.w + 0.5) * ${MAT_CELLS} + 3, 0)).x, 0.0, 4.0);
        let q: vec3f = texNormal.xyz * 2.0 - 1.0;
        n = normalize(tg * (q.x * bumps) + bt * (q.y * bumps) + up * max(q.z, 0.0001));
      }
    }
  }
`;
  const corners = facets === 'flat' ? null : facets === 'smooth' ? [`${T(4)}.zw`, `${T(5)}.xy`, `${T(5)}.zw`] : [`${T(3)}.xy`, `${T(3)}.zw`, `${T(4)}.xy`];
  const R = (i) => `${g}Raw(vec2i((${i}) % ${BVH_ACROSS}, (${i}) / ${BVH_ACROSS}))`;
  return `  let head: vec4f = ${R('0')};
  let unit: f32 = max(${c.u('size')}, 0.0) * ${UNIT};
  if (head.x < 0.5 || unit <= 0.0) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  let mid: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  let ro: vec3f = meshInto(o - mid, ay, ax, az) / unit;
  let rd: vec3f = meshInto(d, ay, ax, az);
  let way: vec3f = vec3f(select(rd.x, 0.000001, abs(rd.x) < 0.000001), select(rd.y, 0.000001, abs(rd.y) < 0.000001), select(rd.z, 0.000001, abs(rd.z) < 0.000001));
  let inv: vec3f = 1.0 / way;
  let start: i32 = i32(head.y + 0.5);
  var best: f32 = 1000000.0;
  var face: vec3f = vec3f(0.0);
  var bu: f32 = 0.0;
  var bv: f32 = 0.0;
  var met: i32 = 0;
  var i: i32 = 0;
  for (var k: i32 = 0; k < ${WALKS}; k++) {
    if (i < 0) { break; }
    let a: vec4f = ${R('1 + 2 * i')};
    let b: vec4f = ${R('2 + 2 * i')};
    let ta: vec3f = (a.xyz - ro) * inv;
    let tb: vec3f = (b.xyz - ro) * inv;
    let lo: vec3f = min(ta, tb);
    let hi: vec3f = max(ta, tb);
    let near: f32 = max(max(lo.x, lo.y), lo.z);
    let far: f32 = min(min(hi.x, hi.y), hi.z);
    if (far >= max(near, 0.0) && near < best) {
      if (b.w > 0.5) {
        let code: i32 = i32(b.w + 0.5) - 1;
        let first: i32 = code / 4;
        let count: i32 = code - first * 4 + 1;
        for (var j: i32 = 0; j < 4; j++) {
          if (j >= count) { break; }
          let at: i32 = start + (first + j) * 3;
          let p0: vec3f = ${R('at')}.xyz;
          let e1: vec3f = ${R('at + 1')}.xyz - p0;
          let e2: vec3f = ${R('at + 2')}.xyz - p0;
          let h: vec3f = cross(rd, e2);
          let det: f32 = dot(e1, h);
          if (abs(det) > 0.0000000001) {
            let s: vec3f = ro - p0;
            let u: f32 = dot(s, h) / det;
            let q: vec3f = cross(s, e1);
            let v: f32 = dot(rd, q) / det;
            let tt: f32 = dot(e2, q) / det;
            if (u >= 0.0 && v >= 0.0 && u + v <= 1.0 && tt > 0.00001 && tt < best) {
              best = tt;
              face = cross(e1, e2);
              bu = u;
              bv = v;
              met = at;
            }
          }
        }
        i = i32(a.w);
      } else {
        i = i + 1;
      }
    } else {
      i = i32(a.w);
    }
  }
  if (best >= 1000000.0) { return vec4f(-1.0, 0.0, 0.0, 0.0); }
  // The triangle it met, in the grids of the wire "mesh" (core/meshtris.js): where it is there, and its object.
  let j: i32 = i32(${R('met + 1')}.w + 0.5);
  let ok: i32 = i32(${R('met + 2')}.w + 0.5);
  let tat: vec2i = vec2i((j % ${TRI_ACROSS}) * ${TRI_CELLS}, j / ${TRI_ACROSS});
  let wa: f32 = 1.0 - bu - bv;
  let plane: vec3f = normalize(face + vec3f(0.0, 0.0, 0.0000001));
  let back: bool = dot(plane, rd) > 0.0;
${corners ? `  let fc: vec3f = octDir(${corners[0]}) * wa + octDir(${corners[1]}) * bu + octDir(${corners[2]}) * bv;
  var n: vec3f = normalize(vec3f(dot(${O(4)}.xyz, fc), dot(${O(5)}.xyz, fc), dot(${O(6)}.xyz, fc)) + vec3f(0.0, 0.0, 0.0000001));
  if (dot(n, plane) < 0.0) { n = -n; } // (a corner that faces the other way than the face: the face says which side is out)
` : '  var n: vec3f = plane;\n'}${has?.maps ? bumpy() : ''}  // Its colour there: of its material, times its corners, times its picture at its uv (in linear light, as the Render Mesh).
  if (best * unit < rayTriFar) {
    let t0: vec4f = ${T(0)};
    let t6: vec4f = ${T(6)};
    let t7: vec4f = ${T(7)};
    let m0: vec4f = ${m.mat}Raw(vec2i(i32(t0.w + 0.5) * ${MAT_CELLS}, 0));
    let m1: vec4f = ${m.mat}Raw(vec2i(i32(t0.w + 0.5) * ${MAT_CELLS} + 1, 0));
    let rgb: f32 = t7.z;
    let red: f32 = floor(rgb / 65536.0);
    let green: f32 = floor(rgb / 256.0) - red * 256.0;
    var base: vec3f = m0.rgb * vec3f(red, green, rgb - floor(rgb / 256.0) * 256.0) / 255.0;
${has?.maps ? '    base = base * texColour.rgb;\n' : '    if (m1.z > -0.5) { base = base * meshTexAt(i32(m1.z + 0.5), t6.xy * wa + t6.zw * bu + t7.xy * bv).rgb; }\n'}${looks ? '    rayTriLook = vec4f(m1.x, m1.y, 0.0, 1.0);\n' : ''}    let lit: vec3f = clamp(base, vec3f(0.0), vec3f(1.0));
    rayTriHue = vec4f(mix(lit * 12.92, 1.055 * pow(lit, vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), lit)), 1.0);
    rayTriAt = o + d * (best * unit);
    rayTriFar = best * unit;
  }
  return vec4f(best * unit, meshOutOf(select(n, -n, back), ay, ax, az));`;
};

export const meshIn = {
  // A new Mesh In meets its triangles in mirrors, glass and bounced light (plan/image-light-textures-29-dec-2026.md, round 8:
  // a few hundredths of a ms a frame and about a second more to build on WebGL2); an older graph keeps its volume.
  fresh: { rays: 'triangles' },
  group: 'Volume', title: 'Mesh In', gizmo: { kind: 'space' },
  also: ['Import', 'Model', 'glTF', 'GLB', 'Mesh', '3D model', 'OBJ', 'Object', 'Asset', 'Scan', 'Blender', 'Sketchfab', 'Polygons'],
  help: 'A 3D model from outside, as a solid volume: a glTF or GLB file you choose, or an address. It is turned into a volume once, beside the picture, with its colour (that of its corners, its material or its picture). ' +
    'Then it is a volume like a Shape 3D: look at it with a Volume Surface and a Shade, lay a texture on it with a Map, dent it with a Volume Displace, find its edges with Surface Masks. Select it and drag the arrows in the picture to move it. ' +
    'It is as sharp as its cells, which follow the target (Web 128, Desktop 256, Render 384 each way): a thin part thinner than a cell falls away. A chosen file stays in this browser, as a film does. ' +
    'Its "mesh" gives the triangles themselves, every object of the file apart, with its colour and material: draw them sharp with a Render Mesh, and keep this volume for the shadows and mirrors of a Shade (its "world").',
  in: [], types: { out: 'volume', mesh: 'mesh' }, tinted: true,
  count: (get) => get('tris'), // (the triangles of "mesh", as the runtime has them) // (its colour is always read: that of the model)
  params: {
    src: { v: '', text: true, file: '.glb,.gltf,model/gltf-binary,model/gltf+json', asset: true, help: 'the address of a .glb or .gltf, or choose a file. A .gltf with files beside it only works from an address; a chosen .glb holds everything' },
    ...PLACE,
    size: { tab: 'Place', v: 60, min: 1, max: 400, soft: [5, 150], help: 'how large the model is: its longest side, in % of the canvas height' },
    turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'around the upright axis, in degrees' },
    tilt: { tab: 'Place', v: 0, min: -180, max: 180, help: 'forwards or backwards, in degrees' },
    roll: { tab: 'Place', v: 0, min: -180, max: 180, help: 'in the plane of the canvas, in degrees' },
    grow: { v: 0, min: -200, max: 200, soft: [-20, 20], px: true, help: 'makes the whole model thicker (above 0) or thinner, in pixels. A model of thin sheets without an inside (leaves, paper) gets a thickness this way' },
    rays: { tab: 'Advanced', v: 'volume', choice: ['volume', 'triangles'], help: 'what a ray of a Shade meets of the model in a mirror, through glass and in light that bounces: "volume" walks its volume, as sharp as its cells; "triangles" meets the triangles themselves, as sharp as the model is (and the look of its Render Mesh with "rays see" on surface). The picture itself and the shadows keep the volume. "triangles" reads the model a second time, as triangles, and a "grow" is not in them' },
    facets: { tab: 'Advanced', v: 'as made', choice: ['as made', 'flat', 'smooth'], when: { rays: 'triangles' }, help: 'which way the triangles face where a ray meets them, as on a Render Mesh: "as made" as the file says (its corners; a file without them is flat), "flat" every triangle one face, "smooth" corners that lie on each other share one way they face, so it is round' },
    resolution: { tab: 'Advanced', v: 'target', choice: ['target', '64', '128', '192', '256', '384'], help: 'how many cells the box of the model has each way. "target" follows the target of the project: Web 128, Desktop 256, Render 384. Twice as many is eight times the memory, and a longer wait when it is read' },
    ready: { v: 0, hidden: true }, // 1 once the model is in its grid (meshes.js)
    ...MATERIAL,
    ...MESH_PARAMS,
  },
  out: { out: () => '', mesh: meshInMesh },
  pick: { mesh: meshInPick }, many: { mesh: meshInMany }, place: { mesh: meshInPlace }, glow: { mesh: meshInGlow }, // (of its triangles: scattering on them, and how many: compile.js meshMore)
  volume: {
    sdf: (c) => { const g = gridOf(c); if (onTriangles(c)) c.lib('raytris'); return `${onTriangles(c) ? `  if (rayTris > 0.5) { return vec4f(${NOTHING}); } // (a ray that meets the triangles themselves)\n` : ''}${inBox(c)}  if (${c.u('ready')} < 0.5) { return vec4f(${NOTHING}); }
  return vec4f((${g}Vol(b).x + length(u - b)) * k - ${c.u('grow')});`; },
    color: (c) => { const g = gridOf(c); if (onTriangles(c)) c.lib('rayhue'); return `${onTriangles(c) ? '  if (rayTriHue.w > 0.5 && distance(p, rayTriAt) < 1.0) { return vec4f(rayTriHue.rgb, 1.0); } // (where a ray met its triangles: their own colour)\n' : ''}${inBox(c)}  if (${c.u('ready')} < 0.5) { return vec4f(0.0); }
  return vec4f(${g}Vol(b).yzw, 1.0);`; },
    // (on triangles without a material of its own: where a ray met them, the rough and metal of the material of the file)
    look: (c) => (onTriangles(c) && c.choice('material') === 'none' && fileLooks(c) ? (c.lib('rayhue'), `  if (rayTriLook.w > 0.5 && distance(p, rayTriAt) < 1.0) { return vec4f(1.0, clamp(rayTriLook.x, 0.05, 1.0), clamp(rayTriLook.y, 0.0, 1.0), 0.0); }
  return vec4f(0.0);`) : ownLook(c)),
    own: (c) => `${turnedTo(c)}  return vec4f(q, 1.0);`,
    id: shapeId,
    frame: (c) => `${turnedTo(c)}  return vec4f(q, 1.0);`,
    tris: (c) => (onTriangles(c) ? triRay(c) : '  return vec4f(-1.0, 0.0, 0.0, 0.0);'),
  },
  uses: ['a model from Blender in the light of the Shade', 'a scanned object that gets dents and worn edges'],
};
