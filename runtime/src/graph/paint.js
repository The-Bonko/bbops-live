// bbops live — paint: a Brush that draws the way of points, and Wet Paint that flows and dries.
//
// Blurring and pushing alone always gives smoke. Three things make paint of it: water stops at a border (the paper holds
// it until it is wetter than the paper is rough there), the colour that is in the water goes to that border while it
// dries, and what is dry stays where it is.
//
// Colour in Wet Paint is kept as what the paint swallows of the light, so two paints add up as pigment: blue and yellow
// give green. A blue screen colour swallows green too, a blue paint does not, so toPaint lifts the green of a blue and
// fromPaint takes that out again: one colour alone comes back exactly as it went in.

import { STEP } from './step.js';
import { traceWide } from './motion.js';

const LIFT = '0.45';
export const pigmentLib = { pigment: `
fn toPaint(col: vec3f) -> vec3f {
  let k: vec3f = clamp(col, vec3f(0.02), vec3f(1.0));
  return -log(vec3f(k.x, k.y + ${LIFT} * max(k.z - max(k.x, k.y), 0.0), k.z));
}
fn fromPaint(a: vec3f) -> vec3f {
  let t: vec3f = exp(-max(a, vec3f(0.0)));
  let low: f32 = t.y - ${LIFT} * (t.z - t.x);
  var g: f32 = t.y;
  if (t.z > t.x && low <= t.x) { g = max(low, 0.0); }
  else if (t.z > t.x && t.z > t.y) { g = max((t.y - ${LIFT} * t.z) / (1.0 - ${LIFT}), 0.0); }
  return vec3f(t.x, g, t.z);
}
// Two colours (colour times coverage) mixed as paint, each for as much as there is of it.
fn asPigment(a: vec4f, b: vec4f) -> vec4f {
  let all: f32 = a.a + b.a;
  if (all < 0.0001) { return vec4f(0.0); }
  let one: vec3f = toPaint(a.rgb / max(a.a, 0.0001));
  let two: vec3f = toPaint(b.rgb / max(b.a, 0.0001));
  let cover: f32 = clamp(b.a + a.a * (1.0 - clamp(b.a, 0.0, 1.0)), 0.0, 1.0);
  return vec4f(fromPaint((one * max(a.a, 0.0) + two * max(b.a, 0.0)) / all) * cover, cover);
}
` };

// ------------------------------------------------------------------- Brush
// "was", three cells per point below each other: xy where the brush is and zw where it was a step ago; the way it goes
// (xy), how far it went in this stroke, how hard it is pressed; the age and life of its point, whether it draws, and
// whether this row has started.
const wideOf = (c) => (c.wired('points') ? traceWide(c.room('points')) : 1);
const HAND = (c) => (c.choice('draws') === 'always' ? 'U.pointerOn' : 'U.pointerDown * U.pointerOn');
const lifeOf = (c) => (c.wired('points') && c.given('lives') ? `floor(q.${c.given('lives')})` : '0.0');
// The point of a row: that of the points, or the mouse.
const pointOf = (c) => (c.wired('points') ? `  let q: Point = ${c.pts('points')}(i);
  let there: f32 = select(0.0, 1.0, q.size > 0.0 && q.life >= 0.0);
  let rad: f32 = q.size * ${c.u('scale')};
` : `  let q: Point = mkPoint(vec3f(U.pointer.xy, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')}, 1.0), 1.0, 0.0, 0.0, 0.0);
  let there: f32 = ${HAND(c)};
  let rad: f32 = ${c.u('size')} * 0.5 * mix(1.0, U.penPressure * 2.0, ${c.u('pressure')});
`);
const trace = (c) => { const w = wideOf(c), g = `${c.grid}_was`; return `  let i: u32 = u32((c.y % ${w}) * ${w} + c.x);
  let row: i32 = c.y / ${w};
  let home: vec2i = vec2i(c.x, c.y % ${w});
  if (i >= ${c.wired('points') ? c.many('points') : '1u'}) { return vec4f(0.0); }
  let a: vec4f = ${g}Raw(home);
  let b: vec4f = ${g}Raw(home + vec2i(0, ${w}));
  let e: vec4f = ${g}Raw(home + vec2i(0, ${2 * w}));
${pointOf(c)}  let life: f32 = ${lifeOf(c)};
  let old: vec2f = a.xy + U.shift;
  // A new stroke: the brush was up, the point was born again, or it jumped.
  let fresh: bool = e.w < 0.5 || (there > 0.5 && b.w < 0.02) || q.age < e.x || abs(life - e.y) > 0.5 || length(q.pos.xy - old) > 0.25 * U.grid.y;
  if (row == 2) { return vec4f(q.age, life, there, 1.0); }
  let k: f32 = 1.0 - exp(-${STEP} / max(${c.u('steady')} * 0.15, 0.0001));
  let at: vec2f = select(old + (q.pos.xy - old) * k, q.pos.xy, fresh);
  if (row == 0) { return vec4f(at, select(old, at, fresh)); }
  let way: vec2f = at - select(old, at, fresh);
  let far: f32 = length(way);
  var dir: vec2f = select(b.xy, vec2f(1.0, 0.0), fresh || dot(b.xy, b.xy) < 0.1);
  if (far > 0.0001) { dir = normalize(dir * max(1.0 - far * 2.0, 0.0001) + way / far); }
  // Fast is thin, and the brush comes down and goes up in a moment.
  let quick: f32 = far / ${STEP} / U.grid.y;
  let press: f32 = there / (1.0 + ${c.u('swift')} * 2.5 * quick);
  let was: f32 = select(b.w, 0.0, fresh);
  return vec4f(dir, select(b.z + far, 0.0, fresh), was + (press - was) * (1.0 - exp(-${STEP} / 0.045)));`; };
