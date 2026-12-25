// bbops live — caustics: the light of a lamp that glass bends together.
//
// The shadow ray of a Shade goes straight, from the surface to the lamp: it can tell how much light glass lets through,
// not where glass sends it. For that the light has to start at the lamp. So a Shade with "glass caustics" gets a
// hidden node, put in by resolveCaustics() before compiling:
//
//   glasscast   0. a few rays over all of the world tell where the lamp sees glass (the part "castFind"), and a box around that.
//               1. a grid of rays from the first lamp (CAST_RAYS each way) that fans out over that box. The Shade
//                  walks every ray (its part "castRays", rays.js): to the first shape, bent into it when that is glass,
//                  through it, bent again on the way out, and on to where it lands. Kept per ray: where that is as the
//                  lamp sees it, how far, and what the glass left of its colour.
//               2. every four rays that lie next to each other are the corners of a patch of light. That patch is
//                  drawn where its corners landed, as bright as it got smaller: the same light on less floor. Patches
//                  that land on top of each other add up. That is the map (CAST_MAP each way), seen from the lamp:
//                  the box, and half of it more on every side.
//
// The Shade then looks its own place up in that map (input "castMap") and takes that light in place of what went
// straight through the glass. Nothing is left to chance: the same step gives the same picture, without grain.
//
// Only the first Light of the Shade; the others keep the straight shadow. A ray goes through glass twice at most.

export const CAST_RAYS = 512;
export const CAST_MAP = 1024;
export const CAST_FIND = 64;
const GROW = 0.4; // a patch that came together to less than this many cells of the map (from its middle to a corner) is drawn that large, so it is still seen

