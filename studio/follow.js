// bbops live studio: which nodes logically come after a node.
//
// The palette (Tab) shows these on top when a node is selected, or when a wire
// is dropped on nothing. AFTER names the usual next steps of a node, the most
// usual first; KIND does the same for what comes out of it, for every node that
// is not in AFTER and to fill up a short list. What comes before an input is
// read from the same lists, the other way round. A name the library does not
// know (an older runtime) is simply skipped, so a new node only needs a line
// here when it deserves a place.
//
// Before these lists comes what the examples and recipes do (learn(), at the end): counted, not guessed, and shown
// with the share of the graphs it is in. The lists here fill up what the counting does not know.

const AFTER = {
  shape: ['math', 'blur', 'distance', 'lightspread', 'rampgen', 'transform', 'sdfblend'],
  text: ['blur', 'lightspread', 'glow', 'edgepoints', 'scatter', 'math', 'distance'],
  image: ['hsv', 'contrast', 'livedepth', 'blur', 'blend', 'edge', 'transform'],
  filmin: ['pointtracker', 'blobtracker', 'opticalflow', 'hsv', 'contrast', 'livedepth', 'edge', 'edgepoints', 'trail', 'blend'], camerain: ['handtracker', 'facetracker', 'blobtracker', 'opticalflow', 'pointtracker', 'hsv', 'contrast', 'livedepth', 'edge', 'edgepoints', 'trail', 'blend'],
  pointtracker: ['renderpoints', 'cornerpin', 'transform', 'shape', 'curveduplicate', 'rendertype'], blobtracker: ['trackedlabels', 'text', 'curveduplicate', 'renderpoints', 'pointfield'], opticalflow: ['trail', 'smoke', 'pointflow', 'timefilter', 'vectorblur', 'blend'], cameramotion: ['vectorblur', 'smoke', 'pointflow'], vectorblur: ['output', 'glow', 'blend'],
  handtracker: ['renderlines', 'renderpoints', 'shape', 'toggle', 'pointsbegin'], facetracker: ['renderlines', 'renderpoints', 'shape', 'timefilter', 'pointsbegin'], bodytracker: ['renderlines', 'blend', 'smoke', 'trace', 'renderpoints'],
  map: ['surface', 'shade', 'rampgen', 'contrast', 'remap'], panorama: ['shade', 'blend', 'blur'], screento3d: ['lightsrc', 'shape3d', 'pointforce', 'pointtarget', 'map'], studiolight: ['shade', 'panorama', 'fluidsurface', 'transform'], livedepth: ['depthtonormal', 'depthtopoints', 'depthoffield', 'rampgen', 'math'], depthtonormal: ['shade', 'surface'], heighttonormal: ['shade', 'surface', 'lightcast'], depthtopoints: ['renderpoints', 'effector', 'pointsbegin', 'pointstyle'], depthoffield: ['output', 'glow', 'hsv'],
  ascii: ['blend', 'blur', 'remap', 'glow'], wetglass: ['glow', 'remap', 'blend'], holo: ['glow', 'blend', 'output'], timevolume: ['volumesurface', 'volumerender', 'volumeslice'], halftone: ['blend', 'remap', 'blur', 'transform'], dither: ['blend', 'quantize', 'blur', 'transform'],
  timefield: ['blend', 'blur', 'remap', 'glow'],
  contourlines: ['rampgen', 'blend', 'blur', 'falloff'],
  surfacemasks: ['math', 'remap', 'blend', 'rampgen'],
  surfacefilter: ['volumesurface', 'surfaceflow', 'cache'], surfaceflow: ['volumesurface', 'surfacefilter', 'cache'], surfacewalk: ['pointsend', 'pointstyle', 'pointstovolume'],
  noise: ['rampgen', 'slope', 'contrast', 'math', 'warp', 'edgepoints', 'map', 'heighttonormal'],
  cellular: ['rampgen', 'contrast', 'math', 'edge'],
  checkerboard: ['transform', 'warp', 'blend', 'rampgen'], stripes: ['rampgen', 'celltransform', 'transform', 'warp', 'blend'], tiles: ['celltransform', 'stagger', 'cellpoints', 'transform', 'warp', 'blend', 'rampgen', 'map'], cellstagger: ['celltransform', 'rampgen', 'math'], celltransform: ['output', 'shade', 'blend', 'glow'],
  rampgen: ['blend', 'light', 'math', 'hsv'],
  colour: ['math', 'hsv', 'blend', 'lightcast'],
  time: ['noise', 'math', 'remap'], lfo: ['timefilter', 'remap', 'math'], wander: ['shape', 'math'], modulate: ['math', 'remap', 'timefilter'], keys: ['math', 'remap', 'timefilter'], accumulate: ['math', 'remap', 'envelope'],
  distance: ['wave', 'route', 'falloff', 'rampgen', 'sdfadjust'], monosdf: ['sdfadjust', 'falloff', 'sdfblend', 'rampgen'],
  sdfadjust: ['falloff', 'sdfblend', 'rampgen', 'math'], sdfblend: ['sdfadjust', 'falloff', 'rampgen'],
  trace: ['textoncurve', 'curvestyle', 'curvetrim', 'curveresample', 'rasterize'],
  cues: ['text', 'stagger', 'pointstyle', 'scenes'],
  edgeflow: ['vectorblur', 'pointflow', 'warp', 'trail'],
  wave: ['math', 'rampgen'], slope: ['trail', 'warp', 'pointflow', 'pointforce'],
  blur: ['math', 'contrast', 'lightcast', 'blend', 'rampgen'], edge: ['blur', 'glow', 'edgepoints', 'math'],
  blend: ['output', 'glow', 'lightspread', 'hsv'], mix: ['output', 'glow', 'hsv'],
  light: ['output', 'blend', 'glow'], lightspread: ['output', 'blend', 'glow'], glow: ['output', 'blend', 'hsv'], lightcast: ['output', 'glow', 'hsv'],
  lightsrc: ['lightcast', 'shade', 'lightsrc'], lightgather: ['shade', 'volumerender', 'fog'],
  blockbegin: ['transform', 'blur', 'warp', 'math'], blockend: ['output', 'rampgen', 'light'], trail: ['math', 'rampgen', 'blend'], smoke: ['math', 'rampgen', 'lightspread', 'glow'],
  button: ['timefilter', 'toggle', 'counter', 'envelope'], toggle: ['timefilter'], follow: ['math', 'remap'],
  counter: ['eventout', 'timefilter', 'scenes'], pagein: ['scenes', 'timefilter', 'math'], midiin: ['math', 'timefilter', 'remap'], mididevice: ['math', 'timefilter', 'remap'], scenes: ['output', 'blend', 'glow'], pointer: ['shape', 'math', 'lightsrc', 'screento3d'], sound: ['timefilter', 'math', 'remap'], audiohub: ['math', 'remap', 'shape'],
  pattern: ['pointsbegin', 'effector', 'renderpoints', 'pointstyle', 'stagger', 'pointattribute', 'pointsmooth', 'pointnoise'],
  cracks: ['celltransform', 'stagger', 'cellpoints', 'rampgen', 'blend', 'blend', 'warp'],
  cellpoints: ['pointsbegin', 'rendercells', 'renderpoints', 'effector', 'pointstyle'],
  edgepoints: ['renderpoints', 'pointnoise', 'effector', 'pointsbegin', 'pointstyle'], scatter: ['renderpoints', 'pointnoise', 'effector', 'pointsbegin', 'pointnormal', 'pointstyle'],
  strands: ['renderlines', 'pointsbegin', 'pointstyle', 'pointnoise'], holdtogether: ['pointsend'], pointtrail: ['renderlines', 'pointstyle', 'pointnoise'], hair: ['output', 'glow', 'depthoffield'], hangingletters: ['output', 'glow', 'blend'], pointgrab: ['holdtogether', 'pointcollide', 'pointsend'], pointrelax: ['pointcollide', 'pointsend', 'renderpoints'], circlepack: ['renderpoints', 'pointstyle', 'pointstocurves'], rendersheet: ['shade', 'output', 'surface', 'depthoffield'], cloth: ['output', 'depthoffield', 'glow'], balloon: ['output', 'depthoffield', 'glow'], shapesheet: ['pointsbegin', 'rendersheet', 'pointnoise'],
  route: ['renderlines', 'renderpoints', 'pointstyle', 'effector', 'pointsmooth'],
  effector: ['renderpoints', 'pointstyle'], pointstyle: ['renderpoints', 'rendertype'], stagger: ['pointarrange', 'pointstyle', 'pointblend', 'keys', 'lfo', 'envelope', 'effector'], rendertype: ['output', 'glow', 'blend', 'blur', 'trail'],
  pointnoise: ['renderpoints', 'pointstyle', 'effector'],
  pointsmooth: ['renderpoints', 'effector'], pointnormal: ['effector', 'pointnoise'], pointattribute: ['pointstyle', 'renderpoints'], pointvalue: ['shape', 'switch', 'keys', 'math'], brush: ['wetpaint', 'blend', 'output'], wetpaint: ['lightcast', 'output', 'transform'], growth: ['blend', 'lightcast', 'rampgen'], livingpaint: ['output', 'blend'], shapecloner: ['output', 'glow', 'blend', 'trail'],
  pointsbegin: ['pointforce', 'pointtarget', 'pointflow', 'pointcollide'], pointneighbours: ['pointsend', 'pointforce', 'pointcollide'], pointforce: ['pointcollide', 'pointrelax', 'pointneighbours', 'holdtogether', 'pointgrab', 'pointtarget', 'pointrelease', 'pointkill', 'pointflow', 'pointsend'], pointflow: ['pointforce', 'pointcollide', 'pointkill', 'pointsend'], pointcollide: ['pointkill', 'pointsend'],
  pointarrange: ['rendertype', 'renderpoints', 'pointstyle'],
  letterwalk: ['letterswap', 'rendertype', 'pointstyle'], letterswap: ['rendertype'],
  gridroute: ['followcurve', 'rasterize', 'curvetrim', 'curvestyle'],
  notes: ['ramp', 'fieldtopoints', 'blend'], litpoints: ['output', 'glow', 'blend'], sandplate: ['output', 'glow', 'blend'], trackedlabels: ['blend', 'glow', 'output'], cornerpin: ['blend', 'output'],
  standingwave: ['pointforce', 'ramp', 'lightcast'],
  textoncurve: ['rendertype', 'effector', 'pointstyle'], elastic: ['output', 'glow', 'blend'],
  followcurve: ['rendertype', 'renderpoints', 'pointstyle', 'letterswap'],
  pointsort: ['stagger', 'pointblend', 'pointmatch', 'rendertype', 'renderpoints'], pointmatch: ['pointblend'],
  pointblend: ['rendertype', 'renderpoints', 'pointblend', 'pointstyle'],
  pointtarget: ['pointsend', 'pointforce', 'pointkill'], pointkill: ['pointsend'],
  pointsend: ['renderpoints', 'pointtrail', 'renderlines', 'rendersheet', 'rendertype', 'fluidsurface', 'pointstyle', 'pointfield'], fluidsurface: ['blend', 'output', 'depthcomposite', 'glow'], surfacesmooth: ['shade', 'depthcomposite'], surface: ['shade'], renderpoints: ['output', 'shade', 'glow', 'depthoffield', 'blend', 'trail', 'depthcomposite'], shade: ['output', 'fog', 'depthcomposite', 'glow', 'vectorblur', 'blend'], fog: ['output', 'glow', 'blend', 'tonemap'], depthcomposite: ['output', 'shade', 'glow'], renderlines: ['output', 'shade', 'glow', 'blend', 'trail'],
  cameraview: ['renderpoints', 'cameramix'], cameramix: ['renderpoints'],
  volumedamage: ['volumesurface', 'volumecombine', 'volumedeform', 'cache', 'pointcollide'], volumedeform: ['volumesurface', 'volumedamage', 'volumedisplace', 'volumecombine', 'cache', 'pointcollide'], volumedisplace: ['volumesurface', 'volumecombine', 'volumedeform', 'cache', 'pointcollide'], volumerepeat: ['volumesurface', 'studiolook', 'volumecombine', 'volumedeform'], volumegrow: ['studiolook', 'volumesurface', 'volumecombine', 'cache'], volumecode: ['volumesurface', 'volumerepeat', 'volumecombine', 'studiolook', 'volumedeform', 'pointcollide'], splatin: ['renderpoints', 'pointblend', 'stagger', 'pointnoise', 'pointsort'], meshin: ['volumesurface', 'volumecombine', 'volumedisplace', 'volumedamage', 'volumedeform', 'pointcollide'], shape3d: ['volumesurface', 'volumecombine', 'volumedisplace', 'volumedamage', 'volumedeform', 'pointcollide', 'volumeslice'], extrude: ['volumesurface', 'volumecombine', 'volumedisplace', 'volumedamage', 'volumedeform', 'pointcollide'], volumecombine: ['volumesurface', 'volumecombine', 'volumedisplace', 'volumedamage', 'volumedeform', 'pointcollide', 'cache'],
  grow: ['studiolook', 'volumesurface', 'volumecombine', 'remap'],
  volumetrail: ['rampgen', 'remap', 'studiolook', 'volumesurface'],
  volumeadvect: ['blockend', 'volumecombine', 'volumeblur'],
  volumelookup: ['remap', 'math', 'rampgen'],
  volumedistance: ['volumesurface', 'studiolook', 'volumecombine'],
  volumeblur: ['blockend', 'volumesurface', 'volumecombine', 'math'], volumemeasure: ['remap', 'rampgen', 'math', 'volumeblur'],
  cloud: ['volumerender', 'cache', 'volumecombine'], smoke3d: ['volumedetail', 'volumerender'], volumedetail: ['cache', 'volumerender'], volumerender: ['output', 'glow', 'blend'],
  pointstovolume: ['volumesurface', 'volumecombine', 'pointcollide'], fluid3d: ['fluidsurface', 'renderpoints', 'pointstyle'], volumesurface: ['shade', 'depthcomposite', 'output'], volumeslice: ['rampgen', 'blend', 'output'],
  time: ['text', 'math', 'keys'],
  table: ['text', 'curveduplicate', 'pointstocurves', 'renderpoints', 'curvetrim'], barchart: ['output', 'blend', 'glow'], linechart: ['output', 'blend', 'glow'], ringchart: ['output', 'blend', 'glow'],
  svgin: ['transform', 'rasterize', 'curvestyle', 'curvestopoints', 'curvedeform'], curvestyle: ['rasterize', 'curveduplicate'],
  curvetransform: ['rasterize', 'curveduplicate', 'curvestyle'], curveduplicate: ['rasterize', 'curvestyle', 'curvedeform'], curvetrim: ['curvestyle', 'rasterize'], lottiein: ['rasterize', 'curvehit', 'curvestyle', 'transform', 'curvestopoints'], curvehit: ['rasterize', 'toggle', 'timefilter', 'director', 'transform'],
  curveresample: ['curvestyle', 'rasterize'], curvemorph: ['curveduplicate', 'curvestyle', 'rasterize'], curvedeform: ['rasterize', 'curvestopoints', 'curvestyle'],
  rasterize: ['output', 'glow', 'blend', 'lightspread', 'blur'], pointstocurves: ['curvestyle', 'rasterize', 'curvedeform'], curvestopoints: ['renderpoints', 'followcurve', 'renderlines', 'pointsbegin', 'effector', 'pointstyle'],
};
const KIND = {
  mono: ['rampgen', 'math', 'blur', 'contrast', 'blend'],
  color: ['blend', 'hsv', 'glow', 'blur', 'scenes', 'output'],
  vector: ['warp', 'math', 'trail'],
  points: ['renderpoints', 'litpoints', 'rendertype', 'fluidsurface', 'renderlines', 'rendersheet', 'effector', 'pointstyle', 'function', 'rampgen', 'remap'],
  value: ['math', 'remap', 'timefilter'],
  curves: ['rasterize', 'curvestyle', 'transform', 'curveduplicate', 'curvetrim', 'curvedeform', 'curvemorph', 'curvestopoints'],
  volume: ['volumesurface', 'volumerender', 'cloud', 'smoke3d', 'volumedetail', 'volumecombine', 'pointcollide', 'volumeslice', 'cache', 'shade'],
  camera: ['renderpoints', 'fluidsurface', 'volumesurface', 'volumerender', 'cameramix'], light: ['lightcast', 'shade', 'fog', 'fluidsurface', 'volumerender', 'lightsrc'], surface: ['shade', 'surface', 'map', 'surfacemasks'], cells: ['celltransform', 'stagger'],
};
const uniq = (list) => [...new Set(list)];
// A node may name what usually comes after it in its own definition (after: ['blur', 'blend']); a line in AFTER wins.
export function declareAfter(library) { for (const [type, d] of Object.entries(library || {})) if (d.after && !Object.hasOwn(AFTER, type)) AFTER[type] = [...d.after]; }

