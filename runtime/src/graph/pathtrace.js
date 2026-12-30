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

// One number from 0 to 1 for ray k of pass "turn": the rays of one pass a row that fills the room evenly (an additive
// recurrence), shifted by chance per place and per pass. (Once the passes went on along that one row: every number of a
// path then came from the same row, so the turns of a path went together and its light settled on a mean of its own per
// place: a grain that no number of passes took out. Shifted anew every pass, the passes average to the light itself.)
const seq = (salt, by, y = 'y') => `fract(rnd(x, ${y}, ${salt}u + u32(turn) * 7919u) + f32(k) * ${by.toFixed(7)})`;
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
${rays.kit.triFirst().replace(/^(?=.)/gm, '  ')}    var t: f32 = 0.0;
    var hit: bool = false;
    for (var s: i32 = 0; s < many; s++) {
      let gap: f32 = ${sdf('o + d * t')};
      if (gap < 0.05 + 0.0005 * t) { hit = true; break; }
      t = t + gap;
      if (t > ${reach}) { break; }
    }
${rays.kit.triAfter().replace(/^(?=.)/gm, '  ')}    if (!hit) {
      if (j > 0) { got = got + left * ${softWay('d')}; }
      break;
    }
    let place: vec3f = o + d * t;
    let face: vec3f = ${rays.kit.triFace('place')};
    let at: vec3f = ${toView()}(p, vec4f(place, 1.0));
    let n: vec3f = ${toView()}(p, vec4f(face, 0.0));
    var see: vec3f = n;
    var rough: f32 = 1.0;
    if (j == 0 && sharp) { see = ${toView()}(p, vec4f(-d, 0.0)); rough = ${rays.kit.triRough('place') ?? c.u('rough')}; }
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

  // The same for a world of shapes that say where a ray meets them (exact.js). Nothing is walked: every round of the loop
  // asks once where the ray goes, so the world stands in the kernel once. Three things come with it.
  // A shape with a material of its own is what it is for the path too: a metal mirrors on (as dull as its "rough"), glass
  // lets the path in, tints it by how far it goes through, and out again; anything else scatters as before.
  // A shape that glows is a lamp: every place that scatters asks one place on it for its light (one ray more, "ask"), in
  // place of waiting until a path meets it by chance. Such a shape then only counts when it is met off a mirror or
  // through glass, so its light is never counted twice.
  // n0: the way the surface faces that the path starts on, to ask the lamps there too; zero for none.
  const EPS = '0.02';
  const pathExact = () => c.fn('path', 'vec4f', () => {
    const lit = rays.rounds.lamps(), K = rays.kit, look = K.material(), nee = K.lamps(), thick = c.has('reach') ? c.u('reach') : '(80.0 / U.cell)';
    const nth = 'y + nth * 661u';
    const mist = c.misty('world') ? c.vol('world', 'heat') : '';
    // Shapes in shapes ("index" of a Shape 3D): the path knows what it is in, as the live ray through glass does (rounds.bend, rays.js).
    const nests = c.dense('world'), medium = nests ? c.volRay('world', 'medium') : '';
    return `${MANY}  let lens: vec4f = ${LENS(c)};
${PLACE}  let soft: vec3f = ${sky()} * ${c.u('ambient')};
  let much: f32 = ${c.has('bounce') ? `max(${c.u('bounce')}, 0.0)` : '0.0'};
  let turns: i32 = min(${PATH_TURNS}, many);
  let rounds: i32 = 3 * turns;
  let index: f32 = ${index()};
  var o: vec3f = o0;
  var d: vec3f = d0;
  var o2: vec3f = o0;
  var d2: vec3f = d0;
  var left: vec3f = vec3f(1.0);
  var got: vec3f = vec3f(0.0);
  var far: f32 = 0.0;
  var j: i32 = 0;
  var nth: u32 = 0u;
  var mirrored: bool = sharp;
  var asks: bool = ${nee ? '!sharp && dot(n0, n0) > 0.5' : 'false'};
  var toLamp: bool = false;
  var stop: bool = false;
  var base: vec3f = vec3f(1.0);
  var pend: vec3f = vec3f(0.0);
  var want: f32 = 0.0;
  var faces: vec3f = n0;
${nests ? '  var dense: f32 = 1.0;\n  var under: f32 = 1.0;\n  var tintIn: vec3f = vec3f(1.0);\n  var tintUnder: vec3f = vec3f(1.0);\n' : ''}  for (var s: i32 = 0; s < rounds; s++) {
    o = o2;
    d = d2;
${nee ? `    if (asks) {
      asks = false;
      let spot: vec4f = ${K.lamp()}(o2, vec3f(${seq(91, BY[0], nth)}, ${seq(92, BY[1], nth)}, ${seq(93, BY[2], nth)}));
      let v: vec3f = spot.xyz - o2;
      want = max(length(v), 0.0001);
      let facing: f32 = dot(faces, v / want);
      if (spot.w > 0.0 && facing > 0.0) {
        pend = base * (facing * spot.w / (3.14159265 * max(want * want, 1.0)));
        d = v / want;
        toLamp = true;
      } else if (stop) { break; }
    }
` : ''}    let met: vec4f = ${K.hit()}(o, d);
    let hit: bool = met.x >= 0.0 && met.x < ${reach};
    let place: vec3f = o + d * max(met.x, 0.0);
${K.glows ? `    var shines: vec3f = vec3f(0.0);
    if (hit) { shines = ${K.emit('place')}; }
` : ''}${nee ? `    if (toLamp) {
      // (the light of that place on the lamp, when nothing stands in between)
      if (hit && abs(met.x - want) < 0.05 + 0.002 * want) { got = got + pend * shines * max(-dot(met.yzw, d), 0.0); }
      toLamp = false;
      if (stop) { break; }
      continue;
    }
` : ''}    if (!hit) {
      if (j > 0) { got = got + left * ${softWay('d')}; }
      break;
    }
    var face: vec3f = met.yzw;
    let alb: vec3f = ${hue('place')};
${nests ? `    let next: vec4f = ${medium}(o, d);
    let its: f32 = select(index, next.w, next.w >= 1.0);
    if (dense > 1.0001) { left = left * pow(clamp(tintIn, vec3f(0.001), vec3f(1.0)), vec3f(met.x / max(${thick}, 0.0001))); }
` : ''}${look ? `    var own: vec4f = ${look}(place);
    if (own.y <= 0.0) { own = vec4f(0.0); }
` : '    let own: vec4f = vec4f(0.0);\n'}    if (dot(face, d) > 0.0) {
      // The ray comes from inside a shape. Out of glass: tinted by how far it went, and bent; what cannot leave is mirrored back in.
      if (own.w > 0.0) {
${mist ? `        // A mist inside ("mist" of the shape): the path may lose its way before it is out. How far it gets is drawn by
        // chance, a quarter of "reach" at a mist of 1; there it goes on in any direction, in the colour of the shape.
        let fog: f32 = ${mist}(place - face * 0.5).y;
        let free: f32 = -log(max(1.0 - ${seq(97, BY[0], nth)}, 0.0001)) * 0.25 * ${thick} / max(fog, 0.0001);
        if (fog > 0.001 && free < met.x) {
          nth = nth + 1u;
          left = left * pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f(free / max(${thick}, 0.0001))) * alb;
          let up1: f32 = 1.0 - 2.0 * ${seq(98, BY[1], nth)};
          let round1: f32 = 6.2831853 * ${seq(99, BY[2], nth)};
          o2 = o + d * free;
          d2 = vec3f(sqrt(max(1.0 - up1 * up1, 0.0)) * vec2f(cos(round1), sin(round1)), up1);
          mirrored = true; // (no lamp is asked from inside the shape: the path has to find it)
          // (not counted as a turn: a thick mist takes many, and the number of rounds ends the path)
          if (max(left.x, max(left.y, left.z)) < 0.003) { break; }
          continue;
        }
` : ''}${nests ? `        if (dense <= 1.0001) {
          // (a path that began inside a shape: this is the one it was in)
          dense = its;
          left = left * pow(clamp(next.rgb, vec3f(0.001), vec3f(1.0)), vec3f(met.x / max(${thick}, 0.0001)));
        }
        if (abs(its - dense) > 0.001) {
          // Out of the shape around the one it is in: nothing changes for the path.
          under = 1.0;
          tintUnder = vec3f(1.0);
          d2 = d;
          o2 = place + face * ${EPS};
          continue;
        }
        let e: vec3f = refract(d, -face, dense / under);
        if (dot(e, e) > 0.01) {
          d2 = e;
          o2 = place + face * ${EPS};
          dense = under;
          tintIn = tintUnder;
          under = 1.0;
          tintUnder = vec3f(1.0);
        } else { d2 = reflect(d, -face); o2 = place - face * ${EPS}; }
        continue;` : `        left = left * pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f(met.x / max(${thick}, 0.0001)));
        let e: vec3f = refract(d, -face, index);
        if (dot(e, e) > 0.01) { d2 = e; o2 = place + face * ${EPS}; } else { d2 = reflect(d, -face); o2 = place - face * ${EPS}; }
        continue;`}
      }
      face = -face;
    }
    nth = nth + 1u;
    let at: vec3f = ${toView()}(p, vec4f(place, 1.0));
    let n: vec3f = ${toView()}(p, vec4f(face, 0.0));
    // What the shape is here, for this path: a metal as often as it is one, glass as often as it is clear, else matte.
    let lot: f32 = ${seq(89, BY[1], nth)};
    let metal: bool = lot < own.z;
    let glass: bool = !metal && lot < own.z + (1.0 - own.z) * own.w;
    var see: vec3f = n;
    var rough: f32 = 1.0;
    if (metal || glass) { see = ${toView()}(p, vec4f(-d, 0.0)); rough = own.y; }
    if (j == 0 && sharp && !metal && !glass) { see = ${toView()}(p, vec4f(-d, 0.0)); rough = ${c.u('rough')}; }
    let lamps: Lit = ${lit}(p, at, n, see, rough);
    if (j == 0) { far = max(lens.x - at.z, 0.0001); }
    if (metal || glass) {
      // The way this bit of the surface faces, by how rough it is (as CHANCE below).
      let al: f32 = max(own.y * own.y, 0.0004);
      let a: f32 = ${seq(94, BY[2], nth)};
      let b: f32 = 6.2831853 * ${seq(95, BY[3], nth)};
      let up2: f32 = (1.0 - a) / (1.0 + (al * al - 1.0) * a);
      let wide: f32 = sqrt(max(1.0 - up2, 0.0));
      let side: vec3f = normalize(cross(face, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(face.y) > 0.7)));
      let h: vec3f = side * (cos(b) * wide) + cross(face, side) * (sin(b) * wide) + face * sqrt(up2);
      let rim: f32 = pow(1.0 - clamp(-dot(d, face), 0.0, 1.0), 5.0);
      var back: vec3f = reflect(d, h);
      if (dot(back, face) < 0.0) { back = back - face * (2.0 * dot(back, face)); }
      if (metal) {
        left = left * (alb + (vec3f(1.0) - alb) * rim);
        got = got + left * lamps.shine * own.x;
        d2 = back;
        o2 = place + face * ${EPS};
      } else {
        got = got + left * lamps.shine * own.x;
${nests ? `        let ratio: f32 = its / dense;
        let straight: f32 = (ratio - 1.0) * (ratio - 1.0) / ((ratio + 1.0) * (ratio + 1.0));
        let bent: vec3f = refract(d, h, 1.0 / ratio);
