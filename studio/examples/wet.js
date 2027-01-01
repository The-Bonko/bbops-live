// bbops live studio — Direction C, Fotostudio, glass, water and cloth.
// The list of all examples is made in ../examples.js.

import { w, LENS_CONTOURS, LENS_HEAT, GRAB } from './shared.js';
// Grab the glass: while pressed it slides after the pointer and pushes the water, and glides back on release.
const GLASS_GRAB = GRAB([40, 620], [{ to: ['cup', 'x'], from: 'x', rest: 50, lo: 45, hi: 55 }]);
// Grab the lamp: while pressed it follows the pointer, and glides back on release.
const CAUSTICS_GRAB = GRAB([300, 940], [{ to: ['l1', 'x'], from: 'x', rest: 78, lo: 0, hi: 100 }, { to: ['l1', 'y'], from: 'y', rest: 0, lo: -30, hi: 100 }]);

// The flow of a Smoke as a picture: a is "flow", b the walls. Coloured by its way and as bright as it is fast (k1: how fast is bright); the walls in lime.
const STREAM = `let v: vec2f = a.xy;
let s: f32 = sqrt(clamp(length(v) * k1 * 0.02, 0.0, 1.0));
let dir: vec2f = select(vec2f(1.0, 0.0), v / max(length(v), 0.000001), length(v) > 0.000001);
let hue: vec3f = 0.5 + 0.5 * cos(atan2(dir.y, dir.x) + vec3f(0.0, 2.094, 4.189));
let col: vec3f = mix(vec3f(0.07, 0.13, 0.11), hue, s);
return vec4f(mix(col, vec3f(0.867, 1.0, 0.459), clamp(b.x, 0.0, 1.0)), 1.0);`;

