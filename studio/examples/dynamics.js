// bbops live studio — 2D dynamics: discs, threads, walls and pieces that fall, hang and roll.
// The list of all examples is made in ../examples.js.

import { w } from './shared.js';

// The library itself as a graph that falls: every group of nodes a disc, with real nodes of that group hanging on it.
const LIBRARY = { Generate: ['Noise', 'Shape', 'Cracks', 'Text'], Adjust: ['Levels', 'Ramp', 'Blend'], Filter: ['Blur', 'Glow', 'Warp'], Points: ['Point Pattern', 'Point Force', 'Hold Shape', 'Links'],
  Simulate: ['Fluid', 'Smoke 3D', 'Cloth'], Input: ['Pointer', 'Camera In', 'MIDI In'], Recipes: ['Swatch Graph', 'Falling Boxes', 'Hair'] };
const TINT = { Generate: '#192652', Adjust: '#63CBDA', Filter: '#F46B59', Points: '#DBDAED', Simulate: '#9FA976', Input: '#3C486F', Recipes: '#FF8575' };
const libraryRows = () => {
  const lines = ['label, colour, to'], groups = Object.keys(LIBRARY);
  groups.forEach((g) => lines.push(`${g}, ${TINT[g]}, 0`));
  groups.forEach((g, k) => LIBRARY[g].forEach((n) => lines.push(`${n}, ${TINT[g]}, ${k + 1}`)));
  return lines.join('\n');
};
const MOBILE = `label, colour, to
, #F2F2F2, 0
bbops, #DBF54C, 1
live, #F46B59, 1
nodes, #63CBDA, 2
wires, #DBDAED, 2
blocks, #9FA976, 3
time, #3C486F, 3
points, #FF8575, 4
fields, #CBE82B, 5
light, #52C6D7, 6`;

// The house colours of a ground, and a graph that draws on one: a Colour under what goes to the Output.
const LAVENDER = [0.9255, 0.8863, 0.9216], LIME = [0.8667, 1, 0.4588], BLUE = [0.2314, 0.3569, 1], INK = [0.0314, 0.0353, 0.0431];
const onGround = (colour, { nodes, wires }) => {
  const last = wires.find((x) => x.to[0] === 'o');
  return { format: 2, nodes: { ...nodes, gr: { type: 'colour', params: { colour } }, on: { type: 'blend', params: { mode: 'over' } } },
    wires: [...wires.filter((x) => x !== last), w('gr', 'out', 'on', 'a'), { from: last.from, to: ['on', 'b'] }, w('on', 'out', 'o', 'source')] };
};

