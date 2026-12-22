// bbops live — editing a Blend Space (blendspace.js): what the plane in the studio does to a graph.
//
// A point is a look that was kept: its place on the plane, a state with its name in every node whose "state" hangs on
// this Blend Space, and a value for each of its own numbers. The functions here keep those three together. They only
// change the graph; nothing in here knows about a page. at: { g, library, locked }, as in edit.js.

import { PORT } from './types.js';
import { defOf } from './subnet.js';
import { MOST_STATES, STATE, canState, differing, differs } from './states.js';
import { DEFAULT_POINTS, MOST_NUMBERS, MOST_POINTS, cleanName, matchStates, pointsOf, readNumbers, writeNumbers, writePoints } from './blendspace.js';

const nodeOf = (at, id) => at.g.nodes[id];
export const spacePoints = (n) => pointsOf(n.params?.points ?? DEFAULT_POINTS);
const numbers = (n, count) => readNumbers(n.params?.numbers, count);
const keepNumbers = (n, list) => { if (list.length) n.params.numbers = writeNumbers(list); else delete n.params.numbers; };
const key = (s) => String(s).trim().toLowerCase();
export const wireOf = (at, id) => at.g.wires.find((w) => w.to[0] === id && w.to[1] === PORT + STATE && at.g.nodes[w.from[0]]?.type === 'blendspace' && w.from[1] === STATE && !w.mute);
// The Blend Space that mixes the states of this node, by its id, or null.
export const spaceFor = (at, id) => (at.g.nodes[id]?.states ? wireOf(at, id)?.from[0] ?? null : null);
// The nodes it mixes, and the Scenes on it.
export const mixedBy = (at, id) => at.g.wires.filter((w) => w.from[0] === id && w.from[1] === STATE && w.to[1] === PORT + STATE && nodeOf(at, w.to[0])?.states).map((w) => w.to[0]);
export const scenesOn = (at, id) => at.g.wires.some((w) => w.from[0] === id && w.from[1] === STATE && nodeOf(at, w.to[0])?.type === 'scenes');
// The Pointer that moves it: what comes into "pos", also through a Follow or another node in between. Or null.
export function pointerOf(at, id) {
  const into = (k, port) => at.g.wires.find((w) => w.to[0] === k && (!port || w.to[1] === port) && !w.mute);
  for (let w = into(id, 'pos'), n = 0; w && n < 12; w = into(w.from[0]), n++) if (nodeOf(at, w.from[0])?.type === 'pointer') return w.from[0];
  return null;
}
// Can this node still be put on it?
export const canMix = (at, id, other) => { const d = other !== id && nodeOf(at, other) && defOf(nodeOf(at, other), at.library); return !!d && !['subin', 'subout', 'blendspace', 'scenes'].includes(nodeOf(at, other).type) && canState(d).length > 0 && !mixedBy(at, id).includes(other); };
export const stateAt = (n, points, i) => matchStates(n.states.map((s) => s.name), points.map((p) => p.name)).indexOf(i);

// A colour is three numbers or "#rrggbb"; both mix, and stay what they are.
const rgb = (v) => (typeof v === 'string' ? [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) : v);
const like = (v, was) => (typeof was === 'string' ? '#' + v.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('') : v);
const tidy = (v) => (Array.isArray(v) ? v.map(tidy) : typeof v === 'number' ? +v.toPrecision(6) : v);
// What a slider of a node is with these weights: of the states that have a point, as the kernel mixes them.
export function mixedValue(n, k, points, weights) {
  if (!differs(n, k)) return undefined;
  const of = matchStates(n.states.map((s) => s.name), points.map((p) => p.name)), list = n.states.map((s) => rgb(s.params[k]));
  let all = 0, sum = Array.isArray(list[0]) ? [0, 0, 0] : 0;
  of.forEach((j, i) => { const w = j >= 0 ? weights[j] || 0 : 0; if (!(w > 0)) return; all += w; sum = Array.isArray(sum) ? sum.map((x, c) => x + list[i][c] * w) : sum + list[i] * w; });
  if (!(all > 1e-6)) return n.states[0].params[k];
  return like(tidy(Array.isArray(sum) ? sum.map((x) => x / all) : sum / all), n.states[0].params[k]);
}
const lookNow = (n, points, weights) => Object.fromEntries(differing(n).map((k) => [k, mixedValue(n, k, points, weights)]));

