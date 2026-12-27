// bbops live — Object Pick: an object of a model that feels the pointer, by its name.
//
// Render Mesh draws, beside the picture, the number of the object every pixel shows (its "id": 1 for the first object of
// the file, 0 where there is none). This node reads that number under the pointer, at every fixed step, and says what the
// pointer does with the object it is asked for: over it, pressed on it, a click on it, the moment it came onto it. The
// name is the one in the file; a group of the file (a node without a mesh of its own, such as "door") stands for every
// object it holds. The runtime turns the name into the numbers it stands for ("from", "to": core/meshes.js).
//
// A click counts when the pointer is let go after a press on the object that hardly moved, so a drag that turns the
// camera (the "hand" of a Camera) is no click. On a phone that is a tap.
//
// The copies of a Copy to Points are one object, as the file has it, unless "copies" is "each": then every copy is one
// by itself (its number comes in y of the "id", from 1), and going from one copy onto another is coming onto it.
// "place" is one point where the object stands (the middle of its box, as the file gives it, where the Mesh In and the
// Copy to Points put it): wire the same mesh as the Render Mesh into "mesh", and "place" into the "points" of a Light,
// to hang a lamp at it. It follows the copy that was clicked last; with no name, the object that was clicked last.
//
// The memory is two cells:
//   cell 0: the time of the last click, the press seen last, 1 once it has started, the object the press began on
//   cell 1: the release seen last, the time the pointer came onto it, 1 while it is over it, the object under the pointer
// and a third with "copies" "each" or when "place" (or x, y, z) is read, and a fourth for "place":
//   cell 2: the copy the press began on, the copy under the pointer, the copy and the object clicked last
//   cell 3: where the object stands (xyz, in cells), 1 when it is there (worked out once a step, not in every pixel)
//   cell 4, for "on": 1 or 0 as the clicks have turned it, and how far it has come there

const NEVER = '1000000.0';
const MEMORY = (c) => `  let s0: vec4f = ${c.grid}Raw(vec2i(0, 0));
  let s1: vec4f = ${c.grid}Raw(vec2i(1, 0));
${more(c) ? `  let s2: vec4f = ${c.grid}Raw(vec2i(2, 0));
` : ''}`;
// Where the object stands: of the name, or the object clicked last; the copy clicked last (or the first), moved by
// "ahead" and "above". (last: cell 2 as it is now)
const placeOf = (c) => {
  const named = String(c.choice('object') ?? '').trim() !== '';
  return `  let which: vec2f = ${named ? `vec2f(${c.u('from')}, ${c.u('to')})` : 'select(vec2f(1.0, 1000000.0), vec2f(last.w), last.w > 0.5)'};
  let at: vec4f = ${c.trisPlace('mesh')}(vec4f(which, ${each(c) ? 'last.z' : '0.0'}, 0.0));
  return vec4f(at.xyz + vec3f(0.0, -${c.u('above')}, ${c.u('ahead')}) * (0.01 * U.grid.y), at.w);`;
};
const each = (c) => c.choice('copies') === 'each';
const placed = (c) => ['place', 'x', 'y', 'z'].some((k) => c.asked(k));
const lights = (c) => c.asked('on');
const more = (c) => each(c) || placed(c) || lights(c);

