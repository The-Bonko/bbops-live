// bbops live — Curve Hit: curves that feel the pointer.
//
// It is tested on the lines themselves, in plain code, in the step the pointer moves: no picture is read back, so the edge
// is exact at every quality and there is no delay. What it finds is there as numbers for every other node (the runtime
// fills the hidden ones, run.js), and the shape under the pointer can change its look right here.

import { bounds, placing, transform } from './geometry.js';

const DT = 1 / 60, NEVER = 1000000;
let pen = null;
const penOf = () => (pen ||= document.createElement('canvas').getContext('2d'));
const trace = (ctx, s) => {
  ctx.beginPath();
  for (const { p, closed } of s.paths) { ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) ctx.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); if (closed) ctx.closePath(); }
};
// The number of the shape on top at a place, or -1. reach: how many pixels beside it still count.
export function under(shapes, x, y, reach) {
  const ctx = penOf();
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i], fill = s.fill && s.fill[3] > 0, line = s.line && s.line.width > 0 && s.line.colour[3] > 0 ? s.line : null;
    if (!s.paths.length || (!fill && !line)) continue;
    const far = reach + (line ? line.width / 2 : 0), b = bounds([s]);
    if (Math.abs(x - b.x) > b.w / 2 + far || Math.abs(y - b.y) > b.h / 2 + far) continue;
    trace(ctx, s);
    if (fill && ctx.isPointInPath(x, y, s.rule || 'nonzero')) return i;
    if (far > 0) { ctx.lineWidth = far * 2; ctx.lineCap = line?.cap || 'round'; ctx.lineJoin = line?.join || 'round'; if (ctx.isPointInStroke(x, y)) return i; }
  }
  return -1;
}

// Which part every shape belongs to: { of: [part per shape], names: [its number] }. A copy knows its number ("of", put there by
// Curve Duplicate and by the pieces of a Curve Trim), so all shapes of one icon are one part.
export function partsOf(shapes, how) {
  const at = new Map(), names = [];
  const of = shapes.map((s, i) => { const name = how === 'everything' ? 0 : how === 'each copy' && s.of !== undefined ? s.of : i, key = how === 'each copy' && s.of === undefined ? 's' + i : name; if (!at.has(key)) { at.set(key, names.length); names.push(name); } return at.get(key); });
  return { of, names };
}

export function stepHit(c, was) {
  const shapes = c.area('curves'), p = c.env.pointer, press = c.env.marks.press, { of, names } = partsOf(shapes, c.choice('part'));
  const i = p.on ? under(shapes, p.x, p.y, Math.max(0, c.num('reach'))) : -1, which = i < 0 ? -1 : names[of[i]], pressed = was && press !== was.press;
  let chosen = was ? was.chosen : Math.round(c.num('first'));
  if (pressed && which >= 0) chosen = c.choice('again') === 'lets go' && chosen === which ? -1 : which;
  else if (pressed && c.choice('beside') === 'lets go') chosen = -1;
  const f = 1 - Math.exp(-3 * DT / Math.max(c.num('time'), 0.001)), glide = (name, goal) => { const x = was?.look.get(name) ?? 0, y = x + (goal - x) * f; return Math.abs(goal - y) < 0.0005 ? goal : y; };
  const look = new Map(names.map((name) => [name, glide(name, name === which || (c.choice('stay') === 'on' && name === chosen) ? 1 : 0)]));
  const hover = (was?.hover ?? 0) + ((which >= 0 ? 1 : 0) - (was?.hover ?? 0)) * f;
  return { which, chosen, press, look, hover: Math.abs(hover - (which >= 0 ? 1 : 0)) < 0.0005 ? (which >= 0 ? 1 : 0) : hover, down: which >= 0 && p.down, at: pressed && which >= 0 ? c.env.time : was?.at ?? -1, now: c.env.time,
    v: [...look].filter(([, k]) => k > 0).map(([n, k]) => n + ':' + k.toFixed(4)).join() };
}

