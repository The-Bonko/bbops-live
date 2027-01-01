// bbops live — the node library, part "points". runtime/src/graph/nodes.js puts the parts together.

import { ringsOf, FIELD_AT, pointPattern, PLACE, GOLDEN, farOf, SPACE_KINDS, spaceKnobs, spacePush, shared, WEIGHT_MASK, WEIGHT, readsMask, weighs, weighed, hits, hitStart, hitWrite, canvasEdges, maskPlace, VARIES, STANDS, fineType, bendy, TYPE_ROW, typeRow, RANK_WIRE, flatType, lieAxes, sweeping, clipped, stands, standing, NO_EVENT, MEMO, fires, PER_TIME, UNREACHED, WAVE, WAVE_KNOBS, HELD, WAVE_GOES, IS_HELD, HELD_SPAN } from '../nodekit.js';
import { FINER } from '../../core/dialect.js';

// The spare rows of a Points Begin on "as source" (0 when it has none).
const spared = (get) => (get('number') === 'as source' ? Math.max(0, Math.round(+get('spare') || 0)) : 0);
import { MODULATE, WINDOW } from '../modulate.js';
import { IN_SPACE } from '../fronts.js';
import { BECOMES, SWAP, picks, picked, swapped } from '../walk.js';
import { RIPPLE_CHOICES } from '../ripple.js';
import { BLOCK_POINTS } from '../mpm.js';
import { nearestSteps } from '../nearest.js';
import { cameraParts, SURFACE_TYPES, SURFACE_OUTS, sheetOf, pictureOfBalls, ballsZ, lendsStamp, cellOf, extOf, lendMore, ballsMore, lendLine, surfaceSteps, surfaceOut, dotPart } from '../shade.js';
import { collideVolume } from '../volume.js';
import { pivoted, PIVOT } from '../camerahand.js';

// Point Force with a wire into "volume": a pull to the shape in space. tod is the distance of the point to the skin (in
// cells, negative inside), ton the way out of the shape there. Near the skin the pull fades, so a point comes to rest on
// it instead of shaking across.
const volumePull = (c) => {
  const sdf = c.vol('volume');
  const go = c.choice('aim') === 'inside' ? 'clamp(tod, 0.0, 1.0)' : 'clamp(tod, -1.0, 1.0)';
  return `  let tod: f32 = ${sdf}(q.pos).x;
  let tev: vec2f = vec2f(0.5, -0.5);
  var ton: vec3f = vec3f(tev.x, tev.y, tev.y) * ${sdf}(q.pos + vec3f(tev.x, tev.y, tev.y)).x + vec3f(tev.y, tev.y, tev.x) * ${sdf}(q.pos + vec3f(tev.y, tev.y, tev.x)).x
    + vec3f(tev.y, tev.x, tev.y) * ${sdf}(q.pos + vec3f(tev.y, tev.x, tev.y)).x + vec3f(tev.x, tev.x, tev.x) * ${sdf}(q.pos + vec3f(tev.x, tev.x, tev.x)).x;
  ton = ton / max(length(ton), 0.000001); // out of the shape
  acc = acc - ton * ${go} * ${sized(c, 'attract')}${c.has('range') ? ` * clamp(1.0 - abs(tod) / max(${c.u('range')}, 0.001), 0.0, 1.0)` : ''};
`;
};
import { unitPct, sized } from '../box.js';
import { STRETCH } from '../textfit.js';
import { AXIS_STEPS, axisSplat, axisFrag, bent, pulled } from '../typeaxes.js';
import { splatBlend, splatTurn, depthOrder, blurs, bends, BLUR_COLS, blursStamp, sortedRow, splatQuad, blurQuad, blurStamp, blurIn, blurFrag, waveBoth } from '../nodes.js'; // (used inside functions only: nodes.js is not done when this file loads)