// A square around the piece of the way of this step.
const piece = (c, col) => { const w = wideOf(c), g = `${c.grid}_was`; c.read(g); return `${pointOf(c)}  let home: vec2i = vec2i(i32(i % ${w}u), i32(i / ${w}u));
  let a: vec4f = ${g}Raw(home);
  let b: vec4f = ${g}Raw(home + vec2i(0, ${w}));
  let e: vec4f = ${g}Raw(home + vec2i(0, ${2 * w}));
  let cellsz: f32 = ${c.scaleOfState};
  let ext: vec2f = ceil(U.grid / cellsz) * cellsz;
  let begins: f32 = smoothstep(-0.3, 1.0, b.z / max(${c.u('tip')} * 2.0 * rad, 0.001));
  let r: f32 = max(rad * b.w * begins, 0.6 * cellsz);
  let v: vec2f = a.xy - a.zw;
  let far: f32 = length(v);
  var dir: vec2f = b.xy;
  if (far > 0.2) { dir = v / far; }
  let halfway: f32 = 0.5 * far + 0.7 * r;
  let on: bool = e.w > 0.5 && b.w > 0.03 && rad > 0.0${c.wired('points') ? ' && there > 0.5' : ''};
  var s: Splat;
  s.pos = vec4f(((a.xy + a.zw) * 0.5 + dir * (corner.x * halfway) + vec2f(-dir.y, dir.x) * (corner.y * r)) / ext, select(0.0, 1.0, on), 0.5);
  s.col = ${col};
  s.fw = cellsz / r;
  s.more = vec4f(0.5 * far / r, f32(i % 977u) * 7.31, (b.z - 0.5 * far) / max(rad, 0.001), r / max(rad, 0.001));
  return s;`; };
// How much paint this place of the piece gets: "a".
const hairs = (c) => `  let x: f32 = uv.x * (more.x + 0.7);
  let over: f32 = max(abs(x) - more.x, 0.0) / 0.7;
  let along: f32 = more.z + x * more.w;
  let hair: f32 = vnoise(vec3f(uv.y * ${c.u('fine')} * 0.5 + more.y, along * 0.09, more.y)) * 0.65 + vnoise(vec3f(uv.y * ${c.u('fine')} * 1.3 + more.y, along * 0.25, more.y + 5.0)) * 0.35;
  let rim: f32 = sqrt(over * over + uv.y * uv.y) + (hair - 0.5) * 0.3 * ${c.u('hairs')};
  let edge: f32 = 1.0 - smoothstep(1.0 - max(1.6 * fw, 0.08), 1.0, rim);
  // The brush runs dry: fewer and fewer hairs still give paint.
  let empty: f32 = ${c.u('dry')} * (0.25 + 0.75 * smoothstep(0.0, 1.0, along / max(${c.u('reach')}, 0.01)));
  let gives: f32 = smoothstep(empty * 0.95 - 0.15, empty * 0.95 + 0.1, hair * 0.9 + 0.1);
  let a: f32 = edge * gives * (1.0 - ${c.u('hairs')} * 0.75 * (1.0 - smoothstep(0.25, 0.7, hair)))${c.wired('points') ? '' : ` * mix(1.0, clamp(U.penPressure * 2.0, 0.0, 1.0), ${c.u('load')})`};
`;

