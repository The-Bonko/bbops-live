// bbops live — hands and faces in a picture, as points: Hand Tracker and Face Tracker.
//
// The same models as BB Body Track of bbops, and the same numbering: 21 joints for a hand and 478 places for a face,
// in the order of MediaPipe. core/trackers.js runs the model beside the frames, on the processor, so this works on
// both backends. What it finds is one small table per node (TRACK_GRID), and the kernels here only read that:
//
//   rows 0 to 15   the points, 256 next to each other, two rows of texels for each:
//                  x, y (parts of the canvas), z (parts of its width, towards you), 1 when it is seen
//                  path, along, joint, which hand or face
//   row 16         the numbers, 8 texels for every hand or face (see HAND_NUMBERS and FACE_NUMBERS)

export const TRACK_W = 256, TRACK_ROWS = 16, TRACK_GRID = [TRACK_W, TRACK_ROWS + 1];
export const TRACK_SIDE = { small: 320, normal: 640, large: 960 }; // the longest side of the picture the model sees
export const JOINTS = { hand: 21, face: 478, body: 33 };
export const TRACK_MASK = 256; // the mask of a Body Tracker: this many cells each way, over the whole picture

// The lines of a hand: wrist to thumb, wrist to index finger, the three others, the side of the palm, the knuckles.
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];
const CONTOURS = [
  [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10], // the outline
  [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61], // the lips, outside and inside
  [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 78],
  [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466, 263], // the left eye
  [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 33], // the right eye
  [276, 283, 282, 295, 285], // the left eyebrow
  [300, 293, 334, 296, 336],
  [46, 53, 52, 65, 55], // the right eyebrow
  [70, 63, 105, 66, 107],
  [474, 475, 476, 477, 474], // the irises
  [469, 470, 471, 472, 469],
  [168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 97, 98, 64, 48, 115, 220, 45, 4, 275, 440, 344, 278, 294, 327, 326, 2], // the nose
];
const KEYS = [1, 152, 10, 33, 133, 362, 263, 61, 291, 13, 14, 234, 454, 70, 300, 468, 473]; // nose, chin, forehead, corners of the eyes and the mouth, lips, sides, brows, irises
const TIPS = [4, 8, 12, 16, 20];
// The lines of a body (the 33 places of MediaPipe Pose): hand to hand over the shoulders, each side from shoulder to toe, the hips, and ear to ear over the nose.
const LIMBS = [[19, 15, 13, 11, 12, 14, 16, 20], [11, 23, 25, 27, 31], [12, 24, 26, 28, 32], [23, 24], [7, 2, 0, 5, 8]];
const ENDS = [0, 15, 16, 27, 28]; // nose, wrists, ankles

// What a node gives for one hand or face: [{ joint, path, along }], a row each.
const single = (list) => list.map((joint, k) => ({ joint, path: k, along: 0 }));
const inLines = (lines) => lines.flatMap((l, path) => l.map((joint, k) => ({ joint, path, along: k / (l.length - 1) })));
const upTo = (n) => Array.from({ length: n }, (_, i) => i);
export const ROWS = {
  hand: { bones: inLines(BONES), joints: single(upTo(21)), fingertips: single(TIPS) },
  face: { contours: inLines(CONTOURS), all: single(upTo(478)), 'key points': single(KEYS) },
  body: { bones: inLines(LIMBS), joints: single(upTo(33)), ends: single(ENDS) },
};
// So every line of every hand or face has a number of its own.
export const PATHS = { hand: BONES.length, face: CONTOURS.length, body: LIMBS.length };

export const EXPRESSIONS = ['browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight', 'eyeBlinkLeft', 'eyeBlinkRight',
  'eyeLookDownLeft', 'eyeLookDownRight', 'eyeLookInLeft', 'eyeLookInRight', 'eyeLookOutLeft', 'eyeLookOutRight', 'eyeLookUpLeft', 'eyeLookUpRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawOpen', 'jawRight', 'mouthClose', 'mouthDimpleLeft', 'mouthDimpleRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthFunnel', 'mouthLeft', 'mouthLowerDownLeft', 'mouthLowerDownRight',
  'mouthPressLeft', 'mouthPressRight', 'mouthPucker', 'mouthRight', 'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper', 'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight', 'noseSneerLeft', 'noseSneerRight'];

// The place of a number in the 8 texels of a hand or face: which texel, and which of its four.
export const HAND_NUMBERS = { x: [0, 0], y: [0, 1], down: [0, 2], open: [0, 3], click: [1, 0], release: [1, 1], seen: [1, 2], fingers: [1, 3], tipx: [2, 0], tipy: [2, 1], size: [2, 2] };
export const FACE_NUMBERS = { x: [0, 0], y: [0, 1], seen: [0, 2], size: [0, 3], turn: [1, 0], tilt: [1, 1], roll: [1, 2], expression: [1, 3], mouth: [2, 0], smile: [2, 1], blink: [2, 2], brows: [2, 3] };

