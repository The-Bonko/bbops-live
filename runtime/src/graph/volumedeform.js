// bbops live — Volume Deform: a solid that is twisted and bent.
//
// Nothing is pushed: for a place in the bent picture it works out where that was in the straight shape, and asks the
// volume there. Everything a volume says goes along that way: its distance, its colour, and the space a texture lies in.
//
// a runs along the shape, v is where it bends to, w is across. Between the two ends of a stretch ("length") it twists or
// bends; past the ends it goes on straight, as it is turned there.
//
// How far may a ray walk? The volume says that around the place in the straight shape a ball of g is free of it.
//   twist   a step s here is at most s * (g2 / 2 + sqrt(1 + g2 * g2 / 4)) there, with g2 = turn per cell * how far from the
//           middle line. And whatever the turn is, nothing gets further away than it can turn altogether.
//   bend    round the centre of the bend, "ro" away from it (1: on the middle line), a step is made longer 1 / ro times. On
//           the way there ro gets smaller by at most curve * s, so s = g * ro / (1 + curve * g) is always free.
// The two ends and the middle are three pieces, each looked at by itself: the ends are only turned, which changes no distance.
// So they may lie across each other too, as when a ring closes.
//
// Three more for modelling, all on the straight shape, before it is twisted and bent (plan/modelling-step-1-28-dec-2026.md):
//   mirror  a place on the other side of the middle asks its mirror image: |x| changes no distance by more than x does, so
//           the distance stays one a ray can walk (it may be less than the real one, never more).
//   round   the surface moves out by r: d - r, with every edge rounded by r.
//   shell   only a wall stays, as thick as "shell", inward from the surface: |d + t/2| - t/2.
// A distance that leans (y, a Volume Displace in front of it) is shaped as x times y, which grows at most y times as fast:
// so after it, over y again, it is still safe.

import { UNIT } from './box.js';

const FAR = '1000000000.0';
// (a function of its own always begins with p, a place in the canvas; the place in space comes after it)
const FRAME = 'e: vec3f, at: vec3f, o: vec3f, fx: vec3f, fy: vec3f, fz: vec3f';
const HANDED = 'at, o, fx, fy, fz';
const rad = (c, k) => `radians(${c.u(k)})`;
const stretch = (c) => `max(${c.u('length')}, 0.1) * ${UNIT}`;

// Where a place in the untwisted shape is in the world. e: a, v, w.
const world = (c) => c.fn('world', 'vec3f', () => `  var s: vec3f = e;
${c.has('twist') ? `  let span: f32 = ${stretch(c)};
  let turned: f32 = -${rad(c, 'twist')} * clamp(s.x / span, -0.5, 0.5);
  s = vec3f(s.x, s.y * cos(turned) - s.z * sin(turned), s.y * sin(turned) + s.z * cos(turned));
` : ''}  s.x = s.x + ${c.u('middle')} * ${UNIT};
  let way: f32 = ${rad(c, 'direction')};
  s = vec3f(s.x, s.y * cos(way) - s.z * sin(way), s.y * sin(way) + s.z * cos(way));
  let q: vec3f = ${{ x: 'vec3f(s.x, -s.y, s.z)', y: 'vec3f(s.y, s.x, s.z)', z: 'vec3f(s.z, -s.y, s.x)' }[c.choice('axis')]} - o;
  return at + vec3f(dot(fx, q), dot(fy, q), dot(fz, q));`, `, ${FRAME}`);

// How far the twisted shape is from there: x safe, y how fast w can grow at most, z about how far it really
// is, w a distance that is 0 where the surface is and grows no faster than that (x may be more than w / y).
const shapes = (c) => c.has('round') || c.has('shell');
const shapeText = (c) => `  var v: vec4f = v0;
${c.has('round') ? `  let rr: f32 = max(${c.u('round')}, 0.0);
  v = vec4f((v.x * lean - rr) / lean, v.y, v.z - rr, select(v.w, v.w - rr, v.w != 0.0));
` : ''}${c.has('shell') ? `  let hs: f32 = max(${c.u('shell')}, 0.0) * 0.5;
  if (hs > 0.0) { v = vec4f((abs(v.x * lean + hs) - hs) / lean, v.y, abs(v.z + hs) - hs, select(v.w, abs(v.w + hs) - hs, v.w != 0.0)); }
