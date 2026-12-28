// bbops live — a chain: a few nodes with their wires, as the answer to a question, to put into a graph in one go.
//
//   const errors = checkChain(chain, library, selected);   // [] when it can be placed
//   const { ids } = placeChain(at, chain, x, y, sel);      // at: levelOf() of edit.js
//
// A chain is written like a graph, { title, why, nodes, wires }, so a part of a project is one as well. Two ids mean
// something: 'sel' is the node that is selected in the graph (it is not in "nodes"), and a node of type 'output' says
// what the result is; no new Output is made. Placing only adds: what is there stays, and an Output only gets the
// result when nothing is wired to it.
//
// Pure functions, for the studio (Ask in the library), a script or an agent. readAnswer() makes a chain of the plain
// lists a language model gives, and libraryText() is what such a model has to know.

import { arrangeAll, placeNew } from './tidy.js';
import { pasteNodes, connect, showPort, validate } from './edit.js';
import { defOf } from './subnet.js';
import { PORT } from './types.js';

export const SEL = 'sel';
const isOutput = (n) => n?.type === 'output';
const copy = (v) => JSON.parse(JSON.stringify(v));
// Not in an answer: code of its own, what belongs to a page, and what the studio makes itself.
const NOT = ['kernel', 'pointcode', 'modulate', 'conductor', 'subnet', 'pagerole', 'pagein', 'midiin', 'mididevice'], CODE = ['code', 'expr', 'src', 'file'];
export const usable = (type, d) => !!d && !d.hidden && !NOT.includes(type);

// The nodes as they are when you add them by hand: with what a new node starts with, and its version.
export function freshen(chain, library) {
  const c = copy(chain);
  for (const n of Object.values(c.nodes)) { const d = library[n.type]; n.params = { ...(d?.fresh || {}), ...(n.params || {}) }; if (d?.version > 1) n.version ??= d.version; }
  // The one Begin of a chain belongs to the one End.
  const of = (k) => Object.entries(c.nodes).filter(([, n]) => library[n.type]?.[k]).map(([id]) => id), [begins, ends] = [of('begin'), of('end')];
  if (begins.length === 1 && ends.length === 1) c.nodes[begins[0]].block ??= ends[0];
  return c;
}

// What is wrong with a chain, in words: [] when it can be placed. selected: the node behind 'sel'. strict, for
// what a model gives: only nodes it may use, and a slider that does not exist is an error, where validate() skips it.
export function checkChain(chain, library, selected = null, strict = false) {
  const wrong = [], nodes = { ...chain.nodes };
  if (!Object.values(nodes).some((n) => !isOutput(n))) return ['the chain has no nodes'];
  for (const [id, n] of Object.entries(nodes)) {
    const d = library[n.type];
    if (!d || strict && !usable(n.type, d)) { wrong.push(`${id}: "${n.type}" cannot be used`); continue; }
    if (strict) for (const k of Object.keys(n.params || {})) if (!Object.hasOwn(d.params, k)) wrong.push(`${id}: ${d.title} has no slider "${k}"`);
    if ((d.begin && !nodes[n.block]) || (d.end && !Object.values(nodes).some((b) => b.block === id))) wrong.push(`${id}: ${d.title} needs its other half`);
  }
  if (chain.wires.some((w) => w.from[0] === SEL || w.to[0] === SEL)) { if (selected) nodes[SEL] = copy(selected); else wrong.push('it needs a selected node'); }
  if (chain.wires.some((w) => w.to[0] === SEL)) wrong.push('it may not change what goes into the selected node');
  if (wrong.length) return wrong;
  const outs = Object.keys(nodes).filter((id) => isOutput(nodes[id]));
  if (outs.length > 1 || !chain.wires.some((w) => w.to[0] === outs[0])) return ['exactly one wire has to go to one output'];
  return validate({ format: 2, nodes, wires: chain.wires }, library).map((e) => (e.id ? `${e.id}: ` : '') + e.message);
}

