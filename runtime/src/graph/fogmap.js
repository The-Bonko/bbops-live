// bbops live — the shapes of "world" as each lamp of a Fog sees them: one map per lamp in place of a walk per step of air.
//
// A Fog in "lit air" with shapes in "world" keeps the light of a lamp out of the air behind them: every step of every
// ray through the air walked to each lamp for that (airShadow in fog.js), so the beams cost steps x lamps x walk per
// pixel. With "beam shadows" on map a hidden node, put in by resolveFogMap() before compiling, has every lamp walk once:
//
//   fogmap   FOG_MAP x FOG_MAP rays per lamp (FOG_LAMPS lamps side by side), each from the lamp until it meets a shape
//            of "world" (fogRays, below; the node takes the world and the Light of the Fog), keeping how far that is. A lamp with a place sees all around
//            it (an octahedron, as smokemap.js has it); a sun looks along its light at the box of the world.
//
//            Then, by jump flooding (nine rounds, each half as far), every ray finds the nearest ray that met a shape.
//
// A step of air is then dark when it lies behind what the four rays around it met (each as much as it lies near it), and
// beside a shape as dark as the walk makes it: how far its ray passes the nearest shape (the angle to that ray, times how
// far that shape is), against how far behind the shape it is. Lamps after the fourth keep the walk. Nothing is left to
// chance: the same step gives the same picture.

import { FRAME, smokeBox } from './smokemap.js';

export const FOG_MAP = 512;
export const FOG_LAMPS = 4;
// The smoke of a Volume Render that shares a lamp with the Fog, as each lamp sees it: coarser, as smoke is soft.
export const FOG_SMOKE = 256;

// Where the ray o, d goes through the box of the smoke: from, to (to below from: it misses it).
const smokeSpan = (c) => c.fn('fogSmokeSpan', 'vec2f', () => `${smokeBox(c, 'smoke')}  let way: vec3f = d + vec3f(0.00000137);
  let ta: vec3f = (lo - o) / way;
  let tb: vec3f = (lo + size - o) / way;
  return vec2f(max(max(min(ta.x, tb.x), max(min(ta.y, tb.y), min(ta.z, tb.z))), 0.0), min(max(ta.x, tb.x), min(max(ta.y, tb.y), max(ta.z, tb.z))));`, ', o: vec3f, d: vec3f');

// The ray of the smoke map at p (in its cells): where along it the smoke starts, where half of it lies behind, where it
// ends, and how much light it takes in all (x, y, z, w; w 0: none). The same rays as those of the world (fogRays).
function smokeRays(c, lamps) {
  const list = lamps.slice(0, FOG_LAMPS), rho = c.vol('smoke', 'density');
  return `  let tile: i32 = i32(floor(p.x / ${FOG_SMOKE}.0));
  var la: vec4f = vec4f(0.0);
  var lc: vec4f = vec4f(0.0);
${list.map(([a, , cc], k) => `  if (tile == ${k}) { la = ${a}; lc = ${cc}; }
`).join('')}  if (tile >= ${list.length} || lc.y < 0.5) { return vec4f(0.0); }
${smokeBox(c, 'world')}${FRAME}  let u: vec2f = (vec2f(p.x - f32(tile) * ${FOG_SMOKE}.0, p.y) / ${FOG_SMOKE}.0) * 2.0 - 1.0;
  var o: vec3f = eye;
  var d: vec3f = w;
  if (sun) { o = eye + (a * u.x + b * u.y) * fit.x; }
  else {
    var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
    if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
    l = normalize(l);
    d = a * l.x + b * l.y + w * l.z;
  }
  let span: vec2f = ${smokeSpan(c)}(p, o, d);
  if (span.y <= span.x) { return vec4f(0.0); }
  let many: i32 = clamp(i32(U.shadow), 24, 96);
  let stride: f32 = (span.y - span.x) / f32(many);
  var sum: f32 = 0.0;
  var first: f32 = -1.0;
  var last: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) {
    let v: f32 = max(${rho}(o + d * (span.x + stride * (f32(k) + 0.5))).x, 0.0);
    if (v > 0.0) { if (first < 0.0) { first = span.x + stride * f32(k); } last = span.x + stride * f32(k + 1); }
    sum = sum + v;
  }
  if (sum <= 0.0) { return vec4f(0.0); }
  // (a second walk: where half of the smoke is passed, the smoke taken as even within each step)
  var passed: f32 = last;
  var got: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) {
    let v: f32 = max(${rho}(o + d * (span.x + stride * (f32(k) + 0.5))).x, 0.0);
    if (v > 0.0 && got + v >= 0.5 * sum) { passed = span.x + stride * (f32(k) + clamp((0.5 * sum - got) / v, 0.0, 1.0)); break; }
    got = got + v;
  }
  return vec4f(first, passed, last, sum * stride * max(${c.u('loss')}, 0.0) / (0.1 * U.grid.y));`;
}

