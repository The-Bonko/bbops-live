// bbops live — Vary: a slider that is another number in every copy, and the one seed of a project.
//
// A node in a block that a Layout has more than once has a copy for each (layout.js). Vary says by a rule what a slider
// is in each copy. It is kept on the slider it is about, as a Drive is:
//
//   node.vary = { size: { how: 'random', from: 10, to: 40 }, ink: { how: 'order', list: ['#ff5a33', '#deff74'] } }
//
//   how    random: another number between "from" and "to" for every copy, or another one of the list: the list goes round
//          in another order every time, so all of it is used and two copies beside each other are never the same.
//          order: from "from" at the first copy to "to" at the last, or the list one after another
//   list   colours, words or numbers instead of "from" and "to"; a choice, a colour and a text always have one
//   seed   another number, another draw. Two sliders with the same seed go together: what is large in one is large in the other
//
// The number takes the place of the slider's own. Keys, a wire and a Drive on the slider go before it (one that adds is
// added to it), and a value a copy was given by hand ("copies") stays.
//
// The seed of the project is one number for the whole file. It is part of every draw here, and it moves every slider
// that is called "seed", all by the same amount, so two nodes that had the same seed still have the same. 0 leaves
// everything as it is, so a project without one looks as it always did.

import { rnd } from '../core/random.js';

// What a mask is at this moment, from 0 to 1: Vary follows it while it plays (flowing.js).
//   size   how large its mask is: 0.5 as large as the others on average, 0 half of that or less, 1 twice that or more
//   field  how hard the Layout pushes there, 1 where it pushes most
//   age    how far it is on its way through the picture: 0 as it comes in, 1 as it goes out
export const FOLLOWS = ['size', 'field', 'age'];
export const HOWS = ['random', 'order', ...FOLLOWS];
const mixed = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
const inkOf = (v) => (typeof v === 'string' ? [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) : v);
// Can the slider p follow a mask? A word cannot be halfway.
export const canFollow = (p) => !p.choice && (typeof p.v === 'number' || Array.isArray(p.v));
// A slider that follows its mask, for s from 0 to 1: from "from" to "to", or along the whole list (0, 1, 1, 0: up, on, and down again).
export function followed(spec, p, s) {
  const list = Array.isArray(spec.list) && spec.list.length ? spec.list.map(inkOf) : null, k = Math.min(1, Math.max(0, s));
  let v = list ? (list.length < 2 ? list[0] : (() => { const at = k * (list.length - 1), i = Math.min(list.length - 2, Math.floor(at)); return mixed(list[i], list[i + 1], at - i); })()) : mixed(+(spec.from ?? p.min ?? 0), +(spec.to ?? p.max ?? 1), k);
  if (Array.isArray(v)) return v.map((x) => +x.toFixed(4));
  if (p.step) v = (p.min ?? 0) + Math.round((v - (p.min ?? 0)) / p.step) * p.step;
  return Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, +v.toFixed(5)));
}
export const seedOf = (v) => (Number.isFinite(+v) ? Math.min(999999, Math.max(0, Math.round(+v))) : 0);
// For a page that wants another picture every time it opens.
export const anySeed = () => 1 + Math.floor(Math.random() * 999998);

export const varyOf = (node, k) => node?.vary?.[k] || null;
export function setVary(node, k, v) {
  if (v) (node.vary ||= {})[k] = v;
  else if (node.vary) { delete node.vary[k]; if (!Object.keys(node.vary).length) delete node.vary; }
}
const listed = (p) => !!p.choice || typeof p.v !== 'number';
// Can this slider be another one in every copy? What is built into a node, or is no value, cannot.
export const canVary = (p) => !!p && !p.blocks && !(p.file && !(p.outside && /^(image|video)/.test(p.file))) && !p.out && !p.hidden && !(p.lines && !p.dom) && !p.table && !p.states && !p.modes && !(p.code && !p.line) && !(p.fixed && !p.choice) && (typeof p.v === 'number' || !!p.choice || p.text === true || Array.isArray(p.v) && p.v.length === 3);
// The Vary a slider begins with. taken: the seeds that are in use, so it gets one of its own.
export function freshVary(p, value, taken = []) {
  let seed = 1; while (taken.includes(seed)) seed++;
  if (p.choice) return { how: 'random', list: [...p.choice], seed };
  if (Array.isArray(p.v)) return { how: 'random', list: [value, [0.95, 0.35, 0.2], [0.87, 1, 0.46], [0.3, 0.5, 0.95]], seed };
  if (p.file) return { how: 'order', list: value ? [value] : [], seed };
  if (typeof p.v !== 'number') return { how: 'order', list: [String(value ?? ''), 'two', 'three'], seed };
  const [lo, hi] = p.soft || [p.min ?? 0, p.max ?? 1], q = (hi - lo) / 4, tidy = (v) => +Math.min(hi, Math.max(lo, v)).toFixed(3);
  return { how: 'random', from: tidy(Math.min(value, hi - q) - q), to: tidy(Math.max(value, lo + q) + q), seed };
}
export const seedsIn = (graph) => Object.values(graph?.nodes || {}).flatMap((n) => Object.values(n.vary || {}).map((v) => +v.seed || 0));

