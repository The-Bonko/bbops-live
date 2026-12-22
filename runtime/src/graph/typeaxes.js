// bbops live — a weight and a width of its own for every letter of a Render Type.
//
// The browser can only draw a letter in one weight and one width at a time, and doing that again for every letter in
// every picture is far too slow. So every letter is drawn once in a few steps between two ends (from thin to black,
// from narrow to wide), and the GPU goes from one step to the next.
//
// Mixing two pictures would give a grey double edge. So what is kept is not the letter but the distance to its edge:
// halfway between two distances lies an edge halfway between the two.
//
// All steps of a letter have the same size and the same middle, the middle of the room the letter takes, next to each
// other (or below each other, for a wide one). The distance is in texels, 16 bits in red and green, positive inside.
//
// The table, 256 texels wide:
//   row 0         steps, texels per CSS pixel, align (0, 0.5 or 1), 0; then per step its place between the ends, from
//                 0 to 1, and how much wider a space is than in the Text itself
//   per letter    0  its sign (the texel it starts at), the first and the last letter of its line, the spaces before it
//   (two rows     1  half the font size, the line it stands on and the middle of its room seen from its point,
//   per 256)         the room it takes in the Text itself (all in CSS pixels)
//   per sign      0  x, y, width and height of one step in the picture     1  the middle and the line it stands on
//   (16 texels)      inside that, and how far the next step is (x, y)      2… the room it takes, per step

import { FINER } from '../core/dialect.js';
import { POINTS_W } from '../curves/nodes.js';
import { STRETCH } from './textfit.js';

const PAD = 4, SIGN = 16, MOST_STEPS = 9, REACH = 64;
const FAR = 1e20;

// The steps between two ends: [{ t, weight, stretch }]. The widths are the ones that have a name, as the canvas only knows those.
export function stepsBetween(w0, w1, s0, s1) {
  const a = STRETCH[s0], b = STRETCH[s1];
  if (a !== b) {
    const names = Object.entries(STRETCH).filter(([, v]) => v >= Math.min(a, b) && v <= Math.max(a, b)).sort((p, q) => (p[1] - q[1]) * Math.sign(b - a));
    return names.map(([name, v]) => { const t = (v - a) / (b - a); return { t, weight: w0 + (w1 - w0) * t, stretch: name.replace(' ', '-') }; });
  }
  const n = Math.min(MOST_STEPS, Math.max(2, Math.ceil(Math.abs(w1 - w0) / 100) + 1));
  return Array.from({ length: n }, (_, i) => ({ t: i / (n - 1), weight: w0 + (w1 - w0) * i / (n - 1), stretch: s0.replace(' ', '-') }));
}

