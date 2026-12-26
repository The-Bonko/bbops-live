// bbops live — Point Place: the points stand where the points of another set stand, row for row.
//
// Its first use is a start that was worked out before: a swarm that needs seconds to find its places is let run once,
// its places are kept in a Table (node tools/bakeplaces.mjs) and this node puts the source of its Points Begin there,
// so the block starts settled. It also puts letters on the places of a pattern, or a set on the places of another
// one for a moment (with "amount" between 0 and 1).

export const pointPlaceNode = {
  counts: 'points',
  group: 'Points', title: 'Point Place', also: ['Copy positions', 'Copy places', 'Start state', 'Rest state', 'Kept start', 'Pre-roll', 'Warm start', 'Attribute Copy', 'Copy P', 'Place on points', 'Settled start'],
  help: 'Puts every point where the point of "places" with the same row stands; its size, colour and the rest stay its own. "amount" says how far: 1 there, 0 where it was. ' +
    'Rows that "places" does not have stay where they are. In front of a Points Begin it gives a simulation a start that was worked out before: let it run, keep its places in a Table ' +
    '(node tools/bakeplaces.mjs does that) and wire the Table into "places", so a swarm that needs seconds to settle starts settled. "home" goes along when "home" is on, so a spring keeps the new place.',
  in: [{ name: 'points', type: 'points', help: 'the points that move: a Point Pattern, the letters of a Text, the source of a Points Begin' },
    { name: 'places', type: 'points', help: 'where they go, row for row: a Table of kept places (x and y), a Point Pattern, other letters' }],
  types: { out: 'points' },
  params: {
    amount: { v: 1, min: 0, max: 1, help: 'how far the points go to their places: 1 there, 0 where they were' },
    depth: { v: 'keep', choice: ['keep', 'take'], help: 'their depth (z): kept as it was, or taken from the places as well' },
    home: { v: 'on', choice: ['on', 'off'], help: 'the place a point springs back to (a Point Target on "home", a Point Relax) goes along, or stays where it was' },
    colour: { late: true, v: 'keep', choice: ['keep', 'take'], help: 'their colour: kept as it was, or taken from the places as well, row for row (their opacity stays their own). With "amount" at 0 that is all it does: the colours of a Table on points that stand somewhere else' },
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
  },
  topics: ['Particles>pointsbegin', 'Dynamics>pointsbegin', 'Layout'],
  after: ['pointsbegin', 'pointtarget', 'renderpoints'],
  icon: '<circle cx="5" cy="17" r="2"/><circle cx="12" cy="19" r="2"/><path d="M6.5 15.5 15 8M13 17.5 19 11"/><circle cx="17" cy="6" r="2" stroke-dasharray="2 2"/><circle cx="20" cy="10" r="2" stroke-dasharray="2 2"/>',
  uses: ['a swarm of hundreds of cards that starts where it settled the last time, instead of looking for its places for ten seconds', 'the letters of a word that jump onto the points of a ring or a grid, or glide there with "amount"'],
  reads: (get) => (get('home') === 'on' ? ['home'] : []),
  out: { out: (c) => {
    if (!c.wired('places')) return `  return ${c.pts('points')}(i);`;
    const z = c.choice('depth') === 'take';
    return `  var q: Point = ${c.pts('points')}(i);
  if (i >= u32(${c.many('places')})) { return q; }
  let o: Point = ${c.pts('places')}(i);
  if (o.size <= 0.0) { return q; } // (a row without a point)
  let to: vec3f = vec3f(o.pos.xy, ${z ? 'o.pos.z' : 'q.pos.z'});
  let by: vec3f = (to - q.pos) * ${c.u('amount')};
  q.pos = q.pos + by;
${c.has('colour') && c.choice('colour') === 'take' ? '  q.col = vec4f(o.col.rgb, q.col.a);\n' : ''}${c.choice('home') === 'on' ? '  q.home = q.home + by;\n' : ''}  return q;`;
  } },
};
