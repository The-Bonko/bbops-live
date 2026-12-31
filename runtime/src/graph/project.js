// bbops live — projects: a file that holds several comps.
//
// A comp is a graph with a name, a format and a timeline of its own: a title, a menu, a whole screen. A project is the
// list of them, and says which one is the main comp, the one a page shows.
//
//   { bbopsLive: 1, feature: 'graph', quality: 'auto',
//     main: 'c1',
//     comps: [{ id: 'c1', name: 'Main', format: '1920x1080', graph: { nodes, wires, duration, loop } },
//             { id: 'c2', name: 'Button', graph: { … } }] }
//
// "style" beside the comps holds the colours and the kinds of type of the project, by name (style.js).
//
// A file of before holds one graph ({ graph }). It reads as a project with one comp, and a project with one comp that has
// no name and no format of its own is written as such a file again, so nothing changes for work that does not use comps.
//
// "format" is the size of the canvas the comp is made for: '1920x1080', 'x1080' for that height and as wide as the place it is
// shown in, or 'fit' for as large as the screen, in its pixels. Without one the comp follows the place it is shown in. The length of the timeline and Loop are in the graph, as they always were.
//
// Everything here is a pure function on plain data: the studio and an agent make the same edits with it. Nothing here
// changes the project it is given; an edit returns a new one (the graphs inside are shared, not copied).

import { readStyle, undress } from './style.js';
import { seedOf } from './vary.js';

export const MAIN_NAME = 'Main';
const FORMAT = /^(fit|(\d{2,4})?x\d{2,4})$/;

const copy = (v) => JSON.parse(JSON.stringify(v));
export const isProject = (file) => !!file && Array.isArray(file.comps) && file.comps.length > 0;
export const compOf = (p, id) => p.comps.find((c) => c.id === id) || null;
export const mainOf = (p) => compOf(p, p.main) || p.comps[0];
export function newCompId(p) { let i = 1; while (p.comps.some((c) => c.id === 'c' + i)) i++; return 'c' + i; }
// A name nobody has yet: "Button", "Button 2", "Button 3".
export function freeName(p, name, but = '') {
  const base = String(name ?? '').trim().slice(0, 80) || 'Comp', taken = new Set(p.comps.filter((c) => c.id !== but).map((c) => c.name));
  if (!taken.has(base)) return base;
  const stem = base.replace(/ \d+$/, ''); let i = 2; while (taken.has(`${stem} ${i}`)) i++;
  return `${stem} ${i}`;
}
const tidy = (c) => { const out = { id: c.id, name: c.name }; if (c.format && FORMAT.test(c.format)) out.format = c.format; out.graph = c.graph; return out; };

// A file in either shape as a project. A list that is not sound (no graph, the same id twice) is mended, not refused.
export function readProject(file) {
  const style = readStyle(file?.style), own = { ...(style ? { style } : null), ...(seedOf(file?.seed) ? { seed: seedOf(file.seed) } : null), ...(file?.fresh ? { fresh: true } : null) };
  if (!isProject(file)) return { main: 'c1', comps: [{ id: 'c1', name: MAIN_NAME, graph: file?.graph || null }], ...own };
  const p = { main: '', comps: [], ...own };
  for (const c of file.comps) {
    if (!c || typeof c !== 'object' || !c.graph) continue;
    const id = typeof c.id === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(c.id) && !compOf(p, c.id) ? c.id : newCompId(p);
    p.comps.push(tidy({ id, name: freeName(p, c.name), format: c.format, graph: c.graph }));
  }
  if (!p.comps.length) return readProject({ graph: file.graph, style, seed: file.seed, fresh: file.fresh });
  p.main = compOf(p, file.main) ? file.main : p.comps[0].id;
  return p;
}
// What readProject mended without a word, as sentences: a file that names no main comp (or one that is not there) shows
// its first comp, a comp without a graph is left out, an id that cannot be one is replaced. The check of a file says them.
export function projectMends(file) {
  if (!isProject(file)) return [];
  const said = [], comps = file.comps.filter((c) => c && typeof c === 'object'), sound = comps.filter((c) => c.graph), first = sound[0];
  const called = (c) => `"${c.name || c.id || 'without a name'}"`;
  if (first && sound.length > 1 && !sound.some((c) => c.id === file.main)) said.push(file.main === undefined ? `the file has ${sound.length} comps and no "main", so the first one, ${called(first)}, is what is shown: put "main": "<the id of a comp>" beside "comps"` : `"main" is "${file.main}", and no comp has that id, so the first one, ${called(first)}, is what is shown (the ids are ${sound.map((c) => c.id).join(', ')})`);
  for (const c of comps) if (!c.graph) said.push(`the comp ${called(c)} has no "graph", so it is left out`);
  const ids = new Set();
  for (const c of sound) { if (typeof c.id !== 'string' || !/^[A-Za-z][A-Za-z0-9]*$/.test(c.id) || ids.has(c.id)) said.push(`the comp ${called(c)} has the id ${JSON.stringify(c.id)}, which ${ids.has(c.id) ? 'another comp has already' : 'is not a letter followed by letters and digits'}, so it gets a new one and a Comp node that names it finds nothing`); ids.add(c.id); }
  return said;
}
// The graph a page shows of a file: its main comp.
export const mainGraph = (file) => (isProject(file) ? mainOf(readProject(file)).graph : file?.graph) || null;
// Is this a project that a file of before can hold: one comp, as it came.
export const isPlain = (p) => p.comps.length === 1 && p.comps[0].name === MAIN_NAME && !p.comps[0].format;
// What goes into the file: the keys of "head" first, then the graph or the comps, then those of "tail".
export function fileOf(p, head = {}, tail = {}) {
  const seeds = { ...(p.seed ? { seed: p.seed } : null), ...(p.fresh ? { fresh: true } : null) }, style = p.style ? { style: p.style } : null, bare = (g) => (style ? undress(g, p.style) : g);
  return isPlain(p) ? { ...head, ...style, ...seeds, graph: bare(p.comps[0].graph), ...tail } : { ...head, ...style, ...seeds, main: mainOf(p).id, comps: p.comps.map((c) => tidy({ ...c, graph: bare(c.graph) })), ...tail };
}

