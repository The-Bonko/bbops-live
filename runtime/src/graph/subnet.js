// bbops live — subnets: a node that holds a graph.
//
// A Subnet node is a graph inside a node. From outside it is one node with a
// few inputs, outputs and parameters; inside are small nodes between a Subnet
// Input (left) and a Subnet Output (right):
//
//   n5: { type: 'subnet', title: 'Glow', x, y,
//         params: { amount: 2 },                    values of what it shows outside
//         refs: [{ name: 'mode', node: 'n3', param: 'mode' }],
//         graph: { nodes: {
//             n1: { type: 'subin',  ports: [{ name: 'source' }],
//                                   knobs: [{ name: 'amount', v: 1, min: 0, max: 4, help }] },
//             n2: { type: 'subout', ports: [{ name: 'out' }] }, n3: { … } },
//           wires: [{ from: ['n1', 'source'], to: ['n3', 'source'] },
//                   { from: ['n1', 'amount'], to: ['n3', 'p:gain'] }, …] } }
//
// The two end nodes are the one place that says what the subnet looks like
// from outside:
//   ports of the Input    its inputs (a field of any type)
//   knobs of the Input    its number parameters. Inside, a knob is an output of
//                         the Input that is wired to parameter ports (see PORT
//                         in types.js), so one knob can drive several sliders.
//   ports of the Output   its outputs
//   refs                  parameters that cannot travel over a wire (a colour,
//                         a choice, text, code): the subnet shows the very
//                         parameter of the node inside.
// How its panel looks is kept there as well: "tab" (the section) and "help" of a
// knob or a ref, and in the Input "order", the names from top to bottom when that
// is not the order they were made in, and "presets" (presets.js). None of it
// reaches a kernel.
//
// A node of the library can come with a graph inside as well ("inside" in its
// definition). It opens to look at, and stays what the library says it is
// until "Make editable" turns it into a Subnet node of your own.
//
// A node inside with "only: 'behind'" is left out while nothing is wired into that port of the Input, so what comes
// after it does what it does with nothing wired in. A wire inside with "unless: 'picture'" is left out while something
// is: the way the graph goes without that port, which another way takes over.
//
// The runtime never sees a subnet: flatten() folds every one of them into its
// parent before anything else happens, so it costs nothing while it runs. The
// ids of the nodes inside get the path as a prefix (n5_n3), so what a solver
// held is found again when the graph is built again, and the load per node
// still has a name to hang on. Every port of an end node becomes a Null node
// of the flat graph (n5_n1_source), a knob becomes a Value node (or a Null
// when a wire drives it from outside). The editor reads types, pictures and
// numbers of a subnet from those.
//
// The display flag of a graph (graph.view) is a path: 'n5/n3'.

import { placeOf } from './modelcm.js';
import { PORT, portable } from './types.js';
import { channelName, channelParams, channelsOf, conductorIn, conductorInside, TEMPO, tempoOf } from './conductor.js';
import { named } from './delay.js';
import { CODED, codeParams, inputNames } from './codesliders.js';
import { MADE } from './recipes.js';
import { EVENT_PORT, WRAP, compEvents, knobParams, refsOf, shownComp } from './project.js';
import { driveId, everyOf, hasDrives, inBeats, isMuted, modulateInside, withDrives } from './modulate.js';
import { directorInto, glideParams, glides, hasStates, perPointState, stateByParams, stateParam, stateTarget, withStates, STATE } from './states.js';

export const SEP = '_';
export const PATH = '/';

// A name for a port or a knob that can be part of the name of a kernel function.
export function safeName(text, taken = [], fallback = 'port') {
  let s = String(text ?? '').replace(/[^A-Za-z0-9]/g, '');
  if (!/^[A-Za-z]/.test(s)) s = fallback + s;
  let name = s, i = 2;
  while (taken.includes(name)) name = s + i++;
  return name;
}

// The graph inside a node, when it has one. A Wave that is simulated has none: it is no sum of small nodes.
export const insideOf = (node, library) => (node?.type === 'button' && node.params?.mode === 'plain' ? null : MADE[node?.type] && library?.[node.type] ? MADE[node.type](node.params) : node?.type === 'modulate' ? modulateInside(node.params) : node?.type === 'conductor' ? conductorInside(node) : node?.type === 'subnet' ? node.graph || { nodes: {}, wires: [] } : (!node?.dense && !(node?.type === 'wave' && node.params?.mode === 'simulate') && library?.[node?.type]?.inside) || null);

