// bbops live — Pose: a solid bent as rubber is, by pins (the mode Move of a Model, studio/modelspace.js).
//
// Nothing is pushed: for a place in the bent figure it works out where that was in the straight one, and asks the volume
// there (as Volume Deform does), so a Sculpt of bricks is read at the bent place and every colour, paint and texture goes
// along. The places of a hidden skeleton (posesolve.js) each have where they were, where they are and how they are turned;
// a place of the figure goes back by all of them, the nearest the most (1 / (d² + 4)², d in % of the canvas height), so a
// part turns with its bone and a joint bends softly between two.
//
// "pose" is text, a place of the skeleton a line: "rx ry rz  x y z  qx qy qz qw" (where it was, where it is, its turn as a
// quaternion), in % of the canvas height from the middle of the canvas, as the parts of a Model have their places.
// core/paints.js puts it in a grid of three rows, so a pin that moves needs no new kernels. "pins" and "bones" are what
// the workspace needs to solve it again: they are never read by a kernel.

import { solve, stretchOf } from './posesolve.js';

export const POSE_N = 64; // the most places of a skeleton
export const POSE_E = 128; // the most joins between them
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function posesOf(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const n = line.trim().split(/\s+/).map(Number);
    if (n.length < 10 || n.some((v) => !Number.isFinite(v))) continue;
    out.push({ rest: n.slice(0, 3), at: n.slice(3, 6), turn: n.slice(6, 10) });
  }
  return out.slice(0, POSE_N);
}
const r3 = (v) => Math.round(v * 1000) / 1000, r5 = (v) => Math.round(v * 100000) / 100000;
export const poseText = (rest, pose, edges = []) => [...rest.map((r, k) => [...r.map(r3), ...pose.at[k].map(r3), ...pose.turn[k].map(r5)].join(' ')), ...edges.map(([i, j]) => `e ${i} ${j}`)].join('\n');
// The joins of a pose text ("e i j").
export const joinsOf = (text) => String(text || '').split('\n').map((l) => l.trim().split(/\s+/)).filter((w) => w[0] === 'e' && w.length >= 3).map((w) => [+w[1], +w[2]]).filter(([i, j]) => i >= 0 && j >= 0 && i < POSE_N && j < POSE_N).slice(0, POSE_E);

// As text on the Pose ("bones"), and back.
export const bonesText = (sk) => [...sk.rest.map((r, k) => `p ${r.join(' ')} ${sk.of[k]}`), ...sk.edges.map(([i, j]) => `e ${i} ${j}`), `h ${sk.hold.join(' ')}`].join('\n');
export function bonesOf(text) {
  const sk = { rest: [], edges: [], of: [], hold: [] };
  for (const line of String(text || '').split('\n')) {
    const w = line.trim().split(/\s+/);
    if (w[0] === 'p' && w.length >= 4) { sk.rest.push(w.slice(1, 4).map(Number)); sk.of.push(w[4] || ''); }
    else if (w[0] === 'e' && w.length >= 3) sk.edges.push([+w[1], +w[2]]);
    else if (w[0] === 'h') sk.hold = w.slice(1).map(Number);
  }
  return sk.rest.length ? sk : null;
}
// Pins: "x y z red  x y z", where it was on the straight figure, 1 when it holds, and where it is now.
export const pinsText = (pins) => pins.map((p) => [...p.rest, p.red ? 1 : 0, ...p.at].map((v) => Math.round(v * 1000) / 1000).join(' ')).join('\n');
export function pinsOf(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const n = line.trim().split(/\s+/).map(Number);
    if (n.length >= 7 && n.every(Number.isFinite)) out.push({ rest: n.slice(0, 3), red: n[3] === 1, at: n.slice(4, 7) });
  }
  return out;
}

// The pose the pins ask: every pin holds the place of the skeleton nearest to where it was, shifted as the pin is.
export function poseFor(sk, pins) {
  const asked = pins.map((p) => {
    let k = 0; sk.rest.forEach((r, i) => { if (dist(r, p.rest) < dist(sk.rest[k], p.rest)) k = i; });
    return { k, red: p.red, at: sk.rest[k].map((v, i) => v + p.at[i] - p.rest[i]) };
  });
  // (two pins on one place: the last one counts)
  return solve(sk, asked, { hold: sk.hold });
}

