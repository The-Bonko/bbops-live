// bbops live studio — Direction D, Meetwerk: thin lines, measures, maps and tracks.
// The list of all examples is made in ../examples.js.

import { w } from './shared.js';

// The house colours, as the brand kit gives them.
const INK = [0.0314, 0.0353, 0.0431], LAV = [0.9255, 0.8863, 0.9216], LIME = [0.8667, 1, 0.4588], BLUE = [0.2314, 0.3569, 1], ORANGE = [1, 0.3608, 0.2];

export const EXAMPLES = {
  water: {
    title: 'Water: waves that meet and run through each other',
    // Two drops fall, one on each side, and the Wave (on "simulate") lets their rings bounce off the edges and run through
    // each other. Contour Lines draws the height of the water as thin lines, as on a map. Click (switch on Play, M) and a
    // third drop falls where the mouse is.
    ledger: { technique: 'wave contours', ground: 'lavender', composition: 'field', motion: 'ripple', input: 'mouse' },
    wall: { at: 3.4 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        a: { type: 'shape', x: 40, y: 40, params: { shape: 'circle', x: 30, y: 42, width: 4, height: 4 } },
        b: { type: 'shape', x: 40, y: 200, params: { shape: 'circle', x: 72, y: 60, width: 4, height: 4 } },
        p: { type: 'pointer', x: 40, y: 360 },
        m: { type: 'shape', x: 300, y: 360, params: { shape: 'circle', width: 4, height: 4 } },
        k: { type: 'math', x: 300, y: 400, params: { op: 'multiply' } },
        u: { type: 'math', x: 560, y: 120, params: { op: 'max' } },
        u2: { type: 'math', x: 560, y: 300, params: { op: 'max' } },
        di: { type: 'distance', x: 820, y: 200, params: { method: 'fast' } },
        wv: { type: 'wave', x: 1080, y: 200, params: { mode: 'simulate', edges: 'bounce', period: 1.2, speed: 200, reach: 1400, front: 0.14, trail: 1.2, gain: 3 } },
        cl: { type: 'contourlines', x: 1600, y: 200, params: { count: 7, low: 0.3, high: 1.4, width: 1.1, major: 1 } },
        r: { type: 'ramp', x: 1860, y: 200, params: { low: [0.9255, 0.8863, 0.9216], high: [0.0314, 0.0353, 0.0431] } },
        out: { type: 'output', x: 2120, y: 200 },
      },
      wires: [
        w('p', 'pos', 'm', 'pos'), w('m', 'out', 'k', 'a'), w('p', 'down', 'k', 'b'), w('a', 'out', 'u', 'a'), w('b', 'out', 'u', 'b'), w('u', 'out', 'u2', 'a'), w('k', 'out', 'u2', 'b'),
        w('u2', 'out', 'di', 'seed'), w('di', 'distance', 'wv', 'distance'), w('wv', 'front', 'cl', 'source'), w('cl', 'lines', 'r', 'source'), w('r', 'out', 'out', 'source'),
      ],
    },
  },
  routes: {
    title: 'Routes: the shortest ways over the hills',
    // A Noise is the land, and Quantize cuts it into flat bands of height, from lavender in the valleys to lime on the
    // tops, as on a school atlas. Distance works out how far the goal is from everywhere,
    // with the high ground as slow ground, so the ways go round the hills and through the passes. Route walks downhill
    // from 160 starts; they grow in the first seconds (keys on "progress"). The goal follows the mouse (switch on Play, M).
    ledger: { technique: 'shortest routes', ground: 'bands', composition: 'map', motion: 'grow', input: 'mouse' },
    wall: { at: 3.5, play: '0.2 move 58 46' },
    graph: {
      format: 2,
      nodes: {
        n: { type: 'noise', x: 40, y: 400, params: { basis: 'simplex', scale: 420, speed: 0, layers: '3', seed: 4 } },
        ct: { type: 'contrast', x: 300, y: 640, params: { amount: 2.6 } },
        cl: { type: 'quantize', x: 300, y: 520, params: { levels: 6 } },
        mr: { type: 'rampgen', x: 560, y: 520, params: { stops: '3', low: [0.9255, 0.8863, 0.9216], colour1: [0.96, 0.95, 0.93], at1: 0.45, high: [0.8667, 1, 0.4588] } },
        re: { type: 'remap', x: 300, y: 400, params: { toLow: 1, toHigh: 60 } },
        p1: { type: 'pointer', x: 40, y: 40 },
        c1: { type: 'colour', x: 40, y: 220, params: { colour: [0.62, 0.5, 0] } },
        fo: { type: 'follow', x: 300, y: 40, params: { time: 0.5 } },
        m1: { type: 'mix', x: 300, y: 200 },
        sh: { type: 'shape', x: 560, y: 160, params: { shape: 'circle', width: 2, height: 2 } },
        di: { type: 'distance', x: 820, y: 240, params: { method: 'fast' } },
        sc: { type: 'scatter', x: 820, y: 480, params: { count: 160 } },
        ro: { type: 'route', x: 1080, y: 320, params: { size: 2.2, gap: 4, points: '512', smooth: 0.4, colour: [0.0314, 0.0353, 0.0431] }, keys: { progress: [{ f: 10, v: 0 }, { f: 170, v: 1 }] } },
        rl: { type: 'renderlines', x: 1340, y: 320, params: { width: 1, end: 0.25 } },
        gr: { type: 'shape', x: 1340, y: 160, params: { shape: 'ring', width: 3, height: 3, line: 2 } },
        gc: { type: 'colour', x: 1340, y: 40, params: { colour: [0.0314, 0.0353, 0.0431] } },
        b0: { type: 'blend', x: 1600, y: 440, params: { mode: 'over' } },
        b1: { type: 'blend', x: 1860, y: 320, params: { mode: 'over' } },
        out: { type: 'output', x: 2120, y: 320 },
      },
      wires: [
        w('n', 'out', 'ct', 'source'), w('ct', 'out', 'cl', 'source'), w('cl', 'out', 'mr', 'source'), w('n', 'out', 're', 'source'),
        w('p1', 'inside', 'fo', 'source'), w('c1', 'out', 'm1', 'a'), w('p1', 'pos', 'm1', 'b'), w('fo', 'out', 'm1', 'by'), w('m1', 'out', 'sh', 'pos'), w('m1', 'out', 'gr', 'pos'),
        w('sh', 'out', 'di', 'seed'), w('re', 'out', 'di', 'cost'), w('di', 'distance', 'ro', 'distance'), w('sc', 'out', 'ro', 'starts'), w('ro', 'out', 'rl', 'points'),
        w('mr', 'out', 'b0', 'a'), w('rl', 'out', 'b0', 'b'), w('b0', 'out', 'b1', 'a'), w('gc', 'out', 'b1', 'b'), w('gr', 'out', 'b1', 'mask'), w('b1', 'out', 'out', 'source'),
      ],
    },
  },
  letgo: {
    title: 'Points with memory: a picture that lets go',
    // Every point has a home on a grid, and a Point Effector behind the block ("read at": home) gives it the colour of the photo there, so it
    // carries its pixel wherever it flies (and a photo that comes in late still finds its points). A slow mask lets pieces go: the Point Force (curl and gravity) works where the mask is white, the Point
    // Target brings every point home where it is black. Both read the mask at "home", so a point that was let go flies
    // on until the mask has passed its own place. Put a picture of your own in the Image.
    ledger: { technique: 'points with memory', ground: 'lime', composition: 'full bleed', motion: 'let go', input: 'photo' },
    wall: { at: 4 },
    graph: {
      format: 2, ground: '#ddff75',
      nodes: {
        im: { type: 'image', x: 40, y: 60, params: { src: 'photos/heron-flight.webp' } },
        n3: { type: 'pattern', x: 300, y: 280, params: { columns: 320, rows: 180, width: 178, height: 100, size: 2.6 } },
        n4: { type: 'pointsbegin', x: 560, y: 160, block: 'n9', params: { count: 57600, life: 0, stagger: 0 } },
        n5: { type: 'noise', x: 40, y: 460, params: { basis: 'simplex', scale: 420, speed: 0.22, layers: '2' } },
        n6: { type: 'compare', x: 300, y: 460, params: { value: 0.62, softness: 0.06 } },
        n7: { type: 'pointforce', x: 820, y: 160, params: { y: 130, noise: 'curl', push: 420, nscale: 170, nspeed: 0.3, maskat: 'home' } },
        n10: { type: 'invert', x: 560, y: 460 },
        n8: { type: 'pointtarget', x: 1080, y: 160, params: { to: 'home', how: 'spring', stiffness: 22, damping: 7, maskat: 'home' } },
        n9: { type: 'pointsend', x: 1340, y: 160, params: { drag: 0.8 } },
        pc: { type: 'effector', x: 1600, y: 60, name: 'the colour of the photo at its home', params: { readat: 'home', tint: 1 } },
        n11: { type: 'renderpoints', x: 1860, y: 160, params: { shape: 'square', blend: 'over', soft: 0 } },
        n12: { type: 'output', x: 2120, y: 160 },
      },
      wires: [w('im', 'out', 'pc', 'colour'), w('n3', 'out', 'n4', 'source'), w('n5', 'out', 'n6', 'source'), w('n6', 'out', 'n7', 'mask'), w('n6', 'out', 'n10', 'source'), w('n10', 'out', 'n8', 'mask'),
        w('n4', 'out', 'n7', 'points'), w('n7', 'out', 'n8', 'points'), w('n8', 'out', 'n9', 'points'), w('n9', 'out', 'pc', 'points'), w('pc', 'out', 'n11', 'points'), w('n11', 'out', 'n12', 'source')],
    },
  },
  crowd: {
    title: 'Points with memory: a crowd that makes room',
    // 2400 ink dots, each with a home. Points to Field gives "spread", away from where they crowd, and a Point Force pushes
    // them apart with it; a spring brings each one home. A Point Collide keeps them out of the shapes: the mouse (switch on
    // Play, M) and a ring that rolls through. So they make room, and close up again behind it.
    ledger: { technique: 'crowd of dots', ground: 'lavender', composition: 'grid', motion: 'make room', input: 'mouse' },
    wall: { at: 3, play: '0.2 move 30 40, 1.5 move 45 55, 2.8 move 40 62' },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        g: { type: 'pattern', x: 40, y: 80, params: { pattern: 'grid', columns: 60, rows: 34, width: 170, height: 96, size: 3.2, colour: [0.0314, 0.0353, 0.0431] } },
        b: { type: 'pointsbegin', x: 300, y: 80, block: 'e', params: { count: 2040, life: 0, stagger: 0 } },
        f: { type: 'pointfield', x: 560, y: 320, params: { radius: 16 } },
        fo: { type: 'pointforce', x: 560, y: 80, params: { y: 0, strength: 380 } },
        po: { type: 'pointer', x: 40, y: 520 },
        ms: { type: 'shape', x: 300, y: 520, params: { shape: 'circle', width: 16, height: 16 } },
        lf: { type: 'lfo', x: 40, y: 700, params: { speed: 0.12 } },
        rs: { type: 'shape', x: 300, y: 700, params: { shape: 'circle', y: 50, width: 30, height: 30 }, ports: ['x'] },
        mx: { type: 'math', x: 560, y: 600, params: { op: 'max' } },
        di: { type: 'distance', x: 820, y: 600, params: { method: 'fast' } },
        co: { type: 'pointcollide', x: 820, y: 80, params: { bounce: 0, slide: 0.95, margin: 4 } },
        ta: { type: 'pointtarget', x: 1080, y: 80, params: { to: 'home', how: 'spring', stiffness: 6, damping: 5 } },
        e: { type: 'pointsend', x: 1340, y: 80, params: { drag: 3 } },
        r: { type: 'renderpoints', x: 1600, y: 80, params: { shape: 'disc', blend: 'over', soft: 0.3 } },
        o: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('g', 'out', 'b', 'source'), w('b', 'out', 'fo', 'points'), w('e', 'out', 'f', 'points'), w('f', 'spread', 'fo', 'force'), w('fo', 'out', 'co', 'points'),
        w('po', 'pos', 'ms', 'pos'), { ...w('lf', 'out', 'rs', 'p:x'), range: [-10, 110] }, w('ms', 'out', 'mx', 'a'), w('rs', 'out', 'mx', 'b'), w('mx', 'out', 'di', 'seed'), w('di', 'distance', 'co', 'distance'),
        w('co', 'out', 'ta', 'points'), w('ta', 'out', 'e', 'points'), w('e', 'out', 'r', 'points'), w('r', 'out', 'o', 'source')],
    },
  },
  tracklabels: {
    title: 'Tracked Labels: a note on everything that moves',
    // Twelve ink discs wander over the lime. The Blob Tracker finds them and gives each a number, and the Tracked Labels
    // write beside every one who it is and how fast it goes, in a thin box. Put a Film In or a Camera In in the place of the
    // picture on the left for your own.
    ledger: { technique: 'tracked labels', ground: 'lime', composition: 'scatter', motion: 'wander', input: 'tracking' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#ddff75',
      nodes: {
        n1: { type: 'pattern', x: 40, y: 80, params: { pattern: 'random', count: 12, width: 150, height: 80, size: 26, colour: [0.0314, 0.0353, 0.0431], seed: 3 } },
        n2: { type: 'pointnoise', x: 300, y: 80, params: { amount: 140, scale: 380, speed: 0.25 } },
        n3: { type: 'renderpoints', x: 560, y: 80, params: { blend: 'over', soft: 0.2 } },
        bg: { type: 'colour', x: 560, y: 240, params: { colour: [0.8667, 1, 0.4588] } },
        bl: { type: 'blend', x: 820, y: 160, params: { mode: 'over' } },
        n4: { type: 'blobtracker', x: 1080, y: 80, params: { looks: 'dark', threshold: 0.3, smallest: 3, many: 16, join: 1 } },
        n5: { type: 'trackedlabels', x: 1340, y: 240, params: { say: '#{id}\n{speed:0} px/s', line: 1.5, colour: [0.0314, 0.0353, 0.0431], ink: [0.0314, 0.0353, 0.0431], letters: 2.4, font: 'Anybody, system-ui, sans-serif', side: 'below its box' } },
        n6: { type: 'blend', x: 1600, y: 80 },
        n7: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'points'), w('n2', 'out', 'n3', 'points'), w('bg', 'out', 'bl', 'a'), w('n3', 'out', 'bl', 'b'), w('bl', 'out', 'n4', 'source'), w('n4', 'points', 'n5', 'points'), w('n4', 'picture', 'n6', 'a'), w('n5', 'out', 'n6', 'b'), w('n6', 'out', 'n7', 'source')],
    },
  },
  trackpin: {
    title: 'Point Tracker and Corner Pin: a poster that sticks to a wall that moves',
    // A brick wall seen at an angle shakes as a film from the hand would. Four points hold on to the bricks, and a Corner
    // Pin lays a poster on those four, so it stays on the wall. Put a Film In in the place of the wall, press Place points
    // and click four corners, from the top left with the clock.
    ledger: { technique: 'corner pin on a track', ground: 'orange', composition: 'plane', motion: 'shake', input: 'tracking' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#ff5c33',
      nodes: {
        t: { type: 'tiles', x: 40, y: 80, params: { layout: 'brick', width: 90, height: 34, gap: 5 } },
        tr: { type: 'ramp', x: 300, y: 80, params: { low: [0.0314, 0.0353, 0.0431], high: [0.9255, 0.8863, 0.9216] } },
        wp: { type: 'cornerpin', x: 560, y: 80, params: { x1: 8, y1: 4, x2: 92, y2: 18, x3: 92, y3: 84, x4: 8, y4: 98 } },
        n3: { type: 'lfo', x: 300, y: 360, params: { speed: 0.21 } },
        n4: { type: 'lfo', x: 300, y: 600, params: { speed: 0.13 } },
        n5: { type: 'transform', x: 820, y: 80, params: { scale: 1.1 }, ports: ['turn', 'x'] },
        n6: { type: 'pointtracker', x: 1080, y: 80, params: { places: '33 25 0\n63 30 0\n63 70 0\n33 74 0' } },
        n7: { type: 'text', x: 560, y: 600, params: { text: 'bbops\nlive', size: 30, letters: 'never' } },
        n8: { type: 'colour', x: 560, y: 840, params: { colour: [0.8667, 1, 0.4588] } },
        n9: { type: 'colour', x: 820, y: 840, params: { colour: [0.0314, 0.0353, 0.0431] } },
        n10: { type: 'blend', x: 1080, y: 600 },
        n11: { type: 'cornerpin', x: 1340, y: 360, params: { width: 80, height: 90 } },
        n12: { type: 'blend', x: 1600, y: 80 },
        n13: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('t', 'out', 'tr', 'source'), w('tr', 'out', 'wp', 'source'), w('wp', 'out', 'n5', 'source'), { ...w('n3', 'out', 'n5', 'p:turn'), range: [-5, 5] }, { ...w('n4', 'out', 'n5', 'p:x'), range: [-4, 4] }, w('n5', 'out', 'n6', 'source'),
        w('n8', 'out', 'n10', 'a'), w('n9', 'out', 'n10', 'b'), w('n7', 'out', 'n10', 'mask'), w('n10', 'out', 'n11', 'source'), w('n6', 'points', 'n11', 'points'), w('n6', 'picture', 'n12', 'a'), w('n11', 'out', 'n12', 'b'), w('n12', 'out', 'n13', 'source')],
    },
  },
  soundscape: {
    title: 'The music as a landscape of lines',
    // A Spectrum is a picture with the low notes on the left and the present at the top. A grid of 200 by 56 points reads
    // it: a Math on the points gives every row its height as a number of its own ("id"), so the Render Lines draws a line
    // per row, and a Point Effector lifts every point by how loud it is there, squared: a ridge for every moment. No memory: scrub through it.
    ledger: { technique: 'spectrum ridgelines', ground: 'white', composition: 'rows', motion: 'scroll', input: 'sound' },
    wall: { at: 6 },
    graph: {
      format: 2, ground: '#f4f1ec',
      nodes: {
        a: { type: 'audioin', params: { src: 'sounds/four-chords-120.mp3' } }, s: { type: 'spectrum', params: { length: 6, range: 45 } }, b: { type: 'blur', params: { radius: 4 } },
        d: { type: 'pattern', params: { pattern: 'grid', columns: 200, rows: 56, width: 150, height: 78, size: 1, colour: [0.0314, 0.0353, 0.0431] } },
        id: { type: 'math', name: 'a line per row', params: { op: 'add', value: 0, on: 'y', unit: 1, to: 'name', toname: 'id' } },
        sq: { type: 'math', name: 'loud, squared', params: { op: 'multiply' } },
        c: { type: 'effector', name: 'lifted by how loud', params: { along: 'direction', dx: 0, dy: -1, dz: 0, height: 16, unit: '% of canvas' } },
        r: { type: 'renderlines', params: { width: 0.9 } }, o: { type: 'output' },
      },
      wires: [w('a', 'audio', 's', 'audio'), w('s', 'out', 'b', 'source'), w('b', 'out', 'sq', 'a'), w('b', 'out', 'sq', 'b'), w('sq', 'out', 'c', 'lift'), w('d', 'out', 'id', 'a'), w('id', 'out', 'c', 'points'), w('c', 'out', 'r', 'points'), w('r', 'out', 'o', 'source')],
    },
  },
  flowlines: {
    title: 'Threads that flow through a noise',
    // A Strands on 0 stiffness gives pure flow lines: 3000 of them, and the Render Lines draws two beside each, in ink to blue
    // along their length, over the paper. No memory: scrub through it.
    ledger: { technique: 'flow lines', ground: 'lavender', composition: 'cloud', motion: 'flow', input: 'none' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        d: { type: 'pattern', params: { pattern: 'sphere', count: 3000, width: 34, height: 60, depth: 60, colour: [0.02, 0.02, 0.05] } },
        s: { type: 'strands', params: { points: '32', length: 420, stiff: 0, droop: 0, push: 1, nscale: 280, nspeed: 0.15 } }, c: { type: 'cameraview', params: { turn: 20, tilt: 10 } },
        t: { type: 'pointstyle', params: { by: 'name', name: 'along', tint: 0.8, colour: BLUE } },
        r: { type: 'renderlines', params: { strands: '2', spread: 14, end: 0.1, blend: 'over' } }, o: { type: 'output' },
      },
      wires: [w('d', 'out', 's', 'points'), w('s', 'out', 't', 'points'), w('t', 'out', 'r', 'points'), w('c', 'out', 'r', 'camera'), w('r', 'out', 'o', 'source')],
    },
  },
  trails: {
    title: 'Points that draw the way they have come, in ink',
    // The Point Trail keeps the places where every point was, so the trail is a line: thin and sharp, like a pen on paper.
    // A curl noise steers them; each lives four seconds and then starts again.
    ledger: { technique: 'ink trails', ground: 'white', composition: 'scatter', motion: 'draw', input: 'none' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#f4f1ec',
      nodes: {
        d: { type: 'pattern', params: { pattern: 'disc', count: 400, width: 70, height: 70, size: 1.6, colour: [0.0314, 0.0353, 0.0431] } }, b: { type: 'pointsbegin', block: 'e', params: { count: 260, life: 4, speed: 120 } },
        f: { type: 'pointforce', params: { y: 0, noise: 'curl', push: 700, nscale: 260 } }, e: { type: 'pointsend' }, a: { type: 'pointtrail', params: { seconds: 2, points: '64', fade: 0.6 } },
        r: { type: 'renderlines', params: { width: 0.6, start: 1, end: 0.15 } }, o: { type: 'output' },
      },
      wires: [w('d', 'out', 'b', 'source'), w('b', 'out', 'f', 'points'), w('f', 'out', 'e', 'points'), w('e', 'out', 'a', 'points'), w('a', 'out', 'r', 'points'), w('r', 'out', 'o', 'source')],
    },
  },
  engraved: {
    title: 'A photo engraved in lines',
    // Line Pattern on "waves" with a picture wired in: where the picture is dark the lines are wide, where it is light they
    // are thin, as on a banknote. The waves move slowly. Put a photo or a Film In of your own in the Image.
    ledger: { technique: 'line engraving', ground: 'lavender', composition: 'full bleed', motion: 'drift', input: 'photo' },
    wall: { at: 2 },
    graph: {
      format: 2,
      nodes: {
        im: { type: 'image', params: { src: 'photos/heron.webp' } }, cv: { type: 'convert', params: { to: 'mono' } }, iv: { type: 'invert' },
        k: { type: 'stripes', params: { type: 'waves', period: 9, width: 1, length: 60, bend: 2, speed: 0.04 } },
        r: { type: 'rampgen', params: { low: [0.9255, 0.8863, 0.9216], high: [0.0314, 0.0353, 0.0431] } }, o: { type: 'output' },
      },
      wires: [w('im', 'out', 'cv', 'source'), w('cv', 'out', 'iv', 'source'), w('iv', 'out', 'k', 'picture'), w('k', 'out', 'r', 'source'), w('r', 'out', 'o', 'source')],
    },
  },
  grooves: {
    title: 'Music as the grooves of a record',
    // Thin Line Pattern stripes take their width from a Spectrum: loud is a wide groove. Polar wraps the stripes into rings,
    // so the newest second lies on the outside. Half the disc and half the grooves make one number, and a Ramp gives
    // it three colours: the blue ground, the black record, the light grooves. No memory: scrub through it.
    ledger: { technique: 'record grooves', ground: 'blue', composition: 'disc', motion: 'grow outward', input: 'sound' },
    wall: { at: 6 },
    graph: {
      format: 2,
      nodes: {
        a: { type: 'audioin', params: { src: 'sounds/four-chords-120.mp3' } }, s: { type: 'spectrum', params: { length: 8, range: 45 } },
        k: { type: 'stripes', params: { period: 12, width: 0.5, turn: 90 } }, lo: { type: 'remap', params: { toLow: 0.35, toHigh: 1 } },
        p: { type: 'polar', params: { mode: 'wrap', radius: 46 } },
        c1: { type: 'shape', params: { shape: 'circle', width: 91, height: 91 } }, c2: { type: 'shape', params: { shape: 'circle', width: 22, height: 22 } },
        cut: { type: 'math', params: { op: 'subtract' } }, m: { type: 'math', params: { op: 'multiply' } }, h: { type: 'math', params: { op: 'add' } }, hh: { type: 'math', params: { op: 'multiply', value: 0.5 } },
        r: { type: 'rampgen', params: { stops: '3', low: [0.2314, 0.3569, 1], colour1: [0.0314, 0.0353, 0.0431], at1: 0.5, high: [0.9255, 0.8863, 0.9216] } }, o: { type: 'output' },
      },
      wires: [w('a', 'audio', 's', 'audio'), w('s', 'out', 'lo', 'source'), w('lo', 'out', 'k', 'picture'), w('k', 'out', 'p', 'source'), w('c1', 'out', 'cut', 'a'), w('c2', 'out', 'cut', 'b'), w('p', 'out', 'm', 'a'), w('cut', 'out', 'm', 'b'), w('m', 'out', 'h', 'a'), w('cut', 'out', 'h', 'b'), w('h', 'out', 'hh', 'a'), w('hh', 'out', 'r', 'source'), w('r', 'out', 'o', 'source')],
    },
  },
};
