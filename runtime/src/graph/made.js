// bbops live — what the nodes made of other nodes are put together with (recipes.js, sand.js).

import { PORT } from './types.js';

const made = new Map();
// The graph for a set of words, kept: the same words give the same graph.
export const keep = (type, words, make) => { const key = type + words.join('|'); if (!made.has(key)) made.set(key, make()); return made.get(key); };
// (with the params of the node, a number that belongs to a choice that is off is left out: its inside does not read it)
export const knobs = (def, params) => Object.entries(def.params).filter(([name, p]) => typeof p.v === 'number' && !(p.wakes && params && params[name] === undefined) &&
  (!params || !p.when || Object.entries(p.when).every(([k, vals]) => vals.includes(String(params[k] ?? def.params[k]?.v))))).map(([name, p]) => ({ name, v: p.v, min: p.min, max: p.max, help: p.help }));
// A Shape or a Box in a recipe keeps the edge it had (1 CSS pixel): what it draws mostly goes into a grid, a stamp or a
// soft spot, and the pieces made with it stay as they were. ("edges" of a Shape: nodes.js.)
const SOFT = ['shape', 'box', 'text'];
// And a Render Points or Render Lines in a recipe draws on "fine", as it did.
const FINE = ['renderpoints', 'renderlines'];
// A small graph: put a node in a column and a row, wire it.
export const sketch = () => {
  const nodes = {}, wires = [];
  // Some of the nodes as one part with a name: a subnet, with a port for everything that comes in and goes out. A graph
  // of more than about fifteen nodes reads as a story that way (CONCEPT.md, "The library is blocks"). It draws the same.
  const fold = (id, title, help, ids, col, row) => {
    const inner = { nodes: { in: { type: 'subin', x: 0, y: 0, ports: [], knobs: [] }, out: { type: 'subout', x: 0, y: 0, ports: [] } }, wires: [] }, names = { in: new Map(), out: new Map() }, keep = [];
    for (const k of ids) { inner.nodes[k] = nodes[k]; delete nodes[k]; }
    const port = (end, from, wish) => {
      const l = names[end], key = from.join('.');
      if (!l.has(key)) { let name = wish, i = 2; while ([...l.values()].includes(name)) name = wish + i++; l.set(key, name); inner.nodes[end].ports.push({ name }); return [name, true]; }
      return [l.get(key), false];
    };
    for (const w of wires) {
      const a = ids.includes(w.from[0]), b = ids.includes(w.to[0]);
      if (a && b) inner.wires.push(w);
      else if (b) { // named after what comes in: a knob or port of the recipe by its own name, else the input it feeds
        const [name, fresh] = port('in', w.from, nodes[w.from[0]]?.type === 'subin' ? w.from[1] : w.to[1].replace(PORT, ''));
        inner.wires.push({ ...w, from: ['in', name] }); if (fresh) keep.push({ from: w.from, to: [id, name] });
      } else if (a) { const [name, fresh] = port('out', w.from, w.from[1]); if (fresh) inner.wires.push({ from: w.from, to: ['out', name] }); keep.push({ ...w, from: [id, name] }); } else keep.push(w);
    }
    wires.splice(0, wires.length, ...keep);
    const xs = ids.map((k) => inner.nodes[k].x), ys = ids.map((k) => inner.nodes[k].y), y = Math.min(...ys);
    Object.assign(inner.nodes.in, { x: Math.min(...xs) - 260, y }); Object.assign(inner.nodes.out, { x: Math.max(...xs) + 260, y });
    nodes[id] = { type: 'subnet', title, help, x: 40 + col * 260, y: 60 + row * 180, params: {}, graph: inner };
  };
  return { nodes, wires, fold, put: (id, col, row, type, more = {}) => { nodes[id] = { type, x: 40 + col * 260, y: 60 + row * 180, ...more }; if (SOFT.includes(type)) nodes[id].params = { edges: 'soft', ...nodes[id].params }; if (FINE.includes(type)) nodes[id].params = { grid: 'fine', ...nodes[id].params }; }, wire: (from, id, input) => wires.push({ from: typeof from === 'string' ? [from, 'out'] : from, to: [id, input] }),
    // range: what 0 and 1 on the knob become on the slider inside.
    knob: (name, id, param = name, range = null) => { (nodes[id].ports ||= []).push(param); wires.push({ from: ['in', name], to: [id, PORT + param], ...(range ? { range } : null) }); } };
};

// The parameters of a Ramp that is a palette on points: the number "name" (0 to 1) of every point picks one of the
// colours, the first below 1 / n, the next from there up to 2 / n, and so on. So a point with (k + 0.5) / n gets colour k.
export const palette = (name, colours) => {
  const n = colours.length, at = (k) => +(k / n).toFixed(6), params = { on: 'name', name, to: 'colour', interpolation: 'constant', stops: String(n), low: colours[0], high: colours[n - 1], atHigh: at(n - 1) };
  for (let k = 1; k < n - 1; k++) { params['colour' + k] = colours[k]; params['at' + k] = at(k); }
  return params;
};
