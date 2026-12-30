// bbops live — the gestures of the suite of a Model as sentences, for an agent (tools/agent.mjs --do) and for the studio
// (the steps an agent makes show in the strip). Every sentence does what the hand does in the workspace (modelspace.js),
// with the same texts on the same nodes: a pin placed by "pin m at hand" is the pin a press on the hand places.
//
//   pin <model> at <part>                    a pin in the middle of that part (a Pose at the end of the Model, once)
//   hold <model> <part>                      the pin at that part holds (a pin there first, when there is none)
//   record <model> <part> "t,x,y,z …"        a recording of that pin: seconds from its start, and how far it is from
//                                            where it stands (in the units of the Model), played as a loop
//   behave <model> <part> <kind>             a behaviour on that pin (breathe, sway, nod, bounce, follow …)
//   paint <part> spot|stripe <#rgb> <r> "x,y,z …" [matte|gloss|metal|glass|glow]   dabs on the part where its surface is
//                                            nearest those places, of that colour, and of that material when one is named
//   material <part> matte|gloss|metal|glass|glow
//   add ball|box on <part> <n>% up r=<n>     a part on the front of that part, n % up from its bottom
//   blend <part> <n>                         how softly the part joins (in the units of the Model)
//
// Places are as a Shape 3D has them (x, y, z of its sliders). Pure: no window, no document.

import { partsOf, placeParams, sdf, normal, unturned, cm, unitsToPx } from './modelparts.js';
import { skeletonOf } from './modelpose.js';
import { pinsOf, pinsText, bonesOf, bonesText, poseFor, poseText, tracksOf, tracksText, RATE, PIN_PORTS } from '../runtime/src/graph/pose.js';
import { poseOf, addPose, addPart } from '../runtime/src/graph/model.js';
import { addBehaviour, CHIP_KINDS } from '../runtime/src/graph/behave.js';
import { dabLine, PAINT_N, PAINT_MATS, GLOW_MAT } from '../runtime/src/graph/partpaint.js';
import { defOf } from '../runtime/src/graph/subnet.js';
import { newId } from '../runtime/src/graph/edit.js';

// The materials of the part card (the same five buttons).
export const MATERIALS = [['matte', 'Matte', { material: 'clay', glow: 0 }], ['gloss', 'Gloss', { material: 'soft plastic', glow: 0 }], ['metal', 'Metal', { material: 'chrome', glow: 0 }], ['glass', 'Glass', { material: 'glass', glow: 0 }], ['glow', 'Glow', { material: 'none', glow: 2 }]];
export const SENTENCES = ['pin', 'hold', 'record', 'behave', 'paint', 'material', 'add', 'blend'];

const WIDE = 16 / 9;
const whOf = (model) => (model?.space === 'cm' ? 1 : WIDE), hpxOf = (model) => (model?.space === 'cm' ? 100 : 1080);
const r3 = (v) => Math.round(v * 1000) / 1000;
const fail = (why) => { throw Object.assign(new Error(why), { asked: true }); };
const placeOf = ([x, y, z], wh) => [(x - 50) * wh, y - 50, z];
const fromHex = (s) => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(s); if (!m) fail(`"${s}" is no colour: #rrggbb, such as #d4f25a`); const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]; return [0, 2, 4].map((i) => r3(parseInt(h.slice(i, i + 2), 16) / 255)); };

