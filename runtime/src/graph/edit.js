// bbops live — changing a graph.
//
// Every edit of a graph is a function here, on the plain JSON of the graph: add a node, wire it, set a
// parameter, take it away, fold nodes into a subnet, check the result. No page, no editor, no state of its
// own, so the studio and a script (or an agent) change a graph in exactly the same way. New editing logic
// belongs here, and not in the studio: the studio adds the mouse, the selection and the drawing.
//
//   import { describe } from './nodes.js';
//   const library = describe(), graph = { format: 2, nodes: {}, wires: [] };
//   const at = levelOf(graph, [], library);            // the top; ['n5'] is the inside of the subnet n5
//   const a = addNode(at, 'shape', 40, 80), b = addNode(at, 'blur', 280, 80), o = addNode(at, 'output', 520, 80);
//   connect(at, [a, 'out'], [b, 'source']); connect(at, [b, 'out'], [o, 'source']);
//   setParam(at, b, 'radius', 20);
//   validate(graph, library);                          // [] when nothing is wrong
//
// An edit changes the graph it is given, in place (take a structuredClone first to keep the old one), and
// nothing else. The same edits on the same graph give the same graph, ids included. What an edit gives back
// is named at each function; one that cannot be done gives null or false and leaves the graph as it was.
// A level inside a node of the library is locked: to look at, until makeEditable().

import { inferTypes, converts, PORT, portable, paramOf, sinkOf, takesIt } from './types.js';
import { SUM, asNode, driveOf, everyOf, inBeats, inSeconds, moveMotion, paramOfDrive, setDrive, shapeOf, sumNode } from './modulate.js';
import { MOST_CHANNELS, NOT_A_NAME, channelsOf, conductorIn, freshChannels, freshDrive, newChannel, tempoAt, tempoOf } from './conductor.js';
import { MOST_KEYS, limitsOf, trackOf } from './tracks.js';
import { DELAY_MOST, stepsOf } from './delay.js';
import { meant } from './advice.js';
import { outputFix, wrongType } from './remedy.js';
import { GLIDE, MOST_STATES, STATE, STATE_BY, STATE_NAME, canState, differing, differs, directorInto, directorNames, followersOf, glides, nameKey, nearest } from './states.js';
import { presetValues, presetable } from './presets.js';
import { letGo } from './style.js';
import { CODED, CODE_DEFAULTS, reslot, leftSlots, readSlots, writeSlots } from './codesliders.js';
import { varyWrong } from './vary.js';
import { shownComp } from './project.js';
import { defOf, insideOf, ends, flatten, flatOut, levelAt, safeName, emptySubnet, target, PATH } from './subnet.js';
import { modelNode, moveStep as moveModelStep, addPart as addModelPart, addClay as addModelClay, addPose as addModelPose } from './model.js';
import { strokesOf, strokesText, strokeOf } from './sculptstrokes.js';
import { modelToCm } from './modelcm.js';

export const PLUS = '+';        // the last port of a Subnet Input or Output: a wire there makes a new port
export const NODE_WIDE = 172;   // how wide the studio draws a node: what is added beside one keeps clear of it
const ROOM = 60;

// ---------------------------------------------------------------- a level
// The place an edit works at: { root, path, library, g, prefix, owner, locked }. g is the graph of that
// level, prefix what its nodes are called by in the flat graph, owner the subnet node around it (null at the
// top). Null when the path leads nowhere.
export function levelOf(root, path, library) {
  const at = levelAt(root, path, library);
  if (!at) return null;
  at.g.nodes ||= {}; at.g.wires ||= [];
  let g = root, locked = false;
  for (const id of path) { const n = g.nodes[id]; if (n.type !== 'subnet') locked = true; g = insideOf(n, library); }
  return { root, path, library, g: at.g, prefix: at.prefix, owner: at.owner, locked };
}
const def = (at, id) => defOf(at.g.nodes[id], at.library);
// The path of a node of this level, as graph.view and graph.camera hold it.
export const pathOf = (at, id) => [...at.path, id].join(PATH);
export const isEnd = (n) => n?.type === 'subin' || n?.type === 'subout';
// A Camera or a Camera Blend: one of those can be the camera of the project (graph.camera).
export const isCam = (type) => type === 'cameraview' || type === 'cameramix';
// Is the display flag of a graph on one of those?
export function camShown(root, library) {
  const path = String(root?.view || '').split(PATH), id = path.pop();
  return !!id && isCam(levelAt(root, path, library)?.g.nodes?.[id]?.type);
}
export function newId(g) { let i = 1; while (g.nodes['n' + i]) i++; return 'n' + i; }
const hasTypes = (library) => Object.values(library).some((d) => d.outs); // the library of an older runtime has none

// The types of the wires of a level, read from the flat graph (what goes through a subnet is only known there).
export function typesAt(at, flat = flatten(at.root, at.library)) {
  const { g, prefix, library } = at, ft = inferTypes(flat, library);
  const out = (id, port) => ft.out(...flatOut(prefix, g, id, port, library));
  const wants = (id, input) => {
    const d = def(at, id);
    if (paramOf(d, input)) return { type: 'value' };
    const i = d?.in.find((x) => x.name === input);
    return { type: i?.type || 'any', label: i?.label, takes: i?.takes };
  };
  return {
    out, wants,
    into(id, input) { const w = at.g.wires.find((x) => x.to[0] === id && x.to[1] === input); return w ? out(...w.from) : null; },
    wire(w) {
      const from = out(...w.from), to = wants(...w.to);
      return { from, to, converts: !takesIt(to.takes, from.type) && converts(from.type, to.type), label: !!(to.label && from.label && to.label !== from.label) };
    },
  };
}
// Points, a camera, a light, a surface and curves only go into an input that asks for them, and such an input takes nothing else.
// takes: a type that input takes besides (the Points of an Adjust node).
export const fits = (a, b, takes) => takesIt(takes, a) || !['points', 'camera', 'light', 'surface', 'cells', 'curves', 'volume', 'audio', 'mesh'].some((t) => (a === t) !== (b === t));

// ---------------------------------------------------------------- nodes
// Can a node of this type be added here? An Output only at the top (there may be
// several: each is a render of its own); the end nodes of a subnet come with it.
export function addable(at, type) {
  const d = at.library[type];
  return !!d && !d.hidden && !at.locked && !(d.sink && at.path.length);
}
// A new node; gives its id. params: what differs from how it starts, as an entry of the catalogue has it. From version 2 of its type on it remembers that version (see "version" in nodes.js).
export function addNode(at, type, x = 0, y = 0, params = null) {
  const { g, root, library } = at, id = newId(g), d = library[type];
  g.nodes[id] = { type, ...(d?.version > 1 ? { version: d.version } : null), x: Math.round(x), y: Math.round(y), params: { ...structuredClone(d?.fresh || {}), ...structuredClone(params || {}) } };
  if (type === 'subnet') Object.assign(g.nodes[id], { title: 'Subnet', graph: emptySubnet() });
  if (type === 'model') Object.assign(g.nodes[id], modelNode(), { params: {} }); // (a Model is a Subnet with a solid inside: model.js)
  if (type === 'conductor') Object.assign(g.nodes[id], { channels: freshChannels(), drives: { move: freshDrive() } });
  if (isCam(type) && root.camera === undefined) root.camera = pathOf(at, id); // the first camera is the one you look through
  return id;
}
// A block comes as a pair: a new Block Begin brings its End, and a new End its Begin, wired straight
// through with room for nodes in between. Gives the id of the other one, or null for any other node.
export function addPair(at, id) {
  const { g, library } = at, n = g.nodes[id], d = def(at, id);
  const other = d?.pair || Object.keys(library).find((t) => (d?.begin ? library[t].end : d?.end ? library[t].begin : false));
  if (!other) return null;
  const twin = addNode(at, other, n.x + (d.begin ? 1 : -1) * 2 * (NODE_WIDE + ROOM), n.y);
  const [b, e] = d.begin ? [id, twin] : [twin, id];
  g.nodes[b].block = e;
  connect(at, [b, def(at, b).out[0]], [e, def(at, e).in[0].name]);
  return twin;
}
// Take nodes away, with their wires. The two ends of a subnet stay. Says whether there was anything to do.
export function removeNodes(at, ids) {
  const { g, root, owner } = at;
  if (at.locked) return false;
  for (const id of ids) {
    if (isEnd(g.nodes[id])) continue;
    const me = pathOf(at, id);
    delete g.nodes[id];
    g.wires = g.wires.filter((w) => w.from[0] !== id && w.to[0] !== id);
    if (owner?.refs) owner.refs = owner.refs.filter((r) => r.node !== id);
    if (!owner && keeper(at)?.refs) { const top = keeper(at); top.refs = top.refs.filter((r) => r.node !== id); if (!top.refs.length) delete top.refs; }
    if (root.view === me || String(root.view || '').startsWith(me + PATH)) { delete root.view; delete root.viewOut; }
    if (!at.path.length && root.output === id) delete root.output;
    if (root.camera === me || String(root.camera || '').startsWith(me + PATH)) {
      // the camera you looked through is gone: another one of this level, else never chosen again
      const other = Object.keys(g.nodes).find((k) => isCam(g.nodes[k].type));
      if (other) root.camera = pathOf(at, other); else delete root.camera;
    }
  }
  return ids.length > 0;
}
// Nodes with the wires between them (and frames and notes), to paste here or elsewhere. Shares the nodes with the graph: keep it as JSON.
export function copyNodes(at, ids, notes = []) {
  const some = new Set(ids);
  return {
    nodes: Object.fromEntries(ids.filter((id) => !isEnd(at.g.nodes[id])).map((id) => [id, at.g.nodes[id]])),
    wires: at.g.wires.filter((w) => some.has(w.from[0]) && some.has(w.to[0])),
    ...(notes.length ? { notes: notes.map((id) => at.g.notes[id]) } : {}),
  };
}
// Put a copy into this level, a little to the side; gives the new ids.
export function pasteNodes(at, copy, dx = 30, dy = 30) {
  const { g, library } = at, map = {};
  if (at.locked) return [];
  copy = JSON.parse(JSON.stringify(copy));
  for (const [id, n] of Object.entries(copy.nodes)) {
    if (library[n.type]?.sink && !addable(at, n.type)) continue; // an Output only at the top
    map[id] = newId(g);
    g.nodes[map[id]] = { ...n, x: n.x + dx, y: n.y + dy };
  }
  // A copied Block Begin points at the copy of its End; without one it has none.
  for (const id of Object.values(map)) {
    const n = g.nodes[id];
    if (n.block) { if (map[n.block]) n.block = map[n.block]; else delete n.block; }
    for (const d of Object.values(n.drives || {})) if (d.pick && map[d.pick[0]]) d.pick[0] = map[d.pick[0]];
  }
  for (const w of copy.wires) if (map[w.from[0]] && map[w.to[0]]) g.wires.push({ from: [map[w.from[0]], w.from[1]], to: [map[w.to[0]], w.to[1]], ...(w.range ? { range: w.range } : {}), ...(w.add ? { add: true } : {}), ...(w.delay ? { delay: w.delay } : {}), ...(w.draw ? { draw: w.draw } : {}), ...(w.mute ? { mute: true } : {}) }); // (a muted wire stays muted)
  return Object.values(map);
}
// The frames and notes of a copy; gives the new ids.
export const pasteNotes = (at, copy, dx = 30, dy = 30) => (at.locked ? [] : (copy.notes || []).map((n) => addNote(at, n.kind, { ...n, x: n.x + dx, y: n.y + dy })));
// Switch 'bypass' (pass the first input on) or 'fold' (no picture on the node) of some nodes on or off; without
// "on" it goes on, or off when all of them have it. Says whether there was anything to do.
export function flagNodes(at, ids, flag, on) {
  const { g } = at;
  ids = ids.filter((id) => def(at, id) && !def(at, id).sink && !(flag === 'bypass' && isEnd(g.nodes[id])));
  if (!ids.length || (flag === 'bypass' && at.locked)) return false;
  on ??= !ids.every((id) => g.nodes[id][flag]);
  for (const id of ids) { if (on) g.nodes[id][flag] = true; else delete g.nodes[id][flag]; }
  return true;
}

// Freeze a mesh node (freeze.js): frozen = { src, tris, bytes, sig, moves } is the file its mesh was kept in; without it the
// node is live again. Says whether anything changed.
export function freezeNode(at, id, frozen = null) {
  const n = at.g.nodes[id];
  if (!n || at.locked || (!frozen && !n.frozen)) return false;
  if (frozen) n.frozen = { src: String(frozen.src), tris: Math.max(0, Math.round(+frozen.tris) || 0), bytes: Math.max(0, Math.round(+frozen.bytes) || 0), sig: String(frozen.sig || ''), ...(frozen.moves ? { moves: String(frozen.moves) } : null), ...(frozen.full ? { full: true } : null) }; else delete n.frozen;
  return true;
}

