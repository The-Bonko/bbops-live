// bbops live — a Gaussian splat capture read into the grid of a Splat In (graph/splatin.js), in plain code.
//
// Three files are read: a .ply as Gaussian splatting writes it (binary, little endian), a .splat (32 bytes a splat)
// and a .spz (version 2 and 3). Of every splat: its place, colour, opacity, three sizes and its turn, and the colour by
// the angle you look from (the three bands of spherical harmonics above the flat colour, where the file has them: 15
// numbers for red, green and blue each; shColour below and the lib "sh" in nodes.js add them up the same way). They are brought into the space of bbops live:
// x to the right, y down, z towards the viewer.
//
// Then it is tidied ("keep: tidy"): splats you can hardly see go, and so do loose specks far from the rest and huge
// blobs around it; the middle (the median) goes to 0, and most of it (98 of every 100) fits in a ball 1 across. The
// splats are laid out along a Hilbert curve through that space, and thinned evenly to the count of the node.
//
// The grid: four cells per splat, SPLAT_ACROSS in a row (see splatin.js):
//   place x y z, size (twice the largest sigma) | colour times opacity, opacity | the three sigmas in parts of the
//   largest, 0 | the turn as a quaternion x y z w
// and with the colour by the angle ("sh") a second grid in half precision, twelve cells per splat: its 45 numbers, of each
// part red, green, blue, and 0 (half the memory of 32-bit numbers, and plenty for a colour).

import { half } from './meshvolume.js';

export const SPLAT_ACROSS = 512;
const C0 = 0.28209479177387814; // the flat part of the spherical harmonics
export const SH_PARTS = 15; // three bands: 3 + 5 + 7
// The fifteen shapes of the bands along a direction (as Gaussian splatting has them).
export function shBasis(x, y, z) {
  const xx = x * x, yy = y * y, zz = z * z;
  return [-0.4886025119029199 * y, 0.4886025119029199 * z, -0.4886025119029199 * x,
    1.0925484305920792 * x * y, -1.0925484305920792 * y * z, 0.31539156525252005 * (2 * zz - xx - yy), -1.0925484305920792 * x * z, 0.5462742152960396 * (xx - yy),
    -0.5900435899266435 * y * (3 * xx - yy), 2.890611442640554 * x * y * z, -0.4570457994644658 * y * (4 * zz - xx - yy), 0.3731763325901154 * z * (2 * zz - 3 * xx - 3 * yy),
    -0.4570457994644658 * x * (4 * zz - xx - yy), 1.445305721320277 * z * (xx - yy), -0.5900435899266435 * x * (xx - 3 * yy)];
}
// What the bands add to the colour seen along d (from the eye to the splat): sh holds 45 numbers, part k colour c at k * 3 + c.
export function shColour(sh, d, at = 0) {
  const b = shBasis(...d), out = [0, 0, 0];
  for (let k = 0; k < SH_PARTS; k++) for (let c = 0; c < 3; c++) out[c] += b[k] * sh[at + k * 3 + c];
  return out;
}
// In a mirror of one axis every shape stays itself or changes sign: MIRROR[axis][k].
export const MIRROR = [0, 1, 2].map((axis) => { const d = [0.3, 0.5, 0.8], m = [...d]; m[axis] = -m[axis]; const a = shBasis(...d), b = shBasis(...m); return a.map((v, k) => Math.sign(v * b[k]) || 1); });

