// bbops live — Map: a texture that lies on a surface instead of on the screen.
//
// A field is a picture in the canvas: it is asked at a place of the canvas, p. Map asks it at another place, one that
// is worked out from where the surface is in the world and which way it faces there. So the pattern stays where it is
// when the camera moves. It is for what a material reads per place: "roughMap", "clearMap", "reliefMap" and the colours.
//
// The world is that of the agreement on the camera (CONCEPT.md): x to the right, y down, z towards the viewer, with
// (0, 0, 0) in the middle of the canvas. With "size" 1 a texture seen from the front lies as it does in the canvas.
//
// Before compiling, surfacerig.js wires the depth and normal of the surface into hidden inputs, and camerarig.js the
// parts of the camera that surface is seen through.
//
// On a shape ("attach" object) it lies in the space of that shape instead (the row "own" of a volume, volume.js), so it
// moves and turns with the shape. A surface whose shape has no space of its own (points, a fluid, an
// Extrude of an older graph that says nothing of its Place) gets the world.

import { LENS, SLOPE, VIEW_PARTS, slopeText } from './shade.js';

const GONE = '100000000.0'; // in pixels: from here on there is no surface

// The place a ray of a Shade met (rays.js, "rays see" on surface), while that Shade asks a surface there for its colour and
// look: rayAt is that place in the world of this file (w 1 while it is asked), rayFace the way it faces there, rayOwn and
// rayOwnFace the same in the space of the shape it lies on (w 1 where it has one). A Map that a Shade asks so (its hidden
// "inRays", set by surfacerig.js) gives the texture there instead of at the pixel. rayLook, rayMetal and rayCol are what
// the Shade got back: the look, the metal and the colour of that surface (y of rayLook, w of rayCol below 0: nothing).
// rayJx, rayJy and rayJz: how far the space of the shape moves for a step along x, y and z of the world, there (a Map
// "as" normal map turns its normal back into the world with them). rayBent: the way that surface faces there with its
// normal map or relief on it, in the world (w 1 where it has one).
export const RAY_HIT = `
var<private> rayAt: vec4f = vec4f(0.0);
var<private> rayFace: vec3f = vec3f(0.0, 0.0, 1.0);
var<private> rayOwn: vec4f = vec4f(0.0);
var<private> rayOwnFace: vec4f = vec4f(0.0);
var<private> rayLook: vec4f = vec4f(-1.0);
var<private> rayMetal: f32 = 0.0;
var<private> rayCol: vec4f = vec4f(-1.0);
var<private> rayJx: vec3f = vec3f(1.0, 0.0, 0.0);
var<private> rayJy: vec3f = vec3f(0.0, 1.0, 0.0);
var<private> rayJz: vec3f = vec3f(0.0, 0.0, 1.0);
var<private> rayBent: vec4f = vec4f(0.0);
`;