// The ray of the map at p (in its cells). lamps: [a, b, c] of every lamp, kernel text.
export function fogRays(c, lamps) {
  const list = lamps.slice(0, FOG_LAMPS);
  return `  let tile: i32 = i32(floor(p.x / ${FOG_MAP}.0));
  var la: vec4f = vec4f(0.0);
  var lc: vec4f = vec4f(0.0);
${list.map(([a, , cc], k) => `  if (tile == ${k}) { la = ${a}; lc = ${cc}; }
`).join('')}  if (tile >= ${list.length} || lc.y < 0.5) { return vec4f(1000000.0); }
${smokeBox(c, 'world')}${FRAME}  let u: vec2f = (vec2f(p.x - f32(tile) * ${FOG_MAP}.0, p.y) / ${FOG_MAP}.0) * 2.0 - 1.0;
  var o: vec3f = eye;
  var d: vec3f = w;
  var t: f32 = 1.0;
  var far: f32 = 2.0 * (U.grid.x + U.grid.y);
  if (sun) { o = eye + (a * u.x + b * u.y) * fit.x; t = 0.0; far = 2.0 * big; }
  else {
    var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
    if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
    l = normalize(l);
    d = a * l.x + b * l.y + w * l.z;
  }
  // (the walk of airShadow, as long as the light goes: where it first goes into a shape)
  let many: i32 = clamp(i32(U.shadow) * 2, 32, 256);
  for (var k: i32 = 0; k < many; k++) {
    if (t >= far) { break; }
    let gap: f32 = ${c.vol('world')}(o + d * t).x;
    if (gap < 0.0) { return vec4f(t); }
    t = t + clamp(gap, 0.75, 0.1 * far);
  }
  return vec4f(1000000.0);`;
}

// (the way of a cell of the map of a lamp with a place)
const wayOf = (c) => c.fn('fogMapWay', 'vec3f', () => `  let u: vec2f = (cell + 0.5) / ${FOG_MAP}.0 * 2.0 - 1.0;
  var l: vec3f = vec3f(u, 1.0 - abs(u.x) - abs(u.y));
  if (l.z < 0.0) { l = vec3f((1.0 - abs(u.yx)) * vec2f(select(-1.0, 1.0, u.x >= 0.0), select(-1.0, 1.0, u.y >= 0.0)), l.z); }
  l = normalize(l);
  return a * l.x + b * l.y + w * l.z;`, ', cell: vec2f, a: vec3f, b: vec3f, w: vec3f');

