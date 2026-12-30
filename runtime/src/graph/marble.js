// bbops live — marbling: colour on a liquid that moves without mixing, as ink floats on water.
//
// Three nodes for inside a Block (Begin, these, End), where the colour of the last step comes in and is moved on:
// - Ink Drop: a drop falls and grows, and pushes everything around it outward. The area of every ring stays the same
//   (a point at distance d goes to sqrt(d² + r²)), so older drops become thin rings around the new one, as on a
//   marbling bath. It grows with a small overshoot and settles.
// - Ink Comb: the pointer pulls the colour along the way it moves, most on its line and less further away (the
//   classic tine of marbling, λ / (d + λ)). The push comes from a stream function, so it is free of divergence:
//   colour goes round the end of a stroke and no area is lost. "tines" pulls several lines at once: a comb.
// - Color Regions: snaps each place to the nearest pair of colours of a palette, so a mix between two colours
//   becomes the edge between them. As "memory", inside the block, it makes that edge a little steeper every step,
//   which undoes the softening of moving colour from place to place, while the edge stays where it was. As "picture",
//   after the block, it draws the edge one pixel of the screen wide.
// Moving colour (a Warp, a fluid, these) reads between cells, and every step that softens the edges a little: after a
// few hundred steps colour regions are a blur. Keeping them sharp needs to know which colours are pure; the palette
// says that.

const SIDE = '(0.01 * min(U.grid.x, U.grid.y))'; // 1% of the shorter side of the canvas, in cells
// The colours of marbling in the house: paper, vermilion, saffron, cobalt, green, ink.
const PAPER = [0.937, 0.925, 0.894], VERMILION = [1.0, 0.353, 0.212], SAFFRON = [1.0, 0.761, 0.239];
const COBALT = [0.184, 0.42, 1.0], GREEN = [0.075, 0.639, 0.42], INK = [0.086, 0.086, 0.102];
const COUNTS = ['1', '2', '3', '4', '5', '6'];

// Six colour sliders, the later ones shown only when "colours" asks for them.
function palette(defaults, from) {
  const out = {};
  defaults.forEach((v, i) => {
    const n = i + 1, more = COUNTS.slice(Math.max(n, from) - 1);
    out['colour' + n] = { v, ...(n > from ? { show: { colours: more } } : {}), help: n === 1 ? 'the first colour' : `colour ${n}` };
  });
  return out;
}
// Colour k (counted from 0, going round) of the first n colours, as an expression.
const pick = (c, n, k) => {
  let e = c.u('colour1');
  for (let i = 2; i <= n; i++) e = `select(${e}, ${c.u('colour' + i)}, ${k} == ${i - 1}.0)`;
  return n > 1 ? `(${e})` : e;
};

