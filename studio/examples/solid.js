// bbops live studio — Direction C, Fotostudio, solid forms: stone, metal, lamps.
// The list of all examples is made in ../examples.js.

import { w } from './shared.js';
import { panelOn } from './panel.js';

// The panes of "shatter", from the top one down: the stops of both of its Ramps.
const PALETTE = { stops: '5', interpolation: 'constant', low: [0.74, 0.57, 0.82], at0: 0, colour1: [0.23, 0.36, 1.0], at1: 0.125, colour2: [0.867, 1, 0.459], at2: 0.375, colour3: [1.0, 0.36, 0.2], at3: 0.625, high: [0.925, 0.886, 0.922], atHigh: 0.875 };
// The seconds from a click until the last piece of "shatter" has fallen out of the picture: only then the next pane is
// on top, and only then a click counts again ("wait" of the Button), so a pane always falls to its end.
const DOWN = 4.5;
// The strokes of "clay", as an agent writes them (agent.mjs --do "stroke …"): places on a lump of 40 % of the canvas
// height in the middle of a canvas of 16 by 9, x in % of the width, y and z in % of the height (sculpt.js).
const CLAY_WH = 16 / 9;
const onLump = (turn, up, out = 20) => { const a = (turn * Math.PI) / 180, b = (up * Math.PI) / 180; return [+(50 + (out * Math.cos(b) * Math.sin(a)) / CLAY_WH).toFixed(2), +(50 - out * Math.sin(b)).toFixed(2), +(out * Math.cos(b) * Math.cos(a)).toFixed(2)]; };
const clayStroke = (brush, radius, strength, places) => JSON.stringify({ brush, radius, strength, points: places.map((q, i) => [...q, 1, +(i / 30).toFixed(3)]) });
const CLAY = [
  clayStroke('add', 5, 0.9, Array.from({ length: 13 }, (_, i) => onLump(-60 + i * 10, 28))), // a brow from one side to the other
  clayStroke('add', 4, 1, Array.from({ length: 6 }, (_, i) => onLump(0, 22 - i * 6, 20.5))), // a nose down the middle
  clayStroke('carve', 4.5, 1, [onLump(-24, 12)]), clayStroke('carve', 4.5, 1, [onLump(24, 12)]), // two eyes
  clayStroke('carve', 3, 0.8, Array.from({ length: 9 }, (_, i) => onLump(-28 + i * 7, -22 - 6 * Math.sin((i / 8) * Math.PI)))), // a smile
  clayStroke('smooth', 9, 0.7, Array.from({ length: 7 }, (_, i) => onLump(-45 + i * 15, 30))), // the brow softer
].join('\n');

// The skeleton of the figure of "sweep3d" (places in % of the canvas height from its middle, y down): hips, chest and
// head, an arm held out on each side from shoulder to hand, a leg on each side; it holds at the hips, chest, head and
// feet. The two hands play a recording each, a loop of 2.4 seconds that flaps up and a little forward, then down and
// back; the left one half a loop later.
const FIGURE_PLACES = [[0, 18, 0], [0, 2, 0], [0, -19, 0], [12, -4, 0], [22, -4, 0], [33, -4, 0], [-12, -4, 0], [-22, -4, 0], [-33, -4, 0], [6, 20, 0], [6, 33, 0], [-6, 20, 0], [-6, 33, 0]];
const FIGURE_JOINS = [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [1, 6], [6, 7], [7, 8], [0, 9], [9, 10], [0, 11], [11, 12]];
const FIGURE_BONES = [...FIGURE_PLACES.map((p) => `p ${p.join(' ')} body`), ...FIGURE_JOINS.map(([i, j]) => `e ${i} ${j}`), 'h 0 1 2 10 12'].join('\n');
const STILL_FIGURE = [...FIGURE_PLACES.map((p) => `${p.join(' ')} ${p.join(' ')} 0 0 0 1`), ...FIGURE_JOINS.map(([i, j]) => `e ${i} ${j}`)].join('\n');
const FIGURE_PINS = ['0 18 0 1 0 18 0', '33 -4 0 0 33 -4 0', '-33 -4 0 0 -33 -4 0', '6 33 0 1 6 33 0', '-6 33 0 1 -6 33 0'].join('\n');
const SWEEP = Array.from({ length: 72 }, (_, k) => { const f = (k / 72) * 2 * Math.PI; return [31 - 3 * Math.cos(2 * f), -4 - 21 * Math.sin(f), 10 * Math.cos(f)].map((v) => Math.round(v * 100) / 100); }); // (30 places a second)
const FIGURE_TRACKS = [`r 1 2.4 1 0 0 0 ${SWEEP.flat().join(' ')}`, `r 2 2.4 1 0 1.2 0 ${SWEEP.map(([x, y, z]) => [-x, y, -z]).flat().join(' ')}`].join('\n');