// The two end nodes of the graph inside a subnet.
export function ends(g) {
  const r = { iid: null, inn: null, oid: null, outn: null };
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    if (n.type === 'subin' && !r.inn) { r.iid = id; r.inn = n; }
    if (n.type === 'subout' && !r.outn) { r.oid = id; r.outn = n; }
  }
  return r;
}

// The refs of a subnet. A Model (model.js) shows besides its own the "output" and "level of detail" of the Volume to
// Mesh that gives its mesh (modelbake.js), so every Model has them, an old one too.
function refsIn(node, g) {
  const own = node.refs || [];
  if (node.kind !== 'model' || !g) return own;
  const { outn, oid } = ends(g), w = (g.wires || []).find((x) => x.to[0] === oid && x.to[1] === 'mesh'), id = w?.from[0];
  if (!outn || g.nodes?.[id]?.type !== 'volumetomesh') return own;
  const more = [{ name: 'output', node: id, param: 'bake', tab: 'Bake' }, { name: 'lod', node: id, param: 'lod', tab: 'Bake' }].filter((r) => !own.some((x) => x.name === r.name));
  return [...own, ...more];
}
// The parameter a subnet shows for one of its refs: that of the node inside.
function refParam(g, ref, library) {
  const n = g.nodes?.[ref.node], d = n && defOf(n, library);
  const p = d?.params?.[ref.param];
  if (!p) return null;
  // When it shows hangs on choices and wires that are inside: the panel of the subnet does not have those.
  const { when, show, free, needs, points, per, row, tab, ...rest } = p, at = ref.tab ?? tab;
  return { ...rest, ...(at ? { tab: at } : {}), ...(ref.help ? { help: ref.help } : {}), ...shownAs(ref), v: n.params?.[ref.param] ?? p.v, ref: [ref.node, ref.param] };
}
// How a knob or a ref stands on a panel, beside its section and help (published.js): "label", the words on the panel
// instead of its name; "as", how a number is shown ('toggle' for 0 and 1); "hide", left off the panel of a page.
const shownAs = (it) => ({ ...(it.label ? { label: it.label } : {}), ...(it.as ? { as: it.as } : {}), ...(it.hide ? { hide: true } : {}) });

// The parameters a Comp node has on top of those of its type: the knobs of the comp it shows, and what else that comp
// puts outside (a colour, a text, a choice). outside: [node, param] in the comp, key: its name in the built comp.
export function compParams(node, library) {
  const comp = shownComp(node), out = knobParams(node);
  for (const r of refsOf(comp)) {
    const p = refParam(comp.graph, r, library), t = p && target(WRAP + SEP, comp.graph, r.node, r.param, library);
    if (!p || !t) continue;
    const { ref, fixed, tab, ...rest } = p;
    out['v_' + r.name] = { ...rest, label: r.name, help: p.help || `"${r.name}" of ${comp.name}, for this node alone`, ...(portable(p) ? null : { wire: false }), outside: ref, key: t.key };
  }
  return out;
}

