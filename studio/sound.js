// bbops live studio — what the page told about its sound: the table of every Audio In, the columns of every block
// behind it (Band, Onset, Beat, Sections) and their marks (runtime/src/core/audio.js). The curves on the nodes, the
// waveform on an Audio In and the Audio view read it here.
//
// A column is a number at every step of its file. Which step of the file a step of the timeline is, follows from
// "start" and "end" of the Audio In, exactly as the kernel does it (graph/audio.js).
//
// A block can sit inside a subnet and still listen to an Audio In outside it: sourceOf() goes up through the inputs of
// subnets to the Audio In, and listenersOf() goes down from an Audio In into every subnet its sound goes into.

import { FPS } from '../runtime/src/core/audiotable.js';
import { COLUMNS } from '../runtime/src/graph/audio.js';
import { insideOf, levelAt, SEP } from '../runtime/src/graph/subnet.js';

const of = (node, lib, k) => node?.params?.[k] ?? lib.audioin.params[k].v;
// The step of the file at a step of the timeline, or -1 when there is no sound there.
export function fileStep(f, node, lib, n) {
  if (!n) return -1;
  const k = Math.floor((f / FPS + +of(node, lib, 'start')) * FPS + 0.5);
  return of(node, lib, 'end') === 'loop' ? ((k % n) + n) % n : Math.min(Math.max(k, 0), n - 1);
}

// The Audio In inside an Audio Hub (graph/recipes.js) with id on the level at path, as sourceOf gives it; owner: the
// Audio Hub, whose parameters are those of that Audio In.
export function hubIn(root, path, id, lib) {
  const at = root && levelAt(root, path, lib), hub = at?.g.nodes[id];
  if (hub?.type !== 'audiohub') return null;
  const inner = insideOf(hub, lib);
  return inner?.nodes.a ? { id: 'a', path: [...path, id], flat: at.prefix + id + SEP + 'a', node: inner.nodes.a, owner: hub } : null;
}

// The Audio In whose sound comes into "port" of node id, on the level at path: { id, path, flat, node }, or null.
export function sourceOf(root, path, id, lib, port = 'audio') {
  const at = root && levelAt(root, path, lib);
  if (!at?.g) return null;
  const w = (at.g.wires || []).find((x) => x.to[0] === id && x.to[1] === port), n = w && at.g.nodes[w.from[0]];
  if (!n) return null;
  if (n.type === 'audioin' && w.from[1] === 'audio') return { id: w.from[0], path, flat: at.prefix + w.from[0], node: n };
  if (n.type === 'audiohub' && w.from[1] === 'audio') return hubIn(root, path, w.from[0], lib);
  if (n.type === 'subin' && path.length) return sourceOf(root, path.slice(0, -1), path[path.length - 1], lib, w.from[1]);
  return null;
}

// Every block that listens to the Audio In inId on the level at path, on this level or inside a subnet:
// [{ id, path, prefix, flat, g, node }].
export function listenersOf(root, path, inId, lib) {
  const found = [], seen = new Set();
  const follow = (path, from, port) => {
    const at = root && levelAt(root, path, lib), key = path.join('/') + '|' + from + '|' + port;
    if (!at?.g || seen.has(key)) return;
    seen.add(key);
    for (const w of at.g.wires || []) {
      if (w.from[0] !== from || w.from[1] !== port) continue;
      const n = at.g.nodes[w.to[0]];
      if (!n) continue;
      if ((COLUMNS[n.type] || n.type === 'spectrum') && w.to[1] === 'audio') { found.push({ id: w.to[0], path, prefix: at.prefix, flat: at.prefix + w.to[0], g: at.g, node: n }); continue; }
      const inner = insideOf(n, lib);
      if (inner) for (const [k, m] of Object.entries(inner.nodes || {})) if (m.type === 'subin') follow([...path, w.to[0]], k, w.to[1]); // a subnet: on from its input of the same name
    }
  };
  follow(path, inId, 'audio');
  return found;
}

export function createSounds() {
  const tables = new Map(), columns = new Map(), marks = new Map(), live = new Map(), lately = new Map(); // flat id of an Audio In -> table; "<flat>.<out>" -> numbers; flat -> marks; flat -> { from, recording, hears }
  let version = 0;
  return {
    // A message "sounds" from the page.
    heard(m) {
      if (m.tables) { tables.clear(); for (const [k, t] of Object.entries(m.tables)) tables.set(k, t); }
      columns.clear(); for (const [k, c] of Object.entries(m.columns || {})) columns.set(k, c);
      marks.clear(); for (const [k, c] of Object.entries(m.marks || {})) marks.set(k, c);
      live.clear(); for (const [k, c] of Object.entries(m.live || {})) live.set(k, c);
    },
    // A message "livesound": what the live Audio In nodes heard lately.
    heardLive(m) {
      for (const [k, c] of Object.entries(m.inputs || {})) lately.set(k, c);
      version++;
      version++;
    },
    get version() { return version; },
    table: (flat) => tables.get(flat) || null,
    column: (flat, out) => columns.get(flat + '.' + out) || null,
    marks: (flat) => marks.get(flat) || null,
    live: (flat) => live.get(flat) || null,
    lately: (flat) => lately.get(flat) || null,
    fileStep,
    // What a block on the level at path gave lately when its Audio In listens live: { values (the newest last), k },
    // or null for a file.
    liveColumn(root, path, id, lib, out) {
      const at = root && levelAt(root, path, lib), n = at?.g.nodes[id];
      if (!n || !COLUMNS[n.type]) return null;
      out ??= COLUMNS[n.type][0];
      const src = n.type === 'audioin' ? { flat: at.prefix + id, node: n } : sourceOf(root, path, id, lib);
      if (!src || !['mic', 'page'].includes(src.node.params?.from)) return null;
      const L = lately.get(src.flat), v = L?.columns[at.prefix + id + '.' + out];
      return v ? { values: v, k: L.k } : null;
    },
    // For aheadOf (graph/ahead.js) on the level at path: (id, out) -> frame -> number, or null.
    ahead(root, path, lib) {
      const at = root && levelAt(root, path, lib);
      return (id, out) => {
        const n = at?.g.nodes[id];
        if (!n || !COLUMNS[n.type]) return null;
        out ??= COLUMNS[n.type][0];
        if (n.type === 'audioin') {
          const col = out === 'level' && columns.get(at.prefix + id + '.level');
          return col ? (f) => { const k = fileStep(f, n, lib, col.length); return k < 0 ? 0 : col[k] * +of(n, lib, 'gain'); } : null;
        }
        const src = sourceOf(root, path, id, lib), col = columns.get(at.prefix + id + '.' + out);
        if (!col || !src) return null;
        const gain = n.type === 'band' ? +(n.params?.gain ?? lib.band.params.gain.v) * +of(src.node, lib, 'gain') : 1;
        return (f) => { const k = fileStep(f, src.node, lib, col.length); return k < 0 ? 0 : col[k] * gain; };
      };
    },
  };
}
