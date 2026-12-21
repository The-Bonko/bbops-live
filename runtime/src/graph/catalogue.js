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
    basis: { value: ['soft blobs'], perlin: ['gradient'], simplex: ['opensimplex'], worley: ['voronoi', 'cells', 'cellular'] },
    type: { ridged: ['ridges', 'veins', 'mountains', 'turbulence'], billow: ['puffy', 'valleys', 'turbulence'] },
    loop: { on: { name: 'loops in time', also: ['looping', 'seamless loop', 'cycle'] } },
  },
  tiles: { layout: { brick: ['wall', 'masonry'], herringbone: ['parquet', 'chevron'], basket: ['basketweave', 'parquet'], windmill: ['pinwheel'], hopscotch: ['pythagorean'], hexagon: ['honeycomb', 'hex'], triangle: ['triangles'], split: ['recursive grid', 'recursive tiles', 'subdivide', 'quadtree', 'mondrian'] } },
  cellular: {
    type: { F1: ['nearest'], F2: ['second nearest'], 'F2 - F1': ['cracks', 'borders', 'edges', 'net', 'craquelure'] },
    metric: { manhattan: ['taxicab', 'diamonds', 'city'], chebyshev: ['chessboard', 'squares', 'blocks'] },
  },
  shape: { shape: { circle: ['disc', 'dot'], box: ['rectangle', 'square'], ring: ['donut'], line: ['stripe'] } },
  lfo: { shape: { sine: [], triangle: [], square: ['pulse'], saw: [], bounce: [] } },
  rampgen: { type: { linear: [], radial: [], angular: ['conic', 'sweep'], square: [], mirrored: [] } },
  blend: { mode: { add: ['plus'], multiply: ['darken'], screen: ['lighten'], max: ['lightest'], subtract: ['minus'] } },
  math: { op: { add: ['plus', 'sum'], subtract: ['minus'], multiply: ['times'], divide: [], min: [], max: [], difference: [], power: ['gamma'] } },
  mirror: { mode: { tile: ['repeat'] } },
  polar: { mode: { wrap: [], unwrap: [] } },
  dilate: { mode: { erode: ['shrink', 'thinner'] } },
  pattern: { pattern: { grid: [], hex: ['honeycomb'], circle: [], spiral: [], random: ['scatter'], sphere: ['globe'], helix: ['coil', 'spring'], 'random 3d': ['box'], ball: [] } },
  pointnoise: { type: { curl: ['swirl'], turbulent: ['strands'], vortex: ['eddies'], random: ['jitter', 'roughen'] } },
  curvedeform: { type: { wave: [], twist: [], bulge: [] } },
  shape3d: { shape: { sphere: ['ball'], box: ['cube'], capsule: ['pill'], torus: ['donut'], cylinder: ['tube'] } },
};

// Dutch words, so that one finds what has an English name.
const DUTCH = {
  ruis: 'noise', wolken: 'clouds', wolk: 'clouds', mist: 'fog', rook: 'smoke', damp: 'steam', stoom: 'steam', vloeistof: 'fluid', vloeibaar: 'liquid',
  barsten: 'cracks', scheuren: 'cracks', cellen: 'cells', randen: 'edges', marmer: 'marble', aderen: 'veins', bergen: 'mountains', metaal: 'metal', geborsteld: 'brushed',
  vlekken: 'blobs', tegels: 'tiles', stenen: 'bricks', visgraat: 'herringbone', zeshoek: 'hexagon', driehoek: 'triangle', vloer: 'floor', zacht: 'soft', zachte: 'soft', tekst: 'text', vorm: 'shape', vormen: 'shape', cirkel: 'circle', vierkant: 'square', lijn: 'line', lijnen: 'line',
  punten: 'points', deeltjes: 'particles', licht: 'light', schaduw: 'shadow', gloed: 'glow', kleur: 'colour', verloop: 'gradient', vervagen: 'blur', spiegel: 'mirror',
  herhalen: 'repeat', masker: 'mask', beeld: 'image', golf: 'wave', golven: 'wave', draaien: 'rotate', bol: 'sphere', kubus: 'cube', spiraal: 'spiral', muis: 'mouse', klik: 'click', knop: 'button', toets: 'key', geluid: 'sound', muziek: 'music', hand: 'hand', gezicht: 'face',
};

