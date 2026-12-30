// bbops live — holding on to what is in a picture, without a model: Point Tracker and Blob Tracker.
//
//   Point Tracker   sits on a detail of a picture and stays on it (a sticker, a corner of a window, an eye)
//   Blob Tracker    finds what is bright, dark, of a colour or moving, and gives each one a box and a number
//
// The sums are in core/pixeltrack.js, on the processor, so both work on WebGPU and WebGL2 and nothing is downloaded.
// core/pixeltrackers.js runs them beside the frames. What it finds is one small table per node, of PIX_W by PIX_ROWS:
//
//   row 0   x, y (parts of the canvas), seen (0 to 1), 1 when it is held right now
//   row 1   its number, width, height (parts of the canvas), its area (part of the canvas)
//   row 2   its speed along x and y (parts of the canvas a second), its age in seconds
//   row 3   of all together: how they moved as x, y (% of the canvas), turn (degrees) and scale; then how many there are
//
// The picture they look at is made by a pass of the graph as well (seesOf): one number per pixel, and beside it where the
// mask is. With points wired in, the first row of it holds the places of those points.
import { LUMA } from '../core/colour.js';

export const PIX_W = 256, PIX_ROWS = 4;
export const PIX_SIDE = { small: 320, normal: 640, large: 960 }; // the longest side of the picture they look at
const MOST = PIX_W;

// The places someone clicked, one a line: x and y in % of the canvas, and the step of the timeline it was in.
export function readPlaces(text) {
  return String(text ?? '').split(/[\n;]/).map((l) => l.trim().split(/[\s,]+/).map(Number)).filter((q) => q.length >= 2 && q.slice(0, 3).every(Number.isFinite)).slice(0, MOST).map(([x, y, step = 0]) => ({ x, y, at: Math.max(0, Math.round(step)) }));
}
export const writePlaces = (list) => list.map((q) => `${+q.x.toFixed(2)} ${+q.y.toFixed(2)} ${q.at}`).join('\n');

const raw = (c, x, row) => `${c.track()}Raw(vec2i(${x}, ${row}))`;
const which = (c) => `i32(clamp(${c.u('which')}, 1.0, ${MOST}.0) - 0.5)`;
const together = (k) => (c) => `  return vec4f(${raw(c, '0', 3)}.${k});`;
const GREY = LUMA;

// What the node looks at, as kernel text for the place q: a vec2f of the number and the mask.
const masked = (c, q) => (c.wired('mask') ? `${c.in('mask', q)}.x` : '1.0');
const SEES = {
  point: (c, q) => `vec2f(dot(${c.in('source', q)}.rgb, ${GREY}), ${masked(c, q)})`,
  blob: (c, q) => { const s = c.in('source', q); return `vec2f(${{ dark: `1.0 - dot(${s}.rgb, ${GREY})`, 'a colour': `1.0 - min(length(${s}.rgb - ${c.u('pick')}) / 0.9, 1.0)` }[c.choice('looks')] || `dot(${s}.rgb, ${GREY})`}, ${masked(c, q)})`; },
};
// The whole pass: a square grid of "side" places, the canvas fitted in it from the corner, the mean of four places for each.
export function seesOf(c, kind, side) {
  const seeds = kind === 'point' && c.choice('choose') === 'wired in', see = SEES[kind];
  return `${seeds ? `  if (c.y == 0) {
    if (c.x >= ${PIX_W} || u32(max(c.x, 0)) >= ${c.many('points')}) { return vec4f(0.0); }
    let q: Point = ${c.pts('points')}(u32(c.x));
    return vec4f(q.pos.xy * U.cell / U.view, select(0.0, 1.0, q.size > 0.0), 0.0);
  }
` : ''}  let k: f32 = max(U.view.x, U.view.y) / (${side}.0 * U.cell);
  let p: vec2f = vec2f(c${seeds ? ' - vec2i(0, 1)' : ''}) * k;
  if (p.x * U.cell >= U.view.x || p.y * U.cell >= U.view.y) { return vec4f(0.0); }
  return vec4f((${['0.25, 0.25', '0.75, 0.25', '0.25, 0.75', '0.75, 0.75'].map((o) => see(c, `(p + vec2f(${o}) * k)`)).join(' + ')}) * 0.25, 0.0, 0.0);`;
}

const points = (own) => (c) => c.lib('nopoint') && `  if (i >= ${MOST}u) { return noPoint(i); }
  let at: vec4f = ${raw(c, 'i32(i)', 0)};
  if (at.z <= 0.0) { return noPoint(i); }
  let own: vec4f = ${raw(c, 'i32(i)', 1)};
  let went: vec4f = ${raw(c, 'i32(i)', 2)};
  let full: vec2f = U.view / U.cell;
  ${own ? 'var' : 'let'} r: Point = mkPoint(vec3f(at.xy * full, 0.0), went.z, vec3f(went.xy * full, 0.0), 0.0, vec4f(${c.u('colour')}, 1.0) * at.z, ${c.u('size')}, 0.0, own.x, ${own ? 'own.y * U.view.x' : 'at.z'});
${own ? '  r.c = own.z * U.view.y;\n  r.d = at.z;\n' : ''}  return r;`;
const picture = (c) => (c.choice('sync') === 'on' && !String(c.choice('track')).trim() ? `  return ${c.seenPicture()}(p);` : `  return ${c.in('source')};`);