export const glassCast = {
  hidden: true, group: 'Utility', params: { split: { v: 'off', choice: ['off', 'on'], help: 'with "dispersion" on the Shade: the rays are three sets side by side, red, green and blue, each over all of the glass and each bent by its own index, so the light lands in a rainbow' } }, title: 'Glass Cast', help: 'The light that glass bends together, as the lamp sees it.',
  in: [{ name: 'rays' }, { name: 'find' }], types: { out: 'value', box: 'value' },
  hold: {
    prec: 'f16',
    scale: () => 1,
    steps: [
      // Where the lamp sees glass: a few rays over all of the world, and the box around those that meet glass first.
      { to: 'c', prec: 'f32', size: [CAST_FIND, CAST_FIND], body: (c) => `  return ${c.in('find', 'vec2f(c) + 0.5')};` },
      { to: 'r', prec: 'f32', size: [2, 1], body: (c) => { c.read(c.grid + '_c'); return `  let many: i32 = min(${CAST_FIND}, 4 * max(i32(U.shadow), 16)); // (a number of rounds the compiler does not know)
  var lo: vec2f = vec2f(${CAST_FIND}.0);
  var hi: vec2f = vec2f(-1.0);
  var far: vec2f = vec2f(0.0);
  for (var j: i32 = 0; j < many; j++) {
    for (var i: i32 = 0; i < many; i++) {
      let got: vec4f = ${c.grid}_cRaw(vec2i(i, j));
      if (got.x > 0.5) { lo = min(lo, vec2f(f32(i), f32(j))); hi = max(hi, vec2f(f32(i), f32(j))); far = far + vec2f(got.y, 1.0); }
    }
  }
  if (hi.x < 0.0) { return vec4f(1.0, 1.0, 0.0, 0.0); } // no glass
  // The second cell: how far the glass is from the lamp, in the middle (the Shade makes the light softer the further it lands behind it).
  if (c.x > 0) { return vec4f(far.x / far.y, 0.0, 0.0, 0.0); }
  return vec4f(lo - 0.5, hi + 1.5) / ${CAST_FIND}.0;`; } },
      { to: 'l', prec: 'f32', size: [CAST_RAYS, CAST_RAYS], body: (c) => { c.read(c.grid + '_r'); return `  let box: vec4f = ${c.grid}_rRaw(vec2i(0));
  if (box.x >= box.z) { return vec4f(0.0, 0.0, 0.0, -1.0); }
${c.choice('split') === 'on' ? `  // Three sets of rays side by side, each over all of the box: the set goes to the Shade far to the right of the place.
  let band: f32 = min(floor(f32(c.x) * 3.0 / ${CAST_RAYS}.0), 2.0);
  let start: f32 = floor(band * ${CAST_RAYS}.0 / 3.0);
  let width: f32 = floor((band + 1.0) * ${CAST_RAYS}.0 / 3.0) - start;
  let u: vec2f = vec2f((f32(c.x) - start + 0.5) / width, (f32(c.y) + 0.5) / ${CAST_RAYS}.0);
  return ${c.in('rays', `mix(box.xy, box.zw, u) * ${CAST_RAYS}.0 + vec2f(band * ${4 * CAST_RAYS}.0, 0.0)`)};` : `  return ${c.in('rays', `mix(box.xy, box.zw, (vec2f(c) + 0.5) / ${CAST_RAYS}.0) * ${CAST_RAYS}.0`)};`}`; } },
      { to: '', size: [CAST_MAP, CAST_MAP], count: (CAST_RAYS - 1) * (CAST_RAYS - 1), blend: () => 'add',
        splat: (c) => { c.read(c.grid + '_l'); c.read(c.grid + '_r'); return `  var s: Splat;
  s.pos = vec4f(0.0);
  s.col = vec4f(0.0);
  s.fw = 1.0;
  let cell: vec2i = vec2i(i32(i % ${CAST_RAYS - 1}u), i32(i / ${CAST_RAYS - 1}u));
  let box: vec4f = ${c.grid}_rRaw(vec2i(0));
  if (box.x >= box.z) { return s; }
  let ra: vec4f = ${c.grid}_lRaw(cell);
  let rb: vec4f = ${c.grid}_lRaw(cell + vec2i(1, 0));
  let rc: vec4f = ${c.grid}_lRaw(cell + vec2i(0, 1));
  let rd: vec4f = ${c.grid}_lRaw(cell + vec2i(1, 1));
  if (min(min(ra.w, rb.w), min(rc.w, rd.w)) < 0.0) { return s; }
${c.choice('split') === 'on' ? `  if (floor(f32(cell.x) * 3.0 / ${CAST_RAYS}.0) != floor(f32(cell.x + 1) * 3.0 / ${CAST_RAYS}.0)) { return s; } // (no patch between two sets)
` : ''}  // (rays that landed on shapes at different depths are no one patch)
  if (max(max(ra.z, rb.z), max(rc.z, rd.z)) - min(min(ra.z, rb.z), min(rc.z, rd.z)) > 0.02) { return s; }
  // In the map: the box, and half of it more on every side.
  let centre: vec2f = 0.5 * (box.xy + box.zw);
  let size: vec2f = 2.0 * (box.zw - box.xy);
  var a: vec2f = (ra.xy - centre) / size + 0.5;
  var b: vec2f = (rb.xy - centre) / size + 0.5;
  var e: vec2f = (rc.xy - centre) / size + 0.5;
  var d: vec2f = (rd.xy - centre) / size + 0.5;
  // A patch that came together to less than a cell of the map is drawn a little larger, so it is still seen.
  let mid: vec2f = 0.25 * (a + b + e + d);
  let reach: f32 = max(max(length(a - mid), length(b - mid)), max(length(e - mid), length(d - mid)));
  let grow: f32 = max(${GROW} / ${CAST_MAP}.0 - reach, 0.0);
  a = a + grow * (a - mid) / max(length(a - mid), 0.000001);
  b = b + grow * (b - mid) / max(length(b - mid), 0.000001);
  e = e + grow * (e - mid) / max(length(e - mid), 0.000001);
  d = d + grow * (d - mid) / max(length(d - mid), 0.000001);
  let ab: vec2f = b - a;
  let ae: vec2f = e - a;
  let db: vec2f = b - d;
  let de: vec2f = e - d;
  let area: f32 = 0.5 * (abs(ab.x * ae.y - ab.y * ae.x) + abs(db.x * de.y - db.y * de.x));
  let was: f32 = ${c.choice('split') === 'on' ? '0.75' : '0.25'} / ${CAST_RAYS * CAST_RAYS}.0;
  let gain: f32 = was / max(area, 0.0000000001);
  if (gain < 0.004) { return s; } // (spread that thin it is not seen, and it would cover half the map)
  var me: vec4f = ra;
  var at: vec2f = a;
  if (corner.x > 0.0 && corner.y < 0.0) { me = rb; at = b; }
  if (corner.x < 0.0 && corner.y > 0.0) { me = rc; at = e; }
  if (corner.x > 0.0 && corner.y > 0.0) { me = rd; at = d; }
  let packed: f32 = floor(me.w + 0.5);
  let green: f32 = floor(packed / 128.0);
  let blue: f32 = floor(green / 128.0);
  let hue: vec3f = vec3f(packed - 128.0 * green, green - 128.0 * blue, blue) / 127.0;
  s.pos = vec4f(at, 1.0, 0.5);
  s.col = vec4f(hue * gain, me.z);
  return s;`; },
        // (w: how far the light landed, weighted by how much of it: the Shade asks whether that is its own surface)
        frag: () => '  return vec4f(col.rgb, col.a * (col.r + col.g + col.b));' },
    ],
  },
  // p: a place in the map, in its cells.
  out: { box: (c) => { c.read(c.grid + '_r'); return `  return ${c.grid}_rRaw(vec2i(i32(clamp(p.x, 0.0, 1.5)), 0));`; }, out: (c) => `  let last: vec2i = vec2i(${CAST_MAP - 1});
  let q: vec2f = p - 0.5;
  let cell: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let a: vec4f = mix(${c.grid}Raw(clamp(cell, vec2i(0), last)), ${c.grid}Raw(clamp(cell + vec2i(1, 0), vec2i(0), last)), t.x);
  let b: vec4f = mix(${c.grid}Raw(clamp(cell + vec2i(0, 1), vec2i(0), last)), ${c.grid}Raw(clamp(cell + vec2i(1, 1), vec2i(0), last)), t.x);
  return mix(a, b, t.y);` },
};

