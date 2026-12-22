// bbops live — the floor grid of the studio: a help for the eye while you look through a Camera.
//
// Only the studio asks for it (mount with floor: true), and only a graph whose display flag is on a Camera or a
// Camera Blend gets it. It is never part of a graph, a saved file, a render or an export. Without it the kernels
// are to the letter what they were; with it only the kernel of the picture changes, so no simulation notices.
//
// Two nodes are put in front of the Output for the moment (they are not in the graph):
//
//   floorview   draws the floor (flat, at the bottom edge of the canvas) under the picture, and the edges of the
//               canvas and a small cross of axes at its middle over it
//   floorcard   lays a flat picture on the canvas as a card that stands in space, at z = 0
//
// What was drawn through the camera already (Render Points, Render Lines, a Shade, and what is made from those)
// stays as it is. Everything else is flat and becomes a card: the whole picture when nothing in it has depth, else
// the flat layers that a row of Combine and Adjust nodes in front of the Output puts together with it. A node that
// something else reads as well (a block, an Event Out) is left alone, so what it remembers stays the same.
//
// The camera is read from the same parts a Shade uses (lens, row0 to row2: see shade.js), here the other way round:
// from a pixel back into the world.

import { PORT, sinkOf } from './types.js';
import { VIEW_PARTS } from './shade.js';

export const FLOOR = 'viewfloor'; // (no __ in a name: GLSL keeps those for itself)
const CARD = 'viewcard';
export const isFloor = (id) => id.includes(FLOOR) || id.includes(CARD); // these nodes, and the cameras made for them

export const FLOOR_LIB = /* wgsl */ `
fn floorTurn(r0: vec4f, r1: vec4f, r2: vec4f, v: vec3f) -> vec3f { return r0.xyz * v.x + r1.xyz * v.y + r2.xyz * v.z; }
// Where the line of sight through a place on the screen (from the middle, in cells) meets the plane dot(n, place) = at.
// w is under 0 where it does not: the plane lies behind the camera there.
fn floorHit(r0: vec4f, r1: vec4f, r2: vec4f, lens: vec4f, s: vec2f, n: vec3f, at: f32) -> vec4f {
  let q: vec2f = s / max(lens.y, 0.0001);
  let o: vec3f = floorTurn(r0, r1, r2, vec3f(q * (1.0 - lens.z), lens.x) - vec3f(r0.w, r1.w, r2.w));
  let d: vec3f = floorTurn(r0, r1, r2, vec3f(q * lens.z, -lens.x));
  let k: f32 = dot(n, d);
  if (abs(k) < 0.00001 * lens.x) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let t: f32 = (at - dot(n, o)) / k;
  if (lens.z > 0.5 && t < 0.02) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(o + d * t, 1.0);
}
// A place in the world on the screen, from the middle; z is 0 when it lies behind the camera.
fn floorSeen(r0: vec4f, r1: vec4f, r2: vec4f, lens: vec4f, w: vec3f) -> vec3f {
  let v: vec3f = vec3f(dot(r0, vec4f(w, 1.0)), dot(r1, vec4f(w, 1.0)), dot(r2, vec4f(w, 1.0)));
  let away: f32 = lens.x - v.z;
  if (lens.z > 0.5 && away < 0.02 * lens.x) { return vec3f(0.0); }
  return vec3f(v.xy * lens.y * mix(1.0, lens.x / max(away, 0.02 * lens.x), lens.z), 1.0);
}
// The lines between the squares of a grid, 1 on a line. Lines that lie too close together fade.
fn floorLines(q: vec2f, foot: vec2f) -> f32 {
  let d: vec2f = abs(fract(q - 0.5) - 0.5) / foot;
  let a: vec2f = (1.0 - min(d, vec2f(1.0))) * (1.0 - smoothstep(vec2f(0.15), vec2f(0.5), foot));
  return max(a.x, a.y);
}
fn floorAxis(s: vec2f, a: vec3f, b: vec3f, wide: f32) -> f32 {
  if (a.z * b.z < 0.5) { return 0.0; }
  let ab: vec2f = b.xy - a.xy;
  let h: f32 = clamp(dot(s - a.xy, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return 1.0 - smoothstep(0.7, 1.7, length(s - a.xy - ab * h) / wide);
}
`;

