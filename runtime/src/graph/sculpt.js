// bbops live — Sculpt: clay that a hand or an agent pushes, pulls and smooths (plan/modelling-step-3-28-dec-2026.md).
//
// A volume goes in (a Model, a Shape 3D, anything with a distance) and comes out with the strokes on it. A stroke is
// data (sculptstrokes.js): a brush (add, carve, smooth, inflate, pinch, flatten, groove, drag), a radius and a strength, and the places it went over on the
// surface, each with a pressure and a time. They are kept in the slider "strokes", one stroke a line, so a graph file
// holds them, an agent writes one as a curve, and "played" turns them back: at 0.5 only the first half of the dabs count.
//
// The clay is kept in a box of cells, as a Volume Cache keeps a volume, and the strokes go on it in their order: a group
// of adds and carves in one pass, then the smooths after them in a second, which take the cells under them towards the
// mean of their neighbours as the strokes before left them, and so on for every group (up to GROUPS). The dabs come from a grid that the runtime fills (core/sculpts.js), so a new stroke needs no
// new kernels: the passes run again because their grid was written, and stand still (core/still.js) while nothing
// changes. This first version works the whole box out again on a change; bricks of 8 x 8 x 8 cells of which only those
// a stroke touches are worked out again come with the numbers of tools/phone/sculpt.html.
//
// The places of a stroke count as the places of a Shape 3D: x in % of the canvas width, y and z (and the radius) in % of
// the canvas height, so a sculpt keeps its strokes when the canvas changes size.

import { UNIT, boxOf } from './box.js';
import { atlasOf, cellPlace, inBox, BOX } from './volume.js';
import { DAB_ACROSS, GROUPS } from './sculptstrokes.js';
import { brickLayout, BRICK_CELLS, BRICK_SLOTS, BRICK, ROW, TILE, SPAN, REACH, FAR } from './sculptbricks.js';

const BRICKS = (get) => get('cook') === 'bricks'; // (a number there only with bricks: paramsOf)
const MOST = { '1024': 1024, '4096': 4096, '16384': 16384 };
const mostOf = (c) => MOST[c.choice('most')] || 4096;
// The place and radius of dab k, in cells, and its strength, brush and stroke.
const dabAt = (g) => `    let q: vec4f = ${g}Raw(vec2i((k % ${DAB_ACROSS}) * 2, k / ${DAB_ACROSS}));
    let w: vec4f = ${g}Raw(vec2i((k % ${DAB_ACROSS}) * 2 + 1, k / ${DAB_ACROSS}));
    let r: f32 = max(q.w, 0.0001) * ${UNIT};
    let to: f32 = distance(at, vec3f(U.grid * q.xy * 0.01, q.z * ${UNIT}));
`;

