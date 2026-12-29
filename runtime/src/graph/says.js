// bbops live — the numbers the page itself needs: what a Text says (wired into its "a" to "d" and into its "row"), and
// what is wired into a knob of a Comp node, or comes from a Drive on it.
//
// No kernel of the page needs them: the words are written by the page, and a knob is a number of another set of kernels
// (instances.js). So before anything is compiled every such wire is taken out of the graph, and the node remembers where
// it came from:
//
//   known to plain code   a Time, an Oscillator, a Pointer, a Counter, a Director, …: worked out for this very step
//                         (curves/run.js)
//   known to the card     anything else: a hidden node writes it down at every step, as for a Director, and it is read
//                         back beside the picture. The text, or the comp, then runs LATE steps behind, or more when the card is busy;
//                         made step by step (a render) it is always exactly LATE steps.

import { MOVED_BY } from './flowing.js';
import { SAYS } from './holes.js';
import { LATE, LOG } from './scenes.js';
import { PORT } from './types.js';
import { GIVEN, VALUES } from '../curves/values.js';
import { MEMORY } from '../curves/memory.js';

const CURVES = ['rasterize', 'shape']; // an area that plain code knows

// Can plain code work out this output? Then everything that comes before it has to be plain code too.
function plain(graph, id, seen = new Set()) {
  const n = graph.nodes[id];
  if (!n || n.bypass || seen.has(id) || !VALUES[n.type] && !MEMORY[n.type]) return false;
  if (GIVEN.includes(n.type)) return true;
  const on = new Set(seen).add(id);
  return (graph.wires || []).every((w) => {
    if (w.to[0] !== id) return true;
    const from = graph.nodes[w.from[0]]?.type;
    if (w.to[1] === 'curves' || w.to[1] === 'area') return true; // (a Curve Hit: run.js says what it cannot do)
    if (n.type === 'hotspot' && w.to[1] === 'source') return CURVES.includes(from);
    return plain(graph, w.from[0], on);
  });
}

// The wires this is about: into a Text, into a knob of a comp (its parameters v_<name>, project.js), or into what moves
// the masks of a Layout (flowing.js).
const asked = (type, port) => (type === 'text' || type === 'html' ? SAYS.includes(port) || port === PORT + 'row' : type === 'comp' ? port.startsWith(PORT + 'v_') || port === PORT + 'state' : type === 'pose' ? /^pin\d[xyz]$/.test(port.replace(PORT, '')) : type === 'layout' && MOVED_BY.includes(port.replace(PORT, '')));

export function resolveSays(graph) {
  const nodes = graph?.nodes || {}, mine = (w) => asked(nodes[w.to[0]]?.type, w.to[1]);
  const list = (graph?.wires || []).filter(mine);
  if (!list.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: graph.wires.filter((w) => !mine(w)) };
  for (const w of list) {
    const id = w.to[0], name = w.to[1].replace(PORT, '');
    if (nodes[id].bypass || !nodes[w.from[0]]) continue;
    const say = { range: w.range || null, add: !!w.add };
    if (plain(graph, w.from[0])) say.from = w.from;
    else {
      say.log = `${id}Say${name}`;
      out.nodes[say.log] = { type: 'cuelog', like: id };
      out.wires.push({ from: w.from, to: [say.log, 'source'] });
    }
    out.nodes[id] = { ...out.nodes[id], says: { ...out.nodes[id].says, [name]: say } };
  }
  return out;
}

// What the card wrote down. list: [{ id, name, grid }]. value(id, name, step): the number of LATE steps before that step,
// or the newest there is; null before there is one.
export function createSayLogs(list, backend) {
  const key = (id, name) => `${id} ${name}`, pending = new Set();
  let known = new Map(list.map((l) => [key(l.id, l.name), new Map()])), epoch = 0, seen = -1;
  const reset = () => { epoch++; seen = -1; for (const k of known.keys()) known.set(k, new Map()); };
  return {
    has: (id, name) => known.has(key(id, name)),
    value(id, name, step) {
      let at = -1, v = null;
      for (const [s, x] of known.get(key(id, name)) || []) if (s <= step - LATE && s > at) { at = s; v = x; }
      return v;
    },
    // After the steps of a picture. step: the last one.
    read(step) {
      if (step < seen) reset(); // (it went back: what was read belongs to another time)
      seen = step;
      if (pending.size > 8 * list.length) return;
      const mine = epoch;
      for (const l of list) {
        const p = backend.readLater(l.grid).then((r) => {
          if (mine !== epoch) return;
          const got = known.get(key(l.id, l.name));
          let last = -1;
          for (let c = 0; c < LOG; c++) { const s = r.data[c * 4 + 1] - 1; if (s >= 0) { got.set(s, r.data[c * 4]); last = Math.max(last, s); } }
          for (const s of got.keys()) if (s < last - LOG) got.delete(s);
        }).catch(() => {}).finally(() => pending.delete(p));
        pending.add(p);
      }
    },
    settle: () => Promise.all([...pending]),
    reset,
  };
}
