// bbops live — a work on a page of your own. This is what "Export for web" in the studio puts beside its index.html,
// and the whole of what such a page needs to know.
//
//   import { embed } from './runtime/src/embed.js';
//   const work = await embed('#stage', 'project.live.json');
//
//   work.controls            what the work publishes (the Input node of its main comp): [{ name, label, kind, v, min,
//                            max, choices, tab, help }]. kind is 'slider', 'toggle', 'colour', 'choice' or 'text'
//   work.set('glow', 0.8)    one address for everything, looked up in this order, the first that has it wins:
//                            1. a control, by its name or its label. A number, a colour ('#ff8800' or [r, g, b]) and the
//                               words of a Text change while it runs; a choice or another text builds the work again.
//                            2. a value of the project (graph.vars) or a Page In, set as with input(): work.set('score', 10)
//                            3. a node by its path and a parameter after a dot: work.set('Card/Title.size', 40), the same
//                               as work.find('Card/Title').set('size', 40)
//   work.get('score')        a value of the project as it is now (a number, or words); undefined when there is none
//   work.values              the names of the values of the project
//   work.emit('start')       an event into the work: every Page In with that name fires (its age starts again, its
//                            number counts one up), as a click would. What a Director or an Event reads with "on"
//   work.find('the ball')    a node by the name it has in the studio (or its id): { id, type, name, path, params } and
//                            set(param, value), which moves a slider of it while it runs. null when there is none.
//                            A path goes into subnets and into the comp a Comp node shows: 'Card/Title' is the node
//                            Title inside the subnet or Comp node Card (each part a name or an id). A node in a comp is
//                            the comp itself: set() changes it in every instance that shows it. One instance alone
//                            changes only what the comp publishes, through that Comp node: work.find('Card').set('v_size', 40)
//                            ("v_" and the name of the knob)
//   work.input('scene', 2)   a number, or words, for every Page In node with that name
//   work.on('done', f)       f({ name, count, value }) every time an Event Out node with that name fires; '*' hears all.
//                            Gives back a function that stops listening
//   (These are the verbs of Spline's runtime: setVariable, emitEvent, addEventListener, findObjectByName.)
//   work.inputs              the names of the Page In nodes in the work
//   work.events              the names of the Event Out nodes
//   work.api                 the runtime itself (mount() in index.js), for everything else
//   work.destroy()
//
// options: anything mount() takes (quality, format, tone, backend, …), and values: { name: value } to start with
// (controls, values of the project and Page In names). For React: react.js.
// A work that cannot be built (a name that is nowhere in a Kernel, a loop, a file that is not there) leaves the rest of
// the page as it is: what is wrong goes to the console (console.error, with the node and the line), the stage keeps what
// it holds (a picture of your own in it stays) or else gets one quiet line, and embed() rejects with that error
// (error.nodes: the nodes it is about), so a page of your own can answer it.
// One work per page: the runtime draws one graph at a time. When the GPU goes away (a driver update, a sleeping
// laptop) the work starts again by itself, after 1, 2, 4 … up to 30 seconds.

import { mount } from './index.js';
import { published } from './graph/published.js';
import { describe } from './graph/nodes.js';
import { target, SEP } from './graph/subnet.js';
import { WRAP, compFor } from './graph/project.js';

// A node by its path ('Card/Title': names or ids, through subnets and the comps Comp nodes show), in a graph.
// Gives { id, node, level, prefix, comp } or null. comp: the comp it is in, when it is in one (prefix is then inside it).
export function nodeAt(graph, comps, path) {
  const parts = String(path).split('/').map((s) => s.trim()).filter(Boolean);
  let g = graph, prefix = '', comp = null, found = null;
  for (let i = 0; i < parts.length; i++) {
    const nodes = g?.nodes || {}, p = parts[i];
    const id = Object.hasOwn(nodes, p) ? p : Object.keys(nodes).find((k) => nodes[k].name === p) || Object.keys(nodes).find((k) => String(nodes[k].name || '').toLowerCase() === p.toLowerCase());
    if (!id) return null;
    const n = nodes[id];
    if (i === parts.length - 1) { found = { id, node: n, level: g, prefix, comp }; break; }
    if (n.type === 'comp') { const c = compFor(comps, n.params?.comp ?? ''); if (!c) return null; g = c.graph; comp = c; prefix = ''; }
    else if (n.graph) { g = n.graph; prefix += id + SEP; }
    else return null;
  }
  return found;
}

// The params.name of every node of a type, in the main graph, its comps and its subnets.
export function namesOf(value, type, out = new Set()) {
  if (Array.isArray(value)) { for (const v of value) namesOf(v, type, out); return out; }
  if (!value || typeof value !== 'object') return out;
  if (value.type === type && typeof value.params?.name === 'string') out.add(value.params.name);
  for (const v of Object.values(value)) if (v && typeof v === 'object') namesOf(v, type, out);
  return out;
}

// What a visitor sees of a work that cannot be built: the stage as it was when it holds something (a picture of your
// own), else one quiet line. The details are for the console only. As text, never as HTML: the names come from the work.
const QUIET = 'This work cannot be shown here.';
let lib = null;
const library = () => (lib ||= describe());
function cannotBuild(host, e) {
  console.error(`bbops live: this work cannot be built here. ${String(e?.message || e).replace(/^bbops live: /, '')}`, ...(e?.nodes?.length ? [{ nodes: e.nodes }] : []));
  if (host.querySelector('.live-cannot') || [...host.children].some((c) => c.nodeName !== 'CANVAS')) return;
  const p = document.createElement('p');
  p.className = 'live-cannot'; p.textContent = QUIET;
  p.style.cssText = 'margin:0;height:100%;min-height:3em;box-sizing:border-box;padding:1em;display:flex;align-items:center;justify-content:center;text-align:center;font:14px/1.4 system-ui,sans-serif;color:#8a8f98';
  host.append(p);
}

