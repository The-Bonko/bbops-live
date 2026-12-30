// bbops live — events: the `event` label on Value ports, and the node Event (the logic of what fires).
//
// A click is a Value: an age that falls back to 0 when it fires (CONCEPT.md, "Events are values with a label"). There
// is no wire type for it; a port that gives or takes such an age carries the label `event`, so the studio can draw it
// as a triangle and flash its wire, and `check` and an agent can tell a click from a level. The label changes no kernel.
//
// The node Event takes up to four events and lets them through as any, once, through a gate, every n-th or after a
// delay. It has no kernel of its own: like a Director it is worked out in plain code at every fixed step (director.js,
// createDirectors), and what comes out are two numbers of the page, the time of the last event and how many there were.

import { varNames } from './vars.js';
import { knownAt } from './director.js';
import { DOES } from './does.js';

// The outputs that are an age that falls back to 0 when something happens, and the inputs that take one. New nodes say
// `{ type: 'value', label: 'event' }` themselves; these were there before the label.
const OUTS = {
  pointer: ['click', 'release'], button: ['click'], hotspot: ['click'], pointbuttons: ['click'], menu: ['click'], key: ['age'], drag: ['tap'],
  pagein: ['age'], midiin: ['age'], mididevice: ['age'], oscin: ['age'], pagerole: ['age'], trigger: ['age'],
  director: ['age'], handtracker: ['click', 'release'], onset: ['hit'], beat: ['hit'], audiohub: ['hit'], notes: ['age'],
  sections: ['age'], curvehit: ['click'],
};
const INS = { toggle: ['event'], counter: ['event', 'reset'], hold: ['event'], eventout: ['source'], oscout: ['source'], accumulate: ['reset'] };

// Puts the label on the ports of the library (nodes.js, once).
export function labelEvents(library) {
  for (const [type, outs] of Object.entries(OUTS)) {
    const d = library[type];
    if (!d?.types) continue;
    for (const o of outs) if (d.types[o] === 'value') d.types[o] = { type: 'value', label: 'event' };
  }
  for (const [type, ins] of Object.entries(INS)) {
    const d = library[type];
    for (const i of d?.in || []) if (ins.includes(i.name) && !i.label) i.label = 'event';
  }
}
// Is this output of a node of the library an event?
// (library: NODES, or what describe() gives the studio, where the types of the outputs are in "outs")
export const isEvent = (library, type, out) => (library[type]?.types?.[out] ?? library[type]?.outs?.[out])?.label === 'event';

export const EVENT_INPUTS = ['a', 'b', 'c', 'd'];
export const EVENT_MODES = ['any', 'once', 'gate', 'every', 'delay'];

