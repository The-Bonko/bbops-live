// bbops live — a graph as a script and back (plan/code-and-graph-as-one-28-dec-2026.md, W). The script is written in the
// calls of the graph builder (plan/graph-builder-syntax.md: graph(), g.add, g.wire, n.set, g.remove, g.done), so an agent
// that thinks in code reads a graph as code, changes lines, and gives it back. Back, only the difference is applied, as
// edits of edit.js: what the script does not say (keys, drives, states, notes, the slots of code sliders, whose sentence
// a "why" is, the view) stays as it is; and a change of the script on something the person changed too is a conflict,
// said and not applied: the person's value stays.
//
//   toScript(graph, { library, name })          -> text (one graph; a project: one graph() per comp, see projectScript)
//   readScript(text)                            -> { graphs: [{ name, opts, nodes, wires }] } or throws with the line
//   applyScript(current, text, { base, library }) -> { graph, applied: [...], conflicts: [...] }
//     base: the graph the script was written from (the agent's starting point). Without it the current graph is the
//     base: everything the script says differently is applied (the command apply refuses a script without its base).
//
// The script is read as data, never run: a const of a call, a call, a literal (number, string, true/false/null, array,
// object). A loop, a sum, a function or a variable in a value is refused with its line: a graph written with loops by the
// builder comes back as its lines, written out (a loop does not survive the way back).

import { levelOf, addNode, connect, unwire, setParam, setWhy, removeNodes, shapeWire, PLUS } from './edit.js';

// ---------------------------------------------------------------- writing
const IDENT = /^[A-Za-z_$][\w$]*$/;
const RESERVED = new Set('break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof let new null return super switch this throw true try typeof var void while with yield await enum implements interface package private protected public static graph g'.split(' '));
// What a node says beside its type and params, in the third argument of add (the rest of a node is kept, never written).
const WRITTEN = ['title', 'why', 'block', 'name', 'ports', 'knobs', 'x', 'y']; // (knobs: the sliders of a Subnet Input, { name, v, min, max, help })
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function literal(v, indent = '') {
  if (v === undefined || v === null) return 'null';
  if (typeof v === 'string') return /\n/.test(v) && !/[`\\]|\$\{/.test(v) ? '`' + v + '`' : JSON.stringify(v);
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'null';
  if (typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return '[' + v.map((x) => literal(x, indent)).join(', ') + ']';
  const keys = Object.keys(v);
  if (!keys.length) return '{}';
  return '{ ' + keys.map((k) => `${IDENT.test(k) && !RESERVED.has(k) ? k : JSON.stringify(k)}: ${literal(v[k], indent)}`).join(', ') + ' }';
}
const portOf = (name, port) => (port.startsWith('p:') && IDENT.test(port.slice(2)) ? `${name}.p.${port.slice(2)}` : IDENT.test(port) && !RESERVED.has(port) && !['p', 'set', 'inside', 'id', 'type'].includes(port) ? `${name}.${port}` : `${name}[${JSON.stringify(port)}]`);

// The params a node holds that are not what a node of its type made now starts with (its `fresh` values, else the
// default): a script makes its nodes anew, and they start with the fresh values. So a node made now says nothing it was
// made with, and one of an older graph says where it differs, such as "fieldat" each where a new one has middle.
function paramsOf(node, d) {
  const out = {}, have = node.params || {}, fresh = d?.fresh || {};
  for (const [k, v] of Object.entries(have)) if (!d?.params?.[k] || !same(v, k in fresh ? fresh[k] : d.params[k].v)) out[k] = v;
  for (const [k, v] of Object.entries(fresh)) if (!(k in have) && d?.params?.[k] && !same(v, d.params[k].v)) out[k] = structuredClone(d.params[k].v);
  return out;
}

// taken: the names of every level (one script has one scope: node "sub_a" and "a" inside "sub" are two consts).
function writeLevel(g, library, gname, lines, prefix = '', taken = new Set(['graph'])) {
  const names = new Map(); taken.add(gname);
  for (const id of Object.keys(g.nodes || {})) {
    let n = prefix + (IDENT.test(id) ? id : id.replace(/\W/g, '_').replace(/^(\d)/, '_$1'));
    if (RESERVED.has(n) || taken.has(n)) { let k = 2; while (taken.has(n + '_' + k)) k++; n = n + '_' + k; }
    taken.add(n); names.set(id, n);
  }
  for (const [id, node] of Object.entries(g.nodes || {})) {
    const d = library[node.type], name = names.get(id);
    const opts = { id }; // (always: the builder, when it runs, cannot see the name of its const, so the id is written)
    for (const k of WRITTEN) if (node[k] !== undefined && node[k] !== '') opts[k] = node[k];
    const params = paramsOf(node, d);
    lines.push(`const ${name} = ${gname}.add(${JSON.stringify(node.type)}${Object.keys(params).length || Object.keys(opts).length ? `, ${literal(params)}` : ''}${Object.keys(opts).length ? `, ${literal(opts)}` : ''});`);
    if (node.type === 'subnet' && node.graph) {
      lines.push(`// inside ${name}`);
      writeLevel(node.graph, library, `${name}.inside`, lines, name + '_', taken);
      lines.push(`// end of ${name}`);
    }
  }
  for (const w of g.wires || []) {
    const a = names.get(w.from[0]), b = names.get(w.to[0]); if (!a || !b) continue;
    const more = {}; if (w.add) more.add = true; if (w.delay) more.delay = w.delay;
    const extra = Object.keys(w).filter((k) => !['from', 'to', 'range', 'add', 'delay'].includes(k));
    for (const k of extra) more[k] = w[k];
    lines.push(`${gname}.wire(${portOf(a, w.from[1])}, ${portOf(b, w.to[1])}${w.range || Object.keys(more).length ? `, ${literal(w.range || null)}` : ''}${Object.keys(more).length ? `, ${literal(more)}` : ''});`);
  }
}

