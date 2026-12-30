// bbops live — a Model in centimetres (plan/modelling-cm-29-dec-2026.md).
//
// A Model with space: 'cm' keeps every number inside it in its own cm, as a square canvas 100 cm tall would have them:
// places with 50, 50, 0 its middle, sizes and everything that was in pixels in cm. Its place on the canvas and its scale
// are four knobs of its Input (x, y in % of the width and the height, z, scale: how much of the canvas height one cm is).
// When a graph is built, right after flatten(), every number inside such a Model becomes the number its node takes on the
// canvas it is built for, as if it stood in the middle at scale 1, and its place and scale become a Transform at its
// outputs (toCanvas). A Model without space is left as it is, so old graphs build what they built.
//
// Which number is which is read from the node's own slider: one with "px" is in pixels; one whose help says "% of the
// canvas width" is a place along x (named x) or a size across; "% of the canvas height" a place along y or z (named so)
// or a size. The strokes of a Sculpt (JSON: places x, y, z and a radius) go the same way; an outline is in % of its own
// box and needs nothing.

const SEP = '_'; // (as subnet.js names what is inside a subnet; not imported, so model.js imports nothing of the library)

const PORT = 'p:';

export const PLACE_KNOBS = [
  { name: 'x', v: 50, min: -100, max: 200, soft: [0, 100], tab: 'Place', help: 'where the middle of the Model is on the canvas, in % of the canvas width' },
  { name: 'y', v: 50, min: -100, max: 200, soft: [0, 100], tab: 'Place', help: 'where the middle of the Model is on the canvas, in % of the canvas height' },
  { name: 'z', v: 0, min: -400, max: 400, soft: [-100, 100], tab: 'Place', help: 'how far the middle of the Model is towards you, in % of the canvas height' },
  { name: 'scale', v: 1, min: 0.01, max: 20, soft: [0.1, 4], tab: 'Place', help: 'how large one cm of the Model is on the canvas, in % of its height: 1 makes a part 30 cm tall 30 % of the canvas height, on every canvas' },
];
const KNOB = new Set(PLACE_KNOBS.map((k) => k.name)), KNOB_NAMES = [...KNOB];

// The kind of a number of a node: 'x' | 'y' | 'z' (places), 'h' (a size in % of the height), 'w' (in % of the width),
// 'px' (in pixels), or null (a turn, an amount: as it is).
// A node whose x starts at 50 has a place (x, y, z); one whose x starts at 0 has a move (a Transform), which is a size.
export function kindOf(name, p, all = null) {
  if (!p || typeof p.v !== 'number' || p.choice) return null;
  if (p.px) return 'px';
  const help = p.help || '', placed = ['x', 'y', 'z'].includes(name) && (all?.x?.v ?? 50) === 50;
  if (/% of the canvas width/.test(help)) return name === 'x' && placed ? 'x' : 'w';
  if (/% of the canvas height/.test(help)) return placed && (name === 'y' || name === 'z') ? name : 'h';
  return null;
}

// One number: from cm of the Model to the canvas (way 1), or back (way -1). m: { x, y, z, scale }, wh: W / H, H: CSS pixels.
export function mapOne(kind, v, m, wh, H, way = 1) {
  const s = m.scale;
  if (way > 0) {
    if (kind === 'x') return m.x + (v - 50) * s / wh;
    if (kind === 'y') return m.y + (v - 50) * s;
    if (kind === 'z') return m.z + v * s;
    if (kind === 'h') return v * s;
    if (kind === 'w') return v * s / wh;
    if (kind === 'px') return v * s * H / 100;
    return v;
  }
  if (kind === 'x') return 50 + (v - m.x) * wh / s;
  if (kind === 'y') return 50 + (v - m.y) / s;
  if (kind === 'z') return (v - m.z) / s;
  if (kind === 'h') return v / s;
  if (kind === 'w') return v * wh / s;
  if (kind === 'px') return v * 100 / (s * H);
  return v;
}
const round = (v) => +(+v).toFixed(4);