export const brushNode = {
  group: 'Simulate', title: 'Brush', also: ['Paint', 'Pen', 'Draw', 'Stroke', 'Bristle', 'Calligraphy', 'Chalk', 'Signature', 'Marker', 'Ink', 'Drawing'],
  help: 'Draws the way that points go, as strokes of a brush with hairs: thin where it is fast, and drier the further it goes. With nothing wired in, the mouse or a finger is the brush (switch on Play in the studio, and drag on the canvas). ' +
    'Points in a Points block, a Hand Tracker or a point that an Oscillator moves draw too. "out" are the strokes as they stay on the canvas; wire it into a Wet Paint and the paint flows and dries.',
  uses: ['a signature, or chalk on a map', 'a hand, a mouse or a swarm that paints, with a Wet Paint behind it'],
  in: [{ name: 'points', type: 'points', help: 'the points that draw, each with its size and colour. A point with size 0 is a brush that is lifted. Nothing wired: the mouse or a finger' }],
  types: { out: 'color', fresh: 'color', push: { type: 'vector', label: 'flow' } }, onAsk: ['push'],
  moves: true,
  tabs: { Stroke: true, Hairs: true },
  params: {
    draws: { without: 'points', v: 'pressed', choice: ['pressed', 'always'], help: 'when the mouse draws: only while it is pressed, or always when it is over the canvas' },
    size: { without: 'points', v: 40, min: 1, max: 1000, soft: [2, 200], px: true, help: 'how wide the brush is, in pixels' },
    colour: { without: 'points', v: [0.1, 0.12, 0.2], help: 'the colour of the paint' },
    pressure: { without: 'points', v: 0.6, min: 0, max: 1, help: 'how much the pressure of a pen or a finger changes the width: a harder press is wider. A mouse gives half, which is the width you set' },
    load: { without: 'points', v: 0.4, min: 0, max: 1, help: 'how much the pressure changes how much paint is laid: a light press gives thin paint (into a Wet Paint: little water). A mouse gives the full amount' },
    scale: { wired: 'points', needs: 'points', v: 1, min: 0, max: 100, soft: [0, 10], help: 'makes the brush of every point larger or smaller' },
    stays: { tab: 'Stroke', v: 0, min: 0, max: 120, soft: [0, 20], help: 'seconds before a stroke in "out" has faded; 0 is never' },
    clear: { tab: 'Stroke', v: 0, min: 0, max: 1, help: 'wipes the strokes of "out" away while it is above 0.5: wire the "held" of a Key into it' },
    swift: { tab: 'Stroke', v: 0.4, min: 0, max: 4, soft: [0, 2], help: 'how much thinner a fast stroke is' },
    tip: { tab: 'Stroke', v: 0.8, min: 0, max: 10, soft: [0, 4], help: 'how long the thin start of a stroke is, in times its width' },
    steady: { tab: 'Stroke', v: 0.25, min: 0, max: 3, soft: [0, 1], help: 'a steady hand: the brush follows a little later and rounds off what shakes' },
    hairs: { tab: 'Hairs', v: 0.5, min: 0, max: 1, help: 'how much you see the separate hairs: 0 is a felt pen' },
    fine: { tab: 'Hairs', v: 14, min: 1, max: 80, soft: [2, 40], help: 'how many hairs there are beside each other' },
    dry: { tab: 'Hairs', v: 0.35, min: 0, max: 1, help: 'how dry the brush gets: at 1 hardly a hair gives paint at the end' },
    reach: { tab: 'Hairs', v: 30, min: 0.5, max: 1000, soft: [2, 100], help: 'after how many times its own width it is that dry' },
    grid: { tab: 'Hairs', v: 'fine', choice: ['fine', 'full', 'half'], help: 'how fine it draws: "fine" is twice as fine as the grid of the canvas' },
  },
  state: {
    prec: 'f16', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c) => [
      { to: 'was', prec: 'f32', size: [wideOf(c), wideOf(c) * 3], body: trace },
      { to: '', splat: (k) => piece(k, 'q.col'), frag: (k) => `${hairs(k)}  return col * a;`, count: 'points', blend: 'over', more: 4 },
      ...(c.asked('push') ? [{ to: 'push', splat: (k) => piece(k, `vec4f(v / ${STEP} * U.cell * 0.01, 0.0, 1.0)`), frag: (k) => `${hairs(k)}  return col * (edge * 0.6 * (0.4 + 0.6 * a));`, count: 'points', blend: 'over', more: 4 }] : []),
      { to: 'kept', body: (k) => { k.read(k.grid); return `  let now: vec4f = ${k.grid}Raw(c);
  if (${k.u('clear')} > 0.5) { return vec4f(0.0); }
  let old: vec4f = ${k.grid}_keptAt(p - U.shift) * select(1.0, exp(-3.0 * ${STEP} / max(${k.u('stays')}, 0.01)), ${k.u('stays')} > 0.0);
  let cover: f32 = max(old.a, now.a);
  if (cover < 0.0005) { return vec4f(0.0); }
  // One stroke over itself gets no thicker; its colour comes over what was there.
  return vec4f(mix(old.rgb / max(old.a, 0.0005), now.rgb / max(now.a, 0.0005), select(clamp(now.a, 0.0, 1.0), 1.0, old.a < 0.001)) * cover, cover);`; } },
    ],
  },
  out: {
    out: (c) => { c.read(`${c.grid}_kept`); return `  return ${c.grid}_keptAt(p);`; },
    fresh: (c) => `  return ${c.grid}At(p);`,
    push: (c) => { c.read(`${c.grid}_push`); return `  return vec4f(${c.grid}_pushAt(p).xy * 100.0, 0.0, 1.0);`; },
  },
};

