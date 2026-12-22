// bbops live — the Style Mode node: the style of the project goes along to one of its modes (day, night) while it runs.
//
// The values of a style are written into the graph before it is compiled (style.js), so there the kernels know nothing of
// it. This node says how far the picture is on its way from those values to the ones of a mode: every field that
// follows a name which differs in that mode gets a number in between, a word such as a font changes halfway. That is
// plain code, at every fixed step, for the kernels and for the words on the page alike, also in the comps that Comp
// nodes show. A field with keys of its own is left alone.
//
// "amount" is a slider with keys, or a wire from a number the runtime has: a Menu, a Director, a Value, a Keys, a Page In.
// A wire glides, in "glide" seconds: a click gives a jump. The slider and its keys say every moment themselves.

import { modeRows } from './style.js';
import { PORT } from './types.js';

const DT = 1 / 60;

// The wire into "amount", taken out of a flat graph: the number of the runtime it stands for, or bad: it has none.
export function resolveModes(graph) {
  const nodes = graph?.nodes || {}, ids = Object.keys(nodes).filter((id) => nodes[id].type === 'stylemode');
  if (!ids.length) return graph;
  const wires = graph.wires || [], into = (id, port) => wires.find((w) => w.to[0] === id && w.to[1] === port), out = { ...graph, nodes: { ...nodes }, wires };
  for (const id of ids) {
    const wire = into(id, PORT + 'amount');
    if (!wire) continue;
    let from = wire;
    while (from && nodes[from.from[0]]?.type === 'null' && !nodes[from.from[0]].bypass) from = into(from.from[0], 'source');
    const src = from?.from[0], s = nodes[src], port = from?.from[1];
    const key = !s || s.bypass || into(src, PORT + 'value') ? null : (['pagein', 'midiin'].includes(s.type) && port === 'out') || (s.type === 'director' && port === 'state') ? 'now'
      : s.type === 'menu' && ['scene', 'chosen', 'opened'].includes(port) ? port : s.type === 'value' || (s.type === 'keys' && !into(src, 'time')) ? 'value' : null;
    out.wires = out.wires.filter((w) => w !== wire);
    out.nodes[id] = { ...nodes[id], amountFrom: key ? { node: src, out: port, key: `${src}_${key}`, range: wire.range || null } : { bad: true } };
  }
  return out;
}

// graph, comps: as they were given (with the values of the style in them). look: the style. list: feature.modes.
// num(key): a number of the runtime. set(key, v): gives one its value; put(key, v): one of this node itself.
export function createModes(list, { graph, comps, look, num, set, put }) {
  const wrong = [], rows = new Map(), dark = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  list.forEach((m, at) => {
    if (m.from?.bad) wrong.push([m.id, 'What is wired into "amount" is a number only the video card has. Wire a Menu, a Director, a Value, a Keys or a Page In, or use keys on the slider.']);
    if (!look?.modes?.[m.mode]) { wrong.push([m.id, m.mode ? `The style of the project has no mode "${m.mode}".` : 'Choose which mode of the style it goes to. They are made in the panel Style.']); return; }
    for (const [g, before] of [[graph, ''], ...(comps || []).map((c) => [c.graph, `comp:${c.id}:`])]) for (const r of modeRows(g, look, m.mode)) {
      if (r.node.keys?.[r.param]?.length) continue;
      const key = before + r.key;
      if (!rows.has(key)) rows.set(key, { from: r.from, to: [] });
      rows.get(key).to.push([at, r.to]);
    }
  });
  let now, next, was;
  const clean = () => { now = list.map(() => null); next = 0; was = ''; };
  clean();
  const clamp = (v) => Math.min(1, Math.max(0, +v || 0));
  const wanted = (m) => {
    if (m.follow === 'dark device') return dark?.matches ? 1 : 0;
    if (!m.from?.key) return clamp(num(m.id + '_amount'));
    const v = num(m.from.key), r = m.from.range;
    return clamp(r ? r[0] + v * (r[1] - r[0]) : v);
  };
  const mix = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : k < 0.5 ? a : b);
  return {
    problems: () => wrong,
    // The values at a step. What glides goes on from where it is; the rest is worked out for any moment.
    at(f) {
      const steps = Math.max(0, Math.min(600, f + 1 - next));
      list.forEach((m, i) => {
        const to = wanted(m), glides = m.follow === 'dark device' || !!m.from?.key, s = +num(m.id + '_glide') || 0;
        if (!glides || now[i] === null || s <= 0) now[i] = to;
        else if (steps) { now[i] += (to - now[i]) * (1 - Math.exp(-3 * DT * steps / s)); if (Math.abs(to - now[i]) < 0.002) now[i] = to; }
        put(m.id + '_now', now[i]);
      });
      next = f + 1;
      const sig = now.join();
      if (sig === was) return;
      was = sig;
      for (const [key, r] of rows) set(key, r.to.reduce((v, [i, to]) => mix(v, to, now[i]), r.from));
    },
    // From the graph this one takes the place of, by the name of the node.
    hand: () => Object.fromEntries(list.map((m, i) => [m.id, now[i]])),
    take(old, f) { list.forEach((m, i) => { if (typeof old?.[m.id] === 'number') now[i] = old[m.id]; }); next = f; },
    reset: clean,
    // A paused picture takes a changed device setting along as well.
    watch(again) { dark?.addEventListener('change', again); return () => dark?.removeEventListener('change', again); },
  };
}
