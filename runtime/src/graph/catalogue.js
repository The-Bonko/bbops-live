// bbops live — the catalogue: everything there is to start from, as one list to search.
//
// It is worked out from the library (describe() in nodes.js) and holds nothing of its own but words: a node, and a
// choice of a node that people look for by its name (the "ridged" of a Noise). So there is no second list to keep
// up. The Tab palette of the studio reads it, and so can a page, a script or an agent:
//
//   const library = describe(), all = catalogue(library);
//   const [hit] = find(all, 'ridged');                     // { id: 'noise.type.ridged', type: 'noise', params: { type: 'ridged' }, ... }
//   const id = addNode(at, hit.type, 40, 80, hit.params);  // edit.js
//
// An entry: { id, kind, type, params, title, name, group, topics, help, also, outs }. kind: 'node', 'choice',
// 'preset' (presets.js), 'example' (a demo, from its metadata: see exampleEntry(), or a graph: startEntry()) or 'recipe'; params: what differs from a new node of that type, or null; topics: what it is for, across
// the shelves; outs: what comes out, by name, with the type of the wire. A list on a page filters on "group",
// "topics" and "kind". search() looks deeper than find(): in the sliders, the choices and the texts as well.

import { SMALL } from './presets.js';

// The choices worth finding by name: { type: { parameter: { word: other words } } }. Only those that say what you
// get, not how it is worked out. A word that says nothing by itself ("on") has a name here.
const KINDS = {
  noise: {
    basis: { value: ['soft blobs'], perlin: ['gradient'], simplex: ['opensimplex'], worley: ['voronoi', 'cells', 'cellular'], gyroid: ['sponge', 'membrane', 'tpms'] },
    type: { ridged: ['ridges', 'veins', 'mountains', 'turbulence'], billow: ['puffy', 'valleys', 'turbulence'] },
    loop: { on: { name: 'loops in time', also: ['looping', 'seamless loop', 'cycle'] } },
  },
  tiles: { layout: { brick: ['wall', 'masonry'], herringbone: ['parquet', 'chevron'], basket: ['basketweave', 'parquet'], windmill: ['pinwheel'], hopscotch: ['pythagorean'], hexagon: ['honeycomb', 'hex'], triangle: ['triangles'], split: ['recursive grid', 'recursive tiles', 'subdivide', 'quadtree', 'mondrian'] } },
  cellular: {
    type: { F1: ['nearest'], F2: ['second nearest'], 'F2 - F1': ['cracks', 'borders', 'edges', 'net', 'craquelure'] },
    metric: { manhattan: ['taxicab', 'diamonds', 'city'], chebyshev: ['chessboard', 'squares', 'blocks'] },
  },
  shape: { shape: { circle: ['disc', 'dot'], box: ['rectangle', 'square'], ring: ['donut'], line: ['stripe'], polygon: ['triangle', 'pentagon', 'hexagon', 'octagon'], star: ['asterisk', 'burst'], cross: ['plus'], gear: ['cog', 'cogwheel', 'machine'] } },
  stripes: { type: { waves: ['ripples', 'wavy lines'], weave: ['cloth', 'fabric', 'basket', 'wicker', 'textile'], truchet: ['loops', 'pipes', 'tubes'], maze: ['labyrinth', 'walls'] } },
  cracks: { type: { craquelure: ['old paint', 'dried mud', 'dry earth'], fracture: ['rock', 'ice'], impact: ['broken glass', 'bullet hole', 'smash', 'spider web'] } },
  lfo: { shape: { sine: [], triangle: [], square: ['pulse'], saw: [], bounce: [], wander: { name: 'wander', also: ['drift', 'random walk', 'meander', 'smooth random', 'wiggle'] } } },
  rampgen: { type: { linear: [], radial: [], angular: ['conic', 'sweep'], square: [], mirrored: [] }, interpolation: { constant: { name: 'palette', also: ['colour per point', 'color per point', 'swatches', 'steps', 'a colour each'] } } },
  blend: { mode: { add: ['plus'], multiply: ['darken'], screen: ['lighten'], max: ['lightest'], subtract: ['minus'], mix: { name: 'mix', also: ['crossfade', 'lerp', 'fade between', 'dissolve'] } } },
  math: { op: { add: ['plus', 'sum'], subtract: ['minus'], multiply: ['times'], divide: [], min: [], max: [], difference: [], power: ['gamma', 'pow', 'exponent'], mod: ['modulo', 'remainder', 'wrap around'] } },
  function: { mode: { abs: ['absolute'], floor: ['round down'], ceil: ['ceiling', 'round up'], fract: ['fraction', 'repeat 0 to 1'], sign: ['plus or minus'], step: ['threshold', 'hard edge'], above: { name: 'compare', also: ['greater than', 'above', 'threshold', 'is bigger'] }, below: { name: 'below', also: ['less than', 'smaller than'] } } },
  remap: { as: { levels: { name: 'levels', also: ['contrast', 'black point', 'white point', 'gamma'] } } },
  convert: { to: { shuffle: { name: 'shuffle', also: ['swizzle', 'channel shuffle', 'swap channels'] } } },
  holdtogether: { as: { shape: { name: 'hold shape', also: ['shape matching', 'rigid', 'keep shape', 'soft body'] } } },
  timefilter: { as: { follow: { name: 'follow', also: ['lag', 'smooth', 'ease toward', 'damp'] }, spring: { name: 'spring', also: ['springy', 'bouncy', 'overshoot'] } } },
  mirror: { mode: { tile: ['repeat'] } },
  polar: { mode: { wrap: [], unwrap: [] } },
  dilate: { mode: { erode: ['shrink', 'thinner'] } },
  pattern: { pattern: { grid: [], hex: ['honeycomb'], circle: [], rings: ['concentric', 'circles in circles'], spiral: [], random: ['scatter'], sphere: ['globe'], helix: ['coil', 'spring'], 'random 3d': ['box'], ball: [] } },
  volumenoise: { noise: { worley: ['voronoi 3d', 'worley 3d', 'cellular 3d'] }, type: { ridged: ['ridges 3d'], billow: ['billow 3d'] } },
  pointnoise: { type: { curl: ['swirl'], turbulent: ['strands'], vortex: ['eddies'], random: ['jitter', 'roughen'] } },
  curvedeform: { type: { wave: [], twist: [], bulge: [] } },
  shape3d: { shape: { sphere: ['ball'], box: ['cube'], capsule: ['pill'], torus: ['donut'], cylinder: ['tube'] } },
};

