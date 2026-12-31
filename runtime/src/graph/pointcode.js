// bbops live — Point Code: a few lines of WGSL that run for every point, as a Kernel runs for every place.
//
// The way out for what you need once: an order, a formula, a rule that deserves no node of its own (the rule of the
// three bins in CONCEPT.md). A number of a point goes by its name with an @ in front, as in a wrangle:
//
//   @wave = 0.5 + 0.5 * sin(row * 6.2831853 + t);      writes a number called "wave"
//   q.size = q.size * (1.0 + @hover);                  reads one that a node before it wrote
//
// A name that is written gets one of the four places of the point, the same way a Point Attribute gets it (namesOf in
// compile.js). Only what the code asks for ends up in the kernel: the fields, the other points, the seconds per step.

import { inputNames, unnamed } from './codesliders.js';
import { codeBody } from './codebody.js';

const SLOTS = ['a', 'b', 'c', 'd'];
// What the code of a Point Code has around it, for the names and types it may use (codebody.js).
const POINT_AROUND = 'fn A(q: vec2f) -> vec4f {}\nfn B(q: vec2f) -> vec4f {}\nfn P(i: u32) -> Point {}\nfn O(i: u32) -> Point {}\nlet i: u32 = 0u;\nlet n: f32 = 0.0;\nlet row: f32 = 0.0;\nlet t: f32 = 0.0;\nlet dt: f32 = 0.0;\nlet px: vec2f = vec2f(0.0);\nlet k1: f32 = 0.0;\nlet k2: f32 = 0.0;\nlet a: vec4f = vec4f(0.0);\nlet b: vec4f = vec4f(0.0);\nlet On: f32 = 0.0;\n-> Point {';
const plain = (code) => String(code ?? '').replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, '')).replace(/\/\/[^\n]*/g, ''); // without remarks, on the same lines
const asks = (code, word) => new RegExp(`(^|[^.@\\w])${word}(?!\\w)`).test(code);
const all = (code, re) => [...new Set([...code.matchAll(re)].map((m) => m[1]))];
const named = (code) => all(code, /@(\w+)/g);
const lettered = (get) => plain(unnamed(get('code'), inputNames({ params: { names: get('names') } }, ['a', 'b']))); // (the code without remarks, with the names of its pictures as the letters a and b)
const written = (code) => all(code, /@(\w+)\s*[-+*/]?=(?!=)/g);
const places = (code) => all(code, /\bq\s*\.\s*([abcd])\s*[-+*/]?=(?!=)/g); // q.a = …: a number without a name

