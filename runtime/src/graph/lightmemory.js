// bbops live — the memory of light: what makes a picture out of rays that are left to chance.
//
// A matte mirror, or matte glass, is the mean of many rays that each go a slightly different way. There is time for a
// few per place and step, and that is noise. So the rays of a Shade with "matte" are a picture of their own, which is
// kept over the steps and smoothed along the surface before the Shade looks at it. Hidden nodes do that, put in by
// resolveLightMemory() before compiling:
//
//   lighteye      the camera now and one step ago, and whether this step follows on the last one (a grid of 5 x 2)
//   lightface     the part "facing" of the Shade, one value per cell of the canvas: its normal (x, y), how rough it is
//                 and how far (below 0: no such rays here)
//   lightfront    how far the surface is, how far it was one step ago, and over how many steps its light is kept
//   lightrays     what the rays met: the part "glint" (the mirror) or "glass" (through it), with in w how much of them
//                 met something
//   lightprobe    one ray per place that goes the same way every time. Where it meets the same as one picture ago,
//                 nothing changed in the light there
//   lightmoved    where a probe met something else, and 16 cells around it: the places near it look much the same way,
//                 so a few hundred probes speak for each place and a small thing that changes is not missed
//   lightmemory   the mean over the steps. A place looks up where its surface was one step ago, as the camera tells, and
//                 takes over what was kept there when the depth matches. What is kept never strays from what the rays
//                 around it say now, so a moving reflection leaves no trail
//   lightmet      for a mirror and for glass: where the ray of a place lands in the world, and where in the picture that
//                 was seen one step ago. What is seen in a surface does not move along with the surface
//                 A second one ("<shade>_own") is there when the world has a shape with a space of its own (the row
//                 "own" of a volume): it finds the place on the shape itself back, by where it is in the space of
//                 that shape, so a shape that moves takes its light along. The mirror and the glass look the same way
//                 for what they show of such a shape. A shape that stands still keeps the path of the camera, to the bit
//   lightgrain    for those too: how much grain the kept light still has, measured over the last pictures and around the
//                 place, and over how many pictures it is kept
//   lightsoft     smooths along the surface, not across an edge, as wide as that grain asks for, and not across a
//                 change that is larger than the grain (as SVGF does). lightwide, for bounced light: wider where little was kept
//   lightatrous   for bounced light, when the Shade asks for "bounce filter: edges": a few passes a-trous, as SVGF does
//
// The light that shapes throw on each other ("bounce") is the third of these. Mirror, glass and bounce each have a probe,
// rays, a memory and a filter of their own, and share the others.
//
// Light that settles. While something changes, light is kept over at most 32 pictures and held to what the rays say now.
// Where the probes around a place all meet what they met before, nothing changed: every picture then counts the same,
// up to 512 of them, and nothing is held back. So a picture that stands still loses its grain, and stays as it is. A
// picture drawn again without a step (the timeline is paused) adds rays the same way; index.js keeps drawing until it
// has settled ("refines" of the compiled graph).
//
// This memory is no simulation. After a jump in time, and for a picture drawn again without a step, it starts again
// with more rays. For target Render nothing is kept at all: every picture stands on its own, with many rays. So the
// timeline can still jump in a graph that has no other memory ("light" in its definition, see compile.js).
//
// Chance comes from the place, the number of the step and the number of the ray, so two runs give the same picture.

import { LENS } from './shade.js';
import { ownKind } from './rays.js';

const PARTS = ['lens', 'row0', 'row1', 'row2'];
const KEPT = 32; // pictures it remembers at most while something changes
export const SETTLED = 512; // and where nothing does: after that many the rays come round again
const MOVING = 16; // the same for a mirror or glass: what they show changes faster than the surface they are on
const SHORT = 8; // bounced light while something changes near it (lightFront "after": short)
const FIRST = 16; // what a picture that starts anew counts for: it has many rays at once
export const ALONE = 'U.shadow > 96.0'; // the quality of a Render: nothing is kept

// The normal out of a lightface: it faces the viewer.
const NORMAL = (f) => `vec3f(${f}.xy, sqrt(max(1.0 - dot(${f}.xy, ${f}.xy), 0.0)))`;
const spot = (c) => c.fn('spot', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);`, ', far: f32');
const raw = (c, g) => `  return ${g}Raw(clamp(vec2i(floor(p)), vec2i(0), vec2i(U.cells) - vec2i(1)));`;
const hidden = { hidden: true, group: 'Utility', params: {} };

// settles: light that settles (compile.js): once nothing it reads from outside has changed for SETTLED steps, its passes are
// left out until something changes. clock: a clock of the memory (Light Eye, Light Pass, Light Still) that goes on then, so
// the light takes up again as if it had run.
export const lightEye = {
  ...hidden, clock: true, title: 'Light Eye', help: 'Remembers the camera of one step ago.', in: [], types: { out: 'value' },
  state: {
    prec: 'f32', size: [5, 2], light: true,
    step: (c) => `  if (c.y > 0) { return ${c.grid}Raw(vec2i(c.x, 0)); }
${PARTS.map((k, i) => `  if (c.x == ${i}) { return ${k === 'lens' ? LENS(c) : c.in(k, 'U.grid * 0.5')}; }\n`).join('')}  let old: vec4f = ${c.grid}Raw(vec2i(4, 0));
  let on: f32 = U.frame - old.x;
  let go: bool = old.y > 0.5 && on > -0.1 && on < 1.1;
  // w: how many pictures were drawn again without a step, so those get rays of their own.
  return vec4f(U.frame, 1.0, select(0.0, 1.0, go), select(0.0, old.w + select(0.0, 1.0, on < 0.5), go));`,
  },
  out: { out: (c) => `  return ${c.grid}Raw(vec2i(p));` },
};

// For the Render target (pathtrace.js): the camera, and how many times this very picture was drawn before. The runtime
// says that number ("pass", see lightPasses in compile.js and index.js): every time adds paths, and nothing else is kept.
export const lightPass = {
  ...lightEye, title: 'Light Pass', help: 'Counts the times a picture of a Render is drawn.', params: { pass: { v: 0, min: 0, max: 1000000 } },
  state: {
    prec: 'f32', size: [5, 2], light: true,
    step: (c) => `  if (c.y > 0) { return ${c.grid}Raw(vec2i(c.x, 0)); }
