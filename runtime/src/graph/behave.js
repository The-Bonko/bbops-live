// bbops live — behaviours on the pins of a Pose (pose.js): a chip in the mode Move of a Model is a recipe of nodes that
// are there already, wired into the sliders pin1x … pin4z of the Pose, inside the Model. So a behaviour is never more
// than its nodes: a double click on the chip opens them, and they can be changed like any other.
//
//   breathe         an Oscillator (sine, slow) up and down
//   wiggle          two Wanders, sideways and up and down
//   look at mouse   the Pointer, from the middle of the canvas
//   follow-through  a Follow (spring) on what already moves the pin: it shoots past and swings back
//   recording       a Keys per axis, pulled out of a recording of the pin (it then plays from those keys)
//
// Every behaviour goes through a Math that multiplies it by its strength, a knob of the Model ("breathe1": of pin 1).
// Behaviours of one pin on one axis are added up by a Math (add). The Oscillators, Wanders and Keys run on one clock of the
// Model: a Time whose speed is its knob "play" (0 stops them, at their start), plus its knob "time" (seconds).
// The nodes say what they are in `chip`: { id (the first node of the behaviour), kind, pin }.

import { addNode, connect } from './edit.js';
import { PORT } from './types.js';
import { tracksOf, tracksText, pinsOf, trackAt, PIN_PORTS } from './pose.js';

const AXES = ['x', 'y', 'z'];
export const CHIPS = {
  breathe: { title: 'Breathe', help: 'rises and sinks slowly, as a breath', strength: [2, 0, 10], axes: { y: { type: 'lfo', params: { shape: 'sine', speed: 0.25, min: -1, max: 1 } } } },
  wiggle: { title: 'Wiggle', help: 'wanders a little this way and that', strength: [1.5, 0, 10], axes: { x: { type: 'wander', params: { speed: 1.2, min: -1, max: 1, seed: 1 } }, y: { type: 'wander', params: { speed: 1.2, min: -1, max: 1, seed: 2 } } } },
  look: { title: 'Look at mouse', help: 'leans towards the pointer', strength: [12, 0, 40], axes: { x: { pointer: 'x' }, y: { pointer: 'y' } } },
  follow: { title: 'Follow-through', help: 'shoots past what moves it and swings back', strength: [0.6, 0, 1] },
};
export const CHIP_KINDS = Object.keys(CHIPS);
const KIND_TITLE = { ...Object.fromEntries(CHIP_KINDS.map((k) => [k, CHIPS[k].title])), keys: 'Recording' };

const into = (g, to) => (g.wires || []).find((w) => w.to[0] === to[0] && w.to[1] === to[1]);
const subin = (g) => Object.keys(g.nodes).find((id) => g.nodes[id].type === 'subin');
const knobsOf = (g) => g.nodes[subin(g)]?.knobs || [];
const portOf = (pin, axis) => `${PORT}pin${pin + 1}${axis}`;

// The behaviours of the pins: [{ id, kind, pin, title, nodes, knob }], in the order they were made.
export function behavioursOf(g) {
  const by = new Map();
  for (const [id, n] of Object.entries(g?.nodes || {})) {
    const c = n.chip;
    if (!c || c.kind === 'sum' || c.kind === 'clock') continue;
    if (!by.has(c.id)) by.set(c.id, { id: c.id, kind: c.kind, pin: c.pin, title: KIND_TITLE[c.kind] || c.kind, nodes: [], knob: c.knob || null });
    by.get(c.id).nodes.push(id);
  }
  return [...by.values()];
}

// A knob on the Model: its Input gets it, and its value goes into these sliders.
function knob(at, name, v, min, max, help, to) {
  const { g } = at, inId = subin(g);
  if (!inId) return null;
  const n = g.nodes[inId], have = new Set((n.knobs || []).map((k) => k.name));
  let nm = name;
  for (let i = 2; have.has(nm); i++) nm = `${name}${i}`;
  (n.knobs ||= []).push({ name: nm, v, min, max, help });
  for (const t of to) { g.wires = g.wires.filter((w) => !(w.to[0] === t[0] && w.to[1] === t[1])); g.wires.push({ from: [inId, nm], to: t }); }
  return nm;
}

