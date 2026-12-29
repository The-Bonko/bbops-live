// bbops live — a work on a page of your own. This is what "Export for web" in the studio puts beside its index.html,
// and the whole of what such a page needs to know.
//
//   import { embed } from './runtime/src/embed.js';
//   const work = await embed('#stage', 'project.live.json');
//
//   work.controls            what the work publishes (the Input node of its main comp): [{ name, label, kind, v, min,
//                            max, choices, tab, help }]. kind is 'slider', 'toggle', 'colour', 'choice' or 'text'
//   work.set('glow', 0.8)    one of those by its name or its label. A number, a colour ('#ff8800' or [r, g, b]) and the
//                            words of a Text change while it runs; a choice or another text builds the work again
//   work.input('scene', 2)   a number, or words, for every Page In node with that name
//   work.on('done', f)       f({ name, count, value }) every time an Event Out node with that name fires; '*' hears all.
//                            Gives back a function that stops listening
//   work.inputs              the names of the Page In nodes in the work
//   work.events              the names of the Event Out nodes
//   work.api                 the runtime itself (mount() in index.js), for everything else
//   work.destroy()
//
// options: anything mount() takes (quality, format, tone, backend, …), and values: { name: value } to start with.
// A work that cannot be built (a name that is nowhere in a Kernel, a loop, a file that is not there) leaves the rest of
// the page as it is: what is wrong goes to the console (console.error, with the node and the line), the stage keeps what
// it holds (a picture of your own in it stays) or else gets one quiet line, and embed() rejects with that error
// (error.nodes: the nodes it is about), so a page of your own can answer it.
// One work per page: the runtime draws one graph at a time. When the GPU goes away (a driver update, a sleeping
// laptop) the work starts again by itself, after 1, 2, 4 … up to 30 seconds.

import { mount } from './index.js';
import { published } from './graph/published.js';
import { describe } from './graph/nodes.js';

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
  const values = { ...(first || {}) }, hear = new Map();
  let api = null, panel = null, tries = 0, gone = false, retry = 0;

  const onEvent = (e) => { for (const k of [e.detail?.name, '*']) for (const f of hear.get(k) || []) f(e.detail); };
  document.addEventListener('bbops-live:event', onEvent);

  async function start() {
    if (gone) return;
    try {
      api = await mount({ ...rest, into: host, src, values, onLost: () => { api = null; retry = setTimeout(() => start().catch(() => {}), Math.min(30000, 1000 * 2 ** tries++)); } });
    } catch (e) { cannotBuild(host, e); throw e; }
    if (gone) { api.destroy(); return; }
    tries = 0;
    panel = published(api.graph, describe());
    work.inputs = [...namesOf(api.graph, 'pagein')];
    work.events = [...namesOf(api.graph, 'eventout')];
    work.controls = (panel?.controls || []).map(({ name, label, kind, v, min, max, choices, tab, help }) => ({ name, label: label || name, kind, v, min, max, choices, tab, help }));
  }
  const find = (name) => panel?.controls.find((c) => c.name === name) || panel?.controls.find((c) => (c.label || '').toLowerCase() === String(name).toLowerCase());

  const work = {
    controls: [], inputs: [], events: [],
    get api() { return api; },
    async set(name, value) {
      const c = find(name);
      if (!c) { console.warn(`bbops live: the work publishes nothing called "${name}"`, work.controls.map((x) => x.name)); return false; }
      values[c.name] = value;
      if (c.builds || !c.key) { api?.destroy(); api = null; await start(); } else api?.set({ [c.key]: value });
      return true;
    },
    input(name, value) { api?.input(name, value); },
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
