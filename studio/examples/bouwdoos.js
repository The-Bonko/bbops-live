// bbops live studio — Direction B, Bouwdoos: flat building blocks, tiles and menus.
// The list of all examples is made in ../examples.js.

import { w, LOGO, BELL, DOT, STYLES } from './shared.js';

// The house colours, as numbers (brand kit 05, and the two working colours).
// The word bbops built from circles and bars, as an SVG file that travels inside the example.
const BBOPS = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><rect x="-600" y="526" width="2480" height="700" fill="#08090b"/><rect x="36" y="90" width="104" height="436" fill="#08090b"/><path fill="#3b5bff" fill-rule="evenodd" d="M140 318a104 104 0 1 1-.01 0zM140 382a40 40 0 1 0 .01 0z"/><rect x="284" y="90" width="104" height="436" fill="#bd91d2"/><path fill="#08090b" fill-rule="evenodd" d="M388 318a104 104 0 1 1-.01 0zM388 382a40 40 0 1 0 .01 0z"/><circle cx="388" cy="422" r="40" fill="#ddff75"/><path fill="#08090b" d="M532 422a104 104 0 0 1 208 0h-70a34 34 0 0 0-68 0z"/><path fill="#ff5c33" d="M532 422a104 104 0 0 0 208 0h-70a34 34 0 0 1-68 0z"/><rect x="780" y="318" width="104" height="370" fill="#85c4a8"/><path fill="#ddff75" d="M884 318a104 104 0 0 0 0 208z"/><path fill="#08090b" d="M884 318a104 104 0 0 1 0 208z"/><circle cx="884" cy="422" r="34" fill="#ff5c33"/><circle cx="1132" cy="212" r="60" fill="#ddff75"/><path fill="#3b5bff" d="M1080 318h156v104h-156a52 52 0 0 1 0-104z"/><path fill="#ff5c33" d="M1028 422h156a52 52 0 0 1 0 104h-156z"/></svg>');
const HOUSE_FONT = 'Anybody, system-ui, sans-serif';
const INK = [0.0314, 0.0353, 0.0431], LAV = [0.9255, 0.8863, 0.9216], LIME = [0.8667, 1, 0.4588], ORANGE = [1, 0.3608, 0.2], BLUE = [0.2314, 0.3569, 1];
const LILAC = [0.741, 0.569, 0.824], SKY = [0.553, 0.682, 0.882], MINT = [0.522, 0.769, 0.659], NIGHT = [0.165, 0.137, 0.314], PINE = [0.122, 0.231, 0.2];

// A flat picture: a ground and big shapes on it, each a Shape that is the mask of a Mix with a Colour. layers: [shape
// params, colour, drives of the shape]. The nodes go into nodes (ids start with pre); gives the id of the last Mix.
function flat(nodes, wires, pre, ground, layers, x = 40, y = 40) {
  nodes[pre + 'g'] = { type: 'colour', x, y, params: { colour: ground } };
  let last = pre + 'g';
  layers.forEach(([params, colour, drives], i) => {
    const s = pre + 's' + i, c = pre + 'c' + i, m = pre + 'm' + i, at = x + 260 * (i + 1);
    nodes[s] = { type: 'shape', x: at - 260, y: y + 120, params, ...(drives ? { drives } : null) };
    nodes[c] = { type: 'colour', x: at - 260, y: y + 240, params: { colour } };
    nodes[m] = { type: 'mix', x: at, y };
    wires.push(w(last, 'out', m, 'a'), w(c, 'out', m, 'b'), w(s, 'out', m, 'by'));
    last = m;
  });
  return last;
}

