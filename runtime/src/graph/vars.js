// bbops live — the values of a project: named numbers or words that every part of it can read and set by name.
//
//   graph.vars: [{ name: 'score', v: 0 }, { name: 'lang', v: 'en', keep: true }]
//
// A value is a name on the bus the page already has for Page In (core/input.js): what the host page gives with
// bbopsLive.input(name, value), what an Event Out of that name sends inside the project, and what a Text writes where
// it says {name}. The list says which names the project has, and what each one is at the start; the Context Panel of
// the studio shows them, with what they are now. So:
//
//   read     a Page In with the name gives the number; a Text writes it where it says {score}
//   set      an Event Out with the name, when it fires: its count, or what is wired into its "value"
//            (resolveHeard in event.js); the host page: bbopsLive.input('score', 3) or the Player API set()
//   keep     with keep: true the value is kept in the browser of the visitor (localStorage, per page), and the next
//            visit starts from it. Never in a render (offline): a render plays from the start values, so it is the same
//            every time.
//
// The start values are given at the time -1, before the first step, so a run that gets the same at the same steps is
// the same run. Nothing here reaches a kernel: a graph without vars compiles to the letter as before.

export const VARS_KEY = 'bbops-live:vars:';
const clean = (s) => String(s ?? '').trim();
export const varsOf = (graph) => (Array.isArray(graph?.vars) ? graph.vars.filter((v) => v && clean(v.name)) : []);
export const varNames = (graph) => new Set(varsOf(graph).map((v) => clean(v.name)));
// A start value as the bus takes it: a number, or words.
const valueOf = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' ? v : Number(v) || 0);

// input: the input of the page (core/input.js). where: what the kept values are filed under (the address of the page).
// storage: localStorage, or null (a render, a sandbox that has none).
export function createVars(graph, { input, where = '', storage = null }) {
  const list = varsOf(graph);
  if (!list.length) return null;
  const key = VARS_KEY + where;
  let kept = {};
  try { kept = storage && list.some((v) => v.keep) ? JSON.parse(storage.getItem(key) || '{}') || {} : {}; } catch { kept = {}; }
  for (const v of list) {
    const name = clean(v.name), own = v.keep && Object.hasOwn(kept, name) ? kept[name] : v.v;
    input.start(name, valueOf(own));
  }
  // What every value is at a time: its number, or its words when it has only words.
  const at = (time) => Object.fromEntries(list.map((v) => { const name = clean(v.name), q = input.pageAt(name, time); return [name, q?.v ?? input.wordAt(name, time) ?? valueOf(v.v)]; }));
  let last = '';
  return {
    names: list.map((v) => clean(v.name)),
    kept: list.filter((v) => v.keep).map((v) => clean(v.name)), // (what a Restart carries over: restart.js)
    at,
    // Write the kept ones down, when they changed.
    keep(time) {
      if (!storage || !list.some((v) => v.keep)) return;
      const now = at(time), out = Object.fromEntries(list.filter((v) => v.keep).map((v) => [clean(v.name), now[clean(v.name)]])), text = JSON.stringify(out);
      if (text === last) return;
      last = text;
      try { storage.setItem(key, text); } catch { /* full or not allowed: it plays on without */ }
    },
  };
}