// The text of the texture at a place of the world, as a function (p, w, m): w is that place in cells from the middle of
// the canvas, m which way the surface faces there (length 1). It knows nothing of a screen or a camera, so something
// else that finds a place, a ray that hits a shape, can ask it too.
//
// "as" normal map: what it gives is not the texture but how much it tilts the surface, in the space it lies in (xyz): the
// picture is read as a normal map (red to the right of the picture, green up), and ta and up say which way the right and
// the top of the picture lie on the surface there.
export const mapAt = (c, input = 'source') => c.fn('mapAt', 'vec4f', () => {
  const bumps = c.choice('as') === 'normal map';
  // (with "repeat": the canvas over and over, or in hex tiles; see mapHex)
  const repeat = c.choice('repeat');
  const raw = (u) => (repeat === 'hex' ? `${mapHex(c, input)}(p, ${u})` : c.in(input, `U.grid * 0.5 + ${repeat === 'tile' ? WRAP(u) : u}`));
  const at = (u, ta, up) => (bumps ? `${mapBump(c)}(p, ${raw(u)}, ${ta}, ${up})` : raw(u));
  // Seen from the side, what is nearer lies to the left; from above, nearer is lower.
  // Around: the canvas once around at "size" 1, its middle in front ("sphere" also once from the top to the bottom).
  const round = `atan2(q.x, q.z) * 0.15915494 * U.grid.x / max(${c.u('size')}, 0.001)`;
  const flat = { front: 'q.xy', top: 'q.xz', side: 'vec2f(-q.z, q.y)', cylinder: `vec2f(${round}, q.y)`,
    sphere: `vec2f(${round}, (asin(clamp(q.y / max(length(q), 0.0001), -1.0, 1.0)) * 0.31830989) * U.grid.y / max(${c.u('size')}, 0.001))` }[c.choice('projection')];
  const around = 'normalize(vec3f(q.z, 0.0, -q.x) + vec3f(0.000001, 0.0, 0.0))';
  const axes = { front: ['vec3f(1.0, 0.0, 0.0)', 'vec3f(0.0, -1.0, 0.0)'], top: ['vec3f(1.0, 0.0, 0.0)', 'vec3f(0.0, 0.0, -1.0)'], side: ['vec3f(0.0, 0.0, -1.0)', 'vec3f(0.0, -1.0, 0.0)'],
    cylinder: [around, 'vec3f(0.0, -1.0, 0.0)'], sphere: [around, 'normalize(normalize(q) * (q.y / max(length(q), 0.0001)) - vec3f(0.0, 1.0, 0.0) + vec3f(0.0, 0.0, 0.000001))'] }[c.choice('projection')];
  const to = c.choice('counts') === 'middle' ? `vec3f(${c.u('x')}, ${c.u('y')}, ${c.u('z')}) * 0.01 * U.grid.y`
    : `vec3f((${c.u('x')} - 50.0) * U.grid.x, (${c.u('y')} - 50.0) * U.grid.y, ${c.u('z')} * U.grid.y) * 0.01`;
  const start = `  let q: vec3f = (w - ${to}) / max(${c.u('size')}, 0.001);
`;
  if (flat) return `${start}  return ${at(flat, ...(axes || []))};`;
  // Three sides that run into each other. What is seen from the back, the left or below is turned around, so letters
  // read well there too. A side that hardly counts is not worked out.
  return `${start}  let a: vec3f = abs(m);
  let k: vec3f = pow(a / max(max(a.x, max(a.y, a.z)), 0.0001), vec3f(max(${c.u('blend')}, 1.0)));
  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
  if (k.x > 0.002) { sum = sum + ${at('vec2f(select(q.z, -q.z, m.x >= 0.0), q.y)', 'vec3f(0.0, 0.0, select(1.0, -1.0, m.x >= 0.0))', 'vec3f(0.0, -1.0, 0.0)')} * k.x; all = all + k.x; }
  if (k.y > 0.002) { sum = sum + ${at('vec2f(q.x, select(q.z, -q.z, m.y >= 0.0))', 'vec3f(1.0, 0.0, 0.0)', 'vec3f(0.0, 0.0, select(-1.0, 1.0, m.y >= 0.0))')} * k.y; all = all + k.y; }
  if (k.z > 0.002) { sum = sum + ${at('vec2f(select(-q.x, q.x, m.z >= 0.0), q.y)', 'vec3f(select(-1.0, 1.0, m.z >= 0.0), 0.0, 0.0)', 'vec3f(0.0, -1.0, 0.0)')} * k.z; all = all + k.z; }
  return sum / max(all, 0.0001);`;
}, ', w: vec3f, m: vec3f');

