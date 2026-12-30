// bbops live — a number as it was one step ago, for the speed of a Transform that a wire drives.
//
// A Transform on a volume with "motion" always says how fast it moves (voltransform.js): where a place was one step
// ago, with its sliders of then, against where it is now. A slider of its own the page keeps (feature.was), and a knob
// of a Model is a Value whose number the page keeps too. A wire from anything else (a Drive, an Oscillator, a Pointer,
// a Value that is wired itself) is worked out on the video card at every step, so nobody on the page knows what it was.
// The build puts a Step Ago beside such a Transform (withStepAgo, after the engines are in place): its sliders take a
// copy of each such wire, with the same range and the same slider under it, and its memory keeps for every one the
// number of this step and of the step before, each with the step it was written in. So it does not matter whether the
// collider reads it before or after the Step Ago has written this step. The Transform reads it back (c.was in compile.js).
//
// Only a Transform with "motion" always gets one, which only a Transform made in the editor has: every graph from before
// keeps its kernels to the letter.

import { PORT } from './types.js';
import { MOTION, MOVES } from './voltransform.js';

const N = MOTION.length;
const slots = [...Array(N).keys()];

export const stepAgo = {
  hidden: true, moves: true, group: 'Utility', title: 'Step Ago',
  help: 'A number as it was one step ago: the build puts one beside a Transform that a wire drives, so a wall it moves says how fast it goes.',
  in: [],
  params: Object.fromEntries(slots.map((i) => [`v${i}`, { v: 0, min: -1e9, max: 1e9, help: `the number to keep (a copy of a wire into a slider of the Transform it is for)` }])),
  types: Object.fromEntries(slots.map((i) => [`w${i}`, 'value'])),
  // Cell i: the number now, the step it was written in (plus one: 0 is never), the number before, its step.
  state: {
    prec: 'f32', size: [N, 1],
    step: (c) => `  let old: vec4f = ${c.grid}Raw(vec2i(c.x, 0));
  if (old.y == U.frame + 1.0) { return old; }
  var now: f32 = 0.0;
${slots.map((i) => `  if (c.x == ${i}) { now = ${c.u(`v${i}`)}; }\n`).join('')}  return vec4f(now, U.frame + 1.0, old.x, old.y);`,
  },
  out: Object.fromEntries(slots.map((i) => [`w${i}`, (c) => `  let now: f32 = ${c.u(`v${i}`)};
  let s: vec4f = ${c.grid}Raw(vec2i(${i}, 0));
  let f: f32 = U.frame + 1.0;
  if (s.y == f && s.w == f - 1.0) { return vec4f(s.z); }
  if (s.y == f - 1.0) { return vec4f(s.x); }
  return vec4f(now);`])),
};

// The graph with a Step Ago beside every Transform on a volume with "motion" always whose place a wire drives that the
// page does not know (see above). It writes down which slot is whose: node.wasFrom = { slider: [Step Ago, output] }.
export function withStepAgo(graph, NODES) {
  const nodes = graph?.nodes || {};
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    if (n.type !== 'voltransform' || n.bypass) continue;
    const d = NODES.voltransform;
    if (!MOVES((k) => n.params?.[k] ?? d.params[k]?.v)) continue;
    const into = (k) => graph.wires.find((w) => w.to[0] === id && w.to[1] === PORT + k);
    const page = (w) => { const f = nodes[w.from[0]]; return f?.type === 'value' && !f.bypass && !graph.wires.some((x) => x.to[0] === w.from[0] && x.to[1] === PORT + 'value'); }; // (the page keeps the number of a Value)
    const driven = MOTION.map((k, i) => [k, i, into(k)]).filter(([, , w]) => w && !page(w));
    if (!driven.length) continue;
    out ||= { ...graph, nodes: { ...nodes }, wires: [...graph.wires] };
    const h = `${id}Ago`;
    out.nodes[h] = { type: 'stepago', owner: id, params: Object.fromEntries(driven.map(([k, i]) => [`v${i}`, +(n.params?.[k] ?? d.params[k]?.v ?? 0)])) };
    for (const [, i, w] of driven) out.wires.push({ ...w, to: [h, PORT + `v${i}`] });
    out.nodes[id] = { ...n, wasFrom: Object.fromEntries(driven.map(([k, i]) => [k, [h, `w${i}`]])) };
  }
  return out || graph;
}