// The types that usually follow a node of this type whose output carries this kind.
// What the examples and recipes do (usedAfter, below) comes first, then the lists above.
export const after = (type, kind, port = null) => uniq([...usedAfter(type, port).map((u) => u.type), ...(AFTER[type] || []), ...(KIND[kind] || [])]);
// The types that usually feed a node of this type (port: the input the wire goes into).
export function before(type, port = null) {
  const at = (k) => AFTER[k].indexOf(type);
  return uniq([...usedBefore(type, port).map((u) => u.type), ...Object.keys(AFTER).filter((k) => at(k) >= 0 && k !== type).sort((a, b) => at(a) - at(b))]);
}

// What the examples and recipes do, counted (learn()). For every node type, and for every output of it, the types its
// wires go into, as the number of graphs in which that happens; the same the other way round for every input. A pair
// counts once per graph, so one graph with twelve Maths in a row does not outweigh the rest. Plain counting: the same
// graphs give the same lists, every time. Types the palette may not show are filtered out where the lists are used.
// A count of its own for your own work (learnMine): the same counting over the projects you saved and My nodes, shown as a
// row of its own above these. The count of the library stays as it is, so what an agent is offered does not depend on you.
const SKIP = new Set(['subin', 'subout']);
const LEAST = 2; // a pair seen in one graph only is a habit of that graph, not of the library
const bump = (map, key, t) => { let m = map.get(key); if (!m) map.set(key, m = new Map()); m.set(t, (m.get(t) || 0) + 1); };
function createCount() {
  const NEXT = new Map(), PREV = new Map(), SEEN = new Map(); // key 'type' or 'type.port' -> Map(type -> graphs); SEEN: graphs per key
  // graphs: { nodes: { id: { type, graph? } }, wires: [{ from: [id, port], to: [id, port] }] }, the graphs of subnets in them too.
  function learn(graphs) {
    NEXT.clear(); PREV.clear(); SEEN.clear();
    const one = (g) => {
      if (!g?.nodes) return;
      const pairs = new Set();
      for (const wire of g.wires || []) {
        const a = g.nodes[wire.from?.[0]]?.type, b = g.nodes[wire.to?.[0]]?.type;
        if (!a || !b || SKIP.has(a) || SKIP.has(b)) continue;
        for (const p of [`>${a}|${b}`, `>${a}.${wire.from[1]}|${b}`, `<${b}|${a}`, `<${b}.${wire.to[1]}|${a}`]) pairs.add(p);
      }
      const keys = new Set();
      for (const p of pairs) { const [key, t] = p.slice(1).split('|'), side = p[0]; bump(side === '>' ? NEXT : PREV, key, t); keys.add(p[0] + key); }
      for (const k of keys) SEEN.set(k, (SEEN.get(k) || 0) + 1);
      for (const n of Object.values(g.nodes)) if (n?.graph) one(n.graph);
    };
    graphs.forEach(one);
  }
  // The types that follow (side '>') or feed (side '<') this type, most graphs first; by the port when it says enough.
  function counted(map, side, type, port) {
    const at = port != null && (SEEN.get(side + type + '.' + port) || 0) >= LEAST ? type + '.' + port : type;
    const m = map.get(at), all = SEEN.get(side + at) || 0;
    if (!m || !all) return [];
    return [...m].filter(([, n]) => n >= LEAST).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).map(([t, n]) => ({ type: t, share: n / all, graphs: n, of: all }));
  }
  return { learn, after: (type, port) => counted(NEXT, '>', type, port), before: (type, port) => counted(PREV, '<', type, port), uses: (type, port) => SEEN.get('<' + type + '.' + port) || 0 };
}
const library = createCount(), mine = createCount();
export const learn = library.learn, learnMine = mine.learn;
// What usually comes after an output of this type (port: the name of that output), as counted; with the share of the graphs.
export const usedAfter = library.after, usedBefore = library.before;
// The same in your own saved work.
export const mineAfter = mine.after, mineBefore = mine.before;
// In how many graphs of the examples and recipes something is wired into this input of this type (PORT + slider: a
// slider taken as an input), for the order of the sliders a wire in the hand is offered (offerrank.js).
export const portUse = (type, port) => library.uses(type, port);