export const EXAMPLES = {
  maze: {
    title: 'Balls in a round maze that turns',
    ledger: { technique: 'balls against curves', ground: 'lime', composition: 'centred', motion: 'roll', input: 'grab' },
    // The recipe Ball Maze: the walls are curves (an SVG In), turned by a Curve Transform, and their "distance" is what the
    // balls roll along. Two pairs hang on each other on thin wires. In Play take a ball and throw it; try "seed" and "spin".
    graph: onGround(LIME, {
      nodes: { m: { type: 'ballmaze', params: { walls: INK } }, o: { type: 'output' } },
      wires: [w('m', 'out', 'o', 'source')],
    }),
  },
  boxes: {
    title: 'Boxes that fall, tumble and stack up',
    ledger: { technique: 'shape matching', ground: 'lavender', composition: 'stack', motion: 'tumble', input: 'grab' },
    // The recipe Falling Boxes: every box is a square of points that a Hold Shape keeps in its shape, and a Point Relax keeps
    // the boxes out of each other. In Play take one and throw it; set "stiff" low for jelly.
    graph: onGround(LAVENDER, {
      nodes: { b: { type: 'fallingboxes', params: { colour1: INK, colour4: BLUE } }, o: { type: 'output' } },
      wires: [w('b', 'out', 'o', 'source')],
    }),
  },
  shards: {
    title: 'A photo that cracks and falls in a heap of shards',
    ledger: { technique: 'cells as bodies', ground: 'blue', composition: 'heap', motion: 'fall and roll', input: 'none' },
    // Cracks cut the picture in cells; Cells to Points gives every cell a point as large as it is. In the Points block those
    // are balls that fall and roll over each other (Point Relax with "roll"), and Render Cells draws every piece on its point,
    // turned as far as it rolled.
    graph: onGround(BLUE, {
      nodes: {
        ph: { type: 'image', x: 40, y: 60, params: { src: 'photos/bust.webp' } },
        k: { type: 'cracks', x: 300, y: 300, params: { type: 'craquelure', scale: 170, width: 2, detail: 0 } },
        c: { type: 'cellpoints', x: 560, y: 300, params: { look: 8192, size: 0.5 } },
        b: { type: 'pointsbegin', block: 'e', x: 820, y: 300, params: { number: 'as source', life: 0, stagger: 0 } },
        f: { type: 'pointforce', x: 1080, y: 300, params: { x: 0, y: 700 } },
        fl: { type: 'shape', x: 1080, y: 520, params: { shape: 'box', x: 50, y: 50, width: 400, height: 96 } },
        x: { type: 'pointrelax', x: 1340, y: 300, params: { apart: 'size', distance: 260, rounds: '4', keep: 'inside', bounce: 0, roll: 'on', balance: 'on' } },
        hold: { type: 'pointcode', x: 1470, y: 520, params: { code: '// the picture stays whole at first: every piece waits at its place, the lowest a little shorter, then the picture falls apart from below\nif (q.age < 1.2 + 0.8 * (1.0 - q.home.y / U.grid.y)) { q.pos = q.home; q.vel = vec3f(0.0); }\n// the sides of the canvas are walls, at any format\nlet r: f32 = min(q.size, U.grid.x * 0.25);\nif (q.pos.x < r) { q.pos.x = r; q.vel.x = max(q.vel.x, 0.0); }\nif (q.pos.x > U.grid.x - r) { q.pos.x = U.grid.x - r; q.vel.x = min(q.vel.x, 0.0); }' } },
        e: { type: 'pointsend', x: 1600, y: 300, params: { drag: 0.6, fade: 0, substeps: 4 } },
        d: { type: 'rendercells', x: 1860, y: 60, params: { thickness: 6, tumble: 0, turn: 0, shade: 0.2, gap: 1, scale: 2 } },
        o: { type: 'output', x: 2120, y: 60 },
      },
      wires: [w('k', 'cells', 'c', 'cells'), w('k', 'cells', 'd', 'cells'), w('c', 'out', 'b', 'source'), w('b', 'out', 'f', 'points'),
        w('f', 'out', 'x', 'points'), w('fl', 'distance', 'x', 'distance'), w('x', 'out', 'hold', 'points'), w('hold', 'out', 'e', 'points'), w('e', 'out', 'd', 'points'), w('ph', 'out', 'd', 'source'), w('d', 'out', 'o', 'source')],
    }),
  },
  mobile: {
    title: 'A mobile: discs that hang from one hook',
    ledger: { technique: 'hanging links', ground: 'lavender', composition: 'hanging', motion: 'swing', input: 'grab' },
    // The recipe Swatch Graph with "hook" on "first row": the first row is a hook at the top and every other row hangs on
    // the one its "to" names, on wires of one length. Take a disc and let it swing.
    graph: onGround(LAVENDER, {
      nodes: { s: { type: 'swatchgraph', params: { wind: 40, rows: MOBILE, hook: 'first row', floor: 'none', thread: 190, small: 18, large: 30, stretch: 0, calm: 0.25, wire: 'straight', width: 1.5, letters: 1.6, font: 'system-ui, sans-serif' } }, o: { type: 'output' } },
      wires: [w('s', 'out', 'o', 'source')],
    }),
  },
  stackhome: {
    title: 'The library as a graph that falls: groups and their nodes',
    ledger: { technique: 'library as data', ground: 'lime', composition: 'heap', motion: 'fall and pile', input: 'grab' },
    // Every group of the library is a disc, and real nodes of that group hang on it: data in a Table, so a home page can
    // show what there is and let you throw it around. Type other rows, or wire a Table with an address.
    graph: onGround(LIME, {
      nodes: { s: { type: 'swatchgraph', params: { rows: libraryRows(), small: 30, large: 44, letters: 1.25, font: 'system-ui, sans-serif', stretch: 0.1, thread: 90 } }, o: { type: 'output' } },
      wires: [w('s', 'out', 'o', 'source')],
    }),
  },
  letters: {
    title: 'A word that falls apart into letters',
    ledger: { technique: 'letters as rigid bodies', ground: 'lime', composition: 'word', motion: 'fall apart', input: 'grab' },
    // Letter Points fills every letter of the Text with points that carry its number; Hold Shape keeps each letter whole,
    // Point Relax keeps the letters out of each other. Render Type draws the real letters on the middle point of each,
    // turned as far as their letter turned. In Play take a letter and throw it.
    graph: onGround(LIME, {
      nodes: {
        t: { type: 'text', x: 40, y: 60, params: { text: 'fall apart', size: 22, weight: 800, tracking: 0.12, colour: INK, font: 'Inter, system-ui, sans-serif', y: 30 } },
        lp: { type: 'letterpoints', x: 300, y: 60, params: { per: '4', box: 1.1, grow: 0.9 } },
        b: { type: 'pointsbegin', block: 'e', x: 560, y: 60, params: { number: 'as source', life: 0, stagger: 0 } },
        f: { type: 'pointforce', x: 820, y: 60, params: { x: 0, y: 700 } },
        g: { type: 'pointgrab', x: 1080, y: 60, params: { radius: 30, lag: 0.04 } },
        fl: { type: 'shape', x: 1080, y: 300, params: { shape: 'box', x: 50, y: 50, width: 400, height: 96 } },
        wait: { type: 'pointcode', x: 1210, y: 300, params: { code: '// a letter stands where the word put it until it is touched: held, or knocked further than a little from its place. 17 rows a letter (Letter Points with per 4), the first in its middle\nlet first: u32 = u32(floor(@piece + 0.5)) * 17u;\nvar woke: bool = distance(P(first).pos.xy, P(first).home.xy) > 3.0;\nfor (var k: u32 = 0u; k < 17u; k++) { if (P(first + k).@held > 0.5) { woke = true; } }\nif (!woke) { q.pos = q.home; q.vel = vec3f(0.0); }\n// the sides of the canvas are walls, at any format\nlet r: f32 = min(q.size, U.grid.x * 0.25);\nif (q.pos.x < r) { q.pos.x = r; q.vel.x = max(q.vel.x, 0.0); }\nif (q.pos.x > U.grid.x - r) { q.pos.x = U.grid.x - r; q.vel.x = min(q.vel.x, 0.0); }' } },
        x: { type: 'pointrelax', x: 1340, y: 60, params: { apart: 'size', distance: 100, rounds: '4', keep: 'inside', bounce: 0, pieces: 'apart' } },
        h: { type: 'holdshape', x: 1600, y: 60, params: { most: '64' } },
        e: { type: 'pointsend', x: 1860, y: 60, params: { drag: 0.4, fade: 0, substeps: 8 } },
        big: { type: 'pointcode', x: 2120, y: 60, params: { code: '// the middle of every letter carries it, at its own size again; the other points carry none\nif (fract(@piece) > 0.1) { q.size = q.size * 50.0; @piece = floor(@piece); } else { @piece = -1.0; }' } },
        r: { type: 'rendertype', x: 2380, y: 60, params: { pick: 'piece' } },
        o: { type: 'output', x: 2640, y: 60 },
      },
      wires: [w('t', 'points', 'lp', 'letters'), w('t', 'out', 'lp', 'shape'), w('lp', 'out', 'b', 'source'), w('b', 'out', 'f', 'points'), w('f', 'out', 'g', 'points'),
        w('g', 'out', 'x', 'points'), w('fl', 'distance', 'x', 'distance'), w('x', 'out', 'h', 'points'), w('h', 'out', 'wait', 'points'), w('wait', 'out', 'e', 'points'), w('e', 'out', 'big', 'points'),
        w('big', 'out', 'r', 'points'), w('t', 'points', 'r', 'type'), w('r', 'out', 'o', 'source')],
    }),
  },
  whirl: {
    title: 'Motion blur: points in a curl',
    // Points in a block that are pulled to the middle and pushed around by a curl, seen through a Camera that turns.
    // The Render Points has streaks on "blur": every point is smeared over the way it went over the screen while the
    // shutter was open, the Camera included, and its light is spread over that way, so the fast ones are long and faint
    // and the slow ones stay dots. "path" on curved bends the smear along the arc. Try "shutter" on the Render Points
    // (times the shutter of the Output), and set "streaks" to off to see the same points without it.
    ledger: { technique: 'points, motion blur per point', ground: 'dark', composition: 'cloud in the middle', motion: 'curl, camera turns', input: 'none' },
    wall: { at: 4 },
    graph: {
      format: 2, duration: 20,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 6000, x: 50, y: 50, width: 60, height: 36, depth: 60, size: 2.6, colour: [1.0, 0.78, 0.5] } },
        n2: { type: 'pointsbegin', x: 300, y: 80, block: 'n4', params: { count: 6000, life: 0 } },
        n3: { type: 'pointforce', x: 560, y: 80, params: { y: 0, pull: 420, px: 50, py: 50, pz: 0, reach: 1000, noise: 'warped curl', push: 900, nscale: 420, nspeed: 0.1 } },
        n4: { type: 'pointsend', x: 820, y: 80, params: { drag: 1.6, fade: 0 } },
        n5: { type: 'pointstyle', x: 1080, y: 80, params: { by: 'random', low: 0, high: 1, colour: [0.45, 0.7, 1.0], tint: 1, size: 0.45 } },
        cv: { type: 'cameraview', x: 1080, y: 380, params: { turn: 0, tilt: -18, distance: 300 }, keys: { turn: [{ f: 0, v: 0, to: 'linear' }, { f: 1200, v: 120 }] } },
        n6: { type: 'renderpoints', x: 1340, y: 80, params: { shape: 'gaussian', blend: 'add', grid: 'fine', gain: 1.4, streaks: 'blur', shutter: 3 } },
        n7: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'points'), w('n3', 'out', 'n4', 'points'), w('n4', 'out', 'n5', 'points'), w('n5', 'out', 'n6', 'points'), w('cv', 'out', 'n6', 'camera'), w('n6', 'out', 'n7', 'source')],
    },
  },
  sweep: {
    title: 'Motion blur: a camera that sweeps past',
    // Letters of solid plastic, and a Camera that swings from one side to the other. A surface does not know where it
    // was, so the blur comes afterwards: a Camera Motion works out of the depth how fast every place moves over the
    // canvas, and a Vector Blur smears the picture along that. Near things go faster than far ones, so they smear
    // further. Drag "shutter" on the Vector Blur (times the shutter of the Output), or set it to 0 for the sharp picture.
    ledger: { technique: 'solid letters, motion blur from depth', ground: 'lavender floor', composition: 'word in the middle', motion: 'camera swings', input: 'none' },
    wall: { at: 1.5 },
    graph: {
      format: 2, duration: 4, ground: '#ece2eb',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'fast', size: 30, font: 'Anybody', weight: 900, y: 46 } },
        e1: { type: 'extrude', x: 300, y: 80, params: { depth: 14, round: 3, colour: [0.231, 0.357, 1], material: 'soft plastic' } },
        f1: { type: 'shape3d', x: 300, y: 340, params: { shape: 'box', y: 66, width: 400, height: 4, depth: 400, round: 0.5, colour: [0.925, 0.886, 0.922] } },
        v1: { type: 'volumecombine', x: 560, y: 180 },
        cv: { type: 'cameraview', x: 560, y: 480, params: { turn: -50, tilt: -14, distance: 230, fog: 0 }, keys: { turn: [{ f: 0, v: -50, to: 'smooth' }, { f: 120, v: 50, to: 'smooth' }, { f: 240, v: -50 }] } },
        s1: { type: 'volumesurface', x: 820, y: 80, params: { grid: 'picture', steps: '128' } },
        s2: { type: 'shade', x: 1080, y: 180, params: { edges: 'smooth', tone: 'film', environment: [0.9, 0.86, 0.95], ambient: 0.5 } },
        m1: { type: 'cameramotion', x: 1080, y: 480 },
        b1: { type: 'vectorblur', x: 1340, y: 180, params: { shutter: 2, samples: '32' } },
        n7: { type: 'output', x: 1600, y: 180 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('e1', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 's1', 'volume'), w('cv', 'out', 's1', 'camera'), w('s1', 'surface', 's2', 'surface'), w('v1', 'out', 's2', 'world'),
        w('s1', 'depth', 'm1', 'depth'), w('s2', 'out', 'b1', 'source'), w('m1', 'flow', 'b1', 'flow'), w('b1', 'out', 'n7', 'source')],
    },
  },
};