// The parts of the Model whose inside `at` is (levelOf: { g, library, owner }).
// (at.def and at.wh: the studio's own, where it gives them: its canvas need not be 16 by 9)
const partsHere = (at) => partsOf(at.g, at.def || ((n) => defOf(n, at.library)), at.wh ?? whOf(at.owner));
// A part by its id or its name, the whole word first, then a part of it ("hand" finds "left hand" when it is the only one).
export function partNamed(at, name) {
  const ps = partsHere(at).filter((p) => !p.model), w = String(name).toLowerCase();
  const exact = ps.filter((p) => p.id.toLowerCase() === w || (p.title || '').toLowerCase() === w);
  if (exact.length) return exact[0];
  const some = ps.filter((p) => p.id.toLowerCase().includes(w) || (p.title || '').toLowerCase().includes(w));
  if (some.length === 1) return some[0];
  fail(some.length ? `"${name}" is more than one part: ${some.map((p) => p.title || p.id).join(', ')}` : `no part "${name}" in this Model (${ps.map((p) => p.title ? `${p.id} "${p.title}"` : p.id).join(', ')})`);
}
// A place on the surface of a part, nearest to Q (a few steps against the field).
function onSurface(p, Q) {
  let q = Q.slice();
  for (let i = 0; i < 8; i++) { const d = sdf(p, q), N = normal(p, q); if (Math.abs(d) < 1e-3) break; q = q.map((v, k) => v - N[k] * d); }
  return q;
}

// --------------------------------------------------------------------------------------------------- the pins
function poseHere(at, make) {
  let id = poseOf(at.g);
  if (!id && make) id = addPose(at.g, { newId });
  if (!id) return null;
  const n = at.g.nodes[id], params = (n.params ||= {});
  const sk = bonesOf(params.bones) || skeletonOf(partsHere(at));
  if (!params.bones && sk.rest.length) params.bones = bonesText(sk);
  return { id, n, params, sk, pins: pinsOf(params.pins) };
}
const write = (st, pins) => { st.params.pins = pinsText(pins); st.params.pose = poseText(st.sk.rest, poseFor(st.sk, pins), st.sk.edges); st.pins = pins; };
// The pin nearest the middle of a part (within its size), or -1.
function pinOf(st, p) {
  let best = -1, bd = Math.max(...p.h) * 1.2;
  st.pins.forEach((q, i) => { const d = Math.hypot(...q.rest.map((v, k) => v - p.P[k])); if (d < bd) { bd = d; best = i; } });
  return best;
}
export function pinAt(at, part) {
  const p = partNamed(at, part), st = poseHere(at, true);
  if (!st) fail('this Model takes no Pose (it has no end to put one on)');
  if (!st.sk.rest.length) fail('nothing here to bend: a Model of parts bends');
  const had = pinOf(st, p);
  if (had >= 0) return { pin: had, text: `pin ${had + 1} is at ${p.title || p.id} already` };
  if (st.pins.length >= PIN_PORTS * 4) fail('this Model has as many pins as it takes');
  const place = p.P.map(r3);
  write(st, [...st.pins, { rest: place, red: false, at: place.slice() }]);
  return { pin: st.pins.length - 1, text: `pin ${st.pins.length} at ${p.title || p.id}: it pulls (drag it, record it, or give it a behaviour)` };
}
export function holdAt(at, part) {
  const p = partNamed(at, part);
  let st = poseHere(at, false), i = st ? pinOf(st, p) : -1, placed = '';
  if (i < 0) { i = pinAt(at, part).pin; st = poseHere(at, false); placed = 'a pin, and '; }
  const pins = st.pins.map((q, k) => (k === i ? { ...q, red: true } : q));
  write(st, pins);
  return { pin: i, text: `${placed}pin ${i + 1} at ${p.title || p.id} holds${pins.every((q) => q.red) ? ' (every pin holds now: set one to pull, or nothing bends)' : ''}` };
}
// "t,x,y,z t,x,y,z …": seconds, and how far the pin is from where it stands; as a recording RATE times a second.
export function recordAt(at, part, text) {
  const p = partNamed(at, part);
  const keys = String(text).trim().split(/\s+/).map((q) => q.split(',').map(Number));
  if (keys.length < 2 || keys.some((k) => k.length !== 4 || k.some((v) => !Number.isFinite(v)))) fail('the moments are "t,x,y,z t,x,y,z …", two or more, such as "0,0,0,0 0.5,0,4,0 1,0,0,0"');
  keys.sort((a, b) => a[0] - b[0]);
  const seconds = keys.at(-1)[0] - keys[0][0];
  if (!(seconds > 0)) fail('the last moment comes after the first');
  let st = poseHere(at, false), i = st ? pinOf(st, p) : -1;
  if (i < 0) { i = pinAt(at, part).pin; st = poseHere(at, false); }
  if (st.pins[i].red) fail(`pin ${i + 1} at ${p.title || p.id} holds: a pin that holds plays no recording (hold it no more first)`);
  const base = st.pins[i].at, n = Math.max(2, Math.round(seconds * RATE) + 1), out = [];
  for (let s = 0; s < n; s++) {
    const t = keys[0][0] + (s / (n - 1)) * seconds; let k = 0; while (k < keys.length - 2 && keys[k + 1][0] < t) k++;
    const a = keys[k], b = keys[k + 1], u = Math.min(1, Math.max(0, (t - a[0]) / Math.max(b[0] - a[0], 1e-6)));
    out.push(base.map((v, c) => v + a[c + 1] + (b[c + 1] - a[c + 1]) * u));
  }
  const list = tracksOf(st.params.tracks).filter((r) => r.pin !== i);
  list.push({ pin: i, seconds, speed: 1, reverse: false, offset: 0, smooth: 0, at: out });
  st.params.tracks = tracksText(list);
  return { pin: i, text: `pin ${i + 1} at ${p.title || p.id}: a recording of ${r3(seconds)} s, as a loop` };
}
export function behaveAt(at, part, kind) {
  if (!CHIP_KINDS.includes(kind)) fail(`no behaviour "${kind}" (${CHIP_KINDS.join(', ')})`);
  const p = partNamed(at, part);
  let st = poseHere(at, false), i = st ? pinOf(st, p) : -1;
  if (i < 0) { i = pinAt(at, part).pin; st = poseHere(at, false); }
  if (i >= PIN_PORTS) fail(`pin ${i + 1}: only the first ${PIN_PORTS} pins take a behaviour`);
  const id = addBehaviour(at, st.id, i, kind);
  if (!id) fail(`pin ${i + 1} takes no ${kind} here`);
  return { pin: i, text: `pin ${i + 1} at ${p.title || p.id}: ${kind} (its strength is the knob ${kind}${i + 1} of the Model)` };
}

