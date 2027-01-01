// bbops live — the graph as the kernels see it. Before compile.js makes a kernel, a graph is read as today's (an older
// one is migrated), its muted wires go, its subnets are folded flat, and every rewrite that comes before the types is
// done: comps and bakes, the cameras, the lamps and their maps, the scenes and the choices with keys, what the Web target
// and the governor ask. Each rewrite is a function of its own file; this file says in which order they run. What it
// gives back: the graph, the one as it was given (given), its types, and what build() needs of the governor.
// (Until 30 Dec 2026 this was the first part of build() in compile.js.)

import { toCanvas } from './modelcm.js';
import { resolveBakes } from './modelbake.js';
import { isCamera, resolveCameras } from './camerarig.js';
import { viewSwitch } from './viewswitch.js';
import { askFloor, layFloor } from './floor.js';
import { resolveLights } from './lightrig.js';
import { resolveFogAir } from './fog.js';
import { resolveSurfaces } from './surfacerig.js';
import { resolveViewport, resolveLightLayers } from './viewport.js';
import { resolveCells } from './cells.js';
import { NODES } from './nodes.js';
import { inferTypes, migrate, outdated } from './types.js';
import { resolveMenus } from './menu.js';
import { resolveModes } from './modes.js';
import { resolveLayouts, resolveRepeats } from './layout.js';
import { flatten, hasSubnets, hasTopKnobs, topKnobs } from './subnet.js';
import { resolveDelays } from './delay.js';
import { withChoices } from './choices.js';
import { resolveFronts } from './fronts.js';
import { withStepAgo } from './stepago.js';
import { resolveTextStates } from './states.js';
import { resolveOnsets } from './audio.js';
import { resolveDistances } from '../curves/run.js';
import { resolveArrivals } from './arrival.js';
import { resolveRipples } from './ripple.js';
import { resolveScenes } from './scenes.js';
import { resolveDirectors } from './director.js';
import { resolveCompEvents } from './project.js';
import { resolveHeard, resolveWatch } from './event.js';
import { resolveSays } from './says.js';
import { withSeed } from './vary.js';
import { resolvePointers } from './pointerarea.js';
import { resolveSpaces } from './blendspace.js';
import { resolveRenderDenoise } from './renderdenoise.js';
import { resolveLampSum, resolveLightMemory } from './lightmemory.js';
import { resolveCaustics } from './caustics.js';
import { resolveSmokeMap } from './smokemap.js';
import { resolveFogMap } from './fogmap.js';
import { resolveAroundLight } from './aroundlight.js';
import { resolvePointShadows } from './pointshadow.js';
import { resolveLines } from './lineslight.js';
import { resolveMotion } from './motion.js';
import { resolveMeshMotion } from './meshtrace.js';
import { resolvePaint } from './paint.js';
import { resolveGrains } from './grains.js';
import { coarserSkins, fewerBefore, fewerPoints, hasFewer, hasFewerBefore, hasFineSkins, hasManySteps, oneStepFluids, resolveWeb } from './weblimits.js';
import { resolveLive } from './live.js';
import { resolveWorldCache } from './worldcache.js';
import { resolveCombines, resolveDetailSkip, resolveExtrudes, resolveHeights } from './volume.js';
import { resolvePillars } from './volumepillars.js';
import { resolveSmartBake } from './smartbake.js';
import { resolveFrozen } from './freeze.js';

export const formatOf = ({ params: p = {} }) => (p.format === 'custom' ? `${Math.round(p.width ?? 1920)}x${Math.round(p.height ?? 1080)}` : /^\d+x\d+$/.test(p.format || '') ? p.format : null);

// A Slope or an Edge Detect with "kept" on full or fine reads its input from a Cache that the graph does not show.
const KEPT_BY = { slope: 1, edge: 1 };
// How many times each reads its input at every place, and from how many characters written out its "kept" is offered (the
// Hologram recipe without its Cache gives 2.2 million behind a Slope, 44 s to build on WebGL2, and 6.7 million behind an
// Edge Detect, 351 s; the Edge Detect inside that recipe, 0.1 million, builds in the 4 s of the whole example and is left be).
export const KEPT_READS = { slope: 4, edge: 8 }, KEEPABLE_FROM = globalThis.BBOPS_KEEPABLE_FROM || 500000;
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

export function prepareGraph(graph, { LIBRARY, paramsOf, level, proxy, skins, solve, points, floor, viewLive, listen, watchClicks, clear, size, cuts }) {
  const twin = !!graph?.viewTwin; // (the studio's Viewport / Auto / Full: viewport.js)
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
  // A Fluid 3D in one substep with pressure "solve", where the governor asks it (weblimits.js oneStepFluids).
  const manySteps = hasManySteps(graph);
  if (solve) graph = oneStepFluids(graph);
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
  // A Shade on viewport loses its rays; in the studio's copy every Shade with rays gets a twin on viewport (viewport.js).
  graph = resolveViewport(graph, twin);
  // What a cells wire carries becomes plain wires as well.
  graph = resolveCells(graph, LIBRARY);
  // The reader that shows a node of points or a volume looks through the camera of the project too: so it is there
  // before the cameras are folded in (without a project camera it is put in later, as it always was).
  if (graph?.view && isCamera(graph.nodes?.[graph.camera])) { try { graph = withPreview(graph, inferTypes(graph, LIBRARY)); } catch { /* a graph that does not type yet: the later pass tells */ } }
  // A Camera apart from the points becomes the older Camera in front of its Render Points.
  graph = resolveCameras(floor ? askFloor(graph) : graph);
  if (viewLive) graph = viewSwitch(graph, viewLive);
  // A Render Points whose "motion" is read remembers where its points were.
  graph = resolvePaint(resolveMeshMotion(resolveMotion(graph)));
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
  // A Transform on a volume that a wire drives and that says how fast it moves: that wire one step ago (stepago.js).
  graph = withStepAgo(graph, NODES);
  // Past the "live" bound of a parameter: at that bound on the Web target and in a proxy (live.js).
  const pastLive = resolveLive(graph, NODES, { level, proxy });
  graph = pastLive.graph;
  // A Shade on full with rays whose light is read in layers lights in one pass that writes them too (viewport.js).
  graph = resolveLightLayers(graph);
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
  // A frozen mesh node gives the mesh that was kept of it, and the nodes before it are not built (freeze.js).
  graph = resolveFrozen(graph, NODES, (g) => inferTypes(g, LIBRARY));
  // What stands still in a mesh chain is baked by itself, where a Render Mesh asks for it (smartbake.js).
  graph = resolveSmartBake(graph, NODES, (g) => inferTypes(g, LIBRARY));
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
  return { graph, given, types, pastLive, fewer, fineSkins, manySteps };
}