// Kernel text for fog.js: how much of lamp la, lc (number k) reaches place at of the air, between 0 and 1.
export function fogMapLit(c) {
  return c.fn('fogMapLit', 'f32', () => `${smokeBox(c, 'world')}${FRAME}  var t: f32 = length(at - eye);
  var m: vec2f = vec2f(0.0);
  if (sun) {
    t = dot(at - eye, w);
    m = vec2f(dot(at - eye, a), dot(at - eye, b)) / fit.x;
    if (max(abs(m.x), abs(m.y)) > 1.0) { return 1.0; } // (beside the box of the world: nothing in the way)
  } else {
    let v: vec3f = vec3f(dot(at - eye, a), dot(at - eye, b), dot(at - eye, w));
    let n: vec3f = v / max(abs(v.x) + abs(v.y) + abs(v.z), 0.000001);
    m = n.xy;
    if (n.z < 0.0) { m = (1.0 - abs(n.yx)) * vec2f(select(-1.0, 1.0, n.x >= 0.0), select(-1.0, 1.0, n.y >= 0.0)); }
  }
  let q: vec2f = (m * 0.5 + 0.5) * ${FOG_MAP}.0 - 0.5;
  let cell: vec2f = clamp(floor(q), vec2f(0.0), vec2f(${FOG_MAP - 2}.0));
  let f: vec2f = clamp(q - cell, vec2f(0.0), vec2f(1.0));
  let base: vec2f = cell + vec2f(f32(tile) * ${FOG_MAP}.0, 0.0) + 0.5;
  // (a cell of the map further on lies as much wider: so much before the shape still counts as in front of it)
  let slack: f32 = 1.0 + select(t * 4.0 / ${FOG_MAP}.0, fit.x * 4.0 / ${FOG_MAP}.0, sun);
  // (each of the four rays around, as much as it lies near: dark behind what it met, and beside the nearest ray that met a
  // shape as dark as the walk makes it: how far this way passes that shape, against how far behind it this is)
  let wide: f32 = 0.02 + 0.5 * max(lc.x, 0.0);
  var all: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    let v: vec4f = ${c.in('fogMap', 'base + vec2f(f32(k & 1), f32(k >> 1))')};
    var open: f32 = select(0.0, 1.0, t <= v.w + slack);
    if (open > 0.0 && v.z > 0.0 && t > v.y + slack) {
      let o: f32 = clamp(v.x * select(v.y, 1.0, sun) / (wide * (t - v.y) + 0.5), 0.0, 1.0);
      open = o * o * (3.0 - 2.0 * o);
    }
    all = all + open * mix(1.0 - f.x, f.x, f32(k & 1)) * mix(1.0 - f.y, f.y, f32(k >> 1));
  }
${c.wired('fogSmoke') ? `  // (and the smoke of a Volume Render on the way: the four rays of its map around, each read at this distance, the smoke
  // taken as even between where it starts, where half of it is passed and where it ends)
  let qs: vec2f = (m * 0.5 + 0.5) * ${FOG_SMOKE}.0 - 0.5;
  let cs: vec2f = clamp(floor(qs), vec2f(0.0), vec2f(${FOG_SMOKE - 2}.0));
  let fs: vec2f = clamp(qs - cs, vec2f(0.0), vec2f(1.0));
  let bs: vec2f = cs + vec2f(f32(tile) * ${FOG_SMOKE}.0, 0.0) + 0.5;
  var through: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    let v: vec4f = ${c.in('fogSmoke', 'bs + vec2f(f32(k & 1), f32(k >> 1))')};
    var part: f32 = 0.0;
    if (v.w > 0.0 && t > v.x) {
      part = select(0.5 + 0.5 * clamp((t - v.y) / max(v.z - v.y, 0.0001), 0.0, 1.0), 0.5 * (t - v.x) / max(v.y - v.x, 0.0001), t < v.y);
    }
    through = through + exp(-v.w * part) * mix(1.0 - fs.x, fs.x, f32(k & 1)) * mix(1.0 - fs.y, fs.y, f32(k >> 1));
  }
  all = all * through;
` : ''}  return all;`, ', at: vec3f, la: vec4f, lc: vec4f, tile: i32');
}