// The strokes of a Sculpt (one JSON a line) with every place and radius mapped.
export function mapStrokes(text, m, wh, H, way = 1) {
  return String(text || '').split('\n').map((line) => {
    if (!line.trim()) return line;
    let s; try { s = JSON.parse(line); } catch { return line; }
    if (typeof s.radius === 'number') s.radius = round(mapOne('h', s.radius, m, wh, H, way));
    if (Array.isArray(s.points)) s.points = s.points.map((q) => (Array.isArray(q) ? [round(mapOne('x', q[0], m, wh, H, way)), round(mapOne('y', q[1], m, wh, H, way)), round(mapOne('z', q[2], m, wh, H, way)), ...q.slice(3)] : q));
    return JSON.stringify(s);
  }).join('\n');
}

// A track of keys ([{ f, v, … }] or { keys, after }) with its numbers mapped.
const mapTrack = (t, kind, m, wh, H, way) => {
  const one = (k) => (typeof k?.v === 'number' ? { ...k, v: mapOne(kind, k.v, m, wh, H, way) } : k);
  return Array.isArray(t) ? t.map(one) : t?.keys ? { ...t, keys: t.keys.map(one) } : t;
};

// A node (as it is inside the Model) with its numbers mapped. def: its library entry. seen(k, kind): each number that is.
export function mapNode(n, def, m, wh, H, way = 1, seen = null) {
  if (!def?.params) return n;
  let params = null, keys = null;
  for (const [k, p] of Object.entries(def.params)) {
    if (k === 'strokes' && n.type === 'sculpt') { const t = n.params?.strokes; if (t) (params ||= { ...n.params }).strokes = mapStrokes(t, m, wh, H, way); continue; }
    const kind = kindOf(k, p, def.params);
    if (!kind) continue;
    // Only what is written: a number left at its start keeps the start of its node (x 50 and y 50 are the middle either
    // way, and move with the place of the Model; a blend that was never set stays the 20 pixels a new Volume Combine has, on any canvas).
    seen?.(k, kind);
    if (n.keys?.[k]) (keys ||= { ...n.keys })[k] = mapTrack(n.keys[k], kind, m, wh, H, way);
    // (a place at its start moves with the Model all the same)
    const v = n.params?.[k] ?? (way > 0 && ['x', 'y', 'z'].includes(kind) ? p.v : undefined);
    if (typeof v !== 'number') continue;
    (params ||= { ...n.params })[k] = way > 0 ? mapOne(kind, v, m, wh, H, way) : round(mapOne(kind, v, m, wh, H, way));
  }
  return params || keys ? { ...n, ...(params ? { params } : null), ...(keys ? { keys } : null) } : n;
}

// The place and scale of a Model (its knobs, as set).
export const placeOf = (node) => Object.fromEntries(PLACE_KNOBS.map((k) => [k.name, +(node.params?.[k.name] ?? k.v)]));

// The kind of what a knob of a Model feeds: that of the first slider inside it is wired into (a knob "shell" into the
// shell of a Volume Deform is in pixels, so in cm in a Model in cm). wires and nodes: of the level of the knob.
function knobKind(wires, nodes, from, library) {
  for (const w of wires || []) if (w.from[0] === from[0] && w.from[1] === from[1] && w.to[1].startsWith(PORT) && !nodes[w.to[0]]?.cmPlace) { const k = w.to[1].slice(PORT.length), d = library[nodes[w.to[0]]?.type]; const kind = kindOf(k, d?.params?.[k], d?.params); if (kind) return kind; }
  return null;
}