${PARTS.map((k, i) => `  if (c.x == ${i}) { return ${k === 'lens' ? LENS(c) : c.in(k, 'U.grid * 0.5')}; }\n`).join('')}  return vec4f(U.frame, 1.0, 0.0, ${c.u('pass')});`,
  },
};
// The same count for a picture that stands still at the Desktop target (resolveLampSum): the runtime sets it as it draws a
// paused picture again ("stillPasses" in compile.js). Nothing but the shadow rays and the mean of the picture read it.
export const lightStill = { ...lightPass, title: 'Light Still', help: 'Counts the times a picture that stands still is drawn.' };
export const STILL_PASSES = 64; // times a paused picture is drawn again for its shadows alone
// That number, for the nodes below.
const drawn = (c) => `${c.in('eye', 'vec2f(4.5, 0.5)')}.w`;
const whole = (c) => c.level === 'ultra';

const hold = (title, help, prec) => ({
  ...hidden, settles: true, title, help, in: [{ name: 'source' }], types: { out: 'value' },
  hold: { prec, scale: () => 1, steps: [{ to: '', body: (c) => `  return ${c.in('source')};` }] },
  out: { out: (c) => raw(c, c.grid) },
});
// For the Render target: the mean, pixel for pixel, of what a part of the Shade gave every time this picture was drawn
// (what a sharp mirror and clear glass show, see "seen" in pathtrace.js). Nothing is smoothed: w is the depth it belongs to.
export const lightSum = {
  ...hidden, title: 'Light Sum', help: 'The mean of the paths of a Render, per pixel.', in: [{ name: 'source' }], types: { out: 'value' },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: [
      { to: 'b', full: 'one', body: (c) => { c.read(c.grid); return `  let now: vec4f = ${c.in('source')};
  let times: f32 = ${drawn(c)};
  let old: vec4f = ${c.grid}Raw(c);
  if (times < 0.5 || now.w < 0.0 || old.w < 0.0) { return now; }
  return vec4f(mix(old.rgb, now.rgb, 1.0 / (times + 1.0)), now.w);`; } },
      { to: '', full: 'one', body: (c) => { c.read(c.gridB); return `  return ${c.gridB}Raw(c);`; } },
    ],
  },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
// For a Render: the mean of all of the picture of a Shade over the times it was drawn, so that what differs from time
// to time adds up: the place on a lamp that a shadow ray goes to (rays.js). Later times count for more, as what the
// light memory gives is itself a mean that gets better.
export const lightWhole = {
  ...lightSum, settles: true, title: 'Light Whole', help: 'The mean of the pictures of a Render.',
  hold: {
    prec: 'f32', scale: () => 1,
    steps: [
      { to: 'b', full: 'one', body: (c) => { c.read(c.grid); return `  let now: vec4f = ${c.in('source')};
  let times: f32 = ${drawn(c)};
  if (times < -0.5) { return ${c.grid}Raw(c); } // (drawn again only to be grabbed: it stays what it was)
  if (times < 0.5) { return now; }
  return mix(${c.grid}Raw(c), now, 2.0 / (times + 2.0));`; } },
      { to: '', full: 'one', body: (c) => { c.read(c.gridB); return `  return ${c.gridB}Raw(c);`; } },
    ],
  },
};
// For "soft shadows: whole lamp" of a Shade: the shadow of its lamps per pixel (the part "lampDark": every pixel of a
// block of four by four went to another place on the lamp), and here the mean over such a block, of the pixels that lie
// on the same surface. Nothing is kept over time, so nothing trails.
export const lampSoft = {
  ...hidden, settles: true, title: 'Lamp Soft', help: 'The soft shadow of the lamps of a Shade, as the mean over neighbouring pixels.', in: [{ name: 'source' }], types: { out: 'value' },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: [
      { to: 'b', full: 'one', body: (c) => `  return ${c.in('source')};` },
      { to: '', full: 'one', body: (c) => { c.read(c.gridB); return `  let mid: vec4f = ${c.gridB}Raw(c);
  if (mid.w <= 0.0) { return mid; }
  let last: vec2i = vec2i(U.render) - vec2i(1);
  var sum: vec3f = vec3f(0.0);
  var n: f32 = 0.0;
  for (var j: i32 = -2; j < 2; j++) {
    for (var i: i32 = -2; i < 2; i++) {
      let o: vec4f = ${c.gridB}Raw(clamp(c + vec2i(i, j), vec2i(0), last));
      if (o.w > 0.0 && abs(o.w - mid.w) <= 0.75 + 0.02 * mid.w) { sum = sum + o.rgb; n = n + 1.0; }
    }
  }
  return vec4f(sum / max(n, 1.0), mid.w);`; } },
    ],
  },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
// The same at half the size, for the Web and Desktop targets (a Render keeps lampSoft): one ray for every two by two
// pixels, sent from one of those four, so that the half pixels of a block of four by four go to the sixteen places on the
// lamp that the pixels of such a block go to at full size (rays.js, lampTurn). Each pixel takes the mean of the block of
// half pixels around it that lie on its surface; where that is another surface (w differs), the Shade sends a ray of its own.
export const lampSoftHalf = {
  ...hidden, settles: true, title: 'Lamp Soft Half', help: 'The soft shadow of the lamps of a Shade at half the size, as the mean over neighbouring pixels.', in: [{ name: 'source' }], types: { out: 'value' },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: [
      { to: 'b', full: 'one', half: true, body: (c) => `  let q: vec2i = c * 2 + vec2i((c.x >> 1u) & 1, (c.y >> 1u) & 1);
  let pq: vec2f = (vec2f(q) + 0.5) / U.render * U.view / U.cell;
  return ${c.in('source', 'pq')};` },
      // The mean over a block of four by four half pixels on the same surface, at half the size.
      { to: 'c', full: 'one', half: true, body: (c) => { c.read(c.gridB); return `  let last: vec2i = vec2i(ceil(U.render * 0.5)) - vec2i(1);
  let mid: vec4f = ${c.gridB}Raw(c);
  if (mid.w <= 0.0) { return mid; }
  var sum: vec3f = vec3f(0.0);
  var n: f32 = 0.0;
  for (var j: i32 = -2; j < 2; j++) {
    for (var i: i32 = -2; i < 2; i++) {
      let o: vec4f = ${c.gridB}Raw(clamp(c + vec2i(i, j), vec2i(0), last));
      if (o.w > 0.0 && abs(o.w - mid.w) <= 0.75 + 0.02 * mid.w) { sum = sum + o.rgb; n = n + 1.0; }
    }
  }
  return vec4f(sum / max(n, 1.0), mid.w);`; } },
      // Up to the full size: the four half pixels around, those on the surface of the nearest one, mixed by where the
      // pixel lies between them (so no blocks); w is mixed the same way, for the Shade to tell its own surface by.
      { to: '', full: 'one', body: (c) => { const g = c.grid + '_c'; c.read(g); return `  let last: vec2i = vec2i(ceil(U.render * 0.5)) - vec2i(1);
  let q: vec2f = (vec2f(c) + 0.5) * 0.5 - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = q - floor(q);
  let near: vec4f = ${g}Raw(clamp(vec2i(floor(q + 0.5)), vec2i(0), last));
  if (near.w <= 0.0) { return near; }
  var sum: vec4f = vec4f(0.0);
  var n: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let v: vec4f = ${g}Raw(clamp(o + a, vec2i(0), last));
    let wt: f32 = mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y)) + 0.0001;
    if (v.w > 0.0 && abs(v.w - near.w) <= 0.75 + 0.02 * near.w) { sum = sum + v * wt; n = n + wt; }
  }
  return sum / n;`; } },
    ],
  },
  out: { out: (c) => `  return ${c.grid}At(p);` },
};
export const lightFace = hold('Light Face', 'Where the surface of a Shade faces, and how far it is.', 'f32');
export const lightRays = hold('Light Rays', 'What the rays of a Shade met.', 'f16');

// What the one ray of a place met that goes the same way in every picture (the parts "...Probe" of a Shade). w: below 0
// where that is not what it met one picture ago.
export const lightProbe = {
  ...hidden, settles: true, title: 'Light Probe', help: 'Tells where the light of a Shade changed.', in: [], types: { out: 'value' },
  state: {
    // (one probe for every two by two cells, at the middle of them: Light Moved looks 16 cells around anyway)
    prec: 'f32', light: true, scale: () => 2,
    // With "again" (bounced light, see lightAgain): when the camera moved, the ray of one picture ago is sent once more from
    // the same place in the world, and only what it meets now decides. The light all around a surface does not change
    // with the camera, so a camera that turns no longer throws the kept light away. (Close is enough there: the place
    // went through the camera and back, so the last bits differ.)
    step: (c) => `  let now: vec4f = ${c.in('source')};
  let old: vec4f = ${c.grid}Raw(c);
  let more: f32 = abs(now.w) + 1.0;
  ${c.wired('again') ? 'var' : 'let'} same: bool = now.x == old.x && now.y == old.y && now.z == old.z && more == abs(old.w);