// Recordings ("tracks"), a pin a line: "r pin seconds speed reverse offset smooth  x y z  x y z …", where the pin was,
// RATE times a second from the start of the recording. They play as a loop on the clock of the page: a pin with a
// recording is where its recording is at that moment, the others where they stand.
export const RATE = 30;
export function tracksOf(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const w = line.trim().split(/\s+/);
    if (w[0] !== 'r' || w.length < 11) continue;
    const n = w.slice(1).map(Number);
    if (n.some((v) => !Number.isFinite(v))) continue;
    const at = []; for (let i = 6; i + 2 < n.length; i += 3) at.push(n.slice(i, i + 3));
    if (at.length) out.push({ pin: n[0], seconds: Math.max(n[1], 1 / RATE), speed: n[2], reverse: n[3] === 1, offset: n[4], smooth: n[5], at });
  }
  return out;
}
export const tracksText = (list) => list.map((r) => ['r', r.pin, ...[r.seconds, r.speed].map(r3), r.reverse ? 1 : 0, r3(r.offset), r3(r.smooth), ...r.at.flat().map(r3)].join(' ')).join('\n');
// Where a recording is at a moment (seconds on the clock): smoothed over "smooth" of a second each way.
export function trackAt(r, time) {
  let u = ((time * r.speed + r.offset) / r.seconds) % 1; if (u < 0) u += 1;
  if (r.reverse) u = 1 - u;
  const n = r.at.length, f = u * (n - 1), half = Math.round(r.smooth * RATE * 0.5), s = [0, 0, 0];
  let w = 0;
  for (let d = -half; d <= half; d++) {
    const x = f + d, i = Math.floor(x), t = x - i, a = r.at[((i % n) + n) % n], b = r.at[(((i + 1) % n) + n) % n];
    for (let k = 0; k < 3; k++) s[k] += a[k] + (b[k] - a[k]) * t;
    w++;
  }
  return s.map((v) => v / w);
}
// The pins as they are at a moment: those with a recording where it is.
export function pinsAt(pins, tracks, time, moved = null) {
  if (!tracks.length && !moved) return pins;
  const out = pins.map((p) => ({ ...p }));
  for (const r of tracks) if (out[r.pin] && !out[r.pin].red) out[r.pin].at = trackAt(r, time);
  // (and moved by its sliders pin1x … pin4z, or what is wired into them: on top of where it is or what it plays)
  if (moved) out.forEach((p, k) => { const d = moved[k]; if (d) p.at = p.at.map((v, a) => v + d[a]); });
  return out;
}

// The pins that have sliders of their own, which take a wire (a Keys, an Oscillator, a Pointer …).
export const PIN_PORTS = 4;
export const pinPorts = () => Array.from({ length: PIN_PORTS }, (_, k) => ['x', 'y', 'z'].map((a) => `pin${k + 1}${a}`)).flat();
// How far each pin is moved by those: [[x, y, z] or null, …]; num(name) gives a slider (a number, or null for none).
export function movedBy(num) {
  let any = false;
  const out = Array.from({ length: PIN_PORTS }, (_, k) => {
    const d = ['x', 'y', 'z'].map((a) => +num(`pin${k + 1}${a}`) || 0);
    if (d.some((v) => v)) { any = true; return d; }
    return null;
  });
  return any ? out : null;
}