export const sculptNode = {
  topics: ['3D'], after: ['volumesurface', 'shade', 'volumetomesh'],
  added: '2026-12-28', rule: 'verb',
  icon: '<path d="M5 19c0-5 3-9 7-9s7 4 7 9z"/><path d="M14 4l4 4-5 5-4-4z"/><path d="M9 13l-2 2"/>',
  group: 'Volume', title: 'Sculpt',
  also: ['Clay', 'Sculpting', 'Brush on a surface', 'ZBrush', 'Nomad', 'Push and pull', 'Smooth', 'Carve', 'Strokes'],
  help: 'Clay that strokes push out, carve in, smooth, inflate, pinch, flatten, groove and drag: the volume that goes in, with every stroke on it, in order. ' +
    'Draw them in the workspace of a Model with the Klei mode (key 2): a ring on the surface shows the brush, a drag is a stroke; A add, X carve, S smooth, I inflate, P pinch, F flatten, G groove, D drag, Shift smooths for a moment, Ctrl turns the brush round, [ and ] size it. ' +
    'The strokes are kept as text in "strokes", one a line, so an agent writes one as a curve (node tools/agent.mjs sculpt), and "played" turns them back to watch the sculpt being made. ' +
    'Without a volume in it starts from a lump of clay. It is kept in a box of cells (tab Box): a smaller box is sharper for the same work.',
  in: [{ name: 'volume', type: 'volume', help: 'what to sculpt on: a Model, a Shape 3D or any volume. Without one it is a lump of clay as large as "lump"' }],
  types: { out: 'volume' },
  fresh: { cook: 'bricks' }, // (a Sculpt made now keeps bricks; an older graph works the whole box as it did)
  uses: ['a face or a creature pushed out of a ball of clay, by hand on a tablet', 'dents, scratches and soft wear that an agent writes on a model as curves'],
  params: {
    strokes: { v: '', text: true, lines: true, asset: true, tab: 'Strokes', help: 'the strokes, one a line as JSON: {"brush":"add","radius":3,"strength":0.5,"points":[[x,y,z,pressure,time], …]}, with "invert":true to turn the brush round and "mirror":"x" for both sides of the middle. The brushes: add, carve, smooth, inflate, pinch, flatten, groove, drag (from its first place to its last). x in % of the canvas width, y, z and the radius in % of the canvas height. The Klei mode and agents write it; a change needs no new build' },
    played: { v: 1, min: 0, max: 1, help: 'how much of the strokes count, in their order: 1 all of them, 0.5 the first half of their dabs, 0 none. Give it keys to watch the sculpt being made' },
    lump: { v: 40, min: 1, max: 200, soft: [5, 100], help: 'without a volume in: how large the ball of clay is, in % of the canvas height' },
    resolution: { v: '64', choice: ['32', '48', '64', '96', '128'], when: { cook: ['whole'] }, help: 'how many cells the box has each way: more is sharper, and eight times the work for twice the number. All of them are worked out again after a stroke' },
    most: { tab: 'Strokes', v: '4096', choice: ['1024', '4096', '16384'], help: 'how many dabs at most: a stroke is a dab every quarter of its radius. Later dabs are left out' },
    dabs: { v: 0, hidden: true }, // how many dabs there are (core/sculpts.js)
    cook: { tab: 'Box', v: 'whole', choice: ['whole', 'bricks'], late: true, help: 'how the clay is worked out: "bricks" keeps only the bricks of 8 x 8 x 8 cells that the strokes reach, works out only the stroke that changed, and replays the strokes in the background when what goes in changes, while the old clay stays in sight; "whole" works the whole box out again after every change (as before 28 Dec)' },
    cells: { tab: 'Box', v: '128', choice: BRICK_CELLS, when: { cook: ['bricks'] }, late: true, help: 'with bricks: how many cells the box has each way. More is sharper; it costs memory only where the strokes are' },
    bricks: { tab: 'Box', v: '4096', choice: BRICK_SLOTS, when: { cook: ['bricks'] }, late: true, help: 'with bricks: how many bricks at most are kept (each 8 x 8 x 8 cells; 4096 are 24 MB a copy, and there are three). Strokes after the last that fits are left out' },
    pace: { tab: 'Box', v: '16', choice: ['4', '16', '64'], when: { cook: ['bricks'] }, late: true, help: 'with bricks: how many strokes a picture a replay works out, while the old clay stays in sight (a render does them all at once)' },
    // (core/sculpts.js: which strokes the passes of this picture work out; only with bricks, so an older graph keeps the places of its numbers)
    cookFrom: { v: 0, hidden: true, late: true, only: BRICKS }, cookUpto: { v: 0, hidden: true, late: true, only: BRICKS }, cookTick: { v: 0, hidden: true, late: true, only: BRICKS },
    cookLast: { v: 0, hidden: true, late: true, only: BRICKS }, cookShow: { v: 0, hidden: true, late: true, only: BRICKS }, cookAny: { v: 0, hidden: true, late: true, only: BRICKS },
    ...BOX,
  },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: (c0) => {
      if (c0.choice('cook') === 'bricks') return brickSteps(c0);
      const a = atlasOf(+c0.choice('resolution')), atlas = (c) => ({ ...a, box: boxOf(c) });
      // The strokes in their order, a group at a time (sculptstrokes.js): the adds and carves of a group, then its smooths
      // on what they left. A cell keeps its distance in x and in y how many groups it has (or, in "a", the group it is in).
      // The volume that goes in with the adds and carves of group 0 makes "a"; a smooth makes "" from "a"; the adds of the
      // next group make "a" from "" again. The steps of the groups that are not there are left out (skip), so the clay
      // ends in "" after its last group.
      const table = (c) => { const g = c.dabbed(mostOf(c)); return { g, row: Math.max(1, Math.ceil(mostOf(c) / DAB_ACROSS)) }; };
      const range = (g, row, j) => `  let span: vec4f = ${g}Raw(vec2i(i32(${j}), ${row}));
  let many: i32 = min(i32(floor(max(${'${dabs}'}, 0.0) * clamp(${'${played}'}, 0.0, 1.0) + 0.5)), i32(span.y));
`;
      const spanOf = (c, g, row, j) => range(g, row, j).replace('${dabs}', c.u('dabs')).replace('${played}', c.u('played'));
      // The brushes at a place (sculptstrokes.js): add and carve as soft balls, inflate along the surface, groove thin.
      const adds = (g) => `  for (var k: i32 = i32(span.x); k < many; k++) {
${dabAt(g)}    let b: i32 = i32(w.y + 0.5);
    let inv: bool = w.w > 0.5;
    if (w.x <= 0.0 || b == 2 || b == 4 || b == 5 || b == 7) { continue; }
    if (b == 3) {
      let f: f32 = clamp(1.0 - to / r, 0.0, 1.0);
      d = d - select(1.0, -1.0, inv) * w.x * f * f * (3.0 - 2.0 * f) * r * 0.25;
      continue;
    }
    let thin: bool = b == 6;
    let ball: f32 = select(to - r * w.x, to - r * 0.3 * w.x, thin);
    let soft: f32 = select(r * 0.5, r * 0.12, thin);
    let cut: bool = (b == 1 || thin) != inv;
    let e: f32 = select(d, -d, cut);
    let h: f32 = clamp(0.5 + 0.5 * (ball - e) / soft, 0.0, 1.0);
    let m: f32 = mix(ball, e, h) - soft * h * (1.0 - h);
    d = select(m, -m, cut);
  }
`;
      const groupOf = (j) => (o, id) => (o?.[id + '_groups'] ?? 1) <= j;
      const steps = [
        // The volume that goes in, with the adds and carves of group 0 on it.
        { to: 'a', size: a.size, atlas, body: (c) => { const { g, row } = table(c);
          const base = c.wired('volume') ? `${c.vol('volume')}(at).x` : `length(at - vec3f(U.grid * 0.5, 0.0)) - max(${c.u('lump')}, 1.0) * 0.5 * ${UNIT}`;
          return `${cellPlace(c, a)}  var d: f32 = clamp(${base}, -60000.0, 60000.0);
${spanOf(c, g, row, '0')}${adds(g)}  return vec4f(d, 0.0, 0.0, 0.0);`; } },
        // The brushes that read around a place, of the group a cell of "a" is in: smooth takes it towards the mean of the six
        // beside it, flatten towards the plane the surface has at the dab, pinch and drag take the clay from elsewhere (the
        // place it is read from moves, dab by dab).
        { to: '', size: a.size, atlas, body: (c) => { const { g, row } = table(c), was = c.grid + '_a'; c.read(was);
          return `${cellPlace(c, a)}  let own: vec2i = c - tile * ${a.n};
  let here: vec4f = ${was}Cell(own, layer);
  var d: f32 = here.x;
  let near: f32 = (${was}Cell(own + vec2i(1, 0), layer).x + ${was}Cell(own - vec2i(1, 0), layer).x + ${was}Cell(own + vec2i(0, 1), layer).x + ${was}Cell(own - vec2i(0, 1), layer).x + ${was}Cell(own, layer + 1).x + ${was}Cell(own, layer - 1).x) / 6.0;
  let cellStep: f32 = size.x / ${a.n}.0;
  var src: vec3f = at;
${spanOf(c, g, row, 'here.y + 0.5')}  for (var k: i32 = i32(span.x); k < many; k++) {
${dabAt(g)}    let b: i32 = i32(w.y + 0.5);
    if (w.x <= 0.0 || (b != 2 && b != 4 && b != 5 && b != 7)) { continue; }
    let o: vec3f = vec3f(U.grid * q.xy * 0.01, q.z * ${UNIT});
    if (b == 2) {
      d = d + (near - d) * clamp(1.0 - to / r, 0.0, 1.0) * clamp(w.x, 0.0, 1.0);
    } else if (b == 5) {
      var f: f32 = clamp(1.0 - to / r, 0.0, 1.0);
      f = f * f * (3.0 - 2.0 * f);
      if (f > 0.0) {
        let n: vec3f = normalize(vec3f(${was}Vol(o + vec3f(cellStep, 0.0, 0.0)).x - ${was}Vol(o - vec3f(cellStep, 0.0, 0.0)).x, ${was}Vol(o + vec3f(0.0, cellStep, 0.0)).x - ${was}Vol(o - vec3f(0.0, cellStep, 0.0)).x, ${was}Vol(o + vec3f(0.0, 0.0, cellStep)).x - ${was}Vol(o - vec3f(0.0, 0.0, cellStep)).x) + vec3f(0.0, 0.0, 0.000001));
        d = mix(d, dot(at - o, n), f * clamp(w.x, 0.0, 1.0));
      }
    } else {
      // (drag: this dab took hold, the next let go)
      var to2: vec3f = o;
      if (b == 7) { let q2: vec4f = ${g}Raw(vec2i(((k + 1) % ${DAB_ACROSS}) * 2, (k + 1) / ${DAB_ACROSS})); to2 = vec3f(U.grid * q2.xy * 0.01, q2.z * ${UNIT}); k = k + 1; }
      var f: f32 = clamp(1.0 - distance(src, o) / r, 0.0, 1.0);
      f = f * f * (3.0 - 2.0 * f) * clamp(w.x, 0.0, 1.0);
      if (f > 0.0) {
        if (b == 4) { src = o + (src - o) * (1.0 + select(0.5, -0.5, w.w > 0.5) * f); }
        else { src = src - (to2 - o) * f; }
        d = ${was}Vol(src).x + length(src - clamp(src, lo, lo + size));
      }
    }
  }
  return vec4f(d, here.y + 1.0, 0.0, 0.0);`; } },
        // The adds and carves of the next group, on what "" holds.
        { to: 'a', size: a.size, atlas, skip: groupOf(1), body: (c) => { const { g, row } = table(c), was = c.grid; c.read(was);
          return `${cellPlace(c, a)}  let own: vec2i = c - tile * ${a.n};
  let here: vec4f = ${was}Cell(own, layer);
  var d: f32 = here.x;
${spanOf(c, g, row, 'here.y + 0.5')}${adds(g)}  return vec4f(d, here.y, 0.0, 0.0);`; } },
        { again: 1, skip: groupOf(1) },
      ];
      for (let j = 2; j < GROUPS; j++) steps.push({ again: 2, skip: groupOf(j) }, { again: 1, skip: groupOf(j) });
      return steps;
    },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => (c.choice('cook') === 'bricks' ? brickRead(c) : `${inBox(c)}  return vec4f(${c.grid}Vol(b).x + length(p - b));`),
  },
};

