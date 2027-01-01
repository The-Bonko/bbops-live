// bbops live — what stands still in a mesh chain is baked by itself (plan/smart-bake-viewport-1-jan-2027.md, choice B).
//
// A live mesh node (a Poly Extrude, a Subdivide, a Mesh Deform) is a sum per triangle, and a Render Mesh works the whole
// chain out in every corner of every place, in each of its passes, at every picture: also the places a Poly Extrude left
// empty. Where a chain stands still (stillness.js) that is the same answer every time. So resolveSmartBake() puts a
// hidden node on the wire where a still part of a mesh chain ends:
//
//   - at the Render Mesh (and the shadows of the mesh, and a Copy to Points) when the whole chain stands still,
//   - at the first mesh node that moves, when only the part before it stands still.
//
//   meshbake   draws what comes in once into a grid (the still copy of the cooked nodes, cook.js), keeps only the
//              triangles that are there, packed tight, and gives those. While a number before it changes (a hand on a
//              slider) it gives the mesh as it comes in, live, so the picture answers at the next frame; a third of a
//              second after the last change it bakes again (core/cooks.js).
//
// And where the part that moves only moves its triangles (choice D), the same node in another mode:
//
//   "slots"    keeps only which triangles are there, as a table, and gives the live chain at those places: the chain is
//              worked out at every picture, but for the real triangles alone. A node says what of it is shape: `shape`
//              on a parameter or an input (the distance, inset and twist of a Poly Extrude and their masks), `shapeOnly`
//              on a node that never makes or loses a triangle (Mesh Deform, Mesh Transform, Mesh Color, Mesh Out). The
//              table is made again when a number that is not shape changes (compile.js, signer "shapeless").
//              What it leans on: a triangle that is not in the table is never there later. A Poly Extrude leaves out the
//              wall of an edge without length; an edge that gets a length only as it moves (an inset of exactly 1 on the
//              node before, keyed down from there) would be missed until a number changes.
//
// Nothing a picture shows depends on "still" being right: the bake is made again whenever what its pass really reads
// changes (the numbers and the textures, core/still.js), so a chain that moves after all stays live. It only costs the
// room of the grid.
//
// It is asked for by "bake" on the Render Mesh ("auto": a node added now has it; a graph from before keeps its kernels).
// A bake that is only drawn (every taker a Render Mesh or the shadows of the mesh) keeps of a triangle what those read
// and no more, in four texels and up instead of ten ("keeps", core/cookgeo.js slimOf, plan/viewport-1-jan-2027.md, J):
// a node that draws says what it reads (`takes`). Such a bake carries the pictures of a Mesh In and parts that glow as
// well. Any other bake has the ten texels of a cooked node, and what those cannot carry is left live: pictures, a
// glow. The copies of a Copy to Points are always left live.
// Left alone as well: a mesh into a cooked node or a Mesh Out (they take a still copy themselves), and into a Scatter on
// Surface, a Mesh to Points or an Object Pick, which go by the number of a triangle (a bake numbers them anew).

import { stillness, movesOfItself } from './stillness.js';
import { SEP } from './subnet.js';
import { PORT } from './types.js';
import { bakedMesh, bakedMany } from './cook.js';

// The live nodes of a chain that a bake can carry, and whether one is worth a bake (0: a sum so small, or one that only
// hands on, that reading it back from a grid costs as much).
const WORTH = { meshtransform: 0, meshmerge: 1, subdivide: 1, polyextrude: 1, polydivide: 1, meshdeform: 1, meshgroup: 0, meshcolor: 0, meshmirror: 1, meshout: 0, null: 0 };
const FIRST = { shape3d: 0, extrude: 1, meshin: 0 }; // where a chain begins: a Shape 3D is one sum, the faces of an Extrude read a volume, a Mesh In reads its tables
// The letters of what a bake that is only drawn may keep beside the least, in the order they are written (cookgeo.js slimOf).
const LETTERS = ['n', 's', 'u', 'k', 'e', 'g', 'f', 'p'];
// The nodes that leave places empty of themselves, so that a table of the real ones is worth making, and what reads one.
const SLOTS_WORTH = ['polyextrude', 'polydivide', 'meshmirror'];
const SLOTS_FOR = { rendermesh: ['mesh'], meshshadow: ['mesh'], meshshadows: ['mesh0', 'mesh1', 'mesh2', 'mesh3'] };
// What draws a mesh, and through which inputs.
const DRAWS = { rendermesh: ['mesh'], meshshadow: ['mesh'], meshshadows: ['mesh0', 'mesh1', 'mesh2', 'mesh3'], copytopoints: ['mesh'] };