export const inkDropNode = {
  group: 'Filter', title: 'Ink Drop', also: ['Drop', 'Marbling', 'Marble', 'Ebru', 'Suminagashi', 'Ink', 'Paint drop', 'Ripple', 'Push out', 'Rings'],
  help: 'A drop of colour falls and grows, and pushes what is around it outward, keeping its area: an older drop becomes a thin ring around the new one, as on a marbling bath. ' +
    'It falls at every click of the pointer (a press that drags only combs), by itself every "every" seconds while nobody presses, or both. Each drop takes the next of its colours. ' +
    'Put it between a Block Begin and a Block End (type color), so what it pushed stays pushed; a Color Regions on "memory" in the same block keeps the edges sharp.',
  in: [{ name: 'source', type: 'color', help: 'the colour of the step before: the Block Begin' }],
  types: { out: 'color' },
  params: {
    falls: { v: 'both', choice: ['on a click', 'by itself', 'both'], help: 'when a drop falls: where the pointer is clicked (a press that drags combs, and drops nothing), by itself at a place by chance while nobody presses, or both' },
    size: { v: 9, min: 0.5, max: 60, help: 'how wide a drop grows: its radius in % of the shorter side of the canvas' },
    spread: { v: 0.3, min: 0, max: 1, help: 'how much the size of one drop differs from the next, by chance' },
    grow: { v: 0.7, min: 0.05, max: 10, soft: [0.1, 3], help: 'how many seconds a drop takes to grow' },
    bounce: { v: 0.35, min: 0, max: 1, help: 'how far it grows past its size before it settles back: 0 none' },
    every: { show: { falls: ['by itself', 'both'] }, v: 1.6, min: 0.1, max: 60, soft: [0.3, 10], help: 'by itself: seconds between two drops' },
    quiet: { show: { falls: ['both'] }, v: 4, min: 0, max: 60, soft: [0, 10], help: 'with both: how many seconds after the last press the drops fall by themselves again' },
    margin: { show: { falls: ['by itself', 'both'] }, v: 15, min: 0, max: 45, help: 'by itself: how far from the edge of the canvas a drop falls, in %' },
    seed: { show: { falls: ['by itself', 'both'] }, v: 0, min: 0, max: 99, step: 1, help: 'by itself: another seed, other places' },
    colours: { v: '5', choice: COUNTS.slice(0, 5), help: 'how many colours the drops take in turn' },
    ...palette([VERMILION, SAFFRON, COBALT, INK, GREEN], 1),
  },
  // Two cells. 0: how many clicks, when the last one let go, and where it was pressed (cells).
  // 1: how far this press has moved (cells), the pointer one step ago, and 1 while it was down.
  // A click is a press that let go within half a second and moved less than 1.2% of the height: a drag only combs.
  state: {
    prec: 'f32', scale: 32,
    step: (c) => `  let m: vec4f = ${c.grid}Raw(vec2i(1, 0));
  let down: bool = U.pointerDown * U.pointerOn > 0.5 && U.pressAt > -100000.0;
  if (c.x >= 1) {
    var moved: f32 = m.x;
    if (down && m.w > 0.5) { moved = moved + length(U.pointer - m.yz); }
    if (down && m.w < 0.5) { moved = 0.0; }
    return vec4f(moved, U.pointer, select(0.0, 1.0, down));
  }
  let s: vec4f = ${c.grid}Raw(vec2i(0));
  if (!down && m.w > 0.5 && m.x < 0.012 * U.grid.y && U.time - U.pressAt < 0.5) {
    return vec4f(s.x + 1.0, U.time, U.pressX, U.pressY);
  }
  return s;`,
  },
  out: { out: (c) => {
    const falls = c.choice('falls'), n = +c.choice('colours');
    // One drop: centre cc (cells), number k (from 0), its age in seconds. q is moved back to where its colour was a step ago.
    const drop = (k, cc, age) => `  {
    let k: f32 = ${k};
    let age: f32 = ${age};
    let r: f32 = max(${c.u('size')}, 0.0) * ${SIDE} * (1.0 + ${c.u('spread')} * (fract(k * 0.618034 + 0.31) * 2.0 - 1.0) * 0.6);
    let g: f32 = max(${c.u('grow')}, 0.01);
    let u1: f32 = clamp(age / g, 0.0, 1.0) - 1.0;
    let u0: f32 = clamp((age - U.dt) / g, 0.0, 1.0) - 1.0;
    if (age >= 0.0 && u0 < 0.0) {
      let b: f32 = clamp(${c.u('bounce')}, 0.0, 1.0) * 2.7;
      let e1: f32 = 1.0 + (b + 1.0) * u1 * u1 * u1 + b * u1 * u1;
      let e0: f32 = 1.0 + (b + 1.0) * u0 * u0 * u0 + b * u0 * u0;
      let grown: f32 = r * r * (e1 * e1 - e0 * e0); // the area (over pi) it took this step; less than 0 while it settles back
      let o: vec2f = q - (${cc});
      let d2: f32 = dot(o, o);
      let cover: f32 = clamp(sqrt(max(grown, 0.0)) - sqrt(d2) + 0.5, 0.0, 1.0);
      let m: f32 = k - ${n}.0 * floor(k / ${n}.0);
      col = mix(col, ${pick(c, n, 'm')}, cover);
      hit = max(hit, cover);
      q = (${cc}) + o * sqrt(max(d2 - grown, 0.0) / max(d2, 0.000001));
    }
  }
`;
    const pressed = falls !== 'by itself', alone = falls !== 'on a click';
    const idle = falls === 'both' ? ` && U.time - max(U.pressAt, U.releaseAt) > ${c.u('quiet')}` : '';
    return `  var q: vec2f = p;
  var col: vec3f = vec3f(0.0);
  var hit: f32 = 0.0;
` + (pressed ? `  let st: vec4f = ${c.grid}Raw(vec2i(0));
  if (st.x > 0.5) {
${drop('st.x - 1.0', 'st.zw', 'U.time - st.y')}  }
` : '') + (alone ? `  let every: f32 = max(${c.u('every')}, 0.05);
  let t: f32 = floor(U.time / every);
  if (U.time > 0.0${idle}) {
    let sd: f32 = ${c.u('seed')} * 7.13 + t;
    let at: vec2f = vec2f(fract(0.5 + sd * 0.7548777), fract(0.5 + sd * 0.5698403));
    let edge: f32 = clamp(${c.u('margin')}, 0.0, 49.0) * 0.01;
${drop('t + 3.0', '(vec2f(edge) + at * (1.0 - 2.0 * edge)) * U.grid', 'U.time - t * every')}  }
` : '') + `  let s: vec4f = ${c.in('source', 'q')};
  return vec4f(mix(s.rgb, col, hit), mix(s.a, 1.0, hit));`;
  } },
  uses: ['marbled ink: drops that push each other into rings', 'a click that drops colour into a picture and pushes it aside'],
};