// A chain that starts with a node like the selected one goes on from that one instead of making a second.
export function from(chain, selected) {
  if (!selected || chain.nodes[SEL]) return chain;
  const start = Object.keys(chain.nodes).find((id) => chain.nodes[id].type === selected.type && !isOutput(chain.nodes[id]) && !chain.wires.some((w) => w.to[0] === id));
  if (!start || Object.values(chain.nodes).filter((n) => !isOutput(n)).length < 2) return chain;
  const c = copy(chain);
  delete c.nodes[start];
  for (const w of c.wires) if (w.from[0] === start) w.from[0] = SEL;
  return c;
}
export const usesSel = (chain) => chain.wires.some((w) => w.from[0] === SEL);

// Where the nodes go, from [0, 0]: their own places when they have them, else columns from left to right.
export function layout(chain, { wide = 240, tall = 190 } = {}) {
  const ids = Object.keys(chain.nodes).filter((id) => !isOutput(chain.nodes[id])), at = {};
  if (ids.every((id) => Number.isFinite(chain.nodes[id].x) && Number.isFinite(chain.nodes[id].y)) && !usesSel(chain)) {
    const x0 = Math.min(...ids.map((id) => chain.nodes[id].x)), y0 = Math.min(...ids.map((id) => chain.nodes[id].y));
    for (const id of ids) at[id] = [chain.nodes[id].x - x0, chain.nodes[id].y - y0];
    return at;
  }
  const deep = {}, depth = (id, seen = []) => (deep[id] ??= seen.includes(id) ? 0 : Math.max(0, ...chain.wires.filter((w) => w.to[0] === id && chain.nodes[w.from[0]]).map((w) => depth(w.from[0], [...seen, id]) + 1)));
  const column = {};
  for (const id of ids) { const x = depth(id); column[x] = (column[x] ?? -1) + 1; at[id] = [x * wide, column[x] * tall]; }
  return at;
}

// A graph written by hand: the nodes in columns from left to right, also inside subnets. Only a level where a node has
// no place yet, or (all) every level. With the library the columns are those of the Lay out button (tidy.js).
export function placeAll(g, all = false, library = null) {
  if (!g?.nodes) return;
  const list = Object.entries(g.nodes);
  for (const [, n] of list) if (n.graph) placeAll(n.graph, all, library);
  if (!all && list.every(([, n]) => Number.isFinite(n.x) && Number.isFinite(n.y))) return;
  // (a level where some nodes have a place already: only the new ones get one, beside them; tidy.js)
  if (library && !all && list.some(([, n]) => Number.isFinite(n.x) && Number.isFinite(n.y))) { placeNew(g, library); return; }
  if (library) { arrangeAll(g, library, false); return; } // as the Lay out button of the studio does it (tidy.js)
  const at = layout({ nodes: Object.fromEntries(list.map(([id, { x, y, ...n }]) => [id, n])), wires: g.wires || [] });
  for (const [id, n] of list) if (at[id]) [n.x, n.y] = [40 + at[id][0], 40 + at[id][1]];
  const right = Math.max(-200, ...Object.keys(at).map((id) => g.nodes[id].x));
  list.filter(([id]) => !at[id]).forEach(([, n], i) => { n.x = right + 240; n.y = 40 + i * 190; });
}

