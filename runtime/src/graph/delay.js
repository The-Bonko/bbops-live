// bbops live — a delay on a wire.
//
// A wire into a slider can say how many seconds later its number arrives:
//
//   { from: ['n3', 'out'], to: ['n5', 'p:y'], range: [20, 80], delay: 0.12 }
//
// One Keys node on twelve sliders, each wire with a little more delay, is one movement that goes through all twelve.
//
// What runs on the clock (a Keys, an Oscillator, a Drive on Time) needs no memory for that: it is worked out again
// for a moment that lies so many steps back. So scrubbing and rendering are exact, and a delayed slider gives at
// step f the very number that the same slider without a delay gives at step f - n. A delay is a whole number of steps
// of 1/60 s.
//
// resolveDelays() does it on the flat graph, before anything else reads it: everything in front of such a wire that
// moves gets a twin, and the wire comes from the twin. A twin
//
//   twin   the node it is the twin of; it reads the sliders of that one (see nameOf in compile.js)
//   keys   its tracks, moved on by the delay: only a slider with keys gets a number of its own
//   late   { of: the wires whose delays add up for it }: its clock runs behind (U.<id>_clock instead of U.time)
//
// What nobody can know ahead (a click, the pointer, the sound, a node that remembers) has no past to work out. Such a
// wire gets a small memory of its own instead: a hidden node Delay line (nodes.js) that keeps what came in at every
// step of the last ten seconds, and gives what came in so many steps ago. It lives on the video card, so it is the
// same on WebGPU and WebGL2 and nothing is read back for it. The same holds for an age, the seconds since a click that
// a Keys or an Envelope counts on: the twin of that node reads the age of so many steps ago, so a new click starts
// the late animation again after its delay, not at once. Before anything is that old a line gives its first number.

import { PORT } from './types.js';
import { isMuted } from './modulate.js';
import { trackOf } from './tracks.js';

export const DELAY_MOST = 10; // seconds
// The cells of a Delay line: a step for every 1/60 s of the longest delay, and the one of now.
export const LINE = DELAY_MOST * 60 + 1;
export const stepsOf = (seconds) => Math.round(Math.min(DELAY_MOST, Math.max(0, +seconds || 0)) * 60);
export const hasDelays = (graph) => (graph?.wires || []).some((w) => stepsOf(w.delay) > 0);
// What a delayed wire is called while the graph runs. prefix: that of its level (subnet.js).
export const wireName = (wire, prefix = '') => prefix + wire.to.join('.');
// The wires of a level, each with that name, because folding the graph flat leads them somewhere else.
export const named = (g, prefix) => (hasDelays(g) ? { ...g, wires: g.wires.map((w) => (w.delay ? { ...w, name: wireName(w, prefix) } : w)) } : g);

// A track that runs a number of steps behind.
export function shiftTrack(track, n) {
  if (!track || !n) return track;
  const on = (list) => list.map((k) => ({ ...k, f: k.f + n }));
  return Array.isArray(track) ? on(track) : { ...track, keys: on(track.keys) };
}

// Nodes that read the clock, with the input that takes its place when it is wired: seconds, so a delay can come off it.
// The sound of a file goes by the clock too: its numbers were worked out when it loaded (audio.js).
const CLOCKS = { time: null, lfo: 'time', wander: 'time', keys: 'time', envelope: 'age', noise: 'time', audioin: null, band: null, onset: null, beat: null, sections: null, spectrum: null }; // (onsetlive remembers: live)
// Nodes that only make another number of what comes in.
const SUMS = new Set(['null', 'value', 'colour', 'math', 'remap', 'quantize', 'clamp', 'levels', 'contrast', 'function', 'compare', 'invert', 'convert', 'split', 'join', 'mix', 'switch', 'statelerp', 'statecolour']);