export const objectPick = {
  moves: true,
  group: 'Input', title: 'Object Pick', added: '2026-12-27',
  also: ['Pick', 'Click on object', 'Clickable', 'Hover object', 'Raycast', 'Select object', 'Hit test', 'Mesh click', 'Object under the mouse', 'Interactive model'],
  help: 'An object of a model that feels the pointer. Wire the "id" of a Render Mesh into "id" and type the name of the object as it is in the file into "object" (a group of the file stands for all it holds; empty is any object). ' +
    '"over" is 1 while the pointer is over it, "down" while it is pressed on it, "click" is the seconds since a click on it and "enter" the seconds since the pointer came onto it: wire those into an Event, a Director or a Toggle. ' +
    '"hit" is the number of the object under the pointer (1 for the first object of the file, 0 for none), "copy" that of the copy of a Copy to Points (from 1). A click is a press that is let go without moving: a drag that turns the camera does not count. ' +
    'With "copies" "each" every copy of a Copy to Points is one by itself: a click on one tree of a forest. "place" is a point where the object stands: wire the mesh that the Render Mesh draws into "mesh", and "place" into the "points" of a Light or of a label; "x", "y" and "z" say the same in numbers, for the x, y and height of a Light (cheaper in a Shade). "on" is 1 after a click and 0 after the next, in "fade" seconds: a lamp that a click turns on, without a Toggle.',
  uses: ['a low-poly island in a museum where each house is a button that opens its own story', 'a product model in which a click on a part shows its name and lights it up'],
  in: [{ name: 'id', type: 'mono', default: 'vec4f(0.0)', help: 'the "id" of a Render Mesh: the number of the object in every pixel' },
    { name: 'mesh', type: 'mesh', help: 'for "place": the mesh that the Render Mesh draws (the "mesh" of a Mesh In or of a Copy to Points)' }],
  types: { over: 'value', down: 'value', click: { type: 'value', label: 'event' }, enter: { type: 'value', label: 'event' }, hit: 'value', copy: 'value', on: 'value', place: 'points', x: 'value', y: 'value', z: 'value' },
  count: () => 1,
  params: {
    object: { v: '', text: true, line: true, help: 'the name of the object (or of a group of the file) as it is in the model; empty is any object. Not upper or lower case' },
    copies: { v: 'as one', choice: ['as one', 'each'], late: true, help: 'the copies of a Copy to Points: "as one" all of them are the object, "each" every copy is one by itself (a click on one tree of a forest)' },
    // where "place" lies against the middle of the object: a lamp in front of a house rather than inside it
    ahead: { tab: 'Place', v: 0, min: -100, max: 100, soft: [-20, 20], help: 'for "place": how far the point lies in front of the middle of the object (towards you), in % of the canvas height' },
    above: { tab: 'Place', v: 0, min: -100, max: 100, soft: [-20, 20], help: 'for "place": how far the point lies above the middle of the object, in % of the canvas height' },
    fade: { v: 0.4, min: 0, max: 10, soft: [0, 2], help: 'for "on": in how many seconds it goes from off to on and back' },
    still: { v: 2, min: 0, max: 50, soft: [0, 10], help: 'how far the pointer may move between press and release for a click, in % of the canvas height' },
    from: { v: 1, hidden: true }, to: { v: 1000000, hidden: true }, // the numbers of the objects the name stands for: filled in by the runtime
  },
  topics: ['Interaction', '3D'],
  after: ['event', 'director', 'follow'],
  icon: '<path d="M4 8l7-4 7 4v8l-7 4-7-4z"/><path d="M4 8l7 4 7-4M11 12v8"/><path d="M15 14l5 5M17 20l3-1 1-3"/>',
  state: {
    prec: 'f32', size: () => [2, 1],
    size: (c) => [lights(c) ? 5 : placed(c) ? 4 : more(c) ? 3 : 2, 1],
    step: (c) => more(c) ? `${MEMORY(c)}  let under: vec4f = ${c.in('id', 'U.pointer')};
  let hit: f32 = select(0.0, floor(under.x + 0.5), U.pointerOn > 0.5);
  let mine: bool = hit > 0.5 && hit >= ${c.u('from')} - 0.5 && hit <= ${c.u('to')} + 0.5;
  let copy: f32 = select(0.0, floor(under.y + 0.5), mine);
  if (s0.z < 0.5) {
    if (c.x == 0) { return vec4f(-1.0, U.pressAt, 1.0, 0.0); }
    if (c.x == 1) { return vec4f(U.releaseAt, -1.0, select(0.0, 1.0, mine), hit); }
    return vec4f(0.0, copy, 0.0, 0.0);
  }
  let fresh: bool = U.pressAt != s0.y;
  let on: f32 = select(s0.w, select(0.0, hit, mine), fresh);
  let onCopy: f32 = select(s2.x, copy, fresh);
  let moved: f32 = length(U.pointer - vec2f(U.pressX, U.pressY)) * U.cell / max(U.view.y, 1.0);
  let click: bool = U.releaseAt != s1.x && on > 0.5 && moved * 100.0 <= ${c.u('still')}${each(c) ? ' && onCopy == copy' : ''};
  if (c.x == 0) { return vec4f(select(s0.x, U.time, click), U.pressAt, 1.0, on); }
  if (c.x == 1) { return vec4f(U.releaseAt, select(s1.y, U.time, mine && (s1.z < 0.5${each(c) ? ' || copy != s2.y' : ''})), select(0.0, 1.0, mine), hit); }
  let last: vec4f = vec4f(onCopy, copy, select(s2.z, onCopy, click), select(s2.w, on, click));
  if (c.x == 2) { return last; }
${placed(c) ? `  if (c.x == 3) {
${placeOf(c)}
  }
` : ''}${lights(c) ? `  // "on": a click turns it on, the next off, and it goes there in "fade" seconds
  let s4: vec4f = ${c.grid}Raw(vec2i(4, 0));
  let lit: f32 = select(s4.x, 1.0 - s4.x, click);
  let r: f32 = select(1.0, U.dt / ${c.u('fade')}, ${c.u('fade')} > 0.0);
  return vec4f(lit, s4.y + clamp(lit - s4.y, -r, r), 0.0, 0.0);` : '  return vec4f(0.0);'}` : `${MEMORY(c)}  let hit: f32 = select(0.0, floor(${c.in('id', 'U.pointer')}.x + 0.5), U.pointerOn > 0.5);
  let mine: bool = hit > 0.5 && hit >= ${c.u('from')} - 0.5 && hit <= ${c.u('to')} + 0.5;
  if (s0.z < 0.5) {
    if (c.x == 0) { return vec4f(-1.0, U.pressAt, 1.0, 0.0); }
    return vec4f(U.releaseAt, -1.0, select(0.0, 1.0, mine), hit);
  }
  let fresh: bool = U.pressAt != s0.y;
  let on: f32 = select(s0.w, select(0.0, hit, mine), fresh);
  let moved: f32 = length(U.pointer - vec2f(U.pressX, U.pressY)) * U.cell / max(U.view.y, 1.0);
  let click: bool = U.releaseAt != s1.x && on > 0.5 && moved * 100.0 <= ${c.u('still')};
  if (c.x == 0) { return vec4f(select(s0.x, U.time, click), U.pressAt, 1.0, on); }
  return vec4f(U.releaseAt, select(s1.y, U.time, mine && s1.z < 0.5), select(0.0, 1.0, mine), hit);`,
  },
  out: {
    over: (c) => `${MEMORY(c)}  return vec4f(s1.z);`,
    down: (c) => `${MEMORY(c)}  return vec4f(select(0.0, 1.0, s0.w > 0.5 && U.pointerDown > 0.5));`,
    click: (c) => `${MEMORY(c)}  return vec4f(select(${NEVER}, U.time - s0.x, s0.x >= 0.0));`,
    enter: (c) => `${MEMORY(c)}  return vec4f(select(${NEVER}, U.time - s1.y, s1.y >= 0.0));`,
    hit: (c) => `${MEMORY(c)}  return vec4f(s1.w);`,
    copy: (c) => (more(c) ? `${MEMORY(c)}  return vec4f(s2.y);` : `  let under: vec4f = ${c.in('id', 'U.pointer')};
  let hit: f32 = select(0.0, floor(under.x + 0.5), U.pointerOn > 0.5);
  return vec4f(select(0.0, floor(under.y + 0.5), hit > 0.5 && hit >= ${c.u('from')} - 0.5 && hit <= ${c.u('to')} + 0.5));`),
    on: (c) => `  return vec4f(${c.grid}Raw(vec2i(4, 0)).y);`,
    // One point where the object stands (cell 3 of the memory).
    place: (c) => `  let at: vec4f = ${c.grid}Raw(vec2i(3, 0));
  return mkPoint(at.xyz, 0.0, vec3f(0.0), 0.0, vec4f(1.0), at.w, 0.0, 0.0, 0.0);`,
    // and as three numbers, in the units of the x, y and height of a Light: % of the canvas width, height, height
    x: (c) => `  return vec4f(${c.grid}Raw(vec2i(3, 0)).x / max(U.grid.x, 1.0) * 100.0);`,
    y: (c) => `  return vec4f(${c.grid}Raw(vec2i(3, 0)).y / max(U.grid.y, 1.0) * 100.0);`,
    z: (c) => `  return vec4f(${c.grid}Raw(vec2i(3, 0)).z / max(U.grid.y, 1.0) * 100.0);`,
  },
};