// Four rows of POSE_E: where it is (w 1 while there is a place), where it was, its turn, and the joins (i, j, 1).
// With prev (the pose text of h seconds ago) two rows more, for the row "velocity": where each place was then and its
// turn then, and 1 / h in the last texel of the second row (a still pose: prev is text, so it does not move).
export function bakePose(text, prev = null, h = 0) {
  const list = posesOf(text), data = new Float32Array(POSE_E * 4 * (prev === null ? 4 : 6)), n = list.length;
  if (prev !== null) {
    const was = posesOf(prev), same = was.length === n;
    list.forEach((p, i) => {
      const w = same ? was[i] : p; // (another skeleton than a step ago: it stands still for that one step)
      data.set([...w.at, 1], (4 * POSE_E + i) * 4);
      data.set(w.turn, (5 * POSE_E + i) * 4);
    });
    data[(2 * POSE_E - 1) * 4] = h > 0 ? 1 / h : 0;
  }
  list.forEach((p, i) => {
    data.set([...p.at, 1], i * 4);
    data.set([...p.rest, 0], (POSE_E + i) * 4);
    data.set(p.turn, (2 * POSE_E + i) * 4);
  });
  const joins = joinsOf(text).filter(([i, j]) => i < n && j < n);
  joins.forEach(([i, j], e) => data.set([i, j, 1, 0], (3 * POSE_E + e) * 4));
  // (the last texel of the first row: how much it stretches space, with a margin; the distance is divided by it)
  const bent = n && list.some((p) => p.rest.some((v, k) => Math.abs(v - p.at[k]) > 1e-6) || Math.abs(p.turn[3]) < 1 - 1e-9);
  data[(POSE_E - 1) * 4] = bent ? Math.max(1.2, stretchOf({ rest: list.map((p) => p.rest), edges: joins }, { at: list.map((p) => p.at), turn: list.map((p) => p.turn) }) * 1.15) : 1;
  return { data, n };
}

// How softly two joins share a place between them (in % of the canvas height, squared): as SOFT in posesolve.js.
const SOFT = '9.0';
// Where a place in the canvas (p, in cells) was before the figure bent: as restOf in posesolve.js.
const restText = (g) => `  let s: f32 = 100.0 / U.grid.y;
  let pp: vec3f = (p3 - vec3f(U.grid * 0.5, 0.0)) * s;
  var sum: vec3f = vec3f(0.0);
  var wsum: f32 = 0.0;
  // by the joins: the nearest place on each, with where it was and its turn in between those of its two ends
  for (var k: i32 = 0; k < ${POSE_E}; k++) {
    let ed: vec4f = ${g}Raw(vec2i(k, 3));
    if (ed.z <= 0.0) { break; }
    let i: i32 = i32(ed.x);
    let j: i32 = i32(ed.y);
    let ai: vec3f = ${g}Raw(vec2i(i, 0)).xyz;
    let ab: vec3f = ${g}Raw(vec2i(j, 0)).xyz - ai;
    let sh: f32 = clamp(dot(pp - ai, ab) / max(dot(ab, ab), 0.000001), 0.0, 1.0);
    let qi: vec4f = ${g}Raw(vec2i(i, 2));
    var qj: vec4f = ${g}Raw(vec2i(j, 2));
    if (dot(qi, qj) < 0.0) { qj = -qj; }
    let q: vec4f = normalize(mix(qi, qj, sh));
    let r: vec3f = mix(${g}Raw(vec2i(i, 1)).xyz, ${g}Raw(vec2i(j, 1)).xyz, sh);
    let e: vec3f = pp - (ai + ab * sh);
    let f: f32 = 1.0 / ((dot(e, e) + ${SOFT}) * (dot(e, e) + ${SOFT}));
    let u: vec3f = -q.xyz;
    let t: vec3f = 2.0 * cross(u, e);
    sum = sum + f * (r + e + q.w * t + cross(u, t));
    wsum = wsum + f;
  }
  // (a skeleton of one place: by that place)
  let joined: bool = wsum > 0.0;
  for (var i: i32 = 0; i < ${POSE_N}; i++) {
    if (joined) { break; }
    let a: vec4f = ${g}Raw(vec2i(i, 0));
    if (a.w <= 0.0) { break; }
    let r: vec4f = ${g}Raw(vec2i(i, 1));
    let q: vec4f = ${g}Raw(vec2i(i, 2));
    let e: vec3f = pp - a.xyz;
    let f: f32 = 1.0 / ((dot(e, e) + ${SOFT}) * (dot(e, e) + ${SOFT}));
    let u: vec3f = -q.xyz;
    let t: vec3f = 2.0 * cross(u, e);
    sum = sum + f * (r.xyz + e + q.w * t + cross(u, t));
    wsum = wsum + f;
  }
  if (wsum <= 0.0) { return p3; }
  return sum / wsum / s + vec3f(U.grid * 0.5, 0.0);`;

