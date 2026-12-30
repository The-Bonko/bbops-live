// bbops live — Text on Curve: every line of a Text goes along a curve of its own.
//
// The letters keep the distances the browser gave them (kerning and spaces included): how far a letter is from the start
// of its line becomes how far it is along the curve. The curves are the table of corners a Follow Curve reads as well
// (curves/ways.js). No memory: any moment can be worked out by itself.

const MOST = 64; // times over
const FAR = 18; // rounds of a search that halves: enough for every letter there can be

// How many times over the letters are there, so that every curve has a line: a line comes back on a later curve, and there
// as many times in a row as it takes for its letters to keep about their size (the kernel below counts the same way). list: [{ id: the node, text: its Text,
// rings: "fit" is "rings", again: "repeat" is "again" }]. Gives whether a number changed.
export function linesAgain(list, curves, o) {
  let changed = false;
  for (const { id, text, rings, again = true } of list) {
    const long = curves.lengths(id), lines = Math.max(1, o[text + '_lines'] || 1);
    let n = 1;
    if (rings) {
      const ratio = LINES.get(text), gap = Math.max(0, o[id + '_gap'] ?? 0.6), fill = Math.max(0.01, o[id + '_fill'] ?? 0.8);
      for (let l = 0; l < Math.min(lines, long.length); l++) {
        let sum = 0;
        for (let p = l; p < long.length; p += lines) { sum += ratio?.[l] ? ringTimes(long, p, ratio[l], gap, fill) : MOST; if (!again) break; }
        n = Math.max(n, sum);
      }
    } else for (let l = 0; l < Math.min(lines, long.length); l++) {
      let sum = 0;
      for (let p = l; p < long.length; p += lines) sum += Math.max(1, Math.floor(long[p] / Math.max(long[l], 0.001) + 0.499));
      n = Math.max(n, sum);
    }
    n = Math.min(n, MOST);
    if (o[id + '_again'] !== n) { o[id + '_again'] = n; changed = true; }
  }
  return changed;
}

// For "fit: rings": how wide every line of a Text is, in times the height of its letters, by the id of the Text. The
// runtime fills it in whenever it measures the letters (index.js); a Text that is not known here counts as the most.
export const LINES = new Map();
export function noteLines(text, list, size) {
  const ends = [];
  for (const q of list || []) { const e = ends[q.line] ||= [Infinity, -Infinity]; e[0] = Math.min(e[0], q.x - q.advance / 2); e[1] = Math.max(e[1], q.x + q.advance / 2); }
  LINES.set(text, Array.from(ends, (e) => (e && size > 0 ? Math.max(e[1] - e[0], 0.001) / size : 0)));
}
// How many times a line goes round curve p of these lengths, at the height the room to the next curve gives (as the kernel does).
function ringTimes(long, p, ratio, gap, fill) {
  const whole = Math.max(long[p], 0.001), next = p + 1 < long.length ? long[p + 1] : p > 0 ? long[p - 1] : whole;
  let band = Math.abs(next - whole) / (2 * Math.PI);
  if (long.length < 2 || band < whole * 0.001) band = 1e9;
  const high = Math.min(band * fill, whole / (ratio + gap));
  return Math.max(1, Math.floor(whole / Math.max(high * (ratio + gap), 1e-9) + 0.5));
}

// "fit: rings": which curve the letter is on and how many times its line goes round there. A line stands on its own curve,
// and with "again" on every curve that many further on; its letters are as tall as the room to the next curve (a ring of a
// Curve Duplicate grows from the one before it, so that room is the difference in length over 2 pi), or smaller when the
// line would not go round once. A line that has no curve of its own is not there (it would lie on another one).
function ringsCode(c, at, again) {
  const len = (k) => `${at(`2u + 2u * (${k})`)}.x * 100.0`;
  return `  let lines: u32 = u32(${c.setOf().beside}(n - 1u).y + 0.5) + 1u;
  var line: u32 = u32(row + 0.5);
  let high: f32 = max(mine.w * 2.0, 0.001);
  let ratio: f32 = wide / high; // how wide the line is, in times the height of its letters
  let gap: f32 = max(${c.u('gap')}, 0.0);
  var whole: f32 = 0.001;
  var tall: f32 = 0.0;
  var times: u32 = 1u;
  for (var r: i32 = 0; r < ${MOST}; r++) {
    if (line >= many) { q.size = 0.0; return q; }
    whole = max(${len('line')}, 0.001);
    var next: f32 = whole;
    if (line + 1u < many) { next = ${len('line + 1u')}; } else if (line > 0u) { next = ${len('line - 1u')}; }
    var band: f32 = abs(next - whole) / 6.2831853;
    if (many < 2u || band < whole * 0.001) { band = 1000000000.0; } // (curves that are not around each other: as large as goes round once)
    tall = min(band * max(${c.u('fill')}, 0.01), whole / (ratio + gap));
    times = u32(max(floor(whole / max(tall * (ratio + gap), 0.000000001) + 0.5), 1.0)); // the nearest whole number of times
    tall = min(tall, whole / f32(times) / (ratio + gap)); // (one more than fits: a little smaller)
    if (part < times) { break; }
    part = part - times;
${again ? '    line = line + lines;\n' : '    q.size = 0.0; return q;\n'}  }
  let path: u32 = line;
`;
}

