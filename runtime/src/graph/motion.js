// bbops live — how fast a point moves over the screen, for the output "motion" of Render Points.
//
// A point knows its own speed only inside a Points block, and nothing in a point says that the Camera turns or that an
// Oscillator moves the pattern. So the place of every point is remembered instead, after the Camera and everything
// else: where it is at this step and where it was one step before. That is this hidden node, a grid with two numbers of
// two cells for every row. It is only put in front of a Render Points whose "motion" somebody reads.
//
//   rows 0 - 255     xy: where the point is now, zw: where it was one step ago, in cells of the canvas
//   rows 256 - 511   x: its age, y: 1 when it was drawn, z: 1 once this grid has started
//
// A point that was not there one step ago (just born, or born again) has no place to compare with. It moves as its own
// speed says, seen through the lens.

import { LENS } from './shade.js';
import { STEP } from './step.js';

const ROWS = 256; // of 256 points each (POOL_H in compile.js)

export const pointTrace = {
  hidden: true, group: 'Utility', title: 'Point Trace', help: 'Remembers where every point was one step ago.',
  in: [{ name: 'points', type: 'points', help: 'the points as they are drawn' }],
  types: { out: 'value' }, // (so it has no small picture of its own)
  params: {},
  state: {
    prec: 'f32', size: [256, ROWS * 2],
    step: (c) => `  let i: u32 = u32((c.y % ${ROWS}) * 256 + c.x);
  if (i >= ${c.many('points')}) { return vec4f(0.0); }
  let q: Point = ${c.pts('points')}(i);
  let there: bool = q.size > 0.0 && q.life >= 0.0;
  if (c.y >= ${ROWS}) { return vec4f(q.age, select(0.0, 1.0, there), 1.0, 0.0); }
  let was: vec4f = ${c.grid}Raw(c);
  let old: vec4f = ${c.grid}Raw(c + vec2i(0, ${ROWS}));
  if (there && old.z > 0.5 && old.y > 0.5 && q.age >= old.x) { return vec4f(q.pos.xy, was.xy); }
  let lens: vec4f = ${LENS(c)};
  // What comes nearer also moves away from the middle of the picture.
  let nearer: vec2f = (q.pos.xy - U.grid * 0.5) * (q.vel.z / max(lens.x - q.pos.z, 0.01 * lens.x) * lens.z);
  return vec4f(q.pos.xy, q.pos.xy - (q.vel.xy + nearer) / U.cell * ${STEP});`,
  },
  out: { out: (c) => `  return ${c.grid}Raw(vec2i(p));` },
};

// Every Render Points whose "motion" is read gets one, beside the wire its points come in through. After the cameras.
export function resolveMotion(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const asked = (id) => wires.some((w) => w.from[0] === id && w.from[1] === 'motion') || (graph.view === id && graph.viewOut === 'motion');
  const list = Object.keys(nodes).filter((id) => nodes[id].type === 'renderpoints' && !nodes[id].bypass && asked(id) && wires.some((w) => w.to[0] === id && w.to[1] === 'points'));
  if (!list.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of list) {
    const trace = `${id}_trace`;
    out.nodes[trace] = { type: 'pointtrace', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    for (const name of ['points', 'lens']) { const w = wires.find((x) => x.to[0] === id && x.to[1] === name); if (w) out.wires.push({ from: w.from, to: [trace, name] }); }
    out.wires.push({ from: [trace, 'out'], to: [id, 'trace'] });
  }
  return out;
}
