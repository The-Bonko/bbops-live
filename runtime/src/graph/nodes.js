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
import { staggerNode } from './stagger.js';
import { pointDelayNode } from './pointdelay.js';
import { phasesNode } from './phases.js';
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
import { polyDivide, POLY_DIVIDE_LIBS } from './polydivide.js';
import { branches } from './branches.js';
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
import { floorNodes } from './floor.js';
import { viewSwitchNodes } from './viewswitch.js';
import { pointPath, pointTrace, traceWide } from './motion.js';
import { meshTrace } from './meshtrace.js';
import { FLUID_POINTS } from './mpm.js';
import { glassCast } from './caustics.js';
import { smokeMap } from './smokemap.js';
import { fogMapNode } from './fogmap.js';
import { aroundLit } from './aroundlight.js';
import { mapOf, pointShadow } from './pointshadow.js';
import { standingWave } from './standingwave.js';
import { renderDenoise } from './renderdenoise.js';
import { lampSoft, lampSoftHalf, lightAgain, lightAtrous, lightEye, lightFace, lightFront, lightGrain, lightMemory, lightMet, lightMoved, lightPass, lightProbe, lightRays, lightSpot, lightSum, lightSoft, lightStill, lightWhole, lightWide } from './lightmemory.js';
import { lightOf, SURFACE_OUTS, SURFACE_TYPES, ballsMore, lendLine, lendMore, lendsStamp, cellOf, dotPart, ballsZ, extOf, cameraParts, depthComposite, panoramaNode, studioLightNode, pictureOfBalls, shadeNode, shadeLit, sheetOf, surfaceNode, surfaceOut, surfaceSteps } from './shade.js';
import { mapNode, RAY_HIT, MAP_STEP } from './map.js';
import { surfaceMasks } from './surfacemasks.js';
import { modelFocus } from './modelfocus.js';
import { workLight } from './worklight.js';
import { viewportSwitch } from './viewport.js';
import { screenAO, viewAONode, viewAOBlur } from './screenao.js';
import { inkOutline } from './inklines.js';
import { STYLIZER_NODES } from './stylizers.js';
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
import { VOLUME_NODES, collideVolume, volumeRenderNode } from './volume.js';
import { volumeTransform } from './voltransform.js';
import { stepAgo } from './stepago.js';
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
import { meshbake } from './smartbake.js';
import { meshfrozen } from './meshfrozen.js';
import { cameraHand, HAND_PARAMS } from './camerahand.js';
import { splatIn, splatAngles, SPLAT_ACROSS, SPLAT_CELLS } from './splatin.js';
import { cacheIn } from './cachein.js';
import { volumeCode } from './volumecode.js';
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
import { TURN, straight, HELD_SPAN, WAVE_GOES, UNREACHED, spaceKnobs, spacePush, SPACE_KINDS, FIELD_AT } from './nodekit.js';
import { PAGE } from './nodes/page.js';
import { VISITOR } from './nodes/visitor.js';
import { GENERATE } from './nodes/generate.js';
import { ADJUST } from './nodes/adjust.js';
import { CONVERT } from './nodes/convert.js';
import { SOLVER } from './nodes/solver.js';
import { POINTS } from './nodes/points.js';
import { SUBNET } from './nodes/subnet.js';
import { OUTPUT } from './nodes/output.js';
import { LIGHT_SPREAD, GLOW } from './nodes/glow.js';
import { sculptNode } from './sculpt.js';
import { LIBS } from './nodelibs.js';
import { LIGHT_SLOTS, LAMP_PARTS, lampsOf, lightSrc, lightCast } from './nodes/light.js';
export { LIGHT_SLOTS, LAMP_PARTS };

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

// The shared kernel text (c.lib) is in nodelibs.js.
export { LIBS };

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
  uses: ['a slow orbit around a globe', 'a flight through a cloud of points'],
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
  uses: ['a cut that glides from one view to the next', 'a click that goes to a close up'],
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
  hidden: true, settles: true, group: 'Utility', title: 'Half Light', help: 'Lights a Shade at half the size where its surface is smooth.',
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
NODES.meshtrace = meshTrace; // (the same for the corners of a mesh: resolveMeshMotion)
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

