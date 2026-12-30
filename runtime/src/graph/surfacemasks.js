// bbops live — Surface Masks: what the shape itself knows, as masks. Where its edges are, its hollows and what lies on top:
// for paint that is worn off, dirt that stays behind and dust that falls.
//
// A volume is a distance at every place, so a few looks around the place that is seen are enough: nothing is drawn again.
//
//   edges      the mean of the distance on six sides of the place. On a flat side that is nothing, over a ridge it is above 0
//   cavities   a few looks straight out of the surface: where it is nearer there than it could be, something stands in the way
//   above      which way the surface faces
//
// Before compiling, surfacerig.js wires in the volume behind the surface, and from the Volume Surface the place in the world
// that is seen (its part "hit"), which way it faces there ("facing") or that in the space of the shape ("ownnormal").
// It is kept once per picture, as fine as the surface: a mask is read many times over.

const DIRS = { above: '-n.y', below: 'n.y', left: '-n.x', right: 'n.x', front: 'n.z', back: '-n.z' };

export const surfaceMasks = {
  group: 'Light', title: 'Surface Masks', mask: false,
  also: ['Curvature', 'Cavity', 'Ambient occlusion', 'AO', 'Edge wear', 'Edges', 'Worn', 'Dirt', 'Dust', 'Snow', 'Moss', 'Rust', 'Damage', 'Weathering', 'Mask from shape', 'Smart mask', 'Generator'],
  help: 'Finds the edges, the hollows and the top of a solid, each as a mask from 0 to 1: for worn edges, dirt in the corners and dust. Wire in the "surface" of a Volume Surface. ' +
    'Straight out of here a mask is very even: multiply it with a Noise that goes through a Map, and put a Levels behind it, so it breaks up as real wear does. Then wire it into "mask" of a Blend of two colours for "source" of a Surface, or into "roughMap" or "reliefMap". ' +
    'It only works on volumes (Shape 3D, Extrude, Volume Combine, Volume Displace), not on points or a fluid. For a flat height (embossed letters, a relief from a picture) the outputs "edges" and "cavities" of a Height to Normal give the same two masks.',
  in: [{ name: 'surface', type: 'surface', help: 'the "surface" of a Volume Surface, also through a Surface' }],
  types: { edges: { type: 'mono', label: 'mask' }, cavities: { type: 'mono', label: 'mask' }, above: { type: 'mono', label: 'mask' } },
  params: {
    width: { tab: 'Edges', v: 12, min: 0.5, max: 300, soft: [2, 60], px: true, help: 'how far an edge reaches onto the sides next to it, in pixels. Dents that are smaller than this do not count' },
    edge: { tab: 'Edges', label: 'strength', v: 1, min: 0, max: 20, soft: [0, 4], help: 'at 1 a right angle is white. Higher also shows blunt and rounded edges' },
    reach: { tab: 'Cavities', v: 50, min: 1, max: 1000, soft: [5, 200], px: true, help: 'how far around a place it looks for something that stands in the way, in pixels: low finds cracks, high whole corners' },
    cavity: { tab: 'Cavities', label: 'strength', v: 1.5, min: 0, max: 20, soft: [0, 4], help: 'how quickly a hollow is white' },
    from: { tab: 'Above', v: 'above', choice: Object.keys(DIRS), help: 'from which side it comes: "above" for dust and snow, "below" for damp, a side for rain or paint' },
    slope: { tab: 'Above', v: 50, min: 0, max: 180, help: 'how steep the surface may be, in degrees: at 0 only what lies flat, at 90 up to upright walls' },
    soft: { tab: 'Above', v: 20, min: 0, max: 90, help: 'how gradually it ends there, in degrees' },
    attach: { tab: 'Above', v: 'world', choice: ['world', 'object'], help: '"world": above is above, also when the shape turns over. "object": it stays on the side it lies on, and turns with a Shape 3D or an Extrude' },
    grid: { hidden: true, v: 'full', choice: ['fine', 'full', 'half'] }, // that of the Volume Surface (surfacerig.js)
  },
  hold: {
    prec: 'f16',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: [{ to: '', body: (c) => {
      if (!c.wired('hit') || !c.wired('volume')) return '  return vec4f(0.0);';
      // (behind a Volume Displace the row "sdf" says in z how far it really is: see volume.js)
      const gap = c.fn('gap', 'f32', () => (c.leans('volume') ? `  let v: vec4f = ${c.vol('volume')}(at);
  return select(v.x, v.z, v.y > 0.5);` : `  return ${c.vol('volume')}(at).x;`), ', at: vec3f');
      return `  let hit: vec4f = ${c.in('hit')};
  if (hit.w < 0.5) { return vec4f(0.0); }
  let faces: vec3f = ${c.in('facing')}.xyz;
  let here: f32 = ${gap}(p, hit.xyz);
  let side: f32 = max(${c.u('width')}, 0.05);
  // (numbers of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loops out)
  let six: i32 = min(6, i32(U.view.x) + 6);
  var sum: f32 = 0.0;
  for (var k: i32 = 0; k < six; k++) {
    var e: vec3f = vec3f(0.0, 0.0, side);
    if (k < 4) { e = vec3f(0.0, side, 0.0); }
    if (k < 2) { e = vec3f(side, 0.0, 0.0); }
    sum = sum + ${gap}(p, hit.xyz + e * select(1.0, -1.0, (k & 1) == 1));
  }
  // Over a right angle the mean is a third of the step.
  let edges: f32 = clamp(3.0 * (sum / 6.0 - here) / side * ${c.u('edge')}, 0.0, 1.0);
  let five: i32 = min(5, i32(U.view.x) + 5);
  var shut: f32 = 0.0;
  for (var k: i32 = 1; k <= five; k++) {
    let far: f32 = max(${c.u('reach')}, 0.05) * f32(k) * 0.2;
    shut = shut + clamp((far + here - ${gap}(p, hit.xyz + faces * far)) / far, 0.0, 1.0) * 0.2;
  }
  var n: vec3f = faces;
${c.wired('ownnormal') ? `  let own: vec4f = ${c.in('ownnormal')};
  if (own.w > 0.5) { n = own.xyz; }
` : ''}  let to: f32 = ${DIRS[c.choice('from')] || DIRS.above};
  let tilt: f32 = acos(clamp(to, -1.0, 1.0)) * 57.2957795;
  let above: f32 = 1.0 - smoothstep(${c.u('slope')} - ${c.u('soft')} - 0.01, ${c.u('slope')} + ${c.u('soft')} + 0.01, tilt);
  return vec4f(edges, clamp(shut * ${c.u('cavity')}, 0.0, 1.0), above, 1.0);`;
    } }],
  },
  // Along the rim a cell without a surface does not count, or every shape would have a dark line around its masks.
  out: Object.fromEntries(['edges', 'cavities', 'above'].map((k, i) => [k, (c) => `  let s: vec4f = ${c.grid}At(p);
  if (s.w < 0.001) { return vec4f(0.0); }
  return vec4f(s.${'xyz'[i]} / s.w);`])),
  uses: ['paint that is worn off along the edges', 'dust or snow on top of letters', 'dirt in the corners of a machine part'],
};