const PARTS_IN = VIEW_PARTS.map((name) => ({ name, help: 'a part of the Camera' }));
// wide: a CSS pixel of the canvas in cells, or a pixel of the picture where that is coarser.
const HEAD = (c) => VIEW_PARTS.map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('') + `  let s: vec2f = p - U.grid * 0.5;
  let wide: f32 = max(U.view.x / U.render.x, 1.0) / U.cell;
  let size: vec2f = U.view / U.cell;
`;
const hit = (s, n, at) => `floorHit(row0, row1, row2, lens, ${s}, ${n}, ${at})`;
// The same place, and how far a pixel to the right and one down are from it.
const three = (name, n, at) => `  let ${name}: vec4f = ${hit('s', n, at)};
  let ${name}x: vec4f = ${hit('s + vec2f(wide, 0.0)', n, at)};
  let ${name}y: vec4f = ${hit('s + vec2f(0.0, wide)', n, at)};
`;
const CANVAS = ['vec3f(0.0, 0.0, 1.0)', '0.0'];

export const floorNodes = {
  floorview: {
    hidden: true, keeps: true, group: 'Utility', title: 'Floor grid', help: 'The floor grid of the studio.',
    in: [{ name: 'source', type: 'color', help: 'the picture' }, ...PARTS_IN],
    types: { out: 'color' }, params: {},
    out: { out: (c) => {
      c.lib('floor');
      const picture = c.in('source'); // asked for first, so everything it uses keeps its place in the kernels
      return `${HEAD(c)}  var col: vec4f = ${picture};
${three('f', 'vec3f(0.0, 1.0, 0.0)', 'size.y - U.grid.y * 0.5')}  if (min(f.w, min(fx.w, fy.w)) > 0.0) {
    let unit: f32 = 0.1 * U.grid.y;
    let foot: vec2f = max(abs(fx.xz - f.xz) + abs(fy.xz - f.xz), vec2f(0.0001)) / unit;
    let a: f32 = max(floorLines(f.xz / unit, foot) * 0.25, floorLines(f.xz / unit * 0.2, foot * 0.2) * 0.5)
      * (1.0 - smoothstep(2.0, 6.0, length(f.xz) / U.grid.y));
    col = col + vec4f(vec3f(0.56, 0.6, 0.68) * a, a) * (1.0 - clamp(col.a, 0.0, 1.0));
  }
${three('e', ...CANVAS)}  if (min(e.w, min(ex.w, ey.w)) > 0.0) {
    let foot: vec2f = max(abs(ex.xy - e.xy) + abs(ey.xy - e.xy), vec2f(0.0001));
    let o: vec2f = (abs(e.xy + U.grid * 0.5 - size * 0.5) - size * 0.5) / foot;
    let d: f32 = length(max(o, vec2f(0.0))) + min(max(o.x, o.y), 0.0);
    col = mix(col, vec4f(0.72, 0.76, 0.84, 1.0), (1.0 - min(abs(d), 1.0)) * 0.6);
  }
  let arm: f32 = 0.1 * U.grid.y;
  let mid: vec3f = floorSeen(row0, row1, row2, lens, vec3f(0.0));
  col = mix(col, vec4f(0.35, 0.55, 1.0, 1.0), floorAxis(s, mid, floorSeen(row0, row1, row2, lens, vec3f(0.0, 0.0, arm)), wide));
  col = mix(col, vec4f(0.45, 0.85, 0.4, 1.0), floorAxis(s, mid, floorSeen(row0, row1, row2, lens, vec3f(0.0, -arm, 0.0)), wide));
  col = mix(col, vec4f(0.95, 0.35, 0.35, 1.0), floorAxis(s, mid, floorSeen(row0, row1, row2, lens, vec3f(arm, 0.0, 0.0)), wide));
  return col;`;
    } },
  },
  floorcard: {
    hidden: true, group: 'Utility', title: 'Card', help: 'A flat picture as a card in space, for the floor grid of the studio.',
    in: [{ name: 'source', help: 'the flat picture' }, ...PARTS_IN],
    types: { out: { from: 'source' } }, params: {},
    out: { out: (c) => {
      c.lib('floor');
      const picture = c.in('source', 'q'); // first, as above
      return `${HEAD(c)}${three('e', ...CANVAS)}  if (min(e.w, min(ex.w, ey.w)) < 0.0) { return vec4f(0.0); }
  let q: vec2f = e.xy + U.grid * 0.5;
  let foot: vec2f = max(abs(ex.xy - e.xy) + abs(ey.xy - e.xy), vec2f(0.0001));
  let o: vec2f = clamp((size * 0.5 - abs(q - size * 0.5)) / foot + 0.5, vec2f(0.0), vec2f(1.0));
  if (o.x * o.y <= 0.0) { return vec4f(0.0); }
  return ${picture} * (o.x * o.y);`;
    } },
  },
};