export const eventNode = {
  moves: true, memory: true, // (what it let through, and since when: kept by the runtime)
  group: 'Utility', title: 'Event', added: '2026-12-27',
  topics: ['Interaction>counter', 'Motion>director'], after: ['director', 'counter', 'toggle', 'eventout', 'envelope'],
  also: ['Gate', 'Do once', 'Once', 'Do N', 'Every', 'Every other', 'Delay', 'Retrigger', 'Debounce', 'Any', 'Or', 'Merge events', 'Trigger', 'Fire', 'Branch', 'Event logic', 'Sequence', 'Blueprint'],
  icon: '<path d="M4 7l5 5-5 5"/><path d="M11 12h4"/><path d="M15 7l5 5-5 5"/>',
  uses: ['a sound that plays only the first time a visitor clicks, until the page goes back to its start', 'a button whose click counts only while a menu is open, or comes half a second later'],
  help: 'The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a Page In), and one comes out, as an age that falls back to 0 and a count, like a click. ' +
    '"mode" says which get through. any: every one of them. once: only the first, until "reset" fires. gate: only while "open" is above 0.5. every: every n-th one. delay: "delay" seconds later, and a new one before that starts the wait again (it comes once, after the last). ' +
    'A plain number counts as an event when it rises past 0.5. It is worked out at every fixed step, as a Director is; a click that only the video card knows counts four steps later, so a session plays back exactly. ' +
    'In scene logic (feel > decide > move > state) it is a "decide" without states: for what has states, a Director; on the card a Toggle, Counter or Hold does the same for numbers.',
  in: [
    ...EVENT_INPUTS.map((k) => ({ name: k, type: 'value', label: 'event', help: `an event: an age that falls back to 0 (a click), or a number that rises past 0.5${k === 'a' ? '' : '. Every one counts, as one more'}` })),
    { name: 'open', type: 'value', help: 'for "gate": events get through while this is above 0.5. Nothing wired: always' },
    { name: 'reset', type: 'value', label: 'event', help: 'starts again: "once" lets the next one through, "every" counts from 0 and a "delay" that waits is called off' },
  ],
  grow: { names: EVENT_INPUTS, min: 2 },
  types: { age: { type: 'value', label: 'event' }, count: 'value' },
  params: {
    mode: { v: 'any', choice: EVENT_MODES, fixed: true, wire: false, port: false, help: 'which events get through: any, once (the first until reset), gate (while open), every (the n-th), delay (later, the last of a quick row)' },
    n: { v: 2, min: 1, max: 100, soft: [1, 10], step: 1, fixed: true, wire: false, port: false, when: { mode: ['every'] }, help: 'for "every": one of so many gets through, the n-th, the 2n-th and so on' },
    delay: { v: 0.5, min: 0, max: 60, soft: [0, 3], fixed: true, wire: false, port: false, when: { mode: ['delay'] }, help: 'for "delay": the seconds it waits, in steps of 1/60' },
    // Filled in by the runtime: how many came out, and the time of the last one.
    now: { v: 0, hidden: true }, at: { v: -1000000, hidden: true },
  },
  out: {
    age: (c) => `  return vec4f(U.time - U.${c.id}_at);`,
    count: (c) => `  return vec4f(U.${c.id}_now);`,
  },
};

