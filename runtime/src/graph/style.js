// bbops live — the style of a project: colours and kinds of type with a name, for all its comps.
//
// It belongs to the project, above the comps (project.js), and is no node:
//
//   { style: { colours: { ground: '#08090b', text: '#e6e8ec', accent: '#ddff75', … },
//              type:    { title: { font, file, size, weight, stretch, tracking, leading }, … },
//              sizes:   { gap: 2, edge: 3 },            in % of the canvas, as the fields of a node have them
//              boxes:   { card: { fill: 'box', solid, line: 'line', thick, corners }, … },   fill, line: a colour by name or #rrggbb
//              times:   { quick: 0.2, calm: 0.6 },      in seconds
//              modes:   { day: { colours: { ground: '#ffffff' }, type: { title: { weight: 400 } } }, … },   only what differs
//              mode:    'day' },                        the one that counts now; without it none does
//     comps: [ … ] }
//
// A node says which name a field of it follows:
//
//   n4: { type: 'text',  params: { … }, style: { type: 'title', colour: 'accent', own: ['size'] } }
//   n7: { type: 'shade', params: { … }, style: { environment: 'soft' } }
//
// "type" is a whole kind of type and counts for every field of a Text it has, and "box" is a whole box (BOXED); any other word
// is a colour of the node, a size (SIZED) or a time (TIMED).
// own: the fields that were changed by hand since. Only those let go; the name is kept, so there is a way back.
//
// The values stand in "params" as well, as if they were typed there. So nothing that reads a graph has to know about a
// style: dress() writes them before a graph is compiled, and a graph without names comes back as the very same object,
// so its kernels cannot change. A name the style does not have leaves the values as they were: a node that is pasted in
// another project keeps its look, or takes that of the project when it has the name too.

const SEP = '_'; // as in subnet.js, which a page without nodes does not load

export const TYPE_FIELDS = ['font', 'file', 'size', 'weight', 'stretch', 'tracking', 'leading'];
// The sizes a node can take from the style, by its type: the space between the blocks of a Layout and around them.
export const SIZED = { layout: ['gap', 'pad', 'inset'], menu: ['gap'] };
// The nodes that take a kind of type.
const TYPED = ['text', 'menu'];
// The seconds a node can take from it.
export const TIMED = { menu: ['glide'], pointbuttons: ['glide'], layout: ['glide'], scenes: ['duration'], stylemode: ['glide'] };
// The nodes that take a box: which of their fields is which part of it.
export const BOXED = { box: { fill: 'fill', solid: 'solid', line: 'line', thick: 'thick', corners: 'corners' }, menu: { ground: 'fill', solid: 'solid', line: 'line', thick: 'thick', corners: 'corners' } };
export const PARTS = ['colours', 'type', 'sizes', 'boxes', 'times'];
export const BOX_START = { fill: 'box', solid: 1, line: 'line', thick: 1, corners: 12 };
const TYPE_START = { font: 'system-ui, sans-serif', file: '', size: 4, weight: 400, stretch: 'normal', tracking: 0, leading: 1.2 };
const BOXES = { panel: { ...BOX_START, solid: 0.92, corners: 14 }, card: { ...BOX_START, corners: 9 }, button: { ...BOX_START, fill: 'accent', thick: 0, corners: 7 } };
const more = (corners = [14, 9, 7]) => ({ boxes: Object.fromEntries(Object.entries(BOXES).map(([k, b], i) => [k, { ...b, corners: corners[i] }])), times: { quick: 0.2, calm: 0.7 } });
const SANS = 'Inter, "Segoe UI", system-ui, sans-serif';
const kinds = (font, over = {}) => Object.fromEntries(Object.entries({
  display: { size: 18, weight: 800, tracking: -0.03, leading: 0.95 }, title: { size: 9, weight: 700, tracking: -0.02, leading: 1.05 },
  body: { size: 3.6, weight: 400, leading: 1.45 }, label: { size: 2.6, weight: 600, tracking: 0.04, leading: 1.2 }, number: { size: 12, weight: 700, tracking: -0.02, leading: 1 },
}).map(([k, v]) => [k, { ...TYPE_START, font, ...v, ...over[k] }]));
// Styles to begin with. Only fonts that are on the computer already: a file of your own can be chosen for every kind.
export const STYLES = {
  Studio: { colours: { ground: '#08090b', text: '#e6e8ec', soft: '#8a8f9c', accent: '#ddff75', box: '#191c21', line: '#2b2f37' }, type: kinds(SANS), sizes: { gap: 2, edge: 3 }, ...more(),
    modes: { day: { colours: { ground: '#f4f5f7', text: '#16181c', soft: '#666c78', accent: '#5d7a00', box: '#ffffff', line: '#d5d8de' } } } },
  Poster: { colours: { ground: '#f3efe6', text: '#1c1a17', soft: '#7a7368', accent: '#e5432d', box: '#ffffff', line: '#d0c8b8' },
    type: kinds('"Helvetica Neue", Arial, sans-serif', { display: { font: '"Arial Black", Impact, sans-serif', weight: 900, leading: 0.9 }, title: { font: '"Arial Black", Impact, sans-serif', weight: 900 } }), sizes: { gap: 1, edge: 4 }, ...more([0, 0, 0]),
    modes: { night: { colours: { ground: '#171512', text: '#f3efe6', soft: '#9a9184', box: '#262320', line: '#3b362f' } } } },
  Gallery: { colours: { ground: '#16243a', text: '#f1ead9', soft: '#9fb0c8', accent: '#f2b84b', box: '#22344f', line: '#3a4f70' },
    type: kinds(SANS, { display: { font: 'Georgia, serif', weight: 400 }, title: { font: 'Georgia, serif', weight: 400 }, body: { font: 'Georgia, serif' }, number: { font: 'Georgia, serif', weight: 400 } }), sizes: { gap: 3, edge: 6 }, ...more([20, 14, 99]),
    modes: { day: { colours: { ground: '#f1ead9', text: '#16243a', soft: '#5d6b82', accent: '#b8690f', box: '#fffaf0', line: '#d9cfb8' } } } },
};