` : ''}`;
const twisted = (c) => c.fn('twisted', 'vec4f', () => {
  const g = (shapes(c) ? `  let v0: vec4f = ${c.vol('volume')}(${world(c)}(p, e, ${HANDED}));
  let lean: f32 = ${c.leans('volume') ? 'max(v0.y, 1.0)' : '1.0'};
${shapeText(c)}` : `  let v: vec4f = ${c.vol('volume')}(${world(c)}(p, e, ${HANDED}));
  let lean: f32 = ${c.leans('volume') ? 'max(v.y, 1.0)' : '1.0'};
`) + `  let real: f32 = ${c.leans('volume') ? 'select(v.x, v.z, v.y > 0.5)' : 'v.x'};
  let even: f32 = ${c.longer('volume') ? 'select(v.x * lean, v.w, v.w != 0.0)' : 'v.x * lean'};
`;
  if (!c.has('twist')) return `${g}  return vec4f(v.x, lean, real, even);`;
  return `${g}  let span: f32 = ${stretch(c)};
  let whole: f32 = abs(${rad(c, 'twist')});
  let r: f32 = length(e.yz);
  let g2: f32 = whole / span * r * 0.5;
  let steep: f32 = g2 + sqrt(1.0 + g2 * g2);
  let free: f32 = abs(v.x);
  let past: f32 = max(abs(e.x) - span * 0.5, 0.0);
  let s: f32 = max(free / steep, max(free - 2.0 * sin(min(whole, 3.14159265) * 0.5) * r, min(free, past)));
  return vec4f(select(s, -s, v.x < 0.0), lean * steep, real, even);`;
}, `, ${FRAME}`);