// The Camera with "carries: letters" (camerarig.js puts it in front of a Render Type whose letters lie in their plane):
// it turns the normal of every point along, and writes the down of the world as it sees it into "axes" (a letter is no
// splat), so the letter stays upright on its surface whatever way the Camera looks.
const carried = (c) => (c.choice('carries') !== 'letters' ? '' : `  var ln: vec3f = q.nrm;
  ln = vec3f(ln.x * cos(ay) + ln.z * sin(ay), ln.y, ln.z * cos(ay) - ln.x * sin(ay));
  ln = vec3f(ln.x, ln.y * cos(ax) - ln.z * sin(ax), ln.y * sin(ax) + ln.z * cos(ax));
  ln = vec3f(ln.x * cos(az) - ln.y * sin(az), ln.x * sin(az) + ln.y * cos(az), ln.z);
  var ld: vec3f = vec3f(0.0, 1.0, 0.0);
  ld = vec3f(ld.x, ld.y * cos(ax) - ld.z * sin(ax), ld.y * sin(ax) + ld.z * cos(ax));
  ld = vec3f(ld.x * cos(az) - ld.y * sin(az), ld.x * sin(az) + ld.y * cos(az), ld.z);
  q.nrm = ln;
  q.axes = ld;
`);
export const POINTS = {
  // Points without memory: each one follows from its row number and the time.
  pattern: {
    group: 'Points', title: 'Point Pattern', also: ['Points', 'Grid', 'Hex', 'Ring', 'Spiral', 'Dots', '2D', 'Point Pattern 3D', 'Sphere', 'Box', 'Helix', 'Ball', '3D'],
    gizmo: { kind: 'space', only: { pattern: IN_SPACE } },
    help: 'Makes points in a pattern. Flat, in the plane of the canvas: a grid, a hex grid, a line, a circle, rings around each other, a spiral, a filled disc, or spread at random. Or in space: a sphere, a grid with layers, a helix, spread in a box ("random 3d") or in a ball. Put a Camera after those, or the depth does not show. Points are no picture by themselves: wire them into Render Points, or press Display on this node to see them as they are (a preview of the moment).',
    types: { out: 'points' },
    params: {
      pattern: { v: 'grid', choice: ['grid', 'hex', 'line', 'circle', 'rings', 'spiral', 'disc', 'random', ...IN_SPACE], help: 'how the points lie; "rings" are circles around each other, and the last six are shapes in space. "cylinder" is a grid rolled up, rows and columns, for a Render Sheet: type round a drum or along a ribbon' },
      columns: { show: { pattern: ['grid', 'hex', 'grid 3d', 'cylinder'] }, v: 24, min: 1, max: 400, step: 1, port: false, help: 'for "grid" and "hex": points next to each other; for "cylinder": points around it' },
      rows: { show: { pattern: ['grid', 'hex', 'grid 3d', 'cylinder'] }, v: 14, min: 1, max: 400, step: 1, port: false, help: 'for "grid" and "hex": points below each other; for "cylinder": points from the top down' },
      wind: { when: { pattern: ['cylinder'] }, late: true, v: 1, min: 1, max: 20, soft: [1, 6], help: 'for "cylinder": how many times the columns go round. 1 is a drum; more is a ribbon that winds up, as high as "height" in all' },
      layers: { when: { pattern: ['grid 3d'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid 3d": points behind each other' },
      count: { show: { pattern: ['line', 'circle', 'spiral', 'disc', 'random', 'sphere', 'helix', 'random 3d', 'ball'] }, v: 600, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'for every other pattern: how many points' },
      rings: { when: { pattern: ['rings'] }, late: true, v: 6, min: 1, max: 200, soft: [1, 20], step: 1, port: false, help: 'for "rings": how many circles there are around the point in the middle' },
      each: { when: { pattern: ['rings'] }, late: true, v: 6, min: 1, max: 60, soft: [1, 16], step: 1, port: false, help: 'for "rings": how many points every next ring has more. 6 keeps them equally far apart' },
      turns: { show: { pattern: ['spiral', 'helix'] }, v: 4, min: 0, max: 60, help: 'for "spiral" and "helix": how many times it goes round' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      depth: { when: { pattern: IN_SPACE }, port: true, tab: 'Place', v: 80, min: 0, max: 300, help: 'how deep it is, in % of the canvas height (a sphere and a helix are as deep as they are wide)' },
      size: { tab: 'Point', v: 3, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels', soft: [0.5, 20] },
      colour: { tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      budget: { show: { pattern: ['line', 'circle', 'spiral', 'disc', 'random', 'sphere', 'helix', 'random 3d', 'ball'] }, tab: 'Point', v: 'as it says', choice: ['as it says', 'by target'], help: 'how many points "count" means. "by target": that many on the Desktop target, a twelfth on Web (a phone) and a third more on Render. Fewer points are larger, so they cover as much' },
      seed: { show: { pattern: ['random', 'random 3d', 'ball'] }, tab: 'Point', v: 1, min: 0, max: 99, step: 1, help: 'for "random" and "ball": another seed, other places' },
    },
    laid: (get) => (['grid', 'hex', 'grid 3d', 'cylinder'].includes(get('pattern')) ? Math.max(1, Math.round(get('columns'))) : 0),
    count: (get) => (get('pattern') === 'rings' ? ringsOf(get).total : ['grid', 'hex', 'cylinder'].includes(get('pattern')) ? Math.max(1, Math.round(get('columns'))) * Math.max(1, Math.round(get('rows'))) : Math.max(1, Math.round(get('count')))),
    out: { out: (c) => pointPattern(c, '0.0', {
      grid: PLACE.grid,
      hex: `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 1.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 1.0);
  let cy: f32 = floor(k / cols);
  let cx: f32 = k - cy * cols + (cy - floor(cy * 0.5) * 2.0) * 0.5; // every other row half a step along
  at = vec3f(((cx + 0.25) / cols - 0.5) * box.x, (select(0.5, cy / max(rows - 1.0, 1.0), rows > 1.5) - 0.5) * box.y, 0.0);
`,
      line: `  at = vec3f((select(0.5, k / max(n - 1.0, 1.0), n > 1.5) - 0.5) * box.x, 0.0, 0.0);
`,
      circle: `  let ang: f32 = k / n * 6.2831853;
  at = vec3f(sin(ang) * box.x, -cos(ang) * box.y, 0.0) * 0.5;
`,
      rings: `  let more: f32 = max(floor(${c.choice('pattern') === 'rings' ? c.u('each') : '1.0'} + 0.5), 1.0);
  let j: f32 = k - 1.0; // the one in the middle, then ring 1 with "each" points, ring 2 with twice as many, and so on
  var ring: f32 = floor(0.5 + 0.5 * sqrt(1.0 + 8.0 * max(j, 0.0) / more));
  if (more * ring * (ring + 1.0) * 0.5 <= j) { ring = ring + 1.0; }
  if (more * ring * (ring - 1.0) * 0.5 > j) { ring = ring - 1.0; }
  let ang: f32 = (j - more * ring * (ring - 1.0) * 0.5) / max(more * ring, 1.0) * 6.2831853;
  if (k > 0.5) { at = vec3f(sin(ang) * box.x, -cos(ang) * box.y, 0.0) * 0.5 * ring / max(floor(${c.choice('pattern') === 'rings' ? c.u('rings') : '1.0'} + 0.5), 1.0); }
`,
      spiral: `  let along: f32 = (k + 0.5) / n;
  let ang: f32 = along * ${c.u('turns')} * 6.2831853;
  at = vec3f(sin(ang) * box.x, -cos(ang) * box.y, 0.0) * 0.5 * along;
`,
      disc: `  let ang: f32 = ${GOLDEN};
  at = vec3f(cos(ang) * box.x, sin(ang) * box.y, 0.0) * 0.5 * sqrt((k + 0.5) / n);
`,
      random: `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  at = vec3f((vec2f(rnd(i, s, 21u), rnd(i, s, 22u)) - 0.5) * box.xy, 0.0);
`,
    }) },
    uses: ['the buttons of a menu', 'a globe of points in space'],
  },
  pattern3d: {
    group: 'Points', title: 'Point Pattern 3D', also: ['Points', 'Sphere', 'Box', 'Helix', 'Volume', 'Ball', '3D'], gizmo: { kind: 'space' },
    help: 'Makes points in a shape in space: a sphere, a grid with layers, a helix, or spread at random in a box or a ball. Seen from the front the depth does not show: put a Camera after it. Wire the points into Render Points.',
    types: { out: 'points' },
    params: {
      pattern: { v: 'sphere', choice: ['sphere', 'grid', 'helix', 'random', 'ball', 'cylinder'], help: 'how the points lie in space' },
      count: { show: { pattern: ['sphere', 'helix', 'random', 'ball'] }, v: 600, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'how many points (not for "grid")' },
      columns: { show: { pattern: ['grid', 'cylinder'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid": points next to each other; for "cylinder": points around it' },
      rows: { show: { pattern: ['grid', 'cylinder'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid": points below each other; for "cylinder": points from the top down' },
      wind: { when: { pattern: ['cylinder'] }, late: true, v: 1, min: 1, max: 20, soft: [1, 6], help: 'for "cylinder": how many times the columns go round. 1 is a drum; more is a ribbon that winds up, as high as "height" in all' },
      layers: { show: { pattern: ['grid'] }, v: 10, min: 1, max: 200, step: 1, port: false, help: 'for "grid": points behind each other' },
      turns: { show: { pattern: ['helix'] }, v: 6, min: 0, max: 60, help: 'for "helix": how many times it goes round' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 80, min: 0, max: 300, help: 'in % of the canvas height' },
      depth: { tab: 'Place', v: 80, min: 0, max: 300, help: 'how deep it is, in % of the canvas height (a sphere and a helix are as deep as they are wide)' },
      size: { tab: 'Point', v: 3, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels', soft: [0.5, 20] },
      colour: { tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      budget: { show: { pattern: ['sphere', 'helix', 'random', 'ball'] }, tab: 'Point', v: 'as it says', choice: ['as it says', 'by target'], help: 'how many points "count" means. "by target": that many on the Desktop target, a twelfth on Web (a phone) and a third more on Render. Fewer points are larger, so they cover as much' },
      seed: { show: { pattern: ['random', 'ball'] }, tab: 'Point', v: 1, min: 0, max: 99, step: 1, help: 'for "random" and "ball": another seed, other places' },
    },
    laid: (get) => (['grid', 'cylinder'].includes(get('pattern')) ? Math.max(1, Math.round(get('columns'))) : 0),
    count: (get) => (get('pattern') === 'grid' ? Math.max(1, Math.round(get('columns'))) * Math.max(1, Math.round(get('rows'))) * Math.max(1, Math.round(get('layers'))) : get('pattern') === 'cylinder' ? Math.max(1, Math.round(get('columns'))) * Math.max(1, Math.round(get('rows'))) : Math.max(1, Math.round(get('count')))),
    out: { out: (c) => pointPattern(c, c.u('depth'), {
      sphere: `  let up: f32 = 1.0 - 2.0 * (k + 0.5) / n;
  let ring: f32 = sqrt(max(1.0 - up * up, 0.0));
  let ang: f32 = ${GOLDEN};
  at = vec3f(cos(ang) * ring * box.x, up * box.y, sin(ang) * ring * box.x) * 0.5;
  nrm = normalize(vec3f(cos(ang) * ring, up, sin(ang) * ring) / max(box.xyx, vec3f(0.0001)) + vec3f(0.0, 0.0, 0.0000001)); // outwards
`,
      grid: `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 1.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 1.0);
  let lays: f32 = max(floor(${c.u('layers')} + 0.5), 1.0);
  let cz: f32 = floor(k / (cols * rows));
  let rest: f32 = k - cz * cols * rows;
  let cy: f32 = floor(rest / cols);
  let cx: f32 = rest - cy * cols;
  at = (vec3f(select(0.5, cx / max(cols - 1.0, 1.0), cols > 1.5), select(0.5, cy / max(rows - 1.0, 1.0), rows > 1.5), select(0.5, cz / max(lays - 1.0, 1.0), lays > 1.5)) - 0.5) * box;
`,
      helix: `  let along: f32 = (k + 0.5) / n;
  let ang: f32 = along * ${c.u('turns')} * 6.2831853;
  at = vec3f(cos(ang) * box.x * 0.5, (along - 0.5) * box.y, sin(ang) * box.x * 0.5);
  nrm = vec3f(cos(ang), 0.0, sin(ang)); // away from the axis
`,
      // A grid rolled up: the columns go round (the last one on the first, so a sheet is closed), the rows from the top
      // down. Wound twice or more it is a ribbon whose turns lie under each other, as high as "height" in all. The first column faces you.
      cylinder: () => `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 1.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 1.0);
  let wind: f32 = max(${c.u('wind')}, 1.0);
  let cy: f32 = floor(k / cols);
  let along: f32 = select(0.5, (k - cy * cols) / max(cols - 1.0, 1.0), cols > 1.5);
  let across: f32 = select(0.5, cy / max(rows - 1.0, 1.0), rows > 1.5);
  let ang: f32 = along * wind * 6.2831853;
  let rise: f32 = wind * min(wind - 1.0, 1.0); // from 2 on, every turn lies just under the one before; at 1 it does not rise
  let band: f32 = box.y / (1.0 + rise);
  at = vec3f(sin(ang) * box.x * 0.5, (across - 0.5) * band - (along - 0.5) * band * rise, cos(ang) * box.x * 0.5);
  nrm = vec3f(sin(ang), 0.0, cos(ang)); // away from the axis
`,
      random: `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  at = (vec3f(rnd(i, s, 21u), rnd(i, s, 22u), rnd(i, s, 23u)) - 0.5) * box;
`,
      ball: `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  let up: f32 = 1.0 - 2.0 * rnd(i, s, 21u);
  let ring: f32 = sqrt(max(1.0 - up * up, 0.0));
  let ang: f32 = rnd(i, s, 22u) * 6.2831853;
  at = vec3f(cos(ang) * ring, up, sin(ang) * ring) * 0.5 * box * pow(rnd(i, s, 23u), 0.3333333);
  nrm = vec3f(cos(ang) * ring, up, sin(ang) * ring); // away from the middle
`,
    }) },
  },
  edgepoints: {
    group: 'Points', title: 'Points on Edge', also: ['Outline', 'Contour', 'Trace', 'Edge', 'Path'],
    help: 'Puts points on the edge of a picture: where it crosses "level" (the outline of a Shape, of letters, a contour line of a Noise). ' +
      'Every point tries a few short lines at random and stops where one crosses the edge; one that finds no edge is left out. The points have no order along the edge: they are not a path yet.',
    in: [{ name: 'source', type: 'mono', label: 'source', help: 'the picture whose edge is wanted: a Shape, a Text, a Noise' }],
    types: { out: 'points' },
    params: {
      count: { v: 4000, min: 1, max: 100000, step: 1, port: false, help: 'how many points look for the edge' },
      level: { v: 0.5, min: 0, max: 1, help: 'the edge is where the picture crosses this value' },
      reach: { v: 80, min: 4, max: 600, px: true, help: 'how long the lines are that look for the edge, in pixels: longer finds an edge more often, shorter spreads the points more evenly' },
      size: { v: 1.5, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels', soft: [0.5, 20] },
      colour: { v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other places' },
      spread: { late: true, v: 0, min: 0, max: 200, px: true, help: 'how wide the band of points is, in pixels: 0 is a thin line on the edge, more scatters the points to both sides of it', soft: [0, 50] },
      soft: { late: true, v: 0, min: 0, max: 1, help: 'the points at the outside of the band fade: 0 is as bright all across, 1 fades to nothing at the border of the band' },
    },
    count: (get) => Math.max(1, Math.round(get('count'))),
    out: { out: (c) => {
      const m = (at) => (c.wired('source') ? `(${c.in('source', at)}.x - lvl)` : '-1.0');
      return `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 131u;
  let lvl: f32 = ${c.u('level')};
  var lo: vec2f = vec2f(0.0);
  var hi: vec2f = vec2f(0.0);
  var ok: f32 = 0.0;
  for (var t: u32 = 0u; t < 6u; t++) {
    let a: vec2f = vec2f(rnd(i, s + t, 41u), rnd(i, s + t, 42u)) * U.grid;
    let ang: f32 = rnd(i, s + t, 43u) * 6.2831853;
    let b: vec2f = a + vec2f(cos(ang), sin(ang)) * ${c.u('reach')};
    let ma: f32 = ${m('a')};
    let mb: f32 = ${m('b')};
    if (ok < 0.5 && ma * mb < 0.0) { ok = 1.0; if (ma < 0.0) { lo = a; hi = b; } else { lo = b; hi = a; } }
  }
  // Halve the line until the crossing is found: lo stays outside, hi inside.
  for (var k: i32 = 0; k < 7; k++) {
    let mid: vec2f = (lo + hi) * 0.5;
    if (${m('mid')} < 0.0) { lo = mid; } else { hi = mid; }
  }
  var at: vec2f = (lo + hi) * 0.5;
  let dir: vec2f = hi - lo; // points into the shape; the edge runs across it
  // A band: along the way across the edge, a random way to either side.
  let across: f32 = (rnd(i, s, 51u) * 2.0 - 1.0) * ${c.u('spread')};
  at = at + normalize(dir + vec2f(0.000001, 0.0)) * across;
  let fade: f32 = 1.0 - ${c.u('soft')} * abs(across) / max(${c.u('spread')}, 0.0001);
  var q: Point = mkPoint(vec3f(at, 0.0), 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')} * fade, fade), ${c.u('size')} * ok, atan2(dir.y, dir.x) + 1.5707963, f32(i), 0.0);
  q.nrm = vec3f(-normalize(dir + vec2f(0.000001, 0.0)), 0.0); // across the edge, out of the shape
  return q;`;
    } },
    uses: ['sparks that leave the edge of a letter', 'a contour line on a relief'],
  },
  scatter: {
    group: 'Points', title: 'Scatter', also: ['Points from mask', 'Spread', 'Random points'],
    help: 'Spreads points at random where the mask is: many where it is 1, none where it is 0. Without a mask they fall over the whole canvas. ' +
      'Every point tries a few places; one that finds none is left out, so a small mask gives fewer points than "count".',
    in: [{ name: 'mask', type: 'mono', label: 'mask', help: 'where points may fall: a Shape, the letters of a Text, a Noise' }],
    types: { out: 'points' },
    params: {
      count: { v: 3000, min: 1, max: 1048576, soft: [1, 100000], step: 1, port: false, help: 'how many points try to find a place' },
      size: { v: 2, min: 0.5, max: 100, px: true, help: 'radius of a point, in pixels', soft: [0.5, 20] },
      colour: { v: [1.0, 1.0, 1.0], help: 'the colour of every point' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other places' },
      depth: { late: true, wakes: true, v: 0, min: 0, max: 400, soft: [0, 100], help: 'spreads them in depth too, in % of the canvas height, half in front of the canvas and half behind it: the letters of a Text become solid letters of points' },
    },
    count: (get) => Math.max(1, Math.round(get('count'))),
    out: { out: (c) => `  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 131u;
  var at: vec2f = vec2f(0.0);
  var ok: f32 = 0.0;
  for (var t: u32 = 0u; t < 8u; t++) {
    let cand: vec2f = vec2f(rnd(i, s + t, 31u), rnd(i, s + t, 32u)) * U.grid;
    let m: f32 = ${c.wired('mask') ? `${c.in('mask', 'cand')}.x` : '1.0'};
    if (ok < 0.5 && m > rnd(i, s + t, 33u)) { at = cand; ok = 1.0; }
  }
  return mkPoint(vec3f(at, ${c.has('depth') ? `(rnd(i, s, 34u) - 0.5) * ${c.u('depth')} * U.grid.y * 0.01` : '0.0'}), 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')}, 1.0), ${c.u('size')} * ok, 0.0, f32(i), 0.0);` },
    uses: ['more stars where a picture is bright', 'birth places spread over a shape'],
  },
  effector: {
    group: 'Points', title: 'Point Effector', also: ['Effector', 'Displace points', 'Move points', 'Colour points', 'Transform per point', 'MoGraph'],
    help: 'Changes points with pictures: each point reads the inputs at its own place. "move" pushes it aside, "lift" pushes it along a direction, ' +
      '"size" makes it larger or smaller and "colour" colours it. An input with nothing wired in does nothing. ' +
      '"along" says which way "lift" pushes: "depth" towards you (for a Camera), "normal" the way the point faces outwards (a Point Pattern in space and Points on Edge give that, a Point Normal makes it), ' +
      '"velocity" the way it moves, "from a place" away from a place, "direction" a way of your own. "read at" picks where the pictures are read: at the point, or at its home (where it was made), so the picture does not slide under a point that moves.',
    in: [
      { name: 'points', type: 'points', help: 'the points to change' },
      { name: 'move', type: 'vector', label: 'direction', help: 'a direction (x, y), for example the "flow" of a Noise' },
      { name: 'lift', type: 'mono', help: 'how far along "along" (towards the viewer, unless you choose another way): 0 stays, 1 goes "height" far' },
      { name: 'size', type: 'mono', help: 'the size of a point: 0 is gone, 1 leaves it' },
      { name: 'colour', type: 'color', help: 'the colour of a point' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'where the node works, read at the same place as the pictures: 1 is fully, 0 leaves the point as it was' },
    ],
    types: { out: 'points' },
    params: {
      amount: { v: 40, min: 0, max: 400, px: true, help: 'for "move": how far, in "unit", for a direction of length 1' },
      height: { v: 120, min: -600, max: 600, px: true, help: 'for "lift": how far forward, in "unit", where the input is 1' },
      unit: { v: 'pixels', choice: ['pixels', 'own size', '% of canvas'], help: 'what "amount" and "height" counts in: pixels, parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), or % of the canvas height (the same picture at any resolution)' },
      scale: { v: 1, min: 0, max: 1, help: 'for "size": how much the input counts' },
      tint: { v: 1, min: 0, max: 1, help: 'for "colour": how much the input counts' },
      colourway: { v: 'multiply', choice: ['multiply', 'replace', 'switch'], help: 'for "colour": "multiply" colours the point through the picture, so a dark point stays dark (ink times red is ink). "replace" puts the colour of the picture in its place, as far as the picture covers it, times "tint". "switch" never mixes: a point takes the colour of the picture whole where it covers more than half, and keeps its own elsewhere; a "mask" then switches too' },
      along: { v: 'depth', choice: ['depth', 'normal', 'velocity', 'from a place', 'direction'], help: 'which way "lift" pushes a point' },
      readat: { v: 'place', choice: ['place', 'home'], help: 'where a point reads the pictures: where it is now, or at its home (where it was made or born)' },
      fx: { show: { along: ['from a place'] }, late: true, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas width' },
      fy: { show: { along: ['from a place'] }, late: true, v: 50, min: 0, max: 100, help: 'for "from a place": the place, in % of the canvas height' },
      fz: { show: { along: ['from a place'] }, late: true, v: 0, min: -300, max: 300, help: 'for "from a place": how far towards you the place lies, in % of the canvas height' },
      dx: { show: { along: ['direction'] }, late: true, v: 0, min: -1, max: 1, help: 'for "direction": to the right' },
      dy: { show: { along: ['direction'] }, late: true, v: -1, min: -1, max: 1, help: 'for "direction": downwards (-1 is up)' },
      dz: { show: { along: ['direction'] }, late: true, v: 0, min: -1, max: 1, help: 'for "direction": towards you' },
    },
    reads: (get, wired) => [...(wired('lift') && get('along') === 'normal' ? ['nrm'] : []), ...(get('readat') === 'home' ? ['home'] : [])],
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
  let at: vec2f = ${c.choice('readat') === 'home' ? 'q.home.xy' : 'q.pos.xy'};
${c.wired('mask') ? `  let was: Point = q;
` : ''}${c.wired('lift') && c.choice('along') !== 'depth' ? `  let way: vec3f = ${{
  normal: 'q.nrm',
  velocity: 'q.vel / max(length(q.vel), 0.0001)',
  'from a place': `normalize(q.pos - vec3f(vec2f(${c.u('fx')}, ${c.u('fy')}) * 0.01 * U.grid, ${c.u('fz')} * 0.01 * U.grid.y) + vec3f(0.0, 0.0, 0.0000001))`,
  direction: `vec3f(${c.u('dx')}, ${c.u('dy')}, ${c.u('dz')})`,
}[c.choice('along')]};
  q.pos = q.pos + way * (${c.in('lift', 'at')}.x * ${farOf(c, 'height')});
` : c.wired('lift') ? `  q.pos = q.pos + vec3f(0.0, 0.0, ${c.in('lift', 'at')}.x * ${farOf(c, 'height')});
` : ''}${
  c.wired('move') ? `  q.pos = q.pos + vec3f(${c.in('move', 'at')}.xy * ${farOf(c, 'amount')}, 0.0);
` : ''}${
  c.wired('size') ? `  q.size = q.size * mix(1.0, max(${c.in('size', 'at')}.x, 0.0), ${c.u('scale')});
` : ''}${
  c.wired('colour') ? { multiply: `  q.col = q.col * mix(vec4f(1.0), ${c.in('colour', 'at')}, ${c.u('tint')});
`, replace: `  let paint: vec4f = ${c.in('colour', 'at')};
  q.col = mix(q.col, vec4f(paint.rgb / max(paint.a, 0.0001) * q.col.a, q.col.a), clamp(paint.a, 0.0, 1.0) * ${c.u('tint')});
`, switch: `  let paint: vec4f = ${c.in('colour', 'at')};
  q.col = select(q.col, vec4f(paint.rgb / max(paint.a, 0.0001) * q.col.a, q.col.a), clamp(paint.a, 0.0, 1.0) * ${c.u('tint')} >= 0.5);
` }[c.choice('colourway')] : ''}${c.wired('mask') ? `  let m: f32 = clamp(${c.in('mask', 'at')}.x, 0.0, 1.0);
  q.pos = mix(was.pos, q.pos, m);
  q.size = mix(was.size, q.size, m);
  q.col = ${c.wired('colour') && c.choice('colourway') === 'switch' ? 'select(was.col, q.col, m >= 0.5)' : 'mix(was.col, q.col, m)'};
` : ''}  return q;` },
    uses: ['dots that grow under the pointer', 'a flat grid lifted into a landscape'],
  },
  pointstyle: {
    counts: 'points',
    group: 'Points', title: 'Point Style', also: ['Attribute', 'Per point', 'Copy to Points', 'Size by', 'Colour by', 'pscale', 'Cd', 'Text animator', 'Transform per letter', 'Turn per letter', 'Colour per word', 'Colour per letter'],
    help: 'Reads one number of every point and makes a look of it. "by" picks the number: "a", "b", "c" and "d" are the four numbers a point carries for itself, and "name" reads one of them by the name its writer gave it (a Point Buttons writes hover, on and press; a Point Attribute any name), ' +
      '"row" runs from 0 at the first point to 1 at the last, "random" is a chance per point, "age" is how far a point is in its life (in seconds when it lives for ever). ' +
      '"low" and "high" say which values count as 0 and 1; in between, the size, the colour, the turn, the place and the opacity of the point go from as they were to what the knobs say. ' +
      'Wire a picture into "drive", such as a Falloff or a Noise, and every point reads its number from there: that one wire takes the place of "by".',
    in: [{ name: 'points', type: 'points', help: 'the points to change' },
      { name: 'drive', type: 'mono', label: 'mask', help: 'how far each point goes, read from a picture: a Falloff for a soft spot, a Noise for chance that flows. With a wire here "by" does nothing' }],
    types: { out: 'points' },
    params: {
      readat: { needs: 'drive', v: 'home', choice: ['home', 'place'], help: 'where a point reads "drive": at its home (where it was made), so a point that moves away also comes back, or at the place where it is now' },
      by: { without: 'drive', v: 'a', choice: ['a', 'b', 'c', 'd', 'name', 'row', 'random', 'age'], help: 'the number of the point that is read; "name" reads a number by the name its writer gave it' },
      name: { without: 'drive', show: { by: ['name'] }, v: 'hover', code: true, line: true, help: 'for "name": the name of the number, as the node that writes it calls it (a Point Buttons writes hover, on and press; a Point Attribute the name you type there)' },
      low: { v: 0, min: -10, max: 10, help: 'this value leaves the point as it was' },
      high: { v: 1, min: -10, max: 10, help: 'at this value the point is as the knobs below say' },
      beyond: { v: 'go on', choice: ['go on', 'stop'], help: 'a number below "low" or above "high": "go on" lets the size, the turn and the depth go on in the same way, "stop" keeps them at the two ends. With "low" and "high" close together, "stop" makes a switch' },
      size: { v: 1, min: 0, max: 5, help: 'how many times as large (1 leaves the size)' },
      colour: { v: [1.0, 0.55, 0.25], help: 'the colour it goes to' },
      tint: { v: 0, min: 0, max: 1, help: 'how much of that colour it takes (0 leaves the colour)' },
      colourway: { v: 'blend', choice: ['blend', 'switch', 'fill'], help: 'how it takes the colour. "blend" mixes the two, so a point half way has a colour between them. "switch" never mixes: a point takes "colour" whole once it is past half way (times "tint"), and keeps its own before that, so every point has a clean colour of the palette. "fill" leaves the colour of the point and fills its letter from below with it, as far as it is (times "tint"): a Render Type draws the rest of the letter in its colour "above". It writes a number "fill" on the point' },
      turn: { v: 0, min: -360, max: 360, help: 'degrees it turns' },
      lift: { v: 0, min: -600, max: 600, px: true, help: 'how far it comes towards you, in pixels (depth, for a Camera)', soft: [-200, 200] },
      movex: { wakes: true, late: true, v: 0, min: -4000, max: 4000, soft: [-400, 400], px: true, help: 'how far it moves to the right, in pixels' },
      movey: { wakes: true, late: true, v: 0, min: -4000, max: 4000, soft: [-400, 400], px: true, help: 'how far it moves down, in pixels' },
      unit: { v: 'pixels', choice: ['pixels', 'own size'], help: 'what "lift", "movex" and "movey" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen' },
      opacity: { wakes: true, late: true, v: 1, min: 0, max: 1, help: 'how opaque it becomes (1 leaves it, 0 is gone)' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    },
    reads: (get, wired) => (wired('drive') ? (get('readat') === 'home' ? ['home'] : []) : ['c', 'd'].includes(get('by')) ? [get('by')] : get('by') === 'name' ? [get('name')] : []),
    names: (get) => (get('colourway') === 'fill' ? ['fill'] : []),
    out: { out: (c) => {
      const way = c.choice('colourway'), coloured = way === 'switch'
        ? `  q.col = select(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(t, 0.0, 1.0) * ${c.u('tint')} >= 0.5); // (no colour between the two)\n`
        : way === 'fill' ? `  q.${c.slot('fill')} = clamp(t, 0.0, 1.0) * ${c.u('tint')}; // (how far up its letter is filled with its colour: Render Type)\n`
          : `  q.col = mix(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(t, 0.0, 1.0) * ${c.u('tint')});\n`;
      const by = c.wired('drive') ? `${c.in('drive', c.choice('readat') === 'home' ? 'q.home.xy' : 'q.pos.xy')}.x` : { b: 'q.b', c: 'q.c', d: 'q.d', name: c.choice('by') === 'name' ? c.own(c.choice('name')) : '', row: `f32(i) / max(${c.u('n')} - 1.0, 1.0)`, random: 'rnd(i, 7u, 91u)', age: 'select(q.age, q.age / max(q.life, 0.0001), q.life > 0.0)' }[c.choice('by')] || 'q.a';
      return `  var q: Point = ${c.pts('points')}(i);
  let span: f32 = ${c.u('high')} - ${c.u('low')};
  let t: f32 = ${c.choice('beyond') === 'stop' ? 'clamp(' : ''}(${by} - ${c.u('low')}) / select(span, 0.0001, abs(span) < 0.0001)${c.choice('beyond') === 'stop' ? ', 0.0, 1.0)' : ''};
${c.choice('unit') === 'own size' ? '  let mine: f32 = q.size;\n' : ''}  q.size = q.size * max(mix(1.0, ${c.u('size')}, t), 0.0);
${coloured}  q.turn = q.turn + radians(${c.u('turn')}) * t;
  q.pos = q.pos + vec3f(0.0, 0.0, ${farOf(c, 'lift', 'mine')} * t);
${c.has('movex') ? `  q.pos.x = q.pos.x + ${farOf(c, 'movex', 'mine')} * t;\n` : ''}${c.has('movey') ? `  q.pos.y = q.pos.y + ${farOf(c, 'movey', 'mine')} * t;\n` : ''}${c.has('opacity') ? `  q.col = q.col * clamp(mix(1.0, ${c.u('opacity')}, t), 0.0, 1.0);\n` : ''}  return q;`;
    } },
    uses: ['letters that come up one by one', 'old sparks that turn red'],
  },
  pointnormal: {
    group: 'Points', title: 'Point Normal', also: ['Normal', 'N', 'Facing', 'Outwards', 'Orient'],
    help: 'Gives every point a normal: the way it faces "outwards". A Point Effector can then push points along it ("along: normal"). ' +
      '"height" reads the slope of a picture at the point (a Noise as a relief: the normal leans away from where it is high), "from a place" faces away from a place, "velocity" faces the way the point moves, "direction" is one way for all. ' +
      'A Point Pattern in space and Points on Edge already give a normal; this node replaces it.',
    in: [{ name: 'points', type: 'points', help: 'the points that get a normal' },
      { name: 'height', type: 'mono', help: 'for "height": a picture read as a relief, white is high' }],
    types: { out: 'points' },
    params: {
      from: { v: 'height', choice: ['height', 'from a place', 'velocity', 'direction'], help: 'what the normal is made of' },
      relief: { show: { from: ['height'] }, v: 100, min: -1000, max: 1000, px: true, help: 'for "height": how high white is, in pixels: more leans the normals further' },
      x: { show: { from: ['from a place'] }, v: 50, min: 0, max: 100, help: 'the place, in % of the canvas width' },
      y: { show: { from: ['from a place'] }, v: 50, min: 0, max: 100, help: 'the place, in % of the canvas height' },
      z: { show: { from: ['from a place'] }, v: 0, min: -300, max: 300, help: 'how far towards you the place lies, in % of the canvas height' },
      dx: { show: { from: ['direction'] }, v: 0, min: -1, max: 1, help: 'to the right' },
      dy: { show: { from: ['direction'] }, v: -1, min: -1, max: 1, help: 'downwards (-1 is up)' },
      dz: { show: { from: ['direction'] }, v: 0, min: -1, max: 1, help: 'towards you' },
    },
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
${{
  height: c.wired('height') ? `  let at: vec2f = q.pos.xy;
  let slope: vec2f = vec2f(${c.in('height', 'at + vec2f(2.0, 0.0)')}.x - ${c.in('height', 'at - vec2f(2.0, 0.0)')}.x, ${c.in('height', 'at + vec2f(0.0, 2.0)')}.x - ${c.in('height', 'at - vec2f(0.0, 2.0)')}.x) * 0.25 * ${c.u('relief')};
  q.nrm = normalize(vec3f(-slope, 1.0));
` : '',
  'from a place': `  q.nrm = normalize(q.pos - vec3f(vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid, ${c.u('z')} * 0.01 * U.grid.y) + vec3f(0.0, 0.0, 0.0000001));
`,
  velocity: `  if (dot(q.vel, q.vel) > 0.0) { q.nrm = normalize(q.vel); }
`,
  direction: `  q.nrm = normalize(vec3f(${c.u('dx')}, ${c.u('dy')}, ${c.u('dz')}) + vec3f(0.0, 0.0, 0.0000001));
`,
}[c.choice('from')]}  return q;` },
    uses: ['points pushed out of a relief', 'sparks that leave a place in all directions'],
  },
  pointattribute: {
    counts: 'points',
    group: 'Points', title: 'Point Attribute', also: ['Attribute', 'Per point', 'Name', 'Attribute Create', 'Stagger', 'Number per point', 'Random per instance', 'Random per clone', 'Random per copy', 'Every other', 'Every nth', 'Alternate', 'Odd and even', 'Modulo', 'Per word', 'Per letter', 'Each word', 'Each letter'],
    help: 'Writes a number of its own on every point, under a name you choose. A point carries four such numbers; a Point Style behind this node reads one by its name ("by: name") and makes a size, a colour, a turn or a depth of it. ' +
      '"picture" reads the input "value" at the place of the point, "number" is one number for all (wire a Value or a Time into it), "row" runs from 0 at the first point to 1 at the last, "random" is a chance per point. ' +
      '"points" takes the number "take" of other points, row for row: the "match" of a Table that looks for words, onto the points of a block. ' +
      '"every" gives 1 to every n-th point, word or line and 0 to the others: with low -1 a Point Style behind it turns every third row the other way. ' +
      'A fifth name on the same points is an error on the node.',
    in: [{ name: 'points', type: 'points', help: 'the points that get the number' },
      { name: 'value', type: 'mono', help: 'for "picture": read at the place of each point' },
      { name: 'other', type: 'points', label: 'from', help: 'for "points": the points whose number it takes, row for row' }],
    types: { out: 'points' },
    params: {
      name: { v: 'value', code: true, line: true, help: 'the name of the number; a, b, c or d writes that number itself' },
      from: { v: 'picture', choice: ['picture', 'number', 'row', 'random', 'every', 'points'], help: 'where the number comes from' },
      take: { show: { from: ['points'] }, v: 'value', code: true, line: true, help: 'for "points": the name of the number on the points in "from" (a, b, c or d: that number itself). Rows they do not have give 0' },
      every: { show: { from: ['every'] }, v: 2, min: 1, max: 100, soft: [1, 10], step: 1, help: 'for "every": 1 for every this many, 0 for the ones between' },
      offset: { show: { from: ['every'] }, v: 0, min: 0, max: 100, soft: [0, 10], step: 1, help: 'for "every": which one of them gets the 1 first: 0 the first, 1 the second' },
      per: { show: { from: ['every'] }, v: 'point', choice: ['point', 'word', 'line', 'name'], help: 'for "every": what it counts: the points one by one, the words or the lines of a Text (all letters of a word get the same), or the number under a name' },
      group: { show: { from: ['every'], per: ['name'] }, v: 'id', code: true, line: true, help: 'for "per: name": the name of the number that counts 0, 1, 2 (a Point Attribute, a Math or a Stagger can write it)' },
      number: { show: { from: ['number'] }, v: 1, min: -10, max: 10, help: 'for "number": the number every point gets' },
      low: { v: 0, min: -10, max: 10, help: 'what 0 becomes' },
      high: { v: 1, min: -10, max: 10, help: 'what 1 becomes' },
      seed: { show: { from: ['random'] }, v: 1, min: 0, max: 99, step: 1, help: 'for "random": another seed, other chances' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    },
    names: (get) => [get('name')],
    reads: (get) => (get('from') === 'every' && get('per') === 'name' ? [get('group')] : []),
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
${c.choice('from') === 'every' ? `  let k: f32 = floor(${{ point: () => 'f32(i)', word: () => c.own('word'), line: () => c.own('line'), name: () => c.own(c.choice('group')) }[c.choice('per')]()} + 0.5) - floor(${c.u('offset')} + 0.5);
  let every: f32 = max(floor(${c.u('every')} + 0.5), 1.0);
` : ''}  let v: f32 = ${((f) => (typeof f === 'function' ? f() : f))({
  picture: c.wired('value') ? `${c.in('value', 'q.pos.xy')}.x` : '0.0',
  number: c.u('number'),
  row: `f32(i) / max(${c.u('n')} - 1.0, 1.0)`,
  random: `rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5), 93u)`,
  every: 'select(0.0, 1.0, abs(k - every * floor(k / every)) < 0.5)',
  points: () => (c.wired('other') ? `${c.pts('other')}(i).${c.slotFrom('other', c.choice('take'))}` : '0.0'),
}[c.choice('from')])};
  q.${c.slot(c.choice('name'))} = mix(${c.u('low')}, ${c.u('high')}, v);
  return q;` },
    uses: ['a chance per letter, for its colour', 'the brightness of a picture kept on a moving point'],
  },
  pointvalue: {
    lent: true,
    group: 'Points', title: 'Point Value', also: ['Copy number', 'Per copy', 'Instance attribute', 'Shape per point', 'Stamp value', 'Cloner', 'Duplicator', 'Time offset'],
    help: 'Gives a number of the point a picture is drawn at, so every copy can be another shape. Put it in the picture that goes into the "stamp" of a Render Points and wire it into a slider: the "depth" of a Star that opens, the "pick" of a Switch that chooses between shapes, the "time" of a Keys. ' +
      '"by" picks the number: "name" is one a node wrote on the points (the "t" of a Stagger), "row" runs from 0 at the first point to 1 at the last, "random" is a chance per point. "low" and "high" say what 0 and 1 become; an overshoot goes past them. ' +
      'Outside a stamp there is no point, and it gives what "alone" makes of it. A node that keeps its picture (a Blur, a Trail) works it out once for all points: put that behind the Render Points.',
    types: { out: 'value' },
    params: {
      by: { v: 'name', choice: ['name', 'row', 'random', 'size', 'speed', 'age'], help: 'the number of the point: one by its name, its place in the row (0 to 1), a chance (0 to 1), its size in pixels, its speed in pixels per second, or how far it is in its life' },
      name: { show: { by: ['name'] }, v: 't', code: true, line: true, help: 'the name of the number, as a Stagger or a Point Attribute writes it' },
      low: { v: 0, min: -1000, max: 1000, soft: [0, 10], help: 'what 0 becomes' },
      high: { v: 1, min: -1000, max: 1000, soft: [0, 10], help: 'what 1 becomes' },
      alone: { v: 0.5, min: 0, max: 1, help: 'the number while there is no point, when you look at the shape by itself: 0 gives "low", 1 gives "high"' },
    },
    out: { out: (c) => { const v = c.lent(); return `  return vec4f(mix(${c.u('low')}, ${c.u('high')}, select(${c.u('alone')}, ${v}.x, ${v}.y > 0.5)));`; } },
    uses: ['stars in a pattern that open one after another', 'a map where every pin shows its own percentage as a ring'],
  },
  pointblend: {
    group: 'Points', title: 'Point Blend', also: ['Morph', 'Mix points', 'Blend points', 'Interpolate', 'Transition', 'Blend Shapes', 'Tween', 'Lerp'],
    help: 'Goes from one set of points to another, point 1 to point 1: their place, and their size, colour and turn. "amount" says how far: 0 is "points", 1 is "target". ' +
      'With "by: name" every point reads a number of its own for that, such as the "t" of a Stagger, so they leave one after another. "arc" lets them go there in a bend. ' +
      'There are as many points as in "points", and they keep their own numbers. With "letters" the letters of one Text also turn into those of another. For points that fly there by themselves, use a Point Target in a block.',
    in: [
      { name: 'points', type: 'points', help: 'the points at 0' },
      { name: 'target', type: 'points', help: 'the points at 1, point 1 to point 1; with fewer of them they are shared. A point without a target stays' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'how much it counts, read where the point stands in "points": 1 is fully, 0 leaves it there' },
    ],
    types: { out: 'points' },
    params: {
      by: { v: 'amount', choice: ['amount', 'name'], help: 'what says how far a point is: the slider "amount" for all of them, or a number of the point itself' },
      amount: { show: { by: ['amount'] }, v: 0.5, min: -1, max: 2, soft: [0, 1], help: '0 is "points", 1 is "target"; below 0 and above 1 it goes on past them' },
      name: { show: { by: ['name'] }, v: 't', code: true, line: true, help: 'for "by: name": the name of the number on "points", as a Stagger writes it' },
      path: { v: 'straight', choice: ['straight', 'arc'], help: 'the way from one to the other: a straight line, or a bend' },
      bend: { show: { path: ['arc'] }, v: 0.25, min: -2, max: 2, soft: [-1, 1], help: 'for "arc": how far the bend goes out, in parts of the distance. Positive is to the left of where the point goes, negative to the right' },
      mix: { v: 'everything', choice: ['everything', 'place', 'place and turn', 'all but place'], help: '"everything" mixes the size, the colour and the turn as well, "place" only moves the point, "place and turn" also turns it, and "all but place" leaves it where it is (behind a Follow Curve, which has put it there)' },
      letters: { v: 'keep', choice: ['keep', BECOMES], fixed: true, help: 'for the letters of a Text with those of another Text in "target": "keep" shows the first text, "become the target" turns every letter into the other one somewhere on its way. A longer text gets letters, a shorter one loses some. They are drawn in the font of the first Text' },
      seed: { when: { letters: [BECOMES] }, late: true, v: 1, min: 0, max: 99, step: 1, help: 'for "become the target": another seed, and the letters turn at other moments' },
    },
    widens: (get) => (get('letters') === BECOMES ? 'target' : null), // as many points as there, when those are more
    names: (get) => (get('letters') === BECOMES ? [SWAP] : []),
    reads: (get) => (get('by') === 'name' ? [get('name')] : []),
    out: { out: (c) => {
      if (!c.wired('target')) return `  return ${c.pts('points')}(i);`;
      const how = c.choice('mix');
      if (c.choice('letters') === BECOMES) {
        const shows = c.becomes(), far = `${c.choice('by') === 'name' ? c.own(c.choice('name')) : c.u('amount')}${c.wired('mask') ? ` * clamp(${c.in('mask', 'q.pos.xy')}.x, 0.0, 1.0)` : ''}`;
        return `  var q: Point = ${c.pts('points')}(i);
  let k: f32 = ${far};
  let part: f32 = clamp(k, 0.0, 1.0);
  let fresh: bool = i >= ${c.many('points')}; // a letter the first text does not have
  var t: Point = q;
  var there: bool = false;
  if (i < ${c.many('target')}) { t = ${c.pts('target')}(i); there = t.size > 0.0 || t.col.a > 0.0; }
${c.given(SWAP) ? '' : `  q.${c.slot(SWAP)} = 0.0;\n`}  if (!there) { // … and one the other does not have
    q.size = select(q.size * (1.0 - part), 0.0, fresh);
    return q;
  }
  if (fresh) { // it grows in on the first part of its way
${how === 'all but place' ? '' : '    q.pos = t.pos;\n'}    q.size = t.size * smoothstep(0.0, 0.1, part);
    q.col = t.col;
    q.turn = t.turn;
  } else {
${how === 'all but place' ? '' : `    let d: vec3f = t.pos - q.pos;
    q.pos = q.pos + d * k${c.choice('path') === 'arc' ? ` + vec3f(d.y, -d.x, 0.0) * (${c.u('bend')} * 4.0 * k * (1.0 - k))` : ''};
`}${how === 'place' ? '' : `${how === 'place and turn' ? '' : `    q.size = max(mix(q.size, t.size, k), 0.0);
    q.col = mix(q.col, t.col, part);
`}    q.turn = mix(q.turn, t.turn, k);
`}  }
  if (fresh || k >= 0.2 + 0.6 * rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u, 75u)) { q.${c.slot(SWAP)} = ${shows}; } // every letter turns at a moment of its own
  return q;`;
      }
      return `  var q: Point = ${c.pts('points')}(i);
  let t: Point = ${c.pts('target')}(i % ${c.many('target')});
  if (t.size <= 0.0 && t.col.a <= 0.0) { return q; } // a target that is not there
  let k: f32 = ${c.choice('by') === 'name' ? c.own(c.choice('name')) : c.u('amount')}${c.wired('mask') ? ` * clamp(${c.in('mask', 'q.pos.xy')}.x, 0.0, 1.0)` : ''};
${how === 'all but place' ? '' : `  let d: vec3f = t.pos - q.pos;
  q.pos = q.pos + d * k${c.choice('path') === 'arc' ? ` + vec3f(d.y, -d.x, 0.0) * (${c.u('bend')} * 4.0 * k * (1.0 - k))` : ''};
`}${how === 'place' ? '' : `${how === 'place and turn' ? '' : `  q.size = max(mix(q.size, t.size, k), 0.0);
  q.col = mix(q.col, t.col, clamp(k, 0.0, 1.0));
`}  q.turn = mix(q.turn, t.turn, k);
`}${how !== 'place' && (c.splatted('points') || c.splatted('target')) ? splatBlend : ''}  return q;`;
    } },
    uses: ['a word that turns into another', 'a grid of photos that becomes a ring'],
  },
  pointjitter: {
    moves: 'speed',
    group: 'Points', title: 'Point Jitter', also: ['Roughen', 'Scatter', 'Noise', 'Randomize', 'Displace', 'Turbulence', 'Point Noise', 'Rough'],
    help: 'Makes points rougher: every point moves a little, each its own way. "random" is a chance per point (a fine line becomes a rough band), "noise" reads a noise in space at the place of the point (x, y and z), so neighbours move together and the line waves; "speed" lets that noise change in time. ' +
      '"along" says which way: "flat" in the plane of the canvas, "space" in depth as well, "normal" only the way the point faces (in and out of an edge). "size" varies the size of the points too.',
    in: [{ name: 'points', type: 'points', help: 'the points to roughen' }],
    types: { out: 'points' },
    params: {
      amount: { v: 12, min: 0, max: 400, px: true, help: 'how far a point moves at most, in pixels' },
      unit: { v: 'pixels', choice: ['pixels', 'own size'], help: 'what "amount" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen' },
      mode: { v: 'random', choice: ['random', 'noise'], help: '"random": every point by itself. "noise": points near each other move together' },
      along: { v: 'flat', choice: ['flat', 'space', 'normal'], help: 'which way the points move' },
      scale: { show: { mode: ['noise'] }, v: 80, min: 2, max: 2000, px: true, help: 'for "noise": the size of the waves, in pixels' },
      speed: { show: { mode: ['noise'] }, v: 0, min: 0, max: 5, help: 'for "noise": how fast the waves change (0 stands still)' },
      size: { v: 0, min: 0, max: 1, help: 'how much the size of the points varies: 1 is from nothing to twice as large' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, other chances' },
    },
    reads: (get) => (get('along') === 'normal' ? ['nrm'] : []),
    out: { out: (c) => {
      if (c.choice('mode') === 'noise') c.lib('noises');
      return `  var q: Point = ${c.pts('points')}(i);
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u;
${c.choice('mode') === 'noise' ? `  // A noise in space, read where the point is; it changes in time by sliding through a fourth way.
  let w: vec3f = q.pos / max(${c.u('scale')}, 0.001) + vec3f(f32(s) * 0.37) + vec3f(0.31, 0.57, 0.83) * (U.time * ${c.u('speed')});
  var j: vec3f = vec3f(qnoise(w), qnoise(w + vec3f(31.7, 11.3, 47.1)), qnoise(w + vec3f(-19.1, 53.9, 7.7))) * 4.0 - 2.0;
` : `  var j: vec3f = vec3f(rnd(i, s, 61u), rnd(i, s, 62u), rnd(i, s, 63u)) * 2.0 - 1.0;
`}${{ flat: '  j.z = 0.0;\n', normal: '  j = q.nrm * j.x;\n' }[c.choice('along')] || ''}  q.pos = q.pos + j * ${farOf(c, 'amount')};
  q.size = q.size * max(1.0 + ${c.u('size')} * (rnd(i, s, 64u) * 2.0 - 1.0), 0.0);
  return q;`;
    } },
  },
  pointnoise: {
    moves: true,
    group: 'Points', title: 'Point Noise', also: ['Jitter', 'Point Jitter', 'Random', 'Roughen', 'Scatter', 'Randomize', 'Curl', 'Curl noise', 'Turbulence', 'Vortex', 'Warped curl', 'Displace', 'Attribute Noise', 'Noise 3D', 'Space noise', 'Mountain'],
    help: 'A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else. ' +
      '"type" picks it: "noise" is the soft noise of the Noise node (the same scale, speed and layers give the same pattern), "curl" swirls and keeps the points spread, "turbulent" draws them together into strands, "vortex" is separate eddies with calm between them, "warped curl" is folded streams, "random" is no pattern but a chance for every point by itself: a fine line becomes a rough band. ' +
      '"write" says what it does: move the point, change its size or colour, or write a number under a name of your own (a Point Style reads it). As a number, "noise" is the noise itself and the others are how hard they push there (0 is calm, about 1 is strong). ' +
      'Outside a block it moves points away from where they were made. For points that stream along it, use the Noise section of a Point Force inside a block.',
    in: [{ name: 'points', type: 'points', help: 'the points to change' }],
    types: { out: 'points' },
    params: {
      type: { v: 'curl', choice: ['noise', ...SPACE_KINDS, 'random', 'lines'], help: 'the kind of noise; "lines" is no noise but a walk: every point goes in straight lines from one place by chance to the next, within "amount" of where it was made' },
      write: { v: 'place', choice: ['place', 'size', 'colour', 'number'], help: 'what the noise changes' },
      amount: { show: { write: ['place'] }, v: 60, min: -2000, max: 2000, soft: [0, 400], px: true, help: 'how far a point moves, in pixels, where the noise pushes with strength 1' },
      unit: { show: { write: ['place'] }, v: 'pixels', choice: ['pixels', 'own size'], help: 'what "amount" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen' },
      along: { show: { write: ['place'] }, v: 'space', choice: ['space', 'flat', 'normal'], help: 'which way: "space" any way, also in depth, "flat" in the plane of the canvas, "normal" only in and out along the way the point faces' },
      name: { show: { write: ['number'] }, v: 'noise', code: true, line: true, help: 'the name of the number; a, b, c or d writes that number itself' },
      low: { show: { write: ['size', 'number'] }, v: 0, min: -10, max: 10, help: 'what 0 of the noise becomes (for "size": how many times as large)' },
      high: { show: { write: ['size', 'number'] }, v: 1, min: -10, max: 10, help: 'what 1 of the noise becomes' },
      colour: { show: { write: ['colour'] }, v: [1.0, 0.55, 0.25], help: 'the colour a point goes to where the noise is 1' },
      ...spaceKnobs({ scale: 'scale', speed: 'speed', layers: 'layers', warp: 'warp', stretch: 'stretch', angle: 'angle', evolve: 'evolve', seed: 'seed' },
        (kinds) => ({ type: kinds })),
      size: { when: { type: ['random'] }, show: { write: ['place'] }, port: true, v: 0, min: 0, max: 1, help: 'for "random": how much the size of the points varies as well; 1 is from nothing to twice as large' },
      pace: { when: { type: ['lines'] }, v: 0.5, min: 0, max: 10, soft: [0, 3], help: 'for "lines": how many lines a point walks per second; every point turns at a moment of its own' },
      snap: { when: { type: ['lines'] }, v: 'off', choice: ['off', '4 ways', '8 ways'], help: 'for "lines": "off" goes straight to the next place, "4 ways" only across and up or down (first one, then the other), "8 ways" also at 45 degrees' },
      readat: { show: { type: ['noise', ...SPACE_KINDS] }, v: 'place', choice: ['place', 'home'], help: 'where a point reads the noise: where it is now, or at its home (where it was made or born), so the noise does not slide under a point that moves' },
    },
    names: (get) => (get('write') === 'number' ? [get('name')] : []),
    reads: (get) => [...(get('write') === 'place' && get('along') === 'normal' ? ['nrm'] : []), ...(get('readat') === 'home' ? ['home'] : [])],
    out: { out: (c) => {
      const plain = c.choice('type') === 'noise', write = c.choice('write'), along = c.choice('along');
      const at = c.choice('readat') === 'home' ? 'q.home' : 'q.pos';
      let head;
      if (c.choice('type') === 'lines') {
        // A walk from one place by chance to the next (in parts of "amount", around where the point was made), eased at
        // each end; snapped, a line goes first along one way and then along the other. Only of the time: the same step
        // gives the same place.
        const snap = c.choice('snap'), turn = { '4 ways': '  let m: vec2f = vec2f(b.x, a.y);\n', '8 ways': '  let e: vec2f = b - a;\n  let m: vec2f = a + sign(e) * min(abs(e.x), abs(e.y));\n' }[snap];
        const ease = (x) => `smoothstep(0.0, 1.0, ${x})`;
        head = `  let t: f32 = max(U.time * ${c.u('pace')}, 0.0) + rnd(i, 11u, 5u);
  let leg: u32 = u32(floor(t));
  let s: f32 = fract(t);
  let a: vec2f = vec2f(rnd(i, leg * 2u + 1u, 91u), rnd(i, leg * 2u + 2u, 91u)) * 2.0 - 1.0;
  let b: vec2f = vec2f(rnd(i, leg * 2u + 3u, 91u), rnd(i, leg * 2u + 4u, 91u)) * 2.0 - 1.0;
${turn ? `${turn}  let w: vec2f = select(mix(m, b, ${ease('s * 2.0 - 1.0')}), mix(a, m, ${ease('s * 2.0')}), s < 0.5);
` : `  let w: vec2f = mix(a, b, ${ease('s')});
`}  let f: vec3f = vec3f(w, 0.0);
  let v: f32 = 0.5 + 0.5 * w.x;
`;
      } else if (c.choice('type') === 'random') head = `  let v: f32 = rnd(i, u32(max(${c.u('seed')}, 0.0) + 0.5) * 173u, 64u);\n`; // (a place by chance: the engine of fronts.js)
      else if (plain) {
        c.lib('noises');
        // The same sum as the Noise node (noise "value", detail 0.5): a slice of this space is that picture.
        const soft = c.fn('soft', 'f32', () => `  let w: vec3f = (x + vec3f(U.scroll, 0.0)) / max(${c.u('scale')}, 0.01);
  var v: f32 = 0.0;
  var amp: f32 = 1.0;
  var total: f32 = 0.0;
  var freq: f32 = 1.0;
  for (var k: i32 = 0; k < ${+c.choice('layers') || 1}; k++) {
    v = v + amp * qnoise(vec3f(qturn(w.xy * freq, k), U.time * ${c.u('speed')} + f32(k) * 7.3 + w.z * freq));
    total = total + amp;
    amp = amp * 0.5;
    freq = freq * 2.0;
  }
  return v / total;`, ', x: vec3f');
        // A push needs three of them: the same noise far away in its own space. Between -1 and 1.
        const far = (x, y, z) => `${soft}(at.xy, at + vec3f(${x}, ${y}, ${z}) * ${c.u('scale')})`;
        head = write !== 'place' ? `  let v: f32 = ${soft}(at.xy, at);\n`
          : along === 'normal' ? `  let f: vec3f = q.nrm * (${soft}(at.xy, at) * 2.0 - 1.0);\n`
          : `  let f: vec3f = vec3f(${soft}(at.xy, at), ${far('31.7', '11.3', '47.1')}, ${far('-19.1', '53.9', '7.7')}) * 2.0 - 1.0;\n`;
      } else {
        const push = spacePush(c, { kind: 'type', evolve: 'evolve', layers: 'layers', scale: 'scale', speed: 'speed', stretch: 'stretch', angle: 'angle', warp: 'warp', seed: 'seed' });
        head = write !== 'place' ? `  let v: f32 = length(${push}(at.xy, at)) * 0.4;\n`
          : along === 'normal' ? `  let f: vec3f = q.nrm * dot(${push}(at.xy, at), q.nrm);\n` : `  let f: vec3f = ${push}(at.xy, at);\n`;
      }
      return `  var q: Point = ${c.pts('points')}(i);
  let at: vec3f = ${at};
${head}${{
  size: `  q.size = q.size * max(mix(${c.u('low')}, ${c.u('high')}, v), 0.0);\n`,
  colour: `  q.col = mix(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(v, 0.0, 1.0));\n`,
  number: write === 'number' ? `  q.${c.slot(c.choice('name'))} = mix(${c.u('low')}, ${c.u('high')}, v);\n` : '',
}[write] ?? `  q.pos = q.pos + ${along === 'flat' ? 'vec3f(f.xy, 0.0)' : 'f'} * ${farOf(c, 'amount')};\n`}  return q;`;
    } },
    uses: ['dust that drifts in space', 'a thin line made into a rough band'],
  },
  pointsmooth: {
    version: 2, // 1: a closed ring went over every row, also the rows that wait behind the last point
    counts: 'points',
    group: 'Points', title: 'Point Smooth', also: ['Attribute Blur', 'Blur points', 'Relax', 'Smooth', 'Average'],
    help: 'Evens points out over their neighbours, like a blur for points: the place, the size or the colour of a point becomes the average of the points before and after it. ' +
      'Neighbours are the rows next to it, so this works on points that have an order (a line, a circle, a spiral, the rows of a grid). Points on Edge and Scatter have no order: their rows lie all over the canvas, and smoothing them pulls them together instead. ' +
      'Every point reads all its neighbours, so a wide smooth costs that many times the nodes before it.',
    in: [{ name: 'points', type: 'points', help: 'the points to smooth' }],
    types: { out: 'points' },
    params: {
      what: { v: 'place', choice: ['place', 'size', 'colour', 'all'], help: 'what is smoothed' },
      width: { v: '4', choice: ['1', '2', '4', '8', '16'], help: 'how many neighbours to each side count' },
      amount: { v: 1, min: 0, max: 1, help: '0 leaves the points, 1 is the full average' },
      ends: { v: 'open', choice: ['open', 'closed'], help: '"closed" for a ring: the last point that is there is next to the first; rows that wait behind it (the spare rows of a Points Begin) are no part of the ring' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
      // "all": the ring went over every row, also the rows that wait behind the points (version 1; migrate() gives it that)
      rows: { hidden: true, late: true, port: false, v: 'in use', choice: ['in use', 'all'] },
    },
    out: { out: (c) => {
      const r = +c.choice('width') || 4, what = c.choice('what'), has = (k) => what === k || what === 'all';
      const inUse = c.choice('ends') === 'closed' && c.choice('rows') !== 'all';
      return `  var q: Point = ${c.pts('points')}(i);
  let n: i32 = max(i32(${c.u('n')} + 0.5), 1);
${inUse ? `  // The ring is the rows that hold a point: the last one of them is next to the first, and the rows that wait behind
  // it (spare rows) are left out. They lie behind the points, so halving finds the last one.
  var lo: i32 = 0;
  var hi: i32 = n - 1;
  for (var t: i32 = 0; t < 24; t++) {
    if (lo >= hi) { break; }
    let mid: i32 = (lo + hi + 1) / 2;
    let w: Point = ${c.pts('points')}(u32(mid));
    if (w.size > 0.0 && w.life >= 0.0) { lo = mid; } else { hi = mid - 1; }
  }
  let m: i32 = lo + 1;
` : ''}  var pos: vec3f = vec3f(0.0);
  var size: f32 = 0.0;
  var col: vec4f = vec4f(0.0);
  var sum: f32 = 0.0;
  for (var k: i32 = -${r}; k <= ${r}; k++) {
    let j: i32 = ${inUse ? '(i32(i) + k + m * 64) % m' : c.choice('ends') === 'closed' ? '(i32(i) + k + n * 64) % n' : 'clamp(i32(i) + k, 0, n - 1)'};
    let o: Point = ${c.pts('points')}(u32(j));
    let g: f32 = select(0.0, 1.0 - abs(f32(k)) / ${r + 1}.0, o.size > 0.0); // nearer rows count more; a point that is left out does not count
    pos = pos + o.pos * g;
    size = size + o.size * g;
    col = col + o.col * g;
    sum = sum + g;
  }
  if (sum > 0.0 && q.size > 0.0) {
    let t: f32 = ${c.u('amount')};
${has('place') ? '    q.pos = mix(q.pos, pos / sum, t);\n' : ''}${has('size') ? '    q.size = mix(q.size, size / sum, t);\n' : ''}${has('colour') ? '    q.col = mix(q.col, col / sum, t);\n' : ''}  }
  return q;`;
    } },
    uses: ['a trembling hand in front of a camera made calm', 'a jagged route made round'],
  },
  camera: {
    hidden: true, // older graphs keep it; new ones use the Camera that stands apart from the points (cameraview)
    group: 'Points', title: 'Camera in the flow', also: ['3D', 'Orbit', 'Perspective', 'View', 'Fly', 'First person'], gizmo: { kind: 'camera' },
    help: 'Looks at points from another side. "orbit" turns around the middle of the canvas; "free" is a camera you sit in: it stands at a place of its own and looks where you turn it (drag the handles on the canvas, or fly with the arrow keys). What is nearer is larger. Without a Camera you look straight from the front, and depth (z) does not show.',
    in: [{ name: 'points', type: 'points', help: 'the points to look at' }],
    types: { out: 'points' },
    params: {
      mode: { v: 'orbit', choice: ['orbit', 'free'], help: '"orbit" turns around the middle of the canvas, "free" stands at its own place and looks around from there' },
      turn: { v: 30, min: -180, max: 180, help: 'around the upright axis, in degrees (wire a Time into it to keep turning); with "free": looking to the right' },
      tilt: { v: 20, min: -90, max: 90, help: 'looking from below (above 0) or from above (under 0), in degrees' },
      roll: { v: 0, min: -180, max: 180, help: 'turning the picture itself, in degrees' },
      distance: { v: 200, min: 20, max: 2000, help: 'how far away the camera stands, in % of the canvas height: near gives strong perspective' },
      zoom: { v: 1, min: 0.05, max: 10, help: 'larger or smaller, without changing the perspective' },
      fog: { v: 0.5, min: 0, max: 1, help: 'how much points that are far away fade' },
      projection: { v: 'perspective', choice: ['perspective', 'flat'], help: '"flat" has no vanishing point: far is as large as near (for "orbit")' },
      right: { show: { mode: ['free'] }, tab: 'Free', v: 0, min: -1000, max: 1000, help: 'for "free": where the camera stands, to the right of the middle, in % of the canvas height', soft: [-200, 200] },
      up: { show: { mode: ['free'] }, tab: 'Free', v: 0, min: -1000, max: 1000, help: 'for "free": how high the camera stands above the middle', soft: [-200, 200] },
      back: { show: { mode: ['free'] }, tab: 'Free', v: 200, min: -1000, max: 1000, help: 'for "free": how far the camera stands in front of the canvas (towards you)' },
      lens: { show: { mode: ['free'] }, tab: 'Free', v: 200, min: 20, max: 1000, help: 'for "free": a long lens (high) flattens, a short lens (low) is a wide angle' },
      ortho: { label: 'flat', show: { mode: ['free'] }, tab: 'Free', late: true, port: false, v: 'off', choice: ['off', 'on'], help: 'for "free": no vanishing point, far is as large as near (a flat view from the front, the top or the side); "zoom" says how large. The view camera of the studio uses it' },
      carries: { hidden: true, late: true, port: false, v: 'points', choice: ['points', 'letters'] }, // "letters": for a Render Type whose letters lie in their plane (camerarig.js)
    },
    out: { out: (c) => (c.choice('mode') === 'free' ? `  var q: Point = ${c.pts('points')}(i);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  let unit: f32 = 0.01 * U.grid.y;
  var v: vec3f = q.pos - mid - vec3f(${c.u('right')}, -(${c.u('up')}), ${c.u('back')}) * unit;
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  v = vec3f(v.x * cos(ay) + v.z * sin(ay), v.y, v.z * cos(ay) - v.x * sin(ay));
  v = vec3f(v.x, v.y * cos(ax) - v.z * sin(ax), v.y * sin(ax) + v.z * cos(ax));
  v = vec3f(v.x * cos(az) - v.y * sin(az), v.x * sin(az) + v.y * cos(az), v.z);
  // The speed turns along, so a streak (Render Points, "stretch") points the way the point moves on screen.
  var m: vec3f = q.vel;
  m = vec3f(m.x * cos(ay) + m.z * sin(ay), m.y, m.z * cos(ay) - m.x * sin(ay));
  m = vec3f(m.x, m.y * cos(ax) - m.z * sin(ax), m.y * sin(ax) + m.z * cos(ax));
  m = vec3f(m.x * cos(az) - m.y * sin(az), m.x * sin(az) + m.y * cos(az), m.z);
${carried(c)}  let d: f32 = max(${c.u('lens')}, 1.0) * unit;
  let w: f32 = -v.z; // how far in front of the camera
${c.choice('ortho') === 'on' ? `  let s: f32 = ${c.u('zoom')};
` : `  var s: f32 = 0.0;
  if (w > d * 0.02) { s = ${c.u('zoom')} * d / w; }
`}  q.pos = vec3f(mid.xy + v.xy * s, d - w);
  q.size = q.size * s;${splatTurn(c, c.choice('ortho') === 'on' ? 'vec3f(0.0, 0.0, -1.0)' : 'v')}
  q.vel = vec3f(m.xy * s, m.z);
  q.col = q.col * mix(1.0, clamp(1.5 - w / d, 0.0, 1.0), clamp(${c.u('fog')}, 0.0, 1.0));
  return q;` : `  var q: Point = ${c.pts('points')}(i);
  let mid: vec3f = vec3f(U.grid * 0.5, 0.0);
  var v: vec3f = q.pos - mid${pivoted(c) ? ` - ${PIVOT(c)} * 0.01 * U.grid.y` : ''};
  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let az: f32 = radians(${c.u('roll')});
  v = vec3f(v.x * cos(ay) + v.z * sin(ay), v.y, v.z * cos(ay) - v.x * sin(ay));
  v = vec3f(v.x, v.y * cos(ax) - v.z * sin(ax), v.y * sin(ax) + v.z * cos(ax));
  v = vec3f(v.x * cos(az) - v.y * sin(az), v.x * sin(az) + v.y * cos(az), v.z);
  // The speed turns along, so a streak (Render Points, "stretch") points the way the point moves on screen.
  var m: vec3f = q.vel;
  m = vec3f(m.x * cos(ay) + m.z * sin(ay), m.y, m.z * cos(ay) - m.x * sin(ay));
  m = vec3f(m.x, m.y * cos(ax) - m.z * sin(ax), m.y * sin(ax) + m.z * cos(ax));
  m = vec3f(m.x * cos(az) - m.y * sin(az), m.x * sin(az) + m.y * cos(az), m.z);
${carried(c)}  let d: f32 = max(${c.u('distance')}, 1.0) * 0.01 * U.grid.y;
  var s: f32 = ${c.u('zoom')};
${c.choice('projection') === 'flat' ? '' : `  let w: f32 = d - v.z;
  if (w < d * 0.05) { s = 0.0; } else { s = s * d / w; }
`}  q.pos = vec3f(mid.xy + v.xy * s, v.z);
  q.size = q.size * s;${splatTurn(c, c.choice('projection') === 'flat' ? 'vec3f(0.0, 0.0, -1.0)' : 'v - vec3f(0.0, 0.0, d)')}
  q.vel = vec3f(m.xy * s, m.z);
  q.col = q.col * mix(1.0, clamp(0.5 + v.z / d, 0.0, 1.0), clamp(${c.u('fog')}, 0.0, 1.0));
  return q;`) },
    parts: cameraParts, // the camera itself, for what works with a depth (shade.js, camerarig.js)
  },
  pointsbegin: {
    version: 2, // 1: on "rate", of its own, a birth looked 32 rows on for a point with a size and was then born on a row without one (types.js gives an old one pick: any)
    begin: true, pair: 'pointsend',
    group: 'Points', title: 'Points Begin', also: ['Particles', 'Simulation', 'Emit', 'Birth', 'Block', 'Memory', 'POP', 'Particular', 'Trapcode', 'Niagara'],
    help: 'The start of a block for points: points that remember where they are. It gives every point as its Points End left it one step ago, so the nodes between the two (Point Force, Point Flow, Point Collide) change points that keep moving. ' +
      'A point is born from "source" (a Point Pattern, a Scatter, Points on Edge): on the first step, and again when its life is over. ' +
      'With "birth" on "rate" points come one after another, so many per second, and a point whose life is over waits for its turn. "mask" says where points may be born; "colour" gives a point the colour of a picture at the place where it is born, and it keeps that colour. Without its Points End it only passes the source on, and the node says so.',
    in: [{ name: 'source', type: 'points', help: 'where points are born, and what they look like then' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'where points may be born, read at the place of birth: 1 always, 0 never, in between a chance. Wire a Button or a Value into it to open and close the source' },
      { name: 'colour', type: 'color', help: 'a picture that colours each point at its birth, times the colour of the source; the point carries that colour along' }],
    types: { out: 'points' },
    params: {
      number: { v: 'of its own', fixed: true, choice: ['of its own', 'as source'], help: 'how many points the block holds: "of its own" is the slider "count", and the points of the source are shared out over them. "as source" is one for every point of the source: each keeps its own place in the row, also when it is born again, and there are more or fewer when the source changes (the letters of a Text)' },
      spare: { when: { number: ['as source'] }, show: { number: ['as source'] }, late: true, wakes: true, port: false, v: 0, min: 0, max: 1048576, soft: [0, 20000], step: 1, help: 'for "as source": rows kept free behind the points of the source, for a node that adds points while the block runs (Point Insert). They wait until such a node fills them' },
      count: { show: { number: ['of its own'] }, v: 4000, min: 1, max: 1048576, soft: [1, 65536], step: 1, port: false, help: 'how many points the block holds (at most as many as "points" has room for)' },
      points: { v: '65536', choice: [...Object.keys(BLOCK_POINTS), 'by target'], help: 'how many points there is room for in the block. More costs memory and time also when "count" is lower, and less room makes every step cheaper: 1024 or 4096 for a few hundred or a few thousand points; about a million is for a computer with a good graphics card. "by target" takes about a million on Desktop and Render and 65536 on Web, where "count" is then a twelfth (a Point Pattern can do the same with its "budget"). Changing it starts the block again' },
      birth: { tab: 'Birth', v: 'all', choice: ['all', 'rate'], help: '"all" keeps every point in use: born again as soon as its life is over. "rate" makes so many points per second, evenly one after another' },
      // "with a size": on "rate", a birth takes only a point of the source that is there (a size above 0), chosen by chance among
      // them, and waits for its next turn when it finds none. "any" is version 1: after 32 rows it was born where it was.
      pick: { when: { birth: ['rate'] }, hidden: true, late: true, port: false, v: 'with a size', choice: ['with a size', 'any'] },
      rate: { tab: 'Birth', when: { birth: ['rate'] }, late: true, port: false, v: 1000, min: 0, max: 200000, soft: [0, 10000], help: 'for "rate": points per second. No more than "count" divided by "life" can come, so more points at once need a higher count. A mask makes it less' },
      turn: { when: { birth: ['rate'] }, late: true, v: 0, hidden: true }, // the rows whose turn it is in this step, filled in by the runtime:
      part: { when: { birth: ['rate'] }, late: true, v: 0, hidden: true }, // "many" of them, after row "turn" and this part of one
      many: { when: { birth: ['rate'] }, late: true, v: 0, hidden: true },
      life: { tab: 'Birth', v: 4, min: 0, max: 60, help: 'seconds a point lives before it is born again; 0 lives for ever' },
      variation: { tab: 'Birth', v: 0.5, min: 0, max: 1, help: 'how much shorter some points live: 0 gives all the same life' },
      stagger: { show: { birth: ['all'] }, tab: 'Birth', v: 1, min: 0, max: 1, help: 'how spread out the first births are: 0 starts all points at once, 1 spreads them over one life' },
      speed: { tab: 'Birth', v: 0, min: 0, max: 2000, px: true, help: 'how fast a point leaves, in pixels per second', soft: [0, 400] },
      leave: { tab: 'Birth', v: 'direction', choice: ['direction', 'normal'], help: 'which way a point leaves: "direction" the way below, "normal" the way the point of the source faces (out of an edge or a sphere; a Point Normal makes one)' },
      spread: { tab: 'Birth', when: { leave: ['normal'] }, late: true, v: 0, min: 0, max: 180, help: 'for "normal": how far the ways spread around it, in degrees: 0 is straight along it, 180 is any way' },
      direction: { show: { leave: ['direction'] }, tab: 'Birth', v: -90, min: -180, max: 180, help: 'which way it leaves, in degrees: 0 is to the right, -90 is up' },
      cone: { show: { leave: ['direction'] }, tab: 'Birth', v: 360, min: 0, max: 360, help: 'how wide the directions spread, in degrees: 360 is all around' },
      seed: { tab: 'Birth', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other chances' },
    },
    room: (get) => +get('points') || 1048576,
    // (on "as source" with "spare" rows: the source and those rows behind it)
    count: (get, into) => Math.min(+get('points') || 1048576, spared(get) ? into('source') + spared(get) : Math.max(1, Math.round(get('count')))),
    follows: (get) => get('number') === 'as source' && !spared(get),
    names: () => [{ name: 'lives', slot: 'b' }],
    out: { out: (c) => {
      const end = c.block(), src = c.pts('source'), same = c.choice('number') === 'as source';
      const row = (more = '') => (same ? 'i' : `(i + u32(gen) * 7919u${more}) % ${c.many('source')}`);
      // As the source: a row that has no point there (yet) waits for one.
      // (the points of a Cells to Points say how long)
      const patient = same && (() => { try { return c.slotIn('reach') === 'd'; } catch { return false; } })();
      // (a spare row behind the source has no point of the source: it waits until a node in the block fills it)
      const spare = same && spared(c.choice) ? `    if (i >= ${c.many('source')}) { q.size = 0.0; }\n` : '';
      const there = (gen) => (same ? `${spare}    if (q.size <= 0.0) { return mkPoint(vec3f(0.0), ${patient ? 'min(q.age, 0.0)' : '0.0'}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, ${gen}); }\n` : '');
      if (!end) return `  return ${src}(i);`;
      const { rate, masked, kills, waits } = end.born, dying = kills.length > 0;
      // What a point is like at its birth: the same lines for every way of being born.
      const look = c.wired('colour') ? `    q.col = q.col * ${c.in('colour', 'q.pos.xy')};\n` : '';
      const leave = c.choice('leave') === 'normal' ? `    // Along the normal of the source, turned a chance away from it.
    let any: vec3f = normalize(vec3f(rnd(i, s, 53u), rnd(i, s, 56u), rnd(i, s, 57u)) * 2.0 - vec3f(0.9999));
    let way: vec3f = mix(normalize(q.nrm + vec3f(0.0, 0.0, 0.0000001)), any, clamp(${c.u('spread')} / 180.0, 0.0, 1.0));
    q.vel = q.vel + normalize(way + vec3f(0.0, 0.0, 0.0000001)) * ${c.u('speed')} * U.cell * (0.6 + 0.4 * rnd(i, s, 54u));
` : `    let ang: f32 = radians(${c.u('direction')} + (rnd(i, s, 53u) - 0.5) * ${c.u('cone')});
    q.vel = q.vel + vec3f(cos(ang), sin(ang), 0.0) * ${c.u('speed')} * U.cell * (0.6 + 0.4 * rnd(i, s, 54u));
`;
      // Life below 0 is a point that is not there: -1 waits until its age is back at 0, -2 is gone for good.
      // "b" counts its lives; a half or a quarter more says a Point Kill chose it (then it comes back, or is gone).
      if (waits) return `  var q: Point = ${end.rows()}(i);
  let life: f32 = ${c.u('life')};
  let s0: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 977u;
  let span: f32 = U.dt * ${end.u('timescale')}; // the whole step, all substeps together
  if (${end.u('fresh')} > 0.5) {
    q = mkPoint(vec3f(0.0), ${rate ? '0.0' : `-rnd(i, s0, 52u) * life * ${c.u('stagger')}`}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, -1.0);
  }
  if (q.life < -1.5) { return q; }
${dying ? `  let mark: f32 = q.b - floor(q.b);
  if (mark > 0.1 && q.life > 0.0) {
    // Chosen to die: what is left of its size goes down to nothing over the time it has left.
    let left: f32 = max(q.life - q.age, 0.0);
    q.size = q.size * left / max(left + ${c.dt}, 0.000001);
    if (mark < 0.4 && q.age >= q.life) { return mkPoint(vec3f(0.0), -1.0, vec3f(0.0), -2.0, vec4f(0.0), 0.0, 0.0, 0.0, floor(q.b)); }
  }
` : ''}  let over: bool = q.life > 0.0 && q.age >= q.life;
  let idle: bool = q.life < 0.0 && q.age >= 0.0;
${rate ? `  // Whose turn it is: the rows come round one after another, "many" of them in this step.
  let rows: u32 = u32(clamp(floor(${shared(c, 'count')} + 0.5), 1.0, ${c.choice('points')}.0));
  let wait: f32 = f32((i + 2u * rows - u32(${c.u('turn')} + 0.5) - 1u) % rows) + 1.0 - ${c.u('part')};
  let ends: bool = q.life > 0.0 && q.age >= span && q.age + span >= q.life;
  let born: bool = i < rows && wait <= ${c.u('many')} && (idle || ends);
  if (over && !born) { return mkPoint(vec3f(0.0), -span, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, floor(q.b)); }
` : `  let born: bool = over || idle;
`}  if (born) {
    let gen: f32 = floor(q.b) + 1.0;
    let s: u32 = s0 + u32(gen);
    q = ${src}(${row()});
${there('gen - 1.0')}${rate && !same ? `    // A source may have rows without a point (Points on Edge that found no edge): look further for one that has.
    for (var t: u32 = 1u; t < ${c.choice('pick') === 'any' ? 32 : 64}u; t++) {
      if (q.size > 0.0) { break; }
      q = ${src}(${c.choice('pick') === 'any' ? row(' + t * 3571u') : `u32(rnd(i, s + t * 131u, 58u) * f32(${c.many('source')})) % ${c.many('source')}`});
    }
${c.choice('pick') === 'any' ? '' : `    // None of them had a size: this turn is lost, as under a mask.
    if (q.size <= 0.0) { return mkPoint(vec3f(0.0), -span, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, gen); }
`}` : ''}${masked ? `    if (${c.in('mask', 'q.pos.xy')}.x <= rnd(i, s, 55u)) {
      // Not here: ${rate ? 'this turn is lost' : 'it stays away for as long as it would have lived'}.
      return mkPoint(vec3f(0.0), ${rate ? '-span' : `-select(life * (1.0 - ${c.u('variation')} * rnd(i, s, 51u)), 1.0, life <= 0.0)`}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, gen);
    }
` : ''}${look}${leave}    q.life = life * (1.0 - ${c.u('variation')} * rnd(i, s, 51u));
    q.age = 0.0;
    q.b = gen;
    q.home = q.pos;
${rate ? `    // Born part of the way through this step: when the step is over it has moved on for the rest of it.
    q.age = -span * wait / max(${c.u('many')}, 0.000001);
    q.pos = q.pos + q.vel / U.cell * q.age;
` : ''}  }
  return q;`;
      return `  var q: Point = ${end.rows()}(i);
  let life: f32 = ${c.u('life')};
  let s0: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5) * 977u;
  if (${end.u('fresh')} > 0.5) {
    // The first step: nothing is born yet. A life below 0 says "waiting", and the age counts up to 0.
    q = mkPoint(vec3f(0.0), -rnd(i, s0, 52u) * life * ${c.u('stagger')}, vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, -1.0);
  }
  if ((q.life < 0.0 && q.age >= 0.0) || (life > 0.0 && q.life > 0.0 && q.age >= q.life)) {
    // Born (again): the row of the source moves on with every life, so a point does not always start at the same place.
    let gen: f32 = q.b + 1.0;
    let s: u32 = s0 + u32(gen);
    q = ${src}(${row()});
${there('-1.0')}${look}${leave}    q.life = life * (1.0 - ${c.u('variation')} * rnd(i, s, 51u));
    q.age = 0.0;
    q.b = gen;
    q.home = q.pos;
  }
  return q;`;
    } },
    uses: ['a fountain of sparks', 'letters that remember where they were pushed'],
  },
  pointsend: {
    end: true, pair: 'pointsbegin',
    group: 'Points', title: 'Points End', also: ['Particles', 'Simulation', 'Step', 'Block', 'Memory'],
    help: 'The end of a block for points. It moves every point along its speed, makes it older, and keeps the result; its Points Begin gives that back on the next step. ' +
      'Its output is the points as they are now: wire it into Render Points. "substeps" runs the block more often per frame, in smaller steps.',
    in: [{ name: 'points', type: 'points', help: 'the points after everything in the block' }],
    types: { out: 'points' },
    params: {
      substeps: { v: 1, min: 1, max: 8, step: 1, port: false, help: 'how often the block runs in one frame of 1/60 s: more is steadier for fast points and collisions, and costs as much more' },
      timescale: { v: 1, min: 0, max: 4, port: false, help: 'how fast time runs in the block: 0 stands still, 0.5 is slow motion. Read once a step from the slider, so it takes no wire; keys on it do move it' },
      drag: { v: 0.5, min: 0, max: 20, help: 'how fast a point loses its speed: 0 never' },
      fade: { v: 0.15, min: 0, max: 0.5, help: 'the part of its life in which a point grows at birth and shrinks before it dies' },
      fresh: { v: 1, hidden: true }, // 1 on the first step of the block, filled in by the runtime
    },
    pool: {
      // Speeds are in CSS pixels per second, places in cells of the canvas grid.
      step: (c) => `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
${c.born.waits ? `  if (q.life < -1.5) { return q; } // gone
  if (q.life < 0.0) { return mkPoint(vec3f(0.0), min(q.age + dt, 0.0), vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, q.b); }`
  : '  if (q.life < 0.0) { return mkPoint(vec3f(0.0), min(q.age + dt, 0.0), vec3f(0.0), -1.0, vec4f(0.0), 0.0, 0.0, 0.0, -1.0); }'} // waiting to be born
  q.vel = q.vel * exp(-${c.u('drag')} * dt);
  q.pos = q.pos + q.vel / U.cell * dt;
  q.age = q.age + dt;
  return q;`,
    },
    out: { out: (c) => `  var q: Point = ${c.grid}At(i);
  if (q.life < 0.0) { q.size = 0.0; }
  let f: f32 = ${c.u('fade')};
  if (q.life > 0.0 && f > 0.0${c.born.kills.length ? ' && q.b - floor(q.b) < 0.1' : ''}) {
    let t: f32 = clamp(q.age / q.life, 0.0, 1.0);
    q.size = q.size * smoothstep(0.0, f, t) * (1.0 - smoothstep(1.0 - f, 1.0, t));
  }
  return q;` },
    uses: ['a swarm that keeps moving', 'letters that spring back'],
  },
  pointforce: {
    group: 'Points', title: 'Point Force', also: ['Swarm', 'Flock', 'Starlings', 'Murmuration', 'Shape attractor', 'Gravity', 'Wind', 'Push', 'Accelerate', 'Attract', 'Curl', 'Curl noise', 'Turbulence', 'Vortex', 'Warped curl', 'Spin', 'Orbit', 'Swirl', 'Whirlpool', 'Magnet', 'Repel', 'Explode', 'Burst', 'Explosion', 'Blast', 'Shockwave', 'Pull', 'Drag force', 'POP Force'],
    help: 'Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point ("force"), a pull towards a place (negative pushes away: a burst) and a spin around that place (an orbit, a whirlpool). ' +
      'The section Noise adds a noise in space, read at the place of each point (x, y and z), so points swirl without a picture wired in. It changes their speed, not their place. ' +
      'With a shape wired into "volume" it pulls points to that shape in space (section Volume): a swarm around a logo, sparks that cling to a letter. ' +
      'One Point Force does all of these at once. A second one is only needed for another "mask", a second picture in "force", or a second place to pull to.',
    in: [
      { name: 'points', type: 'points', help: 'the points to push' },
      { name: 'force', type: 'vector', label: 'direction', help: 'a direction (x, y) per place, for example the "flow" of a Noise; scaled by "strength"' },
      WEIGHT_MASK,
      { name: 'volume', type: 'volume', help: 'a shape in space that pulls the points to it: a Shape 3D, an Extrude, a Mesh In, a Volume Combine. See the section Volume' },
    ],
    types: { out: 'points' },
    params: {
      x: { v: 0, min: -2000, max: 2000, help: 'steady push to the right, in pixels per second, each second', soft: [-400, 400] },
      y: { v: 300, min: -2000, max: 2000, help: 'steady push downwards (gravity), in pixels per second, each second', soft: [-400, 400] },
      unit: unitPct('"x", "y", "z", "strength", "pull", "spin", "push" and "attract"'),
      z: { v: 0, min: -2000, max: 2000, help: 'steady push towards you (depth, for a Camera)', soft: [-400, 400] },
      strength: { v: 200, min: 0, max: 4000, perPixel: 'q.pos.xy', help: 'for "force": how hard a direction of length 1 pushes. A field wired into it is read at the place of every point: a Falloff pushes only near it' },
      most: { wakes: true, late: true, v: 0, min: 0, max: 100000, soft: [0, 5000], help: 'for "force": it never pushes harder than this, so a fast mouse gives no blow; 0 is no limit' },
      pull: { tab: 'Pull', v: 0, min: -4000, max: 4000, help: 'how hard points are pulled towards the place below; negative pushes them away', soft: [-500, 500] },
      px: { tab: 'Pull', v: 50, min: 0, max: 100, help: 'the place, in % of the canvas width' },
      py: { tab: 'Pull', v: 50, min: 0, max: 100, help: 'the place, in % of the canvas height' },
      spin: { tab: 'Pull', wakes: true, late: true, v: 0, min: -4000, max: 4000, soft: [-1000, 1000], help: 'how hard points are turned around the place above, across the way to it: positive turns clockwise as you see it, negative the other way. With some "pull" as well they orbit it, with drag on the Points End they settle into a whirlpool; a Falloff in "mask" keeps it near the place' },
      pz: { tab: 'Pull', wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'the place, towards you, in % of the canvas height. Until this is set or wired the pull works across the canvas only and leaves the depth of a point alone' },
      reach: { tab: 'Pull', wakes: true, late: true, v: 10, min: 0.1, max: 1000, soft: [1, 100], help: 'how far this force works towards you and away from you, in % of the canvas height, around the depth of the place above. A mask is flat and counts at every depth; with this a floor can throw what lies on it and leave what is in the air alone. Until this is set or wired it works at every depth' },
      noise: { tab: 'Noise', v: 'off', choice: ['off', ...SPACE_KINDS], help: '"curl" swirls and keeps the points spread, "turbulent" draws them together into strands, "vortex" is separate eddies with calm between them, "warped curl" is folded streams and long threads' },
      push: { tab: 'Noise', show: { noise: SPACE_KINDS }, late: true, v: 200, min: 0, max: 8000, soft: [0, 1000], help: 'how hard the noise pushes, in pixels per second, each second; with more "drag" on the Points End the points follow it more closely' },
      ...spaceKnobs({ scale: 'nscale', speed: 'nspeed', layers: 'nlayers', warp: 'nwarp', stretch: 'nstretch', angle: 'nangle', evolve: 'nevolve', seed: 'nseed' },
        (kinds) => ({ noise: kinds }), 'Noise'),
      attract: { tab: 'Volume', wired: 'volume', late: true, v: 800, min: -8000, max: 8000, soft: [-3000, 3000], help: 'for "volume": how hard points are pulled to the shape, in pixels per second, each second; negative pushes them away from it' },
      aim: { tab: 'Volume', wired: 'volume', late: true, v: 'surface', choice: ['surface', 'inside'], help: 'for "volume": "surface" pulls points onto the skin of the shape, from outside and from inside, so they gather on it; "inside" pulls only the points outside it in and leaves those inside free, so they fill it' },
      range: { tab: 'Volume', wired: 'volume', wakes: true, late: true, v: 0, min: 0, max: 4000, soft: [0, 600], px: true, help: 'for "volume": from this far away the pull fades out, in pixels, so only what comes near is caught; 0 pulls from everywhere' },
      hold: { tab: 'Volume', wired: 'volume', wakes: true, late: true, v: 0, min: 0, max: 60, soft: [0, 20], help: 'for "volume": near the shape it takes away the speed towards it and away from it, so points stop swinging through it and drift over it instead (with a Noise or "spin" they swarm); 0 lets them swing' },
      drag: { tab: 'Volume', wired: 'volume', wakes: true, late: true, v: 0, min: 0, max: 60, soft: [0, 20], help: 'for "volume": near a shape that moves by itself (a Model bent by its pins, a Transform with keys or a wire) points take on its speed there, so a figure that walks through a swarm drags it along and leaves a wake. How fast they take it on, each second; it fades over about 3% of the canvas height outside the shape. 0 does not' },
      as: { tab: 'Wind', v: 'push', choice: ['push', 'wind'], help: '"push" moves every point as hard. "wind" makes the pushes above the speed of the air, in pixels per second, and only presses on what stands across it: the side of a Hold Together on "sheet", or the way a point faces. Give the weight (gravity) a Point Force of its own then' },
      catch: { tab: 'Wind', when: { as: ['wind'] }, port: true, late: true, v: 6, min: 0, max: 60, soft: [0, 20], help: 'for "wind": how well it catches the wind: a sail 10, a net 1. It also slows down what falls flat, as a leaf' },
      ...WEIGHT,
      fieldat: FIELD_AT,
    },
    fresh: { fieldat: 'each' },
    reads: (get, wired, speaks) => [...readsMask(get, wired, speaks), ...(get('as') === 'wind' ? ['nrm'] : [])],
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
  var acc: vec3f = vec3f(${sized(c, 'x')}, ${sized(c, 'y')}, ${sized(c, 'z')});
${c.wired('force') ? c.has('most') ? `  let blow: vec2f = ${c.in('force', 'q.pos.xy')}.xy * ${sized(c, 'strength')};
  let much: f32 = length(blow) / max(${c.u('most')}, 0.001);
  acc = acc + vec3f(blow / sqrt(1.0 + much * much * step(0.0005, ${c.u('most')})), 0.0);
` : `  acc = acc + vec3f(${c.in('force', 'q.pos.xy')}.xy * ${sized(c, 'strength')}, 0.0);
` : ''}${c.has('pz') ? `  let to: vec3f = vec3f(vec2f(${c.u('px')}, ${c.u('py')}) * 0.01 * U.grid, ${c.u('pz')} * 0.01 * U.grid.y) - q.pos;
  acc = acc + to / max(length(to), 1.0) * ${sized(c, 'pull')};
` : `  let to: vec2f = vec2f(${c.u('px')}, ${c.u('py')}) * 0.01 * U.grid - q.pos.xy;
  acc = acc + vec3f(to / max(length(to), 1.0) * ${sized(c, 'pull')}, 0.0);
`}${c.has('spin') ? `  acc = acc + vec3f(vec2f(to.y, -to.x) / max(length(to.xy), 1.0) * ${sized(c, 'spin')}, 0.0); // across the way to the place: around it
` : ''}${c.choice('noise') !== 'off' ? `  acc = acc + ${spacePush(c, { kind: 'noise', evolve: 'nevolve', layers: 'nlayers', scale: 'nscale', speed: 'nspeed', stretch: 'nstretch', angle: 'nangle', warp: 'nwarp', seed: 'nseed' })}(q.pos.xy, q.pos) * ${sized(c, 'push')};
` : ''}${c.wired('volume') ? volumePull(c) : ''}${weighs(c)}${c.has('reach') ? `  let deep: f32 = max(${c.u('reach')}, 0.01) * 0.01 * U.grid.y;
  acc = acc * clamp(2.0 - 2.0 * abs(q.pos.z - ${c.has('pz') ? `${c.u('pz')} * 0.01 * U.grid.y` : '0.0'}) / deep, 0.0, 1.0);
` : ''}${c.wired('volume') && c.has('hold') ? `  // Near the shape the speed across its skin dies away: points drift over it instead of swinging through.
  q.vel = q.vel - ton * dot(q.vel, ton) * (1.0 - exp(-max(${c.u('hold')}, 0.0) * dt)) * exp(-abs(tod) / (0.03 * U.grid.y))${weighed(c) ? ' * w' : ''};
` : ''}${c.wired('volume') && c.has('drag') && c.moving('volume') ? `  // A shape that moves by itself takes the points near it along: they go towards its speed there.
  let tow: vec3f = ${c.vol('volume', 'velocity')}(q.pos).xyz;
  q.vel = q.vel + (tow - q.vel) * (1.0 - exp(-max(${c.u('drag')}, 0.0) * dt)) * exp(-max(tod, 0.0) / (0.03 * U.grid.y))${weighed(c) ? ' * w' : ''};
` : ''}${c.choice('as') === 'wind' ? `  // The air presses across the face, and drags a little along it: that is what makes a flag fly out.
  let face: vec3f = normalize(q.nrm + vec3f(0.0, 0.0, 0.0000001));
  let air: vec3f = acc - q.vel;
  let across: vec3f = face * dot(face, air);
  q.vel = q.vel + (across * (1.0 - exp(-max(${c.u('catch')}, 0.0) * dt)) + (air - across) * (1.0 - exp(-max(${c.u('catch')}, 0.0) * 0.12 * dt))${weighed(c) ? ' * w' : ''});
  return q;` : `  q.vel = q.vel + acc * ${weighed(c) ? '(dt * w)' : 'dt'};
  return q;`}` },
    uses: ['gravity on confetti', 'a swarm of specks that flocks onto a 3D shape, a ring or a ball, and flees the pointer'],
  },
  pointflow: {
    group: 'Points', title: 'Point Flow', also: ['Advect', 'Follow', 'Stream', 'Carry'],
    help: 'Lets points go along with a flow, between Points Begin and Points End: each point reads the direction at its own place and takes over that speed, sooner or later. Wire the "flow" of a Noise into it, or the direction of a Distance.',
    in: [
      { name: 'points', type: 'points', help: 'the points to carry along' },
      { name: 'flow', type: 'vector', label: 'flow', help: 'a direction (x, y) per place; its length is the speed, times "speed"' },
      WEIGHT_MASK,
    ],
    types: { out: 'points' },
    params: {
      speed: { v: 120, min: -2000, max: 2000, help: 'pixels per second for a direction of length 1', soft: [-400, 400] },
      follow: { v: 4, min: 0, max: 60, help: 'how fast a point takes over the flow: low is lazy and overshoots bends, high follows at once' },
      ...WEIGHT,
    },
    reads: readsMask,
    out: { out: (c) => `  var q: Point = ${c.pts('points')}(i);
${c.wired('flow') ? `${weighs(c)}  let want: vec2f = ${c.in('flow', 'q.pos.xy')}.xy * ${c.u('speed')};
  let v: vec2f = mix(want, q.vel.xy, exp(-${c.u('follow')} * ${c.dt}${weighed(c) ? ' * w' : ''}));
  q.vel = vec3f(v, q.vel.z);
` : ''}  return q;` },
    uses: ['dust carried by smoke', 'sand that follows the slope of a relief'],
  },
  pointcollide: {
    group: 'Points', title: 'Point Collide', also: ['Collision', 'Bounce', 'Obstacle', 'Wall', 'Container', 'Wrap', 'Wrap around', 'Torus', 'Impact', 'Hit', 'Stick', 'Floor', 'Screen edges', 'Edges'],
    help: 'Keeps points out of a shape, or inside it, between Points Begin and Points End. It needs a distance: the "distance" of a Shape or of a Distance node (negative inside). A point that gets in is put back on the edge and bounces. ' +
      '"edges" makes the sides of the canvas walls as well (or all four edges), at any format, with or without a distance: a point stays inside by its own size. "wrap" lets a point that leaves at one edge come back at the other. ' +
      '"hits" writes how hard a point last hit something as a number of its own, which fades: a Point Style colours what was hit, a Point Kill with "its number" ends it there.',
    in: [
      { name: 'points', type: 'points', help: 'the points that collide' },
      { name: 'distance', type: 'mono', label: 'distance', help: 'how far each place is from the edge, in pixels, negative inside' },
      WEIGHT_MASK,
      { name: 'volume', type: 'volume', help: 'a volume to collide with in space, in the place of the distance: a Shape 3D, an Extrude, a Points to Volume' },
    ],
    types: { out: 'points' },
    params: {
      keep: { v: 'outside', choice: ['outside', 'inside'], help: '"outside" makes the shape an obstacle, "inside" makes it a container' },
      bounce: { v: 0.5, min: 0, max: 1, help: 'how much speed is left after a bounce: 0 sticks, 1 bounces for ever' },
      slide: { v: 0.9, min: 0, max: 1, help: 'how much speed along the edge is left: 0 stops, 1 slides freely' },
      margin: { v: 0, min: -50, max: 200, px: true, help: 'keeps points this far from the edge, in pixels', soft: [-20, 50] },
      carry: { wired: 'volume', wakes: true, late: true, v: 0, min: 0, max: 1, help: 'for "volume": how much of the speed of a shape that moves by itself (a Model bent by its pins, a Transform with keys or a wire) the points near it take along, each step a part: a hand that sweeps through sand pulls a wake behind it. A shape that moves always pushes what it hits, whatever this says; 0 takes nothing along' },
      reach: { wired: 'volume', wakes: true, late: true, v: 30, min: 0, max: 400, soft: [0, 120], px: true, help: 'for "carry": how far from the surface points are still taken along, in pixels; it fades out to there' },
      edges: { v: 'off', choice: ['off', 'sides', 'all', 'wrap'], help: 'the edges of the canvas as walls, whatever its format: "sides" the left and the right one (a floor or a Shape does the rest), "all" the top and the bottom as well. A point stays inside by its size (at most a quarter of the canvas), plus "margin". "wrap" is no wall: a point that goes out at one edge comes in at the other, so a swarm never piles up at a side (a line drawn through its points then jumps across)' },
      hits: { tab: 'Hits', v: 'off', choice: ['off', 'on'], help: '"on" writes how hard each point last hit the shape or an edge, as a number of its own (see "name"): 1 for a blow of "hard" or more, fading back to 0. Point Style, Ramp, Point Kill ("its number") and Point Value read it' },
      hitname: { tab: 'Hits', when: { hits: ['on'] }, v: 'hit', code: true, line: true, help: 'the name of the number it writes' },
      hard: { tab: 'Hits', when: { hits: ['on'] }, v: 600, min: 1, max: 8000, soft: [50, 3000], px: true, help: 'a blow at this speed or faster counts as 1, in pixels per second' },
      fades: { tab: 'Hits', when: { hits: ['on'] }, v: 0.5, min: 0, max: 10, help: 'how many seconds a hit takes to fade to about a third' },
      ...WEIGHT,
    },
    names: (get) => (get('hits') === 'on' ? [get('hitname')] : []),
    reads: (get, wired, speaks) => [...readsMask(get, wired, speaks), ...(get('hits') === 'on' ? [get('hitname')] : [])],
    out: { out: (c) => {
      if (c.wired('volume')) return collideVolume(c, weighs, weighed(c), hits(c) ? { start: hitStart(c), write: hitWrite(c) } : null);
      const edges = canvasEdges(c);
      if (!c.wired('distance')) return edges ? `  var q: Point = ${c.pts('points')}(i);
${hitStart(c)}${edges}${hitWrite(c)}  return q;` : `  return ${c.pts('points')}(i);`;
      const sign = c.choice('keep') === 'inside' ? '-' : '';
      const some = weighed(c); // a weight between 0 and 1: part of the way back to the edge
      const d = (at) => `(${sign}${c.in('distance', at)}.x / U.cell)`; // in cells, negative where a point may not be
      return `  var q: Point = ${c.pts('points')}(i);
${hitStart(c)}  let at: vec2f = q.pos.xy;
  let gap: f32 = ${d('at')} - ${c.u('margin')};
${weighs(c)}  if (gap < 0.0 && q.age >= 0.0) {
    var n: vec2f = vec2f(${d('at + vec2f(1.0, 0.0)')} - ${d('at - vec2f(1.0, 0.0)')}, ${d('at + vec2f(0.0, 1.0)')} - ${d('at - vec2f(0.0, 1.0)')});
    n = n / max(length(n), 0.0001); // points out of where it may not be
    q.pos = vec3f(at - n * gap${some ? ' * w' : ''}, q.pos.z);
    let into: f32 = dot(q.vel.xy, n);
    if (into < 0.0) {
${hits(c) ? `      impact = -into${some ? ' * w' : ''};
` : ''}      let along: vec2f = q.vel.xy - n * into;
      q.vel = ${some ? 'mix(q.vel, ' : ''}vec3f(along * ${c.u('slide')} - n * into * ${c.u('bounce')}, q.vel.z)${some ? ', vec3f(w))' : ''};
    }
  }
${edges}${hitWrite(c)}  return q;`;
    } },
    uses: ['snow that lands on a title', 'balls kept inside a shape'],
  },
  pointtarget: {
    group: 'Points', title: 'Point Target', also: ['Target', 'Home', 'Goal', 'Attract', 'Seek', 'Arrive', 'Spring', 'Return', 'Hold', 'Morph', 'Assemble'],
    help: 'Brings every point to a place of its own, between Points Begin and Points End. "to" says where: "home" is where the point was born, "points" is the point with the same number in the points wired into "target" (a grid of points becomes a circle), "place" is one place for all. ' +
      '"how" says in which way: "spring" is an elastic band that overshoots a little, "steer" flies there and slows down so it arrives without overshooting, "force" is a steady pull that keeps swinging. ' +
      'The mask lets go: where it is 0 the point is free for the other nodes of the block.',
    in: [
      { name: 'points', type: 'points', help: 'the points to bring somewhere' },
      { name: 'target', type: 'points', help: 'for "points": where they go, point 1 to point 1; with fewer targets than points they are shared' },
      WEIGHT_MASK,
    ],
    types: { out: 'points' },
    params: {
      to: { v: 'home', choice: ['home', 'points', 'place'], help: 'where the points go: their place of birth, the points wired into "target", or one place' },
      how: { v: 'spring', choice: ['spring', 'steer', 'force'], help: '"spring": an elastic band. "steer": flies there and arrives without overshooting. "force": a steady pull' },
      along: { v: 'all', choice: ['all', 'depth'], help: '"depth": only towards you and away from you. The point is free in the picture and keeps its depth, so a flat thing that tumbles stays facing you' },
      stiffness: { show: { how: ['spring'] }, v: 40, min: 0, max: 400, soft: [0, 150], help: 'for "spring": how tight the band is: higher comes back faster' },
      damping: { show: { how: ['spring'] }, v: 8, min: 0, max: 60, soft: [0, 30], help: 'for "spring": how fast the swinging stops; from about twice the root of "stiffness" it does not overshoot (13 for 40)' },
      speed: { show: { how: ['steer'] }, v: 600, min: 0, max: 8000, soft: [0, 2000], help: 'for "steer": how fast it flies, in pixels per second' },
      follow: { show: { how: ['steer'] }, v: 8, min: 0.1, max: 60, soft: [0.1, 20], help: 'for "steer": how fast it turns towards its target: low makes wide bends' },
      arrive: { show: { how: ['steer'] }, v: 80, min: 1, max: 2000, soft: [1, 400], help: 'for "steer": from this many pixels away it slows down (from further away when it is fast and turns slowly)' },
      strength: { show: { how: ['force'] }, v: 600, min: -8000, max: 8000, soft: [-2000, 2000], help: 'for "force": how hard it pulls, in pixels per second, each second; negative pushes away' },
      x: { show: { to: ['place'] }, v: 50, min: 0, max: 100, help: 'for "place": in % of the canvas width' },
      y: { show: { to: ['place'] }, v: 50, min: 0, max: 100, help: 'for "place": in % of the canvas height' },
      z: { show: { to: ['place'] }, v: 0, min: -300, max: 300, help: 'for "place": how far towards you, in % of the canvas height' },
      weight: { ...WEIGHT.weight, wakes: false, late: false }, maskat: WEIGHT.maskat, maskname: WEIGHT.maskname,
    },
    reads: (get, wired) => [...(get('to') === 'home' ? ['home'] : []), ...readsMask(get, wired)],
    out: { out: (c) => {
      const to = c.choice('to');
      if (to === 'points' && !c.wired('target')) return `  return ${c.pts('points')}(i);`;
      return `  var q: Point = ${c.pts('points')}(i);
  let dt: f32 = ${c.dt};
${to === 'points' ? `  let t: Point = ${c.pts('target')}(i % ${c.many('target')});
  if (t.size <= 0.0) { return q; } // a target that is not there (a Scatter that found no place)
` : ''}${weighs(c)}  // From here to the target, in pixels.
  let d: vec3f = (${{ home: 'q.home', points: 't.pos' }[to] || `vec3f(vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid, ${c.u('z')} * 0.01 * U.grid.y)`} - q.pos) * U.cell${c.choice('along') === 'depth' ? ' * vec3f(0.0, 0.0, 1.0)' : ''};
${{
  spring: c.choice('along') === 'depth' ? `  q.vel.z = (q.vel.z + d.z * (${c.u('stiffness')} * w * dt)) * exp(-${c.u('damping')} * w * dt);
` : `  q.vel = (q.vel + d * (${c.u('stiffness')} * w * dt)) * exp(-${c.u('damping')} * w * dt);
`,
  steer: `  let swing: f32 = max(${c.u('follow')} * w, 0.0001);
  let near: f32 = max(${c.u('arrive')}, 4.0 * ${c.u('speed')} / swing); // turning slowly: brake earlier, or it would overshoot
  let far: f32 = length(d);
  let want: vec3f = d / max(far, 0.0001) * (${c.u('speed')} * min(far / near, 1.0));
  q.vel = mix(want, q.vel, vec3f(exp(-${c.u('follow')} * w * dt)));
`,
  force: `  q.vel = q.vel + d / max(length(d), 1.0) * (${c.u('strength')} * w * dt);
`,
}[c.choice('how')]}  return q;`;
    } },
    uses: ['a cloud that forms a logo', 'letters that go home after a push'],
  },
  pointkill: {
    kills: true,
    group: 'Points', title: 'Point Kill', also: ['Kill', 'Die', 'Delete', 'Remove', 'Dissolve', 'Cull', 'Death', 'Bounds'],
    help: 'Ends the life of points, between Points Begin and Points End. "on" says which: where a mask is bright, points that are too fast or too slow, points outside the canvas, a chance for every point, or points older than an age. ' +
      '"rate" is the share of them that dies per second (1 is at once) and "shrink" lets a point shrink away first. "after" says what comes then: "born again" at the source, or "gone" for good, so a picture is eaten away. On anything but "mask" the input says which points may die.',
    in: [
      { name: 'points', type: 'points', help: 'the points of which some die' },
      { name: 'mask', type: 'mono', label: 'mask', help: 'for "mask": where points die. For the others: which points may die (1 yes, 0 never)' },
    ],
    types: { out: 'points' },
    params: {
      on: { v: 'mask', choice: ['mask', 'speed', 'outside', 'chance', 'age'], help: 'which points die: where the mask is bright, by their speed, outside the canvas, every point by chance, or by their age' },
      side: { show: { on: ['speed'] }, v: 'too fast', choice: ['too fast', 'too slow'], help: 'for "speed": which side of "pace" dies' },
      threshold: { show: { on: ['mask'] }, v: 0.5, min: 0, max: 1, help: 'for "mask": points die where the mask is above this' },
      pace: { show: { on: ['speed'] }, v: 300, min: 0, max: 8000, soft: [0, 1000], help: 'for "speed": the speed that counts, in pixels per second' },
      margin: { show: { on: ['outside'] }, v: 20, min: -2000, max: 2000, soft: [-100, 200], px: true, help: 'for "outside": how far outside the canvas, in pixels' },
      older: { show: { on: ['age'] }, v: 2, min: 0, max: 60, soft: [0, 10], help: 'for "age": points older than this many seconds' },
      soft: { show: { on: ['mask', 'speed', 'outside', 'age'] }, v: 0, min: 0, max: 1, help: 'how gradually it starts past the limit: 0 is a hard border, higher makes it rarer close to it' },
      rate: { v: 0.9, min: 0, max: 1, help: 'the share of those points that dies per second: 0.5 is half of them, 1 is all of them at once' },
      young: { tab: 'Death', v: 0, min: 0, max: 60, soft: [0, 5], help: 'a point younger than this many seconds never dies here' },
      shrink: { tab: 'Death', v: 0.3, min: 0, max: 10, soft: [0, 2], help: 'seconds in which a point shrinks away before it is dead' },
      after: { tab: 'Death', v: 'born again', choice: ['born again', 'gone'], help: 'what happens then: the point is born again at the source, or it is gone for good' },
      seed: { tab: 'Death', v: 1, min: 0, max: 99, step: 1, help: 'another seed, other chances' },
      weight: { ...WEIGHT.weight, wakes: false, late: false }, maskat: WEIGHT.maskat, maskname: WEIGHT.maskname,
    },
    reads: readsMask,
    out: { out: (c) => {
      const on = c.choice('on');
      // Outside a block there is no life to end.
      if (!c.born?.kills.includes(c.id) || (on === 'mask' && !c.wired('mask'))) return `  return ${c.pts('points')}(i);`;
      const past = {
        mask: () => [`${c.in('mask', maskPlace(c))}.x - ${c.u('threshold')}`, '1.0'],
        speed: () => [c.choice('side') === 'too slow' ? `${c.u('pace')} - length(q.vel)` : `length(q.vel) - ${c.u('pace')}`, `max(${c.u('pace')}, 1.0)`],
        outside: () => [`max(max(-q.pos.x, q.pos.x - U.grid.x), max(-q.pos.y, q.pos.y - U.grid.y)) - ${c.u('margin')}`, 'U.grid.y * 0.5'],
        age: () => [`q.age - ${c.u('older')}`, `max(${c.u('older')}, 0.01)`],
      }[on]?.();
      return `  var q: Point = ${c.pts('points')}(i);
  // Not there, too young, or dying already (see Points Begin for the mark in "b").
  if (q.life < 0.0 || q.age < max(${c.u('young')}, 0.0) || q.b - floor(q.b) > 0.1) { return q; }
  let dt: f32 = ${c.dt};
${on === 'mask' ? `  let w: f32 = clamp(${c.u('weight')}, 0.0, 1.0);
` : weighs(c)}${past ? `  let past: f32 = ${past[0]};
  if (past <= 0.0) { return q; }
  let held: f32 = clamp(past / max(${c.u('soft')} * ${past[1]}, 0.000001), 0.0, 1.0);
` : '  let held: f32 = 1.0;\n'}  // So many per second, whatever the length of a step; the age in the draw makes every substep a new one.
  let share: f32 = clamp(${c.u('rate')} * held * w, 0.0, 1.0);
  let die: f32 = select(1.0 - pow(1.0 - min(share, 0.999), dt), 1.0, share > 0.999);
  if (rnd(i + 131071u * u32(max(${c.u('seed')}, 0.0) + 0.5), u32(U.frame), 71u + u32(q.age * 4000.0)) >= die) { return q; }
  // The growing and shrinking of Points End stops for a dying point: it goes on from the size it shows now.
  let f: f32 = ${c.ofEnd('fade')};
  if (q.life > 0.0 && f > 0.0) {
    let t: f32 = clamp(q.age / q.life, 0.0, 1.0);
    q.size = q.size * smoothstep(0.0, f, t) * (1.0 - smoothstep(1.0 - f, 1.0, t));
  }
  let away: f32 = max(${c.u('shrink')}, 0.0);
  if (away <= 0.0) { q.size = 0.0; }
  q.life = max(q.age + away, 0.0001);
  q.b = floor(q.b) + ${c.choice('after') === 'gone' ? '0.25' : '0.5'};
  return q;`;
    } },
    uses: ['sparks that go out in a mask', 'points that stop outside the canvas'],
  },
  pointfield: {
    group: 'Points', title: 'Points to Field', also: ['Density', 'Points to picture', 'Rasterize', 'Pressure', 'Crowd'],
    help: 'Turns points back into pictures that other nodes can read: "density" is how many points are near each place, "velocity" is the speed they have there, and "spread" points away from where they crowd. ' +
      'Wire "spread" into the "force" of a Point Force inside the block and the points push each other apart.',
    in: [{ name: 'points', type: 'points', help: 'the points to count' }],
    types: { density: { type: 'mono', label: 'mask' }, velocity: { type: 'vector', label: 'flow' }, spread: { type: 'vector', label: 'direction' } },
    params: {
      radius: { v: 12, min: 2, max: 200, px: true, help: 'how far a point counts, in pixels: larger is smoother and costs more' },
      gain: { v: 1, min: 0, max: 20, help: 'how much one point adds to "density"' },
      grid: { v: 'half', choice: ['full', 'half'], help: 'how fine the pictures are; "half" is cheaper and smooth enough for most uses' },
    },
    hold: {
      prec: 'f16',
      scale: (c) => (c.choice('grid') === 'half' ? 2 : 1),
      steps: [{
        to: '', count: 'points',
        blend: () => 'add',
        // rg: the speed times the weight, a: the weight; the picture divides them.
        splat: (c) => `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${c.scale};
  let ext: vec2f = ceil(U.grid / cellsz) * cellsz;
  let r: f32 = max(${c.u('radius')}, 1.5 * cellsz);
  var s: Splat;
  s.pos = vec4f((q.pos.xy + corner * r) / ext, select(0.0, 1.0, q.size > 0.0), 0.5);
  s.col = vec4f(q.vel.xy * 0.01, 0.0, 1.0);
  return s;`,
        frag: () => `  let k: f32 = max(1.0 - dot(uv, uv), 0.0);
  return col * k * k;`,
      }],
    },
    out: {
      density: (c) => `  return vec4f(${c.grid}At(p).a * ${c.u('gain')});`,
      velocity: (c) => `  let v: vec4f = ${c.grid}At(p);
  return vec4f(v.xy * 100.0 / max(v.a, 0.001), 0.0, 1.0);`,
      spread: (c) => `  let h: f32 = ${c.scale};
  let g: vec2f = vec2f(${c.grid}At(p + vec2f(h, 0.0)).a - ${c.grid}At(p - vec2f(h, 0.0)).a, ${c.grid}At(p + vec2f(0.0, h)).a - ${c.grid}At(p - vec2f(0.0, h)).a);
  return vec4f(-g * ${c.u('gain')}, 0.0, 1.0);`,
    },
    uses: ['a trail of heat where points pass', 'a mask for smoke made by a swarm'],
  },
  rendertype: {
    group: 'Points', title: 'Render Type', also: ['Points to letters', 'Kinetic type', 'Draw letters', 'Type Render'], type: true,
    help: 'Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point. So whatever moves the points moves the letters. ' +
      'Wire "points" of a Text in, with any nodes for points in between. Other points (a Point Pattern, for example) can carry the letters of a Text too: wire those into "points" and the points of the Text into "type". ' +
      'The letters lie on top of the picture as real, sharp text as long as they reach it in place, and are left to the picture behind a node that moves or smears it, or when there are very many (more than 1000, or 300 on a phone). ' +
      'With "vary" every letter has a weight or a width of its own, from a number of its point, when the font has them (a variable font). ' +
      'A point with a number called "bend" bends its letter (Text on Curve writes it): 0 is straight, 0.5 is round a circle with a radius of one letter height, below 0 the other way. ' +
      'A point with a number called "fill" (a Point Style with "colourway: fill") fills its letter from below with its colour, as far as the number says (0 to 1), and the rest of the letter is "above".',
    in: [{ name: 'points', type: 'points', help: 'the points that carry the letters' },
      { name: 'type', type: 'points', help: 'optional: the points of the Text whose letters to use. The first point gets the first letter, and they start again when there are more points than letters' },
      { name: 'move', type: 'vector', label: 'direction', help: 'optional: pulls the letters themselves out of shape, how far in pixels at every place: "move" of an Elastic, or the "flow" of a Noise. They stay sharp, and it costs far less than pulling at their picture' },
      { name: 'camera', type: 'camera', help: 'optional: a Camera to look through. Every letter then stands where the Camera sees its point in space, larger when it is near and smaller far away, and the letters stay real text. Without one the letters lie in the canvas, as they always did' }],
    types: { out: 'color', mask: 'mono', swept: 'color', sweptmask: 'mono' },
    reads: (get) => (VARIES.includes(get('vary')) ? [get('name')] : String(get('pick') ?? '').trim() ? [String(get('pick')).trim()] : []),
    params: {
      pivot: { v: 'centre', choice: ['centre', 'baseline'], help: 'the place in a letter that it turns and grows around: its middle, or the middle of the line it stands on' },
      scale: { v: 1, min: 0, max: 10, help: 'makes every letter larger or smaller' },
      letters: { v: 'auto', choice: ['auto', 'always', 'never'], help: 'the real letters on top: "auto" hides them when an effect changes their shape' },
      clip: { show: { vary: ['off'] }, v: 'off', choice: ['off', 'line'], fixed: true, help: '"line" shows a letter only inside the line it came from (where its point is at home): move the points down with a Point Style and a Stagger, and the line slides up from behind its own edge. Not together with a "fill" on the points' },
      band: { when: { clip: ['line'] }, show: { clip: ['line'] }, late: true, port: true, v: 2, min: 0.1, max: 12, soft: [0.5, 4], help: 'how high the line is that a letter shows in, in times the size of its point: 2 is about the height of a line of text' },
      above: { late: true, v: [0.086, 0.086, 0.1], help: 'for letters whose point has a number "fill": the colour of the part above the fill' },
      squash: { show: { vary: ['off'] }, wakes: true, late: true, port: true, v: 0, min: 0, max: 3, soft: [0, 1.5], help: 'squash and stretch: a letter that flies gets longer along the way it goes and thinner across, as a ball in a cartoon does, and stands as it was when it stops. 0 is none, 1 makes a letter that flies 40 letter heights a second (or faster) twice as long. It goes by the speed of its point: a Point Delay with "speed: of the spring", or a simulation. The letters are then drawn in the picture' },
      grid: { v: 'picture', choice: ['picture', 'fine'], help: 'how fine the letters are drawn: "picture" goes with the pixels you see, "fine" is twice as sharp (four times the memory), for a node behind it that makes them larger or pulls them out, such as an Elastic, a Warp or a Transform' },
      pick: { show: { vary: ['off'] }, tab: 'Labels', v: '', code: true, line: true, help: 'the name of a number of the point that says which letter it shows, or which word or line (see "per" of the Text): 0 is the first, below 0 none. So a simulation can hand out texts. Empty: in their order' },
      stand: { show: { vary: ['off'] }, tab: 'Labels', v: 'on it', choice: Object.keys(STANDS), help: 'where the letters stand at their point: in the middle of it, or beside it. A point with a "width" and a "height" (a block of a Layout) counts as that box, another one as a dot of its size. "inside it" makes them as large as fits in the box' },
      gap: { when: { stand: Object.keys(STANDS).filter((k) => STANDS[k]) }, show: { stand: Object.keys(STANDS).filter((k) => STANDS[k]) }, tab: 'Labels', port: true, v: 0.2, min: -2, max: 10, soft: [0, 2], help: 'the room between the letters and what they stand at, in times the height of the letters' },
      vary: { tab: 'Axes', v: 'off', choice: ['off', 'weight', 'width', 'both'], help: 'gives every letter a weight, a width or both of its own, for a font that has them. The letters are then always drawn in the picture' },
      name: { show: { vary: VARIES }, tab: 'Axes', v: 't', code: true, line: true, help: 'the name of the number of the point that says where it is: 0 is the first of the two ends below, 1 the second. A Stagger writes "t"' },
      weight0: { when: { vary: ['weight', 'both'] }, tab: 'Axes', v: 100, min: 1, max: 1000, soft: [100, 900], port: false, help: 'the weight of a letter at 0 (100 is thin, 400 normal, 900 black)' },
      weight1: { when: { vary: ['weight', 'both'] }, tab: 'Axes', v: 900, min: 1, max: 1000, soft: [100, 900], port: false, help: 'the weight of a letter at 1' },
      width0: { show: { vary: ['width', 'both'] }, tab: 'Axes', v: 'normal', choice: Object.keys(STRETCH), help: 'the width of a letter at 0' },
      width1: { show: { vary: ['width', 'both'] }, tab: 'Axes', v: 'extra expanded', choice: Object.keys(STRETCH), help: 'the width of a letter at 1' },
      room: { when: { vary: VARIES }, tab: 'Axes', port: true, v: 1, min: 0, max: 2, soft: [0, 1], help: 'how much the other letters of the line make room for a letter that gets wider: at 0 they stay where they are' },
      line: { show: { vary: VARIES }, tab: 'Axes', v: 'grows', choice: ['grows', 'keeps its length'], help: 'a line whose letters get wider or narrower: it grows and shrinks with them (as far as "room" says), or it keeps its length, so a wide letter squeezes the others, as in a poster where every line is as wide as the page. It counts the letters, not the spaces between words' },
      lies: { show: { vary: ['off'] }, late: true, v: 'upright', choice: ['upright', 'in its plane'], help: 'how a letter stands at its point: "upright" faces you, turned only by the turn of the point; "in its plane" lies in the plane of the point, across the normal it carries (a Point Pattern on "cylinder" or "sphere"; a Transform turns it along): seen from the side it is narrower, from behind it is mirrored. With a Camera wired in, as the Camera sees it. The letters stay real text' },
      detail: { tab: 'Cards', late: true, v: 'all', choice: ['all', 'by size'], help: 'for the cards of a Text: "by size" shows less of a card the smaller it is on the screen, as a map does when you zoom out. Below "label below" only its name is left, below "dot below" a dot in the colour of its band. A register of hundreds of things stays calm from afar and is all there when you come near' },
      labelbelow: { show: { detail: ['by size'] }, tab: 'Cards', label: 'label below', late: true, dom: true, v: 110, min: 0, max: 2000, soft: [0, 400], help: 'how wide a card has to be on the screen, in pixels, to show its picture and its sentence; narrower, it is only its name' },
      dotbelow: { show: { detail: ['by size'] }, tab: 'Cards', label: 'dot below', late: true, dom: true, v: 40, min: 0, max: 2000, soft: [0, 200], help: 'how wide a card has to be on the screen, in pixels, to show its name; narrower, it is a dot' },
      namesize: { show: { detail: ['by size'] }, tab: 'Cards', label: 'name size', late: true, dom: true, v: 11, min: 2, max: 40, soft: [4, 20], help: 'the smallest a name is drawn, in CSS pixels: smaller cards keep their names this large. Lower lets more names fit beside each other on a small screen, as a map of a whole city has small names' },
      names: { show: { detail: ['by size'] }, tab: 'Cards', late: true, dom: true, v: 'on a card', choice: ['on a card', 'plain'], help: 'how a name looks: "on a card" keeps the fill, edge and shadow of its card; "plain" is only the words, with a soft edge in the fill colour so they stay readable over lines, as the names on a map. Plain names that lie over each other stay readable longer' },
      budget: { show: { detail: ['by size'] }, tab: 'Cards', late: true, dom: true, v: 0, min: 0, max: 1000, soft: [0, 200], step: 1, help: 'the most whole cards on the screen at once; 0 is no limit. Of the cards that are large enough to be whole, only this many with the highest "rank" are, and the others stay a name. A world of hundreds of things then costs the page no more than one of forty, and what you zoom in on gets its cards, since only cards on the screen count' },
      budgetnarrow: { show: { detail: ['by size'] }, tab: 'Cards', label: 'budget narrow', late: true, dom: true, v: 0, min: 0, max: 1000, soft: [0, 200], step: 1, help: 'the budget on a screen narrower than 640 pixels, such as a phone; 0 takes "budget"' },
      clear: { show: { detail: ['by size'] }, tab: 'Cards', late: true, dom: true, v: 'off', choice: ['off', 'on'], help: 'for many cards close together: "on" lets no card or name lie over one that counts more ("rank"). The one that counts less steps down, a card to its name and a name to a dot, as the names on a map: from afar the most important are readable, and coming near brings up the rest' },
      dots: { show: { detail: ['by size'] }, tab: 'Cards', late: true, dom: true, v: 'elements', choice: ['elements', 'drawn'], help: 'for hundreds of cards: "drawn" draws the cards that are a dot on one canvas of the page, in the colour their dot has, instead of keeping an element of the page for each. A phone moves thirty cards easily and four hundred not. A dot that is drawn cannot be clicked or reached with Tab until it is a name or a card again' },
      cardleast: { show: { detail: ['by size'] }, tab: 'Cards', label: 'card least', late: true, dom: true, v: 0, min: 0, max: 600, soft: [0, 200], help: 'with a budget or "clear": the cards that count most are drawn at least this wide, in pixels of the screen, also where their points are small, so an overview shows its most important things as cards. A row whose rank is 0 stays the size of its point. 0 leaves every card the size of its point' },
      rank: { show: { detail: ['by size'] }, tab: 'Cards', late: true, v: '', code: true, line: true, wire: false, port: false, help: 'for a budget: the column of the rows of the Text that says how much a card counts (higher goes first), such as: weight. Without one the first rows go first. With "which rank: by a wire" several columns, with a comma between them: weight, core, wired' },
      whichrank: { show: { detail: ['by size'] }, tab: 'Cards', label: 'which rank', late: true, v: 'the first', choice: ['the first', RANK_WIRE], help: 'which column of "rank" counts: the first, or the one "rank pick" says, so a Menu changes who gets a card: the most used in one order, the middle of every family in another' },
      rankpick: { when: { whichrank: [RANK_WIRE] }, show: { whichrank: [RANK_WIRE] }, tab: 'Cards', label: 'rank pick', late: true, port: true, v: 0, min: 0, max: 7, soft: [0, 3], help: 'which column of "rank" counts, counted from 0; between two whole numbers a card counts for a part of each, so a change glides' },
      numbers: { tab: 'Cards', late: true, v: '', code: true, line: true, wire: false, port: false, help: 'for cards with a "card html" of their own: the numbers of a point that its card gets as CSS variables, their names with a space between them (at most four), such as: focus heat. var(--focus) in the "card css" is then the number the point carries now, written in steps of 1/32. A Link Focus, a Point Value or a Falloff in front lights up, dims or opens a card without a kernel knowing about cards' },
      steady: { late: true, dom: true, v: 'off', choice: ['off', 'on'], help: 'for letters and cards on the page: "on" lets each one go half the way to its point at every picture, so it moves evenly where a slow screen shows one step of the simulation in one picture and two in the next (a phone at 45 frames a second). It is a picture behind, and comes to rest exactly where its point is' },
      breathe: { tab: 'Life', late: true, dom: true, v: 0, min: 0, max: 60, soft: [0, 20], help: 'for letters and cards on the page: how far each one sways on its own, slowly, in pixels: a register that lives while it stands still. Only drawn: the points stay where they are' },
      lean: { tab: 'Life', late: true, dom: true, v: 0, min: 0, max: 40, soft: [0, 12], help: 'how far a card leans towards the pointer when it comes near (within 220 pixels), in pixels' },
      give: { tab: 'Life', late: true, dom: true, v: 0, min: 0, max: 0.4, soft: [0, 0.15], help: 'how much a card that moves fast gives along its way, and gets its shape back as it slows: 0.08 is 8% longer at speed' },
      lift: { tab: 'Life', late: true, dom: true, v: 0, min: 0, max: 0.5, soft: [0, 0.15], help: 'how much larger a card grows while the pointer is on it: 0.06 is 6%' },
      enter: { tab: 'Life', late: true, dom: true, v: 0, min: 0, max: 3, soft: [0, 1], help: 'how long a card takes to come in when it first shows, in seconds: it grows from nothing, a little past its size and back (0: it is simply there). Only drawn' },
      enterstep: { tab: 'Life', late: true, dom: true, v: 0.012, min: 0, max: 0.2, soft: [0, 0.05], help: 'the seconds between one card coming in and the next, in the order of the points: the first point first. Cards that show later come in on their own' },
      overshoot: { tab: 'Life', late: true, dom: true, v: 0.15, min: 0, max: 0.6, soft: [0, 0.3], help: 'how far past its size a card grows as it comes in, before it settles: 0.15 is 15%' },
      frost: { tab: 'Cards', late: true, dom: true, v: 0, min: 0, max: 40, soft: [0, 24], help: 'for cards with "numbers": while the first of those numbers is at "frost above" or more on some cards (a Link Focus under the pointer), those cards come to the front and everything else on the page goes under one frosted layer, blurred by this many pixels (0: no frost)' },
      frostabove: { tab: 'Cards', late: true, dom: true, v: 0.5, min: 0, max: 1, help: 'from which value of the first of the "numbers" a card comes in front of the frost' },
      frostcolour: { tab: 'Cards', late: true, dom: true, v: '', code: true, line: true, wire: false, port: false, help: 'the colour over the frost, as CSS (#ece2eb); empty: the first background behind the cards that is not see-through, else white' },
      frostlight: { tab: 'Cards', late: true, dom: true, v: 0.55, min: 0, max: 1, help: 'how much of the colour of the page lies over the frost: 0 only blurs, 1 hides what is behind' },
      frostropes: { tab: 'Cards', late: true, dom: true, v: 'as they are', fixed: true, choice: ['as they are', 'ink'], help: 'the ropes of a Render Lines between two cards in front of the frost: "as they are", twice as wide; "ink": dark dashes that run along a soft line, so the links of the focus read at once' },
      frostink: { tab: 'Cards', late: true, dom: true, v: [0.03, 0.035, 0.045], wire: false, port: false, when: { frostropes: 'ink' }, help: 'the colour of the ropes of the focus' },
      hovername: { tab: 'Cards', late: true, dom: true, v: '', text: true, code: true, line: true, wire: false, port: false, help: 'the name of a Page In that hears which card the pointer rests on: its row, counted from 1 (0 when it is on none). Into the "pick" of a Link Focus, the focus is the card under the pointer as it is drawn, also where many points lie under one card. It picks after the pointer has stayed on a card a moment, and lets go a little later' },
      seen: { hidden: true, late: true, port: false, v: 'straight', choice: ['straight', 'camera'] }, // "camera": a Camera in front turned the normal and the down along (camerarig.js)
    },
    // The picture of the letters is as large as the image: one texel per pixel, so they are as sharp as the picture.
    // "row" is what the page reads to put its own letters in the same place (type.js): per point x, y, turn, growth and its colour.
    hold: {
      prec: 'f16', scale: () => 1,
      steps: (c) => (VARIES.includes(c.choice('vary')) ? [...AXIS_STEPS, { to: '', full: 'one', ...fineType(c), cols: bendy, count: 'points', blend: () => 'over', more: 4, splat: axisSplat, frag: axisFrag }, typeRow(c)] : sweeping(c, [{
        to: '', full: 'one', ...fineType(c), cols: bendy, count: 'points', blend: () => 'over', more: c.given('fill') || clipped(c) ? 4 : true,
        splat: (c, sweep = '') => {
          const t = c.type();
          if (!t) return '  return Splat(vec4f(0.0), vec4f(0.0), 1.0, vec2f(0.0));';
          const g = t.rows();
          return `  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
  let q: Point = ${c.pts('points')}(i);
  ${c.given(SWAP) || picks(c) ? 'var' : 'let'} k: u32 = ${t.row('i')} % max(n, 1u);
${picked(c)}${swapped(c)}  let at: vec2i = vec2i(i32(k % 256u), i32(k / 256u) * 3);
  let place: vec4f = ${g}Raw(at); // where the letter is in its picture: a corner and the size
  let box: vec4f = ${g}Raw(at + vec2i(0, 1)); // the same corner seen from the point in pixels, texels per pixel, the line it stands on
  ${stands(c) || picks(c) ? 'var' : 'let'} grow: f32 = q.size * U.cell / max(${g}Raw(at + vec2i(0, 2)).x, 0.000001) * ${c.u('scale')};
${standing(c, `${g}Raw(at + vec2i(0, 2)).xy`)}${picks(c) ? '  if (chosen < 0.0) { grow = 0.0; }\n' : ''}  let part: vec2f = corner * 0.5 + 0.5;
  let pivot: vec2f = vec2f(0.0, ${c.choice('pivot') === 'baseline' ? 'box.w' : '0.0'});
  ${c.given('bend') ? 'var' : 'let'} local: vec2f = (box.xy + part * place.zw / max(box.z, 0.000001) - pivot) * grow${stands(c) && !c.given('bend') ? ' + beside' : ''};
${bent(c, stands(c) ? ' + beside' : '')}${flatType(c) ? `${lieAxes(c)}  ${c.wired('move') || c.has('squash') ? 'var' : 'let'} to: vec2f = q.pos.xy * U.cell + pivot + local.x * lax.xy + local.y * lax.zw;` : `  let ca: f32 = cos(q.turn);
  let sa: f32 = sin(q.turn);
  ${c.wired('move') || c.has('squash') ? 'var' : 'let'} to: vec2f = q.pos.xy * U.cell + pivot + vec2f(local.x * ca - local.y * sa, local.x * sa + local.y * ca);`}
${c.has('squash') ? `  { // squash and stretch: longer along the way it flies, thinner across, as much area as before
    let v: vec2f = q.vel.xy * U.cell;
    let fast: f32 = length(v) / max(q.size * U.cell, 0.0001); // letter heights a second
    if (fast > 0.0001) {
      let d: vec2f = v / length(v);
      let st: f32 = 1.0 + max(${c.u('squash')}, 0.0) * min(fast * 0.025, 1.0);
      let off: vec2f = to - q.pos.xy * U.cell - pivot;
      let along: f32 = dot(off, d);
      to = q.pos.xy * U.cell + pivot + d * along * st + (off - d * along) / sqrt(st);
    }
  }
` : ''}${sweep}${pulled(c)}  var s: Splat;
  s.pos = vec4f(to / U.view, select(0.0, 1.0, grow > 0.0 && n > 0u${sweep ? ' && step < steps' : ''}), 0.0);
  s.col = q.col;
  s.more = ${c.given('fill') ? `vec4f(place.xy + part * place.zw, clamp(q.${c.given('fill')}, 0.0, 1.0), part.y); // (and how far it is filled, and how far down this corner is)`
    : clipped(c) ? `vec4f(place.xy + part * place.zw, (to.y - q.home.y * U.cell) / max(q.size * U.cell * ${c.u('band')} * 0.5, 0.0001), U.view.y / U.render.y / max(q.size * U.cell * ${c.u('band')} * 0.5, 0.0001)); // (and how far this corner is from the line it came from: 1 at the edge of its band)` : 'place.xy + part * place.zw'};
  s.fw = box.z * U.view.x / max(grow${c.wired('move') ? ' * wider' : ''} * U.render.x${c.choice('grid') === 'fine' ? ` * ${FINER}` : ''}, 0.000001); // texels per pixel of the image
  return s;`;
        },
        frag: (c) => {
          const t = c.type();
          if (!t) return '  return vec4f(0.0);';
          const tap = c.fn('tap', 'vec4f', () => {
            const g = t.sheet();
            return `  let q: vec2f = p - 0.5;
  let a: vec2i = vec2i(floor(q));
  let f: vec2f = fract(q);
  return mix(mix(${g}Raw(max(a, vec2i(0))), ${g}Raw(max(a + vec2i(1, 0), vec2i(0))), f.x), mix(${g}Raw(max(a + vec2i(0, 1), vec2i(0))), ${g}Raw(max(a + vec2i(1, 1), vec2i(0))), f.x), f.y);`;
          });
          // The mean over the pixel: the picture of the letters is finer than the image, and more so for a letter that shrinks.
          return `  var n: i32 = 4;
  if (fw <= 2.5) { n = 2; }
  if (fw <= 1.0) { n = 1; }
  var acc: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < n; j++) {
    for (var i: i32 = 0; i < n; i++) { acc = acc + ${tap}(more${c.given('fill') || clipped(c) ? '.xy' : ''} + ((vec2f(f32(i), f32(j)) + 0.5) / f32(n) - 0.5) * fw); }
  }
  acc = acc / f32(n * n);
  // A letter drawn larger than its picture: its edge there is one texel wide, which is made one pixel wide again.
  if (fw < 1.0 && acc.a > 0.0) { acc = acc * (clamp((acc.a - 0.5) / max(fw, 0.2) + 0.5, 0.0, 1.0) / acc.a); }
${c.given('fill') ? `  // filled from below as far as its point says, in its own colour; above that the colour "above", never a mix of the two
  return acc * select(vec4f(${c.u('above')} * col.a, col.a), col, more.w >= 1.0 - more.z);` : clipped(c) ? `  // only inside the band of the line it came from, with an edge of about a pixel
  return acc * col * clamp((1.0 - abs(more.z)) / max(more.w, 0.000001) + 0.5, 0.0, 1.0);` : '  return acc * col;'}`;
        },
      }], typeRow(c))),
    },
    out: { out: (c) => `  return ${c.grid}At(p);`, mask: (c) => `  return vec4f(${c.grid}At(p).a);` },
    // What a Trail reads of it: the letters also on their way from where they stood a step before (compile.js).
    parts: { swept: (c) => { c.read(`${c.grid}_sw`); return `  return ${c.grid}_swAt(p);`; }, sweptmask: (c) => { c.read(`${c.grid}_sw`); return `  return vec4f(${c.grid}_swAt(p).a);`; } },
    uses: ['letters that fly and stay sharp', 'a line with a weight per letter'],
  },
  renderpoints: {
    version: 2, // 1: a new one drew on "fine" (migrate() gives it that); now on "picture"
    group: 'Points', title: 'Render Points', also: ['Points to picture', 'Dots', 'Splat', 'Draw points'],
    help: 'Draws points as a picture: every point a dot of its own size and colour. "add" sums their light, "over" lays them on top of each other in the order of their numbers, "depth" lets the nearest point cover (for points behind a Camera). ' +
      '"surface" is for a Shade, which lights every round point as a little ball, together with other surfaces. The other outputs say where that surface is, for a Depth Composite or a look of your own: "depth" is how far it is from the camera in pixels, "normal" where it faces, "thickness" how much of all points together lies behind a pixel. "motion" is how fast the point there moves over the screen, in pixels per second, with everything that moves it (the Camera too), and "id" is its number: the row of the point plus 1, and 0 where there is nothing. Read an id straight from here: a node that blends or blurs it makes another number of it. They cost nothing until you use them.',
    in: [{ name: 'points', type: 'points', help: 'the points to draw' },
      { name: 'stamp', type: 'color', help: 'for the shape "stamp": a picture drawn at every point (the square in the middle of it), with the size, turn and colour of the point' },
      { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front' }],
    types: { out: 'color', ...SURFACE_TYPES }, onAsk: SURFACE_OUTS,
    params: {
      shape: { v: 'disc', choice: ['disc', 'gaussian', 'glow', 'square', 'stamp', 'splat'], help: '"gaussian" is a soft blob that fades from its middle, without an edge; "stamp" draws the picture wired into "stamp" at every point; "splat" draws the splats of a Splat In as they were captured: each a blob stretched and turned in space (a point that is no splat is a round blob). Use it with blend "sorted"' },
      blend: { v: 'add', choice: ['add', 'over', 'depth', 'sorted', 'nearest'], help: '"add" sums the light of points that overlap, "over" covers in the order of the rows, "depth" lets the nearest point cover, "sorted" covers from back to front: the points are sorted by depth on the video card in every picture, so see-through splats are right from every side (it costs a few passes more). ' +
        '"nearest" is for opaque splats that make a skin (a Volume to Splats): the nearest splat of every pixel wins without sorting, a flat one as a disc in space, and a small plane through the colours and normals of the splats around each pixel smooths the skin and keeps its edges. Use it with the shape "splat"' },
      scale: { v: 1, min: 0, max: 20, help: 'makes every point larger or smaller' },
      soft: { v: 0.3, min: 0, max: 1, help: 'how soft the edge of a dot is' },
      gain: { v: 1, min: 0, max: 10, help: 'brightness' },
      facing: { show: { shape: ['disc', 'gaussian', 'glow'] }, wakes: true, late: true, v: 0, min: 0, max: 1, help: 'for a Shade: what the light sees of a point. 0 is a ball of its own, so sand stays loose grains; 1 is the normal the point carries, so all grains together are lit as the heap they lie in. In between is both. A Point Normal in front of this says how they lie ("height" with a picture of the heap); points on a ball or a helix know it already' },
      grid: { v: 'picture', choice: ['picture', 'fine', 'full', 'half'], help: 'how fine the picture of the points is; "picture" goes with the pixels of the picture, two cells along each side of one, so small points are round and, in a Shade with "edges" on smooth, have no steps (it takes the most memory); "fine" is twice as fine as the grid of the canvas' },
      filter: { tab: 'Stamp', v: '16', choice: ['off', '4', '16'], help: 'for the shape "stamp": how many times the stamp is looked at inside one cell of the picture. A thin line of a stamp is less than a cell wide when the point is small; "off" gives a dotted line, "4" and "16" a line (16 costs four times as much)' },
      streaks: { tab: 'Streaks', v: 'off', choice: ['off', 'on', 'blur'], help: '"on" draws a moving point as a streak along the way it moves (points in a Points block have a speed; a point that stands still stays a dot). It is a way to draw points, live on the canvas too. ' +
        '"blur" is the blur of a camera on every point: it is smeared over the way it went over the screen while the shutter was open, with everything that moves it (the Camera too), and its light is spread over that way, so a fast point is longer and fainter. Live on the canvas, and in a render it goes together with "motion blur" on the Output: fewer pictures in between are needed there' },
      stretch: { show: { streaks: ['on'] }, tab: 'Streaks', late: true, v: 0.05, min: 0, max: 0.5, help: 'for streaks: a streak is as long as the way the point travels in this many seconds' },
      shutter: { when: { streaks: ['blur'] }, tab: 'Streaks', late: true, v: 1, min: 0, max: 16, soft: [0, 4], help: 'for "blur": how long the shutter is open for these points, in times the "shutter" of the Output (the one place where it is set for the whole project). 1 follows it; 2 smears twice as far' },
      path: { show: { streaks: ['blur'] }, tab: 'Streaks', v: 'auto', choice: ['auto', 'straight', 'curved'], help: 'for "blur": "curved" bends the smear along the way the point really went (it remembers two steps), so a point in a whirl leaves an arc; "straight" is a line and costs less. "auto" is curved on Desktop and Render, straight on Web' },
      open: { when: { streaks: ['blur'] }, hidden: true, shutter: true, late: true, port: false, v: 0.5 }, // how many steps the shutter is open, filled in by the runtime
    },
    hold: {
      prec: 'f16',
      scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
      steps: (c) => (c.choice('blend') === 'nearest' ? [...nearestSteps(c, c.asked('motion') || c.asked('id')), ...surfaceSteps(c).filter((st) => st.to === 't')] : [...depthOrder(c), {
        to: '', ...sheetOf(c), count: 'points', ...(pictureOfBalls(c) ? { more: true, z: ballsZ } : {}),
        blend: (c) => (c.choice('blend') === 'sorted' ? 'over' : c.choice('blend')), ...(lendsStamp(c) ? { more: 4 } : {}),
        ...(blurs(c) && bends(c) ? { cols: () => [BLUR_COLS, 1] } : {}), ...(blursStamp(c) ? { more: true } : {}),
        splat: (c) => (c.choice('blend') === 'sorted' ? sortedRow(c) : '') + (c.choice('shape') === 'splat' ? splatQuad(c) : `  let q: Point = ${c.pts('points')}(i);
  let cellsz: f32 = ${cellOf(c)};
  let ext: vec2f = ${extOf(c)};
  // Never smaller than a cell of this grid: a tiny point then is fainter, not gone.
  let want: f32 = q.size * ${c.u('scale')};
  let r: f32 = max(want, 0.75 * cellsz)${c.choice('shape') === 'gaussian' ? ' * 2.0' : ''};
  let dim: f32 = (want * want) / (r * r)${c.choice('shape') === 'gaussian' ? ' * 4.0' : ''};
  let ca: f32 = cos(q.turn);
  let sa: f32 = sin(q.turn);
  let off: vec2f = vec2f(corner.x * ca - corner.y * sa, corner.x * sa + corner.y * ca) * r;
  var s: Splat;
  s.pos = vec4f((q.pos.xy + off) / ext, select(0.0, 1.0, want > 0.0), 0.5 - atan(q.pos.z / U.grid.y) * 0.3183099);${c.choice('streaks') === 'on' ? `
  // A streak: the dot reaches back along the way the point came, over "stretch" seconds.
  let way: vec2f = q.vel.xy / U.cell * ${c.u('stretch')};
  let far: f32 = length(way);
  if (far > 0.0) {
    let along: vec2f = way / far;
    let reach: vec2f = along * (corner.x * (r + 0.5 * far)) + vec2f(-along.y, along.x) * (corner.y * r) - way * 0.5;
    s.pos = vec4f((q.pos.xy + reach) / ext, s.pos.z, s.pos.w);
  }` : ''}
  s.col = q.col * ${c.u('gain')} * dim;
  s.fw = 1.0 / r;
${blurs(c) ? blurQuad(c) : ''}${lendsStamp(c) ? lendMore(c, pictureOfBalls(c)) : pictureOfBalls(c) ? ballsMore(c) : ''}  return s;`) + (c.choice('blend') === 'sorted' ? '  }\n' : ''),
        frag: (c) => {
          if (c.choice('shape') === 'splat') { // a gaussian, its quad three sigma along each of its two axes on the screen
            return c.choice('blend') === 'depth' ? '  let a: f32 = exp(-4.5 * dot(uv, uv));\n  if (a * col.a < 0.3) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return vec4f(col.rgb / max(col.a, 0.0001), 1.0);'
              : '  let a: f32 = select(exp(-4.5 * dot(uv, uv)), 0.0, dot(uv, uv) > 1.0);\n  return col * a;';
          }
          const soft = `max(${c.u('soft')}, 0.02)`;
          // A stamp: the square in the middle of the picture, tinted by the point.
          if (c.choice('shape') === 'stamp' && c.wired('stamp')) {
            const lent = lendLine(c, pictureOfBalls(c)); // the numbers of this point, for the Point Values in the picture
            // A thin line of the stamp is a fraction of a cell wide here: four samples inside the cell
            // (a rotated grid) make it a line and not a dotted line.
            const n = { '4': 2, '16': 4 }[c.choice('filter')] || 1, offs = [];
            for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) offs.push([(a + 0.5) / n - 0.5 + (b % 2) * 0.0, (b + 0.5) / n - 0.5]);
            const four = offs.map(([x, y]) => c.in('stamp', `U.grid * 0.5 + (uv + vec2f(${x}, ${y}) * fw) * 0.5 * min(U.grid.x, U.grid.y)`)).join(' + '), mul = (1 / offs.length).toFixed(6);
            if (blursStamp(c)) return blurStamp(c, `(${four}) * ${mul}`);
            return c.choice('blend') === 'depth'
              ? `${lent}  let st: vec4f = (${four}) * ${mul};\n  if (st.a < 0.5) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return st * col;`
              : `${lent}  return (${four}) * ${mul} * col;`;
          }
          const a = { square: `1.0 - smoothstep(1.0 - ${soft}, 1.0, max(abs(uv.x), abs(uv.y)))`, glow: 'exp(-4.0 * dot(uv, uv)) * (1.0 - smoothstep(0.7, 1.0, length(uv)))',
            // The quad is twice the size of the point: its radius is two sigma, and the blob has faded at the rim.
            gaussian: 'exp(-8.0 * dot(uv, uv)) * (1.0 - smoothstep(0.8, 1.0, length(uv)))' }[c.choice('shape')] || `1.0 - smoothstep(1.0 - ${soft}, 1.0, length(uv))`;
          if (blurs(c) && blurIn(c) === 'fw') return blurFrag(a);
          // With "depth" a pixel either belongs to the point or not, or a soft rim would hide what lies behind it.
          // Inside the point it covers fully: the shape only makes it darker towards the rim (a soft dot reads
          // as a little ball). Half see-through pixels would show what happened to be drawn before them, not
          // what lies behind them, and that differs from point to point.
          return c.choice('blend') === 'depth' ? `  let a: f32 = ${a};\n  if (a < ${c.choice('shape') === 'gaussian' ? '0.2' : '0.5'}) { return vec4f(0.0, 0.0, 0.0, -1.0); }\n  return vec4f(col.rgb * a, col.a);` : `  return col * (${a});`;
        },
      }, ...surfaceSteps(c)]),
    },
    out: { out: (c) => `  return ${c.grid}At(p);`, ...surfaceOut },
    reads: (get, wired, speaks) => (speaks('facing') ? ['nrm'] : []),
    parts: { dot: dotPart }, lends: ['stamp'], // for pointshadow.js; and the picture its points lend their numbers to,
    uses: ['thousands of sparks', 'one icon stamped on every button'],
  },
  // Since 25 December it is in the library as a Time Filter on a plain number (fronts.js): this is its engine, hidden.
  follow: {
    hidden: true,
    group: 'Simulate', title: 'Follow', also: ['Spring', 'Smooth', 'Lag', 'Ease', 'Filter', 'Easing', 'Bounce', 'Smooth damp', 'Glide'],
    help: 'A number that follows the number coming in, with a delay. A Vector works too: x and y each follow. "smooth" glides towards it, "spring" shoots past and swings back. ' +
      'Behind a square Oscillator a jump becomes a movement.',
    version: 2, // 1: of a Vector only x went along, and a number came out
    in: [{ name: 'source', help: 'the number to follow, or a Vector such as the "pos" of a Pointer (of a field: the number at the middle of the canvas)' }],
    types: { out: { pair: 'source' } },
    params: {
      mode: { v: 'smooth', choice: ['smooth', 'spring'], help: 'glide towards it, or shoot past and swing back' },
      time: { v: 0.5, min: 0.05, max: 5, help: 'about how many seconds it takes to get there' },
      bounce: { show: { mode: ['spring'] }, v: 0.5, min: 0, max: 1, help: 'for "spring": 0 arrives without swinging, 1 swings for a long time' },
    },
    // One number with memory: a small grid in which every cell holds the same
    // (x: where it is, y: how fast it moves, z: 1 once it has started).
    state: {
      blends: true, prec: 'f32', scale: 32,
      // It comes to rest (core/steady.js). "smooth" moves each number towards its goal by a step that only grows with the
      // distance, in every rounding too, so a state that comes back after some steps never left: it is at rest
      // ('monotone'). A spring may swing, so only two steps one after the other that give the same count.
      steady: (p) => (p('mode') === 'spring' ? 'once' : 'monotone'),
      // (of a Vector the even columns follow x and the odd ones y)
      step: (c) => (c.outType('out') === 'vector' ? `  let s: vec4f = ${c.grid}Raw(vec2i(c.x & 1, 0));
  let both: vec2f = ${c.in('source', 'U.grid * 0.5')}.xy;
  let goal: f32 = select(both.x, both.y, (c.x & 1) == 1);
` : `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let goal: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
`) + `  if (s.z < 0.5) { return vec4f(goal, 0.0, 1.0, 0.0); }
  let tau: f32 = max(${c.u('time')}, 0.05);
` + (c.choice('mode') === 'spring' ? `  let w: f32 = 4.0 / tau;
  let z: f32 = 1.0 - 0.92 * clamp(${c.u('bounce')}, 0.0, 1.0);
  let v: f32 = s.y + (w * w * (goal - s.x) - 2.0 * z * w * s.y) * U.dt;
  return vec4f(s.x + v * U.dt, v, 1.0, 0.0);` : `  return vec4f(mix(goal, s.x, exp(-3.0 * U.dt / tau)), 0.0, 1.0, 0.0);`),
    },
    out: { out: (c) => (c.outType('out') === 'vector' ? `  return vec4f(${c.grid}Raw(vec2i(0)).x, ${c.grid}Raw(vec2i(1, 0)).x, 0.0, 0.0);` : `  return vec4f(${c.grid}Raw(vec2i(0)).x);`) },
  },
  // The small nodes that make behaviour of events: each remembers one number.
  toggle: {
    group: 'Simulate', title: 'Toggle', also: ['Flip', 'Latch', 'Switch on off', 'On off'],
    help: 'Flips between 0 and 1 each time something happens. Wire an age into "event" (the "click" of a Pointer, the "age" of a Key or a Trigger), or with mode "level" any number that rises above 0.5.',
    in: [{ name: 'event', default: NO_EVENT, help: 'an age that falls back to 0 on an event (mode "event"), or a level (mode "level")' }],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level'], help: '"event": an age starts again. "level": a number rises above 0.5' },
      start: { v: 'off', choice: ['off', 'on'], help: 'what it is before anything happened' },
    },
    // x: 0 or 1, y: what came in one step ago, z: 1 once it has started
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('event', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(${c.choice('start') === 'on' ? '1.0' : '0.0'}, e, 1.0, 0.0); }
  return vec4f(select(s.x, 1.0 - s.x, ${fires(c, 'e', 's.y')}), e, 1.0, 0.0);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
    uses: ['a menu that opens and closes', 'a light switch on a key'],
  },
  counter: {
    group: 'Simulate', title: 'Counter', also: ['Count', 'Step', 'Select', 'Index', 'Cycle', 'Clicks', 'Count clicks', 'Tally'],
    help: 'Counts events: "add" is added each time something happens in "event" (see Toggle). It runs from "min" to "max"; past the end it wraps round (to pick one of a few things in turn: wire it into the "pick" of a Switch), stops, or goes on. "reset" sets it back to "start".',
    in: [
      { name: 'event', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level' },
      { name: 'reset', default: NO_EVENT, help: 'the same, to start again' },
    ],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level'], help: '"event": an age starts again. "level": a number rises above 0.5' },
      end: { v: 'wrap', choice: ['wrap', 'stop', 'free'], help: 'what happens past min and max' },
      start: { v: 0, min: -1000, max: 1000, help: 'where it begins and returns to', soft: [0, 10] },
      add: { v: 1, min: -100, max: 100, help: 'how much one event adds', soft: [-10, 10] },
      min: { v: 0, min: -1000, max: 1000, help: 'the lowest it counts to', soft: [0, 10] },
      max: { v: 3, min: -1000, max: 1000, help: 'the highest it counts to', soft: [0, 10] },
    },
    // x: the count, y: event one step ago, z: 1 once it has started, w: reset one step ago
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('event', 'U.grid * 0.5')}.x;
  let r: f32 = ${c.in('reset', 'U.grid * 0.5')}.x;
  if (s.z < 0.5 || ${fires(c, 'r', 's.w')}) { return vec4f(${c.u('start')}, e, 1.0, r); }
  var n: f32 = s.x;
  if (${fires(c, 'e', 's.y')}) {
    n = n + ${c.u('add')};
` + (c.choice('end') === 'free' ? '' : `    if (n > ${c.u('max')}) { n = ${c.choice('end') === 'wrap' ? c.u('min') : c.u('max')}; }
    if (n < ${c.u('min')}) { n = ${c.choice('end') === 'wrap' ? c.u('max') : c.u('min')}; }
`) + `  }
  return vec4f(n, e, 1.0, r);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
    uses: ['the next slide on every click', 'the score of a game'],
  },
  // Something to take hold of: a drag moves it as far as the hand moves, a throw keeps going and slows down, and with
  // "back" it swings home. The state is four cells: x and y (the number, its speed, 1, where the hand wants it), the
  // pointer one step ago (x, y, down, 1), and how far this press has moved and when the last tap was.
  drag: {
    clicks: ['tap'], // (feels a click only when its tap is used: clicks.js)
    group: 'Input', title: 'Drag', also: ['Grab', 'Throw', 'Fling', 'Inertia', 'Momentum', 'Swipe', 'Turn by hand', 'Spin by hand', 'Spin with the mouse', 'Rotate with the mouse', 'Tap', 'Click or drag', 'Trackball'],
    help: 'A number you move by hand: dragging moves "x" and "y" as far as the pointer moves (times "gain"), letting go throws it on, and it slows down over "glide" seconds. ' +
      '"weight" makes it heavy: it comes after the hand and overshoots a little. "back" swings it home to "rest" once it is let go. Wire "x" into the "turn" of a shape to spin it by hand. ' +
      '"held" is 1 while it is held, "tap" the seconds since a click that did not drag (a drag is not a click), "speed" how fast it moves. With "area" wired only a press inside it takes hold.',
    in: [{ name: 'area', type: 'mono', label: 'mask', help: 'where a press takes hold (the "mask" of a Shape, the letters of a Text); everywhere when nothing is wired' }],
    types: { x: 'value', y: 'value', held: 'value', tap: 'value', speed: 'value' },
    params: {
      gain: { v: 1, min: -10000, max: 10000, soft: [-360, 360], help: 'how much a drag over the whole height of the canvas adds: 1 counts in canvas heights, 360 turns a shape once round' },
      weight: { v: 0.2, min: 0, max: 1, help: '0 sticks to the hand; more is heavier: it follows a moment later and overshoots a little' },
      glide: { v: 0.8, min: 0, max: 10, help: 'after a throw: about how many seconds it keeps going. 0 stops at once' },
      back: { v: 0, min: 0, max: 10, help: 'after letting go: about how many seconds it takes to swing home to "rest". 0 stays where it was left' },
      rest: { v: 0, min: -10000, max: 10000, soft: [-360, 360], help: 'where it starts, and where "back" brings it' },
      axes: { v: 'both', choice: ['both', 'x', 'y'], help: 'which way a drag counts: "x" leaves "y" at "rest"' },
    },
    state: {
      ...MEMO, blends: true,
      step: (c) => {
        const area = c.wired('area') ? ` && ${c.in('area', 'vec2f(U.pressX, U.pressY) / U.cell')}.x > 0.5` : '';
        const axes = c.choice('axes');
        return `  let k: i32 = min(c.x, 3);
  let was: vec4f = ${c.grid}Raw(vec2i(2, 0));
  let hand: vec2f = U.pointer * U.cell / U.view.y; // in canvas heights
  let down: bool = U.pointerDown * U.pointerOn > 0.5 && U.pressAt > -100000.0${area};
  let dt: f32 = max(U.dt, 0.000001);
  if (k == 2) { return vec4f(hand, select(0.0, 1.0, down), 1.0); }
  if (k == 3) {
    let m: vec4f = ${c.grid}Raw(vec2i(3, 0));
    if (m.z < 0.5) { return vec4f(0.0, -1000000.0, 1.0, 0.0); }
    var moved: f32 = m.x;
    var tap: f32 = m.y;
    if (down && was.z > 0.5) { moved = moved + length(hand - was.xy); }
    if (down && was.z < 0.5) { moved = 0.0; }
    if (!down && was.z > 0.5 && moved < 0.012 && U.time - U.pressAt < 0.4) { tap = U.time; }
    return vec4f(moved, tap, 1.0, 0.0);
  }
  let s: vec4f = ${c.grid}Raw(vec2i(k, 0));
  let rest: f32 = ${c.u('rest')};
  if (s.z < 0.5) { return vec4f(rest, 0.0, 1.0, rest); }
  let mine: bool = ${axes === 'both' ? 'true' : axes === 'x' ? 'k == 0' : 'k == 1'};
  var x: f32 = s.x;
  var v: f32 = s.y;
  var goal: f32 = s.w;
  if (down && mine) {
    if (was.z > 0.5) { goal = goal + select(hand.y - was.y, hand.x - was.x, k == 0) * ${c.u('gain')}; }
    let heavy: f32 = clamp(${c.u('weight')}, 0.0, 1.0);
    if (heavy < 0.01) {
      v = mix(v, (goal - x) / dt, 0.35);
      x = goal;
    } else {
      // A spring that is a little underdamped: it comes after the hand and overshoots a little.
      let w: f32 = 4.0 / (heavy * 0.35);
      v = v + (w * w * (goal - x) - 2.0 * 0.55 * w * v) * dt;
      x = x + v * dt;
    }
  } else {
    let glide: f32 = ${c.u('glide')};
    v = select(0.0, v * exp(-dt * 3.0 / max(glide, 0.0001)), glide > 0.0);
    let back: f32 = ${c.u('back')};
    if (back > 0.0) {
      let w: f32 = 4.0 / back;
      v = v + (w * w * (rest - x) - 2.0 * 0.6 * w * v) * dt;
    }
    x = x + v * dt;
    goal = x;
  }
  return vec4f(x, v, 1.0, goal);`;
      },
    },
    out: {
      x: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);`,
      y: (c) => `  return vec4f(${c.grid}Raw(vec2i(1, 0)).x);`,
      held: (c) => `  return vec4f(${c.grid}Raw(vec2i(2, 0)).z);`,
      tap: (c) => `  return vec4f(U.time - ${c.grid}Raw(vec2i(3, 0)).y);`,
      speed: (c) => `  return vec4f(length(vec2f(${c.grid}Raw(vec2i(0)).y, ${c.grid}Raw(vec2i(1, 0)).y)));`,
    },
    uses: ['a ring you spin by hand and throw', 'a card you pull aside that swings back'],
  },
  accumulate: {
    moves: true,
    group: 'Simulate', title: 'Accumulate', also: ['Integrate', 'Add up', 'Speed', 'Spin', 'Sum', 'Count up', 'Grow over time'],
    help: 'Adds up the number at "source" over time: 90 at the source is 90 more after every second. A number that says how fast becomes one that says how far, so a level of sound can turn a thing round. ' +
      'It goes back to 0 when something happens in "reset" (see Toggle): with nothing at "source" it then counts the seconds since.',
    in: [
      { name: 'source', default: 'vec4f(1.0)', help: 'how much is added every second (of a field: the number at the middle of the canvas)' },
      { name: 'reset', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level: back to 0' },
    ],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level'], help: 'what "reset" listens to. "event": an age starts again. "level": a number rises above 0.5' },
      start: { v: 0, min: -1000, max: 1000, help: 'where it begins' },
    },
    // x: the sum, y: reset one step ago, z: 1 once it has started
    state: {
      ...MEMO, blends: true,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let r: f32 = ${c.in('reset', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(${c.u('start')}, r, 1.0, 0.0); }
  if (${fires(c, 'r', 's.y')}) { return vec4f(0.0, r, 1.0, 0.0); }
  return vec4f(s.x + ${c.in('source', 'U.grid * 0.5')}.x * U.dt, r, 1.0, 0.0);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
    uses: ['an angle that goes on while a key is down', 'a distance from a speed that changes'],
  },
  // The track of a slider as a node of its own (tracks.js). Without a wire into "time" the runtime works the track
  // out, as it does for every slider; with one the kernels read it from a table.
  keys: {
    moves: true, table: 'value', perPoint: PER_TIME,
    group: 'Generate', title: 'Keys', also: ['Keyframes', 'Animation', 'Track', 'Timeline', 'Play on click'],
    help: 'A number that follows keys, as a node: one animation for as many sliders as you like. Put the keys on "value", in the timeline, or pull the keys of a slider off into this node with the arrow beside its name there. ' +
      'It runs on the clock. Wire the "click" of a Pointer or a Button (the seconds since) into "time" and the same animation plays from its start on every click; before the first click it waits at its first key.',
    in: [{ name: 'time', help: 'what the keys count on, in seconds: 0 is the start of the timeline. The clock when nothing is wired in' }],
    types: { out: 'value' },
    params: {
      value: { v: 0, min: -100000, max: 100000, soft: [0, 1], within: ['min', 'max'], help: 'the number, and where its keys live' },
      min: { tab: 'Advanced', port: false, v: -100000, min: -100000, max: 100000, help: 'a curve between two keys never goes below this' },
      max: { tab: 'Advanced', port: false, v: 100000, min: -100000, max: 100000, help: 'a curve between two keys never goes above this' },
    },
    out: { out: (c) => (c.wired('time') ? `  let t: f32 = ${c.in('time', 'U.grid * 0.5')}.x;
  return vec4f(${c.u('value', c.keysAt('t', 'value', 'min', 'max'))});` : `  return vec4f(${c.u('value')});`) },
    uses: ['the timing of a title', 'a curve of your own that a click plays'],
  },
  // A number that moves by a rule. What is inside depends on its source and shape (modulate.js).
  modulate: {
    moves: true,
    group: 'Generate', title: 'Modulate', also: ['Drive', 'Signal', 'Animate', 'Behavior', 'LFO', 'Trigger', 'Loop', 'Ping-pong', 'Spin', 'Random', 'Expression', 'Pulse', 'Repeat', 'CHOP'],
    help: 'A number that moves by a rule, between "from" and "to": choose what it listens to (the clock, a click, the pointer, the sound, the wheel, any number) and what it makes of that, or write it as an expression. ' +
      'Wire it into a slider. The ~ beside a slider makes the same thing without a node. Dive in to see the small nodes it is made of.',
    in: [{ name: 'value', help: 'for the source "value": the number it listens to' }],
    types: { out: 'value' },
    params: MODULATE, tabs: { [WINDOW]: false },
    out: { out: () => '  return vec4f(0.0);' },
    inside: 'modulate', // made when it is asked for (insideOf in subnet.js),
    uses: ['a size that pulses with sound', 'a wipe that a click starts'],
  },
  hold: {
    group: 'Simulate', title: 'Hold', also: ['Sample and Hold', 'Latch', 'Remember', 'Freeze'],
    help: 'Keeps a number until it is time for a new one. With mode "event" it takes the number at "source" each time something happens in "event" (see Toggle); with "timer" every few seconds. ' +
      'Behind a Wander it makes a random number that changes on every click.',
    in: [
      { name: 'source', help: 'the number to take (of a field: the number at the middle of the canvas)' },
      { name: 'event', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level (mode "event")' },
    ],
    types: { out: 'value' },
    params: {
      mode: { v: 'event', choice: ['event', 'level', 'timer'], help: '"event": an age starts again. "level": a number rises above 0.5. "timer": every few seconds' },
      every: { show: { mode: ['timer'] }, v: 1, min: 0.05, max: 60, help: 'for "timer": seconds between two takes', soft: [0.05, 5] },
    },
    // x: what it holds, y: event one step ago (or the time of the last take), z: 1 once it has started
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let v: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
` + (c.choice('mode') === 'timer' ? `  if (s.z < 0.5 || U.time - s.y >= ${c.u('every')} - 0.0001) { return vec4f(v, U.time, 1.0, 0.0); }
  return s;` : `  let e: f32 = ${c.in('event', 'U.grid * 0.5')}.x;
  if (s.z < 0.5 || ${fires(c, 'e', 's.y')}) { return vec4f(v, e, 1.0, 0.0); }
  return vec4f(s.x, e, 1.0, 0.0);`),
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
    uses: ['a colour that jumps once a second', 'the place of the last click'],
  },
  wave: {
    moves: true,
    version: 2, // 1: the oldest of three waves was gone at once when the next one left
    group: 'Simulate', title: 'Wave 2D', also: ['Water', 'Ripple', 'Wave equation', 'Bounce', 'Spread'],
    help: 'A wave that travels over a distance field, worked out ("calculate") or as a surface that moves like water ("simulate"). Without "age" a new wave leaves every period and the oldest one fades out; with "age" (seconds since it started, for example from Trigger) it is one wave. ' +
      '"front" is the bright edge, "trail" what glows behind it.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'pixels to travel, from Distance' }, { name: 'age', type: 'mono', help: 'seconds since this wave started' }],
    params: { mode: RIPPLE_CHOICES.mode, ...WAVE, bands: { ...WAVE.bands, show: { mode: ['calculate'] } }, bandMix: { ...WAVE.bandMix, show: { mode: ['calculate'] } }, edges: RIPPLE_CHOICES.edges, grid: RIPPLE_CHOICES.grid, gain: RIPPLE_CHOICES.gain },
    out: {
      front: (c) => `  return vec4f(${waveBoth(c)}(p).x);`,
      trail: (c) => `  return vec4f(${waveBoth(c)}(p).y);`,
    },
    // What you see when you dive in: the same sum, as four small nodes. It
    // gives the very numbers of the kernel above (which a node keeps using when
    // it says dense: true; the test graph 'wavedense' holds the two side by side).
    inside: {
      nodes: {
        in: { type: 'subin', x: 40, y: 150, ports: [{ name: 'distance', help: 'pixels to travel, from Distance' }, { name: 'age', help: 'seconds since this wave started' }], knobs: WAVE_KNOBS },
        clock: { type: 'waveclock', x: 340, y: 20, ports: ['speed', 'period'] },
        falloff: { type: 'wavefalloff', x: 340, y: 330, ports: ['reach', 'period'] },
        front: { type: 'wavefront', x: 640, y: 20, ports: ['front'] },
        trail: { type: 'wavetrail', x: 640, y: 330, ports: ['trail', 'bands', 'bandMix'] },
        out: { type: 'subout', x: 940, y: 180, ports: [{ name: 'front' }, { name: 'trail' }] },
      },
      wires: [
        { from: ['in', 'distance'], to: ['clock', 'distance'] }, { from: ['in', 'age'], to: ['clock', 'age'] },
        { from: ['in', 'speed'], to: ['clock', 'p:speed'] }, { from: ['in', 'period'], to: ['clock', 'p:period'] },
        { from: ['in', 'distance'], to: ['falloff', 'distance'] }, { from: ['clock', 'ages'], to: ['falloff', 'ages'] }, { from: ['in', 'reach'], to: ['falloff', 'p:reach'] }, { from: ['in', 'period'], to: ['falloff', 'p:period'] },
        { from: ['clock', 'ages'], to: ['front', 'ages'] }, { from: ['falloff', 'strength'], to: ['front', 'strength'] }, { from: ['in', 'front'], to: ['front', 'p:front'] },
        { from: ['clock', 'ages'], to: ['trail', 'ages'] }, { from: ['falloff', 'strength'], to: ['trail', 'strength'] },
        { from: ['in', 'trail'], to: ['trail', 'p:trail'] }, { from: ['in', 'bands'], to: ['trail', 'p:bands'] }, { from: ['in', 'bandMix'], to: ['trail', 'p:bandMix'] },
        { from: ['front', 'front'], to: ['out', 'front'] }, { from: ['trail', 'trail'], to: ['out', 'trail'] },
      ],
    },
    uses: ['a ring from every click', 'a light that runs through a maze'],
  },
  // The four small nodes inside Wave. They come with it, so the shelf does not list them.
  waveclock: {
    moves: true, hidden: true,
    group: 'Simulate', title: 'Wave clock',
    help: 'How long ago each wave passed a place, in seconds: its age there. Without "age" a new wave leaves every period and the last four count; ' +
      'with "age" it is one wave. A wave that is not there yet has a negative age. With "period" at 0 it is one wave that never stops.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'pixels to travel, from Distance' }, { name: 'age', type: 'mono', help: 'seconds since this wave started' }],
    types: { ages: 'vector' },
    params: { speed: WAVE.speed, period: WAVE.period },
    out: { ages: (c) => {
      const lag = `d / max(${c.u('speed')}, 0.01)`;
      if (c.wired('age')) return `  let d: f32 = ${c.in('distance')}.x;
  return vec4f(${c.in('age')}.x - ${lag}, -1.0, -1.0, -1.0);`;
      // The same loop as the kernel of Wave, on purpose: written out as
      // lines the WebGL2 compiler rounds the ages differently in the last bit.
      return `  let d: f32 = ${c.in('distance')}.x;
  if (${c.u('period')} <= 0.0) { return vec4f(U.time - ${lag}, -1.0, -1.0, ${HELD}); }
  let period: f32 = max(${c.u('period')}, 0.05);
  let last: f32 = floor(U.time / period);
  var a: vec4f = vec4f(-1.0);
  for (var k: i32 = 0; k < 4; k++) {
    let j: f32 = last - f32(k);
    if (j < 0.0) { continue; }
    let age: f32 = U.time - j * period - ${lag};
    if (k == 0) { a.x = age; } else if (k == 1) { a.y = age; } else if (k == 2) { a.z = age; } else { a.w = age; }
  }
  return a;`;
    } },
  },
  wavefalloff: {
    hidden: true, moves: true,
    group: 'Simulate', title: 'Falloff',
    help: 'How strong each wave still is at a place: it fades with the distance it travelled, and fades in just after it arrives. The oldest of four waves fades out until the next one leaves.',
    in: [{ name: 'distance', type: 'mono', label: 'distance', default: `vec4f(${UNREACHED})`, help: 'pixels to travel, from Distance' }, { name: 'ages', type: 'vector', help: 'from Wave clock' }],
    types: { strength: 'vector' },
    params: {
      reach: WAVE.reach,
      // 0 for a Wave that was opened before there was a fourth one: it stays as it was.
      period: { v: 0, min: 0, max: 15, help: 'seconds between waves, the same as on Wave clock: the time in which the oldest wave fades out; 0 leaves that wave out' },
    },
    out: { strength: (c) => {
      const one = (k) => `select(0.0, far * smoothstep(0.0, 0.03, a.${k}), a.${k} >= 0.0)`;
      return `  let d: f32 = ${c.in('distance')}.x;
  let a: vec4f = ${c.in('ages')};
  if (d >= 100000.0) { return vec4f(0.0); }
  let far: f32 = exp(-d / max(${c.u('reach')}, 1.0));
  var part: f32 = 0.0;
  if (${c.u('period')} > 0.0) { let period: f32 = max(${c.u('period')}, 0.05); part = ${WAVE_GOES('period')}; }
  return vec4f(${one('x')}, ${one('y')}, ${one('z')}, ${one('w')} * part);`;
    } },
  },
  wavefront: {
    hidden: true,
    group: 'Simulate', title: 'Wave front',
    help: 'The bright edge of each wave: it starts at 1 where the wave arrives and dies away in "front" seconds.',
    in: [{ name: 'ages', type: 'vector', help: 'from Wave clock' }, { name: 'strength', type: 'vector', help: 'from Falloff' }],
    types: { front: 'mono' },
    params: { front: WAVE.front },
    out: { front: (c) => {
      const one = (k) => `  e = e + select(0.0, exp(-a.${k} / max(${c.u('front')}, 0.001)), a.${k} >= 0.0) * s.${k};`;
      return `  let a: vec4f = ${c.in('ages')};
  let s: vec4f = ${c.in('strength')};
  if (${IS_HELD}) {
    let span: f32 = ${HELD_SPAN(c.u('front'))};
    let since: f32 = a.x - floor(a.x / span) * span;
    return vec4f(select(0.0, exp(-since / max(${c.u('front')}, 0.001)) * smoothstep(0.0, 0.03, since), a.x >= 0.0) * s.x);
  }
  var e: f32 = 0.0;
${['x', 'y', 'z', 'w'].map(one).join('\n')}
  return vec4f(e);`;
    } },
  },
  wavetrail: {
    hidden: true,
    group: 'Simulate', title: 'Wave trail',
    help: 'What glows behind each wave: it dies away in "trail" seconds, in bands that travel along.',
    in: [{ name: 'ages', type: 'vector', help: 'from Wave clock' }, { name: 'strength', type: 'vector', help: 'from Falloff' }],
    types: { trail: 'mono' },
    params: { trail: WAVE.trail, bands: WAVE.bands, bandMix: WAVE.bandMix },
    out: { trail: (c) => {
      const one = (k) => `  e = e + select(0.0, exp(-a.${k} / max(${c.u('trail')}, 0.001)) * mix(1.0, pow(0.5 + 0.5 * cos(6.2831853 * a.${k} * ${c.u('bands')}), 2.5), ${c.u('bandMix')}), a.${k} >= 0.0) * s.${k};`;
      return `  let a: vec4f = ${c.in('ages')};
  let s: vec4f = ${c.in('strength')};
  if (${IS_HELD}) { return vec4f(mix(1.0, pow(0.5 + 0.5 * cos(6.2831853 * a.x * ${c.u('bands')}), 2.5), ${c.u('bandMix')}) * s.x); }
  var e: f32 = 0.0;
${['x', 'y', 'z', 'w'].map(one).join('\n')}
  return vec4f(e);`;
    } },
  },
};
