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
import { meshInMesh, meshInPick, meshInMany, meshInPlace, meshInGlow, MESH_PARAMS } from './mesh.js';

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

export const meshIn = {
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
    resolution: { tab: 'Advanced', v: 'target', choice: ['target', '64', '128', '192', '256', '384'], help: 'how many cells the box of the model has each way. "target" follows the target of the project: Web 128, Desktop 256, Render 384. Twice as many is eight times the memory, and a longer wait when it is read' },
    ready: { v: 0, hidden: true }, // 1 once the model is in its grid (meshes.js)
    ...MATERIAL,
    ...MESH_PARAMS,
  },
  out: { out: () => '', mesh: meshInMesh },
  pick: { mesh: meshInPick }, many: { mesh: meshInMany }, place: { mesh: meshInPlace }, glow: { mesh: meshInGlow }, // (of its triangles: scattering on them, and how many: compile.js meshMore)
  volume: {
    sdf: (c) => { const g = gridOf(c); return `${inBox(c)}  if (${c.u('ready')} < 0.5) { return vec4f(${NOTHING}); }
  return vec4f((${g}Vol(b).x + length(u - b)) * k - ${c.u('grow')});`; },
    color: (c) => { const g = gridOf(c); return `${inBox(c)}  if (${c.u('ready')} < 0.5) { return vec4f(0.0); }
  return vec4f(${g}Vol(b).yzw, 1.0);`; },
    look: ownLook,
    own: (c) => `${turnedTo(c)}  return vec4f(q, 1.0);`,
    id: shapeId,
    frame: (c) => `${turnedTo(c)}  return vec4f(q, 1.0);`,
  },
};