const isCam = (n) => (n?.type === 'cameraview' || n?.type === 'cameramix') && !n.bypass;

// Before the cameras are worked out: a floor that asks camerarig.js for the camera that is shown.
export const askFloor = (graph) => (isCam(graph?.nodes?.[graph.view]) ? { ...graph, nodes: { ...graph.nodes, [FLOOR]: { type: 'floorview', x: 0, y: 0 } } } : graph);

// After that: the floor between the picture and the Output, and the flat pictures as cards.
export function layFloor(graph, library, inferTypes) {
  if (!graph?.nodes?.[FLOOR]) return graph;
  const parts = graph.wires.filter((w) => w.to[0] === FLOOR), sink = sinkOf(graph, library), nodes = { ...graph.nodes };
  if (!parts.length || !sink) { delete nodes[FLOOR]; return { ...graph, nodes, wires: graph.wires.filter((w) => w.to[0] !== FLOOR) }; }
  const types = inferTypes(graph, library), wires = [...graph.wires];
  // Drawn through the camera already: these, and everything behind them.
  const seen = new Set(Object.keys(nodes).filter((id) => ['renderpoints', 'renderlines', 'rendersheet', 'shade'].includes(nodes[id].type)));
  for (const id of seen) for (const w of graph.wires) if (w.from[0] === id) seen.add(w.to[0]);
  const cards = new Map(), ours = new Set([sink]);
  const card = (from) => {
    const key = from.join('.');
    if (!cards.has(key)) {
      const id = CARD + cards.size;
      cards.set(key, id);
      nodes[id] = { type: 'floorcard', x: 0, y: 0 };
      wires.push({ from, to: [id, 'source'] }, ...parts.map((w) => ({ from: w.from, to: [id, w.to[1]] })));
    }
    return [cards.get(key), 'out'];
  };
  const joins = (id) => {
    const d = library[nodes[id].type];
    return ['Combine', 'Adjust'].includes(d.group) && !d.hold && !d.state && !d.event && graph.wires.every((w) => w.from[0] !== id || ours.has(w.to[0]));
  };
  (function walk(to) {
    graph.wires.forEach((w, i) => {
      if (w.to[0] !== to || w.to[1].startsWith(PORT)) return;
      const from = w.from[0], t = types.out(...w.from);
      if (!['mono', 'vector', 'color', 'value'].includes(t.type) || (to !== sink && (t.type === 'value' || ['distance', 'depth'].includes(t.label)))) return;
      if (!seen.has(from)) wires[i] = { ...w, from: card(w.from) };
      else if (joins(from)) { ours.add(from); walk(from); }
    });
  })(sink);
  for (const [i, w] of wires.entries()) if (w.to[0] === sink && w.to[1] === 'source') wires[i] = { ...w, to: [FLOOR, 'source'] };
  wires.push({ from: [FLOOR, 'out'], to: [sink, 'source'] });
  return { ...graph, nodes, wires };
}
