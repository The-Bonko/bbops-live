// bbops live studio — Soft bodies: balloons that press on each other, and jelly.
// The list of all examples is made in ../examples.js.

import { w } from './shared.js';

const LIME = [0.867, 1, 0.459], BLUE = [0.231, 0.357, 1], ORANGE = [1, 0.361, 0.2], LAVENDER = [0.925, 0.886, 0.922];

export const EXAMPLES = {
  squeeze: {
    title: 'Squeeze: balloon letters that swell and press each other out of shape',
    ledger: { technique: 'balloons that press on each other', ground: 'lime wall', composition: 'full width', motion: 'swell and squeeze', input: 'drag' },
    wall: { at: 5 },
    // The letters stand close, and a slow wave on "pressure" blows them up until they have no room: they bump into each
    // other ("pieces" on "collide") and into the edges of the canvas ("room" on "closed"), and each gives where another
    // presses. In Play (M) take hold of a letter and pull it through the others. Type another word in the Text.
    graph: {
      format: 2,
      nodes: {
        t: { type: 'text', x: 40, y: 80, params: { text: 'BUMP', font: 'Anybody, system-ui, sans-serif', size: 50, weight: 900, tracking: -0.01, y: 50, letters: 'never' } },
        l: { type: 'lfo', x: 40, y: 400, params: { speed: 0.1 } },
        p: { type: 'balloon', x: 340, y: 80, params: { finish: 'rubber', colour: BLUE, wallcolour: LIME, room: 'closed', pieces: 'collide', stay: 14, wind: 0, pressure: 5, stretch: 0.6, stiff: 0.2, round: 0.3, calm: 2, grab: 120, reflect: 0.5 } },
        o: { type: 'output', x: 640, y: 80 },
      },
      wires: [w('t', 'out', 'p', 'shape'), { ...w('l', 'out', 'p', 'p:pressure'), range: [2.5, 7] }, w('p', 'out', 'o', 'source')],
    },
  },
  heap: {
    title: 'Heap: balloon letters that fall and lie on each other',
    ledger: { technique: 'balloons that stack', ground: 'lime wall', composition: 'pile on the floor', motion: 'fall and settle', input: 'drag' },
    wall: { at: 7 },
    // Three lines of letters with nothing that holds them ("stay" at 0) and a weight: they fall. "room" on "closed" gives
    // the canvas a floor and sides, "facing" on "front" keeps every letter turned to you and stiff enough to carry the
    // ones on top, and "pieces" on "collide" keeps them out of each other. In Play (M) take one and throw it on the heap.
    graph: {
      format: 2,
      nodes: {
        t: { type: 'text', x: 40, y: 80, params: { text: 'SOFT HEAP\nSOFT HEAP\nSOFT HEAP', font: 'Anybody, system-ui, sans-serif', size: 18, weight: 900, tracking: 0.25, y: 36, letters: 'never' } },
        p: { type: 'balloon', x: 340, y: 80, params: { finish: 'rubber', colour: BLUE, wallcolour: LIME, room: 'closed', facing: 'front', pieces: 'collide', stay: 0, weight: 0.6, wind: 0, pressure: 5, stretch: 0.1, stiff: 1, round: 0.3, calm: 3, grab: 120, reflect: 0.5 } },
        o: { type: 'output', x: 640, y: 80 },
      },
      wires: [w('t', 'out', 'p', 'shape'), w('p', 'out', 'o', 'source')],
    },
  },
  pudding: {
    title: 'Pudding: letters of jelly that drop, wobble and give way to a ball under the pointer',
    ledger: { technique: 'jelly from letters', ground: 'orange', composition: 'word on a floor', motion: 'wobble', input: 'pointer' },
    wall: { at: 2.5, play: '0.1 move 4 70, 1.2 move 4 70, 2.4 move 40 62, 3.4 move 70 40' },
    // Scatter fills the letters of a Text with points, as for water. The Fluid 3D has "body" on "jelly": the points remember
    // the shape they came in, so the letters wobble and spring back where water would run out. "firm" is how well they
    // keep their shape, "grip" makes them stick to the floor, and "melt" lets them forget their shape. The blue ball follows
    // the pointer (Screen to 3D) and pushes them: move it through the letters.
    graph: {
      format: 2, duration: 10, ground: '#ff5c33',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'WOW', font: 'Anybody, system-ui, sans-serif', size: 30, weight: 900, tracking: 0.3, y: 74, letters: 'never' } },
        n1: { type: 'scatter', x: 300, y: 80, params: { count: 250000, depth: 30, size: 6, colour: LIME } },
        pt: { type: 'pointer', x: 40, y: 400 },
        at: { type: 'screento3d', x: 300, y: 400 },
        ball: { type: 'shape3d', x: 560, y: 400, params: { shape: 'sphere', width: 14, height: 14, depth: 14, colour: BLUE }, ports: ['x', 'y', 'z'] },
        fl: { type: 'shape3d', x: 560, y: 620, params: { shape: 'box', y: 92, width: 4000, height: 6, depth: 4000, colour: ORANGE } },
        wo: { type: 'volumecombine', x: 820, y: 400 },
        n2: { type: 'fluid3d', x: 820, y: 80, params: { body: 'jelly', firm: 1, grip: 1, gravity: 800, viscosity: 4, calm: 1, cohesion: 0, resolution: '64', points: '262144', width: 80, height: 100, depth: 100, substeps: 8 } },
        c1: { type: 'cameraview', x: 40, y: 620, params: { turn: 10, tilt: -20, distance: 300, fog: 0 } },
        n3: { type: 'fluidsurface', x: 1080, y: 80, params: { smooth: 18, clear: 0.5, join: 14, close: 0, gloss: 0.8 } },
        n4: { type: 'volumesurface', x: 1080, y: 400 },
        l1: { type: 'lightsrc', x: 1080, y: 620, params: { x: 30, y: 0, height: 90, radius: 260, colour: [1, 0.98, 0.94], intensity: 2.2 } },
        n5: { type: 'shade', x: 1340, y: 240, params: { tone: 'film', environment: LAVENDER, ambient: 0.55 } },
        n6: { type: 'output', x: 1600, y: 240 },
      },
      wires: [w('t1', 'out', 'n1', 'mask'), w('n1', 'out', 'n2', 'source'), w('pt', 'pos', 'at', 'pos'), w('c1', 'out', 'at', 'camera'),
        w('at', 'x', 'ball', 'p:x'), w('at', 'y', 'ball', 'p:y'), w('at', 'z', 'ball', 'p:z'),
        w('ball', 'out', 'wo', 'a'), w('fl', 'out', 'wo', 'b'), w('wo', 'out', 'n2', 'world'),
        w('n2', 'out', 'n3', 'points'), w('c1', 'out', 'n3', 'camera'), w('wo', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('n4', 'surface', 'n5', 'surface2'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
};