// "repeat" tile: a place u (cells from the middle of the canvas) back into the canvas, so the canvas lies over and over.
const WRAP = (u) => `((fract((${u}) / U.grid + 0.5) - 0.5) * U.grid)`;
// "repeat" hex: the canvas over and over, but in tiles of a grid of triangles about 0.6 of a canvas high, each corner moved
// by a step of its own; in every place the three corners around it count, most the nearest, so no grid shows (after
// Heitz and Neyret, "High-performance by-example noise", and Mikkelsen, "Practical real-time hex-tiling"). It is only
// moved, not turned, so a normal map stays right.
const mapHex = (c, input) => c.fn('mapHex', 'vec4f', () => {
  const tap = (v) => `${c.in(input, `U.grid * 0.5 + ${WRAP(`u + mapStep(${v}) * U.grid`)}`)}`;
  c.lib('mapstep');
  return `  let s: vec2f = u / U.grid.y * 1.7320508;
  let g: vec2f = vec2f(s.x - 0.57735027 * s.y, 1.15470054 * s.y);
  let b: vec2f = floor(g);
  let f: vec2f = g - b;
  let z: f32 = 1.0 - f.x - f.y;
  var w: vec3f = vec3f(z, f.y, f.x);
  var v1: vec2f = b;
  var v2: vec2f = b + vec2f(0.0, 1.0);
  var v3: vec2f = b + vec2f(1.0, 0.0);
  if (z < 0.0) { w = vec3f(-z, 1.0 - f.y, 1.0 - f.x); v1 = b + vec2f(1.0, 1.0); v2 = b + vec2f(1.0, 0.0); v3 = b + vec2f(0.0, 1.0); }
  let k: vec3f = pow(max(w, vec3f(0.0)), vec3f(${c.u('sharp')}));
  let all: f32 = max(k.x + k.y + k.z, 0.000001);
  // (in a loop, so the texture stands once in the kernel: under WebGL2 that builds much faster)
  var sum: vec4f = vec4f(0.0);
  let three: i32 = min(3, max(i32(U.shadow), 16));
  for (var i: i32 = 0; i < three; i++) {
    let v: vec2f = select(select(v1, v2, i == 1), v3, i == 2);
    sum = sum + ${tap('v')} * select(select(k.x, k.y, i == 1), k.z, i == 2);
  }
  return sum / all;`;
}, ', u: vec2f');
// The step of a corner of that grid: two numbers from 0 to 1, the same on every computer.
export const MAP_STEP = `
fn mapStep(v: vec2f) -> vec2f {
  var h: u32 = (u32(i32(v.x) + 65536) * 73856093u) ^ (u32(i32(v.y) + 65536) * 19349663u);
  h = (h ^ (h >> 13u)) * 1274126177u;
  h = h ^ (h >> 16u);
  return vec2f(f32(h & 65535u), f32(h >> 16u)) / 65535.0;
}
`;

// A pixel of a normal map as a tilt: s the picture there, ta and up which way its right and its top lie. Where there is no
// picture (outside an Image), no tilt.
const mapBump = (c) => c.fn('mapBump', 'vec4f', () => `  if (s.a <= 0.0) { return vec4f(0.0, 0.0, 0.0, s.a); }
  let t: vec3f = s.rgb / s.a * 2.0 - vec3f(1.0);
  return vec4f((ta * t.x + up * (t.y * ${c.choice('green') === 'down' ? '-1.0' : '1.0'})) * ${c.u('bumps')}, s.a);`, ', s: vec4f, ta: vec3f, up: vec3f');
// The way the surface faces at p, in front of the camera (as the Shade has it).
const mapFace = (c, place) => c.fn('mapFace', 'vec3f', () => (c.wired('normal') ? `  let nv: vec4f = ${c.in('normal')};
  if (nv.w > 0.001 && dot(nv.xyz, nv.xyz) > 0.000001) { return normalize(nv.xyz); }
  return vec3f(0.0, 0.0, 1.0);` : `  let at: vec3f = ${place}(p);
${slopeText(place)}  return ${SLOPE};`));
// A tilt d in the space of the shape, in front of the camera: from how that space and the place move from this pixel to the
// next ones (so it turns, and is as large, as the shape is there).
const ownTurn = (c, place) => c.fn('ownTurn', 'vec3f', () => `  let o: vec4f = ${c.in('own')};
  let at: vec3f = ${place}(p);
  var ox: vec4f = ${c.in('own', 'p + vec2f(1.0, 0.0)')};
  var ax: vec3f = ${place}(p + vec2f(1.0, 0.0)) - at;
  if (ox.w < 0.5) { ox = ${c.in('own', 'p - vec2f(1.0, 0.0)')}; ax = ${place}(p - vec2f(1.0, 0.0)) - at; }
  var oy: vec4f = ${c.in('own', 'p + vec2f(0.0, 1.0)')};
  var ay: vec3f = ${place}(p + vec2f(0.0, 1.0)) - at;
  if (oy.w < 0.5) { oy = ${c.in('own', 'p - vec2f(0.0, 1.0)')}; ay = ${place}(p - vec2f(0.0, 1.0)) - at; }
  let ex: vec3f = ox.xyz - o.xyz;
  let ey: vec3f = oy.xyz - o.xyz;
  let g: vec3f = vec3f(dot(ex, ex), dot(ex, ey), dot(ey, ey));
  let det: f32 = g.x * g.z - g.y * g.y;
  if (ox.w < 0.5 || oy.w < 0.5 || abs(det) < 0.00000001) { return vec3f(0.0); }
  let a: f32 = (g.z * dot(ex, d) - g.y * dot(ey, d)) / det;
  let b: f32 = (g.x * dot(ey, d) - g.y * dot(ex, d)) / det;
  let k: f32 = sqrt(length(cross(ax, ay)) / max(length(cross(ex, ey)), 0.00000001));
  return (ax * a + ay * b) / max(k, 0.000001);`, ', d: vec3f');
