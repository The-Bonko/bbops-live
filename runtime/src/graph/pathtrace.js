// bbops live — whole paths of light, for the Render target.
//
// Live, a ray of a Shade stops early: the light that shapes throw on each other goes on to one more shape at most, and
// what a matte mirror or matte glass shows stands in the same soft light everywhere. That is what fits in a picture that
// has to be there in a few milliseconds, and the memory of light (lightmemory.js) makes a quiet picture of the few rays.
//
// A Render has the time. So for that target the same three kinds of rays (rays.js: "scatter" off a matte mirror, "milky"
// through matte glass, "spread" from shape to shape) each follow a whole path here: from where a ray lands the light
// goes on, from shape to shape, up to PATH_TURNS times. Every place on the way gets the light of the lamps, with their
// shadows, and where the path ends or leaves the world it takes the soft light from all around. So a corner that is seen
// in a mirror is as dark as the corner itself, and colour goes on from wall to wall.
//
// And a picture is drawn more than once. Every time ("pass") sends PATH_RAYS new paths per place, and the memory keeps
// the plain mean of all of them: nothing is smoothed away in the end, the filter narrows as the paths add up. How many
// times is up to who draws: "light passes" of the Output for a file, PASSES_LIVE for a paused canvas.
//
// Nothing is left to the clock or to the video card. Which way a path goes comes from its place, the number of the pass
// and the number of the ray, so the same pass gives the same picture, and two renders the same file.
//
// Only the kernels of the Render target ("ultra") come here. Those of Web and Desktop are the ones they were.

import { ambientOf, aroundOf, LENS } from './shade.js';

export const PATH_RAYS = 8; // paths of each kind per place, every time a picture is drawn (few, so that one pass never takes long: more passes make up for it)
export const PATH_TURNS = 8; // shapes a path meets at most
export const PASSES_LIVE = 128; // times a paused canvas is drawn again before it rests

// One number from 0 to 1 for ray k of pass "turn": a row that fills the room evenly however long it gets (an additive
// recurrence), shifted by chance per place. Passes follow on each other, so all rays of a place are one such row.
// (written so that the number stays fine after thousands of passes: a float holds no more than 24 bits)
const part = (v) => v - Math.floor(v);
const seq = (salt, by, y = 'y') => `fract(rnd(x, ${y}, ${salt}u) + fract(turn * ${part(PATH_RAYS * by).toFixed(7)}) + f32(k) * ${by.toFixed(7)})`;
const BY = [0.7548777, 0.5698403, 0.8191725, 0.6710436];
// (eight to a cell along each side: a kernel that works per pixel has paths of its own in every pixel)
const PLACE = `  let x: u32 = u32(max(p.x, 0.0) * 8.0);
  let y: u32 = u32(max(p.y, 0.0) * 8.0);
`;
export const SEEN_RAYS = 4; // paths per pixel, every time, for what a sharp mirror or clear glass shows

