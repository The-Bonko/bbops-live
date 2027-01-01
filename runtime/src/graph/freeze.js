// bbops live — Freeze on a mesh node: its mesh as it is now, kept with the project (plan/smart-bake-viewport-1-jan-2027.md,
// choice C; the Lock of Houdini).
//
// A bake (smartbake.js) is made again at every build and after every change before it. A frozen node is not: its mesh is
// a file of the project (kept in this browser as a film is, and in a .live.zip with the rest), and the nodes before it
// are no longer built at all while it is frozen. So a heavy chain costs nothing, on a phone too, and a mesh that took a
// minute to cook opens at once. The price is that it does not follow: a change before it is not seen until Refresh.
//
//   node.frozen = { src, tris, bytes, sig }
//     src    the file: "local:…" in this browser, "assets/…" in a package, or an address
//     tris   how many triangles it holds
//     bytes  how large the file is
//     sig    frozenSig() of the graph when it was made: another one now means the nodes before it changed
//     moves  why it moved when it was frozen, if it did (stillness.js): it is frozen as at the start of the timeline
//
// resolveFrozen() puts a hidden node "meshfrozen" (meshfrozen.js) in the place of the mesh output of a frozen node: every wire from it
// reads the file instead. It is a cooked node of the house (cook.js), so it has their grid and their layout; its cook is
// reading the file (core/cooks.js). The copies of a Copy to Points are frozen as triangles, not as copies.
//
// The file (.bbmesh): 32-bit floats as the video card has them, 40 for each triangle (core/cookgeo.js F), with a first
// slot of 40 whose first number says how many triangles follow.
// A mesh with the pictures of a Mesh In or with parts that give light of themselves (frozen.full) has a second kind of
// file, as those ten texels have no place for them: 48 floats for each triangle (core/cookgeo.js FULL), a first slot of
// 48 that says [triangles, 2, 48, pictures], and after the triangles the pictures they name, 256 by 256 texels of four
// half floats each, one after another.

import { COOK_ACROSS, COOK_CELLS, slimOf, FULL } from '../core/cookgeo.js';

const F = COOK_CELLS * 4;
export const FROZEN_MOST = 4194303;

// Does this node give a mesh that can be frozen? (typesOf: inferTypes of the graph it is in)
export const meshPort = (graph, id, types) => {
  const n = graph.nodes?.[id]; if (!n) return null;
  for (const name of ['mesh', 'out']) if (types.out(id, name)?.type === 'mesh') return name;
  return null;
};

// A graph with its frozen nodes read from their files. The graph itself is not changed.
export function resolveFrozen(graph, NODES, typesOf) {
  const nodes = graph.nodes || {}, ids = Object.keys(nodes).filter((id) => nodes[id].frozen?.src && !nodes[id].bypass && NODES[nodes[id].type] && !NODES[nodes[id].type].sink);
  if (!ids.length) return graph;
  const types = typesOf(graph), out = { ...graph, nodes: { ...nodes }, wires: [...(graph.wires || [])] };
  for (const id of ids) {
    const port = meshPort(graph, id, types);
    if (!port || !out.wires.some((w) => w.from[0] === id && w.from[1] === port)) continue;
    const hid = `${id}_frozen`, f = nodes[id].frozen;
    if (out.nodes[hid]) continue;
    out.nodes[hid] = { type: 'meshfrozen', owner: id, x: nodes[id].x, y: nodes[id].y, params: { src: f.src, tris: Math.max(1, Math.round(+f.tris) || 1), ...(f.full ? { full: 'on' } : null) } };
    out.wires = out.wires.map((w) => (w.from[0] === id && w.from[1] === port ? { ...w, from: [hid, 'mesh'] } : w));
  }
  return out;
}

