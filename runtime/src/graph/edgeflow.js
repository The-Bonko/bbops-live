// bbops live — Edge Flow: the direction along the lines of a picture, everywhere.
//
// A Slope on "curl" gives that direction too, but only where the picture rises right there: on an even piece it is nothing,
// and on a grainy piece it points all ways. This node asks a wider question: which way do the edges near here run? For
// every place it keeps how the picture rises as three numbers that have no sign (x * x, y * y, x * y: a structure tensor),
// makes those soft over "smooth", and reads the direction of least change out of them. So a direction reaches from an
// edge into the even pieces beside it, and two edges close together agree on one.
//
// Those three numbers say a line, not an arrow: left and right along an edge are the same to them. The arrow is the one a
// Slope on "curl" gives, looked at as wide as "smooth": with the light side on its right. Where even that says nothing it
// points to the right or down.

import { blurPass } from './nodes.js';

export const edgeFlow = {
  group: 'Field', title: 'Edge Flow', mask: false,
  also: ['Edge Tangent Flow', 'Structure tensor', 'Direction field', 'Flow from image', 'Along the edges', 'Contour flow', 'Brush direction', 'Hatching', 'Orientation', 'BB Edge Flow'],
  help: 'The direction along the lines of a picture, in every place: also in the even pieces between the edges, where a Slope says nothing. Wire it into the "flow" of a Vector Blur on "stream" for brush strokes that follow a photo, ' +
    'or into a Point Flow for points that walk along the contours. "smooth" is how far a direction reaches from its edge and how calm the whole field is. Every arrow is as long as "strength"; "sure" tells how clear the direction is in a place.',
  uses: ['brush strokes that follow the lines of a photo, with a Vector Blur on "stream"', 'points that walk along the contours of a face or a logo'],
  in: [{ name: 'source', type: 'mono', help: 'the picture whose lines it follows: a photo, a film, a mask, a noise' }],
  types: { out: { type: 'vector', label: 'direction' }, sure: 'mono' },
  params: {
    smooth: { v: 24, min: 1, max: 300, soft: [2, 80], px: true, help: 'how far it looks around, in pixels: more is a calmer field with longer lines, less follows every small edge' },
    strength: { v: 100, min: 0, max: 2000, soft: [0, 400], help: 'how long every arrow is, in pixels a second for what moves along it' },
    turn: { v: 0, min: -180, max: 180, help: 'turns every arrow, in degrees: 90 goes across the edges instead of along them' },
    grid: { tab: 'Advanced', v: 'half', choice: ['full', 'half', 'quarter'], help: 'the resolution it works at: a direction is a soft thing, so half is nearly always enough' },
  },
  hold: {
    prec: 'f16', scale: (c) => ({ full: 1, quarter: 4 })[c.choice('grid')] || 2,
    steps: [
      // How the picture rises here, without a sign. (two cells apart, in its own grid)
      { to: '', body: (c) => `  let e: f32 = ${c.scale};
  let g: vec2f = vec2f(${c.in('source', 'p + vec2f(e, 0.0)')}.x - ${c.in('source', 'p - vec2f(e, 0.0)')}.x, ${c.in('source', 'p + vec2f(0.0, e)')}.x - ${c.in('source', 'p - vec2f(0.0, e)')}.x);
  return vec4f(g.x * g.x, g.y * g.y, g.x * g.y, 0.0);` },
      { to: 'b', body: (c) => blurPass(c, c.grid, 'vec2f(1.0, 0.0)', 'smooth') },
      { to: '', body: (c) => blurPass(c, c.gridB, 'vec2f(0.0, 1.0)', 'smooth') },
    ],
  },
  out: {
    out: (c) => `  let t: vec4f = ${c.grid}At(p);
  // The line of least change: half the angle of (xx - yy, 2xy) is across it.
  let across: f32 = 0.5 * atan2(2.0 * t.z, t.x - t.y);
  var along: vec2f = vec2f(-sin(across), cos(across));
  let e: f32 = max(${c.u('smooth')}, 1.0);
  let rise: vec2f = vec2f(${c.in('source', 'p + vec2f(e, 0.0)')}.x - ${c.in('source', 'p - vec2f(e, 0.0)')}.x, ${c.in('source', 'p + vec2f(0.0, e)')}.x - ${c.in('source', 'p - vec2f(0.0, e)')}.x);
  let side: f32 = dot(along, vec2f(rise.y, -rise.x));
  if (side < 0.0 || (side == 0.0 && (along.x < 0.0 || (along.x == 0.0 && along.y < 0.0)))) { along = -along; }
  let a: f32 = radians(${c.u('turn')});
  along = vec2f(along.x * cos(a) - along.y * sin(a), along.x * sin(a) + along.y * cos(a));
  return vec4f(along * ${c.u('strength')}, 0.0, 0.0);`,
    // 0: every direction is as good as another here, 1: one clear line.
    sure: (c) => `  let t: vec4f = ${c.grid}At(p);
  let wide: f32 = t.x + t.y;
  return vec4f(clamp(sqrt((t.x - t.y) * (t.x - t.y) + 4.0 * t.z * t.z) / max(wide, 0.0000001), 0.0, 1.0) * step(0.0000001, wide));`,
  },
};
