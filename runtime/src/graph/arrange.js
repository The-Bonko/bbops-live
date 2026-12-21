// bbops live — Point Arrange: another arrangement of the same points, in one node.
//
// With every slider at rest the points stay as they are. Keep a few arrangements as states (states.js), set
// "stateby" to a number of the point, and a Stagger in front of it takes every point from one to the next.

export const arrangeNode = {
  counts: 'points',
  group: 'Points', title: 'Point Arrange', also: ['Arrangement', 'Layout', 'Pose', 'Staircase', 'Scatter', 'Spread', 'Formation', 'Transform points'],
  help: 'Puts the points in another arrangement: in steps from the first to the last, scattered by chance, larger, turned or in a colour. With every slider at rest they stay where they are. ' +
    'Make a few arrangements and keep each with "+ State"; the slider "state" then glides from one to the other. With "stateby: name" every point reads its own place along them, ' +
    'such as the "t" of a Stagger with "then: go on", so the points leave one after another and one Stagger does all the moves.',
  in: [{ name: 'points', type: 'points', help: 'the points to arrange: the letters of a Text, a Point Pattern' }],
  types: { out: 'points' },
  params: {
    across: { v: 0, min: -4000, max: 4000, soft: [-200, 200], px: true, help: 'steps from left to right: the last point moves this far to the right, the first as far to the left, the others in between' },
    down: { v: 0, min: -4000, max: 4000, soft: [-200, 200], px: true, help: 'steps from top to bottom: the last point moves this far down, the first as far up, the others in between' },
    // (Below 0 is the other way round, so an ease that overshoots can go past 0.)
    scatter: { v: 0, min: -4000, max: 4000, soft: [0, 200], px: true, help: 'how far every point moves by chance, at most' },
    unit: { v: 'own size', choice: ['own size', 'pixels'], help: 'what "across", "down" and "scatter" count in: parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen, or pixels' },
    size: { v: 1, min: 0, max: 10, soft: [0, 3], help: 'how many times as large (1 leaves the size)' },
    sizes: { v: 0, min: 0, max: 1, help: 'how much the size differs by chance: 1 is from nothing to twice as large' },
    turn: { v: 0, min: -360, max: 360, help: 'degrees every point turns' },
    turns: { v: 0, min: -360, max: 360, soft: [0, 180], help: 'how many degrees it turns by chance, at most, to either side' },
    colour: { v: [1.0, 0.55, 0.25], help: 'the colour they go to' },
    tint: { v: 0, min: 0, max: 1, help: 'how much of that colour they take (0 leaves the colour)' },
    seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other chances' },
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
  },
  out: { out: (c) => {
    const far = (k) => (c.choice('unit') === 'own size' ? `(${c.u(k)} * U.cell * 0.02 * mine)` : c.u(k));
    return `  var q: Point = ${c.pts('points')}(i);
  let mine: f32 = q.size;
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u;
  var r: f32 = 0.0; // -1 at the first point, 1 at the last
  if (${c.u('n')} > 1.5) { r = f32(i) / (${c.u('n')} - 1.0) * 2.0 - 1.0; }
  let j: vec2f = vec2f(rnd(i, s, 61u), rnd(i, s, 62u)) * 2.0 - 1.0;
  q.pos = q.pos + vec3f(vec2f(${far('across')}, ${far('down')}) * r + j * ${far('scatter')}, 0.0);
  q.size = q.size * max(${c.u('size')} * (1.0 + ${c.u('sizes')} * (rnd(i, s, 64u) * 2.0 - 1.0)), 0.0);
  q.turn = q.turn + radians(${c.u('turn')} + ${c.u('turns')} * (rnd(i, s, 65u) * 2.0 - 1.0));
  q.col = mix(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), ${c.u('tint')});
  return q;`;
  } },
};