// A Wet Paint wants the paint of this moment and not the strokes that stay, so a wire straight from "out" gives that.
export function resolvePaint(graph) {
  const nodes = graph?.nodes || {}, is = (id, type) => nodes[id]?.type === type && !nodes[id].bypass;
  const wrong = (w) => w.from[1] === 'out' && w.to[1] === 'paint' && is(w.from[0], 'brush') && is(w.to[0], 'wetpaint');
  return (graph?.wires || []).some(wrong) ? { ...graph, wires: graph.wires.map((w) => (wrong(w) ? { ...w, from: [w.from[0], 'fresh'] } : w)) } : graph;
}

// --------------------------------------------------------------- Wet Paint
// ''     rgb: the pigment in the water, a: how much water
// 'dry'  rgb: the pigment on the paper, a: how thick the paint is there
const paper = (c) => c.fn('grain', 'f32', () => `  let q: vec2f = p * U.cell / max(${c.u('grains')}, 0.1);
  return vnoise(vec3f(q, 3.0)) * 0.5 + vnoise(vec3f(q * 0.31, 9.0)) * 0.3 + vnoise(vec3f(q * 0.09, 17.0)) * 0.2;`);
// How well a place holds water: it follows the grain, and wider hollows, so the border is no row of equal teeth.
const holding = (c) => c.fn('holds', 'f32', () => `  let q: vec2f = p * U.cell / max(${c.u('grains')}, 0.1);
  return ${paper(c)}(p) * 0.45 + vnoise(vec3f(q * 0.13, 23.0)) * 0.35 + vnoise(vec3f(q * 0.04, 31.0)) * 0.2;`);
const PIG = (c) => { if (c.choice('mix') !== 'pigment') return false; c.lib('pigment'); return true; };
const inPaint = (c, col) => (PIG(c) ? `toPaint(${col})` : `(vec3f(1.0) - clamp(${col}, vec3f(0.0), vec3f(1.0)))`);
const outPaint = (c, a) => (PIG(c) ? `fromPaint(${a})` : `(vec3f(1.0) - clamp(${a}, vec3f(0.0), vec3f(1.0)))`);
const MOST = (c) => `(0.25 + 1.25 * ${c.u('wet')})`; // the water of a place that is fully wet
// What leaves the water in this step: "gone" of the water, and "part" of the pigment in it.
const leaves = (c) => `  let rough: f32 = ${paper(c)}(p);
  let gone: f32 = ${MOST(c)} * ${STEP} / max(${c.u('dry')}, 0.05) * (0.7 + 0.6 * rough);
  let part: f32 = select(clamp(gone / max(w.a, 0.0001), 0.0, 1.0), 1.0, w.a < 0.02);
`;
const BODY = (c) => `(0.06 + 0.94 * ${c.u('thick')})`;