// One graph as a script. opts: what is said in graph({ … }) (a comp: its id and name).
export function toScript(graph, { library, name = 'g', opts = {}, head = true, prefix = '' } = {}) {
  const lines = head ? ["import { graph } from 'bbops/build'; // (plan/graph-builder-syntax.md; read back as data, never run)", ''] : [];
  lines.push(`const ${name} = graph(${Object.keys(opts).length ? literal(opts) : ''});`);
  writeLevel(graph, library, name, lines, prefix);
  lines.push(`${name}.done();`);
  return lines.join('\n') + '\n';
}
// A project (comps): a graph() for each, with its id and name.
export function projectScript(project, { library }) {
  const parts = ["import { graph } from 'bbops/build'; // (plan/graph-builder-syntax.md; read back as data, never run)", ''];
  project.comps.forEach((c, i) => {
    const name = 'g' + (IDENT.test(c.id) && !RESERVED.has(c.id) ? '_' + c.id : i ? String(i) : '');
    parts.push(`// comp ${c.id}${c.name ? ': ' + c.name : ''}`, toScript(c.graph, { library, name, opts: { comp: c.id, ...(c.name ? { name: c.name } : {}) }, head: false, prefix: project.comps.length > 1 ? name + '_' : '' }));
  });
  return parts.join('\n');
}

// ---------------------------------------------------------------- reading
const TOKEN = /(\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z_$][\w$]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`[^`]*`)|([()[\]{},;:.=])|(.)/gy;
function tokens(text) {
  const out = []; let line = 1; TOKEN.lastIndex = 0;
  for (let m; TOKEN.lastIndex < text.length && (m = TOKEN.exec(text));) {
    const at = line; line += (m[0].match(/\n/g) || []).length;
    if (m[1] !== undefined) continue;
    out.push({ k: m[6] !== undefined ? 'bad' : m[2] !== undefined ? 'num' : m[3] !== undefined ? 'id' : m[4] !== undefined ? 'str' : 'op', v: m[0], line: at });
  }
  out.push({ k: 'end', v: '', line });
  return out;
}
const unquote = (s) => {
  if (s[0] === '`') { if (s.includes('${')) throw new Error('a ${…} in a string is a sum: write the value out'); return s.slice(1, -1); }
  if (s[0] === "'") s = '"' + s.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"') + '"';
  return JSON.parse(s);
};

