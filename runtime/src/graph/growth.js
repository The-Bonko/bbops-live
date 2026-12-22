// bbops live — Growth: what grows out of a picture. Two mechanisms: Gray and Scott's reaction (coral, moss) and
// Kobayashi's crystal (frost, veins).
//
// ''     x: how much grows here (0 to 1), y: what holds the next one back (food that is used up, or warmth), z: seconds
//        since it grew here, below 0 while the place rests after it died; w: how long the frost has been near (crystals),
//        kept while there is any, or the hollows would fill once they are cold again
// 'far'  1 where it started, and more the further it has come along its branches, in cells
// 'tint' the colour that came along

import { STEP } from './step.js';

const TIMES = 10; // rounds in a step
const KINDS = {
  coral: { food: '0.0545', kill: '0.062' }, moss: { food: '0.030', kill: '0.0603' },
  frost: { arms: '6.0', sharp: '0.045', shake: '0.12', heat: '1.75', sets: '0.5' }, veins: { arms: '4.0', sharp: '0.004', shake: '0.6', heat: '2.3', sets: '0.22' },
};
const kindOf = (c) => KINDS[c.choice('kind')] || KINDS.frost;

const crystal = (c, k) => { const at = (x, y) => `g${x + 1}${y + 1}`, near = [-1, 0, 1];
  // The push over one side of the cell: a gradient that is stronger along the arms.
  const side = c.fn('side', 'vec2f', () => `  if (length(p) < 0.00001) { return vec2f(0.0); }
  let turn: f32 = ${k.arms} * (atan2(p.y, p.x) - ${c.u('turn')} * 0.01745329);
  let e: f32 = 1.0 + ${k.sharp} * cos(turn);
  let de: f32 = -${k.arms} * ${k.sharp} * sin(turn);
  return vec2f(e * e * p.x - e * de * p.y, e * e * p.y + e * de * p.x);`);
  return `${near.flatMap((y) => near.map((x) => (x || y ? `  let ${at(x, y)}: vec4f = ${c.grid}Raw(clamp(c + vec2i(${x}, ${y}), vec2i(0), last));\n` : ''))).join('')}  let east: f32 = ${side}(vec2f(g21.x - g.x, 0.25 * (g12.x - g10.x + g22.x - g20.x))).x;
  let west: f32 = ${side}(vec2f(g.x - g01.x, 0.25 * (g12.x - g10.x + g02.x - g00.x))).x;
  let south: f32 = ${side}(vec2f(0.25 * (g21.x - g01.x + g22.x - g02.x), g12.x - g.x)).y;
  let north: f32 = ${side}(vec2f(0.25 * (g21.x - g01.x + g20.x - g00.x), g.x - g10.x)).y;
  // It freezes where it is cold, and freezing makes warmth, so tips go faster than hollows.
  let m: f32 = 0.2865 * atan2(10.0 * (allow - g.y), 1.0);
  let shake: f32 = ${k.shake} * (vnoise(vec3f(p * 0.7, U.time * 7.0)) - 0.5);
  var up: f32 = (0.0625 * (east - west + south - north) + g.x * (1.0 - g.x) * (g.x - 0.5 + m + shake)) * pace;
  // Bad ground, or set already: what was only a breath of frost there goes again.
  if (g.w > ${k.sets} || allow < 0.02) { up = select(0.0, -0.02 * g.x, g.x < 0.25); }
  // It sets a moment after the frost reached it, or the hollows would close in the end.
  let bare: bool = g.x + g01.x + g21.x + g10.x + g12.x + g00.x + g20.x + g02.x + g22.x < 0.001;
  let w: f32 = select(select(g.w, 0.0, bare && g.y < 0.05), g.w + pace / 600.0, g.y > 0.05);
  // Ground that rests cools down by itself: warmth does not go there, or what grows beside it would grow solid.
  let same: vec4f = vec4f(select(0.0, 1.0, (g01.z < 0.0) == (g.z < 0.0)), select(0.0, 1.0, (g21.z < 0.0) == (g.z < 0.0)), select(0.0, 1.0, (g10.z < 0.0) == (g.z < 0.0)), select(0.0, 1.0, (g12.z < 0.0) == (g.z < 0.0)));
  let lap: f32 = dot(vec4f(g01.y, g21.y, g10.y, g12.y) - vec4f(g.y), same);
  let ice: f32 = clamp(g.x + up, 0.0, 1.0);
  var next: vec2f = vec2f(select(ice, 0.0, ice < 0.0005), max(g.y + 0.1875 * pace * lap + ${k.heat} * up, 0.0));
`; };
const spots = (c, k) => `  let fat: f32 = ${c.u('size')};
  var sum: vec2f = vec2f(0.0);
  for (var j: i32 = 0; j < 9; j++) {
    let o: vec2i = vec2i(j % 3 - 1, j / 3 - 1);
    if (o.x == 0 && o.y == 0) { continue; }
    sum = sum + ${c.grid}Raw(clamp(c + o, vec2i(0), last)).xy * select(0.05, 0.2, o.x == 0 || o.y == 0);
  }
  // One eats the other and leaves room around it.
  let eats: f32 = (1.0 - g.y) * g.x * g.x;
  var next: vec2f = vec2f(g.x + pace * (0.5 * fat * (sum.x - g.x) + eats - (${k.food} + ${k.kill} + 0.02 * (1.0 - allow)) * g.x), g.y + pace * (fat * (sum.y - g.y) + eats - ${k.food} * g.y));
  next = clamp(next, vec2f(0.0), vec2f(1.0));
`;
const shown = (c) => (kindOf(c).arms ? `smoothstep(0.25, 0.75, ${c.grid}At(p).x)` : `smoothstep(0.1, 0.3, ${c.grid}At(p).x)`);