// What a node looks like to the editor: the definition of its type, or for a
// Subnet and its two end nodes what the node itself says. A node with states has the slider "state" as well.
export function defOf(node, library) {
  const d = bareDef(node, library);
  return d && glides(node) && !d.params[STATE] ? { ...d, params: { [STATE]: stateParam(node, d), ...(perPointState(d) ? stateByParams(node) : {}), ...glideParams(), ...d.params } } : d; // (a Text springs on the page: index.js)
}
function bareDef(node, library) {
  const d = library?.[node?.type];
  if (!d) return null;
  if (node.type === 'subin') {
    const ports = node.ports || [], knobs = node.knobs || [];
    return { ...d, in: [], out: [...ports.map((p) => p.name), ...knobs.map((k) => k.name)],
      outs: Object.fromEntries([...ports.map((p) => [p.name, { type: 'any' }]), ...knobs.map((k) => [k.name, { type: 'value' }])]), params: {} };
  }
  if (node.type === 'subout') {
    return { ...d, in: (node.ports || []).map((p) => ({ name: p.name, help: p.help || '', type: 'any', label: '' })), out: [], outs: {}, params: {} };
  }
  if (CODED[node.type]) { const names = d.params.names ? inputNames(node, d.in.filter((i) => i.type !== 'points').map((i) => i.name)) : {}; return { ...d, ...(typeof node.title === 'string' && node.title.trim() ? { title: node.title.trim().slice(0, 60) } : null), in: d.in.map((i) => (names[i.name] ? { ...i, label: names[i.name] } : i)), params: { ...d.params, ...codeParams(node, d.params, CODED[node.type]) } }; } // (the names its code gives its inputs stand on its ports) // its sliders have the names its code gives them
  if (node.type === 'comp') { // the knobs of the comp it shows, and an output for every Event Out in it
    const more = compParams(node, library), events = compEvents(shownComp(node)).map((e) => EVENT_PORT + e);
    const withOuts = events.length ? { ...d, out: [...d.out, ...events], outs: { ...d.outs, ...Object.fromEntries(events.map((o) => [o, { type: 'value', label: 'event' }])) } } : d;
    return Object.keys(more).length ? { ...withOuts, params: { ...withOuts.params, ...more } } : withOuts;
  }
  if (node.type === 'conductor') { // its channels: sliders and outputs
    const names = channelsOf(node).map((c) => c.name);
    return { ...d, out: names, outs: Object.fromEntries(names.map((o) => [o, { type: 'value' }])), params: { ...channelParams(node), ...d.params } };
  }
  // The handles in the picture are there for some of its words only: a shape in space, not a flat one.
  if (d.gizmo?.only) return Object.entries(d.gizmo.only).every(([k, l]) => l.includes(node.params?.[k] ?? d.params[k].v)) ? d : { ...d, gizmo: null };
  if (node.type !== 'subnet') return d;
  const g = insideOf(node, library), { inn, outn } = ends(g);
  const params = {};
  for (const k of inn?.knobs || []) params[k.name] = { v: k.v, min: k.min, max: k.max, help: k.help || '', ...(k.tab ? { tab: k.tab } : {}), ...(k.step ? { step: k.step } : {}), ...(k.soft ? { soft: k.soft } : {}), ...shownAs(k), knob: true };
  for (const r of refsIn(node, g)) { const p = refParam(g, r, library); if (p) params[r.name] = p; }
  const place = (k) => { const i = inn?.order ? inn.order.indexOf(k) : -1; return i < 0 ? Infinity : i; }; // a new one goes last
  const shown = inn?.order ? Object.fromEntries(Object.entries(params).sort(([a], [b]) => (place(a) === place(b) ? 0 : place(a) - place(b)))) : params;
  const outs = (outn?.ports || []).map((p) => p.name);
  return { ...d, title: node.title || d.title, help: node.help || d.help,
    in: (inn?.ports || []).map((p) => ({ name: p.name, help: p.help || '', type: 'any', label: '' })),
    out: outs, outs: Object.fromEntries(outs.map((o) => [o, { type: 'any' }])), params: shown, presets: inn?.presets || null };
}

// Where an output of a node of one level is found in the flat graph:
// [node, output]. prefix: the path to that level ('' at the top, 'n5_' inside n5).
export function flatOut(prefix, g, id, port, library) {
  const n = g.nodes?.[id];
  if (n?.type === 'subin') return [prefix + id + SEP + port, 'out'];
  const inner = insideOf(n, library);
  if (inner) return [prefix + id + SEP + ends(inner).oid + SEP + port, 'out'];
  return [prefix + id, port];
}
// The same for an input: [node, input].
export function flatIn(prefix, g, id, port, library) {
  const n = g.nodes?.[id];
  if (n?.type === 'subout') return [prefix + id + SEP + port, 'source'];
  const inner = insideOf(n, library);
  if (inner) return [prefix + id + SEP + ends(inner).iid + SEP + (port.startsWith(PORT) ? port.slice(PORT.length) : port), 'source'];
  return [prefix + id, port];
}

// The level a path leads to: { g, prefix, owner } with owner the subnet node
// the level is the inside of (null at the top), or null when the path is gone.
export function levelAt(root, path, library) {
  let g = root, prefix = '', owner = null;
  for (const id of path) {
    owner = g.nodes?.[id];
    const inner = insideOf(owner, library);
    if (!inner) return null;
    g = inner; prefix += id + SEP;
  }
  return { g, prefix, owner };
}

