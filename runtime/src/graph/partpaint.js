// bbops live — paint on a part of a Model (Shape 3D, "paint"; the mode Paint of the workspace, studio/modelspace.js).
//
// The paint is text, a dab a line: "x y z r red green blue soft", the place in the shape's own space over its half
// sizes (so -1 to 1 across it: the paint goes along when the part moves, turns, or is made larger, and stretches with
// it), r how large the dab is in the same measure, the colour 0 to 1, soft 0 (a hard edge) to 1. "soft" + 2 rubs out:
// there the shape's own colour comes back. Later dabs lie over earlier ones. core/paints.js puts them in a grid of two
// rows (place and size, colour and soft), so a new dab needs no new kernels.

export const PAINT_N = 256; // the most dabs a part keeps: the newest

// The dabs of a text, in order: [{ at: [x, y, z], r, rgb: [r, g, b], soft, rub }].
export function dabsOf(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const n = line.trim().split(/\s+/).map(Number);
    if (n.length < 8 || n.some((v) => !Number.isFinite(v)) || !(n[3] > 0)) continue;
    out.push({ at: n.slice(0, 3), r: n[3], rgb: n.slice(4, 7), soft: n[7] >= 2 ? n[7] - 2 : n[7], rub: n[7] >= 2 });
  }
  return out.slice(-PAINT_N);
}
export const dabLine = ({ at, r, rgb, soft = 0, rub = false }) => [...at, r, ...rgb].map((v) => Math.round(v * 1000) / 1000).join(' ') + ' ' + (Math.round(Math.min(Math.max(soft, 0), 1) * 100) / 100 + (rub ? 2 : 0));

// The grid of a part: PAINT_N across, two rows; a dab of size 0 ends the list.
export function bakePaint(text) {
  const dabs = dabsOf(text), data = new Float32Array(PAINT_N * 2 * 4);
  dabs.forEach((d, i) => {
    data.set([...d.at, d.r], i * 4);
    data.set([...d.rgb, d.soft + (d.rub ? 2 : 0)], (PAINT_N + i) * 4);
  });
  return { data, dabs: dabs.length };
}

// The colour of a painted part (with q and h of local(c) there): its own colour, with every dab over it.
export const paintColour = (g, base) => `  let base: vec3f = ${base};
  var col: vec3f = base;
  let un: vec3f = q / max(h, vec3f(0.0001));
  // (a dab is round on the part itself: its distance is measured in the part's own size, and its radius in the mean of it)
  let hh: vec3f = max(h, vec3f(0.0001));
  let mh: f32 = (hh.x + hh.y + hh.z) / 3.0;
  for (var i: i32 = 0; i < ${PAINT_N}; i++) {
    let a: vec4f = ${g}Raw(vec2i(i, 0));
    if (a.w <= 0.0) { break; }
    let b: vec4f = ${g}Raw(vec2i(i, 1));
    let rub: bool = b.w >= 2.0;
    let soft: f32 = max(select(b.w, b.w - 2.0, rub), 0.02);
    let k: f32 = 1.0 - smoothstep(1.0 - soft, 1.0, length((un - a.xyz) * hh) / (a.w * mh));
    col = mix(col, select(b.xyz, base, rub), k);
  }
  return vec4f(col, 1.0);`;

// The paint of a twin of auto mirror (model.js mirrorParams): every dab the other way round across its own x.
export const flipPaint = (text) => dabsOf(text).map((d) => dabLine({ ...d, at: [-d.at[0], d.at[1], d.at[2]] })).join('\n');
