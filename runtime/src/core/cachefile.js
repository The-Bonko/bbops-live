// bbops live — a simulation worked out somewhere else, in one file: .bbcache (Cache In, caches.js).
//
// A program outside bbops live (Houdini, Warp, Newton, code of your own) works a heavy simulation out once and writes
// every picture of it. bbops live only plays that back. The file is ours and small to write:
//
//   8 bytes     "BBCACHE1"
//   4 bytes     how long the header is (little endian)
//   header      JSON, filled up with spaces to a multiple of 4 bytes
//   pictures    one after another, each "stride" bytes
//
// The header: { points: { count, frames, fps, box: [x0, y0, z0, x1, y1, z1], colour, most, stride } }
//
// A picture of points holds, per point: x, y, z and size as four numbers of 16 bits; x, y and z in parts of the box
// (0 to 65535), size in parts of "most" (0: the point is not there in this picture). With "colour", after all of
// those: red, green, blue and alpha per point, a byte each. Row k is the same point in every picture.
// The space is ours: x to the right, y down, z towards the viewer. The whole file may be gzipped.
//
// Plain code, for the browser and for Node (tools/makecache.mjs writes with it, tools/cache/bbcache.py writes the same).

const MAGIC = 'BBCACHE1';
export const CACHE_ACROSS = 512; // points in a row of the grid of a Cache In, two cells each (place and size, colour)
export const CACHE_SLOTS = 6;    // pictures of the file in that grid at a time
export const cacheGrid = (n) => [CACHE_ACROSS * 2, Math.ceil(n / CACHE_ACROSS) * CACHE_SLOTS];
const pad4 = (n) => (n + 3) & ~3;

// frames: [{ pos: Float32Array (3 per point), size?: Float32Array (1 per point, 0: not there), col?: Uint8Array (4 per point) }]
// Gives the bytes of a .bbcache. Every picture has the same number of points.
export function writeCache({ fps = 24, frames }) {
  if (!frames?.length) throw new Error('a cache needs at least one picture');
  const count = frames[0].pos.length / 3;
  if (!Number.isInteger(count) || !count) throw new Error('a picture needs three numbers per point');
  const sized = frames.some((f) => f.size), colour = frames.some((f) => f.col);
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  let most = 0;
  for (const f of frames) {
    if (f.pos.length !== count * 3) throw new Error('every picture of a cache has the same number of points: a point that is gone gets the size 0');
    for (let i = 0; i < count; i++) {
      if (f.size && !(f.size[i] > 0)) continue;
      for (let k = 0; k < 3; k++) { const v = f.pos[i * 3 + k]; if (v < box[k]) box[k] = v; if (v > box[k + 3]) box[k + 3] = v; }
      if (f.size && f.size[i] > most) most = f.size[i];
    }
  }
  if (!(box[0] <= box[3])) throw new Error('no point of the cache is there in any picture');
  if (!sized) most = Math.max(box[3] - box[0], box[4] - box[1], box[5] - box[2], 1e-9) / 250; // (a file without sizes: points of 1/250 of the box)
  const stride = count * (colour ? 12 : 8);
  const head = { points: { count, frames: frames.length, fps, box: box.map((v) => +v.toPrecision(9)), colour, most: +most.toPrecision(9), stride } };
  const text = new TextEncoder().encode(JSON.stringify(head)), start = 12 + pad4(text.length);
  const out = new Uint8Array(start + stride * frames.length);
  out.set(new TextEncoder().encode(MAGIC)); new DataView(out.buffer).setUint32(8, pad4(text.length), true);
  out.fill(32, 12, start); out.set(text, 12);
  const b = head.points.box, span = [0, 1, 2].map((k) => Math.max(b[k + 3] - b[k], 1e-12));
  frames.forEach((f, at) => {
    const q = new Uint16Array(out.buffer, start + at * stride, count * 4);
    for (let i = 0; i < count; i++) {
      const s = f.size ? f.size[i] : most;
      if (!(s > 0)) continue; // (not there: all 0)
      for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(Math.min(Math.max((f.pos[i * 3 + k] - b[k]) / span[k], 0), 1) * 65535);
      q[i * 4 + 3] = Math.max(1, Math.round(Math.min(s / most, 1) * 65535));
    }
    if (colour) { const c = out.subarray(start + at * stride + count * 8, start + (at + 1) * stride); if (f.col) c.set(f.col); else c.fill(255); }
  });
  return out;
}