export const freeName = (points, name, but = -1) => {
  const base = cleanName(name) || 'point', taken = (t) => points.some((p, i) => i !== but && key(p.name) === key(t));
  if (!taken(base)) return base;
  let i = 2; while (taken(`${base} ${i}`)) i++; return `${base} ${i}`;
};
const nextLook = (points) => { let i = points.length + 1; while (points.some((p) => key(p.name) === 'look ' + i)) i++; return 'look ' + i; };
// The names of the states follow the points: a node that was matched by its order gets the names themselves.
function named(at, id, points) {
  for (const other of mixedBy(at, id)) { const n = nodeOf(at, other), of = matchStates(n.states.map((s) => s.name), points.map((p) => p.name)); n.states.forEach((s, i) => { if (of[i] >= 0) s.name = points[of[i]].name; }); }
}

// Keep the mix at this place as a new point: in every node on it, and in its own numbers. Gives the number of the point, or null.
export function addPoint(at, id, { x, y, name, weights }) {
  const n = nodeOf(at, id), points = n && spacePoints(n);
  if (at.locked || !points || points.length >= MOST_POINTS) return null;
  named(at, id, points);
  const nodes = mixedBy(at, id).map((o) => nodeOf(at, o)), looks = nodes.map((o) => lookNow(o, points, weights)), own = numbers(n, points.length);
  const p = { name: freeName(points, name || nextLook(points)), x: tidy(x), y: tidy(y) };
  nodes.forEach((o, i) => { if (o.states.length < MOST_STATES) o.states.push({ name: p.name, params: structuredClone(looks[i]) }); delete o.was; });
  for (const q of own) q.values.push(tidy(q.values.reduce((s, v, i) => s + v * (weights[i] || 0), 0)));
  n.params.points = writePoints([...points, p]); n.params.places = 'live';
  keepNumbers(n, own);
  return points.length;
}
// Take a point away, with the states of its name. A wire from its output goes, those of the points after it stay on theirs.
export function removePoint(at, id, i) {
  const n = nodeOf(at, id), points = n && spacePoints(n);
  if (at.locked || !points?.[i] || points.length < 2) return false;
  named(at, id, points);
  for (const other of mixedBy(at, id)) { const o = nodeOf(at, other), s = stateAt(o, points, i); delete o.was; if (s >= 0 && o.states.length > 2) o.states.splice(s, 1); }
  const own = numbers(n, points.length);
  for (const q of own) q.values.splice(i, 1);
  points.splice(i, 1);
  n.params.points = writePoints(points); n.params.places = 'live';
  keepNumbers(n, own);
  outsMove(at, id, 'w', i);
  return true;
}
// One output of a row went: the wires of the ones after it keep what they had.
function outsMove(at, id, letter, gone) {
  const num = (o) => { const m = new RegExp(`^${letter}(\\d)$`).exec(o); return m ? +m[1] : -1; };
  at.g.wires = at.g.wires.filter((w) => !(w.from[0] === id && num(w.from[1]) === gone));
  for (const w of at.g.wires) if (w.from[0] === id && num(w.from[1]) > gone) w.from = [id, letter + (num(w.from[1]) - 1)];
}
// Another name: the states of that name go along, and every wire stays where it is.
export function renamePoint(at, id, i, name) {
  const n = nodeOf(at, id), points = n && spacePoints(n);
  if (at.locked || !points?.[i] || !cleanName(name)) return false;
  named(at, id, points);
  const now = freeName(points, name, i), states = mixedBy(at, id).map((o) => { const q = nodeOf(at, o); return q.states[stateAt(q, points, i)]; });
  if (now === points[i].name) return false;
  for (const s of states) if (s) s.name = now;
  // … and the scene of that name, in a Scenes on it.
  for (const w of at.g.wires) { const s = w.from[0] === id && w.from[1] === STATE && nodeOf(at, w.to[0]); if (s?.type === 'scenes' && s.params?.names) s.params.names = String(s.params.names).split(',').map((t) => (key(t) === key(points[i].name) ? ' ' + now.replace(/,/g, ' ') : t)).join(',').trim(); }
  points[i].name = now;
  n.params.points = writePoints(points);
  return true;
}
// Put a node on it: a state for every point, all as the node stands now, and a wire.
export function mixNode(at, id, other) {
  const n = nodeOf(at, id), o = nodeOf(at, other);
  if (at.locked || !n || !canMix(at, id, other)) return false;
  const points = spacePoints(n);
  if (points.length < 2) return false;
  if (!(o.states?.length > 1)) { o.states = points.map((p) => ({ name: p.name, params: {} })); delete o.was; (o.params ||= {})[STATE] = 0; }
  at.g.wires = at.g.wires.filter((w) => !(w.to[0] === other && w.to[1] === PORT + STATE));
  at.g.wires.push({ from: [id, STATE], to: [other, PORT + STATE] });
  if (!o.ports?.includes(STATE)) (o.ports ||= []).push(STATE);
  named(at, id, points);
  return true;
}
// … and take it off again. It stays as it is at the point you are on.
export function unmixNode(at, id, other, weights) {
  const o = nodeOf(at, other);
  if (at.locked || !mixedBy(at, id).includes(other)) return false;
  Object.assign(o.params ||= {}, structuredClone(lookNow(o, spacePoints(nodeOf(at, id)), weights)));
  at.g.wires = at.g.wires.filter((w) => !(w.to[0] === other && w.to[1] === PORT + STATE));
  delete o.states; delete o.was; delete o.params[STATE];
  if (o.ports) { o.ports = o.ports.filter((k) => k !== STATE); if (!o.ports.length) delete o.ports; }
  return true;
}
// Make a slider of such a node one that every point has its own number for, starting from what it is. Says whether anything changed.
export function splitAt(at, id, other, k) {
  const n = nodeOf(at, id), o = nodeOf(at, other), d = o && defOf(o, at.library);
  if (at.locked || !n || !o?.states || !canState(d).includes(k)) return false;
  const points = spacePoints(n);
  named(at, id, points);
  let any = false;
  if (!differs(o, k)) { const v = o.params?.[k] ?? d.params[k].v; for (const s of o.states) s.params[k] = structuredClone(v); any = true; }
  if (o.was) delete o.was[k];
  return any;
}
// The state of a point in such a node, made when it is not there yet (it then starts as the first one). Gives its place, or -1.
export function stateFor(at, id, other, i) {
  const o = nodeOf(at, other), points = spacePoints(nodeOf(at, id));
  if (!o?.states || !points[i]) return -1;
  const s = stateAt(o, points, i);
  if (s >= 0 || at.locked || o.states.length >= MOST_STATES) return s;
  o.states.push({ name: points[i].name, params: structuredClone(o.states[0].params) });
  return o.states.length - 1;
}

