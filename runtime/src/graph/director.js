// bbops live — the Director: states with cues between them, worked out in plain code at every fixed step.
//
// A Director node (nodes.js) has a list of states ("home, smoke, water") and a list of cues, one per line:
//
//   home > smoke on a if b = 0      when a click comes in on a (an age that starts again), while b is 0
//   smoke > home on c               a click on c
//   any > home after 20             20 seconds in any state
//   intro > home at end             the comp that is in view in "intro" has played its length
//   home > water when d > 0.5       the moment d rises above 0.5
//   home > smoke on a with wipe 0.8 90    and the Scenes it drives goes there with this transition
//
// a to h are its inputs, ordinary numbers on wires. What comes out is a number as well: "state" (wire it into the
// "pick" of a Scenes), "age" (seconds in this state) and "on0" to "on7" (1 while it is in that state).
//
// The Director has no runtime of its own. Like the "pick" of a Scenes, an input is a number the runtime has at the step
// itself (a slider, its keys, a Value, a Keys on the clock, a Page In) or one only the video card knows (a click on a
// Point Buttons, a Counter). The second kind is written down at every step by a small hidden node and read back, and
// counts LATE steps after it was written; the graph waits for the reading. So a session plays back to the step,
// however fast the computer is.
//
// At most one cue fires at a step: the first in the list whose state is the one it is in. A cue never goes to the state
// it is in. "on" and "when" look at the change from one step to the next; the first reading only sets where it starts.

import { PORT } from './types.js';
import { LOG, LATE } from './scenes.js';
import { EVENT_INPUTS, isEvent } from './event.js';

export const INPUTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const MOST_STATES = 8;
const DT = 1 / 60;
const OPS = { '>': (x, n) => x > n, '<': (x, n) => x < n, '>=': (x, n) => x >= n, '<=': (x, n) => x <= n, '=': (x, n) => Math.abs(x - n) < 0.5, '!=': (x, n) => Math.abs(x - n) >= 0.5 };

// ---------------------------------------------------------------- reading
export const statesOf = (text) => String(text ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, MOST_STATES);

// The cues of a Director as data: { cues: [{ from, to, kind, input, op, value, seconds, if, cut, line }], wrong: [messages] }.
// from: a state number or -1 for any. kind: on, when, after, end.
export function readCues(text, states) {
  const cues = [], wrong = [], names = states.map((s) => s.replace(/\s+/g, '').toLowerCase()); // ("State 1" is State1 in a line)
  const state = (w) => { if (/^\d+$/.test(w) && +w < states.length) return +w; const i = names.indexOf(w.toLowerCase()); return i; };
  const lines = String(text ?? '').split(/\n|;/).map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean);
  for (const line of lines) {
    const bad = (why) => wrong.push(`"${line}": ${why}`);
    const m = /^(\S+)\s*>\s*(\S+)\s+(.*)$/.exec(line);
    if (!m) { bad('a cue is "from > to" and what makes it go, as "home > smoke on a"'); continue; }
    const from = /^(any|\*)$/i.test(m[1]) ? -1 : state(m[1]), to = state(m[2]);
    if (from < -1 || from === -1 && !/^(any|\*)$/i.test(m[1])) { bad(`there is no state "${m[1]}"`); continue; }
    if (to < 0) { bad(`there is no state "${m[2]}"`); continue; }
    let rest = m[3].trim(), cut = null, cond = null;
    const w = /\s*\bwith\s+(cut|fade|wipe)(?:\s+(-?[\d.]+))?(?:\s+(-?[\d.]+))?\s*$/i.exec(rest);
    if (w) { cut = { transition: w[1].toLowerCase(), ...(w[2] !== undefined ? { duration: +w[2] } : null), ...(w[3] !== undefined ? { angle: +w[3] } : null) }; rest = rest.slice(0, w.index).trim(); }
    const i = /\s+if\s+([a-h])\s*(>=|<=|!=|>|<|=)\s*(-?[\d.]+)\s*$/i.exec(rest);
    if (i) { cond = { input: i[1].toLowerCase(), op: i[2], value: +i[3] }; rest = rest.slice(0, i.index).trim(); }
    const cue = { from, to, cut, if: cond, line };
    let k;
    if ((k = /^on\s+([a-h])$/i.exec(rest))) Object.assign(cue, { kind: 'on', input: k[1].toLowerCase() });
    else if ((k = /^when\s+([a-h])\s*(>=|<=|!=|>|<|=)\s*(-?[\d.]+)$/i.exec(rest))) Object.assign(cue, { kind: 'when', input: k[1].toLowerCase(), op: k[2], value: +k[3] });
    else if ((k = /^after\s+([\d.]+)\s*s?$/i.exec(rest))) Object.assign(cue, { kind: 'after', seconds: +k[1] });
    else if (/^at\s+end$/i.test(rest)) cue.kind = 'end';
    else { bad('what makes it go is "on a", "when a > 0.5", "after 3" or "at end"'); continue; }
    if (Number.isNaN(cue.value) || Number.isNaN(cue.seconds) || cue.if && Number.isNaN(cue.if.value)) { bad('a number is not a number'); continue; }
    cues.push(cue);
  }
  return { cues, wrong };
}
// The inputs the cues read.
export const inputsOf = (cues) => [...new Set(cues.flatMap((c) => [c.input, c.if?.input]).filter(Boolean))];

