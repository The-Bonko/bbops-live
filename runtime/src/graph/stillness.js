// bbops live — what stands still and what moves (plan/smart-bake-viewport-1-jan-2027.md, choice A).
//
// When a graph is built every node is "still" or "moves". A node moves when it
//   - has keys on a slider,
//   - goes by the clock or by itself (a Time, an LFO, a Noise with a speed: `moves` of its definition),
//   - keeps a memory from step to step (a simulation, a block, a state: `state`, `pool`, `memory`),
//   - takes in what nobody knows ahead (the pointer, a sound, a camera, a film, a model that looks at one),
//   - or lies downstream of a node that moves, through any wire (a wire into a slider too).
// Everything else gives the same at every step while no hand changes a number: it stands still.
//
// It is read from the graph and the definitions alone, before anything is built, so that the build can go by it: a still
// part of a mesh chain is baked (smartbake.js), the studio marks it, and an agent reads it in `check`. Nothing a picture
// shows depends on it being right: a baked part is worked out again whenever what it really reads changes (core/still.js),
// so a node taken for still that moves after all costs time, never a wrong picture. tools/stillness.mjs holds the
// definitions to it: a node whose kernels read the clock has to say that it moves.

import { PORT } from './types.js';
import { isMuted } from './modulate.js';
import { trackOf } from './tracks.js';

const keysOn = (n) => Object.keys(n.keys || {}).filter((k) => trackOf(n, k) && !isMuted(n, k));

// Why a node moves of itself (not counting what comes in), or null: { kind, text }.
//   keys    keys on a slider          self    goes by the clock or by itself
//   memory  keeps a memory            live    takes in what nobody knows ahead
export function movesOfItself(n, def, wiredPort = () => false) {
  if (!n || !def || n.bypass) return null;
  const keys = keysOn(n);
  if (keys.length) return { kind: 'keys', text: `keys on "${keys[0]}"${keys.length > 1 ? ` and ${keys.length - 1} more` : ''}` };
  if (def.film || def.model) return { kind: 'live', text: def.film ? 'a camera or a film comes in' : 'looks at a picture with a model' };
  if (def.state || def.pool || def.memory || def.begin) return { kind: 'memory', text: 'keeps a memory from step to step' };
  const m = def.moves;
  if (typeof m === 'string' || Array.isArray(m)) {
    const on = [].concat(m).find((k) => !!+(n.params?.[k] ?? def.params?.[k]?.v ?? 0) || wiredPort(k));
    return on ? { kind: 'self', text: `moves by itself ("${on}" is not 0)` } : null;
  }
  if (m && def.stillIf?.(n.params || {}) && !['speed', 'driftX', 'driftY'].some(wiredPort)) return null;
  if (def.movesIf?.(n.params || {})) return { kind: 'self', text: 'reads the clock' };
  if (m) return { kind: 'self', text: def.group === 'Input' ? 'takes in what a visitor or a sound does' : 'goes by the clock' };
  if (n.says) return { kind: 'live', text: 'says what comes from elsewhere' };
  return null;
}

// graph: a flat graph (subnets opened). Gives why(id): null when the node stands still, else { kind, text, from }, where
// kind "after" means it only moves because `from` (the first moving node before it) does.
export function stillness(graph, NODES) {
  const nodes = graph?.nodes || {}, into = new Map();
  for (const w of graph?.wires || []) if (nodes[w.from[0]] && nodes[w.to[0]]) { if (!into.has(w.to[0])) into.set(w.to[0], []); into.get(w.to[0]).push(w); }
  const known = new Map();
  const why = (id) => {
    if (known.has(id)) return known.get(id);
    const n = nodes[id], def = n && NODES[n.type];
    if (!def) { known.set(id, null); return null; }
    known.set(id, { kind: 'memory', text: 'stands in a loop' }); // (a loop: what comes round is a memory)
    const list = into.get(id) || [];
    let is = movesOfItself(n, def, (k) => list.some((w) => w.to[1] === PORT + k));
    if (!is) {
      // (only what a bypassed node hands on counts for it)
      const reads = n.bypass ? list.filter((w) => w.to[1] === def.in?.[0]?.name) : list;
      for (const w of reads) {
        const up = why(w.from[0]);
        if (up) { is = { kind: 'after', text: `after ${NODES[nodes[up.from || w.from[0]].type]?.title || up.from || w.from[0]}`, from: up.from || w.from[0] }; break; }
      }
    }
    known.set(id, is);
    return is;
  };
  return { why, moves: (id) => !!why(id), all: () => Object.fromEntries(Object.keys(nodes).map((id) => [id, why(id)])) };
}

