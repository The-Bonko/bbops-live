// bbops live — hints: what is right, and could be made in a handier way.
//
//   hintsOf(graph, library)    [{ path, id, message }], as advise() of advice.js gives them; [] when there is nothing to say
//
// validate() names mistakes and advise() what is most likely not meant. What stands here does what it should, but whoever
// opens the graph has more to change than needed: keys where one Drive says the same, or a part that was made three times
// over. Only an agent hears it (tools/agent.mjs check): in the studio keys are a choice, and orange means trouble.
//
// Reads the graph and leaves it as it is. No page, no GPU.

import { portable } from './types.js';
import { defOf } from './subnet.js';
import { AFTERS, DURATION, FPS, afterOf } from './tracks.js';
import { isMuted } from './modulate.js';

const MANY = 3; // so many times the same is a repetition
const PART = 3; // and a part is at least this many nodes of its own: less is quicker made than repeated
const num = (v) => +(+v).toFixed(3), near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const drive = (k, d) => `"drives": ${JSON.stringify({ [k]: { source: 'time', ...d } })}`;

// Keys that go on at one speed over the whole timeline, or over and over: { from, to, every } in seconds, or null.
export function steady(keys, after, end) {
  const a = keys[0], b = keys[keys.length - 1], speed = (b.v - a.v) / (b.f - a.f);
  if (keys.length < 2 || !Number.isFinite(speed) || !speed) return null;
  if (!keys.every((k, i) => i === keys.length - 1 || k.to === 'linear' && near(k.v + speed * (keys[i + 1].f - k.f), keys[i + 1].v))) return null;
  return a.f <= 1 && (after === AFTERS[1] || after === AFTERS[0] && b.f >= end - 1) ? { from: num(a.v), to: num(b.v), every: num((b.f - a.f) / FPS) } : null;
}
// Keys that go to and fro between two numbers, always in the same time.
export function toAndFro(keys, after) {
  if (keys.length < 2 || near(keys[0].v, keys[1].v)) return null;
  const gap = keys[1].f - keys[0].f, same = keys.every((k, i) => near(k.v, keys[i % 2].v) && (!i || Math.abs(k.f - keys[i - 1].f - gap) <= 1));
  return same && (keys.length > 3 || after === AFTERS[2] && keys.length === 2 || after === AFTERS[1] && keys.length === 3) ? { from: num(keys[0].v), to: num(keys[1].v), every: num(2 * gap / FPS) } : null;
}

// The parts of one level that were made more than once: the same nodes, wired in the same way, whatever their sliders.
// Gives [{ ids: the last node of each, size: how many nodes each has for itself }], the largest first.
export function repeated({ nodes = {}, wires = [] }) {
  const known = new Map(), into = new Map();
  for (const w of wires) if (nodes[w.from[0]] && nodes[w.to[0]]) into.set(w.to[0], [...(into.get(w.to[0]) || []), w]);
  // What a node is made of: a text that is equal for equal parts, and the nodes in it. null: it goes round in a circle.
  const part = (id, above) => {
    if (above.has(id)) return null;
    if (known.has(id)) return known.get(id);
    const all = new Set([id]), from = [], on = new Set(above).add(id);
    for (const w of into.get(id) || []) {
      const p = part(w.from[0], on);
      if (!p) { known.set(id, null); return null; }
      p.all.forEach((x) => all.add(x)); from.push(`${w.to[1]}<${w.from[1]}:${p.key}`);
    }
    // Numbered, so the text of a deep graph stays short.
    const text = `${nodes[id].type}(${from.sort().join()})`, got = { key: texts.get(text) ?? texts.set(text, texts.size).get(text), all };
    known.set(id, got);
    return got;
  };
  const texts = new Map(), like = new Map(), found = [], told = new Set();
  for (const id of Object.keys(nodes)) { const p = part(id, new Set()); if (p) like.set(p.key, [...(like.get(p.key) || []), { id, all: p.all }]); }
  for (const same of like.values()) {
    if (same.length < MANY) continue;
    // What several of them share (one Noise into three Blurs) is not a repetition.
    const uses = new Map(); for (const s of same) for (const x of s.all) uses.set(x, (uses.get(x) || 0) + 1);
    const own = same.map((s) => [...s.all].filter((x) => uses.get(x) === 1)), size = Math.min(...own.map((o) => o.length));
    if (size >= PART) found.push({ ids: same.map((s) => s.id), size, own: own.flat() });
  }
  return found.sort((a, b) => b.size - a.size || b.ids.length - a.ids.length).filter((f) => { if (f.own.some((x) => told.has(x))) return false; f.own.forEach((x) => told.add(x)); return true; }).map(({ ids, size }) => ({ ids, size }));
}

export function hintsOf(root, library) {
  const found = [], end = (root?.duration || DURATION) * FPS;
  (function level(g, path) {
    const say = (id, message) => found.push({ path, id, message }), alike = new Map();
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      const d = defOf(n, library);
      for (const [k, keys] of Object.entries(n.keys || {})) {
        if (!d?.params[k] || isMuted(n, k) || !Array.isArray(keys) || keys.length < 2 || !keys.every((q) => typeof q.v === 'number')) continue;
        const after = afterOf(n, k), shape = JSON.stringify([after, keys.map((q) => [q.f - keys[0].f, q.v, q.to || 'smooth'])]);
        alike.set(shape, [...(alike.get(shape) || []), { id, k }]);
        if (!portable(d.params[k]) || n.type === 'keys' || n.type === 'conductor') continue; // (a Drive cannot go there)
        const on = steady(keys, after, end), to = !on && toAndFro(keys, after);
        if (on) say(id, `"${k}" has keys that go on at one speed. A Drive says that in one line, and its speed is a slider: ${drive(k, { shape: 'loop', ...on })}`);
        if (to) say(id, `"${k}" has ${keys.length} keys that go to and fro. A Drive says that in one line: ${drive(k, { shape: 'pingpong', ...to })}`);
      }
      if (n.graph) level(n.graph, [...path, id]);
    }
    for (const same of alike.values()) if (same.length >= MANY) say(same[0].id, `${same.map((s) => `${s.id}.${s.k}`).join(', ')} have the same keys. Put them once on a channel of a Conductor and wire that into all of them; a "delay" (seconds) on a wire lets one come after the other`);
    for (const { ids, size } of repeated(g || {})) say(ids[0], `${ids.join(', ')} are the ends of ${ids.length} parts that are built the same, of ${size} nodes each. Make it once: a comp, shown in a Layout that names its block ${ids.length} times, with what differs by a rule under "vary" (for curves: a Curve Duplicate)`);
  })(root, []);
  return found;
}
