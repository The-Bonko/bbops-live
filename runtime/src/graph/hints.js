// bbops live — hints: what is right, and could be made in a handier way.
//
//   hintsOf(graph, library)    [{ path, id, message }], as advise() of advice.js gives them; [] when there is nothing to say
//   swims(graph, library, id, input)   does a field in this material input stand still on the screen (no Map in front)?
//
// validate() names mistakes and advise() what is most likely not meant. What stands here does what it should, but whoever
// opens the graph has more to change than needed: keys where one Drive says the same, or a part that was made three times
// over. Only an agent hears it (tools/agent.mjs check): in the studio keys are a choice, and orange means trouble.
//
// Reads the graph and leaves it as it is. No page, no GPU.

import { portable, inferTypes } from './types.js';
import { defOf } from './subnet.js';
import { AFTERS, DURATION, FPS, afterOf } from './tracks.js';
import { isMuted } from './modulate.js';
import { codeSliders } from './codesliders.js';
import { htmlHints } from './html.js';

const MANY = 3; // so many times the same is a repetition
const PART = 3; // and a part is at least this many nodes of its own: less is quicker made than repeated
const num = (v) => +(+v).toFixed(3), near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const drive = (k, d) => `"drives": ${JSON.stringify({ [k]: { source: 'time', ...d } })}`;

// Keys that go on at one speed over the whole timeline, or over and over: { from, to, every } in seconds, or null.
export function steady(keys, after, end) {
  const a = keys[0], b = keys[keys.length - 1], speed = (b.v - a.v) / (b.f - a.f);
  if (keys.length < 2 || !Number.isFinite(speed) || !speed) return null;
  if (!keys.every((k, i) => i === keys.length - 1 || k.to === 'linear' && near(k.v + speed * (keys[i + 1].f - k.f), keys[i + 1].v))) return null;
  return a.f <= 1 && (after === AFTERS[1] || after === AFTERS[0] && b.f >= end - 1) ? { from: num(a.v), to: num(b.v), every: num((b.f - a.f) / FPS) } : null;
}
// Keys that go to and fro between two numbers, always in the same time.
export function toAndFro(keys, after) {
  if (keys.length < 2 || near(keys[0].v, keys[1].v)) return null;
  const gap = keys[1].f - keys[0].f, same = keys.every((k, i) => near(k.v, keys[i % 2].v) && (!i || Math.abs(k.f - keys[i - 1].f - gap) <= 1));
  return same && (keys.length > 3 || after === AFTERS[2] && keys.length === 2 || after === AFTERS[1] && keys.length === 3) ? { from: num(keys[0].v), to: num(keys[1].v), every: num(2 * gap / FPS) } : null;
}

// The parts of one level that were made more than once: the same nodes, wired in the same way, whatever their sliders.
// Gives [{ ids: the last node of each, size: how many nodes each has for itself }], the largest first.
export function repeated({ nodes = {}, wires = [] }) {
  const known = new Map(), into = new Map();
  for (const w of wires) if (nodes[w.from[0]] && nodes[w.to[0]]) into.set(w.to[0], [...(into.get(w.to[0]) || []), w]);
  // What a node is made of: a text that is equal for equal parts, and the nodes in it. null: it goes round in a circle.
  const part = (id, above) => {
    if (above.has(id)) return null;
    if (known.has(id)) return known.get(id);
    const all = new Set([id]), from = [], on = new Set(above).add(id);
    for (const w of into.get(id) || []) {
      const p = part(w.from[0], on);
      if (!p) { known.set(id, null); return null; }
      p.all.forEach((x) => all.add(x)); from.push(`${w.to[1]}<${w.from[1]}:${p.key}`);
    }
    // Numbered, so the text of a deep graph stays short.
    const text = `${nodes[id].type}(${from.sort().join()})`, got = { key: texts.get(text) ?? texts.set(text, texts.size).get(text), all };
    known.set(id, got);
    return got;
  };
  const texts = new Map(), like = new Map(), found = [], told = new Set();
  for (const id of Object.keys(nodes)) { const p = part(id, new Set()); if (p) like.set(p.key, [...(like.get(p.key) || []), { id, all: p.all }]); }
  for (const same of like.values()) {
    if (same.length < MANY) continue;
    // What several of them share (one Noise into three Blurs) is not a repetition.
    const uses = new Map(); for (const s of same) for (const x of s.all) uses.set(x, (uses.get(x) || 0) + 1);
    const own = same.map((s) => [...s.all].filter((x) => uses.get(x) === 1)), size = Math.min(...own.map((o) => o.length));
    if (size >= PART) found.push({ ids: same.map((s) => s.id), size, own: own.flat() });
  }
  return found.sort((a, b) => b.size - a.size || b.ids.length - a.ids.length).filter((f) => { if (f.own.some((x) => told.has(x))) return false; f.own.forEach((x) => told.add(x)); return true; }).map(({ ids, size }) => ({ ids, size }));
}