export const EXAMPLES = {
  pour: {
    title: 'Pour: orange and lime liquid that pours over two lavender letters and runs off them in thin threads, on ink',
    short: 'Pour', added: '2026-12-28',
    ledger: { technique: 'liquid in the plane (reintegration tracking)', ground: 'ink', composition: 'word under a lip', motion: 'pour', input: 'pointer' },
    wall: { at: 6 },
    // A Fluid 2D holds one bit of liquid in every cell, with its own place inside the cell, so it runs in threads one
    // pixel thin and nothing of it gets lost. It pours from a lip at the top where a moving Noise lets it through, runs
    // around the letters (their mask, softened, is "walls") and out at the bottom. Its colour comes in with it: orange or
    // lime by slow bands. The letters themselves are real HTML on top. Move the mouse through the liquid to stir it.
    graph: {
      format: 2, detail: 'fine', duration: 20, ground: '#08090b',
      nodes: {
        t1: { type: 'text', x: 40, y: 60, why: 'The word the liquid runs over, as real letters', params: { text: 'bb', font: 'Anybody, system-ui, sans-serif', size: 46, weight: 800, y: 60, colour: [0.925, 0.886, 0.922], letters: 'always' } },
        soft: { type: 'blur', x: 300, y: 60, why: 'A soft edge, so the liquid finds a smooth way around the letters', params: { radius: 4 } },
        bar: { type: 'shape', x: 40, y: 300, why: 'The lip it pours from, above the letters', params: { shape: 'box', x: 50, y: 2, width: 60, height: 2.5, edge: 1 } },
        gush: { type: 'noise', x: 40, y: 480, why: 'Moving gaps along the lip, so it pours in ropes and drips', params: { scale: 60, speed: 0.6 } },
        pour: { type: 'math', x: 300, y: 360, why: 'The lip, only where the noise is high', params: { op: 'expression', expr: 'a * smoothstep(0.55, 0.62, b)' } },
        hue: { type: 'noise', x: 300, y: 620, why: 'Slow bands that decide the colour of what pours', params: { scale: 260, speed: 0.15 } },
        band: { type: 'math', x: 560, y: 620, why: 'Hard borders between the bands, so the two colours stay apart as streaks', params: { op: 'expression', expr: 'smoothstep(0.47, 0.53, a)' } },
        c1: { type: 'colour', x: 300, y: 800, params: { colour: [1, 0.36, 0.2] } },
        c2: { type: 'colour', x: 300, y: 940, params: { colour: [0.867, 1, 0.459] } },
        ink: { type: 'mix', x: 560, y: 760, why: 'Orange or lime, by the slow bands' },
        f1: { type: 'fluid2d', x: 820, y: 160, why: 'The liquid: one bit per cell, so it runs in threads one pixel thin', params: { edges: 'open bottom' } },
        bg: { type: 'colour', x: 820, y: 440, params: { colour: [0.031, 0.035, 0.043] } },
        lay: { type: 'blend', x: 1080, y: 160, why: 'The liquid over the dark ground' },
        out: { type: 'output', x: 1340, y: 160 },
      },
      wires: [w('t1', 'out', 'soft', 'source'), w('soft', 'out', 'f1', 'walls'), w('bar', 'out', 'pour', 'a'), w('gush', 'out', 'pour', 'b'), w('pour', 'out', 'f1', 'source'),
        w('c1', 'out', 'ink', 'a'), w('c2', 'out', 'ink', 'b'), w('hue', 'out', 'band', 'a'), w('band', 'out', 'ink', 'by'), w('ink', 'out', 'f1', 'dye'),
        w('bg', 'out', 'lay', 'a'), w('f1', 'dye', 'lay', 'b'), w('lay', 'out', 'out', 'source')],
      style: { colours: { ground: '#08090b', text: '#ece2eb', accent: '#ff5c33' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 800, stretch: 'normal' } } },
    },
    tips: [
      { at: 'f1', text: 'The liquid. "cohesion" and "rest" make the threads: more of either and it draws together into strings and drops. Try the presets Water, Honey and Mercury. "density" and "velocity" are there for a Light Cast or a Trail.' },
      { at: 'pour', text: 'Where it pours: the lip, only where the moving Noise is high. Wire the bar straight into "source" for one sheet of liquid.' },
      { at: 'soft', text: 'The letters as walls. A soft edge gives the liquid a smoother way around them; the letters you see are the real HTML of the Text.' },
    ],
  },
  smoke: {
    title: 'Smoke: light smoke that rises around two lime shapes, on deep green',
    ledger: { technique: 'smoke in the plane', ground: 'deep green', composition: 'rising', motion: 'flow', input: 'pointer' },
    wall: { at: 4 },
    // Smoke is one node: it wells up from a strip at the bottom ("source") and goes around the disc and the bar ("walls").
    // Its mask mixes two Colours, the ground and the smoke, and the shapes lie on top in lime. Move the mouse through it.
    graph: {
      format: 2,
      nodes: {
        disc: { type: 'shape', x: 40, y: 40, params: { shape: 'circle', x: 60, y: 42, width: 30, height: 30, edge: 2 } },
        bar: { type: 'shape', x: 40, y: 230, params: { shape: 'box', x: 34, y: 62, width: 26, height: 5, round: 2.5, turn: -18, edge: 2 } },
        floor: { type: 'shape', x: 300, y: 420, params: { shape: 'box', x: 50, y: 99, width: 240, height: 10, edge: 60 } },
        walls: { type: 'math', x: 300, y: 110, params: { op: 'max' } },
        smoke: { type: 'smoke', x: 560, y: 110 },
        ground: { type: 'colour', x: 560, y: 420, params: { colour: [0.122, 0.231, 0.2] } },
        light: { type: 'colour', x: 560, y: 560, params: { colour: [0.925, 0.886, 0.922] } },
        air: { type: 'mix', x: 820, y: 110 },
        ink: { type: 'colour', x: 820, y: 420, params: { colour: [0.867, 1, 0.459] } },
        both: { type: 'mix', x: 1080, y: 110 },
        // under the lens: the flow of the smoke, in the colour of its way and as bright as it is fast, the walls in lime
        stream: { type: 'kernel', x: 1080, y: 420, params: { code: STREAM, k1: 0.5 } },
        lens: { type: 'lens', x: 1340, y: 110 },
        out: { type: 'output', x: 1600, y: 110 },
      },
      wires: [
        w('disc', 'out', 'walls', 'a'), w('bar', 'out', 'walls', 'b'), w('floor', 'out', 'smoke', 'source'), w('walls', 'out', 'smoke', 'walls'),
        w('ground', 'out', 'air', 'a'), w('light', 'out', 'air', 'b'), w('smoke', 'smoke', 'air', 'by'),
        w('air', 'out', 'both', 'a'), w('ink', 'out', 'both', 'b'), w('walls', 'out', 'both', 'by'),
        w('smoke', 'flow', 'stream', 'a'), w('walls', 'out', 'stream', 'b'), w('both', 'out', 'lens', 'picture'), w('stream', 'out', 'lens', 'under'), w('lens', 'out', 'out', 'source'),
      ],
      style: { colours: { ground: '#1f3b33', text: '#ece2eb', accent: '#ddff75' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 800, stretch: 'expanded' } } },
    },
  },
  settle: {
    title: 'Glass: a glass b in front of an ink b, on lime',
    ledger: { technique: 'raytraced glass letters', ground: 'lime', composition: 'pair', motion: 'settle', input: 'none' },
    wall: { at: 3 },
    // Two solid letters on a lime floor. The front one is frosted glass, deeper in colour where it is thicker ("depth" of
    // its Extrude, "reach" of the Surface); the ink one shows through it. The glass lets the light through in its shadow,
    // in its own colour ("glass shadow" of the Shade). All of that is rays left to chance: leave it alone and the grain
    // goes away. Drag the lamp on the canvas or turn the Camera, and it follows at once and then settles again.
    graph: {
      format: 2,
      nodes: {
        t1: { type: 'text', x: 40, y: 60, params: { text: 'b', font: 'Anybody, system-ui, sans-serif', size: 78, weight: 800, x: 37, y: 56, letters: 'never' } },
        t2: { type: 'text', x: 40, y: 300, params: { text: 'b', font: 'Anybody, system-ui, sans-serif', size: 78, weight: 800, x: 63, y: 56, letters: 'never' } },
        e1: { type: 'extrude', x: 300, y: 60, params: { depth: 12, z: 16, round: 4, grid: 'full', edge: 'smooth', colour: [0.95, 0.75, 0.95] } },
        e2: { type: 'extrude', x: 300, y: 300, params: { depth: 14, z: -14, round: 4, grid: 'full', edge: 'smooth', colour: [0.03, 0.035, 0.045] } },
        f1: { type: 'shape3d', x: 300, y: 540, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, round: 0.5, colour: [0.867, 1, 0.459] } },
        v1: { type: 'volumecombine', x: 560, y: 400 },
        v2: { type: 'volumecombine', x: 820, y: 520 },
        c1: { type: 'cameraview', x: 560, y: 660, params: { turn: 22, tilt: -21, distance: 205, fog: 0 } },
        s1: { type: 'volumesurface', x: 820, y: 60, params: { steps: '128', grid: 'picture' } },
        s2: { type: 'volumesurface', x: 820, y: 280, params: { steps: '128', grid: 'picture' } },
        g1: { type: 'surface', x: 1080, y: 60, params: { clear: 0.92, rough: 0.3, fresnel: 0.8, refraction: 0, reach: 60 } },
        l1: { type: 'lightsrc', x: 1080, y: 660, params: { x: 30, y: -10, height: 120, radius: 220, colour: [1.0, 0.98, 0.94], intensity: 2.4, softness: 0.15 } },
        n5: { type: 'shade', x: 1340, y: 280, params: { softShadows: 'whole lamp', softOnWeb: 'on', reflections: 0.05, matte: 0.8, bounce: 1, denoise: 1, edges: 'smooth', tone: 'film', glass: 'real', glassShadow: 'clear', index: 1.5, environment: [0.9, 0.95, 0.8], ambient: 0.5 } },
        n6: { type: 'output', x: 1600, y: 280 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('t2', 'out', 'e2', 'distance'), w('e2', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 'v2', 'a'), w('e1', 'out', 'v2', 'b'),
        w('e1', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('v1', 'out', 's2', 'volume'), w('c1', 'out', 's2', 'camera'),
        w('s1', 'surface', 'g1', 'surface'), w('g1', 'surface', 'n5', 'surface'), w('s2', 'surface', 'n5', 'surface2'),
        w('v2', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  caustics: {
    title: 'Caustics: the light that one glass ring bends together, on orange',
    ledger: { technique: 'glass caustics', ground: 'orange', composition: 'single object', motion: 'still', input: 'lamp' },
    wall: { at: 3 },
    // One ring of glass on a floor, under one Light. "glass caustics" of the Shade follows the light of that lamp through
    // the glass: the ring draws it into a bright curve, and where the light was taken from, the shadow is dark. Drag the
    // lamp on the canvas, or set "index" of the Shade (1 bends nothing). With "glass caustics" at 0 the glass throws the
    // shadow of something closed.
    graph: {
      format: 2,
      nodes: {
        b2: { type: 'shape3d', x: 40, y: 240, params: { shape: 'torus', width: 62, height: 62, depth: 15, x: 54, y: 49, z: 0, turn: 30, colour: [0.86, 0.9, 1] } },
        f1: { type: 'shape3d', x: 40, y: 600, params: { shape: 'box', y: 84, width: 4000, height: 6, depth: 4000, round: 0.5, colour: [1, 0.36, 0.2] } },
        v3: { type: 'volumecombine', x: 560, y: 500 },
        c1: { type: 'cameraview', x: 560, y: 680, params: { turn: 14, tilt: -24, distance: 230, fog: 0 } },
        s1: { type: 'volumesurface', x: 820, y: 60, params: { steps: '128', grid: 'picture' } },
        s2: { type: 'volumesurface', x: 820, y: 280, params: { steps: '128', grid: 'picture' } },
        g1: { type: 'surface', x: 1080, y: 60, params: { clear: 0.95, rough: 0.12, fresnel: 0.8, refraction: 0, reach: 160 } },
        l1: { type: 'lightsrc', x: 1080, y: 680, params: { x: 78, y: 0, height: 60, radius: 210, colour: [1.0, 0.97, 0.92], intensity: 2.8, softness: 0.05 } },
        n5: { type: 'shade', x: 1340, y: 280, params: { edges: 'smooth', tone: 'film', glass: 'real', glassShadow: 'clear', glassCaustics: 1, index: 1.5, environment: [1, 0.85, 0.78], ambient: 0.28 } },
        deep: { type: 'kernel', x: 1340, y: 600, params: { code: LENS_CONTOURS([0.98, 0.86, 0.8], [0.03, 0.035, 0.045]), k1: 0.5 } },
        lens: { type: 'lens', x: 1600, y: 280 },
        ...CAUSTICS_GRAB.nodes,
        n6: { type: 'output', x: 1860, y: 280 },
      },
      wires: [w('b2', 'out', 'v3', 'a'), w('f1', 'out', 'v3', 'b'),
        w('b2', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('f1', 'out', 's2', 'volume'), w('c1', 'out', 's2', 'camera'),
        w('s1', 'surface', 'g1', 'surface'), w('g1', 'surface', 'n5', 'surface'), w('s2', 'surface', 'n5', 'surface2'),
        w('v3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'lens', 'picture'), w('s1', 'depth', 'deep', 'a'), w('deep', 'out', 'lens', 'under'), w('lens', 'out', 'n6', 'source'), ...CAUSTICS_GRAB.wires],
      style: { colours: { ground: '#ff5c33', text: '#08090b', accent: '#dce6ff' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 800, stretch: 'expanded' } } },
    },
  },
  waterfloor: {
    title: 'Water: clear water that splashes into a blue dish, with the light it bends',
    ledger: { technique: 'fluid with caustics', ground: 'blue', composition: 'dish on a floor', motion: 'splash', input: 'none' },
    wall: { at: 1.2 },
    // A block of points falls as water (Fluid 3D) over a ball, into a shallow dish in the floor (two Shape 3Ds, shown by
    // a Volume Surface). The dish is what holds the water: without it, it runs to the walls of the box of the Fluid 3D.
    // The floor is in the world of the Fluid 3D too: water that spills lies on it, not on the floor of the box below it,
    // where its skin and the top of the floor were one surface and showed as grey stripes (31 Dec 2026).
    // The Shade sends its rays to the lamp through a Points to Density of the water, wired into "smoke": "smoke" is how
    // dark the shadow of the water is, and "caustics" how much the water bends the light, which gives the bright lines on
    // the floor and on the ball. Set "caustics" to 0 for the shadow alone.
    graph: {
      format: 2, duration: 8,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 30000, x: 50, y: 36, width: 42, height: 32, depth: 42, size: 9, colour: [0.86, 0.95, 1] } },
        s1: { type: 'shape3d', x: 40, y: 400, params: { y: 73.5, width: 23, colour: [0.925, 0.886, 0.922] } },
        n2: { type: 'fluid3d', x: 300, y: 80, params: { pressure: 'solve', substeps: 1, cohesion: 0.3, resolution: '64', width: 130, height: 90, depth: 130, calm: 1.3, viscosity: 1 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 16, tilt: -22, distance: 380, fog: 0, zoom: 0.88 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 22, y: 5, height: 80, radius: 240, colour: [1.0, 0.97, 0.9], intensity: 2.2 } },
        c1: { type: 'cameraview', x: 40, y: 560, why: 'From a little above, so the puddle and its veins show', params: { turn: 15, tilt: -24, distance: 340, fog: 0 } },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 28, size: 1.9, join: 50, close: 40, reach: 1100, clear: 0.97, refraction: 40, haze: 0, gloss: 0.6, fresnel: 1.5 } },
        n4: { type: 'volumesurface', x: 560, y: 400 },
        gr: { type: 'shape3d', x: 40, y: 560, params: { shape: 'box', y: 93, width: 4000, height: 4, depth: 4000, colour: [0.231, 0.357, 1] } },
        gs: { type: 'volumesurface', x: 560, y: 560 },
        dish: { type: 'shape3d', x: 40, y: 720, params: { shape: 'cup', y: 83, width: 120, height: 16, wall: 6, colour: [0.231, 0.357, 1] } },
        fl: { type: 'volumecombine', x: 300, y: 560, params: { mode: 'union' } },
        wo: { type: 'volumecombine', x: 300, y: 720, params: { mode: 'union' } },
        un: { type: 'volumecombine', x: 300, y: 400, params: { mode: 'union' } },
        den: { type: 'pointstodensity', x: 560, y: -80, params: { resolution: '64', width: 130, height: 90, depth: 130 } },
        n5: { type: 'shade', x: 820, y: 240, params: { ambient: 0.22, environment: [0.9, 0.92, 1], reflections: 0.04, index: 1.33, smokeDensity: 2, caustics: 4, tone: 'film' } },
        n6: { type: 'output', x: 1080, y: 240 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('gr', 'out', 'fl', 'a'), w('dish', 'out', 'fl', 'b'), w('s1', 'out', 'wo', 'a'), w('fl', 'out', 'wo', 'b'), w('wo', 'out', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('s1', 'out', 'n4', 'volume'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n4', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('n4', 'surface', 'n5', 'surface2'), w('l1', 'light', 'n5', 'light'), w('s1', 'out', 'un', 'a'), w('fl', 'out', 'un', 'b'), w('un', 'out', 'n5', 'world'), w('fl', 'out', 'gs', 'volume'), w('c1', 'out', 'gs', 'camera'), w('gs', 'surface', 'n5', 'surface3'),
        w('n2', 'out', 'den', 'points'), w('den', 'out', 'n5', 'smoke'), w('n5', 'out', 'n6', 'source')],
    },
  },
  waterletters: {
    title: 'Pop: orange letters of liquid that fall into a glass, on lavender',
    ledger: { technique: 'fluid from letters', ground: 'lavender', composition: 'word above a glass', motion: 'pour', input: 'none' },
    wall: { at: 0.25 },
    // Scatter fills the letters of a Text with points, and "depth" makes them solid letters. The Fluid 3D lets them fall
    // as water. "Glass" is a subnet: open it to see the cup the water runs into, and the look of the glass.
    // Type another word in the Text, or move the camera. Press and drag to slide the glass.
    graph: {
      format: 2, duration: 8, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'POP', font: 'Anybody, system-ui, sans-serif', size: 23, weight: 600, y: 14, letters: 'never' } },
        n1: { type: 'scatter', x: 300, y: 80, params: { count: 65000, depth: 24, size: 7, colour: [1, 0.36, 0.2] } },
        g1: { type: 'subnet', title: 'Glass', x: 300, y: 400, params: {}, graph: {
          nodes: {
            in: { type: 'subin', x: 40, y: 240, ports: [{ name: 'camera' }], knobs: [] },
            cup: { type: 'shape3d', x: 40, y: 400, params: { shape: 'cup', y: 64, width: 64, height: 56, wall: 4, colour: [0.96, 0.97, 1.0] } },
            cupview: { type: 'volumesurface', x: 340, y: 80, params: { grid: 'picture' } },
            glass: { type: 'surface', x: 640, y: 80, params: { clear: 1, refraction: 6, fresnel: 0.5 } },
            out: { type: 'subout', x: 940, y: 360, ports: [{ name: 'world' }, { name: 'glass' }] },
            ...GLASS_GRAB.nodes,
          },
          wires: [w('cup', 'out', 'cupview', 'volume'), w('in', 'camera', 'cupview', 'camera'),
            w('cupview', 'surface', 'glass', 'surface'), w('cup', 'out', 'out', 'world'), w('glass', 'surface', 'out', 'glass'), ...GLASS_GRAB.wires],
        } },
        n2: { type: 'fluid3d', x: 560, y: 80, params: { pressure: 'solve', substeps: 1, cohesion: 0.6, resolution: '64', width: 90, height: 70, depth: 60 } },
        c1: { type: 'cameraview', x: 40, y: 620, params: { turn: 15, tilt: -18, distance: 340, fog: 0 } },
        b1: { type: 'colour', x: 820, y: 460, params: { colour: [0.925, 0.886, 0.922] } },
        c1: { type: 'cameraview', x: 40, y: 560, why: 'From a little above, so the puddle and its veins show', params: { turn: 15, tilt: -24, distance: 340, fog: 0 } },
        n3: { type: 'fluidsurface', x: 820, y: 80, params: { smooth: 26, reach: 200, clear: 0.2, close: 0 } },
        n4: { type: 'shade', x: 1080, y: 240, params: { environment: [0.95, 0.92, 0.97], ambient: 0.5, edges: 'smooth' } },
        thick: { type: 'kernel', x: 1080, y: 520, params: { code: LENS_HEAT([0.8, 0.76, 0.8], [1, 0.36, 0.2], [0.03, 0.035, 0.045]), k1: 0.5 } },
        lens: { type: 'lens', x: 1340, y: 240 },
        n5: { type: 'output', x: 1600, y: 240 },
      },
      wires: [w('t1', 'out', 'n1', 'mask'), w('n1', 'out', 'n2', 'source'), w('g1', 'world', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'g1', 'camera'),
        w('n3', 'surface', 'n4', 'surface'), w('g1', 'glass', 'n4', 'surface2'), w('b1', 'out', 'n4', 'behind'), w('n4', 'out', 'lens', 'picture'), w('n3', 'thickness', 'thick', 'a'), w('thick', 'out', 'lens', 'under'), w('lens', 'out', 'n5', 'source')],
      style: { colours: { ground: '#ece2eb', text: '#08090b', accent: '#ff5c33' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 600, stretch: 'normal' } } },
    },
  },
  halfhalf: {
    title: 'Half and half: matte orange paint and lime pearl that pour into one glass and mix, on lavender',
    short: 'Half and half', added: '2026-12-26',
    ledger: { technique: 'fluid that mixes colour and material', ground: 'lavender', composition: 'two words above a glass', motion: 'pour', input: 'drag' },
    wall: { at: 0.25 },
    // Two words of points, each with a colour and a number "material" (0 and 1). The Fluid 3D on "colors: mix" lets points
    // that meet share their colour and that number. The Fluid Surface gives the number as a picture, "material", and the
    // Surface behind it lays its look of pearl where that picture says: paint, pearl, and everything between.
    graph: {
      format: 2, duration: 10, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'HALF', font: 'Anybody, system-ui, sans-serif', size: 15, weight: 600, y: 9, letters: 'never' } },
        t2: { type: 'text', x: 40, y: 300, params: { text: 'HALF', font: 'Anybody, system-ui, sans-serif', size: 15, weight: 600, y: 25, letters: 'never' } },
        n1: { type: 'scatter', x: 300, y: 80, params: { count: 32000, depth: 44, size: 7, colour: [1, 0.36, 0.2] } },
        n6: { type: 'scatter', x: 300, y: 300, params: { count: 32000, depth: 44, size: 7, colour: [0.867, 1, 0.459], seed: 2 } },
        pa: { type: 'pointattribute', x: 560, y: 80, title: 'paint', params: { name: 'material', from: 'number', number: 0 } },
        pb: { type: 'pointattribute', x: 560, y: 300, title: 'pearl', params: { name: 'material', from: 'number', number: 1 } },
        pm: { type: 'pointmerge', x: 820, y: 80 },
        g1: { type: 'subnet', title: 'Glass', x: 820, y: 400, params: {}, graph: {
          nodes: {
            in: { type: 'subin', x: 40, y: 240, ports: [{ name: 'camera' }], knobs: [] },
            cup: { type: 'shape3d', x: 40, y: 400, params: { shape: 'cup', y: 66, width: 64, height: 52, wall: 4, colour: [0.96, 0.97, 1.0] } },
            cupview: { type: 'volumesurface', x: 340, y: 80, params: { grid: 'picture' } },
            glass: { type: 'surface', x: 640, y: 80, params: { clear: 1, refraction: 6, fresnel: 0.5 } },
            out: { type: 'subout', x: 940, y: 360, ports: [{ name: 'world' }, { name: 'glass' }] },
            ...GLASS_GRAB.nodes,
          },
          wires: [w('cup', 'out', 'cupview', 'volume'), w('in', 'camera', 'cupview', 'camera'),
            w('cupview', 'surface', 'glass', 'surface'), w('cup', 'out', 'out', 'world'), w('glass', 'surface', 'out', 'glass'), ...GLASS_GRAB.wires],
        } },
        n2: { type: 'fluid3d', x: 1080, y: 80, params: { pressure: 'solve', substeps: 1, cohesion: 0.4, resolution: '64', width: 68, height: 120, depth: 68, colors: 'mix', mix: 0.3, rest: 0, number: 'material' } },
        c1: { type: 'cameraview', x: 40, y: 620, params: { turn: 15, tilt: -18, distance: 340, fog: 0 } },
        b1: { type: 'colour', x: 1340, y: 620, params: { colour: [0.925, 0.886, 0.922] } },
        c1: { type: 'cameraview', x: 40, y: 560, why: 'From a little above, so the puddle and its veins show', params: { turn: 15, tilt: -24, distance: 340, fog: 0 } },
        n3: { type: 'fluidsurface', x: 1340, y: 80, params: { smooth: 26, close: 0, gloss: 0.15, fresnel: 0.1, material: 'material' } },
        su: { type: 'surface', x: 1600, y: 80, title: 'pearl', params: { film: 0.55, rough: 0.08, gloss: 3, fresnel: 1.6 } },
        n4: { type: 'shade', x: 1860, y: 240, params: { environment: [0.95, 0.92, 0.97], ambient: 0.5, edges: 'smooth' } },
        n5: { type: 'output', x: 2120, y: 240 },
      },
      wires: [w('t1', 'out', 'n1', 'mask'), w('t2', 'out', 'n6', 'mask'), w('n1', 'out', 'pa', 'points'), w('n6', 'out', 'pb', 'points'), w('pa', 'out', 'pm', 'points'), w('pb', 'out', 'pm', 'more'),
        w('pm', 'out', 'n2', 'source'), w('g1', 'world', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'g1', 'camera'),
        w('n3', 'surface', 'su', 'surface'), w('n3', 'material', 'su', 'lookMap'), w('su', 'surface', 'n4', 'surface'), w('g1', 'glass', 'n4', 'surface2'), w('b1', 'out', 'n4', 'behind'), w('n4', 'out', 'n5', 'source')],
      style: { colours: { ground: '#ece2eb', text: '#08090b', accent: '#ff5c33' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 600, stretch: 'normal' } } },
    },
    tips: [
      { at: 'pb', text: 'Writes the number "material" on every point: 0 on the orange word, 1 on the lime one. Any name will do, as long as the Fluid 3D and the Fluid Surface are told the same one.' },
      { at: 'n2', text: '"colors: mix" lets points that meet share their colour, and the number in "number" with it. "mix" is how fast; "rest" 0 keeps the streaks once it lies still.' },
      { at: 'n3', text: 'Its output "material" is that number over the skin: black is paint, white is pearl. Display it to see where the two have mixed.' },
      { at: 'su', text: 'The look of the pearl: a thin film that turns through the rainbow, and a hard shine. Its "look mask" says where it counts; elsewhere the fluid keeps the look of the Fluid Surface. Try "metal" or "clear" here.' },
    ],
  },
  marbledpour: {
    title: 'Marbled pour: a word of ink with lime veins that falls and splashes into a puddle, the veins folding with it, on lavender',
    short: 'Marbled pour', added: '2026-12-29',
    ledger: { technique: 'a texture that flows with the fluid', ground: 'lavender', composition: 'a word that falls into a puddle', motion: 'pour', input: 'none' },
    // A texture on a fluid that goes where the fluid goes: every point of the word reads a Noise once, at its home, and is
    // ink or lime by it (Point Style). The Fluid 3D keeps the colour of every point ("colors: keep"), so as the word
    // falls, spreads and folds, the veins are stretched and folded with it. A Map would hold the pattern still in the
    // world while the fluid ran through it.
    graph: {
      format: 2, detail: 'fine', duration: 10, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, why: 'The word the fluid is made of', params: { text: 'FLOW', font: 'Anybody, system-ui, sans-serif', size: 15, weight: 800, y: 12, letters: 'never' } },
        n1: { type: 'scatter', x: 300, y: 80, why: 'Points in the letters, a thick slab of them', params: { count: 48000, depth: 44, size: 7, colour: [0.075, 0.08, 0.09] } },
        veins: { type: 'noise', version: 2, x: 300, y: 300, why: 'The pattern: read once by every point, where it was made', params: { seed: 3, scale: 34 } },
        ps: { type: 'pointstyle', x: 560, y: 80, why: 'Lime where the Noise is high, ink elsewhere, with no colours between', params: { readat: 'home', low: 0.5, high: 0.56, tint: 1, colour: [0.867, 1, 0.459], colourway: 'switch' } },
        n2: { type: 'fluid3d', x: 820, y: 80, why: 'The fluid; every point keeps its colour as it flows', params: { pressure: 'solve', substeps: 1, cohesion: 0.6, resolution: '64', width: 90, height: 70, depth: 60 } },
        c1: { type: 'cameraview', x: 40, y: 560, why: 'From a little above, so the puddle and its veins show', params: { turn: 15, tilt: -24, distance: 340, fog: 0 } },
        n3: { type: 'fluidsurface', x: 1080, y: 80, why: 'One skin over the points, in their colours', params: { smooth: 22, close: 0, gloss: 0.6, fresnel: 0.2 } },
        n4: { type: 'shade', x: 1340, y: 240, why: 'Soft light from the lavender room', params: { environment: [0.95, 0.92, 0.97], ambient: 0.55, edges: 'smooth' } },
        n5: { type: 'output', x: 1600, y: 240 },
      },
      wires: [w('t1', 'out', 'n1', 'mask'), w('n1', 'out', 'ps', 'points'), w('veins', 'out', 'ps', 'drive'), w('ps', 'out', 'n2', 'source'),
        w('n2', 'out', 'n3', 'points'), w('c1', 'out', 'n3', 'camera'), w('n3', 'surface', 'n4', 'surface'), w('n4', 'out', 'n5', 'source')],
      style: { colours: { ground: '#ece2eb', text: '#08090b', accent: '#ddff75' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 800, stretch: 'normal' } } },
    },
    tips: [
      { at: 'ps', text: 'Every point reads the Noise once, at its home ("read at: home"), and turns lime above 0.5. Any picture can go into "mask" instead: Stripes, a Checkerboard, a photo through a Levels.' },
      { at: 'n2', text: '"colors: keep": a point never changes its colour, so the pattern is carried, stretched and folded with the fluid. "mix" would blur the veins as it stirs.' },
      { at: 'veins', text: 'Larger "scale" gives fewer, wider veins. Since the points read it only once, a moving Noise changes nothing after the start.' },
    ],
  },
  pouredphoto: {
    title: 'Poured photo: a photo of a heron as a thick sheet of liquid that stands on the floor, sags and spreads out, the picture stretching and folding with it, on lavender',
    short: 'Poured photo', added: '2026-12-29',
    ledger: { technique: 'a picture that flows with the fluid', ground: 'lavender', composition: 'a sheet that sags on the floor', motion: 'pour', input: 'none' },
    // A real picture on a fluid: the Fluid Surface takes the photo into "picture". Every point shows it where the point
    // was made (its home); the Fluid 3D keeps that home as it flows, and the skin carries it from pixel to pixel, so the
    // photo stays sharp where the liquid is not stretched and folds where it is.
    graph: {
      format: 2, detail: 'fine', duration: 10, ground: '#ece2eb',
      nodes: {
        sl: { type: 'shape', version: 2, x: 40, y: 80, why: 'The sheet the fluid starts as', params: { shape: 'box', x: 50, y: 75, width: 62, height: 46 } },
        n1: { type: 'scatter', x: 300, y: 80, why: 'Points in the sheet, a thin layer of them', params: { count: 60000, depth: 8, size: 7, colour: [0.9, 0.9, 0.9] } },
        ph: { type: 'image', x: 300, y: 300, why: 'The photo, laid over the sheet where it starts', params: { src: 'photos/heron.webp', fit: 'contain', y: 75, scale: 0.46 } },
        n2: { type: 'fluid3d', x: 560, y: 80, why: 'The fluid; every point keeps the place where it was made', params: { pressure: 'solve', substeps: 1, cohesion: 0.6, viscosity: 80, gravity: 400, resolution: '64', width: 100, height: 100, depth: 14 } },
        n3: { type: 'fluidsurface', x: 820, y: 80, why: 'One skin over the points, with the photo read at their homes', params: { smooth: 22, close: 0, gloss: 0.6, fresnel: 0.2 } },
        n4: { type: 'shade', x: 1080, y: 240, why: 'Soft light from the lavender room', params: { environment: [0.95, 0.92, 0.97], ambient: 0.55, edges: 'smooth' } },
        n5: { type: 'output', x: 1340, y: 240 },
      },
      wires: [w('sl', 'out', 'n1', 'mask'), w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'points'), w('ph', 'out', 'n3', 'picture'),
        w('n3', 'surface', 'n4', 'surface'), w('n4', 'out', 'n5', 'source')],
      style: { colours: { ground: '#ece2eb', text: '#08090b', accent: '#ddff75' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 800, stretch: 'normal' } } },
    },
    tips: [
      { at: 'n3', text: 'A picture in "picture" is read where each point was made: lay the Image over the place the fluid starts (here the sheet), and it pours with it.' },
      { at: 'ph', text: 'Any picture will do: a photo, a logo, a Noise. Transparent parts of it come out dark: put it over a colour with a Blend first.' },
      { at: 'n2', text: 'A thick fluid ("viscosity" 80, honey is 100) sags slowly, so the photo stays readable as it runs; water (0) splashes it apart at once.' },
    ],
  },
  paintbox: {
    title: 'Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender',
    short: 'Paint box', added: '2026-12-26',
    ledger: { technique: 'fluid that mixes as pigment', ground: 'lavender', composition: 'a tray seen from above', motion: 'stir', input: 'mouse' },
    wall: { at: 6 },
    // Four paints in one Fluid 3D on "colors: paint" with six bands: cyan and yellow make green, yellow and magenta red,
    // magenta and cyan blue, where light would make grey. The white carries "cover" 4, so it lightens what it meets as a
    // white paint does, and "material" 1, so the Surface behind the Fluid Surface gives it a look of enamel. The stick is
    // a shape in the "world" of the fluid: the mouse moves it, and after two seconds without one the Idle Pointer does.
    graph: {
      format: 2, detail: 'fine', duration: 10, ground: '#ece2eb',
      nodes: {
        tc: { type: 'text', version: 2, x: 40, y: 40, params: { text: 'C', font: 'Anybody, system-ui, sans-serif', size: 22, weight: 900, x: 33, y: 26, letters: 'never', colour: [0.0314, 0.0353, 0.0431] } },
        ty: { type: 'text', version: 2, x: 40, y: 200, params: { text: 'Y', font: 'Anybody, system-ui, sans-serif', size: 22, weight: 900, x: 50, y: 26, letters: 'never', colour: [0.0314, 0.0353, 0.0431] } },
        tm: { type: 'text', version: 2, x: 40, y: 360, params: { text: 'M', font: 'Anybody, system-ui, sans-serif', size: 22, weight: 900, x: 67, y: 26, letters: 'never', colour: [0.0314, 0.0353, 0.0431] } },
        dot: { type: 'shape', version: 2, x: 40, y: 520, params: { shape: 'circle', x: 67, y: 6, width: 16, height: 9 } },
        sc: { type: 'scatter', x: 300, y: 40, title: 'cyan', params: { count: 16000, depth: 30, size: 7, colour: [0, 0.62, 0.86], seed: 1 } },
        sy: { type: 'scatter', x: 300, y: 200, title: 'yellow', params: { count: 16000, depth: 30, size: 7, colour: [1, 0.84, 0.04], seed: 3 } },
        sm: { type: 'scatter', x: 300, y: 360, title: 'magenta', params: { count: 16000, depth: 30, size: 7, colour: [0.9, 0.08, 0.5], seed: 2 } },
        sw: { type: 'scatter', x: 300, y: 520, title: 'white', params: { count: 12000, depth: 26, size: 7, colour: [0.98, 0.97, 0.95], seed: 4 } },
        m1: { type: 'pointmerge', x: 560, y: 40 }, m2: { type: 'pointmerge', x: 560, y: 200 },
        ca: { type: 'pointattribute', x: 820, y: 40, title: 'gouache covers', params: { name: 'cover', from: 'number', number: 1 } },
        ma: { type: 'pointattribute', x: 1080, y: 40, title: 'gouache is matte', params: { name: 'material', from: 'number', number: 0 } },
        cw: { type: 'pointattribute', x: 560, y: 520, title: 'white covers', params: { name: 'cover', from: 'number', number: 4 } },
        mw: { type: 'pointattribute', x: 820, y: 520, title: 'white is enamel', params: { name: 'material', from: 'number', number: 1 } },
        m3: { type: 'pointmerge', x: 1340, y: 40 },
        ip: { type: 'idlepointer', x: 820, y: 720, params: { after: 2, speed: 0.6, reach: 80 } },
        st: { type: 'shape3d', x: 1080, y: 720, title: 'stick', params: { shape: 'capsule', x: 50, y: 60, z: 0, width: 8, height: 70, depth: 8, colour: [0.03, 0.035, 0.045], zero: 'nothing' } },
        fo: { type: 'shape3d', x: 1080, y: 900, title: 'tray', params: { shape: 'box', x: 50, y: 90, width: 4000, height: 10, depth: 4000, colour: [0.86, 0.82, 0.88], zero: 'nothing' } },
        wu: { type: 'volumecombine', x: 1340, y: 800 },
        fl: { type: 'fluid3d', x: 1600, y: 40, params: { pressure: 'solve', substeps: 1, cohesion: 0.3, viscosity: 8, resolution: '64', width: 74, height: 70, depth: 46, colors: 'paint', bands: '6', cover: 'cover', number: 'material', mix: 0.5, rest: 0 } },
        cam: { type: 'cameraview', x: 1600, y: 520, params: { turn: 0, tilt: -58, distance: 360, fog: 0 } },
        fs: { type: 'fluidsurface', x: 1860, y: 40, params: { smooth: 24, close: 0, gloss: 0.12, fresnel: 0.15, clear: 0, material: 'material', tone: 'film' } },
        en: { type: 'surface', x: 2120, y: 40, title: 'enamel', params: { gloss: 3, rough: 0.08, fresnel: 1.4 } },
        sv: { type: 'volumesurface', x: 1860, y: 800, params: { grid: 'picture', grain: 'blue', rays: 'exact' } },
        bg: { type: 'colour', x: 2120, y: 520, params: { colour: [0.925, 0.886, 0.922] } },
        sh: { type: 'shade', x: 2380, y: 240, params: { environment: [0.95, 0.92, 0.97], ambient: 0.5, edges: 'smooth', matte: 1, denoise: 1, tone: 'film', glass: 'real', glassShadow: 'clear', softShadows: 'whole lamp', softOnWeb: 'on' } },
        o: { type: 'output', x: 2640, y: 240 },
      },
      wires: [w('tc', 'out', 'sc', 'mask'), w('ty', 'out', 'sy', 'mask'), w('tm', 'out', 'sm', 'mask'), w('dot', 'out', 'sw', 'mask'),
        w('sc', 'out', 'm1', 'points'), w('sy', 'out', 'm1', 'more'), w('m1', 'out', 'm2', 'points'), w('sm', 'out', 'm2', 'more'), w('m2', 'out', 'ca', 'points'), w('ca', 'out', 'ma', 'points'),
        w('sw', 'out', 'cw', 'points'), w('cw', 'out', 'mw', 'points'), w('ma', 'out', 'm3', 'points'), w('mw', 'out', 'm3', 'more'),
        { ...w('ip', 'x', 'st', 'p:x'), range: [24, 76] }, { ...w('ip', 'y', 'st', 'p:z'), range: [-40, 40] }, w('st', 'out', 'wu', 'a'), w('fo', 'out', 'wu', 'b'),
        w('m3', 'out', 'fl', 'source'), w('wu', 'out', 'fl', 'world'), w('fl', 'out', 'fs', 'points'), w('cam', 'out', 'fs', 'camera'),
        w('fs', 'surface', 'en', 'surface'), w('fs', 'material', 'en', 'lookMap'), w('wu', 'out', 'sv', 'volume'), w('cam', 'out', 'sv', 'camera'),
        w('en', 'surface', 'sh', 'surface'), w('sv', 'surface', 'sh', 'surface2'), w('bg', 'out', 'sh', 'behind'), w('sh', 'out', 'o', 'source')],
      style: { colours: { ground: '#ece2eb', text: '#08090b', accent: '#ff5c33' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 600, stretch: 'normal' } } },
    },
    tips: [
      { at: 'fl', text: '"colors: paint" mixes as pigments do: yellow and blue make green, not grey. "bands" 6 gives every colour a spectrum, so cyan and magenta make a clear blue. Try "mix" to see light instead.' },
      { at: 'cw', text: 'How strongly the white covers: 4 lightens a strong colour as white paint does, 1 hardly shows. "cover" on the Fluid 3D names this number.' },
      { at: 'en', text: 'The look of the white: hard and glossy. Its "look mask" is the "material" of the Fluid Surface, so it shows where the white went, also where it mixed.' },
      { at: 'st', text: 'The stick is a solid in the world of the fluid: where it moves it pushes the paint. The mouse moves it, and the Idle Pointer when nobody does.' },
    ],
  },
  unveil: {
    title: 'Cloth: a striped cloth that falls over a ball, on lilac',
    ledger: { technique: 'cloth that drapes', ground: 'lilac', composition: 'off-centre', motion: 'fall', input: 'drag' },
    wall: { at: 2 },
    // The Cloth on "none" starts flat in the air. What it falls on is any volume: change the Shape 3D, or wire in an Extrude of a Text.
    // The stripes are a Stripes between two Colours, wired into "picture". It takes the loop of the timeline to start again.
    // In Play (M) you can pull it off.
    graph: {
      format: 2, duration: 6, loop: true,
      nodes: {
        s: { type: 'shape3d', params: { shape: 'sphere', width: 40, height: 40, depth: 40, y: 62, colour: [1, 0.36, 0.2] } }, f: { type: 'shape3d', params: { shape: 'box', width: 4000, height: 10, depth: 4000, y: 87, colour: [0.78, 0.66, 0.86] } }, u: { type: 'volumecombine' }, v: { type: 'cameraview', params: { turn: 25, tilt: -26, distance: 255, fog: 0 } },
        ink: { type: 'colour', params: { colour: [0.867, 1, 0.459] } }, red: { type: 'colour', params: { colour: [0.03, 0.035, 0.045] } }, l: { type: 'stripes', params: { period: 70, width: 0.3, turn: 0 } }, m: { type: 'mix' },
        p: { type: 'cloth', params: { shape: 'square', pins: 'none', size: 84, y: 22, wind: 0, weight: 0.8, backcolour: [0.03, 0.035, 0.045], stiff: 0.08, grip: 0.95, wall: 'off', shine: 0.3 } }, o: { type: 'output' },
      },
      wires: [w('ink', 'out', 'm', 'a'), w('red', 'out', 'm', 'b'), w('l', 'out', 'm', 'by'), w('m', 'out', 'p', 'picture'), w('s', 'out', 'u', 'a'), w('f', 'out', 'u', 'b'), w('u', 'out', 'p', 'volume'), w('v', 'out', 'p', 'camera'), w('p', 'out', 'o', 'source')],
    },
  },
};