// Names from other tools, and the node that is that here: [name, tool, type, how]. A maker or an agent who comes from
// Cinema 4D, After Effects, TouchDesigner or Houdini asks for these. catalogue() gives their names to the node as
// words of its own, and elsewhere() says what it is here. A type the library does not have is left out.
export const ELSEWHERE = [
  ['Plain Effector', 'Cinema 4D', 'effector', 'a Point Effector, or a Falloff in the "drive" of a Point Style: it moves, turns, sizes and colours at once'],
  ['Transform Effector', 'Cinema 4D', 'effector', 'a Point Effector, or a Falloff in the "drive" of a Point Style'],
  ['Random Effector', 'Cinema 4D', 'pointattribute', 'a Point Attribute with "from: random" and a seed; a Point Style reads it by its name'],
  ['Random per Instance', 'Cinema 4D', 'pointattribute', 'a Point Attribute with "from: random" and a seed, or a Point Value with "by: random" in a stamp'],
  ['Step Effector', 'Cinema 4D', 'stagger', 'a Stagger: every point its own moment, one after another'],
  ['Delay Effector', 'Cinema 4D', 'pointdelay', 'a Point Delay: each point as it was a moment before, or on a spring'],
  ['Cloner', 'Cinema 4D', 'shapecloner', 'a Shape Cloner, or any picture on points with a Render Points'],
  ['MoText', 'Cinema 4D', 'text', 'a Text: its letters come out as points'],
  ['Inheritance Effector', 'Cinema 4D', 'pointblend', 'a Point Blend: from one set of points to another, point by point'],
  ['Formula Effector', 'Cinema 4D', 'pointcode', 'a Point Code, a line of your own per point'],
  ['Text Animator', 'After Effects', 'stagger', 'a Stagger for the timing and a Point Style for what it does with each letter'],
  ['Range Selector', 'After Effects', 'stagger', 'a Stagger: "order", "overlap" and "ease" are the start, end and shape of the range'],
  ['Wiggly Selector', 'After Effects', 'pointnoise', 'a Point Noise on the letters, or a Point Attribute with "from: random"'],
  ['Expression Selector', 'After Effects', 'pointcode', 'a Point Code, or a Math with "op: expression"'],
  ['Repeater', 'After Effects', 'curveduplicate', 'a Curve Duplicate for shapes, a Shape Cloner for pictures'],
  ['Trim Paths', 'After Effects', 'curvetrim', 'a Curve Trim'],
  ['Slider Control', 'After Effects', 'value', 'a Value, or a slider of the node itself with a wire into it'],
  ['valueAtTime', 'After Effects', 'pointdelay', 'a delay on the wire ("delay" in seconds), or a Point Delay for each letter later than the one before'],
  ['Echo', 'After Effects', 'pointtrail', 'a Point Trail for points, a Trail for pictures'],
  ['Lag CHOP', 'TouchDesigner', 'timefilter', 'a Time Filter on follow'],
  ['Filter CHOP', 'TouchDesigner', 'timefilter', 'a Time Filter on follow or spring'],
  ['Info CHOP', 'TouchDesigner', 'position', 'a Position: its width, height and aspect'],
  ['Math CHOP', 'TouchDesigner', 'math', 'a Math, or a Remap to bring a range to another'],
  ['Mouse In CHOP', 'TouchDesigner', 'pointer', 'a Pointer'],
  ['LFO CHOP', 'TouchDesigner', 'lfo', 'an Oscillator'],
  ['Speed CHOP', 'TouchDesigner', 'accumulate', 'an Accumulate'],
  ['Trail SOP', 'TouchDesigner', 'pointtrail', 'a Point Trail'],
  ['Copy SOP', 'TouchDesigner', 'shapecloner', 'a Shape Cloner'],
  ['Feedback TOP', 'TouchDesigner', 'trail', 'a Trail, or a Block Begin and End for a loop of your own'],
  ['Ramp TOP', 'TouchDesigner', 'rampgen', 'a Ramp'],
  ['Level TOP', 'TouchDesigner', 'remap', 'a Remap on levels'],
  ['Attribute Wrangle', 'Houdini', 'pointcode', 'a Point Code'],
  ['Attribute Randomize', 'Houdini', 'pointattribute', 'a Point Attribute with "from: random"'],
  ['Copy to Points', 'Houdini', 'copytopoints', 'Copy to Points itself: a mesh on every point (for shapes on the canvas: a Shape Cloner)'],
  ['Turbulent Displace', 'After Effects', 'warp', 'a Warp with a Noise in "by" (the recipe "Text that wobbles")'],
  ['Displace TOP', 'TouchDesigner', 'warp', 'a Warp'],
  ['Bound', 'Houdini', 'pointmeasure', 'a Point Measure: the middle, the size and the corners of the points'],
  ['Fit Range', 'Houdini', 'remap', 'a Remap'],
  ['Modulo', 'Houdini', 'math', 'a Math with "op: mod", or a Point Attribute with "from: every" for every n-th point'],
  ['Height Blend', 'Substance Designer', 'blend', 'a Blend on "height": "offset" and "contrast", and "which" for the mask of the colours'],
  ['Slope Blur', 'Substance Designer', 'vectorblur', 'a Slope of a second map into the "flow" of a Vector Blur (the recipe "Slope blur")'],
  ['Histogram Scan', 'Substance Designer', 'remap', 'a Remap on levels: "low" and "high" close together cut at one height; a Compare for a hard cut'],
  ['Histogram Range', 'Substance Designer', 'remap', 'a Remap on range: "to low" and "to high"'],
  ['Auto Levels', 'Substance Designer', 'remap', 'a Remap on levels with "ends: auto"'],
  ['Tile Generator', 'Substance Designer', 'tiles', 'a Tile Pattern for the layouts, a Shape Cloner to put a shape of your own on every place'],
  ['Tile Sampler', 'Substance Designer', 'shapecloner', 'a Shape Cloner on a Point Pattern, or a picture on points with a Render Points'],
  ['Shape Splatter', 'Substance Designer', 'shapecloner', 'a Shape Cloner on a Scatter'],
  ['Splatter Circular', 'Substance Designer', 'shapecloner', 'a Shape Cloner on a ring of a Point Pattern, or a Polar on a picture'],
  ['Directional Warp', 'Substance Designer', 'warp', 'a Warp with a Slope, or a Vector of one direction, in "by"'],
  ['Non-uniform Blur', 'Substance Designer', 'blur', 'a Blur with a field wired into "radius" (per pixel)'],
  ['Flood Fill', 'Substance Designer', 'floodfill', 'a Flood Fill: the islands of any mask, with "cells" for a Cell Transform or a Cell Stagger per island'],
  ['Flood Fill to Random Grayscale', 'Substance Designer', 'floodfill', 'the output "id" of a Flood Fill (of a pattern: its own "id")'],
  ['Flood Fill to Random Color', 'Substance Designer', 'floodfill', 'the output "out" of a Flood Fill'],
  ['Flood Fill to Gradient', 'Substance Designer', 'floodfill', 'the output "gradient" of a Flood Fill, with "angle" and "vary"'],
  ['Flood Fill to BBox Size', 'Substance Designer', 'floodfill', 'the output "size" of a Flood Fill'],
  ['Flood Fill Mapper', 'Substance Designer', 'floodfill', 'the "cells" of a Flood Fill into a Cell Transform with "picture: in every cell"'],
  ['Curvature', 'Substance Designer', 'heighttonormal', 'the output "edges" of a Height to Normal; of a solid, Surface Masks'],
  ['Ambient Occlusion', 'Substance Designer', 'heighttonormal', 'the output "cavities" of a Height to Normal; of a solid, Surface Masks'],
  ['Gradient Map', 'Substance Designer', 'ramp', 'a Colour ramp'],
  ['Normal Combine', 'Substance Designer', 'blend', 'a Blend on "normals": b, a normal of fine bumps, laid over the normal a'],
  ['Make It Tile', 'Substance Designer', 'transform', 'a Transform with "edges: seamless": the picture fades into itself along the seams, so it repeats'],
  ['Make It Tile Patch', 'Substance Designer', 'transform', 'a Transform with "edges: seamless"'],
  ['Safe Transform', 'Substance Designer', 'transform', 'a Transform with "edges: wrap": what goes out at one side comes in at the other'],
  ['Tile Offset', 'Substance Designer', 'transform', 'a Transform with "edges: wrap", moved by x and y'],
  ['Distance', 'Substance Designer', 'monosdf', 'a Mono to SDF for the distance; its output "colour" carries the colours wired into "colour" out from the shape'],
  ['Highpass', 'Substance Designer', 'sharpen', 'a Sharpen, or a Math that subtracts a Blur from the picture'],
  ['Edge TOP', 'TouchDesigner', 'edge', 'an Edge Detect'],
  ['Emboss TOP', 'TouchDesigner', 'heighttonormal', 'a Height to Normal, or a Light Cast to light the relief'],
  ['Normal Map TOP', 'TouchDesigner', 'heighttonormal', 'a Height to Normal'],
  ['Threshold TOP', 'TouchDesigner', 'compare', 'a Compare'],
  ['Lookup TOP', 'TouchDesigner', 'ramp', 'a Colour ramp'],
  ['Composite TOP', 'TouchDesigner', 'blend', 'a Blend'],
  ['Equalize', 'Houdini', 'remap', 'a Remap on levels with "ends: auto": the darkest and the brightest become 0 and 1'],
  ['Normalize', 'Houdini', 'remap', 'a Remap on levels with "ends: auto"'],
];
// What a question means in another tool: [{ name, tool, type, how }], best first. Only a whole name, or most of it, counts.
// A name of another tool is a word of its own, so only that word or its plural counts, not a word that begins alike:
// "bounce" is not Houdini's "Bound". Small words of a name ("to" in "Copy to Points") count as little as in the question.
const sameName = (a, w) => a === w || a === w + 's' || a === w + 'es' || w === a + 's' || w === a + 'es';
export function elsewhere(question, library) {
  const asked = wordsOf(question).filter((w) => !STOP.has(w));
  if (!asked.length) return [];
  return ELSEWHERE.filter(([, , type]) => library[type] && !library[type].hidden).map(([name, tool, type, how]) => {
    const all = wordsOf(name).filter((w) => !STOP.has(w)), own = all.filter((w) => !['chop', 'sop', 'top'].includes(w)); // (the family of a TouchDesigner node may be left out)
    const hit = own.filter((w) => asked.some((a) => sameName(a, w))).length;
    const whole = all.every((w) => asked.some((a) => sameName(a, w))); // every word of the name, the family as well
    return { name, tool, type, how, whole, n: own.length && hit === own.length ? hit + (whole ? 1 : 0) : 0 };
  }).filter((x) => x.n).sort((a, b) => b.n - a.n);
}