// How fast a place of the bent figure (p3, in cells) moves, in CSS pixels per second: by every join, as restText, the
// place on the straight figure it comes from, put where that join was one step ago (rows 4 and 5); the nearest join the
// most. The same weights as restText, so it is the speed of the figure that is drawn.
const velText = (g) => `  let s: f32 = 100.0 / U.grid.y;
  let pp: vec3f = (p3 - vec3f(U.grid * 0.5, 0.0)) * s;
  var sum: vec3f = vec3f(0.0);
  var wsum: f32 = 0.0;
  for (var k: i32 = 0; k < ${POSE_E}; k++) {
    let ed: vec4f = ${g}Raw(vec2i(k, 3));
    if (ed.z <= 0.0) { break; }
    let i: i32 = i32(ed.x);
    let j: i32 = i32(ed.y);
    let ai: vec3f = ${g}Raw(vec2i(i, 0)).xyz;
    let ab: vec3f = ${g}Raw(vec2i(j, 0)).xyz - ai;
    let sh: f32 = clamp(dot(pp - ai, ab) / max(dot(ab, ab), 0.000001), 0.0, 1.0);
    let qi: vec4f = ${g}Raw(vec2i(i, 2));
    var qj: vec4f = ${g}Raw(vec2i(j, 2));
    if (dot(qi, qj) < 0.0) { qj = -qj; }
    let q: vec4f = normalize(mix(qi, qj, sh));
    let wi: vec4f = ${g}Raw(vec2i(i, 5));
    var wj: vec4f = ${g}Raw(vec2i(j, 5));
    if (dot(wi, wj) < 0.0) { wj = -wj; }
    let w: vec4f = normalize(mix(wi, wj, sh));
    let e: vec3f = pp - (ai + ab * sh);
    let f: f32 = 1.0 / ((dot(e, e) + ${SOFT}) * (dot(e, e) + ${SOFT}));
    let u: vec3f = -q.xyz;
    let t: vec3f = 2.0 * cross(u, e);
    let r: vec3f = e + q.w * t + cross(u, t);
    let t2: vec3f = 2.0 * cross(w.xyz, r);
    let was: vec3f = mix(${g}Raw(vec2i(i, 4)).xyz, ${g}Raw(vec2i(j, 4)).xyz, sh) + r + w.w * t2 + cross(w.xyz, t2);
    sum = sum + f * (pp - was);
    wsum = wsum + f;
  }
  let joined: bool = wsum > 0.0;
  for (var i: i32 = 0; i < ${POSE_N}; i++) {
    if (joined) { break; }
    let a: vec4f = ${g}Raw(vec2i(i, 0));
    if (a.w <= 0.0) { break; }
    let q: vec4f = ${g}Raw(vec2i(i, 2));
    let w: vec4f = ${g}Raw(vec2i(i, 5));
    let e: vec3f = pp - a.xyz;
    let f: f32 = 1.0 / ((dot(e, e) + ${SOFT}) * (dot(e, e) + ${SOFT}));
    let u: vec3f = -q.xyz;
    let t: vec3f = 2.0 * cross(u, e);
    let r: vec3f = e + q.w * t + cross(u, t);
    let t2: vec3f = 2.0 * cross(w.xyz, r);
    sum = sum + f * (pp - (${g}Raw(vec2i(i, 4)).xyz + r + w.w * t2 + cross(w.xyz, t2)));
    wsum = wsum + f;
  }
  if (wsum <= 0.0) { return vec3f(0.0); }
  return sum / wsum / s * U.cell * ${g}Raw(vec2i(${POSE_E - 1}, 1)).x;`;

