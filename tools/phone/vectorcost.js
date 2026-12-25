// The graphs that tools/vectorcost.mjs (on this machine) and tools/phone/vectors.html (on a laptop or a phone) measure:
// what moving curves cost, and a feather. No imports: Node and the browser both read it.

const w = (a, b, c, d) => ({ from: [a, b], to: [c, d] });

// n small stars with a line, in a grid of copies over the whole canvas, each turning around its own middle.
export const moving = (n, edge = 'sharp', feather = 12) => { const cols = Math.ceil(Math.sqrt(n * 16 / 9)), rows = Math.ceil(n / cols);
  return { format: 2, detail: 'fine', ground: '#08090b', nodes: {
    s: { type: 'shape', params: { shape: 'star', points: 5, width: 60 / rows, height: 60 / rows } },
    st: { type: 'curvestyle', params: { fill: 'colour', fillcolour: [0.87, 1, 0.46], line: 'colour', linecolour: [0.23, 0.36, 1], width: 2 } },
    d: { type: 'curveduplicate', params: { pattern: 'grid', columns: cols, rows, gapx: 160 / cols, gapy: 90 / rows } },
    l: { type: 'lfo', params: { shape: 'sine', speed: 0.5, min: -20, max: 20 } },
    t: { type: 'curvetransform', params: { around: 'each shape' }, ports: ['turn'] },
    r: { type: 'rasterize', params: { grid: 'half', edge, feather } }, o: { type: 'output' } },
  wires: [w('s', 'curves', 'st', 'curves'), w('st', 'out', 'd', 'curves'), w('d', 'out', 't', 'curves'), w('l', 'out', 't', 'p:turn'), w('t', 'out', 'r', 'curves'), w('r', 'out', 'o', 'source')] }; };

// A circle made four times larger: as curves before the Rasterize, or as a picture after it.
export const zoomed = (before) => ({ format: 2, detail: 'fine', ground: '#000000', nodes: {
  s: { type: 'shape', params: { shape: 'circle', width: 20, height: 20 } }, st: { type: 'curvestyle', params: { fill: 'colour', fillcolour: [1, 1, 1], line: 'off' } },
  ...(before ? { t: { type: 'curvetransform', params: { around: 'canvas', scale: 4 } } } : { t: { type: 'transform', params: { scale: 4 } } }),
  r: { type: 'rasterize', params: { grid: 'full' } }, o: { type: 'output' } },
wires: before ? [w('s', 'curves', 'st', 'curves'), w('st', 'out', 't', 'curves'), w('t', 'out', 'r', 'curves'), w('r', 'out', 'o', 'source')]
  : [w('s', 'curves', 'st', 'curves'), w('st', 'out', 'r', 'curves'), w('r', 'out', 't', 'source'), w('t', 'out', 'o', 'source')] });

// What is measured, in this order: [name, graph].
export const CASES = [
  ...[100, 1000, 5000].map((n) => [`${n} shapes`, moving(n)]),
  ...[4, 60].map((f) => [`1000 shapes, feather ${f}`, moving(1000, 'feather', f)]),
  ...[4, 60].map((f) => [`1000 shapes, feather each ${f}`, moving(1000, 'feather each', f)]),
];

const mid = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
// In the page: the middle ms of drawing the curves, of sending them, and of the whole picture, over a number of pictures.
export async function measure(live, frames, canvas) {
  const paint = [], send = [], all = [];
  for (let i = 0; i < frames; i++) {
    const t0 = performance.now(); await live.run(1); all.push(performance.now() - t0);
    const c = live.st.curvesCost || {}; paint.push(c.paint || 0); send.push(c.send || 0);
    await new Promise((r) => setTimeout(r, 4)); // (room for the rest of the machine)
  }
  return { paint: mid(paint), send: mid(send), frame: mid(all), w: canvas?.width || 0, h: canvas?.height || 0 };
}
