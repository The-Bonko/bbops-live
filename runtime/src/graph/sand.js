// bbops live — Lit Points and Sand Plate: two recipes (recipes.js) for dust, sand and beads that lie in the light.
//
// Points that only glow add up to a haze. What makes a heap of sand is that every grain covers what is behind it, has a
// lit side and a dark one, throws a shadow on its neighbours and goes out of focus further away. All of that is there as
// blocks; Lit Points puts them together behind any points. Sand Plate is the simulation in front of it: a ringing plate.

import { keep, knobs, sketch } from './made.js';
import { PORT } from './types.js';

const out = { out: () => '  return vec4f(0.0);' };
// Every parameter that is no number for a wire is a word: it is built in.
const wordsOf = (def, params, fixed = []) => Object.fromEntries(Object.entries(def.params).filter(([k, p]) => typeof p.v !== 'number' || fixed.includes(k)).map(([k, p]) => { const v = params?.[k]; return [k, v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v]; }));
const numbers = (def, fixed = []) => knobs({ params: Object.fromEntries(Object.entries(def.params).filter(([k]) => !fixed.includes(k))) });
const portsOf = (def) => def.in.map((i) => ({ name: i.name, help: i.help }));

export const LITPOINTS = {
  group: 'Recipes', title: 'Lit Points', also: ['Sand', 'Dust', 'Beads', 'Grains', 'Particles with light', 'Powder', 'Pearls', 'Gravel', 'Snow', 'Sugar', 'Shaded points', 'Particle shadow'],
  help: 'Lights points as real grains: every point is a little ball with a lit side, that covers what is behind it and throws a shadow on the others. For sand, dust, beads and snow; for sparks and glowing dust a Render Points with a Glow is enough. ' +
    '"heap" lets the light follow the shape of the heap they lie in, "blur" puts what is far out of focus. Wire a Volume Surface into "surface" and it stands in the same light, with the shadows of the points on it. ' +
    'Inside are a Render Points, a Point Normal, two Lights, a Shade and a Depth of Field: press I to see them, and "Make editable" to change more.',
  uses: ['sand on a plate that rings', 'a title of thousands of beads'],
  in: [{ name: 'points', type: 'points', help: 'the points to light; their colour is that of the grain' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' },
    { name: 'surface', type: 'surface', help: 'something else that stands in the same light: the "surface" of a Volume Surface or of another Render Points' },
    { name: 'surface2', type: 'surface', help: 'another one' }, { name: 'surface3', type: 'surface', help: 'another one' },
    { name: 'around', type: 'color', help: 'what is all around, for gold and glass to mirror: a Studio Light, or a photo of a room all the way round' }],
  types: { out: 'color', depth: { type: 'mono', label: 'depth' } },
  params: {
    size: { v: 1, min: 0.05, max: 20, soft: [0.2, 5], help: 'how large the grains are, in sizes of the points' },
    heap: { v: 0.5, min: 0, max: 1, help: 'what the light sees: 0 is every grain by itself, 1 the heap they lie in, in between both' },
    light: { v: -28, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front' },
    shadow: { v: 1, min: 0, max: 1, help: 'how dark the shadows are that the grains throw' },
    blur: { v: 16, min: 0, max: 200, soft: [0, 60], help: 'how blurry what is out of focus gets, in pixels' },
    colour: { tab: 'Light', v: [1, 0.93, 0.82], port: false, help: 'the colour of the light' },
    low: { tab: 'Light', v: 24, min: 1, max: 90, help: 'how high the light stands, in degrees: low gives long shadows' },
    soft: { label: 'soft shadow', tab: 'Light', v: 0.4, min: 0, max: 1, help: 'how soft the shadows are: 0 is a hard edge, as in the sun, 1 the light of a large window. A shadow gets softer the further it falls' },
    strength: { tab: 'Light', v: 2.6, min: 0, max: 10, help: 'how bright the light is' },
    rim: { tab: 'Light', v: 0.3, min: 0, max: 10, soft: [0, 3], help: 'how bright a second light is, from the other side' },
    rimcolour: { tab: 'Light', v: [1, 0.45, 0.2], port: false, help: 'the colour of the second light' },
    sky: { tab: 'Light', v: 0.2, min: 0, max: 3, soft: [0, 1], help: 'soft light from all around, so the dark side is not black' },
    shine: { tab: 'Grain', v: 0.25, min: 0, max: 5, soft: [0, 2], help: 'how much a grain shines: dry sand hardly, a bead a lot' },
    metal: { tab: 'Grain', v: 0, min: 0, max: 1, help: '1 is a metal in the colour of the grain, such as gold' },
    pile: { hidden: true, tab: 'Heap', v: 0, min: 0, max: 400, soft: [0, 60], help: 'lifts the grains where they lie thick, in pixels, so a flat drawing becomes a relief. Towards you, before the camera turns it' },
    focus: { tab: 'Focus', v: 0.55, min: 0, max: 1, help: 'what is sharp: 1 is the nearest place, 0 the furthest' },
    normals: { tab: 'Heap', v: 'from the heap', choice: ['from the heap', 'of the points'], fixed: true, help: 'how "heap" knows the shape: from how thick the points lie, seen from the front (sand on a plate), or by the normal the points carry already (points on a ball, after a Point Normal)' },
  },
  out: { out: out.out, depth: out.out },
  inside: 'made',
};
export function litPoints(params) {
  const word = wordsOf(LITPOINTS, params);
  return keep('litpoints', [JSON.stringify(word)], () => {
    const g = sketch(), lies = word.normals === 'from the heap';
    g.put('in', 0, 1, 'subin', { ports: portsOf(LITPOINTS), knobs: numbers(LITPOINTS) });
    let from = ['in', 'points'];
    if (lies) {
      // How thick they lie, as a soft picture. The light sees the root of it; for "pile" there is an end to it, or a
      // thousand grains in one place would be a tower.
      g.put('thick', 1, 2.2, 'renderpoints', { params: { shape: 'gaussian', scale: 7, gain: 0.12, grid: 'half' }, front: true }); g.wire(from, 'thick', 'points');
      g.put('high', 2, 2.2, 'function', { params: { mode: 'sqrt' } }); g.wire('thick', 'high', 'source');
      g.put('heaps', 2, 3.8, 'math', { params: { op: 'expression', expr: 'sqrt(a / (a + 60))' } }); g.wire('thick', 'heaps', 'a');
      g.put('lift', 2, 0.6, 'effector'); g.wire(from, 'lift', 'points'); g.wire('heaps', 'lift', 'lift'); g.knob('pile', 'lift', 'height');
      g.put('faces', 3, 0.6, 'pointnormal', { params: { from: 'height', relief: 45 } }); g.wire('lift', 'faces', 'points'); g.wire('high', 'faces', 'height'); from = ['faces', 'out'];
    }
    g.put('draw', 4, 0.6, 'renderpoints', { params: { blend: 'depth', soft: 0, grid: 'picture' } }); g.wire(from, 'draw', 'points'); g.wire(['in', 'camera'], 'draw', 'camera'); g.knob('size', 'draw', 'scale'); g.knob('heap', 'draw', 'facing');
    g.put('sun', 4, 2.2, 'lightsrc', { params: { kind: 'sun', colour: word.colour } }); g.knob('soft', 'sun', 'softness'); g.knob('light', 'sun', 'angle'); g.knob('low', 'sun', 'elevation'); g.knob('strength', 'sun', 'intensity');
    g.put('across', 3, 3.8, 'math', { params: { op: 'add', value: 160 } }); g.wire(['in', 'light'], 'across', 'a');
    g.put('back', 4, 3.8, 'lightsrc', { params: { kind: 'sun', colour: word.rimcolour, elevation: 16, softness: 0.3, shadows: 'off' }, ports: ['angle'] }); g.wire('across', 'back', 'p:angle'); g.knob('rim', 'back', 'intensity'); g.wire(['sun', 'light'], 'back', 'lights');
    g.put('shade', 5, 0.6, 'shade', { params: { tone: 'film', edges: 'smooth', environment: [0.7, 0.72, 0.75], fresnel: 0.3, shadowRoom: 60 } }); g.wire(['draw', 'surface'], 'shade', 'surface'); g.wire(['in', 'surface'], 'shade', 'surface2'); g.wire(['in', 'surface2'], 'shade', 'surface3'); g.wire(['in', 'surface3'], 'shade', 'surface4'); g.wire(['in', 'around'], 'shade', 'around'); g.wire(['back', 'light'], 'shade', 'light');
    g.knob('shadow', 'shade', 'pointShadows'); g.knob('sky', 'shade', 'ambient'); g.knob('shine', 'shade', 'gloss'); g.knob('metal', 'shade');
    g.put('focus', 6, 0.6, 'depthoffield', { params: { sharp: 0.2 } }); g.wire('shade', 'focus', 'source'); g.wire(['shade', 'depth'], 'focus', 'depth'); g.knob('focus', 'focus'); g.knob('blur', 'focus');
    g.put('out', 7, 0.6, 'subout', { ports: [{ name: 'out' }, { name: 'depth' }] }); g.wire('focus', 'out', 'out'); g.wire(['shade', 'depth'], 'out', 'depth');
    return { nodes: g.nodes, wires: g.wires };
  });
}

export const SANDPLATE = {
  moves: true,
  group: 'Recipes', title: 'Sand Plate', also: ['Sand', 'Chladni', 'Cymatics', 'Grains', 'Mandala', 'Visualizer', 'Audio reactive', 'Resonance', 'Kick', 'Particles'],
  help: 'Sand on a plate that rings: the grains slide to where the plate stands still, and draw its figure in the light. Wire the "audio" of an Audio In into it and every chord has a figure of its own, and every kick throws the sand up; without sound "figure" says it, and the mouse blows the sand away. ' +
    '"grains" is how many there are on the Desktop target; on a phone a twelfth of that, larger, and in a render a third more. ' +
    'Inside are a Standing Wave, a Points block with a Point Flow and three Point Forces, and a Lit Points: press I to see them, and "Make editable" to give the plate another shape. "points" are the grains, for a look of your own, and "camera" is what you look through, for what else stands on the plate.',
  uses: ['a visualizer whose picture is the music itself', 'a table in a museum that draws what you sing'],
  in: [{ name: 'audio', type: 'audio', help: 'the "audio" of an Audio In or an Audio Hub: its notes make the figure, its kick throws' },
    { name: 'hit', type: 'value', help: 'throws the sand as well: the seconds since something happened, such as "click" of a Pointer or a Button' },
    { name: 'surface', type: 'surface', help: 'something that stands on the plate in the same light: the "surface" of a Volume Surface (or of a Surface, for glass or metal) that looks through "camera"' },
    { name: 'surface2', type: 'surface', help: 'another one' },
    { name: 'around', type: 'color', help: 'what is all around, for gold and glass to mirror: a Studio Light, or a photo of a room all the way round' }],
  types: { out: 'color', points: 'points', camera: { type: 'camera', label: 'camera' } },
  params: {
    grains: { v: 786432, min: 1000, max: 1048576, soft: [50000, 1048576], step: 1, port: false, help: 'how many grains there are on the Desktop target. Fewer are not larger: that is "size"' },
    figure: { v: 8, min: 0, max: 16, soft: [0, 12], help: 'the figure of the plate: how many petals it has, and with more petals fewer rings. In between two whole numbers one flows into the next. A chord in the sound adds its own' },
    throw: { v: 1, min: 0, max: 4, help: 'how hard a kick throws the sand up' },
    settle: { tab: 'Sand', v: 1, min: 0, max: 4, help: 'how fast the sand finds its place again: 0 leaves it where it falls' },
    light: { v: -28, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front' },
    mellow: { label: 'soft light', v: 0.65, min: 0, max: 1, help: 'how gentle the light is: 0 is a hard low sun, with bright sand and sharp shadows, 1 a large window on a grey day' },
    wide: { v: 1, min: 0, max: 8, soft: [0, 3], help: 'how wide and high the ridges of sand are' },
    sand: { tab: 'Sand', v: [0.93, 0.84, 0.7], port: false, help: 'the colour of the sand' },
    flying: { tab: 'Sand', v: [0.78, 1, 0.24], port: false, help: 'the colour a grain gets when it flies up' },
    size: { tab: 'Sand', v: 1, min: 0.1, max: 10, soft: [0.3, 4], help: 'how large the grains are' },
    heap: { tab: 'Sand', v: 0.5, min: 0, max: 1, help: 'what the light sees: 0 is every grain by itself, 1 the heap they lie in, with a smooth surface' },
    shine: { tab: 'Sand', v: 0.25, min: 0, max: 5, soft: [0, 2], help: 'how much the sand shines: 0 is dry powder, 1 is wet, more is glass' },
    rich: { hidden: true, tab: 'Figure', v: 1, min: 0, max: 1, help: 'finer figures on top of the one of "figure": 0 is a plain plate, 1 an ornament' },
    turn: { tab: 'Figure', v: 0, min: -3600, max: 3600, soft: [-180, 180], help: 'turns the figure on the plate, in degrees, and the sand goes after it: wire a Time into it for a plate that never stands still' },
    tilt: { tab: 'View', v: 48, min: 0, max: 90, help: 'how far you look from the side: 0 is straight from above' },
    zoom: { tab: 'View', v: 1.2, min: 0.05, max: 10, soft: [0.5, 3], help: 'larger or smaller' },
    blur: { tab: 'View', v: 18, min: 0, max: 200, soft: [0, 60], help: 'how blurry what is out of focus gets, in pixels' },
    plate: { hidden: true, v: [0.05, 0.055, 0.07], port: false, help: 'the colour of the plate' },
  },
  out: { out: out.out, points: out.out, camera: out.out },
  inside: 'made',
};
export function sandPlate(params) {
  const word = wordsOf(SANDPLATE, params, ['grains']);
  return keep('sandplate', [JSON.stringify(word)], () => {
    const g = sketch(), n = Math.max(1, Math.round(+word.grains) || 1), size = 0.62 * Math.sqrt(786432 / n) ** 0.6; // (fewer grains a little larger, or the plate is empty)
    g.put('in', 0, 2, 'subin', { ports: portsOf(SANDPLATE), knobs: numbers(SANDPLATE, ['grains']) });
    // The figure, and the way to it.
    g.put('notes', 1, 0, 'notes', { only: 'audio' }); g.wire(['in', 'audio'], 'notes', 'audio');
    g.put('rings', 1, 1.6, 'math', { params: { op: 'expression', expr: 'max(1.0, 4.0 - 0.25 * a)' } }); g.wire(['in', 'figure'], 'rings', 'a');
    g.put('wave', 2, 0.6, 'standingwave', { ports: ['rings'] }); g.wire('notes', 'wave', 'notes'); g.knob('figure', 'wave', 'petals'); g.wire('rings', 'wave', 'p:rings'); g.knob('rich', 'wave'); g.knob('turn', 'wave');
    // Up in a ring that grows from the middle, at a kick or a click. (0.24 seconds: a throw is short)
    g.put('kick', 1, 3.2, 'onset', { params: { low: 30, high: 140, gap: 0.25 }, only: 'audio' }); g.wire(['in', 'audio'], 'kick', 'audio');
    g.put('grains', 2, 2.2, 'pattern', { params: { pattern: 'disc', count: n, budget: 'by target', width: 88, height: 88, size, colour: word.sand } });
    g.put('begin', 3, 2.2, 'pointsbegin', { block: 'end', params: { number: 'as source', points: 'by target', life: 0, stagger: 0 } }); g.wire('grains', 'begin', 'source');
    g.put('slide', 4, 2.2, 'pointflow', { params: { follow: 10 } }); g.wire('begin', 'slide', 'points'); g.wire(['wave', 'pull'], 'slide', 'flow'); g.knob('settle', 'slide', 'speed', [0, 320]);
    // (a ring that is left out counts as nothing in the Blend, and a mask of nothing throws nothing)
    for (const [id, from, port, row] of [['kickring', ['kick', 'hit'], 'audio', 3.8], ['hitring', ['in', 'hit'], 'hit', 5.4]]) {
      g.put(id, 2, row, 'shape', { params: { shape: 'ring', line: 110, edge: 70 }, ports: ['width', 'height'], only: port });
      for (const k of ['width', 'height']) g.wires.push({ from, to: [id, PORT + k], range: [0, 170] });
    }
    g.put('either', 3, 4.4, 'blend', { params: { mode: 'max' } }); g.wire('kickring', 'either', 'a'); g.wire('hitring', 'either', 'b');
    // (only what lies on the plate: a grain in the air that is hit at every beat would never come back)
    g.put('throw', 5, 2.2, 'pointforce', { params: { y: 0, reach: 5 } }); // (not everywhere as high: in some places a plume, and at every beat in other ones)
    g.put('where', 3, 5.8, 'noise', { params: { scale: 150, speed: 1.6, detail: 0 } });
    g.put('plumes', 4, 4.4, 'math', { params: { op: 'expression', expr: 'a * (0.25 + 0.75 * smoothstep(0.45, 0.75, b))' } }); g.wire('either', 'plumes', 'a'); g.wire('where', 'plumes', 'b'); g.wire('plumes', 'throw', 'mask'); g.knob('throw', 'throw', 'z', [0, 24000]);
    // The mouse blows it away.
    g.put('view', 1, 7, 'cameraview', { params: { distance: 150, turn: 0, fog: 0 } }); g.knob('zoom', 'view'); g.knob('tilt', 'view');
    g.put('disc', 1, 8.6, 'shape3d', { params: { shape: 'cylinder', width: 94, height: 3, depth: 94, tilt: 90, z: -1.8, colour: word.plate } });
    g.put('plate', 2, 7, 'volumesurface'); g.wire('disc', 'plate', 'volume'); g.wire('view', 'plate', 'camera');
    g.put('mouse', 2, 8.6, 'pointer');
    g.put('there', 3, 7, 'screento3d', { params: { on: 'what is there' } }); g.wire(['mouse', 'pos'], 'there', 'pos'); g.wire('view', 'there', 'camera'); g.wire(['plate', 'depth'], 'there', 'depth');
    g.put('spot', 4, 7, 'shape', { params: { width: 16, height: 16, edge: 60 } }); g.wire(['there', 'x'], 'spot', PORT + 'x'); g.wire(['there', 'y'], 'spot', PORT + 'y');
    g.put('blow', 6, 2.2, 'pointforce', { params: { y: 0, z: 7000, pull: -3000, reach: 4 } }); g.wire('spot', 'blow', 'mask'); g.wire(['there', 'x'], 'blow', PORT + 'px'); g.wire(['there', 'y'], 'blow', PORT + 'py');
    // (only while it moves: a mouse that lies still would keep the sand in the air for good)
    g.put('moves', 4, 8.6, 'math', { params: { op: 'expression', expr: 'a * min(1.0, b * 2.0)' } }); g.wire(['there', 'hit'], 'moves', 'a'); g.wire(['mouse', 'speed'], 'moves', 'b'); g.wire('moves', 'blow', PORT + 'weight');
    g.put('fall', 7, 2.2, 'pointforce', { params: { y: 0, z: -4500 } });
    g.put('floor', 8, 2.2, 'pointcollide', { params: { bounce: 0.15, slide: 0.98 } }); // (as thick as this and no less: a grain that falls fast is a good way into a plate of 3% after one step, and would come out below)
    g.put('ground', 7, 3.8, 'shape3d', { params: { shape: 'cylinder', width: 130, height: 60, depth: 130, tilt: 90, z: -30.3 } }); g.wire('ground', 'floor', 'volume');
    g.put('edge', 8, 3.8, 'shape', { params: { width: 88, height: 88 } });
    g.put('stay', 9, 2.2, 'pointcollide', { params: { keep: 'inside', bounce: 0.2 } }); g.wire(['edge', 'distance'], 'stay', 'distance');
    // No two grains in one place: that also makes the lines as wide as they are.
    g.put('jostle', 10, 2.2, 'pointnoise', { params: { type: 'random', along: 'flat' } }); g.knob('wide', 'jostle', 'amount', [0, 3]);
    g.put('end', 11, 2.2, 'pointsend', { params: { drag: 0.4, fade: 0 } });
    const row = ['slide', 'throw', 'blow', 'fall', 'floor', 'stay', 'jostle', 'end'];
    row.slice(1).forEach((id, i) => g.wire(row[i], id, 'points'));
    g.put('loose', 12, 2.2, 'pointnoise', { params: { type: 'random', amount: 7, size: 0.35 } }); g.wire('end', 'loose', 'points');
    g.put('tint', 13, 2.2, 'rampgen', { params: { on: 'height', unit: 90, low: word.sand, at0: 0.12, high: word.flying, at1: 0.7 } }); g.wire('loose', 'tint', 'source');
    g.put('lit', 14, 2.2, 'litpoints', { params: { size: 1 } }); g.wire('tint', 'lit', 'points'); g.wire('view', 'lit', 'camera'); g.wire(['plate', 'surface'], 'lit', 'surface'); g.wire(['in', 'surface'], 'lit', 'surface2'); g.wire(['in', 'surface2'], 'lit', 'surface3'); g.wire(['in', 'around'], 'lit', 'around');
    for (const k of ['size', 'heap', 'shine', 'light', 'blur']) g.knob(k, 'lit'); g.knob('wide', 'lit', 'pile', [0, 16]);
    // One slider for the whole mood: a hard sun that burns out, or a wide soft light with little contrast.
    g.knob('mellow', 'lit', 'strength', [3.6, 1.2]); g.knob('mellow', 'lit', 'soft', [0.1, 0.9]); g.knob('mellow', 'lit', 'rim', [0.5, 0]); g.knob('mellow', 'lit', 'sky', [0.15, 0.45]);
    g.put('out', 15, 2.2, 'subout', { ports: [{ name: 'out' }, { name: 'points' }, { name: 'camera' }] }); g.wire('view', 'out', 'camera'); g.wire('lit', 'out', 'out'); g.wire('tint', 'out', 'points');
    // The parts, by name.
    g.fold('shape', 'Figure', 'Where the plate stands still: the figure of "figure", and that of every chord in the sound', ['notes', 'rings', 'wave'], 2, 0.6);
    g.fold('ring', 'Kick Ring', 'A ring that grows from the middle at a kick in the sound or a click, with plumes in it: where the sand is thrown up', ['kick', 'kickring', 'hitring', 'either', 'where', 'plumes'], 3, 4.4);
    g.fold('finger', 'Mouse Spot', 'The place on the plate under the mouse, as a soft spot, and how much it moves', ['mouse', 'there', 'spot', 'moves'], 4, 7);
    g.fold('lie', 'Stay on Plate', 'Falls down, lies on the plate, and does not leave it', ['fall', 'floor', 'ground', 'edge', 'stay'], 7, 2.2);
    ['jostle', 'end', 'loose', 'tint', 'lit', 'out'].forEach((id, i) => { g.nodes[id].x = g.nodes.lie.x + 260 * (i + 1); });
    return { nodes: g.nodes, wires: g.wires };
  });
}
