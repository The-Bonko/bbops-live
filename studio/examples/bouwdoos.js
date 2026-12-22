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
