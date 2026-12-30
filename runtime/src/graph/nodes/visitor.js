// bbops live — the node library, part "visitor". runtime/src/graph/nodes.js puts the parts together.

import { POINTER_TYPES, DOT_SIZE, PRESSED, dotOf, MEMO, UNREACHED, BUTTON, BUTTON_KNOBS, pointHit, NO_EVENT, fires } from '../nodekit.js';
import { AREA_PARAMS, pointerArea } from '../pointerarea.js';
import { KEYS } from '../../core/input.js';
import { MENU_PARAMS, itemsOf as menuItems, MENU_OUT } from '../menu.js';
import { inBlock } from '../layout.js';
import { STRETCH } from '../textfit.js';

// "zoom" and "stretch" of a Pointer: the view its points are seen through, the "scale" and "stretch" of a Transform behind
// their block. Wired the same, the pointer pushes and grabs the points where they are drawn, also outside the canvas of the
// world: "pos", "x" and "y" are then in the world, "motion" and "glow" are read at the place drawn, and the speed is in the
// world as well. Until one is set or wired, nothing of this is in the kernel.
const VIEW = {
  zoom: { tab: 'View', wakes: true, late: true, v: 1, min: 0.01, max: 20, soft: [0.1, 4], help: 'the scale of a Transform the points are seen through behind their block: wire the same number in, so it pushes and grabs them where they are drawn, and "pos", "x" and "y" are in their world' },
  stretch: { tab: 'View', wakes: true, late: true, v: 1, min: 0.05, max: 5, soft: [0.25, 4], help: 'the "stretch" of that Transform, for a view that is taller than wide' },
  viewx: { tab: 'View', label: 'view x', wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'the "x" of that Transform, in % of the canvas width: wire the "x" of a View in, for a view that is moved' },
  viewy: { tab: 'View', label: 'view y', wakes: true, late: true, v: 0, min: -1000, max: 1000, soft: [-100, 100], help: 'the "y" of that Transform, in % of the canvas height' },
};
const moved = (c) => c.has('viewx') || c.has('viewy');
const viewed = (c) => c.has('zoom') || c.has('stretch') || moved(c);
const lens = (c) => `vec2f(${c.has('zoom') ? c.u('zoom') : '1.0'}, ${c.has('zoom') ? c.u('zoom') : '1.0'} * ${c.has('stretch') ? c.u('stretch') : '1.0'})`;
// how far the view is moved, in parts of the canvas
const pan = (c) => `vec2f(${c.has('viewx') ? c.u('viewx') : '0.0'}, ${c.has('viewy') ? c.u('viewy') : '0.0'}) * 0.01`;
// 0 to 1 on the canvas, into the world behind the view
const seen = (c, v) => (viewed(c) ? `(vec2f(0.5) + (${v} - vec2f(0.5)${moved(c) ? ` - ${pan(c)}` : ''}) / max(${lens(c)}, vec2f(0.0001)))` : `(${v})`);
// a place in the world, where it is drawn on the canvas
const onScreen = (c) => (viewed(c) ? `(U.grid * 0.5${moved(c) ? ` + ${pan(c)} * U.grid` : ''} + (p - U.grid * 0.5) * ${lens(c)})` : 'p');

