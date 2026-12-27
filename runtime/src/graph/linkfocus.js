// bbops live — Link Focus: the point that is pointed at, and what it is linked to, as one number per point.
//
// A graph of cards with wires between them reads by what belongs together: point at one, and it comes forward with what
// it is linked to, while the rest steps back. This node writes that as a number on every point: 1 for the one that is
// pointed at, less for every link further away, and below 0 (down to -1) for the points outside it while something is
// pointed at. With nothing pointed at every point has 0. A Point Style reads it twice: above 0 for larger, below 0 for
// paler. It spreads one link every "delay" seconds, so the neighbours answer one after another, along the wires.
//
// How far a point is from the one that is picked is kept per point and brought up to date one link a round: a point is
// one further than the nearest of the points it is linked to. Without a picked point those numbers count up until they
// are out of reach, so the focus also lets go from the inside out. All of it is worked out on the graphics card in a
// fixed order.
//
// The memory is one cell per point (x: links from the picked point, y: the focus as it is shown, z: 1 once started, w: the
// seconds since the last round) and one cell after the last point (x: the picked row or -1, y: the row that is pointed at
// onto, z: for how many seconds).

const MOST = 4096, FAR = 100;

export const linkFocusNode = {
  counts: 'points',
  group: 'Points', title: 'Link Focus', added: '2026-12-26', also: ['Focus', 'Highlight', 'Neighbours', 'Hover', 'Select', 'Selection', 'Related', 'Connected', 'Graph distance', 'Hops', 'Spread', 'Dim the rest', 'Spotlight', 'Ego network'],
  help: 'Says for every point how near it is, along the links, to the point that is pointed at, as a number under the name "focus": 1 for that point itself, "falloff" times less for every link further, and down to -1 for the points outside it while something is pointed at; 0 for all when nothing is. ' +
    'Wire the points (out of the Points End), the Links that join them, and into "at" the "pos" of a Pointer. A Point Style on "focus" from 0 to 1 makes what belongs together larger, a second one from 0 to -1 makes the rest pale; a Link Lines behind it takes the colours along, so the wires fade with their points. ' +
    'It spreads one link every "delay" seconds, so the neighbours come up one after another. With a number in "pick" (a row, counted from 1; 0 is none) that row is the picked one instead: a search, a step of a story.',
  uses: ['a graph of cards in which the one under the pointer lights up with everything it is linked to, and the rest steps back', 'a map of a network that shows, from one point, what is reached in one, two and three links'],
  in: [
    { name: 'points', type: 'points', help: 'the points, as they are onto: out of the Points End' },
    { name: 'links', type: 'points', help: 'the pairs that belong together: a Links' },
    { name: 'at', type: 'vector', help: 'the place that points, 0 to 1 over the canvas, in the world of the points: the "pos" of a Pointer (with the view wired into it). The point whose size it is in is picked. Without it that is the pointer on the canvas' },
    { name: 'pick', type: 'value', help: 'a row, counted from 1, that is picked instead of what is pointed at; 0 is none' },
  ],
  types: { out: 'points' },
  params: {
    name: { v: 'focus', code: true, line: true, help: 'the name of the number it writes; a point carries four, so on points that are full it can take the place of one that is no longer needed' },
    reach: { v: 1, min: 0, max: 6, step: 1, help: 'how many links far it spreads from the picked point: 0 is only that point, 1 with what it is linked to' },
    falloff: { v: 0.7, min: 0, max: 1, help: 'how much of the focus is left for every link further: 1 gives all of them the same' },
    delay: { v: 0.08, min: 0, max: 2, soft: [0, 0.5], help: 'the seconds it takes to go one link further, and to let go one link: 0 is at once' },
    fade: { v: 0.2, min: 0.001, max: 5, soft: [0.02, 1], help: 'about how many seconds a point takes to come up or to step back' },
    rest: { v: 0.14, min: 0, max: 5, soft: [0, 1], help: 'the seconds the pointer has to stay on a point before it is picked, and twice that before it lets go: a sweep over many points picks none' },
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
  },
  topics: ['Interaction', 'Particles>links', 'Charts and icons'],
  after: ['pointstyle', 'linklines', 'rendertype'],
  icon: '<circle cx="12" cy="12" r="3.5"/><circle cx="4.5" cy="6" r="2"/><circle cx="19.5" cy="7" r="2"/><circle cx="18" cy="19" r="2"/><path d="M6.2 7.4 9.2 10M17.8 8.3 15 10.4M16.6 17.6 14.2 14.8"/><circle cx="5" cy="19" r="1.5" stroke-dasharray="1.5 2"/>',
  names: (get) => [get('name')],
  state: {
    prec: 'f32', size: (c) => [1, Math.min(MOST, c.room('points')) + 1],
    step: (c) => {
      const pts = c.pts('points'), picks = c.wired('pick');
      // (counts the compiler cannot know: with a number it knows, the one under WebGL2 writes a loop out once per point,
      // and this kernel alone took five seconds to build for 435 points)
      return `  let n: i32 = min(min(i32(${c.many('points')}), ${MOST}), i32(U.view.x) + ${MOST});
  let g: vec4f = ${c.grid}Raw(vec2i(0, n));
  if (c.y > n) { return vec4f(0.0); }
  if (c.y == n) {
    // the last cell: which point is picked
${picks ? `    let asked: f32 = floor(${c.in('pick', 'U.grid * 0.5')}.x + 0.5) - 1.0;
    return vec4f(select(-1.0, asked, asked >= 0.0 && asked < f32(n)), asked, 0.0, 1.0);` : `    let spot: vec2f = ${c.wired('at') ? `${c.in('at', 'U.grid * 0.5')}.xy * U.grid` : 'U.pointer'};
    var onto: f32 = -1.0;
    var closest: f32 = 1e9;
    if (U.pointerOn > 0.5) {
      for (var j: i32 = 0; j < n; j++) {
        let o: Point = ${pts}(u32(j));
        if (o.size <= 0.0 || o.life < 0.0) { continue; }
        let d: f32 = length(o.pos.xy - spot);
        if (d < o.size * 0.5 && d < closest) { closest = d; onto = f32(j); }
      }
    }
    if (g.w < 0.5) { return vec4f(-1.0, onto, 0.0, 1.0); }
    var since: f32 = g.z + U.dt;
    if (onto != g.y) { since = 0.0; }
    var picked: f32 = g.x;
    if (since >= ${c.u('rest')} * select(1.0, 2.0, onto < 0.0)) { picked = onto; }
    return vec4f(picked, onto, since, 1.0);`}
  }
  let own: vec4f = ${c.grid}Raw(c);
  var far: f32 = own.x;
  var shown: f32 = own.y;
  var clock: f32 = own.w + U.dt;
  if (own.z < 0.5) { far = ${FAR}.0; shown = 0.0; clock = 0.0; }
  if (U.dt <= 0.0) { return vec4f(far, shown, 1.0, own.w); }
  let wait: f32 = ${c.u('delay')};
  let round: bool = clock >= wait;
  if (round) { clock = max(clock - max(wait, U.dt), 0.0); }
  let reach: f32 = floor(${c.u('reach')} + 0.5);
  if (i32(g.x + 0.5) == c.y && g.x >= 0.0) { far = 0.0; }
  else if (round) {
    var best: f32 = ${FAR}.0;
${c.wired('links') ? `    let links: i32 = min(i32(${c.many('links')}), i32(U.view.x) + i32(${c.many('links')}));
    for (var k: i32 = 0; k < links; k++) {
      let l: Point = ${c.pts('links')}(u32(k));
      if (l.size <= 0.0) { continue; }
      var other: i32 = -1;
      if (i32(l.a + 0.5) == c.y) { other = i32(l.b + 0.5); }
      if (i32(l.b + 0.5) == c.y) { other = i32(l.a + 0.5); }
      if (other < 0 || other >= n) { continue; }
      best = min(best, ${c.grid}Raw(vec2i(0, other)).x + 1.0);
    }
` : ''}    far = best;
    if (far > reach) { far = ${FAR}.0; }
  }
  var goal: f32 = 0.0;
  if (far <= reach) { goal = pow(clamp(${c.u('falloff')}, 0.0, 1.0), far); }
  else if (g.x >= 0.0) { goal = -1.0; }
  shown = shown + (goal - shown) * (1.0 - exp(-U.dt / max(${c.u('fade')}, 0.0001)));
  return vec4f(far, shown, 1.0, clock);`;
    },
  },
  out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
  if (i < ${MOST}u) { q.${c.slot(c.choice('name'))} = ${c.grid}Raw(vec2i(0, i32(i))).y; }
  return q;` },
};