// The squared distance to the nearest 0, along one row (Felzenszwalb and Huttenlocher).
function row(f, at, step, n, line, v, z) {
  for (let q = 0; q < n; q++) line[q] = f[at + q * step];
  let k = 0; v[0] = 0; z[0] = -FAR; z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s;
    do { const r = v[k]; s = (line[q] - line[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; f[at + q * step] = line[r] + (q - r) * (q - r); }
}
// From how much of every texel is covered (the fourth number of each) to the distance to the edge, in place.
export function distances(px, w, h) {
  const out = new Float64Array(w * h), inn = new Float64Array(w * h), long = Math.max(w, h), line = new Float64Array(long), v = new Uint16Array(long), z = new Float64Array(long + 1);
  for (let i = 0; i < w * h; i++) {
    const a = px[i * 4 + 3] / 255, d = 0.5 - a; // a texel that is half covered has the edge in its middle
    out[i] = a === 1 ? 0 : a === 0 ? FAR : Math.max(0, d) ** 2;
    inn[i] = a === 1 ? FAR : a === 0 ? 0 : Math.max(0, -d) ** 2;
  }
  for (const f of [out, inn]) { for (let x = 0; x < w; x++) row(f, x, w, h, line, v, z); for (let y = 0; y < h; y++) row(f, y * w, 1, w, line, v, z); }
  for (let i = 0; i < w * h; i++) {
    const d = Math.min(REACH, Math.max(-REACH, Math.sqrt(inn[i]) - Math.sqrt(out[i]))), n = Math.round((d + REACH) / (2 * REACH) * 65535);
    px[i * 4] = n >> 8; px[i * 4 + 1] = n & 255; px[i * 4 + 2] = 0; px[i * 4 + 3] = 255;
  }
}

// Draw all steps of the letters in "list" (letters.js). set(ctx, weight, stretch): puts the font on a canvas, gives how far
// its line lies below the top of the box. own: the weight and the width of the Text itself. size: the font size.
// k: texels per CSS pixel it would like, most: the largest side, area: the most texels in all.
export function bake(canvas, list, { set, own, steps, size, tracking, align, k, most, area }) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true }), signs = new Map();
  for (const { text } of list) if (!signs.has(text)) signs.set(text, { left: 0, right: 0, up: 0, down: 0, room: [] });
  const asc = set(ctx, own.weight, own.stretch);
  for (const [text, g] of signs) g.rest = ctx.measureText(text).width - tracking;
  const space = ctx.measureText(' ').width, spaces = [];
  for (const s of steps) {
    set(ctx, s.weight, s.stretch);
    spaces.push(ctx.measureText(' ').width - space);
    for (const [text, g] of signs) {
      const m = ctx.measureText(text), room = m.width - tracking;
      g.room.push(room);
      g.left = Math.max(g.left, room / 2 + m.actualBoundingBoxLeft); g.right = Math.max(g.right, m.actualBoundingBoxRight - room / 2);
      g.up = Math.max(g.up, m.actualBoundingBoxAscent); g.down = Math.max(g.down, m.actualBoundingBoxDescent);
    }
  }
  const order = [...signs.values()];
  let w, h;
  const pack = () => {
    for (const g of order) {
      g.ox = PAD + Math.ceil(g.left * k); g.oy = PAD + Math.ceil(g.up * k);
      g.tw = g.ox + Math.ceil(g.right * k) + PAD; g.th = g.oy + Math.ceil(g.down * k) + PAD;
      g.nx = g.tw > g.th ? 0 : g.tw; g.ny = g.tw > g.th ? g.th : 0;
      g.bw = g.tw + g.nx * (steps.length - 1); g.bh = g.th + g.ny * (steps.length - 1);
    }
    order.sort((a, b) => b.bh - a.bh);
    const all = order.reduce((s, g) => s + g.bw * g.bh, 0), wide = Math.max(256, Math.ceil(Math.sqrt(all) * 1.1), ...order.map((g) => g.bw));
    let x = 0, y = 0, shelf = 0; w = 1;
    for (const g of order) {
      if (x + g.bw > wide) { x = 0; y += shelf; shelf = 0; }
      g.x = x; g.y = y; x += g.bw; shelf = Math.max(shelf, g.bh); w = Math.max(w, x);
    }
    h = Math.max(1, y + shelf);
    return w <= most && h <= most && all <= area;
  };
  while (!pack() && k > 0.05) k *= 0.85;
  canvas.width = w; canvas.height = h;
  ctx.fillStyle = '#fff';
  steps.forEach((s, j) => {
    set(ctx, s.weight, s.stretch); ctx.fillStyle = '#fff';
    for (const [text, g] of signs) {
      ctx.setTransform(k, 0, 0, k, g.x + g.nx * j + g.ox, g.y + g.ny * j + g.oy);
      ctx.fillText(text, -g.room[j] / 2, 0);
    }
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const g of order) steps.forEach((_, j) => {
    const x = g.x + g.nx * j, y = g.y + g.ny * j, got = ctx.getImageData(x, y, g.tw, g.th);
    distances(got.data, g.tw, g.th); ctx.putImageData(got, x, y);
  });

  const at = 1 + 2 * Math.ceil(list.length / POINTS_W), rows = at + Math.ceil(signs.size * SIGN / POINTS_W), data = new Float32Array(rows * POINTS_W * 4);
  const put = (texel, v) => data.set(v, texel * 4), dpr = devicePixelRatio || 1;
  put(0, [steps.length, k, { left: 0, right: 1 }[align] ?? 0.5, 0]); steps.forEach((s, j) => put(1 + j, [s.t, spaces[j], 0, 0]));
  [...signs.values()].forEach((g, i) => {
    g.at = at * POINTS_W + i * SIGN;
    put(g.at, [g.x, g.y, g.tw, g.th]); put(g.at + 1, [g.ox, g.oy, g.nx, g.ny]); g.room.forEach((r, j) => put(g.at + 2 + j, [r, 0, 0, 0]));
  });
  const ends = new Map();
  list.forEach((q, i) => { const e = ends.get(q.line) || [i, i]; e[1] = i; ends.set(q.line, e); });
  list.forEach((q, i) => {
    const g = signs.get(q.text), o = (1 + 2 * Math.floor(i / POINTS_W)) * POINTS_W + i % POINTS_W;
    put(o, [g.at, ...ends.get(q.line), q.gap]);
    put(o + POINTS_W, [size / 2, Math.round((q.top + asc) * dpr) / dpr - q.y, q.left + g.rest / 2 - q.x, g.rest]);
  });
  return { w, h, rows, data, k };
}