export const BODY_NUMBERS = { x: [0, 0], y: [0, 1], seen: [0, 2], size: [0, 3], headx: [1, 0], heady: [1, 1], leftx: [2, 0], lefty: [2, 1], rightx: [3, 0], righty: [3, 1], arms: [4, 0], lean: [4, 1] };

const texel = (c, k) => `${c.track()}Raw(vec2i(i32(clamp(${c.u('which')}, 1.0, 4.0) - 0.5) * 8 + ${k}, ${TRACK_ROWS}))`;
const num = (list, name) => (c) => `  return vec4f(${texel(c, list[name][0])}.${'xyzw'[list[name][1]]});`;
const spot = (list, x) => (c) => `  let q: vec4f = ${texel(c, list[x][0])};\n  return vec4f(q.${'xyzw'[list[x][1]]}, q.${'xyzw'[list[x][1] + 1]}, 0.0, 0.0);`;
const since = (list, name) => (c) => `  return vec4f(U.time - ${texel(c, list[name][0])}.${'xyzw'[list[name][1]]});`;

const points = (c) => c.lib('nopoint') && `  let at: vec2i = vec2i(i32(i % ${TRACK_W}u), i32(i / ${TRACK_W}u) * 2);
  if (at.y >= ${TRACK_ROWS}) { return noPoint(i); }
  let q: vec4f = ${c.track()}Raw(at);
  let own: vec4f = ${c.track()}Raw(at + vec2i(0, 1));
  let full: vec2f = U.view / U.cell;
  var r: Point = mkPoint(vec3f(q.xy * full, q.z * full.x * ${c.u('depth')}), 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')}, 1.0), select(0.0, ${c.u('size')}, q.w > 0.5)${lifts(c) ? ' * own.y' : ''}, 0.0, own.x, own.y);
  r.c = own.z;
  r.d = own.w;
  return r;`;

// Hand Tracker on "fingertips" with "bent: lifts": a tip is only as large as its finger is stretched out (size 0 is a lifted brush).
const lifts = (c) => c.choice('points') === 'fingertips' && c.choice('bent') === 'lifts'; // (only the Hand Tracker has fingertips)

const IN = [{ name: 'source', type: 'color', help: 'the picture to look at: a Camera In, a Film In, an Image or anything else' }];
const LOOK = {
  quality: { tab: 'Tracking', v: 'normal', fixed: true, choice: Object.keys(TRACK_SIDE), help: 'how large the picture is that the model sees: 320, 640 or 960 pixels on its longest side. Larger finds what is further away and takes longer' },
  rate: { tab: 'Tracking', v: 30, min: 1, max: 60, step: 1, wire: false, port: false, help: 'how many times per second it looks at most, live. A render looks at every picture' },
  smooth: { tab: 'Tracking', v: 0.3, min: 0, max: 1, wire: false, port: false, help: 'takes the trembling out: what stands still comes to rest, and what moves fast hardly lags behind. 0 is what the model says' },
  hold: { tab: 'Tracking', v: 0.1, min: 0, max: 2, soft: [0, 0.5], wire: false, port: false, help: 'how long something stays where it was when the model loses it, in seconds, so it does not flicker' },
};
const POINT = {
  size: { tab: 'Point', v: 4, min: 0, max: 200, soft: [0.5, 20], px: true, help: 'radius of a point, in pixels' },
  colour: { tab: 'Point', v: [1.0, 1.0, 1.0], help: 'the colour of the points, and of the lines a Render Lines draws through them' },
  depth: { tab: 'Point', v: 1, min: 0, max: 5, soft: [0, 2], help: 'how deep the points lie, for a Camera: 1 is as the model sees it, 0 is flat' },
};
const MANY = ['1', '2', '3', '4'];
const which = (what) => ({ tab: 'Numbers', v: 1, min: 1, max: 4, step: 1, wire: false, port: false, help: `which ${what} the numbers are about (every output but "points")` });
const ABOUT = 'The model (MediaPipe, as in BB Body Track) runs on this computer: no picture leaves it. It is downloaded once, after you press the button below. It works on WebGPU and WebGL2. ' +
  'Live the points are of the newest picture it has looked at, so they come a moment later than the picture; a render waits for every picture.';
const order = (one, more) => ({ tab: 'Tracking', v: one, fixed: true, choice: [one, ...more] });