// ---------------------------------------------------------------- building
// For every Director and Event in a flat graph: where each input it reads comes from. A number the runtime has (from:
// the key of that number in the numbers of the page) or one that a hidden node writes down (log: that node). The wires
// into them go: no kernel reads them. The graph it is given is left as it is. library: to know which outputs are events.
//
// An input says how it fires (kind): "count" grows by the number of events (the count of an Event), "at" is the time of
// the last one (an Event, a Page In, a Director: its age, worked out at the step itself), "age" an age that falls back to
// 0 (a click the video card knows), "level" a number that rises past 0.5. The Director reads its inputs as it always did;
// only an Event in front of it is new, and that one it knows at the step itself.
export function resolveDirectors(graph, library = {}) {
  const nodes = graph?.nodes || {}, ids = Object.keys(nodes).filter((id) => ['director', 'event'].includes(nodes[id].type) && !nodes[id].bypass);
  if (!ids.length) return graph;
  const wires = graph.wires || [], into = (id, name) => wires.findLast((w) => w.to[0] === id && w.to[1] === name);
  const out = { ...graph, nodes: { ...nodes }, wires: wires.filter((w) => !ids.includes(w.to[0])) };
  for (const id of ids) {
    const event = nodes[id].type === 'event';
    let names;
    if (event) names = [...EVENT_INPUTS, 'open', 'reset'].filter((k) => into(id, k));
    else { const states = statesOf(nodes[id].params?.states ?? 'one, two'), { cues } = readCues(nodes[id].params?.cues ?? '', states); names = inputsOf(cues); }
    const inputs = {};
    for (const name of names) {
      let from = into(id, name);
      if (!from || !nodes[from.from[0]]) continue; // nothing wired: it stays 0
      while (from && nodes[from.from[0]]?.type === 'null' && !nodes[from.from[0]].bypass) from = into(from.from[0], 'source');
      const s = from && nodes[from.from[0]], src = from?.from[0], port = from?.from[1];
      const known = knownAt(s, src, port, into, event);
      if (known) { inputs[name] = { kind: 'level', ...known, node: src }; continue; }
      const log = `${id}Cue${name}`;
      out.nodes[log] = { type: 'cuelog', like: id };
      out.wires.push({ from: from.from, to: [log, 'source'] });
      inputs[name] = { log, kind: isEvent(library, s.type, port) ? 'age' : 'level' };
    }
    out.nodes[id] = { ...nodes[id], cueInputs: inputs };
  }
  return out;
}