` : `        let straight: f32 = (index - 1.0) * (index - 1.0) / ((index + 1.0) * (index + 1.0));
        let bent: vec3f = refract(d, h, 1.0 / index);
`}        if (${seq(96, BY[0], nth)} < straight + (1.0 - straight) * rim || dot(bent, bent) < 0.01 || dot(bent, face) > 0.0) {
          d2 = back;
          o2 = place + face * ${EPS};
        } else {
          d2 = bent;
          o2 = place - face * ${EPS};
${nests ? '          under = dense;\n          tintUnder = tintIn;\n          dense = its;\n          tintIn = next.rgb;\n' : ''}        }
      }
      mirrored = true;
      j = j + 1;
      if (j >= turns) { got = got + left * ${softWay('d2')}; break; }
      continue;
    }
    if (j > 0) {
      got = got + left * ${softAt('n')} * (1.0 - min(much, 1.0));
      left = left * much;
    }
    var here: vec3f = alb * lamps.lit * ${c.u('diffuse')};
${K.glows ? `    if (${nee ? 'mirrored' : 'true'}) { here = here + shines; }
` : ''}    if (j == 0 && sharp) { here = here + lamps.shine * ${c.u('gloss')} + ${sky()} * (pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0) * ${c.u('fresnel')}); }
    got = got + left * here;
    left = left * alb;
    mirrored = false;
    // Where it stops, the place gets the soft light from all around: so no light is made or lost by stopping.
    stop = much <= 0.0 || j == turns - 1 || max(left.x, max(left.y, left.z)) < 0.003;
    if (stop) { got = got + left * ${softAt('n')}; }
    o2 = place + face * ${EPS};
${nee ? `    if (much > 0.0) { asks = true; base = left * much; faces = face; }
    if (stop && !asks) { break; }