// ---------------------------------------------------------------- wires
// Wire an output to an input: connect(at, [id, output], [id, input]). An input takes one wire, so one that was
// there goes. 'p:' + a parameter is that parameter as an input. False when it does not fit.
// Inside a Model: move a step of its trunk to another place (model.js). Gives whether anything changed.
export function moveStep(at, id, to) {
  if (at.locked || at.owner?.kind !== 'model') return false;
  return moveModelStep(at.g, (n) => defOf(n, at.library), id, to);
}
// A part joins the Model you are in (model.js addPart): a node, wired to a free input of a Volume Combine with its own op
// and blend. Gives { id, of, input } or null.
export function addPart(at, node, how = {}) {
  if (at.locked || at.owner?.kind !== 'model') return null;
  const { wiresFrom, ...rest } = how, got = addModelPart(at.g, (n) => defOf(n, at.library), node, { ...rest, newId });
  // (a copy of a part: what feeds the sliders of that part feeds those of the copy, so it looks as the part does)
  if (got && wiresFrom) for (const w of at.g.wires.filter((x) => x.to[0] === wiresFrom && x.to[1].startsWith(PORT))) at.g.wires.push({ ...structuredClone(w), to: [got.id, w.to[1]] });
  return got;
}
// A Model made before it was in cm: every number inside it into cm of its own (modelcm.js), as it stands on a canvas of W
// by H now, so it stays where it is there and is the same shape on any other. Gives whether anything changed.
export function modelInCm(at, id, W, H) {
  const n = at.g.nodes[id];
  if (at.locked || n?.type !== 'subnet' || n.kind !== 'model' || n.space === 'cm' || !(W > 0 && H > 0)) return false;
  const renamed = {};
  at.g.nodes[id] = modelToCm(n, at.library, W, H, renamed);
  // (a knob of its own named as a place knob has another name now: the wires into it follow)
  for (const w of at.g.wires || []) if (w.to[0] === id && w.to[1].startsWith(PORT) && renamed[w.to[1].slice(PORT.length)]) w.to = [id, PORT + renamed[w.to[1].slice(PORT.length)]];
  return true;
}
// A Model in cm whose place follows its knobs at every step (on), so what it hits knows how fast it is dragged or a wire
// drives it, or one whose place is fixed numbers, as a Model made before 30 Dec has (off): modelcm.js. A new Model follows.
export function modelFollows(at, id, on = true) {
  const n = at.g.nodes[id];
  if (at.locked || n?.type !== 'subnet' || n.kind !== 'model' || n.space !== 'cm' || (n.motion === 'always') === !!on) return false;
  const m = { ...n }; if (on) m.motion = 'always'; else delete m.motion;
  at.g.nodes[id] = m;
  return true;
}
// The Sculpt of the Model shown (the clay of its Klei mode): the one there, or a new one at the end of its trunk.
export function addPose(at) {
  if (at.locked || at.owner?.kind !== 'model') return null;
  return addModelPose(at.g, { newId });
}
export function addClay(at) {
  if (at.locked || at.owner?.kind !== 'model') return null;
  return addModelClay(at.g, { newId });
}
// A texture onto a part of a Model (its mode Paint, a drag from the library onto it): a node of that type beside the part,
// wired into its "map", in place of one that was there. Gives the id of the new node, or null.
export function mapPart(at, part, type, params = null) {
  const p = at.g.nodes[part];
  if (at.locked || at.owner?.kind !== 'model' || p?.type !== 'shape3d' || !at.library[type]) return null;
  const old = (at.g.wires || []).find((w) => w.to[0] === part && w.to[1] === 'map');
  const id = addNode(at, type, (p.x || 0) - 260, (p.y || 0) + 40, params);
  if (old) at.g.wires = at.g.wires.filter((w) => w !== old);
  if (!connect(at, [id, 'out'], [part, 'map'])) { delete at.g.nodes[id]; if (old) at.g.wires.push(old); return null; }
  return id;
}
export function connect(at, from, to) {
  const { g, library, owner } = at;
  if (from[0] === to[0] || at.locked) return false;
  if (from[1] === PLUS && to[1] === PLUS) return false;
  if (from[1] !== PLUS && to[1] !== PLUS && hasTypes(library)) {
    const t = inferTypes(g, library), a = t.out(from[0], from[1]).type, b = t.wants(to[0], to[1]);
    if (!fits(a, b.type, b.takes)) return false;
  }
  // The states of a Text take a Blend Space and nothing else (states.js).
  if (paramOf(def(at, to[0]), to[1])?.says === 'space' && !(['blendspace', 'director'].includes(g.nodes[from[0]]?.type) && from[1] === STATE)) return false;
  // A wire from the "+" of the Input: a new input of the subnet, or (onto a
  // parameter) a new parameter of it, with the range and the value of that one.
  if (from[1] === PLUS) {
    const n = g.nodes[from[0]], k = paramOf(def(at, to[0]), to[1]), taken = endNames(at);
    if (n?.type !== 'subin') return false;
    if (k) {
      const p = def(at, to[0]).params[k], name = safeName(k, taken, 'value');
      // Its keys go out with it: what moves the slider is now outside.
      const inner = g.nodes[to[0]];
      if (owner) moveMotion(inner, k, owner, name);
      (n.knobs ||= []).push({ name, v: +(inner.params?.[k] ?? p.v), min: p.min, max: p.max, ...(p.help ? { help: p.help } : {}), ...(p.step ? { step: p.step } : {}), ...(p.soft ? { soft: [...p.soft] } : {}) });
      from = [from[0], name];
    } else {
      const name = safeName(to[1] === PLUS ? 'in' : to[1], taken, 'in');
      (n.ports ||= []).push({ name });
      from = [from[0], name];
    }
  }
  // A wire onto the "+" of the Output: a new output of the subnet.
  if (to[1] === PLUS) {
    const n = g.nodes[to[0]];
    if (n?.type !== 'subout') return false;
    const name = safeName(from[1], (n.ports || []).map((p) => p.name), 'out');
    (n.ports ||= []).push({ name });
    to = [to[0], name];
  }
  g.wires = g.wires.filter((w) => !(w.to[0] === to[0] && w.to[1] === to[1])); // an input takes one wire
  g.wires.push({ from, to });
  showPort(at, to);
  if (g.nodes[from[0]]?.type === 'director' && from[1] === STATE && to[1] === PORT + STATE) giveNames(at, to[0], from[0]);
  return true;
}
// A node that begins to follow a Director: when none of its states has a name of the Director, its states take the
// names of the Director in order, so they are linked by name from now on (states.js directorInto).
export function giveNames(at, id, dir) {
  const n = at.g.nodes[id], d = at.g.nodes[dir];
  if (!n?.states || !d) return false;
  const names = directorNames(d, at.library);
  if (n.states.some((st) => names.some((x) => nameKey(x) === nameKey(st.name)))) return false; // (already linked by name)
  n.states.forEach((st, i) => { if (names[i]) st.name = names[i]; });
  return true;
}
// ---------------------------------------------------------------- a state across several nodes
// A Director has followers: the nodes whose "state" it drives (states.js followersOf). A state of the Director is the
// state of that name on each of them, each with its own sliders: underneath it stays states per node, linked by name.
// Keep the followers as they stand now as the state j of the Director: a follower that has a state of that name gets
// its sliders now (what differs, and what changed since it came there), one that has none gets a new state of that name.
// nowOf(id): the numbers to keep of a follower, { param: number }, when those are not the ones written in it (keys).
// Gives the followers that were kept.
export function saveDirectorState(at, dir, j, nowOf = () => ({})) {
  const d = at.g.nodes[dir], names = d && directorNames(d, at.library), name = names?.[j];
  if (at.locked || !name) return [];
  const kept = [];
  for (const id of followersOf(at.g, dir)) {
    const n = at.g.nodes[id], df = def(at, id), now = { ...Object.fromEntries(differing(n).filter((k) => k in (n.params || {})).map((k) => [k, n.params[k]])), ...(nowOf(id) || {}) }, i = n.states.findIndex((st) => nameKey(st.name) === nameKey(name));
    if (i < 0) { if (saveState(at, id, { name, now, from: nearest(n) }) != null) kept.push(id); continue; }
    const here = n.states[i].params, was = n.was || {};
    for (const k of differing(n)) here[k] = structuredClone(now[k] ?? n.params[k] ?? df.params[k]?.v);
    for (const k of canState(df)) if (k in was && !(k in here) && !same(was[k] ?? df.params[k].v, n.params[k] ?? df.params[k].v)) {
      for (const st of n.states) st.params[k] = structuredClone(was[k] ?? df.params[k].v);
      here[k] = structuredClone(n.params[k] ?? df.params[k].v);
    }
    delete n.was;
    kept.push(id);
  }
  return kept;
}
// Put every follower on the state j of the Director, to change it: what moves "state" sleeps meanwhile (as a click on a
// state of one node does), so they stand still there. Gives the followers that went.
export function goDirectorState(at, dir, j) {
  const d = at.g.nodes[dir], name = d && directorNames(d, at.library)[j];
  if (at.locked || !name) return [];
  const went = [];
  for (const id of followersOf(at.g, dir)) {
    const n = at.g.nodes[id], i = n.states.findIndex((st) => nameKey(st.name) === nameKey(name));
    if (i < 0) continue;
    (n.mute ||= {})[STATE] = true;
    goState(at, id, i);
    went.push(id);
  }
  return went;
}
// Take wires of this level away (the wires themselves, as they are in the graph). Says whether any went.
export function unwire(at, wires) {
  if (at.locked) return false;
  const gone = new Set(wires), before = at.g.wires.length;
  at.g.wires = at.g.wires.filter((w) => !gone.has(w));
  return at.g.wires.length !== before;
}
// Two wires into the inputs of a node change places: the first two, from the top, that fit in each other's input.
// Two inputs of the same type go first, so the mask of a Blend stays where it is while a and b are both wired.
// Wires into parameters stay. False when there are no two that can.
export function swapInputs(at, id) {
  const { g, library } = at, d = def(at, id);
  if (at.locked || !d) return false;
  const typed = hasTypes(library), t = typed && typesAt(at), wants = (w) => t.wants(...w.to);
  const list = (d.in || []).map((i) => g.wires.find((w) => w.to[0] === id && w.to[1] === i.name)).filter(Boolean);
  const pairs = list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]));
  const into = (w, v) => { const i = wants(v); return fits(t.out(...w.from).type, i.type, i.takes); };
  const can = typed ? pairs.filter(([a, b]) => into(a, b) && into(b, a)) : pairs;
  const [a, b] = (typed && can.find(([x, y]) => wants(x).type === wants(y).type)) || can[0] || [];
  if (!a) return false;
  [a.to, b.to] = [b.to, a.to];
  return true;
}
// How a wire into a parameter works: range [what 0 becomes, what 1 becomes], and add: true to add to the slider
// instead of taking its place, and delay: how many seconds later it arrives (delay.js).
export function shapeWire(wire, { range, add, delay }) {
  if (range) { if (range[0] === 0 && range[1] === 1) delete wire.range; else wire.range = range; }
  if (add !== undefined) { if (add) wire.add = true; else delete wire.add; }
  if (delay !== undefined) { if (stepsOf(delay)) wire.delay = Math.min(DELAY_MOST, +delay); else delete wire.delay; }
}
// A wire the studio just made, by a hand, into a slider whose range is not 0 to 1: when what comes in surely goes from
// 0 to 1 (a mask: Noise, Falloff, Shape, Surface Masks, or a Map of one), it starts with the range of the slider, so a
// Noise into a gloss that goes to 5 shows at once. Its "0→ 1→" row shows it and changes it. A wire that brings units of
// its own (a Value, a Remap, an LFO, a sum) keeps 0 to 1, and so does every wire of a file or an agent: only the studio
// calls this, once, on a new wire. Says whether it gave one.
const ZERO_ONE = new Set(['noise', 'falloff', 'shape', 'surfacemasks']);
export function startRange(at, wire) {
  const { g, library } = at;
  if (!wire || wire.range || !wire.to[1].startsWith(PORT) || !hasTypes(library)) return false;
  const p = def(at, wire.to[0])?.params?.[wire.to[1].slice(PORT.length)];
  const [lo, hi] = p?.soft || [p?.min, p?.max];
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo || (lo === 0 && hi === 1)) return false;
  if (inferTypes(g, library).out(wire.from[0], wire.from[1]).type !== 'mono') return false;
  // (a Map passes on what is in its "source": follow it, as far as a few Maps)
  let id = wire.from[0];
  for (let i = 0; g.nodes[id]?.type === 'map' && i < 4; i++) id = g.wires.find((v) => v.to[0] === id && v.to[1] === 'source' && !v.mute)?.from[0];
  const n = g.nodes[id];
  if (!n || !ZERO_ONE.has(n.type)) return false;
  shapeWire(wire, { range: [lo, hi] });
  return true;
}
// The wire into the first input of a node: what a bypassed node passes on.
export function firstWire(at, id) { const d = def(at, id); return d?.in[0] && !d.in[0].aside && at.g.wires.find((w) => w.to[0] === id && w.to[1] === d.in[0].name); }
// The node lets go of all its wires. What came into its first input goes on to everything it fed.
export function shakeLoose(at, id) {
  const { g } = at, outs = g.wires.filter((w) => w.from[0] === id);
  if ((!outs.length && !g.wires.some((w) => w.to[0] === id)) || at.locked || isEnd(g.nodes[id])) return false;
  const first = firstWire(at, id);
  g.wires = g.wires.filter((w) => w.from[0] !== id && w.to[0] !== id);
  if (first) for (const o of outs) connect(at, first.from, o.to);
  return true;
}
// Put a node in between the two ends of a wire.
export function insertOn(at, wire, id) {
  const d = def(at, id);
  if (at.locked || !d?.in.length || !d.out.length) return false;
  unwire(at, [wire]);
  connect(at, wire.from, [id, d.in[0].name]); connect(at, [id, d.out[0]], wire.to);
  return true;
}
// The conversion on a wire becomes a Convert node, set to what the wire did. Gives its id.
export function insertConvert(at, wire, x, y, types = typesAt(at)) {
  const info = types.wire(wire);
  if (at.locked || !info.converts || !at.library.convert) return null;
  const id = addNode(at, 'convert', x, y);
  at.g.nodes[id].params.to = info.to.type;
  unwire(at, [wire]);
  connect(at, wire.from, [id, 'source']); connect(at, [id, 'out'], wire.to);
  return id;
}
// A new Output with nothing wired in shows nothing. Give it the end of the graph: the picked node, else the
// node furthest to the right that nothing reads yet, else what the shown Output gets. Gives the node it took.
export function feed(at, id, picked) {
  const { g, library, root } = at, d = def(at, id);
  const input = d?.in[0]?.name, gives = (n) => n !== id && g.nodes[n] && def(at, n)?.out.length;
  // The other way round: the first node of a picture on an Output that gets nothing goes into it (a new user expects to
  // see what was added). Only when nothing else feeds the Output and the new node feeds nothing yet.
  if (!d?.sink && d?.out.length && !g.wires.some((w) => w.from[0] === id)) {
    const empty = Object.keys(g.nodes).filter((n) => { const o = def(at, n); return o?.sink && o.in[0] && !g.wires.some((w) => w.to[0] === n); });
    if (empty.length === 1) connect(at, [id, d.out[0]], [empty[0], def(at, empty[0]).in[0].name]);
    return undefined; // (what it feeds is not a node to stand beside)
  }
  if (!d?.sink || !input) return undefined;
  const loose = Object.keys(g.nodes).filter((n) => gives(n) && !g.wires.some((w) => w.from[0] === n));
  const from = gives(picked) ? picked : loose.sort((a, b) => g.nodes[b].x - g.nodes[a].x)[0];
  if (from) { connect(at, [from, def(at, from).out[0]], [id, input]); return from; }
  const sink = at.path.length ? undefined : sinkOf(root, library);
  const w = g.wires.find((x) => x.to[0] === sink && x.to[0] !== id && x.to[1] === input);
  if (w) connect(at, w.from, [id, input]);
  return w?.from[0];
}