// What you want to make, across the shelves: { topic: types }. A new node gets a place here when you would look for it
// there. A type an older library does not know is skipped.
export const TOPICS = {
  Text: ['text', 'trace', 'piecepoints', 'stagger', 'pointdelay', 'phases', 'cues', 'pointmeasure', 'pointsort', 'pointmatch', 'pointarrange', 'pointblend', 'textoncurve', 'followcurve', 'gridroute', 'balloon', 'hangingletters', 'letterwalk', 'letterswap', 'pointstyle', 'rendertype', 'extrude', 'edgepoints'],
  Layout: ['layout', 'menu', 'text', 'page', 'pointmeasure', 'position', 'canvas', 'box', 'stylemode', 'shape', 'image', 'filmin', 'camerain', 'comp', 'scenes', 'crop'],
  Noise: ['noise', 'cellular', 'warp', 'lfo', 'pointnoise', 'curvedeform', 'cloud'],
  Patterns: ['checkerboard', 'stripes', 'tiles', 'cellular', 'cracks', 'growth', 'stagger', 'celltransform', 'cellpoints', 'rendercells', 'pattern', 'circlepack', 'shapecloner', 'pointvalue', 'mirror', 'polar', 'curveduplicate'],
  Motion: ['time', 'lfo', 'envelope', 'keys', 'modulate', 'conductor', 'stagger', 'pointdelay', 'phases', 'shapecloner', 'pointvalue', 'celltransform', 'timefilter', 'drag', 'accumulate', 'scenes', 'director', 'blendspace', 'comp', 'pointblend', 'followcurve', 'gridroute', 'letterwalk', 'curvemorph', 'curvetrim', 'trail', 'pointtrail', 'holdtogether', 'hair', 'hangingletters', 'cloth', 'balloon'],
  Particles: ['pattern', 'scatter', 'pointmerge', 'cachein', 'edgepoints', 'cellpoints', 'rendercells', 'pointsbegin', 'pointsend', 'pointforce', 'surfacewalk', 'pointflow', 'pointcollide', 'pointrelax', 'circlepack', 'pointtarget', 'pointrelease', 'pointkill', 'pointnoise', 'strands', 'piecepoints', 'holdtogether', 'pointgrab', 'pointtrail', 'brush', 'effector', 'pointstyle', 'pointvalue', 'falloff', 'pointsort', 'pointmatch', 'pointcode', 'renderpoints', 'renderlines', 'rendersheet', 'litpoints', 'sandplate', 'hair'],
  'Water and smoke': ['smoke', 'wave', 'watersurface', 'wetpaint', 'livingpaint', 'inkdrop', 'inkcomb', 'colorregions', 'pressure', 'fluidsurface', 'fluid3d', 'surfacesmooth', 'cloud', 'smoke3d', 'volumedetail', 'volumerender', 'pointstovolume', 'pointflow'],
  Dynamics: ['cachein', 'pointsbegin', 'pointsend', 'pointforce', 'pointrelax', 'pointneighbours', 'pointcollide', 'pointtarget', 'pointgrab', 'pointrelease', 'links', 'holdtogether', 'letterpoints', 'piecepoints', 'linklines', 'renderlines', 'renderpoints', 'rendertype', 'cellpoints', 'rendercells', 'swatchgraph', 'fallingboxes'],
  Cloth: ['cloth', 'balloon', 'holdtogether', 'shapesheet', 'rendersheet', 'pointgrab', 'pointforce', 'pattern', 'shade'],
  'Hair and lines': ['hair', 'strands', 'piecepoints', 'holdtogether', 'pointtrail', 'brush', 'renderlines', 'hangingletters', 'pointstocurves', 'curvestopoints', 'route', 'shade'],
  '3D': ['pattern', 'timevolume', 'cameraview', 'cameramix', 'panorama', 'renderpoints', 'rendersheet', 'shapesheet', 'cloth', 'balloon', 'depthtopoints', 'splatin', 'cachein', 'screento3d', 'fluidsurface', 'fluid3d', 'shape3d', 'volumecode', 'meshin', 'extrude', 'cloud', 'smoke3d', 'volumedetail', 'volumecombine', 'volumerepeat', 'grow', 'volumedisplace', 'volumedeform', 'volumeblur', 'volumemeasure', 'volumeadvect', 'volumelookup', 'volumedistance', 'volumetrail', 'volumeslice', 'volumesurface', 'volumerender', 'cache', 'pointstovolume', 'depthcomposite', 'shade', 'fog', 'surface', 'map', 'surfacemasks', 'surfacefilter', 'surfaceflow', 'weathering', 'studiolook', 'lightsrc'],
  Light: ['light', 'lightsrc', 'lightgather', 'lightcast', 'shade', 'litpoints', 'surface', 'map', 'surfacemasks', 'surfaceflow', 'surfacefilter', 'heighttonormal', 'panorama', 'studiolight', 'lightspread', 'glow', 'volumerender', 'fog'],
  'Film and camera': ['filmfinish', 'image', 'filmin', 'camerain', 'pointtracker', 'blobtracker', 'trackedlabels', 'opticalflow', 'edgeflow', 'vectorblur', 'cameramotion', 'cornerpin', 'handtracker', 'facetracker', 'bodytracker', 'livedepth', 'depthtonormal', 'depthtopoints', 'depthoffield', 'hsv', 'contrast'],
  'Charts and icons': ['table', 'barchart', 'linechart', 'ringchart', 'svgin', 'lottiein', 'curvestyle', 'transform', 'curveduplicate', 'curvetrim', 'curvemorph', 'curvehit', 'pointstocurves', 'rasterize', 'text', 'comp', 'director'],
  Stylize: ['filmfinish', 'pixelsort', 'pixelstretch', 'sharpedge', 'colorregions', 'dropshadow', 'ascii', 'halftone', 'dither', 'wetglass', 'holo', 'quantize', 'contourlines', 'timefield', 'timevolume', 'glow', 'blur', 'vectorblur'],
  Recipes: ['swatchgraph', 'fallingboxes', 'weathering', 'studiolook', 'goop', 'volumetrail', 'grow', 'letterwalk', 'audiohub', 'barchart', 'linechart', 'ringchart', 'litpoints', 'sandplate', 'hair', 'hangingletters', 'cloth', 'balloon', 'trackedlabels', 'shapecloner', 'livingpaint', 'lens', 'dropshadow'], // nodes made of other nodes (recipes.js)
  Interaction: ['pointer', 'idlepointer', 'drag', 'watersurface', 'inkdrop', 'inkcomb', 'lens', 'menu', 'elastic', 'brush', 'livingpaint', 'curvehit', 'screento3d', 'pointgrab', 'cloth', 'handtracker', 'facetracker', 'bodytracker', 'blobtracker', 'opticalflow', 'key', 'scroll', 'audioin', 'band', 'onset', 'beat', 'sections', 'notes', 'spectrum', 'audiohub', 'button', 'pointbuttons', 'toggle', 'counter', 'hold', 'timefilter', 'envelope', 'pagein', 'midiin', 'mididevice', 'eventout', 'pagerole', 'page'],
};