// ------------------------------------------------------------------ cook: bricks (sculptbricks.js, core/sculpts.js)
// Three grids: "w" the clay after the strokes before the last one, "" (what the volume shows) that with the last stroke
// on it, "p" a step that never runs, whose kernel reads what the volume that goes in reads (core/sculpts.js starts a
// replay when that changes). A stroke is one pass over the atlas of slots; which stroke a pass of "w" does comes from a
// counter in texel 0 of the atlas, so the same kernel runs again for the next one. See the plan, part 3.
export const COOK_PASSES = 256; // at most this many strokes in one picture (a render, or the first after the grids are new)
const layoutOf = (c) => brickLayout(mostOf(c), +c.choice('bricks') || 4096, +c.choice('cells') || 128);
const gridsOf = (c) => c.dabbed(mostOf(c), { ...layoutOf(c), pace: +c.choice('pace') || 16 });
const lowest = (v) => `min(${v}.x, min(${v}.y, ${v}.z))`;
const highest = (v) => `max(${v}.x, max(${v}.y, ${v}.z))`;

// The helpers the brick kernels share (named after the node, so each is there once).
function kit(c) {
  const L = layoutOf(c), g = gridsOf(c), w = c.grid + '_w', n = L.n, B = L.B, id = c.id;
  const inp = c.helper('inp', 'q: vec3f', 'f32', () => (c.wired('volume') ? `  return clamp(${c.vol('volume')}(q).x, -60000.0, 60000.0);`
    : `  return length(q - vec3f(U.grid * 0.5, 0.0)) - max(${c.u('lump')}, 1.0) * 0.5 * ${UNIT};`));
  const tab = c.helper('tab', 'i: i32, base: i32', 'vec4f', () => { c.read(g); return `  return ${g}Raw(vec2i(i % ${ROW}, base + i / ${ROW}));`; });
  const ix = c.helper('ix', 'b: vec3i, base: i32', 'vec4f', `  return n_${id}_tab((b.z * ${B} + b.y) * ${B} + b.x, base);`, ['tab']);
  const tx = c.helper('tx', 's: i32, l: vec3i', 'vec2i', `  return vec2i(s % ${L.cols}, s / ${L.cols}) * ${TILE} + vec2i((l.z % 3) * ${SPAN} + l.x, (l.z / 3) * ${SPAN} + l.y);`);
  const place = c.helper('place', 'ip: vec3i', 'vec3f', `${boxOf(c)}  return lo + vec3f(ip) / ${n}.0 * size;`);
  // The clay before stroke sk at point ip of the box: from "w" where its brick is stored and was born before sk, else
  // the volume that goes in.
  const pt = c.helper('pt', 'ip: vec3i, sk: i32', 'f32', () => { c.read(w); return `  if (${lowest('ip')} < 0 || ${highest('ip')} > ${n}) { return ${inp}(${place}(ip)); }
  let b: vec3i = clamp(ip / ${BRICK}, vec3i(0), vec3i(${B - 1}));
  let e: vec4f = ${ix}(b, ${L.work});
  if (e.x < 0.5 || e.z > f32(sk) - 0.5) { return ${inp}(${place}(ip)); }
  return ${w}Raw(${tx}(i32(e.x + 0.5), ip - b * ${BRICK})).x;`; }, ['inp', 'ix', 'place', 'tx']);
  const wl = lerpOf(c, w, 'wl', tx);
  // The same at any place q, between the points around it.
  const at = c.helper('at', 'q: vec3f, sk: i32', 'f32', () => `${boxOf(c)}  let gq: vec3f = (q - lo) / size * ${n}.0;
  if (${lowest('gq')} < 0.0 || ${highest('gq')} > ${n}.0) { return ${inp}(q); }
  let b: vec3i = clamp(vec3i(floor(gq / ${BRICK}.0)), vec3i(0), vec3i(${B - 1}));
  let e: vec4f = ${ix}(b, ${L.work});
  if (e.x < 0.5 || e.z > f32(sk) - 0.5) { return ${inp}(q); }
  return ${wl}(i32(e.x + 0.5), gq - vec3f(b * ${BRICK}));`, ['inp', 'ix', 'wl']);
  return { L, g, w, n, B, inp, tab, ix, tx, place, pt, at };
}
// The value at f (0 to 8 each way) inside slot s of grid gr, between its eight points.
const lerpOf = (c, gr, name, tx) => c.helper(name, 's: i32, f: vec3f', 'f32', () => { c.read(gr); return `  let i: vec3i = vec3i(floor(min(f, vec3f(7.999))));
  let t: vec3f = f - vec3f(i);
  let a: f32 = mix(mix(${gr}Raw(${tx}(s, i)).x, ${gr}Raw(${tx}(s, i + vec3i(1, 0, 0))).x, t.x), mix(${gr}Raw(${tx}(s, i + vec3i(0, 1, 0))).x, ${gr}Raw(${tx}(s, i + vec3i(1, 1, 0))).x, t.x), t.y);
  let b: f32 = mix(mix(${gr}Raw(${tx}(s, i + vec3i(0, 0, 1))).x, ${gr}Raw(${tx}(s, i + vec3i(1, 0, 1))).x, t.x), mix(${gr}Raw(${tx}(s, i + vec3i(0, 1, 1))).x, ${gr}Raw(${tx}(s, i + vec3i(1, 1, 1))).x, t.x), t.y);
  return mix(a, b, t.z);`; }, ['tx']);