// What plain code knows of an output at the step itself, as the key of a number of the page; null: only the video card
// knows it, and it is written down and read back LATE steps later. event: for an Event, the age of a Page In, a MIDI In,
// an OSC In or a Director counts too. (Also what an Event Out sets a value of the project to, event.js.)
export function knownAt(s, src, port, into, event = false) {
  return !s || s.bypass || into(src, PORT + 'value') ? null
    // (an Event, or for an Event also the age of a Page In or a Director: known at the step itself)
    : s.type === 'event' ? (port === 'count' ? { key: `${src}_now`, kind: 'count', out: 'count' } : { key: `${src}_at`, kind: 'at', out: 'age' })
    : event && ['pagein', 'midiin', 'oscin', 'director'].includes(s.type) && port === 'age' ? { key: `${src}_at`, kind: 'at', out: 'age' }
    : ['pagein', 'midiin'].includes(s.type) && port === 'out' ? { key: `${src}_now` }
    : s.type === 'director' && port === 'state' ? { key: `${src}_now` }
    : s.type === 'menu' && ['scene', 'chosen', 'opened'].includes(port) ? { key: `${src}_${port}` }
    : s.type === 'value' || s.type === 'keys' && !into(src, 'time') ? { key: `${src}_value` } : null;
}

// ---------------------------------------------------------------- running
// list: what compile.js found (feature.directors, and feature.eventNodes: an Event is worked out by the same clock, with
// kind "event"). opt: the numbers of the page. backend: to read back what was written down. inputsAt(f): puts the
// numbers of step f (keys, Page In) into opt, for steps it has to work out on its own. lengthOf(id, state): seconds the
// comps in view in that state last, or 0 (for "at end"). What reads another of them (needs) is worked out after it.
// told(d, count, step): an Event Out that is heard in the project let one through at that step (feature.heard).
export function createDirectors(given, { backend, opt, inputsAt = () => {}, lengthOf = () => 0, told = null }) {
  const list = orderOf(given);
  const blank = (d) => ({ cur: d.start ?? 0, at: 0, cue: -1, changes: [d.kind === 'event' ? [0, 0, NEVER] : [0, d.start, -1]], prev: {}, next: 0, base: null, last: -1,
    known: Object.fromEntries(d.logs.map((l) => [l.name, new Map()])), ...(d.kind === 'event' ? { count: 0, when: NEVER, latch: false, k: 0, due: -1 } : null) });
  let states = {}, epoch = 0, stale = false;
  const pending = new Set();
  const clean = () => { states = Object.fromEntries(list.map((d) => [d.id, blank(d)])); stale = false; };
  clean();

  // What an input is at a step, or undefined while the reading is not there yet.
  function valueOf(d, st, name, step) {
    const i = d.inputs[name];
    if (!i) return 0;
    if (i.key) { const v = opt[i.key]; return Number.isFinite(v) ? v : 0; }
    if (st.base === null || step - LATE < st.base) return null; // before the first reading: no change yet
    return st.known[name].get(step - LATE);
  }
  function readAll(d, st, step) {
    const now = {};
    for (const name of d.reads) { const v = valueOf(d, st, name, step); if (v === undefined) return null; now[name] = v; }
    return now;
  }
  // How many events came in on an input at this step.
  const firesOf = (d, st, now, name) => {
    const i = d.inputs[name], v = now[name], p = st.prev[name];
    if (!i || v === null || v === undefined || p === null || p === undefined) return 0;
    return i.kind === 'count' ? Math.max(0, Math.round(v - p)) : i.kind === 'at' ? +(v > p) : i.kind === 'age' ? +(v < p) : +(v > 0.5 && p <= 0.5);
  };
  // Work out one step: the inputs of that step are in opt. false: a reading is not there yet.
  function evaluate(d, st, step) {
    if (st.base === null) st.base = step;
    const now = readAll(d, st, step);
    if (!now) return false;
    // (the step each input last fired, for the studio: the wire flashes)
    for (const name of d.reads) if (d.inputs[name]?.kind !== 'level' || d.kind === 'event') if (firesOf(d, st, now, name)) { (st.hits ||= {})[name] = step; const log = ((st.hitLog ||= {})[name] ||= []); log.push(step); if (log.length > 64) log.shift(); }
    if (d.kind === 'event') return evaluateEvent(d, st, step, now);
    // (an Event in front: its age is the time since its last one, and a count that grows is a click as well)
    for (const name of d.reads) if (d.inputs[name]?.kind === 'at' && now[name] !== null) now[name] = step * DT - now[name];
    const age = (step - st.at) * DT, test = (name, op, n) => now[name] !== null && OPS[op](now[name], n);
    const was = (name, op, n) => st.prev[name] !== undefined && st.prev[name] !== null && OPS[op](st.prev[name], n);
    let fired = -1;
    // (outside: the slider "state" of the Comp node that shows the comp it is in. When that changes it goes there, before any cue)
    let forced = false;
    if (d.outside) {
      const o = opt[d.outside], j = Number.isFinite(o) && o >= 0 ? Math.min(d.count - 1, Math.max(0, Math.round(o))) : -1;
      if (j >= 0 && j !== st.out) { st.out = j; if (j !== st.cur) { st.cur = j; st.at = step; st.cue = -1; st.changes.push([step, j, -1]); forced = true; } }
    }
    for (let k = 0; k < d.cues.length && fired < 0 && !forced; k++) {
      const c = d.cues[k];
      if (c.from >= 0 && c.from !== st.cur || c.to === st.cur) continue;
      if (c.if && !test(c.if.input, c.if.op, c.if.value)) continue;
      const go = c.kind === 'on' ? now[c.input] !== null && st.prev[c.input] != null && (d.inputs[c.input]?.kind === 'count' ? now[c.input] > st.prev[c.input] : now[c.input] < st.prev[c.input])
        : c.kind === 'when' ? test(c.input, c.op, c.value) && st.prev[c.input] != null && !was(c.input, c.op, c.value)
        : c.kind === 'after' ? age >= c.seconds
        : c.kind === 'end' ? (() => { const s = lengthOf(d.id, st.cur); return s > 0 && age >= s; })() : false;
      if (go) fired = k;
    }
    for (const name of d.reads) if (now[name] !== null) st.prev[name] = now[name];
    if (fired >= 0) { st.cur = d.cues[fired].to; st.at = step; st.cue = fired; st.changes.push([step, st.cur, fired]); }
    st.next = step + 1;
    return true;
  }
  // One step of an Event: which of the events that came in get through.
  function evaluateEvent(d, st, step, now) {
    const n = EVENT_INPUTS.reduce((a, k) => a + firesOf(d, st, now, k), 0);
    if (firesOf(d, st, now, 'reset')) { st.latch = false; st.k = 0; st.due = -1; }
    let out = 0;
    if (d.mode === 'once') { if (n && !st.latch) { out = 1; st.latch = true; } }
    else if (d.mode === 'gate') out = !d.inputs.open || (now.open ?? 0) > 0.5 ? n : 0;
    else if (d.mode === 'every') for (let j = 0; j < n; j++) { st.k++; if (st.k % d.n === 0) out++; }
    else if (d.mode === 'delay') { if (n) st.due = step + d.wait; if (st.due === step) { out = 1; st.due = -1; } }
    else out = n;
    for (const name of d.reads) if (now[name] !== null) st.prev[name] = now[name];
    if (out) { st.count += out; st.when = step * DT; st.changes.push([step, st.count, st.when]); if (d.heard) told?.(d, d.inputs.value ? now.value ?? st.count : st.count, step); } // (an Event Out with a "value": that number)
    st.next = step + 1;
    return true;
  }
  // The state at a step that was worked out: [step it came, state, cue] (of an Event: [step, count, time]).
  const lookup = (st, step) => st.changes.findLast((c) => c[0] <= step) || st.changes[0];
  // Its numbers at a step, into opt.
  const write = (d, st, step) => {
    if (d.kind === 'event') { const [, count, when] = st.next > step ? lookup(st, step) : [0, st.count, st.when]; opt[d.id + '_now'] = count; opt[d.id + '_at'] = when; return; }
    const [from, s] = st.next > step ? lookup(st, step) : [st.at, st.cur];
    opt[d.id + '_now'] = s; opt[d.id + '_at'] = from * DT;
  };
  // Can it be worked out at this step: everything it reads is.
  const can = (d, f) => d.needs.every((id) => !states[id] || states[id].next > f);
  const directorsOnly = list.filter((d) => d.kind !== 'event');

  const api = {
    // The numbers of the Directors and Events at a step, into opt. The inputs of that step are in opt already. A step
    // after the last one worked out is worked out (and those in between, with inputsAt); one before it is looked up.
    at(step) {
      if (stale && list.every((d) => !d.logs.length)) clean();
      stale = false;
      const low = Math.min(...list.map((d) => states[d.id].next));
      if (low < step) {
        for (let f = low; f < step; f++) { inputsAt(f); for (const d of list) { const st = states[d.id]; if (st.next === f && can(d, f)) evaluate(d, st, f); write(d, st, f); } }
        inputsAt(step);
      }
      for (const d of list) { const st = states[d.id]; if (st.next === step && can(d, step)) evaluate(d, st, step); write(d, st, step); }
    },
    // The state of every Director at the last step worked out.
    now: () => Object.fromEntries(directorsOnly.map((d) => [d.id, states[d.id].cur])),
    stateAt(id, step) { const st = states[id]; return st ? (st.next > step ? lookup(st, step)[1] : st.kind === 'event' ? st.count : st.cur) : 0; },
    // The cue that brought a Director to where it is at a step (-1: none yet), and the step it fired.
    cueAt(id, step) { const st = states[id]; if (!st) return [-1, 0]; const c = st.next > step ? lookup(st, step) : [st.at, st.cur, st.cue]; return [c[2], c[0]]; },
    // The steps an Event let one through, or a Director changed, from a step on (for the studio: flashes, stop here).
    changesSince(id, step) { return (states[id]?.changes || []).filter((c) => c[0] >= step && c[0] > 0 || c[0] === 0 && step <= 0 && c[2] >= 0); },
    // What the studio shows: per Director the state, its last cue and the step it fired; per Event its count and the
    // step of the last one; and the step every input last fired (upTo: the last step that is drawn).
    signals(upTo) {
      const out = {};
      for (const d of list) {
        const st = states[d.id], c = st.next > upTo ? lookup(st, upTo) : null;
        const ticks = st.changes.filter((x) => x[0] > 0 && x[0] <= upTo).slice(-120).map((x) => x[0]);
        out[d.id] = d.kind === 'event' ? { kind: 'event', count: c ? c[1] : st.count, step: c ? c[0] : (st.changes.at(-1)?.[0] ?? 0), ticks, hits: { ...st.hits } }
          : { kind: 'director', state: c ? c[1] : st.cur, cue: c ? c[2] : st.cue, step: c ? c[0] : st.at, ticks, hits: { ...st.hits } };
      }
      // (a click the studio watches on its way into a Counter: a hit of that input; event.js, resolveWatch)
      for (const d of list) if (d.target) { const t = out[d.target] ||= { kind: 'watch', hits: {}, ticks: [] }, s = out[d.id]; delete out[d.id]; if (s.step > 0) t.hits = { ...t.hits, [d.port]: s.step }; t.ticks = [...(t.ticks || []), ...s.ticks]; }
      return out;
    },
    // What happened at exactly this step (it was worked out): a cue of a Director ([step, state, cue]), one let through
    // by an Event ([step, count, time]), or null; with input, whether that input fired then. For "stop here".
    firedAt(id, step, input) {
      const st = states[id];
      if (!st) return null;
      if (input) return st.hitLog?.[input]?.includes(step) ? [step] : null;
      return st.changes.find((c) => c[0] === step && (c[0] > 0 || c[2] >= 0)) || null;
    },
    // The transition the last cue before a step asked for, for the Scenes it drives (or null: its own).
    cutAt(id, step) { const st = states[id], d = list.find((x) => x.id === id); if (!st || !d || d.kind === 'event') return null; const c = st.next > step ? lookup(st, step)[2] : st.cue; return c >= 0 ? d.cues[c]?.cut || null : null; },
    // The states one cue away from where each Director is now (and that one itself).
    near() {
      const out = new Map();
      for (const d of directorsOnly) { const cur = states[d.id].cur, set = new Set([cur]); for (const c of d.cues) if (c.from < 0 || c.from === cur) set.add(c.to); out.set(d.id, [...set]); }
      return out;
    },
    // How many steps can be taken now: not more than there are readings for.
    ready(frame) {
      let n = Infinity;
      for (const d of list) if (d.logs.length) { const st = states[d.id]; n = Math.min(n, st.base === null ? LATE : st.last + LATE - frame + 1); }
      return Math.max(0, n);
    },
    // After a frame: read back what was written down.
    read() {
      if (pending.size > 3 * list.length * 8) return;
      const mine = epoch;
      for (const d of list) for (const l of d.logs) {
        const p = backend.readLater(l.grid).then((r) => {
          if (mine !== epoch) return;
          const st = states[d.id], got = st.known[l.name];
          for (let c = 0; c < LOG; c++) { const step = r.data[c * 4 + 1] - 1; if (step >= 0) got.set(step, r.data[c * 4]); }
          // The last step every input of this one has a reading for.
          const lasts = d.logs.map((x) => { let m = -1; for (const k of st.known[x.name].keys()) m = Math.max(m, k); return m; });
          st.last = Math.max(st.last, Math.min(...lasts));
          for (const k of got.keys()) if (k < st.last - LOG) got.delete(k);
        }).catch(() => {}).finally(() => pending.delete(p));
        pending.add(p);
      }
    },
    settle: () => Promise.all([...pending]),
    // A number that one of them reads changed while the clock stands still: work it out again from the start.
    touch(key) { if (list.some((d) => Object.values(d.inputs).some((i) => i.key === key))) stale = true; },
    reset() { epoch++; clean(); },
    // To the graph that takes the place of this one, and from the one before it: where each one is.
    hand: () => ({ states: structuredClone(states) }),
    take(was) {
      if (!was) return;
      for (const d of list) {
        const st = was.states?.[d.id];
        if (!st || (d.kind === 'event') !== (st.count !== undefined)) continue;
        if (d.kind !== 'event' && (st.cur >= d.count || st.changes.some((c) => c[1] >= d.count))) continue;
        states[d.id] = { ...st, known: Object.fromEntries(d.logs.map((l) => [l.name, st.known?.[l.name] || new Map()])) };
      }
    },
    destroy() { epoch++; },
  };
  return api;
}
const NEVER = -1000000;
// What reads another one comes after it (and a ring, which cannot be, keeps the order it had).
function orderOf(given) {
  const by = new Map(given.map((d) => [d.id, { ...d, needs: d.needs || [], kind: d.kind || 'director' }])), out = [], seen = new Set();
  const visit = (d, path = new Set()) => { if (seen.has(d.id) || path.has(d.id)) return; path.add(d.id); for (const id of d.needs) if (by.has(id)) visit(by.get(id), path); seen.add(d.id); out.push(d); };
  for (const d of by.values()) visit(d);
  return out;
}