export const wetPaintNode = {
  group: 'Simulate', title: 'Wet Paint', also: ['Watercolour', 'Watercolor', 'Oil', 'Ink', 'Paint', 'Pigment', 'Bleed', 'Diffusion', 'Canvas', 'Paper', 'Gouache', 'Wet on wet', 'Stain'],
  help: 'Paper that remembers paint: what comes into "paint" is wet, creeps until the paper stops it, mixes as pigment (blue and yellow give green), and dries with a dark edge. Dry paint stays where it is. ' +
    '"push" is what a brush drags along, "flow" a stream that moves the wet paint: a Noise, a swarm, music. "height" and "wet" are for a Light Cast (its "height" and "gloss"): wet paint shines, dry paint is mat. ' +
    '"layer" is the paint without its paper: lay it over anything. "loop" is only what is still wet: send it through a Transform or a Warp back into "paint" for a loop of your own.',
  uses: ['a canvas that people paint on with a hand or a mouse', 'ink that runs out of letters', 'damp spots on a wall, or on a 3D shape through a Map'],
  in: [{ name: 'paint', type: 'color', help: 'the paint that is laid down at this moment: a Brush, a Text, any picture with coverage' },
    { name: 'push', type: 'vector', label: 'flow', help: 'what drags the wet paint along, in pixels per second: "push" of a Brush' },
    { name: 'flow', type: 'vector', label: 'flow', help: 'a stream that moves the wet paint, in pixels per second: the "flow" of a Noise or a Smoke' }],
  types: { out: 'color', height: 'mono', wet: { type: 'mono', label: 'mask' }, painted: { type: 'mono', label: 'mask' }, layer: 'color', loop: 'color' },
  moves: true,
  tabs: { Flow: true, Paper: true },
  params: {
    wet: { v: 0.6, min: 0, max: 1, help: 'how much water is in the paint' },
    spread: { v: 0.4, min: 0, max: 1, help: 'how far wet paint creeps: 0 stays where it was laid' },
    edge: { v: 0.5, min: 0, max: 1, help: 'how dark the edge gets where it dries' },
    dry: { v: 6, min: 0.1, max: 600, soft: [0.5, 30], help: 'seconds before it is dry' },
    fade: { v: 0, min: 0, max: 600, soft: [0, 60], help: 'seconds before dry paint has gone again; 0 is never' },
    fades: { tab: 'Drying', v: 'evenly', choice: ['evenly', 'at the end'], fixed: true, help: 'how dry paint goes: "evenly" pales from the moment it was laid, "at the end" stays as strong as it was for most of "fade" and goes in its last quarter' },
    thick: { v: 0.1, min: 0, max: 1, help: 'how much body it has: 0 is watercolour, which lets all below it through, 1 is oil paint, which covers and stands up from the canvas' },
    mix: { tab: 'Flow', v: 'pigment', choice: ['pigment', 'as colours'], help: '"pigment" mixes as paint does: blue and yellow give green. "as colours" mixes as the colours of a screen: they give grey' },
    drag: { tab: 'Flow', v: 1, min: 0, max: 3, soft: [0, 2], help: 'how strongly "push" and "flow" take the wet paint along' },
    clear: { tab: 'Flow', v: 0, min: 0, max: 1, help: 'a clean sheet while it is above 0.5: wire the "held" of a Key into it' },
    paper: { tab: 'Paper', v: [0.955, 0.945, 0.915], help: 'the colour of the paper. Paint only takes light away, so it shows best on a light one' },
    rough: { tab: 'Paper', v: 0.5, min: 0, max: 1, help: 'how rough the paper is: you see its grain in the paint, and the water stops on it in a ragged line' },
    grains: { tab: 'Paper', v: 6, min: 1, max: 100, soft: [1, 30], help: 'how large the grain is, in pixels' },
    grid: { tab: 'Paper', v: 'fine', choice: ['fine', 'full', 'half'], help: 'how fine it remembers: "fine" is twice as fine as the grid of the canvas, "half" is cheap' },
  },
  state: {
    prec: 'f32', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c) => [
      // How well every cell of the paper holds water (holding), once per step: the four rounds of the spread below ask it
      // for a cell and its four neighbours, five value noises each time. The same text at the same place gives the same
      // number, so what is read here is what those rounds worked out themselves before.
      { to: 'paper', derived: true, body: (k) => `  return vec4f(${holding(k)}(p), 0.0, 0.0, 1.0);` },
      // "at the end": how long ago paint was laid at each place, so dry paint can stay as it is until its time has come.
      ...(c.choice('fades') === 'at the end' ? [{ to: 'age', body: (k) => `  if (${k.u('clear')} > 0.5) { return vec4f(0.0); }
  let paint: vec4f = ${k.in('paint')};
  return vec4f(select(${k.grid}_ageAt(p - U.shift).x + ${STEP}, 0.0, paint.a > 0.05), 0.0, 0.0, 1.0);` }] : []),
      { to: 'dry', body: (k) => { k.read(k.grid); const end = k.choice('fades') === 'at the end'; if (end) k.read(`${k.grid}_age`); return `  if (${k.u('clear')} > 0.5) { return vec4f(0.0); }
  var d: vec4f = ${k.grid}_dryAt(p - U.shift);
  let w: vec4f = ${k.grid}At(p - U.shift);
  let paint: vec4f = ${k.in('paint')};
${leaves(k)}  d = d * select(1.0, exp(-3.0 * ${STEP} / max(${k.u('fade')}${end ? ' * 0.0833' : ''}, 0.01)), ${k.u('fade')} > 0.0${end ? ` && ${k.grid}_ageAt(p).x > ${k.u('fade')} * 0.75` : ''});
  // Paint with a body covers what is below it.
  let cover: f32 = clamp(paint.a, 0.0, 1.0) * ${k.u('thick')};
  d = vec4f(d.rgb * (1.0 - 0.25 * cover), d.a * (1.0 - 0.05 * cover));
  return vec4f(d.rgb + w.rgb * part, d.a + min(gone, w.a) * ${BODY(k)} * max(1.0 - d.a / 2.5, 0.0));`; } },
      { to: '', body: (k) => `  if (${k.u('clear')} > 0.5) { return vec4f(0.0); }
  var w: vec4f = ${k.grid}At(p - U.shift);
${k.wired('push') || k.wired('flow') ? `  // What is wet goes along.
  let way: vec2f = (${k.in('push')}.xy + ${k.in('flow')}.xy) * ${k.u('drag')} / U.cell * ${STEP};
  let there: vec4f = ${k.grid}At(p - U.shift - way);
  w = mix(w, there, clamp(dot(way, way) * 40.0, 0.0, 1.0) * smoothstep(0.0, 0.05, max(w.a, there.a)));
` : ''}  let paint: vec4f = ${k.in('paint')};
${leaves(k)}  w = vec4f(w.rgb * (1.0 - part), max(w.a - gone, 0.0));
  let cover: f32 = clamp(paint.a, 0.0, 1.0);
  if (cover > 0.001) {
    let ink: vec3f = ${inPaint(k, 'paint.rgb / max(paint.a, 0.001)')};
    let most: f32 = ${MOST(k)};
    let more: f32 = max(most * cover - w.a, 0.0); // (at once: the pieces of a fast stroke would show their seams)
    // The brush adds its colour with the water, and trades some of its paint for what lies there.
    w = vec4f(w.rgb + ink * more / most, w.a + more);
    w = vec4f(mix(w.rgb, ink * w.a / most, cover * (0.06 + 0.5 * ${k.u('thick')})), w.a);
  }
  return w;` },
      { to: '', times: 4, body: (k) => { k.read(`${k.grid}_paper`); return `  var w: vec4f = ${k.grid}Raw(c);
  if (${k.u('spread')} <= 0.0) { return w; }
  let last: vec2i = vec2i(ceil(U.grid / ${k.scaleOfState})) - vec2i(1);
  let mine: f32 = ${k.grid}_paperRaw(c).x;
  let pace: f32 = 0.05 + 0.17 * ${k.u('spread')};
  let was: vec4f = w;
  for (var j: i32 = 0; j < 4; j++) {
    let s: i32 = 1 - 2 * (j & 1);
    let o: vec2i = vec2i(s * (1 - j / 2), s * (j / 2));
    let n: vec4f = ${k.grid}Raw(clamp(c + o, vec2i(0), last));
    let top: f32 = max(n.a, was.a);
    if (top <= 0.0) { continue; }
    // The paper holds the water until there is more of it than it is rough here: that is the border.
    // (the paper of the neighbour as kept above; past the edge of the grid it is worked out here, as before)
    let at: vec2i = c + o;
    var theirs: f32 = 0.0;
    if (at.x >= 0 && at.y >= 0 && at.x <= last.x && at.y <= last.y) { theirs = ${k.grid}_paperRaw(at).x; } else { theirs = ${holding(k)}(p + vec2f(o) * ${k.scaleOfState}); }
    let holds: f32 = (0.03 + 0.5 * mix(0.5, (mine + theirs) * 0.5, ${k.u('rough')})) * (1.15 - ${k.u('spread')});
    let both: f32 = smoothstep(0.01, 0.05, min(n.a, was.a));
    let f: f32 = pace * (n.a - was.a) * max(both * 0.6, smoothstep(holds, holds + 0.05, top));
    w = w + vec4f(select(was.rgb / max(was.a, 0.001), n.rgb / max(n.a, 0.001), f > 0.0) * f, f);
    // And colour goes to where the water is thinner, which is the border as well.
    let z: f32 = both * 0.2 * ${k.u('edge')} * clamp((n.a - was.a) * 6.0, -1.0, 1.0);
    w = vec4f(w.rgb + select(was.rgb, n.rgb, z > 0.0) * z, w.a);
  }
  return max(w, vec4f(0.0));`; } },
    ],
  },
  out: {
    out: (c) => { c.read(`${c.grid}_dry`); return `  let w: vec4f = ${c.grid}At(p);
  let d: vec4f = ${c.grid}_dryAt(p);
  // Wet is a little darker, and the hollows of the paper hold more.
  let a: vec3f = (w.rgb * 1.2 + d.rgb) * (1.0 + 0.7 * ${c.u('rough')} * (1.0 - 0.7 * ${c.u('thick')}) * (${paper(c)}(p) - 0.5));
  let body: f32 = ${c.u('thick')} * (1.0 - exp(-6.0 * (w.a + d.a)));
  return vec4f(mix(${c.u('paper')}, vec3f(1.0), body) * ${outPaint(c, 'a')}, 1.0);`; },
    height: (c) => { c.read(`${c.grid}_dry`); return `  return vec4f((${c.grid}_dryAt(p).a + ${c.grid}At(p).a * ${BODY(c)}) * 0.6 + ${c.u('rough')} * 0.015 * ${paper(c)}(p));`; },
    wet: (c) => `  return vec4f(smoothstep(0.02, 0.35, ${c.grid}At(p).a / ${MOST(c)}));`,
    painted: (c) => { c.read(`${c.grid}_dry`); return `  let a: vec3f = ${c.grid}At(p).rgb + ${c.grid}_dryAt(p).rgb;
  return vec4f(1.0 - exp(-4.0 * max(a.x, max(a.y, a.z))));`; },
    layer: (c) => { c.read(`${c.grid}_dry`); return `  let a: vec3f = ${c.grid}At(p).rgb * 1.2 + ${c.grid}_dryAt(p).rgb;
  let cover: f32 = 1.0 - exp(-4.0 * max(a.x, max(a.y, a.z)));
  return vec4f(max(${outPaint(c, 'a')} - vec3f(1.0 - cover), vec3f(0.0)), cover);`; },
    // As much as there is water, in the colour it was laid in, so a loop only passes on what it got and never piles up.
    loop: (c) => `  let w: vec4f = ${c.grid}At(p);
  let cover: f32 = clamp(w.a / ${MOST(c)}, 0.0, 1.0);
  let ink: vec3f = min(w.rgb / max(cover, 0.4), vec3f(2.5)); // (not stronger where it is thin, or its edge would burn in)
  return vec4f(${outPaint(c, 'ink')} * cover, cover);`,
  },
};
