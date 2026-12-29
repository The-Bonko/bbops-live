// bbops live — Scenes: one picture out of several, with a transition, a memory and no work for what is not in view.
//
// A Scenes node (nodes.js) holds up to eight pictures. "pick" says which one is wanted. Which one is in view, which
// one is leaving and since when is kept here, in plain code, because the runtime has to know it: every scene is a
// pass of its own into a picture of its own, and a scene that nobody sees is not worked out at all. Neither is
// anything in front of it that only that scene uses, so a simulation in it stands still.
//
// Where the number on "pick" comes from decides when it is known:
//   the slider, its keys, a Value, a Keys on the clock, a Page In   at the step itself
//   a block of sound (the index of a Sections, the bar of a Beat)    at the step itself
//   anything else (a click on a Point Buttons, a Counter, a Drive)  only the video card knows it
// For the second kind resolveScenes() adds a small hidden node that writes "pick" down at every step. That is read
// back while the picture goes on, and always counts LATE steps after it was written. When a reading is later than
// that the graph waits for it, so a session gives the same pictures however fast the computer is.
//
// A change during a transition waits until that transition is over; then the number of that moment counts.
//
// A key on "pick" can say how its own scene comes in (key.in, see tracks.js). Only then the kernels hold every kind
// of transition, and which one runs is a number (way, turn). Without such a key they are what they always were.

import { PORT } from './types.js';
import { MATTE_WAYS, cutAt, foldAt, ownCuts, startOf, trackOf, transitionOf } from './tracks.js';
import { driveOf, isMuted } from './modulate.js';
import { isLogged, mixOf, weightsAt } from './blendspace.js';
import { COLUMNS } from './audio.js';

export const SCENE_SLOTS = 8;
export const LOG = 64;   // steps that are written down
export const LATE = 4;   // steps between the number and the change (1/15 s)
const DT = 1 / 60, NEVER = -1e6;

