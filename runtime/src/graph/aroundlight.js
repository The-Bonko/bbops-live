// bbops live — the panorama of a Shade as a lamp.
//
// The picture in "around" of a Shade is what a mirror shows. With "ambient from" on around it is also the soft light
// from all sides: a matte surface gets the light of the half of the panorama it faces, so a floor under a soft box is
// lit from above and the side of a shape that looks at a strip of light takes its colour. For that a Shade gets a
// hidden node, put in by resolveAroundLight() before compiling:
//
//   aroundlit   0. the panorama, made small (SMALL across, half as high): every cell the mean of the part it covers.
//               1. for every way a surface can face (MAP across, half as high, laid out as a panorama): the light of
//                  all the small cells that are in front of it, each for how straight it shines on it and how much of
//                  the sky it covers. That is all the light a matte surface that faces there gets.
//
// The Shade looks up where its surface faces (input "aroundLit") and takes that in place of the colour "environment",
// times "ambient". What stands in the way of that light is "occlusion" of the Shade, as before. Nothing is left to
// chance: the same step gives the same picture.


export const AROUND_SMALL = 64;
export const AROUND_MAP = 32;
const TAPS = 4; // looks at the panorama along each side of a small cell

// A way in the world for a place in a panorama of w cells across (the other way round of panoramaAt in shade.js).
const wayOf = (at, w) => `vec3f(sin((${at}.x / ${w}.0 - 0.5) * 6.2831853) * cos((${at}.y / ${w / 2}.0 - 0.5) * 3.14159265), sin((${at}.y / ${w / 2}.0 - 0.5) * 3.14159265), -cos((${at}.x / ${w}.0 - 0.5) * 6.2831853) * cos((${at}.y / ${w / 2}.0 - 0.5) * 3.14159265))`;

export const aroundLit = {
  hidden: true, group: 'Utility', title: 'Around Light', help: 'The soft light a panorama gives, for every way a surface can face.',
  params: { light: { v: 'screen', choice: ['screen', 'linear'], help: 'whether the Shade adds its light up as real light ("tone")' } },
  in: [{ name: 'around' }], types: { out: 'value' },
  hold: {
    prec: 'f16',
    scale: () => 1,
    steps: [
      { to: 'c', prec: 'f16', size: [AROUND_SMALL, AROUND_SMALL / 2], body: (c) => { const lin = c.choice('light') === 'linear'; if (lin) c.lib('linear'); return `  let taps: i32 = min(${TAPS}, max(i32(U.shadow), 16)); // (a number of rounds the compiler does not know)
  var sum: vec3f = vec3f(0.0);
  for (var j: i32 = 0; j < taps; j++) {
    for (var i: i32 = 0; i < taps; i++) {
      let at: vec2f = (vec2f(c) + (vec2f(f32(i), f32(j)) + 0.5) / f32(taps)) / vec2f(${AROUND_SMALL}.0, ${AROUND_SMALL / 2}.0) * U.grid;
      let got: vec3f = max(${c.in('around', 'at')}.rgb, vec3f(0.0));
      sum = sum + ${lin ? 'toLight(got)' : 'got'};
    }
  }
  return vec4f(sum / f32(taps * taps), 1.0);`; } },
      { to: '', size: [AROUND_MAP, AROUND_MAP / 2], body: (c) => { c.read(c.grid + '_c'); return `  let many: i32 = min(${AROUND_SMALL}, 4 * max(i32(U.shadow), 16)); // (a number of rounds the compiler does not know)
  let me: vec2f = vec2f(c) + 0.5;
  let n: vec3f = ${wayOf('me', AROUND_MAP)};
  var sum: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < many / 2; j++) {
    for (var i: i32 = 0; i < many; i++) {
      let at: vec2f = vec2f(f32(i), f32(j)) + 0.5;
      let w: vec3f = ${wayOf('at', AROUND_SMALL)};
      // (how much of the sky a cell covers: less near the top and the bottom of a panorama)
      let much: f32 = max(dot(n, w), 0.0) * cos((at.y / ${AROUND_SMALL / 2}.0 - 0.5) * 3.14159265);
      sum = sum + vec4f(${c.grid}_cRaw(vec2i(i, j)).rgb, 1.0) * much;
    }
  }
  return vec4f(sum.rgb / max(sum.w, 0.000001), 1.0);`; } },
    ],
  },
  // p: a place in the map, in its cells. It goes once around: the left side runs on into the right.
  out: { out: (c) => `  let q: vec2f = p - 0.5;
  let cell: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let x0: i32 = (cell.x + ${AROUND_MAP}) % ${AROUND_MAP};
  let x1: i32 = (cell.x + ${AROUND_MAP + 1}) % ${AROUND_MAP};
  let y0: i32 = clamp(cell.y, 0, ${AROUND_MAP / 2 - 1});
  let y1: i32 = clamp(cell.y + 1, 0, ${AROUND_MAP / 2 - 1});
  let a: vec4f = mix(${c.grid}Raw(vec2i(x0, y0)), ${c.grid}Raw(vec2i(x1, y0)), t.x);
  let b: vec4f = mix(${c.grid}Raw(vec2i(x0, y1)), ${c.grid}Raw(vec2i(x1, y1)), t.x);
  return mix(a, b, t.y);` },
};

// Where a way d in the world is in that map, in its cells (as panoramaAt).
export const aroundLitAt = (c, d) => c.in('aroundLit', `vec2f(atan2(${d}.x, -${d}.z) / 6.2831853 + 0.5, asin(clamp(${d}.y, -1.0, 1.0)) / 3.14159265 + 0.5) * vec2f(${AROUND_MAP}.0, ${AROUND_MAP / 2}.0)`);

// Every Shade with "ambient from" on around and a picture in "around".
export function resolveAroundLight(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const ids = Object.keys(nodes).filter((id) => nodes[id].type === 'shade' && !nodes[id].bypass && nodes[id].params?.ambientFrom === 'around' && wires.some((w) => w.to[0] === id && w.to[1] === 'around'));
  if (!ids.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  for (const id of ids) {
    const lit = `${id}_around`, from = wires.find((w) => w.to[0] === id && w.to[1] === 'around').from;
    out.nodes[lit] = { type: 'aroundlit', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id, params: { light: (nodes[id].params?.tone ?? 'off') !== 'off' ? 'linear' : 'screen' } };
    out.wires.push({ from, to: [lit, 'around'] }, { from: [lit, 'out'], to: [id, 'aroundLit'] });
  }
  return out;
}
