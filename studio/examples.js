// bbops live studio — graphs to start from.

const w = (from, out, to, input) => ({ from: [from, out], to: [to, input] });

// Three buttons: each is a Hotspot on a box. Hovering grows the box (a Follow
// smooths the 0/1 into a glide), a click flips a Toggle and a spring Follow
// turns that into a bounce that rounds the corners. A Counter beside them
// counts every click of any button, and an Event Out tells the page.
const MENU_PARTS = (() => {
  const nodes = {}, wires = [];
  [25, 50, 75].forEach((x, i) => {
    const k = `b${i}`;
    Object.assign(nodes, {
      [`${k}s`]: { type: 'shape', x: 360, y: 40 + i * 190, params: { shape: 'box', x, y: 50, width: 14, height: 14, round: 0, edge: 2 }, ports: ['width', 'height', 'round'] },
      [`${k}h`]: { type: 'hotspot', x: 40, y: 40 + i * 190 },
      [`${k}t`]: { type: 'toggle', x: 200, y: 40 + i * 190 },
      [`${k}f`]: { type: 'follow', x: 200, y: 110 + i * 190, params: { mode: 'spring', time: 0.35, bounce: 0.6 } },
      [`${k}g`]: { type: 'follow', x: 40, y: 110 + i * 190, params: { mode: 'smooth', time: 0.25 } },
      [`${k}m`]: { type: 'math', x: 40, y: 150 + i * 190, params: { op: 'multiply', value: 5 } },
      [`${k}a`]: { type: 'math', x: 200, y: 170 + i * 190, params: { op: 'add', value: 14 } },
    });
    wires.push(w(`${k}s`, 'out', `${k}h`, 'source'), w(`${k}h`, 'click', `${k}t`, 'event'), w(`${k}t`, 'out', `${k}f`, 'source'), w(`${k}f`, 'out', `${k}s`, 'p:round'),
      w(`${k}h`, 'hover', `${k}g`, 'source'), w(`${k}g`, 'out', `${k}m`, 'a'), w(`${k}m`, 'out', `${k}a`, 'a'), w(`${k}a`, 'out', `${k}s`, 'p:width'), w(`${k}a`, 'out', `${k}s`, 'p:height'),
      w(`${k}h`, 'click', 'ct', 'event'));
  });
  Object.assign(nodes, {
    po: { type: 'pointer', x: 620, y: 40 },
    dx: { type: 'math', x: 780, y: 40, params: { op: 'multiply', value: 100 } },
    dy: { type: 'math', x: 780, y: 110, params: { op: 'multiply', value: 100 } },
    dot: { type: 'shape', x: 940, y: 40, params: { width: 3, height: 3, edge: 2 }, ports: ['x', 'y'] },
    ct: { type: 'counter', x: 620, y: 250, params: { end: 'free', max: 99 } },
    eo: { type: 'eventout', x: 780, y: 250, params: { name: 'press' } },
    a1: { type: 'math', x: 600, y: 420, params: { op: 'add' } },
    a2: { type: 'math', x: 760, y: 420, params: { op: 'add' } },
    a3: { type: 'math', x: 920, y: 420, params: { op: 'max' } },
    ra: { type: 'ramp', x: 1080, y: 420, params: { low: [0.02, 0.02, 0.05], high: [1.0, 0.55, 0.25] } },
    li: { type: 'light', x: 1240, y: 420 },
    out: { type: 'output', x: 1400, y: 420 },
  });
  wires.push(w('po', 'x', 'dx', 'a'), w('po', 'y', 'dy', 'a'), w('dx', 'out', 'dot', 'p:x'), w('dy', 'out', 'dot', 'p:y'), w('ct', 'out', 'eo', 'source'),
    w('b0s', 'out', 'a1', 'a'), w('b1s', 'out', 'a1', 'b'), w('a1', 'out', 'a2', 'a'), w('b2s', 'out', 'a2', 'b'), w('a2', 'out', 'a3', 'a'), w('dot', 'out', 'a3', 'b'),
    w('a3', 'out', 'ra', 'source'), w('ra', 'out', 'li', 'source'), w('li', 'out', 'out', 'source'));
  return { format: 2, nodes, wires };
})();

// The same, as a Button per area: a Shape for the area, a Button that holds the
// Hotspot, the Toggle and the springs, and a range on the wires that drive the
// sliders (hover 0 to 1 becomes a size of 14 to 19). The Pointer gives one pos.
const MENU = (() => {
  const nodes = {}, wires = [];
  [25, 50, 75].forEach((x, i) => {
    const k = `b${i}`;
    Object.assign(nodes, {
      [`${k}s`]: { type: 'shape', x: 360, y: 40 + i * 160, params: { shape: 'box', x, y: 50, width: 14, height: 14, round: 0, edge: 2 }, ports: ['width', 'height', 'round'] },
      [`${k}b`]: { type: 'button', x: 40, y: 40 + i * 160 },
    });
    wires.push(w(`${k}s`, 'out', `${k}b`, 'area'),
      { ...w(`${k}b`, 'hover', `${k}s`, 'p:width'), range: [14, 19] }, { ...w(`${k}b`, 'hover', `${k}s`, 'p:height'), range: [14, 19] },
      w(`${k}b`, 'on', `${k}s`, 'p:round'), w(`${k}b`, 'click', 'ct', 'event'));
  });
  Object.assign(nodes, {
    po: { type: 'pointer', x: 620, y: 40 },
    dot: { type: 'shape', x: 780, y: 40, params: { width: 3, height: 3, edge: 2 } },
    ct: { type: 'counter', x: 620, y: 250, params: { end: 'free', max: 99 } },
    eo: { type: 'eventout', x: 780, y: 250, params: { name: 'press' } },
    a1: { type: 'math', x: 620, y: 420, params: { op: 'add' } },
    a3: { type: 'math', x: 780, y: 420, params: { op: 'max' } },
    ra: { type: 'ramp', x: 940, y: 420, params: { low: [0.02, 0.02, 0.05], high: [1.0, 0.55, 0.25] } },
    li: { type: 'light', x: 1100, y: 420 },
    out: { type: 'output', x: 1260, y: 420 },
  });
  wires.push(w('po', 'pos', 'dot', 'pos'), w('ct', 'out', 'eo', 'source'),
    w('b0s', 'out', 'a1', 'a'), w('b1s', 'out', 'a1', 'b'), w('b2s', 'out', 'a1', 'c'), w('a1', 'out', 'a3', 'a'), w('dot', 'out', 'a3', 'b'),
    w('a3', 'out', 'ra', 'source'), w('ra', 'out', 'li', 'source'), w('li', 'out', 'out', 'source'));
  return { format: 2, nodes, wires };
})();

// A small drawing that travels inside the example, the way a chosen SVG file does.
const LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100">' +
  '<defs><linearGradient id="g"><stop stop-color="#ffb060"/><stop offset="1" stop-color="#ff4030"/></linearGradient></defs>' +
  '<path fill="url(#g)" fill-rule="evenodd" d="M60 6a44 44 0 1 1-.01 0zM60 26a24 24 0 1 0 .01 0z"/>' +
  '<g fill="none" stroke="#7fb4ff" stroke-width="5" stroke-linecap="round"><path d="M8 50q13-26 26 0t26 0 26 0 26 0"/><g transform="rotate(90 60 50)"><path d="M26 50h68" stroke-opacity=".5"/></g></g>' +
  '<circle cx="60" cy="50" r="7" fill="white"/></svg>');

// The way the ball of "ember" goes round, for the ball and for its light, and the box of its smoke.
const EMBER_PATH = { x: { source: 'time', shape: 'expression', expr: '50 + 17 * sin(t * 0.55)' }, y: { source: 'time', shape: 'expression', expr: '54 + 9 * sin(t * 0.83 + 1)' } };
const EMBER_Z = { source: 'time', shape: 'expression', expr: '15 * cos(t * 0.55)' };
const EMBER_BOX = { width: 80, height: 140, depth: 140 };
const FLAME_BOX = { width: 70, height: 130, depth: 70 };
// A bell, and the dot beside it, in the same frame.
const svg = (inner) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' + inner + '</svg>');
const BELL = svg('<path d="M24 5a3 3 0 0 1 3 3v1.400A13 13 0 0 1 37 22v9l4 6H7l4-6v-9A13 13 0 0 1 21 9.400V8a3 3 0 0 1 3-3Z" fill="#fff"/><path d="M18.500 40h11a5.500 5.500 0 0 1-11 0Z" fill="#fff"/>');
const DOT = svg('<path d="M0 0H48V48H0Z" fill="none"/><circle cx="36" cy="11" r="6" fill="#ddff75"/>');

// A Lottie file made by hand: a ring that goes round, a tick that draws itself, and a small jump at the end.
const TICK = (() => {
  const e = { i: { x: [0.3], y: [1] }, o: { x: [0.5], y: [0] } }, still = (k) => ({ a: 0, k }), keys = (...k) => ({ a: 1, k: k.map(([t, s]) => ({ t, s: [].concat(s), ...e })) });
  const ks = (more) => ({ a: still([50, 50]), p: still([50, 50]), s: still([100, 100]), r: still(0), o: still(100), ...more });
  const line = { ty: 'st', c: still([0.867, 1, 0.459, 1]), o: still(100), w: still(5), lc: 2, lj: 2 }, trim = (a, b) => ({ ty: 'tm', s: still(0), e: keys([a, 0], [b, 100]), o: still(0), m: 1 });
  const layer = (ind, shape, a, b, more) => ({ ind, ty: 4, ip: a, op: 60, st: 0, sr: 1, ks: ks(more), shapes: [shape, trim(a, b), line] });
  const jump = keys([22, [100, 100]], [32, [118, 118]], [44, [100, 100]]);
  return 'data:application/json,' + encodeURIComponent(JSON.stringify({ v: '5.7.0', fr: 60, ip: 0, op: 60, w: 100, h: 100, layers: [
    layer(1, { ty: 'sh', d: 1, ks: still({ c: false, v: [[34, 51], [46, 63], [68, 39]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] }) }, 14, 34, { s: jump }),
    layer(2, { ty: 'el', d: 1, p: still([50, 50]), s: still([82, 82]) }, 1, 26, { r: keys([0, -90], [26, 0]) })] }));
})();