// What stroke sk does at the place "at" (point ip of the box), from d, the clay there before it: a loop over its pieces
// whose box (with the reach of their dabs) holds the place, and over their dabs. The brushes are those of the whole box
// (above), with the clay around read through the bricks (pt, at): smooth from the six points beside, flatten from the
// slope at the dab, pinch and drag from the place they move the reading to.
const strokeText = (c, K) => `  let st: vec4f = ${K.tab}(sk, ${K.L.strokes});
  let cellStep: f32 = size.x / ${K.n}.0;
  var near: f32 = 0.0;
  var nearDone: bool = false;
  var src: vec3f = at;
  for (var pc: i32 = i32(st.z + 0.5); pc < i32(st.w + 0.5); pc++) {
    let p0: vec4f = ${K.tab}(pc * 4, ${K.L.pieces});
    let pa: vec4f = ${K.tab}(pc * 4 + 1, ${K.L.pieces});
    let pb: vec4f = ${K.tab}(pc * 4 + 2, ${K.L.pieces});
    let reach: f32 = p0.z * ${UNIT} * ${REACH} + 2.0 * ${highest('size')} / ${K.n}.0;
    let a0: vec3f = vec3f(U.grid * pa.xy * 0.01, pa.z * ${UNIT}) - vec3f(reach);
    let a1: vec3f = vec3f(U.grid * pb.xy * 0.01, pb.z * ${UNIT}) + vec3f(reach);
    if (at.x < a0.x || at.y < a0.y || at.z < a0.z || at.x > a1.x || at.y > a1.y || at.z > a1.z) { continue; }
    for (var k: i32 = i32(p0.x + 0.5); k < i32(p0.y + 0.5); k++) {
${dabAt(K.g)}    let b: i32 = i32(w.y + 0.5);
    let inv: bool = w.w > 0.5;
    if (w.x <= 0.0) { continue; }
    let o: vec3f = vec3f(U.grid * q.xy * 0.01, q.z * ${UNIT});
    if (b == 3) {
      let f: f32 = clamp(1.0 - to / r, 0.0, 1.0);
      d = d - select(1.0, -1.0, inv) * w.x * f * f * (3.0 - 2.0 * f) * r * 0.25;
    } else if (b == 0 || b == 1 || b == 6) {
      let thin: bool = b == 6;
      let ball: f32 = select(to - r * w.x, to - r * 0.3 * w.x, thin);
      let soft: f32 = select(r * 0.5, r * 0.12, thin);
      let cut: bool = (b == 1 || thin) != inv;
      let e: f32 = select(d, -d, cut);
      let h: f32 = clamp(0.5 + 0.5 * (ball - e) / soft, 0.0, 1.0);
      let m: f32 = mix(ball, e, h) - soft * h * (1.0 - h);
      d = select(m, -m, cut);
    } else if (b == 2) {
      if (!nearDone) {
        nearDone = true;
        near = (${K.pt}(ip + vec3i(1, 0, 0), sk) + ${K.pt}(ip - vec3i(1, 0, 0), sk) + ${K.pt}(ip + vec3i(0, 1, 0), sk) + ${K.pt}(ip - vec3i(0, 1, 0), sk) + ${K.pt}(ip + vec3i(0, 0, 1), sk) + ${K.pt}(ip - vec3i(0, 0, 1), sk)) / 6.0;
      }
      d = d + (near - d) * clamp(1.0 - to / r, 0.0, 1.0) * clamp(w.x, 0.0, 1.0);
    } else if (b == 5) {
      var f: f32 = clamp(1.0 - to / r, 0.0, 1.0);
      f = f * f * (3.0 - 2.0 * f);
      if (f > 0.0) {
        let n: vec3f = normalize(vec3f(${K.at}(o + vec3f(cellStep, 0.0, 0.0), sk) - ${K.at}(o - vec3f(cellStep, 0.0, 0.0), sk), ${K.at}(o + vec3f(0.0, cellStep, 0.0), sk) - ${K.at}(o - vec3f(0.0, cellStep, 0.0), sk), ${K.at}(o + vec3f(0.0, 0.0, cellStep), sk) - ${K.at}(o - vec3f(0.0, 0.0, cellStep), sk)) + vec3f(0.0, 0.0, 0.000001));
        d = mix(d, dot(at - o, n), f * clamp(w.x, 0.0, 1.0));
      }
    } else {
      // (pinch and drag: drag's first dab took hold, its next let go)
      var to2: vec3f = o;
      if (b == 7) { let q2: vec4f = ${K.g}Raw(vec2i(((k + 1) % ${DAB_ACROSS}) * 2, (k + 1) / ${DAB_ACROSS})); to2 = vec3f(U.grid * q2.xy * 0.01, q2.z * ${UNIT}); k = k + 1; }
      var f: f32 = clamp(1.0 - distance(src, o) / r, 0.0, 1.0);
      f = f * f * (3.0 - 2.0 * f) * clamp(w.x, 0.0, 1.0);
      if (f > 0.0) {
        if (b == 4) { src = o + (src - o) * (1.0 + select(0.5, -0.5, inv) * f); }
        else { src = src - (to2 - o) * f; }
        d = ${K.at}(src, sk);
      }
    }
    }
  }
`;