// "mirror": the place it asks, in the frame of the shape. x keeps the right half, y the upper one (y runs down the canvas),
// z the near one. Without a mirror it asks o itself, and the kernel text is as it was.
const MIRRORS = ['off', 'x', 'y', 'z', 'x and y', 'x and z', 'y and z', 'x, y and z'];
const mirrored = (c) => (c.choice('mirror') || 'off') !== 'off';
const mirrorText = (c) => {
  const m = c.choice('mirror') || 'off';
  if (m === 'off') return '';
  const on = (k) => m.includes(k);
  return `  let m: vec3f = vec3f(${on('x') ? 'abs(o.x)' : 'o.x'}, ${on('y') ? '-abs(o.y)' : 'o.y'}, ${on('z') ? 'abs(o.z)' : 'o.z'});\n`;
};
// The walk both the distance and the other rows begin with: "here" is the place (a, v, w), "best" what "twisted" says of
// the piece that is nearest and "from" where in the straight shape that is.
const pieces = (c) => {
  const axis = c.choice('axis'), own = c.choice('attach') === 'object' && c.single('volume'), frame = own && c.vol('volume', 'frame');
  return `  let at: vec3f = p;
  var o: vec3f = p - vec3f(U.grid * 0.5, 0.0);
  var fx: vec3f = vec3f(1.0, 0.0, 0.0);
  var fy: vec3f = vec3f(0.0, 1.0, 0.0);
  var fz: vec3f = vec3f(0.0, 0.0, 1.0);
${own ? `  let mid: vec4f = ${frame}(p);
  if (mid.w > 0.5) {
    // (a long step, so nothing is lost in the difference)
    o = mid.xyz;
    fx = (${frame}(p + vec3f(1000.0, 0.0, 0.0)).xyz - o) * 0.001;
    fy = (${frame}(p + vec3f(0.0, 1000.0, 0.0)).xyz - o) * 0.001;
    fz = (${frame}(p + vec3f(0.0, 0.0, 1000.0)).xyz - o) * 0.001;
  }
` : ''}${mirrorText(c)}  var here: vec3f = ${{ x: 'vec3f(m.x, -m.y, m.z)', y: 'vec3f(m.y, m.x, m.z)', z: 'vec3f(m.z, -m.y, m.x)' }[axis].replace(/m\./g, mirrored(c) ? 'm.' : 'o.')};
  let way: f32 = ${rad(c, 'direction')};
  here = vec3f(here.x - ${c.u('middle')} * ${UNIT}, here.y * cos(way) + here.z * sin(way), here.z * cos(way) - here.y * sin(way));
${c.has('bend') ? `  let whole: f32 = ${rad(c, 'bend')};
  let side: f32 = select(1.0, -1.0, whole < 0.0);
  let arc: f32 = max(abs(whole), 0.00001) * 0.5;
  let span: f32 = ${stretch(c)};
  let curve: f32 = 2.0 * arc / span;
  let b: vec2f = vec2f(here.x, here.y * side);
  let arm: vec2f = vec2f(curve * b.x, 1.0 - curve * b.y);
  let ro: f32 = length(arm);
  let phi: f32 = atan2(arm.x, arm.y);
  var best: vec4f = vec4f(${FAR}, 1.0, ${FAR}, ${FAR});
  var from1: vec3f = here;
  if (abs(phi) <= arc) {
    from1 = vec3f(phi / curve, (2.0 * b.y - curve * dot(b, b)) / (1.0 + ro) * side, here.z);
    best = ${twisted(c)}(p.xy, from1, ${HANDED});
  }
  // The two ends, the nearest first. "off" is how far this place is from the piece at least, so mostly one is enough.
  var end: f32 = select(1.0, -1.0, phi < 0.0);
  let sh: f32 = sin(arc * 0.5);
  let many: i32 = min(2, i32(U.view.x) + 2);
  for (var k: i32 = 0; k < many; k++) {
    let e: vec2f = vec2f((b.x * end - sin(arc) / curve), b.y - 2.0 * sh * sh / curve);
    let out1: f32 = e.x * cos(arc) + e.y * sin(arc);
    let off: f32 = -out1;
    if (off < best.x) {
      let there: vec3f = vec3f((out1 + span * 0.5) * end, (e.y * cos(arc) - e.x * sin(arc)) * side, here.z);
      var got: vec4f = ${twisted(c)}(p.xy, there, ${HANDED});
      if (off > got.x) { got = vec4f(off, 1.0, off, off); }
      if (got.x < best.x) { best = got; from1 = there; }
    }
    end = -end;
  }
  let tight: f32 = clamp((1.0 + curve * abs(best.x)) / max(ro, 0.0001), 1.0, 20.0);
` : `  let from1: vec3f = here;
  let best: vec4f = ${twisted(c)}(p.xy, here, ${HANDED});
  let tight: f32 = 1.0;
`}`;
};
// "warp": the whole shape flows, as seen through moving water. Every place asks the shape a little further on, by a noise
// in space with three parts. That noise never rises faster than 7.1 per step of its lattice, so three of them move two
// places at most 1 + sqrt(3) * 7.1 * amount / size times further apart than they were: the distance is made smaller by
// that much, and no ray passes the surface. It comes last, after the twist and the bend.
const warps = (c) => c.has('warp');
const warpText = (c) => {
  c.lib('space'); c.lib('spaceone');
  return `  let wwide: f32 = max(${c.has('warpSize') ? c.u('warpSize') : '30.0'}, 0.5) * ${UNIT};
  let wq: vec3f = (p - vec3f(U.grid * 0.5, 0.0)) / wwide + vec3f(300.0);
  let wt: f32 = U.time * ${c.has('warpSpeed') ? c.u('warpSpeed') : '0.3'};
  let wamt: f32 = ${c.u('warp')};
  let wp: vec3f = p + vec3f(spone(wq, wt, 11u, true), spone(wq + vec3f(17.3, 5.1, 9.7), wt, 12u, true), spone(wq - vec3f(7.9, 13.3, 3.1), wt, 13u, true)) * wamt;
  let wsteep: f32 = 1.0 + 12.3 * abs(wamt) / wwide;
`;
};
// A body that speaks of p as a place in space, as a function of its own that gets that place handed.
const handed = (c, name, body) => `${c.fn(name, 'vec4f', () => `  {
  let p: vec3f = p3;
${body}
  }`, ', p3: vec3f')}(p.xy, wp)`;
const plainRowOf = (c, name) => `${pieces(c)}  return ${c.vol('volume', name)}(${world(c)}(p.xy, from1, ${HANDED}));`;
const row = (name) => (c) => (!c.wired('volume') ? '  return vec4f(0.0);' : warps(c) ? `${warpText(c)}  return ${handed(c, 'warped_' + name, plainRowOf(c, name))};` : plainRowOf(c, name));
const plainSdf = (c) => `${pieces(c)}  return vec4f(best.x / tight, best.y * tight, best.z, best.w);`;