// --------------------------------------------------------------------------------------------------- the surface
export function paintOn(at, part, kind, colour, r, text, material = '') {
  if (!['spot', 'stripe'].includes(kind)) fail(`a brush is spot or stripe, not "${kind}"`);
  const mat = material ? PAINT_MATS.findIndex((m) => m[0] === material) + 1 : 0;
  if (material && !mat) fail(`paint carries ${PAINT_MATS.map((m) => m[0]).join(', ')}, not "${material}"`);
  const p = partNamed(at, part), rgb = fromHex(colour), wh = whOf(at.owner);
  if (!(+r > 0)) fail('the size of the brush is a number above 0 (in the units of the Model)');
  const places = String(text).trim().split(/\s+/).map((q) => q.split(',').map(Number));
  if (!places.length || places.some((q) => q.length !== 3 || q.some((v) => !Number.isFinite(v)))) fail('the places are "x,y,z x,y,z …", as a Shape 3D has them');
  const meanH = Math.max((p.h[0] + p.h[1] + p.h[2]) / 3, 1e-4), own = (Q) => unturned(Q.map((v, k) => v - p.P[k]), p.turn).map((v, k) => v / Math.max(p.h[k], 1e-4));
  const n = at.g.nodes[p.own], lines = String(n.params?.paint ?? '').split('\n').filter(Boolean);
  let last = null, dabs = 0;
  for (const q of places) {
    const Q = onSurface(p, placeOf(q, wh));
    // (a stripe: the dabs in between too, as the hand drags it)
    const steps = last && kind === 'stripe' ? Math.max(1, Math.min(24, Math.ceil(Math.hypot(...Q.map((v, k) => v - last[k])) / (+r * 0.45)))) : 1;
    for (let s = 1; s <= steps; s++) {
      const R = last && steps > 1 ? onSurface(p, last.map((v, k) => v + (Q[k] - v) * (s / steps))) : Q;
      lines.push(dabLine({ at: own(R), r: +r / meanH, rgb, soft: 0.2, mat })); dabs++;
    }
    last = Q;
  }
  if (lines.length > PAINT_N) lines.splice(0, lines.length - PAINT_N);
  (n.params ||= {}).paint = lines.join('\n');
  if (mat) n.params.paintmat = 'on'; // (the third row of its grid: partpaint.js)
  if (mat === GLOW_MAT) n.params.paintglow = 'on'; // (and its light: the row heat reads the dabs)
  return { text: `paint ${p.title || p.id}: ${dabs} ${dabs === 1 ? 'dab' : 'dabs'} of ${colour}${mat ? ` ${material}` : ''}, ${cm(+r)} across` };
}
// Clay that has a colour and a material (B on bbops.live, 30 Dec: metal balls on clay): an "add" stroke of the Sculpt
// paints the parts under it as well, with dabs a little larger than the brush, so the clay that grows there takes that
// paint (the colour and the look of a Sculpt come from the volume that goes in, at that place). places: [x, y, z] as a
// Shape 3D has them; radius in the units of the Model. Gives the ids of the parts it painted.
export function clayTint(at, places, radius, rgb, mat = 0) {
  const ps = partsHere(at).filter((p) => !p.model && !p.cuts), wh = at.wh ?? whOf(at.owner), touched = new Set();
  if (!ps.length || !(radius > 0)) return [];
  let last = null;
  for (const q of places) {
    const Q = placeOf(q, wh);
    if (last && Math.hypot(...Q.map((v, k) => v - last[k])) < radius * 0.7) continue;
    last = Q;
    const p = ps.reduce((a, b) => (sdf(b, Q) < sdf(a, Q) ? b : a)), n = at.g.nodes[p.own];
    if (!n) continue;
    const meanH = Math.max((p.h[0] + p.h[1] + p.h[2]) / 3, 1e-4), u = unturned(Q.map((v, k) => v - p.P[k]), p.turn).map((v, k) => v / Math.max(p.h[k], 1e-4));
    const lines = String(n.params?.paint ?? '').split('\n').filter(Boolean);
    lines.push(dabLine({ at: u, r: (radius * 1.5) / meanH, rgb, soft: 0.35, mat }));
    if (lines.length > PAINT_N) lines.splice(0, lines.length - PAINT_N);
    (n.params ||= {}).paint = lines.join('\n');
    if (mat) n.params.paintmat = 'on';
    if (mat === GLOW_MAT) n.params.paintglow = 'on';
    touched.add(p.own);
  }
  return [...touched];
}
export function materialOf(at, part, name) {
  const m = MATERIALS.find((x) => x[0] === name);
  if (!m) fail(`no material "${name}" (${MATERIALS.map((x) => x[0]).join(', ')})`);
  const p = partNamed(at, part);
  if (p.cuts) fail(`${p.title || p.id} cuts: a cutter has no material (its wall has)`);
  Object.assign(at.g.nodes[p.own].params ||= {}, m[2]);
  return { text: `${p.title || p.id} is ${m[1].toLowerCase()} now` };
}
// A ball or a box on the front of a part, n % up from its bottom, of radius r.
export function addOn(at, shape, part, up, r) {
  if (!['ball', 'box'].includes(shape)) fail(`add a ball or a box, not "${shape}"`);
  if (!(+r > 0)) fail('r is the radius: a number above 0');
  const p = partNamed(at, part), wh = whOf(at.owner);
  // (world y points down: the bottom is the largest y)
  const y = p.P[1] + p.h[1] - (Math.min(Math.max(+up, 0), 100) / 100) * 2 * p.h[1];
  const Q = onSurface(p, [p.P[0], y, p.P[2] + p.h[2] * 2]), N = normal(p, Q), P = Q.map((v, k) => v + N[k] * +r * 0.5);
  const to = placeParams(P, wh), d = +(2 * +r).toFixed(2);
  const params = { shape: shape === 'ball' ? 'sphere' : 'box', x: r3(to.x), y: r3(to.y), z: r3(to.z), width: d, height: d, depth: d, ...(Array.isArray(p.param('colour')) ? { colour: p.param('colour').slice() } : null) };
  const got = addPart(at.g, (n) => defOf(n, at.library), { type: 'shape3d', params }, { op: 'union', blend: unitsToPx(+r * 0.25, hpxOf(at.owner)), near: p.of, newId: (g) => { let k = 1; while (g.nodes[shape + k]) k++; return shape + k; } });
  if (!got) fail('every input of its Volume Combine is taken');
  return { id: got.id, text: `${got.id}: a ${shape} ${cm(d)} across on the front of ${p.title || p.id}, ${+up}% up` };
}
export function blendOf(at, part, v) {
  const p = partNamed(at, part);
  if (!p.of || p.input == null) fail(`${p.title || p.id} is the first shape: it joins nothing (blend the parts on it)`);
  if (!(+v >= 0)) fail('the blend is a number of 0 or more');
  (at.g.nodes[p.of].params ||= {})[`blend${p.input}`] = +unitsToPx(+v, hpxOf(at.owner)).toFixed(3);
  return { text: `${p.title || p.id} joins with a blend of ${cm(+v)}` };
}