export const pointCodeNode = {
  counts: 'points', moves: true,
  group: 'Points', title: 'Point Code', also: ['Wrangle', 'Point Wrangle', 'VEX', 'Expression', 'Script', 'Code', 'WGSL', 'Formula', 'Custom', 'Own code'],
  help: 'Your own lines of WGSL for every point, like a wrangle. Change q, the point: q.pos (x, y and z in cells; a number of pixels / U.cell is in cells), q.size (in cells), q.col (colour times coverage), q.turn (radians), q.vel, q.age, q.life, q.nrm and q.home. ' +
    '@name is a number of the point by its name: @hover reads one, @wave = 0.5; makes one for the nodes after it. In a block a number is kept from step to step: begin with if (q.age <= dt) { @sum = 0.0; }. ' +
    'You also have i (the row number, from 0u), row (0 at the first point, 1 at the last), n (how many), t (seconds), dt (seconds per step, in a block), px (its place in pixels), U.grid (the canvas in cells: its middle is U.grid * 0.5, so a place in % of the canvas is U.grid * vec2f(x, y) * 0.01; U.cell is how many pixels a cell is), k1 and k2 (the sliders), ' +
    'a and b (the pictures at the point), A(place) and B(place) for a picture at another place in cells, P(j) for the point of row j as it came in, and rnd(i, 1u, 2u) for a chance. ' +
    'With points wired into "others": O(j) is its point of row j and On how many it has (a second set to look at: a crowd, targets, the points of another Text). ' +
    'The visitor: U.pointer (where the mouse or finger is, in cells, as q.pos.xy), U.pointerVel (cells per second), U.pointerOn (1 while it is over the page), U.pointerDown (1 while pressed), U.pressAt and U.releaseAt (the second it went down and up: t - U.pressAt is how long ago), U.level, U.bass, U.mid and U.high (the sound, 0 to 1). ' +
    'bbops fills in what WGSL wants beyond that: the type of a let or var, the point of a whole number (let r = 2 * x is fine), vec3<f32> as vec3f, a name WebGL2 keeps for itself; and it says a name or function it does not know on the node, with its line. ' +
    'A number written as {name 40} becomes a slider with that name (eight at most); {name 40 0 200} gives it a range: every number somebody may want to move gets a name. As inputs for a wire they are "p:n1", "p:n2" ... in the order the code names them. Give the node a "title" that says what it does.',
  in: [{ name: 'points', type: 'points', help: 'the points your code runs on, one by one' },
    { name: 'a', help: 'a picture: "a" in your code is what it is at the point, A(place) what it is somewhere else' },
    { name: 'b', help: 'a second picture: "b" and B(place)' },
    { name: 'others', type: 'points', help: 'optional: a second set of points to look at, O(j) and On in your code (the code runs on "points", one by one)' }],
  types: { out: 'points' },
  params: {
    code: { v: 'q.pos.y = q.pos.y + sin(row * 6.2831853 + t) * 60.0 * k1 / U.cell;', code: true, help: 'the lines of WGSL that run for every point; q goes on to the next node by itself' },
    k1: { v: 0.5, min: -10, max: 10, soft: [0, 1], help: 'a number for your code' },
    k2: { v: 0.5, min: -10, max: 10, soft: [0, 1], help: 'a second number' },
    slots: { v: '', hidden: true, code: true, help: 'which slot each slider of the code is kept in ("radius:n1 tint:nc1"): written by bbops when the code changes, so a tuned value, a wire or a key stays with its name. A graph without it keeps its sliders by order' },
    names: { v: '', code: true, line: true, help: 'names for the two pictures, with commas: "ink, flow" names a ink and b flow. In the code ink is then what a is, and ink_at(place) what A(place) is; the name stands on the port' },
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
  },
  names: (get) => { const code = lettered(get); return [...places(code).map((s) => ({ name: s, slot: s, keep: true })), ...written(code).map((n) => (SLOTS.includes(n) ? { name: n, slot: n, keep: true } : n))]; },
  reads: (get) => {
    const code = lettered(get);
    return [...(/\.\s*nrm\b/.test(code) ? ['nrm'] : []), ...(/\.\s*home\b/.test(code) ? ['home'] : []), ...all(code, /\.\s*([cd])\b/g), ...named(code)];
  },
  out: { out: (c) => {
    let code = codeBody(lettered(c.choice), c, { letter: 'n', around: POINT_AROUND, given: { U: 'U', q: 'Point' } }); // ({name 40}: a slider with a name, codesliders.js)
    const makes = written(code);
    const need = (word) => asks(code, word);
    let pre = `  var q: Point = ${c.pts('points')}(i);\n`;
    // A new name starts at 0, and not at what was left in its place. In a block it holds what the step before made of it.
    if (!c.inBlock) for (const name of makes) if (!SLOTS.includes(name) && !c.given(name)) pre += `  q.${c.slot(name)} = 0.0;\n`;
    if (need('row') || need('n')) pre += `  let n: f32 = ${c.u('n')};\n`;
    if (need('row')) pre += '  let row: f32 = f32(i) / max(n - 1.0, 1.0);\n';
    if (need('t')) pre += '  let t: f32 = U.time;\n';
    if (need('dt')) pre += `  let dt: f32 = ${c.dt};\n`;
    if (need('px')) pre += '  let px: vec2f = q.pos.xy * U.cell;\n';
    for (const k of ['k1', 'k2']) if (need(k)) pre += `  let ${k}: f32 = ${c.u(k)};\n`;
    for (const k of ['a', 'b']) if (need(k)) pre += `  let ${k}: vec4f = ${c.in(k, 'q.pos.xy')};\n`;
    const calls = { A: () => c.inFn('a'), B: () => c.inFn('b'), P: () => c.pts('points'), O: () => c.pts('others') };
    const two = c.wired('others'); // (O and On only with points wired in: older code may use those names for itself)
    if (two && need('On')) pre += `  let On: f32 = f32(${c.many('others')});\n`;
    code = code.replace(two ? /(^|[^.@\w])([ABPO])\s*\(/g : /(^|[^.@\w])([ABP])\s*\(/g, (_, before, name) => `${before}${calls[name]()}(`);
    // Of a point (q.@hover, P(3u).@hover) a name is its place. By itself it is that of q; one that this code only
    // reads may also come from the table beside the letters of a Text.
    code = code.replace(/\.\s*@(\w+)/g, (_, name) => `.${c.slot(name)}`)
      .replace(/@(\w+)/g, (_, name) => (makes.includes(name) ? `q.${c.slot(name)}` : c.own(name)));
    return `${pre}${code.replace(/\s*$/, '')}${/\breturn\s+q\s*;\s*$/.test(code) ? '' : '\n  return q;'}`;
  } },
};
