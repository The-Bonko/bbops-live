// bbops live — Standing Wave: the figure of a plate that rings.
//
// Sand on a plate that sounds gathers where the plate stands still. A round plate rings in shapes made of a number of
// petals around the middle and a number of rings (the Bessel function of that order, times a cosine around); a square
// one in products of cosines. Several at once add up, and so do their figures: with a wire into "notes" every one of
// the twelve notes has a figure of its own and a chord is their sum.
//
// No memory. Three small steps, whatever the canvas: a table of the Bessel functions, how loud each note is, and the
// plate itself in PLATE cells each way (its height and its slope), which the outputs read smoothly.

const PLATE = 512, ORDERS = 33, WIDE = 512, PER = 8; // the table: x from 0 to 64 in steps of 1/8, orders 0 to 32
const INSIDE = (c) => `  let wide: f32 = max(${c.u('size')}, 0.01) * 0.005 * U.grid.y;
  let v: vec2f = (p - vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid) / wide;
`;

export const standingWave = {
  group: 'Generate', title: 'Standing Wave', also: ['Chladni', 'Cymatics', 'Vibrating plate', 'Resonance', 'Sand figure', 'Bessel', 'Plate', 'Drum skin', 'Mode', 'Interference'],
  help: 'The figure of a plate that rings: "petals" around the middle and "rings" from the middle out. "out" is its height (0.5 is where it stands still), "lines" the still lines, where sand would gather, "distance" how far the nearest one is in pixels, ' +
    '"pull" the way to it, for a Point Force, and "mask" the plate itself. Wire "out" of a Notes into "notes" and every note adds a figure of its own, so each chord has its own drawing; while nothing sounds it is the figure of the sliders. "petals" and "rings" may lie between two whole numbers, so one figure flows into the next.',
  uses: ['sand or particles that gather in a figure', 'a relief of ripples for light, water or letters'],
  in: [{ name: 'notes', type: 'mono', help: 'the "out" of a Notes, or any picture: twelve columns, one for each note, and how bright a column is says how much of its figure there is. Nothing wired, or all dark: the figure of the sliders' }],
  types: { out: 'mono', lines: 'mono', distance: { type: 'mono', label: 'distance' }, pull: 'vector', mask: 'mono' },
  params: {
    shape: { v: 'round', choice: ['round', 'square'], help: 'the plate' },
    petals: { v: 6, min: 0, max: 16, soft: [0, 12], help: 'how often the figure comes back around the middle; on a square plate how many waves go one way' },
    rings: { v: 3, min: 0, max: 14, soft: [0, 8], help: 'how many still rings lie between the middle and the edge; on a square plate how many waves go the other way' },
    rich: { wakes: true, late: true, v: 0, min: 0, max: 1, help: 'adds three finer figures to that of the sliders, so it becomes an ornament: rings, beads and petals inside petals. 0 is the one figure' },
    turn: { v: 0, min: -3600, max: 3600, soft: [-180, 180], help: 'turns the figure on its plate, in degrees' },
    x: { v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle, in % of the canvas width' },
    y: { v: 50, min: -100, max: 200, soft: [0, 100], help: 'the middle, in % of the canvas height' },
    size: { v: 90, min: 1, max: 400, soft: [10, 200], help: 'how wide the plate is, in % of the canvas height' },
    width: { v: 6, min: 0.5, max: 200, soft: [1, 40], px: true, help: 'for "lines": how wide they are, in pixels' },
  },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: [
      { to: 'b', size: [WIDE, ORDERS], body: () => `  // The mean of cos(n a - x sin a) over a circle is the Bessel function of order n at x.
  let n: f32 = f32(c.y);
  let x: f32 = f32(c.x) / ${PER}.0;
  var sum: f32 = 0.0;
  for (var j: i32 = 0; j < 100; j++) {
    let a: f32 = (f32(j) + 0.5) * 0.0628318531;
    sum = sum + cos(n * a - x * sin(a));
  }
  return vec4f(sum / 100.0);` },
      { to: 'n', size: [12, 1], body: (c) => (c.wired('notes') ? `  return vec4f(max(${c.in('notes', 'vec2f((f32(c.x) + 0.5) / 12.0 * U.grid.x, 0.5 * U.grid.y)')}.x, 0.0));` : '  return vec4f(select(0.0, 1.0, c.x == 0));') },
      { to: '', size: [PLATE, PLATE], body: (c) => { c.read(c.grid + '_b'); c.read(c.grid + '_n'); const round = c.choice('shape') === 'round', chord = c.wired('notes'), rich = c.has('rich'); return `  let q: vec2f = ((vec2f(c) + 0.5) / ${PLATE}.0 * 2.0 - 1.0) * 1.06;
  let e: f32 = 2.12 / ${PLATE}.0;
  let turn: f32 = radians(${c.u('turn')});
  let petals: f32 = clamp(${c.u('petals')}, 0.0, 16.0);
  let rings: f32 = max(${c.u('rings')}, 0.0);
  var at: vec4f = vec4f(0.0); // the height here, a cell to the right and a cell down
  var all: f32 = 0.0;
${chord ? `  var most: f32 = 0.0; // the loudest note: below a third of full the figure of the sliders comes back
  for (var k: i32 = 0; k < 12; k++) { most = max(most, ${c.grid}_nRaw(vec2i(k, 0)).x); }
` : ''}  for (var k: i32 = 0; k < ${(chord ? 13 : 1) + (rich ? 3 : 0)}; k++) {
    ${chord ? `var w: f32 = 1.0 - smoothstep(0.0, 0.3, most);
    if (k < 12) { w = ${c.grid}_nRaw(vec2i(k, 0)).x; }` : `${rich ? 'var' : 'let'} w: f32 = 1.0;`}${rich ? `
    // The finer ones: how many times the petals, how much closer the rings, and how loud.
    let fine: i32 = k - ${chord ? 13 : 1};
    if (fine >= 0) { w = w * clamp(${c.u('rich')}, 0.0, 1.0) * select(select(0.45, 0.75, fine == 1), 0.7, fine == 0); }` : ''}
    if (w < 0.01) { continue; }
    all = all + w * w;
${chord ? `    // A note takes the petals once, twice or not at all, and a little more of the rings the higher it is.
    let m: i32 = k - (k / 4) * 4;
    let times: f32 = select(select(1.0, 0.0, m == 0 && k < 12), 2.0, m == 2);
    let own: f32 = select(f32(k) * 0.23, 0.0, k == 12);` : `    let times: f32 = 1.0;
    let own: f32 = 0.0;`}${rich ? `
    let closer: f32 = select(1.0, select(select(2.16, 1.79, fine == 1), 1.37, fine == 0), fine >= 0);` : ''}
    for (var s: i32 = 0; s < 3; s++) {
      let v: vec2f = q + vec2f(select(0.0, e, s == 1), select(0.0, e, s == 2));
      var h: f32 = 0.0;
${round ? `      // (between two numbers of petals: some of both)
      let r: f32 = length(v);
      let a: f32 = atan2(v.y, v.x) - turn;
      let n: f32 = petals * ${rich ? 'select(times, select(select(1.0, 2.0, fine == 1), 0.0, fine == 0), fine >= 0)' : 'times'};
      let lo: f32 = floor(n);
      let f: f32 = n - lo;
      for (var o: i32 = 0; o < 2; o++) {
        let part: f32 = select(1.0 - f, f, o == 1);
        if (part < 0.001) { continue; }
        let order: f32 = lo + f32(o);
        let x: f32 = 3.14159265 * (rings + own + 0.5 * ${rich ? 'select(order, petals, fine >= 0)' : 'order'} + 0.1)${rich ? ' * closer' : ''} * r * ${PER}.0;
        let i: i32 = min(i32(x), ${WIDE - 2});
        let t: f32 = clamp(x - f32(i), 0.0, 1.0);
        let j: f32 = mix(${c.grid}_bRaw(vec2i(i, i32(order))).x, ${c.grid}_bRaw(vec2i(i + 1, i32(order))).x, t);
        h = h + part * j * sqrt(1.0 + x / ${PER}.0) * cos(order * a);
      }` : `      // (from the middle, so the figure is the same on all four sides)
      let u: vec2f = 1.57079633 * (vec2f(v.x * cos(turn) + v.y * sin(turn), v.y * cos(turn) - v.x * sin(turn)));
      let one: f32 = petals * times;
      let two: f32 = ${rich ? '(rings + own) * closer' : 'rings + own'};
      h = 0.5 * (cos(one * u.x) * cos(two * u.y) + cos(two * u.x) * cos(one * u.y));`}
      if (s == 0) { at.x = at.x + w * h; }
      if (s == 1) { at.y = at.y + w * h; }
      if (s == 2) { at.z = at.z + w * h; }
    }
  }
  if (all <= 0.0) { return vec4f(0.0); }
  let loud: f32 = 1.0 / sqrt(all);
  return vec4f(at.x, (at.y - at.x) / e, (at.z - at.x) / e, all) * vec4f(loud, loud, loud, 1.0);`; } },
    ],
  },
  out: {
    out: (c) => `${INSIDE(c)}  if (${edge(c)} > 1.0) { return vec4f(0.5); }
  let h: f32 = ${plate(c)}(p, v).x;
  return vec4f(0.5 + 0.5 * h / sqrt(1.0 + h * h)); // (never past 0 or 1, however many notes add up)`,
    lines: (c) => `${INSIDE(c)}  if (${edge(c)} > 1.0) { return vec4f(0.0); }
  let g: vec4f = ${plate(c)}(p, v);
  if (g.w <= 0.0001) { return vec4f(0.0); }
  let d: f32 = ${near('g')} * wide * U.cell;
  let w: f32 = max(0.5 * ${c.u('width')}, 0.25);
  return vec4f(1.0 - smoothstep(w - min(w, 1.0), w + 1.0, abs(d)));`,
    distance: (c) => `${INSIDE(c)}  let g: vec4f = ${plate(c)}(p, v);
  if (${edge(c)} > 1.0 || g.w <= 0.0001) { return vec4f(1000.0); }
  return vec4f(abs(${near('g')}) * wide * U.cell);`,
    // Full speed from far, slower within a fiftieth of the plate, still on the line.
    pull: (c) => `${INSIDE(c)}  let g: vec4f = ${plate(c)}(p, v);
  if (${edge(c)} > 1.0 || g.w <= 0.0001) { return vec4f(0.0); }
  let way: vec2f = g.yz / max(length(g.yz), 0.0001);
  return vec4f(way * -clamp(${near('g')} * 50.0, -1.0, 1.0), 0.0, 1.0);`,
    mask: (c) => `${INSIDE(c)}  return vec4f(1.0 - smoothstep(-0.5, 0.5, (${edge(c)} - 1.0) * wide));`,
  },
};
const edge = (c) => (c.choice('shape') === 'round' ? 'length(v)' : 'max(abs(v.x), abs(v.y))');
// How far a line is: the height against how steep it is here (and never "far" where it is only flat), in half plates.
const near = (g) => `(${g}.x / sqrt(dot(${g}.yz, ${g}.yz) + 2.5))`;
// The plate at v (from -1 to 1), between its cells.
const plate = (c) => c.fn('plate', 'vec4f', () => `  let s: vec2f = clamp((v / 1.06 * 0.5 + 0.5) * ${PLATE}.0 - 0.5, vec2f(0.0), vec2f(${PLATE - 1}.0));
  let i: vec2i = vec2i(floor(s));
  let t: vec2f = s - floor(s);
  let last: vec2i = vec2i(${PLATE - 1});
  let a: vec4f = mix(${c.grid}Raw(i), ${c.grid}Raw(min(i + vec2i(1, 0), last)), t.x);
  let b: vec4f = mix(${c.grid}Raw(min(i + vec2i(0, 1), last)), ${c.grid}Raw(min(i + vec2i(1, 1), last)), t.x);
  return mix(a, b, t.y);`, ', v: vec2f');