// ---------------------------------------------------------------- what is in view
// The scene a Scenes that a Director drives shows for a state of it (the wire may have a range, or add to the slider).
function pickFor(sc, s, opt) {
  const r = sc.from.range, x = r ? +r[0] + (r[1] - r[0]) * s : s, v = sc.from.add ? (+opt[sc.id + '_pick'] || 0) + x : x;
  return Math.min(sc.count - 1, Math.max(0, Math.floor(v + 0.5)));
}
// The Comp nodes that are in view when Director id is in state s: the ones the scene of that state uses.
export function reachOf(feature, id, s, opt) {
  const out = new Set();
  for (const sc of feature.scenes?.list || []) if (sc.from?.director && sc.from.node === id)
    for (const x of feature.scenes.closure(sc.id, pickFor(sc, s, opt))) if (x.startsWith('x:')) out.add(x.slice(2));
  return [...out];
}
// The Comp nodes that can wait to be built: they are only in view in states of a Director more than one cue away
// from where it starts, and do not go on working unseen.
export function laterOf(feature, opt) {
  if (!feature.directors?.length || !feature.comps?.length || !feature.scenes) return null;
  const steered = new Set(), now = new Set();
  for (const d of feature.directors) {
    const near = new Set([d.start, ...(d.ahead ? d.cues.filter((c) => c.from < 0 || c.from === d.start).map((c) => c.to) : [])]);
    for (let s = 0; s < d.count; s++) for (const id of reachOf(feature, d.id, s, opt)) (near.has(s) ? now : steered).add(id);
  }
  const later = new Set([...steered].filter((id) => !now.has(id) && feature.comps.find((c) => c.id === id)?.memory !== 'continue'));
  // (a node that something else shows as well, outside every scene a Director picks, is built now)
  const all = feature.scenes.needs(Object.fromEntries(feature.scenes.list.map((sc) => [sc.id, sc.from?.director ? [] : Array.from({ length: sc.count }, (_, i) => i)])));
  for (const x of all) if (x.startsWith('x:')) later.delete(x.slice(2));
  return later.size ? later : null;
}
