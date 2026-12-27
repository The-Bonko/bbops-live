// bbops live — Point Neighbours: what a point takes from the points near it.
//
// Point Relax keeps points apart and that is all it asks its neighbours. This node asks the rest: where are they (go to
// their middle), where are they going (go the same way), who is too close (make room): a flock. And what number do they
// carry: take their mean, or the highest among them, a little every step, so a number spreads from point to point as a
// rumour, a fire or a colour does.
//
//   p        where every point is; w: 1, or -1 for no point
//   v        how fast it goes; w: the number it shares
//   n0 … n7  the neighbour grid (near.js): eight points a cell
//   ''       what the neighbours ask of it: xyz a push (pixels a second, every second), w the number they give it

import { nearGrid, sideFor } from './near.js';

const ACROSS = 1024;
const sizeOf = (c) => [ACROSS, Math.max(1, Math.ceil(c.room('points') / ACROSS))];
const at = (g, row) => `${g}Raw(vec2i((${row}) % ${ACROSS}, (${row}) / ${ACROSS}))`;
const flat = (c) => c.choice('within') === 'plane';
const shares = (c) => c.choice('share') !== 'off';
// Kinds (particle life): every point is of a kind, and every kind pulls at or flees from every other by a rule of chance.
const kinds = (c) => (c.choice('kinds') === 'off' ? 0 : +c.choice('kinds'));
// "rules": a line a kind, how it feels for every kind, from -1 (flees) to 1 (follows); what is not written is dealt by chance
const rulesOf = (c) => {
  const n = kinds(c), lines = String(c.choice('rules') ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!n || !lines.length) return null;
  const all = [];
  for (let a = 0; a < n; a++) {
    const cells = (lines[a] || '').split(/[\s,;]+/).filter(Boolean).map(Number);
    for (let b = 0; b < n; b++) all.push(Number.isFinite(cells[b]) ? Math.max(-1, Math.min(1, cells[b])) : NaN);
  }
  return all;
};
// a number in the table, or (9 where none is written) the rule of chance. (Rows as vectors and ifs, not an array:
// the same text has to be GLSL for WebGL2 as well.)
const ruleText = (c) => {
  const r = rulesOf(c), chance = `rnd(u32(here.w - 0.5), u32(b.w - 0.5), u32(${c.u('deal')}) + 11u) * 2.0 - 1.0`;
  if (!r) return chance;
  const n = kinds(c), parts = Math.ceil(n / 4), num = (x) => (Number.isFinite(x) ? x : 9).toFixed(4);
  const vec = (a, p) => `vec4f(${[0, 1, 2, 3].map((k) => (p * 4 + k < n ? num(r[a * n + p * 4 + k]) : '9.0')).join(', ')})`;
  const fn = c.fn('rule', 'f32', () => `${Array.from({ length: parts }, (_, p) => `  var r${p}: vec4f = vec4f(9.0);\n`).join('')}${Array.from({ length: n }, (_, a) => `  if (mine == ${a}u) { ${Array.from({ length: parts }, (_, p) => `r${p} = ${vec(a, p)}; `).join('')}}\n`).join('')}  var row: vec4f = r0;
${Array.from({ length: parts - 1 }, (_, p) => `  if (other / 4u == ${p + 1}u) { row = r${p + 1}; }\n`).join('')}  let k: u32 = other % 4u;
  let v: f32 = dot(row, vec4f(select(0.0, 1.0, k == 0u), select(0.0, 1.0, k == 1u), select(0.0, 1.0, k == 2u), select(0.0, 1.0, k == 3u)));
  return select(v, chance, v > 2.0);`, ', mine: u32, other: u32, chance: f32');
  return `${fn}(vec2f(0.0), u32(here.w - 0.5), u32(b.w - 0.5), ${chance})`;
};
const reach = (c) => `max(${c.u('reach')}, 0.01)`;
const near = nearGrid({ key: 'n', count: 'points', slots: 8, flat, side: (c) => sideFor(c.room('points')), size: reach, place: (c, i) => { c.read(c.grid + '_p'); return at(c.grid + '_p', i); } });
const row = (c) => `  let i: i32 = c.y * ${ACROSS} + c.x;
  if (i >= i32(${c.many('points')})) { return vec4f(0.0, 0.0, 0.0, -1.0); }
`;