export async function embed(into, src, options = {}) {
  const host = typeof into === 'string' ? document.querySelector(into) : into;
  if (!host) throw new Error(`bbops live: there is no element ${into} on this page`);
  const { values: first, ...rest } = options;
  const values = { ...(first || {}) }, hear = new Map(), emitted = new Map();
  let api = null, panel = null, tries = 0, gone = false, retry = 0;

  const onEvent = (e) => { for (const k of [e.detail?.name, '*']) for (const f of hear.get(k) || []) f(e.detail); };
  document.addEventListener('bbops-live:event', onEvent);

  // The GPU took the device away: start again, as often as it takes (also when a start fails, or finds no backend yet).
  function again() {
    if (gone) return;
    clearTimeout(retry);
    retry = setTimeout(() => start().then(() => { if (api?.backend === 'none' && !gone) { api.destroy(); api = null; again(); } }, again), Math.min(30000, 1000 * 2 ** tries++));
  }
  async function start() {
    if (gone) return;
    try {
      api = await mount({ ...rest, into: host, src, values, onLost: () => { api = null; again(); } });
    } catch (e) { cannotBuild(host, e); throw e; }
    if (gone) { api.destroy(); return; }
    tries = 0;
    panel = published(api.graph, describe());
    work.inputs = [...namesOf(api.graph, 'pagein')];
    work.events = [...namesOf(api.graph, 'eventout')];
    work.values = (Array.isArray(api.graph?.vars) ? api.graph.vars : []).map((v) => String(v.name));
    // (a start value for a value of the project or a Page In goes in as the page gives it: mount() takes only controls)
    for (const [k, v] of Object.entries(values)) if (!find(k) && (work.values.includes(k) || work.inputs.includes(k))) api.input(k, v);
    else if (!find(k) && /.\.[^./]+$/.test(k)) work.set(k, v); // (a node by its path: 'Card/Title.size')
    work.controls = (panel?.controls || []).map(({ name, label, kind, v, min, max, choices, tab, help }) => ({ name, label: label || name, kind, v, min, max, choices, tab, help }));
  }
  const find = (name) => panel?.controls.find((c) => c.name === name) || panel?.controls.find((c) => (c.label || '').toLowerCase() === String(name).toLowerCase());

  const work = {
    controls: [], inputs: [], events: [], values: [],
    get api() { return api; },
    async set(name, value) {
      const c = find(name);
      // (kept in values too, as a control is: a start after a lost GPU, or a build, gives them again)
      if (!c && (work.values.includes(name) || work.inputs.includes(name))) { values[name] = value; api?.input(name, value); return true; } // (a value of the project, a Page In)
      const dot = String(name).lastIndexOf('.'), node = !c && dot > 0 ? work.find(String(name).slice(0, dot)) : null;
      if (node) { const done = node.set(String(name).slice(dot + 1), value); if (done !== false) values[name] = value; return done; } // (a node by its path, and its parameter)
      if (!c) { console.warn(`bbops live: the work publishes nothing called "${name}", has no value or Page In of that name, and no node at that path`, work.controls.map((x) => x.name)); return false; }
      values[c.name] = value;
      if (c.builds || !c.key) { api?.destroy(); api = null; await start(); } else api?.set({ [c.key]: value });
      return true;
    },
    input(name, value) { api?.input(name, value); },
    get(name) { const v = api?.vars?.() || {}; return Object.hasOwn(v, name) ? v[name] : undefined; },
    emit(name) { const n = (emitted.get(name) || 0) + 1; emitted.set(name, n); api?.input(name, n); },
    find(name) {
      const nodes = api?.graph?.nodes || {}, top = Object.hasOwn(nodes, name) ? name : Object.keys(nodes).find((k) => nodes[k].name === name);
      const at = top ? { id: top, node: nodes[top], level: api.graph, prefix: '', comp: null } : nodeAt(api?.graph, api?.comps, name);
      if (!at) return null;
      const { id, node: n, level, prefix, comp } = at;
      // The key of a parameter while it runs (subnet.js target: through knobs, refs and states); in a comp, for all its instances.
      const keyOf = (k) => { const t = target(comp ? WRAP + SEP + prefix : prefix, level, id, k, library()); return t?.key || `${prefix}${id}_${k}`; };
      return { id, type: n.type, name: n.name || id, path: String(name), ...(comp ? { comp: comp.name || comp.id } : null), params: structuredClone(n.params || {}),
        set: (k, v) => { if (!api) return false; if (comp) { const key = keyOf(k); api.set({ [`comp:${comp.id}:${key.slice(WRAP.length + SEP.length)}`]: v }); } else api.set({ [keyOf(k)]: v }); return true; } };
    },
    on(name, f) {
      if (!hear.has(name)) hear.set(name, new Set());
      hear.get(name).add(f);
      return () => hear.get(name)?.delete(f);
    },
    destroy() { gone = true; clearTimeout(retry); document.removeEventListener('bbops-live:event', onEvent); api?.destroy(); api = null; },
  };
  try { await start(); } catch (e) { document.removeEventListener('bbops-live:event', onEvent); throw e; }
  return work;
}