// -> { n, pos, col (r, g, b, a), sig (three sigmas), rot (x, y, z, w), sh (45 per splat, or none) }, all
// Float32Array, in the space of bbops live.
export function readSplats(bytes, name = '') {
  const u8 = new Uint8Array(bytes), head = new TextDecoder().decode(u8.subarray(0, 4));
  if (head === 'ply\n' || head === 'ply\r') return readPly(bytes);
  if (u8[0] === 0x1f && u8[1] === 0x8b) throw new Error('a .spz has to be unpacked first (readSplatsAsync)');
  if (/\.splat$/i.test(name) || bytes.byteLength % 32 === 0) return readSplat(bytes);
  throw new Error('this is no .ply, .splat or .spz of splats');
}
export async function readSplatsAsync(bytes, name = '') {
  const u8 = new Uint8Array(bytes);
  if (u8[0] === 0x1f && u8[1] === 0x8b) return readSpz(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return readSplats(bytes, name);
}

const space = (n) => ({ n, pos: new Float32Array(n * 3), col: new Float32Array(n * 4), sig: new Float32Array(n * 3), rot: new Float32Array(n * 4) });
// A flip of one axis (a mirror): the place along it changes sign, and of the turn the two other parts; the ways of the
// colour by the angle are mirrored with it.
function flip(s, axis) {
  for (let i = 0; i < s.n; i++) {
    s.pos[i * 3 + axis] = -s.pos[i * 3 + axis];
    for (let k = 0; k < 3; k++) if (k !== axis) s.rot[i * 4 + k] = -s.rot[i * 4 + k];
    if (s.sh) for (let k = 0; k < SH_PARTS; k++) if (MIRROR[axis][k] < 0) for (let c = 0; c < 3; c++) s.sh[i * 45 + k * 3 + c] = -s.sh[i * 45 + k * 3 + c];
  }
  return s;
}
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

function readPly(bytes) {
  const u8 = new Uint8Array(bytes), top = new TextDecoder('latin1').decode(u8.subarray(0, Math.min(u8.length, 65536))), end = top.indexOf('end_header');
  const at = end < 0 ? -1 : top.indexOf('\n', end) + 1;
  if (at <= 0) throw new Error('the .ply has no end to its header');
  const lines = new TextDecoder().decode(u8.subarray(0, at)).split(/\r?\n/);
  if (!lines.some((l) => /^format binary_little_endian/.test(l))) throw new Error('only a binary .ply is read (little endian)');
  const SIZE = { char: 1, uchar: 1, int8: 1, uint8: 1, short: 2, ushort: 2, int16: 2, uint16: 2, int: 4, uint: 4, int32: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 };
  const elements = []; let el = null;
  for (const l of lines) {
    const w = l.trim().split(/\s+/);
    if (w[0] === 'element') { el = { name: w[1], count: +w[2], props: [], stride: 0 }; elements.push(el); }
    else if (w[0] === 'property' && el) {
      if (w[1] === 'list') throw new Error('a .ply with lists (a mesh) is no splat capture');
      el.props.push({ name: w[2], type: w[1], at: el.stride }); el.stride += SIZE[w[1]] || 4;
    }
  }
  let off = at; const vert = elements.find((e) => e.name === 'vertex');
  if (!vert) throw new Error('the .ply has no vertices');
  for (const e of elements) { if (e === vert) break; off += e.count * e.stride; } // (a compressed .ply has chunks first: not read)
  if (elements.some((e) => e.name === 'chunk')) throw new Error('a compressed .ply (with chunks) is not read yet: save it as a plain .ply or a .spz');
  const dv = new DataView(bytes), p = Object.fromEntries(vert.props.map((q) => [q.name, q]));
  const get = (q, base) => { switch (q.type) { case 'float': case 'float32': return dv.getFloat32(base + q.at, true); case 'double': case 'float64': return dv.getFloat64(base + q.at, true);
    case 'uchar': case 'uint8': return dv.getUint8(base + q.at); case 'char': case 'int8': return dv.getInt8(base + q.at); case 'ushort': case 'uint16': return dv.getUint16(base + q.at, true);
    case 'short': case 'int16': return dv.getInt16(base + q.at, true); case 'uint': case 'uint32': return dv.getUint32(base + q.at, true); default: return dv.getInt32(base + q.at, true); } };
  if (!p.x || !p.y || !p.z) throw new Error('the .ply has no x, y and z');
  const n = vert.count, s = space(n), sh = p.f_dc_0 && p.f_dc_1 && p.f_dc_2, rgb = p.red && p.green && p.blue;
  if (off + n * vert.stride > bytes.byteLength) throw new Error('the .ply is shorter than its header says');
  // f_rest_*: all parts of red first, then of green, then of blue
  const per = Math.min(SH_PARTS, Math.floor(vert.props.filter((q) => /^f_rest_\d+$/.test(q.name)).length / 3));
  const rest = per >= 3 ? [0, 1, 2].map((c) => Array.from({ length: per }, (_, k) => p['f_rest_' + (c * per + k)])) : null;
  if (rest && rest.flat().every(Boolean)) s.sh = new Float32Array(n * 45);
  for (let i = 0; i < n; i++) {
    const b = off + i * vert.stride;
    s.pos[i * 3] = get(p.x, b); s.pos[i * 3 + 1] = get(p.y, b); s.pos[i * 3 + 2] = get(p.z, b);
    const c = sh ? [0.5 + C0 * get(p.f_dc_0, b), 0.5 + C0 * get(p.f_dc_1, b), 0.5 + C0 * get(p.f_dc_2, b)] : rgb ? [get(p.red, b) / 255, get(p.green, b) / 255, get(p.blue, b) / 255] : [1, 1, 1];
    for (let k = 0; k < 3; k++) s.col[i * 4 + k] = clamp01(c[k]);
    s.col[i * 4 + 3] = p.opacity ? sigmoid(get(p.opacity, b)) : 1;
    for (let k = 0; k < 3; k++) s.sig[i * 3 + k] = p['scale_' + k] ? Math.exp(get(p['scale_' + k], b)) : 0.01;
    // rot_0 is w
    const w = p.rot_0 ? get(p.rot_0, b) : 1, x = p.rot_1 ? get(p.rot_1, b) : 0, y = p.rot_2 ? get(p.rot_2, b) : 0, z = p.rot_3 ? get(p.rot_3, b) : 0, l = Math.hypot(w, x, y, z) || 1;
    s.rot.set([x / l, y / l, z / l, w / l], i * 4);
    if (s.sh) for (let c = 0; c < 3; c++) for (let k = 0; k < per; k++) s.sh[i * 45 + k * 3 + c] = get(rest[c][k], b);
  }
  return flip(s, 2); // Gaussian splatting: x right, y down, z away from the viewer
}

function readSplat(bytes) {
  const n = Math.floor(bytes.byteLength / 32), s = space(n), f = new Float32Array(bytes, 0, n * 8), u8 = new Uint8Array(bytes);
  for (let i = 0; i < n; i++) {
    s.pos.set([f[i * 8], f[i * 8 + 1], f[i * 8 + 2]], i * 3);
    s.sig.set([f[i * 8 + 3], f[i * 8 + 4], f[i * 8 + 5]], i * 3);
    const b = i * 32 + 24;
    s.col.set([u8[b] / 255, u8[b + 1] / 255, u8[b + 2] / 255, u8[b + 3] / 255], i * 4);
    const w = (u8[b + 4] - 128) / 128, x = (u8[b + 5] - 128) / 128, y = (u8[b + 6] - 128) / 128, z = (u8[b + 7] - 128) / 128, l = Math.hypot(w, x, y, z) || 1;
    s.rot.set([x / l, y / l, z / l, w / l], i * 4);
  }
  return flip(s, 2); // as the .ply it was made of
}

function readSpz(bytes) {
  const dv = new DataView(bytes), u8 = new Uint8Array(bytes);
  if (dv.getUint32(0, true) !== 0x5053474e) throw new Error('this .spz does not start as a .spz does');
  const version = dv.getUint32(4, true), n = dv.getUint32(8, true), shDegree = u8[12], frac = u8[13];
  if (version < 2 || version > 3) throw new Error(`a .spz of version ${version} is not read (2 and 3 are)`);
  const s = space(n), scale = 1 / (1 << frac);
  let o = 16;
  for (let i = 0; i < n * 3; i++, o += 3) { let v = u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16); if (v & 0x800000) v -= 0x1000000; s.pos[i] = v * scale; }
  for (let i = 0; i < n; i++) s.col[i * 4 + 3] = u8[o++] / 255;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) s.col[i * 4 + k] = clamp01(0.5 + C0 * ((u8[o++] / 255 - 0.5) / 0.15));
  for (let i = 0; i < n * 3; i++) s.sig[i] = Math.exp(u8[o++] / 16 - 10);
  for (let i = 0; i < n; i++) {
    const r = [0, 0, 0, 0];
    if (version === 2) {
      for (let k = 0; k < 3; k++) r[k] = u8[o++] / 127.5 - 1;
      r[3] = Math.sqrt(Math.max(0, 1 - r[0] * r[0] - r[1] * r[1] - r[2] * r[2]));
    } else { // the three smallest parts, ten bits each, and which one is the largest
      let comp = (u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0; o += 4;
      const largest = comp >>> 30, mask = 511; let sum = 0;
      for (let k = 3; k >= 0; k--) if (k !== largest) { const mag = comp & mask, neg = (comp >>> 9) & 1; comp >>>= 10; r[k] = Math.SQRT1_2 * mag / mask * (neg ? -1 : 1); sum += r[k] * r[k]; }
      r[largest] = Math.sqrt(Math.max(0, 1 - sum));
    }
    const l = Math.hypot(...r) || 1;
    s.rot.set(r.map((v) => v / l), i * 4);
  }
  // then the colour by the angle: per splat per band its parts, each red, green, blue, as (byte - 128) / 128
  const parts = [0, 3, 8, 15][Math.min(shDegree, 3)] || 0;
  if (parts && o + n * parts * 3 <= u8.length) {
    s.sh = new Float32Array(n * 45);
    for (let i = 0; i < n; i++, o += parts * 3) for (let j = 0; j < parts * 3; j++) s.sh[i * 45 + j] = (u8[o + j] - 128) / 128;
  }
  return flip(s, 1); // .spz: x right, y up, z towards the viewer
}

