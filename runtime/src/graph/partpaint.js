// bbops live — paint on a part of a Model (Shape 3D, "paint"; the mode Paint of the workspace, studio/modelspace.js).
//
// The paint is text, a dab a line: "x y z r red green blue soft", the place in the shape's own space over its half
// sizes (so -1 to 1 across it: the paint goes along when the part moves, turns, or is made larger, and stretches with
// it), r how large the dab is in the same measure, the colour 0 to 1, soft 0 (a hard edge) to 1. "soft" + 2 rubs out:
// there the shape's own colour comes back. Later dabs lie over earlier ones. core/paints.js puts them in a grid of two
// rows (place and size, colour and soft), so a new dab needs no new kernels.
// A dab can carry a material as well, a ninth number (PAINT_MATS: 1 matte, 2 gloss, 3 metal, 4 glass): its look lies
// over the look of the shape where the dab is. A shape whose paint has such a dab has "paintmat" on (the studio sets it
// with the first one, a build once), and a third row in its grid, the look of each dab; without it nothing changes.
// The fifth, glow, is light rather than a look: the dab gives light of itself in its own colour, its strength a tenth
// number (4 when there is none). Its third row is (strength, 0, 0, 0), which paintLook passes over (a rough of 0 is no
// look); the row "heat" of the shape reads it once the shape has "paintglow" on (the first glow dab: one build).

export const PAINT_N = 256; // the most dabs a part keeps: the newest
// The materials a dab can carry, in the order of their number, with their look (gloss, rough, metal, clear: volume.js MATERIALS).
export const PAINT_MATS = [['matte', [0.15, 0.9, 0, 0]], ['gloss', [0.9, 0.3, 0, 0]], ['metal', [1.5, 0.12, 1, 0]], ['glass', [1.4, 0.08, 0, 0.95]], ['glow', null]];
export const GLOW_MAT = 5, GLOW_DAB = 4; // (the number of glow, and the strength of a glow dab that says none)

// The dabs of a text, in order: [{ at: [x, y, z], r, rgb: [r, g, b], soft, rub }].
export function dabsOf(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const n = line.trim().split(/\s+/).map(Number);
    if (n.length < 8 || n.some((v) => !Number.isFinite(v)) || !(n[3] > 0)) continue;
    const mat = n.length >= 9 && n[8] >= 1 && n[8] <= PAINT_MATS.length ? Math.round(n[8]) : 0, rub = n[7] >= 2;
    const glow = mat === GLOW_MAT && !rub ? (n.length >= 10 && n[9] > 0 ? n[9] : GLOW_DAB) : 0;
    out.push({ at: n.slice(0, 3), r: n[3], rgb: n.slice(4, 7), soft: rub ? n[7] - 2 : n[7], rub, ...(mat ? { mat } : null), ...(glow ? { glow } : null) });
  }
  return out.slice(-PAINT_N);
}
export const dabLine = ({ at, r, rgb, soft = 0, rub = false, mat = 0, glow = 0 }) => [...at, r, ...rgb].map((v) => Math.round(v * 1000) / 1000).join(' ') + ' ' + (Math.round(Math.min(Math.max(soft, 0), 1) * 100) / 100 + (rub ? 2 : 0)) + (mat > 0 && !rub ? ' ' + Math.round(mat) + (mat === GLOW_MAT && glow > 0 && glow !== GLOW_DAB ? ' ' + Math.round(glow * 100) / 100 : '') : '');
// Does a paint carry a material anywhere (a look: glow is light, paintHasGlow)?
export const paintHasMat = (text) => dabsOf(text).some((d) => d.mat > 0 && d.mat < GLOW_MAT);
export const paintHasGlow = (text) => dabsOf(text).some((d) => d.mat === GLOW_MAT);

// The grid of a part: PAINT_N across, two rows; a dab of size 0 ends the list.
export function bakePaint(text, rows = 2) {
  const dabs = dabsOf(text), data = new Float32Array(PAINT_N * rows * 4);
  dabs.forEach((d, i) => {
    data.set([...d.at, d.r], i * 4);
    data.set([...d.rgb, d.soft + (d.rub ? 2 : 0)], (PAINT_N + i) * 4);
    // (the third row: the look of a dab that carries a material; 0 where it carries none: a rough of 0 is no material)
    if (rows > 2 && d.mat) data.set(d.mat === GLOW_MAT ? [d.glow, 0, 0, 0] : PAINT_MATS[d.mat - 1][1], (PAINT_N * 2 + i) * 4);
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

// The look of a shape whose paint carries materials ("paintmat"): its own look (own: the text of ownLook, a return), with
// the look of every dab that carries one over it, as the colour goes (with q and h of local(c) there).
export const paintLook = (g, own) => `  var lk: vec4f = vec4f(0.0);
  {
${own.replace(/return ([^;]*);/g, 'lk = $1;')}
  }
  let un: vec3f = q / max(h, vec3f(0.0001));
  let hh: vec3f = max(h, vec3f(0.0001));
  let mh: f32 = (hh.x + hh.y + hh.z) / 3.0;
  for (var i: i32 = 0; i < ${PAINT_N}; i++) {
    let a: vec4f = ${g}Raw(vec2i(i, 0));
    if (a.w <= 0.0) { break; }
    let m: vec4f = ${g}Raw(vec2i(i, 2));
    if (m.y <= 0.0) { continue; }
    let b: vec4f = ${g}Raw(vec2i(i, 1));
    let soft: f32 = max(select(b.w, b.w - 2.0, b.w >= 2.0), 0.02);
    let k: f32 = 1.0 - smoothstep(1.0 - soft, 1.0, length((un - a.xyz) * hh) / (a.w * mh));
    // (a part of no material: the dab's look by itself, so its edge does not fade into a rough of 0, which is none)
    if (lk.y <= 0.0) { lk = select(lk, m, k > 0.5); } else { lk = mix(lk, m, k); }
  }
  return lk;`;

// The paint of a twin of auto mirror (model.js mirrorParams): every dab the other way round across its own x.
export const flipPaint = (text) => dabsOf(text).map((d) => dabLine({ ...d, at: [-d.at[0], d.at[1], d.at[2]] })).join('\n');

// The light a painted shape gives of itself (the row "heat", x): the strongest of its glow dabs where it is, softly at
// their edge as their colour goes; own: the shape's own glow (a number, or 0.0). With q and h of local(c) there.
export const paintGlowAt = (g, own) => `  var pglow: f32 = ${own};
  {
    let un: vec3f = q / max(h, vec3f(0.0001));
    let hh: vec3f = max(h, vec3f(0.0001));
    let mh: f32 = (hh.x + hh.y + hh.z) / 3.0;
    for (var i: i32 = 0; i < ${PAINT_N}; i++) {
      let a: vec4f = ${g}Raw(vec2i(i, 0));
      if (a.w <= 0.0) { break; }
      let m: vec4f = ${g}Raw(vec2i(i, 2));
      if (m.y > 0.0 || m.x <= 0.0) { continue; }
      let b: vec4f = ${g}Raw(vec2i(i, 1));
      let soft: f32 = max(select(b.w, b.w - 2.0, b.w >= 2.0), 0.02);
      let k: f32 = 1.0 - smoothstep(1.0 - soft, 1.0, length((un - a.xyz) * hh) / (a.w * mh));
      pglow = max(pglow, m.x * k);
    }
  }
`;