export const pointNeighboursNode = {
  group: 'Points', title: 'Point Neighbours', mask: false,
  also: ['Flock', 'Boids', 'Swarm', 'School of fish', 'Birds', 'Murmuration', 'Cohesion', 'Alignment', 'Separation', 'Contagion', 'Spread', 'Infect', 'Rumour', 'Diffuse', 'Neighbors', 'Nearby', 'Particle life', 'BB Boids'],
  help: 'Lets every point take something from the points within "reach" of it. Between Points Begin and Points End it makes a flock: "together" pulls a point to the middle of its neighbours, "align" lets it go the way they go, "apart" keeps "room" between them. ' +
    'With "share" a number of the points spreads from point to point: every point takes the mean of that number among its neighbours, or the highest, a little every step ("rate"). Give a few points a 1 with a Point Attribute in front of the Points Begin and it runs through all of them; a Ramp on that number colours it. ' +
    'A cell of "reach" wide counts eight points: where they crowd closer than that it sees a part of them.',
  uses: ['a flock: birds or fish that swim together and turn as one', 'a colour or a fire that spreads from point to point', 'letters whose points wake each other up'],
  in: [{ name: 'points', type: 'points', help: 'the points that look at each other' }],
  types: { out: 'points' },
  fresh: { together: 60, align: 2, apart: 400 },
  tabs: { Flock: true, Number: true, Kinds: true },
  params: {
    reach: { v: 80, min: 2, max: 1000, soft: [10, 300], px: true, help: 'how far a point looks around, in pixels' },
    within: { v: 'plane', choice: ['plane', 'space'], help: '"plane": only over the canvas, the depth of a point does not count and does not change. "space": in depth as well' },
    together: { tab: 'Flock', v: 0, min: -4000, max: 4000, soft: [0, 400], help: 'how hard a point is pulled to the middle of its neighbours. Below 0 it flees from them' },
    align: { tab: 'Flock', v: 0, min: 0, max: 30, soft: [0, 8], help: 'how fast a point takes over the speed and the direction of its neighbours: the higher, the more they move as one' },
    apart: { tab: 'Flock', v: 0, min: 0, max: 20000, soft: [0, 2000], help: 'how hard a point is pushed away from neighbours that are closer than "room"' },
    chain: { tab: 'Flock', late: true, v: 'off', choice: ['off', '1', '2', '3', '4', '6', '8'], help: 'for a line whose points lie in the order of their rows (differential growth, a rope): a point does not look at this many rows before and after it, its neighbours on the line itself. So "apart" pushes only parts of the line that come near each other, and the line crosses itself less' },
    room: { tab: 'Flock', v: 24, min: 1, max: 400, soft: [2, 120], px: true, help: 'for "apart": the room every point wants around it, in pixels' },
    share: { tab: 'Number', v: 'off', choice: ['off', 'mean', 'highest'], help: '"mean": a number of every point goes to the mean of its neighbours, so differences even out. "highest": it goes to the highest among them, so a 1 spreads to all. "off": no number is touched' },
    name: { tab: 'Number', show: { share: ['mean', 'highest'] }, v: 'value', code: true, line: true, help: 'for "share": the name of the number (a, b, c or d: that number itself)' },
    kinds: { tab: 'Kinds', v: 'off', choice: ['off', '2', '3', '4', '5', '6', '8', '12', '16'], help: 'particle life: the points are of this many kinds, and every kind follows or flees every other kind by a rule dealt by chance. One kind chases another that runs from it, a third gathers around both: cells, worms and swarms come of it. The kind of a point is a number from 0 to 1 that it carries (see "kind"), cut in this many parts' },
    kind: { tab: 'Kinds', show: { kinds: ['2', '3', '4', '5', '6', '8', '12', '16'] }, v: 'kind', code: true, line: true, help: 'the name of the number that says of which kind a point is: write it with a Point Attribute on "random" in front of the Points Begin. A Ramp on the same number colours the kinds' },
    pull: { tab: 'Kinds', when: { kinds: ['2', '3', '4', '5', '6', '8', '12', '16'] }, show: { kinds: ['2', '3', '4', '5', '6', '8', '12', '16'] }, late: true, port: true, v: 400, min: 0, max: 8000, soft: [0, 1500], help: 'how hard the kinds pull at and push each other' },
    deal: { tab: 'Kinds', when: { kinds: ['2', '3', '4', '5', '6', '8', '12', '16'] }, show: { kinds: ['2', '3', '4', '5', '6', '8', '12', '16'] }, late: true, v: 1, min: 0, max: 99, step: 1, help: 'deals the rules again: every number is another little world' },
    rules: { tab: 'Kinds', show: { kinds: ['2', '3', '4', '5', '6', '8', '12', '16'] }, v: '', text: true, lines: true, help: 'the rules written out instead of dealt: a line a kind, with for every kind a number from -1 (it flees from it) to 1 (it follows it), such as "1 0.5 -1" for the first of three. A number left out is dealt by chance; empty deals them all. The home of bbops.live writes them from how often families of nodes are used together' },
    rate: { tab: 'Number', show: { share: ['mean', 'highest'] }, v: 4, min: 0, max: 60, soft: [0, 12], help: 'for "share": how fast a point takes the number over, between Points Begin and Points End. Outside of them it takes it over at once' },
  },
  names: (get) => (get('share') !== 'off' ? [get('name')] : []),
  reads: (get) => [...(get('share') !== 'off' ? [get('name')] : []), ...((get('kinds') ?? 'off') !== 'off' ? [get('kind')] : [])],
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => {
      const size = sizeOf(c);
      return [
        // where every point is (p) and how fast it goes (v), in one pass that works the points out once (also: v)
        { to: 'p', also: ['v'], size, body: (c) => `  more1 = vec4f(0.0, 0.0, 0.0, -1.0);
${row(c)}  let q: Point = ${c.pts('points')}(u32(i));
  more1 = vec4f(q.vel.xy, ${flat(c) ? '0.0' : 'q.vel.z'}, ${shares(c) ? c.own(c.choice('name')) : '0.0'});
  if (q.size <= 0.0 || q.life < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(q.pos.xy, ${flat(c) ? '0.0' : 'q.pos.z'}, ${kinds(c) ? `1.0 + floor(clamp(${c.own(c.choice('kind'))}, 0.0, 0.9999) * ${kinds(c)}.0)` : '1.0'});` },
        ...near.steps(c),
        { to: '', size, body: (c) => { const p = c.grid + '_p', v = c.grid + '_v'; c.read(p); c.read(v); return `${row(c)}  let here: vec4f = ${at(p, 'i')};
  let mine: vec4f = ${at(v, 'i')};
  if (here.w < -0.5) { return vec4f(0.0, 0.0, 0.0, mine.w); }
  let me: vec3f = here.xyz;
  let far: f32 = ${reach(c)};
  let room: f32 = max(${c.u('room')}, 0.01);
  var middle: vec3f = vec3f(0.0);
  var speed: vec3f = vec3f(0.0);
  var away: vec3f = vec3f(0.0);
  var sum: f32 = mine.w;
  var top: f32 = mine.w;
  var many: f32 = 0.0;
${kinds(c) ? '  var life: vec3f = vec3f(0.0);\n' : ''}${near.each(c, 'me', (j) => `      if (${j} == i) { continue; }
${c.choice('chain') && c.choice('chain') !== 'off' ? `      if (abs(${j} - i) <= ${+c.choice('chain')}) { continue; } // (its neighbours on the line itself)
` : ''}      let b: vec4f = ${at(p, j)};
      if (b.w < -0.5) { continue; }
      let d: vec3f = b.xyz - me;
      let l: f32 = length(d);
      if (l >= far) { continue; }
      let o: vec4f = ${at(v, j)};
      middle = middle + d;
      speed = speed + o.xyz;
      sum = sum + o.w;
      top = max(top, o.w);
      many = many + 1.0;
${kinds(c) ? `      {
        // what my kind feels for its kind: -1 flees, 1 follows, dealt by "deal". Closer than a third of the reach every point makes room.
        let rule: f32 = ${ruleText(c)};
        let x: f32 = l / far;
        let f: f32 = select(rule * (1.0 - abs(2.0 * x - 1.3) / 0.7), x / 0.3 - 1.0, x < 0.3);
        life = life + d / max(l, 0.0000001) * f;
      }
` : ''}      if (l < room) {
        var dir: vec3f = d / max(l, 0.0000001);
        if (l < 0.0001 * room) { // in the same place: each its own way, and the two of them opposite ways
          let turn: f32 = rnd(u32(min(i, ${j})), u32(max(i, ${j})), 7u) * 6.2831853;
          dir = vec3f(cos(turn), sin(turn), 0.0);
          if (i > ${j}) { dir = dir * -1.0; }
        }
        away = away - dir * (1.0 - l / room);
      }
`)}  if (many < 0.5) { return vec4f(0.0, 0.0, 0.0, mine.w); }
  // (the pull to the middle is as far as the middle is, in reaches; a speed is in pixels a second and a place in cells)
  let push: vec3f = middle / many / far * ${c.u('together')} + (speed / many - mine.xyz) * ${c.u('align')} + away * ${c.u('apart')}${kinds(c) ? ` + life * ${c.u('pull')}` : ''};
  return vec4f(push, ${c.choice('share') === 'highest' ? 'top' : 'sum / (many + 1.0)'});`; } },
      ];
    },
  },
  out: { out: (c) => {
    c.read(c.grid);
    return `  var q: Point = ${c.pts('points')}(i);
  let ask: vec4f = ${at(c.grid, 'i32(i)')};
${c.inBlock ? `  let dt: f32 = ${c.dt};
  if (dt <= 0.0) { return q; }
  // (never more of "align" in a step than all of the difference)
  q.vel = q.vel + ask.xyz * min(dt, 1.0 / max(${c.u('align')}, 0.0001));
${shares(c) ? `  q.${c.slot(c.choice('name'))} = mix(${c.own(c.choice('name'))}, ask.w, 1.0 - exp(-${c.u('rate')} * dt));\n` : ''}` : (shares(c) ? `  q.${c.slot(c.choice('name'))} = ask.w;\n` : '')}  return q;`;
  } },
};
