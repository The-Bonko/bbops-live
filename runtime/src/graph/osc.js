// bbops live — OSC In and OSC Out: numbers from TouchOSC, TouchDesigner, Max, a sensor board or a light desk, and back.
//
// They work as Page In and Event Out do (graph/nodes/visitor.js), through the bridge tools/oscbridge.mjs: a browser
// cannot open the UDP ports of OSC itself (core/osc.js). What comes in is given by name to the log of the Page In, as
// "osc:<address>" (and "osc:<address>:<n>" for its further arguments), stamped with the step it came at, so a run that
// gets the same at the same steps is the same run. A render hears nothing: OSC In gives "value" there.

import { MEMO, NO_EVENT, fires } from './nodekit.js';
import { OSC_BRIDGE, oscName } from '../core/osc.js';

export { oscName };

const BRIDGE = { v: OSC_BRIDGE, text: true, tab: 'Bridge', help: 'where tools/oscbridge.mjs listens for the page (a WebSocket address). Start it with node tools/oscbridge.mjs; it hears OSC on UDP port 9000 and sends to 127.0.0.1:9002' };

export const oscInNode = {
  topics: ['Interaction>midiin'], after: ['remap', 'smooth', 'scenes'],
  icon: '<circle cx="6" cy="12" r="2"/><path d="M10 8a6 6 0 0 1 0 8M13 5a10 10 0 0 1 0 14M16 2a14 14 0 0 1 0 20"/>',
  uses: ['a fader on a phone with TouchOSC that sets the speed', 'a sensor in a museum that starts a scene'],
  moves: true,
  group: 'Input', title: 'OSC In', also: ['OSC', 'Open Sound Control', 'TouchOSC', 'TouchDesigner', 'Max', 'Sensor', 'Arduino', 'UDP', 'Network', 'Remote', 'Light desk'],
  help: 'A number that comes in over OSC, such as a fader of TouchOSC or a sensor. A browser cannot hear OSC itself: start the bridge beside it with node tools/oscbridge.mjs, ' +
    'which hears OSC on UDP port 9000 and hands it to the page. "address" is the OSC address, such as /1/fader1; "argument" which of its numbers (0 is the first). ' +
    'Until something comes in it gives "value", and a render never hears OSC: it gives "value" too. "age" is the seconds since a message came.',
  in: [],
  types: { out: 'value', age: 'value' },
  params: {
    address: { v: '/fader', text: true, help: 'the OSC address it listens to, such as /1/fader1' },
    argument: { v: 0, min: 0, max: 15, step: 1, help: 'which number of the message: 0 is the first (an accelerometer sends x, y and z as 0, 1 and 2)' },
    value: { v: 0, min: -1000, max: 1000, soft: [0, 1], help: 'what it gives until a message comes' },
    bridge: BRIDGE,
    now: { v: 0, hidden: true }, at: { v: -1000000, hidden: true },
  },
  out: { out: (c) => `  return vec4f(U.${c.id}_now);`, age: (c) => `  return vec4f(U.time - U.${c.id}_at);` },
};

export const oscOutNode = {
  topics: ['Interaction>eventout'], after: [],
  icon: '<circle cx="18" cy="12" r="2"/><path d="M14 8a6 6 0 0 0 0 8M11 5a10 10 0 0 0 0 14M8 2a14 14 0 0 0 0 20"/>',
  uses: ['a light desk that flashes when a word lands', 'TouchDesigner that changes its scene on a click in the work'],
  event: true, osc: true,
  group: 'Input', title: 'OSC Out', also: ['OSC', 'Open Sound Control', 'Send', 'TouchDesigner', 'Max', 'Light desk', 'Network', 'Trigger out', 'UDP'],
  help: 'Sends an OSC message every time "source" fires (see Toggle), with the number of times it fired: to TouchDesigner, Max, a light desk. ' +
    'It goes through the bridge, node tools/oscbridge.mjs, which sends it on to UDP 127.0.0.1:9002 (or where --send says). The page hears it too, as the event "bbops-live:event" of an Event Out. It looks a few times per second.',
  in: [{ name: 'source', default: NO_EVENT, help: 'an age that falls back to 0 on an event, or a level' }],
  types: { out: 'value' },
  params: {
    name: { v: '/bbops/event', text: true, asset: true, help: 'the OSC address it sends to, such as /scene/next' },
    mode: { v: 'event', choice: ['event', 'level'], help: '"event": an age starts again. "level": a number rises above 0.5' },
    bridge: BRIDGE,
  },
  // x: how many times it fired, y: what came in one step ago, z: 1 once it has started (as an Event Out)
  state: {
    ...MEMO,
    step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(0.0, e, 1.0, 0.0); }
  return vec4f(s.x + select(0.0, 1.0, ${fires(c, 'e', 's.y')}), e, 1.0, 0.0);`,
  },
  out: { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` },
};
