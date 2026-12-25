// bbops live — Point Switch: one of up to four sets of points, by a number.
//
// What the Switch does for pictures, for points: "pick" says which set comes out, and a Counter on a tap counts on. Every
// point takes the place, the size, the turn and the colour of the point with its own number in the chosen set; all the
// rest (which letter it is, its numbers) stays that of "a", so a Render Type behind it keeps drawing the letters of the
// first Text. It jumps: a Point Delay with "follow: spring" behind it lets every point fly there on a spring of its own,
// one after another. Nothing is remembered here, so the jump is the same at any frame rate.

const SETS = ['a', 'b', 'c', 'd'];

export const pointSwitchNode = {
  // Its place in the library, said here and not in the shared lists (catalogue.js, studio/follow.js, studio/icons.js).
  topics: ['Text>pointblend', 'Particles>pointmatch'], after: ['pointdelay', 'rendertype', 'renderpoints'],
  icon: '<path d="M4 6h4M4 12h4M4 18h4"/><path d="M8 12h4l6-6M18 6h-3M18 6v3"/><circle cx="19" cy="18" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  group: 'Points', title: 'Point Switch', also: ['Switch points', 'Layouts', 'Rearrange', 'Formation', 'Next layout', 'Select points', 'Choose points', 'Pick points', 'Arrangement', 'Morph between', 'Toggle layout'],
  help: 'One of up to four sets of points, by a number: 0 is "a", 1 is "b", 2 is "c", 3 is "d", and past the last one it starts again, so a Counter on a tap goes round. ' +
    'Every point takes the place, size, turn and colour of the point with its own number in the chosen set; which letter it is stays that of "a". Wire the same text in two or three Texts with another layout into the sets. ' +
    'It jumps: put a Point Delay with "follow: spring" behind it, and the points fly to the new places one after another, with a little overshoot.',
  uses: ['a headline that sets itself in another layout on every tap, letter after letter', 'particles that gather into a logo, a grid and a circle in turn, on the beat'],
  in: SETS.map((k, i) => ({ name: k, type: 'points', help: i ? `the set for ${i}: point 1 to point 1 of "a"; with fewer points they are shared` : 'the set for 0, and the points that come out: as many, with their own letters and numbers' })),
  types: { out: 'points' }, mask: false,
  params: {
    pick: { v: 0, min: 0, max: 1000, soft: [0, 3], step: 1, help: 'which set: 0 is "a", 1 is "b", and so on. Past the last set that is wired it starts again at "a", so a Counter can count on for ever' },
  },
  out: { out: (c) => {
    const sets = SETS.filter((k) => c.wired(k));
    if (!c.wired('a') || sets.length < 2) return `  return ${c.pts('a')}(i);`;
    return `  var q: Point = ${c.pts('a')}(i);
  let k: i32 = i32(floor(${c.u('pick')} + 0.5));
  let at: i32 = ((k % ${sets.length}) + ${sets.length}) % ${sets.length}; // (round and round, also below 0)
  var t: Point = q;
${sets.slice(1).map((s, j) => `  if (at == ${j + 1}) { t = ${c.pts(s)}(i % ${c.many(s)}); }\n`).join('')}  q.pos = t.pos;
  q.home = t.home;
  q.size = t.size;
  q.turn = t.turn;
  q.col = t.col;
  return q;`;
  } },
};