// The same for a graph as a person has it, subnets and all: { still: [ids], moves: { id: text } } of its own nodes (a
// subnet moves when anything inside it does, and says the reason of the first node inside that moves of itself).
// moved: `moves` of a built graph (compile.js), by the ids of the flat graph; sep: what stands between the id of a subnet
// and that of a node inside it.
export function stillnessOf(graph, moved, sep = '_') {
  const still = [], moves = {}, keys = Object.keys(moved || {});
  for (const [id, n] of Object.entries(graph?.nodes || {})) {
    let w = moved?.[id];
    if (!w && n.graph) { const inside = keys.filter((k) => k.startsWith(id + sep)); w = moved[inside.find((k) => !moved[k].startsWith('after ')) ?? inside[0]]; }
    if (w) moves[id] = w; else still.push(id);
  }
  return { still, moves };
}
// One or two lines for an agent (tools/agent.mjs check): what stands still, what moves and why.
export function motionLines(graph, moved, sep = '_') {
  const { still, moves } = stillnessOf(graph, moved, sep), ids = Object.keys(moves);
  if (!ids.length) return [`Nothing moves by itself: all ${still.length} nodes stand still, so a picture is worked out once and kept until a number changes.`];
  const own = ids.filter((id) => !moves[id].startsWith('after ')), after = ids.filter((id) => moves[id].startsWith('after '));
  const few = (list, n = 8) => list.slice(0, n).join(', ') + (list.length > n ? ` and ${list.length - n} more` : '');
  return [`Moves: ${own.length ? own.slice(0, 6).map((id) => `${id} (${moves[id]})`).join(', ') + (own.length > 6 ? ` and ${own.length - 6} more` : '') : 'nothing of itself'}${after.length ? `; and after them ${few(after)}` : ''}.`,
    still.length ? `Stands still: ${few(still, 12)}. What stands still is worked out once; a still part of a mesh chain is baked.` : 'Nothing stands still.'];
}
// … what a cooked mesh node holds still though it moves (`cooks` and `moves` of a built graph): one line each. A cooked
// node (Mesh Compact, Boolean, Bevel…) takes its mesh as a still copy, so wind before it is not seen after it.
export const froze = (feature) => (feature?.cooks || []).filter((c) => !c.auto).flatMap((c) => c.ins.filter((i) => i.bake && feature.moves?.[i.bake.from]).map((i) => ({ id: c.id, title: c.title, from: i.bake.from, fromTitle: i.bake.title, why: feature.moves[i.bake.from] })));
export function frozenLines(feature) {
  return froze(feature).map((f) => `${f.title} (${f.id}) freezes a part that moves: it takes ${f.fromTitle} (${f.from}) as a still copy, and that moves (${f.why}). What moves there by itself is not seen after ${f.id}: put the node that moves after it.`);
}
// … and what is baked by itself (`bakes` of a built graph, smartbake.js): one line each.
export function bakeLines(feature) {
  return (feature?.bakes || []).map((b) => b.slots
    ? `Only the real triangles: the mesh chain up to ${b.title} (${b.from}), before ${b.toTitle} (${b.to}), moves without making or losing triangles, so it is worked out live for the triangles that are there alone (a table of them, made again when a number changes which ones are there).`
    : `Baked: the mesh chain up to ${b.title} (${b.from}), before ${b.toTitle} (${b.to})${b.moves ? ', which moves' : ''}: worked out once, only its real triangles kept, and again when a number in it changes.`);
}
