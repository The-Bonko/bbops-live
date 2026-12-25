// bbops live studio: a runtime with only the nodes a work uses, as text (Export for web). Plain code without a page, for
// the studio (webexport.js) and for Node (tools/slim.mjs, which hands the same texts to a bundler).
//
// The library is one object, NODES (runtime/src/graph/nodes.js), put together from parts (nodes/<part>.js and files of
// their own). Here the nodes a work does not use are taken out of those objects and statements, and then the imports
// that nothing reads any more, so the modules only those nodes needed are not reached at all:
//
//   typesIn(project, NODES, fronts)    the types a work names, with their engines (fronts.js) and a few always
//   keepFor(texts, types)              those, and what they need while their modules load (NODES.distance in the
//                                      statement of NODES.arrival), over every text of the library
//   slimTexts(texts, keep)             Map path -> text: the library texts that change
//   proveTypes(project, NODES, compile)   the types, checked: the work compiles to the same kernels with only those in the
//                                      library (and what a compile looked up and missed is added), or null
//
// It works on the text, with a small scanner that knows strings, templates, comments and regular expressions, so it
// finds where an entry of an object or a statement ends. tools/slimexport.mjs proves it on every example.

// What the runtime asks for by name whatever the graph holds, and what a flattened subnet becomes.
export const ALWAYS = ['output', 'subnet', 'subin', 'subout', 'null', 'value', 'comp'];
// The objects that make the library: a part, or a group of a file of its own.
const PARTS = ['PAGE', 'VISITOR', 'GENERATE', 'ADJUST', 'CONVERT', 'SOLVER', 'POINTS', 'SUBNET', 'OUTPUT', 'CURVE_NODES', 'ORDER_NODES', 'WALK_NODES', 'RECIPE_NODES', 'SURFACE_NODES', 'STYLIZER_NODES', 'FINISH_NODES'];

// ------------------------------------------------------------------ the scanner
// The places where the code (not a string, a template's text, a comment or a regular expression) has a character,
// with the depth of brackets there: for every index, -1 when it is not code, else the depth before it.
function depths(t) {
  const d = new Int32Array(t.length).fill(-1);
  let depth = 0, i = 0, last = ''; // last: the last character of code that is not a space, to tell a regex from a division
  const stack = []; // for a template: the depth its ${ opened at
  const code = (j) => { d[j] = depth; };
  const regexBefore = () => !last || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || /\b(return|typeof|case|of|in|do|else|void)$/.test(t.slice(Math.max(0, i - 8), i).trimEnd());
  function template() { // i is at the opening backtick (or a } that closes a ${)
    i++;
    while (i < t.length) {
      if (t[i] === '\\') { i += 2; continue; }
      if (t[i] === '`') { i++; return; }
      if (t[i] === '$' && t[i + 1] === '{') { stack.push(depth); depth++; i += 2; return 'expr'; }
      i++;
    }
  }
  while (i < t.length) {
    const c = t[i];
    if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') i++; continue; }
    if (c === '/' && t[i + 1] === '*') { i = t.indexOf('*/', i + 2); i = i < 0 ? t.length : i + 2; continue; }
    if (c === "'" || c === '"') { i++; while (i < t.length && t[i] !== c) { if (t[i] === '\\') i++; i++; } i++; last = c; continue; }
    if (c === '`') { template(); last = '`'; continue; }
    if (c === '/' && regexBefore()) {
      i++; let cls = false;
      while (i < t.length && (cls || t[i] !== '/')) { if (t[i] === '\\') i++; else if (t[i] === '[') cls = true; else if (t[i] === ']') cls = false; if (t[i] === '\n') break; i++; }
      i++; while (/[a-z]/i.test(t[i] || '')) i++; last = '/'; continue;
    }
    if (c === '}' && stack.length && depth - 1 === stack[stack.length - 1]) { depth = stack.pop(); if (template() === 'expr') continue; last = '`'; continue; }
    if (c === '{' || c === '(' || c === '[') { code(i); depth++; last = c; i++; continue; }
    if (c === '}' || c === ')' || c === ']') { depth--; code(i); last = c; i++; continue; }
    code(i); if (!/\s/.test(c)) last = c; i++;
  }
  return d;
}
// The entries of the object literal that opens at index "open" ({): [{ key, from, to }], to: past the comma.
function entries(t, d, open) {
  const base = d[open] + 1, out = [];
  let from = open + 1, i = open + 1;
  for (; i < t.length; i++) {
    if (d[i] === base - 1 && t[i] === '}') break;
    if (d[i] === base && t[i] === ',') { out.push({ from, to: i + 1 }); from = i + 1; }
  }
  if (t.slice(from, i).trim()) out.push({ from, to: i });
  for (const e of out) {
    const s = t.slice(e.from, e.to).replace(/^\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/|\s)*/, '');
    const m = /^(\.\.\.)|^['"]?([A-Za-z_$][\w$]*)['"]?\s*(:|,|$|\(|\s*\/\/)/.exec(s);
    e.key = m?.[1] ? null : m?.[2] ?? null; // null: a spread, kept as it is
  }
  return { list: out, close: i };
}
const cut = (t, parts) => { let out = '', at = 0; for (const [a, b] of parts.sort((x, y) => x[0] - y[0])) { out += t.slice(at, a); at = b; } return out + t.slice(at); };