// ------------------------------------------------------------------ light (nodes/light.js)
NODES.lightsrc = lightSrc;
NODES.lightcast = lightCast;
NODES.shade = shadeNode(lampsOf);
NODES.shadelit = shadeLit(NODES.shade, lampsOf); // (a Shade whose light is read in layers: viewport.js resolveLightLayers)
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
NODES.viewportswitch = viewportSwitch;
NODES.screenao = screenAO;
NODES.viewao = viewAONode;
NODES.viewaoblur = viewAOBlur;
NODES.outline = inkOutline;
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
NODES.meshbake = meshbake; // (hidden: what stands still in a mesh chain, baked by itself, smartbake.js)
NODES.meshfrozen = meshfrozen; // (hidden: the mesh of a frozen node, read from its file, freeze.js)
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
// The quad of a splat on the screen. near: the quad of "blend nearest" (nearest.js), with its row in fw and the depth of
// the disc at each corner in col.x, and no streaks.
export const splatQuad = (c, near = false) => { c.lib('quat'); const blur = !near && blurs(c); return `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${cellOf(c)};
  let ext: vec2f = ${extOf(c)};
  let want: f32 = q.size * ${c.u('scale')};
  var ax: vec3f = q.axes;
  if (ax.x + ax.y + ax.z <= 0.0) { ax = vec3f(1.0); } // a point that is no splat: round
  let sg: vec3f = ax * (0.5 * want);
  let c0: vec3f = qRot(q.spin, vec3f(sg.x, 0.0, 0.0));
  let c1: vec3f = qRot(q.spin, vec3f(0.0, sg.y, 0.0));
  let c2: vec3f = qRot(q.spin, vec3f(0.0, 0.0, sg.z));
  ${near ? '// never thinner than a part of a cell, so a splat seen from its side still covers a cell' : '// the part of the blob on the screen (x, y): never thinner than a part of a cell, so nothing flickers'}
  let blur: f32 = 0.3 * cellsz * cellsz;
  ${blur ? 'var' : 'let'} sa: f32 = c0.x * c0.x + c1.x * c1.x + c2.x * c2.x + blur;
  ${blur ? 'var' : 'let'} sb: f32 = c0.x * c0.y + c1.x * c1.y + c2.x * c2.y;
  ${blur ? 'var' : 'let'} sd: f32 = c0.y * c0.y + c1.y * c1.y + c2.y * c2.y + blur;
${blur ? SPLAT_BLUR(c) : ''}  let mid: f32 = 0.5 * (sa + sd);
  let rad: f32 = sqrt(max(mid * mid - (sa * sd - sb * sb), 0.0));
  let l1: f32 = mid + rad;
  let l2: f32 = max(mid - rad, 0.000001);
  var e1: vec2f = select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), sa >= sd);
  if (abs(sb) > 0.0000001) { e1 = normalize(vec2f(sb, l1 - sa)); }
  let r1: f32 = min(3.0 * sqrt(l1), 4096.0);
  let r2: f32 = min(3.0 * sqrt(l2), 4096.0);
  let off: vec2f = e1 * (corner.x * r1) + vec2f(-e1.y, e1.x) * (corner.y * r2)${blur ? ' + pend * 0.5' : ''};
${near ? near(c) : `  var s: Splat;
  s.pos = vec4f((q.pos.xy + off) / ext, select(0.0, 1.0, want > 0.0 && q.col.a > 0.0), 0.5 - atan(q.pos.z / U.grid.y) * 0.3183099);
  s.col = q.col * ${c.u('gain')}${blur ? ' * thin' : ''};
  s.fw = 1.0 / r1;
  return s;
`}`; };

NODES.lightspread = LIGHT_SPREAD; // (Light Spread and Glow, with their pyramid of grids: nodes/glow.js)
NODES.glow = GLOW;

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
NODES.polydivide = polyDivide; Object.assign(LIBS, POLY_DIVIDE_LIBS); // (faces into rows and columns: polydivide.js)
NODES.branches = branches; // (trees, coral, roots, lightning: cooked, branches.js)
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
NODES.stepago = stepAgo; // a wire into a Transform one step ago, for its speed (stepago.js)
NODES.pointtransform = pointTransform(NODES.transform); // Transform on points, an engine (fronts.js)
NODES.volumerender = volumeRenderNode(lampsOf);
NODES.fog = fogNode(lampsOf);
NODES.fogmap = fogMapNode(lampsOf);
NODES.fogair = fogAir;
// A Wave with mode "simulate" while building (see ripple.js).
NODES.ripple = rippleNode({ params: NODES.wave.params, help: NODES.wave.help, ports: { group: NODES.wave.group, title: NODES.wave.title, in: NODES.wave.in, types: NODES.wave.types } });

// Soft ranges ("soft" on a parameter: the range its field shows and drags over; typing a number outside it makes the
// field grow, and the node keeps that range in node.ranges, as in Houdini) and the help of every input and parameter
// are in the definitions themselves. (Until 30 Dec 2026 two tables here, SOFT and HELP, wrote them in afterwards.)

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