// rays: raysOf(c, lamps) of rays.js. Gives the three kinds, called as the ones there; "first" is the number of the pass.
export function pathsOf(c, rays) {
  const { sdf, toWorld, toView, skin, hue, sky, reach, index, MANY } = rays.kit;
  // With "ambient from" on around (aroundlight.js) the panorama is the light from all around: a path that leaves the
  // world takes what the panorama shows that way, and where a path stops the place gets the light of the half it faces.
  // n, d: kernel text, in front of the camera. Without it both are the one colour "soft", as they were.
  const lamp = c.wired('aroundLit');
  const softAt = (n) => (lamp ? `(${ambientOf(c, n)} * ${c.u('ambient')})` : 'soft');
  const softWay = (d) => (lamp ? `(${aroundOf(c, `${toView()}(p, vec4f(${d}, 0.0))`)} * ${c.u('ambient')})` : 'soft');
  // A way out of a surface that faces n, more often near n (so every way counts the same for the light it brings).
  const around = () => c.fn('pathWay', 'vec3f', () => `  let side: vec3f = normalize(cross(n, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.7)));
  return (side * cos(6.2831853 * b) + cross(n, side) * sin(6.2831853 * b)) * sqrt(a) + n * sqrt(max(1.0 - a, 0.0));`, ', n: vec3f, a: f32, b: f32');

  // The light that comes back along a ray from o0 along d0, and in w how far from the camera it met something (0: nothing,
  // and then no light either: the caller knows what is there). sharp: the first place is seen as in a mirror, with its
  // shine. The walk of a ray and the lamps stand here once, in a loop: a compiler that writes every function out where
  // it is named would hold them once per turn otherwise.
  // "bounce" of the Shade says how much of the light that shapes throw goes on: of what a path meets after its first
  // place, that part is followed and the rest is the soft light from all around, as it is without "bounce".
  const path = () => c.fn('path', 'vec4f', () => { const lit = rays.rounds.lamps(); return `${MANY}  let lens: vec4f = ${LENS(c)};
${PLACE}  let soft: vec3f = ${sky()} * ${c.u('ambient')};
  let much: f32 = ${c.has('bounce') ? `max(${c.u('bounce')}, 0.0)` : '0.0'};
  let turns: i32 = min(${PATH_TURNS}, many);
  var o: vec3f = o0;
  var d: vec3f = d0;
  var left: vec3f = vec3f(1.0);
  var got: vec3f = vec3f(0.0);
  var far: f32 = 0.0;
  for (var j: i32 = 0; j < turns; j++) {
    var t: f32 = 0.0;
    var hit: bool = false;
    for (var s: i32 = 0; s < many; s++) {
      let gap: f32 = ${sdf('o + d * t')};
      if (gap < 0.05 + 0.0005 * t) { hit = true; break; }
      t = t + gap;
      if (t > ${reach}) { break; }
    }
    if (!hit) {
      if (j > 0) { got = got + left * ${softWay('d')}; }
      break;
    }
    let place: vec3f = o + d * t;
    let face: vec3f = ${skin()}(p, place);
    let at: vec3f = ${toView()}(p, vec4f(place, 1.0));
    let n: vec3f = ${toView()}(p, vec4f(face, 0.0));
    var see: vec3f = n;
    var rough: f32 = 1.0;
    if (j == 0 && sharp) { see = ${toView()}(p, vec4f(-d, 0.0)); rough = ${c.u('rough')}; }
    let lamps: Lit = ${lit}(p, at, n, see, rough);
    let alb: vec3f = ${hue('place')};
    if (j > 0) {
      got = got + left * ${softAt('n')} * (1.0 - min(much, 1.0));
      left = left * much;
    }
    var here: vec3f = alb * lamps.lit * ${c.u('diffuse')}${rays.kit.glows ? ` + ${rays.kit.emit('place')}` : ''};
    if (j == 0) {
      far = max(lens.x - at.z, 0.0001);
      if (sharp) { here = here + lamps.shine * ${c.u('gloss')} + ${sky()} * (pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0) * ${c.u('fresnel')}); }
    }
    got = got + left * here;
    left = left * alb;
    // Where it stops, the place gets the soft light from all around: so no light is made or lost by stopping.
    if (much <= 0.0 || j == turns - 1 || max(left.x, max(left.y, left.z)) < 0.003) {
      got = got + left * ${softAt('n')};
      break;
    }
    o = place + face * 1.5;
    let a: f32 = ${seq(85, BY[2], 'y + u32(j) * 661u')};
    let b: f32 = ${seq(86, BY[3], 'y + u32(j) * 661u')};
    d = ${around()}(p, face, a, b);
  }
  return vec4f(got, far);`; }, ', o0: vec3f, d0: vec3f, sharp: bool, turn: f32, k: i32');

  // The ways a rough surface that faces n mirrors or lets through: "h" is the way it faces for ray k (as CHANCE of rays.js).
  const CHANCE = `  let al: f32 = max(rough * rough, 0.0004);
  let side: vec3f = normalize(cross(n, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.7)));
  let up: vec3f = cross(n, side);
${PLACE}  var sum: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < many; k++) {
    let a: f32 = ${seq(81, BY[0])};
    let b: f32 = 6.2831853 * ${seq(82, BY[1])};
    let up2: f32 = (1.0 - a) / (1.0 + (al * al - 1.0) * a);
    let wide: f32 = sqrt(max(1.0 - up2, 0.0));
    let h: vec3f = side * (cos(b) * wide) + up * (sin(b) * wide) + n * sqrt(up2);
`;

  // What a sharp mirror or clear glass shows is one ray, and live the place it meets stands in the soft light from all
  // around. This is what that place gets more (or less) than that from the shapes around it: paths from there on, as
  // "spread" sends from a place that is seen itself. Zero where the ray meets nothing, and without "bounce".
  const beyond = () => c.fn('beyond', 'vec3f', () => `${MANY}${PLACE}  let much: f32 = ${c.has('bounce') ? `max(${c.u('bounce')}, 0.0)` : '0.0'};
  if (much <= 0.0) { return vec3f(0.0); }
  let soft: vec3f = ${sky()} * ${c.u('ambient')};
  var t: f32 = 0.0;
  var hit: bool = false;
  for (var s: i32 = 0; s < many; s++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { hit = true; break; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
  if (!hit) { return vec3f(0.0); }
  let place: vec3f = o + d * t;
  let face: vec3f = ${skin()}(p, place);
  let begin: vec3f = place + face * 1.5;
  var sum: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < paths; k++) {
    let a: f32 = ${seq(87, BY[0])};
    let b: f32 = ${seq(88, BY[1])};
    let met: vec4f = ${path()}(p, begin, ${around()}(p, face, a, b), false, turn, k);
    if (met.w > 0.0) { sum = sum + min(met.rgb, vec3f(8.0)) * much - ${softAt(`${toView()}(p, vec4f(face, 0.0))`)} * min(much, 1.0); }
  }
  return ${hue('place')} * sum / f32(paths);`, ', o: vec3f, d: vec3f, paths: i32, turn: f32');

  return {
    // For the ray off a sharp mirror (o, d: kernel text) and the one bent into clear glass (bend: text that leaves "o"
    // and "d", as rounds.bend of rays.js): kernel text for what the place they meet gets from the shapes around it.
    sharp: () => c.fn('seenSharp', 'vec3f', () => { const [o, d] = rays.rounds.aim(); return `  return ${beyond()}(p, ${o}, ${d}, ${SEEN_RAYS}, turn);`; }, ', at: vec3f, n: vec3f, see: vec3f, turn: f32'),
    pane: () => c.fn('seenPane', 'vec3f', () => `${rays.rounds.many}${rays.rounds.bend(false)}  return ${beyond()}(p, o, d, ${SEEN_RAYS}, turn);`, ', at: vec3f, n: vec3f, see: vec3f, turn: f32'),
    // Off a matte mirror; what meets nothing sees what is all around.
    scatter: () => c.fn('scatterPath', 'vec4f', () => `  let o: vec3f = ${toWorld()}(p, vec4f(at + n * 1.5, 1.0));
${CHANCE}    var d: vec3f = reflect(-see, h);
    if (dot(d, n) < 0.0) { d = d - n * (2.0 * dot(d, n)); }
    let met: vec4f = ${path()}(p, o, ${toWorld()}(p, vec4f(d, 0.0)), true, turn, k);
    sum = sum + vec4f(select(${aroundOf(c, 'd')}, min(met.rgb, vec3f(8.0)), met.w > 0.0), 1.0);
  }
  return sum / f32(many);`, ', at: vec3f, n: vec3f, see: vec3f, rough: f32, many: i32, turn: f32'),
    // Through matte glass: into it, through the shape when it is one of the world, and out. next: from how far on
    // something else hides the world. miss: kernel text for what a ray sees that meets nothing.
    milky: (miss) => c.fn('milkyPath', 'vec4f', () => `${rays.kit.index0()}
  let into: vec3f = ${toWorld()}(p, vec4f(at - n * 1.5, 1.0));
  let body: bool = ${sdf('into')} < 0.0;
${MANY.replace('let many', 'let steps')}${CHANCE}${rays.kit.spectral(seq(87, 0.3819660))}    var v: vec3f = refract(-see, h, 1.0 / index);
    if (dot(v, n) > -0.01) { v = refract(-see, n, 1.0 / index); }
    var d: vec3f = ${toWorld()}(p, vec4f(v, 0.0));
    var o: vec3f = into;
    if (body) {
      var t: f32 = 0.0;
      for (var j: i32 = 0; j < steps; j++) {
        let gap: f32 = -${sdf('o + d * t')};
        if (gap < 0.05) { break; }
        t = t + max(gap, 0.25);
      }
      let end: vec3f = o + d * t;
      let out2: vec3f = ${skin()}(p, end);
      let e: vec3f = refract(d, -out2, index);
      if (dot(e, e) > 0.01) { d = e; } // what cannot leave would bounce around inside: it goes straight on here
      o = end + out2 * 1.5;
    }
    let met: vec4f = ${path()}(p, o, d, true, turn, k);
    if (met.w > 0.0 && met.w < next) { sum = sum + ${rays.kit.banded('vec4f(min(met.rgb, vec3f(8.0)), 1.0)')}; }${miss ? ` else { sum = sum + ${rays.kit.banded(miss)}; }` : ''}
  }
  return sum / f32(many);`, ', at: vec3f, n: vec3f, see: vec3f, rough: f32, many: i32, next: f32, bend: f32, turn: f32'),
    // From shape to shape: paths all around, more of them where the surface faces. w: how much of them met something;
    // the rest sees what is all around, which the Shade adds itself.
    spread: () => c.fn('spreadPath', 'vec4f', () => `  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  let begin: vec3f = ${toWorld()}(p, vec4f(at, 1.0)) + m * 1.5;
${PLACE}  var sum: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < many; k++) {
    let a: f32 = ${seq(83, BY[0])};
    let b: f32 = ${seq(84, BY[1])};
    let met: vec4f = ${path()}(p, begin, ${around()}(p, m, a, b), false, turn, k);
    sum = sum + vec4f(min(met.rgb, vec3f(8.0)), select(0.0, 1.0, met.w > 0.0));
  }
  return sum / f32(many);`, ', at: vec3f, n: vec3f, many: i32, turn: f32'),
  };
}