// The clock of the behaviours of this Model (made with the first that needs one): [the node, its output].
function clock(at, x, y) {
  const { g } = at, have = Object.keys(g.nodes).find((id) => g.nodes[id].chip?.kind === 'clock' && g.nodes[id].type === 'math');
  if (have) return [have, 'out'];
  const t = addNode(at, 'time', x, y), m = addNode(at, 'math', x + 160, y, { op: 'add', value: 0 });
  g.nodes[t].chip = { kind: 'clock' }; g.nodes[m].chip = { kind: 'clock' };
  g.nodes[t].name = 'Behaviour clock'; g.nodes[m].name = 'Behaviour time';
  connect(at, [t, 'out'], [m, 'a']);
  knob(at, 'play', 1, 0, 1, 'whether the behaviours of the pins play (1) or stand at their start (0)', [[t, PORT + 'speed']]);
  knob(at, 'time', 0, 0, 60, 'where the behaviours of the pins are in their time, in seconds on top of the clock', [[m, PORT + 'value']]);
  return [m, 'out'];
}

// Something more into a slider of the Pose (or into what a Follow-through follows): added up by a Math when there is one.
function feed(at, to, from, pin) {
  const { g } = at, old = into(g, to);
  if (!old) return connect(at, from, to);
  const src = g.nodes[old.from[0]];
  if (src?.chip?.kind === 'follow') return feed(at, [old.from[0], 'source'], from, pin);
  if (src?.chip?.kind === 'sum') {
    const free = ['a', 'b', 'c', 'd'].find((k) => !into(g, [old.from[0], k]));
    return free ? connect(at, from, [old.from[0], free]) : false;
  }
  const s = addNode(at, 'math', (g.nodes[to[0]]?.x ?? 0) - 170, (src?.y ?? 0) + 30, { op: 'add', value: 0 });
  g.nodes[s].chip = { kind: 'sum', id: s, pin }; g.nodes[s].name = `Pin ${pin + 1}`;
  g.wires = g.wires.filter((w) => w !== old);
  connect(at, old.from, [s, 'a']);
  connect(at, from, [s, 'b']);
  return connect(at, [s, 'out'], to);
}

// Where the nodes of a new behaviour go: to the left of the Pose, below every node of the Model.
function spot(g, pose) {
  const p = g.nodes[pose], ys = Object.values(g.nodes).map((n) => n.y ?? 0);
  return [(p?.x ?? 0) - 520, Math.max(...ys, p?.y ?? 0) + 150];
}

// A behaviour on pin `pin` (0 is the first) of the Pose `pose`: the id of its first node, or null.
export function addBehaviour(at, pose, pin, kind) {
  const { g } = at, chip = CHIPS[kind];
  if (at.locked || !chip || !g.nodes[pose] || pin < 0 || pin >= PIN_PORTS || pin >= pinsOf(g.nodes[pose].params?.pins).length) return null;
  if (kind === 'follow') return addFollow(at, pose, pin);
  const [x, y] = spot(g, pose), made = [], muls = [];
  const time = Object.values(chip.axes).some((a) => !a.pointer) ? clock(at, x - 360, y) : null;
  let pointer = null, i = 0;
  for (const [axis, a] of Object.entries(chip.axes)) {
    let src;
    if (a.pointer) {
      pointer ||= addNode(at, 'pointer', x, y);
      if (!made.includes(pointer)) made.push(pointer);
      src = [pointer, a.pointer];
    } else {
      const s = addNode(at, a.type, x, y + i * 90, a.params);
      made.push(s); src = [s, 'out'];
      connect(at, time, [s, 'time']);
    }
    // (the Pointer from the middle: 0 to 1 becomes -1 to 1)
    const m = addNode(at, 'math', x + 180, y + i * 90, a.pointer ? { op: 'expression', expr: '(a - 0.5) * 2 * b', value: 1 } : { op: 'multiply', value: 1 });
    made.push(m); muls.push(m);
    connect(at, src, [m, 'a']);
    feed(at, [pose, portOf(pin, axis)], [m, 'out'], pin);
    i++;
  }
  const id = made[0];
  const name = knob(at, `${kind}${pin + 1}`, chip.strength[0], chip.strength[1], chip.strength[2], `how strongly pin ${pin + 1} does "${chip.title}" (in % of the canvas height)`, muls.map((m) => [m, PORT + 'value']));
  for (const m of made) { g.nodes[m].chip = { id, kind, pin, knob: name }; g.nodes[m].name = `${chip.title} ${pin + 1}`; }
  return id;
}