// A pass over the atlas: a stroke on "w" (the next one the counter says, up to cookUpto), or, last, the last stroke from
// "w" into what is shown.
function cookText(c, last) {
  const K = kit(c), L = K.L, w = K.w;
  return `  let tile: vec2i = c / ${TILE};
  let s: i32 = tile.y * ${L.cols} + tile.x;
  let inner: vec2i = c - tile * ${TILE};
  let l: vec3i = vec3i(inner.x % ${SPAN}, inner.y % ${SPAN}, (inner.y / ${SPAN}) * 3 + inner.x / ${SPAN});
${last ? `  let sk: i32 = i32(${c.u('cookLast')} + 0.5);
  if (s == 0) { return vec4f(0.0); }
  let own: vec4f = ${w}Raw(c);
  if (s > ${L.slots}) { return own; }
` : `  let cnt: vec4f = ${w}Raw(vec2i(0, 0));
  let tick: f32 = ${c.u('cookTick')};
  var sk: i32 = i32(${c.u('cookFrom')} + 0.5);
  if (abs(cnt.y - tick) < 0.5) { sk = i32(cnt.x + 0.5); }
  let upto: i32 = i32(${c.u('cookUpto')} + 0.5);
  if (s == 0) {
    if (c.x != 0 || c.y != 0) { return vec4f(0.0); }
    return vec4f(f32(select(f32(sk), f32(sk + 1), sk < upto)), tick, 0.0, 0.0);
  }
  let own: vec4f = ${w}Raw(c);
  if (sk >= upto || s > ${L.slots}) { return own; }
`}  let sl: vec4f = ${K.tab}(s, ${L.slot});
  let born: i32 = i32(sl.w + 0.5);
  if (born > sk) { return own; }
  let ip: vec3i = vec3i(sl.xyz + 0.5) * ${BRICK} + l;
${boxOf(c)}  let at: vec3f = lo + vec3f(ip) / ${K.n}.0 * size;
  var d: f32 = select(own.x, ${K.inp}(at), born == sk);
${strokeText(c, K)}  return vec4f(d, 0.0, 0.0, 0.0);`;
}

