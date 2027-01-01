// bbops live — ambient occlusion from a depth alone, worked out in the picture (plan/viewport-1-jan-2027.md).
//
// The viewport mode of a Shade uses it, and so does the node Screen AO, for any picture with a depth: a Render Mesh, a
// Render Points, a Shade, a depth map of a photo. No rays and no world: for every pixel, pairs of places on either side of
// it (eight directions, three distances, turned by a fixed pattern). Where both of a pair lie nearer than the pixel itself, it sits in a fold or a
// seam, and the more so the steeper they rise; a flat or tilted plane gives nothing (the two sides of a pair cancel), and a
// pair that rises far more than it lies apart (more than three times: a shape far in front of the one behind it) counts for nothing, so what
// floats in front does not darken what is far behind it. Fixed places, no noise, so it is calm at once.

// depthAt(q): kernel text of the depth at the place q (in cells), in cells; nothing there: at least 1e6.
// strength, reach: kernel text, reach in cells. The body of a function of p that gives 1 (open) down to 0 (shut); raw: how
// shut it is instead (0 open, 2 shut at most), to be blurred first (viewAONode, viewAOBlur) and made 1 / (1 + strength x).
export function aoText(depthAt, strength, reach, raw = false) {
  const dirs = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.cos(k * Math.PI / 8), Math.sin(k * Math.PI / 8)]); // (eight ways over half a turn: the other half is the other of each pair)
  const rings = [[0.3, 0], [0.62, 0.3927], [1, 0.1963]]; // (each ring turned a little against the one before, fewer patterns)
  const pairs = rings.flatMap(([r, turn]) => dirs.map(([x, y]) => {
    const cs = Math.cos(turn), sn = Math.sin(turn);
    return [(x * cs - y * sn) * r, (x * sn + y * cs) * r];
  }));
  return `  let d0: f32 = ${depthAt('p')};
  if (d0 >= 1000000.0) { return ${raw ? '0.0' : '1.0'}; }
  let r: f32 = max(${reach}, 0.5);
  // (a little is not a fold: the depth of a surface far away, or one seen at a glancing angle, is not that precise)
  let bias: f32 = 0.25 + d0 * 0.008;
  // (the pairs turned and stretched a little by the place of the pixel, a fixed pattern: no rings of shadow under a shape,
  // a fine grain instead, the same in every picture)
  let j: f32 = fract(52.9829189 * fract(dot(floor(p), vec2f(0.06711056, 0.00583715))));
  let cs: f32 = cos(j * 0.3927);
  let sn: f32 = sin(j * 0.3927);
  let st: f32 = r * (0.75 + 0.5 * fract(j * 7.0));
  var shut: f32 = 0.0;
${pairs.map(([x, y]) => `  { let b: vec2f = vec2f(${x.toFixed(4)}, ${y.toFixed(4)}); let o: vec2f = vec2f(b.x * cs - b.y * sn, b.x * sn + b.y * cs) * st; let len: f32 = max(length(o), 0.5);
    let rise: f32 = d0 - 0.5 * (${depthAt('p + o')} + ${depthAt('p - o')}) - bias;
    shut = shut + clamp(rise / len, 0.0, 1.0) * clamp(3.0 - rise / len, 0.0, 1.0); }
`).join('')}  // (and it fades out far away, from 4 to 8 canvas heights: a floor towards its horizon is no fold)
  let near: f32 = clamp(2.0 - d0 / (U.grid.y * 4.0), 0.0, 1.0);
  // (1 / (1 + x): at first as dark as 1 - x, and never black, however deep the fold)
  ${raw ? `return near * shut / ${(pairs.length * 0.5).toFixed(1)};` : `return 1.0 / (1.0 + max(${strength}, 0.0) * near * shut / ${(pairs.length * 0.5).toFixed(1)});`}`;
}

const FAR_PX = '100000000.0'; // (a depth this far or further: nothing there, as a Render Points gives it)

