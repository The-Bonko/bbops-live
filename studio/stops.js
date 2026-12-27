// bbops live studio — "stop here": the clock stops on exactly the step where something happens (CONCEPT.md, "Debugging
// can stop the clock"). The page looks at the steps before it takes them (setStops in runtime/src/index.js), so the
// picture that stays is the one of that step; because the step is fixed, the same session stops at the same step again.
//
// What can stop it: a cue of a Director (any, or one), an Event that lets one through, an event that comes into an Event
// or a Director, a click the video card knows on its way into a Counter or a Toggle, and a number the runtime knows (a Value, keys, a Page In, a Director, an Event) passing a threshold.
// A number that only the video card knows cannot stop the clock yet.
//
//   const stops = createStops({ say, level, library, changed });
//   stops.forWire(subject)     what a wire or output can stop on: { item, what } or { why } when it cannot
//   stops.ui(subject)          a row for the Inspect card, or null
//   stops.cue(flat, k)         stop on a cue of a Director (k: its line, -1: any); again: off
//   stops.has(item), stops.list(), stops.again() (a new page: send them again), stops.heard(m) (it stopped)

import { watchable, watchId } from '../runtime/src/graph/event.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const same = (a, b) => a.kind === b.kind && a.node === b.node && a.cue === b.cue && a.input === b.input && a.key === b.key && (a.comp || null) === (b.comp || null);

export function createStops({ say, level, library, changed = () => {}, told = () => {} }) {
  let list = [];
  const send = () => { say('stops', { list }); changed(); };
  const toggle = (item) => { const i = list.findIndex((x) => same(x, item)); if (i >= 0) list.splice(i, 1); else list.push(item); send(); return i < 0; };

  // The node of a level by an id of the flat graph (a node in a subnet is not one of this level: null).
  const nodeAt = (flat) => { const l = level(); if (!l || !flat?.startsWith(l.prefix)) return null; return l.g.nodes[flat.slice(l.prefix.length)] || null; };
  // What a wire (or an output) can stop on.
  function forWire(s) {
    if (!s?.flat) return null;
    const [id, out] = s.flat, from = nodeAt(id), to = s.to && level() ? [level().prefix + s.to[0], s.to[1]] : null, into = to && nodeAt(to[0]);
    if (from?.type === 'event') return { item: { kind: 'event', node: id }, what: 'when this Event lets one through' };
    if (from?.type === 'director') return { item: { kind: 'cue', node: id, cue: -1 }, what: 'when a cue of this Director fires' };
    if (into && (into.type === 'event' || into.type === 'director') && /^[a-h]$|^reset$/.test(to[1])) return { item: { kind: 'fire', node: to[0], input: to[1] }, what: `when an event comes into "${to[1]}"` };
    // (a click only the video card knows, straight into a Counter or a Toggle: the stage of the studio writes it down)
    if (from && into && watchable(library(), from.type, out, into.type, to[1])) return { item: { kind: 'event', node: watchId(to[0], to[1]) }, what: `when a click comes into "${to[1]}"` };
    const key = from?.type === 'value' ? `${id}_value` : from && ['pagein', 'midiin'].includes(from.type) && out === 'out' ? `${id}_now` : from?.type === 'keys' ? `${id}_value` : null;
    if (key && s.type === 'value') return { item: { kind: 'pass', key, value: list.find((x) => x.key === key)?.value ?? 0.5 }, what: 'when it passes' };
    return { why: s.type === 'value' ? 'This number is worked out on the video card: it cannot stop the clock yet. Events, cues and the numbers of a Value, keys or a Page In can.' : null };
  }
  function ui(s) {
    const f = forWire(s);
    if (!f || !f.item && !f.why) return null;
    if (!f.item) return el('p', { className: 'istop off', textContent: f.why });
    const on = list.some((x) => same(x, f.item));
    const row = el('div', { className: 'istop' + (on ? ' on' : '') });
    const button = el('button', { type: 'button', className: 'stopbtn', textContent: on ? 'Stops here' : 'Stop here', title: `The clock stops on exactly the step ${f.what}${f.item.kind === 'pass' ? ' the number beside it' : ''}. Click again to let it play on`,
      onclick: () => { const now = toggle({ ...f.item, ...(f.item.kind === 'pass' ? { value: +field.value || 0 } : null) }); row.classList.toggle('on', now); button.textContent = now ? 'Stops here' : 'Stop here'; } });
    const field = el('input', { type: 'number', step: 'any', value: String(f.item.value ?? 0.5), title: 'the number it passes, up or down' });
    field.onchange = () => { const i = list.findIndex((x) => same(x, f.item)); if (i >= 0) { list[i] = { ...list[i], value: +field.value || 0 }; send(); } };
    row.append(button, el('span', { textContent: f.what }), ...(f.item.kind === 'pass' ? [field] : []));
    return row;
  }
  return {
    forWire, ui, has: (item) => list.some((x) => same(x, item)), list: () => list, toggle,
    // (comp: the Comp node whose instance it is in; node: its id in the comp)
    cue: (node, cue, comp = null) => toggle({ kind: 'cue', node, cue, ...(comp ? { comp } : null) }),
    again: () => { if (list.length) say('stops', { list }); },
    clear: () => { if (list.length) { list = []; send(); } },
    heard: (m) => told(m),
    // Is this wire (of the level shown) marked, for the graph to draw it dashed?
    marks: (s) => { const f = forWire(s); return !!f?.item && list.some((x) => x.kind === f.item.kind && x.node === f.item.node && x.input === f.item.input && x.key === f.item.key); },
    get library() { return library(); },
  };
}
