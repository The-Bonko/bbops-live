// bbops live — Volume Code: a shape written as a distance.
//
// A few lines of WGSL say how far a place is from the surface of your shape, as a Kernel does for a picture. So a shape
// that is in no list can be written down, by hand or by an agent: a mushroom, a cloud, a face of four balls. It is a volume
// like a Shape 3D, so everything behind it works: a Volume Combine, goop, a Volume Surface with a Shade, a Map.
//
// The code gets
//   q      the place in the space of the shape: 0 in its middle, x to the right, y UP, z towards you, in % of the canvas height
//   t      seconds
// and sets
//   d      how far q is from the surface, in the same unit, negative inside (it starts far away)
//   col    the colour there, a vec3f (only when the code speaks of it)
//   look   the material there: CLAY, PLASTIC, CHROME or GLASS, or vec4f(gloss, rough, metal, clear) (only when it speaks of it)
//   density  how much there is at q, for smoke and for rules of your own (only when the code speaks of it)
//
// With a volume wired into "volume" the code can ask it, at q or anywhere else:
//   prev(q)         its distance at q, in the same unit as d
//   prevDensity(q)  its density at q
// Behind a Block Begin that is what the block held one step ago: prev(q + vec3f(1.0, 0.0, 0.0)) is the neighbour to the
// right, so a rule of your own (grow where three neighbours are full, spread, react) is a few lines.
//
// A number written as {name 40} is a slider with that name that starts at 40; {name 40 0 200} gives it a range too.
// There are eight of them (k1 … k8 on the node), in the order the code names them.
//
// The helpers (SDFKIT) are the well-known distances of simple shapes, and smin to join them with a rounded seam.

import { UNIT } from './box.js';
import { CODE_DEFAULTS, CODE_SLIDERS } from './codesliders.js';
import { codeBody } from './codebody.js';
import { MATERIAL, MATERIALS, PLACE, plainRow, turnedTo } from './volume.js';

export const SDFKIT = `
fn sdSphere(q: vec3f, r: f32) -> f32 { return length(q) - r; }
fn sdEllipsoid(q: vec3f, r: vec3f) -> f32 {
  let k0: f32 = length(q / r);
  let k1: f32 = length(q / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 0.000001);
}
fn sdBox(q: vec3f, h: vec3f) -> f32 {
  let e: vec3f = abs(q) - h;
  return length(max(e, vec3f(0.0))) + min(max(e.x, max(e.y, e.z)), 0.0);
}
fn sdRoundBox(q: vec3f, h: vec3f, r: f32) -> f32 { return sdBox(q, h - vec3f(r)) - r; }
fn sdCapsule(q: vec3f, a: vec3f, b: vec3f, r: f32) -> f32 {
  let pa: vec3f = q - a;
  let ba: vec3f = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 0.000001), 0.0, 1.0)) - r;
}
fn sdCone(q: vec3f, a: vec3f, b: vec3f, ra: f32, rb: f32) -> f32 {
  let pa: vec3f = q - a;
  let ba: vec3f = b - a;
  let h: f32 = clamp(dot(pa, ba) / max(dot(ba, ba), 0.000001), 0.0, 1.0);
  return (length(pa - ba * h) - mix(ra, rb, h)) * 0.8;
}
fn sdTorus(q: vec3f, ring: f32, tube: f32) -> f32 { return length(vec2f(length(q.xz) - ring, q.y)) - tube; }
fn sdCylinder(q: vec3f, tall: f32, r: f32) -> f32 {
  let e: vec2f = vec2f(length(q.xz) - r, abs(q.y) - tall);
  return length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0);
}
fn sdPlane(q: vec3f, level: f32) -> f32 { return q.y - level; }
fn smin(a: f32, b: f32, k: f32) -> f32 {
  let w: f32 = max(k, 0.0001);
  let h: f32 = clamp(0.5 + 0.5 * (b - a) / w, 0.0, 1.0);
  return mix(b, a, h) - w * h * (1.0 - h);
}
fn smax(a: f32, b: f32, k: f32) -> f32 { return -smin(-a, -b, k); }
fn nearer(a: f32, b: f32, k: f32) -> f32 { return clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0); }
fn turnX(q: vec3f, deg: f32) -> vec3f { let a: f32 = radians(deg); return vec3f(q.x, q.y * cos(a) - q.z * sin(a), q.y * sin(a) + q.z * cos(a)); }
fn turnY(q: vec3f, deg: f32) -> vec3f { let a: f32 = radians(deg); return vec3f(q.x * cos(a) + q.z * sin(a), q.y, q.z * cos(a) - q.x * sin(a)); }
fn turnZ(q: vec3f, deg: f32) -> vec3f { let a: f32 = radians(deg); return vec3f(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a), q.z); }
`;