const tracker = (kind, def) => ({
  ...def, group: 'Input', mask: false, model: kind, tracks: kind, panel: 'model', in: IN,
  count: (get) => +get('many') * ROWS[kind][get('points')].length,
  names: (get) => [...(get('points') === Object.keys(ROWS[kind])[0] ? [{ name: 'path', slot: 'a' }, { name: 'along', slot: 'b' }] : kind === 'hand' && get('points') === 'fingertips' ? [{ name: 'stretched', slot: 'b' }] : []), { name: 'joint', slot: 'c' }, { name: kind, slot: 'd' }],
});

const handTracker = tracker('hand', {
  title: 'Hand Tracker', also: ['Hands', 'Fingers', 'Pinch', 'MediaPipe', 'Body Track', 'Landmarks', 'Gesture', 'Webcam', 'Leap', 'AI', 'Model'],
  help: 'Finds hands in a picture and gives their joints as points. Wire "points" into Render Lines for the bones and into Render Points for the joints. ' +
    'A pinch of thumb and index finger works as a mouse button in the air: "pos" is where it is, "down" is 1 while they touch, and "click" and "release" go into a Toggle or a Counter. ' + ABOUT,
  types: { points: 'points', pos: 'vector', tip: 'vector', down: 'value', click: 'value', release: 'value', open: 'value', fingers: 'value', seen: 'value' },
  params: {
    points: { v: 'bones', fixed: true, choice: Object.keys(ROWS.hand), help: '"bones" gives the joints in the order of the lines of a hand, for Render Lines (a joint where lines meet comes more than once); "joints" gives each of the 21 once; "fingertips" the five tips, each with "stretched": 0 for a finger bent into the palm, 1 for one stretched out. Each point knows its "joint" (0 is the wrist, 4, 8, 12, 16 and 20 are the tips) and its "hand"' },
    bent: { tab: 'Point', v: 'paints', fixed: true, choice: ['paints', 'lifts'], when: { points: ['fingertips'] }, help: 'for "fingertips": what a finger bent into the palm does. "lifts": a tip is only as large as its finger is stretched out, so a fist lifts every brush and one finger draws one line; "paints": every tip keeps its size' },
    many: { v: '2', fixed: true, choice: MANY, help: 'how many hands it looks for' },
    which: which('hand'),
    pinch: { tab: 'Numbers', v: 0.3, min: 0.05, max: 1, soft: [0.1, 0.6], wire: false, port: false, help: 'how near thumb and index finger have to be for a pinch, as a part of the palm. They let go a little further apart, so it does not flutter' },
    order: { ...order('by side', ['left to right']), help: 'which hand is the first. "by side": the left hand is 1 and the right hand is 2, also when there is only one; "left to right" goes by their place in the picture' },
    swap: { tab: 'Tracking', v: 'off', fixed: true, choice: ['off', 'on'], help: 'for "by side": trades left and right. It expects a picture as in a mirror, as Camera In gives it; turn this on for a film that is not mirrored' },
    ...LOOK, ...POINT,
  },
  out: {
    points, pos: spot(HAND_NUMBERS, 'x'), tip: spot(HAND_NUMBERS, 'tipx'), down: num(HAND_NUMBERS, 'down'), click: since(HAND_NUMBERS, 'click'), release: since(HAND_NUMBERS, 'release'),
    open: num(HAND_NUMBERS, 'open'), fingers: num(HAND_NUMBERS, 'fingers'), seen: num(HAND_NUMBERS, 'seen'),
  },
  uses: ['a light you hold between your fingers', 'a screen that nobody has to touch'],
});