// What is known of a node of a flat graph. still: always the same number; moves: goes by the clock; live: nobody
// knows it ahead.
const readers = (graph) => {
  const src = graph.nodes, by = new Map();
  for (const w of graph.wires) if (src[w.from[0]]) { if (!by.has(w.to[0])) by.set(w.to[0], []); by.get(w.to[0]).push(w); }
  return (id) => by.get(id) || [];
};
const tracksOn = (n) => Object.keys(n.keys || {}).filter((k) => trackOf(n, k) && !isMuted(n, k));
// ages: a node whose age or clock is live counts as one that moves, because a delay can come off that age.
export function kinds(graph, nodes, ages = true) {
  const src = graph.nodes, into = readers(graph), known = new Map();
  // Only what a bypassed node hands on counts for it.
  const reads = (id) => (src[id].bypass ? into(id).filter((w) => w.to[1] === nodes[src[id].type].in?.[0]?.name) : into(id)), keysOf = (id) => tracksOn(src[id]);
  return function kind(id) {
    if (known.has(id)) return known.get(id);
    known.set(id, 'live'); // (a loop goes through a memory)
    const n = src[id], clock = CLOCKS[n.type];
    if (clock === undefined && !SUMS.has(n.type)) return 'live';
    let is = keysOf(id).length && !n.bypass ? 'moves' : 'still';
    const list = reads(id);
    if (!n.bypass && (n.type === 'math' ? n.params?.op === 'expression' : clock !== undefined && n.type !== 'keys' && n.type !== 'envelope' && !list.some((w) => w.to[1] === clock))) is = 'moves';
    for (const w of list) {
      const k = kind(w.from[0]);
      if (k === 'live' && !(ages && clock && w.to[1] === clock && !n.bypass)) { known.set(id, 'live'); return 'live'; }
      if (k !== 'still') is = 'moves';
    }
    known.set(id, is);
    return is;
  };
}

// nodes: the library. Gives the graph it got when nothing has a delay, else a new one with graph.delays:
//   wires   name -> seconds
//   tracks  [{ from, to, of }]   the slider of a node and that of its twin (names in the running graph)
//   clocks  [{ key, of }]        the clock of a twin
//   lines   [{ key, wire }]      the steps of a Delay line, and the wire whose delay it is
//   seen    the nodes in front of a delayed wire; a first key on one of those needs new kernels
//   undone  [{ node, seconds }]  wires that keep their own time (none today: kept for what cannot be late later)
export function resolveDelays(graph, nodes) {
  if (!hasDelays(graph)) return graph;
  const src = graph.nodes, wires = graph.wires, into = readers(graph);
  const out = { ...graph, nodes: { ...src }, delays: { wires: {}, tracks: [], clocks: [], lines: [], seen: new Set(), undone: [] } }, d = out.delays;
  const fresh = (id) => { let i = 0; while (out.nodes[id + i]) i++; return id + i; };
  const keysOf = (id) => tracksOn(src[id]);
  // Only what a bypassed node hands on counts for it.
  const reads = (id) => (src[id].bypass ? into(id).filter((w) => w.to[1] === nodes[src[id].type].in?.[0]?.name) : into(id));

  const kind = kinds(graph, nodes);
  // Is what this output gives a number or a picture (and no points, curves, camera, lamp or volume)?
  const numbers = ([id, o]) => { const t = nodes[src[id].type]?.types?.[o]; return !['points', 'curves', 'camera', 'light', 'volume', 'surface', 'cells', 'audio'].includes(t?.type ?? t); };
  // The twin of a node for the delays of these wires, with everything in front of it that moves.
  const steps = (of) => of.reduce((s, name) => s + stepsOf(d.wires[name]), 0), twins = new Map();
  const note = (w) => { const name = w.name || wireName(w); d.wires[name] = w.delay; return name; };
  // What comes out of "from", as late as the delay of every wire in "of": a Delay line for each. beside: the node it is for.
  function lines(from, of, beside) {
    const n = src[beside];
    for (const name of of) {
      const at = fresh(beside + 'D');
      out.nodes[at] = { type: 'delayline', x: n.x || 0, y: n.y || 0, owner: n.owner || beside, params: { steps: stepsOf(d.wires[name]) } };
      d.lines.push({ key: `${at}_steps`, wire: name });
      out.wires.push({ from, to: [at, 'source'] });
      from = [at, 'out'];
    }
    return from;
  }
  function twin(id, of) {
    if (kind(id) === 'still') return id;
    const key = [id, ...of].join('|');
    if (twins.has(key)) return twins.get(key);
    const n = src[id], at = fresh(id + 'L'), { keys, ...bare } = n, clock = CLOCKS[n.type], own = { ...bare, twin: id, owner: n.owner || id, late: { of } };
    twins.set(key, at); out.nodes[at] = own;
    // Keys that count on a wire take their delay from that wire.
    const counts = n.type === 'keys' && into(id).some((w) => w.to[1] === 'time');
    for (const k of keysOf(id)) {
      const late = !(counts && k === 'value');
      (own.keys ||= {})[k] = shiftTrack(keys[k], late ? steps(of) : 0);
      d.tracks.push({ from: `${id}_${k}`, to: `${at}_${k}`, of: late ? of : [] });
    }
    d.clocks.push({ key: `${at}_clock`, of });
    for (const w of reads(id)) {
      const to = [at, w.to[1]], { delay, name, ...plain } = w;
      // An age that is live: the twin counts on the age of so many steps ago.
      if (kind(w.from[0]) === 'live') {
        out.wires.push({ from: lines(w.from, stepsOf(delay) ? [...of, note(w)] : of, id), to });
      } else out.wires.push({ ...plain, from: [twin(w.from[0], stepsOf(delay) ? [...of, note(w)] : of), w.from[1]], to });
    }
    return at;
  }
  const look = (id) => { if (d.seen.has(id) || !src[id]) return; d.seen.add(id); if (kind(id) !== 'live' || CLOCKS[src[id].type] !== undefined) for (const w of into(id)) look(w.from[0]); };
  out.wires = [];
  for (const w of wires) {
    const { delay, name, ...plain } = w;
    if (!stepsOf(delay) || !src[w.from[0]]) { out.wires.push(plain); continue; }
    look(w.from[0]);
    // Nobody knows it ahead: the wire remembers what came in.
    if (kind(w.from[0]) === 'live') {
      if (!src[w.to[0]] || !numbers(w.from)) { d.undone.push({ node: (name || wireName(w)).split('.' + PORT)[0], seconds: +delay }); out.wires.push(plain); continue; } // (a slider takes nothing of such a wire anyway)
      out.wires.push({ ...plain, from: lines(w.from, [note(w)], w.to[0]) }); continue;
    }
    out.wires.push({ ...plain, from: [twin(w.from[0], [note(w)]), w.from[1]] });
  }
  return out;
}