// ---------------------------------------------------------------- building
// Where the number for "pick" comes from, for every Scenes in a flat graph: pickFrom (a number the runtime has) or
// pickLog (the node that writes it down). And whether its keys have transitions of their own (cuts). The graph it is given is left as it is.
export function resolveScenes(graph) {
  const nodes = graph?.nodes || {}, ids = Object.keys(nodes).filter((id) => nodes[id].type === 'scenes');
  if (!ids.length) return graph;
  const wires = graph.wires || [], into = (id, name) => wires.findLast((w) => w.to[0] === id && w.to[1] === name);
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    const wire = into(id, PORT + 'pick');
    if (!wire || !nodes[wire.from[0]]) {
      if (ownCuts(trackOf(nodes[id], 'pick')) && !isMuted(nodes[id], 'pick')) out.nodes[id] = { ...nodes[id], params: { ...nodes[id].params, cuts: 'each' } };
      continue;
    }
    let from = wire;
    while (from && nodes[from.from[0]]?.type === 'null' && !nodes[from.from[0]].bypass) from = into(from.from[0], 'source');
    const s = from && nodes[from.from[0]], src = from?.from[0];
    // A Blend Space: the Scenes mixes every scene with a weight (by: 'weights'). Where it is on its plane is known at
    // the step (its sliders, their keys) or, when something is wired into it or drives it, written down and read back.
    // With "method" on nearest one point wins at a time: then "state" is the number of that point, and the Scenes goes
    // there with its own transition (a fade, a wipe or its "pattern"), as from any other number.
    const nearest = (s?.type === 'blendlive' || s?.type === 'blendspace') && s.params?.method === 'nearest';
    if (s?.type === 'blendlive' && !s.bypass && from.from[1] === 'state' && !nearest) {
      out.wires = out.wires.filter((w) => w !== wire);
      // (with live places the weights themselves are written down, whatever they come from)
      const log = isLogged(wires, src) ? id + 'Space' : null;
      if (log) { out.nodes[log] = { type: 'spaceweights', like: id }; out.wires.push({ from: [src, 'cells'], to: [log, 'cells'] }); }
      out.nodes[id] = { ...nodes[id], params: { ...nodes[id].params, by: 'weights' }, spaceFrom: { node: src, log } };
      continue;
    }
    if (s?.type === 'blendspace' && !s.bypass && from.from[1] === 'state' && !nearest) {
      out.wires = out.wires.filter((w) => w !== wire);
      const feeds = [into(src, 'pos'), into(src, PORT + 'x'), into(src, PORT + 'y')].filter(Boolean);
      let log = null;
      if (feeds.length || ['x', 'y'].some((k) => driveOf(s, k) && !isMuted(s, k))) {
        log = id + 'Space';
        const only = (o) => (o ? Object.fromEntries(Object.entries(o).filter(([k]) => k === 'x' || k === 'y')) : undefined);
        out.nodes[log] = { type: 'spacelog', like: id, params: { x: s.params?.x ?? 0.5, y: s.params?.y ?? 0.5 } };
        for (const q of ['keys', 'after', 'drives', 'mute']) if (s[q]) out.nodes[log][q] = only(s[q]);
        for (const f of feeds) out.wires.push({ ...f, to: [log, f.to[1]] });
      }
      out.nodes[id] = { ...nodes[id], params: { ...nodes[id].params, by: 'weights' }, spaceFrom: { node: src, log } };
      continue;
    }
    // A block of sound (Sections, Beat …): its numbers are known at every step from the table of its file (core/audio.js).
    if (s && !s.bypass && COLUMNS[s.type]?.includes(from.from[1]) && !(s.type === 'onset' && !into(src, 'audio'))) {
      out.nodes[id] = { ...nodes[id], pickFrom: { node: src, out: from.from[1], key: `${src}~${from.from[1]}`, range: wire.range || null, add: !!wire.add } };
      continue;
    }
    const directed = s?.type === 'director' && !s.bypass && from.from[1] === 'state';
    const key = !s || s.bypass || into(src, PORT + 'value') && !directed ? null : ['pagein', 'midiin'].includes(s.type) && from.from[1] === 'out' || directed ? 'now' : s.type === 'menu' && ['scene', 'chosen', 'opened'].includes(from.from[1]) ? from.from[1] : s.type === 'value' || s.type === 'keys' && !into(src, 'time') ? 'value' : null;
    // A Director whose cues give a transition of their own: the kernels hold every kind, as with keys that do (cuts).
    const cuts = directed && /\bwith\s+(cut|fade|wipe)\b/i.test(String(s.params?.cues ?? ''));
    if (key) { out.nodes[id] = { ...nodes[id], ...(cuts ? { params: { ...nodes[id].params, cuts: 'each' } } : null), pickFrom: { node: src, key: `${src}_${key}`, range: wire.range || null, add: !!wire.add, ...(directed ? { director: true } : null) } }; continue; }
    const log = id + 'Pick';
    out.nodes[id] = { ...nodes[id], pickLog: log };
    out.nodes[log] = { type: 'scenepick', like: id, params: { pick: nodes[id].params?.pick ?? 0 } };
    out.wires.push({ ...wire, to: [log, PORT + 'pick'] });
  }
  return out;
}

// ---------------------------------------------------------------- running
// kit: what compile.js found (feature.scenes). setAt(step): puts the numbers of that step (keys, Page In) into opt.
// pure: the graph remembers nothing, so every step can be worked out from the start (scrubbing).
// keysOf(name): the keys of a slider while it runs.
// inspected(): the number of the wire that is looked at, or -1.
// cutOf(director, step): the transition the cue of a Director asked for (director.js), for a Scenes it drives.
// The passes that only scenes use that are not in view when a graph begins: the backend builds those after the first
// picture instead of before it (a page with seven scenes showed nothing until the kernels of all seven were built).
// A guess is enough: a pass that is asked for before it is built is built at that moment, so the pictures are the same.
// What begins in view is what advance() below enters: the number of "pick" as the page knows it at step 0.
export function restAtStart(feature, opt) {
  try {
    const kit = feature.scenes, plain = kit?.list.filter((s) => !s.space) || [];
    if (!plain.length || kit.list.length !== plain.length) return null; // (a Blend Space mixes several at once: all of them from the start)
    const first = (s) => { const own = +opt[s.id + '_pick'] || 0, v = s.from ? +opt[s.from.key] || 0 : 0, x = s.from ? (s.from.range ? +s.from.range[0] + (s.from.range[1] - s.from.range[0]) * v : v) : own; return Math.min(s.count - 1, Math.max(0, Math.floor((s.from?.add ? own + x : x) + 0.5))); };
    const begin = Object.fromEntries(plain.map((s) => [s.id, first(s)]));
    const passes = (now) => { const view = { runs: kit.needs(Object.fromEntries(plain.map((s) => [s.id, [now[s.id]]]))), clear: [], fresh: [], numbers: {}, texts: null, show: Object.fromEntries(plain.map((s) => [s.id, [[now[s.id], s.grid]]])) };
      return [0, 1].flatMap((steps) => feature.plan({ steps, present: true, o: opt, views: [view] })).map((it) => it.pass).filter(Boolean); };
    const used = new Set(passes(begin)), rest = new Set();
    for (const s of plain) for (let i = 0; i < s.count; i++) if (i !== begin[s.id]) for (const p of passes({ ...begin, [s.id]: i })) if (!used.has(p)) rest.add(p);
    return rest.size ? rest : null;
  } catch { return null; }
}

