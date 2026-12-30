// bbops live — Play Sound: a short sound every time an event fires, a little higher or lower each time.
//
// A coin that is picked up, a button that is pressed, a spark that lands: a sound of a fraction of a second. It is made
// in the browser (blip, pop, chime, thud, tick: no file to load) or comes from a sound file. "vary" moves its pitch up or
// down by a few semitones per event, so a quick row of the same sound does not sound like a machine; how much is worked
// out from the count and "seed", so the same round sounds the same.
//
// Like Restart (restart.js) it counts on the card what fires on "source" and is heard by plain code at every step
// (director.js); core/sfx.js plays it. It plays only while the work plays live and only a step that was not heard
// before: scrubbing back, a render and the steps the studio takes to catch up are silent.

import { NO_EVENT } from './nodekit.js';
import { HEARD_STATE, HEARD_OUT } from './restart.js';

export const SOUNDS = ['blip', 'pop', 'chime', 'thud', 'tick', 'file'];

export const playSoundNode = {
  group: 'Input', title: 'Play Sound', added: '2026-12-29', rule: 'verb',
  topics: ['Interaction>audiohub'], after: ['event', 'counter'],
  also: ['Sound effect', 'SFX', 'Sample', 'One shot', 'Play sample', 'Beep', 'Click sound', 'Pickup sound', 'Audio on click', 'Trigger sound', 'Ding', 'Pling'],
  icon: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/>',
  uses: ['a soft pop every time a coin is picked up in a mini game, never twice the same pitch', 'a chime when a visitor touches a button on a museum screen'],
  help: 'Plays a short sound every time "source" fires: the click of a Button, a cue of a Director, an Event, the "hit" of Point Hits. ' +
    '"sound" is one made in the browser (blip, pop, chime, thud, tick) or a sound file. "pitch" sets it higher or lower in semitones, and "vary" moves each one by up to so many semitones up or down, so a quick row does not sound the same every time; the same round sounds the same. ' +
    'It sounds only while the work plays live, once per step: not when you scrub back, not in a render. A browser lets a page make sound only after a click in it. ' +
    'For sound that plays along with the timeline (music under a montage), use an Audio In.',
  in: [{ name: 'source', default: NO_EVENT, label: 'event', help: 'the event that plays it: an age that falls back to 0 (a click), or a level with mode "level"' }],
  types: { out: 'value' },
  params: {
    sound: { v: 'pop', choice: SOUNDS, help: 'what it plays: a sound made in the browser, or "file"' },
    src: { show: { sound: ['file'] }, v: '', text: true, file: 'audio/*', asset: true, help: 'the address of a short sound file, or choose one (mp3, wav, ogg, m4a or flac)' },
    volume: { v: 0.6, min: 0, max: 1, help: 'how loud, 0 to 1' },
    pitch: { v: 0, min: -24, max: 24, help: 'higher or lower, in semitones (12 is an octave)' },
    vary: { v: 2, min: 0, max: 12, help: 'each time up or down by at most so many semitones; 0 is always the same' },
    seed: { v: 1, min: 0, max: 1000, step: 1, help: 'another row of pitches for "vary"' },
    mode: { v: 'event', choice: ['event', 'level'], help: '"event": every click on "source" plays. "level": when the number on "source" rises past 0.5' },
  },
  state: HEARD_STATE,
  out: HEARD_OUT,
};
