// bbops live — Adjust nodes on points.
//
// A Function, a Remap, a Ramp work on the numbers of a picture. With Points wired into their first input they
// do the same sum on one number of every point: "on" picks which one is read, "to" where the answer goes. The
// node itself is written once and knows nothing of this: its kernel text asks for its source, and here that is
// the number of the point. Everything else that is wired in (the b of a Math, the mask) is read at the place
// of the point.
//
// A definition joins in with
//
//   perPoint: { on, to, name, time, only, fresh, place }    all optional: place: kernel text that makes "at", another place in the plane of the canvas, for "on: place";
//                                        what "on", "to" and "name" start at; time: its first
//                                        input is a time in seconds (Keys, Oscillator, Envelope); only: the one thing it can
//                                        work on (no choice is shown); fresh: its colour takes nothing from what
//                                        came in, so the coverage of the point is put back on it (Ramp)
//
// joinPoints() then adds the parameters below. They only show while Points are wired in, the choices take no
// place in the kernel and the numbers only exist for the choices that need them, so a graph without Points on
// such a node keeps its kernels to the letter.

const SLOTS = ['a', 'b', 'c', 'd'];
export const ON = [...SLOTS, 'name', 'colour', 'opacity', 'size', 'x', 'y', 'height', 'speed', 'turn', 'age', 'row', 'random'];
const TO = ['same', ...SLOTS, 'name', 'colour', 'opacity', 'size', 'turn', 'push x', 'push y', 'push height', 'speed'];
const READ_ONLY = ['age', 'row', 'random'];
const LENGTHS = ['size', 'x', 'y', 'height', 'speed'], FAR = ['push x', 'push y', 'push height', 'speed'];

const PARAMS = (def) => ({
  on: { points: true, v: def.on || 'colour', choice: def.place ? [...ON, 'place'] : ON,
    help: 'Points: which number of every point it works on. "a" to "d" are the four numbers a point carries for itself, "name" is one of them by its name. "size", "x", "y" (from the left and the top), "height" (towards you) and "speed" are lengths, see "unit". ' +
      '"turn" is 1 for a full circle, "age" runs from 0 to 1 over its life (in seconds when it lives for ever), "row" from 0 at the first point to 1 at the last, "random" is a chance per point' },
  name: { points: true, show: { on: ['name'] }, v: def.name || 'value', code: true, line: true, help: 'for "on: name": the name of the number, as the node that writes it calls it (a Point Attribute, a Point Buttons, a Point Noise)' },
  unit: { points: true, when: { on: LENGTHS }, late: true, v: 100, min: 0.1, max: 4000, soft: [1, 1000], help: 'how many pixels count as 1 for "on" (for "speed": pixels per second)' },
  to: { points: true, ...(def.place ? { show: { on: ON } } : {}), v: def.to || 'same', choice: TO,
    help: 'Points: where the answer goes. "same" puts it back where it came from. "colour" gives the point that colour, "size" and "opacity" make it that many times as large or as opaque, "turn" turns it (1 is a full circle), ' +
      '"push x", "push y" and "push height" move it, "speed" sets how fast it goes (only inside a block, and it keeps its direction). "a" to "d" and "name" keep it as a number for the nodes after this one; inside a block "b" counts the lives of a point' },
  toname: { points: true, show: { to: ['name'] }, v: 'value', code: true, line: true, help: 'for "to: name": the name the number gets; a Point Style or another Adjust node reads it by that name' },
  tounit: { points: true, when: { to: FAR }, late: true, v: 100, min: -4000, max: 4000, soft: [-400, 400], help: 'how many pixels 1 becomes for "to" (for "speed": pixels per second)' },
  n: { points: true, when: { on: ['row'] }, late: true, v: 0, hidden: true }, // how many points come in, filled in by the runtime
});

// Give every definition with "perPoint" its parameters, and let its first input take Points.
export function joinPoints(nodes) {
  for (const [type, d] of Object.entries(nodes)) {
    if (!d.perPoint) continue;
    const add = d.perPoint.only ? {} : PARAMS(d.perPoint), twice = Object.keys(add).filter((k) => d.params?.[k]);
    if (twice.length) throw new Error(`${type}: "${twice.join(', ')}" is taken by perpoint.js`);
    d.params = { ...add, ...d.params };
    d.in = d.in.map((i, k) => (k ? i : { ...i, takes: 'points' }));
    d.help += d.perPoint.only ? ' It takes Points as well: then it changes the colour of every point.'
      : d.perPoint.time ? ' It takes Points as well: then it runs for every point in its own time ("on": the number with the seconds, as a Stagger with "gives: seconds" writes them), and "to" says where the answer goes.'
      : ' It takes Points as well: then it works on one number of every point ("on"), and "to" says where the answer goes.';
    if (d.perPoint.only) continue;
    d.reads = (get) => ({ c: ['c'], d: ['d'], name: [get('name')] })[get('on')] || [];
    d.names = (get) => (get('to') === 'name' ? [get('toname')] : SLOTS.includes(get('to')) ? [{ name: get('to'), slot: get('to'), keep: true }] : []);
  }
}

