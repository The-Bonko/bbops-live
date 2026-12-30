// bbops live — from a graph of nodes to a feature.
//
//   const feature = compileGraph(graph);
//   const live = await mount({ feature });      // or simply mount({ graph })
//
// A graph is plain data:
//
//   { nodes: { n1: { type: 'noise', x: 40, y: 60, params: { scale: 200 } }, … },
//     wires: [{ from: ['n1', 'out'], to: ['n2', 'in'] }, …],
//     (a wire to: ['n2', 'p:scale'] drives the parameter "scale" of n2: see types.js)
//     detail: 'fine',         optional: how fine it is worked out (draft, normal, fine, finest; see index.js)
//     view: 'n1',             optional: show this node instead of the Output
//     viewOut: 'edge' }       optional: which output of that node (the first by default)
//
// A node with bypass: true passes its first input on unchanged.
//
// Every wire has a type (types.js). Where a wire goes into an input that asks
// for another type, the conversion is built in right there. Every Adjust and
// Filter node also has a "mask" input that no definition has to know about.
//
// The result is the same kind of description as flow, smoke and spread: grids,
// kernels and an order. Nodes without memory fold into the kernel that needs
// them, so only a node with memory (a solver) costs a pass and a grid, and so
// does a node that holds its result (Cache, Blur): that one has no memory, it
// only works its input out once per cell instead of once per question. Every
// such pass belongs to one node and carries its name (s_<node>, h_<node>_<n>),
// so what a node costs can be measured per pass. Only what the Output (or the
// viewed node) depends on is built at all.
//
// A wire that goes back to an earlier node is fine as long as the loop passes
// through a solver: it then reads what that solver held one step ago.
//
// A block is a loop you build yourself, without a wire that goes back: a Block
// Begin names its Block End (node.block) and reads the grid of that End, which
// is a solver like the others. Everything between the two then runs once per
// step on what the End held, and "iterations" on the End runs it more often.

import { toCanvas } from './modelcm.js';
import { UNIT } from './box.js';
import { resolveBakes } from './modelbake.js';
import { oscName } from '../core/osc.js';
import { PINCH } from './view.js';
import { screensOf } from '../core/screens.js';
import { resolveCameras, isCamera } from './camerarig.js';
import { viewSwitch } from './viewswitch.js';
import { FLOOR, askFloor, isFloor, layFloor } from './floor.js';
import { resolveLights } from './lightrig.js';
import { resolveFogAir } from './fog.js';
import { resolveSurfaces } from './surfacerig.js';
import { resolveCells } from './cells.js';
import { cardNumbers, RANK_WIRE } from './nodekit.js';
import { K_COMMON, K_MASK, K_LAMP, bilinear, P_COUNT, FEATURE_BASE, FINER, DT } from '../core/dialect.js';
import { NODES, LIBS, describe, autoMask } from './nodes.js';
import { writtenBy as writers } from './writers.js';
import { inferTypes, migrate, outdated, PORT, portable, sinkOf } from './types.js';
import { createDesign } from './design.js';
import { menuOf, resolveMenus } from './menu.js';
import { resolveModes } from './modes.js';
import { blockList, pickedOf, resolveLayouts, resolveRepeats } from './layout.js';
import { CODED, codeParams, isCodeSlot } from './codesliders.js';
import { compParams, flatten, hasSubnets, hasTopKnobs, topKnobs } from './subnet.js';
import { kinds, resolveDelays } from './delay.js';
import { trackOf, liveTrack, keyable, DURATION, KEY_TABLE, MOST_KEYS, TABLE_W } from './tracks.js';
import { steps, withChoices } from './choices.js';
import { isMuted } from './modulate.js';
import { resolveFronts } from './fronts.js';
import { differing, directorNames, EACH, glides, linkNames, listOf, resolveTextStates, STATE, STATE_BY, STATE_NAME } from './states.js';
import { stepOf as moveOf } from './stagger.js';
import { ORDER_W } from './order.js';
import { WAY_ROWS, WAY_W } from '../curves/ways.js';
import { BECOME, SWAP, picks } from './walk.js';
import { WALK_ROWS, WALK_W } from './walkplan.js';
import { AUDIO_MOST, AUDIO_ROWS, AUDIO_W, resolveOnsets, SPECTRUM_MOST, SPECTRUM_READER, SPECTRUM_RING, SPECTRUM_ROWS } from './audio.js';
import { createRun, resolveDistances, POINT_ROWS } from '../curves/run.js';
import { resolveArrivals } from './arrival.js';
import { carried, pointBody } from './perpoint.js';
import { resolveRipples } from './ripple.js';
import { resolveScenes } from './scenes.js';
import { readCues, resolveDirectors, statesOf } from './director.js';
import { resolveCompEvents } from './project.js';
import { resolveHeard, resolveWatch } from './event.js';
import { DOES } from './does.js';
import { resolveSays } from './says.js';
import { MOVING } from './flowing.js';
import { seedOf, withSeed } from './vary.js';
import { resolvePointers } from './pointerarea.js';
import { matchStates, outsOf, piecesOf, reachOf, readNumbers, readPoints, resolveSpaces } from './blendspace.js';
import { BESIDE, graphemes } from './letters.js';
import { layersOf, svgText } from '../curves/svgout.js';
import { seeAs } from './shade.js';
import { DEPTH_SIDE } from '../core/models.js';
import { TRACK_GRID, TRACK_MASK, TRACK_SIDE } from './trackers.js';
import { TRACE_SIDE } from '../curves/nodes.js';
import { PIX_ROWS, PIX_SIDE, PIX_W, readPlaces, seesOf } from './pixeltrackers.js';
import { resolveRenderDenoise } from './renderdenoise.js';
import { resolveLampSum, resolveLightMemory, SETTLED, STILL_PASSES } from './lightmemory.js';
import { PASSES_LIVE } from './pathtrace.js';
import { resolveCaustics } from './caustics.js';
import { resolveSmokeMap } from './smokemap.js';
import { resolveFogMap } from './fogmap.js';
import { resolveAroundLight } from './aroundlight.js';
import { resolvePointShadows } from './pointshadow.js';
import { resolveLines } from './lineslight.js';
import { resolveMotion } from './motion.js';
import { pigmentLib, resolvePaint } from './paint.js';
import { GRAINS, resolveGrains } from './grains.js';
import { resolveWeb, fewerPoints, hasFewer, fewerBefore, hasFewerBefore, coarserSkins, hasFineSkins } from './weblimits.js';
import { resolveLive } from './live.js';
import { BLOCK_POINTS as POOL_ROOM } from './mpm.js';
import { splatGrid, splatBandsGrid, splatAngles } from './splatin.js';
import { triGrid, objGrid, matGrid, texGrid, cdfGrid, glowGrid } from '../core/meshtris.js';
import { bvhGrid } from '../core/meshbvh.js';
import { cacheGrid } from '../core/cachefile.js';
import { dabGrid } from './sculptstrokes.js';
import { ROW } from './sculptbricks.js';
import { OUTLINE_N, BEAN } from './outline.js';
import { PAINT_N } from './partpaint.js';
import { POSE_E, pinPorts } from './pose.js';
import { resolveWorldCache } from './worldcache.js';
import { atlasOf, atlasReader, plainRow, resolveCombines, resolveDetailSkip, resolveExtrudes, resolveHeights } from './volume.js';
import { resolvePillars } from './volumepillars.js';
import { wideTri, wideNoTri, groupTable, madeBy } from './sop.js';
import { bakeBody, fieldBody } from './cook.js';
import { COOK_CELLS, COOK_ACROSS, FIELD_ACROSS, cookRows } from '../core/cookgeo.js';
import { triCount } from './mesh.js';
import { MOST_TEXTS, PER_LAYER, layerName, layerOf } from '../core/letterlayers.js';
import { meshLook as fileLookOf } from '../core/meshlooks.js';
// What a slider with "perPixel" takes at the place it works on (see u() in context()); a value is one number everywhere.
const FIELD_TYPES = new Set(['mono', 'vector', 'color']);
const warned = new Set(); // wires into a slider without "p:" that were named in the console already

const QUALITY = {
  low:   { cell: 4, iters: 32,  scale: 0.5,  maxDpr: 2, shadow: 32 },
  high:  { cell: 3, iters: 64,  scale: 0.75, maxDpr: 2, shadow: 64 },
  ultra: { cell: 2, iters: 128, scale: 1,    maxDpr: 2, shadow: 128 },
};
// The format an Output has of its own ('1920x1080'); null when it takes that of the canvas.
const formatOf = ({ params: p = {} }) => (p.format === 'custom' ? `${Math.round(p.width ?? 1920)}x${Math.round(p.height ?? 1080)}` : /^\d+x\d+$/.test(p.format || '') ? p.format : null);
// One pixel of the picture in the unit of a distance d (one per CSS pixel of its own space): an edge that wide is as sharp
// as the screen. In the kernel that draws the picture it comes from how fast d changes from pixel to pixel, so it holds
// after a Transform, a Warp or a Polar that scales (at most 64 plain pixels: where d jumps, at the seam of a tile,
// the edge must not smear). A kernel that fills a grid has no neighbours to ask: there it is one cell, or one pixel when
// the grid is as fine as the picture.
const pixelEdge = (where) => `
fn pixelEdge(d: f32) -> f32 {
  let one: f32 = 1.0 / max(select(U.pxScale, 1.0, U.pxScale <= 0.0), 0.0001);
${where === 'screen' ? `  let g: f32 = length(vec2f(dpdx(d), dpdy(d)));
  return select(one, clamp(g, 0.0001, 64.0 * one), g > 0.0);` : where === 'fine' ? '  return one;' : '  return max(U.cell, one);'}
}
`;
// How much a number changes from one pixel of the picture to the next (a Sharp Edge): from the screen in the kernel that
// draws the picture; elsewhere there is no neighbour to ask, and a change of a twentieth per place stands in for it.
const valueEdge = (screen) => `
fn valueEdge(v: f32) -> f32 {
${screen ? '  return max(length(vec2f(dpdx(v), dpdy(v))), 0.00001);' : '  return 0.05;'}
}
`;
const ALL_LIBS = { mask: K_MASK, lamp: K_LAMP, ...LIBS, ...pigmentLib };
const LIBRARY = describe();
// (what compiling reads the library as: studio/slimcut.js takes nodes out of it for a moment, to prove a slim export)
export const compiledLibrary = () => LIBRARY;
// The parameters of a node: those of its type, and for a Comp node the knobs of the comp it shows (project.js).
const paramsOf = (n) => (n.type === 'comp' ? { ...NODES.comp.params, ...compParams(n, NODES) } : CODED[n.type] ? { ...NODES[n.type].params, ...codeParams(n, NODES[n.type].params, CODED[n.type]) } : NODES[n.type]?.params || {});
// A film or a camera between its pixels, at its own size; nothing outside it, and nothing before it is there (size 0).
const filmReader = (g) => /* wgsl */ `
fn ${g}One(c: vec2i, size: vec2f) -> vec4f {
  return ${g}Raw(clamp(c, vec2i(0), vec2i(size) - vec2i(1)));
}
fn ${g}At(uv: vec2f, size: vec2f) -> vec4f {
  if (size.x < 1.0 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { return vec4f(0.0); }
  let q: vec2f = uv * size - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(${g}One(c, size), ${g}One(c + vec2i(1, 0), size), t.x);
  let b: vec4f = mix(${g}One(c + vec2i(0, 1), size), ${g}One(c + vec2i(1, 1), size), t.x);
  return mix(a, b, t.y);
}
`;
// The drawn curves of a Rasterize, as large as the picture: one texel per pixel, so the picture reads
// them exactly. A kernel that works per cell takes the mean over its cell.
// finer: a picture with two cells along each side of a pixel ("grid: fine" of a Render Type).
const sheetReader = (g, sharp, finer = false) => /* wgsl */ `
fn ${g}${sharp ? 'At' : 'One'}(p: vec2f) -> vec4f {
  if (p.x < 0.0 || p.y < 0.0 || p.x > U.cells.x || p.y > U.cells.y) { return vec4f(0.0); }
  let last: vec2i = vec2i(U.render${finer ? ` * ${FINER}` : ''}) - vec2i(1);
  let q: vec2f = p * U.cell * U.render${finer ? ` * ${FINER}` : ''} / U.view - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(${g}Raw(clamp(c, vec2i(0), last)), ${g}Raw(clamp(c + vec2i(1, 0), vec2i(0), last)), t.x);
  let b: vec4f = mix(${g}Raw(clamp(c + vec2i(0, 1), vec2i(0), last)), ${g}Raw(clamp(c + vec2i(1, 1), vec2i(0), last)), t.x);
  return mix(a, b, t.y);
}
` + (sharp ? '' : /* wgsl */ `
fn ${g}At(p: vec2f) -> vec4f {
  let n: i32 = clamp(i32(ceil(U.cell * U.pxScale * 0.5)), 1, 4);
  var acc: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < n; j++) {
    for (var i: i32 = 0; i < n; i++) { acc = acc + ${g}One(p + (vec2f(f32(i), f32(j)) + 0.5) / f32(n) - 0.5); }
  }
  return acc / f32(n * n);
}
`);

const CONVERT = { 'color>mono': 'colorToMono', 'vector>mono': 'vectorToMono', 'mono>vector': 'monoToVector', 'vector>color': 'vectorToColor', 'color>vector': 'colorToVector' };

// The grid of a node that holds its result, read between its cells. Such a
// grid can be coarser than the grid of the page (scale 2: half), and has no
// "outside": beyond its edge it gives its edge.
const heldSampler = (g, scale) => /* wgsl */ `
fn ${g}At(p: vec2f) -> vec4f {
  let last: vec2i = vec2i(ceil(U.grid / ${flt(scale)})) - vec2i(1);
  let q: vec2f = p / ${flt(scale)} - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(${g}Raw(clamp(c, vec2i(0), last)), ${g}Raw(clamp(c + vec2i(1, 0), vec2i(0), last)), t.x);
  let b: vec4f = mix(${g}Raw(clamp(c + vec2i(0, 1), vec2i(0), last)), ${g}Raw(clamp(c + vec2i(1, 1), vec2i(0), last)), t.x);
  return mix(a, b, t.y);
}
`;

// A pool of points: one point per texel, its numbers over grids of a fixed size, four
// numbers per grid. <pool>At(i) reads row i. A row of the grids holds 256 points, and as many
// rows; more where the Points Begin asks for more room (POOL_ROOM: how many points -> how wide).
// Every pool has the first four grids. The fifth (the normal and "c") and the sixth
// (home and "d") only exist in a pool where a node reads them: "ks" lists the grids
// a pool has. Without them a point faces the viewer and is at home where it stands. A pool that splats come into
// (Splat In) also keeps how each is turned (6) and stretched (7), so they stay splats in a simulation, and on Desktop and
// Render where their colour by the angle is (8: frame, 9: cap); in other pools they are round, as every point.
const POINTS_ACROSS = 256; // of the rows a Curves to Points reads (POINTS_W in ../curves/nodes.js)
const poolReader = (g, { ks, wide }) => /* wgsl */ `
fn ${g}At(i: u32) -> Point {
  let c: vec2i = vec2i(i32(i % ${wide}u), i32(i / ${wide}u));
  let a: vec4f = ${g}_0Raw(c);
  let b: vec4f = ${g}_1Raw(c);
  let d: vec4f = ${g}_3Raw(c);
  ${ks.length > 4 ? 'var' : 'let'} q: Point = mkPoint(a.xyz, a.w, b.xyz, b.w, ${g}_2Raw(c), d.x, d.y, d.z, d.w);
${ks.includes(4) ? `  let e: vec4f = ${g}_4Raw(c);
  q.nrm = e.xyz;
  q.c = e.w;
` : ''}${ks.includes(5) ? `  let h: vec4f = ${g}_5Raw(c);
  q.home = h.xyz;
  q.d = h.w;
` : ''}${ks.includes(6) ? `  q.spin = ${g}_6Raw(c);
  q.axes = ${g}_7Raw(c).xyz;
` : ''}${ks.includes(8) ? `  q.frame = ${g}_8Raw(c);
  q.cap = ${g}_9Raw(c);
` : ''}  return q;
}
`;
// The table of a points wire (the studio): the same six, for the first TABLE_MOST rows, TABLE_ROW points beside each other.
const TABLE_ROW = 64, TABLE_MOST = 16384;
// A pass writes up to this many grids at once: its function returns the first, and sets more1 … more3 for the others
// (plan/fewer-kernels-23-dec-2026.md). Four, because WebGPU lets a kernel write four storage textures and WebGL2 draw into
// four colour attachments on every device without asking for more.
export const MOST_OUTS = 4;
const byOuts = (ks) => { const all = []; for (let i = 0; i < ks.length; i += MOST_OUTS) all.push(ks.slice(i, i + MOST_OUTS)); return all; };
const POOL_PART = ['vec4f(q.pos, q.age)', 'vec4f(q.vel, q.life)', 'q.col', 'vec4f(q.size, q.turn, q.a, q.b)', 'vec4f(q.nrm, q.c)', 'vec4f(q.home, q.d)',
  'q.spin', 'vec4f(q.axes, 0.0)', 'q.frame', 'q.cap']; // (6 and on: splats, see poolReader)
const SLOTS = ['a', 'b', 'c', 'd']; // the four numbers of its own that a point carries

// The grid of a node, read between cells. <grid>At blends the four cells
// around a place; <grid>Far does the same for a distance, where a cell that
// nothing has reached must not be blended in (see the lessons in spread.js).
const samplers = (g) => bilinear(g) + /* wgsl */ `
fn ${g}Far(p: vec2f) -> f32 {
  let q: vec2f = p - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  var acc: f32 = 0.0;
  var wsum: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    let o: vec2i = vec2i(k & 1, k >> 1u);
    let cc: vec2i = c + o;
    if (!inGrid(cc)) { continue; }
    let v: f32 = ${g}Raw(cc).x;
    let w: f32 = mix(1.0 - t.x, t.x, f32(o.x)) * mix(1.0 - t.y, t.y, f32(o.y));
    if (v < INF * 0.5) { acc = acc + v * w; wsum = wsum + w; }
  }
  if (wsum > 0.00001) { return acc / wsum; }
  return INF;
}
`;

// The letters of Text nodes for a kernel that draws the picture (or fills a
// grid finer than the page's): read from "fine", the same letters at one texel
// per CSS pixel, so U.cell texels per cell. Kernels that work per cell keep
// reading "text", where every cell holds how much of it a letter covers.
const FINE_TEXT = /* wgsl */ `
fn textAt(p: vec2f) -> vec4f {
  if (p.x < 0.0 || p.y < 0.0 || p.x > U.cells.x || p.y > U.cells.y) { return vec4f(0.0); }
  let last: vec2i = vec2i(U.cells * U.cell * U.fine) - vec2i(1);
  let q: vec2f = p * U.cell * U.fine - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(fineRaw(clamp(c, vec2i(0), last)), fineRaw(clamp(c + vec2i(1, 0), vec2i(0), last)), t.x);
  let b: vec4f = mix(fineRaw(clamp(c + vec2i(0, 1), vec2i(0), last)), fineRaw(clamp(c + vec2i(1, 1), vec2i(0), last)), t.x);
  return mix(a, b, t.y);
}
`;
// The same letters as distances (a Text of version 2, "edges: screen"): every texel holds how far it is from the edge of
// the letters, TEXT_REACH texels at most each way, 0.5 on the edge (roles.js toDistance). Read between four texels that
// is a straight line through the edge, so the edge is as sharp as the screen at any size, also after a Transform or a
// Warp that makes the letters larger: one pixel wide, from how fast the place changes on the screen (pixelEdge).
export const TEXT_REACH = 8;
const FINE_TEXT_DISTANCE = /* wgsl */ `
fn textAt(p: vec2f) -> vec4f {
  if (p.x < 0.0 || p.y < 0.0 || p.x > U.cells.x || p.y > U.cells.y) { return vec4f(0.0); }
  let last: vec2i = vec2i(U.cells * U.cell * U.fine) - vec2i(1);
  let q: vec2f = p * U.cell * U.fine - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(fineRaw(clamp(c, vec2i(0), last)), fineRaw(clamp(c + vec2i(1, 0), vec2i(0), last)), t.x);
  let b: vec4f = mix(fineRaw(clamp(c + vec2i(0, 1), vec2i(0), last)), fineRaw(clamp(c + vec2i(1, 1), vec2i(0), last)), t.x);
  let d: vec4f = (vec4f(0.5) - mix(a, b, t.y)) * ${2 * TEXT_REACH}.0 / max(U.fine, 0.0001);
  let w: f32 = pixelEdge(p.x * U.cell);
  return clamp(vec4f(0.5) - d / w, vec4f(0.0), vec4f(1.0));
}
`;
// A number as kernel text: 2 is "2.0", 0.5 stays "0.5".
const flt = (x) => (Number.isInteger(x) ? x + '.0' : String(x));

// How coarse the probe grid is: one cell for 4 x 4 cells of the page.
const PROBE_SCALE = 4;

// How many textures one kernel may read: what every WebGPU device and every WebGL2 browser allows. The kernels of
// the studio (the small pictures, the probe, the watch) read what many nodes read together, so they are split when
// they need more.
const MOST_TEXTURES = 16;
const HEAVY = 80000; // what one kernel of small pictures may weigh (see "spread"): above it the D3D compiler under WebGL2 takes seconds

const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// previews: also build one extra image pass ("atlas") that shows every node in
// a tile of its own; the studio cuts the small pictures on its nodes from it.
// floor: the studio looks through a Camera and wants its floor grid in the picture (floor.js).
// A kernel that would read more textures than one may is cut in two: a part of it gets a picture of its own (a hidden
// "keep"), as large as the image, and the rest reads that. build() says where, and is asked again with that cut made.
// How often a step with "repeat" runs: in all the rounds of the quality, or (a number) in that part of them, at least twice.
const partOf = (repeat, o) => (typeof repeat === 'number' ? Math.max(2, Math.round(o.iters * repeat)) : o.iters);
// A Slope or an Edge Detect with "kept" on full or fine reads its input from a Cache that the graph does not show.
const KEPT_BY = { slope: 1, edge: 1 };
// How many times each reads its input at every place, and from how many characters written out its "kept" is offered (the
// Hologram recipe without its Cache gives 2.2 million behind a Slope, 44 s to build on WebGL2, and 6.7 million behind an
// Edge Detect, 351 s; the Edge Detect inside that recipe, 0.1 million, builds in the 4 s of the whole example and is left be).
const KEPT_READS = { slope: 4, edge: 8 }, KEEPABLE_FROM = globalThis.BBOPS_KEEPABLE_FROM || 500000;
function keptInputs(graph) {
  let out = null;
  for (const [id, n] of Object.entries(graph.nodes || {})) {
    const grid = n.params?.kept;
    if (!KEPT_BY[n.type] || n.bypass || (grid !== 'full' && grid !== 'fine')) continue;
    const w = (out || graph).wires.find((x) => x.to[0] === id && x.to[1] === 'source');
    if (!w) continue;
    out ??= { ...graph, nodes: { ...graph.nodes }, wires: [...graph.wires] };
    const keep = `${id}_kept_source`;
    out.nodes[keep] = { type: 'cache', x: n.x || 0, y: n.y || 0, owner: n.like || n.owner || id, params: { grid, between: 'straight' } };
    out.wires = [...out.wires.filter((x) => x !== w), { from: w.from, to: [keep, 'source'] }, { from: [keep, 'out'], to: [id, 'source'] }];
  }
  return out || graph;
}

