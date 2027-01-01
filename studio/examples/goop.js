// bbops live studio — Goop: shapes that melt into each other.
// The list of all examples is made in ../examples.js.

import { w, GRAB } from './shared.js';

// Grab the lamp: while pressed it follows the pointer, and glides back on release.
const GOOP_GRAB = GRAB([560, 720], [{ to: ['l1', 'x'], from: 'x', rest: 30, lo: 0, hi: 100 }, { to: ['l1', 'y'], from: 'y', rest: -20, lo: -30, hi: 100 }]);

const LIME = [0.867, 1, 0.459], BLUE = [0.231, 0.357, 1], ORANGE = [1, 0.361, 0.2], INK = [0.031, 0.035, 0.043], GROUND = [0.925, 0.886, 0.922];

export const EXAMPLES = {
  goop: {
    title: 'Goop: balls that melt into each other',
    // Sixty points drift on a noise. Points to Volume with "as: goop" makes a ball of each, and balls that come close
    // melt into one soft shape; the orange and blue of the points flow along. Drag "smooth" for how far they melt,
    // and switch "as" to "shape" to see the same balls stay hard.
    goop: true,
    ledger: { technique: 'goop on points', ground: 'lavender floor', composition: 'loose cluster', motion: 'drift and melt', input: 'none' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        p1: { type: 'pattern', x: 40, y: 80, params: { pattern: 'random 3d', count: 60, x: 50, y: 47, width: 44, height: 20, depth: 26, size: 17, colour: ORANGE, seed: 4 } },
        s1: { type: 'pointstyle', x: 300, y: 80, params: { by: 'random', low: 0.45, high: 0.55, beyond: 'stop', colour: BLUE, tint: 1, size: 1.5 } },
        n1: { type: 'pointnoise', x: 560, y: 80, params: { type: 'curl', amount: 45, scale: 260, speed: 0.25, layers: '1' } },
        g1: { type: 'pointstovolume', x: 820, y: 80, params: { as: 'goop', smooth: 11, band: 30, resolution: '128', slices: '64', width: 64, height: 76, depth: 76 } },
        f1: { type: 'shape3d', x: 820, y: 420, params: { shape: 'box', y: 80, width: 4000, height: 6, depth: 4000, colour: GROUND } },
        v1: { type: 'volumecombine', x: 1080, y: 80 },
        c1: { type: 'cameraview', x: 1080, y: 420, params: { turn: 10, tilt: -16, distance: 230, zoom: 1.35, fog: 0 } },
        n3: { type: 'volumesurface', x: 1340, y: 80, params: { steps: '128', grid: 'fine', normals: 'soft', soften: 7 } },
        l1: { type: 'lightsrc', x: 1340, y: 460, params: { x: 30, y: -20, height: 110, radius: 240, colour: [1.0, 0.97, 0.92], intensity: 2.3, softness: 0.3 } },
        n5: { type: 'shade', x: 1600, y: 80, params: { softShadows: 'whole lamp', softOnWeb: 'on', tone: 'film', gloss: 0.5, rough: 0.4, environment: [0.95, 0.9, 0.95], ambient: 0.6, bounce: 0.6, occlusion: 0.7, occlusionReach: 40, denoise: 1, matte: 1 } },
        // A studio has no horizon: far away the floor goes over into the colour of the backdrop.
        k1: { type: 'kernel', x: 1860, y: 80, params: { code: 'let h: f32 = U.grid.y * U.cell;\nlet away: f32 = smoothstep(2.5 * h, 7.0 * h, b.x);\nlet back: vec3f = vec3f(0.925, 0.886, 0.922);\nreturn vec4f(mix(back, a.rgb + back * (1.0 - a.a), 1.0 - away), 1.0);' } },
        lens: { type: 'lens', x: 2120, y: 80 },
        ...GOOP_GRAB.nodes,
        n6: { type: 'output', x: 2380, y: 80 },
      },
      wires: [w('p1', 'out', 's1', 'points'), w('s1', 'out', 'n1', 'points'), w('n1', 'out', 'g1', 'points'), w('g1', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('v1', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'k1', 'a'), w('n3', 'depth', 'k1', 'b'), w('k1', 'out', 'lens', 'picture'), w('n3', 'normal', 'lens', 'under'), w('lens', 'out', 'n6', 'source'), ...GOOP_GRAB.wires],
      style: { colours: { ground: '#ece2eb', text: '#08090b', accent: '#3b5bff' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 800, stretch: 'expanded' } } },
    },
  },
  lavalamp: {
    title: 'Lava lamp: a word in goop',
    // The word is an Extrude, the lava is points that drift, melted by a Points to Volume ("as: goop"). A Volume Combine on
    // "smooth" lets the lava flow into the letters, with its colour, and a Volume Deform with "warp" makes all of it move
    // as seen through warm water. Drag "smooth" on the Volume Combine, and "warp" on the Volume Deform.
    goop: true,
    ledger: { technique: 'goop joined with letters', ground: 'lavender cove', composition: 'word in the middle', motion: 'drift, melt and warp', input: 'none' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'LAVA', size: 30, weight: 900 } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 12, round: 6, grid: 'full', edge: 'smooth', x: 50, y: 50, colour: ORANGE, material: 'soft plastic' } },
        p1: { type: 'pattern', x: 40, y: 380, params: { pattern: 'random 3d', count: 26, x: 50, y: 50, width: 60, height: 44, depth: 14, size: 22, colour: BLUE, seed: 9 } },
        n1: { type: 'pointnoise', x: 300, y: 380, params: { type: 'curl', amount: 50, scale: 300, speed: 0.2, layers: '1' } },
        g1: { type: 'pointstovolume', x: 560, y: 380, params: { as: 'goop', smooth: 10, band: 30, resolution: '128', slices: '64', width: 90, height: 90, depth: 60, material: 'soft plastic' } },
        v1: { type: 'volumecombine', x: 820, y: 80, params: { mode: 'smooth', smooth: 26 } },
        d1: { type: 'volumedeform', x: 1080, y: 80, params: { warp: 12, warpSize: 26, warpSpeed: 0.35 } },
        c1: { type: 'cameraview', x: 1080, y: 420, params: { turn: 14, tilt: -14, distance: 230, zoom: 1.15, fog: 0 } },
        s1: { type: 'studiolook', x: 1340, y: 80, params: { smooth: 'soft', cache: '192', floor: 74, occlusion: 0.7 } },
        n6: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('p1', 'out', 'n1', 'points'), w('n1', 'out', 'g1', 'points'), w('e1', 'out', 'v1', 'a'), w('g1', 'out', 'v1', 'b'), w('v1', 'out', 'd1', 'volume'),
        w('d1', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  meltgrid: {
    title: 'Melting grid: one ball, repeated',
    // One ball goes through a Volume Repeat: five rows of nine. A noise that drifts is its "falloff", so every ball
    // grows and shrinks by where it stands, and "smooth" lets neighbours melt when they are large. Change the Shape 3D to
    // a box or a torus, and drag "vary color".
    goop: true,
    ledger: { technique: 'volume repeat with falloff', ground: 'lavender cove', composition: 'grid', motion: 'wave of sizes', input: 'none' },
    wall: { at: 2 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        b1: { type: 'shape3d', x: 40, y: 80, params: { width: 11, height: 11, depth: 11, colour: ORANGE, material: 'soft plastic' } },
        f1: { type: 'noise', x: 40, y: 380, params: { scale: 420, speed: 0.5, contrast: 1.6 } },
        k1: { type: 'function', x: 300, y: 380, name: 'soft edge', params: { mode: 'smoothstep', low: 0.3, high: 0.7 } },
        m1: { type: 'remap', x: 300, y: 560, name: 'ball size', params: { toLow: 0.35, toHigh: 1.6 } },
        r1: { type: 'volumerepeat', x: 560, y: 80, params: { columns: 9, rows: 5, gapX: 12, gapY: 12, smooth: 14, varyColour: 1, tint: BLUE, seed: 3 } },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: 18, tilt: -24, distance: 230, zoom: 1.1, fog: 0 } },
        s1: { type: 'studiolook', x: 820, y: 80, params: { floor: 86, occlusion: 0.8, smooth: 'soft', cache: '192' } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('f1', 'out', 'k1', 'source'), w('k1', 'out', 'm1', 'source'), w('b1', 'out', 'r1', 'volume'), w('m1', 'out', 'r1', 'falloff'), w('r1', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  wordmorph: {
    title: 'Word morph: one word becomes another',
    // Two words, each an Extrude. A Volume Combine on "morph" goes from the first to the second with "amount", which an
    // LFO moves to and fro: in between it is a shape between the two, in a colour and a material between the two.
    goop: true,
    ledger: { technique: 'morph of two solids', ground: 'orange cove', composition: 'word alone, low camera', motion: 'morph to and fro', input: 'none' },
    wall: { at: 2.2 },
    graph: {
      format: 2, ground: '#ff5c33',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'SOFT', size: 30, weight: 900 } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 14, round: 6, grid: 'full', edge: 'smooth', x: 50, y: 50, colour: GROUND, material: 'soft plastic' } },
        t2: { type: 'text', x: 40, y: 380, params: { text: 'HARD', size: 30, weight: 900 } },
        e2: { type: 'extrude', x: 300, y: 380, params: { depth: 14, round: 1, grid: 'full', edge: 'smooth', x: 50, y: 50, colour: [0.9, 0.9, 0.9], material: 'chrome' } },
        l1: { type: 'lfo', x: 300, y: 660, params: { shape: 'sine', speed: 0.22, min: -0.15, max: 1.15 } },
        v1: { type: 'volumecombine', x: 560, y: 80, params: { mode: 'morph', amount: 0.5 } },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: 16, tilt: -12, distance: 230, zoom: 1.15, fog: 0 } },
        s1: { type: 'studiolook', x: 820, y: 80, params: { floor: 72, studio: 'two strips', ground: ORANGE } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('t2', 'out', 'e2', 'distance'), w('e1', 'out', 'v1', 'a'), w('e2', 'out', 'v1', 'b'), w('l1', 'out', 'v1', 'p:amount'),
        w('v1', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  chromedrops: {
    title: 'Chrome drops: liquid metal',
    // The recipe Goop with its material on chrome: points that swirl become drops of liquid metal that mirror the studio.
    // Choose another preset on the Goop node (Lava, Clay), or wire the points of a simulation in.
    goop: true,
    ledger: { technique: 'goop recipe in chrome', ground: 'blue cove', composition: 'loose cluster', motion: 'swirl and melt', input: 'none' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#3b5bff',
      nodes: {
        p1: { type: 'pattern', x: 40, y: 80, params: { pattern: 'random 3d', count: 40, x: 50, y: 46, width: 46, height: 30, depth: 26, size: 20, colour: [0.62, 0.63, 0.68], seed: 12 } },
        s0: { type: 'pointstyle', x: 300, y: 80, params: { by: 'random', low: 0, high: 1, size: 2.2 } },
        n1: { type: 'pointnoise', x: 560, y: 80, params: { type: 'curl', amount: 55, scale: 240, speed: 0.3, layers: '1' } },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: -12, tilt: -14, distance: 230, zoom: 1.3, fog: 0 } },
        g1: { type: 'goop', x: 820, y: 80, params: { material: 'chrome', color: 'none', smooth: 8, resolution: '128', slices: '64', floor: 82, ground: BLUE } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('p1', 'out', 's0', 'points'), w('s0', 'out', 'n1', 'points'), w('n1', 'out', 'g1', 'points'), w('c1', 'out', 'g1', 'camera'), w('g1', 'out', 'n6', 'source')],
    },
  },
  mushrooms: {
    title: 'Mushrooms: a shape written as code',
    // A Volume Code holds a mushroom as a few lines: a cap, a stem, and smin to join them. Its numbers are sliders
    // ("width", "stem", "melt"). A Volume Repeat puts seven round a ring, each its own size. Open the code and change it:
    // this is where a shape that is in no list comes from.
    goop: true,
    ledger: { technique: 'volume code repeated', ground: 'lavender cove', composition: 'ring', motion: 'camera turns', input: 'none' },
    wall: { at: 1.5 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        m1: { type: 'volumecode', x: 40, y: 80, params: { y: 60, scale: 0.42 } },
        r1: { type: 'volumerepeat', x: 300, y: 80, params: { mode: 'ring', plane: 'upright', count: 7, radius: 34, y: 60, varySize: 0.35, seed: 5 } },
        l1: { type: 'lfo', x: 300, y: 420, params: { shape: 'sine', speed: 0.06, min: -30, max: 30 } },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: 10, tilt: -24, distance: 230, zoom: 1.1, fog: 0 } },
        s1: { type: 'studiolook', x: 560, y: 80, params: { floor: 70 } },
        n6: { type: 'output', x: 820, y: 80 },
      },
      wires: [w('m1', 'out', 'r1', 'volume'), w('r1', 'out', 's1', 'volume'), w('l1', 'out', 'c1', 'p:turn'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  coral: {
    title: 'Coral: it grows out of a letter',
    // A Volume Grow keeps the letter in a box of cells and moves its surface a little every step: branches of coral
    // walk out of it, in orange. Restart the time and it begins again. Try "mushroom", "drip", "melt" and "erode" on
    // the node, and "scale" for finer or coarser growth. After 12 seconds it rests ("rest"): it has grown, and from
    // then on the picture is kept instead of worked out again, so a laptop goes quiet; it also stops before the
    // branches break up into crumbs.
    goop: true,
    ledger: { technique: 'volume that grows', ground: 'lavender cove', composition: 'one letter', motion: 'grows', input: 'none' },
    wall: { at: 6 },
    graph: {
      // (level: web: on "auto" it plays at the Web level everywhere, which looks almost the same here at half the work,
      // so a laptop does not start at the Desktop level and change level while it grows)
      format: 2, ground: '#ece2eb', level: 'web',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'b', size: 62, font: 'Anybody', weight: 900, y: 52 } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 22, colour: BLUE, material: 'soft plastic' } },
        g1: { type: 'volumegrow', x: 560, y: 80, params: { mode: 'coral', speed: 4, reach: 18, scale: 14, amount: 0.5, smooth: 0.3, tintAmount: 1, resolution: '128', width: 62, height: 100, depth: 62, rest: 12 } },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: 24, tilt: -12, distance: 230, zoom: 1.05, fog: 0 } },
        s1: { type: 'studiolook', x: 820, y: 80, params: { floor: 84, smooth: 'soft' } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('e1', 'out', 'g1', 'volume'), w('g1', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  coralblocks: {
    title: 'Coral from blocks: the same growth, built open',
    // The coral of the example above, without the Volume Grow: a Block that keeps a volume ("type: volume" on its End).
    // Every step a Math takes a little off the distance to the surface, so the shape grows, and only where two
    // Noises in space both pass zero: tubes that fork. A Remap on the distance to the letter stops it at "reach",
    // a Volume Combine keeps the letter itself, and a Ramp on that distance paints what has grown. Change a Noise,
    // or the numbers of the Remaps, and it grows another way.
    goop: true,
    ledger: { technique: 'volume in a block', ground: 'lavender cove', composition: 'one letter', motion: 'grows', input: 'none' },
    wall: { at: 6 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'b', size: 62, font: 'Anybody', weight: 900, y: 52 } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 22, colour: BLUE, material: 'soft plastic' } },
        // The colour: blue at the letter, orange a little away from it. It is a function of the place, so it goes along with whatever grows there.
        r1: { type: 'remap', x: 560, y: 80, params: { von: 'distance', vto: 'density', fromLow: 0, fromHigh: 10.8, toLow: 0, toHigh: 1 } },
        r2: { type: 'rampgen', x: 820, y: 80, params: { von: 'density', vto: 'colour', low: BLUE, high: ORANGE } },
        b1: { type: 'blockbegin', x: 1080, y: 80, block: 'b2' },
        // Where it grows: tubes where two noises both pass zero.
        n1: { type: 'noise', x: 560, y: 420, params: { basis: 'simplex', scale: 14, unit: '%', speed: 0, layers: '1', low: -1, high: 1, seed: 3 } },
        n2: { type: 'noise', x: 560, y: 760, params: { basis: 'simplex', scale: 14, unit: '%', speed: 0, layers: '1', low: -1, high: 1, seed: 8 } },
        f1: { type: 'function', x: 820, y: 420, params: { von: 'density', mode: 'abs' } },
        f2: { type: 'function', x: 820, y: 760, params: { von: 'density', mode: 'abs' } },
        m1: { type: 'math', x: 1080, y: 420, params: { von: 'density', op: 'max' } },
        // How fast: 0 outside the tubes, "to high" inside them (% of the canvas height a step).
        r3: { type: 'remap', x: 1340, y: 420, params: { von: 'density', fromLow: 0.2, fromHigh: 0.04, toLow: 0, toHigh: 0.067 } },
        // How far: it slows down from 10% to 18% away from the letter.
        r4: { type: 'remap', x: 1080, y: 760, params: { von: 'distance', vto: 'density', fromLow: 18, fromHigh: 10, toLow: 0, toHigh: 1 } },
        m2: { type: 'math', x: 1600, y: 420, params: { von: 'density', op: 'multiply' } },
        m3: { type: 'math', x: 1600, y: 80, params: { von: 'distance', op: 'subtract' } },
        v1: { type: 'volumecombine', x: 1860, y: 80 },
        b2: { type: 'blockend', x: 2120, y: 80, params: { type: 'volume', smooth: 0.3, resolution: '128', width: 62, height: 100, depth: 62 } },
        c1: { type: 'cameraview', x: 2120, y: 420, params: { turn: 24, tilt: -12, distance: 230, zoom: 1.05, fog: 0 } },
        s1: { type: 'studiolook', x: 2380, y: 80, params: { floor: 84, smooth: 'soft' } },
        n6: { type: 'output', x: 2640, y: 80 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('e1', 'out', 'r1', 'source'), w('r1', 'out', 'r2', 'source'), w('r2', 'out', 'b1', 'init'),
        w('n1', 'volume', 'f1', 'source'), w('n2', 'volume', 'f2', 'source'), w('f1', 'out', 'm1', 'a'), w('f2', 'out', 'm1', 'b'), w('m1', 'out', 'r3', 'source'),
        w('r2', 'out', 'r4', 'source'), w('r3', 'out', 'm2', 'a'), w('r4', 'out', 'm2', 'b'),
        w('b1', 'out', 'm3', 'a'), w('m2', 'out', 'm3', 'b'), w('m3', 'out', 'v1', 'a'), w('r2', 'out', 'v1', 'b'), w('v1', 'out', 'b2', 'source'),
        w('b2', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  trailknot: {
    title: 'Trail: a ball that draws a knot in the air',
    // The recipe Volume Trail: a ball goes round on three Oscillators, and a block that keeps a volume holds where it has
    // been, getting thinner as it gets older. The volume knows how old each part is (the row "age"): a Remap turns the
    // seconds into 0 to 1 and a Ramp paints them, new in orange and old in blue.
    goop: true,
    ledger: { technique: 'volume in a block', ground: 'lavender cove', composition: 'one shape', motion: 'draws', input: 'none' },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        l1: { type: 'lfo', x: 40, y: 80, params: { shape: 'sine', speed: 0.31, min: 38, max: 62 } },
        l2: { type: 'lfo', x: 40, y: 340, params: { shape: 'sine', speed: 0.47, phase: 0.25, min: 28, max: 62 } },
        l3: { type: 'lfo', x: 40, y: 600, params: { shape: 'sine', speed: 0.23, min: -28, max: 28 } },
        a1: { type: 'shape3d', x: 300, y: 80, params: { shape: 'sphere', width: 11, height: 11, depth: 11, material: 'soft plastic' } },
        v1: { type: 'volumetrail', x: 560, y: 80, params: { fade: 0.012, join: 3, resolution: '128', room: 96 } },
        r1: { type: 'remap', x: 820, y: 80, params: { von: 'age', vto: 'density', fromLow: 0, fromHigh: 5, toLow: 0, toHigh: 1 } },
        r2: { type: 'rampgen', x: 1080, y: 80, params: { von: 'density', vto: 'colour', low: ORANGE, high: BLUE } },
        c1: { type: 'cameraview', x: 1080, y: 420, params: { turn: 24, tilt: -12, distance: 230, zoom: 1.05, fog: 0 } },
        s1: { type: 'studiolook', x: 1340, y: 80, params: { floor: 86, smooth: 'soft' } },
        n6: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('l1', 'out', 'a1', 'p:x'), w('l2', 'out', 'a1', 'p:y'), w('l3', 'out', 'a1', 'p:z'), w('a1', 'out', 'v1', 'shape'), w('v1', 'out', 'r1', 'source'), w('r1', 'out', 'r2', 'source'),
        w('r2', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  drift: {
    title: 'Drift: a letter that is carried off on a flow',
    // A block that keeps a volume, with a Volume Advect in it: every step what the block holds moves on along the "flow"
    // of a Noise, gets a little thinner (a Math on the distance) and the letter is joined to it again (Volume Combine).
    // So the letter stays, and what leaves it swirls away and thins out. The age travels with what flows (the row "age"):
    // a Remap and a Ramp paint it, new in blue and old in orange.
    goop: true,
    ledger: { technique: 'volume in a block', ground: 'lavender cove', composition: 'one letter', motion: 'flows', input: 'none' },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'S', size: 44, font: 'Anybody', weight: 900, y: 50 } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 14, colour: BLUE, material: 'soft plastic' } },
        n1: { type: 'noise', x: 300, y: 420, params: { basis: 'simplex', scale: 20, unit: '%', speed: 0.05, layers: '1', seed: 4 } },
        k1: { type: 'cache', x: 560, y: 760, params: { grid: 'half' } }, // (the flow as a picture that is kept: the block asks it at every cell)
        b1: { type: 'blockbegin', x: 560, y: 80, block: 'b2' },
        a1: { type: 'volumeadvect', x: 820, y: 80, params: { strength: 60 } },
        m1: { type: 'math', x: 1080, y: 80, params: { op: 'add', von: 'distance', value: 0.045 } },
        v1: { type: 'volumecombine', x: 1340, y: 80, params: { mode: 'smooth', smooth: 4 } },
        b2: { type: 'blockend', x: 1600, y: 80, params: { type: 'volume', smooth: 0.2, resolution: '192', width: 130, height: 96, depth: 40 } },
        r1: { type: 'remap', x: 1860, y: 80, params: { von: 'age', vto: 'density', fromLow: 0.3, fromHigh: 2.5, toLow: 0, toHigh: 1 } },
        r2: { type: 'rampgen', x: 2120, y: 80, params: { von: 'density', vto: 'colour', low: BLUE, high: ORANGE } },
        c1: { type: 'cameraview', x: 2120, y: 420, params: { turn: 14, tilt: -10, distance: 230, zoom: 1.0, fog: 0 } },
        s1: { type: 'studiolook', x: 2380, y: 80, params: { floor: 86, smooth: 'soft' } },
        n6: { type: 'output', x: 2640, y: 80 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('e1', 'out', 'b1', 'init'), w('b1', 'out', 'a1', 'volume'), w('n1', 'flow', 'k1', 'source'), w('k1', 'out', 'a1', 'velocity'), w('a1', 'out', 'm1', 'a'),
        w('m1', 'out', 'v1', 'a'), w('e1', 'out', 'v1', 'b'), w('v1', 'out', 'b2', 'source'), w('b2', 'out', 'r1', 'source'), w('r1', 'out', 'r2', 'source'),
        w('r2', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  reaction: {
    title: 'Reaction: two substances that grow shells inside shells',
    // Reaction-diffusion (Gray-Scott) in space, from blocks. Two blocks each keep the density of one substance: "food"
    // fills the box, "eater" starts as a letter. Every step both spread a little (a Volume Blur in each block), the
    // eater eats food and grows by it (food x eater x eater, three Maths), food is fed and the eater dies off a little.
    // What that makes is not drawn by anyone: shells inside shells, with gaps where the food ran out. The food only
    // lives in a ball (the last Math of its block), so that is as far as it gets; a box cuts the ball open. A Volume Distance makes a solid of the eater's
    // density for the Studio Look, and a Volume Measure with a Ramp paints it by its height.
    goop: true,
    ledger: { technique: 'volume in a block', ground: 'lavender cove', composition: 'one letter', motion: 'grows', input: 'none' },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        x1: { type: 'shape3d', x: 40, y: 80, params: { width: 50 } }, // (the food only lives in this ball)
        t1: { type: 'text', x: 40, y: 760, params: { text: 'b', size: 34, font: 'Anybody', weight: 900, y: 50 } },
        e1: { type: 'extrude', x: 300, y: 760, params: { depth: 10 } },
        a1: { type: 'blockbegin', x: 560, y: 80, block: 'a2' },
        b1: { type: 'blockbegin', x: 560, y: 760, block: 'b2' },
        d1: { type: 'volumeblur', x: 820, y: 80, params: { on: 'density', radius: 0.625, amount: 1 } },
        d2: { type: 'volumeblur', x: 820, y: 760, params: { on: 'density', radius: 0.625, amount: 0.5 } },
        m1: { type: 'math', x: 820, y: 420, params: { von: 'density', op: 'multiply' } }, // eater x eater
        m2: { type: 'math', x: 1080, y: 420, params: { von: 'density', op: 'multiply' } }, // x food
        m3: { type: 'math', x: 1340, y: 420, params: { von: 'density', op: 'multiply', value: 0.75 } }, // how fast they react
        f1: { type: 'remap', x: 1080, y: -260, params: { von: 'density', fromLow: 0, fromHigh: 1, toLow: 0.03375, toHigh: 0, limit: 'none' } }, // food is fed where it is short
        k1: { type: 'math', x: 1080, y: 1100, params: { von: 'density', op: 'multiply', value: 0.081 } }, // the eater dies off
        s1: { type: 'math', x: 1600, y: 80, params: { von: 'density', op: 'subtract' } },
        s2: { type: 'math', x: 1860, y: 80, params: { von: 'density', op: 'add' } },
        s5: { type: 'math', x: 2120, y: 80, params: { von: 'density', op: 'multiply' } },
        s3: { type: 'math', x: 1600, y: 760, params: { von: 'density', op: 'add' } },
        s4: { type: 'math', x: 1860, y: 760, params: { von: 'density', op: 'subtract' } },
        a2: { type: 'blockend', x: 2380, y: 80, params: { type: 'volume', keep: 'density', resolution: '96', iterations: 4, width: 34, height: 60, depth: 60 } },
        b2: { type: 'blockend', x: 2120, y: 760, params: { type: 'volume', keep: 'density', resolution: '96', iterations: 4, width: 34, height: 60, depth: 60 } },
        v1: { type: 'volumedistance', x: 2380, y: 760, params: { from: 'density', level: 0.25, resolution: '96', width: 34, height: 60, depth: 60 } },
        x2: { type: 'shape3d', x: 2380, y: 1100, params: { shape: 'box', z: -50, width: 100, height: 100, depth: 100 } }, // (the back half of the room: it cuts the ball open, so you look into it)
        v2: { type: 'volumecombine', x: 2640, y: 1100, params: { mode: 'intersect' } },
        h1: { type: 'volumemeasure', x: 2640, y: 760, params: { measure: 'height' } },
        r1: { type: 'remap', x: 2900, y: 760, params: { von: 'density', fromLow: 0.3, fromHigh: 0.7, toLow: 0, toHigh: 1 } },
        r2: { type: 'rampgen', x: 3160, y: 760, params: { von: 'density', vto: 'colour', low: BLUE, high: ORANGE } },
        c1: { type: 'cameraview', x: 3160, y: 1100, params: { turn: 24, tilt: -14, distance: 200, zoom: 1.3, fog: 0 } },
        l1: { type: 'studiolook', x: 3420, y: 760, params: { floor: 80, smooth: 'soft' } },
        n6: { type: 'output', x: 3680, y: 760 },
      },
      wires: [w('x1', 'out', 'a1', 'init'), w('t1', 'out', 'e1', 'distance'), w('e1', 'out', 'b1', 'init'), w('a1', 'out', 'd1', 'volume'), w('b1', 'out', 'd2', 'volume'),
        w('b1', 'out', 'm1', 'a'), w('b1', 'out', 'm1', 'b'), w('m1', 'out', 'm2', 'a'), w('a1', 'out', 'm2', 'b'), w('m2', 'out', 'm3', 'a'),
        w('a1', 'out', 'f1', 'source'), w('b1', 'out', 'k1', 'a'),
        w('d1', 'out', 's1', 'a'), w('m3', 'out', 's1', 'b'), w('s1', 'out', 's2', 'a'), w('f1', 'out', 's2', 'b'), w('s2', 'out', 's5', 'a'), w('x1', 'out', 's5', 'b'), w('s5', 'out', 'a2', 'source'),
        w('d2', 'out', 's3', 'a'), w('m3', 'out', 's3', 'b'), w('s3', 'out', 's4', 'a'), w('k1', 'out', 's4', 'b'), w('s4', 'out', 'b2', 'source'),
        w('b2', 'out', 'v1', 'volume'), w('v1', 'out', 'v2', 'a'), w('x2', 'out', 'v2', 'b'), w('v2', 'out', 'h1', 'volume'), w('h1', 'out', 'r1', 'source'), w('r1', 'out', 'r2', 'source'), w('r2', 'out', 'l1', 'volume'), w('c1', 'out', 'l1', 'camera'), w('l1', 'out', 'n6', 'source')],
    },
  },
  sponge: {
    title: 'Sponge: the same reaction from many specks',
    goop: true,
    ledger: { technique: 'volume in a block', ground: 'lavender cove', composition: 'one ball', motion: 'grows', input: 'none' },
    graph: null, // (the graph of Reaction with another start: made at the end of this file)
  },
  meltdown: {
    title: 'Meltdown: a word runs out into a puddle',
    // The Volume Grow on "melt" keeps how full every cell of its box is, and lets that run down and out: the word
    // slumps and ends as a puddle with the same volume. The slab in "floor" is what it comes to rest on; the box of
    // the node (tab Box) ends at the floor of the studio and is where the melt can go. "speed" is how
    // fast, "runny" how flat the puddle gets. Restart the time to see it again.
    goop: true,
    ledger: { technique: 'volume that melts', ground: 'lavender cove', composition: 'word on a slab', motion: 'melts', input: 'none' },
    wall: { at: 5 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'HOT', size: 30, font: 'Anybody', weight: 900, y: 66 } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 14, colour: ORANGE, material: 'soft plastic' } },
        f1: { type: 'shape3d', x: 300, y: 380, params: { shape: 'box', y: 81, width: 92, height: 6, depth: 52, round: 0.3, colour: GROUND } },
        g1: { type: 'volumegrow', x: 560, y: 80, params: { mode: 'melt', speed: 14, resolution: '128', width: 60, height: 68, depth: 62 } },
        v1: { type: 'volumecombine', x: 820, y: 80 },
        c1: { type: 'cameraview', x: 820, y: 420, params: { turn: 18, tilt: -20, distance: 230, zoom: 1.15, fog: 0 } },
        s1: { type: 'studiolook', x: 1080, y: 80, params: { floor: 84, smooth: 'soft' } },
        n6: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('e1', 'out', 'g1', 'volume'), w('f1', 'out', 'g1', 'floor'), w('g1', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('s1', 'out', 'n6', 'source')],
    },
  },
  slime: {
    title: 'Slime: goop on the points of a fluid',
    // A block of points falls as a fluid (Fluid 3D) and splashes out over the floor of its box. The recipe Goop draws
    // every point as a ball that melts into its neighbours, so the fluid is one skin of slime, lit in a studio. More
    // points make a finer slime; "smooth" on the Goop says how far they melt. Restart the time to see it fall again.
    goop: true,
    ledger: { technique: 'goop on a fluid', ground: 'lavender cove', composition: 'splash on a floor', motion: 'falls and runs', input: 'none' },
    wall: { at: 0.7 },
    graph: {
      format: 2, ground: '#ece2eb', duration: 8,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 1500, x: 50, y: 36, width: 28, height: 24, depth: 28, size: 14, colour: LIME } },
        n2: { type: 'fluid3d', x: 300, y: 80, params: { pressure: 'solve', substeps: 1, cohesion: 0.5, resolution: '48', width: 70, height: 56, depth: 70, calm: 1.3, viscosity: 1 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 18, tilt: -16, distance: 230, zoom: 1.05, fog: 0 } },
        g1: { type: 'goop', x: 560, y: 80, params: { material: 'soft plastic', smooth: 8, resolution: '128', slices: '32', floor: 79 } },
        n6: { type: 'output', x: 820, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'g1', 'points'), w('c1', 'out', 'g1', 'camera'), w('g1', 'out', 'n6', 'source')],
    },
  },
};

