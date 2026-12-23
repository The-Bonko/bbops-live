// bbops live — Cues: which of a set of points is "now", by a time each of them carries.
//
// The lines of a song with their time stamps, the captions of a film, the steps of a timeline: rows of a Table with a
// column of seconds. This node looks at the clock and says which row has come last ("row"), how long ago ("since"),
// how far it is on its way to the next one ("progress") and whether there is one at all ("on"). A Text with "rows" on
// "one" takes "row" and shows that line; a Stagger, a Point Style or a Scenes takes the rest.
//
// Worked out afresh every picture, as a Point Measure is: PARTS cells each take every PARTS-th point, one cell takes those
// together. So the rows need no order.

const PARTS = 256;
const FAR = '1000000000.0';
const clock = (c) => `((${c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time'}) - ${c.u('offset')})`;

export const cuesNode = {
  group: 'Points', title: 'Cues', mask: false,
  also: ['Lyrics', 'Subtitles', 'Captions', 'Karaoke', 'Timeline', 'Time stamps', 'Cue list', 'Schedule', 'LRC', 'SRT', 'Sequence', 'Now'],
  help: 'Says which of a set of points is "now", by a time in seconds that each of them carries: the lines of a song, the captions of a film, the steps of a talk. Make the rows in a Table with a column "time" and a column "label" (or paste an LRC, SRT or WebVTT file into it as it is), wire its points into this node and into "data" of a Text, ' +
    'set "rows" of that Text to "one" and wire "row" into its "row": it shows each line when its time has come. "since" (seconds since the line began) and "progress" (0 at its start, 1 when the next one comes) drive how it comes in, and "on" is 0 before the first line. ' +
    'Without a wire in "time" it follows the clock of the project; wire the place of a film or of a sound in to follow that.',
  uses: ['the lines of a song, each on its time stamp', 'captions under a film', 'the steps of a timeline that light up one after another'],
  in: [{ name: 'points', type: 'points', help: 'the rows, each with its time in seconds as a number of its own: the points of a Table' },
    { name: 'time', type: 'value', help: 'the clock it follows, in seconds. Nothing wired: the time of the project' }],
  types: { row: 'value', since: 'value', progress: 'value', on: 'value' },
  params: {
    by: { v: 'time', code: true, line: true, help: 'the name of the number that holds the time of a row, in seconds (a, b, c or d: that number itself)' },
    offset: { v: 0, min: -3600, max: 3600, soft: [-5, 5], help: 'seconds everything comes later; below 0 earlier' },
    last: { v: 4, min: 0.1, max: 600, soft: [0.5, 20], help: 'how many seconds the last row takes, for its "progress": no row comes after it' },
  },
  reads: (get) => [get('by')],
  hold: {
    prec: 'f32', scale: () => 1,
    steps: [
      // x: the latest time that has come, y: its row, z: the earliest time still to come (of every PARTS-th point from k)
      { to: 'p', size: [PARTS, 1], body: (c) => `  let n: i32 = i32(${c.many('points')});
  let now: f32 = ${clock(c)};
  var best: f32 = -${FAR};
  var who: f32 = -1.0;
  var next: f32 = ${FAR};
  for (var j: i32 = c.x; j < n; j = j + ${PARTS}) {
    let q: Point = ${c.pts('points')}(u32(j));
    let at: f32 = ${c.own(c.choice('by'))};
    if (at <= now) { if (at >= best) { best = at; who = f32(j); } }
    else { next = min(next, at); }
  }
  return vec4f(best, who, next, 0.0);` },
      { to: '', size: [1, 1], body: (c) => { c.read(c.grid + '_p'); return `  var best: f32 = -${FAR};
  var who: f32 = -1.0;
  var next: f32 = ${FAR};
  for (var k: i32 = 0; k < ${PARTS}; k++) {
    let a: vec4f = ${c.grid}_pRaw(vec2i(k, 0));
    if (a.y > -0.5 && (a.x > best || (a.x == best && a.y > who))) { best = a.x; who = a.y; }
    next = min(next, a.z);
  }
  return vec4f(best, who, next, 0.0);`; } },
    ],
  },
  out: Object.fromEntries(Object.entries({
    row: 'max(a.y, 0.0)',
    since: 'select(0.0, now - a.x, a.y > -0.5)',
    progress: `select(0.0, clamp((now - a.x) / max(select(a.z - a.x, ${'LAST'}, a.z > ${FAR} * 0.5), 0.0001), 0.0, 1.0), a.y > -0.5)`,
    on: 'select(0.0, 1.0, a.y > -0.5)',
  }).map(([k, text]) => [k, (c) => { c.read(c.grid); return `  let a: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let now: f32 = ${clock(c)};
  return vec4f(${text.replace('LAST', c.u('last'))});`; }])),
};
