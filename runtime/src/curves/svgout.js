// bbops live — curves as an SVG file.
//
// An SVG holds lines, no pixels. So this only works for an Output that shows curves and
// nothing else: a Rasterize, or several laid over each other with a Blend on "over". The
// file is written from the same shapes as the picture (see draw() in geometry.js), in the
// units of the canvas, so it looks the same and stays sharp at every size.

const PORT_AMOUNT = 'p:amount';

// What an Output shows, as layers from the bottom up: { raster: id } or { over: [layers], amount: id of the Blend }.
// Throws, with the reason, when something other than curves has a part in it. graph: flat.
export function layersOf(graph, sink, NODES) {
  const nodes = graph.nodes, wired = new Map();
  for (const w of graph.wires || []) wired.set(w.to[0] + '.' + w.to[1], w.from);
  const no = (why) => { throw new Error(`An SVG file holds curves only. ${why}`); };
  const into = (id, name) => { const from = wired.get(id + '.' + name); return from ? walk(...from) : []; };
  function walk(id, out) {
    const n = nodes[id], def = NODES[n?.type], title = def?.title || id;
    if (n?.type === 'rasterize') {
      if (n.bypass) return [];
      if (out !== 'out') no(`This Output shows the "${out}" of a Rasterize, which is a picture: wire its "out" instead.`);
      return [{ raster: id }];
    }
    if (n?.type === 'null' || n?.bypass) return def.in?.[0] ? into(id, def.in[0].name) : [];
    if (n?.type === 'blend') {
      const mode = n.words?.mode?.find((w) => w !== 'over') ?? n.params?.mode ?? def.params.mode.v; // words: the mode has keys (graph/choices.js)
      if (mode !== 'over') no(`A Blend on "${mode}" mixes pixels: only "over" can be kept as layers.`);
      if (wired.has(id + '.mask')) no('A Blend with a mask works on pixels: take the mask off, or render a png.');
      if (wired.has(id + '.' + PORT_AMOUNT)) no('A Blend whose amount is driven works on the video card: set the amount by hand or with keys.');
      const over = into(id, 'b');
      return [...into(id, 'a'), ...(over.length ? [{ over, amount: id }] : [])];
    }
    return no(`"${title}" works on pixels. Wire a Rasterize straight into this Output, or into a second Output next to it.`);
  }
  if (!wired.has(sink + '.source')) no('Nothing is wired into this Output.');
  return into(sink, 'source');
}

// ------------------------------------------------------------------ the text
const num = (v) => String(+v.toFixed(3) || 0); // a thousandth of a pixel, and no "-0"
const byte = (v) => Math.round(Math.min(Math.max(v, 0), 1) * 255).toString(16).padStart(2, '0');
const paint = (name, c) => {
  const a = +Math.min(Math.max(c[3], 0), 1).toFixed(4);
  return ` ${name}="#${byte(c[0])}${byte(c[1])}${byte(c[2])}"${a < 1 ? ` ${name}-opacity="${a}"` : ''}`;
};
// A bend whose two handles sit at a third and two thirds is a straight line.
const straight = (p, i) => [0, 1].every((k) => {
  const a = p[i - 2 + k], d = p[i + 4 + k] - a;
  return Math.abs(p[i + k] - a - d / 3) < 5e-4 && Math.abs(p[i + 2 + k] - a - d * 2 / 3) < 5e-4;
});
export function pathText({ p, closed }) {
  let d = `M${num(p[0])} ${num(p[1])}`;
  for (let i = 2; i < p.length; i += 6) {
    const line = straight(p, i), last = i + 6 >= p.length;
    // the last side of a closed path is what Z draws
    if (line && last && closed && i > 2 && num(p[i + 4]) === num(p[0]) && num(p[i + 5]) === num(p[1])) break;
    d += line ? `L${num(p[i + 4])} ${num(p[i + 5])}` : `C${[0, 1, 2, 3, 4, 5].map((k) => num(p[i + k])).join(' ')}`;
  }
  return d + (closed ? 'Z' : '');
}
function shapeText(s) {
  const fill = s.fill && s.fill[3] > 0, line = s.line && s.line.width > 0 && s.line.colour[3] > 0;
  if (!s.paths.length || (!fill && !line)) return '';
  let a = fill ? paint('fill', s.fill) + (s.rule === 'evenodd' ? ' fill-rule="evenodd"' : '') : ' fill="none"';
  if (line) {
    a += paint('stroke', s.line.colour) + ` stroke-width="${num(s.line.width)}"`;
    if (s.line.cap && s.line.cap !== 'butt') a += ` stroke-linecap="${s.line.cap}"`;
    // a canvas lets a sharp corner stick out further (10) than an SVG does by itself (4)
    a += s.line.join && s.line.join !== 'miter' ? ` stroke-linejoin="${s.line.join}"` : ' stroke-miterlimit="10"';
  }
  return `<path${a} d="${s.paths.map(pathText).join('')}"/>\n`;
}
// layers: from layersOf.  shapesOf(id): the shapes a Rasterize draws now.  amountOf(id): the amount of a Blend now.
// background: a colour as CSS writes it, or '' for none.
export function svgText(layers, { view: [w, h], shapesOf, amountOf, background = '' }) {
  const write = (list) => list.map((l) => {
    if (l.raster) { const t = shapesOf(l.raster).map(shapeText).join(''); return t && `<g>\n${t}</g>\n`; }
    const a = +Math.min(Math.max(amountOf(l.amount), 0), 1).toFixed(4), t = a > 0 ? write(l.over) : '';
    return !t || a === 1 ? t : `<g opacity="${a}">\n${t}</g>\n`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${num(w)}" height="${num(h)}" viewBox="0 0 ${num(w)} ${num(h)}">\n` +
    (background ? `<rect width="${num(w)}" height="${num(h)}" fill="${background}"/>\n` : '') + write(layers) + '</svg>\n';
}
