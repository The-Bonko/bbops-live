// bbops live — Peaks to Points: a point on every peak of a field.
//
// A field is a function: it has no list of its peaks. So the canvas is cut into squares, one per row (as Cells to Points
// does), and every row looks at a few places in its square, takes the highest, and climbs from there to the top of the
// hill it is on. A top lies in one square only: a row whose climb ends outside its own square has no point, so no peak
// comes twice. Two peaks in one square give one point (the higher of the places it looked at); then "across" has to be
// higher.
//
// The point stands on the top, with a size that goes with how high the top is ("ratio": a drop of water on glass is about
// eight times as wide as it is high) and that height as a number of its own. In a Points block "as source" every row is
// a square, so a point is born where a peak comes up in its square and nowhere else: rain that lands becomes a drop.

const MOST = 256; // squares along each side at most

export const peakPointsNode = {
  topics: ['Particles', 'Patterns'], after: ['pointsbegin', 'absorb', 'renderpoints'],
  added: '2026-12-28', rule: 'verb',
  icon: '<path d="M3 19l5-8 3 4 4-9 6 13"/><circle cx="15" cy="6" r="1.6"/><circle cx="8" cy="11" r="1.6"/>',
  group: 'Points', title: 'Peaks to Points',
  also: ['Local maxima', 'Peaks', 'Find peaks', 'Blob points', 'Tops', 'Maxima', 'Field to points', 'Drops from a field', 'Bumps to points', 'Highest places'],
  help: 'Puts a point on every peak of a field: the places that are higher than all around them, such as the drops of rain in a field of water, the bright spots of a picture, or the tops of a noise. ' +
    'The canvas is cut into "across" by "across" squares and every square gives at most one point, on the highest top in it; a square without a top higher than "least" gives a row without a point. ' +
    'The point gets a size that goes with how high its top is ("ratio" times the height, in pixels) and the height itself as a number (its "name"). ' +
    'Into a Points Begin on "as source" every square is a row of the block: a point is born there as soon as a peak comes up in it. An Absorb behind it lets the point take up what lies under it.',
  uses: ['rain that lands on glass becomes drops that can run', 'a point on every bright spot of a picture, a star or a light in a city at night'],
  in: [{ name: 'field', help: 'the field whose peaks become points, by its first channel (red): water on glass (in pixels of height), a picture, a noise' }],
  types: { out: 'points' },
  params: {
    across: { v: 32, min: 2, max: MOST, step: 1, fixed: true, port: false, help: `how many squares along each side of the canvas, at most ${MOST}: one point per square, so "across" times "across" rows. A square should be about as large as the smallest distance between two peaks` },
    least: { v: 0.5, min: 0, max: 100, soft: [0, 4], help: 'a top lower than this is no peak: the square gives no point' },
    ratio: { v: 8, min: 0, max: 200, soft: [0, 40], help: 'the radius of a point in pixels, as so many times the height of its top: 8 for a drop of water, which is about eight times as wide as it is high. 0 gives every point the radius of one pixel' },
    name: { v: 'height', code: true, line: true, help: 'the name of the number that carries the height of the top; a Point Style or a Ramp reads it by that name' },
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other places that a square looks at first' },
  },
  count: (get) => { const n = Math.max(2, Math.min(MOST, Math.round(get('across')))); return n * n; },
  names: (get) => [get('name')],
  out: { out: (c) => {
    const at = (q) => `${c.in('field', q)}.x`;
    return `  let n: u32 = u32(clamp(floor(${c.u('across')} + 0.5), 2.0, ${MOST}.0));
  let sq: vec2f = U.grid / f32(n);
  let cell: vec2f = vec2f(f32(i % n), f32(i / n));
  let lo: vec2f = cell * sq;
  // A few places in the square, new ones every step, and the highest of them.
  let fr: u32 = u32(U.frame) * 9u + u32(max(${c.u('seed')}, 0.0)) * 7919u;
  var best: vec2f = lo + sq * 0.5;
  var top: f32 = ${at('best')};
  for (var j: u32 = 0u; j < 9u; j++) {
    let o: vec2f = (vec2f(f32(j % 3u), f32(j / 3u)) + vec2f(rnd(i, fr + j, 61u), rnd(i, fr + j, 62u))) / 3.0;
    let q: vec2f = lo + o * sq;
    let h: f32 = ${at('q')};
    if (h > top) { top = h; best = q; }
  }
  // Climb to the top of its hill, in steps that get shorter.
  var step: f32 = max(min(sq.x, sq.y) / 6.0, 0.25);
  for (var k: i32 = 0; k < 6; k++) {
    var to: vec2f = best;
    var hi: f32 = top;
    for (var j: i32 = 0; j < 8; j++) {
      let a: f32 = f32(j) * 0.7853982;
      let q: vec2f = best + vec2f(cos(a), sin(a)) * step;
      let h: f32 = ${at('q')};
      if (h > hi) { hi = h; to = q; }
    }
    if (hi > top) { top = hi; best = to; } else { step = step * 0.5; }
  }
  // (a top that lies in another square belongs to the row of that square)
  let inside: bool = best.x >= lo.x && best.y >= lo.y && best.x < lo.x + sq.x && best.y < lo.y + sq.y;
  let ok: f32 = select(0.0, 1.0, inside && top > ${c.u('least')} && top > 0.0);
  let r: f32 = select(1.0, top * ${c.u('ratio')}, ${c.u('ratio')} > 0.0) / U.cell;
  var q: Point = mkPoint(vec3f(best, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(1.0), r * ok, 0.0, 0.0, 0.0);
  q.${c.slot(c.choice('name'))} = top * ok;
  return q;`;
  } },
};