// The node of the flat graph that the display flag stands on.
function flatView(root, library) {
  if (!root.view) return {};
  const ids = String(root.view).split(PATH), last = ids.pop();
  const at = levelAt(root, ids, library), n = at?.g.nodes?.[last];
  if (!n) return {};
  const d = defOf(n, library), inner = insideOf(n, library);
  if (n.type === 'subout') { const p = n.ports?.[0]?.name; return p ? { view: at.prefix + last + SEP + p } : {}; }
  if (n.type === 'subin' || inner) {
    const port = d?.out.includes(root.viewOut) ? root.viewOut : d?.out[0];
    return port ? { view: flatOut(at.prefix, at.g, last, port, library)[0] } : {};
  }
  return { view: at.prefix + last, viewOut: root.viewOut };
}

// Does this graph hold a subnet anywhere? (Only then it has to be folded flat.)
export const hasSubnets = (graph, library) => hasDrives(graph) || hasStates(graph) || Object.values(graph?.nodes || {}).some((n) => insideOf(n, library));

// The same graph without subnets. The graph it is given is left as it is.
export function flatten(root, library) {
  const out = { ...root, nodes: {}, wires: [], watch: [], heard: [] }; // watch: every Modulate and Drive, and a "state" that they or a wire move, as [its name, the node that holds its number]; heard: what comes into a Modulate that does not listen to the clock, as [its name + 'I', node, output]
  delete out.view; delete out.viewOut;
  if (root.camera) out.camera = String(root.camera).split(PATH).join(SEP); // the project's camera, by its flat name

  // live: the ports of this level's Subnet Input that something outside feeds.
  // An input nobody feeds does not exist inside either, so a node in there
  // falls back on what it does with nothing wired in.
  // bpm: the tempo of the levels above this one (conductor.js).
  (function expand(g, prefix, live, depth, bpm) {
    if (depth > 16) throw Object.assign(new Error('subnets are nested too deep (a subnet inside itself?)'), { nodes: [prefix.slice(0, -SEP.length)] });
    g = withDrives(withStates(named(g, prefix), library));
    const leads = conductorIn(g); if (leads) bpm = tempoOf(g.nodes[leads]);
    const nodes = g.nodes || {}, wires = g.wires || [];
    const there = (n) => !!n && (!n.only || live.has(n.only)); // only: the port of the Input this node is there for
    const alive = (from) => { const n = nodes[from[0]]; return there(n) && (n.type !== 'subin' || live.has(from[1])); };
    for (let [id, n] of Object.entries(nodes)) {
      if (n.type === 'subin' || n.type === 'subout' || !there(n)) continue; // the ports of this level: made by the level above
      const inner = insideOf(n, library);
      if (n.watch) out.watch.push([prefix + id, prefix + id]);
      // listen: a parameter that cannot take a wire follows a knob of this level by its name (an Audio Hub, recipes.js).
      if (!inner && n.listen) { const at = ends(g).iid; n = { ...n, listen: Object.fromEntries(Object.entries(n.listen).map(([k, name]) => [k, prefix + at + SEP + name + '_value'])) }; }
      if (!inner) { out.nodes[prefix + id] = n.block ? { ...n, block: prefix + n.block } : n; continue; }
      const P = prefix + id + SEP, { iid, inn, oid, outn } = ends(inner);
      if (n.type === 'modulate') {
        if (n.params?.tempo === 'fit' || inBeats(n.params)) n = { ...n, params: { ...n.params, every: everyOf(n.params, root.duration, nodes[n.driveOf]?.type === 'conductor' ? tempoOf(nodes[n.driveOf]) : bpm) } };
        out.watch.push([prefix + id, P + oid + SEP + 'out']);
        if (inner.heard && !n.bypass) { const [from, o] = inner.heard; out.heard.push([prefix + id + 'I', ...(from === 'in' ? [P + iid + SEP + o, 'out'] : [P + from, o])]); }
      }
      if (n.type === 'conductor' && !n.bypass) for (const c of channelsOf(n)) out.watch.push([channelName(prefix + id, c.name), P + oid + SEP + c.name]);
      // A library node that opens keeps its parameters under their own names;
      // inside, its knobs carry those names.
      const fed = new Set();
      for (const w of wires) if (w.to[0] === id && alive(w.from) && !(w.unless && live.has(w.unless))) fed.add(w.to[1].startsWith(PORT) ? w.to[1].slice(PORT.length) : w.to[1]);
      const inside = new Set();
      for (const p of inn?.ports || []) if (fed.has(p.name)) { out.nodes[P + iid + SEP + p.name] = { type: 'null' }; inside.add(p.name); }
      for (const k of inn?.knobs || []) {
        // A wire with a range, or one that adds to the slider, needs the slider itself behind the knob.
        const own = !fed.has(k.name) || wires.some((w) => w.to[0] === id && w.to[1] === PORT + k.name && (w.range || w.add));
        out.nodes[P + iid + SEP + k.name] = !own ? { type: 'null' } : { type: 'value', params: { value: n.params?.[k.name] ?? k.v }, ...(n.keys?.[k.name] && !isMuted(n, k.name) ? { keys: { value: n.keys[k.name] }, limits: { value: { min: k.min, max: k.max } }, ...(n.after?.[k.name] ? { after: { value: n.after[k.name] } } : null) } : null) };
        inside.add(k.name);
        // The keys of a channel count on what is wired into "time" of their Conductor: then it is a Keys, as you would make by hand.
        const at = out.nodes[P + iid + SEP + k.name];
        if (n.type === 'conductor' && at.type === 'value' && fed.has('time')) {
          Object.assign(at, { type: 'keys', params: { ...at.params, min: k.min, max: k.max } }); delete at.limits;
          out.wires.push({ from: [P + iid + SEP + 'time', 'out'], to: [P + iid + SEP + k.name, 'time'] });
        }
      }
      for (const p of outn?.ports || []) out.nodes[P + oid + SEP + p.name] = { type: 'null' };
      if (n.bypass) {
        // Bypassed: its first input goes on to every output, and nothing inside takes part.
        const first = inn?.ports?.[0]?.name;
        if (first && inside.has(first)) for (const p of outn?.ports || []) out.wires.push({ from: [P + iid + SEP + first, 'out'], to: [P + oid + SEP + p.name, 'source'] });
        continue;
      }
      if (n.kind === 'model') (out.models ||= []).push({ prefix: P, volume: P + oid + SEP + 'volume', ...(n.space === 'cm' ? { space: 'cm', iid, oid, place: placeOf(n), ...(n.motion === 'always' ? { motion: 'always' } : null), ...(['x', 'y', 'z', 'scale'].some((k) => n.keys?.[k]?.length) ? { placeKeys: Object.fromEntries(['x', 'y', 'z', 'scale'].filter((k) => n.keys?.[k]?.length).map((k) => [k, n.keys[k]])) } : null) } : null) }); // (modelbake.js: what a baked Model gives)
      expand(inner, P, inside, depth + 1, bpm);
    }
    for (const w of wires) {
      if (!alive(w.from) || !there(nodes[w.to[0]]) || (w.unless && live.has(w.unless))) continue;
      if (nodes[w.to[0]].type === 'conductor' && w.to[1] === PORT + 'tempo') continue; // the tempo was taken over when it was set (conductor.js)
      const to = flatIn(prefix, g, w.to[0], w.to[1], library);
      if ((w.range || w.add) && w.to[1].startsWith(PORT) && insideOf(nodes[w.to[0]], library)) to[1] = PORT + 'value';
      out.wires.push({ from: flatOut(prefix, g, w.from[0], w.from[1], library), to, ...(w.range ? { range: w.range } : null), ...(w.add ? { add: true } : null), ...(w.delay ? { delay: w.delay, name: w.name } : null) });
    }
  })(root, '', new Set(), 0, TEMPO);

  Object.assign(out, flatView(root, library));
  return out;
}

