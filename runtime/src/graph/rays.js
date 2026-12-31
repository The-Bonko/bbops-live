// bbops live — the rays of a Shade.
//
// What you see directly is drawn by the video card. From there a Shade can send rays into the volume in its input
// "world": to every lamp (is something in between?), along the mirror direction, and bent into a clear surface. A ray
// walks over the distance of the volume (its row "sdf"), the same way a Volume Surface looks at it. So rays only ever
// hit that volume: the surfaces on the wires, points and the picture in "behind" are not in it.
//
// With "matte" the rays of the mirror and through glass do scatter by chance (lightmemory.js makes a quiet picture of them).
// Nothing else is left to chance: one ray each way, a soft shadow out of the distance it passes things at, no noise and no
// memory. The same step gives the same picture. How many steps a ray may take goes with the quality (U.shadow).
// A ray to a lamp looks back at the nearest it passed (lampwalk.js), or a soft shadow shows ripples.
//
// A Shade without a wire into "world" never comes here and keeps the kernel it had.

import { SURFACE_SLOTS, VIEW_PARTS, ambientOf, aroundOf, lightOf, metallic, panesOf, straightOf } from './shade.js';
import { boxOf } from './box.js';
import { CAST_FIND, CAST_MAP, CAST_RAYS } from './caustics.js';
import { SMOKE_LAMPS, smokeMapLens } from './smokemap.js';
import { AROUND, LAMP_WALK } from './lampwalk.js';

// A Render: how far over the lamp a ray is sent (of how wide it is), and how wide an edge the one ray still finds itself.
const LAMP_SPREAD = '1.0', LAMP_KEEP = '0.12';
// The same for the sixteen rays of a block of pixels (soft shadows: whole lamp).
const SOFT_SPREAD = '0.9', SOFT_KEEP = '0.3';

// With a Fog behind the Shade (fog.js wires its air into "fogAir"): what a ray shows after "far" cells of that air. Less of
// it is left, and the colour of the air comes in its place. Without a Fog the text is the colour itself.
export const inAir = (c, colour, far) => (c.wired('fogAir') ? `${c.fn('inAir', 'vec3f', () => `  let air: vec4f = ${c.in('fogAir')};
  return mix(${lightOf(c, 'air.rgb')}, colour, exp(-air.w * max(far, 0.0)));`, ', colour: vec3f, far: f32')}(p, ${colour}, ${far})` : colour);

const CENTRE = 'vec3f(U.grid * 0.5, 0.0)';
// A place on a shape with a space of its own (the row "own" of a volume), as the memory of light keeps it: its x lies
// this far to the right, so it is never taken for a place of the world. Past OWN_SIDE it is such a place.
export const OWN_SHIFT = 65536, OWN_SIDE = 32768;
// Two shapes are told apart by their number (the row "id" of a volume): the place of shape n lies OWN_BAND * (n mod 16)
// further down, and a place in a space of its own stays well within half a band. ownKind: 0 for a place of the world,
// else 1 + that band, as kernel text for a place v.
export const OWN_BAND = 8192;
export const ownShift = (c, at) => `vec3f(${OWN_SHIFT}.0, ${OWN_BAND}.0 * fract(${c.vol('world', 'id')}(${at}).x / 16.0) * 16.0, 0.0)`;
export const ownKind = (v) => `(step(${OWN_SIDE}.0, ${v}.x) * (1.0 + floor(${v}.y / ${OWN_BAND}.0 + 0.5)))`;

