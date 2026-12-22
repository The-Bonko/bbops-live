// bbops live — a track as text, to keep in a project file: where every point of a Point Tracker or a Blob Tracker was at
// every step of the timeline.
//
// track: { kind, from: the first step, n: how many slots, steps, sig: what it was made of, cols: { x, y, id, seen, … } }
// Every column has n * steps numbers, step after step. x and y are parts of the canvas (kept from -0.5 to 1.5, to 1/32767),
// seen, w, h and area are parts too, id is a whole number. What changes little from step to step takes little room: it is
// kept as differences, and packed.

const COLS = { point: ['x', 'y', 'id', 'seen'], blob: ['x', 'y', 'id', 'seen', 'w', 'h', 'area'] };
const TO = { x: (v) => (v + 0.5) * 32767, y: (v) => (v + 0.5) * 32767, id: (v) => v, seen: (v) => v * 1000, w: (v) => v * 32767, h: (v) => v * 32767, area: (v) => Math.sqrt(Math.max(v, 0)) * 65535 };
const BACK = { x: (v) => v / 32767 - 0.5, y: (v) => v / 32767 - 0.5, id: (v) => v, seen: (v) => v / 1000, w: (v) => v / 32767, h: (v) => v / 32767, area: (v) => (v / 65535) ** 2 };
const whole = (v) => Math.min(65535, Math.max(0, Math.round(v) || 0));
export const colsOf = (kind) => COLS[kind];

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const toText = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const toBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function packTrack({ kind, from, n, steps, sig, cols }) {
  const names = COLS[kind], size = n * steps, out = new Uint8Array(names.length * size * 2);
  names.forEach((name, k) => {
    const at = k * size * 2;
    for (let i = 0, o = 0; i < n; i++) for (let s = 0, was = 0; s < steps; s++, o++) {
      const v = whole(TO[name](cols[name][s * n + i])), d = (v - was) & 65535, z = d < 32768 ? d * 2 : (65536 - d) * 2 - 1; // (small ones first, whichever way it goes)
      was = v; out[at + o] = z & 255; out[at + size + o] = z >> 8;
    }
  });
  return JSON.stringify({ v: 1, kind, from, n, steps, sig, data: toText(await through(out, new CompressionStream('deflate-raw'))) });
}
export async function unpackTrack(text) {
  const { v, kind, from, n, steps, sig, data } = JSON.parse(text), names = COLS[kind], size = n * steps;
  if (v !== 1 || !names || !(size >= 0) || size > 5e7) throw new Error('this is no track');
  const b = await through(toBytes(data), new DecompressionStream('deflate-raw')), cols = {};
  if (b.length !== names.length * size * 2) throw new Error('the track is damaged');
  names.forEach((name, k) => {
    const at = k * size * 2, col = cols[name] = new Float32Array(size);
    for (let i = 0, o = 0; i < n; i++) for (let s = 0, was = 0; s < steps; s++, o++) { const z = b[at + o] | b[at + size + o] << 8; was = (was + (z & 1 ? -((z + 1) >> 1) : z >> 1)) & 65535; col[s * n + i] = BACK[name](was); }
  });
  return { kind, from, n, steps, sig, cols };
}
