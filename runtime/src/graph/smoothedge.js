// bbops live — the smooth edge of a shape that comes out of a mask (Mono to SDF, and the Extrude in front of which one stands).
//
// A shape whose edge runs between the cells. Between every four cells the edge is a small piece of line, from where it
// cuts one side of that square to where it cuts another; those places are searched for in the mask itself, which is finer
// than the cells. The flood then carries the nearest piece, and the distance is that to the piece, not to a cell.

const UNREACHED = '1000000.0'; // a distance nothing has reached yet (as in nodes.js)
const NONE = '-1000000.0'; // no piece known yet
// How the edge of a shape out of a mask runs: for Mono to SDF and Extrude.
export const EDGE = { tab: 'Advanced', v: 'cells', choice: ['cells', 'smooth'], help: 'for a mask: how its edge runs. "smooth" follows it between the cells, so round letters have no steps and no lines on their sides; "cells" goes from cell to cell, as older graphs do' };

// The mask, a little soft. The pixels of drawn letters put their edge a few hundredths of a pixel off, now this way and
// now that, and a mirror shows even that as fine lines. Nine pixels together even it out.
const softly = (c) => c.fn('softly', 'f32', () => `  let e: f32 = 1.0 / (U.cell * U.fine);
  return 0.25 * ${c.in('source')}.x
    + 0.125 * (${[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => `${c.in('source', `p + vec2f(${x}.0, ${y}.0) * e`)}.x`).join(' + ')})
    + 0.0625 * (${[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => `${c.in('source', `p + vec2f(${x}.0, ${y}.0) * e`)}.x`).join(' + ')});`);