export const volumeDeform = {
  group: 'Volume', title: 'Volume Deform', also: ['Bend', 'Twist', 'Deform', 'Curl', 'Roll up', 'Wring', 'Screw', 'Spiral', 'Arc', 'Ring', 'Curve', 'Warp', 'Mirror half', 'Shell', 'Hollow', 'Round edges', 'Fillet', 'Bevel'],
  help: 'Twists, bends and warps a solid: letters that lie round a ring, a bar that is wrung, a word that flows as under water ("warp"). Its colours and a texture on the object go along. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire the same volume into "world" of a Shade for shadows and mirrors. ' +
    'It twists first and bends the twisted shape then; for the other way round put two behind each other. A Volume Displace behind it gives dents that bend along. ' +
    'For modelling ("Model") it also mirrors the shape in its middle, rounds its edges and makes it hollow with a wall ("shell"), all before the twist and the bend.',
  in: [{ name: 'volume', type: 'volume', help: 'the solid that is twisted and bent' }],
  types: { out: 'volume' },
  fresh: { twist: 90 },
  params: {
    twist: { v: 0, wakes: true, min: -3600, max: 3600, soft: [-360, 360], help: 'how far one end is turned against the other, in degrees' },
    bend: { v: 0, wakes: true, min: -360, max: 360, help: 'how far it is bent, in degrees: 180 is half a ring, 360 a whole one. For a ring that closes, set "length" to how long the shape is' },
    warp: { v: 0, wakes: true, min: 0, max: 400, soft: [0, 80], px: true, help: 'lets the whole shape flow, as seen through moving water: how far a place is pushed at most, in pixels. Its colours and its material flow along. It costs three noises for every step of a ray, and a ray takes shorter steps: raise "steps" of the Volume Surface when holes show' },
    warpSize: { label: 'warp size', v: 30, wakes: true, late: true, min: 0.5, max: 400, soft: [5, 100], help: 'how large the waves of "warp" are, in % of the canvas height' },
    warpSpeed: { label: 'warp speed', v: 0.3, wakes: true, late: true, min: 0, max: 10, soft: [0, 2], help: 'how fast "warp" flows: 0 stands still' },
    axis: { v: 'x', choice: ['x', 'y', 'z'], label: 'along', help: 'what is the length of the shape: x from left to right (a word), y from top to bottom (a tower), z from front to back' },
    direction: { v: 0, min: -180, max: 180, help: 'to which side it bends, in degrees around its length. For x and z: 0 is upwards, 90 towards you or sideways. For y: 0 is to the right' },
    length: { tab: 'Place', v: 60, min: 0.1, max: 1000, soft: [10, 200], help: 'over how long a stretch it twists and bends, in % of the canvas height. What sticks out at the ends goes on straight' },
    middle: { tab: 'Place', v: 0, min: -500, max: 500, soft: [-50, 50], help: 'where the middle of that stretch is, along the shape, in % of the canvas height: 0 is the middle of the shape' },
    mirror: { tab: 'Model', v: 'off', choice: MIRRORS, help: 'mirrors the shape in its middle, before it is twisted or bent: "x" puts the right half onto the left, "y" the upper half onto the lower, "z" the near half onto the far one. Its colours mirror along. The middle is that of the shape itself when "attach" is "object" and one shape comes in, else the middle of the canvas (behind a Volume Combine, as in a Model)' },
    round: { tab: 'Model', v: 0, wakes: true, late: true, min: 0, max: 400, soft: [0, 40], px: true, help: 'rounds every edge of the shape by this much, in pixels: the shape grows by as much. 0 leaves it as it is' },
    shell: { tab: 'Model', v: 0, wakes: true, late: true, min: 0, max: 400, soft: [0, 40], px: true, help: 'makes the shape hollow, with a wall this thick, in pixels, inward from its surface: cut it open with a Volume Combine (subtract) to see inside. 0 leaves it solid' },
    attach: { tab: 'Place', v: 'object', choice: ['object', 'world'], help: '"object": it bends along its own axes, also when a Shape 3D or an Extrude is moved or turned. "world": along those of the canvas, from its middle, so a shape that moves goes through the bend. Behind a Volume Combine it is always the world' },
  },
  out: { out: () => '' },
  volume: {
    through: 'volume',
    sdf: (c) => (!c.wired('volume') ? `  return vec4f(${FAR});` : warps(c) ? `${warpText(c)}  let v: vec4f = ${handed(c, 'warped', plainSdf(c))};\n  return vec4f(v.x / wsteep, v.y * wsteep, v.z, v.w);` : plainSdf(c)),
    color: row('color'), density: row('density'), id: row('id'), heat: row('heat'), own: row('own'), ownb: row('ownb'), velocity: row('velocity'), look: row('look'),
  },
  uses: ['a word that lies round a ring', 'a bar that is wrung like a cloth'],
};