// ------------------------------------------------------------------ what to take away
// In one file: the entries of the library's objects and the statements NODES.x = … of the types that are not kept.
// needs: the names that the kept text reads while it loads (NODES.y, PART.y), for the next round.
export function slimText(t, keep) {
  const d = depths(t), gone = [], needs = new Set();
  const look = (a, b) => { const s = t.slice(a, b); for (const m of s.matchAll(/\bNODES\.([a-z0-9_]+)|\bNODES\[['"]([a-z0-9_]+)['"]\]/g)) needs.add(m[1] || m[2]); for (const m of s.matchAll(new RegExp(`\\b(?:${PARTS.join('|')})\\.([a-z0-9_]+)`, 'g'))) needs.add(m[1]); };
  const objectAt = (open) => { const { list, close } = entries(t, d, open); let kept = 0; for (const e of list) { if (e.key === null || keep.has(e.key)) { look(e.from, e.to); kept++; } else gone.push([e.from, e.to]); } return close; };
  // export const PART = { … }   and   Object.assign(NODES, { … })
  for (const m of t.matchAll(new RegExp(`\\bexport const (${PARTS.join('|')}) = \\{`, 'g'))) { const open = m.index + m[0].length - 1; if (d[open] === 0) objectAt(open); }
  for (const m of t.matchAll(/\bObject\.assign\(NODES, \{/g)) { const open = m.index + m[0].length - 1; if (d[open] >= 0) objectAt(open); }
  // NODES.x = …; at the top of the file
  for (const m of t.matchAll(/^NODES\.([a-z0-9_]+) = /gm)) {
    if (d[m.index] !== 0) continue;
    let end = m.index; while (end < t.length && !(t[end] === ';' && d[end] === 0)) end++;
    end++; if (t[end] === ' ' || t[end] === '\n') { const nl = t.indexOf('\n', end); end = nl < 0 ? t.length : nl + 1; }
    if (keep.has(m[1])) look(m.index + m[0].length, end); else gone.push([m.index, end]);
  }
  const text = gone.length ? cut(t, gone) : t;
  // Whatever is left of the file may read a node while it loads (NODES.pointnoise.params… at the top): keep those too.
  for (const m of text.matchAll(/\bNODES\.([a-z0-9_]+)|\bNODES\[['"]([a-z0-9_]+)['"]\]/g)) needs.add(m[1] || m[2]);
  return { text, needs, gone: gone.length };
}


const MAKES = new RegExp(`\\bexport const (${PARTS.join('|')}) = \\{|\\bObject\\.assign\\(NODES, \\{|^NODES\\.[a-z0-9_]+ = `, 'm');

// ------------------------------------------------------------------ the whole library
// Is this a text of the library (a file of graph/ or curves/ that adds nodes)?
export const LIBRARY_PATH = /(^|[\\/])runtime[\\/]src[\\/](graph|curves)[\\/].*\.js$|^(graph|curves)\/.*\.js$/;
export const makesNodes = (t) => MAKES.test(t);
// texts: [text] of the library. What the kept types need while they load is added until nothing more comes.
export function keepFor(texts, types) {
  const keep = new Set([...types, ...ALWAYS]), lib = texts.filter(makesNodes);
  for (let before = -1; before !== keep.size;) { before = keep.size; for (const t of lib) for (const n of slimText(t, keep).needs) keep.add(n); }
  return keep;
}

// The names of "import { a, b as c } from '…';" that the rest of the text does not read are taken out, and a statement
// with none left goes (only those of the library: they are read for their names, not for what they do when they load).
// A name that stands anywhere else, a comment or a string too, counts as read.
export function dropImports(t) {
  const d = depths(t), parts = [];
  for (const m of t.matchAll(/^import\s*\{([^}]*)\}\s*from\s*(['"][^'"]+['"]);?[ \t]*\n?/gm)) {
    if (d[m.index] !== 0) continue;
    const rest = t.slice(0, m.index) + t.slice(m.index + m[0].length);
    const specs = m[1].split(',').map((s) => s.trim()).filter(Boolean);
    const used = specs.filter((s) => { const local = s.split(/\s+as\s+/).pop(); return new RegExp(`(^|[^\\w$])${local.replace(/\$/g, '\\$')}(?![\\w$])`).test(rest); });
    if (used.length === specs.length) continue;
    parts.push([m.index, m.index + m[0].length, used.length ? `import { ${used.join(', ')} } from ${m[2]};\n` : '']);
  }
  let out = '', at = 0;
  for (const [a, b, put] of parts) { out += t.slice(at, a) + put; at = b; }
  return parts.length ? out + t.slice(at) : t;
}
// texts: Map path -> text of the runtime (or of the library alone). Gives the texts of the library that change.
export function slimTexts(texts, keep) {
  const out = new Map();
  for (const [path, t] of texts) {
    if (!LIBRARY_PATH.test(path) || !makesNodes(t)) continue;
    const r = slimText(t, keep);
    if (r.gone) out.set(path, dropImports(r.text));
  }
  return out;
}

// ------------------------------------------------------------------ what a work needs
// Every type in a project (its graph, its comps, subnets inside them), with the engines it can become and the node of
// an engine an older graph names (fronts: { ENGINES_OF, ON_VOLUME } of fronts.js). An Adjust node with a volume in it
// runs as "vol" + its name.
export function typesIn(project, NODES, fronts) {
  const seen = new Set();
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (typeof o.type === 'string' && Object.hasOwn(NODES, o.type)) seen.add(o.type); for (const v of Object.values(o)) walk(v); };
  walk(project);
  return withEngines(seen, NODES, fronts);
}
export function withEngines(seen, NODES, { ENGINES_OF, ON_VOLUME }) {
  for (const [front, engines] of Object.entries(ENGINES_OF)) if (seen.has(front) || engines.some((e) => seen.has(e))) { seen.add(front); for (const e of engines) seen.add(e); }
  for (const t of [...seen]) if (Object.hasOwn(NODES, ON_VOLUME + t)) seen.add(ON_VOLUME + t);
  return seen;
}
export const graphsOf = (project) => [project.graph, ...(project.comps || []).map((c) => c.graph)].filter(Boolean);
// What a compile gives, without its functions: the kernels and every number and name.
export const plain = (f) => JSON.stringify(f, (k, v) => (typeof v === 'function' ? undefined : v));

// The types of a work, checked in this library: for a moment NODES (and what compiling reads it as, "also") holds only
// those, a type it is asked for and does not have is written down, every graph of the work is compiled, and it has to give
// what the whole library gives. A type that was missed is added and it is tried again. null: it does not come out the
// same, keep every node. It only takes nodes away for as long as the compile runs, which is not interrupted, and puts
// them back in their order (the library lists them in that order).
export function proveTypes(project, NODES, compile, fronts, { also = [], types = typesIn(project, NODES, fronts) } = {}) {
  const graphs = graphsOf(project), run = (g) => { try { return plain(compile(structuredClone(g))); } catch (e) { return 'throws ' + e.message; } };
  const whole = graphs.map(run), libs = [NODES, ...also];
  for (let round = 0; round < 12; round++) {
    const keep = new Set([...types, ...ALWAYS]), missing = new Set(), saved = libs.map((o) => ({ o, all: Object.entries(o), proto: Object.getPrototypeOf(o) }));
    const record = new Proxy({}, { get(o, k) { if (typeof k === 'string') missing.add(k); return undefined; }, has(o, k) { if (typeof k === 'string') missing.add(k); return false; } });
    let got;
    try {
      for (const { o, all } of saved) { for (const [k] of all) if (!keep.has(k)) delete o[k]; Object.setPrototypeOf(o, record); }
      got = graphs.map(run);
    } finally {
      for (const { o, all, proto } of saved) { Object.setPrototypeOf(o, proto); for (const [k] of all) delete o[k]; for (const [k, v] of all) o[k] = v; }
    }
    const more = [...missing].filter((k) => Object.hasOwn(NODES, k) && !keep.has(k));
    if (!more.length) return got.every((x, i) => x === whole[i]) ? types : null;
    for (const k of more) types.add(k);
    withEngines(types, NODES, fronts);
  }
  return null;
}