// Put it in, with its first place at x, y. sel: the id of the selected node. Gives { ids, shown }: the new ids, the
// last one first, and whether an Output shows it now.
export function placeChain(at, chain, x, y, sel = null) {
  const spots = layout(chain), end = chain.wires.find((w) => isOutput(chain.nodes[w.to[0]])), names = Object.keys(spots);
  const nodes = Object.fromEntries(names.map((id) => [id, { ...chain.nodes[id], x: Math.round(x + spots[id][0]), y: Math.round(y + spots[id][1]) }]));
  const made = pasteNodes(at, { nodes, wires: chain.wires.filter((w) => nodes[w.from[0]] && nodes[w.to[0]]) }, 0, 0), id = (k) => (k === SEL ? sel : made[names.indexOf(k)]);
  if (made.length !== names.length) return { ids: made, shown: false };
  for (const w of chain.wires) {
    if (w.from[0] === SEL && nodes[w.to[0]]) connect(at, [sel, w.from[1]], [id(w.to[0]), w.to[1]]);
    if (nodes[w.to[0]]) showPort(at, [id(w.to[0]), w.to[1]]);
  }
  const last = end && id(end.from[0]), out = Object.keys(at.g.nodes).filter((k) => isOutput(at.g.nodes[k])), free = out.length === 1 && !at.g.wires.some((w) => w.to[0] === out[0]);
  const shown = !!(end && free && connect(at, [last, end.from[1]], [out[0], end.to[1]]));
  return { ids: [last, ...made.filter((k) => k !== last)].filter(Boolean), shown, end: last ? [last, end.from[1]] : null };
}