export const EXAMPLES = {
  start: {
    title: 'Text on a shape',
    // What an empty canvas starts with: a shape filled with noise, real text
    // on top, and a soft glow made from the shape of its letters.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape', x: 40, y: 40, params: { shape: 'circle', width: 62, height: 62, edge: 2 } },
        n2: { type: 'noise', x: 40, y: 250, params: { scale: 180, speed: 0.25, detail: 0.6 } },
        n3: { type: 'math', x: 240, y: 120, params: { op: 'multiply' } },
        n4: { type: 'text', x: 40, y: 380, params: { text: 'bbops live', size: 15, weight: 800, tracking: -0.02, letters: 'always' } },
        n5: { type: 'blur', x: 240, y: 380, params: { radius: 14 } },
        n6: { type: 'math', x: 440, y: 200, params: { op: 'add' } },
        n7: { type: 'ramp', x: 640, y: 200, params: { low: [0, 0, 0], high: [1.0, 0.45, 0.2] } },
        n9: { type: 'light', x: 840, y: 200, params: { gain: 1.2 } },
        n8: { type: 'output', x: 1040, y: 200 },
      },
      wires: [
        w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n4', 'out', 'n5', 'source'),
        w('n3', 'out', 'n6', 'a'), w('n5', 'out', 'n6', 'b'), w('n6', 'out', 'n7', 'source'), w('n7', 'out', 'n9', 'source'), w('n9', 'out', 'n8', 'source'),
      ],
    },
  },
  waves: {
    title: 'Waves around text',
    // A wave leaves a small dot every few seconds and travels over the canvas.
    // The letters are slow ground: the wave bends around them and seeps in.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape', x: 40, y: 40, params: { shape: 'circle', width: 4, height: 4, x: 50, y: 82 } },
        n2: { type: 'text', x: 40, y: 250, params: { text: 'waves', size: 20, weight: 800, letters: 'always' } },
        n3: { type: 'remap', x: 240, y: 250, params: { toLow: 1, toHigh: 7 } },
        n4: { type: 'distance', x: 440, y: 120 },
        n5: { type: 'wave', x: 640, y: 120, params: { period: 3, speed: 240 } },
        n6: { type: 'ramp', x: 840, y: 60, params: { low: [0, 0, 0], high: [1.0, 0.62, 0.3] } },
        n7: { type: 'ramp', x: 840, y: 250, params: { low: [0, 0, 0], high: [0.09, 0.2, 0.54] } },
        n8: { type: 'math', x: 1040, y: 120, params: { op: 'add' } },
        n9: { type: 'light', x: 1240, y: 120 },
        n10: { type: 'output', x: 1440, y: 120 },
      },
      wires: [
        w('n1', 'out', 'n4', 'seed'), w('n2', 'out', 'n3', 'source'), w('n3', 'out', 'n4', 'cost'),
        w('n4', 'distance', 'n5', 'distance'), w('n5', 'front', 'n6', 'source'), w('n5', 'trail', 'n7', 'source'),
        w('n6', 'out', 'n8', 'a'), w('n7', 'out', 'n8', 'b'), w('n8', 'out', 'n9', 'source'), w('n9', 'out', 'n10', 'source'),
      ],
    },
  },
  water: {
    title: 'Water: waves that bounce and run through each other',
    // The graph of "Waves around text" with the Wave on "simulate": a surface that goes on from the frame before.
    // A drop falls every period where the mouse is (switch on Play, M); without a mouse it is where Colour says
    // (red is x, green is y). The waves bounce off the letters and off the edges. Set "mode" of the Wave to
    // "calculate" to see the same wires worked out from the distance.
    graph: {
      format: 2,
      nodes: {
        p1: { type: 'pointer', x: 40, y: 40 },
        c1: { type: 'colour', x: 40, y: 260, params: { colour: [0.22, 0.8, 0] } },
        m1: { type: 'mix', x: 300, y: 120 },
        sh: { type: 'shape', x: 560, y: 120, params: { shape: 'circle', width: 5, height: 5 } },
        te: { type: 'text', x: 300, y: 380, params: { text: 'water', size: 26, weight: 800, letters: 'always' } },
        re: { type: 'remap', x: 560, y: 380, params: { toLow: 1, toHigh: 12 } },
        di: { type: 'distance', x: 820, y: 200, params: { method: 'fast' } },
        wv: { type: 'wave', x: 1080, y: 200, params: { mode: 'simulate', edges: 'bounce', period: 2.5, speed: 260, reach: 700, front: 0.09, trail: 0.5, gain: 4 } },
        r1: { type: 'ramp', x: 1340, y: 100, params: { low: [0, 0, 0], high: [1.0, 0.72, 0.45] } },
        r2: { type: 'ramp', x: 1340, y: 320, params: { low: [0, 0, 0], high: [0.06, 0.2, 0.5] } },
        ad: { type: 'math', x: 1600, y: 200, params: { op: 'add' } },
        li: { type: 'light', x: 1860, y: 200 },
        out: { type: 'output', x: 2120, y: 200 },
      },
      wires: [
        w('c1', 'out', 'm1', 'a'), w('p1', 'pos', 'm1', 'b'), w('p1', 'inside', 'm1', 'by'), w('m1', 'out', 'sh', 'pos'),
        w('sh', 'out', 'di', 'seed'), w('te', 'out', 're', 'source'), w('re', 'out', 'di', 'cost'), w('di', 'distance', 'wv', 'distance'),
        w('wv', 'front', 'r1', 'source'), w('wv', 'trail', 'r2', 'source'), w('r1', 'out', 'ad', 'a'), w('r2', 'out', 'ad', 'b'), w('ad', 'out', 'li', 'source'), w('li', 'out', 'out', 'source'),
      ],
    },
  },
  routes: {
    title: 'Route: the shortest ways around text',
    // 300 ways from random places to one goal. Distance works out how far the goal is from everywhere, with the
    // letters as slow ground, and Route walks downhill from every start. They grow in the first seconds (keys on
    // "progress"). The goal follows the mouse (switch on Play, M); without a mouse it is where Colour says
    // (red is x, green is y).
    graph: {
      format: 2,
      nodes: {
        p1: { type: 'pointer', x: 40, y: 40 },
        c1: { type: 'colour', x: 40, y: 260, params: { colour: [0.5, 0.86, 0] } },
        fo: { type: 'follow', x: 300, y: 40, params: { time: 0.5 } },
        m1: { type: 'mix', x: 300, y: 200 },
        sh: { type: 'shape', x: 560, y: 160, params: { shape: 'circle', width: 3, height: 3 } },
        te: { type: 'text', x: 300, y: 420, params: { text: 'routes', size: 26, weight: 800, letters: 'always' } },
        re: { type: 'remap', x: 560, y: 420, params: { toLow: 1, toHigh: 40 } },
        di: { type: 'distance', x: 820, y: 240, params: { method: 'fast' } },
        sc: { type: 'scatter', x: 820, y: 480, params: { count: 300 } },
        ro: { type: 'route', x: 1080, y: 320, params: { size: 1.2, gap: 4, points: '512' }, keys: { progress: [{ f: 20, v: 0 }, { f: 200, v: 1 }] } },
        st: { type: 'pointstyle', x: 1340, y: 320, params: { by: 'name', name: 'u', colour: [1.0, 0.5, 0.2], tint: 1 } },
        rp: { type: 'renderlines', x: 1600, y: 320, params: { blend: 'add', gain: 0.35, width: 0.8 } },
        gl: { type: 'glow', x: 1860, y: 320, params: { radius: 120, exposure: 0.35, threshold: 0.3 } },
        out: { type: 'output', x: 2120, y: 320 },
      },
      wires: [
        w('p1', 'inside', 'fo', 'source'), w('c1', 'out', 'm1', 'a'), w('p1', 'pos', 'm1', 'b'), w('fo', 'out', 'm1', 'by'), w('m1', 'out', 'sh', 'pos'),
        w('sh', 'out', 'di', 'seed'), w('te', 'out', 're', 'source'), w('re', 'out', 'di', 'cost'),
        w('di', 'distance', 'ro', 'distance'), w('sc', 'out', 'ro', 'starts'), w('ro', 'out', 'st', 'points'), w('st', 'out', 'rp', 'points'),
        w('rp', 'out', 'gl', 'source'), w('gl', 'out', 'out', 'source'),
      ],
    },
  },
  routemenu: {
    title: 'Route: wires that run to the button you choose',
    // The goal is a button. Point Buttons writes "on" on every button, and a Point Style leaves out the ones that are
    // off: what is left is the seed of the Distance. "on" swings like a spring, and a seed that changes its size moves
    // the lines, so this Point Style goes from nothing to everything at once ("low" and "high" almost the same), and
    // the buttons grow and change colour in two Point Styles of their own, beside the seed. A click on a button lets
    // the lines grow again, out of the new goal, and pulses run along them to it. Ways in 8 directions, with corners.
    graph: {
      format: 2,
      nodes: {
        pp: { type: 'pattern', x: 40, y: 40, params: { pattern: 'line', count: 5, width: 130, y: 78, size: 26, colour: [0.25, 0.4, 0.85] } },
        bt: { type: 'pointbuttons', x: 300, y: 40, params: { start: 2, grow: 0, dip: 0, tint: 0 } },
        co: { type: 'pointstyle', x: 820, y: 40, params: { by: 'name', name: 'on', tint: 1 } },
        ho: { type: 'pointstyle', x: 560, y: 40, params: { by: 'name', name: 'hover', size: 1.2 } },
        on: { type: 'pointstyle', x: 560, y: 260, params: { by: 'name', name: 'on', low: 0.45, high: 0.44, beyond: 'stop', size: 0 } },
        r1: { type: 'renderpoints', x: 820, y: 260, params: { gain: 4 } },
        no: { type: 'noise', x: 560, y: 500, params: { scale: 140, speed: 0 } },
        re: { type: 'remap', x: 820, y: 500, params: { toLow: 1, toHigh: 6 } },
        di: { type: 'distance', x: 1080, y: 320, params: { method: 'fast', directions: '8' } },
        sc: { type: 'pattern', x: 1080, y: 560, params: { pattern: 'line', count: 40, width: 170, y: 6 } },
        ro: { type: 'route', x: 1340, y: 320, params: { directions: '8', grow: 'from the goal', size: 1.5, gap: 4, points: '512', colour: [0.5, 0.7, 1.0] }, ports: ['progress'] },
        r2: { type: 'renderlines', x: 1600, y: 320, params: { width: 1.3, pattern: 'pulse', dash: 90, gap: 110, rest: 0.3, speed: 220, vary: 1 } },
        r3: { type: 'renderpoints', x: 1080, y: 40, params: { blend: 'over' } },
        bl: { type: 'blend', x: 1860, y: 160 },
        out: { type: 'output', x: 2120, y: 160 },
      },
      wires: [
        w('pp', 'out', 'bt', 'points'), w('bt', 'out', 'on', 'points'), w('on', 'out', 'r1', 'points'), w('r1', 'out', 'di', 'seed'),
        w('no', 'out', 're', 'source'), w('re', 'out', 'di', 'cost'), w('di', 'distance', 'ro', 'distance'), w('sc', 'out', 'ro', 'starts'),
        w('ro', 'out', 'r2', 'points'), w('bt', 'out', 'ho', 'points'), w('ho', 'out', 'co', 'points'), w('co', 'out', 'r3', 'points'), { ...w('bt', 'click', 'ro', 'p:progress'), range: [-0.15, 0.85] }, w('r2', 'out', 'bl', 'a'), w('r3', 'out', 'bl', 'b'), w('bl', 'out', 'out', 'source'),
      ],
    },
  },
  scenes: {
    title: 'Scenes: three pictures behind a menu',
    // Three buttons choose between three scenes: "chosen" of the Point Buttons goes into "pick" of the Scenes. Only the
    // scene in view is worked out; during a change both are, and a Noise on "pattern" says where the new one comes
    // first. The smoke of the second scene starts again every time it comes into view. The circle of the third grows
    // at every entry: its Keys count on "age2", the seconds since that scene came in. The buttons lie on top of all.
    graph: {
      format: 2,
      nodes: {
        pp: { type: 'pattern', x: 40, y: 40, params: { pattern: 'line', count: 3, width: 40, y: 90, size: 22, colour: [0.35, 0.4, 0.5] } },
        bt: { type: 'pointbuttons', x: 300, y: 40, params: { start: 0 } },
        rp: { type: 'renderpoints', x: 1600, y: 40, params: { blend: 'over' } },
        n1: { type: 'noise', x: 40, y: 260, params: { scale: 260, speed: 0.15, detail: 0.6 } },
        r1: { type: 'rampgen', x: 300, y: 260, params: { stops: '3', low: [0.02, 0.03, 0.1], colour1: [0.1, 0.35, 0.55], at1: 0.5, high: [1.0, 0.75, 0.45] } },
        n2: { type: 'noise', x: 40, y: 480, params: { scale: 120, speed: 0.4 } },
        c2: { type: 'compare', x: 300, y: 480, params: { value: 0.68, softness: 0.06 } },
        s2: { type: 'slope', x: 300, y: 700, params: { mode: 'curl', reach: 12, gain: 150 } },
        t2: { type: 'trail', x: 560, y: 480, params: { mode: 'brightest', fade: 4 } },
        r2: { type: 'rampgen', x: 820, y: 480, params: { low: [0, 0, 0.02], high: [0.75, 0.45, 1.0] } },
        ky: { type: 'keys', x: 560, y: 700, keys: { value: [{ f: 0, v: 2, to: 'ease out' }, { f: 60, v: 55 }] } },
        s3: { type: 'shape', x: 820, y: 700, params: { shape: 'circle', edge: 2 }, ports: ['width', 'height'] },
        r3: { type: 'rampgen', x: 1080, y: 700, params: { low: [0.05, 0.02, 0.02], high: [1.0, 0.45, 0.2] } },
        no: { type: 'noise', x: 820, y: 940, params: { scale: 160, speed: 0, detail: 0.6 } },
        sc: { type: 'scenes', x: 1340, y: 300, params: { transition: 'fade', duration: 0.8, soft: 0.2, names: 'clouds, smoke, sun' }, ports: ['pick'] },
        bl: { type: 'blend', x: 1860, y: 200 },
        out: { type: 'output', x: 2120, y: 200 },
      },
      wires: [
        w('pp', 'out', 'bt', 'points'), w('bt', 'out', 'rp', 'points'), w('bt', 'chosen', 'sc', 'p:pick'),
        w('n1', 'out', 'r1', 'source'), w('r1', 'out', 'sc', 'scene0'),
        w('n2', 'out', 'c2', 'source'), w('n2', 'out', 's2', 'source'), w('c2', 'out', 't2', 'source'), w('s2', 'out', 't2', 'flow'), w('t2', 'out', 'r2', 'source'), w('r2', 'out', 'sc', 'scene1'),
        w('sc', 'age2', 'ky', 'time'), w('ky', 'out', 's3', 'p:width'), w('ky', 'out', 's3', 'p:height'), w('s3', 'out', 'r3', 'source'), w('r3', 'out', 'sc', 'scene2'),
        w('no', 'out', 'sc', 'pattern'), w('sc', 'out', 'bl', 'a'), w('rp', 'out', 'bl', 'b'), w('bl', 'out', 'out', 'source'),
      ],
    },
  },
  stream: {
    title: 'Ink in a stream',
    // Ink wells up where a slow noise is high, drifts along a stream made
    // from the curl of another noise, fades, and stays off the letters.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'noise', x: 40, y: 40, params: { scale: 260, speed: 0.05, detail: 0.5 } },
        n2: { type: 'slope', x: 240, y: 40, params: { mode: 'curl', reach: 12, gain: 150 } },
        n3: { type: 'noise', x: 40, y: 250, params: { scale: 110, speed: 0.35 } },
        n4: { type: 'compare', x: 240, y: 250, params: { value: 0.7, softness: 0.08 } },
        n5: { type: 'trail', x: 440, y: 120, params: { mode: 'brightest', fade: 5 } },
        n6: { type: 'text', x: 240, y: 460, params: { text: 'ink', size: 24, weight: 800, letters: 'always' } },
        n7: { type: 'blur', x: 440, y: 460, params: { radius: 8 } },
        n8: { type: 'math', x: 640, y: 120, params: { op: 'cut' } },
        n9: { type: 'ramp', x: 840, y: 120, params: { low: [0, 0, 0], high: [0.35, 0.7, 1.0] } },
        n10: { type: 'light', x: 1040, y: 120 },
        n11: { type: 'output', x: 1240, y: 120 },
      },
      wires: [
        w('n1', 'out', 'n2', 'source'), w('n3', 'out', 'n4', 'source'), w('n4', 'out', 'n5', 'source'), w('n2', 'out', 'n5', 'flow'),
        w('n6', 'out', 'n7', 'source'), w('n5', 'out', 'n8', 'a'), w('n7', 'out', 'n8', 'b'),
        w('n8', 'out', 'n9', 'source'), w('n9', 'out', 'n10', 'source'), w('n10', 'out', 'n11', 'source'),
      ],
    },
  },
  plume: {
    title: 'Smoke, simple: one source and one collider',
    // The flow itself, with nothing else: smoke wells up from a small circle and goes around a ball.
    // Drag either of them on the canvas, or switch on Play (M) and stir with the mouse.
    graph: {
      format: 2, ui: { v: 2 }, // the places below are as drawn
      nodes: {
        source: { type: 'shape', x: 40, y: 60, params: { shape: 'circle', x: 50, y: 90, width: 16, height: 16, edge: 20 } },
        ball: { type: 'shape', x: 40, y: 280, params: { shape: 'circle', x: 51, y: 45, width: 26, height: 26, edge: 2 } },
        smoke: { type: 'smoke', x: 340, y: 60 },
        both: { type: 'blend', x: 640, y: 60, params: { amount: 0.3 } },
        out: { type: 'output', x: 940, y: 60 },
      },
      wires: [
        w('source', 'out', 'smoke', 'source'), w('ball', 'out', 'smoke', 'walls'), w('smoke', 'smoke', 'both', 'a'), w('ball', 'out', 'both', 'b'), w('both', 'out', 'out', 'source'),
      ],
    },
  },
  smoke: {
    title: 'Smoke: a fluid around text, lit by a lamp',
    // The "smoke" of the runtime. Smoke is one node: it wells up from a strip at the bottom and goes around
    // the letters and the ball. Light Spread lets the ball shine through it, over the colour of the smoke.
    graph: {
      format: 2, ui: { v: 2 }, // the places below are as drawn
      nodes: {
        tx: { type: 'text', x: 40, y: 40, params: { text: 'Light that\nflows around\nyour words', size: 12, weight: 800, align: 'left', x: 5, y: 42, width: 60, letters: 'always' } },
        ball: { type: 'shape', x: 40, y: 230, params: { shape: 'circle', x: 76, y: 47, width: 36, height: 36, edge: 2 } },
        floor: { type: 'shape', x: 300, y: 300, params: { shape: 'box', x: 50, y: 99, width: 240, height: 10, edge: 60 } },
        walls: { type: 'math', x: 300, y: 110, params: { op: 'max' } },
        smoke: { type: 'smoke', x: 560, y: 110 },
        glass: { type: 'rampgen', x: 300, y: 480, params: { type: 'radial', x: 74, y: 44, size: 46, stops: '3', low: [1.0, 0.9, 0.7], colour1: [1.0, 0.68, 0.32], at1: 0.3, high: [0.45, 0.2, 0.06] } },
        lamp: { type: 'math', x: 560, y: 480, params: { op: 'multiply' } },
        body: { type: 'rampgen', x: 820, y: 230, params: { low: [0.2, 0.22, 0.26], high: [0.27, 0.23, 0.19] } },
        light: { type: 'lightspread', x: 1080, y: 230, params: { radius: 420, exposure: 0.18, occlusion: 0.35 } },
        lit: { type: 'math', x: 1340, y: 110, params: { op: 'multiply' } },
        both: { type: 'blend', x: 1600, y: 110 },
        out: { type: 'output', x: 1860, y: 110 },
      },
      wires: [
        w('tx', 'out', 'walls', 'a'), w('ball', 'out', 'walls', 'b'), w('floor', 'out', 'smoke', 'source'), w('walls', 'out', 'smoke', 'walls'),
        w('glass', 'out', 'lamp', 'a'), w('ball', 'out', 'lamp', 'b'), w('smoke', 'heat', 'body', 'source'),
        w('body', 'out', 'light', 'source'), w('lamp', 'out', 'light', 'emission'), w('smoke', 'smoke', 'light', 'occluder'),
        w('light', 'out', 'lit', 'a'), w('smoke', 'smoke', 'lit', 'b'), w('lit', 'out', 'both', 'a'), w('lamp', 'out', 'both', 'b'), w('both', 'out', 'out', 'source'),
      ],
    },
  },
  feedback: {
    title: 'Feedback in a block',
    // A block: what the Block End held one step ago comes back out of the
    // Block Begin, is turned and scaled a little, fades, and gets the ring
    // laid on top again. Everything inside the frame runs on its own result.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape', x: 40, y: 330, params: { shape: 'ring', width: 26, height: 26, line: 6 } },
        n2: { type: 'colour', x: 40, y: 520, params: { colour: [1.0, 0.5, 0.2] } },
        n3: { type: 'math', x: 250, y: 400, params: { op: 'multiply' } },
        n4: { type: 'blockbegin', x: 250, y: 80, block: 'n8' },
        n5: { type: 'transform', x: 480, y: 80, params: { turn: 1.5, scale: 1.02 } },
        n6: { type: 'math', x: 710, y: 80, params: { op: 'multiply', value: 0.975 } },
        n7: { type: 'blend', x: 940, y: 80, params: { mode: 'max' } },
        n8: { type: 'blockend', x: 1170, y: 80 },
        n9: { type: 'output', x: 1420, y: 80 },
      },
      wires: [
        w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'),
        w('n4', 'out', 'n5', 'source'), w('n5', 'out', 'n6', 'a'), w('n6', 'out', 'n7', 'a'), w('n3', 'out', 'n7', 'b'),
        w('n7', 'out', 'n8', 'source'), w('n8', 'out', 'n9', 'source'),
      ],
    },
  },
  points: {
    title: 'Points on a sphere, with a Camera',
    // Points are a second kind of thing on a wire, next to pictures: a Point
    // Pattern makes them, a Camera looks at them from the side (a Time keeps it
    // turning), and Render Points draws them into a picture.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 120, params: { pattern: 'sphere', count: 3000, width: 70, height: 70, size: 2.5, colour: [1.0, 0.72, 0.4] } },
        t1: { type: 'time', x: 40, y: 320, params: { speed: 20 } },
        n2: { type: 'cameraview', x: 300, y: 120, params: { tilt: 22, distance: 160 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 120, params: { shape: 'glow', gain: 1.4 } },
        n4: { type: 'output', x: 820, y: 120 },
      },
      wires: [w('n1', 'out', 'n3', 'points'), w('t1', 'out', 'n2', 'p:turn'), w('n2', 'out', 'n3', 'camera'), w('n3', 'out', 'n4', 'source')],
    },
  },
  sine: {
    title: 'Points: a wave (Function and Ramp on points)',
    // An Adjust node does its sum on one number of every point when Points go into it. The Function reads
    // how far to the right a point is ("on: x"), makes a sine of it and pushes the point up ("to: push
    // height"); Time moves the phase. The Ramp then reads that height and gives each point a colour.
    // Try "on" of the Function: y, row or random.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern', x: 40, y: 120, params: { pattern: 'grid', columns: 110, rows: 60, width: 105, height: 70, size: 2.2 } },
        t1: { type: 'time', x: 40, y: 360, params: { speed: -0.3 } },
        fu: { type: 'function', x: 300, y: 120, params: { on: 'x', unit: 400, mode: 'sin', low: 1, to: 'push height', tounit: 120 }, ports: ['high'] },
        ra: { type: 'rampgen', x: 560, y: 120, params: { on: 'height', unit: 120, to: 'colour', stops: '3', low: [0.1, 0.2, 0.9], colour1: [0.9, 0.2, 0.5], at1: 0.5, high: [1.0, 0.9, 0.4] } },
        ca: { type: 'cameraview', x: 560, y: 360, params: { tilt: 50, distance: 230 } },
        rp: { type: 'renderpoints', x: 820, y: 120, params: { blend: 'over' } },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('n1', 'out', 'fu', 'source'), w('t1', 'out', 'fu', 'p:high'), w('fu', 'out', 'ra', 'source'), w('ra', 'out', 'rp', 'points'), w('ca', 'out', 'rp', 'camera'), w('rp', 'out', 'ou', 'source')],
    },
  },
  bumps: {
    title: 'Points: a sphere with bumps (along the normal)',
    // Every point of a Point Pattern 3D knows which way it faces outwards: its normal. A Point Effector
    // with "along: normal" pushes each point that way, as far as the Noise says at its place, so the
    // sphere gets bumps instead of being pressed flat towards you. Try "along" on the Point Effector.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 120, params: { pattern: 'sphere', count: 9000, width: 60, height: 60, size: 1.6, colour: [1.0, 0.72, 0.4] } },
        no: { type: 'noise', x: 40, y: 330, params: { scale: 140, speed: 0.4 } },
        ef: { type: 'effector', x: 300, y: 120, params: { along: 'normal', height: 90 } },
        t1: { type: 'time', x: 300, y: 380, params: { speed: 14 } },
        n2: { type: 'cameraview', x: 560, y: 330, params: { tilt: 18, distance: 170 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 120, params: { shape: 'glow', gain: 1.2 } },
        n4: { type: 'output', x: 820, y: 120 },
      },
      wires: [w('n1', 'out', 'ef', 'points'), w('no', 'out', 'ef', 'lift'), w('ef', 'out', 'n3', 'points'), w('t1', 'out', 'n2', 'p:turn'), w('n2', 'out', 'n3', 'camera'), w('n3', 'out', 'n4', 'source')],
    },
  },
  rough: {
    title: 'Points: a rough edge (Point Jitter)',
    // Points on Edge gives a fine line. A Point Jitter roughens it: "random" moves every point by itself,
    // "noise" lets points near each other move together so the line waves. "along: normal" keeps the
    // movement across the edge, in and out of the letters.
    graph: {
      format: 2,
      nodes: {
        tx: { type: 'text', x: 40, y: 120, params: { text: 'rough', size: 30, weight: 800, show: 0 } },
        ed: { type: 'edgepoints', x: 300, y: 120, params: { count: 30000, size: 1.1 } },
        j1: { type: 'pointjitter', x: 560, y: 120, params: { amount: 10, along: 'normal' } },
        j2: { type: 'pointjitter', x: 820, y: 120, params: { amount: 14, mode: 'noise', scale: 90, speed: 0.6 } },
        rp: { type: 'renderpoints', x: 1080, y: 120, params: { gain: 0.5 } },
        ou: { type: 'output', x: 1340, y: 120 },
      },
      wires: [w('tx', 'out', 'ed', 'source'), w('ed', 'out', 'j1', 'points'), w('j1', 'out', 'j2', 'points'), w('j2', 'out', 'rp', 'points'), w('rp', 'out', 'ou', 'source')],
    },
  },
  swirl: {
    title: 'Points: noise in space (Point Noise)',
    // A ball of points, each pushed by a noise read at its own place in space: x, y and z, no picture in between.
    // Click Point Noise and try the other types; "amount" pushes further, "scale" makes larger swirls.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 120, params: { pattern: 'sphere', count: 40000, width: 62, height: 62, size: 1, colour: [0.5, 0.78, 1.0] } },
        pn: { type: 'pointnoise', x: 300, y: 120, params: { type: 'warped curl', amount: 70, scale: 260, speed: 0.25 } },
        t1: { type: 'time', x: 300, y: 520, params: { speed: 10 } },
        n2: { type: 'cameraview', x: 560, y: 330, params: { tilt: 12, distance: 170 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 120, params: { shape: 'glow', gain: 0.9 } },
        n4: { type: 'output', x: 820, y: 120 },
      },
      wires: [w('n1', 'out', 'pn', 'points'), w('pn', 'out', 'n3', 'points'), w('t1', 'out', 'n2', 'p:turn'), w('n2', 'out', 'n3', 'camera'), w('n3', 'out', 'n4', 'source')],
    },
  },
  curlsmoke: {
    title: 'Points with memory: smoke that curls around a shape',
    // Points rise from below through a warped curl (the Noise section of Point Force) and slide around a disc
    // (Point Collide, flat: the disc stands through the whole depth). Point Style colours them by age.
    // Try "noise", "push", "nscale" and "nwarp" on the Point Force, and "drag" on Points End.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 65536, x: 50, y: 102, width: 18, height: 3, depth: 10, size: 1.1, colour: [1.0, 0.62, 0.34] } },
        n2: { type: 'pointsbegin', x: 300, y: 80, block: 'n6', params: { count: 65536, life: 6.5 } },
        n3: { type: 'pointforce', x: 560, y: 80, params: { y: -600, noise: 'warped curl', push: 320, nscale: 230, nspeed: 0.2 } },
        n4: { type: 'shape', x: 560, y: 320, params: { shape: 'circle', x: 50, y: 46, width: 26, height: 26 } },
        n5: { type: 'pointcollide', x: 820, y: 80, params: { bounce: 0, slide: 1, margin: 3 } },
        n6: { type: 'pointsend', x: 1080, y: 80, params: { drag: 4, fade: 0.25 } },
        n7: { type: 'pointstyle', x: 1340, y: 80, params: { by: 'age', low: 0.1, high: 0.8, colour: [0.3, 0.5, 1.0], tint: 1, size: 1.3 } },
        n8: { type: 'renderpoints', x: 1600, y: 80, params: { shape: 'glow', gain: 1.1 } },
        n9: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'points'), w('n3', 'out', 'n5', 'points'), w('n4', 'distance', 'n5', 'distance'),
        w('n5', 'out', 'n6', 'points'), w('n6', 'out', 'n7', 'points'), w('n7', 'out', 'n8', 'points'), w('n8', 'out', 'n9', 'source')],
    },
  },
  letgo: {
    title: 'Points with memory: a picture that lets go',
    // Every point holds a pixel of the picture: Points Begin reads its colour there at birth ("colour") and never
    // again. A slow mask lets pieces go: the Point Force (curl and gravity) works where the mask is white, the Point
    // Target brings every point home where it is black. Both read the mask at "home", so a point that was let go flies
    // on until the mask has passed its own place. Put a picture of your own in with an Image node into "colour".
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'noise', x: 40, y: 60, params: { basis: 'simplex', scale: 330, speed: 0, detail: 0.45, warp: 'on', warpby: 1, seed: 3 } },
        n2: { type: 'rampgen', x: 300, y: 60, params: { stops: '5', low: [0.03, 0.05, 0.16], colour1: [0.1, 0.3, 0.5], at1: 0.32, colour2: [0.9, 0.35, 0.25], at2: 0.5, colour3: [1.0, 0.72, 0.35], at3: 0.64, high: [1.0, 0.95, 0.82] } },
        n3: { type: 'pattern', x: 300, y: 280, params: { columns: 320, rows: 180, width: 178, height: 100, size: 4 } },
        n4: { type: 'pointsbegin', x: 560, y: 160, block: 'n9', params: { count: 57600, life: 0, stagger: 0 } },
        n5: { type: 'noise', x: 40, y: 460, params: { basis: 'simplex', scale: 420, speed: 0.22, layers: '2' } },
        n6: { type: 'compare', x: 300, y: 460, params: { value: 0.6, softness: 0.06 } },
        n7: { type: 'pointforce', x: 820, y: 160, params: { y: 130, noise: 'curl', push: 420, nscale: 170, nspeed: 0.3, maskat: 'home' } },
        n10: { type: 'invert', x: 560, y: 460 },
        n8: { type: 'pointtarget', x: 1080, y: 160, params: { to: 'home', how: 'spring', stiffness: 22, damping: 7, maskat: 'home' } },
        n9: { type: 'pointsend', x: 1340, y: 160, params: { drag: 0.8 } },
        n11: { type: 'renderpoints', x: 1600, y: 160, params: { shape: 'square', blend: 'over', soft: 0 } },
        n12: { type: 'output', x: 1860, y: 160 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n4', 'colour'), w('n3', 'out', 'n4', 'source'), w('n5', 'out', 'n6', 'source'), w('n6', 'out', 'n7', 'mask'), w('n6', 'out', 'n10', 'source'), w('n10', 'out', 'n8', 'mask'),
        w('n4', 'out', 'n7', 'points'), w('n7', 'out', 'n8', 'points'), w('n8', 'out', 'n9', 'points'), w('n9', 'out', 'n11', 'points'), w('n11', 'out', 'n12', 'source')],
    },
  },
  crowd: {
    title: 'Points with memory: a crowd that makes room',
    // Points to Field turns the points back into pictures. Its "spread" points
    // away from where they crowd; wired into the "force" of a Point Force it
    // makes the points push each other apart, while a pull keeps them together.
    // Each point is drawn as a small ring (the shape "stamp" of Render Points).
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern', x: 40, y: 80, params: { pattern: 'disc', count: 1200, width: 12, height: 12, size: 9, colour: [0.55, 0.8, 1.0] } },
        n2: { type: 'pointsbegin', x: 300, y: 80, block: 'n5', params: { count: 1200, life: 0, stagger: 0 } },
        n3: { type: 'pointfield', x: 560, y: 320, params: { radius: 22 } },
        n4: { type: 'pointforce', x: 560, y: 80, params: { y: 0, strength: 500, pull: 260 } },
        n5: { type: 'pointsend', x: 820, y: 80, params: { drag: 3 } },
        n6: { type: 'shape', x: 820, y: 320, params: { shape: 'ring', width: 80, height: 80, line: 16 } },
        n7: { type: 'renderpoints', x: 1080, y: 80, params: { shape: 'stamp' } },
        n8: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n4', 'points'), w('n5', 'out', 'n3', 'points'), w('n3', 'spread', 'n4', 'force'),
        w('n4', 'out', 'n5', 'points'), w('n5', 'out', 'n7', 'points'), w('n6', 'out', 'n7', 'stamp'), w('n7', 'out', 'n8', 'source')],
    },
  },
  landscape: {
    title: 'Points: a landscape from noise',
    // A grid of points, lifted by a Noise (Point Effector, lift) and coloured
    // by the same Noise through a Colour ramp. A Camera looks at it from above
    // and turns slowly.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern', x: 40, y: 80, params: { columns: 120, rows: 80, width: 150, height: 100, size: 1.6 } },
        n2: { type: 'noise', x: 40, y: 280, params: { scale: 260, speed: 0.25, detail: 0.5 } },
        n3: { type: 'ramp', x: 300, y: 420, params: { stops: '4', low: [0.02, 0.05, 0.25], colour1: [0.1, 0.5, 0.7], at1: 0.4, colour2: [1.0, 0.6, 0.25], at2: 0.7, high: [1.0, 0.95, 0.8] } },
        n4: { type: 'effector', x: 300, y: 80, params: { height: 260 } },
        t1: { type: 'time', x: 300, y: 620, params: { speed: 6 } },
        n5: { type: 'cameraview', x: 560, y: 80, params: { tilt: 58, distance: 170, zoom: 1.1, fog: 0.7 }, ports: ['turn'] },
        n6: { type: 'renderpoints', x: 820, y: 80, params: { gain: 1.2 } },
        n7: { type: 'output', x: 1080, y: 80 },
      },
      wires: [
        w('n1', 'out', 'n4', 'points'), w('n2', 'out', 'n4', 'lift'), w('n2', 'out', 'n3', 'source'), w('n3', 'out', 'n4', 'colour'),
        w('n4', 'out', 'n6', 'points'), w('t1', 'out', 'n5', 'p:turn'), w('n5', 'out', 'n6', 'camera'), w('n6', 'out', 'n7', 'source'),
      ],
    },
  },
  orbit: {
    title: 'Time on a parameter',
    // A wire into a parameter: one Time turns the dot around the middle
    // (Transform, turn), another walks its colour round the wheel (HSV Adjust,
    // hue). The block keeps what the dot left behind, so it never stands still.
    graph: {
      format: 2,
      nodes: {
        t1: { type: 'time', x: 40, y: 560, params: { speed: 70 } },
        t2: { type: 'time', x: 300, y: 700, params: { speed: 45 } },
        n1: { type: 'shape', x: 40, y: 330, params: { x: 74, width: 9, height: 9, edge: 6 } },
        n2: { type: 'transform', x: 300, y: 330, ports: ['turn'] },
        n3: { type: 'colour', x: 300, y: 560, params: { colour: [1.0, 0.45, 0.2] } },
        n4: { type: 'hsv', x: 560, y: 560, ports: ['hue'] },
        n5: { type: 'math', x: 820, y: 400, params: { op: 'multiply' } },
        n6: { type: 'blockbegin', x: 300, y: 80, block: 'n10' },
        n7: { type: 'transform', x: 560, y: 80, params: { scale: 1.012 } },
        n8: { type: 'math', x: 820, y: 80, params: { op: 'multiply', value: 0.972 } },
        n9: { type: 'blend', x: 1080, y: 80, params: { mode: 'max' } },
        n10: { type: 'blockend', x: 1340, y: 80 },
        n11: { type: 'output', x: 1600, y: 80 },
      },
      wires: [
        w('n1', 'out', 'n2', 'source'), w('t1', 'out', 'n2', 'p:turn'),
        w('n3', 'out', 'n4', 'source'), w('t2', 'out', 'n4', 'p:hue'),
        w('n2', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'),
        w('n6', 'out', 'n7', 'source'), w('n7', 'out', 'n8', 'a'), w('n8', 'out', 'n9', 'a'), w('n5', 'out', 'n9', 'b'),
        w('n9', 'out', 'n10', 'source'), w('n10', 'out', 'n11', 'source'),
      ],
    },
  },
  // The next two read the roles of a page (source, obstacle, trigger, lamp).
  // On the empty canvas there are none, so the studio only lists them when a
  // page with roles is loaded.
  spread: {
    page: true,
    title: 'Waves around a page (needs roles)',
    // The feature "spread", rebuilt from nodes: a distance around the
    // obstacles from every source and from the last trigger, a wave over each
    // distance, two colours, and the lamp on top.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'source', x: 40, y: 40 },
        n2: { type: 'obstacle', x: 40, y: 120 },
        n3: { type: 'noise', x: 40, y: 200, params: { scale: 90, speed: 0, detail: 0 } },
        n4: { type: 'kernel', x: 240, y: 120, params: { k1: 0.55, k2: 0.5,
          code: '// How hard each place is to cross.\n// a = obstacle, b = noise, k1 = how uneven, k2 = how slow an obstacle is\nreturn vec4f((1.0 + k1 * (b.x * 2.0 - 1.0)) * mix(1.0, 1.0 + k2 * 10.0, a.x));' } },
        n5: { type: 'distance', x: 440, y: 60 },
        n6: { type: 'wave', x: 640, y: 60 },
        n7: { type: 'trigger', x: 40, y: 330 },
        n8: { type: 'distance', x: 440, y: 300 },
        n9: { type: 'wave', x: 640, y: 300 },
        n10: { type: 'math', x: 840, y: 60, params: { op: 'add' } },
        n11: { type: 'math', x: 840, y: 200, params: { op: 'add' } },
        n12: { type: 'ramp', x: 1040, y: 60, params: { low: [0, 0, 0], high: [1.0, 0.62, 0.3] } },
        n13: { type: 'ramp', x: 1040, y: 200, params: { low: [0, 0, 0], high: [0.09, 0.2, 0.54] } },
        n14: { type: 'math', x: 1240, y: 120, params: { op: 'add' } },
        n15: { type: 'lamp', x: 1040, y: 330 },
        n17: { type: 'math', x: 1240, y: 330, params: { op: 'multiply', value: 2 } },
        n16: { type: 'math', x: 1440, y: 120, params: { op: 'brighten' } },
        n19: { type: 'light', x: 1640, y: 120, params: { gain: 0.75 } },
        n18: { type: 'output', x: 1840, y: 120 },
      },
      wires: [
        w('n2', 'out', 'n4', 'a'), w('n3', 'out', 'n4', 'b'),
        w('n1', 'out', 'n5', 'seed'), w('n4', 'out', 'n5', 'cost'), w('n5', 'distance', 'n6', 'distance'),
        w('n7', 'area', 'n8', 'seed'), w('n4', 'out', 'n8', 'cost'), w('n8', 'distance', 'n9', 'distance'), w('n7', 'age', 'n9', 'age'),
        w('n6', 'front', 'n10', 'a'), w('n9', 'front', 'n10', 'b'), w('n6', 'trail', 'n11', 'a'), w('n9', 'trail', 'n11', 'b'),
        w('n10', 'out', 'n12', 'source'), w('n11', 'out', 'n13', 'source'), w('n12', 'out', 'n14', 'a'), w('n13', 'out', 'n14', 'b'),
        w('n15', 'out', 'n17', 'a'), w('n14', 'out', 'n16', 'a'), w('n17', 'out', 'n16', 'b'), w('n16', 'out', 'n19', 'source'), w('n19', 'out', 'n18', 'source'),
      ],
    },
  },
  buttons: {
    title: 'Interaction: buttons on points (a menu)',
    // One of everything, however many buttons: a Point Pattern says where they are (set "count" to
    // 3 or to 30), one Point Buttons feels the pointer on all of them, and one Shape is both the area
    // of a button and its picture (Render Points draws it at every point, as a stamp). "chosen" is the
    // number of the button that is on; here it turns the colour of the background.
    graph: {
      format: 2,
      nodes: {
        pp: { type: 'pattern', x: 40, y: 40, params: { pattern: 'line', count: 5, width: 110, size: 44, colour: [0.25, 0.4, 0.85] } },
        sh: { type: 'shape', x: 40, y: 260, params: { shape: 'box', width: 80, height: 80, round: 0.3, edge: 6 } },
        bt: { type: 'pointbuttons', x: 300, y: 100, params: { start: 0 } },
        rp: { type: 'renderpoints', x: 560, y: 100, params: { shape: 'stamp', blend: 'over' } },
        fo: { type: 'follow', x: 560, y: 300, params: { time: 0.4 } },
        co: { type: 'colour', x: 560, y: 400, params: { colour: [0.2, 0.06, 0.05] } },
        hv: { type: 'hsv', x: 780, y: 340, ports: ['hue'] },
        bl: { type: 'blend', x: 1000, y: 160 },
        out: { type: 'output', x: 1220, y: 160 },
      },
      wires: [
        w('pp', 'out', 'bt', 'points'), w('sh', 'out', 'bt', 'area'), w('bt', 'out', 'rp', 'points'), w('sh', 'out', 'rp', 'stamp'),
        w('bt', 'chosen', 'fo', 'source'), { ...w('fo', 'out', 'hv', 'p:hue'), range: [0, 60] }, w('co', 'out', 'hv', 'source'),
        w('hv', 'out', 'bl', 'a'), w('rp', 'out', 'bl', 'b'), w('bl', 'out', 'out', 'source'),
      ],
    },
  },
  lamp: {
    title: 'Light: a lamp that follows the pointer',
    // A Light is a lamp on a wire of its own. Its place is the "pos" of the Pointer, so it follows the
    // mouse (switch on Play, M, so the canvas gets the mouse); a second Light, a dim blue sun, is added
    // in the row so the shadows are not black. Unwire "pos" and drag the lamp on the canvas instead.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'text', x: 40, y: 120, params: { text: 'bbops', size: 30, weight: 800, show: 0 } },
        n2: { type: 'blur', x: 300, y: 120, params: { radius: 4, grid: 'full' } },
        n3: { type: 'colour', x: 300, y: 300, params: { colour: [0.9, 0.9, 0.92] } },
        p1: { type: 'pointer', x: 40, y: 420 },
        l1: { type: 'lightsrc', x: 300, y: 560, params: { kind: 'sun', angle: 40, elevation: 50, colour: [0.55, 0.65, 1.0], intensity: 0.03, shadows: 'off' } },
        l2: { type: 'lightsrc', x: 560, y: 420, params: { x: 30, y: 28, height: 14, radius: 45, colour: [1.0, 0.88, 0.72], intensity: 2.6, softness: 0.25 } },
        n4: { type: 'lightcast', x: 820, y: 120, params: { tone: 'film', depth: 5, sky: 0.01, specular: 0.5, rough: 0.3 } },
        n5: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n4', 'height'), w('n3', 'out', 'n4', 'source'),
        w('p1', 'pos', 'l2', 'pos'), w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n4', 'light'), w('n4', 'out', 'n5', 'source')],
    },
  },
  balls: {
    title: 'Points lit as small spheres',
    // Render Points gives the surface of its points beside the picture: "depth" and "normal". Shade lights that
    // with lamps that hang in space (drag them on the canvas, their z is in front of the canvas). The Shade looks
    // through the Camera of the points by itself. Set "blend" of Render Points to "depth", so the nearest covers.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'ball', count: 700, width: 62, height: 62, depth: 62, size: 13, colour: [1.0, 0.5, 0.28] } },
        n2: { type: 'pointnoise', x: 300, y: 80, params: { amount: 25, scale: 260 } },
        t1: { type: 'time', x: 40, y: 420, params: { speed: 12 } },
        c1: { type: 'cameraview', x: 300, y: 420, params: { tilt: 15, distance: 170, fog: 0 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 80, params: { blend: 'depth', soft: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 420, params: { x: 25, y: 20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 2 } },
        l2: { type: 'lightsrc', x: 820, y: 420, params: { x: 85, y: 75, height: 20, radius: 60, colour: [0.35, 0.5, 1.0], intensity: 1.6 } },
        n4: { type: 'shade', x: 1080, y: 80, params: { gloss: 0.8, rough: 0.3, ambient: 0.12 } },
        n5: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'points'), w('n2', 'out', 'n3', 'points'), w('t1', 'out', 'c1', 'p:turn'), w('c1', 'out', 'n3', 'camera'),
        w('n3', 'out', 'n4', 'source'), w('n3', 'depth', 'n4', 'depth'), w('n3', 'normal', 'n4', 'normal'),
        w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n4', 'light'), w('n4', 'out', 'n5', 'source')],
    },
  },
  liquid: {
    title: 'Fluid Surface: points become a liquid',
    // Any points will do: here a ball of them, pushed around by a noise in space. Fluid Surface draws a ball at every
    // point and melts those into one skin. The picture in "behind" is seen through it, and the Blend lays it over that
    // same picture. Select it and press I to see the small nodes inside.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'ball', count: 3000, width: 58, height: 58, depth: 58, size: 11, colour: [0.25, 0.7, 0.95] } },
        n2: { type: 'pointnoise', x: 300, y: 80, params: { amount: 45, scale: 300 } },
        c1: { type: 'cameraview', x: 300, y: 300, params: { turn: 20, tilt: 10, distance: 200, fog: 0 } },
        l1: { type: 'lightsrc', x: 300, y: 520, params: { x: 25, y: 12, height: 70, radius: 120, colour: [1.0, 0.95, 0.85], intensity: 2 } },
        n3: { type: 'stripes', x: 300, y: 740 },
        n4: { type: 'fluidsurface', x: 560, y: 80, params: { tone: 'film' } },
        n5: { type: 'blend', x: 820, y: 300 },
        n6: { type: 'output', x: 1080, y: 300 },
      },
      wires: [w('n1', 'out', 'n2', 'points'), w('n2', 'out', 'n4', 'points'), w('c1', 'out', 'n4', 'camera'), w('l1', 'light', 'n4', 'light'),
        w('n3', 'out', 'n4', 'behind'), w('n3', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'), w('n5', 'out', 'n6', 'source')],
    },
  },
  onelight: {
    title: 'One light: a liquid and balls on one Shade',
    // The "surface" of a Fluid Surface and of a Render Points is what it looks like without its light. Both go into one
    // Shade, so the same lamp lights them together, the nearest covers, and you see the balls and the picture in "behind" through the liquid.
    // Put a Surface in one of those wires to give it a look of its own. Drag the lamp on the canvas: it lights both.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 90, width: 46, height: 46, depth: 46, size: 26, colour: [0.35, 0.8, 0.95] } },
        n2: { type: 'rampgen', x: 560, y: 980, params: { type: 'radial', size: 160, low: [0.5, 0.62, 0.75], high: [0.04, 0.06, 0.12] } },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 40, reach: 260 } },
        n4: { type: 'pattern3d', x: 40, y: 400, params: { pattern: 'helix', turns: 2, count: 34, width: 56, height: 62, size: 14, colour: [1.0, 0.45, 0.2] } },
        n5: { type: 'renderpoints', x: 560, y: 400, params: { blend: 'depth', soft: 0 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 25, tilt: 15, distance: 190, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 25, y: 12, height: 70, radius: 130, colour: [1.0, 0.94, 0.84], intensity: 2 } },
        n6: { type: 'shade', x: 820, y: 240 },
        n7: { type: 'output', x: 1080, y: 240 },
      },
      wires: [w('n1', 'out', 'n3', 'points'), w('n4', 'out', 'n5', 'points'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n5', 'camera'),
        w('n3', 'surface', 'n6', 'surface'), w('n5', 'surface', 'n6', 'surface2'), w('l1', 'light', 'n6', 'light'), w('n2', 'out', 'n6', 'behind'), w('n6', 'out', 'n7', 'source')],
    },
  },
  rays: {
    title: 'Rays: a ring that casts a shadow and stands in a mirror',
    // The ring and the floor are one volume. A Volume Surface draws it, and the same volume goes into "world" of the
    // Shade: from there rays go to the lamp (shadows) and along the mirror ("reflections"). Drag the lamp on the canvas.
    // Raise "softness" of the Light for a softer shadow, "rough" of the Shade for a duller mirror and "clear" for glass.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', y: 44, width: 52, depth: 13, turn: -35 } },
        n2: { type: 'shape3d', x: 40, y: 300, params: { shape: 'box', y: 73, width: 150, height: 6, depth: 110, round: 0.5 } },
        n3: { type: 'volumecombine', x: 300, y: 180 },
        n4: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        c1: { type: 'cameraview', x: 300, y: 440, params: { turn: 20, tilt: -18, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 440, params: { x: 24, y: -20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 1.5, softness: 0.4 } },
        n5: { type: 'shade', x: 820, y: 180, params: { tone: 'film', reflections: 0.3, rough: 0.1, matte: 1, denoise: 1, environment: [0.5, 0.57, 0.7], ambient: 0.3 } },
        n6: { type: 'output', x: 1080, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'),
        w('n4', 'depth', 'n5', 'depth'), w('n4', 'normal', 'n5', 'normal'), w('n3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  matte: {
    title: 'Rays: the same ring in a matte mirror',
    // "matte" of the Shade scatters the rays of the mirror: what touches the floor stays clear in it, what is further
    // away gets soft. Drag "matte" and "rough" of the Shade, or turn the Camera.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', y: 44, width: 52, depth: 13, turn: -35 } },
        n2: { type: 'shape3d', x: 40, y: 300, params: { shape: 'box', y: 73, width: 150, height: 6, depth: 110, round: 0.5 } },
        n3: { type: 'volumecombine', x: 300, y: 180 },
        n4: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        c1: { type: 'cameraview', x: 300, y: 440, params: { turn: 20, tilt: -18, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 440, params: { x: 24, y: -20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 1.5, softness: 0.4 } },
        n5: { type: 'shade', x: 820, y: 180, params: { tone: 'film', reflections: 0.45, matte: 0.8, denoise: 1, environment: [0.5, 0.57, 0.7], ambient: 0.3 } },
        n6: { type: 'output', x: 1080, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'),
        w('n4', 'depth', 'n5', 'depth'), w('n4', 'normal', 'n5', 'normal'), w('n3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  gold: {
    title: 'Rays: a gold ring in a photo studio',
    // Metal scatters no light: it mirrors what is around it, in its own colour. "metal" of the Shade is on 1,
    // the ring has the colour of gold and the floor that of steel. What they mirror is a photo studio, a panorama that a
    // Studio Light paints: a warm and a cool strip. It goes into "around" of the Shade. Drag "rough" of the Shade
    // for polished or brushed metal, "kind" of the Studio Light for another studio, and give the ring another "color" for copper.
    // The light of a studio is brighter than white: keep "tone" of the Shade on film, or the highlights clip.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', y: 44, width: 52, depth: 13, turn: -35, colour: [1.0, 0.78, 0.34] } },
        n2: { type: 'shape3d', x: 40, y: 300, params: { shape: 'box', y: 73, width: 240, height: 6, depth: 200, round: 0.5, colour: [0.6, 0.62, 0.66] } },
        n3: { type: 'volumecombine', x: 300, y: 180 },
        n4: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128' } },
        c1: { type: 'cameraview', x: 300, y: 440, params: { turn: 20, tilt: -18, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 440, params: { x: 24, y: -20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 1.5, softness: 0.4 } },
        k1: { type: 'studiolight', x: 560, y: 680, params: { kind: 'two strips', softness: 0.3 } },
        n5: { type: 'shade', x: 820, y: 180, params: { tone: 'film', metal: 1, rough: 0.3, gloss: 1.2, matte: 1, denoise: 1 } },
        n6: { type: 'output', x: 1080, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'), w('n4', 'surface', 'n5', 'surface'),
        w('n3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('k1', 'out', 'n5', 'around'), w('n5', 'out', 'n6', 'source')],
      notes: { t1: { kind: 'note', x: 820, y: 40, w: 230, h: 110, text: 'A studio light is brighter than white. With "tone" on film it rolls off softly; set it to off and the highlights in the gold clip to flat white.', colour: 'yellow' } },
    },
  },
  marble: {
    title: 'Map: marble that stays on the stone',
    // A Noise is a flat picture. The Map lays it on the stone from three sides, in the space of the stone, so the veins turn
    // with it, and stay where they are when you turn the Camera. The same pattern gives the colours (through a Ramp) and how
    // rough it is: the dark veins are dull, the light stone shines. Set "attach" of the Map to world to see the stone turn
    // through the pattern, drag "size", or bypass the Map to see the pattern stick to the screen.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'box', width: 52, height: 52, depth: 52, round: 0.25 },
          keys: { turn: [{ f: 0, v: -180, to: 'linear' }, { f: 1440, v: 180 }] }, after: { turn: 'loop' } },
        c1: { type: 'cameraview', x: 40, y: 320, params: { turn: 10, tilt: -24, distance: 230, fog: 0 } },
        n2: { type: 'volumesurface', x: 300, y: 80, params: { steps: '128', grid: 'fine' } },
        t1: { type: 'noise', version: 2, x: 300, y: 400, params: { type: 'ridged', scale: 190, speed: 0, layers: '5', warp: 'on', seed: 4 } },
        m1: { type: 'map', version: 2, x: 560, y: 320 },
        r1: { type: 'rampgen', x: 820, y: 420, params: { stops: '3', low: [0.93, 0.91, 0.87], colour1: [0.7, 0.67, 0.63], at1: 0.6, high: [0.1, 0.12, 0.15] } },
        s1: { type: 'surface', x: 1080, y: 80, params: { gloss: 1.2, fresnel: 0.8 } },
        l1: { type: 'lightsrc', x: 1080, y: 420, params: { x: 30, y: 5, height: 70, radius: 130, colour: [1.0, 0.95, 0.88], intensity: 1.8, softness: 0.3 } },
        n5: { type: 'shade', x: 1340, y: 80, params: { tone: 'film', environment: [0.6, 0.68, 0.8], ambient: 0.35 } },
        n6: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'volume'), w('c1', 'out', 'n2', 'camera'), w('t1', 'out', 'm1', 'source'), w('n2', 'surface', 'm1', 'surface'), w('m1', 'out', 'r1', 'source'),
        w('n2', 'surface', 's1', 'surface'), w('r1', 'out', 's1', 'source'), w('m1', 'out', 's1', 'roughMap'), w('s1', 'surface', 'n5', 'surface'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  bounce: {
    title: 'Rays: light that bounces in a corner',
    // Three shapes, each with a "color" of its own. "bounce" of the Shade lets them throw light on each other: the red wall
    // and the blue floor show in the white ring. Drag "bounce", or the lamp on the canvas.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 60, params: { shape: 'torus', x: 51, y: 47, width: 46, depth: 15, turn: -30, colour: [0.9, 0.9, 0.9] } },
        n2: { type: 'shape3d', x: 40, y: 260, params: { shape: 'box', y: 76, width: 130, height: 6, depth: 110, round: 0.5, colour: [0.25, 0.45, 0.95] } },
        n7: { type: 'shape3d', x: 40, y: 460, params: { shape: 'box', x: 30, y: 46, width: 6, height: 62, depth: 110, round: 0.5, colour: [0.95, 0.2, 0.12] } },
        n3: { type: 'volumecombine', x: 300, y: 120 },
        n8: { type: 'volumecombine', x: 520, y: 220 },
        n4: { type: 'volumesurface', x: 740, y: 80, params: { steps: '128', grid: 'fine' } },
        c1: { type: 'cameraview', x: 520, y: 440, params: { turn: -24, tilt: -16, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 740, y: 440, params: { x: 74, y: 4, height: 60, radius: 120, colour: [1.0, 0.95, 0.88], intensity: 1.2, softness: 0.4 } },
        n5: { type: 'shade', x: 980, y: 180, params: { tone: 'film', bounce: 1, denoise: 1, environment: [0.7, 0.8, 1.0], ambient: 0.25 } },
        n6: { type: 'output', x: 1220, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n8', 'a'), w('n7', 'out', 'n8', 'b'), w('n8', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'),
        w('n4', 'surface', 'n5', 'surface'), w('n8', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  settle: {
    title: 'Rays: a glass b and an orange b, in light that settles',
    // Two solid letters on a matte mirror. The front one is frosted glass, deeper in
    // colour where it is thicker ("depth" of its Extrude, "reach" of the Surface), the orange one throws its colour on the floor
    // ("bounce"). The glass b lets the light through in its shadow, in its own colour ("glass shadow" of the Shade).
    // All of that is rays left to chance. Pause it, or leave it alone: the grain goes away while nothing
    // changes. Drag the lamp on the canvas or turn the Camera, and it follows at once and then settles again.
    graph: {
      format: 2,
      nodes: {
        t1: { type: 'text', x: 40, y: 60, params: { text: 'b', size: 62, weight: 800, x: 40, letters: 'never' } },
        t2: { type: 'text', x: 40, y: 300, params: { text: 'b', size: 62, weight: 800, x: 62, letters: 'never' } },
        e1: { type: 'extrude', x: 300, y: 60, params: { depth: 12, z: 16, round: 4, grid: 'full', edge: 'smooth', colour: [0.45, 0.8, 0.95] } },
        e2: { type: 'extrude', x: 300, y: 300, params: { depth: 14, z: -14, round: 4, grid: 'full', edge: 'smooth', colour: [1.0, 0.42, 0.1] } },
        f1: { type: 'shape3d', x: 300, y: 540, params: { shape: 'box', y: 84, width: 190, height: 6, depth: 140, round: 0.5, colour: [0.8, 0.8, 0.82] } },
        v1: { type: 'volumecombine', x: 560, y: 400 },
        v2: { type: 'volumecombine', x: 820, y: 520 },
        c1: { type: 'cameraview', x: 560, y: 660, params: { turn: 22, tilt: -12, distance: 240, fog: 0 } },
        s1: { type: 'volumesurface', x: 820, y: 60, params: { steps: '128', grid: 'picture' } },
        s2: { type: 'volumesurface', x: 820, y: 280, params: { steps: '128', grid: 'picture' } },
        g1: { type: 'surface', x: 1080, y: 60, params: { clear: 0.92, rough: 0.3, fresnel: 0.8, refraction: 0, reach: 60 } },
        l1: { type: 'lightsrc', x: 1080, y: 660, params: { x: 30, y: -10, height: 80, radius: 130, colour: [1.0, 0.94, 0.85], intensity: 1.5, softness: 0.4 } },
        n5: { type: 'shade', x: 1340, y: 280, params: { reflections: 0.2, matte: 0.8, bounce: 1, denoise: 1, edges: 'smooth', tone: 'film', glass: 'real', glassShadow: 'clear', index: 1.5, environment: [0.5, 0.52, 0.56], ambient: 0.4 } },
        n6: { type: 'output', x: 1600, y: 280 },
      },
      wires: [w('t1', 'out', 'e1', 'distance'), w('t2', 'out', 'e2', 'distance'), w('e2', 'out', 'v1', 'a'), w('f1', 'out', 'v1', 'b'), w('v1', 'out', 'v2', 'a'), w('e1', 'out', 'v2', 'b'),
        w('e1', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('v1', 'out', 's2', 'volume'), w('c1', 'out', 's2', 'camera'),
        w('s1', 'surface', 'g1', 'surface'), w('g1', 'surface', 'n5', 'surface'), w('s2', 'surface', 'n5', 'surface2'),
        w('v2', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  caustics: {
    title: 'Rays: caustics, the light that glass bends together',
    // A ball, a ring and a pill of glass on a floor, under one Light. "glass caustics" of the Shade follows the light of
    // that lamp through the glass: the ball draws it into a spot, the ring into a bright curve, and where the light was
    // taken from the shadow is dark. Drag the lamp on the canvas, or set "index" of the Shade (1 bends nothing). With
    // "glass caustics" at 0 the glass throws the shadow of something closed; take the slider away (right click, reset)
    // for the light that goes straight through.
    graph: {
      format: 2,
      nodes: {
        b1: { type: 'shape3d', x: 40, y: 60, params: { width: 26, x: 34, y: 68, z: 14, colour: [0.8, 0.93, 0.97] } },
        b2: { type: 'shape3d', x: 40, y: 240, params: { shape: 'torus', width: 40, height: 40, depth: 11, x: 62, y: 62, z: -8, turn: 35, colour: [0.98, 0.8, 0.55] } },
        b3: { type: 'shape3d', x: 40, y: 420, params: { shape: 'capsule', width: 10, height: 34, x: 50, y: 64, z: 40, colour: [0.75, 0.95, 0.8] } },
        f1: { type: 'shape3d', x: 40, y: 600, params: { shape: 'box', y: 84, width: 220, height: 6, depth: 170, round: 0.5, colour: [0.8, 0.8, 0.82] } },
        v1: { type: 'volumecombine', x: 300, y: 150 },
        v2: { type: 'volumecombine', x: 300, y: 330 },
        v3: { type: 'volumecombine', x: 560, y: 500 },
        c1: { type: 'cameraview', x: 560, y: 680, params: { turn: 14, tilt: -24, distance: 250, fog: 0 } },
        s1: { type: 'volumesurface', x: 820, y: 60, params: { steps: '128', grid: 'picture' } },
        s2: { type: 'volumesurface', x: 820, y: 280, params: { steps: '128', grid: 'picture' } },
        g1: { type: 'surface', x: 1080, y: 60, params: { clear: 0.95, rough: 0.12, fresnel: 0.8, refraction: 0, reach: 160 } },
        l1: { type: 'lightsrc', x: 1080, y: 680, params: { x: 24, y: -30, height: 70, radius: 170, colour: [1.0, 0.95, 0.88], intensity: 1.6, softness: 0.08 } },
        n5: { type: 'shade', x: 1340, y: 280, params: { edges: 'smooth', tone: 'film', glass: 'real', glassShadow: 'clear', glassCaustics: 1, index: 1.5, environment: [0.5, 0.52, 0.56], ambient: 0.35 } },
        n6: { type: 'output', x: 1600, y: 280 },
      },
      wires: [w('b1', 'out', 'v1', 'a'), w('b2', 'out', 'v1', 'b'), w('v1', 'out', 'v2', 'a'), w('b3', 'out', 'v2', 'b'), w('v2', 'out', 'v3', 'a'), w('f1', 'out', 'v3', 'b'),
        w('v2', 'out', 's1', 'volume'), w('c1', 'out', 's1', 'camera'), w('f1', 'out', 's2', 'volume'), w('c1', 'out', 's2', 'camera'),
        w('s1', 'surface', 'g1', 'surface'), w('g1', 'surface', 'n5', 'surface'), w('s2', 'surface', 'n5', 'surface2'),
        w('v3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  splash: {
    title: 'Fluid 3D: water that falls on a ball',
    // A block of points falls as water (Fluid 3D) on the Shape 3D in its "world", and comes to rest. After four seconds
    // the ball starts to move through it. A Fluid Surface makes one liquid of the points, and one Shade lights it with
    // the ball. Try "gravity", "viscosity" and "cohesion" of the Fluid 3D, and other keys on "x" of the ball.
    graph: {
      format: 2, duration: 8,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 50000, x: 50, y: 30, width: 50, height: 30, depth: 44, size: 9, colour: [0.25, 0.62, 0.86] } },
        s1: { type: 'shape3d', x: 40, y: 400, params: { y: 78, width: 26, colour: [1.0, 0.42, 0.16] }, keys: { x: [{ f: 0, v: 50 }, { f: 240, v: 50 }, { f: 300, v: 35 }, { f: 390, v: 65 }, { f: 480, v: 50 }] } },
        n2: { type: 'fluid3d', x: 300, y: 80, params: { cohesion: 0.4, resolution: '48', width: 74, height: 90, depth: 90 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 20, tilt: -20, distance: 290, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 22, y: 5, height: 80, radius: 160, colour: [1.0, 0.95, 0.86], intensity: 2 } },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 34, reach: 200 } },
        n4: { type: 'volumesurface', x: 560, y: 400 },
        n5: { type: 'shade', x: 820, y: 240 },
        n6: { type: 'output', x: 1080, y: 240 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('s1', 'out', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('s1', 'out', 'n4', 'volume'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n4', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('n4', 'surface', 'n5', 'surface2'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  watersky: {
    title: 'Water under a sky: a panorama, mirrored and seen through',
    // The surroundings are one picture, a panorama: here a Kernel that paints a sky with a low sun over dark ground.
    // It goes into "around" of the Shade, which mirrors it in the water and the ball, and through a Panorama node
    // (the same sky as a backdrop, seen through the Camera) into "behind", so the clear water bends that same sky.
    // Turn the Camera: the sky stays where it is. Put an Image with a 360 photo in place of the Kernel, or a Blur
    // behind it for a dull mirror. "reflections" of the Shade is how much of a mirror everything is.
    graph: {
      format: 2, duration: 8,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 50000, x: 50, y: 33, width: 52, height: 42, depth: 50, size: 9, colour: [0.78, 0.945, 0.99] } },
        s1: { type: 'shape3d', x: 40, y: 400, params: { y: 70, width: 23, colour: [1.0, 0.42, 0.16] } },
        n2: { type: 'fluid3d', x: 300, y: 80, params: { cohesion: 0.3, resolution: '48', width: 68, height: 78, depth: 72, calm: 1.3, viscosity: 1 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 16, tilt: -6, distance: 290, fog: 0, zoom: 0.88 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 22, y: 5, height: 80, radius: 160, colour: [1.0, 0.9, 0.75], intensity: 1.2 } },
        sky: { type: 'kernel', x: 300, y: 860, params: { code: `// A panorama: across is once around, the middle row is the horizon.
let u: vec2f = p / U.grid;
let up: f32 = (0.5 - u.y) * 3.14159265;
let round: f32 = (u.x - 0.5) * 6.2831853;
let sun: f32 = exp(-3.0 * (round + 0.6) * (round + 0.6));
let low: vec3f = mix(vec3f(0.83, 0.84, 0.86), vec3f(1.25, 0.85, 0.5), sun);
let air: vec3f = mix(low, vec3f(0.09, 0.21, 0.4), smoothstep(0.0, 0.7, up));
var col: vec3f = mix(vec3f(0.16, 0.17, 0.2), air, smoothstep(-0.05, 0.02, up));
col = col + vec3f(1.0, 0.8, 0.5) * 3.0 * exp(-400.0 * ((round + 0.6) * (round + 0.6) + (up - 0.12) * (up - 0.12)));
return vec4f(col, 1.0);` } },
        bg: { type: 'panorama', x: 560, y: 860 },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 28, size: 1.9, join: 50, close: 40, reach: 1100, clear: 0.97, refraction: 40, haze: 0, gloss: 0.6, fresnel: 1.5 } },
        n4: { type: 'volumesurface', x: 560, y: 400 },
        n5: { type: 'shade', x: 820, y: 240, params: { ambient: 0.15, environment: [0.4, 0.5, 0.6], reflections: 0.12, index: 1.33 } },
        mix: { type: 'blend', x: 1080, y: 240, params: { mode: 'over' } },
        n6: { type: 'output', x: 1340, y: 240 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('s1', 'out', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('s1', 'out', 'n4', 'volume'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n4', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('n4', 'surface', 'n5', 'surface2'), w('l1', 'light', 'n5', 'light'), w('s1', 'out', 'n5', 'world'),
        w('sky', 'out', 'n5', 'around'), w('sky', 'out', 'bg', 'source'), w('c1', 'out', 'bg', 'camera'), w('bg', 'out', 'n5', 'behind'),
        w('bg', 'out', 'mix', 'a'), w('n5', 'out', 'mix', 'b'), w('mix', 'out', 'n6', 'source')],
    },
  },
  waterfloor: {
    title: 'Water on a floor: its shadow, and the light it bends',
    // The water of "Water under a sky" stands on a floor (a flat Shape 3D, shown by a Volume Surface). The Shade sends its
    // rays to the lamps through a Points to Density of the water, wired into "smoke": "smoke" is how dark the shadow of the
    // water is, and "caustics" how much the water bends the light, which gives the bright lines on the floor and on the ball.
    // Set "caustics" to 0 for the shadow alone, or "smoke" to 0 for the bent light without a shadow.
    graph: {
      format: 2, duration: 8,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 50000, x: 50, y: 33, width: 52, height: 42, depth: 50, size: 9, colour: [0.78, 0.945, 0.99] } },
        s1: { type: 'shape3d', x: 40, y: 400, params: { y: 70, width: 23, colour: [1.0, 0.42, 0.16] } },
        n2: { type: 'fluid3d', x: 300, y: 80, params: { cohesion: 0.3, resolution: '48', width: 68, height: 78, depth: 72, calm: 1.3, viscosity: 1 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 16, tilt: -6, distance: 290, fog: 0, zoom: 0.88 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 22, y: 5, height: 80, radius: 160, colour: [1.0, 0.9, 0.75], intensity: 1.2 } },
        sky: { type: 'kernel', x: 300, y: 860, params: { code: `// A panorama: across is once around, the middle row is the horizon.
let u: vec2f = p / U.grid;
let up: f32 = (0.5 - u.y) * 3.14159265;
let round: f32 = (u.x - 0.5) * 6.2831853;
let sun: f32 = exp(-3.0 * (round + 0.6) * (round + 0.6));
let low: vec3f = mix(vec3f(0.83, 0.84, 0.86), vec3f(1.25, 0.85, 0.5), sun);
let air: vec3f = mix(low, vec3f(0.09, 0.21, 0.4), smoothstep(0.0, 0.7, up));
var col: vec3f = mix(vec3f(0.16, 0.17, 0.2), air, smoothstep(-0.05, 0.02, up));
col = col + vec3f(1.0, 0.8, 0.5) * 3.0 * exp(-400.0 * ((round + 0.6) * (round + 0.6) + (up - 0.12) * (up - 0.12)));
return vec4f(col, 1.0);` } },
        bg: { type: 'panorama', x: 560, y: 860 },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 28, size: 1.9, join: 50, close: 40, reach: 1100, clear: 0.97, refraction: 40, haze: 0, gloss: 0.6, fresnel: 1.5 } },
        n4: { type: 'volumesurface', x: 560, y: 400 },
        gr: { type: 'shape3d', x: 40, y: 560, params: { shape: 'box', y: 93, width: 300, height: 4, depth: 300, colour: [0.75, 0.72, 0.68] } },
        gs: { type: 'volumesurface', x: 560, y: 560 },
        un: { type: 'volumecombine', x: 300, y: 400, params: { mode: 'union' } },
        den: { type: 'pointstodensity', x: 560, y: -80, params: { resolution: '64', width: 68, height: 78, depth: 72 } },
        n5: { type: 'shade', x: 820, y: 240, params: { ambient: 0.15, environment: [0.4, 0.5, 0.6], reflections: 0.12, index: 1.33, smokeDensity: 2, caustics: 4 } },
        mix: { type: 'blend', x: 1080, y: 240, params: { mode: 'over' } },
        n6: { type: 'output', x: 1340, y: 240 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('s1', 'out', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('s1', 'out', 'n4', 'volume'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n4', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('n4', 'surface', 'n5', 'surface2'), w('l1', 'light', 'n5', 'light'), w('s1', 'out', 'un', 'a'), w('gr', 'out', 'un', 'b'), w('un', 'out', 'n5', 'world'), w('gr', 'out', 'gs', 'volume'), w('c1', 'out', 'gs', 'camera'), w('gs', 'surface', 'n5', 'surface3'),
        w('n2', 'out', 'den', 'points'), w('den', 'out', 'n5', 'smoke'),
        w('sky', 'out', 'n5', 'around'), w('sky', 'out', 'bg', 'source'), w('c1', 'out', 'bg', 'camera'), w('bg', 'out', 'n5', 'behind'),
        w('bg', 'out', 'mix', 'a'), w('n5', 'out', 'mix', 'b'), w('mix', 'out', 'n6', 'source')],
    },
  },
  waterletters: {
    title: 'Fluid 3D: letters of water that fall into a glass',
    // Scatter fills the letters of a Text with points, and "depth" makes them solid letters. The Fluid 3D lets them fall
    // as water. "Glass and ball" is a subnet: open it to see the two shapes the water runs into, and the look of the glass.
    // Type another word in the Text, or move the camera.
    graph: {
      format: 2, duration: 8,
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'H2O', size: 25, weight: 900, y: 14, letters: 'never' } },
        n1: { type: 'scatter', x: 300, y: 80, params: { count: 65000, depth: 24, size: 7, colour: [0.2, 0.6, 0.9] } },
        g1: { type: 'subnet', title: 'Glass and ball', x: 300, y: 400, params: {}, graph: {
          nodes: {
            in: { type: 'subin', x: 40, y: 240, ports: [{ name: 'camera' }], knobs: [] },
            cup: { type: 'shape3d', x: 40, y: 400, params: { shape: 'cup', y: 64, width: 64, height: 56, wall: 4, colour: [0.85, 0.95, 1.0] } },
            ball: { type: 'shape3d', x: 40, y: 640, params: { y: 74, width: 24, colour: [1.0, 0.42, 0.16] } },
            both: { type: 'volumecombine', x: 340, y: 640 },
            cupview: { type: 'volumesurface', x: 340, y: 80 },
            ballview: { type: 'volumesurface', x: 340, y: 360 },
            glass: { type: 'surface', x: 640, y: 80, params: { clear: 1, refraction: 8, fresnel: 0.8 } },
            out: { type: 'subout', x: 940, y: 360, ports: [{ name: 'world' }, { name: 'glass' }, { name: 'ball' }] },
          },
          wires: [w('cup', 'out', 'both', 'a'), w('ball', 'out', 'both', 'b'), w('cup', 'out', 'cupview', 'volume'), w('ball', 'out', 'ballview', 'volume'), w('in', 'camera', 'cupview', 'camera'), w('in', 'camera', 'ballview', 'camera'),
            w('cupview', 'surface', 'glass', 'surface'), w('both', 'out', 'out', 'world'), w('glass', 'surface', 'out', 'glass'), w('ballview', 'surface', 'out', 'ball')],
        } },
        n2: { type: 'fluid3d', x: 560, y: 80, params: { cohesion: 0.4, resolution: '64', width: 60, height: 120, depth: 90 } },
        c1: { type: 'cameraview', x: 40, y: 620, params: { turn: 15, tilt: -18, distance: 300, fog: 0 } },
        b1: { type: 'rampgen', x: 820, y: 460, params: { type: 'radial', size: 150, low: [0.30, 0.38, 0.48], high: [0.03, 0.04, 0.08] } },
        n3: { type: 'fluidsurface', x: 820, y: 80, params: { smooth: 30, reach: 200, clear: 0.2, join: 15 } },
        n4: { type: 'shade', x: 1080, y: 240 },
        n5: { type: 'output', x: 1340, y: 240 },
      },
      wires: [w('t1', 'out', 'n1', 'mask'), w('n1', 'out', 'n2', 'source'), w('g1', 'world', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'g1', 'camera'),
        w('n3', 'surface', 'n4', 'surface'), w('g1', 'glass', 'n4', 'surface2'), w('g1', 'ball', 'n4', 'surface3'), w('b1', 'out', 'n4', 'behind'), w('n4', 'out', 'n5', 'source')],
    },
  },
  ember: {
    title: 'Volumes: a glowing ball inside a dark cloud',
    // The reference scene for smoke: a small ball that glows moves through a large cloud, with no floor. Two Clouds, one
    // cut out of the other, fill the Smoke 3D in the first forty steps ("amount" has keys); after that the smoke only
    // drifts. The ball goes into "world" of the Smoke 3D, so it pushes the smoke aside, and a Light travels with it and
    // lights the smoke from inside. A second Light stands beside the cloud, high on the right and a little behind it, so
    // every puff has a light and a dark side. The depth comes from that and from three values of the Volume Render: a high
    // "density" (what is in front covers what is behind), a "shadow" above 1, and a low "scatter" (the shadows stay dark).
    // "carry" of the Smoke 3D is on crisp, so the cloud keeps rolling, and "pressure" on two sizes makes that cheap: set
    // "resolution" to 192 for finer wisps, at about three times the work. A Volume Detail behind it eats wisps out of the
    // edges with a noise that travels with the smoke, and a Volume Cache of 256 cells keeps that for the Volume Render.
    // The Volume Render adds its lamps up as light ("tone" on open), and the Tone Map at the end bends the sum as film does.
    graph: {
      format: 2, duration: 16,
      nodes: {
        s1: { type: 'shape3d', x: 40, y: 80, params: { x: 50, y: 52, width: 105, height: 105, depth: 105 } },
        s2: { type: 'cloud', x: 300, y: 80, params: { amount: 1, soft: 90, billow: 260, scale: 36, layers: '5', seed: 3 } },
        s3: { type: 'shape3d', x: 40, y: 230, params: { x: 50, y: 52, width: 90, height: 90, depth: 90 } },
        s4: { type: 'cloud', x: 300, y: 230, params: { amount: 1, soft: 50, billow: 520, scale: 15, layers: '4', seed: 11 } },
        s5: { type: 'volumecombine', x: 560, y: 150, params: { mode: 'subtract' } },
        n1: { type: 'shape3d', x: 40, y: 400, params: { x: 50, y: 54, width: 5.5 }, drives: { ...EMBER_PATH, z: EMBER_Z } },
        n2: { type: 'smoke3d', x: 820, y: 80, params: { resolution: '128', carry: 'crisp', pressure: 'two sizes', ...EMBER_BOX, rise: 40, curl: 3, fade: 60, eddies: 140, scale: 30, drag: 0.25, layers: '2' },
          keys: { amount: [{ f: 0, v: 0.8, to: 'constant' }, { f: 40, v: 0.02 }] } },
        d1: { type: 'volumedetail', x: 1080, y: 80, params: { erosion: 0.7, core: 0.1, grain: 0.5, turbulence: 8, scale: 5, hold: 2.5, ...EMBER_BOX } },
        d2: { type: 'volumecache', x: 1340, y: 80, params: { keep: 'density', resolution: '256', ...EMBER_BOX } },
        n3: { type: 'volumerender', x: 1600, y: 80, params: { density: 6, colour: [0.86, 0.88, 0.92], shadow: 3, scatter: 0.15, bounces: 'spread', spread: 0.3, sky: 'on', forward: 0.4, ambient: 0.06, environment: [0.35, 0.5, 1.0], steps: '256', lightGrid: '96', tone: 'open', ...EMBER_BOX } },
        g1: { type: 'glow', x: 1860, y: 80, params: { radius: 220, exposure: 0.35, threshold: 0.7, falloff: 1.2, blend: 'screen', outer: [1.0, 0.6, 0.3] } },
        t1: { type: 'tonemap', x: 2120, y: 80, params: { exposure: 0, light: 'linear' } },
        n4: { type: 'output', x: 2380, y: 80 },
        c1: { type: 'cameraview', x: 40, y: 760, params: { distance: 230, zoom: 1.2 }, drives: { turn: { source: 'time', shape: 'expression', expr: '10 * sin(t * 0.2)' } } },
        l1: { type: 'lightsrc', x: 300, y: 760, params: { x: 95, y: -5, height: -15, radius: 160, intensity: 1.6, softness: 0.2, colour: [0.72, 0.85, 1.0] } },
        l2: { type: 'lightsrc', x: 560, y: 760, params: { x: 50, y: 54, height: 0, radius: 17, intensity: 6, colour: [1.0, 0.6, 0.22], shadows: 'off' }, drives: { ...EMBER_PATH, height: EMBER_Z } },
        b1: { type: 'volumesurface', x: 300, y: 400, params: { grid: 'fine' } },
        b2: { type: 'colour', x: 300, y: 560, params: { colour: [1.0, 0.64, 0.25] } },
        b3: { type: 'blend', x: 560, y: 400 },
        b4: { type: 'glow', x: 820, y: 440, params: { radius: 70, exposure: 0.9, threshold: 0 } },
      },
      wires: [w('s1', 'out', 's2', 'volume'), w('s2', 'out', 's5', 'a'), w('s3', 'out', 's4', 'volume'), w('s4', 'out', 's5', 'b'), w('s5', 'out', 'n2', 'source'), w('n1', 'out', 'n2', 'world'), w('n2', 'out', 'd1', 'volume'), w('d1', 'out', 'd2', 'volume'), w('d2', 'out', 'n3', 'volume'), w('n1', 'out', 'n3', 'world'),
        w('n3', 'out', 'g1', 'source'), w('g1', 'out', 't1', 'source'), w('t1', 'out', 'n4', 'source'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'b1', 'camera'), w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n3', 'light'),
        w('n1', 'out', 'b1', 'volume'), w('b2', 'out', 'b3', 'b'), w('b1', 'mask', 'b3', 'mask'), w('b3', 'out', 'b4', 'source'), w('b4', 'out', 'n3', 'behind'), w('b1', 'depth', 'n3', 'depth')],
    },
  },
  flame: {
    title: 'Volumes: a fire, and the smoke it leaves',
    // A flat ball gives smoke that is hot ("heat" of the Smoke 3D is on). Heat rises harder than smoke and is gone in
    // half a second ("cool"), so there is a flame at the source and dark smoke above it. The Volume Render makes what is
    // hot glow (its tab Glow), and the glow lights the smoke around it. A Volume Detail and a Volume Cache give the smoke
    // its wisps; a Glow makes the flame bloom, and a Tone Map keeps the hot core from clipping to flat white.
    // All of it adds up as light ("tone" of the Volume Render on open, "light" of the Tone Map on linear). The lamp is a warm
    // white: blue light on smoke that glows red would turn it pink.
    graph: {
      format: 2, duration: 12,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { x: 50, y: 90, width: 15, height: 6, depth: 15 } },
        n2: { type: 'smoke3d', x: 300, y: 80, params: { resolution: '128', carry: 'crisp', pressure: 'two sizes', heat: 'on', warmth: 1.6, cool: 0.55, lift: 2600, amount: 7, rise: 250, curl: 4, fade: 4, eddies: 500, ...FLAME_BOX } },
        n3: { type: 'volumedetail', x: 560, y: 80, params: { erosion: 0.6, core: 0.2, grain: 0.4, turbulence: 6, scale: 5, hold: 0.5, ...FLAME_BOX } },
        n4: { type: 'volumecache', x: 820, y: 80, params: { keep: 'density', resolution: '256', ...FLAME_BOX } },
        n5: { type: 'volumerender', x: 1080, y: 80, params: { density: 4, colour: [0.55, 0.53, 0.5], shadow: 1.6, scatter: 0.3, ambient: 0.03, glow: 10, glowLight: 0.4, glowColour: [1.0, 0.6, 0.18], steps: '128', lightGrid: '64', dither: 'settle', tone: 'open', ...FLAME_BOX } },
        n6: { type: 'glow', x: 1340, y: 80, params: { radius: 160, exposure: 0.6, threshold: 0.6, falloff: 1.2, blend: 'screen', outer: [1.0, 0.5, 0.2] } },
        t1: { type: 'tonemap', x: 1600, y: 80, params: { exposure: -0.2, light: 'linear' } },
        n7: { type: 'output', x: 1860, y: 80 },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 10, y: 20, height: 40, radius: 200, intensity: 1, colour: [1.0, 0.95, 0.88] } },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'volume'), w('n3', 'out', 'n4', 'volume'), w('n4', 'out', 'n5', 'volume'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source'), w('n6', 'out', 't1', 'source'), w('t1', 'out', 'n7', 'source')],
    },
  },
  solid: {
    title: 'Volumes: solid letters, and points that fall on them',
    // A volume is a shape in space. Extrude gives the letters a thickness, a Shape 3D adds a sphere, and a Volume
    // Combine joins them. Volume Surface walks a ray to that shape for every cell and gives a depth and a normal, which
    // a Shade lights. The same volume goes into Point Collide: the points fall on the letters and on the sphere. A Depth
    // Composite puts the points and the solid together, each in front of the other where it is nearer.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'text', x: 40, y: 60, params: { text: 'bb', size: 45, weight: 800, letters: 'never' } },
        n2: { type: 'extrude', x: 300, y: 60, params: { depth: 22, round: 4, grid: 'full', edge: 'smooth' } },
        n3: { type: 'shape3d', x: 300, y: 260, params: { x: 78, y: 66, z: 6, width: 24 } },
        n4: { type: 'volumecombine', x: 560, y: 160 },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: 24, tilt: 10, distance: 220, fog: 0 } },
        n5: { type: 'volumesurface', x: 820, y: 160, params: { steps: '128', grid: 'fine' } },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 22, y: 10, height: 80, radius: 140, colour: [1.0, 0.95, 0.85], intensity: 2 } },
        n6: { type: 'shade', x: 1080, y: 160, params: { gloss: 1.5 } },
        p1: { type: 'pattern3d', x: 40, y: 640, params: { pattern: 'random', count: 6000, y: 4, width: 150, height: 6, depth: 34, size: 3.5, colour: [0.3, 0.7, 1.0] } },
        p2: { type: 'pointsbegin', x: 300, y: 640, block: 'p5', params: { count: 6000, life: 5, variation: 0.8 } },
        p3: { type: 'pointforce', x: 560, y: 640, params: { y: 260 } },
        p4: { type: 'pointcollide', x: 820, y: 640, params: { bounce: 0.35, slide: 0.98 } },
        p5: { type: 'pointsend', x: 1080, y: 640 },
        p6: { type: 'renderpoints', x: 1340, y: 640, params: { blend: 'depth', soft: 0.2 } },
        n7: { type: 'depthcomposite', x: 1340, y: 300 },
        n8: { type: 'output', x: 1600, y: 300 },
      },
      wires: [w('n1', 'out', 'n2', 'distance'), w('n2', 'out', 'n4', 'a'), w('n3', 'out', 'n4', 'b'), w('n4', 'out', 'n5', 'volume'), w('c1', 'out', 'n5', 'camera'),
        w('n5', 'depth', 'n6', 'depth'), w('n5', 'normal', 'n6', 'normal'), w('l1', 'light', 'n6', 'light'),
        w('p1', 'out', 'p2', 'source'), w('p2', 'out', 'p3', 'points'), w('p3', 'out', 'p4', 'points'), w('n4', 'out', 'p4', 'volume'), w('p4', 'out', 'p5', 'points'),
        w('p5', 'out', 'p6', 'points'), w('c1', 'out', 'p6', 'camera'),
        w('n6', 'out', 'n7', 'a'), w('n5', 'depth', 'n7', 'depthA'), w('p6', 'out', 'n7', 'b'), w('p6', 'depth', 'n7', 'depthB'), w('n7', 'out', 'n8', 'source')],
    },
  },
  ramp: {
    title: 'Ramp: a shape in colours, and a noise mapped to colours',
    // One Ramp node does both. With nothing wired in it draws its own shape through the stops of the
    // bar ("type"); with a Mono in "source" it maps that picture through the same kind of bar.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'rampgen', x: 300, y: 60, params: { type: 'radial', size: 140, stops: '4', low: [1.0, 0.9, 0.6], colour1: [1.0, 0.45, 0.2], at1: 0.3, colour2: [0.35, 0.1, 0.4], at2: 0.65, high: [0.02, 0.02, 0.06] } },
        n2: { type: 'noise', x: 40, y: 300, params: { basis: 'simplex', scale: 260, speed: 0.15 } },
        n3: { type: 'rampgen', x: 300, y: 300, params: { stops: '4', low: [0.0, 0.0, 0.0], colour1: [0.0, 0.0, 0.0], at1: 0.45, colour2: [0.2, 0.6, 1.0], at2: 0.7, high: [1.0, 1.0, 1.0] } },
        n4: { type: 'blend', x: 560, y: 160, params: { mode: 'add', amount: 0.6 } },
        n5: { type: 'output', x: 820, y: 160 },
      },
      wires: [w('n2', 'out', 'n3', 'source'), w('n1', 'out', 'n4', 'a'), w('n3', 'out', 'n4', 'b'), w('n4', 'out', 'n5', 'source')],
    },
  },
  logo: {
    title: 'Curves: an SVG file through the effects',
    // SVG In reads the file as curves. They turn and scale as lines, so they stay sharp; Rasterize makes the
    // picture of them, and from there every other node works. Choose your own file in SVG In.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'svgin', x: 40, y: 120, params: { src: LOGO, size: 62 } },
        n2: { type: 'lfo', x: 40, y: 340, params: { shape: 'sine', speed: 0.1, min: -20, max: 20 } },
        n3: { type: 'curvetransform', x: 300, y: 120, ports: ['turn'] },
        n4: { type: 'rasterize', x: 560, y: 120 },
        n5: { type: 'glow', x: 820, y: 120, params: { radius: 160, exposure: 0.12, threshold: 0.2 } },
        n6: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('n1', 'out', 'n3', 'curves'), w('n2', 'out', 'n3', 'p:turn'), w('n3', 'out', 'n4', 'curves'), w('n4', 'out', 'n5', 'source'), w('n5', 'out', 'n6', 'source')],
    },
  },
  letterpoints: {
    title: 'Letters as points: one dot per letter',
    // "points" of a Text gives one point per letter. The block holds as many as there are letters ("number: as source"),
    // and the Point Target springs each one to the place of its letter now: type another text, or change the font or
    // the size, and the dots fly there. The Point Style reads which word a letter is in, by name.
    graph: {
      format: 2,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'one point\nper letter', size: 22, weight: 800, letters: 'always' } },
        be: { type: 'pointsbegin', x: 300, y: 120, block: 'en', params: { number: 'as source', life: 0 } },
        ta: { type: 'pointtarget', x: 560, y: 120, params: { to: 'points', stiffness: 60, damping: 6 } },
        en: { type: 'pointsend', x: 820, y: 120, params: { drag: 0 } },
        st: { type: 'pointstyle', x: 1080, y: 120, params: { by: 'name', name: 'word', high: 3, colour: [1.0, 0.3, 0.1], tint: 1 } },
        rp: { type: 'renderpoints', x: 1340, y: 120, params: { blend: 'over', scale: 0.6 } },
        ou: { type: 'output', x: 1600, y: 120 },
      },
      wires: [w('te', 'points', 'be', 'source'), w('be', 'out', 'ta', 'points'), w('te', 'points', 'ta', 'target'), w('ta', 'out', 'en', 'points'), w('en', 'out', 'st', 'points'), w('st', 'out', 'rp', 'points'), w('rp', 'out', 'ou', 'source')],
    },
  },
  kinetic: {
    title: 'Kinetic type: letters that let go and come back',
    // Render Type puts the letters of the Text on their points again, so whatever moves the points moves real, sharp
    // letters. In the block a curl noise blows them away in gusts (the LFO on "mask"), and the Point Target springs
    // each one back to its place. The Math turns a letter by how fast it flies. Type another text: nothing else changes.
    graph: {
      format: 2,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'letters\nlet go', size: 24, weight: 800 } },
        lf: { type: 'lfo', x: 40, y: 360, params: { shape: 'sine' } },
        be: { type: 'pointsbegin', x: 300, y: 120, block: 'en', params: { number: 'as source', life: 0 } },
        fo: { type: 'pointforce', x: 560, y: 120, params: { y: 0, noise: 'curl', push: 3000, nscale: 400 } },
        ta: { type: 'pointtarget', x: 820, y: 120, params: { to: 'points', stiffness: 30, damping: 5 } },
        en: { type: 'pointsend', x: 1080, y: 120, params: { drag: 0 } },
        ma: { type: 'math', x: 1340, y: 120, params: { on: 'speed', unit: 1000, op: 'multiply', value: 0.15, to: 'turn' } },
        ty: { type: 'rendertype', x: 1600, y: 120 },
        ou: { type: 'output', x: 1860, y: 120 },
      },
      wires: [w('te', 'points', 'be', 'source'), w('be', 'out', 'fo', 'points'), w('lf', 'out', 'fo', 'mask'), w('fo', 'out', 'ta', 'points'), w('te', 'points', 'ta', 'target'),
        w('ta', 'out', 'en', 'points'), w('en', 'out', 'ma', 'a'), w('ma', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  stagger: {
    title: 'Stagger: letters that come in one after another',
    // Stagger gives every letter its own moment ("t", from 0 to 1) and the Point Style makes the movement: at 0 a letter
    // is lower, turned, small and gone, at 1 it stands in its place. Another text takes just as long. To play it
    // on a click, wire the "click" of a Pointer into "time" and set "then" to "stay".
    graph: {
      format: 2,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'one after\nanother', size: 20, weight: 800 } },
        sg: { type: 'stagger', x: 300, y: 120, params: { length: 1.6, overlap: 0.75, ease: 'overshoot', then: 'back and again', rest: 1 } },
        st: { type: 'pointstyle', x: 560, y: 120, params: { by: 'name', name: 't', low: 1, high: 0, size: 0.4, turn: -40, movey: 120, opacity: 0 } },
        ty: { type: 'rendertype', x: 820, y: 120, params: { pivot: 'baseline' } },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('te', 'points', 'sg', 'points'), w('sg', 'out', 'st', 'points'), w('st', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  fit: {
    title: 'Any screen: a title that finds its own size',
    // "fit" makes the text as large as its box allows, in every format: choose another one above the canvas. The Point
    // Style counts in "own size", so the letters come from just as far away, measured in letters. Choose a font of your
    // own under "file" of the Text.
    graph: {
      format: 2,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'any screen\nany font', fit: 'box', width: 84, height: 70, weight: 900, leading: 0.95 } },
        sg: { type: 'stagger', x: 300, y: 120, params: { order: 'centre', length: 1.8, overlap: 0.7, ease: 'ease out', then: 'back and again', rest: 1.2 } },
        st: { type: 'pointstyle', x: 560, y: 120, params: { by: 'name', name: 't', low: 1, high: 0, size: 0.6, movey: 80, opacity: 0, unit: 'own size' } },
        ty: { type: 'rendertype', x: 820, y: 120, params: { pivot: 'baseline' } },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('te', 'points', 'sg', 'points'), w('sg', 'out', 'st', 'points'), w('st', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  layout: {
    title: 'Layout: a title, a menu and a picture in blocks',
    // The Layout divides the canvas, every other node only names its block ("in"). Select the Layout and drag the borders in
    // the picture, or choose another format above the canvas: the title finds its size in its block, the menu stays at the
    // bottom left of its own, and the colours fill theirs. On a tall screen the blocks glide to a second arrangement ("tall").
    graph: {
      format: 2,
      nodes: {
        la: { type: 'layout', x: 40, y: 40, params: { rows: 'row\n  column 3\n    title 3\n    menu 1 min 60\n  picture 2', gap: 3, pad: 5, tall: 'column\n  picture 3\n  title 2\n  menu 0.6 min 40' } },
        no: { type: 'noise', x: 40, y: 260, params: { scale: 260, speed: 0.2, detail: 0.5 } },
        ra: { type: 'rampgen', x: 300, y: 260, params: { low: [0.05, 0.08, 0.3], high: [1.0, 0.55, 0.25] } },
        sh: { type: 'shape', x: 300, y: 420, params: { shape: 'box', in: 'picture', fit: 'fill', round: 0.12 } },
        ma: { type: 'math', x: 560, y: 260, params: { op: 'multiply' } },
        te: { type: 'text', x: 560, y: 440, params: { text: 'one design\nevery screen', in: 'title', fit: 'box', width: 100, height: 100, pin: 'left top', align: 'left', weight: 900, leading: 0.95 } },
        b1: { type: 'blend', x: 820, y: 260 },
        me: { type: 'text', x: 820, y: 440, params: { text: 'Work   About   Contact', in: 'menu', size: 30, width: 100, min: 16, max: 34, pin: 'left bottom', align: 'left', weight: 500 } },
        b2: { type: 'blend', x: 1080, y: 260 },
        ou: { type: 'output', x: 1340, y: 260 },
      },
      wires: [w('no', 'out', 'ra', 'source'), w('ra', 'out', 'ma', 'a'), w('sh', 'out', 'ma', 'b'), w('ma', 'out', 'b1', 'a'), w('te', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('me', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
    },
  },
  layoutsmoke: {
    title: 'Layout: smoke that flows around the block of the title',
    // The blocks of a Layout are material too. "mask" of the block "title" goes into "walls" of the Smoke, so the smoke
    // goes around it, whatever the format. Its place gives the lamp: "x" and "y" go into the Ramp behind it. Drag a border
    // of the Layout, or choose a tall format: the smoke, the glow and the words go along.
    graph: {
      format: 2,
      nodes: {
        la: { type: 'layout', x: 40, y: 60, params: { rows: 'row\n  left 1\n  column 3\n    air 1.1\n    title 1\n    floor 0.7\n  right 1', gap: 0, pad: 4, tall: 'left 0.2\nright 0.2\ntitle 0.7', block: 'title' } },
        so: { type: 'shape', x: 40, y: 380, params: { shape: 'box', x: 50, y: 99, width: 240, height: 10, edge: 60 } },
        sm: { type: 'smoke', x: 340, y: 60, params: { rise: 260, fade: 10 } },
        gl: { type: 'rampgen', x: 340, y: 340, ports: ['x', 'y'], params: { type: 'radial', size: 130, low: [1.0, 0.62, 0.3], high: [0.1, 0.14, 0.34] } },
        ma: { type: 'math', x: 640, y: 160, params: { op: 'multiply' } },
        te: { type: 'text', x: 640, y: 380, params: { text: 'flows around', in: 'title', fit: 'box', width: 88, height: 80, weight: 800 } },
        bl: { type: 'blend', x: 940, y: 160 },
        ou: { type: 'output', x: 1240, y: 160 },
      },
      wires: [w('la', 'mask', 'sm', 'walls'), w('so', 'out', 'sm', 'source'), w('la', 'x', 'gl', 'p:x'), w('la', 'y', 'gl', 'p:y'), w('sm', 'smoke', 'ma', 'a'), w('gl', 'out', 'ma', 'b'), w('ma', 'out', 'bl', 'a'), w('te', 'out', 'bl', 'b'), w('bl', 'out', 'ou', 'source')],
    },
  },
  layoutcomps: {
    title: 'Layout: three comps, each in a block of its own',
    // A Comp node with "in" stands in a block. With fit on "fill" the comp gets that block as its canvas: the smoke rises from
    // the bottom of its block, and "Card" has a Layout of its own that turns when its block is tall. Drag a border or choose
    // a tall format: the comps go on while they change size.
    graph: {
      format: 2,
      nodes: {
        la: { type: 'layout', x: 40, y: 60, params: { rows: 'row\n  smoke 2\n  column 1\n    card 1\n    marble 1', gap: 2, pad: 3, tall: 'column\n  card 1\n  smoke 2\n  marble 1' } },
        c1: { type: 'comp', x: 40, y: 300, params: { comp: 'Plume', in: 'smoke' } },
        c2: { type: 'comp', x: 40, y: 460, params: { comp: 'Marble', in: 'marble' } },
        c3: { type: 'comp', x: 40, y: 620, params: { comp: 'Card', in: 'card' } },
        b1: { type: 'blend', x: 340, y: 340 }, b2: { type: 'blend', x: 640, y: 460 }, ou: { type: 'output', x: 940, y: 460 },
      },
      wires: [w('c1', 'out', 'b1', 'a'), w('c2', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('c3', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
    },
  },
  letterwalk: {
    title: 'Point Walk: a sentence that walks away and becomes another',
    // Two Texts say where the sentence starts and where it goes. The Point Walk works out a way for every letter over a grid,
    // in straight lines, so that no two letters touch, and on the way they turn into the letters of the other Text ("letters"
    // of the Point Walk). The Letter Swap lets some of them show a wrong letter for a moment. Change the words in both Texts,
    // or drag them to another place.
    graph: {
      format: 2, duration: 18, loop: true,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'shall we go?', font: 'Arial, sans-serif', size: 9, align: 'left', x: 6, y: 12 } },
        to: { type: 'text', x: 40, y: 420, params: { text: 'look, we made it', font: 'Arial, sans-serif', size: 9, align: 'right', x: 94, y: 86 } },
        wa: { type: 'pointwalk', x: 300, y: 120, params: { speed: 5, apart: 2, letters: 'become the other text', start: 1, then: 'back and again' } },
        sw: { type: 'letterswap', x: 560, y: 120, params: { while: 'on the way', chance: 0.5 } },
        ty: { type: 'rendertype', x: 820, y: 120 },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('te', 'points', 'wa', 'points'), w('to', 'points', 'wa', 'target'), w('wa', 'out', 'sw', 'points'), w('sw', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  arrangements: {
    title: 'Kinetic type: three arrangements of one text, without keys',
    // One Text, one Stagger, and one Point Arrange that keeps the three arrangements as states: "Set" as it is set, "Steps"
    // as a staircase and "Chance" by chance. The Stagger gives every letter its moment, and with "then: go on" it counts on
    // from one state to the next, so another text, font or format needs no other work. Click a state on the Point Arrange to
    // stand still there and change it. Move the cursor through the ink, and hold W to see the way the letters went.
    graph: {
      format: 2, duration: 6, loop: true,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'BOP', font: 'Arial Black, Arial, sans-serif', weight: 900, leading: 1, fit: 'box', width: 80, height: 37, colour: [1, 0.951, 0.84] } },
        sg: { type: 'stagger', x: 300, y: 120, params: { start: 0.6, length: 1.3, overlap: 0.73, then: 'go on', rest: 0.7, ease: 'overshoot' } },
        ar: { type: 'pointarrange', x: 560, y: 120, params: { seed: 5, colour: [1, 0.31, 0.09], state: 0, stateby: 'name', statename: 't' },
          states: [{ name: 'Set', params: { across: 0, down: 0, scatter: 0, sizes: 0, tint: 0 } }, { name: 'Steps', params: { across: -25, down: 80, scatter: 0, sizes: 0, tint: 0.75 } }, { name: 'Chance', params: { across: 0, down: 0, scatter: 70, sizes: 0.5, tint: 0 } }] },
        ty: { type: 'rendertype', x: 820, y: 120, params: { letters: 'always' } },
        rp: { type: 'renderpoints', x: 820, y: 420, params: { shape: 'disc', grid: 'fine', soft: 0.12 } },
        mo: { type: 'cursor', x: 820, y: 720, params: { radius: 173 } },
        ink: { type: 'trail', x: 1080, y: 120, params: { grid: 'fine', fade: 0.26 } },
        pa: { type: 'trail', x: 1080, y: 420, params: { grid: 'fine', fade: 0.48 } },
        sh: { type: 'key', x: 1080, y: 720, params: { key: 'w' } },
        fi: { type: 'kernel', x: 1340, y: 120, params: { k1: 0.95, k2: 0.72, code: 'let echo: f32 = max(0.0, a.x - b.x);\nlet paper: vec3f = vec3f(0.052, 0.046, 0.052);\nlet heat: vec3f = mix(vec3f(0.43, 0.05, 0.14), vec3f(1.0, 0.25, 0.055), echo);\nlet steps: f32 = 3.0 + floor(k2 * 7.0);\nlet bands: f32 = floor(echo * steps) / steps;\nlet print: vec3f = mix(paper, heat, bands * k1);\nlet track: vec3f = mix(print, vec3f(0.26, 0.63, 1.0), d.x * min(c.x * 2.8, 1.0));\nreturn vec4f(track, 1.0);' } },
        ou: { type: 'output', x: 1600, y: 120 },
      },
      wires: [w('te', 'points', 'sg', 'points'), w('sg', 'out', 'ar', 'points'), w('ar', 'out', 'ty', 'points'), w('ar', 'out', 'rp', 'points'), w('ty', 'out', 'ink', 'source'), w('mo', 'motion', 'ink', 'flow'),
        w('rp', 'out', 'pa', 'source'), w('ink', 'out', 'fi', 'a'), w('ty', 'out', 'fi', 'b'), w('pa', 'out', 'fi', 'c'), w('sh', 'held', 'fi', 'd'), w('fi', 'out', 'ou', 'source')],
    },
  },
  weights: {
    title: 'A weight for every letter: thin, black and everything in between',
    // A Stagger starts every letter a little later and the Oscillator makes a wave of that ("wave"). The Render Type makes a
    // weight and a width of it, and the other letters of the line make room. It needs a font that has them (a variable
    // font); this one is Anybody (OFL, see fonts/), and "file" of the Text takes one of your own.
    graph: {
      format: 2,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'thin to black\nand back', file: 'fonts/Anybody-Variable.ttf', fit: 'box', width: 72, height: 60, weight: 400, leading: 1 } },
        sg: { type: 'stagger', x: 300, y: 120, params: { gives: 'seconds', name: 'sec', length: 3, overlap: 0.1 } },
        wa: { type: 'lfo', x: 560, y: 120, params: { on: 'name', name: 'sec', to: 'name', toname: 'wave', shape: 'sine', speed: 0.3, min: 0, max: 1 } },
        ty: { type: 'rendertype', x: 820, y: 120, params: { vary: 'both', name: 'wave', weight0: 100, weight1: 900, width0: 'condensed', width1: 'expanded', pivot: 'baseline' } },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('te', 'points', 'sg', 'points'), w('sg', 'out', 'wa', 'time'), w('wa', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  focus: {
    title: 'Depth of Field: a focus that travels through balls',
    // The "depth" of the Render Points says how far every ball is. The Oscillator moves the focus from near to far and
    // back; what is in front of it or behind it gets blurry. No model is needed here: the depth is our own.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 260, width: 130, height: 80, depth: 220, size: 20, colour: [1.0, 0.55, 0.3] } },
        c1: { type: 'cameraview', x: 40, y: 400, params: { turn: 20, tilt: 8, distance: 200, fog: 0 } },
        n2: { type: 'renderpoints', x: 300, y: 80, params: { blend: 'depth', soft: 0 } },
        l1: { type: 'lightsrc', x: 300, y: 480, params: { x: 25, y: 12, height: 160, radius: 200, colour: [1.0, 0.94, 0.84], intensity: 2 } },
        n3: { type: 'shade', x: 560, y: 80 },
        t1: { type: 'lfo', x: 560, y: 560, params: { shape: 'sine', speed: 0.12, min: 0.1, max: 0.9 } },
        n4: { type: 'depthoffield', x: 820, y: 80, params: { blur: 50, highlights: 0.6, near: 0.6, far: 2 }, ports: ['focus'] },
        n5: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'points'), w('c1', 'out', 'n2', 'camera'), w('n2', 'out', 'n3', 'source'), w('n2', 'depth', 'n3', 'depth'), w('n2', 'normal', 'n3', 'normal'),
        w('l1', 'light', 'n3', 'light'), w('n3', 'out', 'n4', 'source'), w('n2', 'depth', 'n4', 'depth'), w('t1', 'out', 'n4', 'p:focus'), w('n4', 'out', 'n5', 'source')],
    },
  },
  relight: {
    title: 'Live Depth: a new lamp in the picture of your camera',
    // Live Depth sees what is near and what is far in a flat picture. Depth to Normal makes a surface of that, and the Shade
    // lights it. Drag the lamp on the canvas. Put an Image or a Film In in the place of the Camera In for a picture of your
    // own. The first time, press Download in the panel of the Live Depth: the model is 75 MB and then stays in this browser.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'livedepth', x: 300, y: 80, params: { sync: 'yes', smooth: 0.1 } },
        n3: { type: 'depthtonormal', x: 560, y: 240, params: { strength: 2, reach: 8 } },
        l1: { type: 'lightsrc', x: 560, y: 520, params: { x: 25, y: 20, height: 90, radius: 120, colour: [1.0, 0.75, 0.45], intensity: 1.2 } },
        n4: { type: 'shade', x: 820, y: 80, params: { ambient: 0.25 } },
        n5: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'depth'), w('n2', 'picture', 'n4', 'source'), w('n3', 'out', 'n4', 'normal'), w('n3', 'depth', 'n4', 'depth'),
        w('l1', 'light', 'n4', 'light'), w('n4', 'out', 'n5', 'source')],
    },
  },
  cloud: {
    title: 'Live Depth: the picture of your camera as points in space',
    // Every place of the picture becomes a point at its own depth, and a slow turn of the Camera shows that it has space.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'livedepth', x: 300, y: 80, params: { sync: 'yes', smooth: 0.1 } },
        n3: { type: 'depthtopoints', x: 560, y: 80, params: { count: 60000, size: 2, spread: 'as a lens' } },
        t1: { type: 'lfo', x: 300, y: 480, params: { shape: 'sine', speed: 0.08, min: -25, max: 25 } },
        c1: { type: 'cameraview', x: 560, y: 480, params: { tilt: 6, fog: 0 }, ports: ['turn'] },
        n4: { type: 'renderpoints', x: 820, y: 80, params: { blend: 'depth' } },
        n5: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'picture', 'n3', 'source'), w('n2', 'out', 'n3', 'depth'), w('n3', 'out', 'n4', 'points'), w('t1', 'out', 'c1', 'p:turn'),
        w('c1', 'out', 'n4', 'camera'), w('n4', 'out', 'n5', 'source')],
    },
  },
  airmouse: {
    title: 'Hand Tracker: a light that you hold between your fingers',
    // Hold a hand in front of the camera: lines run along its bones, and a light hangs between your thumb and index finger.
    // Let the two touch and it grows ("down", through a Follow, into the size of the Shape). The first time, press
    // Download in the panel of the Hand Tracker: the model then stays in this browser.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'handtracker', x: 300, y: 80, params: { many: '1', size: 2, colour: [0.55, 0.85, 1.0] } },
        n3: { type: 'renderlines', x: 560, y: 80 },
        n4: { type: 'follow', x: 560, y: 420, params: { time: 0.2 } },
        n5: { type: 'shape', x: 820, y: 420, params: { shape: 'circle' }, ports: ['width', 'height'] },
        n6: { type: 'glow', x: 1080, y: 420, params: { threshold: 0, outer: [1.0, 0.55, 0.2] } },
        n7: { type: 'blend', x: 820, y: 80, params: { mode: 'over' } },
        n8: { type: 'blend', x: 1080, y: 80, params: { mode: 'add' } },
        n9: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'points', 'n3', 'points'), w('n2', 'down', 'n4', 'source'), w('n2', 'pos', 'n5', 'pos'),
        { ...w('n4', 'out', 'n5', 'p:width'), range: [3, 12] }, { ...w('n4', 'out', 'n5', 'p:height'), range: [3, 12] }, w('n5', 'out', 'n6', 'source'),
        w('n1', 'out', 'n7', 'a'), w('n3', 'out', 'n7', 'b'), w('n7', 'out', 'n8', 'a'), w('n6', 'out', 'n8', 'b'), w('n8', 'out', 'n9', 'source')],
    },
  },
  facelines: {
    title: 'Face Tracker: lines of light on your face, brighter when you open your mouth',
    // The outline, the eyes and the mouth as lines over the picture of your camera. "mouth" steers the glow. The first
    // time, press Download in the panel of the Face Tracker: the model then stays in this browser.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'facetracker', x: 300, y: 80, params: { size: 1.5, colour: [0.45, 1.0, 0.85] } },
        n3: { type: 'renderlines', x: 560, y: 80 },
        n4: { type: 'glow', x: 820, y: 80, params: { threshold: 0, outer: [0.2, 0.8, 1.0] }, ports: ['exposure'] },
        n5: { type: 'blend', x: 1080, y: 80, params: { mode: 'add' } },
        n6: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'points', 'n3', 'points'), w('n3', 'out', 'n4', 'source'), { ...w('n2', 'mouth', 'n4', 'p:exposure'), range: [0.2, 3] },
        w('n1', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'), w('n5', 'out', 'n6', 'source')],
    },
  },
  blendworlds: {
    title: 'Blend Space: a quiet middle and four worlds around it',
    // Move the pointer over the canvas. In the middle is the plain shape ("bb"); towards each side it turns into one of
    // four styles, and between two sides it mixes those two. The Blend Space gives the weights, the Shape and the Colour
    // mix their states with them, by the names of the points. At most three states count at once.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pointer', x: 40, y: 80 },
        n2: { type: 'blendspace', x: 300, y: 80, params: { points: 'bb 0.5 0.5\nwide 0.5 0\ntall 1 0.5\nround 0.5 1\nturned 0 0.5' } },
        n3: { type: 'shape', x: 560, y: 80, params: { shape: 'box', state: 0 },
          states: [{ name: 'bb', params: { width: 30, height: 30, round: 0, turn: 0, edge: 1 } }, { name: 'wide', params: { width: 90, height: 12, round: 0, turn: 0, edge: 1 } },
            { name: 'tall', params: { width: 12, height: 80, round: 0, turn: 0, edge: 1 } }, { name: 'round', params: { width: 60, height: 60, round: 1, turn: 0, edge: 30 } },
            { name: 'turned', params: { width: 36, height: 36, round: 0.2, turn: 45, edge: 1 } }] },
        n4: { type: 'colour', x: 560, y: 320, params: { state: 0 },
          states: [{ name: 'bb', params: { colour: [0.92, 0.92, 0.9] } }, { name: 'wide', params: { colour: [0.8, 1.0, 0.2] } }, { name: 'tall', params: { colour: [1.0, 0.45, 0.2] } },
            { name: 'round', params: { colour: [0.3, 0.6, 1.0] } }, { name: 'turned', params: { colour: [0.85, 0.35, 1.0] } }] },
        n5: { type: 'blend', x: 820, y: 80, params: { mode: 'multiply' } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'pos', 'n2', 'pos'), w('n2', 'state', 'n3', 'p:state'), w('n2', 'state', 'n4', 'p:state'), w('n3', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'), w('n5', 'out', 'n6', 'source')],
    },
  },
  worlds: {
    title: 'Blend Space: four worlds around a quiet middle, mixed where the pointer is',
    // Five comps on one plane: a plain shape in the middle ("bb") and four worlds around it, each a comp of its own:
    // graphic (Ramp), smoke (Plume, on Resume, so it goes on where it was), material (Marble) and points (Swirl).
    // Move the pointer: the Scenes mixes the worlds by the weights of the Blend Space. At most three are worked out at
    // once, and a world without a weight costs nothing.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pointer', x: 40, y: 80 },
        n2: { type: 'blendspace', x: 300, y: 80, params: { points: 'bb 0.5 0.5\ngraphic 0.5 0\nsmoke 1 0.5\nmaterial 0.5 1\npoints 0 0.5' } },
        n3: { type: 'shape', x: 40, y: 320, params: { shape: 'box', width: 24, height: 24, round: 0.15 } },
        n4: { type: 'comp', x: 300, y: 320, params: { comp: 'Ramp' } },
        n5: { type: 'comp', x: 300, y: 460, params: { comp: 'Plume', memory: 'resume' } },
        n6: { type: 'comp', x: 300, y: 600, params: { comp: 'Marble' } },
        n7: { type: 'comp', x: 300, y: 740, params: { comp: 'Swirl' } },
        n8: { type: 'scenes', x: 560, y: 320, params: { names: 'bb, graphic, smoke, material, points' } },
        n9: { type: 'output', x: 820, y: 320 },
      },
      wires: [w('n1', 'pos', 'n2', 'pos'), w('n2', 'state', 'n8', 'p:pick'), w('n3', 'out', 'n8', 'scene0'), w('n4', 'out', 'n8', 'scene1'), w('n5', 'out', 'n8', 'scene2'),
        w('n6', 'out', 'n8', 'scene3'), w('n7', 'out', 'n8', 'scene4'), w('n8', 'out', 'n9', 'source')],
    },
  },
  charts: {
    title: 'Charts: numbers as bars, a line and a ring, in a Layout',
    // Three recipes, each in a block of its own. Change the numbers in "rows" of one of them, or paste them from a spreadsheet:
    // the chart glides to them. Keys on "grow" build all three up. Dive into one (I) to see the Table, the curves and the Text.
    graph: {
      format: 2, duration: 8, loop: true,
      nodes: {
        la: { type: 'layout', x: 40, y: 60, params: { rows: 'row\n  bars 3\n  column 2\n    ring 1\n    line 1', gap: 3, pad: 4, tall: 'column\n  bars 2\n  ring 1\n  line 1' } },
        ba: { type: 'barchart', x: 40, y: 320, params: { rows: 'label, value\nMon, 120\nTue, 180\nWed, 90\nThu, 240\nFri, 310\nSat, 420\nSun, 380', in: 'bars', width: 92, height: 70 }, keys: { grow: [{ f: 0, v: 0, to: 'ease out' }, { f: 90, v: 1 }] } },
        ri: { type: 'ringchart', x: 40, y: 520, params: { rows: 'label, value\nWalk, 48\nBike, 31\nBus, 21', in: 'ring', width: 58, line: 26, beside: 34, letters: 8 }, keys: { grow: [{ f: 20, v: 0, to: 'ease out' }, { f: 110, v: 1 }] } },
        li: { type: 'linechart', x: 40, y: 720, params: { rows: 'label, value\n9h, 4\n11h, 9\n13h, 14\n15h, 11\n17h, 6', in: 'line', width: 84, height: 44, letters: 8, dots: 4 }, keys: { grow: [{ f: 40, v: 0, to: 'ease out' }, { f: 130, v: 1 }] } },
        b1: { type: 'blend', x: 340, y: 420 }, b2: { type: 'blend', x: 640, y: 520 }, ou: { type: 'output', x: 940, y: 520 },
      },
      wires: [w('ba', 'out', 'b1', 'a'), w('ri', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('li', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
    },
  },
  bell: {
    title: 'Curve Hit: a bell that feels the pointer, and rings',
    // A small animation made of curves, sharp at every size. Switch on Play (M) and move over the bell: it swings. Click it: the
    // dot goes away, with a spring, and comes back at the next click. The Curve Hit feels the lines of the drawing itself.
    // Both drawings are SVG files with the same frame, so they stay together. Put another icon in "src" to use your own.
    graph: {
      format: 2,
      nodes: {
        be: { type: 'svgin', x: 40, y: 60, params: { src: BELL, size: 50 } },
        hi: { type: 'curvehit', x: 300, y: 60, params: { part: 'everything', grow: 1.06, reach: 10, time: 0.3 } },
        os: { type: 'lfo', x: 300, y: 360, params: { shape: 'sine', speed: 2.4, min: -13, max: 13 } },
        sw: { type: 'math', x: 560, y: 260, params: { op: 'multiply' } },
        tu: { type: 'curvetransform', x: 820, y: 60, params: { around: 'all' }, ports: ['turn'] },
        ra: { type: 'rasterize', x: 1080, y: 60 },
        to: { type: 'toggle', x: 560, y: 460, params: { start: 'on' } },
        sp: { type: 'follow', x: 820, y: 460, params: { mode: 'spring', time: 0.35, bounce: 0.6 } },
        dt: { type: 'svgin', x: 820, y: 660, params: { src: DOT, size: 50 } },
        gr: { type: 'curvetransform', x: 1080, y: 460, params: { around: 'all' }, ports: ['scale'] },
        rb: { type: 'rasterize', x: 1340, y: 460 },
        b1: { type: 'blend', x: 1340, y: 60 }, ou: { type: 'output', x: 1600, y: 60 },
      },
      wires: [w('be', 'out', 'hi', 'curves'), w('hi', 'out', 'tu', 'curves'), w('hi', 'hover', 'sw', 'a'), w('os', 'out', 'sw', 'b'), w('sw', 'out', 'tu', 'p:turn'), w('tu', 'out', 'ra', 'curves'), w('ra', 'out', 'b1', 'a'),
        w('hi', 'click', 'to', 'event'), w('to', 'out', 'sp', 'source'), w('sp', 'out', 'gr', 'p:scale'), w('dt', 'out', 'gr', 'curves'), w('gr', 'out', 'rb', 'curves'), w('rb', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  lottie: {
    title: 'Lottie In: a tick that draws itself when you click',
    // A Lottie file as curves. Switch on Play (M), move over the disc and click: the file plays from its start. Choose a file of
    // your own in "src" (from After Effects, Figma or LottieFiles). With "play: by hand" the slider "at" goes through it.
    graph: {
      format: 2,
      nodes: {
        di: { type: 'shape', x: 40, y: 60, params: { shape: 'circle', width: 46, height: 46 } },
        st: { type: 'curvestyle', x: 300, y: 60, params: { fillcolour: [0.13, 0.15, 0.17] } },
        hi: { type: 'curvehit', x: 560, y: 60, params: { grow: 1.06, tint: 0.35, time: 0.2 } },
        ra: { type: 'rasterize', x: 820, y: 60 },
        lo: { type: 'lottiein', x: 820, y: 340, params: { src: TICK, play: 'once', size: 46 } },
        rb: { type: 'rasterize', x: 1080, y: 340 },
        b1: { type: 'blend', x: 1080, y: 60 }, ou: { type: 'output', x: 1340, y: 60 },
      },
      wires: [w('di', 'curves', 'st', 'curves'), w('st', 'out', 'hi', 'curves'), w('hi', 'out', 'ra', 'curves'), w('ra', 'out', 'b1', 'a'), w('hi', 'click', 'lo', 'time'), w('lo', 'out', 'rb', 'curves'), w('rb', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  chartsmoke: {
    title: 'Chart as a source: smoke that rises from every bar',
    // The recipe gives the top of every bar in "points". Render Points makes spots of them, and those are the source of a Smoke.
    //. Change the numbers in "rows": the smoke goes along.
    graph: {
      format: 2,
      nodes: {
        ba: { type: 'barchart', x: 40, y: 60, params: { rows: 'label, value\nCoal, 34\nOil, 27\nGas, 22\nPeat, 11\nWood, 6', y: 64, height: 42, say: '{value}%', width: 120, colour: [0.95, 0.5, 0.25] } },
        sp: { type: 'renderpoints', x: 340, y: 260, params: { scale: 9, shape: 'gaussian' } },
        sm: { type: 'smoke', x: 640, y: 260, params: { amount: 5, rise: 330, fade: 6 } },
        b1: { type: 'blend', x: 940, y: 100, params: { mode: 'over' } }, ou: { type: 'output', x: 1240, y: 100 },
      },
      wires: [w('ba', 'points', 'sp', 'points'), w('sp', 'out', 'sm', 'source'), w('sm', 'smoke', 'b1', 'a'), w('ba', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  guest: {
    title: 'Type your name: a text that visitors write themselves',
    // The big word is a Text with a name under "field". Switch on Play (M), click it and type: the smoke rises from the
    // letters you type, and the line below it says the same name, because it has {name} in it.
    graph: {
      format: 2,
      nodes: {
        fi: { type: 'text', x: 40, y: 60, params: { text: 'your name', field: 'name', size: 20, y: 55, weight: 800, letters: 'always' } },
        sm: { type: 'smoke', x: 340, y: 60, params: { amount: 2.2, rise: 170, fade: 3 } },
        he: { type: 'text', x: 340, y: 380, params: { text: 'Hello {name=there}', size: 5, y: 84, weight: 500 } },
        b1: { type: 'blend', x: 640, y: 160, params: { mode: 'add' } }, ou: { type: 'output', x: 940, y: 160 },
      },
      wires: [w('fi', 'out', 'sm', 'source'), w('sm', 'smoke', 'b1', 'a'), w('he', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  countdown: {
    title: 'Countdown: the time that is left, and the time it is',
    // "left" of the Time counts down to "moment": a time such as 18:00, or a day and a time. {a:HH:mm:ss} writes seconds as a clock.
    graph: {
      format: 2,
      nodes: {
        ti: { type: 'time', x: 40, y: 60, params: { moment: '2027-01-01 00:00' } },
        te: { type: 'text', x: 340, y: 60, params: { text: '{a:HH:mm:ss}', fit: 'width', width: 84, y: 46, weight: 800 } },
        no: { type: 'text', x: 340, y: 380, params: { text: 'until the new year. It is {a:HH:mm} now', size: 5, y: 74, weight: 400 } },
        b1: { type: 'blend', x: 640, y: 160, params: { mode: 'add' } }, ou: { type: 'output', x: 940, y: 160 },
      },
      wires: [w('ti', 'left', 'te', 'a'), w('ti', 'day', 'no', 'a'), w('te', 'out', 'b1', 'a'), w('no', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  menu: {
    title: 'The next line at every click: one row of a Table',
    // Switch on Play (M) and click the canvas: the Counter goes to the next row, and the Text says that one. Put your own rows in the Table.
    graph: {
      format: 2,
      nodes: {
        po: { type: 'pointer', x: 40, y: 60 }, co: { type: 'counter', x: 340, y: 60, params: { max: 999 } },
        ta: { type: 'table', x: 340, y: 320, params: { rows: 'dish, price\nTomato soup, 6.5\nMushroom pie, 14\nPear and almond tart, 7.25' } },
        te: { type: 'text', x: 640, y: 160, params: { text: '{dish}\n{price:0.00}', rows: 'one', fit: 'box', width: 80, height: 50, weight: 700 } }, ou: { type: 'output', x: 940, y: 160 },
      },
      wires: [w('po', 'click', 'co', 'event'), w('co', 'out', 'te', 'p:row'), w('ta', 'points', 'te', 'data'), w('te', 'out', 'ou', 'source')],
    },
  },
  labels: {
    title: 'Labels that travel with their points',
    // Every row of the Table is a point. A Point Noise makes them drift, and the Render Type puts the text of each row beside its
    // own point, wherever it goes: "stand" says on which side. In "pick" a number of the point chooses which text it gets.
    graph: {
      format: 2,
      nodes: {
        ta: { type: 'table', x: 40, y: 60, params: { rows: 'city, degrees\nOslo, 4\nParis, 11\nRome, 17\nCairo, 26\nLima, 21', up: 'degrees', width: 130, height: 62, size: 7, glide: 1.2 } },
        no: { type: 'pointnoise', x: 340, y: 60, params: { type: 'curl', amount: 60, scale: 300 } },
        dr: { type: 'renderpoints', x: 640, y: 60 },
        te: { type: 'text', x: 340, y: 380, params: { text: '{city}  {degrees}°', size: 4.5, per: 'line', show: 0, weight: 500 } },
        ty: { type: 'rendertype', x: 640, y: 380, params: { stand: 'right of it', gap: 0.4 } },
        b1: { type: 'blend', x: 940, y: 200, params: { mode: 'over' } }, ou: { type: 'output', x: 1240, y: 200 },
      },
      wires: [w('ta', 'points', 'no', 'points'), w('no', 'out', 'dr', 'points'), w('ta', 'points', 'te', 'data'), w('no', 'out', 'ty', 'points'), w('te', 'points', 'ty', 'type'), w('dr', 'out', 'b1', 'a'), w('ty', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  empty: {
    title: 'Empty',
    graph: { format: 2, nodes: { n1: { type: 'output', x: 520, y: 120 } }, wires: [] },
  },
};
// The worlds of the Blend Space example are examples of their own, as comps.
EXAMPLES.worlds.comps = [['Ramp', 'ramp'], ['Plume', 'plume'], ['Marble', 'marble'], ['Swirl', 'swirl']].map(([name, k], i) => ({ id: 'w' + (i + 1), name, graph: EXAMPLES[k].graph }));
EXAMPLES.layoutcomps.comps = [{ id: 'l1', name: 'Plume', graph: EXAMPLES.plume.graph }, { id: 'l2', name: 'Marble', graph: EXAMPLES.marble.graph }, { id: 'l3', name: 'Card', graph: {
  format: 2,
  nodes: {
    la: { type: 'layout', x: 40, y: 60, params: { rows: 'row\n  dot 1\n  word 2', gap: 4, pad: 8, tall: 'column\n  dot 1\n  word 1' } },
    pa: { type: 'rampgen', x: 40, y: 260, params: { low: [0.09, 0.12, 0.34], high: [0.62, 0.24, 0.3] } },
    dt: { type: 'shape', x: 40, y: 440, params: { shape: 'circle', in: 'dot', width: 60, height: 60 } },
    te: { type: 'text', x: 40, y: 620, params: { text: 'a comp in a block', in: 'word', fit: 'box', width: 92, height: 80, weight: 800 } },
    b1: { type: 'blend', x: 340, y: 340 }, b2: { type: 'blend', x: 640, y: 440 }, ou: { type: 'output', x: 940, y: 440 },
  },
  wires: [w('pa', 'out', 'b1', 'a'), w('dt', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('te', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
} }];