export const SMOOTH_EDGE = [
  { to: 'm', sharp: true, body: (c) => `  return vec4f(${softly(c)}(p), 0.0, 0.0, 1.0);` },
  { to: '', sharp: true, body: (c) => {
    c.read(c.grid + '_m');
    // The place between two cells a and b (one inside, one not) where the mask crosses the threshold.
    const cut = c.fn('cut', 'vec2f', () => `  var lo: vec2f = a;
  var hi: vec2f = b;
  var u: f32 = va - ${c.u('threshold')};
  var v: f32 = vb - ${c.u('threshold')};
  for (var k: i32 = 0; k < 5; k++) {
    let mid: vec2f = (lo + hi) * 0.5;
    let w: f32 = ${softly(c)}((mid + 0.5) * ${c.scale}) - ${c.u('threshold')};
    if ((w > 0.0) == (u > 0.0)) { lo = mid; u = w; } else { hi = mid; v = w; }
  }
  return mix(lo, hi, clamp(u / select(u - v, 1.0, u == v), 0.0, 1.0));`, ', a: vec2f, b: vec2f, va: f32, vb: f32');
    return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let level: f32 = ${c.u('threshold')};
  var at: vec2i = c;
  var here: f32 = ${c.grid}_mRaw(min(c, last)).x;
  var piece: vec4f = vec4f(${NONE});
  var many: i32 = 0;
  // Once around the square between this cell and the next ones. Where two corners across lie inside it has two pieces: the first counts.
  for (var k: i32 = 0; k < 4; k++) {
    var to: vec2i = c;
    if (k < 2) { to.x = to.x + 1; }
    if (k == 1 || k == 2) { to.y = to.y + 1; }
    let there: f32 = ${c.grid}_mRaw(min(to, last)).x;
    if ((here > level) != (there > level) && many < 2) {
      let q: vec2f = ${cut}(p, vec2f(at), vec2f(to), here, there);
      if (many == 0) { piece = vec4f(q, q); } else { piece = vec4f(piece.xy, q); }
      many = many + 1;
    }
    at = to;
    here = there;
  }
  return piece;`;
  } },
  ...[1024, 512, 256, 128, 64, 32, 16, 8, 4, 2, 1].map((jump, k) => ({ to: k % 2 === 0 ? 'b' : '', body: (c) => {
    const from = k % 2 === 0 ? c.grid : c.gridB;
    c.read(from);
    return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  var best: vec4f = ${from}Raw(c);
  var near: f32 = ${toPiece(c)}(vec2f(c), best);
  for (var j: i32 = -1; j <= 1; j++) {
    for (var i: i32 = -1; i <= 1; i++) {
      let n: vec2i = c + vec2i(i, j) * ${jump};
      if (n.x < 0 || n.y < 0 || n.x > last.x || n.y > last.y) { continue; }
      let v: vec4f = ${from}Raw(n);
      let d: f32 = ${toPiece(c)}(vec2f(c), v);
      if (d < near) { near = d; best = v; }
    }
  }
  return best;`;
  } })),
  { to: 'm', body: (c) => {
    c.read(c.gridB); c.read(c.grid + '_m');
    return `  let v: vec4f = ${c.gridB}Raw(c);
  if (v.x < -100000.0) { return vec4f(${UNREACHED}); }
  let d: f32 = ${toPiece(c)}(vec2f(c), v) * ${c.scale} * U.cell;
  return vec4f(select(d, -d, ${c.grid}_mRaw(c).x > ${c.u('threshold')}));`;
  } },
  { to: '', body: (c) => {
    c.read(c.grid + '_m');
    const at = (x, y) => `${c.grid}_mRaw(clamp(c + vec2i(${x}, ${y}), vec2i(0), last)).x`;
    return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  // Of three rows: the height and the slope across.
  let u: vec2f = vec2f(${at(-1, -1)} + 4.0 * ${at(0, -1)} + ${at(1, -1)}, 3.0 * (${at(1, -1)} - ${at(-1, -1)})) / 6.0;
  let v: vec2f = vec2f(${at(-1, 0)} + 4.0 * ${at(0, 0)} + ${at(1, 0)}, 3.0 * (${at(1, 0)} - ${at(-1, 0)})) / 6.0;
  let w: vec2f = vec2f(${at(-1, 1)} + 4.0 * ${at(0, 1)} + ${at(1, 1)}, 3.0 * (${at(1, 1)} - ${at(-1, 1)})) / 6.0;
  return vec4f((u + 4.0 * v + w) / 6.0, (w - u) * 0.5);`;
  } },
];
// How far a place is from a piece of line; very far from none.
const toPiece = (c) => c.fn('toPiece', 'f32', () => `  if (s.x < -100000.0) { return 1000000000.0; }
  let way: vec2f = s.zw - s.xy;
  return length(p - s.xy - way * clamp(dot(p - s.xy, way) / max(dot(way, way), 0.0000001), 0.0, 1.0));`, ', s: vec4f');
// Between the cells a straight mix bends at every cell, and a mirror shows those bends as lines. A curve without bends (a
// cubic B-spline) needs sixteen cells for every place, and a ray asks for many places. So the last step keeps in every cell
// what that curve is there: its height, its slope both ways and the slope of that slope. Between four such cells the
// same curve follows from them alone, and a place costs as many reads as a straight mix.
export const smoothAt = (c) => `  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let q: vec2f = p / ${c.scale} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let s: vec2f = vec2f(1.0) - t;
  // How much the height of this side and of the other one count, and their slopes: across and down.
  let hx: vec2f = vec2f(s.x * s.x * (1.0 + 2.0 * t.x), t.x * t.x * (1.0 + 2.0 * s.x));
  let gx: vec2f = vec2f(t.x * s.x * s.x, -s.x * t.x * t.x);
  let hy: vec2f = vec2f(s.y * s.y * (1.0 + 2.0 * t.y), t.y * t.y * (1.0 + 2.0 * s.y));
  let gy: vec2f = vec2f(t.y * s.y * s.y, -s.y * t.y * t.y);
  let a: vec4f = ${c.grid}Raw(clamp(o, vec2i(0), last)) * vec4f(hx.x * hy.x, gx.x * hy.x, hx.x * gy.x, gx.x * gy.x);
  let b: vec4f = ${c.grid}Raw(clamp(o + vec2i(1, 0), vec2i(0), last)) * vec4f(hx.y * hy.x, gx.y * hy.x, hx.y * gy.x, gx.y * gy.x);
  let d: vec4f = ${c.grid}Raw(clamp(o + vec2i(0, 1), vec2i(0), last)) * vec4f(hx.x * hy.y, gx.x * hy.y, hx.x * gy.y, gx.x * gy.y);
  let e: vec4f = ${c.grid}Raw(clamp(o + vec2i(1, 1), vec2i(0), last)) * vec4f(hx.y * hy.y, gx.y * hy.y, hx.y * gy.y, gx.y * gy.y);
  return vec4f(dot(a + b + d + e, vec4f(1.0)));`;
