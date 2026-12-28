// bbops live — where a place lies in a pattern that follows a "flow" (a direction at every place): phasor noise
// (Tricard and others, 2019), for Line Pattern and Tile Pattern.
//
// A grid of small waves, one every "s" grid cells, each turned to the flow at its own place. The angle of their sum is
// where the place lies in a wave that bends with the flow, a cycle at a time, and splits or ends where the flow turns, as
// the lines of a finger. It is worked out twice in one go: across the flow (x) and along it (y), each with a frequency of
// its own, so a pattern of two directions (a weave, tiles) has a frame at every place.
//
// A direction and its opposite are the same way here (Edge Flow does not know which end is which): every wave has one way
// of its own (flowway, the end that lies on the side of an odd angle, so a flow straight across or down never sits on the
// border between the two), and is turned round where that disagrees with the way at the place itself. A place whose own
// way flips then sees the pattern turned half round, which stripes, a weave and most tiles do not show; a pattern that
// moves across the flow ("speed", "phase") does show it, as a seam where the flow lies along that odd angle.
//
//   flowphase(p, s, f, cs, tidy, sd) -> vec2f   p on the grid; f: cycles per grid cell (across, along); cs: cos and sin
//                                               of "turn"; tidy 1 starts every wave where its neighbours have got to,
//                                               0 at a random part of a cycle; sd: the seed. In cycles, -0.5 to 0.5.

// The way of the waves for a flow f: across it, turned, and of the two ends always the same one.
export const flowWay = (c) => c.fn('flowway', 'vec2f', () => `  var k: vec2f = vec2f(0.0, 1.0);
  if (dot(p, p) > 1e-12) { k = normalize(vec2f(-p.y, p.x)); }
  k = vec2f(k.x * cs.x - k.y * cs.y, k.x * cs.y + k.y * cs.x);
  return select(k, -k, dot(k, vec2f(0.4161468, 0.9092974)) < 0.0);`, ', cs: vec2f');

export const flowPhase = (c, input = 'flow') => c.fn('flowphase', 'vec2f', () => {
  const way = flowWay(c);
  return `  let mid: vec2f = U.grid * 0.5;
  let at: vec2f = (p - mid) / s;
  let k0: vec2f = ${way}(${c.in(input)}.xy, cs);
  let base: vec2f = floor(at);
  var across: vec2f = vec2f(0.0);
  var along: vec2f = vec2f(0.0);
  // (numbers of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loops out)
  let n: i32 = min(2, i32(U.view.x) + 2);
  for (var j: i32 = -n; j <= n; j++) {
    for (var i: i32 = -n; i <= n; i++) {
      let cell: vec2f = base + vec2f(f32(i), f32(j));
      let a: u32 = u32(i32(cell.x) + 4096);
      let b: u32 = u32(i32(cell.y) + 4096);
      let ci: vec2f = cell + vec2f(rnd(a, b, sd + 11u), rnd(a, b, sd + 12u));
      let fl: vec2f = ${c.in(input, 'ci * s + mid')}.xy;
      let k: vec2f = select(${way}(fl, cs), k0, dot(fl, fl) <= 1e-12);
      let d: vec2f = at - ci;
      let w: f32 = exp(-dot(d, d) * 0.9);
      let sg: f32 = select(1.0, -1.0, dot(k, k0) < 0.0);
      let x: vec2f = at * s;
      let t1: f32 = sg * 6.2831853 * (dot(k, x) * f.x + (1.0 - tidy) * rnd(a, b, sd + 13u));
      let t2: f32 = sg * 6.2831853 * (dot(vec2f(k.y, -k.x), x) * f.y + (1.0 - tidy) * rnd(a, b, sd + 14u));
      across = across + w * vec2f(cos(t1), sin(t1));
      along = along + w * vec2f(cos(t2), sin(t2));
    }
  }
  return vec2f(atan2(across.y, across.x), atan2(along.y, along.x)) / 6.2831853;`;
}, ', s: f32, f: vec2f, cs: vec2f, tidy: f32, sd: u32');

export const TIDY = { late: true, wired: 'flow', v: 0.8, min: 0, max: 1, help: 'with a "flow": 0 lets the pattern split and end often, as the lines of a finger or a zebra; 1 keeps it whole where the flow runs straight' };
