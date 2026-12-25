// bbops live — what a graph publishes: the panel a client or a visitor gets beside the picture (studio/controls.js).
//
// The one place for it is the Input node at the top of a comp, the same node that says what a comp puts outside for a
// Comp node (subnet.js). Its knobs are the numbers, its refs the colours, texts and choices of nodes in the graph. How
// each stands on the panel is kept on the knob or the ref: "tab" (the section), "help", "label" (the words on the panel
// instead of its name), "as" ('toggle': a number that is 0 or 1) and "hide" (left off the panel). The Input says the
// order ("order") and the looks to start from ("presets": [{ name, params: { name: value } }]). None of it reaches a kernel.
//
// published(graph, library) reads it all as a list for a panel:
//
//   { controls: [{ name, label, tab, help, kind, v, min, max, step, choices, key, builds }], presets }
//
//   min, max the range of a slider: the one it is usually set in ("soft") when the parameter has one
//
//   kind     'slider', 'toggle', 'colour', 'choice' or 'text'
//   key      the name of the value in mount().set(): a number, a colour and the words of a Text change while it runs
//   builds   true when a change has to build the graph again (a choice, a text that is not the words of a Text): the
//            panel then gives the graph back with the new value in it (withValues), and the page mounts it again
//
// Nothing here changes a graph. A graph without an Input publishes nothing (null).

import { defOf, ends, target } from './subnet.js';

const isColour = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number');

function kindOf(p) {
  if (p.choice) return 'choice';
  if (isColour(p.v)) return 'colour';
  if (typeof p.v === 'string') return 'text';
  if (p.as === 'toggle' || (p.min === 0 && p.max === 1 && p.step === 1)) return 'toggle';
  return 'slider';
}

export function published(graph, library) {
  const { iid, inn } = ends(graph);
  if (!inn || (!inn.knobs?.length && !inn.refs?.length)) return null;
  // The Input of a comp looks to its panel as a Subnet around the graph would: the same order, sections and refs.
  const d = defOf({ type: 'subnet', graph, refs: inn.refs || [] }, library);
  const rows = Object.entries(d?.params || {}).filter(([, p]) => !p.hide);
  const order = ['', ...new Set(rows.map(([, p]) => p.tab || '').filter(Boolean))];
  const controls = order.flatMap((tab) => rows.filter(([, p]) => (p.tab || '') === tab)).map(([name, p]) => {
    const kind = kindOf(p), out = { name, label: p.label || name, tab: p.tab || '', help: p.help || '', kind, v: structuredClone(p.v) };
    // A slider goes over the range it is usually set in ("soft"), as the slider of the studio does.
    const [lo, hi] = p.soft && kind === 'slider' ? p.soft : [p.min ?? 0, p.max ?? 1];
    if (p.knob) return { ...out, min: lo, max: hi, step: p.step ?? (kind === 'toggle' ? 1 : 0), key: `${iid}_${name}_value`, builds: false };
    const t = target('', graph, p.ref[0], p.ref[1], library);
    const words = kind === 'text' && graph.nodes[p.ref[0]]?.type === 'text' && p.ref[1] === 'text';
    return { ...out, ...(p.min !== undefined ? { min: p.min, max: p.max, step: p.step ?? 0 } : {}), ...(p.choice ? { choices: [...p.choice] } : {}),
      key: t?.key || `${p.ref[0]}_${p.ref[1]}`, builds: kind === 'choice' || (kind === 'text' && !words), ref: [...p.ref] };
  });
  const names = new Set(controls.map((c) => c.name));
  const presets = (inn.presets || []).map((s) => ({ name: s.name, ...(s.help ? { help: s.help } : {}), params: Object.fromEntries(Object.entries(s.params || {}).filter(([k]) => names.has(k))) }));
  return { controls, presets };
}

// The graph with these values written in: { name: value } by the names of the panel. For a change that builds, and
// for a file that keeps the look a client chose. The graph that came in stays as it was.
export function withValues(graph, library, values) {
  const g = structuredClone(graph), { inn } = ends(g);
  if (!inn) return g;
  for (const [name, v] of Object.entries(values || {})) {
    const k = inn.knobs?.find((x) => x.name === name);
    if (k) { k.v = v; continue; }
    const r = inn.refs?.find((x) => x.name === name), n = r && g.nodes[r.node];
    if (n) n.params = { ...n.params, [r.param]: structuredClone(v) };
  }
  return g;
}

// A value for every control between its ends, for "Random": numbers anywhere in their range, toggles either way, a
// choice among its choices; colours and texts stay (a random colour is rarely a look). rand: () => 0..1.
export function randomValues(controls, rand = Math.random) {
  const out = {};
  for (const c of controls) {
    if (c.kind === 'slider') { const x = c.min + rand() * (c.max - c.min); out[c.name] = c.step ? Math.round(x / c.step) * c.step : +x.toFixed(4); }
    else if (c.kind === 'toggle') out[c.name] = rand() < 0.5 ? 0 : 1;
    else if (c.kind === 'choice') out[c.name] = c.choices[Math.floor(rand() * c.choices.length) % c.choices.length];
  }
  return out;
}