// One sentence: [model or null, the words]. `levelFor(model)` gives the inside of a Model (levelOf), or why not.
export function saySentence(line, levelFor) {
  let m;
  const at = (id) => { const l = levelFor(id); if (typeof l === 'string') fail(l); return l; };
  if ((m = /^pin\s+([\w/-]+)\s+at\s+(.+)$/.exec(line))) return pinAt(at(m[1]), m[2].trim());
  if ((m = /^hold\s+([\w/-]+)\s+(.+)$/.exec(line))) return holdAt(at(m[1]), m[2].trim());
  if ((m = /^record\s+([\w/-]+)\s+(.+?)\s+"([^"]*)"$/.exec(line))) return recordAt(at(m[1]), m[2].trim(), m[3]);
  if ((m = /^behave\s+([\w/-]+)\s+(.+)\s+(\w+)$/.exec(line))) return behaveAt(at(m[1]), m[2].trim(), m[3]);
  // (the part is a path into its Model, "m/arm", or a part of the one Model of the graph)
  if ((m = /^paint\s+([\w/-]+)\s+(\w+)\s+(\S+)\s+([\d.]+)\s+"([^"]*)"(?:\s+(\w+))?$/i.exec(line))) { const [g, p] = split(m[1]); return paintOn(at(g), p, m[2], m[3], +m[4], m[5], m[6] || ''); }
  if ((m = /^material\s+([\w/-]+)\s+(\w+)$/.exec(line))) { const [g, p] = split(m[1]); return materialOf(at(g), p, m[2]); }
  if ((m = /^add\s+(ball|box)\s+on\s+([\w/-]+)\s+([\d.]+)%\s+up\s+r=([\d.]+)$/.exec(line))) { const [g, p] = split(m[2]); return addOn(at(g), m[1], p, +m[3], +m[4]); }
  if ((m = /^blend\s+([\w/-]+)\s+([\d.]+)$/.exec(line))) { const [g, p] = split(m[1]); return blendOf(at(g), p, +m[2]); }
  return null;
}
const split = (path) => { const i = path.lastIndexOf('/'); return i < 0 ? [null, path] : [path.slice(0, i), path.slice(i + 1)]; };
export const SENTENCE = /^(pin|hold|record|behave|paint|material|add\s+(ball|box)\s+on|blend)\s/;
export { fromHex as colourOf };