const num = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const speaks = (n, word) => new RegExp(`\\b${word}\\s*=[^=]`).test(String(n?.params?.code ?? ''));
const START = `// a mushroom
let cap: f32 = max(sdEllipsoid(q - vec3f(0.0, 8.0, 0.0), vec3f({width 22}, 14.0, {width 22})), -sdPlane(q, 6.0));
let stem: f32 = sdCapsule(q, vec3f(0.0, -18.0, 0.0), vec3f(0.0, 8.0, 0.0), {stem 6});
d = smin(cap, stem, {melt 4});
col = mix(vec3f(0.93, 0.89, 0.92), vec3f(1.0, 0.36, 0.2), nearer(cap, stem, 4.0));`;

// The body: the place in the space of the shape, the things a code may set, the code, and what this row gives of them.
// A place in the space of the shape back in the room (the other way round from turnedTo), for prev().
const asked = (c, row) => c.fn(`prev_${row}`, 'f32', () => `  let size: f32 = max(${c.u('scale')}, 0.0001) * ${UNIT};
  var r: vec3f = vec3f(at.x, -at.y, at.z) * size;
  let ay: f32 = -radians(${c.u('turn')});
  let ax: f32 = -radians(${c.u('tilt')});
  let az: f32 = -radians(${c.u('roll')});
  r = vec3f(r.x * cos(ay) - r.z * sin(ay), r.y, r.z * cos(ay) + r.x * sin(ay));
  r = vec3f(r.x, r.y * cos(ax) + r.z * sin(ax), r.z * cos(ax) - r.y * sin(ax));
  r = vec3f(r.x * cos(az) + r.y * sin(az), r.y * cos(az) - r.x * sin(az), r.z);
  r = r + vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  return ${row === 'sdf' ? `${c.vol('volume')}(r).x / size` : `${c.vol('volume', 'density')}(r).x`};`, ', at: vec3f');
