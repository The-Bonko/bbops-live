// bbops live — points that cast shadows.
//
// A Shade lights points as little balls, but a ball knows nothing of the others. With "point shadows" the Shade gets a
// hidden node for every Render Points it lights, put in by resolvePointShadows() before compiling:
//
//   pointshadow   draws the same points once more as the first Light sees them, and keeps how far the nearest one is
//                 (SHADOW_MAP cells each way). A sun looks along straight lines. A lamp looks around: a place is
//                 where its direction falls on a flat sheet (stereographic), so a lamp in the middle of the points
//                 still sees half of all there is around it.
//
// The Shade then asks for every place it lights: is something nearer to the lamp in that direction? It looks at a few
// cells around it, in a wider circle the further the shadow falls from what casts it ("softness" of the Light).
//
// Only the first Light of the Shade casts them. The map holds what lies within "shadow room" of the middle of the canvas.

import { MESH_SLOTS, MOST_LAMPS } from './meshlamps.js';

// On the Web target half of that: a phone has no pixels to show more, and pays for every cell of it.
export const SHADOW_MAP = 2048;
export const mapOf = (c) => (c.level === 'low' ? SHADOW_MAP / 2 : SHADOW_MAP);
export const SHADOW_SLOTS = 4;

// Where a place of the world (from the middle of the canvas, in cells) is for the lamp: x and y from -1 to 1 in the map,
// z how far, w how many times as large a thing is in the map as it is in the world. Read by the node and by the Shade.
export const SEEN_BY_LAMP = /* wgsl */ `
fn seenByLamp(a: vec4f, b: vec4f, c: vec4f, room: f32, w: vec3f) -> vec4f {
  let l: vec3f = lampAt(a, b, c, vec3f(U.grid * 0.5, 0.0)).xyz;
  let side: vec3f = normalize(cross(select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(l.y) > 0.9), l));
  let up: vec3f = cross(l, side);
  // A sun: the map is a square around the middle, at least as wide as the canvas, or the shadow stops at its edge.
  let sq: f32 = max(room, 0.5 * length(U.grid));
  if (a.w > 0.5) { return vec4f(dot(w, side) / sq, dot(w, up) / sq, 4.0 * sq - dot(w, l), 1.0 / sq); }
  let v: vec3f = w - vec3f(a.xy - U.grid * 0.5, a.z);
  let far: f32 = max(length(v), 0.001);
  let d: vec3f = v / far;
  let away: f32 = length(vec3f(a.xy - U.grid * 0.5, a.z));
  // Half of the angle in which the lamp sees all of the room; from inside it, half of everything around.
  let s: f32 = min(room / max(away, 0.001), 1.0);
  let wide: f32 = s / (1.0 + sqrt(1.0 - s * s));
  let k: f32 = 1.0 / (max(1.0 - dot(d, l), 0.02) * wide);
  return vec4f(dot(d, side) * k, dot(d, up) * k, far, k / far);
}
`;

export const pointShadow = {
  hidden: true, group: 'Utility', params: {}, title: 'Point Shadow', help: 'The points as the lamp sees them.',
  in: [{ name: 'points', type: 'points' }, { name: 'dot' }, { name: 'room' }, { name: 'la' }, { name: 'lb' }, { name: 'lc' }], types: { out: 'value' },
  hold: {
    prec: 'f32',
    scale: () => 1,
    steps: (c0) => [{
      to: '', size: [mapOf(c0), mapOf(c0)], count: 'points', blend: () => 'nearest',
      splat: (c) => { c.lib('lights'); c.lib('seenbylamp'); return `  let q: Point = ${c.pts('points')}(i);
  let room: f32 = ${c.in('room', 'U.grid * 0.5')}.x;
  let ball: f32 = q.size * ${c.in('dot', 'U.grid * 0.5')}.x;
  let m: vec4f = seenByLamp(${c.in('la', 'U.grid * 0.5')}, ${c.in('lb', 'U.grid * 0.5')}, ${c.in('lc', 'U.grid * 0.5')}, room, vec3f(q.pos.xy - U.grid * 0.5, q.pos.z));
  // (never smaller than a cell of the map, or a tiny grain falls between them)
  let r: f32 = max(ball * m.w, 1.5 / ${mapOf(c)}.0);
  var s: Splat;
  s.pos = vec4f((m.xy + corner * r) * 0.5 + 0.5, select(0.0, 1.0, ball > 0.0 && q.col.a > 0.001 && max(abs(m.x), abs(m.y)) < 1.2), 0.5);
  s.col = vec4f(m.z, ball, 0.0, 1.0);
  s.fw = 1.0;
  return s;`; },
      frag: () => `  let e: f32 = dot(uv, uv);
  if (e > 1.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(col.x - sqrt(1.0 - e) * col.y, col.y, 0.0, 1.0);`,
      z: () => `  let far: f32 = max(col.x - sqrt(max(1.0 - dot(uv, uv), 0.0)) * col.y, 0.0);
  return far / (far + U.grid.y);`,
    }],
  },
  // p: a place in the map, in its cells.
  out: { out: (c) => `  return ${c.grid}Raw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${mapOf(c) - 1})));` },
};