// The flat graph with every number inside a Model in cm on a canvas of W by H CSS pixels. graph.models: from flatten().
// Inside, its cm stand on the canvas as they would with the Model at the middle and scale 1 (1 cm is 1 % of the height):
// so what works around the middle of the canvas (the mirror of a Volume Deform, the box and the lump of a Sculpt) works
// around the middle of the Model. Its own place and scale are one Transform of its volume and one Mesh Transform of its
// mesh, at its outputs, when they are not the middle and 1 (so a Model in the middle has the kernels of the same Model
// made on the canvas).
const MIDDLE = { x: 50, y: 50, z: 0, scale: 1 };
// The line a · v + b that a number of a kind goes through, from cm of a Model in the middle to the canvas.
const lineOf = (kind, wh, H) => { const b = mapOne(kind, 0, MIDDLE, wh, H, 1), a = mapOne(kind, 1, MIDDLE, wh, H, 1) - b; return [a, b]; };
const moved = (m) => m.x !== 50 || m.y !== 50 || m.z !== 0 || m.scale !== 1;
export function toCanvas(graph, library, W, H) {
  const cms = (graph?.models || []).filter((m) => m.space === 'cm');
  if (!cms.length) return graph;
  const nodes = { ...graph.nodes }, said = {};
  let wires = graph.wires;
  // inner Models first: one in cm inside another in cm is mapped into the space of the outer one (a square canvas 100
  // tall), then with it into the canvas
  for (const m of [...cms].sort((a, b) => b.prefix.length - a.prefix.length)) {
    const outer = cms.some((o) => o !== m && m.prefix.startsWith(o.prefix)), wh = outer ? 1 : W / H, h = outer ? 100 : H;
    const keep = outer ? null : (key, kind) => { said[key] = [kind, MIDDLE, wh, h]; };
    for (const id of Object.keys(nodes)) {
      if (!id.startsWith(m.prefix)) continue;
      const n = nodes[id];
      if (cms.some((c) => id.startsWith(c.prefix + c.iid + SEP))) { // a knob (of this Model or of one inside): as what it feeds
        if (n.type !== 'value') continue;
        const kind = knobKind(wires, nodes, [id, 'out'], library);
        if (kind) { nodes[id] = { ...n, params: { ...n.params, value: mapOne(kind, +(n.params?.value ?? 0), MIDDLE, wh, h, 1) } }; keep?.(id + '_value', kind); }
        continue;
      }
      if (n.cmPlace) { // (the place of a Model inside, in the space of this one: only a move across counts in % of the width)
        if (n.type === 'transform') nodes[id] = { ...n, params: { ...n.params, x: (n.params.x || 0) / wh } };
        continue;
      }
      nodes[id] = mapNode(n, library[n.type], MIDDLE, wh, h, 1, keep && ((k, kind) => keep(id + '_' + k, kind)));
    }
    // A wire into such a number (a Pointer, a Drive, a knob fed from outside) brings cm too: its value goes through the
    // same line a · v + b on the way in, as the range of the wire (compile.js: mix(from, to, v)). A knob that is a slider of
    // the Model was mapped above, so its own wire is left as it is.
    wires = wires.map((w) => {
      if (!w.to[0].startsWith(m.prefix) || !w.to[1].startsWith(PORT) || nodes[w.to[0]]?.cmPlace) return w;
      const from = nodes[w.from[0]];
      if (from?.type === 'value' && cms.some((c) => w.from[0].startsWith(c.prefix + c.iid + SEP))) return w;
      const k = w.to[1].slice(PORT.length), d = library[nodes[w.to[0]]?.type], kind = kindOf(k, d?.params?.[k], d?.params);
      const [a, b] = lineOf(kind, wh, h);
      if (a === 1 && b === 0) return w;
      const r = w.range ? [+w.range[0], +w.range[1]] : [0, 1], add = !!w.add;
      return { ...w, range: r.map((v) => a * v + (add ? 0 : b)) }; // (added to its slider: the slider has the b already)
    });
    // its place and scale
    // (keys on its place: the Transform plays them, so the Model moves, and what it hits knows how fast: voltransform.js)
    // (motion: the place of a Model at the top follows its knobs, wired from them, so a drag or a wire moves it at every
    // step without a new build, and what it hits knows how fast; at the middle with nothing wired it has none, as before)
    const at = m.place, pk = m.placeKeys, knob = (k) => m.prefix + m.iid + SEP + k, follows = m.motion === 'always' && !outer;
    const fed = follows && KNOB_NAMES.some((k) => nodes[knob(k)]?.type === 'null' || wires.some((w) => w.to[0] === knob(k)));
    if (!moved(at) && !pk && !fed) continue;
    const keysOf = (mesh) => pk && Object.fromEntries(Object.entries(pk).map(([k, list]) => [k, list.map((key) => ({ ...key, v: k === 'x' ? (+key.v - 50) * (mesh ? wh : 1) : k === 'y' ? +key.v - 50 : +key.v }))]));
    const ends = [['volume', 'transform', { x: at.x - 50, y: at.y - 50, z: at.z, scale: at.scale }, 'source', keysOf(false)],
      ['mesh', 'meshtransform', { x: (at.x - 50) * wh, y: at.y - 50, z: at.z, scale: at.scale }, 'mesh', keysOf(true)]];
    for (const [port, type, params, input, keys] of ends) {
      const nul = m.prefix + m.oid + SEP + port, t = m.prefix + 'cm' + SEP + port;
      if (!nodes[nul] || !wires.some((w) => w.to[0] === nul)) continue;
      nodes[t] = { type, params: follows && type === 'transform' ? { ...params, motion: 'always' } : params, cmPlace: true, ...(keys && !follows ? { keys } : null) };
      wires = [...wires.map((w) => (w.to[0] === nul ? { ...w, to: [t, input] } : w)), { from: [t, 'out'], to: [nul, 'source'] }];
      // (a knob gives the place in % of the canvas, 50 in the middle; the Transform moves from the middle, the Mesh Transform across in % of the height)
      if (follows) for (const k of KNOB_NAMES) if (nodes[knob(k)]) { const across = type === 'meshtransform' ? wh : 1, range = k === 'x' ? [-50 * across, -49 * across] : k === 'y' ? [-50, -49] : null;
        wires.push({ from: [knob(k), 'out'], to: [t, PORT + k], ...(range ? { range } : null) }); }
    }
  }
  return { ...graph, nodes, wires, cmSize: [W, H], cmKeys: said };
}

