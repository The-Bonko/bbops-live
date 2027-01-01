// bbops live — Outline: lines where a picture with a depth has an edge (plan/viewport-1-jan-2027.md): where the depth
// jumps (the outline of a shape against what lies behind it), where the way the surface faces turns sharply (a crease),
// and where one object meets another (its id). For a viewport that reads well, and for ink, toon and technical looks, on
// a Render Mesh, a Render Points, a Volume Surface or a Shade.
//
// For every pixel, pairs of places on either side of it at half the width of the line (four directions): the depth of a
// pair against that of the pixel (so a plane, also one seen at a glancing angle, gives no line: the two sides cancel), the
// way they face against the way it faces, and their ids. No rays, one pass.

const FAR_PX = '100000000.0'; // (as a Render Points gives it where nothing is)

export const inkOutline = {
  group: 'Light', title: 'Outline', also: ['Edges', 'Ink', 'Toon', 'Cel', 'Contour', 'Silhouette', 'Line art', 'Sketch', 'Technical', 'Crease', 'Edge detect 3D', 'Freestyle'],
  rule: 'verb', added: '2027-01-01', topics: ['3D>shade', 'Light'], after: ['screenao', 'output'],
  icon: '<path d="M6 17c1-6 4-10 7-10s5 3 5 6-3 5-6 5-5-1-6-1z"/><path d="M3 21h18"/>',
  help: 'Draws lines where a picture with a depth has an edge: the outline of a shape against what is behind it (from the depth), creases where the surface turns sharply (from the normal), and where one object meets another (from the id). ' +
    'Wire the picture into source and the depth of the same surface into depth; normal and id are optional. For a viewport that reads well, and for ink, toon or technical looks. "lines" gives the lines alone, white on black.',
  in: [{ name: 'source', type: 'color', help: 'the picture to draw the lines on: a Shade, a Render Mesh, anything with the same depth. Nothing wired: the lines on white' },
    { name: 'depth', type: 'mono', label: 'depth', help: 'how far the surface is, in pixels: the depth of a Render Mesh, a Render Points, a Volume Surface or a Shade' },
    { name: 'normal', type: 'color', label: 'normal', help: 'which way the surface faces (the normal of a Render Mesh, a Render Points or a Volume Surface): lines on its creases too' },
    { name: 'id', type: 'mono', label: 'id', help: 'a number per object (the id of a Render Mesh): a line where one meets another' }],
  types: { out: 'color', lines: { type: 'mono', label: 'lines' } },
  params: {
    width: { v: 2, min: 0.5, max: 20, soft: [1, 6], px: true, help: 'how wide the lines are, in pixels' },
    colour: { v: [0.05, 0.05, 0.06], help: 'the colour of the lines' },
    outline: { v: 1, min: 0, max: 4, soft: [0, 2], help: 'how readily the depth makes a line: at the outline of a shape, and where one stands in front of another. 0 is none' },
    crease: { v: 1, min: 0, max: 4, soft: [0, 2], help: 'with a normal wired: how readily a sharp turn of the surface makes a line. 0 is none, more draws softer creases too' },
    amount: { v: 1, min: 0, max: 1, help: 'how strongly the lines cover the picture' },
  },
  out: {
    out: (c) => {
      const src = c.wired('source') ? c.in('source') : 'vec4f(1.0)';
      if (!c.wired('depth') && !c.wired('normal') && !c.wired('id')) return `  return ${src};`;
      return `  let s: vec4f = ${src};
  let l: f32 = ${inkOf(c)}(p) * clamp(${c.u('amount')}, 0.0, 1.0);
  let a: f32 = max(s.a, l);
  return vec4f(mix(s.rgb, ${c.u('colour')} * a, l), a);`;
    },
    lines: (c) => (c.wired('depth') || c.wired('normal') || c.wired('id') ? `  return vec4f(${inkOf(c)}(p));` : '  return vec4f(0.0);'),
  },
  uses: ['the edges of a low-poly model drawn in ink', 'a toon look: flat light with a dark outline'],
};

function inkOf(c) {
  const d = c.wired('depth') && c.fn('inkd', 'f32', () => `  let d: f32 = ${c.in('depth')}.x;\n  return select(d / U.cell, 4000000000.0, d >= ${FAR_PX});`);
  const n = c.wired('normal') && c.fn('inkn', 'vec4f', () => `  let v: vec4f = ${c.in('normal')};\n  if (v.w <= 0.001 || dot(v.xyz, v.xyz) < 0.000001) { return vec4f(0.0); }\n  return vec4f(normalize(v.xyz), 1.0);`);
  const id = c.wired('id') && c.fn('inki', 'f32', () => `  return ${c.in('id')}.x;`);
  const dirs = [[1, 0], [0, 1], [0.7071, 0.7071], [0.7071, -0.7071]];
  return c.fn('ink', 'f32', () => `  let r: f32 = max(${c.u('width')} * 0.5, 0.5);
${d ? `  let d0: f32 = ${d}(p);
` : ''}${n ? `  let n0: vec4f = ${n}(p);
` : ''}${id ? `  let i0: f32 = ${id}(p);
` : ''}  var e: f32 = 0.0;
${dirs.map(([x, y]) => `  { let o: vec2f = vec2f(${x.toFixed(4)}, ${y.toFixed(4)}) * r;
${d ? `    let da: f32 = ${d}(p + o);
    let db: f32 = ${d}(p - o);
    let near: f32 = max(min(d0, min(da, db)), 1.0);
    // (the depth of the pair against that of the pixel, as a part of the nearest: 0 on any plane)
    let bend: f32 = abs(0.5 * (min(da, near * 8.0) + min(db, near * 8.0)) - min(d0, near * 8.0)) / near;
    e = max(e, smoothstep(0.02, 0.05, bend * ${c.u('outline')}));
` : ''}${n ? `    let na: vec4f = ${n}(p + o);
    let nb: vec4f = ${n}(p - o);
    if (n0.w > 0.5 && na.w > 0.5) { e = max(e, smoothstep(0.25, 0.5, (1.0 - dot(n0.xyz, na.xyz)) * ${c.u('crease')})); }
    if (n0.w > 0.5 && nb.w > 0.5) { e = max(e, smoothstep(0.25, 0.5, (1.0 - dot(n0.xyz, nb.xyz)) * ${c.u('crease')})); }
` : ''}${id ? `    if (abs(${id}(p + o) - i0) > 0.5 || abs(${id}(p - o) - i0) > 0.5) { e = 1.0; }
` : ''}  }
`).join('')}  return e;`);
}