export const screenAO = {
  group: 'Light', title: 'Screen AO', also: ['SSAO', 'Ambient occlusion', 'AO', 'Cavity', 'Contact shadow', 'Crevice', 'Depth darken', 'Occlusion'],
  rule: 'verb', added: '2027-01-01', topics: ['3D>shade', 'Light'], after: ['outline', 'tonemap', 'output'],
  icon: '<circle cx="12" cy="12" r="7"/><path d="M7 15 q5 4 10 0"/><path d="M9 9 h0.01 M15 9 h0.01"/>',
  help: 'Darkens the folds, seams and corners of a picture with a depth, from that depth alone: no rays and no world, so it is cheap and calm at once. ' +
    'Wire the picture into source and its depth (of a Render Mesh, a Render Points or a Shade) into depth. It gives the picture darkened, and the darkness alone as "ao" (white is open), for a Blend, a Ramp or an ink look.',
  in: [{ name: 'source', type: 'color', help: 'the picture to darken: a Shade, a Render Mesh, anything with the same depth' },
    { name: 'depth', type: 'mono', label: 'depth', help: 'how far the surface is from the camera, in pixels: the depth of a Render Mesh, a Render Points or a Shade' }],
  types: { out: 'color', ao: { type: 'mono', label: 'ao' } },
  params: {
    strength: { v: 1, min: 0, max: 4, soft: [0, 2], help: 'how dark the folds get: 0 is none, 1 as it is, more is darker' },
    reach: { v: 24, min: 1, max: 400, soft: [4, 100], px: true, help: 'how far around a pixel it looks for what stands up beside it, in pixels: low darkens only the seams, high whole corners' },
  },
  out: {
    out: (c) => {
      const src = c.wired('source') ? c.in('source') : 'vec4f(0.0)';
      if (!c.wired('depth')) return `  return ${src};`;
      return `  let s: vec4f = ${src};\n  return vec4f(s.rgb * ${aoOf(c)}(p), s.a);`;
    },
    ao: (c) => (c.wired('depth') ? `  return vec4f(${aoOf(c)}(p));` : '  return vec4f(1.0);'),
  },
  uses: ['dark seams between the parts of a mesh, without a Shade', 'a hand-drawn look: the folds of a depth as ink'],
};
function aoOf(c) {
  const at = c.fn('aodepth', 'f32', () => `  let d: f32 = ${c.in('depth')}.x;\n  return select(d / U.cell, 4000000000.0, d >= ${FAR_PX});`);
  return c.fn('ao', 'f32', () => aoText((q) => `${at}(${q})`, c.u('strength'), c.u('reach')));
}

// The viewport AO of a Shade, calm (plan/viewport-1-jan-2027.md, finding 2): the fixed grain of aoText showed as stipple
// under shapes and along their outlines. So for a Shade on viewport (viewport.js puts these in, never saved) how shut
// each pixel is is worked out in a pass of its own (View AO, kept), then blurred over its neighbours that lie at about
// the same depth (View AO Blur), and the Shade makes it dark by its "viewport AO" (shade.js viewOut).
const DEPTHS = ['d0', 'd1', 'd2', 'd3'];
export const viewAONode = {
  hidden: true, group: 'Utility', title: 'View AO',
  help: 'How shut every pixel of a Shade on viewport is, from the depth of its surfaces: put in by the studio, never saved.',
  in: DEPTHS.map((name) => ({ name, type: 'mono', label: 'depth', help: 'the depth of one surface of the Shade, in pixels' })),
  types: { out: 'color' },
  params: {
    viewAO: { v: 0.8, min: 0, max: 4, help: 'as on the Shade: at 0 nothing is worked out' },
    viewAOReach: { v: 24, min: 1, max: 400, px: true, help: 'as on the Shade: how far around a pixel it looks' },
  },
  out: {
    out: (c) => {
      const all = DEPTHS.filter((k) => c.wired(k));
      if (!all.length) return '  return vec4f(0.0, 4000000000.0, 0.0, 1.0);';
      const vd = c.fn('aodepths', 'f32', () => `  var d: f32 = 4000000000.0;
${all.map((k) => `  { let e: f32 = ${c.in(k)}.x; if (e < ${FAR_PX}) { d = min(d, e / U.cell); } }
`).join('')}  return d;`);
      const x = c.fn('aoshut', 'f32', () => aoText((q) => `${vd}(${q})`, '1.0', c.u('viewAOReach'), true));
      return `  if (${c.u('viewAO')} <= 0.0) { return vec4f(0.0, ${vd}(p), 0.0, 1.0); }
  return vec4f(${x}(p), ${vd}(p), 0.0, 1.0);`;
    },
  },
};
// (a cross of 3 by 3 one cell apart and four two cells apart; a neighbour counts less the further its depth lies from
// that of the pixel, so a fold does not bleed over an outline)
const TAPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
export const viewAOBlur = {
  hidden: true, group: 'Utility', title: 'View AO Blur',
  help: 'Blurs the View AO of a Shade on viewport over its neighbours at the same depth: put in by the studio, never saved.',
  in: [{ name: 'source', type: 'color', help: 'a View AO: how shut in x, the depth in cells in y' }],
  types: { out: 'color' },
  params: {},
  out: {
    out: (c) => {
      if (!c.wired('source')) return '  return vec4f(0.0);';
      return `  let m: vec4f = ${c.in('source')};
  if (m.y >= 1000000.0) { return m; }
  let tol: f32 = 0.5 + m.y * 0.02;
  var sum: f32 = m.x;
  var w: f32 = 1.0;
${TAPS.map(([x, y]) => `  { let q: vec4f = ${c.in('source', `p + vec2f(${x.toFixed(1)}, ${y.toFixed(1)})`)}; let k: f32 = exp(-abs(q.y - m.y) / tol) * ${Math.abs(x) + Math.abs(y) > 2 || Math.abs(x) === 2 || Math.abs(y) === 2 ? '0.5' : '1.0'}; sum = sum + q.x * k; w = w + k; }
`).join('')}  return vec4f(sum / w, m.y, 0.0, 1.0);`;
    },
  },
};
