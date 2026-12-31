// bbops live — keys on a choice.
//
// A choice ("type" of a Noise, "mode" of a Blend) is part of the text of the kernels, so it cannot follow a
// number as a slider does. A node whose choice has keys therefore gets one version per word that its keys
// use: hidden copies of the node with that word filled in. The node itself only says which of them counts at
// this step, from a number that the runtime works out from the track (compile.js, output()). All versions
// read the sliders of the node itself, so a slider, a wire or a key on it stays live in each of them.
//
// Only nodes without memory can do this: two versions of a Trail would each remember something else.
// Curves are worked out by plain code, which reads the word of the moment directly (../curves/run.js).

import { trackOf } from './tracks.js';
import { isMuted } from './modulate.js';

const MOST = 12; // versions of one node
const typeOf = (t) => (typeof t === 'string' ? t : t?.type);

// Can this choice of a node have keys? Not what decides about grids, types or the number of points.
export function steps(def, k) {
  const p = def.params?.[k];
  if (!p?.choice || p.out || p.hidden || p.fixed || p.count || p.row || p.per || p.code || p.points) return false;
  if (p.dom) return true; // of a Text: the page shows it
  if (def.state || def.pool || def.begin || def.end || def.event || def.inside || def.sink || def.hidden || def.count) return false;
  if (['grid', 'precision', 'ends'].includes(k) || Object.values(def.params).some((q) => q.code && !q.line)) return false;
  const outs = Object.keys(def.out || {}).map((o) => def.types?.[o]);
  return !outs.some((t) => ['camera', 'light'].includes(typeOf(t)) || t?.param === k);
}

// The same graph with the versions in it. nodes: the library. fail: makes an error that names a node.
export function withChoices(graph, nodes, fail) {
  const src = graph?.nodes || {};
  let out = null;
  for (const [id, n] of Object.entries(src)) {
    const def = nodes[n.type], words = {};
    for (const k of Object.keys(n.keys || {})) {
      const p = def?.params?.[k], track = p?.choice && !p.dom && !isMuted(n, k) && steps(def, k) && trackOf(n, k);
      if (!track) continue;
      const used = [...new Set(track.map((q) => String(q.v)))].filter((v) => p.choice.includes(v));
      if (used.length) words[k] = used;
    }
    const ks = Object.keys(words);
    if (!ks.length) continue;
    out ||= { ...graph, nodes: { ...src }, wires: [...(graph.wires || [])] };
    const first = { ...n, params: { ...n.params, ...Object.fromEntries(ks.map((k) => [k, words[k][0]])) } };
    const many = ks.reduce((m, k) => m * words[k].length, 1);
    // The words a track goes by, in the order of the number that stands for them.
    first.words = words;
    out.nodes[id] = first;
    if (many < 2 || n.bypass || Object.values(def.types || {}).length && Object.keys(def.out).every((o) => typeOf(def.types[o]) === 'curves')) continue;
    if (many > MOST) throw fail(`${def.title}: the keys on its choices make ${many} versions of it, and ${MOST} is the most`, id);
    first.versions = [];
    for (let i = 0; i < many; i++) {
      const params = { ...first.params };
      let at = id + 'K' + i;
      while (src[at] || out.nodes[at]) at += '_'; // (a node of that name is there: the version gets another)
      let rest = i;
      for (const k of ks) { params[k] = words[k][rest % words[k].length]; rest = Math.floor(rest / words[k].length); }
      const { words: _w, versions: _v, ...bare } = first;
      out.nodes[at] = { ...bare, params, like: id };
      first.versions.push(at);
      for (const w of graph.wires || []) if (w.to[0] === id) out.wires.push({ ...w, to: [at, w.to[1]] });
    }
  }
  return out || graph;
}