export function createScenes(kit, { backend, opt, setAt, pure, keysOf = () => null, inspected: lookedAt = () => -1, cutOf = () => null }) {
  const blank = () => ({ cur: -1, prev: -1, at: 0, flip: 0, since: Array(SCENE_SLOTS).fill(null), first: true, base: null, last: -1, known: new Map(), slots: [-1, -1, -1], w: [0, 0, 0] });
  let states = {}, ran = new Set(), next = null, runs = null, view = null, epoch = 0, stale = false;
  const pending = new Set();
  const clean = () => { states = Object.fromEntries(kit.list.map((s) => [s.id, blank()])); ran = new Set(); next = null; runs = null; view = null; stale = false; };
  clean();

  const mixes = new Set(kit.list.filter((s) => s.space).map((s) => s.id));
  const shows = (id) => { const s = states[id]; if (mixes.has(id)) return s.slots.filter((i) => i >= 0); return s.cur < 0 ? [] : s.prev < 0 ? [s.cur] : [s.cur, s.prev]; };
  // What has to run for what is in view (and for a wire that somebody looks at in the studio).
  const memo = new Map();
  function needs() {
    const now = Object.fromEntries(kit.list.map((s) => [s.id, shows(s.id)])), seen = lookedAt();
    const key = JSON.stringify([now, seen]);
    if (!memo.has(key)) { if (memo.size > 200) memo.clear(); memo.set(key, kit.needs(now, seen)); }
    return memo.get(key);
  }
  const clamp = (s, v) => Math.min(s.count - 1, Math.max(0, Math.floor((Number.isFinite(v) ? v : 0) + 0.5)));
  function known(s) {
    const own = opt[s.id + '_pick'];
    if (!s.from) return clamp(s, own);
    const v = opt[s.from.key], x = s.from.range ? +s.from.range[0] + (s.from.range[1] - s.from.range[0]) * v : v;
    return clamp(s, s.from.add ? own + x : x);
  }
  // The scene that is asked for at a step; null: not known (the first steps of a number that is read back).
  function wanted(s, step) {
    if (!s.log) return known(s);
    const st = states[s.id], v = st.known.get(step - LATE);
    return v === undefined || step - LATE < st.base ? null : clamp(s, v);
  }
  // A Scenes that a Blend Space mixes: the weight of every scene at a step (blendspace.js), from where it is on its
  // plane. null: not known yet (the first steps of a place that is read back).
  function weightsOf(s, step) {
    let x, y;
    if (s.log) { const st = states[s.id], v = st.known.get(step - LATE); if (v === undefined || step - LATE < st.base) return null; if (s.space.live) return share(s, v); [x, y] = v; }
    else { x = +opt[s.space.x]; y = +opt[s.space.y]; }
    return spread(s, x, y);
  }
  const fromSliders = (s) => spread(s, +opt[s.space.x], +opt[s.space.y]);
  function spread(s, x, y) {
    const at = { x: Number.isFinite(x) ? x : 0.5, y: Number.isFinite(y) ? y : 0.5 };
    return share(s, s.space.live ? mixOf({ ...s.space, soft: +opt[s.space.soft] }, at) : weightsAt(s.space.points, s.space.pieces, at));
  }
  function share(s, by) {
    const w = Array(SCENE_SLOTS).fill(0);
    by.forEach((v, j) => { const i = s.space.scene[j]; if (v && i < s.count) w[i] += v; });
    return w;
  }
  // The scenes with a weight come into view, each in a picture of its own (at most three); the others go.
  function weigh(s, w, step, change) {
    const st = states[s.id], others = needs();
    const want = w.map((v, i) => [v, i]).filter(([v]) => v > 1e-6).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 3).map(([, i]) => i);
    st.slots = st.slots.map((i) => { if (i >= 0 && !want.includes(i)) { st.since[i] = null; return -1; } return i; });
    for (const i of want) if (!st.slots.includes(i)) {
      st.slots[st.slots.indexOf(-1)] = i; st.since[i] = step;
      if (!s.goesOn[i]) wake(s, i, others, change);
    }
    st.w = st.slots.map((i) => (i >= 0 ? w[i] : 0));
    const all = st.w.reduce((a, v) => a + v, 0) || 1; st.w = st.w.map((v) => v / all); // (a scene with no input of its own has no picture)
    st.cur = want[0] ?? -1; st.at = step;
  }

  // The transition into the scene that came in at a step.
  const into = (s, step) => transitionOf(s.each ? (s.from?.director ? cutOf(s.from.node, step) : cutAt(keysOf(s.id + '_pick'), step)) : null, { transition: s.transition, duration: opt[s.id + '_duration'], angle: opt[s.id + '_angle'], pattern: s.pattern });
  const lasts = (s, step) => into(s, step).seconds * 60;

  // A scene comes into view: what only it uses starts again, unless it goes on where it was.
  function enter(s, i, step, gently, change) {
    const st = states[s.id], was = st.cur, others = needs(); // what is in view already just goes on
    if (was >= 0 && !gently) st.since[was] = null;
    st.prev = gently ? was : -1; st.cur = i; st.at = step; st.since[i] = step; st.flip = 1 - st.flip;
    if (s.goesOn[i]) return;
    wake(s, i, others, change);
  }
  // What only scene i uses starts again.
  function wake(s, i, others, change) {
    for (const x of kit.closure(s.id, i)) {
      if (others.has(x)) continue;
      if (states[x]) { const y = states[x]; y.cur = y.prev = -1; y.since.fill(null); y.slots = [-1, -1, -1]; }
      if (ran.has(x) && kit.memory[x]) { change.clear.push(...kit.memory[x]); change.fresh.push(x); }
    }
  }
  // A clip of a montage whose key says where it starts in its own time ("start", see tracks.js): every film in that
  // scene counts from there, from the step its key stands at (the first key from 0). The seconds of a film at a step
  // (<film>_clip, core/films.js) follow from the keys alone, so a picture made by hand, a jump and a render agree. A
  // film in a scene whose key says nothing follows the timeline, as before (NaN). During the transition out of a clip
  // its film goes on: the last key of its scene up to that step counts.
  const filmsOf = new Map();
  function clipsAt(step) {
    const n = {};
    for (const s of kit.list) {
      if (s.space || s.from || s.log) continue;
      const track = keysOf(s.id + '_pick');
      if (!track) continue;
      if (!filmsOf.has(s.id)) filmsOf.set(s.id, Array.from({ length: s.count }, (_, i) => kit.closure(s.id, i).filter((x) => x.startsWith('f:')).map((x) => x.slice(2))));
      const per = filmsOf.get(s.id), keys = Array.isArray(track) ? track : track.keys, f = Array.isArray(track) ? step : foldAt(keys, track.after, step);
      per.forEach((list, i) => {
        if (!list.length) return;
        let j = keys.length - 1;
        while (j >= 0 && !((j === 0 || keys[j].f <= f) && Math.round(keys[j].v) === i)) j--;
        const t0 = j < 0 ? null : startOf(keys[j]), v = t0 === null ? NaN : t0 + Math.max(0, f - (j ? keys[j].f : 0)) * DT;
        // _loud: the volume of the clip (a key may say "volume", 1 when it says nothing), times the volume of the Film In
        for (const id of list) if (!(Number.isFinite(n[id + '_clip']))) { n[id + '_clip'] = v; n[id + '_loud'] = j < 0 || keys[j].volume === undefined ? 1 : Math.max(0, +keys[j].volume || 0); }
      });
    }
    return n;
  }
  function numbers(time) { // time: in steps, also in between two of them
    const n = {};
    for (const s of kit.list) {
      const st = states[s.id];
      if (s.space) {
        n[s.id + '_now'] = Math.max(st.cur, 0); n[s.id + '_wa'] = st.w[0]; n[s.id + '_wb'] = st.w[1]; n[s.id + '_wc'] = st.w[2];
        st.since.forEach((f, i) => { n[`${s.id}_in${i}`] = f === null ? NEVER : f * DT; });
        continue;
      }
      const cut = into(s, st.at), d = cut.seconds * 60;
      if (s.each) { n[s.id + '_way'] = MATTE_WAYS.indexOf(cut.way); n[s.id + '_turn'] = cut.angle; }
      n[s.id + '_flip'] = st.flip; n[s.id + '_now'] = Math.max(st.cur, 0);
      n[s.id + '_mix'] = st.prev < 0 || !(d > 0) ? 1 : Math.min(1, Math.max(0, (time - st.at) / d));
      st.since.forEach((f, i) => { n[`${s.id}_in${i}`] = f === null ? NEVER : f * DT; });
    }
    return n;
  }
  // The real letters of a Text in a scene that a Blend Space mixes fade with the weight of that scene ('t:<id>').
  function textWeights() {
    let out = null;
    for (const s of kit.list) if (s.space) {
      const st = states[s.id];
      st.slots.forEach((i, k) => { if (i >= 0) for (const x of kit.closure(s.id, i)) if (x.startsWith('t:')) { out ||= {}; out[x] = Math.min(1, (out[x] || 0) + st.w[k]); } });
    }
    return out;
  }
  const show = (time, change = { clear: [], fresh: [] }) => ({ runs: runs || needs(), clear: change.clear, fresh: change.fresh, numbers: numbers(time), texts: textWeights(),
    show: Object.fromEntries(kit.list.map((s) => { const st = states[s.id], to = [s.grid, s.grid + '_b'];
      if (s.space) return [s.id, st.slots.map((i, k) => [i, [s.grid, s.grid + '_b', s.grid + '_c'][k]]).filter(([i]) => i >= 0)];
      return [s.id, [[st.cur, to[st.flip]], ...(st.prev < 0 ? [] : [[st.prev, to[1 - st.flip]]])].filter(([i]) => i >= 0)]; })) });

  function advance(step) {
    const change = { clear: [], fresh: [] };
    for (const s of kit.list) { // the outer ones first
      const st = states[s.id];
      if (st.base === null) { st.base = step; st.last = Math.max(st.last, step - 1); }
      if (!needs().has(s.id)) continue; // a Scenes inside a scene that is not in view stands still as well
      if (s.space) { const w = weightsOf(s, step) ?? (st.slots.every((i) => i < 0) ? fromSliders(s) : null); if (w) weigh(s, w, step, change); continue; }
      const want = wanted(s, step);
      if (st.prev >= 0 && step - st.at >= lasts(s, st.at)) { st.since[st.prev] = null; st.prev = -1; }
      if (st.cur < 0) enter(s, want ?? clamp(s, opt[s.id + '_pick']), step, false, change);
      else if (want !== null && want !== st.cur && st.prev < 0) enter(s, want, step, lasts(s, step) > 0 && !(s.log && st.first), change);
      if (want !== null) st.first = false;
    }
    runs = needs();
    for (const x of runs) ran.add(x);
    next = step + 1;
    return view = show(step, change);
  }
  function replay(to) { // only for a graph that remembers nothing
    clean();
    for (let f = 0; f <= to; f++) { setAt(f); advance(f); }
    return view;
  }
  const copy = () => ({ states: structuredClone(states), ran: new Set(ran), next });

  return {
    // Which scenes every Scenes shows now (two during a transition, the weighted ones of a Blend Space): for the studio,
    // whose dots and picking follow only what is in view (studio.js scenesShown).
    shown: () => Object.fromEntries(kit.list.map((s) => [s.id, shows(s.id)])),
    // What is in view for every step of a frame. steps 0 (or still): only for the picture at this moment.
    frame(at, steps, still) {
      if (steps > 0) {
        const list = [];
        for (let s = 0; s < steps; s++) {
          const step = at + s;
          if (pure && (stale || step !== (next ?? 0))) { if (step > 0) replay(step - 1); else clean(); }
          setAt(step); list.push(advance(step));
        }
        return list;
      }
      const to = Math.floor(at + 1e-6); // (between two steps, for a render: what the first of them showed)
      setAt(at);
      if (pure) {
        if (stale || next === null || to !== next && to !== next - 1) { replay(to); return [view = show(at)]; }
        if (to === next) { // the step it stands at, without taking it
          const was = copy(), got = advance(to);
          ({ states, ran, next } = was); runs = needs();
          return [got];
        }
      }
      const change = { clear: [], fresh: [] };
      if (next === null) { for (const s of kit.list) if (needs().has(s.id) && states[s.id].cur < 0) { if (s.space) weigh(s, fromSliders(s), to, change); else enter(s, clamp(s, s.log ? opt[s.id + '_pick'] : known(s)), to, false, change); } runs = needs(); }
      // The clock stands still and somebody moves the slider: there at once.
      else if (still) for (const s of kit.list) {
        const st = states[s.id];
        if (s.space && !s.log && needs().has(s.id) && s.byHand()) { weigh(s, fromSliders(s), to, change); runs = needs(); continue; }
        if (s.log || st.prev >= 0 || st.cur < 0 || !needs().has(s.id) || !s.byHand()) continue;
        const want = known(s);
        if (want !== st.cur) { enter(s, want, to, false, change); runs = needs(); }
      }
      return [view = show(at, change)];
    },
    get view() { return view; },
    clipsAt,
    // How many steps can be taken now: not more than there are readings for.
    ready(frame) {
      let n = Infinity;
      for (const s of kit.list) if (s.log) { const st = states[s.id]; n = Math.min(n, st.base === null ? LATE : st.last + LATE - frame + 1); }
      return Math.max(0, n);
    },
    // After a frame: read back what was written down.
    read() {
      if (pending.size > 3 * kit.list.length) return; // the next reading holds these steps too
      const mine = epoch;
      for (const s of kit.list) if (s.log) {
        const p = backend.readLater(s.log).then((r) => {
          if (mine !== epoch) return;
          const st = states[s.id];
          for (let c = 0; c < LOG; c++) { const step = r.data[c * 4 + 1] - 1; if (step > st.last) st.known.set(step, s.space?.live ? [1, 2].flatMap((row) => [...r.data.slice((row * LOG + c) * 4, (row * LOG + c) * 4 + 4)]) : s.space ? [r.data[c * 4], r.data[c * 4 + 2]] : r.data[c * 4]); }
          for (const k of st.known.keys()) st.last = Math.max(st.last, k);
          for (const k of st.known.keys()) if (k < st.last - LOG) st.known.delete(k);
        }).catch(() => {}).finally(() => pending.delete(p));
        pending.add(p);
      }
    },
    settle: () => Promise.all([...pending]),
    // A number that decides about the scenes changed while the clock stands still.
    touch(key) { if (kit.list.some((s) => [s.id + '_pick', s.id + '_duration', s.from?.key, s.space?.x, s.space?.y, s.space?.soft].includes(key))) stale = true; },
    // The points of a Blend Space moved, with their triangles.
    move(node, space) { for (const s of kit.list) if (s.space?.node === node && s.space.live) { Object.assign(s.space, space); stale = true; } },
    reset() { epoch++; clean(); },
    ran: (id) => ran.has(id),
    // To the graph that takes the place of this one, and from the one before it.
    hand: copy,
    take(was) {
      if (!was) return;
      for (const s of kit.list) if (was.states[s.id]) { const st = states[s.id] = structuredClone(was.states[s.id]); if (st.cur >= s.count || st.prev >= s.count || st.slots?.some((i) => i >= s.count)) { st.cur = st.prev = -1; st.slots = [-1, -1, -1]; st.w = [0, 0, 0]; } }
      ran = new Set(was.ran); next = was.next; runs = needs();
    },
    destroy() { epoch++; },
  };
}