// What makes a picture softer than the screen without a word: a node that keeps its picture on the grid of the canvas
// (a cell is two CSS pixels at "fine" detail, four pixels of a sharp screen) with letters or a shape before it, and
// a Render Points or Render Lines of today that was set to draw on such a grid. (Nodes of before version 2 are left alone:
// they keep what they had on purpose.) The same words for a person in the studio and for an agent.
const KEEPS = ['cache', 'trail', 'timefilter']; // (not a Block End: what a simulation keeps is meant to live on its grid)
const SHARP = ['text', 'shape', 'box', 'rendertype', 'textoncurve'];
export function softened({ nodes = {}, wires = [] }, library) {
  const said = [], into = (id) => wires.filter((w) => w.to[0] === id).map((w) => w.from[0]);
  const sharpBefore = (id) => { const seen = new Set(), todo = into(id); while (todo.length) { const k = todo.pop(); if (seen.has(k) || !nodes[k]) continue; seen.add(k); if (SHARP.includes(nodes[k].type)) return k; if (!KEEPS.includes(nodes[k].type)) todo.push(...into(k)); } return null; };
  for (const [id, n] of Object.entries(nodes)) {
    if (!n || n.bypass) continue;
    const grid = n.params?.grid ?? library[n.type]?.params?.grid?.v;
    const cut = n.params?.between === 'smooth' && wires.some((w) => w.from[0] === id && nodes[w.to[0]]?.type === 'sharpedge'); // (read round and cut sharp again)
    if (KEEPS.includes(n.type) && grid !== 'fine' && !cut) { const from = sharpBefore(id); if (from) said.push([id, `keeps its picture on the grid of the canvas ("grid": "${grid}"), so what ${from} draws sharp is softer after it than on the screen. "grid": "fine" keeps it twice as fine, or put the sharp part after it, or read it "between": "smooth" and cut it with a Sharp Edge`]); }
    if ((n.type === 'renderpoints' || n.type === 'renderlines') && (n.version || 1) >= 2 && grid !== 'picture' && n.params?.layer !== 'page') said.push([id, `draws on a grid ("grid": "${grid}"), softer than the screen. "picture" draws on the pixels you see`]);
  }
  return said;
}
// What the hand holds and moves comes after it late: a Follow of seconds between a Pointer (or a hand, a drag) and the
// place of something feels as if it slips out of the hand. Under a tenth of a second it stays with it; a slow Follow is for
// what comes after the hand, such as a light or a camera.
const HANDS = ['pointer', 'handtracker', 'drag'], HELD = /^(p:)?(x|y|center)$/; // (not a "pos": a Blend Space that lags behind the hand is a feel)
export function lagging({ nodes = {}, wires = [] }, library) {
  const said = [];
  for (const [id, n] of Object.entries(nodes)) {
    if (n?.type !== 'follow' || n.bypass) continue;
    const time = +(n.params?.time ?? library.follow?.params?.time?.v ?? 0.5);
    if (!(time > 0.15)) continue;
    const from = wires.find((w) => w.to[0] === id && w.to[1] === 'source'), hand = from && nodes[from.from[0]];
    const held = wires.filter((w) => w.from[0] === id && HELD.test(w.to[1]) && nodes[w.to[0]]);
    if (hand && HANDS.includes(hand.type) && held.length) said.push([id, `holds ${held.map((w) => w.to[0] + '.' + w.to[1].replace(/^p:/, '')).join(', ')} ${time} s behind the hand: what the hand holds slips out of it. Under 0.1 s it stays with it ("time": 0.08); a slow Follow fits what comes after the hand, such as a light or a camera`]);
  }
  return said;
}
// Code of your own that a person cannot tune or tell apart: a Kernel, Point Code or Volume Code of more than a line without
// a title, or with numbers in it and not one of them a slider. The code is fine; whoever opens the graph after you has to
// read it to change a size or a speed. (codesliders.js: {name 40} is a slider with that name.)
const CODES = ['kernel', 'pointcode', 'volumecode'];
export function ownCode({ nodes = {}, wires = [] }, library) {
  const said = [];
  for (const [id, n] of Object.entries(nodes)) {
    if (!CODES.includes(n?.type) || n.bypass || typeof n.params?.code !== 'string') continue;
    const code = n.params.code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''), lines = code.split(/[;\n]/).filter((l) => l.trim()).length;
    if (lines < 3) continue;
    const named = codeSliders(code).list.length, ks = /\bk[12]\b/.test(code) && n.type !== 'volumecode', wired = wires.some((w) => w.to[0] === id && /^p:/.test(w.to[1]));
    const numbers = (code.replace(/\{[^{}]*\}/g, '').replace(/vec[234]f\s*\([^()]*\)/g, '').match(/(?<![\w.])\d+\.\d+/g) || []).filter((x) => ![0, 1, 2, 0.5].includes(+x)).length;
    if (!n.title || n.title === library[n.type]?.title) said.push([id, `is code of your own without a name. Give it a "title" beside its "type" that says what it makes ("Marbled ink", not "${library[n.type]?.title}"), so it can be found and, when it comes back often, become a node`]);
    if (!named && !ks && !wired && numbers >= 3) said.push([id, `has ${numbers} numbers in its code and no slider. Write the ones somebody may want to move as {name 40} (or {name 40 0 200} with a range): they become sliders with that name, and the piece can be tuned without reading the code`]);
  }
  return said;
}
// A Volume Surface on "stop: near" that looks at a floor far off, in a volume whose value is less than the true distance
// (a noise, a dent, a twist): a ray that skims such a shape first spends its steps along it, runs out before it reaches the
// floor and shows the background there, so the end of the floor bends up around the shape (Gyroid coral, 28 Dec 2026).
// "skin" goes on in longer strides when the steps run out. Only for rays that walk: "exact" and "scan" stop otherwise.
const SHORT = ['volumenoise', 'volumedisplace', 'volumedamage', 'volumedeform', 'volumecode', 'volumefold'];
const FLOOR = 1000; // a Shape 3D this wide or deep is a floor that reaches to the horizon
export function skimming({ nodes = {}, wires = [] }, library) {
  const said = [], def = library.volumesurface?.params || {};
  for (const [id, n] of Object.entries(nodes)) {
    if (n?.type !== 'volumesurface' || n.bypass) continue;
    if ((n.params?.stop ?? def.stop?.v) !== 'near' || (n.params?.rays ?? def.rays?.v ?? 'walk') !== 'walk') continue;
    const up = new Set(), todo = wires.filter((w) => w.to[0] === id && w.to[1] === 'volume').map((w) => w.from[0]);
    while (todo.length) { const k = todo.pop(); if (up.has(k) || !nodes[k] || nodes[k].bypass) continue; up.add(k); for (const w of wires) if (w.to[0] === k) todo.push(w.from[0]); }
    const all = [...up].map((k) => nodes[k]);
    const floor = all.some((m) => m.type === 'shape3d' && Math.max(+(m.params?.width ?? 0), +(m.params?.depth ?? 0)) >= FLOOR);
    const short = all.find((m) => SHORT.includes(m.type));
    if (floor && short) said.push([id, `has "stop" on near, and its volume has a ${library[short.type]?.title || short.type} over a wide floor. A ray that skims that shape spends its steps along it, runs out before it reaches the floor and shows the background, so the horizon bends up around the shape. Set "stop" to skin: a ray that runs out of steps goes on in longer strides`]);
  }
  return said;
}
// A field in a material input of a Shade or a Surface that has no place on the shape: a Noise without a Map in front of it
// is read at the pixel on the screen, so it stands still there and the shape turns under it (it swims). A Map, Surface
// Masks and the other surface nodes, the outputs of a renderer of a shape and a Falloff in space give a place on the
// shape; the walk goes up through every node in between (a Remap, a Levels, a Math), so a whole chain counts. The sliders
// read per place only on a node with "fieldat" each; roughMap, clearMap and reliefMap always do.
const ON_SHAPE = new Set(['map', 'surfacemasks', 'surfacefilter', 'surfaceflow', 'weathering', 'volumesurface', 'volumeslice', 'renderpoints', 'rendersheet', 'rendermesh', 'fluidsurface', 'surface', 'shade']);
const MAPS = ['roughMap', 'clearMap', 'reliefMap'], LOOKS = ['gloss', 'rough', 'metal', 'fresnel', 'clear', 'film'];
const FIELD = new Set(['mono', 'vector', 'color']);
export function swims(graph, library, id, input, types = null) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [], n = nodes[id], d = n && library[n.type];
  if (!d || n.bypass || (n.type !== 'shade' && n.type !== 'surface')) return false;
  const k = input.startsWith('p:') ? input.slice(2) : null;
  if (k ? !LOOKS.includes(k) || (n.params?.fieldat ?? d.params?.fieldat?.v) !== 'each' : !MAPS.includes(input)) return false;
  const w = wires.find((x) => x.to[0] === id && x.to[1] === input);
  if (!w || !FIELD.has((types || inferTypes(graph, library)).out(w.from[0], w.from[1])?.type)) return false;
  const seen = new Set(), todo = [w.from[0]];
  while (todo.length) {
    const at = todo.pop(), m = nodes[at];
    if (seen.has(at) || !m) continue;
    seen.add(at);
    // (a Falloff in space by its word: the studio has the library as data, without its functions)
    if (ON_SHAPE.has(m.type) || (m.type === 'falloff' && m.params?.in === 'space') || library[m.type]?.spaceIn?.(m)) return false;
    for (const x of wires) if (x.to[0] === at) todo.push(x.from[0]);
  }
  return true;
}
export const SWIMS = 'stands still on the screen: it is read at the pixel, so the shape turns under it. Put a Map in front of it (its "surface" from the same surface) to keep it on the shape';
export function swimming(graph, library) {
  const said = [], types = inferTypes(graph, library);
  for (const w of graph?.wires || []) if (swims(graph, library, w.to[0], w.to[1], types)) said.push([w.to[0], `the field in "${w.to[1].replace(/^p:/, '')}" (from ${w.from[0]}) ${SWIMS}`]);
  return said;
}
// A Drive on hover or click that moves the "state" of a node: it feels the pointer over the whole canvas (the Pointer
// "inside"), not over the node itself. "+ Interaction" writes a Button with the node as its area into a Director.
export function feltEverywhere({ nodes = {} }) {
  const said = [];
  for (const [id, n] of Object.entries(nodes)) {
    const dr = n?.drives?.state;
    if (!n?.states || !dr || isMuted(n, 'state') || !['hover', 'click'].includes(dr.source)) continue;
    said.push([id, `has a Drive on ${dr.source} on "state": it feels the pointer anywhere on the canvas, not over this node. "+ Interaction" in the row of states, or a Button with this node as its "area" into a Director, feels the node itself (and goes there on a spring)`]);
  }
  return said;
}
export function hintsOf(root, library) {
  const found = [], end = (root?.duration || DURATION) * FPS;
  (function level(g, path) {
    const say = (id, message) => found.push({ path, id, message }), alike = new Map();
    for (const [id, n] of Object.entries(g?.nodes || {})) {
      const d = defOf(n, library);
      for (const [k, keys] of Object.entries(n.keys || {})) {
        if (!d?.params[k] || isMuted(n, k) || !Array.isArray(keys) || keys.length < 2 || !keys.every((q) => typeof q.v === 'number')) continue;
        const after = afterOf(n, k), shape = JSON.stringify([after, keys.map((q) => [q.f - keys[0].f, q.v, q.to || 'smooth'])]);
        alike.set(shape, [...(alike.get(shape) || []), { id, k }]);
        if (!portable(d.params[k]) || n.type === 'keys' || n.type === 'conductor') continue; // (a Drive cannot go there)
        const on = steady(keys, after, end), to = !on && toAndFro(keys, after);
        if (on) say(id, `"${k}" has keys that go on at one speed. A Drive says that in one line, and its speed is a slider: ${drive(k, { shape: 'loop', ...on })}`);
        if (to) say(id, `"${k}" has ${keys.length} keys that go to and fro. A Drive says that in one line: ${drive(k, { shape: 'pingpong', ...to })}`);
      }
      if (n.graph) level(n.graph, [...path, id]);
    }
    for (const [id, message] of softened(g || {}, library)) say(id, message);
    for (const [id, message] of lagging(g || {}, library)) say(id, message);
    for (const [id, message] of ownCode(g || {}, library)) say(id, message);
    for (const [id, message] of skimming(g || {}, library)) say(id, message);
    for (const [id, message] of swimming(g || {}, library)) say(id, message);
    for (const [id, message] of htmlHints(g || {})) say(id, message);
    for (const [id, message] of feltEverywhere(g || {})) say(id, message);
    for (const same of alike.values()) if (same.length >= MANY) say(same[0].id, `${same.map((s) => `${s.id}.${s.k}`).join(', ')} have the same keys. Put them once on a channel of a Conductor and wire that into all of them; a "delay" (seconds) on a wire lets one come after the other`);
    for (const { ids, size } of repeated(g || {})) say(ids[0], `${ids.join(', ')} are the ends of ${ids.length} parts that are built the same, of ${size} nodes each. Make it once: a comp, shown in a Layout that names its block ${ids.length} times, with what differs by a rule under "vary" (for curves: a Curve Duplicate)`);
  })(root, []);
  return found;
}
