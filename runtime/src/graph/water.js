// bbops live — Water Surface: a thin film of water over the canvas, as a height that runs as waves.
//
// The wave equation on a grid of its own (x: the height now, y: the height one small step ago), several small steps per
// frame. What makes waves: the pointer pushes where it moves, a press drops a stone (one ring), a slow rain of drops by
// itself, and anything wired into "push" (a mask that moves, a sound). The waves bounce off the edges of the canvas, or
// run out there ("open": a band along the edge damps them), and fade over "fade" seconds.
// It gives what lies under the water seen through it ("out": "under" bent by the slope of the water, and lit a little
// where the water tilts towards the light), and its height, slope and light on their own for anything else.
// Sizes count in % of the shorter side of the canvas, and the speed of the waves too, so the same waves come on a phone
// and on a wide screen, whatever the grid.

const SIDE = '(0.01 * min(U.grid.x, U.grid.y))'; // 1% of the shorter side of the canvas, in cells
const SCALE = { fine: 0.5, full: 1, half: 2 };
const scaleOf = (c) => SCALE[c.choice('grid')] || 1;
const flt = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

export const waterSurfaceNode = {
  moves: true,
  group: 'Simulate', title: 'Water Surface', also: ['Water', 'Ripple', 'Ripples', 'Pond', 'Pool', 'Puddle', 'Wave equation', 'Rain', 'Stone', 'Refraction', 'Liquid', 'Under water'],
  help: 'A thin film of water over the canvas: waves that run, bounce off the edges and fade. The pointer pushes the water where it moves, a press drops a stone (one clear ring), and a slow rain keeps it alive by itself. ' +
    '"out" shows what is wired into "under" (letters, a photo) seen through the water: bent by its slope and lit a little where it tilts. "height", "slope" and "light" are the water on its own: a slope into a Warp, a light into a Math. ' +
    'Anything wired into "push" makes waves too, where it is bright.',
  in: [
    { name: 'under', type: 'color', help: 'what lies under the water, seen through it in "out"' },
    { name: 'push', type: 'mono', help: 'where something else pushes the water down, while it is bright (a mask that moves, a sound)' },
  ],
  types: { out: 'color', height: 'mono', slope: { type: 'vector', label: 'direction' }, light: 'mono' },
  params: {
    speed: { v: 30, min: 1, max: 200, soft: [5, 80], help: 'how fast a wave runs: % of the shorter side of the canvas a second' },
    fade: { v: 2.5, min: 0.1, max: 60, soft: [0.3, 10], help: 'about how many seconds a wave takes to die away' },
    edges: { v: 'bounce', choice: ['bounce', 'open'], help: 'what a wave does at the edge of the canvas: it comes back, or it runs out' },
    drag: { v: 1, min: 0, max: 10, help: 'how hard the pointer pushes the water where it moves; 0 not at all' },
    when: { v: 'always', choice: ['always', 'pressed'], help: 'the pointer pushes whenever it moves over the water, or only while it is pressed (a finger always is)' },
    reach: { v: 3, min: 0.2, max: 30, soft: [0.5, 10], help: 'how wide the push of the pointer is, in % of the shorter side' },
    stone: { v: 1, min: 0, max: 10, help: 'how deep the stone of a press goes; 0 drops none' },
    size: { v: 3, min: 0.2, max: 30, soft: [0.5, 10], help: 'how wide the stone is, in % of the shorter side' },
    rain: { v: 2, min: 0, max: 60, soft: [0, 10], help: 'how many drops fall by themselves a second; 0 none' },
    drop: { v: 0.25, min: 0, max: 5, help: 'how deep a drop of the rain goes' },
    dropSize: { v: 1.2, min: 0.2, max: 20, soft: [0.3, 5], help: 'how wide a drop of the rain is, in % of the shorter side' },
    seed: { v: 0, min: 0, max: 99, step: 1, help: 'another seed, the rain falls elsewhere' },
    pushes: { v: 1, min: 0, max: 20, help: 'how hard what comes into "push" pushes' },
    bend: { tab: 'Look', v: 12, min: 0, max: 100, soft: [0, 40], help: 'for "out": how far what lies under the water is bent by its slope, in pixels' },
    most: { tab: 'Look', v: 20, min: 0, max: 200, soft: [0, 80], help: 'for "out": how far at most, in pixels, so a steep crest does not tear what is under it' },
    shine: { tab: 'Look', v: 0.25, min: 0, max: 2, help: 'for "out": how much lighter the water is where it tilts towards the light, and darker where it tilts away' },
    angle: { tab: 'Look', v: 135, min: -180, max: 180, help: 'for "out" and "light": where the light comes from, in degrees (135: the top left)' },
    grid: { tab: 'Solver', v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine the water is worked out: "half" is a quarter of the work and softer, "fine" finer waves for four times the work' },
    substeps: { tab: 'Solver', v: 3, min: 1, max: 8, step: 1, port: false, help: 'how many small steps a frame of 1/60 s takes: more lets fast waves run on a fine grid' },
  },
  state: {
    prec: 'f32', turns: 'substeps', scale: scaleOf,
    step: (c) => {
      const sc = flt(scaleOf(c)), g = c.grid, open = c.choice('edges') === 'open', pressed = c.choice('when') === 'pressed';
      const at = (dx, dy) => open
        ? `select(0.0, ${g}Raw(c + vec2i(${dx}, ${dy})).x, all(c + vec2i(${dx}, ${dy}) >= vec2i(0)) && all(c + vec2i(${dx}, ${dy}) <= last))`
        : `${g}Raw(clamp(c + vec2i(${dx}, ${dy}), vec2i(0), last)).x`;
      return `  let last: vec2i = vec2i(ceil(U.grid / ${sc})) - vec2i(1);
  let s: vec4f = ${g}Raw(c);
  if (s.z < 0.5) { return vec4f(0.0, 0.0, 1.0, 0.0); }
  let n: f32 = max(floor(${c.u('substeps')} + 0.5), 1.0);
  let dt: f32 = U.dt / n;
  let side: f32 = ${SIDE};
  let run: f32 = ${c.u('speed')} * side * dt / ${sc}; // cells of this grid per small step
  let r2: f32 = min(run * run, 0.45);
  let around: f32 = ${at(1, 0)} + ${at(-1, 0)} + ${at(0, 1)} + ${at(0, -1)};
  var h: f32 = 2.0 * s.x - s.y + r2 * (around - 4.0 * s.x);
  var keep: f32 = exp(-3.0 * dt / max(${c.u('fade')}, 0.01));
${open ? `  // "open": a band along the edge, a twentieth of the shorter side wide, swallows what comes in
  let toEdge: f32 = f32(min(min(c.x, c.y), min(last.x - c.x, last.y - c.y)));
  keep = keep * mix(0.82, 1.0, smoothstep(0.0, 5.0 * side / ${sc}, toEdge));
` : ''}  h = (h - s.x) * keep + s.x * mix(1.0, keep, 0.02);
  let pos: vec2f = (vec2f(c) + 0.5) * ${sc}; // in cells of the canvas
  var push: f32 = 0.0;
  // the pointer: where it moves, as fast as it moves (in shorter sides a second)
  let po: vec2f = pos - U.pointer;
  let pr: f32 = max(${c.u('reach')} * side, 0.5);
  let fast: f32 = min(length(U.pointerVel) / (100.0 * side), 4.0);
  push = push + ${c.u('drag')} * 4.0 * fast * exp(-dot(po, po) / (2.0 * pr * pr)) * U.pointerOn${pressed ? ' * U.pointerDown' : ''};
  // a stone, in the first frame of a press
  if (U.pressAt > -100000.0 && U.time - U.pressAt < U.dt * 0.999 && U.time >= U.pressAt) {
    let so: vec2f = pos - vec2f(U.pressX, U.pressY);
    let sr: f32 = max(${c.u('size')} * side, 0.5);
    push = push + ${c.u('stone')} * 30.0 * exp(-dot(so, so) / (2.0 * sr * sr));
  }
  // the rain: a drop in the frame its moment falls in
  let rate: f32 = ${c.u('rain')};
  if (rate > 0.0) {
    let k: f32 = floor(U.time * rate);
    if (U.time - k / rate < U.dt * 0.999) {
      let sd: f32 = k + ${c.u('seed')} * 101.0;
      let da: vec2f = vec2f(fract(0.5 + sd * 0.7548777), fract(0.5 + sd * 0.5698403)) * U.grid;
      let dd: vec2f = pos - da;
      let dr: f32 = max(${c.u('dropSize')} * side, 0.5);
      push = push + ${c.u('drop')} * 30.0 * exp(-dot(dd, dd) / (2.0 * dr * dr));
    }
  }
${c.wired('push') ? `  push = push + ${c.in('push', 'pos')}.x * ${c.u('pushes')} * 2.0;\n` : ''}  h = clamp(h - push * dt, -6.0, 6.0);
  return vec4f(h, s.x, 1.0, 0.0);`;
    },
  },
  out: {
    height: (c) => `  return vec4f(${c.grid}At(p).x);`,
    slope: (c) => `  return vec4f(${slope(c)}, 0.0, 0.0);`,
    light: (c) => `  let g: vec2f = ${slope(c)};
  let a: f32 = radians(${c.u('angle')});
  return vec4f(clamp(-dot(g, vec2f(cos(a), -sin(a))), -1.0, 1.0));`,
    out: (c) => `  let g: vec2f = ${slope(c)};
  var by: vec2f = g * ${c.u('bend')} / U.cell;
  let most: f32 = max(${c.u('most')}, 0.0) / U.cell;
  if (length(by) > most) { by = by / length(by) * most; }
  let under: vec4f = ${c.wired('under') ? c.in('under', 'p - by') : 'vec4f(0.937, 0.925, 0.894, 1.0)'};
  let a: f32 = radians(${c.u('angle')});
  let lit: f32 = clamp(-dot(g, vec2f(cos(a), -sin(a))), -1.0, 1.0) * ${c.u('shine')};
  return vec4f(select(under.rgb * (1.0 + lit), mix(under.rgb, vec3f(1.0) * under.a, lit), lit > 0.0), under.a);`,
  },
  uses: ['a word under a thin film of water: the finger drags ripples, a tap drops a stone', 'water over a photo that bends it where it moves, and rain that keeps it alive'],
};

// The slope of the water: how much its height changes over 1% of the shorter side, as (x, y).
function slope(c) {
  const e = flt(scaleOf(c));
  return `(vec2f(${c.grid}At(p + vec2f(${e}, 0.0)).x - ${c.grid}At(p - vec2f(${e}, 0.0)).x, ${c.grid}At(p + vec2f(0.0, ${e})).x - ${c.grid}At(p - vec2f(0.0, ${e})).x) / (2.0 * ${e}) * ${SIDE})`;
}