// Sponge: the Reaction above, started from specks of a noise in place of a letter. One seed grows shells inside shells;
// many seeds meet, and what is left between them are tubes. A ball a little smaller than that of the food takes the
// skin off, so they show.
{
  const graph = structuredClone(EXAMPLES.reaction.graph), n = graph.nodes;
  delete n.t1; delete n.e1;
  n.q1 = { type: 'noise', x: 40, y: 760, params: { basis: 'simplex', scale: 5, unit: '%', speed: 0, layers: '1', low: 0, high: 1, seed: 2 } };
  n.q2 = { type: 'remap', x: 300, y: 760, params: { von: 'density', fromLow: 0.8, fromHigh: 0.85, toLow: 0, toHigh: 1 } };
  n.x2 = { type: 'shape3d', x: n.x2.x, y: n.x2.y, params: { width: 42 } };
  // Only where the eater is thickest is solid, and that is the tubes. All of it happens between 0.3 and 0.42 of the
  // eater, so a Remap stretches that to 0..1 first: "level" on the Volume Distance is a slider with room.
  n.q3 = { type: 'remap', x: n.v1.x - 130, y: n.v1.y - 180, params: { von: 'density', fromLow: 0.3, fromHigh: 0.42, toLow: 0, toHigh: 1 } };
  n.v1.params.level = 0.5;
  graph.wires = graph.wires.filter((x) => !['t1', 'e1'].includes(x.from[0]) && !(x.from[0] === 'b2' && x.to[0] === 'v1')).concat([w('q1', 'volume', 'q2', 'source'), w('q2', 'out', 'b1', 'init'), w('b2', 'out', 'q3', 'source'), w('q3', 'out', 'v1', 'volume')]);
  EXAMPLES.sponge.graph = graph;
}