export const meshbake = {
  sop: true, cook: true, auto: true, hidden: true, rule: 'verb', added: '2027-01-01', topics: ['3D'], group: 'Points', title: 'Bake',
  help: 'What stands still in a mesh chain, worked out once: only the triangles that are there, packed tight. The build puts it in by itself where a still part of a chain ends ("bake" on the Render Mesh); ' +
    'while a number before it changes it gives the mesh live, and bakes again a moment after.',
  in: [{ name: 'mesh', type: 'mesh', help: 'the still part of the chain' }],
  types: { mesh: 'mesh' },
  params: {
    mode: { v: 'bake', choice: ['bake', 'slots'], help: '"bake": the triangles themselves are kept. "slots": only which triangles are there, for a chain that moves without making or losing triangles: the chain is worked out live, but only for those' },
    keeps: { v: 'all', text: true, hidden: true, help: 'what of a triangle is kept: "all" the ten texels of a cooked node, or "d" and a letter for each thing its takers read beside its corners and its colour, when all of them only draw it: filled in by the build' },
  },
  // As many as the bake holds once it is there (core/cooks.js says so: <node>_baked and <node>_held), else the room that comes in.
  count: (get, input) => (+get('baked') > 0 ? Math.max(1, +get('held') || 1) : input('mesh')),
  out: { mesh: bakedMesh },
  many: { mesh: bakedMany },
  // (what else a mesh says of itself goes by the mesh that comes in)
  glow: { mesh: (c) => `  return ${c.trisGlow('mesh')}(i);` },
  place: { mesh: (c) => `  return ${c.trisPlace('mesh')}(q);` },
};

