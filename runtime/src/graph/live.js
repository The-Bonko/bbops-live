// bbops live — beyond realtime: the part of a slider or a choice that only a render can carry.
//
// A parameter can have a third bound next to "soft" (the range the slider shows) and "max" (what it can be): "live",
// how far it still plays in real time on a desktop card at 1080p (measured on an RTX 5090). Past it a node is
// "render only": the studio marks it in amber, and what is played depends on the target of the project:
//   Web       never past "live": the graph is built with the value at "live" (and weblimits.js may go lower still)
//   Desktop   the value as it is: the node stays amber and the load warns
//   Render    the studio plays a proxy (the value at "live"), the render works it out in full
// A proxy of a node without memory is the same picture, only coarser, so the studio shows it in full when it stands
// still. A simulation at another size is another simulation: its proxy "differs", and only playing it in full (or a
// render) shows the real one.
//
//   number   live: 200       past 200 is render only
//   choice   live: '192'     the choices after '192' in the list are render only
//
// Worked out while the graph is built, as weblimits.js does: the flat graph, so a node inside a subnet counts too.
//
// A node with "full: true" (the pin on its amber clock in the studio) is never a proxy: it plays as asked while the
// rest of the graph plays at its live bound. The target Web still holds it at "live": there the budget of the web wins.

const isChoice = (p) => Array.isArray(p?.choice);

// Whether a value of a parameter is past its "live" bound.
export function beyondLive(p, v) {
  if (!p || p.live === undefined || v === undefined || v === null) return false;
  if (isChoice(p)) {
    const i = p.choice.indexOf(String(v)), at = p.choice.indexOf(String(p.live));
    return i >= 0 && at >= 0 && i > at;
  }
  return typeof v === 'number' && v > +p.live;
}
// The value a proxy plays: the value itself, or the "live" bound when it is past it.
export const atLive = (p, v) => (beyondLive(p, v) ? (isChoice(p) ? String(p.live) : +p.live) : v);
// Choices that are render only, for the marks in a list.
export const renderOnly = (p, c) => isChoice(p) && beyondLive(p, c);

// The parameters of one node that are past "live": [name, value, what live plays].
export function beyondOf(node, def) {
  const out = [];
  if (!node || !def?.params) return out;
  for (const [k, p] of Object.entries(def.params)) {
    if (p.live === undefined) continue;
    const v = node.params?.[k] ?? p.v;
    if (beyondLive(p, v)) out.push([k, v, atLive(p, v)]);
  }
  return out;
}

// Puts every value that is past "live" at "live": for the Web target, and for a proxy (options.proxy).
// Gives the graph (a new one only when something changed) and the nodes that were past it.
export function resolveLive(graph, defs, { level, proxy } = {}) {
  const nodes = graph?.nodes || {}, beyond = [], memory = [], pinned = [];
  let out = null;
  for (const [id, n] of Object.entries(nodes)) {
    const d = defs[n.type], over = beyondOf(n, d);
    if (!over.length) continue;
    beyond.push(id);
    const pin = n.full && level !== 'low';
    if (pin) pinned.push(id);
    if ((d.state || d.pool) && !pin) memory.push(id); // (a pinned one is never a proxy, so it never differs)
    if (level !== 'low' && (!proxy || pin)) continue;
    const params = { ...n.params };
    for (const [k, , to] of over) params[k] = to;
    ((out ||= { ...graph, nodes: { ...nodes } }).nodes[id] = { ...n, params });
  }
  return { graph: out || graph, beyond, memory, pinned, proxied: !!out };
}