// lamps(rough): kernel text that lights n at "at" seen from "see" into lit and shine (lampText of shade.js).
export function raysOf(c, lamps) {
  const sdf = (at) => `${c.vol('world')}(${at}).x`;
  // The distance at a stop of a walk to a lamp. Dents make it smaller than it is, and by that alone a surface would lie in a
  // haze of its own shadow: "real" is about how far it really is, for how much of the lamp is seen.
  const leans = c.leans('world');
  const gapAt = (at) => (leans ? `    let there: vec4f = ${c.vol('world')}(${at});
    let gap: f32 = there.x;
    let real: f32 = select(gap, there.z, there.y > 0.5);
` : `    let gap: f32 = ${sdf(at)};
`);
  // How near the world is at a place, for the occlusion. A Volume Noise on "tight" says about how far its skin really is;
  // the value a ray may walk by is many times less there, and read as a distance every place would be shut in.
  const told = leans && !!c.told?.('world');
  const nearAt = (at) => (told ? `${c.fn('nearAt', 'f32', () => `  let there: vec4f = ${c.vol('world')}(at);
  return select(there.x, there.z, there.y > 0.5);`, ', at: vec3f')}(p, ${at})` : sdf(at));
  // A world with such a noise is full of small holes, and a ray to a lamp that is inside it is never deep inside: the
  // skin of some hole is always near. Read as "how much of the lamp is seen" that is half a lamp, and the looks around the
  // ray find a hole at once, so a ball of noise cast a shadow in patches. So there the way a ray went through the solid
  // counts as well: as much of it as half the lamp is wide there, and the lamp is gone (less of it: a part of the lamp).
  // And such a ray gets twice the steps, as a ray of the camera does through a shape with dents.
  const SUNK = { vars: '  var sunk: f32 = 0.0;\n  var trod: f32 = 1.0;\n', stop: `    if (walking && ring < 0) {
      if (real < 0.0) { sunk = sunk + max(t - trod, 0.0); }
      trod = t;
      open = min(open, 1.0 - 2.0 * sunk / (0.5 * (wide * t + 0.5) + 1.0));
    }
` };
  const rows = () => VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('');
  const seen = c.wired('row0');
  // Between the space in front of the camera and the space of the volume. v.w: 1 for a place, 0 for a direction.
  const toWorld = () => c.fn('toWorld', 'vec3f', () => (seen ? `${rows()}  let u: vec3f = v.xyz - vec3f(row0.w, row1.w, row2.w) * v.w;
  return row0.xyz * u.x + row1.xyz * u.y + row2.xyz * u.z + ${CENTRE} * v.w;` : `  return v.xyz + ${CENTRE} * v.w;`), ', v: vec4f');
  const toView = () => c.fn('toView', 'vec3f', () => (seen ? `${rows()}  return inView(row0, row1, row2, vec4f(v.xyz - ${CENTRE} * v.w, v.w));` : `  return v.xyz - ${CENTRE} * v.w;`), ', v: vec4f');
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loops out)
  const MANY = '  let many: i32 = max(i32(U.shadow), 16);\n';
  // (a choice of the Shade; another node that uses these rays has none)
  const pick = (k) => { try { return c.choice(k); } catch { return ''; } };
  // "rays" on exact, in a world of shapes that say where a ray meets them (exact.js): the ray off a mirror and the one
  // through glass ask that once, where they else walk the distance.
  const worked = pick('worldRays') === 'exact' && c.exact('world');
  const reach = '2.0 * (U.grid.x + U.grid.y)';
  // The colour of the world at a place: that of the shape there, or "world" where it has none.
  const tinted = c.tinted('world'), plain = lightOf(c, c.has('worldColour') ? c.u('worldColour') : 'vec3f(0.8)'), sky = () => lightOf(c, c.u('environment'));
  // The soft light from all around on what faces n (in front of the camera): with "ambient from" on around that of the panorama.
  const skyAt = (n) => ambientOf(c, n);
  const hue = (at) => (tinted ? `${c.fn('hue', 'vec3f', () => `  let own: vec4f = ${c.vol('world', 'color')}(at);
  return mix(${plain}, ${lightOf(c, 'own.rgb')}, own.w);`, ', at: vec3f')}(p, ${at})` : plain);
  // A world with a shape that glows ("glow" of a Shape 3D and others: its row "heat"): what a ray that meets it gets of
  // its light, in its colour. Nothing of this stands in a kernel of a world that has no such shape.
  const glows = c.glows('world');
  const heat = (at) => `${c.vol('world', 'heat')}(${at}).x`;
  const emit = (at) => `${c.fn('emit', 'vec3f', () => `  return ${hue('at')} * max(${heat('at')}, 0.0);`, ', at: vec3f')}(p, ${at})`;
  // "glow on rays" of a Shade: the place a ray off a mirror or through glass meets is lit by the glowing shapes too, asked
  // at four places on them (as "glow lamps: asked" does for the bounced rays), each with one ray that checks that nothing
  // is in between. Else a room lit only by a glowing shape is black in a mirror and through glass until a Render. The four
  // places are fixed per pixel, so what stands still stays still. Off by default: older graphs keep the light they had.
  const rayGlows = () => c.choice?.('glowRays') === 'asked' && c.exact('world') && glows && c.lampCount('world') > 0 && c.lampCount('world') === c.lampCount('world', true);
  const glowOn = (place, face) => (rayGlows() ? ` + ${c.fn('glowOn', 'vec3f', () => `  let x: u32 = u32(max(p.x, 0.0));
  let y: u32 = u32(max(p.y, 0.0));
  let o: vec3f = place + face * 0.1;
  var got: vec3f = vec3f(0.0);
  // (in strata: each eighth of the choice of side, and on a side each quarter of it, gets one place)
  let j: vec3f = vec3f(rnd(x, y, 91u), rnd(x, y, 92u), rnd(x, y, 93u));
  for (var k: i32 = 0; k < 8; k++) {
    let r: vec3f = vec3f((f32(k % 2) + j.x) * 0.5, (f32((k / 2) % 2) + j.y) * 0.5, (f32(k) + j.z) * 0.125);
    let spot: vec4f = ${c.volRay('world', 'lamp')}(o, r);
    let v: vec3f = spot.xyz - o;
    let want: f32 = max(length(v), 0.0001);
    let e: vec3f = v / want;
    let leave: f32 = dot(face, e);
    if (spot.w > 0.0 && leave > 0.0) {
      let reached: vec4f = ${c.volRay('world', 'hit')}(o, e);
      if (reached.x >= 0.0 && abs(reached.x - want) < 0.05 + 0.002 * want) {
        let into: f32 = max(-dot(reached.yzw, e), 0.0);
        got = got + ${emit('o + e * reached.x')} * (leave * into * spot.w / (3.14159265 * max(want * want, 1.0)));
      }
    }
  }
  return got * 0.125;`, ', place: vec3f, face: vec3f')}(p, ${place}, ${face})` : '');
  // What a ray meets may be a shape with a material of its own (the row "look" of a volume). A metal there has no colour
  // of its own in the light: it mirrors what is all around, in its colour, and white at its rim. No second ray is sent
  // for it, so a chrome ball in a chrome ball shows the studio and not the other shapes. colour: what it shows as the
  // Shade lights it; end: the place in the world; n, see: in front of the camera. A world without a material keeps its text.
  const looked = c.looked('world', true); // (only where a shape can be a metal: nothing else changes what a ray shows, see "looked" in compile.js)
  // A Mesh In whose rays meet its triangles has the metal of the material of its file where a ray met them (rayTriLook,
  // meshin.js): that is asked here without the row "look" of the world, which would write the world out once more.
  const worn = (colour, end, n, see) => (looked || tris.metal ? `${c.fn('worn', 'vec3f', () => `${tris.metal ? (c.lib('rayhue'), '') : ''}  ${tris.metal ? 'var' : 'let'} own: vec4f = ${looked ? `${c.vol('world', 'look')}(end)` : 'vec4f(0.0)'};
${tris.metal ? `  if (own.z <= 0.0 && rayTriLook.w > 0.5 && distance(end, rayTriAt) < 1.0) { own = vec4f(1.0, clamp(rayTriLook.x, 0.05, 1.0), clamp(rayTriLook.y, 0.0, 1.0), 0.0); }
` : ''}  if (own.y <= 0.0 || own.z <= 0.0) { return colour; }
  let alb: vec3f = ${hue('end')};
  let edge: f32 = pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0);
  return mix(colour, ${aroundOf(c, 'reflect(-see, n)')} * (alb + (vec3f(1.0) - alb) * edge), clamp(own.z, 0.0, 1.0));`, ', colour: vec3f, end: vec3f, n: vec3f, see: vec3f')}(p, ${colour}, ${end}, ${n}, ${see})` : colour);
  // The same for a world with colours of its own, where the colour and the look of the place are both asked: in one
  // loop, through one function (volPair), so the world stands in this kernel once and not three times. On WebGL2 a
  // coral with a chrome letter took 40 s longer to build without it. light, shine, rim: the three parts of what the
  // Shade lights it with (the colour of the world times light, plus the two others).
  const wornAt = (light, shine, rim, end, n, see) => `${c.fn('worn', 'vec3f', () => `${MANY}  var tint: vec4f = vec4f(0.0);
  var own: vec4f = vec4f(0.0);
  for (var w: i32 = 0; w < many; w++) {
    if (w >= 2) { break; }
    let row: vec4f = ${c.volPair('world')}(end, w);
    if (w == 0) { tint = row; } else { own = row; }
  }
  let alb: vec3f = mix(${plain}, ${lightOf(c, 'tint.rgb')}, tint.w);
  let colour: vec3f = alb * light + shine + rim;
  if (own.y <= 0.0 || own.z <= 0.0) { return colour; }
  let edge: f32 = pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0);
  return mix(colour, ${aroundOf(c, 'reflect(-see, n)')} * (alb + (vec3f(1.0) - alb) * edge), clamp(own.z, 0.0, 1.0));`, ', light: vec3f, shine: vec3f, rim: vec3f, end: vec3f, n: vec3f, see: vec3f')}(p, ${light}, ${shine}, ${rim}, ${end}, ${n}, ${see})`;
  // What the Shade shows of a place a ray met, in those three parts.
  const lit3 = (alb, light, shine, rim, end, n, see) => (looked && tinted ? wornAt(light, shine, rim, end, n, see) : worn(`${alb} * (${light}) + ${shine} + ${rim}`, end, n, see));
  // "rays see" on surface: a ray that meets the shape of a surface of this Shade that has a Surface shows it in the look of
  // that Surface: its gloss, rough, fresnel and metal, and its colours where a Map lays them on (surfacerig.js wires the
  // volume behind each such surface as s<k>solid, the colour as s<k>raycolor). The shape is the surface whose volume is
  // nearest to 0 at the place met. The Surface and its Maps are asked there (map.js, RAY_HIT): they answer with the
  // texture at that place, in the space of the shape when the Map lies on it. A Shade without it keeps its text.
  const owned = pick('rayLook') === 'surface' ? SURFACE_SLOTS.map((_, k) => k).filter((k) => c.wired(`s${k}solid`) && (c.wired(`s${k}look`) || c.wired(`s${k}raycolor`))) : [];
  // The surfaces among them that bend the way they face: a normal map (s<k>raynormal) or a relief (s<k>relief).
  const bending = owned.filter((k) => c.wired(`s${k}raynormal`) || c.wired(`s${k}relief`));
  const shadeLook = () => `vec4f(${c.u('gloss', undefined, 'middle')}, ${c.u('rough', undefined, 'middle')}, ${c.u('fresnel', undefined, 'middle')}, 0.0)`;
  // Which surface the place "end" (in the world) belongs to, as a number (-1: none), with its look in rayLook, rayMetal and
  // rayCol. n: which way it faces, in front of the camera.
  const seenAs = () => { c.lib('rayhit'); return c.fn('seenAs', 'f32', () => {
    // The way surface k faces at end with its normal map and its relief on it, in rayBent: the relief from its height
    // there and half a cell to the side, two ways along the surface (in the space of the shape too, with rayJx ... rayJz).
    const bent = (k) => `${c.wired(`s${k}raynormal`) ? `    let bn: vec4f = ${c.in(`s${k}raynormal`, 'p', 'end')};
    if (bn.w > 0.5 && dot(bn.xyz, bn.xyz) > 0.000001) { rayBent = vec4f(normalize(bn.xyz), 1.0); }
` : ''}${c.wired(`s${k}relief`) ? `    let base: vec3f = select(wn, rayBent.xyz, rayBent.w > 0.5);
    let t1: vec3f = normalize(cross(base, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(base.y) > 0.9)));
    let t2: vec3f = cross(base, t1);
    let o0: vec4f = rayOwn;
    var h: vec3f = vec3f(0.0);
    for (var i: i32 = 0; i < 3; i++) {
      let v: vec3f = select(select(vec3f(0.0), t1 * 0.5, i == 1), t2 * 0.5, i == 2);
      rayAt = vec4f(end + v - ${CENTRE}, 1.0);
      rayOwn = vec4f(o0.xyz + rayJx * v.x + rayJy * v.y + rayJz * v.z, o0.w);
      h = h + ${c.in(`s${k}relief`, 'p', 'end')}.x * vec3f(f32(i == 0), f32(i == 1), f32(i == 2));
    }
    rayAt = vec4f(end - ${CENTRE}, 1.0);
    rayOwn = o0;
    rayBent = vec4f(normalize(base - (t1 * (h.y - h.x) + t2 * (h.z - h.x)) / 0.5), 1.0);
` : ''}`;
    const own = (k) => { const o = c.vol(`s${k}solid`, 'own'), axis = (j) => `vec3f(${['1.0, 0.0, 0.0', '0.0, 1.0, 0.0', '0.0, 0.0, 1.0'][j]})`; return `    let o: vec4f = ${o}(end);
    if (o.w > 0.0) {
${['x', 'y', 'z'].map((a, j) => `      var j${a}: vec3f = ${o}(end + ${axis(j)}).xyz - o.xyz;
      if (abs(length(j${a}) - 1.0) > 0.01) { j${a} = o.xyz - ${o}(end - ${axis(j)}).xyz; }
`).join('')}      let t: vec3f = jx * wn.x + jy * wn.y + jz * wn.z;
      if (dot(t, t) > 0.000001) { rayOwn = o; rayOwnFace = vec4f(normalize(t), 1.0); }
      rayJx = jx;
      rayJy = jy;
      rayJz = jz;
    }
`; };
    return `  rayLook = vec4f(-1.0);
  rayMetal = 0.0;
  rayCol = vec4f(-1.0);
${bending.length ? '  rayBent = vec4f(0.0);\n  rayJx = vec3f(1.0, 0.0, 0.0);\n  rayJy = vec3f(0.0, 1.0, 0.0);\n  rayJz = vec3f(0.0, 0.0, 1.0);\n' : ''}  var near: f32 = 0.75;
  var k: i32 = -1;
${owned.map((k) => `  {
    let e: f32 = abs(${c.vol(`s${k}solid`)}(end).x);
    if (e < near) { near = e; k = ${k}; }
  }
`).join('')}  if (k < 0) { return -1.0; }
  let wn: vec3f = normalize(${toWorld()}(p, vec4f(n, 0.0)));
${owned.map((k) => `  if (k == ${k}) {
${c.wired(`s${k}rayown`) ? own(k) : ''}    rayAt = vec4f(end - ${CENTRE}, 1.0);
    rayFace = wn;
${bent(k)}${c.wired(`s${k}look`) ? `    rayLook = ${c.in(`s${k}look`, 'p', 'end')};\n` : ''}${c.wired(`s${k}metal`) ? `    rayMetal = ${c.in(`s${k}metal`, 'p', 'end')}.x;\n` : ''}${c.wired(`s${k}raycolor`) ? `    rayCol = ${c.in(`s${k}raycolor`, 'p', 'end')};\n` : ''}  }
`).join('')}  rayAt = vec4f(0.0);
  rayOwn = vec4f(0.0);
  rayOwnFace = vec4f(0.0);
  return f32(k);`;
  }, ', end: vec3f, n: vec3f'); };
  // The rough to light the place "end" with (it asks seenAs first, so seenLit after it knows that surface).
  const seenRough = (end, n) => `${c.fn('seenRough', 'f32', () => `  let k: f32 = ${seenAs()}(p, end, n);
  if (k >= 0.0 && rayLook.y >= 0.0) { return clamp(rayLook.y, 0.05, 1.0); }
  return ${plainRough('end')};`, ', end: vec3f, n: vec3f')}(p, ${end}, ${n})`;
  // What the Shade shows of that place: as before (base) where it met no such surface, else in the look of that one.
  // light: the colour times this; shine: the shine of the lamps, before the gloss.
  const seenLit = (base, light, shine, end, n, see) => `${c.fn('seenLit', 'vec3f', () => `  if (rayLook.y < 0.0 && rayCol.w < 0.0) { return base; }
  var alb: vec3f = ${hue('end')};
  if (rayCol.w > 0.0) { alb = ${lightOf(c, 'rayCol.rgb / max(rayCol.a, 0.0001)')}; }
  let look: vec4f = select(${shadeLook()}, rayLook, rayLook.y >= 0.0);
  let edge: f32 = pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0);
  let colour: vec3f = alb * light + shine * look.x + ${sky()} * (edge * look.z);
  if (rayMetal <= 0.0) { return colour; }
  return mix(colour, ${aroundOf(c, 'reflect(-see, n)')} * (alb + (vec3f(1.0) - alb) * edge), clamp(rayMetal, 0.0, 1.0));`, ', base: vec3f, light: vec3f, shine: vec3f, end: vec3f, n: vec3f, see: vec3f')}(p, ${base}, ${light}, ${shine}, ${end}, ${n}, ${see})`;
  // (four taps in a loop: so the distance of the world stands once in this function, not four times; see "rounds" below)
  const skin = () => c.fn('skin', 'vec3f', () => `  let e: vec2f = vec2f(0.5, -0.5);
  let taps: i32 = min(4, max(i32(U.shadow), 16));
  var n: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < taps; k++) {
    var v: vec3f = vec3f(e.x, e.y, e.y);
    if (k == 1) { v = vec3f(e.y, e.y, e.x); }
    if (k == 2) { v = vec3f(e.y, e.x, e.y); }
    if (k == 3) { v = vec3f(e.x, e.x, e.x); }
    n = n + v * ${sdf('at + v')};
  }
  return n / max(length(n), 0.000001);`, ', at: vec3f');

  // The part of a lamp that is seen from o, 0 to 1: the nearest the ray passes something, against how wide the lamp is
  // there. Below 0 the ray went through it; the lamp is only gone when it is that far in, so the edge of a shadow
  // lies where that of a lamp without a size would.
  // Where the ray went into a thing it looks around itself, or the lamp is never gone under a thin thing (AROUND in lampwalk.js).
  const sampled = c.wired('lampEye');
  // spread: for the part "lampDark" (soft shadows: whole lamp): every pixel of a block of four by four goes to another
  // place on the lamp, and lampSoft (lightmemory.js) takes the mean over such a block. So one ray per pixel gives the
  // shadow of sixteen, also while it plays; a picture that stands still goes on from there.
  const lampTurn = (k, spread = false) => (spread ? `    let px${k}: vec2f = floor(max(p, vec2f(0.0)) * U.cell * U.render / U.view);
    let turn${k}: f32 = (px${k}.x - 4.0 * floor(px${k}.x * 0.25)) + 4.0 * (px${k}.y - 4.0 * floor(px${k}.y * 0.25)) + 0.5 + ${k}.0 * 7.0${sampled ? ` + 16.0 * max(${c.in('lampEye', 'vec2f(4.5, 0.5)')}.w, 0.0)` : ''};
    var way${k}: vec3f = l${k}.xyz;
    var wide${k}: f32 = 0.02 + 0.5 * max(lc${k}.x, 0.0);
    {
      let side${k}: vec3f = normalize(cross(way${k}, vec3f(0.31, 0.92, 0.23)));
      let round${k}: f32 = 6.2831853 * fract(turn${k} * 0.7548777);
      let out${k}: f32 = sqrt(fract(turn${k} * 0.5698403)) * wide${k} * ${SOFT_SPREAD};
      way${k} = normalize(way${k} + (side${k} * cos(round${k}) + cross(way${k}, side${k}) * sin(round${k})) * out${k});
      wide${k} = wide${k} * ${SOFT_KEEP};
    }
` : sampled ? `    let turn${k}: f32 = ${c.in('lampEye', 'vec2f(4.5, 0.5)')}.w + ${k}.0 * 7.0;
    var way${k}: vec3f = l${k}.xyz;
    var wide${k}: f32 = 0.02 + 0.5 * max(lc${k}.x, 0.0);
    if (turn${k} > ${k}.0 * 7.0 + 0.5) {
      let side${k}: vec3f = normalize(cross(way${k}, vec3f(0.31, 0.92, 0.23)));
      let round${k}: f32 = 6.2831853 * fract(turn${k} * 0.7548777);
      let out${k}: f32 = sqrt(fract(turn${k} * 0.5698403)) * wide${k} * ${LAMP_SPREAD};
      way${k} = normalize(way${k} + (side${k} * cos(round${k}) + cross(way${k}, side${k}) * sin(round${k})) * out${k});
      wide${k} = wide${k} * ${LAMP_KEEP};
    }
` : '');
  const lampWay = (k, spread = false) => `${toWorld()}(p, vec4f(${sampled || spread ? `way${k}` : `l${k}.xyz`}, 0.0))`;
  const lampWide = (k, spread = false) => (sampled || spread ? `wide${k}` : `0.02 + 0.5 * max(lc${k}.x, 0.0)`);
  // "shadow rays" on scan: the distance of the world is not trusted for how far a ray to the lamp may go (a steep noise says
  // more than is true, and a ray that believes it lands in the rock in rings). A step is then never longer than a set length
  // that grows with how far the ray is, another part of it for every pixel and every step, so what is left is fine grain.
  const scanned = pick('shadowRays') === 'scan';
  // (told: in and near such a noise the value a ray may walk by is next to nothing, and a ray to a lamp is out of steps
  // before it is through the holes: there it goes as far as the skin really is inside, and half of that outside)
  const stepOf = told ? 'max(abs(gap), select(0.5 * real, -real, real < 0.0))' : 'abs(gap)';
  const pace = scanned ? `min(clamp(${stepOf}, 0.5, 0.1 * far), (1.0 + 0.15 * t) * (0.75 + 0.5 * fract(grainy + f32(k) * 0.618034)))` : `clamp(${stepOf}, 0.5, 0.1 * far)`;
  // "shadow rays" on exact, in a world that says where a ray meets it: four rays to places on the lamp, each one asked
  // once. Which places differs per pixel, so the soft edge of a wide lamp is fine grain. (Measured on 20 000 Point Spheres it
  // costs what the walk does, 8.9 against 8.1 ms.)
  const struck = pick('shadowRays') === 'exact' && c.exact('world');
  const shadow = () => c.fn('shadow', 'f32', () => (struck ? `${MANY}  let grainy: f32 = fract(52.9829189 * fract(dot(floor(p * U.cell * U.render / U.view), vec2f(0.06711056, 0.00583715))));
  let side: vec3f = normalize(cross(d, vec3f(0.31, 0.92, 0.23)));
  let up: vec3f = cross(d, side);
  var open: f32 = 0.0;
  for (var k: i32 = 0; k < min(4, many); k++) {
    let off: f32 = sqrt((f32(k) + 0.5) * 0.25) * wide;
    let round: f32 = 6.2831853 * (grainy + f32(k) * 0.618034);
    let w: vec3f = normalize(d + (side * cos(round) + up * sin(round)) * off);
    let met: vec4f = ${c.volRay('world', 'hit')}(o + w * 0.75, w);
    if (met.x < 0.0 || met.x > far - 2.0) { open = open + 0.25; } // (a lamp that is a shape is met itself)
  }
  return open;` : `${told ? MANY.replace('max(', '2 * max(') : MANY}${LAMP_WALK.vars}${AROUND.vars}${told ? SUNK.vars : ''}${scanned ? '  let grainy: f32 = fract(52.9829189 * fract(dot(floor(p * U.cell * U.render / U.view), vec2f(0.06711056, 0.00583715))));\n' : ''}  for (var k: i32 = 0; k < ${AROUND.rounds}; k++) {
${AROUND.begin}${gapAt('place')}${AROUND.look(leans ? 'real' : 'gap')}    let walking: bool = looks == 0;
${told ? SUNK.stop : ''}${AROUND.keep(LAMP_WALK.stop(pace, '', leans))}  }
${AROUND.end}  open = max(open, -1.0);
  return 0.25 * (1.0 + open) * (1.0 + open) * (2.0 - open);`), ', o: vec3f, d: vec3f, far: f32, wide: f32');

  // The same with glass in the world: what is left of every colour of the lamp. What is closed casts the shadow it had. Every
  // clear shape ("pane") takes its colour out of the light over the way through it (Beer-Lambert), and a little that its
  // mirror keeps out. A ray goes straight through: it is not bent. A wide lamp sees an edge of glass softly, as that of
  // something solid: so a place counts for the part of the lamp that is behind glass there. Between two places the
  // distance runs about straight, and then that part adds up without an error, however long the step is.
  // The quality sets the number of steps, as in "shadow"; without a clear shape nearby a step costs what it did.
  const panes = panesOf(c);
  const behind = () => c.fn('behind', 'f32', () => `  let a: f32 = clamp(a0, -1.0, 1.0);
  let b: f32 = clamp(b0, -1.0, 1.0);
  if (abs(b0 - a0) < 0.001) { return 0.5 + a * (0.25 * a * a - 0.75); }
  return (min(b0 + 1.0, 0.0) - min(a0 + 1.0, 0.0) + b * (0.5 + b * (0.0625 * b * b - 0.375)) - a * (0.5 + a * (0.0625 * a * a - 0.375))) / (b0 - a0);`, ', a0: f32, b0: f32');
  const glassy = () => c.fn('shadowGlass', 'vec3f', () => `${MANY}${panes.map(({ look, metal, vol }, k) => `  let look${k}: vec4f = ${look};
  let clear${k}: f32 = clamp(look${k}.w, 0.0, 1.0)${metal ? ` * (1.0 - clamp(${metal}, 0.0, 1.0))` : ''};
  var least${k}: f32 = 1.0;
  var deep${k}: f32 = 0.0;
  var last${k}: f32 = 0.0;
${c.tinted(vol) ? `  var spot${k}: vec3f = o;
` : ''}`).join('')}${LAMP_WALK.vars}${AROUND.vars}  var stride: f32 = 0.0;
  for (var k: i32 = 0; k < ${AROUND.rounds}; k++) {
${AROUND.begin}    let walking: bool = looks == 0 && ring < 0;
${gapAt('place')}    let soft: f32 = wide * select(t, seenAt, ring >= 0) + 0.5;
    var closed: bool = true;
${panes.map(({ vol }, k) => `    if (clear${k} > 0.0) {
      var own${k}: f32 = gap;
      if (gap < soft) {
        own${k} = ${c.vol(vol)}(place).x;
        if (own${k} <= gap + 0.5) { closed = false; } // the nearest here is this glass
        own${k} = max(own${k}, gap); // (what is cut out of the glass is not in the world)
      }
      // (the way through it adds up over the stops of the walk; a look back is not one of them)
      if (walking) {
        deep${k} = deep${k} + stride * ${behind()}(p, last${k} / soft, own${k} / soft);
        last${k} = own${k};
      }
      if (ring < 0 && own${k} / soft < least${k}) { least${k} = own${k} / soft;${c.tinted(vol) ? ` spot${k} = place;` : ''} }
    }
`).join('')}    // (a look around the ray that finds glass finds the lamp: what the glass takes of it is counted above)
${AROUND.look(`select(soft, ${leans ? 'real' : 'gap'}, closed)`)}    // Near glass a step need not stop short of it: the way through it adds up right over a long step too. Else a ray that
    // grazes glass spends its steps there and stops early (a thin bright ring in its shadow at low quality).
    if (walking) { stride = clamp(abs(gap), select(max(0.5, 0.25 * soft), 0.5, closed), 0.1 * far); }
${AROUND.keep(LAMP_WALK.stop('stride', 'closed', leans))}  }
${AROUND.end}  open = max(open, -1.0);
  var left: vec3f = vec3f(0.25 * (1.0 + open) * (1.0 + open) * (2.0 - open));
${panes.map(({ vol, reach: deepest }, k) => `  if (clear${k} > 0.0 && least${k} < 1.0) {
    least${k} = max(least${k}, -1.0);
    let alb: vec3f = ${c.tinted(vol) ? `${c.fn(`hue${k}`, 'vec3f', () => `  let own: vec4f = ${c.vol(vol, 'color')}(at);
  return mix(${plain}, ${lightOf(c, 'own.rgb')}, own.w);`, ', at: vec3f')}(p, spot${k})` : plain};
    left = left * mix(clear${k} * ${straightOf(c, `look${k}.z`)}, 1.0, 0.25 * (1.0 + least${k}) * (1.0 + least${k}) * (2.0 - least${k}))
      * pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f(deep${k} / max(${deepest}, 0.0001)));
  }
