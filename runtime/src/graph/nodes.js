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

import { clicksOf } from './clicks.js';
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
import { htmlNode } from './html.js';
import { ORDER_NODES } from './order.js';
import { followCurveNode } from './followcurve.js';
import { textOnCurveNode } from './textoncurve.js';
import { drawNode } from './draw.js';
import { oscInNode, oscOutNode } from './osc.js';
import { elasticNode } from './elastic.js';
import { CONDUCTOR } from './conductor.js';
import { LINE } from './delay.js';
import { RECIPE_NODES } from './recipes.js';
import { USES } from './uses.js';
import { arrangeNode } from './arrange.js';
import { pointPlaceNode } from './pointplace.js';
import { viewNode } from './view.js';
import { linkFocusNode } from './linkfocus.js';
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
import { pointInsertNode } from './pointinsert.js';
import { peakPointsNode } from './peakpoints.js';
import { absorbNode } from './absorb.js';
import { fuseNode } from './fuse.js';
import { circlePackNode } from './circlepack.js';
import { pointCellsNode } from './pointcells.js';
import { poseNode } from './pose.js';
import { controlsNode } from './controls.js';
import { restartNode } from './restart.js';
import { playSoundNode } from './playsound.js';
import { fieldMeasureNode } from './fieldmeasure.js';
import { tiltNode } from './tilt.js';
import { pointHitsNode } from './pointhits.js';
import { floodFillNode } from './floodfill.js';
import { fluid2dNode } from './fluid2d.js';
import { meshMirror } from './meshmirror.js';
import { model } from './model.js';
import { meshOutNode } from './meshout.js';
import { autoLevels } from './autolevels.js';
import { worldCache } from './worldcache.js';
import { pointSpheresNode } from './pointspheres.js';
import { shuffleNode } from './shuffle.js';
import { strangeAttractorNode } from './strangeattractor.js';
import { pointSwitchNode } from './pointswitch.js';
import { pointTrailNode } from './pointtrail.js';
import { linksNode, linkLinesNode, linksLiveNode } from './links.js';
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
import { ICON_OF, MENU_OUT, MENU_PARAMS, itemsOf as menuItems } from './menu.js';
import { FIELD_PARAMS } from './flowing.js';
import { BLOCK_PARAMS, BY_SHAPE, BY_SLIDER, LAYOUT_OUT, blockPoints, inBlock, pinOf } from './layout.js';
import { INPUTS as CUE_INPUTS, MOST_STATES } from './director.js';
import { eventNode, labelEvents } from './event.js';
import { SAYS } from './holes.js';
import { DEFAULT_POINTS, METHODS, MOST_NUMBERS, MOST_POINTS, PLACE_PARAMS, SEG as BLEND_SEG, TRI as BLEND_TRI, blendKernel, liveKernel, piecesOf, placeOf, pointsOf, readNumbers } from './blendspace.js';
import { FLOOR_LIB, floorNodes } from './floor.js';
import { viewSwitchNodes } from './viewswitch.js';
import { pointPath, pointTrace, traceWide } from './motion.js';
import { FLUID_POINTS } from './mpm.js';
import { glassCast } from './caustics.js';
import { smokeMap } from './smokemap.js';
import { fogMapNode } from './fogmap.js';
import { aroundLit } from './aroundlight.js';
import { SEEN_BY_LAMP, mapOf, pointShadow } from './pointshadow.js';
import { standingWave } from './standingwave.js';
import { renderDenoise } from './renderdenoise.js';
import { lampSoft, lampSoftHalf, lightAgain, lightAtrous, lightEye, lightFace, lightFront, lightGrain, lightMemory, lightMet, lightMoved, lightPass, lightProbe, lightRays, lightSpot, lightSum, lightSoft, lightStill, lightWhole, lightWide } from './lightmemory.js';
import { LINEAR, LIT, TONE, lightOf, litLamps, onScreen, SEE, SEE_ID, SHADING, SURF, SURF_METAL, SURF_FILM, SURF_GLOWS, SURFACE_OUTS, SURFACE_TYPES, ballsMore, lendLine, lendMore, lendsStamp, cellOf, dotPart, ballsZ, extOf, cameraParts, depthComposite, panoramaNode, studioLightNode, pictureOfBalls, shadeNode, sheetOf, surfaceNode, surfaceOut, surfaceSteps } from './shade.js';
import { mapNode, RAY_HIT, MAP_STEP } from './map.js';
import { surfaceMasks } from './surfacemasks.js';
import { modelFocus } from './modelfocus.js';
import { workLight } from './worklight.js';
import { STYLIZER_LIBS, STYLIZER_NODES } from './stylizers.js';
import { FINISH_NODES } from './finishing.js';
import { wetGlassNode } from './wetglass.js';
import { holoNode } from './holo.js';
import { timeField, contourLines } from './timefield.js';
import { timeVolumeNode } from './timevolume.js';
import { slitStrip } from './slitstrip.js';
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
import { meshIn, MESH_RAY_LIBS } from './meshin.js';
import { renderMesh, meshShadow, TRI_LIBS } from './mesh.js';
import { meshShadows, CUBE_TEXT } from './meshlamps.js';
import { glowLamps } from './meshglow.js';
import { objectPick } from './objectpick.js';
import { scatterOnSurface, copyToPoints, MESH_POINT_LIBS } from './meshpoints.js';
import { meshToPoints, volumeToPoints, MESH_TO_POINTS_LIBS } from './meshtopoints.js';
import { volumeToSplats } from './volumesplats.js';
import { meshTransform, meshMerge, subdivide, polyExtrude, meshDeform, meshGroup, meshColor, SOP_LIBS, withMeshes } from './sop.js';
import { COOK_NODES } from './cook.js';
import { cameraHand, HAND_PARAMS } from './camerahand.js';
import { splatIn, splatAngles, SPLAT_ACROSS, SPLAT_CELLS } from './splatin.js';
import { cacheIn } from './cachein.js';
import { SDFKIT, volumeCode } from './volumecode.js';
import { volumeNoise } from './volumenoise.js';
import { volumeFold } from './volumefold.js';
import { hatch } from './hatch.js';
import { volumePillars, pillarsKept } from './volumepillars.js';
import { codeSliders, inputNames, unnamed } from './codesliders.js';
import { volumeRepeat } from './volumerepeat.js';
import { volumeGrow } from './volumegrow.js';
import { SURFACE_NODES } from './surfacespace.js';
import { fogAir, fogNode } from './fog.js';
import { ON, joinPoints } from './perpoint.js';
import { perPixelSliders } from './perpixel.js';
import { joinVolumes } from './pervolume.js';
import { VOLUME_END, volumeBlockBegin, volumeBlockEnd } from './volumeblock.js';
import { volumeAdvect, volumeBlur, volumeLookup, volumeMeasure } from './volumenear.js';
import { volumeDistance } from './volumedistance.js';
import { UNIT, SHORT, sized, unitPct } from './box.js';
import { countPieces } from './letters.js';
import { TYPE_ROWS } from './type.js';
import { STRETCH } from './textfit.js';
import { bent, pulled, AXIS_STEPS, axisFrag, axisSplat } from './typeaxes.js';
import { TURN, straight, HELD_SPAN, WAVE_GOES, SPOT, UNREACHED, spaceKnobs, spacePush, SPACE_KINDS, FIELD_AT } from './nodekit.js';
import { PAGE } from './nodes/page.js';
import { VISITOR } from './nodes/visitor.js';
import { GENERATE } from './nodes/generate.js';
import { ADJUST } from './nodes/adjust.js';
import { CONVERT } from './nodes/convert.js';
import { SOLVER } from './nodes/solver.js';
import { POINTS } from './nodes/points.js';
import { SUBNET } from './nodes/subnet.js';
import { OUTPUT } from './nodes/output.js';
import { sculptNode } from './sculpt.js';