export const VISITOR = {
  cursor: {
    moves: true,
    group: 'Input', title: 'Cursor',
    help: '"glow" is a soft dot at the cursor. "motion" is that dot times the speed of the cursor, as a direction (pixels per second).',
    types: { glow: { type: 'mono', label: 'mask' }, motion: { type: 'vector', label: 'flow' } },
    params: { radius: { v: 90, min: 5, max: 400, px: true, help: 'size of the dot' } },
    out: {
      glow: (c) => `  return vec4f(exp(-length(p - U.pointer) / max(${c.u('radius')}, 0.01)) * U.pointerOn);`,
      motion: (c) => `  let w: f32 = exp(-length(p - U.pointer) / max(${c.u('radius')}, 0.01)) * U.pointerOn;
  return vec4f(U.pointerVel * U.cell * w, 0.0, 0.0);`,
    },
  },
  // No longer in the library: the Audio Hub (recipes.js) is made of blocks. An older graph's Sound becomes one
  // (fronts.js); a Drive on the old levels of the page still listens to this.
  sound: {
    moves: true, hidden: true,
    group: 'Input', title: 'Sound',
    help: 'The level of the sound, 0 to 1. It is 0 as long as the page has no sound running.',
    types: { level: 'value', bass: 'value', mid: 'value', high: 'value' },
    out: {
      level: () => '  return vec4f(U.level);',
      bass: () => '  return vec4f(U.bass);',
      mid: () => '  return vec4f(U.mid);',
      high: () => '  return vec4f(U.high);',
    },
  },

  pointer: {
    clicks: ['click', 'release', 'pressed'], // (feels a click only through these: clicks.js)
    moves: true,
    group: 'Input', title: 'Pointer', also: ['Mouse', 'Touch', 'Click', 'Press', 'Finger', 'Cursor', 'Hover'],
    help: 'The mouse or a finger as numbers. "x" and "y" run from 0 to 1 over the canvas (y downwards); "pos" is both as one vector (wire it into the "pos" of a Shape). "down" is 1 while it is pressed, "speed" is canvas heights per second, ' +
      '"inside" is 1 while it is over the canvas, "pressed at" is the place where it went down last, which stays there while the pointer moves on (the middle until the first press). "pressure" is how hard a pen or a finger presses, 0 to 1 (0.5 for a mouse), and "tilt" is how far a pen leans, from -1 to 1 as (x, y). "click" and "release" are the seconds since the last press and release: wire them into a Toggle or a Counter. ' +
      '"glow" is a soft dot under it, as a mask, and "motion" is that dot times its speed, as a direction (pixels per second). ' +
      'With "area" it feels only a frame you drag on the canvas, or a mask of a Layout, and runs from 0 to 1 in there: a joystick, and with two Pointers two of them. ' +
      'In the studio, switch on Play (M) so that the canvas gets the mouse.',
    types: POINTER_TYPES,
    gizmo: { kind: 'crop', when: { area: ['frame'] } },
    params: { radius: DOT_SIZE, ...AREA_PARAMS, ...VIEW },
    out: {
      pos: (c) => (viewed(c) ? `  return vec4f(${seen(c, 'U.pointer * U.cell / U.view')}, 0.0, 0.0);` : '  return vec4f(U.pointer.x * U.cell / U.view.x, U.pointer.y * U.cell / U.view.y, 0.0, 0.0);'),
      x: (c) => (viewed(c) ? `  return vec4f(${seen(c, 'U.pointer * U.cell / U.view')}.x);` : '  return vec4f(U.pointer.x * U.cell / U.view.x);'),
      y: (c) => (viewed(c) ? `  return vec4f(${seen(c, 'U.pointer * U.cell / U.view')}.y);` : '  return vec4f(U.pointer.y * U.cell / U.view.y);'),
      down: () => '  return vec4f(U.pointerDown * U.pointerOn);',
      click: () => '  return vec4f(U.time - U.pressAt);',
      release: () => '  return vec4f(U.time - U.releaseAt);',
      speed: (c) => `  return vec4f(length(U.pointerVel${viewed(c) ? ` / ${lens(c)}` : ''}) * U.cell / U.view.y);`,
      inside: () => '  return vec4f(U.pointerOn);',
      pressure: () => '  return vec4f(U.penPressure);',
      tilt: () => '  return vec4f(U.penTilt / 90.0, 0.0, 0.0);',
      pressed: () => `  return vec4f(${PRESSED}, 0.0, 0.0);`,
      glow: (c) => `  return vec4f(exp(-length(${onScreen(c)} - U.pointer) / max(${dotOf(c)}, 0.01)) * U.pointerOn);`,
      motion: (c) => `  let w: f32 = exp(-length(${onScreen(c)} - U.pointer) / max(${dotOf(c)}, 0.01)) * U.pointerOn;
  return vec4f(U.pointerVel${viewed(c) ? ` / ${lens(c)}` : ''} * U.cell * w, 0.0, 0.0);`,
    },
  },
  pointerarea: pointerArea(POINTER_TYPES, DOT_SIZE, (c) => dotOf(c), PRESSED), // internal: a Pointer with an area of its own
  key: {
    moves: true,
    group: 'Input', title: 'Key', also: ['Keyboard', 'Space', 'Arrow', 'WASD'],
    help: 'One key of the keyboard. "held" is 1 while it is down, "age" is the seconds since it was last pressed (wire it into a Toggle or a Counter). "any" is every key. ' +
      'The canvas must have the focus: in the studio switch on Play (M) and click the canvas.',
    types: { held: 'value', age: 'value' },
    params: { key: { v: 'space', choice: KEYS, help: 'which key; "any" is every key' } },
    out: {
      held: (c) => `  return vec4f(f32((u32(U.keysHeld) >> ${KEYS.indexOf(c.choice('key'))}u) & 1u));`,
      age: (c) => `  return vec4f(U.time - U.keyAt${KEYS.indexOf(c.choice('key'))});`,
    },
    uses: ['an arrow key that turns a page', 'a game with the space bar'],
  },
  scroll: {
    moves: true,
    group: 'Input', title: 'Scroll', also: ['Wheel', 'Page'],
    help: '"page" is how far a page that scrolls has been scrolled, 0 to 1. "wheel" adds up every turn of the mouse wheel, in screens (it also moves where the page cannot scroll, as in the studio). "speed" is how fast the page scrolls, in screens per second.',
    types: { page: 'value', wheel: 'value', speed: 'value' },
    out: {
      page: () => '  return vec4f(U.page);',
      wheel: () => '  return vec4f(U.wheel);',
      speed: () => '  return vec4f(U.scrollVel * U.cell / U.view.y);',
    },
    uses: ['a story that goes on while you scroll', 'a background that moves slower than the page'],
  },
  hotspot: {
    moves: true,
    group: 'Input', title: 'Hotspot', also: ['Button', 'Hover', 'Hit', 'Area'],
    help: 'An area of the canvas (a Shape, the letters of a Text, any mono) that feels the pointer. "hover" is the area under the pointer, "down" is that while pressed, ' +
      '"click" is the seconds since a press that began inside it (wire it into a Toggle or a Counter). "threshold" is how much of the area counts as inside. ' +
      'With a place wired into "place" it is a trigger area: it feels that place instead of the pointer, as the "pos" of Controls or of a tracker. Then "hover" and "down" are 1 while the place is inside, and "click" is the seconds since it came in.',
    in: [{ name: 'source', type: 'mono', label: 'mask', default: 'vec4f(0.0)', help: 'the area: above the threshold is inside' },
      { name: 'place', type: 'vector', help: 'a place from 0 to 1 (y downwards) that it feels instead of the pointer: the "pos" of Controls, a tracker, a Point Measure. Then it is a trigger area: "click" is when the place came in' }],
    types: { hover: 'value', down: 'value', click: 'value' },
    params: {
      threshold: { v: 0.5, min: 0.01, max: 1, help: 'how much of the area counts as inside' },
      wait: { wakes: true, late: true, v: 0, min: 0, max: 600, soft: [0, 10], help: 'seconds after a click in which a new one does not count, so what a click starts can play to its end' },
    },
    state: {
      ...MEMO,
      // x: the time of the last click in the area, y: when the pointer went down last, z: 1 once it has started,
      // w: 1 once a click has counted (for "wait")
      step: (c) => (c.wired('place') ? `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let inside: bool = ${c.in('source', `(${c.in('place', 'U.grid * 0.5')}.xy * U.view / U.cell)`)}.x > ${c.u('threshold')};
  let enters: bool = inside && s.y < 0.5 && s.z > 0.5;
  let was: f32 = select(-1.0, s.x, s.z > 0.5);
` + (c.has('wait') ? `  let counts: bool = enters && (s.w < 0.5 || U.time - s.x >= ${c.u('wait')});
  return vec4f(select(was, U.time, counts), select(0.0, 1.0, inside), 1.0, select(s.w, 1.0, counts));` : `  return vec4f(select(was, U.time, enters), select(0.0, 1.0, inside), 1.0, 0.0);`) : `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let hit: bool = ${c.in('source', 'U.pointer')}.x > ${c.u('threshold')} && U.pointerOn > 0.5;
  let fresh: bool = s.z > 0.5 && U.pressAt != s.y;
` + (c.has('wait') ? `  let counts: bool = fresh && hit && (s.w < 0.5 || U.time - s.x >= ${c.u('wait')});
  return vec4f(select(s.x, U.time, counts), U.pressAt, 1.0, select(s.w, 1.0, counts));` : `  return vec4f(select(s.x, U.time, fresh && hit), U.pressAt, 1.0, 0.0);`)),
    },
    out: {
      hover: (c) => (c.wired('place') ? `  return vec4f(${c.grid}Raw(vec2i(0)).y);` : `  return vec4f(select(0.0, 1.0, ${c.in('source', 'U.pointer')}.x > ${c.u('threshold')} && U.pointerOn > 0.5));`),
      down: (c) => (c.wired('place') ? `  return vec4f(${c.grid}Raw(vec2i(0)).y);` : `  return vec4f(select(0.0, 1.0, ${c.in('source', 'U.pointer')}.x > ${c.u('threshold')} && U.pointerOn > 0.5 && U.pointerDown > 0.5));`),
      click: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  return vec4f(select(${UNREACHED}, U.time - s.x, s.x >= 0.0));`,
    },
  },

  // A button as one node: what a Hotspot, a Toggle and two Follows make of a pointer over an area.
  // It has no kernel of its own: it is the small nodes inside it (dive in to change them).
  button: {
    clicks: true, // (clicks.js)
    moves: true,
    group: 'Input', title: 'Button', also: ['Press', 'Hover', 'Switch', 'Click area', 'Hotspot', 'Hit', 'Area'],
    help: 'An area that feels the pointer, as a button. Wire a Shape (or the letters of a Text) into "area". "hover" glides from 0 to 1 while the pointer is over it, "on" flips with every click and swings there like a spring, ' +
      '"down" is 1 while it is pressed and "click" is the seconds since the last click (wire that into a Counter or an Event Out). Dive in to see the small nodes it is made of. With "mode: plain" it only feels: nothing glides or swings, "hover" is 0 or 1, and "on" gives nothing. ' +
      'With a place wired into "place" (the "pos" of Controls, a tracker) it is a trigger area: it feels that place instead of the pointer, and "click" fires when the place comes in; "hover" glides as the place comes and goes.',
    in: [{ name: 'area', type: 'mono', label: 'mask', default: 'vec4f(0.0)', help: 'the area: a Shape, the letters of a Text' },
      { name: 'place', type: 'vector', help: 'a trigger area: a place from 0 to 1 (y downwards) that it feels instead of the pointer, as the "pos" of Controls. Then "hover" is 1 while the place is inside the area (it glides there in mode "button"), and "click" is the seconds since it came in' }],
    types: { hover: 'value', down: 'value', click: 'value', on: 'value' },
    params: {
      mode: { v: 'button', choice: ['button', 'plain'], fixed: true, help: '"button" glides and remembers whether it is on; "plain" only says what the pointer does, for when you build the rest yourself' },
      threshold: { show: { mode: ['plain'] }, v: 0.5, min: 0.01, max: 1, help: 'for "plain": how much of the area counts as inside' },
      wait: { show: { mode: ['plain'] }, wakes: true, late: true, v: 0, min: 0, max: 600, soft: [0, 10], help: 'for "plain": seconds after a click in which a new one does not count, so what a click starts can play to its end' },
      ...Object.fromEntries(Object.entries(BUTTON).map(([k, p]) => [k, { show: { mode: ['button'] }, ...p }])),
    },
    out: { hover: () => '  return vec4f(0.0);', down: () => '  return vec4f(0.0);', click: () => '  return vec4f(0.0);', on: () => '  return vec4f(0.0);' },
    inside: {
      nodes: {
        in: { type: 'subin', x: 40, y: 120, ports: [{ name: 'area', help: 'the area: a Shape, the letters of a Text' }, { name: 'place', help: 'a place it feels instead of the pointer (a trigger area)' }], knobs: BUTTON_KNOBS },
        hot: { type: 'hotspot', x: 300, y: 20 },
        glide: { type: 'follow', x: 560, y: 20, params: { mode: 'smooth', time: 0.25 }, ports: ['time'] },
        flip: { type: 'toggle', x: 560, y: 190 },
        spring: { type: 'follow', x: 820, y: 190, params: { mode: 'spring', time: 0.35, bounce: 0.6 }, ports: ['time', 'bounce'] },
        out: { type: 'subout', x: 1100, y: 110, ports: [{ name: 'hover' }, { name: 'down' }, { name: 'click' }, { name: 'on' }] },
      },
      wires: [
        { from: ['in', 'area'], to: ['hot', 'source'] },
        { from: ['in', 'place'], to: ['hot', 'place'] },
        { from: ['hot', 'hover'], to: ['glide', 'source'] }, { from: ['in', 'glide'], to: ['glide', 'p:time'] },
        { from: ['hot', 'click'], to: ['flip', 'event'] }, { from: ['flip', 'out'], to: ['spring', 'source'] },
        { from: ['in', 'spring'], to: ['spring', 'p:time'] }, { from: ['in', 'bounce'], to: ['spring', 'p:bounce'] },
        { from: ['glide', 'out'], to: ['out', 'hover'] }, { from: ['hot', 'down'], to: ['out', 'down'] },
        { from: ['hot', 'click'], to: ['out', 'click'] }, { from: ['spring', 'out'], to: ['out', 'on'] },
      ],
    },
    uses: ['a choice on a screen in a museum', 'a switch between two looks of a product'],
  },
  // Buttons on points: one node feels the pointer on every point of a pattern. Its memory is a grid of
  // 256 x 2 cells. Row 0 holds a cell per button (x: hover as it glides, y: on as 0 or 1, z: on as it
  // swings, w: how fast that moves). Row 1 is the node as a whole (x: the button that was chosen,
  // y: when the pointer went down last, z: 1 once it has started, w: the time of the last click on a button).
  pointbuttons: {
    moves: true, counts: 'points',
    group: 'Input', title: 'Point Buttons', also: ['Button', 'Buttons', 'Menu', 'Copy to Points', 'Hover', 'Click', 'Select', 'Radio', 'Tabs'],
    help: 'Makes a button of every point: one node for three buttons or thirty. Wire a Point Pattern into "points" and a Shape into "area", and wire the same Shape into the "stamp" of a Render Points (shape "stamp") behind this node: the Shape is then drawn at every point, and that is also where the pointer is felt. ' +
      'Every point gets numbers of its own, by name: "hover" (glides from 0 to 1), "on" (swings to 1 like a spring) and "press" (1 while the button is held down). The knobs under Look use them right here; a Point Style behind this node can do more with them. ' +
      '"chosen" is the number of the button that was clicked last (the first is 0, -1 is none), "click" is the seconds since the last click on any button. Without an "area" a button is a disc of the size of its point. At most 256 buttons.',
    in: [{ name: 'points', type: 'points', help: 'where the buttons are: a Point Pattern' },
      { name: 'area', type: 'mono', label: 'mask', help: 'the shape of one button: the square in the middle of this picture lies on every point, as the "stamp" of Render Points does' }],
    types: { out: 'points', chosen: 'value', click: 'value' },
    params: {
      mode: { v: 'one', choice: ['one', 'each'], help: '"one" is a menu: the button you click is on and the others go off. "each" lets every button flip by itself' },
      trigger: { v: 'click', choice: ['click', 'hover'], help: 'what chooses a button: "click" needs a click, "hover" chooses the button under the pointer as soon as it is there (and keeps it when the pointer leaves). "chosen" and "click" follow it; "click" is then the seconds since the choice changed. Used by mode "one"' },
      start: { v: -1, min: -1, max: 255, step: 1, help: 'the button that is on at the start (the first is 0); -1 is none' },
      reach: { v: 1, min: 0.1, max: 4, help: 'how far around a point the pointer is felt: 1 is the size of the point (give it the "scale" of the Render Points)' },
      threshold: { v: 0.5, min: 0.01, max: 1, help: 'how much of "area" counts as inside' },
      ...BUTTON,
      grow: { tab: 'Look', v: 0.15, min: -1, max: 2, help: 'how much larger a point is under the pointer (0.15 is 15%)' },
      dip: { tab: 'Look', v: 0.1, min: -1, max: 1, help: 'how much smaller it is while it is pressed' },
      swell: { tab: 'Look', v: 0, min: -1, max: 2, help: 'how much larger it is while it is on' },
      colour: { tab: 'Look', v: [1.0, 0.55, 0.25], help: 'the colour of a point that is on' },
      tint: { tab: 'Look', v: 1, min: 0, max: 1, help: 'how much of that colour a point that is on takes' },
      n: { v: 0, hidden: true }, // how many points come in, filled in by the runtime
    },
    names: () => ['hover', 'on', 'press'], lends: ['area'],
    state: {
      prec: 'f32', size: [256, 2],
      step: (c) => {
        const hit = pointHit(c), hover = c.choice('trigger') === 'hover';
        return `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  let first: f32 = floor(${c.u('start')} + 0.5);
  if (c.y > 0) {
    if (g.z < 0.5) { return vec4f(first, U.pressAt, 1.0, -1000000.0); }
    var chosen: f32 = g.x;
    var clicked: f32 = g.w;
    if (${hover ? 'true' : 'U.pressAt != g.y'}) {
      // A click (or, with trigger "hover", the pointer being there): the last point under the pointer wins, as it is the one drawn on top.
      for (var j: i32 = 0; j < 256; j++) {
        if (${hit}(vec2f(f32(j), 0.0)).x > 0.5) { ${hover ? 'if (chosen != f32(j)) { clicked = U.time; } chosen = f32(j);' : 'chosen = f32(j); clicked = U.time;'} }
      }
    }
    return vec4f(chosen, U.pressAt, 1.0, clicked);
  }
  let s: vec4f = ${c.grid}Raw(c);
  let k: f32 = f32(c.x);
  if (g.z < 0.5) {
    let on0: f32 = select(0.0, 1.0, abs(k - first) < 0.5);
    return vec4f(0.0, on0, on0, 0.0);
  }
  let over: f32 = ${hit}(vec2f(k, 0.0)).x;
  let hov: f32 = mix(over, s.x, exp(-3.0 * U.dt / max(${c.u('glide')}, 0.05)));
` + (c.choice('mode') === 'each'
          ? '  let want: f32 = select(s.y, 1.0 - s.y, U.pressAt != g.y && over > 0.5);\n'
          : '  let want: f32 = select(0.0, 1.0, abs(g.x - k) < 0.5);\n') + `  let w: f32 = 4.0 / max(${c.u('spring')}, 0.05);
  let z: f32 = 1.0 - 0.92 * clamp(${c.u('bounce')}, 0.0, 1.0);
  let v: f32 = s.w + (w * w * (want - s.z) - 2.0 * z * w * s.w) * U.dt;
  return vec4f(hov, want, s.z + v * U.dt, v);`;
      },
    },
    out: {
      out: (c) => `  var q: Point = ${c.pts('points')}(i);
  if (i >= 256u) { return q; }
  let s: vec4f = ${c.grid}Raw(vec2i(i32(i), 0));
  let held: f32 = ${pointHit(c)}(vec2f(f32(i), 0.0)).x * U.pointerDown;
  q.size = q.size * max(1.0 + ${c.u('grow')} * s.x - ${c.u('dip')} * held + ${c.u('swell')} * s.z, 0.0);
  q.col = mix(q.col, vec4f(${c.u('colour')} * q.col.a, q.col.a), clamp(s.z, 0.0, 1.0) * ${c.u('tint')});
  q.${c.slot('hover')} = s.x;
  q.${c.slot('on')} = s.z;
  q.${c.slot('press')} = held;
  return q;`,
      chosen: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  return vec4f(select(floor(${c.u('start')} + 0.5), g.x, g.z > 0.5));`,
      click: (c) => `  let g: vec4f = ${c.grid}Raw(vec2i(0, 1));
  return vec4f(select(${UNREACHED}, U.time - g.w, g.z > 0.5 && g.w > -100000.0));`,
    },
    uses: ['a menu of thirty items', 'a piano whose keys light up'],
  },
  // The style of the project on its way to one of its modes. The runtime works it out (modes.js).
  stylemode: {
    moves: true,
    group: 'Utility', title: 'Style Mode', also: ['Theme', 'Day and night', 'Dark mode', 'Light mode', 'Tokens'],
    help: 'Takes everything that follows the style of the project to one of its modes, such as day or night: 0 is the style as it is, 1 is that mode, and in between it is on its way. ' +
      'Put keys on "amount", or wire a Menu, a Director, a Value or a Page In into it. It needs no wire to the picture, and works in the comps this one shows as well. Modes are made in the panel Style.',
    in: [],
    params: {
      mode: { v: '', text: true, modes: true, fixed: true, wire: false, port: false, help: 'the mode of the style it goes to' },
      amount: { v: 1, min: 0, max: 1, port: true, help: 'how far it is: 0 is the style as it is, 1 is the mode' },
      follow: { v: 'slider', choice: ['slider', 'dark device'], fixed: true, wire: false, help: '"dark device" is 1 when the computer or phone of the visitor is set to dark, and 0 when not; "amount" is then not used' },
      glide: { v: 0.7, min: 0, max: 10, soft: [0, 3], wire: false, help: 'the seconds it takes to get there when a wire or the device says so. The slider and its keys set their own pace' },
      now: { v: 0, hidden: true }, // filled in by the runtime
    },
    types: { out: 'value' },
    out: { out: (c) => `  return vec4f(${c.u('now')} + 0.0 * (${c.u('amount')} + ${c.u('glide')}));` },
    uses: ['from day to night with keys, or with a click in a Menu', 'a website that follows the dark setting of the device'],
  },
  // A list of choices with real links under it (menu.js). What is open and chosen is worked out by the runtime at every
  // step; the kernels read it as numbers. The words are elements of the page.
  menu: {
    moves: true,
    group: 'Input', title: 'Menu', also: ['Navigation', 'Nav', 'Navbar', 'Bar', 'Dropdown', 'Links', 'Tabs', 'Hamburger', 'Mega menu', 'Website', 'Kiosk'],
    help: 'A menu: a list of choices, some with choices folded in under them. It is on the page by itself, as a bar or a column, with real links, so Tab, Enter, Escape and a screen reader work. ' +
      'Every choice says where it goes: to a scene (wire "scene" into the "pick" of a Scenes), to an address, or nowhere, and then only its number changes. ' +
      'For a menu of your own look every choice is a point as well, with the numbers "hover", "open" (1 when it is folded out) and "on" (1 when it is chosen), which glide: a Point Style, an Adjust or a Render Points behind it does what you like with them. ' +
      'Points in "places" say where the choices stand, such as a circle of a Point Pattern: with as many points as choices each has its own, with fewer they are for the heads. In a Director "scene" is the state a choice goes to: a cue is "any > smoke when a = 1".',
    asks: ['places'], asksMaybe: true,
    in: [{ name: 'places', type: 'points', aside: true, help: 'where the choices stand: a Point Pattern, a Layout, a Table or a Curves to Points. Without it the menu is a bar or a column' }],
    types: { out: 'points', mask: { type: 'mono', label: 'mask' }, scene: 'value', chosen: 'value', opened: 'value', click: 'value', switches: 'value' },
    params: {
      items: { tab: 'Choices', v: 'Home\nWork\n  Smoke\n  Water\n  Light\nAbout', text: true, lines: true, asset: true, menu: true, wire: false, help: 'one choice a line; what stands further in is folded in under the line above it. Behind " > " stands where it goes: "Smoke > scene 1", "Shop > https://…", or nothing' },
      start: { tab: 'Choices', v: 0, min: -1, max: 31, step: 1, fixed: true, inlist: true, wire: false, port: false, help: 'the choice that is chosen at the start: the first is 0, and those that are folded in count too. -1 is none' },
      after: { tab: 'Choices', label: 'after a choice', v: 'close', choice: ['close', 'stay open'], dom: true, help: 'what a folded out list does when something in it is chosen' },
      direction: { tab: 'Look', v: 'row', choice: ['row', 'column'], dom: true, help: 'the heads beside each other, or below each other. Not used with points in "places"' },
      font: { tab: 'Type', v: 'system-ui, sans-serif', text: true, dom: true, help: 'a font family as in CSS, for example Georgia, serif' },
      file: { tab: 'Type', v: '', text: true, dom: true, file: '.woff2,.woff,.ttf,.otf', help: 'a font of your own: choose a file and it travels inside the project, or give its address. Only use a font you may put on the web' },
      size: { tab: 'Type', v: 2.6, min: 1, max: 40, soft: [1, 12], dom: true, help: 'height of the letters, in % of the canvas height' },
      weight: { tab: 'Type', v: 600, min: 100, max: 900, dom: true, help: '100 is thin, 400 normal, 900 black (when the font has it)' },
      stretch: { tab: 'Type', v: 'normal', choice: Object.keys(STRETCH), dom: true, help: 'how wide the letters are, from 50% to 200% (when the font has it)' },
      tracking: { tab: 'Type', v: 0, min: -0.1, max: 1, dom: true, help: 'space between the letters, in em' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas width' },
      y: { tab: 'Place', v: 7, min: 0, max: 100, dom: true, help: 'in % of the canvas height' },
      align: { tab: 'Place', v: 'center', choice: ['left', 'center', 'right'], dom: true, help: 'which side of the menu stands at x' },
      width: { tab: 'Place', v: 92, min: 5, max: 100, dom: true, help: 'the widest a bar gets, in % of the canvas width: what does not fit goes to a second line' },
      gap: { tab: 'Place', v: 2, min: 0, max: 30, soft: [0, 10], dom: true, help: 'the space between two heads, in % of the shorter side of the canvas' },
      ...inBlock({}, true),
      colour: { tab: 'Look', v: [0.9, 0.91, 0.925], dom: true, help: 'of the words' },
      accent: { tab: 'Look', label: 'chosen colour', v: [0.867, 1, 0.459], dom: true, help: 'of the choice that is chosen, and halfway there under the pointer' },
      ground: { tab: 'Look', v: [0.098, 0.11, 0.129], dom: true, help: 'the colour behind what is folded out' },
      solid: { tab: 'Look', v: 0.92, min: 0, max: 1, dom: true, help: 'how much of that ground there is: at 0 only the words are left' },
      line: { tab: 'Look', v: [0.169, 0.184, 0.216], dom: true, help: 'the colour of the line around that ground' },
      thick: { tab: 'Look', v: 0, min: 0, max: 20, soft: [0, 6], dom: true, help: 'how thick that line is, in pixels. 0 is no line' },
      corners: { tab: 'Look', v: 7, min: 0, max: 60, soft: [0, 30], dom: true, help: 'how round the corners of that ground are, in pixels' },
      glide: { tab: 'Look', v: 0.25, min: 0, max: 5, soft: [0, 1.5], dom: true, help: 'the seconds "hover", "open" and "on" take to get there, on the page and as numbers' },
      show: { tab: 'Look', v: 1, min: 0, max: 1, dom: true, help: 'how visible the words themselves are. At 0 your own drawing is left, and the links still work' },
      look: { tab: 'Look', late: true, v: 'words', choice: ['words', 'buttons'], dom: true, help: '"buttons": every choice is a round button, filled with "chosen colour" while it is chosen or a switch of it is on (the words keep their own colour, so they stay readable on any colour). A choice with an icon then shows only its icon; its name and sentence come up beside it under the pointer' },
      narrow: { tab: 'Place', late: true, v: 'off', choice: ['off', 'one button'], dom: true, help: '"one button": on a canvas narrower than "below" only the chosen head is left, and every tap goes on to the next one, with its name and sentence beside it for a moment. A phone, or a kiosk screen that stands upright' },
      below: { show: { narrow: ['one button'] }, tab: 'Place', late: true, v: 600, min: 0, max: 4000, soft: [200, 1200], dom: true, help: 'for "narrow": the width of the canvas, in pixels, below which the menu is one button' },
      ...MENU_PARAMS, // filled in by the runtime
    },
    count: (get) => Math.max(1, menuItems(get('items')).length),
    names: () => ['hover', 'open', 'on'],
    out: { ...MENU_OUT, click: (c) => `  return vec4f(select(${UNREACHED}, max(U.time - ${c.u('at')}, 0.0), ${c.u('at')} > -100000.0));` },
    uses: ['the navigation of a website, with real links', 'a museum screen where every choice is a point that smoke comes from'],
  },
  eventout: {
    event: true,
    group: 'Page', title: 'Event Out', also: ['Dispatch', 'Emit', 'Notify', 'Navigate', 'Message', 'Web page', 'JavaScript', 'Callback', 'postMessage', 'Page event'],
    help: 'Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name, count, value } in its detail, ' +
      'for a kiosk that has to navigate or a page that listens. It also gives the number of times it fired. It looks a few times per second. ' +
      'Inside the project it is heard as well: every Page In with the same name, here or in a comp a Comp node shows, gives that count at the next step (four steps later when what fires it is known only to the video card), and its age starts again.',
    in: [{ name: 'source', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level' },
      { name: 'value', type: 'value', help: 'what a Page In and a value of the project with this name are set to when it fires, inside the project; without it they get the count. A number only the video card knows is the one of four steps before' }],
    types: { out: 'value' },
    params: {
      name: { v: 'event', text: true, asset: true, help: 'the name the page hears it by' },
      mode: { v: 'event', choice: ['event', 'level'], help: '"event": an age starts again. "level": a number rises above 0.5' },
    },
    // x: how many times it fired, y: what came in one step ago, z: 1 once it has started
    state: {
      ...MEMO,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(0.0, e, 1.0, 0.0); }
  return vec4f(s.x + select(0.0, 1.0, ${fires(c, 'e', 's.y')}), e, 1.0, 0.0);`,
    },
    out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
    uses: ['a page that opens a panel after an animation', 'a sound the page plays on a hit'],
  },

  // The other way round: a number the page gives. input.js keeps what came in, the runtime fills the hidden numbers.
  pagein: {
    moves: true,
    group: 'Page', title: 'Page In', also: ['Receive', 'Message', 'Input', 'Set from outside', 'Remote', 'Navigate'],
    help: 'A number that the page gives, the counterpart of Event Out: an HTML menu, the back button of the browser or the buttons of a kiosk. The page says bbopsLive.input("scene", 2), or sends the event "bbops-live:input" with { name, value }, and every Page In with that name gives 2. ' +
      'Wire it into the "pick" of a Scenes and the page chooses the scene. "age" is the seconds since the page gave something, as the "click" of a Pointer. ' +
      'The page can give words too, for a Text with {name}, and a Text people type in gives them itself: "length" is how many letters there are. ' +
      'An Event Out with the same name anywhere in the project is heard too, one step after it fires. A comp that is out of view keeps only the last message, and hears it the step it is back.',
    in: [],
    types: { out: 'value', age: 'value', length: 'value' }, onAsk: ['length'],
    params: {
      name: { v: 'scene', text: true, asset: true, help: 'the name the page uses' },
      value: { v: 0, min: -1000, max: 1000, soft: [0, 10], help: 'what it gives until the page gives something' },
      now: { v: 0, hidden: true }, at: { v: -1000000, hidden: true }, letters: { v: 0, hidden: true, outs: ['length'] },
    },
    out: { length: (c) => `  return vec4f(${c.u('letters')});`, out: (c) => `  return vec4f(U.${c.id}_now);`, age: (c) => `  return vec4f(U.time - U.${c.id}_at);` },
    uses: ['a shop that sets the colour of a product', 'a form that says how far it is filled in'],
  },

  // A knob, a fader or a key of a MIDI device as a Value. Like a Page In: input.js keeps what came in with the time of the step it
  // came at, the runtime fills the hidden numbers, so a run that gets the same at the same steps is the same run.
  midiin: {
    moves: true,
    group: 'Input', title: 'MIDI In', also: ['MIDI', 'Knob', 'Fader', 'Controller', 'Keyboard', 'Note', 'Launchpad', 'Learn', 'Slider'],
    help: 'One knob, fader, button or key of a MIDI device, from 0 to 1. The browser asks for the MIDI devices the first time a graph with this node runs (Chrome, Edge and Opera can, Safari cannot). ' +
      'Switch "learn" on and move the knob you want: the node takes its number from it and switches learn off. "gate" is 1 while a key is held or a knob is above 0, "age" is the seconds since it last moved. ' +
      'Until something comes in it gives "value", and a render never hears a device: it gives "value" too.',
    uses: ['a knob that sets the glow', 'a key that fires a Scenes', 'a fader for the speed of a flow'],
    in: [],
    types: { out: 'value', gate: 'value', age: 'value' },
    params: {
      kind: { v: 'cc', choice: ['cc', 'note', 'bend', 'touch', 'poly'], help: 'cc: a knob, fader or button. note: a key or pad (it gives how hard it is struck, 0 when it is let go). bend: the pitch wheel, from -1 to 1. touch: the pressure on the keys after they are down (aftertouch). poly: the same for one key, and control says which' },
      control: { v: 1, min: 0, max: 127, soft: [0, 127], step: 1, help: 'which knob or key: its number from 0 to 127' },
      channel: { v: 0, min: 0, max: 16, step: 1, help: '0 hears every channel, 1 to 16 only that one' },
      learn: { v: 'off', choice: ['off', 'on'], help: 'on: the next knob or key you move on a device sets kind, control and channel' },
      value: { v: 0, min: -1, max: 1, help: 'what it gives until the device says something, and in a render' },
      now: { v: 0, hidden: true }, at: { v: -1000000, hidden: true }, letters: { v: 0, hidden: true },
    },
    out: { out: (c) => `  return vec4f(U.${c.id}_now);`, gate: (c) => `  return vec4f(select(0.0, 1.0, U.${c.id}_now > 0.0001));`, age: (c) => `  return vec4f(U.time - U.${c.id}_at);` },
  },

  // A whole controller: sixteen knobs in a row, the keys, the wheel and the pressure, as one node. The same log as a MIDI In.
  mididevice: {
    moves: true,
    group: 'Input', title: 'MIDI Device', also: ['MIDI', 'Controller', 'Keyboard', 'Knobs', 'Faders', 'Pitch bend', 'Aftertouch', 'Pad', 'Learn'],
    help: 'A whole MIDI controller in one node. "k0" to "k15" are sixteen knobs or faders in a row: k0 is the controller number "first", k1 the next, and so on. "last" is the key that was struck last (0 to 1 over the keyboard), ' +
      '"velocity" is how hard, "gate" is 1 while any key is down, "bend" is the pitch wheel from -1 to 1, "touch" is the pressure on the keys after they are down, and "age" is the seconds since a key was struck. ' +
      'Switch "learn" on and turn one knob: "first" becomes its number. A MIDI In is the same for one control. Nothing comes in without a device, and a render hears none: everything is 0.',
    uses: ['a whole mixing board of knobs for a look', 'a keyboard that plays a scene'],
    in: [],
    types: Object.fromEntries([...Array.from({ length: 16 }, (_, i) => 'k' + i), 'last', 'velocity', 'gate', 'bend', 'touch', 'age'].map((k) => [k, 'value'])),
    params: {
      first: { v: 1, min: 0, max: 127, soft: [0, 112], step: 1, help: 'the controller number of k0; the other fifteen follow it' },
      channel: { v: 0, min: 0, max: 16, step: 1, help: '0 hears every channel, 1 to 16 only that one' },
      learn: { v: 'off', choice: ['off', 'on'], help: 'on: the next knob you turn sets "first" (and the channel)' },
      ...Object.fromEntries(['last', 'velocity', 'gate', 'bend', 'touch', 'age', ...Array.from({ length: 16 }, (_, i) => 'k' + i)].map((k) => [k, { v: 0, hidden: true }])), at: { v: -1000000, hidden: true },
    },
    out: {
      ...Object.fromEntries([...Array.from({ length: 16 }, (_, i) => 'k' + i), 'last', 'velocity', 'bend', 'touch'].map((k) => [k, (c) => `  return vec4f(U.${c.id}_${k});`])),
      gate: (c) => `  return vec4f(select(0.0, 1.0, U.${c.id}_gate > 0.5));`, age: (c) => `  return vec4f(U.time - U.${c.id}_at);`,
    },
  },
};