export const growthNode = {
  group: 'Simulate', title: 'Growth', also: ['Coral', 'Moss', 'Frost', 'Ice', 'Veins', 'Reaction Diffusion', 'Crystal', 'Dendrite', 'Branches', 'Mould', 'Lichen', 'Grow'],
  help: 'Grows out of what you put in: coral, moss, ice flowers or fine veins. "out" is where it grew, as a mask or a height; "colour" carries the colour of the source along; "age" is 0 where it just grew and goes to 1, for a Ramp. ' +
    'With "where" it only grows in the light parts of a picture. It has a memory, so it starts at nothing.',
  uses: ['ice that grows over a logo', 'relief on a stone, through a Map', 'branches that grow out of dry paint'],
  in: [{ name: 'source', type: 'color', help: 'where it starts: letters, a Shape, a Brush' },
    { name: 'where', type: 'mono', label: 'mask', default: 'vec4f(1.0)', help: 'where it can grow: light is good ground, dark is none' }],
  types: { out: { type: 'mono', label: 'mask' }, colour: 'color', age: 'mono' }, onAsk: ['colour'],
  moves: true,
  params: {
    kind: { v: 'frost', choice: Object.keys(KINDS), help: 'what grows: "coral" are winding walls, "moss" spots that divide, "frost" ice flowers with six arms, "veins" fine branches' },
    speed: { v: 0.6, min: 0, max: 1, help: 'how fast it grows; 0 stands still' },
    size: { show: { kind: ['coral', 'moss'] }, v: 0.6, min: 0.15, max: 1, help: 'how large the walls and spots are' },
    reach: { v: 0, min: 0, max: 4000, soft: [0, 600], px: true, help: 'about how far it grows from where it started, in pixels; 0 goes on until it meets the edge' },
    lasts: { v: 0, min: 0, max: 600, soft: [0, 30], help: 'seconds before a place dies again, and rests a moment; 0 stays' },
    turn: { tab: 'Detail', show: { kind: ['frost', 'veins'] }, v: 0, min: -180, max: 180, help: 'how the arms are turned, in degrees' },
    clear: { tab: 'Detail', v: 0, min: 0, max: 1, help: 'starts again at nothing while it is above 0.5' },
    grid: { tab: 'Detail', v: 'fine', choice: ['fine', 'full', 'half'], help: 'how fine it grows. A finer grid gives finer branches, and takes longer to get as far' },
  },
  state: {
    prec: 'f32', scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c) => [
      { to: '', times: TIMES, body: (k) => { const kind = kindOf(k); k.read(`${k.grid}_far`); return `  if (${k.u('clear')} > 0.5) { return vec4f(0.0); }
  let last: vec2i = vec2i(ceil(U.grid / ${k.scaleOfState})) - vec2i(1);
  let g: vec4f = ${k.grid}Raw(c);
  let seed: f32 = clamp(${k.in('source')}.a, 0.0, 1.0);
  let come: f32 = ${k.grid}_farRaw(c).x - 1.0;
  let ends: f32 = ${k.u('reach')} * (0.55 + 0.9 * vnoise(vec3f(p * 0.06, 5.0)));
  let allow: f32 = clamp(${k.in('where')}.x, 0.0, 1.0) * select(1.0, 0.0, ends > 0.0 && come > ends);
  let pace: f32 = ${k.u('speed')};
${kind.arms ? crystal(k, kind) : spots(k, kind)}  var age: f32 = g.z;
  let tick: f32 = ${STEP} / ${TIMES}.0;
  let stays: f32 = ${k.u('lasts')};
  if (seed > 0.5 && allow > 0.3 && age >= 0.0${kind.arms ? '' : ' && g.y < 0.02'}) { next.x = max(next.x, ${kind.arms ? 'seed' : 'select(0.0, 0.5, vnoise(vec3f(p * 0.35, 2.0)) > 0.62)'}); }
  if (age < 0.0) { age = min(age + tick, 0.0); next = vec2f(max(g.x - tick * 1.5, 0.0), g.y * (1.0 - tick * 4.0)); }
  else if (next.x > ${kind.arms ? `0.25 || w > ${kind.sets}` : '0.15'}) { age = age + select(0.0, tick, pace > 0.0 || age > 0.1); if (stays > 0.0 && age > stays) { age = -2.0; } }
  else { age = 0.0; }
  return vec4f(next, age, ${kind.arms ? 'select(w, 0.0, age < 0.0)' : '0.0'});`; } },
      { to: 'far', prec: 'f16', body: (k) => { k.read(k.grid); return `  let last: vec2i = vec2i(ceil(U.grid / ${k.scaleOfState})) - vec2i(1);
  let old: f32 = ${k.grid}_farRaw(c).x;
  if (${k.in('source')}.a > 0.5) { return vec4f(1.0); }
  if (old > 0.5 && ${k.grid}Raw(c).x > 0.02) { return vec4f(old); }
  var near: f32 = 60000.0;
  for (var j: i32 = 0; j < 25; j++) {
    let o: vec2i = vec2i(j % 5 - 2, j / 5 - 2);
    let at: vec2i = clamp(c + o, vec2i(0), last);
    let f: f32 = ${k.grid}_farRaw(at).x;
    if (f > 0.5) { near = min(near, f + length(vec2f(o)) * ${k.scaleOfState}); }
  }
  return vec4f(select(min(near, 30000.0), 0.0, near > 59999.0)); // (ahead of what grows as well, so it knows its end before it is there)`; } },
      ...(c.asked('colour') ? [{ to: 'tint', prec: 'f16', body: (k) => { k.read(k.grid); return `  let last: vec2i = vec2i(ceil(U.grid / ${k.scaleOfState})) - vec2i(1);
  let now: vec4f = ${k.in('source')};
  let old: vec4f = ${k.grid}_tintRaw(c);
  if (now.a > 0.5) { return vec4f(now.rgb / now.a, 1.0); }
  if (${k.grid}Raw(c).x < 0.02) { return vec4f(0.0); }
  if (old.a > 0.5) { return old; }
  var sum: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < 25; j++) { sum = sum + ${k.grid}_tintRaw(clamp(c + vec2i(j % 5 - 2, j / 5 - 2), vec2i(0), last)); }
  if (sum.a < 0.5) { return vec4f(0.0); }
  return vec4f(sum.rgb / sum.a, 1.0);`; } }] : []),
    ],
  },
  out: {
    out: (c) => `  return vec4f(${shown(c)});`,
    colour: (c) => { c.read(`${c.grid}_tint`); return `  let t: vec4f = ${c.grid}_tintAt(p);
  return vec4f(t.rgb / max(t.a, 0.001), 1.0) * (${shown(c)} * step(0.01, t.a));`; },
    age: (c) => `  return vec4f(1.0 - exp(-max(${c.grid}At(p).z, 0.0) / 3.0));`,
  },
};
