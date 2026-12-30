// bbops live — lines in the light of a Shade: hair, threads, wires.
//
// A Shade lights a surface by its normal, pixel by pixel. A thread has no normal: it is round and thinner than a pixel.
// What counts is the way it runs. So the lines are lit where they are drawn, at every point of them, and the Shade gets
// the result. In the graph that is the wire "surface" from a Render Lines into a Shade. Before compiling, resolveLines()
// puts these hidden nodes in for it:
//
//   litlines    draws the lines of that Render Lines once more, sorted by depth, in the light of that Shade: its lamps,
//               its gloss and rough, or those of a Surface in between. It gives the light (not yet turned back for the
//               screen, that is up to the "tone" of the Shade) and how far the nearest line is.
//   lineshadow  with "point shadows" on the Shade: the lines as the first Light sees them. A first pass keeps how far the
//               nearest one is, a second one adds up how much hair there is within four distances behind that (a deep
//               opacity map). So light fades on its way in, instead of stopping at the first hair.
//
// The shine is that of a fibre (Kajiya and Kay, with the two lobes of Marschner): a white one that shifts to the root, a
// wider one in the colour of the thread that shifts to the tip, and light that comes through when the lamp is behind it.

import { ACROSS, linesNode, lengths, manyOf, piece, sorted, spotOf } from './lines.js';
import { VIEW_PARTS, lightOf, linear, surfaceOut } from './shade.js';
import { LINE_MAP, combOf } from './pointshadow.js';
import { PORT } from './types.js';

const LIGHTS = 8, LAMP_PARTS = ['a', 'b', 'c'];
const MID = 'U.grid * 0.5';
const ROWS = VIEW_PARTS.slice(1);

// The numbers of the Render Lines itself: this node is another one with the sliders of that one ("like" in compile.js).
const SAME = Object.fromEntries(Object.entries(linesNode.params).filter(([k]) => k !== 'blend'));
const hidden = { hidden: true, group: 'Utility', counts: 'points' };

// How much of a lamp a place of a thread sees past the shapes of the world (the "world" of the Shade): the nearest the ray
// to the lamp passes one, against how wide the lamp is there, as the shadow on a surface (rays.js). A thread is lit at
// its points, so this walk is done once per point of a line, not per pixel.
const shadowOf = (c) => c.fn('threadShadow', 'f32', () => `  let many: i32 = clamp(i32(U.shadow) / 2, 12, 48);
  var t: f32 = 1.0;
  var open: f32 = 1.0;
  for (var k: i32 = 0; k < many; k++) {
    if (t >= far || open <= -1.0) { break; }
    let gap: f32 = ${c.vol('world')}(o + d * t).x;
    open = min(open, gap / (wide * t + 0.5));
    t = t + clamp(abs(gap), 0.5, 0.1 * far);
  }
  open = max(open, -1.0);
  return 0.25 * (1.0 + open) * (1.0 + open) * (2.0 - open);`, ', o: vec3f, d: vec3f, far: f32, wide: f32');

// "shadow at: every strand" of the Render Lines: the shadow of the world on the lines worked out once for each point of the
// strands, in a grid of its own ("w", one lamp in each of x, y, z and w), and read by every line drawn round it. The point
// of a strand is where its lines lie about: the shadow of a shape is about as wide as a strand.
const STRAND_ROWS = 4096; // (2 million points of strands at most)
const strandShadow = (c) => c.wired('world') && !c.wired('still') && manyOf(c) > 1 && c.choice('shadowAt') === 'every strand' && c.most('points') <= ACROSS * STRAND_ROWS;
const STRANDS_LIT = 4;
function preShadow(c) {
  const pts = c.pts('points'), cam = c.wired('row0');
  let t = `  let i: i32 = c.y * ${ACROSS} + c.x;
  var pre: vec4f = vec4f(1.0);
  if (f32(i) + 0.5 > ${c.u('n')}) { return pre; }
  let q: Point = ${pts}(u32(i));
  let at: vec3f = ${spotOf(c)}(vec2f(0.0), q.pos);
${cam ? ROWS.map((k) => `  let ${k}: vec4f = ${c.in(k, MID)};\n`).join('') : ''}  let off: vec3f = at${cam ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
  let among: vec3f = ${cam ? 'row0.xyz * off.x + row1.xyz * off.y + row2.xyz * off.z' : 'off'} + vec3f(U.grid * 0.5, 0.0);
`;
  for (let k = 0; k < STRANDS_LIT && c.wired(`lamp${k}a`); k++) {
    t += `  {
    let la: vec4f = ${c.in(`lamp${k}a`, MID)};
    let lc: vec4f = ${c.in(`lamp${k}c`, MID)};
    if (lc.y > 0.5) {
      var to: vec3f = la.xyz - among;
      var far: f32 = length(to);
      if (la.w > 0.5) { to = vec3f(cos(lc.z) * cos(lc.w), sin(lc.z) * cos(lc.w), sin(lc.w)); far = 4.0 * U.grid.y; }
      pre.${'xyzw'[k]} = ${shadowOf(c)}(vec2f(0.0), among, normalize(to), far, 0.02 + 0.5 * max(lc.x, 0.0));
    }
  }
`;
  }
  return `${t}  return pre;`;
}

