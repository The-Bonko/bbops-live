// bbops live — where every corner of a mesh was one step ago, for the output "motion" of Render Mesh.
//
// A triangle does not know how it moves: the Camera turns, a slider of the Mesh In turns the model, a node bends it. So
// the place of every corner is remembered, after the Camera and everything else, as Point Trace does for points
// (motion.js). This hidden node is only put in front of a Render Mesh whose "motion" somebody reads.
//
//   upper half     where the corner is now: xy across as the camera sees it (times the lens), z how far (the w the
//                  place on the screen is divided by), w 1 when it is there
//   lower half     the same one step ago
//
// Three cells for every triangle, in the order of its corners. A triangle that was not there one step ago, or stood
// behind the eye, has no motion.

import { LENS } from './shade.js';

// How wide the grid is for so many triangles, and how many rows one half has.
export const meshTraceSize = (tris) => { const n = Math.max(3, tris * 3); let w = 256; while (w * w < n && w < 4096) w *= 2; return [w, Math.max(1, Math.ceil(n / w))]; };
const roomOf = (c) => Math.max(c.roomIn('mesh'), 1);
const MID = 'U.grid * 0.5';

export const meshTrace = {
  hidden: true, group: 'Utility', title: 'Mesh Trace', help: 'Remembers where every corner of a mesh was one step ago.',
  in: [{ name: 'mesh', type: 'mesh', help: 'the triangles as they are drawn' }],
  types: { out: 'value' }, // (so it has no small picture of its own)
  params: {},
  state: {
    prec: 'f32', size: (c) => { const [w, h] = meshTraceSize(roomOf(c)); return [w, h * 2]; },
    step: (c) => { const [W, H] = meshTraceSize(roomOf(c)); c.lib('tri'); return `  if (c.y >= ${H}) { return ${c.grid}Raw(c - vec2i(0, ${H})); }
  let j: u32 = u32(c.y * ${W} + c.x);
  let i: u32 = j / 3u;
  if (f32(i) >= ${c.trisMany('mesh')}) { return vec4f(0.0); }
  let t: Tri = ${c.tris('mesh')}(i);
  if (t.obj < 0.5) { return vec4f(0.0); }
  let k: u32 = j % 3u;
  let lens: vec4f = ${LENS(c)};
${['row0', 'row1', 'row2'].map((r, n) => `  let ${r}: vec4f = ${c.wired(r) ? c.in(r, MID) : `vec4f(${[0, 1, 2, 3].map((x) => (x === n ? '1.0' : '0.0')).join(', ')})`};\n`).join('')}  let at: vec3f = select(t.a, select(t.b, t.c, k == 2u), k >= 1u) - vec3f(${MID}, 0.0);
  let cs: vec3f = vec3f(dot(at, row0.xyz) + row0.w, dot(at, row1.xyz) + row1.w, dot(at, row2.xyz) + row2.w);
  let w: f32 = (1.0 - lens.z) + lens.z * (lens.x - cs.z) / lens.x;
  return vec4f(cs.xy * lens.y, w, 1.0);`; },
  },
  out: { out: (c) => `  return ${c.grid}Raw(vec2i(p));` },
};

// Every Render Mesh whose "motion" is read gets one, beside the wire its mesh comes in through. After the cameras.
export function resolveMeshMotion(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const asked = (id) => wires.some((w) => w.from[0] === id && w.from[1] === 'motion') || (graph.view === id && graph.viewOut === 'motion');
  const list = Object.keys(nodes).filter((id) => nodes[id].type === 'rendermesh' && !nodes[id].bypass && asked(id) && wires.some((w) => w.to[0] === id && w.to[1] === 'mesh'));
  if (!list.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of list) {
    const trace = `${id}_trace`;
    out.nodes[trace] = { type: 'meshtrace', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    for (const name of ['mesh', 'lens', 'row0', 'row1', 'row2']) { const w = wires.find((x) => x.to[0] === id && x.to[1] === name); if (w) out.wires.push({ from: w.from, to: [trace, name] }); }
    out.wires.push({ from: [trace, 'out'], to: [id, 'trace'] });
  }
  return out;
}
