// bbops live studio — what the example files share.

import { STYLES } from '../../runtime/src/graph/style.js';
export { STYLES };

export const w = (from, out, to, input) => ({ from: [from, out], to: [to, input] });

// What a Lens shows (the demos you can step into on the home, home/stepin.js): small Kernels that make a field readable.
const vec = (c) => `vec3f(${c.map((x) => (+x).toFixed(3)).join(', ')})`;
// A depth (a, in pixels) as lines of equal depth, a line every k1 * 24 px, on a ground that darkens with each step.
export const LENS_CONTOURS = (ground, line) => `let dep: f32 = a.x;
let hit: f32 = select(0.0, 1.0, dep > 0.0 && dep < 100000.0);
let gap: f32 = max(k1 * 24.0, 0.5);
let f: f32 = dep / gap;
let band: f32 = (0.5 - abs(fract(f) - 0.5)) * gap;
let lit: f32 = (1.0 - smoothstep(0.6, 1.6, band)) * hit;
let g: vec3f = mix(${vec(ground)} * 0.5, ${vec(ground)}, hit * (1.0 - fract(f) * 0.6));
return vec4f(mix(g, ${vec(line)}, lit), 1.0);`;
// A number (a) as heat: from low over mid to high; k1 is how much reaches high.
export const LENS_HEAT = (low, mid, high) => `let x: f32 = clamp(a.x / max(k1 * 2.0, 0.001), 0.0, 1.0);
let col: vec3f = select(mix(${vec(mid)}, ${vec(high)}, (x - 0.5) * 2.0), mix(${vec(low)}, ${vec(mid)}, x * 2.0), x < 0.5);
return vec4f(col, 1.0);`;

// Three buttons: each is a Hotspot on a box. Hovering grows the box (a Follow
// smooths the 0/1 into a glide), a click flips a Toggle and a spring Follow
// turns that into a bounce that rounds the corners. A Counter beside them
// counts every click of any button, and an Event Out tells the page.
// Something to grab in a demo: while the Pointer is down, a place follows it (smoothed), and on release it
// glides back to where it rests, so the picture before any touch is the same as without it.
// axes: [{ to: [node, param], from: 'x' or 'y', rest, lo, hi }] (rest, lo, hi in the units of that param, with
// the pointer as 0 to 100). Spread the nodes and wires into an example; "at" is where the Pointer sits.
export const GRAB = (at, axes) => {
  const nodes = { grab: { type: 'pointer', x: at[0], y: at[1] } }, wires = [];
  axes.forEach((g, i) => {
    nodes['grab' + g.from] = { type: 'math', x: at[0] + 260, y: at[1] + i * 160, params: { op: 'expression', expr: `mix(${g.rest}, clamp(a * 100, ${g.lo}, ${g.hi}), b)` } };
    nodes['glide' + g.from] = { type: 'follow', x: at[0] + 520, y: at[1] + i * 160, params: { time: 0.25 } };
    wires.push(w('grab', g.from, 'grab' + g.from, 'a'), w('grab', 'down', 'grab' + g.from, 'b'), w('grab' + g.from, 'out', 'glide' + g.from, 'source'), w('glide' + g.from, 'out', g.to[0], 'p:' + g.to[1]));
  });
  return { nodes, wires };
};

export const MENU_PARTS = (() => {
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
export const MENU = (() => {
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
export const LOGO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100">' +
  '<defs><linearGradient id="g"><stop stop-color="#ffb060"/><stop offset="1" stop-color="#ff4030"/></linearGradient></defs>' +
  '<path fill="url(#g)" fill-rule="evenodd" d="M60 6a44 44 0 1 1-.01 0zM60 26a24 24 0 1 0 .01 0z"/>' +
  '<g fill="none" stroke="#7fb4ff" stroke-width="5" stroke-linecap="round"><path d="M8 50q13-26 26 0t26 0 26 0 26 0"/><g transform="rotate(90 60 50)"><path d="M26 50h68" stroke-opacity=".5"/></g></g>' +
  '<circle cx="60" cy="50" r="7" fill="white"/></svg>');

// The way the ball of "ember" goes round, for the ball and for its light, and the box of its smoke.
export const EMBER_PATH = { x: { source: 'time', shape: 'expression', expr: '50 + 17 * sin(t * 0.55)' }, y: { source: 'time', shape: 'expression', expr: '54 + 9 * sin(t * 0.83 + 1)' } };
export const EMBER_Z = { source: 'time', shape: 'expression', expr: '15 * cos(t * 0.55)' };
export const EMBER_BOX = { width: 80, height: 140, depth: 140 };
export const FLAME_BOX = { width: 70, height: 130, depth: 70 };
// A bell, and the dot beside it, in the same frame.
export const svg = (inner) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">' + inner + '</svg>');
export const BELL = svg('<path d="M24 5a3 3 0 0 1 3 3v1.400A13 13 0 0 1 37 22v9l4 6H7l4-6v-9A13 13 0 0 1 21 9.400V8a3 3 0 0 1 3-3Z" fill="#fff"/><path d="M18.500 40h11a5.500 5.500 0 0 1-11 0Z" fill="#fff"/>');
export const DOT = svg('<path d="M0 0H48V48H0Z" fill="none"/><circle cx="36" cy="11" r="6" fill="#ddff75"/>');

// A Lottie file made by hand: a ring that goes round, a tick that draws itself, and a small jump at the end.
export const TICK = (() => {
  const e = { i: { x: [0.3], y: [1] }, o: { x: [0.5], y: [0] } }, still = (k) => ({ a: 0, k }), keys = (...k) => ({ a: 1, k: k.map(([t, s]) => ({ t, s: [].concat(s), ...e })) });
  const ks = (more) => ({ a: still([50, 50]), p: still([50, 50]), s: still([100, 100]), r: still(0), o: still(100), ...more });
  const line = { ty: 'st', c: still([0.867, 1, 0.459, 1]), o: still(100), w: still(5), lc: 2, lj: 2 }, trim = (a, b) => ({ ty: 'tm', s: still(0), e: keys([a, 0], [b, 100]), o: still(0), m: 1 });
  const layer = (ind, shape, a, b, more) => ({ ind, ty: 4, ip: a, op: 60, st: 0, sr: 1, ks: ks(more), shapes: [shape, trim(a, b), line] });
  const jump = keys([22, [100, 100]], [32, [118, 118]], [44, [100, 100]]);
  return 'data:application/json,' + encodeURIComponent(JSON.stringify({ v: '5.7.0', fr: 60, ip: 0, op: 60, w: 100, h: 100, layers: [
    layer(1, { ty: 'sh', d: 1, ks: still({ c: false, v: [[34, 51], [46, 63], [68, 39]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] }) }, 14, 34, { s: jump }),
    layer(2, { ty: 'el', d: 1, p: still([50, 50]), s: still([82, 82]) }, 1, 26, { r: keys([0, -90], [26, 0]) })] }));
})();

