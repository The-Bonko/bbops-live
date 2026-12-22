// bbops live — how fast a point moves over the screen, for the output "motion" of Render Points.
//
// A point knows its own speed only inside a Points block, and nothing in a point says that the Camera turns or that an
// Oscillator moves the pattern. So the place of every point is remembered instead, after the Camera and everything
// else: where it is at this step and where it was one step before. That is this hidden node, a grid with two numbers of
// two cells for every row. It is only put in front of a Render Points whose "motion" somebody reads.
//
//   first half       xy: where the point is now, zw: where it was one step ago, in cells of the canvas
//   second half      x: its age, y: 1 when it was drawn, z: 1 once this grid has started
//
// A point that was not there one step ago (just born, or born again) has no place to compare with. It moves as its own
// speed says, seen through the lens.

import { LENS } from './shade.js';
import { STEP } from './step.js';

// A square of points and the same once more below it: 256 across, wider when there are more of them.
export const traceWide = (n) => { let w = 256; while (w * w < n && w < 1024) w *= 2; return w; };

export const pointTrace = {
  hidden: true, group: 'Utility', title: 'Point Trace', help: 'Remembers where every point was one step ago.',
  in: [{ name: 'points', type: 'points', help: 'the points as they are drawn' }],
  types: { out: 'value' }, // (so it has no small picture of its own)
  params: {},
  state: {
    prec: 'f32', size: (c) => { const w = traceWide(c.room('points')); return [w, w * 2]; },
    step: (c) => { const ROWS = traceWide(c.room('points')); return `  let i: u32 = u32((c.y % ${ROWS}) * ${ROWS} + c.x);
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
  return vec4f(q.pos.xy, q.pos.xy - (q.vel.xy + nearer) / U.cell * ${STEP});`; },
  },
  out: { out: (c) => `  return ${c.grid}Raw(vec2i(p));` },
};

// The same for a Render Points that blurs its points along the way they move (streaks "blur"): a grid of its own, three
// squares of points below each other, so a Render Points whose "motion" is read keeps the kernel it had.
//
//   first third      xy: where the point is now, zw: where it was one step ago
//   second third     x: its age, y: 1 when it was drawn, z: 1 once this grid has started
//   last third       xy: where it was two steps ago (a path with a bend in it needs three places)
//
// It may be mixed with what it held one step ago (blends), so the pictures in between two steps of a render with
// motion blur each get the piece of the way that is theirs.
export const pointPath = {
  hidden: true, group: 'Utility', title: 'Point Path', help: 'Remembers where every point was one and two steps ago.',
  in: [{ name: 'points', type: 'points', help: 'the points as they are drawn' }],
  types: { out: 'value' },
  params: {},
  state: {
    blends: true, prec: 'f32', size: (c) => { const w = traceWide(c.room('points')); return [w, w * 3]; },
    step: (c) => { const ROWS = traceWide(c.room('points')); return `  let i: u32 = u32((c.y % ${ROWS}) * ${ROWS} + c.x);
  if (i >= ${c.many('points')}) { return vec4f(0.0); }
  let q: Point = ${c.pts('points')}(i);
  let there: bool = q.size > 0.0 && q.life >= 0.0;
  let part: i32 = c.y / ${ROWS};
  if (part == 1) { return vec4f(q.age, select(0.0, 1.0, there), 1.0, 0.0); }
  let at: vec2i = vec2i(c.x, c.y % ${ROWS});
  let was: vec4f = ${c.grid}Raw(at);
  let old: vec4f = ${c.grid}Raw(at + vec2i(0, ${ROWS}));
  if (there && old.z > 0.5 && old.y > 0.5 && q.age >= old.x) {
    if (part == 2) { return vec4f(was.zw, 0.0, 0.0); }
    return vec4f(q.pos.xy, was.xy);
  }
  // A point that was not there one step ago: it came along the way its own speed says, seen through the lens.
  let lens: vec4f = ${LENS(c)};
  let nearer: vec2f = (q.pos.xy - U.grid * 0.5) * (q.vel.z / max(lens.x - q.pos.z, 0.01 * lens.x) * lens.z);
  let back: vec2f = (q.vel.xy + nearer) / U.cell * ${STEP};
  if (part == 2) { return vec4f(q.pos.xy - back * 2.0, 0.0, 0.0); }
  return vec4f(q.pos.xy, q.pos.xy - back);`; },
  },
  out: { out: (c) => `  return ${c.grid}Raw(vec2i(p));` },
};
// Is this a Render Points that blurs its points along their way?
export const blursPoints = (n) => n?.type === 'renderpoints' && n.params?.streaks === 'blur';

// Every Render Points whose "motion" is read gets one, beside the wire its points come in through. After the cameras.
export function resolveMotion(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const asked = (id) => wires.some((w) => w.from[0] === id && w.from[1] === 'motion') || (graph.view === id && graph.viewOut === 'motion');
  const list = Object.keys(nodes).filter((id) => nodes[id].type === 'renderpoints' && !nodes[id].bypass && asked(id) && wires.some((w) => w.to[0] === id && w.to[1] === 'points'));
  const blurred = Object.keys(nodes).filter((id) => blursPoints(nodes[id]) && !nodes[id].bypass && wires.some((w) => w.to[0] === id && w.to[1] === 'points'));
  if (!list.length && !blurred.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of blurred) {
    const path = `${id}_path`;
    out.nodes[path] = { type: 'pointpath', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    for (const name of ['points', 'lens']) { const w = wires.find((x) => x.to[0] === id && x.to[1] === name); if (w) out.wires.push({ from: w.from, to: [path, name] }); }
    out.wires.push({ from: [path, 'out'], to: [id, 'path'] });
  }
  for (const id of list) {
    const trace = `${id}_trace`;
    out.nodes[trace] = { type: 'pointtrace', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    for (const name of ['points', 'lens']) { const w = wires.find((x) => x.to[0] === id && x.to[1] === name); if (w) out.wires.push({ from: w.from, to: [trace, name] }); }
    out.wires.push({ from: [trace, 'out'], to: [id, 'trace'] });
  }
  return out;
}