// What the code of a Volume Code has around it, for the names and types it may use (codebody.js).
const VOLUME_AROUND = 'fn prev(q: vec3f) -> f32 {}\nfn prevDensity(q: vec3f) -> f32 {}\nfn shape() -> vec4f {\nlet size: f32 = 1.0;\nlet t: f32 = 0.0;\nlet CLAY: vec4f = vec4f(0.0);\nlet PLASTIC: vec4f = vec4f(0.0);\nlet CHROME: vec4f = vec4f(0.0);\nlet GLASS: vec4f = vec4f(0.0);\nvar d: f32 = 0.0;\nvar col: vec3f = vec3f(0.0);\nvar look: vec4f = vec4f(0.0);\nvar density: f32 = 0.0;\n-> void {';
const NOTHING = 'dot(vec3f(0.0), '; // (prev(q) with no volume wired in: 0)
const body = (c, gives) => {
  let text = codeBody(c.choice('code'), c, { letter: 'k', around: VOLUME_AROUND, given: { U: 'U', q: 'vec3f', p: 'vec3f' } });
  // (the names a code may call: each becomes the function of this node, with the canvas place it wants first)
  if (/\bprevDensity\s*\(/.test(text)) text = text.replace(/\bprevDensity\s*\(/g, c.wired('volume') ? `${asked(c, 'density')}(p.xy, ` : NOTHING);
  if (/\bprev\s*\(/.test(text)) text = text.replace(/\bprev\s*\(/g, c.wired('volume') ? `${asked(c, 'sdf')}(p.xy, ` : NOTHING);
  c.lib('sdfkit');
  return `${turnedTo(c)}  let size: f32 = max(${c.u('scale')}, 0.0001) * ${UNIT};
  q = vec3f(q.x, -q.y, q.z) / size;
  let t: f32 = U.time;
  let CLAY: vec4f = vec4f(${MATERIALS.clay.map(num).join(', ')});
  let PLASTIC: vec4f = vec4f(${MATERIALS['soft plastic'].map(num).join(', ')});
  let CHROME: vec4f = vec4f(${MATERIALS.chrome.map(num).join(', ')});
  let GLASS: vec4f = vec4f(${MATERIALS.glass.map(num).join(', ')});
  var d: f32 = 100000.0;
  var col: vec3f = vec3f(0.8);
  var look: vec4f = vec4f(0.0);
${speaks({ params: { code: c.choice('code') } }, 'density') ? '  var density: f32 = 0.0;\n' : ''}  {
${text}
  }
  ${gives}`;
};

CODE_DEFAULTS.volumecode = START;
export const volumeCode = {
  movesIf: (p) => /(^|[^.\w])t(?!\w)/.test(String(p.code ?? START).replace(/\/\/[^\n]*/g, '')), // (it moves when its code reads the seconds: stillness.js)
  group: 'Volume', title: 'Volume Code', gizmo: { kind: 'space' }, also: ['SDF', 'Wrangle', 'Shader', 'Raymarch', 'Custom shape', 'Distance function', 'WGSL', 'Generate shape', 'Illustration'],
  help: 'Your own shape, written as a distance: a few lines of WGSL that say how far a place is from its surface. For shapes that are in no list: a mushroom, a cloud, a little figure. ' +
    'You have q (the place: 0 in the middle of the shape, y up, in % of the canvas height) and t (seconds), and you set d (the distance, negative inside). Set col for a colour and look for a material (CLAY, PLASTIC, CHROME, GLASS). ' +
    'Helpers: sdSphere(q, r), sdEllipsoid(q, r3), sdBox(q, half3), sdRoundBox(q, half3, r), sdCapsule(q, a, b, r), sdCone(q, a, b, ra, rb), sdTorus(q, ring, tube), sdCylinder(q, halfHeight, r), sdPlane(q, level), ' +
    'smin(a, b, k) and smax(a, b, k) for rounded joins, nearer(a, b, k) to mix colours along a join, turnX, turnY, turnZ(q, degrees). ' +
    'With a volume wired in, prev(q) is its distance at q and prevDensity(q) its density, at any place: behind a Block Begin that is the block one step ago, so prev(q + vec3f(1.0, 0.0, 0.0)) is the neighbour to the right. Set density for smoke or a rule of your own. ' +
    'A number written as {name 40} becomes a slider with that name (eight at most); {name 40 0 200} gives it a range. bbops fills in what WGSL wants beyond that: the type of a let or var, the point of a whole number (let r = 2 * x is fine), vec3<f32> as vec3f, a name WebGL2 keeps for itself; and it says a name or function it does not know on the node, with its line.',
  in: [{ name: 'volume', type: 'volume', help: 'optional: a volume the code can ask with prev(q) (its distance) and prevDensity(q). Behind a Block Begin that is what the block held one step ago' }], types: { out: 'volume' },
  tinted: (n) => speaks(n, 'col'), looked: (n, metal = false) => speaks(n, 'look') || (metal ? ['chrome', 'own'].includes(n.params?.material) : (n.params?.material ?? 'none') !== 'none'),
  params: {
    code: { v: START, code: true, help: 'the WGSL that sets d, the distance from q to the surface of your shape; see the help of this node for what you have' },
    slots: { v: '', hidden: true, code: true, help: 'which slot each slider of the code is kept in ("radius:k1 tint:kc1"): written by bbops when the code changes, so a tuned value, a wire or a key stays with its name. A graph without it keeps its sliders by order' },
    ...Object.fromEntries(Array.from({ length: CODE_SLIDERS }, (_, i) => [`k${i + 1}`, { late: true, hidden: true, v: 0, min: -100000, max: 100000, help: 'a slider of your code' }])),
    ...PLACE,
    scale: { tab: 'Place', v: 1, min: 0.01, max: 20, soft: [0.1, 4], help: 'how large the whole shape is: 2 is twice as large' },
    turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'around the upright axis, in degrees' },
    tilt: { tab: 'Place', v: 0, min: -180, max: 180, help: 'forwards or backwards, in degrees' },
    roll: { tab: 'Place', v: 0, min: -180, max: 180, help: 'in the plane of the canvas, in degrees' },
    careful: { tab: 'Advanced', late: true, v: 1, min: 0.2, max: 1, help: 'makes a ray take smaller steps: lower it when the shape shows holes or rings, which happens when your distance is larger than the true one (after bending or stretching q)' },
    ...MATERIAL,
  },
  out: { out: () => '' },
  volume: {
    sdf: (c) => body(c, `return vec4f(d * size * clamp(${c.u('careful')}, 0.05, 1.0));`),
    color: (c) => (volumeCode.tinted({ params: { code: c.choice('code') } }) ? body(c, 'return vec4f(col, 1.0);') : '  return vec4f(0.0);'),
    look: (c) => {
      const own = speaks({ params: { code: c.choice('code') } }, 'look'), m = c.choice('material');
      const fixed = m === 'own' ? `vec4f(${c.u('gloss')}, clamp(${c.u('rough')}, 0.05, 1.0), clamp(${c.u('metal')}, 0.0, 1.0), clamp(${c.u('clear')}, 0.0, 1.0))` : MATERIALS[m] ? `vec4f(${MATERIALS[m].map(num).join(', ')})` : 'vec4f(0.0)';
      return own ? body(c, `if (look.y <= 0.0) { return ${fixed}; }\n  return look;`) : `  return ${fixed};`;
    },
    density: (c) => (speaks({ params: { code: c.choice('code') } }, 'density') ? body(c, 'return vec4f(density);') : plainRow('density', `${c.solid()}(p).x`)),
    own: (c) => `${turnedTo(c)}  return vec4f(q, 1.0);`,
    frame: (c) => `${turnedTo(c)}  return vec4f(q, 1.0);`,
  },
  uses: ['a shape that is in no list: a mushroom, a cloud, a little figure', 'a shape an agent writes for you from a description'],
};
