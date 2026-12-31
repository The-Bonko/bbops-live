// bbops live — a graph written as JavaScript (plan/graph-builder-syntax.md). For an agent, or anybody, who thinks in code
// but lands in a graph that a person steers: every call is an edit of edit.js, and a wrong name or type fails on the
// line that has it, with what is there.
//
//   const g = graph({ format: '1280x720' });
//   const n = g.add('noise', { scale: 4 }), b = g.add('blur', { radius: 3 }, { id: 'soft' }), o = g.add('output');
//   g.wire(n.out, b.source); g.wire(b, o); g.wire(lfo.out, b.p.radius, [1, 10]);
//   b.set({ radius: 5 }); g.remove(b);
//   const file = g.done();            // { format: 2, nodes, wires, … }
//
// Running JavaScript cannot see the name of a const: an id is given in the third argument ({ id }) or made (blur1). A
// script read as data (script.js, W) takes the name of the const as the id: fromScript(text) does that.
import { describe } from './nodes.js';
import { levelOf, addNode, connect, setParam, removeNodes, shapeWire, pathOf } from './edit.js';
import { inferTypes, converts } from './types.js';
import { placeAll } from './chain.js';

const LIB = describe();
const near = (k, names) => { const l = names.filter((x) => x.startsWith(k.slice(0, 2)) || k.startsWith(x.slice(0, 2))); return (l.length ? l : names).slice(0, 8).join(', '); };
const PORT = Symbol('port');

