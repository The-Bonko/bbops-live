// bbops live — Restart: an event starts the whole work again from step 0, as a new visit does.
//
// A game round ends and "play again" starts the next one; a museum screen that nobody touched for a minute goes back to
// its beginning. Both are the same thing: every memory (Points Begin, Block Begin, the simulations, Counters, Follows),
// every Director and Event and every value of the project go back to where they were at step 0. A value with "keep"
// keeps what it is now (a highscore), as it would after a reload. Because the step is fixed, the round after a restart
// is the same round again for the same input.
//
// It has no kernel of its own that anything reads: like an Event Out that is heard in the project (event.js,
// resolveHeard) it counts what fires on the card, and plain code at every step hears that count change (director.js).
// The runtime (index.js) starts again after the picture of that step. Only while the work plays live: a render, a take
// that is being recorded and the steps the studio takes to catch up with a scrub do not start again.

import { MEMO, NO_EVENT, fires } from './nodekit.js';

// What the nodes that are heard by the runtime itself share: they count the events on "source", as an Event Out does.
export const HEARD_STATE = {
  ...MEMO,
  // x: how many times it fired, y: what came in one step ago, z: 1 once it has started
  step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let e: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(0.0, e, 1.0, 0.0); }
  return vec4f(s.x + select(0.0, 1.0, ${fires(c, 'e', 's.y')}), e, 1.0, 0.0);`,
};
export const HEARD_OUT = { out: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);` };
// (the nodes the runtime hears itself: does.js)

export const restartNode = {
  group: 'Utility', title: 'Restart', added: '2026-12-29', rule: 'verb',
  topics: ['Interaction>eventout', 'Motion>director'], after: ['director', 'event'],
  also: ['Play again', 'Start again', 'Reset', 'Reset game', 'New game', 'Retry', 'Try again', 'Reload', 'Begin again', 'Game over', 'Attract loop', 'Idle reset'],
  icon: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  uses: ['"play again" after a game round: the score, the timer, the lives and every spark start over, the highscore stays', 'a museum screen that goes back to its first picture when nobody touched it for a minute'],
  help: 'Starts the whole work again from its first step when "source" fires (a click on a Button, a cue of a Director, an Event). ' +
    'Everything with memory goes back to step 0: points, blocks, simulations, Counters, Follows, Directors and Events, and every value of the project goes back to its start value. ' +
    'A value of the project with "keep" keeps what it is now, as after a reload: a highscore stays. The step is fixed, so for the same input the round after a restart is the same round. ' +
    'It acts only while the work plays live: not in a render, not while a take is recorded. In scene logic it is a "decide" that ends everything; wire the age of an Idle Pointer or a Director into it for a screen that starts again by itself.',
  in: [{ name: 'source', default: NO_EVENT, label: 'event', help: 'the event that starts everything again: an age that falls back to 0 (a click), or a level with mode "level"' }],
  types: { out: 'value' },
  params: {
    mode: { v: 'event', choice: ['event', 'level'], help: '"event": every click on "source" starts again. "level": when the number on "source" rises past 0.5' },
  },
  state: HEARD_STATE,
  out: HEARD_OUT,
};