export function readScript(text) {
  const t = tokens(String(text ?? '')); let i = 0;
  const peek = () => t[i], next = () => t[i++];
  const fail = (why, at = peek()) => { throw new Error(`line ${at.line}: ${why}`); };
  const expect = (v) => { if (peek().v !== v) fail(`"${v}" was expected here, not "${peek().v || 'the end'}"`); return next(); };
  function value() {
    const x = peek();
    if (x.k === 'num') { next(); if (peek().v === '.' || peek().k === 'id') fail('a sum or a name is not a value: write the number'); return +x.v; }
    if (x.k === 'str') { next(); try { return unquote(x.v); } catch (e) { fail(e.message, x); } }
    if (x.v === 'true' || x.v === 'false' || x.v === 'null') { next(); return x.v === 'true' ? true : x.v === 'false' ? false : null; }
    if (x.v === '[') { next(); const a = []; while (peek().v !== ']') { a.push(value()); if (peek().v === ',') next(); else break; } expect(']'); return a; }
    if (x.v === '{') { next(); const o = {}; while (peek().v !== '}') { const k = next(); if (k.k !== 'id' && k.k !== 'str') fail('a name of a field was expected', k); expect(':'); o[k.k === 'str' ? unquote(k.v) : k.v] = value(); if (peek().v === ',') next(); else break; } expect('}'); return o; }
    if (x.k === 'bad') fail(`"${x.v}" is not read back here (only add, wire, set and remove, with plain values)`);
    if (x.k === 'id') fail(`"${x.v}" is a name, and a value here is written out (a number, a string, true, false, an array, an object)`);
    return fail(`"${x.v}" is not a value`);
  }
  const graphs = [], vars = new Map(); // vars: name -> { graph, path, id }  (a node) or { graph, path: [] } (a graph)
  // A reference: g, n.inside (a level) or n.out, n.p.radius, n["a port"] (a port of a node)
  function ref() {
    const x = next(); if (x.k !== 'id') fail(`a name was expected, not "${x.v}"`, x);
    const v = vars.get(x.v); if (!v) fail(`"${x.v}" is no graph or node of this script`, x);
    const chain = [];
    while (peek().v === '.' || peek().v === '[') {
      if (next().v === '.') { const p = next(); if (p.k !== 'id') fail('a name was expected after "."', p); chain.push(p.v); }
      else { const s = next(); if (s.k !== 'str') fail('a string was expected in [ ]', s); chain.push(unquote(s.v)); expect(']'); }
    }
    return { v, chain, at: x };
  }
  const levelOfRef = (r) => {
    if (!r.v.id && !r.chain.length) return { graph: r.v.graph, path: r.v.path };
    if (r.v.id && r.chain.length === 1 && r.chain[0] === 'inside') return { graph: r.v.graph, path: [...r.v.path, r.v.id] };
    return fail('a graph (g) or the inside of a subnet (n.inside) was expected', r.at);
  };
  const portRef = (r) => {
    if (!r.v.id) fail('a node or a port of a node was expected', r.at);
    if (!r.chain.length) return { level: r.v.path, id: r.v.id, port: null };
    if (r.chain[0] === 'p' && r.chain.length === 2) return { level: r.v.path, id: r.v.id, port: 'p:' + r.chain[1] };
    if (r.chain.length === 1) return { level: r.v.path, id: r.v.id, port: r.chain[0] };
    return fail('a port is written n.out, n.p.radius or n["name"]', r.at);
  };
  const levelData = (gr, path) => { const k = path.join('/'); return (gr.levels[k] ||= { nodes: {}, wires: [], removed: [] }); };
  while (peek().k !== 'end') {
    const x = peek();
    if (x.v === ';') { next(); continue; }
    if (x.v === 'import') { while (peek().v !== ';' && peek().k !== 'end' && peek().line === x.line) next(); continue; }
    if (x.v === 'export') { next(); expect('default'); continue; }
    if (x.v === 'const' || x.v === 'let' || x.v === 'var') {
      next(); const name = next(); if (name.k !== 'id') fail('a name was expected', name);
      if (vars.has(name.v)) fail(`"${name.v}" is there already`, name);
      expect('=');
      if (peek().v === 'graph') {
        next(); expect('('); const opts = peek().v === ')' ? {} : value(); expect(')');
        const gr = { name: name.v, opts, levels: {}, line: name.line }; graphs.push(gr); vars.set(name.v, { graph: gr, path: [] });
        continue;
      }
      const r = ref(); const call = r.chain.pop(); if (call !== 'add') fail(`only const n = g.add(…) makes a node here, not .${call}`, r.at);
      const lv = levelOfRef(r); expect('(');
      const type = next(); if (type.k !== 'str') fail('the type of the node, as a string, was expected', type);
      let params = {}, opts = {};
      if (peek().v === ',') { next(); params = value(); }
      if (peek().v === ',') { next(); opts = value(); }
      expect(')');
      const id = opts.id ?? name.v; // (an id not given: the name of the const)
      const level = levelData(lv.graph, lv.path);
      if (level.nodes[id]) fail(`there are two nodes called "${id}"`, name);
      const node = { type: unquote(type.v), params, line: name.line };
      for (const k of WRITTEN) if (opts[k] !== undefined) node[k] = opts[k];
      level.nodes[id] = node; vars.set(name.v, { graph: lv.graph, path: lv.path, id });
      continue;
    }
    if (x.k === 'id' && /^(for|while|do|if|function|return|let|switch)$/.test(x.v)) fail(`"${x.v}" is code: a script read back is its lines written out (a loop does not survive the way back: write what it makes)`);
    if (x.k !== 'id') fail(`"${x.v}" is not read back here (only add, wire, set and remove, with plain values)`);
    const r = ref(); const call = r.chain.pop();
    expect('(');
    if (call === 'wire') {
      const lv = levelOfRef(r), a = portRef(ref()); expect(','); const b = portRef(ref());
      let range = null, more = {};
      if (peek().v === ',') { next(); range = value(); }
      if (peek().v === ',') { next(); more = value(); }
      expect(')');
      levelData(lv.graph, lv.path).wires.push({ from: [a.id, a.port], to: [b.id, b.port], ...(range ? { range } : {}), ...more, line: r.at.line });
    } else if (call === 'set') {
      const p = portRef(r); const params = value(); expect(')');
      const node = levelData(vars.get(r.at.v).graph, p.level).nodes[p.id]; Object.assign(node.params, params);
    } else if (call === 'remove') {
      const lv = levelOfRef(r), n = portRef(ref()); expect(')');
      const level = levelData(lv.graph, lv.path); delete level.nodes[n.id]; level.wires = level.wires.filter((w) => w.from[0] !== n.id && w.to[0] !== n.id);
    } else if (call === 'done') {
      while (peek().v !== ')' && peek().k !== 'end') next(); expect(')');
    } else fail(`.${call}(…) is not read back here: add, wire, set, remove and done are`, r.at);
  }
  return { graphs };
}