const gzipped = (u) => u[0] === 0x1f && u[1] === 0x8b;
export async function gunzip(bytes) {
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new Uint8Array(out);
}

// The bytes of a .bbcache (an ArrayBuffer or Uint8Array, gzipped or not) -> what is in it.
//   points: { count, frames, fps, colour, wide: [x, y, z] (the box in parts of its largest side),
//             into(k, n, out): picture k as n points in out (Float32Array, 8 per point: x y z size, r g b a), in a box
//             1 across at most around the middle; a file with more points than n is thinned evenly }
export async function readCache(buffer) {
  let u = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (gzipped(u)) u = await gunzip(u);
  if (u.length < 16 || new TextDecoder().decode(u.subarray(0, 8)) !== MAGIC) throw new Error('this is not a .bbcache (it does not start with BBCACHE1)');
  const view = new DataView(u.buffer, u.byteOffset, u.byteLength), len = view.getUint32(8, true);
  let head;
  try { head = JSON.parse(new TextDecoder().decode(u.subarray(12, 12 + len))); } catch { throw new Error('the header of the cache cannot be read'); }
  const p = head.points;
  if (!p) throw new Error('the cache holds no points');
  const { count, frames, fps, box, colour, most } = p, stride = count * (colour ? 12 : 8), start = 12 + len;
  if (!(count > 0 && frames > 0 && fps > 0) || box?.length !== 6) throw new Error('the header of the cache is not complete');
  if (u.length < start + stride * frames) throw new Error(`the cache is cut off: it says ${frames} pictures of ${count} points, and holds ${Math.max(0, Math.floor((u.length - start) / stride))}`);
  const span = [0, 1, 2].map((k) => Math.max(box[k + 3] - box[k], 0)), side = Math.max(...span, 1e-12);
  const aligned = (u.byteOffset + start) % 2 === 0;
  return { points: { count, frames, fps, colour: !!colour, wide: span.map((v) => v / side),
    into(k, n, out) {
      const at = start + Math.min(Math.max(k | 0, 0), frames - 1) * stride;
      const q = aligned ? new Uint16Array(u.buffer, u.byteOffset + at, count * 4) : new Uint16Array(u.slice(at, at + count * 8).buffer);
      const c = colour ? u.subarray(at + count * 8, at + stride) : null;
      const live = Math.min(n, count), sx = span[0] / side / 65535, sy = span[1] / side / 65535, sz = span[2] / side / 65535, ss = most / side / 65535;
      const ox = -span[0] / side / 2, oy = -span[1] / side / 2, oz = -span[2] / side / 2;
      for (let i = 0; i < live; i++) {
        const j = count > n ? Math.floor(i * count / n) : i, o = i * 8;
        const s = q[j * 4 + 3];
        out[o] = ox + q[j * 4] * sx; out[o + 1] = oy + q[j * 4 + 1] * sy; out[o + 2] = oz + q[j * 4 + 2] * sz; out[o + 3] = s * ss;
        if (c) { out[o + 4] = c[j * 4] / 255; out[o + 5] = c[j * 4 + 1] / 255; out[o + 6] = c[j * 4 + 2] / 255; out[o + 7] = c[j * 4 + 3] / 255; } else { out[o + 4] = 1; out[o + 5] = 1; out[o + 6] = 1; out[o + 7] = 1; }
      }
      out.fill(0, live * 8, n * 8);
      return out;
    } } };
}

// Which two pictures a moment shows, how far between them, and which way it goes (1: towards b, -1: towards a, 0: it
// stands still). t: seconds since "start"; end: 'hold', 'loop' or 'swing'.
export function cacheMoment(t, { frames, fps }, speed = 1, end = 'hold') {
  let f = t * speed * fps, way = Math.sign(speed) || 0;
  if (!Number.isFinite(f)) f = 0;
  const last = frames - 1;
  if (last <= 0) return { a: 0, b: 0, mix: 0, way: 0 };
  if (end === 'loop') { f = ((f % frames) + frames) % frames; const a = Math.floor(f); return { a, b: (a + 1) % frames, mix: f - a, way }; }
  if (end === 'swing') { f = ((f % (2 * last)) + 2 * last) % (2 * last); if (f > last) { f = 2 * last - f; way = -way; } }
  else if (f <= 0 || f >= last) way = 0;
  f = Math.min(Math.max(f, 0), last);
  const a = Math.min(Math.floor(f), last - 1);
  return { a, b: a + 1, mix: f - a, way };
}
