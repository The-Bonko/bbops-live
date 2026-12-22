// bbops live — a Pointer that belongs to one place of the canvas: a frame you drag, or a block of a Layout.
//
// Inside its area x, y and pos run from 0 to 1, so an area is a joystick and two Pointers with an area each are two of
// them. A press that began inside keeps hold of it, also when the finger slides out: it then stays at the edge. Outside
// it stays where it was last or goes back to the middle, so this Pointer has a memory (a whole-canvas one has none, and
// keeps its kernels to the letter).

import { inBlock } from './layout.js';

const FRAME = { when: { area: ['frame'] }, port: true, tab: 'Area' };
export const AREA_PARAMS = {
  area: { v: 'whole canvas', choice: ['whole canvas', 'frame', 'block'], fixed: true, tab: 'Area', help: 'where it feels the pointer. "frame" is a rectangle you drag on the canvas, "block" a mask of a Layout. Inside it "pos", "x" and "y" run from 0 to 1' },
  in: { ...inBlock().in, blocks: 'choose a mask', show: { area: ['block'] }, tab: 'Area', help: 'the mask of a Layout node that feels the pointer' },
  x: { ...FRAME, v: 50, min: 0, max: 100, help: 'the middle of the frame, in % of the canvas width' },
  y: { ...FRAME, v: 50, min: 0, max: 100, help: 'the middle of the frame, in % of the canvas height' },
  width: { ...FRAME, v: 40, min: 1, max: 100, help: 'in % of the canvas width' },
  height: { ...FRAME, v: 60, min: 1, max: 100, help: 'in % of the canvas height' },
  outside: { v: 'stays', choice: ['stays', 'to rest'], show: { area: ['frame', 'block'] }, tab: 'Area', help: 'what "pos" does when the pointer is outside: stay where it was, or go back to the middle (a Follow behind it makes that a glide)' },
};
const BLOCK_NUMBERS = Object.fromEntries(['ax', 'ay', 'aw', 'ah'].map((k) => [k, inBlock()[k]]));

const GONE = '1000000.0';
export const pointerArea = (types, radius, dot, pressed) => ({
  hidden: true, moves: true, group: 'Input', title: 'Pointer', help: 'A Pointer in an area of its own.', in: [], types,
  params: { radius, ...AREA_PARAMS, ...BLOCK_NUMBERS },
  state: {
    // cell 0: where it is in the area, 1 while it is held there, 1 once it has started
    // cell 1: the time of the last click and release that belong to the area, the last press it saw, is that press its own?
    // cell 2: where the last press that began inside was, in the area
    prec: 'f32', size: [3, 1],
    step: (c) => `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let b: vec4f = ${c.grid}Raw(vec2i(1, 0));
${c.choice('area') === 'block' ? `  let lo: vec2f = vec2f(${c.u('ax')}, ${c.u('ay')}) / U.view;
  let size: vec2f = max(vec2f(${c.u('aw')}, ${c.u('ah')}) / U.view, vec2f(0.0001));` : `  let size: vec2f = max(vec2f(${c.u('width')}, ${c.u('height')}) * 0.01, vec2f(0.0001));
  let lo: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 - size * 0.5;`}
  let q: vec2f = (U.pointer * U.cell / U.view - lo) / size;
  let at: vec2f = clamp((${pressed} - lo) / size, vec2f(0.0), vec2f(1.0));
  let over: bool = U.pointerOn > 0.5 && q.x >= 0.0 && q.y >= 0.0 && q.x <= 1.0 && q.y <= 1.0;
  let begun: bool = a.w > 0.5;
  let press: bool = begun && U.pressAt != b.z;
  let mine: bool = U.pointerDown > 0.5 && ((press && over) || (!press && b.w > 0.5));
  if (c.x == 1) {
    if (!begun) { return vec4f(-1.0, -1.0, U.pressAt, 0.0); }
    return vec4f(select(b.x, U.time, press && over), select(b.y, U.time, b.w > 0.5 && !mine), U.pressAt, select(0.0, 1.0, mine));
  }
  if (c.x == 2) { let was: vec4f = ${c.grid}Raw(vec2i(2, 0)); return vec4f(select(select(vec2f(0.5), was.xy, begun), at, press && over), 0.0, 0.0); }
  let rest: vec2f = ${c.choice('outside') === 'stays' ? 'select(vec2f(0.5), a.xy, begun)' : 'vec2f(0.5)'};
  return vec4f(select(rest, clamp(q, vec2f(0.0), vec2f(1.0)), over || mine), select(0.0, 1.0, over || mine), 1.0);`,
  },
  out: Object.fromEntries(Object.entries({
    pos: 'vec4f(a.xy, 0.0, 0.0)', x: 'vec4f(a.x)', y: 'vec4f(a.y)', inside: 'vec4f(a.z)', down: 'vec4f(b.w)', pressure: 'vec4f(U.penPressure)', tilt: 'vec4f(U.penTilt / 90.0, 0.0, 0.0)',
    click: `vec4f(select(${GONE}, U.time - b.x, b.x >= 0.0))`, release: `vec4f(select(${GONE}, U.time - b.y, b.y >= 0.0))`,
    speed: 'vec4f(length(U.pointerVel) * U.cell / U.view.y * a.z)',
    glow: (c) => `vec4f(exp(-length(p - U.pointer) / max(${dot(c)}, 0.01)) * a.z)`,
    motion: (c) => `vec4f(U.pointerVel * U.cell * exp(-length(p - U.pointer) / max(${dot(c)}, 0.01)) * a.z, 0.0, 0.0)`,
    pressed: (c) => `vec4f(${c.grid}Raw(vec2i(2, 0)).xy, 0.0, 0.0)`,
  }).map(([k, text]) => [k, (c) => `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  let b: vec4f = ${c.grid}Raw(vec2i(1, 0));\n  return ${typeof text === 'string' ? text : text(c)};`])),
});

// The same graph with every Pointer that has an area as the node above.
export function resolvePointers(graph) {
  const nodes = graph?.nodes || {}, ids = Object.keys(nodes).filter((id) => nodes[id].type === 'pointer' && ['frame', 'block'].includes(nodes[id].params?.area));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes } };
  for (const id of ids) { const { in: block, ...params } = nodes[id].params; out.nodes[id] = { ...nodes[id], type: 'pointerarea', params: params.area === 'block' && block ? { ...params, in: block } : params }; }
  return out;
}