// What the nodes share (lightOf, the pieces of kernel text, …) is in nodekit.js, and comes along from here.
export * from './nodekit.js';

// The nodes themselves are in nodes/<part>.js, a file per part of the library, in the order they have here.
export const NODES = { ...PAGE, ...VISITOR, ...GENERATE, ...ADJUST, ...CONVERT, ...SOLVER, ...POINTS, ...SUBNET, ...OUTPUT };


// Tiles and bricks: x is 1 inside a tile, y is a random number per tile.
export function tileAt(c) {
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
export function cellAt(c) { return cellPoints(c).near; }
// The point of the cell itself (x, y) and how far its border is (z), in sizes of a cell. With the plain distance the
// border is the line halfway between two points, exact; with another metric it is half of F2 - F1.
export function cellMore(c) { return cellPoints(c).more; }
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
export const NONE = '-1000000.0';
export function floodPass(c, from, jump) {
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

export function waveBoth(c) {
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
  surf: SURF, surfmetal: SURF_METAL, surffilm: SURF_FILM, ...SURF_GLOWS, sdfkit: SDFKIT,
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
  // A gyroid, the sum of sines that makes the surfaces of a sponge or a membrane: smooth, without cells or a lattice,
  // and it never ends. Shifted off the middle so that it has no mirror there; about one wave per unit, like the others.
  // A library of its own, so that the kernels of every other noise keep their text.
  gyroid: `
fn gnoise(p: vec3f) -> f32 {
  let q: vec3f = p * 3.14159265 + vec3f(0.37, 1.21, 2.03);
  return clamp(0.5 + dot(sin(q), cos(q.yzx)) / 3.0, 0.0, 1.0);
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
// The hand of a Camera: a visitor who turns it, flies it or walks it (camerahand.js, put in by camerarig.js).
Object.assign(NODES.camera.params, HAND_PARAMS);
NODES.camerahand = cameraHand;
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
NODES.renderdenoise = renderDenoise;
Object.assign(NODES, { lighteye: lightEye, lightpass: lightPass, lightsum: lightSum, lightwhole: lightWhole, lampsoft: lampSoft, lampsofthalf: lampSoftHalf, lightstill: lightStill, lightface: lightFace, lightfront: lightFront, lightrays: lightRays, lightprobe: lightProbe, lightmet: lightMet, lightgrain: lightGrain, lightmoved: lightMoved, lightmemory: lightMemory, lightsoft: lightSoft, lightwide: lightWide, lightspot: lightSpot, lightagain: lightAgain, lightatrous: lightAtrous });
// Internal: the light of a lamp through glass, as that lamp sees it (put in by resolveCaustics).
NODES.glasscast = glassCast;
NODES.smokemap = smokeMap;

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
export function blendFn(c, half) {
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
  group: 'Light', title: 'Light', also: ['Lamp', 'Sun', 'Point light', 'Spot', 'Bulb', 'Spotlight', 'Cone', 'Lamp light'], gizmo: { kind: 'light' },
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
LIBS.rayhit = RAY_HIT; // (the place a ray of a Shade met, map.js)
LIBS.mapstep = MAP_STEP; // (the steps of the hex tiles of a Map)
NODES.surfacemasks = surfaceMasks;
NODES.sculpt = sculptNode;
NODES.modelfocus = modelFocus;
NODES.worklight = workLight;
NODES.meshin = meshIn;
NODES.rendermesh = renderMesh;
NODES.objectpick = objectPick;
NODES.scatteronsurface = scatterOnSurface;
NODES.copytopoints = copyToPoints;
Object.assign(LIBS, MESH_POINT_LIBS);
NODES.meshtopoints = meshToPoints;
NODES.volumetopoints = volumeToPoints;
NODES.volumesplats = volumeToSplats;
Object.assign(LIBS, TRI_LIBS); // (the struct of a triangle, only in a kernel that reads a mesh)
Object.assign(LIBS, MESH_RAY_LIBS); // (rays that meet the triangles of a Mesh In, meshin.js)
Object.assign(LIBS, SOP_LIBS);
Object.assign(LIBS, MESH_TO_POINTS_LIBS); // (after the struct of a triangle: WebGL2 reads in order)
Object.assign(NODES, { meshtransform: meshTransform, meshmerge: meshMerge, subdivide, polyextrude: polyExtrude, meshdeform: meshDeform, meshgroup: meshGroup, meshcolor: meshColor });
Object.assign(NODES, COOK_NODES); // Boolean, Bevel Extrude, Revolve, Sweep, Smooth: cooked in a worker (cook.js)
NODES.splatin = splatIn;
NODES.cachein = cacheIn;
NODES.volumecode = volumeCode;
NODES.volumenoise = volumeNoise;
NODES.volumefold = volumeFold;
NODES.hatch = hatch;
NODES.volumepillars = volumePillars;
NODES.pillarskept = pillarsKept;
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
NODES.slitstrip = slitStrip; // one line of a picture kept every step, side by side (slitstrip.js)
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
for (const [type, list] of Object.entries(PRESETS)) if (NODES[type]) NODES[type].presets = list; // (a slim library has only some: tools/slim.mjs)
Object.assign(NODES, floorNodes); // only the studio puts these in, for the moment
Object.assign(NODES, viewSwitchNodes); // the view camera of the studio (viewswitch.js)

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
// (a long chain in front is read from a pass in front of the step instead, with the same numbers: c.paired, compile.js)
const texelMean = (c, name) => (+c.scale > 1 ? c.paired?.(name) || fourTaps((q) => c.in(name, q), flt(+c.scale * 0.25)) : c.in(name));
const GRID_CHOICE = (v, help) => ({ v, choice: ['full', 'half', 'quarter'], help });
const gridScale = (c) => ({ full: 1, quarter: 4 })[c.choice('grid')] || 2;
// Light laid over a picture: "add" adds it, "screen" never clips, the last choice shows the light alone.
// Point Blend between splats: the axes in a straight line (a point that is no splat is a round one), the turn the
// shortest way round.
// The Camera turns a splat along with its place. On Desktop and Render it also gives it the colour of the side it is
// seen from: look is the way from the camera to it, turned back into the space of its capture (frame), and the bands
// of its Splat In (cap) say what that adds (times its opacity; the colour never goes below 0).
export const splatTurn = (c, look) => {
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
export const splatBlend = `  let ka: vec3f = select(q.axes, vec3f(1.0), q.axes.x + q.axes.y + q.axes.z <= 0.0);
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
export const BLUR_COLS = 6, BLUR_TAPS = 6;
export const blurs = (c) => c.choice('streaks') === 'blur' && c.wired('path');
export const bends = (c) => c.choice('shape') !== 'splat' && (c.choice('path') === 'curved' || (c.choice('path') === 'auto' && c.level !== 'low'));
// Where the fragment finds half the length of the way: in fw, in more (a stamp, which needs fw itself), or nowhere.
export const blurIn = (c) => (c.choice('blend') === 'depth' ? '' : blursStamp(c) ? 'more' : c.choice('shape') === 'stamp' && c.wired('stamp') ? '' : 'fw');
export const blursStamp = (c) => blurs(c) && c.choice('shape') === 'stamp' && c.wired('stamp') && c.choice('blend') !== 'depth' && !lendsStamp(c) && !pictureOfBalls(c);
// How far back the point was "tau" steps ago, from where it is now: d1 one step, d2 two steps (a parabola through both).
const blurPath = (c) => { const w = traceWide(c.room('points')); return `  let pth: vec4f = ${c.in('path', `vec2f(f32(i % ${w}u) + 0.5, f32(i / ${w}u) + 0.5)`)};
  let pth2: vec4f = ${c.in('path', `vec2f(f32(i % ${w}u) + 0.5, f32(i / ${w}u) + ${2 * w}.5)`)};
  let d1: vec2f = pth.zw - pth.xy;
  ${bends(c) ? 'let d2: vec2f = pth2.xy - pth.xy;' : 'let d2: vec2f = d1 * 2.0;'}
  let opn: f32 = max(${c.u('open')} * ${c.u('shutter')}, 0.0);
  let bb: vec2f = (d2 - d1 * 2.0) * 0.5;
  let ba: vec2f = d1 - bb;
`; };
export const blurQuad = (c) => `${blurPath(c)}  let pend: vec2f = (ba + bb * opn) * opn;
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
export const blurFrag = (a) => `  if (fw <= 0.0) { return col * (${a}); }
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
export const blurStamp = (c, still) => { const tap = (at) => c.in('stamp', `U.grid * 0.5 + ${at} * 0.5 * min(U.grid.x, U.grid.y)`);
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
export function depthOrder(c) {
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
export const sortedRow = (c) => { const { w } = orderSize(c), g = `${c.grid}_order`; c.read(g); return `  let drawn: u32 = u32(${g}Raw(vec2i(i32(i % ${w}u), i32(i / ${w}u))).y + 0.5);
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
export const splatQuad = (c) => { c.lib('quat'); return `  let q: Point = ${c.pts('points')}(i);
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
    exposure: { v: 0.5, min: 0, max: 10, perPixel: true, help: 'how bright the glow is. A field wired into it is read at every pixel: a Falloff makes it glow only near a place' },
    falloff: { v: 1.4, min: 0.3, max: 2.5, help: 'below 1 the glow stays close to what shines, above 1 it spreads wide' },
    threshold: { v: 0.5, min: 0, max: 2, perPixel: true, help: 'only what is brighter than this glows; 0 lets everything glow. A field wired into it is read at every pixel' },
    inner: { v: [1.0, 1.0, 1.0], help: 'tints the glow close to what shines' },
    outer: { v: [1.0, 1.0, 1.0], help: 'tints the glow far away' },
    blend: { v: 'add', choice: ['add', 'screen', 'glow only'], help: 'add: the glow on top of the source. screen: the same, and it never clips. glow only: without the source' },
    grid: GRID_CHOICE('half', 'the resolution of the finest glow: "full" keeps a small glow around thin lines sharp (four times the work)'),
    fieldat: FIELD_AT,
  },
  fresh: { fieldat: 'each' },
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
NODES.pointinsert = pointInsertNode; // (a new point where a piece of a line grows too long: pointinsert.js)
NODES.peakpoints = peakPointsNode; // (a point on every peak of a field: peakpoints.js)
NODES.absorb = absorbNode; // (points take up what lies under them in a field: absorb.js)
NODES.fuse = fuseNode; // (points that touch become one: fuse.js)
NODES.pointneighbours = pointNeighboursNode; // (a flock, and a number that spreads from point to point: pointneighbours.js, near.js)
NODES.pointrelax = pointRelaxNode; // (points that keep their distance, with the neighbour grid: pointrelax.js, near.js)
NODES.pointspheres = pointSpheresNode; // (every point an exact ball, with the neighbour grid: pointspheres.js)
NODES.pointcells = pointCellsNode; // (cells from your own points: pointcells.js)
NODES.pose = poseNode; // (a solid bent by pins: pose.js, the mode Move of a Model)
NODES.controls = controlsNode; // (keys and a touch stick steer one thing: controls.js)
NODES.restart = restartNode; // (an event starts the whole work again: restart.js)
NODES.playsound = playSoundNode; // (a short sound on an event: playsound.js, core/sfx.js)
NODES.fieldmeasure = fieldMeasureNode; // (how much of a field is in a box: fieldmeasure.js)
NODES.tilt = tiltNode; // (how far a phone leans: tilt.js)
NODES.pointhits = pointHitsNode; // (points that touch a shape, as an event and a count: pointhits.js)
NODES.floodfill = floodFillNode; // (the islands of any mask: floodfill.js)
NODES.fluid2d = fluid2dNode; // (a liquid in the plane, one bit per cell: fluid2d.js)
NODES.meshmirror = meshMirror; // (a mesh mirrored over X, Y and Z or a plane: meshmirror.js)
NODES.model = model; // (a Subnet that starts as a solid of shapes: model.js)
NODES.meshout = meshOutNode; // (a mesh as a GLB or OBJ file: meshout.js)
NODES.autolevels = autoLevels; // (the engine of a Remap on levels with "ends: auto": autolevels.js)
NODES.worldcache = worldCache; // (the world of a Shade in cells, for its secondary rays: worldcache.js)
NODES.shuffle = shuffleNode; // (the channels of a wire in another order: shuffle.js)
NODES.strangeattractor = strangeAttractorNode; // (points on one tangled orbit: strangeattractor.js)
NODES.pointswitch = pointSwitchNode; // (one of four sets of points by a number: pointswitch.js)
NODES.circlepack = circlePackNode; // (circles that grow until they touch: circlepack.js, near.js)
NODES.shapesheet = shapeSheetNode; // (a flat shape as a closed skin: shapesheet.js)
NODES.pointtrail = pointTrailNode;
NODES.links = linksNode;
NODES.linklines = linkLinesNode;
NODES.linkslive = linksLiveNode; // (the engine of a Links on "nearest" with "live" on: fronts.js)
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
// A Menu can show the icon of a node by its name (menu.js), where it says its own.
ICON_OF.node = (k) => NODES[k]?.icon || '';
// A grid of points as a surface (see rendersheet.js).
NODES.rendersheet = renderSheetNode;
NODES.sheetshadow = sheetShadow(mapOf);
NODES.meshshadow = meshShadow;
NODES.meshshadows = meshShadows; // (every lamp of a Shade at once, meshlamps.js)
NODES.glowlamps = glowLamps;
LIBS.cube = CUBE_TEXT;
// Your own lines for every point (see pointcode.js).
NODES.pointcode = pointCodeNode;
// HTML and CSS of your own, on the page and as a picture (see html.js).
NODES.html = htmlNode;
// The order of the rows, and who goes where (see order.js).
Object.assign(NODES, ORDER_NODES);
// Every point along a curve of its own (see followcurve.js).
NODES.followcurve = followCurveNode;
// The lines of a Text along curves (see textoncurve.js).
NODES.textoncurve = textOnCurveNode;
// Curves drawn by hand with the pen of the studio (see draw.js).
NODES.draw = drawNode;
// Numbers over OSC through the bridge tools/oscbridge.mjs, in and out (see osc.js).
NODES.oscin = oscInNode;
NODES.oscout = oscOutNode;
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
NODES.pointplace = pointPlaceNode; // (points onto the places of other points, a start worked out before: pointplace.js)
NODES.view = viewNode; // (the view of a flat world: zoom at the pointer, drag, fit: view.js)
NODES.linkfocus = linkFocusNode; // (what is pointed at and what it is linked to, as a number per point: linkfocus.js)
// Letters that walk over a grid, and letters that change for a moment (see walk.js).
Object.assign(NODES, WALK_NODES);
// Volumes: shapes in space (see volume.js).
Object.assign(NODES, VOLUME_NODES);
withMeshes(NODES); // (Shape 3D and Extrude give their solid as polygons as well: sop.js)
NODES.voltransform = volumeTransform(NODES.transform); // Transform on a volume, an engine (fronts.js)
NODES.pointtransform = pointTransform(NODES.transform); // Transform on points, an engine (fronts.js)
NODES.volumerender = volumeRenderNode(lampsOf);
NODES.fog = fogNode(lampsOf);
NODES.fogmap = fogMapNode(lampsOf);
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
  lfo: [{}, { shape: 'the way up and down: a smooth sine, straight lines, a jump, a slow rise and a fall at once (or the other way round), a bouncing ball, a triangle with soft ends, or "wander": a smooth random drift that never repeats (the Wander of before)' }],
  math: [{ a: 'the first number or picture' }, {}],
  levels: [{ source: 'the values to stretch' }, {}], remap: [{ source: 'the values to move' }, {}], clamp: [{ source: 'the values to keep in' }, {}],
  function: [{ source: 'the values it works on' }, { mode: 'which function; "above" and "below" give 1 where the values are above or below "value" (the Compare of before)' }],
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
  blend: [{}, { mode: 'how b comes on top of a; "mix" fades from a to b by the amount, or per place by what is wired into "mask" (the Mix of before); "height" lays b where it stands higher than a (Height Blend)' }],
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
  if (!d) continue; // (a slim library has only some: tools/slim.mjs)
  if (d.in) d.in = d.in.map((i) => (!i.help && inputs[i.name] ? { ...i, help: inputs[i.name] } : i));
  for (const [k, help] of Object.entries(params)) if (!d.params[k].help) d.params[k] = { ...d.params[k], help };
}

// Two situations in which a node is of use (see uses.js).
for (const [type, uses] of Object.entries(USES)) if (NODES[type]) NODES[type].uses ||= uses;

// One node stands for these now; they still do its work (fronts.js).
for (const type of ENGINES) if (NODES[type]) NODES[type].hidden = true;

// The seed of a Point Noise counts for "random" as well.
NODES.pointnoise.params.seed.show = { type: [...NODES.pointnoise.params.seed.show.type, 'random'] };

// Adjust nodes that also work on one number of every point.
joinPoints(NODES);

// Sliders of 2D nodes that read a field per pixel (perpixel.js).
perPixelSliders(NODES);

// The order of the shelves: first what makes a picture, then what changes
// one, then what joins two; the larger and rarer things last.
NODES.event = eventNode; // (the logic of what fires, worked out in plain code: event.js, director.js)
labelEvents(NODES); // (the `event` label on the ports that give or take a click: event.js)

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
      memory: !!(d.state || d.pool || d.begin || d.end || d.memory), // (keeps something from one step to the next: the mark on a node, `about`)
      begin: !!d.begin, end: !!d.end, pair: d.pair || null, pool: !!d.pool, event: !!d.event,
      net: !!d.net, hidden: !!d.hidden, inside: d.inside || null, grow: d.grow || null, given: d.given || null, ...(d.style ? { style: d.style } : {}), presets: d.presets || null, together: d.together || null,
      ...(d.perState ? { perState: d.perState } : null), ...(d.outBy ? { outBy: d.outBy } : null), // outBy: what it gives by the type of its first input (fronts.js)
      ...(clicksOf(d) ? { clicks: clicksOf(d) } : null), // (feels a click: the studio gives it one on the empty graph, clicks.js)
      ...(d.makes ? { makes: d.makes } : null), // (an entry that makes a node of another type: a Model is a Subnet, model.js)
      ...(d.topics ? { topics: d.topics } : null), ...(d.after ? { after: d.after } : null), ...(d.icon ? { icon: d.icon } : null), // (its place in the library, said by the node itself: catalogue.js, studio/follow.js, studio/icons.js)
    };
  }
  return lib;
}
