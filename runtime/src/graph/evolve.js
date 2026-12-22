// bbops live — Evolve: twelve variants of a node on a contact sheet, and the next sheet bred from the ones you pick.
//
// Pure code, no picture and no page. The studio (studio/evolve.js) draws the sheet and renders the small pictures.
//
// A genome is the values of the sliders of one node that can change:  { width: 40, ink: [1, 0.3, 0.2], mode: 'soft' }.
// A sheet is made from its parents (the genome you stand at now, or the ones you picked), a seed and a few settings.
// The same parents with the same seed always give the same twelve, so a sheet can be made again, and "back" is only
// a step back along the list of rounds.
//
//   const list = genes(def, node, graph, id)            the sliders that can change, with their range
//   const sheet = breed({ genes: list, parents: [genome], locks, seed, round, draw, strength })     12 variants
//
// What a variant is: { values: genome, from: [indexes of its parents], moved: [the sliders that differ from its first parent] }.
//
// A slider that is locked keeps the value of the first parent in every variant. A slider that moves by a Drive, keys or a
// wire is not a gene: it would be overruled while it plays. Neither are the sliders that differ between the states of the
// node, nor text, files and tables: this is for the sliders you drag.

import { rnd } from '../core/random.js';
import { canVary } from './vary.js';
import { PORT } from './types.js';
import { defOf, insideOf } from './subnet.js';

export const COUNT = 12;
export const STRENGTH = { small: 0.15, medium: 0.35, wild: 0.7 }; // how far a slider travels, as a part of its range

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const tidy = (v) => +v.toFixed(5);
const same = (a, b) => (Array.isArray(a) ? a.length === b?.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6) : typeof a === 'number' ? Math.abs(a - b) < 1e-9 : a === b);
export const equal = same;
export const copyOf = (v) => (Array.isArray(v) ? [...v] : v);

// A number from a text, so that a node has its own sequence of draws.
export function hashOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// The sliders of a node that can change. graph: the graph of the level the node is on (to see what moves them).
export function genes(def, node, graph = null, id = '', library = null) {
  if (!def || def.sink || !node) return [];
  const moved = new Set(Object.keys(node.states?.[0]?.params || {}));
  const wired = new Set((graph?.wires || []).filter((w) => w.to[0] === id && String(w.to[1]).startsWith(PORT)).map((w) => String(w.to[1]).slice(PORT.length)));
  const out = [];
  for (const [k, p] of Object.entries(def.params || {})) {
    if (!canVary(p) || p.states || p.text === true || k === 'state' || p.keep || p.hidden) continue;
    if (moved.has(k) || wired.has(k) || node.drives?.[k] || node.keys?.[k] || node.vary?.[k]) continue;
    const v = node.params?.[k] ?? p.v;
    if (p.choice) { if (p.choice.length < 2) continue; out.push({ k, param: k, p, kind: 'choice', list: p.choice, label: p.label || k }); continue; }
    if (Array.isArray(p.v)) { out.push({ k, param: k, p, kind: 'colour', label: p.label || k }); continue; }
    if (typeof p.v !== 'number') continue;
    // The range that is worth looking at: "soft" when there is one, else the slider's own, else around the value.
    let [lo, hi] = p.soft || [p.min, p.max];
    if (!Number.isFinite(lo)) lo = Number.isFinite(hi) ? hi - Math.max(1, Math.abs(+v || 1)) * 2 : Math.min(0, v) - Math.max(1, Math.abs(v));
    if (!Number.isFinite(hi)) hi = lo + Math.max(1, Math.abs(+v || 1)) * 2;
    if (!(hi > lo)) continue;
    out.push({ k, param: k, p, kind: 'number', lo, hi, min: p.min, max: p.max, step: p.step || 0, whole: p.step >= 1 || p.int === true, label: p.label || k, v });
  }
  // A Subnet also has the sliders of the nodes inside it that it does not show as knobs: "n3/width" is the width of n3 inside.
  if (node.type === 'subnet' && library) out.push(...insideGenes(node, library, []));
  return out;
}

const MOST_INSIDE = 60;
function insideGenes(node, library, ids) {
  const g = insideOf(node, library), shown = new Set((node.refs || []).map((r) => r.node + '/' + r.param)), out = [];
  for (const [iid, inner] of Object.entries(g?.nodes || {})) {
    if (inner.type === 'subin' || inner.type === 'subout' || inner.bypass) continue;
    const here = [...ids, iid], d = defOf(inner, library);
    if (!d) continue;
    const host = (n) => here.reduce((x, id) => (x ? insideOf(x, library)?.nodes?.[id] : null), n);
    for (const q of genes(d, inner, g, iid, null)) {
      if (!ids.length && shown.has(iid + '/' + q.param)) continue; // already one of its sliders
      out.push({ ...q, k: here.join('/') + '/' + q.param, host, label: (inner.title || d.title) + ': ' + q.label });
    }
    if (inner.type === 'subnet') out.push(...insideGenes(inner, library, here));
  }
  return out.slice(0, MOST_INSIDE);
}

// The node that holds the value of a gene: the node itself, or a node inside it. Null when it is gone.
export const hostOf = (gene, node) => (gene.host ? gene.host(node) : node);
// The values of the sliders of a node now.
export const readGenome = (list, node) => Object.fromEntries(list.map((g) => [g.k, copyOf(hostOf(g, node)?.params?.[g.param || g.k] ?? g.p.v)]));