${c.wired('again') ? `  let again: vec4f = ${c.in('again')};
  if (again.w > -1.5) {
    let over: vec3f = abs(again.xyz - old.xyz) - abs(old.xyz) * ${AGAIN_NEAR} - vec3f(0.0005);
    same = again.w < 0.0 || max(over.x, max(over.y, over.z)) <= 0.0;
  }
` : ''}  return vec4f(now.xyz, select(-more, more, same));`,
  },
  out: { out: (c) => `  return ${c.grid}Raw(clamp(vec2i(floor(p * 0.5)), vec2i(0), vec2i(ceil(U.grid * 0.5)) - vec2i(1)));` },
};
const AGAIN_NEAR = '0.002'; // how near the light of a probe sent again has to be to what it was, as a share
// Where the probe of bounced light went from, in the space of the world, one picture ago (the parts "bouncedSpot" and
// "bouncedSpotN" of a Shade): "b" keeps the last picture's place while the grid takes this one.
export const lightSpot = {
  ...hidden, settles: true, title: 'Light Spot', help: 'Where a probe of a Shade was sent from one picture ago.', in: [{ name: 'source' }], types: { out: 'value' },
  hold: {
    prec: 'f32', scale: () => 2,
    steps: [
      { to: 'b', body: (c) => { c.read(c.grid); return `  return ${c.grid}Raw(c);`; } },
      { to: '', body: (c) => `  return ${c.in('source')};` },
    ],
  },
  out: { out: (c) => { c.read(c.gridB); return `  return ${c.gridB}Raw(clamp(vec2i(floor(p * 0.5)), vec2i(0), vec2i(ceil(U.grid * 0.5)) - vec2i(1)));`; } },
};
// That probe sent again from there (the part "bouncedAgain"): w -2 when the camera did not move, -1 where there was no place.
export const lightAgain = {
  ...hidden, settles: true, title: 'Light Again', help: 'A probe of a Shade sent again from where it went one picture ago.', in: [{ name: 'source' }], types: { out: 'value' },
  hold: { prec: 'f32', scale: () => 2, steps: [{ to: '', body: (c) => `  return ${c.in('source')};` }] },
  out: { out: (c) => `  return ${c.grid}Raw(clamp(vec2i(floor(p * 0.5)), vec2i(0), vec2i(ceil(U.grid * 0.5)) - vec2i(1)));` },
};
const WAYS = ['probe', 'probeG', 'probeB'];
const REACH = 8, STRIDE = 2; // every second probe, 16 cells each way
const near = (dir, read) => `  var moved: f32 = 0.0;
  for (var k: i32 = -${REACH}; k <= ${REACH}; k++) {
    let q: vec2f = p + ${dir} * f32(k * ${STRIDE});
${read}  }
  return vec4f(moved);`;
export const lightMoved = {
  ...hidden, settles: true, title: 'Light Moved', help: 'Where the light of a Shade changed, or near there.', in: [], types: { out: 'value' },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: [
      { to: 'b', body: (c) => near('vec2f(1.0, 0.0)', WAYS.filter((k) => c.wired(k)).map((k) => `    if (${c.in(k, 'q')}.w < 0.0) { moved = 1.0; }\n`).join('')) },
      { to: '', body: (c) => { c.read(c.gridB); return near('vec2f(0.0, 1.0)', `    if (${c.gridB}Raw(clamp(vec2i(floor(q)), vec2i(0), vec2i(U.cells) - vec2i(1))).x > 0.5) { moved = 1.0; }\n`); } },
    ],
  },
  out: { out: (c) => raw(c, c.grid) },
};

const FINE = 32, HALF = 2048;
const moveOf = (w) => `(vec2f(${w} - floor(${w} / 4096.0) * 4096.0, floor(${w} / 4096.0)) - ${HALF}.0) / ${FINE}.0`;
const eyeAt = (c) => (x, y) => c.in('eye', `vec2f(${x}.5, ${y}.5)`);
// Where a place v in front of the camera was one step ago, as "v" again (var v has to be there).
const turnBack = (c) => { const eye = eyeAt(c); return c.wired('row0') ? `  let a0: vec4f = ${eye(1, 0)};
  let a1: vec4f = ${eye(2, 0)};
  let a2: vec4f = ${eye(3, 0)};
  let u: vec3f = v - vec3f(a0.w, a1.w, a2.w);
  let w: vec4f = vec4f(a0.xyz * u.x + a1.xyz * u.y + a2.xyz * u.z, 1.0);
  v = vec3f(dot(${eye(1, 1)}, w), dot(${eye(2, 1)}, w), dot(${eye(3, 1)}, w));
` : ''; };
// The cell of the canvas, less a half, where a place v in front of the camera "lens" is seen.
const seenAt = (v, then) => `U.grid * 0.5 + ${v}.xy * (lens.y * mix(1.0, lens.x / max(${then}, 0.01 * lens.x), lens.z)) - U.shift - 0.5`;
// The four cells around the place "q". each: kernel text for such a cell, with "cell" its place and "g" how much it counts.
const four = (each) => `  for (var k: i32 = 0; k < 4; k++) {
    let o: vec2f = vec2f(f32(k % 2), f32(k / 2));
    let cell: vec2f = floor(q) + o + 0.5;
    if (cell.x < 0.0 || cell.y < 0.0 || cell.x > U.cells.x || cell.y > U.cells.y) { continue; }
    let g: f32 = mix(1.0 - t.x, t.x, o.x) * mix(1.0 - t.y, t.y, o.y);
${each}  }
`;
// A surface of a shape that itself moved ("own": a lightMet on the part "facingMet" of the Shade, which found where this
// place of the shape was seen one step ago). Where that is another place than the camera alone tells ("q"), it is
// "there" and "then" runs. A shape that stands still keeps the way of the camera, to the last bit.
const RIDE_NEAR = '4.0'; // cells a shape may come nearer or go further in one step
const rode = (c, then) => `  let ride: f32 = ${c.in('own')}.w;
  if (ride >= 0.0) {
    let there: vec2f = p + ${moveOf('ride')} - 0.5;
    if (distance(there, q) > 0.5) { ${then} }
  }
`;
// Where a place of the surface was one step ago ("v", "then" far, seen at "q"), and the cells around it whose depth matches.
const before = (c, far, n, each) => (c.wired('own') ? `  var v: vec3f = ${spot(c)}(p, ${far});
${turnBack(c)}  let lens: vec4f = ${eyeAt(c)(0, 1)};
  var then: f32 = lens.x - v.z;
  var q: vec2f = ${seenAt('v', 'then')};
  var near: f32 = 1.0 + 0.003 * then + 2.0 * length(${n}.xy) / max(${n}.z, 0.05);
${rode(c, `q = there; then = ${far}; near = near + ${RIDE_NEAR};`)}  let t: vec2f = fract(q);
${four(each)}` : `  var v: vec3f = ${spot(c)}(p, ${far});
${turnBack(c)}  let lens: vec4f = ${eyeAt(c)(0, 1)};
  let then: f32 = lens.x - v.z;
  let q: vec2f = ${seenAt('v', 'then')};
  let t: vec2f = fract(q);
  let near: f32 = 1.0 + 0.003 * then + 2.0 * length(${n}.xy) / max(${n}.z, 0.05);
${four(each)}`);
const fresh = (c) => `${ALONE} || ${c.in('eye', 'vec2f(4.5, 0.5)')}.z < 0.5`;

export const lightFront = {
  ...hidden, settles: true, title: 'Light Front', help: 'How far a surface is and was, and how long its light is kept.', in: [], types: { out: 'value' },
  params: { after: { label: 'after a change', v: 'long', choice: ['long', 'short'], help: `over how many pictures light is kept while something changed near it: "long" ${KEPT}, "short" ${SHORT} (bounced light, which is not held to the rays around, so what it kept wears off sooner)` } },
  state: {
    prec: 'f32', light: true,
    // (a Render: what the light of a place counts for grows with the times it was drawn, and the filter narrows by that)
    step: (c) => (whole(c) ? `  let face: vec4f = ${c.in('face')};
  let old: vec4f = ${c.grid}Raw(c);
  if (face.w < 0.0) { return vec4f(-1.0, old.x, 0.0, ${KEPT}.0); }
  return vec4f(face.w, old.x, ${FIRST}.0 * pow(1.0 + ${drawn(c)}, 0.75), ${KEPT}.0);` : `  let face: vec4f = ${c.in('face')};
  let old: vec4f = ${c.grid}Raw(c);
  if (face.w < 0.0) { return vec4f(-1.0, old.x, 0.0, ${KEPT}.0); }
  if (${fresh(c)}) { return vec4f(face.w, old.x, ${FIRST}.0, ${KEPT}.0); }
  let n: vec3f = ${NORMAL('face')};
  // w: for how many pictures no probe near this place met something else than before. What was kept from before a
  // change has to wear off first, so the light only settles after as many quiet pictures as are kept.
  var quiet: f32 = min(old.w + 1.0, ${KEPT}.0);
  if (${c.in('moved')}.x > 0.5) { quiet = 0.0; }
  var count: f32 = 0.0;
  var all: f32 = 0.0;
${before(c, 'face.w', 'n', `    let was: vec4f = ${c.grid}Raw(vec2i(cell));
    if (was.x < 0.0 || abs(was.x - then) > near) { continue; }
    count = count + was.z * g;
    all = all + g;
`)}  if (all < 0.05) { return vec4f(face.w, old.x, 1.0, ${KEPT}.0); }
  return vec4f(face.w, old.x, min(floor(count / all + 0.5) + 1.0, select(${c.choice('after') === 'short' ? SHORT : KEPT}.0, ${SETTLED}.0, quiet >= ${KEPT}.0)), quiet);`),
  },
  out: { out: (c) => raw(c, c.grid) },
};

// What a mirror or glass shows moves in another way than the surface itself: it goes along with what is seen in it. So
// this looks up at which place of the picture one step ago the same ray landed where the ray of this place lands now.
// xyz: where it lands; w: how far that place is from here, in steps of 1/32 cell (x + 4096 y, 2048 is no distance),
// -1 when it was not found, -2 without such rays.
export const lightMet = {
  ...hidden, settles: true, title: 'Light Met', help: 'Where what a mirror or glass shows was one step ago.', in: [], types: { out: 'value' },
  // key "own": the source may hold a place on a shape with a space of its own (x past OWN_SIDE, see landsOwn of rays.js),
  // and has in w how far the ray went. So what is seen of a shape that moves is found back on that shape.
  params: { key: { v: 'world', choice: ['world', 'own'] } },
  state: {
    prec: 'f32', light: true,
    step: (c) => {
      // The change of the place where rays land from one cell to the next: of both sides the smallest, so not across the edge of a shape.
      const slope = (x, y) => { const at = (s) => `${c.grid}Raw(clamp(c + vec2i(${x}, ${y}) * ${s}, vec2i(0), last))`; return c.fn(x ? 'acrossX' : 'acrossY', 'vec3f', () => `  let last: vec2i = vec2i(U.cells) - vec2i(1);
  let a: vec4f = ${at(1)};
  let b: vec4f = ${at(-1)};
  let da: vec3f = a.xyz - mid;
  let db: vec3f = mid - b.xyz;
  if (a.w < -1.5) { return select(db, vec3f(0.0), b.w < -1.5); }
  return select(db, da, b.w < -1.5 || dot(da, da) < dot(db, db));`, ', c: vec2i, mid: vec3f'); };
      // From a first guess to the place where the rays landed on "aim" (in xy), by steps along those changes. z: 1 when found.
      const keyed = c.choice('key') === 'own';
      const seek = () => c.fn('seek', 'vec3f', () => `  var q: vec2f = guess;