// What you want to make, across the shelves: { topic: types }. A new node gets a place here when you would look for it
// there. A type an older library does not know is skipped.
export const TOPICS = {
  Text: ['text', 'stagger', 'pointsort', 'pointmatch', 'pointarrange', 'pointblend', 'followcurve', 'gridroute', 'letterwalk', 'letterswap', 'pointstyle', 'rendertype', 'extrude', 'edgepoints'],
  Layout: ['layout', 'text', 'shape', 'image', 'filmin', 'camerain', 'comp', 'scenes', 'crop'],
  Noise: ['noise', 'cellular', 'warp', 'wander', 'pointnoise', 'curvedeform', 'cloud'],
  Patterns: ['checkerboard', 'stripes', 'tiles', 'cellular', 'cellstagger', 'celltransform', 'pattern', 'mirror', 'polar', 'curveduplicate'],
  Motion: ['time', 'lfo', 'wander', 'envelope', 'keys', 'modulate', 'conductor', 'stagger', 'cellstagger', 'celltransform', 'follow', 'accumulate', 'timefilter', 'scenes', 'director', 'blendspace', 'comp', 'pointblend', 'followcurve', 'gridroute', 'letterwalk', 'curvemorph', 'curvetrim', 'trail'],
  Particles: ['pattern', 'scatter', 'edgepoints', 'pointsbegin', 'pointsend', 'pointforce', 'pointflow', 'pointcollide', 'pointtarget', 'pointkill', 'pointnoise', 'effector', 'pointstyle', 'pointsort', 'pointmatch', 'pointcode', 'renderpoints'],
  'Water and smoke': ['smoke', 'wave', 'pressure', 'fluidsurface', 'fluid3d', 'surfacesmooth', 'cloud', 'smoke3d', 'volumedetail', 'volumerender', 'pointstovolume', 'pointflow'],
  '3D': ['pattern', 'cameraview', 'cameramix', 'panorama', 'renderpoints', 'depthtopoints', 'screento3d', 'fluidsurface', 'fluid3d', 'shape3d', 'extrude', 'cloud', 'smoke3d', 'volumedetail', 'volumecombine', 'volumeslice', 'volumesurface', 'volumerender', 'cache', 'pointstovolume', 'depthcomposite', 'shade', 'surface', 'map', 'lightsrc'],
  Light: ['light', 'lightsrc', 'lightcast', 'shade', 'surface', 'map', 'panorama', 'studiolight', 'lightspread', 'glow', 'volumerender'],
  'Film and camera': ['image', 'filmin', 'camerain', 'handtracker', 'facetracker', 'livedepth', 'depthtonormal', 'depthtopoints', 'depthoffield', 'hsv', 'contrast'],
  'Charts and icons': ['table', 'barchart', 'linechart', 'ringchart', 'svgin', 'lottiein', 'curvestyle', 'curvetransform', 'curveduplicate', 'curvetrim', 'curvemorph', 'curvehit', 'pointstocurves', 'rasterize', 'text', 'comp', 'director'],
  Recipes: ['letterwalk', 'audiohub', 'barchart', 'linechart', 'ringchart'], // nodes made of other nodes (recipes.js)
  Interaction: ['pointer', 'curvehit', 'screento3d', 'handtracker', 'facetracker', 'key', 'scroll', 'audioin', 'band', 'onset', 'beat', 'sections', 'spectrum', 'audiohub', 'button', 'pointbuttons', 'toggle', 'counter', 'hold', 'follow', 'envelope', 'pagein', 'eventout', 'pagerole'],
};