// ---------------------------------------------------------------- while it runs
// delays: what resolveDelays() found (feature.delays). tracks: those of the running graph at its start.
// set(name, track): gives a slider its track. put(name, number): gives it a number.
export function createDelays(delays, { tracks, set, put }) {
  const by = { ...delays.wires }, steps = (of) => of.reduce((s, name) => s + stepsOf(by[name]), 0);
  // What was given is moved on already: keep every track as it is without a delay.
  const twins = delays.tracks.map((t) => ({ ...t, track: shiftTrack(tracks[t.to] || null, -steps(t.of)) }));
  const lines = () => { for (const l of delays.lines || []) put(l.key, stepsOf(by[l.wire])); };
  return {
    // The track of a slider changed: that of its twins as well.
    follow(key, track) { for (const t of twins) if (t.from === key) { t.track = track; set(t.to, shiftTrack(track, steps(t.of))); } },
    // A slider got another number.
    give(key, v) { for (const t of twins) if (t.from === key) put(t.to, v); },
    // Other delays, by the name of their wire. The kernels stay.
    change(list) {
      Object.assign(by, list);
      for (const t of twins) if (t.track) set(t.to, shiftTrack(t.track, steps(t.of)));
      lines();
    },
    // The clocks of the twins at a step, the same numbers the clock itself had so many steps ago.
    at(f, opt, dt) { for (const c of delays.clocks) if (c.key in opt) opt[c.key] = (f - steps(c.of)) * dt; },
    // How many steps a twin is behind (for plain code, curves/run.js).
    behind: (id) => { const c = delays.clocks.find((q) => q.key === id + '_clock'); return c ? steps(c.of) : 0; },
  };
}
