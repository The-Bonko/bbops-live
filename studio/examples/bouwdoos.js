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
  springbutton: {
    title: 'Director: hover and click the button, it opens and springs back (a small state machine)',
    short: 'Spring button', added: '2026-12-27',
    ledger: { technique: 'director as a state machine', ground: 'ink', composition: 'one button', motion: 'spring', input: 'hover and click' },
    // A button with three states: idle, hover and open. The Director is the state machine: the pointer over the button
    // goes to hover, a click opens it, and after a second and a half it goes back by itself. The Follow makes a spring of
    // the jump from one state to the next, and the Shape and the Colour have a look for each state. Open the context
    // panel on States to see the machine: the state it is in lights up, and the arrow that fires flashes.
    // The button lies low in the picture, over a line of real HTML text that says what to do with it. A click on the empty
    // graph over the picture reaches the work too (studio.js), so it can be clicked without Play (28 Dec 2026).
    graph: {
      format: 2, ground: '#08090b',
      nodes: {
        hit: { type: 'shape', x: 40, y: 60, name: 'where it feels', params: { shape: 'box', y: 74, width: 34, height: 15, round: 0.5 } },
        bt: { type: 'button', x: 300, y: 60, params: { mode: 'plain' } },
        d: { type: 'director', x: 560, y: 60, params: { states: 'idle, hover, open', cues: 'idle > hover when b > 0.5\nhover > idle when b < 0.5\nhover > open on a\nidle > open on a\nopen > idle after 1.5 if b < 0.5\nopen > hover after 1.5' } },
        sp: { type: 'follow', version: 2, x: 820, y: 60, params: { mode: 'spring', time: 0.45, bounce: 0.55 } },
        sh: { type: 'shape', x: 1080, y: 60, ports: ['state'], params: { shape: 'box', y: 74, state: 0 },
          states: [{ name: 'idle', params: { width: 26, height: 10, round: 0.5 } }, { name: 'hover', params: { width: 31, height: 13, round: 0.5 } }, { name: 'open', params: { width: 62, height: 30, round: 0.12 } }] },
        co: { type: 'colour', x: 1080, y: 300, ports: ['state'], params: { state: 0 },
          states: [{ name: 'idle', params: { colour: LAV } }, { name: 'hover', params: { colour: LIME } }, { name: 'open', params: { colour: LIME } }] },
        gr: { type: 'colour', x: 1080, y: 480, params: { colour: INK } },
        mx: { type: 'mix', x: 1340, y: 200 },
        hint: { type: 'text', x: 1340, y: 420, name: 'what to do', params: { text: 'Hover over the button, then click it', font: HOUSE_FONT, size: 3, weight: 700, y: 92, width: 80, colour: LAV } },
        bl: { type: 'blend', x: 1600, y: 200 },
        ou: { type: 'output', x: 1860, y: 200 },
      },
      wires: [w('hit', 'out', 'bt', 'area'), w('bt', 'click', 'd', 'a'), w('bt', 'hover', 'd', 'b'), w('d', 'state', 'sp', 'source'), w('sp', 'out', 'sh', 'p:state'), w('sp', 'out', 'co', 'p:state'),
        w('gr', 'out', 'mx', 'a'), w('co', 'out', 'mx', 'b'), w('sh', 'out', 'mx', 'by'), w('mx', 'out', 'bl', 'a'), w('hint', 'out', 'bl', 'b'), w('bl', 'out', 'ou', 'source')],
    },
    tips: [
      { at: 'd', text: 'The state machine: idle, hover and open, and a cue per line. Open the context panel on States to see it as boxes and arrows, and drag from one state to another to make a cue.' },
      { at: 'sp', text: 'The Follow makes a spring of the jump between two states; "bounce" is how much it swings.' },
      { at: 'sh', text: 'A look per state: the Shape mixes its states by the number that comes in, so 1.5 is halfway from hover to open.' },
      { at: 'hint', text: 'Move the mouse over the button in the picture: it grows and turns lime. Click it: it opens, and springs back after a second and a half.' },
    ],
  },
  tick: {
    title: 'Cumulative Drives: three shapes that turn on round after round, eased, in jumps and drifting',
    short: 'Tick', added: '2026-12-29',
    ledger: { technique: 'cumulative drive', ground: 'ink', composition: 'three shapes in a row', motion: 'tick', input: 'none' },
    wall: { at: 3.3 },
    // Three Shapes, each with a Drive on its "turn" that is cumulative: a round starts where the last one ended, so the
    // turn goes on instead of back. The square is a Ping-pong of 0 to 90 in one beat: a quarter turn per beat, eased in
    // and out. The gear is Steps with 2 places: it jumps one tooth (30 degrees) per beat. The star is a Wander: it drifts
    // on at a speed that wanders. All three wrap at 360, so the numbers stay within one turn. Open the ~ beside "turn".
    graph: (() => {
      const beat = { source: 'time', tempo: 'beats', beats: 1, cumulative: 'on', ends: 'wrap', at: 360 };
      const nodes = {
        tg: { type: 'colour', x: 560, y: 40, params: { colour: INK } },
        ts0: { type: 'shape', x: 40, y: 220, name: 'a quarter turn a beat, eased', params: { shape: 'box', x: 22, y: 50, width: 22, height: 22, round: 0.18 }, drives: { turn: { ...beat, shape: 'pingpong', from: 0, to: 90 } } },
        ts1: { type: 'shape', x: 40, y: 520, name: 'one tooth a beat', params: { shape: 'gear', x: 50, y: 50, width: 26, height: 26, points: 12, depth: 0.28, hole: 0.35 }, drives: { turn: { ...beat, shape: 'steps', steps: 2, from: 0, to: 30 } } },
        ts2: { type: 'shape', x: 40, y: 820, name: 'drifting on', params: { shape: 'star', x: 78, y: 50, width: 26, height: 26, points: 5, depth: 0.45 }, drives: { turn: { ...beat, beats: 4, shape: 'wander', from: 0, to: -120, detail: 0.2 } } },
        tc0: { type: 'colour', x: 300, y: 220, params: { colour: LIME } },
        tc1: { type: 'colour', x: 300, y: 520, params: { colour: ORANGE } },
        tc2: { type: 'colour', x: 300, y: 820, params: { colour: LAV } },
        tm0: { type: 'mix', x: 820, y: 220 }, tm1: { type: 'mix', x: 1080, y: 520 }, tm2: { type: 'mix', x: 1340, y: 820 },
        o: { type: 'output', x: 1600, y: 820 },
      };
      const wires = [w('tg', 'out', 'tm0', 'a'), w('tm0', 'out', 'tm1', 'a'), w('tm1', 'out', 'tm2', 'a'), w('tm2', 'out', 'o', 'source')];
      for (const i of [0, 1, 2]) wires.push(w('tc' + i, 'out', 'tm' + i, 'b'), w('ts' + i, 'out', 'tm' + i, 'by'));
      return { format: 2, detail: 'fine', duration: 8, ground: '#08090b', nodes, wires };
    })(),
    tips: [
      { at: 'ts0', text: 'Open the ~ beside "turn": a Ping-pong with Cumulative on. Each beat it goes on from where it stopped, a quarter turn, eased. The picture of the Drive is a staircase.' },
      { at: 'ts1', text: 'Steps with 2 places, cumulative: one jump of 30 degrees per beat, one tooth of the gear.' },
      { at: 'ts2', text: 'A Wander that is cumulative drifts on instead of swinging around one place: on average 120 degrees in four beats. Wrap at 360 keeps the number within one turn.' },
    ],
  },
  hop: {
    title: 'A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score',
    short: 'Hop', added: '2026-12-29',
    ledger: { technique: 'game blocks, values of the project, interaction on a spring', ground: 'ink', composition: 'one ball on a floor', motion: 'spring', input: 'keys, touch and a button' },
    // The round "Lessons from Spline" (29 Dec 2026, plan/spline-lessons-29-dec-2026.md) in one small game:
    //   Controls          steers the ball (keys, the arrows, a touch stick), with grip, friction and a jump
    //   a Button + place  is the trigger area around the ring: its "click" fires when the ball comes in
    //   Counter + Event Out "score"   count the catches and set the value of the project "score"
    //   the value "score" (graph.vars, the Values view)   read by the Text ({score}) and by a Page In that moves the ring
    //   the Reset button  made with "+ Interaction" (a Button on plain and a Director: on hover it goes to its state
    //                     "hover" on a spring); its click sets "score" to 0 (an Event Out with a "value")
    //   the ring          pops on a spring when it is caught: its states go on "stateglide: spring"
    // A host page sets the score with work.set('score', 10) and hears every catch with work.on('score', f) (embed.js).
    graph: {
      format: 2, detail: 'fine', ground: '#08090b',
      vars: [{ name: 'score', v: 0 }],
      nodes: {
        ct: { type: 'controls', x: 40, y: 60, name: 'the player', params: { as: 'side', startx: 20, starty: 78, floor: 78, speed: 45, jump: 120 } },
        ball: { type: 'shape', x: 300, y: 60, ports: ['x', 'y'], params: { shape: 'circle', width: 5, height: 5, fieldat: 'each' } },
        trig: { type: 'button', x: 560, y: 60, name: 'the trigger area', params: { mode: 'plain', threshold: 0.2 } },
        cn: { type: 'counter', x: 820, y: 60, name: 'catches', params: { end: 'free', max: 1000 } },
        es: { type: 'eventout', x: 1080, y: 60, name: 'sets the score', params: { name: 'score' } },
        pi: { type: 'pagein', x: 40, y: 420, name: 'reads the score', params: { name: 'score' } },
        gx: { type: 'math', x: 300, y: 420, params: { op: 'expression', expr: '12 + fract(sin((a + 1) * 12.9898) * 43758.5453) * 70' } },
        gy: { type: 'math', x: 300, y: 560, params: { op: 'expression', expr: '78 - 24 * mod(a, 2)' } },
        pop: { type: 'math', x: 300, y: 700, params: { op: 'expression', expr: '1 - step(0.18, a)' } },
        goal: { type: 'shape', x: 560, y: 420, ports: ['x', 'y', 'state'], name: 'the ring', params: { shape: 'ring', state: 0, stateglide: 'spring', statetime: 0.35, statebounce: 0.7, fieldat: 'each' },
          states: [{ name: 'rest', params: { width: 7, height: 7 } }, { name: 'caught', params: { width: 12, height: 12 } }] },
        rb: { type: 'shape', x: 40, y: 860, ports: ['state'], name: 'the Reset button', params: { shape: 'box', x: 89, y: 9, round: 0.5, state: 0, stateglide: 'spring', statetime: 0.3, statebounce: 0.6, fieldat: 'each' },
          states: [{ name: 'rest', params: { width: 15, height: 7 } }, { name: 'hover', params: { width: 18, height: 8.5 } }] },
        rh: { type: 'button', x: 300, y: 860, name: 'feels the Reset button', params: { mode: 'plain' } },
        rd: { type: 'director', x: 560, y: 860, params: { states: 'rest, hover', cues: '# hover: to hover\nrest > hover when a > 0.5\nhover > rest when a < 0.5', start: 0 } },
        zero: { type: 'value', x: 820, y: 860, params: { value: 0 } },
        er: { type: 'eventout', x: 1080, y: 860, name: 'sets the score to 0', params: { name: 'score' } },
        fl: { type: 'shape', x: 820, y: 420, name: 'the floor', params: { shape: 'box', y: 93, width: 220, height: 20 } },
        gr: { type: 'colour', x: 1340, y: 40, params: { colour: INK } },
        cf: { type: 'colour', x: 1340, y: 200, params: { colour: NIGHT } },
        cg: { type: 'colour', x: 1340, y: 360, params: { colour: LIME } },
        cb: { type: 'colour', x: 1340, y: 520, params: { colour: LAV } },
        m1: { type: 'mix', x: 1600, y: 100 },
        m2: { type: 'mix', x: 1860, y: 100 },
        m3: { type: 'mix', x: 2120, y: 100 },
        m4: { type: 'mix', x: 2380, y: 100 },
        sc: { type: 'text', x: 1860, y: 420, name: 'the score', params: { text: 'SCORE {score}', font: HOUSE_FONT, size: 5, weight: 800, x: 22, y: 10, width: 40, colour: LIME } },
        rt: { type: 'text', x: 1860, y: 580, name: 'Reset', params: { text: 'RESET', font: HOUSE_FONT, size: 2.4, weight: 800, x: 89, y: 9, width: 14, colour: INK } },
        hint: { type: 'text', x: 1860, y: 740, name: 'what to do', params: { text: 'Arrows or W A S D to run, space to jump. On a phone: drag', font: HOUSE_FONT, size: 2.6, weight: 700, y: 91, width: 90, colour: LAV } },
        b1: { type: 'blend', x: 2640, y: 100 },
        b2: { type: 'blend', x: 2900, y: 100 },
        b3: { type: 'blend', x: 3160, y: 100 },
        ou: { type: 'output', x: 3420, y: 100, params: { denoise: 'on' } },
      },
      wires: [w('ct', 'x', 'ball', 'p:x'), w('ct', 'y', 'ball', 'p:y'), w('goal', 'out', 'trig', 'area'), w('ct', 'pos', 'trig', 'place'), w('trig', 'click', 'cn', 'event'),
        w('trig', 'click', 'es', 'source'), w('cn', 'out', 'es', 'value'),
        w('pi', 'out', 'gx', 'a'), w('pi', 'out', 'gy', 'a'), w('trig', 'click', 'pop', 'a'), w('gx', 'out', 'goal', 'p:x'), w('gy', 'out', 'goal', 'p:y'), w('pop', 'out', 'goal', 'p:state'),
        w('rb', 'out', 'rh', 'area'), w('rh', 'hover', 'rd', 'a'), w('rd', 'state', 'rb', 'p:state'), w('rh', 'click', 'cn', 'reset'), w('rh', 'click', 'er', 'source'), w('zero', 'out', 'er', 'value'),
        w('gr', 'out', 'm1', 'a'), w('cf', 'out', 'm1', 'b'), w('fl', 'out', 'm1', 'by'), w('m1', 'out', 'm2', 'a'), w('cg', 'out', 'm2', 'b'), w('goal', 'out', 'm2', 'by'),
        w('m2', 'out', 'm3', 'a'), w('cb', 'out', 'm3', 'b'), w('ball', 'out', 'm3', 'by'), w('m3', 'out', 'm4', 'a'), w('cb', 'out', 'm4', 'b'), w('rb', 'out', 'm4', 'by'),
        w('m4', 'out', 'b1', 'a'), w('sc', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('rt', 'out', 'b2', 'b'), w('b2', 'out', 'b3', 'a'), w('hint', 'out', 'b3', 'b'), w('b3', 'out', 'ou', 'source')],
    },
    tips: [
      { at: 'ct', text: 'Controls steers the ball: the arrows or W A S D run, space jumps, a drag steers on a phone. Switch on Play (M) and click the canvas, so the keys reach it.' },
      { at: 'trig', text: 'A Button with a "place" is a trigger area: it feels where the ball is instead of the mouse, and its "click" fires when the ball comes into the ring.' },
      { at: 'es', text: 'This Event Out sets the value of the project "score" to the count of catches (its "value"). Open the context panel on Values to see it change.' },
      { at: 'pi', text: 'A Page In reads the value "score" by its name; the Maths move the ring with it. The Text writes it where it says {score}.' },
      { at: 'rd', text: 'Made with "+ Interaction" on the Reset button: on hover it goes to its state "hover" on a spring. Its click sets "score" to 0.' },
      { at: 'goal', text: 'The ring pops when it is caught: its states go on a spring ("stateglide"), which can turn round halfway.' },
    ],
  },
  paintwall: {
    title: 'A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays',
    short: 'Paint the wall', added: '2026-12-29',
    ledger: { technique: 'a game round, the effect as the goal, restart', ground: 'ink', composition: 'one wall in the middle', motion: 'paint by hand', input: 'mouse or finger' },
    // The game round (29 Dec 2026, plan/game-round-29-dec-2026.md) in one small game:
    //   the Director   start, play, won, over: a click starts, 80% covered wins, 20 seconds is over
    //   Measure        how much of the wall the Brush covered, the goal the Director wins on and the Text writes
    //   Restart        a click at the end starts everything again (the Event lets it through only then)
    //   the value "best" (keep)   the highest % of a round, set at the end of every round and kept in the browser:
    //                  a Restart and a reload leave it as it is
    graph: {
      format: 2, detail: 'fine', ground: '#08090b',
      vars: [{ name: 'best', v: 0, keep: true }],
      nodes: {
        pt: { type: 'pointer', x: 40, y: 860, name: 'a click' },
        dr: { type: 'director', x: 300, y: 60, name: 'the round', params: { states: 'start, play, won, over', cues: '# a click starts\nstart > play on a\n# 80% of the wall wins\nplay > won when b > 0.8\nplay > over after 20' } },
        br: { type: 'brush', x: 40, y: 300, name: 'the paint', params: { size: 110, colour: LIME, hairs: 0.3 } },
        wall: { type: 'shape', x: 40, y: 540, name: 'the wall', params: { shape: 'box', width: 64, height: 56, round: 0.04 } },
        ms: { type: 'fieldmeasure', x: 300, y: 300, name: 'how much is painted', params: { of: 'coverage', above: 0.3, left: 18, top: 22, right: 82, bottom: 78 } },
        endm: { type: 'math', x: 560, y: 60, name: 'won or over', params: { op: 'max' } },
        ev: { type: 'event', x: 820, y: 60, name: 'only at the end', params: { mode: 'gate' } },
        rs: { type: 'restart', x: 1080, y: 60, name: 'play again' },
        pb: { type: 'pagein', x: 560, y: 540, name: 'reads the best', params: { name: 'best' } },
        hi: { type: 'math', x: 820, y: 540, name: 'the best of this round', params: { op: 'expression', expr: 'max(a, b * 100)' } },
        done: { type: 'math', x: 820, y: 300, name: 'the round is over', params: { op: 'expression', expr: 'step(1.5, a)' } },
        eb: { type: 'eventout', x: 1080, y: 300, name: 'sets the best', params: { name: 'best', mode: 'level' } },
        left: { type: 'math', x: 560, y: 780, name: 'seconds left', params: { op: 'expression', expr: 'max(0, 20 - a)' } },
        gr: { type: 'colour', x: 1340, y: 40, params: { colour: INK } },
        cw: { type: 'colour', x: 1340, y: 200, params: { colour: NIGHT } },
        m1: { type: 'blend', x: 1600, y: 100, params: { mode: 'mix' } },
        b0: { type: 'blend', x: 1860, y: 100 },
        tab: { type: 'table', x: 1600, y: 460, name: 'what to say in each state', params: { rows: 'line\nCLICK THEN PAINT 80% OF THE WALL IN 20 SECONDS\nPAINT\nWALL DONE. CLICK TO PLAY AGAIN\nTIME. CLICK TO PLAY AGAIN' } },
        msg: { type: 'text', x: 1860, y: 620, name: 'what to do', params: { text: '{line}', rows: 'one', font: HOUSE_FONT, size: 3, weight: 800, y: 90, width: 90, colour: LAV } },
        info: { type: 'text', x: 1860, y: 460, name: 'time and best', params: { text: '{a:0} S LEFT · BEST {best:0}%', font: HOUSE_FONT, size: 2.6, weight: 700, y: 20, width: 60, colour: LAV } },
        pc: { type: 'text', x: 1860, y: 300, name: 'how much', params: { text: '{a:0}%', font: HOUSE_FONT, size: 9, weight: 800, y: 11, width: 40, colour: LIME } },
        b1: { type: 'blend', x: 2120, y: 100 }, b2: { type: 'blend', x: 2380, y: 100 }, b3: { type: 'blend', x: 2640, y: 100 },
        ou: { type: 'output', x: 2900, y: 100, params: { denoise: 'on' } },
      },
      wires: [w('pt', 'click', 'dr', 'a'), w('ms', 'covered', 'dr', 'b'), w('dr', 'on0', 'br', 'p:clear'),
        w('br', 'out', 'ms', 'source'), w('wall', 'out', 'ms', 'mask'),
        w('dr', 'on2', 'endm', 'a'), w('dr', 'on3', 'endm', 'b'), w('pt', 'click', 'ev', 'a'), w('endm', 'out', 'ev', 'open'), w('ev', 'age', 'rs', 'source'),
        w('dr', 'state', 'done', 'a'), w('done', 'out', 'eb', 'source'), w('pb', 'out', 'hi', 'a'), w('ms', 'covered', 'hi', 'b'), w('hi', 'out', 'eb', 'value'),
        w('dr', 'age', 'left', 'a'),
        w('gr', 'out', 'm1', 'a'), w('cw', 'out', 'm1', 'b'), w('wall', 'out', 'm1', 'mask'),
        w('m1', 'out', 'b0', 'a'), w('br', 'out', 'b0', 'b'), w('wall', 'out', 'b0', 'mask'),
        { ...w('ms', 'covered', 'pc', 'a'), range: [0, 100] }, 
        w('tab', 'points', 'msg', 'data'), w('dr', 'state', 'msg', 'p:row'), w('left', 'out', 'info', 'a'),
        w('b0', 'out', 'b1', 'a'), w('pc', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('info', 'out', 'b2', 'b'), w('b2', 'out', 'b3', 'a'), w('msg', 'out', 'b3', 'b'), w('b3', 'out', 'ou', 'source')],
    },
    tips: [
      { at: 'dr', text: 'The round as states: a click starts it, 80% painted wins ("when b > 0.8"), 20 seconds in play is over. Open the context panel on States to see it as boxes and arrows.' },
      { at: 'ms', text: 'Measure gives how much of the wall the Brush covered, 0 to 1: the goal the Director wins on, and the number the Text writes. The wall is its mask, so only paint on the wall counts.' },
      { at: 'rs', text: 'Restart starts everything again: the paint, the Director, the timer. The Event lets a click through only once the round is won or over.' },
      { at: 'eb', text: 'At the end of every round this sets the value "best" to the higher of the best so far and this round. "best" has keep on (the Values view): a Restart and a reload leave it as it is.' },
    ],
  },
  sparks: {
    title: 'A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops',
    short: 'Catch the sparks', added: '2026-12-29',
    ledger: { technique: 'points that hit, a game round, a sound on an event', ground: 'ink', composition: 'sparks falling over the whole canvas', motion: 'falling points', input: 'mouse or finger' },
    // The game round (29 Dec 2026, plan/game-round-29-dec-2026.md) with points:
    //   Points Begin    sparks born at the top, five a second, falling over the whole canvas (no drag on the Points End)
    //   Point Hits      the ones the catcher touches die there; its "count" is the score, its "hit" a pop (Play Sound)
    //   the Director    play and over: 20 seconds; a click at the end restarts (Restart), "best" with keep stays
    graph: {
      format: 2, detail: 'fine', ground: '#08090b',
      vars: [{ name: 'best', v: 0, keep: true }],
      nodes: {
        top: { type: 'shape', x: 40, y: 60, name: 'where sparks are born', params: { shape: 'box', y: 2, width: 96, height: 3 } },
        sc: { type: 'scatter', x: 300, y: 60, params: { count: 400, size: 9, colour: LIME } },
        pb: { type: 'pointsbegin', x: 560, y: 60, block: 'pe', name: 'the sparks', params: { number: 'of its own', count: 64, birth: 'rate', rate: 5, life: 4, speed: 480, direction: 90, cone: 30 } },
        cv: { type: 'canvas', x: 820, y: 1500, name: 'the size of the screen' },
        sp: { type: 'math', x: 1080, y: 1500, name: 'the whole height in 2.5 s', params: { op: 'expression', expr: 'a * 0.4' } },
        gd: { type: 'math', x: 560, y: 300, name: 'catches only in play', params: { op: 'expression', expr: 'a + b * 100000' } },
        pt: { type: 'pointer', x: 40, y: 1260, name: 'the hand' },
        cat: { type: 'shape', x: 300, y: 300, name: 'the catcher', params: { shape: 'circle', width: 9, height: 9 } },
        hits: { type: 'pointhits', x: 820, y: 60, name: 'caught', params: { then: 'die' } },
        pe: { type: 'pointsend', x: 1080, y: 60, params: { fade: 0, drag: 0 } },
        rp: { type: 'renderpoints', x: 1340, y: 60, params: { shape: 'glow', blend: 'add' } },
        pop: { type: 'playsound', x: 1080, y: 300, name: 'a pop per catch', params: { sound: 'pop', vary: 4 } },
        dr: { type: 'director', x: 40, y: 540, name: 'the round', params: { states: 'play, over', cues: 'play > over after 20' } },
        ck: { type: 'pointer', x: 40, y: 780, name: 'a click' },
        ev: { type: 'event', x: 300, y: 780, name: 'only at the end', params: { mode: 'gate' } },
        rs: { type: 'restart', x: 560, y: 780, name: 'play again' },
        pg: { type: 'pagein', x: 300, y: 1020, name: 'reads the best', params: { name: 'best' } },
        hi: { type: 'math', x: 560, y: 1020, name: 'the best of this round', params: { op: 'max' } },
        eb: { type: 'eventout', x: 820, y: 1020, name: 'sets the best at the end', params: { name: 'best', mode: 'level' } },
        left: { type: 'math', x: 300, y: 540, name: 'seconds left', params: { op: 'expression', expr: 'max(0, 20 - a * (1 - b))' } },
        tab: { type: 'table', x: 1340, y: 540, name: 'what to say in each state', params: { rows: 'line\nCATCH THE SPARKS\nTIME. CLICK TO PLAY AGAIN' } },
        cc: { type: 'colour', x: 1340, y: 300, params: { colour: LAV } },
        m1: { type: 'blend', x: 1600, y: 100, params: { mode: 'mix' } },
        b0: { type: 'blend', x: 1860, y: 100, params: { mode: 'add' } },
        score: { type: 'text', x: 1860, y: 300, name: 'the score', params: { text: '{a}', font: HOUSE_FONT, size: 9, weight: 800, y: 12, width: 40, colour: LIME } },
        info: { type: 'text', x: 1860, y: 460, name: 'time and best', params: { text: '{a:0} S · BEST {best}', font: HOUSE_FONT, size: 2.6, weight: 700, y: 21, width: 60, colour: LAV } },
        msg: { type: 'text', x: 1860, y: 620, name: 'what to do', params: { text: '{line}', rows: 'one', font: HOUSE_FONT, size: 3, weight: 800, y: 92, width: 90, colour: LAV } },
        gr: { type: 'colour', x: 1340, y: 780, params: { colour: INK } },
        b1: { type: 'blend', x: 2120, y: 100 }, b2: { type: 'blend', x: 2380, y: 100 }, b3: { type: 'blend', x: 2640, y: 100 },
        ou: { type: 'output', x: 2900, y: 100, params: { denoise: 'on' } },
      },
      wires: [w('top', 'out', 'sc', 'mask'), w('sc', 'out', 'pb', 'source'), w('pb', 'out', 'hits', 'points'), w('pt', 'pos', 'cat', 'pos'), w('cat', 'distance', 'gd', 'a'), w('dr', 'state', 'gd', 'b'), w('gd', 'out', 'hits', 'distance'),
        w('cv', 'height', 'sp', 'a'), w('sp', 'out', 'pb', 'p:speed'),
        w('hits', 'out', 'pe', 'points'), w('pe', 'out', 'rp', 'points'), w('hits', 'hit', 'pop', 'source'),
        w('ck', 'click', 'ev', 'a'), w('dr', 'on1', 'ev', 'open'), w('ev', 'age', 'rs', 'source'),
        w('dr', 'state', 'eb', 'source'), w('pg', 'out', 'hi', 'a'), w('hits', 'count', 'hi', 'b'), w('hi', 'out', 'eb', 'value'),
        w('dr', 'age', 'left', 'a'), w('dr', 'on1', 'left', 'b'),
        w('gr', 'out', 'm1', 'a'), w('cc', 'out', 'm1', 'b'), w('cat', 'out', 'm1', 'mask'), w('m1', 'out', 'b0', 'a'), w('rp', 'out', 'b0', 'b'),
        w('hits', 'count', 'score', 'a'), w('left', 'out', 'info', 'a'), w('tab', 'points', 'msg', 'data'), w('dr', 'state', 'msg', 'p:row'),
        w('b0', 'out', 'b1', 'a'), w('score', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('info', 'out', 'b2', 'b'), w('b2', 'out', 'b3', 'a'), w('msg', 'out', 'b3', 'b'), w('b3', 'out', 'ou', 'source')],
    },
    tips: [
      { at: 'hits', text: 'Point Hits feels which sparks the catcher touches: those die there ("then"), "count" is the score and "hit" fires at every catch, into the pop.' },
      { at: 'pop', text: 'Play Sound: a pop made in the browser, a little higher or lower at every catch ("vary"). A browser lets a page sound only after a click in it.' },
      { at: 'rs', text: 'Restart: a click once the time is over starts everything again, sparks, score and clock; the value "best" (keep) stays.' },
      { at: 'dr', text: 'The round as two states: 20 seconds of play, then over. The Math counts the seconds down while it plays.' },
    ],
  },
  dodge: {
    title: 'A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit',
    short: 'Dodge', added: '2026-12-29',
    ledger: { technique: 'points that hit, lives, a shaking camera, restart', ground: 'lavender', composition: 'a runner on a floor under falling blocks', motion: 'falling points and a spring', input: 'keys, a game pad or touch' },
    // The game round (29 Dec 2026, plan/game-round-29-dec-2026.md) as a dodge game:
    //   Controls        the runner, from the side (keys, a game pad, a drag on a phone)
    //   Point Hits      the blocks that hit the runner die there; every hit takes a life (a Counter from 3 down)
    //   the Director    play > over when the lives are gone; the seconds of play are the score, "best" (keep) stays
    //   the camera      an Envelope on the hit shakes the whole picture (a Transform), a thud sounds (Play Sound)
    graph: {
      format: 2, detail: 'fine', ground: '#ece2eb',
      vars: [{ name: 'best', v: 0, keep: true }],
      nodes: {
        ct: { type: 'controls', x: 40, y: 60, name: 'the runner', params: { as: 'side', startx: 50, starty: 86, floor: 86, speed: 55, jump: 120 } },
        me: { type: 'shape', x: 300, y: 60, ports: ['x', 'y'], name: 'the runner', params: { shape: 'box', width: 4, height: 7, round: 0.3, fieldat: 'each' } },
        top: { type: 'shape', x: 40, y: 300, name: 'where blocks are born', params: { shape: 'box', y: 2, width: 96, height: 3 } },
        sc: { type: 'scatter', x: 300, y: 300, params: { count: 400, size: 14, colour: ORANGE } },
        pb: { type: 'pointsbegin', x: 560, y: 300, block: 'pe', name: 'the blocks', params: { number: 'of its own', count: 48, birth: 'rate', rate: 2.5, life: 4, speed: 380, direction: 90, cone: 4 } },
        cv: { type: 'canvas', x: 40, y: 1740, name: 'the size of the screen' },
        sp: { type: 'math', x: 300, y: 1740, name: 'the whole height in 3 s', params: { op: 'expression', expr: 'a * 0.34' } },
        np: { type: 'math', x: 1600, y: 540, name: 'in play', params: { op: 'expression', expr: '1 - a' } },
        hp: { type: 'event', x: 1860, y: 540, name: 'a hit while it plays', params: { mode: 'gate' } },
        hits: { type: 'pointhits', x: 820, y: 300, name: 'hit', params: { then: 'die' } },
        pe: { type: 'pointsend', x: 1080, y: 300, params: { fade: 0, drag: 0 } },
        rp: { type: 'renderpoints', x: 1340, y: 300, params: { shape: 'square' } },
        lives: { type: 'counter', x: 1080, y: 540, name: 'lives', params: { start: 3, add: -1, min: 0, max: 3, end: 'stop' } },
        dr: { type: 'director', x: 1340, y: 540, name: 'the round', params: { states: 'play, over', cues: 'play > over when b < 0.5' } },
        sec: { type: 'math', x: 820, y: 780, name: 'a tick a second while it plays', params: { op: 'expression', expr: 'step(0.5, fract(t)) * (1 - a)' } },
        secs: { type: 'counter', x: 1080, y: 780, name: 'seconds', params: { mode: 'level', end: 'free', max: 9999 } },
        thud: { type: 'playsound', x: 1080, y: 1020, name: 'a thud per hit', params: { sound: 'thud', vary: 2 } },
        ck: { type: 'pointer', x: 40, y: 1020, name: 'a click' },
        en: { type: 'key', x: 40, y: 1500, params: { key: 'enter' } },
        ev: { type: 'event', x: 300, y: 1020, name: 'only at the end', params: { mode: 'gate' } },
        rs: { type: 'restart', x: 560, y: 1020, name: 'play again' },
        pg: { type: 'pagein', x: 300, y: 1260, name: 'reads the best', params: { name: 'best' } },
        hi: { type: 'math', x: 560, y: 1260, name: 'the best of this round', params: { op: 'max' } },
        eb: { type: 'eventout', x: 820, y: 1260, name: 'sets the best at the end', params: { name: 'best', mode: 'level' } },
        kick: { type: 'envelope', x: 1340, y: 780, name: 'how hard it shakes', params: { attack: 0, release: 0.35 } },
        sx: { type: 'math', x: 1600, y: 780, name: 'shake', params: { op: 'expression', expr: 'a * 2.5 * sin(t * 71)' } },
        sy: { type: 'math', x: 1600, y: 940, name: 'shake', params: { op: 'expression', expr: 'a * 2.5 * sin(t * 53 + 1)' } },
        tab: { type: 'table', x: 1600, y: 1100, name: 'what to say in each state', params: { rows: 'line\nDODGE: ARROWS OR A AND D · SPACE JUMPS\nHIT. CLICK OR ENTER TO PLAY AGAIN' } },
        fl: { type: 'shape', x: 560, y: 60, name: 'the floor', params: { shape: 'box', y: 95, width: 220, height: 12 } },
        cg: { type: 'colour', x: 1600, y: 40, params: { colour: LAV } }, cf: { type: 'colour', x: 1600, y: 200, params: { colour: NIGHT } }, cm: { type: 'colour', x: 1600, y: 360, params: { colour: INK } },
        m1: { type: 'blend', x: 1860, y: 100, params: { mode: 'mix' } }, m2: { type: 'blend', x: 2120, y: 100, params: { mode: 'mix' } },
        b0: { type: 'blend', x: 2380, y: 100 },
        cam: { type: 'transform', x: 2640, y: 100, name: 'the shaking camera', params: { scale: 1.04 } },
        score: { type: 'text', x: 2640, y: 300, name: 'the score', params: { text: '{a} S', font: HOUSE_FONT, size: 8, weight: 800, y: 12, width: 40, colour: NIGHT } },
        info: { type: 'text', x: 2640, y: 460, name: 'lives and best', params: { text: 'LIVES {a} · BEST {best} S', font: HOUSE_FONT, size: 2.6, weight: 700, y: 21, width: 60, colour: NIGHT } },
        msg: { type: 'text', x: 2640, y: 620, name: 'what to do', params: { text: '{line}', rows: 'one', font: HOUSE_FONT, size: 2.8, weight: 800, y: 33, width: 90, colour: NIGHT } },
        b1: { type: 'blend', x: 2900, y: 100 }, b2: { type: 'blend', x: 3160, y: 100 }, b3: { type: 'blend', x: 3420, y: 100 },
        ou: { type: 'output', x: 3680, y: 100, params: { denoise: 'on' } },
      },
      wires: [w('ct', 'x', 'me', 'p:x'), w('ct', 'y', 'me', 'p:y'),
        w('top', 'out', 'sc', 'mask'), w('sc', 'out', 'pb', 'source'), w('pb', 'out', 'hits', 'points'), w('me', 'distance', 'hits', 'distance'), w('cv', 'height', 'sp', 'a'), w('sp', 'out', 'pb', 'p:speed'), w('hits', 'out', 'pe', 'points'), w('pe', 'out', 'rp', 'points'),
        w('hits', 'hit', 'lives', 'event'), w('lives', 'out', 'dr', 'b'), w('hits', 'hit', 'hp', 'a'), w('dr', 'state', 'np', 'a'), w('np', 'out', 'hp', 'open'), w('hp', 'age', 'thud', 'source'), w('hp', 'age', 'kick', 'age'),
        w('dr', 'on1', 'sec', 'a'), w('sec', 'out', 'secs', 'event'),
        w('ck', 'click', 'ev', 'a'), w('en', 'age', 'ev', 'b'), w('dr', 'on1', 'ev', 'open'), w('ev', 'age', 'rs', 'source'),
        w('dr', 'state', 'eb', 'source'), w('pg', 'out', 'hi', 'a'), w('secs', 'out', 'hi', 'b'), w('hi', 'out', 'eb', 'value'),
        w('kick', 'out', 'sx', 'a'), w('kick', 'out', 'sy', 'a'), w('sx', 'out', 'cam', 'p:x'), w('sy', 'out', 'cam', 'p:y'),
        w('cg', 'out', 'm1', 'a'), w('cf', 'out', 'm1', 'b'), w('fl', 'out', 'm1', 'mask'), w('m1', 'out', 'm2', 'a'), w('cm', 'out', 'm2', 'b'), w('me', 'out', 'm2', 'mask'),
        w('m2', 'out', 'b0', 'a'), w('rp', 'out', 'b0', 'b'), w('b0', 'out', 'cam', 'source'),
        w('secs', 'out', 'score', 'a'), w('lives', 'out', 'info', 'a'), w('tab', 'points', 'msg', 'data'), w('dr', 'state', 'msg', 'p:row'),
        w('cam', 'out', 'b1', 'a'), w('score', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('info', 'out', 'b2', 'b'), w('b2', 'out', 'b3', 'a'), w('msg', 'out', 'b3', 'b'), w('b3', 'out', 'ou', 'source')],
    },
    tips: [
      { at: 'ct', text: 'Controls steers the runner: the arrows or A and D run, space jumps; a game pad steers too, and a drag on a phone. Switch on Play (M) and click the canvas, so the keys reach it.' },
      { at: 'hits', text: 'Point Hits: a block that touches the runner dies there, and "hit" fires. The Counter of lives takes one off at every hit; with none left the Director says over.' },
      { at: 'kick', text: 'The shaking camera: the Envelope is how hard, the two sines how fast; the Transform moves the whole picture by it, a little zoomed in so its edges stay out of view.' },
      { at: 'rs', text: 'Restart: a click or Enter once it is over starts everything again; the value "best" (keep) stays.' },
    ],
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
  chips: {
    title: 'A button as a comp: one Chip, three times, each with its own label and its own state, and a title that hears them',
    short: 'Chips', added: '2026-12-29',
    ledger: { technique: 'component as a comp', ground: 'ink', composition: 'a row of three', motion: 'spring', input: 'hover and click' },
    // A component is a comp (CONCEPT.md, "Scene logic is four parts"). The comp Chip is one button: a Button feels, a
    // Director decides (idle, hover, on), a Follow springs and the Shape and the Colour have a look per state. Its label is
    // a text it puts outside, and its Event Out "picked" is an output of every Comp node that shows it. The main comp shows
    // it three times: each Comp node has its own label, and its slider "state" puts one of them in "on" from the start.
    // The title follows the Director of the main comp, linked by name, on a spring. The labels are real HTML text over
    // each instance (instances.js), and they follow the Director of their own Chip on a spring as well.
    graph: {
      format: 2, ground: '#08090b',
      nodes: {
        la: { type: 'layout', x: 40, y: 40, params: { rows: 'column\n  head 1.2\n  row 1\n    one\n    two\n    three\n  foot 0.6', gap: 2, pad: 6 } },
        k1: { type: 'comp', x: 40, y: 260, name: 'Small', params: { comp: 'Chip', in: 'one', v_label: 'SMALL' } },
        k2: { type: 'comp', x: 40, y: 420, name: 'Medium', params: { comp: 'Chip', in: 'two', v_label: 'MEDIUM', state: 2 } },
        k3: { type: 'comp', x: 40, y: 580, name: 'Large', params: { comp: 'Chip', in: 'three', v_label: 'LARGE' } },
        d: { type: 'director', x: 340, y: 260, params: { states: 'wait, picked', cues: 'wait > picked on a\nwait > picked on b\nwait > picked on c\npicked > wait after 2.5' } },
        ti: { type: 'text', x: 600, y: 260, name: 'title', ports: ['state'], params: { text: 'PICK A SIZE', in: 'head', fit: 'box', width: 100, height: 70, x: 50, y: 60, align: 'center', font: HOUSE_FONT, weight: 900, stretch: 'expanded', tracking: -0.02, colour: LAV, state: 0, stateglide: 'spring' },
          states: [{ name: 'wait', params: { colour: LAV, height: 70 } }, { name: 'picked', params: { colour: LIME, height: 90 } }] },
        bg: { type: 'colour', x: 340, y: 520, params: { colour: INK } },
        b1: { type: 'blend', x: 860, y: 260 }, b2: { type: 'blend', x: 1100, y: 260 }, b3: { type: 'blend', x: 1340, y: 260 }, b4: { type: 'blend', x: 1580, y: 260 },
        ou: { type: 'output', x: 1820, y: 260 },
      },
      wires: [w('k1', 'e_picked', 'd', 'a'), w('k2', 'e_picked', 'd', 'b'), w('k3', 'e_picked', 'd', 'c'), w('d', 'state', 'ti', 'p:state'),
        w('bg', 'out', 'b1', 'a'), w('k1', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('k2', 'out', 'b2', 'b'), w('b2', 'out', 'b3', 'a'), w('k3', 'out', 'b3', 'b'),
        w('b3', 'out', 'b4', 'a'), w('ti', 'out', 'b4', 'b'), w('b4', 'out', 'ou', 'source')],
    },
    comps: [{ id: 'ch', name: 'Chip', graph: { format: 2, detail: 'fine', nodes: {
      in: { type: 'subin', x: 40, y: 40, ports: [], knobs: [], refs: [{ name: 'label', node: 'tx', param: 'text' }] },
      hit: { type: 'shape', x: 40, y: 200, name: 'where it feels', params: { shape: 'box', width: 150, height: 72, round: 0.5 } },
      bt: { type: 'button', x: 300, y: 200, params: { mode: 'plain' } },
      d: { type: 'director', x: 560, y: 200, params: { states: 'idle, hover, on', cues: 'idle > hover when b > 0.5\nhover > idle when b < 0.5\nidle > on on a\nhover > on on a\non > hover on a' } },
      eo: { type: 'eventout', x: 560, y: 440, params: { name: 'picked' } },
      sp: { type: 'follow', version: 2, x: 820, y: 200, params: { mode: 'spring', time: 0.4, bounce: 0.5 } },
      sh: { type: 'shape', x: 1080, y: 200, ports: ['state'], params: { shape: 'box', state: 0 },
        states: [{ name: 'idle', params: { width: 136, height: 58, round: 0.5 } }, { name: 'hover', params: { width: 148, height: 70, round: 0.5 } }, { name: 'on', params: { width: 148, height: 70, round: 0.18 } }] },
      co: { type: 'colour', x: 1080, y: 440, ports: ['state'], params: { state: 0 },
        states: [{ name: 'idle', params: { colour: LAV } }, { name: 'hover', params: { colour: LIME } }, { name: 'on', params: { colour: LIME } }] },
      gr: { type: 'colour', x: 1080, y: 620, params: { colour: INK } },
      tx: { type: 'text', x: 1340, y: 440, name: 'label', ports: ['state'], params: { text: 'CHIP', fit: 'box', width: 56, height: 26, x: 50, y: 50, align: 'center', font: HOUSE_FONT, weight: 800, stretch: 'expanded', colour: INK, state: 0, stateglide: 'spring' },
        states: [{ name: 'idle', params: { width: 56, height: 26 } }, { name: 'hover', params: { width: 62, height: 30 } }, { name: 'on', params: { width: 62, height: 30 } }] },
      mx: { type: 'mix', x: 1340, y: 200 }, m2: { type: 'mix', x: 1600, y: 200 }, o: { type: 'output', x: 1860, y: 200 } },
    wires: [w('hit', 'out', 'bt', 'area'), w('bt', 'click', 'd', 'a'), w('bt', 'hover', 'd', 'b'), w('bt', 'click', 'eo', 'source'), w('d', 'state', 'sp', 'source'), w('d', 'state', 'tx', 'p:state'),
      w('sp', 'out', 'sh', 'p:state'), w('sp', 'out', 'co', 'p:state'), w('gr', 'out', 'mx', 'a'), w('co', 'out', 'mx', 'b'), w('sh', 'out', 'mx', 'by'),
      w('mx', 'out', 'm2', 'a'), w('gr', 'out', 'm2', 'b'), w('tx', 'out', 'm2', 'by'), w('m2', 'out', 'o', 'source')] } }],
    tips: [
      { at: 'k2', text: 'Open it to see the Chip: one button, three times. "label" is its own on every Comp node, and the slider "state" puts this one in "on" from the start.' },
      { at: 'd', text: 'The Event Out "picked" of each Chip is an output of its Comp node: a click on any of them goes to "picked".' },
      { at: 'ti', text: 'Its states are named after those of the Director: wired into "state", it follows it by name, on a spring.' },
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
    { at: 'd', text: 'Select the Draw and draw on the canvas: a click adds a sharp point, a drag a smooth one, Shift + click begins a new line.' },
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

// Links on "nearest" with "live" on (graph/links.js): a plexus. Points drift on a slow curl and come in again at the other
// edge; in every step each finds its three nearest within reach again, so links come and go as they move. One Link Lines
// draws the links, fainter and thinner as they grow longer; a second one on "triangles" fills the faces between three
// points that are linked to each other, faint, for a Render Sheet that is added over the lines. Move the mouse through it:
// the points are pushed the way it goes.
EXAMPLES.plexus = {
  title: 'Plexus: drifting points, linked to their nearest as they move, with faint triangles; move the mouse through it',
  short: 'Plexus', added: '2026-12-27',
  ledger: { technique: 'live links between moving points', ground: 'dark', composition: 'all over', motion: 'drift', input: 'pointer' },
  wall: { at: 6 },
  graph: { format: 2, detail: 'fine', ground: '#08090b',
    nodes: {
      pa: { type: 'pattern', x: 40, y: 40, params: { pattern: 'random', count: 360, width: 190, height: 110, size: 3.5, colour: LIME } },
      b: { type: 'pointsbegin', block: 'e', x: 300, y: 40, params: { number: 'as source', life: 0, stagger: 0 } },
      po: { type: 'pointer', x: 300, y: 240 },
      f: { type: 'pointforce', x: 560, y: 40, params: { y: 0, strength: 2, most: 2500, noise: 'curl', push: 60, nscale: 420, nspeed: 0.04 } },
      k: { type: 'pointcollide', x: 820, y: 40, params: { edges: 'wrap' } },
      e: { type: 'pointsend', block: 'e', x: 1080, y: 40, params: { drag: 0.8, fade: 0 } },
      ln: { type: 'links', x: 1340, y: 240, params: { join: 'nearest', nearest: '3', reach: 150, live: 'on' } },
      ll: { type: 'linklines', x: 1600, y: 40, params: { shape: 'straight', segments: '4', width: 1.4, fade: 'on', far: 150, whole: 0.3, thin: 0.6 } },
      tr: { type: 'linklines', x: 1600, y: 240, params: { draw: 'triangles', fill: 0.16, fade: 'on', far: 150, whole: 0.2 } },
      rl: { type: 'renderlines', x: 1860, y: 40, params: { width: 1, grid: 'picture' } },
      rs: { type: 'rendersheet', x: 1860, y: 240 },
      rp: { type: 'renderpoints', x: 1860, y: 440, params: { shape: 'disc', blend: 'add', grid: 'picture' } },
      g: { type: 'colour', x: 1860, y: 640, name: 'ground', params: { colour: INK } },
      b0: { type: 'blend', x: 2120, y: 340, params: { mode: 'add' } },
      b1: { type: 'blend', x: 2120, y: 140, params: { mode: 'add' } },
      b2: { type: 'blend', x: 2380, y: 240, params: { mode: 'add' } },
      o: { type: 'output', x: 2640, y: 240 },
    },
    wires: [w('pa', 'out', 'b', 'source'), w('b', 'out', 'f', 'points'), w('po', 'motion', 'f', 'force'), w('f', 'out', 'k', 'points'), w('k', 'out', 'e', 'points'),
      w('e', 'out', 'ln', 'points'), w('e', 'out', 'll', 'points'), w('ln', 'out', 'll', 'links'), w('e', 'out', 'tr', 'points'), w('ln', 'out', 'tr', 'links'),
      w('ll', 'out', 'rl', 'points'), w('tr', 'out', 'rs', 'points'), w('e', 'out', 'rp', 'points'),
      w('g', 'out', 'b0', 'a'), w('rs', 'out', 'b0', 'b'), w('b0', 'out', 'b1', 'a'), w('rl', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('rp', 'out', 'b2', 'b'), w('b2', 'out', 'o', 'source')] },
  tips: [
    { at: 'ln', text: 'Links on "nearest" with "live" on finds the three nearest points again in every step, within "reach": links come and go as the points drift. A pair is joined once.' },
    { at: 'll', text: 'Link Lines with "fade" on: a link is whole up to "whole" of "far" and gone at "far". Set "far" to the reach of the Links, so a link fades out before it breaks.' },
    { at: 'tr', text: 'The same links on "triangles": a face wherever three points are linked to each other, in their colour times "fill", fading by its longest side. A Render Sheet draws them, added to the ground and the lines.' },
    { at: 'f', text: 'The pointer "motion" pushes the points the way the mouse goes; a slow curl keeps them drifting, and Point Collide on "wrap" brings them in again at the other edge.' },
  ],
};

// A Falloff "in space" (adjust.js, place3 in compile.js): a sphere that stands in depth. The points of a cloud read it
// where they are, x, y and z, so the ball of light that passes through the cloud from the back to the front lights only
// the points it is near, also those that lie behind each other on the screen. Turn the camera (Alt + drag in the picture)
// and the ball stays where it is in space; select the Falloff for its arrows.
EXAMPLES.lightthrough = {
  title: 'Light through a cloud: a sphere falloff in space passes through points from back to front',
  short: 'Light through', added: '2026-12-27',
  ledger: { technique: 'falloff in space on points', ground: 'dark', composition: 'cloud in the middle', motion: 'a ball that passes', input: 'camera' },
  wall: { at: 4 },
  graph: { format: 2, detail: 'fine', ground: '#08090b',
    nodes: {
      pa: { type: 'pattern', x: 40, y: 40, params: { pattern: 'random 3d', count: 2400, x: 50, y: 50, width: 120, height: 70, depth: 90, size: 1.6, colour: [0.42, 0.43, 0.5], seed: 3 } },
      lz: { type: 'lfo', x: 40, y: 300, params: { shape: 'sine', speed: 0.11, min: -55, max: 55 } },
      lx: { type: 'lfo', x: 40, y: 460, params: { shape: 'sine', speed: 0.07, min: 30, max: 70 } },
      fo: { type: 'falloff', x: 300, y: 300, ports: ['z', 'x'], params: { in: 'space', solid: 'sphere', width: 16, height: 16, depth: 16, reach: 120, ease: 'smooth' } },
      st: { type: 'pointstyle', x: 560, y: 40, params: { size: 3.2, tint: 1, colour: LIME } },
      cv: { type: 'cameraview', x: 560, y: 300, params: { turn: 32, tilt: -14, distance: 260, zoom: 1.2, fog: 0 } },
      rp: { type: 'renderpoints', x: 820, y: 40, params: { shape: 'disc', blend: 'add', grid: 'picture' } },
      o: { type: 'output', x: 1080, y: 40 },
    },
    wires: [w('pa', 'out', 'st', 'points'), w('lz', 'out', 'fo', 'p:z'), w('lx', 'out', 'fo', 'p:x'), w('fo', 'out', 'st', 'drive'), w('st', 'out', 'rp', 'points'), w('cv', 'out', 'rp', 'camera'), w('rp', 'out', 'o', 'source')] },
  tips: [
    { at: 'fo', text: 'A Falloff with "in" on space: a sphere with a middle in depth ("z"). The points read it at their own x, y and z, so only the points near the ball light up, not all that lie in front of it on the screen.' },
    { at: 'lz', text: 'An LFO moves the ball from the back of the cloud to the front and back again ("z", in % of the canvas height); a slower one moves it across.' },
    { at: 'st', text: 'The Point Style reads the Falloff in "drive": near the ball the points grow and turn lime.' },
  ],
};

// A Falloff "in space" on a lit 3D surface (shade.js hands the place of each pixel of a surface over, in space): a
// sphere slides through extruded letters, and only where a letter lies inside it does its Surface turn lime and glossy.
// Turn the camera (Alt + drag) and the sphere stays where it is in space: the lime follows the letters, not the screen.
EXAMPLES.insidesphere = {
  title: 'Inside the sphere: a Falloff in space colours lit 3D letters only where they lie inside it',
  short: 'Inside the sphere', added: '2026-12-27',
  ledger: { technique: 'falloff in space on a surface', ground: 'dark', composition: 'word in the middle', motion: 'a ball that passes', input: 'camera' },
  wall: { at: 4 },
  graph: { format: 2, detail: 'fine', ground: '#08090b',
    nodes: {
      tx: { type: 'text', x: 40, y: 40, params: { text: 'INSIDE', size: 30, weight: 900, font: 'Anybody, system-ui, sans-serif', colour: INK } },
      ex: { type: 'extrude', x: 300, y: 40, params: { depth: 14, round: 1, grid: 'fine', edge: 'smooth', x: 50, y: 50, colour: [0.07, 0.075, 0.08], turn: 0, tilt: 0, roll: 0, scale: 1 } },
      cv: { type: 'cameraview', x: 300, y: 360, params: { turn: 24, tilt: -12, distance: 230, fog: 0 } },
      vs: { type: 'volumesurface', x: 560, y: 40, params: { steps: '128', grid: 'fine', grain: 'blue', rays: 'exact', stop: 'skin' } },
      lx: { type: 'lfo', x: 40, y: 560, params: { shape: 'sine', speed: 0.09, min: 22, max: 78 } },
      fo: { type: 'falloff', x: 300, y: 560, ports: ['x'], params: { in: 'space', solid: 'sphere', width: 22, height: 22, depth: 22, reach: 30, ease: 'smooth' } },
      ra: { type: 'ramp', x: 560, y: 560, params: { low: [0.07, 0.075, 0.08], high: LIME } },
      su: { type: 'surface', x: 820, y: 40, params: { gloss: 1.4, rough: 0.2, fresnel: 0.8 } },
      li: { type: 'lightsrc', x: 820, y: 360, params: { x: 30, y: 15, height: 80, radius: 160, colour: [1, 1, 1], intensity: 1.6, softness: 0.3 } },
      sh: { type: 'shade', x: 1080, y: 40, params: { tone: 'film', gloss: 0.4, rough: 0.5, environment: [0.12, 0.13, 0.14], ambient: 0.3, matte: 1, denoise: 1, glass: 'real', glassShadow: 'clear', edges: 'smooth', softShadows: 'whole lamp', softOnWeb: 'on' } },
      o: { type: 'output', x: 1340, y: 40 },
    },
    wires: [w('tx', 'out', 'ex', 'distance'), w('ex', 'out', 'vs', 'volume'), w('cv', 'out', 'vs', 'camera'), w('lx', 'out', 'fo', 'p:x'), w('fo', 'out', 'ra', 'source'),
      w('vs', 'surface', 'su', 'surface'), w('ra', 'out', 'su', 'source'), w('su', 'surface', 'sh', 'surface'), w('ex', 'out', 'sh', 'world'), w('li', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')] },
  tips: [
    { at: 'fo', text: 'A Falloff with "in" on space: a sphere that stands in space. The Shade asks it at the place in space of every pixel of the letters, so only the parts of the letters inside the sphere get 1.' },
    { at: 'su', text: 'The Surface takes its colours from a Ramp of the Falloff, ink to lime, and gives the letters a glossy look: inside the sphere they are lime.' },
    { at: 'lx', text: 'An LFO slides the sphere through the word. Turn the camera with Alt + drag: the lime stays on the same letters.' },
  ],
};

// Sliders that take a field per pixel (perPixel in compile.js, "fieldat"): one Falloff that follows the mouse goes into
// the "amount" of a Warp, the "radius" of a Blur and the "exposure" of a Glow. Each reads it at every pixel, so the
// letters only wobble, soften and glow near the mouse. The word on the port says "per pixel"; click it for one number.
EXAMPLES.nearthemouse = {
  title: 'Near the mouse: one Falloff read per pixel by a Warp, a Blur and a Glow',
  short: 'Per pixel', added: '2026-12-27',
  ledger: { technique: 'a field in sliders per pixel', ground: 'dark', composition: 'word in the middle', motion: 'wobble', input: 'pointer' },
  wall: { at: 3 },
  graph: { format: 2, detail: 'fine', ground: '#08090b',
    nodes: {
      tx: { type: 'text', x: 40, y: 40, params: { text: 'NEAR', size: 30, weight: 900, font: 'Anybody, system-ui, sans-serif', colour: LIME } },
      po: { type: 'pointer', x: 40, y: 300 },
      fo: { type: 'falloff', x: 300, y: 300, params: { width: 6, height: 6, reach: 260, ease: 'smooth' } },
      no: { type: 'noise', x: 300, y: 520, params: { basis: 'simplex', scale: 160, speed: 0.6 } },
      wa: { type: 'warp', x: 560, y: 40, ports: ['amount'], params: { fieldat: 'each' } },
      bl: { type: 'blur', x: 820, y: 40, ports: ['radius'], params: { fieldat: 'each', grid: 'auto' } },
      ra: { type: 'ramp', x: 1080, y: 40, params: { low: INK, high: LIME } },
      gl: { type: 'glow', x: 1340, y: 40, ports: ['exposure'], params: { fieldat: 'each', radius: 140, threshold: 0.5 } },
      o: { type: 'output', x: 1600, y: 40 },
    },
    wires: [w('po', 'pos', 'fo', 'pos'), w('tx', 'out', 'wa', 'source'), w('no', 'flow', 'wa', 'by'), { ...w('fo', 'out', 'wa', 'p:amount'), range: [0, 36] },
      w('wa', 'out', 'bl', 'source'), { ...w('fo', 'out', 'bl', 'p:radius'), range: [0, 14] }, w('bl', 'out', 'ra', 'source'), w('ra', 'out', 'gl', 'source'), { ...w('fo', 'out', 'gl', 'p:exposure'), range: [0, 1.4] }, w('gl', 'out', 'o', 'source')] },
  tips: [
    { at: 'fo', text: 'One Falloff on the Pointer: 1 near the mouse, 0 far away. It goes into three sliders, each with a range on its wire (what 0 and 1 become).' },
    { at: 'wa', text: '"amount", "radius" and "exposure" take a field per pixel: the word "per pixel" on their port. Click it and the slider takes one number, the one at the middle of the canvas, as other sliders do.' },
  ],
};

// Stones that come up through sand (Height Blend): the Blend on "height" lays the stones where they stand higher than the
// sand, and its output "which" lays their colours the same way. Height to Normal gives of that height the rims that
// catch the light ("edges") and the low places between the stones where dirt stays ("cavities").
EXAMPLES.stonesinsand = {
  title: 'Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them',
  short: 'Stones in sand', added: '2026-12-27',
  ledger: { technique: 'height blend, curvature and cavity of a height', ground: 'sand', composition: 'all over', motion: 'still', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      sand: { type: 'noise', version: 2, x: 40, y: 40, params: { basis: 'simplex', scale: 26, detail: 0.6, speed: 0 } },
      sq: { type: 'remap', x: 300, y: 40, params: { toLow: 0.25, toHigh: 0.55 } },
      rock: { type: 'cellular', x: 40, y: 220, params: { scale: 150, type: 'F1', jitter: 0.9 } },
      iv: { type: 'invert', x: 300, y: 220 },
      hb: { type: 'blend', x: 560, y: 120, params: { mode: 'height', offset: -0.25, contrast: 0.85 } },
      cs: { type: 'colour', x: 560, y: 320, params: { colour: [0.86, 0.78, 0.62] } },
      cr: { type: 'colour', x: 560, y: 420, params: { colour: [0.42, 0.44, 0.5] } },
      cm: { type: 'blend', x: 820, y: 320, params: { mode: 'mix' } },
      kc: { type: 'cache', x: 820, y: 40 },
      hn: { type: 'heighttonormal', x: 1080, y: 40, params: { relief: 40, width: 5, around: 24 } },
      lt: { type: 'colour', x: 1080, y: 420, params: { colour: LAV } },
      rim: { type: 'blend', x: 1080, y: 220, params: { mode: 'screen', amount: 0.6 } },
      dk: { type: 'colour', x: 1340, y: 420, params: { colour: [0.2, 0.14, 0.1] } },
      dirt: { type: 'blend', x: 1340, y: 220, params: { mode: 'multiply', amount: 0.7 } },
      out: { type: 'output', x: 1600, y: 220 },
    },
    wires: [
      w('rock', 'out', 'iv', 'source'), w('sand', 'out', 'sq', 'source'), w('sq', 'out', 'hb', 'a'), w('iv', 'out', 'hb', 'b'),
      w('cs', 'out', 'cm', 'a'), w('cr', 'out', 'cm', 'b'), w('hb', 'which', 'cm', 'mask'),
      w('hb', 'out', 'kc', 'source'), w('kc', 'out', 'hn', 'height'), w('cm', 'out', 'rim', 'a'), w('lt', 'out', 'rim', 'b'), w('hn', 'edges', 'rim', 'mask'),
      w('rim', 'out', 'dirt', 'a'), w('dk', 'out', 'dirt', 'b'), w('hn', 'cavities', 'dirt', 'mask'), w('dirt', 'out', 'out', 'source'),
    ],
  },
  tips: [
    { at: 'hb', text: '"height" compares a and b: where the stones stand above the sand they come through. "offset" lifts them, "contrast" makes the border hard.' },
    { at: 'cm', text: '"which" of the first Blend says where the stones lie: this Blend lays their colour there, so colour and height agree.' },
    { at: 'hn', text: '"edges" is where the relief bends out, "cavities" where it lies low between higher ground: masks for wear and dirt.' },
  ],
};

// Embossed letters that are worn: the text, softened, is a height. Height to Normal finds its rims ("edges") and the
// ground at the foot of every letter ("cavities"). Each mask is broken up by grain and cut hard by a Levels, so the
// paint chips off the rims in flakes and dust lies in the corners in specks, not in a smooth gradient. The dust also
// follows a large slow noise and the height moved up, so it drifts thick above some letters and is nearly gone elsewhere. Light Cast
// lights the height at the end, so the letters stand up from the plate.
EXAMPLES.worntype = {
  title: 'Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text',
  short: 'Worn type', added: '2026-12-27',
  ledger: { technique: 'curvature and cavity of a height, broken by grain', ground: 'lavender', composition: 'one word', motion: 'still', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      t: { type: 'text', version: 2, x: 40, y: 80, params: { text: 'WORN', size: 30, weight: 900, font: HOUSE_FONT, colour: INK, letters: 'never' } },
      bl: { type: 'blur', x: 300, y: 80, params: { radius: 4, grid: 'auto', fieldat: 'each' } },
      hn: { type: 'heighttonormal', x: 560, y: 80, params: { relief: 60, width: 5, edge: 1, around: 28, cavity: 1.5 } },
      gr: { type: 'noise', version: 2, x: 560, y: 300, params: { basis: 'simplex', scale: 4, detail: 0.7, layers: '4', speed: 0, seed: 3, contrast: 3 } },
      fl: { type: 'noise', version: 2, x: 560, y: 420, params: { basis: 'perlin', scale: 34, detail: 0.6, speed: 0, seed: 11, contrast: 2 } },
      em: { type: 'math', x: 820, y: 80, params: { op: 'expression', expr: 'min(a, 1.0) - (1 - b) * 0.8 - (1 - c) * 0.9' } },
      ec: { type: 'remap', x: 1080, y: 80, params: { as: 'levels', low: 0.12, high: 0.2 } },
      up: { type: 'transform', x: 300, y: 200, params: { y: -2 } },
      dr: { type: 'noise', version: 2, x: 560, y: 200, params: { basis: 'perlin', scale: 260, detail: 0.5, speed: 0, seed: 7, contrast: 2.5 } },
      dm: { type: 'math', x: 820, y: 200, params: { op: 'expression', expr: 'min(a, 1.0) * min(a, 1.0) * (0.15 + 0.85 * d) * (0.05 + 4.0 * c * c) - (1 - b) * 0.5' } },
      dc: { type: 'remap', x: 1080, y: 200, params: { as: 'levels', low: 0.05, high: 0.3 } },
      va: { type: 'noise', version: 2, x: 40, y: 400, params: { basis: 'value', scale: 90, detail: 0.5, speed: 0, seed: 5 } },
      pg: { type: 'ramp', x: 300, y: 340, params: { low: [0.86, 0.82, 0.86], high: LAV } },
      pi: { type: 'ramp', x: 300, y: 460, params: { low: [0.15, 0.25, 0.78], high: BLUE } },
      cm: { type: 'blend', x: 560, y: 560, params: { mode: 'mix' } },
      ch: { type: 'colour', x: 820, y: 640, params: { colour: [0.96, 0.95, 0.97] } },
      chip: { type: 'blend', x: 1080, y: 560, params: { mode: 'mix' } },
      du: { type: 'colour', x: 1080, y: 680, params: { colour: [0.35, 0.31, 0.27] } },
      dust: { type: 'blend', x: 1340, y: 560, params: { mode: 'mix', amount: 0.9 } },
      lc: { type: 'lightcast', x: 1600, y: 300, params: { depth: 1.2, bump: 1, elevation: 40, shadow: 0.45, sky: 0.4, tint: [0.95, 0.93, 1], occlusion: 0.25, specular: 0.15, rough: 0.5, grid: 'fine', tone: 'film', intensity: 1.6 } },
      out: { type: 'output', x: 1860, y: 300 },
    },
    wires: [
      w('t', 'out', 'bl', 'source'), w('bl', 'out', 'hn', 'height'),
      w('hn', 'edges', 'em', 'a'), w('gr', 'out', 'em', 'b'), w('fl', 'out', 'em', 'c'), w('em', 'out', 'ec', 'source'),
      w('hn', 'cavities', 'dm', 'a'), w('gr', 'out', 'dm', 'b'), w('dr', 'out', 'dm', 'c'), w('bl', 'out', 'up', 'source'), w('up', 'out', 'dm', 'd'), w('dm', 'out', 'dc', 'source'),
      w('va', 'out', 'pg', 'source'), w('va', 'out', 'pi', 'source'), w('pg', 'out', 'cm', 'a'), w('pi', 'out', 'cm', 'b'), w('t', 'out', 'cm', 'mask'),
      w('cm', 'out', 'chip', 'a'), w('ch', 'out', 'chip', 'b'), w('ec', 'out', 'chip', 'mask'),
      w('chip', 'out', 'dust', 'a'), w('du', 'out', 'dust', 'b'), w('dc', 'out', 'dust', 'mask'),
      w('dust', 'out', 'lc', 'source'), w('bl', 'out', 'lc', 'height'), w('lc', 'out', 'out', 'source'),
    ],
  },
  tips: [
    { at: 'hn', text: '"edges": the rims of the letters, where paint wears off first. "cavities": their feet, where dust stays. "width" and "around" say how far each reaches.' },
    { at: 'em', text: 'The rim times grain and large flakes: the wear is not even along the rim. The Levels after it cuts that hard, "low" and "high" close together, so it chips.' },
    { at: 'dm', text: 'The dust is the cavity times a large slow noise (drifts here, almost nothing there) and times the height moved up a little by the Transform: dust settles on top of the letters, not under them.' },
    { at: 'dc', text: 'The same Levels for the dust: more "low" is less dust, "high" further from "low" is softer specks.' },
    { at: 'lc', text: 'Light Cast lights the same height at the end, so the letters stand up from the plate and the dust lies below.' },
  ],
};

// A cellular F2 runs above 1 and would be white in large patches. A Remap on levels with "ends: auto" finds its darkest
// and its brightest by itself and stretches those to 0 and 1, whatever "scale" is.
EXAMPLES.autolevels = {
  title: 'Auto levels: a pattern that runs above 1, stretched to 0 and 1 by its own darkest and brightest',
  short: 'Auto levels', added: '2026-12-27',
  ledger: { technique: 'levels that find their own range', ground: 'ink', composition: 'all over', motion: 'drift', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      ce: { type: 'cellular', x: 40, y: 80, params: { type: 'F2', scale: 90, speed: 0.3 } },
      lv: { type: 'remap', x: 300, y: 80, params: { as: 'levels', ends: 'auto', gamma: 1.4 } },
      r: { type: 'ramp', x: 560, y: 80, params: { low: INK, high: LIME } },
      out: { type: 'output', x: 820, y: 80 },
    },
    wires: [w('ce', 'out', 'lv', 'source'), w('lv', 'out', 'r', 'source'), w('r', 'out', 'out', 'source')],
  },
  tips: [{ at: 'lv', text: '"ends: auto": the darkest of the pattern becomes 0 and the brightest 1, a step later. "low" and "high" cut into that range; try "ends: by hand" to see F2 go above 1.' }],
};

// The islands of a mask: a thresholded noise is cut into stones, and every stone gets a gradient of its own, each at
// its own angle, and a colour from a Ramp on its number (Flood Fill of Substance Designer).
EXAMPLES.floodstones = {
  title: 'Flood stones: the islands of a thresholded noise, each with a gradient and a colour of its own',
  short: 'Flood stones', added: '2026-12-28',
  ledger: { technique: 'islands of a mask, a value per island', ground: 'ink', composition: 'all over', motion: 'drift', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      n: { type: 'noise', version: 2, x: 40, y: 80, params: { basis: 'simplex', scale: 110, detail: 0.5, layers: '2', speed: 0.05, seed: 4 } },
      ff: { type: 'floodfill', x: 300, y: 80, params: { level: 0.6, vary: 1, angle: -60 } },
      r: { type: 'ramp', x: 560, y: 220, params: { low: [0.35, 0.33, 0.45], high: [1, 1, 1] } },
      c: { type: 'ramp', x: 560, y: 380, params: { low: BLUE, high: LILAC } },
      m: { type: 'blend', x: 820, y: 220, params: { mode: 'multiply' } },
      lv: { type: 'remap', x: 560, y: 560, params: { as: 'levels', low: 0.585, high: 0.615 } },
      g: { type: 'colour', x: 820, y: 20, params: { colour: INK } },
      cm: { type: 'blend', x: 1080, y: 120, params: { mode: 'mix' } },
      out: { type: 'output', x: 1340, y: 120 },
    },
    wires: [w('n', 'out', 'ff', 'source'), w('ff', 'gradient', 'r', 'source'), w('ff', 'id', 'c', 'source'), w('r', 'out', 'm', 'a'), w('c', 'out', 'm', 'b'),
      w('n', 'out', 'lv', 'source'), w('g', 'out', 'cm', 'a'), w('m', 'out', 'cm', 'b'), w('lv', 'out', 'cm', 'mask'), w('cm', 'out', 'out', 'source')],
  },
  tips: [
    { at: 'ff', text: 'Every patch of the noise above "level" is an island. "gradient" rises across each one, "vary" 1 turns it any way per island; "id" is a number per island.' },
    { at: 'c', text: 'A Ramp on the "id" gives each stone a colour from the ramp. "out" of the Flood Fill gives a random colour per island by itself.' },
    { at: 'lv', text: 'The same noise cut at the same level, a little soft: the mask that keeps the edges of the stones smooth, at any grid of the Flood Fill.' },
  ],
};

// A picture that does not tile, made to (Make It Tile of Substance Designer): the first Transform fades it into itself
// along its seams, the second one shrinks it with "edges: wrap", so it repeats three times across without a seam.
EXAMPLES.maketile = {
  title: 'Make it tile: a noise that does not repeat, faded into itself along its seams and laid three times across',
  short: 'Make it tile', added: '2026-12-28',
  ledger: { technique: 'a seamless tile from any picture', ground: 'lavender', composition: 'all over', motion: 'still', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      n: { type: 'noise', version: 2, x: 40, y: 80, params: { basis: 'perlin', type: 'ridged', scale: 220, detail: 0.6, layers: '5', speed: 0, seed: 9 } },
      s: { type: 'transform', x: 300, y: 80, params: { edges: 'seamless', seam: 0.25 } },
      t: { type: 'transform', x: 560, y: 80, params: { edges: 'wrap', scale: 0.34, x: 12 } },
      r: { type: 'ramp', x: 820, y: 80, params: { low: NIGHT, high: LAV } },
      out: { type: 'output', x: 1080, y: 80 },
    },
    wires: [w('n', 'out', 's', 'source'), w('s', 'out', 't', 'source'), w('t', 'out', 'r', 'source'), w('r', 'out', 'out', 'source')],
  },
  tips: [
    { at: 's', text: '"edges: seamless" fades the picture into itself half a canvas further on, along every seam: left meets right and top meets bottom. "seam" is how wide that fade is.' },
    { at: 't', text: '"edges: wrap": what goes out at one side comes in at the other, so a scale of 0.34 lays the tile three times across, and "x" moves it without a seam (Safe Transform).' },
  ],
};

// Stripes that follow the lines of a word, as the ridges of a finger: the Edge Flow of the text says at every place which
// way its outline goes, also far from it, and the Line Pattern lays its stripes along that, a period apart.
EXAMPLES.fingerprint = {
  title: 'Fingerprint: stripes that flow around a word, a period apart, splitting where the flow turns',
  short: 'Fingerprint', added: '2026-12-27',
  ledger: { technique: 'stripes along a direction field', ground: 'lavender', composition: 'one word in a field of lines', motion: 'still', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      t: { type: 'text', version: 2, x: 40, y: 80, params: { text: 'FLOW', size: 30, weight: 900, font: HOUSE_FONT, colour: INK, letters: 'never' } },
      ef: { type: 'edgeflow', x: 300, y: 80, params: { smooth: 120 } },
      lp: { type: 'stripes', x: 560, y: 80, params: { period: 14, width: 0.45 } },
      g: { type: 'colour', x: 560, y: 300, params: { colour: LAV } },
      ink: { type: 'colour', x: 560, y: 400, params: { colour: BLUE } },
      cm: { type: 'blend', x: 820, y: 300, params: { mode: 'mix' } },
      out: { type: 'output', x: 1080, y: 300 },
    },
    wires: [w('t', 'out', 'ef', 'source'), w('ef', 'out', 'lp', 'flow'), w('g', 'out', 'cm', 'a'), w('ink', 'out', 'cm', 'b'), w('lp', 'out', 'cm', 'mask'), w('cm', 'out', 'out', 'source')],
  },
  tips: [
    { at: 'ef', text: 'Edge Flow: the way the outline of the letters goes, at every place, also far from them. "smooth" says how far it reaches.' },
    { at: 'lp', text: 'With a "flow" wired in the stripes follow it, a period apart. "turn" 90 runs them across the flow; "tidy" low splits them more, as a finger.' },
  ],
};

// Cobbles laid around a word: the Edge Flow of the text says which way its outline goes, and the rows of a Tile Pattern
// follow it, bending around the letters and breaking where the flow turns, as a paver lays them around a square.
EXAMPLES.cobbles = {
  title: 'Cobbles: rows of tiles that bend around a word, laid along the flow of its outline',
  short: 'Cobbles', added: '2026-12-27',
  ledger: { technique: 'tiles along a direction field', ground: 'ink', composition: 'one word in a paved field', motion: 'still', input: 'none' },
  graph: { format: 2, detail: 'fine',
    nodes: {
      t: { type: 'text', version: 2, x: 40, y: 80, params: { text: 'PAVE', size: 30, weight: 900, font: HOUSE_FONT, colour: INK, letters: 'never' } },
      ef: { type: 'edgeflow', x: 300, y: 80, params: { smooth: 120 } },
      tp: { type: 'tiles', x: 560, y: 80, params: { layout: 'brick', width: 44, height: 26, gap: 4, round: 0.4 } },
      r: { type: 'ramp', x: 820, y: 200, params: { low: NIGHT, high: LILAC } },
      cm: { type: 'blend', x: 1080, y: 120, params: { mode: 'multiply' } },
      out: { type: 'output', x: 1340, y: 120 },
    },
    wires: [w('t', 'out', 'ef', 'source'), w('ef', 'out', 'tp', 'flow'), w('tp', 'id', 'r', 'source'), w('r', 'out', 'cm', 'a'), w('tp', 'out', 'cm', 'b'), w('cm', 'out', 'out', 'source')],
  },
  tips: [
    { at: 'tp', text: 'With a "flow" wired in the rows follow it. "turn" 90 lays them across it; "tidy" low shifts and breaks the rows as if laid by hand.' },
  ],
};