`).join('')}  return left;`, ', o: vec3f, d: vec3f, far: f32, wide: f32');

  // The map of "glass caustics" (caustics.js) is what the first lamp sees of the world: a lamp with a place looks at the
  // middle of the canvas and as wide as the canvas is around it, a sun looks along its light. la, lc: of that lamp.
  // Gives eye, w (the way it looks), a and b (across), wide, fan (how far it opens) and span (the furthest that counts).
  const casts = c.wired('castMap');
  const FRAME = `  let mid: vec3f = ${CENTRE};
  let wide: f32 = 0.75 * length(U.grid);
  let sun: bool = la.w > 0.5;
  var eye: vec3f = la.xyz;
  var w: vec3f = mid - eye;
  if (sun) {
    w = -vec3f(cos(lc.z) * cos(lc.w), sin(lc.z) * cos(lc.w), sin(lc.w)) * (2.0 * wide);
    eye = mid - w;
  }
  let away: f32 = max(length(w), 0.0001);
  w = w / away;
  let a: vec3f = normalize(cross(w, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(w.y) > 0.7)));
  let b: vec3f = cross(w, a);
  let fan: f32 = wide / max(sqrt(max(away * away - wide * wide, 0.0)), 0.5 * wide);
  let span: f32 = away + 2.0 * wide;
`;
  // Where a place of the world is in that map (x and y from 0 to 1), and how far from the lamp (z, in parts of span);
  // w below 0: behind the lamp.
  const castAt = () => c.fn('castAt', 'vec4f', () => `${FRAME}  let v: vec3f = place - eye;
  let deep: f32 = dot(v, w);
  if (sun) { return vec4f(vec2f(dot(place - mid, a), dot(place - mid, b)) / wide * 0.5 + 0.5, deep / span, 1.0); }
  if (deep <= 0.0001) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(vec2f(dot(v, a), dot(v, b)) / (deep * fan) * 0.5 + 0.5, length(v) / span, 1.0);`, ', place: vec3f, la: vec4f, lc: vec4f');
  // The light of that map at a place of the world: only where it landed on this very surface.
  const castLight = () => c.fn('castLight', 'vec3f', () => `  let at: vec4f = ${castAt()}(p, place, la, lc);
  if (at.w < 0.0) { return vec3f(0.0); }
  let box: vec4f = ${c.in('castBox', 'vec2f(0.5)')};
  if (box.x >= box.z) { return vec3f(0.0); }
  let m: vec2f = (at.xy - 0.5 * (box.xy + box.zw)) / (2.0 * (box.zw - box.xy)) + 0.5;
  if (min(m.x, m.y) < 0.0 || max(m.x, m.y) > 1.0) { return vec3f(0.0); }
  // A lamp with a size makes the light softer the further it lands behind the glass, as it does the edge of a shadow:
  // the mean of a few places of the map around this one (12 at most, and no further than 8 cells of the map).
${FRAME}  let behind: f32 = max(at.z - ${c.in('castBox', 'vec2f(1.5, 0.5)')}.x, 0.0);
  var blur: f32 = soft * behind / (2.0 * fan * max(at.z, 0.0001));
  if (sun) { blur = soft * behind * span / (2.0 * wide); }
  let reach: vec2f = min(vec2f(blur) / (2.0 * (box.zw - box.xy)) * ${CAST_MAP}.0, vec2f(8.0));
  var taps: i32 = min(12, max(i32(U.shadow), 16));
  if (max(reach.x, reach.y) < 0.5) { taps = 1; }
  var got: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < taps; k++) {
    let turn: f32 = f32(k) * 2.3999632;
    let out2: f32 = sqrt(f32(k) / f32(taps));
    got = got + ${c.in('castMap', `m * ${CAST_MAP}.0 + vec2f(cos(turn), sin(turn)) * out2 * reach`)};
  }
  got = got / f32(taps);
  let all: f32 = got.r + got.g + got.b;
  if (all < 0.00001) { return vec3f(0.0); }
  return got.rgb * (1.0 - smoothstep(0.006, 0.012, abs(got.a / all - at.z)));`, ', place: vec3f, la: vec4f, lc: vec4f, soft: f32');
  // The way a shape faces for a ray of the lamp, taken over two cells: a shape that is kept in cells (an Extrude) has small
  // creases where its cells meet, and each of those would draw a line of light on the floor.
  const facing = () => c.fn('castFace', 'vec3f', () => `  let taps: i32 = min(4, max(i32(U.shadow), 16));
  var n: vec3f = vec3f(0.0);
  for (var k: i32 = 0; k < taps; k++) {
    var v: vec3f = vec3f(1.0, -1.0, -1.0);
    if (k == 1) { v = vec3f(-1.0, -1.0, 1.0); }
    if (k == 2) { v = vec3f(-1.0, 1.0, -1.0); }
    if (k == 3) { v = vec3f(1.0, 1.0, 1.0); }
    n = n + v * ${sdf('at + v')};
  }
  return n / max(length(n), 0.000001);`, ', at: vec3f');
  // A value of the Shade or of a Surface is the same everywhere: for a ray of the lamp it is read at the middle of the canvas.
  const still = (text) => text.replace(/\(p\)/g, '(U.grid * 0.5)');

  // A Mesh In with "rays" on triangles (meshin.js): a ray meets its triangles themselves, and walks the rest of the world
  // without it (rayTris). Then the nearer of the two counts. A world without one keeps its text.
  // (asked once a walk is written: a Mesh In whose function is not asked by a kernel is not read)
  let triList = null;
  const tris = { get length() { return (triList ??= c.triRays('world')).length; }, map: (f) => (triList ??= c.triRays('world')).map(f),
    // (a file among them with a metal, or with a metal or a normal map, as far as this page has read it: core/meshlooks.js)
    get metal() { return !!(triList ??= c.triRays('world')).metal; }, get looks() { return !!(triList ??= c.triRays('world')).looks; } };
  const triFirst = () => (tris.length ? '  rayTris = 1.0;\n' : '');
  // The rough at a place a ray met: that of the material of the triangles it met there, else that of the Shade.
  const plainRough = (end) => (tris.length && tris.looks ? `${c.fn('triRough', 'f32', () => `  if (rayTriLook.w > 0.5 && distance(at, rayTriAt) < 1.0) { return clamp(rayTriLook.x, 0.05, 1.0); }
  return ${c.u('rough', undefined, 'middle')};`, ', at: vec3f')}(p, ${end})` : c.u('rough', undefined, 'middle'));
  // (met: how far the walk went, below 0 when it met nothing; then at: how far to the triangles, face: the way they face)
  const triNearer = (met, keep) => (tris.length ? `  rayTris = 0.0;
  rayTriFar = 1000000.0;
  rayTriHue = vec4f(0.0);
  rayTriLook = vec4f(0.0);
${tris.map((f) => `  {
    let h: vec4f = ${f}(o, d);
    if (h.x >= 0.0 && h.x < ${reach} && (${met} < 0.0 || h.x < ${met})) { ${keep} }
  }
`).join('')}` : '');
  // How far a ray goes before it meets something, below 0 when it meets nothing.
  const meets = () => c.fn('meets', 'f32', () => (worked ? `  let straight: vec4f = ${c.volRay('world', 'hit')}(o, d);
  if (straight.x < 0.0 || straight.x > ${reach}) { return -1.0; }
  return max(straight.x - 0.1 - 0.001 * straight.x, 0.0);` : tris.length ? meetsTris() : meetsWalk()), ', o: vec3f, d: vec3f');
  const meetsTris = () => `${MANY}${triFirst()}  var t: f32 = 0.0;
  var met: f32 = -1.0;
  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { met = t; break; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
${triNearer('met', 'met = max(h.x - 0.05, 0.0);')}  return met;`;
  const meetsWalk = () => `${MANY}  var t: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { return t; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
  return -1.0;`;
  // What a ray meets: the colour of the world there in the light, and how far that is from the camera; 0 in w when it meets nothing.
  const look = () => c.fn('look', 'vec4f', () => `${MANY}${triFirst()}  var t: f32 = 0.0;
  var hit: bool = false;
  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { hit = true; break; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
${tris.length ? `  var triFace: vec3f = vec3f(0.0);
${triNearer('select(-1.0, t, hit)', 'hit = true; t = h.x; triFace = h.yzw;')}` : ''}  if (!hit) { return vec4f(0.0); }
  let place: vec3f = o + d * t;
${tris.length ? `  var face: vec3f = triFace;
  if (dot(triFace, triFace) < 0.5) { face = ${skin()}(p, place); }` : `  let face: vec3f = ${skin()}(p, place);`}
  let at: vec3f = ${toView()}(p, vec4f(place, 1.0));
  ${bending.length ? 'var' : 'let'} n: vec3f = ${toView()}(p, vec4f(face, 0.0));
  let see: vec3f = ${toView()}(p, vec4f(-d, 0.0));
  let lens: vec4f = ${c.wired('lens') ? c.in('lens', 'U.grid * 0.5') : 'vec4f(2.0 * U.grid.y, 1.0, 0.0, 0.0)'};
  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
${owned.length ? `  let roughSeen: f32 = ${seenRough('place', 'n')};\n` : ''}${bending.length ? `  if (rayBent.w > 0.5) { n = ${toView()}(p, vec4f(rayBent.xyz, 0.0)); } // (its normal map, its relief)\n` : ''}${lamps(owned.length ? 'roughSeen' : plainRough('place'))}${looked && tinted ? '' : `  let alb: vec3f = ${hue('place')};
`}  let rim: f32 = pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 5.0) * ${c.u('fresnel', undefined, 'middle')};
  return vec4f(${inAir(c, ((light) => (owned.length ? seenLit(lit3('alb', light, `shine * ${c.u('gloss', undefined, 'middle')}`, `${sky()} * rim`, 'place', 'n', 'see'), light, 'shine', 'place', 'n', 'see') : lit3('alb', light, `shine * ${c.u('gloss', undefined, 'middle')}`, `${sky()} * rim`, 'place', 'n', 'see')))(`lit * ${c.u('diffuse')} + ${skyAt('n')} * ${c.u('ambient')}${glows ? ` + vec3f(max(${heat('place')}, 0.0))` : ''}${glowOn('place', 'face')}`), 't')}, max(lens.x - at.z, 0.0001));`,
  ', o: vec3f, d: vec3f');

  // Rays left to chance: which way each goes comes from the place and the number of the ray. "h" is the way the
  // surface faces for this ray; its spread is that of the shine of a lamp (glossOf). many: how many rays; first: the
  // number of the first of them, which shade.js counts on from picture to picture.
  const CHANCE = `  let al: f32 = max(rough * rough, 0.0004);
  let side: vec3f = normalize(cross(n, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.7)));
  let up: vec3f = cross(n, side);
  let x: u32 = u32(max(p.x, 0.0));
  let y: u32 = u32(max(p.y, 0.0));
  var sum: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < many; k++) {
    let i: f32 = first + f32(k);
    let a: f32 = fract(rnd(x, y, 81u) + i * 0.7548777);
    let b: f32 = 6.2831853 * fract(rnd(x, y, 82u) + i * 0.5698403);
    let up2: f32 = (1.0 - a) / (1.0 + (al * al - 1.0) * a);
    let wide: f32 = sqrt(max(1.0 - up2, 0.0));
    let h: vec3f = side * (cos(b) * wide) + up * (sin(b) * wide) + n * sqrt(up2);
`;
  const index = () => (c.has('index') ? `max(${c.u('index')}, 1.0)` : '1.33');
  // With "dispersion" every ray through glass takes a colour of the rainbow of its own ("wave", 0 red to 1 violet), and
  // bends by that: violet more than red. Its light counts in that colour only, three bands that add up to white over all
  // the rays, so where the rays part the edges of what is seen through it split into colours, as in a gem or a prism.
  // spectral(wave): the index for it, text to put after the chance of one ray; tinted(colour): that colour in its band.
  const spectral = (wave) => (c.has('dispersion') ? `    let wave: f32 = ${wave};
    let index: f32 = max(index0 + max(${c.u('dispersion')}, 0.0) * (wave - 0.5), 1.0);
    let band: vec3f = 3.1415927 * max(cos(6.2831853 * (vec3f(wave) - vec3f(0.12, 0.45, 0.8))), vec3f(0.0));
` : '');
  const banded = (colour) => (c.has('dispersion') ? `${colour} * vec4f(band, 1.0)` : colour);
  const index0 = () => (c.has('dispersion') ? `  let index0: f32 = ${index()};` : `  let index: f32 = ${index()};`);

  // The part of the light that gets through the smoke from o along d. Only the box the smoke is kept in counts; smoke that
  // nobody keeps is looked for around the canvas, as deep as the canvas is high.
  const smoke = (deep = false) => c.fn(deep ? 'smokeDeep' : 'smokeTo', 'f32', () => { const box = c.volBox('smoke'); return `${box ? boxOf({ id: box }) : `  let size: vec3f = U.grid.xyy;
  let lo: vec3f = vec3f(0.0, 0.0, U.grid.y * -0.5);
`}  let way: vec3f = d + vec3f(0.00000137);
  let ta: vec3f = (lo - o) / way;
  let tb: vec3f = (lo + size - o) / way;
  let near: vec3f = min(ta, tb);
  let away: vec3f = max(ta, tb);
  let start: f32 = max(max(near.x, max(near.y, near.z)), 0.0);
  let end: f32 = min(min(away.x, min(away.y, away.z)), far);
  if (end <= start) { return ${deep ? '0.0' : '1.0'}; }
  let many: i32 = max(i32(U.shadow) / 2, 8);
  let stride: f32 = (end - start) / f32(many);
  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < many; k++) { sum = sum + max(${c.vol('smoke', 'density')}(o + way * (start + stride * (f32(k) + 0.5))).x, 0.0); }
  return ${deep ? 'sum * stride / (0.1 * U.grid.y)' : `exp(-sum * stride * max(${c.u('smokeDensity')}, 0.0) / (0.1 * U.grid.y))`};`; }, ', o: vec3f, d: vec3f, far: f32');
  // With "caustics": what is in the way also bends the light, as a lens does. How much there is in the way (deep) is
  // looked at around the ray as well; where that has a hill the light is drawn together and the place is brighter,
  // where it has a pit the light is spread and the place is darker (one over 1 + the curve of the thickness, to the
  // first order). No ray is bent for it, so it is as quiet as the shadow.
  const lens = () => c.fn('smokeLens', 'f32', () => `  let deep: f32 = ${smoke(true)}(p, o, d, far);
  let dark: f32 = exp(-deep * max(${c.u('smokeDensity')}, 0.0));
  let much: f32 = ${c.u('caustics')};
  if (much <= 0.0) { return dark; }
  let h: f32 = 0.02 * U.grid.y;
  let a: vec3f = normalize(cross(d, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(d.y) > 0.7)));
  let b: vec3f = cross(d, a);
  let curve: f32 = ${smoke(true)}(p, o + a * h, d, far) + ${smoke(true)}(p, o - a * h, d, far) + ${smoke(true)}(p, o + b * h, d, far) + ${smoke(true)}(p, o - b * h, d, far) - 4.0 * deep;
  return dark * clamp(1.0 - much * curve, 0.0, 6.0);`, ', o: vec3f, d: vec3f, far: f32');

  const keyed = (near) => `  let off: f32 = distance(${toWorld()}(p, vec4f(at, 1.0)), end);
  let own: vec4f = ${c.vol('world', 'own')}(end);
  if (${near} && own.w > 0.5) { return vec4f(own.xyz + ${ownShift(c, 'end')}, off); }
  return vec4f(end, off);`;
  // "lands" below for a world with a shape that has a space of its own. xyz: the place on that shape when the ray meets
  // one or passes it closely, moved OWN_SHIFT to the right, so what is seen of a shape that moves is found back on the
  // shape; else the place in the world. w: how far that is from the surface, in cells.
  const landsOwn = (glass, behind) => c.fn(glass ? 'landsInOwn' : 'landsOwn', 'vec4f', () => `${glass ? `  let index: f32 = ${index()};
  let into: vec3f = ${toWorld()}(p, vec4f(at - n * 1.5, 1.0));
  var d: vec3f = ${toWorld()}(p, vec4f(refract(-see, n, 1.0 / index), 0.0));
  var o: vec3f = into;
  if (${sdf('into')} < 0.0) {
${MANY.replace('let many', 'let far')}    var t: f32 = 0.0;
    for (var j: i32 = 0; j < far; j++) {
      let gap: f32 = -${sdf('o + d * t')};
      if (gap < 0.05) { break; }
      t = t + max(gap, 0.25);
    }
    let end: vec3f = o + d * t;
    let out2: vec3f = ${skin()}(p, end);
    let e: vec3f = refract(d, -out2, index);
    if (dot(e, e) > 0.01) { d = e; }
    o = end + out2 * 1.5;
  }
` : `  let o: vec3f = ${toWorld()}(p, vec4f(at + n * 1.5, 1.0));
  let d: vec3f = ${toWorld()}(p, vec4f(reflect(-see, n), 0.0));
`}${behind ? `  let way: f32 = ${meets()}(p, o, d);
  if (way < 0.0) { return vec4f(${behind}, 10000000.0, 10000000.0); }
  let end: vec3f = o + d * way;
${keyed('true')}` : `  // A ray that meets nothing is as long as to where it passes a shape the closest, seen from here: the rays around it
  // do meet that shape, and it is the only thing there that moves.
${MANY}  var t: f32 = 0.0;
  var way: f32 = ${reach};
  var close: f32 = 0.6;
  var by: bool = false;
  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { way = t; by = true; break; }
    if (gap < close * t) { close = 0.95 * gap / t; way = t; by = true; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
  let end: vec3f = o + d * way;
${keyed('by')}`}`, `, at: vec3f, n: vec3f, see: vec3f${glass ? ', bend: f32' : ''}`);
  const bendOne = (asked) => `  let index: f32 = ${index()};
  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  var d: vec3f = refract(${toWorld()}(p, vec4f(-see, 0.0)), m, 1.0 / index);
  var o: vec3f = ${toWorld()}(p, vec4f(at, 1.0)) - m * 1.5;
${worked ? `  if (${sdf('o')} < 0.0) {
    // Out of the shapes it is in: from face to face, until the place just past one is in the open.
    var t: f32 = 0.0;
    for (var j: i32 = 0; j < min(6, many); j++) {
      let inside: vec4f = ${c.volRay('world', 'hit')}(o + d * t, d);
      if (inside.x < 0.0) { break; }
      t = t + inside.x;
      if (${sdf('o + d * (t + 0.1)')} > 0.0) { break; }
      t = t + 0.1;
    }
    let end: vec3f = o + d * t;
` : asked ? `  if (way >= 0.0) {
    let end: vec3f = o + d * way;
` : `  if (${sdf('o')} < 0.0) {
    var t: f32 = 0.0;
${`    for (var j: i32 = 0; j < many; j++) {
      let gap: f32 = -${sdf('o + d * t')};
      if (gap < 0.05) { break; }
      t = t + max(gap, 0.25);
    }
`}    let end: vec3f = o + d * t;
`}    let side: vec3f = ${skin()}(p, end);
    let e: vec3f = refract(d, -side, index);
    if (dot(e, e) > 0.01) { d = e; } // what cannot leave would bounce around inside: it goes straight on here
    o = end + side * 1.5;
  }
`;
  // The rays of bounced light from a place (begin), a normal in the world (m) and the light all around (sky): spread and spreadFrom.
  // "glow lamps: asked" of a Shade: in a world of exact shapes where every shape that glows is a sphere or a box (exact.js,
  // "lamp"), each stop of a bounced ray also asks a place on such a shape for its light, as the paths of a Render do (next
  // event), and checks with one ray that nothing stands in between. A small bright shape is then found every time in place
  // of by one ray in many, which was a speck of light. When there is one such shape, the ray that happens to meet it
  // still counts, and both are weighed by how likely each way finds that place (multiple importance, the power heuristic),
  // so a large shape close by, which the bounced rays find better, stays as calm as it was. With more shapes only the
  // asked place counts. Off by default: older graphs keep the light they had; on for a new Shade.
  const asks = c.choice?.('glowLamps') === 'asked' && c.exact('world') && glows && c.lampCount('world') > 0 && c.lampCount('world') === c.lampCount('world', true);
  const weighs = asks && c.lampCount('world') === 1;
  const bounceLoop = () => `  let x: u32 = u32(max(p.x, 0.0));
  let y: u32 = u32(max(p.y, 0.0));
${weighs ? `  let lampArea: f32 = ${c.volRay('world', 'lamp')}(begin, vec3f(0.5)).w;
` : ''}  var turns: i32 = 1;
  if (U.shadow > 48.0) { turns = 2; }
  if (U.shadow > 96.0) { turns = 4; }
  var sum: vec4f = vec4f(0.0);
  for (var k: i32 = 0; k < many; k++) {
    let i: f32 = first + f32(k);
    var a: f32 = fract(rnd(x, y, 83u) + i * 0.7548777);
    var b: f32 = fract(rnd(x, y, 84u) + i * 0.5698403);
    var o: vec3f = begin;
    var face: vec3f = m;
    var left: vec3f = vec3f(1.0);
    var got: vec3f = vec3f(0.0);
${asks ? `    // (what was asked of a glowing shape is no speck of chance: it is not cut at 8 with what the rays found)
    var asked: vec3f = vec3f(0.0);
` : ''}    var met: f32 = 0.0;
    for (var j: i32 = 0; j < turns; j++) {
${asks ? `      {
        let r: vec3f = vec3f(fract(rnd(x, y + u32(j) * 661u, 87u) + i * 0.7548777), fract(rnd(x, y + u32(j) * 661u, 88u) + i * 0.5698403), fract(rnd(x, y + u32(j) * 661u, 89u) + i * 0.8191725));
        let spot: vec4f = ${c.volRay('world', 'lamp')}(o, r);
        let v: vec3f = spot.xyz - o;
        let want: f32 = max(length(v), 0.0001);
        let e: vec3f = v / want;
        let leave: f32 = dot(face, e);
        if (spot.w > 0.0 && leave > 0.0) {
          // (the exact shapes say where the ray meets them and how that place faces; its light is that of the place itself, as
          // in the Render: the walk of the rays that find it stops up to 0.05 cells short, where a glow is a little less)
          let reached: vec4f = ${c.volRay('world', 'hit')}(o, e);
          if (reached.x >= 0.0 && abs(reached.x - want) < 0.05 + 0.002 * want) {
            let into: f32 = max(-dot(reached.yzw, e), 0.0);
${weighs ? `            let byLamp: f32 = want * want / max(spot.w * into, 0.000001);
            let byRay: f32 = leave / 3.14159265;
            // (close to the shape the rays find it far better: the weight then goes to them, so the light asked needs no cap there)
            let part: f32 = byLamp * byLamp / max(byLamp * byLamp + byRay * byRay, 0.000001);
` : '            let part: f32 = 1.0;\n'}            asked = asked + left * ${emit('o + e * reached.x')} * (leave * into * spot.w / (3.14159265 * ${weighs ? 'want * want' : 'max(want * want, 1.0)'})) * part;
          }
        }
      }
` : ''}      let d: vec3f = ${c.fn('around', 'vec3f', () => `  let side: vec3f = normalize(cross(n, select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.7)));
  return (side * cos(6.2831853 * b) + cross(n, side) * sin(6.2831853 * b)) * sqrt(a) + n * sqrt(max(1.0 - a, 0.0));`, ', n: vec3f, a: f32, b: f32')}(p, face, a, b);
      let far: f32 = ${meets()}(p, o, d);
      if (far < 0.0) {
        if (j > 0) { got = got + left * sky; }
        break;
      }
      met = 1.0;
      let place: vec3f = o + d * far;
${weighs ? '      let leaves: f32 = max(dot(face, d), 0.0);\n' : ''}      face = ${skin()}(p, place);
${glows && weighs ? `      {
        let byLamp: f32 = far * far / max(lampArea * max(-dot(face, d), 0.0), 0.000001);
        let byRay: f32 = leaves / 3.14159265;
        got = got + left * ${emit('place')} * (byRay * byRay / max(byLamp * byLamp + byRay * byRay, 0.000001));
      }
` : glows && !asks ? `      got = got + left * ${emit('place')};
` : ''}      left = left * ${tinted ? hue('place') : 'alb'};
      got = got + left * ${c.fn('litWorld', 'vec3f', () => `  let at: vec3f = ${toView()}(p, vec4f(place, 1.0));
  let n: vec3f = ${toView()}(p, vec4f(face, 0.0));
  let see: vec3f = n;
  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
${lamps('1.0')}  return lit * ${c.u('diffuse')};`, ', place: vec3f, face: vec3f')}(p, place, face);
      if (j == turns - 1) { got = got + left * sky; }
      o = place + face * 1.5;
      // (the next way too is another one for every ray, or what stands still would keep the grain of these)
      a = fract(rnd(x, y + u32(j) * 661u, 85u) + i * 0.8191725);
      b = fract(rnd(x, y + u32(j) * 661u, 86u) + i * 0.6710436);
    }
    sum = sum + vec4f(min(got, vec3f(8.0))${asks ? ' + asked' : ''}, met);
  }
  return sum / f32(many);`;
  return {
    // For pathtrace.js (the Render target follows whole paths): the parts above.
    kit: { sdf, toWorld, toView, skin, hue, sky, reach, index, MANY, glows, emit, spectral, banded, index0,
      // "rays" on triangles of a Mesh In: before a walk of o along d (t, hit), after it (triFace: the way the triangle it met
      // faces), and the way the place it ends at faces. Empty, and skin, in a world without one.
      // (the rough of the material of the triangles a ray met at end, else null: pathtrace.js keeps its own then)
      triRough: (end) => (tris.length && tris.looks ? plainRough(end) : null),
      triFirst, triAfter: () => (tris.length ? `  var triFace: vec3f = vec3f(0.0);
${triNearer('select(-1.0, t, hit)', 'hit = true; t = h.x; triFace = h.yzw;')}` : ''),
      triFace: (place) => (tris.length ? `${c.fn('faceAt', 'vec3f', () => `  if (dot(face, face) > 0.5) { return face; }
  return ${skin()}(p, at);`, ', at: vec3f, face: vec3f')}(p, ${place}, triFace)` : `${skin()}(p, ${place})`),
      // (exact.js) a world of shapes that say where a ray meets them: "hit" in place of a walk, the material of the shape
      // that is met, and its glowing shapes as lamps that are asked for their light
      exact: c.exact('world'), hit: () => c.volRay('world', 'hit'), lamp: () => c.volRay('world', 'lamp'),
      lamps: () => (c.exact('world') && glows && c.lampCount('world') > 0 && c.lampCount('world') === c.lampCount('world', true)),
      material: () => (c.looked('world') ? c.vol('world', 'look') : null) },
    // The light the surface at "at" (in front of the camera) gives of itself: null in a world where nothing glows.
    glow: () => (glows ? `${c.fn('glowSelf', 'f32', () => `  return max(${heat(`${toWorld()}(p, vec4f(at, 1.0))`)}, 0.0);`, ', at: vec3f')}(p, at)` : null),
    // How shut in a place of the surface is, 0 to 1: a few looks straight out of it, as "cavities" of a Surface Masks.
    // Where the world is nearer there than it could be, something stands in the way of the light from all around.
    // at, n: the place and where it faces, in front of the camera. reach: kernel text, how far it looks, in cells.
    occlusion: (reach) => `${c.fn('occlude', 'f32', () => `  let o: vec3f = ${toWorld()}(p, vec4f(at, 1.0));
  // (which way the world itself faces here: the kept normal of a surface seen from its side is too rough for this)
  var d: vec3f = ${skin()}(p, o);
  let seen: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  if (dot(d, seen) < 0.5) { d = seen; }
  let here: f32 = ${nearAt('o')};
  if (abs(here) > 0.1 * max(reach, 0.05) + 1.0) { return 0.0; } // (not a place of the world: a rim between two shapes, a point)
  let five: i32 = min(5, max(i32(U.shadow), 16));
  var shut: f32 = 0.0;
  for (var k: i32 = 1; k <= five; k++) {
    let far: f32 = max(reach, 0.05) * f32(k) * 0.2;
    shut = shut + clamp((far + here - ${nearAt('o + d * far')}) / far, 0.0, 1.0) * 0.2;
  }
  return shut;`, ', at: vec3f, n: vec3f, reach: f32')}(p, at, n, ${reach})`,
    // One ray of the lamp for the map of "glass caustics" (the part "castRays"; p is where it goes, from 0 to CAST_RAYS over all the lamp sees). To the first
    // shape; when that is glass, bent into it, through it and bent out again, as "bent" does for the eye; and on to where
    // it lands, through one more piece of glass at most. Gives where that is in the map, how far, and what is left of the
    // colour of the light, as one number; w below 0 for a ray that met no glass, or that got lost.
    // lampA, lampC: kernel text for the first lamp.
    cast: (lampA, lampC) => `  let la: vec4f = ${still(lampA)};
  let lc: vec4f = ${still(lampC)};
${FRAME}  let lost: vec4f = vec4f(0.0, 0.0, 0.0, -1.0);
  if (lc.y < 0.5) { return lost; } // (a lamp that casts no shadow)
${c.has('dispersion') ? `  // With "dispersion" the set of the ray (red, green, blue) lies far to the right of its place (glasscast, caustics.js).
  let band: f32 = min(floor(p.x / ${4 * CAST_RAYS}.0), 2.0);
  let uv: vec2f = (p - vec2f(band * ${4 * CAST_RAYS}.0, 0.0)) / ${CAST_RAYS}.0 * 2.0 - 1.0;
` : `  let uv: vec2f = p / ${CAST_RAYS}.0 * 2.0 - 1.0;
`}  var o: vec3f = eye;
  var d: vec3f = normalize(w + (a * uv.x + b * uv.y) * fan);
  if (sun) { o = eye + (a * uv.x + b * uv.y) * wide; d = w; }
${c.has('dispersion') ? `  let index: f32 = max(${index()} + max(${c.u('dispersion')}, 0.0) * 0.6 * (band - 1.0), 1.0);
` : `  let index: f32 = ${index()};
`}${panes.map(({ look }, k) => `  let look${k}: vec4f = ${still(look)};
`).join('')}  let many: i32 = 4 * max(i32(U.shadow), 16);
  let turns: i32 = min(3, many);
  var left: vec3f = ${c.has('dispersion') ? 'vec3f(select(0.0, 1.0, band < 0.5), select(0.0, 1.0, band > 0.5 && band < 1.5), select(0.0, 1.0, band > 1.5))' : 'vec3f(1.0)'};
  var went: i32 = 0;
  var place: vec3f = o;
  var landed: bool = false;
  for (var turn: i32 = 0; turn < turns; turn++) {
    var t: f32 = 0.0;
    var hit: bool = false;
    // (to a hundredth of a cell: the rays lie closer together than a cell, and a rougher place would show as a weave)
    for (var j: i32 = 0; j < many; j++) {
      let gap: f32 = ${sdf('o + d * t')};
      if (gap < 0.01) { hit = true; t = t + gap; break; }
      t = t + gap;
      if (t > 2.0 * span) { break; }
    }
${seen ? '    if (!hit) { break; }\n' : `    if (!hit) {
      // Without a camera the canvas itself is a surface too, flat and in none of the shapes: the light lands on it.
      if (went > 0 && d.z < -0.0001 && o.z > 0.0) { place = o - d * (o.z / d.z); landed = true; }
      break;
    }
`}    place = o + d * t;
    var clear: f32 = 0.0;
    var alb: vec3f = vec3f(1.0);
    var deepest: f32 = 1.0;
    var mirrors: f32 = 0.0;
${panes.map(({ vol, metal, reach: deepest }, k) => `    if (clear <= 0.0 && look${k}.w > 0.0 && ${c.vol(vol)}(place).x < 0.5) {
      clear = clamp(look${k}.w, 0.0, 1.0)${metal ? ` * (1.0 - clamp(${still(metal)}, 0.0, 1.0))` : ''};
      alb = ${c.tinted(vol) ? `${c.fn(`hue${k}`, 'vec3f', () => `  let own: vec4f = ${c.vol(vol, 'color')}(at);
  return mix(${plain}, ${lightOf(c, 'own.rgb')}, own.w);`, ', at: vec3f')}(p, place)` : plain};
      deepest = ${still(deepest)};
      mirrors = look${k}.z;
    }
`).join('')}    if (clear <= 0.0) { landed = went > 0; break; }
    if (turn == turns - 1) { break; }
    // Into the glass, through it, and out.
    var face: vec3f = ${skin()}(p, place);
    if (dot(face, d) > 0.0) { face = -face; }
    let straight: f32 = (index - 1.0) * (index - 1.0) / ((index + 1.0) * (index + 1.0)) * mirrors;
    // (what its mirror keeps out is taken once, on the way in, as the straight shadow of glass does)
    let gets: f32 = 1.0 - clamp(mix(straight, 1.0, pow(1.0 - clamp(-dot(d, face), 0.0, 1.0), 5.0)), 0.0, 1.0);
    let bent: vec3f = refract(d, face, 1.0 / index);
    let start: vec3f = place - face * 1.5;
    var way: f32 = 0.0;
    for (var j: i32 = 0; j < many; j++) {
      let gap: f32 = -${sdf('start + bent * way')};
      if (gap < 0.01) { way = way + gap; break; }
      way = way + gap;
    }
    let end: vec3f = start + bent * way;
    let side: vec3f = ${skin()}(p, end);
    let e: vec3f = refract(bent, -side, index);
    if (dot(e, e) < 0.01) { break; } // (it cannot leave here and bounces around inside: that light is lost)
    left = left * (clear * gets) * pow(clamp(alb, vec3f(0.001), vec3f(1.0)), vec3f((way + 1.5) / max(deepest, 0.0001)));
    o = end + side * 1.5;
    d = e;
    went = went + 1;
  }
  if (!landed) { return lost; }
  let at: vec4f = ${castAt()}(p, place, la, lc);
  if (at.w < 0.0) { return lost; }
  let q: vec3f = floor(clamp(left, vec3f(0.0), vec3f(1.0)) * 127.0 + 0.5);
  return vec4f(at.xy, at.z, q.x + 128.0 * q.y + 16384.0 * q.z);`,
    // Does a ray of the lamp meet glass first? One of a few over all of the world (the part "castFind"), to find where the glass is.
    find: (lampA, lampC) => `  let la: vec4f = ${still(lampA)};
  let lc: vec4f = ${still(lampC)};
${FRAME}  let uv: vec2f = p / ${CAST_FIND}.0 * 2.0 - 1.0;
  var o: vec3f = eye;
  var d: vec3f = normalize(w + (a * uv.x + b * uv.y) * fan);
  if (sun) { o = eye + (a * uv.x + b * uv.y) * wide; d = w; }
  let many: i32 = 2 * max(i32(U.shadow), 16);
  var t: f32 = 0.0;
  var hit: bool = false;
  for (var j: i32 = 0; j < many; j++) {
    let gap: f32 = ${sdf('o + d * t')};
    // (wide: a ray that only passes near glass counts too, so thin glass between two rays is not missed)
    if (gap < 0.05 + t * fan / ${CAST_FIND}.0) { hit = true; break; }
    t = t + gap;
    if (t > 2.0 * span) { break; }
  }
  if (!hit) { return vec4f(0.0); }
  let place: vec3f = o + d * t;
  let near: f32 = 0.5 + 2.0 * t * fan / ${CAST_FIND}.0;
${panes.map(({ look, vol }) => `  if (${still(look)}.w > 0.0 && ${c.vol(vol)}(place).x < near) { return vec4f(1.0, t / span, 0.0, 0.0); }
`).join('')}  return vec4f(0.0);`,
    // The light of a lamp that the smoke leaves over (k as in "shadow").
    smoke: (k) => `  if (lc${k}.y > 0.5 && dot(n, l${k}.xyz) > 0.0) {
    let o${k}: vec3f = ${toWorld()}(p, vec4f(at + n, 1.0));
    var gone${k}: f32 = ${reach};
    if (la${k}.w < 0.5) { gone${k} = distance(vec3f(la${k}.xyz), o${k}); }
${c.wired('smokeMap') && c.has('caustics') && k < SMOKE_LAMPS ? `    // ("smoke light" on map: the caustics read from the smoke as this lamp sees it, smokemap.js)
    l${k}.w = l${k}.w * ${smokeMapLens(c, smoke(true))}(p, o${k}, ${toWorld()}(p, vec4f(l${k}.xyz, 0.0)), la${k}, lc${k}, ${k}, gone${k});
` : `    l${k}.w = l${k}.w * ${c.has('caustics') ? lens() : smoke()}(p, o${k}, ${toWorld()}(p, vec4f(l${k}.xyz, 0.0)), gone${k});
`}  }
`,
    // The light of a lamp that arrives: l is the way to it and lamp its place, both in front of the camera.
    // For a Render (resolveLampSum in lightmemory.js): every time the picture is drawn again the ray goes to another place
    // on the lamp, the same for all of the picture, and the edge it finds itself is narrower. The mean over the times is
    // the shadow of a lamp with a size: soft by how far the thing is from the floor, without the kinks of one ray. The
    // first time is the plain shadow, so one pass is the picture it was. (an additive recurrence over the disc of the lamp)
    shadow: (k, spread = false) => `  var dark${k}: ${panes.length ? 'vec3f = vec3f(1.0)' : 'f32 = 1.0'};
  if (lc${k}.y > 0.5 && dot(n, l${k}.xyz) > 0.0) {
    var far${k}: f32 = ${reach};
    if (la${k}.w < 0.5) { far${k} = distance(hang${k}, at); }
${lampTurn(k, spread)}${casts && k === 0 ? `    // With "glass caustics" the first lamp throws the shadow of something closed, and the light of the map comes on top.
    let amount${k}: f32 = ${c.has('shadows') ? `clamp(${c.u('shadows')}, 0.0, 1.0)` : '1.0'};
    dark${k} = vec3f(mix(1.0, ${shadow()}(p, ${toWorld()}(p, vec4f(at + n, 1.0)), ${lampWay(k, spread)}, far${k}, ${lampWide(k, spread)}), amount${k}))
      + ${castLight()}(p, ${toWorld()}(p, vec4f(at, 1.0)), la${k}, lc${k}, 0.02 + 0.5 * max(lc${k}.x, 0.0)) * (amount${k} * max(${c.u('glassCaustics')}, 0.0));
` : `    dark${k} = mix(${panes.length ? 'vec3f(1.0)' : '1.0'}, ${panes.length ? glassy() : shadow()}(p, ${toWorld()}(p, vec4f(at + n, 1.0)), ${lampWay(k, spread)}, far${k}, ${lampWide(k, spread)}), ${panes.length ? 'vec3f(' : ''}${c.has('shadows') ? `clamp(${c.u('shadows')}, 0.0, 1.0)` : '1.0'}${panes.length ? ')' : ''});
`}  }
`,
    // Whether lampSoft can keep the shadow of the first lamp (not with a map of caustics in it), and whether it has a colour (glass).
    plainDark: !casts, tintedDark: panes.length > 0,
    mirrors: c.has('reflections') || metallic(c),
    // metal: kernel text for how much of a metal the surface is, which is all mirror; null when nothing here is.
    amount: (metal) => { const own = c.has('reflections') ? `clamp(${c.u('reflections')}, 0.0, 1.0)` : '0.0'; return metal ? `mix(${own}, 1.0, ${metal})` : own; },
    mirror: () => `${look()}(p, ${toWorld()}(p, vec4f(at + n * 1.5, 1.0)), ${toWorld()}(p, vec4f(reflect(-see, n), 0.0)))`,
    // The mean of a few rays that a rough mirror scatters; what meets nothing sees the environment.
    scatter: () => c.fn('scatter', 'vec4f', () => `  let o: vec3f = ${toWorld()}(p, vec4f(at + n * 1.5, 1.0));
${CHANCE}    var d: vec3f = reflect(-see, h);
    if (dot(d, n) < 0.0) { d = d - n * (2.0 * dot(d, n)); }
    let met: vec4f = ${look()}(p, o, ${toWorld()}(p, vec4f(d, 0.0)));
    sum = sum + vec4f(select(${aroundOf(c, 'd')}, min(met.rgb, vec3f(8.0)), met.w > 0.0), 1.0);
  }
  return sum / f32(many);`, ', at: vec3f, n: vec3f, see: vec3f, rough: f32, many: i32, first: f32'),
    // The same through a clear surface. next: from how far on something else hides the world. miss: kernel text for what a
    // ray sees that meets nothing, with "h" the way the surface faces for it.
    milky: (miss) => c.fn('milky', 'vec4f', () => `${index0()}
  let into: vec3f = ${toWorld()}(p, vec4f(at - n * 1.5, 1.0));
  let body: bool = ${sdf('into')} < 0.0;
${MANY.replace('let many', 'let far')}${CHANCE}${spectral('fract(rnd(x, y, 87u) + i * 0.3819660)')}    var v: vec3f = refract(-see, h, 1.0 / index);
    if (dot(v, n) > -0.01) { v = refract(-see, n, 1.0 / index); }
    var d: vec3f = ${toWorld()}(p, vec4f(v, 0.0));
    var o: vec3f = into;
    if (body) {
      var t: f32 = 0.0;
      for (var j: i32 = 0; j < far; j++) {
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
    let met: vec4f = ${look()}(p, o, d);
    if (met.w > 0.0 && met.w < next) { sum = sum + ${banded('vec4f(min(met.rgb, vec3f(8.0)), 1.0)')}; }${miss ? ` else { sum = sum + ${banded(miss)}; }` : ''}
  }
  return sum / f32(many);`, ', at: vec3f, n: vec3f, see: vec3f, rough: f32, many: i32, next: f32, bend: f32, first: f32'),
    // Where the one ray goes that the mirror (glass: false) or the middle of the glass sends out, in the space of the
    // volume. When it meets nothing: a place far away on that line, or with "behind" (kernel text) the place of that picture.
    lands: (glass, behind) => (c.asked('facingMet') ? landsOwn(glass, behind) : c.fn(glass ? 'landsIn' : 'lands', 'vec3f', () => `${glass ? `  let index: f32 = ${index()};
  let into: vec3f = ${toWorld()}(p, vec4f(at - n * 1.5, 1.0));
  var d: vec3f = ${toWorld()}(p, vec4f(refract(-see, n, 1.0 / index), 0.0));
  var o: vec3f = into;
  if (${sdf('into')} < 0.0) {
${MANY.replace('let many', 'let far')}    var t: f32 = 0.0;
    for (var j: i32 = 0; j < far; j++) {
      let gap: f32 = -${sdf('o + d * t')};
      if (gap < 0.05) { break; }
      t = t + max(gap, 0.25);
    }
    let end: vec3f = o + d * t;
    let out2: vec3f = ${skin()}(p, end);
    let e: vec3f = refract(d, -out2, index);
    if (dot(e, e) > 0.01) { d = e; }
    o = end + out2 * 1.5;
  }
` : `  let o: vec3f = ${toWorld()}(p, vec4f(at + n * 1.5, 1.0));
  let d: vec3f = ${toWorld()}(p, vec4f(reflect(-see, n), 0.0));
`}${behind ? `  let way: f32 = ${meets()}(p, o, d);
  if (way >= 0.0) { return o + d * way; }
  return vec3f(${behind}, 10000000.0);` : `  // A ray that meets nothing is as long as to where it passes a shape the closest, seen from here: the rays around it
  // do meet that shape, and it is the only thing there that moves.
${MANY}  var t: f32 = 0.0;
  var way: f32 = ${reach};
  var close: f32 = 0.6;
  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { way = t; break; }
    if (gap < close * t) { close = 0.95 * gap / t; way = t; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
  return o + d * way;`}`, `, at: vec3f, n: vec3f, see: vec3f${glass ? ', bend: f32' : ''}`)),
    // The light that other shapes throw on this surface: rays all around, more of them where the surface faces. Each takes
    // the colour the world has there in the light of the lamps. From there it goes on to the next
    // shape: not at all for Web, once for Desktop, three times in a Render. Where it stops the world gets the same soft
    // light all around as it always had. w: how much of the rays
    // met something; the rest sees what is all around.
    spread: () => c.fn('spread', 'vec4f', () => `  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  let begin: vec3f = ${toWorld()}(p, vec4f(at, 1.0)) + m * 1.5;
${tinted ? '' : `  let alb: vec3f = ${plain};\n`}  let sky: vec3f = ${skyAt('n')} * ${c.u('ambient')};
${bounceLoop()}`, ', at: vec3f, n: vec3f, many: i32, first: f32'),
    // The same from a place and a normal in the space of the world: a probe of bounced light that is sent again from where
    // it went one picture ago (lightAgain in lightmemory.js), which a camera that moved does not change.
    spreadFrom: () => c.fn('spreadFrom', 'vec4f', () => `  let m: vec3f = wn;
  let begin: vec3f = wat + m * 1.5;
${tinted ? '' : `  let alb: vec3f = ${plain};\n`}  let sky: vec3f = ${skyAt(`${toView()}(p, vec4f(wn, 0.0))`)} * ${c.u('ambient')};
${bounceLoop()}`, ', wat: vec3f, wn: vec3f, many: i32, first: f32'),
    // A ray into a clear surface that faces n: bent on the way in, and when the surface is a shape of the world itself,
    // straight through it and bent again on the way out.
    // way: how far it goes through that shape, when "inside" has been asked already.
    through: (asked = false) => c.fn('bent', 'vec4f', () => `  let index: f32 = ${c.has('index') ? `max(${c.u('index')}, 1.0)` : '1.33'};
  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  var d: vec3f = refract(${toWorld()}(p, vec4f(-see, 0.0)), m, 1.0 / index);
  var o: vec3f = ${toWorld()}(p, vec4f(at, 1.0)) - m * 1.5;
${asked ? `  if (way >= 0.0) {
    let end: vec3f = o + d * way;
` : `  if (${sdf('o')} < 0.0) {
${MANY}    var t: f32 = 0.0;
    for (var k: i32 = 0; k < many; k++) {
      let gap: f32 = -${sdf('o + d * t')};
      if (gap < 0.05) { break; }
      t = t + max(gap, 0.25);
    }
    let end: vec3f = o + d * t;
`}    let side: vec3f = ${skin()}(p, end);
    let e: vec3f = refract(d, -side, index);
    if (dot(e, e) > 0.01) { d = e; } // what cannot leave would bounce around inside: it goes straight on here
    o = end + side * 1.5;
  }
  return ${look()}(p, o, d);`, `, at: vec3f, n: vec3f, see: vec3f${asked ? ', way: f32' : ''}`),
    // ---- For a Shade that lights its surfaces in rounds (shade.js, "rounds"). Every costly part stands once in the
    // kernel there: a compiler that writes every function out where it is named (the D3D one under WebGL2 and WebGPU)
    // else holds the walk of a ray and the lamps many times over, and takes that many times as long to build it.
    // The sums are the ones of "look", "bent" and "mirror" above, in the same order.
    rounds: {
      many: MANY, nests: worked && c.dense('world'),
      // How cloudy the clear shape is that a surface belongs to ("mist" of a Shape 3D), when a shape of the world has one.
      mistAt: c.misty('world') ? () => c.fn('mistIn', 'f32', () => `  return ${c.vol('world', 'heat')}(${toWorld()}(p, vec4f(at, 1.0)) - ${toWorld()}(p, vec4f(n, 0.0)) * 1.5).y;`, ', at: vec3f, n: vec3f') : null,
      // The ray into a clear surface, as "o" and "d" (text for inside a block; at, n, see and with asked "way" are there).
      bend: (asked, tints = false) => (worked && c.dense('world') && asked !== 'one' ? `  let index: f32 = ${index()};
  // Shapes in shapes (water in a glass): one ray that knows what it is in. "dense" is the index of that, "under" of the
  // shape around it (1: air). A shape is known by its index. At a face between two it bends, or is mirrored back in.
  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  let skin0: vec3f = ${toWorld()}(p, vec4f(at, 1.0));
  let look0: vec3f = ${toWorld()}(p, vec4f(-see, 0.0));
  let first: vec4f = ${c.volRay('world', 'medium')}(skin0 + m * 1.5, look0);
  let dense0: f32 = select(index, first.w, first.w >= 1.0);
  var dense: f32 = dense0;
  var under: f32 = 1.0;
  var tintIn: vec3f = vec3f(1.0);
  var tintUnder: vec3f = vec3f(1.0);
  var d: vec3f = refract(look0, m, 1.0 / dense);
  var o: vec3f = skin0 - m * 1.5;
  if (${sdf('o')} < 0.0) {
    for (var q: i32 = 0; q < min(8, many); q++) {
      let wall: vec4f = ${c.volRay('world', 'hit')}(o, d);
      if (wall.x < 0.0) { break; }
      let next: vec4f = ${c.volRay('world', 'medium')}(o, d);
      let its: f32 = select(index, next.w, next.w >= 1.0);
      let end: vec3f = o + d * wall.x;
      // A shape that is not clear, inside the clear one: the ray lands on it.
      if (next.w < 0.0) { o = end - d * 0.05; break; }
${tints ? `      if (abs(dense - dense0) > 0.001) { sunk = sunk * pow(clamp(tintIn, vec3f(0.001), vec3f(1.0)), vec3f(wall.x / max(${c.has('reach') ? c.u('reach') : '(80.0 / U.cell)'}, 0.0001))); }\n` : ''}      let leaves: bool = dot(wall.yzw, d) > 0.0;
      let face: vec3f = wall.yzw * select(1.0, -1.0, leaves); // (against the ray)
      if (leaves && abs(its - dense) > 0.001) {
        // Out of the shape around the one it is in: nothing changes for the ray.
        under = 1.0;
        tintUnder = vec3f(1.0);
        o = end - face * 0.02;
        continue;
      }
      let into: f32 = select(its, under, leaves);
      let e: vec3f = refract(d, face, dense / into);
      if (dot(e, e) > 0.01) {
        d = e;
        o = end - face * 0.02;
        if (leaves) { dense = under; tintIn = tintUnder; under = 1.0; tintUnder = vec3f(1.0); } else { under = dense; tintUnder = tintIn; dense = its; tintIn = next.rgb; }
        if (dense <= 1.0001) { break; }
      } else {
        d = reflect(d, face);
        o = end + face * 0.02;
      }
    }
  }
` : bendOne(asked)),
      // Where the ray off the mirror starts, and its way.
      aim: () => [`${toWorld()}(p, vec4f(at + n * 1.5, 1.0))`, `${toWorld()}(p, vec4f(reflect(-see, n), 0.0))`],
      // Does a ray meet the triangles of a Mesh In ("rays" on triangles)? Then "walk" also says the way they face where it
      // met them, in triFace (0 0 0 where it met something else), and "met" takes it.
      get tris() { return !worked && tris.length > 0; },
      // A ray from o along d: "t" is how far it goes, "hit" whether it meets the world.
      walk: () => (worked ? `  var t: f32 = 0.0;
  var hit: bool = false;
  {
    let straight: vec4f = ${c.volRay('world', 'hit')}(o, d);
    if (straight.x >= 0.0 && straight.x < ${reach}) { t = max(straight.x - 0.1 - 0.001 * straight.x, 0.0); hit = true; } // (a little before it, as the walk ends: the place is lit from outside the shape)
  }
` : `${triFirst()}  var t: f32 = 0.0;
  var hit: bool = false;
  for (var j: i32 = 0; j < many; j++) {
    let gap: f32 = ${sdf('o + d * t')};
    if (gap < 0.05 + 0.0005 * t) { hit = true; break; }
    t = t + gap;
    if (t > ${reach}) { break; }
  }
${tris.length ? `  var triFace: vec3f = vec3f(0.0);
${triNearer('select(-1.0, t, hit)', 'hit = true; t = max(h.x - 0.05, 0.0); triFace = h.yzw;')}` : ''}`),
      // The place a ray met, in front of the camera: [where, the way it faces, the way it is seen from]. end, way: kernel text.
      // face: with triangles, the way the triangle it met faces (triFace of "walk"), else the volume says it.
      met: (end, way, face) => [`${toView()}(p, vec4f(${end}, 1.0))`, `${toView()}(p, vec4f(${face && !worked && tris.length ? `${c.fn('faceAt', 'vec3f', () => `  if (dot(face, face) > 0.5) { return face; }
  return ${skin()}(p, at);`, ', at: vec3f, face: vec3f')}(p, ${end}, ${face})` : `${skin()}(p, ${end})`}, 0.0))`, `${toView()}(p, vec4f(-${way}, 0.0))`],
      // The lamps on a place, with their shadows: Lit { lit, shine }.
      lamps: () => { c.lib('lit'); return c.fn('lampsAt', 'Lit', () => `  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
${lamps('rough')}  var both: Lit;
  both.lit = lit;
  both.shine = shine;
  return both;`, ', at: vec3f, n: vec3f, see: vec3f, rough: f32'); },
      // The same where the shadow of the surface of the picture itself may come from lampSoft (softFar: how far it is;
      // below 0 for a place a ray met). One function for both: a second copy would write the world into the kernel again.
      lampsSoft: () => { c.lib('lit'); return c.fn('lampsSoft', 'Lit', () => `  var lit: vec3f = vec3f(0.0);
  var shine: vec3f = vec3f(0.0);
${lamps('rough', 'softFar')}  var both: Lit;
  both.lit = lit;
  both.shine = shine;
  return both;`, ', at: vec3f, n: vec3f, see: vec3f, rough: f32, softFar: f32'); },
      // What a ray shows of the place it met: the colour of the world there in that light, and how far it is from the camera.
      shown: (end, at, n, see, got) => { const light = () => `${got}.lit * ${c.u('diffuse')} + ${skyAt(n)} * ${c.u('ambient')}${glows ? ` + vec3f(max(${heat(end)}, 0.0))` : ''}${glowOn(end, `${toWorld()}(p, vec4f(${n}, 0.0))`)}`, before = lit3(looked && tinted ? '' : hue(end), light(), `${got}.shine * ${c.u('gloss', undefined, 'middle')}`, `${sky()} * (pow(1.0 - clamp(dot(${n}, ${see}), 0.0, 1.0), 5.0) * ${c.u('fresnel', undefined, 'middle')})`, end, n, see);
        return `vec4f(${owned.length ? seenLit(before, light(), `${got}.shine`, end, n, see) : before}, max(${c.wired('lens') ? c.in('lens', 'U.grid * 0.5') : 'vec4f(2.0 * U.grid.y, 1.0, 0.0, 0.0)'}.x - ${at}.z, 0.0001))`;
      },
      // (after rough: the way the place a ray met faces, with the normal map or relief of its surface; rough asked seenAs)
      faceBent: (n) => (bending.length ? `      if (rayBent.w > 0.5) { ${n} = ${toView()}(p, vec4f(rayBent.xyz, 0.0)); }\n` : ''),
      rough: (end, n) => (owned.length && end ? seenRough(end, n) : end ? plainRough(end) : c.u('rough', undefined, 'middle')), // (the place a ray meets, not the pixel: one number, or that of its surface with "rays see" on surface)
    },
    // How far that ray goes through the shape, in cells; below 0 when the surface is no shape of the world.
    inside: () => c.fn('inside', 'f32', () => `  let m: vec3f = ${toWorld()}(p, vec4f(n, 0.0));
  let d: vec3f = refract(${toWorld()}(p, vec4f(-see, 0.0)), m, 1.0 / ${index()});
  let o: vec3f = ${toWorld()}(p, vec4f(at, 1.0)) - m * 1.5;
${`${MANY}  var t: f32 = 0.0;
  var out2: bool = false;
  for (var k: i32 = 0; k < many; k++) {
    let gap: f32 = -${sdf('o + d * t')};
    if (k == 0 && gap <= 0.0) { out2 = true; break; } // (the surface is no shape of the world)
    if (gap < 0.05) { break; }
    t = t + max(gap, 0.25);
  }
  if (out2) { return -1.0; }
`}  return t;`, ', at: vec3f, n: vec3f, see: vec3f'),
  };
}
