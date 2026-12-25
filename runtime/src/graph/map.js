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

// The text of the texture at a place of the world, as a function (p, w, m): w is that place in cells from the middle of
// the canvas, m which way the surface faces there (length 1). It knows nothing of a screen or a camera, so something
// else that finds a place, a ray that hits a shape, can ask it too.
export const mapAt = (c, input = 'source') => c.fn('mapAt', 'vec4f', () => {
  const at = (u) => c.in(input, `U.grid * 0.5 + ${u}`);
  // Seen from the side, what is nearer lies to the left; from above, nearer is lower.
  const flat = { front: 'q.xy', top: 'q.xz', side: 'vec2f(-q.z, q.y)' }[c.choice('projection')];
  const to = c.choice('counts') === 'middle' ? `vec3f(${c.u('x')}, ${c.u('y')}, ${c.u('z')}) * 0.01 * U.grid.y`
    : `vec3f((${c.u('x')} - 50.0) * U.grid.x, (${c.u('y')} - 50.0) * U.grid.y, ${c.u('z')} * U.grid.y) * 0.01`;
  const start = `  let q: vec3f = (w - ${to}) / max(${c.u('size')}, 0.001);
`;
  if (flat) return `${start}  return ${at(flat)};`;
  // Three sides that run into each other. What is seen from the back, the left or below is turned around, so letters
  // read well there too. A side that hardly counts is not worked out.
  return `${start}  let a: vec3f = abs(m);
  let k: vec3f = pow(a / max(max(a.x, max(a.y, a.z)), 0.0001), vec3f(max(${c.u('blend')}, 1.0)));
  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
  if (k.x > 0.002) { sum = sum + ${at('vec2f(select(q.z, -q.z, m.x >= 0.0), q.y)')} * k.x; all = all + k.x; }
  if (k.y > 0.002) { sum = sum + ${at('vec2f(q.x, select(q.z, -q.z, m.y >= 0.0))')} * k.y; all = all + k.y; }
  if (k.z > 0.002) { sum = sum + ${at('vec2f(select(-q.x, q.x, m.z >= 0.0), q.y)')} * k.z; all = all + k.z; }
  return sum / max(all, 0.0001);`;
}, ', w: vec3f, m: vec3f');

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
    projection: { v: 'triplanar', choice: ['triplanar', 'front', 'top', 'side'], help: 'from where the texture is laid on it. "triplanar": from the front, the top and the side at once, each where the surface faces that way, so nothing is stretched. "front", "top" and "side": straight through from one side, for a picture or a logo; it stretches where the surface turns away' },
    size: { v: 1, min: 0.01, max: 100, soft: [0.1, 4], help: 'how large the texture is: at 1 as large as in the canvas, at 2 twice as large' },
    blend: { show: { projection: ['triplanar'] }, v: 4, min: 1, max: 64, soft: [1, 16], help: 'how the three sides run into each other: low is wide and soft, high is a sharp seam' },
    filter: { tab: 'Quality', v: 'off', choice: ['off', 'pixel'], help: '"pixel": where one pixel covers more than a cell of the texture (far off, or a small "size"), four places of it are averaged, so a fine pattern does not flicker or shimmer as the camera or the shape moves. Up close it is the same as "off". It costs up to four times the texture there' },
    x: { tab: 'Place', v: 50, min: -1000, max: 1000, soft: [0, 100], help: 'where the middle of the texture lies, in % of the canvas width, as on a Shape 3D or out of a Screen to 3D: 50 is the middle (on the object: the middle of the shape)' },
    y: { tab: 'Place', v: 50, min: -1000, max: 1000, soft: [0, 100], help: 'the same from top to bottom, in % of the canvas height: 50 is the middle' },
    z: { tab: 'Place', v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'moves it towards you, in % of the canvas height' },
    counts: { tab: 'Place', show: { counts: ['middle'] }, v: 'edge', choice: ['edge', 'middle'], label: 'counts from', help: 'only on a Map of an older project. "middle": x and y count from the middle, both in % of the canvas height, as they did there. "edge": as on every other node, with 50 in the middle' },
  },
  out: { out: (c) => {
    const flat = !c.wired('depth') && !c.wired('normal'), pixel = c.choice('filter') === 'pixel';
    // tex: the texture at w, facing m; with "filter" on pixel spread over what the pixel covers (dx, dy: kernel text)
    const tex = (w, m, dx, dy) => (pixel ? `${mapPixel(c)}(p, ${w}, ${m}, ${dx}, ${dy})` : `${mapAt(c)}(p, ${w}, ${m})`);
    if (pixel) c.lib('cover');
    if (flat) return `${pixel ? '  let e: f32 = pixelCells();\n' : ''}  return ${tex('vec3f(p - U.grid * 0.5, 0.0)', 'vec3f(0.0, 0.0, 1.0)', 'vec3f(e, 0.0, 0.0)', 'vec3f(0.0, e, 0.0)')};`;
    // Where the surface is in front of the camera, as a Shade works it out.
    const place = c.fn('place', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  var far: f32 = ${c.wired('depth') ? `${c.in('depth', 'p')}.x / U.cell` : 'lens.x'};
  if (far * U.cell >= ${GONE}) { far = lens.x; }
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(far, 0.01 * lens.x), lens.z), 0.0001), lens.x - far);`);
    return `${c.wired('depth') ? `  if (${c.in('depth')}.x >= ${GONE}) { return vec4f(0.0); } // no surface here\n` : ''}${c.wired('own') ? `  let o: vec4f = ${c.in('own')};
  let on: vec4f = ${c.in('ownnormal')};
  if (o.w > 0.5 && on.w > 0.5) {${pixel ? `
    // (how far the space of the shape moves to the next pixel, where that pixel is on the shape too)
    let oe: f32 = pixelCells();
    let ox: vec4f = ${c.in('own', 'p + vec2f(oe, 0.0)')};
    let oy: vec4f = ${c.in('own', 'p + vec2f(0.0, oe)')};
    let odx: vec3f = select(vec3f(0.0), ox.xyz - o.xyz, ox.w > 0.5);
    let ody: vec3f = select(vec3f(0.0), oy.xyz - o.xyz, oy.w > 0.5);` : ''}${c.wired('ownb') ? `
    // In a rounded join the texture of the other shape flows over, as its colour does.
    let ob: vec4f = ${c.in('ownb')};
    let obn: vec4f = ${c.in('ownbnormal')};
    let mine: vec4f = ${tex('o.xyz', 'on.xyz', 'odx', 'ody')};
    if (ob.w > 0.0005 && obn.w > 0.5) { return mix(mine, ${tex('ob.xyz', 'obn.xyz', 'odx', 'ody')}, ob.w); }
    return mine;` : ` return ${tex('o.xyz', 'on.xyz', 'odx', 'ody')};`} } // in the space of the shape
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
  return ${tex('row0.xyz * u.x + row1.xyz * u.y + row2.xyz * u.z', 'row0.xyz * n.x + row1.xyz * n.y + row2.xyz * n.z', 'row0.xyz * ax.x + row1.xyz * ax.y + row2.xyz * ax.z', 'row0.xyz * ay.x + row1.xyz * ay.y + row2.xyz * ay.z')};` : `  return ${tex('at', 'n', 'ax', 'ay')};`}`;
  } },
};
