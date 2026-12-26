// bbops live — colours as paint, in six bands of the spectrum. For "colors: paint" of Fluid 3D with "bands" on 6 (mpm.js).
//
// Paint does not mix as light does. What a paint swallows and what it scatters back add up (Kubelka and Munk), and that
// goes per wavelength: a yellow and a blue both give back some green, so together they are green. Three channels know
// too little of that: there, cyan is just green plus blue. So a colour is first made a spectrum of six bands, from
// violet to deep red, the bands are mixed, and the colour is worked back.
//
// The table is our own, and small. Three spectra for red, green and blue that add up to white in every band (R has a
// little violet in it, as a red paint has: that is where purple comes from). The colour of a spectrum is M times it,
// with M such that those three give back exactly red, green and blue. Cyan, magenta and yellow get spectra of their
// own, as those paints have (a yellow gives back no violet at all; green plus red would), each moved as little as
// needed to give exactly its colour. A colour is then white for what its three channels share, one of cyan, magenta
// and yellow for what two of them share, and one of red, green and blue for the rest (after Smits, 1999). So a colour
// that is not mixed comes back as it went in, and no data of anybody else is in here.

const VIOLET = 0.08; // how much of the violet band a red gives back
const R = [VIOLET, 0, 0, 0.1, 0.9, 1], G = [0, 0.1, 0.8, 0.9, 0.1, 0], B = [1 - VIOLET, 0.9, 0.2, 0, 0, 0];
const WANT = { C: [0.7, 1, 1, 0.7, 0.05, 0], M: [1, 0.75, 0.05, 0, 0.75, 1], Y: [0, 0, 0.35, 1, 1, 1] };
const dot = (a, b) => a.reduce((s, x, k) => s + x * b[k], 0), add = (a, b, f = 1) => a.map((x, k) => x + f * b[k]);
const inv3 = (m) => { const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2], A = e * i - f * h, D = -(d * i - f * g), C = d * h - e * g, det = a * A + b * D + c * C;
  return [[A, -(b * i - c * h), b * f - c * e], [D, a * i - c * g, -(a * f - c * d)], [C, -(a * h - b * g), a * e - b * d]].map((r) => r.map((x) => x / det)); };
const three = [R, G, B];
// The colour of a spectrum: three rows of six.
export const BACK = inv3(three.map((a) => three.map((b) => dot(a, b)))).map((row) => R.map((_, k) => row.reduce((s, x, j) => s + x * three[j][k], 0)));
// A wanted spectrum, moved as little as needed to have exactly the colour "base" has.
const fit = (want, base) => { const off = [0, 1, 2].map((ch) => dot(BACK[ch], add(want, base, -1))); return add(want, R.map((_, k) => off[0] * R[k] + off[1] * G[k] + off[2] * B[k]), -1); };
export const SPECTRA = { R, G, B, C: fit(WANT.C, add(G, B)), M: fit(WANT.M, add(R, B)), Y: fit(WANT.Y, add(R, G)) };

const LEAST = 0.03; // the blackest paint still gives this much back
// The same in plain numbers, for a test: the six bands of a colour, a mix of two colours.
export const bandsOf = ([r, g, b]) => { const w = Math.min(r, g, b), c = Math.min(g, b) - w, m = Math.min(r, b) - w, y = Math.min(r, g) - w, p = [r - w - m - y, g - w - c - y, b - w - c - m];
  return R.map((_, k) => w + c * SPECTRA.C[k] + m * SPECTRA.M[k] + y * SPECTRA.Y[k] + p[0] * R[k] + p[1] * G[k] + p[2] * B[k]); };
export const toPaint = (x) => { const v = Math.min(Math.max(x, LEAST), 1); return (1 - v) ** 2 / (2 * v); };
export const fromPaint = (k) => 1 + k - Math.sqrt(k * k + 2 * k);
export const colourOf = (paint) => BACK.map((row) => Math.max(dot(row, paint.map(fromPaint)), 0));

// Kernel text. part: 0 for the first three bands, 1 for the last three.
const v3 = (a, part) => `vec3f(${a.slice(part * 3, part * 3 + 3).map((x) => x.toFixed(5)).join(', ')})`;
// Statements that make "band" (a vec3f) of the colour "rgb" (kernel text of a vec3f).
export const bandsText = (rgb, part) => `    let base: vec3f = clamp(${rgb}, vec3f(0.0), vec3f(1.0));
    let white: f32 = min(base.x, min(base.y, base.z));
    let left: vec3f = base - white;
    let two: vec3f = vec3f(min(left.y, left.z), min(left.x, left.z), min(left.x, left.y)); // cyan, magenta, yellow: one of them at most
    let one: vec3f = left - vec3f(two.y + two.z, two.x + two.z, two.x + two.y);
    let band: vec3f = vec3f(white) + two.x * ${v3(SPECTRA.C, part)} + two.y * ${v3(SPECTRA.M, part)} + two.z * ${v3(SPECTRA.Y, part)}
      + one.x * ${v3(R, part)} + one.y * ${v3(G, part)} + one.z * ${v3(B, part)};
`;
// The colour of the two halves of a spectrum (kernel text of two vec3f).
export const colourText = (lo, hi) => `max(vec3f(${BACK.map((row) => `dot(${v3(row, 0)}, ${lo}) + dot(${v3(row, 1)}, ${hi})`).join(', ')}), vec3f(0.0))`;