// ---------------------------------------------------------------- for a language model
// What it gives: { title, why, nodes: [{ id, type, preset, params: [{ name, value }] }], wires: [{ from, out, to, in }] },
// with every value as text. Gives { chain, errors }.
export function readAnswer(a, library) {
  const nodes = {}, errors = [];
  for (const n of a.nodes || []) {
    const d = library[n.type], params = {};
    if (n.preset) { const p = (d?.presets || []).find((x) => x.name === n.preset); if (p) Object.assign(params, copy(p.params)); else errors.push(`${n.id}: there is no preset "${n.preset}"`); }
    for (const { name, value } of n.params || []) {
      const v = d?.params[name]?.v;
      if (CODE.includes(name)) { errors.push(`${n.id}: "${name}" cannot be set`); continue; }
      let x = value;
      if (typeof v === 'number') { x = Number(value); if (!value.trim() || !Number.isFinite(x)) { errors.push(`${n.id}: "${name}" has to be a number`); continue; } }
      else if (typeof v === 'boolean') x = value === 'true';
      else if (v && typeof v === 'object') {
        try { x = JSON.parse(value); } catch { x = null; }
        if (!Array.isArray(x) || Array.isArray(v) && typeof v[0] === 'number' && (x.length !== v.length || !x.every(Number.isFinite))) { errors.push(`${n.id}: "${name}" has to be a list like ${JSON.stringify(v)}`); continue; }
      }
      params[name] = x;
    }
    if (nodes[n.id] || n.id === SEL) errors.push(`two nodes are called "${n.id}"`);
    nodes[n.id] = { type: n.type, params };
  }
  const wires = (a.wires || []).map((w) => ({ from: [w.from, w.out], to: [w.to, w.in] }));
  return { chain: freshen({ title: a.title, why: a.why, nodes, wires }, library), errors };
}
// Two layers, so the list stays short. libraryText: every node on one line, with its ports and the names of its sliders (and
// the values of a choice, which have to be spelled right). The same library gives the same text, letter for letter, so a model
// can keep it. nodeDetails: the full entry of some nodes, with start values, ranges, help and presets, to send along with a
// question for the nodes that most likely matter (relevantTypes).
// Sliders that only differ by their number are written once: colour1, colour2 ... colour22 becomes colour1..22, and
// ease0(auto|linear) ... ease22(auto|linear) becomes ease0..22(auto|linear). A Ramp alone was 2,000 letters without this.
function families(list) {
  const out = [], at = new Map();
  for (const [k, choice] of list) {
    const m = /^(.*?)(\d+)$/.exec(k), key = m && m[1] + ' ' + choice, f = m && at.get(key);
    if (f && +m[2] === f.last + 1) { f.last = +m[2]; out[f.i] = `${m[1]}${f.first}..${f.last}${choice}`; }
    else { if (m) at.set(key, { i: out.length, first: +m[2], last: +m[2] }); out.push(k + choice); }
  }
  return out;
}
const CODE_FREE = (d) => Object.entries(d.params || {}).filter(([k, p]) => !p.hidden && !CODE.includes(k));
export function libraryText(library) {
  const out = [];
  for (const type of Object.keys(library).sort()) {
    const d = library[type];
    if (!usable(type, d)) continue;
    const short = String(d.help || '').split(/(?<=[.!?])\s/)[0].slice(0, 110);
    const sliders = families(CODE_FREE(d).map(([k, p]) => [k, p.choice ? `(${p.choice.join('|')})` : '']));
    out.push(`${type}: ${d.title}. ${short}\n  in: ${(d.in || []).map((i) => `${i.name} ${i.type || 'any'}`).join(', ') || 'none'}; out: ${(d.out || []).join(', ') || 'none'}${sliders.length ? `; sliders: ${sliders.join(', ')}` : ''}${d.presets?.length ? `; presets: ${d.presets.map((q) => q.name).join(', ')}` : ''}`);
  }
  return out.join('\n');
}
export function nodeDetails(library, types) {
  const typeOf = (t) => (typeof t === 'string' ? t : 'as its input'), out = [];
  for (const type of [...new Set(types)].sort()) {
    const d = library[type];
    if (!d || !usable(type, d)) continue;
    const params = CODE_FREE(d).map(([k, p]) => `${k}=${JSON.stringify(p.v)}` + (p.choice ? ` (${p.choice.join('|')})` : typeof p.v === 'number' ? ` (${p.min ?? ''}..${p.max ?? ''})` : ''));
    out.push(`## ${type}: ${d.title}\n${d.help || ''}\nin: ${(d.in || []).map((i) => `${i.name} ${i.type || 'any'}`).join(', ') || 'none'}\nout: ${(d.out || []).map((o) => `${o} ${typeOf(d.outs?.[o]?.type)}`).join(', ') || 'none'}` +
      (params.length ? `\nsliders: ${params.join(', ')}` : '') + (d.presets?.length ? `\npresets: ${d.presets.map((q) => q.name).join(', ')}` : ''));
  }
  return out.join('\n\n');
}
// The nodes whose words come up in the question (their name, their other names, their help), the best few.
export function relevantTypes(library, question, most = 10) {
  const words = [...new Set(String(question).toLowerCase().match(/[a-zà-ÿ]{3,}/g) || [])];
  const scored = Object.entries(library).filter(([t, d]) => usable(t, d)).map(([t, d]) => {
    const names = `${t} ${d.title} ${(d.also || []).join(' ')}`.toLowerCase(), help = String(d.help || '').toLowerCase();
    return [t, words.reduce((n, w) => n + (names.includes(w) ? 3 : 0) + (help.includes(w) ? 1 : 0), 0)];
  }).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return scored.slice(0, most).map(([t]) => t);
}
// What an answer may see of the graph: the selected node with its sliders, and what hangs on it, without theirs.
export function seen(at, id, library) {
  const n = at.g.nodes[id], d = defOf(n, library);
  if (!d || d.sink || !d.out?.length) return null;
  const cut = (v) => (typeof v === 'string' ? v.slice(0, 200) : v), name = (k) => defOf(at.g.nodes[k], library)?.title || 'a node';
  const own = Object.entries(n.params || {}).filter(([k, v]) => d.params[k] && !CODE.includes(k) && (typeof v !== 'object' || JSON.stringify(v).length < 200)).map(([k, v]) => `${k}=${JSON.stringify(cut(v))}`);
  return {
    title: d.title, type: n.type, out: d.out.map((o) => `${o} ${typeof d.outs?.[o]?.type === 'string' ? d.outs[o].type : ''}`.trim()), sliders: own,
    near: at.g.wires.filter((w) => w.to[0] === id || w.from[0] === id).map((w) => (w.to[0] === id ? `${name(w.from[0])} goes into ${w.to[1].replace(PORT, 'slider ')}` : `${w.from[1]} goes to ${name(w.to[0])}`)),
  };
}