// --------------------------------------------------------------- for the editor

// The parameter behind a parameter of a node, for a value that is to be set
// while the graph runs: { node, param, key } with key its name in the runtime
// ('n5_n3_gain'), following refs and knobs down into subnets. flat: the name of that node in the flat graph.
// track: the name its keys go by. In a node with states (states.js) the key is that of the number in the state a
// change goes into, with "state" the place of that one; stateAt(node, flat) says where the node is along its
// states now (left out: where its slider stands). drive: the name of its Drive when that is another than usual.
export function target(prefix, g, id, k, library, stateAt) {
  const t = plainTarget(prefix, g, id, k, library, stateAt);
  if (!t || t.track) return t;
  t.track = t.key;
  if (!glides(t.node)) return t;
  const params = library[t.node.type]?.params || {}, page = t.param === STATE ? Object.values(params).some((p) => p.dom) : !!params[t.param]?.dom;
  const link = t.node === g.nodes?.[id] ? directorInto(g, id, library)?.link || null : null; // (states linked by name to a Director)
  return Object.assign(t, stateTarget(t.node, t.param, t.flat, page, stateAt?.(t.node, t.flat), link));
}
function plainTarget(prefix, g, id, k, library, stateAt) {
  const n = g.nodes?.[id];
  if (!n) return null;
  if (k === STATE && glides(n) && !bareDef(n, library)?.params[STATE]) return { node: n, param: k, key: prefix + id + '_' + k, flat: prefix + id };
  if (n.type === 'subnet') {
    const inner = insideOf(n, library), { iid, inn } = ends(inner);
    if (inn?.knobs?.some((x) => x.name === k)) return { node: n, param: k, key: prefix + id + SEP + iid + SEP + k + '_value', knob: true, flat: prefix + id };
    const r = refsIn(n, inner).find((x) => x.name === k);
    return r ? target(prefix + id + SEP, inner, r.node, r.param, library, stateAt) : null;
  }
  // A node of the library that opens: its parameters are the knobs inside it.
  const inner = insideOf(n, library);
  if (inner) return { node: n, param: k, key: prefix + id + SEP + ends(inner).iid + SEP + k + '_value', knob: true, flat: prefix + id };
  return { node: n, param: k, key: prefix + id + '_' + k, flat: prefix + id };
}