// The search of veilOf, once the place is in the map: what lies nearer to the lamp around "spot" (m.z: how far the place
// is, k: cells of the map in one cell of the world, cc: the third part of the lamp). probe(indent, then): kernel text that
// reads the map at "spot + o" as g, and does "then" where something stands in between. Also meshlamps.js.
// least: the narrowest the last look may be, in cells of the grid (wider smooths the steps of a coarse grid).
export const veilSearch = (c, probe, least = '1.0') => `  let near: f32 = 0.6 + 1.5 / k;
  let turn: f32 = 6.2831853 * fract(52.9829189 * fract(dot(floor(p * 2.0), vec2f(0.06711056, 0.00583715))));
  let soft: f32 = 0.5 * max(cc.x, 0.0);
  let many: i32 = max(i32(min(U.shadow, 48.0) * 0.5), 8);
  // How far away is what stands in between? A first look around, as wide as the shadow can get.
  var sum: f32 = 0.0;
  var met: f32 = 0.0;
  let look: f32 = clamp(soft * 0.15 * m.z * k, 1.5, 48.0);
  for (var j: i32 = 0; j < 8; j++) {
    let t: f32 = turn + f32(j) * 2.3999632;
    let o: vec2f = vec2f(cos(t), sin(t)) * (sqrt((f32(j) + 0.5) / 8.0) * look);
${probe('    ', 'sum = sum + m.z - g.x; met = met + 1.0;')}
  }
  // Eight places in a wide circle miss the rim of a shadow now and then, and that shows as grain: look better there.
  if (met < 0.5 && look > 6.0) {
    for (var j: i32 = 0; j < ${c.level === 'low' ? 8 : 16}; j++) {
      let t: f32 = turn + 0.7 + f32(j) * 2.3999632;
      let o: vec2f = vec2f(cos(t), sin(t)) * (sqrt((f32(j) + 0.5) / ${c.level === 'low' ? 8 : 16}.0) * look);
${probe('      ', 'sum = sum + m.z - g.x; met = met + 1.0;')}
    }
  }
  if (met < 0.5) { return 1.0; }
  let wide: f32 = clamp(soft * 0.5 * (sum / met) * k, ${least}, 48.0);
  var dark: f32 = 0.0;
  for (var j: i32 = 0; j < many; j++) {
    let t: f32 = turn + f32(j) * 2.3999632;
    let o: vec2f = vec2f(cos(t), sin(t)) * (sqrt((f32(j) + 0.5) / f32(many)) * wide);
    var hit: f32 = 0.0;
${probe('    ', 'hit = 1.0;')}
    dark = dark + hit;
  }
  if (dark > f32(many) - 0.5 || wide < 6.0) { return 1.0 - dark / f32(many); }
  // On the edge of a wide shadow these places lie far apart, and that shows as grain: there, and only there, more of them.
  let more: i32 = many${c.level === 'low' ? '' : ' * 2'};
  for (var j: i32 = 0; j < more; j++) {
    let t: f32 = turn + 1.2 + f32(j) * 2.3999632;
    let o: vec2f = vec2f(cos(t), sin(t)) * (sqrt((f32(j) + 0.5) / f32(more)) * wide);
    var hit: f32 = 0.0;
${probe('    ', 'hit = 1.0;')}
    dark = dark + hit;
  }
  return 1.0 - dark / f32(many + more);`;