// Follow-through: a Follow (spring) between what moves the pin and the Pose, on every axis that is moved. A recording
// of the pin is pulled out as Keys first, so that it is followed too. Null when nothing moves the pin yet.
function addFollow(at, pose, pin) {
  const { g } = at;
  if (behavioursOf(g).some((b) => b.pin === pin && b.kind === 'follow')) return null;
  const ti = tracksOf(g.nodes[pose].params?.tracks).findIndex((r) => r.pin === pin);
  if (ti >= 0) pullKeys(at, pose, ti);
  const axes = AXES.filter((a) => into(g, [pose, portOf(pin, a)]));
  if (!axes.length) return null;
  const made = [];
  axes.forEach((axis, i) => {
    const old = into(g, [pose, portOf(pin, axis)]), src = g.nodes[old.from[0]];
    const f = addNode(at, 'follow', (g.nodes[pose].x ?? 0) - 170, (src?.y ?? 0) + 60 + i * 30, { mode: 'spring', time: 0.5, bounce: CHIPS.follow.strength[0] });
    made.push(f);
    g.wires = g.wires.filter((w) => w !== old);
    connect(at, old.from, [f, 'source']);
    connect(at, [f, 'out'], [pose, portOf(pin, axis)]);
  });
  const id = made[0], name = knob(at, `follow${pin + 1}`, CHIPS.follow.strength[0], 0, 1, `how far pin ${pin + 1} swings past what moves it (0: not at all, 1: for a long time)`, made.map((f) => [f, PORT + 'bounce']));
  for (const f of made) { g.nodes[f].chip = { id, kind: 'follow', pin, knob: name }; g.nodes[f].name = `Follow-through ${pin + 1}`; }
  return id;
}

// A recording of a pin (number ti in the tracks of the Pose) as a Keys per axis that moves, on the clock, ten keys a
// second over one loop; the recording itself goes. The id of the first Keys, or null.
export function pullKeys(at, pose, ti) {
  const { g } = at, n = g.nodes[pose], tracks = tracksOf(n?.params?.tracks), r = tracks[ti], pins = pinsOf(n?.params?.pins);
  if (at.locked || !r || !pins[r.pin] || r.pin >= PIN_PORTS) return null;
  const base = pins[r.pin].at, long = r.seconds / (r.speed || 1), count = Math.max(2, Math.ceil(long * 10) + 1);
  const at0 = Array.from({ length: count }, (_, i) => (i / (count - 1)) * long);
  const d = at0.map((t) => trackAt(r, t).map((v, a) => v - base[a]));
  const [x, y] = spot(g, pose), time = clock(at, x - 360, y), made = [], muls = [];
  AXES.forEach((axis, a) => {
    const vs = d.map((p) => p[a]);
    if (Math.max(...vs) - Math.min(...vs) < 0.05) return;
    const k = addNode(at, 'keys', x, y + made.length * 45, { value: 0, min: -50, max: 50 });
    g.nodes[k].keys = { value: at0.map((t, i) => ({ f: Math.round(t * 60), v: Math.round(vs[i] * 1000) / 1000, to: 'linear' })) };
    g.nodes[k].after = { value: 'loop' };
    connect(at, time, [k, 'time']);
    const m = addNode(at, 'math', x + 180, y + made.length * 45, { op: 'multiply', value: 1 });
    connect(at, [k, 'out'], [m, 'a']);
    feed(at, [pose, portOf(r.pin, axis)], [m, 'out'], r.pin);
    made.push(k, m); muls.push(m);
  });
  n.params = { ...n.params, tracks: tracksText(tracks.filter((_, i) => i !== ti)) };
  if (!made.length) return null;
  const id = made[0], name = knob(at, `take${r.pin + 1}`, 1, 0, 2, `how strongly pin ${r.pin + 1} plays its recording (1: as it was made)`, muls.map((m) => [m, PORT + 'value']));
  for (const m of made) { g.nodes[m].chip = { id, kind: 'keys', pin: r.pin, knob: name }; g.nodes[m].name = `Recording ${r.pin + 1}`; }
  return id;
}

