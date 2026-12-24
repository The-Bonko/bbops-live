// bbops live — the node library.
//
// A graph of nodes is another way to write a feature. Every node here is a
// small piece of kernel text; compile.js strings the pieces of a graph
// together into the same description that flow, smoke and spread are written
// in by hand, and both backends run that without knowing about nodes.
//
// What flows through a wire is a field: four numbers at every place on the
// page (vec4f). A single number is the same value in all four (so a mask times
// a colour just works), a direction lives in x and y, a colour in r, g and b.
// Lengths on a wire are CSS pixels, times are seconds.
//
// A node without memory is a function of the place: out(p). Wiring nodes
// together composes those functions, so any number of them still is one
// kernel, and a node can ask its input at another place (warp, blur, slope).
// A node with memory (a solver) owns a grid that it updates every step; its
// output reads that grid.
//
// A wire that carries a picture holds colour times coverage, with the coverage
// in the fourth number (premultiplied). A single number as a picture is then
// white with that coverage, and a mask times a colour is that colour inside
// the mask: both without any conversion.
//
// A definition:
//   group, title, help
//           help is required: of the node, of every input and of every parameter that can be seen. The studio
//           shows it, and a script or an agent has nothing else to go by. tools/edit.mjs checks it.
//   version a whole number, 1 when left out. One more when the node changes so that a graph made before gives
//           another picture, or no longer loads as it is (a parameter that went or means something else). What
//           is only added and is off by default changes nothing. A node in a graph holds the version it was made
//           with from 2 on ("version" next to "type"); without one it is of version 1. Bring older ones along in
//           migrate() in types.js.
//   in      [{ name, help, default, type, label }]
//           default: kernel text for "nothing wired". type: 'mono', 'vector'
//           or 'color' (what comes in is converted to it), left out for an
//           input that takes what comes. The first input is called "source".
//   types   { output: type or { type, label } }   what each output carries
//           (see types.js); an output that is not named is a mono
//   mask    every Adjust and Filter node gets a "mask" input as its last one,
//           added by the compiler: where the mask is 0 the source stays as it
//           was (or nothing, when the node changes the type). mask: false
//           leaves it off, mask: true adds it to a node of another shelf.
//   uses    two situations in which it is of use that are really different: without them it is a recipe or a piece of
//           code, and no node (CONCEPT.md). In uses.js, or here for a new node; tools/edit.mjs checks it
//   also    other names to find the node by in the search menu
//   params  { name: { v, min, max, help, px } }   a number, live while it runs
//           (a wire can drive it instead: see PORT in types.js; port: false
//           for a number the runtime reads itself, outside the kernels)
//           { name: { v: [r, g, b], help } }      a colour, live
//           { name: { v, choice: [...] } }        a choice, built into the kernel
//           … with count: [from, to] the choices are whole numbers: the studio draws a slider that
//           snaps, over this range; a typed number may go on to the last choice
//           { name: { v, code: true } }           kernel text, built in
//           { name: { v, text: true, lines } }    a piece of text
//           … with dom: true the parameter belongs to an element of the page
//           (a Text node) instead of the kernel; it is live as well
//   presets the places to start from that come with a large node (presets.js)
//   panel   'ramp': the studio draws an editor of its own above the parameters
//           … with tab: 'Name' the studio puts the parameter in a section of
//           that name (one section per mechanism; 'Advanced' starts closed)
//           look: true on a parameter of a Shade: the studio leaves it out while every surface that comes in has a material of its
//           own ('world': and no ray shows the shapes of "world", which have it too); one with a wire or keys stays;
//           tabs: { Name: open } on the node gives the order of the sections and which start open;
//           what has no section then comes first
//           … with when: { choice: [values] } the parameter only exists while
//           that choice of the node has one of these values (the sixth colour
//           of a ramp with five): it then takes no place in the kernel's
//           numbers, the panel leaves it out and it takes no wire
//           … with show: { choice: [values] } the panel only shows the parameter while
//           that choice has one of these values (the columns of a Point Pattern
//           only matter for a grid). Only the panel changes: the parameter keeps its
//           place in the kernel, its value and its wire, so nothing else moves.
//           … with row: 'name' the parameters that follow each other with the same row stand on one line of
//           the panel (a stop of a Ramp)
//           … with wakes: true the parameter only exists in the kernel once the graph holds a value for it
//           (or a wire): a number added to a node that already exists, which changes what the kernel does
//           (the weight of a Point Force). c.has(name) says whether it is there
//           … with wakes: 'use' it always has its place among the numbers, and c.has(name) says whether the
//           graph speaks of it: for a number that was there already, so older graphs keep their kernels
//           … together: [names] on the node are the cheap ones of those: once one slider of the node that wakes is
//           touched in the studio, all of these are numbers of the kernel, so it is built again once and not once per
//           slider. At its default none of them may change the picture.
//           … with asked: true it only exists once something reads the points of its Text
//           … with wired: 'name' it only exists while something is wired into that input (with needs: 'name', which hides it in the panel)
//           … with without: 'name' it only exists while nothing is wired into that input, and the panel leaves it out then
//           … with points: true it only exists while Points are wired into the node (perpoint.js)
//           … with keep: true a preset leaves it as it is ("tone", "exposure")
//           … with late: true for a number that is added to a node that already
//           exists: it takes its place after all other numbers of the graph, so
//           older graphs keep their kernels to the letter. Add a new mechanism
//           as a choice that is off by default, with its numbers marked late.
//   out     { name: (c) => body of fn(p: vec2f) -> vec4f }
//   state   { prec, init, repeat, step: (c) => body of fn(c: vec2i) -> vec4f, with p }
//           … prec is 'f32' or 'f16', or a function of c for a node with a
//           choice "precision"
//           … with scale: n the grid is n times coarser (a node that only
//           remembers a number, such as Follow, needs no grid of the page's size);
//           scale may be a function of c, for a node with a choice "grid"
//           (0.5 is twice as fine as the grid of the canvas)
//           … with steps: () => [{ to, body }] it keeps several grids, filled one after another in every step. One with
//           size: [w, h] has that many cells; one without covers the canvas at the scale of the node, and its body has p.
//           times: n runs a step n times in a row; splat, frag, blend, more and count draw points into it, as in a hold
//           … with rounds: (get, cell) => n the step runs n times, each for a part of the time; the node has a
//           hidden number "n" that the runtime fills in (a simulated Wave)
//           … with blends: true what it holds may be mixed with what it held one step ago, for
//           the in-between pictures of a render with motion blur. Not for a grid that holds
//           moments, counts or distances: halfway between two of those is neither
//           … blends: ['', 't'] names the grids of its steps that may (a Smoke 3D: the ones that are drawn)
//   hold    a result that is kept in a grid of its own, without memory:
//           { prec, scale: (c) => 1 | 2 | 4, steps: [{ to, body: (c) => … }] }
//           Every step is one pass that fills a grid ('' is the node's own
//           grid, c.grid; 'b' a second one, c.gridB), in this order, once per
//           picture. scale 2 is a grid at half the resolution. A step with scale: n
//           fills a grid that is n times coarser again (a pyramid: Glow, Light Spread).
//           steps may be a function of c, when a choice of the node decides how many there are.
//           A step may read the grid it fills (it then swaps two halves, as a solver does), and { again: k }
//           runs step k once more (the rounds of a fast Distance).
//           … a step with splat instead of body draws points into the grid:
//           { to, count: 'input', blend: (c) => 'add' | 'over',
//             splat: (c) => body of fn(i: u32, corner: vec2f) -> Splat,
//             frag: (c) => body of fn(uv: vec2f, col: vec4f) -> vec4f }
//           with more: true the Splat carries two numbers of its own to frag: more: vec2f
//           … with z: (c) => body of fn(uv, col, fw, more) -> f32 every pixel has a depth of its own (0 near, 1 far)
//           instead of the one of its point; with blend 'nearest' the nearest pixel is kept as it is, without blending
//           (the only way to draw into an 'f32' grid)
//           … with sharp: true it reads the letters of a Text at one texel per CSS pixel, whatever the scale of its grid
//           … with full: true the grid is as large as the image (two of them, for a Scenes; 'one' for a single one);
//           with twice: true it has two cells along each side of a pixel (FINER of core/dialect.js)
//           … any step may say above: k with count: 'input': it only runs while more than k points
//           come in there, and prec: the precision of its own grid
//   onAsk   outputs that cost a pass of their own: steps (a function of c) only lists that pass when c.asked(name)
//           says that something is wired to the output, or that it is displayed
//   points  an output of type 'points' is a function of the row number:
//           out: (c) => body of fn(i: u32) -> Point. A point lives in grid
//           cells like p (z towards the viewer), its size is a radius in
//           cells, its colour is colour times coverage. c.pts(name) gives the
//           points wired into an input as a function name. A node that makes
//           points says how many with count: (get) => number, where get(name)
//           is the value of a parameter now; those parameters take no wire.
//           … counts: 'input' on a node that has to know how many points come in
//           while it runs: the runtime fills its hidden parameter "n" with that number
//           … a state with size: [w, h] is a grid of that many cells, whatever the
//           canvas (Point Buttons: one cell per button)
//           … a point also carries a normal (nrm), a home and four numbers of its own (a, b, c, d).
//           names: (get) => ['hover', …] gives the numbers this node writes a name ({ name, slot } for a
//           fixed one); c.slot(name) is the field of Point a name stands for (q.a … q.d), for writing
//           and for reading. reads: (get, wired) => ['nrm', 'home', a name] says what the node reads of
//           the extra rows: a Points End only keeps those rows when a node after it or in its block reads them.
//   groupOf (get) => 'word' | 'line' | null on a node that has to know how many of those the letters that come in make:
//           the runtime fills its hidden parameter "m" with that number (Stagger)
//   perPoint { on, to } on a node that does a sum on its first input: that input takes Points as well, and the
//           node then works on one number of every point (see perpoint.js)
//   letters { beside } on Text: its points are the letters the runtime measured (letters.js), with a table of word,
//           line, place and advance beside them. c.own(name) reads a number of the points that come in by name,
//           from that table too; c.many(name) is how many come in, as a u32 that follows the text
//   type    true on Render Type: it puts the letters of a Text on points. c.type() gives the Text, its rows and the
//           picture of its letters (type.js), which the runtime uploads
//   follows (get) => true when a node with a count of its own has the rows of the points that come in instead
//   kills   true for a node that ends the life of points (Point Kill): the Begin and End of its block then
//           keep points that are dying, waiting or gone apart (see bornOf in compile.js)
//   grow    { names: [inputs], min } inputs that the editor shows as they are needed: the first "min", and
//           one more each time the last one shown gets a wire
//   keeps   true when every place of its output comes from the same place of
//           its inputs (Adjust and Combine nodes always do). The real letters
//           of a Text node stay on top only while their shape reaches the
//           picture through such nodes.
//   moves   true when its output changes by itself (time, the visitor), or the name of the slider that makes it do so when it is not 0; the
//           studio shows that on the wires. A node with state always does.
//   begin, end   the two nodes of a block (Block Begin, Block End). The End is a
//           solver: its grid is the memory of the block. The Begin carries
//           the id of its End in the graph (node.block) and gives what that
//           grid held one step ago; what lies between them are plain nodes.
//
// In a body, p is the place in grid cells. The helper c gives:
//   c.in(name, at = 'p')   the input at a place          c.u(name)     a parameter
//   c.inFn(name)           the input as a function name  c.choice(name)
//   c.wired(name)          is something wired in?        c.grid        the node's grid
//   c.typeOf(name)         the type wired into an input  c.outType(n)  the type of an output
//   c.lib(name), c.read(grid), c.fn(suffix, type, body)  a private helper function
//   c.asked(out)           is something wired to this output of the node, or is it displayed?
//   c.block()              for a Block Begin: its Block End as { id, type, u(name), out() },
//                          or null when it has none (or that one is bypassed)

import { AREA_PARAMS, pointerArea } from './pointerarea.js';
import { FINER } from '../core/dialect.js';
import { KEYS } from '../core/input.js';
import { EXPR_HELP, parseExpression } from './expr.js';
import { MODULATE, WINDOW } from './modulate.js';
import { CURVE_NODES, shapeCurves } from '../curves/nodes.js';
import { tableNode } from '../curves/table.js';
import { DISTANCE_CHOICES, arrivalNode } from './arrival.js';
import { linesNode } from './lines.js';
import { STAGGER_LIBS, staggerNode } from './stagger.js';
import { pointDelayNode } from './pointdelay.js';
import { phasesNode, PHASE_LIBS } from './phases.js';
import { pointMeasureNode } from './pointmeasure.js';
import { cuesNode } from './cues.js';
import { lightGather } from './lightgather.js';
import { pointCodeNode } from './pointcode.js';
import { ORDER_NODES } from './order.js';
import { followCurveNode } from './followcurve.js';
import { textOnCurveNode } from './textoncurve.js';
import { elasticNode } from './elastic.js';
import { CONDUCTOR } from './conductor.js';
import { LINE } from './delay.js';
import { RECIPE_NODES } from './recipes.js';
import { USES } from './uses.js';
import { arrangeNode } from './arrange.js';
import { ENGINES, IN_SPACE } from './fronts.js';
import { BECOMES, SWAP, WALK_NODES, picked, picks, swapped } from './walk.js';
import { routeNode } from './route.js';
import { litLines, lineShadow } from './lineslight.js';
import { strandsNode } from './strands.js';
import { pointGrabNode } from './pointgrab.js';
import { shapeSheetNode } from './shapesheet.js';
import { renderSheetNode, sheetShadow } from './rendersheet.js';
import { holdTogetherNode } from './holdtogether.js';
import { pointRelaxNode } from './pointrelax.js';
import { pointNeighboursNode } from './pointneighbours.js';
import { circlePackNode } from './circlepack.js';
import { pointCellsNode } from './pointcells.js';
import { pointTrailNode } from './pointtrail.js';
import { linksNode, linkLinesNode } from './links.js';
import { holdShapeNode } from './holdshape.js';
import { pointReleaseNode, piecePointsNode } from './pointpieces.js';
import { inkDropNode, inkCombNode, colorRegionsNode } from './marble.js';
import { waterSurfaceNode } from './water.js';
import { canvasNode } from './canvasinfo.js';
import { pageNode } from './pagemeta.js';
import { idlePointerNode } from './idlepointer.js';
import { pointMergeNode } from './pointmerge.js';
import { letterPointsNode } from './letterpoints.js';
import { brushNode, wetPaintNode } from './paint.js';
import { growthNode } from './growth.js';
import { RIPPLE_CHOICES, rippleNode } from './ripple.js';
import { steps } from './choices.js';
import { SCENE_SLOTS, LOG as SCENE_LOG } from './scenes.js';
import { MENU_OUT, MENU_PARAMS, itemsOf as menuItems } from './menu.js';
import { FIELD_PARAMS } from './flowing.js';
import { BLOCK_PARAMS, BY_SHAPE, BY_SLIDER, LAYOUT_OUT, blockPoints, inBlock, pinOf } from './layout.js';
import { INPUTS as CUE_INPUTS, MOST_STATES } from './director.js';
import { SAYS } from './holes.js';
import { DEFAULT_POINTS, METHODS, MOST_NUMBERS, MOST_POINTS, PLACE_PARAMS, SEG as BLEND_SEG, TRI as BLEND_TRI, blendKernel, liveKernel, piecesOf, placeOf, pointsOf, readNumbers } from './blendspace.js';
import { FLOOR_LIB, floorNodes } from './floor.js';
import { pointPath, pointTrace, traceWide } from './motion.js';
import { FLUID_POINTS } from './mpm.js';
import { glassCast } from './caustics.js';
import { aroundLit } from './aroundlight.js';
import { SEEN_BY_LAMP, mapOf, pointShadow } from './pointshadow.js';
import { standingWave } from './standingwave.js';
import { lightEye, lightFace, lightFront, lightGrain, lightMemory, lightMet, lightMoved, lightPass, lightProbe, lightRays, lightSum, lightSoft, lightStill, lightWhole, lightWide } from './lightmemory.js';
import { LINEAR, LIT, TONE, lightOf, litLamps, onScreen, SEE, SEE_ID, SHADING, SURF, SURF_METAL, SURF_FILM, SURFACE_OUTS, SURFACE_TYPES, ballsMore, lendLine, lendMore, lendsStamp, cellOf, dotPart, ballsZ, extOf, cameraParts, depthComposite, panoramaNode, studioLightNode, pictureOfBalls, shadeNode, sheetOf, surfaceNode, surfaceOut, surfaceSteps } from './shade.js';
import { mapNode } from './map.js';
import { surfaceMasks } from './surfacemasks.js';
import { STYLIZER_LIBS, STYLIZER_NODES } from './stylizers.js';
import { FINISH_NODES } from './finishing.js';
import { wetGlassNode } from './wetglass.js';
import { holoNode } from './holo.js';
import { timeField, contourLines } from './timefield.js';
import { timeVolumeNode } from './timevolume.js';
import { cellStagger, cellTransform } from './cells.js';
import { cellsToPoints, renderCells } from './cellpoints.js';
import { cracks } from './cracks.js';
import { stripes } from './linepattern.js';
import { CORNERS } from './shapes.js';
import { LAYOUTS, TILE_OUT, TILE_PARAMS, TILE_TYPES, isOldWall } from './tiles.js';
import { fluidSurface, surfaceSmooth } from './fluid.js';
import { DEPTH_NODES } from './depth.js';
import { TRACKER_NODES } from './trackers.js';
import { PIXEL_NODES } from './pixeltrackers.js';
import { FLOW_NODES } from './flow.js';
import { VECTORBLUR_NODES } from './vectorblur.js';
import { edgeFlow } from './edgeflow.js';
import { AUDIO_NODES } from './audio.js';
import { PRESETS } from './presets.js';
import { EDGE, SMOOTH_EDGE, smoothAt } from './smoothedge.js';
import { VOLUME_LIBS, VOLUME_NODES, collideVolume, volumeRenderNode } from './volume.js';
import { volumeTransform } from './voltransform.js';
import { pointTransform } from './pointtransform.js';
import { meshIn } from './meshin.js';
import { splatIn, splatAngles, SPLAT_ACROSS, SPLAT_CELLS } from './splatin.js';
import { cacheIn } from './cachein.js';
import { SDFKIT, volumeCode } from './volumecode.js';
import { codeSliders, inputNames, unnamed } from './codesliders.js';
import { volumeRepeat } from './volumerepeat.js';
import { volumeGrow } from './volumegrow.js';
import { SURFACE_NODES } from './surfacespace.js';
import { fogAir, fogNode } from './fog.js';
import { ON, joinPoints } from './perpoint.js';
import { joinVolumes } from './pervolume.js';
import { VOLUME_END, volumeBlockBegin, volumeBlockEnd } from './volumeblock.js';
import { volumeAdvect, volumeBlur, volumeLookup, volumeMeasure } from './volumenear.js';
import { volumeDistance } from './volumedistance.js';
import { UNIT, SHORT, sized, unitPct } from './box.js';
// How wide an edge is. "screen": one pixel of the picture, worked out from how fast the distance changes on the screen,
// so it stays one pixel after a Transform, a Warp or a Polar that makes it larger or smaller. "soft": one CSS pixel
// of its own space, as before version 2 (2 or 3 pixels of a sharp screen, and wider after a Transform that enlarges).
const EDGES = { hidden: true, v: 'screen', choice: ['screen', 'soft'], help: 'how wide the edge is: one pixel of the screen, or one CSS pixel as in a graph made before' };
import { countPieces } from './letters.js';
import { TYPE_ROWS } from './type.js';
import { STRETCH } from './textfit.js';
import { bent, pulled, AXIS_STEPS, axisFrag, axisSplat } from './typeaxes.js';

// The house style (brand kit 05): what a node made in the editor starts with, so new work is on brand. It goes in
// "fresh", so a graph made before keeps the values it had (fresh is only written into a new node). Ink, lavender, lime,
// and orange and blue as working colours; Anybody is the type (textfit.js knows where its file is).
export const HOUSE = { ink: [0.0314, 0.0353, 0.0431], ground: [0.9255, 0.8863, 0.9216], lime: [0.8667, 1, 0.4588], orange: [1, 0.3608, 0.2], blue: [0.2314, 0.3569, 1], font: 'Anybody, system-ui, sans-serif' };
const UNREACHED = '1000000.0'; // a distance nothing has reached yet
// A node that works on a time takes the seconds of every point, as a Stagger writes them ("gives: seconds").
// How far a point moves, in cells: in pixels, or in parts of its own size ("unit"). The size of a point is half its height.
// "% of canvas" counts in parts of the canvas height (like the % of a Transform), so the same graph looks the same at any resolution.
const farOf = (c, k, size = 'q.size') => ({ 'own size': `(${c.u(k)} * U.cell * 0.02 * ${size})`, '% of canvas': `(${c.u(k)} * U.cell * 0.01 * U.grid.y)` }[c.choice('unit')] || c.u(k));
// A letter that bends (the number "bend" of its point) or is pulled along ("move"), see typeaxes.js, is made of so many squares.
const bendy = (c) => (c.wired('move') ? [c.given('bend') ? 24 : 12, 6] : c.given('bend') ? [48, 1] : null);
// A Render Type that only shows its letters inside the line they came from ("clip"). Not with a "fill": that needs the same room.
const clipped = (c) => c.choice('clip') === 'line' && !c.given('fill');
const fineType = (c) => (c.choice('grid') === 'fine' ? { twice: true } : null); // the picture of a Render Type, two cells along each side of a pixel
const VARIES = ['weight', 'width', 'both']; // what a letter of a Render Type can have of its own (typeaxes.js)
// What the page reads of a Render Type: where its letters stand.
// Where a letter (a word, a line) stands beside its point: "stand" of a Render Type. grow is there, and sizes: half
// the height of the letters and half the width of this one. It makes "beside", in pixels, before the turn of the point.
const STANDS = { 'on it': null, 'right of it': ['room.x + own.x', '0.0'], 'left of it': ['0.0 - room.x - own.x', '0.0'], 'above it': ['0.0', '0.0 - room.y - own.y'], 'below it': ['0.0', 'room.y + own.y'],
  'on its corner': ['own.x - room.x - gap', '0.0 - room.y - own.y'], 'inside it': ['0.0', '0.0'] };
const stands = (c) => c.choice('vary') === 'off' && !!STANDS[c.choice('stand')];
const standing = (c, sizes) => (!stands(c) ? '' : `  let letters: vec2f = ${sizes};
  let room: vec2f = vec2f(${c.given('width') ? `q.${c.given('width')} * 0.5` : 'q.size * U.cell'}, ${c.given('height') ? `q.${c.given('height')} * 0.5` : 'q.size * U.cell'}); // half the size of what it stands at
${c.choice('stand') === 'inside it' ? `  grow = select(0.0, min(room.x / max(letters.y, 0.000001), room.y / max(letters.x, 0.000001)) * ${c.u('scale')}, q.size > 0.0);
` : ''}  let gap: f32 = ${c.u('gap')} * letters.x * 2.0 * grow;
  let own: vec2f = vec2f(letters.y, letters.x) * grow + gap;
  let beside: vec2f = vec2f(${STANDS[c.choice('stand')].join(', ')});
`);
const TYPE_ROW = {
  to: 'row', prec: 'f32', size: [256, TYPE_ROWS * 2],
  body: (c) => {
    const t = c.type();
    if (!t) return '  return vec4f(0.0);';
    const g = t.rows(), varies = VARIES.includes(c.choice('vary')); // (then it has another table)
    return `  let i: u32 = u32((c.y / 2) * 256 + c.x);
  let q: Point = ${c.pts('points')}(i);
${c.given(SWAP) || t.back || picks(c) ? `  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
  var k: u32 = ${t.row('i')} % max(n, 1u);
${picked(c)}${swapped(c)}  if (c.y % 2 == 1) { return vec4f(q.col.rgb, clamp(q.col.a, 0.0, 1.0) + ${t.back || picks(c) ? '2.0 * f32(k + 1u)' : 'select(0.0, 2.0 * f32(k + 1u), swap >= 1.0)'}); } // (which letter it shows goes along with the cover)` : `  if (c.y % 2 == 1) { return q.col; }
  let k: u32 = i % max(u32(max(${t.n}, 0.0) + 0.5), 1u);`}
  let rest: f32 = ${g}Raw(vec2i(i32(k % 256u), i32(k / 256u) * ${varies ? '2' : '3'} + 2)).x;
${stands(c) ? `  var grow: f32 = q.size * U.cell / max(rest, 0.000001) * ${c.u('scale')};
${standing(c, `${g}Raw(vec2i(i32(k % 256u), i32(k / 256u) * 3 + 2)).xy`)}${picks(c) ? '  if (chosen < 0.0) { grow = 0.0; }\n' : ''}  return vec4f(q.pos.xy * U.cell + vec2f(beside.x * cos(q.turn) - beside.y * sin(q.turn), beside.x * sin(q.turn) + beside.y * cos(q.turn)), q.turn, grow);`
    : `  return vec4f(q.pos.xy * U.cell, q.turn, q.size * U.cell / max(rest, 0.000001) * ${c.u('scale')}${picks(c) ? ' * select(1.0, 0.0, chosen < 0.0)' : ''});`}`;
  },
};
// A Trail stamps what it sees once a step. A letter that moves many pixels in a step would leave steps along its way, so
// a Render Type that a Trail reads draws a second picture: the letters in up to SWEEP places between the step before
// (what "row" still holds) and now, one every SWEEP_APART pixels. A jump of more than a fifth of the picture is none.
const SWEEP = 12, SWEEP_APART = '1.5';
const sweeping = (c, main, row) => (!c.swept ? [...main, row] : [...main, {
  ...main[0], to: 'sw', per: SWEEP, blend: () => 'max',
  splat: (c) => {
    if (!c.type()) return main[0].splat(c);
    c.read(`${c.grid}_row`);
    const here = `  let step: u32 = i % ${SWEEP}u;
  let before: vec4f = ${c.grid}_rowRaw(vec2i(i32((i / ${SWEEP}u) % 256u), i32((i / ${SWEEP}u) / 256u) * 2));
  let anchor: vec2f = q.pos.xy * U.cell${stands(c) ? ' + vec2f(beside.x * cos(q.turn) - beside.y * sin(q.turn), beside.x * sin(q.turn) + beside.y * cos(q.turn))' : ''};
  let way: vec2f = before.xy - anchor;
  let size: f32 = select(1.0, before.w / max(grow, 0.000001), before.w > 0.0);
  let far: f32 = length(way) + abs(1.0 - size) * q.size * U.cell;
  let moved: bool = before.w > 0.0 && far < U.view.x * 0.2;
  var steps: u32 = 1u;
  if (moved) { steps = u32(clamp(ceil(far / ${SWEEP_APART}), 1.0, ${SWEEP}.0)); }
  let left: f32 = select(0.0, 1.0 - f32(min(step + 1u, steps)) / f32(steps), moved);
  to = anchor + (to - anchor) * mix(1.0, size, left) + way * left;
`;
    // (every place of a letter is the same letter: "i" of the plain picture is i / SWEEP here)
    return main[0].splat(c, '/*sweep*/').replace(/\bi\b/g, `(i / ${SWEEP}u)`).replace('let to: vec2f', 'var to: vec2f').replace('/*sweep*/', () => here);
  },
}, row]);
const PER_TIME = { on: 'name', name: 't', to: 'size', time: true };
const NO_EVENT = 'vec4f(1000000.0)'; // an age: it has never happened
// One number that stays between steps: a grid 32 times coarser than the canvas
// in which every cell holds the same four numbers (read with Raw(vec2i(0))).
const MEMO = { prec: 'f32', scale: 32 };
// Something happened since the last step. An event is the age of the last one
// (it falls back to 0 when a new one comes: Pointer click, Key age, Trigger age);
// a level is a number that crosses 0.5 on its way up. prev is what it was.
const fires = (c, now, prev) => (c.choice('mode') === 'level' ? `(${now} > 0.5 && ${prev} <= 0.5)` : `(${now} < ${prev})`);
// The parameters of Wave, which the small nodes inside it share.
const WAVE = {
  speed: { v: 190, min: 20, max: 800, help: 'pixels per second' },
  period: { v: 4.5, min: 0, max: 15, help: 'seconds between waves (without "age"); at 0 it never stops: wave after wave, for as long as it runs' },
  reach: { v: 1100, min: 100, max: 4000, help: 'distance over which a wave fades' },
  front: { v: 0.16, min: 0.02, max: 2, help: 'seconds the bright edge lasts' },
  trail: { v: 1.6, min: 0.1, max: 8, help: 'seconds the glow behind it lasts' },
  bands: { v: 3, min: 0, max: 10, help: 'bands per second behind the front' },
  bandMix: { v: 0.85, min: 0, max: 1, help: 'how strong the bands are' },
};
// Four waves of a series count. The oldest fades out in the time it takes the next one to leave, so none is
// ever gone at once. The kernel of Wave and the small nodes inside it share this line.
const WAVE_GOES = (period) => `1.0 - smoothstep(0.0, 1.0, U.time / ${period} - floor(U.time / ${period}))`;
// With "period" at 0 the source never stops. One wave then goes on for good: its front comes back every HELD_SPAN
// seconds (as often as the simulated Wave goes up and down), its trail keeps its bands and does not die away.
// Wave clock says so to the small nodes behind it with HELD as the age of the fourth wave.
const HELD = '-60000.0', IS_HELD = 'a.w <= -50000.0';
const HELD_SPAN = (front) => `max(4.0 * ${front}, 0.15)`;
// The knobs of Button, which the small nodes inside it share.
const BUTTON = {
  glide: { v: 0.25, min: 0.05, max: 5, help: 'seconds for "hover" to glide to 0 or 1' },
  spring: { v: 0.35, min: 0.05, max: 5, help: 'about how many seconds "on" takes to swing to its new place' },
  bounce: { v: 0.6, min: 0, max: 1, help: '0 arrives without swinging, 1 swings for a long time' },
};
// The knobs of Smoke.
const SMOKE = {
  amount: { v: 2.2, min: 0, max: 10, help: 'how much smoke the source gives' },
  fade: { v: 7, min: 0.2, max: 30, help: 'seconds before it has faded' },
  blow: { tab: 'Push', v: 1.2, min: -10, max: 10, help: 'how hard the source blows; below 0 it draws in' },
  rise: { v: 150, min: -600, max: 600, help: 'how hard warm smoke rises; below 0 it sinks, like fog' },
  curl: { v: 260, min: 0, max: 1000, help: 'how much it curls' },
  stir: { tab: 'Push', v: 0.6, min: 0, max: 3, help: 'how hard the pointer drags it along; 0 is not at all' },
};
const BUTTON_KNOBS = Object.entries(BUTTON).map(([name, p]) => ({ name, ...p }));
const WAVE_KNOBS = Object.entries(WAVE).map(([name, p]) => ({ name, ...p }));

// A place and a size given in parts of the canvas, as the kernel needs them.
const SPOT = (c) => `vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid`; // in cells
const TURN = (c, v, deg) => `  let ang: f32 = ${deg} * 0.01745329;
  let cs: vec2f = vec2f(cos(ang), sin(ang));
  let q: vec2f = vec2f(${v}.x * cs.x + ${v}.y * cs.y, ${v}.y * cs.x - ${v}.x * cs.y);
`;

// The stops of a ramp, written out: leaves the colour at t in "col". Shared by
// the Colour ramp of older graphs and by Ramp.
const RAMP_WAYS = ['linear', 'smooth', 'ease in', 'ease out', 'constant'];
const RAMP_MAX = 24; // the most stops of a Ramp
const upTo = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
const RAMP_STOPS = {
  interpolation: { v: 'linear', choice: RAMP_WAYS, help: '"linear" is a straight blend, "smooth" eases in and out of every colour, "ease in" starts slow, "ease out" ends slow, "constant" holds a colour until the next stop' },
};
// With a name in "cover" it leaves the coverage (the alpha of the stops) there as well.
// free: the first and the last stop have a place of their own (at0, atHigh) instead of 0 and 1;
// before the first and after the last the colour holds.
function rampStops(c, t, cover = '', free = false) {
  const end = free ? c.u('atHigh') : '1.0';
  const n = +c.choice('stops') || 2, all = c.choice('interpolation');
  let seg = 0; // the stretch being written: from stop seg to the next one
  const ease = (f) => {
    const own = c.choice('ease' + seg++), mode = own && own !== 'auto' ? own : all;
    return { smooth: `smoothstep(0.0, 1.0, ${f})`, 'ease in': `${f} * ${f}`, 'ease out': `${f} * (2.0 - ${f})`, constant: `step(1.0, ${f})` }[mode] || f;
  };
  // From stop to stop: each colour takes over from the one before it,
  // between the position of that one and its own.
  let code = `  let t: f32 = ${t};\n  var col: vec3f = ${c.u('low')};\n  var last: f32 = ${free ? c.u('at0') : '0.0'};\n` + (cover ? `  var ${cover}: f32 = ${c.u('alpha0')};\n` : '');
  const to = (colour, alpha, f) => { const e = ease(f); return `  col = mix(col, ${c.u(colour)}, ${e});\n` + (cover ? `  ${cover} = mix(${cover}, ${c.u(alpha)}, ${e});\n` : ''); };
  for (let i = 1; i <= n - 2; i++) {
    code += `  let at${i}: f32 = max(${c.u('at' + i)}, last);\n${to('colour' + i, 'alpha' + i, `clamp((t - last) / max(at${i} - last, 0.0001), 0.0, 1.0)`)}  last = at${i};\n`;
  }
  return code + to('high', 'alphaHigh', `clamp((t - last) / max(${end} - last, 0.0001), 0.0, 1.0)`);
}

const SHAPES = {
  // d: signed distance to the edge in CSS pixels, negative inside. h: half the size.
  circle: '  let d: f32 = (length(q / max(h, vec2f(0.01))) - 1.0) * min(h.x, h.y);',
  box: `  let r: f32 = clamp(${'ROUND'}, 0.0, 1.0) * min(h.x, h.y);
  let e: vec2f = abs(q) - h + r;
  let d: f32 = length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r;`,
  ring: `  let d: f32 = abs((length(q / max(h, vec2f(0.01))) - 1.0) * min(h.x, h.y)) - ${'LINE'} * 0.5;`,
  line: `  let d: f32 = max(abs(q.y) - ${'LINE'} * 0.5, abs(q.x) - h.x);`,
};
// ------------------------------------------------------------------ Falloff
// An older Falloff (none of what came with Edge, Rings, Grow, "with" and the eases) writes the kernel it always wrote,
// to the letter, so older graphs keep their checksums.
const FALLOFF_NEW = ['round', 'offset', 'strength', 'grow', 'start'];
const falloffPlain = (c) => c.choice('ease') === 'linear' && c.choice('edge') === 'off' && c.choice('rings') === 'off' && !c.wired('with') && !FALLOFF_NEW.some((k) => c.has(k));
const falloffCentre = (c) => (c.wired('pos') ? `(${c.in('pos', 'U.grid * 0.5')}.xy * U.grid)` : `vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid`);
function falloffOld(c) {
  if (c.wired('distance')) return (c.choice('invert') === 'on' ? '  return vec4f(1.0) - vec4f(pow(' : '  return vec4f(pow(') + `clamp(1.0 - ${c.in('distance')}.x / max(${c.u('reach')}, 0.01), 0.0, 1.0), ${c.u('curve')}));`;
  return `  let v: vec2f = (p - ${falloffCentre(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = max(vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y, vec2f(0.5));
${c.choice('shape') === 'linear' ? '  let d: f32 = q.x;' : SHAPES[c.choice('shape') === 'box' ? 'box' : 'circle'].replace('ROUND', '0.0')}
  let near: f32 = pow(clamp(1.0 - d / max(${c.u('reach')}, 0.01), 0.0, 1.0), ${c.u('curve')});
  return vec4f(${c.choice('invert') === 'on' ? '1.0 - ' : ''}near);`;
}
// The noise of Edge at p, between 0 and 1.
const falloffNoise = (c) => { c.lib('noises'); return `snoise(vec3f(p * U.cell / max(${c.u('size')}, 0.5), U.time * ${c.u('evolve')} + 0.5))`; };
// How far p is from the edge, in pixels, below 0 inside: of the shape, or of the "distance" wired in; with the offset,
// the growth and a ragged edge in it. A function, so "direction" can ask it at the places around.
function falloffDist(c) {
  return c.fn('dist', 'f32', () => {
    let s = '';
    if (c.wired('distance')) s += `  var d: f32 = ${c.in('distance')}.x;\n`;
    else {
      const shape = c.choice('shape');
      s += `  let v: vec2f = (p - ${falloffCentre(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = max(vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y, vec2f(0.5));
${shape === 'linear' ? '  let d0: f32 = q.x;' : SHAPES[shape === 'box' ? 'box' : 'circle'].replace('ROUND', c.has('round') ? c.u('round') : '0.0').replace('let d: f32', 'let d0: f32')}
  var d: f32 = d0;
`;
    }
    if (c.has('offset')) s += `  d = d - ${c.u('offset')};\n`;
    if (c.has('grow')) s += `  d = d - ${c.u('grow')} * max(U.time - ${c.has('start') ? c.u('start') : '0.0'}, 0.0);\n`;
    if (c.choice('edge') === 'ragged') s += `  d = d + (${falloffNoise(c)} - 0.5) * 2.0 * ${c.u('amount')} * ${c.u('size')};\n`;
    return s + '  return d;';
  });
}
const FALLOFF_EASE = { smooth: 't * t * (3.0 - 2.0 * t)', smoother: 't * t * t * (t * (t * 6.0 - 15.0) + 10.0)', 'ease in': 't * t', 'ease out': 't * (2.0 - t)' };
const FALLOFF_RINGS = { sine: '0.5 + 0.5 * cos(ph * 6.2831853)', triangle: 'abs(ph * 2.0 - 1.0)', saw: '1.0 - ph', pulse: '1.0 - step(0.5, ph)' };
const FALLOFF_WITH = { multiply: 'o * t', max: 'max(o, t)', add: 'min(o + t, 1.0)', subtract: 'max(o - t, 0.0)', min: 'min(o, t)' };
function falloffNew(c) {
  const ease = FALLOFF_EASE[c.choice('ease')], edge = c.choice('edge'), rings = FALLOFF_RINGS[c.choice('rings')];
  let s = `  let d: f32 = ${falloffDist(c)}(p);
  var t: f32 = clamp(1.0 - d / max(${c.u('reach')}, 0.01), 0.0, 1.0);
`;
  if (ease) s += `  t = ${ease};\n`;
  s += `  t = pow(t, ${c.u('curve')});\n`;
  if (edge === 'multiply') s += `  t = t * mix(1.0, ${falloffNoise(c)}, ${c.u('amount')});\n`;
  if (edge === 'add') s += `  t = clamp(t + (${falloffNoise(c)} - 0.5) * 2.0 * ${c.u('amount')}, 0.0, 1.0);\n`;
  if (rings) s += `  let ph: f32 = fract(d / max(${c.u('wavelength')}, 0.5) - U.time * ${c.u('speed')});
  let w: f32 = ${rings};
  t = ${c.choice('area') === 'everywhere' ? 'w' : 't * w'};
`;
  if (c.has('strength')) s += `  t = t * ${c.u('strength')};\n`;
  if (c.choice('invert') === 'on') s += '  t = 1.0 - t;\n';
  if (c.wired('with')) s += `  let o: f32 = clamp(${c.in('with')}.x, 0.0, 1.0);\n  t = ${FALLOFF_WITH[c.choice('combine')] || FALLOFF_WITH.multiply};\n`;
  return s + '  return vec4f(t);';
}

// One direction of a blur: up to 65 samples of a grid, spread over two and a
// half times the width of the bell.
export function blurPass(c, from, dir, radius = 'radius', pct = false) {
  c.read(from);
  const drive = c.wired('drive') ? ` * max(1.0 + ${c.u('drive')} * (${c.in('drive')}.x - 1.0), 0.0)` : '';
  return `  let sigma: f32 = max(${pct ? `(${c.u(radius)} * U.cell * ${SHORT})` : c.u(radius)} * 0.5${drive}, 0.001);
  let texel: f32 = ${c.scale};
  let gap: f32 = max(sigma * 2.5 / 32.0, texel);
  var acc: vec4f = vec4f(0.0);
  var total: f32 = 0.0;
  for (var k: i32 = -32; k <= 32; k++) {
    let d: f32 = f32(k) * gap;
    let w: f32 = exp(-0.5 * d * d / (sigma * sigma));
    if (w < 0.002) { continue; }
    acc = acc + ${from}At(p + ${dir} * d) * w;
    total = total + w;
  }
  return acc / max(total, 0.000001);`;
}
// "drive": one parameter of a node steered per place by a mono (the convention
// of the plan: a "drive" input and one Drive slider per target). At 1 the
// parameter is itself times the drive, at 0 the wire does nothing, a negative
// number turns it around. Without a wire the text is the plain parameter.
const DRIVE_IN = (what) => ({ name: 'drive', type: 'mono', help: `how much of ${what}, per place: white is all of it, black none (see "drive")` });
const DRIVE = (what) => ({ late: true, v: 1, min: -2, max: 2, help: `how strongly the input "drive" steers ${what}: 0 is off, 1 is ${what} times drive, negative turns it around` });
const driven = (c, k) => (c.wired('drive') ? `(${c.u(k)} * max(1.0 + ${c.u('drive')} * (${c.in('drive')}.x - 1.0), 0.0))` : c.u(k));
// Adjusting a picture: work on the colour without its coverage (v), and put
// the coverage of the source (s) back on the result (r).
const straight = (c, s, v) => (c.typeOf('source') === 'color'
  ? `  let ${v}: vec4f = vec4f(${s}.rgb / max(${s}.a, 0.0001), 1.0);\n` : `  let ${v}: vec4f = ${s};\n`);
const covered = (c, s, r) => (c.typeOf('source') === 'color' ? `vec4f(${r}.rgb * ${s}.a, ${s}.a)` : r);
const MORE = { layers: upTo(2, 8) }; // the sliders of a Noise that say how its layers differ
// space: the same noise at a place in space, as fn(p, z): z in cells towards the viewer (its output "volume").
// "scale" in cells: it counts in pixels, or with "unit" on "%" in % of the canvas height (the same pattern on any canvas).
const noiseSize = (c) => (c.choice('unit') === '%' ? `${c.u('scale')} * U.cell * ${UNIT}` : c.u('scale'));
function noiseAt(c, space = false) {
  return c.fn(space ? 'nz' : 'n', 'f32', () => {
    // What it counts on: the clock, or what is wired into "time".
    const T = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
    const wave = { smooth: 'n', ridged: '1.0 - abs(2.0 * n - 1.0)', billow: 'abs(2.0 * n - 1.0)' }[c.choice('type')] || 'n';
    const NL = +c.choice('layers'), warp = c.choice('warp') === 'on', loop = c.choice('loop') === 'on';
    // A seed, a drift and "evolve" are only in the text once the graph says something about one of them, and so is
    // every slider further down: a Noise that leaves them alone has the kernel it always had (and its checksum).
    const any = (...ks) => ks.some((k) => c.has(k)), or = (k, v) => (c.has(k) ? c.u(k) : v);
    const full = loop || any('seed', 'driftX', 'driftY', 'evolve');
    // The noise underneath: "value" is the one it always was, the others come from LIBS.
    const basis = { perlin: 'pnoise', simplex: 'snoise', worley: 'wnoise' }[c.choice('basis')] || 'qnoise';
    c.lib('noises');
    const vnoise = basis; // the name the text below calls
    const size = `max(${noiseSize(c)}, 0.01)`;
    const bent = any('stretch', 'angle'), bends = any('layerturn', 'layerstretch'), apart = bends || any('layerX', 'layerY');
    if (bent || bends) c.lib('noisebend');
    // Value noise: every layer is turned a little, so the lattices of the layers do not line up into a grid.
    const QP = (at) => (basis === 'qnoise' ? `qturn(${at}, k)` : at);
    // "z": which slice of the space this is. A Point Noise of the type "noise" reads that same space.
    const Z = (f) => (space ? ` + (z${c.choice('slice') !== 'on' ? '' : ` + ${c.u('z')}`}) / ${size} * ${f}` : c.choice('slice') !== 'on' ? '' : ` + ${c.u('z')} / ${size} * ${f}`);
    // Domain warp: the place is pushed around by the same kind of noise, so the pattern swirls. Every fold
    // pushes the places that the one before it left; they share the strength, or the pattern falls to dust.
    const times = +c.choice('folds') || 1;
    const often = c.has('warpsize') ? `/ max(${c.u('warpsize')}, 0.05)` : '* 1.7';
    const warped = (q, t) => (!warp ? '' : Array.from({ length: times }, (_, j) => `  ${q} = ${q} + (vec2f(${vnoise}(vec3f(${q} ${often} + ${(11.3 + j * 9.2).toFixed(1)}, ${t} * ${c.u('speed')})), ${vnoise}(vec3f(${q} ${often} + ${(57.1 + j * 9.2).toFixed(1)}, ${t} * ${c.u('speed')} + 3.7))) - 0.5) * ${times > 1 ? (2 / times).toFixed(4) : '2.0'} * ${c.u('warpby')};\n`).join(''));
    // The place q in the pattern at the moment t: moved, drawn out around the middle of the canvas, warped.
    const moved = any('offsetX', 'offsetY') ? ` - vec2f(${or('offsetX', '0.0')}, ${or('offsetY', '0.0')})` : '';
    const middle = bent || bends ? `  let mid: vec2f = U.grid * 0.5 / ${size};\n` : '';
    const place = (q, t) => `  ${warp || bent ? 'var' : 'let'} ${q}: vec2f = (p + U.scroll + ${c.in('shift')}.xy / U.cell${moved}${full ? ` + vec2f(${c.u('driftX')}, ${c.u('driftY')}) * ${t}` : ''}) / ${size}${full ? ` + vec2f(${c.u('seed')} * 17.13, ${c.u('seed')} * 9.71)` : ''};
${bent ? `  ${q} = noisebend(${q}, mid, radians(${or('angle', '0.0')}), ${or('stretch', '1.0')});\n` : ''}${warped(q, t)}`;
    // Where layer k reads: every layer a step further on than the one below it.
    const own = (q) => (!apart ? '' : `    ${bends ? 'var' : 'let'} qk: vec2f = ${q} - f32(k) * vec2f(${or('layerX', '0.0')}, ${or('layerY', '0.0')}) / ${size};
${bends ? `    qk = noisebend(qk, mid, radians(${or('layerturn', '0.0')}) * f32(k), pow(max(${or('layerstretch', '1.0')}, 0.1), f32(k)));\n` : ''}`);
    // What layer k adds to v. With "terrain" it counts less where the layers below it are dark.
    const rough = c.has('terrain');
    const adds = (v, amp, at) => (rough ? `    let n: f32 = ${at};
    let s: f32 = ${wave};
    ${v} = ${v} + ${amp} * mix(0.5, s, w${v});
    w${v} = w${v} * mix(1.0, smoothstep(0.3, 0.7, s), ${c.u('terrain')});
` : full || wave !== 'n' ? `    let n: f32 = ${at};\n    ${v} = ${v} + ${amp} * (${wave});\n` : `    ${v} = ${v} + ${amp} * ${at};\n`);
    const weight = (v) => (rough ? `  var w${v}: f32 = 1.0;\n` : '');
    // The last step: more or less contrast, the balance between dark and light, and the two ends.
    const range = (v) => (!any('contrast', 'balance', 'low', 'high') ? `  return ${v};` : `  var r: f32 = ${v};
${c.has('contrast') ? `  r = clamp((r - 0.5) * ${c.u('contrast')} + 0.5, 0.0, 1.0);\n` : ''}${c.has('balance') ? `  r = r / ((1.0 / clamp(${c.u('balance')}, 0.01, 0.99) - 2.0) * (1.0 - r) + 1.0);\n` : ''}  return ${any('low', 'high') ? `mix(${or('low', '0.0')}, ${or('high', '1.0')}, r)` : 'r'};`);
    if (!full) {
      return middle + place('q', T) + `  var v: f32 = 0.0;
${weight('v')}  var amp: f32 = 1.0;
  var total: f32 = 0.0;
  var freq: f32 = 1.0;
  for (var k: i32 = 0; k < ${NL}; k++) {
${own('q')}${adds('v', 'amp', `${vnoise}(vec3f(${QP(`${apart ? 'qk' : 'q'} * freq`)}, ${T} * ${c.u('speed')} + f32(k) * 7.3${Z('freq')}))`)}    total = total + amp;
    amp = amp * ${c.u('detail')};
    freq = freq * ${c.u('lacunarity')};
  }
${range('v / total')}`;
    }
    // The layers at one moment tv. A layer k is a part "evolve" faster than the one below it.
    const layers = (tv, v, q = 'q') => `  var ${v}: f32 = 0.0;
${weight(v)}  var amp${v}: f32 = 1.0;
  var freq${v}: f32 = 1.0;
  for (var k: i32 = 0; k < ${NL}; k++) {
${own(q)}${adds(v, 'amp' + v, `${vnoise}(vec3f(${QP(`${apart ? 'qk' : q} * freq${v}`)}, ${tv} * ${c.u('speed')} * (1.0 + f32(k) * ${c.u('evolve')}) + f32(k) * 7.3 + ${c.u('seed')} * 31.7${Z('freq' + v)}))`)}    amp${v} = amp${v} * ${c.u('detail')};
    freq${v} = freq${v} * ${c.u('lacunarity')};
  }
`;
    const total = `  var total: f32 = 0.0;
  var amp: f32 = 1.0;
  for (var k: i32 = 0; k < ${NL}; k++) { total = total + amp; amp = amp * ${c.u('detail')}; }
`;
    // A loop: two moments one period apart, faded into each other, so that the
    // end meets the start. What moves the places (a drift, the warp) goes along in both.
    if (loop) {
      const round = `  let per: f32 = max(${c.u('period')}, 0.05);
  let tau: f32 = fract(${T} / per) * per;
`;
      const ends = c.choice('turns') === 'all' && (warp || any('driftX', 'driftY')) ? ['q2', middle + round + place('q', 'tau') + place('q2', '(tau - per)') + total] : ['q', middle + place('q', T) + total + round];
      return ends[1] + layers('tau', 'v1') + layers('(tau - per)', 'v2', ends[0]) + range('mix(v1, v2, tau / per) / total');
    }
    return middle + place('q', T) + total + layers(T, 'v') + range('v / total');
  }, space ? ', z: f32' : '');
}
// A noise in space as a push, at a place x in cells: the name of a function (p, x) -> vec3f. The four kinds and
// their strengths are those of bbops Force (bbc_force in bb_curl.h): a typical push is about 2 long.
// k names the parameters of the node that asks: { kind, evolve, layers, scale, speed, stretch, angle, warp, seed }.
// The mask and the weight that every node with a behaviour of points shares ("Weight x Mask" in bbops):
// how much it counts for each point. weighs(c) is the line that works it out as w, or '' when nothing is
// asked of it, so a graph without them keeps its kernels.
// The edges of the canvas as walls (Point Collide "edges"): a point stays inside by its size, at any format, and what
// was left of its speed into the wall is what "bounce" says; along the wall "slide" keeps it.
function canvasEdges(c) {
  const how = c.choice('edges');
  if (how !== 'sides' && how !== 'all') return '';
  const wall = (k, low, high) => `  if (q.pos.${k} < r) { q.pos.${k} = r; if (q.vel.${k} < 0.0) { q.vel = vec3f(q.vel.xy * vec2f(${low}), q.vel.z); } }
  if (q.pos.${k} > U.grid.${k} - r) { q.pos.${k} = U.grid.${k} - r; if (q.vel.${k} > 0.0) { q.vel = vec3f(q.vel.xy * vec2f(${high}), q.vel.z); } }
`;
  const b = `-${c.u('bounce')}`, s = c.u('slide'), x = `${b}, ${s}`, y = `${s}, ${b}`;
  return `  let r: f32 = min(q.size, U.grid.x * 0.25) + ${c.u('margin')};
${wall('x', x, x)}${how === 'all' ? wall('y', y, y) : ''}`;
}
const WEIGHT_MASK = { name: 'mask', type: 'mono', label: 'mask', help: 'where it works, read at the place of each point: 1 is fully, 0 not at all' };
const BY_NUMBER = ['its number', 'the rest of its number'];
const WEIGHT = {
  weight: { tab: 'Weight', wakes: true, late: true, v: 1, min: 0, max: 1, help: 'how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied' },
  maskat: { tab: 'Weight', v: 'place', choice: ['place', 'home', ...BY_NUMBER], help: 'where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others' },
  maskname: { tab: 'Weight', show: { maskat: BY_NUMBER }, v: 't', code: true, line: true, help: 'for "its number": the name of the number, as a Stagger or a Point Attribute writes it' },
};
const maskPlace = (c) => (c.choice('maskat') === 'home' ? 'q.home.xy' : 'q.pos.xy');
const byNumber = (c) => BY_NUMBER.includes(c.choice('maskat'));
const weighed = (c) => c.wired('mask') || c.has('weight') || byNumber(c); // does it count for some points more than for others?
const weighs = (c) => (weighed(c)
  ? `  let w: f32 = ${[byNumber(c) ? `clamp(${c.choice('maskat') === BY_NUMBER[0] ? '' : '1.0 - '}${c.own(c.choice('maskname'))}, 0.0, 1.0)` : c.wired('mask') ? `clamp(${c.in('mask', maskPlace(c))}.x, 0.0, 1.0)` : '', c.has('weight') ? `clamp(${c.u('weight')}, 0.0, 1.0)` : ''].filter(Boolean).join(' * ')};\n` : '');
const readsMask = (get, wired) => (BY_NUMBER.includes(get('maskat')) ? [get('maskname')] : wired('mask') && get('maskat') === 'home' ? ['home'] : []);
const SPACE_KINDS = ['curl', 'turbulent', 'vortex', 'warped curl'];
function spacePush(c, k) {
  return c.fn('push', 'vec3f', () => {
    const kind = c.choice(k.kind), flow = c.choice(k.evolve) === 'flow', warped = kind === 'warped curl';
    c.lib('space');
    if (kind === 'vortex') c.lib('spacevortex'); else c.lib(flow ? 'spaceflow' : 'spacemorph');
    const at = (q, t, s) => (kind === 'vortex' ? `spvortex(${q}, ${t}, ${s}, ${flow ? '1.0' : '0.0'})` : `${flow ? 'spflow' : 'spnoise'}(${q}, ${t}, ${s})`);
    return `  let t: f32 = U.time * ${c.u(k.speed)};
  let s0: u32 = sph(u32(max(${c.u(k.seed)}, 0.0) + 0.5) * 625341585u + 5369127u);
  // The pattern is drawn out "stretch" times along "angle" in the plane of the canvas: m0, m1, m2 are the rows of that map.
  let ang: f32 = radians(${c.u(k.angle)});
  let m0: vec3f = vec3f(cos(ang), sin(ang), 0.0) / max(${c.u(k.stretch)}, 0.001);
  let m1: vec3f = vec3f(-sin(ang), cos(ang), 0.0);
  let m2: vec3f = vec3f(0.0, 0.0, 1.0);
  let y: vec3f = (x + vec3f(U.scroll, 0.0)) / max(${c.u(k.scale)}, 0.01);
  ${warped ? 'var' : 'let'} q: vec3f = vec3f(dot(m0, y), dot(m1, y), dot(m2, y));
${warped ? `  // The places are pushed around by a slower noise first, which folds the streams.
  let wk: f32 = 2.5 * ${c.u(k.warp)};
  let wj: Jac = ${flow ? 'spflow' : 'spnoise'}(q * 0.5 + vec3f(7.1, 3.3, 5.9), t * 0.5, sph(s0 ^ 2769414579u));
  q = q + wj.val * wk;
` : ''}  var gx: vec3f = vec3f(0.0);
  var gy: vec3f = vec3f(0.0);
  var gz: vec3f = vec3f(0.0);
  var amp: f32 = 1.0;
  var freq: f32 = 1.0;
  for (var k: i32 = 0; k < ${+c.choice(k.layers) || 1}; k++) {
    let j: Jac = ${at('q * freq', 't * (1.0 + 0.5 * f32(k))', 'sph(s0 + 2654435769u * u32(k))')};
    gx = gx + j.x * amp;
    gy = gy + j.y * amp;
    gz = gz + j.z * amp;
    amp = amp * 0.5;
    freq = freq * 2.0;
  }
${kind === 'turbulent' ? '  return spmap(gx, m0, m1, m2) * -0.92;' : `${warped ? `  let w0: vec3f = vec3f(1.0, 0.0, 0.0) + wj.x * (0.5 * wk);
  let w1: vec3f = vec3f(0.0, 1.0, 0.0) + wj.y * (0.5 * wk);
  let w2: vec3f = vec3f(0.0, 0.0, 1.0) + wj.z * (0.5 * wk);
  gx = spmap(gx, w0, w1, w2);
  gy = spmap(gy, w0, w1, w2);
  gz = spmap(gz, w0, w1, w2);
` : ''}  return spcurl(spmap(gx, m0, m1, m2), spmap(gy, m0, m1, m2), spmap(gz, m0, m1, m2)) * ${
      kind === 'vortex' ? '5.27' : warped ? `(0.91 / (1.0 + 1.55 * abs(${c.u(k.warp)})))` : '0.91'};`}`;
  }, ', x: vec3f');
}
// The knobs of that noise for a node; "on" says when they show.
const spaceKnobs = (names, on, tab) => {
  const all = (kinds) => ({ show: on(kinds || SPACE_KINDS), ...(tab ? { tab } : {}) });
  return {
    [names.scale]: { ...all(), late: true, v: 220, min: 5, max: 4000, soft: [5, 800], px: true, help: 'the size of the swirls, in pixels' },
    [names.speed]: { ...all(), late: true, v: 0.3, min: 0, max: 5, soft: [0, 2], help: 'how fast the pattern changes (0 stands still)' },
    [names.layers]: { ...all(), v: '2', choice: upTo(1, 5), count: [1, 5], help: 'how many layers of finer swirls are added, each half as large and half as strong; every layer costs as much again' },
    [names.warp]: { ...all(['warped curl']), late: true, v: 1, min: 0, max: 4, soft: [0, 2], help: 'for "warped curl": how far the streams are folded' },
    [names.stretch]: { ...all(), late: true, v: 1, min: 0.1, max: 20, soft: [0.1, 8], help: 'draws the pattern out along "angle": 4 is four times as long' },
    [names.angle]: { ...all(), late: true, v: 0, min: -180, max: 180, help: 'for "stretch": which way, in degrees (0 is sideways, 90 is down)' },
    [names.evolve]: { ...all(), v: 'morph', choice: ['morph', 'flow'], help: 'how it changes in time: "morph" becomes another pattern, "flow" turns its swirls where they are' },
    [names.seed]: { ...all(), late: true, v: 1, min: 0, max: 99, step: 1, help: 'another seed is another pattern' },
  };
};
// ---- a node in a block of a Layout (layout.js)
const isPlaced = (c) => !!c.choice('in');
// Kernel text: from "want" (its size in pixels before the limits) the size "dim" and the middle "mid", both in pixels.
const inPlaceOf = (c) => { const pin = pinOf(c.choice('pin')) || [0, 0]; return `  let top: f32 = select(1000000.0, ${c.u('max')}, ${c.u('max')} > 0.0);
  let dim: vec2f = max(want * (max(min(want.y, top), ${c.u('min')}) / max(want.y, 0.001)), vec2f(0.001));
  let mid: vec2f = A.xy + A.zw * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 + vec2f(${pin[0]}.0, ${pin[1]}.0) * (A.zw - dim) * 0.5;
`; };
const BLOCK = (c) => `  let A: vec4f = vec4f(${c.u('ax')}, ${c.u('ay')}, max(${c.u('aw')}, 1.0), max(${c.u('ah')}, 1.0));
`;
// A picture in its block: where in the picture this place is (uv). What lies outside the block is not there.
const pictureInBlock = (c, fit, [w, h] = ['iw', 'ih']) => `  let size: vec2f = max(vec2f(${c.u(w)}, ${c.u(h)}), vec2f(1.0));
${BLOCK(c)}  let r: vec2f = A.zw / size;
  let want: vec2f = ${fit === 'stretch' ? 'r' : `vec2f(${fit === 'contain' ? 'min' : 'max'}(r.x, r.y))`} * max(${c.u('scale')}, 0.001) * size;
${inPlaceOf(c)}  let at: vec2f = p * U.cell;
  if (at.x < A.x || at.y < A.y || at.x >= A.x + A.z || at.y >= A.y + A.w) { return vec4f(0.0); }
  let uv: vec2f = (at - mid) / dim + 0.5;
`;
function imagePixelAt(c) {
  return c.fn('px', 'vec4f', () => {
    c.image();
    const fit = c.choice('fit');
    if (isPlaced(c)) return pictureInBlock(c, fit) + '  return imageAt(uv, size);';
    return `  let size: vec2f = vec2f(${c.u('iw')}, ${c.u('ih')});
  let r: vec2f = U.view / size;
  let s: vec2f = ${fit === 'stretch' ? 'r' : `vec2f(${fit === 'contain' ? 'min' : 'max'}(r.x, r.y))`} * max(${c.u('scale')}, 0.001);
  let uv: vec2f = (p - ${SPOT(c)}) * U.cell / (s * size) + 0.5;
  return imageAt(uv, size);`;
  });
}
// The same for a film or a camera. size 0: there is no picture yet.
function filmPixelAt(c, mirror) {
  return c.fn('px', 'vec4f', () => {
    const fit = c.choice('fit'), at = c.film();
    if (isPlaced(c)) return pictureInBlock(c, fit) + `  return ${at}(${mirror ? 'vec2f(1.0 - uv.x, uv.y)' : 'uv'}, vec2f(${c.u('iw')}, ${c.u('ih')}));`;
    return `  let size: vec2f = vec2f(${c.u('iw')}, ${c.u('ih')});
  let r: vec2f = U.view / max(size, vec2f(1.0));
  let s: vec2f = ${fit === 'stretch' ? 'r' : `vec2f(${fit === 'contain' ? 'min' : 'max'}(r.x, r.y))`} * max(${c.u('scale')}, 0.001);
  let uv: vec2f = (p - ${SPOT(c)}) * U.cell / (s * max(size, vec2f(1.0))) + 0.5;
  return ${at}(${mirror ? 'vec2f(1.0 - uv.x, uv.y)' : 'uv'}, size);`;
  });
}
// The picture of a comp (a Comp node), in the middle of the canvas at its own size. size 0: there is none yet.
function compPixelAt(c) {
  return c.fn('px', 'vec4f', () => {
    const at = c.comp();
    // In a block of a Layout. "fill": the comp was worked out in the size of the block, so its picture is as large as that.
    if (isPlaced(c)) {
      if (c.choice('fit') === 'fill') return `${BLOCK(c)}  let uv: vec2f = (p * U.cell - A.xy) / A.zw;
  return ${at}(uv, vec2f(${c.u('tw')}, ${c.u('th')}));`;
      return pictureInBlock(c, c.choice('fit'), ['cw', 'ch']) + `  return ${at}(uv, vec2f(${c.u('tw')}, ${c.u('th')}));`;
    }
    return `  let size: vec2f = vec2f(${c.u('cw')}, ${c.u('ch')});
  let uv: vec2f = (p * U.cell - (U.view - size) * 0.5) / max(size, vec2f(1.0));
  return ${at}(uv, vec2f(${c.u('tw')}, ${c.u('th')}));`;
  });
}
// A comp in a block. Filling it, there is nothing to place: the comp lays itself out in that size.
const COMP_PLACE = (() => {
  const b = inBlock(), scaled = { show: { fit: ['contain', 'cover'] } }, more = { placed: true, late: true, tab: 'Place', ...scaled };
  return { in: b.in,
    fit: { placed: true, v: 'fill', choice: ['fill', 'contain', 'cover'], fixed: true, tab: 'Place', help: '"fill": the comp gets the size of the mask as its canvas, so a Layout, a Text or smoke in it sets itself out for that size. "contain" and "cover" keep the comp in its own format (or that of the canvas) and scale its picture: all of it, or as large as fills the mask' },
    x: { ...more, v: 50, min: 0, max: 100, help: 'centre, in % of the width of the mask' }, y: { ...more, v: 50, min: 0, max: 100, help: 'centre, in % of the height of the mask' },
    scale: { ...more, v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
    ...Object.fromEntries(['pin', 'min', 'max'].map((k) => [k, { ...b[k], ...scaled }])), ...Object.fromEntries(['ax', 'ay', 'aw', 'ah'].map((k) => [k, b[k]])) };
})();
const FILM_PLACE = {
  fit: { v: 'cover', choice: ['cover', 'contain', 'stretch'], help: '"cover" fills the canvas, "contain" shows all of the picture, "stretch" ignores its proportions' },
  x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
  y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
  scale: { v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
  ...inBlock({ tab: undefined }),
  iw: { v: 0, hidden: true }, ih: { v: 0, hidden: true }, // the size of the picture, filled in when it is there
};
const drawnShape = (c) => (CORNERS[c.choice('shape')] ? CORNERS[c.choice('shape')](c) : (SHAPES[c.choice('shape')] || SHAPES.circle).replace('ROUND', c.u('round')).replace('LINE', c.u('line')));
// The distance to a rectangle whose corners are so many pixels round (Box).
const boxDistance = (c) => c.fn('sd', 'f32', () => `${isPlaced(c)
    ? `${BLOCK(c)}  let want: vec2f = ${c.choice('fit') === 'fill' ? 'A.zw' : `vec2f(${c.u('width')}, ${c.u('height')}) * 0.01 * A.w`};\n${inPlaceOf(c)}  let v: vec2f = p * U.cell - mid;\n  let h: vec2f = dim * 0.5;`
    : `  let v: vec2f = (p - ${SPOT(c)}) * U.cell;\n  let h: vec2f = vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y;`}
  let r: f32 = min(${c.u('corners')}, min(h.x, h.y));
  let e: vec2f = abs(v) - h + r;
  return length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r;`);
function shapeDistance(c) {
  if (isPlaced(c)) return c.fn('sd', 'f32', () => `${BLOCK(c)}  let want: vec2f = ${c.choice('fit') === 'fill' ? 'A.zw' : `vec2f(${c.u('width')}, ${c.u('height')}) * 0.01 * A.w`};
${inPlaceOf(c)}  let v: vec2f = p * U.cell - ${c.wired('pos') ? `${c.in('pos', 'U.grid * 0.5')}.xy * U.view` : 'mid'};
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = dim * 0.5;
${drawnShape(c)}
  return d;`);
  return c.fn('sd', 'f32', () => `  let v: vec2f = (p - ${c.wired('pos') ? `(${c.in('pos', 'U.grid * 0.5')}.xy * U.grid)` : SPOT(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y;
${drawnShape(c)}
  return d;`);
}

const BLEND = {
  over: 'b + a * (1.0 - clamp(b.a, 0.0, 1.0))', add: 'a + b', multiply: 'a * mix(vec4f(1.0), top, k)',
  screen: 'a + b - a * b', max: 'max(a, b)', subtract: 'max(a - b, vec4f(0.0))',
  pigment: 'asPigment(a, b)', // as paint: see paint.js
};

const role = (title, channel, help) => ({
  group: 'Page', title, help,
  types: { out: { type: 'mono', label: 'mask' } },
  out: { out: (c) => { c.lib('mask'); c.read('mask'); return `  return vec4f(maskAt(vec2i(floor(p))).${channel});`; } },
});

const MATH = {
  add: 'a + b', subtract: 'a - b', multiply: 'a * b',
  divide: 'a / max(b, vec4f(0.0001))', min: 'min(a, b)', max: 'max(a, b)',
  difference: 'abs(a - b)', power: 'pow(max(a, vec4f(0.0)), b)',
  brighten: 'a * (1.0 + b)', cut: 'a * (1.0 - clamp(b, vec4f(0.0), vec4f(1.0)))',
  // what is left of a after the whole times b: 7 mod 3 is 1, and it goes on the same way below 0 (-1 mod 3 is 2)
  mod: 'a - max(abs(b), vec4f(0.0001)) * floor(a / max(abs(b), vec4f(0.0001)))',
};

// What the two Point Pattern nodes share: the box they fill, and the point they give back.
// How many points "rings" has: one in the middle, and every next ring "each" more than the one inside it.
const ringsOf = (get) => { const r = Math.max(1, Math.round(get('rings'))), e = Math.max(1, Math.round(get('each'))); return { total: 1 + (e * r * (r + 1)) / 2 }; };
const PLACE = { grid: (c) => `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 1.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 1.0);
  let cx: f32 = k - floor(k / cols) * cols;
  let cy: f32 = floor(k / cols);
  at = vec3f((select(0.5, cx / max(cols - 1.0, 1.0), cols > 1.5) - 0.5) * box.x, (select(0.5, cy / max(rows - 1.0, 1.0), rows > 1.5) - 0.5) * box.y, 0.0);
` };
// Every next point turns on by the golden angle. As a sum that runs up, the angle of point 100,000 is too coarse to tell
// it from the next one, and the points gather in spokes; from there on it is worked out in whole numbers.
const GOLDEN = 'select(k * 2.3999632, f32(i * 1640531527u) * 0.00000000146291808, k >= 100000.0)';
const shared = (c, k) => (c.share === 1 ? c.u(k) : `(${c.u(k)} * ${c.share.toFixed(8)})`); // (see grains.js)
function pointPattern(c, depth, places) {
  const place = places[c.choice('pattern')] || '';
  return `  let mid: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
  let box: vec3f = vec3f(${c.u('width')}, ${c.u('height')}, ${depth}) * 0.01 * U.grid.y;
  let n: f32 = max(floor(${shared(c, 'count')} + 0.5), 1.0);
  let k: f32 = f32(i);
  var at: vec3f = vec3f(0.0);
  var nrm: vec3f = vec3f(0.0, 0.0, 1.0); // a flat pattern faces the viewer
` + (typeof place === 'function' ? place(c) : place) + `  var q: Point = mkPoint(vec3f(mid, 0.0) + at, 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')}, 1.0), ${c.u('size')}${c.share === 1 ? '' : ` * ${(1 / Math.sqrt(c.share)).toFixed(6)}`}, 0.0, k, 0.0);
  q.nrm = nrm;
  return q;`;
}

// Is the pointer on a point of a Point Buttons? A private function of that node: p.x is the row
// number, the answer is 1 or 0. A point is felt in the square around it in which Render Points draws
// a stamp (its size and its turn); with an "area" wired in, only where that picture is above the threshold.
function pointHit(c) {
  return c.fn('hit', 'vec4f', () => `  let q: Point = ${c.pts('points')}(u32(p.x + 0.5));
  let d: vec2f = U.pointer - q.pos.xy;
  let ca: f32 = cos(q.turn);
  let sa: f32 = sin(q.turn);
  let uv: vec2f = vec2f(d.x * ca + d.y * sa, d.y * ca - d.x * sa) / max(q.size * ${c.u('reach')}, 0.0001);
  var inside: f32 = select(0.0, 1.0, U.pointerOn > 0.5 && q.size > 0.0 && p.x < ${c.u('n')} - 0.5);
` + (c.wired('area')
    ? `  if (max(abs(uv.x), abs(uv.y)) > 1.0) { return vec4f(0.0); }
${c.lends('area').line(c.lends('area').texts().map((t) => t.replace(/\bi\b/g, 'u32(p.x + 0.5)')))}  inside = inside * select(0.0, 1.0, ${c.in('area', 'U.grid * 0.5 + uv * 0.5 * min(U.grid.x, U.grid.y)')}.x > ${c.u('threshold')});
`
    : `  inside = inside * select(0.0, 1.0, dot(uv, uv) <= 1.0);
`) + '  return vec4f(inside);');
}

// The size of the dot of a Pointer: it only exists while something reads the dot (and a preview is no reader).
const DOT_SIZE = { outs: ['glow', 'motion'], v: 90, min: 5, max: 400, px: true, help: 'for "glow" and "motion": the size of the dot' };
const POINTER_TYPES = { x: 'value', y: 'value', pos: 'vector', down: 'value', click: 'value', release: 'value', speed: 'value', inside: 'value', pressure: 'value', tilt: 'vector', glow: { type: 'mono', label: 'mask' }, motion: { type: 'vector', label: 'flow' }, pressed: { type: 'vector', label: 'pressed at' } };
// Where the pointer went down last, 0 to 1 over the canvas; the middle before the first press.
const PRESSED = 'select(vec2f(0.5), vec2f(U.pressX, U.pressY) * U.cell / U.view, U.pressX > -100000.0)';
const dotOf = (c) => { if (!c.has('radius')) throw new Error('nothing reads the dot'); return c.u('radius'); };

// A Blend Space (blendspace.js). The two ways it works share what the studio and the wires see.
const LIVE = { when: { places: ['live'] } };
const SPACE_TYPES = { state: 'value', ...Object.fromEntries(Array.from({ length: MOST_POINTS }, (_, i) => ['w' + i, 'value'])), ...Object.fromEntries(Array.from({ length: MOST_NUMBERS }, (_, i) => ['n' + i, 'value'])) };
const SPACE_PARAMS = {
  points: { v: DEFAULT_POINTS, tab: 'As text', text: true, lines: true, asset: true, help: 'one point a line: its name and its place on the plane, x and y from 0 to 1 (y downwards). At most ' + MOST_POINTS + '. For "method: reach" a line may go on with "reach 0.3" (how far it counts) and with "rest" (the point that has the weight where no other has). # starts a note' },
  x: { v: 0.5, min: 0, max: 1, help: 'where on the plane, from left to right' },
  y: { v: 0.5, min: 0, max: 1, help: 'where on the plane, from top to bottom' },
  method: { v: 'triangles', choice: METHODS, help: 'who has a weight: "triangles" the three points around the place, "reach" every point as far as its circle goes, "nearest" the closest point' },
  soft: { ...LIVE, v: 1, min: 0, max: 1, help: 'how gradually one point goes over into the next: 1 all the way, 0 at once' },
  wander: { ...LIVE, tab: 'Move', v: 0, min: 0, max: 1, port: true, help: 'how far the points drift around their places by themselves. They never touch, however high it is. 0 is still and costs nothing' },
  speed: { ...LIVE, tab: 'Move', v: 0.35, min: 0, max: 4, soft: [0, 1.5], port: true, help: 'how fast they drift' },
  push: { ...LIVE, tab: 'Move', v: 0, min: 0, max: 4, soft: [0, 1.5], port: true, help: 'how much faster they go while "pos" moves: with a Pointer, while the mouse does' },
  numbers: { v: '', tab: 'As text', text: true, lines: true, asset: true, help: 'numbers of your own on the points: a name and a value for each point a line, such as "glow 0 0.2 1 0 0.5". Mixed with the weights they come out as "n0" to "n3"' },
  places: { v: 'built', hidden: true, choice: ['built', 'live'], help: 'whether the places are numbers that can move while it runs, or stand in the kernel as in older graphs' },
  held: { ...LIVE, v: 0, min: 0, max: 1, hidden: true, port: false, help: '1 while "pos" is asleep and x and y count, so you can work on one point' },
};
// The point with the most weight, from a and b.
const heaviest = '  var i: f32 = 0.0;\n  var m: f32 = a.x;\n' + [...'yzw'].map((k, j) => `  if (a.${k} > m) { m = a.${k}; i = ${j + 1}.0; }\n`).join('') + [...'xyzw'].map((k, j) => `  if (b.${k} > m) { m = b.${k}; i = ${j + 4}.0; }\n`).join('') + '  return vec4f(i);';

// A kept grid read with a curve that has no bends (a cubic B-spline): four straight reads, each between four cells. Where
// the straight read shows the cells as diamonds and steps, this is round, and a little softer. s: cells of the canvas per
// cell of the grid.
const BETWEEN = { tab: 'Advanced', v: 'straight', choice: ['straight', 'smooth'], help: 'how it is read between its cells: "straight" (each cell to the next, the cells can show as diamonds when it is made larger) or "smooth", round and a little softer; with a Sharp Edge after it a soft mask becomes sharp again' };
const bsplineRead = (g, s) => `  let q: vec2f = p / ${s} - 0.5;
  let i: vec2f = floor(q);
  let f: vec2f = q - i;
  let f2: vec2f = f * f;
  let f3: vec2f = f2 * f;
  let w0: vec2f = (vec2f(1.0) - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  let w1: vec2f = (vec2f(4.0) - 6.0 * f2 + 3.0 * f3) / 6.0;
  let w2: vec2f = (vec2f(1.0) + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  let w3: vec2f = f3 / 6.0;
  let g0: vec2f = w0 + w1;
  let g1: vec2f = w2 + w3;
  let a: vec2f = (i - 0.5 + w1 / g0) * ${s};
  let b: vec2f = (i + 1.5 + w3 / g1) * ${s};
  return g0.y * (g0.x * ${g}At(a) + g1.x * ${g}At(vec2f(b.x, a.y))) + g1.y * (g0.x * ${g}At(vec2f(a.x, b.y)) + g1.x * ${g}At(b));`;
const readKept = (c, scales) => (c.choice('between') === 'smooth' ? bsplineRead(c.grid, (scales[c.choice('grid')] || 1).toFixed(1)) : `  return ${c.grid}At(p);`);

export const NODES = {
  // ------------------------------------------------------------------ page
  obstacle: role('Obstacle', 'r', 'Elements with the role "obstacle": 1 inside, 0 outside. Large text counts as its letters.'),
  source: role('Source', 'b', 'Elements with the role "source": 1 inside, 0 outside.'),
  target: role('Target', 'g', 'Elements with the role "target": 1 inside, 0 outside.'),
  trigger: {
    moves: true,
    group: 'Page', title: 'Trigger',
    help: 'Elements with the role "trigger". "area" is 1 inside a trigger that has fired; "age" is the seconds since the last one fired.',
    types: { area: { type: 'mono', label: 'mask' }, age: 'value' },
    out: {
      area: () => `  var v: f32 = 0.0;
  for (var k: i32 = 0; k < PULSES; k++) {
    if (pulseAge(k) >= 0.0 && inRect(p, pulseRect(k))) { v = 1.0; }
  }
  return vec4f(v);`,
      age: () => `  var a: f32 = ${UNREACHED};
  for (var k: i32 = 0; k < PULSES; k++) {
    let g: f32 = pulseAge(k);
    if (g >= 0.0) { a = min(a, g); }
  }
  return vec4f(a);`,
    },
  },
  pagerole: {
    moves: true,
    group: 'Page', title: 'Page Role', also: ['Obstacle', 'Source', 'Target', 'Trigger', 'Element', 'data-live', 'DOM', 'Wall'],
    help: 'The elements of a web page that have a role, as a mask: 1 inside, 0 outside. "obstacle" is what something goes around (large text counts as its letters), "source" where it comes from, "target" where it goes. ' +
      '"trigger" is 1 inside an element that has fired, when it came into view or was clicked; "age" then is the seconds since the last one fired.',
    types: { out: { type: 'mono', label: 'mask' }, age: 'value' },
    params: { role: { v: 'obstacle', choice: ['obstacle', 'source', 'target', 'trigger'], fixed: true, help: 'which elements: the word in their data-live on the page' } },
    out: { out: () => '  return vec4f(0.0);', age: () => `  return vec4f(${UNREACHED});` }, // (an engine does the work: fronts.js)
  },
  lamp: {
    hidden: true, // older graphs keep it; a new lamp is the Light node with Light Cast or Light Spread
    group: 'Page', title: 'Lamp light',
    help: 'Light from the element with the role "light". It falls off with distance, and obstacles cast a shadow.',
    out: { out: (c) => { c.lib('mask'); c.lib('lamp'); c.read('mask'); return '  return vec4f(lampLight(p, i32(U.shadow)));'; } },
  },

  // --------------------------------------------------------------- visitor
  cursor: {
    moves: true,
    group: 'Input', title: 'Cursor',
    help: '"glow" is a soft dot at the cursor. "motion" is that dot times the speed of the cursor, as a direction (pixels per second).',
    types: { glow: { type: 'mono', label: 'mask' }, motion: { type: 'vector', label: 'flow' } },
    params: { radius: { v: 90, min: 5, max: 400, px: true, help: 'size of the dot' } },
    out: {
      glow: (c) => `  return vec4f(exp(-length(p - U.pointer) / max(${c.u('radius')}, 0.01)) * U.pointerOn);`,
      motion: (c) => `  let w: f32 = exp(-length(p - U.pointer) / max(${c.u('radius')}, 0.01)) * U.pointerOn;
  return vec4f(U.pointerVel * U.cell * w, 0.0, 0.0);`,
    },
  },
  // No longer in the library: the Audio Hub (recipes.js) is made of blocks. An older graph's Sound becomes one
  // (fronts.js); a Drive on the old levels of the page still listens to this.
  sound: {
    moves: true, hidden: true,
    group: 'Input', title: 'Sound',
    help: 'The level of the sound, 0 to 1. It is 0 as long as the page has no sound running.',
    types: { level: 'value', bass: 'value', mid: 'value', high: 'value' },
    out: {
      level: () => '  return vec4f(U.level);',
      bass: () => '  return vec4f(U.bass);',
      mid: () => '  return vec4f(U.mid);',
      high: () => '  return vec4f(U.high);',
    },
  },

  pointer: {
    moves: true,
    group: 'Input', title: 'Pointer', also: ['Mouse', 'Touch', 'Click', 'Press', 'Finger', 'Cursor', 'Hover'],
    help: 'The mouse or a finger as numbers. "x" and "y" run from 0 to 1 over the canvas (y downwards); "pos" is both as one vector (wire it into the "pos" of a Shape). "down" is 1 while it is pressed, "speed" is canvas heights per second, ' +
      '"inside" is 1 while it is over the canvas, "pressed at" is the place where it went down last, which stays there while the pointer moves on (the middle until the first press). "pressure" is how hard a pen or a finger presses, 0 to 1 (0.5 for a mouse), and "tilt" is how far a pen leans, from -1 to 1 as (x, y). "click" and "release" are the seconds since the last press and release: wire them into a Toggle or a Counter. ' +
      '"glow" is a soft dot under it, as a mask, and "motion" is that dot times its speed, as a direction (pixels per second). ' +
      'With "area" it feels only a frame you drag on the canvas, or a mask of a Layout, and runs from 0 to 1 in there: a joystick, and with two Pointers two of them. ' +
      'In the studio, switch on Play (M) so that the canvas gets the mouse.',
    types: POINTER_TYPES,
    gizmo: { kind: 'crop', when: { area: ['frame'] } },
    params: { radius: DOT_SIZE, ...AREA_PARAMS },
    out: {
      pos: () => '  return vec4f(U.pointer.x * U.cell / U.view.x, U.pointer.y * U.cell / U.view.y, 0.0, 0.0);',
      x: () => '  return vec4f(U.pointer.x * U.cell / U.view.x);',
      y: () => '  return vec4f(U.pointer.y * U.cell / U.view.y);',
      down: () => '  return vec4f(U.pointerDown * U.pointerOn);',
      click: () => '  return vec4f(U.time - U.pressAt);',
      release: () => '  return vec4f(U.time - U.releaseAt);',
      speed: () => '  return vec4f(length(U.pointerVel) * U.cell / U.view.y);',
      inside: () => '  return vec4f(U.pointerOn);',
      pressure: () => '  return vec4f(U.penPressure);',
      tilt: () => '  return vec4f(U.penTilt / 90.0, 0.0, 0.0);',
      pressed: () => `  return vec4f(${PRESSED}, 0.0, 0.0);`,
      glow: (c) => `  return vec4f(exp(-length(p - U.pointer) / max(${dotOf(c)}, 0.01)) * U.pointerOn);`,
      motion: (c) => `  let w: f32 = exp(-length(p - U.pointer) / max(${dotOf(c)}, 0.01)) * U.pointerOn;
  return vec4f(U.pointerVel * U.cell * w, 0.0, 0.0);`,
    },
  },
  pointerarea: pointerArea(POINTER_TYPES, DOT_SIZE, (c) => dotOf(c), PRESSED), // internal: a Pointer with an area of its own
  key: {
    moves: true,
    group: 'Input', title: 'Key', also: ['Keyboard', 'Space', 'Arrow', 'WASD'],
    help: 'One key of the keyboard. "held" is 1 while it is down, "age" is the seconds since it was last pressed (wire it into a Toggle or a Counter). "any" is every key. ' +
      'The canvas must have the focus: in the studio switch on Play (M) and click the canvas.',
    types: { held: 'value', age: 'value' },
    params: { key: { v: 'space', choice: KEYS } },
    out: {
      held: (c) => `  return vec4f(f32((u32(U.keysHeld) >> ${KEYS.indexOf(c.choice('key'))}u) & 1u));`,
      age: (c) => `  return vec4f(U.time - U.keyAt${KEYS.indexOf(c.choice('key'))});`,
    },
  },
  scroll: {
    moves: true,
    group: 'Input', title: 'Scroll', also: ['Wheel', 'Page'],
    help: '"page" is how far a page that scrolls has been scrolled, 0 to 1. "wheel" adds up every turn of the mouse wheel, in screens (it also moves where the page cannot scroll, as in the studio). "speed" is how fast the page scrolls, in screens per second.',
    types: { page: 'value', wheel: 'value', speed: 'value' },
    out: {
      page: () => '  return vec4f(U.page);',
      wheel: () => '  return vec4f(U.wheel);',
      speed: () => '  return vec4f(U.scrollVel * U.cell / U.view.y);',
    },
  },
  hotspot: {
    moves: true,
    group: 'Input', title: 'Hotspot', also: ['Button', 'Hover', 'Hit', 'Area'],
    help: 'An area of the canvas (a Shape, the letters of a Text, any mono) that feels the pointer. "hover" is the area under the pointer, "down" is that while pressed, ' +
      '"click" is the seconds since a press that began inside it (wire it into a Toggle or a Counter). "threshold" is how much of the area counts as inside.',
    in: [{ name: 'source', type: 'mono', label: 'mask', default: 'vec4f(0.0)', help: 'the area: above the threshold is inside' }],
    types: { hover: 'value', down: 'value', click: 'value' },
    params: {
      threshold: { v: 0.5, min: 0.01, max: 1, help: 'how much of the area counts as inside' },
      wait: { wakes: true, late: true, v: 0, min: 0, max: 600, soft: [0, 10], help: 'seconds after a click in which a new one does not count, so what a click starts can play to its end' },
    },
    state: {
      ...MEMO,
      // x: the time of the last click in the area, y: when the pointer went down last, z: 1 once it has started,
      // w: 1 once a click has counted (for "wait")
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let hit: bool = ${c.in('source', 'U.pointer')}.x > ${c.u('threshold')} && U.pointerOn > 0.5;
  let fresh: bool = s.z > 0.5 && U.pressAt != s.y;
` + (c.has('wait') ? `  let counts: bool = fresh && hit && (s.w < 0.5 || U.time - s.x >= ${c.u('wait')});
  return vec4f(select(s.x, U.time, counts), U.pressAt, 1.0, select(s.w, 1.0, counts));` : `  return vec4f(select(s.x, U.time, fresh && hit), U.pressAt, 1.0, 0.0);`),
    },
    out: {
      hover: (c) => `  return vec4f(select(0.0, 1.0, ${c.in('source', 'U.pointer')}.x > ${c.u('threshold')} && U.pointerOn > 0.5));`,
      down: (c) => `  return vec4f(select(0.0, 1.0, ${c.in('source', 'U.pointer')}.x > ${c.u('threshold')} && U.pointerOn > 0.5 && U.pointerDown > 0.5));`,
      click: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  return vec4f(select(${UNREACHED}, U.time - s.x, s.x >= 0.0));`,
    },
  },

  // A button as one node: what a Hotspot, a Toggle and two Follows make of a pointer over an area.
  // It has no kernel of its own: it is the small nodes inside it (dive in to change them).
  button: {
    moves: true,
    group: 'Input', title: 'Button', also: ['Press', 'Hover', 'Switch', 'Click area', 'Hotspot', 'Hit', 'Area'],
    help: 'An area that feels the pointer, as a button. Wire a Shape (or the letters of a Text) into "area". "hover" glides from 0 to 1 while the pointer is over it, "on" flips with every click and swings there like a spring, ' +
      '"down" is 1 while it is pressed and "click" is the seconds since the last click (wire that into a Counter or an Event Out). Dive in to see the small nodes it is made of. With "mode: plain" it only feels: nothing glides or swings, "hover" is 0 or 1, and "on" gives nothing.',
    in: [{ name: 'area', type: 'mono', label: 'mask', default: 'vec4f(0.0)', help: 'the area: a Shape, the letters of a Text' }],
    types: { hover: 'value', down: 'value', click: 'value', on: 'value' },
    params: {
      mode: { v: 'button', choice: ['button', 'plain'], fixed: true, help: '"button" glides and remembers whether it is on; "plain" only says what the pointer does, for when you build the rest yourself' },
      threshold: { show: { mode: ['plain'] }, v: 0.5, min: 0.01, max: 1, help: 'for "plain": how much of the area counts as inside' },
      wait: { show: { mode: ['plain'] }, wakes: true, late: true, v: 0, min: 0, max: 600, soft: [0, 10], help: 'for "plain": seconds after a click in which a new one does not count, so what a click starts can play to its end' },
      ...Object.fromEntries(Object.entries(BUTTON).map(([k, p]) => [k, { show: { mode: ['button'] }, ...p }])),
    },
    out: { hover: () => '  return vec4f(0.0);', down: () => '  return vec4f(0.0);', click: () => '  return vec4f(0.0);', on: () => '  return vec4f(0.0);' },
    inside: {
      nodes: {
        in: { type: 'subin', x: 40, y: 120, ports: [{ name: 'area', help: 'the area: a Shape, the letters of a Text' }], knobs: BUTTON_KNOBS },
        hot: { type: 'hotspot', x: 300, y: 20 },
        glide: { type: 'follow', x: 560, y: 20, params: { mode: 'smooth', time: 0.25 }, ports: ['time'] },
        flip: { type: 'toggle', x: 560, y: 190 },
        spring: { type: 'follow', x: 820, y: 190, params: { mode: 'spring', time: 0.35, bounce: 0.6 }, ports: ['time', 'bounce'] },
        out: { type: 'subout', x: 1100, y: 110, ports: [{ name: 'hover' }, { name: 'down' }, { name: 'click' }, { name: 'on' }] },
      },
      wires: [
        { from: ['in', 'area'], to: ['hot', 'source'] },
        { from: ['hot', 'hover'], to: ['glide', 'source'] }, { from: ['in', 'glide'], to: ['glide', 'p:time'] },
        { from: ['hot', 'click'], to: ['flip', 'event'] }, { from: ['flip', 'out'], to: ['spring', 'source'] },
        { from: ['in', 'spring'], to: ['spring', 'p:time'] }, { from: ['in', 'bounce'], to: ['spring', 'p:bounce'] },
        { from: ['glide', 'out'], to: ['out', 'hover'] }, { from: ['hot', 'down'], to: ['out', 'down'] },
        { from: ['hot', 'click'], to: ['out', 'click'] }, { from: ['spring', 'out'], to: ['out', 'on'] },
      ],
    },
  },
  // Buttons on points: one node feels the pointer on every point of a pattern. Its memory is a grid of
  // 256 x 2 cells. Row 0 holds a cell per button (x: hover as it glides, y: on as 0 or 1, z: on as it
  // swings, w: how fast that moves). Row 1 is the node as a whole (x: the button that was chosen,
  // y: when the pointer went down last, z: 1 once it has started, w: the time of the last click on a button).
  pointbuttons: {
    moves: true, counts: 'points',
    group: 'Input', title: 'Point Buttons', also: ['Button', 'Buttons', 'Menu', 'Copy to Points', 'Hover', 'Click', 'Select', 'Radio', 'Tabs'],
    help: 'Makes a button of every point: one node for three buttons or thirty. Wire a Point Pattern into "points" and a Shape into "area", and wire the same Shape into the "stamp" of a Render Points (shape "stamp") behind this node: the Shape is then drawn at every point, and that is also where the pointer is felt. ' +
      'Every point gets numbers of its own, by name: "hover" (glides from 0 to 1), "on" (swings to 1 like a spring) and "press" (1 while the button is held down). The knobs under Look use them right here; a Point Style behind this node can do more with them. ' +
      '"chosen" is the number of the button that was clicked last (the first is 0, -1 is none), "click" is the seconds since the last click on any button. Without an "area" a button is a disc of the size of its point. At most 256 buttons.',
    in: [{ name: 'points', type: 'points', help: 'where the buttons are: a Point Pattern' },
      { name: 'area', type: 'mono', label: 'mask', help: 'the shape of one button: the square in the middle of this picture lies on every point, as the "stamp" of Render Points does' }],
    types: { out: 'points', chosen: 'value', click: 'value' },
    params: {
      mode: { v: 'one', choice: ['one', 'each'], help: '"one" is a menu: the button you click is on and the others go off. "each" lets every button flip by itself' },
      trigger: { v: 'click', choice: ['click', 'hover'], help: 'what chooses a button: "click" needs a click, "hover" chooses the button under the pointer as soon as it is there (and keeps it when the pointer leaves). "chosen" and "click" follow it; "click" is then the seconds since the choice changed. Used by mode "one"' },
      start: { v: -1, min: -1, max: 255, step: 1, help: 'the button that is on at the start (the first is 0); -1 is none' },
      reach: { v: 1, min: 0.1, max: 4, help: 'how far around a point the pointer is felt: 1 is the size of the point (give it the "scale" of the Render Points)' },
      threshold: { v: 0.5, min: 0.01, max: 1, help: 'how much of "area" counts as inside' },
      ...BUTTON,
      grow: { tab: 'Look', v: 0.15, min: -1, max: 2, help: 'how much larger a point is under the pointer (0.15 is 15%)' },
      dip: { tab: 'Look', v: 0.1, min: -1, max: 1, help: 'how much smaller it is while it is pressed' },
      swell: { tab: 'Look', v: 0, min: -1, max: 2, help: 'how much larger it is while it is on' },
      colour: { tab: 'Look', v: [1.0, 0.55, 0.25], help: 'the colour of a point that is on' },
      tint: { tab: 'Look', v: 1, min: 0, max: 1, help: 'how much of that colour a point that is on takes' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    },
    names: () => ['hover', 'on', 'press'], lends: ['area'],
    state: {
      prec: 'f32', size: [256, 2],
      step: (c) => {
        const hit = pointHit(c), hover = c.choice('trigger') === 'hover';
        return `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  let first: f32 = floor(${c.u('start')} + 0.5);
  if (c.y > 0) {
    if (g.z < 0.5) { return vec4f(first, U.pressAt, 1.0, -1000000.0); }
    var chosen: f32 = g.x;
    var clicked: f32 = g.w;
    if (${hover ? 'true' : 'U.pressAt != g.y'}) {
      // A click (or, with trigger "hover", the pointer being there): the last point under the pointer wins, as it is the one drawn on top.
      for (var j: i32 = 0; j < 256; j++) {
        if (${hit}(vec2f(f32(j), 0.0)).x > 0.5) { ${hover ? 'if (chosen != f32(j)) { clicked = U.time; } chosen = f32(j);' : 'chosen = f32(j); clicked = U.time;'} }
      }
    }
    return vec4f(chosen, U.pressAt, 1.0, clicked);
  }
  let s: vec4f = ${c.grid}Raw(c);
  let k: f32 = f32(c.x);
  if (g.z < 0.5) {
    let on0: f32 = select(0.0, 1.0, abs(k - first) < 0.5);
    return vec4f(0.0, on0, on0, 0.0);
  }
  let over: f32 = ${hit}(vec2f(k, 0.0)).x;
  let hov: f32 = mix(over, s.x, exp(-3.0 * U.dt / max(${c.u('glide')}, 0.05)));
` + (c.choice('mode') === 'each'
          ? '  let want: f32 = select(s.y, 1.0 - s.y, U.pressAt != g.y && over > 0.5);\n'
          : '  let want: f32 = select(0.0, 1.0, abs(g.x - k) < 0.5);\n') + `  let w: f32 = 4.0 / max(${c.u('spring')}, 0.05);
  let z: f32 = 1.0 - 0.92 * clamp(${c.u('bounce')}, 0.0, 1.0);
  let v: f32 = s.w + (w * w * (want - s.z) - 2.0 * z * w * s.w) * U.dt;
  return vec4f(hov, want, s.z + v * U.dt, v);`;
      },
    },
    out: {
      out: (c) => `  var q: Point = ${c.pts('points')}(i);
  if (i >= 256u) { return q; }
  let s: vec4f = ${c.grid}Raw(vec2i(i32(i), 0));
  let held: f32 = ${pointHit(c)}(vec2f(f32(i), 0.0)).x * U.pointerDown;
  q.size = q.size * max(1.0 + ${c.u('grow')} * s.x - ${c.u('dip')} * held + ${c.u('swell')} * s.z, 0.0);
  q.col = mix(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(s.z, 0.0, 1.0) * ${c.u('tint')});
  q.${c.slot('hover')} = s.x;
  q.${c.slot('on')} = s.z;
  q.${c.slot('press')} = held;
  return q;`,
      chosen: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  return vec4f(select(floor(${c.u('start')} + 0.5), g.x, g.z > 0.5));`,
      click: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  return vec4f(select(${UNREACHED}, U.time - g.w, g.z > 0.5 && g.w > -100000.0));`,
    },
  },
  // The style of the project on its way to one of its modes. The runtime works it out (modes.js).
  stylemode: {
    moves: true,
    group: 'Utility', title: 'Style Mode', also: ['Theme', 'Day and night', 'Dark mode', 'Light mode', 'Tokens'],
    help: 'Takes everything that follows the style of the project to one of its modes, such as day or night: 0 is the style as it is, 1 is that mode, and in between it is on its way. ' +
      'Put keys on "amount", or wire a Menu, a Director, a Value or a Page In into it. It needs no wire to the picture, and works in the comps this one shows as well. Modes are made in the panel Style.',
    in: [],
    params: {
      mode: { v: '', text: true, modes: true, fixed: true, wire: false, port: false, help: 'the mode of the style it goes to' },
      amount: { v: 1, min: 0, max: 1, port: true, help: 'how far it is: 0 is the style as it is, 1 is the mode' },
      follow: { v: 'slider', choice: ['slider', 'dark device'], fixed: true, wire: false, help: '"dark device" is 1 when the computer or phone of the visitor is set to dark, and 0 when not; "amount" is then not used' },
      glide: { v: 0.7, min: 0, max: 10, soft: [0, 3], wire: false, help: 'the seconds it takes to get there when a wire or the device says so. The slider and its keys set their own pace' },
      now: { v: 0, hidden: true }, // filled in by the runtime
    },
    types: { out: 'value' },
    out: { out: (c) => `  return vec4f(${c.u('now')} + 0.0 * (${c.u('amount')} + ${c.u('glide')}));` },
  },
  // A list of choices with real links under it (menu.js). What is open and chosen is worked out by the runtime at every
  // step; the kernels read it as numbers. The words are elements of the page.
  menu: {
    moves: true,
    group: 'Input', title: 'Menu', also: ['Navigation', 'Nav', 'Navbar', 'Bar', 'Dropdown', 'Links', 'Tabs', 'Hamburger', 'Mega menu', 'Website', 'Kiosk'],
    help: 'A menu: a list of choices, some with choices folded in under them. It is on the page by itself, as a bar or a column, with real links, so Tab, Enter, Escape and a screen reader work. ' +
      'Every choice says where it goes: to a scene (wire "scene" into the "pick" of a Scenes), to an address, or nowhere, and then only its number changes. ' +
      'For a menu of your own look every choice is a point as well, with the numbers "hover", "open" (1 when it is folded out) and "on" (1 when it is chosen), which glide: a Point Style, an Adjust or a Render Points behind it does what you like with them. ' +
      'Points in "places" say where the choices stand, such as a circle of a Point Pattern: with as many points as choices each has its own, with fewer they are for the heads. In a Director "scene" is the state a choice goes to: a cue is "any > smoke when a = 1".',
    asks: ['places'], asksMaybe: true,
    in: [{ name: 'places', type: 'points', aside: true, help: 'where the choices stand: a Point Pattern, a Layout, a Table or a Curves to Points. Without it the menu is a bar or a column' }],
    types: { out: 'points', mask: { type: 'mono', label: 'mask' }, scene: 'value', chosen: 'value', opened: 'value', click: 'value' },
    params: {
      items: { tab: 'Choices', v: 'Home\nWork\n  Smoke\n  Water\n  Light\nAbout', text: true, lines: true, asset: true, menu: true, wire: false, help: 'one choice a line; what stands further in is folded in under the line above it. Behind " > " stands where it goes: "Smoke > scene 1", "Shop > https://…", or nothing' },
      start: { tab: 'Choices', v: 0, min: -1, max: 31, step: 1, fixed: true, inlist: true, wire: false, port: false, help: 'the choice that is chosen at the start: the first is 0, and those that are folded in count too. -1 is none' },
      after: { tab: 'Choices', label: 'after a choice', v: 'close', choice: ['close', 'stay open'], dom: true, help: 'what a folded out list does when something in it is chosen' },
      direction: { tab: 'Look', v: 'row', choice: ['row', 'column'], dom: true, help: 'the heads beside each other, or below each other. Not used with points in "places"' },
      font: { tab: 'Type', v: 'system-ui, sans-serif', text: true, dom: true, help: 'a font family as in CSS, for example Georgia, serif' },
      file: { tab: 'Type', v: '', text: true, dom: true, file: '.woff2,.woff,.ttf,.otf', help: 'a font of your own: choose a file and it travels inside the project, or give its address. Only use a font you may put on the web' },
      size: { tab: 'Type', v: 2.6, min: 1, max: 40, soft: [1, 12], dom: true, help: 'height of the letters, in % of the canvas height' },
      weight: { tab: 'Type', v: 600, min: 100, max: 900, dom: true, help: '100 is thin, 400 normal, 900 black (when the font has it)' },
      stretch: { tab: 'Type', v: 'normal', choice: Object.keys(STRETCH), dom: true, help: 'how wide the letters are, from 50% to 200% (when the font has it)' },
      tracking: { tab: 'Type', v: 0, min: -0.1, max: 1, dom: true, help: 'space between the letters, in em' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas width' },
      y: { tab: 'Place', v: 7, min: 0, max: 100, dom: true, help: 'in % of the canvas height' },
      align: { tab: 'Place', v: 'center', choice: ['left', 'center', 'right'], dom: true, help: 'which side of the menu stands at x' },
      width: { tab: 'Place', v: 92, min: 5, max: 100, dom: true, help: 'the widest a bar gets, in % of the canvas width: what does not fit goes to a second line' },
      gap: { tab: 'Place', v: 2, min: 0, max: 30, soft: [0, 10], dom: true, help: 'the space between two heads, in % of the shorter side of the canvas' },
      ...inBlock({}, true),
      colour: { tab: 'Look', v: [0.9, 0.91, 0.925], dom: true, help: 'of the words' },
      accent: { tab: 'Look', label: 'chosen colour', v: [0.867, 1, 0.459], dom: true, help: 'of the choice that is chosen, and halfway there under the pointer' },
      ground: { tab: 'Look', v: [0.098, 0.11, 0.129], dom: true, help: 'the colour behind what is folded out' },
      solid: { tab: 'Look', v: 0.92, min: 0, max: 1, dom: true, help: 'how much of that ground there is: at 0 only the words are left' },
      line: { tab: 'Look', v: [0.169, 0.184, 0.216], dom: true, help: 'the colour of the line around that ground' },
      thick: { tab: 'Look', v: 0, min: 0, max: 20, soft: [0, 6], dom: true, help: 'how thick that line is, in pixels. 0 is no line' },
      corners: { tab: 'Look', v: 7, min: 0, max: 60, soft: [0, 30], dom: true, help: 'how round the corners of that ground are, in pixels' },
      glide: { tab: 'Look', v: 0.25, min: 0, max: 5, soft: [0, 1.5], dom: true, help: 'the seconds "hover", "open" and "on" take to get there, on the page and as numbers' },
      show: { tab: 'Look', v: 1, min: 0, max: 1, dom: true, help: 'how visible the words themselves are. At 0 your own drawing is left, and the links still work' },
      ...MENU_PARAMS, // filled in by the runtime
    },
    count: (get) => Math.max(1, menuItems(get('items')).length),
    names: () => ['hover', 'open', 'on'],
    out: { ...MENU_OUT, click: (c) => `  return vec4f(select(${UNREACHED}, max(U.time - ${c.u('at')}, 0.0), ${c.u('at')} > -100000.0));` },
  },
  eventout: {
    event: true,
    group: 'Page', title: 'Event Out', also: ['Dispatch', 'Emit', 'Notify', 'Navigate', 'Message'],
    help: 'Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name, count, value } in its detail, ' +
      'for a kiosk that has to navigate or a page that listens. It also gives the number of times it fired. It looks a few times per second.',
    in: [{ name: 'source', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level' }],
    types: { out: 'value' },
    params: {
      name: { v: 'event', text: true, asset: true, help: 'the name the page hears it by' },
      mode: { v: 'event', choice: ['event', 'level'] },
    },
    // x: how many times it fired, y: what came in one step ago, z: 1 once it has started
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(0.0, e, 1.0, 0.0); }
  return vec4f(s.x + select(0.0, 1.0, ${fires(c, 'e', 's.y')}), e, 1.0, 0.0);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },

  // The other way round: a number the page gives. input.js keeps what came in, the runtime fills the hidden numbers.
  pagein: {
    moves: true,
    group: 'Page', title: 'Page In', also: ['Receive', 'Message', 'Input', 'Set from outside', 'Remote', 'Navigate'],
    help: 'A number that the page gives, the counterpart of Event Out: an HTML menu, the back button of the browser or the buttons of a kiosk. The page says bbopsLive.input("scene", 2), or sends the event "bbops-live:input" with { name, value }, and every Page In with that name gives 2. ' +
      'Wire it into the "pick" of a Scenes and the page chooses the scene. "age" is the seconds since the page gave something, as the "click" of a Pointer. ' +
      'The page can give words too, for a Text with {name}, and a Text people type in gives them itself: "length" is how many letters there are.',
    in: [],
    types: { out: 'value', age: 'value', length: 'value' }, onAsk: ['length'],
    params: {
      name: { v: 'scene', text: true, asset: true, help: 'the name the page uses' },
      value: { v: 0, min: -1000, max: 1000, soft: [0, 10], help: 'what it gives until the page gives something' },
      now: { v: 0, hidden: true }, at: { v: -1000000, hidden: true }, letters: { v: 0, hidden: true, outs: ['length'] },
    },
    out: { length: (c) => `  return vec4f(${c.u('letters')});`, out: (c) => `  return vec4f(U.${c.id}_now);`, age: (c) => `  return vec4f(U.time - U.${c.id}_at);` },
  },

  // A knob, a fader or a key of a MIDI device as a Value. Like a Page In: input.js keeps what came in with the time of the step it
  // came at, the runtime fills the hidden numbers, so a run that gets the same at the same steps is the same run.
  midiin: {
    moves: true,
    group: 'Input', title: 'MIDI In', also: ['MIDI', 'Knob', 'Fader', 'Controller', 'Keyboard', 'Note', 'Launchpad', 'Learn', 'Slider'],
    help: 'One knob, fader, button or key of a MIDI device, from 0 to 1. The browser asks for the MIDI devices the first time a graph with this node runs (Chrome, Edge and Opera can, Safari cannot). ' +
      'Switch "learn" on and move the knob you want: the node takes its number from it and switches learn off. "gate" is 1 while a key is held or a knob is above 0, "age" is the seconds since it last moved. ' +
      'Until something comes in it gives "value", and a render never hears a device: it gives "value" too.',
    uses: ['a knob that sets the glow', 'a key that fires a Scenes', 'a fader for the speed of a flow'],
    in: [],
    types: { out: 'value', gate: 'value', age: 'value' },
    params: {
      kind: { v: 'cc', choice: ['cc', 'note', 'bend', 'touch', 'poly'], help: 'cc: a knob, fader or button. note: a key or pad (it gives how hard it is struck, 0 when it is let go). bend: the pitch wheel, from -1 to 1. touch: the pressure on the keys after they are down (aftertouch). poly: the same for one key, and control says which' },
      control: { v: 1, min: 0, max: 127, soft: [0, 127], step: 1, help: 'which knob or key: its number from 0 to 127' },
      channel: { v: 0, min: 0, max: 16, step: 1, help: '0 hears every channel, 1 to 16 only that one' },
      learn: { v: 'off', choice: ['off', 'on'], help: 'on: the next knob or key you move on a device sets kind, control and channel' },
      value: { v: 0, min: -1, max: 1, help: 'what it gives until the device says something, and in a render' },
      now: { v: 0, hidden: true }, at: { v: -1000000, hidden: true }, letters: { v: 0, hidden: true },
    },
    out: { out: (c) => `  return vec4f(U.${c.id}_now);`, gate: (c) => `  return vec4f(select(0.0, 1.0, U.${c.id}_now > 0.0001));`, age: (c) => `  return vec4f(U.time - U.${c.id}_at);` },
  },

  // A whole controller: sixteen knobs in a row, the keys, the wheel and the pressure, as one node. The same log as a MIDI In.
  mididevice: {
    moves: true,
    group: 'Input', title: 'MIDI Device', also: ['MIDI', 'Controller', 'Keyboard', 'Knobs', 'Faders', 'Pitch bend', 'Aftertouch', 'Pad', 'Learn'],
    help: 'A whole MIDI controller in one node. "k0" to "k15" are sixteen knobs or faders in a row: k0 is the controller number "first", k1 the next, and so on. "last" is the key that was struck last (0 to 1 over the keyboard), ' +
      '"velocity" is how hard, "gate" is 1 while any key is down, "bend" is the pitch wheel from -1 to 1, "touch" is the pressure on the keys after they are down, and "age" is the seconds since a key was struck. ' +
      'Switch "learn" on and turn one knob: "first" becomes its number. A MIDI In is the same for one control. Nothing comes in without a device, and a render hears none: everything is 0.',
    uses: ['a whole mixing board of knobs for a look', 'a keyboard that plays a scene'],
    in: [],
    types: Object.fromEntries([...Array.from({ length: 16 }, (_, i) => 'k' + i), 'last', 'velocity', 'gate', 'bend', 'touch', 'age'].map((k) => [k, 'value'])),
    params: {
      first: { v: 1, min: 0, max: 127, soft: [0, 112], step: 1, help: 'the controller number of k0; the other fifteen follow it' },
      channel: { v: 0, min: 0, max: 16, step: 1, help: '0 hears every channel, 1 to 16 only that one' },
      learn: { v: 'off', choice: ['off', 'on'], help: 'on: the next knob you turn sets "first" (and the channel)' },
      ...Object.fromEntries(['last', 'velocity', 'gate', 'bend', 'touch', 'age', ...Array.from({ length: 16 }, (_, i) => 'k' + i)].map((k) => [k, { v: 0, hidden: true }])), at: { v: -1000000, hidden: true },
    },
    out: {
      ...Object.fromEntries([...Array.from({ length: 16 }, (_, i) => 'k' + i), 'last', 'velocity', 'bend', 'touch'].map((k) => [k, (c) => `  return vec4f(U.${c.id}_${k});`])),
      gate: (c) => `  return vec4f(select(0.0, 1.0, U.${c.id}_gate > 0.5));`, age: (c) => `  return vec4f(U.time - U.${c.id}_at);`,
    },
  },

  // -------------------------------------------------------------- generate
  shape: {
    version: 2, // 1: every edge was 1 CSS pixel wide, 2 or 3 pixels of a sharp screen (migrate() gives it "edges: soft")
    group: 'Generate', title: 'Shape', also: ['Polygon', 'Star', 'Cross', 'Gear', 'Triangle', 'Hexagon'], gizmo: { kind: 'box' },
    help: 'A circle, box, ring, line, polygon, star, cross or gear on the canvas. "out" is the shape itself (1 inside), "distance" is how far every place is from its edge, in pixels, negative inside, "curves" is the same shape as a line, for the Curves nodes. ' +
      'Place and size are parts of the canvas, so it keeps its proportions on every screen.',
    in: [{ name: 'pos', type: 'vector', help: 'where the middle is, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y' }],
    params: {
      shape: { tab: 'Shape', v: 'circle', choice: [...Object.keys(SHAPES), ...Object.keys(CORNERS)], help: 'which shape. "polygon", "star" and "gear" have as many corners, points or teeth as "points" says' },
      points: { when: { shape: ['polygon', 'star', 'gear'] }, port: true, tab: 'Shape', v: 6, min: 3, max: 64, soft: [3, 24], step: 1, help: 'how many corners, points or teeth: 3 is a triangle, 6 a hexagon' },
      depth: { when: { shape: ['star', 'cross', 'gear'] }, port: true, tab: 'Shape', v: 0.5, min: 0, max: 1, help: 'how deep it is cut in: high gives a thin star, thin arms or long teeth' },
      hole: { when: { shape: ['gear'] }, port: true, tab: 'Shape', v: 0.4, min: 0, max: 0.95, help: 'how large the hole in the middle of a gear is' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 40, min: 0, max: 200, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 40, min: 0, max: 200, help: 'in % of the canvas height' },
      turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'degrees' },
      ...inBlock(),
      fit: { placed: true, v: 'size', choice: ['size', 'fill'], fixed: true, tab: 'Place', help: '"size" uses width and height, in % of the height of the mask. "fill" is as large as the mask, a panel behind what stands in it' },
      round: { show: { shape: ['box', 'polygon', 'star', 'cross'] }, tab: 'Shape', v: 0, min: 0, max: 1, help: 'rounds the corners' },
      line: { show: { shape: ['ring', 'line'] }, tab: 'Shape', v: 12, min: 0.5, max: 200, help: 'thickness of a ring or line, in pixels' },
      edge: { tab: 'Shape', v: 1, min: 0.5, max: 200, help: 'softness of the edge, in pixels: 1 is as sharp as the screen, also after a Transform that makes it larger' },
      edges: EDGES,
    },
    types: { out: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' }, curves: 'curves' },
    out: {
      // A ring and a line are drawn as a box filter, with an edge never sharper than a pixel of the picture (also on a canvas
      // shown smaller than its format): thinner than a pixel they get fainter instead of breaking up. (Filled shapes as before.)
      out: (c) => {
        if (c.choice('edges') !== 'soft') {
          c.lib('pixeledge');
          const w = `pixelEdge(d) + max(${c.u('edge')} - 1.0, 0.0)`;
          if (!['ring', 'line'].includes(c.choice('shape'))) return `  let d: f32 = ${shapeDistance(c)}(p);\n  return vec4f(clamp(0.5 - d / ${w}, 0.0, 1.0));`;
          c.lib('cover');
          return `  let d: f32 = ${shapeDistance(c)}(p);\n  return vec4f(lineCover(d, max(${c.u('line')}, 0.0) * 0.5, ${w}));`;
        }
        if (!['ring', 'line'].includes(c.choice('shape'))) return `  return vec4f(1.0 - smoothstep(-0.5, 0.5, ${shapeDistance(c)}(p) / max(${c.u('edge')}, 0.5)));`;
        c.lib('cover');
        return `  return vec4f(lineCover(${shapeDistance(c)}(p), max(${c.u('line')}, 0.0) * 0.5, max(max(${c.u('edge')}, 0.5), U.cell * pixelCells())));`;
      },
      distance: (c) => `  return vec4f(${shapeDistance(c)}(p));`,
      curves: () => '  return vec4f(0.0);', // never asked for by a kernel: see ../curves/nodes.js
    },
    curves: { curves: shapeCurves },
  },
  box: {
    version: 2, // 1: its edge was 1 CSS pixel wide (migrate() gives it "edges: soft")
    group: 'Generate', title: 'Box', also: ['Panel', 'Card', 'Button', 'Rectangle', 'Frame', 'Border', 'Background'], gizmo: { kind: 'box' },
    help: 'A filled rectangle with a line around it and round corners: a panel, a card or a button behind a text. In a block of a Layout it fills that block. ' +
      'It can follow a box of the style of the project, so all your panels change together. "out" is the picture (blend it over what lies behind), "mask" is 1 inside and "distance" is how far every place is from its edge, in pixels, negative inside.',
    params: {
      fill: { tab: 'Look', v: [0.098, 0.11, 0.129], help: 'its colour' },
      solid: { tab: 'Look', v: 1, min: 0, max: 1, help: 'how much of that colour there is: 0 leaves only the line' },
      line: { tab: 'Look', v: [0.169, 0.184, 0.216], help: 'the colour of the line around it' },
      thick: { tab: 'Look', v: 1, min: 0, max: 100, soft: [0, 12], help: 'how thick that line is, in pixels, inside the edge. 0 is no line' },
      corners: { tab: 'Look', v: 12, min: 0, max: 1000, soft: [0, 60], help: 'how round the corners are, in pixels' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 60, min: 0, max: 200, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 40, min: 0, max: 200, help: 'in % of the canvas height' },
      ...inBlock(),
      fit: { placed: true, v: 'fill', choice: ['fill', 'size'], fixed: true, tab: 'Place', help: '"fill" is as large as the block. "size" uses width and height, in % of the height of the block' },
      edges: EDGES,
    },
    types: { out: 'color', mask: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' } },
    out: {
      out: (c) => (c.choice('edges') !== 'soft' ? (c.lib('pixeledge'), `  let d: f32 = ${boxDistance(c)}(p);
  let w: f32 = pixelEdge(d);
  let border: f32 = clamp(0.5 + (d + ${c.u('thick')}) / w, 0.0, 1.0) * min(${c.u('thick')} / w, 1.0);
  return mix(vec4f(${c.u('fill')}, 1.0) * ${c.u('solid')}, vec4f(${c.u('line')}, 1.0), border) * clamp(0.5 - d / w, 0.0, 1.0);`) : `  let d: f32 = ${boxDistance(c)}(p);
  let border: f32 = smoothstep(-0.5, 0.5, d + ${c.u('thick')}) * min(${c.u('thick')}, 1.0);
  return mix(vec4f(${c.u('fill')}, 1.0) * ${c.u('solid')}, vec4f(${c.u('line')}, 1.0), border) * (1.0 - smoothstep(-0.5, 0.5, d));`),
      mask: (c) => (c.choice('edges') !== 'soft' ? (c.lib('pixeledge'), `  let d: f32 = ${boxDistance(c)}(p);\n  return vec4f(clamp(0.5 - d / pixelEdge(d), 0.0, 1.0));`) : `  return vec4f(1.0 - smoothstep(-0.5, 0.5, ${boxDistance(c)}(p)));`),
      distance: (c) => `  return vec4f(${boxDistance(c)}(p));`,
    },
  },
  text: {
    version: 2, // 1: the letters a kernel draws were a picture at one texel per CSS pixel, soft at their edge (migrate() gives it "edges: soft")
    group: 'Generate', title: 'Text', also: ['Label', 'Title', 'Text Field', 'Input', 'Form', 'Type in', 'HTML'], gizmo: { kind: 'text' },
    fresh: { font: HOUSE.font, colour: HOUSE.ink }, // ink: a new project has the light ground of the house (ground.js)
    help: 'Real text on the canvas: drawn by the browser, so sharp at every size. "out" is the shape of its letters, to build effects on; "ink" is the same letters in the colour of the text, clear around them. ' +
      'The real letters lie on top of the picture as long as their shape reaches it in place. When every way to the picture goes through a node that moves or smears it (a Blur, a Warp, a Trail), ' +
      'the letters are left to the picture, so the effect is what you see. "letters" overrules that. A graph can hold three Text nodes for now, and more that only give points. ' +
      '"points" gives one point in the middle of every letter (or word, or line: see "per"), in reading order, with half the font size as its size and the colour of the text. Every node for points works on them. ' +
      'Beside each point stand "word" and "line" (which one it is in, the first is 0), "place" (0 for the first letter of its line, 1 for the last, counted in letters) and "advance" (its width in pixels): a Point Style or an Adjust node reads them by name. In a block, set "number" of the Points Begin to "as source". ' +
      'A text can have holes: with a number wired into "a", {a} is that number, {a:0.0} has one digit behind the point, {a:mm:ss} is a time and {a: home | smoke | water} picks a word by it. {name} is what the page gives under that name, {name=guest} says guest until then. ' +
      'With the points of a Table (or others that are known before the picture is made) in "data", the text is written once for every one of them, on its place, and the words between { } are filled in: {label}, {value}, or any column by its name. ' +
      '{value:1} has one digit behind the point. When something reads "points", those texts are the lines of this Text instead, one for each row: with "per" on line a Render Type puts them wherever you like.',
    asks: ['data'], asksMaybe: true,
    in: [{ name: 'data', type: 'points', aside: true, help: 'writes the text once for each of these points, with what they hold filled in: those of a Table, a Layout, a Point Pattern or a Curves to Points' },
      ...SAYS.map((name) => ({ name, type: 'value', help: `a number the text writes where it says {${name}}` }))],
    grow: { names: SAYS, min: 1 },
    params: {
      text: { tab: 'Text', v: 'Type', text: true, lines: true, dom: true },
      field: { tab: 'Data', v: '', text: true, dom: true, help: 'a name makes this a field that visitors can type in, such as name. What they type then stands here, and a Text with {name} says it too, everywhere; a Page In with that name knows when, and how long it is. Until somebody types it shows its own text. Enter is done, Shift+Enter a new line. In the studio switch on Play (M) first' },
      font: { tab: 'Text', v: 'system-ui, sans-serif', text: true, dom: true, help: 'a font family as in CSS, for example Georgia, serif' },
      file: { tab: 'Text', v: '', text: true, dom: true, file: '.woff2,.woff,.ttf,.otf', help: 'a font of your own: choose a file (WOFF2, WOFF, TTF or OTF) and it travels inside the project, or give its address. "font" is used for what it does not have. Only use a font you may put on the web' },
      fit: { tab: 'Type', v: 'off', choice: ['off', 'width', 'box'], dom: true, help: 'lets the text find its own size, on every screen: "width" makes the longest line as wide as "width" says, "box" makes the text as large as fits in "width" by "height". "off" uses "size"' },
      size: { show: { fit: ['off'] }, tab: 'Type', v: 18, min: 1, max: 80, dom: true, help: 'height of the letters, in % of the canvas height' },
      weight: { tab: 'Type', v: 700, min: 100, max: 900, dom: true, help: '100 is thin, 400 normal, 900 black (when the font has it)' },
      stretch: { tab: 'Type', v: 'normal', choice: Object.keys(STRETCH), dom: true, help: 'how wide the letters are, from 50% to 200% (when the font has it)' },
      tracking: { tab: 'Type', v: 0, min: -0.1, max: 1, dom: true, help: 'space between the letters, in em' },
      leading: { tab: 'Type', v: 1.05, min: 0.6, max: 2.5, dom: true, help: 'height of a line' },
      align: { tab: 'Type', v: 'center', choice: ['left', 'center', 'right'], dom: true },
      per: { tab: 'Points', v: 'letter', choice: ['letter', 'word', 'line'], dom: true, fixed: true, help: 'for "points": one point for every letter, word or line. Spaces get none. Scripts with joined letters, such as Arabic, always go per word' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas height' },
      width: { tab: 'Place', v: 90, min: 5, max: 100, dom: true, help: 'the widest a line gets, in % of the canvas width' },
      height: { show: { fit: ['box'] }, tab: 'Place', v: 80, min: 5, max: 100, dom: true, help: 'for "box": how high the text may get, in % of the canvas height' },
      ...inBlock({}, true),
      shiftX: { needs: 'data', tab: 'Data', label: 'shift x', v: 0, min: -20, max: 20, soft: [-3, 3], dom: true, help: 'how far each text stands to the right of its point, in times the size of its letters' },
      shiftY: { needs: 'data', tab: 'Data', label: 'shift y', v: 0, min: -20, max: 20, soft: [-3, 3], dom: true, help: 'how far each text stands below its point, in times the size of its letters. Below 0 is above it' },
      side: { needs: 'data', tab: 'Data', label: 'stands', v: 'on the point', choice: ['on the point', 'above its box', 'below its box', 'in its corner'], dom: true, help: 'for points with a size, such as those of a Blob Tracker or a Layout: where the text stands against the box. The last three begin at its left edge' },
      rows: { needs: 'data', tab: 'Data', v: 'all', choice: ['all', 'one'], dom: true, help: 'all: the text once for every point, at its place. one: only for the row that "row" says, at the place of this Text itself' },
      row: { needs: 'data', show: { rows: ['one'] }, tab: 'Data', v: 0, min: 0, max: 4095, soft: [0, 20], dom: true, says: true, help: 'which row: 0 is the first, and after the last one it starts again. Wire a Counter in for the next one at every click' },
      lay: { needs: 'data', tab: 'Data', label: 'points', v: 'as lines', choice: ['as lines', 'on their points'], fixed: true, help: 'for "points" of a Text with data. as lines: the texts are the lines of one text, for a Render Type that puts them on other points. on their points: every letter stands where you see it in its label, so the letters can fly off by themselves' },
      update: { needs: ['data', ...SAYS], tab: 'Data', v: 10, min: 0, max: 60, dom: true, help: 'how many times a second numbers that change are written again: faster than about 10 nobody can read them. 0 is every step. Their places always follow every step' },
      card: { needs: 'data', tab: 'Card', v: 'off', choice: ['off', 'on'], dom: true, fixed: true, help: 'on: every row is a card of its own, with a picture, its text and a link, instead of a line. Its points are then one for every card, so a Render Type carries whole cards over a swarm. The first line of the text is the title' },
      picture: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: '', code: true, line: true, dom: true, help: 'the column that holds the address of the picture of a card, such as pic. Empty: no picture' },
      link: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: '', code: true, line: true, dom: true, help: 'the column that holds where a card goes when it is clicked: an address of this site, or http(s). Empty: no link' },
      band: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: '', code: true, line: true, dom: true, help: 'the column of colours (such as #85C4A8) for the band at the top of a card. Empty: no band' },
      fill: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: [1.0, 1.0, 1.0], dom: true, help: 'the colour of a card' },
      cardwidth: { needs: 'data', show: { card: ['on'] }, tab: 'Card', label: 'card width', v: 8, min: 1, max: 40, soft: [2, 20], dom: true, help: 'how wide a card is, in times the size of its letters' },
      foot: { needs: 'data', tab: 'Data', v: '', text: true, dom: true, help: 'a second text for every point of a Table, where it stands on the axis, such as {label}. It shifts the other way' },
      colour: { tab: 'Look', v: [1.0, 1.0, 1.0], dom: true, help: 'of the text itself' },
      show: { tab: 'Look', v: 1, min: 0, max: 1, dom: true, help: 'how visible the text itself is; at 0 only its shape is left for the graph' },
      letters: { tab: 'Look', v: 'auto', choice: ['auto', 'always', 'never'], dom: true, help: 'the real letters on top: "auto" hides them when an effect changes their shape' },
      n: { v: -1, max: 65536, hidden: true, asked: true }, // how many points there are now, filled in by the runtime
      edges: { ...EDGES, help: 'how sharp the letters are where an effect draws them: as sharp as the screen at any size (kept as distances), or as a picture of one texel per CSS pixel as in a graph made before' },
    },
    types: { out: { type: 'mono', label: 'mask' }, ink: 'color', points: 'points' },
    count: (get) => (get('n') >= 0 ? get('n') : countPieces(get('text'), get('per'))),
    letters: { beside: (c) => {
      const g = c.letters();
      return `  if (i >= u32(max(${c.u('n')}, 0.0) + 0.5)) { return vec4f(0.0); }
  return ${g}Raw(vec2i(i32(i % 256u), i32(i / 256u) * 3 + 2));`;
    }, place: (c) => `  return ${c.letters()}Raw(vec2i(i32(i % 256u), i32(i / 256u) * 3));` },
    out: { out: (c) => { c.read('text'); return `  return vec4f(textAt(p).${c.channel()});`; },
      // The letters in the colour of the text, clear around them: to lay over a picture with a Blend, or to put under a Water Surface.
      // (The colour lives on the page, and in the kernels too while this output is read: compile.js inKernel.)
      // (A small picture of a node that nothing reads has the colour written in.)
      ink: (c) => { c.read('text'); const k = c.choice('colour');
        const col = c.asked('ink') ? c.u('colour') : `vec3f(${(Array.isArray(k) ? k : [1, 1, 1]).map((v) => (+v).toFixed(4)).join(', ')})`;
        return `  let m: f32 = textAt(p).${c.channel()};
  return vec4f(${col} * m, m);`; },
      points: (c) => {
      const g = c.letters();
      c.lib('nopoint');
      return `  if (i >= u32(max(${c.u('n')}, 0.0) + 0.5)) { return noPoint(i); }
  let at: vec2i = vec2i(i32(i % 256u), i32(i / 256u) * 3);
  let q: vec4f = ${g}Raw(at);
  return mkPoint(vec3f(q.xy / U.cell, 0.0), 0.0, vec3f(0.0), 0.0, ${g}Raw(at + vec2i(0, 1)), q.w / U.cell, q.z, 0.0, 0.0);`;
    } },
  },
  image: {
    group: 'Generate', title: 'Image', gizmo: { kind: 'image' },
    help: 'A picture as input: a file you choose, or an address. It keeps its own sharpness, whatever the quality. ' +
      '"cover" fills the canvas, "contain" shows all of it, "stretch" ignores its proportions. "mask" is where the picture is. A graph can hold one Image node for now.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      src: { v: '', text: true, file: 'image/*', asset: true, help: 'the address of a picture, or choose a file' },
      fit: { v: 'cover', choice: ['cover', 'contain', 'stretch'] },
      x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      scale: { v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
      ...inBlock({ tab: undefined }),
      iw: { v: 1, hidden: true }, ih: { v: 1, hidden: true }, // the size of the picture, filled in when it has loaded
    },
    out: {
      out: (c) => `  return ${imagePixelAt(c)}(p);`,
      mask: (c) => `  return vec4f(${imagePixelAt(c)}(p).a);`,
    },
  },
  filmin: {
    group: 'Generate', title: 'Film In', also: ['Video', 'Movie', 'Clip', 'Footage', 'mp4'], gizmo: { kind: 'image' }, film: 'film',
    help: 'A film as input: a file you choose, or an address. Its sound is heard and goes into a render as loud as "volume" says (0: not at all), while the film is in view.  It follows the timeline, so scrubbing shows the picture of that moment and a render takes every picture exactly. ' +
      'A chosen film stays in this browser and is not inside the project file: on another computer you choose it again, or you give it an address. "mask" is where the picture is.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      src: { v: '', text: true, file: 'video/*', asset: true, help: 'the address of a film, or choose a file (mp4 or webm)' },
      start: { v: 0, min: 0, max: 36000, soft: [0, 60], wire: false, help: 'which second of the film plays at the start of the timeline. With keys on it and "speed" at 0 you decide for every moment which second you see' },
      speed: { v: 1, min: -8, max: 8, soft: [0, 4], wire: false, help: '1 is as it was filmed, 0.5 is half as fast, 0 holds it still and below 0 it runs backwards (that one is only smooth in a render)' },
      end: { v: 'loop', fixed: true, choice: ['loop', 'hold'], help: 'after the last picture: start again, or stay on that picture' },
      volume: { v: 0, min: 0, max: 2, soft: [0, 1], wire: false, help: 'how loud the sound of the film is, under the music of an Audio In: 0 is silent, 1 as it was filmed. Only while the film is in view (in a montage: while its clip shows)' },
      ...FILM_PLACE,
    },
    out: { out: (c) => `  return ${filmPixelAt(c)}(p);`, mask: (c) => `  return vec4f(${filmPixelAt(c)}(p).a);` },
  },
  camerain: {
    group: 'Generate', title: 'Camera In', also: ['Webcam', 'Live', 'Video', 'Selfie'], gizmo: { kind: 'image' }, film: 'camera',
    help: 'What the camera of this computer or phone sees, live. The browser asks for permission first; until then, and without a camera, the node gives nothing. The picture stays on this computer. ' +
      'It is live, so it does not scrub, and a render has no camera: use a Film In there. For the camera you look through in 3D, use Camera.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      facing: { v: 'front', fixed: true, choice: ['front', 'back'], help: 'on a phone: the camera that looks at you, or the one at the back' },
      mirror: { v: 'on', choice: ['on', 'off'], help: 'left and right swapped, as in a mirror' },
      size: { v: '720', fixed: true, choice: ['480', '720', '1080'], help: 'how many rows of pixels to ask the camera for; it gives what comes closest' },
      ...FILM_PLACE,
    },
    out: { out: (c) => `  return ${filmPixelAt(c, c.choice('mirror') === 'on')}(p);`, mask: (c) => `  return vec4f(${filmPixelAt(c, c.choice('mirror') === 'on')}(p).a);` },
  },
  gradient: {
    group: 'Generate', title: 'Gradient', gizmo: { kind: 'ramp' },
    hidden: true, // older graphs keep it; a new one is the Ramp node (rampgen)
    help: 'A ramp from 0 to 1: across the canvas ("linear") or outward from a point ("radial").',
    params: {
      mode: { v: 'linear', choice: ['linear', 'radial'] },
      x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      size: { v: 100, min: 1, max: 300, help: 'length of the ramp, in % of the canvas height' },
      turn: { show: { mode: ['linear'] }, v: 0, min: -180, max: 180, help: 'direction of a linear ramp, in degrees' },
    },
    out: { out: (c) => `  let v: vec2f = (p - ${SPOT(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let len: f32 = max(${c.u('size')} * 0.01 * U.view.y, 0.01);
  return vec4f(clamp(${c.choice('mode') === 'radial' ? 'length(q) / len * 2.0' : 'q.x / len + 0.5'}, 0.0, 1.0));` },
  },
  noise: {
    moves: true,
    fresh: { basis: 'simplex' }, // what a Noise made in the editor starts with ("value" shows its lattice); an older graph keeps "value"
    version: 2, // 1: a drift, a seed and "evolve" only counted with a choice "animation" on (migrate() brings it along)
    group: 'Generate', title: 'Noise', also: ['Fractal', 'Fbm', 'Turbulence', 'Clouds', 'Marble', 'Domain warp'],
    help: 'Soft noise between 0 and 1. It is fixed to the document, so it scrolls along with the page. "flow" is a stream that goes around its hills, as a direction (x, y). Everything that moves it is under Motion. It is a sum of layers, each finer than the one before: Layers says how they differ, Warp folds the pattern, Range sets what comes out. ' +
      '"volume" is the same noise at every place in space, as the density of a volume: for a Math or a Remap on a volume, or a Volume Render.',
    in: [
      { name: 'shift', type: 'vector', help: 'moves the noise sideways, in pixels (x, y)' },
      { name: 'time', help: 'what it counts on, in seconds; the clock when nothing is wired in' },
    ],
    types: { out: 'mono', flow: { type: 'vector', label: 'flow' }, volume: 'volume' },
    tabs: { Motion: true, Shape: true, Layers: false, Warp: false, Range: false },
    together: ['seed', 'driftX', 'driftY', 'evolve', 'stretch', 'angle', 'offsetX', 'offsetY', 'contrast', 'balance', 'low', 'high'],
    params: {
      scale: { v: 120, min: 5, max: 800, px: true, help: 'size of the pattern, in pixels (or in % of the canvas height: "unit")' },
      unit: { v: 'pixels', choice: ['pixels', '%'], help: 'what "scale" counts in. "%" is % of the canvas height: the pattern is then as large on every canvas, and it fits a volume, which counts that way too (14 is about 150 pixels on a canvas 1080 high)' },
      speed: { tab: 'Motion', v: 0.2, min: 0, max: 3, help: 'how fast the pattern changes where it is; 0 holds it still' },
      detail: { v: 0.5, min: 0, max: 1, help: 'how much fine structure: how strong every next layer is against the one before it (roughness)' },
      basis: { label: 'noise', tab: 'Shape', v: 'value', choice: ['value', 'perlin', 'simplex', 'worley'], help: 'the noise underneath: "value" is soft blobs (smoothly blended, no lattice lines), "perlin" has more structure and no flat spots, "simplex" is rounder and without a grid in it, "worley" is cells (the distance to the nearest of scattered points)' },
      type: { label: 'fractal', tab: 'Shape', v: 'smooth', choice: ['smooth', 'ridged', 'billow'], help: '"ridged" makes sharp ridges, "billow" sharp valleys (cloud edges)' },
      stretch: { wakes: true, late: true, tab: 'Shape', v: 1, min: 0.1, max: 50, soft: [0.1, 10], help: 'draws the pattern out along "angle": 4 is four times as long (wood, brushed metal, streaks)' },
      angle: { wakes: true, late: true, tab: 'Shape', v: 0, min: -180, max: 180, help: 'turns the pattern around the middle of the canvas, in degrees; with "stretch" the way it is drawn out (0 is sideways, 90 is down)' },
      offsetX: { wakes: true, late: true, tab: 'Shape', v: 0, min: -10000, max: 10000, soft: [-500, 500], px: true, help: 'moves the pattern to the right, in pixels' },
      offsetY: { wakes: true, late: true, tab: 'Shape', v: 0, min: -10000, max: 10000, soft: [-500, 500], px: true, help: 'moves the pattern down, in pixels' },
      layers: { tab: 'Layers', v: '3', choice: upTo(1, 8), count: [1, 8], help: 'how many layers of finer noise are added (octaves); "detail" says how strong each next one is' },
      lacunarity: { show: MORE, tab: 'Layers', late: true, v: 2, min: 1.2, max: 4, help: 'how much finer every next layer is: 2 is twice as fine' },
      terrain: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: 0, max: 1, help: 'where the fine layers show: 0 is everywhere, 1 only on the bright parts, so the dark valleys stay smooth and the tops get rough' },
      layerX: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: -10000, max: 10000, soft: [-300, 300], px: true, help: 'moves every next layer this much further to the right than the one before it, in pixels; with keys or a Drive the layers slide over each other' },
      layerY: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: -10000, max: 10000, soft: [-300, 300], px: true, help: 'the same, downwards' },
      layerturn: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: -180, max: 180, help: 'turns every next layer this much further, in degrees, around the middle of the canvas' },
      layerstretch: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 1, min: 0.1, max: 8, soft: [0.1, 4], help: 'draws every next layer out this much more than the one before it: the coarse shapes stay round and the fine ones become fibres (below 1 they go the other way)' },
      slice: { tab: 'Shape', v: 'off', choice: ['off', 'on'], help: 'the noise fills space, and this picture is one flat cut through it: "on" lets you move that cut with "z"' },
      z: { show: { slice: ['on'] }, tab: 'Shape', late: true, v: 0, min: -4000, max: 4000, soft: [-400, 400], px: true, help: 'for "slice": where the cut is, in pixels towards you. A Point Noise of the type "noise" with the same scale, speed and layers (and here the noise "value") reads the same space' },
      warp: { tab: 'Warp', v: 'off', choice: ['off', 'on'], help: '"on" pushes the places around with noise of its own (domain warp): the pattern swirls and folds' },
      warpby: { show: { warp: ['on'] }, tab: 'Warp', late: true, v: 0.5, min: 0, max: 3, help: 'for the warp: how far places are pushed, in sizes of the pattern' },
      warpsize: { show: { warp: ['on'] }, wakes: true, late: true, tab: 'Warp', v: 0.59, min: 0.1, max: 10, soft: [0.1, 4], help: 'for the warp: how large the folds are, in sizes of the pattern: small is crumpled, large is a slow bend' },
      folds: { show: { warp: ['on'] }, tab: 'Warp', v: '1', choice: upTo(1, 4), count: [1, 4], help: 'for the warp: how often the folded pattern is folded again (marble, smoke, liquid). Each time costs two more noises' },
      seed: { wakes: 'use', v: 0, min: 0, max: 99, help: 'another seed is another pattern; a wire on it makes the pattern jump' },
      driftX: { wakes: 'use', tab: 'Motion', v: 0, min: -500, max: 500, px: true, help: 'the pattern slides sideways, in pixels per second' },
      driftY: { wakes: 'use', tab: 'Motion', v: 0, min: -500, max: 500, px: true, help: 'the pattern slides up or down, in pixels per second' },
      evolve: { show: MORE, label: 'fine speed', wakes: 'use', tab: 'Motion', v: 0, min: 0, max: 3, help: 'how much faster every next, finer layer changes than the one before it (turbulence that develops); 0 is all at the same "speed"' },
      loop: { tab: 'Motion', v: 'off', choice: ['off', 'on'], help: 'comes back to where it began after "period" seconds, without a jump (twice the work)' },
      period: { show: { loop: ['on'] }, tab: 'Motion', v: 4, min: 0.1, max: 60, help: 'for "loop": the seconds of one round' },
      turns: { hidden: true, v: 'all', choice: ['all', 'pattern'], help: 'what "loop" brings back: all of it, or (in a graph from before version 2) the pattern alone, while a drift and the warp go on' },
      contrast: { wakes: true, late: true, tab: 'Range', v: 1, min: 0, max: 20, soft: [0, 5], help: 'around the middle grey: above 1 is harder, below 1 flatter. What goes past black or white is cut off' },
      balance: { wakes: true, late: true, tab: 'Range', v: 0.5, min: 0, max: 1, help: 'more dark or more light, while black and white stay: 0.5 leaves it, lower leaves only the tops, higher only the valleys' },
      low: { wakes: true, late: true, tab: 'Range', v: 0, min: -10, max: 10, soft: [0, 1], help: 'what comes out where the noise is 0; with "low" above "high" it is turned round' },
      high: { wakes: true, late: true, tab: 'Range', v: 1, min: -10, max: 10, soft: [0, 1], help: 'what comes out where the noise is 1' },
    },
    out: {
      out: (c) => `  return vec4f(${noiseAt(c)}(p));`,
      // The slope of the noise turned a quarter, per 100 pixels.
      flow: (c) => `  let e: f32 = max(${noiseSize(c)} * 0.05, 0.5);
  let dx: f32 = ${noiseAt(c)}(p + vec2f(e, 0.0)) - ${noiseAt(c)}(p - vec2f(e, 0.0));
  let dy: f32 = ${noiseAt(c)}(p + vec2f(0.0, e)) - ${noiseAt(c)}(p - vec2f(0.0, e));
  return vec4f(vec2f(dy, -dx) / (2.0 * e * U.cell) * 100.0, 0.0, 0.0);`,
      volume: () => '',
    },
    // The noise fills space ("slice" cuts it): as a volume it is a density, with no surface.
    volume: { density: (c) => `  return vec4f(${noiseAt(c, true)}(p.xy, p.z));` },
  },
  value: {
    group: 'Generate', title: 'Value', also: ['Constant'], help: 'One number, the same everywhere.',
    types: { out: 'value' },
    params: { value: { v: 1, min: 0, max: 10, help: 'the number' } },
    out: { out: (c) => `  return vec4f(${c.u('value')});` },
  },
  colour: {
    group: 'Generate', title: 'Colour', also: ['Constant', 'Color'], help: 'One colour, the same everywhere.',
    fresh: { colour: HOUSE.ground }, // most often a ground: the light one of the house
    types: { out: 'color' },
    params: { colour: { v: [1.0, 0.62, 0.3], help: 'the colour' } },
    out: { out: (c) => `  return vec4f(${c.u('colour')}, 1.0);` },
  },
  time: {
    moves: true,
    group: 'Generate', title: 'Time', also: ['Clock', 'Countdown', 'Time of day', 'Date', 'Timer', 'Seconds'],
    help: 'Seconds since the start. "day" is the time on the wall, in seconds since midnight, and "left" the seconds until a moment: wire one into "a" of a Text and write {a:HH:mm:ss}. Both follow the clock of the computer; a render starts at the time you give, so it can be made again.',
    types: { out: 'value', day: 'value', left: 'value' }, onAsk: ['day', 'left'],
    params: {
      speed: { v: 1, min: 0, max: 10, help: 'how fast it counts' },
      moment: { tab: 'Clock', v: '2027-01-01 00:00', text: true, asset: true, help: 'for "left": the moment it counts down to, as 2027-01-01 00:00. Only a time, as 18:00, is the next time it is that late' },
      starts: { tab: 'Clock', v: '12:00', text: true, asset: true, help: 'for "day" and "left" in a render: the time at its first picture, as 12:00 or 2026-12-31 23:59:50. Without a date it is the day of the moment' },
      dayAt: { outs: ['day'], v: 0, hidden: true }, leftAt: { outs: ['left'], v: 0, hidden: true }, // the same at step 0, filled in by the runtime
    },
    out: {
      out: (c) => `  return vec4f(U.time * ${c.u('speed')});`,
      day: (c) => `  let t: f32 = U.time + ${c.u('dayAt')};\n  return vec4f(t - floor(t / 86400.0) * 86400.0);`,
      left: (c) => `  return vec4f(max(${c.u('leftAt')} - U.time, 0.0));`,
    },
  },
  // Numbers that move by themselves, to shape what drives a parameter. Each
  // counts on the clock, or on what is wired into "time" (a Time, a Follow).
  lfo: {
    moves: true, perPoint: PER_TIME,
    group: 'Generate', title: 'Oscillator', also: ['LFO', 'Wave', 'Sine', 'Triangle', 'Square', 'Saw', 'Cycle'],
    help: 'A number that goes up and down between "min" and "max", again and again. Wire it into a parameter (the dot beside a slider).',
    in: [{ name: 'time', help: 'what it counts on, in seconds; the clock when nothing is wired in' }],
    types: { out: 'value' },
    params: {
      shape: { v: 'sine', choice: ['sine', 'triangle', 'square', 'saw', 'ramp', 'bounce', 'ease'] },
      speed: { v: 0.5, min: 0, max: 10, help: 'rounds per second' },
      min: { v: 0, min: -100, max: 100, help: 'the lowest number it gives' },
      max: { v: 1, min: -100, max: 100, help: 'the highest number it gives' },
      phase: { v: 0, min: 0, max: 1, help: 'where in its round it starts' },
      width: { show: { shape: ['square'] }, v: 0.5, min: 0, max: 1, help: 'for "square": the part of a round it is high' },
    },
    out: { out: (c) => {
      const t = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
      const w = { sine: '0.5 - 0.5 * cos(ph * 6.2831853)', triangle: '1.0 - abs(ph * 2.0 - 1.0)', square: `1.0 - step(${c.u('width')}, ph)`, saw: 'ph',
        ramp: '1.0 - ph', bounce: 'abs(sin(ph * 3.1415927))', ease: 'smoothstep(0.0, 1.0, 1.0 - abs(ph * 2.0 - 1.0))' }[c.choice('shape')] || 'ph';
      return `  let ph: f32 = fract(${t} * ${c.u('speed')} + ${c.u('phase')});
  return vec4f(mix(${c.u('min')}, ${c.u('max')}, ${w}));`;
    } },
  },
  wander: {
    moves: true,
    group: 'Generate', title: 'Wander', also: ['Value Noise', 'Random', 'Noise', 'Drift', 'Jitter'],
    help: 'A number that wanders between "min" and "max" without ever repeating: noise over time. Another "seed" wanders another way.',
    in: [{ name: 'time', help: 'what it counts on, in seconds; the clock when nothing is wired in' }],
    types: { out: 'value' },
    params: {
      speed: { v: 0.5, min: 0, max: 10, help: 'how fast it wanders: turns per second, roughly' },
      min: { v: 0, min: -100, max: 100, help: 'the lowest number it gives' },
      max: { v: 1, min: -100, max: 100, help: 'the highest number it gives' },
      detail: { v: 0.3, min: 0, max: 1, help: 'how much small, faster movement lies on top' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, another way' },
      loop: { v: 'off', choice: ['off', 'on'], help: 'on: after a number of turns it comes back to where it began, without a seam' },
      rounds: { show: { loop: ['on'] }, when: { loop: ['on'] }, port: true, v: 6, min: 1, max: 600, step: 1, help: 'the turns after which it begins again' },
      rest: { v: 'off', choice: ['off', 'on'], help: 'on: it stands still at every new number before it goes to the next: random numbers, one per turn' },
      hold: { show: { rest: ['on'] }, when: { rest: ['on'] }, port: true, v: 0.5, min: 0, max: 1, help: 'the part of a turn that it stands still: 1 jumps from number to number' },
    },
    out: { out: (c) => {
      // Standing still: the turns themselves wait at every whole one. The little extra keeps a jump on its own step.
      const turns = (t) => (c.choice('rest') === 'on' ? `  let y: f32 = ${t} * ${c.u('speed')} + 0.0001;
  let x: f32 = floor(y) + clamp((fract(y) - ${c.u('hold')}) / max(1.0 - ${c.u('hold')}, 0.0001), 0.0, 1.0);
` : `  let x: f32 = ${t} * ${c.u('speed')};
`);
      if (c.choice('loop') === 'on') {
        c.lib('wanderloop');
        return turns(c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time') + `\
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  let d: f32 = clamp(${c.u('detail')}, 0.0, 1.0);
  let n: f32 = max(floor(${c.u('rounds')} + 0.5), 1.0);
  let w: f32 = (wanderLoop(x, s, n) + d * wanderLoop(x * 3.0, s + 101u, n * 3.0)) / (1.0 + d);
  return vec4f(mix(${c.u('min')}, ${c.u('max')}, w));`;
      }
      c.lib('wander');
      const t = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
      return turns(t) + `\
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  let d: f32 = clamp(${c.u('detail')}, 0.0, 1.0);
  let w: f32 = (wander1(x, s) + d * wander1(x * 2.7 + 13.1, s + 101u)) / (1.0 + d);
  return vec4f(mix(${c.u('min')}, ${c.u('max')}, w));`;
    } },
  },
  envelope: {
    moves: true, perPoint: PER_TIME,
    group: 'Generate', title: 'Envelope', also: ['Pulse', 'Decay', 'ADSR', 'Flash', 'Impulse', 'Attack Release'],
    help: 'Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release". ' +
      'Wire the "age" of a Key, the "click" of a Pointer or a Button into "age", and the output into a slider: a flash, a kick or a ripple on every click.',
    in: [{ name: 'age', default: NO_EVENT, help: 'the seconds since the event (it falls back to 0 on a new one)' }],
    types: { out: 'value' },
    params: {
      attack: { v: 0.05, min: 0, max: 5, help: 'seconds to rise' },
      hold: { v: 0, min: 0, max: 5, help: 'seconds it stays at the top' },
      release: { v: 0.8, min: 0, max: 10, help: 'seconds to die away' },
      curve: { v: 'smooth', choice: ['linear', 'smooth', 'exp'], help: 'the shape of the rise and the fall; "exp" starts fast and ends slowly' },
      base: { v: 0, min: -100, max: 100, help: 'the number before and after' },
      peak: { v: 1, min: -100, max: 100, help: 'the number at the top' },
    },
    out: { out: (c) => {
      // F(x) goes from 1 to 0 as x goes from 0 to 1; the rise is 1 - F.
      const F = (x) => ({ linear: `(1.0 - ${x})`, smooth: `(1.0 - smoothstep(0.0, 1.0, ${x}))`, exp: `((exp(-5.0 * ${x}) - 0.006737947) / 0.993262053)` })[c.choice('curve')];
      return `  let t: f32 = ${c.in('age', 'U.grid * 0.5')}.x;
  let a: f32 = max(${c.u('attack')}, 0.0);
  let u: f32 = clamp(t / max(a, 0.0001), 0.0, 1.0);
  let d: f32 = clamp((t - a - max(${c.u('hold')}, 0.0)) / max(${c.u('release')}, 0.0001), 0.0, 1.0);
  let e: f32 = (1.0 - ${F('u')}) * ${F('d')};
  return vec4f(mix(${c.u('base')}, ${c.u('peak')}, e));`;
    } },
  },
  position: {
    group: 'Generate', title: 'Position', also: ['Canvas Info', 'Canvas size', 'Resolution', 'Width', 'Height', 'Aspect', 'UV', 'Coordinates'],
    help: 'Where on the page: "uv" runs from 0 to 1 over the window, "pixels" is in CSS pixels. Both as (x, y). "width" and "height" are the size of the canvas in CSS pixels, and "aspect" is the width divided by the height: numbers to wire into a slider, so a piece fits a tall screen as well as a wide one.',
    types: { uv: { type: 'vector', label: 'uv' }, pixels: 'vector', width: 'value', height: 'value', aspect: 'value' },
    out: {
      uv: () => '  return vec4f(p / U.grid, 0.0, 0.0);',
      pixels: () => '  return vec4f(p * U.cell, 0.0, 0.0);',
      width: () => '  return vec4f(U.view.x);',
      height: () => '  return vec4f(U.view.y);',
      aspect: () => '  return vec4f(U.view.x / max(U.view.y, 1.0));',
    },
  },

  checkerboard: {
    group: 'Generate', title: 'Checkerboard', also: ['Checker'],
    help: 'A checkerboard of 0 and 1, turned around the middle of the canvas. "edge" softens the squares.',
    types: { out: 'mono' },
    params: {
      size: { v: 80, min: 4, max: 800, px: true, help: 'the width of a square' },
      turn: { v: 0, min: -180, max: 180, help: 'degrees' },
      edge: { v: 1, min: 0, max: 40, px: true, help: 'how soft the edges are' },
    },
    out: { out: (c) => `  let v: vec2f = p - U.grid * 0.5;
${TURN(c, 'v', c.u('turn'))}  let s: f32 = max(${c.u('size')}, 0.5);
  let t: f32 = sin(3.14159265 * q.x / s) * sin(3.14159265 * q.y / s);
  let w: f32 = max(${c.u('edge')}, 0.05) * 3.14159265 / s;
  return vec4f(smoothstep(-w, w, t));` },
  },
  stripes, // Line Pattern (linepattern.js)
  tiles: {
    moves: 'speed',
    group: 'Generate', title: 'Tile Pattern', also: ['Bricks', 'Tiles', 'Parquet', 'Floor', 'Recursive Tiles', 'Recursive Grid', 'Subdivide', 'Quadtree', 'Mondrian'],
    help: 'Tiles in ten layouts: 1 inside a tile and 0 in the gaps. "split" cuts tiles in two again and again. Every layout has the same outputs, so another one keeps the wires behind it: "distance" is how far a place is from the edge of its tile, in pixels, negative inside, ' +
      '"id" a random number from 0 to 1 for every tile, "centre" where the middle of the tile is on the canvas (0 to 1, as the "pos" of a Pointer), "size" how wide and high it is in pixels, and "place" where you are inside the tile (0 to 1). "cells" is all of that on one wire, for a Cell Stagger or a Cell Transform.',
    in: [{ name: 'density', type: 'mono', help: 'for the layout "split": where this is 1 tiles are cut as "chance" says, where it is 0 only the first two cuts are made. It is read in the middle of a tile' }],
    types: TILE_TYPES,
    tabs: { Split: true, Motion: true },
    together: ['round', 'seed'],
    params: {
      layout: { v: 'brick', choice: LAYOUTS, help: 'how the tiles lie: "polar" is rings around the middle, each cut in wedges; "brick" and "grid" by width and height, "herringbone" and "basket" are planks, "windmill" is planks around a small square, "hopscotch" large and small squares, then hexagons, triangles, and "split": every tile cut in two again and again' },
      width: { v: 120, min: 8, max: 800, px: true, help: 'the width of a tile (the length of a plank, the side of a triangle, the first tile that is split, how wide a ring is)' },
      height: { show: { layout: ['brick', 'grid', 'split'] }, v: 60, min: 8, max: 800, px: true, help: 'the height of a tile' },
      gap: { v: 6, min: 0, max: 60, px: true, help: 'the space between tiles' },
      shift: { show: { layout: ['brick', 'polar'] }, v: 0.5, min: 0, max: 1, help: 'how far every other row moves, in tiles ("polar": how far every next ring is turned, in wedges)' },
      turn: { v: 0, min: -180, max: 180, help: 'degrees' },
      ...TILE_PARAMS,
    },
    out: {
      ...TILE_OUT,
      out: (c) => (isOldWall(c) ? `  return vec4f(${tileAt(c)}(p).x);` : TILE_OUT.out(c)),
      id: (c) => (isOldWall(c) ? `  return vec4f(${tileAt(c)}(p).y);` : TILE_OUT.id(c)),
    },
  },
  cellular: {
    moves: 'speed',
    group: 'Generate', title: 'Cellular Noise', also: ['Worley', 'Voronoi', 'Cells'],
    help: 'Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type" says. ' +
      '"edge" is 0 on the borders between cells, "id" is a different number for every cell; a cell keeps its number when the points move. ' +
      '"distance" is how far the border is, in pixels, negative inside, so lines drawn with it are equally wide everywhere, and "centre" is where the point of the cell is on the canvas (0 to 1, as the "pos" of a Pointer). "cells" is all of that on one wire, for a Cell Stagger or a Cell Transform.',
    types: { out: 'mono', edge: 'mono', id: { type: 'mono', label: 'id' }, distance: 'mono', centre: 'vector', cells: 'cells' },
    params: {
      scale: { v: 120, min: 8, max: 800, px: true, help: 'the size of a cell, in pixels (or in % of the canvas: "unit")' },
      unit: unitPct('"scale"'),
      jitter: { v: 1, min: 0, max: 1, help: '0 puts the points on a grid, 1 spreads them freely' },
      type: { v: 'F1', choice: ['F1', 'F2', 'F2 - F1'], help: 'what "out" gives: "F1" is the distance to the nearest point, "F2" to the second nearest, "F2 - F1" is how much further that one is: 0 on the borders, so it draws cracks and nets' },
      metric: { v: 'euclidean', choice: ['euclidean', 'manhattan', 'chebyshev'], help: 'how the distance is measured: "euclidean" is straight through (round cells), "manhattan" along x and y, as through the streets of a city (diamonds), "chebyshev" the longer of the two (squares)' },
      seed: { wakes: true, late: true, v: 0, min: 0, max: 99, step: 1, help: 'another seed is another pattern' },
      speed: { wakes: true, late: true, tab: 'Motion', v: 0, min: -3, max: 3, soft: [0, 1], help: 'the points wander around in their cells, in rounds per second: 0.25 is back where it began after 4 seconds, without a jump' },
      phase: { wakes: true, late: true, tab: 'Motion', v: 0, min: -100, max: 100, soft: [0, 1], help: 'where in their round the points are: 1 is all the way round. For keys or a wire, to move them by hand' },
    },
    out: {
      out: (c) => `  return vec4f(${cellAt(c)}(p).${{ F2: 'x + ' + cellAt(c) + '(p).y', 'F2 - F1': 'y' }[c.choice('type')] || 'x'});`,
      edge: (c) => `  return vec4f(clamp(${cellAt(c)}(p).y * 4.0, 0.0, 1.0));`,
      id: (c) => `  return vec4f(${cellAt(c)}(p).z);`,
      distance: (c) => `  return vec4f(-${cellMore(c)}(p).z * max(${sized(c, 'scale')}, 0.5) * U.cell);`,
      centre: (c) => `  return vec4f(${cellMore(c)}(p).xy * max(${sized(c, 'scale')}, 0.5) / U.grid, 0.0, 0.0);`,
      cells: (c) => `  return vec4f(${cellAt(c)}(p).z);`, // all of it on one wire (cells.js); seen by itself it is the id
    },
  },

  // ------------------------------------------- adjust, filter and combine
  math: {
    perPoint: {},
    group: 'Adjust', title: 'Math', also: ['Modulo', 'Mod', 'Remainder', 'Arithmetic', 'Multiply', 'Add', 'Subtract', 'Divide'],
    help: 'Combines two fields. With nothing wired into b it uses the number. "brighten" is a × (1 + b), "cut" is a × (1 − b), "mod" is what is left of a after the whole times b: with b = 3 a count runs 0, 1, 2, 0, 1, 2. Wire into c and d as well and the same operation goes on with them, so three Adds in a row are one.',
    in: [{ name: 'a' }, { name: 'b', default: (c) => `vec4f(${c.u('value')})`, help: 'the number below when nothing is wired in' },
      { name: 'c', help: 'a third one, combined in the same way (optional)' }, { name: 'd', help: 'a fourth one (optional)' }],
    grow: { names: ['a', 'b', 'c', 'd'], min: 2 }, // the editor shows c once b is wired, d once c is
    types: { out: { widest: ['a', 'b', 'c', 'd'] } },
    params: {
      op: { v: 'multiply', choice: [...Object.keys(MATH), 'expression'], help: '"expression" mixes the inputs the way you write it, for example (a + c) * d' },
      expr: { show: { op: ['expression'] }, v: 'a + b * c', code: true, line: true, help: 'the inputs a to d, ' + EXPR_HELP },
      value: { v: 1, min: -5, max: 5, help: 'b, when nothing is wired into b' },
    },
    out: { out: (c) => {
      if (c.choice('op') === 'expression') {
        // Own text: the inputs it names, mixed as written (a mistake is an error on this node)
        const { code, uses, lib } = parseExpression(c.choice('expr'));
        for (const k of uses) if (k !== 'b' && !c.wired(k)) throw new Error('Math: "' + k + '" is in the expression but nothing is wired into ' + k);
        if (lib) { c.lib('wander'); c.lib('expr'); }
        return uses.map((k) => `  let ${k}: vec4f = ${c.in(k)};
`).join('') + `  return ${code};`;
      }
      const op = MATH[c.choice('op')] || MATH.multiply, more = ['c', 'd'].filter((k) => c.wired(k));
      if (!more.length) return `  let a: vec4f = ${c.in('a')};
  let b: vec4f = ${c.in('b')};
  return ${op};`;
      return `  var a: vec4f = ${c.in('a')};
  var b: vec4f = ${c.in('b')};
  var r: vec4f = ${op};
` + more.map((k) => `  a = r;
  b = ${c.in(k)};
  r = ${op};
`).join('') + '  return r;';
    } },
  },
  mix: {
    group: 'Combine', title: 'Mix', help: 'Blends from a to b. "by" says how far, per place; without it the amount does.',
    in: [{ name: 'a' }, { name: 'b' }, { name: 'by', type: 'mono', default: (c) => `vec4f(${c.u('amount')})` }],
    types: { out: { widest: ['a', 'b'] } },
    params: { amount: { v: 0.5, min: 0, max: 1, help: 'how far towards b, when nothing is wired into "by"' } },
    out: { out: (c) => `  return mix(${c.in('a')}, ${c.in('b')}, clamp(${c.in('by')}.x, 0.0, 1.0));` },
  },
  levels: {
    perPoint: {},
    group: 'Adjust', title: 'Levels', help: 'Stretches the values between low and high to 0…1, then bends them with gamma. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      low: { v: 0, min: 0, max: 1, help: 'this value becomes 0' },
      high: { v: 1, min: 0, max: 1, help: 'this value becomes 1' },
      gamma: { v: 1, min: 0.1, max: 5, help: 'above 1 keeps only the peaks' },
    },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let t: vec4f = clamp((v - ${c.u('low')}) / max(${c.u('high')} - ${c.u('low')}, 0.0001), vec4f(0.0), vec4f(1.0));
  let r: vec4f = pow(t, vec4f(${c.u('gamma')}));
  return ${covered(c, 's', 'r')};` },
  },
  tonemap: {
    group: 'Adjust', title: 'Tone Map', also: ['Tonemap', 'Filmic', 'ACES', 'Reinhard', 'Exposure', 'HDR', 'Highlights', 'Film curve'],
    help: 'Brings light that is brighter than white back into the picture, the way film does: bright parts roll off softly and keep their colour, where they would clip to flat white. Put it last, behind a Volume Render or a Shade and its Glow. ' +
      '"exposure" makes the whole picture brighter or darker first, in stops.',
    in: [{ name: 'source', type: 'color', help: 'the picture, with light that may be brighter than white' }],
    types: { out: 'color' },
    params: {
      exposure: { v: 0, min: -8, max: 8, soft: [-3, 3], help: 'brighter or darker before the curve, in stops: +1 is twice the light' },
      curve: { v: 'filmic', choice: ['filmic', 'soft', 'none'], help: '"filmic" has the contrast of film, with deep darks and a long shoulder; "soft" only bends the bright end and leaves the rest as it is; "none" is the exposure alone' },
      light: { v: 'screen', choice: ['screen', 'linear'], help: 'what the numbers of the picture are: "screen" bends them as they come; "linear" first turns them into real light and back again after the curve, for a Shade with "tone" on open' },
      white: { show: { curve: ['soft'] }, v: 4, min: 1, max: 64, soft: [1, 16], help: 'for "soft": how bright light has to be to come out white' },
    },
    out: { out: (c) => { const curve = c.choice('curve'), linear = c.choice('light') === 'linear'; if (linear) c.lib('linear'); return `  let s: vec4f = ${c.in('source')};
  // (the light as it is seen, over black: a glow has much light and little coverage, and that light is what clips)
  let x: vec3f = ${linear ? 'toLight(s.rgb)' : 'max(s.rgb, vec3f(0.0))'} * exp2(${c.u('exposure')});
${curve === 'filmic' && linear ? '  let y: vec3f = filmCurve(x);' : curve === 'filmic' ? '  let y: vec3f = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0));' : curve === 'soft' ? `  let w: f32 = max(${c.u('white')}, 1.0);
  let y: vec3f = clamp(x * (1.0 + x / (w * w)) / (1.0 + x), vec3f(0.0), vec3f(1.0));` : '  let y: vec3f = x;'}
  return vec4f(${linear ? 'toScreen(y)' : 'y'}, s.a);`; } },
  },
  ramp: {
    group: 'Adjust', title: 'Colour ramp', panel: 'ramp',
    hidden: true, // older graphs keep it; a new one is the Ramp node (rampgen)
    help: 'Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them. ' +
      'Click the bar to add a colour, drag a stop to move it. "interpolation" says how one colour goes over into the next; a stop can have its own way to the next one.',
    in: [{ name: 'source', type: 'mono' }],
    types: { out: 'color' },
    params: {
      ...RAMP_STOPS,
      // The stops as plain numbers: what the bar in the studio writes.
      stops: { tab: 'Numbers', v: '2', choice: upTo(2, 8), count: [2, 8], help: 'how many colours' },
      low: { tab: 'Numbers', v: [0.0, 0.0, 0.0], help: 'the colour at 0' },
      colour1: { tab: 'Numbers', v: [0.5, 0.2, 0.3], help: 'a colour in between (3 stops or more)' },
      at1: { tab: 'Numbers', v: 0.33, min: 0, max: 1, help: 'where that colour sits' },
      colour2: { tab: 'Numbers', v: [0.9, 0.4, 0.2], help: 'a second colour in between (4 stops or more)' },
      at2: { tab: 'Numbers', v: 0.66, min: 0, max: 1, help: 'where it sits' },
      colour3: { tab: 'Numbers', v: [1.0, 0.8, 0.4], help: 'a third colour in between (5 stops)' },
      at3: { tab: 'Numbers', v: 0.85, min: 0, max: 1, help: 'where it sits' },
      high: { tab: 'Numbers', v: [1.0, 0.62, 0.3], help: 'the colour at 1' },
      // More colours in between: they only exist with that many stops, so a
      // ramp of five or fewer is the kernel it always was.
      colour4: { tab: 'Numbers', when: { stops: ['6', '7', '8'] }, v: [1.0, 0.9, 0.6], help: 'a fourth colour in between (6 stops or more)' },
      at4: { tab: 'Numbers', when: { stops: ['6', '7', '8'] }, v: 0.9, min: 0, max: 1, help: 'where it sits' },
      colour5: { tab: 'Numbers', when: { stops: ['7', '8'] }, v: [1.0, 0.95, 0.8], help: 'a fifth colour in between (7 stops or more)' },
      at5: { tab: 'Numbers', when: { stops: ['7', '8'] }, v: 0.94, min: 0, max: 1, help: 'where it sits' },
      colour6: { tab: 'Numbers', when: { stops: ['8'] }, v: [1.0, 1.0, 0.9], help: 'a sixth colour in between (8 stops)' },
      at6: { tab: 'Numbers', when: { stops: ['8'] }, v: 0.97, min: 0, max: 1, help: 'where it sits' },
      // The first and the last stop away from 0 and 1: the bar sets "ends" when one of them is moved.
      ends: { hidden: true, v: 'fixed', choice: ['fixed', 'free'] },
      at0: { tab: 'Numbers', when: { ends: ['free'] }, late: true, v: 0, min: 0, max: 1, help: 'where the first colour sits' },
      atHigh: { tab: 'Numbers', when: { ends: ['free'] }, late: true, v: 1, min: 0, max: 1, help: 'where the last colour sits' },
      // How each stop goes over into the next one; "auto" follows "interpolation".
      // The bar in the studio writes these (the choice under the picked stop).
      ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => ['ease' + i, { hidden: true, v: 'auto', choice: ['auto', ...RAMP_WAYS] }])),
    },
    out: { out: (c) => rampStops(c, `clamp(${c.in('source')}.x, 0.0, 1.0)`, '', c.choice('ends') === 'free') + '  return vec4f(col, 1.0);' },
  },
  rampgen: {
    perPoint: { on: 'row', to: 'colour', fresh: true },
    group: 'Generate', title: 'Ramp', panel: 'ramp', gizmo: { kind: 'ramp' },
    fresh: { low: HOUSE.ink, high: HOUSE.lime },
    also: ['Gradient', 'Colour ramp', 'Color ramp', 'Palette', 'Colour per point', 'Color per point', 'Swatches', 'Gradient map', 'Mono to RGB', 'Mono to Color', 'Colorize', 'Curve', 'Response curve', 'Lookup curve', 'Value curve', 'Curve Mapper'],
    help: 'One ramp, as a picture or as a map. With nothing wired in it draws a shape ("type": linear, radial, angular, square or mirrored) through the stops of the bar. ' +
      'With a Mono wired into "source" it maps that picture through the same stops instead: 0 is the left end of the bar, 1 the right end. That is the way from Mono to Color. ' +
      '"output" says what comes out: Color (RGBA: every stop has a colour and an alpha) or Mono (the brightness of the stops). Every stop can have its own way to the next one. Click the bar to add a stop, drag a stop to move it; before the first and after the last one the colour holds.',
    in: [{ name: 'source', type: 'mono', help: 'optional: a picture to map through the ramp, instead of a shape' }],
    types: { out: { param: 'output' } },
    params: {
      type: { free: 'source', v: 'linear', choice: ['linear', 'radial', 'angular', 'square', 'mirrored'], help: 'the shape of the ramp: across, outward from the centre, around the centre, outward as a square, or across and back' },
      output: { v: 'color', choice: ['color', 'mono'], help: 'what comes out: a colour (RGBA) or one number, the brightness of the ramp' },
      x: { free: 'source', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { free: 'source', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      size: { free: 'source', show: { type: ['linear', 'radial', 'square', 'mirrored'] }, v: 100, min: 1, max: 300, help: 'length of the ramp, in % of the canvas height' },
      turn: { free: 'source', v: 0, min: -180, max: 180, help: 'direction of the ramp, in degrees' },
      interpolation: { ...RAMP_STOPS.interpolation, help: 'the way from each stop to the next, for every stop that does not have its own ("to next" on the stop). ' + RAMP_STOPS.interpolation.help },
      stops: { tab: 'Numbers', v: '2', choice: upTo(2, RAMP_MAX), count: [2, 12], help: 'how many stops (the slider goes to 12, type a number for more, up to ' + RAMP_MAX + ')' },
      // Stop by stop, one line of the panel each (row): its colour, where it sits, its coverage, and how it goes over into the next.
      ...Object.fromEntries(Array.from({ length: RAMP_MAX }, (_, i) => i).flatMap((i) => {
        const high = i === RAMP_MAX - 1, end = i === 0 || high, when = end ? {} : { when: { stops: upTo(i + 2, RAMP_MAX) } };
        const at = { tab: 'Numbers', row: high ? 'last' : String(i + 1), ...when }, n = high ? 'High' : i;
        return [
          [i === 0 ? 'low' : high ? 'high' : 'colour' + i, { ...at, v: i === 0 ? [0.0, 0.0, 0.0] : high ? [1.0, 1.0, 1.0] : [0.5, 0.5, 0.5], help: 'its colour' }],
          ['at' + n, { ...at, ...(end ? { late: true, port: false } : {}), v: high ? 1 : Math.min(1, i / 7), min: 0, max: 1, help: 'where it sits' }],
          ['alpha' + n, { ...at, port: false, show: { output: ['color'] }, v: 1, min: 0, max: 1, help: 'its coverage: 1 covers, 0 is see-through' }],
          ...(high ? [] : [['ease' + i, { ...at, v: 'auto', choice: ['auto', ...RAMP_WAYS], help: 'how it goes over into the next stop; "auto" follows "interpolation"' }]]),
        ];
      })),
    },
    out: { out: (c) => {
      let at;
      if (c.wired('source')) at = `  let f: f32 = ${c.in('source')}.x;\n`;
      else {
        const f = { radial: 'length(q) / len * 2.0', angular: 'atan2(q.y, q.x) / 6.2831853 + 0.5', square: 'max(abs(q.x), abs(q.y)) / len * 2.0', mirrored: 'abs(q.x) / len * 2.0' }[c.choice('type')] || 'q.x / len + 0.5';
        at = `  let v: vec2f = (p - ${SPOT(c)}) * U.cell;\n${TURN(c, 'v', c.u('turn'))}  let len: f32 = max(${c.u('size')} * 0.01 * U.view.y, 0.01);\n  let f: f32 = ${f};\n`;
      }
      const mono = c.choice('output') === 'mono';
      return at + rampStops(c, 'clamp(f, 0.0, 1.0)', mono ? '' : 'cov', true) +
        (mono ? '  return vec4f(dot(col, vec3f(0.299, 0.587, 0.114)));' : '  return vec4f(col * cov, cov);');
    } },
  },
  remap: {
    perPoint: {},
    group: 'Adjust', title: 'Remap', also: ['Range Mapper', 'Map range', 'Fit range', 'Rescale', 'Normalize'],
    help: 'Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion. ' +
      'With limit "clamp" nothing leaves the new range. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      fromLow: { v: 0, min: -2, max: 2, help: 'this value becomes "to low"' },
      fromHigh: { v: 1, min: -2, max: 2, help: 'this value becomes "to high"' },
      toLow: { v: 0, min: -2, max: 2, help: 'where "from low" ends up' },
      toHigh: { v: 1, min: -2, max: 2, help: 'where "from high" ends up' },
      limit: { v: 'clamp', choice: ['clamp', 'none'], help: 'clamp keeps the result between "to low" and "to high"' },
    },
    out: { out: (c) => {
      const raw = `(v - vec4f(${c.u('fromLow')})) / den`;
      const k = c.choice('limit') === 'none' ? raw : `clamp(${raw}, vec4f(0.0), vec4f(1.0))`;
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let span: f32 = ${c.u('fromHigh')} - ${c.u('fromLow')};
  let den: f32 = select(span, 0.0001, abs(span) < 0.0001);
  let r: vec4f = mix(vec4f(${c.u('toLow')}), vec4f(${c.u('toHigh')}), ${k});
  return ${covered(c, 's', 'r')};`;
    } },
  },
  clamp: {
    perPoint: {},
    group: 'Adjust', title: 'Clamp',
    help: 'Keeps values between low and high: anything below becomes low, anything above becomes high. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      low: { v: 0, min: -2, max: 2, help: 'the lowest value that comes out' },
      high: { v: 1, min: -2, max: 2, help: 'the highest value that comes out' },
    },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = clamp(v, vec4f(min(${c.u('low')}, ${c.u('high')})), vec4f(max(${c.u('low')}, ${c.u('high')})));
  return ${covered(c, 's', 'r')};` },
  },
  function: {
    perPoint: {},
    group: 'Adjust', title: 'Function',
    help: 'A simple function of every value. "low" and "high" are what the function needs: the edge of step, the two edges of smoothstep, ' +
      'the frequency (cycles per 1.0) and phase (in cycles) of sin and cos, which come out between 0 and 1. The others ignore them.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'abs', choice: ['abs', 'floor', 'ceil', 'round', 'fract', 'sqrt', 'square', 'sign', 'sin', 'cos', 'step', 'smoothstep', 'exp'] },
      low: { show: { mode: ['step', 'smoothstep', 'sin', 'cos', 'exp'] }, v: 0.5, min: -5, max: 5, help: 'step: the edge. smoothstep: where it starts. sin, cos: the frequency. exp: times what (-3 is a decay that is near 0 at 1)' },
      high: { show: { mode: ['smoothstep', 'sin', 'cos'] }, v: 1, min: -5, max: 5, help: 'smoothstep: where it ends. sin, cos: the phase' },
    },
    out: { out: (c) => {
      const lo = c.u('low'), hi = c.u('high');
      const f = {
        abs: 'abs(v)', floor: 'floor(v)', ceil: 'ceil(v)', round: 'floor(v + vec4f(0.5))', fract: 'fract(v)',
        sqrt: 'sqrt(max(v, vec4f(0.0)))', square: 'v * v', sign: 'sign(v)',
        sin: `vec4f(0.5) + 0.5 * sin(6.2831853 * (v * ${lo} + vec4f(${hi})))`,
        cos: `vec4f(0.5) + 0.5 * cos(6.2831853 * (v * ${lo} + vec4f(${hi})))`,
        step: `step(vec4f(${lo}), v)`,
        smoothstep: `smoothstep(vec4f(${lo}), vec4f(${lo} + max(${hi} - ${lo}, 0.0001)), v)`,
        exp: `exp(min(v * ${lo}, vec4f(80.0)))`,
      }[c.choice('mode')] || 'v';
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = ${f};
  return ${covered(c, 's', 'r')};`;
    } },
  },
  hsv: {
    perPoint: { only: 'colour' },
    group: 'Adjust', title: 'HSV Adjust', also: ['HSV', 'Hue', 'Saturation'],
    help: 'Changes a colour as hue, saturation and value: "hue" turns the colours round the wheel (in degrees), "saturation" 0 is grey and 2 twice as vivid, ' +
      '"value" is the brightness. A number coming in is first made white. The coverage is left alone. "drive" changes the hue shift per place.',
    in: [{ name: 'source', type: 'color' }, DRIVE_IN('the hue shift')],
    types: { out: 'color' },
    params: {
      hue: { v: 0, min: -180, max: 180, help: 'degrees round the colour wheel' },
      saturation: { v: 1, min: 0, max: 2, help: '0 is grey, 1 leaves it, 2 is twice as vivid' },
      value: { v: 1, min: 0, max: 2, help: 'brightness: 0 is black, 1 leaves it' },
      drive: DRIVE('"hue"'),
    },
    out: { out: (c) => { c.lib('hsv'); return `  let s: vec4f = ${c.in('source')};
  let plain: vec3f = s.rgb / max(s.a, 0.0001);
  let hsv: vec3f = rgb2hsv(plain);
  let r: vec3f = hsv2rgb(hsv.x + ${driven(c, 'hue')} / 360.0, clamp(hsv.y * ${c.u('saturation')}, 0.0, 1.0), hsv.z * ${c.u('value')});
  return vec4f(r * s.a, s.a);`; } },
  },
  contrast: {
    perPoint: {},
    group: 'Adjust', title: 'Contrast',
    help: 'Pushes values away from "pivot" (above 1) or towards it (below 1): the light gets lighter and the dark darker. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      amount: { v: 1.5, min: 0, max: 5, help: '1 leaves it, 0 makes everything the pivot' },
      pivot: { v: 0.5, min: 0, max: 1, help: 'the value that stays where it is' },
    },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = (v - vec4f(${c.u('pivot')})) * ${c.u('amount')} + vec4f(${c.u('pivot')});
  return ${covered(c, 's', 'r')};` },
  },
  compare: {
    perPoint: {},
    group: 'Adjust', title: 'Compare', also: ['Threshold'],
    help: 'Gives 1 where a value is above (or below) "value" and 0 elsewhere: a threshold. "softness" makes the edge gradual instead of hard. Of a picture it works on the colour and leaves the coverage alone.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'above', choice: ['above', 'below'] },
      value: { v: 0.5, min: -2, max: 2, help: 'the value to compare with' },
      softness: { v: 0, min: 0, max: 1, help: 'the width of the edge: 0 is hard' },
    },
    out: { out: (c) => {
      const w = `max(${c.u('softness')} * 0.5, 0.0001)`;
      const on = `smoothstep(vec4f(${c.u('value')} - ${w}), vec4f(${c.u('value')} + ${w}), v)`;
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = ${c.choice('mode') === 'below' ? `vec4f(1.0) - ${on}` : on};
  return ${covered(c, 's', 'r')};`;
    } },
  },
  quantize: {
    // Places: whole steps from the middle of the canvas.
    perPoint: { place: (c) => `  let cell: f32 = max(${c.u('step')}, 0.0001);
  let mid: vec2f = U.grid * 0.5;
  let at: vec2f = mid + ${{ nearest: ['floor', ' + 0.5'], down: ['floor', ''], up: ['ceil', ''] }[c.choice('rounding')].join('((q.pos.xy - mid) / cell')}) * cell;
` },
    group: 'Adjust', title: 'Quantize', also: ['Posterize', 'Snap to Grid', 'Snap', 'Grid', 'Round'],
    help: 'Rounds values to a number of steps between 0 and 1: 2 levels is black and white, 4 gives four greys. Of a picture it changes the colour and leaves the coverage alone. With Points wired in, "on: place" puts every point on the nearest crossing of a grid (Snap to Grid).',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      step: { points: true, when: { on: ['place'] }, port: true, late: true, v: 40, min: 1, max: 1000, soft: [4, 200], px: true, help: 'for "on: place": how far the lines of the grid are apart, in pixels. One of them goes through the middle of the canvas' },
      levels: { show: { on: ON }, v: 4, min: 2, max: 64, step: 1, help: 'how many different values are left' },
      rounding: { v: 'nearest', choice: ['nearest', 'down', 'up'] },
    },
    out: { out: (c) => {
      const n = `max(floor(${c.u('levels')} + 0.5), 2.0)`;
      const f = {
        nearest: `floor(v * (${n} - 1.0) + vec4f(0.5)) / (${n} - 1.0)`,
        down: `min(floor(v * ${n}), vec4f(${n} - 1.0)) / (${n} - 1.0)`,
        up: `ceil(v * (${n} - 1.0)) / (${n} - 1.0)`,
      }[c.choice('rounding')];
      return `  let s: vec4f = ${c.in('source')};
${straight(c, 's', 'v')}  let r: vec4f = ${f};
  return ${covered(c, 's', 'r')};`;
    } },
  },
  falloff: {
    group: 'Adjust', title: 'Falloff', also: ['Influence', 'Weight', 'Soft spot', 'Radial falloff', 'Linear falloff', 'Field', 'Soft mask', 'Vignette', 'Ripples', 'Rings', 'Ragged edge', 'Grow'], gizmo: { kind: 'falloff' },
    moves: ['grow', 'evolve', 'speed'], // it only changes by itself while one of these is above 0 (or wired)
    fresh: { ease: 'smooth' }, // a new one fades without a kink at either end; an older one keeps "linear"
    help: 'Says where something counts: 1 inside a shape, fading to 0 over "reach". Drag the shape on the canvas, or wire the "pos" of a Pointer into it. ' +
      'Wire it into the "drive" of a Point Style and only the copies near it change, or into the "mask" of any node. ' +
      'With a "distance" wired in (of a Shape, or of the Distance node) that is the shape: 1 where it is 0 and inside. ' +
      'Under Edge the rim gets ragged with noise, under Rings it becomes ripples, under Grow it spreads out from a moment on. Wire another Falloff into "with" to put two together.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: 'vec4f(1000000.0)', help: 'in pixels: a shape of your own in the place of the one below' },
      { name: 'pos', type: 'vector', help: 'where the middle is, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y' },
      { name: 'with', type: 'mono', label: 'mask', aside: true, help: 'another Falloff (or any mask) to put together with this one, as "combine" says' }],
    types: { out: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' }, direction: { type: 'vector', label: 'direction' } },
    outs: {
      distance: { help: 'how far each place is from the edge of the shape, in pixels, below 0 inside: with "offset", Grow and a ragged edge in it' },
      direction: { help: 'the way away from the shape, with length 1: to push points out, or for a Warp' },
    },
    tabs: { Edge: false, Rings: false, Grow: false },
    params: {
      shape: { without: 'distance', v: 'circle', choice: ['circle', 'box', 'linear'], help: '"circle" and "box" are 1 inside and fade all around. "linear" is 1 on one side of a line and fades on the other' },
      x: { without: 'distance', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { without: 'distance', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { without: 'distance', show: { shape: ['circle', 'box'] }, v: 20, min: 0, max: 300, soft: [0, 100], help: 'the part where it counts fully, in % of the canvas height' },
      height: { without: 'distance', show: { shape: ['circle', 'box'] }, v: 20, min: 0, max: 300, soft: [0, 100], help: 'the part where it counts fully, in % of the canvas height' },
      round: { without: 'distance', show: { shape: ['box'] }, wakes: true, late: true, v: 0, min: 0, max: 1, help: 'rounds the corners of the box: 1 is as round as it can be' },
      turn: { without: 'distance', v: 0, min: -180, max: 180, help: 'degrees; for "linear" the way it fades: 0 is to the right, 90 is down' },
      reach: { v: 120, min: 1, max: 2000, help: 'pixels over which it fades' },
      ease: { v: 'linear', choice: ['linear', 'smooth', 'smoother', 'ease in', 'ease out'], help: 'how it fades from 1 to 0: "smooth" eases in and out, so there is no kink where the fade starts and ends (which shows when it moves); "linear" has one at both ends' },
      curve: { v: 1, min: 0.1, max: 6, help: 'above 1 it stays close to the edge, below 1 it reaches further' },
      offset: { wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-300, 300], help: 'pixels: above 0 the shape grows, below 0 it shrinks' },
      strength: { wakes: true, late: true, v: 1, min: 0, max: 1, help: 'the most it gives: 0.5 is half everywhere' },
      invert: { v: 'off', choice: ['off', 'on'], help: '"on": 0 inside and 1 far away' },
      combine: { v: 'multiply', choice: ['multiply', 'max', 'add', 'subtract', 'min'], wired: 'with', needs: 'with', help: 'with a mask in "with": "multiply" keeps where both count, "max" where either does (two spots), "add" adds them up, "subtract" cuts this one out of the other, "min" keeps the weaker' },
      edge: { tab: 'Edge', v: 'off', choice: ['off', 'ragged', 'multiply', 'add'], help: 'noise on the falloff: "ragged" moves the edge in and out, "multiply" makes holes in it, "add" lays noise on top' },
      amount: { tab: 'Edge', when: { edge: ['ragged', 'multiply', 'add'] }, late: true, v: 0.5, min: 0, max: 1, help: 'how strong the noise is; for "ragged" how far the edge moves, as a part of "size"' },
      size: { tab: 'Edge', when: { edge: ['ragged', 'multiply', 'add'] }, late: true, v: 80, min: 2, max: 1000, soft: [5, 400], help: 'size of the noise, in pixels' },
      evolve: { tab: 'Edge', when: { edge: ['ragged', 'multiply', 'add'] }, late: true, v: 0, min: 0, max: 4, help: 'how fast the noise changes; 0 holds it still' },
      rings: { tab: 'Rings', v: 'off', choice: ['off', 'sine', 'triangle', 'saw', 'pulse'], help: 'turns the falloff into ripples: rings around a circle, bands along a line, contours around a box or a shape of your own' },
      wavelength: { tab: 'Rings', when: { rings: ['sine', 'triangle', 'saw', 'pulse'] }, late: true, v: 60, min: 2, max: 1000, soft: [4, 300], help: 'from one ring to the next, in pixels' },
      speed: { tab: 'Rings', when: { rings: ['sine', 'triangle', 'saw', 'pulse'] }, late: true, v: 0, min: -4, max: 4, help: 'rings per second; above 0 they run outwards' },
      area: { tab: 'Rings', v: 'within', choice: ['within', 'everywhere'], help: '"within": the rings fade out with the falloff; "everywhere": they go on as far as the canvas' },
      grow: { tab: 'Grow', wakes: true, late: true, v: 0, min: -2000, max: 2000, soft: [-300, 300], help: 'pixels per second that the shape grows, from "start" on; below 0 it shrinks' },
      start: { tab: 'Grow', wakes: true, late: true, v: 0, min: 0, max: 600, soft: [0, 30], help: 'the second it starts to grow' },
    },
    out: {
      out: (c) => (falloffPlain(c) ? falloffOld(c) : falloffNew(c)),
      distance: (c) => `  return vec4f(${falloffDist(c)}(p));`,
      direction: (c) => { const f = falloffDist(c); return `  let g: vec2f = vec2f(${f}(p + vec2f(1.0, 0.0)) - ${f}(p - vec2f(1.0, 0.0)), ${f}(p + vec2f(0.0, 1.0)) - ${f}(p - vec2f(0.0, 1.0)));
  return vec4f(g / max(length(g), 0.000001), 0.0, 0.0);`; },
    },
  },
  light: {
    group: 'Adjust', title: 'As Light', also: ['Light', 'Glow', 'Ink', 'Tone'],
    help: 'Draws the input as light: every channel saturates softly by itself and adds to a dark page. On a light page it becomes ink, ' +
      'which keeps its hue and gets more opaque. "gain" is the brightness. Put it before the Output for a picture that glows.',
    in: [{ name: 'source', type: 'color', help: 'the picture to draw as light' }],
    params: { gain: { v: 1, min: 0, max: 4, help: 'brightness' } },
    types: { out: 'color' },
    out: {
      out: (c) => `  let v: vec4f = ${c.in('source')};
  let col: vec3f = max(v.rgb, vec3f(0.0)) * ${c.u('gain')};
  let peak: f32 = max(col.r, max(col.g, col.b));
  let a: f32 = (1.0 - exp(-peak * 1.4)) * U.ink;
  return vec4f(mix(1.0 - exp(-col * 1.4), col / max(peak, 0.0001) * a, U.ink), a);`,
    },
  },
  invert: {
    perPoint: {},
    group: 'Adjust', title: 'Invert', help: 'One minus the input: what was 1 becomes 0. Of a picture it inverts the colour and leaves the coverage alone.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    out: { out: (c) => `  let s: vec4f = ${c.in('source')};
  return ${c.typeOf('source') === 'color' ? 'vec4f(vec3f(s.a) - s.rgb, s.a)' : 'vec4f(1.0) - s'};` },
  },
  blend: {
    group: 'Combine', title: 'Blend',
    help: 'Lays b on top of a. "over" covers, "add" adds light, "multiply" darkens, "screen" brightens, "max" keeps the brightest, "pigment" mixes them as paint: blue and yellow give green, at amount 1 in equal parts. ' +
      '"mask" says where b counts, the amount how much.',
    in: [{ name: 'a', help: 'below' }, { name: 'b', help: 'on top' }, { name: 'mask', type: 'mono', label: 'mask', default: 'vec4f(1.0)', help: 'where b counts' }],
    types: { out: { widest: ['a', 'b'] } },
    params: {
      mode: { v: 'over', choice: Object.keys(BLEND) },
      amount: { v: 1, min: 0, max: 1, help: 'how much of b' },
    },
    out: { out: (c) => { if (c.choice('mode') === 'pigment') c.lib('pigment'); return `  let a: vec4f = ${c.in('a')};
  let top: vec4f = ${c.in('b')};
  let k: f32 = clamp(${c.in('mask')}.x, 0.0, 1.0) * ${c.u('amount')};
  let b: vec4f = top * k;
  return ${BLEND[c.choice('mode')] || BLEND.over};`; } },
  },
  transform: {
    group: 'Filter', title: 'Transform', gizmo: { kind: 'transform' }, also: ['Move', 'Rotate', 'Scale', 'Translate', 'Offset', 'Transform points', 'Move points', 'Tilt', 'Lay flat'],
    help: 'Moves, turns and scales the input around the middle of the canvas. A volume (a Shape 3D, an Extrude, a Mesh In) too: then it moves, turns and scales it in space, ' +
      'around the middle of the canvas, and has "z", "spin" and "tilt" besides. And Points: every point goes along, with its home, its speed and its turn, and "z", "spin" and "tilt" move and turn them in space (a tilt of 90 lays a flat grid down on the floor).',
    in: [{ name: 'source', takes: ['volume', 'points'] }],
    types: { out: { from: 'source' } },
    params: {
      x: { v: 0, min: -100, max: 100, help: 'move, in % of the canvas width' },
      y: { v: 0, min: -100, max: 100, help: 'move, in % of the canvas height' },
      turn: { v: 0, min: -180, max: 180, help: 'degrees. A volume: in the plane of the canvas' },
      scale: { v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
      // (only with a volume or points; they exist once they are set, so a flat Transform keeps its kernel: voltransform.js, pointtransform.js)
      z: { volume: true, pointsToo: true, wakes: true, late: true, v: 0, min: -400, max: 400, soft: [-100, 100], help: 'a volume or points: move towards you (above 0) or away, in % of the canvas height' },
      spin: { volume: true, pointsToo: true, wakes: true, late: true, v: 0, min: -180, max: 180, help: 'a volume or points: turn around the upright axis, in degrees' },
      tilt: { volume: true, pointsToo: true, wakes: true, late: true, v: 0, min: -180, max: 180, help: 'a volume or points: tilt forwards or backwards, in degrees' },
    },
    out: { out: (c) => `  let mid: vec2f = U.grid * 0.5;
  let v: vec2f = p - mid - vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
${TURN(c, 'v', c.u('turn'))}  return ${c.in('source', `mid + q / max(${c.u('scale')}, 0.001)`)};` },
  },
  warp: {
    group: 'Filter', title: 'Warp', help: 'Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.',
    in: [{ name: 'source' }, { name: 'by', type: 'vector', label: 'direction', help: 'a direction (x, y), for example from Slope' }],
    types: { out: { from: 'source' } },
    params: { amount: { v: 40, min: 0, max: 400, px: true, help: 'how far, in pixels, for a direction of length 1' } },
    out: { out: (c) => `  let by: vec4f = ${c.in('by')};
  return ${c.in('source', `p + by.xy * ${c.u('amount')}`)};` },
  },
  slope: {
    group: 'Filter', title: 'Slope',
    help: 'The direction in which a field rises (x, y), per 100 pixels. "curl" turns that a quarter: a flow that goes around the hills instead of up.',
    in: [{ name: 'source', type: 'mono' }],
    types: { out: { type: 'vector', label: 'direction' } },
    params: {
      mode: { v: 'gradient', choice: ['gradient', 'curl'] },
      reach: { v: 6, min: 1, max: 60, px: true, help: 'how far apart it compares' },
      gain: { v: 1, min: 0, max: 500, help: 'strength' },
    },
    out: { out: (c) => `  let e: f32 = max(${c.u('reach')}, 0.5);
  let dx: f32 = ${c.in('source', 'p + vec2f(e, 0.0)')}.x - ${c.in('source', 'p - vec2f(e, 0.0)')}.x;
  let dy: f32 = ${c.in('source', 'p + vec2f(0.0, e)')}.x - ${c.in('source', 'p - vec2f(0.0, e)')}.x;
  let g: vec2f = vec2f(dx, dy) / (2.0 * e * U.cell) * 100.0 * ${c.u('gain')};
  return vec4f(${c.choice('mode') === 'curl' ? 'g.y, -g.x' : 'g.x, g.y'}, 0.0, 0.0);` },
  },
  blur: {
    group: 'Filter', title: 'Blur',
    help: 'Softens the input. It keeps its result in a grid of its own, so it asks the input once per cell however wide it is. ' +
      'For a very wide blur choose half or quarter: that is faster and smoother. "drive" changes the radius per place.',
    in: [{ name: 'source' }, { name: 'drive', type: 'mono', help: 'how much of the radius, per place (see Drive)' }],
    types: { out: { from: 'source' } },
    params: {
      radius: { v: 12, min: 0, max: 300, px: true, help: 'how soft, in pixels (or in % of the canvas: "unit")' },
      unit: unitPct('"radius"'),
      drive: { v: 1, min: -2, max: 2, help: 'how strongly "drive" steers the radius: 0 is off, 1 is radius times drive, negative turns it around' },
      grid: { v: 'full', choice: ['auto', 'fine', 'full', 'half', 'quarter'], help: 'the resolution it blurs at; "fine" is twice as sharp as the canvas grid, for a small blur over letters or thin lines (four times the work). "auto" is fine for a small blur over letters and full otherwise' },
    },
    fresh: { grid: 'auto' }, // what a Blur made in the editor starts with; an older graph keeps "full"
    hold: {
      prec: 'f16',
      scale: (c) => (c.choice('grid') === 'auto' ? (c.fromText('source') && +c.choice('radius') * (c.choice('unit') === '%' ? 10.8 : 1) < 24 ? 0.5 : 1) : ({ fine: 0.5, half: 2, quarter: 4 })[c.choice('grid')] || 1),
      steps: [
        { to: '', body: (c) => `  return ${c.in('source')};` },
        { to: 'b', body: (c) => blurPass(c, c.grid, 'vec2f(1.0, 0.0)', 'radius', c.choice('unit') === '%') },
        { to: '', body: (c) => blurPass(c, c.gridB, 'vec2f(0.0, 1.0)', 'radius', c.choice('unit') === '%') },
      ],
    },
    out: { out: (c) => `  return ${c.grid}At(p);` },
  },
  sdfblend: {
    group: 'Combine', title: 'SDF Blend', also: ['SDF Combine', 'Union', 'Intersect', 'Subtract'],
    help: 'Joins two distance fields (a Shape\'s "distance", or Mono to SDF): "union" is both shapes, "intersect" only where they overlap, ' +
      '"subtract" is a without b. "smooth" is a union that rounds the join over "radius" pixels.',
    in: [
      { name: 'a', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})` },
      { name: 'b', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})` },
    ],
    types: { out: { type: 'mono', label: 'distance' } },
    params: {
      mode: { v: 'union', choice: ['union', 'intersect', 'subtract', 'smooth'] },
      radius: { show: { mode: ['smooth'] }, v: 30, min: 0.5, max: 400, help: 'smooth: how far from the join it rounds, in pixels' },
    },
    out: { out: (c) => {
      const f = {
        union: 'min(a, b)', intersect: 'max(a, b)', subtract: 'max(a, -b)',
        smooth: `min(a, b) - pow(max(${c.u('radius')} - abs(a - b), 0.0), 2.0) / (4.0 * ${c.u('radius')})`,
      }[c.choice('mode')] || 'min(a, b)';
      return `  let a: f32 = ${c.in('a')}.x;
  let b: f32 = ${c.in('b')}.x;
  return vec4f(${f});`;
    } },
  },
  sdfadjust: {
    group: 'Adjust', title: 'SDF Adjust', also: ['SDF Offset', 'Grow', 'Shrink', 'Outline'],
    help: 'Changes a distance field: "offset" grows (above 0) or shrinks (below 0) the shape, "shell" keeps only an outline of "thickness", "invert" swaps inside and outside.',
    in: [{ name: 'source', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'a distance, in pixels' }],
    types: { out: { type: 'mono', label: 'distance' } },
    params: {
      mode: { v: 'offset', choice: ['offset', 'shell', 'invert'] },
      offset: { show: { mode: ['offset'] }, v: 20, min: -300, max: 300, help: 'offset: pixels to grow (shrink when negative)' },
      thickness: { show: { mode: ['shell'] }, v: 20, min: 0, max: 300, help: 'shell: the width of the outline, in pixels' },
    },
    out: { out: (c) => {
      const f = { offset: `d - ${c.u('offset')}`, shell: `abs(d) - ${c.u('thickness')} * 0.5`, invert: '-d' }[c.choice('mode')] || 'd';
      return `  let d: f32 = ${c.in('source')}.x;
  return vec4f(select(${f}, d, d >= ${UNREACHED} * 0.5));`;
    } },
  },
  monosdf: {
    group: 'Filter', title: 'Mono to SDF', also: ['SDF', 'Jump flood'],
    help: 'The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside. ' +
      'It works it out afresh every picture in a few steps (jump flooding) at a resolution of its own: choose half or quarter for a large canvas. ' +
      'With "edge" on cells the edge is as sharp as the grid, so it has steps, and a quarter grid gives rough ones; on smooth it runs between the cells.',
    in: [{ name: 'source', type: 'mono', label: 'mask', help: 'the shape: above "threshold" is inside' }],
    types: { out: { type: 'mono', label: 'distance' } },
    mask: false,
    fresh: { edge: 'smooth' },
    params: {
      threshold: { v: 0.5, min: 0, max: 1, help: 'above this value is inside the shape' },
      grid: { tab: 'Advanced', v: 'half', choice: ['fine', 'full', 'half', 'quarter'], help: 'the resolution it works at; "fine" is twice as fine as the grid of the canvas (four times the work)' },
      edge: EDGE,
    },
    hold: {
      prec: 'f32',
      scale: (c) => ({ fine: 0.5, half: 2, quarter: 4 })[c.choice('grid')] || 1,
      // Every cell remembers the nearest cell inside (x, y) and the nearest
      // cell outside (z, w), −1e6 while it knows none. The jumps halve from
      // 1024 to 1; the last pass turns the cells into a distance in pixels.
      steps: (c0) => (c0.choice('edge') === 'smooth' ? SMOOTH_EDGE : [
        { to: '', body: (c) => `  let me: vec2f = vec2f(c);
  if (${c.in('source')}.x > ${c.u('threshold')}) { return vec4f(me.x, me.y, ${NONE}, ${NONE}); }
  return vec4f(${NONE}, ${NONE}, me.x, me.y);` },
        ...[1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1].map((jump, k) => ({
          to: k % 2 === 0 ? 'b' : '',
          body: (c) => floodPass(c, k % 2 === 0 ? c.grid : c.gridB, jump),
        })),
        { to: '', body: (c) => {
          c.read(c.gridB);
          return `  let me: vec2f = vec2f(c);
  let v: vec4f = ${c.gridB}Raw(c);
  let inside: bool = length(v.xy - me) < 0.5;
  let edge: vec2f = select(v.xy, v.zw, inside);
  if (edge.x < -100000.0) { return vec4f(${UNREACHED}); }
  let cells: f32 = max(length(edge - me) - 0.5, 0.0);
  return vec4f(select(cells, -cells, inside) * ${c.scale} * U.cell);`;
        } },
      ]),
    },
    out: { out: (c) => (c.choice('edge') === 'smooth' ? smoothAt(c) : `  return ${c.grid}At(p);`) },
  },
  edge: {
    group: 'Filter', title: 'Edge Detect', also: ['Edges', 'Sobel'],
    help: 'Finds edges: 0 where the input is flat, bright where it changes quickly. A picture is first made a number (its brightness).',
    in: [{ name: 'source', type: 'mono' }],
    types: { out: 'mono' },
    params: {
      reach: { v: 2, min: 0.5, max: 40, px: true, help: 'how far apart it compares: wider finds thicker edges' },
      strength: { v: 1, min: 0, max: 20, help: 'how bright the edges are' },
    },
    out: { out: (c) => {
      const at = (x, y) => `${c.in('source', `p + vec2f(${x}, ${y}) * e`)}.x`;
      return `  let e: f32 = max(${c.u('reach')}, 0.5);
  let gx: f32 = (${at(1, -1)} + 2.0 * ${at(1, 0)} + ${at(1, 1)}) - (${at(-1, -1)} + 2.0 * ${at(-1, 0)} + ${at(-1, 1)});
  let gy: f32 = (${at(-1, 1)} + 2.0 * ${at(0, 1)} + ${at(1, 1)}) - (${at(-1, -1)} + 2.0 * ${at(0, -1)} + ${at(1, -1)});
  return vec4f(length(vec2f(gx, gy)) * 0.25 * ${c.u('strength')});`;
    } },
  },
  sharpedge: {
    group: 'Filter', title: 'Sharp Edge', also: ['Edge', 'Threshold', 'Crisp', 'Step', 'Cut', 'Hard edge', 'Antialias'],
    help: 'Cuts a soft mask at a level, with an edge one pixel of the screen wide: where it is above "level" it is 1, below it 0. ' +
      'A soft mask from a Trail, a Cache or a simulation (read "smooth") becomes as sharp as the screen again, at any size. "soft" widens the edge by that many pixels.',
    in: [{ name: 'source', type: 'mono', label: 'mask', help: 'the soft mask to cut' }],
    types: { out: 'mono' },
    params: {
      level: { v: 0.5, min: 0, max: 1, help: 'where it cuts: above this is inside' },
      soft: { v: 0, min: 0, max: 50, soft: [0, 10], help: 'how many pixels wider the edge is than one' },
    },
    out: { out: (c) => (c.lib('valueedge'), `  let v: f32 = ${c.in('source')}.x;
  return vec4f(clamp(0.5 - (${c.u('level')} - v) / (valueEdge(v) * (1.0 + max(${c.u('soft')}, 0.0))), 0.0, 1.0));`) },
  },
  sharpen: {
    group: 'Filter', title: 'Sharpen',
    help: 'Makes edges crisper: adds what the input has more than its surroundings. Of a picture it changes the colour and leaves the coverage alone.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      amount: { v: 1, min: 0, max: 5, help: 'how much to add' },
      reach: { v: 2, min: 0.5, max: 30, px: true, help: 'how wide a detail is that gets sharper' },
    },
    out: { out: (c) => {
      const at = (x, y) => c.in('source', `p + vec2f(${x}, ${y}) * e`);
      return `  let e: f32 = max(${c.u('reach')}, 0.5);
  let s: vec4f = ${c.in('source')};
  let around: vec4f = (${at(1, 0)} + ${at(-1, 0)} + ${at(0, 1)} + ${at(0, -1)}) * 0.25;
  let r: vec4f = s + (s - around) * ${c.u('amount')};
  return ${c.typeOf('source') === 'color' ? 'vec4f(max(r.rgb, vec3f(0.0)) * min(s.a, 1.0), s.a)' : 'r'};`;
    } },
  },
  dilate: {
    group: 'Filter', title: 'Dilate Erode', also: ['Dilate', 'Erode', 'Grow', 'Shrink'],
    help: 'Makes the bright parts wider ("dilate") or narrower ("erode"). It looks at about fifty places around every place, so put a Cache in front of it when its input is a long chain. "drive" changes the radius per place.',
    in: [{ name: 'source' }, DRIVE_IN('the radius')],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'dilate', choice: ['dilate', 'erode'] },
      radius: { v: 12, min: 0, max: 200, px: true, help: 'how far, in pixels' },
      drive: DRIVE('"radius"'),
    },
    out: { out: (c) => {
      const grow = c.choice('mode') !== 'erode';
      return `  var best: vec4f = ${c.in('source')};
  let e: f32 = ${driven(c, 'radius')} / 4.0;
  for (var j: i32 = -4; j <= 4; j++) {
    for (var i: i32 = -4; i <= 4; i++) {
      if (i * i + j * j > 16 || (i == 0 && j == 0)) { continue; }
      best = ${grow ? 'max' : 'min'}(best, ${c.in('source', 'p + vec2f(f32(i), f32(j)) * e')});
    }
  }
  return best;`;
    } },
  },
  mirror: {
    group: 'Filter', title: 'Mirror', gizmo: { kind: 'mirror' }, also: ['Tile', 'Repeat', 'Kaleidoscope'],
    help: 'Mirrors the input across a line, or repeats it side by side ("tile"). "x" shows the right side mirrored onto the left, "y" the lower side onto the upper, "both" does both. ' +
      '"flip" mirrors the other way round.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'x', choice: ['x', 'y', 'both', 'tile'] },
      x: { show: { mode: ['x', 'both'] }, v: 50, min: 0, max: 100, help: 'the mirror line, in % of the canvas width' },
      y: { show: { mode: ['y', 'both'] }, v: 50, min: 0, max: 100, help: 'the mirror line, in % of the canvas height' },
      flip: { show: { mode: ['x', 'y', 'both'] }, v: 'no', choice: ['no', 'yes'], help: 'mirror the other side' },
      count: { show: { mode: ['tile'] }, v: 3, min: 1, max: 16, step: 1, help: 'tile: how many times it is repeated across the canvas' },
    },
    out: { out: (c) => {
      const mode = c.choice('mode'), sign = c.choice('flip') === 'yes' ? '-' : '';
      if (mode === 'tile') {
        return `  let n: f32 = max(floor(${c.u('count')} + 0.5), 1.0);
  return ${c.in('source', 'fract(p / U.grid * n) * U.grid')};`;
      }
      return `  let mid: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
  let d: vec2f = p - mid;
  let m: vec2f = vec2f(${mode === 'y' ? 'd.x' : `${sign}abs(d.x)`}, ${mode === 'x' ? 'd.y' : `${sign}abs(d.y)`});
  return ${c.in('source', 'mid + m')};`;
    } },
  },
  crop: {
    group: 'Filter', title: 'Crop', gizmo: { kind: 'crop' }, also: ['Rectangle'],
    help: 'Keeps a rectangle of the input and clears the rest. "edge" softens the sides.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      x: { v: 50, min: 0, max: 100, help: 'the middle of the rectangle, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'the middle of the rectangle, in % of the canvas height' },
      width: { v: 60, min: 0, max: 200, help: 'in % of the canvas width' },
      height: { v: 60, min: 0, max: 200, help: 'in % of the canvas height' },
      edge: { v: 1, min: 0, max: 100, px: true, help: 'how soft the sides are' },
    },
    out: { out: (c) => `  let mid: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
  let half2: vec2f = vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.grid;
  let d: vec2f = half2 - abs(p - mid);
  let e: f32 = max(${c.u('edge')}, 0.05);
  return ${c.in('source')} * (clamp(d.x / e, 0.0, 1.0) * clamp(d.y / e, 0.0, 1.0));` },
  },
  polar: {
    group: 'Filter', title: 'Polar', gizmo: { kind: 'polar' }, also: ['UV to Polar', 'Polar to UV'],
    help: '"unwrap" lays a ring of the input out as a rectangle (the angle runs along the width, the distance from the middle up the height, so the bottom of the picture is the middle of the ring); ' +
      '"wrap" bends a rectangle into a ring. "radius" is the size of the ring.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: {
      mode: { v: 'wrap', choice: ['wrap', 'unwrap'] },
      x: { v: 50, min: 0, max: 100, help: 'the middle, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'the middle, in % of the canvas height' },
      radius: { v: 50, min: 1, max: 200, help: 'the size of the ring, in % of the canvas height' },
    },
    out: { out: (c) => {
      const mid = `vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid`, rad = `max(${c.u('radius')} * 0.01 * U.grid.y, 0.5)`;
      if (c.choice('mode') === 'unwrap') {
        return `  let ang: f32 = (p.x / U.grid.x) * 6.2831853;
  let r: f32 = (1.0 - p.y / U.grid.y) * ${rad};
  return ${c.in('source', `${mid} + vec2f(cos(ang), sin(ang)) * r`)};`;
      }
      return `  let d: vec2f = p - ${mid};
  let ang: f32 = atan2(d.y, d.x) / 6.2831853 + 0.5;
  let r: f32 = clamp(length(d) / ${rad}, 0.0, 1.0);
  return ${c.in('source', 'vec2f(ang * U.grid.x, (1.0 - r) * U.grid.y)')};`;
    } },
  },
  kernel: {
    moves: true,
    group: 'Utility', title: 'Kernel',
    help: 'Your own lines of WGSL, like a wrangle. You have a, b, c, d (the inputs here, vec4f), p (the place in cells), ' +
      'px (the place in CSS pixels), t (seconds), k1 and k2 (the sliders), and A(q) … D(q) to ask an input at another place. ' +
      'End with return vec4f(…). Write every number with a point (2.0) and give every let and var a type: let x: f32 = … ' +
      'Units: a place is in cells, and U.cell is the CSS pixels of a cell, so 10 pixels is 10.0 / U.cell. U.grid is the canvas in cells, so p / U.grid runs from 0 to 1 ' +
      '(the x, y and pos of a Pointer), and U.grid.x / U.grid.y is its shape. U.view is the canvas in CSS pixels, U.render in pixels of the picture. ' +
      'U.pointer is the mouse in cells, U.pointerDown 1 while it is pressed, U.dt the seconds of one step. A colour comes in with its coverage multiplied in (premultiplied). ' +
      'A number written as {name 40} becomes a slider with that name (eight at most); {name 40 0 200} gives it a range: every number somebody may want to move gets a name, and nobody has to read the code to tune it. As inputs for a wire they are "p:n1", "p:n2" ... in the order the code names them. Give the node a "title" that says what it makes.',
    in: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }],
    types: { out: { param: 'gives' } },
    params: {
      code: { v: 'return a;', code: true },
      gives: { v: 'color', choice: ['color', 'mono', 'vector'], help: 'what your code returns: a picture, one number (in all four), or a direction (x, y)' },
      names: { v: '', code: true, help: 'names for the inputs, with commas: "ink, flow" names a ink and b flow. In the code ink is then what a is, and ink_at(q) what A(q) is; the name stands on the port' },
      k1: { v: 0.5, min: 0, max: 1, help: 'a number for your code' },
      k2: { v: 0.5, min: 0, max: 1, help: 'a second number' },
    },
    out: { out: (c) => {
      let code = codeSliders(unnamed(c.choice('code'), inputNames({ params: { names: c.choice('names') } }, ['a', 'b', 'c', 'd'])), (k) => c.u(k), 'n').text; // (names of the inputs, and {name 40}: a slider with a name; codesliders.js)
      let pre = '  let px: vec2f = p * U.cell;\n  let t: f32 = U.time;\n';
      pre += `  let k1: f32 = ${c.u('k1')};\n  let k2: f32 = ${c.u('k2')};\n`;
      for (const n of ['a', 'b', 'c', 'd']) {
        if (new RegExp(`\\b${n}\\b`).test(code)) pre += `  let ${n}: vec4f = ${c.in(n)};\n`;
        const up = new RegExp(`\\b${n.toUpperCase()}\\(`, 'g');
        if (up.test(code)) code = code.replace(up, c.inFn(n) + '(');
      }
      // A picture with hard edges in its code (select, step, floor, if ...) is worked out at places inside the
      // pixel and averaged, so the edges it makes are as smooth as drawn ones. Where two places agree it stops.
      // Not for code with a loop (too dear), and not for a number or a direction, which is data.
      const hard = c.choice('gives') === 'color' && /\b(?:select|step|floor|ceil|round|sign)\s*\(|\bif\b/.test(code) && !/\b(?:for|while|loop)\b/.test(code);
      if (!hard) return pre + code;
      c.lib('cover');
      const one = c.fn('one', 'vec4f', () => pre + code);
      return `  let e: f32 = pixelCells();
  var first: vec4f = vec4f(0.0);
  var acc: vec4f = vec4f(0.0);
  var n: f32 = 0.0;
  for (var j: i32 = 0; j < 4; j++) {
    var o: vec2f = vec2f(-0.125, -0.375);
    if (j == 1) { o = vec2f(0.125, 0.375); }
    if (j == 2) { o = vec2f(-0.375, 0.125); }
    if (j == 3) { o = vec2f(0.375, -0.125); }
    let v: vec4f = ${one}(p + o * e);
    if (j == 0) { first = v; }
    acc = acc + v;
    n = n + 1.0;
    let d: vec4f = abs(v - first);
    if (j == 1 && max(max(d.x, d.y), max(d.z, d.w)) < 0.004) { break; }
  }
  return acc / n;`;
    } },
  },

  // --------------------------------------------------------------- convert
  convert: {
    keeps: true,
    group: 'Utility', title: 'Convert',
    also: ['Mono', 'Mono to RGB', 'Mono to RGBA', 'RGB to Mono', 'Mono to Vector', 'Vector to Mono', 'RGB to UV', 'UV to RGB', 'Channel Extract'],
    help: 'Turns one type into another. To mono: the brightness of a picture, or x of a direction; "channel" picks one channel instead. ' +
      'To vector: (x, x) from a number, red and green from a picture. To color: white with that coverage from a number, (x, y, 0) from a direction.',
    in: [{ name: 'source' }],
    types: { out: { param: 'to' } },
    params: {
      to: { v: 'mono', choice: ['mono', 'vector', 'color'] },
      channel: { tab: 'Advanced', v: 'auto', choice: ['auto', 'red', 'green', 'blue', 'alpha', 'length'], help: 'to mono: this channel instead of the brightness (red and green are x and y of a direction)' },
    },
    out: { out: (c) => {
      const to = c.choice('to'), ch = c.choice('channel');
      const pick = { red: 'v.r', green: 'v.g', blue: 'v.b', alpha: 'v.a', length: 'length(v.xy)' }[ch];
      if (to === 'mono' && pick) return `  let v: vec4f = ${c.in('source')};\n  return vec4f(${pick});`;
      return `  return ${c.convert(c.in('source'), c.typeOf('source') || 'mono', to)};`;
    } },
  },
  split: {
    keeps: true,
    group: 'Utility', title: 'Channel Split',
    help: 'The four channels of a picture as four numbers. A picture holds colour times coverage; use Premultiply first for the colour itself.',
    in: [{ name: 'source' }],
    types: { r: 'mono', g: 'mono', b: 'mono', a: { type: 'mono', label: 'mask' } },
    out: {
      r: (c) => `  return vec4f(${c.in('source')}.r);`,
      g: (c) => `  return vec4f(${c.in('source')}.g);`,
      b: (c) => `  return vec4f(${c.in('source')}.b);`,
      a: (c) => `  return vec4f(${c.in('source')}.a);`,
    },
  },
  join: {
    keeps: true,
    group: 'Utility', title: 'Channel Join',
    help: 'Four numbers as the four channels of a picture. Without "a" it is opaque.',
    in: [{ name: 'r', type: 'mono' }, { name: 'g', type: 'mono' }, { name: 'b', type: 'mono' }, { name: 'a', type: 'mono', default: 'vec4f(1.0)' }],
    types: { out: 'color' },
    out: { out: (c) => `  return vec4f(${c.in('r')}.x, ${c.in('g')}.x, ${c.in('b')}.x, ${c.in('a')}.x);` },
  },
  premultiply: {
    keeps: true,
    group: 'Utility', title: 'Premultiply',
    help: 'A picture on a wire holds colour times coverage. "premultiply" makes that from a picture that holds the colour itself; "unpremultiply" gives the colour itself back.',
    in: [{ name: 'source', type: 'color' }],
    types: { out: 'color' },
    params: { mode: { v: 'premultiply', choice: ['premultiply', 'unpremultiply'] } },
    out: { out: (c) => `  let v: vec4f = ${c.in('source')};
  return ${c.choice('mode') === 'unpremultiply' ? 'vec4f(v.rgb / max(v.a, 0.0001), v.a)' : 'vec4f(v.rgb * v.a, v.a)'};` },
  },
  null: {
    keeps: true,
    group: 'Utility', title: 'Null', help: 'Passes its input on unchanged. A place to hang wires on, and a name for a point in the graph.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    out: { out: (c) => `  return ${c.in('source')};` },
  },
  switch: {
    keeps: true,
    group: 'Utility', title: 'Switch',
    help: 'Passes one of its inputs on: 0 is a, 1 is b, 2 is c, 3 is d. Only the chosen one is worked out.',
    in: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }],
    types: { out: { widest: ['a', 'b', 'c', 'd'] } },
    params: { pick: { v: 0, min: 0, max: 3, step: 1, help: 'which input' } },
    out: { out: (c) => `  let k: f32 = ${c.u('pick')};
  if (k < 0.5) { return ${c.in('a')}; }
  if (k < 1.5) { return ${c.in('b')}; }
  if (k < 2.5) { return ${c.in('c')}; }
  return ${c.in('d')};` },
  },
  // One picture out of several. Which one is in view is kept by the runtime (scenes.js): it fills the hidden numbers,
  // and only lets the passes run that somebody sees. Two pictures as large as the canvas: the scene in view, the other one.
  scenes: {
    scenes: true,
    group: 'Utility', title: 'Scenes', also: ['Switch', 'Montage', 'Cut', 'Transition', 'Screens', 'Pages', 'Menu', 'Crossfade', 'Wipe', 'Dissolve'],
    help: 'Shows one scene out of up to ' + SCENE_SLOTS + ' and goes to another with a cut, a fade or a wipe: "pick" is the number of the scene. Put keys on "pick" for a montage in the timeline, wire the "chosen" of a Point Buttons into it for a menu, or a Page In to let the page choose. ' +
      'A scene that is not in view is not worked out, so it costs nothing and its simulations stand still. When it comes back it starts again, or goes on where it was. Wire an "age" into the "time" of a Keys and that animation plays every time the scene comes in. For a small choice without a transition there is Switch.',
    in: [...Array.from({ length: SCENE_SLOTS }, (_, i) => ({ name: 'scene' + i, type: 'color', help: `the picture that shows when "pick" is ${i}` })),
      { name: 'pattern', type: 'mono', help: 'a transition of your own: where it is light the new scene comes first. A Gradient wipes, a Noise dissolves. It takes the place of the fade or the wipe' }],
    grow: { names: Array.from({ length: SCENE_SLOTS }, (_, i) => 'scene' + i), min: 2, outs: Array.from({ length: SCENE_SLOTS }, (_, i) => 'age' + i) },
    given: ['now', ...Array.from({ length: SCENE_SLOTS }, (_, i) => 'age' + i)], // numbers of the runtime: a wire out of these may go back into a scene
    types: { out: 'color', now: 'value', ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['age' + i, 'value'])) },
    params: {
      pick: { v: 0, min: 0, max: SCENE_SLOTS - 1, step: 1, jumps: 'names', help: 'the number of the scene to show; the first is 0. Its keys jump: in the timeline they are a row of blocks' },
      transition: { v: 'fade', choice: ['cut', 'fade', 'wipe'], fixed: true, help: 'how it goes to another scene: at once, through each other, or with an edge that runs over the canvas. In a montage a cut can have its own: click it in the row of scenes above the timeline' },
      duration: { show: { transition: ['fade', 'wipe'] }, v: 0.6, min: 0, max: 10, help: 'seconds from one scene to the other. Both are worked out for that time. Another number on "pick" waits until it is over' },
      angle: { show: { transition: ['wipe'] }, v: 0, min: -180, max: 180, help: 'where a wipe goes, in degrees: 0 is to the right, 90 down' },
      soft: { show: { transition: ['fade', 'wipe'] }, v: 0.1, min: 0, max: 1, help: 'how soft the edge of a wipe or of a "pattern" is' },
      names: { v: '', text: true, asset: true, help: 'names for the scenes, with commas in between (menu, map, film): the timeline shows them' },
      ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['back' + i, { tab: 'Coming back', label: 'scene ' + i, needs: 'scene' + i, fixed: true, v: 'start again', choice: ['start again', 'go on'], help: `what scene ${i} does when it comes back into view: its simulations start again, or go on where they were` }])),
      // Filled in by the runtime: which of the two pictures is the new one, how far the transition is, the scene in
      // view, and the time each scene came into view.
      flip: { v: 0, hidden: true }, mix: { v: 1, hidden: true }, now: { v: 0, hidden: true },
      // With a transition of its own on a key of "pick" (scenes.js fills in "cuts"): which one runs now, and its angle.
      cuts: { v: 'same', choice: ['same', 'each'], hidden: true, fixed: true },
      way: { v: 0, hidden: true, when: { cuts: ['each'] } }, turn: { v: 0, hidden: true, when: { cuts: ['each'] } },
      // With a Blend Space on "pick" (scenes.js fills in "by"): every scene with a weight is in view, at most three, each
      // in a picture of its own, and the picture is their sum with these weights (one per picture).
      by: { v: 'pick', choice: ['pick', 'weights'], hidden: true, fixed: true },
      wa: { v: 1, hidden: true, when: { by: ['weights'] } }, wb: { v: 0, hidden: true, when: { by: ['weights'] } }, wc: { v: 0, hidden: true, when: { by: ['weights'] } },
      ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['in' + i, { v: -1000000, hidden: true }])),
    },
    hold: { prec: 'f16', scale: () => 1, steps: (c) => {
      const used = Array.from({ length: SCENE_SLOTS }, (_, i) => i).filter((i) => c.wired('scene' + i));
      return (used.length ? used : [0]).map((i) => ({ to: '', full: c.choice('by') === 'weights' ? 'three' : true, scene: i, body: (k) => `  return ${k.in('scene' + i)};` }));
    } },
    out: {
      out: (c) => {
        c.read(c.gridB);
        if (c.choice('by') === 'weights') {
          c.read(c.gridC);
          return `  return ${c.grid}At(p) * U.${c.id}_wa + ${c.gridB}At(p) * U.${c.id}_wb + ${c.gridC}At(p) * U.${c.id}_wc;`;
        }
        const each = c.choice('cuts') === 'each', angle = each ? `U.${c.id}_turn` : c.u('angle');
        const way = !each && c.wired('pattern') ? `clamp(${c.in('pattern')}.x, 0.0, 1.0)`
          : `clamp(0.5 - dot(p / U.grid - 0.5, dir) / (abs(dir.x) + abs(dir.y)), 0.0, 1.0)`;
        return `  let second: bool = U.${c.id}_flip > 0.5;
  if (U.${c.id}_mix >= 1.0) {
    if (second) { return ${c.gridB}At(p); }
    return ${c.grid}At(p);
  }
  let a: vec4f = ${c.grid}At(p);
  let b: vec4f = ${c.gridB}At(p);
  let k: f32 = U.${c.id}_mix * U.${c.id}_mix * (3.0 - 2.0 * U.${c.id}_mix);
` + (each ? `  let dir: vec2f = vec2f(cos(radians(${angle})), sin(radians(${angle})));
  let soft: f32 = max(${c.u('soft')}, 0.001);
  var order: f32 = ${way};
` + (c.wired('pattern') ? `  if (U.${c.id}_way > 1.5) { order = clamp(${c.in('pattern')}.x, 0.0, 1.0); }
` : '') + `  // the mattes a cut of a montage can have of its own: an iris from the middle, a dissolve in grains, the light of the new scene
  if (U.${c.id}_way > 2.5 && U.${c.id}_way < 3.5) { order = clamp(1.0 - length((p / U.grid - 0.5) * vec2f(U.grid.x / U.grid.y, 1.0)) * 1.2, 0.0, 1.0); }
  if (U.${c.id}_way > 3.5 && U.${c.id}_way < 4.5) { let g: vec2f = floor(p / 3.0); var q: vec3f = fract(vec3f(g.x, g.y, g.x) * 0.1031); q = q + dot(q, q.yzx + 33.33); order = fract((q.x + q.y) * q.z); }
  if (U.${c.id}_way > 4.5) { var n: vec4f = a; if (second) { n = b; } order = clamp(dot(n.rgb, vec3f(0.2126, 0.7152, 0.0722)), 0.0, 1.0); }
  var w: f32 = k;
  if (U.${c.id}_way > 0.5) { w = clamp((k * (1.0 + soft) - 1.0 + order) / soft, 0.0, 1.0); }
` : c.wired('pattern') || c.choice('transition') === 'wipe' ? (c.wired('pattern') ? '' : `  let dir: vec2f = vec2f(cos(radians(${c.u('angle')})), sin(radians(${c.u('angle')})));
`) + `  let soft: f32 = max(${c.u('soft')}, 0.001);
  let w: f32 = clamp((k * (1.0 + soft) - 1.0 + ${way}) / soft, 0.0, 1.0);
` : '  let w: f32 = k;\n') + `  if (second) { return mix(a, b, w); }
  return mix(b, a, w);`;
      },
      now: (c) => `  return vec4f(U.${c.id}_now);`,
      ...Object.fromEntries(Array.from({ length: SCENE_SLOTS }, (_, i) => ['age' + i, (c) => `  return vec4f(U.time - U.${c.id}_in${i});`])),
    },
  },
  // Internal: writes the number on "pick" of a Scenes down at every step, for the runtime to read back (scenes.js).
  scenepick: {
    hidden: true, group: 'Utility', title: 'Scene number', help: 'The number on "pick" of a Scenes, step by step.', in: [], types: { out: 'value' },
    params: { pick: { v: 0, min: 0, max: SCENE_SLOTS - 1, help: 'the number of the scene' } },
    state: { prec: 'f32', size: [SCENE_LOG, 1],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) { return vec4f(${c.u('pick')}, U.frame + 1.0, 0.0, 0.0); }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Internal: where on its plane a Blend Space that mixes the scenes of a Scenes is, written down at every step for
  // the runtime to read back (scenes.js): x, the step + 1, y.
  spacelog: {
    hidden: true, group: 'Utility', title: 'Blend Space place', help: 'Where a Blend Space is, step by step.', in: [{ name: 'pos', type: 'vector' }], types: { out: 'value' },
    params: { x: { v: 0.5, min: 0, max: 1 }, y: { v: 0.5, min: 0, max: 1 } },
    state: { prec: 'f32', size: [SCENE_LOG, 1],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) {
    let q: vec2f = ${c.wired('pos') ? `${c.in('pos', 'U.grid * 0.5')}.xy` : `vec2f(${c.u('x')}, ${c.u('y')})`};
    return vec4f(q.x, U.frame + 1.0, q.y, 0.0);
  }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // States with cues between them (director.js): which state it is in is kept by the runtime, worked out at every
  // fixed step in plain code. It fills the hidden numbers, as for a Page In; what comes out are numbers.
  director: {
    moves: true,
    group: 'Utility', title: 'Director', also: ['States', 'Cues', 'Flow', 'Navigation', 'Router', 'Menu logic', 'Story', 'Pages', 'Screens', 'Logic'],
    help: 'Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as "home > smoke on a if b = 0": from home to smoke when a click comes in on a, while b is 0. ' +
      'Wire its "state" into the "pick" of a Scenes and the Scenes shows the scene of that state, with a fade or a wipe that a cue may give ("with wipe 0.8"). "age" is the seconds in this state, "on0" to "on7" are 1 while it is in that state. ' +
      'What makes a cue go: "on a" (a click: an age that starts again, as the "click" of a Button), "when a > 0.5" (the moment that becomes true), "after 3" (seconds in the state) and "at end" (the comp in view has played its length). "any > home ..." goes from every state. ' +
      'The comps of the states one cue away are built in advance, so a click does not wait for them.',
    in: CUE_INPUTS.map((k) => ({ name: k, type: 'value', help: `a number the cues call "${k}": a click, a "chosen", a Page In, a slider` })),
    grow: { names: CUE_INPUTS, min: 2 },
    perState: 'on', // (the studio shows as many of these outputs as there are states)
    types: { state: 'value', age: 'value', ...Object.fromEntries(Array.from({ length: MOST_STATES }, (_, i) => ['on' + i, 'value'])) },
    params: {
      states: { v: 'home, one, two', text: true, asset: true, help: 'the names of the states, with commas in between; the first is state 0. At most ' + MOST_STATES },
      cues: { v: 'home > one on a\none > home on b\ntwo > home after 5', text: true, lines: true, asset: true, help: 'one cue a line: "from > to" and what makes it go: "on a", "when a > 0.5", "after 3" or "at end", then perhaps "if b = 1" and "with fade 0.6" (or cut, or wipe with seconds and an angle). "any" as from is every state. # starts a note' },
      start: { v: 0, min: 0, max: MOST_STATES - 1, step: 1, fixed: true, wire: false, port: false, help: 'the state it is in at the start; the first is 0' },
      ahead: { v: 'next', choice: ['next', 'asked'], fixed: true, wire: false, port: false, help: '"next" builds the comps of the states one cue away before the first picture, so a cue never waits for them. "asked" builds only the state it starts in, and the others when a cue goes there (the first picture comes sooner; a cue to a heavy comp then waits for it). For a page with many heavy states' },
      // Filled in by the runtime: the state it is in, and the time it came there.
      now: { v: 0, hidden: true }, at: { v: 0, hidden: true },
    },
    out: {
      state: (c) => `  return vec4f(U.${c.id}_now);`,
      age: (c) => `  return vec4f(U.time - U.${c.id}_at);`,
      ...Object.fromEntries(Array.from({ length: MOST_STATES }, (_, i) => ['on' + i, (c) => `  return vec4f(select(0.0, 1.0, abs(U.${c.id}_now - ${i}.0) < 0.5));`])),
    },
  },
  blendspace: {
    group: 'Utility', title: 'Blend Space', also: ['Blend', 'Mix states', 'Joystick', 'Plane', 'Weights', 'Morph', 'Worlds', 'Pad', 'XY'],
    help: 'States as points on a plane, and where "pos" is, a weight for each: together always 1. The plane is cut into triangles between the points, so at most three have a weight at once and a point far away does not count. ' +
      'Wire its "state" into the "state" of a node with states, and that node mixes its states with these weights: the state with the name of a point takes its weight (or, when no name is the same, the state with its number). ' +
      '"w0" to "w7" are the weights themselves, for any slider. A point in the middle of four (the neutral centre) has the weight alone there, and hands over to the two of a side on the way out. ' +
      'In the studio the plane on top of the panel is where you work: drag the points, keep a look on one, and drag the stick to mix. With "method" on reach every point has a circle of its own, with nearest the closest one wins, and a Scenes then goes to it with its own transition. ' +
      '"numbers" gives the points values of your own, which come out mixed as "n0" to "n3".',
    in: [{ name: 'pos', type: 'vector', help: 'where on the plane, 0 to 1 (y downwards: the "pos" of a Pointer). It replaces x and y' }],
    types: SPACE_TYPES, panel: 'plane', fresh: { places: 'live' }, tabs: { Move: true, 'As text': false },
    params: SPACE_PARAMS,
    out: {
      // As a number: the point with the most weight. Into the "state" of a node with states: the weights (states.js).
      state: (c) => `  let a: vec4f = ${blendFn(c, 0)}(p);\n  let b: vec4f = ${blendFn(c, 1)}(p);\n  var i: f32 = 0.0;\n  var m: f32 = a.x;\n` +
        [...'yzw'].map((k, j) => `  if (a.${k} > m) { m = a.${k}; i = ${j + 1}.0; }\n`).join('') + [...'xyzw'].map((k, j) => `  if (b.${k} > m) { m = b.${k}; i = ${j + 4}.0; }\n`).join('') + '  return vec4f(i);',
      ...Object.fromEntries(Array.from({ length: MOST_POINTS }, (_, i) => ['w' + i, (c) => `  return vec4f(${blendFn(c, i >> 2)}(p).${'xyzw'[i & 3]});`])),
      ...Object.fromEntries(Array.from({ length: MOST_NUMBERS }, (_, j) => ['n' + j, () => '  return vec4f(0.0);'])), // (only with live places)
    },
  },
  // Internal: a Blend Space with places that are numbers (resolveSpaces in blendspace.js). Its weights are worked out once, in two cells.
  blendlive: {
    hidden: true, group: 'Utility', title: 'Blend Space', help: 'A Blend Space whose points can be moved while it runs.', in: [{ name: 'pos', type: 'vector' }, { name: 'phase', type: 'value' }],
    types: { ...SPACE_TYPES, place: 'vector', cells: 'vector', px: 'value', py: 'value', far: 'value' },
    params: { ...SPACE_PARAMS, clock: { v: 'off', choice: ['off', 'on'] }, ...PLACE_PARAMS },
    hold: { prec: 'f32', scale: () => 1, steps: [{ to: '', size: [2, 1], body: liveKernel }] },
    out: {
      state: (c) => `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  let b: vec4f = ${c.grid}Raw(vec2i(1, 0));\n` + heaviest,
      ...Object.fromEntries(Array.from({ length: MOST_POINTS }, (_, i) => ['w' + i, (c) => `  return vec4f(${c.grid}Raw(vec2i(${i >> 2}, 0)).${'xyzw'[i & 3]});`])),
      ...Object.fromEntries(Array.from({ length: MOST_NUMBERS }, (_, j) => ['n' + j, (c) => {
        const n = pointsOf(c.choice('points')).length;
        if (j >= readNumbers(c.choice('numbers'), 1).length) return '  return vec4f(0.0);';
        return `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  let b: vec4f = ${c.grid}Raw(vec2i(1, 0));\n  return vec4f(${Array.from({ length: n }, (_, i) => `${'ab'[i >> 2]}.${'xyzw'[i & 3]} * ${c.u(`n${j}v${i}`)}`).join(' + ') || '0.0'});`; }])),
      px: (c) => `  return vec4f(${placeOf(c)}.x);`,
      py: (c) => `  return vec4f(${placeOf(c)}.y);`,
      far: (c) => (c.wired('phase') ? `  return vec4f(${c.in('phase', 'U.grid * 0.5')}.x);` : '  return vec4f(0.0);'),
      cells: (c) => `  return ${c.grid}Raw(vec2i(p));`,
      place: (c) => `  return vec4f(${placeOf(c)}, ${c.u('speed')}, ${c.u('push')});`,
    },
  },
  // Internal: how far along the points of a Blend Space are on the paths they wander. It adds up, so another speed never makes them jump.
  blendclock: {
    hidden: true, group: 'Utility', title: 'Blend Space clock', help: 'How far along the points of a Blend Space are.', in: [{ name: 'place', type: 'vector' }], types: { out: 'value' }, params: {},
    // x: how far along, y and z: where "pos" was, w: how fast it moves (it dies away in a third of a second), below 0 before it has started
    state: { prec: 'f32', size: [1, 1],
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let q: vec4f = ${c.in('place', 'U.grid * 0.5')};
  if (s.w < 0.5) { return vec4f(0.0, q.xy, 1.0); }
  let fast: f32 = max(min(length(q.xy - s.yz) / max(U.dt, 1e-5), 4.0), (s.w - 1.0) * exp(-3.0 * U.dt));
  return vec4f(s.x + U.dt * (max(q.z, 0.0) * 2.4 + max(q.w, 0.0) * fast * 7.0), q.xy, 1.0 + fast);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Internal: the weights of a Blend Space with live places at every step, for the runtime to read back: a row with the step + 1, and two rows of four weights.
  spaceweights: {
    hidden: true, group: 'Utility', title: 'Blend Space weights', help: 'The weights of a Blend Space, step by step.', in: [{ name: 'cells', type: 'vector' }], types: { out: 'value' }, params: {},
    state: { prec: 'f32', size: [SCENE_LOG, 3],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) {
    if (c.y == 0) { return vec4f(0.0, U.frame + 1.0, 0.0, 0.0); }
    return ${c.in('cells', 'vec2f(f32(c.y) - 0.5, 0.5)')};
  }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Rows, columns and grids of blocks (layout.js). It makes no picture and has no wires: the nodes that stand in a block
  // name it. The runtime works the blocks out and fills the hidden numbers of those nodes.
  layout: {
    group: 'Utility', title: 'Layout', also: ['Rows', 'Columns', 'Grid', 'Stack', 'Responsive', 'Blocks', 'Masks', 'Frame', 'Flex', 'Areas'], gizmo: { kind: 'layout' }, tabs: { Motion: false, Tall: false, 'As text': false },
    style: { gap: 'gap', pad: 'edge', inset: 'edge' }, // a new one follows the style of the project
    help: 'Divides the canvas into masks with a name: rows, columns or a grid, all dragged on the canvas itself. Pull a border, click a mask for what can be done with it, or drag it to the side of another one. A Text, Shape, Image, Film In, Camera In or Comp stands in a mask ("in"): drag it there from its node or from the list in this panel. Every place and size of that node is then a part of the mask, so everything that depends on the shape of the screen is in this one node. ' +
      'A mask can be smaller than its place, and a detail lies over the others, held to a corner of a mask or of the canvas at a fixed distance: a logo, a link, a small animation. ' +
      'A name that is there more than once is repeated: what stands in "card" shows in every card, and in the panel of that node each copy can get values of its own. ' +
      'The masks can move (Motion): they push each other aside, or flow through the picture, and always share the space between them. The output "field" is what pushes them, as a picture: light where they grow. So particles, light, letters and colours can answer to it too. ' +
      'A second arrangement for a tall screen says only what is different there: choose a tall format and drag. The masks glide from one to the other. ' +
      'The masks are material as well: the output "mask" is 1 inside them (what smoke goes around, where particles may fall), "points" is a point in the middle of each, as large as fits, with its "width" and "height" in pixels beside it, and "x", "y", "width" and "height" fit the sliders of a Shape or a Light. "about" says which mask they are of. ' +
      'It is all kept as text, one mask a line, for exact numbers and for copying.',
    types: { mask: { type: 'mono', label: 'mask' }, points: 'points', x: 'value', y: 'value', width: 'value', height: 'value', field: 'mono' },
    params: {
      rows: { tab: 'As text', v: 'row\n  column 1\n    title 2\n    menu 1\n  picture 2', text: true, lines: true, asset: true, help: 'the masks, one a line: "row", "column" or "grid 3" holds what stands further in below it; a mask is a name and a size: a part (2), 40%, 300px, or "hug", as large as the Text in it, and perhaps "min 80" or "max 400" in pixels. "at 60% right bottom" makes it smaller than its place. "detail logo 120px 60px in picture right bottom" lies over the others, in a corner. The same name again repeats that mask. # starts a note' },
      gap: { v: 2, min: 0, max: 20, soft: [0, 10], wire: false, help: 'the space between two masks, in % of the shorter side of the canvas' },
      pad: { v: 3, min: 0, max: 40, soft: [0, 15], wire: false, help: 'the space around all masks, in % of the shorter side of the canvas' },
      inset: { v: 3, min: 0, max: 40, soft: [0, 15], wire: false, onLine: 'detail', help: 'how far a detail stays from its corner, in % of the shorter side of the canvas. One that you drag somewhere else keeps its own distance, in pixels' },
      block: { label: 'about', v: '', text: true, fixed: true, wire: false, blocks: 'all masks', help: 'which mask the outputs are about: also the button Output of a mask on the canvas. "all masks": the mask and the points are of every one, and x, y, width and height of the first' },
      tall: { tab: 'As text', v: '', text: true, lines: true, asset: true, help: 'the arrangement for a tall screen: only what is different. "menu 0.6" gives a mask another size. "column" alone turns the whole. "column" with masks in it is a new division; a mask without a size keeps its own, and one you do not name comes last. Empty: one arrangement for every screen' },
      choose: { tab: 'Tall', v: BY_SHAPE, choice: [BY_SHAPE, BY_SLIDER], fixed: true, help: '"by shape": the tall arrangement comes by itself on a tall screen. "by slider": the slider "arrange" says it, so a click, keys or a Director can' },
      ratio: { tab: 'Tall', when: { choose: [BY_SHAPE] }, v: 1, min: 0.2, max: 4, wire: false, help: 'the width of the screen divided by its height: below this the tall arrangement counts. 1 is a square' },
      narrow: { tab: 'Tall', when: { choose: [BY_SHAPE] }, v: 0, min: 0, max: 4000, soft: [0, 1200], wire: false, help: 'a screen of fewer pixels wide than this has the tall arrangement as well, whatever its shape. 0 is off' },
      arrange: { tab: 'Tall', when: { choose: [BY_SLIDER] }, port: true, v: 0, min: 0, max: 1, help: '0 is the first arrangement, 1 the tall one, and between them the masks are on their way. A wire switches it in the middle: a Toggle, or the "state" of a Director' },
      glide: { tab: 'Tall', v: 0.6, min: 0, max: 10, soft: [0, 3], wire: false, help: 'the seconds the masks take from one arrangement to the other. Keys on "arrange" set their own pace' },
      flow: { tab: 'Motion', wakes: true, v: 0, min: -10000, max: 10000, soft: [0, 10], help: 'how many masks have gone by: the ones that repeat go round, one out while the next comes in, and it comes back as another one (Vary gives it other values). A grid goes by its rows. For keys, a wire or a Drive' },
      speed: { tab: 'Motion', wakes: true, v: 0, min: -10, max: 10, soft: [-1, 1], wire: false, help: 'the same by itself: how many go by in a second. Below 0 the other way' },
      push: { tab: 'Motion', wakes: true, v: 0, min: 0, max: 20, soft: [0, 5], help: 'the masks at the point below grow, and the others make room: how much larger they get' },
      pushx: { tab: 'Motion', label: 'push x', wakes: true, v: 50, min: -100, max: 200, soft: [0, 100], help: 'where it pushes, in % of the width. The "x" of a Pointer follows the mouse' },
      pushy: { tab: 'Motion', label: 'push y', wakes: true, v: 50, min: -100, max: 200, soft: [0, 100], help: 'where it pushes, in % of the height' },
      reach: { tab: 'Motion', wakes: true, v: 30, min: 1, max: 300, soft: [5, 100], help: 'how far the push reaches, in % of the shorter side of the canvas' },
      uneven: { tab: 'Motion', wakes: true, v: 0, min: 0, max: 1, help: 'how different the masks are in size, by chance. One that comes in while they flow has a size of its own' },
      swell: { tab: 'Motion', wakes: true, v: 0, min: 0, max: 1, help: 'waves that go over the masks by themselves: they grow and give way in turn' },
      pace: { tab: 'Motion', wakes: true, v: 0.1, min: 0, max: 2, soft: [0, 0.5], wire: false, help: 'how fast those waves go, in rounds a second' },
      seed: { tab: 'Motion', wakes: true, v: 1, min: 0, max: 99, step: 1, wire: false, help: 'another seed, other sizes for "uneven"' },
      ...FIELD_PARAMS,
      ...BLOCK_PARAMS, // where the blocks are, filled in by the runtime
    },
    count: blockPoints,
    names: () => [{ name: 'width', slot: 'a' }, { name: 'height', slot: 'b' }],
    out: LAYOUT_OUT,
  },
  // Internal: an input of a Director that only the video card knows, written down at every step for the runtime to read back (director.js).
  cuelog: {
    hidden: true, group: 'Utility', title: 'Cue input', help: 'A number a Director reads, step by step.', in: [{ name: 'source', type: 'value' }], types: { out: 'value' },
    params: {},
    state: { prec: 'f32', size: [SCENE_LOG, 1],
      step: (c) => `  if (abs(f32(c.x) - (U.frame - floor(U.frame / ${SCENE_LOG}.0) * ${SCENE_LOG}.0)) < 0.5) { return vec4f(${c.in('source', 'U.grid * 0.5')}.x, U.frame + 1.0, 0.0, 0.0); }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Internal: what came in at every step of the last ten seconds, for a wire with a delay whose number nobody knows
  // ahead (delay.js). Row 0 is a ring with a cell per step, each holding what came in at that step. Row 1, cell 0 is
  // the node as a whole (x: the cell that was written last, z: 1 once it has started). At its first step every cell
  // takes what comes in, so before anything is that old the wire gives its first number.
  delayline: {
    hidden: true, group: 'Utility', title: 'Delay line', help: 'What came in, so many steps ago: the delay of a wire that comes from a click, the pointer, sound or a node that remembers.',
    in: [{ name: 'source' }],
    types: { out: { from: 'source' } },
    params: { steps: { v: 0, min: 0, max: LINE - 1, step: 1, help: 'how many steps of 1/60 s ago' } },
    state: { prec: 'f32', size: [LINE, 2],
      step: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  let v: vec4f = ${c.in('source', 'U.grid * 0.5')};
  if (g.z < 0.5) {
    if (c.y > 0) { return vec4f(0.0, 0.0, 1.0, 0.0); }
    return v;
  }
  let head: i32 = (i32(g.x + 0.5) + 1) % ${LINE};
  if (c.y > 0) { return vec4f(f32(head), 0.0, 1.0, 0.0); }
  if (c.x == head) { return v; }
  return ${c.grid}Raw(c);` },
    out: { out: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  let n: i32 = clamp(i32(${c.u('steps')} + 0.5), 0, ${LINE - 1});
  return ${c.grid}Raw(vec2i((i32(g.x + 0.5) + ${LINE} - n) % ${LINE}, 0));` },
  },
  cache: {
    keeps: true,
    group: 'Utility', title: 'Cache', also: ['Bake', 'Store', 'Volume Cache', 'Voxels', 'Keep'],
    help: 'Keeps the result of everything before it in a grid, so the nodes after it do not work it out again and again. ' +
      'Put it after a long chain that several nodes read, or in front of a node that asks its input many times (Slope, Warp, Distance). Half and quarter are cheaper and softer. ' +
      'It takes a volume as well: that is kept in a box of cells, as sharp as those are, so what reads it often (a Volume Surface, points that collide) does not work it out again and again.',
    in: [{ name: 'source', takes: 'volume' }],
    types: { out: { from: 'source' } },
    params: { grid: { picture: true, v: 'full', choice: ['fine', 'full', 'half', 'quarter'], help: 'the resolution it keeps; "fine" is twice as sharp as the canvas grid (four times the memory)' },
      between: BETWEEN,
      ...Object.fromEntries(Object.entries(VOLUME_NODES.volumecache.params).map(([k, p]) => [k, { ...p, volume: true }])) }, // only for a volume
    hold: {
      prec: 'f32',
      scale: (c) => ({ fine: 0.5, half: 2, quarter: 4 })[c.choice('grid')] || 1,
      steps: [{ to: '', body: (c) => `  return ${c.in('source')};` }],
    },
    out: { out: (c) => readKept(c, { fine: 0.5, half: 2, quarter: 4 }) },
  },

  // ---------------------------------------------------------------- solver
  distance: {
    version: 2, // 1: "method" was called "solver" (migrate() renames it)
    group: 'Filter', title: 'Distance', also: ['Eikonal', 'Shortest path', 'Pathfinding', 'Arrival', 'Spread'],
    help: 'How far every place is from the seed, in pixels, going around what is expensive. It is a map, not a simulation: nothing in it travels, a Wave behind it does that. The method "steady" gets there in many small steps; "fast" has the whole map in every picture, so it follows a seed that moves. "direction" points the way back to the seed. ' +
      '"cost" is how hard a place is to cross: 1 is normal, 6 is slow ground.',
    in: [{ name: 'seed', type: 'mono', label: 'mask', help: 'where the distance is 0: every place above 0.5' }, { name: 'cost', type: 'mono', default: 'vec4f(1.0)', help: 'how hard each place is to cross' }],
    types: { distance: { type: 'mono', label: 'distance' }, direction: { type: 'vector', label: 'direction' } },
    mask: false,
    params: DISTANCE_CHOICES, // with method "fast" it is built as the node "arrival" (arrival.js)
    state: {
      prec: 'f32', init: [1e9, 1e9, 1e9, 1e9], repeat: true,
      // Jacobi relaxation without "min with yourself": a distance that is too
      // small (the seed moved, the layout jumped) grows back by itself.
      step: (c) => `  let cost: f32 = max(${c.in('cost')}.x, 0.05);
  var best: f32 = INF;
  for (var dy: i32 = -1; dy <= 1; dy++) {
    for (var dx: i32 = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) { continue; }
      let nc: vec2i = c + vec2i(dx, dy);
      if (!inGrid(nc)) { continue; }
      let w: f32 = select(1.0, 1.41421356, dx != 0 && dy != 0);
      best = min(best, ${c.grid}Raw(nc).x + w * cost);
    }
  }
  best = min(best, INF);
  if (${c.in('seed')}.x > 0.5) { best = 0.0; }
  return vec4f(best, 0.0, 0.0, 0.0);`,
    },
    out: {
      distance: (c) => `  let d: f32 = ${c.grid}Far(p);
  if (d >= INF * 0.5) { return vec4f(${UNREACHED}); }
  return vec4f(d * U.cell);`,
      // The way back to the seed, with length 1; nothing where the distance is not known.
      direction: (c) => `  let x1: f32 = ${c.grid}Far(p + vec2f(1.0, 0.0));
  let x0: f32 = ${c.grid}Far(p - vec2f(1.0, 0.0));
  let y1: f32 = ${c.grid}Far(p + vec2f(0.0, 1.0));
  let y0: f32 = ${c.grid}Far(p - vec2f(0.0, 1.0));
  if (max(max(x0, x1), max(y0, y1)) >= INF * 0.5) { return vec4f(0.0); }
  let g: vec2f = vec2f(x0 - x1, y0 - y1);
  return vec4f(g / max(length(g), 0.0001), 0.0, 0.0);`,
    },
  },
  // A block: the one place with memory that you build yourself. Begin gives
  // what End wrote one step ago, End keeps what comes in. What is wired between
  // them runs once per fixed step, on its own result. Trail, Distance and Wave
  // are blocks of this kind that come ready made.
  blockbegin: {
    begin: true, pair: 'blockend', moves: true,
    group: 'Simulate', title: 'Block Begin', also: ['Block', 'Feedback', 'Loop', 'Memory'],
    help: 'The start of a block. It gives what its Block End held one step ago, so the nodes between the two work on their own result, step after step: feedback. ' +
      'On the very first step it gives "init". Without a Block End it only passes "init" on.',
    in: [{ name: 'init', takes: 'volume', help: 'what the block starts from; nothing wired is empty' }],
    types: { out: { block: true } },
    out: {
      out: (c) => {
        const end = c.block();
        const init = c.convert(c.in('init'), c.typeOf('init'), end ? end.type : 'any');
        if (!end) return `  return ${init};`;
        // U.shift: the page scrolled since the last step, and what the block holds goes along.
        return `  if (${end.u('fresh')} > 0.5) { return ${init}; }
  return ${end.out()}(p - U.shift);`;
      },
    },
  },
  blockend: {
    end: true, pair: 'blockbegin',
    group: 'Simulate', title: 'Block End', also: ['Block', 'Feedback', 'Loop', 'Memory'],
    help: 'The end of a block. It keeps what comes in, and its Block Begin gives that back on the next step. Its output is what the block holds now. ' +
      '"iterations" runs everything between Begin and End that many times per step. ' +
      'With "type" on volume the block keeps a volume in a box of cells: a shape that grows, wears away or leaves a trail, with a Math or a Remap on its distance, a Noise in space and a Volume Combine between Begin and End.',
    in: [{ name: 'source', takes: 'volume', help: 'what the block holds after this step' }],
    types: { out: { param: 'type' } },
    params: {
      type: { v: 'color', choice: ['color', 'mono', 'vector', 'volume'], help: 'what the block holds; what comes in is converted to it. "volume": a shape or smoke in space, kept in a box of cells (wire a volume into "init" of its Block Begin)' },
      ...Object.fromEntries(Object.entries(VOLUME_END).map(([k, p]) => [k, { ...p, volume: true }])), // only for a volume (volumeblock.js)
      grid: { picture: true, v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine it remembers: "fine" is twice as fine as the grid of the canvas (four times the work), "half" is coarser and cheaper' },
      iterations: { v: 1, min: 1, max: 32, step: 1, port: false, help: 'how often the block runs in one step of 1/60 s' },
      precision: { picture: true, tab: 'Advanced', v: 'full', choice: ['full', 'half'], help: 'how exactly it remembers: "full" is 32 bits per number (distances, counts, anything that adds up), "half" is 16 bits: half the memory and faster on a phone, fine for pictures between 0 and 1, as Trail uses' },
      fresh: { v: 1, hidden: true }, // 1 on the first step of the block, filled in by the runtime
    },
    state: {
      blends: true, prec: (c) => (c.choice('precision') === 'half' ? 'f16' : 'f32'), scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      step: (c) => `  return ${c.convert(c.in('source'), c.typeOf('source'), c.choice('type'))};`,
    },
    out: { out: (c) => `  return ${c.grid}At(p);` },
  },
  trail: {
    group: 'Simulate', title: 'Trail',
    help: 'Remembers what came in and lets it fade. With a flow wired in, what it holds drifts along that flow (pixels per second): ink in a stream. "drive" changes "fade" per place: a trail that lasts longer where the drive is bright.',
    in: [{ name: 'source', help: 'what to add' }, { name: 'flow', type: 'vector', label: 'flow', help: 'a direction (x, y) in pixels per second' }, DRIVE_IN('the fade time')],
    types: { out: { from: 'source' } },
    mask: true,
    params: {
      mode: { v: 'brightest', choice: ['brightest', 'add'] },
      grid: { v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine it remembers: "fine" is twice as fine as the grid of the canvas (four times the work), "half" is coarser and cheaper' },
      fade: { v: 2, min: 0.05, max: 20, help: 'seconds before it has faded' },
      gain: { show: { mode: ['add'] }, v: 1, min: 0, max: 10, help: 'how much of the input is added per second (mode "add")' },
      drive: DRIVE('"fade"'),
      between: BETWEEN,
    },
    state: {
      blends: true, prec: 'f16', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      step: (c) => `  let v: vec2f = ${c.in('flow')}.xy / U.cell;
  let prev: vec4f = ${c.grid}At(p - U.shift - v * U.dt);
  let keep: f32 = exp(-U.dt / max(${driven(c, 'fade')}, 0.01));
  let now: vec4f = ${c.in('source')};
  return ${c.choice('mode') === 'add' ? `prev * keep + now * U.dt * ${c.u('gain')}` : 'max(prev * keep, now)'};`,
    },
    out: { out: (c) => readKept(c, { fine: 0.5, half: 2 }) },
  },
  // What makes a flow behave as a fluid: the pressure that undoes every place where the flow piles up or runs dry.
  // Jacobi rounds that carry on from the last step, as in features/smoke.js; here the flow lives in the middle of a cell.
  pressure: {
    group: 'Simulate', title: 'Pressure 2D', also: ['Fluid', 'Project', 'Divergence', 'Incompressible', 'Smoke', 'Solver'],
    help: 'Makes a flow behave as a fluid: where it piles up it is pushed aside, so it curls, and it goes around walls. "flow" is the flow put right, "pressure" the push itself. ' +
      'Put it at the end of a block that moves a flow along itself, with a Cache in front of it (it asks the flow many times). A Trail along that flow is then smoke or ink. Dive into a Smoke to see the whole of it.',
    in: [{ name: 'flow', type: 'vector', label: 'flow', help: 'the flow to put right, in pixels per second' },
      { name: 'walls', type: 'mono', label: 'mask', help: 'where nothing flows: every place above 0.5' },
      { name: 'source', type: 'mono', label: 'mask', help: 'where the flow wells up (see "blow")' }],
    types: { flow: { type: 'vector', label: 'flow' }, pressure: 'mono' },
    params: {
      blow: { v: 1.2, min: -10, max: 10, help: 'how hard the flow wells up at "source"; below 0 it is drawn in there. 0 is off' },
    },
    state: {
      prec: 'f32', repeat: true,
      step: (c) => `  if (${c.in('walls')}.x > 0.5) { return vec4f(0.0); }
  let own: vec2f = ${c.in('flow')}.xy / U.cell;
  let o: f32 = ${c.grid}Raw(c).x;
  var sum: f32 = 0.0;
  var away: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    let s: i32 = 1 - 2 * (k & 1);
    let d: vec2i = vec2i(s * (1 - k / 2), s * (k / 2));
    let to: vec2f = vec2f(d);
    if (!inGrid(c + d)) { away = away + dot(own, to); continue; } // open: it flows on past the edge, the pressure there is 0
    if (${c.in('walls', 'p + to')}.x > 0.5) { sum = sum + o; continue; } // nothing goes through a wall
    sum = sum + ${c.grid}Raw(c + d).x;
    away = away + dot((own + ${c.in('flow', 'p + to')}.xy / U.cell) * 0.5, to);
  }
  return vec4f((sum - away + ${c.in('source')}.x * ${c.u('blow')}) * 0.25);`,
    },
    out: {
      flow: (c) => `  if (${c.in('walls')}.x > 0.5) { return vec4f(0.0); }
  let o: f32 = ${c.grid}At(p).x;
  var v: vec2f = ${c.in('flow')}.xy / U.cell;
  var lo: vec2f = vec2f(o);
  var hi: vec2f = vec2f(o);
  let wl: bool = ${c.in('walls', 'p - vec2f(1.0, 0.0)')}.x > 0.5;
  let wr: bool = ${c.in('walls', 'p + vec2f(1.0, 0.0)')}.x > 0.5;
  let wu: bool = ${c.in('walls', 'p - vec2f(0.0, 1.0)')}.x > 0.5;
  let wd: bool = ${c.in('walls', 'p + vec2f(0.0, 1.0)')}.x > 0.5;
  if (!wl) { lo.x = ${c.grid}At(p - vec2f(1.0, 0.0)).x; }
  if (!wr) { hi.x = ${c.grid}At(p + vec2f(1.0, 0.0)).x; }
  if (!wu) { lo.y = ${c.grid}At(p - vec2f(0.0, 1.0)).x; }
  if (!wd) { hi.y = ${c.grid}At(p + vec2f(0.0, 1.0)).x; }
  v = v - (hi - lo) * 0.5;
  if (wl) { v.x = max(v.x, 0.0); }
  if (wr) { v.x = min(v.x, 0.0); }
  if (wu) { v.y = max(v.y, 0.0); }
  if (wd) { v.y = min(v.y, 0.0); }
  return vec4f(v * U.cell, 0.0, 0.0);`,
      pressure: (c) => `  return vec4f(${c.grid}At(p).x);`,
    },
  },
  // Smoke as one node: a block that holds the flow, with Pressure at its end, and two Trails that drift along it.
  // The numbers are those of features/smoke.js.
  smoke: {
    moves: true,
    group: 'Simulate', title: 'Smoke 2D', also: ['Fluid', 'Pyro', 'Fog', 'Ink', 'Steam', 'Smoke solver'],
    help: 'Smoke that wells up at "source", rises while it is warm, curls, and goes around "walls". The pointer stirs it. "smoke" is how thick it is, from 0 to 1: multiply a colour with it. ' +
      '"heat" is 1 where it is fresh and cools down, for a Ramp. "flow" is the stream itself, for a Trail or a Point Flow. Dive in to see the small nodes it is made of.',
    in: [{ name: 'source', type: 'mono', label: 'mask', help: 'where smoke comes from: a Shape, the letters of a Text. A soft edge leaves no line in the smoke' },
      { name: 'walls', type: 'mono', label: 'mask', help: 'what the smoke goes around' }],
    types: { smoke: { type: 'mono', label: 'mask' }, heat: 'mono', flow: { type: 'vector', label: 'flow' } },
    params: SMOKE,
    out: { smoke: () => '  return vec4f(0.0);', heat: () => '  return vec4f(0.0);', flow: () => '  return vec4f(0.0);' },
    inside: {
      nodes: {
        in: { type: 'subin', x: 40, y: 300, ports: [{ name: 'source', help: 'where smoke comes from' }, { name: 'walls', help: 'what the smoke goes around' }], knobs: Object.entries(SMOKE).map(([name, p]) => ({ name, ...p })) },
        // the flow: moved along itself, plus the forces, made a fluid by Pressure
        begin: { type: 'blockbegin', x: 340, y: 40, block: 'end' },
        back: { type: 'math', x: 600, y: 130, params: { op: 'multiply', value: -0.016667 } }, // one step of 1/60 s back
        move: { type: 'warp', x: 860, y: 40, params: { amount: 1 } },
        add: { type: 'math', x: 1380, y: 40, params: { op: 'expression', expr: 'a * 0.9975 + b + c + d' } },
        hold: { type: 'cache', x: 1640, y: 40 },
        press: { type: 'pressure', x: 1900, y: 40, ports: ['blow'] },
        end: { type: 'blockend', x: 2160, y: 40, params: { type: 'vector' } },
        // the forces: heat rises, eddies, the pointer stirs
        lift: { type: 'math', x: 860, y: 300, params: { op: 'expression', expr: 'a * min(b * 2, 1) * c * -0.016667' } },
        up: { type: 'join', x: 1120, y: 300 },
        eddy: { type: 'noise', x: 860, y: 480, params: { scale: 67, speed: 0.25, layers: '1' } },
        turn: { type: 'math', x: 1120, y: 480, params: { op: 'expression', expr: 'a * min(b * 2, 1) * c * 0.011167' } },
        hand: { type: 'cursor', x: 860, y: 660, params: { radius: 70 } },
        push: { type: 'math', x: 1120, y: 660, params: { op: 'expression', expr: 'a * b * 0.166667' } },
        // the smoke and its heat drift along the flow
        wisp: { type: 'noise', x: 340, y: 840, params: { scale: 36, speed: 0.9, layers: '1' } },
        give: { type: 'math', x: 600, y: 840, params: { op: 'expression', expr: 'b * (0.25 + 1.5 * a * a)', value: 0 } },
        thick: { type: 'trail', x: 1900, y: 480, params: { mode: 'add' }, ports: ['fade', 'gain'] },
        warm: { type: 'trail', x: 1900, y: 720, params: { mode: 'brightest', fade: 2.5 } },
        cover: { type: 'math', x: 2160, y: 480, params: { op: 'expression', expr: '(1 - 1 / (1 + a * 1.1 + a * a * 0.6 + a * a * a * 0.22)) * (1 - b)', value: 0 } }, // 1 - exp(-1.1 a), and not in the walls
        out: { type: 'subout', x: 2440, y: 480, ports: [{ name: 'smoke' }, { name: 'heat' }, { name: 'flow' }] },
      },
      wires: [
        ['begin.out', 'back.a'], ['begin.out', 'move.source'], ['back.out', 'move.by'],
        ['move.out', 'add.a'], ['up.out', 'add.b'], ['turn.out', 'add.c'], ['push.out', 'add.d'],
        ['add.out', 'hold.source'], ['hold.out', 'press.flow'], ['in.walls', 'press.walls'], ['in.source', 'press.source'], ['in.blow', 'press.p:blow'], ['press.flow', 'end.source'],
        ['warm.out', 'lift.a'], ['thick.out', 'lift.b'], ['in.rise', 'lift.c'], ['lift.out', 'up.g'],
        ['eddy.flow', 'turn.a'], ['thick.out', 'turn.b'], ['in.curl', 'turn.c'], ['hand.motion', 'push.a'], ['in.stir', 'push.b'],
        ['wisp.out', 'give.a'], ['in.source', 'give.b'], ['give.out', 'thick.source'], ['end.out', 'thick.flow'], ['in.fade', 'thick.p:fade'], ['in.amount', 'thick.p:gain'],
        ['in.source', 'warm.source'], ['end.out', 'warm.flow'], ['thick.out', 'cover.a'], ['in.walls', 'cover.b'],
        ['cover.out', 'out.smoke'], ['warm.out', 'out.heat'], ['end.out', 'out.flow'],
      ].map(([from, to]) => ({ from: from.split('.'), to: to.split('.') })),
    },
  },
  timefilter: {
    group: 'Simulate', title: 'Time Filter', also: ['Spring', 'Overshoot', 'Bounce', 'Change', 'Difference', 'Motion detect', 'Time Blend', 'Lag', 'Smooth in time', 'Temporal', 'Peak hold', 'Attack Release', 'Freeze', 'Hold'],
    help: 'Smooths a picture or a number over time: every place follows what comes in with a delay. "rise" is the seconds it takes to follow upwards, "fall" downwards ' +
      '(a short rise and a long fall holds peaks). Where "hold" is above 0.5 the place stands still. 0 follows at once. ' +
      'With "as" on "spring" every place goes to what comes in as on a spring: it shoots past and swings back. On "change" it gives what differs from a moment ago: only what moves shows.',
    in: [
      { name: 'source', help: 'what to follow' },
      { name: 'hold', type: 'mono', label: 'mask', default: 'vec4f(0.0)', help: 'where it freezes: above 0.5 a place keeps what it has' },
    ],
    types: { out: { from: 'source' } },
    mask: true,
    params: {
      grid: { v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine it remembers: "half" is coarser and cheaper' },
      rise: { v: 0.3, min: 0, max: 10, help: 'seconds to follow a rise' },
      fall: { v: 0.3, min: 0, max: 10, help: 'seconds to follow a fall' },
      between: BETWEEN,
      as: { v: 'follow', choice: ['follow', 'spring', 'change'], help: '"follow" goes after what comes in, smoothly. "spring" goes after it as on a spring, in the time of "rise": it shoots past and swings back ("bounce"). "change" gives how much a place differs from what it was a moment ago ("rise" and "fall" are how long that moment is): what stands still is black' },
      bounce: { show: { as: ['spring'] }, when: { as: ['spring'] }, port: true, late: true, v: 0.5, min: 0, max: 1, help: 'for "spring": how far it shoots past. 0 arrives without swinging, 1 keeps swinging for a long time' },
    },
    state: {
      blends: true, prec: 'f32', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      // A spring keeps how fast every place goes too, in a grid of its own ("v"): the speed first, then the place with it.
      // "change" keeps what differs too ("d"): what comes in now, less what was kept of a moment ago, before that follows.
      // The largest of its four is the cover, so a colour that changes shows as a colour and a mask that changes as a mask.
      steps: (c) => (c.choice('as') === 'change' ? [
        { to: 'd', body: (c) => { c.read(c.grid); return `  if (U.frame < 0.5) { return vec4f(0.0); }
  let d: vec4f = abs(${c.in('source')} - ${c.grid}At(p - U.shift));
  return vec4f(d.xyz, max(max(d.x, d.y), max(d.z, d.w)));`; } },
        { to: '', body: (c) => NODES.timefilter.state.step(c) },
      ] : c.choice('as') !== 'spring' ? null : [
        { to: 'v', body: (c) => { c.read(c.grid); return `  let at: vec4f = ${c.grid}At(p - U.shift);
  let v: vec4f = ${c.grid}_vAt(p - U.shift);
  if (U.frame < 0.5 || ${c.in('hold')}.x > 0.5) { return vec4f(0.0); }
  let w: f32 = min(6.0 / max(${c.u('rise')}, 0.0001), 1.0 / U.dt);
  return (v + (${c.in('source')} - at) * w * w * U.dt) * exp(-2.0 * (1.0 - 0.93 * ${c.u('bounce')}) * w * U.dt);`; } },
        { to: '', body: (c) => { c.read(`${c.grid}_v`); return `  let at: vec4f = ${c.grid}At(p - U.shift);
  if (U.frame < 0.5) { return ${c.in('source')}; }
  return at + ${c.grid}_vAt(p - U.shift) * U.dt;`; } },
      ]),
      step: (c) => `  let prev: vec4f = ${c.grid}At(p - U.shift);
  let now: vec4f = ${c.in('source')};
  if (U.frame < 0.5) { return now; }
  let kr: f32 = 1.0 - exp(-3.0 * U.dt / max(${c.u('rise')}, 0.0001));
  let kf: f32 = 1.0 - exp(-3.0 * U.dt / max(${c.u('fall')}, 0.0001));
  let k: vec4f = mix(vec4f(kf), vec4f(kr), step(prev, now));
  return select(prev + (now - prev) * k, prev, ${c.in('hold')}.x > 0.5);`,
    },
    out: { out: (c) => (c.choice('as') === 'change' ? (c.read(`${c.grid}_d`), `  return ${c.grid}_dAt(p);`) : readKept(c, { fine: 0.5, half: 2 })) },
  },
  // ----------------------------------------------------------------- points
  // Points without memory: each one follows from its row number and the time.
  pattern: {
    group: 'Points', title: 'Point Pattern', also: ['Points', 'Grid', 'Hex', 'Ring', 'Spiral', 'Dots', '2D', 'Point Pattern 3D', 'Sphere', 'Box', 'Helix', 'Ball', '3D'],
    gizmo: { kind: 'space', only: { pattern: IN_SPACE } },
    help: 'Makes points in a pattern. Flat, in the plane of the canvas: a grid, a hex grid, a line, a circle, rings around each other, a spiral, a filled disc, or spread at random. Or in space: a sphere, a grid with layers, a helix, spread in a box ("random 3d") or in a ball. Put a Camera after those, or the depth does not show. Points are no picture by themselves: wire them into Render Points, or press Display on this node to see them as they are (a preview of the moment).',
    types: { out: 'points' },
    params: {
      pattern: { v: 'grid', choice: ['grid', 'hex', 'line', 'circle', 'rings', 'spiral', 'disc', 'random', ...IN_SPACE], help: 'how the points lie; "rings" are circles around each other, and the last five are shapes in space' },
      columns: { show: { pattern: ['grid', 'hex', 'grid 3d'] }, v: 24, min: 1, max: 400, step: 1, port: false, help: 'for "grid" and "hex": points next to each other' },
      rows: { show: { pattern: ['grid', 'hex', 'grid 3d'] }, v: 14, min: 1, max: 400, step: 1, port: false, help: 'for "grid" and "hex": points below each other' },
      layers: { when: { pattern: ['grid 3d'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid 3d": points behind each other' },
      count: { show: { pattern: ['line', 'circle', 'spiral', 'disc', 'random', 'sphere', 'helix', 'random 3d', 'ball'] }, v: 600, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'for every other pattern: how many points' },
      rings: { when: { pattern: ['rings'] }, late: true, v: 6, min: 1, max: 200, soft: [1, 20], step: 1, port: false, help: 'for "rings": how many circles there are around the point in the middle' },
      each: { when: { pattern: ['rings'] }, late: true, v: 6, min: 1, max: 60, soft: [1, 16], step: 1, port: false, help: 'for "rings": how many points every next ring has more. 6 keeps them equally far apart' },
      turns: { show: { pattern: ['spiral', 'helix'] }, v: 4, min: 0, max: 60, help: 'for "spiral" and "helix": how many times it goes round' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      depth: { when: { pattern: IN_SPACE }, port: true, tab: 'Place', v: 80, min: 0, max: 300, help: 'how deep it is, in % of the canvas height (a sphere and a helix are as deep as they are wide)' },
      size: { tab: 'Point', v: 3, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels' },
      colour: { tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      budget: { show: { pattern: ['line', 'circle', 'spiral', 'disc', 'random', 'sphere', 'helix', 'random 3d', 'ball'] }, tab: 'Point', v: 'as it says', choice: ['as it says', 'by target'], help: 'how many points "count" means. "by target": that many on the Desktop target, a twelfth on Web (a phone) and a third more on Render. Fewer points are larger, so they cover as much' },
      seed: { show: { pattern: ['random', 'random 3d', 'ball'] }, tab: 'Point', v: 1, min: 0, max: 99, step: 1, help: 'for "random" and "ball": another seed, other places' },
    },
    laid: (get) => (['grid', 'hex', 'grid 3d'].includes(get('pattern')) ? Math.max(1, Math.round(get('columns'))) : 0),
    count: (get) => (get('pattern') === 'rings' ? ringsOf(get).total : ['grid', 'hex'].includes(get('pattern')) ? Math.max(1, Math.round(get('columns'))) * Math.max(1, Math.round(get('rows'))) : Math.max(1, Math.round(get('count')))),
    out: { out: (c) => pointPattern(c, '0.0', {
      grid: PLACE.grid,
      hex: `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 1.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 1.0);
  let cy: f32 = floor(k / cols);
  let cx: f32 = k - cy * cols + (cy - floor(cy * 0.5) * 2.0) * 0.5; // every other row half a step along
  at = vec3f(((cx + 0.25) / cols - 0.5) * box.x, (select(0.5, cy / max(rows - 1.0, 1.0), rows > 1.5) - 0.5) * box.y, 0.0);
`,
      line: `  at = vec3f((select(0.5, k / max(n - 1.0, 1.0), n > 1.5) - 0.5) * box.x, 0.0, 0.0);
`,
      circle: `  let ang: f32 = k / n * 6.2831853;
  at = vec3f(sin(ang) * box.x, -cos(ang) * box.y, 0.0) * 0.5;
`,
      rings: `  let more: f32 = max(floor(${c.choice('pattern') === 'rings' ? c.u('each') : '1.0'} + 0.5), 1.0);
  let j: f32 = k - 1.0; // the one in the middle, then ring 1 with "each" points, ring 2 with twice as many, and so on
  var ring: f32 = floor(0.5 + 0.5 * sqrt(1.0 + 8.0 * max(j, 0.0) / more));
  if (more * ring * (ring + 1.0) * 0.5 <= j) { ring = ring + 1.0; }
  if (more * ring * (ring - 1.0) * 0.5 > j) { ring = ring - 1.0; }
  let ang: f32 = (j - more * ring * (ring - 1.0) * 0.5) / max(more * ring, 1.0) * 6.2831853;
  if (k > 0.5) { at = vec3f(sin(ang) * box.x, -cos(ang) * box.y, 0.0) * 0.5 * ring / max(floor(${c.choice('pattern') === 'rings' ? c.u('rings') : '1.0'} + 0.5), 1.0); }
`,
      spiral: `  let along: f32 = (k + 0.5) / n;
  let ang: f32 = along * ${c.u('turns')} * 6.2831853;
  at = vec3f(sin(ang) * box.x, -cos(ang) * box.y, 0.0) * 0.5 * along;
`,
      disc: `  let ang: f32 = ${GOLDEN};
  at = vec3f(cos(ang) * box.x, sin(ang) * box.y, 0.0) * 0.5 * sqrt((k + 0.5) / n);
`,
      random: `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  at = vec3f((vec2f(rnd(i, s, 21u), rnd(i, s, 22u)) - 0.5) * box.xy, 0.0);
`,
    }) },
  },
  pattern3d: {
    group: 'Points', title: 'Point Pattern 3D', also: ['Points', 'Sphere', 'Box', 'Helix', 'Volume', 'Ball', '3D'], gizmo: { kind: 'space' },
    help: 'Makes points in a shape in space: a sphere, a grid with layers, a helix, or spread at random in a box or a ball. Seen from the front the depth does not show: put a Camera after it. Wire the points into Render Points.',
    types: { out: 'points' },
    params: {
      pattern: { v: 'sphere', choice: ['sphere', 'grid', 'helix', 'random', 'ball'] },
      count: { show: { pattern: ['sphere', 'helix', 'random', 'ball'] }, v: 600, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'how many points (not for "grid")' },
      columns: { show: { pattern: ['grid'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid": points next to each other' },
      rows: { show: { pattern: ['grid'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid": points below each other' },
      layers: { show: { pattern: ['grid'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid": points behind each other' },
      turns: { show: { pattern: ['helix'] }, v: 6, min: 0, max: 60, help: 'for "helix": how many times it goes round' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      depth: { tab: 'Place', v: 80, min: 0, max: 300, help: 'how deep it is, in % of the canvas height (a sphere and a helix are as deep as they are wide)' },
      size: { tab: 'Point', v: 3, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels' },
      colour: { tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      budget: { show: { pattern: ['sphere', 'helix', 'random', 'ball'] }, tab: 'Point', v: 'as it says', choice: ['as it says', 'by target'], help: 'how many points "count" means. "by target": that many on the Desktop target, a twelfth on Web (a phone) and a third more on Render. Fewer points are larger, so they cover as much' },
      seed: { show: { pattern: ['random', 'ball'] }, tab: 'Point', v: 1, min: 0, max: 99, step: 1, help: 'for "random" and "ball": another seed, other places' },
    },
    laid: (get) => (get('pattern') === 'grid' ? Math.max(1, Math.round(get('columns'))) : 0),
    count: (get) => (get('pattern') === 'grid' ? Math.max(1, Math.round(get('columns'))) * Math.max(1, Math.round(get('rows'))) * Math.max(1, Math.round(get('layers'))) : Math.max(1, Math.round(get('count')))),
    out: { out: (c) => pointPattern(c, c.u('depth'), {
      sphere: `  let up: f32 = 1.0 - 2.0 * (k + 0.5) / n;
  let ring: f32 = sqrt(max(1.0 - up * up, 0.0));
  let ang: f32 = ${GOLDEN};
  at = vec3f(cos(ang) * ring * box.x, up * box.y, sin(ang) * ring * box.x) * 0.5;
  nrm = normalize(vec3f(cos(ang) * ring, up, sin(ang) * ring) / max(box.xyx, vec3f(0.0001)) + vec3f(0.0, 0.0, 0.0000001)); // outwards
`,
      grid: `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 1.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 1.0);
  let lays: f32 = max(floor(${c.u('layers')} + 0.5), 1.0);
  let cz: f32 = floor(k / (cols * rows));
  let rest: f32 = k - cz * cols * rows;
  let cy: f32 = floor(rest / cols);
  let cx: f32 = rest - cy * cols;
  at = (vec3f(select(0.5, cx / max(cols - 1.0, 1.0), cols > 1.5), select(0.5, cy / max(rows - 1.0, 1.0), rows > 1.5), select(0.5, cz / max(lays - 1.0, 1.0), lays > 1.5)) - 0.5) * box;
`,
      helix: `  let along: f32 = (k + 0.5) / n;
  let ang: f32 = along * ${c.u('turns')} * 6.2831853;
  at = vec3f(cos(ang) * box.x * 0.5, (along - 0.5) * box.y, sin(ang) * box.x * 0.5);
  nrm = vec3f(cos(ang), 0.0, sin(ang)); // away from the axis
`,
      random: `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  at = (vec3f(rnd(i, s, 21u), rnd(i, s, 22u), rnd(i, s, 23u)) - 0.5) * box;
`,
      ball: `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  let up: f32 = 1.0 - 2.0 * rnd(i, s, 21u);
  let ring: f32 = sqrt(max(1.0 - up * up, 0.0));
  let ang: f32 = rnd(i, s, 22u) * 6.2831853;
  at = vec3f(cos(ang) * ring, up, sin(ang) * ring) * 0.5 * box * pow(rnd(i, s, 23u), 0.3333333);
  nrm = vec3f(cos(ang) * ring, up, sin(ang) * ring); // away from the middle
`,
    }) },
  },
  edgepoints: {
    group: 'Points', title: 'Points on Edge', also: ['Outline', 'Contour', 'Trace', 'Edge', 'Path'],
    help: 'Puts points on the edge of a picture: where it crosses "level" (the outline of a Shape, of letters, a contour line of a Noise). ' +
      'Every point tries a few short lines at random and stops where one crosses the edge; one that finds no edge is left out. The points have no order along the edge: they are not a path yet.',
    in: [{ name: 'source', type: 'mono', label: 'source', help: 'the picture whose edge is wanted: a Shape, a Text, a Noise' }],
    types: { out: 'points' },
    params: {
      count: { v: 4000, min: 1, max: 100000, step: 1, port: false, help: 'how many points look for the edge' },
      level: { v: 0.5, min: 0, max: 1, help: 'the edge is where the picture crosses this value' },
      reach: { v: 80, min: 4, max: 600, px: true, help: 'how long the lines are that look for the edge, in pixels: longer finds an edge more often, shorter spreads the points more evenly' },
      size: { v: 1.5, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels' },
      colour: { v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other places' },
      spread: { late: true, v: 0, min: 0, max: 200, px: true, help: 'how wide the band of points is, in pixels: 0 is a thin line on the edge, more scatters the points to both sides of it' },
      soft: { late: true, v: 0, min: 0, max: 1, help: 'the points at the outside of the band fade: 0 is as bright all across, 1 fades to nothing at the border of the band' },
    },
    count: (get) => Math.max(1, Math.round(get('count'))),
    out: { out: (c) => {
      const m = (at) => (c.wired('source') ? `(${c.in('source', at)}.x - lvl)` : '-1.0');
      return `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 131u;
  let lvl: f32 = ${c.u('level')};
  var lo: vec2f = vec2f(0.0);
  var hi: vec2f = vec2f(0.0);
  var ok: f32 = 0.0;
  for (var t: u32 = 0u; t < 6u; t++) {
    let a: vec2f = vec2f(rnd(i, s + t, 41u), rnd(i, s + t, 42u)) * U.grid;
    let ang: f32 = rnd(i, s + t, 43u) * 6.2831853;
    let b: vec2f = a + vec2f(cos(ang), sin(ang)) * ${c.u('reach')};
    let ma: f32 = ${m('a')};
    let mb: f32 = ${m('b')};
    if (ok < 0.5 && ma * mb < 0.0) { ok = 1.0; if (ma < 0.0) { lo = a; hi = b; } else { lo = b; hi = a; } }
  }
  // Halve the line until the crossing is found: lo stays outside, hi inside.
  for (var k: i32 = 0; k < 7; k++) {
    let mid: vec2f = (lo + hi) * 0.5;
    if (${m('mid')} < 0.0) { lo = mid; } else { hi = mid; }
  }
  var at: vec2f = (lo + hi) * 0.5;
  let dir: vec2f = hi - lo; // points into the shape; the edge runs across it
  // A band: along the way across the edge, a random way to either side.
  let across: f32 = (rnd(i, s, 51u) * 2.0 - 1.0) * ${c.u('spread')};
  at = at + normalize(dir + vec2f(0.000001, 0.0)) * across;
  let fade: f32 = 1.0 - ${c.u('soft')} * abs(across) / max(${c.u('spread')}, 0.0001);
  var q: Point = mkPoint(vec3f(at, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')} * fade, fade), ${c.u('size')} * ok, atan2(dir.y, dir.x) + 1.5707963, f32(i), 0.0);
  q.nrm = vec3f(-normalize(dir + vec2f(0.000001, 0.0)), 0.0); // across the edge, out of the shape
  return q;`;
    } },
  },
  scatter: {
    group: 'Points', title: 'Scatter', also: ['Points from mask', 'Spread', 'Random points'],
    help: 'Spreads points at random where the mask is: many where it is 1, none where it is 0. Without a mask they fall over the whole canvas. ' +
      'Every point tries a few places; one that finds none is left out, so a small mask gives fewer points than "count".',
    in: [{ name: 'mask', type: 'mono', label: 'mask', help: 'where points may fall: a Shape, the letters of a Text, a Noise' }],
    types: { out: 'points' },
    params: {
      count: { v: 3000, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'how many points try to find a place' },
      size: { v: 2, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels' },
      colour: { v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other places' },
      depth: { late: true, wakes: true, v: 0, min: 0, max: 400, soft: [0, 100], help: 'spreads them in depth too, in % of the canvas height, half in front of the canvas and half behind it: the letters of a Text become solid letters of points' },
    },
    count: (get) => Math.max(1, Math.round(get('count'))),
    out: { out: (c) => `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 131u;
  var at: vec2f = vec2f(0.0);
  var ok: f32 = 0.0;
  for (var t: u32 = 0u; t < 8u; t++) {
    let cand: vec2f = vec2f(rnd(i, s + t, 31u), rnd(i, s + t, 32u)) * U.grid;
    let m: f32 = ${c.wired('mask') ? `${c.in('mask', 'cand')}.x` : '1.0'};
    if (ok < 0.5 && m > rnd(i, s + t, 33u)) { at = cand; ok = 1.0; }
  }
  return mkPoint(vec3f(at, ${c.has('depth') ? `(rnd(i, s, 34u) - 0.5) * ${c.u('depth')} * U.grid.y * 0.01` : '0.0'}), 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')}, 1.0), ${c.u('size')} * ok, 0.0, f32(i), 0.0);` },
  },
  effector: {
    group: 'Points', title: 'Point Effector', also: ['Effector', 'Displace points', 'Move points', 'Colour points', 'Transform per point', 'MoGraph'],
    help: 'Changes points with pictures: each point reads the inputs at its own place. "move" pushes it aside, "lift" pushes it along a direction, ' +
      '"size" makes it larger or smaller and "colour" colours it. An input with nothing wired in does nothing. ' +
      '"along" says which way "lift" pushes: "depth" towards you (for a Camera), "normal" the way the point faces outwards (a Point Pattern in space and Points on Edge give that, a Point Normal makes it), ' +
      '"velocity" the way it moves, "from a place" away from a place, "direction" a way of your own. "read at" picks where the pictures are read: at the point, or at its home (where it was made), so the picture does not slide under a point that moves.',
    in: [
      { name: 'points', type: 'points', help: 'the points to change' },
      { name: 'move', type: 'vector', label: 'direction', help: 'a direction (x, y), for example the "flow" of a Noise' },
      { name: 'lift', type: 'mono', help: 'how far along "along" (towards the viewer, unless you choose another way): 0 stays, 1 goes "height" far' },
      { name: 'size', type: 'mono', help: 'the size of a point: 0 is gone, 1 leaves it' },
      { name: 'colour', type: 'color', help: 'the colour of a point' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'where the node works, read at the same place as the pictures: 1 is fully, 0 leaves the point as it was' },
    ],
    types: { out: 'points' },
    params: {
      amount: { v: 40, min: 0, max: 400, px: true, help: 'for "move": how far, in "unit", for a direction of length 1' },
      height: { v: 120, min: -600, max: 600, px: true, help: 'for "lift": how far forward, in "unit", where the input is 1' },
      unit: { v: 'pixels', choice: ['pixels', 'own size', '% of canvas'], help: 'what "amount" and "height" counts in: pixels, parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), or % of the canvas height (the same picture at any resolution)' },
      scale: { v: 1, min: 0, max: 1, help: 'for "size": how much the input counts' },
      tint: { v: 1, min: 0, max: 1, help: 'for "colour": how much the input counts' },
      colourway: { v: 'multiply', choice: ['multiply', 'replace', 'switch'], help: 'for "colour": "multiply" colours the point through the picture, so a dark point stays dark (ink times red is ink). "replace" puts the colour of the picture in its place, as far as the picture covers it, times "tint". "switch" never mixes: a point takes the colour of the picture whole where it covers more than half, and keeps its own elsewhere; a "mask" then switches too' },
      along: { v: 'depth', choice: ['depth', 'normal', 'velocity', 'from a place', 'direction'], help: 'which way "lift" pushes a point' },
      readat: { v: 'place', choice: ['place', 'home'], help: 'where a point reads the pictures: where it is now, or at its home (where it was made or born)' },
      fx: { show: { along: ['from a place'] }, late: true, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas width' },
      fy: { show: { along: ['from a place'] }, late: true, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas height' },
      fz: { show: { along: ['from a place'] }, late: true, v: 0, min: -300, max: 300, help: 'for "from a place": how far towards you the place lies, in % of the canvas height' },
      dx: { show: { along: ['direction'] }, late: true, v: 0, min: -1, max: 1, help: 'for "direction": to the right' },
      dy: { show: { along: ['direction'] }, late: true, v: -1, min: -1, max: 1, help: 'for "direction": downwards (-1 is up)' },
      dz: { show: { along: ['direction'] }, late: true, v: 0, min: -1, max: 1, help: 'for "direction": towards you' },
    },
    reads: (get, wired) => [...(wired('lift') && get('along') === 'normal' ? ['nrm'] : []), ...(get('readat') === 'home' ? ['home'] : [])],
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
  let at: vec2f = ${c.choice('readat') === 'home' ? 'q.home.xy' : 'q.pos.xy'};
${c.wired('mask') ? `  let was: Point = q;
` : ''}${c.wired('lift') && c.choice('along') !== 'depth' ? `  let way: vec3f = ${{
  normal: 'q.nrm',
  velocity: 'q.vel / max(length(q.vel), 0.0001)',
  'from a place': `normalize(q.pos - vec3f(vec2f(${c.u('fx')}, ${c.u('fy')}) * 0.01 * U.grid, ${c.u('fz')} * 0.01 * U.grid.y) + vec3f(0.0, 0.0, 0.0000001))`,
  direction: `vec3f(${c.u('dx')}, ${c.u('dy')}, ${c.u('dz')})`,
}[c.choice('along')]};
  q.pos = q.pos + way * (${c.in('lift', 'at')}.x * ${farOf(c, 'height')});
` : c.wired('lift') ? `  q.pos = q.pos + vec3f(0.0, 0.0, ${c.in('lift', 'at')}.x * ${farOf(c, 'height')});
` : ''}${
  c.wired('move') ? `  q.pos = q.pos + vec3f(${c.in('move', 'at')}.xy * ${farOf(c, 'amount')}, 0.0);
` : ''}${
  c.wired('size') ? `  q.size = q.size * mix(1.0, max(${c.in('size', 'at')}.x, 0.0), ${c.u('scale')});
` : ''}${
  c.wired('colour') ? { multiply: `  q.col = q.col * mix(vec4f(1.0), ${c.in('colour', 'at')}, ${c.u('tint')});
`, replace: `  let paint: vec4f = ${c.in('colour', 'at')};
  q.col = mix(q.col, vec4f(paint.rgb / max(paint.a, 0.0001) * q.col.a, q.col.a), clamp(paint.a, 0.0, 1.0) * ${c.u('tint')});
`, switch: `  let paint: vec4f = ${c.in('colour', 'at')};
  q.col = select(q.col, vec4f(paint.rgb / max(paint.a, 0.0001) * q.col.a, q.col.a), clamp(paint.a, 0.0, 1.0) * ${c.u('tint')} >= 0.5);
` }[c.choice('colourway')] : ''}${c.wired('mask') ? `  let m: f32 = clamp(${c.in('mask', 'at')}.x, 0.0, 1.0);
  q.pos = mix(was.pos, q.pos, m);
  q.size = mix(was.size, q.size, m);
  q.col = ${c.wired('colour') && c.choice('colourway') === 'switch' ? 'select(was.col, q.col, m >= 0.5)' : 'mix(was.col, q.col, m)'};
` : ''}  return q;` },
  },
  pointstyle: {
    counts: 'points',
    group: 'Points', title: 'Point Style', also: ['Attribute', 'Per point', 'Copy to Points', 'Size by', 'Colour by', 'pscale', 'Cd', 'Text animator', 'Transform per letter', 'Turn per letter'],
    help: 'Reads one number of every point and makes a look of it. "by" picks the number: "a", "b", "c" and "d" are the four numbers a point carries for itself, and "name" reads one of them by the name its writer gave it (a Point Buttons writes hover, on and press; a Point Attribute any name), ' +
      '"row" runs from 0 at the first point to 1 at the last, "random" is a chance per point, "age" is how far a point is in its life (in seconds when it lives for ever). ' +
      '"low" and "high" say which values count as 0 and 1; in between, the size, the colour, the turn, the place and the opacity of the point go from as they were to what the knobs say. ' +
      'Wire a picture into "drive", such as a Falloff or a Noise, and every point reads its number from there: that one wire takes the place of "by".',
    in: [{ name: 'points', type: 'points', help: 'the points to change' },
      { name: 'drive', type: 'mono', label: 'mask', help: 'how far each point goes, read from a picture: a Falloff for a soft spot, a Noise for chance that flows. With a wire here "by" does nothing' }],
    types: { out: 'points' },
    params: {
      readat: { needs: 'drive', v: 'home', choice: ['home', 'place'], help: 'where a point reads "drive": at its home (where it was made), so a point that moves away also comes back, or at the place where it is now' },
      by: { without: 'drive', v: 'a', choice: ['a', 'b', 'c', 'd', 'name', 'row', 'random', 'age'], help: 'the number of the point that is read; "name" reads a number by the name its writer gave it' },
      name: { without: 'drive', show: { by: ['name'] }, v: 'hover', code: true, line: true, help: 'for "name": the name of the number, as the node that writes it calls it (a Point Buttons writes hover, on and press; a Point Attribute the name you type there)' },
      low: { v: 0, min: -10, max: 10, help: 'this value leaves the point as it was' },
      high: { v: 1, min: -10, max: 10, help: 'at this value the point is as the knobs below say' },
      beyond: { v: 'go on', choice: ['go on', 'stop'], help: 'a number below "low" or above "high": "go on" lets the size, the turn and the depth go on in the same way, "stop" keeps them at the two ends. With "low" and "high" close together, "stop" makes a switch' },
      size: { v: 1, min: 0, max: 5, help: 'how many times as large (1 leaves the size)' },
      colour: { v: [1.0, 0.55, 0.25], help: 'the colour it goes to' },
      tint: { v: 0, min: 0, max: 1, help: 'how much of that colour it takes (0 leaves the colour)' },
      colourway: { v: 'blend', choice: ['blend', 'switch', 'fill'], help: 'how it takes the colour. "blend" mixes the two, so a point half way has a colour between them. "switch" never mixes: a point takes "colour" whole once it is past half way (times "tint"), and keeps its own before that, so every point has a clean colour of the palette. "fill" leaves the colour of the point and fills its letter from below with it, as far as it is (times "tint"): a Render Type draws the rest of the letter in its colour "above". It writes a number "fill" on the point' },
      turn: { v: 0, min: -360, max: 360, help: 'degrees it turns' },
      lift: { v: 0, min: -600, max: 600, px: true, help: 'how far it comes towards you, in pixels (depth, for a Camera)' },
      movex: { wakes: true, late: true, v: 0, min: -4000, max: 4000, soft: [-400, 400], px: true, help: 'how far it moves to the right, in pixels' },
      movey: { wakes: true, late: true, v: 0, min: -4000, max: 4000, soft: [-400, 400], px: true, help: 'how far it moves down, in pixels' },
      unit: { v: 'pixels', choice: ['pixels', 'own size'], help: 'what "lift", "movex" and "movey" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen' },
      opacity: { wakes: true, late: true, v: 1, min: 0, max: 1, help: 'how opaque it becomes (1 leaves it, 0 is gone)' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    },
    reads: (get, wired) => (wired('drive') ? (get('readat') === 'home' ? ['home'] : []) : ['c', 'd'].includes(get('by')) ? [get('by')] : get('by') === 'name' ? [get('name')] : []),
    names: (get) => (get('colourway') === 'fill' ? ['fill'] : []),
    out: { out: (c) => {
      const way = c.choice('colourway'), coloured = way === 'switch'
        ? `  q.col = select(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(t, 0.0, 1.0) * ${c.u('tint')} >= 0.5); // (no colour between the two)\n`
        : way === 'fill' ? `  q.${c.slot('fill')} = clamp(t, 0.0, 1.0) * ${c.u('tint')}; // (how far up its letter is filled with its colour: Render Type)\n`
          : `  q.col = mix(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(t, 0.0, 1.0) * ${c.u('tint')});\n`;
      const by = c.wired('drive') ? `${c.in('drive', c.choice('readat') === 'home' ? 'q.home.xy' : 'q.pos.xy')}.x` : { b: 'q.b', c: 'q.c', d: 'q.d', name: c.choice('by') === 'name' ? c.own(c.choice('name')) : '', row: `f32(i) / max(${c.u('n')} - 1.0, 1.0)`, random: 'rnd(i, 7u, 91u)', age: 'select(q.age, q.age / max(q.life, 0.0001), q.life > 0.0)' }[c.choice('by')] || 'q.a';
      return `  var q: Point = ${c.pts('points')}(i);
  let span: f32 = ${c.u('high')} - ${c.u('low')};
  let t: f32 = ${c.choice('beyond') === 'stop' ? 'clamp(' : ''}(${by} - ${c.u('low')}) / select(span, 0.0001, abs(span) < 0.0001)${c.choice('beyond') === 'stop' ? ', 0.0, 1.0)' : ''};
${c.choice('unit') === 'own size' ? '  let mine: f32 = q.size;\n' : ''}  q.size = q.size * max(mix(1.0, ${c.u('size')}, t), 0.0);
${coloured}  q.turn = q.turn + radians(${c.u('turn')}) * t;
  q.pos = q.pos + vec3f(0.0, 0.0, ${farOf(c, 'lift', 'mine')} * t);
${c.has('movex') ? `  q.pos.x = q.pos.x + ${farOf(c, 'movex', 'mine')} * t;\n` : ''}${c.has('movey') ? `  q.pos.y = q.pos.y + ${farOf(c, 'movey', 'mine')} * t;\n` : ''}${c.has('opacity') ? `  q.col = q.col * clamp(mix(1.0, ${c.u('opacity')}, t), 0.0, 1.0);\n` : ''}  return q;`;
    } },
  },
  pointnormal: {
    group: 'Points', title: 'Point Normal', also: ['Normal', 'N', 'Facing', 'Outwards', 'Orient'],
    help: 'Gives every point a normal: the way it faces "outwards". A Point Effector can then push points along it ("along: normal"). ' +
      '"height" reads the slope of a picture at the point (a Noise as a relief: the normal leans away from where it is high), "from a place" faces away from a place, "velocity" faces the way the point moves, "direction" is one way for all. ' +
      'A Point Pattern in space and Points on Edge already give a normal; this node replaces it.',
    in: [{ name: 'points', type: 'points', help: 'the points that get a normal' },
      { name: 'height', type: 'mono', help: 'for "height": a picture read as a relief, white is high' }],
    types: { out: 'points' },
    params: {
      from: { v: 'height', choice: ['height', 'from a place', 'velocity', 'direction'], help: 'what the normal is made of' },
      relief: { show: { from: ['height'] }, v: 100, min: -1000, max: 1000, px: true, help: 'for "height": how high white is, in pixels: more leans the normals further' },
      x: { show: { from: ['from a place'] }, v: 50, min: 0, max: 100, help: 'the place, in % of the canvas width' },
      y: { show: { from: ['from a place'] }, v: 50, min: 0, max: 100, help: 'the place, in % of the canvas height' },
      z: { show: { from: ['from a place'] }, v: 0, min: -300, max: 300, help: 'how far towards you the place lies, in % of the canvas height' },
      dx: { show: { from: ['direction'] }, v: 0, min: -1, max: 1, help: 'to the right' },
      dy: { show: { from: ['direction'] }, v: -1, min: -1, max: 1, help: 'downwards (-1 is up)' },
      dz: { show: { from: ['direction'] }, v: 0, min: -1, max: 1, help: 'towards you' },
    },
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
${{
  height: c.wired('height') ? `  let at: vec2f = q.pos.xy;
  let slope: vec2f = vec2f(${c.in('height', 'at + vec2f(2.0, 0.0)')}.x - ${c.in('height', 'at - vec2f(2.0, 0.0)')}.x, ${c.in('height', 'at + vec2f(0.0, 2.0)')}.x - ${c.in('height', 'at - vec2f(0.0, 2.0)')}.x) * 0.25 * ${c.u('relief')};
  q.nrm = normalize(vec3f(-slope, 1.0));
` : '',
  'from a place': `  q.nrm = normalize(q.pos - vec3f(vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid, ${c.u('z')} * 0.01 * U.grid.y) + vec3f(0.0, 0.0, 0.0000001));
`,
  velocity: `  if (dot(q.vel, q.vel) > 0.0) { q.nrm = normalize(q.vel); }
`,
  direction: `  q.nrm = normalize(vec3f(${c.u('dx')}, ${c.u('dy')}, ${c.u('dz')}) + vec3f(0.0, 0.0, 0.0000001));
`,
}[c.choice('from')]}  return q;` },
  },
  pointattribute: {
    counts: 'points',
    group: 'Points', title: 'Point Attribute', also: ['Attribute', 'Per point', 'Name', 'Attribute Create', 'Stagger', 'Number per point', 'Random per instance', 'Random per clone', 'Random per copy', 'Every other', 'Every nth', 'Alternate', 'Odd and even', 'Modulo'],
    help: 'Writes a number of its own on every point, under a name you choose. A point carries four such numbers; a Point Style behind this node reads one by its name ("by: name") and makes a size, a colour, a turn or a depth of it. ' +
      '"picture" reads the input "value" at the place of the point, "number" is one number for all (wire a Value or a Time into it), "row" runs from 0 at the first point to 1 at the last, "random" is a chance per point. ' +
      '"points" takes the number "take" of other points, row for row: the "match" of a Table that looks for words, onto the points of a block. ' +
      '"every" gives 1 to every n-th point, word or line and 0 to the others: with low -1 a Point Style behind it turns every third row the other way. ' +
      'A fifth name on the same points is an error on the node.',
    in: [{ name: 'points', type: 'points', help: 'the points that get the number' },
      { name: 'value', type: 'mono', help: 'for "picture": read at the place of each point' },
      { name: 'other', type: 'points', label: 'from', help: 'for "points": the points whose number it takes, row for row' }],
    types: { out: 'points' },
    params: {
      name: { v: 'value', code: true, line: true, help: 'the name of the number; a, b, c or d writes that number itself' },
      from: { v: 'picture', choice: ['picture', 'number', 'row', 'random', 'every', 'points'], help: 'where the number comes from' },
      take: { show: { from: ['points'] }, v: 'value', code: true, line: true, help: 'for "points": the name of the number on the points in "from" (a, b, c or d: that number itself). Rows they do not have give 0' },
      every: { show: { from: ['every'] }, v: 2, min: 1, max: 100, soft: [1, 10], step: 1, help: 'for "every": 1 for every this many, 0 for the ones between' },
      offset: { show: { from: ['every'] }, v: 0, min: 0, max: 100, soft: [0, 10], step: 1, help: 'for "every": which one of them gets the 1 first: 0 the first, 1 the second' },
      per: { show: { from: ['every'] }, v: 'point', choice: ['point', 'word', 'line', 'name'], help: 'for "every": what it counts: the points one by one, the words or the lines of a Text (all letters of a word get the same), or the number under a name' },
      group: { show: { from: ['every'], per: ['name'] }, v: 'id', code: true, line: true, help: 'for "per: name": the name of the number that counts 0, 1, 2 (a Point Attribute, a Math or a Stagger can write it)' },
      number: { show: { from: ['number'] }, v: 1, min: -10, max: 10, help: 'for "number": the number every point gets' },
      low: { v: 0, min: -10, max: 10, help: 'what 0 becomes' },
      high: { v: 1, min: -10, max: 10, help: 'what 1 becomes' },
      seed: { show: { from: ['random'] }, v: 1, min: 0, max: 99, step: 1, help: 'for "random": another seed, other chances' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    },
    names: (get) => [get('name')],
    reads: (get) => (get('from') === 'every' && get('per') === 'name' ? [get('group')] : []),
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
${c.choice('from') === 'every' ? `  let k: f32 = floor(${{ point: () => 'f32(i)', word: () => c.own('word'), line: () => c.own('line'), name: () => c.own(c.choice('group')) }[c.choice('per')]()} + 0.5) - floor(${c.u('offset')} + 0.5);
  let every: f32 = max(floor(${c.u('every')} + 0.5), 1.0);
` : ''}  let v: f32 = ${((f) => (typeof f === 'function' ? f() : f))({
  picture: c.wired('value') ? `${c.in('value', 'q.pos.xy')}.x` : '0.0',
  number: c.u('number'),
  row: `f32(i) / max(${c.u('n')} - 1.0, 1.0)`,
  random: `rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5), 93u)`,
  every: 'select(0.0, 1.0, abs(k - every * floor(k / every)) < 0.5)',
  points: () => (c.wired('other') ? `${c.pts('other')}(i).${c.slotFrom('other', c.choice('take'))}` : '0.0'),
}[c.choice('from')])};
  q.${c.slot(c.choice('name'))} = mix(${c.u('low')}, ${c.u('high')}, v);
  return q;` },
  },
  pointvalue: {
    lent: true,
    group: 'Points', title: 'Point Value', also: ['Copy number', 'Per copy', 'Instance attribute', 'Shape per point', 'Stamp value', 'Cloner', 'Duplicator', 'Time offset'],
    help: 'Gives a number of the point a picture is drawn at, so every copy can be another shape. Put it in the picture that goes into the "stamp" of a Render Points and wire it into a slider: the "depth" of a Star that opens, the "pick" of a Switch that chooses between shapes, the "time" of a Keys. ' +
      '"by" picks the number: "name" is one a node wrote on the points (the "t" of a Stagger), "row" runs from 0 at the first point to 1 at the last, "random" is a chance per point. "low" and "high" say what 0 and 1 become; an overshoot goes past them. ' +
      'Outside a stamp there is no point, and it gives what "alone" makes of it. A node that keeps its picture (a Blur, a Trail) works it out once for all points: put that behind the Render Points.',
    types: { out: 'value' },
    params: {
      by: { v: 'name', choice: ['name', 'row', 'random', 'size', 'speed', 'age'], help: 'the number of the point: one by its name, its place in the row (0 to 1), a chance (0 to 1), its size in pixels, its speed in pixels per second, or how far it is in its life' },
      name: { show: { by: ['name'] }, v: 't', code: true, line: true, help: 'the name of the number, as a Stagger or a Point Attribute writes it' },
      low: { v: 0, min: -1000, max: 1000, soft: [0, 10], help: 'what 0 becomes' },
      high: { v: 1, min: -1000, max: 1000, soft: [0, 10], help: 'what 1 becomes' },
      alone: { v: 0.5, min: 0, max: 1, help: 'the number while there is no point, when you look at the shape by itself: 0 gives "low", 1 gives "high"' },
    },
    out: { out: (c) => { const v = c.lent(); return `  return vec4f(mix(${c.u('low')}, ${c.u('high')}, select(${c.u('alone')}, ${v}.x, ${v}.y > 0.5)));`; } },
  },
  pointblend: {
    group: 'Points', title: 'Point Blend', also: ['Morph', 'Mix points', 'Blend points', 'Interpolate', 'Transition', 'Blend Shapes', 'Tween', 'Lerp'],
    help: 'Goes from one set of points to another, point 1 to point 1: their place, and their size, colour and turn. "amount" says how far: 0 is "points", 1 is "target". ' +
      'With "by: name" every point reads a number of its own for that, such as the "t" of a Stagger, so they leave one after another. "arc" lets them go there in a bend. ' +
      'There are as many points as in "points", and they keep their own numbers. With "letters" the letters of one Text also turn into those of another. For points that fly there by themselves, use a Point Target in a block.',
    in: [
      { name: 'points', type: 'points', help: 'the points at 0' },
      { name: 'target', type: 'points', help: 'the points at 1, point 1 to point 1; with fewer of them they are shared. A point without a target stays' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'how much it counts, read where the point stands in "points": 1 is fully, 0 leaves it there' },
    ],
    types: { out: 'points' },
    params: {
      by: { v: 'amount', choice: ['amount', 'name'], help: 'what says how far a point is: the slider "amount" for all of them, or a number of the point itself' },
      amount: { show: { by: ['amount'] }, v: 0.5, min: -1, max: 2, soft: [0, 1], help: '0 is "points", 1 is "target"; below 0 and above 1 it goes on past them' },
      name: { show: { by: ['name'] }, v: 't', code: true, line: true, help: 'for "by: name": the name of the number on "points", as a Stagger writes it' },
      path: { v: 'straight', choice: ['straight', 'arc'], help: 'the way from one to the other: a straight line, or a bend' },
      bend: { show: { path: ['arc'] }, v: 0.25, min: -2, max: 2, soft: [-1, 1], help: 'for "arc": how far the bend goes out, in parts of the distance. Positive is to the left of where the point goes, negative to the right' },
      mix: { v: 'everything', choice: ['everything', 'place', 'place and turn', 'all but place'], help: '"everything" mixes the size, the colour and the turn as well, "place" only moves the point, "place and turn" also turns it, and "all but place" leaves it where it is (behind a Follow Curve, which has put it there)' },
      letters: { v: 'keep', choice: ['keep', BECOMES], fixed: true, help: 'for the letters of a Text with those of another Text in "target": "keep" shows the first text, "become the target" turns every letter into the other one somewhere on its way. A longer text gets letters, a shorter one loses some. They are drawn in the font of the first Text' },
      seed: { when: { letters: [BECOMES] }, late: true, v: 1, min: 0, max: 99, step: 1, help: 'for "become the target": another seed, and the letters turn at other moments' },
    },
    widens: (get) => (get('letters') === BECOMES ? 'target' : null), // as many points as there, when those are more
    names: (get) => (get('letters') === BECOMES ? [SWAP] : []),
    reads: (get) => (get('by') === 'name' ? [get('name')] : []),
    out: { out: (c) => {
      if (!c.wired('target')) return `  return ${c.pts('points')}(i);`;
      const how = c.choice('mix');
      if (c.choice('letters') === BECOMES) {
        const shows = c.becomes(), far = `${c.choice('by') === 'name' ? c.own(c.choice('name')) : c.u('amount')}${c.wired('mask') ? ` * clamp(${c.in('mask', 'q.pos.xy')}.x, 0.0, 1.0)` : ''}`;
        return `  var q: Point = ${c.pts('points')}(i);
  let k: f32 = ${far};
  let part: f32 = clamp(k, 0.0, 1.0);
  let fresh: bool = i >= ${c.many('points')}; // a letter the first text does not have
  var t: Point = q;
  var there: bool = false;
  if (i < ${c.many('target')}) { t = ${c.pts('target')}(i); there = t.size > 0.0 || t.col.a > 0.0; }
${c.given(SWAP) ? '' : `  q.${c.slot(SWAP)} = 0.0;\n`}  if (!there) { // … and one the other does not have
    q.size = select(q.size * (1.0 - part), 0.0, fresh);
    return q;
  }
  if (fresh) { // it grows in on the first part of its way
${how === 'all but place' ? '' : '    q.pos = t.pos;\n'}    q.size = t.size * smoothstep(0.0, 0.1, part);
    q.col = t.col;
    q.turn = t.turn;
  } else {
${how === 'all but place' ? '' : `    let d: vec3f = t.pos - q.pos;
    q.pos = q.pos + d * k${c.choice('path') === 'arc' ? ` + vec3f(d.y, -d.x, 0.0) * (${c.u('bend')} * 4.0 * k * (1.0 - k))` : ''};
`}${how === 'place' ? '' : `${how === 'place and turn' ? '' : `    q.size = max(mix(q.size, t.size, k), 0.0);
    q.col = mix(q.col, t.col, part);
`}    q.turn = mix(q.turn, t.turn, k);
`}  }
  if (fresh || k >= 0.2 + 0.6 * rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u, 75u)) { q.${c.slot(SWAP)} = ${shows}; } // every letter turns at a moment of its own
  return q;`;
      }
      return `  var q: Point = ${c.pts('points')}(i);
  let t: Point = ${c.pts('target')}(i % ${c.many('target')});
  if (t.size <= 0.0 && t.col.a <= 0.0) { return q; } // a target that is not there
  let k: f32 = ${c.choice('by') === 'name' ? c.own(c.choice('name')) : c.u('amount')}${c.wired('mask') ? ` * clamp(${c.in('mask', 'q.pos.xy')}.x, 0.0, 1.0)` : ''};
${how === 'all but place' ? '' : `  let d: vec3f = t.pos - q.pos;
  q.pos = q.pos + d * k${c.choice('path') === 'arc' ? ` + vec3f(d.y, -d.x, 0.0) * (${c.u('bend')} * 4.0 * k * (1.0 - k))` : ''};
`}${how === 'place' ? '' : `${how === 'place and turn' ? '' : `  q.size = max(mix(q.size, t.size, k), 0.0);
  q.col = mix(q.col, t.col, clamp(k, 0.0, 1.0));
`}  q.turn = mix(q.turn, t.turn, k);
`}${how !== 'place' && (c.splatted('points') || c.splatted('target')) ? splatBlend : ''}  return q;`;
    } },
  },
  pointjitter: {
    group: 'Points', title: 'Point Jitter', also: ['Roughen', 'Scatter', 'Noise', 'Randomize', 'Displace', 'Turbulence', 'Point Noise', 'Rough'],
    help: 'Makes points rougher: every point moves a little, each its own way. "random" is a chance per point (a fine line becomes a rough band), "noise" reads a noise in space at the place of the point (x, y and z), so neighbours move together and the line waves; "speed" lets that noise change in time. ' +
      '"along" says which way: "flat" in the plane of the canvas, "space" in depth as well, "normal" only the way the point faces (in and out of an edge). "size" varies the size of the points too.',
    in: [{ name: 'points', type: 'points', help: 'the points to roughen' }],
    types: { out: 'points' },
    params: {
      amount: { v: 12, min: 0, max: 400, px: true, help: 'how far a point moves at most, in pixels' },
      unit: { v: 'pixels', choice: ['pixels', 'own size'], help: 'what "amount" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen' },
      mode: { v: 'random', choice: ['random', 'noise'], help: '"random": every point by itself. "noise": points near each other move together' },
      along: { v: 'flat', choice: ['flat', 'space', 'normal'], help: 'which way the points move' },
      scale: { show: { mode: ['noise'] }, v: 80, min: 2, max: 2000, px: true, help: 'for "noise": the size of the waves, in pixels' },
      speed: { show: { mode: ['noise'] }, v: 0, min: 0, max: 5, help: 'for "noise": how fast the waves change (0 stands still)' },
      size: { v: 0, min: 0, max: 1, help: 'how much the size of the points varies: 1 is from nothing to twice as large' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other chances' },
    },
    reads: (get) => (get('along') === 'normal' ? ['nrm'] : []),
    out: { out: (c) => {
      if (c.choice('mode') === 'noise') c.lib('noises');
      return `  var q: Point = ${c.pts('points')}(i);
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u;
${c.choice('mode') === 'noise' ? `  // A noise in space, read where the point is; it changes in time by sliding through a fourth way.
  let w: vec3f = q.pos / max(${c.u('scale')}, 0.001) + vec3f(f32(s) * 0.37) + vec3f(0.31, 0.57, 0.83) * (U.time * ${c.u('speed')});
  var j: vec3f = vec3f(qnoise(w), qnoise(w + vec3f(31.7, 11.3, 47.1)), qnoise(w + vec3f(-19.1, 53.9, 7.7))) * 4.0 - 2.0;
` : `  var j: vec3f = vec3f(rnd(i, s, 61u), rnd(i, s, 62u), rnd(i, s, 63u)) * 2.0 - 1.0;
`}${{ flat: '  j.z = 0.0;\n', normal: '  j = q.nrm * j.x;\n' }[c.choice('along')] || ''}  q.pos = q.pos + j * ${farOf(c, 'amount')};
  q.size = q.size * max(1.0 + ${c.u('size')} * (rnd(i, s, 64u) * 2.0 - 1.0), 0.0);
  return q;`;
    } },
  },
  pointnoise: {
    moves: true,
    group: 'Points', title: 'Point Noise', also: ['Jitter', 'Point Jitter', 'Random', 'Roughen', 'Scatter', 'Randomize', 'Curl', 'Curl noise', 'Turbulence', 'Vortex', 'Warped curl', 'Displace', 'Attribute Noise', 'Noise 3D', 'Space noise', 'Mountain'],
    help: 'A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else. ' +
      '"type" picks it: "noise" is the soft noise of the Noise node (the same scale, speed and layers give the same pattern), "curl" swirls and keeps the points spread, "turbulent" draws them together into strands, "vortex" is separate eddies with calm between them, "warped curl" is folded streams, "random" is no pattern but a chance for every point by itself: a fine line becomes a rough band. ' +
      '"write" says what it does: move the point, change its size or colour, or write a number under a name of your own (a Point Style reads it). As a number, "noise" is the noise itself and the others are how hard they push there (0 is calm, about 1 is strong). ' +
      'Outside a block it moves points away from where they were made. For points that stream along it, use the Noise section of a Point Force inside a block.',
    in: [{ name: 'points', type: 'points', help: 'the points to change' }],
    types: { out: 'points' },
    params: {
      type: { v: 'curl', choice: ['noise', ...SPACE_KINDS, 'random'], help: 'the kind of noise' },
      write: { v: 'place', choice: ['place', 'size', 'colour', 'number'], help: 'what the noise changes' },
      amount: { show: { write: ['place'] }, v: 60, min: -2000, max: 2000, soft: [0, 400], px: true, help: 'how far a point moves, in pixels, where the noise pushes with strength 1' },
      unit: { show: { write: ['place'] }, v: 'pixels', choice: ['pixels', 'own size'], help: 'what "amount" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen' },
      along: { show: { write: ['place'] }, v: 'space', choice: ['space', 'flat', 'normal'], help: 'which way: "space" any way, also in depth, "flat" in the plane of the canvas, "normal" only in and out along the way the point faces' },
      name: { show: { write: ['number'] }, v: 'noise', code: true, line: true, help: 'the name of the number; a, b, c or d writes that number itself' },
      low: { show: { write: ['size', 'number'] }, v: 0, min: -10, max: 10, help: 'what 0 of the noise becomes (for "size": how many times as large)' },
      high: { show: { write: ['size', 'number'] }, v: 1, min: -10, max: 10, help: 'what 1 of the noise becomes' },
      colour: { show: { write: ['colour'] }, v: [1.0, 0.55, 0.25], help: 'the colour a point goes to where the noise is 1' },
      ...spaceKnobs({ scale: 'scale', speed: 'speed', layers: 'layers', warp: 'warp', stretch: 'stretch', angle: 'angle', evolve: 'evolve', seed: 'seed' },
        (kinds) => ({ type: kinds })),
      size: { when: { type: ['random'] }, show: { write: ['place'] }, port: true, v: 0, min: 0, max: 1, help: 'for "random": how much the size of the points varies as well; 1 is from nothing to twice as large' },
      readat: { show: { type: ['noise', ...SPACE_KINDS] }, v: 'place', choice: ['place', 'home'], help: 'where a point reads the noise: where it is now, or at its home (where it was made or born), so the noise does not slide under a point that moves' },
    },
    names: (get) => (get('write') === 'number' ? [get('name')] : []),
    reads: (get) => [...(get('write') === 'place' && get('along') === 'normal' ? ['nrm'] : []), ...(get('readat') === 'home' ? ['home'] : [])],
    out: { out: (c) => {
      const plain = c.choice('type') === 'noise', write = c.choice('write'), along = c.choice('along');
      const at = c.choice('readat') === 'home' ? 'q.home' : 'q.pos';
      let head;
      if (c.choice('type') === 'random') head = `  let v: f32 = rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u, 64u);\n`; // (a place by chance: the engine of fronts.js)
      else if (plain) {
        c.lib('noises');
        // The same sum as the Noise node (noise "value", detail 0.5): a slice of this space is that picture.
        const soft = c.fn('soft', 'f32', () => `  let w: vec3f = (x + vec3f(U.scroll, 0.0)) / max(${c.u('scale')}, 0.01);
  var v: f32 = 0.0;
  var amp: f32 = 1.0;
  var total: f32 = 0.0;
  var freq: f32 = 1.0;
  for (var k: i32 = 0; k < ${+c.choice('layers') || 1}; k++) {
    v = v + amp * qnoise(vec3f(qturn(w.xy * freq, k), U.time * ${c.u('speed')} + f32(k) * 7.3 + w.z * freq));
    total = total + amp;
    amp = amp * 0.5;
    freq = freq * 2.0;
  }
  return v / total;`, ', x: vec3f');
        // A push needs three of them: the same noise far away in its own space. Between -1 and 1.
        const far = (x, y, z) => `${soft}(at.xy, at + vec3f(${x}, ${y}, ${z}) * ${c.u('scale')})`;
        head = write !== 'place' ? `  let v: f32 = ${soft}(at.xy, at);\n`
          : along === 'normal' ? `  let f: vec3f = q.nrm * (${soft}(at.xy, at) * 2.0 - 1.0);\n`
          : `  let f: vec3f = vec3f(${soft}(at.xy, at), ${far('31.7', '11.3', '47.1')}, ${far('-19.1', '53.9', '7.7')}) * 2.0 - 1.0;\n`;
      } else {
        const push = spacePush(c, { kind: 'type', evolve: 'evolve', layers: 'layers', scale: 'scale', speed: 'speed', stretch: 'stretch', angle: 'angle', warp: 'warp', seed: 'seed' });
        head = write !== 'place' ? `  let v: f32 = length(${push}(at.xy, at)) * 0.4;\n`
          : along === 'normal' ? `  let f: vec3f = q.nrm * dot(${push}(at.xy, at), q.nrm);\n` : `  let f: vec3f = ${push}(at.xy, at);\n`;
      }
      return `  var q: Point = ${c.pts('points')}(i);
  let at: vec3f = ${at};
${head}${{
  size: `  q.size = q.size * max(mix(${c.u('low')}, ${c.u('high')}, v), 0.0);\n`,
  colour: `  q.col = mix(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(v, 0.0, 1.0));\n`,
  number: write === 'number' ? `  q.${c.slot(c.choice('name'))} = mix(${c.u('low')}, ${c.u('high')}, v);\n` : '',
}[write] ?? `  q.pos = q.pos + ${along === 'flat' ? 'vec3f(f.xy, 0.0)' : 'f'} * ${farOf(c, 'amount')};\n`}  return q;`;
    } },
  },
  pointsmooth: {
    counts: 'points',
    group: 'Points', title: 'Point Smooth', also: ['Attribute Blur', 'Blur points', 'Relax', 'Smooth', 'Average'],
    help: 'Evens points out over their neighbours, like a blur for points: the place, the size or the colour of a point becomes the average of the points before and after it. ' +
      'Neighbours are the rows next to it, so this works on points that have an order (a line, a circle, a spiral, the rows of a grid). Points on Edge and Scatter have no order: their rows lie all over the canvas, and smoothing them pulls them together instead. ' +
      'Every point reads all its neighbours, so a wide smooth costs that many times the nodes before it.',
    in: [{ name: 'points', type: 'points', help: 'the points to smooth' }],
    types: { out: 'points' },
    params: {
      what: { v: 'place', choice: ['place', 'size', 'colour', 'all'], help: 'what is smoothed' },
      width: { v: '4', choice: ['1', '2', '4', '8', '16'], help: 'how many neighbours to each side count' },
      amount: { v: 1, min: 0, max: 1, help: '0 leaves the points, 1 is the full average' },
      ends: { v: 'open', choice: ['open', 'closed'], help: '"closed" for a ring: the last point is next to the first' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    },
    out: { out: (c) => {
      const r = +c.choice('width') || 4, what = c.choice('what'), has = (k) => what === k || what === 'all';
      return `  var q: Point = ${c.pts('points')}(i);
  let n: i32 = max(i32(${c.u('n')} + 0.5), 1);
  var pos: vec3f = vec3f(0.0);
  var size: f32 = 0.0;
  var col: vec4f = vec4f(0.0);
  var sum: f32 = 0.0;
  for (var k: i32 = -${r}; k <= ${r}; k++) {
    let j: i32 = ${c.choice('ends') === 'closed' ? '(i32(i) + k + n * 64) % n' : 'clamp(i32(i) + k, 0, n - 1)'};
    let o: Point = ${c.pts('points')}(u32(j));
    let g: f32 = select(0.0, 1.0 - abs(f32(k)) / ${r + 1}.0, o.size > 0.0); // nearer rows count more; a point that is left out does not count
    pos = pos + o.pos * g;
    size = size + o.size * g;
    col = col + o.col * g;
    sum = sum + g;
  }
  if (sum > 0.0 && q.size > 0.0) {
    let t: f32 = ${c.u('amount')};
${has('place') ? '    q.pos = mix(q.pos, pos / sum, t);\n' : ''}${has('size') ? '    q.size = mix(q.size, size / sum, t);\n' : ''}${has('colour') ? '    q.col = mix(q.col, col / sum, t);\n' : ''}  }
  return q;`;
    } },
  },
  camera: {
    hidden: true, // older graphs keep it; new ones use the Camera that stands apart from the points (cameraview)
    group: 'Points', title: 'Camera in the flow', also: ['3D', 'Orbit', 'Perspective', 'View', 'Fly', 'First person'], gizmo: { kind: 'camera' },
    help: 'Looks at points from another side. "orbit" turns around the middle of the canvas; "free" is a camera you sit in: it stands at a place of its own and looks where you turn it (drag the handles on the canvas, or fly with the arrow keys). What is nearer is larger. Without a Camera you look straight from the front, and depth (z) does not show.',
    in: [{ name: 'points', type: 'points', help: 'the points to look at' }],
    types: { out: 'points' },
    params: {
      mode: { v: 'orbit', choice: ['orbit', 'free'], help: '"orbit" turns around the middle of the canvas, "free" stands at its own place and looks around from there' },
      turn: { v: 30, min: -180, max: 180, help: 'around the upright axis, in degrees (wire a Time into it to keep turning); with "free": looking to the right' },
      tilt: { v: 20, min: -90, max: 90, help: 'looking from below (above 0) or from above (under 0), in degrees' },
      roll: { v: 0, min: -180, max: 180, help: 'turning the picture itself, in degrees' },
      distance: { v: 200, min: 20, max: 2000, help: 'how far away the camera stands, in % of the canvas height: near gives strong perspective' },
      zoom: { v: 1, min: 0.05, max: 10, help: 'larger or smaller, without changing the perspective' },
      fog: { v: 0.5, min: 0, max: 1, help: 'how much points that are far away fade' },
      projection: { v: 'perspective', choice: ['perspective', 'flat'], help: '"flat" has no vanishing point: far is as large as near (for "orbit")' },
      right: { show: { mode: ['free'] }, tab: 'Free', v: 0, min: -1000, max: 1000, help: 'for "free": where the camera stands, to the right of the middle, in % of the canvas height' },
      up: { show: { mode: ['free'] }, tab: 'Free', v: 0, min: -1000, max: 1000, help: 'for "free": how high the camera stands above the middle' },
      back: { show: { mode: ['free'] }, tab: 'Free', v: 200, min: -1000, max: 1000, help: 'for "free": how far the camera stands in front of the canvas (towards you)' },
      lens: { show: { mode: ['free'] }, tab: 'Free', v: 200, min: 20, max: 1000, help: 'for "free": a long lens (high) flattens, a short lens (low) is a wide angle' },
    },
    out: { out: (c) => (c.choice('mode') === 'free' ? `  var q: Point = ${c.pts('points')}(i);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  let unit: f32 = 0.01 * U.grid.y;
  var v: vec3f = q.pos - mid - vec3f(${c.u('right')}, -(${c.u('up')}), ${c.u('back')}) * unit;
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  v = vec3f(v.x * cos(ay) + v.z * sin(ay), v.y, v.z * cos(ay) - v.x * sin(ay));
  v = vec3f(v.x, v.y * cos(ax) - v.z * sin(ax), v.y * sin(ax) + v.z * cos(ax));
  v = vec3f(v.x * cos(az) - v.y * sin(az), v.x * sin(az) + v.y * cos(az), v.z);
  // The speed turns along, so a streak (Render Points, "stretch") points the way the point moves on screen.
  var m: vec3f = q.vel;
  m = vec3f(m.x * cos(ay) + m.z * sin(ay), m.y, m.z * cos(ay) - m.x * sin(ay));
  m = vec3f(m.x, m.y * cos(ax) - m.z * sin(ax), m.y * sin(ax) + m.z * cos(ax));
  m = vec3f(m.x * cos(az) - m.y * sin(az), m.x * sin(az) + m.y * cos(az), m.z);
  let d: f32 = max(${c.u('lens')}, 1.0) * unit;
  let w: f32 = -v.z; // how far in front of the camera
  var s: f32 = 0.0;
  if (w > d * 0.02) { s = ${c.u('zoom')} * d / w; }
  q.pos = vec3f(mid.xy + v.xy * s, d - w);
  q.size = q.size * s;${splatTurn(c, 'v')}
  q.vel = vec3f(m.xy * s, m.z);
  q.col = q.col * mix(1.0, clamp(1.5 - w / d, 0.0, 1.0), clamp(${c.u('fog')}, 0.0, 1.0));
  return q;` : `  var q: Point = ${c.pts('points')}(i);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  var v: vec3f = q.pos - mid;
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  v = vec3f(v.x * cos(ay) + v.z * sin(ay), v.y, v.z * cos(ay) - v.x * sin(ay));
  v = vec3f(v.x, v.y * cos(ax) - v.z * sin(ax), v.y * sin(ax) + v.z * cos(ax));
  v = vec3f(v.x * cos(az) - v.y * sin(az), v.x * sin(az) + v.y * cos(az), v.z);
  // The speed turns along, so a streak (Render Points, "stretch") points the way the point moves on screen.
  var m: vec3f = q.vel;
  m = vec3f(m.x * cos(ay) + m.z * sin(ay), m.y, m.z * cos(ay) - m.x * sin(ay));
  m = vec3f(m.x, m.y * cos(ax) - m.z * sin(ax), m.y * sin(ax) + m.z * cos(ax));
  m = vec3f(m.x * cos(az) - m.y * sin(az), m.x * sin(az) + m.y * cos(az), m.z);
  let d: f32 = max(${c.u('distance')}, 1.0) * 0.01 * U.grid.y;
  var s: f32 = ${c.u('zoom')};
${c.choice('projection') === 'flat' ? '' : `  let w: f32 = d - v.z;
  if (w < d * 0.05) { s = 0.0; } else { s = s * d / w; }
`}  q.pos = vec3f(mid.xy + v.xy * s, v.z);
  q.size = q.size * s;${splatTurn(c, c.choice('projection') === 'flat' ? 'vec3f(0.0, 0.0, -1.0)' : 'v - vec3f(0.0, 0.0, d)')}
  q.vel = vec3f(m.xy * s, m.z);
  q.col = q.col * mix(1.0, clamp(0.5 + v.z / d, 0.0, 1.0), clamp(${c.u('fog')}, 0.0, 1.0));
  return q;`) },
    parts: cameraParts, // the camera itself, for what works with a depth (shade.js, camerarig.js)
  },
  pointsbegin: {
    begin: true, pair: 'pointsend',
    group: 'Points', title: 'Points Begin', also: ['Particles', 'Simulation', 'Emit', 'Birth', 'Block', 'Memory'],
    help: 'The start of a block for points: points that remember where they are. It gives every point as its Points End left it one step ago, so the nodes between the two (Point Force, Point Flow, Point Collide) change points that keep moving. ' +
      'A point is born from "source" (a Point Pattern, a Scatter, Points on Edge): on the first step, and again when its life is over. ' +
      'With "birth" on "rate" points come one after another, so many per second, and a point whose life is over waits for its turn. "mask" says where points may be born; "colour" gives a point the colour of a picture at the place where it is born, and it keeps that colour. Without its Points End it only passes the source on, and the node says so.',
    in: [{ name: 'source', type: 'points', help: 'where points are born, and what they look like then' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'where points may be born, read at the place of birth: 1 always, 0 never, in between a chance. Wire a Button or a Value into it to open and close the source' },
      { name: 'colour', type: 'color', help: 'a picture that colours each point at its birth, times the colour of the source; the point carries that colour along' }],
    types: { out: 'points' },
    params: {
      number: { v: 'of its own', fixed: true, choice: ['of its own', 'as source'], help: 'how many points the block holds: "of its own" is the slider "count", and the points of the source are shared out over them. "as source" is one for every point of the source: each keeps its own place in the row, also when it is born again, and there are more or fewer when the source changes (the letters of a Text)' },
      count: { show: { number: ['of its own'] }, v: 4000, min: 1, max: 1048576, soft: [1, 65536], step: 1, port: false, help: 'how many points the block holds (at most as many as "points" has room for)' },
      points: { v: '65536', choice: [...Object.keys(FLUID_POINTS), 'by target'], help: 'how many points there is room for in the block. More costs memory and time also when "count" is lower; about a million is for a computer with a good graphics card. "by target" takes about a million on Desktop and Render and 65536 on Web, where "count" is then a twelfth (a Point Pattern can do the same with its "budget"). Changing it starts the block again' },
      birth: { tab: 'Birth', v: 'all', choice: ['all', 'rate'], help: '"all" keeps every point in use: born again as soon as its life is over. "rate" makes so many points per second, evenly one after another' },
      rate: { tab: 'Birth', when: { birth: ['rate'] }, late: true, port: false, v: 1000, min: 0, max: 200000, soft: [0, 10000], help: 'for "rate": points per second. No more than "count" divided by "life" can come, so more points at once need a higher count. A mask makes it less' },
      turn: { when: { birth: ['rate'] }, late: true, v: 0, hidden: true }, // the rows whose turn it is in this step, filled in by the runtime:
      part: { when: { birth: ['rate'] }, late: true, v: 0, hidden: true }, // "many" of them, after row "turn" and this part of one
      many: { when: { birth: ['rate'] }, late: true, v: 0, hidden: true },
      life: { tab: 'Birth', v: 4, min: 0, max: 60, help: 'seconds a point lives before it is born again; 0 lives for ever' },
      variation: { tab: 'Birth', v: 0.5, min: 0, max: 1, help: 'how much shorter some points live: 0 gives all the same life' },
      stagger: { show: { birth: ['all'] }, tab: 'Birth', v: 1, min: 0, max: 1, help: 'how spread out the first births are: 0 starts all points at once, 1 spreads them over one life' },
      speed: { tab: 'Birth', v: 0, min: 0, max: 2000, px: true, help: 'how fast a point leaves, in pixels per second' },
      leave: { tab: 'Birth', v: 'direction', choice: ['direction', 'normal'], help: 'which way a point leaves: "direction" the way below, "normal" the way the point of the source faces (out of an edge or a sphere; a Point Normal makes one)' },
      spread: { tab: 'Birth', when: { leave: ['normal'] }, late: true, v: 0, min: 0, max: 180, help: 'for "normal": how far the ways spread around it, in degrees: 0 is straight along it, 180 is any way' },
      direction: { show: { leave: ['direction'] }, tab: 'Birth', v: -90, min: -180, max: 180, help: 'which way it leaves, in degrees: 0 is to the right, -90 is up' },
      cone: { show: { leave: ['direction'] }, tab: 'Birth', v: 360, min: 0, max: 360, help: 'how wide the directions spread, in degrees: 360 is all around' },
      seed: { tab: 'Birth', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other chances' },
    },
    room: (get) => +get('points') || 1048576,
    count: (get) => Math.min(+get('points') || 1048576, Math.max(1, Math.round(get('count')))),
    follows: (get) => get('number') === 'as source',
    names: () => [{ name: 'lives', slot: 'b' }],
    out: { out: (c) => {
      const end = c.block(), src = c.pts('source'), same = c.choice('number') === 'as source';
      const row = (more = '') => (same ? 'i' : `(i + u32(gen) * 7919u${more}) % ${c.many('source')}`);
      // As the source: a row that has no point there (yet) waits for one.
      // (the points of a Cells to Points say how long)
      const patient = same && (() => { try { return c.slotIn('reach') === 'd'; } catch { return false; } })();
      const there = (gen) => (same ? `    if (q.size <= 0.0) { return mkPoint(vec3f(0.0), ${patient ? 'min(q.age, 0.0)' : '0.0'}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, ${gen}); }\n` : '');
      if (!end) return `  return ${src}(i);`;
      const { rate, masked, kills, waits } = end.born, dying = kills.length > 0;
      // What a point is like at its birth: the same lines for every way of being born.
      const look = c.wired('colour') ? `    q.col = q.col * ${c.in('colour', 'q.pos.xy')};\n` : '';
      const leave = c.choice('leave') === 'normal' ? `    // Along the normal of the source, turned a chance away from it.
    let any: vec3f = normalize(vec3f(rnd(i, s, 53u), rnd(i, s, 56u), rnd(i, s, 57u)) * 2.0 - vec3f(0.9999));
    let way: vec3f = mix(normalize(q.nrm + vec3f(0.0, 0.0, 0.0000001)), any, clamp(${c.u('spread')} / 180.0, 0.0, 1.0));
    q.vel = q.vel + normalize(way + vec3f(0.0, 0.0, 0.0000001)) * ${c.u('speed')} * U.cell * (0.6 + 0.4 * rnd(i, s, 54u));
` : `    let ang: f32 = radians(${c.u('direction')} + (rnd(i, s, 53u) - 0.5) * ${c.u('cone')});
    q.vel = q.vel + vec3f(cos(ang), sin(ang), 0.0) * ${c.u('speed')} * U.cell * (0.6 + 0.4 * rnd(i, s, 54u));
`;
      // Life below 0 is a point that is not there: -1 waits until its age is back at 0, -2 is gone for good.
      // "b" counts its lives; a half or a quarter more says a Point Kill chose it (then it comes back, or is gone).
      if (waits) return `  var q: Point = ${end.rows()}(i);
  let life: f32 = ${c.u('life')};
  let s0: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 977u;
  let span: f32 = U.dt * ${end.u('timescale')}; // the whole step, all substeps together
  if (${end.u('fresh')} > 0.5) {
    q = mkPoint(vec3f(0.0), ${rate ? '0.0' : `-rnd(i, s0, 52u) * life * ${c.u('stagger')}`}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, -1.0);
  }
  if (q.life < -1.5) { return q; }
${dying ? `  let mark: f32 = q.b - floor(q.b);
  if (mark > 0.1 && q.life > 0.0) {
    // Chosen to die: what is left of its size goes down to nothing over the time it has left.
    let left: f32 = max(q.life - q.age, 0.0);
    q.size = q.size * left / max(left + ${c.dt}, 0.000001);
    if (mark < 0.4 && q.age >= q.life) { return mkPoint(vec3f(0.0), -1.0, vec3f(0.0), -2.0, vec4f(0.0), 0.0, 0.0, 0.0, floor(q.b)); }
  }
` : ''}  let over: bool = q.life > 0.0 && q.age >= q.life;
  let idle: bool = q.life < 0.0 && q.age >= 0.0;
${rate ? `  // Whose turn it is: the rows come round one after another, "many" of them in this step.
  let rows: u32 = u32(clamp(floor(${shared(c, 'count')} + 0.5), 1.0, ${c.choice('points')}.0));
  let wait: f32 = f32((i + 2u * rows - u32(${c.u('turn')} + 0.5) - 1u) % rows) + 1.0 - ${c.u('part')};
  let ends: bool = q.life > 0.0 && q.age >= span && q.age + span >= q.life;
  let born: bool = i < rows && wait <= ${c.u('many')} && (idle || ends);
  if (over && !born) { return mkPoint(vec3f(0.0), -span, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, floor(q.b)); }
` : `  let born: bool = over || idle;
`}  if (born) {
    let gen: f32 = floor(q.b) + 1.0;
    let s: u32 = s0 + u32(gen);
    q = ${src}(${row()});
${there('gen - 1.0')}${rate && !same ? `    // A source may have rows without a point (Points on Edge that found no edge): look further for one that has.
    for (var t: u32 = 1u; t < 32u; t++) {
      if (q.size > 0.0) { break; }
      q = ${src}(${row(' + t * 3571u')});
    }
` : ''}${masked ? `    if (${c.in('mask', 'q.pos.xy')}.x <= rnd(i, s, 55u)) {
      // Not here: ${rate ? 'this turn is lost' : 'it stays away for as long as it would have lived'}.
      return mkPoint(vec3f(0.0), ${rate ? '-span' : `-select(life * (1.0 - ${c.u('variation')} * rnd(i, s, 51u)), 1.0, life <= 0.0)`}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, gen);
    }
` : ''}${look}${leave}    q.life = life * (1.0 - ${c.u('variation')} * rnd(i, s, 51u));
    q.age = 0.0;
    q.b = gen;
    q.home = q.pos;
${rate ? `    // Born part of the way through this step: when the step is over it has moved on for the rest of it.
    q.age = -span * wait / max(${c.u('many')}, 0.000001);
    q.pos = q.pos + q.vel / U.cell * q.age;
` : ''}  }
  return q;`;
      return `  var q: Point = ${end.rows()}(i);
  let life: f32 = ${c.u('life')};
  let s0: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 977u;
  if (${end.u('fresh')} > 0.5) {
    // The first step: nothing is born yet. A life below 0 says "waiting", and the age counts up to 0.
    q = mkPoint(vec3f(0.0), -rnd(i, s0, 52u) * life * ${c.u('stagger')}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, -1.0);
  }
  if ((q.life < 0.0 && q.age >= 0.0) || (life > 0.0 && q.life > 0.0 && q.age >= q.life)) {
    // Born (again): the row of the source moves on with every life, so a point does not always start at the same place.
    let gen: f32 = q.b + 1.0;
    let s: u32 = s0 + u32(gen);
    q = ${src}(${row()});
${there('-1.0')}${look}${leave}    q.life = life * (1.0 - ${c.u('variation')} * rnd(i, s, 51u));
    q.age = 0.0;
    q.b = gen;
    q.home = q.pos;
  }
  return q;`;
    } },
  },
  pointsend: {
    end: true, pair: 'pointsbegin',
    group: 'Points', title: 'Points End', also: ['Particles', 'Simulation', 'Step', 'Block', 'Memory'],
    help: 'The end of a block for points. It moves every point along its speed, makes it older, and keeps the result; its Points Begin gives that back on the next step. ' +
      'Its output is the points as they are now: wire it into Render Points. "substeps" runs the block more often per frame, in smaller steps.',
    in: [{ name: 'points', type: 'points', help: 'the points after everything in the block' }],
    types: { out: 'points' },
    params: {
      substeps: { v: 1, min: 1, max: 8, step: 1, port: false, help: 'how often the block runs in one frame of 1/60 s: more is steadier for fast points and collisions, and costs as much more' },
      timescale: { v: 1, min: 0, max: 4, help: 'how fast time runs in the block: 0 stands still, 0.5 is slow motion' },
      drag: { v: 0.5, min: 0, max: 20, help: 'how fast a point loses its speed: 0 never' },
      fade: { v: 0.15, min: 0, max: 0.5, help: 'the part of its life in which a point grows at birth and shrinks before it dies' },
      fresh: { v: 1, hidden: true }, // 1 on the first step of the block, filled in by the runtime
    },
    pool: {
      // Speeds are in CSS pixels per second, places in cells of the canvas grid.
      step: (c) => `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
${c.born.waits ? `  if (q.life < -1.5) { return q; } // gone
  if (q.life < 0.0) { return mkPoint(vec3f(0.0), min(q.age + dt, 0.0), vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, q.b); }`
  : '  if (q.life < 0.0) { return mkPoint(vec3f(0.0), min(q.age + dt, 0.0), vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, -1.0); }'} // waiting to be born
  q.vel = q.vel * exp(-${c.u('drag')} * dt);
  q.pos = q.pos + q.vel / U.cell * dt;
  q.age = q.age + dt;
  return q;`,
    },
    out: { out: (c) => `  var q: Point = ${c.grid}At(i);
  if (q.life < 0.0) { q.size = 0.0; }
  let f: f32 = ${c.u('fade')};
  if (q.life > 0.0 && f > 0.0${c.born.kills.length ? ' && q.b - floor(q.b) < 0.1' : ''}) {
    let t: f32 = clamp(q.age / q.life, 0.0, 1.0);
    q.size = q.size * smoothstep(0.0, f, t) * (1.0 - smoothstep(1.0 - f, 1.0, t));
  }
  return q;` },
  },
  pointforce: {
    group: 'Points', title: 'Point Force', also: ['Gravity', 'Wind', 'Push', 'Accelerate', 'Attract', 'Curl', 'Curl noise', 'Turbulence', 'Vortex', 'Warped curl'],
    help: 'Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point ("force"), and a pull towards a place. ' +
      'The section Noise adds a noise in space, read at the place of each point (x, y and z), so points swirl without a picture wired in. It changes their speed, not their place. ' +
      'One Point Force does all of these at once. A second one is only needed for another "mask", a second picture in "force", or a second place to pull to.',
    in: [
      { name: 'points', type: 'points', help: 'the points to push' },
      { name: 'force', type: 'vector', label: 'direction', help: 'a direction (x, y) per place, for example the "flow" of a Noise; scaled by "strength"' },
      WEIGHT_MASK,
    ],
    types: { out: 'points' },
    params: {
      x: { v: 0, min: -2000, max: 2000, help: 'steady push to the right, in pixels per second, each second' },
      y: { v: 300, min: -2000, max: 2000, help: 'steady push downwards (gravity), in pixels per second, each second' },
      unit: unitPct('"x", "y", "z", "strength", "pull" and "push"'),
      z: { v: 0, min: -2000, max: 2000, help: 'steady push towards you (depth, for a Camera)' },
      strength: { v: 200, min: 0, max: 4000, help: 'for "force": how hard a direction of length 1 pushes' },
      most: { wakes: true, late: true, v: 0, min: 0, max: 100000, soft: [0, 5000], help: 'for "force": it never pushes harder than this, so a fast mouse gives no blow; 0 is no limit' },
      pull: { tab: 'Pull', v: 0, min: -4000, max: 4000, help: 'how hard points are pulled towards the place below; negative pushes them away' },
      px: { tab: 'Pull', v: 50, min: 0, max: 100, help: 'the place, in % of the canvas width' },
      py: { tab: 'Pull', v: 50, min: 0, max: 100, help: 'the place, in % of the canvas height' },
      pz: { tab: 'Pull', wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'the place, towards you, in % of the canvas height. Until this is set or wired the pull works across the canvas only and leaves the depth of a point alone' },
      reach: { tab: 'Pull', wakes: true, late: true, v: 10, min: 0.1, max: 1000, soft: [1, 100], help: 'how far this force works towards you and away from you, in % of the canvas height, around the depth of the place above. A mask is flat and counts at every depth; with this a floor can throw what lies on it and leave what is in the air alone. Until this is set or wired it works at every depth' },
      noise: { tab: 'Noise', v: 'off', choice: ['off', ...SPACE_KINDS], help: '"curl" swirls and keeps the points spread, "turbulent" draws them together into strands, "vortex" is separate eddies with calm between them, "warped curl" is folded streams and long threads' },
      push: { tab: 'Noise', show: { noise: SPACE_KINDS }, late: true, v: 200, min: 0, max: 8000, soft: [0, 1000], help: 'how hard the noise pushes, in pixels per second, each second; with more "drag" on the Points End the points follow it more closely' },
      ...spaceKnobs({ scale: 'nscale', speed: 'nspeed', layers: 'nlayers', warp: 'nwarp', stretch: 'nstretch', angle: 'nangle', evolve: 'nevolve', seed: 'nseed' },
        (kinds) => ({ noise: kinds }), 'Noise'),
      as: { tab: 'Wind', v: 'push', choice: ['push', 'wind'], help: '"push" moves every point as hard. "wind" makes the pushes above the speed of the air, in pixels per second, and only presses on what stands across it: the side of a Hold Together on "sheet", or the way a point faces. Give the weight (gravity) a Point Force of its own then' },
      catch: { tab: 'Wind', when: { as: ['wind'] }, port: true, late: true, v: 6, min: 0, max: 60, soft: [0, 20], help: 'for "wind": how well it catches the wind: a sail 10, a net 1. It also slows down what falls flat, as a leaf' },
      ...WEIGHT,
    },
    reads: (get, wired, speaks) => [...readsMask(get, wired, speaks), ...(get('as') === 'wind' ? ['nrm'] : [])],
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
  var acc: vec3f = vec3f(${sized(c, 'x')}, ${sized(c, 'y')}, ${sized(c, 'z')});
${c.wired('force') ? c.has('most') ? `  let blow: vec2f = ${c.in('force', 'q.pos.xy')}.xy * ${sized(c, 'strength')};
  let much: f32 = length(blow) / max(${c.u('most')}, 0.001);
  acc = acc + vec3f(blow / sqrt(1.0 + much * much * step(0.0005, ${c.u('most')})), 0.0);
` : `  acc = acc + vec3f(${c.in('force', 'q.pos.xy')}.xy * ${sized(c, 'strength')}, 0.0);
` : ''}${c.has('pz') ? `  let to: vec3f = vec3f(vec2f(${c.u('px')}, ${c.u('py')}) * 0.01 * U.grid, ${c.u('pz')} * 0.01 * U.grid.y) - q.pos;
  acc = acc + to / max(length(to), 1.0) * ${sized(c, 'pull')};
` : `  let to: vec2f = vec2f(${c.u('px')}, ${c.u('py')}) * 0.01 * U.grid - q.pos.xy;
  acc = acc + vec3f(to / max(length(to), 1.0) * ${sized(c, 'pull')}, 0.0);
`}${c.choice('noise') !== 'off' ? `  acc = acc + ${spacePush(c, { kind: 'noise', evolve: 'nevolve', layers: 'nlayers', scale: 'nscale', speed: 'nspeed', stretch: 'nstretch', angle: 'nangle', warp: 'nwarp', seed: 'nseed' })}(q.pos.xy, q.pos) * ${sized(c, 'push')};
` : ''}${weighs(c)}${c.has('reach') ? `  let deep: f32 = max(${c.u('reach')}, 0.01) * 0.01 * U.grid.y;
  acc = acc * clamp(2.0 - 2.0 * abs(q.pos.z - ${c.has('pz') ? `${c.u('pz')} * 0.01 * U.grid.y` : '0.0'}) / deep, 0.0, 1.0);
` : ''}${c.choice('as') === 'wind' ? `  // The air presses across the face, and drags a little along it: that is what makes a flag fly out.
  let face: vec3f = normalize(q.nrm + vec3f(0.0, 0.0, 0.0000001));
  let air: vec3f = acc - q.vel;
  let across: vec3f = face * dot(face, air);
  q.vel = q.vel + (across * (1.0 - exp(-max(${c.u('catch')}, 0.0) * dt)) + (air - across) * (1.0 - exp(-max(${c.u('catch')}, 0.0) * 0.12 * dt))${weighed(c) ? ' * w' : ''});
  return q;` : `  q.vel = q.vel + acc * ${weighed(c) ? '(dt * w)' : 'dt'};
  return q;`}` },
  },
  pointflow: {
    group: 'Points', title: 'Point Flow', also: ['Advect', 'Follow', 'Stream', 'Carry'],
    help: 'Lets points go along with a flow, between Points Begin and Points End: each point reads the direction at its own place and takes over that speed, sooner or later. Wire the "flow" of a Noise into it, or the direction of a Distance.',
    in: [
      { name: 'points', type: 'points', help: 'the points to carry along' },
      { name: 'flow', type: 'vector', label: 'flow', help: 'a direction (x, y) per place; its length is the speed, times "speed"' },
      WEIGHT_MASK,
    ],
    types: { out: 'points' },
    params: {
      speed: { v: 120, min: -2000, max: 2000, help: 'pixels per second for a direction of length 1' },
      follow: { v: 4, min: 0, max: 60, help: 'how fast a point takes over the flow: low is lazy and overshoots bends, high follows at once' },
      ...WEIGHT,
    },
    reads: readsMask,
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
${c.wired('flow') ? `${weighs(c)}  let want: vec2f = ${c.in('flow', 'q.pos.xy')}.xy * ${c.u('speed')};
  let v: vec2f = mix(want, q.vel.xy, exp(-${c.u('follow')} * ${c.dt}${weighed(c) ? ' * w' : ''}));
  q.vel = vec3f(v, q.vel.z);
` : ''}  return q;` },
  },
  pointcollide: {
    group: 'Points', title: 'Point Collide', also: ['Collision', 'Bounce', 'Obstacle', 'Wall', 'Container'],
    help: 'Keeps points out of a shape, or inside it, between Points Begin and Points End. It needs a distance: the "distance" of a Shape or of a Distance node (negative inside). A point that gets in is put back on the edge and bounces. ' +
      '"edges" makes the sides of the canvas walls as well (or all four edges), at any format, with or without a distance: a point stays inside by its own size.',
    in: [
      { name: 'points', type: 'points', help: 'the points that collide' },
      { name: 'distance', type: 'mono', label: 'distance', help: 'how far each place is from the edge, in pixels, negative inside' },
      WEIGHT_MASK,
      { name: 'volume', type: 'volume', help: 'a volume to collide with in space, in the place of the distance: a Shape 3D, an Extrude, a Points to Volume' },
    ],
    types: { out: 'points' },
    params: {
      keep: { v: 'outside', choice: ['outside', 'inside'], help: '"outside" makes the shape an obstacle, "inside" makes it a container' },
      bounce: { v: 0.5, min: 0, max: 1, help: 'how much speed is left after a bounce: 0 sticks, 1 bounces for ever' },
      slide: { v: 0.9, min: 0, max: 1, help: 'how much speed along the edge is left: 0 stops, 1 slides freely' },
      margin: { v: 0, min: -50, max: 200, px: true, help: 'keeps points this far from the edge, in pixels' },
      edges: { v: 'off', choice: ['off', 'sides', 'all'], help: 'the edges of the canvas as walls, whatever its format: "sides" the left and the right one (a floor or a Shape does the rest), "all" the top and the bottom as well. A point stays inside by its size (at most a quarter of the canvas), plus "margin"' },
      ...WEIGHT,
    },
    reads: readsMask,
    out: { out: (c) => {
      if (c.wired('volume')) return collideVolume(c, weighs, weighed(c));
      const edges = canvasEdges(c);
      if (!c.wired('distance')) return edges ? `  var q: Point = ${c.pts('points')}(i);
${edges}  return q;` : `  return ${c.pts('points')}(i);`;
      const sign = c.choice('keep') === 'inside' ? '-' : '';
      const some = weighed(c); // a weight between 0 and 1: part of the way back to the edge
      const d = (at) => `(${sign}${c.in('distance', at)}.x / U.cell)`; // in cells, negative where a point may not be
      return `  var q: Point = ${c.pts('points')}(i);
  let at: vec2f = q.pos.xy;
  let gap: f32 = ${d('at')} - ${c.u('margin')};
${weighs(c)}  if (gap < 0.0 && q.age >= 0.0) {
    var n: vec2f = vec2f(${d('at + vec2f(1.0, 0.0)')} - ${d('at - vec2f(1.0, 0.0)')}, ${d('at + vec2f(0.0, 1.0)')} - ${d('at - vec2f(0.0, 1.0)')});
    n = n / max(length(n), 0.0001); // points out of where it may not be
    q.pos = vec3f(at - n * gap${some ? ' * w' : ''}, q.pos.z);
    let into: f32 = dot(q.vel.xy, n);
    if (into < 0.0) {
      let along: vec2f = q.vel.xy - n * into;
      q.vel = ${some ? 'mix(q.vel, ' : ''}vec3f(along * ${c.u('slide')} - n * into * ${c.u('bounce')}, q.vel.z)${some ? ', vec3f(w))' : ''};
    }
  }
${edges}  return q;`;
    } },
  },
  pointtarget: {
    group: 'Points', title: 'Point Target', also: ['Target', 'Home', 'Goal', 'Attract', 'Seek', 'Arrive', 'Spring', 'Return', 'Hold', 'Morph', 'Assemble'],
    help: 'Brings every point to a place of its own, between Points Begin and Points End. "to" says where: "home" is where the point was born, "points" is the point with the same number in the points wired into "target" (a grid of points becomes a circle), "place" is one place for all. ' +
      '"how" says in which way: "spring" is an elastic band that overshoots a little, "steer" flies there and slows down so it arrives without overshooting, "force" is a steady pull that keeps swinging. ' +
      'The mask lets go: where it is 0 the point is free for the other nodes of the block.',
    in: [
      { name: 'points', type: 'points', help: 'the points to bring somewhere' },
      { name: 'target', type: 'points', help: 'for "points": where they go, point 1 to point 1; with fewer targets than points they are shared' },
      WEIGHT_MASK,
    ],
    types: { out: 'points' },
    params: {
      to: { v: 'home', choice: ['home', 'points', 'place'], help: 'where the points go: their place of birth, the points wired into "target", or one place' },
      how: { v: 'spring', choice: ['spring', 'steer', 'force'], help: '"spring": an elastic band. "steer": flies there and arrives without overshooting. "force": a steady pull' },
      along: { v: 'all', choice: ['all', 'depth'], help: '"depth": only towards you and away from you. The point is free in the picture and keeps its depth, so a flat thing that tumbles stays facing you' },
      stiffness: { show: { how: ['spring'] }, v: 40, min: 0, max: 400, soft: [0, 150], help: 'for "spring": how tight the band is: higher comes back faster' },
      damping: { show: { how: ['spring'] }, v: 8, min: 0, max: 60, soft: [0, 30], help: 'for "spring": how fast the swinging stops; from about twice the root of "stiffness" it does not overshoot (13 for 40)' },
      speed: { show: { how: ['steer'] }, v: 600, min: 0, max: 8000, soft: [0, 2000], help: 'for "steer": how fast it flies, in pixels per second' },
      follow: { show: { how: ['steer'] }, v: 8, min: 0.1, max: 60, soft: [0.1, 20], help: 'for "steer": how fast it turns towards its target: low makes wide bends' },
      arrive: { show: { how: ['steer'] }, v: 80, min: 1, max: 2000, soft: [1, 400], help: 'for "steer": from this many pixels away it slows down (from further away when it is fast and turns slowly)' },
      strength: { show: { how: ['force'] }, v: 600, min: -8000, max: 8000, soft: [-2000, 2000], help: 'for "force": how hard it pulls, in pixels per second, each second; negative pushes away' },
      x: { show: { to: ['place'] }, v: 50, min: 0, max: 100, help: 'for "place": in % of the canvas width' },
      y: { show: { to: ['place'] }, v: 50, min: 0, max: 100, help: 'for "place": in % of the canvas height' },
      z: { show: { to: ['place'] }, v: 0, min: -300, max: 300, help: 'for "place": how far towards you, in % of the canvas height' },
      weight: { ...WEIGHT.weight, wakes: false, late: false }, maskat: WEIGHT.maskat, maskname: WEIGHT.maskname,
    },
    reads: (get, wired) => [...(get('to') === 'home' ? ['home'] : []), ...readsMask(get, wired)],
    out: { out: (c) => {
      const to = c.choice('to');
      if (to === 'points' && !c.wired('target')) return `  return ${c.pts('points')}(i);`;
      return `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
${to === 'points' ? `  let t: Point = ${c.pts('target')}(i % ${c.many('target')});
  if (t.size <= 0.0) { return q; } // a target that is not there (a Scatter that found no place)
` : ''}${weighs(c)}  // From here to the target, in pixels.
  let d: vec3f = (${{ home: 'q.home', points: 't.pos' }[to] || `vec3f(vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid, ${c.u('z')} * 0.01 * U.grid.y)`} - q.pos) * U.cell${c.choice('along') === 'depth' ? ' * vec3f(0.0, 0.0, 1.0)' : ''};
${{
  spring: c.choice('along') === 'depth' ? `  q.vel.z = (q.vel.z + d.z * (${c.u('stiffness')} * w * dt)) * exp(-${c.u('damping')} * w * dt);
` : `  q.vel = (q.vel + d * (${c.u('stiffness')} * w * dt)) * exp(-${c.u('damping')} * w * dt);
`,
  steer: `  let swing: f32 = max(${c.u('follow')} * w, 0.0001);
  let near: f32 = max(${c.u('arrive')}, 4.0 * ${c.u('speed')} / swing); // turning slowly: brake earlier, or it would overshoot
  let far: f32 = length(d);
  let want: vec3f = d / max(far, 0.0001) * (${c.u('speed')} * min(far / near, 1.0));
  q.vel = mix(want, q.vel, vec3f(exp(-${c.u('follow')} * w * dt)));
`,
  force: `  q.vel = q.vel + d / max(length(d), 1.0) * (${c.u('strength')} * w * dt);
`,
}[c.choice('how')]}  return q;`;
    } },
  },
  pointkill: {
    kills: true,
    group: 'Points', title: 'Point Kill', also: ['Kill', 'Die', 'Delete', 'Remove', 'Dissolve', 'Cull', 'Death', 'Bounds'],
    help: 'Ends the life of points, between Points Begin and Points End. "on" says which: where a mask is bright, points that are too fast or too slow, points outside the canvas, a chance for every point, or points older than an age. ' +
      '"rate" is the share of them that dies per second (1 is at once) and "shrink" lets a point shrink away first. "after" says what comes then: "born again" at the source, or "gone" for good, so a picture is eaten away. On anything but "mask" the input says which points may die.',
    in: [
      { name: 'points', type: 'points', help: 'the points of which some die' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'for "mask": where points die. For the others: which points may die (1 yes, 0 never)' },
    ],
    types: { out: 'points' },
    params: {
      on: { v: 'mask', choice: ['mask', 'speed', 'outside', 'chance', 'age'], help: 'which points die: where the mask is bright, by their speed, outside the canvas, every point by chance, or by their age' },
      side: { show: { on: ['speed'] }, v: 'too fast', choice: ['too fast', 'too slow'], help: 'for "speed": which side of "pace" dies' },
      threshold: { show: { on: ['mask'] }, v: 0.5, min: 0, max: 1, help: 'for "mask": points die where the mask is above this' },
      pace: { show: { on: ['speed'] }, v: 300, min: 0, max: 8000, soft: [0, 1000], help: 'for "speed": the speed that counts, in pixels per second' },
      margin: { show: { on: ['outside'] }, v: 20, min: -2000, max: 2000, soft: [-100, 200], px: true, help: 'for "outside": how far outside the canvas, in pixels' },
      older: { show: { on: ['age'] }, v: 2, min: 0, max: 60, soft: [0, 10], help: 'for "age": points older than this many seconds' },
      soft: { show: { on: ['mask', 'speed', 'outside', 'age'] }, v: 0, min: 0, max: 1, help: 'how gradually it starts past the limit: 0 is a hard border, higher makes it rarer close to it' },
      rate: { v: 0.9, min: 0, max: 1, help: 'the share of those points that dies per second: 0.5 is half of them, 1 is all of them at once' },
      young: { tab: 'Death', v: 0, min: 0, max: 60, soft: [0, 5], help: 'a point younger than this many seconds never dies here' },
      shrink: { tab: 'Death', v: 0.3, min: 0, max: 10, soft: [0, 2], help: 'seconds in which a point shrinks away before it is dead' },
      after: { tab: 'Death', v: 'born again', choice: ['born again', 'gone'], help: 'what happens then: the point is born again at the source, or it is gone for good' },
      seed: { tab: 'Death', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other chances' },
      weight: { ...WEIGHT.weight, wakes: false, late: false }, maskat: WEIGHT.maskat, maskname: WEIGHT.maskname,
    },
    reads: readsMask,
    out: { out: (c) => {
      const on = c.choice('on');
      // Outside a block there is no life to end.
      if (!c.born?.kills.includes(c.id) || (on === 'mask' && !c.wired('mask'))) return `  return ${c.pts('points')}(i);`;
      const past = {
        mask: () => [`${c.in('mask', maskPlace(c))}.x - ${c.u('threshold')}`, '1.0'],
        speed: () => [c.choice('side') === 'too slow' ? `${c.u('pace')} - length(q.vel)` : `length(q.vel) - ${c.u('pace')}`, `max(${c.u('pace')}, 1.0)`],
        outside: () => [`max(max(-q.pos.x, q.pos.x - U.grid.x), max(-q.pos.y, q.pos.y - U.grid.y)) - ${c.u('margin')}`, 'U.grid.y * 0.5'],
        age: () => [`q.age - ${c.u('older')}`, `max(${c.u('older')}, 0.01)`],
      }[on]?.();
      return `  var q: Point = ${c.pts('points')}(i);
  // Not there, too young, or dying already (see Points Begin for the mark in "b").
  if (q.life < 0.0 || q.age < max(${c.u('young')}, 0.0) || q.b - floor(q.b) > 0.1) { return q; }
  let dt: f32 = ${c.dt};
${on === 'mask' ? `  let w: f32 = clamp(${c.u('weight')}, 0.0, 1.0);
` : weighs(c)}${past ? `  let past: f32 = ${past[0]};
  if (past <= 0.0) { return q; }
  let held: f32 = clamp(past / max(${c.u('soft')} * ${past[1]}, 0.000001), 0.0, 1.0);
` : '  let held: f32 = 1.0;\n'}  // So many per second, whatever the length of a step; the age in the draw makes every substep a new one.
  let share: f32 = clamp(${c.u('rate')} * held * w, 0.0, 1.0);
  let die: f32 = select(1.0 - pow(1.0 - min(share, 0.999), dt), 1.0, share > 0.999);
  if (rnd(i + 131071u * u32(max(${c.u('seed')}, 0.0) + 0.5), u32(U.frame), 71u + u32(q.age * 4000.0)) >= die) { return q; }
  // The growing and shrinking of Points End stops for a dying point: it goes on from the size it shows now.
  let f: f32 = ${c.ofEnd('fade')};
  if (q.life > 0.0 && f > 0.0) {
    let t: f32 = clamp(q.age / q.life, 0.0, 1.0);
    q.size = q.size * smoothstep(0.0, f, t) * (1.0 - smoothstep(1.0 - f, 1.0, t));
  }
  let away: f32 = max(${c.u('shrink')}, 0.0);
  if (away <= 0.0) { q.size = 0.0; }
  q.life = max(q.age + away, 0.0001);
  q.b = floor(q.b) + ${c.choice('after') === 'gone' ? '0.25' : '0.5'};
  return q;`;
    } },
  },
  pointfield: {
    group: 'Points', title: 'Points to Field', also: ['Density', 'Points to picture', 'Rasterize', 'Pressure', 'Crowd'],
    help: 'Turns points back into pictures that other nodes can read: "density" is how many points are near each place, "velocity" is the speed they have there, and "spread" points away from where they crowd. ' +
      'Wire "spread" into the "force" of a Point Force inside the block and the points push each other apart.',
    in: [{ name: 'points', type: 'points', help: 'the points to count' }],
    types: { density: { type: 'mono', label: 'mask' }, velocity: { type: 'vector', label: 'flow' }, spread: { type: 'vector', label: 'direction' } },
    params: {
      radius: { v: 12, min: 2, max: 200, px: true, help: 'how far a point counts, in pixels: larger is smoother and costs more' },
      gain: { v: 1, min: 0, max: 20, help: 'how much one point adds to "density"' },
      grid: { v: 'half', choice: ['full', 'half'], help: 'how fine the pictures are; "half" is cheaper and smooth enough for most uses' },
    },
    hold: {
      prec: 'f16',
      scale: (c) => (c.choice('grid') === 'half' ? 2 : 1),
      steps: [{
        to: '', count: 'points',
        blend: () => 'add',
        // rg: the speed times the weight, a: the weight; the picture divides them.
        splat: (c) => `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${c.scale};
  let ext: vec2f = ceil(U.grid / cellsz) * cellsz;
  let r: f32 = max(${c.u('radius')}, 1.5 * cellsz);
  var s: Splat;
  s.pos = vec4f((q.pos.xy + corner * r) / ext, select(0.0, 1.0, q.size > 0.0), 0.5);
  s.col = vec4f(q.vel.xy * 0.01, 0.0, 1.0);
  return s;`,
        frag: () => `  let k: f32 = max(1.0 - dot(uv, uv), 0.0);
  return col * k * k;`,
      }],
    },
    out: {
      density: (c) => `  return vec4f(${c.grid}At(p).a * ${c.u('gain')});`,
      velocity: (c) => `  let v: vec4f = ${c.grid}At(p);
  return vec4f(v.xy * 100.0 / max(v.a, 0.001), 0.0, 1.0);`,
      spread: (c) => `  let h: f32 = ${c.scale};
  let g: vec2f = vec2f(${c.grid}At(p + vec2f(h, 0.0)).a - ${c.grid}At(p - vec2f(h, 0.0)).a, ${c.grid}At(p + vec2f(0.0, h)).a - ${c.grid}At(p - vec2f(0.0, h)).a);
  return vec4f(-g * ${c.u('gain')}, 0.0, 1.0);`,
    },
  },
  rendertype: {
    group: 'Points', title: 'Render Type', also: ['Points to letters', 'Kinetic type', 'Draw letters', 'Type Render'], type: true,
    help: 'Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point. So whatever moves the points moves the letters. ' +
      'Wire "points" of a Text in, with any nodes for points in between. Other points (a Point Pattern, for example) can carry the letters of a Text too: wire those into "points" and the points of the Text into "type". ' +
      'The letters lie on top of the picture as real, sharp text as long as they reach it in place, and are left to the picture behind a node that moves or smears it, or when there are very many (more than 1000, or 300 on a phone). ' +
      'With "vary" every letter has a weight or a width of its own, from a number of its point, when the font has them (a variable font). ' +
      'A point with a number called "bend" bends its letter (Text on Curve writes it): 0 is straight, 0.5 is round a circle with a radius of one letter height, below 0 the other way. ' +
      'A point with a number called "fill" (a Point Style with "colourway: fill") fills its letter from below with its colour, as far as the number says (0 to 1), and the rest of the letter is "above".',
    in: [{ name: 'points', type: 'points', help: 'the points that carry the letters' },
      { name: 'type', type: 'points', help: 'optional: the points of the Text whose letters to use. The first point gets the first letter, and they start again when there are more points than letters' },
      { name: 'move', type: 'vector', label: 'direction', help: 'optional: pulls the letters themselves out of shape, how far in pixels at every place: "move" of an Elastic, or the "flow" of a Noise. They stay sharp, and it costs far less than pulling at their picture' }],
    types: { out: 'color', mask: 'mono', swept: 'color', sweptmask: 'mono' },
    reads: (get) => (VARIES.includes(get('vary')) ? [get('name')] : String(get('pick') ?? '').trim() ? [String(get('pick')).trim()] : []),
    params: {
      pivot: { v: 'centre', choice: ['centre', 'baseline'], help: 'the place in a letter that it turns and grows around: its middle, or the middle of the line it stands on' },
      scale: { v: 1, min: 0, max: 10, help: 'makes every letter larger or smaller' },
      letters: { v: 'auto', choice: ['auto', 'always', 'never'], help: 'the real letters on top: "auto" hides them when an effect changes their shape' },
      clip: { show: { vary: ['off'] }, v: 'off', choice: ['off', 'line'], fixed: true, help: '"line" shows a letter only inside the line it came from (where its point is at home): move the points down with a Point Style and a Stagger, and the line slides up from behind its own edge. Not together with a "fill" on the points' },
      band: { when: { clip: ['line'] }, show: { clip: ['line'] }, late: true, port: true, v: 2, min: 0.1, max: 12, soft: [0.5, 4], help: 'how high the line is that a letter shows in, in times the size of its point: 2 is about the height of a line of text' },
      above: { late: true, v: [0.086, 0.086, 0.1], help: 'for letters whose point has a number "fill": the colour of the part above the fill' },
      grid: { v: 'picture', choice: ['picture', 'fine'], help: 'how fine the letters are drawn: "picture" goes with the pixels you see, "fine" is twice as sharp (four times the memory), for a node behind it that makes them larger or pulls them out, such as an Elastic, a Warp or a Transform' },
      pick: { show: { vary: ['off'] }, tab: 'Labels', v: '', code: true, line: true, help: 'the name of a number of the point that says which letter it shows, or which word or line (see "per" of the Text): 0 is the first, below 0 none. So a simulation can hand out texts. Empty: in their order' },
      stand: { show: { vary: ['off'] }, tab: 'Labels', v: 'on it', choice: Object.keys(STANDS), help: 'where the letters stand at their point: in the middle of it, or beside it. A point with a "width" and a "height" (a block of a Layout) counts as that box, another one as a dot of its size. "inside it" makes them as large as fits in the box' },
      gap: { when: { stand: Object.keys(STANDS).filter((k) => STANDS[k]) }, show: { stand: Object.keys(STANDS).filter((k) => STANDS[k]) }, tab: 'Labels', port: true, v: 0.2, min: -2, max: 10, soft: [0, 2], help: 'the room between the letters and what they stand at, in times the height of the letters' },
      vary: { tab: 'Axes', v: 'off', choice: ['off', 'weight', 'width', 'both'], help: 'gives every letter a weight, a width or both of its own, for a font that has them. The letters are then always drawn in the picture' },
      name: { show: { vary: VARIES }, tab: 'Axes', v: 't', code: true, line: true, help: 'the name of the number of the point that says where it is: 0 is the first of the two ends below, 1 the second. A Stagger writes "t"' },
      weight0: { when: { vary: ['weight', 'both'] }, tab: 'Axes', v: 100, min: 1, max: 1000, soft: [100, 900], port: false, help: 'the weight of a letter at 0 (100 is thin, 400 normal, 900 black)' },
      weight1: { when: { vary: ['weight', 'both'] }, tab: 'Axes', v: 900, min: 1, max: 1000, soft: [100, 900], port: false, help: 'the weight of a letter at 1' },
      width0: { show: { vary: ['width', 'both'] }, tab: 'Axes', v: 'normal', choice: Object.keys(STRETCH), help: 'the width of a letter at 0' },
      width1: { show: { vary: ['width', 'both'] }, tab: 'Axes', v: 'extra expanded', choice: Object.keys(STRETCH), help: 'the width of a letter at 1' },
      room: { when: { vary: VARIES }, tab: 'Axes', port: true, v: 1, min: 0, max: 2, soft: [0, 1], help: 'how much the other letters of the line make room for a letter that gets wider: at 0 they stay where they are' },
      line: { show: { vary: VARIES }, tab: 'Axes', v: 'grows', choice: ['grows', 'keeps its length'], help: 'a line whose letters get wider or narrower: it grows and shrinks with them (as far as "room" says), or it keeps its length, so a wide letter squeezes the others, as in a poster where every line is as wide as the page. It counts the letters, not the spaces between words' },
    },
    // The picture of the letters is as large as the image: one texel per pixel, so they are as sharp as the picture.
    // "row" is what the page reads to put its own letters in the same place (type.js): per point x, y, turn, growth and its colour.
    hold: {
      prec: 'f16', scale: () => 1,
      steps: (c) => (VARIES.includes(c.choice('vary')) ? [...AXIS_STEPS, { to: '', full: 'one', ...fineType(c), cols: bendy, count: 'points', blend: () => 'over', more: 4, splat: axisSplat, frag: axisFrag }, TYPE_ROW] : sweeping(c, [{
        to: '', full: 'one', ...fineType(c), cols: bendy, count: 'points', blend: () => 'over', more: c.given('fill') || clipped(c) ? 4 : true,
        splat: (c, sweep = '') => {
          const t = c.type();
          if (!t) return '  return Splat(vec4f(0.0), vec4f(0.0), 1.0, vec2f(0.0));';
          const g = t.rows();
          return `  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
  let q: Point = ${c.pts('points')}(i);
  ${c.given(SWAP) || picks(c) ? 'var' : 'let'} k: u32 = ${t.row('i')} % max(n, 1u);
${picked(c)}${swapped(c)}  let at: vec2i = vec2i(i32(k % 256u), i32(k / 256u) * 3);
  let place: vec4f = ${g}Raw(at); // where the letter is in its picture: a corner and the size
  let box: vec4f = ${g}Raw(at + vec2i(0, 1)); // the same corner seen from the point in pixels, texels per pixel, the line it stands on
  ${stands(c) || picks(c) ? 'var' : 'let'} grow: f32 = q.size * U.cell / max(${g}Raw(at + vec2i(0, 2)).x, 0.000001) * ${c.u('scale')};
${standing(c, `${g}Raw(at + vec2i(0, 2)).xy`)}${picks(c) ? '  if (chosen < 0.0) { grow = 0.0; }\n' : ''}  let part: vec2f = corner * 0.5 + 0.5;
  let pivot: vec2f = vec2f(0.0, ${c.choice('pivot') === 'baseline' ? 'box.w' : '0.0'});
  ${c.given('bend') ? 'var' : 'let'} local: vec2f = (box.xy + part * place.zw / max(box.z, 0.000001) - pivot) * grow${stands(c) && !c.given('bend') ? ' + beside' : ''};
${bent(c, stands(c) ? ' + beside' : '')}  let ca: f32 = cos(q.turn);
  let sa: f32 = sin(q.turn);
  ${c.wired('move') ? 'var' : 'let'} to: vec2f = q.pos.xy * U.cell + pivot + vec2f(local.x * ca - local.y * sa, local.x * sa + local.y * ca);
${sweep}${pulled(c)}  var s: Splat;
  s.pos = vec4f(to / U.view, select(0.0, 1.0, grow > 0.0 && n > 0u${sweep ? ' && step < steps' : ''}), 0.0);
  s.col = q.col;
  s.more = ${c.given('fill') ? `vec4f(place.xy + part * place.zw, clamp(q.${c.given('fill')}, 0.0, 1.0), part.y); // (and how far it is filled, and how far down this corner is)`
    : clipped(c) ? `vec4f(place.xy + part * place.zw, (to.y - q.home.y * U.cell) / max(q.size * U.cell * ${c.u('band')} * 0.5, 0.0001), U.view.y / U.render.y / max(q.size * U.cell * ${c.u('band')} * 0.5, 0.0001)); // (and how far this corner is from the line it came from: 1 at the edge of its band)` : 'place.xy + part * place.zw'};
  s.fw = box.z * U.view.x / max(grow${c.wired('move') ? ' * wider' : ''} * U.render.x${c.choice('grid') === 'fine' ? ` * ${FINER}` : ''}, 0.000001); // texels per pixel of the image
  return s;`;
        },
        frag: (c) => {
          const t = c.type();
          if (!t) return '  return vec4f(0.0);';
          const tap = c.fn('tap', 'vec4f', () => {
            const g = t.sheet();
            return `  let q: vec2f = p - 0.5;
  let a: vec2i = vec2i(floor(q));
  let f: vec2f = fract(q);
  return mix(mix(${g}Raw(max(a, vec2i(0))), ${g}Raw(max(a + vec2i(1, 0), vec2i(0))), f.x), mix(${g}Raw(max(a + vec2i(0, 1), vec2i(0))), ${g}Raw(max(a + vec2i(1, 1), vec2i(0))), f.x), f.y);`;
          });
          // The mean over the pixel: the picture of the letters is finer than the image, and more so for a letter that shrinks.
          return `  var n: i32 = 4;
  if (fw <= 2.5) { n = 2; }
  if (fw <= 1.0) { n = 1; }
  var acc: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < n; j++) {
    for (var i: i32 = 0; i < n; i++) { acc = acc + ${tap}(more${c.given('fill') || clipped(c) ? '.xy' : ''} + ((vec2f(f32(i), f32(j)) + 0.5) / f32(n) - 0.5) * fw); }
  }
  acc = acc / f32(n * n);
  // A letter drawn larger than its picture: its edge there is one texel wide, which is made one pixel wide again.
  if (fw < 1.0 && acc.a > 0.0) { acc = acc * (clamp((acc.a - 0.5) / max(fw, 0.2) + 0.5, 0.0, 1.0) / acc.a); }
${c.given('fill') ? `  // filled from below as far as its point says, in its own colour; above that the colour "above", never a mix of the two
  return acc * select(vec4f(${c.u('above')} * col.a, col.a), col, more.w >= 1.0 - more.z);` : clipped(c) ? `  // only inside the band of the line it came from, with an edge of about a pixel
  return acc * col * clamp((1.0 - abs(more.z)) / max(more.w, 0.000001) + 0.5, 0.0, 1.0);` : '  return acc * col;'}`;
        },
      }], TYPE_ROW)),
    },
    out: { out: (c) => `  return ${c.grid}At(p);`, mask: (c) => `  return vec4f(${c.grid}At(p).a);` },
    // What a Trail reads of it: the letters also on their way from where they stood a step before (compile.js).
    parts: { swept: (c) => { c.read(`${c.grid}_sw`); return `  return ${c.grid}_swAt(p);`; }, sweptmask: (c) => { c.read(`${c.grid}_sw`); return `  return vec4f(${c.grid}_swAt(p).a);`; } },
  },
  renderpoints: {
    version: 2, // 1: a new one drew on "fine" (migrate() gives it that); now on "picture"
    group: 'Points', title: 'Render Points', also: ['Points to picture', 'Dots', 'Splat', 'Draw points'],
    help: 'Draws points as a picture: every point a dot of its own size and colour. "add" sums their light, "over" lays them on top of each other in the order of their numbers, "depth" lets the nearest point cover (for points behind a Camera). ' +
      '"surface" is for a Shade, which lights every round point as a little ball, together with other surfaces. The other outputs say where that surface is, for a Depth Composite or a look of your own: "depth" is how far it is from the camera in pixels, "normal" where it faces, "thickness" how much of all points together lies behind a pixel. "motion" is how fast the point there moves over the screen, in pixels per second, with everything that moves it (the Camera too), and "id" is its number: the row of the point plus 1, and 0 where there is nothing. Read an id straight from here: a node that blends or blurs it makes another number of it. They cost nothing until you use them.',
    in: [{ name: 'points', type: 'points', help: 'the points to draw' },
      { name: 'stamp', type: 'color', help: 'for the shape "stamp": a picture drawn at every point (the square in the middle of it), with the size, turn and colour of the point' },
      { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front' }],
    types: { out: 'color', ...SURFACE_TYPES }, onAsk: SURFACE_OUTS,
    params: {
      shape: { v: 'disc', choice: ['disc', 'gaussian', 'glow', 'square', 'stamp', 'splat'], help: '"gaussian" is a soft blob that fades from its middle, without an edge; "stamp" draws the picture wired into "stamp" at every point; "splat" draws the splats of a Splat In as they were captured: each a blob stretched and turned in space (a point that is no splat is a round blob). Use it with blend "sorted"' },
      blend: { v: 'add', choice: ['add', 'over', 'depth', 'sorted'], help: '"add" sums the light of points that overlap, "over" covers in the order of the rows, "depth" lets the nearest point cover, "sorted" covers from back to front: the points are sorted by depth on the video card in every picture, so see-through splats are right from every side (it costs a few passes more)' },
      scale: { v: 1, min: 0, max: 20, help: 'makes every point larger or smaller' },
      soft: { v: 0.3, min: 0, max: 1, help: 'how soft the edge of a dot is' },
      gain: { v: 1, min: 0, max: 10, help: 'brightness' },
      facing: { show: { shape: ['disc', 'gaussian', 'glow'] }, wakes: true, late: true, v: 0, min: 0, max: 1, help: 'for a Shade: what the light sees of a point. 0 is a ball of its own, so sand stays loose grains; 1 is the normal the point carries, so all grains together are lit as the heap they lie in. In between is both. A Point Normal in front of this says how they lie ("height" with a picture of the heap); points on a ball or a helix know it already' },
      grid: { v: 'picture', choice: ['picture', 'fine', 'full', 'half'], help: 'how fine the picture of the points is; "picture" goes with the pixels of the picture, two cells along each side of one, so small points are round and, in a Shade with "edges" on smooth, have no steps (it takes the most memory); "fine" is twice as fine as the grid of the canvas' },
      filter: { tab: 'Stamp', v: '16', choice: ['off', '4', '16'], help: 'for the shape "stamp": how many times the stamp is looked at inside one cell of the picture. A thin line of a stamp is less than a cell wide when the point is small; "off" gives a dotted line, "4" and "16" a line (16 costs four times as much)' },
      streaks: { tab: 'Streaks', v: 'off', choice: ['off', 'on', 'blur'], help: '"on" draws a moving point as a streak along the way it moves (points in a Points block have a speed; a point that stands still stays a dot). It is a way to draw points, live on the canvas too. ' +
        '"blur" is the blur of a camera on every point: it is smeared over the way it went over the screen while the shutter was open, with everything that moves it (the Camera too), and its light is spread over that way, so a fast point is longer and fainter. Live on the canvas, and in a render it goes together with "motion blur" on the Output: fewer pictures in between are needed there' },
      stretch: { show: { streaks: ['on'] }, tab: 'Streaks', late: true, v: 0.05, min: 0, max: 0.5, help: 'for streaks: a streak is as long as the way the point travels in this many seconds' },
      shutter: { when: { streaks: ['blur'] }, tab: 'Streaks', late: true, v: 1, min: 0, max: 16, soft: [0, 4], help: 'for "blur": how long the shutter is open for these points, in times the "shutter" of the Output (the one place where it is set for the whole project). 1 follows it; 2 smears twice as far' },
      path: { show: { streaks: ['blur'] }, tab: 'Streaks', v: 'auto', choice: ['auto', 'straight', 'curved'], help: 'for "blur": "curved" bends the smear along the way the point really went (it remembers two steps), so a point in a whirl leaves an arc; "straight" is a line and costs less. "auto" is curved on Desktop and Render, straight on Web' },
      open: { when: { streaks: ['blur'] }, hidden: true, shutter: true, late: true, port: false, v: 0.5 }, // how many steps the shutter is open, filled in by the runtime
    },
    hold: {
      prec: 'f16',
      scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      steps: (c) => [...depthOrder(c), {
        to: '', ...sheetOf(c), count: 'points', ...(pictureOfBalls(c) ? { more: true, z: ballsZ } : {}),
        blend: (c) => (c.choice('blend') === 'sorted' ? 'over' : c.choice('blend')), ...(lendsStamp(c) ? { more: 4 } : {}),
        ...(blurs(c) && bends(c) ? { cols: () => [BLUR_COLS, 1] } : {}), ...(blursStamp(c) ? { more: true } : {}),
        splat: (c) => (c.choice('blend') === 'sorted' ? sortedRow(c) : '') + (c.choice('shape') === 'splat' ? splatQuad(c) : `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${cellOf(c)};
  let ext: vec2f = ${extOf(c)};
  // Never smaller than a cell of this grid: a tiny point then is fainter, not gone.
  let want: f32 = q.size * ${c.u('scale')};
  let r: f32 = max(want, 0.75 * cellsz)${c.choice('shape') === 'gaussian' ? ' * 2.0' : ''};
  let dim: f32 = (want * want) / (r * r)${c.choice('shape') === 'gaussian' ? ' * 4.0' : ''};
  let ca: f32 = cos(q.turn);
  let sa: f32 = sin(q.turn);
  let off: vec2f = vec2f(corner.x * ca - corner.y * sa, corner.x * sa + corner.y * ca) * r;
  var s: Splat;
  s.pos = vec4f((q.pos.xy + off) / ext, select(0.0, 1.0, want > 0.0), 0.5 - atan(q.pos.z / U.grid.y) * 0.3183099);${c.choice('streaks') === 'on' ? `
  // A streak: the dot reaches back along the way the point came, over "stretch" seconds.
  let way: vec2f = q.vel.xy / U.cell * ${c.u('stretch')};
  let far: f32 = length(way);
  if (far > 0.0) {
    let along: vec2f = way / far;
    let reach: vec2f = along * (corner.x * (r + 0.5 * far)) + vec2f(-along.y, along.x) * (corner.y * r) - way * 0.5;
    s.pos = vec4f((q.pos.xy + reach) / ext, s.pos.z, s.pos.w);
  }` : ''}
  s.col = q.col * ${c.u('gain')} * dim;
  s.fw = 1.0 / r;
${blurs(c) ? blurQuad(c) : ''}${lendsStamp(c) ? lendMore(c, pictureOfBalls(c)) : pictureOfBalls(c) ? ballsMore(c) : ''}  return s;`) + (c.choice('blend') === 'sorted' ? '  }\n' : ''),
        frag: (c) => {
          if (c.choice('shape') === 'splat') { // a gaussian, its quad three sigma along each of its two axes on the screen
            return c.choice('blend') === 'depth' ? '  let a: f32 = exp(-4.5 * dot(uv, uv));\n  if (a * col.a < 0.3) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return vec4f(col.rgb / max(col.a, 0.0001), 1.0);'
              : '  let a: f32 = select(exp(-4.5 * dot(uv, uv)), 0.0, dot(uv, uv) > 1.0);\n  return col * a;';
          }
          const soft = `max(${c.u('soft')}, 0.02)`;
          // A stamp: the square in the middle of the picture, tinted by the point.
          if (c.choice('shape') === 'stamp' && c.wired('stamp')) {
            const lent = lendLine(c, pictureOfBalls(c)); // the numbers of this point, for the Point Values in the picture
            // A thin line of the stamp is a fraction of a cell wide here: four samples inside the cell
            // (a rotated grid) make it a line and not a dotted line.
            const n = { '4': 2, '16': 4 }[c.choice('filter')] || 1, offs = [];
            for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) offs.push([(a + 0.5) / n - 0.5 + (b % 2) * 0.0, (b + 0.5) / n - 0.5]);
            const four = offs.map(([x, y]) => c.in('stamp', `U.grid * 0.5 + (uv + vec2f(${x}, ${y}) * fw) * 0.5 * min(U.grid.x, U.grid.y)`)).join(' + '), mul = (1 / offs.length).toFixed(6);
            if (blursStamp(c)) return blurStamp(c, `(${four}) * ${mul}`);
            return c.choice('blend') === 'depth'
              ? `${lent}  let st: vec4f = (${four}) * ${mul};\n  if (st.a < 0.5) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return st * col;`
              : `${lent}  return (${four}) * ${mul} * col;`;
          }
          const a = { square: `1.0 - smoothstep(1.0 - ${soft}, 1.0, max(abs(uv.x), abs(uv.y)))`, glow: 'exp(-4.0 * dot(uv, uv)) * (1.0 - smoothstep(0.7, 1.0, length(uv)))',
            // The quad is twice the size of the point: its radius is two sigma, and the blob has faded at the rim.
            gaussian: 'exp(-8.0 * dot(uv, uv)) * (1.0 - smoothstep(0.8, 1.0, length(uv)))' }[c.choice('shape')] || `1.0 - smoothstep(1.0 - ${soft}, 1.0, length(uv))`;
          if (blurs(c) && blurIn(c) === 'fw') return blurFrag(a);
          // With "depth" a pixel either belongs to the point or not, or a soft rim would hide what lies behind it.
          // Inside the point it covers fully: the shape only makes it darker towards the rim (a soft dot reads
          // as a little ball). Half see-through pixels would show what happened to be drawn before them, not
          // what lies behind them, and that differs from point to point.
          return c.choice('blend') === 'depth' ? `  let a: f32 = ${a};\n  if (a < ${c.choice('shape') === 'gaussian' ? '0.2' : '0.5'}) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return vec4f(col.rgb * a, col.a);` : `  return col * (${a});`;
        },
      }, ...surfaceSteps(c)],
    },
    out: { out: (c) => `  return ${c.grid}At(p);`, ...surfaceOut },
    reads: (get, wired, speaks) => (speaks('facing') ? ['nrm'] : []),
    parts: { dot: dotPart }, lends: ['stamp'], // for pointshadow.js; and the picture its points lend their numbers to
  },
  follow: {
    group: 'Simulate', title: 'Follow', also: ['Spring', 'Smooth', 'Lag', 'Ease', 'Filter'],
    help: 'A number that follows the number coming in, with a delay. A Vector works too: x and y each follow. "smooth" glides towards it, "spring" shoots past and swings back. ' +
      'Behind a square Oscillator a jump becomes a movement.',
    version: 2, // 1: of a Vector only x went along, and a number came out
    in: [{ name: 'source', help: 'the number to follow, or a Vector such as the "pos" of a Pointer (of a field: the number at the middle of the canvas)' }],
    types: { out: { pair: 'source' } },
    params: {
      mode: { v: 'smooth', choice: ['smooth', 'spring'] },
      time: { v: 0.5, min: 0.05, max: 5, help: 'about how many seconds it takes to get there' },
      bounce: { show: { mode: ['spring'] }, v: 0.5, min: 0, max: 1, help: 'for "spring": 0 arrives without swinging, 1 swings for a long time' },
    },
    // One number with memory: a small grid in which every cell holds the same
    // (x: where it is, y: how fast it moves, z: 1 once it has started).
    state: {
      blends: true, prec: 'f32', scale: 32,
      // (of a Vector the even columns follow x and the odd ones y)
      step: (c) => (c.outType('out') === 'vector' ? `  let s: vec4f = ${c.grid}Raw(vec2i(c.x & 1, 0));
  let both: vec2f = ${c.in('source', 'U.grid * 0.5')}.xy;
  let goal: f32 = select(both.x, both.y, (c.x & 1) == 1);
` : `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let goal: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
`) + `  if (s.z < 0.5) { return vec4f(goal, 0.0, 1.0, 0.0); }
  let tau: f32 = max(${c.u('time')}, 0.05);
` + (c.choice('mode') === 'spring' ? `  let w: f32 = 4.0 / tau;
  let z: f32 = 1.0 - 0.92 * clamp(${c.u('bounce')}, 0.0, 1.0);
  let v: f32 = s.y + (w * w * (goal - s.x) - 2.0 * z * w * s.y) * U.dt;
  return vec4f(s.x + v * U.dt, v, 1.0, 0.0);` : `  return vec4f(mix(goal, s.x, exp(-3.0 * U.dt / tau)), 0.0, 1.0, 0.0);`),
    },
    out: { out: (c) => (c.outType('out') === 'vector' ? `  return vec4f(${c.grid}Raw(vec2i(0)).x, ${c.grid}Raw(vec2i(1, 0)).x, 0.0, 0.0);` : `  return vec4f(${c.grid}Raw(vec2i(0)).x);`) },
  },
  // The small nodes that make behaviour of events: each remembers one number.
  toggle: {
    group: 'Simulate', title: 'Toggle', also: ['Flip', 'Latch', 'Switch on off', 'On off'],
    help: 'Flips between 0 and 1 each time something happens. Wire an age into "event" (the "click" of a Pointer, the "age" of a Key or a Trigger), or with mode "level" any number that rises above 0.5.',
    in: [{ name: 'event', default: NO_EVENT, help: 'an age that falls back to 0 on an event (mode "event"), or a level (mode "level")' }],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level'] },
      start: { v: 'off', choice: ['off', 'on'] },
    },
    // x: 0 or 1, y: what came in one step ago, z: 1 once it has started
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('event', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(${c.choice('start') === 'on' ? '1.0' : '0.0'}, e, 1.0, 0.0); }
  return vec4f(select(s.x, 1.0 - s.x, ${fires(c, 'e', 's.y')}), e, 1.0, 0.0);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  counter: {
    group: 'Simulate', title: 'Counter', also: ['Count', 'Step', 'Select', 'Index', 'Cycle'],
    help: 'Counts events: "add" is added each time something happens in "event" (see Toggle). It runs from "min" to "max"; past the end it wraps round (to pick one of a few things in turn: wire it into the "pick" of a Switch), stops, or goes on. "reset" sets it back to "start".',
    in: [
      { name: 'event', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level' },
      { name: 'reset', default: NO_EVENT, help: 'the same, to start again' },
    ],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level'] },
      end: { v: 'wrap', choice: ['wrap', 'stop', 'free'], help: 'what happens past min and max' },
      start: { v: 0, min: -1000, max: 1000, help: 'where it begins and returns to' },
      add: { v: 1, min: -100, max: 100, help: 'how much one event adds' },
      min: { v: 0, min: -1000, max: 1000, help: 'the lowest it counts to' },
      max: { v: 3, min: -1000, max: 1000, help: 'the highest it counts to' },
    },
    // x: the count, y: event one step ago, z: 1 once it has started, w: reset one step ago
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('event', 'U.grid * 0.5')}.x;
  let r: f32 = ${c.in('reset', 'U.grid * 0.5')}.x;
  if (s.z < 0.5 || ${fires(c, 'r', 's.w')}) { return vec4f(${c.u('start')}, e, 1.0, r); }
  var n: f32 = s.x;
  if (${fires(c, 'e', 's.y')}) {
    n = n + ${c.u('add')};
` + (c.choice('end') === 'free' ? '' : `    if (n > ${c.u('max')}) { n = ${c.choice('end') === 'wrap' ? c.u('min') : c.u('max')}; }
    if (n < ${c.u('min')}) { n = ${c.choice('end') === 'wrap' ? c.u('max') : c.u('min')}; }
`) + `  }
  return vec4f(n, e, 1.0, r);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // Something to take hold of: a drag moves it as far as the hand moves, a throw keeps going and slows down, and with
  // "back" it swings home. The state is four cells: x and y (the number, its speed, 1, where the hand wants it), the
  // pointer one step ago (x, y, down, 1), and how far this press has moved and when the last tap was.
  drag: {
    group: 'Input', title: 'Drag', also: ['Grab', 'Throw', 'Fling', 'Inertia', 'Momentum', 'Swipe', 'Turn by hand', 'Spin by hand', 'Spin with the mouse', 'Rotate with the mouse', 'Tap', 'Click or drag', 'Trackball'],
    help: 'A number you move by hand: dragging moves "x" and "y" as far as the pointer moves (times "gain"), letting go throws it on, and it slows down over "glide" seconds. ' +
      '"weight" makes it heavy: it comes after the hand and overshoots a little. "back" swings it home to "rest" once it is let go. Wire "x" into the "turn" of a shape to spin it by hand. ' +
      '"held" is 1 while it is held, "tap" the seconds since a click that did not drag (a drag is not a click), "speed" how fast it moves. With "area" wired only a press inside it takes hold.',
    in: [{ name: 'area', type: 'mono', label: 'mask', help: 'where a press takes hold (the "mask" of a Shape, the letters of a Text); everywhere when nothing is wired' }],
    types: { x: 'value', y: 'value', held: 'value', tap: 'value', speed: 'value' },
    params: {
      gain: { v: 1, min: -10000, max: 10000, soft: [-360, 360], help: 'how much a drag over the whole height of the canvas adds: 1 counts in canvas heights, 360 turns a shape once round' },
      weight: { v: 0.2, min: 0, max: 1, help: '0 sticks to the hand; more is heavier: it follows a moment later and overshoots a little' },
      glide: { v: 0.8, min: 0, max: 10, help: 'after a throw: about how many seconds it keeps going. 0 stops at once' },
      back: { v: 0, min: 0, max: 10, help: 'after letting go: about how many seconds it takes to swing home to "rest". 0 stays where it was left' },
      rest: { v: 0, min: -10000, max: 10000, soft: [-360, 360], help: 'where it starts, and where "back" brings it' },
      axes: { v: 'both', choice: ['both', 'x', 'y'], help: 'which way a drag counts: "x" leaves "y" at "rest"' },
    },
    state: {
      ...MEMO, blends: true,
      step: (c) => {
        const area = c.wired('area') ? ` && ${c.in('area', 'vec2f(U.pressX, U.pressY) / U.cell')}.x > 0.5` : '';
        const axes = c.choice('axes');
        return `  let k: i32 = min(c.x, 3);
  let was: vec4f = ${c.grid}Raw(vec2i(2, 0));
  let hand: vec2f = U.pointer * U.cell / U.view.y; // in canvas heights
  let down: bool = U.pointerDown * U.pointerOn > 0.5 && U.pressAt > -100000.0${area};
  let dt: f32 = max(U.dt, 0.000001);
  if (k == 2) { return vec4f(hand, select(0.0, 1.0, down), 1.0); }
  if (k == 3) {
    let m: vec4f = ${c.grid}Raw(vec2i(3, 0));
    if (m.z < 0.5) { return vec4f(0.0, -1000000.0, 1.0, 0.0); }
    var moved: f32 = m.x;
    var tap: f32 = m.y;
    if (down && was.z > 0.5) { moved = moved + length(hand - was.xy); }
    if (down && was.z < 0.5) { moved = 0.0; }
    if (!down && was.z > 0.5 && moved < 0.012 && U.time - U.pressAt < 0.4) { tap = U.time; }
    return vec4f(moved, tap, 1.0, 0.0);
  }
  let s: vec4f = ${c.grid}Raw(vec2i(k, 0));
  let rest: f32 = ${c.u('rest')};
  if (s.z < 0.5) { return vec4f(rest, 0.0, 1.0, rest); }
  let mine: bool = ${axes === 'both' ? 'true' : axes === 'x' ? 'k == 0' : 'k == 1'};
  var x: f32 = s.x;
  var v: f32 = s.y;
  var goal: f32 = s.w;
  if (down && mine) {
    if (was.z > 0.5) { goal = goal + select(hand.y - was.y, hand.x - was.x, k == 0) * ${c.u('gain')}; }
    let heavy: f32 = clamp(${c.u('weight')}, 0.0, 1.0);
    if (heavy < 0.01) {
      v = mix(v, (goal - x) / dt, 0.35);
      x = goal;
    } else {
      // A spring that is a little underdamped: it comes after the hand and overshoots a little.
      let w: f32 = 4.0 / (heavy * 0.35);
      v = v + (w * w * (goal - x) - 2.0 * 0.55 * w * v) * dt;
      x = x + v * dt;
    }
  } else {
    let glide: f32 = ${c.u('glide')};
    v = select(0.0, v * exp(-dt * 3.0 / max(glide, 0.0001)), glide > 0.0);
    let back: f32 = ${c.u('back')};
    if (back > 0.0) {
      let w: f32 = 4.0 / back;
      v = v + (w * w * (rest - x) - 2.0 * 0.6 * w * v) * dt;
    }
    x = x + v * dt;
    goal = x;
  }
  return vec4f(x, v, 1.0, goal);`;
      },
    },
    out: {
      x: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);`,
      y: (c) => `  return vec4f(${c.grid}Raw(vec2i(1, 0)).x);`,
      held: (c) => `  return vec4f(${c.grid}Raw(vec2i(2, 0)).z);`,
      tap: (c) => `  return vec4f(U.time - ${c.grid}Raw(vec2i(3, 0)).y);`,
      speed: (c) => `  return vec4f(length(vec2f(${c.grid}Raw(vec2i(0)).y, ${c.grid}Raw(vec2i(1, 0)).y)));`,
    },
  },
  accumulate: {
    moves: true,
    group: 'Simulate', title: 'Accumulate', also: ['Integrate', 'Add up', 'Speed', 'Spin', 'Sum'],
    help: 'Adds up the number at "source" over time: 90 at the source is 90 more after every second. A number that says how fast becomes one that says how far, so a level of sound can turn a thing round. ' +
      'It goes back to 0 when something happens in "reset" (see Toggle): with nothing at "source" it then counts the seconds since.',
    in: [
      { name: 'source', default: 'vec4f(1.0)', help: 'how much is added every second (of a field: the number at the middle of the canvas)' },
      { name: 'reset', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level: back to 0' },
    ],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level'] },
      start: { v: 0, min: -1000, max: 1000, help: 'where it begins' },
    },
    // x: the sum, y: reset one step ago, z: 1 once it has started
    state: {
      ...MEMO, blends: true,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let r: f32 = ${c.in('reset', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(${c.u('start')}, r, 1.0, 0.0); }
  if (${fires(c, 'r', 's.y')}) { return vec4f(0.0, r, 1.0, 0.0); }
  return vec4f(s.x + ${c.in('source', 'U.grid * 0.5')}.x * U.dt, r, 1.0, 0.0);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  // The track of a slider as a node of its own (tracks.js). Without a wire into "time" the runtime works the track
  // out, as it does for every slider; with one the kernels read it from a table.
  keys: {
    moves: true, table: 'value', perPoint: PER_TIME,
    group: 'Generate', title: 'Keys', also: ['Keyframes', 'Animation', 'Track', 'Timeline', 'Play on click'],
    help: 'A number that follows keys, as a node: one animation for as many sliders as you like. Put the keys on "value", in the timeline, or pull the keys of a slider off into this node with the arrow beside its name there. ' +
      'It runs on the clock. Wire the "click" of a Pointer or a Button (the seconds since) into "time" and the same animation plays from its start on every click; before the first click it waits at its first key.',
    in: [{ name: 'time', help: 'what the keys count on, in seconds: 0 is the start of the timeline. The clock when nothing is wired in' }],
    types: { out: 'value' },
    params: {
      value: { v: 0, min: -100000, max: 100000, soft: [0, 1], within: ['min', 'max'], help: 'the number, and where its keys live' },
      min: { tab: 'Advanced', port: false, v: -100000, min: -100000, max: 100000, help: 'a curve between two keys never goes below this' },
      max: { tab: 'Advanced', port: false, v: 100000, min: -100000, max: 100000, help: 'a curve between two keys never goes above this' },
    },
    out: { out: (c) => (c.wired('time') ? `  let t: f32 = ${c.in('time', 'U.grid * 0.5')}.x;
  return vec4f(${c.u('value', c.keysAt('t', 'value', 'min', 'max'))});` : `  return vec4f(${c.u('value')});`) },
  },
  // A number that moves by a rule. What is inside depends on its source and shape (modulate.js).
  modulate: {
    moves: true,
    group: 'Generate', title: 'Modulate', also: ['Drive', 'Signal', 'Animate', 'Behavior', 'LFO', 'Trigger', 'Loop', 'Ping-pong', 'Spin', 'Random', 'Expression', 'Pulse', 'Repeat'],
    help: 'A number that moves by a rule, between "from" and "to": choose what it listens to (the clock, a click, the pointer, the sound, the wheel, any number) and what it makes of that, or write it as an expression. ' +
      'Wire it into a slider. The ~ beside a slider makes the same thing without a node. Dive in to see the small nodes it is made of.',
    in: [{ name: 'value', help: 'for the source "value": the number it listens to' }],
    types: { out: 'value' },
    params: MODULATE, tabs: { [WINDOW]: false },
    out: { out: () => '  return vec4f(0.0);' },
    inside: 'modulate', // made when it is asked for (insideOf in subnet.js)
  },
  hold: {
    group: 'Simulate', title: 'Hold', also: ['Sample and Hold', 'Latch', 'Remember', 'Freeze'],
    help: 'Keeps a number until it is time for a new one. With mode "event" it takes the number at "source" each time something happens in "event" (see Toggle); with "timer" every few seconds. ' +
      'Behind a Wander it makes a random number that changes on every click.',
    in: [
      { name: 'source', help: 'the number to take (of a field: the number at the middle of the canvas)' },
      { name: 'event', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level (mode "event")' },
    ],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level', 'timer'] },
      every: { show: { mode: ['timer'] }, v: 1, min: 0.05, max: 60, help: 'for "timer": seconds between two takes' },
    },
    // x: what it holds, y: event one step ago (or the time of the last take), z: 1 once it has started
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let v: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
` + (c.choice('mode') === 'timer' ? `  if (s.z < 0.5 || U.time - s.y >= ${c.u('every')} - 0.0001) { return vec4f(v, U.time, 1.0, 0.0); }
  return s;` : `  let e: f32 = ${c.in('event', 'U.grid * 0.5')}.x;
  if (s.z < 0.5 || ${fires(c, 'e', 's.y')}) { return vec4f(v, e, 1.0, 0.0); }
  return vec4f(s.x, e, 1.0, 0.0);`),
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
  },
  wave: {
    moves: true,
    version: 2, // 1: the oldest of three waves was gone at once when the next one left
    group: 'Simulate', title: 'Wave 2D', also: ['Water', 'Ripple', 'Wave equation', 'Bounce', 'Spread'],
    help: 'A wave that travels over a distance field, worked out ("calculate") or as a surface that moves like water ("simulate"). Without "age" a new wave leaves every period and the oldest one fades out; with "age" (seconds since it started, for example from Trigger) it is one wave. ' +
      '"front" is the bright edge, "trail" what glows behind it.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'pixels to travel, from Distance' }, { name: 'age', type: 'mono', help: 'seconds since this wave started' }],
    params: { mode: RIPPLE_CHOICES.mode, ...WAVE, bands: { ...WAVE.bands, show: { mode: ['calculate'] } }, bandMix: { ...WAVE.bandMix, show: { mode: ['calculate'] } }, edges: RIPPLE_CHOICES.edges, grid: RIPPLE_CHOICES.grid, gain: RIPPLE_CHOICES.gain },
    out: {
      front: (c) => `  return vec4f(${waveBoth(c)}(p).x);`,
      trail: (c) => `  return vec4f(${waveBoth(c)}(p).y);`,
    },
    // What you see when you dive in: the same sum, as four small nodes. It
    // gives the very numbers of the kernel above (which a node keeps using when
    // it says dense: true; the test graph 'wavedense' holds the two side by side).
    inside: {
      nodes: {
        in: { type: 'subin', x: 40, y: 150, ports: [{ name: 'distance', help: 'pixels to travel, from Distance' }, { name: 'age', help: 'seconds since this wave started' }], knobs: WAVE_KNOBS },
        clock: { type: 'waveclock', x: 340, y: 20, ports: ['speed', 'period'] },
        falloff: { type: 'wavefalloff', x: 340, y: 330, ports: ['reach', 'period'] },
        front: { type: 'wavefront', x: 640, y: 20, ports: ['front'] },
        trail: { type: 'wavetrail', x: 640, y: 330, ports: ['trail', 'bands', 'bandMix'] },
        out: { type: 'subout', x: 940, y: 180, ports: [{ name: 'front' }, { name: 'trail' }] },
      },
      wires: [
        { from: ['in', 'distance'], to: ['clock', 'distance'] }, { from: ['in', 'age'], to: ['clock', 'age'] },
        { from: ['in', 'speed'], to: ['clock', 'p:speed'] }, { from: ['in', 'period'], to: ['clock', 'p:period'] },
        { from: ['in', 'distance'], to: ['falloff', 'distance'] }, { from: ['clock', 'ages'], to: ['falloff', 'ages'] }, { from: ['in', 'reach'], to: ['falloff', 'p:reach'] }, { from: ['in', 'period'], to: ['falloff', 'p:period'] },
        { from: ['clock', 'ages'], to: ['front', 'ages'] }, { from: ['falloff', 'strength'], to: ['front', 'strength'] }, { from: ['in', 'front'], to: ['front', 'p:front'] },
        { from: ['clock', 'ages'], to: ['trail', 'ages'] }, { from: ['falloff', 'strength'], to: ['trail', 'strength'] },
        { from: ['in', 'trail'], to: ['trail', 'p:trail'] }, { from: ['in', 'bands'], to: ['trail', 'p:bands'] }, { from: ['in', 'bandMix'], to: ['trail', 'p:bandMix'] },
        { from: ['front', 'front'], to: ['out', 'front'] }, { from: ['trail', 'trail'], to: ['out', 'trail'] },
      ],
    },
  },
  // The four small nodes inside Wave. They come with it, so the shelf does not list them.
  waveclock: {
    moves: true, hidden: true,
    group: 'Simulate', title: 'Wave clock',
    help: 'How long ago each wave passed a place, in seconds: its age there. Without "age" a new wave leaves every period and the last four count; ' +
      'with "age" it is one wave. A wave that is not there yet has a negative age. With "period" at 0 it is one wave that never stops.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'pixels to travel, from Distance' }, { name: 'age', type: 'mono', help: 'seconds since this wave started' }],
    types: { ages: 'vector' },
    params: { speed: WAVE.speed, period: WAVE.period },
    out: { ages: (c) => {
      const lag = `d / max(${c.u('speed')}, 0.01)`;
      if (c.wired('age')) return `  let d: f32 = ${c.in('distance')}.x;
  return vec4f(${c.in('age')}.x - ${lag}, -1.0, -1.0, -1.0);`;
      // The same loop as the kernel of Wave, on purpose: written out as
      // lines the WebGL2 compiler rounds the ages differently in the last bit.
      return `  let d: f32 = ${c.in('distance')}.x;
  if (${c.u('period')} <= 0.0) { return vec4f(U.time - ${lag}, -1.0, -1.0, ${HELD}); }
  let period: f32 = max(${c.u('period')}, 0.05);
  let last: f32 = floor(U.time / period);
  var a: vec4f = vec4f(-1.0);
  for (var k: i32 = 0; k < 4; k++) {
    let j: f32 = last - f32(k);
    if (j < 0.0) { continue; }
    let age: f32 = U.time - j * period - ${lag};
    if (k == 0) { a.x = age; } else if (k == 1) { a.y = age; } else if (k == 2) { a.z = age; } else { a.w = age; }
  }
  return a;`;
    } },
  },
  wavefalloff: {
    hidden: true, moves: true,
    group: 'Simulate', title: 'Falloff',
    help: 'How strong each wave still is at a place: it fades with the distance it travelled, and fades in just after it arrives. The oldest of four waves fades out until the next one leaves.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'pixels to travel, from Distance' }, { name: 'ages', type: 'vector', help: 'from Wave clock' }],
    types: { strength: 'vector' },
    params: {
      reach: WAVE.reach,
      // 0 for a Wave that was opened before there was a fourth one: it stays as it was.
      period: { v: 0, min: 0, max: 15, help: 'seconds between waves, the same as on Wave clock: the time in which the oldest wave fades out; 0 leaves that wave out' },
    },
    out: { strength: (c) => {
      const one = (k) => `select(0.0, far * smoothstep(0.0, 0.03, a.${k}), a.${k} >= 0.0)`;
      return `  let d: f32 = ${c.in('distance')}.x;
  let a: vec4f = ${c.in('ages')};
  if (d >= 100000.0) { return vec4f(0.0); }
  let far: f32 = exp(-d / max(${c.u('reach')}, 1.0));
  var part: f32 = 0.0;
  if (${c.u('period')} > 0.0) { let period: f32 = max(${c.u('period')}, 0.05); part = ${WAVE_GOES('period')}; }
  return vec4f(${one('x')}, ${one('y')}, ${one('z')}, ${one('w')} * part);`;
    } },
  },
  wavefront: {
    hidden: true,
    group: 'Simulate', title: 'Wave front',
    help: 'The bright edge of each wave: it starts at 1 where the wave arrives and dies away in "front" seconds.',
    in: [{ name: 'ages', type: 'vector', help: 'from Wave clock' }, { name: 'strength', type: 'vector', help: 'from Falloff' }],
    types: { front: 'mono' },
    params: { front: WAVE.front },
    out: { front: (c) => {
      const one = (k) => `  e = e + select(0.0, exp(-a.${k} / max(${c.u('front')}, 0.001)), a.${k} >= 0.0) * s.${k};`;
      return `  let a: vec4f = ${c.in('ages')};
  let s: vec4f = ${c.in('strength')};
  if (${IS_HELD}) {
    let span: f32 = ${HELD_SPAN(c.u('front'))};
    let since: f32 = a.x - floor(a.x / span) * span;
    return vec4f(select(0.0, exp(-since / max(${c.u('front')}, 0.001)) * smoothstep(0.0, 0.03, since), a.x >= 0.0) * s.x);
  }
  var e: f32 = 0.0;
${['x', 'y', 'z', 'w'].map(one).join('\n')}
  return vec4f(e);`;
    } },
  },
  wavetrail: {
    hidden: true,
    group: 'Simulate', title: 'Wave trail',
    help: 'What glows behind each wave: it dies away in "trail" seconds, in bands that travel along.',
    in: [{ name: 'ages', type: 'vector', help: 'from Wave clock' }, { name: 'strength', type: 'vector', help: 'from Falloff' }],
    types: { trail: 'mono' },
    params: { trail: WAVE.trail, bands: WAVE.bands, bandMix: WAVE.bandMix },
    out: { trail: (c) => {
      const one = (k) => `  e = e + select(0.0, exp(-a.${k} / max(${c.u('trail')}, 0.001)) * mix(1.0, pow(0.5 + 0.5 * cos(6.2831853 * a.${k} * ${c.u('bands')}), 2.5), ${c.u('bandMix')}), a.${k} >= 0.0) * s.${k};`;
      return `  let a: vec4f = ${c.in('ages')};
  let s: vec4f = ${c.in('strength')};
  if (${IS_HELD}) { return vec4f(mix(1.0, pow(0.5 + 0.5 * cos(6.2831853 * a.x * ${c.u('bands')}), 2.5), ${c.u('bandMix')}) * s.x); }
  var e: f32 = 0.0;
${['x', 'y', 'z', 'w'].map(one).join('\n')}
  return vec4f(e);`;
    } },
  },

  // ---------------------------------------------------------------- subnet
  // A graph inside a node (subnet.js). The compiler folds these three away
  // before it builds anything, so they have no kernel text. What a Subnet and
  // its two end nodes look like is written on the nodes themselves.
  subnet: {
    net: true,
    group: 'Utility', title: 'Subnet', also: ['Group', 'Network', 'Subnetwork'],
    help: 'A graph inside a node. Enter or I dives in, U comes back out. Inside, the Input node on the left holds its inputs and the Output node on the right its outputs. ' +
      'Select a few nodes and press Ctrl+G to fold them into one.',
  },
  subin: {
    hidden: true,
    group: 'Utility', title: 'Input',
    help: 'What comes into this subnet from outside. Every port here is an input of the subnet; a green one is a parameter the subnet shows as a slider. ' +
      'Drag a wire from "+" to an input or onto a slider to make a new one.',
  },
  subout: {
    hidden: true, keeps: true,
    group: 'Utility', title: 'Output',
    help: 'What leaves this subnet. Every port here is an output of the subnet. Drop a wire on "+" to make a new one.',
  },

  // A comp of the project as a node: an instance (graph/instances.js). The comp is built once, however many nodes show
  // it; each node has its own numbers, its own time and its own memory. The runtime works it out in a raster of its
  // own and lends that picture to the kernels here; the four hidden numbers say how large it is.
  comp: {
    group: 'Utility', title: 'Comp', also: ['Instance', 'Precomp', 'Nested', 'Reference', 'Symbol', 'Component'], moves: true, gizmo: { kind: 'comp' },
    help: 'Shows another comp of this project, as it is there: change that comp and every node that shows it changes along. The comp is built once, however often it is used. ' +
      'Each Comp node has its own time, which begins when the node comes into view, its own memory for what the comp simulates, and its own values for the sliders the comp puts outside (the green ports of the Input node at its top level). ' +
      'A comp in a smaller format stands in the middle, at its own size. With "in" it stands in a mask of a Layout: it takes the size of that mask and sets itself out in it, or it is scaled to fit.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      comp: { v: '', text: true, fixed: true, wire: false, hidden: true, help: 'the comp to show: its name in the list of comps' },
      memory: { v: 'restart', choice: ['restart', 'resume', 'continue', 'freeze'], fixed: true,
        help: 'What it does while nobody sees it (behind a Scenes that shows another scene). restart: it stands still, gives its memory back and starts again when it comes back. ' +
          'resume: it stands still, keeps its memory and goes on where it was. continue: it goes on working unseen. freeze: it stands still and keeps its last picture as well, ready to show at once.' },
      start: { v: 0, min: 0, max: 600, soft: [0, 10], port: false, wire: false, help: 'seconds it waits, after it came into view, before its own time begins. Until then it shows nothing. Give twelve buttons twelve numbers and they come in one after another' },
      ...COMP_PLACE,
      cw: { v: 0, hidden: true }, ch: { v: 0, hidden: true }, tw: { v: 0, hidden: true }, th: { v: 0, hidden: true },
    },
    out: { out: (c) => `  return ${compPixelAt(c)}(p);`, mask: (c) => `  return vec4f(${compPixelAt(c)}(p).a);` },
  },
  // Internal: the picture a comp gives, kept as large as its raster, for the comps that show it (instances.js).
  compout: {
    hidden: true, keeps: true, group: 'Utility', title: 'Comp picture', help: 'The picture of a comp, kept for the nodes that show it.',
    in: [{ name: 'source', type: 'color' }], types: { out: 'color' },
    hold: { prec: 'f16', scale: () => 1, steps: [{ to: '', full: 'one', body: (c) => `  return ${c.in('source')};` }] },
    out: { out: (c) => `  return ${c.grid}At(p);` },
  },

  // ---------------------------------------------------------------- output
  output: {
    group: 'Utility', title: 'Output',
    help: 'What reaches the canvas: the picture as it comes in, colour with its coverage. It is also what gets rendered: Render below writes it to a file. ' +
      'A graph may hold several Outputs, each with a format of its own (landscape and portrait, say); the View menu chooses which one you see.',
    in: [{ name: 'source', type: 'color', help: 'the picture: colour, with its coverage' }],
    sink: true,
    // Everything here belongs to the render (out: true): no kernel reads it, and changing it builds nothing again.
    params: {
      social: { label: 'for', v: 'own settings', choice: ['own settings', 'vertical 9:16', 'feed 4:5', 'square 1:1', 'wide 16:9', 'all four'], out: true, tab: 'Render', when: { file: ['mp4'] },
        help: 'A film for social media: vertical 9:16 (Reels, TikTok, Shorts) is 1080 x 1920, feed 4:5 is 1080 x 1350, square 1:1 is 1080 x 1080, wide 16:9 (YouTube) is 1920 x 1080; ' +
          'at 30 pictures a second with the sound, from "from" to "to". "all four" puts the four in the queue at once, each with its own name. The format, fps and sound of this Output are then not used.' },
      format: { v: 'canvas', choice: ['canvas', '1920x1080', '1080x1920', '1080x1350', '1080x1440', '1080x1080', '1000x1500', '1200x628', 'custom'], out: true, tab: 'Render',
        help: 'The size of the picture, in the units everything is laid out in. "canvas" follows the format in the top bar; any other is this Output\'s own, and the canvas shows it while this Output is displayed.' },
      width: { v: 1920, min: 16, max: 7680, step: 1, out: true, tab: 'Render', when: { format: ['custom'] }, help: 'width of the format' },
      height: { v: 1080, min: 16, max: 7680, step: 1, out: true, tab: 'Render', when: { format: ['custom'] }, help: 'height of the format' },
      pixels: { v: '1x', choice: ['1x', '2x', '3x', '4x'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'Pixels of the file per unit of the format. 1920 x 1080 at 2x is 3840 x 2160 (4K): the same picture with the same simulation, drawn sharper.' },
      samples: { v: '1', choice: ['1', '4', '9', '16'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'How many times every pixel of the file is worked out. 1 is the picture as the canvas draws it; more are averaged into one, so edges, thin lines and small dots come out smoother. ' +
          'It does not change the simulation or the size of the file. It takes that many times the pixels, so 16 is slow, and at a large format fewer may fit (the line above the button says how many).' },
      passes: { label: 'light passes', v: '16', choice: ['1', '4', '16', '64', '256', '1024'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'For a project with target Render and a Shade with "bounce" or "matte": how many times the light of every picture is worked out and averaged. Each time follows 8 new paths of light per place, from shape to shape. ' +
          '4 is a quick look with a soft filter over it; 64 and more is the light as it is, without a filter, and takes that many times as long. The same number gives the same file. Other targets and other projects render as they did.' },
      file: { v: 'png', choice: ['png', 'png sequence', 'mp4', 'webm', 'svg', 'svg sequence'], out: true, tab: 'Render',
        help: 'png: one picture, of the frame the timeline is at. png sequence: a folder with a picture per frame. mp4: a film (H.264). webm: a film (VP9) that can be transparent, for layers in an edit (Premiere, Resolve, After Effects, OBS, a web page). ' +
          'svg: the same frame as lines that stay sharp at every size, for an Output that shows only curves (a Rasterize wired straight into it). svg sequence: a folder with an SVG per frame.' },
      from: { v: 1, min: 1, max: 36000, soft: [1, 3600], step: 1, out: true, tab: 'Render', when: { file: ['png sequence', 'mp4', 'webm', 'svg sequence'] }, help: 'the first picture, 60 a second: 1 is the start of the timeline (frame 0 there). A render always starts the simulation at time 0' },
      to: { v: 600, min: 1, max: 36000, soft: [1, 3600], step: 1, out: true, tab: 'Render', when: { file: ['png sequence', 'mp4', 'webm', 'svg sequence'] }, help: 'the last picture: at 600 the film lasts ten seconds' },
      fps: { v: '60', choice: ['60', '30'], out: true, tab: 'Render', when: { file: ['png sequence', 'mp4', 'webm', 'svg sequence'] }, help: 'Pictures per second. The simulation always steps 60 times a second; at 30 every second step is kept.' },
      sound: { v: 'on', choice: ['on', 'off'], out: true, tab: 'Render', when: { file: ['png sequence', 'mp4'] }, help: 'The sound the project plays (every Audio In on a file) goes into the film, or beside a sequence as a WAV file. Off: pictures only.' },
      motionblur: { label: 'motion blur', v: 'off', choice: ['off', '8', '16', '32', '64'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'mp4', 'webm'] },
        help: 'Blurs what moves, as a camera does: this many pictures in between are drawn and averaged into one. More is smoother and takes that many times as long; with too few, something fast shows as separate copies. ' +
          'The simulation stays the same. What holds a count or a moment (Counter, Toggle, Distance) does not move in between. It is only in a render, not on the canvas. Streaks of a Render Points are drawn as well, so with both on such points are smeared twice; with its streaks on "blur" the two go together: every picture in between then smears the points over its own part of the time, so 8 are enough for them.' },
      shutter: { v: 0.5, min: 0, max: 1, out: true, tab: 'Render',
        help: 'How long the shutter is open, as a part of the time between two pictures: 0.5 is what film does (180 degrees), 1 blurs all the way to the picture before. The one shutter of the project: "motion blur" below uses it for a film or a sequence, and so does everything that blurs by itself, on the canvas too (a Render Points with streaks on "blur", a Vector Blur). The canvas shows 60 pictures a second, so a film at 30 blurs twice as far.' },
      exposure: { v: 2, min: 0, max: 60, out: true, tab: 'Render', when: { file: ['png'], motionblur: ['8', '16', '32', '64'] },
        help: 'How long the shutter is open for this one picture, in frames of 1/60 s. It closes at the frame the timeline is at.' },
      quality: { v: 'high', choice: ['high', 'medium', 'low'], out: true, tab: 'Render', when: { file: ['mp4', 'webm'] }, help: 'How fine every picture of the film is kept. Each picture gets the same fineness, so a film with much movement becomes a larger file.' },
      background: { v: 'canvas', choice: ['canvas', 'transparent'], out: true, tab: 'Render', when: { file: ['png', 'png sequence', 'webm', 'svg', 'svg sequence'] }, help: 'canvas: on the dark canvas, as you see it. transparent: no canvas behind it, the picture with its coverage as alpha (a WebM can, an mp4 cannot). Light that is added without covering, such as a glow, covers as much as it is bright.' },
      name: { v: '', text: true, out: true, tab: 'Render', help: 'How the file is called (without the ending). Empty: the name of the project and of this Output.' },
    },
  },
};

// Tiles and bricks: x is 1 inside a tile, y is a random number per tile.
function tileAt(c) {
  return c.fn('tile', 'vec2f', () => `  let v: vec2f = p - U.grid * 0.5;
${TURN(c, 'v', c.u('turn'))}  let w: f32 = max(${c.u('width')}, 1.0);
  let h: f32 = max(${c.u('height')}, 1.0);
  let row: f32 = floor(q.y / h);
  let col: f32 = floor(q.x / w + row * ${c.u('shift')});
  let local: vec2f = vec2f((fract(q.x / w + row * ${c.u('shift')}) - 0.5) * w, (fract(q.y / h) - 0.5) * h);
  let e: vec2f = abs(local) - (vec2f(w, h) - vec2f(${c.u('gap')})) * 0.5;
  let d: f32 = max(e.x, e.y);
  return vec2f(1.0 - smoothstep(-0.5, 0.5, d), rnd(u32(i32(col)), u32(i32(row)), 5u));`);
}
// Cells around random points: x the distance to the nearest point, y how much
// further the second nearest is, z a random number per cell.
// Points that move go round in their own cell: one that stands at h is a cosine at some angle, and the angle turns.
// At the start of a round that is the pattern that stands still. The second nearest point, another way to measure
// and points that move can lie two cells away; plain F1 looks one cell around, as it always did.
function cellAt(c) { return cellPoints(c).near; }
// The point of the cell itself (x, y) and how far its border is (z), in sizes of a cell. With the plain distance the
// border is the line halfway between two points, exact; with another metric it is half of F2 - F1.
function cellMore(c) { return cellPoints(c).more; }
function cellPoints(c) {
  const moves = c.has('speed') || c.has('phase'), metric = c.choice('metric');
  const far = moves || metric !== 'euclidean' || c.choice('type') !== 'F1' ? 2 : 1;
  const salt = (n) => (c.has('seed') ? `${n}u + u32(${c.u('seed')}) * 101u` : `${n}u`);
  const turn = [c.has('phase') && c.u('phase'), c.has('speed') && `U.time * ${c.u('speed')}`].filter(Boolean).join(' + ');
  const spot = `vec2f(rnd(a, b, ${salt(11)}), rnd(a, b, ${salt(23)}))`;
  const place = moves ? `      let h: vec2f = ${spot};
      let side: vec2f = vec2f(select(-1.0, 1.0, rnd(a, b, ${salt(37)}) < 0.5), select(-1.0, 1.0, rnd(a, b, ${salt(43)}) < 0.5));
      let pt: vec2f = at + vec2f(0.5) + 0.5 * cos(acos(clamp(h * 2.0 - 1.0, vec2f(-1.0), vec2f(1.0))) * side + vec2f(turn)) * ${c.u('jitter')};`
    : `      let pt: vec2f = at + vec2f(0.5) + (${spot} - vec2f(0.5)) * ${c.u('jitter')};`;
  const measure = { manhattan: 'abs(pt.x - q.x) + abs(pt.y - q.y)', chebyshev: 'max(abs(pt.x - q.x), abs(pt.y - q.y))' }[metric] || 'length(pt - q)';
  const straight = !['manhattan', 'chebyshev'].includes(metric), search = (body) => `  for (var j: i32 = -${far}; j <= ${far}; j++) {
    for (var i: i32 = -${far}; i <= ${far}; i++) {
      let at: vec2f = base + vec2f(f32(i), f32(j));
      let a: u32 = u32(i32(at.x));
      let b: u32 = u32(i32(at.y));
${place}
${body}
    }
  }`;
  return { get more() { return c.fn('cellmore', 'vec3f', () => `  let q: vec2f = p / max(${sized(c, 'scale')}, 0.5);
  var base: vec2f = floor(q);
${moves ? `  let turn: f32 = fract(${turn}) * 6.2831853;\n` : ''}  var near: f32 = 8.0;
  var next: f32 = 8.0;
  var mine: vec2f = q;
  var cell: vec2f = base;
${search(`      let d: f32 = ${measure};
      if (d < near) { next = near; near = d; mine = pt; cell = at; }
      else if (d < next) { next = d; }`)}
${straight ? `  base = cell;
  var line: f32 = 8.0;
${search(`      let way: vec2f = pt - mine;
      if (dot(way, way) > 0.00001) { line = min(line, dot((mine + pt) * 0.5 - q, normalize(way))); }`).replaceAll(`-${far}`, '-2').replaceAll(`<= ${far}`, '<= 2')}
  return vec3f(mine, max(line, 0.0));` : '  return vec3f(mine, (next - near) * 0.5);'}`); }, get near() { return c.fn('cell', 'vec3f', () => `  let q: vec2f = p / max(${sized(c, 'scale')}, 0.5);
  let base: vec2f = floor(q);
${moves ? `  let turn: f32 = fract(${turn}) * 6.2831853;\n` : ''}  var near: f32 = 8.0;
  var next: f32 = 8.0;
  var id: f32 = 0.0;
  for (var j: i32 = -${far}; j <= ${far}; j++) {
    for (var i: i32 = -${far}; i <= ${far}; i++) {
      let at: vec2f = base + vec2f(f32(i), f32(j));
      let a: u32 = u32(i32(at.x));
      let b: u32 = u32(i32(at.y));
${place}
      let d: f32 = ${measure};
      if (d < near) { next = near; near = d; id = rnd(a, b, ${salt(31)}); }
      else if (d < next) { next = d; }
    }
  }
  return vec3f(near, next - near, id);`); } };
}
// One pass of jump flooding: look at the nine cells a jump away and keep the
// nearest cell inside and the nearest cell outside any of them knows of.
const NONE = '-1000000.0';
function floodPass(c, from, jump) {
  c.read(from);
  return `  let me: vec2f = vec2f(c);
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let own: vec4f = ${from}Raw(c);
  var inside: vec2f = own.xy;
  var outside: vec2f = own.zw;
  var dIn: f32 = select(1000000000.0, length(own.xy - me), own.x > -100000.0);
  var dOut: f32 = select(1000000000.0, length(own.zw - me), own.z > -100000.0);
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
      let n: vec2i = c + vec2i(i, j) * ${jump};
      if (n.x < 0 || n.y < 0 || n.x > last.x || n.y > last.y) { continue; }
      let v: vec4f = ${from}Raw(n);
      if (v.x > -100000.0) {
        let d: f32 = length(v.xy - me);
        if (d < dIn) { dIn = d; inside = v.xy; }
      }
      if (v.z > -100000.0) {
        let d: f32 = length(v.zw - me);
        if (d < dOut) { dOut = d; outside = v.zw; }
      }
    }
  }
  return vec4f(inside, outside);`;
}

function waveBoth(c) {
  c.lib('wave');
  const u = (k) => c.u(k);
  const one = (age) => `waveShape(${age}, d, ${u('front')}, ${u('trail')}, ${u('bands')}, ${u('bandMix')}, ${u('reach')})`;
  return c.fn('both', 'vec2f', () => c.wired('age')
    ? `  let d: f32 = ${c.in('distance')}.x;
  return ${one(`${c.in('age')}.x - d / max(${u('speed')}, 0.01)`)};`
    : `  let d: f32 = ${c.in('distance')}.x;
  if (${u('period')} <= 0.0) {
    let on: f32 = U.time - d / max(${u('speed')}, 0.01);
    if (on < 0.0 || d >= 100000.0) { return vec2f(0.0); }
    let span: f32 = ${HELD_SPAN(u('front'))};
    let since: f32 = on - floor(on / span) * span;
    return vec2f(exp(-since / max(${u('front')}, 0.001)) * smoothstep(0.0, 0.03, since),
      mix(1.0, pow(0.5 + 0.5 * cos(6.2831853 * on * ${u('bands')}), 2.5), ${u('bandMix')})) * exp(-d / max(${u('reach')}, 1.0)) * smoothstep(0.0, 0.03, on);
  }
  let period: f32 = max(${u('period')}, 0.05);
  let last: f32 = floor(U.time / period);
  var e: vec2f = vec2f(0.0);
  for (var k: i32 = 0; k < 4; k++) {
    let j: f32 = last - f32(k);
    if (j < 0.0) { continue; }
    var part: f32 = 1.0;
    if (k == 3) { part = ${WAVE_GOES('period')}; }
    e = e + ${one(`U.time - j * period - d / max(${u('speed')}, 0.01)`)} * part;
  }
  return e;`);
}

// Shared kernel text that nodes can ask for with c.lib(name), in this order.
export const LIBS = {
  ...VOLUME_LIBS,   // of the volumes (volume.js)
  ...STAGGER_LIBS,  // of Stagger (stagger.js)
  ...PHASE_LIBS,    // of Phases (phases.js)
  ...STYLIZER_LIBS, // of ASCII (stylizers.js)
  linear: LINEAR,   // light and the screen, of Shade and Tone Map
  shading: SHADING, // of Shade
  surf: SURF, surfmetal: SURF_METAL, surffilm: SURF_FILM, sdfkit: SDFKIT,
  lit: LIT,
  floor: FLOOR_LIB, // of the floor grid of the studio
  // How much of a pixel a line covers, as a box filter: d is how far the place is outside the edge of the line (negative
  // inside), h half the width of the line, e how wide the soft edge is; all three in the same unit. A line thinner than
  // e gets fainter instead of thinner (2h / e at its middle), so it never falls between the pixels and flickers.
  // pixelCells is one pixel of the picture, in cells: the least an edge may be, also when the canvas is shown smaller.
  cover: `
fn lineCover(d: f32, h: f32, e: f32) -> f32 {
  let r: f32 = d + h;
  return clamp((min(r + 0.5 * e, h) - max(r - 0.5 * e, -h)) / max(e, 0.000001), 0.0, 1.0);
}
fn pixelCells() -> f32 {
  return 1.0 / max(U.cell * select(U.pxScale, 1.0, U.pxScale <= 0.0), 0.0001);
}
`,
  seeid: SEE_ID,
  see: SEE,         // how a depth, a normal or a thickness shows when it is displayed
  // Lamps (see the Light node for the three vec4s of a lamp). lampAt: the direction from q to the
  // lamp (length 1) and how much of its light arrives there: all of it at the lamp, half at its radius.
  lights: `
fn lampAt(a: vec4f, b: vec4f, c: vec4f, q: vec3f) -> vec4f {
  if (a.w > 0.5) {
    let ce: f32 = cos(c.w);
    return vec4f(cos(c.z) * ce, sin(c.z) * ce, sin(c.w), 1.0);
  }
  let d: vec3f = a.xyz - q;
  let d2: f32 = dot(d, d);
  let r2: f32 = b.w * b.w;
  return vec4f(d / max(sqrt(d2), 0.0001), r2 / (r2 + d2));
}
// What shines of a picture: its colour where it is brighter than thr, fading in from there.
fn bright(v: vec4f, thr: f32) -> vec3f {
  let peak: f32 = max(v.r, max(v.g, v.b));
  return max(v.rgb, vec3f(0.0)) * (max(peak - thr, 0.0) / max(peak, 0.0001));
}
// The gloss of a lamp on a surface seen from straight above (GGX), times how much the surface faces the lamp.
fn ggx(n: vec3f, l: vec3f, rough: f32) -> f32 {
  let h: vec3f = normalize(l + vec3f(0.0, 0.0, 1.0));
  let al: f32 = max(rough * rough, 0.002);
  let nh: f32 = max(dot(n, h), 0.0);
  let k: f32 = nh * nh * (al * al - 1.0) + 1.0;
  return al * al / (3.14159265 * k * k) * max(dot(n, l), 0.0) * 0.25;
}
`,
  seenbylamp: SEEN_BY_LAMP, // (calls lampAt, so it stands behind it)
  // Other kinds of noise for the Noise node, each between 0 and 1 like vnoise.
  noises: `
fn ngrad(c: vec3i) -> vec3f {
  return vec3f(rnd(u32(c.x), u32(c.y), u32(c.z) + 131u), rnd(u32(c.x), u32(c.y), u32(c.z) + 232u), rnd(u32(c.x), u32(c.y), u32(c.z) + 333u)) * 2.0 - 1.0;
}
// Value noise with a quintic fade (6t^5 - 15t^4 + 10t^3): its first and second slope are zero on the lattice
// lines, so the square raster that the cubic fade of vnoise leaves in soft noise is gone.
fn qturn(q: vec2f, k: i32) -> vec2f {
  let a: f32 = f32(k) * 0.9 + 0.35;
  return vec2f(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
}
fn qnoise(p: vec3f) -> f32 {
  let i: vec3i = vec3i(floor(p));
  let f: vec3f = fract(p);
  let u: vec3f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var acc: f32 = 0.0;
  for (var k: u32 = 0u; k < 8u; k++) {
    let o: vec3i = vec3i(i32(k & 1u), i32((k >> 1u) & 1u), i32(k >> 2u));
    let c: vec3i = i + o;
    let h: f32 = rnd(u32(c.x), u32(c.y), u32(c.z) + 77u);
    let w: vec3f = mix(1.0 - u, u, vec3f(o));
    acc = acc + h * w.x * w.y * w.z;
  }
  return acc;
}
fn pnoise(p: vec3f) -> f32 {
  let i: vec3i = vec3i(floor(p));
  let f: vec3f = fract(p);
  let u: vec3f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var acc: f32 = 0.0;
  for (var k: u32 = 0u; k < 8u; k++) {
    let o: vec3i = vec3i(i32(k & 1u), i32((k >> 1u) & 1u), i32(k >> 2u));
    let w: vec3f = mix(1.0 - u, u, vec3f(o));
    acc = acc + dot(ngrad(i + o), f - vec3f(o)) * w.x * w.y * w.z;
  }
  return clamp(0.5 + acc * 1.3, 0.0, 1.0);
}
fn scorner(s: vec3f, x: vec3f) -> f32 {
  let t: f32 = max(0.6 - dot(x, x), 0.0);
  return t * t * t * t * dot(normalize(ngrad(vec3i(s)) + vec3f(0.0001)), x);
}
fn snoise(p: vec3f) -> f32 {
  let s: vec3f = floor(p + vec3f(dot(p, vec3f(0.3333333))));
  let x0: vec3f = p - s + vec3f(dot(s, vec3f(0.1666667)));
  let g: vec3f = step(x0.yzx, x0.xyz);
  let l: vec3f = 1.0 - g;
  let i1: vec3f = min(g, l.zxy);
  let i2: vec3f = max(g, l.zxy);
  let n: f32 = scorner(s, x0) + scorner(s + i1, x0 - i1 + vec3f(0.1666667))
    + scorner(s + i2, x0 - i2 + vec3f(0.3333333)) + scorner(s + vec3f(1.0), x0 - vec3f(0.5));
  return clamp(0.5 + n * 20.0, 0.0, 1.0);
}
fn wnoise(p: vec3f) -> f32 {
  let i: vec3i = vec3i(floor(p));
  let f: vec3f = fract(p);
  var best: f32 = 4.0;
  for (var k: i32 = 0; k < 27; k++) {
    let o: vec3i = vec3i(k % 3, (k / 3) % 3, k / 9) - vec3i(1);
    let c: vec3i = i + o;
    let at: vec3f = vec3f(o) + vec3f(rnd(u32(c.x), u32(c.y), u32(c.z) + 41u), rnd(u32(c.x), u32(c.y), u32(c.z) + 42u), rnd(u32(c.x), u32(c.y), u32(c.z) + 43u)) - f;
    best = min(best, dot(at, at));
  }
  return clamp(sqrt(best), 0.0, 1.0);
}
`,
  // A place in a Noise, turned by a around mid and drawn out s times along that way.
  noisebend: `
fn noisebend(q: vec2f, mid: vec2f, a: f32, s: f32) -> vec2f {
  let d: vec2f = q - mid;
  return mid + vec2f((d.x * cos(a) + d.y * sin(a)) / max(s, 0.01), d.y * cos(a) - d.x * sin(a));
}
`,
  // Force fields in space for points (Point Noise, Point Force), after bb_curl.h of bbops: simplex noise on a
  // lattice of hashes with exact slopes, three noises in one walk. Every field is made of those slopes, so a stretch
  // and a warp go in by the chain rule and a curl stays free of sources and sinks: points do not pile up.
  // Jac holds the slope of each of the three noises.
  space: `
struct Jac { x: vec3f, y: vec3f, z: vec3f, val: vec3f };
fn sph(v: u32) -> u32 {
  let a: u32 = (v ^ (v >> 16u)) * 2141541199u;
  let b: u32 = (a ^ (a >> 15u)) * 2221713035u;
  return b ^ (b >> 16u);
}
fn sph3(c: vec3i, s: u32) -> u32 {
  return sph((u32(c.x) * 2376512323u) ^ sph((u32(c.y) * 3625334849u) ^ sph((u32(c.z) * 3407524639u) ^ s)));
}
fn spbyte(h: u32, k: u32) -> f32 { return f32((h >> (8u * k)) & 255u) * 0.00784313725 - 1.0; }
fn spdir(h: u32) -> vec3f {
  let g: vec3f = vec3f(spbyte(h, 0u), spbyte(h, 1u), spbyte(h, 2u));
  return g / sqrt(max(dot(g, g), 0.0001));
}
// v turned by the angle a around the axis k
fn spturn(v: vec3f, k: vec3f, a: f32) -> vec3f {
  return v * cos(a) + cross(k, v) * sin(a) + k * (dot(k, v) * (1.0 - cos(a)));
}
// The slopes after a straight map of the place, given by its rows (the chain rule).
fn spmap(g: vec3f, m0: vec3f, m1: vec3f, m2: vec3f) -> vec3f { return m0 * g.x + m1 * g.y + m2 * g.z; }
fn spcurl(x: vec3f, y: vec3f, z: vec3f) -> vec3f { return vec3f(z.y - y.z, x.z - z.x, y.x - x.y); }
`,
  // "morph": time is a fourth axis of the noise, the pattern changes where it is.
  spacemorph: `
fn spdir4(h: u32) -> vec4f {
  let g: vec4f = vec4f(spbyte(h, 0u), spbyte(h, 1u), spbyte(h, 2u), spbyte(h, 3u));
  return g / sqrt(max(dot(g, g), 0.0001));
}
fn spnoise(q: vec3f, t: f32, s: u32) -> Jac {
  let p: vec4f = vec4f(q, t * 0.27);
  let i: vec4f = floor(p + vec4f((p.x + p.y + p.z + p.w) * 0.309016994));
  let x0: vec4f = p - i + vec4f((i.x + i.y + i.z + i.w) * 0.138196601);
  // The order of the four parts says through which corners the simplex runs.
  let xy: f32 = select(0.0, 1.0, x0.x > x0.y);
  let xz: f32 = select(0.0, 1.0, x0.x > x0.z);
  let xw: f32 = select(0.0, 1.0, x0.x > x0.w);
  let yz: f32 = select(0.0, 1.0, x0.y > x0.z);
  let yw: f32 = select(0.0, 1.0, x0.y > x0.w);
  let zw: f32 = select(0.0, 1.0, x0.z > x0.w);
  let rank: vec4f = vec4f(xy + xz + xw, 1.0 - xy + yz + yw, 2.0 - xz - yz + zw, 3.0 - xw - yw - zw);
  var j: Jac = Jac(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
  for (var k: i32 = 0; k < 5; k++) {
    let o: vec4f = step(vec4f(3.5 - f32(k)), rank);
    let d: vec4f = x0 - o + vec4f(f32(k) * 0.138196601);
    let r: f32 = max(0.5 - dot(d, d), 0.0);
    let c: vec4i = vec4i(i + o);
    let h: u32 = sph3(c.xyz, sph((u32(c.w) * 2654435769u) ^ s));
    let g0: vec4f = spdir4(h);
    let g1: vec4f = spdir4(sph(h ^ 1759714724u));
    let g2: vec4f = spdir4(sph(h ^ 461845907u));
    let a: vec3f = vec3f(dot(g0, d), dot(g1, d), dot(g2, d));
    let r3: f32 = r * r * r;
    j.val = j.val + a * (r3 * r * 111.0);
    j.x = j.x + (g0.xyz * r - d.xyz * (8.0 * a.x)) * (r3 * 111.0);
    j.y = j.y + (g1.xyz * r - d.xyz * (8.0 * a.y)) * (r3 * 111.0);
    j.z = j.z + (g2.xyz * r - d.xyz * (8.0 * a.z)) * (r3 * 111.0);
  }
  return j;
}
`,
  // "flow": the slopes on the lattice turn, each around its own axis at its own pace: the field swirls where it is.
  spaceflow: `
fn spspin(h: u32, t: f32) -> vec3f {
  let ha: u32 = sph(h ^ 461845907u);
  let pace: f32 = (0.5 + f32(ha >> 24u) * 0.00392156863) * select(1.0, -1.0, (h & 2147483648u) != 0u);
  return spturn(spdir(h), spdir(ha), t * pace);
}
fn spflow(p: vec3f, t: f32, s: u32) -> Jac {
  let i: vec3f = floor(p + vec3f((p.x + p.y + p.z) * 0.333333333));
  let x0: vec3f = p - i + vec3f((i.x + i.y + i.z) * 0.166666667);
  let g: vec3f = step(x0.yzx, x0.xyz);
  let l: vec3f = 1.0 - g;
  let i1: vec3f = min(g, l.zxy);
  let i2: vec3f = max(g, l.zxy);
  var j: Jac = Jac(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
  for (var k: i32 = 0; k < 4; k++) {
    var o: vec3f = vec3f(0.0);
    if (k == 1) { o = i1; }
    if (k == 2) { o = i2; }
    if (k == 3) { o = vec3f(1.0); }
    let d: vec3f = x0 - o + vec3f(f32(k) * 0.166666667);
    let r: f32 = max(0.5 - dot(d, d), 0.0);
    let h: u32 = sph3(vec3i(i + o), s);
    let g0: vec3f = spspin(sph(h ^ 1759714724u), t);
    let g1: vec3f = spspin(sph(h ^ 3519429448u), t);
    let g2: vec3f = spspin(sph(h ^ 984176876u), t);
    let a: vec3f = vec3f(dot(g0, d), dot(g1, d), dot(g2, d));
    let r3: f32 = r * r * r;
    j.val = j.val + a * (r3 * r * 69.3);
    j.x = j.x + (g0 * r - d * (8.0 * a.x)) * (r3 * 69.3);
    j.y = j.y + (g1 * r - d * (8.0 * a.y)) * (r3 * 69.3);
    j.z = j.z + (g2 * r - d * (8.0 * a.z)) * (r3 * 69.3);
  }
  return j;
}
`,
  // One of those noises, for the shape of a solid (Volume Displace): between -1 and 1, and it never rises faster than
  // 7.1 in one step of the lattice, so a ray knows how far it may walk. With a pace the slopes turn, as in "flow".
  spaceone: `
fn spone(p: vec3f, t: f32, s: u32, turning: bool) -> f32 {
  let i: vec3f = floor(p + vec3f((p.x + p.y + p.z) * 0.333333333));
  let x0: vec3f = p - i + vec3f((i.x + i.y + i.z) * 0.166666667);
  let g: vec3f = step(x0.yzx, x0.xyz);
  let l: vec3f = 1.0 - g;
  let i1: vec3f = min(g, l.zxy);
  let i2: vec3f = max(g, l.zxy);
  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    var o: vec3f = vec3f(0.0);
    if (k == 1) { o = i1; }
    if (k == 2) { o = i2; }
    if (k == 3) { o = vec3f(1.0); }
    let d: vec3f = x0 - o + vec3f(f32(k) * 0.166666667);
    let r: f32 = max(0.5 - dot(d, d), 0.0);
    if (r <= 0.0) { continue; }
    let h: u32 = sph3(vec3i(i + o), s);
    var way: vec3f = spdir(h);
    if (turning) {
      let ha: u32 = sph(h ^ 461845907u);
      way = spturn(way, spdir(ha), t * (0.5 + f32(ha >> 24u) * 0.00392156863) * select(1.0, -1.0, (h & 2147483648u) != 0u));
    }
    sum = sum + dot(way, d) * r * r * r * r;
  }
  return sum * 100.0;
}
`,
  // Eddies: one in every cell of the lattice, each around its own axis, with calm water between them.
  // They wander around the middle of their cell; turning 1 also turns their axes ("flow").
  spacevortex: `
fn spvortex(p: vec3f, t: f32, s: u32, turning: f32) -> Jac {
  let ic: vec3i = vec3i(floor(p));
  var j: Jac = Jac(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
  for (var k: i32 = 0; k < 27; k++) {
    let cc: vec3i = ic + vec3i(k % 3, (k / 3) % 3, k / 9) - vec3i(1);
    let h: u32 = sph3(cc, s);
    let h1: u32 = sph(h ^ 1759714724u);
    let h2: u32 = sph(h ^ 461845907u);
    let pace: f32 = 0.5 + f32(h >> 24u) * 0.00392156863;
    let mid: vec3f = vec3f(cc) + 0.5 + 0.25 * spturn(spdir(h), spdir(h1), t * pace);
    let wide: f32 = 0.4 + 0.3 * f32(h1 >> 24u) * 0.00392156863;
    let d: vec3f = p - mid;
    let m: f32 = max(1.0 - dot(d, d) / (wide * wide), 0.0);
    let axis: vec3f = spturn(spdir(h2), spdir(h1 ^ h2), 0.5 * t * pace * turning);
    let spin: f32 = (0.5 + 0.5 * f32(h2 >> 24u) * 0.00392156863) * select(1.0, -1.0, (h & 8388608u) != 0u);
    let g: vec3f = d * (-6.0 * spin * m * m / wide);
    j.x = j.x + g * axis.x;
    j.y = j.y + g * axis.y;
    j.z = j.z + g * axis.z;
  }
  return j;
}
`,
  zero: 'fn zero4(q: vec2f) -> vec4f { return vec4f(0.0); }\n',
  nopoint: 'fn noPoint(i: u32) -> Point { return mkPoint(vec3f(0.0), 0.0, vec3f(0.0), 0.0, vec4f(0.0), 0.0, 0.0, 0.0, 0.0); }\n',
  // What the three bands of a capture add to its colour seen along d (from the eye, in the space it was captured in):
  // 45 numbers in twelve cells, of each part red, green, blue (core/splats.js).
  sh: `fn shColour(d: vec3f, t0: vec4f, t1: vec4f, t2: vec4f, t3: vec4f, t4: vec4f, t5: vec4f, t6: vec4f, t7: vec4f, t8: vec4f, t9: vec4f, t10: vec4f, t11: vec4f) -> vec3f {
  let xx: f32 = d.x * d.x;
  let yy: f32 = d.y * d.y;
  let zz: f32 = d.z * d.z;
  let b0: f32 = -0.4886025119029199 * d.y;
  let b1: f32 = 0.4886025119029199 * d.z;
  let b2: f32 = -0.4886025119029199 * d.x;
  let b3: f32 = 1.0925484305920792 * d.x * d.y;
  let b4: f32 = -1.0925484305920792 * d.y * d.z;
  let b5: f32 = 0.31539156525252005 * (2.0 * zz - xx - yy);
  let b6: f32 = -1.0925484305920792 * d.x * d.z;
  let b7: f32 = 0.5462742152960396 * (xx - yy);
  let b8: f32 = -0.5900435899266435 * d.y * (3.0 * xx - yy);
  let b9: f32 = 2.890611442640554 * d.x * d.y * d.z;
  let b10: f32 = -0.4570457994644658 * d.y * (4.0 * zz - xx - yy);
  let b11: f32 = 0.3731763325901154 * d.z * (2.0 * zz - 3.0 * xx - 3.0 * yy);
  let b12: f32 = -0.4570457994644658 * d.x * (4.0 * zz - xx - yy);
  let b13: f32 = 1.445305721320277 * d.z * (xx - yy);
  let b14: f32 = -0.5900435899266435 * d.x * (xx - 3.0 * yy);
  var v: vec3f = vec3f(0.0);
  v = v + b0 * vec3f(t0.x, t0.y, t0.z);
  v = v + b1 * vec3f(t0.w, t1.x, t1.y);
  v = v + b2 * vec3f(t1.z, t1.w, t2.x);
  v = v + b3 * vec3f(t2.y, t2.z, t2.w);
  v = v + b4 * vec3f(t3.x, t3.y, t3.z);
  v = v + b5 * vec3f(t3.w, t4.x, t4.y);
  v = v + b6 * vec3f(t4.z, t4.w, t5.x);
  v = v + b7 * vec3f(t5.y, t5.z, t5.w);
  v = v + b8 * vec3f(t6.x, t6.y, t6.z);
  v = v + b9 * vec3f(t6.w, t7.x, t7.y);
  v = v + b10 * vec3f(t7.z, t7.w, t8.x);
  v = v + b11 * vec3f(t8.y, t8.z, t8.w);
  v = v + b12 * vec3f(t9.x, t9.y, t9.z);
  v = v + b13 * vec3f(t9.w, t10.x, t10.y);
  v = v + b14 * vec3f(t10.z, t10.w, t11.x);
  return v;
}
`,
  // Turns as quaternions (x, y, z, w), for the splats: one after the other, the turn of the Camera and of a Splat In
  // (around y, then x, then the axis of the canvas), and a direction turned by one.
  quat: `fn qMul(a: vec4f, b: vec4f) -> vec4f { return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
fn qTurn(ay: f32, ax: f32, az: f32) -> vec4f {
  let y: vec4f = vec4f(0.0, sin(ay * 0.5), 0.0, cos(ay * 0.5));
  let x: vec4f = vec4f(sin(ax * 0.5), 0.0, 0.0, cos(ax * 0.5));
  let z: vec4f = vec4f(0.0, 0.0, sin(az * 0.5), cos(az * 0.5));
  return qMul(z, qMul(x, y));
}
fn qRot(q: vec4f, v: vec3f) -> vec3f { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`,
  // Noise along one line: a random number at every whole x, eased in between.
  wander: `
fn wander1(x: f32, s: u32) -> f32 {
  let i: f32 = floor(x);
  let f: f32 = x - i;
  let k: u32 = u32(i32(i) + 1000000);
  return mix(rnd(k, s, 11u), rnd(k + 1u, s, 11u), f * f * (3.0 - 2.0 * f));
}
`,
  // What an expression can do besides the functions of the language itself (expr.js has the same in plain code).
  expr: `
fn exprMod(x: vec4f, y: vec4f) -> vec4f {
  let q: vec4f = mix(y, vec4f(0.0001), step(abs(y), vec4f(0.0001)));
  return x - q * floor(x / q);
}
fn exprSmooth(lo: vec4f, hi: vec4f, x: vec4f) -> vec4f {
  let t: vec4f = clamp((x - lo) / max(hi - lo, vec4f(0.0001)), vec4f(0.0), vec4f(1.0));
  return t * t * (3.0 - 2.0 * t);
}
fn exprNoise(x: vec4f, seed: vec4f) -> vec4f {
  let s: u32 = u32(max(seed.x, 0.0) + 0.5);
  return vec4f(wander1(x.x, s), wander1(x.y, s), wander1(x.z, s), wander1(x.w, s));
}
fn exprRandom(x: vec4f, seed: vec4f) -> vec4f { return exprNoise(floor(x + vec4f(0.0001)), seed); }
`,
  // The same, over n places that come round again.
  wanderloop: `
fn wanderLoop(x: f32, s: u32, n: f32) -> f32 {
  let i: f32 = floor(x);
  let f: f32 = x - i;
  let a: f32 = i - floor(i / n) * n;
  let b: f32 = i + 1.0 - floor((i + 1.0) / n) * n;
  return mix(rnd(u32(a + 0.5), s, 11u), rnd(u32(b + 0.5), s, 11u), f * f * (3.0 - 2.0 * f));
}
`,
  // From one type to another (see types.js). A mono already is white with its coverage.
  convert: `
fn colorToMono(v: vec4f) -> vec4f { return vec4f(dot(v.rgb, vec3f(0.2126, 0.7152, 0.0722))); }
fn vectorToMono(v: vec4f) -> vec4f { return vec4f(v.x); }
fn monoToVector(v: vec4f) -> vec4f { return vec4f(v.x, v.x, 0.0, 0.0); }
fn vectorToColor(v: vec4f) -> vec4f { return vec4f(v.x, v.y, 0.0, 1.0); }
fn colorToVector(v: vec4f) -> vec4f { return vec4f(v.r, v.g, 0.0, 0.0); }
`,
  hsv: `
// Colour as hue (0..1), saturation and value, and back. Brighter than 1 is fine.
fn rgb2hsv(col: vec3f) -> vec3f {
  let hi: f32 = max(col.r, max(col.g, col.b));
  let lo: f32 = min(col.r, min(col.g, col.b));
  let d: f32 = hi - lo;
  var h: f32 = 0.0;
  if (d > 0.00001) {
    if (hi == col.r) { h = (col.g - col.b) / d; }
    else if (hi == col.g) { h = 2.0 + (col.b - col.r) / d; }
    else { h = 4.0 + (col.r - col.g) / d; }
    h = fract(h / 6.0);
  }
  return vec3f(h, select(0.0, d / max(hi, 0.00001), hi > 0.00001), hi);
}
fn hsv2rgb(h: f32, s: f32, v: f32) -> vec3f {
  let k: vec3f = clamp(abs(fract(vec3f(h) + vec3f(1.0, 0.6666667, 0.3333333)) * 6.0 - vec3f(3.0)) - vec3f(1.0), vec3f(0.0), vec3f(1.0));
  return v * mix(vec3f(1.0), k, s);
}
`,
  // How a small picture on a node shows each type. uv runs over the tile.
  tile: `
fn tileChecker(uv: vec2f) -> f32 {
  let q: vec2f = floor(uv * vec2f(16.0, 9.0));
  return 0.16 + 0.1 * (q.x + q.y - 2.0 * floor((q.x + q.y) * 0.5));
}
// A picture over a checkerboard, so what is see-through shows.
fn tileColor(v: vec4f, uv: vec2f) -> vec3f {
  let a: f32 = clamp(v.a, 0.0, 1.0);
  return clamp(v.rgb, vec3f(0.0), vec3f(1.0)) + vec3f(tileChecker(uv)) * (1.0 - a);
}
// A distance as contour lines, one every 40 pixels; inside is lighter.
fn tileDistance(v: vec4f) -> vec3f {
  let d: f32 = v.x;
  if (d >= 100000.0) { return vec3f(0.0); }
  let line: f32 = 1.0 - smoothstep(0.0, 0.12, abs(fract(d / 40.0 + 0.5) - 0.5));
  let base: f32 = select(0.5 * exp(-d / 400.0), 0.75, d < 0.0);
  return vec3f(base * 0.6) + vec3f(0.35, 0.3, 0.1) * line;
}
// A direction as a colour wheel: the hue is where it points, the brightness
// how long it is against "unit".
fn tileVector(v: vec4f, unit: f32) -> vec3f {
  let len: f32 = length(v.xy);
  let ang: f32 = atan2(v.y, v.x);
  let hue: vec3f = 0.5 + 0.5 * cos(vec3f(ang) - vec3f(0.0, 2.0944, 4.1888));
  return hue * (len / (len + unit));
}
`,
  image: `
// The picture of the Image node between its pixels; nothing outside it.
fn imagePixel(c: vec2i, size: vec2f) -> vec4f {
  return imageRaw(clamp(c, vec2i(0), vec2i(size) - vec2i(1)));
}
fn imageAt(uv: vec2f, size: vec2f) -> vec4f {
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { return vec4f(0.0); }
  let q: vec2f = uv * size - 0.5;
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(imagePixel(c, size), imagePixel(c + vec2i(1, 0), size), t.x);
  let b: vec4f = mix(imagePixel(c + vec2i(0, 1), size), imagePixel(c + vec2i(1, 1), size), t.x);
  return mix(a, b, t.y);
}
`,
  wave: `
// One wave, seen at a place it reached "age" seconds ago: x = the bright
// front, y = the trail behind it, with bands that travel along.
fn waveShape(age: f32, dist: f32, front: f32, trail: f32, bands: f32, bandMix: f32, reach: f32) -> vec2f {
  if (age < 0.0 || dist >= 100000.0) { return vec2f(0.0); }
  let fade: f32 = exp(-dist / max(reach, 1.0)) * smoothstep(0.0, 0.03, age);
  let band: f32 = pow(0.5 + 0.5 * cos(6.2831853 * age * bands), 2.5);
  return vec2f(exp(-age / max(front, 0.001)), exp(-age / max(trail, 0.001)) * mix(1.0, band, bandMix)) * fade;
}
`,
};

// The Camera that stands apart from the points, like a camera object in a 3D
// program: it makes no points, it only is a view. Wire it into the "camera"
// input of a Render Points (graph/camerarig.js folds it into the old Camera
// that sits in the flow before compiling, so both give the same picture).
const CAMERA_HELP = 'A camera to look through, apart from the points: wire it into the "camera" input of a Render Points. "orbit" turns around the middle of the canvas; "free" is a camera you sit in (drag the handles on the canvas, or fly with the arrow keys; Alt + drag in the picture too). What is nearer is larger. Without a camera you look straight from the front, and depth (z) does not show.';
NODES.cameraview = {
  group: 'Points', title: 'Camera', also: ['3D', 'Orbit', 'Perspective', 'View', 'Fly', 'First person'], gizmo: { kind: 'camera' },
  help: CAMERA_HELP, in: [], types: { out: 'camera' }, params: { ...NODES.camera.params },
  out: { out: () => '  return vec4f(0.0);' },
  // Every number of the camera as a value, for a Camera Blend (camerarig.js wires them into its "camlerp"s),
  // so a slider of a camera in a Blend stays live.
  parts: Object.fromEntries(Object.entries(NODES.camera.params).filter(([, p]) => typeof p.v === 'number' && !p.choice).map(([k]) => [k, (c) => `  return vec4f(${c.u(k)});`])),
};
export const CAMERA_SLOTS = 8;
NODES.cameramix = {
  group: 'Points', title: 'Camera Blend', also: ['Cameras', 'Switch', 'Cut', 'Move between cameras', 'Mix'],
  help: 'Moves between several cameras (up to ' + CAMERA_SLOTS + '): "at" 0 is the first, 1 is the last, and in between the picture glides from one camera to the next along the list. Wire a Time, an Oscillator, a click or a level of the sound into "at". The numbers of the cameras are mixed (angles too, straight from one to the other); the kind ("orbit" or "free") is the first one\'s.',
  in: Array.from({ length: CAMERA_SLOTS }, (_, i) => ({ name: 'cam' + (i + 1), type: 'camera', help: 'camera number ' + (i + 1) + ' of the list' })),
  grow: { names: Array.from({ length: CAMERA_SLOTS }, (_, i) => 'cam' + (i + 1)), min: 2 }, // two inputs, and one more each time the last is wired
  types: { out: 'camera', at: 'value' },
  params: { at: { v: 0, min: 0, max: 1, help: '0 is the first camera, 1 the last; in between it glides along the list' } },
  out: { out: () => '  return vec4f(0.0);', at: (c) => `  return vec4f(${c.u('at')});` },
};
// Internal: a picture of its own for a part of a kernel that reads too many textures (put in by compileGraph).
NODES.keep = {
  hidden: true, group: 'Utility', title: 'Keep', help: 'Keeps a part of a long chain as a picture.', in: [{ name: 'source' }], types: { out: { from: 'source' } }, params: {},
  hold: { prec: 'f32', scale: () => 1, steps: [{ to: '', full: 'one', body: (c) => `  return ${c.in('source')};` }] },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
// Internal: the light of a Shade worked out at half the size, on the Web target (put in by resolveWeb, weblimits.js).
// Step 0 lights one pixel of every two by two. Where the four lit pixels around a place lie at about the depth of that
// place they are mixed, and along an outline, where they do not, the pixel is lit by itself. So the shape keeps its
// sharp edges and only the inside of a surface, where light changes slowly, is halved.
// Where the picture stands still (it is drawn again without a step: paused, or a parameter changed while it is) every
// pixel is lit by itself again, a quarter of them in each picture, and kept: index.js draws a paused picture again until
// it is the full light ("refines"), and after that a sixteenth of them again in every picture, so a light that still
// settles is followed. While it plays, nothing of this is done: a part that stood still beside one that moves turned out
// to cost more than it gave, as light that flickers or a shadow that passes starts it again and again.
// (a Shade with two or three surfaces: the lit pixels have to lie at about the depth of the place on every one of them,
// so an outline of a shape behind or under another one is lit by itself as well)
const HALF_MORE = ['depth2', 'depth3'];
const HALF_MIX = (c) => `${HALF_MORE.filter((k) => c.wired(k)).map((k) => `  let ${k}0: f32 = ${c.in(k, 'p')}.x;\n`).join('')}  let hs: vec2f = U.render * 0.5;
  let last: vec2i = vec2i(ceil(hs)) - vec2i(1);
  let q: vec2f = p * U.cell / U.view * hs - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let tol: f32 = 2.0 + 0.01 * abs(d0);
  var sum: vec4f = vec4f(0.0);
  var near: bool = true;
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let cc: vec2i = clamp(o + a, vec2i(0), last);
    let ph: vec2f = (vec2f(cc) + 0.5) / hs * U.view / U.cell;
    if (abs(${c.in('depth', 'ph')}.x - d0) > tol) { near = false; }
${HALF_MORE.filter((k) => c.wired(k)).map((k) => `    if (abs(${c.in(k, 'ph')}.x - ${k}0) > 2.0 + 0.01 * abs(${k}0)) { near = false; }\n`).join('')}    sum += ${c.gridB}Raw(cc) * (mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y)));
  }
`;
const HALF_STILL = 4; // pictures until all of it is lit by itself
const HALF_WAIT = 1; // pictures it stands still first
NODES.halflight = {
  hidden: true, group: 'Utility', title: 'Half Light', help: 'Lights a Shade at half the size where its surface is smooth.',
  in: [{ name: 'source', type: 'color' }, { name: 'depth', type: 'mono' }, { name: 'depth2', type: 'mono' }, { name: 'depth3', type: 'mono' }], types: { out: 'color' }, params: {},
  refines: () => HALF_WAIT + HALF_STILL,
  hold: { prec: 'f16', scale: () => 1, steps: [
    { to: 'b', full: 'one', half: true, body: (c) => `  return ${c.in('source')};` },
    // How long this pixel has stood still: x its depth, y for how many pictures, z the light it had when that began, w the step.
    { to: 'n', full: 'one', prec: 'f32', body: (c) => { c.read(c.gridB); c.read(c.grid + '_k'); return `  let d0: f32 = ${c.in('depth', 'p')}.x;
${HALF_MIX(c)}  let was: vec4f = ${c.grid}_kRaw(c);
  let light: f32 = dot(sum.rgb, vec3f(0.3, 0.6, 0.1));
  // (no step since the picture before, the same depth to the bit and about the same light: a lamp moved while it is
  // paused does count)
  let still: bool = was.w == U.frame && was.x == d0 && abs(light - was.z) < 0.03 + 0.05 * light;
  if (!still) { return vec4f(d0, 0.0, light, U.frame); }
  return vec4f(d0, min(was.y + 1.0, 1000000.0), was.z, U.frame);`; } },
    { to: 'o', full: 'one', body: (c) => { c.read(c.gridB); c.read(c.grid + '_n'); c.read(c.grid); return `  let d0: f32 = ${c.in('depth', 'p')}.x;
${HALF_MIX(c)}  // (by squares of 16 pixels, so the pixels a group of the graphics card works on together do the same; and only
  // after HALF_WAIT pictures that stand still)
  let n: i32 = i32(${c.grid}_nRaw(c).y + 0.5) - ${HALF_WAIT};
  let slot: i32 = ((c.x >> 4u) & 1) + 2 * ((c.y >> 4u) & 1);
  // (after the first four it goes on round them, slower: a sixteenth of the pixels in every picture, so a light that
  // still settles, as the memory of light does, is followed)
  let now: bool = (n >= 0 && n < ${HALF_STILL} && slot == n) || (n >= ${HALF_STILL} && n % ${HALF_STILL * 4} == slot * ${HALF_STILL});
  let kept: bool = n >= ${HALF_STILL} || (n > 0 && slot < n);
  if (near && !now && kept) { return ${c.grid}Raw(c); }
  if (near && !now) { return sum; }
  return ${c.in('source')};`; } },
    { to: '', full: 'one', body: (c) => { c.read(c.grid + '_o'); return `  return ${c.grid}_oRaw(c);`; } },
    { to: 'k', full: 'one', prec: 'f32', body: (c) => { c.read(c.grid + '_n'); return `  return ${c.grid}_nRaw(c);`; } },
  ] },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
// Internal: where every point was one step ago (put in by resolveMotion).
NODES.pointtrace = pointTrace;
NODES.pointpath = pointPath;
// Internal: the rays of a matte mirror, kept over the steps and smoothed (put in by resolveLightMemory).
Object.assign(NODES, { lighteye: lightEye, lightpass: lightPass, lightsum: lightSum, lightwhole: lightWhole, lightstill: lightStill, lightface: lightFace, lightfront: lightFront, lightrays: lightRays, lightprobe: lightProbe, lightmet: lightMet, lightgrain: lightGrain, lightmoved: lightMoved, lightmemory: lightMemory, lightsoft: lightSoft, lightwide: lightWide });
// Internal: the light of a lamp through glass, as that lamp sees it (put in by resolveCaustics).
NODES.glasscast = glassCast;
// Internal: the soft light a panorama gives, for every way a surface can face (put in by resolveAroundLight).
NODES.aroundlit = aroundLit;
NODES.pointshadow = pointShadow;
// Lines in the light of a Shade (see lineslight.js).
Object.assign(NODES, { litlines: litLines, lineshadow: lineShadow });
NODES.standingwave = standingWave;
// Internal: one number of the blended camera, along the list (made by camerarig.js).
NODES.camlerp = {
  hidden: true, group: 'Utility', title: 'Camera number', help: 'One number of a Camera Blend.', in: [], types: { out: 'value' },
  params: {
    n: { v: '2', choice: ['2', '3', '4', '5', '6', '7', '8'], help: 'how many cameras' },
    at: { v: 0, min: 0, max: 1, help: 'where along the list' },
    ...Object.fromEntries(Array.from({ length: CAMERA_SLOTS }, (_, i) => ['v' + i, { v: 0, min: -100000, max: 100000, help: 'the number of camera ' + (i + 1) }])),
  },
  out: { out: (c) => {
    const n = +c.choice('n');
    let t = `  let s: f32 = clamp(${c.u('at')}, 0.0, 1.0) * ${n - 1}.0;\n  var r: f32 = ${c.u('v0')};\n`;
    for (let j = 0; j < n - 1; j++) t += `  if (s >= ${j}.0) { r = mix(${c.u('v' + j)}, ${c.u('v' + (j + 1))}, clamp(s - ${j}.0, 0.0, 1.0)); }\n`;
    return t + '  return vec4f(r);';
  } },
};

// Internal: one slider (or colour) of a node with states, along the list of them (made by states.js; mixAt there is
// the same sum in plain code). Exactly on a state it is exactly the number of that state.
const STATE_SLOTS = 8;
const stateList = (v) => ({
  n: { v: '2', choice: ['2', '3', '4', '5', '6', '7', '8'], help: 'how many states' },
  at: { v: 0, min: 0, max: STATE_SLOTS - 1, help: 'where along the list: 0 is the first state, 1 the second' },
  ...Object.fromEntries(Array.from({ length: STATE_SLOTS }, (_, i) => ['v' + i, { ...v, ...(i > 1 ? { when: { n: ['3', '4', '5', '6', '7', '8'].slice(i - 2) } } : {}), help: 'what it is in state ' + (i + 1) }])),
});
// The weights of a Blend Space (blendspace.js): four points a function, half 0 for points 0 to 3, half 1 for 4 to 7.
function blendFn(c, half) {
  const points = pointsOf(c.choice('points')), pieces = piecesOf(points);
  const seg = c.fn('onseg', 'vec4f', () => BLEND_SEG, ', q: vec2f, pa: vec2f, pb: vec2f');
  const tri = c.fn('ontri', 'vec4f', () => BLEND_TRI(seg), ', q: vec2f, pa: vec2f, pb: vec2f, pc: vec2f');
  const q = c.wired('pos') ? `${c.in('pos', 'U.grid * 0.5')}.xy` : `vec2f(${c.u('x')}, ${c.u('y')})`;
  return c.fn('weights' + half, 'vec4f', () => blendKernel(points, pieces, q, half, tri, seg));
}
const stateMix = (c, type, low, high) => {
  const n = +c.choice('n'), to = (j) => c.u('v' + j);
  let t = `  let s: f32 = clamp(${c.u('at')}, -0.5, ${n - 1}.5);\n  var r: ${type} = ${to(0)} + (${to(1)} - ${to(0)}) * s;\n`;
  for (let j = 1; j < n - 1; j++) t += `  if (s > ${j}.0) { r = ${to(j)} + (${to(j + 1)} - ${to(j)}) * (s - ${j}.0); }\n`;
  t += `  r = clamp(r, ${low}, ${high});\n`;
  for (let j = 0; j < n; j++) t += `  if (s == ${j}.0) { r = ${to(j)}; }\n`;
  return t;
};
NODES.statelerp = {
  hidden: true, group: 'Utility', title: 'State number', help: 'One slider of a node with states.', in: [], types: { out: 'value' },
  params: { ...stateList({ v: 0, min: -1000000, max: 1000000 }), low: { v: -1000000, min: -1000000, max: 1000000, help: 'the least the slider takes' }, high: { v: 1000000, min: -1000000, max: 1000000, help: 'the most the slider takes' } },
  out: { out: (c) => stateMix(c, 'f32', c.u('low'), c.u('high')) + '  return vec4f(r);' },
};
NODES.statecolour = {
  hidden: true, group: 'Utility', title: 'State colour', help: 'One colour of a node with states.', in: [], types: { out: 'color' },
  params: stateList({ v: [0, 0, 0] }),
  out: { out: (c) => stateMix(c, 'vec3f', 'vec3f(0.0)', 'vec3f(1.0)') + '  return vec4f(r, 1.0);' },
};
// The same, mixed with weights (a Blend Space wired into "state", see withStates in states.js): every state times its
// weight, divided by all the weight there is, so a point with no state of its own takes nothing away.
const blendMix = (c, type, zero) => {
  const n = +c.choice('n'), w = (j) => c.wired('w' + j) ? `${c.in('w' + j, 'U.grid * 0.5')}.x` : '0.0';
  let t = `  var r: ${type} = ${zero};\n  var all: f32 = 0.0;\n`;
  for (let j = 0; j < n; j++) t += `  let w${j}: f32 = max(${w(j)}, 0.0);\n  r = r + ${c.u('v' + j)} * w${j};\n  all = all + w${j};\n`;
  return t + `  if (all > 1e-6) { r = r / all; } else { r = ${c.u('v0')}; }\n`;
};
const blendIns = Array.from({ length: STATE_SLOTS }, (_, i) => ({ name: 'w' + i, type: 'value', help: 'the weight of state ' + (i + 1) }));
NODES.stateblend = {
  hidden: true, group: 'Utility', title: 'State number by weight', help: 'One slider of a node with states, mixed by a Blend Space.', in: blendIns, types: { out: 'value' },
  params: stateList({ v: 0, min: -1000000, max: 1000000 }),
  out: { out: (c) => blendMix(c, 'f32', '0.0') + '  return vec4f(r);' },
};
NODES.stateblendcolour = {
  hidden: true, group: 'Utility', title: 'State colour by weight', help: 'One colour of a node with states, mixed by a Blend Space.', in: blendIns, types: { out: 'color' },
  params: stateList({ v: [0, 0, 0] }),
  out: { out: (c) => blendMix(c, 'vec3f', 'vec3f(0.0)') + '  return vec4f(clamp(r, vec3f(0.0), vec3f(1.0)), 1.0);' },
};

// ------------------------------------------------------------------ light
// A lamp is a wire of its own kind ("light"), like a camera: it is no picture, a reader uses it.
// A Light gives its lamp as three vec4s (its "parts"), and passes on the lamps that come in
// through "lights". graph/lightrig.js walks that chain before compiling and wires the parts of
// every lamp into hidden inputs of the reader (lamp0a, lamp0b, lamp0c, lamp1a ...), so a reader
// calls plain functions and every slider and wire of a Light stays live.
//
//   a   place in cells (x, y) and the height above the canvas in cells; w is 1 for a sun
//   b   colour times intensity, and the falloff radius in cells
//   c   softness, 1 when it casts shadows, and for a sun: where it shines from, how high it stands (radians)
export const LIGHT_SLOTS = 8;
export const LAMP_PARTS = ['a', 'b', 'c'];
const RAD = '0.01745329';
// The place and the colour of lamp k of a Light. With points wired in (and no sun) it is point k; one that is not there is dark.
const lampPoints = (c) => c.wired('points') && c.choice('kind') !== 'sun';
const lampPlace = (c, k) => (c.choice('kind') === 'sun' ? '  return vec4f(0.0, 0.0, 0.0, 1.0);'
  : lampPoints(c) ? `  if (${k}u >= ${c.many('points')}) { return vec4f(U.grid * 0.5, ${c.u('height')} * 0.01 * U.grid.y, 0.0); }
  let q: Point = ${c.pts('points')}(${k}u);
  return vec4f(q.pos.xy, q.pos.z + ${c.u('height')} * 0.01 * U.grid.y, 0.0);`
  : `  return vec4f(${c.wired('pos') ? `(${c.in('pos', 'U.grid * 0.5')}.xy * U.grid)` : SPOT(c)}, ${c.u('height')} * 0.01 * U.grid.y, 0.0);`);
const lampColour = (c, k) => (lampPoints(c) ? `  if (${k}u >= ${c.many('points')}) { return vec4f(0.0, 0.0, 0.0, ${c.u('radius')} * 0.01 * U.grid.y); }
  let q: Point = ${c.pts('points')}(${k}u);
  return vec4f(${c.u('colour')} * ${c.u('intensity')} * q.col.rgb * select(0.0, 1.0, q.size > 0.0), ${c.u('radius')} * 0.01 * U.grid.y);`
  : `  return vec4f(${c.u('colour')} * ${c.u('intensity')}, ${c.u('radius')} * 0.01 * U.grid.y);`);
NODES.lightsrc = {
  group: 'Light', title: 'Light', also: ['Lamp', 'Sun', 'Point light', 'Spot', 'Bulb'], gizmo: { kind: 'light' },
  help: 'A lamp. It makes no picture: wire "light" into the "light" input of a Light Cast, which lights a flat picture with it, or of a Shade, which lights what has depth. ' +
    '"point" is a lamp that hangs above the canvas: drag it on the canvas, or wire a Pointer or a Wander into "pos". "sun" shines from one direction everywhere. ' +
    'Lights in a row add up: wire one Light into the "lights" of the next (up to ' + LIGHT_SLOTS + '). With points in "points" it is a lamp at each of the first points: fireflies, sparks, the bars of a spectrum.',
  in: [{ name: 'lights', type: 'light', help: 'other lights: this one is added to them' },
    { name: 'points', type: 'points', help: 'a lamp at each of the first points ("lamps" says how many), instead of one at x and y: at its place and its z, in its colour times the colour of the Light. A point that is not there gives no light' },
    { name: 'pos', type: 'vector', help: 'where a point light hangs, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y' },
    { name: 'gobo', type: 'color', help: 'a stencil in front of the lamp, for a Shade and a Fog: a Text, a Stripes, a Noise, a film. It lies in the canvas, and the light goes through where it is bright, in its colour, as from a projector. Hang the Light behind the canvas (its "z" below 0) for beams towards you in a Fog' }],
  types: { light: 'light' },
  params: {
    kind: { v: 'point', choice: ['point', 'sun'], help: 'point: a lamp at a place above the canvas. sun: light from one direction, the same everywhere' },
    x: { show: { kind: ['point'] }, tab: 'Place', v: 35, min: 0, max: 100, help: 'where the lamp hangs, in % of the canvas width' },
    y: { show: { kind: ['point'] }, tab: 'Place', v: 30, min: 0, max: 100, help: 'where the lamp hangs, in % of the canvas height' },
    // (it keeps the name it has in the graphs there are; the studio calls it z)
    height: { label: 'z', show: { kind: ['point'] }, tab: 'Place', v: 20, min: -1000, max: 1000, soft: [0.5, 200], help: 'how far the lamp hangs in front of the canvas, towards you, in % of the canvas height, like the z of points. For a Light Cast this is how high it hangs above the picture: low gives long shadows. Below 0 it hangs behind the canvas, for a Shade' },
    angle: { show: { kind: ['sun'] }, tab: 'Place', v: -135, min: -180, max: 180, help: 'where the sun stands, in degrees: 0 is to the right, -90 is above the canvas, -135 is top left' },
    elevation: { show: { kind: ['sun'] }, tab: 'Place', v: 35, min: 1, max: 90, help: 'how high the sun stands, in degrees: low gives long shadows, 90 is straight above' },
    colour: { tab: 'Light', v: [1.0, 0.95, 0.88], help: 'the colour of the light' },
    intensity: { tab: 'Light', v: 1.5, min: 0, max: 10, help: 'how bright' },
    radius: { show: { kind: ['point'] }, tab: 'Light', v: 60, min: 1, max: 400, help: 'falloff: at this distance from the lamp half of the light is left, in % of the canvas height' },
    softness: { tab: 'Light', v: 0.3, min: 0, max: 1, help: 'the size of the lamp: larger gives softer shadows, and softer the further they fall from what casts them' },
    shadows: { tab: 'Light', v: 'on', choice: ['off', 'on'], help: 'does this lamp cast shadows?' },
    lamps: { needs: 'points', tab: 'Light', v: '4', choice: ['1', '2', '3', '4', '5', '6', '7', '8'], fixed: true, help: 'with points wired in: how many of them are a lamp, the first ones. Every lamp costs as much as a Light, and a reader takes ' + LIGHT_SLOTS + ' in all' },
  },
  out: { light: () => '  return vec4f(0.0);' },
  parts: {
    a: (c) => lampPlace(c, 0), b: (c) => lampColour(c, 0),
    // (the second lamp and on of a Light with points: lightrig.js wires as many as "lamps" says)
    ...Object.fromEntries(Array.from({ length: LIGHT_SLOTS - 1 }, (_, i) => [['a' + (i + 1), (c) => lampPlace(c, i + 1)], ['b' + (i + 1), (c) => lampColour(c, i + 1)]]).flat()),
    c: (c) => `  return vec4f(${c.u('softness')}, ${c.choice('shadows') === 'off' ? '0.0' : '1.0'}, ${c.u('angle')} * ${RAD}, ${c.u('elevation')} * ${RAD});`,
    g: (c) => `  return ${c.in('gobo')};`, // its stencil at a place of the canvas (lightrig.js wires it only when there is one)
  },
};

// The lamps a reader works with, each as three pieces of kernel text [a, b, c]: the ones the
// rig wired in, or its own default light (a sun) when no Light is wired into "light".
// soft: how soft that default light is.
function lampsOf(c, soft = c.u('softness')) {
  const list = [];
  for (let k = 0; k < LIGHT_SLOTS; k++) if (c.wired(`lamp${k}a`)) list.push(LAMP_PARTS.map((s) => c.in(`lamp${k}${s}`)));
  if (!list.length) list.push(['vec4f(0.0, 0.0, 0.0, 1.0)', `vec4f(vec3f(${c.u('intensity')}), 1.0)`,
    `vec4f(${soft}, 1.0, ${c.u('angle')} * ${RAD}, ${c.u('elevation')} * ${RAD})`]);
  return list;
}
// The shadow of one lamp at p, 1 in the light and 0 in the shadow: walks over the heights towards the lamp
// and keeps how far the relief sticks out above the ray, as a slope. A larger lamp fades that over a wider
// slope, so a shadow gets softer the further it falls from what casts it. It only walks as far as the
// ray stays below the highest relief, so the steps stay small.
const castShadow = (c) => c.fn('march', 'f32', () => {
  c.lib('lights'); c.read(c.grid);
  return `  let h0: f32 = ${c.grid}At(p).x;
  let l: vec4f = lampAt(a, b, c, vec3f(p, h0));
  let along: f32 = length(l.xy);
  if (along < 0.0001) { return 1.0; }
  let dir: vec2f = l.xy / along;
  let rise: f32 = max(l.z, 0.0) / along;
  let top: f32 = abs(${c.u('depth')}) * 0.01 * U.grid.y;
  var reach: f32 = min((top - h0) / max(rise, 0.0001), U.grid.y);
  if (a.w < 0.5) { reach = min(reach, length(a.xy - p)); }
  if (reach <= 0.01) { return 1.0; }
  let n: i32 = max(i32(U.shadow), 8);
  let soft: f32 = 0.02 + max(c.x, 0.0) * 0.5;
  var pen: f32 = -1.0;
  for (var k: i32 = 0; k < n; k++) {
    let u: f32 = (f32(k) + 0.5) / f32(n);
    let t: f32 = reach * u * (0.5 + 0.5 * u);
    pen = max(pen, (${c.grid}At(p + dir * t).x - h0) / t - rise);
  }
  return 1.0 - smoothstep(0.0, soft, pen);`;
}, ', a: vec4f, b: vec4f, c: vec4f');
// One grid of shadows: four lamps, one in each channel.
function shadowPass(c, first) {
  const lamps = lampsOf(c).slice(first, first + 4);
  if (!lamps.length) return '  return vec4f(1.0);';
  const fn = castShadow(c);
  let t = '';
  lamps.forEach(([a, b, cc], k) => {
    t += `  let la${k}: vec4f = ${a};\n  let lb${k}: vec4f = ${b};\n  let lc${k}: vec4f = ${cc};\n  var s${k}: f32 = 1.0;\n  if (lc${k}.y > 0.5) { s${k} = ${fn}(p, la${k}, lb${k}, lc${k}); }\n`;
  });
  return t + `  return vec4f(${[0, 1, 2, 3].map((k) => (k < lamps.length ? 's' + k : '1.0')).join(', ')});`;
}
// The lit picture of a Light Cast: "out" is the source lit, "light" the light alone, "shadow" the shadows.
function castBody(c, which) {
  c.lib('lights');
  const g = c.grid, { first, list: lamps } = which === 'shadow' ? { first: '', list: lampsOf(c) } : litLamps(c, lampsOf(c));
  for (const s of ['', '_b', '_d', ...(lamps.length > 4 ? ['_c'] : [])]) c.read(g + s);
  let t = `  let src: vec4f = ${c.in('source')};
  let h0: f32 = ${g}At(p).x;
  let e: f32 = ${c.scale};
`;
  if (c.wired('normal')) t += `  let nv: vec2f = ${c.in('normal')}.xy * ${c.u('bump')};
  let nrm: vec3f = normalize(vec3f(nv, sqrt(max(1.0 - dot(nv, nv), 0.0001))));
`;
  else t += `  let gx: f32 = (${g}At(p + vec2f(e, 0.0)).x - ${g}At(p - vec2f(e, 0.0)).x) / (2.0 * e);
  let gy: f32 = (${g}At(p + vec2f(0.0, e)).x - ${g}At(p - vec2f(0.0, e)).x) / (2.0 * e);
  let nrm: vec3f = normalize(vec3f(-gx * ${c.u('bump')}, -gy * ${c.u('bump')}, 1.0));
`;
  t += `  let q: vec3f = vec3f(p, h0);
  let sa: vec4f = ${g}_bAt(p);
${lamps.length > 4 ? `  let sb: vec4f = ${g}_cAt(p);\n` : ''}  let dark: f32 = clamp(${c.u('shadow')}, 0.0, 1.0);
  var lit: vec3f = vec3f(0.0);
  var gloss: vec3f = vec3f(0.0);
  var shade: f32 = 1.0;
${first}`;
  lamps.forEach(([a, b, cc], k) => {
    t += `  let la${k}: vec4f = ${a};
  let lb${k}: vec4f = ${b};
  let lc${k}: vec4f = ${cc};
  let l${k}: vec4f = lampAt(la${k}, lb${k}, lc${k}, q);
  let s${k}: f32 = mix(1.0, ${k < 4 ? 'sa' : 'sb'}.${'xyzw'[k % 4]}, dark);
  lit = lit + lb${k}.rgb * (max(dot(nrm, l${k}.xyz), 0.0) * l${k}.w * s${k});
  gloss = gloss + lb${k}.rgb * (ggx(nrm, l${k}.xyz, ${c.u('rough')}) * l${k}.w * s${k});
  shade = min(shade, s${k});
`;
  });
  // Light that is a picture ("glow"): as bright and coloured as it is here, and it comes from where it gets brighter.
  // Right under a lamp that is from straight above, further away ever lower. No shadows: it has no one place.
  if (c.wired('glow') && which !== 'shadow') {
    const lum = (at) => `dot(${c.in('glow', at)}.rgb, vec3f(0.299, 0.587, 0.114))`;
    t += `  let gw: vec4f = ${c.in('glow')};
  let ge: f32 = 3.0 * e;
  let gslope: vec2f = vec2f(${lum('p + vec2f(ge, 0.0)')} - ${lum('p - vec2f(ge, 0.0)')}, ${lum('p + vec2f(0.0, ge)')} - ${lum('p - vec2f(0.0, ge)')}) / max(dot(gw.rgb, vec3f(0.299, 0.587, 0.114)), 0.0001);
  let gfrom: vec3f = normalize(vec3f(gslope * (${c.u('lean')} * 4.0), 1.0));
  lit = lit + ${lightOf(c, 'gw.rgb')} * max(dot(nrm, gfrom), 0.0);
  gloss = gloss + ${lightOf(c, 'gw.rgb')} * ggx(nrm, gfrom, ${c.u('rough')});
`;
  }
  t += `  let open: f32 = 1.0 - clamp(${c.u('occlusion')}, 0.0, 1.0) * ${g}_dAt(p).x;
  let sky: vec3f = ${which === 'shadow' ? c.u('tint') : lightOf(c, c.u('tint'))} * (${c.u('sky')} * open * (0.5 + 0.5 * nrm.z));
  let all: vec3f = lit + sky;
  gloss = gloss * ${c.u('specular')}${c.wired('gloss') ? ` * ${c.in('gloss')}.x` : ''};
`;
  if (which === 'light') return `${t}  return ${onScreen(c, 'vec4f(all + gloss, 1.0)')};`;
  if (which === 'shadow') return t + '  return vec4f(shade * open);';
  return t + `  let alb: vec3f = ${lightOf(c, 'src.rgb / max(src.a, 0.0001)')};
  return ${onScreen(c, 'vec4f((alb * all + gloss) * src.a, src.a)')};`;
}
const DEFAULT_LIGHT = { free: 'light', tab: 'Default light' };
NODES.lightcast = {
  group: 'Light', title: 'Light Cast', also: ['Relight', 'Relief', 'Emboss', 'Bevel', 'Shadow', 'Drop shadow', 'Bump', 'Shading'], gizmo: { kind: 'sun' }, mask: true,
  help: 'Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes, ' +
    'the shadows that high parts cast, a gloss and soft light from the sky. Letters or a Shape as height give depth and a cast shadow at once; a Blur in front rounds the edges. ' +
    'Without a Light it uses a light of its own (a sun); wire a Light into "light" to place lamps yourself. Without "height" the brightness of the source is the height.',
  in: [{ name: 'source', type: 'color', default: 'vec4f(0.8, 0.8, 0.8, 1.0)', help: 'the picture that is lit: its colours are the colours of the surface. Nothing wired: light grey' },
    { name: 'height', type: 'mono', help: 'how high every place stands: 0 is the canvas, 1 is "depth" above it' },
    { name: 'normal', type: 'vector', help: 'optional: the slope yourself, as a direction (x, y) between -1 and 1. Without it the slope comes from the height' },
    { name: 'light', type: 'light', help: 'a Light, or a row of Lights. Nothing wired: the default light of this node' },
    { name: 'gloss', type: 'mono', label: 'mask', help: 'where it shines: 1 is all of "specular", 0 is mat. "wet" of a Wet Paint, for example' },
    { name: 'glow', type: 'color', help: 'light that is a picture, beside the lamps: every place is lit as bright and in the colour this picture has there, from the side where it gets brighter. So a thousand sparks drawn as soft dots (a Render Points on "glow"), a neon word with a Blur or a film light the relief around them. It casts no shadows' }],
  types: { out: 'color', light: 'color', shadow: { type: 'mono', label: 'mask' } },
  // What a Light Cast made in the editor starts with: it adds up in light, as a Shade does. An older graph keeps what it had.
  // (soft light counts for more in there, so less of it keeps the shadows dark)
  fresh: { tone: 'film', sky: 0.07, intensity: 1.6 },
  params: {
    depth: { tab: 'Relief', v: 3, min: 0, max: 30, help: 'how high white stands above black, in % of the canvas height: higher gives longer shadows' },
    bump: { tab: 'Relief', v: 1, min: 0, max: 8, help: 'how strongly the slopes catch the light, apart from the shadows' },
    grid: { tab: 'Relief', v: 'full', choice: ['fine', 'full', 'half'], help: 'the resolution of the heights and the shadows: fine shows the hairs of a brush and costs four times as much, half is four times cheaper and softer' },
    angle: { ...DEFAULT_LIGHT, v: -135, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from above the canvas, -135 from the top left' },
    elevation: { ...DEFAULT_LIGHT, v: 35, min: 1, max: 90, help: 'how high the light stands, in degrees: low gives long shadows' },
    intensity: { ...DEFAULT_LIGHT, v: 1.3, min: 0, max: 10, help: 'how bright' },
    softness: { ...DEFAULT_LIGHT, v: 0.3, min: 0, max: 1, help: 'the size of the light: larger gives softer shadows' },
    shadow: { tab: 'Shadow and gloss', v: 0.85, min: 0, max: 1, help: 'how dark the cast shadows are: 0 is none' },
    lean: { wired: 'glow', needs: 'glow', late: true, tab: 'Relief', v: 1, min: 0, max: 8, soft: [0, 3], help: 'for the light of "glow": how low it comes in away from its bright places. 0 is from straight above everywhere, more shows the relief' },
    specular: { tab: 'Shadow and gloss', v: 0.3, min: 0, max: 3, help: 'how strong the gloss is: the reflection of the lamps' },
    rough: { tab: 'Shadow and gloss', v: 0.4, min: 0.05, max: 1, help: 'low is a small sharp gloss, high a wide dull one' },
    sky: { tab: 'Sky', v: 0.25, min: 0, max: 3, help: 'soft light from everywhere, so shadows are not black' },
    tint: { tab: 'Sky', v: [0.75, 0.85, 1.0], help: 'the colour of the sky light' },
    occlusion: { tab: 'Sky', v: 0.8, min: 0, max: 1, help: 'how much less sky light reaches a place that lies low between higher parts' },
    reach: { tab: 'Sky', v: 24, min: 1, max: 200, px: true, help: 'how far around a place the occlusion looks, in pixels' },
    ...TONE('Tone'),
  },
  hold: {
    prec: 'f32', // heights in cells: half precision would show as steps in the slopes
    scale: (c) => ({ half: 2, fine: 0.5 })[c.choice('grid')] || 1,
    steps: [
      { to: '', body: (c) => `  return vec4f(${c.wired('height') ? c.in('height') : c.convert(c.in('source'), 'color', 'mono')}.x * ${c.u('depth')} * 0.01 * U.grid.y);` },
      { to: 'b', body: (c) => shadowPass(c, 0) },
      { to: 'c', body: (c) => shadowPass(c, 4) },
      { to: 'd', body: (c) => { c.read(c.grid); return `  let h0: f32 = ${c.grid}At(p).x;
  let r: f32 = max(${c.u('reach')}, 1.0);
  var occ: f32 = 0.0;
  for (var k: i32 = 0; k < 8; k++) {
    let ang: f32 = f32(k) * 0.7853982 + 0.3;
    let dir: vec2f = vec2f(cos(ang), sin(ang));
    var m: f32 = 0.0;
    for (var j: i32 = 1; j <= 4; j++) {
      let t: f32 = r * f32(j) * 0.25;
      m = max(m, (${c.grid}At(p + dir * t).x - h0) / t);
    }
    occ = occ + m / sqrt(1.0 + m * m);
  }
  return vec4f(occ * 0.125);`; } },
    ],
  },
  out: { out: (c) => castBody(c, 'out'), light: (c) => castBody(c, 'light'), shadow: (c) => castBody(c, 'shadow') },
};

NODES.shade = shadeNode(lampsOf);
NODES.lightgather = lightGather;
NODES.panorama = panoramaNode;
NODES.studiolight = studioLightNode;
NODES.surface = surfaceNode;
NODES.map = mapNode;
NODES.surfacemasks = surfaceMasks;
NODES.meshin = meshIn;
NODES.splatin = splatIn;
NODES.cachein = cacheIn;
NODES.volumecode = volumeCode;
NODES.volumerepeat = volumeRepeat;
NODES.volumegrow = volumeGrow;
NODES.volblockbegin = volumeBlockBegin;
NODES.volumeblur = volumeBlur;
NODES.volumemeasure = volumeMeasure;
NODES.volumeadvect = volumeAdvect;
NODES.volumelookup = volumeLookup;
NODES.volumedistance = volumeDistance;
NODES.volblockend = volumeBlockEnd;
Object.assign(NODES, SURFACE_NODES);
Object.assign(NODES, STYLIZER_NODES); // ASCII, Halftone, Dither (stylizers.js)
Object.assign(NODES, FINISH_NODES); // Film Finish, Pixel Sort, Pixel Stretch (finishing.js)
NODES.wetglass = wetGlassNode; // rain on a window (wetglass.js)
NODES.holo = holoNode; // a picture as a hologram (holo.js)
NODES.timefield = timeField;
NODES.timevolume = timeVolumeNode; // the last moments as a block in space (timevolume.js)
NODES.contourlines = contourLines;
NODES.cellstagger = cellStagger;
NODES.celltransform = cellTransform;
NODES.cracks = cracks;
NODES.cellpoints = cellsToPoints;
NODES.rendercells = renderCells;
NODES.depthcomposite = depthComposite;
NODES.surfacesmooth = surfaceSmooth;
NODES.fluidsurface = fluidSurface;
Object.assign(NODES, DEPTH_NODES);
Object.assign(NODES, TRACKER_NODES);
Object.assign(NODES, PIXEL_NODES, FLOW_NODES, VECTORBLUR_NODES, { edgeflow: edgeFlow });
Object.assign(NODES, AUDIO_NODES);
// Strokes, paint that dries, and what grows (see paint.js and growth.js).
Object.assign(NODES, { brush: brushNode, wetpaint: wetPaintNode, growth: growthNode });
// Nodes made of other nodes (see recipes.js).
Object.assign(NODES, RECIPE_NODES, { conductor: CONDUCTOR });
for (const [type, list] of Object.entries(PRESETS)) NODES[type].presets = list;
Object.assign(NODES, floorNodes); // only the studio puts these in, for the moment

// A pyramid of grids for Light Spread and Glow: grid 0 is the node's own grid, every next one ("d1", "d2" ...)
// is half as fine, each texel the mean of 4 x 4 texels of the one before (overlapping, so nothing flickers).
const PYRAMID = 6;
const levelGrid = (c, k) => (k ? `${c.grid}_d${k}` : c.grid);
const fourTaps = (at, o) => `((${at(`p + vec2f(-${o}, -${o})`)} + ${at(`p + vec2f(${o}, -${o})`)} + ${at(`p + vec2f(-${o}, ${o})`)} + ${at(`p + vec2f(${o}, ${o})`)}) * 0.25)`;
const pyramidSteps = (levels = PYRAMID) => Array.from({ length: levels - 1 }, (_, i) => ({
  to: 'd' + (i + 1), scale: 2 ** (i + 1),
  body: (c) => { const from = levelGrid(c, i); c.read(from); return `  return ${fourTaps((q) => `${from}At(${q})`, flt(+c.scale * 2 ** i))};`; },
}));
const flt = (x) => (Number.isInteger(x) ? x + '.0' : String(x));
// A coarse grid read without a raster. Blending the four texels around a place (At) bends at every texel line, and in
// a soft gradient the eye sees those bends as a fine pattern of squares. This blends nine texels with a curve whose
// slope has no bends (a quadratic B-spline). scale: the texel of that grid in cells of the page.
const smoothRead = (c, g, scale) => c.fn('soft' + g.slice(c.grid.length), 'vec4f', () => {
  c.read(g);
  const at = (x, y) => `${g}Raw(clamp(c + vec2i(${x}, ${y}), vec2i(0), last))`;
  const row = (y) => `(${at(-1, y)} * a.x + ${at(0, y)} * b.x + ${at(1, y)} * d.x)`;
  return `  let last: vec2i = vec2i(ceil(U.grid / ${flt(scale)})) - vec2i(1);
  let q: vec2f = p / ${flt(scale)};
  let c: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q) - 0.5;
  let a: vec2f = 0.5 * (0.5 - t) * (0.5 - t);
  let b: vec2f = 0.75 - t * t;
  let d: vec2f = 0.5 * (0.5 + t) * (0.5 + t);
  return ${row(-1)} * a.y + ${row(0)} * b.y + ${row(1)} * d.y;`;
});
// An input as the mean over one texel of the node's grid (four places), so a coarse grid does not skip thin things.
const texelMean = (c, name) => (+c.scale > 1 ? fourTaps((q) => c.in(name, q), flt(+c.scale * 0.25)) : c.in(name));
const GRID_CHOICE = (v, help) => ({ v, choice: ['full', 'half', 'quarter'], help });
const gridScale = (c) => ({ full: 1, quarter: 4 })[c.choice('grid')] || 2;
// Light laid over a picture: "add" adds it, "screen" never clips, the last choice shows the light alone.
// Point Blend between splats: the axes in a straight line (a point that is no splat is a round one), the turn the
// shortest way round.
// The Camera turns a splat along with its place. On Desktop and Render it also gives it the colour of the side it is
// seen from: look is the way from the camera to it, turned back into the space of its capture (frame), and the bands
// of its Splat In (cap) say what that adds (times its opacity; the colour never goes below 0).
const splatTurn = (c, look) => {
  if (!c.splatted('points')) return '';
  c.lib('quat');
  const from = splatAngles(c.level) ? c.splatSources('points') : [];
  if (from.length) c.lib('sh');
  return `
  let cam: vec4f = qTurn(ay, ax, az);
  q.spin = qMul(cam, q.spin);${from.length ? `
  q.frame = qMul(cam, q.frame);
  let slot: u32 = u32(q.cap.x + 0.5);
  if (slot > 0u && q.cap.z > 0.0) {
    let seen: vec3f = qRot(vec4f(-q.frame.xyz, q.frame.w), normalize(${look} + vec3f(0.0, 0.0, -0.000001)));
    let row: u32 = u32(q.cap.y + 0.5);
    let at: vec2i = vec2i(i32(row % ${SPLAT_ACROSS}u) * ${SPLAT_CELLS}, i32(row / ${SPLAT_ACROSS}u));
    var more: vec3f = vec3f(0.0);
${from.map(([slot, g]) => { c.read(g); return `    if (slot == ${slot + 1}u) { more = shColour(seen, ${Array.from({ length: 12 }, (_, k) => `${g}Raw(at + vec2i(${k}, 0))`).join(', ')}); }`; }).join('\n')}
    q.col = vec4f(max(q.col.rgb + q.col.a * q.cap.z * more, vec3f(0.0)), q.col.a);
  }` : ''}`;
};
const splatBlend = `  let ka: vec3f = select(q.axes, vec3f(1.0), q.axes.x + q.axes.y + q.axes.z <= 0.0);
  let kb: vec3f = select(t.axes, vec3f(1.0), t.axes.x + t.axes.y + t.axes.z <= 0.0);
  q.axes = max(mix(ka, kb, k), vec3f(0.0));
  let sb: vec4f = select(t.spin, -t.spin, dot(q.spin, t.spin) < 0.0);
  q.spin = normalize(mix(q.spin, sb, k) + vec4f(0.0, 0.0, 0.0, 0.000001));
  // the colour by the angle of the first fades out, and then that of the second in (two can not be mixed)
  if (k < 0.5) { q.cap.z = q.cap.z * (1.0 - 2.0 * k); } else { q.frame = t.frame; q.cap = vec4f(t.cap.xy, t.cap.z * (2.0 * k - 1.0), 0.0); }
`;
// ---------------------------------------------------------------- Render Points, streaks "blur"
// The blur of a camera on one point: the point is smeared over the way it went over the screen while the shutter was
// open, and its light is spread over that way. The way comes from the Point Path in front of it (motion.js): where the
// point is, and where it was one and two steps ago, after the Camera. So what moves the point does not matter.
//   the quad    a band along the way, a radius wider at both ends; "curved" bends it in BLUR_COLS pieces along the
//               parabola through the three places (bbops: Samples), "straight" is one piece (bbops: Stretch)
//   the light   every pixel is the mean of the shape over the part of the way that passes it, so all of it together
//               gives as much light as the point at rest. fw carries half the length of the way, in radii.
// A point that does not move is drawn to the letter as without blur. With the blend "depth" a pixel is of a point or
// it is not, so there the band is the shape drawn out, as a streak is.
const BLUR_COLS = 6, BLUR_TAPS = 6;
const blurs = (c) => c.choice('streaks') === 'blur' && c.wired('path');
const bends = (c) => c.choice('shape') !== 'splat' && (c.choice('path') === 'curved' || (c.choice('path') === 'auto' && c.level !== 'low'));
// Where the fragment finds half the length of the way: in fw, in more (a stamp, which needs fw itself), or nowhere.
const blurIn = (c) => (c.choice('blend') === 'depth' ? '' : blursStamp(c) ? 'more' : c.choice('shape') === 'stamp' && c.wired('stamp') ? '' : 'fw');
const blursStamp = (c) => blurs(c) && c.choice('shape') === 'stamp' && c.wired('stamp') && c.choice('blend') !== 'depth' && !lendsStamp(c) && !pictureOfBalls(c);
// How far back the point was "tau" steps ago, from where it is now: d1 one step, d2 two steps (a parabola through both).
const blurPath = (c) => { const w = traceWide(c.room('points')); return `  let pth: vec4f = ${c.in('path', `vec2f(f32(i % ${w}u) + 0.5, f32(i / ${w}u) + 0.5)`)};
  let pth2: vec4f = ${c.in('path', `vec2f(f32(i % ${w}u) + 0.5, f32(i / ${w}u) + ${2 * w}.5)`)};
  let d1: vec2f = pth.zw - pth.xy;
  ${bends(c) ? 'let d2: vec2f = pth2.xy - pth.xy;' : 'let d2: vec2f = d1 * 2.0;'}
  let opn: f32 = max(${c.u('open')} * ${c.u('shutter')}, 0.0);
  let bb: vec2f = (d2 - d1 * 2.0) * 0.5;
  let ba: vec2f = d1 - bb;
`; };
const blurQuad = (c) => `${blurPath(c)}  let pend: vec2f = (ba + bb * opn) * opn;
  let phalf: vec2f = (ba + bb * (opn * 0.5)) * (opn * 0.5);
  let far2: f32 = ${bends(c) ? 'length(phalf) + length(pend - phalf)' : 'length(pend)'};
  if (far2 > 0.001 * r) {
    // where along the band this corner is: -1 the tail, 1 the head, a radius past both
    let reach2: f32 = 0.5 * far2 + r;
    let along2: f32 = corner.x * reach2;
    let tt: f32 = clamp(0.5 - along2 / far2, 0.0, 1.0) * opn; // steps back
    let spot: vec2f = (ba + bb * tt) * tt;
    var dir2: vec2f = ${bends(c) ? '-(ba + bb * (2.0 * tt))' : '-pend'};
    dir2 = dir2 / max(length(dir2), 0.000001);
    let past: f32 = along2 - clamp(along2, -0.5 * far2, 0.5 * far2);
    let reach: vec2f = spot + dir2 * past + vec2f(-dir2.y, dir2.x) * (corner.y * r);
    s.pos = vec4f((q.pos.xy + reach) / ext, s.pos.z, s.pos.w);
${{ more: '    s.more = vec2f(0.5 * far2 / r, q.turn - atan2(dir2.y, dir2.x));\n', fw: '    s.fw = 0.5 * far2 / r;\n' }[blurIn(c)] || ''}  }${{ more: ' else { s.more = vec2f(0.0, 0.0); }', fw: ' else { s.fw = 0.0; }' }[blurIn(c)] || ''}
`;
// The mean of the shape "a" (a text in uv) over the part of the way that passes this pixel.
const blurFrag = (a) => `  if (fw <= 0.0) { return col * (${a}); }
  let mid: f32 = uv.x * (1.0 + fw);
  let lo: f32 = max(mid - fw, -1.0);
  let hi: f32 = min(mid + fw, 1.0);
  if (hi <= lo) { return vec4f(0.0); }
  var acc: f32 = 0.0;
  for (var k: i32 = 0; k < ${BLUR_TAPS}; k++) {
    let at: vec2f = vec2f(mix(lo, hi, (f32(k) + 0.5) / ${BLUR_TAPS}.0), uv.y);
    acc = acc + (${a.replace(/\buv\b/g, 'at')});
  }
  return col * (acc * (hi - lo) / (${BLUR_TAPS}.0 * 2.0 * fw));`;
// A stamp: the same mean, of the picture that is drawn at the point. more: half the length in radii, and how the
// picture is turned against the way.
const blurStamp = (c, still) => { const tap = (at) => c.in('stamp', `U.grid * 0.5 + ${at} * 0.5 * min(U.grid.x, U.grid.y)`);
  return `  if (more.x <= 0.0) { return ${still} * col; }
  let mid: f32 = uv.x * (1.0 + more.x);
  let lo: f32 = max(mid - more.x, -1.5);
  let hi: f32 = min(mid + more.x, 1.5);
  if (hi <= lo) { return vec4f(0.0); }
  let ca: f32 = cos(more.y);
  let sa: f32 = sin(more.y);
  var acc: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < ${BLUR_TAPS + 2}; k++) {
    let spot: vec2f = vec2f(mix(lo, hi, (f32(k) + 0.5) / ${BLUR_TAPS + 2}.0), uv.y);
    let at: vec2f = vec2f(spot.x * ca + spot.y * sa, spot.y * ca - spot.x * sa); // in the picture, which stands as the point is turned
    if (max(abs(at.x), abs(at.y)) < 1.0) { acc = acc + ${tap('at')}; }
  }
  return acc * col * ((hi - lo) / (${BLUR_TAPS + 2}.0 * 2.0 * more.x));`; };

// Render Points with blend "sorted": the rows in the order in which they are drawn, back to front, worked out on the
// video card in every picture. A grid of keys (depth, row) is sorted by a bitonic network: log2(n)(log2(n) + 1) / 2
// passes, the same kernel each time; the pass it is at lies in a cell of its own below the keys, so every pass knows
// which pair to compare. Every pass swaps pairs, so the rows are always each one there once.
const ORDER_MOST = 1 << 20;
const orderSize = (c) => { let n = 2; while (n < Math.min(c.most('points'), ORDER_MOST)) n *= 2; const w = Math.min(n, 1024); return { n, w, h: n / w }; };
function depthOrder(c) {
  if (c.choice('blend') !== 'sorted') return [];
  const { n, w, h } = orderSize(c), size = [w, h + 1], g = `${c.grid}_order`;
  const keys = { to: 'order', prec: 'f32', size, body: (k) => `  if (c.y >= ${h}) { return vec4f(2.0, 1.0, 0.0, 0.0); } // the pass: k and j of the network
  let i: u32 = u32(c.y) * ${w}u + u32(c.x);
  if (i >= ${k.many('points')}) { return vec4f(3.0e38, f32(i), 0.0, 0.0); }
  let q: Point = ${k.pts('points')}(i);
  return vec4f(q.pos.z, f32(i), 0.0, 0.0);` };
  const sort = { to: 'order', prec: 'f32', size, body: (k) => { k.read(g); return `  let st: vec4f = ${g}Raw(vec2i(0, ${h}));
  let kk: u32 = u32(st.x + 0.5);
  let jj: u32 = u32(st.y + 0.5);
  if (c.y >= ${h}) { // on to the next pass
    if (jj > 1u) { return vec4f(f32(kk), f32(jj / 2u), 0.0, 0.0); }
    return vec4f(f32(kk * 2u), f32(kk), 0.0, 0.0);
  }
  let i: u32 = u32(c.y) * ${w}u + u32(c.x);
  let me: vec4f = ${g}Raw(c);
  if (kk > ${n}u) { return me; } // sorted
  let o: u32 = i ^ jj;
  let other: vec4f = ${g}Raw(vec2i(i32(o % ${w}u), i32(o / ${w}u)));
  let up: bool = (i & kk) == 0u;
  let less: bool = other.x < me.x || (other.x == me.x && other.y < me.y); // the other comes first
  let low: bool = o > i; // this one holds the first of the two
  if (less == (low == up)) { return other; }
  return me;`; } };
  const passes = Math.log2(n) * (Math.log2(n) + 1) / 2;
  return [keys, sort, ...Array.from({ length: passes - 1 }, () => ({ again: 1 }))];
}
// The row that is drawn i-th: the rest of the splat reads it as i (in a block of its own, so it may have that name).
const sortedRow = (c) => { const { w } = orderSize(c), g = `${c.grid}_order`; c.read(g); return `  let drawn: u32 = u32(${g}Raw(vec2i(i32(i % ${w}u), i32(i / ${w}u))).y + 0.5);
  {
  let i: u32 = drawn;
`; };
// A splat that moves (streaks "blur"): a box as long as its way has the spread way * way / 12 along it, which is added
// to the spread of the blob on the screen; it covers less by as much as it got larger (bbops: Stretch).
const SPLAT_BLUR = (c) => `${blurPath(c)}  let pend: vec2f = (ba + bb * opn) * opn;
  let area: f32 = sqrt(max(sa * sd - sb * sb, 0.0));
  sa = sa + pend.x * pend.x / 12.0;
  sb = sb + pend.x * pend.y / 12.0;
  sd = sd + pend.y * pend.y / 12.0;
  let thin: f32 = area / max(sqrt(max(sa * sd - sb * sb, 0.0)), 0.000001);
`;
// A splat on the screen: its blob in space, seen from the front (the Camera has turned it already), is an ellipse.
// The quad lies along the two axes of that ellipse, three sigma each way. size is twice the largest sigma.
const splatQuad = (c) => { c.lib('quat'); return `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${cellOf(c)};
  let ext: vec2f = ${extOf(c)};
  let want: f32 = q.size * ${c.u('scale')};
  var ax: vec3f = q.axes;
  if (ax.x + ax.y + ax.z <= 0.0) { ax = vec3f(1.0); } // a point that is no splat: round
  let sg: vec3f = ax * (0.5 * want);
  let c0: vec3f = qRot(q.spin, vec3f(sg.x, 0.0, 0.0));
  let c1: vec3f = qRot(q.spin, vec3f(0.0, sg.y, 0.0));
  let c2: vec3f = qRot(q.spin, vec3f(0.0, 0.0, sg.z));
  // the part of the blob on the screen (x, y): never thinner than a part of a cell, so nothing flickers
  let blur: f32 = 0.3 * cellsz * cellsz;
  ${blurs(c) ? 'var' : 'let'} sa: f32 = c0.x * c0.x + c1.x * c1.x + c2.x * c2.x + blur;
  ${blurs(c) ? 'var' : 'let'} sb: f32 = c0.x * c0.y + c1.x * c1.y + c2.x * c2.y;
  ${blurs(c) ? 'var' : 'let'} sd: f32 = c0.y * c0.y + c1.y * c1.y + c2.y * c2.y + blur;
${blurs(c) ? SPLAT_BLUR(c) : ''}  let mid: f32 = 0.5 * (sa + sd);
  let rad: f32 = sqrt(max(mid * mid - (sa * sd - sb * sb), 0.0));
  let l1: f32 = mid + rad;
  let l2: f32 = max(mid - rad, 0.000001);
  var e1: vec2f = select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), sa >= sd);
  if (abs(sb) > 0.0000001) { e1 = normalize(vec2f(sb, l1 - sa)); }
  let r1: f32 = min(3.0 * sqrt(l1), 4096.0);
  let r2: f32 = min(3.0 * sqrt(l2), 4096.0);
  let off: vec2f = e1 * (corner.x * r1) + vec2f(-e1.y, e1.x) * (corner.y * r2)${blurs(c) ? ' + pend * 0.5' : ''};
  var s: Splat;
  s.pos = vec4f((q.pos.xy + off) / ext, select(0.0, 1.0, want > 0.0 && q.col.a > 0.0), 0.5 - atan(q.pos.z / U.grid.y) * 0.3183099);
  s.col = q.col * ${c.u('gain')}${blurs(c) ? ' * thin' : ''};
  s.fw = 1.0 / r1;
  return s;
`; };

const lightOver = (c, alone) => ({ add: 'vec4f(s.rgb + l, min(s.a + cover, 1.0))', screen: 'vec4f(s.rgb + l - s.rgb * min(l, vec3f(1.0)), min(s.a + cover, 1.0))', [alone]: 'vec4f(l, cover)' })[c.choice('blend')] || 'vec4f(s.rgb + l, min(s.a + cover, 1.0))';

NODES.lightspread = {
  group: 'Light', title: 'Light Spread', also: ['2D light', 'Lamp', 'Emission', 'Radiance', 'Shine', 'Shadow', 'Illuminate', 'Lamp light'], mask: true,
  help: 'What glows is the light: everything on "emission" shines over the picture, fades with distance and is held back by what stands on "occluder", which casts a shadow. ' +
    'A dot is a lamp, a word is a light box, a thousand points are a thousand lamps. Without "emission" the bright parts of the source shine (above "threshold"). ' +
    '"light" is the light alone. It works on a coarser grid, so shadows are soft; "full" is sharper and four times the work.',
  in: [{ name: 'source', type: 'color', help: 'the picture the light falls over' },
    { name: 'emission', type: 'color', help: 'what gives light, in its own colours. Nothing wired: the bright parts of the source' },
    { name: 'occluder', type: 'mono', label: 'mask', help: 'what holds the light back: 1 blocks it, 0 lets it through' }],
  types: { out: 'color', light: 'color' },
  params: {
    exposure: { v: 1, min: 0, max: 20, help: 'how bright the light is' },
    radius: { v: 300, min: 10, max: 2000, px: true, help: 'how far the light reaches, in pixels: at this distance half of it is left' },
    occlusion: { v: 1, min: 0, max: 1, help: 'how much the occluder holds back: 0 lets everything through' },
    threshold: { free: 'emission', v: 0.6, min: 0, max: 2, help: 'without "emission": the source shines where it is brighter than this' },
    limit: { v: 2, min: 0.2, max: 20, help: 'the light never gets brighter than this: it rolls off softly towards it' },
    blend: { v: 'add', choice: ['add', 'screen', 'light only'], help: 'add: the light on top of the source. screen: the same, and it never clips. light only: without the source' },
    grid: GRID_CHOICE('half', 'the resolution the light is worked out at: coarser is cheaper and softer'),
  },
  hold: {
    prec: 'f16',
    scale: gridScale,
    steps: [
      // The emission (colour) and the occluder (coverage) in one grid, and its pyramid.
      { to: '', body: (c) => { c.lib('lights'); return `  let e: vec4f = ${texelMean(c, c.wired('emission') ? 'emission' : 'source')};
  let hold: f32 = clamp(${c.wired('occluder') ? texelMean(c, 'occluder') : 'vec4f(0.0)'}.x, 0.0, 1.0);
  return vec4f(${c.wired('emission') ? 'max(e.rgb, vec3f(0.0))' : `bright(e, ${c.u('threshold')})`}, hold);`; } },
      ...pyramidSteps(),
      // The gather: from every place a fan of cones. A cone walks outwards in steps as long as it is wide there,
      // and reads the grid of the pyramid whose texels are that wide: so a small lamp far away is never missed,
      // and with the same steps for every place nothing flickers. What the occluder covers of a step is lost for the rest.
      { to: 'l', body: (c) => {
        // lod is a level with a fraction: between two grids it blends them, so a cone widens without a jump
        // (a jump from one grid to the next shows as a ring around a small lamp).
        const levels = c.fn('level', 'vec4f', () => {
          const read = (k) => (k ? smoothRead(c, levelGrid(c, k), +c.scale * 2 ** k) : levelGrid(c, 0) + 'At');
          c.read(levelGrid(c, 0));
          let t = '  let k: i32 = i32(floor(lod));\n  let f: f32 = fract(lod);\n';
          for (let k = 0; k < PYRAMID - 1; k++) t += `  if (k == ${k}) { return mix(${read(k)}(p), ${read(k + 1)}(p), f); }\n`;
          return t + `  return ${read(PYRAMID - 1)}(p);`;
        }, ', lod: f32');
        return `  let nd: i32 = clamp(i32(U.shadow) / 2, 8, 64);
  let da: f32 = 6.2831853 / f32(nd);
  let r: f32 = max(${c.u('radius')}, 1.0);
  let far: f32 = r * 3.0;
  let dim: f32 = clamp(${c.u('occlusion')}, 0.0, 1.0);
  var acc: vec3f = vec3f(0.0);
  for (var i: i32 = 0; i < nd; i++) {
    let ang: f32 = (f32(i) + 0.5) * da;
    let dir: vec2f = vec2f(cos(ang), sin(ang));
    var t: f32 = ${c.scale} * 0.5;
    var tr: f32 = 1.0;
    for (var j: i32 = 0; j < 64; j++) {
      if (t > far || tr < 0.004) { break; }
      // a step is as long as the cone is wide here, and reads the grids whose texels are about that wide: so the
      // steps of one cone join without a gap, and so do the cones next to each other
      let wide: f32 = ${c.scale} * clamp(t * da / ${c.scale}, 1.0, ${2 ** (PYRAMID - 1)}.0);
      let lod: f32 = clamp(log2(wide / ${c.scale}) + 0.5, 0.0, ${PYRAMID - 1}.0);
      let m: f32 = t + wide * 0.5;
      let v: vec4f = ${levels}(p + dir * m, lod);
      acc = acc + v.rgb * (tr * wide * r * r / (r * r + m * m));
      tr = tr * (1.0 - v.a * dim);
      t = t + wide;
    }
  }
  let l: vec3f = acc * da / (6.2831853 * 2.0 / U.cell) * ${c.u('exposure')}; // a dot of 20 pixels lights its surroundings at exposure 1
  let top: f32 = max(${c.u('limit')}, 0.01);
  return vec4f(l * top / (top + l), 1.0);`; } },
    ],
  },
  out: Object.fromEntries(['out', 'light'].map((name) => [name, (c) => { const lit = smoothRead(c, `${c.grid}_l`, +c.scale); return `  let s: vec4f = ${c.in('source')};
  let l: vec3f = ${lit}(p).rgb;
  let cover: f32 = clamp(max(l.r, max(l.g, l.b)), 0.0, 1.0);
  return ${name === 'light' ? 'vec4f(l, cover)' : lightOver(c, 'light only')};`; }])),
};

// Glow: the bright parts of the source in a pyramid of ever wider, ever coarser grids, and those added up
// again from the widest to the finest ("u4" ... "u0"), each with its own weight and colour.
// Every level doubles the reach, so the number of levels says how far "radius" can go: 1000 pixels here, whatever
// the grid is. The tint of a level belongs to its reach, so a wider glow does not change the colours near the light.
const glowLevels = (c) => 9 + ({ full: 1, quarter: -1 }[c.choice('grid')] || 0) + (c.detail === 'finest' ? 1 : 0);
const glowWeight = (c, k) => `(pow(max(${c.u('falloff')}, 0.01), ${k}.0) * clamp(log2(max(${c.u('radius')} / ${c.scale}, 1.0)) - ${k - 1}.0, 0.0, 1.0))`;
const glowPart = (c, k) => `${levelGrid(c, k)}At(p).rgb * mix(${c.u('inner')}, ${c.u('outer')}, ${flt(Math.min(k / (PYRAMID - 1), 1))}) * ${glowWeight(c, k)}`;
NODES.glow = {
  group: 'Light', title: 'Glow', also: ['Bloom', 'Halo', 'Shine', 'Blur', 'Light'], mask: true,
  help: 'The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius". ' +
    'It is built from blurs of ever wider reach, so a wide glow costs no more than a small one. "falloff" says whether the light stays close or spreads, the two colours tint the glow near and far.',
  in: [{ name: 'source', type: 'color', help: 'the picture that glows' }],
  types: { out: 'color' },
  params: {
    radius: { v: 160, min: 4, max: 1000, px: true, help: 'how far the glow reaches, in pixels' },
    exposure: { v: 0.5, min: 0, max: 10, help: 'how bright the glow is' },
    falloff: { v: 1.4, min: 0.3, max: 2.5, help: 'below 1 the glow stays close to what shines, above 1 it spreads wide' },
    threshold: { v: 0.5, min: 0, max: 2, help: 'only what is brighter than this glows; 0 lets everything glow' },
    inner: { v: [1.0, 1.0, 1.0], help: 'tints the glow close to what shines' },
    outer: { v: [1.0, 1.0, 1.0], help: 'tints the glow far away' },
    blend: { v: 'add', choice: ['add', 'screen', 'glow only'], help: 'add: the glow on top of the source. screen: the same, and it never clips. glow only: without the source' },
    grid: GRID_CHOICE('half', 'the resolution of the finest glow: "full" keeps a small glow around thin lines sharp (four times the work)'),
  },
  hold: {
    prec: 'f16',
    scale: gridScale,
    steps: (c0) => { const n = glowLevels(c0); return [
      { to: '', body: (c) => { c.lib('lights'); return `  return vec4f(bright(${texelMean(c, 'source')}, ${c.u('threshold')}), 1.0);`; } },
      ...pyramidSteps(n),
      ...Array.from({ length: n - 1 }, (_, i) => n - 2 - i).map((k) => ({
        to: 'u' + k, scale: 2 ** k,
        body: (c) => {
          c.read(levelGrid(c, k));
          const wider = k === n - 2 ? levelGrid(c, k + 1) : `${c.grid}_u${k + 1}`;
          c.read(wider);
          const up = fourTaps((q) => `${wider}At(${q})`, flt(+c.scale * 2 ** k));
          return `  return vec4f(${glowPart(c, k)} + ${up}.rgb${k === n - 2 ? ` * mix(${c.u('inner')}, ${c.u('outer')}, 1.0) * ${glowWeight(c, k + 1)}` : ''}, 1.0);`;
        },
      })),
    ]; },
  },
  out: { out: (c) => { c.read(`${c.grid}_u0`); return `  let s: vec4f = ${c.in('source')};
  let l: vec3f = ${c.grid}_u0At(p).rgb * ${c.u('exposure')};
  let cover: f32 = clamp(max(l.r, max(l.g, l.b)), 0.0, 1.0);
  return ${lightOver(c, 'glow only')};`; } },
};

// Lines and bends, worked out in plain code before the GPU starts (see ../curves/nodes.js).
Object.assign(NODES, CURVE_NODES, { table: tableNode });
NODES.arrival = arrivalNode({ unreached: UNREACHED, ports: { group: NODES.distance.group, title: NODES.distance.title, help: NODES.distance.help, in: NODES.distance.in, types: NODES.distance.types } });

// The shortest ways of a Distance as points (see route.js).
NODES.route = routeNode(UNREACHED);
// A strand out of every point (see strands.js).
NODES.strands = strandsNode({ spaceKnobs, spacePush, SPACE_KINDS });
NODES.holdtogether = holdTogetherNode;
NODES.pointgrab = pointGrabNode;
NODES.pointneighbours = pointNeighboursNode; // (a flock, and a number that spreads from point to point: pointneighbours.js, near.js)
NODES.pointrelax = pointRelaxNode; // (points that keep their distance, with the neighbour grid: pointrelax.js, near.js)
NODES.pointcells = pointCellsNode; // (cells from your own points: pointcells.js)
NODES.circlepack = circlePackNode; // (circles that grow until they touch: circlepack.js, near.js)
NODES.shapesheet = shapeSheetNode; // (a flat shape as a closed skin: shapesheet.js)
NODES.pointtrail = pointTrailNode;
NODES.links = linksNode;
NODES.linklines = linkLinesNode;
NODES.holdshape = holdShapeNode;
NODES.pointrelease = pointReleaseNode; // (wait at home, then let go: pointpieces.js)
NODES.piecepoints = piecePointsNode; // (one point per piece)
NODES.inkdrop = inkDropNode; // (marbling: marble.js)
NODES.watersurface = waterSurfaceNode; // (water.js)
NODES.canvas = canvasNode; // (the size of the canvas as numbers: canvasinfo.js)
NODES.page = pageNode; // (title, description and share picture of a graph that is a web page: pagemeta.js)
NODES.pointmerge = pointMergeNode; // (two sets of points as one: pointmerge.js)
NODES.idlepointer = idlePointerNode; // (a pointer that plays by itself while nobody is there: idlepointer.js)
NODES.inkcomb = inkCombNode;
NODES.colorregions = colorRegionsNode;
NODES.letterpoints = letterPointsNode;
// Points as lines (see lines.js).
NODES.renderlines = linesNode;
// A grid of points as a surface (see rendersheet.js).
NODES.rendersheet = renderSheetNode;
NODES.sheetshadow = sheetShadow(mapOf);
// Your own lines for every point (see pointcode.js).
NODES.pointcode = pointCodeNode;
// The order of the rows, and who goes where (see order.js).
Object.assign(NODES, ORDER_NODES);
// Every point along a curve of its own (see followcurve.js).
NODES.followcurve = followCurveNode;
// The lines of a Text along curves (see textoncurve.js).
NODES.textoncurve = textOnCurveNode;
// A picture as a sheet of rubber (see elastic.js).
NODES.elastic = elasticNode;
// A time of its own for every point (see stagger.js).
NODES.stagger = staggerNode;
// Every point as it was a moment before, a little later for each next one (see pointdelay.js).
NODES.pointdelay = pointDelayNode;
// One time as a few movements after each other (see phases.js).
NODES.phases = phasesNode;
// Where a set of points is, as numbers (see pointmeasure.js).
NODES.pointmeasure = pointMeasureNode;
NODES.cues = cuesNode; // (which row is now, by its time: cues.js)
// Another arrangement of the same points (see arrange.js).
NODES.pointarrange = arrangeNode;
// Letters that walk over a grid, and letters that change for a moment (see walk.js).
Object.assign(NODES, WALK_NODES);
// Volumes: shapes in space (see volume.js).
Object.assign(NODES, VOLUME_NODES);
NODES.voltransform = volumeTransform(NODES.transform); // Transform on a volume, an engine (fronts.js)
NODES.pointtransform = pointTransform(NODES.transform); // Transform on points, an engine (fronts.js)
NODES.volumerender = volumeRenderNode(lampsOf);
NODES.fog = fogNode(lampsOf);
NODES.fogair = fogAir;
// A Wave with mode "simulate" while building (see ripple.js).
NODES.ripple = rippleNode({ params: NODES.wave.params, help: NODES.wave.help, ports: { group: NODES.wave.group, title: NODES.wave.title, in: NODES.wave.in, types: NODES.wave.types } });

// Soft ranges. A number that may be large (min and max say how far a wire or a typed number can go) is rarely
// that large: "soft" is the range its field shows and drags over. Typing a number outside it makes the field
// grow to fit (to the negative side as well), and the node keeps that range (node.ranges), as in Houdini.
const SOFT = {
  glow: { radius: [4, 600] },
  lfo: { min: [-2, 2], max: [-2, 2] }, wander: { min: [-2, 2], max: [-2, 2] }, envelope: { base: [-2, 2], peak: [-2, 2] },
  counter: { start: [0, 10], add: [-10, 10], min: [0, 10], max: [0, 10] },
  noise: { driftX: [-100, 100], driftY: [-100, 100] }, slope: { gain: [0, 20] }, blur: { radius: [0, 100] }, sdfadjust: { offset: [-100, 100] },
  pattern: { size: [0.5, 20] }, pattern3d: { size: [0.5, 20] }, edgepoints: { size: [0.5, 20], spread: [0, 50] }, scatter: { size: [0.5, 20] }, route: { size: [0.5, 20] },
  pointstyle: { lift: [-200, 200] }, pointsbegin: { speed: [0, 400] }, pointforce: { x: [-400, 400], y: [-400, 400], z: [-400, 400], pull: [-500, 500] },
  pointflow: { speed: [-400, 400] }, pointcollide: { margin: [-20, 50] }, hold: { every: [0.05, 5] },
  camera: { right: [-200, 200], up: [-200, 200] }, cameraview: { right: [-200, 200], up: [-200, 200] },
};
for (const [type, list] of Object.entries(SOFT)) for (const [k, r] of Object.entries(list)) if (NODES[type]?.params?.[k]) NODES[type].params[k] = { ...NODES[type].params[k], soft: r };

// The help of inputs and parameters whose definition above says nothing about them: [inputs, parameters].
// A new node writes its help in its own definition.
const HELP = {
  shape: [{}, { shape: 'which shape it draws: a filled circle or box, or only the line of a ring or a line' }],
  text: [{}, { text: 'the words; a new line starts a new line', align: 'how the lines stand against each other' }],
  image: [{}, { fit: '"cover" fills the canvas, "contain" shows all of the picture, "stretch" ignores its proportions' }],
  lfo: [{}, { shape: 'the way up and down: a smooth sine, straight lines, a jump, a slow rise and a fall at once (or the other way round), a bouncing ball, or a triangle with soft ends' }],
  math: [{ a: 'the first number or picture' }, {}],
  levels: [{ source: 'the values to stretch' }, {}], remap: [{ source: 'the values to move' }, {}], clamp: [{ source: 'the values to keep in' }, {}],
  function: [{ source: 'the values it works on' }, { mode: 'which function' }],
  hsv: [{ source: 'the picture to colour' }, {}], contrast: [{ source: 'the picture or the values to change' }, {}],
  compare: [{ source: 'the values to compare' }, { mode: 'gives 1 above the value, or below it' }],
  quantize: [{ source: 'the values to round' }, { rounding: 'to the nearest step, always down, or always up' }],
  invert: [{ source: 'what to turn round' }, {}],
  sdfadjust: [{}, { mode: 'move the edge, keep only an outline, or swap inside and outside' }],
  transform: [{ source: 'what to move' }, {}], warp: [{ source: 'what to push aside' }, {}],
  slope: [{ source: 'the heights' }, { mode: '"gradient" points up the hill, "curl" goes around it' }],
  blur: [{ source: 'what to soften' }, {}], edge: [{ source: 'where to look for edges' }, {}], sharpen: [{ source: 'what to make crisper' }, {}],
  dilate: [{ source: 'what to make wider or narrower' }, { mode: 'make the bright parts wider, or narrower' }],
  mirror: [{ source: 'what to mirror' }, { mode: 'mirror left and right, up and down, both, or repeat it side by side' }],
  crop: [{ source: 'what to cut' }, {}], polar: [{ source: 'what to bend' }, { mode: 'a rectangle into a ring, or a ring into a rectangle' }],
  mix: [{ a: 'what you see at 0', b: 'what you see at 1', by: 'how far from a to b, per place; it takes the place of the amount' }, {}],
  blend: [{}, { mode: 'how b comes on top of a' }],
  sdfblend: [{ a: 'the first distance field', b: 'the second distance field' }, { mode: 'both shapes, only where they overlap, a without b, or both with a rounded join' }],
  curvestyle: [{}, { fill: 'keep the fill there was, give it a colour, or take it off', line: 'keep the line there was, give it a colour and a width, or take it off', corners: 'how two pieces of a line meet' }],
  curvetransform: [{}, { around: 'the middle it turns and scales around' }],
  curveduplicate: [{}, { pattern: 'where the copies stand' }], curvedeform: [{}, { type: 'the way the lines are pushed' }],
  curvestopoints: [{}, { colour: 'the colour of the points' }],
  pattern: [{}, { pattern: 'how the points lie' }], pattern3d: [{}, { pattern: 'how the points lie in space' }],
  trail: [{}, { mode: '"brightest" keeps the brighter of what it holds and what comes in, "add" sums them' }],
  follow: [{}, { mode: 'glide towards it, or shoot past and swing back' }],
  toggle: [{}, { mode: '"event": an age starts again. "level": a number rises above 0.5', start: 'what it is before anything happened' }],
  counter: [{}, { mode: '"event": an age starts again. "level": a number rises above 0.5' }],
  accumulate: [{}, { mode: 'what "reset" listens to. "event": an age starts again. "level": a number rises above 0.5' }],
  hold: [{}, { mode: '"event": an age starts again. "level": a number rises above 0.5. "timer": every few seconds' }],
  key: [{}, { key: 'which key; "any" is every key' }],
  eventout: [{}, { mode: '"event": an age starts again. "level": a number rises above 0.5' }],
  kernel: [{ a: 'a in your code, and A(q) at another place', b: 'b in your code, and B(q) at another place', c: 'c in your code, and C(q) at another place', d: 'd in your code, and D(q) at another place' }, { code: 'the lines of WGSL; the last one returns a vec4f' }],
  convert: [{ source: 'what to turn into another type' }, { to: 'the type that comes out' }],
  split: [{ source: 'the picture to take apart' }, {}],
  join: [{ r: 'the red channel', g: 'the green channel', b: 'the blue channel', a: 'the coverage; without it the picture is opaque' }, {}],
  premultiply: [{ source: 'the picture to change' }, { mode: 'multiply the colour by the coverage, or divide it out again' }],
  null: [{ source: 'what goes through' }, {}],
  switch: [{ a: 'what comes out at 0', b: 'what comes out at 1', c: 'what comes out at 2', d: 'what comes out at 3' }, {}],
  cache: [{ source: 'what to keep' }, {}],
};
for (const [type, [inputs, params]] of Object.entries(HELP)) {
  const d = NODES[type];
  if (d.in) d.in = d.in.map((i) => (!i.help && inputs[i.name] ? { ...i, help: inputs[i.name] } : i));
  for (const [k, help] of Object.entries(params)) if (!d.params[k].help) d.params[k] = { ...d.params[k], help };
}

// Two situations in which a node is of use (see uses.js).
for (const [type, uses] of Object.entries(USES)) if (NODES[type]) NODES[type].uses ||= uses;

// One node stands for these now; they still do its work (fronts.js).
for (const type of ENGINES) NODES[type].hidden = true;

// The seed of a Point Noise counts for "random" as well.
NODES.pointnoise.params.seed.show = { type: [...NODES.pointnoise.params.seed.show.type, 'random'] };

// Adjust nodes that also work on one number of every point.
joinPoints(NODES);

// The order of the shelves: first what makes a picture, then what changes
// one, then what joins two; the larger and rarer things last.
export const GROUPS = ['Generate', 'Adjust', 'Filter', 'Combine', 'Light', 'Curves', 'Points', 'Volume', 'Simulate', 'Input', 'Page', 'Utility', 'Recipes'];

// Does the compiler add a "mask" input to this node?
export const autoMask = (d) => !d.sink && !!d.in?.length && !d.in.some((i) => i.name === 'mask') &&
  (d.mask ?? (d.group === 'Adjust' || d.group === 'Filter'));
// The inputs of a node, with the mask the compiler adds as the last one.
export const inputs = (d) => (autoMask(d)
  ? [...d.in, { name: 'mask', type: 'mono', label: 'mask', help: 'where the node works: 1 is fully, 0 leaves the source as it was', ...(d.perVolume ? { takes: 'volume' } : null) }]
  // (a Ramp that paints a volume: its engine has a mask, pervolume.js)
  : d.perVolume && d.perPoint?.fresh ? [...d.in, { name: 'mask', type: 'mono', label: 'mask', takes: 'volume', help: 'with a volume in "source": where it paints, a picture on the canvas or a shape (inside it). A picture that is drawn has no use for it' }] : d.in || []);

// Adjust nodes that also work on one row of a volume.
joinVolumes(NODES, autoMask);

// The library without its kernel text, for the studio, shelf by shelf.
export function describe() {
  const lib = {};
  const order = Object.entries(NODES).sort((a, b) => GROUPS.indexOf(a[1].group) - GROUPS.indexOf(b[1].group));
  for (const [type, d] of order) {
    lib[type] = {
      version: d.version || 1, group: d.group, title: d.title, help: d.help || '', uses: d.uses || [],
      in: inputs(d).map((i) => ({ name: i.name, help: i.help || '', type: i.type || 'any', label: i.label || '', ...(i.aside ? { aside: true } : {}), ...(i.takes ? { takes: i.takes } : {}) })), // takes: a type it takes besides
      out: Object.keys(d.out || {}),
      outs: Object.fromEntries(Object.keys(d.out || {}).map((k) => [k, typeof d.types?.[k] === 'object' && d.types[k].type ? d.types[k] : { type: d.types?.[k] || 'mono' }])),
      also: d.also || [], hold: !!d.hold, fresh: d.fresh || null, gizmo: d.gizmo || null, panel: d.panel || null, model: d.model || null, tabs: d.tabs || null,
      params: Object.fromEntries(Object.entries(d.params || {}).filter(([, p]) => p.block === undefined && !p.only).map(([k, p]) => [k, steps(d, k) ? { ...p, steps: true } : { ...p }])), // steps: a choice that can have keys
      state: !!(d.state || d.pool), sink: !!d.sink, moves: d.moves || !!d.state,
      begin: !!d.begin, end: !!d.end, pair: d.pair || null, pool: !!d.pool, event: !!d.event,
      net: !!d.net, hidden: !!d.hidden, inside: d.inside || null, grow: d.grow || null, given: d.given || null, ...(d.style ? { style: d.style } : {}), presets: d.presets || null, together: d.together || null,
      ...(d.perState ? { perState: d.perState } : null),
      ...(d.topics ? { topics: d.topics } : null), ...(d.after ? { after: d.after } : null), ...(d.icon ? { icon: d.icon } : null), // (its place in the library, said by the node itself: catalogue.js, studio/follow.js, studio/icons.js)
    };
  }
  return lib;
}