// ---------------------------------------------------------------- the difference, applied
// A graph as the same data the script reads: levels of nodes (type, params as they stand, the written fields) and wires.
// What the script does not write of a node (keys, drives, states, slots, notes, the inside of a subnet) is in "rest", as
// sorted text: a change of the person there is a change too, so a node with new keys of theirs is not taken away unasked.
const KEPT = new Set(['type', 'params', 'version', ...WRITTEN]);
const sortedText = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x));
function modelOf(graph, library) {
  const levels = {};
  const walk = (g, path) => {
    const lv = levels[path.join('/')] = { nodes: {}, wires: [] };
    for (const [id, n] of Object.entries(g.nodes || {})) {
      const node = { type: n.type, params: { ...(n.params || {}) } };
      for (const k of WRITTEN) if (n[k] !== undefined && n[k] !== '') node[k] = n[k];
      const rest = Object.fromEntries(Object.entries(n).filter(([k, v]) => !KEPT.has(k) && v !== undefined));
      if (Object.keys(rest).length) node.rest = sortedText(rest);
      lv.nodes[id] = node;
      if (n.type === 'subnet' && n.graph) walk(n.graph, [...path, id]);
    }
    lv.wires = (g.wires || []).map((w) => ({ ...w }));
  };
  walk(graph, []);
  return levels;
}
// A node of the person that already is what the script says of it (its params by value, and the fields the script writes).
function sameAsScript(n, cn, library) {
  for (const k of new Set([...Object.keys(n.params || {}), ...Object.keys(cn.params || {})])) {
    const mineV = n.params?.[k] !== undefined ? n.params[k] : startOf(library, n.type, k);
    if (!same(mineV, valueOf(cn, k, library))) return false;
  }
  return WRITTEN.every((k) => n[k] === undefined || same(n[k], cn[k]));
}
// What a node of the script holds where it says nothing: what a node of that type made now starts with (paramsOf).
const startOf = (library, type, k) => { const d = library[type]; return d?.fresh && k in d.fresh ? d.fresh[k] : d?.params?.[k]?.v; };
const valueOf = (node, k, library) => (node?.params?.[k] !== undefined ? node.params[k] : library[node?.type]?.params?.[k]?.v);
const wireKey = (w) => `${w.from.join(':')}>${w.to.join(':')}`;
const wireShape = (w) => ({ range: w.range ?? null, add: !!w.add, delay: w.delay ?? 0 });