// ---------------------------------------------------------------- heard in the project
// An Event Out is also heard inside the project: a Page In with the same name, here or in another comp, gives its count,
// and its age starts again. listen: the names a Page In of the project uses (namesHeard). An Event Out whose name nobody
// listens to stays as it was: nothing is added to the graph, and old graphs keep their kernels to the letter.
// Its count is known at the step itself when what fires it is an Event or the age of a Director or a Page In; otherwise a
// hidden node writes it down at every step and it is read back LATE steps later (as the inputs of a Director).
export function resolveHeard(graph, listen = null) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const name = (id) => String(nodes[id].params?.name ?? 'event');
  const here = new Set(Object.values(nodes).filter((n) => n.type === 'pagein' && !n.bypass).map((n) => String(n.params?.name ?? 'scene')));
  // (a Restart and a Play Sound are always heard: by the runtime itself, restart.js)
  const ids = Object.keys(nodes).filter((id) => !nodes[id].bypass && (DOES[nodes[id].type] || nodes[id].type === 'eventout' && (here.has(name(id)) || listen?.has(name(id)))));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    let from = wires.findLast((w) => w.to[0] === id && w.to[1] === 'source');
    while (from && nodes[from.from[0]]?.type === 'null' && !nodes[from.from[0]].bypass) from = wires.findLast((w) => w.to[0] === from.from[0] && w.to[1] === 'source');
    const s = from && nodes[from.from[0]], src = from?.from[0], port = from?.from[1];
    let input;
    if (s && !s.bypass && (s.type === 'event' && port === 'age' || ['pagein', 'director'].includes(s.type) && port === 'age')) input = { key: `${src}_at`, kind: 'at', node: src, out: 'age' };
    else { const log = `${id}Heard`; out.nodes[log] = { type: 'cuelog', like: id }; out.wires.push({ from: [id, 'out'], to: [log, 'source'] }); input = { log, kind: 'count' }; }
    // With a "value" wired the name is set to that number when it fires, not to the count: a hidden node writes it down too.
    let value = wires.findLast((w) => w.to[0] === id && w.to[1] === 'value');
    while (value && nodes[value.from[0]]?.type === 'null' && !nodes[value.from[0]].bypass) value = wires.findLast((w) => w.to[0] === value.from[0] && w.to[1] === 'source');
    // A number plain code knows at the step itself (a Value, a Page In, the state of a Director, the count of an Event) is
    // read there; only one the video card works out is written down and read LATE steps later.
    const into = (to, p) => wires.findLast((w) => w.to[0] === to && w.to[1] === p);
    const known = value && knownAt(nodes[value.from[0]], value.from[0], value.from[1], into);
    if (known) input = { ...input, value: { key: known.key, kind: 'level', node: value.from[0] } };
    else if (value && nodes[value.from[0]]) {
      const log = `${id}HeardValue`;
      out.nodes[log] = { type: 'cuelog', like: id };
      out.wires = out.wires.filter((w) => !(w.to[0] === id && w.to[1] === 'value'));
      out.wires.push({ from: value.from, to: [log, 'source'] });
      input = { ...input, value: { log, kind: 'level' } };
    }
    out.nodes[id] = { ...nodes[id], heardInput: input };
  }
  return out;
}
// The names every Page In of a project listens to: in the graph, its subnets and its comps.
export function namesHeard(graph, comps = []) {
  const names = varNames(graph); // (and the values of the project: a Text with {name} reads them, vars.js)
  const walk = (g) => { for (const n of Object.values(g?.nodes || {})) { if (n.type === 'pagein' && !n.bypass) names.add(String(n.params?.name ?? 'scene')); if (n.graph) walk(n.graph); } };
  walk(graph); for (const c of comps || []) walk(c.graph);
  // (an output of a Comp node for an Event Out of its comp: that Event Out is heard, by that instance alone: project.js)
  const ports = (g) => { for (const w of g?.wires || []) if (g.nodes?.[w.from[0]]?.type === 'comp' && /^e_/.test(w.from[1])) names.add(w.from[1].slice(2)); for (const n of Object.values(g?.nodes || {})) if (n.graph) ports(n.graph); };
  ports(graph); for (const c of comps || []) ports(c.graph);
  return names;
}
// Who sends and who listens, per name, in a project: { name: { send: [{ comp, node }], listen: [{ comp, node }] } }.
// comp: the name of the comp, or '' for the graph itself.
export function talkOf(graph, comps = []) {
  const out = {};
  const at = (n) => (out[n] ||= { send: [], listen: [] });
  const walk = (g, comp, pre = '') => { for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (n.bypass) continue;
    if (n.type === 'eventout') at(String(n.params?.name ?? 'event')).send.push({ comp, node: pre + id });
    if (n.type === 'pagein') at(String(n.params?.name ?? 'scene')).listen.push({ comp, node: pre + id });
    if (n.graph) walk(n.graph, comp, pre + id + '/');
  } };
  walk(graph, ''); for (const c of comps || []) walk(c.graph, c.name || c.id);
  return out;
}

// ---------------------------------------------------------------- watched in the studio
// A click that only the video card knows, wired straight into an event input of a node that counts on the video card (a
// Counter, a Toggle, an Event Out): the studio can still see it come in, flash the wire and stop the clock on it. Only
// when it asks (compileGraph({ watch: true }), the stage of the studio): a hidden node writes the click down at every step,
// read back four steps later like the inputs of a Director. A graph nobody watches gets nothing, so its kernels stay.
const KNOWN = ['event', 'director', 'pagein', 'midiin', 'mididevice', 'oscin', 'value', 'keys', 'menu'];
export const watchable = (library, fromType, fromPort, toType, toPort) => !KNOWN.includes(fromType) && !['event', 'director'].includes(toType)
  && isEvent(library, fromType, fromPort) && library[toType]?.in?.some((p) => p.name === toPort && p.label === 'event');
export const watchId = (to, port) => `${to}Watch${port}`;
export function resolveWatch(graph, library) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const list = wires.filter((w) => nodes[w.from[0]] && nodes[w.to[0]] && !nodes[w.from[0]].bypass && !nodes[w.to[0]].bypass && watchable(library, nodes[w.from[0]].type, w.from[1], nodes[w.to[0]].type, w.to[1]));
  if (!list.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires], watched: [] };
  for (const w of list) {
    const id = watchId(w.to[0], w.to[1]);
    if (out.nodes[id]) continue;
    out.nodes[id] = { type: 'cuelog', like: w.to[0] };
    out.wires.push({ from: w.from, to: [id, 'source'] });
    out.watched.push({ id, target: w.to[0], port: w.to[1] });
  }
  return out;
}