// The list in the order of round r. Two rounds never meet with the same one.
function bag(r, count, seed, project) {
  const draw = (q) => Array.from({ length: count }, (_, j) => [rnd(q * count + j, seed, project + 5077), j]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const now = draw(r);
  if (count > 2 && draw(r - 1)[count - 1] === now[0]) [now[0], now[1]] = [now[1], now[0]];
  return now;
}
// What a slider is in copy i (counted from 0, and on past n for blocks that flow) of n. p: the slider.
export function variedValue(spec, p, i, n, project = 0) {
  if (FOLLOWS.includes(spec.how)) return canFollow(p) ? followed(spec, p, spec.how === 'age' ? 0 : 0.5) : undefined; // (until the masks are known)
  const seed = Math.round(+spec.seed) || 0, list = Array.isArray(spec.list) && spec.list.length ? spec.list : null;
  if (list || listed(p)) {
    const count = list?.length; if (!count) return undefined;
    const round = Math.floor(i / count), at = i - round * count;
    return list[spec.how === 'order' || count < 3 ? (at + (spec.how === 'order' ? 0 : Math.floor(rnd(0, seed, project + 5077) * count))) % count : bag(round, count, seed, project)[at]];
  }
  const a = +(spec.from ?? p.min ?? 0), b = +(spec.to ?? p.max ?? 1), at = i - Math.floor(i / n) * n;
  let v = a + (b - a) * (spec.how === 'order' ? (n > 1 ? at / (n - 1) : 0) : rnd(i, seed, project + 5077));
  if (p.step) v = (p.min ?? 0) + Math.round((v - (p.min ?? 0)) / p.step) * p.step;
  return Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, +v.toFixed(5)));
}
// All of them for one copy: { slider: value }. params: the sliders of the node.
export function variedIn(node, params, i, n, project = 0) {
  const out = {};
  for (const [k, spec] of Object.entries(node.vary || {})) if (spec && canVary(params[k])) { const v = variedValue(spec, params[k], i, n, project); if (v !== undefined) out[k] = v; }
  return out;
}
// What is wrong with a Vary, in words, or ''.
export function varyWrong(spec, k, p) {
  if (!p) return `"vary" is about "${k}", and there is no such parameter`;
  if (!canVary(p)) return `"vary" is about "${k}", which cannot differ per copy`;
  if (!HOWS.includes(spec?.how)) return `"vary" on "${k}": "how" is ${HOWS.map((h) => `"${h}"`).join(' or ')}, not ${JSON.stringify(spec?.how)}`;
  if (FOLLOWS.includes(spec.how) && !canFollow(p)) return `"vary" on "${k}": a word cannot follow the ${spec.how} of a mask; use "random" or "order"`;
  if (listed(p) && !(Array.isArray(spec.list) && spec.list.length)) return `"vary" on "${k}" needs a "list" of ${p.choice ? 'words from its choice' : Array.isArray(p.v) ? 'colours' : p.file ? 'files or addresses' : 'texts'}`;
  const odd = p.choice && spec.list.find((x) => !p.choice.includes(x));
  if (odd !== undefined && odd !== false && odd !== null) return `"vary" on "${k}": "${odd}" is not one of ${p.choice.join(', ')}`;
  if (!listed(p) && !spec.list && !(Number.isFinite(+spec.from) && Number.isFinite(+spec.to))) return `"vary" on "${k}" needs "from" and "to", or a "list"`;
  return '';
}

// ---------------------------------------------------------------- the seed of the project
const isSeed = (k, p) => /seed$/i.test(k) && typeof p?.v === 'number' && !p.choice;
// A number between 0 and 1 for a project, 0 for none.
const shiftOf = (project) => (project ? rnd(project, 11, 6011) : 0);
// The seed v of a slider p in a project: on by as much as its reach allows, and round at the end of it.
export function movedSeed(v, p, project) {
  const lo = p.min ?? 0, many = Math.floor((p.max ?? 99) - lo) + 1, by = project ? 1 + Math.floor(shiftOf(project) * (many - 1)) : 0;
  if (!by || many < 2) return v;
  const x = +v - lo + by; return lo + x - Math.floor(x / many) * many;
}
// The graph with every seed moved, and which numbers those are: seeds, for a slider that is moved while it runs.
export function withSeed(graph, paramsOf) {
  const project = seedOf(graph?.seed); if (!project) return graph;
  const nodes = { ...graph.nodes }, seeds = {};
  for (const [id, n] of Object.entries(nodes)) for (const [k, p] of Object.entries(paramsOf(n))) {
    if (!isSeed(k, p)) continue;
    seeds[`${id}_${k}`] = { min: p.min, max: p.max };
    nodes[id] = { ...nodes[id], params: { ...nodes[id].params, [k]: movedSeed(n.params?.[k] ?? p.v, p, project) } };
  }
  return { ...graph, nodes, seeds };
}
export const spreadSeeds = (feature, params) => Object.fromEntries(Object.entries(params).map(([k, v]) => [k, feature.seeds[k] ? movedSeed(v, feature.seeds[k], feature.seed) : v]));