// A number from 0 to 1 for a slider of a variant: always the same one for the same sheet.
const dice = (seed, round, draw, index, k, salt = 0) => rnd(hashOf(`${k}:${salt}`) ^ (index * 7919 + 13), seed ^ (round * 104729) ^ (draw * 15485863), 8191 + salt);
// A bump around the middle (the mean of three), for a slider that moves a little more often than far.
const bump = (a, b, c) => (a + b + c) / 3 * 2 - 1;

function moveOne(g, value, strength, r) {
  if (g.kind === 'choice') {
    const others = g.list.filter((x) => x !== value);
    return others.length ? others[Math.floor(r(1) * others.length) % others.length] : value;
  }
  if (g.kind === 'colour') return value.map((c, i) => (i === 3 ? c : tidy(clamp(c + bump(r(1 + i), r(5 + i), r(9 + i)) * strength * 1.4, 0, 1))));
  const span = g.hi - g.lo;
  let v = +value + bump(r(1), r(2), r(3)) * strength * span;
  if (r(4) < 0.12 * strength) v = g.lo + r(5) * span; // now and then it lands anywhere in its range
  v = clamp(v, g.min ?? -Infinity, g.max ?? Infinity);
  if (g.whole) v = Math.round(v); else if (g.step) v = (g.min ?? g.lo) + Math.round((v - (g.min ?? g.lo)) / g.step) * g.step;
  return tidy(clamp(v, g.min ?? -Infinity, g.max ?? Infinity));
}

// Twelve variants of the parents.
//   parents   one or more genomes. One: its variants are moved from it. Two or more: every variant mixes two of them
//             (slider by slider, a number now and then halfway) and is moved a little.
//   locks     the sliders (names) that keep the value of the first parent.
//   strength  how far a moved slider travels (STRENGTH).
//   draw      another draw from the same parents (the button "Another 12").
//   round     where on the list of rounds this sheet stands, so that two rounds never draw the same.
export function breed({ genes: list, parents, locks = [], seed = 0, round = 0, draw = 0, strength = STRENGTH.medium, count = COUNT }) {
  const lock = new Set(locks), free = list.filter((g) => !lock.has(g.k)), first = parents[0], out = [];
  const seen = new Set([JSON.stringify(first)]);
  for (let i = 0, tries = 0; out.length < count && tries < count * 20; tries++) {
    const index = tries; // a draw that was the same as another is thrown away and the next one is taken
    const r = (g, salt) => (n) => dice(seed, round, draw, index, g.k, salt * 17 + n);
    const from = [], values = {};
    if (parents.length > 1) {
      const a = Math.floor(dice(seed, round, draw, index, '#a') * parents.length) % parents.length;
      let b = Math.floor(dice(seed, round, draw, index, '#b') * (parents.length - 1)) % (parents.length - 1);
      if (b >= a) b++;
      from.push(a, b);
      for (const g of list) {
        const x = parents[a][g.k], y = parents[b][g.k];
        if (lock.has(g.k)) { values[g.k] = copyOf(first[g.k]); continue; }
        const t = dice(seed, round, draw, index, g.k, 3);
        if (g.kind === 'number' && t < 0.3) { const k = 0.25 + dice(seed, round, draw, index, g.k, 4) * 0.5; values[g.k] = tidy(g.whole ? Math.round(x + (y - x) * k) : x + (y - x) * k); }
        else if (g.kind === 'colour' && t < 0.3) { const k = 0.25 + dice(seed, round, draw, index, g.k, 4) * 0.5; values[g.k] = x.map((c, j) => tidy(c + (y[j] - c) * k)); }
        else values[g.k] = copyOf(t < 0.65 ? x : y);
      }
    } else { from.push(0); for (const g of list) values[g.k] = copyOf(first[g.k]); }
    // Move some of the free sliders: about a third of them, and at least one.
    const lot = parents.length > 1 ? 0.15 : Math.min(0.9, 0.3 + strength * 0.4), still = parents.length > 1 ? 0 : 1;
    const picked = free.filter((g) => dice(seed, round, draw, index, g.k, 5) < lot);
    if (!picked.length && free.length && still) picked.push(free[Math.floor(dice(seed, round, draw, index, '#one') * free.length) % free.length]);
    for (const g of picked) values[g.k] = moveOne(g, values[g.k], parents.length > 1 ? strength * 0.5 : strength, r(g, 6));
    const key = JSON.stringify(values);
    if (seen.has(key)) continue;
    seen.add(key); i++;
    out.push({ values, from, moved: list.filter((g) => !same(values[g.k], first[g.k])).map((g) => g.k) });
  }
  return out;
}

// The values of a variant that differ from a genome (what has to be written to the node).
export const changes = (values, now) => Object.fromEntries(Object.entries(values).filter(([k, v]) => !same(v, now[k])).map(([k, v]) => [k, copyOf(v)]));

// The list of rounds of a node: where you started, and what you picked on the way.
//   rounds[0].parents = [the genome you started from]. A pick makes the next round: its parents are the picks.
export function createLine(start, seed = 0) {
  const rounds = [{ parents: [start], picks: [], draw: 0 }];
  return {
    seed,
    get rounds() { return rounds; },
    get now() { return rounds.at(-1); },
    get number() { return rounds.length - 1; },
    // Another draw from the same parents.
    another() { rounds.at(-1).draw++; rounds.at(-1).picks = []; },
    // Breed on from the variants you picked (genomes).
    next(parents) { if (!parents.length) return false; rounds.at(-1).picks = parents; rounds.push({ parents: parents.map((p) => structuredClone(p)), picks: [], draw: 0 }); return true; },
    // Back to an earlier round (0 is where you started): everything after is forgotten.
    back(to = rounds.length - 2) { if (to < 0 || to >= rounds.length - 1) return false; rounds.length = to + 1; rounds[to].picks = []; return true; },
  };
}