// ------------------------------------------------------------------ edits
const EMPTY = () => ({ format: 2, nodes: { n1: { type: 'output', x: 520, y: 120 } }, wires: [] });
const withComps = (p, comps, main = p.main) => ({ ...p, main, comps });
// A new comp at the end: empty, or with the graph it is given. Answers the project and the id of the new comp.
export function addComp(p, { name = 'Comp', graph = null, format } = {}) {
  const id = newCompId(p);
  return { project: withComps(p, [...p.comps, tidy({ id, name: freeName(p, name), format, graph: graph || EMPTY() })]), id };
}
export function renameComp(p, id, name) {
  const text = String(name ?? '').trim();
  if (!compOf(p, id) || !text) return p;
  return withComps(p, p.comps.map((c) => (c.id === id ? tidy({ ...c, name: freeName(p, text, id) }) : c)));
}
// A copy of its own, right after the one it was made of.
export function duplicateComp(p, id) {
  const c = compOf(p, id); if (!c) return { project: p, id: null };
  const made = tidy({ ...c, id: newCompId(p), name: freeName(p, c.name), graph: copy(c.graph) }), at = p.comps.indexOf(c);
  return { project: withComps(p, [...p.comps.slice(0, at + 1), made, ...p.comps.slice(at + 1)]), id: made.id };
}
// The last comp stays. When the main comp goes, the first one left is the main comp.
export function removeComp(p, id) {
  if (p.comps.length < 2 || !compOf(p, id)) return p;
  const comps = p.comps.filter((c) => c.id !== id);
  return withComps(p, comps, p.main === id ? comps[0].id : p.main);
}
export const setStyle = (p, style) => { const { style: _was, ...rest } = p; return style ? { ...rest, style } : rest; };
// The seed of the project (vary.js), and whether a page takes another one every time it opens.
export const setSeed = (p, seed, fresh = p.fresh) => { const { seed: _s, fresh: _f, ...rest } = p; return { ...rest, ...(seedOf(seed) ? { seed: seedOf(seed) } : null), ...(fresh ? { fresh: true } : null) }; };
export const setMain = (p, id) => (compOf(p, id) ? withComps(p, p.comps, id) : p);
export const setFormat = (p, id, format) => withComps(p, p.comps.map((c) => (c.id === id ? tidy({ ...c, format: FORMAT.test(format || '') ? format : undefined }) : c)));
export const setGraph = (p, id, graph) => withComps(p, p.comps.map((c) => (c.id === id ? tidy({ ...c, graph }) : c)));