const FLOODS = Math.log2(FOG_MAP);
// Round i of the flood: x, y the nearest ray that met a shape (below 0: none yet), z how far that one went, w how far this
// one went. Round 0 starts from the rays themselves; the last gives x how far the nearest lies (for a lamp with a place per
// unit of how far it went), y how far it went, z 1 where there is one (-1 where none), w how far this one went.
const flood = (c, i, lamps) => {
  c.read(c.grid + '_h');
  const hit = `${c.grid}_hRaw(c).x`;
  if (i === 0) return `  let own: f32 = ${hit};
  if (own < 100000.0) { return vec4f(f32(c.x), f32(c.y), own, own); }
  return vec4f(-1.0, -1.0, 0.0, own);`;
  const from = (FLOODS - i + 1) % 2 === 0 ? c.grid : c.grid + '_b', far = FOG_MAP >> i;
  c.read(from);
  return `  let tile: i32 = c.x / ${FOG_MAP};
  var best: vec4f = vec4f(-1.0, -1.0, 0.0, ${hit});
  var near: f32 = 1000000000.0;
  for (var k: i32 = 0; k < 9; k++) {
    let q: vec2i = c + (vec2i(k % 3, k / 3) - vec2i(1)) * ${far};
    if (q.x < tile * ${FOG_MAP} || q.x >= (tile + 1) * ${FOG_MAP} || q.y < 0 || q.y >= ${FOG_MAP}) { continue; }
    let v: vec4f = ${from}Raw(q);
    if (v.x < 0.0) { continue; }
    let e: vec2f = v.xy - vec2f(c);
    let d: f32 = dot(e, e);
    if (d < near) { near = d; best = vec4f(v.xyz, best.w); }
  }
${i === FLOODS ? `  // (the last round: how far the nearest ray lies from this one, per unit of how far it went for a lamp with a place)
  if (best.x < 0.0) { return vec4f(0.0, 0.0, -1.0, best.w); }
${lampOf(lamps)}${smokeBox(c, 'world')}${FRAME}  let here: vec2f = vec2f(f32(c.x - tile * ${FOG_MAP}), f32(c.y));
  let other: vec2f = best.xy - vec2f(f32(tile) * ${FOG_MAP}.0, 0.0);
  var gap: f32 = length(other - here) * 2.0 / ${FOG_MAP}.0 * fit.x;
  if (!sun) { gap = length(cross(${wayOf(c)}(p, here, a, b, w), ${wayOf(c)}(p, other, a, b, w))); }
  return vec4f(gap, best.z, 1.0, best.w);` : '  return best;'}`;
};
// (lamp la, lc of the tile of this cell)
const lampOf = (lamps) => { const list = lamps.slice(0, FOG_LAMPS); return `  var la: vec4f = vec4f(0.0);
  var lc: vec4f = vec4f(0.0);
${list.map(([a, , cc], k) => `  if (tile == ${k}) { la = ${a}; lc = ${cc}; }
`).join('')}`; };
// lampsOf: the lamps of a reader, from nodes.js.
export const fogMapNode = (lampsOf) => ({
  hidden: true, group: 'Utility', title: 'Fog Map', help: 'The shapes of the world as each lamp of a Fog sees them: how far a ray from the lamp goes before it meets one.',
  in: [{ name: 'world', type: 'volume' }, { name: 'light', type: 'light' }, { name: 'smoke', type: 'volume' }], types: { out: 'value', smoke: 'value' },
  params: { loss: { v: 0, min: 0, max: 1000, help: 'how fast the smoke takes light: the density of the Volume Render times its shadow' } },
  hold: {
    prec: 'f32',
    scale: () => 1,
    steps: (c0) => [...(c0.wired('smoke') ? [{ to: 's', size: [FOG_SMOKE * FOG_LAMPS, FOG_SMOKE], body: (c) => { c.lib('lights'); return smokeRays(c, lampsOf(c, '0.3')); } }] : []),
      { to: 'h', size: [FOG_MAP * FOG_LAMPS, FOG_MAP], body: (c) => { c.lib('lights'); return fogRays(c, lampsOf(c, '0.3')); } },
      ...Array.from({ length: FLOODS + 1 }, (_, i) => ({ to: (FLOODS - i) % 2 === 0 ? '' : 'b', size: [FOG_MAP * FOG_LAMPS, FOG_MAP], body: (c) => { c.lib('lights'); return flood(c, i, lampsOf(c, '0.3')); } }))],
  },
  out: { out: (c) => { c.read(c.grid); return `  return ${c.grid}Raw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${FOG_MAP * FOG_LAMPS - 1}, ${FOG_MAP - 1})));`; },
    // (without smoke wired there is no smoke map: a probe of the studio or of read, which builds every output, reads 0)
    smoke: (c) => { if (!c.wired('smoke')) return '  return vec4f(0.0);'; c.read(c.grid + '_s'); return `  return ${c.grid}_sRaw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${FOG_SMOKE * FOG_LAMPS - 1}, ${FOG_SMOKE - 1})));`; } },
});

