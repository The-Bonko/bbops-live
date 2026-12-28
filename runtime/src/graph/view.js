// bbops live — View: the view of a flat world that is larger than the canvas, as a camera for a plane.
//
// A swarm of cards, a map, a wall of pictures: the points live in a world, and a Transform behind their block shows a
// part of it. This node holds that part: how far it is zoomed in ("scale") and where it lies ("x", "y", as the Transform
// counts them). The wheel and two fingers zoom at the place of the pointer, a drag on the ground moves it, and when "go"
// fires it glides until the points wired into "points" fill the canvas. Wire "scale", "x" and "y" into the Transform, and
// into the "zoom", "view x" and "view y" of a Pointer and a Point Grab, so they push and grab where the points are drawn.
//
// It is one memory of three cells, worked out on the graphics card at every step from what came in at that step, so a
// run that gets the same input is the same run:
//   cell 0: scale, x and y (parts of the canvas), 1 once it has started
//   cell 1: the wheel and the pinch as they were, and where the pointer was (0 to 1)
//   cell 2: what a press does (0 nothing, 1 it moves the view, 2 it began on a point), when the hand last moved the view,
//           and the press that was seen last

const MOST = 4096; // points it looks at for the box and for what is under the pointer; of more it takes every n-th

export const PINCH = 'bbops-live:pinch'; // what input.js gives: how far two fingers have pinched in all, counted as the wheel