// ------------------------------------------------------------------ its own numbers
export function addNumber(at, id, name = 'number') { // (a second one is "number b": digits at the end would read as a value)
  const n = nodeOf(at, id), count = n && spacePoints(n).length, own = n && numbers(n, count);
  if (at.locked || !n || own.length >= MOST_NUMBERS) return false;
  const now = ['', ' b', ' c', ' d', ' e'].map((s) => name + s).find((t) => !own.some((q) => key(q.name) === key(t)));
  n.params.numbers = writeNumbers([...own, { name: now, values: Array(count).fill(0) }]); n.params.places = 'live';
  return true;
}
export function removeNumber(at, id, j) {
  const n = nodeOf(at, id), own = n && numbers(n, spacePoints(n).length);
  if (at.locked || !own?.[j]) return false;
  own.splice(j, 1); keepNumbers(n, own); outsMove(at, id, 'n', j);
  return true;
}
// A name that ends in digits would read as one more value, so it takes none at its end.
export function renameNumber(at, id, j, name) {
  const n = nodeOf(at, id), own = n && numbers(n, spacePoints(n).length), now = cleanName(name).replace(/[\s\d.,-]+$/, '');
  if (at.locked || !own?.[j] || !now || own.some((q, i) => i !== j && q.name === now)) return false;
  own[j].name = now; keepNumbers(n, own);
  return true;
}
export function setNumber(at, id, j, i, v) {
  const n = nodeOf(at, id), own = n && numbers(n, spacePoints(n).length);
  if (at.locked || !own?.[j] || !(i in own[j].values)) return false;
  own[j].values[i] = v; keepNumbers(n, own);
  return true;
}

// ------------------------------------------------------------------ where they stand
const near = (v) => Math.min(1, Math.max(0, +v.toFixed(4)));
const ring = (n, r, turn = 0) => Array.from({ length: Math.max(0, n) }, (_, i) => { const a = -Math.PI / 2 + turn + (i * 2 * Math.PI) / n; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; });
export const ARRANGE = {
  Cross: (n) => [[0.5, 0.5], ...ring(n - 1, 0.5)],
  Corners: (n) => [[0.5, 0.5], ...ring(n - 1, Math.SQRT1_2, Math.PI / 4)],
  Ring: (n) => ring(n, 0.46),
  Line: (n) => Array.from({ length: n }, (_, i) => [n < 2 ? 0.5 : i / (n - 1), 0.5]),
  Grid: (n) => { const c = Math.ceil(Math.sqrt(n)), r = Math.ceil(n / c); return Array.from({ length: n }, (_, i) => [c < 2 ? 0.5 : (i % c) / (c - 1), r < 2 ? 0.5 : Math.floor(i / c) / (r - 1)]); },
};
// The same points in another order on the plane. How far one reaches follows from its neighbours again.
export const arranged = (points, how) => { const to = ARRANGE[how](points.length); return points.map(({ reach, ...p }, i) => ({ ...p, x: near(to[i][0]), y: near(to[i][1]) })); };
