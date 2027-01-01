// bbops live — Mesh Out: a mesh as a file for another program (GLB or OBJ), the end of the SOP layer
// (plan/sop-layer-28-dec-2026.md). It passes its mesh on unchanged, so it sits in the chain before a Render Mesh; the
// file is made when it is asked for (the studio: right click on the node, "Save mesh file"; a page: mount().meshFile(id)).
// Then the mesh that comes in is drawn once into a grid of the cook layout ("bake_<node>_mesh", graph/cook.js) and read
// back, and core/meshfile.js writes it: metres, y upwards, a vertex for every corner that differs (hard edges stay hard).

const pass = (k) => (c) => (c.wired('mesh') ? `  return ${c[k]('mesh')}${k === 'trisMany' ? '' : k === 'trisPick' ? '(u)' : '(i)'};` : k === 'tris' ? (c.lib('notri'), '  return noTri(i);') : k === 'trisMany' ? '  return 0.0;' : '  return 0u;');

export const meshOutNode = {
  sop: true, shapeOnly: true, rule: 'verb', added: '2026-12-28', topics: ['3D'], group: 'Points', title: 'Mesh Out',
  also: ['Export mesh', 'Save mesh', 'GLB', 'glTF out', 'OBJ', 'Write geometry', 'ROP geometry', 'File out', 'Export to Blender', '3D file'],
  help: 'Saves the mesh that comes in as a file for another program: GLB (glTF, with colours, normals and uv, for Blender, Cinema 4D, a web page or a game engine) or OBJ. It passes the mesh on unchanged: put it before the Render Mesh. ' +
    'Right click on it and choose "Save mesh file". The named groups of the mesh become parts of the file ("groups"). Hard edges stay hard (a corner on such an edge is two corners in the file). The file is in metres with y upwards; "metres" says how tall the canvas is.',
  uses: ['a bevelled title of Bevel Extrude and Boolean saved as a GLB for a scene in Blender', 'a rock made with Volume to Mesh saved as an OBJ for a 3D printer'],
  in: [{ name: 'mesh', type: 'mesh', help: 'the mesh to save: from any mesh node' }],
  types: { mesh: 'mesh' },
  params: {
    format: { v: 'glb', choice: ['glb', 'obj'], help: '"glb": one file with colours, normals, uv and a material. "obj": text that almost every program reads, colours after each corner' },
    name: { v: 'mesh', text: true, line: true, help: 'the name of the file and of the mesh in it' },
    metres: { v: 1, min: 0.01, max: 100, soft: [0.1, 10], wire: false, port: false, help: 'how tall the canvas is in the file, in metres: a shape of half its height is then half as many metres' },
    groups: { v: 'parts', choice: ['parts', 'one'], help: '"parts": every named group of the mesh (the front, back, bevel and side of a Bevel Extrude, the cut of a Boolean, what a Mesh Group calls) is a part of its own in the file, with a material of that name, so another program can give each its own look. A triangle in several groups goes with the first name in the order of the alphabet. "one": all one part' },
    full: { v: 'off', choice: ['off', 'on'], hidden: true, help: '"on": the whole of every triangle is read back, with its pictures and the light it gives of itself, for a frozen mesh (freeze.js); not for a file' },
    facets: { v: 'as made', choice: ['as made', 'smooth'], help: 'the normals in the file: "as made" (hard edges sharp), or "smooth" everywhere (as Render Mesh says it)' },
  },
  after: ['rendermesh'],
  icon: '<path d="M12 4v10"/><path d="m8 10 4 4 4-4"/><path d="M5 17v3h14v-3"/>',
  count: (get, input) => input('mesh'),
  out: { mesh: pass('tris') },
  pick: { mesh: pass('trisPick') }, many: { mesh: pass('trisMany') },
};