// The nodes of the flat graph that belong to a node of one level.
export function flatIds(prefix, g, id, library, flat) {
  const n = g.nodes?.[id];
  // What the states of the node are made of, and the Drives on its sliders, are a part of it.
  if (n?.states) { const { states, ...bare } = n, p = prefix + id + 'S';
    return [...new Set([...flatIds(prefix, { nodes: { [id]: bare } }, id, library, flat), ...Object.keys(flat.nodes).filter((f) => f.startsWith(p))])]; }
  if (n?.drives) { const { drives, ...bare } = n, p = Object.keys(drives).map((k) => prefix + driveId(id, k) + SEP);
    return [...flatIds(prefix, { nodes: { [id]: bare } }, id, library, flat), ...Object.keys(flat.nodes).filter((f) => p.some((x) => f.startsWith(x)))]; }
  if (n?.type === 'subin' || n?.type === 'subout' || insideOf(n, library)) { const p = prefix + id + SEP; return Object.keys(flat.nodes).filter((f) => f.startsWith(p)); }
  return flat.nodes[prefix + id] ? [prefix + id] : [];
}

// A new, empty subnet: one input, one output, wired straight through.
export function emptySubnet() {
  return {
    nodes: {
      n1: { type: 'subin', x: 40, y: 80, ports: [{ name: 'source' }], knobs: [] },
      n2: { type: 'subout', x: 560, y: 80, ports: [{ name: 'out' }] },
    },
    wires: [{ from: ['n1', 'source'], to: ['n2', 'out'] }],
  };
}

// An Input node at the top level of a graph: the knobs a comp puts outside (instances.js). The graph by itself runs with
// their defaults: each knob becomes a Value node, as flatten() makes of the knob of a subnet nobody drives.
export const hasTopKnobs = (graph) => Object.values(graph?.nodes || {}).some((n) => n.type === 'subin' || n.type === 'subout');
export function topKnobs(graph) {
  const nodes = {}, { iid, inn } = ends(graph), knobs = new Set((inn?.knobs || []).map((k) => k.name));
  for (const [id, n] of Object.entries(graph.nodes)) if (n.type !== 'subin' && n.type !== 'subout') nodes[id] = n;
  for (const k of inn?.knobs || []) nodes[iid + SEP + k.name] = { type: 'value', params: { value: k.v } };
  const wires = [];
  for (const w of graph.wires || []) {
    if (!nodes[w.to[0]]) continue;
    if (w.from[0] === iid && knobs.has(w.from[1])) wires.push({ ...w, from: [iid + SEP + w.from[1], 'out'] });
    else if (nodes[w.from[0]]) wires.push(w);
  }
  return { ...graph, nodes, wires };
}