// ------------------------------------------------------------- Comp nodes
// A Comp node shows a comp of the project (instances.js). What that comp puts outside (the knobs of an Input node at
// its top level) are numbers of the Comp node itself: "v_<name>", with keys of their own on the timeline it stands in.
export const WRAP = 'k'; // the Subnet node the graph of a shown comp is put in
// The comp a Comp node names: by its name, or by its id.
export const compFor = (comps, name) => (comps || []).find((c) => c.name === name) || (comps || []).find((c) => c.id === name) || null;
// The knobs a comp puts outside: [{ name, v, min, max, help, key, param }]. key: the number of the built comp it stands
// for; param: the parameter of a Comp node that sets it.
export function knobsOf(comp) {
  for (const [id, n] of Object.entries(comp?.graph?.nodes || {})) if (n.type === 'subin') return (n.knobs || []).map((k) => ({ ...k, key: `${WRAP}_${id}_${k.name}_value`, param: 'v_' + k.name }));
  return [];
}
// What a comp puts outside that is not a number over a wire (a colour, a text, a choice, a number of a Text): [{ name, node, param }],
// kept on the Input node at its top level. Every Comp node has its own value for each, as for a knob.
export function refsOf(comp) {
  for (const n of Object.values(comp?.graph?.nodes || {})) if (n.type === 'subin') return n.refs || [];
  return [];
}
// A component is a comp (CONCEPT.md, "Scene logic is four parts"). The first Director at the top level of a comp gives
// its Comp nodes a slider "state", so an instance can be put in a state of the comp from outside: { id, names, start,
// key } with key the number of the built comp that the instance reads (instances.js), or null.
export function compDirector(comp) {
  for (const [id, n] of Object.entries(comp?.graph?.nodes || {})) if (n.type === 'director' && !n.bypass) {
    const names = String(n.params?.states ?? 'home, one, two').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 8);
    return { id, names, start: Math.min(Math.max(0, Math.round(+n.params?.start || 0)), Math.max(0, names.length - 1)), key: `${WRAP}_${id}_outside` };
  }
  return null;
}
// The Event Outs a comp sends: their names, in it and its subnets. A Comp node has an output for each ("e_<name>"),
// which fires for that instance alone.
export function compEvents(comp) {
  const out = new Set(), walk = (g) => { for (const n of Object.values(g?.nodes || {})) { if (n.type === 'eventout' && !n.bypass) out.add(String(n.params?.name ?? 'event')); if (n.graph) walk(n.graph); } };
  walk(comp?.graph);
  return [...out].filter((x) => /^[\w-]+$/.test(x)).slice(0, 8);
}
export const EVENT_PORT = 'e_';
// The values of the project that every instance has for itself (graph.vars with each: true).
export const eachNames = (graph) => new Set((Array.isArray(graph?.vars) ? graph.vars : []).filter((v) => v?.each && String(v.name ?? '').trim()).map((v) => String(v.name).trim()));
// The name an instance says or hears a name of its own by, on the bus of the page: "#<Comp node>:<name>".
export const ownName = (comp, name) => `#${comp}:${name}`;
// A wire from the output "e_<name>" of a Comp node is a Page In of its own, hidden, that hears "#<Comp node>:<name>":
// what that instance says when its Event Out of that name fires (instances.js). So it counts as any message of the
// project: at the next step, on both backends, and a Director that reads it knows it at the step itself.
export function resolveCompEvents(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [], list = wires.filter((w) => nodes[w.from[0]]?.type === 'comp' && w.from[1].startsWith(EVENT_PORT));
  if (!list.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: wires.filter((w) => !list.includes(w)) };
  for (const w of list) {
    const [id, port] = w.from, name = port.slice(EVENT_PORT.length), heard = ownName(id, name);
    // (one ear per event: "a-b" and "ab" are two events, so the second gets an id of its own)
    let ear = `${id}Ev${name.replace(/\W/g, '')}`;
    while (out.nodes[ear] && out.nodes[ear].params?.name !== heard) ear += '_';
    out.nodes[ear] ||= { type: 'pagein', params: { name: heard, value: 0 } };
    out.wires.push({ ...w, from: [ear, 'age'] });
  }
  return out;
}
// The comps Comp nodes can show now: the studio and a page say so before a graph is read or built.
const shown = { comps: null };
export const showComps = (comps) => { shown.comps = Array.isArray(comps) ? comps : null; };
// The comp a Comp node shows, among those.
export const shownComp = (node) => compFor(shown.comps, node?.params?.comp ?? '');
// The parameters a Comp node has on top of those of its type: one for every knob of the comp it shows.
// (And one for everything else the comp puts outside: compParams in subnet.js.)
export function knobParams(node) {
  const comp = compFor(shown.comps, node?.params?.comp ?? ''), out = {};
  const dir = compDirector(comp);
  if (dir && dir.names.length > 1) out.state = { v: dir.start, min: 0, max: dir.names.length - 1, step: 1, late: true, comp: 'state', names: dir.names,
    help: `the state of ${comp.name}, as its Director says: ` + dir.names.map((s, i) => `${i} is ${s}`).join(', ') + '. Keys, a slider or a wire put this instance there; a Director wired here goes to the state with the same name' };
  for (const k of knobsOf(comp)) out[k.param] = { v: k.v, min: k.min, max: k.max, label: k.name, help: k.help || `"${k.name}" of ${comp.name}, for this node alone`, knob: true, ...(k.step ? { step: k.step } : {}), ...(k.soft ? { soft: k.soft } : {}), ...(k.tab ? { tab: k.tab } : {}) };
  return out;
}