// What a node with Points wired in works on: { on, type }, the type its source has for its kernel text.
export function carried(def, get) {
  const on = def.perPoint.only || get('on');
  return { on, type: on === 'colour' ? 'color' : 'mono' };
}

// The body of fn(i: u32) -> Point. c: the context of the node. sum(p, given): a call of its own kernel text.
// type: what that gives. mask: kernel text for how much it counts at q.pos.xy, or ''.
export function pointBody(c, def, { sum, type, mask }) {
  if (!def.perPoint.only && c.choice('on') === 'place') return `  var q: Point = ${c.pts(def.in[0].name)}(i);
${def.perPoint.place(c)}  q.pos = vec3f(${mask ? `mix(q.pos.xy, at, clamp(${mask}, 0.0, 1.0))` : 'at'}, q.pos.z);
  return q;`;
  const { on } = carried(def, c.choice), to = def.perPoint.only ? 'same' : c.choice('to');
  if (to === 'same' && READ_ONLY.includes(on)) throw new Error(`${def.title}: "${on}" of a point can only be read; pick in "to" where the answer goes`);
  const unit = LENGTHS.includes(on) ? c.u('unit') : '', far = FAR.includes(to) ? c.u('tounit') : '';
  const beside = on === 'name' && c.besideIn(c.choice('name')); // a number from the table beside the points (the word of a letter)
  if (beside && to === 'same') throw new Error(`${def.title}: "${c.choice('name')}" belongs to the letter and can only be read; pick in "to" where the answer goes`);
  const slot = beside ? '' : on === 'name' ? c.slotIn(c.choice('name')) : on;
  const read = {
    colour: 'q.col', opacity: 'q.col.a', size: `q.size * U.cell / ${unit}`, x: `q.pos.x * U.cell / ${unit}`, y: `q.pos.y * U.cell / ${unit}`, height: `q.pos.z * U.cell / ${unit}`,
    speed: `length(q.vel) / ${unit}`, turn: 'q.turn / 6.2831853', // (a speed is in pixels per second already)
    age: 'select(q.age, q.age / max(q.life, 0.0001), q.life > 0.0)', row: `f32(i) / max(${c.u('n')} - 1.0, 1.0)`, random: 'rnd(i, 7u, 91u)',
  }[on] || beside || `q.${slot}`;
  const head = `  var q: Point = ${c.pts(def.in[0].name)}(i);
  let given: vec4f = ${on === 'colour' ? read : `vec4f(${read})`};
  let r: vec4f = ${sum('q.pos.xy', 'given')};
${mask ? `  let m: f32 = clamp(${mask}, 0.0, 1.0);\n` : ''}`;
  if (to === 'colour' || (to === 'same' && on === 'colour')) {
    const whole = to === 'colour' && on !== 'colour' || def.perPoint.fresh; // else the coverage of the point is in it already
    const col = c.convert('r', type, 'color') + (whole ? ' * q.col.a' : '');
    return head + `  q.col = ${mask ? `mix(q.col, ${col}, m)` : col};\n  return q;`;
  }
  const v = `${c.convert('r', type, 'mono')}.x`;
  // Put back, or kept as a number: the mask goes between what it was and the answer.
  const put = (was) => (mask ? `mix(${was}, ${v}, m)` : v);
  // Counted on top: the mask goes between doing nothing and the answer.
  const times = `max(${mask ? `mix(1.0, ${v}, m)` : v}, 0.0)`, more = mask ? `${v} * m` : v;
  const set = {
    size: () => `q.size = max(${put('given.x')}, 0.0) * ${unit} / U.cell;`,
    opacity: () => `q.col = q.col * (max(${put('given.x')}, 0.0) / max(q.col.a, 0.0001));`,
    x: () => `q.pos.x = ${put('given.x')} * ${unit} / U.cell;`, y: () => `q.pos.y = ${put('given.x')} * ${unit} / U.cell;`, height: () => `q.pos.z = ${put('given.x')} * ${unit} / U.cell;`,
    speed: () => `q.vel = q.vel * (max(${put('given.x')}, 0.0) * ${unit} / max(length(q.vel), 0.0001));`,
    turn: () => `q.turn = ${put('given.x')} * 6.2831853;`,
  };
  const go = {
    size: () => `q.size = q.size * ${times};`, opacity: () => `q.col = q.col * ${times};`, turn: () => `q.turn = q.turn + ${more} * 6.2831853;`,
    'push x': () => `q.pos.x = q.pos.x + ${more} * ${far} / U.cell;`, 'push y': () => `q.pos.y = q.pos.y + ${more} * ${far} / U.cell;`, 'push height': () => `q.pos.z = q.pos.z + ${more} * ${far} / U.cell;`,
    speed: () => `let fast: f32 = length(q.vel);\n  q.vel = q.vel * (max(${mask ? `mix(fast, ${v} * ${far}, m)` : `${v} * ${far}`}, 0.0) / max(fast, 0.0001));`,
  };
  const own = to === 'same' ? slot : to === 'name' ? c.slot(c.choice('toname')) : to; // a, b, c or d when it is kept as a number
  const line = to === 'same' ? set[on] : go[to];
  return head + `  ${line ? line() : `q.${own} = ${put('q.' + own)};`}\n  return q;`;
}