export function compileGraph(graph, options = {}) {
  let cuts = [], first = null; // first: what was wrong with haze, when it is tried without
  // seen: the points in front of a hold in a block are worked out once, into grids (seenOf). They cost textures; a graph
  // that does not fit with them is built without, as it always was.
  const sight = { on: options.seen !== false, used: false };
  for (;;) {
    try { return build(graph, first ? { ...options, clear: true, sight } : { ...options, sight }, cuts); }
    catch (e) {
      if (sight.on && sight.used && (e.cut || e.textures)) { sight.on = false; sight.used = false; cuts = []; first = null; continue; }
      if (e.cut && cuts.length < 32) { cuts.push(e.cut); continue; }
      if (first || !e.textures) throw first || e;
      first = e; cuts = [];
    }
  }
}
// Displaying a node that gives points, curves or a volume: they are no picture, so a reader of the moment
// (Render Points, Rasterize, Volume Render or Volume Surface) is put behind it. It is not in the graph, and goes
// when the display goes. Returns the same graph when nothing is shown that needs one.
function withPreview(graph, types) {
  const v = graph?.view, ns = graph?.nodes || {};
  const outs = v && ns[v] ? Object.keys(NODES[ns[v].type]?.out || {}) : [];
  const o = outs.includes(graph.viewOut) ? graph.viewOut : outs[0];
  const kind = o && !NODES[ns[v].type]?.sink ? types.out(v, o).type : '';
  if (kind !== 'points' && kind !== 'curves' && kind !== 'volume') return graph;
  if (kind === 'curves' && NODES[ns[v].type]?.peek) { // copies that lie on each other are shown as outlines (curves/nodes.js)
    return { ...graph, nodes: { ...ns, preview1: { type: 'curvepeek', x: 0, y: 0 }, preview0: { type: 'rasterize', x: 0, y: 0 } },
      wires: [...(graph.wires || []), { from: [v, o], to: ['preview1', 'curves'] }, { from: ['preview1', 'out'], to: ['preview0', 'curves'] }], view: 'preview0', viewOut: undefined };
  }
  return { ...graph, nodes: { ...ns, preview0: kind === 'volume' ? { type: ['cloud', 'smoke3d', 'volumedetail', 'pointstodensity', 'noise'].includes(ns[v].type) ? 'volumerender' : 'volumesurface', x: 0, y: 0 } : kind === 'curves' ? { type: 'rasterize', x: 0, y: 0 } : { type: 'renderpoints', x: 0, y: 0, params: { blend: 'add', gain: 0.6 } } },
    wires: [...(graph.wires || []), { from: [v, o], to: ['preview0', kind] }], view: 'preview0', viewOut: undefined };
}
// The same graph without its muted wires, also inside subnets; the same graph when nothing is muted.
const hasMuted = (g) => (g?.wires || []).some((w) => w.mute) || Object.values(g?.nodes || {}).some((n) => n?.type === 'subnet' && hasMuted(n.graph));
function unmuted(g) {
  if (!hasMuted(g)) return g;
  const nodes = Object.fromEntries(Object.entries(g.nodes || {}).map(([id, n]) => [id, n?.type === 'subnet' && hasMuted(n.graph) ? { ...n, graph: unmuted(n.graph) } : n]));
  return { ...g, nodes, wires: (g.wires || []).filter((w) => !w.mute) };
}
function build(graph, { listen = null, watch: watchClicks = false, previews = false, floor = false, meters = false, awake = null, level = 'high', clear = false, proxy = false, sight = { on: false }, jitter = false, rest = false, points = 1, skins = false, paired: pairs = true, shared: sharing = true, size = null } = {}, cuts = []) {
  // jitter: a render that shifts the picture by a part of a pixel for every sample (studio/render.js), so the pictures of
  // a motion blur are the samples of a smooth edge too. Only then a kernel reads U.renderJitter (x and y, in pixels). It
  // shifts the place the picture is asked at, so all that is worked out per pixel there moves with it; a held picture
  // (a Volume Surface, a Shade) is read there between its texels, so it moves the same way, a little softer.
  // rest: a page whose still pictures are made smooth (index.js): the same shift, but only while a picture rests; while it
  // plays the shift is 0 and the picture is the same to the last bit. Long chains stay shared at the pixel (below): what
  // they give is read at the texel nearest to the shifted place, so their own edges are averaged, not made finer.
  // temporal: the Output asks for anti-alias "temporal" (index.js shifts every picture it draws, core/smooth.js mixes them).
  const sinkAt = sinkOf(graph, NODES), temporal = !!sinkAt && graph?.nodes?.[sinkAt]?.params?.antialias === 'temporal';
  const J = jitter || rest || temporal ? ' + U.renderJitter.xy' : '';
  const woken = new Set(awake || []);
  const viewLive = graph?.viewLive; // the view camera of the studio, as live numbers (viewswitch.js): only the studio asks
  // An older graph: read it as today's, and leave the graph itself as it was given.
  if (graph && outdated(graph, LIBRARY)) { graph = structuredClone(graph); migrate(graph, LIBRARY); }
  // A muted wire (the Motion view) is left out, so the slider it went into has its own number again.
  if (graph) graph = unmuted(graph);
  // Subnets are folded away here: from this line on the graph is flat (subnet.js).
  const given = graph;
  if (graph && hasTopKnobs(graph)) graph = topKnobs(graph); // a comp by itself: its knobs at their defaults
  // A Cloth coarser, where the governor asks less of a device that cannot keep up (weblimits.js, and fewer below).
  const fewerCloth = hasFewerBefore(graph);
  graph = fewerBefore(graph, points);
  // Coarser skins of the Fluid Surfaces, where the governor asks it (weblimits.js); fine: whether there are any to make so.
  const fineSkins = hasFineSkins(graph);
  if (skins) graph = coarserSkins(graph);
  if (graph && hasSubnets(graph, LIBRARY)) graph = flatten(graph, LIBRARY);
  graph = resolveCompEvents(graph); // (the event outputs of a Comp node: project.js)
  graph = resolveBakes(graph, level); // (a Volume to Mesh with "output" live, baked or auto, and a Model baked: modelbake.js)
  // A Model in cm: every number inside it as its node takes it on this canvas (modelcm.js). size: [W, H] in CSS pixels of
  // the canvas it is built for (the page that mounts it knows), else the format of the Output, else 1280 x 720.
  if (graph?.models?.some((m) => m.space === 'cm')) {
    const out = Object.values(given?.nodes || {}).find((n) => n?.type === 'output'), f = (size?.[0] > 0 && size?.[1] > 0 ? size : null) || (out && formatOf(out)?.split('x').map(Number)) || [1280, 720];
    graph = toCanvas(graph, LIBRARY, f[0], f[1]);
  }
  // A library node that stands for an engine of the round of 25 December becomes that engine first (fronts.js EARLY).
  graph = resolveFronts(graph, LIBRARY, inferTypes, true);
  // An Onset on a plain number remembers; on sound it does not (audio.js).
  // (First: what stands in a block that a Layout has more than once gets a copy for each.)
  graph = resolveRepeats(graph, NODES, paramsOf);
  // The seed of the project moves every seed in it (vary.js).
  graph = withSeed(graph, paramsOf);
  graph = resolveOnsets(graph);
  // What lies in front of a wire with a delay gets a twin that runs behind.
  graph = resolveDelays(graph, NODES);
  // A Volume Combine with more than two volumes becomes a chain of twos (volume.js).
  graph = resolveCombines(graph);
  // What a surface wire carries into a Shade becomes plain wires into that Shade (before the cameras, which follow those).
  graph = resolveSurfaces(graph, LIBRARY, inferTypes, clear);
  // What a cells wire carries becomes plain wires as well.
  graph = resolveCells(graph, LIBRARY);
  // The reader that shows a node of points or a volume looks through the camera of the project too: so it is there
  // before the cameras are folded in (without a project camera it is put in later, as it always was).
  if (graph?.view && isCamera(graph.nodes?.[graph.camera])) { try { graph = withPreview(graph, inferTypes(graph, LIBRARY)); } catch { /* a graph that does not type yet: the later pass tells */ } }
  // A Camera apart from the points becomes the older Camera in front of its Render Points.
  graph = resolveCameras(floor ? askFloor(graph) : graph);
  if (viewLive) graph = viewSwitch(graph, viewLive);
  // A Render Points whose "motion" is read remembers where its points were.
  graph = resolvePaint(resolveMotion(graph));
  // A Shade with "secondary" on cached gets the world of its secondary rays in a box of cells.
  graph = resolveWorldCache(graph, level);
  // The rays of a matte mirror get their memory.
  graph = resolveLightMemory(graph, level, NODES);
  graph = resolveLampSum(graph, level);
  graph = resolveRenderDenoise(graph, level);
  // The light that glass bends together gets its map.
  graph = resolveCaustics(graph);
  // The smoke between the lamps and a Shade gets a map per lamp.
  graph = resolveSmokeMap(graph);
  graph = resolveFogMap(graph, level);
  // A panorama that is a lamp too gets its map.
  graph = resolveAroundLight(graph);
  if (floor) graph = layFloor(graph, LIBRARY, inferTypes);
  // A Shade with a Fog behind it gets the air of that Fog, for what it mirrors.
  graph = resolveFogAir(graph);
  // The lamps of every Light that reaches a reader (a Light Cast) become plain wires into that reader.
  graph = resolveLights(graph);
  // Points that cast shadows get a map of what the first lamp sees of them.
  graph = resolvePointShadows(graph);
  // Lines in the light of a Shade are drawn once more, lit.
  graph = resolveLines(graph);
  // The distance of a Rasterize is a Mono to SDF behind it.
  graph = resolveDistances(graph);
  // A mask into an Extrude gets its distance worked out.
  graph = resolveExtrudes(graph, (g) => inferTypes(g, LIBRARY));
  // The height of a Volume Displace is kept, and softened, before a ray looks at it.
  graph = resolveHeights(graph);
  // What a Volume Pillars reads is kept once per cell.
  graph = resolvePillars(graph);
  // A Wave that is simulated takes the seed and the cost of its Distance, and remembers its surface.
  graph = resolveRipples(graph);
  // A Distance with the method "fast" holds its result instead of remembering one.
  graph = resolveArrivals(graph);
  // A Blend Space whose points can move while it runs.
  graph = resolvePointers(resolveSpaces(graph));
  // A Director into the "state" of a Text: worked out on the page (states.js).
  graph = resolveTextStates(graph, NODES);
  // A wire that says which arrangement a Layout has.
  graph = resolveLayouts(graph);
  // The scenes a Menu can go to, while the wires that say so are still there.
  graph = resolveMenus(graph);
  // The number that says how far a Style Mode is.
  graph = resolveModes(graph);
  // Where what a Director reads comes from (the same two ways); before the Scenes, whose "pick" it may give.
  graph = resolveDirectors(graph, NODES);
  // An Event Out that a Page In of the project listens to: what it counts, step by step (event.js).
  graph = resolveHeard(graph, listen);
  // The clicks the studio watches on their way into a Counter or a Toggle (only when it asks: event.js).
  if (watchClicks) graph = resolveWatch(graph, NODES);
  // The numbers a Text writes: out of the graph, and either plain code or one that is written down as well.
  graph = resolveSays(graph);
  // The number on "pick" of a Scenes: one the runtime has, or one that is written down and read back.
  graph = resolveScenes(graph);
  // A choice with keys: a version of its node for every word the keys use.
  graph = withChoices(graph, NODES, (message, id) => Object.assign(new Error(message), { nodes: [id] }));
  // A node that stands for several: the one that does the work (fronts.js).
  graph = resolveFronts(graph, LIBRARY, inferTypes);
  // Past the "live" bound of a parameter: at that bound on the Web target and in a proxy (live.js).
  const pastLive = resolveLive(graph, NODES, { level, proxy });
  graph = pastLive.graph;
  // The heaviest choices no higher than the Web target can carry (weblimits.js).
  graph = resolveWeb(graph, level);
  // Points by the target: as many as that can carry.
  graph = resolveGrains(graph, level);
  // Fewer points, where the governor asks it of a device that cannot keep up (index.js, weblimits.js); fewer: whether it can.
  const fewer = fewerCloth || hasFewer(graph);
  graph = fewerPoints(graph, points);
  // A Volume Detail right behind a Smoke 3D leaves out its noise far from the smoke (the same picture, sooner; after every
  // change to the resolution of the smoke above, which it counts on).
  graph = resolveDetailSkip(graph);
  // "keep input" on a Slope or an Edge Detect: a Cache in front of it (off by default, so an older graph is untouched).
  graph = keptInputs(graph);
  let types = inferTypes(graph, LIBRARY);
  // Displaying a node that gives points: they are no picture, so a Render Points of the
  // moment is put behind it (it is not in the graph, and goes when the display goes). Curves get a Rasterize.
  {
    const shown = withPreview(graph, types);
    if (shown !== graph) { graph = shown; types = inferTypes(graph, LIBRARY); }
  }
  if (cuts.length) {
    graph = { ...graph, nodes: { ...graph.nodes }, wires: [...graph.wires] };
    for (const [id, out] of cuts) {
      const keep = `${id}_keep_${out}`, n = graph.nodes[id];
      graph.wires = [...graph.wires.map((w) => (w.from[0] === id && w.from[1] === out ? { ...w, from: [keep, 'out'] } : w)), { from: [id, out], to: [keep, 'source'] }];
      graph.nodes[keep] = { type: 'keep', x: n.x || 0, y: n.y || 0, owner: n.like || n.owner || id };
    }
    types = inferTypes(graph, LIBRARY);
  }
  const nodes = graph?.nodes || {};
  const wired = new Map(); // 'node.input' -> [node, output]
  const unwired = new Set(); // 'node.slider' with a wire that the slider does not take (it is no port: tools/whenport.mjs)
  const ranged = new Map(); // 'node.p:param' -> [from, to]: what 0 and 1 on the wire become on the slider
  const added = new Set(); // 'node.p:param' of a wire that adds to the slider (wire.add) instead of taking its place
  for (const w of graph?.wires || []) { wired.set(w.to[0] + '.' + w.to[1], w.from); if (w.range) ranged.set(w.to[0] + '.' + w.to[1], w.range); if (w.add) added.add(w.to[0] + '.' + w.to[1]); }
  // A wire into the name of a slider without "p:" goes nowhere: say so, once, instead of dropping it unseen.
  for (const w of graph?.wires || []) {
    const d = NODES[nodes[w.to[0]]?.type], k = w.to[1];
    if (d?.params && Object.hasOwn(d.params, k) && !(d.in || []).some((i) => i.name === k) && !nodes[w.from[0]]?.owner && !warned.has(w.to[0] + '.' + k)) { // (not a wire the build made itself, such as the path of blurred points)
      warned.add(w.to[0] + '.' + k);
      console.warn(`bbops live: the wire into "${k}" of ${d.title} (${w.to[0]}) does nothing: a wire into a slider goes into "${PORT}${k}"`);
    }
  }
  // A Trail that reads a Render Type reads its letters with the way they went since the step before (nodes.js, sweeping).
  const swept = new Set();
  for (const [key, from] of wired) {
    const to = nodes[key.slice(0, key.indexOf('.'))], of = nodes[from[0]];
    if (!key.endsWith('.source') || to?.type !== 'trail' || to.bypass || of?.type !== 'rendertype' || of.bypass || of.versions || (from[1] !== 'out' && from[1] !== 'mask') || (of.params?.vary ?? 'off') !== 'off') continue;
    swept.add(from[0]);
    wired.set(key, [from[0], from[1] === 'out' ? 'swept' : 'sweptmask']);
  }
  const title = (id) => NODES[nodes[id]?.type]?.title || id;
  // An error that says which nodes caused it (ids of the flat graph), so the
  // editor can point at them.
  const fail = (message, ...ids) => Object.assign(new Error(message), { nodes: [...new Set(ids.flat().filter((x) => x && nodes[x]).map((x) => nodes[x].like || x))] });
  const makes = new Map(); // function name -> the node it is made for
  const clocks = new Set(); // twins that read their own clock (delay.js)
  // The name of a slider in the running graph. A twin only has those with keys: the others are the sliders of its node.
  // The copies of a picture or a film in a repeated block show the one there is (layout.js), so its size is that one's.
  const FILE = { image: [], camerain: ['facing', 'size'], filmin: ['src', 'start', 'speed', 'end'] };
  const sameFile = (id) => { const n = nodes[id], m = nodes[n.copyOf]; return m && FILE[n.type]?.every((k) => JSON.stringify([n.params?.[k], n.keys?.[k]]) === JSON.stringify([m.params?.[k], m.keys?.[k]])) ? n.copyOf : id; };
  const nameOf = (id, k) => ((k === 'iw' || k === 'ih') && sameFile(id) !== id ? `${sameFile(id)}_${k}` : `${nodes[id].twin && !nodes[id].keys?.[k] ? nodes[id].twin : id}_${k}`);

  const fns = new Map();     // name -> { text, deps, reads, libs }, in the order kernels need them
  const stack = [], busy = new Set();
  // A graph with a node of the SOP layer (sop.js) has the wide struct of a triangle (face, edge, group, colours per corner);
  // every other graph keeps the struct as it was, and with it its kernel text.
  const sopGraph = Object.values(nodes).some((n) => NODES[n?.type]?.sop) || (graph?.wires || []).some((w) => w.from?.[1] === 'mesh' && (nodes[w.from[0]]?.type === 'shape3d' || nodes[w.from[0]]?.type === 'extrude'));
  // The bits of the named groups of the SOP layer (sop.js), and those the studio asks to see tinted (graph.tint: a name or a number).
  // (graph.groupLook: the points of a Mesh to Points are inspected, by group name: runtime/src/studio.js)
  const groupBits = sopGraph ? groupTable(nodes, NODES, !!graph?.meshLook || !!graph?.groupLook) : new Map();
  const tintBits = !sopGraph || graph?.tint == null ? 0 : typeof graph.tint === 'number' ? (graph.tint >= 1 && graph.tint <= 32 ? 2 ** (Math.round(graph.tint) - 1) : 0) : groupBits.has(String(graph.tint)) ? 2 ** (groupBits.get(String(graph.tint)) - 1) : 0;
  const used = new Set();    // nodes that take part
  // A parameter with "when" only exists while a choice of its node has one of the named values.
  // One that "wakes" only exists once the graph says something about it: a value of its own, keys, or a wire.
  // One with "points" only exists while Points are wired into its Adjust node (perpoint.js).
  // One with "asked" only exists once something reads the points of its Text.
  // One that wakes: 'use' always has its place; whether the kernel uses it goes by the same.
  // … or when the studio asks for it (awake): its slider was touched, or one that belongs to it ("together" in nodes.js).
  const speaks = (id, k) => nodes[id].params?.[k] !== undefined || (woken.size > 0 && woken.has(`${nodes[id].twin || id}_${k}`)) || !!nodes[id].keys?.[k]?.length || wired.has(id + '.' + PORT + k) || wired.has(id + '.' + EACH + k);
  // One that is "plain" is for the plain code alone (curves/run.js). One with "outs" only exists while something reads one of those outputs; one with "volume" never does here (fronts.js).
  // (With previews every output can be read by the probe of the studio, so they all have their numbers.)
  const read = (id, outs) => previews || outs.some((o) => (graph.wires || []).some((w) => w.from[0] === id && w.from[1] === o) || (graph.view === id && graph.viewOut === o));
  // One with "wired" only exists while something is wired into that input.
  // … and one with "without" only while nothing is.
  // One with "onLine" only exists while a line of its Layout begins with it.
  const says = (id, word) => new RegExp(`^\\s*${word}\\s`, 'im').test(param(id)('rows') + '\n' + param(id)('tall') + '\n' + tabletOf(id));
  // The arrangement of a Layout for a tablet, or '' (most have none: then nothing of it is in what is made).
  const tabletOf = (id) => String(param(id)('tablet') ?? '').trim();
  const exists = (id, p, k) => (!p.points || perPoint(id)) && (!p.wired || wired.has(id + '.' + p.wired)) && (!p.without || !wired.has(id + '.' + p.without)) && !p.volume && !p.onType && (!p.outs || read(id, p.outs)) && (!p.fromOut || (graph.wires || []).some((w) => w.from[0] === id && w.from[1] === p.fromOut)) && (!p.asked || lettered.includes(id)) && !p.plain && (!p.placed || !!(nodes[id].params?.in)) && (p.block === undefined || p.block < blockList(param(id)('rows'), param(id)('tall')).length) && (!p.only || p.only(param(id))) && (!p.onLine || says(id, p.onLine)) && (nodes[id].versions ? nodes[id].versions.some((v) => exists(v, p, k)) : true) && (!p.wakes || p.wakes === 'use' || speaks(id, k) || (!!p.woken && speaks(id, p.woken))) && (!p.when || !!nodes[id].versions || +nodes[id].params?.livekind > 0 || Object.entries(p.when).every(([ch, vals]) => vals.includes(String(nodes[id].params?.[ch] ?? NODES[nodes[id].type].params[ch].v))));
  const solvers = [];        // nodes with a grid, as they are found: with memory (state) or holding a result (hold)
  const held = new Map();    // grid of a node that holds its result -> its scale
  const atlases = new Map(); // grid that stores a volume as slices -> { n, cols, depth } (volume.js)
  const gives = new Map();   // function that reads the grid of a node -> that node
  const images = [];         // Image nodes that take part: the first reads the texture "image", every other one its own "pic_<id>"
  const texts = [];          // Text nodes that take part: each gets a channel of the text mask
  const models = [];         // Live Depth nodes and trackers that take part: a model fills a grid of each between two frames (core/depths.js, core/trackers.js)
  const films = [];          // Film In and Camera In nodes that take part: each has a texture the runtime fills (core/films.js)
  const audios = [], columns = [], spectra = []; // Audio In nodes that take part, and the columns of the grid "audio" (graph/audio.js, core/audio.js)
  const caches = new Map();  // Cache In nodes that take part -> how many points each
  const outlines = new Set(); // Shape 3D nodes on "outline" (outline.js, core/outlines.js)
  const paints = new Set(); // Shape 3D nodes with paint (partpaint.js, core/paints.js)
  const poses = new Set(); // Pose nodes (pose.js, core/paints.js)
  const sculpts = new Map(); // Sculpt nodes that take part -> how many dabs at most (sculpt.js, core/sculpts.js)
  const trimeshes = new Map(); // Mesh In nodes whose triangles are read (the wire "mesh") -> how many triangles their grid holds (core/meshtris.js)
  const cookGrids = new Map(); // cooked mesh nodes (cook.js) whose triangles the GPU reads -> how many their grid holds (core/cookgeo.js)
  const areas = new Set();      // … of which the area of the triangles is read too (Scatter on Surface)
  const glowing = new Set();    // … and the parts that glow (Glow Lamps, meshglow.js)
  const bvhs = new Set();       // … and the tree of boxes over the triangles ("rays" on triangles, core/meshbvh.js)
  const meshes = new Map();  // Mesh In nodes that take part -> how many cells each way: the runtime fills a grid of each with its model (core/meshes.js)
  const comps = [];          // Comp nodes that take part: the runtime works their comp out and lends its picture (instances.js)
  // A Director wired into the "state" of a Comp node: its states go to the states of the comp with the same name.
  const compStateOf = (id) => {
    const from = nodes[id].says?.state?.from, src = from && nodes[from[0]], names = paramsOf(nodes[id]).state?.names;
    const link = src?.type === 'director' && from[1] === 'state' && names ? linkNames(directorNames(src, NODES), names) : null;
    return link ? { stateLink: link } : {};
  };
  const lettered = [];       // Text nodes whose points are asked for: each gets a grid the runtime fills (letters.js)
  const typed = [];          // … of those, the ones whose letters a Render Type draws: the runtime uploads them as a picture (type.js)
  const onPage = () => { const own = new Set([...texts, ...lettered]); return [...own, ...Object.keys(nodes).filter((id) => nodes[id].type === 'text' && nodes[id].copyOf && texts.includes(nodes[id].copyOf) && !own.has(id))]; }; // every Text that is there
  const walks = [];          // Point Walk nodes: the runtime works their ways out and uploads them (walkplan.js)
  const orders = [];         // Point Sort and Point Match nodes: the runtime works out their rows and uploads them (orderplan.js)
  const followers = [];      // Follow Curve nodes: the runtime uploads the curves as corners with times (curves/ways.js)
  const becomes = [];        // Point Blend nodes whose letters become those of another Text: [node, that Text]; the runtime says which letter is which
  const alphabets = new Map(); // the letters a Letter Swap brings along -> where they begin in the list of all of them
  const hits = [];             // Curve Hit nodes of which a kernel reads a number: the runtime fills it in
  const sheets = [], feeds = []; // Rasterize and Curves to Points nodes that take part: the runtime uploads what they read
  const pictured = []; // HTML nodes whose "look" is read (html.js draws and uploads it)
  // Keys nodes that count on a wire: node -> the place of its track in the table the runtime uploads (tracks.js).
  const tables = new Map();
  for (const [id, n] of Object.entries(nodes)) if (NODES[n.type]?.table && wired.has(id + '.time') && !n.bypass) {
    if ((n.keys?.[NODES[n.type].table]?.length || 0) > MOST_KEYS) throw fail(`${title(id)}: at most ${MOST_KEYS} keys when a wire goes into "time"`, id);
    tables.set(id, tables.size);
  }
  const grid = (id) => 'g_' + id;
  const traces = (id) => !!NODES[nodes[id].type].traces; // a Trace: its picture goes to plain code, that makes curves of it (core/traces.js)
  const trackSide = (id) => (traces(id) ? TRACE_SIDE[param(id)('detail')] : NODES[nodes[id].type].tracks ? (pixels(id) ? PIX_SIDE : TRACK_SIDE)[param(id)('quality')] : 0); // of the picture a tracker looks at
  const pixels = (id) => ['point', 'blob'].includes(NODES[nodes[id].type].tracks); // a tracker without a model (pixeltrackers.js)
  const now = () => stack[stack.length - 1];
  // From one type to another, as kernel text around an expression.
  const convert = (expr, from, to) => {
    const fn = CONVERT[(from === 'value' ? 'mono' : from) + '>' + to];
    if (!fn) return expr;
    now().libs.add('convert');
    return `${fn}(${expr})`;
  };
  // Is something wired to this output of a node, or is it displayed? (onAsk in nodes.js)
  // A number that lives on the page and is in the kernels too: the colour of a Text whose "ink" is read (that output draws in it).
  const inKernel = (id, k) => nodes[id]?.type === 'text' && k === 'colour' && isAsked(id, 'ink');
  const isAsked = (id, out) => (graph.wires || []).some((w) => w.from[0] === id && w.from[1] === out) || (graph.view === id && graph.viewOut === out);
  const scaleOf = (id) => NODES[nodes[id].type].hold?.scale(context(id)) || 1;
  // The passes of a node that holds its result: a list, or (Glow) a choice of the node decides how many.
  const stepsOf = (id) => { const s = NODES[nodes[id].type].hold.steps; return typeof s === 'function' ? s(context(id)) : s; };
  // A node with memory that keeps several grids and fills them one after the other in every step (Smoke 3D): a list of
  // { to: which grid, size, atlas, body, repeat: in the rounds of the quality (true) or in a part of them (a number), prec }. Steps may share a grid.
  // Without a size the grid covers the canvas, at the scale of the node (Wet Paint): the body then has p. times: how many rounds,
  // whatever the quality. A step with splat and frag draws points, as in a hold.
  const sizeOf = (id) => { const s = NODES[nodes[id].type].state.size; return typeof s === 'function' ? s(context(id)) : s; }; // of a grid with a size of its own
  const passesOf = (id) => { const s = NODES[nodes[id].type].state?.steps; return s ? s(context(id)) : null; }; // (null from steps: the node keeps one grid, with its step; a Time Filter that is no spring)
  const gridOf = (id, st) => grid(id) + (st.to ? '_' + st.to : '');
  const holdWide = (id) => { for (const st of passesOf(id) || []) if (!st.size && !st.plain) held.set(gridOf(id, st), stateScale(id)); }; // its grids that cover the canvas (plain: read as the grid of a single step would be, Distance and Pressure 2D)
  const pools = new Map();   // grids that are a part of a pool of points -> the parts that pool has, and how wide it is

  // ------------------------------------------------ what a point carries
  // The four numbers of its own (a, b, c, d) get a name from the node that writes them
  // (names: (get) => ['hover', …], or { name, slot } for a fixed place; keep: a name after it stays off that place). The names travel
  // along the points wire; this table only exists while building. A name that is a, b, c
  // or d is that number itself, so older graphs read what they always read.
  const param = (id) => (k) => nodes[id].params?.[k] ?? (isCodeSlot(nodes[id].type, k) ? codeParams(nodes[id], NODES[nodes[id].type].params, CODED[nodes[id].type])[k]?.v : undefined) ?? NODES[nodes[id].type].params[k]?.v; // (a slider a code names starts where its code says)
  // An Adjust node with Points wired in works on one number of every point (perpoint.js).
  const perPoint = (id) => { const d = NODES[nodes[id]?.type]; return !!d?.perPoint && types.into(id, d.in[0].name)?.type === 'points'; };
  const isNull = (id) => nodes[id]?.type === 'null'; // it hands on whatever comes in, points too (the ports of a subnet are Nulls)
  const pointsIn = (id) => (NODES[nodes[id].type].in || []).find((i) => i.type === 'points' && !i.aside)?.name ?? (perPoint(id) ? NODES[nodes[id].type].in[0].name : isNull(id) && ['points', 'mesh'].includes(types.into(id, 'source')?.type) ? 'source' : undefined) // (a mesh too: the port "mesh" of a Model is a Null, and what draws it counts its triangles through it);
  const named = new Map();
  const namesOf = (id, seen = new Set()) => {
    if (named.has(id)) return named.get(id);
    const node = nodes[id], def = node && NODES[node.type];
    if (!def || seen.has(id)) return {};
    seen.add(id);
    const from = pointsIn(id) && wired.get(id + '.' + pointsIn(id));
    const map = { ...(from ? namesOf(from[0], seen) : {}) };
    if (!node.bypass && def.names) for (const w of def.names(param(id), (k) => speaks(id, k))) {
      const name = String(w?.name ?? w ?? '').trim(), fixed = w?.slot || (SLOTS.includes(name) ? name : null);
      if (!name || (map[name] && !fixed)) continue;
      if (fixed) { for (const k of Object.keys(map)) if (map[k] === fixed) delete map[k]; if (name !== fixed || w.keep) map[name] = fixed; continue; }
      const free = SLOTS.find((sl) => !Object.values(map).includes(sl));
      if (!free) throw fail(`${title(id)}: a point carries four numbers of its own, and "${name}" would be the fifth (there are: ${Object.keys(map).join(', ')})`, id);
      map[name] = free;
    }
    named.set(id, map);
    return map;
  };
  // The number of a point that goes by a name on the points of a node: 'a', 'b', 'c' or 'd'.
  const slotOf = (id, name, map = namesOf(id)) => {
    const n = String(name ?? '').trim();
    if (map[n]) return map[n];
    if (SLOTS.includes(n)) return n;
    if (BESIDE.includes(n) && besideOf(id, new Set(), true)) throw fail(`${title(id)}: a point only keeps the "${n}" of its letter while it is the same row: set "number" of the Points Begin to "as source"`, id);
    throw fail(`${title(id)}: these points carry no number called "${n}"` + (Object.keys(map).length ? ` (there are: ${Object.keys(map).join(', ')}, and a, b, c, d)` : ' (use a, b, c or d, or give one a name with a Point Attribute)') + writers(NODES, n), id);
  };
  // Do the points of a node have the rows of the points that come in (a Points Begin with its number "as source")?
  const follows = (id) => !!NODES[nodes[id].type].follows?.(param(id));
  // The Text whose letters the points of a node still are, row for row: its table is read through the row number.
  // anyway: also behind a node that gives them other rows.
  const besideOf = (id, seen = new Set(), anyway = false) => {
    const node = nodes[id], def = node && NODES[node.type];
    if (!def || seen.has(id)) return null;
    seen.add(id);
    if (def.letters) return node.bypass ? null : id;
    if (def.count && !node.bypass && !follows(id) && !(anyway && def.begin)) return null;
    const from = pointsIn(id) && wired.get(id + '.' + pointsIn(id));
    return from ? besideOf(from[0], seen, anyway) : null;
  };
  // The row in that table as kernel text, for a point that stands in row i behind a node: back through every Point Sort
  // and Point Match on the way. rowsTo: those nodes, the nearest first.
  const rowsTo = (id) => {
    const list = [], seen = new Set();
    for (let at = id; at && nodes[at] && !seen.has(at) && !(NODES[nodes[at].type].letters && !nodes[at].bypass); at = pointsIn(at) && wired.get(at + '.' + pointsIn(at))?.[0]) { seen.add(at); if (sorts(at)) list.push(at); }
    return list;
  };
  const sorts = (id) => !!NODES[nodes[id].type].reorders && !nodes[id].bypass && rowsIn(id) !== null;
  const letterRow = (id, i) => rowsTo(id).reduce((e, o) => `${rowFn(o)}(${e})`, i);
  const rowFn = (id) => call(emit(`n_${id}_row`, 'i: u32', 'u32', () => NODES[nodes[id].type].rowOf(context(id))));
  // … and back: in which row (an i32, below 0 for none) the letter k stands.
  const rowBack = (id, k) => rowsTo(id).reverse().reduce((e, o) => `${call(emit(`n_${o}_back`, 'i: i32', 'i32', () => NODES[nodes[o].type].rowBack(context(o))))}(${e})`, k);
  // The input that says how many points a node gives; null: a Point Match that does not know yet who goes.
  const rowsIn = (id) => { const other = NODES[nodes[id].type].rowsFrom; return other ? (wired.has(id + '.' + other) ? other : null) : pointsIn(id); };
  // What the processor knows of some points before a kernel runs: the letters of a Text, the points on curves, a pattern
  // (or null). Where they are set out: a node that moves them changes nothing about it.
  const knownOf = (id, out) => {
    for (const seen = new Set(); id && nodes[id] && !seen.has(id);) {
      seen.add(id);
      const n = nodes[id], def = NODES[n.type];
      if (def.letters) return n.bypass ? null : { text: id, names: BESIDE };
      if (n.type === 'table') return { table: id, foot: out === 'axis', names: NODES.table.names(param(id)) };
      if (def.tracks && pixels(id) && !n.bypass) return { track: id, names: def.tracks === 'blob' ? ['id', 'width', 'height', 'seen', 'area', 'age', 'speed'] : ['id', 'seen', 'age', 'speed'] };
      if (n.type === 'layout') return n.bypass ? null : { layout: id, pick: pickedOf(param(id)), names: ['width', 'height'] };
      if (n.type === 'curvestopoints') return { curves: id, names: ['along', 'path'] };
      if (n.type === 'pattern' || n.type === 'pattern3d') return { pattern: id, kind: n.type, shape: param(id)('pattern'), names: [], sliders: Object.keys(def.params).filter((k) => typeof def.params[k].v === 'number') };
      if (sorts(id)) { const from = wired.get(id + '.points'), src = from && knownOf(...from); return src && { order: id, names: src.names, text: undefined, of: src }; }
      if (def.count && !n.bypass && !follows(id)) return null;
      [id, out] = (pointsIn(id) && wired.get(id + '.' + pointsIn(id))) || [];
    }
    return null;
  };
  // The runtime asks for these points: they take part, also when no kernel reads them.
  const takeKnown = (known) => {
    for (let q = known; q; q = q.of) {
      if (q.text) { used.add(q.text); if (!lettered.includes(q.text)) lettered.push(q.text); }
      if (q.curves) { used.add(q.curves); if (!feeds.includes(q.curves)) feeds.push(q.curves); }
      if (q.table) { used.add(q.table); if (!feeds.includes(q.table)) feeds.push(q.table); }
      if (q.pattern || q.layout) used.add(q.pattern || q.layout);
      if (q.track) { used.add(q.track); if (!models.includes(q.track)) models.push(q.track); }
      if (q.order && !orders.includes(q.order)) { used.add(q.order); takeOrder(q.order); }
    }
  };
  const takeOrder = (id) => {
    if (orders.includes(id)) return;
    const def = NODES[nodes[id].type], [side, name] = def.needs(param(id)), both = side === 'both', ends = ['points', ...(both ? ['who'] : [])].map((k) => [k, wired.get(id + '.' + k)]).filter(([, from]) => from);
    if (inBlock(id)) throw fail(`${title(id)}: inside a block every point has to stay in its row: put it in front of the Points Begin, or behind the Points End`, id);
    if (side) for (const [k, from] of ends) {
      const known = knownOf(...from), end = k === 'who' ? ' behind "who goes"' : '';
      if (!known) throw fail(`${title(id)}: for this it has to know the points${end} before the picture is made: use those of a Text, a Point Pattern or a Curves to Points, or choose another order`, id);
      if (name === 'text') { if (!known.names.includes('word')) throw fail(`${title(id)}: "same letter" needs the points of a Text on both sides`, id); }
      else if (name !== undefined && !known.names.includes(String(name).trim())) throw fail(`${title(id)}: the points${end} have no number "${name}" that is known before the picture is made` + (known.names.length ? ` (there are: ${known.names.join(', ')})` : ''), id);
      takeKnown(known);
    }
    used.add(id);
    if (!orders.includes(id)) orders.push(id);
  };
  // The Grid Routes a curve comes from: what they have to know of their points, all the way up.
  const routes = [];
  const takeRoutes = (id, seen = new Set()) => {
    if (!id || !nodes[id] || seen.has(id)) return;
    seen.add(id);
    const def = NODES[nodes[id].type];
    if (def?.asks && !nodes[id].bypass && !routes.includes(id)) { // (a node that asks where points are: Grid Route, Points to Curves)
      const ends = def.asks.map((k) => [k, wired.get(id + '.' + k)]).filter(([, from]) => from).map(([k, from]) => [k, knownOf(...from)]);
      if (!ends.length && def.asksMaybe) return void ways();
      for (const [k, known] of ends) if (!known) throw fail(`${title(id)}: it has to know the points in "${k}" before the picture is made: use those of a Text, a Point Pattern or a Curves to Points, or a Table`, id);
      routes.push(id); used.add(id);
      for (const [, known] of ends) takeKnown(known);
    }
    ways();
    function ways() { for (const i of def?.in || []) if (i.type === 'curves' || nodes[id].type === 'null') takeRoutes(wired.get(id + '.' + i.name)?.[0], seen); }
  };
  // A number from that table as kernel text, or null when a point carries a number of that name itself (or there is no table).
  const besideText = (id, name) => {
    const n = String(name ?? '').trim(), from = wired.get(id + '.' + pointsIn(id)), k = BESIDE.indexOf(n);
    const text = k >= 0 && from && !namesOf(from[0])[n] && besideOf(from[0]);
    if (!text) return null;
    return `${call(emit(`n_${text}_beside`, 'i: u32', 'vec4f', () => NODES[nodes[text].type].letters.beside(context(text))))}(${letterRow(from[0], 'i')}).${'xyzw'[k]}`;
  };
  // The same on the points that come in, for a node that may write over the number it reads.
  const slotInto = (id, name) => { const from = wired.get(id + '.' + pointsIn(id)); return slotOf(id, name, from ? namesOf(from[0]) : {}); };
  // Do points from a Splat In come into this node (through any input for points, from however far upstream)?
  const fromSplats = (id) => {
    const seen = new Set(), look = (key) => {
      const at = wired.get(key)?.[0], n = nodes[at], d = n && NODES[n.type];
      if (!d || seen.has(at)) return false;
      seen.add(at);
      if ((n.type === 'splatin' || d.splats) && !n.bypass) return true;
      return (d.in || []).some((i) => (i.type === 'points' || n.type === 'null') && look(at + '.' + i.name));
    };
    return (NODES[nodes[id]?.type]?.in || []).some((i) => i.type === 'points' && look(id + '.' + i.name));
  };
  // The extra rows of a pool: a Points End keeps the normal (with c) or home (with d) only
  // when a node after its Begin or after itself reads them (reads: (get, wired) => ['nrm', 'home', a name]).
  const partsMemo = new Map();
  const partsOf = (end) => {
    if (partsMemo.has(end)) return partsMemo.get(end);
    const begin = Object.keys(nodes).find((k) => nodes[k].block === end && NODES[nodes[k].type]?.begin);
    const seen = new Set([end, ...(begin ? [begin] : [])]); let at = [...seen];
    while (at.length) {
      const next = [];
      for (const w of graph?.wires || []) if (at.includes(w.from[0]) && !seen.has(w.to[0]) && nodes[w.to[0]] && NODES[nodes[w.to[0]].type]
        && types.out(w.from[0], w.from[1]).type === 'points') { seen.add(w.to[0]); next.push(w.to[0]); }
      at = next;
    }
    // Where the normals of the block itself still go: everywhere, but not past a Point Normal behind the End.
    const asThey = new Set(seen), behind = new Set([end]), own = new Set([end]);
    for (const [into, stop] of [[behind, false], [own, true]]) for (const at of into) for (const w of graph?.wires || []) if (w.from[0] === at && seen.has(w.to[0]) && w.to[0] !== end && !(stop && nodes[w.to[0]].type === 'pointnormal' && !nodes[w.to[0]].bypass)) into.add(w.to[0]);
    for (const id of behind) if (!own.has(id)) asThey.delete(id);
    const need = new Set();
    for (const id of seen) {
      const def = NODES[nodes[id].type];
      const each = nodes[id].params?.[STATE_BY] === 'name' ? [nodes[id].params[STATE_NAME] ?? 't'] : [];
      if (each.length) each.push(moveOf(each[0]));
      if (nodes[id].bypass || !(def.reads || def.lends || each.length) || id === begin) continue; // a Begin reads the normal of its source, not of its own block
      // (what the Point Values in the picture at every point ask for)
      const asks = (def.lends || []).flatMap((input) => lentTo(id, input)).filter((k) => param(k)('by') === 'name').map((k) => param(k)('name'));
      for (const r of [...(def.reads?.(param(id), (name) => wired.has(id + '.' + name), (k) => speaks(id, k)) || []), ...each, ...asks]) {
        if (r === 'nrm' && !asThey.has(id)) continue; // (a Point Normal behind the block gives them another)
        if (r === 'nrm' || r === 'home') { need.add(r); continue; }
        let sl = null; try { sl = (perPoint(id) ? slotInto : slotOf)(id, r); } catch { /* the node itself says so when it is built */ }
        if (sl) need.add(sl);
      }
    }
    const splats = fromSplats(end) || (begin && fromSplats(begin));
    const ks = [0, 1, 2, 3, ...(need.has('nrm') || need.has('c') ? [4] : []), ...(need.has('home') || need.has('d') ? [5] : []), ...(splats ? [6, 7] : []), ...(splats && splatAngles(level) ? [8, 9] : [])];
    partsMemo.set(end, ks);
    return ks;
  };
  // The Points End that steps what a node works on: the first one downstream.
  const stepOf = (id) => {
    const seen = new Set([id]); let at = [id];
    while (at.length) {
      const next = [];
      for (const w of graph?.wires || []) if (at.includes(w.from[0]) && !seen.has(w.to[0])) {
        const d = NODES[nodes[w.to[0]]?.type];
        if (d?.pool && !nodes[w.to[0]].bypass) return w.to[0];
        seen.add(w.to[0]); next.push(w.to[0]);
      }
      at = next;
    }
    return null;
  };
  // Does this node work on the points of a block while it runs (between its Begin and its End)?
  // How wide the grids of a pool are: as many points as its Begin has room for.
  const wideOf = (end) => { const b = bornOf(end).begin; return (b && POOL_ROOM[param(b)('points')]) || 256; };
  const inBlock = (id) => {
    const end = stepOf(id), begin = end && bornOf(end).begin, seen = new Set();
    for (let at = id; begin && at && nodes[at] && !seen.has(at); at = pointsIn(at) && wired.get(at + '.' + pointsIn(at))?.[0]) { if (at === begin) return true; seen.add(at); }
    return false;
  };
  // How the points of a block are born and die, for its Begin and its End: "waits" when a point can wait
  // for its birth in another way than by its first delay (a rate, a mask, a Point Kill inside the block).
  const bornMemo = new Map();
  const bornOf = (end) => {
    if (bornMemo.has(end)) return bornMemo.get(end);
    const begin = Object.keys(nodes).find((k) => nodes[k].block === end && NODES[nodes[k].type]?.begin) || null;
    const kills = [], seen = new Set(); let at = end;
    // Back from the End along the points input of every node, up to the Begin.
    while (at && at !== begin && !seen.has(at)) {
      seen.add(at);
      const k = NODES[nodes[at]?.type]?.kills; // (true, or a choice of the node: a Point Hits whose points die)
      if ((typeof k === 'function' ? k(param(at)) : k) && !nodes[at].bypass) kills.push(at);
      at = nodes[at] && pointsIn(at) ? wired.get(at + '.' + pointsIn(at))?.[0] : null;
    }
    const open = !!begin && at === begin && !nodes[begin].bypass;
    const rate = open && param(begin)('birth') === 'rate', masked = open && wired.has(begin + '.mask');
    const r = { begin, rate, masked, kills: open ? kills : [], waits: rate || masked || (open && kills.length > 0) };
    bornMemo.set(end, r);
    return r;
  };
  // The scale of the grid of a node with memory: a number, or a choice of the node.
  const stateScale = (id) => { const s = NODES[nodes[id].type].state?.scale; return (typeof s === 'function' ? s(context(id)) : s) || 1; };
  // Its precision: 'f32' or 'f16', or a choice of the node as well.
  const statePrec = (id) => { const s = NODES[nodes[id].type].state?.prec; return typeof s === 'function' ? s(context(id)) : s; };

  // The points that come into a node that holds its result, inside a block (a Point Relax, a Hold Together, a Balloon
  // between Points Begin and Points End): its steps and everything behind it would each write the whole chain in front of
  // it out again, and work it out again for every point. Instead a pass in front of its steps works the chain out once
  // and leaves the points in grids as wide as the pool (seen), and the node and all that comes after it read those
  // (plan/fewer-kernels-23-dec-2026.md, step 4). Only where the chain is long enough to be worth the grids, and the pool
  // small enough: a grid of a part of a million points is 16 MB.
  const SEEN_FROM = 3000, SEEN_WIDEST = 512, SEES_FROM = 16;
  // How many grids a function reads when every call in it is written out where it stands, as often as it stands there
  // (a reader such as g_eAt, of a pool, counts once: it is four texels). That, not the length of its text, is what makes
  // Direct3D's compiler slow: the triangles of Plexus read 93 a point, its Render Sheet 1395 a pixel (17 s).
  // (The helpers of a node, c.fn, are no deps of their own: their calls count where their text has them.)
  const readsOf = (first) => {
    const got = new Set();
    (function walk(n) { if (got.has(n) || !fns.has(n)) return; got.add(n); fns.get(n).deps.forEach(walk); })(first);
    const memo = new Map();
    const of = (name) => {
      if (memo.has(name)) return memo.get(name);
      memo.set(name, 0);
      const text = fns.get(name).text.slice(fns.get(name).text.indexOf('{'));
      let n = 0;
      for (const m of text.matchAll(/\b(\w+)(?:At|Raw)\(/g)) if (!fns.has(m[0].slice(0, -1))) n++;
      for (const d of got) { const k = d === name ? 0 : text.split(d + '(').length - 1; if (k) n += k * of(d); }
      memo.set(name, n);
      return n;
    };
    const r = of(first); return r;
  };
  // How long the text of a function is when every call in it is written out where it stands, as often as it stands there:
  // what Direct3D's compiler (WebGL2 on Windows) builds, as it inlines every call.
  // A loop of a count it can read (for (var j: i32 = 0; j < 4; j++)) is written out once per round, and so is every call in it.
  // (The helpers of a node, c.fn, are no deps of its own: any function of the graph its text calls counts.)
  const writtenOf = (first) => {
    const memo = new Map(), LOOPED = /\bfor\s*\(\s*var\s+(\w+)\s*:\s*i32\s*=\s*(-?\d+)\s*;\s*\1\s*(<=|<)\s*(-?\d+)\s*;/;
    const of = (name) => {
      if (memo.has(name)) return memo.get(name);
      memo.set(name, 0);
      const rec = fns.get(name);
      if (!rec) return 0;
      let n = 0, depth = 0;
      const loops = []; // [{ trips, depth }]
      for (const line of rec.text.split('\n')) {
        const m = line.match(LOOPED), times = loops.reduce((a, l) => a * l.trips, 1);
        const opens = (line.match(/\{/g) || []).length, closes = (line.match(/\}/g) || []).length;
        const trips = m ? Math.max(1, +m[4] - +m[2] + (m[3] === '<=' ? 1 : 0)) : 1;
        const here = times * (m && opens <= closes ? trips : 1); // (a loop on one line)
        n += (line.length + 1) * here;
        for (const call of line.matchAll(/\b([a-z]\w*)\(/g)) if (call[1] !== name && fns.has(call[1])) n += here * of(call[1]);
        if (m && opens > closes) loops.push({ trips, depth: depth + opens - closes });
        depth += opens - closes;
        while (loops.length && depth < loops[loops.length - 1].depth) loops.pop();
      }
      memo.set(name, n);
      return n;
    };
    return of(first);
  };
  // A node that reads its input at the four corners of every cell of a coarser grid (texelMean: a Glow, a Light Spread at
  // half or a quarter of the grid) has the chain in front of it four times in the kernel of that step, and a chain of
  // nodes that read their own input many times (a recipe of blocks) is soon a minute on Direct3D (Hologram: 57 to 64 s).
  // Where that chain is long, a pass in front of the step works it out once, into a grid of its own whose texels lie at
  // those four corners: twice as fine as the step, and exactly twice as wide and high, so every corner is a texel and no
  // texel is shared, mixed or clamped. The step reads the four texels: the same numbers it worked out itself before.
  // Below PAIRED_FROM characters written out nothing changes, so a graph whose chain is short keeps its kernels to the letter.
  // The chain that the picture asks for most often at the place of its pixel, from two places or more (two nodes that read
  // the same output, both where they are asked themselves): the name of its function, or null. See atPixel.
  const SHARED_FROM = globalThis.BBOPS_SHARED_FROM || 32000; // (a test may ask for less: tools/sharedchain.mjs)
  function sharedAtPixel() {
    const LOOPED = /\bfor\s*\(\s*var\s+(\w+)\s*:\s*i32\s*=\s*(-?\d+)\s*;\s*\1\s*(<=|<)\s*(-?\d+)\s*;/;
    const calls = new Map(); // name -> [{ to, times, plain }]
    const callsOf = (name) => {
      if (calls.has(name)) return calls.get(name);
      const list = []; calls.set(name, list);
      const rec = fns.get(name); if (!rec) return list;
      let depth = 0; const loops = [];
      for (const line of rec.text.split('\n').slice(1)) {
        const m = line.match(LOOPED), times = loops.reduce((a, l) => a * l.trips, 1);
        const opens = (line.match(/\{/g) || []).length, closes = (line.match(/\}/g) || []).length;
        const trips = m ? Math.max(1, +m[4] - +m[2] + (m[3] === '<=' ? 1 : 0)) : 1, here = times * (m && opens <= closes ? trips : 1);
        for (const k of line.matchAll(/\b([a-z]\w*)\(/g)) {
          if (k[1] === name || !fns.has(k[1])) continue;
          const rest = line.slice(k.index + k[0].length), arg = rest.match(/^\s*(\w+)\s*\)/)?.[1];
          list.push({ to: k[1], times: here, plain: arg === (name === 'compose' ? 'gpos' : 'p') });
        }
        if (m && opens > closes) loops.push({ trips, depth: depth + opens - closes });
        depth += opens - closes;
        while (loops.length && depth < loops[loops.length - 1].depth) loops.pop();
      }
      return list;
    };
    const order = [], seenFn = new Set();
    (function walk(f) { if (seenFn.has(f)) return; seenFn.add(f); for (const c of callsOf(f)) walk(c.to); order.push(f); })('compose');
    const times = new Map([['compose', 1]]), plain = new Map([['compose', true]]);
    for (const f of order.reverse()) for (const c of callsOf(f)) {
      times.set(c.to, (times.get(c.to) || 0) + (times.get(f) || 0) * c.times);
      plain.set(c.to, (plain.has(c.to) ? plain.get(c.to) : true) && c.plain && plain.get(f));
    }
    let best = null;
    for (const w of graph.wires || []) {
      const f = `n_${w.from[0]}_${w.from[1]}`;
      if (!(times.get(f) >= 2) || !plain.get(f) || !fns.get(f)?.text.startsWith(`fn ${f}(p: vec2f) -> vec4f {`)) continue;
      const gain = (times.get(f) - 1) * writtenOf(f);
      if (writtenOf(f) < SHARED_FROM || (best && best.gain >= gain)) continue;
      best = { f, gain };
    }
    if (globalThis.SHARED_LOG) globalThis.SHARED_LOG.push(best); // (tools/sharedchain.mjs)
    return best?.f || null;
  }
  const PAIRED_FROM = 16000; // (compileGraph(graph, { paired: false }) never does it; ?paired=0 on a page)
  const pairedMemo = new Map(); // id -> Map(input -> scale)
  const seenMemo = new Map();
  const seenOf = (id) => {
    if (!sight.on) return null;
    if (seenMemo.has(id)) return seenMemo.get(id);
    const node = nodes[id], def = NODES[node.type], pin = def.hold && !node.bypass && !node.like && !node.versions && !node.twin && !node.late && pointsIn(id);
    const from = pin && wired.get(id + '.' + pin), end = from && types.out(from[0], from[1]).type === 'points' && inBlock(id) && stepOf(id);
    let made = null;
    if (end && NODES[nodes[end].type].pool && wideOf(end) <= SEEN_WIDEST) {
      // How much text the chain is, up to the grids of a node before it that left its points the same way.
      const first = output(from[0], from[1]), got = new Set();
      (function walk(n) { if (got.has(n)) return; got.add(n); fns.get(n)?.deps.forEach(walk); })(first);
      let size = 0; for (const n of got) size += fns.get(n)?.text.length || 0;
      if (size >= SEEN_FROM) made = { from, end, ks: partsOf(end), wide: wideOf(end), g: `${grid(id)}_seen`, reader: `n_${id}_seen` };
    }
    // A node that reads its points many times a pixel (def.sees: a Render Sheet asks fifteen corners) outside a block: the
    // chain in front of it stands in its kernel as often, and a compiler that inlines every call (Direct3D's, under
    // ANGLE) takes seconds over it. Where that chain reads many grids, it is worked out once a step, into grids as wide as
    // the most points it can give (as c.room counts them: the room of a block, the counts as they are set, which are
    // fixed in a build), and the node reads those; a point past them is none.
    else if (from && types.out(from[0], from[1]).type === 'points' && def.sees && !inBlock(id)) {
      const first = output(from[0], from[1]), most = pointCount(id, pin, ROOM), wide = 2 ** Math.ceil(Math.log2(Math.max(16, Math.sqrt(Math.max(most, 1)))));
      const size = readsOf(first);
      if (globalThis.SEEN_LOG) globalThis.SEEN_LOG.push({ id, most, wide, size });
      if (wide <= SEEN_WIDEST && size >= SEES_FROM) made = { from, ks: [0, 1, 2, 3], wide, g: `${grid(id)}_seen`, reader: `n_${id}_seen`, most: true };
    }
    seenMemo.set(id, made);
    return made;
  };
  const seenReader = (id, s) => emit(s.reader, 'i: u32', 'Point', () => {
    sight.used = true;
    for (const k of s.ks) { pools.set(`${s.g}_${k}`, { ks: s.ks, wide: s.wide }); now().reads.add(`${s.g}_${k}`); }
    if (s.most) { now().libs.add('nopoint'); return `  if (i >= ${s.wide * s.wide}u) { return noPoint(i); }\n  return ${s.g}At(i);`; }
    return `  return ${s.g}At(i);`;
  });

  function emit(name, args, type, body) {
    if (fns.has(name)) return name;
    if (busy.has(name)) throw fail('the graph has a loop that does not pass through a solver (Trail or Distance)', [...busy].map((b) => makes.get(b)));
    busy.add(name);
    const rec = { text: '', deps: new Set(), reads: new Set(), libs: new Set() };
    stack.push(rec);
    try {
      rec.text = `fn ${name}(${args}) -> ${type} {\n${body()}\n}\n`;
      // A twin behind a wire with a delay has a clock of its own (delay.js).
      const of = makes.get(name), at = of && (nodes[of].like || of);
      if (at && nodes[at].late && rec.text.includes('U.time')) { rec.text = rec.text.replace(/\bU\.time\b/g, `U.${at}_clock`); clocks.add(at); }
    }
    finally { stack.pop(); busy.delete(name); }
    fns.set(name, rec);
    return name;
  }
  const call = (name) => { now().deps.add(name); return name; };

  // A count that the runtime asks for at every step (feature.counted): worked out again only when one of the values it
  // read the last time is another now. It reads its values from o alone (the rest is fixed for a build of the graph).
  const unlessSame = (f) => {
    let keys = null, was = null, last = 0;
    return (o) => {
      if (keys && keys.every((k, j) => Object.is(o[k], was[j]))) return last;
      const read = new Set(), seen = new Proxy(o, { get: (to, k) => { if (typeof k === 'string') read.add(k); return to[k]; }, has: (to, k) => { if (typeof k === 'string') read.add(k); return k in to; } });
      last = f(seen); keys = [...read]; was = keys.map((k) => o[k]);
      return last;
    };
  };
  // How many points a wire carries, for these values of the parameters.
  const countOf = (id, o, seen) => {
    const node = nodes[id], def = node && NODES[node.type];
    if (!def || seen.has(id)) return 0;
    seen.add(id);
    if (def.room && follows(id)) return Math.min(def.room(param(id)), pointCount(id, pointsIn(id), o, seen)); // (what comes in past the room of the block is left out)
    if (node.share && node.share !== 1 && def.count && !node.bypass && !follows(id)) return Math.min(def.room?.(param(id)) ?? Infinity, Math.max(1, Math.floor((o?.[`${id}_count`] ?? param(id)('count')) * node.share + 0.5)));
    if (def.count && !node.bypass && !follows(id)) return Math.max(0, Math.floor(def.count((k) => o?.[`${id}_${k}`] ?? node.params?.[k] ?? def.params[k]?.v, (input) => pointCount(id, input, o, new Set(seen)), level)));
    const input = (!node.bypass && rowsIn(id)) || pointsIn(id), other = widens(id);
    return Math.max(input ? pointCount(id, input, o, new Set(seen)) : 0, other ? pointCount(id, other, o, new Set(seen)) : 0) * (repeats(id) ? o?.[id + '_again'] ?? 1 : 1);
  };
  // A Text on Curve that starts at the first line again when there are more curves than lines.
  const repeats = (id) => !nodes[id].bypass && !!NODES[nodes[id].type].again?.(param(id));
  // Another input whose points count as well: a Point Blend of which the letters become those of the other text.
  const widens = (id) => (!nodes[id].bypass && NODES[nodes[id].type].widens?.(param(id))) || null;
  // The number of points that come in through an input as kernel text: a number, or the one that the runtime
  // keeps up to date when they are the letters of a Text (that text can change while the kernels stay).
  const manyOf = (id, input, seen = new Set()) => {
    let at = wired.get(id + '.' + input)?.[0], times = '';
    while (at && nodes[at] && !seen.has(at)) {
      seen.add(at);
      const def = NODES[nodes[at].type];
      if ((def?.letters || nodes[at].type === 'table') && !nodes[at].bypass) return `u32(max(U.${at}_n, 1.0) + 0.5)${times}`;
      if (def && repeats(at)) times += ` * u32(U.${at}_again + 0.5)`;
      if (!def || (def.count && !nodes[at].bypass && !follows(at))) break;
      if (widens(at)) return `${times ? '(' : ''}max(${manyOf(at, rowsIn(at) || pointsIn(at), new Set(seen))}, ${manyOf(at, widens(at), new Set(seen))})${times ? `${times})` : ''}`;
      const into = (!nodes[at].bypass && rowsIn(at)) || pointsIn(at);
      at = into && wired.get(at + '.' + into)?.[0];
    }
    return Math.max(1, pointCount(id, input, null)) + 'u';
  };
  // Stands for the sliders of every node at once: each number at the most it can be.
  const MOST = new Proxy({}, { get: (_, key) => { const at = String(key).lastIndexOf('_'), p = NODES[nodes[String(key).slice(0, at)]?.type]?.params?.[String(key).slice(at + 1)]; return typeof p?.v === 'number' && !p.choice ? p.max : undefined; } });
  // For a list that takes memory: a count that goes up to a million only counts as that much in a graph that asks for many.
  const MANY = 100000;
  const LIKELY = new Proxy({}, { get: (_, key) => { const m = MOST[key]; return m > MANY && !(+nodes[String(key).slice(0, String(key).lastIndexOf('_'))]?.params?.[String(key).slice(String(key).lastIndexOf('_') + 1)] > MANY) ? MANY : m; } });
  // The same for the sliders of the nodes with a room of their own only: a Points Begin can hold more while it runs.
  const ROOM = new Proxy({}, { get: (_, key) => { const at = String(key).lastIndexOf('_'); return NODES[nodes[String(key).slice(0, at)]?.type]?.room ? MOST[key] : undefined; } });
  // (a list of inputs: all of them together, as the shadows of several meshes in one map, meshlamps.js)
  const pointCount = (id, input, o, seen = new Set()) => { if (typeof input === 'number') return input; if (Array.isArray(input)) return input.reduce((n, k) => n + pointCount(id, k, o, new Set(seen)), 0); const from = wired.get(id + '.' + input); return from ? countOf(from[0], o, seen) : 0; };

  // How many of those points are beside each other in a row, when they were made as a grid (laid: of the node that makes them,
  // or what a node behind it says of its own accord). 0: they are no grid.
  const laidOf = (id, input, o, seen = new Set()) => {
    const at = wired.get(id + '.' + input)?.[0], def = at && NODES[nodes[at].type];
    if (!def || seen.has(at)) return 0;
    seen.add(at);
    const get = (k) => o?.[`${at}_${k}`] ?? param(at)(k);
    if (def.count && !nodes[at].bypass && !follows(at)) return Math.floor(+def.laid?.(get) || 0);
    return pointsIn(at) ? laidOf(at, pointsIn(at), o, seen) : 0;
  };

  // Point Value: a number of the point a picture is drawn at. The node that draws a picture at every point (the "stamp" of
  // a Render Points, the "area" of a Point Buttons) lends the point to the Point Values behind that input: each has a
  // variable of its own, set before the picture is asked for. Not past a node that holds a result of its own (a Blur):
  // that picture is worked out once, for all points together.
  const lentTo = (id, input) => {
    const found = [], seen = new Set(), walk = (k) => {
      if (!k || seen.has(k) || !nodes[k]) return;
      seen.add(k);
      const n = nodes[k], d = NODES[n.type];
      if (d?.lent && !n.bypass) found.push(k);
      if (!d || (d.hold || d.state || d.pool) && !n.bypass) return;
      for (const v of n.versions || []) walk(v);
      for (const w of graph.wires || []) if (w.to[0] === k) walk(w.from[0]);
    };
    walk(wired.get(id + '.' + input)?.[0]);
    return found.sort();
  };
  // A place in space for a field (a Falloff "in space"): a reader that knows the xyz of what it reads for (a point, a
  // place in a volume) hands it over on the way in, in place3_at, as it calls the field at its xy. A field that reads it
  // (c.space3) takes that place; asked from a picture it takes its pixel on the plane of the canvas. Only graphs with such
  // a field have this text, so every other graph keeps its kernels to the letter.
  const place3 = () => call(fns.has('place3') ? 'place3' : (fns.set('place3', { text: 'var<private> place3_at: vec4f = vec4f(0.0);\nfn place3(x: vec3f, p: vec2f) -> vec2f {\n  place3_at = vec4f(x, 1.0);\n  return p;\n}\n', deps: new Set(), reads: new Set(), libs: new Set() }), 'place3'));
  const inSpace = new Map(); // node -> is there a field in space on the way to it
  function spaceUp(id) {
    if (inSpace.has(id)) return inSpace.get(id);
    inSpace.set(id, false); // (a loop through a block)
    const n = nodes[id], d = n && NODES[n.type];
    let up = !!(d?.spaceIn && !n.bypass && d.spaceIn(n));
    if (!up) for (const [to, from] of wired) if (to.startsWith(id + '.') && to.indexOf('.', id.length + 1) < 0 && spaceUp(from[0])) { up = true; break; }
    inSpace.set(id, up);
    return up;
  }
  // The place a field is asked at (at, kernel text): of a point or of a place in a volume (q.pos.xy, q.home.xy, p.xy of a
  // vec3f p) with its xyz handed over, when a field in space is on the way.
  const XYZ = /^(q\.pos|q\.home)\.xy$/;
  const at3 = (from, at, xyz = null) => {
    const m = xyz ? [null, xyz] : XYZ.exec(at);
    if (!m || !spaceUp(from[0])) return at;
    return `${place3()}(${typeof m[1] === 'function' ? m[1]() : m[1]}, ${at})`; // (a function: kernel text that is only made when it is asked)
  };
  const lentVar = (k) => call(fns.has('lent_' + k) ? 'lent_' + k : (fns.set('lent_' + k, { text: `var<private> lent_${k}: vec2f = vec2f(0.0, 0.0);\n`, deps: new Set(), reads: new Set(), libs: new Set() }), 'lent_' + k));

  function context(id) {
    const node = nodes[id], def = NODES[node.type], own = node.like || id; // own: the node whose sliders it reads (see choices.js)
    // Points are not a picture: a field input cannot take them.
    const field = (name, from) => {
      if (types.out(from[0], from[1]).type === 'curves') throw fail(`${title(id)}: curves cannot go into "${name}" (put a Rasterize in between)`, id);
      if (types.out(from[0], from[1]).type === 'points') throw fail(`${title(id)}: points cannot go into "${name}" (put Render Points in between)`, id);
      if (types.out(from[0], from[1]).type === 'surface') throw fail(`${title(id)}: a surface cannot go into "${name}" (put a Shade in between)`, id);
      if (types.out(from[0], from[1]).type === 'cells' && node.type !== 'null') throw fail(`${title(id)}: cells cannot go into "${name}" (wire the "out" or the "id" of the pattern instead)`, id);
      if (types.out(from[0], from[1]).type === 'volume') throw fail(`${title(id)}: a volume cannot go into "${name}" (put a Volume Surface or a Volume Slice in between)`, id);
      if (types.out(from[0], from[1]).type === 'mesh') throw fail(`${title(id)}: a mesh cannot go into "${name}" (put a Render Mesh in between)`, id);
      if (types.out(from[0], from[1]).type === 'audio' && node.type !== 'null') throw fail(`${title(id)}: sound cannot go into "${name}" (put a Band in between)`, id); // (a Null hands it on: the ports of a subnet)
    };
    const c = {
      id: own, swept: swept.has(id), grid: grid(id), gridB: grid(id) + '_b', gridC: grid(id) + '_c', detail: graph.detail, level, sop: sopGraph,
      groupBit: (name) => groupBits.get(String(name ?? '').trim()) || 0, tint: tintBits >>> 0,
      // How many points come in through an input, as they are now (a number in the kernel text).
      count: (name) => Math.max(1, pointCount(id, name, null)),
      // The same as a u32 in kernel text, which stays right when the text of a Text changes.
      many: (name) => manyOf(id, name),
      // The most that can come in while no choice changes: every slider at its end.
      most: (name) => Math.max(1, pointCount(id, name, LIKELY)),
      // As many as come in now, or as many as the block they come out of has room for: for a grid with a cell per point.
      room: (name) => Math.max(1, pointCount(id, name, ROOM)),
      // Seconds per step for what this node does to points: the step of the
      // Points End it leads to (with its Substeps and Time Scale), or a plain step.
      get dt() {
        const e = def.pool ? id : stepOf(own);
        if (!e) return 'U.dt';
        if (e !== id) call(output(e, 'out'));
        return `(U.dt * U.${e}_timescale / max(floor(U.${e}_substeps + 0.5), 1.0))`;
      },
      // For a Points End, or a node in front of one: how points of that block are born and die (see bornOf).
      get born() { const e = def.pool ? id : stepOf(own); return e ? bornOf(e) : null; },
      get inBlock() { return inBlock(own); },
      // A parameter of the Points End this node leads to.
      ofEnd(k) { const e = stepOf(own); call(output(e, 'out')); return `U.${e}_${k}`; },
      share: node.share || 1, // the part of its count that this target makes (grains.js)
      // Does this parameter exist in the kernel now (see "wakes" and "when")?
      has: (k) => exists(id, def.params[k], k) && (def.params[k].wakes !== 'use' || speaks(id, k)),
      get scale() { return flt(scaleOf(id)); },
      get scaleOfState() { return flt(stateScale(id)); },
      convert,
      typeOf: (name) => types.into(id, name)?.type || null,
      outType: (name) => types.out(id, name).type,
      labelOf: (name) => types.into(id, name)?.label || '', // what the numbers on that wire mean
      // A parameter: its slider, or the number a wire into its port gives (of a
      // field: the number at the middle of the canvas). A length comes in
      // CSS pixels, as the slider does. own: kernel text that stands for the slider itself.
      // xyz: for a slider read per place, the place in space it is read for (as in(), for a field in space); 'middle' reads it
      // at the middle of the canvas whatever "fieldat" says (a ray that lights another place than the pixel).
      // (alias: a slider this node reads under another name, a link of a Volume Combine with an op per input: resolveCombines)
      u: (k0, own_k, xyz = null) => {
        const k = node.alias?.[k0] || k0;
        own_k ??= `U.${nameOf(own, k)}`;
        const from = wired.get(id + '.' + PORT + k), p = (isCodeSlot(node.type, k) && codeParams(node, def.params, CODED[node.type])[k]) || def.params?.[k], each = wired.get(id + '.' + EACH + k); // (a slider of a code: k1 … k8, n1 … n8)
        if (each) {
          // Its states, per point (see eachOf): what adds to the slider is the same for all of them.
          const v = `${eachOf(each[0], Array.isArray(p.v))}(atState, fromState)${p.px ? ' / U.cell' : ''}`;
          if (now() !== c.body) throw fail(`${title(id)}: "${k}" cannot differ per point: set "stateby" to "slider", or keep "${k}" the same in all states`, id);
          return from ? `(${v} + ${convert(`${call(output(from[0], from[1]))}(U.grid * 0.5)`, types.out(from[0], from[1]).type, 'mono')}.x${p.px ? ' / U.cell' : ''})` : `(${v})`;
        }
        // A colour takes no wire, but for the one from the states of its node.
        if (from && Array.isArray(p?.v)) return `${call(output(from[0], from[1]))}(U.grid * 0.5).rgb`;
        if (from && p && !portable(p) && typeof p.v === 'number') unwired.add(`${id}.${k}`);
        if (!from || !portable(p) || types.out(from[0], from[1]).type === 'points') return own_k;
        // A slider with "perPixel" takes a field at the place it works on: the pixel p, or the place it names (of a point: q.pos.xy).
        // A value, and any other slider, takes the one number at the middle of the canvas.
        const at = xyz !== 'middle' && p.perPixel && (node.params?.fieldat ?? def.params?.fieldat?.v) === 'each' && FIELD_TYPES.has(types.out(from[0], from[1]).type) ? (p.perPixel === true ? 'p' : p.perPixel) : 'U.grid * 0.5';
        let v = convert(`${call(output(from[0], from[1]))}(${at3(from, at, at === 'U.grid * 0.5' || xyz === 'middle' ? null : xyz)})`, types.out(from[0], from[1]).type, 'mono') + '.x';
        const rg = ranged.get(id + '.' + PORT + k);
        if (rg) v = `mix(${flt(+rg[0])}, ${flt(+rg[1])}, ${v})`;
        if (p.px) v = `${v} / U.cell`;
        return added.has(id + '.' + PORT + k) ? `(${own_k} + ${v})` : `(${v})`;
      },
      // The keys of a parameter at a number of seconds (kernel text), from the table.
      keysAt(t, k, low, high) { now().reads.add('keytable'); return `keysAt(${tables.get(id)}, ${t}, U.${nameOf(own, k)}, U.${nameOf(own, low)}, U.${nameOf(own, high)})`; },
      choice: (k) => node.params?.[k] ?? def.params[k].v,
      // For a field in space: the place it is asked for, in cells (z towards you), or the pixel p on the canvas.
      space3: () => { const v = place3(); return `select(vec3f(p, 0.0), ${v}_at.xyz, ${v}_at.w > 0.5)`; },
      wired: (name) => wired.has(id + '.' + name),
      asked: (out) => isAsked(own, out),
      // Do letters of a Text node come in through this input, somewhere upstream?
      fromText(name) {
        const seen = new Set();
        const walk = (to) => {
          const from = wired.get(to);
          if (!from || seen.has(from[0])) return false;
          seen.add(from[0]);
          const n = nodes[from[0]], d = n && NODES[n.type];
          if (!d) return false;
          if (d.out?.[from[1]] && n.type === 'text') return from[1] === 'out';
          return (d.in || []).some((i) => walk(from[0] + '.' + i.name));
        };
        return walk(id + '.' + name);
      },
      image() {
        const own = sameFile(id);
        if (!images.includes(own)) images.push(own);
        // (the first Image keeps the texture it always had, so a graph with one reads as it did; the others have one
        // each, filled by index.js like the picture of a film)
        if (images[0] !== own) { const g = 'pic_' + own; now().reads.add(g); return g + 'At'; }
        now().reads.add('image'); now().libs.add('image');
        return 'imageAt';
      },
      // The texture of a film or a camera, as the name of a function: fn(uv, size) -> vec4f.
      film() { const own = sameFile(id), g = 'film_' + own; if (!films.includes(own)) films.push(own); now().reads.add(g); return g + 'At'; },
      // Another output of this node, as the name of its function.
      self: (out) => call(output(id, out)),
      // The sound wired into an input: the function that says where in the file the step is, and the Audio In it
      // comes from (not its twin: a twin reads the same file). null when nothing is wired in.
      audio(name) {
        const from = wired.get(id + '.' + name);
        if (!from) return null;
        if (types.out(from[0], from[1]).type !== 'audio') throw fail(`${title(id)}: "${name}" needs sound (the "audio" of an Audio In)`, id);
        let src = from; // (through the ports of a subnet, which are Nulls in the flat graph, to the Audio In)
        while (src && nodes[src[0]]?.type === 'null') src = wired.get(src[0] + '.source');
        if (!src || nodes[src[0]]?.type !== 'audioin') throw fail(`${title(id)}: "${name}" needs the "audio" of an Audio In`, id);
        return { fn: call(output(from[0], from[1])), of: nodes[src[0]].twin || src[0], at: src[0] };
      },
      // The column of an output of this node in the grid "audio", for the sound of an Audio In: its row (graph/audio.js).
      column(of, out) {
        const me = node.twin || own, src = nodes[of]?.twin || of;
        let col = columns.find((x) => x.id === me && x.out === out);
        if (!col) {
          if (columns.length >= AUDIO_MOST) throw fail(`${title(id)}: a graph can hold ${AUDIO_MOST} outputs of sound blocks for now`, id);
          col = { id: me, of: src, row: columns.length, out, type: nodes[me]?.type || node.type, ...(nodes[me]?.listen ? { follows: nodes[me].listen } : null) }; columns.push(col);
        }
        if (!audios.includes(src)) audios.push(src);
        now().reads.add('audio');
        return col.row;
      },
      // The first row of the ring of this Spectrum in the grid "spectrum". a: what audio() gave; length: the uniform
      // of its length (the runtime fills the steps it can show, core/audio.js).
      spectrum(a, length) {
        const src = a.of;
        let i = spectra.findIndex((x) => x.id === id);
        if (i < 0) {
          if (spectra.length >= SPECTRUM_MOST) throw fail(`${title(id)}: a graph can hold ${SPECTRUM_MOST} Spectrum nodes for now`, id);
          i = spectra.length; spectra.push({ id, of: src, at: a.at, length: /^U\.\w+$/.test(length) ? length.slice(2) : null }); // (null: a wire says it)
        }
        if (!audios.includes(src)) audios.push(src);
        now().reads.add('spectrum');
        return i * SPECTRUM_ROWS;
      },
      // The picture of the comp a Comp node shows, in the same way.
      // The grid of a Mesh In that holds its model as a volume in slices, n cells each way (meshin.js).
      mesh(n, box) { const g = 'mesh_' + own; meshes.set(own, n); atlases.set(g, { ...atlasOf(n), box }); now().reads.add(g); return g; },
      // The grid of a Splat In that holds its capture: n splats, SPLAT_ACROSS in a row, four cells each and three more
      // with the colour by the angle (sh, splatin.js).
      // The grid of a Cache In: a few pictures of its simulation at a time, n points each (core/caches.js).
      cached(n) { const g = 'cache_' + own; caches.set(own, n); now().reads.add(g); return g; },
      // The grid of a Sculpt: the dabs of its strokes, as the runtime puts them there (core/sculpts.js), most at most.
      // The grid of a Shape 3D on "outline": the balls of its outline, as core/outlines.js bakes them (outline.js).
      outlined() { const g = 'outline_' + own; outlines.add(own); now().reads.add(g); return g; },
      // The grid of a painted Shape 3D: its dabs, as core/paints.js puts them there (partpaint.js).
      painted() { const g = 'paint_' + own; paints.add(own); now().reads.add(g); return g; },
      // The grid of a Pose: its bent skeleton (pose.js), as core/paints.js puts it there.
      posed() { const g = 'pose_' + own; poses.add(own); now().reads.add(g); return g; },
      dabbed(most, bricks = null) { const g = 'sculpt_' + own; sculpts.set(own, { most, bricks }); now().reads.add(g); return g; }, // (bricks: the tables of "cook: bricks", sculptbricks.js)
      // The grids of the triangles of a Mesh In (core/meshtris.js), as the runtime fills them: most triangles at most.
      meshAreas() { areas.add(own); now().reads.add('meshcdf_' + own); return 'meshcdf_' + own; },
      // (the parts that glow, meshglow.js: the model is loaded for them too, without reading its triangles here)
      // (the tree of boxes over its triangles, core/meshbvh.js: the model is loaded for it too)
      meshBVH(most) { bvhs.add(own); if (!trimeshes.has(own)) trimeshes.set(own, most); now().reads.add('meshbvh_' + own); return 'meshbvh_' + own; },
      meshGlows(most) { glowing.add(own); if (!trimeshes.has(own)) trimeshes.set(own, most); now().reads.add('meshglow_' + own); return 'meshglow_' + own; },
      // The grid of a cooked mesh node, as core/cooks.js fills it: most triangles at most.
      cooked(most) { cookGrids.set(own, Math.max(cookGrids.get(own) || 0, most)); now().reads.add('cook_' + own); return 'cook_' + own; },
      meshData(most) { trimeshes.set(own, most); const g = { tri: 'meshtri_' + own, obj: 'meshobj_' + own, mat: 'meshmat_' + own }; for (const k of Object.values(g)) now().reads.add(k); return g; },
      splats(n, sh = false) { const g = 'splat_' + own; meshes.set(own, { splats: n, sh }); now().reads.add(g); return g; },
      // Do the points that come in through this input come from a Splat In (so they carry a spin and axes worth keeping)?
      // Every Splat In of the graph has a number (from 0), so a point can say which one its colour by the angle is in.
      // Every node that makes a shape with a space of its own has a number (from 1), which is its row "id" (volume.js).
      shapeSlot() { return Object.keys(nodes).filter((k) => NODES[nodes[k].type]?.volume?.id && !NODES[nodes[k].type].volume.through).sort().indexOf(own) + 1; },
      splatSlot(of = own) { return Object.keys(nodes).filter((k) => nodes[k].type === 'splatin').sort().indexOf(of); },
      // The Splat Ins whose points come in through this input: [[slot, the grid of its colour by the angle]].
      splatSources(name) {
        const seen = new Set(), found = [], look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], d = n && NODES[n.type];
          if (!d || seen.has(at)) return;
          seen.add(at);
          if (n.type === 'splatin' && !n.bypass) { found.push(at); return; }
          for (const i of d.in || []) if (i.type === 'points' || n.type === 'null') look(at + '.' + i.name);
        };
        look(id + '.' + name);
        const all = Object.keys(nodes).filter((k) => nodes[k].type === 'splatin').sort();
        return found.sort().map((k) => [all.indexOf(k), 'splatsh_' + k]);
      },
      splatted(name) {
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], d = n && NODES[n.type];
          if (!d || seen.has(at)) return false;
          seen.add(at);
          if ((n.type === 'splatin' || d.splats) && !n.bypass) return true;
          return (d.in || []).some((i) => (i.type === 'points' || n.type === 'null') && look(at + '.' + i.name));
        };
        return look(id + '.' + name);
      },
      comp() { const g = 'comp_' + own; if (!comps.includes(own)) comps.push(own); now().reads.add(g); return g + 'At'; },
      // What a model made of the picture that comes in, as the name of a function: fn(uv, size) -> vec4f; and the
      // picture it was made of. See "models" below.
      depthMap() { const g = 'depth_' + own; if (!models.includes(own)) models.push(own); now().reads.add(g); return g + 'At'; },
      // The rows a Hand Tracker or Face Tracker found in the picture that comes in (trackers.js).
      track() { const g = 'track_' + own; if (!models.includes(own)) models.push(own); now().reads.add(g); return g; },
      // The mask a Body Tracker found (trackers.js).
      trackMask() { const g = 'trackmask_' + own; if (!models.includes(own)) models.push(own); now().reads.add(g); return g; },
      seenPicture() { const g = 'seen_' + own; if (!models.includes(own)) models.push(own); held.set(g, 'full'); if (pixels(own)) held.set('full_' + own, 'full'); now().reads.add(g); return g + 'At'; },
      // The shape of the letters of this Text at p, as kernel text: a channel of "text", or of "text1" and on for the 4th
      // Text and on (three a picture, letterlayers.js).
      textAt() {
        if (!texts.includes(id)) texts.push(id);
        if (texts.length > MOST_TEXTS) throw fail(`a graph can hold ${MOST_TEXTS} Text nodes whose letters are drawn, and more that only give points`, texts);
        now().texts = [...(now().texts || []), id];
        const i = texts.indexOf(id), name = layerName('text', Math.floor(i / PER_LAYER));
        now().reads.add(name);
        return `${name}At(p).${'rgb'[i % PER_LAYER]}`;
      },
      // The grid with the letters of a Text as points (letters.js).
      letters() {
        if (!lettered.includes(id)) lettered.push(id);
        now().reads.add(grid(id)); now().texts = [...(now().texts || []), id];
        return grid(id);
      },
      // The letters a Render Type puts on its points: those of the Text its points come from, or of the one wired into
      // "type". rows: the grid that says where each is in the picture "sheet" (type.js), n: how many there are.
      type() {
        const other = wired.get(id + '.type'), from = other || wired.get(id + '.points');
        if (!from) return null;
        const text = besideOf(from[0]), far = !text && besideOf(from[0], new Set(), true);
        if (far) throw fail(`${title(id)}: these points are no longer one for every letter: set "number" of the Points Begin to "as source", or wire "points" of the Text into "type"`, id);
        if (!text) throw fail(`${title(id)}: no Text was found ${other ? 'behind "type"' : 'behind these points: wire "points" of a Text into "type"'}`, id);
        if (def.type && (node.params?.vary ?? 'off') !== 'off' && c.given(SWAP)) throw fail(`${title(id)}: a letter cannot have a weight or width of its own and change as well: set "vary" to "off", or take out the Letter Swap (and set "letters" of a Point Blend or a Letter Walk to "keep")`, id);
        if (!lettered.includes(text)) lettered.push(text);
        // With a weight or a width per letter the Render Type has a picture and a table of its own (typeaxes.js).
        const by = def.type && (node.params?.vary ?? 'off') !== 'off' ? id : text;
        if (!typed.includes(by)) typed.push(by);
        used.add(text);
        const rows = 'glyphs_' + by, sheet = 'type_' + by;
        now().texts = [...(now().texts || []), text];
        const on = from[0], moved = rowsTo(on).length > 0;
        return { text, row: (i) => letterRow(on, i), back: moved ? (k) => rowBack(on, k) : null, rows: () => { now().reads.add(rows); return rows; }, sheet: () => { now().reads.add(sheet); return sheet; }, n: `U.${text}_n` };
      },
      // The table with the ways of a Point Walk, and how many letters have one; null while a wire is missing.
      walk() {
        const ends = ['points', 'target'].map((name) => { const from = wired.get(id + '.' + name); return from && [name, besideOf(from[0])]; });
        if (ends.some((e) => !e)) return null;
        for (const [name, text] of ends) if (!text) throw fail(`${title(id)}: no Text was found behind "${name}": wire "points" of a Text into it, with only nodes that move points in between`, id);
        for (const [name] of ends) if (rowsTo(wired.get(id + '.' + name)[0]).length) throw fail(`${title(id)}: it takes the letters in the order of their text: take out the Point Sort or Point Match behind "${name}", and use "order" and "match" of this node`, id);
        if (!walks.includes(id)) walks.push(id);
        now().reads.add('walk_' + id);
        return { grid: 'walk_' + id, n: `U.${ends[0][1]}_n`, to: `U.${ends[1][1]}_n` };
      },
      // The table of a Point Sort or a Point Match; rowOf: the row from which the point in row i came.
      order() {
        takeOrder(id);
        now().reads.add('order_' + id);
        return 'order_' + id;
      },
      rowOf: () => `${rowFn(id)}(i)`,
      // For letters that become those of the Text in "target": the number of the letter in row i there, as a Render Type counts them (SWAP in walk.js).
      becomes() {
        const from = wired.get(id + '.target'), text = besideOf(from[0]);
        if (!text || !besideOf(wired.get(id + '.points')?.[0])) throw fail(`${title(id)}: letters can only become others with the points of a Text on both sides, and the same letters in their rows`, id);
        if (!lettered.includes(text)) lettered.push(text);
        if (!becomes.some(([k]) => k === id)) becomes.push([id, text]);
        const g = 'become_' + id, k = letterRow(from[0], 'i');
        now().reads.add(g);
        return `${g}Raw(vec2i(i32((${k}) % ${WALK_W}u), i32((${k}) / ${WALK_W}u))).x`;
      },
      // The table with the curves a Follow Curve goes along.
      ways() { if (!followers.includes(id)) followers.push(id); now().reads.add('way_' + id); return 'way_' + id; },
      // Letters a Text does not have itself: where they begin in the list of all of those, and how many there are.
      alphabet(letters) {
        const list = [...graphemes.segment(String(letters ?? ''))].map((g) => g.segment).filter((g) => g.trim()), key = list.join('\n');
        if (!alphabets.has(key)) alphabets.set(key, { at: [...alphabets.values()].reduce((s, a) => s + a.many, 0), many: list.length, list });
        return alphabets.get(key);
      },
      // The number of that name on the points that come in, or null when they have none.
      given: (name) => { const from = wired.get(id + '.' + pointsIn(id)); return (from && namesOf(from[0])[name]) || null; },
      // What the runtime uploads for a bridge from Curves: the drawn picture, or the rows of points.
      sheet() { const g = 'sheet_' + id, list = nodes[id].type === 'html' ? pictured : sheets; if (!list.includes(id)) list.push(id); now().reads.add(g); return g; }, // (an HTML node draws its own: html.js)
      hit() { if (!hits.includes(id)) hits.push(id); return 'U.' + id; },
      rows() { const g = grid(id); if (!feeds.includes(id)) feeds.push(id); now().reads.add(g); return g; },
      // The points wired into an input, as the name of a function of the row
      // number: fn(i: u32) -> Point. Nothing wired in: points of no size.
      // The number of its own that goes by a name on the points this node gives (a, b, c or d as a field of Point).
      slot: (name) => slotOf(id, name),
      slotIn: (name) => slotInto(id, name), // … on the points that come in
      slotFrom: (input, name) => { const from = wired.get(id + '.' + input); return slotOf(id, name, from ? namesOf(from[0]) : {}); }, // … on those of another input
      // For reading one of the points that come in, row i, as q: its own number, or one from the table beside the letters of a Text.
      own: (name) => besideText(id, name) || `q.${slotInto(id, name)}`,
      besideIn: (name) => besideText(id, name),
      // For a node that sets the letters of a Text anew (Text on Curve): the row of the letter in row i, how many there are, and
      // the names of functions that give of a row its place on the page (x, y in CSS pixels) and the table beside it. null while nothing is wired in.
      setOf() {
        const from = wired.get(id + '.points'), text = from && besideOf(from[0]);
        if (!from) return null;
        if (!text) throw fail(`${title(id)}: no Text was found behind "points": wire "points" of a Text into it, with only nodes that change points in between`, id);
        const of = context(text), L = NODES[nodes[text].type].letters;
        return { row: letterRow(from[0], 'i'), rowAt: (i) => letterRow(from[0], i), n: `U.${text}_n`, place: call(emit(`n_${text}_place`, 'i: u32', 'vec4f', () => L.place(context(text)))), beside: call(emit(`n_${text}_beside`, 'i: u32', 'vec4f', () => L.beside(of))) };
      },
      // The same, or null when the points carry no number of that name.
      named: (name) => namesOf(id)[name] || null,
      // The mesh wired into an input, as the name of a function of the number of a triangle: fn(i: u32) -> Tri (mesh.js).
      // Nothing wired in: no triangles.
      tris(name) {
        const from = wired.get(id + '.' + name);
        if (!from) { c.lib('tri'); c.lib('notri'); return 'noTri'; }
        if (types.out(from[0], from[1]).type !== 'mesh') throw fail(`${title(id)}: "${name}" needs a mesh (the "mesh" of a Mesh In)`, id);
        return call(meshOut(from[0], from[1]));
      },
      // Of the mesh wired into an input: the triangle a number from 0 to 1 falls on when every triangle is as likely as
      // it is large (fn(u: f32) -> u32), and how many triangles it has, as a number of the kernel (fn(i: u32) -> f32).
      trisPick(name) { const from = wired.get(id + '.' + name); return from ? call(meshMore(from[0], from[1], 'pick')) : (c.lib('nopick'), 'noPick'); },
      // Does the mesh into this input come (past Nulls, the ports of a subnet) from a cooked node (cook.js)? Its grid has
      // room for more triangles than it holds, so a copy of it must not be counted by that room.
      cookedIn(name) { let from = wired.get(id + '.' + name); const seen = new Set(); while (from && isNull(from[0]) && !seen.has(from[0])) { seen.add(from[0]); from = wired.get(from[0] + '.source'); } return !!(from && NODES[nodes[from[0]]?.type]?.cook && !nodes[from[0]].bypass); },
      trisMany(name) { const from = wired.get(id + '.' + name); return from ? `${call(meshMore(from[0], from[1], 'many'))}(0u)` : '0.0'; },
      // and where the objects with the numbers q.x to q.y stand in the world, the copy q.z of them (0: the first),
      // fn(q: vec4f) -> vec4f: xyz the middle of their boxes, w 1 when there are any (see objectpick.js, "place").
      // and the parts of it that glow, brightest first (meshglow.js): fn(i: u32) -> vec4f, part i / 2; an even i says where
      // it is (xyz) and how large (w), an odd one its light (rgb) and whether it is there (w).
      trisGlow(name) { const from = wired.get(id + '.' + name); return from ? call(meshMore(from[0], from[1], 'glow')) : (c.lib('noglow'), 'noGlow'); },
      trisPlace(name) { const from = wired.get(id + '.' + name); return from ? call(meshMore(from[0], from[1], 'place')) : (c.lib('noplace'), 'noPlace'); },
      pts(name) {
        const from = wired.get(id + '.' + name);
        if (!from) { c.lib('nopoint'); return 'noPoint'; }
        if (types.out(from[0], from[1]).type !== 'points') throw fail(`${title(id)}: "${name}" needs points (a Point Pattern, for example)`, id);
        if (def.hold && name === pointsIn(id)) { const s = seenOf(id); if (s) return call(seenReader(id, s)); } // (worked out once: seenOf)
        return call(output(from[0], from[1]));
      },
      // A row of the volume wired into an input, as the name of a function of a place in space: fn(p: vec3f) -> vec4f.
      // Nothing wired: nothing anywhere.
      vol(name, row = 'sdf') {
        const from = wired.get(id + '.' + name), none = row === 'sdf' ? ['volnone', 'volNone'] : ['volzero', 'volZero'];
        if (!from) { c.lib(none[0]); return none[1]; }
        if (types.out(from[0], from[1]).type !== 'volume') throw fail(`${title(id)}: "${name}" needs a volume (a Shape 3D, for example)`, id);
        return call(volume(from[0], from[1], row));
      },
      // The rows "color" and "look" of that volume as one function: fn(p: vec3f, k: i32) -> vec4f, the colour for k 0 and
      // the look for k 1. For who needs both at one place: called in a loop it stands in the kernel once, and a Volume
      // Combine then asks only once which of its two shapes is there ("pair" below).
      volPair(name) {
        const from = wired.get(id + '.' + name);
        if (!from) throw fail(`${title(id)}: "${name}" needs a volume`, id);
        return call(volumePair(from[0], from[1]));
      },
      // Can a ray ask that volume where it meets it (exact.js)? Only shapes that say so, joined by plain unions.
      exact: (name) => exact(wired.get(id + '.' + name)?.[0]),
      // The Shape 3D nodes at the ends of a union of unions that starts here, in order, as contexts; null when anything
      // else is on the way. For a hit of many shapes in one loop (exact.js).
      // The distance of this node's volume with its numbers read through u (a function of a parameter's name to kernel
      // text) in place of its own: for one function that stands for many shapes of one kind (exact.js).
      sdfWith: (u) => NODES[nodes[id].type].volume.sdf(new Proxy(c, { get: (t, k) => (k === 'u' ? u : t[k]) })),
      // A function of this node with arguments of its own: fn n_<id>_<suffix>(args) -> type.
      fnWith: (suffix, args, type, body) => call(emit(`n_${id}_${suffix}`, args, type, body)),
      // A row of this node's own volume (color, look, or pair for both), as the name of a function.
      // The function "hit", "lamp" or "medium" of this node's own volume (exact.js).
      rayOf: (kind) => call(volumeRay(id, 'out', kind)),
      volRow: (row) => call(row === 'pair' ? volumePair(id, 'out') : volume(id, 'out', row)),
      unionShapes() { const ids = unionShapes(id); if (ids) for (const s of ids) used.add(nodes[s].like || s); return ids && ids.map(context); },
      // The function "hit" or "lamp" of that volume, by its name: fn(o: vec3f, d: vec3f) -> vec4f (exact.js).
      volRay(name, kind) {
        const from = wired.get(id + '.' + name);
        if (!from) throw fail(`${title(id)}: "${name}" needs a volume`, id);
        return call(volumeRay(from[0], from[1], kind));
      },
      // The Mesh In nodes in that volume whose rays meet their triangles ("rays" on triangles, meshin.js): for each the
      // name of fn(o, d) -> vec4f, x how far a ray goes before it meets one (below 0: none), yzw the way that one faces.
      triRays(name) {
        const seen = new Set(), got = [], look = (key) => {
          const from = wired.get(key), at = from?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return;
          seen.add(at);
          if (n.type === 'meshin') {
            if (n.bypass || param(at)('rays') !== 'triangles') return;
            got.push(call(volumeRay(at, from[1], 'tris')));
            // (what the file of the model has, where this page has read it: core/meshlooks.js)
            const has = fileLookOf(param(at)('src'));
            if (has?.metal) got.metal = true;
            if (has?.metal || has?.maps) got.looks = true;
            return;
          }
          for (const i of def.in || []) if (i.type === 'volume' || n.type === 'null') look(at + '.' + i.name);
        };
        look(id + '.' + name);
        return got;
      },
      // How many shapes in that volume glow and can be asked for their light as a lamp, and how many glow at all.
      lampCount: (name, any = false) => lampCount(wired.get(id + '.' + name)?.[0], any),
      // Has any shape in that volume a colour of its own? Without one nobody needs to read the row "color".
      tinted(name) {
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return false;
          seen.add(at);
          if (!n.bypass && ((typeof def.tinted === 'function' ? def.tinted(n) : def.tinted) || def.params?.colour?.wakes && speaks(at, 'colour'))) return true; // (tinted: it always has one, as a Mesh In)
          return (def.in || []).some((i) => (i.type === 'volume' || n.type === 'null') && look(at + '.' + i.name)); // (a Null is also the port of a subnet)
        };
        return look(id + '.' + name);
      },
      // Has any shape in that volume an index of its own ("index" of a Shape 3D)? Then a ray keeps track of what it is in.
      dense(name) {
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return false;
          seen.add(at);
          if (!n.bypass && def.params?.ownIndex && speaks(at, 'ownIndex')) return true;
          return (def.in || []).some((i) => (i.type === 'volume' || n.type === 'null') && look(at + '.' + i.name));
        };
        return look(id + '.' + name);
      },
      // Has any shape in that volume a mist inside ("mist" of a Shape 3D, y of its row "heat")?
      misty(name) {
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return false;
          seen.add(at);
          if (!n.bypass && def.params?.mist && def.volume?.heat && speaks(at, 'mist')) return true;
          return (def.in || []).some((i) => (i.type === 'volume' || n.type === 'null') && look(at + '.' + i.name));
        };
        return look(id + '.' + name);
      },
      // Does any shape in that volume glow ("glow" of a Shape 3D and others, its row "heat")? Without one nobody reads that row.
      glows(name) {
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return false;
          seen.add(at);
          if (!n.bypass && def.params?.glow && def.volume?.heat && speaks(at, 'glow')) return true;
          return (def.in || []).some((i) => (i.type === 'volume' || n.type === 'null') && look(at + '.' + i.name));
        };
        return look(id + '.' + name);
      },
      // Has any shape in that volume a material of its own ("material", volume.js)? Without one nobody needs to read the row "look".
      // metal: only a material that can be a metal ("chrome", or "own" with its slider). What mirrors of such a shape
      // (rays.js) costs every other world nothing then: on WebGL2 each place that reads a row of the world is the whole
      // world written out once more, and a coral with a plastic letter took 43 s longer to build and lost the context.
      looked(name, metal = false) {
        const made = (n) => { const m = n.params?.material ?? 'none'; return metal ? m === 'chrome' || m === 'own' : m !== 'none'; };
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return false;
          seen.add(at);
          if (!n.bypass && def.volume?.look && (def.looked ? def.looked(n, metal) : made(n))) return true;
          return (def.in || []).some((i) => (i.type === 'volume' || n.type === 'null') && look(at + '.' + i.name));
        };
        return look(id + '.' + name);
      },
      // Is there a surface node (surfacespace.js) in that volume, so it has a row "layer"?
      layered(name) {
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return false;
          seen.add(at);
          if (!n.bypass && def.layered) return true;
          return (def.in || []).some((i) => (i.type === 'volume' || n.type === 'null') && (n.type !== 'volumecombine' || i.name === 'a') && look(at + '.' + i.name));
        };
        return look(id + '.' + name);
      },
      // The distance to the surface of the volume this node itself gives, as the name of a function.
      solid: () => call(volume(id, 'out')),
      // Is there one shape at most in that volume? Then it has one space of its own all over (the row "own"), without a seam.
      single(name) {
        const seen = new Set();
        for (let from = wired.get(id + '.' + name)?.[0]; from && !seen.has(from);) {
          seen.add(from);
          const n = nodes[from], ins = n.type === 'null' ? ['source'] : (NODES[n.type]?.in || []).filter((i) => i.type === 'volume').map((i) => i.name);
          const on = ins.map((k) => wired.get(from + '.' + k)?.[0]).filter(Boolean);
          if (on.length > 1 && !n.bypass) return false;
          from = on[0];
        }
        return true;
      },
      // Is there a Volume Displace, Volume Damage or Volume Deform anywhere in that volume?
      dented: (name) => dents(wired.get(id + '.' + name)?.[0]),
      // Is there a Volume Deform in it?
      warped: (name) => dents(wired.get(id + '.' + name)?.[0], ['volumedeform']),
      // Is there a node in it that says a distance of its own in w of the row "sdf" (volume.js)?
      longer: (name) => dents(wired.get(id + '.' + name)?.[0], ['volumedeform', 'volumedamage']),
      // Does the distance of that volume say how much smaller it is than it could be (y and z of the row "sdf", volume.js)?
      leans: (name) => leans(wired.get(id + '.' + name)?.[0]),
      told: (name) => leans(wired.get(id + '.' + name)?.[0]) && noisy(wired.get(id + '.' + name)?.[0]), // (a Volume Noise that says how far its skin really is)
      // Does a Smoke 3D in that volume keep a row of its own: "heat" (its "heat" is on) or "color" (its "colour" is on)?
      // Without one nobody needs to read that row. A node that keeps smoke says so itself ("keeps" in its definition) and
      // does not pass on what goes into it; the others pass on what they get.
      keeps(name, row) {
        const seen = new Set(), look = (key) => {
          const at = wired.get(key)?.[0], n = nodes[at], def = n && NODES[n.type];
          if (!def || seen.has(at)) return false;
          seen.add(at);
          if (!n.bypass && def.keeps) return !!def.keeps(n.params || {}, row);
          return (def.in || []).some((i) => (i.type === 'volume' || n.type === 'null') && look(at + '.' + i.name)); // (a Null is also the port of a subnet)
        };
        return look(id + '.' + name);
      },
      // The node that keeps the volume wired into an input in a box of cells (a Volume Cache, a Smoke 3D), by its id, or
      // null: then nobody knows how far it reaches.
      volBox(name) {
        const seen = new Set();
        for (let from = wired.get(id + '.' + name)?.[0]; from && !seen.has(from);) {
          seen.add(from);
          const n = nodes[from], d = NODES[n?.type], first = (d?.in || []).find((i) => i.type === 'volume');
          if (!d?.volume) return null;
          if (!n.bypass && (d.hold || d.state) && d.params.width && d.params.depth) return from;
          if (!n.bypass && (d.in || []).filter((i) => i.type === 'volume').length > 1) return null;
          from = first && wired.get(from + '.' + first.name)?.[0];
        }
        return null;
      },
      inFn(name) {
        const from = wired.get(id + '.' + name);
        if (!from) { c.lib('zero'); return 'zero4'; }
        field(name, from);
        return call(output(from[0], from[1]));
      },
      // xyz: the place in space of what it is asked for (a vec3f, or a function that gives it), for a field in space; points and
      // volumes say it by themselves.
      // For the first step of a hold on a grid coarser than the page's (cell c, scale c.scale > 1): the mean of its input at
      // the four corners of the cell, read from the grid of a pass in front of it when the chain in front is long
      // (PAIRED_FROM, pairedMemo); null when it is short: then the step asks the input itself, as it always did.
      paired(name) {
        const from = wired.get(id + '.' + name), s = scaleOf(id);
        if (!pairs || !from || !(s > 1) || node.like || node.twin || node.versions || !Number.isFinite(s * 4) || Math.round(s * 4) !== s * 4) return null;
        field(name, from);
        const long = writtenOf(output(from[0], from[1]));
        if (globalThis.PAIRED_LOG) globalThis.PAIRED_LOG.push({ id, long }); // (for tools/paired.mjs)
        if (long < PAIRED_FROM) return null; // (no call: the step does not read the chain then)
        if (!pairedMemo.has(id)) pairedMemo.set(id, new Map());
        pairedMemo.get(id).set(name, s);
        const g = `${grid(id)}_pair_${name}`;
        held.set(g, s / 2);
        now().reads.add(g);
        return `((${g}Raw(c * 2) + ${g}Raw(c * 2 + vec2i(1, 0)) + ${g}Raw(c * 2 + vec2i(0, 1)) + ${g}Raw(c * 2 + vec2i(1, 1))) * 0.25)`;
      },
      in(name, at = 'p', xyz = null) {
        const from = wired.get(id + '.' + name);
        const port = (def.in || []).find((i) => i.name === name);
        if (from) field(name, from);
        if (from) return convert(`${call(output(from[0], from[1]))}(${at3(from, at, xyz)})`, types.out(from[0], from[1]).type, port?.type || (name === 'mask' ? 'mono' : 'any'));
        const d = port?.default;
        return typeof d === 'function' ? d(c) : d || 'vec4f(0.0)';
      },
      // The Block Begin of a Block End that keeps a volume: a row of it as the name of a function.
      begin() {
        const b = Object.keys(nodes).find((k) => nodes[k].block === id && NODES[nodes[k].type]?.begin && !nodes[k].bypass);
        return b ? { vol: (row) => call(volume(b, 'out', row)) } : null;
      },
      // The Block End of a Block Begin. Asking for its output makes it a solver
      // of this graph, also when nothing else reads it.
      block() {
        const e = node.block, en = nodes[e], ed = en && NODES[en.type];
        if (!ed?.end || en.bypass) return null;
        return { id: e, type: en.params?.type ?? ed.params.type?.v, u: (k) => { call(output(e, 'out')); return `U.${e}_${k}`; }, out: () => call(output(e, 'out')),
          // For a volume: a choice of the End, and a row of what it holds as the name of a function.
          choice: (k) => String(param(e)(k)), vol: (row) => call(volume(e, 'out', row)),
          // For points: the rows as the End keeps them (its output dresses them up for showing).
          rows: () => { call(output(e, 'out')); for (const k of partsOf(e)) now().reads.add(`${grid(e)}_${k}`); return `${grid(e)}At`; },
          born: bornOf(e),
          // Does the block keep the normal (with c) and home (with d) of a point?
          keeps: (row) => partsOf(e).includes(row === 'home' ? 5 : 4) };
      },
      // For the node that draws a picture at every point: the numbers its Point Values ask for, as kernel text about the
      // point q in row i, and the line that lends them, from the names they have there. With them the picture differs per point.
      lends(name, most = 4) {
        const all = [], of = new Map();
        for (const k of lentTo(id, name)) {
          const kind = param(k)('by'), key = kind === 'name' ? 'name ' + String(param(k)('name')).trim() : kind;
          if (!of.has(key)) of.set(key, { by: kind, name: param(k)('name'), to: [] }), all.push(of.get(key));
          of.get(key).to.push(k);
        }
        if (all.length > most) throw fail(`${title(id)}: a picture at a point can use ${most} different numbers of that point${most < 4 ? ' when a Shade or an output such as "motion" reads it' : ''}, and here are ${all.length}`, all.flatMap((a) => a.to));
        return { n: all.length,
          texts: () => all.map((a) => {
            const text = { row: `f32(i) / max(f32(${manyOf(id, 'points')}) - 1.0, 1.0)`, random: 'rnd(i, 7u, 91u)', size: 'q.size * U.cell', speed: 'length(q.vel)', age: 'select(q.age, q.age / max(q.life, 0.0001), q.life > 0.0)' }[a.by];
            try { return text || c.own(a.name); } catch (e) { e.nodes = [...new Set(a.to.map((k) => nodes[k].like || k))]; throw e; } // (it is the Point Value that asks for a name these points do not have)
          }),
          line: (values) => all.map((a, i) => a.to.map((k) => `  ${lentVar(k)} = vec2f(${values[i]}, 1.0);\n`).join('')).join('') };
      },
      lent: () => lentVar(id),
      lib: (name) => now().libs.add(name),
      // A function of the code of a node (a helper an agent wrote beside its code): at the top of the kernel, named after
      // the node. uses: the helpers it calls (so they come first).
      helperName: (name) => `n_${id}_${name}`,
      helper: (name, args, type, body, uses = []) => call(emit(`n_${id}_${name}`, args, type, () => { for (const u of uses) call(`n_${id}_${u}`); return typeof body === 'function' ? body() : body; })), // (body: text, or a function that makes it, so what it calls counts for the helper)
      // All the shared kernel text there is, for the names a code may use (plaincode.js).
      libText: () => K_COMMON + Object.values(ALL_LIBS).join('\n'),
      fail: (message) => fail(`${nodes[id]?.title || title(id)}: ${message}`, id),
      read: (g) => now().reads.add(g),
      // args: more arguments after p, as kernel text (', a: vec4f')
      fn: (suffix, type, body, args = '') => { if (nodes[own].late) makes.set(`n_${id}_${suffix}`, id); return call(emit(`n_${id}_${suffix}`, 'p: vec2f' + args, type, body)); },
    };
    return c;
  }

  // One slider of a node with states as a function of where a point is along them: at, and base, the state its move
  // started from. base below 0: the points do not say that, so it is the one before "at", as for the slider "state".
  function eachOf(id, colour) {
    used.add(id);
    return call(emit(`n_${id}_each`, 'at: f32, base: f32', colour ? 'vec3f' : 'f32', () => {
      const c = context(id), n = +c.choice('n'), type = colour ? 'vec3f' : 'f32';
      const pick = (name, j) => `  var ${name}: ${type} = ${c.u('v0')};\n` + Array.from({ length: n - 1 }, (_, i) => `  if (${j} == ${i + 1}) { ${name} = ${c.u('v' + (i + 1))}; }\n`).join('');
      return `  var k: i32 = i32(clamp(floor(at), 0.0, ${n - 2}.0));
  var t: f32 = clamp(at, -0.5, ${n - 1}.5) - f32(k);
  if (base >= 0.0) { k = i32(base + 0.5) % ${n}; t = at - base; }
  let l: i32 = (k + 1) % ${n};
${pick('lo', 'k')}${pick('hi', 'l')}  if (t == 0.0) { return lo; }
  if (t == 1.0) { return hi; }
  return clamp(lo + (hi - lo) * t, ${colour ? 'vec3f(0.0), vec3f(1.0)' : `${c.u('low')}, ${c.u('high')}`});`;
    }));
  }
  // The body of a node that changes points, with the place of the point along the states right behind the line that
  // reads the point: before the node changes anything about it.
  function withEach(c, id, body) {
    const name = nodes[id].params?.[STATE_NAME] ?? 't', step = moveOf(name), from = wired.get(id + '.' + pointsIn(id));
    if (!from) return `  return ${c.pts(pointsIn(id))}(i);`;
    const at = c.own(name), base = namesOf(from[0])[step];
    const text = body(c), line = /^ *var q: Point = [^\n]*\n/.exec(text);
    if (!line && !text.includes('atState')) return text; // it hands the points on as they are
    if (!line) throw fail(`${title(id)}: its points cannot have a place of their own along the states: set "stateby" to "slider"`, id);
    return `${line[0]}  let atState: f32 = ${at};\n  let fromState: f32 = ${base ? `q.${base}` : '-1.0'};\n${text.slice(line[0].length)}`;
  }

  function output(id, out) {
    const node = nodes[id], def = node && NODES[node.type];
    if (!node) throw new Error('a wire comes from a node that is gone');
    if (!def) throw fail(`there is no node of type "${node.type}"`, id);
    const body = def.out?.[out] || def.parts?.[out]; // parts: what a Light gives a reader, no port of the editor
    if (!body) throw fail(`${def.title} has no output "${out}"`, id);
    // An output that gives points is a function of the row number.
    const pts = types.out(id, out).type === 'points';
    if (types.out(id, out).type === 'volume') return volume(id, out);
    if (types.out(id, out).type === 'mesh') return meshOut(id, out);
    if (types.out(id, out).type === 'curves') throw fail(`${def.title} gives curves, which are no picture yet: put a Rasterize behind it`, id);
    if ((node.bypass || (pts && isNull(id))) && !def.sink) {
      // Bypassed: whatever comes into the first input goes on as it is.
      return emit(`n_${id}_${out}`, pts ? 'i: u32' : 'p: vec2f', pts ? 'Point' : 'vec4f', () => {
        const from = def.in?.[0] && !def.in[0].aside && wired.get(id + '.' + def.in[0].name);
        if (pts && def.in?.[0]?.aside) { now().libs.add('nopoint'); return '  return noPoint(i);'; } // (aside: it is told about, and is not what goes through)
        if (def.in?.[0]?.type === 'curves') { if (pts) now().libs.add('nopoint'); return pts ? '  return noPoint(i);' : '  return vec4f(0.0);'; } // a bridge from Curves
        if (pts) return `  return ${call(output(from[0], from[1]))}(i);`;
        if (from && types.out(from[0], from[1]).type === 'points') throw fail(`${def.title} is bypassed, and points are no picture`, id);
        return `  return ${from ? call(output(from[0], from[1])) + '(p)' : 'vec4f(0.0)'};`;
      });
    }
    used.add(node.like || id);
    if (node.twin) used.add(node.twin);
    // A choice with keys: every version of the node, and a number that says which one counts now (choices.js).
    if (node.versions) return emit(`n_${id}_${out}`, pts ? 'i: u32' : 'p: vec2f', pts ? 'Point' : 'vec4f', () => {
      makes.set(`n_${id}_${out}`, id);
      let size = 1;
      const at = Object.entries(node.words).map(([k, words]) => { const t = `U.${id}_${k}` + (size > 1 ? ` * ${flt(size)}` : ''); size *= words.length; return t; });
      const give = (v) => (pts ? `${call(output(v, out))}(i)` : convert(`${call(output(v, out))}(p)`, types.out(v, out).type, types.out(id, out).type));
      return `  let k: f32 = ${at.join(' + ')};\n` + node.versions.map((v, i) => (i < node.versions.length - 1 ? `  if (k < ${i}.5) { return ${give(v)}; }` : `  return ${give(v)};`)).join('\n');
    });
    const made = (name) => emit(name, pts ? 'i: u32' : 'p: vec2f', pts ? 'Point' : 'vec4f', () => {
      makes.set(name, id);
      const c = context(id);
      if (def.pool) {
        if (!solvers.includes(id)) solvers.push(id);
        for (const k of partsOf(id)) { pools.set(`${grid(id)}_${k}`, { ks: partsOf(id), wide: wideOf(id) }); c.read(`${grid(id)}_${k}`); }
        gives.set(name, id);
      } else if (def.state || def.hold) {
        if (!solvers.includes(id)) solvers.push(id);
        if (def.hold) for (const st of stepsOf(id)) if (st.full) { held.set(grid(id) + (st.full === 'one' && st.to ? '_' + st.to : ''), st.half ? 'half' : st.twice && (st.splat || st.finer) ? 'finer' : 'full'); if (st.finer) for (const a of st.also || []) held.set(grid(id) + '_' + a, st.twice ? 'finer' : 'full'); if (st.full !== 'one') held.set(grid(id) + '_b', 'full'); if (st.full === 'three') held.set(grid(id) + '_c', 'full'); } // two pictures (a Scenes), or one
        else if (st.atlas) atlases.set(grid(id) + (st.to ? '_' + st.to : ''), st.atlas(c)); // a volume in slices
        else held.set(grid(id) + (st.to ? '_' + st.to : ''), scaleOf(id) * (st.scale || 1)); // a step may fill a coarser grid (a pyramid)
        else if (passesOf(id)) holdWide(id);
        else if (stateScale(id) !== 1) held.set(grid(id), stateScale(id)); // read as a grid of another size
        c.read(grid(id));
        gives.set(name, id);
      }
      c.body = now();
      try { return pts && node.params?.[STATE_BY] === 'name' ? withEach(c, id, body) : body(c); } catch (e) { if (e && !e.nodes) e.nodes = [node.like || id]; throw e; }
    });
    // Points into an Adjust node: its own text becomes a sum on one number (given), worked out for every point.
    if (perPoint(id)) return emit(`n_${id}_${out}`, 'i: u32', 'Point', () => {
      makes.set(`n_${id}_${out}`, id);
      const c = context(id), first = def.in[0].name, has = carried(def, c.choice).type;
      const inner = Object.assign(Object.create(c), { typeOf: (name) => (name === first ? has : c.typeOf(name)),
        in: (name, at) => (name === first ? c.convert('given', has, def.in[0].type || 'any') : c.in(name, at)) });
      // What the sum gives: as it says in "types", with the number of the point as its source.
      const t = def.types?.[out]?.type ?? def.types?.[out] ?? 'mono', of = (i) => inner.typeOf(i);
      const type = typeof t === 'string' ? t : t.param ? c.choice(t.param) : t.from ? of(t.from)
        : ['color', 'vector'].find((x) => t.widest.some((i) => of(i) === x)) || 'mono';
      try {
        const sum = c.fn(out + '_sum', 'vec4f', () => body(inner), ', given: vec4f');
        return pointBody(c, def, { sum: (p, given) => `${sum}(${p}, ${given})`, type, mask: autoMask(def) && wired.has(id + '.mask') ? `${c.in('mask', 'q.pos.xy')}.x` : '' });
      } catch (e) { if (e && !e.nodes) e.nodes = [node.like || id]; throw e; }
    });
    // (a part is no picture: the mask counts in what is made of it)
    if (!autoMask(def) || !wired.has(id + '.mask') || def.parts?.[out]) return made(`n_${id}_${out}`);
    // The mask: where it is 0 the source stays as it was. A node that changes
    // the type has no source to fall back on and gives nothing there.
    return emit(`n_${id}_${out}`, 'p: vec2f', 'vec4f', () => {
      makes.set(`n_${id}_${out}`, id);
      const c = context(id), first = def.in[0].name, from = wired.get(id + '.' + first);
      const mine = types.out(id, out).type, same = from && types.out(from[0], from[1]).type === mine;
      const raw = call(made(`n_${id}_${out}_all`));
      return `  let m: f32 = clamp(${c.in('mask')}.x, 0.0, 1.0);
  return ${same ? `mix(${call(output(from[0], from[1]))}(p), ${raw}(p), m)` : `${raw}(p) * m`};`;
    });
  }

  // Is this node one that changes a shape (only: which ones count), or is there one anywhere in the volume it gives?
  // Then a ray walks slower (volume.js).
  function dents(from, only = ['volumedisplace', 'volumedamage', 'volumedeform'], seen = new Set()) {
    if (!from || seen.has(from)) return false;
    seen.add(from);
    const n = nodes[from];
    if (only.includes(n.type) && !n.bypass) return true;
    return (n.type === 'null' ? ['source'] : (NODES[n.type]?.in || []).filter((i) => i.type === 'volume').map((i) => i.name)).some((k) => dents(wired.get(from + '.' + k)?.[0], only, seen));
  }
  // Does that node give such a distance itself? A Volume Combine hands it on when it only joins.
  function leans(from, seen = new Set()) {
    if (!from || seen.has(from)) return false;
    seen.add(from);
    const n = nodes[from], ins = n.type === 'null' ? ['source'] : (NODES[n.type]?.in || []).filter((i) => i.type === 'volume').map((i) => i.name), on = (k) => leans(wired.get(from + '.' + k)?.[0], seen);
    if (n.type === 'null' || n.bypass || n.type === 'voltransform') return !!ins.length && on(ins[0]); // (a Transform moves the distance it gets, as it is)
    if (n.type === 'volumenoise') return param(from)('bound') === 'tight'; // (a noise is no distance: on "tight" it says about how far its skin is)
    // (a subtract that only cuts where its mask says makes its distance smaller itself: volume.js, cutDepth)
    if (n.type === 'volumecombine' && param(from)('mode') === 'subtract' && param(from)('only') !== 'everywhere' && ['a', 'b', 'mask'].every((k) => wired.has(from + '.' + k))) return true;
    return ['volumedisplace', 'volumedamage', 'volumedeform'].includes(n.type) || n.type === 'volumecombine' && param(from)('mode') === 'union' && ['a', 'b'].every((k) => wired.has(from + '.' + k)) && ['a', 'b'].map(on).some(Boolean); // (more than two are a chain of twos by now: resolveCombines)
  }
  // Is there a Volume Noise on "tight" anywhere in this volume? (The occlusion of a Shade then reads how far the world really is.)
  function noisy(from, seen = new Set()) {
    if (!from || seen.has(from)) return false;
    seen.add(from);
    const n = nodes[from];
    if (n.type === 'volumenoise' && !n.bypass && param(from)('bound') === 'tight') return true;
    return (n.type === 'null' ? ['source'] : (NODES[n.type]?.in || []).filter((i) => i.type === 'volume').map((i) => i.name)).some((k) => noisy(wired.get(from + '.' + k)?.[0], seen));
  }
  // One row of a volume: a function of a place in space (volume.js). A row the node does not make comes from the
  // volume wired into its "through" input, or is the plain answer.
  function volume(id, out, row = 'sdf') {
    const given = isNull(id) && wired.get(id + '.source'); // a port of a subnet, or a Null: the volume behind it
    if (given && types.out(given[0], given[1]).type === 'volume') { used.add(nodes[id].like || id); return volume(given[0], given[1], row); }
    const node = nodes[id], def = node && NODES[node.type];
    if (!def?.volume) throw fail(`${def?.title || id} gives no volume`, id);
    if (node.versions) throw fail(`${def.title}: a choice of a volume node cannot have keys yet`, node.like || id);
    const name = `n_${id}_${out}` + (row === 'sdf' ? '' : '_' + row);
    const pass = (input) => { const from = input && wired.get(id + '.' + input); return from && types.out(from[0], from[1]).type === 'volume' ? `  return ${call(volume(from[0], from[1], row))}(p);` : null; };
    const plain = () => (row === 'sdf' ? `  return vec4f(1000000000.0);` : plainRow(row, `${call(volume(id, out))}(p).x`));
    if (node.bypass) return emit(name, 'p: vec3f', 'vec4f', () => pass((def.in || []).find((i) => i.type === 'volume')?.name) || (row === 'sdf' ? plain() : '  return vec4f(0.0);'));
    used.add(node.like || id);
    return emit(name, 'p: vec3f', 'vec4f', () => {
      makes.set(name, id);
      const c = context(id);
      // "rough": the distance for a node that asks it many times and needs no fine answer (a Volume Measure that looks
      // a radius away). A box of cells gives its nearest cell, one look instead of eight; every other node its distance.
      if (row === 'rough' && !def.volume.rough) return `  return ${call(volume(id, out))}(p);`;
      if (!def.volume[row]) return pass(def.volume.through) || plain();
      if (def.hold) {
        if (!solvers.includes(id)) solvers.push(id);
        for (const st of stepsOf(id)) if (st.atlas) atlases.set(grid(id) + (st.to ? '_' + st.to : ''), st.atlas(c)); else held.set(grid(id) + (st.to ? '_' + st.to : ''), scaleOf(id) * (st.scale || 1));
        c.read(grid(id));
        gives.set(name, id);
      } else if (def.state) {
        if (!solvers.includes(id)) solvers.push(id);
        for (const st of passesOf(id) || []) if (st.atlas) atlases.set(gridOf(id, st), st.atlas(c)); // (a state of one step has no list)
        c.read(grid(id));
        gives.set(name, id);
      }
      try { return def.volume[row](c); } catch (e) { if (e && !e.nodes) e.nodes = [node.like || id]; throw e; }
    });
  }

  // The triangles of a mesh, as a function of the number of a triangle (mesh.js). A node on the wire has no memory of its own.
  function meshOut(id, out) {
    const given = isNull(id) && wired.get(id + '.source'); // a port of a subnet, or a Null: the mesh behind it
    if (given && types.out(given[0], given[1]).type === 'mesh') { used.add(nodes[id].like || id); return meshOut(given[0], given[1]); }
    const node = nodes[id], def = node && NODES[node.type], body = def?.out?.[out];
    if (!body) throw fail(`${def?.title || id} gives no mesh`, id);
    if (node.versions) throw fail(`${def.title}: a choice of a mesh node cannot have keys yet`, node.like || id);
    const name = `n_${id}_${out}`;
    if (node.bypass) return emit(name, 'i: u32', 'Tri', () => {
      const first = (def.in || []).find((i) => i.type === 'mesh'), from = first && wired.get(id + '.' + first.name);
      if (from && types.out(from[0], from[1]).type === 'mesh') return `  return ${call(meshOut(from[0], from[1]))}(i);`;
      now().libs.add('tri'); now().libs.add('notri');
      return '  return noTri(i);';
    });
    used.add(node.like || id);
    return emit(name, 'i: u32', 'Tri', () => {
      makes.set(name, id);
      const c = context(id);
      c.lib('tri');
      try { return body(c); } catch (e) { if (e && !e.nodes) e.nodes = [node.like || id]; throw e; }
    });
  }

  // The other things a mesh says of itself (see trisPick, trisMany and trisPlace): def.pick[out], def.many[out] and
  // def.place[out] of its node.
  function meshMore(id, out, kind) {
    const given = isNull(id) && wired.get(id + '.source');
    if (given && types.out(given[0], given[1]).type === 'mesh') { used.add(nodes[id].like || id); return meshMore(given[0], given[1], kind); }
    const node = nodes[id], def = node && NODES[node.type], body = def?.[kind]?.[out];
    const [args, ret] = kind === 'pick' ? ['u: f32', 'u32'] : kind === 'place' ? ['q: vec4f', 'vec4f'] : kind === 'glow' ? ['i: u32', 'vec4f'] : ['i: u32', 'f32'];
    const arg = args.split(':')[0];
    const name = `n_${id}_${out}_${kind}`;
    if (node?.bypass) {
      const first = (def.in || []).find((i) => i.type === 'mesh'), from = first && wired.get(id + '.' + first.name);
      if (from && types.out(from[0], from[1]).type === 'mesh') return emit(name, args, ret, () => `  return ${call(meshMore(from[0], from[1], kind))}(${arg});`);
    }
    if (!body) throw fail(`${def?.title || id}: its mesh cannot be ${kind === 'pick' ? 'scattered on' : kind === 'place' ? 'asked where its objects are' : kind === 'glow' ? 'asked where it glows (wire the "mesh" of a Mesh In)' : 'counted'} yet`, node?.like || id);
    used.add(node.like || id);
    return emit(name, args, ret, () => {
      makes.set(name, id);
      const c = context(id);
      try { return body(c); } catch (e) { if (e && !e.nodes) e.nodes = [node.like || id]; throw e; }
    });
  }

  // Does every node of that volume say where a ray meets it (exact.js)?
  function exact(from, deep = 0) {
    const n = nodes[from], def = n && NODES[n.type];
    if (!def || deep > 64) return false;
    if (n.type === 'null') return exact(wired.get(from + '.source')?.[0], deep + 1);
    if (!def.volume) return false;
    const ins = (def.in || []).filter((i) => i.type === 'volume').map((i) => i.name);
    if (n.bypass) return !!ins.length && exact(wired.get(from + '.' + ins[0])?.[0], deep + 1);
    if (!def.volume.hit) return false;
    return def.volume.exact ? def.volume.exact(param(from), (k) => (wired.has(from + '.' + k) ? exact(wired.get(from + '.' + k)[0], deep + 1) : null)) : true;
  }
  function unionShapes(from, deep = 0) {
    const n = nodes[from];
    if (!n || n.bypass || deep > 64) return null;
    if (n.type === 'shape3d') return [from];
    if (n.type !== 'volumecombine' || param(from)('mode') !== 'union') return null;
    const parts = ['a', 'b'].map((k) => wired.get(from + '.' + k)).filter(Boolean).map((w) => (w[1] === 'out' ? unionShapes(w[0], deep + 1) : null));
    return parts.length && parts.every(Boolean) ? parts.flat() : null;
  }
  function lampCount(from, any, deep = 0) {
    const n = nodes[from], def = n && NODES[n.type];
    if (!def || deep > 64) return 0;
    const ins = n.type === 'null' ? ['source'] : (def.in || []).filter((i) => i.type === 'volume').map((i) => i.name);
    if (n.bypass) return ins.length ? lampCount(wired.get(from + '.' + ins[0])?.[0], any, deep + 1) : 0;
    const own = def.params?.glow && def.volume?.heat && speaks(from, 'glow') && (any || (!!def.volume.lamp && (!def.volume.lampable || def.volume.lampable(param(from))))) ? 1 : 0;
    return own + ins.reduce((sum, k) => sum + lampCount(wired.get(from + '.' + k)?.[0], any, deep + 1), 0);
  }
  // The function "hit" or "lamp" of a volume (exact.js). A node that does not make it hands on that of the volume it lets
  // through, or says there is nothing.
  function volumeRay(id, out, kind) {
    const given = isNull(id) && wired.get(id + '.source');
    if (given && types.out(given[0], given[1]).type === 'volume') { used.add(nodes[id].like || id); return volumeRay(given[0], given[1], kind); }
    const node = nodes[id], def = node && NODES[node.type];
    if (!def?.volume) throw fail(`${def?.title || id} gives no volume`, id);
    const ray = kind === 'hit' || kind === 'tris', name = `n_${id}_${out}_${kind}`, args = ray ? 'o: vec3f, d: vec3f' : 'o: vec3f, r: vec3f', none = ray ? '  return vec4f(-1.0, 0.0, 0.0, 0.0);' : '  return vec4f(0.0);';
    const pass = (input) => { const from = input && wired.get(id + '.' + input); return from && types.out(from[0], from[1]).type === 'volume' ? `  return ${call(volumeRay(from[0], from[1], kind))}(o, ${kind === 'hit' ? 'd' : 'r'});` : null; };
    if (node.bypass) return emit(name, args, 'vec4f', () => pass((def.in || []).find((i) => i.type === 'volume')?.name) || none);
    used.add(node.like || id);
    return emit(name, args, 'vec4f', () => {
      makes.set(name, id);
      if (!def.volume[kind]) return pass(def.volume.through) || none;
      const c = context(id);
      try { return def.volume[kind](c); } catch (e) { if (e && !e.nodes) e.nodes = [node.like || id]; throw e; }
    });
  }

  // The rows "color" and "look" of a volume as one function of a place and a number (0: color, 1: look). A node that makes
  // neither hands on the pair of the volume it lets through; a node with a "pair" of its own (Volume Combine) writes what
  // both rows share once; every other node answers with its two rows.
  function volumePair(id, out) {
    const given = isNull(id) && wired.get(id + '.source');
    if (given && types.out(given[0], given[1]).type === 'volume') { used.add(nodes[id].like || id); return volumePair(given[0], given[1]); }
    const node = nodes[id], def = node && NODES[node.type];
    if (!def?.volume) throw fail(`${def?.title || id} gives no volume`, id);
    const name = `n_${id}_${out}_pair`;
    const rows = () => `  if (k == 0) { return ${call(volume(id, out, 'color'))}(p); }\n  return ${call(volume(id, out, 'look'))}(p);`;
    const pass = (input) => { const from = input && wired.get(id + '.' + input); return from && types.out(from[0], from[1]).type === 'volume' ? `  return ${call(volumePair(from[0], from[1]))}(p, k);` : null; };
    if (node.bypass) return emit(name, 'p: vec3f, k: i32', 'vec4f', () => pass((def.in || []).find((i) => i.type === 'volume')?.name) || '  return vec4f(0.0);');
    if (node.versions) return emit(name, 'p: vec3f, k: i32', 'vec4f', rows); // (the rows say what is wrong with it)
    used.add(node.like || id);
    return emit(name, 'p: vec3f, k: i32', 'vec4f', () => {
      makes.set(name, id);
      if (def.volume.pair) { const c = context(id); try { return def.volume.pair(c); } catch (e) { if (e && !e.nodes) e.nodes = [node.like || id]; throw e; } }
      return !def.volume.color && !def.volume.look && pass(def.volume.through) || rows();
    });
  }

  // ------------------------------------------------------------- the image
  // A graph may hold several Outputs (a landscape and a portrait, say): graph.output names the one
  // that is shown, the first one without it.
  const sink = sinkOf(graph, NODES);
  // A lamp is no picture: displaying a Light shows the Output, lit by it.
  const lampShown = (id) => { const d = NODES[nodes[id].type]; return d?.types?.[Object.keys(d.out || {})[0]] === 'light'; };
  const view = graph?.view && nodes[graph.view] && !NODES[nodes[graph.view].type]?.sink && !lampShown(graph.view) ? graph.view : null;
  if (!view && !sink) throw new Error('the graph has no Output node');
  emit('compose', 'px: vec2f, sum: vec4f', 'vec4f', () => {
    let root;
    if (view) {
      const outs = Object.keys(NODES[nodes[view].type]?.out || {});
      const first = outs.includes(graph.viewOut) ? graph.viewOut : outs[0]; // viewOut: which output is shown
      if (!first) throw fail(`${title(view)} has nothing to show`, view);
      if (types.out(view, first).type === 'points') throw fail(`${title(view)} gives points, which are no picture yet: display the Render Points behind it`, view);
      const shown = `${call(output(view, first))}(gpos)`, as = seeAs(types.out(view, first).label);
      if (as) now().libs.add(as === 'seeId' ? 'seeid' : 'see');
      root = as ? `${as}(${shown})` : convert(shown, types.out(view, first).type, 'color');
    } else {
      used.add(sink);
      const c = context(sink);
      root = c.in('source', 'gpos');
    }
    now().libs.add('mask'); now().reads.add('mask');
    return `  let gpos: vec2f = ${J ? `(px${J})` : 'px'} / U.render * U.view / U.cell;
  let v: vec4f = ${root};
  // The picture as it is: colour times coverage, and the coverage.
  var col: vec3f = min(max(v.rgb, vec3f(0.0)), vec3f(1.0));
  var a: f32 = clamp(v.a, 0.0, 1.0);
  if (U.showMask > 0.5) {
    let m: vec4f = maskAt(vec2i(floor(gpos)));
    col = col + vec3f(m.r, m.g, m.b) * 0.5;
    a = max(a, max(m.r, max(m.g, m.b)) * 0.5);
  }
  let dither: f32 = rnd(u32(px.x), u32(px.y), 3u) - 0.5;
  return vec4f(max(col + dither / 255.0, vec3f(0.0)), a);`;
  });

  // ------------------------------------------------------------ the solvers
  // Building one solver can bring in the next, so walk the list as it grows.
  let built = 0;
  function buildSolvers() {
    for (; built < solvers.length; built++) {
      const id = solvers[built], def = NODES[nodes[id].type];
      if (def.hold) {
        // One pass per step, each into a grid of the node. p is the place in
        // cells of the page, whatever the scale of the grid.
        stepsOf(id).forEach((st, k) => {
          if (st.again !== undefined) return; // the kernel of an earlier step
          // A step that draws points: every point as a small square.
          if (st.splat) {
            emit(`h_${id}_${k}_f`, `uv: vec2f, col: vec4f, fw: f32${st.more ? `, more: vec${st.more === 4 ? 4 : 2}f` : ''}`, 'vec4f', () => st.frag(context(id)));
            if (st.z) emit(`h_${id}_${k}_z`, `uv: vec2f, col: vec4f, fw: f32${st.more ? `, more: vec${st.more === 4 ? 4 : 2}f` : ''}`, 'f32', () => st.z(context(id)));
            emit(`h_${id}_${k}`, 'i: u32, corner: vec2f', 'Splat', () => { call(`h_${id}_${k}_f`); if (st.z) call(`h_${id}_${k}_z`); return st.splat(context(id)); });
            return;
          }
          // A step in which every point adds to the cells around it.
          if (st.scatter) {
            emit(`h_${id}_${k}_q`, 'i: u32', 'Point', () => st.point(context(id)));
            emit(`h_${id}_${k}`, 'q: Point, k: u32', 'Splat', () => { call(`h_${id}_${k}_q`); return st.scatter(context(id)); });
            return;
          }
          emit(`h_${id}_${k}`, 'c: vec2i', 'vec4f', () =>
            (st.full ? `  let p: vec2f = (vec2f(c) + 0.5) / ${st.twice ? `(U.render * ${FINER})` : st.half ? '(U.render * 0.5)' : 'U.render'} * U.view / U.cell;\n` : `  let p: vec2f = (vec2f(c) + 0.5) * ${flt(scaleOf(id) * (st.scale || 1))};\n`) + st.body(context(id)));
        });
        // Its input at the corners of its cells, worked out once (pairedMemo): at the place of every texel of a grid twice as fine.
        for (const [name, sc] of pairedMemo.get(id) || []) emit(`h_${id}_pair_${name}`, 'c: vec2i', 'vec4f', () => `  let p: vec2f = (vec2f(c) + 0.5) * ${flt(sc / 2)};\n  return ${context(id).in(name)};`);
        // The points it works on, worked out once for all its steps and for what comes after it (seenOf): up to four parts a pass.
        const s = seenMemo.get(id);
        if (s && fns.has(s.reader)) for (const ks of byOuts(s.ks)) emit(`h_${id}_seen${ks[0]}`, 'c: vec2i', 'vec4f', () => `  let i: u32 = u32(c.y * ${s.wide} + c.x);
  let q: Point = ${call(output(s.from[0], s.from[1]))}(i);
${ks.slice(1).map((k, j) => `  more${j + 1} = ${POOL_PART[k]};\n`).join('')}  return ${POOL_PART[ks[0]]};`);
        continue;
      }
      if (def.pool) {
        // A pool of points: the step gives the new point of a row; a pass writes up to four of its parts (four, or more
        // when the extra rows are read) and works the step out once for them, all reading the state of the step before.
        emit(`s_${id}`, 'i: u32', 'Point', () => def.pool.step(context(id)));
        for (const ks of byOuts(partsOf(id))) emit(`s_${id}_${ks[0]}`, 'c: vec2i', 'vec4f', () => `  let i: u32 = u32(c.y * ${wideOf(id)} + c.x);
  let q: Point = ${call(`s_${id}`)}(i);
${ks.slice(1).map((k, j) => `  more${j + 1} = ${POOL_PART[k]};\n`).join('')}  return ${POOL_PART[ks[0]]};`);
        continue;
      }
      if (passesOf(id)) {
        passesOf(id).forEach((st, k) => {
          if (st.splat) {
            const more = st.more ? `, more: vec${st.more === 4 ? 4 : 2}f` : '';
            emit(`s_${id}_${k}_f`, `uv: vec2f, col: vec4f, fw: f32${more}`, 'vec4f', () => st.frag(context(id)));
            return emit(`s_${id}_${k}`, 'i: u32, corner: vec2f', 'Splat', () => { call(`s_${id}_${k}_f`); return st.splat(context(id)); });
          }
          if (!st.scatter) return emit(`s_${id}_${k}`, 'c: vec2i', 'vec4f', () => { now().reads.add(gridOf(id, st)); return (st.size ? '' : `  let p: vec2f = (vec2f(c) + 0.5) * ${flt(stateScale(id))};\n`) + st.body(context(id)); });
          emit(`s_${id}_${k}_q`, 'i: u32', 'Point', () => st.point(context(id)));
          emit(`s_${id}_${k}`, 'q: Point, k: u32', 'Splat', () => { call(`s_${id}_${k}_q`); return st.scatter(context(id)); });
        });
        continue;
      }
      emit(`s_${id}`, 'c: vec2i', 'vec4f', () => {
        now().reads.add(grid(id));
        const sc = stateScale(id);
        return (sc === 1 ? '  let p: vec2f = vec2f(c) + 0.5;\n' : `  let p: vec2f = (vec2f(c) + 0.5) * ${flt(sc)};\n`) + def.state.step(context(id));
      });
    }
  }
  // A node that tells the page something (Event Out) takes part although
  // nothing reads it: index.js looks at its grid a few times per second.
  const events = [];
  for (const id of Object.keys(nodes)) {
    const def = NODES[nodes[id].type];
    if (!def?.event || nodes[id].bypass) continue;
    output(id, Object.keys(def.out)[0]);
    events.push({ id, grid: grid(id), key: id + '_name', name: String(nodes[id].params?.name ?? def.params.name.v), ...(def.osc ? { osc: String(nodes[id].params?.bridge ?? def.params.bridge.v) } : null) });
  }
  // (and what an Event Out that is heard counts)
  const heard = Object.keys(nodes).filter((id) => nodes[id].heardInput);
  // What the runtime does itself when a Restart or a Play Sound is heard (restart.js): a Play Sound brings its sound, and
  // the keys of its sliders, so a slider is heard at once (they are numbers of the page only when the node takes part).
  const doesOf = (id) => (nodes[id].type !== 'playsound' ? {} : { sound: { what: String(param(id)('sound')), src: String(param(id)('src') || ''),
    ...Object.fromEntries(['volume', 'pitch', 'vary', 'seed'].map((k) => [k, +param(id)(k)])), keys: Object.fromEntries(['volume', 'pitch', 'vary', 'seed'].map((k) => [k, id + '_' + k])) } });
  for (const id of heard) { const i = nodes[id].heardInput; output(i.log || i.node, i.log ? 'out' : i.out); if (i.value) output(i.value.log || i.value.node, i.value.log ? 'out' : { director: 'state', menu: 'scene' }[nodes[i.value.node]?.type] || 'out'); }
  const watched = (graph.watched || []).filter((x) => nodes[x.id]);
  for (const x of watched) output(x.id, 'out');
  buildSolvers();
  // Where the number on "pick" of a Scenes comes from takes part too, though no kernel asks for it.
  for (const id of solvers) if (NODES[nodes[id].type].scenes) {
    if (nodes[id].pickLog) output(nodes[id].pickLog, 'out');
    if (nodes[id].pickFrom) output(nodes[id].pickFrom.node, nodes[id].pickFrom.out || ({ director: 'state', menu: 'scene' }[nodes[nodes[id].pickFrom.node].type] || 'out'));
    if (nodes[id].spaceFrom) output(nodes[id].spaceFrom.log || nodes[id].spaceFrom.node, nodes[id].spaceFrom.log ? 'out' : 'w0'); // (its sliders are numbers the runtime has)
    buildSolvers(); // (this can bring in the next Scenes: the list grows while it is walked)
  }
  // So does what a Director reads.
  const directors = Object.keys(nodes).filter((id) => nodes[id].type === 'director' && nodes[id].cueInputs);
  for (const id of directors) {
    for (const i of Object.values(nodes[id].cueInputs)) output(i.log || i.node, i.log ? 'out' : i.out || { director: 'state', menu: 'scene' }[nodes[i.node].type] || 'out');
    output(id, 'state');
    buildSolvers();
  }
  // (the Events a Director or an Event reads at the step itself: worked out before it)
  const needsOf = (id) => [...new Set(Object.values(nodes[id].cueInputs || {}).filter((i) => i.node && nodes[i.node]?.type === 'event').map((i) => i.node))];
  // … and what an Event reads (event.js): it is worked out by the same clock.
  const eventNodes = Object.keys(nodes).filter((id) => nodes[id].type === 'event' && nodes[id].cueInputs);
  for (const id of eventNodes) {
    for (const i of Object.values(nodes[id].cueInputs)) output(i.log || i.node, i.log ? 'out' : i.out || { director: 'state', menu: 'scene' }[nodes[i.node].type] || 'out');
    output(id, 'age');
    buildSolvers();
  }

  // A Menu stands on the page, wired or not.
  const menus = Object.keys(nodes).filter((id) => nodes[id].type === 'menu' && !nodes[id].bypass && !nodes[id].twin);
  for (const id of menus) used.add(id);
  // So does an HTML node (html.js).
  const htmls = Object.keys(nodes).filter((id) => nodes[id].type === 'html' && !nodes[id].bypass && !nodes[id].twin);
  for (const id of htmls) used.add(id);
  // A Style Mode works on every node, so nothing has to be wired to it.
  const modes = Object.keys(nodes).filter((id) => nodes[id].type === 'stylemode' && !nodes[id].bypass && !nodes[id].twin);
  for (const id of modes) { const from = nodes[id].amountFrom; if (from?.node) output(from.node, from.out); output(id, 'out'); buildSolvers(); }
  // … and what a Text says that only the video card knows. Its other numbers: tells (curves/run.js).
  const sayLogs = [], tells = [];
  // (the same for the knobs of the Comp nodes, and what they read may hold a Comp again: the list grows then)
  const speak = (id) => { for (const [name, s] of Object.entries(nodes[id].says || {})) {
    if (s.log) { output(s.log, 'out'); buildSolvers(); sayLogs.push({ id, name, node: s.log, range: s.range }); }
    else { if (nodes[s.from[0]].type === 'director') { output(s.from[0], 'state'); buildSolvers(); } tells.push({ id, name, from: s.from, range: s.range }); }
  } };
  for (const id of onPage()) speak(id);
  for (const id of comps) speak(id);
  for (const id of Object.keys(nodes)) if (nodes[id].type === 'pose' && !nodes[id].bypass) speak(id); // (what moves the pins of a Pose: core/paints.js)
  for (const id of htmls) speak(id);
  // … and what moves the masks of a Layout.
  for (const id of Object.keys(nodes)) if (nodes[id].type === 'layout' && !nodes[id].bypass && nodes[id].says) speak(id);

  // The Blend Spaces that mix the states of a Text (spacelog.js): the numbers they go by, and what is written down.
  const spaced = new Map();
  for (const id of onPage()) if (nodes[id].spaceFrom) { const { node, log } = nodes[id].spaceFrom; spaced.set(node, log); if (log) { output(log, 'out'); buildSolvers(); } }

  // What a saved track was made of, as a short text: the nodes in front of a tracker with all their values, and its own.
  // It goes by the order in which they are met and not by their names, so moving nodes into a subnet changes nothing.
  const LOOKS_ONLY = ['track', 'size', 'colour', 'which', 'motion', 'sync', 'smooth', 'hold', 'fade'];
  const signer = (id, before) => {
    const list = [id, ...[...before].filter((x) => x !== id)], at = new Map(list.map((x, i) => [x, i])), live = [];
    const parts = list.map((x) => {
      const n = nodes[x], def = NODES[n.type], own = x === id, ks = Object.keys(def.params || {}).filter((k) => !(own && LOOKS_ONLY.includes(k) && !(k === 'smooth' && def.tracks === 'blob')) && !['iw', 'ih', 'n'].includes(k));
      for (const k of ks) if (typeof def.params[k].v !== 'string' && !n.keys?.[k]) live.push([`${x}_${k}`, n.params?.[k] ?? def.params[k].v]);
      return [n.type, !!n.bypass, ks.filter((k) => typeof def.params[k].v === 'string').map((k) => String(n.params?.[k] ?? def.params[k].v)), n.keys || 0, (graph.wires || []).filter((w) => w.to[0] === x && at.has(w.from[0])).map((w) => [at.get(w.from[0]), w.from[1], w.to[1], w.range || 0])];
    });
    const text = JSON.stringify(parts);
    return (opt, more = '') => { const s = text + JSON.stringify(live.map(([k, v]) => { const q = opt[k] ?? v; return typeof q === 'number' ? Math.round(q * 1e4) / 1e4 : q; })) + more; let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const q = s.charCodeAt(i); a = Math.imul(a ^ q, 16777619); b = (Math.imul(b, 33) + q) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  };

  // The picture a model looks at: a pass of its own into a grid as large as the picture, that the runtime asks for
  // whenever the model can take the next one. It is no part of a frame, and neither is the model.
  // (a tracker whose points only plain code asks for, such as a Text with them in "data", is one of them as well)
  if (Object.keys(nodes).some((id) => NODES[nodes[id].type]?.tracks && pixels(id))) for (const id of Object.keys(nodes)) {
    const def = NODES[nodes[id].type];
    if (nodes[id].bypass || !(def?.asks || def?.reorders)) continue;
    for (const k of def.asks || ['points', 'who']) { let q = wired.has(`${id}.${k}`) && knownOf(...wired.get(`${id}.${k}`)); while (q?.of) q = q.of; if (q?.track && !models.includes(q.track)) { used.add(q.track); models.push(q.track); } }
  }
  // A Trace with a picture in it and a wire out of it: its picture is looked at as that of a tracker is.
  for (const [id, n] of Object.entries(nodes)) if (NODES[n.type]?.traces && !n.bypass && wired.has(id + '.source') && (graph.view === id || (graph.wires || []).some((w) => w.from[0] === id)) && !models.includes(id)) models.push(id);
  for (let k = 0; k < models.length; k++) { // (the list grows when one looks at what another one made)
    const id = models[k];
    const side = trackSide(id);
    if (side && pixels(id)) {
      emit('feed_' + id, 'c: vec2i', 'vec4f', () => seesOf(context(id), NODES[nodes[id].type].tracks, side));
      // For "sync" the picture itself is drawn as well, and shown when the tracker is done with it (only when it is asked for: see "passes").
      {
        emit('full_' + id, 'c: vec2i', 'vec4f', () => `  let p: vec2f = (vec2f(c) + 0.5) / U.render * U.view / U.cell;\n  return ${context(id).in('source')};`);
        emit('seen_' + id, 'c: vec2i', 'vec4f', () => { now().reads.add('full_' + id); return `  return full_${id}Raw(c);`; });
      }
    }
    // A tracker looks at the whole canvas, made to fit in a square: from the corner, the mean of four places per pixel.
    else if (side) emit('feed_' + id, 'c: vec2i', 'vec4f', () => `  let k: f32 = max(U.view.x, U.view.y) / (${side}.0 * U.cell);
  let p: vec2f = vec2f(c) * k;
  if (p.x * U.cell >= U.view.x || p.y * U.cell >= U.view.y) { return vec4f(0.0); }
  return (${['0.25, 0.25', '0.75, 0.25', '0.25, 0.75', '0.75, 0.75'].map((o) => context(id).in('source', `(p + vec2f(${o}) * k)`)).join(' + ')}) * 0.25;`);
    else emit('feed_' + id, 'c: vec2i', 'vec4f', () => `  let p: vec2f = (vec2f(c) + 0.5) / U.render * U.view / U.cell;\n  return ${context(id).in('source')};`);
    buildSolvers();
  }

  // The cooked mesh nodes (cook.js) that the GPU reads, and those they cook from, upstream first: for core/cooks.js. A mesh
  // that comes into one from a live node is drawn by a pass of its own into a grid that is read back (a still copy, made
  // again when the signature of that chain changes).
  const cookList = [];
  {
    const upstreamOf = (id) => { const seen = new Set([id]), at = [id]; while (at.length) { const x = at.pop(); for (const w of graph.wires || []) if (w.to[0] === x && nodes[w.from[0]] && !seen.has(w.from[0])) { seen.add(w.from[0]); at.push(w.from[0]); } } return seen; };
    const done = new Set();
    const visit = (id) => {
      if (done.has(id)) return;
      done.add(id);
      const ins = [];
      for (const i of NODES[nodes[id].type].in || []) {
        const from = wired.get(id + '.' + i.name);
        if (!from) continue;
        if (i.type === 'curves') { ins.push({ name: i.name, curves: true }); continue; }
        if (i.type === 'volume') { // (its distances in the box of the node, read back: a still copy, again when a number of the chain or of the box changes)
          const N = +param(id)('detail'), g = `bake_${id}_${i.name}`, chain = signer(from[0], upstreamOf(from[0])), box = signer(id, new Set([id]));
          emit(g, 'c: vec2i', 'vec4f', () => fieldBody(context(id), i.name, N));
          ins.push({ name: i.name, field: { pass: g, grid: g, n: N, rows: Math.ceil(N ** 3 / FIELD_ACROSS), from: from[0], title: title(from[0]), sig: (o) => chain(o) + '/' + box(o) } });
          continue;
        }
        let src = from;
        while (src && nodes[src[0]]?.type === 'null') src = wired.get(src[0] + '.source');
        if (src && NODES[nodes[src[0]]?.type]?.cook && !nodes[src[0]].bypass) { visit(src[0]); ins.push({ name: i.name, cook: src[0] }); continue; }
        // (a cooked node further up, behind live ones, cooks first: its grid is what the still copy reads)
        const ups = [...upstreamOf(from[0])].filter((up) => NODES[nodes[up]?.type]?.cook && !nodes[up].bypass && up !== id);
        for (const up of ups) visit(up);
        const n = Math.max(0, countOf(from[0], null, new Set())), g = `bake_${id}_${i.name}`;
        emit(g, 'c: vec2i', 'vec4f', () => bakeBody(context(id), i.name, n));
        ins.push({ name: i.name, bake: { pass: g, grid: g, n, rows: cookRows(n), from: from[0], title: title(from[0]), sig: signer(from[0], upstreamOf(from[0])), ...(ups.length ? { ups } : null) } });
      }
      const groups = Object.fromEntries(madeBy(nodes[id].type, param(id)).filter(([, n]) => groupBits.has(n)).map(([k, n]) => [k, 2 ** (groupBits.get(n) - 1)]));
      cookList.push({ id, kind: nodes[id].type, title: title(id), ins, ...(Object.keys(groups).length ? { groups } : null), grid: cookGrids.has(id) ? 'cook_' + id : null, most: cookGrids.get(id) || triCount(param(id)('triangles'), level) });
    };
    for (const id of [...cookGrids.keys()]) visit(id);
    // (the grid of one that only a still copy reads is known once that copy is made)
    for (const c of cookList) if (cookGrids.has(c.id)) { c.grid = 'cook_' + c.id; c.most = cookGrids.get(c.id); }
    if (cookList.length) buildSolvers();
  }
  // Every Mesh Out (meshout.js): what comes in, drawn into a grid of the cook layout when a file is asked for.
  const meshOuts = [];
  for (const id of used) if (nodes[id].type === 'meshout' && !nodes[id].bypass && wired.get(id + '.mesh')) {
    const from = wired.get(id + '.mesh'), n = Math.max(0, countOf(from[0], null, new Set())), g = `bake_${id}_mesh`;
    emit(g, 'c: vec2i', 'vec4f', () => bakeBody(context(id), 'mesh', n));
    const parts = param(id)('groups') === 'parts' ? [...groupBits].sort((x, y) => x[0].localeCompare(y[0])).map(([name, bit]) => [name, 2 ** (bit - 1)]) : [];
    meshOuts.push({ id, pass: g, grid: g, n, rows: cookRows(n), ...(parts.length ? { groups: parts } : null) });
  }
  // The mesh wire the studio inspects (graph.meshLook: [node, output], only while one is open): four cells per triangle,
  // drawn and read when it is asked for (index.js meshLook). Every other graph has none, and keeps its kernel text.
  let meshLook = null;
  {
    const LOOK_ACROSS = 256;
    const [lid, lout] = Array.isArray(graph?.meshLook) ? graph.meshLook : [];
    if (lid && nodes[lid] && used.has(lid) && !nodes[lid].bypass && types.out(lid, lout)?.type === 'mesh') {
      const n = Math.max(0, countOf(lid, null, new Set())), rows = Math.max(1, Math.ceil(n / LOOK_ACROSS));
      emit('meshlook', 'c: vec2i', 'vec4f', () => {
        const c = context(lid); c.lib('tri');
        if (sopGraph) c.lib('sopkit');
        const f = call(meshOut(lid, lout)), sum = (v) => `dot(abs(t.${v}a) + abs(t.${v}b) + abs(t.${v}c), vec2f(1.0))`;
        return `  let j: i32 = c.y * ${LOOK_ACROSS} + c.x / 4;
  let k: i32 = c.x % 4;
  if (j >= ${n}) { return vec4f(0.0); }
  let t: Tri = ${f}(u32(j));
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  if (k == 0) { return vec4f((t.a - mid) / ${UNIT}, t.obj); }
  if (k == 1) { return vec4f((t.b - mid) / ${UNIT}, t.copy); }
  if (k == 2) {
    var rows: f32 = 0.0;
    if (${sum('t')} > 0.0) { rows = rows + 1.0; }
    if (distance(t.na, t.nb) + distance(t.na, t.nc) > 0.001) { rows = rows + 2.0; }
${sopGraph ? `    if (dot(abs(t.ka - vec4f(1.0)) + abs(t.kb - vec4f(1.0)) + abs(t.kc - vec4f(1.0)), vec4f(1.0)) > 0.0) { rows = rows + 4.0; }\n` : ''}    return vec4f((t.c - mid) / ${UNIT}, rows);
  }
  return ${sopGraph ? 'vec4f(sopFace(t, u32(j)), t.edge, f32(t.group & 65535u), f32(t.group >> 16u))' : 'vec4f(f32(j), 7.0, 0.0, 0.0)'};`;
      });
      buildSolvers();
      // count(o): as many as there are now, with what the cooks before it hold (their _held): a merge after a cook packs
      // them from the front, so only that many are read, not the room of the cook
      meshLook = { node: lid, out: lout, n, rows, across: LOOK_ACROSS, count: (o) => Math.min(n, Math.max(0, countOf(lid, o, new Set()))), groups: [...groupBits].sort((x, y) => x[0].localeCompare(y[0])).map(([name, bit]) => [name, bit]),
        ...(() => { const seen = new Set([lid]), at = [lid]; while (at.length) { const x = at.pop(); for (const w of graph.wires || []) if (w.to[0] === x && nodes[w.from[0]] && !seen.has(w.from[0])) { seen.add(w.from[0]); at.push(w.from[0]); } }
          // old: the Poly Extrudes before it that number their faces as before ("times four": some walls share a number)
          return { cooked: cookList.map((k) => k.id).filter((k) => seen.has(k)), old: [...seen].filter((k) => nodes[k].type === 'polyextrude' && !nodes[k].bypass && param(k)('numbers') !== 'kept') }; })() };
    }
  }
  if (meshOuts.length) buildSolvers();

  // ----------------------------------------------------------- the previews
  // One tile per node, showing its first output. A node that is not on the way
  // to the Output is built for its preview only. That is undone again when it
  // cannot be built, when it would put text or a picture on the page, when it
  // holds code of its own (a mistake in it would stop the whole picture) or
  // when the parameters no longer fit.
  let atlas = null, probe = null, watch = null;
  const drawn = []; // [id, tile] of the nodes that give curves
  // (the HTML nodes whose "look" an effect reads: a preview reads it too, for its tile, and that does not hide the real HTML)
  const lookRead = new Set(pictured);
  if (previews) {
    const slots = () => {
      let n = 1, v = 0; // 1: "shadow" of the quality
      for (const id of used) for (const [k, p] of Object.entries(NODES[nodes[id].type].params || {})) {
        if (nodes[id].words?.[k]) n++;
        if (p.choice || p.code || (p.dom && !inKernel(id, k)) || p.text || p.out || !exists(id, p, k)) continue;
        if (Array.isArray(p.v)) v++; else n++;
      }
      return Math.ceil(n / 4) * 4 + v * 4;
    };
    // Build something that may not work for a node: put back what it added
    // (functions, solvers, text, pictures) when it does not.
    // spare: not when a node would have to hold a result for it, or a Text send its letters, which nobody asked for.
    const attempt = (make, spare = false) => {
      const scratch = { text: '', deps: new Set(), reads: new Set(), libs: new Set() };
      const snap = { gives: new Map(gives), fns: fns.size, used: new Set(used), solvers: solvers.length, built, texts: texts.length, lettered: lettered.length, typed: typed.length, onPage: onPage().length, images: images.length, films: films.length, comps: comps.length, audios: audios.length, columns: columns.length, spectra: spectra.length, models: models.length, sheets: sheets.length, pictured: pictured.length, feeds: feeds.length, walks: walks.length, orders: orders.length, followers: followers.length, becomes: becomes.length, held: new Map(held), meshes: new Map(meshes) };
      stack.push(scratch);
      try {
        scratch.libs.add('tile');
        const text = make();
        buildSolvers();
        const fresh = [...used].filter((u) => !snap.used.has(u));
        if (spare && (solvers.length > snap.solvers || lettered.length > snap.lettered)) throw new Error('holds');
        if (onPage().length > snap.onPage || images.length > snap.images || films.length > snap.films || comps.length > snap.comps || models.length > snap.models) throw new Error('page');
        if (fresh.some((u) => Object.values(NODES[nodes[u].type].params || {}).some((p) => p.code && !p.line && !p.points))) throw new Error('code'); // (one line is an expression or a name: that is read here, not passed on)
        if (fresh.length && slots() > (P_COUNT - FEATURE_BASE) * 4) throw new Error('full');
        // Neither this kernel nor one of a solver that came in for it may read more textures than fit.
        if (readsOf(scratch).size > MOST_TEXTURES || [...fns.keys()].slice(snap.fns).some((n) => readsOf(fns.get(n)).size > MOST_TEXTURES)) throw new Error('textures');
        return { text, scratch };
      } catch {
        [...fns.keys()].slice(snap.fns).forEach((k) => fns.delete(k));
        used.clear(); snap.used.forEach((u) => used.add(u));
        solvers.length = snap.solvers; built = snap.built; texts.length = snap.texts; lettered.length = snap.lettered; typed.length = snap.typed; images.length = snap.images; films.length = snap.films; comps.length = snap.comps; audios.length = snap.audios; columns.length = snap.columns; spectra.length = snap.spectra; models.length = snap.models; sheets.length = snap.sheets; pictured.length = snap.pictured; feeds.length = snap.feeds; walks.length = snap.walks; orders.length = snap.orders; followers.length = snap.followers; becomes.length = snap.becomes; meshes.clear(); for (const [k, v] of snap.meshes) meshes.set(k, v);
        held.clear(); snap.held.forEach((v, k) => held.set(k, v));
        gives.clear(); snap.gives.forEach((v, k) => gives.set(k, v));
        return null;
      } finally { stack.pop(); }
    };
    const merge = (into, scratch) => { for (const k of ['deps', 'reads', 'libs']) scratch[k].forEach((x) => into[k].add(x)); };
    // Every texture that something reads, through all the functions it calls.
    const readsOf = (rec) => {
      const got = new Set(), seen = new Set();
      (function walk(r) { r.reads.forEach((x) => got.add(x)); for (const d of r.deps) if (!seen.has(d)) { seen.add(d); walk(fns.get(d)); } })(rec);
      return got;
    };
    // How much the driver gets to translate for a piece of text: the D3D compiler under WebGL2 writes every function
    // out again at every place it is called, so a function counts once for each call, with all it calls itself.
    const weights = new Map();
    const weigh = (text, deps) => {
      let w = text.length;
      for (const d of deps) {
        if (!weights.has(d)) { weights.set(d, 0); const rec = fns.get(d); weights.set(d, weigh(rec.text, rec.deps)); } // (0 while it is being weighed: a function never calls itself)
        w += (text.split(d + '(').length - 1) * weights.get(d);
      }
      return w;
    };
    // Spread parts over as few kernels as it takes: each part (its text, and the scratch it was made in, or none) goes
    // into the first one where its textures still fit and that does not grow heavier than HEAVY. A kernel that is too
    // heavy takes the driver under WebGL2 tens of seconds, and it builds on its own beside the others: so a heavy part
    // (a Shade with rays) gets a kernel of its own, and the build is as slow as the slowest part, not as their sum.
    // Parts with the same text (an Output draws what its source draws) are one branch and count once.
    // Gives [{ at: the places of its parts, same: the places per text, deps, reads, libs }].
    const spread = (parts) => {
      const groups = [];
      parts.forEach(([text, scratch], i) => {
        const mine = scratch ? readsOf(scratch) : new Set(), w = scratch ? weigh(text, scratch.deps) : text.length;
        let g = groups.find((x) => x.same.has(text) && new Set([...x.all, ...mine]).size <= MOST_TEXTURES);
        if (g) { g.at.push(i); g.same.get(text).push(i); mine.forEach((x) => g.all.add(x)); return; }
        g = groups.find((x) => new Set([...x.all, ...mine]).size <= MOST_TEXTURES && x.weight + w <= HEAVY);
        if (!g) groups.push(g = { at: [], same: new Map(), weight: 0, all: new Set(), deps: new Set(), reads: new Set(), libs: new Set() });
        g.at.push(i); g.same.set(text, [i]); g.weight += w; mine.forEach((x) => g.all.add(x));
        if (scratch) merge(g, scratch);
      });
      return groups;
    };
    // One branch for every text of a set: "if (idx == 3 || idx == 7) { … }".
    const branches = (set, name, body) => [...set.same].map(([text, at]) => `  if (${at.map((i) => `${name} == ${i}`).join(' || ')}) { ${body(text)} }`).join('\n');
    const nameOf = (name, k) => (k ? `${name}_${k + 1}` : name); // atlas, atlas_2, atlas_3 …
    const take = (g) => { for (const k of ['deps', 'reads', 'libs']) g[k].forEach((x) => now()[k].add(x)); };
    const real = Object.keys(nodes).filter((id) => !nodes[id].like && !nodes[id].owner && !isFloor(id));
    const tiles = []; // [id, kernel text for its value at gpos, the scratch it was made in]
    for (const id of real) {
      const def = NODES[nodes[id].type];
      if (!def) continue;
      const first = Object.keys(def.out || {})[0];
      if (!first && !def.sink) continue;
      const shows = first ? types.out(id, first) : { type: 'color' };
      if (shows.type === 'value' || ['camera', 'light', 'surface', 'mesh'].includes(shows.type)) continue; // one number, a view, a lamp, a surface or triangles: nothing to draw
      if (shows.type === 'audio') { if (!audios.includes(id)) audios.push(id); continue; } // nothing to draw, but the studio shows its sound (Audio view)
      if (shows.type === 'curves') { drawn.push([id, tiles.length]); tiles.push([id, 'vec3f(0.0)']); continue; } // drawn into its tile afterwards (index.js)
      const made = attempt(() => {
        if (shows.type === 'volume') {
          // A volume: seen straight from the front, a short walk along a ray, lit from the top left.
          const src = output(id, first), walk = dents(id) ? 96 : 24;
          const fn = emit(`tv_${id}`, 'gpos: vec2f', 'vec3f', () => `  let many: i32 = min(${walk}, i32(U.view.x) + ${walk});
  var z: f32 = U.grid.y;
  var hit: f32 = 0.0;
  for (var j: i32 = 0; j < many; j++) {
    let gap: f32 = ${call(src)}(vec3f(gpos, z)).x;
    if (gap < 0.25) { hit = 1.0; break; }
    z = z - gap;
    if (z < -U.grid.y) { break; }
  }
  if (hit < 0.5) { return vec3f(0.0); }
  let at: vec3f = vec3f(gpos, z);
  let n: vec3f = normalize(vec3f(${call(src)}(at + vec3f(1.0, 0.0, 0.0)).x - ${call(src)}(at - vec3f(1.0, 0.0, 0.0)).x, ${call(src)}(at + vec3f(0.0, 1.0, 0.0)).x - ${call(src)}(at - vec3f(0.0, 1.0, 0.0)).x, ${call(src)}(at + vec3f(0.0, 0.0, 1.0)).x - ${call(src)}(at - vec3f(0.0, 0.0, 1.0)).x) + vec3f(0.0, 0.0, 0.00001));
  return vec3f(0.12 + 0.88 * max(dot(n, vec3f(-0.4575, -0.5490, 0.7000)), 0.0));`);
          return `${call(fn)}(gpos)`;
        }
        if (shows.type === 'points') {
          // Points: at most 96 of them (every one costs every pixel of the tile), spread over the rows, as dots seen from the front.
          const src = output(id, first), n = Math.max(1, countOf(id, null, new Set()));
          const many = Math.min(n, 96);
          const fn = emit(`tp_${id}`, 'gpos: vec2f', 'vec3f', () => `  var acc: vec3f = vec3f(0.0);
  // Always ${many}, but a number the compiler does not know: with a fixed one the D3D compiler under WebGL2 works the
  // whole loop out beforehand, which takes seconds for points that go through a noise.
  let many: i32 = min(${many}, i32(U.view.x) + ${many});
  let small: f32 = U.grid.y * 0.014; // a point is never smaller than this in a tile
  for (var j: i32 = 0; j < many; j++) {
    let q: Point = ${call(src)}(${n > many ? `u32(fract(f32(j) * 0.6180340) * ${n}.0)` : 'u32(j)'}); // spread over all rows
    let r: f32 = max(q.size, small);
    let dot: f32 = (1.0 - smoothstep(r * 0.6, r, length(gpos - q.pos.xy))) * select(0.0, 1.0, q.size > 0.0);
    acc = max(acc, clamp(q.col.rgb, vec3f(0.0), vec3f(1.0)) * dot);
  }
  return acc;`);
          return `${call(fn)}(gpos)`;
        }
        if (def.sink) { used.add(id); const c = context(id); return `tileColor(${c.in('source', 'gpos')}, fract(uv))`; }
        // A picture that a Light Whole keeps as it leaves the graph is on a grid already: the tile reads that, and the
        // Shade is not written out (and built, and worked out) a second time for it.
        const held = (graph.wires || []).find((w) => w.from[0] === id && w.from[1] === first && w.to[1] === 'source' && nodes[w.to[0]]?.type === 'lightwhole' && !nodes[w.to[0]].bypass);
        const v = `${call(output(held ? held.to[0] : id, held ? 'out' : first))}(gpos)`;
        return shows.type === 'vector' ? `tileVector(${v}, ${{ flow: '60.0', direction: '1.0', uv: '0.5' }[shows.label] || '1.0'})`
          : shows.type === 'color' ? `tileColor(${v}, fract(uv))`
          : shows.label === 'distance' ? `tileDistance(${v})` : `clamp(${v}.rgb, vec3f(0.0), vec3f(1.0))`;
      });
      if (!made) continue;
      tiles.push([id, made.text, made.scratch]);
    }
    // The probe: what runs through a wire, as the numbers themselves. Every
    // output of every node that can be built gets a place in one kernel; the
    // studio says which one to draw (U.inspect), only while a wire is open.
    const outsNow = (id) => { const n = nodes[id], all = Object.keys(NODES[n.type]?.out || {}); if (n.type === 'layout') return all.filter((o) => o !== 'field' || read(id, ['field'])); if (n.type === 'blendspace') return all.filter((o) => !/^n\d$/.test(o)); if (n.type !== 'blendlive') return all; const now = outsOf(n.params).map(([o]) => o); return all.filter((o) => now.includes(o) || ['px', 'py', 'far'].includes(o)); }; // (px, py and far: for the plane in the studio)
    const probes = [];  // [id, output, kernel text for its value at gpos, the scratch it was made in]
    for (const id of real) {
      const def = NODES[nodes[id].type];
      if (!def || def.sink) continue;
      for (const out of outsNow(id)) {
        if (['points', 'camera', 'light', 'surface', 'cells', 'curves', 'volume', 'audio', 'mesh'].includes(types.out(id, out).type)) continue; // no numbers at a place
        if (def.onAsk?.includes(out) && !isAsked(id, out)) continue; // it is not made
        const made = attempt(() => `${call(output(id, out))}(gpos)`);
        if (!made) continue;
        probes.push([id, out, made.text, made.scratch]);
      }
    }
    // Points have no value at a place, but a row of numbers each: a table, read in the same way. Every one has a kernel
    // of its own, so that only the points you look at are built.
    const spreadsheets = [];
    for (const id of real) for (const out of Object.keys(NODES[nodes[id].type]?.out || {})) {
      if (types.out(id, out).type !== 'points' || NODES[nodes[id].type].onAsk?.includes(out) && !isAsked(id, out)) continue;
      const made = attempt(() => `${call(output(id, out))}(u32(i))`, true);
      if (made) spreadsheets.push([id, out, made.text, made.scratch]);
    }
    const cols = Math.max(1, Math.ceil(Math.sqrt(tiles.length)));
    // Which kernel draws the tile of a node goes by the name of the node, not by its place in the list: after a change
    // in the graph most kernels then have the text they had, and come from what the backend or the browser kept, so
    // only the ones with a changed node are built again (plan/fewer-kernels-23-dec-2026.md, the small pictures). One
    // to eight kernels, by how many tiles there are; one that reads too many textures or is too heavy is cut further
    // (spread), into kernels that come after those.
    // Nothing in a kernel says where its tiles stand among all of them: it draws them one after the other from the
    // top left, in cells of which U.inspect says how many go beside each other, and thumbs() puts each in its place.
    const many = tiles.length <= 4 ? 1 : tiles.length <= 12 ? 2 : tiles.length <= 32 ? 4 : 8; // (in wide steps: when it changes, every tile moves)
    const bucketOf = (id) => { let a = 2166136261; for (let i = 0; i < id.length; i++) a = Math.imul(a ^ id.charCodeAt(i), 16777619); return (a >>> 0) % many; };
    const sets = [], spilt = [];
    for (let b = 0; b < many; b++) {
      const mine = tiles.map((t, i) => i).filter((i) => bucketOf(tiles[i][0]) === b);
      const cut = spread(mine.map((i) => [tiles[i][1], tiles[i][2]])).map((g) => ({ ...g, at: g.at.map((j) => mine[j]), same: new Map([...g.same].map(([text, at]) => [text, at.map((j) => mine[j])])) }));
      if (cut.length) sets.push({ ...cut[0], name: nameOf('atlas', b) });
      spilt.push(...cut.slice(1));
    }
    spilt.forEach((g, k) => sets.push({ ...g, name: nameOf('atlas', many + k) }));
    if (!sets.length) sets.push({ at: [], same: new Map(), deps: new Set(), reads: new Set(), libs: new Set(), name: 'atlas' });
    sets.forEach((set) => emit(set.name, 'px: vec2f, sum: vec4f', 'vec4f', () => {
      take(set);
      const local = new Map(set.at.map((i, j) => [i, j])); // its tiles, counted from 0
      return `  let across: f32 = max(floor(U.inspect + 0.5), 1.0);
  let uv: vec2f = px / U.render * across;
  let tile: vec2f = floor(uv);
  let idx: i32 = i32(tile.y) * i32(across) + i32(tile.x);
  let gpos: vec2f = fract(uv) * U.view / U.cell;
  var v: vec3f = vec3f(0.0);
${[...set.same].map(([text, at]) => `  if (${at.map((i) => `idx == ${local.get(i)}`).join(' || ')}) { v = ${text}; }`).join('\n')}
  return vec4f(v, 1.0);`;
    }));
    atlas = { ids: tiles.map(([id]) => id), cols, drawn, passes: sets.map((s) => s.name), tiles: sets.map((s) => s.at) };
    spreadsheets.forEach(([id, , text, scratch], n) => emit(nameOf('table', n), 'c: vec2i', 'vec4f', () => {
      take(scratch);
      return `  let i: i32 = c.y * ${TABLE_ROW} + c.x / 6;
  let k: i32 = c.x % 6;
  if (i >= ${Math.max(1, countOf(id, MOST, new Set()))}) { return vec4f(0.0); }
  let q: Point = ${text};
${POOL_PART.slice(0, 5).map((part, k) => `  if (k == ${k}) { return ${part}; }`).join('\n')}
  return ${POOL_PART[5]};`;
    }));
    if (probes.length || spreadsheets.length) {
      const sets = spread(probes.map(([, , text, scratch]) => [text, scratch]));
      sets.forEach((set, n) => emit(nameOf('probe', n), 'c: vec2i', 'vec4f', () => {
        take(set);
        return `  let gpos: vec2f = (vec2f(c) + 0.5) * ${PROBE_SCALE}.0;
  let k: i32 = i32(U.inspect + 0.5);
  var v: vec4f = vec4f(0.0);
${branches(set, 'k', (text) => `v = ${text};`)}
  return v;`;
      }));
      const at = (i) => i - probes.length; // the tables come after the fields
      const meshPoints = (id) => { if (!sopGraph) return false; const seen = new Set([id]), on = [id]; while (on.length) { const x = on.pop(); if (nodes[x]?.type === 'meshtopoints') return true; for (const w of graph.wires || []) if (w.to[0] === x && nodes[w.from[0]] && !seen.has(w.from[0])) { seen.add(w.from[0]); on.push(w.from[0]); } } return false; };
      probe = {
        list: [...probes, ...spreadsheets].map(([id, out]) => [id, out]), passes: sets.map((_, n) => nameOf('probe', n)), tables: spreadsheets.map((_, n) => nameOf('table', n)),
        passOf: (i) => (at(i) >= 0 ? nameOf('table', at(i)) : nameOf('probe', sets.findIndex((s) => s.at.includes(i)))),
        // For points: how many there are with these sliders, how many of them are in the table, and which number has which name.
        // fromMesh: they come from a Mesh to Points, so @group holds the bits of the groups (groups: name and bit; every
        // name has one only in a graph built with groupLook)
        rows: (i, o) => { const t = spreadsheets[at(i)], total = t && countOf(t[0], o, new Set()); return t ? { total, rows: Math.min(total, TABLE_MOST), names: { ...namesOf(t[0]) }, ...(meshPoints(t[0]) ? { fromMesh: true, groups: [...groupBits].sort((x, y) => x[0].localeCompare(y[0])) } : null) } : null; },
      };
    }
    // What every Modulate and Drive gives at this moment, a cell for each: the studio writes it beside the slider.
    // meters: the studio also asks what comes into them, and the numbers that nobody can know ahead (ahead.js).
    const live = [], kind = meters && kinds(graph, NODES, false), within = (graph.watch || []).map(([name]) => name + '_');
    if (meters) for (const [id, n] of Object.entries(nodes)) if (['lfo', 'wander', 'envelope', 'keys'].includes(n.type) && !n.twin && !n.bypass && !tables.has(id) && !perPoint(id) && !within.some((p) => id.startsWith(p)) && kind(id) === 'live') live.push([id, id]);
    // Every other number that only the page knows (a Pointer, a Button, a Director…), for the channels of Motion. The
    // name is the node, with ":" and the output when that is not "out".
    const extra = [];
    if (meters) {
      let more = 0;
      for (const [id, n] of Object.entries(nodes)) {
        if (more >= 64 || ['lfo', 'wander', 'envelope', 'keys'].includes(n.type) || n.twin || n.bypass || tables.has(id) || perPoint(id) || within.some((p) => id.startsWith(p)) || kind(id) !== 'live') continue;
        for (const o of outsNow(id)) if (types.out(id, o)?.type === 'value' && more < 64 && !(NODES[n.type]?.onAsk?.includes(o) && !isAsked(id, o))) { /* (an output made only when read: not by the meters alone, as the probe) */ extra.push([o === 'out' ? id : id + ':' + o, id, o]); more++; }
      }
    }
    const seen = [...(graph.watch || []), ...[...tables.keys()].filter((id) => !perPoint(id) && !nodes[id].twin).map((id) => [id, id]), ...live, ...(meters ? (graph.heard || []).filter(([, id]) => nodes[id]) : [])].map(([name, id, o = 'out']) => [name, attempt(() => `${call(output(id, o))}(gpos).x`)]).filter(([, m]) => m);
    // The others come after them, in grids of their own, so what was read before is read as it was.
    const others = extra.map(([name, id, o]) => [name, attempt(() => `${call(output(id, o))}(gpos).x`)]).filter(([, m]) => m), first = seen.length;
    seen.push(...others);
    if (seen.length) {
      const sets = [...spread(seen.slice(0, first).map(([, m]) => [m.text, m.scratch])), ...spread(others.map(([, m]) => [m.text, m.scratch])).map((g) => ({ ...g, at: g.at.map((i) => i + first) }))]; // each with a grid of its own
      sets.forEach((set, n) => emit(nameOf('watch', n), 'c: vec2i', 'vec4f', () => {
        take(set);
        return `  let gpos: vec2f = U.grid * 0.5;
  var v: f32 = 0.0;
${set.at.map((i, x) => `  if (c.x == ${x}) { v = ${seen[i][1].text}; }`).join('\n')}
  return vec4f(v, 0.0, 0.0, 1.0);`;
      }));
      watch = { grids: sets.map((s, n) => ({ grid: nameOf('watch', n), list: s.at.map((i) => seen[i][0]) })) };
    }
  }

  // Where a kernel with too many textures is cut best: behind the output of a node that takes the most of them away.
  // The part that is cut off has to fit in one kernel itself. Only a plain picture can be read back from a grid; halfway between two depths or two ids there is nothing.
  function cutOf(root, many) {
    const walkFrom = (start, skip) => { const got = new Set(), seen = new Set([skip]); (function walk(n) { if (seen.has(n)) return; seen.add(n); const r = fns.get(n); r.reads.forEach((x) => got.add(x)); r.deps.forEach(walk); })(start); return { size: got.size, seen }; };
    const all = walkFrom(root, null).seen;
    let best = null;
    for (const key of new Set((graph.wires || []).map((w) => w.from.join('.')))) {
      const at = key.lastIndexOf('.'), id = key.slice(0, at), out = key.slice(at + 1), fn = `n_${id}_${out}`;
      if (!all.has(fn) || !nodes[id] || nodes[id].type === 'keep' || (view === id && (graph.viewOut || out) === out)) continue;
      const t = types.out(id, out);
      if (!['mono', 'vector', 'color'].includes(t.type) || ['depth', 'id'].includes(t.label)) continue;
      const part = walkFrom(fn, null).size;
      if (part < 2 || part > MOST_TEXTURES) continue;
      const left = walkFrom(root, fn).size + 1;
      if (left < (best?.left ?? many)) best = { left, cut: [id, out] };
    }
    return best?.cut || null;
  }

  // What the curves need of points. (One may ask for points on other curves: round and round until nothing is added.)
  for (let was = -1; was !== routes.length + feeds.length;) {
    for (const id of hits) takeRoutes(id);
    was = routes.length + feeds.length;
    for (const id of [...sheets, ...feeds, ...followers]) takeRoutes(wired.get(id + '.curves')?.[0]);
    for (const id of walks) takeRoutes(wired.get(id + '.walls')?.[0]);
    for (const id of [...onPage(), ...menus]) takeRoutes(id);
    for (const [id] of drawn) try { takeRoutes(id); } catch { /* its tile stays empty */ }
  }

  const scened = solvers.some((id) => NODES[nodes[id].type].scenes);
  // A Text of version 2 has its letters as distances, and so the whole sheet of the letters has (one sheet for all).
  const textDistance = Object.values(nodes).some((n) => n?.type === 'text' && !n.bypass && (n.params?.edges ?? NODES.text.params.edges.v) !== 'soft');
  // Everything one kernel needs: its functions in order, the grids it reads.
  // sharp: this kernel draws the picture, or fills a grid finer than the page's.
  function kernel(name, sharp = false, swap = null) {
    const need = new Set(), reads = new Set(), libs = new Set();
    if (swap) reads.add(swap.grid);
    (function walk(n) {
      if (need.has(n) || n === swap?.f) return;
      need.add(n);
      const rec = fns.get(n);
      rec.reads.forEach((r) => reads.add(r)); rec.libs.forEach((l) => libs.add(l));
      rec.deps.forEach(walk);
    })(name);
    for (const r of [...reads]) atlases.get(r)?.reads?.forEach((x) => reads.add(x)); // a box that is kept in a grid of its own
    if (reads.size > MOST_TEXTURES) { const cut = cutOf(name, reads.size); if (cut) throw Object.assign(new Error('too many textures'), { cut }); }
    // A Shade that lights several surfaces reads up to four textures of each. Say so, instead of an error of the browser.
    const lit = reads.size > MOST_TEXTURES && [...used].filter((id) => nodes[id].type === 'shade' && wired.has(id + '.s1color') && need.has(`n_${id}_out`));
    if (lit?.length) throw Object.assign(fail(`${title(lit[0])}: its surfaces read ${reads.size} textures together, and ${MOST_TEXTURES} is the most. Wire fewer of them into one Shade`, lit), { textures: true });
    if (reads.size > MOST_TEXTURES) { const id = ownerOf(name) || view || sink; throw Object.assign(fail(`${title(id)}: it works with ${reads.size} textures together, and ${MOST_TEXTURES} is the most. Put a Cache behind a part of what comes in`, id), { textures: true }); }
    // Two Shades in one kernel may know a surface in more or less detail: one "struct Surf", the widest asked for.
    const glows = ['surfglow', 'surfmetalglow', 'surffilmglow'];
    if (glows.some((k) => libs.has(k))) { // (one of them gives light of itself: the widest of all with that)
      const wide = libs.has('surffilm') || libs.has('surffilmglow') ? 'surffilmglow' : libs.has('surfmetal') || libs.has('surfmetalglow') ? 'surfmetalglow' : 'surfglow';
      for (const k of ['surf', 'surfmetal', 'surffilm', ...glows]) libs.delete(k);
      libs.add(wide);
    }
    if (libs.has('surffilm')) libs.delete('surfmetal');
    if (libs.has('surffilm') || libs.has('surfmetal')) libs.delete('surf');
    let code = '';
    for (const [k, text] of Object.entries(ALL_LIBS)) if (libs.has(k)) code += sopGraph && k === 'tri' ? wideTri(text) : sopGraph && k === 'notri' ? wideNoTri(text) : text;
    if (libs.has('pixeledge')) code += pixelEdge(name === 'compose' ? 'screen' : sharp ? 'fine' : 'cell');
    if (libs.has('valueedge')) code += valueEdge(name === 'compose');
    if (sharp && reads.has('text')) { reads.delete('text'); reads.add('fine'); if (textDistance) { if (!libs.has('pixeledge')) code += pixelEdge(name === 'compose' ? 'screen' : 'fine'); code += FINE_TEXT_DISTANCE; } else code += FINE_TEXT; }
    // (the 4th Text and on: "text1" and on, read the same way from "fine1" and on)
    if (sharp) for (const r of [...reads]) {
      const L = layerOf(r, 'text');
      if (L <= 0) continue;
      reads.delete(r); reads.add(layerName('fine', L));
      if (textDistance && !libs.has('pixeledge') && !code.includes('fn pixelEdge(')) code += pixelEdge(name === 'compose' ? 'screen' : 'fine');
      code += (textDistance ? FINE_TEXT_DISTANCE : FINE_TEXT).replace('fn textAt(', `fn ${r}At(`).replaceAll('fineRaw(', `${layerName('fine', L)}Raw(`);
    }
    for (const r of reads) if (r === swap?.grid) code += swap.reader; else if (r.startsWith('film_') || r.startsWith('depth_') || r.startsWith('comp_') || r.startsWith('pic_')) code += filmReader(r); else if (r.startsWith('sheet_')) code += sheetReader(r, sharp); else if (walks.some((id) => r === 'walk_' + id) || orders.some((id) => r === 'order_' + id) || followers.some((id) => r === 'way_' + id) || becomes.some(([id]) => r === 'become_' + id) || feeds.some((id) => grid(id) === r) || lettered.some((id) => grid(id) === r) || typed.some((id) => r === 'glyphs_' + id || r === 'type_' + id) || models.some((id) => r === 'track_' + id) || r === 'audio') continue; else if (r === 'spectrum') code += SPECTRUM_READER; else if (pools.has(r)) { if (r.endsWith('_0')) code += poolReader(r.slice(0, -2), pools.get(r)); } else if (r === 'fine' || layerOf(r, 'fine') > 0) continue; else if (r === 'keytable') code += KEY_TABLE; else if (r === 'text' || layerOf(r, 'text') > 0) code += bilinear(r); else if (atlases.has(r)) code += atlasReader(r, atlases.get(r)); else if (held.get(r) === 'full' || held.get(r) === 'finer') code += sheetReader(r, sharp, held.get(r) === 'finer'); else if (held.get(r) === 'half') continue; /* (read texel by texel: Raw) */ else if (held.has(r)) code += heldSampler(r, held.get(r)); else if (r !== 'mask' && r !== 'image') code += samplers(r);
    for (const [n, rec] of fns) if (need.has(n)) code += swap ? rec.text.replace(swap.call, `${swap.grid}Px(`) : rec.text;
    // units: the nodes with a grid whose output this kernel asks for
    const seenText = onPage().filter((id) => [...need].some((n) => fns.get(n).texts?.includes(id)));
    const units = [...new Set([...need].filter((n) => gives.has(n)).map((n) => gives.get(n)))];
    const clocks = scened ? units.filter((u) => NODES[nodes[u].type].given && ![...need].some((n) => gives.get(n) === u && !NODES[nodes[u].type].given.some((o) => n === `n_${u}_${o}`))) : [];
    return { code, reads: [...reads], ...(clocks.length ? { clocks } : null), ...(seenText.length && scened ? { texts: seenText } : null), units };
  }

  // How many points come into an input, for the values of this moment (o):
  // a node that makes points says so itself (count), any other passes on what
  // comes into its first points input.
  const counts = {}; // pass that draws points -> how many, for these values

  const grids = {}, passes = {}, reads = {}, runs = {};
  const extras = new Set(); // grids that are no part of what the graph holds: those of the studio, and the pictures for a model
  const shares = new Map(); // of those, the ones that take only a part of the rounds: pass -> the part (a step with "repeat" as a number)
  const rounded = new Map(); // pass -> how many times in a row, whatever the quality
  const again = new Set();  // passes that run as many times in a row as the quality has rounds
  const unneeded = {}; // of a node that holds its result: may step k be left out now (see "above")?
  const lead = {}; // … and how many passes run in front of its steps (the points it sees: seenOf)
  for (const id of solvers) {
    const def = NODES[nodes[id].type];
    if (def.hold) {
      const list = stepsOf(id);
      // In front of its steps: the passes that leave the points it works on in grids (seenOf). Those grids are no part of
      // what the graph holds: they are made again at every step.
      const s = seenMemo.get(id), sees = s && fns.has(`h_${id}_seen${s.ks[0]}`) ? byOuts(s.ks).map((g) => {
        for (const k of g) { grids[`${s.g}_${k}`] = { prec: 'f32', size: [s.wide, s.wide], points: true }; extras.add(`${s.g}_${k}`); }
        const name = `h_${id}_seen${g[0]}`;
        passes[name] = { kind: 'cells', to: `${s.g}_${g[0]}`, ...(g.length > 1 ? { also: g.slice(1).map((k) => `${s.g}_${k}`) } : null), fn: name, ...kernel(name) };
        return name;
      }) : [];
      // … and the pass that works its input out at the corners of its cells (pairedMemo): exactly twice as wide and high.
      for (const [name, sc] of pairedMemo.get(id) || []) {
        const g = `${grid(id)}_pair_${name}`, pair = `h_${id}_pair_${name}`;
        if (!fns.has(pair)) continue;
        grids[g] = { prec: 'f32', scale: sc / 2, pairs: sc }; extras.add(g);
        passes[pair] = { kind: 'cells', to: g, fn: pair, ...kernel(pair) };
        sees.push(pair);
      }
      // "within": a step that may be left out at this size of the grid of the canvas, [width, height] in cells (Flood Fill:
      // the jumps that would reach beyond the canvas).
      const above = list.some((st) => st.above), within = list.some((st) => st.within);
      // (skip: a step that the numbers of the run leave out, such as the groups of strokes a Sculpt does not have)
      const skips = list.some((st) => st.skip);
      if (above || within || skips) unneeded[id] = (k, o, size) => (above && list[k].above >= pointCount(id, list[k].count, o)) || (within && !!size && !!list[k].within && list[k].within(size)) || (skips && !!list[k].skip?.(o, id));
      if (sees.length) lead[id] = sees.length;
      runs[id] = list.map((st, k) => {
        if (st.again !== undefined) return `h_${id}_${st.again}`;
        const to = grid(id) + (st.to ? '_' + st.to : '');
        const prec = st.prec || def.hold.prec;
        if (st.full && st.full !== 'one') grids[to + '_b'] = { prec, full: true };
        if (st.full === 'three') grids[to + '_c'] = { prec, full: true }; // (three pictures: a Scenes that mixes by weight)
        grids[to] = st.full ? { prec, full: true, ...(st.twice ? { twice: true } : null), ...(st.half ? { half: true } : null) } : st.size ? { prec, size: st.size, ...(st.points ? { points: true } : null) } : { prec, scale: held.get(to) };
        // also: more grids of the same size that the same pass writes (its body sets more1, more2, more3 for them)
        const also = (st.also || []).slice(0, MOST_OUTS - 1).map((k2) => { const g = grid(id) + '_' + k2; grids[g] = { ...grids[to] }; return g; });
        if (st.scatter) {
          passes[`h_${id}_${k}`] = { kind: 'scatter', to, point: `h_${id}_${k}_q`, fn: `h_${id}_${k}`, per: st.per, ...kernel(`h_${id}_${k}`) };
          counts[`h_${id}_${k}`] = (o) => pointCount(id, st.count, o);
        } else if (st.splat) {
          passes[`h_${id}_${k}`] = { kind: 'splat', free: true, to, fn: `h_${id}_${k}`, frag: `h_${id}_${k}_f`, blend: st.blend?.(context(id)) || 'add', ...(st.more ? { more: st.more } : {}), ...(st.cols?.(context(id)) ? { cols: st.cols(context(id)) } : {}), ...(st.z ? { z: `h_${id}_${k}_z` } : {}), ...(st.tri ? { tri: true } : {}), ...(st.atomic ? { atomic: true } : {}), ...kernel(`h_${id}_${k}`, !!st.full || held.get(to) < 1) };
          counts[`h_${id}_${k}`] = st.per ? (o) => pointCount(id, st.count, o) * st.per : (o) => pointCount(id, st.count, o); // per: squares per point
        } else
        passes[`h_${id}_${k}`] = { kind: 'cells', to, ...(also.length ? { also } : null), fn: `h_${id}_${k}`, ...kernel(`h_${id}_${k}`, st.sharp || st.full || held.get(to) < 1) };
        return `h_${id}_${k}`;
      });
      runs[id].unshift(...sees);
    } else if (def.pool) {
      const ks = partsOf(id), outs = byOuts(ks);
      runs[id] = outs.map((g, n) => {
        for (const k of g) grids[`${grid(id)}_${k}`] = { prec: 'f32', size: [wideOf(id), wideOf(id)], points: true }; // (points: see the reads in webgpu.js)
        const to = `${grid(id)}_${g[0]}`, name = `s_${id}_${g[0]}`;
        passes[name] = { kind: 'cells', to, ...(g.length > 1 ? { also: g.slice(1).map((k) => `${grid(id)}_${k}`) } : null), fn: name, keep: true, ...(n !== outs.length - 1 ? null : { flips: ks.map((j) => `${grid(id)}_${j}`) }), ...kernel(name) };
        return name;
      });
    } else if (passesOf(id)) {
      runs[id] = passesOf(id).map((st, k) => {
        grids[gridOf(id, st)] = st.plain ? (st.init ? { prec: st.prec || def.state.prec, init: () => st.init } : st.prec || def.state.prec) : { prec: st.prec || def.state.prec, ...(st.size ? { size: st.size } : { scale: stateScale(id) }) };
        if (st.derived) extras.add(gridOf(id, st)); // (worked out anew every step from what does not change: no part of what the graph holds, nor of its checksum)
        if (st.scatter) {
          passes[`s_${id}_${k}`] = { kind: 'scatter', to: gridOf(id, st), point: `s_${id}_${k}_q`, fn: `s_${id}_${k}`, per: st.per, ...kernel(`s_${id}_${k}`) };
          counts[`s_${id}_${k}`] = (o) => Math.min(pointCount(id, st.count, o), st.most || Infinity);
        } else if (st.splat) {
          passes[`s_${id}_${k}`] = { kind: 'splat', free: true, to: gridOf(id, st), fn: `s_${id}_${k}`, frag: `s_${id}_${k}_f`, blend: st.blend || 'add', ...(st.more ? { more: st.more } : {}), ...kernel(`s_${id}_${k}`) };
          counts[`s_${id}_${k}`] = (o) => (wired.has(id + '.' + st.count) ? pointCount(id, st.count, o) : 1);
        } else
        passes[`s_${id}_${k}`] = { kind: 'cells', to: gridOf(id, st), fn: `s_${id}_${k}`, ...kernel(`s_${id}_${k}`) };
        if (st.times) rounded.set(`s_${id}_${k}`, st.times);
        if (st.repeat) again.add(`s_${id}_${k}`);
        if (typeof st.repeat === 'number') shares.set(`s_${id}_${k}`, st.repeat);
        return `s_${id}_${k}`;
      });
    } else {
      const st = def.state, init = st.init;
      const sc = stateScale(id), prec = statePrec(id);
      // size: a grid of a fixed number of cells, whatever the canvas (a cell per button of a Point Buttons)
      grids[grid(id)] = st.size ? { prec, size: sizeOf(id) } : init ? { prec, init: () => init } : sc !== 1 ? { prec, scale: sc } : prec;
      passes[`s_${id}`] = { kind: 'cells', to: grid(id), fn: `s_${id}`, ...kernel(`s_${id}`, sc < 1) };
      runs[id] = [`s_${id}`];
    }
    // The nodes whose result this one asks for. Itself too, when its own
    // output comes back in through a wire.
    // (the age of a scene is a number the runtime has before the step: asking for it is no reason to wait for the Scenes)
    reads[id] = [...new Set(runs[id].flatMap((p) => passes[p].units.filter((u) => !passes[p].clocks?.includes(u))))].filter((o) => solvers.includes(o));
  }
  for (const id of [...feeds, ...lettered]) grids[grid(id)] = { prec: 'f32', size: [POINTS_ACROSS, POINT_ROWS] };
  for (const [id] of becomes) grids['become_' + id] = { prec: 'f32', size: [WALK_W, 32] };
  for (const id of walks) grids['walk_' + id] = { prec: 'f32', size: [WALK_W, WALK_ROWS] };
  for (const id of followers) grids['way_' + id] = { prec: 'f32', size: [WAY_W, WAY_ROWS] };
  for (const id of orders) grids['order_' + id] = { prec: 'f32', size: [ORDER_W, ORDER_W] };
  for (const id of typed) grids['glyphs_' + id] = { prec: 'f32', size: [POINTS_ACROSS, POINT_ROWS] };
  if (tables.size) grids.keytable = { prec: 'f32', size: [TABLE_W, tables.size * 2] };
  for (const [id, n] of meshes) grids[(n.splats ? 'splat_' : 'mesh_') + id] = n.splats ? { prec: 'f32', size: splatGrid(n.splats) } : { prec: 'f16', size: atlasOf(n).size };
  for (const [id, n] of caches) grids['cache_' + id] = { prec: 'f32', size: cacheGrid(n) };
  for (const id of outlines) grids['outline_' + id] = { prec: 'f32', size: [OUTLINE_N, OUTLINE_N] };
  for (const id of paints) grids['paint_' + id] = { prec: 'f32', size: [PAINT_N, 2] };
  for (const id of poses) grids['pose_' + id] = { prec: 'f32', size: [POSE_E, 4] };
  for (const [id, { most, bricks }] of sculpts) grids['sculpt_' + id] = { prec: 'f32', size: bricks ? [ROW, bricks.rows] : dabGrid(most) };
  for (const [id, most] of trimeshes) Object.assign(grids, { ['meshtri_' + id]: { prec: 'f32', size: triGrid(most) }, ['meshobj_' + id]: { prec: 'f32', size: objGrid() }, ['meshmat_' + id]: { prec: 'f32', size: matGrid() } });
  if (trimeshes.size || [...used].some((id) => nodes[id].type === 'rendermesh')) grids.meshtex = { prec: 'f16', size: texGrid() }; // the pictures of every Mesh In of the graph, in slots (a graph without one, such as a Copy to Points with nothing wired yet: empty)
  for (const [id, most] of cookGrids) grids['cook_' + id] = { prec: 'f32', size: [COOK_CELLS * COOK_ACROSS, cookRows(most)] };
  if (meshLook) { grids.meshlook = { prec: 'f32', size: [meshLook.across * 4, meshLook.rows] }; extras.add('meshlook'); passes.meshlook = { kind: 'cells', to: 'meshlook', fn: 'meshlook', lazy: true, extra: true, ...kernel('meshlook', true) }; }
  for (const o of meshOuts) { grids[o.grid] = { prec: 'f32', size: [COOK_CELLS * COOK_ACROSS, o.rows] }; extras.add(o.grid); passes[o.pass] = { kind: 'cells', to: o.grid, fn: o.pass, lazy: true, ...kernel(o.pass, true) }; }
  for (const k of cookList) for (const i of k.ins) if (i.field) { grids[i.field.grid] = { prec: 'f32', size: [FIELD_ACROSS, i.field.rows] }; extras.add(i.field.grid); passes[i.field.pass] = { kind: 'cells', to: i.field.grid, fn: i.field.pass, lazy: true, ...kernel(i.field.pass, true) }; }
  for (const k of cookList) for (const i of k.ins) if (i.bake) { grids[i.bake.grid] = { prec: 'f32', size: [COOK_CELLS * COOK_ACROSS, i.bake.rows] }; extras.add(i.bake.grid); passes[i.bake.pass] = { kind: 'cells', to: i.bake.grid, fn: i.bake.pass, lazy: true, ...kernel(i.bake.pass, true) }; }
  for (const id of areas) grids['meshcdf_' + id] = { prec: 'f32', size: cdfGrid(trimeshes.get(id) || 65536) };
  for (const id of glowing) grids['meshglow_' + id] = { prec: 'f32', size: glowGrid() };
  for (const id of bvhs) grids['meshbvh_' + id] = { prec: 'f32', size: bvhGrid(trimeshes.get(id) || 65536) };
  for (const [id, n] of meshes) if (n.splats && n.sh) grids['splatsh_' + id] = { prec: 'f16', size: splatBandsGrid(n.splats) }; // (the colour by the angle)
  if (columns.length) grids.audio = { prec: 'f32', size: [AUDIO_W, AUDIO_ROWS * columns.length] };
  if (spectra.length) grids.spectrum = { prec: 'f32', size: [AUDIO_W, SPECTRUM_ROWS * spectra.length] };
  for (const id of models) {
    const side = trackSide(id);
    if (side) {
      if (!traces(id)) grids['track_' + id] = { prec: 'f32', size: pixels(id) ? [PIX_W, PIX_ROWS] : TRACK_GRID };
      if (NODES[nodes[id].type].tracks === 'body') grids['trackmask_' + id] = { prec: 'f32', size: [TRACK_MASK, TRACK_MASK] };
      if (pixels(id) && held.has('seen_' + id)) for (const g of ['full_' + id, 'seen_' + id]) {
        grids[g] = { prec: 'f16', full: true }; extras.add(g);
        passes[g] = { kind: 'cells', to: g, fn: g, lazy: true, ...kernel(g, true) };
      }
      grids['feed_' + id] = { prec: 'f32', size: [side, side + (pixels(id) ? 1 : 0)] }; extras.add('feed_' + id);
      passes['feed_' + id] = { kind: 'cells', to: 'feed_' + id, fn: 'feed_' + id, lazy: true, ...kernel('feed_' + id, true) };
      continue;
    }
    grids['depth_' + id] = { prec: 'f32', size: [DEPTH_SIDE(nodes[id].params?.quality), DEPTH_SIDE(nodes[id].params?.quality)] };
    for (const g of ['feed_' + id, ...(held.has('seen_' + id) ? ['seen_' + id] : [])]) { grids[g] = { prec: 'f16', full: true }; extras.add(g); }
    passes['feed_' + id] = { kind: 'cells', to: 'feed_' + id, fn: 'feed_' + id, lazy: true, ...kernel('feed_' + id, true) };
  }
  passes.image = { kind: 'image', fn: 'compose', ...kernel('compose', true) };
  // A long chain that the picture asks for at the place of its pixel from two nodes or more (sharedAtPixel): Direct3D's
  // compiler (WebGL2 on Windows) writes it out at each of them. Where it is SHARED_FROM characters or more written out, a
  // pass before the picture works it out once, at the place of every pixel, into a grid of a texel per pixel, and the
  // picture reads that texel where it asked the chain: the same numbers. Only in the picture's kernel; every other kernel
  // (a step that asks the same chain elsewhere, the small pictures) asks it as before. Not while an offline render
  // jitters its pixels, nor with compileGraph(graph, { shared: false }).
  const atPixel = [];
  if (sharing && !jitter) {
    const f = sharedAtPixel();
    if (f) {
      const g = `px_${f}`, pass = `h_px_${f}`;
      emit(pass, 'c: vec2i', 'vec4f', () => `  let p: vec2f = (vec2f(c) + 0.5) / U.render * U.view / U.cell;\n  return ${call(f)}(p);`);
      grids[g] = { prec: 'f32', full: true }; extras.add(g);
      passes[pass] = { kind: 'cells', to: g, fn: pass, ...kernel(pass, true) };
      const reader = `fn ${g}Px(p: vec2f) -> vec4f {\n  return ${g}Raw(clamp(vec2i(floor(p * U.cell / U.view * U.render)), vec2i(0), vec2i(U.render) - vec2i(1)));\n}\n`;
      const image = kernel('compose', true, { f, grid: g, reader, call: new RegExp(`\\b${f}\\(`, 'g') });
      const own = passes[pass];
      passes.image = { kind: 'image', fn: 'compose', ...image, units: [...new Set([...image.units, ...own.units])], ...(image.texts || own.texts ? { texts: [...new Set([...(image.texts || []), ...(own.texts || [])])] } : null) };
      atPixel.push(pass);
    }
  }
  // extra: a kernel of the studio. A backend that cannot build one goes on without it: the picture does not need it.
  for (const name of atlas?.passes || []) passes[name] = { kind: 'image', fn: name, extra: true, ...kernel(name, true) };
  // The probe fills a grid of its own, left out of the checksum (state): it is
  // only there to be read, and only runs while a wire is open.
  if (probe) {
    grids.probe = { prec: 'f32', scale: PROBE_SCALE }; extras.add('probe');
    for (const name of probe.passes) passes[name] = { kind: 'cells', to: 'probe', fn: name, lazy: true, extra: true, ...kernel(name) };
    if (probe.tables.length) { grids.table = { prec: 'f32', size: [TABLE_ROW * 6, TABLE_MOST / TABLE_ROW] }; extras.add('table'); }
    for (const name of probe.tables) passes[name] = { kind: 'cells', to: 'table', fn: name, lazy: true, extra: true, ...kernel(name) };
  }
  for (const { grid: name, list } of watch?.grids || []) {
    grids[name] = { prec: 'f32', size: [list.length, 1] }; extras.add(name);
    passes[name] = { kind: 'cells', to: name, fn: name, lazy: true, extra: true, ...kernel(name) };
  }

  const holds = (id) => !!NODES[nodes[id].type].hold;
  // A node that holds its result has no memory, so a loop must not pass
  // through such nodes alone.
  const loopThrough = (id) => {
    const reach = (a, b) => { const got = new Set([id]); for (const x of got) for (const w of graph.wires || []) if (w[a][0] === x) got.add(w[b][0]); return got; };
    const on = reach('to', 'from');
    return [...reach('from', 'to')].filter((x) => x !== id && on.has(x));
  };
  for (const id of solvers.filter(holds)) {
    const seen = new Set();
    (function walk(at) {
      for (const r of reads[at].filter(holds)) {
        if (r === id) throw fail('the graph has a loop that does not pass through a solver (Trail or Distance)', id, loopThrough(id));
        if (!seen.has(r)) { seen.add(r); walk(r); }
      }
    })(id);
  }
  // A node runs after the nodes it reads (except around a loop). The walk
  // starts at the blocks, so what lies inside a block runs before its End.
  const isBlock = (id) => !!NODES[nodes[id].type].end;
  const blocks = solvers.filter(isBlock);
  const order = [], seen = new Set();
  (function visit(ids) {
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      visit(reads[id]);
      order.push(id);
    }
  })([...blocks, ...solvers]);
  // Inside a block: the nodes with a grid that its End reads and that read the
  // End in turn (a Blur or a Trail between Begin and End). When the block
  // runs more than once per step, they run again with it.
  const reach = (from) => { const got = new Set(); (function walk(id) { for (const r of reads[id]) if (!got.has(r)) { got.add(r); walk(r); } })(from); return got; };
  const inside = {};
  for (const id of blocks) { const mine = reach(id); inside[id] = order.filter((o) => o !== id && mine.has(o) && reach(o).has(id)); }
  // A node that "sleeps" another input (Work Light, worklight.js): while its number "on" is 1, the results that only that
  // input needs are left out of the run. What else still needs them (another input, another way to the picture) stays.
  const sleepers = [];
  for (const id of Object.keys(nodes)) {
    const k = NODES[nodes[id].type]?.sleeps;
    if (!k || nodes[id].bypass || !wired.has(id + '.' + k)) continue;
    const ups = new Map(); for (const [to, from] of wired) { const n = to.slice(0, to.indexOf('.')); if (to === id + '.' + k) continue; (ups.get(n) || ups.set(n, []).get(n)).push(from[0]); }
    const up = (starts) => { const got = new Set(); (function walk(list) { for (const n of list) if (!got.has(n)) { got.add(n); walk(ups.get(n) || []); } })(starts); return got; };
    const alive = up(Object.keys(nodes).filter((n) => NODES[nodes[n].type]?.sink || n === graph?.view)), mine = up([wired.get(id + '.' + k)[0]]);
    const ids = new Set(solvers.filter((n) => mine.has(n) && !alive.has(n)));
    if (ids.size) sleepers.push({ key: `${id}_on`, ids });
  }
  const sleeping = (id, o) => sleepers.some((x) => x.ids.has(id) && +o[x.key] > 0.5);
  // A node with memory that comes to rest (def.rests names its number, in seconds; 0 or none: never): from that time on
  // its steps are left out, so its grids keep what they hold and what reads them may be kept as well (core/still.js).
  // at: the step the plan begins with (none: it always runs, as before).
  const restKey = (id) => { const k = NODES[nodes[id].type]?.rests; return k ? `${id}_${k}` : null; };
  // Light that settles (lightmemory.js): the memory of light of a Shade and what only it reads. Where nothing it reads
  // from outside has changed for SETTLED steps (the rays left to chance aside: the step number), it has
  // counted all the rays it counts and shows what it will go on showing; its passes are then left out until something
  // changes ("calm" in plan). The clocks of the memory (lighteye, …) go on, so it takes up again as if it had run.
  const SETTLING = new Set(['lightface', 'lightrays', 'lightprobe', 'lightspot', 'lightagain', 'lightmoved', 'lightfront', 'lightmet', 'lightgrain', 'lightmemory', 'lightsoft', 'lightwide', 'lightatrous', 'lampsoft', 'lampsofthalf', 'lightwhole', 'halflight']);
  const CLOCKS = new Set(['lighteye', 'lightpass', 'lightstill']);
  const settling = level === 'ultra' ? [] : Object.keys(nodes).filter((id) => SETTLING.has(nodes[id].type) && !nodes[id].bypass && runs[id]?.length);
  const settles = new Set(settling);
  const settleItems = settling.flatMap((id) => runs[id].map((pass) => ({ pass })));
  const settleOwn = new Set(Object.keys(nodes).filter((id) => settles.has(id) || CLOCKS.has(nodes[id].type)).flatMap((id) => (runs[id] || []).flatMap((p) => [passes[p]?.to, ...(passes[p]?.also || [])]).filter(Boolean)));
  let calm = 0, calmSig = null; // steps that nothing it reads from outside changed, and what that was
  // Has the light settled at this step (count: a step is taken, so it counts)? A picture drawn again without a step only
  // looks whether something changed.
  const calmAt = (still, slot, count) => {
    if (!settling.length || !still?.outside) return false;
    const sig = still.outside(settleItems, settleOwn, slot);
    if (sig === calmSig) { if (count && calm < SETTLED) calm++; } else { calmSig = sig; calm = 0; }
    return calm >= SETTLED;
  };
  // Numbers with a memory that come to rest (a Follow, state.steady): once the runtime has read that a step left one as it
  // was while what it reads stayed the same, every next step would too, so its steps are left out until something it reads
  // changes (core/steady.js). Its grid then stays as it is, so what reads it may rest as well (the light, the picture).
  const steadies = Object.keys(nodes).filter((id) => !nodes[id].bypass && runs[id]?.length && NODES[nodes[id].type]?.state?.steady?.(param(id)));
  const steadyOf = Object.fromEntries(steadies.map((id) => [id, {
    items: runs[id].map((pass) => ({ pass })),
    own: new Set(runs[id].flatMap((p) => [passes[p]?.to, ...(passes[p]?.also || [])]).filter(Boolean)),
  }]));
  const resting = (id, o, at) => { if (at === null) return false; const k = restKey(id), r = k ? +o[k] : 0; return r > 0 && at * DT >= r - 1e-9; };
  // How often a block runs in one step: its Iterations, or the Substeps of a Points End.
  // A node with memory that says itself how many rounds a step takes (state.rounds), from its sliders and its cells in CSS pixels.
  const inRounds = (id) => !!NODES[nodes[id].type].state?.rounds;
  const roundsOf = (id, o) => NODES[nodes[id].type].state.rounds((k) => +(o?.[`${id}_${k}`] ?? nodes[id].params?.[k] ?? NODES[nodes[id].type].params[k].v), (o?.cell || 3) * stateScale(id));
  // A node that takes small steps of its own and says itself how many, from its sliders and its cells (state.turnsBy: Fluid 2D).
  const turnsBy = (id) => !!NODES[nodes[id].type].state?.turnsBy;
  const turnsOf = (id, o) => Math.round(Math.min(Math.max(NODES[nodes[id].type].state.turnsBy((k) => +(o?.[`${id}_${k}`] ?? nodes[id].params?.[k] ?? NODES[nodes[id].type].params[k].v), (o?.cell || 3) * stateScale(id)) || 1, 1), 32));
  const rounds = (id, o) => { if (turnsBy(id)) return turnsOf(id, o); const k = NODES[nodes[id].type].pool ? 'substeps' : NODES[nodes[id].type].state?.turns || 'iterations'; return Math.round(Math.min(Math.max(+(o?.[`${id}_${k}`] ?? nodes[id].params?.[k] ?? 1) || 1, 1), 32)); };
  // What a solver reads has to be there at every step; what only the picture
  // reads is worked out once per picture.
  // A memory of light is none of the graph: it may start again at any moment (lightmemory.js), so it does not keep the
  // timeline from jumping, and a picture without a step works it out as well.
  const ofLight = (id) => !!NODES[nodes[id].type].state?.light;
  const stepped = new Set();
  (function need(ids) { for (const id of ids) if (!stepped.has(id)) { stepped.add(id); need(reads[id]); } })(solvers.filter((id) => !holds(id)));

  // ------------------------------------------------------------- parameters
  // A number marked "late" was added to a node that already existed. It gets
  // its place after all the others, so every older graph keeps the places of
  // its numbers and with that its kernels to the letter (and its checksum).
  // The nodes a step of the memory works out (fused into its passes): their numbers steer the simulation. Those of every
  // other node only change how it looks (afterSim): the sim cache of index.js stays when one of them changes.
  const simUnits = new Set(), afterSim = [];
  for (const id of stepped) { simUnits.add(id); for (const p of runs[id] || []) for (const u of passes[p]?.units || []) simUnits.add(u); }
  const look = {}, px = [], late = [], aside = [], asleep = []; // aside: only for the instances of the Comp nodes; asleep: in the numbers, but no kernel reads them until the graph speaks of them
  for (const id of used) {
    for (const [k, p] of Object.entries(paramsOf(nodes[id]))) {
      if (nodes[id].versions && nodes[id].words[k]) look[`${id}_${k}`] = 0; // which version: from its track
      if (p.choice || p.code || p.runtime || (p.dom && !inKernel(id, k)) || p.text || p.out || !exists(id, p, k) || nameOf(id, k) !== `${id}_${k}`) continue;
      if (p.late) late.push(`${id}_${k}`);
      if ((nodes[id].type === 'comp' && (k === 'start' || k === 'state' || k.startsWith('v_')))) aside.push(`${id}_${k}`);
      if (p.wakes === 'use' && !speaks(id, k)) asleep.push(`${id}_${k}`);
      const v = nodes[id].params?.[k] ?? p.v;
      look[`${id}_${k}`] = Array.isArray(p.v) ? (typeof v === 'string' ? hex(v) : [...v]) : +v;
      if (p.px) px.push(`${id}_${k}`);
      if (!simUnits.has(id)) afterSim.push(`${id}_${k}`);
    }
  }

  // (a Blend Space that only a Text reads: its numbers are there for the runtime alone)
  for (const id of spaced.keys()) for (const k of ['x', 'y', 'soft', 'held']) if (!(`${id}_${k}` in look)) { look[`${id}_${k}`] = +param(id)(k); asleep.push(`${id}_${k}`); }
  for (const id of clocks) { look[`${id}_clock`] = 0; late.push(`${id}_clock`); }
  if (jitter || rest || temporal) { look.renderJitter = [0, 0, 0]; late.push('renderJitter'); }
  // What blurs along a movement by itself (a Render Points with streaks "blur", a Vector Blur) has a number that says how
  // many steps the shutter is open: index.js fills it from the "shutter" of the Output, which gets a number of its own
  // for that, so the slider reaches it while it runs; no kernel reads that one.
  const shutters = [...used].flatMap((id) => Object.entries(paramsOf(nodes[id])).filter(([k, p]) => p.shutter && `${id}_${k}` in look).map(([k]) => `${id}_${k}`));
  if (shutters.length && sink && !(`${sink}_shutter` in look)) { look[`${sink}_shutter`] = +(nodes[sink].params?.shutter ?? NODES.output.params.shutter.v); asleep.push(`${sink}_shutter`); late.push(`${sink}_shutter`); }
  // A knob of an Audio Hub that a column follows (recipes.js): a number of its own, so a slider reaches it while it
  // runs; no kernel reads it.
  for (const c of columns) for (const [k, key] of Object.entries(c.follows || {})) if (!(key in look)) { look[key] = +(nodes[c.id].params?.[k] ?? 0); asleep.push(key); }

  // With the floor grid every number keeps the place it has without it, so a simulation stays the same to the last bit.
  if (nodes[FLOOR]) for (const k of [...Object.keys(compileGraph(given, { previews, awake }).look), ...Object.keys(look)].filter((k, i, all) => k in look && all.indexOf(k) === i)) { const v = look[k]; delete look[k]; look[k] = v; }

  // The sliders with keys: their name in the running graph and their track (tracks.js). index.js works
  // each one out at every step and puts it where the slider's number is, so no kernel changes for it.
  // The curves: worked out by plain code before every frame (../curves/run.js), and the textures they are drawn into.
  const wallsOf = (id) => wired.get(id + '.walls')?.[0] || null, walls = [...new Set(walks.map(wallsOf).filter(Boolean))];
  const curvesFor = () => createRun(graph, types, { sheets, points: feeds, hits, tells, walls, ways: followers.map((id) => [id, wired.get(id + '.curves')[0]]), seen: drawn.map(([id]) => id), cooks: cookList.map((k) => k.id), fail });
  const curves = sheets.length || feeds.length || drawn.length || walls.length || followers.length || hits.length || tells.length || cookList.length ? curvesFor() : null;
  // The nodes that stand in a block, and the Layouts those blocks are of (layout.js). The numbers of a Layout are there
  // for the runtime alone: no kernel reads them.
  const placed = Object.keys(nodes).filter((id) => (used.has(id) || onPage().includes(id) || menus.includes(id) || curves?.has(`${id}_ax`)) && NODES[nodes[id].type].params?.in?.blocks && nodes[id].params?.in);
  const layouts = Object.keys(nodes).filter((id) => nodes[id].type === 'layout' && (placed.length && !nodes[id].bypass || used.has(id) || curves?.has(`${id}_b0x`)));
  // What moves the masks (flowing.js) is only there once one of those sliders says something, and then all of it, so they go together.
  const moving = (id) => !!nodes[id].says || MOVING.some((k) => speaks(id, k));
  for (const id of layouts) for (const k of ['gap', 'pad', ...(says(id, 'detail') ? ['inset'] : []), ...(moving(id) ? MOVING : []), 'ratio', 'narrow', 'arrange', 'glide', ...(tabletOf(id) ? ['tabletratio', 'tabletnarrow'] : [])]) { look[`${id}_${k}`] = +param(id)(k); asleep.push(`${id}_${k}`); }

  // words: what the numbers of a choice with keys stand for. limits: where a curve between two keys has to stay.
  const tracks = {}, words = {}, limits = {};
  const plain = (t) => { // colours as three numbers
    const keys = Array.isArray(t) ? t : t.keys;
    if (!keys.some((q) => /^#/.test(q.v))) return t;
    const list = keys.map((q) => ({ ...q, v: typeof q.v === 'string' ? hex(q.v) : q.v }));
    return Array.isArray(t) ? list : { ...t, keys: list };
  };
  for (const [id, n] of Object.entries(nodes)) if (!n.like) for (const [k, p] of Object.entries(paramsOf(n))) {
    if (typeof p.v === 'number' && !p.choice && !p.asked && (p.min !== undefined || p.max !== undefined)) limits[`${id}_${k}`] = p.within ? { within: p.within.map((q) => nameOf(id, q)) } : n.limits?.[k] || { min: p.min, max: p.max }; // (the number of a subnet has limits of its own)
    if (n.words?.[k]) words[`${id}_${k}`] = n.words[k];
  }
  for (const id of Object.keys(nodes)) if (!nodes[id].like) for (const k of Object.keys(nodes[id].keys || {})) {
    const p = paramsOf(nodes[id])[k], track = trackOf(nodes[id], k) && liveTrack(nodes[id], k);
    if (track && !isMuted(nodes[id], k) && keyable(p?.choice ? { ...p, steps: steps(NODES[nodes[id].type], k) } : p) && (p.dom ? onPage().includes(id) || menus.includes(id) || htmls.includes(id) : `${id}_${k}` in look || curves?.has(`${id}_${k}`) || curves?.picks(`${id}_${k}`))) tracks[`${id}_${k}`] = Array.isArray(p.v) ? plain(track) : track;
  }

  // The Text nodes that take part become real text on the page. Their letters
  // stay on top while their shape reaches the picture in place: through nodes
  // that keep every place where it is. Behind a Blur or a Warp the picture
  // shows what became of them, and sharp letters on top would hide just that.
  const inPlace = new Set(), walked = new Set(); // (of a Render Type the same: its letters are real text as well, see type.js)
  (function walk(id) {
    const def = NODES[nodes[id]?.type];
    if (!def || walked.has(id)) return;
    walked.add(id);
    if (onPage().includes(id)) { inPlace.add(id); return; }
    if (def.type && !nodes[id].bypass) { inPlace.add(id); return; }
    const bypassed = nodes[id].bypass && !def.sink;
    if (!bypassed && !(def.sink || def.keeps || def.group === 'Adjust' || def.group === 'Combine')) return;
    for (const w of graph.wires || []) if (w.to[0] === id && (!bypassed || w.to[1] === def.in?.[0]?.name)) walk(w.from[0]);
  })(view || sink);
  for (const id of onPage()) if (nodes[id].copyOf && inPlace.has(nodes[id].copyOf)) inPlace.add(id);
  // The Comp nodes whose picture reaches the page in place: their letters are real text over it (instances.js). Through a
  // Scenes as well: what is not in view there is out of sight, and so are its letters.
  const compsInPlace = new Set(), seenComp = new Set();
  (function walk(id) {
    const def = NODES[nodes[id]?.type];
    if (!def || seenComp.has(id)) return;
    seenComp.add(id);
    if (nodes[id].type === 'comp') { if (!nodes[id].bypass) compsInPlace.add(id); return; }
    const bypassed = nodes[id].bypass && !def.sink;
    if (!bypassed && !(def.sink || def.keeps || def.group === 'Adjust' || def.group === 'Combine' || nodes[id].type === 'scenes')) return;
    for (const w of graph.wires || []) if (w.to[0] === id && (!bypassed || w.to[1] === def.in?.[0]?.name)) walk(w.from[0]);
  })(view || sink);
  const design = onPage().map((id) => {
    const params = {}, drawn = texts.includes(id) ? id : nodes[id].copyOf, channel = texts.includes(drawn) ? texts.indexOf(drawn) : null;
    for (const [k, p] of Object.entries(NODES[nodes[id].type].params)) if (!p.hidden) params[k] = nodes[id].params?.[k] ?? p.v;
    if (glides(nodes[id])) params[STATE] = +(nodes[id].params?.[STATE] ?? 0);
    return { id, channel, params, ...(wired.has(id + '.data') && !nodes[id].bypass ? { fed: lettered.includes(id) && param(id)('lay') === 'as lines' ? 'lines' : 'places' } : null), ...(nodes[id].says && !nodes[id].bypass ? { says: Object.keys(nodes[id].says), adds: !!nodes[id].says.row?.add } : null), inPlace: inPlace.has(id), grid: lettered.includes(id) ? grid(id) : null, typed: typed.includes(id), axed: typed.some((t) => t !== id && NODES[nodes[t].type].type && besideOf((wired.get(t + '.type') || wired.get(t + '.points'))[0]) === id) };
  });
  // What is on the way to the picture: only there a Render Type may put letters on the page.
  const shown = new Set();
  (function walk(id) { if (!nodes[id] || shown.has(id)) return; shown.add(id); for (const w of graph.wires || []) if (w.to[0] === id) walk(w.from[0]); })(view || sink);
  const type = solvers.filter((id) => NODES[nodes[id].type].type && shown.has(id) && wired.has(id + '.points')).map((id) => {
    const letters = param(id)('letters');
    return { id, text: besideOf((wired.get(id + '.type') || wired.get(id + '.points'))[0]), grid: grid(id) + '_row', ...(param(id)('grid') === 'fine' ? { fine: true } : null), ...(param(id)('lies') === 'in its plane' && param(id)('vary') === 'off' ? { flat: true } : null), swaps: !!context(id).given(SWAP) || rowsTo((wired.get(id + '.type') || wired.get(id + '.points'))[0]).length > 0 || picks(context(id)), pivot: param(id)('pivot'),
      ...(param(id)('steady') === 'on' ? { steady: true } : {}),
      ...(param(id)('detail') === 'by size' && param(id)('dots') === 'drawn' ? { drawn: true } : {}),
      ...(cardNumbers(param(id)('numbers')).length || param(id)('whichrank') === RANK_WIRE ? { vars: cardNumbers(param(id)('numbers')).slice(0, param(id)('whichrank') === RANK_WIRE ? 3 : 4) } : {}),
      ...(param(id)('detail') === 'by size' && (+param(id)('budget') || +param(id)('budgetnarrow') || param(id)('clear') === 'on') ? { budget: { most: +param(id)('budget') || 0, narrow: +param(id)('budgetnarrow') || 0, by: cardNumbers(param(id)('rank')), pick: param(id)('whichrank') === RANK_WIRE, clear: param(id)('clear') === 'on', least: +param(id)('cardleast') || 0 } } : {}),
      ...(String(param(id)('hovername') || '') ? { hovername: String(param(id)('hovername')) } : {}),
      ...(+param(id)('frost') ? { frost: { blur: +param(id)('frost'), light: +param(id)('frostlight') || 0, above: +param(id)('frostabove') || 0, colour: String(param(id)('frostcolour') || ''), ...(param(id)('frostropes') === 'ink' ? { ropes: 'ink', ink: (([r, g, b]) => `rgb(${[r, g, b].map((v) => Math.round(Math.min(1, Math.max(0, +v || 0)) ** (1 / 2.2) * 255))})`)(param(id)('frostink') || [0.03, 0.035, 0.045]) } : {}) } } : {}),
      ...(['breathe', 'lean', 'give', 'lift', 'enter'].some((k) => +param(id)(k)) ? { life: Object.fromEntries(['breathe', 'lean', 'give', 'lift', ...(+param(id)('enter') ? ['enter', 'enterstep', 'overshoot'] : [])].map((k) => [k, +param(id)(k) || 0])) } : {}),
      ...(param(id)('detail') === 'by size' ? { detail: { label: +param(id)('labelbelow') || 0, dot: +param(id)('dotbelow') || 0, name: +param(id)('namesize') || 11, plain: param(id)('names') === 'plain' } } : {}),
      ...(param(id)('vary') === 'off' ? {} : { vary: param(id)('vary'), ends: ['width0', 'width1'].map(param(id)) }),
      html: param(id)('vary') === 'off' && (param(id)('clip') ?? 'off') === 'off' && !context(id).given('bend') && !context(id).given('fill') && !context(id).has('squash') && !wired.has(id + '.move') && (letters === 'always' || (letters !== 'never' && inPlace.has(id))), count: (o) => pointCount(id, 'points', o) };
  });
  // Render Lines on the page ("layer: page", lines.js): type.js draws their points there, in step with the letters.
  for (const id of solvers) {
    if (nodes[id].type !== 'renderlines' || param(id)('layer') !== 'page' || !shown.has(id) || !wired.has(id + '.points')) continue;
    const p = param(id), num = (k) => +p(k);
    type.push({ id, html: true, grid: grid(id), count: (o) => pointCount(id, 'points', o),
      lines: { width: num('width'), start: num('start'), end: num('end'), closed: p('ends') === 'closed', pattern: p('pattern'), dash: num('dash'), gap: num('gap'), rest: num('rest'), speed: num('speed'), offset: num('offset'), vary: num('vary'), gain: num('gain'), add: p('blend') === 'add', soft: num('soft') } });
  }


  const bars = menus.map((id) => ({ ...menuOf(id, param(id)('items'), nodes[id].scenes, param(id)('start')), params: Object.fromEntries(Object.entries(NODES.menu.params).filter(([, p]) => p.dom || p === NODES.menu.params.in).map(([k]) => [k, param(id)(k)])) }));
  // The sliders of a Text that differ between its states: index.js mixes them once per picture, unless they have keys of their own.
  const mixes = {};
  for (const id of onPage()) if (glides(nodes[id])) {
    const from = nodes[id].stateFrom, linked = (list) => (from?.link ? from.link.map((i) => list[i]) : list); // (a Director in front: its order, by name)
    for (const k of differing(nodes[id])) { const p = NODES[nodes[id].type].params[k]; if (p) mixes[`${id}_${k}`] = { by: `${id}_${STATE}`, list: linked(listOf(nodes[id], k)), min: p.min, max: p.max, ...(from ? { director: from.node, ...(from.spring ? { spring: from.spring } : null) } : null), ...(nodes[id].spaceFrom ? { space: nodes[id].spaceFrom.node, of: matchStates(nodes[id].states.map((s) => s.name), readPoints(param(nodes[id].spaceFrom.node)('points')).points.map((q) => q.name)) } : null) }; }
    const track = !isMuted(nodes[id], STATE) && trackOf(nodes[id], STATE) && liveTrack(nodes[id], STATE);
    if (track) tracks[`${id}_${STATE}`] = track;
    limits[`${id}_${STATE}`] = { min: 0, max: nodes[id].states.length - 1 };
  }

  // ------------------------------------------------------------- the load
  // A guess of where the work is, from the text of the kernels (no timer, so
  // it works on both backends and costs nothing while it runs). A node that
  // asks its input N times makes the whole chain in front of it N times as
  // heavy, until a node that holds its result (Cache, Blur, a solver) cuts the
  // chain: that one reads a grid instead. For every function: how often it
  // calls each function it needs (a call inside a loop counts once per round),
  // and what it costs itself (lines, again times the rounds, a texture read
  // costs more than a sum). From that, for every node: how many times per
  // pixel it is worked out in each pass, times the pixels of that pass.
  const LOOP = /\bfor\s*\(\s*(?:var|let)\s+(\w+)\s*:\s*i32\s*=\s*(-?\w+)\s*;\s*\1\s*(<=|<)\s*(-?\w+)/;
  const LOOP_CONST = { PULSES: 2 };
  const num = (t) => (/^-?\d+$/.test(t) ? +t : LOOP_CONST[t] ?? 4);
  const shape = new Map(); // function -> { calls: Map(name -> times per call), own }
  function analyse(name) {
    if (shape.has(name)) return shape.get(name);
    const rec = fns.get(name), calls = new Map();
    let own = 1, depth = 0;
    const loops = [];
    for (const line of rec.text.split('\n').slice(1)) {
      const m = line.match(LOOP);
      let rounds = loops.reduce((a, l) => a * l.trips, 1);
      const opens = (line.match(/\{/g) || []).length, closes = (line.match(/\}/g) || []).length;
      if (m) {
        const trips = Math.max(1, num(m[4]) - num(m[2]) + (m[3] === '<=' ? 1 : 0));
        if (opens > closes) loops.push({ trips, depth: depth + opens - closes }); else rounds *= trips; // a loop on one line
      }
      if (/^\s*[{}]*\s*$/.test(line)) { depth += opens - closes; while (loops.length && depth < loops[loops.length - 1].depth) loops.pop(); continue; }
      own += rounds * (/\b(g_\w+|\w+Raw|\w*[sS]ample\w*|bilinear\w*|textureLoad)\(|\btext\b|\bimage\b/.test(line) ? 1 : 0.25);
      for (const dep of rec.deps) {
        const n = line.split(dep + '(').length - 1;
        if (n) calls.set(dep, (calls.get(dep) || 0) + n * rounds);
      }
      depth += opens - closes;
      while (loops.length && depth < loops[loops.length - 1].depth) loops.pop();
    }
    const r = { calls, own };
    shape.set(name, r);
    return r;
  }
  const ids = Object.keys(nodes).sort((a, b) => b.length - a.length);
  const ownerOf = (fn) => ids.find((id) => fn.startsWith(`n_${id}_`) || fn.startsWith(`h_${id}_`) || fn === `s_${id}`);
  // How often each function is worked out for one pixel of a pass.
  function evaluations(root) {
    const order = [], seenFn = new Set();
    (function walk(f) {
      if (seenFn.has(f) || !fns.has(f)) return;
      seenFn.add(f);
      for (const d of analyse(f).calls.keys()) walk(d);
      order.push(f);
    })(root);
    const times = new Map([[root, 1]]);
    for (const f of order.reverse()) for (const [d, n] of analyse(f).calls) times.set(d, (times.get(d) || 0) + (times.get(f) || 0) * n);
    return times;
  }
  // A chain that is asked for many times at every place: a Blur, a Warp or a Slope reads what is before it at many places,
  // and all of that is worked out again for each of them. [{ node, times, by }] for what is worked out OFTEN times or more
  // for every place of a kernel, and is a chain of its own (it reads further nodes), with the node that asks: a Cache
  // between the two keeps it once. Only what the agent and the studio say; the kernels stay as they are.
  const OFTEN = 24;
  function often() {
    const found = new Map();
    for (const [g] of fns) {
      const by = ownerOf(g);
      if (!by) continue;
      for (const [f, n] of analyse(g).calls) {
        const id = ownerOf(f);
        if (!id || id === by || n < OFTEN || !fns.has(f) || ![...analyse(f).calls.keys()].some((d) => ownerOf(d) && ownerOf(d) !== id)) continue;
        const name = namedOf(id), was = found.get(name);
        if (!was || was.times < n) found.set(name, { node: name, times: Math.round(n), by: namedOf(by) });
      }
    }
    // (a shape in space is asked at every step of every ray by design: that is how it is seen, and no Cache helps there)
    const flat = (id) => { const d = nodes[id] && NODES[nodes[id].type]; return d && id in (graph.nodes || {}) && !d.volume && !['Volume', '3D', 'Light', 'Points'].includes(d.group); };
    return [...found.values()].filter((x) => x.by && x.by !== x.node && flat(x.node) && flat(x.by));
  }
  // A Slope or an Edge Detect with "kept" off whose kernel text, with the chain in front written out at each of its reads,
  // is KEEPABLE_FROM characters or more (writtenOf, as for the pairs and the shared chain): slow to build on WebGL2, where
  // Direct3D writes every read out. [{ node, size, reads }]; the studio and the agent offer "kept" on fine for it. Only
  // what they say: the kernels stay as they are.
  function keepable() {
    const list = [];
    for (const [id, n] of Object.entries(nodes)) {
      const reads = KEPT_READS[n.type], f = `n_${id}_out`;
      if (!reads || n.bypass || (n.params?.kept && n.params.kept !== 'off') || !fns.has(f)) continue;
      const size = writtenOf(f);
      if (size >= KEEPABLE_FROM) list.push({ node: namedOf(id), size, reads });
    }
    return list;
  }
  // What runs lower than the best it can do, for these values: [{ node, what, asked, runs, why, message }]. Here only
  // what the target (the quality) and a limit of every device do; what the backend and the device do comes from index.js.
  const most = QUALITY.ultra, shadowed = new Set(), repeated = new Set();
  const namedOf = (id) => nodes[id].like || nodes[id].owner || id;
  for (const [f, rec] of fns) if (/\bU\.shadow\b/.test(rec.text)) { const id = ownerOf(f); if (id) shadowed.add(namedOf(id)); }
  for (const id of used) if (nodes[id] && (NODES[nodes[id].type].state?.repeat || runs[id]?.some((p) => again.has(p)))) repeated.add(namedOf(id));
  function lower(o) {
    const list = [];
    const target = (node, what, asked, runs, message) => { if (runs < asked) list.push({ node, what, asked, runs, why: 'target', message }); };
    for (const id of shadowed) target(id, 'light steps', most.shadow, o.shadow, `Its light takes ${o.shadow} of the ${most.shadow} steps that the Render target takes.`);
    for (const id of used) if (nodes[id].share < GRAINS.ultra.share) { const n = countOf(id, o, new Set()), most = Math.round(n / nodes[id].share * GRAINS.ultra.share); target(namedOf(id), 'points', most, n, `It makes ${n} points for this target; the Render target makes ${most}, and smaller.`); }
    for (const id of repeated) target(id, 'rounds', most.iters, o.iters, `It solves in ${o.iters} of the ${most.iters} rounds that the Render target takes.`);
    for (const id of new Set([...used].flatMap((k) => nodes[k]?.sharp || []))) if (nodes[id]) list.push({ node: namedOf(id), what: 'haze', asked: 'blurred', runs: 'sharp', why: 'limit',
      message: `The four surfaces in this light leave no texture for haze, so what is seen through them stays sharp. With one surface less it works.` });
    for (const u of graph.delays?.undone || []) list.push({ node: u.node, what: 'delay', asked: `${u.seconds} s`, runs: 'no delay', why: 'limit',
      message: `A wire into it has a delay of ${u.seconds} s, but carries no number: points, curves, a camera or a lamp. It arrives without that delay.` });
    for (const [id, out] of cuts) list.push({ node: namedOf(id), what: 'textures', asked: 'one kernel', runs: 'two kernels', why: 'limit',
      message: `What comes together after it reads more than ${MOST_TEXTURES} textures, the most one kernel may read. So its "${out}" is kept as a picture of its own.` });
    return list;
  }

  // The load for a quality: o = { cell, scale, iters, dpr, w, h }; units of one
  // simple sum per pixel of the picture. Only the shares mean something.
  // With o.view (what a Scenes has in view, see scenes.js) what does not run costs nothing.
  // With times (what the video card took per pass, in ms per picture) the units are those ms: the time of a pass is
  // shared out over the nodes in it by the same guess, because one kernel holds many nodes.
  // The parts of a node that the graph does not show, as the Perf panel says them (passes named h_<node>_<part>_<k>).
  const PART_SAID = { raysB: 'bounce light', rays: 'light rays', probeB: 'probes of bounce light', probe: 'light probes', probeG: 'probes of glow',
    lampsoft: 'soft shadow of the lamp', whole: 'mean of the still picture', softB: 'bounce light, smoothed', keptB: 'bounce light, kept', own: 'own light',
    sdf: 'distance field', front: 'front', face: 'faces', moved: 'what moved', still: 'still count', eye: 'eye', press: 'pressure', worldcache: 'cached world' };
  function load(o, times = null) {
    const picture = (o.w * o.dpr * o.scale) * (o.h * o.dpr * o.scale), cells = (o.w / o.cell) * (o.h / o.cell);
    // sizes: how many places a node works out each time it runs, as a part of the pixels of the picture (1: one for every
    // pixel; 0.25: one for every four, so softer than the screen when it keeps a picture). The finest pass of the node counts.
    const units = {}, done = new Set(), sizes = {}, inside = {}; // (inside: what each measured pass holds, by the guess)
    const add = (root, pixels, names = [root]) => {
      const at = pixels / picture;
      if (times) { if (done.has(root)) return; done.add(root); } // a pass that runs more than once has one time, for all of them
      const mine = {};
      for (const [f, n] of evaluations(root)) {
        const id = ownerOf(f), to = id && (nodes[id].like || nodes[id].owner || id);
        if (id) { mine[to] = (mine[to] || 0) + n * analyse(f).own * pixels; sizes[to] = Math.max(sizes[to] || 0, at); }
      }
      const all = Object.values(mine).reduce((a, b) => a + b, 0), ms = times && names.reduce((a, n) => a + (times[n] || 0), 0);
      if (times) for (const n of names) inside[n] = { mine, all };
      if (times && !all) { if (sink && ms) units[sink] = (units[sink] || 0) + ms; return; } // a picture of nothing still has to be drawn
      for (const [id, u] of Object.entries(mine)) units[id] = (units[id] || 0) + (times ? ms * u / all : u);
    };
    add('compose', picture, ['image']);
    for (const id of solvers) {
      const def = NODES[nodes[id].type];
      if (o.view && !o.view.runs.has(id)) continue;
      if (def.scenes) stepsOf(id).forEach((st, k) => { if (!o.view || o.view.show[id].some(([i]) => i === st.scene)) add(`h_${id}_${k}`, picture); });
      else if (def.hold) { for (const p of runs[id].slice(0, lead[id] || 0)) add(p, grids[passes[p].to].pairs ? cells * 4 / (grids[passes[p].to].pairs ** 2) : grids[passes[p].to].size[0] * grids[passes[p].to].size[1] * (1 + (passes[p].also?.length || 0))); stepsOf(id).forEach((st, k, all) => { if (unneeded[id]?.(k, o)) return; const fixed = (all[st.again] || st).size; if (fixed) return add(`h_${id}_${st.again ?? k}`, fixed[0] * fixed[1]); const sc = held.get(grid(id) + (st.to ? '_' + st.to : '')) || 1; add(`h_${id}_${st.again ?? k}`, sc === 'half' ? picture / 4 : sc === 'full' || sc === 'finer' ? picture * (st.twice ? 4 : 1) : cells / (sc * sc)); }); }
      else if (def.pool) add(`s_${id}`, wideOf(id) ** 2 * partsOf(id).length * rounds(id), byOuts(partsOf(id)).map((g) => `s_${id}_${g[0]}`));
      else if (passesOf(id)) passesOf(id).forEach((st, k) => add(`s_${id}_${k}`, (st.size ? st.size[0] * st.size[1] : cells / stateScale(id) ** 2) * (st.times ? st.times : st.repeat ? partOf(st.repeat, o) : 1) * (def.state.turns ? rounds(id, o) : 1)));
      else if (def.state.size) { const s = sizeOf(id); add(`s_${id}`, s[0] * s[1]); }
      else add(`s_${id}`, cells / (stateScale(id) ** 2) * (def.state.repeat ? o.iters : inRounds(id) ? roundsOf(id, o) : isBlock(id) ? rounds(id) : 1));
    }
    const total = Object.values(units).reduce((a, b) => a + b, 0) || 1;
    return { nodes: units, total, sizes, ...(times ? { measured: true, passes: measuredPasses(times, inside) } : null) };
  }
  // What the video card took per pass, with the node it is a part of and what it does there: [{ node, part, ms, passes }],
  // the heaviest first. A Shade spends most of its time in parts the graph does not show (bounce light, probes, the soft
  // shadow of a lamp), and a share of a kernel by guess can blame another node; these are measured, nothing is shared out.
  // The passes of one part (the rounds of a distance field, two halves of a soft shadow) are one line. One kernel may hold a
  // chain of nodes: inside names the others in it with a part of the time by the guess (5 % of it or more, the largest first).
  function measuredPasses(times, inside = {}, most = 8) {
    const found = new Map();
    for (const [name, ms] of Object.entries(times)) {
      if (!(ms > 0)) continue;
      let node = sink || null, part = 'the picture';
      if (name !== 'image') {
        const rest = name.replace(/^[sh]_/, ''), id = ids.find((i) => rest === i || rest.startsWith(i + '_'));
        if (!id) continue;
        const owner = nodes[id].owner && nodes[nodes[id].owner] ? nodes[id].owner : null;
        const word = (owner ? id.slice(owner.length + 1) : rest.slice(id.length + 1)).split('_').find((w) => w && !/^\d+$/.test(w)) || '';
        node = namedOf(owner || id); part = PART_SAID[word] ?? word;
      }
      const key = node + '|' + part, was = found.get(key);
      const x = was || { node, part, ms: 0, passes: 0, with: {} };
      x.ms += ms; x.passes += 1; if (!was) found.set(key, x);
      const held = inside[name];
      if (held?.all) for (const [id, u] of Object.entries(held.mine)) if (id !== node) x.with[id] = (x.with[id] || 0) + ms * u / held.all;
    }
    return [...found.values()].sort((a, b) => b.ms - a.ms).slice(0, most).map(({ with: w, ...x }) => ({ ...x, ms: Math.round(x.ms * 1e4) / 1e4,
      inside: Object.entries(w).filter(([, v]) => v >= x.ms * 0.05).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id) }));
  }

  // ----------------------------------------------------------- the scenes
  // What the runtime has to know to skip what nobody sees (scenes.js). Names in "needs": the nodes with a grid, and
  const spaceAt = (id) => { const points = readPoints(param(id)('points')).points; return { points, pieces: piecesOf(points), method: param(id)('method'), reach: points.map((_, j) => reachOf(points, j)), x: id + '_x', y: id + '_y', soft: id + '_soft' }; };
  // c:<node> for drawn curves, f:<node> for a film, t:<node> for a Text.
  const scenes = scened ? (() => {
    const isScenes = (id) => !!NODES[nodes[id]?.type]?.scenes;
    const ofPass = (name, p = passes[name]) => { return [...p.units.filter((u) => solvers.includes(u)), ...(p.texts || []).map((id) => 't:' + id),
      ...p.reads.flatMap((r) => (r.startsWith('sheet_') ? ['c:' + r.slice(6)] : r.startsWith('way_') ? ['c:' + r.slice(4)] : r.startsWith('film_') ? ['f:' + r.slice(5)] : r.startsWith('comp_') ? ['x:' + r.slice(5)] : /^(depth|seen|track)_/.test(r) && models.includes(r.slice(r.indexOf('_') + 1)) ? ['m:' + r.slice(r.indexOf('_') + 1)] : feeds.some((id) => grid(id) === r) ? ['c:' + feeds.find((id) => grid(id) === r)] : []))]; };
    const passOf = (id, i) => { const k = stepsOf(id).findIndex((st) => st.scene === i); return k < 0 ? null : runs[id][k]; };
    const edges = new Map(solvers.map((id) => [id, isScenes(id) ? null : [...new Set(runs[id].flatMap((p) => ofPass(p)))]]));
    for (const id of models) edges.set('m:' + id, ofPass('feed_' + id));
    // now: what every Scenes shows, or null for all it has.
    const walk = (from, now) => { const got = new Set(); (function visit(list) { for (const x of list) if (!got.has(x)) { got.add(x);
      if (isScenes(x)) visit(now ? now[x].flatMap((i) => { const p = passOf(x, i); return p ? ofPass(p) : []; }) : runs[x].flatMap((p) => ofPass(p))); else visit(edges.get(x) || []); } })(from); return got; };
    // Always at work: the picture, what tells the page something, the numbers on "pick", and (for the small pictures
    // of the studio) what is on the way to nothing.
    const logs = solvers.filter((id) => nodes[id].type === 'scenepick' || nodes[id].type === 'cuelog' || nodes[id].type === 'spacelog' || nodes[id].type === 'spaceweights');
    const roots = [...ofPass('image'), ...atPixel.flatMap((p) => ofPass(p)), ...events.map((e) => e.id), ...logs], all = walk(roots, null);
    for (const id of [...order].reverse()) if (!all.has(id)) { roots.push(id); walk([id], null).forEach((x) => all.add(x)); }
    const loose = [...sheets, ...feeds, ...followers].map((id) => 'c:' + id).filter((x) => !all.has(x));
    // A Scenes that a Blend Space mixes: its points, their triangles, which scene each point gives its weight to (the
    // scene with its name in "names", else the one with its number), and where the place of the plane comes from.
    const spaceOf = (id) => {
      const sp = nodes[id].spaceFrom, points = readPoints(param(sp.node)('points')).points, names = String(param(id)('names') || '').split(',').map((t) => t.trim().toLowerCase());
      const log = sp.log && solvers.includes(sp.log) ? grid(sp.log) : null, live = nodes[sp.node].type === 'blendlive';
      return { log, space: { node: sp.node, points, pieces: piecesOf(points), ...(live ? { live, method: param(sp.node)('method'), reach: points.map((_, j) => reachOf(points, j)), soft: sp.node + '_soft' } : null), scene: points.map((p, j) => { const k = names.indexOf(p.name.toLowerCase()); return k >= 0 ? k : j; }), x: sp.node + '_x', y: sp.node + '_y' },
        byHand: () => !log && !['x', 'y', ...(live ? ['soft'] : [])].some((k) => trackOf(nodes[sp.node], k)) };
    };
    const list = [...order].reverse().filter(isScenes).map((id) => {
      const st = stepsOf(id), get = param(id), from = nodes[id].pickFrom, key = from?.key || id + '_pick', animated = from ? !!trackOf(nodes[from.node], 'value') && !isMuted(nodes[from.node], 'value') : !!trackOf(nodes[id], 'pick') && !isMuted(nodes[id], 'pick');
      return { id, grid: grid(id), count: Math.max(...st.map((s) => s.scene)) + 1, transition: get('transition'), pattern: wired.has(id + '.pattern'), each: get('cuts') === 'each', goesOn: Array.from({ length: 8 }, (_, i) => get('back' + i) === 'go on'),
        from, log: nodes[id].pickLog && solvers.includes(nodes[id].pickLog) ? grid(nodes[id].pickLog) : null, byHand: () => !animated && key.length > 0, ...(nodes[id].spaceFrom ? spaceOf(id) : null) };
    });
    const closures = new Map();
    return { list, texts: onPage(),
      needs: (now, inspect = -1) => new Set([...walk([...roots, // (the wire that is looked at, too: only its part of the probe is drawn)
        ...[inspect].flat().flatMap((i) => (probe?.list[i] ? ofPass('', kernel(output(...probe.list[i]))) : []))], now), ...loose]),
      closure: (id, i) => { const k = id + ' ' + i, p = passOf(id, i); if (!closures.has(k)) closures.set(k, p ? [...walk(ofPass(p), null)] : []); return closures.get(k); },
      memory: Object.fromEntries(solvers.filter((id) => !holds(id)).map((id) => [id, NODES[nodes[id].type].pool ? partsOf(id).map((k) => `${grid(id)}_${k}`) : [...new Set((passesOf(id) || [{}]).map((st) => gridOf(id, st)))]])) };
  })() : null;

  // A block of points that is not whole does nothing, and nothing in the picture says why: the points stay where they
  // are born. Said on the node: a Begin without its End, an End without its Begin, and two that do not reach each other.
  // (One that is bypassed is meant to do nothing. A half is said as soon as it is one, also while no wire leaves it.)
  const halves = () => {
    const said = new Map(), say = (id, text) => said.set(nodes[id].like || id, text), awake = (id) => nodes[id] && !nodes[id].bypass;
    const reaches = (from, to) => { // back along the wires
      const seen = new Set([from]);
      for (const at of seen) for (const w of graph?.wires || []) if (w.to[0] === at && nodes[w.from[0]]) { if (w.from[0] === to) return true; seen.add(w.from[0]); }
      return false;
    };
    // Fewer points than the slider says, because the choice next to it has no room for them.
    for (const id of Object.keys(nodes)) { const def = NODES[nodes[id].type], ask = def.room && !follows(id) && !nodes[id].keys?.count && Math.floor(+param(id)('count') * (nodes[id].share || 1)), room = ask && def.room(param(id)); if (ask > room && awake(id)) say(id, `This ${def.title} asks for ${ask} points and has room for ${room}. Set "points" to more.`); }
    // A live mesh node of the SOP layer that would make more triangles than the target has room for: the rest is left out.
    // (Not after a cooked node: its count is a bound, what it makes is known only when it is cooked.)
    const cookedUp = (id, seen = new Set()) => (graph?.wires || []).some((w) => w.to[0] === id && nodes[w.from[0]] && !seen.has(w.from[0]) && (seen.add(w.from[0]), NODES[nodes[w.from[0]].type]?.cook || cookedUp(w.from[0], seen)));
    for (const id of Object.keys(nodes)) {
      const def = NODES[nodes[id].type];
      if (!def.sop || def.cook || !def.count || !awake(id) || follows(id) || cookedUp(id)) continue;
      const get = (k) => nodes[id].params?.[k] ?? def.params[k]?.v, input = (name) => pointCount(id, name, null, new Set());
      const room = Math.floor(def.count(get, input, level)), all = Math.floor(def.count(get, input, 'all'));
      if (all > room) say(id, `This ${def.title} can make up to ${all} triangles and the target (${{ low: 'Web', high: 'Desktop', ultra: 'Render' }[level] || level}) has room for ${room}: what comes past that is left out (empty places count too, as the walls of faces outside its group). A Mesh Compact before it (it keeps only the real triangles), fewer faces before it, or a higher target.`);
    }
    // The same for a block that takes as many as its source: the rest is left out, for a closed skin that is its back.
    for (const id of Object.keys(nodes)) { const def = NODES[nodes[id].type]; if (!def.room || !follows(id) || !awake(id)) continue; const come = pointCount(id, pointsIn(id), null, new Set()), room = def.room(param(id)); if (come > room) say(id, `${come} points come in and this ${def.title} has room for ${room}, so the rest is left out. Set "points" to more.`); }
    for (const id of Object.keys(nodes)) {
      const def = NODES[nodes[id]?.type], other = NODES[def?.pair]?.title;
      if (!awake(id) || !other || !(def.pool || NODES[def.pair].pool)) continue;
      if (def.begin) {
        const end = nodes[id].block;
        if (!NODES[nodes[end]?.type]?.end) say(id, `This ${def.title} has no ${other}, so its points do not move. Add a new ${def.title}: it comes with its ${other}, and use that pair instead.`);
        else if (awake(end) && used.has(id) && !reaches(end, id)) say(id, `The points of this ${def.title} do not reach its ${other}, so they do not move. Wire them through the nodes of the block into the ${other}.`);
      } else if (!Object.values(nodes).some((n) => n.block === id && NODES[n.type]?.begin)) say(id, `This ${def.title} has no ${other}, so it remembers nothing and its points do not move. Add a new ${def.title}: it comes with its ${other}, and use that pair instead.`);
    }
    return said.size ? [...said] : null;
  };

  // An Audio In on a file that is heard but feeds nothing (the music under a montage): it takes part all the same, so it
  // plays with the timeline and goes into a film (studio/soundtrack.js).
  for (const [id, n] of Object.entries(nodes)) if (n.type === 'audioin' && !n.bypass && !audios.includes(id) && param(id)('from') === 'file' && String(param(id)('src')).trim() && param(id)('hear') !== 'off') audios.push(id);

  return {
    // The wires that went into a slider that takes none and so did nothing ('node.slider'): a slider with "when" needs
    // "port: true" to take one (types.js portable).
    unwired: [...unwired], unwiredTypes: Object.fromEntries([...unwired].map((at) => [at, nodes[at.slice(0, at.lastIndexOf('.'))]?.type])),
    // What the points of each node carry by name: { node: { name: slot } } (tools/agent.mjs wires, the tip on a wire in the studio)
    get carried() { const out = {}; for (const id of Object.keys(nodes)) { try { if (types.out?.(id)?.type === 'points' || pointsIn(id)) { const m = namesOf(id); if (Object.keys(m).length) out[id] = m; } } catch { /* a node that cannot say */ } } return out; },
    name: 'graph', graph: given, scenes,
    skins: fineSkins ? { coarse: !!skins } : null, // the skins of its Fluid Surfaces can be coarser (coarserSkins), and whether they are
    fewer: fewer ? { share: points < 1 ? points : 1 } : null, // fewer points can be asked (fewerPoints), and the share that was
    // The nodes past the "live" bound (live.js): which, which of them have memory, and whether they play at the bound.
    beyond: pastLive.beyond.length ? { nodes: pastLive.beyond, memory: pastLive.memory, ...(pastLive.pinned.length ? { pinned: pastLive.pinned } : null), proxied: pastLive.proxied } : null,
    format: sink ? formatOf(nodes[sink]) : null, // the canvas the shown Output is made for, or null when it says none
    halves: halves(),
    // The numbers of the Texts that only the video card knows (says.js), and the Times whose clock on the wall is read (clocks.js).
    says: sayLogs.length ? sayLogs.map((s) => ({ ...s, grid: grid(s.node) })) : null,
    // An Idle Pointer on "drives: every node": the runtime moves the pointer of the whole graph while nobody is there (core/idle.js).
    idle: (() => { const id = Object.keys(nodes).find((x) => nodes[x].type === 'idlepointer' && !nodes[x].bypass && String(param(x)('drives')) === 'every node'); if (!id) return null; const get = (k) => param(id)(k);
      return { key: `${id}_now`, after: +get('after'), fade: +get('fade'), start: String(get('start')), speed: +get('speed'), reach: +get('reach'), strokes: +get('strokes'), seed: +get('seed') }; })(),
    clocks: (() => { const get = (id, k) => String(param(id)(k)), out = Object.keys(nodes).filter((id) => nodes[id].type === 'time' && !nodes[id].twin && (`${id}_dayAt` in look || `${id}_leftAt` in look || curves?.has(`${id}_dayAt`))).map((id) => ({ id, moment: get(id, 'moment'), starts: get(id, 'starts') })); return out.length ? out : null; })(),
    // The Directors: their states and cues, and where each input they read comes from (director.js).
    directors: directors.length ? directors.map((id) => {
      const get = param(id), states = statesOf(get('states')), { cues, wrong } = readCues(get('cues'), states), inputs = {};
      for (const [name, i] of Object.entries(nodes[id].cueInputs)) inputs[name] = i.log ? { log: grid(i.log), kind: i.kind } : { key: i.key, kind: i.kind };
      return { id, kind: 'director', needs: needsOf(id), states, count: states.length, start: Math.min(Math.max(0, Math.round(+get('start') || 0)), Math.max(0, states.length - 1)), cues, wrong, ahead: get('ahead') !== 'asked',
        inputs, reads: [...new Set(cues.flatMap((c) => [c.input, c.if?.input]).filter(Boolean))],
        logs: Object.entries(inputs).filter(([, i]) => i.log).map(([name, i]) => ({ name, grid: i.log })) };
    }) : null,
    // The Events: what they let through, worked out by the clock of the Directors (event.js, director.js).
    eventNodes: eventNodes.length ? eventNodes.map((id) => {
      const get = param(id), inputs = {};
      for (const [name, i] of Object.entries(nodes[id].cueInputs)) inputs[name] = i.log ? { log: grid(i.log), kind: i.kind } : { key: i.key, kind: i.kind };
      return { id, kind: 'event', needs: needsOf(id), mode: String(get('mode')), n: Math.max(1, Math.round(+get('n') || 1)), wait: Math.max(0, Math.round((+get('delay') || 0) * 60)),
        inputs, reads: Object.keys(inputs), logs: Object.entries(inputs).filter(([, i]) => i.log).map(([name, i]) => ({ name, grid: i.log })) };
    }) : null,
    // The Event Outs a Page In of the project listens to: an Event of their own, worked out by the same clock (event.js).
    heard: heard.length ? heard.map((id) => {
      const i = nodes[id].heardInput, input = i.log ? { log: grid(i.log), kind: i.kind } : { key: i.key, kind: i.kind }, value = i.value ? (i.value.log ? { log: grid(i.value.log), kind: 'level' } : { key: i.value.key, kind: 'level' }) : null;
      return { id: id + 'Heard', of: id, kind: 'event', heard: DOES[nodes[id].type] ? 'bbops:' + DOES[nodes[id].type] : String(param(id)('name')), ...(DOES[nodes[id].type] ? { does: DOES[nodes[id].type], ...doesOf(id) } : null), key: id + '_name', needs: [...(i.node && nodes[i.node]?.type === 'event' ? [i.node] : []), ...(i.value?.node && ['event', 'director'].includes(nodes[i.value.node]?.type) ? [i.value.node] : [])], mode: 'any', n: 1, wait: 0,
        inputs: { a: input, ...(value ? { value } : null) }, reads: ['a', ...(value ? ['value'] : [])], logs: [...(i.log ? [{ name: 'a', grid: input.log }] : []), ...(value?.log ? [{ name: 'value', grid: value.log }] : [])] };
    }) : null,
    // The clicks the studio watches: an Event of their own each, worked out by the same clock; their hits count for the
    // input they go into (target, port).
    watched: watched.length ? watched.map((x) => ({ id: x.id, kind: 'event', target: x.target, port: x.port, needs: [], mode: 'any', n: 1, wait: 0,
      inputs: { a: { log: grid(x.id), kind: 'age' } }, reads: ['a'], logs: [{ name: 'a', grid: grid(x.id) }] })) : null,
    // The lines of a Blend Space that say no point (blendspace.js), for problems() in index.js.
    // The numbers that a text of a Blend Space with live places stands for: the runtime works them out again when it changes.
    mixers: spaced.size ? [...spaced].map(([id, log]) => ({ id, ...spaceAt(id), grid: log ? grid(log) : null })) : null,
    planes: (() => { const out = [...new Set([...used, ...spaced.keys()])].filter((id) => nodes[id]?.type === 'blendlive').map((id) => ({ id, points: String(param(id)('points')), numbers: String(param(id)('numbers') || '') })); return out.length ? out : null; })(),
    spaces: (() => { const out = [...used].filter((id) => ['blendspace', 'blendlive'].includes(nodes[id].type)).map((id) => ({ id: nodes[id].like || id, wrong: readPoints(param(id)('points')).wrong })).filter((d) => d.wrong.length); return out.length ? out : null; })(),
    // The Tilt nodes: index.js fills their two numbers every picture from the motion sensor (tilt.js).
    tilts: (() => { const t = [...used].filter((id) => nodes[id].type === 'tilt'); return t.length ? t : null; })(),
    // The Page In nodes: index.js fills their numbers with what the page gave.
    inputs: [...used].filter((id) => ['pagein', 'midiin', 'mididevice', 'oscin', 'view'].includes(nodes[id].type)).map((id) => {
      const t = nodes[id].type;
      if (t === 'view') return { id, key: id + '_pinch', name: PINCH }; // (how far two fingers pinched, as a Page In: view.js)
      if (t === 'pagein') return { id, key: id + '_name', name: String(nodes[id].params?.name ?? NODES.pagein.params.name.v) };
      // An OSC In is a Page In whose name is its address (osc.js), with the bridge it comes through.
      if (t === 'oscin') { const p = (k) => nodes[id].params?.[k] ?? NODES.oscin.params[k].v; return { id, key: id + '_address', osc: String(p('bridge')), arg: Math.round(+p('argument') || 0), name: oscName(String(p('address')), Math.round(+p('argument') || 0)) }; }
      const fields = t === 'midiin' ? ['kind', 'control', 'channel'] : ['first', 'channel'];
      return { id, midi: t, keys: Object.fromEntries(fields.map((k) => [k, id + '_' + k])), key: id + '_' + fields[1 - (t === 'midiin' ? 0 : 1)], cfg: Object.fromEntries(fields.map((k) => [k, nodes[id].params?.[k] ?? NODES[t].params[k].v])) };
    }),
    // What stands in a block of a Layout: index.js works the blocks out (layout.js).
    // Sliders that are other on a tall screen (core/screens.js), and the Layout that says what tall is.
    screens: screensOf(nodes, layouts),
    areas: layouts.length || placed.length ? { layouts: layouts.map((id) => ({ id, rows: String(param(id)('rows')), tall: String(param(id)('tall')), ...(tabletOf(id) ? { tablet: tabletOf(id) } : null), choose: param(id)('choose'), blocks: used.has(id) || curves?.has(`${id}_b0x`) ? blockList(param(id)('rows'), param(id)('tall'), tabletOf(id)) : null, flip: nodes[id].flip ? nodes[id].flip + '_now' : null, ...(nodes[id].says ? { says: nodes[id].says } : null) })),
      placed: placed.map((id) => ({ id, say: nodes[id].like || nodes[id].owner || id, key: nameOf(id, ''), in: String(nodes[id].params.in), text: onPage().includes(id) || menus.includes(id) })) } : null,
    seeds: graph.seeds || null, seed: seedOf(graph?.seed), // the numbers the seed of the project moved, by their name
    repeats: graph.repeats?.length ? graph.repeats : null, // the nodes that stand in a repeated block, with their copies: a slider reaches them all (layout.js)
    fields: design.some((t) => String(t.params.field || '').trim()),
    attach: design.length || bars.length ? () => createDesign(design, bars) : null,
    onPage: design.map((t) => ({ id: t.id, inPlace: t.inPlace, letters: t.params.letters ?? null })), // every Text on the page, and whether its real letters stay on top (the check of a graph says when they do not)
    menus: bars.length ? bars : null, // the Menus (menu.js)
    htmls: htmls.length ? htmls.map((id) => ({ id, sheet: pictured.includes(id), read: lookRead.has(id), params: Object.fromEntries(Object.entries(NODES.html.params).filter(([, p]) => p.dom).map(([k]) => [k, param(id)(k)])) })) : null, // the HTML nodes (html.js)
    modes: modes.length ? modes.map((id) => ({ id, mode: String(param(id)('mode')), follow: param(id)('follow'), from: nodes[id].amountFrom || null })) : null, // the Style Modes (modes.js)
    // The picture an Image node shows: index.js loads it and tells the kernel its size.
    image: images.length ? { id: images[0], src: nodes[images[0]].params?.src || '' } : null,
    // The other Image nodes, each with a texture of its own (index.js loads them as it loads the first).
    pics: images.length > 1 ? images.slice(1).map((id) => ({ id, texture: 'pic_' + id, src: nodes[id].params?.src || '' })) : null,
    atlas, probe, watch, load, events,
    // The node a kernel function was made for (of a version of a node, see choices.js: that node itself).
    nodeOf: (fn) => { const id = ownerOf(fn) || ids.find((x) => fn.startsWith(`s_${x}_`)); return id ? nodes[id].like || nodes[id].owner || id : null; },
    curves, curvesFor, // curvesFor: another one of the same, for an instance of a comp (instances.js)
    // The Output as an SVG file: vector() throws when more than curves has a part in it, else it gives the writer.
    vector() {
      const layers = layersOf(graph, sink, NODES);
      return (opt, view, background) => svgText(layers, { view, background, shapesOf: (id) => curves?.shapes(id) || [], amountOf: (id) => opt[id + '_amount'] });
    },
    sheets: [...sheets.map((id) => 'sheet_' + id), ...pictured.map((id) => 'sheet_' + id), ...films.map((id) => 'film_' + id), ...images.slice(1).map((id) => 'pic_' + id), ...typed.map((id) => 'type_' + id), ...comps.map((id) => 'comp_' + id)],
    // The Comp nodes, for instances.js: which comp each one shows, and the node as it is in the graph (its values for what that comp puts outside).
    comps: comps.map((id) => ({ id, texture: 'comp_' + id, comp: String(nodes[id].params?.comp ?? ''), memory: String(nodes[id].params?.memory ?? NODES.comp.params.memory.v), node: nodes[id], place: nodes[id].params?.in ? { fit: param(id)('fit'), pin: param(id)('pin') } : null, ...(compsInPlace.has(id) || compsInPlace.has(nodes[id].copyOf) ? { inPlace: true } : null), ...compStateOf(id) })),
    // The Render Types that may put their letters on the page as real text (type.js).
    type, alphabet: [...alphabets.values()].flatMap((a) => a.list),
    // The Point Blends whose letters become others: the table, and the Text those are of.
    becomes: becomes.map(([id, to]) => ({ grid: 'become_' + id, to })),
    // The Point Walks: which two Texts, and the rules that are words (the others are sliders).
    walks: walks.map((id) => ({ id, grid: 'walk_' + id, from: besideOf(wired.get(id + '.points')[0]), to: besideOf(wired.get(id + '.target')[0]), walls: wallsOf(id), ...Object.fromEntries(['order', 'first', 'match', 'shape'].map((k) => [k, param(id)(k)])), become: param(id)('letters') === BECOME })),
    // The Grid Routes: what is known of their points, and how many there are.
    routes: routes.map((id) => ({ id, ends: Object.fromEntries(NODES[nodes[id].type].asks.filter((k) => wired.has(id + '.' + k)).map((k) => [k, { from: knownOf(...wired.get(id + '.' + k)), count: (o) => pointCount(id, k, o) }])) })),
    // The Point Sorts and Point Matches: their rules, what is known of their points and how many there are.
    orders: orders.map((id) => {
      const def = NODES[nodes[id].type], [side] = def.needs(param(id)), from = wired.get(id + '.points'), who = def.rowsFrom && wired.get(id + '.' + def.rowsFrom);
      return { id, grid: 'order_' + id, match: !!def.rowsFrom, knows: !!side, from: from ? knownOf(...from) : null, who: who ? knownOf(...who) : null, // (one behind it may ask where they are)
        rules: Object.fromEntries(Object.keys(def.params).filter((k) => typeof def.params[k].v === 'string').map((k) => [k, String(param(id)(k)).trim()])), sliders: Object.keys(def.params).filter((k) => typeof def.params[k].v === 'number'),
        count: (o) => pointCount(id, 'points', o), many: (o) => pointCount(id, def.rowsFrom, o) };
    }),
    // The sound files and the columns of their Bands, for core/audio.js.
    audio: audios.length ? { grid: 'audio', width: AUDIO_W, rows: AUDIO_ROWS, columns: columns.map((c) => ({ ...c, ...(c.type === 'sections' ? { cuts: String(nodes[c.id].params?.cuts ?? NODES.sections.params.cuts.v) } : c.type === 'onset' && nodes[c.id].params?.drum ? { drum: String(nodes[c.id].params.drum) } : null) })),
      spectra: spectra.length ? { grid: 'spectrum', rows: SPECTRUM_ROWS, ring: SPECTRUM_RING, readers: spectra.map((x) => ({ ...x })) } : null,
      inputs: audios.map((id) => { const v = (k) => String(nodes[id].params?.[k] ?? NODES.audioin.params[k].v); return { id, src: v('src'), end: v('end'), hear: v('hear'), from: v('from') }; }) } : null,
    // The simulations of the Cache In nodes, for core/caches.js.
    caches: [...caches].map(([id, n]) => ({ id, grid: 'cache_' + id, n, src: String(nodes[id].params?.src ?? ''), end: String(nodes[id].params?.end ?? NODES.cachein.params.end.v) })),
    // The strokes of the Sculpt nodes, for core/sculpts.js.
    ...(paints.size || poses.size ? { paints: [...[...paints].map((id) => ({ id, grid: 'paint_' + id, text: String(nodes[id].params?.paint ?? '') })), ...[...poses].map((id) => ({ id, grid: 'pose_' + id, param: 'pose', text: String(nodes[id].params?.pose ?? ''), more: Object.fromEntries(['pins', 'bones', 'tracks', ...pinPorts()].map((k) => [k, String(nodes[id].params?.[k] ?? '')])), says: Object.keys(nodes[id].says || {}) }))] } : {}),
    ...(outlines.size ? { outlines: [...outlines].map((id) => ({ id, grid: 'outline_' + id, path: String(nodes[id].params?.outline ?? BEAN) })) } : {}),
    ...(sculpts.size ? { sculpts: [...sculpts].map(([id, { most, bricks }]) => ({ id, grid: 'sculpt_' + id, most, strokes: String(nodes[id].params?.strokes ?? ''), ...(bricks ? { bricks } : null) })) } : {}),
    // The models of the Mesh In nodes, for core/meshes.js.
    // The Object Picks, with the Mesh In whose objects they feel (through the Render Mesh their "id" comes from).
    // (and the Scatter on Surface nodes, whose "on" is a name in the same way)
    picks: [...used].filter((id) => nodes[id].type === 'objectpick' || nodes[id].type === 'scatteronsurface' || (nodes[id].type === 'meshgroup' && nodes[id].params?.by === 'name')).map((id) => {
      const from = (to, name) => (graph.wires || []).find((w) => w.to[0] === to && w.to[1] === name)?.from[0];
      const pick = nodes[id].type === 'objectpick', rm = pick ? from(id, 'id') : null;
      // (through the Copy to Points nodes in between: their copies are of the objects of the Mesh In they copy)
      const back = (m) => { for (let k = 0; k < 16 && m && (nodes[m]?.type === 'copytopoints' || NODES[nodes[m]?.type]?.sop); k++) m = from(m, nodes[m].type === 'meshmerge' ? 'a' : 'mesh'); return m; };
      const mi = back(pick ? (from(id, 'mesh') || (rm && nodes[rm]?.type === 'rendermesh' ? from(rm, 'mesh') : null)) : from(id, 'mesh'));
      const key = pick ? 'object' : nodes[id].type === 'meshgroup' ? 'name' : 'on';
      return { id, mesh: mi && nodes[mi]?.type === 'meshin' ? mi : null, key, object: String(nodes[id].params?.[key] ?? '') };
    }),
    meshes: [...[...trimeshes].map(([id, most]) => ({ id, kind: 'tris', grid: 'meshtri_' + id, objs: 'meshobj_' + id, mats: 'meshmat_' + id, pics: 'meshtex', ...(areas.has(id) ? { cdf: 'meshcdf_' + id } : {}), ...(glowing.has(id) ? { glows: 'meshglow_' + id } : {}), ...(bvhs.has(id) ? { bvh: 'meshbvh_' + id } : {}), n: most, src: String(nodes[id].params?.src ?? '') })), ...[...meshes].map(([id, n]) => (n.splats ? { id, grid: 'splat_' + id, n: n.splats, kind: 'splat', src: String(nodes[id].params?.src ?? ''), keep: String(nodes[id].params?.keep ?? NODES.splatin.params.keep.v), sh: !!n.sh, ...(n.sh ? { bands: 'splatsh_' + id } : {}) } : { id, grid: 'mesh_' + id, n, src: String(nodes[id].params?.src ?? '') }))],
    // The cooked mesh nodes, for core/cooks.js (sig of a still copy: a function of the numbers).
    ...(cookList.length ? { cooks: cookList } : null),
    ...(meshOuts.length ? { meshOuts } : null),
    ...(meshLook ? { meshLook } : null),
    ...(graph.cmSize ? { cmSize: graph.cmSize, cmKeys: graph.cmKeys } : null), // (a Model in cm was built for a canvas of this size: index.js builds again when it is another)
    // The films and cameras, for core/films.js.
    films: films.map((id) => {
      const def = NODES[nodes[id].type], v = (k) => String(nodes[id].params?.[k] ?? def.params[k].v);
      return def.film === 'camera' ? { id, texture: 'film_' + id, kind: 'camera', facing: v('facing'), size: parseInt(v('size'), 10) }
        : { id, texture: 'film_' + id, kind: 'film', src: v('src'), end: v('end') };
    }),
    // The nodes with a model, for core/depths.js and core/trackers.js: those that look at what another one made come after it.
    // moves: is the picture another one at every step? live: is there a camera in it, that nobody can play again?
    // films: the Film In nodes in it, when those (and keys) are all that moves in it; its depths are then kept (core/depthstore.js).
    ...(() => { const all = models.map((id) => {
      const v = param(id), seen = new Set(), at = [wired.get(id + '.source')?.[0]].filter(Boolean);
      for (const x of at) if (!seen.has(x)) { seen.add(x); for (const i of (graph.wires || [])) if (i.to[0] === x) at.push(i.from[0]); }
      const defs = [...seen].map((x) => NODES[nodes[x].type]);
      const runsOn = (x) => { const d = NODES[nodes[x].type]; return !!(d.state || d.pool || d.model || d.film === 'camera' || (typeof d.moves === 'string' || Array.isArray(d.moves) ? [].concat(d.moves).some((k) => +nodes[x].params?.[k] || wired.has(x + '.' + PORT + k)) : d.moves)); };
      const tracks = NODES[nodes[id].type].tracks, side = trackSide(id);
      const own = pixels(id) ? { tracks, side, pixels: true, choose: tracks === 'point' ? v('choose') : '', places: tracks === 'point' ? readPlaces(v('places')) : [], snap: v('snap') === 'on', looks: v('looks'), masked: wired.has(id + '.mask'),
        many: Math.min(PIX_W, Math.max(0, countOf(id, null, new Set()))), grid: 'track_' + id, seen: held.has('seen_' + id) ? 'seen_' + id : null, still: v('motion') === 'hold still', saved: String(v('track') || ''),
        // steady: the picture of a step is the same every time, however one gets there. sig(opt): what the track is made of.
        steady: !defs.some((d) => d.state || d.pool || d.model || d.film === 'camera'), sig: signer(id, seen) }
        : traces(id) ? { traces: true, side }
        : tracks ? { tracks, side, many: +v('many'), gives: v('points'), order: v('order'), swap: v('swap') === 'on', expression: tracks === 'face' ? v('expression') : '', grid: 'track_' + id, ...(tracks === 'body' ? { mask: 'trackmask_' + id } : null) }
        : { films: [...seen].some(runsOn) ? [] : [...seen].filter((x) => films.includes(x)), quality: v('quality'), weights: v('weights'), range: v('range'), grid: 'depth_' + id, seen: held.has('seen_' + id) ? 'seen_' + id : null };
      return { id, behind: [...seen].filter((x) => models.includes(x)).length, ...own, feed: 'feed_' + id,
        wired: seen.size > 0, live: defs.some((d) => d.film === 'camera'), moves: defs.some((d) => (d.moves && typeof d.moves !== 'string' && !Array.isArray(d.moves)) || d.state || d.pool || d.film || d.model) ||
          [...seen].some((x) => { const k = NODES[nodes[x].type].moves; return (typeof k === 'string' || Array.isArray(k)) && [].concat(k).some((m) => !!+nodes[x].params?.[m] || wired.has(x + '.' + PORT + m)); }) || [...seen].some((x) => Object.keys(nodes[x].keys || {}).length > 0) };
    }).sort((a, b) => a.behind - b.behind); return { models: all.filter((x) => !x.tracks && !x.traces), trackers: all.filter((x) => x.tracks && !x.pixels), ...(all.some((x) => x.pixels) ? { pixels: all.filter((x) => x.pixels) } : null), ...(all.some((x) => x.traces) ? { traces: all.filter((x) => x.traces) } : null) }; })(),
    // Text on Curve nodes that repeat their lines: index.js works out how many times.
    linesAgain: followers.filter((id) => NODES[nodes[id].type].again && repeats(id) && besideOf(id)).map((id) => ({ id, text: besideOf(id), rings: param(id)('fit') === 'rings', again: param(id)('repeat') === 'again' })),
    // Nodes that have to know how many points come in while they run: index.js fills their number "n".
    counted: [...used].filter((id) => NODES[nodes[id].type].counts || (perPoint(id) && `${id}_n` in look)).map((id) => ({ key: id + '_n', count: unlessSame((o) => pointCount(id, NODES[nodes[id].type].counts || pointsIn(id), o)) }))
      .concat([...used].filter((id) => `${id}_wide` in look && NODES[nodes[id].type].laid).map((id) => ({ key: id + '_wide', count: (o) => +(o[`${id}_columns`] ?? param(id)('columns')) || laidOf(id, 'points', o) })))
      .concat([...used].flatMap((id) => { // … and of how many words or lines those letters are
        const of = NODES[nodes[id].type].groupOf?.(param(id)), from = of && wired.get(id + '.' + pointsIn(id)), text = from && besideOf(from[0]);
        return text ? [{ key: id + '_m', count: (o) => o[`${text}_${of}s`] || 1 }] : [];
      }))
      .concat([...used].filter((id) => NODES[nodes[id].type].follows && !nodes[id].bypass && follows(id)).map((id) => ({ key: id + '_count', count: (o) => Math.max(1, countOf(id, o, new Set())) })))
      .concat(solvers.filter(inRounds).map((id) => ({ key: id + '_n', count: (o) => roundsOf(id, o) })))
      .concat(solvers.filter(turnsBy).map((id) => ({ key: id + '_n', count: (o) => turnsOf(id, o) }))),
    // The Block Ends that take part: index.js tells each one its first step.
    blocks,
    // Numbers that only change how the simulation looks, not what it holds (the sim cache keeps its copies for them),
    // and whether there is a memory of light (it settles anew after a jump, so the sim cache leaves such a graph alone).
    afterSim, lightMemory: solvers.some((id) => !holds(id) && ofLight(id)),
    // The grids with memory, and what has to stay the same for a grid to be
    // kept when the graph is built again (see "keep" in index.js).
    memory: Object.fromEntries(solvers.filter((id) => !holds(id) && !ofLight(id)).flatMap((id) => (NODES[nodes[id].type].pool
      // The extra rows as well, and which ones there are: a block that starts to keep the home of its points begins again.
      ? partsOf(id).map((k) => [`${grid(id)}_${k}`, { node: id, kind: nodes[id].type + '/pool' + partsOf(id).slice(4).join('') + (wideOf(id) > 256 ? '/' + wideOf(id) : '') }])
      : passesOf(id) ? passesOf(id).map((st) => [gridOf(id, st), { node: id, kind: [nodes[id].type, ...(st.size || [st.to, stateScale(id)])].join('/') }])
      : [[grid(id), { node: id, kind: [nodes[id].type, statePrec(id), types.out(id, Object.keys(NODES[nodes[id].type].out)[0]).type, stateScale(id), ...(typeof NODES[nodes[id].type].state.size === 'function' ? sizeOf(id).slice(0, 1).filter((w) => w > 256) : [])].join('/') }]]))),
    // What may be mixed with how it was one step ago, for the pictures in between two steps (between() in
    // index.js). life: the rows that say whether a point is still the same one (its age, and its life).
    blends: solvers.filter((id) => !holds(id)).flatMap((id) => (NODES[nodes[id].type].pool
      ? partsOf(id).map((k) => ({ grid: `${grid(id)}_${k}`, life: [`${grid(id)}_0`, `${grid(id)}_1`] }))
      : Array.isArray(NODES[nodes[id].type].state.blends) ? [...new Set((passesOf(id) || []).filter((st) => NODES[nodes[id].type].state.blends.includes(st.to)).map((st) => gridOf(id, st)))].map((g) => ({ grid: g }))
      : NODES[nodes[id].type].state.blends ? [{ grid: grid(id), ...(NODES[nodes[id].type].state.turns ? { life: [grid(id), grid(id)] } : {}) }] : [])),
    ...(shutters.length ? { shutter: { keys: shutters, from: sink ? `${sink}_shutter` : null } } : null),
    // Points Begins with a rate: index.js counts how many points were due so far (a number no kernel can keep).
    emitters: blocks.filter((e) => NODES[nodes[e].type].pool && bornOf(e).rate).map((e) => ({ end: e, begin: bornOf(e).begin, room: wideOf(e) ** 2, share: nodes[bornOf(e).begin].share || 1 })),
    ...(graph.delays ? { delays: graph.delays } : null),
    // The grids that only hold a result: worked out again with every picture, so they can be given back in between (instances.js).
    holds: ((kept) => [...held.keys()].filter((g) => !kept.has(g)))(new Set(solvers.filter((id) => !holds(id) && !NODES[nodes[id].type].pool).flatMap((id) => (passesOf(id) ? passesOf(id).map((st) => gridOf(id, st)) : [grid(id)])))),
    often: often(), keepable: keepable(),
    lower, cuts: cuts.map(([id, out]) => ({ node: namedOf(id), out })), // where a kernel had to be cut in two
    quality: QUALITY, look, px, late, aside, asleep, tracks, words, limits, mixes,
    ...(sleepers.length ? { work: { key: sleepers[0].key, sleeps: sleepers.map((x) => [...x.ids]) } } : null), // (Work Light: index.js says when it is on)
    // The tracks the kernels read from the table: the name of the slider -> its place.
    tables: Object.fromEntries([...tables].map(([id, at]) => [`${id}_${NODES[nodes[id].type].table}`, at])),
    duration: +graph.duration || DURATION, loop: !!graph.loop,
    // A node whose memory belongs to the size of the canvas (a cloth with its pins): on another size the graph starts again (index.js).
    restarts: Object.keys(nodes).some((id) => !nodes[id].bypass && NODES[nodes[id].type]?.restarts?.(nodes[id].params || {})),
    particles: false,
    settle: 120,
    ...(textDistance ? { textDistance: TEXT_REACH } : null), // the letters as distances: see FINE_TEXT_DISTANCE
    sharpText: solvers.some((id) => nodes[id].type === 'monosdf' && nodes[id].params?.edge === 'smooth') ? 3 : 1, // texels per CSS pixel that a render draws the letters at, at least
    // With a memory of light: how many pictures a paused graph draws again before its light has settled (lightmemory.js).
    // For the Render target: the numbers that say how many times a picture was drawn before (lightPass), for the runtime to set.
    antialias: temporal ? 'temporal' : null, // (the Output's anti-alias: index.js shifts and mixes the pictures)
    lightPasses: Object.keys(nodes).filter((id) => nodes[id].type === 'lightpass' && !nodes[id].bypass).map((id) => `${id}_pass`),
    // (the count of a picture that stands still at the Desktop target: set the same way, and nothing else of a Render goes with it)
    stillPasses: Object.keys(nodes).filter((id) => nodes[id].type === 'lightstill' && !nodes[id].bypass).map((id) => `${id}_pass`),
    refines: solvers.some(ofLight) ? (level === 'ultra' ? PASSES_LIVE - 1 : solvers.filter(ofLight).every((id) => nodes[id].type === 'lightstill') ? STILL_PASSES : SETTLED) : Math.max(0, ...Object.keys(nodes).filter((id) => !nodes[id].bypass).map((id) => NODES[nodes[id].type]?.refines?.(nodes[id].params || {}) || 0)), // (a Volume Render that settles asks for some too)
    state: Object.keys(grids).filter((g) => !extras.has(g)), // the determinism check reads all of them
    types: (id, out) => types.out(id, out),
    grids, passes,
    // numbers with a memory that come to rest (state.steady): the grid the runtime reads to see that they do (core/steady.js)
    steady: steadies.map((id) => ({ id, grid: grid(id), monotone: NODES[nodes[id].type].state.steady(param(id)) === 'monotone' })),
    // views: with a Scenes, what is in view at every step (scenes.js).
    // feed: only the picture a model is going to look at, and every held result in front of it.
    // still: (core/still.js) says which held results stand still, so their passes are left out, and hears what was run.
    plan({ steps, present, o, inspect = -1, views = null, feed = null, still = null, size = null, at: from = null }) {
      const run = [];
      // The next sets of small pictures: everything they read is there already, made for the first.
      if (atlas && atlas.passes.indexOf(present) > 0) return [{ pass: present }];
      const at = (s) => views && views[Math.min(s, views.length - 1)], off = (id, s) => views && !at(s).runs.has(id);
      const go = (id, slot) => {
        if (NODES[nodes[id].type].scenes) { // each scene in view into a picture of its own
          const st = stepsOf(id);
          for (const [i, to] of views ? at(slot).show[id] : [[0, grid(id)]]) { const k = st.findIndex((x) => x.scene === i); run.push(k < 0 ? { clear: to } : { pass: runs[id][k], slot, to }); }
          return;
        }
        for (const [k, pass] of runs[id].entries()) if (k < (lead[id] || 0) || !unneeded[id]?.(k - (lead[id] || 0), o, size)) run.push({ pass, slot, repeat: rounded.has(pass) ? rounded.get(pass) : shares.has(pass) ? partOf(shares.get(pass), o) : NODES[nodes[id].type].state?.repeat || again.has(pass) ? o.iters : inRounds(id) ? roundsOf(id, o) : 1, ...(counts[pass] ? { count: counts[pass](o) } : {}) });
      };
      // go, and tell still what ran; keep: it may be left out when what it reads stands still
      const went = (id, slot, keep = false) => {
        const mark = run.length; go(id, slot);
        if (!still) return;
        const items = run.slice(mark);
        if (keep && items.length && still.same(id, items)) { run.length = mark; return; }
        still.wrote(items, id);
      };
      // (a grid a Scenes puts back is told to still: what was kept of it is gone)
      const cleared = (g) => { run.push({ clear: g }); still?.wrote([{ clear: g }]); };
      if (views && !steps) for (const g of at(0).clear) cleared(g);
      if (feed) {
        const asks = new Set(); (function walk(list) { for (const x of list) if (!asks.has(x)) { asks.add(x); walk(reads[x] || []); } })(passes[feed].units);
        for (const id of order) if (asks.has(id) && holds(id) && !off(id, 0)) went(id, 0);
        return [...run, { pass: feed }];
      }
      for (let s = 0; s < steps; s++) { if (views) for (const g of at(s).clear) cleared(g); const settled = !views && calmAt(still, s, true); for (const id of order) if (stepped.has(id) && !off(id, s) && !sleeping(id, o) && !resting(id, o, from === null ? null : from + s) && !(settled && settles.has(id)) && !(steadyOf[id] && !views && from !== null && still?.steady?.(id, steadyOf[id], s, from + s))) {
        went(id, s, holds(id)); // (a held result that only memory reads, standing still: kept too)
        // A block that runs more than once per step: again, with what lies inside it.
        if (NODES[nodes[id].type].state?.turns) for (let k = rounds(id, o); k > 1; k--) went(id, s); // a node that takes small steps of its own
        if (isBlock(id)) for (let k = rounds(id, o); k > 1; k--) { for (const i of inside[id]) went(i, s); went(id, s); }
      } }
      if (present) {
        // Before a picture: every held result that the steps did not just make.
        const settledNow = !views && (steps ? calm >= SETTLED && calmSig !== null && settling.length > 0 : calmAt(still, 0, false));
        for (const id of order) if (!(settledNow && settles.has(id)) && ((holds(id) ? !stepped.has(id) || !steps : ofLight(id) && !steps && present !== 'probe') && !off(id, steps) && !sleeping(id, o))) went(id, Math.max(steps - 1, 0), present === true && holds(id));
        if (present === 'probe') return run; // (wires that are read together: readTogether in index.js)
        if (probe && inspect >= 0) run.push({ pass: probe.passOf(inspect) });
        for (const w of watch?.grids || []) run.push({ pass: w.grid });
        if (!(atlas && present === atlas.passes[0])) for (const p of atPixel) run.push({ pass: p });
        // (the picture itself, where all it reads and its numbers are as when it was drawn last: the canvas still shows it)
        const pic = atlas && present === atlas.passes[0] ? present : 'image';
        if (!(pic === 'image' && present === true && !views && still?.image && still.same('#image', [{ pass: 'image' }]))) run.push({ pass: pic });
      }
      return run;
    },
  };
}