${keyed ? `  let kind: f32 = ${ownKind('aim')};
  let last: vec2i = vec2i(U.cells) - vec2i(1);
` : ''}  for (var k: i32 = 0; k < 5; k++) {
    if (q.x < 0.0 || q.y < 0.0 || q.x >= U.cells.x || q.y >= U.cells.y) { break; }
${keyed ? `    var cell: vec2i = vec2i(floor(q));
    var old: vec4f = ${c.grid}Raw(cell);
    if (old.w < -1.5 || abs(${ownKind('old')} - kind) > 0.5) {
      // Something of another kind was seen there (the world beside a shape that moves, or the other way round): the
      // nearest of 24 cells around it that held a place of this kind.
      var got: bool = false;
      for (var j: i32 = 0; j < 24; j++) {
        let turn: f32 = f32(j % 8) * 0.7853982;
        let out2: f32 = select(select(10.0, 5.0, j < 16), 2.0, j < 8);
        let c2: vec2i = clamp(cell + vec2i(floor(vec2f(cos(turn), sin(turn)) * out2 + 0.5)), vec2i(0), last);
        let o2: vec4f = ${c.grid}Raw(c2);
        if (o2.w > -1.5 && abs(${ownKind('o2')} - kind) < 0.5) { cell = c2; old = o2; got = true; break; }
      }
      if (!got) { break; }
    }
` : `    let cell: vec2i = vec2i(floor(q));
    let old: vec4f = ${c.grid}Raw(cell);
    if (old.w < -1.5) { break; }
`}    let e: vec3f = aim - old.xyz;
    if (dot(e, e) == 0.0) { return vec3f(vec2f(cell) + 0.5, 1.0); }
    let x: vec3f = ${slope(1, 0)}(p, cell, old.xyz);
    let y: vec3f = ${slope(0, 1)}(p, cell, old.xyz);
    let xx: f32 = dot(x, x);
    let yy: f32 = dot(y, y);
    let xy: f32 = dot(x, y);
    let det: f32 = xx * yy - xy * xy;
    if (det <= 0.0001 * xx * yy) { break; }
    let d: vec2f = vec2f(dot(x, e) * yy - dot(y, e) * xy, dot(y, e) * xx - dot(x, e) * xy) / det;
    let rest: vec3f = e - x * d.x - y * d.y;
    q = vec2f(cell) + 0.5 + clamp(d, vec2f(-16.0), vec2f(16.0));
    if (abs(d.x) <= 1.0 && abs(d.y) <= 1.0) { return vec3f(q, select(0.0, 1.0, dot(rest, rest) < 0.5 * (xx + yy) + 0.01)); }
  }
  return vec3f(q, 0.0);`, ', guess: vec2f, aim: vec3f');
      return `  let now: vec4f = ${c.in('source')};
  let face: vec4f = ${c.in('face')};
  if (now.w < 0.0 || face.w < 0.0) { return vec4f(0.0, 0.0, 0.0, -2.0); }
  if (${fresh(c)}) { return vec4f(now.xyz, -1.0); }
  let old: vec4f = ${c.grid}Raw(c);
  if (old.w > -1.5 && now.x == old.x && now.y == old.y && now.z == old.z) { return vec4f(now.xyz, ${HALF * 4097}.0); }
  // Two guesses: where the image of it would be behind a flat mirror, and where the surface itself was.
  let lens: vec4f = ${eyeAt(c)(0, 1)};
  let at: vec3f = ${spot(c)}(p, face.w);
  let see: vec3f = normalize(vec3f(at.xy * -lens.z, max(lens.x - at.z, 0.01 * lens.x)));
  var found: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < 2; k++) {
    var v: vec3f = at;
    if (k == 0) {
${keyed ? `      if (now.w > 9000000.0) { continue; }
      v = at - see * now.w;
` : `      if (now.z > 9000000.0) { continue; }
      var home: vec3f = at;
${c.wired('row0') ? `      let b0: vec4f = ${eyeAt(c)(1, 0)};
      let b1: vec4f = ${eyeAt(c)(2, 0)};
      let b2: vec4f = ${eyeAt(c)(3, 0)};
      let m: vec3f = at - vec3f(b0.w, b1.w, b2.w);
      home = b0.xyz * m.x + b1.xyz * m.y + b2.xyz * m.z;
` : ''}      v = at - see * distance(home + vec3f(U.grid * 0.5, 0.0), now.xyz);
`}    }
${turnBack(c)}    let then: f32 = lens.x - v.z;
    found = ${seek()}(p, ${seenAt('v', 'then')} + 0.5, now.xyz);
    if (found.z > 0.5) { break; }
  }
  let gone: vec2f = floor((found.xy - p) * ${FINE}.0 + 0.5) + ${HALF}.0;
  if (found.z < 0.5 || min(gone.x, gone.y) < 0.0 || max(gone.x, gone.y) > 4095.0) { return vec4f(now.xyz, -1.0); }
  return vec4f(now.xyz, gone.x + 4096.0 * gone.y);`;
    },
  },
  out: { out: (c) => raw(c, c.grid) },
};

// What this node held one step ago at the place of now: "sum" over "all", looked up at "q". With "met" that is where the
// same thing was seen in this surface, when that was found ("along" is then true), or else where the surface itself was.
const lookup = (c) => `  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
  var v: vec3f = ${spot(c)}(p, face.w);
${turnBack(c)}  let lens: vec4f = ${eyeAt(c)(0, 1)};
  let then: f32 = lens.x - v.z;
  var q: vec2f = ${seenAt('v', 'then')};
  var t: vec2f = fract(q);
${c.wired('met') ? '  var along: bool = false;\n' : ''}  let near: f32 = 1.0 + 0.003 * then + 2.0 * length(n.xy) / max(n.z, 0.05);
${c.wired('met') ? `  // Where the same thing was seen in this surface one step ago, when that was found.
  let met: f32 = ${c.in('met')}.w;
  if (met >= 0.0) {
    let own: vec2f = q;
    q = p + ${moveOf('met')} - 0.5;
    t = fract(q);
${c.wired('row0') ? `    let m: vec3f = a0.xyz * n.x + a1.xyz * n.y + a2.xyz * n.z;
    let was: vec3f = vec3f(dot(${eyeAt(c)(1, 1)}.xyz, m), dot(${eyeAt(c)(2, 1)}.xyz, m), dot(${eyeAt(c)(3, 1)}.xyz, m));
` : '    let was: vec3f = n;\n'}${four(`    let far: f32 = ${c.in('front', 'cell')}.y;
    if (far < 0.0) { continue; }
    let there: vec3f = vec3f((cell - U.grid * 0.5 + U.shift) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);
    // (it has to be the same surface, which may be round)
    if (abs(dot(was, there - v)) > 1.0 + 0.003 * then + 0.35 * distance(there, v)) { continue; }
    sum = sum + ${c.grid}Raw(vec2i(cell)) * g;
    all = all + g;
`)}    along = all >= 0.05;
    if (!along) { q = own; t = fract(q); sum = vec4f(0.0); all = 0.0; }
  }
` : ''}${c.wired('own') ? `  // The shape this surface is of moved: where this place of it was seen one step ago.
  if (all == 0.0) {
${rode(c, `
      let back: vec2f = q;
      q = there;
      t = fract(q);
${four(`    let far: f32 = ${c.in('front', 'cell')}.y;
    if (far < 0.0 || abs(far - face.w) > near + ${RIDE_NEAR}) { continue; }
    sum = sum + ${c.grid}Raw(vec2i(cell)) * g;
    all = all + g;
`)}      if (all < 0.05) { q = back; t = fract(q); sum = vec4f(0.0); all = 0.0; }
    `)}  }
` : ''}${c.wired('met') || c.wired('own') ? '  if (all == 0.0) {\n' : ''}${four(`    let far: f32 = ${c.in('front', 'cell')}.y;
    if (far < 0.0 || abs(far - then) > near) { continue; }
    sum = sum + ${c.grid}Raw(vec2i(cell)) * g;
    all = all + g;
`)}${c.wired('met') || c.wired('own') ? '  }\n' : ''}`;

// How much grain the kept light of a place still has. x, y: the mean of how bright its rays were and of the square of
// that, over the last pictures; z: over how many pictures its light is kept; w: the grain of it, as a spread.
const LUM = 'vec3f(0.3, 0.5, 0.2)';
export const lightGrain = {
  ...hidden, settles: true, title: 'Light Grain', help: 'How much grain kept light still has.', in: [], types: { out: 'value' },
  state: {
    prec: 'f32', light: true,
    step: (c) => `  let now: vec4f = ${c.in('rays')};
  let front: vec4f = ${c.in('front')};
  let face: vec4f = ${c.in('face')};
  if (front.x < 0.0 || face.w < 0.0) { return vec4f(0.0); }
  let bright: f32 = dot(now.rgb, ${LUM});
  // Around this place: that sees the grain of one picture at once, but takes what is drawn there for grain as well.
  var mean: f32 = 0.0;
  var square: f32 = 0.0;
  var many: f32 = 0.0;
  for (var y: i32 = -2; y <= 2; y++) {
    for (var x: i32 = -2; x <= 2; x++) {
      let s: vec4f = ${c.in('rays', 'p + vec2f(f32(x), f32(y))')};
      if (s.w < 0.0) { continue; }
      let l: f32 = dot(s.rgb, ${LUM});
      mean = mean + l;
      square = square + l * l;
      many = many + 1.0;
    }
  }
  mean = mean / max(many, 1.0);
  let around: f32 = max(square / max(many, 1.0) - mean * mean, 0.0);