// A demo in the catalogue (the agreement in DEMO_METADATA.md): it is not a node, so it has type 'example' and no
// params. Its own fields: level (Basics, Techniques or Showcases), controls (nodeID.parameter, the first is the
// first to try), inputs and outputs (nodeID.port (wire type)), suggest (when to offer it) and reuse (how to take
// the idea into your own graph). Its words (keywords, questions, old ids) are all in "also".
// A node may name its topics itself, in its definition: topics: ['Patterns', 'Particles>cellpoints']. A plain name puts it
// at the end of that topic, "Topic>type" right after that type. So a new node does not have to touch the lists above,
// which every branch changes on the same lines. Called by catalogue() and by whoever makes start entries from a library.
export function declareTopics(library) {
  for (const [type, d] of Object.entries(library || {})) for (const said of d.topics || []) {
    const [topic, behind] = String(said).split('>'), list = Object.hasOwn(TOPICS, topic) ? TOPICS[topic] : null;
    if (!list || list.includes(type)) continue;
    const i = behind ? list.indexOf(behind) : -1;
    if (i >= 0) list.splice(i + 1, 0, type); else list.push(type);
  }
}
export const LEVELS = ['Basics', 'Techniques', 'Showcases'];
export const WIRE_TYPES = ['mono', 'vector', 'color', 'value', 'points', 'camera', 'light', 'curves', 'volume', 'surface', 'cells', 'audio'];
export function exampleEntry(m) {
  const list = (x) => (Array.isArray(x) ? x.map(String) : []);
  return {
    id: String(m.id), kind: 'example', type: 'example', params: null, title: m.title, name: m.title, group: 'Example', level: m.category,
    topics: list(m.topics).filter((t) => Object.hasOwn(TOPICS, t)), help: m.learningGoal || '', also: [...list(m.keywords), ...list(m.queries), ...list(m.aliases)], outs: {},
    controls: list(m.controls), inputs: list(m.inputs), outputs: list(m.outputs), suggest: m.suggestWhen || '', reuse: m.reuse || '',
  };
}
// What is wrong with the metadata of demos, as sentences; empty when it is all right.
export function exampleProblems(list) {
  const bad = [], seen = new Set();
  for (const m of list) {
    const at = `example "${m.id}"`;
    if (!m.id || seen.has(m.id)) bad.push(`${at}: no id, or the same id twice`); seen.add(m.id);
    if (!m.title) bad.push(`${at}: no title`);
    if (!LEVELS.includes(m.category)) bad.push(`${at}: category is one of ${LEVELS.join(', ')}`);
    if (!Array.isArray(m.topics) || !m.topics.length) bad.push(`${at}: topics is required`);
    else for (const t of m.topics) if (!Object.hasOwn(TOPICS, t)) bad.push(`${at}: "${t}" is not a topic`);
    if (!m.learningGoal) bad.push(`${at}: no learningGoal`);
    if ((m.queries || []).length > 3) bad.push(`${at}: at most 3 queries`);
    for (const c of m.controls || []) if (!/^[\w-]+\.[\w ]+$/.test(c)) bad.push(`${at}: control "${c}" is not nodeID.parameter`);
    for (const c of [...(m.inputs || []), ...(m.outputs || [])]) { const t = /\(([a-z]+)\)\s*$/.exec(c)?.[1]; if (!/^[\w-]+\.[\w ]+ \(/.test(c) || !WIRE_TYPES.includes(t)) bad.push(`${at}: port "${c}" is not nodeID.port (wire type)`); }
  }
  return bad;
}

// Something whole to begin from, a recipe or an example, as an entry: id 'recipe/…' or 'example/…', and "chain" with its
// nodes and wires, to place in a graph (chain.js) or to write to a file. Its topics come from the nodes in it: the one or
// two that say most about it, and Interaction whenever it listens to somebody. comps: it shows comps of its own project,
// so it is a file to open and no chain to place. Made in studio/recipes.js: starts().
const LISTENS = ['pointer', 'drag', 'menu', 'button', 'pointbuttons', 'key', 'scroll', 'handtracker', 'facetracker', 'bodytracker', 'blobtracker'];
export function startEntry({ id, kind, chain, words = '', format, comps = false }) {
  const types = [...new Set(Object.values(chain.nodes).map((n) => n.type))], many = (t) => Object.values(TOPICS).filter((l) => l.includes(t)).length;
  const says = Object.entries(TOPICS).filter(([name]) => name !== 'Recipes' && name !== 'Interaction' && (name !== 'Layout' || types.includes('layout'))).map(([name, list]) => [name, types.reduce((sum, t) => sum + (list.includes(t) ? 1 / many(t) : 0), 0)]).filter(([, n]) => n >= 0.5).sort((a, b) => b[1] - a[1]);
  return { id, kind, type: kind, params: null, title: chain.title, name: chain.title, group: kind === 'recipe' ? 'Recipe' : 'Example', topics: [...says.slice(0, 2).map(([name]) => name), ...(types.some((t) => LISTENS.includes(t)) ? ['Interaction'] : [])],
    help: chain.why || '', also: words.split('|').map((s) => s.trim()).filter(Boolean), outs: {}, chain, types, comps, ...(format ? { format } : null) };
}

// The whole list. library: describe(), or a part of it. examples: the metadata of the demos, when they are in.
// starts: recipes and examples to begin from (startEntry), when they are to be found here too.
export function catalogue(library, examples = [], starts = []) {
  const nodes = [], choices = [], presets = [], own = (o, k) => (Object.hasOwn(o, k) ? o[k] : []);
  declareTopics(library);
  for (const [type, d] of Object.entries(library)) {
    if (d.hidden) continue;
    const base = { type, group: d.group, topics: Object.keys(TOPICS).filter((t) => TOPICS[t].includes(type)), outs: d.outs || {} };
    nodes.push({ ...base, id: type, kind: 'node', params: null, title: d.title, name: d.title, help: d.help || '', also: [...(d.also || []), ...ELSEWHERE.filter((x) => x[2] === type).map((x) => x[0])] });
    for (const [k, words] of Object.entries(own(KINDS, type))) for (const [v, w] of Object.entries(words)) {
      if (d.params?.[k]?.choice?.includes(v)) choices.push({ ...base, id: `${type}.${k}.${v}`, kind: 'choice', params: { [k]: v }, title: `${d.title}: ${w.name || v}`, name: w.name || v, help: d.params[k].help || '', also: [w.name || v, ...(w.also || w)] });
    }
    // The presets of a large node come from the library, the small ones from presets.js.
    for (const s of [...(d.presets || []), ...own(SMALL, type)]) presets.push({ ...base, id: `${type}/${s.name}`, kind: 'preset', params: structuredClone(s.params), title: `${d.title}: ${s.name}`, name: s.name, help: s.help || '', also: [s.name] });
  }
  return [...nodes, ...choices, ...presets, ...examples.map(exampleEntry), ...starts];
}

const split = (s) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// The words of a sentence without their accents, and those that say nothing by themselves.
export const wordsOf = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const STOP = new Set(('up a an the that which this it is are be my your our me i we you make makes made making want would like something some thing things of in on to with and or for from as at by into can could please do does let one who what how when').split(' '));
// Are two words the same, but for their ending? (letters, letter; follows, follow)
export function alike(a, b) {
  if (a === b) return 1;
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n >= 4 && n >= Math.min(a.length, b.length) - 1 && Math.max(a.length, b.length) - n <= 3 ? 0.9 : 0;
}
// Is b one slip of the pen away from a: a letter too many, too few, another one, or two that changed places?
function slip(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
const starts = (texts, word) => texts.some((s) => split(s).some((w) => w.startsWith(word)));
const slips = (texts, word) => word.length > 3 && texts.some((s) => split(s).some((w) => w.length > 3 && slip(word, w)));

// How well an entry answers: 0 is best, Infinity is not at all. Every word has to fit, and a choice needs one of its
// own: "noise" gives the nodes, "noise ridged" and "ridged" the choice.
function rank(e, words, whole, loose) {
  if (e.chain) {
    // Asked for in a sentence: the small words do not count, and a word may end another way. After the nodes.
    const asked = words.filter((w) => !STOP.has(w)), has = wordsOf(`${e.title} ${e.also.join(' ')}`);
    return asked.length && asked.every((w) => has.some((h) => h.startsWith(w) || alike(w, h))) ? 4 : Infinity;
  }
  const hit = (test) => words.map((w) => test(w));
  if (e.kind === 'node' || e.kind === 'example') {
    if (e.title.toLowerCase().startsWith(whole)) return 0;
    const all = [e.title, e.type, e.group, ...e.also];
    // A name that is the question itself goes before one that only holds it ("tree": Branches' "Tree", not "Quadtree").
    if (e.also.some((s) => s.toLowerCase() === whole)) return 0.5;
    if (all.some((s) => s.toLowerCase().includes(whole)) || words.length && hit((w) => all.some((s) => s.toLowerCase().includes(w))).every(Boolean)) return 1;
    return loose && words.length && hit((w) => slips([e.title, ...e.also], w)).every(Boolean) ? 1 : Infinity;
  }
  const own = hit((w) => w.length > 1 && starts(e.also, w) || loose && slips(e.also, w)), about = hit((w) => starts([e.title, e.group], w));
  return own.some(Boolean) && own.every((x, i) => x || about[i]) ? (e.kind === 'preset' ? 3 : 2) : Infinity;
}

// What answers a question, best first: nodes by their title, then by their other words, then the choices, then the
// presets. Only when nothing fits is a slip of the pen forgiven.
export function find(entries, question) {
  const whole = question.trim().toLowerCase(), words = split(whole);
  if (!whole) return [];
  for (const loose of [false, true]) {
    const hits = entries.map((e) => [rank(e, words, whole, loose), e]).filter(([r]) => r < Infinity).sort((a, b) => a[0] - b[0]);
    if (hits.length) return hits.map(([, e]) => e);
  }
  return [];
}

// Where in a node the words of a question are, when its name does not answer it: { rank, why } or null.
function inside(e, d, words) {
  const about = [e.title, e.group, ...e.also], hits = [];
  for (const w of words) {
    const test = (texts) => starts(texts, w);
    if (test(about)) continue;
    const topic = e.topics.find((t) => test([t]));
    if (topic) { hits.push([0, `for ${topic}`]); continue; }
    if (w.length < 2) return null;
    const params = e.kind === 'node' ? Object.entries(d.params || {}).filter(([, p]) => !p.hidden) : [], name = ([k, p]) => p.label || k;
    const slider = params.find(([k, p]) => test([k, p.label || '']));
    if (slider) { hits.push([1, `has ${name(slider)}`]); continue; }
    const choice = params.map((x) => [x, (x[1].choice || []).find((c) => test([String(c)]))]).find(([, c]) => c !== undefined);
    if (choice) { hits.push([2, `${name(choice[0])}: ${choice[1]}`]); continue; }
    if (w.length < 3) return null;
    if (test([e.help])) { hits.push([3, 'in its description']); continue; }
    const told = params.find(([, p]) => test([p.help || '']));
    if (told) { hits.push([4, `about ${name(told)}`]); continue; }
    const port = e.kind === 'node' && (d.in || []).find((i) => test([i.name, i.label || '', i.help || '']));
    if (!port) return null;
    hits.push([4, `input ${port.label || port.name}`]);
  }
  return hits.length ? hits.sort((a, b) => b[0] - a[0]).map(([rank, why]) => ({ rank, why }))[0] : null;
}

// The deep search: first what find() gives, then the nodes that have the words in a topic, a slider, a choice or a
// text. Gives [{ entry, why }], with "why" empty for a direct answer. entries: (a part of) catalogue(library).
export function search(entries, library, question) {
  const whole = question.trim().toLowerCase(), words = split(whole);
  if (!words.length) return [];
  const direct = entries.map((e) => [rank(e, words, whole, false), e]).filter(([r]) => r < Infinity).sort((a, b) => a[0] - b[0]).map(([, entry]) => ({ entry, why: '' }));
  const got = new Set(direct.map((h) => h.entry));
  const deeper = entries.filter((e) => !got.has(e) && !e.chain && e.kind !== 'choice').map((entry) => ({ entry, at: inside(entry, library[entry.type] || {}, words) })).filter((h) => h.at)
    .sort((a, b) => a.at.rank - b.at.rank).map(({ entry, at }) => ({ entry, why: at.why }));
  return direct.length || deeper.length ? [...direct, ...deeper] : find(entries, question).map((entry) => ({ entry, why: '' }));
}