// opts: what a graph holds beside its nodes (format, detail, …); library: another library than the one of nodes.js.
// (comp and name: the comp a graph is in a project, as W writes it; the rest goes into the file beside the nodes)
export function graph(opts = {}, library = LIB, root = (({ comp, name, ...rest }) => ({ format: 2, ...rest, nodes: {}, wires: [] }))(opts), path = []) {
  const at = () => levelOf(root, path, library), handles = new Map();
  const handle = (id) => {
    if (handles.has(id)) return handles.get(id);
    const d = library[root && at().g.nodes[id].type], h = { id, type: at().g.nodes[id].type };
    const port = (name, side) => ({ [PORT]: true, node: id, name, side });
    for (const o of d.out || []) h[o] = port(o, 'out');
    for (const i of d.in || []) if (!(i.name in h)) h[i.name] = port(i.name, 'in');
    // (a Subnet has the knobs of its Input as sliders too: what the script writer writes as subnet.p.amount)
    const knob = (k) => Object.values(at().g.nodes[id].graph?.nodes || {}).some((q) => q.type === 'subin' && (q.knobs || []).some((x) => x.name === k));
    h.p = new Proxy({}, { get: (_, k) => { if (typeof k !== 'string') return undefined; if (!d.params?.[k] && !knob(k)) throw new Error(`${d.title} has no slider "${k}": ${near(k, Object.keys(d.params || {}))}`); return port('p:' + k, 'in'); } });
    h.set = (params) => { for (const [k, v] of Object.entries(params)) check(id, k, v); return h; };
    if (d.type === 'subnet' || at().g.nodes[id].graph) h.inside = graph(opts, library, root, [...path, id]);
    // (a port that is not there: say which are)
    const ports = [...(d.out || []), ...(d.in || []).map((i) => i.name)];
    // (the Input and Output of a Subnet: their ports are its knobs and the ports they were given)
    const own = (k) => {
      const n = at().g.nodes[id], has = (l) => (l || []).some((q) => q.name === k);
      if (/^sub(in|out)$/.test(n.type)) return has(n.ports) || has(n.knobs) ? port(k, n.type === 'subin' ? 'out' : 'in') : null;
      if (n.type === 'subnet' && n.graph) { const inner = Object.values(n.graph.nodes || {}); // (a Subnet: the ports of its Output and Input inside)
        if (inner.some((q) => q.type === 'subout' && has(q.ports))) return port(k, 'out');
        if (inner.some((q) => q.type === 'subin' && has(q.ports))) return port(k, 'in'); }
      return null;
    };
    const safe = new Proxy(h, { get: (t, k) => { if (k in t || typeof k !== 'string' || k === 'then' || k === 'toJSON') return t[k]; if (own(k)) return own(k); throw new Error(`${d.title} (${id}) has no port "${k}": ${ports.join(', ') || 'none'}`); } });
    handles.set(id, safe);
    return safe;
  };
  const check = (id, k, v) => {
    const d = library[at().g.nodes[id].type], p = d.params?.[k];
    if (!p) throw new Error(`${d.title} (${id}) has no slider "${k}": ${near(k, Object.keys(d.params || {}))}`);
    if (p.choice && !p.choice.map(String).includes(String(v))) throw new Error(`${d.title} (${id}): "${k}" is one of ${p.choice.join(', ')}, not "${v}"`);
    if (typeof p.v === 'number' && typeof v === 'number' && (v < (p.min ?? -Infinity) || v > (p.max ?? Infinity))) throw new Error(`${d.title} (${id}): "${k}" goes from ${p.min} to ${p.max}, not ${v}`);
    if (!setParam(at(), id, k, v)) throw new Error(`${d.title} (${id}): "${k}" cannot be ${JSON.stringify(v)}`);
  };
  const end = (x, side) => {
    if (x?.[PORT]) { if (x.side !== side && !(side === 'in' && x.name.startsWith('p:'))) throw new Error(`${x.node}.${x.name} is an ${x.side}put, not an ${side}put`); return [x.node, x.name]; }
    if (x?.id && at().g.nodes[x.id]) return [x.id, null];
    throw new Error(`not a node or a port: ${String(x)}`);
  };
  const self = {
    add(type, params = {}, { id, x, y, title, why, block, name, ports, knobs } = {}) {
      const d = library[type];
      if (!d) throw new Error(`there is no node "${type}": ${near(type, Object.keys(library).filter((k) => !library[k].hidden))}`);
      const a = at(), made = addNode(a, type, x ?? 0, y ?? 0);
      let nid = made;
      if (id && id !== made) { if (a.g.nodes[id]) throw new Error(`there is a node "${id}" already`); a.g.nodes[id] = a.g.nodes[made]; delete a.g.nodes[made]; nid = id; const was = pathOf(a, made); if (root.camera === was) root.camera = pathOf(a, nid); }
      if (x === undefined && y === undefined) a.g.nodes[nid].unplaced = true;
      if (title) a.g.nodes[nid].title = title;
      if (block) a.g.nodes[nid].block = block;
      if (why) a.g.nodes[nid].why = why;
      if (name) a.g.nodes[nid].name = name;
      if (ports) a.g.nodes[nid].ports = ports;
      if (knobs) a.g.nodes[nid].knobs = knobs; // (the sliders of a Subnet Input: { name, v, min, max, help })
      // (a Subnet: its sliders are the knobs of its Input, made after it: their values as they are)
      for (const [k, v] of Object.entries(params)) if (type === 'subnet' && !d.params?.[k]) (a.g.nodes[nid].params ||= {})[k] = v; else check(nid, k, v);
      return handle(nid);
    },
    wire(from, to, range, { add, delay } = {}) {
      let [fid, fport] = end(from, 'out'), [tid, tport] = end(to, 'in');
      const a = at(), t = inferTypes(a.g, library), fd = library[a.g.nodes[fid].type], td = library[a.g.nodes[tid].type];
      fport ??= fd.out?.[0];
      if (!fport) throw new Error(`${fd.title} (${fid}) has no output`);
      const ft = t.out(fid, fport).type;
      if (!tport) {
        const free = (td.in || []).filter((i) => !a.g.wires.some((w) => w.to[0] === tid && w.to[1] === i.name));
        tport = (free.find((i) => i.type === ft || i.type === 'any') || free[0])?.name;
        if (!tport) throw new Error(`${td.title} (${tid}) has no free input`);
      }
      if (!connect(a, [fid, fport], [tid, tport])) {
        const want = t.wants(tid, tport)?.type;
        throw new Error(`${fd.title}.${fport} (${ft}) does not go into ${td.title}.${tport} (${want || 'no such input'})` + (want && converts(ft, want) ? `: put a Convert between them` : ''));
      }
      if (range || add || delay) { const w = a.g.wires.find((x) => x.to[0] === tid && x.to[1] === tport); shapeWire(w, { range: range || undefined, add, delay }); }
      return self;
    },
    remove(...nodes) { removeNodes(at(), nodes.map((h) => h.id ?? h)); for (const h of nodes) handles.delete(h.id ?? h); return self; },
    comp: opts.comp ?? null, name: opts.name ?? null,
    node: (id) => { if (!at().g.nodes[id]) throw new Error(`there is no node "${id}"`); return handle(id); },
    done({ place = true } = {}) {
      const out = structuredClone(root);
      (function clean(g) { for (const n of Object.values(g.nodes || {})) { if (place && n.unplaced) delete n.x, delete n.y; delete n.unplaced; if (n.graph) clean(n.graph); } })(out);
      if (place) { try { placeAll(out); } catch { /* the studio lays it out when it opens */ } }
      return out;
    },
  };
  return self;
}

// A script in these calls, read as data (script.js): the names of the consts are the ids, a loop is refused with its line.
export async function fromScript(text, library = LIB) {
  const { applyScript } = await import('./script.js');
  return applyScript({ format: 2, nodes: {}, wires: [] }, text, { library }).graph;
}