// A face n with a tilt d on it: d along the surface only.
const tilted = (n, d) => `normalize(${n} + ${d} - ${n} * dot(${d}, ${n}))`;

// "filter" on pixel: the texture as the whole pixel sees it. dx and dy are how far the world moves from this pixel to the
// next one to the right and down. Where that is more than a cell of the texture, one place per pixel would skip over its
// detail, and far off it would flicker as the camera moves: then four places spread over the pixel (a turned grid, as
// the samples of a render) are averaged. Near by, where a pixel covers less than a cell, it is one place as before.
// (Across an outline the next pixel lies on another thing far behind: so the spread is held to a few cells.)
const mapPixel = (c) => c.fn('mapPixel', 'vec4f', () => `  let wide: f32 = max(length(dx), length(dy)) / max(${c.u('size')}, 0.001);
  if (wide <= 1.0) { return ${mapAt(c)}(p, w, m); }
  let hold: f32 = min(1.0, 8.0 / wide);
  let a: vec3f = dx * hold;
  let b: vec3f = dy * hold;
  return (${mapAt(c)}(p, w - 0.125 * a - 0.375 * b, m) + ${mapAt(c)}(p, w + 0.375 * a - 0.125 * b, m)
    + ${mapAt(c)}(p, w + 0.125 * a + 0.375 * b, m) + ${mapAt(c)}(p, w - 0.375 * a + 0.125 * b, m)) * 0.25;`, ', w: vec3f, m: vec3f, dx: vec3f, dy: vec3f');