// The glass b of "settle" with the Output's anti-alias on temporal, and the camera on the mouse: while it turns, every
// picture is shifted inside the pixel and mixed with the ones before, so the rims stay calm; let go and it settles sharp.
EXAMPLES.smoothglass = {
  title: 'Smooth edges: the glass b turned by the mouse, with temporal anti-alias on the Output',
  short: 'Smooth edges',
  added: '2026-12-29',
  graph: {
    ...EXAMPLES.settle.graph,
    nodes: {
      ...EXAMPLES.settle.graph.nodes,
      pt: { type: 'pointer', x: 40, y: 760 },
      n6: { ...EXAMPLES.settle.graph.nodes.n6, params: { ...EXAMPLES.settle.graph.nodes.n6.params, antialias: 'temporal' } },
    },
    wires: [...EXAMPLES.settle.graph.wires, { from: ['pt', 'x'], to: ['c1', 'p:turn'], range: [-40, 40] }],
  },
  tips: [
    { at: 'n6', text: 'anti-alias temporal: every picture is shifted by another part of a pixel and mixed with the pictures before it, where they still look alike. The rims of the letters stop crawling while the camera turns. Set it to off to compare.' },
    { at: 'pt', text: 'The pointer turns the camera. Move it slowly: what moves fast leaves a short trail, as nothing tells the mix where a pixel came from.' },
  ],
};
