// bbops live — Follow Curve: every point goes along a curve of its own.
//
// The curves are worked out in plain code and lie in a table of corners with times (curves/ways.js). The kernel looks up
// the moment and nothing else: no memory, so it scrubs exactly and a render gives the same picture.

import { NEVER } from './tracks.js';

const LOOPS = ['back', 'again', 'back and again'];

export const followCurveNode = {
  moves: true,
  group: 'Points', title: 'Follow Curve', also: ['Follow path', 'Path animation', 'Motion path', 'Move along', 'Along curve', 'Rail', 'Track', 'Ride', 'Path constraint'],
  help: 'Takes every point along a curve: the first point along the first path, the second along the second. Wire the points into "points" and a Shape, an SVG In or any other curves into "curves". ' +
    'It runs on the clock, at "speed"; with "by: amount" a slider says how far they are, and with "by: name" every point reads its own number, such as the "t" of a Stagger, so they leave one after another. ' +
    'Curves that bring their own times (a Grid Route) keep to them, so all points move on one beat; along other curves everyone goes at an even speed. ' +
    'How far a point is (0 where it leaves, 1 where it arrives) goes along as a number, "walk", for a Point Style or a Letter Swap behind it.',
  in: [{ name: 'points', type: 'points', help: 'the points that go: the letters of a Text, a Point Pattern' },
    { name: 'curves', type: 'curves', help: 'where they go along: every path is the way of one point' },
    { name: 'time', type: 'value', help: 'for "by: clock": the seconds it counts on, when it is another time than the clock, such as the seconds since a click' }],
  types: { out: 'points' },
  params: {
    by: { v: 'clock', choice: ['clock', 'amount', 'name'], help: 'what moves them: the clock, the slider "amount", or a number of every point' },
    speed: { show: { by: ['clock'] }, v: 4, min: 0.01, max: 100, soft: [0.5, 20], help: 'how fast they go: in steps of 100 pixels per second, or in cells per second along the ways of a Grid Route' },
    amount: { show: { by: ['amount'] }, v: 0.5, min: 0, max: 1, help: 'how far they are: 0 at the start, 1 at the end' },
    own: { show: { by: ['name'] }, v: 't', code: true, line: true, help: 'for "by: name": the name of the number that says how far a point is, from 0 to 1. A Stagger writes "t"' },
    start: { show: { by: ['clock'] }, v: 0, min: -600, max: 600, soft: [0, 10], help: 'how many seconds they wait before they go' },
    then: { show: { by: ['clock'] }, v: 'again', choice: ['stay', ...LOOPS], help: 'what happens at the end: they stay, go back the way they came, start again, or go back and start again' },
    rest: { show: { by: ['clock'], then: LOOPS }, v: 0, min: 0, max: 600, soft: [0, 10], help: 'how many seconds they rest before they go back or start again' },
    hop: { v: 0, min: 0, max: 1, help: '0 goes on evenly, 1 stops for a moment at every corner' },
    turn: { v: 'keep', choice: ['keep', 'along'], help: '"along" turns every point the way its curve runs, "keep" leaves it upright' },
    which: { tab: 'Curve', v: 'row', choice: ['row', 'name'], help: 'which curve a point takes: the one with the number of its row, or the one a number of the point says (0 is the first)' },
    path: { show: { which: ['name'] }, tab: 'Curve', v: 'path', code: true, line: true, help: 'for "which: name": the name of that number' },
    more: { tab: 'Curve', v: 'share', choice: ['share', 'stay'], help: 'for points without a curve of their own: they share the curves, from the first one on, or stay where they are' },
    name: { tab: 'Curve', v: 'walk', code: true, line: true, help: 'the name of the number that says how far a point is on its way' },
  },
  names: (get) => [get('name')],
  reads: (get) => [...(get('by') === 'name' ? [get('own')] : []), ...(get('which') === 'name' ? [get('path')] : [])],
  out: { out: (c) => {
    const slot = c.slot(c.choice('name'));
    if (!c.wired('curves')) return `  var q: Point = ${c.pts('points')}(i);\n  q.${slot} = 0.0;\n  return q;`;
    const g = c.ways(), at = (k) => `${g}Raw(vec2i(i32((${k}) % 256u), i32((${k}) / 256u)))`, by = c.choice('by'), then = c.choice('then');
    const far = by === 'clock' ? `  let clock: f32 = ${c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time'};
  let speed: f32 = max(${c.u('speed')}, 0.0001);
  let span: f32 = max(all / speed, 0.0001);
  var x: f32 = max(clock - ${c.u('start')}, 0.0);
  if (clock >= ${NEVER}.0) { x = 0.0; } // a click that has not been there yet
${then === 'stay' ? '' : `  let rest: f32 = max(${c.u('rest')}, 0.0);\n`}${{ again: '  x = x - floor(x / (span + rest)) * (span + rest);\n', 'back and again': '  x = x - floor(x / (2.0 * (span + rest))) * (2.0 * (span + rest));\n' }[then] || ''}  let now: f32 = clamp((min(x, span)${then.startsWith('back') ? ' - clamp(x - span - rest, 0.0, span)' : ''}) * speed, 0.0, whole);`
      : `  let now: f32 = clamp(clamp(${by === 'name' ? 'mine' : c.u('amount')}, 0.0, 1.0) * all, 0.0, whole);`;
    return `  var q: Point = ${c.pts('points')}(i);
${by === 'name' ? `  let mine: f32 = ${c.own(c.choice('own'))};\n` : ''}${c.choice('which') === 'name' ? `  let path: f32 = ${c.own(c.choice('path'))};\n` : ''}  q.${slot} = 0.0;
  let head: vec4f = ${at('0u')}; // how many curves, the longest time, whether they bring their own times
  let many: u32 = u32(head.x + 0.5);
  var k: u32 = ${c.choice('which') === 'name' ? 'u32(max(path, 0.0) + 0.5)' : 'i'};
  if (many == 0u${c.choice('more') === 'stay' ? ' || k >= many' : ''}) { return q; }
  k = k % many;
  let line: vec4f = ${at('1u + 2u * k')}; // where its corners begin, how many, when it leaves and arrives
  let whole: f32 = ${at('2u + 2u * k')}.x;
  let all: f32 = select(whole, head.y, head.z > 0.5);
${far}
  // The last corner it has passed.
  let first: u32 = u32(line.x + 0.5);
  var lo: u32 = 0u;
  var hi: u32 = max(u32(line.y + 0.5), 1u) - 1u;
  for (var n: i32 = 0; n < 17; n++) {
    if (hi <= lo + 1u) { break; }
    let mid: u32 = (lo + hi) / 2u;
    if (${at('first + 2u * mid')}.z <= now) { lo = mid; } else { hi = mid; }
  }
  let a: vec4f = ${at('first + 2u * lo')};
  let b: vec4f = ${at('first + 2u * hi')};
  let part: f32 = clamp((now - a.z) / max(b.z - a.z, 0.000001), 0.0, 1.0);
  var soft: f32 = clamp(${c.u('hop')}, 0.0, 1.0);
  if (a.w > 0.5) { soft = 1.0; }
  if (a.w < -0.5) { soft = 0.0; }
  let f: f32 = mix(part, smoothstep(0.0, 1.0, part), soft);
  q.pos = vec3f(mix(a.xy, b.xy, f) / U.cell, q.pos.z);
${c.choice('turn') === 'along' ? `  let way: vec4f = ${at('first + 2u * lo + 1u')};\n  q.turn = q.turn + mix(way.x, way.y, f);\n` : ''}  q.${slot} = clamp((now - line.z) / max(line.w - line.z, 0.000001), 0.0, 1.0);
  return q;`;
  } },
  uses: ['letters that ride in along a line from an SVG file', 'cars on a map, each on a road of its own'],
};
