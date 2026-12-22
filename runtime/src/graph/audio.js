// bbops live — sound as blocks: Audio In, and the small blocks behind it (Band, Onset, Beat, Sections, Spectrum).
//
// As CHOPs in TouchDesigner: one source gives the sound on a wire of its own type, "audio", and small blocks make
// numbers of it. What comes out of a block is a plain Value, for any slider, a Drive or a channel of a Conductor;
// Spectrum gives a field.
//
// On the video card the wire "audio" is one place in the file: vec4f(step of the file, steps in the file, gain,
// the step counted on over loops, see HOLDS). The numbers of the sound itself were worked out when the file was loaded (core/audiotable.js) and
// stand in one grid, "audio": a column of AUDIO_W x AUDIO_ROWS cells for every output of every block (and for the
// "level" of an Audio In), four steps to a cell. A block reads the cell of the step its Audio In says. The place in
// the file follows from the clock alone, so a block scrubs exactly, and the twin of a node behind a delay (delay.js)
// reads its own, later clock. A Spectrum reads a second grid, "spectrum": for every Spectrum a ring of the last
// SPECTRUM_RING steps it can show, 64 bands four to a cell, which the runtime fills step by step (core/audio.js). So it
// costs the same for a song of an hour as for a jingle, and a live sound can fill it in the same way.

import { FPS, LOW, HIGH, BANDS, DRUMS } from '../core/audiotable.js';
import { NOTES } from '../core/tones.js';

export const AUDIO_W = 2048, AUDIO_ROWS = 8; // 65536 steps, four to a cell: 18 minutes of sound
export const AUDIO_MOST = 64; // columns in one graph
export const SPECTRUM_RING = 640; // steps: the longest Spectrum (10 s) and a frame of 16 steps fit in it
export const SPECTRUM_ROWS = SPECTRUM_RING * (BANDS / 4) / AUDIO_W; // 5 rows (160 KB) for every Spectrum
export const SPECTRUM_LONGEST = 10; // seconds
export const SPECTRUM_MOST = 4; // Spectrum nodes in a graph
// The audio wire: x the step of the file, y how many steps it has, z the gain, w the step counted on over the loops of
// a file that loops (so it can be below 0, before the start), or HOLDS for one that holds.
const HOLDS = -1000000;
export const BAND_LEVEL = { low: LOW, high: HIGH }; // the preset "Level": a Band over everything
export const NEVER = '1000000.0'; // an age: it has not happened (yet)
// What a block gives, for each output: which columns it has.
export const COLUMNS = { audioin: ['level'], band: ['out'], onset: ['hit', 'count'], beat: ['phase', 'beat', 'bar', 'hit', 'tempo'], sections: ['index', 'age', 'progress', 'energy'], notes: [...NOTES, 'root', 'minor', 'age'] };
export const SOUND_NODES = new Set([...Object.keys(COLUMNS), 'spectrum']);

// The number of a step of the file in the column at row r: kernel text. a: the audio wire. none: before a file.
// gain: times the gain of the Audio In (a loudness).
const cell = (row, a, { gain = false, none = '0.0' } = {}) => `  if (${a}.y < 0.5) { return vec4f(${none}); }
  let k: i32 = i32(${a}.x + 0.5);
  let q: i32 = k / 4;
  let m: i32 = k - q * 4;
  let t: vec4f = audioRaw(vec2i(q % ${AUDIO_W}, ${row * AUDIO_ROWS} + q / ${AUDIO_W}));
  let v: f32 = select(select(t.w, t.z, m == 2), select(t.y, t.x, m == 0), m < 2);
  return vec4f(v${gain ? ` * ${a}.z` : ''}`;
// An output of a block that reads its column, or nothing (0) without sound.
const read = (out, more = {}) => (c) => {
  const a = c.audio('audio');
  if (!a) return `  return vec4f(${more.none || '0.0'});`;
  return `  let a: vec4f = ${a.fn}(p);
${cell(c.column(a.of, out), 'a', more)}${more.times ? ` * ${more.times(c)}` : ''});`;
};
// A live sound is a table that goes round (core/audiolive.js): it loops, and the runtime moves its start.
const loops = (c) => c.choice('end') === 'loop' || c.choice('from') !== 'file';
const SOUND_IN = { name: 'audio', type: 'audio', help: 'the sound: the "audio" of an Audio In' };
const RANGE = {
  low: { v: LOW, min: LOW, max: HIGH, soft: [20, 2000], port: false, help: 'the lowest frequency it listens to, in Hz' },
  high: { v: HIGH, min: LOW, max: HIGH, soft: [20, 16000], port: false, help: 'the highest frequency it listens to, in Hz' },
};