// What the page or the studio says of numbers while it runs (a slider, keys), with those inside a Model in cm from cm to
// the canvas, as toCanvas did when it was built (cmKeys: { key: [kind, place, wh, H] }). keyed: these are tracks.
// (Only the numbers of a Model at the top: one inside another in cm is built again by the studio.)
export function keysToCanvas(cmKeys, params, keyed = false) {
  let out = null;
  for (const [k, v] of Object.entries(params || {})) {
    const c = cmKeys[k];
    if (!c) continue;
    const to = keyed ? (v ? mapTrack(v, c[0], c[1], c[2], c[3], 1) : v) : typeof v === 'number' ? mapOne(c[0], v, c[1], c[2], c[3], 1) : v;
    (out ||= { ...params })[k] = to;
  }
  return out || params;
}

// The Model node in cm, from what it is on a canvas of W by H CSS pixels (Convert to cm): its numbers inside, its place
// and scale such that it stands where it stood. Inner Models that are in cm already stay as they are.
// renamed: filled with the knobs of its own that had the name of a place knob (x, y, z, scale), old name -> new one: they
// keep what they do under the new name (and the wires into them outside are for the caller: edit.js modelInCm).
export function modelToCm(node, library, W, H, renamed = {}) {
  if (node?.space === 'cm' || !node?.graph) return node;
  node = ownKnobsAside(node, renamed);
  const m = { x: 50, y: 50, z: 0, scale: 1 }, wh = W / H;
  const graph = { ...node.graph, nodes: {} };
  for (const [id, n] of Object.entries(node.graph.nodes || {})) {
    if (n.type === 'subin') {
      const knobs = [...(n.knobs || []).filter((k) => !KNOB.has(k.name)), ...PLACE_KNOBS.map((k) => ({ ...k }))];
      graph.nodes[id] = { ...n, knobs };
      continue;
    }
    graph.nodes[id] = n.graph && n.space !== 'cm' && n.kind !== 'model' ? convertInside(n, library, m, wh, H) : mapNode(n, library[n.type], m, wh, H, -1);
  }
  // the knobs of the Model that feed a number inside it: their values (and their ranges) in cm too
  const inn = Object.entries(node.graph.nodes || {}).find(([, n]) => n.type === 'subin'), params = { ...(node.params || {}) };
  if (inn) {
    const [iid, n] = inn, knobs = graph.nodes[iid].knobs.map((k) => {
      if (KNOB.has(k.name)) return k;
      const kind = knobKind(node.graph.wires, node.graph.nodes, [iid, k.name], library);
      if (!kind) return k; // (a place fed by a knob is a place in cm as well: on a canvas that is not square x changes)
      if (params[k.name] !== undefined) params[k.name] = round(mapOne(kind, +params[k.name], m, wh, H, -1));
      const to = (v) => (typeof v === 'number' ? round(mapOne(kind, v, m, wh, H, -1)) : v);
      return { ...k, v: to(k.v), min: to(k.min), max: to(k.max), ...(k.soft ? { soft: k.soft.map(to) } : null), ...(kind === 'px' && k.help ? { help: k.help.replace(/in pixels/g, 'in cm') } : null) };
    });
    graph.nodes[iid] = { ...n, knobs };
  }
  return { ...node, space: 'cm', graph, params: { ...params, ...Object.fromEntries(PLACE_KNOBS.map((k) => [k.name, m[k.name]])) } };
}
// A knob of the Model's own named x, y, z or scale (the names its place and scale take in cm): another name, with its
// wires inside, its value and its keys.
function ownKnobsAside(node, renamed) {
  const inn = Object.entries(node.graph.nodes || {}).find(([, n]) => n.type === 'subin');
  const clash = inn && (inn[1].knobs || []).filter((k) => KNOB.has(k.name));
  if (!clash?.length) return node;
  const [iid, n] = inn, taken = new Set((n.knobs || []).map((k) => k.name));
  for (const k of clash) { let i = 2; while (taken.has(`${k.name}${i}`)) i++; renamed[k.name] = `${k.name}${i}`; taken.add(renamed[k.name]); }
  const to = (name) => renamed[name] ?? name, move = (o) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [to(k), v])) : o);
  const wires = (node.graph.wires || []).map((w) => (w.from[0] === iid && renamed[w.from[1]] ? { ...w, from: [iid, renamed[w.from[1]]] } : w));
  const nodes = { ...node.graph.nodes, [iid]: { ...n, knobs: n.knobs.map((k) => (renamed[k.name] ? { ...k, name: renamed[k.name] } : k)) } };
  return { ...node, graph: { ...node.graph, nodes, wires }, ...(node.params ? { params: move(node.params) } : null), ...(node.keys ? { keys: move(node.keys) } : null) };
}
// (a plain subnet inside a Model: its nodes are in the space of the Model too)
function convertInside(n, library, m, wh, H) {
  const g = { ...n.graph, nodes: {} };
  for (const [id, k] of Object.entries(n.graph.nodes || {})) g.nodes[id] = k.graph ? convertInside(k, library, m, wh, H) : mapNode(k, library[k.type], m, wh, H, -1);
  return { ...n, graph: g };
}

// Whether a graph (or a comp of it) holds a Model in cm somewhere: then it is built for the size of its canvas.
export function hasCm(graph) {
  for (const n of Object.values(graph?.nodes || {})) if (n?.space === 'cm' || (n?.graph && hasCm(n.graph))) return true;
  return false;
}