const HEX = /^#[0-9a-f]{6}$/i, NAME = /^[a-z][a-z0-9 -]{0,23}$/i, TAKEN = ['own', 'type'];
export const goodName = (s) => NAME.test(s) && !TAKEN.includes(String(s).toLowerCase());
const has = (o, k) => !!o && Object.hasOwn(o, k);
const toRgb = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4));
const toHex = (c) => (typeof c === 'string' ? c.toLowerCase() : Array.isArray(c) ? '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('') : '');

// A style as a file has it, with what is not sound left out; null when there is none.
export function readStyle(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const colours = {}, type = {}, sizes = {};
  for (const [k, v] of Object.entries(raw.colours || {})) if (goodName(k) && HEX.test(v)) colours[k] = v.toLowerCase();
  for (const [k, v] of Object.entries(raw.type || {})) {
    if (!goodName(k) || !v || typeof v !== 'object') continue;
    type[k] = Object.fromEntries(TYPE_FIELDS.map((f) => [f, typeof v[f] === typeof TYPE_START[f] && (typeof v[f] !== 'number' || Number.isFinite(v[f])) ? v[f] : TYPE_START[f]]));
  }
  for (const [k, v] of Object.entries(raw.sizes || {})) if (goodName(k) && Number.isFinite(v)) sizes[k] = v;
  const out = { colours, type, sizes }, boxes = {}, times = {}, modes = {};
  for (const [k, v] of Object.entries(raw.boxes || {})) if (goodName(k) && v && typeof v === 'object') boxes[k] = { ...BOX_START, ...soundBox(v) };
  for (const [k, v] of Object.entries(raw.times || {})) if (goodName(k) && Number.isFinite(v) && v >= 0) times[k] = v;
  if (Object.keys(boxes).length) out.boxes = boxes;
  if (Object.keys(times).length) out.times = times;
  // A mode holds only what differs from names that are there.
  for (const [k, m] of Object.entries(raw.modes || {})) {
    if (!goodName(k) || !m || typeof m !== 'object') continue;
    modes[k] = {};
    for (const part of PARTS) for (const [name, v] of Object.entries(m[part] || {})) {
      if (!has(out[part], name)) continue;
      const good = part === 'colours' ? (HEX.test(v) ? v.toLowerCase() : null) : part === 'boxes' ? soundBox(v) : part === 'type' ? Object.fromEntries(Object.entries(v || {}).filter(([f, x]) => typeof x === typeof TYPE_START[f] && x !== undefined)) : Number.isFinite(v) ? v : null;
      if (good !== null) (modes[k][part] ||= {})[name] = good;
    }
  }
  if (Object.keys(modes).length) out.modes = modes;
  if (has(modes, raw.mode)) out.mode = raw.mode;
  // CSS that every HTML node of the project has before its own (html.js): classes written once.
  if (typeof raw.css === 'string' && raw.css.trim()) out.css = raw.css.slice(0, 64000);
  return PARTS.some((p) => Object.keys(out[p] || {}).length) || out.css ? out : null;
}
const soundBox = (v) => Object.fromEntries(Object.entries(v || {}).filter(([f, x]) => (f === 'fill' || f === 'line' ? HEX.test(x) || goodName(x) : has(BOX_START, f) && Number.isFinite(x) && x >= 0)));
// The style with what one of its modes says about it: the one that counts now, unless another is asked for ('' is none).
export function inMode(style, mode = style?.mode) {
  const m = mode && style?.modes?.[mode];
  if (!m) return style;
  const out = { ...style };
  for (const part of PARTS) if (m[part]) out[part] = Object.fromEntries(Object.entries(style[part] || {}).map(([k, v]) => [k, !has(m[part], k) ? v : v && typeof v === 'object' ? { ...v, ...m[part][k] } : m[part][k]]));
  return out;
}

// ---------------------------------------------------------------- one node
// The word in "style" a field of a node listens to: "type" for the fields of a kind of type, else the field itself.
const wordOf = (node, k) => (has(node?.style, k) && !['own', 'type', 'box'].includes(k) ? k : has(node?.style, 'box') && has(BOXED[node.type], k) ? 'box' : TYPED.includes(node?.type) && has(node.style, 'type') && TYPE_FIELDS.includes(k) ? 'type' : null);
// The part of the style a word of a node is found in.
export const partOf = (node, word) => (word === 'type' ? 'type' : word === 'box' && BOXED[node.type] ? 'boxes' : SIZED[node.type]?.includes(word) ? 'sizes' : TIMED[node.type]?.includes(word) ? 'times' : 'colours');
const fieldsOf = (node, word) => (word === 'type' ? TYPE_FIELDS : word === 'box' && BOXED[node.type] ? Object.keys(BOXED[node.type]) : [word]);
// What a field follows: { name, own } (own: it was changed by hand since), or null.
export function followed(node, k) {
  const word = wordOf(node, k);
  return word ? { name: node.style[word], own: !!node.style.own?.includes(k) } : null;
}
const without = (node, gone) => { const own = (node.style.own || []).filter((k) => !gone.includes(k)); if (own.length) node.style.own = own; else delete node.style.own; };
// Let a colour of a node, or its "type", follow a name; null: it follows nothing any more and keeps its values.
export function follow(node, word, name) {
  if (name) { node.style = { ...node.style, [word]: name }; without(node, fieldsOf(node, word)); return; }
  if (!node.style) return;
  delete node.style[word]; without(node, fieldsOf(node, word));
  if (!Object.keys(node.style).length) delete node.style;
}
// A field that is changed by hand lets go (writeParam in edit.js), and comes back with goBack.
export function letGo(node, k) { if (wordOf(node, k) && !node.style.own?.includes(k)) node.style.own = [...(node.style.own || []), k]; }
export function goBack(node, k) { if (node.style) without(node, [k]); }

// ---------------------------------------------------------------- a graph
const eachNode = (graph, f, prefix = '') => { for (const [id, n] of Object.entries(graph?.nodes || {})) { f(n, prefix + id); if (n.graph) eachNode(n.graph, f, prefix + id + SEP); } };
// What every field that follows a name has to be: [{ node, param, value, key }], key: the name of the number while it runs.
export function valuesOf(graph, given) {
  const out = [], style = inMode(given);
  if (!style) return out;
  const colour = (c) => (HEX.test(c) ? c : style.colours[c]);
  eachNode(graph, (node, id) => {
    if (!node.style) return;
    const set = (param, value) => { if (value !== undefined && !node.style.own?.includes(param)) out.push({ node, param, value, key: `${id}_${param}` }); };
    for (const [word, name] of Object.entries(node.style)) {
      if (word === 'own') continue;
      const part = partOf(node, word), v = has(style[part], name) ? style[part][name] : undefined;
      if (v === undefined) continue;
      if (part === 'type') { if (TYPED.includes(node.type)) for (const f of TYPE_FIELDS) if (f !== 'leading' || node.type === 'text') set(f, v[f]); }
      else if (part === 'boxes') { for (const [k, f] of Object.entries(BOXED[node.type])) if (!has(node.style, k)) set(k, f === 'fill' || f === 'line' ? (colour(v[f]) ? toRgb(colour(v[f])) : undefined) : v[f]); }
      else set(word, part === 'colours' ? toRgb(v) : v);
    }
  });
  return out;
}
// What the style changes in a graph now.
export const changesOf = (graph, style) => valuesOf(graph, style).filter(({ node, param, value }) => { const v = node.params?.[param]; return Array.isArray(value) ? toHex(v) !== toHex(value) : v !== value; });
// What goes along with a mode: [{ key, node, param, from, to }], for the fields that differ in it.
export function modeRows(graph, style, mode) {
  if (!has(style?.modes, mode)) return [];
  const to = new Map(valuesOf(graph, { ...style, mode }).map((t) => [t.key, t.value]));
  return valuesOf(graph, style).filter((t) => to.has(t.key) && JSON.stringify(to.get(t.key)) !== JSON.stringify(t.value)).map((t) => ({ key: t.key, node: t.node, param: t.param, from: t.value, to: to.get(t.key) }));
}
// Write them in the graph itself. Gives what it wrote.
export function dressHere(graph, style) {
  const list = changesOf(graph, style);
  for (const { node, param, value } of list) (node.params ||= {})[param] = value;
  return list;
}
// The same graph with them in it: a new one, or the very same when there is nothing to change.
export function dress(graph, style) {
  if (!changesOf(graph, style).length) return graph;
  const copy = JSON.parse(JSON.stringify(graph));
  dressHere(copy, style);
  return copy;
}
// A graph for in a file: a font that travels in the style is not there once more in every Text that follows it.
export function undress(graph, style) {
  const heavy = (n) => followed(n, 'file') && !n.style.own?.includes('file') && String(n.params?.file || '').startsWith('data:') && inMode(style)?.type?.[n.style.type]?.file === n.params.file;
  let some = false;
  eachNode(graph, (n) => { some ||= heavy(n); });
  if (!some) return graph;
  const copy = JSON.parse(JSON.stringify(graph));
  eachNode(copy, (n) => { if (heavy(n)) delete n.params.file; });
  return copy;
}

// ---------------------------------------------------------------- the list itself
// Every edit gives a new style. part: one of PARTS. While a mode counts, a value goes into that mode, and only where it
// differs from the style itself.
export function setIn(style, part, name, value) {
  if (!style.mode || !has(style[part], name)) return { ...style, [part]: { ...style[part], [name]: value } };
  const base = style[part][name], m = style.modes[style.mode], list = { ...m[part] };
  if (value && typeof value === 'object') value = Object.fromEntries(Object.entries(value).filter(([k, v]) => v !== base[k]));
  if (value === base || (typeof value === 'object' && !Object.keys(value).length)) delete list[name]; else list[name] = value;
  const { [part]: _was, ...rest } = m;
  return { ...style, modes: { ...style.modes, [style.mode]: Object.keys(list).length ? { ...rest, [part]: list } : rest } };
}
// Does the mode that counts now say something of its own about a name?
export const differs = (style, part, name) => !!style?.mode && has(style.modes?.[style.mode]?.[part], name);
export const useMode = (style, mode) => { const { mode: _was, ...rest } = style; return mode ? { ...rest, mode } : rest; };
export function addMode(style, wish) {
  let name = wish, i = 2; while (has(style.modes, name)) name = `${wish} ${i++}`;
  return { ...style, modes: { ...style.modes, [name]: {} }, mode: name };
}
export function dropMode(style, name) {
  const { modes: { [name]: _gone, ...left }, ...rest } = useMode(style, style.mode === name ? '' : style.mode);
  return Object.keys(left).length ? { ...rest, modes: left } : rest;
}
// Another name for a mode, also in the Style Mode nodes. Null when it cannot be used.
export function renameMode(style, name, to, graphs) {
  to = String(to).trim();
  if (!goodName(to) || has(style.modes, to) || !has(style.modes, name)) return null;
  for (const g of graphs) eachNode(g, (n) => { if (n.type === 'stylemode' && n.params?.mode === name) n.params.mode = to; });
  return { ...style, modes: Object.fromEntries(Object.entries(style.modes).map(([k, v]) => [k === name ? to : k, v])), ...(style.mode === name ? { mode: to } : null) };
}
const inModes = (style, part, f) => (style.modes ? { modes: Object.fromEntries(Object.entries(style.modes).map(([k, m]) => [k, m[part] ? { ...m, [part]: Object.fromEntries(Object.entries(m[part]).flatMap(f)) } : m])) } : null);
export function addTo(style, part, wish) {
  let name = wish, i = 2; while (has(style[part], name)) name = `${wish} ${i++}`;
  const last = Object.values(style[part] || {}).at(-1);
  return { style: setIn(style, part, name, part === 'colours' ? style.colours.accent || last || '#ddff75' : part === 'sizes' ? last ?? 2 : part === 'times' ? last ?? 0.4 : part === 'boxes' ? { ...BOX_START, ...last } : { ...TYPE_START, ...(style.type.body || last) }), name };
}
export const dropFrom = (style, part, name) => ({ ...style, [part]: Object.fromEntries(Object.entries(style[part]).filter(([k]) => k !== name)), ...inModes(style, part, ([k, v]) => (k === name ? [] : [[k, v]])) });
// Another name, on its own place in the list, and in every graph that uses it. Null when that name cannot be used.
export function renameIn(style, part, name, to, graphs) {
  to = String(to).trim();
  if (!goodName(to) || has(style[part], to) || !has(style[part], name)) return null;
  for (const g of graphs) eachNode(g, (n) => { for (const w of Object.keys(n.style || {})) if (w !== 'own' && partOf(n, w) === part && n.style[w] === name) n.style[w] = to; });
  const out = { ...style, [part]: Object.fromEntries(Object.entries(style[part]).map(([k, v]) => [k === name ? to : k, v])), ...inModes(style, part, ([k, v]) => [[k === name ? to : k, v]]) };
  if (part !== 'colours' || !out.boxes) return out;
  // (the boxes say their colours by name)
  const again = ([k, b]) => [[k, { ...b, ...(b.fill === name ? { fill: to } : null), ...(b.line === name ? { line: to } : null) }]];
  return { ...out, boxes: Object.fromEntries(Object.entries(out.boxes).flatMap(again)), ...inModes(out, 'boxes', again) };
}
// How many fields (or Texts) follow a name.
export function usesOf(graphs, part, name) {
  let many = 0;
  for (const g of graphs) eachNode(g, (n) => { for (const [w, v] of Object.entries(n.style || {})) if (w !== 'own' && partOf(n, w) === part && v === name) many++; });
  return many;
}
// Names that are used and that the style does not have, for whoever writes a file by hand: [{ id, name }].
export function missing(graph, style) {
  const out = [];
  eachNode(graph, (n, id) => { for (const [w, v] of Object.entries(n.style || {})) if (w !== 'own' && !has(style?.[partOf(n, w)], v)) out.push({ id, name: v }); });
  return out;
}