// ---------------------------------------------------------------- the kernels
// g: reads the table, i: the number of the point, n: how many letters there are, many: how many points.
const letterAt = (t) => `  let k: u32 = ${t.row('i')} % n;
  let at: vec2i = vec2i(i32(k % 256u), 1 + i32(k / 256u) * 2);
`;
export const AXIS_STEPS = [
  { to: 'ax', prec: 'f32', size: [256, 256], body: (c) => { // per point: the step it is past, how far to the next, how much more room it takes, and the spaces before it
    const t = c.type();
    if (!t) return '  return vec4f(0.0);';
    const g = t.rows();
    return `  let i: u32 = u32(c.y * 256 + c.x);
  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
  if (n == 0u || i >= ${c.many('points')}) { return vec4f(0.0); }
  let q: Point = ${c.pts('points')}(i);
${letterAt(t)}  let own: vec4f = ${g}Raw(at);
  let t: f32 = clamp(${c.own(c.choice('name'))}, 0.0, 1.0);
  let steps: i32 = i32(${g}Raw(vec2i(0, 0)).x + 0.5);
  var s: i32 = 0;
  for (var j: i32 = 1; j < steps - 1; j++) { if (t >= ${g}Raw(vec2i(1 + j, 0)).x) { s = j; } }
  let t0: vec4f = ${g}Raw(vec2i(1 + s, 0));
  let t1: vec4f = ${g}Raw(vec2i(2 + s, 0));
  let f: f32 = clamp((t - t0.x) / max(t1.x - t0.x, 0.000001), 0.0, 1.0);
  let b: i32 = i32(own.x + 0.5) + 2 + s;
  let r0: f32 = ${g}Raw(vec2i(b % 256, b / 256)).x;
  let r1: f32 = ${g}Raw(vec2i((b + 1) % 256, (b + 1) / 256)).x;
  return vec4f(f32(s), f, mix(r0, r1, f) - ${g}Raw(at + vec2i(0, 1)).w, mix(t0.y, t1.y, f) * own.w);`;
  } },
  { to: 'room', prec: 'f32', size: [256, 256], body: (c) => { // per point: how far it moves along its line for the others, and how wide it is drawn (1, or less where the line keeps its length)
    const t = c.type();
    if (!t) return '  return vec4f(0.0);';
    const g = t.rows(); c.read(`${c.grid}_ax`);
    const keep = c.choice('line') === 'keeps its length';
    return `  let i: u32 = u32(c.y * 256 + c.x);
  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
  let many: u32 = ${c.many('points')};
  if (n == 0u || i >= many) { return vec4f(0.0); }
${letterAt(t)}  let own: vec4f = ${g}Raw(at);
  let first: i32 = i32(i - k) + i32(own.y + 0.5);
  let last: i32 = min(i32(i - k) + i32(own.z + 0.5), i32(many) - 1);
  var before: f32 = 0.0;
  var all: f32 = 0.0;
  var was: f32 = 0.0; // keeps its length: the room the letters before it took in the Text itself, and the whole line
  var line: f32 = 0.0;
  ${t.back ? `for (var l: i32 = i32(own.y + 0.5); l <= i32(own.z + 0.5); l++) { // the letters of its line, each in the row where it stands now
    let j: i32 = ${t.back('l')};
    if (j < 0 || j >= i32(many)) { continue; }` : 'for (var j: i32 = first; j <= last; j++) {'}
    let more: vec2f = ${c.grid}_axRaw(vec2i(j % 256, j / 256)).zw;
    if (${t.back ? 'l < i32(k)' : 'j < i32(i)'}) { before = before + more.x + more.y; }
    if (${t.back ? 'l == i32(k)' : 'j == i32(i)'}) { before = before + more.x * 0.5 + more.y; }
    all = all + more.x + more.y;${keep ? `
    let kk: u32 = ${t.back ? 'u32(l)' : `${t.row('u32(j)')} % n`};
    let wide: f32 = ${g}Raw(vec2i(i32(kk % 256u), 2 + i32(kk / 256u) * 2)).w;
    if (${t.back ? 'l < i32(k)' : 'j < i32(i)'}) { was = was + wide; }
    if (${t.back ? 'l == i32(k)' : 'j == i32(i)'}) { was = was + wide * 0.5; }
    line = line + wide;` : ''}
  }${keep ? `
  // The whole line is squeezed back to the length it had, from its first letter: every letter narrower by as much.
  let squeeze: f32 = line / max(line + all, 0.000001);
  return vec4f(squeeze * (was + before) - was, squeeze, 0.0, 0.0);` : `
  return vec4f((before - ${g}Raw(vec2i(0, 0)).z * all) * ${c.u('room')}, 1.0, 0.0, 0.0);`}`;
  } },
];

// A letter that bends: a place in it (local, in pixels from its point, y down) goes along a circle. The number "bend" of the point is
// half the height of the letter in times the radius. The line it stands on keeps its length, so its top gets wider. Below 0 the middle is above the letter.
export const bent = (c, more = '') => (!c.given('bend') ? '' : `  let bow: f32 = clamp(q.${c.given('bend')} * ${c.u('scale')}, -0.8, 0.6) / max(q.size * U.cell * ${c.u('scale')}, 0.000001); // 1 over the radius
  if (abs(bow) > 0.000001) {
    let round: f32 = 1.0 / bow;
    let arc: f32 = clamp(local.x / (round - 0.8 * q.size * U.cell * ${c.u('scale')}), -3.1, 3.1);
    local = vec2f((round - local.y) * sin(arc), round - (round - local.y) * cos(arc));
  }
${more ? `  local = local${more};\n` : ''}`);

// A letter that is pulled along: every corner of its squares (to, in pixels) goes as far as "move" says there.
export const pulled = (c) => (!c.wired('move') ? '' : `  let spot: vec2f = to / U.cell;
  let shove: vec2f = ${c.in('move', 'spot')}.xy;
  let sideways: vec2f = (${c.in('move', 'spot + vec2f(1.0, 0.0)')}.xy - shove) / U.cell;
  let upright: vec2f = (${c.in('move', 'spot + vec2f(0.0, 1.0)')}.xy - shove) / U.cell;
  let wider: f32 = sqrt(max(abs((1.0 + sideways.x) * (1.0 + upright.y) - sideways.y * upright.x), 0.04)); // so many times as large
  to = to + shove;
`);

export function axisSplat(c) {
  const t = c.type();
  if (!t) return '  return Splat(vec4f(0.0), vec4f(0.0), 1.0, vec4f(0.0));';
  const g = t.rows(); c.read(`${c.grid}_ax`); c.read(`${c.grid}_room`);
  return `  let n: u32 = max(u32(max(${t.n}, 0.0) + 0.5), 1u);
  let q: Point = ${c.pts('points')}(i);
${letterAt(t)}  let own: vec4f = ${g}Raw(at);
  let rest: vec4f = ${g}Raw(at + vec2i(0, 1));
  let b: i32 = i32(own.x + 0.5);
  let cell: vec4f = ${g}Raw(vec2i(b % 256, b / 256));
  let mid: vec4f = ${g}Raw(vec2i((b + 1) % 256, (b + 1) / 256));
  let fine: f32 = max(${g}Raw(vec2i(0, 0)).y, 0.000001);
  let here: vec2i = vec2i(i32(i % 256u), i32(i / 256u));
  let axis: vec4f = ${c.grid}_axRaw(here);
  let room: vec4f = ${c.grid}_roomRaw(here);
  let grow: f32 = q.size * U.cell / max(rest.x, 0.000001) * ${c.u('scale')};
  let part: vec2f = corner * 0.5 + 0.5;
  let pivot: vec2f = vec2f(0.0, ${c.choice('pivot') === 'baseline' ? 'rest.y' : '0.0'});
  ${c.given('bend') ? 'var' : 'let'} local: vec2f = ((part * cell.zw - mid.xy) / fine * vec2f(room.y, 1.0) + vec2f(rest.z + room.x, rest.y) - pivot) * grow;
${bent(c)}  let ca: f32 = cos(q.turn);
  let sa: f32 = sin(q.turn);
  ${c.wired('move') ? 'var' : 'let'} to: vec2f = q.pos.xy * U.cell + pivot + vec2f(local.x * ca - local.y * sa, local.x * sa + local.y * ca);
${pulled(c)}  var s: Splat;
  s.pos = vec4f(to / U.view, select(0.0, 1.0, grow > 0.0 && rest.x > 0.0), 0.0);
  s.col = q.col;
  s.more = vec4f(cell.xy + mid.zw * axis.x + part * cell.zw, mid.z - mid.w, axis.y);
  s.fw = fine * U.view.x / max(grow${c.wired('move') ? ' * wider' : ''} * U.render.x${c.choice('grid') === 'fine' ? ` * ${FINER}` : ''}, 0.000001); // texels per pixel of the image
  return s;`;
}

export function axisFrag(c) {
  const t = c.type();
  if (!t) return '  return vec4f(0.0);';
  const tap = c.fn('tap', 'f32', () => {
    const g = t.sheet();
    return `  let q: vec2f = p - 0.5;
  let a: vec2i = vec2i(floor(q));
  let f: vec2f = fract(q);
  let v: vec2f = mix(mix(${g}Raw(max(a, vec2i(0))).xy, ${g}Raw(max(a + vec2i(1, 0), vec2i(0))).xy, f.x), mix(${g}Raw(max(a + vec2i(0, 1), vec2i(0))).xy, ${g}Raw(max(a + vec2i(1, 1), vec2i(0))).xy, f.x), f.y);
  return (v.x * 65280.0 + v.y * 255.0) / 65535.0 * ${2 * REACH}.0 - ${REACH}.0;`;
  });
  return `  var n: i32 = 4;
  if (fw <= 2.5) { n = 2; }
  if (fw <= 1.25) { n = 1; }
  var next: vec2f = vec2f(more.z, 0.0);
  if (more.z < 0.0) { next = vec2f(0.0, 0.0 - more.z); }
  let wide: f32 = max(fw / f32(n), 0.000001);
  var acc: f32 = 0.0;
  for (var j: i32 = 0; j < n; j++) {
    for (var i: i32 = 0; i < n; i++) {
      let at: vec2f = more.xy + ((vec2f(f32(i), f32(j)) + 0.5) / f32(n) - 0.5) * fw;
      acc = acc + clamp(mix(${tap}(at), ${tap}(at + next), more.w) / wide + 0.5, 0.0, 1.0);
    }
  }
  return acc / f32(n * n) * col;`;
}