export const viewNode = {
  moves: true,
  clicks: false, // (reads a press only to see a drag: clicks.js)
  group: 'Input', title: 'View', added: '2026-12-26', also: ['Camera 2D', 'Pan', 'Zoom', 'Pan and zoom', 'Fit', 'Frame', 'Zoom to fit', 'Map', 'Canvas view', 'Scroll and zoom', 'Pinch', 'Navigate', 'Viewport', 'Infinite canvas'],
  help: 'The view of a flat world that is larger than the canvas: a swarm of cards, a map, a wall. The wheel and two fingers zoom in at the place of the pointer, a drag on the ground moves the view. ' +
    'Wire "scale", "x" and "y" into a Transform behind the Points End, and the same three into the "zoom", "view x" and "view y" of a Pointer and a Point Grab, so they push and grab the points where they are drawn. ' +
    'Wire the points of the world (out of the Points End, in front of that Transform) into "points": when "go" fires the view glides until they fill the canvas (it starts there), and a press on one of them does not move the view. ' +
    'Once the hand moves the view it stays where the hand left it, until "go" fires again.',
  uses: ['a swarm of hundreds of cards that you zoom into and move through, on a computer and with two fingers on a phone', 'a map or a wall of pictures that fits itself into the screen when the order changes'],
  in: [
    { name: 'points', type: 'points', help: 'the points of the world, as they are in front of the Transform: what "go" brings into view, and what a press does not move the view on' },
    { name: 'go', type: 'value', help: 'an age that falls back to 0 (the "click" of a Menu or a Pointer): for "follow" seconds after it, and after the start, the view glides to where all points fill the canvas' },
  ],
  types: { scale: 'value', x: 'value', y: 'value' },
  params: {
    start: { v: 1, min: 0.01, max: 20, soft: [0.1, 4], help: 'how far it is zoomed in at the start: 1 shows the world as it is, 0.5 twice as much of it' },
    least: { v: 0.05, min: 0.001, max: 20, soft: [0.02, 1], help: 'how far out it goes at most' },
    most: { v: 4, min: 0.01, max: 100, soft: [1, 10], help: 'how far in it goes at most' },
    wheel: { v: 1.3, min: 0, max: 10, soft: [0, 4], help: 'how fast the wheel zooms: 0 leaves the wheel alone. Two fingers always follow the fingers' },
    drag: { v: 'ground', choice: ['ground', 'always', 'off'], help: 'what a drag moves: "ground" moves the view when the press began where no point of "points" is, "always" also on a point, "off" never' },
    follow: { v: 4, min: 0, max: 60, soft: [0, 10], help: 'the seconds after "go" in which the view keeps gliding to where the points fill the canvas, while they still find their places. 0 never fits' },
    ease: { v: 0.25, min: 0.01, max: 5, soft: [0.05, 1.5], help: 'about how many seconds the glide takes' },
    margin: { v: 8, min: 0, max: 45, help: 'the room left around the points when they fill the canvas, in % of the canvas on each side' },
    above: { v: 0, min: 0, max: 45, help: 'more room left free at the top when the points fill the canvas, in % of the canvas height: for a title that lies over them' },
    below: { v: 0, min: 0, max: 45, help: 'more room left free at the bottom, in % of the canvas height: for a bar of buttons' },
    stretch: { v: 1, min: 0.05, max: 5, soft: [0.25, 4], help: 'the "stretch" of the Transform, for a view that is taller than wide: wire the same number in' },
    now: { v: 0, hidden: true }, at: { v: -1000000, hidden: true }, value: { v: 0, hidden: true }, // the pinch, filled in by the runtime as a Page In is
    n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
  },
  topics: ['Interaction>scroll', 'Layout', 'Particles'],
  after: ['transform', 'pointer', 'pointgrab'],
  icon: '<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M9 12h6M12 9v6"/><path d="M2 4v3M2 4h3M22 20v-3M22 20h-3"/>',
  state: {
    prec: 'f32', size: () => [3, 1],
    step: (c) => {
      const pts = c.wired('points');
      return `  let s0: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let s1: vec4f = ${c.grid}Raw(vec2i(1, 0));
  let s2: vec4f = ${c.grid}Raw(vec2i(2, 0));
  let ptr: vec2f = U.pointer * U.cell / U.view;
  let pinch: f32 = U.${c.id}_now;
  let tall: f32 = max(${c.u('stretch')}, 0.001);
  let lo: f32 = min(${c.u('least')}, ${c.u('most')});
  let hi: f32 = max(${c.u('least')}, ${c.u('most')});
  var scale: f32 = s0.x;
  var off: vec2f = s0.yz;
  var mode: f32 = s2.x;
  var handAt: f32 = s2.y;
  if (s0.w < 0.5) {
    scale = clamp(${c.u('start')}, lo, hi);
    off = vec2f(0.0);
    mode = 0.0;
    handAt = -1000000.0;
  }
  let lens: vec2f = vec2f(scale, scale * tall);
${pts ? `  // the box around the points, and whether one of them is under the pointer as it is drawn now
  // (a count the compiler cannot know: with a number it knows, the one under WebGL2 writes the loop out once per point,
  // and this kernel alone took four seconds to build for 435 points)
  let n: i32 = min(i32(${c.many('points')}), i32(U.view.x) + i32(${c.many('points')}));
  let stride: i32 = max(1, (n + ${MOST - 1}) / ${MOST});
  var boxLo: vec2f = vec2f(1e9);
  var boxHi: vec2f = vec2f(-1e9);
  var many: f32 = 0.0;
  var under: bool = false;
  for (var j: i32 = 0; j < n; j = j + stride) {
    let q: Point = ${c.pts('points')}(u32(j));
    if (q.size <= 0.0 || q.life < 0.0) { continue; }
    let r: f32 = q.size * 0.5;
    boxLo = min(boxLo, q.pos.xy - vec2f(r));
    boxHi = max(boxHi, q.pos.xy + vec2f(r));
    many = many + 1.0;
    let drawn: vec2f = (vec2f(0.5) + off + (q.pos.xy / U.grid - vec2f(0.5)) * lens - ptr) * U.grid;
    if (abs(drawn.x) < r * lens.x && abs(drawn.y) < r * lens.y) { under = true; }
  }
` : '  let under: bool = false;\n'}  if (s0.w > 0.5 && U.dt > 0.0) {
    // the wheel and two fingers: closer or further at the place of the pointer
    let turned: f32 = U.wheel - s1.x;
    let pinched: f32 = pinch - s1.y;
    let k: f32 = pow(1.35, -pinched) * exp(-(turned - pinched) * ${c.u('wheel')});
    if (abs(k - 1.0) > 0.000001 && U.pointerOn > 0.5) {
      let next: f32 = clamp(scale * k, lo, hi);
      off = ptr - vec2f(0.5) - (ptr - vec2f(0.5) - off) * (next / max(scale, 0.000001));
      scale = next;
      handAt = U.time;
    }
    // a press: it moves the view, or it began on a point and is for that point
    let down: bool = U.pointerDown > 0.5 && U.pointerOn > 0.5;
    if (down && U.pressAt != s2.z) { mode = ${c.choice('drag') === 'off' ? '0.0' : c.choice('drag') === 'always' ? '1.0' : 'select(1.0, 2.0, under)'}; }
    if (!down) { mode = 0.0; }
    if (down && mode > 0.5 && mode < 1.5 && U.pressAt == s2.z) {
      let by: vec2f = ptr - s1.zw;
      if (abs(by.x) + abs(by.y) > 0.0) { off = off + by; handAt = U.time; }
    }
${pts ? `    // "go": for a while it glides to where the box fills the canvas, unless the hand has moved it since
    let age: f32 = ${c.wired('go') ? `min(${c.in('go', 'U.grid * 0.5')}.x, U.time)` : 'U.time'};
    if (many > 0.5 && age < ${c.u('follow')} && handAt < U.time - age - 0.0001) {
      let room: f32 = max(1.0 - 0.02 * ${c.u('margin')}, 0.05);
      let size: vec2f = max((boxHi - boxLo) / U.grid, vec2f(0.0001));
      let over: f32 = 0.01 * ${c.u('above')};
      let under2: f32 = 0.01 * ${c.u('below')};
      let fit: f32 = clamp(min(room / size.x, max(room - over - under2, 0.05) / (size.y * tall)), lo, hi);
      let part: f32 = 1.0 - exp(-U.dt / max(${c.u('ease')}, 0.001));
      scale = scale * pow(fit / max(scale, 0.000001), part);
      let goal: vec2f = vec2f(0.0, (over - under2) * 0.5) - ((boxLo + boxHi) * 0.5 / U.grid - vec2f(0.5)) * vec2f(scale, scale * tall);
      off = off + (goal - off) * part;
    }
` : ''}  }
${pts ? `  if (s0.w < 0.5 && many > 0.5 && ${c.u('follow')} > 0.0) {
    // the first step: it begins where the points fill the canvas, so a slow start shows no glide
    let room0: f32 = max(1.0 - 0.02 * ${c.u('margin')}, 0.05);
    let size0: vec2f = max((boxHi - boxLo) / U.grid, vec2f(0.0001));
    let over0: f32 = 0.01 * ${c.u('above')};
    let under0: f32 = 0.01 * ${c.u('below')};
    scale = clamp(min(room0 / size0.x, max(room0 - over0 - under0, 0.05) / (size0.y * tall)), lo, hi);
    off = vec2f(0.0, (over0 - under0) * 0.5) - ((boxLo + boxHi) * 0.5 / U.grid - vec2f(0.5)) * vec2f(scale, scale * tall);
  }
` : ''}  if (c.x == 0) { return vec4f(scale, off, 1.0); }
  if (c.x == 1) { return vec4f(U.wheel, pinch, ptr); }
  return vec4f(mode, handAt, U.pressAt, 0.0);`;
    },
  },
  out: {
    scale: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0, 0));\n  return vec4f(select(${c.u('start')}, s.x, s.w > 0.5));`,
    x: (c) => `  return vec4f(${c.grid}Raw(vec2i(0, 0)).y * 100.0);`,
    y: (c) => `  return vec4f(${c.grid}Raw(vec2i(0, 0)).z * 100.0);`,
  },
};