export const inkCombNode = {
  group: 'Filter', title: 'Ink Comb', also: ['Comb', 'Tine', 'Stylus', 'Marbling', 'Marble', 'Smear', 'Drag paint', 'Push', 'Stir', 'Swirl by hand'],
  help: 'The pointer pulls colour along the way it moves, most on its own line and less further away, as a stylus pulled through ink on water. ' +
    'Nothing is lost: colour goes round the end of a stroke, so regions keep their area. "tines" pulls several parallel lines at once, a comb. ' +
    'Put it between a Block Begin and a Block End (type color), with a Color Regions on "memory", so the strokes add up and stay sharp.',
  in: [{ name: 'source', type: 'color', help: 'the colour of the step before: the Block Begin' }],
  types: { out: { from: 'source' } },
  params: {
    when: { v: 'pressed', choice: ['pressed', 'always'], help: 'pull only while the pointer is pressed, or whenever it moves' },
    strength: { v: 1, min: 0, max: 4, help: 'how far colour on the line goes along: 1 as far as the pointer moves' },
    reach: { v: 2.5, min: 0.1, max: 40, soft: [0.3, 10], help: 'how far beside the line it still pulls: half as much at this distance, in % of the shorter side of the canvas' },
    length: { v: 8, min: 1, max: 60, soft: [2, 30], help: 'how long the part of a stroke is that pulls at once, in % of the shorter side' },
    tines: { v: '1', choice: ['1', '2', '3', '5', '7', '9'], help: 'how many parallel lines pull at once' },
    spacing: { show: { tines: ['2', '3', '5', '7', '9'] }, v: 7, min: 0.5, max: 40, help: 'how far apart the tines are, in % of the shorter side' },
  },
  out: { out: (c) => {
    const tines = +c.choice('tines');
    return `  let side: f32 = ${SIDE};
  let lam: f32 = max(${c.u('reach')} * side, 0.3);
  let len: f32 = max(${c.u('length')} * side, 1.0);
  let gap: f32 = ${c.u('spacing')} * side;
  let wide: f32 = 3.0 * lam + gap * ${((tines - 1) * 0.5).toFixed(1)};
  let on: f32 = U.pointerOn${c.choice('when') === 'pressed' ? ' * U.pointerDown' : ''};
  let v: vec2f = U.pointerVel * ${c.u('strength')} * on;
  let speed: f32 = length(v);
  if (speed < 0.0001) { return ${c.in('source')}; }
  let m: vec2f = v / speed;
  let side2: vec2f = vec2f(-m.y, m.x);
  let o: vec2f = p - U.pointer;
  let a: f32 = dot(o, m);
  let g: f32 = exp(-a * a / (2.0 * len * len));
  let ga: f32 = -a / (len * len) * g;
  var along: f32 = 0.0;
  var across: f32 = 0.0;
  for (var j: i32 = 0; j < ${tines}; j++) {
    let d: f32 = dot(o, side2) - (f32(j) - ${((tines - 1) * 0.5).toFixed(1)}) * gap;
    let h: f32 = exp(-d * d / (2.0 * wide * wide));
    // the stream function of one tine is psi(a, d) = phi(d) g(a): along its line it moves with phi'(d) g, across with -phi(d) g'
    let phi: f32 = lam * d / (abs(d) + lam) * h;
    let dphi: f32 = lam * lam / ((abs(d) + lam) * (abs(d) + lam)) * h - phi * d / (wide * wide);
    along = along + dphi * g;
    across = across - phi * ga;
  }
  let u: vec2f = (m * along + side2 * across) * speed;
  return ${c.in('source', 'p - u * U.dt')};`;
  } },
  uses: ['pull marbled ink into feathers and waves with the mouse', 'a comb of five tines through stripes of colour'],
};