// A behaviour away, with its knob; a Math that added up what is left of one is taken out when one thing is left.
export function removeBehaviour(at, id) {
  const { g } = at, b = behavioursOf(g).find((x) => x.id === id);
  if (at.locked || !b) return false;
  const gone = new Set(b.nodes);
  // a Follow-through hands what it followed back to the Pose
  for (const f of b.nodes.filter((k) => g.nodes[k].type === 'follow')) {
    const src = into(g, [f, 'source']);
    for (const w of g.wires.filter((w) => w.from[0] === f)) if (src) g.wires.push({ from: [...src.from], to: [...w.to] });
  }
  for (const k of gone) delete g.nodes[k];
  g.wires = g.wires.filter((w) => !gone.has(w.from[0]) && !gone.has(w.to[0]));
  const inId = subin(g);
  if (b.knob && inId) { g.nodes[inId].knobs = (g.nodes[inId].knobs || []).filter((k) => k.name !== b.knob); g.wires = g.wires.filter((w) => !(w.from[0] === inId && w.from[1] === b.knob)); }
  for (const s of Object.keys(g.nodes).filter((k) => g.nodes[k].chip?.kind === 'sum')) {
    const ins = g.wires.filter((w) => w.to[0] === s);
    if (ins.length > 1) continue;
    const outs = g.wires.filter((w) => w.from[0] === s);
    delete g.nodes[s];
    g.wires = g.wires.filter((w) => w.to[0] !== s && w.from[0] !== s);
    if (ins.length) for (const w of outs) g.wires.push({ from: [...ins[0].from], to: [...w.to] });
  }
  // (the clock goes with the last behaviour that ran on it)
  const clocks = Object.keys(g.nodes).filter((k) => g.nodes[k].chip?.kind === 'clock'), mathClock = clocks.find((k) => g.nodes[k].type === 'math');
  if (mathClock && !g.wires.some((w) => w.from[0] === mathClock)) {
    for (const k of clocks) delete g.nodes[k];
    g.wires = g.wires.filter((w) => !clocks.includes(w.from[0]) && !clocks.includes(w.to[0]));
    if (inId) { g.nodes[inId].knobs = (g.nodes[inId].knobs || []).filter((k) => k.name !== 'play' && k.name !== 'time'); g.wires = g.wires.filter((w) => !(w.from[0] === inId && (w.from[1] === 'play' || w.from[1] === 'time'))); }
  }
  return true;
}

// Pin `pin` taken away (the mode Move, Ctrl + click): its behaviours go, and those of the pins after it move down one
// with their wires, sliders, knobs and the values of those knobs on the Model, so a behaviour stays on the pin it was put on.
// (The pins and recordings themselves are changed by the workspace.)
export function removePin(at, pose, pin) {
  const { g } = at, n = g.nodes[pose];
  if (at.locked || !n) return false;
  for (const b of behavioursOf(g).filter((x) => x.pin === pin)) removeBehaviour(at, b.id);
  const inId = subin(g), knobs = g.nodes[inId]?.knobs || [], model = at.owner;
  const params = { ...n.params };
  for (let k = pin; k < PIN_PORTS; k++) for (const a of AXES) {
    const name = `pin${k + 1}${a}`, next = `pin${k + 2}${a}`;
    if (k + 1 < PIN_PORTS && params[next] !== undefined) params[name] = params[next]; else delete params[name];
  }
  n.params = params;
  for (const w of g.wires) {
    const m = w.to[0] === pose && /^p:pin(\d)([xyz])$/.exec(w.to[1]);
    if (m && +m[1] - 1 > pin) w.to = [pose, `p:pin${+m[1] - 1}${m[2]}`];
  }
  const renamed = new Map();
  for (const x of Object.values(g.nodes)) {
    const c = x.chip;
    if (!c || c.pin === undefined || c.pin <= pin) continue;
    c.pin -= 1;
    if (c.knob && !renamed.has(c.knob)) { const m = /^(.*?)(\d+)$/.exec(c.knob); renamed.set(c.knob, m ? `${m[1]}${+m[2] - 1}` : c.knob); }
    if (c.knob) c.knob = renamed.get(c.knob);
    if (x.name) x.name = x.name.replace(/\d+$/, String(c.pin + 1));
  }
  // (in the order of the pins, so a new name is never one that is still taken)
  for (const [old, now] of [...renamed].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))) {
    const kb = knobs.find((q) => q.name === old);
    if (!kb || knobs.some((q) => q.name === now)) continue;
    kb.name = now; kb.help = kb.help?.replace(/pin \d+/, `pin ${/(\d+)$/.exec(now)?.[1]}`);
    for (const w of g.wires) if (w.from[0] === inId && w.from[1] === old) w.from = [inId, now];
    if (model?.params && old in model.params) { model.params[now] = model.params[old]; delete model.params[old]; }
  }
  return true;
}

// The knob of a behaviour on the Model, as it is now: its value, or null.
export const knobValue = (g, model, name) => (name ? +(model?.params?.[name] ?? knobsOf(g).find((k) => k.name === name)?.v) : null);