// The texture of a Map that a Shade also asks at the places its rays meet ("inRays" on): first where and which way (way 3: at
// the place a ray met, in the world; 2: there, in the space of the shape; 1: on the surface, in the space of the shape; 0: on
// the surface, in the world), then the texture once, then for a normal map the tilt on the face of that way.
// tex(w, m, dx, dy): kernel text of the texture at w facing m; place: the function of the place in front of the camera.
const rayedOut = (c, { tex, place, pixel, bumps }) => {
  const own = c.wired('own'), rows = c.wired('row0'), two = own && c.wired('ownb') && !bumps;
  const R = (v) => `row0.xyz * ${v}.x + row1.xyz * ${v}.y + row2.xyz * ${v}.z`;
  c.lib('rayhit');
  if (pixel) c.lib('cover');
  return `  var mw: vec3f = vec3f(0.0);
  var mm: vec3f = vec3f(0.0, 0.0, 1.0);
  var mdx: vec3f = vec3f(0.0);
  var mdy: vec3f = vec3f(0.0);
  var way: i32 = 0;
${bumps ? '  var mn: vec3f = vec3f(0.0, 0.0, 1.0);\n' : ''}${rows ? VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('') : ''}  if (rayAt.w > 0.5) {
    mw = rayAt.xyz;
    mm = rayFace;
    way = 3;
${own ? `    if (rayOwn.w > 0.5 && rayOwnFace.w > 0.5) {
      mw = rayOwn.xyz;
      mm = rayOwnFace.xyz;
      way = 2;
    }
` : ''}  } else {
${c.wired('depth') ? `    if (${c.in('depth')}.x >= ${GONE}) { return vec4f(0.0); } // no surface here
` : ''}${own ? `    let o: vec4f = ${c.in('own')};
    let on: vec4f = ${c.in('ownnormal')};
    if (o.w > 0.5 && on.w > 0.5) { // in the space of the shape
      mw = o.xyz;
      mm = on.xyz;
      way = 1;
${pixel ? `      // (how far the space of the shape moves to the next pixel, where that pixel is on the shape too)
      let oe: f32 = pixelCells();
      let ox: vec4f = ${c.in('own', 'p + vec2f(oe, 0.0)')};
      let oy: vec4f = ${c.in('own', 'p + vec2f(0.0, oe)')};
      mdx = select(vec3f(0.0), ox.xyz - o.xyz, ox.w > 0.5);
      mdy = select(vec3f(0.0), oy.xyz - o.xyz, oy.w > 0.5);
` : ''}    }
` : ''}    if (way == 0) {
      let at: vec3f = ${place}(p);
${c.wired('normal') ? `      let nv: vec4f = ${c.in('normal')};
      var n: vec3f = vec3f(0.0, 0.0, 1.0);
      if (nv.w > 0.001 && dot(nv.xyz, nv.xyz) > 0.000001) { n = normalize(nv.xyz); }
` : `${slopeText(place).replace(/^/gm, '    ')}      let n: vec3f = ${SLOPE};
`}${pixel ? `      // (how far the place moves to the next pixel, as the camera sees it)
      let pe: f32 = pixelCells();
      let ax: vec3f = ${place}(p + vec2f(pe, 0.0)) - at;
      let ay: vec3f = ${place}(p + vec2f(0.0, pe)) - at;
` : ''}${rows ? `      // Back out of the camera, into the world.
      let u: vec3f = at - vec3f(row0.w, row1.w, row2.w);
      mw = ${R('u')};
      mm = ${R('n')};
${pixel ? `      mdx = ${R('ax')};\n      mdy = ${R('ay')};\n` : ''}` : `      mw = at;
      mm = n;
${pixel ? '      mdx = ax;\n      mdy = ay;\n' : ''}`}${bumps ? '      mn = n;\n' : ''}    }
  }
  let d: vec4f = ${tex('mw', 'mm', 'mdx', 'mdy')};
${two ? `  if (way == 1) {
    // In a rounded join the texture of the other shape flows over, as its colour does.
    let ob: vec4f = ${c.in('ownb')};
    let obn: vec4f = ${c.in('ownbnormal')};
    if (ob.w > 0.0005 && obn.w > 0.5) { return mix(d, ${tex('ob.xyz', 'obn.xyz', 'mdx', 'mdy')}, ob.w); }
  }
` : ''}${!bumps ? '  return d;' : `  if (way == 3) { return vec4f(${tilted('rayFace', 'd.xyz')}, 1.0); }
${own ? `  if (way == 2) {
    // (a normal in the world, turned back out of the space of the shape with the steps of rayJx ... rayJz)
    let b: vec3f = ${tilted('rayOwnFace.xyz', 'd.xyz')};
    return vec4f(normalize(vec3f(dot(rayJx, b), dot(rayJy, b), dot(rayJz, b))), 1.0);
  }
  if (way == 1) {
    let nf: vec3f = ${mapFace(c, place)}(p);
    let dv: vec3f = ${ownTurn(c, place)}(p, d.xyz - mm * dot(d.xyz, mm));
    return vec4f(${tilted('nf', 'dv')}, 1.0);
  }
` : ''}  let dv: vec3f = ${rows ? 'vec3f(dot(row0.xyz, d.xyz), dot(row1.xyz, d.xyz), dot(row2.xyz, d.xyz))' : 'd.xyz'};
  return vec4f(${tilted('mn', 'dv')}, 1.0);`}`;
};