const gives = { hover: (s) => s.hover, down: (s) => (s.down ? 1 : 0), click: (s) => (s.at >= 0 ? s.now - s.at : NEVER), which: (s) => s.which, chosen: (s) => s.chosen };
export const hitNode = {
  gives, moves: true,
  group: 'Curves', title: 'Curve Hit', also: ['Hover', 'Click', 'Button', 'Hotspot', 'Interactive', 'Tooltip', 'Select', 'Hit test', 'Touch', 'Micro-interaction'],
  help: 'Curves that feel the pointer: the bars of a chart, the icons of a menu, a line on a map. The shape under the pointer grows or takes a colour here, and everything else gets it as a number: ' +
    '"hover" glides to 1 while the pointer is over any of them, "which" is the number of the one under it (the first is 0, -1 is none), "chosen" the one that was clicked last, and "click" the seconds since. ' +
    'It is tested on the lines themselves, so the edge is exact, and in the same moment. Wire "click" into a Toggle or a Director, "which" into a Scenes. In the studio, switch on Play (M) so that the canvas gets the mouse.',
  uses: ['the bar of a chart that lights up and tells more', 'an icon that opens a menu'],
  in: [{ name: 'curves', type: 'curves', help: 'the curves that feel the pointer' }], types: { out: 'curves', hover: 'value', which: 'value', chosen: 'value', click: 'value', down: 'value' },
  params: {
    part: { v: 'each copy', choice: ['each copy', 'each shape', 'everything'], fixed: true, help: 'what counts as one: a copy of a Curve Duplicate (or a piece of a Curve Trim) with all its shapes, every shape by itself, or all together as one button' },
    grow: { v: 1.08, min: 0, max: 5, soft: [0.8, 1.5], help: 'how large the one under the pointer gets: 1 stays as it is' },
    tint: { v: 0, min: 0, max: 1, help: 'how much it takes on "colour"' },
    colour: { v: [0.87, 1.0, 0.46], help: 'the colour it takes on' },
    time: { v: 0.25, min: 0, max: 5, soft: [0, 1], help: 'the seconds it takes to get there, and back' },
    stay: { tab: 'Chosen', v: 'off', choice: ['off', 'on'], fixed: true, help: '"on": the one that is chosen keeps this look' },
    again: { tab: 'Chosen', v: 'keeps', choice: ['keeps', 'lets go'], fixed: true, help: 'what a second click on the same one does' },
    beside: { tab: 'Chosen', v: 'keeps', choice: ['keeps', 'lets go'], fixed: true, help: 'what a click beside all of them does' },
    first: { tab: 'Chosen', v: -1, min: -1, max: 4096, soft: [-1, 20], step: 1, port: false, help: 'the one that is chosen at the start: the first is 0, -1 is none' },
    reach: { tab: 'Advanced', v: 0, min: 0, max: 200, soft: [0, 40], help: 'how many pixels beside a shape still count: larger is easier for a finger' },
    ...Object.fromEntries(Object.keys(gives).map((k) => ['is_' + k, { v: k === 'click' ? NEVER : k === 'which' || k === 'chosen' ? -1 : 0, hidden: true }])), // filled in by the runtime
  },
  curves: { out: (c) => {
    const s = c.in('curves'), m = c.memory;
    if (!m || !m.v) return s;
    const { of, names } = partsOf(s, c.choice('part')), grow = c.num('grow') - 1, tint = c.num('tint'), to = c.colour('colour'), mixed = (q, k) => q && [...[0, 1, 2].map((i) => q[i] + (to[i] - q[i]) * k), q[3]];
    const groups = names.map((_, i) => s.filter((_, j) => of[j] === i)), middle = groups.map((g, i) => (m.look.get(names[i]) > 0 && g.some((q) => q.paths.length) ? bounds(g) : null));
    return s.flatMap((q, j) => {
      const i = of[j], k = m.look.get(names[i]) || 0, b = middle[i];
      if (!b || !q.paths.length) return [q];
      const t = { ...q, fill: mixed(q.fill, k * tint), line: q.line && { ...q.line, colour: mixed(q.line.colour, k * tint) } };
      return grow ? transform([t], placing(b.x, b.y, 0, 1 + grow * k, 0, 0)) : [t];
    });
  } },
  out: { out: () => '  return vec4f(0.0);', ...Object.fromEntries(Object.keys(gives).map((k) => [k, (c) => `  return vec4f(${c.hit()}_is_${k});`])) },
};