// For the Shade: how much of the light of the first lamp gets to "w" (a place of the world, from the middle of the canvas),
// from 0 to 1. slots: the inputs with a map wired in.
export const veilOf = (c, slots, lamp) => c.fn('veil', 'f32', () => { c.lib('lights'); c.lib('seenbylamp'); return `  let a: vec4f = ${lamp[0]};
  let cc: vec4f = ${lamp[2]};
  let m: vec4f = seenByLamp(a, ${lamp[1]}, cc, ${c.has('shadowRoom') ? `max(${c.u('shadowRoom')}, 1.0)` : '100.0'} * 0.01 * U.grid.y, w);
  if (max(abs(m.x), abs(m.y)) >= 1.0) { return 1.0; }
  let spot: vec2f = (m.xy * 0.5 + 0.5) * ${mapOf(c)}.0;
  // Cells of the map in one cell of the world.
  let k: f32 = m.w * 0.5 * ${mapOf(c)}.0;
${veilSearch(c, (at, then) => slots.map((s) => `${at}{ let g: vec4f = ${c.in(s, 'spot + o')}; if (g.w > 0.5 && g.x < m.z - near) { ${then} } }`).join('\n'))}`; }, ', w: vec3f');

// The same for lines (lineslight.js), which light fades into. LINE_MAP: their map, cells each way.
export const LINE_MAP = 1024;
// Kernel text: how much light of the first lamp gets to the place w of the world. near, deep: the inputs of a map.
export const combOf = (c, k, lamp, room) => c.fn(`comb${k}`, 'f32', () => { c.lib('lights'); c.lib('seenbylamp'); return `  let m: vec4f = seenByLamp(${lamp[0]}, ${lamp[1]}, ${lamp[2]}, ${room}, w);
  if (max(abs(m.x), abs(m.y)) >= 1.0) { return 1.0; }
  let spot: vec2f = (m.xy * 0.5 + 0.5) * ${LINE_MAP}.0;
  let step: f32 = 0.006 * U.grid.y;
  let apart: f32 = 0.75 + 2.0 * max(${lamp[2]}.x, 0.0);
  var sum: f32 = 0.0;
  for (var j: i32 = 0; j < 9; j++) {
    let at: vec2f = spot + vec2f(f32(j % 3 - 1), f32(j / 3 - 1)) * apart;
    let first: vec4f = ${c.in(`comb${k}n`, 'at')};
    if (first.w < 0.5) { continue; }
    let d: vec4f = ${c.in(`comb${k}d`, 'at')};
    let x: f32 = max(m.z - first.x, 0.0) / step;
    var gone: f32 = d.x * min(x, 1.0);
    if (x > 1.0) { gone = mix(d.x, d.y, min((x - 1.0) / 3.0, 1.0)); }
    if (x > 4.0) { gone = mix(d.y, d.z, min((x - 4.0) / 8.0, 1.0)); }
    if (x > 12.0) { gone = mix(d.z, d.w, min((x - 12.0) / 24.0, 1.0)); }
    sum = sum + gone;
  }
  return exp(-0.3 * sum / 9.0);`; }, ', w: vec3f');