function brickSteps(c0) {
  const size = layoutOf(c0).atlas;
  const fewer = (j) => (o, id) => (o?.[id + '_cookUpto'] ?? 0) - (o?.[id + '_cookFrom'] ?? 0) <= j; // (fewer than j + 1 strokes to do in this picture)
  const steps = [{ to: 'w', size, skip: fewer(0), body: (c) => cookText(c, false) }];
  for (let j = 1; j < COOK_PASSES; j++) steps.push({ again: 0, skip: fewer(j) });
  steps.push({ to: '', size, skip: (o, id) => !(o?.[id + '_cookShow'] > 0), body: (c) => cookText(c, true) });
  return steps;
}

// The distance at p: in a stored brick, between its points in what is shown; elsewhere the volume that goes in, held to
// how far the nearest stored brick is (plus half a cell), so a ray never jumps into clay that was added there.
function brickRead(c) {
  const L = layoutOf(c), g = gridsOf(c), n = L.n, B = L.B, id = c.id;
  c.read(c.grid); c.read(g);
  const inp = c.helper('inp', 'q: vec3f', 'f32', () => (c.wired('volume') ? `  return clamp(${c.vol('volume')}(q).x, -60000.0, 60000.0);`
    : `  return length(q - vec3f(U.grid * 0.5, 0.0)) - max(${c.u('lump')}, 1.0) * 0.5 * ${UNIT};`));
  const tab = c.helper('tab', 'i: i32, base: i32', 'vec4f', () => { c.read(g); return `  return ${g}Raw(vec2i(i % ${ROW}, base + i / ${ROW}));`; });
  const ix = c.helper('ix', 'b: vec3i, base: i32', 'vec4f', `  return n_${id}_tab((b.z * ${B} + b.y) * ${B} + b.x, base);`, ['tab']);
  const tx = c.helper('tx', 's: i32, l: vec3i', 'vec2i', `  return vec2i(s % ${L.cols}, s / ${L.cols}) * ${TILE} + vec2i((l.z % 3) * ${SPAN} + l.x, (l.z / 3) * ${SPAN} + l.y);`);
  const sl = lerpOf(c, c.grid, 'sl', tx);
  const sn = c.helper('sn', 's: i32, l: vec3i', 'f32', () => { c.read(c.grid); return `  return ${c.grid}Raw(${tx}(s, l)).x;`; }, ['tx']);
  return `${boxOf(c)}  let gq: vec3f = (p - lo) / size * ${n}.0;
  let halfCell: f32 = 0.5 * ${highest('size')} / ${n}.0;
  let din: f32 = ${inp}(p);
  if (${lowest('gq')} < 0.0 || ${highest('gq')} > ${n}.0) {
    if (${c.u('cookAny')} < 0.5) { return vec4f(din); }
    // (outside the box: as far as the box, and as far again as the brick at its edge is from the stored bricks)
    let bo: vec3i = clamp(vec3i(floor(clamp(gq, vec3f(0.0), vec3f(${n}.0)) / ${BRICK}.0)), vec3i(0), vec3i(${B - 1}));
    let eo: vec4f = ${ix}(bo, ${L.shown});
    // (where the brick at the edge is stored: the clay there at the edge, and the way to it, as a box worked out whole
    // does; the way alone was a hair above 0 just outside the box, and a Pose after it, which takes the distance down
    // where it bends, showed those places as chains of dark dots around the figure: B on bbops.live, 29 Dec)
    if (eo.x > 0.5) {
      let gc: vec3f = clamp(gq, vec3f(0.0), vec3f(${n}.0));
      return vec4f(min(din, ${sl}(i32(eo.x + 0.5), gc - vec3f(bo * ${BRICK})) + length(p - clamp(p, lo, lo + size))));
    }
    return vec4f(min(din, length(p - clamp(p, lo, lo + size)) + eo.w * ${lowest('(size / ' + B + '.0)')} + halfCell));
  }
  let b: vec3i = clamp(vec3i(floor(gq / ${BRICK}.0)), vec3i(0), vec3i(${B - 1}));
  let e: vec4f = ${ix}(b, ${L.shown});
  if (e.x > 0.5) { return vec4f(${sl}(i32(e.x + 0.5), gq - vec3f(b * ${BRICK}))); }
  if (e.y > ${FAR - 0.5}) { return vec4f(din); }
  let bs: vec3f = size / ${B}.0;
  let k: f32 = max(e.y - 1.0, 0.0);
  let e0: vec3f = lo + (vec3f(b) - vec3f(k)) * bs;
  let e1: vec3f = lo + (vec3f(b) + vec3f(k + 1.0)) * bs;
  let gap: f32 = min(${lowest('(p - e0)')}, ${lowest('(e1 - p)')});
  var bound: f32 = max(gap, 0.0) + halfCell;
  // (and as far as the stored bricks are as the crow flies, worked out for each brick with the bricks: sculptbricks.js)
  bound = max(bound, e.w * ${lowest('bs')} + halfCell);
  // Beside a stored brick: what a stroke made lies in the stored bricks, so it is no nearer than the nearest of those
  // around, and no nearer than the distance such a brick holds at its point nearest to here less the way there. (Held to
  // the faces of its own brick only, the distance was a hair above 0 on every face of every brick beside the clay: Volume
  // to Splats laid splats on all of them, B on bbops.live 29 Dec, dark slabs behind a figure at 2 pictures a second.)
  // The 26 around, one texel each, in a count the compiler cannot see through, so the D3D compiler under WebGL2 does not
  // write the loop out.
  if (e.y < 1.5) {
    var near: f32 = 1000000.0;
    for (var j: i32 = 0; j < min(27, i32(U.view.x) + 27); j++) {
      let nb: vec3i = b + vec3i(j % 3 - 1, (j / 3) % 3 - 1, j / 9 - 1);
      if (j == 13 || min(nb.x, min(nb.y, nb.z)) < 0 || max(nb.x, max(nb.y, nb.z)) > ${B - 1}) { continue; }
      let o: vec4f = ${ix}(nb, ${L.shown});
      if (o.x < 0.5) { continue; }
      let n0: vec3f = lo + vec3f(nb) * bs;
      let away: f32 = length(p - clamp(p, n0, n0 + bs));
      let l: vec3i = clamp(vec3i(round((p - n0) / bs * ${BRICK}.0)), vec3i(0), vec3i(${BRICK}));
      near = min(near, max(away, abs(${sn}(i32(o.x + 0.5), l)) - length(p - (n0 + vec3f(l) * bs / ${BRICK}.0))));
    }
    // (held by the clay around, not by the faces of its own brick: those gave a dip a hair above 0 at every face of a brick
    // beside the clay, and a Pose after it, which takes the distance down where it bends, showed them as chains of dark dots
    // around the figure, B on bbops.live 29 Dec. Clay further out is at least as far as the outside of the 27 bricks.)
    let f0: vec3f = lo + (vec3f(b) - vec3f(1.0)) * bs;
    let f1: vec3f = lo + (vec3f(b) + vec3f(2.0)) * bs;
    let beyond: f32 = max(min(${lowest('(p - f0)')}, ${lowest('(f1 - p)')}), 0.0);
    if (near < 100000.0) { bound = max(min(near, beyond), e.w * ${lowest('bs')}) + halfCell; }
  }
  return vec4f(min(din, bound));`;
}