export const EXAMPLES = {
  tilewall: {
    title: 'Tiles: a wall that turns over into another picture',
    ledger: { technique: 'tiles that turn to another picture', ground: 'lavender to orange', composition: 'wall', motion: 'flip', input: 'click' },
    wall: { at: 1.3, play: '0.1 move 90 80' },
    // Two flat pictures, the front and the back, and a Tile Pattern that cuts the wall into tiles. The Cell Stagger gives every
    // tile its moment, the Cell Transform tips it over, with a thickness, to what is on the back. Click on the wall: the wave
    // starts again from there (the two Holds remember where). Change either picture: the tiles take what you give them.
    graph: {
      format: 2, duration: 12,
      nodes: {
        fg: { type: 'colour', x: 40, y: 40, name: 'front', params: { colour: LAV } },
        fd: { type: 'shape', x: 40, y: 200, params: { shape: 'circle', x: 76, y: 56, width: 92, height: 92 } },
        fl: { type: 'colour', x: 40, y: 360, params: { colour: LIME } },
        fb: { type: 'shape', x: 40, y: 520, params: { shape: 'box', x: 52, y: 50, width: 12, height: 120 } },
        fi: { type: 'colour', x: 40, y: 680, params: { colour: INK } },
        m1: { type: 'mix', x: 300, y: 200 }, m2: { type: 'mix', x: 540, y: 200 },
        bg: { type: 'colour', x: 40, y: 860, name: 'back', params: { colour: ORANGE } },
        bs: { type: 'stripes', x: 40, y: 1020, params: { type: 'stripes', period: 170, width: 0.42, turn: 35 } },
        bl: { type: 'colour', x: 40, y: 1180, params: { colour: LAV } },
        m3: { type: 'mix', x: 300, y: 860 },
        p: { type: 'pointer', x: 540, y: 520 },
        tm: { type: 'time', x: 540, y: 380 },
        mn: { type: 'math', x: 800, y: 320, name: 'since the last click', params: { op: 'min' } },
        hx: { type: 'hold', x: 800, y: 460 }, hy: { type: 'hold', x: 800, y: 600 },
        t: { type: 'tiles', x: 540, y: 720, params: { layout: 'grid', width: 120, height: 120, gap: 3 } },
        s: { type: 'cellstagger', x: 1060, y: 520, params: { order: 'from a place', px: 0, py: 0, reach: 220, length: 2.6, overlap: 0.25, then: 'back and again', rest: 1.6, ease: 'overshoot' } },
        c: { type: 'celltransform', x: 1320, y: 200, params: { thickness: 40, perspective: 0.6, shade: 0.35, side: INK } },
        o: { type: 'output', x: 1580, y: 200 },
      },
      wires: [w('fg', 'out', 'm1', 'a'), w('fl', 'out', 'm1', 'b'), w('fd', 'out', 'm1', 'by'), w('m1', 'out', 'm2', 'a'), w('fi', 'out', 'm2', 'b'), w('fb', 'out', 'm2', 'by'),
        w('bg', 'out', 'm3', 'a'), w('bl', 'out', 'm3', 'b'), w('bs', 'out', 'm3', 'by'),
        w('tm', 'out', 'mn', 'a'), w('p', 'click', 'mn', 'b'), w('mn', 'out', 's', 'time'), w('p', 'x', 'hx', 'source'), w('p', 'click', 'hx', 'event'), w('p', 'y', 'hy', 'source'), w('p', 'click', 'hy', 'event'),
        { ...w('hx', 'out', 's', 'p:px'), range: [0, 100] }, { ...w('hy', 'out', 's', 'p:py'), range: [0, 100] },
        w('t', 'cells', 's', 'cells'), w('t', 'cells', 'c', 'cells'), w('m2', 'out', 'c', 'source'), w('m3', 'out', 'c', 'back'), w('s', 'out', 'c', 'amount'), w('c', 'out', 'o', 'source')],
    },
  },
  menubar: {
    title: 'Menu: a bar that goes to three scenes',
    ledger: { technique: 'menu that picks a scene', ground: 'three grounds', composition: 'bar over planes', motion: 'wipe', input: 'menu' },
    wall: { at: 1.3, play: '0.3 move 44 7.5, 0.4 click, 0.8 move 44 14, 0.9 click' },
    // The Menu is on the page by itself: real links and buttons. "Sun", "Grid" and "Stack" say the name of a scene, and
    // "scene" goes into "pick" of the Scenes, which wipes from one to the next. "bbops.live" is a link. The rest of the graph
    // is the three pictures, each of a ground and a few big flat shapes (a Shape is the mask of a Mix).
    graph: (() => {
      const nodes = {
        mn: { type: 'menu', x: 1340, y: 0, params: { y: 8, size: 3.2, weight: 800, font: 'Anybody, system-ui, sans-serif', stretch: 'expanded', colour: LAV, accent: LIME, ground: INK, solid: 1, corners: 30, items: 'Sun > scene sun\nMore\n  Grid > scene grid\n  Stack > scene stack\nbbops.live > https://bbops.live' } },
        sc: { type: 'scenes', x: 1340, y: 300, params: { transition: 'wipe', duration: 0.7, angle: -20, soft: 0, names: 'sun, grid, stack' }, ports: ['pick'] },
        bar: { type: 'box', x: 1340, y: 160, name: 'the bar', params: { fill: INK, x: 50, y: 7.5, width: 200, height: 15, corners: 0 } },
        ov: { type: 'blend', x: 1600, y: 300 },
        out: { type: 'output', x: 1860, y: 300 },
      }, wires = [w('mn', 'scene', 'sc', 'p:pick'), w('sc', 'out', 'ov', 'a'), w('bar', 'out', 'ov', 'b'), w('ov', 'out', 'out', 'source')];
      const sun = flat(nodes, wires, 'a', ORANGE, [
        [{ shape: 'circle', x: 50, y: 92, width: 120, height: 120 }, LAV, { y: { source: 'time', shape: 'expression', expr: '96 - 10 * sin(t * 0.5)' } }],
        [{ shape: 'box', x: 50, y: 96, width: 200, height: 30 }, INK]], 40, 40);
      const grid = flat(nodes, wires, 'b', LIME, [
        [{ shape: 'circle', x: 25, y: 30, width: 44, height: 44 }, INK, { x: { source: 'time', shape: 'expression', expr: '25 + 50 * step(0.5, fract(t * 0.25))' } }],
        [{ shape: 'box', x: 75, y: 30, width: 44, height: 44 }, LILAC],
        [{ shape: 'box', x: 25, y: 76, width: 44, height: 44, round: 0.5 }, LAV],
        [{ shape: 'ring', x: 75, y: 76, width: 44, height: 44, line: 60 }, INK, { turn: { source: 'time', shape: 'expression', expr: 't * 30' } }]], 40, 340);
      const stack = flat(nodes, wires, 'c', LAV, [
        [{ shape: 'box', x: 50, y: 30, width: 70, height: 26, pin: 'left' }, INK, { width: { source: 'time', shape: 'expression', expr: '40 + 50 * fract(t * 0.2)' } }],
        [{ shape: 'box', x: 50, y: 58, width: 110, height: 26, round: 1 }, LIME],
        [{ shape: 'box', x: 50, y: 86, width: 40, height: 26 }, LILAC, { width: { source: 'time', shape: 'expression', expr: '30 + 60 * (0.5 + 0.5 * sin(t * 0.7))' } }]], 40, 720);
      wires.push(w(sun, 'out', 'sc', 'scene0'), w(grid, 'out', 'sc', 'scene1'), w(stack, 'out', 'sc', 'scene2'));
      return { format: 2, nodes, wires };
    })(),
  },
  daynight: {
    title: 'Style: a whole page goes from day to night',
    ledger: { technique: 'project style with modes', ground: 'lavender to night', composition: 'page', motion: 'style turn', input: 'menu' },
    wall: { at: 3, play: '0.3 move 80 6, 0.8 move 83 6, 0.9 click' },
    // Everything here follows the style of the project (the panel Style): the ground, the sun, the cards, the letters and the
    // menu. Its mode "night" has other colours, and "chosen" of the Menu (0 Day, 1 Night) goes into "amount" of the Style
    // Mode. The Style Mode is a number too: it slides the bite over the sun, so that it becomes a moon.
    style: {
      colours: { ground: '#ece2eb', text: '#08090b', soft: '#bd91d2', accent: '#ff5c33', box: '#ddff75', line: '#08090b' },
      type: {
        display: { font: HOUSE_FONT, file: '', size: 21, weight: 900, stretch: 'expanded', tracking: -0.02, leading: 0.88 },
        label: { font: HOUSE_FONT, file: '', size: 3.4, weight: 700, stretch: 'normal', tracking: 0.02, leading: 1.15 },
        body: { font: HOUSE_FONT, file: '', size: 3, weight: 700, stretch: 'normal', tracking: 0, leading: 1.2 },
      },
      sizes: { gap: 2, edge: 3 },
      boxes: { card: { fill: 'box', solid: 1, line: 'line', thick: 0, corners: 0 } },
      times: { quick: 0.2, calm: 1.2 },
      modes: { night: { colours: { ground: '#2a2350', text: '#ece2eb', soft: '#8daee1', accent: '#ddff75', box: '#3b5bff', line: '#ece2eb' } } },
    },
    graph: {
      format: 2,
      nodes: {
        mn: { type: 'menu', x: 1340, y: 0, params: { items: 'Day\nNight', x: 86, y: 7, width: 24, align: 'right', solid: 0 }, style: { type: 'body', colour: 'text', accent: 'accent' } },
        sm: { type: 'stylemode', x: 1340, y: 160, params: { mode: 'night', glide: 1.2 }, ports: ['amount'], style: { glide: 'calm' } },
        gr: { type: 'colour', x: 40, y: 40, style: { colour: 'ground' } },
        ac: { type: 'colour', x: 40, y: 200, style: { colour: 'accent' } },
        su: { type: 'shape', x: 40, y: 360, name: 'sun', params: { shape: 'circle', x: 74, y: 38, width: 50, height: 50 } },
        bi: { type: 'shape', x: 40, y: 520, name: 'the bite', params: { shape: 'circle', x: 130, y: 30, width: 46, height: 46 }, ports: ['x'] },
        m1: { type: 'mix', x: 300, y: 40 }, m2: { type: 'mix', x: 560, y: 40 },
        c1: { type: 'box', x: 300, y: 360, name: 'the card', params: { x: 50, y: 91, width: 200, height: 18 }, style: { box: 'card' } },
        b1: { type: 'blend', x: 820, y: 40 },
        l1: { type: 'text', x: 560, y: 360, params: { text: 'SUN 06:12     TIDE 2.1 M     WIND 4 BFT', align: 'left', x: 5, y: 91, width: 90 }, style: { type: 'label', colour: 'text' } },
        b4: { type: 'blend', x: 1080, y: 40 },
        td: { type: 'text', x: 820, y: 360, params: { text: 'ONE STYLE,\nTWO HOURS', align: 'left', x: 5, y: 40, width: 62 }, style: { type: 'display', colour: 'text' } },
        b7: { type: 'blend', x: 1600, y: 400 },
        out: { type: 'output', x: 1860, y: 400 },
      },
      wires: [w('mn', 'chosen', 'sm', 'p:amount'), { ...w('sm', 'out', 'bi', 'p:x'), range: [130, 86] }, 
        w('gr', 'out', 'm1', 'a'), w('ac', 'out', 'm1', 'b'), w('su', 'out', 'm1', 'by'), w('m1', 'out', 'm2', 'a'), w('gr', 'out', 'm2', 'b'), w('bi', 'out', 'm2', 'by'),
        w('m2', 'out', 'b1', 'a'), w('c1', 'out', 'b1', 'b'), w('b1', 'out', 'b4', 'a'), w('l1', 'out', 'b4', 'b'),
        w('b4', 'out', 'b7', 'a'), w('td', 'out', 'b7', 'b'), w('b7', 'out', 'out', 'source')],
    },
  },
  feedback: {
    title: 'Feedback in a block: a square that repeats itself into a tunnel',
    ledger: { technique: 'feedback in a block', ground: 'bands of colour', composition: 'tunnel', motion: 'spiral', input: 'none' },
    wall: { at: 4 },
    // A block: what the Block End held one step ago comes back out of the Block Begin, a little bigger and turned, and the
    // square is laid on top of it again. So every square that was ever drawn is still there, further out. What goes round
    // is not a colour but the moment the square was drawn (the clock in "when"); after the block, a Math cuts those moments
    // into bands and the Ramp gives each band a flat colour. So the edges stay sharp, though every step blurs a little.
    graph: {
      format: 2,
      nodes: {
        tm: { type: 'time', x: 40, y: 400 },
        wh: { type: 'math', x: 300, y: 400, name: 'when', params: { op: 'expression', expr: 'a - 40.0 * floor(a / 40.0)' } },
        sq: { type: 'shape', x: 300, y: 600, params: { shape: 'box', width: 16, height: 16, round: 0.15 }, drives: { turn: { source: 'time', shape: 'expression', expr: 't * -40' } } },
        bb: { type: 'blockbegin', x: 300, y: 80, block: 'be' },
        tr: { type: 'transform', x: 560, y: 80, params: { turn: 2.5, scale: 1.06 } },
        mx: { type: 'mix', x: 820, y: 80 },
        be: { type: 'blockend', x: 1080, y: 80 },
        bd: { type: 'math', x: 1340, y: 80, name: 'bands', params: { op: 'expression', expr: 'fract(floor(a * 12.0) / 5.0) + 0.1' } },
        ra: { type: 'rampgen', x: 1600, y: 80, params: { stops: '5', interpolation: 'constant', low: LIME, at0: 0, colour1: LAV, at1: 0.2, colour2: ORANGE, at2: 0.4, colour3: INK, at3: 0.6, high: LILAC, atHigh: 0.8 } },
        ou: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('tm', 'out', 'wh', 'a'), w('bb', 'out', 'tr', 'source'), w('tr', 'out', 'mx', 'a'), w('wh', 'out', 'mx', 'b'), w('sq', 'out', 'mx', 'by'), w('mx', 'out', 'be', 'source'),
        w('be', 'out', 'bd', 'a'), w('bd', 'out', 'ra', 'source'), w('ra', 'out', 'ou', 'source')],
    },
  },
  logo: {
    title: 'Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece',
    ledger: { technique: 'svg in pieces', ground: 'lavender over ink', composition: 'wordmark', motion: 'wobble', input: 'hover' },
    wall: { at: 2.6, play: '0.3 move 10 40, 1.4 move 50 60, 2.5 move 63 58' },
    // SVG In reads the file as curves, every circle and bar a shape of its own, in its own colour. The Curve Transform rocks
    // each shape around its own middle, the Curve Hit makes the one under the pointer swell, and Rasterize makes the picture:
    // the curves stay sharp at every size. Choose your own file in SVG In: a logo of flat shapes works best.
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        sv: { type: 'svgin', x: 40, y: 120, params: { src: BBOPS, size: 100 } },
        lf: { type: 'lfo', x: 40, y: 340, params: { shape: 'sine', speed: 0.35, min: -4, max: 4 } },
        ro: { type: 'curvetransform', x: 300, y: 120, params: { around: 'each shape' }, ports: ['turn'] },
        hi: { type: 'curvehit', x: 560, y: 120, params: { part: 'each shape', grow: 1.14, reach: 3, time: 0.35 } },
        ra: { type: 'rasterize', x: 820, y: 120, params: { grid: 'full' } },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('sv', 'out', 'ro', 'curves'), w('lf', 'out', 'ro', 'p:turn'), w('ro', 'out', 'hi', 'curves'), w('hi', 'out', 'ra', 'curves'), w('ra', 'out', 'ou', 'source')],
    },
  },
  floorshadow: {
    title: 'Points: a soft shadow on the floor under them',
    short: 'Floor shadow', added: '2026-12-25',
    ledger: { technique: 'cast shadow of points', ground: 'paper', composition: 'object on a floor', motion: 'slow turn', input: 'none' },
    // A ring of specks seen through a turning Camera. The Floor Shadow gets the same points and the same Camera: it lays
    // every point on the floor along the light and draws it as a soft blot, larger and fainter the higher the point is.
    // The Blend puts the shadow on the paper first and the specks over it.
    graph: {
      format: 2, detail: 'fine', ground: '#ece6dc',
      nodes: {
        p: { type: 'pattern', x: 40, y: 120, params: { pattern: 'helix', count: 5000, size: 2 } },
        lf: { type: 'lfo', x: 40, y: 340, params: { shape: 'saw', speed: 0.05, min: -180, max: 180 } },
        c: { type: 'cameraview', x: 300, y: 340, params: { tilt: -25 }, ports: ['turn'] },
        r: { type: 'renderpoints', x: 560, y: 120, params: { shape: 'disc', blend: 'over', soft: 0.3, grid: 'picture' } },
        fs: { type: 'floorshadow', x: 560, y: 340, params: { at: 34 } },
        bg: { type: 'colour', x: 560, y: 520, params: { colour: [0.925, 0.902, 0.863] } },
        m1: { type: 'blend', x: 820, y: 400, params: { mode: 'over' } },
        m2: { type: 'blend', x: 1080, y: 200, params: { mode: 'over' } },
        o: { type: 'output', x: 1340, y: 200 },
      },
      wires: [w('p', 'out', 'r', 'points'), w('p', 'out', 'fs', 'points'), w('lf', 'out', 'c', 'p:turn'), w('c', 'out', 'r', 'camera'), w('c', 'out', 'fs', 'camera'),
        w('bg', 'out', 'm1', 'a'), w('fs', 'out', 'm1', 'b'), w('m1', 'out', 'm2', 'a'), w('r', 'out', 'm2', 'b'), w('m2', 'out', 'o', 'source')],
    },
    tips: [
      { at: 'fs', text: 'Floor Shadow takes the same points and the same Camera as the Render Points. "at" is where the floor is; "elevation" makes the shadow long or short.' },
      { at: 'm1', text: 'The shadow goes on the paper first, so the specks lie over it.' },
    ],
  },
  feather: {
    title: 'Curves: soft edges that are worked out from the path, not blurred',
    short: 'Feather', added: '2026-12-25',
    ledger: { technique: 'feathered vectors', ground: 'lavender', composition: 'wordmark', motion: 'breathing edge', input: 'none' },
    // The same word as above, with "edge" on feather each in the Rasterize: every circle and bar gets a soft edge of its own,
    // also where it lies over another one, as in the Rive Renderer. An Oscillator lets the feather breathe between sharp and
    // very soft. "feather" instead softens only the outline of the whole word, worked out from the distance to its paths.
    graph: {
      format: 2, ground: '#ece2eb',
      nodes: {
        sv: { type: 'svgin', x: 40, y: 120, params: { src: BBOPS, size: 100 } },
        lf: { type: 'lfo', x: 40, y: 340, params: { shape: 'sine', speed: 0.2, min: 0, max: 60 } },
        ra: { type: 'rasterize', x: 300, y: 120, params: { grid: 'full', edge: 'feather each', feather: 20 }, ports: ['feather'] },
        ou: { type: 'output', x: 560, y: 120 },
      },
      wires: [w('sv', 'out', 'ra', 'curves'), w('lf', 'out', 'ra', 'p:feather'), w('ra', 'out', 'ou', 'source')],
    },
    tips: [
      { at: 'ra', text: 'edge feather each: every shape soft by itself. Try feather: only the outline of the word, from the distance to its paths.' },
      { at: 'lf', text: 'Breathes the feather between 0 and 60 pixels. Take it off and drag feather yourself.' },
    ],
  },
  worlds: {
    title: 'Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile',
    ledger: { technique: 'blend space of comps', ground: 'four grounds', composition: 'full-bleed', motion: 'tile by tile', input: 'pointer' },
    wall: { at: 1.9, play: '0.3 move 50 50, 1.5 move 50 15' },
    // Five comps on one plane: a quiet middle ("bb") and four worlds around it, each a comp of its own (the list of comps):
    // Stripes, Dots, Weave and Waves. Move the pointer: with "method" on nearest the Blend Space says which world is
    // nearest, and the Scenes goes there tile by tile (the number of every tile of the Tile Pattern is its "pattern").
    // Set "method" to triangles to mix three worlds by weight instead.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pointer', x: 40, y: 80 },
        n2: { type: 'blendspace', x: 300, y: 80, params: { points: 'bb 0.5 0.5\nstripes 0.5 0\ndots 1 0.5\nweave 0.5 1\nwaves 0 0.5', method: 'nearest', soft: 0 } },
        n3: { type: 'comp', x: 300, y: 320, params: { comp: 'Middle' } },
        n4: { type: 'comp', x: 300, y: 460, params: { comp: 'Stripes' } },
        n5: { type: 'comp', x: 300, y: 600, params: { comp: 'Dots' } },
        n6: { type: 'comp', x: 300, y: 740, params: { comp: 'Weave' } },
        n7: { type: 'comp', x: 300, y: 880, params: { comp: 'Waves' } },
        n0: { type: 'tiles', x: 300, y: 1020, name: 'in tiles', params: { layout: 'grid', width: 90, height: 90, gap: 0 } },
        n8: { type: 'scenes', x: 560, y: 320, params: { names: 'bb, stripes, dots, weave, waves', soft: 0, duration: 1 } },
        n9: { type: 'output', x: 820, y: 320 },
      },
      wires: [w('n1', 'pos', 'n2', 'pos'), w('n2', 'state', 'n8', 'p:pick'), w('n3', 'out', 'n8', 'scene0'), w('n4', 'out', 'n8', 'scene1'), w('n5', 'out', 'n8', 'scene2'),
        w('n6', 'out', 'n8', 'scene3'), w('n7', 'out', 'n8', 'scene4'), w('n0', 'id', 'n8', 'pattern'), w('n8', 'out', 'n9', 'source')],
    },
    comps: [
      ['Middle', LAV, ['shape', { shape: 'box', width: 30, height: 30, round: 0.3 }], INK],
      ['Stripes', LIME, ['stripes', { period: 90, width: 0.5, turn: -30, speed: 0.6 }], INK],
      ['Dots', BLUE, ['tiles', { layout: 'hexagon', width: 120, gap: 26, round: 1 }], LAV],
      ['Weave', LILAC, ['stripes', { type: 'weave', period: 140, width: 0.5, speed: 0.3 }], INK],
      ['Waves', PINE, ['stripes', { type: 'waves', period: 70, width: 0.45, bend: 2, speed: 0.4 }], MINT],
    ].map(([name, ground, [type, params], ink], i) => ({ id: 'w' + i, name, graph: { format: 2, nodes: {
      g: { type: 'colour', x: 40, y: 40, params: { colour: ground } }, k: { type: 'colour', x: 40, y: 200, params: { colour: ink } },
      s: { type, x: 40, y: 360, params }, m: { type: 'mix', x: 300, y: 40 }, o: { type: 'output', x: 560, y: 40 } },
      wires: [w('g', 'out', 'm', 'a'), w('k', 'out', 'm', 'b'), w('s', 'out', 'm', 'by'), w('m', 'out', 'o', 'source')] } })),
  },
  charts: {
    title: 'Charts: a poster with one big number, and the week in bars beside it',
    ledger: { technique: 'charts as a poster', ground: 'lime', composition: 'poster', motion: 'count up', input: 'none' },
    wall: { at: 3.5 },
    // The number is a Text with "{a}" in it: the Math counts it up to 420 in the first two seconds. The Bar Chart reads its
    // "rows" (paste them from a spreadsheet, or change one) and glides to new numbers; the key on "grow" builds it up.
    graph: {
      format: 2, duration: 8, loop: true, ground: '#ddff75',
      nodes: {
        tm: { type: 'time', x: 40, y: 60 },
        ct: { type: 'math', x: 300, y: 60, name: 'count up', params: { op: 'expression', expr: 'floor(420.0 * (1.0 - pow(1.0 - min(a / 2.0, 1.0), 3.0)))' } },
        nb: { type: 'text', x: 560, y: 60, params: { text: '{a}', font: HOUSE_FONT, size: 50, weight: 900, align: 'left', x: 4, y: 36, width: 60, colour: INK } },
        lb: { type: 'text', x: 560, y: 300, params: { text: 'VISITORS ON SATURDAY\n38% MORE THAN LAST WEEK', font: HOUSE_FONT, size: 4.2, weight: 700, align: 'left', x: 5.4, y: 70, width: 60, leading: 1.2, colour: INK } },
        ba: { type: 'barchart', x: 560, y: 540, params: { rows: 'label, value\nMon, 120\nTue, 180\nWed, 90\nThu, 240\nFri, 310\nSat, 420\nSun, 380', colour: INK, ink: INK, round: 0, thick: 0.8, letters: 3.4, x: 76, y: 52, width: 78, height: 72 },
          keys: { grow: [{ f: 0, v: 0, to: 'ease out' }, { f: 110, v: 1 }] } },
        b1: { type: 'blend', x: 820, y: 300 }, b2: { type: 'blend', x: 1080, y: 300 }, ou: { type: 'output', x: 1340, y: 300 },
      },
      wires: [w('tm', 'out', 'ct', 'a'), w('ct', 'out', 'nb', 'a'), w('ba', 'out', 'b1', 'a'), w('nb', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('lb', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
    },
  },
  bell: {
    title: 'Curve Hit: a bell on a sign that feels the pointer, and rings',
    ledger: { technique: 'curve hit on an icon', ground: 'mint', composition: 'sign', motion: 'swing', input: 'hover and click' },
    wall: { at: 2.2, play: '0.3 move 30 40, 1.2 move 68 46, 2.0 move 70 50' },
    // A small animation made of curves, sharp at every size, on a sign: a lavender disc on blue and a line of type. Switch on
    // Play (M) and move over the bell: it swings. Click it: the dot goes away, with a spring, and comes back at the next
    // click. The Curve Hit feels the lines of the drawing itself; Curve Style paints the bell in ink. Both drawings are SVG
    // files with the same frame, so they stay together. Put another icon in "src" to use your own.
    graph: {
      format: 2,
      nodes: {
        be: { type: 'svgin', x: 40, y: 60, params: { src: BELL, size: 58, x: 69 } },
        cs: { type: 'curvestyle', x: 300, y: 60, params: { fill: 'colour', fillcolour: INK } },
        hi: { type: 'curvehit', x: 560, y: 60, params: { part: 'everything', grow: 1.06, reach: 10, time: 0.3 } },
        os: { type: 'lfo', x: 560, y: 360, params: { shape: 'sine', speed: 2.4, min: -16, max: 16 } },
        sw: { type: 'math', x: 820, y: 260, params: { op: 'multiply' } },
        tu: { type: 'curvetransform', x: 1080, y: 60, params: { around: 'all' }, ports: ['turn'] },
        ra: { type: 'rasterize', x: 1340, y: 60 },
        to: { type: 'toggle', x: 820, y: 460, params: { start: 'on' } },
        sp: { type: 'follow', x: 1080, y: 460, params: { mode: 'spring', time: 0.35, bounce: 0.6 } },
        dt: { type: 'svgin', x: 1080, y: 660, params: { src: DOT, size: 58, x: 69 } },
        gr: { type: 'curvetransform', x: 1340, y: 460, params: { around: 'all' }, ports: ['scale'] },
        rb: { type: 'rasterize', x: 1600, y: 460 },
        bl: { type: 'colour', x: 40, y: 860, params: { colour: MINT } },
        li: { type: 'colour', x: 40, y: 1020, params: { colour: LAV } },
        di: { type: 'shape', x: 40, y: 1180, name: 'the disc', params: { shape: 'circle', x: 69, y: 50, width: 86, height: 86 } },
        sg: { type: 'mix', x: 300, y: 860 },
        tx: { type: 'text', x: 300, y: 1060, params: { text: 'SOME\nONE\nRANG', font: HOUSE_FONT, size: 17, weight: 900, align: 'left', x: 5, y: 50, width: 40, leading: 0.9, colour: INK } },
        b0: { type: 'blend', x: 1600, y: 860 }, b1: { type: 'blend', x: 1600, y: 60 }, b2: { type: 'blend', x: 1860, y: 260 }, ou: { type: 'output', x: 2120, y: 260 },
      },
      wires: [w('be', 'out', 'cs', 'curves'), w('cs', 'out', 'hi', 'curves'), w('hi', 'out', 'tu', 'curves'), w('hi', 'hover', 'sw', 'a'), w('os', 'out', 'sw', 'b'), w('sw', 'out', 'tu', 'p:turn'), w('tu', 'out', 'ra', 'curves'),
        w('hi', 'click', 'to', 'event'), w('to', 'out', 'sp', 'source'), w('sp', 'out', 'gr', 'p:scale'), w('dt', 'out', 'gr', 'curves'), w('gr', 'out', 'rb', 'curves'),
        w('bl', 'out', 'sg', 'a'), w('li', 'out', 'sg', 'b'), w('di', 'out', 'sg', 'by'), w('sg', 'out', 'b0', 'a'), w('tx', 'out', 'b0', 'b'),
        w('b0', 'out', 'b1', 'a'), w('ra', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('rb', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
    },
  },
};

// An info panel of your own HTML and CSS (runtime/src/graph/html.js) on a living ground: real HTML on the page, with a
// shadow made of its mask, a bar that moves with a wire and buttons that give a number back to the graph.
const PANEL_HTML = `<div class="panel">
  <p class="kicker">Room {b=1} of 3</p>
  <h1>Light and water</h1>
  <p>Twelve works on how light moves through what flows. Free with your ticket.</p>
  <div class="bar"><i></i></div>
  <div class="rooms">
    <button data-input="room" data-value="1">Room 1</button>
    <button data-input="room" data-value="2">Room 2</button>
    <button data-input="room" data-value="3">Room 3</button>
  </div>
</div>`;
const PANEL_CSS = `.panel {
  padding: 1.6em 1.8em;
  border-radius: 1.2em;
  background: #f4f1ea;
  color: #08090b;
  font-family: ${HOUSE_FONT};
}
.kicker { margin: 0; font-weight: 700; color: #3b5bff; }
h1 { margin: 0.1em 0 0.3em; font-size: 2.6em; line-height: 1; font-stretch: 120%; }
p { margin: 0 0 1em; line-height: 1.35; }
.bar { height: 0.35em; border-radius: 1em; background: #08090b22; overflow: hidden; }
.bar i { display: block; height: 100%; width: calc(var(--a) * 100%); background: #ff5c33; }
.rooms { display: flex; gap: 0.5em; margin-top: 1.2em; }
button { font: inherit; font-weight: 700; border: 0; border-radius: 2em; padding: 0.5em 1.1em; background: #08090b; color: #ddff75; cursor: pointer; }`;
const panelGround = (nodes, wires) => {
  Object.assign(nodes, {
    n: { type: 'noise', x: 40, y: 40, params: { scale: 420, speed: 0.08 } },
    r: { type: 'ramp', x: 300, y: 40, params: { low: BLUE, colour1: NIGHT, at1: 0.45, colour2: LILAC, at2: 0.8, high: LAV } },
  });
  wires.push(w('n', 'out', 'r', 'source'));
  return 'r';
};
EXAMPLES.infopanel = (() => {
  const nodes = {}, wires = [], ground = panelGround(nodes, wires);
  Object.assign(nodes, {
    lf: { type: 'lfo', x: 40, y: 300, name: 'the bar', params: { speed: 0.1 } },
    pi: { type: 'pagein', x: 40, y: 440, name: 'which room', params: { name: 'room', value: 1 } },
    h: { type: 'html', x: 300, y: 340, name: 'info panel', params: { html: PANEL_HTML, css: PANEL_CSS, x: 34, y: 50, width: 44, size: 2.1 } },
    bl: { type: 'blur', x: 560, y: 340, name: 'shadow', params: { radius: 40 } },
    k: { type: 'colour', x: 560, y: 200, params: { colour: INK } },
    m: { type: 'mix', x: 820, y: 40, params: { amount: 0.55 } },
    o: { type: 'output', x: 1080, y: 40 },
  });
  wires.push(w('lf', 'out', 'h', 'a'), w('pi', 'out', 'h', 'b'), w('h', 'out', 'bl', 'source'), w(ground, 'out', 'm', 'a'), w('k', 'out', 'm', 'b'), w('bl', 'out', 'm', 'by'), w('m', 'out', 'o', 'source'));
  return {
    title: 'HTML: an info panel of your own HTML and CSS, on a living ground',
    short: 'Info panel', added: '2026-12-24',
    ledger: { technique: 'own HTML and CSS as real text, its mask as a shadow', ground: 'blue noise', composition: 'panel left', motion: 'slow drift', input: 'click' },
    graph: { format: 2, detail: 'fine', nodes, wires },
    tips: [
      { at: 'h', text: 'Write your own HTML and CSS here. {b} writes the number on b, var(--a) in the CSS is the number on a: here the width of the orange bar.' },
      { at: 'pi', text: 'The buttons say data-input="room": a click gives its data-value to every Page In called room, and so back to the panel.' },
      { at: 'bl', text: '"out" of the HTML is where its box stands: blurred, it is the shadow under the panel.' },
    ],
  };
})();
// The same kind of panel as a picture ("look"), bent by a Warp: what you see is the effect, the real HTML stays on the
// page for clicks and a screen reader.
EXAMPLES.htmlmelt = (() => {
  const nodes = {}, wires = [], ground = panelGround(nodes, wires);
  Object.assign(nodes, {
    h: { type: 'html', x: 300, y: 340, name: 'poster', params: { html: '<div class="panel">\n  <p class="kicker">Tonight</p>\n  <h1>Everything melts</h1>\n  <p>Move the pointer over the poster.</p>\n</div>', css: PANEL_CSS, x: 50, y: 50, width: 46, size: 2.4 } },
    p: { type: 'pointer', x: 300, y: 560 },
    wn: { type: 'noise', x: 560, y: 560, params: { scale: 160, speed: 0.3 } },
    wa: { type: 'warp', x: 560, y: 340, name: 'melt', params: { amount: 30 } },
    wm: { type: 'warp', x: 560, y: 200, name: 'melt the mask too', params: { amount: 30 } },
    m: { type: 'mix', x: 820, y: 40 },
    o: { type: 'output', x: 1080, y: 40 },
  });
  wires.push(w('h', 'look', 'wa', 'source'), w('wn', 'out', 'wa', 'by'), { ...w('p', 'x', 'wa', 'p:amount'), range: [0, 140] }, w('h', 'out', 'wm', 'source'), w('wn', 'out', 'wm', 'by'), { ...w('p', 'x', 'wm', 'p:amount'), range: [0, 140] }, w(ground, 'out', 'm', 'a'), w('wa', 'out', 'm', 'b'), w('wm', 'out', 'm', 'by'), w('m', 'out', 'o', 'source'));
  return {
    title: 'HTML: a poster of your own HTML that melts under the pointer',
    short: 'Melting poster', added: '2026-12-24',
    ledger: { technique: 'own HTML as a picture, bent by a Warp', ground: 'blue noise', composition: 'centred poster', motion: 'melt', input: 'pointer' },
    graph: { format: 2, detail: 'fine', nodes, wires },
    tips: [
      { at: 'h', text: '"look" is the HTML as a picture. While it is read the real HTML stays on the page, but you see the effect.' },
      { at: 'wa', text: 'The pointer sets how far the Warp bends the poster: further to the right, more melt.' },
    ],
  };
})();

// A flat picture in the house colours where every shape crosses an edge of the canvas: an orange bar that swings up and
// down (it crosses the left and the right edge), a blue disc that runs along the top, a lime disc along the right, and
// the word TIME standing still in the middle. Gives the id of the last node.
function edgePicture(nodes, wires) {
  const last = flat(nodes, wires, 'p', LAV, [
    [{ shape: 'box', width: 200, height: 16 }, ORANGE, { y: { source: 'time', shape: 'expression', expr: '50 + 40 * sin(t * 0.9)' } }],
    [{ shape: 'circle', width: 44, height: 44, y: 18 }, BLUE, { x: { source: 'time', shape: 'expression', expr: '50 + 60 * sin(t * 0.55)' } }],
    [{ shape: 'circle', width: 26, height: 26, x: 94 }, LIME, { y: { source: 'time', shape: 'expression', expr: '50 + 45 * sin(t * 1.3)' } }],
  ]);
  nodes.pt = { type: 'text', x: 1080, y: 160, params: { text: 'TIME', size: 30, weight: 900, font: HOUSE_FONT, colour: INK } };
  nodes.pb = { type: 'blend', x: 1080, y: 40, params: { mode: 'over' } };
  wires.push(w(last, 'out', 'pb', 'a'), w('pt', 'ink', 'pb', 'b'));
  return 'pb';
}
// Time Volume as a shell: a box whose faces are time. In front the picture now, at the back the oldest moment, and on
// the four sides the edges of the picture as they were at every step: what crossed an edge is drawn along the side.
EXAMPLES.timecube = (() => {
  const nodes = {}, wires = [], src = edgePicture(nodes, wires);
  Object.assign(nodes, {
    tv: { type: 'timevolume', x: 1340, y: 40, params: { show: 'shell', depth: 170, scale: 0.46, frames: '128', every: '6' } },
    vs: { type: 'volumesurface', x: 1600, y: 40, params: { grid: 'picture', steps: '128' } },
    cam: { type: 'cameraview', x: 1340, y: 220, params: { distance: 260, tilt: -22 }, drives: { turn: { source: 'time', shape: 'expression', expr: '-42 + 18 * sin(t * 0.21)' } } },
    l: { type: 'lightsrc', x: 1600, y: 220, params: { x: 25, y: -20, height: 90, radius: 180, intensity: 1.2, softness: 0.6 } },
    sh: { type: 'shade', x: 1860, y: 40, params: { edges: 'smooth', tone: 'film', matte: 1 } },
    o: { type: 'output', x: 2120, y: 40 },
  });
  wires.push(w(src, 'out', 'tv', 'source'), w('tv', 'out', 'vs', 'volume'), w('cam', 'out', 'vs', 'camera'), w('vs', 'surface', 'sh', 'surface'), w('tv', 'out', 'sh', 'world'), w('l', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source'));
  return {
    title: 'Time Volume: a cube of time, its sides the edges of the picture',
    short: 'Time cube', added: '2026-12-24',
    ledger: { technique: 'time volume as a shell, edges kept every step', ground: 'ink', composition: 'centred', motion: 'orbit', input: 'none' },
    graph: { format: 2, detail: 'fine', ground: '#08090b', nodes, wires },
    tips: [
      { at: 'tv', text: 'Show is shell: the front is now, the sides are the edges of the picture through time. Try a cut in the tab Cut to look inside.' },
      { at: src, text: 'Everything that crosses an edge of this picture is drawn along a side of the cube. Wire a camera in instead.' },
    ],
  };
})();
// Slit Strip: the middle column of the same picture, kept every step and laid side by side. The bar that swings becomes
// a wave, the disc that runs past is squeezed by its speed, the word that stands still becomes stripes.
EXAMPLES.slitfinish = (() => {
  const nodes = {}, wires = [], src = edgePicture(nodes, wires);
  Object.assign(nodes, {
    ss: { type: 'slitstrip', x: 1340, y: 40, params: { at: 0.5, length: '240' } },
    o: { type: 'output', x: 1600, y: 40 },
  });
  wires.push(w(src, 'out', 'ss', 'source'), w('ss', 'out', 'o', 'source'));
  return {
    title: 'Slit Strip: one line of a picture, kept every step, as a picture of time',
    short: 'Slit strip', added: '2026-12-24',
    ledger: { technique: 'slit-scan of one column', ground: 'lavender', composition: 'full-bleed', motion: 'scroll', input: 'none' },
    graph: { format: 2, detail: 'fine', ground: '#08090b', nodes, wires },
    tips: [
      { at: 'ss', text: 'At is where the line lies. Wire a Pointer into it, or set show to wipe to write the lines in place.' },
      { at: src, text: 'Only what crosses the line is drawn: what stands still becomes stripes. Wire a camera in and walk past it.' },
    ],
  };
})();

// Draw (graph/draw.js): a line drawn with the pen, and words that run along it.
EXAMPLES.drawnline = {
  title: 'Drawn line: words that run along a line drawn with the pen',
  short: 'Drawn line', added: '2026-12-25',
  ledger: { technique: 'type along a hand-drawn path', ground: 'lime', composition: 'one line', motion: 'run along', input: 'pen' },
  graph: { format: 2, detail: 'fine', ground: '#ddff75',
    nodes: {
      d: { type: 'draw', x: 40, y: 40, params: { path: 'M 6 56 C 11 50 16 44 22 44 C 33 44 39 64 50 64 C 61 64 67 44 78 44 C 84 44 89 50 94 56', colour: INK, width: 2 } },
      t: { type: 'text', x: 40, y: 220, params: { text: 'DRAWN BY HAND · DRAWN BY HAND · DRAWN BY HAND · ', font: HOUSE_FONT, size: 5, weight: 900, colour: INK } },
      c: { type: 'textoncurve', x: 300, y: 120, params: { repeat: 'again', fit: 'spread', gap: 1, speed: 5, lift: 1.5 } },
      r: { type: 'rendertype', x: 560, y: 120, params: { grid: 'fine' } },
      o: { type: 'output', x: 820, y: 120 },
    },
    wires: [w('t', 'points', 'c', 'points'), w('d', 'out', 'c', 'curves'), w('c', 'out', 'r', 'points'), w('r', 'out', 'o', 'source')] },
  tips: [
    { at: 'd', text: 'Select the Draw and draw on the canvas: a click adds an anchor, a drag pulls out its grips, Shift + click begins a new line.' },
    { at: 'c', text: 'Text on Curve sets the words along the drawn line; speed lets them run along it.' },
  ],
};

// Shuffle (graph/shuffle.js): three masks packed in one picture, and their channels put in another order.
EXAMPLES.shuffle = {
  title: 'Shuffle: three masks packed in one picture, the channels swapped round',
  short: 'Shuffle', added: '2026-12-25',
  ledger: { technique: 'channel swizzle', ground: 'dark', composition: 'full frame', motion: 'drift', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      s: { type: 'stripes', x: 40, y: 40 },
      n: { type: 'noise', x: 40, y: 200 },
      k: { type: 'checkerboard', x: 40, y: 360 },
      f: { type: 'function', x: 300, y: 200, params: { mode: 'step', low: 0.5 } },
      j: { type: 'join', x: 560, y: 200 },
      h: { type: 'shuffle', x: 820, y: 200, params: { r: 'b', b: 'r' } },
      o: { type: 'output', x: 1080, y: 200 },
    },
    wires: [w('s', 'out', 'j', 'r'), w('n', 'out', 'f', 'source'), w('f', 'out', 'j', 'g'), w('k', 'out', 'j', 'b'), w('j', 'out', 'h', 'source'), w('h', 'out', 'o', 'source')] },
  tips: [
    { at: 'j', text: 'Channel Join packs three masks into one picture: stripes in red, the noise cut hard in green, a checkerboard in blue.' },
    { at: 'h', text: 'Shuffle says per channel where it comes from. Red from blue and blue from red swaps them; coverage from green makes the noise the mask.' },
    { at: 'f', text: 'Floor, ceil, fract, abs, sign and step are modes of Function; min, max, power and mod are operations of Math.' },
  ],
};

// View and Link Focus (graph/view.js, graph/linkfocus.js): a map of things with wires between them. The wheel zooms in at
// the pointer, a drag on the ground moves the map, and the thing under the pointer lights up with what it is wired to.
EXAMPLES.linkmap = {
  title: 'Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map',
  short: 'Link map', added: '2026-12-26',
  ledger: { technique: 'focus along links in a view that zooms', ground: 'lavender', composition: 'ring', motion: 'answering', input: 'pointer' },
  graph: { format: 2, detail: 'fine', ground: '#ece2eb',
    nodes: {
      ta: { type: 'table', x: 40, y: 40, params: { rows: 'label; l1; l2\nNoise; 2; 3\nRamp; 11; 0\nWarp; 4; 0\nBlur; 11; 0\nText; 6; 0\nPoints; 7; 8\nForce; 9; 0\nRelax; 9; 0\nRender; 10; 0\nGlow; 11; 0\nBlend; 12; 0\nOutput; 0; 0', lay: 'down' } },
      tx: { type: 'text', x: 40, y: 220, params: { text: '{label}', font: HOUSE_FONT, size: 1.6, weight: 700, colour: INK, card: 'on', fill: [0.984, 0.973, 0.98], cardwidth: 9, edgewidth: 1, edgeopacity: 0.25, shadow: 0.3 } },
      pa: { type: 'pattern', x: 300, y: 40, params: { pattern: 'circle', count: 12, width: 150, height: 150, size: 60, colour: INK } },
      ln: { type: 'links', x: 300, y: 220, params: { join: 'columns', columns: 'l1, l2' } },
      vw: { type: 'view', x: 560, y: 400, params: { start: 0.5, least: 0.2, most: 4 } },
      po: { type: 'pointer', x: 560, y: 220, ports: ['zoom', 'viewx', 'viewy'] },
      lf: { type: 'linkfocus', x: 560, y: 40, params: { reach: 2, falloff: 0.6, delay: 0.12 } },
      vi: { type: 'transform', x: 820, y: 40, ports: ['x', 'y', 'scale'] },
      f1: { type: 'pointstyle', x: 1080, y: 40, params: { by: 'name', name: 'focus', low: 0, high: 1, beyond: 'stop', size: 1.5, colour: ORANGE, tint: 1 } },
      f2: { type: 'pointstyle', x: 1340, y: 40, params: { by: 'name', name: 'focus', low: 0, high: -1, beyond: 'stop', opacity: 0.25 } },
      ll: { type: 'linklines', x: 1600, y: 220, params: { shape: 'wire', width: 1 } },
      rn: { type: 'renderlines', x: 1860, y: 220, params: { width: 1, layer: 'page' } },
      rt: { type: 'rendertype', x: 1600, y: 40, params: { scale: 0.15 } }, // (a point is as large as its card: 60 times 0.15 is the 9 of "cardwidth")
      b: { type: 'blend', x: 2120, y: 40, params: { mode: 'over' } },
      o: { type: 'output', x: 2380, y: 40 },
    },
    wires: [w('ta', 'points', 'tx', 'data'), w('ta', 'points', 'ln', 'points'), w('pa', 'out', 'lf', 'points'), w('ln', 'out', 'lf', 'links'), w('po', 'pos', 'lf', 'at'),
      w('pa', 'out', 'vw', 'points'), ...['scale', 'x', 'y'].flatMap((k) => [w('vw', k, 'vi', 'p:' + k), w('vw', k, 'po', 'p:' + { scale: 'zoom', x: 'viewx', y: 'viewy' }[k])]),
      w('lf', 'out', 'vi', 'source'), w('vi', 'out', 'f1', 'points'), w('f1', 'out', 'f2', 'points'), w('f2', 'out', 'll', 'points'), w('ln', 'out', 'll', 'links'), w('ll', 'out', 'rn', 'points'),
      w('f2', 'out', 'rt', 'points'), w('tx', 'points', 'rt', 'type'), w('rn', 'out', 'b', 'a'), w('rt', 'out', 'b', 'b'), w('b', 'out', 'o', 'source')] },
  tips: [
    { at: 'lf', text: 'Link Focus writes a number "focus" on every point: 1 for the one under the pointer, less for every link further, below 0 for the rest. Two Point Styles read it: one makes what belongs together large and orange, one makes the rest pale.' },
    { at: 'vw', text: 'View holds the part of the world that shows. Turn the wheel to zoom in at the pointer, drag the ground to move. Its scale, x and y go into the Transform, and into the Pointer so it points where the names are drawn.' },
    { at: 'ln', text: 'Links reads the columns l1 and l2 of the Table: the rows each name is wired to.' },
  ],
};
// "card html" and "card css" of a Text, and "numbers" of a Render Type: the same map, with cards written by hand. The
// card says in its own CSS what it shows when it is small, and how it answers the number "focus" its point carries.
EXAMPLES.owncards = {
  title: 'Own cards: a card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to',
  short: 'Own cards', added: '2026-12-26',
  ledger: { technique: 'cards of your own HTML on points', ground: 'lavender', composition: 'ring', motion: 'answering', input: 'pointer' },
  graph: { format: 2, detail: 'fine', ground: '#ece2eb',
    nodes: {
      ta: { type: 'table', x: 40, y: 40, params: { rows: 'label; says; band; l1; l2\nNoise; clouds and grain; #85C4A8; 2; 3\nRamp; numbers to colours; #E9A23B; 11; 0\nWarp; bends a picture; #85C4A8; 4; 0\nBlur; makes it soft; #B79AD8; 11; 0\nText; real letters; #E9A23B; 6; 0\nPoints; one for every letter; #6FA8DC; 7; 8\nForce; pushes them around; #6FA8DC; 9; 0\nRelax; keeps them apart; #6FA8DC; 9; 0\nRender; points to a picture; #B79AD8; 10; 0\nGlow; light around it; #B79AD8; 11; 0\nBlend; two pictures to one; #85C4A8; 12; 0\nOutput; to the screen; #E9A23B; 0; 0', lay: 'down' } },
      tx: { type: 'text', x: 40, y: 220, params: { text: '{label}', font: HOUSE_FONT, size: 1.6, weight: 700, colour: INK, card: 'on', cardwidth: 9,
        cardhtml: '<article class="card">\n  <h3>{label}</h3>\n  <p>{says}</p>\n</article>',
        cardcss: '.card { background: #fbf8fa; border-radius: 0.5em; padding: 0.5em 0.7em; border-top: 0.3em solid {band};\n  box-shadow: 0 0.1em 0.5em #0002; opacity: calc(1 + 0.7 * min(var(--focus, 0), 0)); transition: opacity 0.25s, box-shadow 0.25s; }\n.card:hover { box-shadow: 0 0.3em 1.2em #0004; }\n.card h3 { margin: 0; font-size: 1em; }\n.card p { margin: 0.2em 0 0; font-size: 0.7em; font-weight: 400; }\n.card[data-level="name"] { padding: 0.25em 0.7em; border-radius: 1em; border: 0; border-left: 0.5em solid {band}; font-size: 12px; }\n.card[data-level="name"] p { display: none; }\n.card[data-level="dot"] { width: 9px; height: 9px; padding: 0; border: 0; border-radius: 50%; background: {band}; }\n.card[data-level="dot"] * { display: none; }' } },
      pa: { type: 'pattern', x: 300, y: 40, params: { pattern: 'circle', count: 12, width: 150, height: 150, size: 60, colour: INK } },
      ln: { type: 'links', x: 300, y: 220, params: { join: 'columns', columns: 'l1, l2' } },
      vw: { type: 'view', x: 560, y: 400, params: { start: 0.5, least: 0.1, most: 4 } },
      po: { type: 'pointer', x: 560, y: 220, ports: ['zoom', 'viewx', 'viewy'] },
      lf: { type: 'linkfocus', x: 560, y: 40, params: { reach: 2, falloff: 0.6, delay: 0.12 } },
      vi: { type: 'transform', x: 820, y: 40, ports: ['x', 'y', 'scale'] },
      f2: { type: 'pointstyle', x: 1080, y: 220, params: { by: 'name', name: 'focus', low: 0, high: -1, beyond: 'stop', opacity: 0.25 } },
      ll: { type: 'linklines', x: 1340, y: 220, params: { shape: 'wire', width: 1 } },
      rn: { type: 'renderlines', x: 1600, y: 220, params: { width: 1, layer: 'page' } },
      rt: { type: 'rendertype', x: 1340, y: 40, params: { scale: 0.15, detail: 'by size', labelbelow: 150, dotbelow: 60, numbers: 'focus' } },
      b: { type: 'blend', x: 1860, y: 40, params: { mode: 'over' } },
      o: { type: 'output', x: 2120, y: 40 },
    },
    wires: [w('ta', 'points', 'tx', 'data'), w('ta', 'points', 'ln', 'points'), w('pa', 'out', 'lf', 'points'), w('ln', 'out', 'lf', 'links'), w('po', 'pos', 'lf', 'at'),
      w('pa', 'out', 'vw', 'points'), ...['scale', 'x', 'y'].flatMap((k) => [w('vw', k, 'vi', 'p:' + k), w('vw', k, 'po', 'p:' + { scale: 'zoom', x: 'viewx', y: 'viewy' }[k])]),
      w('lf', 'out', 'vi', 'source'), w('vi', 'out', 'f2', 'points'), w('f2', 'out', 'll', 'points'), w('ln', 'out', 'll', 'links'), w('ll', 'out', 'rn', 'points'),
      w('vi', 'out', 'rt', 'points'), w('tx', 'points', 'rt', 'type'), w('rn', 'out', 'b', 'a'), w('rt', 'out', 'b', 'b'), w('b', 'out', 'o', 'source')] },
  tips: [
    { at: 'tx', text: 'The card is written here, on the tab Card: "card html" is one card, with {label} and {says} from the Table, "card css" is how it looks. {band} in the CSS is the colour of the row.' },
    { at: 'rt', text: 'Render Type carries a card on every point. It gives each card data-level (card, name or dot, by its width on the screen) and, by "numbers", the number "focus" of its point as var(--focus). Turn the wheel: the cards become names, then dots.' },
    { at: 'lf', text: 'Link Focus writes "focus" on the points. The CSS of the card reads it: opacity: calc(1 + 0.7 * min(var(--focus, 0), 0)) lets the cards that do not belong step back, softly, by a transition.' },
  ],
};