// Every Shade that speaks of "glass caustics", has a world, glass that lets light through its shadow, and a Light.
// After the surfaces (so the Shade knows which shapes are glass) and before the lamps become plain wires.
export function resolveCaustics(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, input) => wires.some((w) => w.to[0] === id && w.to[1] === input);
  const speaks = (id, k) => nodes[id]?.params?.[k] !== undefined || !!nodes[id]?.keys?.[k]?.length || into(id, 'p:' + k);
  const ids = Object.keys(nodes).filter((id) => nodes[id].type === 'shade' && !nodes[id].bypass && speaks(id, 'glassCaustics') && nodes[id].params?.glass === 'real'
    && nodes[id].params?.glassShadow === 'clear' && into(id, 'world') && into(id, 'light') && wires.some((w) => w.to[0] === id && /^(s\d)?solid$/.test(w.to[1])));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    const cast = `${id}_cast`;
    out.nodes[cast] = { type: 'glasscast', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id, ...(speaks(id, 'dispersion') ? { params: { split: 'on' } } : null) };
    out.wires.push({ from: [id, 'castRays'], to: [cast, 'rays'] }, { from: [id, 'castFind'], to: [cast, 'find'] }, { from: [cast, 'box'], to: [id, 'castBox'] }, { from: [cast, 'out'], to: [id, 'castMap'] });
  }
  return out;
}