// Everything the mesh of a node is made of, as a short text: the node and every node before it, with their numbers, keys
// and wires (not where they stand, and not what was frozen of them). Another text later: something before it changed.
export function frozenSig(graph, id) {
  const nodes = graph.nodes || {}, wires = graph.wires || [], seen = new Set([id]), todo = [id];
  while (todo.length) { const x = todo.pop(); for (const w of wires) if (w.to[0] === x && nodes[w.from[0]] && !seen.has(w.from[0])) { seen.add(w.from[0]); todo.push(w.from[0]); } }
  const plain = (v) => (Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, plain(v[k])])) : v);
  const of = (n) => { const { x, y, frozen, fold, why, title, ...rest } = n; return plain(rest); };
  const text = JSON.stringify([[...seen].sort().map((k) => [k, of(nodes[k])]), wires.filter((w) => seen.has(w.to[0])).map((w) => plain(w)).map((w) => JSON.stringify(w)).sort()]);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) { const q = text.charCodeAt(i); a = Math.imul(a ^ q, 16777619); b = (Math.imul(b, 33) + q) | 0; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

// A graph that gives the mesh of one node and nothing else, to make its file of: the node with every node before it, a
// Mesh Out on its mesh and a Render Mesh that draws it (so it is built). root: the project, for its format and settings.
// Gives { graph, out } (out: the Mesh Out). A node before it that is frozen itself stays frozen.
export function freezeGraph(graph, id, port, root = graph) {
  const nodes = graph.nodes || {}, wires = graph.wires || [], seen = new Set([id]), todo = [id];
  while (todo.length) { const x = todo.pop(); for (const w of wires) if (w.to[0] === x && nodes[w.from[0]] && !seen.has(w.from[0])) { seen.add(w.from[0]); todo.push(w.from[0]); } }
  const { nodes: _n, wires: _w, view: _v, notes: _o, frames: _f, page: _p, ...rest } = root;
  const mine = Object.fromEntries([...seen].map((k) => [k, JSON.parse(JSON.stringify(nodes[k]))]));
  delete mine[id].frozen; delete mine[id].bypass;
  const name = (s) => { let k = s; while (mine[k]) k += '_'; return k; }, out = name('frozen_out'), draw = name('frozen_draw'), end = name('frozen_end');
  // (a model with its pictures, or a part that gives light of itself: the whole of every triangle is kept)
  const full = Object.values(mine).some((n) => n.type === 'meshin' || n.frozen?.full || +(n.params?.glow || 0) !== 0 || n.keys?.glow || n.drives?.glow) || wires.some((w) => seen.has(w.to[0]) && /glow$/.test(w.to[1]));
  return { out, full, graph: { ...rest, nodes: { ...mine, [out]: { type: 'meshout', params: full ? { full: 'on' } : {} }, [draw]: { type: 'rendermesh', params: { bake: 'off' } }, [end]: { type: 'output' } },
    wires: [...wires.filter((w) => seen.has(w.to[0]) && seen.has(w.from[0])).map((w) => ({ ...w })), { from: [id, port], to: [out, 'mesh'] }, { from: [out, 'mesh'], to: [draw, 'mesh'] }, { from: [draw, 'out'], to: [end, 'source'] }] } };
}

// The file of a mesh: from a grid as it was read back (soup: slot 0 and n slots of 40 floats, only those that are there
// kept), and back. Both give { soup, n }.
// (tex: for a mesh of whole triangles, the pictures of the graph as they are read back, 1024 by 1024 texels of four
// numbers in sixteen slots; those its triangles name go into the file, as half floats. Gives then also { full, pictures, bytes }.)
const SLOT = 256, SIDE = 4;
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
// A number as a half float (to the nearest; what is too large is the largest).
function half(v) {
  f32[0] = v;
  const x = u32[0], sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff;
  if (e <= 0) { if (e < -10) return sign; const q = (m | 0x800000) >> (1 - e); return sign | ((q + 0x1000) >> 13); }
  if (e >= 31) return sign | 0x7bff;
  return (sign | (e << 10) | (m >> 13)) + ((m >> 12) & 1);
}
export function frozenFile(soup, room, tex = null) {
  if (tex) return wholeFile(soup, room, tex);
  let real = 0;
  for (let i = 1; i <= room; i++) if (soup[i * F + F - 1] >= 0.5) real++;
  const n = Math.min(real, FROZEN_MOST), out = new Float32Array((n + 1) * F);
  for (let i = 1, k = 0; i <= room && k < n; i++) if (soup[i * F + F - 1] >= 0.5) out.set(soup.subarray(i * F, i * F + F), ++k * F);
  out[0] = n;
  return { soup: out, n, bytes: out.buffer };
}
function wholeFile(soup, room, tex) {
  const lay = slimOf(FULL), W = lay.F, at = (name, plus = 0) => lay.at[name][0] * 4 + lay.at[name][1] + plus;
  let real = 0, pictures = 0;
  for (let i = 1; i <= room; i++) if (soup[i * W + lay.there] >= 0.5) real++;
  const n = Math.min(real, FROZEN_MOST), out = new Float32Array((n + 1) * W);
  for (let i = 1, k = 0; i <= room && k < n; i++) if (soup[i * W + lay.there] >= 0.5) {
    out.set(soup.subarray(i * W, i * W + W), ++k * W);
    const z = soup[i * W + at('lookz')];
    pictures = Math.max(pictures, soup[i * W + at('picture')] + 1, soup[i * W + at('glow', 3)] + 1, z > -0.5 ? (Math.round(z) % 32) + 1 : 0);
  }
  pictures = Math.max(0, Math.min(SIDE * SIDE, Math.round(pictures)));
  out[0] = n; out[1] = 2; out[2] = W; out[3] = pictures;
  const bytes = new Uint8Array(out.byteLength + pictures * SLOT * SLOT * 8), halves = new Uint16Array(bytes.buffer, out.byteLength), side = SLOT * SIDE;
  bytes.set(new Uint8Array(out.buffer));
  for (let k = 0; k < pictures; k++) for (let y = 0; y < SLOT; y++) { const o = (((k / SIDE | 0) * SLOT + y) * side + (k % SIDE) * SLOT) * 4, to = (k * SLOT + y) * SLOT * 4; for (let q = 0; q < SLOT * 4; q++) halves[to + q] = half(tex[o + q] || 0); }
  return { soup: out, n, full: true, pictures, bytes: bytes.buffer };
}
// (a file of whole triangles gives also { full, F, pictures, tex: its pictures one after another, as half floats })
export function frozenRead(buffer, most = FROZEN_MOST) {
  if (buffer.byteLength < F * 4 || buffer.byteLength % 4) throw new Error('it is not a mesh file of bbops live');
  const all = new Float32Array(buffer);
  if (all[1] === 2 && all[2] > 0) {
    const W = Math.round(all[2]), n = Math.max(0, Math.min(Math.round(all[0]) || 0, most)), pictures = Math.max(0, Math.min(SIDE * SIDE, Math.round(all[3]) || 0)), end = (Math.round(all[0]) + 1) * W * 4;
    if (W !== slimOf(FULL).F || buffer.byteLength < end + pictures * SLOT * SLOT * 8) throw new Error('it is a mesh file of another bbops live, or not whole');
    const soup = all.slice(0, (n + 1) * W);
    soup[0] = n; soup[1] = 0; soup[2] = 0; soup[3] = 0;
    return { soup, n, full: true, F: W, pictures, tex: new Uint16Array(buffer.slice(end, end + pictures * SLOT * SLOT * 8)) };
  }
  const n = Math.max(0, Math.min(Math.round(all[0]) || 0, Math.floor(all.length / F) - 1, most));
  const soup = all.length === (n + 1) * F ? all : all.slice(0, (n + 1) * F);
  soup[0] = n;
  return { soup, n, F };
}
export const frozenRows = (n) => Math.ceil((n + 1) / COOK_ACROSS);

// A line for an agent about every frozen node of a graph (tools/agent.mjs check), subnets and all.
export function frozenNodeLines(graph, NODES, at = '') {
  const lines = [], mb = (b) => (b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' kB');
  for (const [id, n] of Object.entries(graph?.nodes || {})) {
    if (n.frozen) lines.push(`Frozen: ${NODES[n.type]?.title || n.type} (${at}${id}) gives the mesh that was kept of it (${n.frozen.tris} triangles, ${mb(n.frozen.bytes)}); the nodes before it are not built.` +
      (n.frozen.moves ? ` It moved when it was frozen (${n.frozen.moves}) and stands still now.` : '') +
      (n.frozen.sig && frozenSig(graph, id) !== n.frozen.sig ? ' It or a node before it changed since, and that is not seen: Refresh frozen mesh in the studio, or take "frozen" off the node to have it live.' : ''));
    if (n.graph) lines.push(...frozenNodeLines(n.graph, NODES, `${at}${id} > `));
  }
  return lines;
}