const faceTracker = tracker('face', {
  title: 'Face Tracker', also: ['Face', 'Head', 'Eyes', 'Mouth', 'Smile', 'Blink', 'MediaPipe', 'Body Track', 'Landmarks', 'Face mesh', 'Expression', 'Blendshapes', 'Webcam', 'AI', 'Model'],
  help: 'Finds faces in a picture and gives their places as points. Wire "points" into Render Lines for the outline, the eyes and the mouth, or set "points" to all for the 478 places of the whole face. ' +
    '"mouth", "smile", "blink" and "brows" run from 0 to 1, "turn", "tilt" and "roll" say in degrees how the head is held in the picture (turn: the nose to the right, tilt: the chin up, roll: clockwise), and "pos" is the tip of the nose. ' + ABOUT,
  types: { points: 'points', pos: 'vector', mouth: 'value', smile: 'value', blink: 'value', brows: 'value', turn: 'value', tilt: 'value', roll: 'value', expression: 'value', size: 'value', seen: 'value' },
  params: {
    points: { v: 'contours', fixed: true, choice: Object.keys(ROWS.face), help: '"contours" gives the points of the outline, lips, eyes, eyebrows, irises and nose in the order of their lines, for Render Lines; "all" gives the 478 places; "key points" the 17 that say most. Each point knows its "joint" (the number of its place) and its "face"' },
    many: { v: '1', fixed: true, choice: MANY, help: 'how many faces it looks for; more than one takes longer. The first is the one furthest to the left' },
    which: which('face'),
    expression: { tab: 'Numbers', v: 'jawOpen', fixed: true, choice: EXPRESSIONS, help: 'which of the 51 parts of an expression the output "expression" gives, from 0 to 1' },
    ...LOOK, ...POINT, size: { ...POINT.size, v: 2 },
  },
  out: {
    points, pos: spot(FACE_NUMBERS, 'x'), ...Object.fromEntries(['mouth', 'smile', 'blink', 'brows', 'turn', 'tilt', 'roll', 'expression', 'size', 'seen'].map((k) => [k, num(FACE_NUMBERS, k)])),
  },
  uses: ['a mask that follows a face', 'a title that opens when someone smiles'],
});

// The mask: mixed between its cells, over the whole canvas.
const maskOut = (c) => { const g = c.trackMask(); return `  let q: vec2f = p / U.grid * ${TRACK_MASK}.0 - 0.5;
  let a: vec2i = vec2i(floor(q));
  let f: vec2f = fract(q);
  let last: vec2i = vec2i(${TRACK_MASK - 1});
  let v: f32 = mix(mix(${g}Raw(clamp(a, vec2i(0), last)).x, ${g}Raw(clamp(a + vec2i(1, 0), vec2i(0), last)).x, f.x), mix(${g}Raw(clamp(a + vec2i(0, 1), vec2i(0), last)).x, ${g}Raw(clamp(a + vec2i(1, 1), vec2i(0), last)).x, f.x), f.y);
  return vec4f(smoothstep(0.5 - ${c.u('edge')} * 0.5, 0.5 + ${c.u('edge')} * 0.5, v));`; };

const bodyTracker = tracker('body', {
  title: 'Body Tracker', also: ['Body', 'Pose', 'Person', 'Skeleton', 'People', 'Segmentation', 'Cut out a person', 'Silhouette', 'Matte', 'Dancer', 'MediaPipe', 'Body Track', 'Landmarks', 'Webcam', 'Kinect', 'AI', 'Model'],
  help: 'Finds people in a picture: their joints as points, and "mask" is 1 where somebody stands, so a person can be cut out, pushed into smoke or put in front of type. Wire "points" into Render Lines for the skeleton. ' +
    '"pos" is the middle of the body, "head", "left" and "right" are the nose and the two wrists (left and right as you see them in the picture), "arms" is 1 with both hands above the head and "lean" says in degrees how far the body leans to the right. ' + ABOUT,
  types: { points: 'points', mask: { type: 'mono', label: 'mask' }, pos: 'vector', head: 'vector', left: 'vector', right: 'vector', arms: 'value', lean: 'value', size: 'value', seen: 'value' },
  params: {
    points: { v: 'bones', fixed: true, choice: Object.keys(ROWS.body), help: '"bones" gives the joints in the order of the lines of a body, for Render Lines (a joint where lines meet comes more than once); "joints" gives each of the 33 once; "ends" the nose, the wrists and the ankles. Each point knows its "joint" (0 is the nose, 11 and 12 the shoulders, 15 and 16 the wrists, 23 and 24 the hips, 27 and 28 the ankles) and its "body"' },
    many: { v: '1', fixed: true, choice: MANY, help: 'how many people it looks for; more than one takes longer. The first is the one furthest to the left. The mask is of all of them together' },
    which: which('body'),
    edge: { tab: 'Numbers', late: true, v: 0.4, min: 0.01, max: 1, help: 'how soft the edge of the mask is: low is a hard outline' },
    ...LOOK, ...POINT,
  },
  out: {
    points, mask: maskOut, pos: spot(BODY_NUMBERS, 'x'), head: spot(BODY_NUMBERS, 'headx'), left: spot(BODY_NUMBERS, 'leftx'), right: spot(BODY_NUMBERS, 'rightx'),
    ...Object.fromEntries(['arms', 'lean', 'size', 'seen'].map((k) => [k, num(BODY_NUMBERS, k)])),
  },
  uses: ['a visitor cut out in front of the type, without a green screen', 'a skeleton of light that follows a dancer'],
});

export const TRACKER_NODES = { handtracker: handTracker, facetracker: faceTracker, bodytracker: bodyTracker };
