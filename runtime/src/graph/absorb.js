// bbops live — Absorb: points take up what lies under them in a field, and the field is emptied there.
//
// Two outputs from the same points and the same field, so what the points take and what the field loses agree:
//   out    the points, each with what it took: a larger size (water that a drop takes up makes the drop heavier) or a
//          number of its own that counts it
//   field  the field with a hole under every point, as large as the place that point took from
//
// A point takes the mean of the field over a disc of "reach" times its size. On "size" that is water in pixels of height,
// and the point is a drop: a dome "ratio" times as wide as it is high (8 for water on glass, as Peaks to Points makes
// them). Its water is its volume, so the radius grows with the cube root of what it takes: two drops of the same size
// make one that is a quarter larger, not twice as large. A point that was just born ("start" on "empty") holds nothing
// yet: its size is only the place it takes from, and it becomes what it found there.
//
// The field side draws every point as a disc into a grid of its own (the largest cover stays where discs overlap, so
// the order of the points does not count), and the field is multiplied by what is left: all of its channels.

export const absorbNode = {
  topics: ['Particles'], after: ['fuse', 'pointcode', 'pointsend'],
  added: '2026-12-28', rule: 'verb',
  icon: '<path d="M3 15c3 0 4-2 9-2s6 2 9 2"/><circle cx="12" cy="8" r="3"/><path d="M12 11v3"/>',
  group: 'Points', title: 'Absorb', mask: false,
  also: ['Take up', 'Soak up', 'Collect', 'Gather', 'Pick up', 'Eat', 'Consume', 'Sponge', 'Drop takes water', 'Erase under points', 'Field to points', 'Sample and clear'],
  help: 'Lets every point take up what lies under it in a field, and empties the field there. "out" is the points with what they took, "field" the field with a hole under every point. ' +
    'On "size" the field is water (in pixels of height) and a point is a drop: what it takes makes it larger, as a volume, so a drop that runs through water grows and one that takes up a smaller drop grows a little. On "number" what it took is added to a number of its own. ' +
    'Between Points Begin and Points End it keeps taking, every step: rain on glass that runs into drops, a creature that grazes a field, a brush that soaks up paint. Put the field into a Block End through "field" so the field remembers what was taken.',
  uses: ['drops on a window that take up the water they run through', 'creatures that eat a field of food and leave a trail of what they ate'],
  in: [{ name: 'points', type: 'points', help: 'the points that take up' },
    { name: 'field', help: 'what they take from: its first channel is what a point takes; "field" comes out with all of its channels emptied under the points' }],
  types: { out: 'points', field: { from: 'field' } },
  params: {
    into: { v: 'size', fixed: true, choice: ['size', 'number'], help: '"size": what a point takes makes it larger, as a drop that takes up water. "number": it is added to a number of the point ("name")' },
    reach: { v: 1, min: 0, max: 10, soft: [0, 3], help: 'how far around a point it takes from, as so many times its size' },
    amount: { v: 1, min: 0, max: 1, help: 'the part of what lies under it that a point takes in a step: 1 takes it all, so the field is empty there' },
    ratio: { show: { into: ['size'] }, v: 8, min: 0.5, max: 200, soft: [2, 40], help: 'for "size": how many times as wide as it is high a point is: 8 for a drop of water on glass. A higher number makes what it takes count for more' },
    start: { show: { into: ['size'] }, v: 'empty', choice: ['empty', 'its size'], help: 'for "size": what a point that was just born holds. "empty": its size only says where it takes from, and it becomes as large as what it found there (a drop that a Peaks to Points found). "its size": it holds as much as its size says already' },
    name: { show: { into: ['number'] }, v: 'taken', code: true, line: true, help: 'for "number": the name of the number that counts what the point took (a, b, c or d: that number itself)' },
    grid: { v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine the holes in the field are: "fine" is twice as fine as the grid of the canvas' },
  },
  names: (get) => (get('into') === 'number' ? [get('name')] : []),
  reads: (get) => (get('into') === 'number' ? [get('name')] : []),
  hold: {
    prec: 'f16', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: [{
      to: '', count: 'points',
      blend: () => 'max',
      splat: (c) => `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${c.scale};
  let ext: vec2f = ceil(U.grid / cellsz) * cellsz;
  let r: f32 = max(q.size * ${c.u('reach')}, 0.5 * cellsz);
  var s: Splat;
  s.pos = vec4f((q.pos.xy + corner * r) / ext, select(0.0, 1.0, q.size > 0.0 && q.life >= 0.0 && ${c.u('reach')} > 0.0), 0.5);
  s.col = vec4f(1.0);
  return s;`,
      frag: () => `  let k: f32 = 1.0 - smoothstep(0.85, 1.0, length(uv));
  return col * k;`,
    }],
  },
  out: {
    out: (c) => {
      const f = (q) => `${c.in('field', q)}.x`, size = c.choice('into') === 'size';
      return `  var q: Point = ${c.pts('points')}(i);
  if (q.size <= 0.0 || q.life < 0.0) { return q; }
  let far: f32 = q.size * ${c.u('reach')} * 0.55;
  let mean: f32 = max((${f('q.pos.xy')} + ${f('q.pos.xy + vec2f(far, 0.0)')} + ${f('q.pos.xy - vec2f(far, 0.0)')} + ${f('q.pos.xy + vec2f(0.0, far)')} + ${f('q.pos.xy - vec2f(0.0, far)')}) * 0.2, 0.0) * clamp(${c.u('amount')}, 0.0, 1.0);
${size ? `  // A dome of radius r and height r / ratio holds pi / 2 r^3 / ratio; a disc of radius R with "mean" on it, pi R^2 mean.
  let had: f32 = ${c.choice('start') === 'empty' ? 'select(q.size, 0.0, q.age <= 0.0)' : 'q.size'} * U.cell;
  let R: f32 = q.size * ${c.u('reach')} * U.cell;
  q.size = pow(had * had * had + 2.0 * mean * R * R * max(${c.u('ratio')}, 0.5), 1.0 / 3.0) / U.cell;` : `  q.${c.slot(c.choice('name'))} = ${c.own(c.choice('name'))} + mean;`}
  return q;`;
    },
    field: (c) => `  return ${c.in('field')} * (1.0 - clamp(${c.u('amount')}, 0.0, 1.0) * ${c.grid}At(p).x);`,
  },
};