export const colorRegionsNode = {
  group: 'Filter', title: 'Color Regions', also: ['Palette', 'Posterize', 'Quantize', 'Snap colours', 'Flat colour', 'Marbling', 'Keep sharp', 'Sharp colours', 'Regions'],
  help: 'Snaps every place to the nearest pair of colours of a palette, so a blur between two colours becomes the edge between them, and nothing in between stays. ' +
    'On "memory", inside a Block with an Ink Drop, an Ink Comb or a Warp, it makes that edge a little steeper every step, so colour that is moved for minutes keeps sharp regions and the edges stay where they were. ' +
    'On "picture", after the block, it draws the edge one pixel of the screen wide, at any size.',
  in: [{ name: 'source', type: 'color', help: 'the colours to snap' }],
  types: { out: 'color' },
  params: {
    as: { v: 'picture', choice: ['picture', 'memory'], help: '"picture": the edge one pixel of the screen wide, after a block; "memory": inside a block, it keeps edges sharp step by step' },
    keep: { show: { as: ['memory'] }, v: 0.15, min: 0, max: 1, help: 'for memory: how much steeper an edge gets every step; more is sharper, too much makes steps along a slanted edge' },
    edge: { show: { as: ['picture'] }, v: 1, min: 0.25, max: 20, soft: [0.5, 4], help: 'for picture: how many pixels wide an edge is' },
    colours: { v: '6', choice: COUNTS.slice(1), help: 'how many colours the palette has' },
    ...palette([PAPER, VERMILION, SAFFRON, COBALT, GREEN, INK], 2),
  },
  out: { out: (c) => {
    const n = +c.choice('colours'), memory = c.choice('as') === 'memory';
    if (!memory) c.lib('valueedge');
    let pairs = '';
    for (let i = 1; i <= n; i++) {
      for (let j = i + 1; j <= n; j++) {
        pairs += `  {
    let a: vec3f = ${c.u('colour' + i)};
    let e: vec3f = ${c.u('colour' + j)} - a;
    let t: f32 = clamp(dot(s.rgb - a, e) / max(dot(e, e), 0.000001), 0.0, 1.0);
    let off: vec3f = s.rgb - a - e * t;
    let d: f32 = dot(off, off);
    if (d < best) { best = d; lo = a; hi = a + e; along = t; }
  }
`;
      }
    }
    return `  let s: vec4f = ${c.in('source')};
  var best: f32 = 1000000.0;
  var lo: vec3f = vec3f(0.0);
  var hi: vec3f = vec3f(0.0);
  var along: f32 = 0.0;
${pairs}` + (memory
      ? `  let k: f32 = clamp(0.5 + (along - 0.5) * (1.0 + max(${c.u('keep')}, 0.0)), 0.0, 1.0);\n`
      : `  let k: f32 = clamp(0.5 + (along - 0.5) / (valueEdge(along) * max(${c.u('edge')}, 0.05)), 0.0, 1.0);\n`) +
      `  return vec4f(mix(lo, hi, k), s.a);`;
  } },
  uses: ['marbled ink that stays sharp while it moves', 'flat colour regions from a soft picture'],
};
