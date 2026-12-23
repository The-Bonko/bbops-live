// bbops live studio: which nodes logically come after a node.
//
// The palette (Tab) shows these on top when a node is selected, or when a wire
// is dropped on nothing. AFTER names the usual next steps of a node, the most
// usual first; KIND does the same for what comes out of it, for every node that
// is not in AFTER and to fill up a short list. What comes before an input is
// read from the same lists, the other way round. A name the library does not
// know (an older runtime) is simply skipped, so a new node only needs a line
// here when it deserves a place.

const AFTER = {
  shape: ['math', 'blur', 'distance', 'lightspread', 'rampgen', 'transform', 'sdfblend'],
  text: ['blur', 'lightspread', 'glow', 'edgepoints', 'scatter', 'math', 'distance'],
  image: ['hsv', 'contrast', 'livedepth', 'blur', 'blend', 'edge', 'transform'],
  filmin: ['pointtracker', 'blobtracker', 'opticalflow', 'hsv', 'contrast', 'livedepth', 'edge', 'edgepoints', 'trail', 'blend'], camerain: ['handtracker', 'facetracker', 'blobtracker', 'opticalflow', 'pointtracker', 'hsv', 'contrast', 'livedepth', 'edge', 'edgepoints', 'trail', 'blend'],
  pointtracker: ['renderpoints', 'cornerpin', 'transform', 'shape', 'curveduplicate', 'rendertype'], blobtracker: ['trackedlabels', 'text', 'curveduplicate', 'renderpoints', 'pointfield'], opticalflow: ['trail', 'smoke', 'pointflow', 'timefilter', 'vectorblur', 'blend'], cameramotion: ['vectorblur', 'smoke', 'pointflow'], vectorblur: ['output', 'glow', 'blend'],
  handtracker: ['renderlines', 'renderpoints', 'shape', 'toggle', 'pointsbegin'], facetracker: ['renderlines', 'renderpoints', 'shape', 'follow', 'pointsbegin'],
  map: ['surface', 'shade', 'rampgen', 'contrast', 'remap'], panorama: ['shade', 'blend', 'blur'], screento3d: ['lightsrc', 'shape3d', 'pointforce', 'pointtarget', 'map'], studiolight: ['shade', 'panorama', 'fluidsurface', 'transform'], livedepth: ['depthtonormal', 'depthtopoints', 'depthoffield', 'rampgen', 'math'], depthtonormal: ['shade', 'surface'], heighttonormal: ['shade', 'surface', 'lightcast'], depthtopoints: ['renderpoints', 'effector', 'pointsbegin', 'pointstyle'], depthoffield: ['output', 'glow', 'hsv'],
  ascii: ['blend', 'blur', 'levels', 'glow'], wetglass: ['glow', 'levels', 'blend'], holo: ['glow', 'blend', 'output'], timevolume: ['volumesurface', 'volumerender', 'volumeslice'], halftone: ['blend', 'levels', 'blur', 'transform'], dither: ['blend', 'quantize', 'blur', 'transform'],
  timefield: ['blend', 'blur', 'levels', 'glow'],
  contourlines: ['rampgen', 'blend', 'blur', 'falloff'],
  surfacemasks: ['math', 'levels', 'blend', 'rampgen'],
  surfacefilter: ['volumesurface', 'surfaceflow', 'cache'], surfaceflow: ['volumesurface', 'surfacefilter', 'cache'], surfacewalk: ['pointsend', 'pointstyle', 'pointstovolume'],
  noise: ['rampgen', 'slope', 'contrast', 'math', 'warp', 'edgepoints', 'map', 'heighttonormal'],
  cellular: ['rampgen', 'contrast', 'math', 'edge'],
  checkerboard: ['transform', 'warp', 'blend', 'rampgen'], stripes: ['rampgen', 'celltransform', 'transform', 'warp', 'blend'], tiles: ['celltransform', 'cellstagger', 'cellpoints', 'transform', 'warp', 'blend', 'rampgen', 'map'], cellstagger: ['celltransform', 'rampgen', 'math'], celltransform: ['output', 'shade', 'blend', 'glow'],
  rampgen: ['blend', 'light', 'math', 'hsv'],
  colour: ['math', 'hsv', 'blend', 'lightcast'],
  time: ['noise', 'math', 'remap'], lfo: ['follow', 'remap', 'math'], wander: ['shape', 'math'], modulate: ['math', 'remap', 'follow'], keys: ['math', 'remap', 'follow'], accumulate: ['math', 'remap', 'envelope'],
  distance: ['wave', 'route', 'falloff', 'rampgen', 'sdfadjust'], monosdf: ['sdfadjust', 'falloff', 'sdfblend', 'rampgen'],
  sdfadjust: ['falloff', 'sdfblend', 'rampgen', 'math'], sdfblend: ['sdfadjust', 'falloff', 'rampgen'],
  wave: ['math', 'rampgen'], slope: ['trail', 'warp', 'pointflow', 'pointforce'],
  blur: ['math', 'contrast', 'lightcast', 'blend', 'rampgen'], edge: ['blur', 'glow', 'edgepoints', 'math'],
  blend: ['output', 'glow', 'lightspread', 'hsv'], mix: ['output', 'glow', 'hsv'],
  light: ['output', 'blend', 'glow'], lightspread: ['output', 'blend', 'glow'], glow: ['output', 'blend', 'hsv'], lightcast: ['output', 'glow', 'hsv'],
  lightsrc: ['lightcast', 'shade', 'lightsrc'],
  blockbegin: ['transform', 'blur', 'warp', 'math'], blockend: ['output', 'rampgen', 'light'], trail: ['math', 'rampgen', 'blend'], smoke: ['math', 'rampgen', 'lightspread', 'glow'],
  button: ['follow', 'toggle', 'counter', 'envelope'], toggle: ['follow'], follow: ['math', 'remap'],
  counter: ['eventout', 'follow', 'scenes'], pagein: ['scenes', 'follow', 'math'], midiin: ['math', 'follow', 'remap'], mididevice: ['math', 'follow', 'remap'], scenes: ['output', 'blend', 'glow'], pointer: ['shape', 'math', 'lightsrc', 'screento3d'], sound: ['follow', 'math', 'remap'], audiohub: ['math', 'remap', 'shape'],
  pattern: ['pointsbegin', 'effector', 'renderpoints', 'pointstyle', 'stagger', 'pointattribute', 'pointsmooth', 'pointnoise'],
  cracks: ['celltransform', 'cellstagger', 'cellpoints', 'rampgen', 'mix', 'blend', 'warp'],
  cellpoints: ['pointsbegin', 'rendercells', 'renderpoints', 'effector', 'pointstyle'],
  edgepoints: ['renderpoints', 'pointnoise', 'effector', 'pointsbegin', 'pointstyle'], scatter: ['renderpoints', 'pointnoise', 'effector', 'pointsbegin', 'pointnormal', 'pointstyle'],
  strands: ['renderlines', 'pointsbegin', 'pointstyle', 'pointnoise'], holdtogether: ['pointsend'], pointtrail: ['renderlines', 'pointstyle', 'pointnoise'], hair: ['output', 'glow', 'depthoffield'], hangingletters: ['output', 'glow', 'blend'], pointgrab: ['holdtogether', 'pointcollide', 'pointsend'], pointrelax: ['pointcollide', 'pointsend', 'renderpoints'], circlepack: ['renderpoints', 'pointstyle', 'pointstocurves'], rendersheet: ['shade', 'output', 'surface', 'depthoffield'], cloth: ['output', 'depthoffield', 'glow'], balloon: ['output', 'depthoffield', 'glow'], shapesheet: ['pointsbegin', 'rendersheet', 'pointnoise'],
  route: ['renderlines', 'renderpoints', 'pointstyle', 'effector', 'pointsmooth'],
  effector: ['renderpoints', 'pointstyle'], pointstyle: ['renderpoints', 'rendertype'], stagger: ['pointarrange', 'pointstyle', 'pointblend', 'keys', 'lfo', 'envelope', 'effector'], rendertype: ['output', 'glow', 'blend', 'blur', 'trail'],
  pointnoise: ['renderpoints', 'pointstyle', 'effector'],
  pointsmooth: ['renderpoints', 'effector'], pointnormal: ['effector', 'pointnoise'], pointattribute: ['pointstyle', 'renderpoints'], pointvalue: ['shape', 'switch', 'keys', 'math'], brush: ['wetpaint', 'blend', 'output'], wetpaint: ['lightcast', 'output', 'transform'], growth: ['blend', 'lightcast', 'rampgen'], livingpaint: ['output', 'blend'], shapecloner: ['output', 'glow', 'blend', 'trail'],
  pointsbegin: ['pointforce', 'pointtarget', 'pointflow', 'pointcollide'], pointforce: ['pointcollide', 'pointrelax', 'holdtogether', 'pointgrab', 'pointtarget', 'pointrelease', 'pointkill', 'pointflow', 'pointsend'], pointflow: ['pointforce', 'pointcollide', 'pointkill', 'pointsend'], pointcollide: ['pointkill', 'pointsend'],
  pointarrange: ['rendertype', 'renderpoints', 'pointstyle'],
  letterwalk: ['letterswap', 'rendertype', 'pointstyle'], letterswap: ['rendertype'],
  gridroute: ['followcurve', 'rasterize', 'curvetrim', 'curvestyle'],
  notes: ['ramp', 'fieldtopoints', 'mix'], litpoints: ['output', 'glow', 'blend'], sandplate: ['output', 'glow', 'blend'], trackedlabels: ['blend', 'glow', 'output'], cornerpin: ['blend', 'output'],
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
  svgin: ['curvetransform', 'rasterize', 'curvestyle', 'curvestopoints', 'curvedeform'], curvestyle: ['rasterize', 'curveduplicate'],
  curvetransform: ['rasterize', 'curveduplicate', 'curvestyle'], curveduplicate: ['rasterize', 'curvestyle', 'curvedeform'], curvetrim: ['curvestyle', 'rasterize'], lottiein: ['rasterize', 'curvehit', 'curvestyle', 'curvetransform', 'curvestopoints'], curvehit: ['rasterize', 'toggle', 'follow', 'director', 'curvetransform'],
  curveresample: ['curvestyle', 'rasterize'], curvemorph: ['curveduplicate', 'curvestyle', 'rasterize'], curvedeform: ['rasterize', 'curvestopoints', 'curvestyle'],
  rasterize: ['output', 'glow', 'blend', 'lightspread', 'blur'], pointstocurves: ['curvestyle', 'rasterize', 'curvedeform'], curvestopoints: ['renderpoints', 'followcurve', 'renderlines', 'pointsbegin', 'effector', 'pointstyle'],
};
const KIND = {
  mono: ['rampgen', 'math', 'blur', 'contrast', 'blend'],
  color: ['blend', 'hsv', 'glow', 'blur', 'scenes', 'output'],
  vector: ['warp', 'math', 'trail'],
  points: ['renderpoints', 'litpoints', 'rendertype', 'fluidsurface', 'renderlines', 'rendersheet', 'effector', 'pointstyle', 'function', 'rampgen', 'remap'],
  value: ['math', 'remap', 'follow'],
  curves: ['rasterize', 'curvestyle', 'curvetransform', 'curveduplicate', 'curvetrim', 'curvedeform', 'curvemorph', 'curvestopoints'],
  volume: ['volumesurface', 'volumerender', 'cloud', 'smoke3d', 'volumedetail', 'volumecombine', 'pointcollide', 'volumeslice', 'cache', 'shade'],
  camera: ['renderpoints', 'fluidsurface', 'volumesurface', 'volumerender', 'cameramix'], light: ['lightcast', 'shade', 'fog', 'fluidsurface', 'volumerender', 'lightsrc'], surface: ['shade', 'surface', 'map', 'surfacemasks'], cells: ['celltransform', 'cellstagger'],
};
const uniq = (list) => [...new Set(list)];

// The types that usually follow a node of this type whose output carries this kind.
export const after = (type, kind) => uniq([...(AFTER[type] || []), ...(KIND[kind] || [])]);
// The types that usually feed a node of this type.
export function before(type) {
  const at = (k) => AFTER[k].indexOf(type);
  return Object.keys(AFTER).filter((k) => at(k) >= 0 && k !== type).sort((a, b) => at(a) - at(b));
}