// The ports a script leaves out (g.wire(a, b)): the first output, the first free input that takes it.
function filled(w, lv, library) {
  const from = [...w.from], to = [...w.to];
  if (!from[1]) from[1] = library[lv.nodes[from[0]]?.type]?.out?.[0] ?? 'out';
  if (!to[1]) { const ins = library[lv.nodes[to[0]]?.type]?.in || []; to[1] = (ins.find((i) => !lv.wires.some((x) => x.to[0] === to[0] && x.to[1] === i.name)) || ins[0])?.name ?? 'source'; }
  return { ...w, from, to };
}

// A port a node of a fixed kind does not have: what to say (null when it has it, or when its ports are made by the graph).
function portMissing(node, port, side, library) {
  const d = library[node?.type];
  if (!d || node.ports || /^(subnet|subin|subout)$/.test(node.type) || port === PLUS) return null;
  if (side === 'out') { const outs = d.out || []; return outs.length && !outs.includes(port) ? `${d.title} has no output "${port}": ${outs.join(', ')}` : null; }
  if (port.startsWith('p:')) return d.params?.[port.slice(2)] ? null : `${d.title} has no slider "${port.slice(2)}"`;
  const ins = (d.in || []).map((i) => i.name); return ins.length && !ins.includes(port) ? `${d.title} has no input "${port}": ${ins.join(', ')}` : !ins.length ? `${d.title} has no inputs` : null;
}
export function applyScript(current, text, { base = current, library, comp = null } = {}) {
  const read = readScript(text);
  const want = comp ? read.graphs.find((g) => g.opts.comp === comp) : read.graphs[0];
  if (!want) throw new Error(comp ? `the script has no graph({ comp: ${JSON.stringify(comp)} })` : 'the script has no graph()');
  const root = structuredClone(current), applied = [], conflicts = [];
  const was = modelOf(base, library), now = modelOf(current, library);
  // levels: those of the script, in order from the top (an added subnet gets its inside after it is there)
  const paths = Object.keys({ '': 1, ...want.levels }).sort((a, b) => a.split('/').length - b.split('/').length);
  for (const key of paths) {
    const path = key ? key.split('/') : [], mine = want.levels[key] || { nodes: {}, wires: [] };
    const at = levelOf(root, path, library);
    if (!at) { conflicts.push({ what: `the inside of ${key}`, why: 'that subnet is not there (any more)' }); continue; }
    const b = was[key] || { nodes: {}, wires: [] }, c = now[key] || { nodes: {}, wires: [] };
    const say = (what) => applied.push((key ? key + ': ' : '') + what);
    const clash = (what, why) => conflicts.push({ what: (key ? key + ': ' : '') + what, why });
    // nodes the script adds
    for (const [id, n] of Object.entries(mine.nodes)) {
      if (b.nodes[id]) continue;
      if (!library[n.type]) { clash(`${id} (${n.type})`, `there is no node "${n.type}"`); continue; }
      if (c.nodes[id]) {
        if (c.nodes[id].type !== n.type) { clash(`a new ${id}`, `the person made a ${c.nodes[id].type} called ${id} meanwhile`); continue; }
        // The same id and type, made by the person meanwhile: theirs stays, unless it already is what the script says.
        if (!sameAsScript(n, c.nodes[id], library)) clash(`a new ${id}`, `the person made a ${n.type} called ${id} meanwhile: theirs stays (give yours another id)`);
        continue;
      }
      else {
        const made = addNode(at, n.type, n.x ?? 0, n.y ?? 0);
        if (made !== id) { at.g.nodes[id] = at.g.nodes[made]; delete at.g.nodes[made]; }
        if (n.type === 'subnet' && want.levels[[...path, id].join('/')]) at.g.nodes[id].graph = { nodes: {}, wires: [] }; // (its inside is all in the script)
        say(`added ${id} (${n.type})`);
      }
      for (const k of WRITTEN) if (n[k] !== undefined && k !== 'why') at.g.nodes[id][k] = structuredClone(n[k]);
      if (n.why !== undefined) setWhy(at, id, n.why);
      // ("version" among the sliders is the version of the node, which addNode sets: not a slider of its own; Codex round 31 Dec)
      for (const [k, v] of Object.entries(n.params || {})) if (!(k === 'version' && !library[n.type]?.params?.version) && !setParam(at, id, k, v)) { if (library[n.type]?.params?.[k]) clash(`${id}.${k}`, `${JSON.stringify(v)} is not a value of ${k}`); else (at.g.nodes[id].params ||= {})[k] = structuredClone(v); }
    }
    // nodes the script takes away
    const gone = Object.keys(b.nodes).filter((id) => !mine.nodes[id] && c.nodes[id]);
    const changed = (id) => !same(b.nodes[id], c.nodes[id]) || !same(b.wires.filter((w) => w.from[0] === id || w.to[0] === id), c.wires.filter((w) => w.from[0] === id || w.to[0] === id));
    const away = gone.filter((id) => { if (changed(id)) { clash(`taking away ${id}`, 'the person changed it meanwhile: it stays'); return false; } return true; });
    if (away.length) { removeNodes(at, away); say(`took away ${away.join(', ')}`); }
    // nodes in both: the fields the script changed
    for (const [id, n] of Object.entries(mine.nodes)) {
      const bn = b.nodes[id], cn = c.nodes[id]; if (!bn || !cn || !at.g.nodes[id]) continue;
      if (n.type !== bn.type) { clash(`${id}`, `its type changed in the script (${bn.type} to ${n.type}): take it away and add another`); continue; }
      const keys = new Set([...Object.keys(n.params || {}), ...Object.keys(bn.params || {})]);
      for (const k of keys) {
        const mineV = n.params?.[k] !== undefined ? n.params[k] : startOf(library, n.type, k), baseV = valueOf(bn, k, library), curV = valueOf(cn, k, library);
        if (same(mineV, baseV) || same(mineV, curV)) continue;
        if (!same(curV, baseV)) { clash(`${id}.${k}`, `the person set it to ${JSON.stringify(curV)} meanwhile: it stays (the script says ${JSON.stringify(mineV)})`); continue; }
        if (setParam(at, id, k, mineV)) say(`${id}.${k} = ${JSON.stringify(mineV)}`);
        else if (!library[n.type]?.params?.[k]) { (at.g.nodes[id].params ||= {})[k] = structuredClone(mineV); say(`${id}.${k} = ${JSON.stringify(mineV)}`); }
        else clash(`${id}.${k}`, `${JSON.stringify(mineV)} is not a value of ${k}`);
      }
      for (const k of WRITTEN) {
        const mineV = n[k], baseV = bn[k], curV = cn[k];
        if (same(mineV, baseV) || same(mineV, curV)) continue;
        if (k === 'knobs') { // (by the name of a knob: the person's knobs and the script's new ones both stay)
          const by = (l) => new Map((Array.isArray(l) ? l : []).map((q) => [q.name, q])), M = by(mineV), B = by(baseV), C = by(curV), out = [];
          for (const name of new Set([...C.keys(), ...M.keys()])) {
            const m = M.get(name), b0 = B.get(name), c0 = C.get(name);
            if (same(m, b0)) { if (c0) out.push(c0); continue; } // (the script left it: as the person has it)
            if (!same(c0, b0) && !same(m, c0)) { clash(`${id} knob ${name}`, 'the person changed it meanwhile: it stays'); if (c0) out.push(c0); continue; }
            if (m) { out.push(structuredClone(m)); say(`${id} knob ${name}`); } else say(`${id} knob ${name} removed`);
          }
          at.g.nodes[id].knobs = out;
          continue;
        }
        if (!same(curV, baseV)) { clash(`${id} ${k}`, `the person changed it meanwhile: it stays`); continue; }
        if (k === 'why') setWhy(at, id, mineV ?? ''); else if (mineV === undefined) delete at.g.nodes[id][k]; else at.g.nodes[id][k] = structuredClone(mineV);
        say(`${id} ${k}${k === 'x' || k === 'y' ? ` = ${mineV}` : ''}`);
      }
    }
    // wires
    const lvNow = { nodes: Object.fromEntries(Object.entries(at.g.nodes).map(([id, n]) => [id, n])), wires: at.g.wires };
    const mineW = mine.wires.map((w) => filled(w, { ...lvNow, nodes: { ...lvNow.nodes, ...mine.nodes } }, library));
    const bw = new Map(b.wires.map((w) => [wireKey(w), w])), cw = new Map(c.wires.map((w) => [wireKey(w), w])), mw = new Map(mineW.map((w) => [wireKey(w), w]));
    for (const [k, w] of bw) if (!mw.has(k) && cw.has(k)) {
      if (!same(wireShape(cw.get(k)), wireShape(w))) { clash(`the wire ${k}`, 'the person changed it meanwhile: it stays'); continue; }
      const real = at.g.wires.find((x) => wireKey(x) === k); if (real && unwire(at, [real])) say(`unwired ${k}`);
    }
    for (const [k, w] of mw) {
      if (!at.g.nodes[w.from[0]] || !at.g.nodes[w.to[0]]) { if (!bw.has(k)) clash(`the wire ${k}`, 'a node of it is not there'); continue; }
      if (bw.has(k)) {
        const real = at.g.wires.find((x) => wireKey(x) === k); if (!real) continue;
        if (same(wireShape(w), wireShape(bw.get(k))) || same(wireShape(w), wireShape(real))) continue;
        if (!same(wireShape(real), wireShape(bw.get(k)))) { clash(`the wire ${k}`, 'the person changed its range meanwhile: it stays'); continue; }
        shapeWire(real, { range: w.range || [0, 1], add: !!w.add, delay: w.delay ?? 0 }); say(`the wire ${k} is shaped again`); continue;
      }
      if (cw.has(k)) continue; // (the person made the same wire)
      const wrongPort = portMissing(at.g.nodes[w.from[0]], w.from[1], 'out', library) || portMissing(at.g.nodes[w.to[0]], w.to[1], 'in', library);
      if (wrongPort) { clash(`the wire ${k}`, wrongPort); continue; }
      const taken = at.g.wires.find((x) => x.to[0] === w.to[0] && x.to[1] === w.to[1]);
      if (taken && !bw.has(wireKey(taken))) { clash(`the wire ${k}`, `the person wired ${w.to.join(':')} meanwhile: that wire stays`); continue; }
      if (w.from[1] === PLUS || w.to[1] === PLUS || !connect(at, w.from, w.to)) {
        // (connect checks the types; a wire it refuses is said, never forced in)
        clash(`the wire ${k}`, 'it does not fit: the types of the two ports do not meet'); continue;
      }
      const real = at.g.wires.find((x) => wireKey(x) === k);
      if (real) { shapeWire(real, { range: w.range || undefined, add: w.add, delay: w.delay }); for (const x of Object.keys(w)) if (!['from', 'to', 'range', 'add', 'delay', 'line'].includes(x)) real[x] = w[x]; }
      say(`wired ${k}`);
    }
  }
  return { graph: root, applied, conflicts };
}