export const EXAMPLES = {
  lamp: {
    title: 'Light: cut shapes under a lamp that follows the pointer',
    // Four shapes cut from card lie on a table, each higher than the one before: the Math takes the highest of
    // them as "height" for the Light Cast, and the Ramp gives every height its colour. The lamp is the "pos" of the
    // Pointer (switch on Play, M, so the canvas gets the mouse): the shadows turn away from it, longer for what stands
    // higher. Drag "height" of the Light for longer shadows, or "depth" of the Light Cast.
    ledger: { technique: 'light cast on cut shapes', ground: 'lilac', composition: 'scattered', motion: 'shadows swing', input: 'pointer' },
    wall: { at: 2.4, play: '0.2 move 30 30, 1.2 move 66 30, 2.3 move 55 42' },
    graph: {
      format: 2,
      nodes: {
        a1: { type: 'shape', x: 40, y: 60, params: { shape: 'star', points: 5, depth: 0.5, x: 21, y: 66, width: 46, height: 46, turn: 12, round: 0.1, edge: 0.5 } },
        a2: { type: 'shape', x: 40, y: 240, params: { shape: 'ring', x: 41, y: 31, width: 42, height: 42, line: 46, edge: 0.5 } },
        a3: { type: 'shape', x: 40, y: 420, params: { shape: 'gear', points: 9, depth: 0.3, hole: 0.3, x: 71, y: 63, width: 62, height: 62, edge: 0.5 }, drives: { turn: { source: 'time', shape: 'spin', every: 40, from: 0, to: 360 } } },
        a4: { type: 'shape', x: 40, y: 600, params: { shape: 'cross', depth: 0.62, x: 86, y: 22, width: 26, height: 26, turn: 20, edge: 0.5 } },
        m1: { type: 'math', x: 300, y: 240, params: { op: 'expression', expr: 'max(max(d * 0.25, c * 0.5), max(b * 0.75, a))' } },
        n2: { type: 'blur', x: 560, y: 60, params: { radius: 1.5, grid: 'fine' } },
        n3: { type: 'rampgen', x: 560, y: 300, params: { stops: '5', interpolation: 'constant', low: [0.74, 0.57, 0.82], at0: 0, colour1: [0.925, 0.886, 0.922], at1: 0.12, colour2: [0.867, 1, 0.459], at2: 0.37, colour3: [0.23, 0.36, 1.0], at3: 0.62, high: [0.031, 0.035, 0.043], atHigh: 0.87 } },
        p1: { type: 'pointer', x: 300, y: 560 },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { kind: 'sun', angle: 60, elevation: 60, colour: [0.8, 0.82, 1.0], intensity: 0.5, shadows: 'off' } },
        l2: { type: 'lightsrc', x: 820, y: 560, params: { x: 60, y: 36, height: 15, radius: 70, colour: [1.0, 0.95, 0.88], intensity: 2.4, softness: 0.3 } },
        n4: { type: 'lightcast', x: 1080, y: 60, params: { tone: 'true', depth: 7, bump: 1, sky: 0.3, tint: [0.9, 0.86, 1.0], specular: 0.12, rough: 0.6, grid: 'fine' } },
        n5: { type: 'output', x: 1340, y: 60 },
      },
      wires: [w('a1', 'out', 'm1', 'a'), w('a2', 'out', 'm1', 'b'), w('a3', 'out', 'm1', 'c'), w('a4', 'out', 'm1', 'd'), w('m1', 'out', 'n2', 'source'), w('m1', 'out', 'n3', 'source'),
        w('n2', 'out', 'n4', 'height'), w('n3', 'out', 'n4', 'source'),
        w('p1', 'pos', 'l2', 'pos'), w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n4', 'light'), w('n4', 'out', 'n5', 'source')],
    },
  },
  rock: {
    title: 'Displace: a ball becomes a rock, in three steps',
    // From left to right the same ball, three times. The first is as a Shape 3D makes it. The second went through a
    // Volume Displace with one layer of noise: its outline changes, and it throws a shadow on itself. The large one has three layers, and
    // a fine grain that is only light: a Noise on "reliefMap" of its Surface. Drag "amount" and "scale" of a Volume Displace.
    ledger: { technique: 'volume displace', ground: 'blue floor', composition: 'small to large', motion: 'turn', input: 'none' },
    wall: { at: 2 },
    graph: {
      format: 2,
      nodes: {
        b1: { type: 'shape3d', x: 40, y: 60, params: { shape: 'sphere', x: 20, y: 72, z: 14, width: 18, height: 18, depth: 18, colour: [0.8, 0.76, 0.82] } },
        b2: { type: 'shape3d', x: 40, y: 260, params: { shape: 'sphere', x: 35, y: 67, z: 2, width: 28, height: 28, depth: 28, colour: [0.8, 0.76, 0.82] } },
        b3: { type: 'shape3d', x: 40, y: 460, params: { shape: 'sphere', x: 64, y: 51, z: -10, width: 60, height: 60, depth: 60, colour: [0.8, 0.76, 0.82] },
          keys: { turn: [{ f: 0, v: -180, to: 'linear' }, { f: 2400, v: 180 }] }, after: { turn: 'loop' } },
        d2: { type: 'volumedisplace', x: 300, y: 260, params: { amount: 24, scale: 22, layers: '1', seed: 5 } },
        d3: { type: 'volumedisplace', x: 300, y: 460, params: { amount: 120, scale: 36, layers: '3', seed: 3 } },
        f1: { type: 'shape3d', x: 300, y: 660, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, colour: [0.23, 0.36, 1.0] } },
        v1: { type: 'volumecombine', x: 560, y: 60 },
        v2: { type: 'volumecombine', x: 560, y: 260 },
        v3: { type: 'volumecombine', x: 820, y: 460 },
        c1: { type: 'cameraview', x: 560, y: 660, params: { turn: 8, tilt: -20, distance: 230, fog: 0 } },
        s1: { type: 'volumesurface', x: 1080, y: 260, params: { steps: '128', grid: 'fine' } },
        s2: { type: 'volumesurface', x: 820, y: 60, params: { steps: '128', grid: 'fine' } },
        t1: { type: 'noise', version: 2, x: 820, y: 720, params: { scale: 50, speed: 0, layers: '5', seed: 4 } },
        m1: { type: 'map', version: 2, x: 1080, y: 560 },
        g1: { type: 'surface', x: 1340, y: 260, params: { relief: 12, gloss: 0.2, rough: 0.7, fresnel: 0.15 } },
        l1: { type: 'lightsrc', x: 1340, y: 660, params: { x: 22, y: -6, height: 90, radius: 200, colour: [1.0, 0.96, 0.9], intensity: 2.2, softness: 0.35 } },
        n5: { type: 'shade', x: 1600, y: 260, params: { secondary: 'cached', softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.2, rough: 0.7, environment: [0.8, 0.84, 1.0], ambient: 0.35, bounce: 0.6, denoise: 1, matte: 1, glass: 'real', glassShadow: 'clear' } },
        n6: { type: 'output', x: 1860, y: 260 },
      },
      wires: [w('b2', 'out', 'd2', 'volume'), w('b3', 'out', 'd3', 'volume'), w('b1', 'out', 'v1', 'a'), w('d2', 'out', 'v1', 'b'), w('v1', 'out', 'v2', 'a'), w('f1', 'out', 'v2', 'b'),
        w('v2', 'out', 'v3', 'a'), w('d3', 'out', 'v3', 'b'), w('d3', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('v2', 'out', 's2', 'volume'), w('c1', 'out', 's2', 'camera'),
        w('t1', 'out', 'm1', 'source'), w('s1', 'surface', 'm1', 'surface'), w('s1', 'surface', 'g1', 'surface'), w('m1', 'out', 'g1', 'reliefMap'),
        w('g1', 'surface', 'n5', 'surface'), w('s2', 'surface', 'n5', 'surface2'), w('v3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  avocado: {
    title: 'Mesh In: a model of your own in the light',
    // A glTF model (an avocado, CC0 1.0, from the Khronos sample models) becomes a volume with the colours of its picture.
    // From there on it is a volume like a Shape 3D: it turns, throws a shadow on the floor under it and is seen in it.
    // Choose your own .glb in "src" of the Mesh In, or drop one on the graph.
    ledger: { technique: 'mesh in', ground: 'lilac floor', composition: 'one object, mirrored', motion: 'turn', input: 'file' },
    wall: { at: 2 },
    graph: {
      format: 2, ground: '#bd91d2',
      nodes: {
        m1: { type: 'meshin', x: 40, y: 80, params: { src: 'meshes/avocado.glb', x: 50, y: 48, z: 6, size: 62, tilt: -8 },
          keys: { turn: [{ f: 0, v: -180, to: 'linear' }, { f: 1440, v: 180 }] }, after: { turn: 'loop' } },
        p1: { type: 'shape3d', x: 40, y: 420, params: { shape: 'box', x: 50, y: 80, z: 0, width: 4000, height: 3, depth: 4000, colour: [0.74, 0.57, 0.82] } },
        u1: { type: 'volumecombine', x: 300, y: 80 },
        c1: { type: 'cameraview', x: 300, y: 380, params: { turn: 0, tilt: -22, distance: 230, fog: 0 } },
        n2: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        s1: { type: 'surface', x: 820, y: 80, params: { gloss: 0.45, rough: 0.35, fresnel: 0.3 } },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 24, y: 4, height: 70, radius: 150, colour: [1.0, 0.95, 0.88], intensity: 2.4, softness: 0.35 } },
        l2: { type: 'lightsrc', x: 820, y: 640, params: { x: 82, y: 30, height: 40, radius: 110, colour: [0.78, 1.0, 0.2], intensity: 1.4, softness: 0.5 } },
        n5: { type: 'shade', x: 1080, y: 80, params: { tone: 'film', environment: [0.9, 0.86, 0.95], ambient: 0.5, reflections: 0.15 } },
        n6: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('m1', 'out', 'u1', 'a'), w('p1', 'out', 'u1', 'b'), w('u1', 'out', 'n2', 'volume'), w('c1', 'out', 'n2', 'camera'), w('n2', 'surface', 's1', 'surface'),
        w('s1', 'surface', 'n5', 'surface'), w('u1', 'out', 'n5', 'world'), w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  meshdrawn: {
    title: 'Render Mesh: a model drawn as triangles, lit like everything else',
    short: 'Mesh drawn', added: '2026-12-27',
    // The same avocado as "Mesh In", but drawn from its triangles: the outline is as sharp as the model and its picture
    // keeps every detail. Render Mesh gives a surface like Volume Surface does, so the one Shade lights the avocado and
    // the floor with the same lamps. The volume of the Mesh In is still there: it is the world for shadows and mirrors.
    ledger: { technique: 'render mesh', ground: 'lilac floor', composition: 'one object, mirrored', motion: 'turn', input: 'file' },
    tips: [
      { at: 'r1', text: 'Facets: flat shows every triangle, smooth rounds them. Give the Mesh In your own .glb to draw it the same way.' },
      { at: 'n5', text: 'One Shade for both: the mesh and the floor share the lamps, the shadow and the mirror.' },
    ],
    graph: {
      format: 2, ground: '#bd91d2',
      nodes: {
        m1: { type: 'meshin', x: 40, y: 80, params: { src: 'meshes/avocado.glb', x: 50, y: 48, z: 6, size: 62, tilt: -8 },
          keys: { turn: [{ f: 0, v: -180, to: 'linear' }, { f: 1440, v: 180 }] }, after: { turn: 'loop' } },
        p1: { type: 'shape3d', x: 40, y: 420, params: { shape: 'box', x: 50, y: 80, z: 0, width: 4000, height: 3, depth: 4000, colour: [0.74, 0.57, 0.82] } },
        u1: { type: 'volumecombine', x: 300, y: 260 },
        c1: { type: 'cameraview', x: 300, y: 500, params: { turn: 0, tilt: -22, distance: 230, fog: 0 } },
        r1: { type: 'rendermesh', x: 560, y: 80 },
        n2: { type: 'volumesurface', x: 560, y: 380, params: { steps: '128', grid: 'fine' } },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 24, y: 4, height: 70, radius: 150, colour: [1.0, 0.95, 0.88], intensity: 2.4, softness: 0.35 } },
        l2: { type: 'lightsrc', x: 820, y: 640, params: { x: 82, y: 30, height: 40, radius: 110, colour: [0.78, 1.0, 0.2], intensity: 1.4, softness: 0.5 } },
        n5: { type: 'shade', x: 1080, y: 80, params: { tone: 'film', environment: [0.9, 0.86, 0.95], ambient: 0.5, reflections: 0.15 } },
        n6: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('m1', 'mesh', 'r1', 'mesh'), w('c1', 'out', 'r1', 'camera'), w('p1', 'out', 'n2', 'volume'), w('c1', 'out', 'n2', 'camera'),
        w('r1', 'surface', 'n5', 'surface'), w('n2', 'surface', 'n5', 'surface2'), w('m1', 'out', 'u1', 'a'), w('p1', 'out', 'u1', 'b'), w('u1', 'out', 'n5', 'world'),
        w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  panelcube: {
    title: 'Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light',
    short: 'Panel cube', added: '2026-12-28',
    // The SOP layer: a Shape 3D box as polygons (its "mesh"), a third of its faces chosen at random (Mesh Group), and those
    // pushed out with walls around them (Poly Extrude) as far as a Falloff in space says, which moves through the cube. All
    // of it is worked out in the kernel of the Render Mesh at every frame: a slider moves it in the next one. One Shade
    // lights the cube and its floor, with sharp shadows of the triangles.
    ledger: { technique: 'mesh nodes, poly extrude', ground: 'dark studio', composition: 'one object on a floor', motion: 'falloff sweep', input: 'none' },
    tips: [
      { at: 'pe', text: 'Distance, inset and twist work on every chosen face. Wire a sound into distance for faces that pulse.' },
      { at: 'g1', text: 'Part and seed choose other faces; "facing" chooses by the way they face.' },
      { at: 'cube', text: 'Columns and rows (tab Mesh) make more, smaller panels.' },
    ],
    graph: {
      format: 2, ground: '#15161a',
      nodes: {
        cube: { type: 'shape3d', x: 40, y: 80, params: { shape: 'box', x: 50, y: 50, z: 0, width: 34, height: 34, depth: 34, tilt: -18, columns: 6, rows: 6, colour: [0.82, 0.82, 0.8], zero: 'nothing' },
          keys: { turn: [{ f: 0, v: 0, to: 'linear' }, { f: 1440, v: 360 }] }, after: { turn: 'loop' } },
        g1: { type: 'meshgroup', x: 300, y: 80, params: { by: 'random', part: 0.4, seed: 3 } },
        f1: { type: 'falloff', x: 300, y: 300, params: { in: 'space', solid: 'sphere', y: 50, z: 0, width: 18, height: 18, depth: 18, reach: 160, ease: 'smooth' },
          keys: { x: [{ f: 0, v: 20, to: 'smooth' }, { f: 360, v: 80, to: 'smooth' }, { f: 720, v: 20 }] }, after: { x: 'loop' } },
        pe: { type: 'polyextrude', x: 560, y: 80, params: { distance: 7, inset: 0.18, only: 'group', numbers: 'kept' } },
        mc: { type: 'meshcolor', x: 820, y: 80, params: { colour: [0.78, 1.0, 0.2], only: 'group' } },
        floor: { type: 'shape3d', x: 560, y: 360, params: { shape: 'box', x: 50, y: 78, width: 600, height: 2, depth: 600, columns: 1, rows: 1, colour: [0.32, 0.33, 0.36], zero: 'nothing' } },
        mm: { type: 'meshmerge', x: 1080, y: 80 },
        c1: { type: 'cameraview', x: 1080, y: 360, params: { turn: 0, tilt: -20, distance: 230, fog: 0 } },
        rm: { type: 'rendermesh', x: 1340, y: 80, params: { bake: 'auto', facets: 'flat' } },
        l1: { type: 'lightsrc', x: 1340, y: 360, params: { kind: 'sun', angle: -130, elevation: 48, colour: [1.0, 0.96, 0.9], intensity: 1.6, softness: 0.2 } },
        sh: { type: 'shade', x: 1600, y: 80, params: { tone: 'film', environment: [0.42, 0.45, 0.52], ambient: 0.35, pointShadows: 0.85, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked' } },
        o: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('cube', 'mesh', 'g1', 'mesh'), w('g1', 'mesh', 'pe', 'mesh'), w('f1', 'out', 'pe', 'amount'), w('pe', 'mesh', 'mc', 'mesh'), w('mc', 'mesh', 'mm', 'a'), w('floor', 'mesh', 'mm', 'b'),
        w('mm', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  viewlook: {
    title: 'Viewport Look: a tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group',
    short: 'Viewport look', added: '2027-01-01',
    // The viewport blocks (plan/viewport-1-jan-2027.md): the Render Mesh draws the faces of its polygons as wire (not the
    // triangles they are cut into) and colours them by the group they are in; the recipe Viewport Look lights them with a
    // fast light that goes with the view, darker seams from the depth and lines on the outline and the creases (from the
    // normal and the id of the Render Mesh). No rays through the world: it stays quick while you turn it.
    ledger: { technique: 'viewport look, wireframe, group colours', ground: 'light studio', composition: 'one object', motion: 'turn', input: 'none' },
    tips: [
      { at: 'vl', text: 'Its presets: Solid, Clay, Studio, Technical and Ink. "lines" 0 leaves the lines out.' },
      { at: 'rm', text: 'wire: faces or triangles; colours: by group, by object, or those of the file.' },
    ],
    graph: {
      format: 2, ground: '#e9e7ea',
      nodes: {
        block: { type: 'shape3d', x: 40, y: 80, params: { shape: 'box', x: 50, y: 50, z: 0, width: 30, height: 46, depth: 30, tilt: -16, columns: 4, rows: 6, colour: [0.82, 0.82, 0.8], zero: 'nothing' },
          keys: { turn: [{ f: 0, v: 0, to: 'linear' }, { f: 1440, v: 360 }] }, after: { turn: 'loop' } },
        g1: { type: 'meshgroup', x: 300, y: 80, params: { by: 'random', part: 0.35, seed: 5 } },
        pe: { type: 'polyextrude', x: 560, y: 80, params: { distance: 5, inset: 0.2, only: 'group', numbers: 'kept' } },
        c1: { type: 'cameraview', x: 560, y: 320, params: { turn: 0, tilt: -18, distance: 230, fog: 0 } },
        rm: { type: 'rendermesh', x: 820, y: 80, params: { facets: 'flat', wire: 'faces', colours: 'groups', wireWidth: 1 } },
        vl: { type: 'viewportlook', x: 1080, y: 80, params: { fill: 0.8, brightness: 0.8, occlusion: 0.4, lines: 1, width: 1 } },
        o: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('block', 'mesh', 'g1', 'mesh'), w('g1', 'mesh', 'pe', 'mesh'), w('pe', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'),
        w('rm', 'surface', 'vl', 'surface'), w('rm', 'normal', 'vl', 'normal'), w('rm', 'id', 'vl', 'id'), w('vl', 'out', 'o', 'source')],
    },
  },
  inkshapes: {
    title: 'Outline and Screen AO: soft shapes in ink, their folds darkened from the depth alone',
    short: 'Ink shapes', added: '2027-01-01',
    // Two blocks that need only a picture and its depth (plan/viewport-1-jan-2027.md): Screen AO darkens where something
    // stands up beside a pixel, Outline draws lines where the depth bends and the normal turns. They work on any Shade, a
    // Render Mesh, a Render Points, a Volume Surface: here a plain Shade of two joined shapes, lit by one lamp.
    ledger: { technique: 'outline, screen ambient occlusion', ground: 'paper', composition: 'two shapes', motion: 'turn', input: 'none' },
    tips: [
      { at: 'ao', text: 'Reach: low darkens only the seams, high whole corners.' },
      { at: 'ol', text: 'Outline from the depth, crease from the normal. Its "lines" output gives the lines alone.' },
    ],
    graph: {
      format: 2, ground: '#f3efe6',
      nodes: {
        a: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', x: 44, y: 52, width: 46, height: 46, depth: 46, tilt: 60, colour: [0.96, 0.94, 0.9] },
          keys: { turn: [{ f: 0, v: 0, to: 'linear' }, { f: 1440, v: 360 }] }, after: { turn: 'loop' } },
        b: { type: 'shape3d', x: 40, y: 320, params: { shape: 'sphere', x: 56, y: 50, width: 30, height: 30, depth: 30, colour: [0.96, 0.94, 0.9] } },
        j: { type: 'volumecombine', x: 300, y: 80, params: { mode: 'smooth', smooth: 6 } },
        c1: { type: 'cameraview', x: 300, y: 320, params: { tilt: -14, distance: 230, fog: 0 } },
        s: { type: 'volumesurface', x: 560, y: 80 },
        l1: { type: 'lightsrc', x: 560, y: 320, params: { kind: 'sun', angle: -120, elevation: 50, intensity: 1.4, softness: 0.3 } },
        sh: { type: 'shade', x: 820, y: 80, params: { tone: 'film', environment: [0.95, 0.93, 0.9], ambient: 0.35 } },
        ao: { type: 'screenao', x: 1080, y: 80, params: { strength: 1.2, reach: 24 } },
        ol: { type: 'outline', x: 1340, y: 80, params: { width: 2.5, colour: [0.1, 0.09, 0.08] } },
        o: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('a', 'out', 'j', 'a'), w('b', 'out', 'j', 'b'), w('j', 'out', 's', 'volume'), w('c1', 'out', 's', 'camera'),
        w('s', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'ao', 'source'), w('s', 'depth', 'ao', 'depth'),
        w('ao', 'out', 'ol', 'source'), w('s', 'depth', 'ol', 'depth'), w('s', 'normal', 'ol', 'normal'), w('ol', 'out', 'o', 'source')],
    },
  },
  patternon: {
    title: 'A pattern on a pattern: a line of points copied onto every point of a grid, each turned and grown where a Falloff passes',
    short: 'Pattern on pattern', added: '2026-12-28',
    // Copy to Points takes points as well as a mesh: a line of a Point Pattern (into "shape") stands on every point of a
    // grid (into "points"), out of its "points" output. A Point Code turns and grows the points of the grid by a Falloff
    // that wanders over them, and every line turns and grows with its point ("by size"). Render Points draws them all as one set.
    ledger: { technique: 'copy to points, points on points', ground: 'dark studio', composition: 'grid', motion: 'falloff wander', input: 'none' },
    tips: [
      { at: 'cp', text: 'The line goes into "shape", the grid into "points": the "points" output carries every copy, with @copy its number.' },
      { at: 'pc', text: 'q.turn of a point of the grid turns the line on it, q.size grows it.' },
    ],
    graph: {
      format: 2, ground: '#15161a', detail: 'fine',
      nodes: {
        ring: { type: 'pattern', x: 40, y: 80, params: { pattern: 'line', count: 7, width: 5, height: 5, size: 2.5, colour: [0.86, 1.0, 0.46] } },
        grid: { type: 'pattern', x: 40, y: 300, params: { pattern: 'grid', columns: 11, rows: 6, width: 150, height: 80, size: 2 } },
        f1: { type: 'falloff', x: 40, y: 520, params: { x: 30, y: 50, width: 30, height: 30, reach: 70, ease: 'smooth' }, drives: { x: { source: 'time', shape: 'pingpong', from: 20, to: 80, every: 10 } } },
        pc: { type: 'pointcode', x: 300, y: 300, params: { code: 'q.turn = a.x * 1.5708;\nq.size = 2.0 + a.x * 2.0;' } },
        cp: { type: 'copytopoints', x: 560, y: 80, params: { align: 'upright', spin: 0, bysize: 'yes', base: 2 } },
        rp: { type: 'renderpoints', x: 820, y: 80, params: { shape: 'glow', gain: 1.2, grid: 'picture' } },
        o: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('grid', 'out', 'pc', 'points'), w('f1', 'out', 'pc', 'a'), w('ring', 'out', 'cp', 'shape'), w('pc', 'out', 'cp', 'points'), w('cp', 'points', 'rp', 'points'), w('rp', 'out', 'o', 'source')],
    },
  },
  tower: {
    title: 'Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes',
    short: 'Group tower', added: '2026-12-28',
    // The group logic of the SOP layer in one chain. A Mesh Group takes the faces of a flat block that face up ("roof"); a
    // Poly Extrude pushes them out and names what it makes itself: "top" (the roofs) and "side" (the walls). A second one
    // works on "top" alone, smaller ("inset"). A Mesh Compact keeps only the triangles these two really made (each extrude has
    // room for seven times what comes in, mostly empty), so the next one starts from the real count. A third Mesh Group takes every other of those new tops ("index" within
    // "top"), and a last Poly Extrude raises those as far as a Falloff in space says, which wanders over the block. Mesh
    // Color paints the last tops. Choose a Mesh Group: its faces show tinted in the picture.
    ledger: { technique: 'mesh groups, poly extrude chain', ground: 'dark studio', composition: 'one object on a floor', motion: 'falloff wander', input: 'none' },
    tips: [
      { at: 'g1', text: 'facing up: the roof of the block. Try "box" or "code" (P.x > 0.0) for other faces.' },
      { at: 'mk', text: 'Mesh Compact: of the room for all those triangles it keeps the real ones. Without it the last extrude does not fit the Web.' },
      { at: 'g2', text: 'index within "top": every second of the new roofs. "every" 3 or "offset" 1 chooses others.' },
      { at: 'p3', text: 'Only the group "spire", as far as the Falloff says.' },
    ],
    graph: {
      format: 2, ground: '#15161a', detail: 'fine',
      nodes: {
        block: { type: 'shape3d', x: 40, y: 80, params: { shape: 'box', x: 50, y: 62, z: 0, width: 60, height: 6, depth: 60, turn: 20, columns: 6, rows: 1, colour: [0.8, 0.8, 0.78], zero: 'nothing' } },
        g1: { type: 'meshgroup', x: 300, y: 80, params: { by: 'facing', facing: 'up', spread: 30, called: 'roof', mode: 'replace' } },
        p1: { type: 'polyextrude', x: 560, y: 80, params: { distance: 4, inset: 0.12, only: 'name', named: 'roof', numbers: 'kept' } },
        p2: { type: 'polyextrude', x: 820, y: 80, params: { distance: 3, inset: 0.3, only: 'name', named: 'top', numbers: 'kept' } },
        mk: { type: 'meshcompact', x: 1080, y: 80 },
        g2: { type: 'meshgroup', x: 1340, y: 80, params: { by: 'index', every: 2, offset: 0, within: 'top', called: 'spire', mode: 'replace' } },
        f1: { type: 'falloff', x: 1340, y: 320, params: { in: 'space', solid: 'sphere', y: 55, z: 0, width: 22, height: 40, depth: 22, reach: 140, ease: 'smooth' },
          drives: { x: { source: 'time', shape: 'pingpong', from: 28, to: 72, every: 12 } } },
        p3: { type: 'polyextrude', x: 1600, y: 80, params: { distance: 16, inset: 0.15, only: 'name', named: 'spire', numbers: 'kept' } },
        mc: { type: 'meshcolor', x: 1860, y: 80, params: { colour: [0.78, 1.0, 0.24], only: 'name', named: 'top' } },
        floor: { type: 'shape3d', x: 1860, y: 360, params: { shape: 'box', x: 50, y: 66, width: 600, height: 2, depth: 600, columns: 1, rows: 1, colour: [0.3, 0.31, 0.34], zero: 'nothing' } },
        mm: { type: 'meshmerge', x: 2120, y: 80 },
        c1: { type: 'cameraview', x: 2120, y: 360, params: { turn: 0, tilt: -28, distance: 210, fog: 0 }, drives: { turn: { source: 'time', shape: 'spin', every: 40, from: 0, to: 360 } } },
        rm: { type: 'rendermesh', x: 2380, y: 80, params: { bake: 'auto', facets: 'flat' } },
        l1: { type: 'lightsrc', x: 2380, y: 360, params: { kind: 'sun', angle: -130, elevation: 50, colour: [1.0, 0.96, 0.9], intensity: 1.6, softness: 0.2 } },
        sh: { type: 'shade', x: 2640, y: 80, params: { tone: 'film', environment: [0.42, 0.45, 0.52], ambient: 0.35, pointShadows: 0.85, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked' } },
        o: { type: 'output', x: 2900, y: 80 },
      },
      wires: [w('block', 'mesh', 'g1', 'mesh'), w('g1', 'mesh', 'p1', 'mesh'), w('p1', 'mesh', 'p2', 'mesh'), w('p2', 'mesh', 'mk', 'mesh'), w('mk', 'mesh', 'g2', 'mesh'), w('g2', 'mesh', 'p3', 'mesh'), w('f1', 'out', 'p3', 'amount'),
        w('p3', 'mesh', 'mc', 'mesh'), w('mc', 'mesh', 'mm', 'a'), w('floor', 'mesh', 'mm', 'b'),
        w('mm', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  building: {
    title: 'A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit',
    short: 'Building', added: '2027-01-01',
    // One box of twelve triangles. A Mesh Group takes its walls (the faces that do not face up or down); Poly Divide cuts
    // every wall into "rows" by "columns" cells that stand level on each wall (rows are floors) and names them (firstrow,
    // lastrow, evenrows, firstcol, lastcol, evencols). A Poly Extrude pushes every cell in a little ("distance" below 0)
    // and smaller ("inset"): a window in a frame. A Mesh Group takes some of those windows at random and deletes their
    // pane, so you look into the building, where a second box glows: those are the lit windows. The ground floor
    // (firstrow) is darker glass. Drag to turn the building.
    ledger: { technique: 'poly divide, poly extrude, mesh groups, glow', ground: 'dusk', composition: 'one building on a floor', motion: 'slow turn', input: 'pointer' },
    tips: [
      { at: 'pd', text: 'Poly Divide: rows are floors, columns the windows on a floor, level on every wall. Only on the group "walls", so roof and floor stay one face.' },
      { at: 'pe', text: 'Poly Extrude below 0: every cell goes in, and "inset" leaves a frame. Its "top" is the pane of each window.' },
      { at: 'gl', text: 'Some panes at random ("part", "seed") are deleted: behind them the glowing core shows, a lit window.' },
      { at: 'mc', text: 'Mesh Color on "firstrow": the ground floor darker. Try "evenrows" or "lastcol".' },
    ],
    graph: panelOn({
      format: 2, ground: '#2a2740', detail: 'fine',
      nodes: {
        bx: { type: 'shape3d', x: 40, y: 80, params: { shape: 'box', x: 50, y: 58, z: 0, width: 34, height: 56, depth: 24, columns: 1, rows: 1, colour: [0.86, 0.83, 0.88], zero: 'nothing' } },
        gw: { type: 'meshgroup', x: 300, y: 80, params: { by: 'code', code: 'abs(N.y) < 0.5', called: 'walls', mode: 'replace' } },
        pd: { type: 'polydivide', x: 560, y: 80, params: { rows: 12, columns: 6, only: 'name', named: 'walls' } },
        pe: { type: 'polyextrude', x: 820, y: 80, params: { distance: -0.9, inset: 0.3, only: 'name', named: 'walls', numbers: 'kept' } },
        mc: { type: 'meshcolor', x: 1080, y: 80, params: { colour: [0.36, 0.34, 0.42], only: 'name', named: 'firstrow' } },
        mg: { type: 'meshcolor', x: 1340, y: 80, params: { colour: [0.2, 0.2, 0.28], only: 'name', named: 'top' } },
        gl: { type: 'meshgroup', x: 1600, y: 80, params: { by: 'random', part: 0.3, seed: 4, within: 'top', then: 'delete', called: 'lit', mode: 'replace' } },
        core: { type: 'shape3d', x: 1600, y: 320, params: { shape: 'box', x: 50, y: 58, z: 0, width: 31, height: 54, depth: 21, columns: 1, rows: 1, colour: [0.78, 1.0, 0.24], glow: 1.5, zero: 'nothing' } },
        floor: { type: 'shape3d', x: 1600, y: 540, params: { shape: 'box', x: 50, y: 87, width: 600, height: 2, depth: 600, columns: 1, rows: 1, colour: [0.2, 0.2, 0.26], zero: 'nothing' } },
        mm: { type: 'meshmerge', x: 1860, y: 80 },
        mm2: { type: 'meshmerge', x: 2120, y: 80 },
        c1: { type: 'cameraview', x: 2120, y: 360, params: { turn: 35, tilt: -16, distance: 190, fog: 0, hand: 'orbit' }, drives: { turn: { source: 'time', shape: 'spin', every: 60, from: 35, to: 395 } } },
        rm: { type: 'rendermesh', x: 2380, y: 80, params: { bake: 'auto', facets: 'flat' } },
        l1: { type: 'lightsrc', x: 2380, y: 360, params: { kind: 'sun', angle: -140, elevation: 22, colour: [1.0, 0.74, 0.62], intensity: 0.9, softness: 0.2 } },
        sh: { type: 'shade', x: 2640, y: 80, params: { tone: 'film', environment: [0.42, 0.4, 0.6], ambient: 0.3, pointShadows: 0.85, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', rayLook: 'surface', bounceFilter: 'edges', bounceSteps: 'every 4th step', glowLamps: 'asked', glowRays: 'asked', smokeLight: 'map', fieldat: 'each' } },
        o: { type: 'output', x: 2900, y: 80, params: { denoise: 'on' } },
      },
      wires: [w('bx', 'mesh', 'gw', 'mesh'), w('gw', 'mesh', 'pd', 'mesh'), w('pd', 'mesh', 'pe', 'mesh'), w('pe', 'mesh', 'mc', 'mesh'), w('mc', 'mesh', 'mg', 'mesh'), w('mg', 'mesh', 'gl', 'mesh'),
        w('gl', 'mesh', 'mm', 'a'), w('core', 'mesh', 'mm', 'b'), w('mm', 'mesh', 'mm2', 'a'), w('floor', 'mesh', 'mm2', 'b'),
        w('mm2', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    }, [['pd', 'rows', { label: 'floors', tab: 'Building' }], ['pd', 'columns', { tab: 'Building' }], ['gl', 'seed', { label: 'lit windows', tab: 'Building' }], ['gl', 'part', { label: 'how many lit', tab: 'Building' }]]),
  },
  tree: {
    title: 'A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind',
    short: 'Tree', added: '2027-01-01',
    // Branches grows a trunk that forks "levels" times (the preset Tree), as real tubes: groups stem, limbs and tips, a
    // colour from the trunk to the tips. Its "points" are the leaves: a place, a way and a size each. Copy to Points puts
    // a small flat oval on every one of them, as large as its point ("by size") and in its colour ("tint"). Mesh Compact
    // keeps only the real triangles (the copies are counted for every row of the cook), so the tree fits the Web, and a
    // Mesh Deform with a slow noise is the wind, more at the top (a Falloff in space). Drag to turn the tree.
    ledger: { technique: 'branches, copy to points, mesh compact, mesh deform', ground: 'lavender studio', composition: 'one tree on a floor', motion: 'wind', input: 'pointer' },
    tips: [
      { at: 'br', text: 'Branches: "seed" is another tree, "levels" and "count" how it forks. Its presets make coral, roots, lightning and veins of the same block.' },
      { at: 'cp', text: 'A leaf on every leaf point: "by size" makes it as large as the point ("leaf size" of Branches), "tint" gives it the leaf colour.' },
      { at: 'mk', text: 'Mesh Compact: of the room of all copies it keeps the real ones, so the wind after it moves only those. Branches has room for 65 536 rows on the Web ("triangles", tab Advanced): enough for 6 levels of 3 with the leaves, 7 on Desktop.' },
      { at: 'md', text: 'The wind: a slow noise, masked by the Falloff so the trunk stands still and the crown sways.' },
    ],
    graph: panelOn({
      format: 2, ground: '#e7dcea', detail: 'fine',
      nodes: {
        br: { type: 'branches', x: 40, y: 80, params: { levels: 5, count: 3, angle: 36, gravity: 0.15, taper: 0.55, length: 30, scale: 0.66, radius: 2.2, wander: 0.25, leaves: 7, leafsize: 7, y: 86, seed: 3,
          colour: [0.29, 0.22, 0.27], tipcolour: [0.55, 0.45, 0.6], leafcolour: [0.78, 1.0, 0.24] } },
        lf: { type: 'shape3d', x: 40, y: 320, params: { shape: 'sphere', width: 1.8, height: 3.2, depth: 0.4, columns: 6, rows: 4, colour: [1, 1, 1], zero: 'nothing' } },
        cp: { type: 'copytopoints', x: 300, y: 200, params: { align: 'normal', spin: 180, bysize: 'yes', base: 7, tint: 1 } },
        mm: { type: 'meshmerge', x: 560, y: 80 },
        mk: { type: 'meshcompact', x: 820, y: 80 },
        fo: { type: 'falloff', x: 820, y: 320, params: { in: 'space', solid: 'sphere', x: 50, y: 30, z: 0, width: 70, height: 50, depth: 70, reach: 40, ease: 'smooth', fieldat: 'each' } },
        md: { type: 'meshdeform', x: 1080, y: 80, params: { mode: 'noise', amount: 1.2, size: 30, speed: 0.35 } },
        floor: { type: 'shape3d', x: 1080, y: 320, params: { shape: 'box', x: 50, y: 87, width: 600, height: 2, depth: 600, columns: 1, rows: 1, colour: [0.86, 0.8, 0.88], zero: 'nothing' } },
        mm2: { type: 'meshmerge', x: 1340, y: 80 },
        c1: { type: 'cameraview', x: 1340, y: 360, params: { turn: 0, tilt: -8, distance: 165, fog: 0, hand: 'orbit' } },
        rm: { type: 'rendermesh', x: 1600, y: 80, params: { bake: 'auto', facets: 'smooth' } },
        l1: { type: 'lightsrc', x: 1600, y: 360, params: { kind: 'sun', angle: -120, elevation: 45, colour: [1.0, 0.96, 0.9], intensity: 1.5, softness: 0.25 } },
        sh: { type: 'shade', x: 1860, y: 80, params: { tone: 'film', environment: [0.8, 0.74, 0.85], ambient: 0.5, pointShadows: 0.85, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', rayLook: 'surface', bounceFilter: 'edges', bounceSteps: 'every 4th step', glowLamps: 'asked', glowRays: 'asked', smokeLight: 'map', fieldat: 'each' } },
        o: { type: 'output', x: 2120, y: 80, params: { denoise: 'on' } },
      },
      wires: [w('br', 'points', 'cp', 'points'), w('lf', 'mesh', 'cp', 'mesh'), w('br', 'mesh', 'mm', 'a'), w('cp', 'mesh', 'mm', 'b'), w('mm', 'mesh', 'mk', 'mesh'),
        w('mk', 'mesh', 'md', 'mesh'), w('fo', 'out', 'md', 'mask'), w('md', 'mesh', 'mm2', 'a'), w('floor', 'mesh', 'mm2', 'b'),
        w('mm2', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    }, [['br', 'seed', { tab: 'Tree' }], ['br', 'leaves', { tab: 'Tree' }], ['br', 'levels', { tab: 'Tree' }], ['br', 'gravity', { tab: 'Tree' }], ['md', 'amount', { label: 'wind', tab: 'Tree' }]]),
  },
  mirrored: {
    title: 'One block modelled, mirrored over X and Z into four, its panels pushed out where a Falloff passes; the roofs coloured by their group "top"',
    short: 'Mirrored', added: '2026-12-28',
    // Mesh Mirror makes four of one: the block (turned, off the middle) over the planes of X and Z through the middle of the
    // canvas, live, so a change to the block is a change to all four. The mirrored triangles face outwards as the block does
    // and are in the group "mirror". A Poly Extrude pushes out the faces of all four as far as a Falloff in space says,
    // which wanders round; Mesh Color paints the roofs it made. Turn the block (turn) or move it (x, z) and watch the rest.
    ledger: { technique: 'mesh mirror, poly extrude', ground: 'dark studio', composition: 'one object on a floor', motion: 'falloff wander', input: 'none' },
    tips: [
      { at: 'mx', text: 'X and Z on: four copies. Y as well makes eight; "keep" off leaves only the mirrored ones.' },
      { at: 'pe', text: 'Works on all four at once, and writes the groups "top" (the roofs) and "side" (the walls): their names are under Writes groups. "only" on name "mirror" pushes out the copies alone.' },
      { at: 'mc', text: 'Colours only the group "top" (only: name, named: top): pick another group in the list, "side" for the walls.' },
    ],
    graph: {
      format: 2, ground: '#15161a', detail: 'fine',
      nodes: {
        block: { type: 'shape3d', x: 40, y: 80, params: { shape: 'box', x: 43.5, y: 56, z: 10.5, width: 14, height: 12, depth: 14, turn: 20, columns: 3, rows: 1, colour: [0.8, 0.8, 0.78], zero: 'nothing' } },
        mx: { type: 'meshmirror', x: 300, y: 80, params: { x: 'on', z: 'on' } },
        f1: { type: 'falloff', x: 300, y: 320, params: { in: 'space', solid: 'sphere', y: 52, z: 0, width: 20, height: 30, depth: 20, reach: 140, ease: 'smooth' },
          drives: { x: { source: 'time', shape: 'pingpong', from: 38, to: 62, every: 10 } } },
        pe: { type: 'polyextrude', x: 560, y: 80, params: { distance: 4, inset: 0.2, numbers: 'kept' } },
        mc: { type: 'meshcolor', x: 820, y: 80, params: { colour: [0.78, 1.0, 0.24], only: 'name', named: 'top' } },
        floor: { type: 'shape3d', x: 820, y: 360, params: { shape: 'box', x: 50, y: 63, width: 600, height: 2, depth: 600, columns: 1, rows: 1, colour: [0.3, 0.31, 0.34], zero: 'nothing' } },
        mm: { type: 'meshmerge', x: 1080, y: 80 },
        c1: { type: 'cameraview', x: 1080, y: 360, params: { turn: 0, tilt: -32, distance: 95, fog: 0 }, drives: { turn: { source: 'time', shape: 'spin', every: 40, from: 0, to: 360 } } },
        rm: { type: 'rendermesh', x: 1340, y: 80, params: { bake: 'auto', facets: 'flat' } },
        l1: { type: 'lightsrc', x: 1340, y: 360, params: { kind: 'sun', angle: -130, elevation: 50, colour: [1.0, 0.96, 0.9], intensity: 1.6, softness: 0.2 } },
        sh: { type: 'shade', x: 1600, y: 80, params: { tone: 'film', environment: [0.42, 0.45, 0.52], ambient: 0.35, pointShadows: 0.85, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked' } },
        o: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('block', 'mesh', 'mx', 'mesh'), w('mx', 'mesh', 'pe', 'mesh'), w('f1', 'out', 'pe', 'amount'), w('pe', 'mesh', 'mc', 'mesh'), w('mc', 'mesh', 'mm', 'a'), w('floor', 'mesh', 'mm', 'b'),
        w('mm', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  twistedtitle: {
    title: 'A title as polygons that twists along its length, lit with sharp facets',
    short: 'Twisted title', added: '2026-12-28',
    // An Extrude gives its letters as polygons too (its "mesh"): the flat shape of the Text on a lattice of cells, front,
    // back and walls. Mesh Deform twists it around the line across, more the further along, and the way the faces face
    // follows the twist, so the light runs over the letters as they turn. Type another word: it follows at once.
    ledger: { technique: 'mesh nodes, extrude mesh, mesh deform', ground: 'lime', composition: 'one word', motion: 'twist', input: 'none' },
    tips: [
      { at: 't1', text: 'Type another word: the polygons follow the Text at once.' },
      { at: 'd1', text: 'Mode bend, taper or noise bends it in other ways; a Falloff in mask only a part.' },
    ],
    graph: {
      format: 2, ground: '#c8f03c',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, version: 2, params: { text: 'TWIST', size: 26, font: 'Anybody, system-ui, sans-serif', colour: [0.0314, 0.0353, 0.0431] } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 14, edge: 'smooth', x: 50, y: 50, turn: 0, tilt: 0, roll: 0, scale: 1 } },
        d1: { type: 'meshdeform', x: 560, y: 80, params: { mode: 'twist', axis: 'x', amount: 1.2 },
          keys: { amount: [{ f: 0, v: -3, to: 'smooth' }, { f: 300, v: 3, to: 'smooth' }, { f: 600, v: -3 }] }, after: { amount: 'loop' } },
        c1: { type: 'cameraview', x: 560, y: 320, params: { turn: 18, tilt: -14, distance: 230, fog: 0 } },
        rm: { type: 'rendermesh', x: 820, y: 80, params: { bake: 'auto', facets: 'as made' } },
        l1: { type: 'lightsrc', x: 820, y: 320, params: { x: 30, y: 10, height: 70, radius: 160, colour: [1.0, 1.0, 1.0], intensity: 2.2, softness: 0.3 } },
        sh: { type: 'shade', x: 1080, y: 80, params: { tone: 'film', environment: [0.85, 0.95, 0.6], ambient: 0.45, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked' } },
        o: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('e1', 'mesh', 'd1', 'mesh'), w('d1', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  jar: {
    title: 'Model: a jar of shapes with two handles, a carved band and a cutaway that shows its wall',
    short: 'Model jar', added: '2026-12-28',
    // The Model (double click it, or I) holds the jar as steps: a ball, a neck that joins it softly ("op b" union with a
    // blend), a rim, a handle that the mirror of the Deform doubles, a band that is grooved in and two dots that are
    // embossed. The Deform mirrors it in x, rounds every edge and makes it hollow ("shell"); the last step cuts a piece out
    // of the front, so the wall shows. Inside, the strip at the bottom lists the steps: click one to see the jar as it is there.
    ledger: { technique: 'model, volume combine per input, mirror, shell, round', ground: 'lilac floor', composition: 'one object', motion: 'camera turns', input: 'none' },
    tips: [
      { at: 'm', text: 'Double click to go inside: the strip at the bottom lists the steps. Escape comes back out.' },
      { at: 'c1', text: 'The camera turns slowly, so the cutaway and the hollow wall come round.' },
    ],
    graph: {
      format: 2, ground: '#bd91d1',
      nodes: {
        m: { type: 'subnet', kind: 'model', space: 'cm', title: 'Jar', x: 40, y: 80, params: { shell: 1.25, handles: 1.3889, x: 50, y: 50, z: 0, scale: 1 }, graph: { // (in cm of its own: Convert to cm at 1280 x 720)
          nodes: {
            in: { type: 'subin', x: -300, y: 0, ports: [], knobs: [{ name: 'shell', v: 1.25, min: 0, max: 55.5556, soft: [0, 5.5556], help: 'how thick the wall of the jar is, in cm' }, { name: 'handles', v: 1.3889, min: 0, max: 55.5556, soft: [0, 5.5556], help: 'how softly the handles join the jar, in cm' },
              { name: 'x', v: 50, min: -100, max: 200, soft: [0, 100], tab: 'Place', help: 'where the middle of the Model is on the canvas, in % of the canvas width' }, { name: 'y', v: 50, min: -100, max: 200, soft: [0, 100], tab: 'Place', help: 'where the middle of the Model is on the canvas, in % of the canvas height' },
              { name: 'z', v: 0, min: -400, max: 400, soft: [-100, 100], tab: 'Place', help: 'how far the middle of the Model is towards you, in % of the canvas height' }, { name: 'scale', v: 1, min: 0.01, max: 20, soft: [0.1, 4], tab: 'Place', help: 'how large one cm of the Model is on the canvas, in % of its height: 1 makes a part 30 cm tall 30 % of the canvas height, on every canvas' }] },
            body: { type: 'shape3d', x: 0, y: 0, params: { shape: 'sphere', y: 60, width: 40, colour: [0.925, 0.886, 0.922] } },
            neck: { type: 'shape3d', x: 0, y: 200, params: { shape: 'cylinder', y: 37, width: 17, height: 20, depth: 17, colour: [0.925, 0.886, 0.922] } },
            rim: { type: 'shape3d', x: 0, y: 400, params: { shape: 'torus', y: 27, width: 21, height: 21, depth: 5, tilt: 90, colour: [0.867, 1, 0.459] } },
            handle: { type: 'shape3d', x: 0, y: 600, params: { shape: 'torus', x: 69.5556, y: 47, width: 13, height: 13, depth: 4, colour: [1, 0.36, 0.2] } },
            band: { type: 'shape3d', x: 0, y: 800, params: { shape: 'box', y: 62, width: 80, height: 2.4, depth: 80 } },
            dot: { type: 'shape3d', x: 0, y: 1000, params: { shape: 'sphere', x: 60.6667, y: 51, z: 17, width: 6, colour: [0.867, 1, 0.459] } },
            join: { type: 'volumecombine', x: 300, y: 0, params: { opb: 'union', blendb: 3.3333, opc: 'union', blendc: 0.8333, opd: 'union', blendd: 1.3889, ope: 'groove', blende: 0.8333, opf: 'emboss', blendf: 0.6944 } },
            shape: { type: 'volumedeform', x: 560, y: 0, params: { twist: 0, mirror: 'x', round: 0.2778, shell: 1.25 } },
            cutter: { type: 'shape3d', x: 560, y: 220, params: { shape: 'box', x: 32.2222, y: 64, z: 22, width: 26, height: 30, depth: 30, round: 0.2 } },
            cut: { type: 'volumecombine', x: 820, y: 0, params: { opb: 'subtract', blendb: 0.4167 } },
            mesh: { type: 'volumetomesh', x: 1080, y: 220 },
            out: { type: 'subout', x: 1340, y: 0, ports: [{ name: 'volume' }, { name: 'mesh' }] },
          },
          wires: [w('body', 'out', 'join', 'a'), w('neck', 'out', 'join', 'b'), w('rim', 'out', 'join', 'c'), w('handle', 'out', 'join', 'd'), w('band', 'out', 'join', 'e'), w('dot', 'out', 'join', 'f'),
            w('join', 'out', 'shape', 'volume'), w('shape', 'out', 'cut', 'a'), w('cutter', 'out', 'cut', 'b'), w('cut', 'out', 'out', 'volume'), w('cut', 'out', 'mesh', 'volume'), w('mesh', 'mesh', 'out', 'mesh'),
            w('in', 'shell', 'shape', 'p:shell'), w('in', 'handles', 'join', 'p:blendd')],
        } },
        f1: { type: 'shape3d', x: 40, y: 420, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, colour: [0.74, 0.57, 0.82], zero: 'nothing' } },
        v1: { type: 'volumecombine', x: 300, y: 80 },
        c1: { type: 'cameraview', x: 300, y: 420, params: { tilt: -16, distance: 200, fog: 0 }, drives: { turn: { source: 'time', shape: 'pingpong', from: -40, to: 25, every: 16 } } },
        n3: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine', grain: 'blue', rays: 'exact', stop: 'skin' } },
        g1: { type: 'lightsrc', x: 560, y: 420, params: { x: 26, y: -20, height: 110, radius: 240, colour: [1.0, 0.97, 0.92], intensity: 2.3, softness: 0.3 } },
        n5: { type: 'shade', x: 820, y: 80, params: { secondary: 'cached', softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.3, rough: 0.5, environment: [0.95, 0.9, 0.97], ambient: 0.45, bounce: 0.6, denoise: 1, matte: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', bounceFilter: 'edges', glowLamps: 'asked' } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('m', 'volume', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('v1', 'out', 'n5', 'world'), w('g1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  bakedfield: {
    title: 'Model baked: two hundred copies of one mushroom, its mesh made once and drawn as triangles',
    short: 'Baked mushrooms', added: '2026-12-29',
    // A Model (double click it) made of a cap and a stem, its "output" on auto: its mesh is copied by a Copy to Points,
    // so it is baked, once, into a still copy and polygons at half the detail (level of detail on auto). A grid of two
    // hundred points is laid on the floor (a Point Code), the copy stands on each, turned another way, and one Render
    // Mesh draws them all into the Shade, with sharp shadows of the lamp (point shadows). Change the Model and the
    // copies follow when the new mesh is cooked; the old ones stay meanwhile.
    ledger: { technique: 'model, baked, level of detail, copy to points, mesh shadows', ground: 'lilac floor', composition: 'a field of many', motion: 'camera turns', input: 'none' },
    tips: [
      { at: 'm', text: 'output auto bakes this Model because its mesh is copied. Set it to live to see the cap and stem as they are worked out, or baked to keep it so.' },
      { at: 'gr', text: 'A grid of 20 by 10 points: each gets a mushroom. The Point Code lays it flat on the floor.' },
      { at: 'cp', text: 'scale is how large every copy is, spin how far each turns another way.' },
    ],
    graph: {
      format: 2, ground: '#bd91d1', detail: 'fine',
      nodes: {
        m: { type: 'subnet', kind: 'model', space: 'cm', title: 'Mushroom', x: 40, y: 80, params: { x: 50, y: 50, z: 0, scale: 1 }, graph: { // (in cm of its own: Convert to cm at 1280 x 720)
          nodes: {
            in: { type: 'subin', x: -300, y: 0, ports: [], knobs: [{ name: 'x', v: 50, min: -100, max: 200, soft: [0, 100], tab: 'Place', help: 'where the middle of the Model is on the canvas, in % of the canvas width' }, { name: 'y', v: 50, min: -100, max: 200, soft: [0, 100], tab: 'Place', help: 'where the middle of the Model is on the canvas, in % of the canvas height' },
              { name: 'z', v: 0, min: -400, max: 400, soft: [-100, 100], tab: 'Place', help: 'how far the middle of the Model is towards you, in % of the canvas height' }, { name: 'scale', v: 1, min: 0.01, max: 20, soft: [0.1, 4], tab: 'Place', help: 'how large one cm of the Model is on the canvas, in % of its height: 1 makes a part 30 cm tall 30 % of the canvas height, on every canvas' }] },
            cap: { type: 'shape3d', x: 0, y: 0, params: { shape: 'cut sphere', cut: 0.25, y: 40, width: 30, height: 30, depth: 30, colour: [0.867, 1, 0.459] } },
            stem: { type: 'shape3d', x: 0, y: 220, params: { shape: 'cylinder', y: 44, width: 10, height: 13, depth: 10, colour: [0.925, 0.886, 0.922] } },
            join: { type: 'volumecombine', x: 260, y: 0, params: { opb: 'union', blendb: 0.5556 } },
            shape: { type: 'volumedeform', x: 520, y: 0, params: { twist: 0 } },
            mesh: { type: 'volumetomesh', x: 780, y: 220, params: { detail: '128', bake: 'auto', lod: 'auto' } },
            out: { type: 'subout', x: 1040, y: 0, ports: [{ name: 'volume' }, { name: 'mesh' }] },
          },
          wires: [w('cap', 'out', 'join', 'a'), w('stem', 'out', 'join', 'b'), w('join', 'out', 'shape', 'volume'), w('shape', 'out', 'out', 'volume'),
            w('shape', 'out', 'mesh', 'volume'), w('mesh', 'mesh', 'out', 'mesh')],
        } },
        fl: { type: 'shape3d', x: 40, y: 420, params: { shape: 'box', y: 60, width: 260, height: 4, depth: 200, colour: [0.74, 0.57, 0.82], columns: 1, rows: 1, zero: 'nothing' } },
        gr: { type: 'pattern', x: 40, y: 640, params: { pattern: 'grid', columns: 20, rows: 10, width: 170, height: 90, size: 2 } },
        sc: { type: 'pointcode', x: 300, y: 860, params: { code: '// the grid of the canvas laid flat on the floor: its rows go back into the picture\nq.pos = vec3f(q.pos.x, U.grid.y * 0.58, (q.pos.y - U.grid.y * 0.5) * 1.4);' } },
        cp: { type: 'copytopoints', x: 560, y: 80, params: { align: 'upright', spin: 180, scale: 0.2 } },
        c1: { type: 'cameraview', x: 300, y: 640, params: { tilt: -24, distance: 190, fog: 0 }, drives: { turn: { source: 'time', shape: 'pingpong', from: -30, to: 30, every: 20 } } },
        rm: { type: 'rendermesh', x: 820, y: 80, params: { facets: 'smooth', cull: 'back' } },
        rf: { type: 'rendermesh', x: 820, y: 420, params: { cull: 'back' } },
        g1: { type: 'lightsrc', x: 820, y: 640, params: { x: 30, y: -10, height: 120, radius: 260, colour: [1.0, 0.97, 0.92], intensity: 2.3, softness: 0.25 } },
        sh: { type: 'shade', x: 1080, y: 80, params: { tone: 'film', gloss: 0.3, rough: 0.5, environment: [0.95, 0.9, 0.97], ambient: 0.5, matte: 1, pointShadows: 1, edges: 'smooth', denoise: 1, glass: 'real', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked', smokeLight: 'map' } },
        o: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('gr', 'out', 'sc', 'points'), w('m', 'mesh', 'cp', 'mesh'), w('sc', 'out', 'cp', 'points'), w('cp', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'),
        w('fl', 'mesh', 'rf', 'mesh'), w('c1', 'out', 'rf', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('rf', 'surface', 'sh', 'surface2'), w('g1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  clay: {
    title: 'Sculpt: a face pushed into a lump of clay, stroke after stroke, and back',
    short: 'Clay face', added: '2026-12-28',
    // A Sculpt without a volume in is a lump of clay. Its strokes are lines of text: a brow pushed out, a nose, two eyes
    // and a smile carved in, the brow smoothed. "played" goes from 0 to 1 and back, so the face is made and unmade, dab by
    // dab. In a Model, Clay (key 2) draws strokes like these by hand.
    ledger: { technique: 'sculpt, strokes as data, played', ground: 'lilac floor', composition: 'one object', motion: 'strokes play', input: 'none' },
    tips: [
      { at: 's', text: 'strokes holds every stroke as a line; played turns them back: give it keys, or drag it.' },
      { at: 'n3', text: 'The clay is kept in a box of cells: resolution on the Sculpt is how sharp it is.' },
    ],
    graph: {
      format: 2, detail: 'fine', ground: '#bd91d1',
      nodes: {
        s: { type: 'sculpt', x: 40, y: 80, params: { strokes: CLAY, lump: 40, resolution: '96' }, drives: { played: { source: 'time', shape: 'pingpong', from: 0, to: 1, every: 12 } } },
        f1: { type: 'shape3d', x: 40, y: 420, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, colour: [0.74, 0.57, 0.82], zero: 'nothing' } },
        v1: { type: 'volumecombine', x: 300, y: 80 },
        c1: { type: 'cameraview', x: 300, y: 420, params: { tilt: -8, distance: 200, fog: 0 } },
        n3: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine', rays: 'exact', stop: 'skin' } },
        g1: { type: 'lightsrc', x: 560, y: 420, params: { x: 30, y: -20, height: 110, radius: 240, colour: [1.0, 0.97, 0.92], intensity: 2.3, softness: 0.3 } },
        n5: { type: 'shade', x: 820, y: 80, params: { secondary: 'cached', softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.2, rough: 0.6, environment: [0.95, 0.9, 0.97], ambient: 0.45, bounce: 0.6, denoise: 1, matte: 1 } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('s', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('v1', 'out', 'n5', 'world'), w('g1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  beveltitle: {
    title: 'A title with a round bevel and a tube cut through it, cooked as polygons',
    short: 'Bevel title', added: '2026-12-28',
    // The Text is traced into curves (exact outlines, holes as holes), Bevel Extrude makes them a solid with a round bevel on
    // both faces, as a title of Cinema 4D, and Boolean cuts a tube of a Shape 3D through all the letters. Those two are
    // cooked in the background: a slider moved cooks them again while the one before stays. The camera moves live.
    ledger: { technique: 'cooked mesh, bevel extrude, boolean', ground: 'lime', composition: 'one word', motion: 'camera', input: 'none' },
    tips: [
      { at: 'be', text: 'bevel and rows round the edges; the cook takes a few ms, the one before stays drawn meanwhile.' },
      { at: 'bo', text: 'operation union joins the tube to the letters, intersect keeps only what they share.' },
    ],
    graph: {
      format: 2, ground: '#c8f03c', detail: 'fine',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, version: 2, params: { text: 'BEVEL', size: 36, font: 'Anybody, system-ui, sans-serif', colour: [0.0314, 0.0353, 0.0431] } },
        tr: { type: 'trace', x: 300, y: 80, params: { detail: 'large', simplify: 0.4, smallest: 0.5 } },
        be: { type: 'bevelextrude', x: 560, y: 80, params: { depth: 12, bevel: 1.4, rows: 5, colour: [0.93, 0.93, 0.9], material: 'soft plastic' } },
        tb: { type: 'shape3d', x: 560, y: 320, params: { shape: 'cylinder', width: 7, depth: 7, height: 110, roll: 90, columns: 48, rows: 1, zero: 'nothing' } },
        bo: { type: 'boolean', x: 820, y: 80, params: { op: 'subtract' } },
        c1: { type: 'cameraview', x: 820, y: 320, params: { turn: 16, tilt: -12, distance: 210, fog: 0 }, drives: { turn: { source: 'time', shape: 'pingpong', from: 18, to: -18, every: 12 } } },
        rm: { type: 'rendermesh', x: 1080, y: 80, params: { facets: 'as made' } },
        l1: { type: 'lightsrc', x: 1080, y: 320, params: { x: 28, y: 8, height: 80, radius: 160, colour: [1.0, 1.0, 1.0], intensity: 2.2, softness: 0.3 } },
        sh: { type: 'shade', x: 1340, y: 80, params: { tone: 'film', environment: [0.85, 0.95, 0.6], ambient: 0.45, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked' } },
        o: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('t1', 'out', 'tr', 'source'), w('tr', 'out', 'be', 'curves'), w('be', 'mesh', 'bo', 'a'), w('tb', 'mesh', 'bo', 'b'), w('bo', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  loud: {
    title: 'A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB',
    short: 'Loud title', added: '2026-12-28',
    // The yardstick of the SOP layer. The Text is traced and cooked into a solid with a round bevel (Bevel Extrude), a tube
    // is cut through it (Boolean): both in the background. Live after it: Poly Extrude pushes out only the group "front"
    // by a Spectrum of the sound (each face reads the band where it stands, low on the left), Mesh Color paints the group
    // "cut", and Mesh Out keeps every group as a part of the file. Beside it the same Text as a volume (Extrude) gives points on
    // its skin (Volume to Points), and those grow into moss (Points to Volume, goop), drawn by a Volume Surface into the same Shade.
    ledger: { technique: 'cooked mesh, groups, poly extrude on sound, volume to points, goop', ground: 'dark studio', composition: 'one word', motion: 'sound and growth', input: 'sound' },
    tips: [
      { at: 'pe', text: 'only name "front": the sides and the bevel stay; the Spectrum gives each face the band where it stands.' },
      { at: 'mo', text: 'Right click: Save mesh file. The groups front, back, bevel, side, cut and top are parts with a material each.' },
      { at: 'pv', text: 'scale grows the moss from nothing and back; the points lie on the skin of the letters.' },
    ],
    graph: {
      format: 2, ground: '#15161a', detail: 'fine',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, version: 2, params: { text: 'LOUD', size: 40, font: 'Anybody, system-ui, sans-serif', colour: [0.0314, 0.0353, 0.0431] } },
        tr: { type: 'trace', x: 300, y: 80, params: { detail: 'normal', simplify: 0.6, smallest: 0.5 } },
        be: { type: 'bevelextrude', x: 560, y: 80, params: { depth: 12, bevel: 1.2, rows: 2, colour: [0.93, 0.93, 0.9], material: 'soft plastic' } },
        tb: { type: 'shape3d', x: 560, y: 320, params: { shape: 'cylinder', width: 6, depth: 6, height: 110, roll: 90, columns: 32, rows: 1, zero: 'nothing', fieldat: 'each' } },
        bo: { type: 'boolean', x: 820, y: 80, params: { op: 'subtract' } },
        au: { type: 'audioin', x: 820, y: 320, params: { src: 'sounds/four-chords-120.mp3' } },
        sp: { type: 'spectrum', x: 1080, y: 320, params: { length: 0.05, range: 45, gain: 1.5 } },
        pe: { type: 'polyextrude', x: 1080, y: 80, params: { only: 'name', named: 'front', distance: 8, inset: 0.15, numbers: 'kept' } },
        mc: { type: 'meshcolor', x: 1340, y: 80, params: { only: 'name', named: 'cut', colour: [0.78, 0.94, 0.24] } },
        mo: { type: 'meshout', x: 1600, y: 80, params: { format: 'glb', name: 'loud' } },
        ex: { type: 'extrude', x: 300, y: 560, params: { depth: 12, round: 1, edge: 'smooth', x: 50, y: 50, turn: 0, tilt: 0, roll: 0, scale: 1, fieldat: 'each' } },
        vp: { type: 'volumetopoints', x: 560, y: 560, params: { count: 260, on: 'surface', size: 5, colours: 'own', colour: [0.78, 0.94, 0.24], seed: 4, width: 110, height: 50, depth: 30 } },
        pv: { type: 'pointstovolume', x: 820, y: 560, params: { as: 'goop', scale: 1, smooth: 10, tint: 'points', material: 'soft plastic' }, drives: { scale: { source: 'time', shape: 'pingpong', from: 0, to: 1.4, every: 8 } } },
        c1: { type: 'cameraview', x: 1340, y: 320, params: { turn: 18, tilt: -14, distance: 200, fog: 0 }, drives: { turn: { source: 'time', shape: 'pingpong', from: 20, to: -20, every: 14 } } },
        rm: { type: 'rendermesh', x: 1860, y: 80, params: { bake: 'auto', facets: 'as made' } },
        vs: { type: 'volumesurface', x: 1080, y: 560, params: { grid: 'picture', grain: 'blue', rays: 'walk', stop: 'skin' } },
        l1: { type: 'lightsrc', x: 1860, y: 320, params: { x: 28, y: 8, height: 80, radius: 160, colour: [1, 1, 1], intensity: 2.2, softness: 0.3 } },
        sh: { type: 'shade', x: 2120, y: 80, params: { tone: 'film', ambient: 0.4, edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', bounceFilter: 'edges', glowLamps: 'asked', fieldat: 'each' } },
        o: { type: 'output', x: 2380, y: 80 },
      },
      wires: [w('t1', 'out', 'tr', 'source'), w('tr', 'out', 'be', 'curves'), w('be', 'mesh', 'bo', 'a'), w('tb', 'mesh', 'bo', 'b'),
        w('au', 'audio', 'sp', 'audio'), w('bo', 'mesh', 'pe', 'mesh'), w('sp', 'out', 'pe', 'amount'), w('pe', 'mesh', 'mc', 'mesh'), w('mc', 'mesh', 'mo', 'mesh'),
        w('mo', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('t1', 'out', 'ex', 'distance'), w('ex', 'out', 'vp', 'volume'), w('vp', 'out', 'pv', 'points'),
        w('pv', 'out', 'vs', 'volume'), w('c1', 'out', 'vs', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('vs', 'surface', 'sh', 'surface2'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  polyrock: {
    title: 'A rock of distances made polygons with sharp facets, ready to save as a GLB',
    short: 'Poly rock', added: '2026-12-28',
    // A ball through a Volume Displace is a rock of distances. Volume to Mesh makes polygons of it (dual contouring, its
    // facets kept sharp by "hard"), and Mesh Out passes them on: right click on it, "Save mesh file", for Blender or a
    // game. A Poly Extrude after Volume to Mesh would work on the faces too. The camera turns; the cook is done once.
    ledger: { technique: 'volume to mesh, mesh out', ground: 'lime', composition: 'one object', motion: 'camera', input: 'none' },
    tips: [
      { at: 'vm', text: 'detail 48 gives large facets, 128 follows the noise closely; hard sets where an edge stays a line in the light.' },
      { at: 'mo', text: 'Right click: Save mesh file. GLB keeps colours and normals; the canvas is "metres" tall in the file.' },
    ],
    graph: {
      format: 2, ground: '#c8f03c', detail: 'fine',
      nodes: {
        s1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'sphere', width: 46, height: 40, depth: 44, zero: 'nothing' } },
        vd: { type: 'volumedisplace', x: 300, y: 80, params: { amount: 11, scale: 30, layers: '2', seed: 3 } },
        vm: { type: 'volumetomesh', x: 560, y: 80, params: { detail: '48', width: 76, height: 76, depth: 76, hard: 4, colour: [0.32, 0.31, 0.34], material: 'clay' } },
        mo: { type: 'meshout', x: 820, y: 80, params: { name: 'poly rock' } },
        c1: { type: 'cameraview', x: 820, y: 320, params: { turn: 20, tilt: -18, distance: 200, fog: 0 }, drives: { turn: { source: 'time', shape: 'spin', every: 30, from: 0, to: 360 } } },
        rm: { type: 'rendermesh', x: 1080, y: 80, params: { facets: 'as made' } },
        l1: { type: 'lightsrc', x: 1080, y: 320, params: { x: 26, y: 10, height: 80, radius: 160, colour: [1.0, 1.0, 1.0], intensity: 2.4, softness: 0.3 } },
        sh: { type: 'shade', x: 1340, y: 80, params: { tone: 'film', environment: [0.85, 0.95, 0.6], ambient: 0.45, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked' } },
        o: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('s1', 'out', 'vd', 'volume'), w('vd', 'out', 'vm', 'volume'), w('vm', 'mesh', 'mo', 'mesh'), w('mo', 'mesh', 'rm', 'mesh'), w('c1', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  island: {
    title: 'A low-poly island: turn it with the mouse, the lighthouse answers the pointer',
    short: 'Island', added: '2026-12-27',
    // A model of many named objects (made by tools/island.mjs, CC0), drawn as triangles with flat facets. The Camera has a
    // hand: drag to turn the island, the wheel or two fingers come nearer. Object Pick feels the lighthouse by its name:
    // the pointer over it turns on the warm light beside it. One Shade lights it all; the volume of the same Mesh In is
    // the world for the shadows.
    ledger: { technique: 'render mesh, object pick, camera hand', ground: 'sea', composition: 'island seen from above', motion: 'hand', input: 'pointer' },
    tips: [
      { at: 'pk', text: 'Type another name into object: houses, red house, boat, trees. A group of the file stands for all it holds.' },
      { at: 'c0', text: 'Hand: orbit turns the island with a drag. Set it to walk and mode to free to walk over it with W A S D.' },
    ],
    graph: {
      format: 2, ground: '#9fc6dc', detail: 'fine',
      nodes: {
        mi: { type: 'meshin', x: 40, y: 80, params: { src: 'meshes/island.glb', x: 50, y: 52, z: 0, size: 150 } },
        c0: { type: 'cameraview', x: 40, y: 420, params: { turn: 20, tilt: -38, distance: 300, fog: 0, hand: 'orbit', wheel: 'distance', pan: 'on' } },
        rm: { type: 'rendermesh', x: 300, y: 80, params: { facets: 'flat' } },
        pk: { type: 'objectpick', x: 560, y: 320, params: { object: 'lighthouse' } },
        fo: { type: 'follow', x: 820, y: 320, params: { time: 0.25 } },
        l1: { type: 'lightsrc', x: 820, y: 520, params: { x: 20, y: 5, height: 90, radius: 160, colour: [1.0, 0.96, 0.9], intensity: 2.2, softness: 0.3 } },
        l2: { type: 'lightsrc', x: 820, y: 720, params: { x: 64, y: 38, height: 30, radius: 45, colour: [1.0, 0.75, 0.35], intensity: 0, softness: 0.6 } },
        sh: { type: 'shade', x: 1080, y: 80, params: { tone: 'film', environment: [0.75, 0.85, 0.95], ambient: 0.55, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on' } },
        o: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('mi', 'mesh', 'rm', 'mesh'), w('c0', 'out', 'rm', 'camera'), w('rm', 'surface', 'sh', 'surface'), w('mi', 'out', 'sh', 'world'),
        w('rm', 'id', 'pk', 'id'), w('pk', 'over', 'fo', 'source'), { ...w('fo', 'out', 'l2', 'p:intensity'), range: [0, 3] },
        w('l2', 'light', 'l1', 'lights'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  forest: {
    title: 'A forest on the island: points on the land, a tree on every point',
    short: 'Forest island', added: '2026-12-27',
    // Scatter on Surface puts points on the ground of the island only ("on": ground), on the flat parts ("up"), and more
    // where the Noise is light (read from above). Copy to Points stands the little tree of tree.glb on every point, each
    // turned another way; it is one mesh, so one Render Mesh draws the whole forest. Drag to turn the island.
    ledger: { technique: 'scatter on surface, copy to points', ground: 'sea', composition: 'island seen from above', motion: 'hand', input: 'pointer' },
    tips: [
      { at: 'sc', text: 'Count is how many trees try a place; up keeps them off the slopes. Set on to beach for trees on the sand.' },
      { at: 'nz', text: 'The light parts of this Noise get trees, the dark parts stay open: change scale for larger woods.' },
    ],
    graph: {
      format: 2, ground: '#9fc6dc', detail: 'fine',
      nodes: {
        mi: { type: 'meshin', x: 40, y: 80, params: { src: 'meshes/island.glb', x: 50, y: 52, z: 0, size: 150 } },
        nz: { type: 'noise', version: 2, x: 40, y: 300, params: { scale: 260, seed: 3 } },
        sc: { type: 'scatteronsurface', x: 300, y: 300, params: { count: 500, on: 'ground', up: 0.8, seed: 2 } },
        tr: { type: 'meshin', x: 300, y: 520, params: { src: 'meshes/tree.glb', x: 50, y: 48, z: 0, size: 4 } },
        cp: { type: 'copytopoints', x: 560, y: 380, params: { align: 'upright', spin: 180 } },
        c0: { type: 'cameraview', x: 40, y: 560, params: { turn: 20, tilt: -38, distance: 300, fog: 0, hand: 'orbit', wheel: 'distance', pan: 'on' } },
        rm: { type: 'rendermesh', x: 560, y: 80 },
        rt: { type: 'rendermesh', x: 820, y: 380 },
        l1: { type: 'lightsrc', x: 820, y: 620, params: { x: 20, y: 5, height: 90, radius: 160, colour: [1.0, 0.96, 0.9], intensity: 2.2, softness: 0.3 } },
        sh: { type: 'shade', x: 1080, y: 80, params: { tone: 'film', environment: [0.75, 0.85, 0.95], ambient: 0.55, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on' } },
        o: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('mi', 'mesh', 'rm', 'mesh'), w('c0', 'out', 'rm', 'camera'), w('mi', 'mesh', 'sc', 'mesh'), w('nz', 'out', 'sc', 'density'),
        w('tr', 'mesh', 'cp', 'mesh'), w('sc', 'out', 'cp', 'points'), w('cp', 'mesh', 'rt', 'mesh'), w('c0', 'out', 'rt', 'camera'),
        w('rm', 'surface', 'sh', 'surface'), w('rt', 'surface', 'sh', 'surface2'), w('mi', 'out', 'sh', 'world'), w('l1', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  islandwalk: {
    title: 'Walk on the island: click the lighthouse, the houses and the boat',
    short: 'Island walk', added: '2026-12-27',
    // A low-poly world as a tool would hold it: one model (Mesh In), drawn as triangles (Render Mesh) into the one Shade,
    // with sharp shadows of the triangles from the sun (point shadows), a forest scattered on the ground and a tree copied
    // onto every point, Fog over all of it, and a Camera you walk with: W A S D or the arrows, drag to look around.
    // Five objects of the model are clickable: an Object Pick each, a Toggle, and a lamp that comes on beside it.
    ledger: { technique: 'mesh, object pick, scatter, copy to points, mesh shadows, fog, walk', ground: 'sea and sky', composition: 'first person on an island', motion: 'hand', input: 'pointer and keys' },
    tips: [
      { at: 'c0', text: 'hand walk: W A S D or the arrows to walk, drag to look around. pace is how fast.' },
      { at: 'plh', text: 'An Object Pick feels one object of the model by its name: click the lighthouse to turn its lamp on. Its x, y and z hang the lamp where the object stands, ahead and above put it in front.' },
      { at: 'sh', text: 'point shadows gives the triangles sharp shadows of the first Light, the sun.' },
      { at: 'fg', text: 'Fog lies over what the Shade lit, by its depth: far things fade into the air.' },
    ],
    graph: {
      format: 2, ground: '#a9c8dc', detail: 'fine',
      nodes: {
        mi: { type: 'meshin', x: 40, y: 80, params: { src: 'meshes/island.glb', x: 50, y: 52, z: 0, size: 150 } },
        c0: { type: 'cameraview', x: 40, y: 300, params: { mode: 'free', turn: 0, tilt: -12, right: -8, up: 2, back: 44, lens: 120, fog: 0, hand: 'walk', pace: 40 } },
        rm: { type: 'rendermesh', x: 300, y: 80, params: { facets: 'flat' } },
        nz: { type: 'noise', version: 2, x: 40, y: 520, params: { scale: 260, seed: 3, basis: 'simplex' } },
        sc: { type: 'scatteronsurface', x: 300, y: 520, params: { count: 400, on: 'ground', up: 0.8, seed: 2 } },
        tr: { type: 'meshin', x: 300, y: 740, params: { src: 'meshes/tree.glb', x: 50, y: 48, z: 0, size: 4 } },
        cp: { type: 'copytopoints', x: 560, y: 620, params: { align: 'upright', spin: 180 } },
        rt: { type: 'rendermesh', x: 560, y: 300, params: { facets: 'flat' } },
        l1: { type: 'lightsrc', x: 1600, y: 300, params: { kind: 'sun', angle: -110, elevation: 30, colour: [1.0, 0.95, 0.85], intensity: 1.5, softness: 0.2 } },
        sh: { type: 'shade', x: 820, y: 80, params: { tone: 'film', environment: [0.72, 0.82, 0.95], ambient: 0.25, pointShadows: 0.85, meshShadows: 'every lamp', matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on' } },
        fg: { type: 'fog', x: 1080, y: 80, params: { tone: 'film', amount: 0.15, colour: [0.72, 0.82, 0.95], reach: 600 } },
        o: { type: 'output', x: 1340, y: 80 },
        plh: { type: 'objectpick', x: 820, y: 520, params: { object: 'lighthouse', ahead: 7, above: 2 } },
        llh: { type: 'lightsrc', x: 1600, y: 520, params: { radius: 10, colour: [1.0, 0.8, 0.45], intensity: 0, softness: 0.5 } },
        prh: { type: 'objectpick', x: 820, y: 690, params: { object: 'red house', ahead: 7, above: 2 } },
        lrh: { type: 'lightsrc', x: 1600, y: 690, params: { radius: 10, colour: [1.0, 0.6, 0.4], intensity: 0, softness: 0.5 } },
        pbh: { type: 'objectpick', x: 820, y: 860, params: { object: 'blue house', ahead: 7, above: 2 } },
        lbh: { type: 'lightsrc', x: 1600, y: 860, params: { radius: 10, colour: [0.6, 0.75, 1.0], intensity: 0, softness: 0.5 } },
        pyh: { type: 'objectpick', x: 820, y: 1030, params: { object: 'yellow house', ahead: 7, above: 2 } },
        lyh: { type: 'lightsrc', x: 1600, y: 1030, params: { radius: 10, colour: [1.0, 0.9, 0.5], intensity: 0, softness: 0.5 } },
        pbt: { type: 'objectpick', x: 820, y: 1200, params: { object: 'boat', ahead: 6, above: 3 } },
        lbt: { type: 'lightsrc', x: 1600, y: 1200, params: { radius: 10, colour: [1.0, 0.85, 0.7], intensity: 0, softness: 0.5 } },
      },
      wires: [w('mi', 'mesh', 'rm', 'mesh'), w('c0', 'out', 'rm', 'camera'), w('mi', 'mesh', 'sc', 'mesh'), w('nz', 'out', 'sc', 'density'),
        w('tr', 'mesh', 'cp', 'mesh'), w('sc', 'out', 'cp', 'points'), w('cp', 'mesh', 'rt', 'mesh'), w('c0', 'out', 'rt', 'camera'),
        w('rm', 'surface', 'sh', 'surface'), w('rt', 'surface', 'sh', 'surface2'), w('llh', 'light', 'sh', 'light'), w('l1', 'light', 'lbt', 'lights'),
        w('sh', 'out', 'fg', 'source'), w('sh', 'depth', 'fg', 'depth'), w('c0', 'out', 'fg', 'camera'), w('fg', 'out', 'o', 'source'),
        w('rm', 'id', 'plh', 'id'), { ...w('plh', 'on', 'llh', 'p:intensity'), range: [0, 10] }, w('plh', 'x', 'llh', 'p:x'), w('plh', 'y', 'llh', 'p:y'), w('plh', 'z', 'llh', 'p:height'), w('mi', 'mesh', 'plh', 'mesh'),
        w('rm', 'id', 'prh', 'id'), { ...w('prh', 'on', 'lrh', 'p:intensity'), range: [0, 10] }, w('prh', 'x', 'lrh', 'p:x'), w('prh', 'y', 'lrh', 'p:y'), w('prh', 'z', 'lrh', 'p:height'), w('mi', 'mesh', 'prh', 'mesh'), w('lrh', 'light', 'llh', 'lights'),
        w('rm', 'id', 'pbh', 'id'), { ...w('pbh', 'on', 'lbh', 'p:intensity'), range: [0, 10] }, w('pbh', 'x', 'lbh', 'p:x'), w('pbh', 'y', 'lbh', 'p:y'), w('pbh', 'z', 'lbh', 'p:height'), w('mi', 'mesh', 'pbh', 'mesh'), w('lbh', 'light', 'lrh', 'lights'),
        w('rm', 'id', 'pyh', 'id'), { ...w('pyh', 'on', 'lyh', 'p:intensity'), range: [0, 10] }, w('pyh', 'x', 'lyh', 'p:x'), w('pyh', 'y', 'lyh', 'p:y'), w('pyh', 'z', 'lyh', 'p:height'), w('mi', 'mesh', 'pyh', 'mesh'), w('lyh', 'light', 'lbh', 'lights'),
        w('rm', 'id', 'pbt', 'id'), { ...w('pbt', 'on', 'lbt', 'p:intensity'), range: [0, 10] }, w('pbt', 'x', 'lbt', 'p:x'), w('pbt', 'y', 'lbt', 'p:y'), w('pbt', 'z', 'lbt', 'p:height'), w('mi', 'mesh', 'pbt', 'mesh'), w('lbt', 'light', 'lyh', 'lights')],
    },
  },
  islanddusk: {
    title: 'Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows',
    short: 'Island at dusk', added: '2026-12-27',
    // The island of Island walk at dusk. Glow Lamps finds the part of the model that glows (the lamp of the lighthouse,
    // its emission in the file) and makes it a lamp of a Light, so it lights the ground and the trees around it. The Shade
    // has "mesh shadows" on every lamp: the low sun, the lighthouse and the two lamps by the houses (click a house) all
    // throw sharp shadows of the triangles, from one map. Walk with W A S D, drag to look.
    ledger: { technique: 'glow lamps, mesh shadows of every lamp, object pick, scatter, copy to points, fog, walk', ground: 'dusk sky', composition: 'first person on an island', motion: 'hand', input: 'pointer and keys' },
    tips: [
      { at: 'gl', text: 'Glow Lamps: a point where the model glows (the lamp of the lighthouse). Wired into a Light it is a lamp: it lights what is around it.' },
      { at: 'sh', text: 'mesh shadows on every lamp: the sun and every lamp give the triangles a sharp shadow, all from one map.' },
      { at: 'prh', text: 'Click the red house or the blue house: a lamp comes on beside it, with sharp shadows of the trees.' },
    ],
    graph: {
      format: 2, ground: '#3d4a66', detail: 'fine',
      nodes: {
        mi: { type: 'meshin', x: 40, y: 80, params: { src: 'meshes/island.glb', x: 50, y: 52, z: 0, size: 150 } },
        c0: { type: 'cameraview', x: 40, y: 300, params: { mode: 'free', turn: 0, tilt: -12, right: -8, up: 2, back: 44, lens: 120, fog: 0, hand: 'walk', pace: 40 } },
        rm: { type: 'rendermesh', x: 300, y: 80, params: { facets: 'flat' } },
        nz: { type: 'noise', version: 2, x: 40, y: 520, params: { scale: 260, seed: 3, basis: 'simplex' } },
        sc: { type: 'scatteronsurface', x: 300, y: 520, params: { count: 400, on: 'ground', up: 0.8, seed: 2 } },
        tr: { type: 'meshin', x: 300, y: 740, params: { src: 'meshes/tree.glb', x: 50, y: 48, z: 0, size: 4 } },
        cp: { type: 'copytopoints', x: 560, y: 620, params: { align: 'upright', spin: 180 } },
        rt: { type: 'rendermesh', x: 560, y: 300, params: { facets: 'flat' } },
        l1: { type: 'lightsrc', x: 1600, y: 300, params: { kind: 'sun', angle: -150, elevation: 14, colour: [1.0, 0.62, 0.42], intensity: 0.5, softness: 0.15 } },
        gl: { type: 'glowlamps', x: 1340, y: 300 },
        lgl: { type: 'lightsrc', x: 1600, y: 520, params: { lamps: '1', radius: 20, colour: [1.0, 1.0, 1.0], intensity: 0.6, softness: 0.02 } },
        sh: { type: 'shade', x: 820, y: 80, params: { tone: 'film', environment: [0.3, 0.36, 0.55], ambient: 0.12, pointShadows: 0.9, meshShadows: 'every lamp', matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on' } },
        fg: { type: 'fog', x: 1080, y: 80, params: { tone: 'film', amount: 0.18, colour: [0.32, 0.36, 0.52], reach: 600 } },
        o: { type: 'output', x: 1340, y: 80 },
        prh: { type: 'objectpick', x: 820, y: 690, params: { object: 'red house', ahead: 7, above: 3 } },
        lrh: { type: 'lightsrc', x: 1600, y: 690, params: { radius: 5, colour: [1.0, 0.7, 0.45], intensity: 0, softness: 0.2 } },
        pbh: { type: 'objectpick', x: 820, y: 860, params: { object: 'blue house', ahead: 7, above: 3 } },
        lbh: { type: 'lightsrc', x: 1600, y: 860, params: { radius: 5, colour: [0.65, 0.8, 1.0], intensity: 0, softness: 0.2 } },
      },
      wires: [w('mi', 'mesh', 'rm', 'mesh'), w('c0', 'out', 'rm', 'camera'), w('mi', 'mesh', 'sc', 'mesh'), w('nz', 'out', 'sc', 'density'),
        w('tr', 'mesh', 'cp', 'mesh'), w('sc', 'out', 'cp', 'points'), w('cp', 'mesh', 'rt', 'mesh'), w('c0', 'out', 'rt', 'camera'),
        w('rm', 'surface', 'sh', 'surface'), w('rt', 'surface', 'sh', 'surface2'), w('lbh', 'light', 'sh', 'light'),
        w('mi', 'mesh', 'gl', 'mesh'), w('gl', 'out', 'lgl', 'points'), w('l1', 'light', 'lgl', 'lights'),
        w('sh', 'out', 'fg', 'source'), w('sh', 'depth', 'fg', 'depth'), w('c0', 'out', 'fg', 'camera'), w('fg', 'out', 'o', 'source'),
        w('rm', 'id', 'prh', 'id'), { ...w('prh', 'on', 'lrh', 'p:intensity'), range: [0, 1.5] }, w('prh', 'x', 'lrh', 'p:x'), w('prh', 'y', 'lrh', 'p:y'), w('prh', 'z', 'lrh', 'p:height'), w('mi', 'mesh', 'prh', 'mesh'), w('lgl', 'light', 'lrh', 'lights'),
        w('rm', 'id', 'pbh', 'id'), { ...w('pbh', 'on', 'lbh', 'p:intensity'), range: [0, 1.5] }, w('pbh', 'x', 'lbh', 'p:x'), w('pbh', 'y', 'lbh', 'p:y'), w('pbh', 'z', 'lbh', 'p:height'), w('mi', 'mesh', 'pbh', 'mesh'), w('lrh', 'light', 'lbh', 'lights')],
    },
  },
  rusted: {
    title: 'Weathering: iron letters that rust while you look',
    // The recipe Weathering: a Surface Flow lets rust start at the edges, in patches, and run down the letters in streaks;
    // a Surface Filter softens it over the shape. Press I on the recipe to see the blocks. Try its presets.
    ledger: { technique: 'surface flow', ground: 'warm grey floor', composition: 'close crop', motion: 'rust grows', input: 'none' },
    wall: { at: 6 },
    graph: {
      format: 2, ground: '#d9d4cc',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'bb', size: 78, weight: 800, font: 'Anybody', letters: 'never' } },
        n2: { type: 'extrude', x: 300, y: 80, params: { depth: 30, round: 2, grid: 'fine', edge: 'smooth', x: 54, y: 52, colour: [0.3, 0.31, 0.33] } },
        f1: { type: 'shape3d', x: 300, y: 420, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, colour: [0.85, 0.83, 0.8] } },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: 22, tilt: -14, distance: 240, fog: 0 } },
        r1: { type: 'weathering', x: 820, y: 80, params: { length: 300, speed: 120, amount: 0.3, spots: 14, light: -60, strength: 2.6 } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('t1', 'out', 'n2', 'distance'), w('n2', 'out', 'r1', 'volume'), w('f1', 'out', 'r1', 'world'), w('c1', 'out', 'r1', 'camera'), w('r1', 'out', 'n6', 'source')],
    },
  },
  chipped: {
    title: 'Damage: painted letters with broken edges',
    // Edge Damage breaks pieces out of the edges, and its "own colour" is what comes out under the paint. (Until 28 Dec
    // 2026 this was the node Volume Damage; the recipe is made of a Volume Measure, a Volume Noise and a Volume Combine.) The pointer says how
    // much is broken: left is nearly whole, right nearly all of the edges ("amount", with a range on the wire). Drag
    // "reach" for deeper bites and "scale" for longer ones.
    ledger: { technique: 'volume damage', ground: 'lavender floor', composition: 'close crop', motion: 'camera sway', input: 'pointer x' },
    wall: { at: 2.5, play: '0.3 move 30 50, 2 move 58 50' },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'bb', size: 78, weight: 800, font: 'Anybody', letters: 'never' } },
        n2: { type: 'extrude', x: 300, y: 80, params: { depth: 30, round: 2, grid: 'fine', edge: 'smooth', x: 56, y: 44, turn: 0, tilt: 0, roll: 0, scale: 1, colour: [0.031, 0.035, 0.043] } },
        p1: { type: 'pointer', x: 300, y: 420 },
        d1: { type: 'edgedamage', x: 560, y: 80, params: { amount: 0.6, reach: 6, scale: 24, colour: 'own colour' } },
        f1: { type: 'shape3d', x: 560, y: 420, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, colour: [0.925, 0.886, 0.922] } },
        v1: { type: 'volumecombine', x: 820, y: 80 },
        c1: { type: 'cameraview', x: 820, y: 420, params: { tilt: -20, distance: 210, fog: 0 }, keys: { turn: [{ f: 0, v: -34, to: 'ease' }, { f: 360, v: -14, to: 'ease' }, { f: 720, v: -34 }] }, after: { turn: 'loop' } },
        n3: { type: 'volumesurface', x: 1080, y: 80, params: { steps: '128', grid: 'fine' } },
        g1: { type: 'lightsrc', x: 1080, y: 460, params: { x: 18, y: -10, height: 90, radius: 220, colour: [1.0, 0.96, 0.9], intensity: 2.3, softness: 0.35 } },
        n5: { type: 'shade', x: 1340, y: 80, params: { secondary: 'cached', softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.9, rough: 0.25, environment: [0.9, 0.86, 0.95], ambient: 0.4, bounce: 0.6, denoise: 1, matte: 1, glass: 'real', glassShadow: 'clear' } },
        n6: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('t1', 'out', 'n2', 'distance'), w('n2', 'out', 'd1', 'volume'), { ...w('p1', 'x', 'd1', 'p:amount'), range: [0.15, 0.95] }, w('d1', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('v1', 'out', 'n5', 'world'), w('g1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  twisted: {
    title: 'Deform: a word that is wrung, slowly',
    // Volume Deform turns one end of the solid word against the other ("twist"), over its "length": the keys wring it
    // half a turn and let it go again. The word hangs above the floor, so the shadow shows the twist too. "bend" lays the same word round a ring.
    ledger: { technique: 'volume deform', ground: 'lime floor', composition: 'wide band', motion: 'wring', input: 'none' },
    wall: { at: 3.2 },
    graph: {
      format: 2, ground: '#ddff75',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'twist', size: 50, weight: 800, font: 'Anybody' } },
        n2: { type: 'extrude', x: 300, y: 80, params: { depth: 14, round: 3, grid: 'fine', edge: 'smooth', x: 50, y: 42, turn: 0, tilt: 0, roll: 0, scale: 1, colour: [0.16, 0.13, 0.5] } },
        d1: { type: 'volumedeform', x: 560, y: 80, params: { bend: 0, length: 150 },
          keys: { twist: [{ f: 0, v: -40, to: 'ease' }, { f: 420, v: 200, to: 'ease' }, { f: 840, v: -40 }] }, after: { twist: 'loop' } },
        f1: { type: 'shape3d', x: 560, y: 420, params: { shape: 'box', y: 80, width: 4000, height: 6, depth: 4000, colour: [0.867, 1, 0.459] } },
        v1: { type: 'volumecombine', x: 820, y: 80 },
        c1: { type: 'cameraview', x: 820, y: 420, params: { turn: 14, tilt: -22, distance: 230, fog: 0 } },
        n3: { type: 'volumesurface', x: 1080, y: 80, params: { steps: '128', grid: 'fine' } },
        g1: { type: 'lightsrc', x: 1080, y: 460, params: { x: 30, y: -20, height: 110, radius: 240, colour: [1.0, 0.97, 0.92], intensity: 2.3, softness: 0.3 } },
        n5: { type: 'shade', x: 1340, y: 80, params: { secondary: 'cached', softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.3, rough: 0.5, environment: [0.9, 0.95, 0.8], ambient: 0.4, bounce: 0.6, denoise: 1, matte: 1, glass: 'real', glassShadow: 'clear' } },
        n6: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('t1', 'out', 'n2', 'distance'), w('n2', 'out', 'd1', 'volume'), w('d1', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('v1', 'out', 'n5', 'world'), w('g1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  worn: {
    title: 'Masks: worn paint and dust on a gear',
    // Surface Masks finds the edges and the top of the gear. A Noise that lies on it through a Map breaks both up: where an edge
    // is worn the bare steel shows through the green paint, and pale dust lies on what faces up. Drag "width" and "strength" of the
    // Surface Masks, or "low" of the two Levels: that is how much is worn off and how much dust there is.
    // (The Cache keeps the Noise, which is read many times.)
    ledger: { technique: 'surface masks', ground: 'orange floor', composition: 'one object, lying', motion: 'object turns', input: 'none' },
    wall: { at: 2 },
    graph: {
      format: 2, ground: '#ff5c33',
      nodes: {
        n1: { type: 'shape', x: 40, y: 80, params: { shape: 'gear', points: 10, depth: 0.45, hole: 0.42, width: 66, height: 66 } },
        n2: { type: 'extrude', x: 300, y: 80, params: { depth: 17, round: 10, grid: 'fine', edge: 'smooth', x: 50, y: 50, tilt: 62, roll: 0, scale: 1.35 },
          keys: { turn: [{ f: 0, v: -28, to: 'ease' }, { f: 300, v: 20, to: 'ease' }, { f: 600, v: -28 }] }, after: { turn: 'loop' } },
        c1: { type: 'cameraview', x: 300, y: 420, params: { turn: 0, tilt: -24, distance: 230, fog: 0 } },
        n3: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        t1: { type: 'noise', version: 2, x: 560, y: 480, params: { scale: 60, speed: 0, layers: '6', seed: 7 } },
        k1: { type: 'surfacemasks', x: 820, y: 80, params: { width: 14, edge: 1.3, slope: 50, soft: 20 } },
        m1: { type: 'map', version: 2, x: 820, y: 420 },
        h1: { type: 'cache', x: 1080, y: 640, params: { grid: 'fine' } },
        a1: { type: 'math', x: 1080, y: 80, params: { op: 'expression', expr: 'a * 0.55 + (b - 0.5) * 1.6' } },
        a2: { type: 'math', x: 1080, y: 420, params: { op: 'expression', expr: 'a * (0.5 + (b - 0.5) * 2)' } },
        l1: { type: 'levels', x: 1340, y: 80, params: { low: 0.42, high: 0.5 } },
        l2: { type: 'levels', x: 1340, y: 420, params: { low: 0.3, high: 0.9 } },
        p1: { type: 'colour', x: 1340, y: 640, params: { colour: [0.1, 0.22, 0.19] } },
        p2: { type: 'colour', x: 1340, y: 860, params: { colour: [0.82, 0.83, 0.88] } },
        p3: { type: 'colour', x: 1600, y: 860, params: { colour: [0.925, 0.886, 0.922] } },
        b1: { type: 'blend', x: 1600, y: 420 },
        b2: { type: 'blend', x: 1860, y: 420, params: { amount: 0.75 } },
        f1: { type: 'shape3d', x: 300, y: 640, params: { shape: 'box', y: 80, width: 4000, height: 6, depth: 4000, colour: [1.0, 0.36, 0.2] } },
        v1: { type: 'volumecombine', x: 560, y: 760 },
        n4: { type: 'volumesurface', x: 820, y: 760, params: { steps: '128', grid: 'fine' } },
        r1: { type: 'math', x: 1860, y: 80, params: { op: 'expression', expr: '0.45 - a * 0.2 + b * 0.5' } },
        s1: { type: 'surface', x: 2120, y: 80, params: { gloss: 0.7, fresnel: 0.3, relief: -4 } },
        g1: { type: 'lightsrc', x: 2120, y: 460, params: { x: 24, y: 2, height: 70, radius: 140, colour: [1.0, 0.94, 0.86], intensity: 2.6, softness: 0.3 } },
        n5: { type: 'shade', x: 2380, y: 80, params: { softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', environment: [1.0, 0.9, 0.85], ambient: 0.4, bounce: 0.6, denoise: 1, matte: 1, glass: 'real', glassShadow: 'clear' } },
        n6: { type: 'output', x: 2640, y: 80 },
      },
      wires: [w('n1', 'distance', 'n2', 'distance'), w('n2', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'), w('n3', 'surface', 'k1', 'surface'), w('n3', 'surface', 'm1', 'surface'), w('t1', 'out', 'm1', 'source'),
        w('k1', 'edges', 'a1', 'a'), w('m1', 'out', 'h1', 'source'), w('h1', 'out', 'a1', 'b'), w('k1', 'above', 'a2', 'a'), w('h1', 'out', 'a2', 'b'), w('a1', 'out', 'l1', 'source'), w('a2', 'out', 'l2', 'source'),
        w('p1', 'out', 'b1', 'a'), w('p2', 'out', 'b1', 'b'), w('l1', 'out', 'b1', 'mask'), w('b1', 'out', 'b2', 'a'), w('p3', 'out', 'b2', 'b'), w('l2', 'out', 'b2', 'mask'),
        w('l1', 'out', 'r1', 'a'), w('l2', 'out', 'r1', 'b'), w('n3', 'surface', 's1', 'surface'), w('b2', 'out', 's1', 'source'), w('r1', 'out', 's1', 'roughMap'), w('l1', 'out', 's1', 'reliefMap'),
        w('n2', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('f1', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'), w('n4', 'surface', 'n5', 'surface2'),
        w('s1', 'surface', 'n5', 'surface'), w('v1', 'out', 'n5', 'world'), w('g1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  focus: {
    title: 'Depth of Field: a focus that travels down a row',
    // Seven solids stand in a row that runs away from you. The "depth" of the Volume Surface says how far each is, and the
    // Oscillator moves the "focus" of the Depth of Field from the nearest to the furthest and back: what stands in front
    // of it or behind it gets blurry. Drag "blur" for a wider lens, or unwire "focus" and choose it yourself.
    ledger: { technique: 'depth of field', ground: 'pale blue floor', composition: 'row into depth', motion: 'focus travels', input: 'none' },
    wall: { at: 2 },
    graph: {
      format: 2, ground: '#8daee1',
      nodes: {
        o0: { type: 'shape3d', x: 40, y: 60, params: { shape: 'torus', x: 16, y: 66, z: 62, width: 30, height: 30, depth: 11, colour: [0.867, 1, 0.459], turn: 55 } },
        o1: { type: 'shape3d', x: 40, y: 250, params: { shape: 'box', x: 29, y: 66, z: 29, width: 30, height: 30, depth: 30, colour: [0.23, 0.36, 1.0], turn: 30, round: 0.15 } },
        o2: { type: 'shape3d', x: 40, y: 440, params: { shape: 'sphere', x: 43, y: 66, z: -5, width: 30, height: 30, depth: 30, colour: [0.925, 0.886, 0.922] } },
        o3: { type: 'shape3d', x: 40, y: 630, params: { shape: 'cylinder', x: 56, y: 66, z: -38, width: 30, height: 30, depth: 30, colour: [0.031, 0.035, 0.043] } },
        o4: { type: 'shape3d', x: 40, y: 820, params: { shape: 'capsule', x: 69, y: 66, z: -71, width: 18, height: 30, depth: 30, colour: [0.74, 0.57, 0.82] } },
        o5: { type: 'shape3d', x: 40, y: 1010, params: { shape: 'box', x: 83, y: 66, z: -105, width: 30, height: 30, depth: 30, colour: [0.867, 1, 0.459], turn: -20, round: 0.5 } },
        o6: { type: 'shape3d', x: 40, y: 1200, params: { shape: 'torus', x: 96, y: 66, z: -138, width: 30, height: 30, depth: 11, colour: [0.23, 0.36, 1.0], turn: -40 } },
        v6: { type: 'volumecombine', x: 300, y: 60 }, // one node takes the floor and all seven
        f1: { type: 'shape3d', x: 40, y: 1400, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, colour: [0.55, 0.68, 0.88] } },
        c1: { type: 'cameraview', x: 560, y: 400, params: { turn: 6, tilt: -11, distance: 230, fog: 0 } },
        n2: { type: 'volumesurface', x: 560, y: 60, params: { steps: '128', grid: 'fine' } },
        l1: { type: 'lightsrc', x: 560, y: 700, params: { x: 20, y: -20, height: 140, radius: 300, colour: [1.0, 0.96, 0.9], intensity: 2.4, softness: 0.3 } },
        n3: { type: 'shade', x: 820, y: 60, params: { softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.6, rough: 0.3, environment: [0.8, 0.88, 1.0], ambient: 0.45, bounce: 0.5, denoise: 1, matte: 1, glass: 'real', glassShadow: 'clear' } },
        t1: { type: 'lfo', x: 820, y: 560, params: { shape: 'sine', speed: 0.1, min: 0.05, max: 1 } },
        n4: { type: 'depthoffield', x: 1080, y: 60, params: { blur: 34, highlights: 0.4, near: 0.72, far: 1.62, sharp: 0.06 }, ports: ['focus'] },
        n5: { type: 'output', x: 1340, y: 60 },
      },
      wires: [...['f1', 'o0', 'o1', 'o2', 'o3', 'o4', 'o5', 'o6'].map((id, i) => w(id, 'out', 'v6', 'abcdefgh'[i])),
        w('v6', 'out', 'n2', 'volume'), w('c1', 'out', 'n2', 'camera'), w('n2', 'surface', 'n3', 'surface'), w('v6', 'out', 'n3', 'world'), w('l1', 'light', 'n3', 'light'),
        w('n3', 'out', 'n4', 'source'), w('n2', 'depth', 'n4', 'depth'), w('t1', 'out', 'n4', 'p:focus'), w('n4', 'out', 'n5', 'source')],
    },
  },
  spacematerial: {
    title: 'Blend Space: one ring between five materials',
    // The points hold the sliders of two nodes at once: the Shade and the Colour. "reach" gives each a circle of its own, and what no
    // circle covers is matte clay. The others are chrome, a glossy lime wax, black lacquer and copper. "wander" makes the points drift, so the material never stands still; "push" speeds that up under the pointer.
    ledger: { technique: 'blend space on a material', ground: 'lavender studio', composition: 'one object, upright', motion: 'material wanders', input: 'pointer' },
    wall: { at: 3, play: '0.3 move 50 50, 1.5 move 70 70, 2.6 move 84 82' },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        po: { type: 'pointer', x: 40, y: 80 },
        bs: { type: 'blendspace', x: 300, y: 80, params: { places: 'live', method: 'reach', soft: 0.8, wander: 0.7, speed: 0.4, push: 0.6, points: 'clay 0.5 0.5 rest\nchrome 0.12 0.12\nwax 0.88 0.12\nink 0.88 0.88\ncopper 0.12 0.88' } },
        co: { type: 'colour', x: 560, y: 80, ports: ['state'], params: { state: 0 }, states: [['clay', [0.74, 0.57, 0.82]], ['chrome', [0.95, 0.96, 0.98]], ['wax', [0.867, 1, 0.459]], ['ink', [0.02, 0.022, 0.03]], ['copper', [1.0, 0.45, 0.2]]].map(([name, colour]) => ({ name, params: { colour } })) },
        kn: { type: 'shape3d', x: 40, y: 320, params: { shape: 'torus', x: 50, y: 50, width: 78, depth: 26, turn: 34, tilt: 18 } }, vs: { type: 'volumesurface', x: 300, y: 320, params: { steps: '128', grid: 'fine' } },
        ca: { type: 'cameraview', x: 40, y: 560, params: { turn: 20, tilt: -12, distance: 190, zoom: 1.1, fog: 0 } }, li: { type: 'lightsrc', x: 300, y: 560, params: { x: 25, y: 10, height: 120, radius: 260, intensity: 2, softness: 0.5 } },
        sh: { type: 'shade', x: 1080, y: 200, ports: ['state'], params: { tone: 'film', ambient: 0.35, state: 0 },
          states: [['clay', 0, 1, 0, 0], ['chrome', 1, 0.05, 2, 0.4], ['wax', 0, 0.3, 1.2, 1.2], ['ink', 0, 0.07, 3, 2.2], ['copper', 1, 0.4, 1.2, 0.5]].map(([name, metal, rough, gloss, fresnel]) => ({ name, params: { metal, rough, gloss, fresnel } })) },
        ti: { type: 'blend', x: 820, y: 80, params: { mode: 'multiply' } }, sk: { type: 'rampgen', x: 560, y: 560, params: { stops: 4, turn: 90, low: [1.0, 0.98, 1.0], colour1: [0.925, 0.886, 0.922], at1: 0.44, colour2: [0.42, 0.28, 0.6], at2: 0.56, high: [0.74, 0.57, 0.82] } },
        ou: { type: 'output', x: 1340, y: 200 },
      },
      wires: [w('vs', 'mask', 'ti', 'a'), w('co', 'out', 'ti', 'b'), w('sk', 'out', 'sh', 'around'), w('po', 'pos', 'bs', 'pos'), w('bs', 'state', 'co', 'p:state'), w('bs', 'state', 'sh', 'p:state'), w('kn', 'out', 'vs', 'volume'), w('ca', 'out', 'vs', 'camera'), w('ti', 'out', 'sh', 'source'), w('vs', 'depth', 'sh', 'depth'), w('vs', 'normal', 'sh', 'normal'), w('kn', 'out', 'sh', 'world'), w('li', 'light', 'sh', 'light'), w('sh', 'out', 'ou', 'source')],
    },
  },
  shatter: {
    title: 'Cracks: break through a palette of glass',
    // Click the glass: it cracks where you click (two Holds remember the place for the Cracks and the Cell Stagger) and the
    // pieces fall. Under it lies the next pane, in the next colour of the palette, and the next click breaks that one:
    // a Counter says which colour is on top, and the Ramps turn that number into a colour. The round button switches
    // (a Toggle): with the ring in it the pieces float back to their place instead, as a pane that mends itself.
    // Change the colours in the Ramp "palette", or "rays" and "scale" of the Cracks.
    ledger: { technique: 'cracks that fall as pieces', ground: 'palette', composition: 'full-bleed pane', motion: 'shatter to the next colour', input: 'click' },
    wall: { at: 2.1, play: '0.1 move 62 38, 0.6 click' },
    graph: {
      format: 2,
      nodes: {
        // the button, and the glass around it
        bs: { type: 'shape', x: 40, y: 60, params: { shape: 'circle', x: 8, y: 86, width: 13, height: 13, edge: 1 } },
        bd: { type: 'shape', x: 3160, y: 700, params: { shape: 'circle', x: 8, y: 86, width: 13, height: 13, edge: 1 }, ports: ['width', 'height'] },
        bb: { type: 'button', x: 300, y: 60, params: { mode: 'plain' } },
        tg: { type: 'toggle', x: 560, y: 60 },
        ga: { type: 'math', x: 300, y: 240, params: { op: 'expression', expr: '1.0 - a' } },
        gb: { type: 'button', x: 560, y: 240, params: { mode: 'plain', wait: DOWN } },
        p: { type: 'pointer', x: 40, y: 420 },
        hx: { type: 'hold', x: 820, y: 300 },
        // between two cracks the pattern follows the pointer, so the pieces of the next pane already lie where it will break
        sl: { type: 'math', x: 1080, y: 300, params: { op: 'expression', expr: `c * mix(1.0 - step(${DOWN}, a), 1.0, b)` } },
        sx: { type: 'math', x: 1340, y: 300, params: { op: 'expression', expr: 'mix(a, b, c)' } },
        sy: { type: 'math', x: 1340, y: 440, params: { op: 'expression', expr: 'mix(a, b, c)' } },
        hy: { type: 'hold', x: 820, y: 440 },
        // which pane is on top
        ad: { type: 'math', x: 820, y: 60, params: { op: 'expression', expr: '1.0 - a' } },
        ct: { type: 'counter', x: 1080, y: 60, params: { mode: 'level', end: 'wrap', min: 0, max: 4 }, ports: ['add'] },
        i1: { type: 'math', x: 1340, y: 60, params: { op: 'expression', expr: 'a / 4.0' } },
        i2: { type: 'math', x: 1340, y: 200, params: { op: 'expression', expr: 'mod(a + b, 5.0) / 4.0' } },
        r1: { type: 'rampgen', x: 1600, y: 60, name: 'palette', params: PALETTE },
        r2: { type: 'rampgen', x: 1600, y: 200, name: 'palette under', params: PALETTE },
        n: { type: 'noise', version: 2, x: 1600, y: 340, params: { basis: 'simplex', scale: 700, speed: 0.06 } },
        gl: { type: 'math', x: 1860, y: 60, params: { op: 'expression', expr: 'a * (0.84 + 0.3 * b)' } },
        g2: { type: 'math', x: 1860, y: 200, params: { op: 'expression', expr: 'a * (0.84 + 0.3 * b)' } },
        go: { type: 'counter', x: 820, y: 580, params: { end: 'stop', min: 0, max: 1 } },
        // while the pieces of a new pane fly home nobody sees them: the pane under it has their colour
        hd: { type: 'math', x: 3160, y: 200, params: { op: 'expression', expr: `c * mix(step(0.2, a) * (1.0 - step(${DOWN}, a)), 1.0, b)` } },
        ev: { type: 'math', x: 820, y: 720, params: { op: 'expression', expr: `step(${DOWN}, a) * b` } },
        // the cracks, and when the pieces fall
        u: { type: 'envelope', x: 1080, y: 580, params: { attack: 0.5, hold: 3.5, release: 2, curve: 'exp' } },
        pr: { type: 'math', x: 1340, y: 580, params: { op: 'expression', expr: `a * d * mix(1.0 - step(${DOWN}, b), 1.0, c)` } },
        k: { type: 'cracks', x: 1600, y: 580, params: { type: 'impact', scale: 300, width: 3, rays: 15, px: 62, py: 38 } },
        w1: { type: 'colour', x: 1860, y: 240, params: { colour: [1, 1, 1] } },
        m: { type: 'mix', x: 2120, y: 60 },
        c: { type: 'cellpoints', x: 1860, y: 580, params: { look: 20000 } },
        s1: { type: 'cellstagger', x: 1860, y: 800, params: { px: 62, py: 38, start: 0.5, length: 1.4, overlap: 0.1, then: 'stay', reach: 120, ease: 'linear' } },
        s2: { type: 'cellstagger', x: 1860, y: 1020, params: { px: 62, py: 38, start: 0.5, length: 1.4, overlap: 0.1, then: 'back', rest: 1.5, reach: 120, ease: 'linear' } },
        fm: { type: 'math', x: 2120, y: 900, params: { op: 'expression', expr: `mix(a * (1.0 - step(${DOWN}, c)), b, d)` } },
        fg: { type: 'math', x: 2120, y: 1080, params: { op: 'multiply' } },
        v: { type: 'invert', x: 2380, y: 900 },
        b: { type: 'pointsbegin', block: 'e', x: 2120, y: 580, params: { number: 'as source', life: 0, stagger: 0 } },
        f: { type: 'pointforce', x: 2380, y: 580, params: { y: 1100, maskat: 'home' } },
        h: { type: 'pointtarget', x: 2640, y: 580, params: { stiffness: 30, damping: 11, maskat: 'home' }, ports: ['stiffness', 'damping'] },
        e: { type: 'pointsend', x: 2900, y: 580, params: { drag: 0.2, fade: 0 } },
        d: { type: 'rendercells', x: 3160, y: 60, params: { thickness: 8, side: [1, 1, 1], shade: 0.25 } },
        o1: { type: 'blend', x: 3420, y: 60, ports: ['amount'] },
        // the button on top: a dot for a new pane, a ring for pieces that float back
        bi: { type: 'shape', x: 3160, y: 340, params: { shape: 'circle', x: 8, y: 86, width: 5, height: 5, edge: 1 } },
        br: { type: 'shape', x: 3160, y: 520, params: { shape: 'ring', x: 8, y: 86, width: 6.5, height: 6.5, line: 5, edge: 1 } },
        bm: { type: 'mix', x: 3420, y: 420 },
        bk: { type: 'colour', x: 3420, y: 240, params: { colour: [0.031, 0.035, 0.043] } },
        bl: { type: 'colour', x: 3680, y: 240, params: { colour: [0.867, 1, 0.459] } },
        o2: { type: 'blend', x: 3680, y: 60 },
        o3: { type: 'blend', x: 3940, y: 60 },
        o: { type: 'output', x: 4200, y: 60 },
      },
      wires: [w('bs', 'out', 'bb', 'area'), w('bb', 'click', 'tg', 'event'), { ...w('bb', 'hover', 'bd', 'p:width'), range: [13, 15.5] }, { ...w('bb', 'hover', 'bd', 'p:height'), range: [13, 15.5] },
        w('bs', 'out', 'ga', 'a'), w('ga', 'out', 'gb', 'area'),
        w('p', 'x', 'hx', 'source'), w('gb', 'click', 'hx', 'event'), w('p', 'y', 'hy', 'source'), w('gb', 'click', 'hy', 'event'),
        w('tg', 'out', 'ad', 'a'), w('ad', 'out', 'ct', 'p:add'), w('ev', 'out', 'ct', 'event'), w('go', 'out', 'ev', 'b'), w('ct', 'out', 'i1', 'a'), w('ct', 'out', 'i2', 'a'), w('hd', 'out', 'i2', 'b'), w('go', 'out', 'hd', 'c'), w('gb', 'click', 'ev', 'a'), w('gb', 'click', 'go', 'event'), w('go', 'out', 'pr', 'd'), w('gb', 'click', 'hd', 'a'), w('tg', 'out', 'hd', 'b'), w('hd', 'out', 'o1', 'p:amount'),
        w('i1', 'out', 'r1', 'source'), w('i2', 'out', 'r2', 'source'), w('r1', 'out', 'gl', 'a'), w('n', 'out', 'gl', 'b'),
        w('gb', 'click', 'u', 'age'), w('u', 'out', 'pr', 'a'), w('gb', 'click', 'pr', 'b'), w('tg', 'out', 'pr', 'c'), w('pr', 'out', 'k', 'p:progress'),
        { ...w('sx', 'out', 'k', 'p:px'), range: [0, 100] }, { ...w('sy', 'out', 'k', 'p:py'), range: [0, 100] },
        w('gb', 'click', 'sl', 'a'), w('tg', 'out', 'sl', 'b'), w('go', 'out', 'sl', 'c'), w('p', 'x', 'sx', 'a'), w('hx', 'out', 'sx', 'b'), w('sl', 'out', 'sx', 'c'), w('p', 'y', 'sy', 'a'), w('hy', 'out', 'sy', 'b'), w('sl', 'out', 'sy', 'c'),
        { ...w('sx', 'out', 's1', 'p:px'), range: [0, 100] }, { ...w('sy', 'out', 's1', 'p:py'), range: [0, 100] }, { ...w('sx', 'out', 's2', 'p:px'), range: [0, 100] }, { ...w('sy', 'out', 's2', 'p:py'), range: [0, 100] },
        w('gl', 'out', 'm', 'a'), w('w1', 'out', 'm', 'b'), w('k', 'out', 'm', 'by'),
        w('k', 'cells', 'c', 'cells'), w('k', 'cells', 's1', 'cells'), w('k', 'cells', 's2', 'cells'), w('k', 'cells', 'd', 'cells'), w('gb', 'click', 's1', 'time'), w('gb', 'click', 's2', 'time'),
        w('s1', 'out', 'fm', 'a'), w('s2', 'out', 'fm', 'b'), w('gb', 'click', 'fm', 'c'), w('tg', 'out', 'fm', 'd'), w('fm', 'out', 'fg', 'a'), w('go', 'out', 'fg', 'b'), w('fg', 'out', 'v', 'source'),
        w('c', 'out', 'b', 'source'), w('b', 'out', 'f', 'points'), w('fg', 'out', 'f', 'mask'), w('f', 'out', 'h', 'points'), w('v', 'out', 'h', 'mask'),
        { ...w('tg', 'out', 'h', 'p:stiffness'), range: [400, 50] }, { ...w('tg', 'out', 'h', 'p:damping'), range: [40, 14] },
        w('h', 'out', 'e', 'points'), w('e', 'out', 'd', 'points'), w('m', 'out', 'd', 'source'),
        w('r2', 'out', 'g2', 'a'), w('n', 'out', 'g2', 'b'), w('g2', 'out', 'o1', 'a'), w('d', 'out', 'o1', 'b'),
        w('bi', 'out', 'bm', 'a'), w('br', 'out', 'bm', 'b'), w('tg', 'out', 'bm', 'p:amount'),
        w('o1', 'out', 'o2', 'a'), w('bk', 'out', 'o2', 'b'), w('bd', 'out', 'o2', 'mask'), w('o2', 'out', 'o3', 'a'), w('bl', 'out', 'o3', 'b'), w('bm', 'out', 'o3', 'mask'), w('o3', 'out', 'o', 'source')],
    },
  },
  room: {
    title: 'Paths of light: a closed room, lit by one slot of sun',
    // A room with no window but a slot in the ceiling. The sun only reaches a strip of wall and floor: all the rest of
    // the light is thrown on from wall to wall, so the lime wall colours what is near it. Set the target of the project
    // to Render and pause: the picture then draws on by itself, with whole paths of light, and the chrome ball shows the
    // room as it is lit. For a file choose "light passes" on the Render tab of the Output. Live it is one bounce.
    ledger: { technique: 'paths of light in a closed room', ground: 'lavender room', composition: 'interior', motion: 'still', input: 'none' },
    wall: { at: 1 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        floor: { type: 'shape3d', x: 40, y: 60, params: { shape: 'box', x: 50, y: 81, z: 0, width: 132, height: 6, depth: 132, colour: [0.925, 0.886, 0.922] }},
        left: { type: 'shape3d', x: 40, y: 260, params: { shape: 'box', x: 14.56, y: 46, z: 0, width: 6, height: 70, depth: 132, colour: [0.867, 1, 0.459] }},
        right: { type: 'shape3d', x: 40, y: 460, params: { shape: 'box', x: 85.44, y: 46, z: 0, width: 6, height: 70, depth: 132, colour: [0.925, 0.886, 0.922] }},
        back: { type: 'shape3d', x: 40, y: 660, params: { shape: 'box', x: 50, y: 46, z: -63, width: 132, height: 70, depth: 6, colour: [0.925, 0.886, 0.922] }},
        front: { type: 'shape3d', x: 40, y: 860, params: { shape: 'box', x: 50, y: 46, z: 63, width: 132, height: 70, depth: 6, colour: [0.925, 0.886, 0.922] }},
        ceilA: { type: 'shape3d', x: 40, y: 1060, params: { shape: 'box', x: 26.94, y: 11, z: 0, width: 50, height: 6, depth: 132, colour: [0.925, 0.886, 0.922] }},
        ceilB: { type: 'shape3d', x: 40, y: 1260, params: { shape: 'box', x: 69.12, y: 11, z: 0, width: 64, height: 6, depth: 132, colour: [0.925, 0.886, 0.922] }},
        ceilC: { type: 'shape3d', x: 40, y: 1460, params: { shape: 'box', x: 44.94, y: 11, z: -46, width: 22, height: 6, depth: 40, colour: [0.925, 0.886, 0.922] }},
        ceilD: { type: 'shape3d', x: 40, y: 1660, params: { shape: 'box', x: 44.94, y: 11, z: 41, width: 22, height: 6, depth: 50, colour: [0.925, 0.886, 0.922] }},
        block: { type: 'shape3d', x: 40, y: 1860, params: { shape: 'box', x: 64.62, y: 66, z: -22, width: 26, height: 24, depth: 26, colour: [0.23, 0.36, 1] }},
        slab: { type: 'shape3d', x: 40, y: 2060, params: { shape: 'box', x: 33.13, y: 72, z: 8, width: 30, height: 12, depth: 22, colour: [1, 0.36, 0.2] }},
        ball: { type: 'shape3d', x: 40, y: 2260, params: { shape: 'sphere', x: 47.75, y: 62, z: -8, width: 32, height: 32, depth: 32, colour: [0.9, 0.9, 0.9], material: 'own', gloss: 1, rough: 0.08, metal: 1, clear: 0 }},
        // One Volume Combine takes all twelve shapes, each with its own colour; the ball has its own material.
        all: { type: 'volumecombine', x: 300, y: 60 },
        c1: { type: 'cameraview', x: 300, y: 460, params: { turn: -22, tilt: -8, distance: 52, zoom: 0.85, fog: 0 }},
        s1: { type: 'volumesurface', x: 560, y: 60, params: { steps: '128', grid: 'fine' }},
        l1: { type: 'lightsrc', x: 560, y: 460, params: { kind: 'sun', angle: -120, elevation: 65, colour: [1, 0.96, 0.9], intensity: 3.5, softness: 0.12 }},
        n5: { type: 'shade', x: 820, y: 60, params: { softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.1, rough: 0.7, fresnel: 0.1, environment: [0.8, 0.84, 1], ambient: 0.05, bounce: 1, denoise: 1 }},
        n6: { type: 'output', x: 1080, y: 60 },
      },
      wires: [...['floor', 'left', 'right', 'back', 'front', 'ceilA', 'ceilB', 'ceilC', 'ceilD', 'block', 'slab', 'ball'].map((id, i) => w(id, 'out', 'all', 'abcdefghijkl'[i])),
        w('all', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'surface', 'n5', 'surface'), w('all', 'out', 'n5', 'world'),
        w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  // After the shaders of Leon Denise (neondelice): a solid of noise, a fold, pillars from a picture, lines of ink.
  gyroidcoral: {"title":"Volume Noise: a coral of gyroid walls inside a ball, lit from the sky","short":"Gyroid coral","added":"2026-12-24","graph":{"format":2,"detail":"fine","ground":"#ece2eb","nodes":{"s":{"type":"shape3d","x":40,"y":40,"params":{"shape":"sphere","width":70,"height":70,"depth":70}},"n":{"type":"volumenoise","x":300,"y":40,"params":{"noise":"gyroid","fill":"walls","scale":18,"layers":"2","wall":0.12,"colour":[1,0.3608,0.2]},"drives":{"scale":{"source":"time","shape":"expression","expr":"18 + 2 * sin(t * 0.3)"}}},"f":{"type":"shape3d","x":300,"y":300,"params":{"shape":"box","y":88,"width":4000,"height":6,"depth":4000,"colour":[0.9255,0.8863,0.9216]}},"v":{"type":"volumecombine","x":560,"y":40},"c":{"type":"cameraview","x":560,"y":300,"params":{"turn":20,"tilt":-18,"distance":240,"fog":0}},"vs":{"type":"volumesurface","x":820,"y":40,"params":{"steps":"128","grid":"fine","stop":"skin"}},"l":{"type":"lightsrc","x":820,"y":300,"params":{"x":30,"y":-20,"height":110,"radius":240,"intensity":2.3,"softness":0.3}},"sh":{"type":"shade","x":1080,"y":40,"params":{"softShadows":"whole lamp","softOnWeb":"on","tone":"film","ambient":0.4,"environment":[0.55,0.7,1],"occlusion":1,"ambientFrom":"sky","ground":[0.5,0.45,0.3],"occludes":"all","fresnel":1}},"o":{"type":"output","x":1340,"y":40}},"wires":[{"from":["s","out"],"to":["n","inside"]},{"from":["n","out"],"to":["v","a"]},{"from":["f","out"],"to":["v","b"]},{"from":["v","out"],"to":["vs","volume"]},{"from":["c","out"],"to":["vs","camera"]},{"from":["vs","surface"],"to":["sh","surface"]},{"from":["v","out"],"to":["sh","world"]},{"from":["l","light"],"to":["sh","light"]},{"from":["sh","out"],"to":["o","source"]}]},"tips":[{"at":"n","text":"A solid made of noise. On walls, gyroid gives the thin membranes of a coral or a sponge; the ball wired into inside keeps it in shape."},{"at":"sh","text":"ambient from sky lights from above and takes the ground colour from below, and occludes all keeps light and mirror out of the hollows."}]},
  hatchedcoral: {"title":"Hatch: the coral drawn in crossing lines of ink","short":"Hatched coral","added":"2026-12-24","graph":{"format":2,"detail":"fine","ground":"#ece2eb","nodes":{"s":{"type":"shape3d","x":40,"y":40,"params":{"shape":"sphere","width":70,"height":70,"depth":70}},"n":{"type":"volumenoise","x":300,"y":40,"params":{"noise":"gyroid","fill":"walls","scale":18,"layers":"2","wall":0.12,"colour":[1,0.3608,0.2]},"drives":{"scale":{"source":"time","shape":"expression","expr":"18 + 2 * sin(t * 0.3)"}}},"f":{"type":"shape3d","x":300,"y":300,"params":{"shape":"box","y":88,"width":4000,"height":6,"depth":4000,"colour":[0.9255,0.8863,0.9216]}},"v":{"type":"volumecombine","x":560,"y":40},"c":{"type":"cameraview","x":560,"y":300,"params":{"turn":20,"tilt":-18,"distance":240,"fog":0}},"vs":{"type":"volumesurface","x":820,"y":40,"params":{"steps":"128","grid":"fine","stop":"skin"}},"l":{"type":"lightsrc","x":820,"y":300,"params":{"x":30,"y":-20,"height":110,"radius":240,"intensity":2.3,"softness":0.3}},"sh":{"type":"shade","x":1080,"y":40,"params":{"softShadows":"whole lamp","softOnWeb":"on","tone":"film","ambient":0.4,"environment":[0.55,0.7,1],"occlusion":1,"ambientFrom":"sky","ground":[0.5,0.45,0.3],"occludes":"all","fresnel":1}},"o":{"type":"output","x":1340,"y":40},"ht":{"type":"hatch","x":1340,"y":200,"params":{"spacing":7,"layers":4,"wobble":0.4}}},"wires":[{"from":["s","out"],"to":["n","inside"]},{"from":["n","out"],"to":["v","a"]},{"from":["f","out"],"to":["v","b"]},{"from":["v","out"],"to":["vs","volume"]},{"from":["c","out"],"to":["vs","camera"]},{"from":["vs","surface"],"to":["sh","surface"]},{"from":["v","out"],"to":["sh","world"]},{"from":["l","light"],"to":["sh","light"]},{"from":["ht","out"],"to":["o","source"]},{"from":["sh","out"],"to":["ht","source"]}]},"tips":[{"at":"ht","text":"The darker a place, the more layers of lines cross it. Wobble bends them like a hand, grain gives the paper a tooth."}]},
  foldcrystal: {"title":"Volume Fold: a ball and a ring folded into a crystal that slowly unfolds","short":"Fold crystal","added":"2026-12-24","graph":{"format":2,"detail":"fine","ground":"#ece2eb","nodes":{"s":{"type":"shape3d","x":40,"y":40,"params":{"shape":"sphere","width":14,"height":14,"depth":14,"colour":[0.2314,0.3569,1]}},"t":{"type":"shape3d","x":40,"y":300,"params":{"shape":"torus","width":30,"height":30,"depth":3,"colour":[1,0.3608,0.2]}},"u":{"type":"volumecombine","x":300,"y":40},"f":{"type":"volumefold","x":560,"y":40,"params":{"folds":4,"shiftX":14,"shiftY":10,"shiftZ":8,"turn":25,"tilt":15,"scale":1.25},"drives":{"turn":{"source":"time","shape":"expression","expr":"25 + 20 * sin(t * 0.5)"}}},"c":{"type":"cameraview","x":560,"y":300,"params":{"turn":20,"tilt":-15,"distance":260,"fog":0}},"vs":{"type":"volumesurface","x":820,"y":40,"params":{"steps":"128","grid":"full"}},"l":{"type":"lightsrc","x":820,"y":300,"params":{"x":30,"y":-20,"height":110,"radius":240,"intensity":2,"softness":0.3}},"sh":{"type":"shade","x":1080,"y":40,"params":{"tone":"film","ambient":0.5,"ambientFrom":"sky","occlusion":1,"occludes":"all"}},"o":{"type":"output","x":1340,"y":40}},"wires":[{"from":["s","out"],"to":["u","a"]},{"from":["t","out"],"to":["u","b"]},{"from":["u","out"],"to":["f","volume"]},{"from":["f","out"],"to":["vs","volume"]},{"from":["c","out"],"to":["vs","camera"]},{"from":["vs","surface"],"to":["sh","surface"]},{"from":["f","out"],"to":["sh","world"]},{"from":["l","light"],"to":["sh","light"]},{"from":["sh","out"],"to":["o","source"]}]},"tips":[{"at":"f","text":"Every fold mirrors, moves, turns and grows space. The turn is driven, so the whole crystal unfolds at once."},{"at":"u","text":"Fold a few shapes together: each one becomes a family of copies."}]},
  pillars: {"title":"Volume Pillars: a field of columns that rises and falls with a noise","short":"Pillars","added":"2026-12-24","graph":{"format":2,"detail":"fine","ground":"#ece2eb","nodes":{"c":{"type":"cameraview","x":560,"y":300,"params":{"turn":30,"tilt":-35,"distance":420,"fog":0}},"vs":{"type":"volumesurface","x":820,"y":40,"params":{"steps":"128","grid":"picture"}},"l":{"type":"lightsrc","x":820,"y":300,"params":{"x":30,"y":-20,"height":110,"radius":240,"intensity":2,"softness":0.3}},"sh":{"type":"shade","x":1080,"y":40,"params":{"tone":"film","ambient":0.5,"ambientFrom":"sky","occlusion":1,"occludes":"all"}},"o":{"type":"output","x":1340,"y":40},"n":{"type":"noise","x":40,"y":40,"params":{"scale":300,"speed":0.2,"contrast":2.2}},"r":{"type":"ramp","x":40,"y":300,"params":{"low":[0.2314,0.3569,1],"colour1":[0.741,0.569,0.824],"at1":0.4,"colour2":[1,0.3608,0.2],"at2":0.7,"high":[0.8667,1,0.4588],"stops":4}},"p":{"type":"volumepillars","x":300,"y":40,"params":{"count":28,"size":160,"height":30,"y":70}}},"wires":[{"from":["n","out"],"to":["p","height"]},{"from":["n","out"],"to":["r","source"]},{"from":["r","out"],"to":["p","color"]},{"from":["p","out"],"to":["vs","volume"]},{"from":["c","out"],"to":["vs","camera"]},{"from":["vs","surface"],"to":["sh","surface"]},{"from":["p","out"],"to":["sh","world"]},{"from":["l","light"],"to":["sh","light"]},{"from":["sh","out"],"to":["o","source"]}]},"tips":[{"at":"vs","text":"grid picture finds every pillar per pixel: a coarser grid blurs the many edges of the pillars into each other."},{"at":"p","text":"One pillar per cell, as high as height is bright there. Wire an Image in for a city, or a Spectrum for bars."},{"at":"r","text":"The same noise through a Ramp gives every pillar its colour."}]},
  lanterns: {"title":"Glow: shapes that light the shapes around them","short":"Lanterns","added":"2026-12-24","graph":{"format":2,"detail":"fine","ground":"#08090b","nodes":{"f":{"type":"shape3d","x":40,"y":40,"params":{"shape":"box","y":80,"width":400,"height":6,"depth":400,"colour":[0.925,0.886,0.922]}},"a":{"type":"shape3d","x":40,"y":200,"params":{"shape":"sphere","x":40,"y":66,"z":10,"width":22,"height":22,"depth":22,"colour":[1,0.36,0.2],"glow":4}},"b":{"type":"shape3d","x":40,"y":360,"params":{"shape":"torus","x":66,"y":64,"z":-14,"width":26,"height":26,"depth":6,"turn":20,"colour":[0.867,1,0.459],"glow":3}},"p1":{"type":"shape3d","x":40,"y":520,"params":{"shape":"box","x":52,"y":56,"z":-4,"width":12,"height":42,"depth":12,"round":0.2,"colour":[0.925,0.886,0.922]}},"p2":{"type":"shape3d","x":40,"y":680,"params":{"shape":"box","x":28,"y":60,"z":-24,"width":12,"height":34,"depth":12,"round":0.2,"colour":[0.925,0.886,0.922]}},"u1":{"type":"volumecombine","x":300,"y":40},"u2":{"type":"volumecombine","x":300,"y":200},"u3":{"type":"volumecombine","x":300,"y":360},"u4":{"type":"volumecombine","x":300,"y":520},"c":{"type":"cameraview","x":300,"y":680,"params":{"turn":14,"tilt":-16,"distance":230,"fog":0}},"vs":{"type":"volumesurface","x":560,"y":40,"params":{"steps":"128","grid":"picture"}},"l":{"type":"lightsrc","x":560,"y":300,"params":{"x":30,"y":-20,"height":110,"radius":240,"intensity":0.12,"softness":0.3}},"sh":{"type":"shade","x":820,"y":40,"params":{"tone":"film","ambient":0.03,"bounce":1}},"o":{"type":"output","x":1080,"y":40}},"wires":[{"from":["f","out"],"to":["u1","a"]},{"from":["a","out"],"to":["u1","b"]},{"from":["u1","out"],"to":["u2","a"]},{"from":["b","out"],"to":["u2","b"]},{"from":["u2","out"],"to":["u3","a"]},{"from":["p1","out"],"to":["u3","b"]},{"from":["u3","out"],"to":["u4","a"]},{"from":["p2","out"],"to":["u4","b"]},{"from":["u4","out"],"to":["vs","volume"]},{"from":["c","out"],"to":["vs","camera"]},{"from":["vs","surface"],"to":["sh","surface"]},{"from":["u4","out"],"to":["sh","world"]},{"from":["l","light"],"to":["sh","light"]},{"from":["sh","out"],"to":["o","source"]}]},"tips":[{"at":"a","text":"glow in the Material tab: the ball shines in its own colour and lights what stands around it."},{"at":"sh","text":"bounce carries that light: a few rays per picture, that settle when nothing moves. Desktop and Render send more."}]},
  gem: {"title":"Dispersion: a gem that splits light into a rainbow","short":"Gem","added":"2026-12-24","graph":{"format":2,"nodes":{"b2":{"type":"shape3d","x":40,"y":240,"params":{"shape":"octahedron","width":44,"height":56,"depth":44,"x":52,"y":54,"z":0,"turn":25,"colour":[0.95,0.96,1]}},"f1":{"type":"shape3d","x":40,"y":600,"params":{"shape":"box","y":84,"width":4000,"height":6,"depth":4000,"round":0.5,"colour":[0.925,0.886,0.922]}},"v3":{"type":"volumecombine","x":560,"y":500},"c1":{"type":"cameraview","x":560,"y":680,"params":{"turn":14,"tilt":-24,"distance":230,"fog":0}},"s1":{"type":"volumesurface","x":820,"y":60,"params":{"steps":"128","grid":"picture"}},"s2":{"type":"volumesurface","x":820,"y":280,"params":{"steps":"128","grid":"picture"}},"g1":{"type":"surface","x":1080,"y":60,"params":{"clear":0.95,"rough":0.12,"fresnel":0.8,"refraction":0,"reach":160}},"l1":{"type":"lightsrc","x":1080,"y":680,"params":{"x":78,"y":0,"height":60,"radius":210,"colour":[1,0.97,0.92],"intensity":2.8,"softness":0.05}},"n5":{"type":"shade","x":1340,"y":280,"params":{"edges":"smooth","tone":"film","glass":"real","glassShadow":"clear","glassCaustics":1,"index":1.5,"environment":[1,0.85,0.78],"ambient":0.28,"dispersion":0.2}},"deep":{"type":"kernel","x":1340,"y":600,"params":{"code":"let dep: f32 = a.x;\nlet hit: f32 = select(0.0, 1.0, dep > 0.0 && dep < 100000.0);\nlet gap: f32 = max(k1 * 24.0, 0.5);\nlet f: f32 = dep / gap;\nlet band: f32 = (0.5 - abs(fract(f) - 0.5)) * gap;\nlet lit: f32 = (1.0 - smoothstep(0.6, 1.6, band)) * hit;\nlet g: vec3f = mix(vec3f(0.980, 0.860, 0.800) * 0.5, vec3f(0.980, 0.860, 0.800), hit * (1.0 - fract(f) * 0.6));\nreturn vec4f(mix(g, vec3f(0.030, 0.035, 0.045), lit), 1.0);","k1":0.5}},"lens":{"type":"lens","x":1600,"y":280},"grab":{"type":"pointer","x":300,"y":940},"grabx":{"type":"math","x":560,"y":940,"params":{"op":"expression","expr":"mix(78, clamp(a * 100, 0, 100), b)"}},"glidex":{"type":"follow","x":820,"y":940,"params":{"time":0.25}},"graby":{"type":"math","x":560,"y":1100,"params":{"op":"expression","expr":"mix(0, clamp(a * 100, -30, 100), b)"}},"glidey":{"type":"follow","x":820,"y":1100,"params":{"time":0.25}},"n6":{"type":"output","x":1860,"y":280}},"wires":[{"from":["b2","out"],"to":["v3","a"]},{"from":["f1","out"],"to":["v3","b"]},{"from":["b2","out"],"to":["s1","volume"]},{"from":["c1","out"],"to":["s1","camera"]},{"from":["f1","out"],"to":["s2","volume"]},{"from":["c1","out"],"to":["s2","camera"]},{"from":["s1","surface"],"to":["g1","surface"]},{"from":["g1","surface"],"to":["n5","surface"]},{"from":["s2","surface"],"to":["n5","surface2"]},{"from":["v3","out"],"to":["n5","world"]},{"from":["l1","light"],"to":["n5","light"]},{"from":["n5","out"],"to":["lens","picture"]},{"from":["s1","depth"],"to":["deep","a"]},{"from":["deep","out"],"to":["lens","under"]},{"from":["lens","out"],"to":["n6","source"]},{"from":["grab","x"],"to":["grabx","a"]},{"from":["grab","down"],"to":["grabx","b"]},{"from":["grabx","out"],"to":["glidex","source"]},{"from":["glidex","out"],"to":["l1","p:x"]},{"from":["grab","y"],"to":["graby","a"]},{"from":["grab","down"],"to":["graby","b"]},{"from":["graby","out"],"to":["glidey","source"]},{"from":["glidey","out"],"to":["l1","p:y"]}],"style":{"colours":{"ground":"#ff5c33","text":"#08090b","accent":"#dce6ff"},"type":{"title":{"font":"Anybody, system-ui, sans-serif","weight":800,"stretch":"expanded"}}},"notes":{"tip1":{"kind":"note","x":40,"y":120,"w":210,"h":100,"text":"Set shape to sphere or capsule: the light it bends on the floor changes with it.","colour":"yellow","at":"b2"},"tip2":{"kind":"note","x":1080,"y":560,"w":210,"h":100,"text":"Move the lamp with x and y: the bright lines under the glass move along.","colour":"yellow","at":"l1"}},"draw":"full","detail":"fine","ground":"#ece2eb"},"tips":[{"at":"n5","text":"dispersion bends violet more than red: rainbow edges in the gem, and in the light it throws (glass caustics)."}]},
  spray: {"title":"Soft spray: a ball eaten by folded gyroid noise, turned with the mouse","short":"Soft spray","added":"2026-12-25","graph":{"format":2,"detail":"fine","ground":"#08090b","nodes":{"s":{"type":"shape3d","x":40,"y":40,"params":{"shape":"sphere","width":60,"height":60,"depth":60}},"n":{"type":"volumenoise","x":300,"y":40,"params":{"noise":"gyroid","type":"billow","mould":"carve","depth":20,"whole":0.28,"bound":"tight","scale":18,"layers":"6","push":2,"colour":[0.95,0.94,0.95]}},"pt":{"type":"pointer","x":40,"y":300},"c":{"type":"cameraview","x":300,"y":300,"params":{"turn":25,"tilt":-20,"distance":230,"fog":0}},"vs":{"type":"volumesurface","x":560,"y":40,"params":{"steps":"128","grid":"full","dither":"settle","stop":"skin"}},"sh":{"type":"shade","x":820,"y":40,"params":{"tone":"film","ambient":0.8,"ambientFrom":"sky","environment":[0.93,0.9,0.95],"ground":[0.3,0.28,0.32],"fresnel":0.6}},"o":{"type":"output","x":1080,"y":40},"l":{"type":"lightsrc","x":560,"y":300,"params":{"x":40,"y":-30,"height":160,"radius":300,"intensity":0.9,"softness":0.5}}},"wires":[{"from":["s","out"],"to":["n","inside"]},{"from":["n","out"],"to":["vs","volume"]},{"from":["c","out"],"to":["vs","camera"]},{"from":["pt","x"],"to":["c","p:turn"],"range":[-160,160]},{"from":["pt","y"],"to":["c","p:tilt"],"range":[-80,80]},{"from":["vs","surface"],"to":["sh","surface"]},{"from":["sh","out"],"to":["o","source"]},{"from":["l","light"],"to":["sh","light"]}]},"tips":[{"at":"n","text":"billow folds every layer of the gyroid, push lets the fine layers follow the coarse ones, and carve eats it into the ball as deep as depth. whole leaves the ball smooth where the noise is low."},{"at":"pt","text":"The pointer turns the camera: x around, y up and down. The range on each wire says how far."},{"at":"vs","text":"dither settle: a few short steps per picture that settle into a sharp surface when the mouse stands still. stop on skin: the ray goes on to the skin itself, so the ball is the same shape on every grid (try grid picture for a sharper one) and no holes open when depth goes up."}]},
  // Worley cells in a volume (plan/soft-spray-25-dec-2026.md).
  froth: {"title":"Froth: a ball of bubble skins from worley cells, turned with the mouse","short":"Froth","added":"2026-12-26","graph":{"format":2,"detail":"fine","ground":"#08090b","nodes":{"s":{"type":"shape3d","x":40,"y":40,"params":{"shape":"sphere","width":62,"height":62,"depth":62}},"n":{"type":"volumenoise","x":300,"y":40,"params":{"noise":"worley","range":"full","bound":"tight","fill":"walls","wall":0.09,"scale":20,"layers":"1","speed":0.25,"seed":4,"colour":[0.867,1,0.459]}},"pt":{"type":"pointer","x":40,"y":300},"c":{"type":"cameraview","x":300,"y":300,"params":{"turn":25,"tilt":-20,"distance":230,"fog":0}},"vs":{"type":"volumesurface","x":560,"y":40,"params":{"steps":"128","grid":"full","dither":"settle","grain":"blue","stop":"skin"}},"sh":{"type":"shade","x":820,"y":40,"params":{"tone":"film","ambient":0.7,"ambientFrom":"sky","environment":[0.93,0.9,0.95],"ground":[0.3,0.28,0.32],"fresnel":0.6,"gloss":0.6,"rough":0.35}},"o":{"type":"output","x":1080,"y":40},"l":{"type":"lightsrc","x":560,"y":300,"params":{"x":40,"y":-30,"height":160,"radius":300,"intensity":0.9,"softness":0.5}}},"wires":[{"from":["s","out"],"to":["n","inside"]},{"from":["n","out"],"to":["vs","volume"]},{"from":["c","out"],"to":["vs","camera"]},{"from":["pt","x"],"to":["c","p:turn"],"range":[-160,160]},{"from":["pt","y"],"to":["c","p:tilt"],"range":[-80,80]},{"from":["vs","surface"],"to":["sh","surface"]},{"from":["sh","out"],"to":["o","source"]},{"from":["l","light"],"to":["sh","light"]}]},"tips":[{"at":"n","text":"noise worley: one point in every cell, and the noise is how near the nearest one is. fill walls keeps a thin skin around each point: bubbles. speed lets the points swing, so the froth breathes."},{"at":"vs","text":"stop on skin: a ray that runs out of steps goes on in longer strides, so no bubble is left open, and the bubbles are the same on every grid."}]},
  // Exact rays, a shape as the lamp and a material per shape (plan/exact-shapes-25-dec-2026.md).
  cornell: {"title":"Cornell Box: a room lit by one lamp in its ceiling","short":"Cornell Box","added":"2026-12-25","graph":{"format":2,"detail":"fine","ground":"#08090b","nodes":{"floor":{"type":"shape3d","x":40,"y":40,"params":{"shape":"box","x":50,"y":93,"z":0,"width":92,"height":6,"depth":92,"colour":[0.73,0.73,0.73]}},"ceil":{"type":"shape3d","x":40,"y":200,"params":{"shape":"box","x":50,"y":7,"z":0,"width":92,"height":6,"depth":92,"colour":[0.73,0.73,0.73]}},"back":{"type":"shape3d","x":40,"y":360,"params":{"shape":"box","x":50,"y":50,"z":-43,"width":92,"height":92,"depth":6,"colour":[0.73,0.73,0.73]}},"left":{"type":"shape3d","x":40,"y":520,"params":{"shape":"box","x":25.81,"y":50,"z":0,"width":6,"height":92,"depth":92,"colour":[0.65,0.05,0.05]}},"right":{"type":"shape3d","x":40,"y":680,"params":{"shape":"box","x":74.19,"y":50,"z":0,"width":6,"height":92,"depth":92,"colour":[0.12,0.45,0.15]}},"lamp":{"type":"shape3d","x":40,"y":840,"params":{"shape":"box","x":50,"y":10.399999999999999,"z":0,"width":26,"height":1,"depth":26,"colour":[1,0.93,0.8],"glow":25}},"tall":{"type":"shape3d","x":40,"y":1000,"params":{"shape":"box","x":42.69,"y":66,"z":-12,"width":24,"height":48,"depth":24,"colour":[0.73,0.73,0.73],"turn":17}},"ball":{"type":"shape3d","x":40,"y":1160,"params":{"shape":"sphere","x":57.88,"y":77,"z":12,"width":26,"height":26,"depth":26,"colour":[0.95,0.97,1],"material":"glass"}},"all":{"type":"volumecombine","x":300,"y":40},"c1":{"type":"cameraview","x":300,"y":360,"params":{"turn":0,"tilt":0,"distance":150,"zoom":1,"fog":0}},"s1":{"type":"volumesurface","x":560,"y":40,"params":{"steps":"128","grid":"picture","rays":"exact"}},"n5":{"type":"shade","x":820,"y":40,"params":{"tone":"film","gloss":0.05,"rough":0.8,"fresnel":0,"environment":[0,0,0],"ambient":0,"intensity":0,"bounce":1,"denoise":1,"edges":"smooth","glass":"real","index":1.5,"glowRays":"asked","glowLamps":"asked"}},"n6":{"type":"output","x":1080,"y":40}},"wires":[{"from":["floor","out"],"to":["all","a"]},{"from":["ceil","out"],"to":["all","b"]},{"from":["back","out"],"to":["all","c"]},{"from":["left","out"],"to":["all","d"]},{"from":["right","out"],"to":["all","e"]},{"from":["lamp","out"],"to":["all","f"]},{"from":["tall","out"],"to":["all","g"]},{"from":["ball","out"],"to":["all","h"]},{"from":["all","out"],"to":["s1","volume"]},{"from":["c1","out"],"to":["s1","camera"]},{"from":["s1","surface"],"to":["n5","surface"]},{"from":["all","out"],"to":["n5","world"]},{"from":["n5","out"],"to":["n6","source"]}]},"tips":[{"at":"lamp","text":"A box with glow is the only light. At target Render every place asks this lamp for its light, so the picture is clean in a few passes."},{"at":"ball","text":"material glass: paths of light go into the ball, bend, and come out as the bright spot under it. Live, glow on rays (Shade) lights the room seen through it by the panel; at target Render the light is followed through the glass too."},{"at":"n5","text":"bounce carries the red and the green of the walls onto the white ones. Set the target of the project to Render and pause: it settles by itself."},{"at":"s1","text":"rays exact: where a ray meets a box or a ball is worked out, not walked. Sharp at any distance."}]},
  exactshapes: {"title":"Exact shapes: seven solids, each with a material of its own, under one lamp","short":"Exact shapes","added":"2026-12-25","graph":{"format":2,"detail":"fine","ground":"#ece2eb","nodes":{"floor":{"type":"shape3d","x":40,"y":40,"params":{"shape":"box","y":79,"width":600,"height":6,"depth":600,"colour":[0.925,0.886,0.922]}},"ball":{"type":"shape3d","x":40,"y":200,"params":{"shape":"sphere","x":20.75,"y":63,"z":6,"width":26,"height":26,"depth":26,"colour":[0.9,0.9,0.9],"material":"chrome"}},"cube":{"type":"shape3d","x":40,"y":360,"params":{"shape":"box","x":39.88,"y":64,"z":-22,"width":24,"height":24,"depth":24,"colour":[1,0.36,0.2],"turn":24}},"soft":{"type":"shape3d","x":40,"y":520,"params":{"shape":"box","x":59,"y":65,"z":14,"width":22,"height":22,"depth":22,"colour":[0.867,1,0.459],"round":0.35,"turn":-18,"material":"soft plastic"}},"tube":{"type":"shape3d","x":40,"y":680,"params":{"shape":"cylinder","x":78.13,"y":60,"z":-18,"width":20,"height":32,"depth":20,"colour":[0.23,0.36,1]}},"pill":{"type":"shape3d","x":40,"y":840,"params":{"shape":"capsule","x":27.5,"y":58,"z":40,"width":16,"height":36,"depth":16,"colour":[0.95,0.97,1],"material":"glass"}},"cone":{"type":"shape3d","x":40,"y":1000,"params":{"shape":"cone","x":75.88,"y":61,"z":30,"width":22,"height":30,"depth":22,"colour":[0.741,0.569,0.824]}},"ring":{"type":"shape3d","x":40,"y":1160,"params":{"shape":"torus","x":46.63,"y":73,"z":36,"width":28,"height":28,"depth":6,"colour":[1,0.8,0.3],"tilt":90,"material":"own","gloss":1.2,"rough":0.25,"metal":1,"clear":0}},"lamp":{"type":"shape3d","x":40,"y":1320,"params":{"shape":"box","x":44,"y":4,"z":10,"width":70,"height":2,"depth":50,"colour":[1,0.95,0.88],"glow":14}},"all":{"type":"volumecombine","x":300,"y":40},"c1":{"type":"cameraview","x":300,"y":360,"params":{"turn":16,"tilt":-22,"distance":230,"fog":0}},"s1":{"type":"volumesurface","x":560,"y":40,"params":{"steps":"128","grid":"picture","rays":"exact"}},"n5":{"type":"shade","x":820,"y":40,"params":{"tone":"film","gloss":0.2,"rough":0.6,"fresnel":0.3,"environment":[0.55,0.62,0.8],"ambient":0.5,"intensity":0,"bounce":1,"denoise":1,"edges":"smooth","glass":"real","index":1.5}},"f1":{"type":"depthoffield","x":1080,"y":40,"params":{"focusOn":"centre","blur":9,"sharp":0.2}},"n6":{"type":"output","x":1340,"y":40}},"wires":[{"from":["floor","out"],"to":["all","a"]},{"from":["ball","out"],"to":["all","b"]},{"from":["cube","out"],"to":["all","c"]},{"from":["soft","out"],"to":["all","d"]},{"from":["tube","out"],"to":["all","e"]},{"from":["pill","out"],"to":["all","f"]},{"from":["cone","out"],"to":["all","g"]},{"from":["ring","out"],"to":["all","h"]},{"from":["lamp","out"],"to":["all","i"]},{"from":["all","out"],"to":["s1","volume"]},{"from":["c1","out"],"to":["s1","camera"]},{"from":["s1","surface"],"to":["n5","surface"]},{"from":["all","out"],"to":["n5","world"]},{"from":["n5","out"],"to":["f1","source"]},{"from":["n5","depth"],"to":["f1","depth"]},{"from":["f1","out"],"to":["n6","source"]}]},"tips":[{"at":"s1","text":"rays exact: a sphere, box, rounded box, capsule, cylinder and cone are met in one go; the ring walks only itself."},{"at":"ball","text":"Every shape picks its own material in the tab Material: chrome, glass, soft plastic, or sliders of its own."},{"at":"lamp","text":"A flat box with glow hangs above as the lamp. At target Render its light has soft shadows that are sharp where a shape stands."},{"at":"f1","text":"focus on centre: what is in the middle of the picture is sharp. Turn the camera and the focus follows."}]},
  endless: {"title":"Endless: one block repeated to the horizon, each cell its own size, turn and colour","short":"Endless","added":"2026-12-25","graph":{"format":2,"detail":"fine","ground":"#08090b","nodes":{"s":{"type":"shape3d","x":40,"y":40,"params":{"shape":"box","round":0.5,"width":12,"height":12,"depth":12,"y":62,"colour":[0.925,0.886,0.922]}},"r":{"type":"volumerepeat","x":300,"y":40,"params":{"mode":"grid","endless":"xz","rows":1,"gapX":22,"gapZ":22,"y":62,"varySize":0.6,"varyTurn":60,"varyPlace":4,"varyColour":1,"tint":[1,0.36,0.2],"seed":3}},"c":{"type":"cameraview","x":300,"y":360,"params":{"turn":24,"tilt":-24,"distance":150,"fog":0.5}},"v":{"type":"volumesurface","x":560,"y":40,"params":{"steps":"128","grid":"picture","glowWidth":14,"glowAmount":0.6}},"l":{"type":"lightsrc","x":560,"y":360,"params":{"kind":"sun","angle":-60,"elevation":40,"colour":[1,0.95,0.9],"intensity":2.2,"softness":0.1}},"n":{"type":"shade","x":820,"y":40,"params":{"tone":"film","gloss":0.3,"rough":0.5,"environment":[0.05,0.06,0.1],"ambient":0.4,"edges":"smooth"}},"b":{"type":"blend","x":1080,"y":40,"params":{"mode":"add"}},"o":{"type":"output","x":1340,"y":40}},"wires":[{"from":["s","out"],"to":["r","volume"]},{"from":["r","out"],"to":["v","volume"]},{"from":["c","out"],"to":["v","camera"]},{"from":["v","surface"],"to":["n","surface"]},{"from":["r","out"],"to":["n","world"]},{"from":["l","light"],"to":["n","light"]},{"from":["n","out"],"to":["b","a"]},{"from":["v","glow"],"to":["b","b"]},{"from":["b","out"],"to":["o","source"]}]},"tips":[{"at":"r","text":"endless xz: the grid has no first and no last cell, and costs what a few copies cost. Tab Vary gives every cell its own size, turn, place and colour."},{"at":"v","text":"The output \"glow\" is light gathered along the ray: brightest where a ray passes close to a block. Here it is added on top of the Shade."}]},
  marbles: {"title":"Marbles: seven hundred balls of glass on the points of a Scatter, each one exact","short":"Marbles","added":"2026-12-25","graph":{"format":2,"detail":"fine","ground":"#ece2eb","nodes":{"p":{"type":"scatter","x":40,"y":40,"params":{"count":700,"size":10,"seed":5,"depth":36}},"b":{"type":"pointspheres","x":300,"y":40,"params":{"largest":11,"width":70,"height":44,"depth":60,"tint":"one","colour":[0.8,0.9,1],"material":"glass"}},"floor":{"type":"shape3d","x":40,"y":240,"params":{"shape":"box","y":80,"width":600,"height":6,"depth":600,"colour":[0.925,0.886,0.922]}},"lamp":{"type":"shape3d","x":40,"y":440,"params":{"shape":"box","x":44,"y":6,"z":10,"width":70,"height":2,"depth":50,"colour":[1,0.95,0.88],"glow":16}},"all":{"type":"volumecombine","x":560,"y":40},"c":{"type":"cameraview","x":560,"y":360,"params":{"turn":18,"tilt":-16,"distance":170,"fog":0}},"v":{"type":"volumesurface","x":820,"y":40,"params":{"steps":"128","grid":"picture","rays":"exact"}},"h":{"type":"shade","x":1080,"y":40,"params":{"tone":"film","gloss":0.2,"rough":0.6,"fresnel":0.3,"environment":[0.55,0.62,0.8],"ambient":0.5,"intensity":0,"bounce":1,"denoise":1,"edges":"smooth","glass":"real","index":1.5}},"o":{"type":"output","x":1340,"y":40}},"wires":[{"from":["p","out"],"to":["b","points"]},{"from":["b","out"],"to":["all","a"]},{"from":["floor","out"],"to":["all","b"]},{"from":["lamp","out"],"to":["all","c"]},{"from":["all","out"],"to":["v","volume"]},{"from":["c","out"],"to":["v","camera"]},{"from":["v","surface"],"to":["h","surface"]},{"from":["all","out"],"to":["h","world"]},{"from":["h","out"],"to":["o","source"]}]},"tips":[{"at":"b","text":"Point Spheres makes every point a ball. It keeps the points in cells, so a ray only tries the balls near it: thousands cost about what a few do."},{"at":"v","text":"rays exact: where a ray meets a ball is worked out. Join the balls with a floor and a lamp in a Volume Combine on union and the whole world is exact."},{"at":"h","text":"Set the target of the project to Render and pause: paths of light go through every ball of glass."}]},
  softbox: {"title":"Softbox: a cube with round edges in a studio that is not there","short":"Softbox","added":"2026-12-25","graph":{"format":2,"detail":"fine","ground":"#08090b","nodes":{"s":{"type":"shape3d","x":40,"y":40,"params":{"shape":"superquadric","square":0.86,"width":44,"height":44,"depth":44,"turn":32,"tilt":24,"colour":[0.06,0.06,0.07],"material":"own","gloss":1.6,"rough":0.12,"metal":0,"clear":0}},"c":{"type":"cameraview","x":40,"y":300,"params":{"turn":0,"tilt":-8,"distance":160,"fog":0}},"v":{"type":"volumesurface","x":300,"y":40,"params":{"steps":"128","grid":"picture","glowWidth":10,"glowAmount":0.5}},"h":{"type":"shade","x":560,"y":40,"params":{"tone":"film","gloss":1.2,"rough":0.15,"fresnel":1.2,"reflections":1,"environment":[0.5,0.55,0.65],"ambient":0.15,"intensity":0,"backdrop":"softbox","softbox":5,"softboxSize":0.4,"edges":"smooth"}},"o":{"type":"output","x":820,"y":40}},"wires":[{"from":["s","out"],"to":["v","volume"]},{"from":["c","out"],"to":["v","camera"]},{"from":["v","surface"],"to":["h","surface"]},{"from":["s","out"],"to":["h","world"]},{"from":["h","out"],"to":["o","source"]}]},"tips":[{"at":"s","text":"shape superquadric: one slider, \"square\", goes from a ball to a box. Here it is the rounded cube in between."},{"at":"h","text":"There is no lamp. Tab Environment, \"backdrop\" on softbox: the surface mirrors a round soft light above, walls and a dark floor that cost nothing to draw."}]},
  flask: {"title":"Flask: a drink that stays level in a swinging flask of glass","short":"Flask","added":"2026-12-25","graph":{"format":2,"detail":"fine","ground":"#dcd6d0","nodes":{"floor":{"type":"shape3d","x":40,"y":40,"params":{"shape":"box","y":86,"width":600,"height":6,"depth":600,"colour":[0.86,0.83,0.8]}},"flask":{"type":"shape3d","x":40,"y":200,"params":{"shape":"sphere","x":50,"y":58,"z":0,"width":42,"height":42,"depth":42,"colour":[0.95,0.98,1],"material":"glass","ownIndex":1.45},"drives":{"x":{"source":"time","shape":"expression","expr":"50 + 14 * sin(t * 1.7)"}}},"neck":{"type":"shape3d","x":40,"y":360,"params":{"shape":"cylinder","x":50,"y":33,"z":0,"width":9,"height":16,"depth":9,"colour":[0.95,0.98,1],"material":"glass","ownIndex":1.45},"drives":{"x":{"source":"time","shape":"expression","expr":"50 + 14 * sin(t * 1.7) + 25 * sin(0.3 * cos(t * 1.7))"},"y":{"source":"time","shape":"expression","expr":"58 - 25 * cos(0.3 * cos(t * 1.7))"},"roll":{"source":"time","shape":"expression","expr":"17 * cos(t * 1.7)"}}},"drink":{"type":"shape3d","x":40,"y":520,"params":{"shape":"cut sphere","cut":0.05,"x":50,"y":58,"z":0,"width":38,"height":38,"depth":38,"tilt":180,"colour":[0.95,0.3,0.12],"material":"glass","ownIndex":1.52},"drives":{"x":{"source":"time","shape":"expression","expr":"50 + 14 * sin(t * 1.7 - 0.12)"},"roll":{"source":"time","shape":"expression","expr":"5 * cos(t * 1.7 - 0.5)"}}},"bar":{"type":"shape3d","x":40,"y":680,"params":{"shape":"box","x":50,"y":60,"z":-70,"width":160,"height":10,"depth":4,"colour":[0.12,0.12,0.14]}},"all":{"type":"volumecombine","x":300,"y":200},"c":{"type":"cameraview","x":300,"y":520,"params":{"turn":0,"tilt":-24,"distance":165,"fog":0}},"v":{"type":"volumesurface","x":560,"y":200,"params":{"steps":"128","grid":"picture","rays":"exact"}},"l":{"type":"lightsrc","x":560,"y":520,"params":{"kind":"sun","angle":-50,"elevation":50,"intensity":2.5,"softness":0.1}},"h":{"type":"shade","x":820,"y":200,"params":{"tone":"film","ambient":0.5,"environment":[0.8,0.82,0.9],"edges":"smooth","glass":"real","index":1.45,"worldRays":"exact","reach":90}},"o":{"type":"output","x":1080,"y":200}},"wires":[{"from":["floor","out"],"to":["all","a"]},{"from":["flask","out"],"to":["all","b"]},{"from":["neck","out"],"to":["all","c"]},{"from":["drink","out"],"to":["all","d"]},{"from":["bar","out"],"to":["all","e"]},{"from":["all","out"],"to":["v","volume"]},{"from":["c","out"],"to":["v","camera"]},{"from":["v","surface"],"to":["h","surface"]},{"from":["all","out"],"to":["h","world"]},{"from":["l","light"],"to":["h","light"]},{"from":["h","out"],"to":["o","source"]}]},"tips":[{"at":"drink","text":"A shape inside a shape. Each has its own \"index\" (tab Material), so the ray through them knows what it is in: it bends at every face between the two and takes the colour of the drink by how far it goes through it."},{"at":"flask","text":"The flask swings on an expression on its x. The drink follows a moment later and does not turn with it: its flat top stays level."},{"at":"h","text":"Tab Rays, \"rays\" on exact: needed for shapes in shapes. \"reach\" is how far light gets through a colour."}]},
  shafts: {"title":"Shafts: light from behind the letters, found in the picture","short":"Shafts","added":"2026-12-28","graph":{"format":2,"detail":"fine","ground":"#08090b","nodes":{"t1":{"type":"text","x":40,"y":80,"params":{"text":"bbops","size":36,"weight":800}},"n2":{"type":"extrude","x":300,"y":80,"params":{"depth":5,"round":1,"grid":"fine","edge":"smooth","x":50,"y":50,"colour":[0.06,0.07,0.06]}},"c1":{"type":"cameraview","x":300,"y":420,"params":{"tilt":-4,"distance":230,"fog":0},"drives":{"turn":{"source":"time","shape":"expression","expr":"12 * sin(t * 0.3)"}}},"n3":{"type":"volumesurface","x":560,"y":80,"params":{"steps":"128","grid":"fine"}},"g1":{"type":"lightsrc","x":560,"y":420,"params":{"x":50,"y":46,"height":-40,"radius":70,"colour":[0.867,1,0.459],"intensity":3,"softness":0.05},"drives":{"x":{"source":"time","shape":"expression","expr":"50 + 18 * sin(t * 0.45)"},"y":{"source":"time","shape":"expression","expr":"46 + 6 * cos(t * 0.35)"}}},"n5":{"type":"shade","x":820,"y":80,"params":{"tone":"film","gloss":0.9,"rough":0.3,"environment":[0.3,0.36,0.3],"ambient":0.25}},"f1":{"type":"fog","x":1080,"y":80,"params":{"mode":"screen","tone":"film","amount":0.4,"colour":[0.04,0.05,0.04],"reach":40,"shafts":0.5,"length":80}},"n6":{"type":"output","x":1340,"y":80}},"wires":[{"from":["t1","out"],"to":["n2","distance"]},{"from":["n2","out"],"to":["n3","volume"]},{"from":["c1","out"],"to":["n3","camera"]},{"from":["n3","surface"],"to":["n5","surface"]},{"from":["n3","color"],"to":["n5","source"]},{"from":["n2","out"],"to":["n5","world"]},{"from":["g1","light"],"to":["n5","light"]},{"from":["n5","out"],"to":["f1","source"]},{"from":["n5","depth"],"to":["f1","depth"]},{"from":["g1","light"],"to":["f1","light"]},{"from":["f1","out"],"to":["n6","source"]}]},"tips":[{"at":"f1","text":"mode screen: every place looks along the picture towards the lamp and counts how much of that way is open sky. Shafts is how bright the beams are, length how far each place looks."},{"at":"g1","text":"The lamp stands behind the letters: drag it, or give it another colour, and the beams follow."},{"at":"t1","text":"Type your own word: the light comes through between its letters."}]},
  sweep3d: {
    title: 'Sweep: a figure that waves its arms through smoke and a cloud of sparks, and takes them along',
    short: 'Sweep', added: '2026-12-30',
    // One Model (double click it, 4 Move): a lime figure whose hands play two recordings, one on each side, half a loop
    // apart. A Pose at the end of the Model bends it, and because something reads how fast it moves, it also says that:
    // its row "velocity" is worked out from its skeleton now and one step ago, nothing is stored. The same volume goes
    // into "world" of a Smoke 3D, which rises from below and is shoved aside by the arms, and into a Point Force ("drag")
    // and a Point Collide ("carry") of a cloud of sparks that stand still until a hand goes through them: they are thrown
    // and pulled along in its wake, and a Point Target brings them slowly home.
    ledger: { technique: 'moving collider velocity, smoke walls, particle carry', ground: 'blue', composition: 'one figure', motion: 'arms sweep', input: 'none' },
    tips: [
      { at: 'm', text: 'A Model in the mode Move: two pins on the hands play recordings. Double click it and press 4 to drag or record your own.' },
      { at: 'co', text: '"carry": points near the moving figure take its speed. A figure that moves always pushes what it hits; this also pulls a wake behind the hands.' },
      { at: 'fo', text: '"drag" (tab Volume) does the same from a little further away, softly. Without a Model that moves it does nothing.' },
      { at: 'sm', text: 'The figure is the "world" of the smoke: its arms push the smoke as fast as they move.' },
    ],
    graph: {
      format: 2, duration: 12, detail: 'fine', ground: '#3b5bff',
      nodes: {
        m: { type: 'subnet', kind: 'model', title: 'Figure', x: 40, y: 80, graph: {
          nodes: {
            in: { type: 'subin', x: -300, y: 0, ports: [], knobs: [] },
            body: { type: 'shape3d', x: 0, y: 0, params: { shape: 'capsule', x: 50, y: 56, width: 21, height: 30, depth: 17, colour: [0.867, 1, 0.459] } },
            head: { type: 'shape3d', x: 0, y: 200, params: { shape: 'sphere', x: 50, y: 31, width: 21, colour: [0.867, 1, 0.459] } },
            arm: { type: 'shape3d', x: 0, y: 400, params: { shape: 'capsule', x: 62.4, y: 46, width: 6.5, height: 24, depth: 6.5, roll: 90, colour: [1, 0.36, 0.2] } },
            leg: { type: 'shape3d', x: 0, y: 600, params: { shape: 'capsule', x: 53.4, y: 76, width: 7.5, height: 17, depth: 7.5, colour: [1, 0.36, 0.2] } },
            eye: { type: 'shape3d', x: 0, y: 800, params: { shape: 'sphere', x: 52.6, y: 29, z: 8.6, width: 4, colour: [1, 1, 1] } },
            join: { type: 'volumecombine', x: 300, y: 0, params: { opb: 'union', blendb: 3, opc: 'union', blendc: 2, opd: 'union', blendd: 2, ope: 'union', blende: 0.6 } },
            shape: { type: 'volumedeform', x: 560, y: 0, params: { twist: 0, mirror: 'x' } },
            ps: { type: 'pose', x: 820, y: 0, params: { pose: STILL_FIGURE, bones: FIGURE_BONES, pins: FIGURE_PINS, tracks: FIGURE_TRACKS } },
            mesh: { type: 'volumetomesh', x: 1080, y: 220 },
            out: { type: 'subout', x: 1340, y: 0, ports: [{ name: 'volume' }, { name: 'mesh' }] },
          },
          wires: [w('body', 'out', 'join', 'a'), w('head', 'out', 'join', 'b'), w('arm', 'out', 'join', 'c'), w('leg', 'out', 'join', 'd'), w('eye', 'out', 'join', 'e'),
            w('join', 'out', 'shape', 'volume'), w('shape', 'out', 'ps', 'volume'), w('ps', 'out', 'out', 'volume'), w('ps', 'out', 'mesh', 'volume'), w('mesh', 'mesh', 'out', 'mesh')],
        } },
        c1: { type: 'cameraview', x: 40, y: 480, params: { tilt: -8, distance: 240, fog: 0 }, drives: { turn: { source: 'time', shape: 'expression', expr: '25 * sin(t * 0.25)' } } },
        l1: { type: 'lightsrc', x: 40, y: 640, params: { x: 30, y: -10, height: 120, radius: 260, colour: [1.0, 0.97, 0.92], intensity: 2.2, softness: 0.3 } },
        vs: { type: 'volumesurface', x: 300, y: 80, params: { steps: '128', grid: 'fine', stop: 'skin', grain: 'blue', rays: 'exact' } },
        sh: { type: 'shade', x: 560, y: 80, params: { tone: 'film', gloss: 0.3, rough: 0.45, environment: [0.8, 0.85, 1], ambient: 0.5, rayLook: 'surface', matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on', bounceFilter: 'edges', glowLamps: 'asked', smokeLight: 'map' } },
        src: { type: 'shape3d', x: 300, y: 480, params: { shape: 'sphere', oval: 'on', x: 50, y: 104, width: 60, height: 12, depth: 40, zero: 'nothing' } },
        sm: { type: 'smoke3d', x: 560, y: 480, params: { resolution: '64', amount: 1.6, rise: 380, curl: 3, fade: 1.6, eddies: 300, push: 1, height: 120 } },
        vr: { type: 'volumerender', x: 820, y: 80, params: { density: 1.1, colour: [0.86, 0.88, 1], shadow: 1.5, scatter: 0.3, environment: [0.45, 0.55, 1], ambient: 0.2, steps: '64', height: 120, tone: 'film', dither: 'settle', grain: 'blue' } },
        cl: { type: 'pattern', x: 300, y: 760, params: { pattern: 'random 3d', count: 14000, x: 50, y: 46, width: 150, height: 80, depth: 30, size: 1.3, colour: [1, 0.56, 0.24], seed: 7 } },
        pb: { type: 'pointsbegin', block: 'pe', x: 560, y: 760, params: { number: 'as source', life: 0, stagger: 0, speed: 0 } },
        fo: { type: 'pointforce', x: 820, y: 760, params: { y: 0, attract: 0, drag: 10 } },
        co: { type: 'pointcollide', x: 1080, y: 760, params: { bounce: 0.3, carry: 0.8, reach: 70 } },
        ho: { type: 'pointtarget', x: 1340, y: 760, params: { to: 'home', how: 'spring', stiffness: 0.3, damping: 0.6 } },
        pe: { type: 'pointsend', x: 1600, y: 760, params: { drag: 0.6, fade: 0 } },
        rp: { type: 'renderpoints', x: 1860, y: 760, params: { gain: 1.4, grid: 'picture' } },
        ad: { type: 'math', x: 1860, y: 80, params: { op: 'add' } },
        out: { type: 'output', x: 2120, y: 80, params: { denoise: 'on' } },
      },
      wires: [w('m', 'volume', 'vs', 'volume'), w('c1', 'out', 'vs', 'camera'), w('vs', 'surface', 'sh', 'surface'), w('l1', 'light', 'sh', 'light'),
        w('src', 'out', 'sm', 'source'), w('m', 'volume', 'sm', 'world'), w('sm', 'out', 'vr', 'volume'), w('sh', 'out', 'vr', 'behind'), w('vs', 'depth', 'vr', 'depth'), w('m', 'volume', 'vr', 'world'), w('c1', 'out', 'vr', 'camera'), w('l1', 'light', 'vr', 'light'),
        w('cl', 'out', 'pb', 'source'), w('pb', 'out', 'fo', 'points'), w('m', 'volume', 'fo', 'volume'), w('fo', 'out', 'co', 'points'), w('m', 'volume', 'co', 'volume'), w('co', 'out', 'ho', 'points'), w('ho', 'out', 'pe', 'points'),
        w('pe', 'out', 'rp', 'points'), w('c1', 'out', 'rp', 'camera'), w('vr', 'out', 'ad', 'a'), w('rp', 'out', 'ad', 'b'), w('ad', 'out', 'out', 'source')],
    },
  },
};