// The colour of a line at a place, lit. spot, run, tint and s: see piece() in lines.js.
function lit(c) {
  c.lib('lights'); c.lib('shading');
  if (linear(c)) c.lib('linear');
  const cam = c.wired('row0'), here = '(s.pos.xy * ext)', walls = c.wired('world') && !c.wired('still');
  const strand = walls && strandShadow(c);
  if (strand) c.read(c.grid + '_w');
  const shine = c.fn('fibre', 'vec3f', () => {
    let t = `${cam ? ROWS.map((k) => `  let ${k}: vec4f = ${c.in(k, MID)};\n`).join('') : ''}  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
  let vt: f32 = clamp(dot(run, see), -1.0, 1.0);
  let vp: vec3f = see - run * vt;
  let wide: f32 = max(look.y, 0.05) * 0.4;
${walls ? `  // Where the thread is among the shapes of the world, for their shadows on it.
  let off: vec3f = at${cam ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
  let among: vec3f = ${cam ? 'row0.xyz * off.x + row1.xyz * off.y + row2.xyz * off.z' : 'off'} + vec3f(U.grid * 0.5, 0.0);
  let much: f32 = clamp(${c.in('shadowed', MID)}.x, 0.0, 1.0);
` : ''}`;
    let k = 0;
    for (; k < LIGHTS && c.wired(`lamp${k}a`); k++) {
      const [a, b, cc] = LAMP_PARTS.map((s) => c.in(`lamp${k}${s}`, MID));
      const turned = cam && !c.wired('still'); // (the light of the Shade itself stays with the viewer)
      const world = `vec4f(la${k}.xy - U.grid * 0.5, la${k}.z, 1.0)`;
      t += `  let la${k}: vec4f = ${a};
  ${k === 0 && c.wired('comb0n') ? 'var' : 'let'} lb${k}: vec4f = ${linear(c) ? `lampLit(${b})` : b};
  let lc${k}: vec4f = ${cc};
  var l${k}: vec4f = lampAt(vec4f(${turned ? `inView(row0, row1, row2, ${world})` : `${world}.xyz`}, la${k}.w), lb${k}, lc${k}, at);
${turned ? `  if (la${k}.w > 0.5) { l${k} = vec4f(inView(row0, row1, row2, vec4f(l${k}.xyz, 0.0)), l${k}.w); }\n` : ''}${k === 0 && c.wired('comb0n') ? `  let lift: vec3f = at${cam ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
  let free: vec3f = ${cam ? 'row0.xyz * lift.x + row1.xyz * lift.y + row2.xyz * lift.z' : 'lift'};
  // What comes through hair takes on its colour: the lighter the hair, the deeper light gets.
  let gets: vec3f = pow(vec3f(mix(1.0, ${combOf(c, 0, [a, b, cc], `${c.in('room', MID)}.x`)}(vec2f(0.0), free), clamp(${c.in('dark', MID)}.x, 0.0, 1.0))), vec3f(1.0) - 0.6 * clamp(alb, vec3f(0.0), vec3f(1.0)));
  lb0 = vec4f(lb0.rgb * gets, lb0.w);
` : ''}${walls ? `  if (lc${k}.y > 0.5 && much > 0.0) {
    var to${k}: vec3f = la${k}.xyz - among;
    var far${k}: f32 = length(to${k});
    if (la${k}.w > 0.5) { to${k} = vec3f(cos(lc${k}.z) * cos(lc${k}.w), sin(lc${k}.z) * cos(lc${k}.w), sin(lc${k}.w)); far${k} = 4.0 * U.grid.y; }
    l${k} = vec4f(l${k}.xyz, l${k}.w * mix(1.0, ${strand && k < STRANDS_LIT ? `pre.${'xyzw'[k]}` : `${shadowOf(c)}(p, among, normalize(to${k}), far${k}, 0.02 + 0.5 * max(lc${k}.x, 0.0))`}, much));
  }
` : ''}  {
    let lt: f32 = clamp(dot(run, l${k}.xyz), -1.0, 1.0);
    let lp: vec3f = l${k}.xyz - run * lt;
    let round: f32 = dot(lp, vp) / max(length(lp) * length(vp), 0.0001);
    let tilt: f32 = asin(lt) + asin(vt); // 0 where the lamp mirrors in the thread
    let one: f32 = (tilt - 0.08) / wide;
    let two: f32 = (tilt + 0.14) / (2.0 * wide);
    let front: f32 = sqrt(0.5 + 0.5 * round);
    let back: f32 = max(-round, 0.0);
    lit = lit + lb${k}.rgb * (l${k}.w * sqrt(max(1.0 - lt * lt, 0.0)) * (0.35 + 0.65 * front));
    shine = shine + lb${k}.rgb * l${k}.w * (vec3f(exp(-0.5 * one * one) * front) + alb * (1.5 * exp(-0.5 * two * two) * front));
    lit = lit + lb${k}.rgb * (l${k}.w * look.z * 2.0 * back * back * back * exp(-0.5 * tilt * tilt / (4.0 * wide * wide)));
  }
`;
    }
    return `${t}  let air: vec4f = ${c.in('air', MID)};
  return alb * (lit * air.w + air.rgb) + shine * look.x;`;
  }, `, at: vec3f, run: vec3f, see: vec3f, alb: vec3f, look: vec4f${strand ? ', pre: vec4f' : ''}`);
  return `${strand ? '  var wi: i32 = k; // (the point of the strand this corner is at)\n  if (last) { wi = kb; }\n' : ''}  let lens: vec4f = ${c.wired('lens') ? c.in('lens', MID) : 'vec4f(2.0 * U.grid.y, 1.0, 0.0, 0.0)'};
  let see: vec3f = normalize(vec3f(spot.xy * -lens.z, max(lens.x - spot.z, 0.01 * lens.x)));
  s.col = vec4f(${shine}(vec2f(0.0), spot, run, see, ${lightOf(c, 'max(s.col.rgb, vec3f(0.0))')}, ${c.in('look', here)}${strand ? `, ${c.grid}_wRaw(vec2i(wi % ${ACROSS}, wi / ${ACROSS}))` : ''}), s.col.a);`;
}

const INPUTS = ['look', 'air', 'dark', 'shadowed', 'room', 'comb0n', 'comb0d', 'still', ...VIEW_PARTS, ...Array.from({ length: LIGHTS }, (_, k) => LAMP_PARTS.map((s) => `lamp${k}${s}`)).flat()].map((name) => ({ name }));
export const litLines = {
  ...hidden, title: 'Lit Lines', help: 'The lines of a Render Lines in the light of a Shade.',
  in: [{ name: 'points', type: 'points' }, { name: 'world', type: 'volume' }, ...INPUTS], types: { out: 'color', depth: { type: 'mono', label: 'depth' } },
  params: { ...SAME, tone: { v: 'off', choice: ['off', 'film', 'true', 'open'] } },
  reads: linesNode.reads,
  hold: {
    prec: 'f16', scale: linesNode.hold.scale,
    steps: (c) => [...lengths(c), ...(strandShadow(c) ? [{ to: 'w', prec: 'f16', size: [ACROSS, Math.max(1, Math.ceil(c.most('points') / ACROSS))], body: preShadow }] : []), sorted(c, (k) => piece(k, lit)),
      { to: 's', prec: 'f32', count: 'points', per: manyOf(c), blend: () => 'nearest', splat: (k) => piece(k, 'far'), frag: () => '  if (col.a <= 0.004) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return vec4f(0.0, 0.0, col.x * U.cell, 1.0);' }],
  },
  out: { out: (c) => `  return ${c.grid}At(p);`, depth: (c) => surfaceOut.depth(c) },
};

// The lines from the lamp. Two rows of "strands" would cost as much again, so here one line stands for all of them: as wide
// as they lie apart, and as dense.
const SHADE_LINE = (c) => {
  c.lib('lights'); c.lib('seenbylamp');
  const pts = c.pts('points'), line = c.named('id') || c.named('path'), along = c.named('id') ? c.named('u') : c.named('along'), many = manyOf(c);
  const map = (q) => `seenByLamp(${['la', 'lb', 'lc'].map((k) => c.in(k, MID)).join(', ')}, room, vec3f(${q}.pos.xy - U.grid * 0.5, ${q}.pos.z))`;
  return `  var s: Splat;
  s.pos = vec4f(0.0);
  s.col = vec4f(0.0);
  s.fw = 1.0;
  s.more = vec4f(0.0);
  let kb: i32 = i32(i) + 1;
  if (kb >= i32(${c.u('n')} + 0.5)) { return s; }
  let a: Point = ${pts}(i);
  if (a.size <= 0.0) { return s; }
  let b: Point = ${pts}(u32(kb));
  if (b.size <= 0.0${line ? ` || abs(a.${line} - b.${line}) > 0.5` : ''}) { return s; }
  let room: f32 = ${c.in('room', MID)}.x;
  let ma: vec4f = ${map('a')};
  let mb: vec4f = ${map('b')};
  if (max(max(abs(ma.x), abs(ma.y)), max(abs(mb.x), abs(mb.y))) > 1.2) { return s; }
  let last: bool = corner.x > 0.0;
  let m: vec4f = select(ma, mb, last);
  let d: vec2f = mb.xy - ma.xy;
  let way: vec2f = d / max(length(d), 0.0000001);
  let t: f32 = ${along ? `clamp(select(a.${along}, b.${along}, last), 0.0, 1.0)` : 'f32(i) / max(' + c.u('n') + ' - 1.0, 1.0)'};
  let thick: f32 = select(a.size, b.size, last) * ${c.u('width')} * mix(${c.u('start')}, ${c.u('end')}, t) * m.w;
  // (never smaller than a cell and a half of the map; then it lets as much more light through)
  let r: f32 = max(thick${many > 1 ? ` + 0.6 * ${c.u('spread')} * max(1.0 - ${c.u('clump')} * t, 0.0) * m.w` : ''}, 1.5 / ${LINE_MAP}.0);
  let at: vec2f = m.xy + vec2f(-way.y, way.x) * (corner.y * r) + way * (corner.x * 0.5 / ${LINE_MAP}.0);
  s.pos = vec4f(at * 0.5 + 0.5, 1.0, m.z / (m.z + U.grid.y));
  s.more = vec4f((at * 0.5 + 0.5) * ${LINE_MAP}.0, m.z, clamp(select(a.col.a, b.col.a, last), 0.0, 1.0) * thick * ${many}.0 / r);
  return s;`;
};
export const lineShadow = {
  ...hidden, title: 'Line Shadow', help: 'The lines as the lamp sees them.',
  in: [{ name: 'points', type: 'points' }, { name: 'room' }, { name: 'la' }, { name: 'lb' }, { name: 'lc' }], types: { out: 'value', deep: 'value' },
  params: SAME, reads: linesNode.reads,
  hold: {
    prec: 'f32', scale: () => 1,
    steps: () => [
      { to: '', size: [LINE_MAP, LINE_MAP], count: 'points', blend: () => 'nearest', more: 4, splat: SHADE_LINE, frag: () => '  if (more.w <= 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return vec4f(more.z, 0.0, 0.0, 1.0);' },
      { to: 'd', prec: 'f16', size: [LINE_MAP, LINE_MAP], count: 'points', blend: () => 'add', more: 4, splat: SHADE_LINE, frag: (c) => { c.read(c.grid); return `  let near: f32 = ${c.grid}Raw(clamp(vec2i(floor(more.xy)), vec2i(0), vec2i(${LINE_MAP - 1}))).x;
  let x: f32 = (more.z - near) / (0.006 * U.grid.y);
  return vec4f(select(0.0, 1.0, x < 1.0), select(0.0, 1.0, x < 4.0), select(0.0, 1.0, x < 12.0), 1.0) * more.w;`; } },
    ],
  },
  out: { out: (c) => `  return ${c.grid}Raw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${LINE_MAP - 1})));`,
    deep: (c) => { c.read(c.grid + '_d'); return `  return ${c.grid}_dRaw(clamp(vec2i(floor(p)), vec2i(0), vec2i(${LINE_MAP - 1})));`; } },
};

// Every Shade with lines on a "surface" wire (surfacerig.js has marked them as s0lines ... s3lines): the two nodes above.
// After the cameras (the points of a Render Lines are turned by then) and the lamps (which are plain wires by now).
export function resolveLines(graph) {
  const marks = (graph?.wires || []).filter((w) => /^s\dlines$/.test(w.to[1]));
  if (!marks.length) return graph;
  const nodes = { ...graph.nodes };
  let wires = graph.wires.filter((w) => !marks.includes(w));
  const into = (id, input) => graph.wires.find((w) => w.to[0] === id && w.to[1] === input)?.from;
  const speaks = (id) => nodes[id].params?.pointShadows !== undefined || !!nodes[id].keys?.pointShadows?.length || !!into(id, PORT + 'pointShadows');
  for (const { from: [rl], to: [id, port] } of marks) {
    const k = port[1], by = `${id}_hair${k}`, points = into(rl, 'points');
    wires = wires.filter((w) => !(w.to[0] === id && [`s${k}color`, `s${k}look`, `s${k}thru`, `s${k}metal`].includes(w.to[1])));
    if (!points) continue;
    const { keys: _, ...drawn } = nodes[rl];
    // Wires into sliders of the Render Lines count here too.
    const same = (to) => wires.filter((w) => w.to[0] === rl && w.to[1].startsWith(PORT)).map((w) => ({ ...w, to: [to, w.to[1]] }));
    nodes[by] = { ...drawn, type: 'litlines', like: rl, owner: id, params: { ...drawn.params, tone: nodes[id].params?.tone || 'off' } };
    const own = !into(id, 'lamp0a');
    const more = [{ from: points, to: [by, 'points'] }, ...same(by), { from: into(id, `s${k}look`) || [id, 'fibre'], to: [by, 'look'] }, { from: [id, 'air'], to: [by, 'air'] },
      ...VIEW_PARTS.filter((p) => into(id, p)).map((p) => ({ from: into(id, p), to: [by, p] })),
      ...(own ? [...LAMP_PARTS.map((s) => ({ from: [id, 'own' + s], to: [by, 'lamp0' + s] })), { from: [id, 'air'], to: [by, 'still'] }]
        : graph.wires.filter((w) => w.to[0] === id && /^lamp\d+[abc]$/.test(w.to[1])).map((w) => ({ ...w, to: [by, w.to[1]] }))),
      // The shapes in "world" of the Shade throw their shadow on the threads too.
      ...(!own && into(id, 'world') ? [{ from: into(id, 'world'), to: [by, 'world'] }, { from: [id, 'shadowed'], to: [by, 'shadowed'] }] : [])];
    if (!own && speaks(id)) {
      const map = `${id}_comb${k}`, turned = nodes[points[0]]?.type === 'camera' && !nodes[points[0]].bypass;
      const free = turned ? into(points[0], 'points') : points;
      if (free) {
        nodes[map] = { ...drawn, type: 'lineshadow', like: rl, owner: id };
        more.push({ from: free, to: [map, 'points'] }, ...same(map), { from: [id, 'room'], to: [map, 'room'] }, ...LAMP_PARTS.map((s) => ({ from: into(id, `lamp0${s}`), to: [map, `l${s}`] })),
          // For the lines themselves, and for what else stands in the light of this Shade.
          ...[[by, 'comb0'], [id, `comb${k}`]].flatMap(([to, name]) => [{ from: [map, 'out'], to: [to, name + 'n'] }, { from: [map, 'deep'], to: [to, name + 'd'] }]),
          { from: [id, 'room'], to: [by, 'room'] }, { from: [id, 'dark'], to: [by, 'dark'] });
      }
    }
    wires = [...wires, ...more, { from: [by, 'out'], to: [id, `s${k}lit`] }, { from: [by, 'depth'], to: [id, `s${k}depth`] }];
  }
  return { ...graph, nodes, wires };
}