export function resolveSmartBake(graph, NODES, typesOf) {
  const nodes = graph.nodes || {}, wires = graph.wires || [];
  const asks = Object.keys(nodes).filter((id) => nodes[id].type === 'rendermesh' && !nodes[id].bypass && (nodes[id].params?.bake ?? NODES.rendermesh.params.bake?.v) === 'auto');
  if (!asks.length) return graph;
  const types = typesOf(graph), isMesh = (w) => types.out(w.from[0], w.from[1])?.type === 'mesh';
  const into = new Map();
  for (const w of wires) if (nodes[w.from[0]] && nodes[w.to[0]]) { if (!into.has(w.to[0])) into.set(w.to[0], []); into.get(w.to[0]).push(w); }
  // Everything before a Render Mesh that asks for it.
  const before = new Set(), at = [...asks];
  while (at.length) { const x = at.pop(); for (const w of into.get(x) || []) if (!before.has(w.from[0])) { before.add(w.from[0]); at.push(w.from[0]); } }
  const still = stillness(graph, NODES);
  // The live part of the chain that ends at this node: can a bake carry it, and how much is there to bake?
  const known = new Map();
  const chain = (id) => {
    if (known.has(id)) return known.get(id);
    known.set(id, { ok: false, worth: 0 }); // (a loop)
    const n = nodes[id], def = NODES[n.type];
    let got;
    // p: it has pictures, or gives light of itself (a bake that is only drawn carries those, another one has no place
    // for them). k: its corners may have colours of their own (a Mesh Color, and whatever a cooked node made)
    if (def?.cook) got = { ok: true, worth: 0, p: false, k: true }; // (a grid already: the chain begins after it)
    else if (n.type in FIRST) got = { ok: !n.bypass, worth: FIRST[n.type], p: n.type === 'meshin' || glows(id), k: false };
    else if (n.type in WORTH) {
      const meshes = (into.get(id) || []).filter(isMesh);
      got = { ok: meshes.length > 0, worth: n.bypass ? 0 : WORTH[n.type], p: false, k: n.type === 'meshcolor' && !n.bypass };
      for (const w of meshes) { const up = chain(w.from[0]); got = { ok: got.ok && up.ok, worth: got.worth + up.worth, p: got.p || up.p, k: got.k || up.k }; }
    } else got = { ok: false, worth: 0 };
    known.set(id, got);
    return got;
  };
  const glows = (id) => { const n = nodes[id], def = NODES[n.type]; return !!def.params?.glow && (+(n.params?.glow ?? def.params.glow.v) !== 0 || !!n.keys?.glow || !!n.drives?.glow || (into.get(id) || []).some((w) => w.to[1] === PORT + 'glow')); };
  // What takes a baked mesh: what draws it, a mesh node that moves, and a still mesh node whose own chain no bake can
  // carry (a Mesh Merge with a shape that glows): then the part that can be is baked before it.
  // What a taker reads of a triangle beside the least (its node says so: takes), or null: everything, as any node may.
  const getOf = (n) => (k) => n.params?.[k] ?? NODES[n.type].params?.[k]?.v;
  const needOf = (w) => { const b = nodes[w.to[0]], def = NODES[b.type]; return DRAWS[b.type]?.includes(w.to[1]) && def.takes ? def.takes(getOf(b), graph) : null; };
  const needs = new Map(); // the id of a bake -> the letters its takers read, or null
  const takes = (w) => { const b = nodes[w.to[0]]; if (b.bypass) return false; return DRAWS[b.type]?.includes(w.to[1]) || (b.type in WORTH && b.type !== 'null' && (still.moves(w.to[0]) || !chain(w.to[0]).ok)); };
  // A part that moves, but only in where its triangles are (choice D): every reason it moves is a number or an input
  // marked `shape`, or a node that is `shapeOnly` (a Mesh Deform, a Mesh Transform). Which triangles are there is then
  // the same at every step, so a table of them is made once, and the chain is worked out for those alone.
  // worth: how many nodes in the moving part leave places empty (a Poly Extrude: a wall only on an outer edge).
  const shaped = new Map();
  const shapely = (id) => {
    if (shaped.has(id)) return shaped.get(id);
    shaped.set(id, { ok: false, worth: 0 }); // (a loop)
    const n = nodes[id], def = NODES[n.type];
    let got = { ok: true, worth: 0 };
    if (!still.moves(id) || def?.cook) got = { ok: true, worth: 0 }; // (still, or a grid that is made again by its numbers)
    else if (!def || !(n.type in WORTH) || n.type === 'null') got = { ok: false, worth: 0 };
    else {
      const all = !!def.shapeOnly, list = into.get(id) || [], only = n.bypass ? list.filter((w) => w.to[1] === def.in?.[0]?.name) : list;
      if (!n.bypass) {
        if (!all && Object.keys(n.keys || {}).some((k) => !def.params?.[k]?.shape)) got.ok = false;
        if (!all && movesOfItself({ ...n, keys: null }, def, (k) => list.some((w) => w.to[1] === PORT + k))) got.ok = false;
        if (SLOTS_WORTH.includes(n.type)) got.worth += 1;
      }
      for (const w of only) {
        if (!got.ok) break;
        if (isMesh(w)) { const up = shapely(w.from[0]); got = { ok: up.ok, worth: got.worth + up.worth }; continue; }
        if (!still.moves(w.from[0]) || all) continue;
        const k = w.to[1];
        if (!(k.startsWith(PORT) ? def.params?.[k.slice(PORT.length)]?.shape : def.in?.find((i) => i.name === k)?.shape)) got.ok = false;
      }
    }
    shaped.set(id, got);
    return got;
  };
  const slotted = (w) => { const b = nodes[w.to[0]]; return !b.bypass && SLOTS_FOR[b.type]?.includes(w.to[1]) && still.moves(w.from[0]) && nodes[w.from[0]].type in WORTH && shapely(w.from[0]).ok && shapely(w.from[0]).worth >= 1; };
  const made = new Map(); // "node out" -> the id of its bake
  const tables = new Set(); // (those of them that are a table of real triangles)
  const next = [];
  for (const w of wires) {
    const a = nodes[w.from[0]], b = nodes[w.to[0]];
    if (!a || !b || a.type === 'meshbake' || !isMesh(w) || !before.has(w.from[0])) { next.push(w); continue; }
    const key = w.from.join(' ');
    if (still.moves(w.from[0])) {
      if (!slotted(w)) { next.push(w); continue; }
      if (!made.has(key)) { let id = `${w.from[0]}${SEP}slots${w.from[1] === 'mesh' ? '' : SEP + w.from[1]}`; while (nodes[id]) id += 'b'; made.set(key, id); tables.add(id); }
      next.push({ ...w, from: [made.get(key), 'mesh'] });
      continue;
    }
    if (!takes(w)) { next.push(w); continue; }
    const c = chain(w.from[0]);
    if (!c.ok || c.worth < 1) { next.push(w); continue; }
    const need = needOf(w);
    if (c.p && need === null) { next.push(w); continue; } // (pictures or a glow, into what may read all of a triangle: live)
    if (!made.has(key)) { let id = `${w.from[0]}${SEP}bake${w.from[1] === 'mesh' ? '' : SEP + w.from[1]}`; while (nodes[id]) id += 'b'; made.set(key, id); }
    const bid = made.get(key);
    needs.set(bid, need === null || needs.get(bid) === null ? null : (needs.get(bid) || '') + need + (c.k ? 'k' : '') + (c.p ? 'pu' : ''));
    next.push({ ...w, from: [bid, 'mesh'] });
  }
  if (!made.size) return graph;
  const more = {};
  for (const [key, id] of made) { const [from, out] = key.split(' '), a = nodes[from]; more[id] = { type: 'meshbake', x: a.x || 0, y: a.y || 0, owner: a.like || a.owner || from, params: tables.has(id) ? { mode: 'slots' } : needs.get(id) == null ? {} : { keeps: 'd' + LETTERS.filter((l) => needs.get(id).includes(l)).join('') } }; next.push({ from: [from, out], to: [id, 'mesh'] }); }
  return { ...graph, nodes: { ...nodes, ...more }, wires: next };
}