export const mapNode = {
  fresh: { filter: 'pixel' }, // a new Map does not flicker far off; an older graph keeps one place per pixel
  version: 2, // 1: x and y counted from the middle, both in % of the height (oldMap in types.js brings it along)
  group: 'Light', title: 'Map', also: ['Triplanar', 'Texture', 'Texture mapping', 'Mapping', 'Projection', 'Project', 'UV', 'Wrap', 'Material', 'Skin', 'Sticker'], mask: false,
  help: 'Lays a texture on a surface, so it stays in place when the camera moves. Wire a texture into "source" (a Noise, Tiles, an Image), and the "surface" of a Volume Surface, a Render Points or a Fluid Surface into "surface". ' +
    'What comes out goes into "roughMap", "clearMap" or "reliefMap" of a Shade or a Surface, or with a Ramp behind it into "source" of a Surface for its colours. Without a Map a texture sticks to the screen. ' +
    'It moves and turns with a Shape 3D or an Extrude, also inside a Volume Combine; on points or a fluid it lies in the world. ' +
    'A Noise, Tiles or Checkerboard goes on for ever. A picture that is kept (an Image, a Blur, a Cache) ends at the edge of the canvas: make "size" large enough for the shape to fit in it.',
  in: [{ name: 'source', help: 'the texture, as it looks in the canvas' },
    { name: 'surface', type: 'surface', help: 'the surface it lies on: the "surface" of a Volume Surface, a Render Points or a Fluid Surface. With several surfaces in one Shade, give each a Map and a Surface of its own. Nothing wired: the texture lies in the canvas' },
    { name: 'camera', type: 'camera', help: 'the Camera the surface is seen through. Nothing wired: the one that surface has itself' }],
  types: { out: { from: 'source' } },
  params: {
    attach: { v: 'object', choice: ['object', 'world'], help: '"object": the texture moves and turns with the shape it lies on (a Shape 3D or an Extrude, through a Volume Surface); where a shape has no space of its own it lies in the world. "world": it stays where it is in the world, and a shape that moves goes through it' },
    projection: { v: 'triplanar', choice: ['triplanar', 'front', 'top', 'side', 'sphere', 'cylinder'], help: 'from where the texture is laid on it. "triplanar": from the front, the top and the side at once, each where the surface faces that way, so nothing is stretched. "front", "top" and "side": straight through from one side, for a picture or a logo; it stretches where the surface turns away. "sphere": around the middle of the texture (x, y, z), as a map on a globe: at "size" 1 the canvas goes once around and once from the top to the bottom, with its middle in front; the back has a seam where its left and right edges meet. "cylinder": once around, as a label on a can, and up as it is in the canvas' },
    repeat: { v: 'off', choice: ['off', 'tile', 'hex'], help: 'what lies past the edge of the canvas. "off": what the texture has there (a Noise goes on, a picture ends). "tile": the canvas over and over, for a picture that tiles. "hex": the same, but in tiles that are each moved by a step of their own and run into each other, so a large surface shows no rows of the same picture. Hex costs three times the texture. For a picture, give the Image "fit" stretch, so the canvas is the picture' },
    sharp: { when: { repeat: ['hex'] }, late: true, v: 6, min: 1, max: 32, soft: [2, 16], help: 'for "hex": how sharply the tiles meet. Low is a wide, soft blend that washes out a picture with contrast; high a narrow one where you may see the edges' },
    size: { v: 1, min: 0.01, max: 100, soft: [0.1, 4], help: 'how large the texture is: at 1 as large as in the canvas, at 2 twice as large' },
    as: { v: 'texture', choice: ['texture', 'normal map'], fixed: true, help: 'what the picture in "source" is. "texture": a colour or a number, that comes out as it is laid on. "normal map": the picture of a normal map, such as comes with a material from a file (blue-violet, red to the right, green up): what comes out is the way the surface faces with it on, for "normal" of a Surface. So bumps, seams and scratches catch the light, also in a mirror (a Shade with "rays see" on surface). The picture is read as it is, not as a colour' },
    green: { when: { as: ['normal map'] }, v: 'up', choice: ['up', 'down'], help: 'for "normal map": which way green points in the picture. "up" for most files (OpenGL, Blender, glTF); "down" for those made for DirectX (Unreal, some of Substance): with the wrong one, bumps look like dents' },
    bumps: { when: { as: ['normal map'] }, late: true, v: 1, min: 0, max: 8, soft: [0, 2], help: 'for "normal map": how much it tilts the surface: 1 as the picture says, 0 not at all, 2 twice as steep' },
    blend: { show: { projection: ['triplanar'] }, v: 4, min: 1, max: 64, soft: [1, 16], help: 'how the three sides run into each other: low is wide and soft, high is a sharp seam' },
    filter: { tab: 'Quality', v: 'off', choice: ['off', 'pixel'], help: '"pixel": where one pixel covers more than a cell of the texture (far off, or a small "size"), four places of it are averaged, so a fine pattern does not flicker or shimmer as the camera or the shape moves. Up close it is the same as "off". It costs up to four times the texture there' },
    x: { tab: 'Place', v: 50, min: -1000, max: 1000, soft: [0, 100], help: 'where the middle of the texture lies, in % of the canvas width, as on a Shape 3D or out of a Screen to 3D: 50 is the middle (on the object: the middle of the shape)' },
    y: { tab: 'Place', v: 50, min: -1000, max: 1000, soft: [0, 100], help: 'the same from top to bottom, in % of the canvas height: 50 is the middle' },
    z: { tab: 'Place', v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'moves it towards you, in % of the canvas height' },
    inRays: { hidden: true, v: 'off', choice: ['off', 'on'], help: 'set by the editor, not by hand: "on" while a Shade asks this texture at the places its rays meet (its "rays see" on surface)' },
    counts: { tab: 'Place', show: { counts: ['middle'] }, v: 'edge', choice: ['edge', 'middle'], label: 'counts from', help: 'only on a Map of an older project. "middle": x and y count from the middle, both in % of the canvas height, as they did there. "edge": as on every other node, with 50 in the middle' },
  },
  out: { out: (c) => {
    const flat = !c.wired('depth') && !c.wired('normal'), pixel = c.choice('filter') === 'pixel', bumps = c.choice('as') === 'normal map';
    // As a normal map: the tilt d (text that gives it, in the space it was laid in) on the face n, as a normal in front of the
    // camera (turn: d into that space, from d.xyz).
    const bent = (d, n, turn = 'd.xyz') => `  let d: vec4f = ${d};\n  let dv: vec3f = ${turn};\n  return vec4f(${tilted(n, 'dv')}, 1.0);`;
    // tex: the texture at w, facing m; with "filter" on pixel spread over what the pixel covers (dx, dy: kernel text)
    const tex = (w, m, dx, dy) => (pixel ? `${mapPixel(c)}(p, ${w}, ${m}, ${dx}, ${dy})` : `${mapAt(c)}(p, ${w}, ${m})`);
    if (pixel) c.lib('cover');
    const flatTex = () => tex('vec3f(p - U.grid * 0.5, 0.0)', 'vec3f(0.0, 0.0, 1.0)', 'vec3f(e, 0.0, 0.0)', 'vec3f(0.0, e, 0.0)');
    if (flat) return `${pixel ? '  let e: f32 = pixelCells();\n' : ''}${bumps ? bent(flatTex(), 'vec3f(0.0, 0.0, 1.0)') : `  return ${flatTex()};`}`;
    // Where the surface is in front of the camera, as a Shade works it out.
    const place = c.fn('place', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  var far: f32 = ${c.wired('depth') ? `${c.in('depth', 'p')}.x / U.cell` : 'lens.x'};
  if (far * U.cell >= ${GONE}) { far = lens.x; }
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);`);
    // Asked at the place a ray met (see RAY_HIT) too: the texture is read in one place of the text, after the place and the
    // way it faces are known. A Shade inlines a Map at every place that asks it, and WebGL2 on Windows (the D3D compiler)
    // took about 9 s per triplanar Map when each of the four ways read it apart (plan/image-light-textures-29-dec-2026.md).
    if (c.choice('inRays') === 'on') return rayedOut(c, { tex, place, pixel, bumps });
    // Asked at the place a ray met (see RAY_HIT): there, in the space of the shape or in the world.
    let rayed = '';
    if (c.choice('inRays') === 'on') {
      c.lib('rayhit');
      const ownTex = tex('rayOwn.xyz', 'rayOwnFace.xyz', 'vec3f(0.0)', 'vec3f(0.0)'), worldTex = tex('rayAt.xyz', 'rayFace', 'vec3f(0.0)', 'vec3f(0.0)');
      // (as a normal map: a normal in the world, turned back out of the space of the shape with the steps of rayJx ... rayJz)
      const ownBent = `{\n      let d: vec4f = ${ownTex};\n      let b: vec3f = ${tilted('rayOwnFace.xyz', 'd.xyz')};\n      return vec4f(normalize(vec3f(dot(rayJx, b), dot(rayJy, b), dot(rayJz, b))), 1.0);\n    }`;
      rayed = `  if (rayAt.w > 0.5) {\n${c.wired('own') ? `    if (rayOwn.w > 0.5 && rayOwnFace.w > 0.5) ${bumps ? ownBent : `{ return ${ownTex}; }`}\n` : ''}${bumps ? bent(worldTex, 'rayFace').replace(/^/gm, '  ') : `    return ${worldTex};`}\n  }\n`;
    }
    return `${rayed}${c.wired('depth') ? `  if (${c.in('depth')}.x >= ${GONE}) { return vec4f(0.0); } // no surface here\n` : ''}${c.wired('own') ? `  let o: vec4f = ${c.in('own')};
  let on: vec4f = ${c.in('ownnormal')};
  if (o.w > 0.5 && on.w > 0.5) {${pixel ? `
    // (how far the space of the shape moves to the next pixel, where that pixel is on the shape too)
    let oe: f32 = pixelCells();
    let ox: vec4f = ${c.in('own', 'p + vec2f(oe, 0.0)')};
    let oy: vec4f = ${c.in('own', 'p + vec2f(0.0, oe)')};
    let odx: vec3f = select(vec3f(0.0), ox.xyz - o.xyz, ox.w > 0.5);
    let ody: vec3f = select(vec3f(0.0), oy.xyz - o.xyz, oy.w > 0.5);` : ''}${c.wired('ownb') && !bumps ? `
    // In a rounded join the texture of the other shape flows over, as its colour does.
    let ob: vec4f = ${c.in('ownb')};
    let obn: vec4f = ${c.in('ownbnormal')};
    let mine: vec4f = ${tex('o.xyz', 'on.xyz', 'odx', 'ody')};
    if (ob.w > 0.0005 && obn.w > 0.5) { return mix(mine, ${tex('ob.xyz', 'obn.xyz', 'odx', 'ody')}, ob.w); }
    return mine;` : bumps ? `\n    let nf: vec3f = ${mapFace(c, place)}(p);\n  ${bent(tex('o.xyz', 'on.xyz', 'odx', 'ody'), 'nf', `${ownTurn(c, place)}(p, d.xyz - on.xyz * dot(d.xyz, on.xyz))`).replace(/\n/g, '\n  ')}\n ` : ` return ${tex('o.xyz', 'on.xyz', 'odx', 'ody')};`} } // in the space of the shape
` : ''}  let at: vec3f = ${place}(p);
${c.wired('normal') ? `  let nv: vec4f = ${c.in('normal')};
  var n: vec3f = vec3f(0.0, 0.0, 1.0);
  if (nv.w > 0.001 && dot(nv.xyz, nv.xyz) > 0.000001) { n = normalize(nv.xyz); }
` : `${slopeText(place)}  let n: vec3f = ${SLOPE};
`}${pixel ? `  // (how far the place moves to the next pixel, as the camera sees it)
  let pe: f32 = pixelCells();
  let ax: vec3f = ${place}(p + vec2f(pe, 0.0)) - at;
  let ay: vec3f = ${place}(p + vec2f(0.0, pe)) - at;
` : ''}${c.wired('row0') ? `  // Back out of the camera, into the world.
${VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')}  let u: vec3f = at - vec3f(row0.w, row1.w, row2.w);
${((t) => (bumps ? bent(t, 'n', 'vec3f(dot(row0.xyz, d.xyz), dot(row1.xyz, d.xyz), dot(row2.xyz, d.xyz))') : `  return ${t};`))(tex('row0.xyz * u.x + row1.xyz * u.y + row2.xyz * u.z', 'row0.xyz * n.x + row1.xyz * n.y + row2.xyz * n.z', 'row0.xyz * ax.x + row1.xyz * ax.y + row2.xyz * ax.z', 'row0.xyz * ay.x + row1.xyz * ay.y + row2.xyz * ay.z'))}` : bumps ? bent(tex('at', 'n', 'ax', 'ay'), 'n') : `  return ${tex('at', 'n', 'ax', 'ay')};`}`;
  } },
  uses: ['scratches that stay on a ring while the camera turns', 'a poster on the front of a box'],
};