const FAR = '1000000000.0';
const back = (c) => c.fn('rest', 'vec3f', () => restText(c.posed()), ', p3: vec3f');
const row = (name) => (c) => (!c.wired('volume') ? '  return vec4f(0.0);' : `  return ${c.vol('volume', name)}(${back(c)}(p.xy, p));`);
// (a bend stretches space where two places turn apart: a ray walks that much shorter; bakePose measures it)
const squeeze = (c) => `max(${c.posed()}Raw(vec2i(${POSE_E - 1}, 0)).x, 1.0)`;

export const poseNode = {
  topics: ['3D>volumedeform'], after: ['volumesurface', 'volumetomesh'], added: '2026-12-29', rule: 'verb',
  icon: '<circle cx="12" cy="5" r="2"/><path d="M12 7v6l-4 7M12 13l4 7M12 9l-5 2M12 9l4-3"/>',
  group: 'Volume', title: 'Pose', also: ['Pin', 'Puppet', 'Bend by pins', 'Rubber', 'Rig', 'Posing', 'As rigid as possible', 'ARAP', 'Skeleton'],
  help: 'Bends a solid as rubber by pins: the mode Move of a Model (5 in its workspace) puts it at the end of the Model and fills it. ' +
    'A click puts a pin on the figure; a lime pin is dragged and pulls, a red one holds. A skeleton you never see runs through the middle of every part, ' +
    'so a pull bends the parts between a pin and a hold a little everywhere, and the figure keeps its colours, paint and clay where they were on it.',
  uses: ['a figure made in a Model that waves, bends over or looks round, by dragging a pin on its hand', 'a soft letter that bends towards the pointer while its foot stays put'],
  in: [{ name: 'volume', type: 'volume', help: 'the solid that is bent' }],
  types: { out: 'volume' },
  params: {
    pose: { hidden: true, text: true, asset: true, v: '', help: 'the bent skeleton, a place a line: where it was, where it is and its turn (x y z, x y z, a quaternion), in % of the canvas height from its middle. The mode Move writes it' },
    pins: { hidden: true, text: true, asset: true, v: '', help: 'the pins of the mode Move, a pin a line: where it was on the straight figure (x y z), whether it holds (1) or pulls (0), and where it is now (x y z)' },
    tracks: { hidden: true, text: true, asset: true, v: '', help: 'the recordings of the mode Move (hold R and drag a pin), a pin a line: its number, how long, speed, reverse, offset and smooth, and its places 30 times a second. They play as a loop on the clock' },
    bones: { hidden: true, text: true, asset: true, v: '', help: 'the skeleton the mode Move made from the parts: a place a line ("p x y z"), and the joins between them ("e i j")' },
    ...Object.fromEntries(pinPorts().map((k) => [k, { v: 0, min: -40, max: 40, plain: true, late: true, tab: 'Pins',
      help: `how far pin ${k[3]} (in the order they were put) moves along ${k[4]}, in % of the canvas height, on top of where it is and what it plays. Takes a wire: a Keys, an Oscillator, a Wander or a Pointer drives the pin` }])),
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => (!c.wired('volume') ? `  return vec4f(${FAR});` : `  let v: vec4f = ${c.vol('volume')}(${back(c)}(p.xy, p));\n  let k: f32 = ${squeeze(c)};\n  return vec4f(v.x / k, v.y * k, v.z, v.w);`),
    color: row('color'), density: row('density'), id: row('id'), heat: row('heat'), own: row('own'), ownb: row('ownb'), look: row('look'),
    // How fast the figure moves where it is, by its pins: the speed of the skeleton between one step ago and now (velText),
    // and on top what the solid that is bent says itself (not turned: a solid that moves by itself inside a Pose is rare). A collider, a Point Force, a Smoke 3D and a
    // Fluid 3D take this along (c.moving).
    velocity: (c) => (!c.wired('volume') ? '  return vec4f(0.0);' : `  let own: vec4f = ${c.vol('volume', 'velocity')}(${back(c)}(p.xy, p));
  return vec4f(${c.fn('poseSpeed', 'vec3f', () => velText(c.posed(true)), ', p3: vec3f')}(p.xy, p) + own.xyz, own.w);`),
    carries: true,
  },
};