export const textOnCurveNode = {
  moves: 'speed',
  group: 'Points', title: 'Text on Curve', also: ['Text on path', 'Text on a circle', 'Type on a path', 'Text along a curve', 'Circular text', 'Round text', 'Ring of words', 'Badge'],
  help: 'Sets the lines of a Text along curves: the first line along the first path, the second along the second, turned with the curve. Wire "points" of a Text into "points", a Shape, an SVG In or any other curves into "curves", and a Render Type behind it. ' +
    'With "fit: grow" the letters become as large as it takes for the line to go round once, whatever the size of the Text. For rings around each other: a Shape (circle) through a Curve Duplicate (pattern line, gaps 0, and a "size" above 1 under Copies), and "fit: rings": ' +
    'the letters are then as tall as the room between two rings and every line goes round its ring as often as fits, so more rings give smaller letters and fewer rings larger ones, and they never lie on each other. ' +
    'Any shape will do; at a corner that points inwards (a star) the letters meet, so give the Shape some "round". With "bend" the letters themselves go round with the curve. Give the Text enough "width", or the browser breaks a long line in two.',
  names: (get, speaks) => (speaks('bend') ? ['bend'] : []), // (what a Render Type bends the letter by)
  in: [{ name: 'points', type: 'points', help: 'the letters of a Text' },
    { name: 'curves', type: 'curves', help: 'where they stand: every path takes one line. A line that has no path of its own is left out; with "repeat: again" a path that has no line of its own takes the first one again' }],
  types: { out: 'points' },
  fresh: { repeat: 'again' }, // an older graph keeps "once"
  again: (get) => get('repeat') === 'again' || get('fit') === 'rings', // more points come out than go in: "again" times as many
  params: {
    repeat: { v: 'once', choice: ['again', 'once'], help: 'when there are more curves than lines: "again" starts at the first line once more, so no curve stays empty, and on a longer curve a line stands there a few times in a row so its letters keep about their size; "once" leaves those empty' },
    again: { when: { repeat: ['again'] }, late: true, v: 1, max: MOST, hidden: true }, // how many times over, filled in by the runtime
    fit: { v: 'as it is', choice: ['as it is', 'spread', 'grow', 'rings'], help: '"as it is" keeps the letters as the Text has them; "spread" opens the line until it fills the curve; "grow" makes the letters so large that the line fills it; ' +
      '"rings" is for curves around each other (a Curve Duplicate): the letters are as tall as the room to the next curve, and the line goes round as many times as fits, so every ring is full and none touch, however many rings there are' },
    gap: { when: { fit: ['spread', 'grow', 'rings'] }, v: 0.6, min: 0, max: 20, soft: [0, 4], help: 'the room left between the end of the line and its start, in times the height of the letters' },
    fill: { when: { fit: ['rings'] }, late: true, v: 0.8, min: 0.05, max: 3, soft: [0.2, 1.5], help: 'for "rings": how much of the room between two rings the letters take: 1 is all of it, so they touch the next ring' },
    start: { v: 0, min: -1000, max: 1000, soft: [0, 100], help: 'where on the curve the line begins, in % of its length' },
    speed: { v: 0, min: -600, max: 600, soft: [-10, 10], help: 'how fast the lines go along, in times round per minute' },
    turns: { v: 'one way', choice: ['one way', 'in turn'], help: '"in turn" lets every other line go the other way' },
    side: { v: 'outside', choice: ['outside', 'inside'], help: 'which side the feet of the letters stand on: "inside" reads the other way along the curve, for text along the bottom of a circle' },
    lift: { v: 0.4, min: -20, max: 20, soft: [-2, 2], help: 'off the curve, in times the height of the letters: at 0 the curve runs through their middle, at 0.4 the letters stand on it' },
    bend: { wakes: true, late: true, v: 0, min: 0, max: 1, help: 'how much the letters themselves bend with the curve: at 0 every letter is straight and turns as a whole, at 1 its foot follows the curve. The Render Type behind it draws them so' },
  },
  out: { out: (c) => {
    const t = c.setOf();
    if (!t || !c.wired('curves')) return `  return ${c.pts('points')}(i);`;
    const g = c.ways(), at = (k) => `${g}Raw(vec2i(i32((${k}) % 256u), i32((${k}) / 256u)))`, fit = c.choice('fit'), inside = c.choice('side') === 'inside', bends = c.has('bend'), rings = fit === 'rings', again = c.choice('repeat') === 'again', parts = again || rings, row = parts ? t.rowAt('own') : t.row, mine = parts ? 'mean' : 'whole';
    return `${parts ? `  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
  let own: u32 = i % max(n, 1u); // the letter, and how many times all of them were there before it
  var part: u32 = i / max(n, 1u);
  var q: Point = ${c.pts('points')}(own);
` : `  var q: Point = ${c.pts('points')}(i);
  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
`}  let k: u32 = ${row};
  let many: u32 = u32(${at('0u')}.x + 0.5);
  if (k >= n || many == 0u) { return q; }
  let mine: vec4f = ${t.place}(k);
  let row: f32 = ${t.beside}(k).y; // its line
  // The first and the last letter of that line: the rows are in reading order.
  var a: u32 = 0u;
  var b: u32 = k;
  for (var r: i32 = 0; r < ${FAR}; r++) {
    if (a >= b) { break; }
    let m: u32 = (a + b) / 2u;
    if (${t.beside}(m).y < row - 0.5) { a = m + 1u; } else { b = m; }
  }
  let first: u32 = a;
  a = k;
  b = n - 1u;
  for (var r: i32 = 0; r < ${FAR}; r++) {
    if (a >= b) { break; }
    let m: u32 = (a + b + 1u) / 2u;
    if (${t.beside}(m).y > row + 0.5) { b = m - 1u; } else { a = m; }
  }
  let left: f32 = ${t.place}(first).x - ${t.beside}(first).w * 0.5;
  let wide: f32 = max(${t.place}(a).x + ${t.beside}(a).w * 0.5 - left, 0.001);
${rings ? ringsCode(c, at, again) : again ? `  // The first curve of this line, then the next one it comes back on, where it stands "times" times in a row.
  var line: u32 = u32(row + 0.5);
  if (line >= many) { q.size = 0.0; return q; } // (a line without a curve of its own would lie on top of another one)
  let lines: u32 = u32(${t.beside}(n - 1u).y + 0.5) + 1u;
  let base: f32 = max(${at('2u + 2u * (line % many)')}.x, 0.001);
  var times: u32 = 1u;
  for (var r: i32 = 0; r < ${MOST}; r++) {
    if (part < times) { break; }
    part = part - times;
    line = line + lines;
    if (line >= many) { q.size = 0.0; return q; } // every curve has a line now
    times = u32(max(floor(${at('2u + 2u * line')}.x / base + 0.499), 1.0));
  }
` : '  let line: u32 = u32(row + 0.5);\n  if (line >= many) { q.size = 0.0; return q; } // (a line without a curve of its own would lie on top of another one)\n'}${rings ? '' : `  let path: u32 = line % many;
  let whole: f32 = max(${at('2u + 2u * path')}.x * 100.0, 0.001); // how long the curve is, in pixels
  let high: f32 = max(mine.w * 2.0, 0.001);
`}${parts ? '  let mean: f32 = whole / f32(times); // its part of the curve\n' : ''}  let open: f32 = ${fit === 'as it is' ? '1.0' : rings ? 'tall / high' : `${mine} / (wide + ${c.u('gap')} * high)`}; // so many times as wide
  let grow: f32 = ${fit === 'grow' || rings ? 'open' : '1.0'};
  let off: f32 = ${rings ? '(mine.x - left) / wide * (mean - gap * tall); // (one less than fits: the letters a little further apart, so the ring is full)' : '(mine.x - left) * open;'}
  var on: f32 = ${parts ? '(off + f32(part) * mean) / whole' : 'off / whole'} + ${c.u('start')} * 0.01 + U.time * ${c.u('speed')} / 60.0${c.choice('turns') === 'in turn' ? ' * select(1.0, -1.0, line % 2u == 1u)' : ''};
  on = on - floor(on);
${inside ? '  on = 1.0 - on;\n' : ''}  // The letter stands on the curve with both its ends, as a plank does: round a corner it leans over instead of sticking out.
  let begins: u32 = u32(${at('1u + 2u * path')}.x + 0.5);
  let corners: u32 = max(u32(${at('1u + 2u * path')}.y + 0.5), 1u);
  let closed: bool = distance(${at('begins')}.xy, ${at('begins + 2u * (corners - 1u)')}.xy) < 0.5;
  let reach: f32 = min(${t.beside}(k).w * 0.5 * grow, whole * 0.25);
  var ends: vec4f = vec4f(0.0);
  var lean: f32 = 0.0;
${bends ? '  var leaves: f32 = 0.0;\n' : ''}  for (var e: i32 = 0; e < 2; e++) {
    let want: f32 = on * whole + select(-reach, reach, e == 1);
    let there: f32 = select(clamp(want, 0.0, whole), want - floor(want / whole) * whole, closed);
    let now: f32 = there / 100.0;
    // The last corner before it.
    var lo: u32 = 0u;
    var hi: u32 = corners - 1u;
    for (var r: i32 = 0; r < ${FAR}; r++) {
      if (hi <= lo + 1u) { break; }
      let m: u32 = (lo + hi) / 2u;
      if (${at('begins + 2u * m')}.z <= now) { lo = m; } else { hi = m; }
    }
    let c0: vec4f = ${at('begins + 2u * lo')};
    let c1: vec4f = ${at('begins + 2u * hi')};
    let way: vec4f = ${at('begins + 2u * lo + 1u')};
    let f: f32 = clamp((now - c0.z) / max(c1.z - c0.z, 0.000001), 0.0, 1.0);
    lean = mix(way.x, way.y, f);
    // (past the end of an open curve it goes straight on)
    let spot: vec2f = mix(c0.xy, c1.xy, f) + vec2f(cos(lean), sin(lean)) * select(want - there, 0.0, closed);
    if (e == 0) { ends = vec4f(spot, 0.0, 0.0);${bends ? ' leaves = lean;' : ''} } else { ends = vec4f(ends.xy, spot); }
  }
${bends ? `  // The letter turns this much from its one end to its other.
  var swing: f32 = lean - leaves;
  swing = (swing - floor(swing / 6.2831853 + 0.5) * 6.2831853) * ${c.u('bend')};
` : ''}  let plank: vec2f = ends.zw - ends.xy;
  if (length(plank) > 0.01) { lean = atan2(plank.y, plank.x); }
  let turn: f32 = lean${inside ? ' + 3.14159265' : ''};
${bends ? `  let bow: f32 = swing / max(2.0 * reach, 0.001)${inside ? ' * -1.0' : ''}; // 1 over the radius of the curve here, above 0 when its middle is under the letter
  // The middle of the arc is not on the straight line between its ends.
  var belly: f32 = 0.0;
  if (abs(bow) > 0.000001) { belly = (1.0 - cos(swing * 0.5)) / bow; }
  let above: f32 = ${c.u('lift')} * high * grow;
  let up: vec2f = vec2f(sin(turn), -cos(turn)) * (above + belly);
  q.${c.slot('bend')} = clamp(bow / max(1.0 + bow * above, 0.2) * mine.w * grow, -0.8, 0.6);
` : `  let up: vec2f = vec2f(sin(turn), -cos(turn)) * ${c.u('lift')} * high * grow;
`}  q.pos = vec3f(((ends.xy + ends.zw) * 0.5 + up) / U.cell, q.pos.z);
  q.turn = q.turn + turn;
  q.size = select(q.size * grow, 0.0, off > ${mine}); // (what does not fit on the curve is not there)
  return q;`;
  } },
  uses: ['a sentence round a badge', 'words in rings around each other'],
};