` : '    if (stop) { break; }\n'}    d2 = ${around()}(p, face, ${seq(85, BY[2], nth)}, ${seq(86, BY[3], nth)});
    j = j + 1;
  }
  return vec4f(got, far);`; }, ', o0: vec3f, d0: vec3f, sharp: bool, turn: f32, k: i32, n0: vec3f');
  // Which of the two a world gets, and how it is called. n0: kernel text.
  const exact = rays.kit.exact;
  const pathOf = (o, d, sharp, n0 = 'vec3f(0.0)') => (exact ? `${pathExact()}(p, ${o}, ${d}, ${sharp}, turn, k, ${n0})` : `${path()}(p, ${o}, ${d}, ${sharp}, turn, k)`);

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
  const beyond = () => c.fn('beyond', 'vec3f', () => (exact ? `${MANY}${PLACE}  let much: f32 = ${c.has('bounce') ? `max(${c.u('bounce')}, 0.0)` : '0.0'};
  if (much <= 0.0) { return vec3f(0.0); }
  let soft: vec3f = ${sky()} * ${c.u('ambient')};
  let first: vec4f = ${rays.kit.hit()}(o, d);
  if (first.x < 0.0 || first.x > ${reach}) { return vec3f(0.0); }
  let place: vec3f = o + d * first.x;
  let face: vec3f = first.yzw * select(1.0, -1.0, dot(first.yzw, d) > 0.0);
  let begin: vec3f = place + face * ${EPS};
  var sum: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < paths; k++) {
    let a: f32 = ${seq(87, BY[0])};
    let b: f32 = ${seq(88, BY[1])};
    let met: vec4f = ${pathOf('begin', `${around()}(p, face, a, b)`, 'false', 'face')};
    sum = sum + min(met.rgb, vec3f(8.0)) * much;
    if (met.w > 0.0) { sum = sum - ${softAt(`${toView()}(p, vec4f(face, 0.0))`)} * min(much, 1.0); }
  }
  return ${hue('place')} * sum / f32(paths);` : `${MANY}${PLACE}  let much: f32 = ${c.has('bounce') ? `max(${c.u('bounce')}, 0.0)` : '0.0'};
  if (much <= 0.0) { return vec3f(0.0); }
  let soft: vec3f = ${sky()} * ${c.u('ambient')};
${rays.kit.triFirst()}  var t: f32 = 0.0;
  var hit: bool = false;
  for (var s: i32 = 0; s < many; s++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { hit = true; break; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
${rays.kit.triAfter()}  if (!hit) { return vec3f(0.0); }
  let place: vec3f = o + d * t;
  let face: vec3f = ${rays.kit.triFace('place')};
  let begin: vec3f = place + face * 1.5;
  var sum: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < paths; k++) {
    let a: f32 = ${seq(87, BY[0])};
    let b: f32 = ${seq(88, BY[1])};
    let met: vec4f = ${path()}(p, begin, ${around()}(p, face, a, b), false, turn, k);
    if (met.w > 0.0) { sum = sum + min(met.rgb, vec3f(8.0)) * much - ${softAt(`${toView()}(p, vec4f(face, 0.0))`)} * min(much, 1.0); }
  }
  return ${hue('place')} * sum / f32(paths);`), ', o: vec3f, d: vec3f, paths: i32, turn: f32');

  // A mist in the clear shape the eye looks into ("mist" of a Shape 3D): w is the part of the view that is lost in it over
  // the way through (the Shade dims what is seen through the shape by the same part, shade.js), rgb the light that
  // the mist sends to the eye instead: from places along that way, paths in any direction, in the colour of the shape.
  const mistSeen = () => c.fn('mistSeen', 'vec4f', () => `${PLACE}  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  let o: vec3f = ${toWorld()}(p, vec4f(at, 1.0)) - m * 1.5;
  let fog: f32 = ${c.vol('world', 'heat')}(o).y;
  let way: f32 = ${rays.inside()}(p, at, n, see);
  if (fog <= 0.001 || way <= 0.0) { return vec4f(0.0); }
  let d: vec3f = refract(${toWorld()}(p, vec4f(-see, 0.0)), m, 1.0 / ${index()});
  let lost: f32 = 1.0 - exp(-4.0 * fog * (way + 1.5) / max(${c.has('reach') ? c.u('reach') : '(80.0 / U.cell)'}, 0.0001));
  var sum: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < ${SEEN_RAYS}; k++) {
    let along: f32 = ${seq(71, BY[0])};
    let up1: f32 = 1.0 - 2.0 * ${seq(72, BY[1])};
    let round1: f32 = 6.2831853 * ${seq(73, BY[2])};
    let met: vec4f = ${pathOf('o + d * (way * along)', 'vec3f(sqrt(max(1.0 - up1 * up1, 0.0)) * vec2f(cos(round1), sin(round1)), up1)', 'true')};
    sum = sum + min(met.rgb, vec3f(3.0)); // (a path that finds the lamp straight through the glass is rare and bright: kept low, for a calm picture)
  }
  return vec4f(${hue('o')} * sum * (lost / ${SEEN_RAYS}.0), lost);`, ', at: vec3f, n: vec3f, see: vec3f, turn: f32');

  return {
    // For the ray off a sharp mirror (o, d: kernel text) and the one bent into clear glass (bend: text that leaves "o"
    // and "d", as rounds.bend of rays.js): kernel text for what the place they meet gets from the shapes around it.
    sharp: () => c.fn('seenSharp', 'vec3f', () => { const [o, d] = rays.rounds.aim(); return `  return ${beyond()}(p, ${o}, ${d}, ${SEEN_RAYS}, turn);`; }, ', at: vec3f, n: vec3f, see: vec3f, turn: f32'),
    pane: () => c.fn('seenPane', 'vec3f', () => `${rays.rounds.many}${rays.rounds.bend(false)}${exact && c.misty('world') ? `  let fogged: vec4f = ${mistSeen()}(p, at, n, see, turn);
  return ${beyond()}(p, o, d, ${SEEN_RAYS}, turn) * (1.0 - fogged.w) + fogged.rgb;` : `  return ${beyond()}(p, o, d, ${SEEN_RAYS}, turn);`}`, ', at: vec3f, n: vec3f, see: vec3f, turn: f32'),
    // Off a matte mirror; what meets nothing sees what is all around.
    scatter: () => c.fn('scatterPath', 'vec4f', () => `  let o: vec3f = ${toWorld()}(p, vec4f(at + n * 1.5, 1.0));
${CHANCE}    var d: vec3f = reflect(-see, h);
    if (dot(d, n) < 0.0) { d = d - n * (2.0 * dot(d, n)); }
    let met: vec4f = ${pathOf('o', `${toWorld()}(p, vec4f(d, 0.0))`, 'true')};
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
    let met: vec4f = ${pathOf('o', 'd', 'true')};
    if (met.w > 0.0 && met.w < next) { sum = sum + ${rays.kit.banded('vec4f(min(met.rgb, vec3f(8.0)), 1.0)')}; }${miss ? ` else { sum = sum + ${rays.kit.banded(miss)}; }` : ''}
  }
  return sum / f32(many);`, ', at: vec3f, n: vec3f, see: vec3f, rough: f32, many: i32, next: f32, bend: f32, turn: f32'),
    // From shape to shape: paths all around, more of them where the surface faces. w: how much of them met something;
    // the rest sees what is all around, which the Shade adds itself.
    spread: () => c.fn('spreadPath', 'vec4f', () => `  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  let begin: vec3f = ${toWorld()}(p, vec4f(at, 1.0)) + m * ${exact ? '0.5' : '1.5'};
${PLACE}  var sum: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < many; k++) {
    let a: f32 = ${seq(83, BY[0])};
    let b: f32 = ${seq(84, BY[1])};
    let met: vec4f = ${pathOf('begin', `${around()}(p, m, a, b)`, 'false', 'm')};
    sum = sum + vec4f(min(met.rgb, vec3f(8.0)), select(0.0, 1.0, met.w > 0.0));
  }
  return sum / f32(many);`, ', at: vec3f, n: vec3f, many: i32, turn: f32'),
  };
}
