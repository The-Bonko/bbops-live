// bbops live — the node library, part "page". runtime/src/graph/nodes.js puts the parts together.

import { role, UNREACHED } from '../nodekit.js';


export const PAGE = {
  obstacle: role('Obstacle', 'r', 'Elements with the role "obstacle": 1 inside, 0 outside. Large text counts as its letters.'),
  source: role('Source', 'b', 'Elements with the role "source": 1 inside, 0 outside.'),
  target: role('Target', 'g', 'Elements with the role "target": 1 inside, 0 outside.'),
  trigger: {
    moves: true,
    group: 'Page', title: 'Trigger',
    help: 'Elements with the role "trigger". "area" is 1 inside a trigger that has fired; "age" is the seconds since the last one fired.',
    types: { area: { type: 'mono', label: 'mask' }, age: 'value' },
    out: {
      area: () => `  var v: f32 = 0.0;
  for (var k: i32 = 0; k < PULSES; k++) {
    if (pulseAge(k) >= 0.0 && inRect(p, pulseRect(k))) { v = 1.0; }
  }
  return vec4f(v);`,
      age: () => `  var a: f32 = ${UNREACHED};
  for (var k: i32 = 0; k < PULSES; k++) {
    let g: f32 = pulseAge(k);
    if (g >= 0.0) { a = min(a, g); }
  }
  return vec4f(a);`,
    },
  },
  pagerole: {
    moves: true,
    group: 'Page', title: 'Page Role', also: ['Obstacle', 'Source', 'Target', 'Trigger', 'Element', 'data-live', 'DOM', 'Wall'],
    help: 'The elements of a web page that have a role, as a mask: 1 inside, 0 outside. "obstacle" is what something goes around (large text counts as its letters), "source" where it comes from, "target" where it goes. ' +
      '"trigger" is 1 inside an element that has fired, when it came into view or was clicked; "age" then is the seconds since the last one fired.',
    types: { out: { type: 'mono', label: 'mask' }, age: 'value' },
    params: { role: { v: 'obstacle', choice: ['obstacle', 'source', 'target', 'trigger'], fixed: true, help: 'which elements: the word in their data-live on the page' } },
    out: { out: () => '  return vec4f(0.0);', age: () => `  return vec4f(${UNREACHED});` }, // (an engine does the work: fronts.js),
    uses: ['smoke that goes around a photo on a page', 'a wave when an element comes into view'],
  },
  lamp: {
    hidden: true, // older graphs keep it; a new lamp is the Light node with Light Cast or Light Spread
    group: 'Page', title: 'Lamp light',
    help: 'Light from the element with the role "light". It falls off with distance, and obstacles cast a shadow.',
    out: { out: (c) => { c.lib('mask'); c.lib('lamp'); c.read('mask'); return '  return vec4f(lampLight(p, i32(U.shadow)));'; } },
  },
};