${whole(c) ? `  // (a Render: the grain of the mean of all the times it was drawn)
  return vec4f(bright, bright * bright, ${FIRST}.0, sqrt(around / (1.0 + ${drawn(c)})));` : `  if (${fresh(c)}) { return vec4f(bright, bright * bright, ${FIRST}.0, sqrt(around)); }
  let n: vec3f = ${NORMAL('face')};
${lookup(c)}  if (all < 0.05) { return vec4f(bright, bright * bright, 1.0, sqrt(around)); }
  sum = sum / all;
${c.wired('met') ? `  var most: f32 = ${MOVING}.0;
  if (!along) { most = ${KEPT}.0; }
  if (front.w >= ${KEPT}.0) { most = ${SETTLED}.0; }` : `  // (bounced light: as many pictures as its memory keeps)
  let most: f32 = max(front.z, 1.0);`}
  let count: f32 = min(floor(sum.z + 0.5) + 1.0, most);
  let part: f32 = max(1.0 / count, 0.1);
  let one: f32 = mix(sum.x, bright, part);
  let two: f32 = mix(sum.y, bright * bright, part);
  // Over the pictures: that also sees what changes. So the smallest of both, once there are a few pictures.
  var grain: f32 = around;
${c.wired('met') ? `  if (count > 3.5) { grain = min(grain, max(two - one * one, 0.0)); }
` : `  // (bounced light has no sharp parts of its own: the larger of both. The rays of one picture around a place may all
  // be dark by chance, and over the pictures it also counts a change that a lamp made, which is to be smoothed too)
  grain = max(grain, max(two - one * one, 0.0));
`}  return vec4f(one, two, count, sqrt(grain / count));`}`,
  },
  out: { out: (c) => raw(c, c.grid) },
};

// Between four cells a picture gets softer every time it is looked up. This reads sharper (Catmull-Rom, 16 cells), where
// all of those hold light; w is below 0 where they do not.
const sharp = (c) => c.fn('sharp', 'vec4f', () => { const part = c.fn('part', 'f32', () => `  if (k == 0) { return ((2.0 - t) * t - 1.0) * t * 0.5; }
  if (k == 1) { return ((3.0 * t - 5.0) * t * t + 2.0) * 0.5; }
  if (k == 2) { return ((4.0 - 3.0 * t) * t + 1.0) * t * 0.5; }
  return (t - 1.0) * t * t * 0.5;`, ', k: i32, t: f32'); return `  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  let last: vec2i = vec2i(U.cells) - vec2i(1);
  var sum: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < 4; j++) {
    for (var i: i32 = 0; i < 4; i++) {
      let s: vec4f = ${c.grid}Raw(clamp(o + vec2i(i - 1, j - 1), vec2i(0), last));
      if (s.w < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
      sum = sum + s * (${part}(p, i, t.x) * ${part}(p, j, t.y));
    }
  }
  return max(sum, vec4f(0.0));`; }, ', q: vec2f');

export const lightMemory = {
  ...hidden, settles: true, title: 'Light Memory', help: 'The mean of the rays over the last steps.', in: [], types: { out: 'value' },
  params: { clip: { v: 'tight', choice: ['tight', 'none'], help: 'after a change: "tight" holds the kept light to what the rays around say now (a mirror, glass), "none" lets it wear off by itself (bounced light)' } },
  state: {
    prec: 'f32', light: true,
    // (a Render: the plain mean of every time this picture was drawn, each place for itself)
    step: (c) => (whole(c) ? `  let now: vec4f = ${c.in('rays')};
  let times: f32 = ${drawn(c)};
  if (times < 0.5) { return now; }
  return mix(${c.grid}Raw(c), now, 1.0 / (times + 1.0));` : `  let now: vec4f = ${c.in('rays')};
  let front: vec4f = ${c.in('front')};
  let count: f32 = ${c.wired('grain') ? `${c.in('grain')}.z` : 'front.z'};
  if (front.x < 0.0 || count < 1.5 || ${fresh(c)}) { return now; }
  let face: vec4f = ${c.in('face')};
  let n: vec3f = ${NORMAL('face')};
${lookup(c)}  if (all < 0.05) { return now; }
  sum = sum / all;
  if (all > 0.999 && max(abs(q.x - floor(q.x + 0.5)), abs(q.y - floor(q.y + 0.5))) > 0.01) {
    let fine: vec4f = ${sharp(c)}(p, q);
    if (fine.w >= 0.0) { sum = fine; }
  }
${c.choice('clip') === 'none' ? `  // (bounced light is not held to the rays around: those are two a place, and light that comes from a few bright rays
  // is uneven by nature, so in a dark neighbourhood the kept light was cut and every change went dark for a second or two.
  // It wears off by being kept over fewer pictures instead, see "after a change" on lightFront)
` : `  if (front.w < ${KEPT}.0) {
    // Something changed not long ago. What the rays around this place say now: the kept light stays within that.
    var mean: vec4f = vec4f(0.0);
    var square: vec4f = vec4f(0.0);
    var many: f32 = 0.0;
    for (var y: i32 = -2; y <= 2; y++) {
      for (var x: i32 = -2; x <= 2; x++) {
        let s: vec4f = ${c.in('rays', 'p + vec2f(f32(x), f32(y))')};
        if (s.w < 0.0) { continue; }
        mean = mean + s;
        square = square + s * s;
        many = many + 1.0;
      }
    }
    mean = mean / max(many, 1.0);
    let wide: vec4f = sqrt(max(square / max(many, 1.0) - mean * mean, vec4f(0.0))) * 0.5 + 0.002;
    sum = clamp(sum, mean - wide, mean + wide);
  }
`}  return mix(sum, now, 1.0 / count);`),
  },
  out: { out: (c) => raw(c, c.grid) },
};

// One way of the smoothing: along x first, then along y. A neighbour counts when it lies in the plane of this place and
// faces the same way.
// wide: kernel text for how far to smooth, with "face" at hand.
const smooth = (c, read, dir, wide, calm) => `  ${calm ? 'var' : 'let'} here: vec4f = ${read('p')};
  let front: vec4f = ${c.in('front')};
  if (front.x < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let face: vec4f = ${c.in('face')};
  let n: vec3f = ${NORMAL('face')};
  let at: vec3f = ${spot(c)}(p, face.w);
${calm ? `  // One ray in many that meets a lamp leaves a bright speck, much brighter than all around it: in light the
  // brightest is a hundred times the rest. No place is brighter than the brightest of the eight around it.
  // (The share of the rays that met something goes with its light, or the rest of the sky would not add up.)
  var most: vec4f = vec4f(0.0);
  var beside: f32 = 0.0;
  for (var y: i32 = -1; y <= 1; y++) {
    for (var x: i32 = -1; x <= 1; x++) {
      if (x == 0 && y == 0) { continue; }
      let s: vec4f = ${read('p + vec2f(f32(x), f32(y))')};
      if (s.w >= 0.0) { most = max(most, s); beside = beside + 1.0; }
    }
  }
  if (beside > 2.5${whole(c) && c.wired('eye') ? ` && ${drawn(c)} < 15.5` : ''}) { here = min(here, most); }
` : ''}${c.wired('grain') ? `  // The grain around here: the more there is the wider this smooths, and the more a neighbour may differ. Light that
  // settles gets narrower by the number of its pictures, as it always did.
  var grain: f32 = 0.0;
  var cells: f32 = 0.0;
  for (var y: i32 = -1; y <= 1; y++) {
    for (var x: i32 = -1; x <= 1; x++) {
      let s: vec4f = ${c.in('grain', 'p + vec2f(f32(x), f32(y))')};
      if (s.z > 0.5) { grain = grain + s.w; cells = cells + 1.0; }
    }
  }
  grain = grain / max(cells, 1.0);
${asLight(c) ? `  // How much of that the eye sees: in the dark a little light is a lot.
  let shown: f32 = sqrt(max(dot(here.rgb, ${LUM}), 0.0));
  grain = grain / (2.0 * max(shown, 0.03));
` : ''}  var sigma: f32 = clamp(grain * 255.0, 0.3, 8.0);
${asLight(c) ? '' : `  if (front.w >= ${KEPT}.0) { sigma = clamp(${wide} / max(${c.in('grain')}.z, 1.0), 0.3, sigma); }
`}  let tone: f32 = 1.0 / (grain + 0.002);
` : `  let sigma: f32 = clamp(${wide} / max(front.z, 1.0), 0.3, 8.0);
`}  let gap: f32 = max(sigma * 2.5 / 8.0, 1.0);
  var sum: vec4f = here;
  var all: f32 = 1.0;
  for (var k: i32 = -8; k <= 8; k++) {
    let d: f32 = floor(f32(k) * gap + 0.5);
    let g: f32 = exp(-0.5 * d * d / (sigma * sigma));
    if (k == 0 || g < 0.01) { continue; }
    let q: vec2f = p + ${dir} * d;
    if (q.x < 0.0 || q.y < 0.0 || q.x > U.cells.x || q.y > U.cells.y) { continue; }
    let there: vec4f = ${c.in('face', 'q')};
    if (there.w < 0.0) { continue; }
    let off: f32 = dot(n, ${spot(c)}(q, there.w) - at) / (1.0 + 0.002 * face.w);
    let v: vec4f = ${read('q')};
    let w: f32 = g * exp(-off * off${!c.wired('grain') ? '' : asLight(c) ? ` - abs(sqrt(max(dot(v.rgb, ${LUM}), 0.0)) - shown) * tone` : ` - abs(dot(v.rgb - here.rgb, ${LUM})) * tone`}) * pow(max(dot(n, ${NORMAL('there')}), 0.0), 16.0);
    sum = sum + v * w;
    all = all + w;
  }
  return sum / all;`;
// Is what is kept an amount of light (a Shade with "tone"), or a colour of the screen?
const asLight = (c) => c.choice('kind') === 'light';
const softer = (wide) => ({
  ...hidden, settles: true, title: 'Light Soft', help: 'Smooths kept light along a surface.', in: [], types: { out: 'value' },
  params: { kind: { v: 'screen', choice: ['screen', 'light'], help: 'what it smooths: colours of the screen, or amounts of light' } },
  hold: {
    prec: 'f16', scale: () => 1,
    steps: [
      { to: 'b', body: (c) => smooth(c, (q) => c.in('kept', q), 'vec2f(1.0, 0.0)', wide, asLight(c)) },
      { to: '', body: (c) => { c.read(c.gridB); const text = smooth(c, (q) => `${c.gridB}Raw(clamp(vec2i(floor(${q})), vec2i(0), vec2i(U.cells) - vec2i(1)))`, 'vec2f(0.0, 1.0)', wide);
        // (with "denoise" of the Shade below 1 the bare rays of this picture show through)
        return c.wired('quiet') ? text.replace('  return sum / all;', `  return mix(${whole(c) ? c.in('kept') : c.in('rays')}, sum / all, ${c.in('quiet')}.x);`) : text; } }, // (a Render: of all the times it was drawn)
    ],
  },
  out: { out: (c) => raw(c, c.grid) },
});
export const lightSoft = softer('60.0 * face.z');
export const lightWide = softer('120.0'); // for light from all around, which has no sharp parts

// "bounce filter: edges" of a Shade: bounced light smoothed as SVGF does, a-trous. A few passes of a small kernel of 5 by 5
// (1, 4, 6, 4, 1), each with its cells twice as far apart (1, 2, 4, 8 cells), so the last pass reaches 30 cells for the cost
// of 25 looks a pass. A neighbour counts as it lies in the plane of this place, faces the same way, and has about the same
// light: "about" is four times the grain that is left here. The grain starts as what Light Grain measured (over the
// pictures and around the place) and goes along through the passes: each pass takes the grain out that its own mean
// takes out (the sum of the weights squared). So the passes stop at an edge of light where the grain is low, and smooth
// on where it is high. Between the passes w carries both how much of the rays met something (the whole number, in 1023ths)
// and the grain (the fraction: grain / (grain + 1)); the last pass gives w as lightWide does.
const ATROUS = { low: 3, high: 4 }; // passes per target (a Render keeps lightWide)
const LIGHT_STOP = '4.0'; // how many times the grain the light of a neighbour may differ before it stops counting
const unpackGrain = (w) => `(fract(${w}) / max(1.0 - fract(${w}), 0.0001))`;
const atrousPass = (c, k, last) => {
  const first = k === 0, far = 1 << k;
  const from = first ? null : (last - k + 1) % 2 === 0 ? c.grid : c.gridB; // the grid the pass before wrote
  if (from) c.read(from);
  const read = (q) => (first ? c.in('kept', q) : `${from}Raw(clamp(vec2i(floor(${q})), vec2i(0), vec2i(U.cells) - vec2i(1)))`);
  const share = (v) => (first ? `${v}.w` : `floor(${v}.w) / 1023.0`);
  const grain = (v, q) => (first ? `${c.in('grain', q)}.w` : unpackGrain(`${v}.w`));
  const done = k === last;
  return `  let front: vec4f = ${c.in('front')};
  if (front.x < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  let face: vec4f = ${c.in('face')};
  let n: vec3f = ${NORMAL('face')};
  let at: vec3f = ${spot(c)}(p, face.w);
  ${first ? 'var' : 'let'} here: vec4f = ${read('p')};
  if (here.w < 0.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
${first ? `  // A place far darker or brighter than all eight around it is a speck of chance (a place whose memory just began):
  // it is held within the darkest and the brightest of those, or its own light would stop every neighbour. (The share of
  // its rays that met something with it, so light and share stay together: in an even world they are one number.)
  var low: vec4f = vec4f(100000.0);
  var most: vec4f = vec4f(0.0);
  var beside: f32 = 0.0;
  for (var y: i32 = -1; y <= 1; y++) {
    for (var x: i32 = -1; x <= 1; x++) {
      if (x == 0 && y == 0) { continue; }
      let s: vec4f = ${read('p + vec2f(f32(x), f32(y))')};
      if (s.w >= 0.0) { low = min(low, s); most = max(most, s); beside = beside + 1.0; }
    }
  }
  if (beside > 2.5) { here = clamp(here, low, most); }
` : ''}  let bright: f32 = dot(here.rgb, ${LUM});
  let grain: f32 = ${grain('here', 'p')};
${first ? `  // (how far the light may differ goes by the grain of the cells around, as one cell may have had calm rays by chance)
  var near: f32 = 0.0;
  var weigh: f32 = 0.0;
  for (var y: i32 = -1; y <= 1; y++) {
    for (var x: i32 = -1; x <= 1; x++) {
      let s: vec4f = ${c.in('grain', 'p + vec2f(f32(x), f32(y))')};
      if (s.z < 0.5) { continue; }
      let g: f32 = f32((2 - abs(x)) * (2 - abs(y)));
      near = near + s.w * s.w * g;
      weigh = weigh + g;
    }
  }
  let stop: f32 = ${LIGHT_STOP} * sqrt(near / max(weigh, 0.0001)) + 0.0005;` : `  let stop: f32 = ${LIGHT_STOP} * grain + 0.0005;`}
  var sum: vec4f = vec4f(here.rgb, ${share('here')}) * 0.140625;
  var all: f32 = 0.140625;
  var left: f32 = grain * grain * 0.019775390625;
  for (var y: i32 = -2; y <= 2; y++) {
    for (var x: i32 = -2; x <= 2; x++) {
      if (x == 0 && y == 0) { continue; }
      let q: vec2f = p + vec2f(f32(x), f32(y)) * ${far}.0;
      if (q.x < 0.0 || q.y < 0.0 || q.x > U.cells.x || q.y > U.cells.y) { continue; }
      let there: vec4f = ${c.in('face', 'q')};
      if (there.w < 0.0) { continue; }
      let v: vec4f = ${read('q')};
      if (v.w < 0.0) { continue; }
      let off: f32 = dot(n, ${spot(c)}(q, there.w) - at) / (1.0 + 0.002 * face.w);
      let g: f32 = select(select(0.0625, 0.25, abs(x) == 1), 0.375, x == 0) * select(select(0.0625, 0.25, abs(y) == 1), 0.375, y == 0);
      let w: f32 = g * exp(-off * off - abs(dot(v.rgb, ${LUM}) - bright) / stop) * pow(max(dot(n, ${NORMAL('there')}), 0.0), 64.0);
      let gv: f32 = ${grain('v', 'q')};
      sum = sum + vec4f(v.rgb, ${share('v')}) * w;
      all = all + w;
      left = left + gv * gv * w * w;
    }
  }
  let mean: vec4f = sum / all;
${done ? `${c.wired('quiet') ? `  // (with "denoise" of the Shade below 1 the bare rays of this picture show through)
  return mix(${c.in('rays')}, mean, ${c.in('quiet')}.x);` : '  return mean;'}` : `  let after: f32 = sqrt(left) / all;
  return vec4f(mean.rgb, floor(clamp(mean.w, 0.0, 1.0) * 1023.0 + 0.5) + min(after / (after + 1.0), 0.999));`}`;
};
export const lightAtrous = {
  ...hidden, settles: true, title: 'Light A-Trous', help: 'Smooths bounced light along a surface and not across an edge of its light.', in: [], types: { out: 'value' },
  hold: {
    prec: 'f32', scale: () => 1,
    steps: (c) => { const last = (ATROUS[c.level] || ATROUS.high) - 1;
      return Array.from({ length: last + 1 }, (_, k) => ({ to: (last - k) % 2 === 0 ? '' : 'b', body: (c) => atrousPass(c, k, last) })); },
  },
  out: { out: (c) => raw(c, c.grid) },
};

// Every Shade with a world that says something about "bounce", or about "matte" (or "dispersion") and mirrors it or is seen through. After the cameras.
// level: the target; for a Render ('ultra') the eye is a lightPass.
// defs: the library (compile.js hands it over). With it a Shade whose world holds a shape with a space of its own (the
// row "own": a Shape 3D, an Extrude) finds that shape back by the place on the shape, so its light, and what a mirror or
// glass shows of it, moves along when the shape does.
export function resolveLightMemory(graph, level = 'high', defs = null) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, input) => wires.find((w) => w.to[0] === id && w.to[1] === input);
  const spaced = (id, input, seen = new Set()) => {
    const at = into(id, input)?.from[0], n = nodes[at], def = n && defs?.[n.type];
    if (!def || seen.has(at)) return false;
    seen.add(at);
    const ins = (n.type === 'null' ? [{ name: 'source' }] : (def.in || []).filter((i) => i.type === 'volume')).filter((i) => into(at, i.name));
    if (!n.bypass && def.volume?.own && !ins.length) return true;
    return ins.some((i) => spaced(at, i.name, seen));
  };
  const speaks = (id, k) => nodes[id]?.params?.[k] !== undefined || !!nodes[id]?.keys?.[k]?.length || !!into(id, 'p:' + k);
  const clear = (id) => speaks(id, 'clear') || !!into(id, 'clearMap');
  // Seen through: by its own slider, or by that of a surface with a look of its own.
  const glass = (id) => clear(id) || wires.some((w) => w.to[0] === id && /^s\dlook$/.test(w.to[1]) && clear(w.from[0]));
  // A metal is a mirror too: by its own slider, or that of a surface.
  const mirror = (id) => speaks(id, 'reflections') || speaks(id, 'metal') || wires.some((w) => w.to[0] === id && /^s\dmetal$/.test(w.to[1]));
  // A world with a shape of glass in it (its "material" glass, or its own with "clear"): only asked with "dispersion", so a
  // matte Shade keeps the rays it had.
  const glassWorld = (id, input, seen = new Set()) => {
    const at = into(id, input)?.from[0], n = nodes[at], def = n && defs?.[n.type];
    if (!def || seen.has(at)) return false;
    seen.add(at);
    const m = n.params?.material;
    if (!n.bypass && def.volume?.look && (m === 'glass' || (m === 'own' && (n.params?.clear ?? 0) > 0))) return true;
    const ins = (n.type === 'null' ? [{ name: 'source' }] : (def.in || []).filter((i) => i.type === 'volume')).filter((i) => into(at, i.name));
    return ins.some((i) => glassWorld(at, i.name, seen));
  };
  // ... or with a shape that is a metal (its "material" chrome, or its own with "metal"). For a Render: what such a shape
  // mirrors, and what is seen through a shape of glass, gets the light of the shapes around it as any mirror and glass do.
  const metalWorld = (id, input, seen = new Set()) => {
    const at = into(id, input)?.from[0], n = nodes[at], def = n && defs?.[n.type];
    if (!def || seen.has(at)) return false;
    seen.add(at);
    const m = n.params?.material;
    if (!n.bypass && def.volume?.look && (m === 'chrome' || (m === 'own' && (n.params?.metal ?? 0) > 0))) return true;
    const ins = (n.type === 'null' ? [{ name: 'source' }] : (def.in || []).filter((i) => i.type === 'volume')).filter((i) => into(at, i.name));
    return ins.some((i) => metalWorld(at, i.name, seen));
  };
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  let any = false;
  for (const id of Object.keys(nodes)) {
    if (nodes[id].type !== 'shade' || nodes[id].bypass || !into(id, 'world') || !(speaks(id, 'matte') || speaks(id, 'bounce') || speaks(id, 'dispersion'))) continue;
    const matte = speaks(id, 'matte');
    const ways = [...(matte && mirror(id) ? [['glint', 'soft', '']] : []), ...((matte && glass(id)) || (speaks(id, 'dispersion') && (glass(id) || glassWorld(id, 'world'))) ? [['glass', 'softGlass', 'G']] : []),
      ...(speaks(id, 'bounce') ? [['bounced', 'softBounce', 'B']] : [])];
    if (!ways.length) continue;
    any = true;
    const add = (name, type) => { const key = `${id}_${name}`; out.nodes[key] = { type, x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id }; return key; };
    const join = (from, port, to, input) => out.wires.push({ from: [from, port], to: [to, input] });
    const camera = (to, parts) => { for (const k of parts) { const w = into(id, k); if (w) join(...w.from, to, k); } };
    const eye = add('eye', level === 'ultra' ? 'lightpass' : 'lighteye'), face = add('face', 'lightface'), front = add('front', 'lightfront'), moved = add('moved', 'lightmoved');
    join(moved, 'out', front, 'moved');
    camera(eye, PARTS); camera(front, PARTS);
    join(eye, 'out', id, 'eye'); join(eye, 'out', front, 'eye');
    join(id, 'facing', face, 'source'); join(face, 'out', front, 'face'); join(face, 'out', id, 'face');
    // Bounced light belongs to the surface and does not change when only the camera moves (its probe is sent again from
    // where it went, lightAgain), a mirror and glass do: beside them it has a front and a "moved" of its own.
    const bounces = ways.some((w) => w[2] === 'B') && level !== 'ultra', apart = bounces && ways.length > 1;
    const frontB = apart ? add('frontB', 'lightfront') : front, movedB = apart ? add('movedB', 'lightmoved') : moved;
    if (bounces) out.nodes[frontB].params = { after: 'short' };
    if (apart) { join(movedB, 'out', frontB, 'moved'); camera(frontB, PARTS); join(eye, 'out', frontB, 'eye'); join(face, 'out', frontB, 'face'); }
    // (a Render keeps nothing, so there is nothing to find back)
    const own = level !== 'ultra' && spaced(id, 'world') ? add('own', 'lightmet') : null;
    if (own) {
      out.nodes[own].params = { key: 'own' };
      camera(own, PARTS); join(eye, 'out', own, 'eye'); join(face, 'out', own, 'face');
      join(id, 'facingMet', own, 'source'); join(own, 'out', front, 'own'); if (apart) join(own, 'out', frontB, 'own');
    }
    if (bounces) {
      const spot = add('spotB', 'lightspot'), spotN = add('spotNB', 'lightspot'), again = add('againB', 'lightagain');
      join(id, 'bouncedSpot', spot, 'source'); join(id, 'bouncedSpotN', spotN, 'source'); join(id, 'bouncedAgain', again, 'source');
      join(spot, 'out', id, 'spotAt'); join(spotN, 'out', id, 'spotN');
    }
    // Bounced light while something changes: worked out again at every step, or every 2nd or 4th (the Shade's "bounce while
    // it changes"). The passes of it all go together, its front and probe too, so what it keeps is of one moment; compile.js
    // leaves them out at the other steps while the light has not come to rest (calm), and never once it is at rest.
    const every = { 'every 2nd step': 2, 'every 4th step': 4 }[nodes[id].params?.bounceSteps] || 1;
    const thin = (key) => { if (bounces && out.nodes[key]) { out.nodes[key].bounced = true; if (every > 1) out.nodes[key].every = every; } }; // (bounced: left out while a hand moves, index.js light hand)
    for (const [part, input, G] of ways) {
      const edges = G === 'B' && bounces && nodes[id].params?.bounceFilter === 'edges'; // (a Render keeps lightWide)
      const rays = add('rays' + G, 'lightrays'), kept = add('kept' + G, 'lightmemory'), soft = add('soft' + G, edges ? 'lightatrous' : G === 'B' ? 'lightwide' : 'lightsoft');
      const probe = add('probe' + G, 'lightprobe');
      const [fr, mv] = G === 'B' ? [frontB, movedB] : [front, moved];
      if (G === 'B' && bounces) { join(`${id}_againB`, 'out', probe, 'again'); out.nodes[kept].params = { clip: 'none' }; }
      if (edges) {
        const grain = add('grain' + G, 'lightgrain');
        camera(grain, PARTS); join(eye, 'out', grain, 'eye'); join(face, 'out', grain, 'face');
        join(rays, 'out', grain, 'rays'); join(fr, 'out', grain, 'front'); join(grain, 'out', soft, 'grain');
        if (own) join(own, 'out', grain, 'own');
      }
      if (G !== 'B') {
        // (bounced light belongs to the surface itself and has no sharp parts: there the plain lookup and filter do as well)
        const met = add('met' + G, 'lightmet'), grain = add('grain' + G, 'lightgrain');
        for (const to of [met, grain]) { camera(to, PARTS); join(eye, 'out', to, 'eye'); join(face, 'out', to, 'face'); }
        join(id, part + 'Met', met, 'source');
        join(rays, 'out', grain, 'rays'); join(fr, 'out', grain, 'front');
        for (const to of [grain, kept]) join(met, 'out', to, 'met');
        for (const to of [kept, soft]) join(grain, 'out', to, 'grain');
        if (own) { out.nodes[met].params = { key: 'own' }; join(own, 'out', grain, 'own'); }
      }
      if (own) join(own, 'out', kept, 'own');
      join(id, part + 'Probe', probe, 'source'); join(probe, 'out', mv, 'probe' + G);
      camera(kept, PARTS); camera(soft, ['lens']);
      join(id, part, rays, 'source'); join(rays, 'out', kept, 'rays'); join(eye, 'out', kept, 'eye');
      for (const to of [kept, soft]) { join(face, 'out', to, 'face'); join(fr, 'out', to, 'front'); }
      if (speaks(id, 'denoise')) { join(id, 'quiet', soft, 'quiet'); join(rays, 'out', soft, 'rays'); }
      if ((nodes[id].params?.tone ?? 'off') !== 'off' && !edges) out.nodes[soft].params = { kind: 'light' };
      if (level === 'ultra') join(eye, 'out', soft, 'eye');
      join(kept, 'out', soft, 'kept'); join(soft, 'out', id, input);
      if (G === 'B') for (const k of ['rays', 'kept', 'soft', 'probe', 'grain']) thin(`${id}_${k}B`);
    }
    if (apart) { thin(frontB); thin(movedB); }
    if (bounces) for (const k of ['spotB', 'spotNB', 'againB']) thin(`${id}_${k}`);
    // What a sharp mirror and clear glass show gets the light of the shapes around it too, per pixel (pathtrace.js).
    if (level === 'ultra' && speaks(id, 'bounce')) for (const [part, input, G] of [...(mirror(id) || metalWorld(id, 'world') ? [['sharp', 'more', '']] : []), ...(glass(id) || glassWorld(id, 'world') ? [['pane', 'moreGlass', 'G']] : [])]) {
      const sum = add('sum' + G, 'lightsum');
      join(id, part, sum, 'source'); join(eye, 'out', sum, 'eye'); join(sum, 'out', id, input);
    }
  }
  return any ? out : graph;
}

// For a Render, and for a picture that stands still at the Desktop target: every Shade with a world gets the number of
// the pass for its shadow rays ("lampEye"), and the picture goes to the Output as the mean over the passes (lightWhole). After
// resolveLightMemory, which may have made the eye already. Not on the Web target: there every pass counts.
export function resolveLampSum(graph, level = 'high') {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const into = (id, input) => wires.find((w) => w.to[0] === id && w.to[1] === input);
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  if (level !== 'ultra' && level !== 'high') {
    // On the Web target a Shade with "on the web" also gets the mean over a block of pixels: the soft shadow of the whole
    // lamp from one ray per pixel, without the passes that make a picture that stands still cleaner yet.
    let any = false;
    for (const id of Object.keys(nodes)) {
      const p = nodes[id].params || {};
      if (nodes[id].type !== 'shade' || nodes[id].bypass || !into(id, 'world') || p.softShadows !== 'whole lamp' || p.softOnWeb !== 'on') continue;
      const soft = `${id}_lampsoft`;
      out.nodes[soft] = { type: 'lampsofthalf', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
      out.wires.push({ from: [id, 'lampDark'], to: [soft, 'source'] }, { from: [soft, 'out'], to: [id, 'lampSoft'] });
      any = true;
    }
    return any ? out : graph;
  }
  let first = null;
  for (const id of Object.keys(nodes)) {
    if (nodes[id].type !== 'shade' || nodes[id].bypass || !into(id, 'world')) continue;
    // (at the Desktop target only a Shade that asks for it: an older graph keeps its kernels to the letter)
    const whole = (nodes[id].params?.softShadows ?? 'one ray') === 'whole lamp';
    if (level !== 'ultra' && !whole) continue;
    const add = (name, type) => { const key = `${id}_${name}`; out.nodes[key] = { type, x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id }; return key; };
    // (at the Desktop target the eye of the memory of light counts otherwise: there the count is a node of its own)
    let eye = level === 'ultra' ? into(id, 'eye')?.from[0] : null;
    if (!eye) { eye = add(level === 'ultra' ? 'eye' : 'still', level === 'ultra' ? 'lightpass' : 'lightstill'); for (const k of PARTS) { const w = into(id, k); if (w) out.wires.push({ from: [...w.from], to: [eye, k] }); } }
    out.wires.push({ from: [eye, 'out'], to: [id, 'lampEye'] });
    if (whole) { const soft = add('lampsoft', level === 'ultra' ? 'lampsoft' : 'lampsofthalf'); out.wires.push({ from: [id, 'lampDark'], to: [soft, 'source'] }, { from: [soft, 'out'], to: [id, 'lampSoft'] }); }
    first ??= eye;
  }
  if (!first) return graph;
  // The mean is taken of the picture as it leaves the graph, so everything after a Shade is in it, and a node in between
  // reads the Shade as it did.
  // In the workspace of a Model (a Work Light, only in the copy the studio draws) the mean is taken in front of the Work
  // Light: of the real light alone, so it sleeps with it and the backend can build it behind the first pictures (the
  // mean that also held the Model Focus after it held the whole Shade in one kernel: 26 s under WebGL2 for the jar).
  // (the same in front of every Viewport Switch of the studio's copy, viewport.js: the mean is of the full light alone)
  const works = Object.keys(nodes).filter((id) => ['worklight', 'viewportswitch'].includes(nodes[id].type) && !nodes[id].bypass && into(id, 'source')), work = works.length > 0;
  for (const id of work ? works : Object.keys(nodes)) {
    const source = (work || (nodes[id].type === 'output' && !nodes[id].bypass)) && into(id, 'source');
    if (!source) continue;
    const whole = `${id}_whole`;
    out.nodes[whole] = { type: 'lightwhole', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    out.wires = out.wires.map((w) => (w === source ? { ...w, from: [whole, 'out'] } : w));
    out.wires.push({ from: [...source.from], to: [whole, 'source'] }, { from: [first, 'out'], to: [whole, 'eye'] });
  }
  return out;
}