// A place on a Hilbert curve through a cube of 1024 cells each way (Skilling's way): near on the curve is near in space.
function hilbert3(x, y, z) {
  const X = [x, y, z];
  for (let Q = 512; Q > 1; Q >>= 1) {
    const P = Q - 1;
    for (let i = 0; i < 3; i++) { if (X[i] & Q) X[0] ^= P; else { const t = (X[0] ^ X[i]) & P; X[0] ^= t; X[i] ^= t; } }
  }
  X[1] ^= X[0]; X[2] ^= X[1];
  let t = 0;
  for (let Q = 512; Q > 1; Q >>= 1) if (X[2] & Q) t ^= Q - 1;
  X[0] ^= t; X[1] ^= t; X[2] ^= t;
  let d = 0;
  for (let b = 9; b >= 0; b--) for (let i = 0; i < 3; i++) d = d * 2 + ((X[i] >> b) & 1);
  return d;
}
const median = (a) => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
const part = (a, q) => { const s = Float64Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const sample = (n, most = 60000) => { const step = Math.max(1, Math.floor(n / most)), out = []; for (let i = 0; i < n; i += step) out.push(i); return out; };

// -> { data: Float32Array for the grid, rows, kept: how many splats are in it, read: how many were in the file }
// sh: also the colour by the angle, as the bits of half floats (twelve cells per splat; 0 where the capture has none).
export function packSplats(s, most, keep = 'tidy', sh = false) {
  const n = s.n, tidy = keep !== 'everything', some = sample(n);
  const mid = [0, 1, 2].map((k) => median(some.map((i) => s.pos[i * 3 + k])));
  const far = (i) => Math.hypot(s.pos[i * 3] - mid[0], s.pos[i * 3 + 1] - mid[1], s.pos[i * 3 + 2] - mid[2]);
  const big = (i) => Math.max(s.sig[i * 3], s.sig[i * 3 + 1], s.sig[i * 3 + 2]);
  const r90 = part(some.map(far), 0.9) || 1;
  let list = [];
  for (let i = 0; i < n; i++) if (!tidy || (s.col[i * 4 + 3] >= 0.02 && far(i) <= 2.5 * r90 && big(i) <= 0.5 * r90 && Number.isFinite(far(i)))) list.push(i);
  if (!list.length) throw new Error('nothing is left of the capture once it is tidied: try "keep: everything"');
  const R = part(sample(list.length).map((k) => far(list[k])), 0.98) || 1, D = 2 * R;
  // along the curve, in the box of the ball and a little more
  const key = new Float64Array(n), cell = (v, k) => Math.max(0, Math.min(1023, Math.floor(((v - mid[k]) / (2.5 * D) + 0.5) * 1024)));
  for (const i of list) key[i] = hilbert3(cell(s.pos[i * 3], 0), cell(s.pos[i * 3 + 1], 1), cell(s.pos[i * 3 + 2], 2));
  list.sort((a, b) => key[a] - key[b] || a - b);
  if (list.length > most) { const all = list; list = Array.from({ length: most }, (_, k) => all[Math.floor((k + 0.5) * all.length / most)]); }
  const rows = Math.ceil(most / SPLAT_ACROSS), data = new Float32Array(rows * SPLAT_ACROSS * 16), bands = sh ? new Uint16Array(rows * SPLAT_ACROSS * 48) : null;
  list.forEach((i, k) => {
    const o = k * 16, g = big(i) || 1e-6, a = Math.min(s.col[i * 4 + 3], 0.99);
    data.set([(s.pos[i * 3] - mid[0]) / D, (s.pos[i * 3 + 1] - mid[1]) / D, (s.pos[i * 3 + 2] - mid[2]) / D, 2 * g / D,
      s.col[i * 4] * a, s.col[i * 4 + 1] * a, s.col[i * 4 + 2] * a, a,
      s.sig[i * 3] / g, s.sig[i * 3 + 1] / g, s.sig[i * 3 + 2] / g, 0,
      s.rot[i * 4], s.rot[i * 4 + 1], s.rot[i * 4 + 2], s.rot[i * 4 + 3]], o);
    if (bands && s.sh) for (let j = 0; j < 45; j++) bands[k * 48 + j] = half(s.sh[i * 45 + j]);
  });
  return { data, bands, rows, kept: list.length, read: n };
}

// The whole way, from the bytes of a file.
export async function splatGridOf(bytes, name, most, keep, sh = false) {
  return packSplats(await readSplatsAsync(bytes, name), most, keep, sh);
}
