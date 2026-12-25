// bbops live — cells on a wire of their own, and the nodes that work on every cell of a pattern.
//
// A wire of the type "cells" carries what a pattern knows of its cells: the number, the middle and the size of the cell
// a place lies in, and how far the edge is. Like a surface it holds nothing while the graph runs: before compiling,
// resolveCells() follows every such wire back to the pattern and wires its outputs into hidden inputs of the reader,
// cell_id, cell_distance, cell_centre and cell_size. So a pattern of any kind goes into any of these nodes with one wire.
//
//   Cell Stagger     when: one number from 0 to 1 per cell, each at its own moment
//   Cell Transform   what: a picture on the cells, that moves, turns, shrinks and tips over with every cell
//
//   Cells to Points, Render Cells   a point per cell for the nodes of the shelf Points, and the pieces drawn on those points
//
// Neither of the first two has memory. A cell stays within its own place: what goes past the edge of its cell is cut off there, because a
// place only knows the cell it lies in.
//
// A card (Cell Transform). A cell that tips over is a slab with a thickness, seen by an eye in front of it. Where the
// line of sight meets the near face is worked out exactly. Only where it misses that face it may hit the side: then it
// goes on through the slab to the far face, in steps as long as the distance to the edge, so a few are enough.

import { EASES } from './stagger.js';
import { NEVER } from './tracks.js';

const PARTS = ['id', 'distance', 'centre', 'size'];

// library: describe()
export function resolveCells(graph, library) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const readers = Object.keys(nodes).flatMap((id) => (library[nodes[id].type]?.in || []).filter((i) => i.type === 'cells').map((i) => [id, i.name]));
  if (!readers.length) return graph;
  const into = (id, input) => wires.find((w) => w.to[0] === id && w.to[1] === input)?.from, more = [];
  for (const [id, name] of readers) {
    let from = into(id, name); // (the ports of a subnet are Nulls by now)
    for (let many = 0; from && nodes[from[0]]?.type === 'null' && many < 100; many++) from = into(from[0], 'source');
    const d = from && library[nodes[from[0]]?.type];
    if (!d || nodes[from[0]].bypass || d.outs?.[from[1]]?.type !== 'cells') continue;
    for (const part of PARTS) if (d.out.includes(part)) more.push({ from: [from[0], part], to: [id, 'cell_' + part] });
  }
  return more.length ? { ...graph, wires: [...wires, ...more] } : graph;
}

const LOOPS = ['back', 'again', 'back and again'];
export const CELLS = { name: 'cells', type: 'cells', help: 'the "cells" of a Tile Pattern, a Cellular Noise, a Cracks or a Line Pattern. Nothing wired: the whole canvas is one cell' };
export const part = (c, name, none, at = 'p') => (c.wired('cell_' + name) ? c.in('cell_' + name, at) : none);
export const middle = (c, at = 'p') => `${part(c, 'centre', 'vec4f(0.5)', at)}.xy * U.grid`; // in grid cells
export const edge = (c, at = 'p') => (c.wired('cell_distance') ? `${c.in('cell_distance', at)}.x / U.cell`
  : `max(abs(${at}.x - U.grid.x * 0.5) - U.grid.x * 0.5, abs(${at}.y - U.grid.y * 0.5) - U.grid.y * 0.5)`);