const SOURCE = { name: 'source', type: 'color', help: 'the picture to look at: a Film In, a Camera In or anything else' };
const MASK = { name: 'mask', type: 'mono', aside: true, default: 'vec4f(1.0)' };
const COMMON = {
  sync: { tab: 'Tracking', v: 'on', fixed: true, choice: ['on', 'off'], help: 'for the output "picture": it waits for the tracker, so what you put on a detail lies exactly on it. "off" gives the newest picture, a moment ahead of the points (for a mirror or a game). In a render both are always of the same moment' },
  quality: { tab: 'Tracking', v: 'normal', fixed: true, choice: Object.keys(PIX_SIDE), help: 'how large the picture is that it looks at: 320, 640 or 960 pixels on its longest side. Larger is more exact and sees smaller things, and takes longer' },
  hold: { tab: 'Tracking', v: 0.5, min: 0, max: 10, soft: [0, 2], wire: false, port: false, help: 'how many seconds something that is lost stays before it fades' },
  fade: { tab: 'Tracking', v: 0.3, min: 0, max: 10, soft: [0, 2], wire: false, port: false, help: 'how many seconds it then takes to go: "seen" slides from 1 to 0' },
};
const POINT = {
  size: { tab: 'Point', v: 4, min: 0, max: 200, soft: [0.5, 20], px: true, help: 'radius of a point, in pixels' },
  colour: { tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of the points; it fades with "seen"' },
  track: { v: '', hidden: true, text: true, asset: true, help: 'the saved track (core/trackfile.js)' },
};
const WHICH = (what) => ({ tab: 'Numbers', v: 1, min: 1, max: MOST, soft: [1, 16], step: 1, wire: false, port: false, help: `which ${what} "pos" and "seen" are about` });
const ABOUT = ' It runs on this computer and needs no download. While a film plays the track is provisional; press Track in its panel and it goes through the film once, so every picture is right and the track is kept in the project. Of a camera you can record a take.';
const NUM = (row, k) => (c) => `  return vec4f(${raw(c, which(c), row)}.${k});`;
const POS = (c) => `  let q: vec4f = ${raw(c, which(c), 0)};\n  return vec4f(q.xy, 0.0, 0.0);`;

const tracker = (kind, def) => ({ ...def, group: 'Input', mask: false, model: kind, tracks: kind, panel: 'track', tabs: { Tracking: false, Numbers: false, Point: false } });

const pointTracker = tracker('point', {
  title: 'Point Tracker', gizmo: { kind: 'places' }, also: ['Track', 'Motion tracking', 'Pixel tracker', 'Lucas Kanade', 'Stabilise', 'Stabilize', 'Match move', 'Feature', 'Corner', 'Optical tracking', 'BB Pixel Tracker'],
  help: 'Puts points on details of a picture and keeps them there. Click on the picture to place one, on something with a corner in it: a sticker, a window, a letter. Wire "pos" into a Shape or a Light and it sticks to the thing. ' +
    '"x", "y", "turn" and "scale" say how all points moved together since the start: into a Transform of the same names they carry a picture along, or hold the film still ("motion"). ' +
    'A point that is hidden for a moment goes along with the others and is found again with its own number.' + ABOUT,
  uses: ['a light or a label that sticks to something in a film', 'a shaky film that has to stand still'],
  in: [SOURCE, { ...MASK, help: 'where it looks for points by itself ("choose" on "found")' }, { name: 'points', type: 'points', aside: true, help: 'where the points begin, for "choose" on "wired in": a Point Pattern makes a grid that sticks to what is in the picture. One that is lost for good begins again at its place' }],
  types: { points: 'points', pos: 'vector', seen: 'value', x: 'value', y: 'value', turn: 'value', scale: 'value', picture: 'color' },
  count: (get, count) => (get('choose') === 'by hand' ? readPlaces(get('places')).length : get('choose') === 'wired in' ? Math.min(MOST, count('points')) : Math.round(+get('many'))),
  names: () => [{ name: 'id', slot: 'a' }, { name: 'seen', slot: 'b' }],
  params: {
    choose: { v: 'by hand', fixed: true, choice: ['by hand', 'found', 'wired in'], help: '"by hand": the places you click in the picture. "found": it looks for good details itself, and for new ones when some are gone. "wired in": it begins at the points in "points"' },
    places: { v: '', show: { choose: ['by hand'] }, text: true, lines: true, asset: true, fixed: true, help: 'one place a line: x and y in % of the canvas, and the step of the timeline (60 a second) in which it is there. Click in the picture to add one, drag to move it, double-click to take it away' },
    many: { v: 32, show: { choose: ['found'] }, min: 1, max: MOST, soft: [1, 100], step: 1, wire: false, port: false, fixed: true, help: 'how many points at most' },
    apart: { v: 6, show: { choose: ['found'] }, min: 1, max: 50, soft: [2, 20], wire: false, port: false, help: 'the least distance between two of them, in % of the canvas height' },
    motion: { v: 'follow', choice: ['follow', 'hold still'], help: 'for "x", "y", "turn" and "scale", on a Transform: "follow" moves a picture along with what is tracked, "hold still" moves the film the other way, so what is tracked stands still' },
    snap: { tab: 'Tracking', v: 'on', show: { choose: ['by hand'] }, fixed: true, choice: ['on', 'off'], help: 'a place you click goes to the strongest detail within a few pixels: that holds better than a bare spot' },
    match: { tab: 'Tracking', v: 0.6, min: 0.2, max: 0.98, wire: false, port: false, help: 'how much a point has to look like it did at first. Higher lets go sooner, and never slides on to something else; lower holds longer' },
    smooth: { tab: 'Tracking', v: 0, min: 0, max: 1, wire: false, port: false, help: 'takes the trembling out. Live it then lags a little behind; a saved track does not' },
    ...COMMON, which: WHICH('point'), ...POINT,
  },
  out: {
    points: points(false), pos: POS, seen: NUM(0, 'z'), x: together('x'), y: together('y'), turn: together('z'), scale: together('w'), picture,
  },
});

const blobTracker = tracker('blob', {
  title: 'Blob Tracker', also: ['Blobs', 'Track', 'Pixel tracker', 'BB Pixel Tracker', 'Boxes', 'Bounding box', 'Tracked Labels', 'Contours', 'People', 'Motion detection', 'Kinect', 'Surveillance'],
  help: 'Finds things in a picture and gives every one a point in its middle, with its own number and the size of its box: what is bright, dark, of a colour, or what moves. ' +
    'Wire "points" into "data" of a Text for words that go along ("{id}", "{area:0.0}", "{speed:0}"), into a Curve Duplicate on "their size" for boxes, or into Render Points. Two that pass each other keep their numbers, and one that is away for a moment gets its own back.' + ABOUT,
  uses: ['boxes with text around whoever walks by', 'a row of lamps that light up where something moves'],
  in: [SOURCE, { ...MASK, help: 'where it looks: what lies outside it is no blob' }],
  types: { points: 'points', pos: 'vector', seen: 'value', count: 'value', picture: 'color' },
  count: (get) => Math.round(+get('many')),
  names: () => [{ name: 'id', slot: 'a' }, { name: 'width', slot: 'b' }, { name: 'height', slot: 'c' }, { name: 'seen', slot: 'd' }],
  params: {
    looks: { v: 'what moves', label: 'look for', fixed: true, choice: ['bright', 'dark', 'a colour', 'what moves'], help: 'what counts as something. "what moves" learns what the picture mostly looks like and finds what differs from it: for a camera that stands still' },
    pick: { v: [1.0, 0.2, 0.1], show: { looks: ['a colour'] }, help: 'the colour to look for' },
    threshold: { v: 0.25, min: 0, max: 1, wire: false, port: false, help: 'how bright, dark, near the colour or different it has to be. Lower finds more. For "bright" and "dark" 0.5 is the middle' },
    learn: { v: 4, show: { looks: ['what moves'] }, min: 0.1, max: 120, soft: [0.5, 20], wire: false, port: false, help: 'how many seconds until something that stands still is a part of the background' },
    many: { v: 8, min: 1, max: MOST, soft: [1, 32], step: 1, wire: false, port: false, fixed: true, help: 'how many at most; the largest go first, but one that has a number keeps it' },
    smallest: { v: 6, min: 0, max: 100, soft: [0, 30], wire: false, port: false, help: 'the size something has at least, in % of the canvas height (the side of a square as large as it is)' },
    largest: { v: 100, min: 0, max: 200, soft: [5, 200], wire: false, port: false, help: 'the size it has at most, in % of the canvas height' },
    join: { v: 3, min: 0, max: 50, soft: [0, 20], wire: false, port: false, help: 'parts nearer to each other than this are one thing, in % of the canvas height: a person in pieces becomes a person' },
    reach: { tab: 'Tracking', v: 12, min: 1, max: 100, soft: [2, 40], wire: false, port: false, help: 'how far something can go from one picture to the next and still be the same, in % of the canvas height' },
    smooth: { tab: 'Tracking', v: 0.3, min: 0, max: 1, wire: false, port: false, help: 'keeps the boxes calm: what stands still comes to rest, and what moves fast hardly lags behind' },
    ...COMMON, which: WHICH('blob'), ...POINT,
  },
  out: {
    points: points(true), pos: POS, seen: NUM(0, 'z'), count: (c) => `  return vec4f(${raw(c, '1', 3)}.x);`, picture,
  },
});

export const PIXEL_NODES = { pointtracker: pointTracker, blobtracker: blobTracker };
