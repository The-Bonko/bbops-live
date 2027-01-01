// bbops live — nodes and sliders that do nothing (the sister of deadwires.js).
//
// A node can stand on the way to the picture and change nothing: a Blur of radius 0, a mode that leaves what comes in as
// it is. A slider can be set and change nothing: it belongs to a mode that is off. Nothing fails; the picture just does
// not answer. Found the way deadwires.js finds a wire: build the graph again with the node bypassed (or the slider back
// where it starts), and compare what is built, to the letter. No video card, no browser.
//
//   deadNodes(graph, compileGraph, library) → [{ node, kind: 'node' }, { node, kind: 'slider', param }]
//
// Left out: sinks and nodes without an input to hand on (bypassed they would be nothing, which is not the same), sliders
// that the page reads while it runs (dom: their number is never in what is built), code, text and hidden sliders, and
// whatever hangs beside the picture (deadwires.js says why).

// (what is built, without the numbers of the sliders as they start: look, limits and the lists of sliders by name hold
// every slider of every node, also the ones no kernel reads)
import { speakers } from './deadwires.js';

const SKIP = new Set(['graph', 'flat', 'moves', 'look', 'limits', 'late', 'afterSim']);
// (the code of the kernels: every long text in what is built)
const codeOf = (built) => { const out = []; (function walk(o, k) { if (SKIP.has(k)) return; if (typeof o === 'string') { if (o.length > 60) out.push(o); return; } if (o && typeof o === 'object') for (const q in o) walk(o[q], q); })(built, ''); return out.join('\n'); };
const text = (built) => JSON.stringify(built, (k, v) => (SKIP.has(k) ? undefined : typeof v === 'function' ? String(v) : v instanceof Map ? [...v] : v instanceof Set ? [...v] : ArrayBuffer.isView(v) ? Array.from(v) : v));
const copy = (g) => JSON.parse(JSON.stringify(g));

export function deadNodes(graph, compileGraph, library = {}, { ms = 4000 } = {}) {
  let built, whole, code; try { built = compileGraph(copy(graph)); whole = text(built); code = codeOf(built); } catch { return []; }
  const nodes = graph.nodes || {}, wires = graph.wires || [], t0 = Date.now(), dead = [];
  const ends = graph.view && nodes[graph.view] ? [graph.view] : Object.keys(nodes).filter((id) => library[nodes[id].type]?.sink);
  const { speaks } = speakers(graph); // (a chain into what a Text writes: plain code, deadwires.js)
  const shown = new Set(); (function back(ids) { for (const id of ids) { if (shown.has(id)) continue; shown.add(id); back(wires.filter((w) => w.to[0] === id).map((w) => w.from[0])); } })(ends);
  // (at every quality: a slider can be read only on the web, or only in a render)
  const LEVELS = ['web', 'high', 'ultra'], wholes = LEVELS.map((level) => { try { return text(compileGraph(copy(graph), { level })); } catch { return null; } });
  const same = (g) => LEVELS.every((level, i) => { try { return wholes[i] !== null && text(compileGraph(copy(g), { level })) === wholes[i]; } catch { return false; } });
  for (const id of Object.keys(nodes)) {
    if (Date.now() - t0 > ms) break;
    const n = nodes[id], d = library[n.type];
    if (!d || !shown.has(id) || d.sink || n.bypass || d.group === 'Curves' || speaks(id)) continue;
    // (bypassed, a node hands on its first input: only a node that has one wired can be the same without itself)
    const first = (d.in || [])[0]?.name;
    if (first && wires.some((w) => w.to[0] === id && w.to[1] === first) && wires.some((w) => w.from[0] === id)) {
      const g = copy(graph); g.nodes[id].bypass = true;
      if (same(g)) { dead.push({ node: id, kind: 'node' }); continue; }
    }
    for (const [k, v] of Object.entries(n.params || {})) {
      const p = d.params?.[k];
      if (!p || p.dom || p.hidden || p.code || typeof p.v === 'string' && !p.choice || JSON.stringify(v) === JSON.stringify(p.v)) continue;
      if (wires.some((w) => w.to[0] === id && w.to[1] === 'p:' + k)) continue; // (a wire into it: deadwires.js speaks of that)
      // (a choice only: a number can be read under another name, worked out on the page from look, so finding it in no
      // kernel says nothing; tried over the examples, nine in ten of such numbers were alive)
      if (!p.choice) continue;
      // (where every new node of this type starts, as the studio and add write it: nobody chose it, so it is no mistake to tell of)
      if (d.fresh && k in d.fresh && JSON.stringify(v) === JSON.stringify(d.fresh[k])) continue;
      // (a number read by the name its writer gave it: that name can be the very place the start reads, as the "t" of a
      // Stagger is "a", so it builds the same; but it says which number it means, and stays right when the writer changes)
      if (v === 'name' && p.choice.includes('name')) continue;
      const g = copy(graph); delete g.nodes[id].params[k];
      if (same(g)) dead.push({ node: id, kind: 'slider', param: k });
    }
  }
  return dead;
}