// Since 25 December it is in the library as a Stagger with cells in it (fronts.js): this is its engine, hidden.
export const cellStagger = {
  hidden: true,
  moves: true,
  group: 'Generate', title: 'Cell Stagger', also: ['Time per tile', 'Delay per cell', 'Offset per cell', 'Cascade', 'Mosaic', 'Value per cell', 'Flood Fill'],
  help: 'Gives every cell of a pattern its own moment: one after another they go from 0 to 1. Wire it into the "amount" of a Cell Transform, and every tile moves in its turn; or use it as any mask. ' +
    'It is what a Stagger is for points, with the same words. "length" is how long all of them take together and "overlap" how much they run at the same time. ' +
    'It runs on the clock. Wire the "click" of a Pointer into "time" and its "pos" into "place", and the tiles go from where you click. ' +
    'With "gives: the picture" there is no time in it: every cell takes the brightness the picture has in its middle.',
  uses: ['tiles that turn over one after another from where you click', 'a mosaic, where every tile takes one grey of a film'],
  in: [CELLS,
    { name: 'time', type: 'value', help: 'the seconds it counts on: the clock when nothing is wired in, or the seconds since a click' },
    { name: 'place', type: 'vector', help: 'for "order: from a place": that place, 0 to 1 over the canvas, as the "pos" of a Pointer gives it. It takes the place of px and py' },
    { name: 'picture', type: 'mono', help: 'for "order: from a picture" and "gives: the picture": it is read in the middle of a cell. Where it is dark a cell goes first' }],
  types: { out: 'mono' },
  tabs: { Order: true, Time: true },
  params: {
    order: { show: { gives: ['0 to 1', 'seconds'] }, v: 'from a place', choice: ['random', 'from a place', 'in a direction', 'from a picture'], help: 'who goes first: by chance, the cells near a place, the cells on one side, or the cells where a picture is dark' },
    px: { tab: 'Order', show: { order: ['from a place'] }, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas width' },
    py: { tab: 'Order', show: { order: ['from a place'] }, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas height' },
    reach: { tab: 'Order', show: { order: ['from a place'] }, v: 100, min: 1, max: 400, soft: [10, 200], help: 'for "from a place": how far away the last ones are, in % of the canvas height' },
    direction: { tab: 'Order', show: { order: ['in a direction'] }, v: 0, min: -180, max: 180, help: 'for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom' },
    mixed: { show: { order: ['from a place', 'in a direction', 'from a picture'] }, v: 0.1, min: 0, max: 1, help: 'how much chance there is in the order: 0 goes exactly in turn, 1 is all by chance' },
    length: { v: 2, min: 0.01, max: 600, soft: [0.1, 10], help: 'how many seconds it takes until the last cell is done' },
    overlap: { v: 0.4, min: 0, max: 1, help: '0: a cell is done almost at once, so they go one after another. 1: all at the same time' },
    start: { tab: 'Time', v: 0, min: -600, max: 600, soft: [0, 10], help: 'how many seconds it waits before the first one starts' },
    then: { tab: 'Time', v: 'stay', choice: ['stay', ...LOOPS], help: 'what happens at the end: they stay, go back the way they came, start again, or go back and start again' },
    rest: { tab: 'Time', show: { then: LOOPS }, v: 1, min: 0, max: 600, soft: [0, 10], help: 'how many seconds it rests before it goes back or starts again' },
    ease: { tab: 'Time', show: { gives: ['0 to 1'] }, v: 'smooth', choice: Object.keys(EASES), help: 'how a cell goes from 0 to 1: at one speed, softly, fast at first, past 1 and back, or with a few bounces' },
    gives: { v: '0 to 1', choice: ['0 to 1', 'seconds', 'the picture'], help: 'what comes out: how far the cell is, the seconds since its turn (0 until then) for the "time" of another node, or the brightness of the picture in the middle of the cell' },
  },
  out: { out: (c) => {
    const order = c.choice('order'), gives = c.choice('gives'), then = c.choice('then'), ease = c.choice('ease'), seconds = gives === 'seconds';
    if (gives === 'the picture') return `  return vec4f(${c.in('picture', middle(c))}.x);`;
    if (!seconds && ease === 'bounce') c.lib('bounceout');
    const turn = {
      random: () => '  let o: f32 = id;\n',
      'from a place': () => `  let spot: vec2f = ${c.wired('place') ? `${c.in('place', 'U.grid * 0.5')}.xy` : `vec2f(${c.u('px')}, ${c.u('py')}) * 0.01`} * U.grid;
  let o: f32 = mix(length(m - spot) / max(${c.u('reach')} * 0.01 * U.grid.y, 0.0001), id, ${c.u('mixed')});\n`,
      // (the canvas as seen along that direction, from one corner to the other)
      'in a direction': () => `  let ang: f32 = ${c.u('direction')} * 0.01745329;
  let way: vec2f = vec2f(cos(ang), sin(ang));
  let o: f32 = mix(dot(m - U.grid * 0.5, way) / max(dot(abs(way), U.grid), 0.0001) + 0.5, id, ${c.u('mixed')});\n`,
      'from a picture': () => `  let o: f32 = mix(${c.in('picture', 'm')}.x, id, ${c.u('mixed')});\n`,
    }[order]();
    const there = 'clamp(x / span, 0.0, 1.0)', back = 'clamp((x - span - rest) / span, 0.0, 1.0)';
    return `  let id: f32 = ${part(c, 'id', 'vec4f(0.0)')}.x;
  let m: vec2f = ${middle(c)};
${turn}  let clock: f32 = ${c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time'};
  let span: f32 = max(${c.u('length')}, 0.0001);
  var x: f32 = max(clock - ${c.u('start')}, 0.0);
  if (clock >= ${NEVER}.0) { x = 0.0; } // a click that has not been there yet
${then === 'stay' ? '' : `  let rest: f32 = max(${c.u('rest')}, 0.0);\n`}${then.endsWith('again') ? `  let whole: f32 = ${then === 'again' ? '' : '2.0 * '}(span + rest);\n  x = x - floor(x / whole) * whole;\n` : ''}  let w: f32 = mix(0.02, 1.0, clamp(${c.u('overlap')}, 0.0, 1.0));
  let wait: f32 = clamp(o, 0.0, 1.0) * (1.0 - w);
${seconds
    ? `  return vec4f(max(${then.startsWith('back') ? 'x - 2.0 * max(x - span - rest, 0.0) - min(max(x - span, 0.0), rest)' : 'x'} - wait * span, 0.0));`
    : `  let done: f32 = ${then.startsWith('back') ? `${there} - ${back}` : there};
  let t: f32 = clamp((done - wait) / w, 0.0, 1.0);
  return vec4f(${EASES[ease] || 't'});`}`;
  } },
};

// ---------------------------------------------------------------- the card
export const TURN = (from, ang, back = false) => `vec2f(${from}.x * cos(${ang}) ${back ? '-' : '+'} ${from}.y * sin(${ang}), ${from}.y * cos(${ang}) ${back ? '+' : '-'} ${from}.x * sin(${ang}))`;
// How far each cell is, 0 to 1 (an ease may go past it).
const amountAt = (c) => (c.wired('amount') ? `${c.in('amount', 'm')}.x` : c.u('amount'));

// How far a place p is outside the edge of the cell with the number own; negative inside, in grid cells. A place that
// lies in another cell is at least as far away as the edge of that cell is.
export const outside = (c) => c.fn('outside', 'f32', () => (c.wired('cell_distance') ? `  let d: f32 = ${edge(c)};
  if (abs(${part(c, 'id', 'vec4f(0.0)')}.x - own) > 0.00001) { return abs(d) + 1.0 + gap; }
  return d + gap;` : `  return ${edge(c)} + gap;`), ', own: f32, gap: f32');

// The half size of the cell with its middle at m, in grid cells. Without a size: the circle around its middle that fits.
export const halfOf = (c, at = 'p', mid = 'm') => (c.wired('cell_size') ? `max(${c.in('cell_size', at)}.xy / U.cell * 0.5, vec2f(0.5))` : c.wired('cell_distance') ? `vec2f(max(abs(${edge(c, mid)}), 0.5))` : 'U.grid * 0.5');

// The angles of the card of this cell, in radians: how far it has tipped, and around which axis.
const tip = (c) => `  let id: f32 = ${part(c, 'id', 'vec4f(0.0)')}.x;
  let tilt: f32 = ${c.u('flip')} * 0.01745329 * k;
  let axis: f32 = ${c.u('axis')} * 0.01745329 + (fract(id * 91.7) - 0.5) * 6.2831853 * ${c.u('vary')};
`;
// Where the line of sight through a place meets the card. Before it: v the place, m the middle of the cell, id its number, half2 its half
// size, h half the thickness, eye how far away the eye is, axis, ct and st of the tilt, gap, size the number of pixels in a
// grid cell of the card. Gives what card() gives. Render Cells uses it as well.
export const slab = (c, out, round = c.wired('cell_size') || !c.wired('cell_distance') ? 'length(half2)' : 'half2.x * 3.0') => `  // the line of sight, as the card sees it. At rest the front lies in the canvas
  let ez: f32 = eye + h * abs(ct);
  let a: vec3f = vec3f(-ez * st, 0.0, ez * ct);
  let w: vec3f = vec3f(v.x * ct + eye * st, v.y, v.x * st - eye * ct);
  let wz: f32 = select(min(w.z, -0.0001 * eye), max(w.z, 0.0001 * eye), w.z > 0.0);
  let face: f32 = select(1.0, -1.0, wz > 0.0);
  let near: vec2f = a.xy + w.xy * ((face * h - a.z) / wz);
  let d: f32 = ${out}(m + ${TURN('near', 'axis', true)}, id, gap);
  // (a place in another cell is a whole cell outside, however small the card is drawn: without this a card that
  // shrinks showed the edges of the cells around it)
  let other: f32 = 1.0 + gap;
  let cover: f32 = 1.0 - smoothstep(-0.5, 0.5, select(d * size, max(d * size, d), d >= other));
  if (cover > 0.99 || h <= 0.0) { return vec4f(${TURN('near', 'axis', true)}, face, cover * smoothstep(0.0, 0.02, abs(wz) / eye)); }
  let far: vec2f = a.xy + w.xy * ((-face * h - a.z) / wz);
  let whole: f32 = length(far - near);
  let way: vec2f = (far - near) / max(whole, 0.0001);
  // (only the piece that passes the cell counts: a card seen from its side has faces that meet the line far away)
  let round: f32 = ${round};
  let mid: f32 = -dot(near, way);
  let half1: f32 = sqrt(max(round * round - max(dot(near, near) - mid * mid, 0.0), 0.0));
  let end: f32 = min(whole, mid + half1);
  var s: f32 = max(max(d, 0.05), mid - half1);
  var least: f32 = 9.0;
  var at: vec2f = near;
  if (end < 0.0 || mid - half1 > whole) { return vec4f(${TURN('near', 'axis', true)}, face, cover); }
  for (var i: i32 = 0; i < 28; i++) {
    let to: vec2f = near + way * min(s, end); // (the last look is where the line leaves the slab: the rim of the far face)
    let e: f32 = ${out}(m + ${TURN('to', 'axis', true)}, id, gap);
    if (e < least && e < d && e < other) { least = e; at = to; }
    if (e < 0.1 || s >= end) { break; }
    s = s + max(e, min(half1, whole) * 0.045);
  }
  let side: f32 = 1.0 - smoothstep(0.1, 0.9, least * size);
  if (cover >= side) { return vec4f(${TURN('near', 'axis', true)}, face, cover); }
  return vec4f(${TURN('at', 'axis', true)}, 0.0, side);`;
// What a place sees: where on the card (x, y, from the middle of the cell, in grid cells), which part (z: 1 front,
// -1 back, 0 side) and how much of the place it covers (w).
const hit = (c) => c.fn('card', 'vec4f', () => {
  const out = outside(c);
  return `  let m: vec2f = ${middle(c)};
  let k: f32 = ${amountAt(c)};
${tip(c)}  let half2: vec2f = ${halfOf(c)};
  let turn: f32 = ${c.u('turn')} * 0.01745329 * k;
  let gap: f32 = max(${c.u('gap')}, 0.0) * 0.5;
  let h: f32 = max(${c.u('thickness')}, 0.0) * 0.5;
  let ct: f32 = cos(tilt);
  let st: f32 = sin(tilt);
  // the eye: 64 times half the cell away without perspective, two and a half times with all of it
  let big: f32 = max(half2.x, half2.y);
  let eye: f32 = big * exp2(mix(6.0, 1.3, clamp(${c.u('perspective')}, 0.0, 1.0)));
  // how much smaller it has to be to stay within its cell while it turns and tips
  let wide: f32 = abs(cos(axis)) * half2.x + abs(sin(axis)) * half2.y;
  let tc: vec2f = vec2f(abs(cos(turn)), abs(sin(turn)));
  let spin: f32 = min(half2.x / (half2.x * tc.x + half2.y * tc.y), half2.y / (half2.x * tc.y + half2.y * tc.x));
  let tipped: f32 = min(1.0, wide / max(wide * abs(ct) + h * abs(st), 0.0001)) * (eye - wide * abs(st)) / eye;
  let size: f32 = max(mix(1.0, ${c.u('scale')}, k) * mix(1.0, spin * tipped, clamp(${c.u('fit')}, 0.0, 1.0)), 0.0);
  if (size < 0.001) { return vec4f(0.0); }
  let l: vec2f = p - m - vec2f(${c.u('x')}, ${c.u('y')}) * k;
  let q: vec2f = ${TURN('l', 'turn')} / size;
  let v: vec2f = ${TURN('q', 'axis')};
${slab(c, out)}`;
});

const readAt = (c, name, v) => {
  const how = c.choice('picture');
  return c.in(name, how === 'one colour' ? 'm' : how === 'in every cell' ? `U.grid * 0.5 + ${v} * (U.grid.y * 0.5 / max(min(half2.x, half2.y), 0.0001))` : `m + ${v}`);
};

export const cellTransform = {
  group: 'Filter', title: 'Cell Transform', also: ['Tile Flip', 'Flip tiles', 'Cards', 'Split flap', 'Shatter', 'Transform per tile', 'Thickness', 'Mosaic', 'Flood Fill'],
  help: 'Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a thickness and a back. ' +
    '"amount" is how far each cell is: at 0 the picture is whole, at 1 the cell has done all that the sliders say. Wire a Cell Stagger into it and the cells go one after another. ' +
    'A cell stays within its own place: what goes past its edge is cut off there ("fit" makes it small enough to turn). "normal" says where every card faces: wire it with "out" into a Shade and a lamp lights the cards.',
  uses: ['a photo that turns over tile by tile into another one', 'a grid of stars that each turn by themselves'],
  in: [{ name: 'source', type: 'color', default: () => 'vec4f(vec3f(0.35 + 0.6 * id), 1.0)', help: 'the picture on the cells. Nothing wired: every cell a grey of its own' },
    CELLS,
    { name: 'amount', type: 'mono', help: 'how far every cell is, 0 to 1, read in the middle of the cell: a Cell Stagger, or any mask. It takes the place of the slider' },
    { name: 'back', type: 'color', help: 'what is on the back of a cell that tips over. Nothing wired: the same picture, darker' }],
  types: { out: 'color', normal: { type: 'color', label: 'normal' }, side: { type: 'mono', label: 'mask' } },
  tabs: { Move: true, Tip: true },
  params: {
    amount: { v: 0.2, min: 0, max: 1, help: 'how far the cells are, when nothing is wired into "amount": 0 is the whole picture' },
    picture: { v: 'cut up', choice: ['cut up', 'in every cell', 'one colour'], help: '"cut up": every cell has its own piece of the picture. "in every cell": each shows the whole picture, small, such as a star. "one colour": a cell takes the colour in its middle, as a mosaic' },
    gap: { v: 0, min: 0, max: 100, soft: [0, 30], px: true, help: 'space between the cells, on top of the gap of the pattern: for a Cellular Noise, whose cells touch' },
    x: { tab: 'Move', v: 0, min: -800, max: 800, soft: [-200, 200], px: true, help: 'how far a cell has moved to the right at amount 1' },
    y: { tab: 'Move', v: 0, min: -800, max: 800, soft: [-200, 200], px: true, help: 'how far a cell has moved down at amount 1' },
    turn: { tab: 'Move', v: 0, min: -720, max: 720, soft: [-360, 360], help: 'how far it has turned in the plane, in degrees' },
    scale: { tab: 'Move', v: 1, min: 0, max: 4, soft: [0, 2], help: 'how large it is at amount 1: 0 is gone' },
    fade: { tab: 'Move', v: 0, min: 0, max: 1, help: 'how far it has faded away' },
    fit: { tab: 'Move', v: 1, min: 0, max: 1, help: '1 makes a cell small enough to stay whole while it turns, 0 keeps its size and cuts it off at its edge' },
    flip: { tab: 'Tip', v: 180, min: -1080, max: 1080, soft: [-360, 360], help: 'how far it has tipped over, in degrees: 180 shows the back, 360 the front again' },
    axis: { tab: 'Tip', v: 0, min: -180, max: 180, help: 'the line it tips around: 0 stands upright, as in a door, 90 lies flat' },
    vary: { tab: 'Tip', v: 0, min: 0, max: 1, help: 'gives every cell another axis: 0 all the same, 1 any way' },
    thickness: { tab: 'Tip', v: 8, min: 0, max: 400, soft: [0, 100], px: true, help: 'how thick the cards are' },
    side: { tab: 'Tip', v: [0.85, 0.84, 0.8], help: 'the colour of the side of a card' },
    perspective: { tab: 'Tip', v: 0.4, min: 0, max: 1, help: '0 is seen from far away, 1 from close by' },
    shade: { tab: 'Tip', v: 0.6, min: 0, max: 1, help: 'how much darker a card is when it faces away from you. Set it to 0 when a Shade lights the cards' },
  },
  out: {
    out: (c) => `  let r: vec4f = ${hit(c)}(p);
  let m: vec2f = ${middle(c)};
  let k: f32 = ${amountAt(c)};
${tip(c)}  let half2: vec2f = ${halfOf(c)};
  if (r.w <= 0.0) { return vec4f(0.0); }
  let light: f32 = mix(1.0, 0.25 + 0.75 * abs(cos(tilt)), ${c.u('shade')});
  let shown: f32 = r.w * clamp(1.0 - ${c.u('fade')} * k, 0.0, 1.0);
  if (r.z == 0.0) { return vec4f(${c.u('side')} * mix(1.0, 0.25 + 0.75 * abs(sin(tilt)), ${c.u('shade')}), 1.0) * shown; }
${c.wired('back') ? `  if (r.z > 0.0) {
    let f: vec4f = ${readAt(c, 'source', 'r.xy')};
    return vec4f(f.rgb * light, f.a) * shown;
  }
  // the back reads as it should once the card has gone round: mirrored across its axis
  let u: vec2f = ${TURN('r', 'axis')};
  let w: vec2f = vec2f(-u.x, u.y);
  let b: vec4f = ${readAt(c, 'back', TURN('w', 'axis', true))};
  return vec4f(b.rgb * light, b.a) * shown;` : `  // the back reads as it should once the card has gone round: mirrored across its axis. The picture is read once, at
  // the place of the side that shows: a chain of Cell Transforms read twice each would double its work at every link.
  let u: vec2f = ${TURN('r', 'axis')};
  let w: vec2f = vec2f(-u.x, u.y);
  let front: bool = r.z > 0.0;
  let f: vec4f = ${readAt(c, 'source', `select(${TURN('w', 'axis', true)}, r.xy, front)`)};
  return vec4f(f.rgb * light * select(0.4, 1.0, front), f.a) * shown;`}`,
    normal: (c) => {
      const o = outside(c);
      return `  let r: vec4f = ${hit(c)}(p);
  let m: vec2f = ${middle(c)};
  let k: f32 = ${amountAt(c)};
${tip(c)}  if (r.w <= 0.5) { return vec4f(0.0); }
  var n: vec3f = vec3f(0.0, 0.0, r.z);
  if (r.z == 0.0) {
    let at: vec2f = m + r.xy;
    let g: vec2f = vec2f(${o}(at + vec2f(0.5, 0.0), id, 0.0) - ${o}(at - vec2f(0.5, 0.0), id, 0.0), ${o}(at + vec2f(0.0, 0.5), id, 0.0) - ${o}(at - vec2f(0.0, 0.5), id, 0.0));
    let e: vec2f = g / max(length(g), 0.0001);
    n = vec3f(${TURN('e', 'axis')}, 0.0);
  }
  let f: vec3f = vec3f(n.x * cos(tilt) + n.z * sin(tilt), n.y, n.z * cos(tilt) - n.x * sin(tilt));
  let h: vec2f = ${TURN('f', 'axis', true)};
  let turn: f32 = ${c.u('turn')} * 0.01745329 * k;
  return vec4f(${TURN('h', 'turn', true)}, f.z, 1.0);`;
    },
    side: (c) => `  let r: vec4f = ${hit(c)}(p);
  return vec4f(select(0.0, r.w, r.z == 0.0));`,
  },
};