// Every Shade that speaks of "point shadows" and has a Light: a map for every Render Points and Render Sheet it lights. After the
// cameras (the points of the map are those from before the Camera) and the lamps (which are plain wires by now).
export function resolvePointShadows(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, input) => wires.find((w) => w.to[0] === id && w.to[1] === input)?.from;
  const speaks = (n) => n.params?.pointShadows !== undefined || !!n.keys?.pointShadows?.length;
  const more = {}, extra = [];
  for (const id of Object.keys(nodes)) {
    const n = nodes[id];
    if (n.type !== 'shade' || n.bypass || !into(id, 'lamp0a') || !(speaks(n) || into(id, 'p:pointShadows'))) continue;
    // The Render Points behind every depth this Shade reads, also through a Surface, a Null or a node that smooths.
    const drawn = new Set();
    for (const input of ['depth', 's0depth', 's1depth', 's2depth', 's3depth']) {
      const seen = new Set(), at = [into(id, input)?.[0]];
      while (at.length) {
        const k = at.pop();
        if (!k || seen.has(k)) continue;
        seen.add(k);
        if (['renderpoints', 'rendersheet', 'rendermesh'].includes(nodes[k]?.type)) { if (!nodes[k].bypass) drawn.add(k); continue; }
        if (['null', 'surface', 'surfacesmooth'].includes(nodes[k]?.type)) for (const port of ['depth', 'source']) at.push(into(k, port)?.[0]);
      }
    }
    // "mesh shadows" on every lamp: the triangles of all of them in one map, of every lamp (meshlamps.js); the rest as before.
    const every = n.params?.meshShadows === 'every lamp', meshes = every ? [...drawn].filter((k) => nodes[k].type === 'rendermesh') : [];
    if (meshes.length) {
      const by = `${id}_meshveil`;
      // (which lamp is a sun, for the room each gets in the map: a Light of kind sun; every other one is a lamp)
      let kinds = '';
      for (let k = 0; k < MOST_LAMPS && into(id, `lamp${k}a`); k++) kinds += nodes[into(id, `lamp${k}a`)[0]]?.params?.kind === 'sun' ? 's' : 'p';
      more[by] = { type: 'meshshadows', x: n.x || 0, y: n.y || 0, owner: id, params: { kinds } };
      meshes.slice(0, MESH_SLOTS).forEach((rp, j) => {
        let mesh = into(rp, 'mesh');
        if (mesh && nodes[mesh[0]]?.type === 'camera' && !nodes[mesh[0]].bypass) mesh = into(mesh[0], 'points');
        if (mesh) extra.push({ from: mesh, to: [by, `mesh${j}`] });
      });
      for (let k = 0; k < MOST_LAMPS && into(id, `lamp${k}a`); k++) extra.push(...['a', 'b', 'c'].map((part) => ({ from: into(id, `lamp${k}${part}`), to: [by, `l${k}${part}`] })));
      extra.push({ from: [id, 'room'], to: [by, 'room'] }, { from: [by, 'out'], to: [id, 'meshveil'] });
    }
    [...drawn].filter((k) => !meshes.includes(k)).slice(0, SHADOW_SLOTS).forEach((rp, k) => {
      const mesh = nodes[rp].type === 'rendermesh'; // (its triangles: meshShadow, mesh.js)
      let points = into(rp, mesh ? 'mesh' : 'points');
      if (points && nodes[points[0]]?.type === 'camera' && !nodes[points[0]].bypass) points = into(points[0], 'points');
      if (!points) return;
      const by = `${id}_veil${k}`;
      const sheet = nodes[rp].type === 'rendersheet';
      if (mesh) more[by] = { type: 'meshshadow', x: n.x || 0, y: n.y || 0, owner: id };
      else if (sheet) { // (its own sliders, and the picture on it for the holes)
        const { keys: _, ...drawn } = nodes[rp], picture = into(rp, 'picture');
        more[by] = { ...drawn, type: 'sheetshadow', like: rp, owner: id };
        if (picture) extra.push({ from: picture, to: [by, 'picture'] });
      } else more[by] = { type: 'pointshadow', x: n.x || 0, y: n.y || 0, owner: id };
      extra.push({ from: points, to: [by, mesh ? 'mesh' : 'points'] }, ...(sheet || mesh ? [] : [{ from: [rp, 'dot'], to: [by, 'dot'] }]), { from: [id, 'room'], to: [by, 'room'] },
        ...['a', 'b', 'c'].map((part) => ({ from: into(id, `lamp0${part}`), to: [by, `l${part}`] })), { from: [by, 'out'], to: [id, `veil${k}`] });
    });
  }
  return extra.length ? { ...graph, nodes: { ...nodes, ...more }, wires: [...wires, ...extra] } : graph;
}