// ---------------------------------------------------------------- one sentence per node
// "why" beside the type of a node: one sentence of what it does and why, plain text (never HTML). By a person in the
// studio it is a wish for that node: "whyBy": "person" says so, and an agent reads such a sentence as an instruction
// (AGENTS.md). Written by an agent it is a note of what it made. Empty takes it away. Says whether anything changed.
export const WHY_MOST = 300;
const plainText = (text) => String(text ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
export const plainWhy = (text) => plainText(text).slice(0, WHY_MOST);
// How many characters of a sentence plainWhy leaves out (0: none), so whoever writes one can say so (Codex, 30 Dec: notes
// of 4,000 characters in a why kept their first 300 without a word).
export const whyCut = (text) => Math.max(0, plainText(text).length - WHY_MOST);
export function setWhy(at, id, text, by = null) {
  const n = at.g.nodes[id], v = plainWhy(text);
  if (!n || at.locked) return false;
  if ((n.why ?? '') === v && (n.whyBy ?? null) === (v ? by : null)) return false;
  if (v) n.why = v; else delete n.why;
  if (v && by) n.whyBy = by; else delete n.whyBy;
  return true;
}

// ---------------------------------------------------------------- parameters
// Write a number, a colour, a choice or a text. A parameter of a subnet is written where it lives (see target in
// subnet.js). False when the node has no such parameter or no such choice. It is the slider itself: keys, a Drive
// or a wire on that parameter go before it.
export function setParam(at, id, k, v) {
  const p = def(at, id)?.params?.[k], t = p && target(at.prefix, at.g, id, k, at.library);
  if (!t || at.locked || (p.choice && !p.choice.map(String).includes(String(v)))) return false;
  writeParam(t, v);
  if (k === 'code') tidySlots(at, id);
  return true;
}
// Every node of this level, and of the subnets in it, that takes a field on a slider able to read it per pixel but
// still reads it at the middle (a node made before 27 Dec 2026, or one switched back): switched to "each". Only nodes
// with such a wire change. Gives the ids that changed (with the path of a subnet in front: "s/id").
const FIELDS = new Set(['mono', 'vector', 'color']);
export function fieldsPerPixel(at) {
  if (at.locked) return [];
  const done = [];
  const walk = (g, path) => {
    const types = inferTypes(g, at.library);
    for (const [id, n] of Object.entries(g.nodes || {})) {
      if (n.type === 'subnet' && n.graph) walk(n.graph, path + id + PATH);
      const d = defOf(n, at.library);
      if (!d?.params?.fieldat || String(n.params?.fieldat ?? d.params.fieldat.v) === 'each') continue;
      const takes = (g.wires || []).some((w) => w.to[0] === id && !w.mute && w.to[1].startsWith(PORT) && d.params[w.to[1].slice(PORT.length)]?.perPixel && FIELDS.has(types.into(id, w.to[1])?.type));
      if (takes) { (n.params ||= {}).fieldat = 'each'; done.push(path + id); }
    }
  };
  walk(at.g, '');
  return done;
}
// Every parameter of some nodes back to where a new node of that type starts (its `fresh` values, else the default).
// Files and meshes stay, and so do wires, keys and drives: they sit beside the value. Says whether anything changed.
export function resetParams(at, ids) {
  if (at.locked) return false;
  let any = false;
  for (const id of ids) {
    const n = at.g.nodes[id], d = def(at, id);
    if (!n?.params || !d || isEnd(n) || n.type === 'subnet' || n.type === 'comp') continue;
    for (const [k, p] of Object.entries(d.params)) {
      if (p.file || p.asset || !(k in n.params)) continue;
      const v = d.fresh && k in d.fresh ? structuredClone(d.fresh[k]) : undefined;
      if (JSON.stringify(n.params[k]) === JSON.stringify(v)) continue;
      if (v === undefined) delete n.params[k]; else n.params[k] = v;
      any = true;
    }
  }
  return any;
}
// The same for a target that is known already: { node, param }, with "state" the state a change goes into when it is
// not the one where the slider "state" stands. In a node with states a slider that differs is written into that
// state. What it was is remembered until you go to another state: a new state leaves this one as it was.
export function writeParam(t, v) {
  const { node, param } = t, params = (node.params ||= {});
  if (node.states && param === STATE) { if (nearest(node) !== nearest(node, v)) delete node.was; } else if (node.states && !(node.type === 'subnet' && !knobOf(node, param))) {
    const mine = differs(node, param) ? node.states[t.state ?? nearest(node)].params : params;
    const old = mine[param] ?? (node.type === 'subnet' ? knobOf(node, param).v : undefined);
    if (!(param in (node.was || {}))) (node.was ||= {})[param] = old ?? null; // null: it stood at its default
    mine[param] = v;
  }
  if (node.style && JSON.stringify(params[param]) !== JSON.stringify(v)) letGo(node, param); // it followed a name of the style
  // The code of a Kernel, a Point Code or a Volume Code: every slider keeps its slot by its name (codesliders.js).
  if (param === 'code' && CODED[node.type] && typeof v === 'string' && v !== params.code) params.slots = reslot(params.slots, params.code ?? CODE_DEFAULTS[node.type] ?? '', v, CODED[node.type]);
  params[param] = v;
}
// The slots of names that left the code and hold nothing (no value of their own, no wire, drive, key or knob of a subnet
// pointing at them) are given back, so a new name can have one. One that holds something stays: type its name back and
// it is there again. Gives the names given back.
export function tidySlots(at, id) {
  const n = at.g.nodes[id];
  if (!n || !CODED[n.type] || !n.params?.slots) return [];
  const back = [], keep = readSlots(n.params.slots), owner = keeper(at);
  for (const [name, slot] of leftSlots(n.params.slots, n.params.code ?? '')) {
    const held = slot in n.params || n.drives?.[slot] || n.keys?.[slot]?.length || n.states?.some((st) => slot in (st.params || {})) ||
      at.g.wires.some((w) => w.to[0] === id && w.to[1] === PORT + slot) || (owner?.refs || []).some((r) => r.node === id && r.param === slot);
    if (!held) { delete keep[name]; back.push(name); }
  }
  if (back.length) n.params.slots = writeSlots(keep);
  return back;
}
// A value of a slider on tall screens or tablets only (core/screens.js): node.screens.tall or .tablet, beside its
// parameters. null takes it away, so the slider is the same as on the wide screen there again.
export function writeScreen(t, screen, v) {
  const { node, param } = t;
  if (v === null || v === undefined) {
    if (!node.screens?.[screen]) return;
    delete node.screens[screen][param];
    if (!Object.keys(node.screens[screen]).length) delete node.screens[screen];
    if (!Object.keys(node.screens).length) delete node.screens;
    return;
  }
  ((node.screens ||= {})[screen] ||= {})[param] = v;
}
// Put a node on one of its presets (presets.js), by name; null is its defaults. It writes the sliders once, as setParam does.
export function applyPreset(at, id, name) {
  const d = def(at, id), preset = name === null ? null : d?.presets?.find((s) => s.name === name);
  if (!d || at.locked || preset === undefined) return false;
  for (const [k, v] of Object.entries(presetValues(d, preset))) setParam(at, id, k, v);
  return true;
}
const knobOf = (n, k) => ends(n.graph).inn?.knobs?.find((x) => x.name === k);

// ---------------------------------------------------------------- states
// A node kept in a few positions, with one slider "state" that glides between them (states.js). All of these
// change the list; what the slider "state" of the node stands at goes along, and so do its keys.
const eachStop = (n, f) => { // f: where a whole state goes to; a place in between stays, within the list
  const max = n.states.length - 1, to = (v) => Math.min(max, Math.max(0, Number.isInteger(v) ? f(v) : v));
  n.params[STATE] = to(+n.params[STATE] || 0);
  for (const key of n.keys?.[STATE] || []) key.v = to(key.v);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const firstFree = (n) => { let i = n.states.length + 1; while (n.states.some((s) => s.name === 'State ' + i)) i++; return 'State ' + i; };
// Keep the node as it stands as a new state, and go there. The sliders that changed since you came to the state you
// were on are what differs; that state gets back what they were. now: the numbers to keep, { param: number }, when
// those are not the ones written in the node (keys, or a place between two states). from: the state you were on.
// Gives the place of the new one, or null.
export function saveState(at, id, { name, now = {}, from } = {}) {
  const n = at.g.nodes[id], d = n && def(at, id), can = canState(d);
  if (at.locked || !can.length || n.states?.length >= MOST_STATES) return null;
  const params = (n.params ||= {});
  if (!n.states) { // a new list of states goes to the state a wire asks for on a spring (states.js, GLIDE)
    n.states = [{ name: name || 'State 1', params: {} }]; params[STATE] = 0; delete n.was;
    if (!d.params[GLIDE]) params[GLIDE] = 'spring'; // (a Text too: it springs on the page, index.js)
    return 0;
  }
  const i = from ?? nearest(n), here = n.states[i].params, was = n.was || {}, made = {};
  const before = (k) => (k in was ? was[k] ?? d.params[k].v : null);
  for (const k of differing(n)) {
    made[k] = now[k] ?? here[k];
    if (k in was) here[k] = before(k);
  }
  for (const k of can) if (k in was && !(k in made) && !same(before(k), params[k] ?? d.params[k].v)) {
    made[k] = params[k] ?? d.params[k].v;
    for (const s of n.states) s.params[k] = before(k);
  }
  n.states.push({ name: name || firstFree(n), params: structuredClone(made) });
  delete n.was;
  Object.assign(params, structuredClone(made));
  params[STATE] = n.states.length - 1;
  return params[STATE];
}
// Put the node on a state: its slider "state" goes there, and what you change from here on goes into that one.
export function goState(at, id, i) {
  const n = at.g.nodes[id];
  if (at.locked || !n?.states?.[i]) return false;
  delete n.was;
  n.params[STATE] = i;
  Object.assign(n.params, structuredClone(n.states[i].params));
  return true;
}
// Renaming a state renames it in a Director that drives this node too (its list and its cue lines), and in the other
// nodes that Director drives: they stay linked by name (states.js, directorInto).
export function renameState(at, id, i, name) {
  const s = at.g.nodes[id]?.states?.[i];
  if (at.locked || !s || !String(name).trim()) return false;
  const was = s.name, to = String(name).trim().replace(/[,>#]/g, ' ').trim() || s.name, dir = directorInto(at.g, id, at.library);
  s.name = to;
  const j = dir ? dir.matched.findIndex((x) => x === i) : -1;
  if (j >= 0) {
    renameInDirector(at.g.nodes[dir.from], j, dir.names, to);
    for (const other of followersOf(at.g, dir.from)) if (other !== id) for (const t of at.g.nodes[other].states) if (nameKey(t.name) === nameKey(was)) t.name = to;
  }
  return true;
}
// A state of a Director gets another name: in its list, and wherever a cue line names it as from or to.
export function renameInDirector(d, j, names, to) {
  const was = names[j];
  if (!d || was === undefined) return;
  const list = [...names]; list[j] = to;
  d.params ||= {}; d.params.states = list.join(', ');
  const word = to.replace(/\s+/g, ''), is = (w) => nameKey(w) === nameKey(was);
  if (typeof d.params.cues === 'string') d.params.cues = d.params.cues.split('\n').map((line) => line.replace(/^(\s*)(\S+)(\s*>\s*)(\S+)/, (all, a, from, b, into) => (line.trim().startsWith('#') ? all : a + (is(from) ? word : from) + b + (is(into) ? word : into)))).join('\n');
}
// Change the order, which is the way "state" glides: the state at i changes places with the one at j.
export function moveState(at, id, i, j) {
  const n = at.g.nodes[id], list = n?.states;
  if (at.locked || !list?.[i] || !list[j] || i === j) return false;
  [list[i], list[j]] = [list[j], list[i]];
  eachStop(n, (v) => (v === i ? j : v === j ? i : v));
  return true;
}
// ---------------------------------------------------------------- interaction
// "+ Interaction" on a node with states (the quick way of Spline: on hover, go to that state, with a spring). It writes
// ordinary nodes beside it, which you can open and change: what feels it (a Button on "plain" with this node as its
// area for hover, click and drag; a Key for a key), a Director with the states of this node and a cue line or two, and
// a wire from the "state" of the Director into the slider "state" of the node, which goes on "stateglide" (states.js).
// More interactions on the same node add cues to the same Director. on: 'hover', 'click', 'drag' or 'key'; to: the
// number of the state to go to; key: for 'key' (a choice of the Key node); glide: 'spring' or 'jump'.
// Gives { director, feels } (the ids), or null when it cannot (no states, or nothing to feel it with).
export const INTERACTIONS = ['hover', 'click', 'drag', 'key'];
export function addInteraction(at, id, { on = 'hover', to = 1, key = 'space', glide = 'spring' } = {}) {
  const { g, library } = at, n = g.nodes[id];
  if (at.locked || !glides(n) || !INTERACTIONS.includes(on) || !n.states[to]) return null;
  const names = n.states.map((s) => s.name.replace(/[,>#]/g, ' ').trim() || 'state'), home = nearest(n, 0) === to ? (to ? 0 : 1) : 0;
  // The Director this node already listens to, or a new one.
  const into = (g.wires || []).find((w) => w.to[0] === id && w.to[1] === PORT + STATE);
  let dir = into && g.nodes[into.from[0]]?.type === 'director' && into.from[1] === STATE ? into.from[0] : null;
  const x = +n.x || 0, y = +n.y || 0;
  if (!dir) {
    dir = addNode(at, 'director', x - 280, y + 200, { states: names.join(', '), cues: '', start: home });
    g.wires = (g.wires || []).filter((w) => w !== into);
    g.wires.push({ from: [dir, STATE], to: [id, PORT + STATE] });
  }
  const d = g.nodes[dir], used = new Set((g.wires || []).filter((w) => w.to[0] === dir).map((w) => w.to[1]));
  // (a Director that is there: the states it lacks are added to it, by name: states.js links them by name)
  const have = directorNames(d, library), lack = [names[to], names[home]].filter((x, k, all) => all.indexOf(x) === k && !have.some((h) => nameKey(h) === nameKey(x)));
  if (lack.length && have.length + lack.length <= MOST_STATES) d.params.states = [...have, ...lack].join(', ');
  const input = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].find((k) => !used.has(k));
  if (!input) return null;
  // What feels it.
  let feels, out;
  if (on === 'key') { feels = addNode(at, 'key', x - 560, y + 200 + 140 * used.size, { key }); out = 'age'; }
  else if (renderOf(g, id)) { // an object of a model: an Object Pick on the "id" of the Render Mesh that draws it
    const r = renderOf(g, id);
    feels = Object.keys(g.nodes).find((k) => g.nodes[k].type === 'objectpick' && (g.wires || []).some((w) => w.from[0] === r && w.from[1] === 'id' && w.to[0] === k && w.to[1] === 'id'));
    if (!feels) { feels = addNode(at, 'objectpick', x - 560, y + 200 + 140 * used.size, { object: '' }); g.wires.push({ from: [r, 'id'], to: [feels, 'id'] }); }
    out = on === 'hover' ? 'over' : on === 'drag' ? 'down' : 'click';
  } else {
    const area = Object.keys(library[n.type]?.types || { out: 1 })[0] || 'out';
    const t = hasTypes(library) ? inferTypes(g, library).out(id, area).type : 'mono';
    if (!['mono', 'color'].includes(t)) return null; // (a camera or a light has no area to feel: a Key does)
    if (on === 'drag') { feels = addNode(at, 'drag', x - 560, y + 200 + 140 * used.size, {}); out = 'held'; g.wires.push({ from: [id, area], to: [feels, 'area'] }); }
    else {
      feels = Object.keys(g.nodes).find((k) => g.nodes[k].type === 'button' && g.nodes[k].params?.mode === 'plain' && (g.wires || []).some((w) => w.from[0] === id && w.to[0] === k && w.to[1] === 'area'));
      if (!feels) { feels = addNode(at, 'button', x - 560, y + 200 + 140 * used.size, { mode: 'plain' }); g.wires.push({ from: [id, area], to: [feels, 'area'] }); }
      out = on === 'hover' ? 'hover' : 'click';
    }
  }
  g.wires.push({ from: [feels, out], to: [dir, input] });
  const there = names[to].replace(/\s+/g, ''), back = names[home].replace(/\s+/g, ''); // (a cue line names a state without spaces)
  const lines = on === 'hover' || on === 'drag'
    ? [`${back} > ${there} when ${input} > 0.5`, `${there} > ${back} when ${input} < 0.5`]
    : [`${back} > ${there} on ${input}`, `${there} > ${back} on ${input}`];
  d.params.cues = [String(d.params.cues || '').trim(), `# ${on}${on === 'key' ? ' ' + key : ''}: to ${there}`, ...lines].filter(Boolean).join('\n');
  n.params ||= {};
  n.params[GLIDE] = glide === 'jump' ? 'jump' : 'spring';
  if (n.mute?.[STATE]) { delete n.mute[STATE]; if (!Object.keys(n.mute).length) delete n.mute; } // (a click on a state put it to sleep)
  return { director: dir, feels };
}
// The Render Mesh that draws a node: the node itself, or the first one its mesh goes into (through other nodes of the mesh).
function renderOf(g, id) {
  if (g.nodes[id]?.type === 'rendermesh') return id;
  const seen = new Set([id]), todo = [id];
  while (todo.length) {
    const at = todo.shift();
    for (const w of g.wires || []) if (w.from[0] === at && !seen.has(w.to[0]) && g.nodes[w.to[0]]) {
      if (g.nodes[w.to[0]].type === 'rendermesh' && w.to[1] === 'mesh') return w.to[0];
      if (['mesh', 'source', 'a', 'b'].includes(w.to[1]) || /^mesh/.test(w.to[1])) { seen.add(w.to[0]); todo.push(w.to[0]); }
    }
  }
  return null;
}
// Take a state away. With one left there is nothing to glide between: the node stands in that one, and what moved
// "state" goes. With the last one the node has no states any more.
export function removeState(at, id, i) {
  const n = at.g.nodes[id];
  if (at.locked || !n?.states?.[i]) return false;
  delete n.was;
  n.states.splice(i, 1);
  if (n.states.length > 1) eachStop(n, (v) => (v > i ? v - 1 : v));
  if (n.states.length) Object.assign(n.params, structuredClone(n.states[nearest(n)].params));
  if (n.states.length < 2) {
    moveMotion(n, STATE, null);
    delete n.params[STATE_BY]; delete n.params[STATE_NAME];
    at.g.wires = at.g.wires.filter((w) => !(w.to[0] === id && w.to[1] === PORT + STATE));
    if (n.ports) { n.ports = n.ports.filter((k) => k !== STATE); if (!n.ports.length) delete n.ports; }
    if (n.states.length) { n.states[0].params = {}; n.params[STATE] = 0; } else { delete n.states; delete n.params[STATE]; }
  }
  return true;
}
// Let a slider differ between the states, or be the same in all of them. When it starts to differ, the other states
// get what it was when you came to this one; when it stops, all get what it is here.
export function splitState(at, id, k, on, from) {
  const n = at.g.nodes[id], d = n && def(at, id);
  if (at.locked || !glides(n) || !canState(d).includes(k) || differs(n, k) === !!on) return false;
  const i = from ?? nearest(n), v = (differs(n, k) ? n.states[i].params[k] : n.params[k]) ?? d.params[k].v;
  if (on) n.states.forEach((s, j) => { s.params[k] = structuredClone(j !== i && n.was && k in n.was ? n.was[k] ?? d.params[k].v : v); });
  else { for (const s of n.states) delete s.params[k]; n.params[k] = v; }
  if (n.was) delete n.was[k];
  return true;
}

// A wire into a parameter makes that parameter a port of its node.
export function showPort(at, to) {
  const n = at.g.nodes[to[0]], k = paramOf(def(at, to[0]), to[1]);
  if (n && k && !n.ports?.includes(k)) (n.ports ||= []).push(k);
}
// Show a parameter as a port, or take the port (and its wire) away again. Null when that cannot be done,
// else { wires }: did a wire come or go along?
export function togglePort(at, id, k) {
  const { g, owner } = at, n = g.nodes[id];
  if (!n || at.locked || !portable(def(at, id)?.params?.[k])) return null;
  if (!n.ports?.includes(k)) { (n.ports ||= []).push(k); return { wires: false }; }
  n.ports = n.ports.filter((x) => x !== k);
  if (!n.ports.length) delete n.ports;
  const before = g.wires.length;
  // The parameter of the subnet that only drove this one gives its keys back.
  const w = g.wires.find((x) => x.to[0] === id && x.to[1] === PORT + k), src = w && g.nodes[w.from[0]];
  if (src?.type === 'subin' && owner && g.wires.filter((x) => x.from[0] === w.from[0] && x.from[1] === w.from[1]).length === 1) moveMotion(owner, w.from[1], n, k);
  g.wires = g.wires.filter((x) => !(x.to[0] === id && x.to[1] === PORT + k));
  return { wires: g.wires.length !== before };
}
// Two sliders that are one ("set driver", "set driven" in the studio): one number feeds both. It is what already feeds the
// first one, else a Value node made for it with the number (and the keys or the Drive) of the first. from and to are
// [node, parameter] on this level. Gives { value: id of the Value node or null }, or null when it cannot be.
export function linkParams(at, from, to) {
  const { g } = at, [a, k] = from, [b, j] = to, n = g.nodes[a], m = g.nodes[b];
  if (at.locked || !n || !m || (a === b && k === j)) return null;
  const p = def(at, a)?.params?.[k], q = def(at, b)?.params?.[j];
  if (!portable(p) || !portable(q)) return null;
  const fed = g.wires.find((w) => w.to[0] === a && w.to[1] === PORT + k && !w.add);
  if (fed && fed.from[0] === b) return null;
  // (what feeds the first one may itself be fed by the second: a wire from it into the second would be a loop)
  if (fed) {
    const up = new Set([fed.from[0]]);
    for (let grew = true; grew;) { grew = false; for (const w of g.wires) if (up.has(w.to[0]) && !up.has(w.from[0])) { up.add(w.from[0]); grew = true; } }
    if (up.has(b)) return null;
  }
  let source = fed?.from, made = null;
  if (!source) {
    made = addNode(at, 'value', n.x - (NODE_WIDE + ROOM), n.y, { value: n.params?.[k] ?? p.v });
    moveMotion(n, k, g.nodes[made], 'value');
    if (!n.ports?.includes(k)) togglePort(at, a, k);
    source = [made, 'out'];
    if (!connect(at, source, [a, PORT + k])) return null;
  }
  g.wires = g.wires.filter((w) => !(w.to[0] === b && w.to[1] === PORT + j && !w.add));
  if (!m.ports?.includes(j)) togglePort(at, b, j);
  if (!connect(at, source, [b, PORT + j])) return null;
  if (fed?.range) g.wires[g.wires.length - 1].range = [...fed.range];
  if (fed?.delay) g.wires[g.wires.length - 1].delay = fed.delay; // (one number, at the same moment in both)
  return { value: made };
}
// A free place in front of a node, for what is going to feed it.
function before(g, n) {
  const x = n.x - NODE_WIDE - 70, below = Object.values(g.nodes).filter((o) => Math.abs(o.x - x) < NODE_WIDE).map((o) => o.y);
  let y = n.y; while (below.some((b) => Math.abs(b - y) < 130)) y += 140;
  return { x, y };
}
// The Drive of a slider becomes a Modulate node with a wire to that slider: the same numbers, now to be seen. Gives its id.
// A wire that added to the slider as well goes on doing so, through a Math that adds the two up.
export function openDrive(at, id, k) {
  const { g } = at, n = g.nodes[id], d = driveOf(n, k);
  if (!d || at.locked) return null;
  const was = g.wires.find((w) => w.to[0] === id && w.to[1] === PORT + k && w.add);
  let sum = null;
  if (was) { sum = newId(g); g.nodes[sum] = { ...sumNode(), ...before(g, n), ports: ['value'] }; }
  const made = newId(g);
  g.nodes[made] = { ...asNode(d), ...before(g, sum ? g.nodes[sum] : n) };
  if (d.source === 'value' && d.pick && g.nodes[d.pick[0]]) g.wires.push({ from: [...d.pick], to: [made, 'value'] });
  g.wires = g.wires.filter((w) => !(w.to[0] === id && w.to[1] === PORT + k));
  if (sum) g.wires.push({ from: was.from, to: [sum, SUM], ...(was.range ? { range: was.range } : {}), ...(was.delay ? { delay: was.delay } : {}) }, { from: [made, 'out'], to: [sum, 'a'] });
  g.wires.push({ from: [sum || made, 'out'], to: [id, PORT + k], ...(d.add ? { add: true } : {}) });
  showPort(at, [id, PORT + k]);
  setDrive(n, k, null);
  return made;
}
// The keys of a slider become a Keys node with a wire to that slider. Everything that made the slider move goes
// along: what comes after the last key, a Drive, and a wire that added to it. Gives its id, or null when there are
// no keys, or when the slider takes no wire (a colour, a choice, a number of a Text).
export function pullKeys(at, id, k) {
  const { g, library } = at, n = g.nodes[id], p = def(at, id)?.params?.[k], t = p && target(at.prefix, g, id, k, library);
  if (!t || at.locked || !portable(p) || !trackOf(t.node, t.param) || n.type === 'keys') return null;
  const made = newId(g), value = +(t.node.params?.[t.param] ?? p.v), { min, max } = limitsOf(p, (q) => t.node.params?.[q]);
  g.nodes[made] = { type: 'keys', ...before(g, n), params: { value, ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) }, ranges: { value: [...(n.ranges?.[k] || p.soft || [min ?? 0, max ?? 1])] } };
  if (library.keys.version > 1) g.nodes[made].version = library.keys.version;
  moveMotion(t.node, t.param, g.nodes[made], 'value');
  const was = g.wires.find((w) => w.to[0] === id && w.to[1] === PORT + k);
  if (was) {
    g.wires = g.wires.filter((w) => w !== was);
    if (was.add) { g.wires.push({ ...was, to: [made, PORT + 'value'] }); showPort(at, [made, PORT + 'value']); }
  }
  g.wires.push({ from: [made, 'out'], to: [id, PORT + k] });
  showPort(at, [id, PORT + k]);
  return made;
}

// ---------------------------------------------------------------- the Conductor (conductor.js)
const channelOf = (n, name) => channelsOf(n).find((c) => c.name === name);
const channelWord = (n, text, not) => safeName(text, [...NOT_A_NAME, ...channelsOf(n).map((c) => c.name).filter((x) => x !== not)], 'channel');
// A new channel of a Conductor: { name, v, min, max, soft, step, help }. Gives its name, or null.
export function addChannel(at, id, { name = 'channel', ...more } = {}) {
  const n = at.g.nodes[id];
  if (at.locked || n?.type !== 'conductor' || channelsOf(n).length >= MOST_CHANNELS) return null;
  const c = newChannel(channelWord(n, name), more);
  (n.channels ||= []).push(c);
  return c.name;
}
// Change a channel: patch { name, v, min, max, soft, help }, or null to take it away with its wires. A new name goes into
// every wire and every Drive that used the old one. False when there is none.
export function setChannel(at, id, name, patch) {
  const { g } = at, n = g.nodes[id], c = n?.type === 'conductor' && channelOf(n, name);
  if (!c || at.locked) return false;
  const mine = (w) => w.from[0] === id && w.from[1] === name || w.to[0] === id && w.to[1] === PORT + name;
  const heard = Object.values(g.nodes).flatMap((o) => Object.values(o.drives || {})).filter((d) => d.pick?.[0] === id && d.pick[1] === name);
  if (patch === null) {
    n.channels = n.channels.filter((x) => x !== c);
    g.wires = g.wires.filter((w) => !mine(w));
    for (const d of heard) delete d.pick;
    moveMotion(n, name, null);
    for (const o of [n.params, n.ranges, n.was, ...(n.states || []).map((s) => s.params)]) if (o) delete o[name];
    if (n.ports) { n.ports = n.ports.filter((k) => k !== name); if (!n.ports.length) delete n.ports; }
    return true;
  }
  const { name: to, ...rest } = patch;
  for (const [k, v] of Object.entries(rest)) if (v === undefined || v === '') delete c[k]; else c[k] = v;
  if (c.min > c.max) [c.min, c.max] = [c.max, c.min];
  const next = to === undefined ? name : channelWord(n, to, name);
  if (next === name) return true;
  for (const w of g.wires.filter(mine)) { if (w.from[0] === id) w.from = [id, next]; else w.to = [id, PORT + next]; }
  for (const d of heard) d.pick = [id, next];
  moveMotion(n, name, n, next);
  for (const o of [n.params, n.ranges, n.was, ...(n.states || []).map((s) => s.params)]) if (o && name in o) { o[next] = o[name]; delete o[name]; }
  if (n.ports) n.ports = n.ports.map((k) => (k === name ? next : k));
  c.name = next;
  return true;
}
// One place up (-1) or down (1).
export function moveChannel(at, id, name, step) {
  const list = at.g.nodes[id]?.channels, i = list?.findIndex((c) => c.name === name) ?? -1;
  if (at.locked || i < 0 || !list[i + step]) return false;
  [list[i], list[i + step]] = [list[i + step], list[i]];
  return true;
}
// A slider goes to a Conductor: what moves it (its keys, its Drive, a wire that adds) or else the number itself becomes a
// channel, with a wire back, and the picture stays as it was. to: which Conductor; left out: the first of this level, or
// a new one. Keys alone, or a Drive alone, become a movement between 0 and 1 with their numbers on the wire, so that the
// channel can go to other sliders too. Gives { id, name }, or null when the slider takes no wire or has one already.
export function canConduct(at, id, k) {
  const { g, library } = at, n = g.nodes[id], p = def(at, id)?.params?.[k], t = p && target(at.prefix, g, id, k, library);
  return !!t && !at.locked && portable(p) && n.type !== 'conductor' && !(glides(t.node) && (k === STATE || differs(t.node, t.param))) && !g.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k && !w.add);
}
export function sendToConductor(at, id, k, to = null) {
  if (!canConduct(at, id, k)) return null;
  const { g, library, root, path } = at, n = g.nodes[id], p = def(at, id).params[k], t = target(at.prefix, g, id, k, library), tempo = tempoAt(root, path);
  let c = to ?? conductorIn(g);
  if (c !== null && (g.nodes[c]?.type !== 'conductor' || channelsOf(g.nodes[c]).length >= MOST_CHANNELS)) return null;
  if (c === null) { c = newId(g); g.nodes[c] = { type: 'conductor', ...before(g, n), params: {}, channels: [] }; if (tempo !== tempoOf(g.nodes[c])) g.nodes[c].params.tempo = tempo; }
  const lead = g.nodes[c], was = g.wires.find((w) => w.to[0] === id && w.to[1] === PORT + k), value = +(t.node.params?.[t.param] ?? p.v);
  const keys = trackOf(t.node, t.param), d = driveOf(t.node, t.param), { min, max } = limitsOf(p, (q) => t.node.params?.[q]);
  let range = null, more = { v: p.v, min: min ?? 0, max: max ?? 1, soft: [...(n.ranges?.[k] || p.soft || [min ?? 0, max ?? 1])], ...(p.step ? { step: p.step } : {}) }, now = value;
  if (d && !d.add && !was && shapeOf(d) !== 'expression') range = [+paramOfDrive(d, 'from'), +paramOfDrive(d, 'to')];
  else if (keys && !d && !was) range = [Math.min(...keys.map((q) => q.v)), Math.max(...keys.map((q) => q.v))];
  if (range && !(Math.abs(range[1] - range[0]) > 1e-9)) range = null;
  const unit = (v) => (v - range[0]) / (range[1] - range[0]);
  if (range) { const e = [min ?? range[0], max ?? range[1]].map(unit); more = { v: 0, min: Math.min(0, ...e), max: Math.max(1, ...e), soft: [0, 1] }; now = Math.min(more.max, Math.max(more.min, unit(value))); }
  const name = addChannel(at, c, { name: p.label || k, ...more });
  moveMotion(t.node, t.param, lead, name);
  if (d) setDrive(lead, name, { ...inSeconds(d, tempo), ...(inBeats(d) && tempo === tempoOf(lead) ? { tempo: 'beats', beats: paramOfDrive(d, 'beats') } : {}), ...(range ? { from: 0, to: 1 } : {}) });
  else if (range) lead.keys[name] = keys.map((q) => ({ ...q, v: unit(q.v) }));
  (lead.params ||= {})[name] = now;
  if (was) { g.wires = g.wires.filter((w) => w !== was); g.wires.push({ ...was, to: [c, PORT + name] }); showPort(at, [c, PORT + name]); }
  g.wires.push({ from: [c, name], to: [id, PORT + k], ...(range && (range[0] !== 0 || range[1] !== 1) ? { range } : {}) });
  showPort(at, [id, PORT + k]);
  return { id: c, name };
}
// The channels of a Conductor become the nodes they stand for: keys a Keys, a Drive a Modulate, a number a Value. Their
// wires stay as they are. The Conductor goes, unless something still counts in its beats. Gives the new ids, or null.
export function openConductor(at, id) {
  const { g, root, path, library } = at, n = g.nodes[id];
  if (at.locked || n?.type !== 'conductor' || !channelsOf(n).length || glides(n)) return null;
  const tempo = tempoOf(n), leads = conductorIn(g) === id, time = g.wires.find((w) => w.to[0] === id && w.to[1] === 'time'), ids = [];
  for (const [i, c] of [...channelsOf(n)].entries()) {
    const keys = trackOf(n, c.name), own = driveOf(n, c.name), d = own && (leads ? own : inSeconds(own, tempo)), into = g.wires.find((w) => w.to[0] === id && w.to[1] === PORT + c.name), made = newId(g), value = +(n.params?.[c.name] ?? c.v);
    const asleep = !!n.mute?.[c.name], alone = d && !d.add && !keys && !into && !asleep, place = { x: n.x, y: n.y + i * 170, name: c.name };
    if (alone) {
      g.nodes[made] = { ...asNode(d), ...place };
      if (d.source === 'value' && d.pick && g.nodes[d.pick[0]]) g.wires.push({ from: [...d.pick], to: [made, 'value'] });
    } else {
      g.nodes[made] = { type: keys ? 'keys' : 'value', ...place, params: { value, ...(keys ? { min: c.min, max: c.max } : {}) }, ranges: { value: [...(c.soft || [c.min, c.max])] } };
      const was = library[g.nodes[made].type].version; if (was > 1) g.nodes[made].version = was;
      moveMotion(n, c.name, g.nodes[made], 'value');
      if (d) setDrive(g.nodes[made], 'value', d);
      if (into) { g.wires.push({ ...into, to: [made, PORT + 'value'] }); showPort(at, [made, PORT + 'value']); }
      if (keys && time) g.wires.push({ from: [...time.from], to: [made, 'time'] });
    }
    for (const w of g.wires) if (w.from[0] === id && w.from[1] === c.name) w.from = [made, 'out'];
    for (const o of Object.values(g.nodes)) for (const q of Object.values(o.drives || {})) if (q.pick?.[0] === id && q.pick[1] === c.name) q.pick = [made, 'out'];
    ids.push(made);
  }
  g.wires = g.wires.filter((w) => w.to[0] !== id && w.from[0] !== id);
  n.channels = []; n.params = Object.fromEntries(Object.entries(n.params || {}).filter(([k]) => k === 'tempo' || k === 'bar'));
  for (const k of ['keys', 'drives', 'mute', 'after', 'ranges', 'ports']) delete n[k];
  const counts = (level) => Object.values(level?.nodes || {}).some((o) => (o.type === 'modulate' && inBeats(o.params)) || Object.values(o.drives || {}).some(inBeats) || counts(o.graph));
  if (!(leads && counts(g))) delete g.nodes[id]; else n.y -= 170;
  return ids;
}

// ---------------------------------------------------------------- frames and notes
// What you write beside the nodes: a frame (a coloured box with a title around some of them) or a note (a piece
// of paper with text). They belong to a level, in g.notes, and the compiler never looks at them:
//
//   g.notes = { f1: { kind: 'frame', x, y, w, h, text: 'Light', colour: 'blue' },
//               t1: { kind: 'note', x, y, w, h, text: 'why this works', colour: 'yellow' } }
//
// What lies in a frame is in it: nothing is written down on either side, so dragging a node out takes it out.
// tall(id) is the height of a node as it is drawn. A graph without any has no "notes" at all.
export const NOTE_COLOURS = ['grey', 'red', 'orange', 'yellow', 'green', 'blue', 'purple'];
export const NOTE_MIN = { frame: [120, 70], note: [90, 50] };
const EDGE = 24, TITLE = 34; // the room a frame keeps around its nodes, and above them for the title
const TALL = () => 120;

// A new frame or note; gives its id, or null on a level that is locked.
export function addNote(at, kind, { x = 0, y = 0, w, h, text = '', colour } = {}) {
  const { g } = at, min = NOTE_MIN[kind];
  if (at.locked || !min) return null;
  const letter = kind === 'frame' ? 'f' : 't';
  let i = 1; while (g.notes?.[letter + i]) i++;
  (g.notes ||= {})[letter + i] = { kind, x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(min[0], w ?? (kind === 'frame' ? 420 : 200))), h: Math.round(Math.max(min[1], h ?? (kind === 'frame' ? 260 : 110))),
    text, colour: NOTE_COLOURS.includes(colour) ? colour : kind === 'frame' ? 'blue' : 'yellow' };
  return letter + i;
}
// The box around some nodes and notes of this level, [x0, y0, x1, y1], or null for none.
export function boxOf(at, ids, notes = [], tall = TALL) {
  const all = [...ids.filter((id) => at.g.nodes[id]).map((id) => { const n = at.g.nodes[id]; return [n.x, n.y, n.x + NODE_WIDE, n.y + tall(id)]; }),
    ...notes.filter((id) => at.g.notes?.[id]).map((id) => { const n = at.g.notes[id]; return [n.x, n.y, n.x + n.w, n.y + n.h]; })];
  return all.length ? [0, 1, 2, 3].map((k) => Math[k < 2 ? 'min' : 'max'](...all.map((b) => b[k]))) : null;
}
// A frame around some nodes (and notes); gives its id.
export function frameAround(at, ids, { notes = [], tall, ...rest } = {}) {
  const b = boxOf(at, ids, notes, tall);
  return b && addNote(at, 'frame', { ...rest, x: b[0] - EDGE, y: b[1] - TITLE, w: b[2] - b[0] + 2 * EDGE, h: b[3] - b[1] + TITLE + EDGE });
}
// Give a frame the place and size that go around these nodes and notes.
export function fitFrame(at, id, ids, notes = [], tall = TALL) {
  const b = boxOf(at, ids, notes, tall);
  return !!b && setNote(at, id, { x: b[0] - EDGE, y: b[1] - TITLE, w: b[2] - b[0] + 2 * EDGE, h: b[3] - b[1] + TITLE + EDGE });
}
// What is in a frame, as { nodes, notes }: the nodes with their middle in it, and the notes and smaller frames that lie in it whole.
export function inFrame(at, id, tall = TALL) {
  const { g } = at, f = g.notes?.[id];
  if (f?.kind !== 'frame') return { nodes: [], notes: [] };
  const has = (x, y) => x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h;
  return {
    nodes: Object.keys(g.nodes).filter((k) => has(g.nodes[k].x + NODE_WIDE / 2, g.nodes[k].y + tall(k) / 2)),
    notes: Object.keys(g.notes).filter((k) => { const n = g.notes[k]; return k !== id && has(n.x, n.y) && has(n.x + n.w, n.y + n.h) && (n.w !== f.w || n.h !== f.h); }),
  };
}
// Change one: { x, y, w, h, text, colour }. False when it is not there, or not a colour there is.
export function setNote(at, id, patch) {
  const n = at.g.notes?.[id];
  if (!n || at.locked || (patch.colour !== undefined && !NOTE_COLOURS.includes(patch.colour))) return false;
  for (const k of ['x', 'y', 'w', 'h']) if (Number.isFinite(patch[k])) n[k] = Math.round(k === 'w' || k === 'h' ? Math.max(NOTE_MIN[n.kind][k === 'w' ? 0 : 1], patch[k]) : patch[k]);
  if (patch.text !== undefined) n.text = String(patch.text);
  if (patch.colour !== undefined) n.colour = patch.colour;
  return true;
}
// Move a frame with everything in it, or a note.
export function moveNote(at, id, dx, dy, tall) {
  if (!at.g.notes?.[id] || at.locked) return false;
  const { nodes, notes } = inFrame(at, id, tall);
  for (const n of [...nodes.map((k) => at.g.nodes[k]), ...[id, ...notes].map((k) => at.g.notes[k])]) { n.x = Math.round(n.x + dx); n.y = Math.round(n.y + dy); }
  return true;
}
// Take frames and notes away; the nodes in a frame stay. Says whether there was anything to do.
export function removeNotes(at, ids) {
  const { g } = at, some = ids.filter((id) => g.notes?.[id]);
  if (at.locked || !some.length) return false;
  for (const id of some) delete g.notes[id];
  if (!Object.keys(g.notes).length) delete g.notes;
  return true;
}

// ---------------------------------------------------------------- what is shown
// The camera of the project: every Render Points without a camera of its own looks through it,
// whatever node is shown, and in a render too. No id is the choice to look straight from the front.
export function setCamera(at, id) {
  const { root, library } = at;
  root.camera = id ? pathOf(at, id) : '';
  const vp = String(root.view || '').split(PATH), shown = root.view && levelAt(root, vp.slice(0, -1), library)?.g.nodes?.[vp[vp.length - 1]];
  if (isCam(shown?.type)) { delete root.view; delete root.viewOut; } // the camera that was looked through with the display flag lets go
}
// A graph with a camera and no choice made yet (an older one, or a camera that was pasted in): choose one, by
// preference a camera that is wired to nothing, so taking a camera out of the flow keeps you looking through it.
export function adoptCamera(at) {
  const { g, root } = at;
  if (root.camera !== undefined || at.locked) return;
  const cams = Object.keys(g.nodes).filter((k) => isCam(g.nodes[k].type));
  if (cams.length) root.camera = pathOf(at, cams.find((k) => !g.wires.some((w) => w.from[0] === k)) || cams[0]);
}
// The display flag: show this node (with "out" one output of a node that has several). On the node that has it
// already, or without an id, it goes back to the Output. On an Output it makes that one the Output that is shown
// (graph.output; the first needs no name). False for a lamp, which is no picture.
export function setView(at, id, out) {
  const { g, root } = at, me = id && pathOf(at, id), d = id && def(at, id);
  if (id && out !== undefined) {
    if (root.view === me && root.viewOut === out) return setView(at, null);
    root.view = me; root.viewOut = out;
    return true;
  }
  if (id && isCam(g.nodes[id]?.type)) {
    // On a camera: look through that one, whatever is wired into a Render Points (the Output stays what you
    // see). Once more, or the flag on another node, and every Render Points has its own camera again.
    if (root.view === me) delete root.view; else { root.view = me; root.camera = me; }
    delete root.viewOut;
    return true;
  }
  if (id && d?.outs?.[d.out[0]]?.type === 'light') return false;
  if (id && d?.sink && !at.path.length) { if (id === Object.keys(g.nodes).find((k) => def(at, k)?.sink)) delete root.output; else root.output = id; }
  if (!id || d?.sink || (root.view === me && !root.viewOut)) delete root.view; else root.view = me;
  delete root.viewOut;
  return true;
}

// ---------------------------------------------------------------- subnets
// The names the Input of this level has given away: its ports, its knobs, and the refs of the subnet.
function endNames(at) {
  const { inn } = ends(at.g);
  return [STATE, ...(inn?.ports || []).map((p) => p.name), ...(inn?.knobs || []).map((k) => k.name), ...(keeper(at)?.refs || []).map((r) => r.name)];
}
// Who holds the references of this level: the subnet around it, or at the top of a comp its Input node (what a comp
// puts outside besides numbers: a colour, a text, a choice, which every Comp node sets for itself).
function keeper(at) { return at.owner || ends(at.g).inn || null; }
// Every node of the library on the way to this level becomes a subnet of your own, with the graph the library
// gave it. Nothing changes in the picture (the nodes inside keep their names), and what the library does to that
// node later no longer reaches your copy. Gives the level again, now open, or null when it was open already.
export function makeEditable(at) {
  const { root, path, library } = at;
  if (!at.locked) return null;
  let g = root;
  for (const id of path) {
    const n = g.nodes[id], d = library[n.type];
    if (n.type !== 'subnet' && d?.inside) {
      const presets = structuredClone(d.presets);
      Object.assign(n, { from: n.type, type: 'subnet', title: d.title, help: d.help, graph: JSON.parse(JSON.stringify(insideOf(n, library))), ...(n.type === 'modulate' ? { params: { ...n.params, every: everyOf(n.params, root.duration, tempoAt(root, path.slice(0, path.indexOf(id)))) } } : {}) });
      const { inn } = ends(n.graph);
      if (inn && presets) inn.presets = presets;
    }
    g = insideOf(n, library);
  }
  return levelOf(root, path, library);
}
// Fold nodes into a subnet; gives its id. Every wire that left the selection becomes a port: one input for each
// thing that came in, one output for each thing that went out. tall(id) is the height of a node as it is drawn.
// notes: the frames and notes that go along.
export function collapse(at, some, tall = TALL, notes = []) {
  const { g, root, owner, library } = at;
  const ids = some.filter((id) => def(at, id) && !def(at, id).sink && !isEnd(g.nodes[id]));
  if (!ids.length || at.locked) return null;
  // A block stays whole: a Begin takes its End along, and an End its Begin.
  for (const [id, n] of Object.entries(g.nodes)) if (n.block && (ids.includes(id) !== ids.includes(n.block))) { for (const x of [id, n.block]) if (!ids.includes(x) && g.nodes[x]) ids.push(x); }
  const inside = new Set(ids), sub = newId(g);
  const xs = ids.map((id) => g.nodes[id].x), ys = ids.map((id) => g.nodes[id].y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys.map((y, i) => y + tall(ids[i])));
  const inner = { nodes: {}, wires: [] };
  for (const id of ids) { inner.nodes[id] = g.nodes[id]; delete g.nodes[id]; }
  const along = notes.filter((id) => g.notes?.[id]);
  if (along.length) { inner.notes = Object.fromEntries(along.map((id) => [id, g.notes[id]])); removeNotes(at, along); }
  const iid = newId(inner); inner.nodes[iid] = { type: 'subin', x: x0 - (NODE_WIDE + 90), y: y0, ports: [], knobs: [] };
  const oid = newId(inner); inner.nodes[oid] = { type: 'subout', x: x1 + NODE_WIDE + 90, y: y0, ports: [] };
  const ins = new Map(), outs = new Map(), keep = [];
  for (const w of g.wires) {
    const a = inside.has(w.from[0]), b = inside.has(w.to[0]);
    if (a && b) inner.wires.push(w);
    else if (b) {
      // Comes in: one port for every source, named after the first input it feeds.
      const key = w.from.join('.');
      if (!ins.has(key)) { const name = safeName(w.to[1].startsWith(PORT) ? w.to[1].slice(PORT.length) : w.to[1], [...ins.values()], 'in'); ins.set(key, name); inner.nodes[iid].ports.push({ name }); keep.push({ from: w.from, to: [sub, name] }); }
      inner.wires.push({ ...w, from: [iid, ins.get(key)] }); // with its range and its delay
    } else if (a) {
      const key = w.from.join('.');
      if (!outs.has(key)) { const name = safeName(w.from[1], [...outs.values()], 'out'); outs.set(key, name); inner.nodes[oid].ports.push({ name }); inner.wires.push({ from: w.from, to: [oid, name] }); }
      keep.push({ ...w, from: [sub, outs.get(key)] });
    } else keep.push(w);
  }
  // Nothing went out: the last node of the selection is what the subnet gives.
  if (!outs.size) {
    const of = (id) => defOf(inner.nodes[id], library), last = ids.filter((id) => of(id)?.out.length).sort((p, q) => inner.nodes[q].x - inner.nodes[p].x)[0];
    if (last) { inner.nodes[oid].ports.push({ name: 'out' }); inner.wires.push({ from: [last, of(last).out[0]], to: [oid, 'out'] }); }
  }
  g.wires = keep;
  g.nodes[sub] = { type: 'subnet', title: 'Subnet', x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2 - 40), params: {}, graph: inner };
  // The display flag was on one of them: it is inside now.
  if (root.view) for (const id of ids) {
    const was = pathOf(at, id);
    if (root.view === was) root.view = pathOf(at, sub) + PATH + id;
    else if (String(root.view).startsWith(was + PATH)) root.view = pathOf(at, sub) + PATH + id + String(root.view).slice(was.length);
  }
  if (owner?.refs) owner.refs = owner.refs.filter((r) => !inside.has(r.node));
  if (!owner && keeper(at)?.refs) { const top = keeper(at); top.refs = top.refs.filter((r) => !inside.has(r.node)); if (!top.refs.length) delete top.refs; }
  return sub;
}
// Change a port or a knob of one of the two end nodes of this level: patch { name, help, min, … }, or null to take
// it away. A new name goes into every wire that used the old one, here and one level up. False when there is none.
export function endPort(at, id, name, patch) {
  const { g, root, path, owner, library } = at;
  const n = g.nodes[id], up = levelAt(root, path.slice(0, -1), library)?.g, me = path[path.length - 1];
  if (!isEnd(n) || at.locked) return false;
  const it = [...(n.ports || []), ...(n.knobs || [])].find((p) => p.name === name);
  if (!it) return false;
  if (patch === null) {
    // Take it away, with its wires on both sides.
    if (n.ports) n.ports = n.ports.filter((p) => p !== it);
    if (n.knobs) n.knobs = n.knobs.filter((p) => p !== it);
    if (n.type === 'subin') renamePanel(n, name, null);
    g.wires = g.wires.filter((w) => !(w.from[0] === id && w.from[1] === name) && !(w.to[0] === id && w.to[1] === name));
    if (up) up.wires = up.wires.filter((w) => !(n.type === 'subin' ? w.to[0] === me && (w.to[1] === name || w.to[1] === PORT + name) : w.from[0] === me && w.from[1] === name));
    if (owner?.params) delete owner.params[name];
    for (const s of owner?.states || []) delete s.params[name];
    if (owner) moveMotion(owner, name, null);
    if (owner?.ports) owner.ports = owner.ports.filter((k) => k !== name);
    return true;
  }
  const { name: to, ...rest } = patch;
  Object.assign(it, rest);
  for (const [k, v] of Object.entries(rest)) if (v === undefined || v === '') delete it[k];
  if (to !== undefined && to !== name) {
    const taken = n.type === 'subin' ? endNames(at) : (n.ports || []).map((p) => p.name);
    const next = safeName(to, taken.filter((t) => t !== name), n.type === 'subin' ? 'in' : 'out');
    it.name = next;
    if (n.type === 'subin') renamePanel(n, name, next);
    for (const w of g.wires) { if (w.from[0] === id && w.from[1] === name) w.from[1] = next; if (w.to[0] === id && w.to[1] === name) w.to[1] = next; }
    if (up) for (const w of up.wires) {
      if (n.type === 'subin' && w.to[0] === me && w.to[1] === name) w.to[1] = next;
      if (n.type === 'subin' && w.to[0] === me && w.to[1] === PORT + name) w.to[1] = PORT + next;
      if (n.type === 'subout' && w.from[0] === me && w.from[1] === name) w.from[1] = next;
    }
    if (owner?.params && name in owner.params) { owner.params[next] = owner.params[name]; delete owner.params[name]; }
    if (owner) moveMotion(owner, name, owner, next);
    for (const p of [...(owner?.states || []).map((s) => s.params), owner?.was || {}]) if (name in p) { p[next] = p[name]; delete p[name]; }
    if (owner?.ports) owner.ports = owner.ports.map((k) => (k === name ? next : k));
  }
  return true;
}
// ---------------------------------------------------------------- the panel of a subnet
// What the subnet around this level shows as parameters, from top to bottom: [{ name, tab, help, knob, label, as, hide }].
// First what has no section (the main parameters), then section by section. knob: a number; else it is a ref. At the
// top of a comp it is what its Input publishes (published.js): the panel of a page, and what a Comp node shows.
export function panelOf(at) {
  const { inn } = ends(at.g);
  const owner = at.owner?.type === 'subnet' ? { ...at.owner, states: undefined } : !at.owner && inn ? { type: 'subnet', graph: at.g, refs: inn.refs || [] } : null;
  if (!owner) return [];
  const all = Object.entries(defOf(owner, at.library).params).map(([name, p]) => ({ name, tab: p.tab || '', help: p.help || '', knob: !!p.knob, label: p.label || '', as: p.as || '', hide: !!p.hide }));
  return ['', ...new Set(all.map((p) => p.tab).filter(Boolean))].flatMap((tab) => all.filter((p) => p.tab === tab));
}
// A name that changed or went (to: null), in the order and in the presets.
function renamePanel(inn, name, to) {
  if (inn.order) inn.order = inn.order.flatMap((k) => (k === name ? (to ? [to] : []) : [k]));
  for (const s of inn.presets || []) if (name in s.params) { if (to) s.params[to] = s.params[name]; delete s.params[name]; }
}
const shownAs = (at, name) => ends(at.g).inn?.knobs?.find((k) => k.name === name) || keeper(at)?.refs?.find((r) => r.name === name);
// Change how a parameter stands in that panel: { tab, help, label, as, hide }. An empty tab puts it on top, with the main
// parameters. label: the words on a panel instead of the name; as: 'toggle' for a number that is 0 or 1; hide: off the
// panel of a page (published.js). name: another name, for a ref (a knob is a port as well: endPort).
export function setShown(at, name, { tab, help, label, as, hide, name: to }) {
  const it = !at.locked && shownAs(at, name);
  if (!it) return false;
  const ref = !!it.param;
  if (tab !== undefined) { if (tab || ref) it.tab = tab; else delete it.tab; } // a ref without one has the section of the parameter inside
  if (help !== undefined) { if (help) it.help = help; else delete it.help; }
  if (label !== undefined) { if (label && label !== it.name) it.label = label; else delete it.label; }
  if (as !== undefined) { if (as === 'toggle') it.as = as; else delete it.as; }
  if (hide !== undefined) { if (hide) it.hide = true; else delete it.hide; }
  if (ref && to !== undefined && to !== name) {
    it.name = safeName(to, endNames(at).filter((k) => k !== name), 'value');
    const { inn } = ends(at.g);
    if (inn) renamePanel(inn, name, it.name);
  }
  return true;
}
// One place up (-1) or down (1). Within its section; the first or the last of a section takes the whole section past
// the next one. The main parameters stay on top.
export function moveShown(at, name, step) {
  const { inn } = ends(at.g), list = panelOf(at), me = list.find((p) => p.name === name);
  if (!inn || !me || at.locked) return false;
  const tabs = [...new Set(list.map((p) => p.tab))], groups = tabs.map((t) => list.filter((p) => p.tab === t));
  const g = tabs.indexOf(me.tab), mine = groups[g], i = mine.indexOf(me);
  if (mine[i + step]) [mine[i], mine[i + step]] = [mine[i + step], mine[i]];
  else if (me.tab && groups[g + step] && tabs[g + step]) [groups[g], groups[g + step]] = [groups[g + step], groups[g]];
  else return false;
  inn.order = groups.flat().map((p) => p.name);
  return true;
}
// Keep how a subnet of your own stands now as a preset that comes with it. now: { param: number } for what is not
// the number written in the node (keys). The same name again writes over it. Gives the name.
export function savePreset(at, id, name, now = {}) {
  const n = at.g.nodes[id], inn = n?.type === 'subnet' && ends(n.graph).inn, d = inn && def(at, id);
  if (!inn || at.locked || !presetable(d).length) return null;
  const list = (inn.presets ||= []);
  name = String(name ?? '').trim();
  if (!name) { let i = list.length + 1; while (list.some((s) => s.name === 'Preset ' + i)) i++; name = 'Preset ' + i; }
  const params = Object.fromEntries(presetable(d).map((k) => [k, structuredClone(now[k] ?? (d.params[k].ref ? d.params[k].v : n.params?.[k] ?? d.params[k].v))]));
  const old = list.find((s) => s.name === name);
  if (old) old.params = params; else list.push({ name, params });
  return name;
}
// The same at the top of a comp: how what its Input publishes stands now, as a preset of the panel (published.js).
// now: { name: value } for what is not the value written in the graph (keys). Gives the name.
export function savePanelPreset(at, name, now = {}) {
  const { inn } = ends(at.g), list = panelOf(at).filter((p) => !p.hide);
  if (at.owner || !inn || at.locked || !list.length) return null;
  const value = (p) => { if (p.knob) return inn.knobs.find((k) => k.name === p.name)?.v; const r = inn.refs.find((x) => x.name === p.name), n = at.g.nodes[r.node];
    return n.params?.[r.param] ?? defOf(n, at.library)?.params?.[r.param]?.v; };
  const params = Object.fromEntries(list.map((p) => [p.name, structuredClone(now[p.name] ?? value(p))]).filter(([, v]) => v !== undefined));
  const presets = (inn.presets ||= []);
  name = String(name ?? '').trim();
  if (!name) { let i = presets.length + 1; while (presets.some((s) => s.name === 'Look ' + i)) i++; name = 'Look ' + i; }
  const old = presets.find((s) => s.name === name);
  if (old) old.params = params; else presets.push({ name, params });
  return name;
}
// Write a preset of that panel into the graph, as a hand would: the knobs and the parameters its refs point at.
export function usePanelPreset(at, name) {
  const { inn } = ends(at.g), it = inn?.presets?.find((s) => s.name === name);
  if (at.owner || !it || at.locked) return false;
  for (const [k, v] of Object.entries(it.params)) {
    const knob = inn.knobs?.find((x) => x.name === k);
    if (knob) { knob.v = v; continue; }
    const r = inn.refs?.find((x) => x.name === k), n = r && at.g.nodes[r.node];
    if (n) n.params = { ...n.params, [r.param]: structuredClone(v) };
  }
  return true;
}
// Another name for a preset of the subnet with this inside, or null to take it away.
export function setPreset(at, name, to) {
  const { inn } = ends(at.g), it = inn?.presets?.find((s) => s.name === name);
  if (!it || at.locked) return false;
  if (to === null) { inn.presets = inn.presets.filter((s) => s !== it); if (!inn.presets.length) delete inn.presets; return true; }
  to = String(to).trim();
  if (!to || inn.presets.some((s) => s !== it && s.name === to)) return false;
  it.name = to;
  return true;
}
// Show a parameter of a node on the subnet this level is the inside of, or take it in again. A number goes out as
// a knob of the Input with a wire to the parameter (so one knob can drive more of them); anything else (a colour,
// a choice, text, code) cannot travel over a wire and goes out as a reference. Gives what togglePort gives.
export function promote(at, id, k) {
  const { g, owner } = at, n = g.nodes[id], p = def(at, id)?.params?.[k];
  if (!n || !p || at.locked) return null; // (without a subnet around it: the top level of a comp, whose knobs every Comp node sets for itself)
  let { iid } = ends(g);
  if (!iid && (portable(p) || !owner)) {
    const ns = Object.keys(g.nodes).filter((x) => def(at, x)).map((x) => g.nodes[x]);
    iid = newId(g);
    g.nodes[iid] = { type: 'subin', x: Math.min(...ns.map((o) => o.x)) - (NODE_WIDE + 90), y: Math.min(...ns.map((o) => o.y)), ports: [], knobs: [] };
  }
  if (portable(p)) {
    if (g.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k)) return togglePort(at, id, k); // it was out: back in
    connect(at, [iid, PLUS], [id, PORT + k]);
    return { wires: true };
  }
  const keep = owner || g.nodes[iid], had = (keep.refs || []).find((r) => r.node === id && r.param === k);
  if (had) { keep.refs = keep.refs.filter((r) => r !== had); const { inn } = ends(g); if (inn) renamePanel(inn, had.name, null); }
  else (keep.refs ||= []).push({ name: safeName(k !== 'src' ? k : /^image/.test(p.file) ? 'photo' : /^video/.test(p.file) ? 'film' : k, endNames(at), 'value'), node: id, param: k });
  if (!keep.refs.length) delete keep.refs;
  return { wires: false };
}
// ---------------------------------------------------------------- one instance differs
// "Different in this instance": in a comp looked at through one of its Comp nodes, a slider is published as a knob of the
// comp (promote, as the arrow beside it does) and this Comp node gets the value it has now. One mechanism: the other
// instances keep the value of the comp. at: the top level of the comp; parent: the level the Comp node stands in;
// node: the id of that Comp node. Gives { name, param } (param: of the Comp node), or null. Changing structure for one
// instance alone stays makeEditable.
export function differInInstance(at, id, k, parent, node) {
  const n = at.g.nodes[id], p = def(at, id)?.params?.[k], c = parent?.g?.nodes?.[node];
  if (!n || !p || at.locked || parent.locked || c?.type !== 'comp' || at.owner) return null;
  if (!promoted(at, id, k) && !promote(at, id, k)) return null;
  const knob = at.g.wires.find((w) => w.to[0] === id && w.to[1] === PORT + k && at.g.nodes[w.from[0]]?.type === 'subin');
  const ref = (ends(at.g).inn?.refs || []).find((r) => r.node === id && r.param === k);
  const name = knob ? knob.from[1] : ref?.name;
  if (!name) return null;
  const param = 'v_' + name;
  (c.params ||= {})[param] = structuredClone(n.params?.[k] ?? p.v);
  return { name, param };
}
// Does a Comp node have a value of its own for what its comp puts outside (other than the comp has)? def: defOf the Comp node.
export const differsFromComp = (node, param, d) => param.startsWith('v_') && node?.params?.[param] !== undefined && !same(node.params[param], d?.params?.[param]?.v);
// Back to the value of the comp.
export function resetToComp(at, id, param) {
  const n = at.g.nodes[id];
  if (at.locked || n?.type !== 'comp' || !param.startsWith('v_') || n.params?.[param] === undefined) return false;
  delete n.params[param];
  return true;
}
// Is a parameter of a node of this level shown on the subnet around it?
export const promoted = (at, id, k) => (keeper(at)?.refs || []).some((r) => r.node === id && r.param === k) ||
  (at.g.wires.some((w) => w.to[0] === id && w.to[1] === PORT + k && at.g.nodes[w.from[0]]?.type === 'subin' && at.g.nodes[w.from[0]].knobs?.some((x) => x.name === w.from[1])));

// ---------------------------------------------------------------- checking
// What is wrong with a graph, without building it: [{ path, id, message }], with path the subnets on the way and
// id the node (null for the graph as a whole). [] when it found nothing. The compiler still has the last word: a
// kernel of your own, a loop and a limit of the GPU only show there. Reads the graph and leaves it as it is.
export function validate(root, library) {
  const found = [];
  (function level(path) {
    const g = path.length ? levelAt(root, path, library)?.g : root, nodes = g?.nodes || {}, wires = g?.wires || [];
    const say = (id, message) => found.push({ path, id, message });
    if (!path.length && !sinkOf(root, library)) say(null, `the graph has no Output node: ${outputFix(root, library)}`);
    for (const [id, n] of Object.entries(nodes)) {
      const d = defOf(n, library);
      if (!d) { const near = meant(n.type, Object.keys(library).filter((t) => !library[t].hidden)).replace(/ \(it has.*/, ''); say(id, `there is no node of type "${n.type}"${near || `: find "${n.type}" names the nodes for what it should do`}`); continue; }
      if ((n.version || 1) > (d.version || 1)) say(id, `${d.title} is of version ${n.version}, and this library knows version ${d.version || 1}: set "version" to ${d.version || 1}${(d.version || 1) === 1 ? ', or leave it out' : ''}`);
      for (const [k, v] of Object.entries(n.params || {})) {
        const p = d.params[k];
        if (p?.choice && !p.choice.map(String).includes(String(v))) say(id, `${d.title}: "${k}" cannot be "${v}" (choose ${p.choice.join(', ')})`);
        else if (p && typeof p.v === 'number' && !p.choice && !Number.isFinite(+v)) say(id, `${d.title}: "${k}" has to be a number, such as ${p.v}${Number.isFinite(p.min) && Number.isFinite(p.max) ? ` (the slider runs from ${p.min} to ${p.max})` : ''}${typeof v === 'string' && /^#|^rgb/.test(v) ? '; a colour is written [r, g, b] on a slider that is a colour' : ''}`);
      }
      for (const [k, v] of Object.entries(n.vary || {})) { const no = n.type === 'comp' && k.startsWith('v_') && !shownComp(n) ? '' : varyWrong(v, k, d.params[k]); if (no) say(id, `${d.title}: ${no}`); }
      if (n.states) {
        const keep = canState(d), names = differing(n);
        if (n.states.length > MOST_STATES) say(id, `${d.title}: at most ${MOST_STATES} states`);
        for (const s of n.states) {
          if (names.length !== Object.keys(s.params || {}).length || names.some((k) => !(k in s.params))) say(id, `${d.title}: state "${s.name}" does not hold the same sliders as the first: every state names ${names.length ? names.map((k) => `"${k}"`).join(', ') : 'the same sliders'}`);
          for (const [k, v] of Object.entries(s.params || {})) if (!keep.includes(k)) say(id, `${d.title}: "${k}" cannot be part of a state${keep.length ? ` (these can: ${keep.slice(0, 12).join(', ')}${keep.length > 12 ? ', …' : ''})` : ': this node has no sliders a state can hold'}`); else if (typeof d.params[k].v === 'number' && !Number.isFinite(+v)) say(id, `${d.title}: "${k}" of state "${s.name}" has to be a number`);
        }
      }
      if (n.type === 'keys' && n.keys?.value?.length > MOST_KEYS && wires.some((w) => w.to[0] === id && w.to[1] === 'time')) say(id, `${d.title}: at most ${MOST_KEYS} keys when a wire goes into "time"`);
      if (n.type === 'conductor') {
        const names = channelsOf(n).map((c) => c.name);
        for (const c of channelsOf(n)) if (safeName(c.name) !== c.name || NOT_A_NAME.includes(c.name) || names.filter((x) => x === c.name).length > 1) say(id, `${d.title}: a channel cannot be called "${c.name}": give it a name of letters and digits that no other channel has${safeName(c.name) && safeName(c.name) !== c.name && !names.includes(safeName(c.name)) ? `, such as "${safeName(c.name)}"` : ''}`); else if (![c.v, c.min, c.max].every(Number.isFinite)) say(id, `${d.title}: channel "${c.name}" needs a default, a min and a max`);
        if (names.length > MOST_CHANNELS) say(id, `${d.title}: at most ${MOST_CHANNELS} channels`);
      }
      if (d.begin && n.block && !defOf(nodes[n.block], library)?.end) { const ends = Object.keys(nodes).filter((k) => defOf(nodes[k], library)?.end && (!d.pair || nodes[k].type === d.pair)); say(id, `${d.title}: its end ("${n.block}") is not there: ${ends.length ? `set "block" to ${ends.map((k) => `"${k}"`).join(' or ')}` : `add a ${library[d.pair]?.title || 'Block End'} (${d.pair || 'blockend'}) and set "block" to its id`}`); }
      if (n.type === 'subnet') level([...path, id]);
    }
    for (const [id, n] of Object.entries(g?.notes || {})) {
      if (!NOTE_MIN[n?.kind]) say(null, `note "${id}" is no frame and no note`);
      else if (!['x', 'y', 'w', 'h'].every((k) => Number.isFinite(n[k]))) say(null, `${n.kind} "${id}" has no place or size`);
      else if (!NOTE_COLOURS.includes(n.colour)) say(null, `${n.kind} "${id}" cannot be "${n.colour}" (choose ${NOTE_COLOURS.join(', ')})`);
    }
    // Is the type of what a node gives known at this level? Not behind a subnet or a port of one: that takes the flat graph.
    const known = (id, seen = new Set()) => {
      if (seen.has(id)) return true;
      seen.add(id);
      return !isEnd(nodes[id]) && !insideOf(nodes[id], library) && wires.every((w) => w.to[0] !== id || !nodes[w.from[0]] || known(w.from[0], seen));
    };
    const into = new Set(), types = inferTypes(g, library);
    for (const w of wires) {
      const [a, b] = [w.from[0], w.to[0]], da = defOf(nodes[a], library), db = defOf(nodes[b], library);
      if (!nodes[a] || !nodes[b]) { const gone = nodes[a] ? b : a, near = gone.length > 2 ? meant(gone, Object.keys(nodes)).replace(/ \(it has.*/, '') : ''; // (a short id is near every other one)
        say(nodes[b] ? b : nodes[a] ? a : null, `a wire (${w.from.join('.')} to ${w.to.join('.')}) hangs on a node that is not there ("${gone}")${near ? `${near} Or` : ':'} remove the wire (--do "unwire ${w.from.join('.')}>${w.to.join('.')}"), or add the node`); continue; }
      if (!da || !db) continue;
      if (!da.out.includes(w.from[1])) say(a, `${da.title} has no output "${w.from[1]}"${meant(w.from[1], da.out)}`);
      else if (!db.in.some((i) => i.name === w.to[1]) && !paramOf(db, w.to[1]) && Object.hasOwn(db.params || {}, w.to[1]) && portable(db.params[w.to[1]])) say(b, `${db.title} has no input "${w.to[1]}": a wire into the slider "${w.to[1]}" goes into "${PORT}${w.to[1]}"`);
      else if (typeof w.to[1] === 'string' && w.to[1].startsWith(PORT) && !paramOf(db, w.to[1]) && Object.hasOwn(db.params || {}, w.to[1].slice(PORT.length)) && !(nodes[b].states && w.to[1] === PORT + 'state')) {
        // A slider that is there and takes no wire: say that, and why, instead of "no input".
        const k = w.to[1].slice(PORT.length), p = db.params[k];
        const why = p.choice ? 'it is a choice' : p.text || typeof p.v === 'string' ? 'it is a text' : Array.isArray(p.v) ? 'it is a colour' : p.dom ? 'it belongs to the HTML of the page, which is laid out when the graph is built and not at every step' : p.when ? 'it only counts in one mode of the node' : 'it is read when the graph is built';
        const can = Object.keys(db.params).filter((q) => portable(db.params[q]));
        say(b, `${db.title}: the slider "${k}" takes no wire (${why}), so this wire would do nothing. ${p.dom || p.choice ? 'Keys on the slider, or a state of the node, do move it. ' : ''}${can.length ? `Sliders of ${db.title} that take a wire: ${can.slice(0, 12).join(', ')}${can.length > 12 ? ', …' : ''}` : `No slider of ${db.title} takes a wire`}`);
      }
      else if (!db.in.some((i) => i.name === w.to[1]) && !paramOf(db, w.to[1])) say(b, `${db.title} has no input "${w.to[1]}"${meant(w.to[1], [...db.in.map((i) => i.name), ...(w.to[1].startsWith(PORT) ? Object.keys(db.params).filter((k) => portable(db.params[k])).map((k) => PORT + k) : [])])}`);
      else if (paramOf(db, w.to[1])?.says === 'space' && !(['blendspace', 'director'].includes(nodes[a].type) && w.from[1] === STATE)) say(b, `${db.title}: only the "state" of a Blend Space or a Director goes into "state"`);
      else if (known(a) && !isEnd(nodes[b]) && !insideOf(nodes[b], library)) {
        const from = types.out(...w.from).type, { type: to, takes } = types.wants(...w.to);
        if (!fits(from, to, takes)) { const fix = wrongType(nodes, w, from, to, library); say(b, `${db.title}: "${w.to[1]}" ${to === 'any' ? 'does not take' : `asks for ${to}, not`} ${from}${fix ? `: ${fix}` : ''}`); }
      }
      if (w.delay !== undefined && !(w.delay >= 0 && w.delay <= DELAY_MOST)) say(b, `${db.title}: the delay of the wire into "${w.to[1]}" has to be 0 to ${DELAY_MOST} seconds`);
      else if (w.delay && !paramOf(db, w.to[1])) say(b, `${db.title}: only a wire into a slider can have a delay, not one into "${w.to[1]}"`);
      const key = w.to.join(' ');
      if (into.has(key)) { const both = wires.filter((x) => x.to.join(' ') === key).map((x) => `${x.from.join('.')}>${x.to.join('.')}`); say(b, `${db.title}: two wires go into "${w.to[1]}": an input takes one, so unwire one of ${both.join(' and ')}${(() => { const t = known(a) ? types.out(...w.from).type : ''; return t === 'points' ? ', or put a Merge Points (mergepoints) before it' : t && !['camera', 'light', 'surface', 'cells', 'curves', 'volume', 'audio'].includes(t) ? ', or put a Blend (blend) before it' : ''; })()}`); }
      into.add(key);
    }
  })([]);
  return found;
}

// ---------------------------------------------------------------- strokes of a Sculpt
// A stroke more on a Sculpt (sculpt.js), after the others: what a drag of the Klei mode and "stroke" of tools/agent.mjs
// write. undoStroke takes the last one away. Both give how many strokes there are now.
export function addStroke(node, stroke) {
  const list = strokesOf(node.params?.strokes);
  list.push(strokeOf(stroke));
  (node.params ||= {}).strokes = strokesText(list);
  return list.length;
}
export function undoStroke(node) {
  const list = strokesOf(node.params?.strokes);
  list.pop();
  (node.params ||= {}).strokes = strokesText(list);
  return list.length;
}