// Every Fog in "lit air" with "beam shadows" on map, shapes in "world" and a Light gets its map. Before the lamps become wires.
export function resolveFogMap(graph, level = 'high') {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, input) => wires.some((w) => w.to[0] === id && w.to[1] === input);
  // (how many lamps come in at an input: a Light and the Lights wired into its row)
  const lamps = (id, input, seen = new Set()) => wires.filter((w) => w.to[0] === id && w.to[1] === input && !seen.has(w.from[0])).reduce((n, w) => { seen.add(w.from[0]); const f = nodes[w.from[0]]; return n + (f?.type === 'lightsrc' && !f.bypass ? 1 : 0) + lamps(w.from[0], f?.type === 'lightsrc' ? 'lights' : 'source', seen); }, 0);
  // On the Web target one lamp walks: there the map and its flood cost more than the walk they save (plan/heavy-light-28-dec-2026.md).
  // (the Lights that come in at an input, by id)
  const lampIds = (id, input, seen = new Set()) => { for (const w of wires) if (w.to[0] === id && w.to[1] === input && !seen.has(w.from[0])) { const f = nodes[w.from[0]]; if (f?.type === 'lightsrc' && !f.bypass) seen.add(w.from[0]); lampIds(w.from[0], f?.type === 'lightsrc' ? 'lights' : 'source', seen); } return seen; };
  // The smoke of a Volume Render that shares a lamp with the Fog keeps its light out of the beams too: the first such one.
  const smokeOf = (id) => { const mine = lampIds(id, 'light'); return Object.keys(nodes).find((v) => { const n = nodes[v]; if (n.type !== 'volumerender' || n.bypass || (n.params?.show ?? 'lit') !== 'lit' || !into(v, 'volume')) return false; for (const l of lampIds(v, 'light')) if (mine.has(l)) return true; return false; }); };
  const pays = (id) => level !== 'low' || lamps(id, 'light') >= 2 || !!smokeOf(id);
  const ids = Object.keys(nodes).filter((id) => nodes[id].type === 'fog' && !nodes[id].bypass && nodes[id].params?.mode === 'lit air' && nodes[id].params?.beamShadows === 'map' && into(id, 'world') && into(id, 'light') && pays(id));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    const map = `${id}_fmap`;
    out.nodes[map] = { type: 'fogmap', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    for (const w of wires) if (w.to[0] === id && (w.to[1] === 'world' || w.to[1] === 'light')) out.wires.push({ ...w, to: [map, w.to[1]] });
    out.wires.push({ from: [map, 'out'], to: [id, 'fogMap'] });
    const smoke = smokeOf(id);
    if (smoke) {
      const v = nodes[smoke].params || {}, from = wires.find((w) => w.to[0] === smoke && w.to[1] === 'volume');
      out.nodes[map].params = { loss: (v.density ?? 3) * (v.shadow ?? 1) };
      out.wires.push({ ...from, to: [map, 'smoke'] }, { from: [map, 'smoke'], to: [id, 'fogSmoke'] });
    }
  }
  return out;
}