export const AUDIO_NODES = {
  audioin: {
    moves: true,
    group: 'Input', title: 'Audio In', also: ['Sound', 'Music', 'Song', 'Track', 'Audio file', 'Microphone', 'Mic', 'Live sound', 'mp3', 'wav', 'Soundtrack', 'Level', 'Loudness'],
    help: 'A sound file as input. "audio" is the sound itself, for the blocks that make numbers of it (Band, Onset, Beat, Sections, Spectrum); "level" is how loud it is, 0 to 1, at once. ' +
      'The whole file is worked out when it loads, a row for every step of 1/60 s, so scrubbing, a loop, a delay and a render are exact. You hear it while the timeline plays. ' +
      'A chosen file stays in this browser and is not inside the project file: on another computer you choose it again, or you give it an address.',
    uses: ['a title that breathes with the music of a clip', 'a museum screen whose light follows a soundtrack'],
    types: { audio: 'audio', level: 'value' },
    params: {
      from: { v: 'file', fixed: true, choice: ['file', 'mic', 'page'], help: 'file: a sound file, worked out whole, so everything is exact. mic: the microphone, live (the browser asks first). page: the sound of the page, live: an <audio> or <video> with data-live-audio, while it plays. Live there is only what came before; record a take in the Audio view to have a file of it' },
      src: { show: { from: ['file'] }, v: '', text: true, file: 'audio/*', asset: true, help: 'the address of a sound file, or choose one (mp3, wav, ogg, m4a or flac)' },
      start: { show: { from: ['file'] }, v: 0, min: 0, max: 36000, soft: [0, 60], wire: false, help: 'which second of the file plays at the start of the timeline' },
      gain: { v: 1, min: 0, max: 4, wire: false, help: 'louder or softer: every loudness of the blocks behind it times this, and what you hear' },
      end: { show: { from: ['file'] }, v: 'loop', fixed: true, choice: ['loop', 'hold'], help: 'after the end of the file: start again, or stay silent' },
      hear: { show: { from: ['file'] }, v: 'on', fixed: true, choice: ['on', 'off'], help: 'whether you hear it while the timeline plays; the numbers are the same either way' },
      steps: { v: 0, hidden: true }, // how many steps the file lasts, filled in when it has loaded (0: none)
    },
    out: {
      audio: (c) => `  let n: f32 = ${c.u('steps')};
  let k: f32 = floor((U.time + ${c.u('start')}) * ${FPS}.0 + 0.5);
  return vec4f(${loops(c) ? 'k - floor(k / max(n, 1.0)) * max(n, 1.0)' : 'clamp(k, 0.0, max(n - 1.0, 0.0))'}, n, ${c.u('gain')}, ${loops(c) ? 'k' : `${HOLDS}.0`});`,
      level: (c) => `  let a: vec4f = ${c.self('audio')}(p);
${cell(c.column(c.id, 'level'), 'a', { gain: true })});`,
    },
  },
  band: {
    moves: true,
    group: 'Input', title: 'Band', also: ['Level', 'Bass', 'Kick', 'Low', 'Mid', 'High', 'Treble', 'Hi-hat', 'Frequency', 'EQ', 'Audio', 'Sound', 'Loudness', 'Volume'],
    help: 'How loud the sound is between two frequencies, from 0 to 1: a kick or a bass between 40 and 150 Hz, a voice between 300 and 3000, hi-hats above 6000. ' +
      '1 is the loudest this band gets in the whole file. "attack" and "release" smooth it: the seconds it takes to rise and to fall. Wire "audio" of an Audio In into it and its output onto any slider. ' +
      'In the Audio view of the Context Panel you see the bands as boxes over the spectrum: drag a new box to make one, or drag a box to move its range. The preset "Level" listens to everything.',
    uses: ['a size that pulses with the kick drum', 'a light that flickers with the hi-hats'],
    in: [SOUND_IN],
    types: { out: 'value' },
    params: {
      low: { ...RANGE.low, v: 60 },
      high: { ...RANGE.high, v: 250 },
      attack: { v: 0.01, min: 0, max: 2, soft: [0, 0.5], port: false, help: 'seconds it takes to rise: 0 follows every hit at once' },
      release: { v: 0.15, min: 0, max: 4, soft: [0, 1], port: false, help: 'seconds it takes to fall again: longer is calmer' },
      gain: { v: 1, min: 0, max: 4, help: 'times this: 1 gives 0 to 1' },
    },
    out: { out: read('out', { gain: true, times: (c) => c.u('gain') }) },
  },
  onset: {
    moves: true,
    group: 'Input', title: 'Onset', also: ['Hit', 'Transient', 'Kick detect', 'Drum', 'Kick', 'Clap', 'Snare', 'Hi-hat', 'Peak', 'Trigger', 'Attack', 'Tick'],
    help: 'A tick when something starts: a drum hit, a note, a sudden rise. "hit" is the seconds since the last one, as the "click" of a Pointer, so an Envelope, a Keys on "time" or a Counter react to it at once; "count" is how many there were. ' +
      'Wire "audio" of an Audio In into it, or any number into "source": then it ticks where that number rises much faster than it usually does (the speed of the mouse, a Band). ' +
      'With sound, "drum" picks one drum out of the music: only the kicks, the claps and snares, or the hi-hats, so three Onsets on one Audio In move three things. On "any", "low" and "high" say which frequencies it listens to. The ticks are shown in the Audio view.',
    uses: ['a flash on every drum hit of a clip', 'a burst of particles when the mouse is flicked'],
    in: [SOUND_IN, { name: 'source', help: 'or a number: it ticks where it rises hard' }],
    types: { hit: 'value', count: 'value' },
    params: {
      drum: { v: 'any', choice: ['any', ...DRUMS], help: 'with sound: which drum it ticks at. "clap" is a snare as well; "any" is everything that starts between "low" and "high"' },
      low: { ...RANGE.low, show: { drum: ['any'] } }, high: { ...RANGE.high, show: { drum: ['any'] } },
      sensitivity: { v: 0.5, min: 0, max: 1, port: false, help: 'how small a rise still counts: 1 finds the softest hits' },
      gap: { v: 0.1, min: 0, max: 2, soft: [0, 0.5], port: false, help: 'seconds that at least lie between two ticks' },
    },
    out: {
      hit: (c) => (c.wired('audio') ? read('hit', { none: NEVER })(c) : `  return vec4f(${NEVER});`),
      count: (c) => (c.wired('audio') ? read('count')(c) : '  return vec4f(0.0);'),
    },
  },
  // An Onset on a plain number remembers: resolveOnsets() makes it this, so an Onset on sound stays without memory
  // (and a graph with one scrubs and jumps exactly).
  onsetlive: {
    hidden: true,
    group: 'Input', title: 'Onset',
    help: 'An Onset on a plain number (see Onset).',
    in: [{ name: 'source', help: 'the number: it ticks where it rises hard' }],
    types: { hit: 'value', count: 'value' },
    params: {
      ...RANGE,
      sensitivity: { v: 0.5, min: 0, max: 1, port: false },
      gap: { v: 0.1, min: 0, max: 2, port: false },
    },
    // x the seconds since the last tick, y the number one step ago, z 1 + the usual rise (0: not started), w how many.
    state: {
      prec: 'f32', scale: 32,
      step: (c) => `  let s: vec4f = ${c.grid}Raw(vec2i(0));
  let x: f32 = ${c.in('source', 'U.grid * 0.5')}.x;
  if (s.z < 0.5) { return vec4f(${NEVER}, x, 1.0, 0.0); }
  let rise: f32 = max(x - s.y, 0.0) / U.dt;
  let usual: f32 = s.z - 1.0;
  let k: f32 = 1.15 + (1.0 - clamp(${c.u('sensitivity')}, 0.0, 1.0)) * 1.6;
  let tick: bool = rise > usual * k + 0.001 && s.x + U.dt >= ${c.u('gap')};
  return vec4f(select(s.x + U.dt, 0.0, tick), x, 1.0 + mix(rise, usual, exp(-U.dt)), s.w + select(0.0, 1.0, tick));`,
    },
    out: {
      hit: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).x);`,
      count: (c) => `  return vec4f(${c.grid}Raw(vec2i(0)).w);`,
    },
  },
  beat: {
    moves: true,
    group: 'Input', title: 'Beat', also: ['Tempo', 'BPM', 'Rhythm', 'Bar', 'Measure', 'Pulse', 'Downbeat', 'Count'],
    help: 'The beat of the music. "phase" goes from 0 to 1 within a beat, "beat" and "bar" count them from 0, "hit" is the seconds since the last beat (as the "click" of a Pointer) and "tempo" the beats in a minute. ' +
      'The tempo and the first beat are found in the file when it loads; when it is wrong, type the tempo, and move the beats with "nudge". Wire "tempo" into the tempo of a Conductor and every Drive in beats follows the music.',
    uses: ['a logo that pulses on every beat of a clip', 'scenes that change every four bars of a song'],
    in: [SOUND_IN],
    types: { phase: 'value', beat: 'value', bar: 'value', hit: 'value', tempo: 'value' },
    params: {
      tempo: { v: 0, min: 0, max: 400, soft: [0, 200], port: false, help: 'beats in a minute; 0 finds it in the file' },
      nudge: { v: 0, min: -2, max: 2, soft: [-0.5, 0.5], port: false, help: 'moves every beat by so many seconds' },
      bar: { v: 4, min: 1, max: 32, soft: [2, 8], step: 1, port: false, help: 'beats in a bar' },
    },
    out: {
      phase: read('phase'), beat: read('beat'), bar: read('bar'), hit: read('hit', { none: NEVER }), tempo: read('tempo'),
    },
  },
  sections: {
    moves: true,
    group: 'Input', title: 'Sections', also: ['Parts', 'Song structure', 'Verse', 'Chorus', 'Drop', 'Phrase', 'Markers', 'Scene change', 'Segments'],
    help: 'The parts of a piece of music: intro, verse, chorus, a drop. "index" says which part it is (from 0), "age" the seconds since it began, "progress" how far it is (0 to 1), "energy" how loud the part is against the loudest. ' +
      'Wire "index" into the "pick" of a Scenes and every part shows another scene: a video clip. The parts are found in the file when it loads, on the beat; in the Audio view you move a border, split a part (double-click) or join two (double-click a border). ' +
      'Then "cuts" holds the seconds where each part begins; "auto" finds them again, "none" is one part.',
    uses: ['a video clip that changes scene with every part of the song', 'a light that is calm in the verse and wild in the chorus'],
    in: [SOUND_IN],
    types: { index: 'value', age: 'value', progress: 'value', energy: 'value' },
    params: {
      cuts: { v: 'auto', text: true, help: 'the seconds where a part begins (after the first, at 0), or "auto": found in the file' },
      amount: { v: 0.5, min: 0, max: 1, port: false, help: 'for "auto": more finds more parts' },
      least: { v: 8, min: 1, max: 60, soft: [2, 30], port: false, help: 'for "auto": seconds a part lasts at least' },
    },
    out: { index: read('index'), age: read('age'), progress: read('progress'), energy: read('energy') },
  },
  notes: {
    moves: true,
    group: 'Input', title: 'Notes', also: ['Chord', 'Key', 'Pitch', 'Tone', 'Harmony', 'Melody', 'Chroma', 'Piano', 'Root', 'Minor', 'Major'],
    help: 'Which notes sound in the music, whatever their octave: "c", "cs" (C sharp) and so on to "b" are 0 to 1, the strongest of the moment is 1. "out" is all twelve as a picture, from C on the left to B on the right. ' +
      '"root" is the note the chord stands on (0 is C, 11 is B), "minor" is 1 in a minor chord, and "age" is the seconds since the chord changed, as the "click" of a Pointer. Wire "audio" of an Audio In into it. ' +
      'It hears tones that last, so drums do not count; it is at its best with chords, a piano or a pad, and it guesses in a dense mix.',
    uses: ['a colour that changes with every chord', 'a row of twelve strings or keys that light up as they are played'],
    in: [SOUND_IN],
    types: { out: 'mono', ...Object.fromEntries([...NOTES, 'root', 'minor', 'age'].map((n) => [n, 'value'])) },
    params: {
      hold: { v: 0.25, min: 0, max: 2, soft: [0, 1], port: false, help: 'seconds a tone has to last to count: longer leaves out more of a melody and keeps the chords' },
      release: { v: 0.4, min: 0, max: 4, soft: [0, 2], port: false, help: 'seconds it takes to fade once it has stopped' },
    },
    out: {
      out: (c) => {
        const a = c.audio('audio');
        if (!a) return '  return vec4f(0.0);';
        const rows = NOTES.map((n) => c.column(a.of, n));
        return `  let a: vec4f = ${a.fn}(p);
  if (a.y < 0.5) { return vec4f(0.0); }
  let k: i32 = i32(a.x + 0.5);
  let q: i32 = k / 4;
  let m: i32 = k - q * 4;
  let n: i32 = i32(clamp(p.x / U.grid.x * 12.0, 0.0, 11.0));
  var row: i32 = ${rows[0]};
${rows.slice(1).map((r, i) => `  if (n == ${i + 1}) { row = ${r}; }\n`).join('')}  let t: vec4f = audioRaw(vec2i(q % ${AUDIO_W}, row * ${AUDIO_ROWS} + q / ${AUDIO_W}));
  return vec4f(select(select(t.w, t.z, m == 2), select(t.y, t.x, m == 0), m < 2));`;
      },
      ...Object.fromEntries([...NOTES, 'root', 'minor'].map((n) => [n, read(n)])), age: read('age', { none: NEVER }),
    },
  },
  spectrum: {
    moves: true,
    group: 'Input', title: 'Spectrum', also: ['Spectrogram', 'Frequencies', 'Equalizer', 'Analyser', 'FFT', 'Bars', 'Waterfall'],
    help: 'The sound as a field: from left to right the frequencies (low to high, as the ear hears them), from top to bottom the last seconds, now at the top. ' +
      'It is a field like any other, so a Ramp colours it, a Displace makes a landscape of it, and Field to Points makes bars or dots.',
    uses: ['an equaliser of bars that dances with the music', 'a landscape of sound that scrolls away'],
    in: [SOUND_IN],
    types: { out: 'mono' },
    params: {
      length: { v: 2, min: 0.05, max: SPECTRUM_LONGEST, soft: [0.1, 5], help: 'how many seconds from top to bottom; very short is one line of now' },
      range: { v: 60, min: 10, max: 120, soft: [20, 90], help: 'decibels below the loudest that still show: more shows the soft sounds too' },
      gain: { v: 1, min: 0, max: 4, help: 'times this' },
    },
    out: {
      out: (c) => {
        const a = c.audio('audio');
        if (!a) return '  return vec4f(0.0);';
        const base = c.spectrum(a, c.u('length'));
        // (k counts on over the loops of a file, so the steps of one frame never share a place in the ring)
        return `  let a: vec4f = ${a.fn}(p);
  if (a.y < 0.5) { return vec4f(0.0); }
  let uv: vec2f = clamp(p / U.grid, vec2f(0.0), vec2f(1.0));
  let loops: bool = a.w > ${HOLDS / 2}.0;
  let k: i32 = i32(select(a.x, a.w, loops) + 0.5 - floor(uv.y * clamp(${c.u('length')}, 0.0, ${SPECTRUM_LONGEST}.0) * ${FPS}.0));
  if (k < 0 && !loops) { return vec4f(0.0); }
  let b: f32 = clamp(uv.x * ${BANDS}.0 - 0.5, 0.0, ${BANDS - 1}.0);
  let b0: i32 = i32(floor(b));
  let b1: i32 = min(b0 + 1, ${BANDS - 1});
  let w0: f32 = spectrumBand(k, b0, ${base});
  let w1: f32 = spectrumBand(k, b1, ${base});
  let db: f32 = 10.0 * log(max(mix(w0, w1, b - f32(b0)), 1e-12)) / log(10.0);
  return vec4f(clamp(1.0 + db / max(${c.u('range')}, 1.0), 0.0, 1.0) * ${c.u('gain')});`;
      },
    },
  },
};

// The reader of the grid "spectrum": the power of band b at step k in the ring that starts at row r.
export const SPECTRUM_READER = `fn spectrumBand(k: i32, b: i32, r: i32) -> f32 {
  let i: i32 = (((k % ${SPECTRUM_RING}) + ${SPECTRUM_RING}) % ${SPECTRUM_RING}) * ${BANDS / 4} + b / 4;
  let m: i32 = b - (b / 4) * 4;
  let t: vec4f = spectrumRaw(vec2i(i % ${AUDIO_W}, r + i / ${AUDIO_W}));
  return select(select(t.w, t.z, m == 2), select(t.y, t.x, m == 0), m < 2);
}
`;

// An Onset with a number at "source" and no sound becomes the Onset that remembers (onsetlive), on the flat graph.
export function resolveOnsets(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [], into = (id, name) => wires.some((w) => w.to[0] === id && w.to[1] === name && nodes[w.from[0]]);
  const ids = Object.keys(nodes).filter((id) => nodes[id].type === 'onset' && !into(id, 'audio') && into(id, 'source'));
  if (!ids.length) return graph;
  return { ...graph, nodes: { ...nodes, ...Object.fromEntries(ids.map((id) => [id, { ...nodes[id], type: 'onsetlive' }])) } };
}