// A demo in the catalogue (the agreement in DEMO_METADATA.md): it is not a node, so it has type 'example' and no
// params. Its own fields: level (Basics, Techniques or Showcases), controls (nodeID.parameter, the first is the
// first to try), inputs and outputs (nodeID.port (wire type)), suggest (when to offer it) and reuse (how to take
// the idea into your own graph). Its words (keywords, questions, old ids) are all in "also".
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
const LISTENS = ['pointer', 'button', 'pointbuttons', 'key', 'scroll', 'handtracker', 'facetracker'];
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
  for (const [type, d] of Object.entries(library)) {
    if (d.hidden) continue;
    const base = { type, group: d.group, topics: Object.keys(TOPICS).filter((t) => TOPICS[t].includes(type)), outs: d.outs || {} };
    nodes.push({ ...base, id: type, kind: 'node', params: null, title: d.title, name: d.title, help: d.help || '', also: d.also || [] });
    for (const [k, words] of Object.entries(own(KINDS, type))) for (const [v, w] of Object.entries(words)) {
      if (d.params?.[k]?.choice?.includes(v)) choices.push({ ...base, id: `${type}.${k}.${v}`, kind: 'choice', params: { [k]: v }, title: `${d.title}: ${w.name || v}`, name: w.name || v, help: d.params[k].help || '', also: [w.name || v, ...(w.also || w)] });
    }
    // The presets of a large node come from the library, the small ones from presets.js.
    for (const s of [...(d.presets || []), ...own(SMALL, type)]) presets.push({ ...base, id: `${type}/${s.name}`, kind: 'preset', params: structuredClone(s.params), title: `${d.title}: ${s.name}`, name: s.name, help: s.help || '', also: [s.name] });
  }
  return [...nodes, ...choices, ...presets, ...examples.map(exampleEntry), ...starts];
}

const split = (s) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// The words of a sentence without their accents, and those that say nothing by themselves (also in Dutch).
export const wordsOf = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const STOP = new Set(('up a an the that which this it is are be my your our me i we you make makes made making want would like something some thing things of in on to with and or for from as at by into can could please do does let one who what how when ' +
  'een de het die dat dit deze is zijn mijn jouw ons wij ik je jij we maak maken maakt gemaakt wil willen zou graag iets wat van in op aan met en of voor om als bij naar kan kunnen doe doet laat er hier daar wordt worden uit te zo hoe wie gaat gaan komt').split(' '));
// Are two words the same, but for their ending? (letters, letter; volgt, volgen)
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
const english = (w) => (Object.hasOwn(DUTCH, w) ? [w, DUTCH[w]] : [w]);
const starts = (texts, word) => texts.some((s) => split(s).some((w) => w.startsWith(word)));
const slips = (texts, word) => word.length > 3 && texts.some((s) => split(s).some((w) => w.length > 3 && slip(word, w)));

// How well an entry answers: 0 is best, Infinity is not at all. Every word has to fit, and a choice needs one of its
// own: "noise" gives the nodes, "noise ridged" and "ridged" the choice.
function rank(e, words, whole, loose) {
  if (e.chain) {
    // Asked for in a sentence: the small words do not count, and a word may end another way. After the nodes.
    const asked = words.filter((w) => !STOP.has(w)), has = wordsOf(`${e.title} ${e.also.join(' ')}`);
    return asked.length && asked.every((w) => english(w).some((x) => has.some((h) => h.startsWith(x) || alike(x, h)))) ? 4 : Infinity;
  }
  const hit = (test) => words.map((w) => english(w).some(test));
  if (e.kind === 'node' || e.kind === 'example') {
    if (e.title.toLowerCase().startsWith(whole)) return 0;
    const all = [e.title, e.type, e.group, ...e.also];
    if (all.some((s) => s.toLowerCase().includes(whole)) || words.length && hit((w) => all.some((s) => s.toLowerCase().includes(w))).every(Boolean)) return 1;
    return loose && words.length && hit((w) => slips([e.title, ...e.also], w)).every(Boolean) ? 1 : Infinity;
  }
  const own = hit((w) => w.length > 1 && starts(e.also, w) || loose && slips(e.also, w)), about = hit((w) => starts([e.title, e.group], w));
  return own.some(Boolean) && own.every((x, i) => x || about[i]) ? (e.kind === 'preset' ? 3 : 2) : Infinity;
}

// What answers a question, best first: nodes by their title, then by their other words, then the choices, then the
// presets. Dutch words
// count as their English one. Only when nothing fits is a slip of the pen forgiven.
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
    const test = (texts) => english(w).some((x) => starts(texts, x));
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
