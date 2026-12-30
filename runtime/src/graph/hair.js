// bbops live — Hair and Hanging Letters: two recipes (recipes.js) for strands that swing.
//
// Both are the same three blocks: a Strands makes them, a Points block with a Hold Together lets them swing, and a Render
// Lines draws them. Hair adds a body and light; Hanging Letters puts a letter at the end of every strand.

import { keep, knobs, sketch } from './made.js';
import { PORT } from './types.js';

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
const portsOf = (def) => def.in.map((i) => ({ name: i.name, help: i.help }));

export const HAIR = {
  moves: true,
  group: 'Recipes', title: 'Hair', also: ['Fur', 'Grass', 'Strands', 'Groom', 'Wig', 'Beard', 'Fringe', 'Fibres', 'Threads', 'Lines', 'Seaweed', 'Tentacles'],
  help: 'Grows hair out of points, lets it swing and lights it. Wire points that face outwards into "points" (a Point Pattern on "sphere", or any points with a Point Normal) and the shape they stand on into "volume": the hair lies over it and it stands in the same light. ' +
    'The colour of a point is that of its hair. Wire the "flow" of a Pointer into "push" and the mouse combs it. ' +
    'Inside are a Strands, a Points block with a Point Force and a Hold Together, a Render Lines, a Light and a Shade: press I to see them, and "Make editable" to change more.',
  uses: ['fur or long hair on a shape that turns', 'a field of grass in the wind', 'thousands of glowing threads'],
  in: [{ name: 'points', type: 'points', help: 'the roots: every point is a lock of hair, with the colour of the point' },
    { name: 'volume', type: 'volume', help: 'what it stands on: a Shape 3D, an Extrude' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' },
    { name: 'push', type: 'vector', help: 'a direction (x, y) per place that pushes the hair, in pixels per second, such as the "flow" of a Pointer; "comb" says how hard' },
    { name: 'around', type: 'color', help: 'what is all around, for the body to mirror: a Studio Light, or a photo of a room all the way round' }],
  fresh: { shadowAt: 'every lock' }, // a new Hair is lit faster; an older graph keeps its picture
  types: { out: 'color', points: 'points', depth: { type: 'mono', label: 'depth' } },
  params: {
    length: { v: 220, min: 1, max: 4000, soft: [10, 600], help: 'how long the hair is, in pixels' },
    stiff: { v: 0.2, min: 0, max: 1, help: 'how well it keeps its shape: 0 hangs down as thread, 1 stands as wire' },
    wind: { v: 0.25, min: 0, max: 10, soft: [0, 2], help: 'how hard the wind blows through it' },
    messy: { v: 0.25, min: 0, max: 2, soft: [0, 1], help: 'how wild it grows: 0 is combed' },
    comb: { tab: 'Swing', v: 0.4, min: 0, max: 10, soft: [0, 2], help: 'how hard the mouse combs it: what comes in at "push". 0 does nothing' },
    thick: { v: 1, min: 0.05, max: 20, soft: [0.2, 4], help: 'how thick a hair is' },
    move: { tab: 'Swing', v: 'swings', choice: ['swings', 'stands'], fixed: true, help: '"swings" gives it weight, so it lags behind and swings on; it has a memory. "stands" has none: it bends in the wind at once, costs less and can be scrubbed' },
    hairs: { tab: 'Lock', v: '4', choice: ['1', '2', '4', '8', '16', '32'], fixed: true, help: 'how many hairs a lock has: every point gives this many, beside each other' },
    points: { tab: 'Lock', v: '16', choice: ['8', '16', '32', '64'], fixed: true, help: 'how many points a hair has: more bend finer, for long hair' },
    spread: { tab: 'Lock', v: 10, min: 0, max: 1000, soft: [0, 60], help: 'how far the hairs of a lock lie apart, in pixels' },
    clump: { tab: 'Lock', v: 0.6, min: -1, max: 1, help: '1 brings them together at the end, as wet hair; 0 keeps them apart; below 0 they fan out' },
    vary: { hidden: true, tab: 'Lock', v: 0.3, min: 0, max: 1, help: 'how much shorter some of it is' },
    gravity: { tab: 'Swing', v: 0.6, min: -4, max: 4, soft: [0, 2], help: 'how heavy it is; below 0 it floats up, as under water' },
    calm: { show: { move: ['swings'] }, tab: 'Swing', v: 3, min: 0, max: 20, soft: [0, 6], help: 'how soon it comes to rest: 0 swings on for a long time' },
    light: { tab: 'Light', v: -120, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front' },
    low: { hidden: true, tab: 'Light', v: 35, min: 1, max: 90, help: 'how high the light stands, in degrees' },
    strength: { hidden: true, tab: 'Light', v: 3, min: 0, max: 10, help: 'how bright the light is' },
    sky: { hidden: true, tab: 'Light', v: 0.15, min: 0, max: 3, soft: [0, 1], help: 'soft light from all around, so the dark side is not black' },
    shine: { tab: 'Light', v: 0.6, min: 0, max: 5, soft: [0, 2], help: 'how much it shines' },
    dull: { tab: 'Light', hidden: true, v: 0.3, min: 0, max: 1, help: 'how wide the shine is: 0 is a thin bright band, 1 is wool' },
    through: { hidden: true, tab: 'Light', v: 0.3, min: 0, max: 2, soft: [0, 1], help: 'how much light comes through when the lamp is behind it' },
    shadow: { hidden: true, tab: 'Light', v: 1, min: 0, max: 1, help: 'how dark it gets deep in the hair' },
    colour: { hidden: true, tab: 'Light', v: [1, 0.95, 0.88], port: false, help: 'the colour of the light' },
    bodyShadow: { label: 'body shadow', tab: 'Light', v: 0.6, min: 0, max: 1, help: 'how dark the shadow is that the shape in "volume" throws on the hair, and on itself: the hair behind it is out of the light. 0 is none, as it was before' },
    shadowAt: { hidden: true, label: 'shadow at', tab: 'Light', v: 'every hair', choice: ['every hair', 'every lock'], fixed: true, help: 'where the shadow of the shape in "volume" on the hair is worked out: at every hair, or once for each lock its hairs are drawn round (far cheaper on a large head of hair, as many times as "hairs"; that shadow is about as wide as a lock, so it hardly shows)' },
  },
  out: { out: out.out, points: out.out, depth: out.out },
  inside: 'made',
};
export function hair(params) {
  const w = (k) => word(HAIR, params, k), swings = w('move') === 'swings';
  return keep('hair', ['move', 'hairs', 'points', 'colour', 'shadowAt'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: portsOf(HAIR), knobs: knobs(HAIR) });
    // (a phone carries about this much of it at 60 pictures a second: measured, plan/hair-and-strands-21-dec-2026.md)
    g.put('grow', 1, 0.6, 'strands', { params: { points: w('points'), web: Math.floor(Math.min(40960 / +w('points'), 10240 / +w('hairs'))), messy: 0.05, stiff: 0.45, margin: 3, noise: 'curl', nscale: 260, nspeed: swings ? 0 : 0.5, droop: 0.15 } });
    g.wire(['in', 'points'], 'grow', 'points'); g.wire(['in', 'volume'], 'grow', 'volume'); g.knob('length', 'grow'); g.knob('vary', 'grow');
    if (swings) g.knob('messy', 'grow', 'push');
    let from = 'grow';
    if (swings) {
      g.put('begin', 2, 0.6, 'pointsbegin', { block: 'end', params: { number: 'as source', points: 'by target', life: 0, stagger: 0 } }); g.wire('grow', 'begin', 'source');
      g.put('blow', 3, 0.6, 'pointforce', { params: { noise: 'curl', nscale: 420, nspeed: 0.5 } }); g.wire('begin', 'blow', 'points'); g.wire(['in', 'push'], 'blow', 'force'); g.knob('comb', 'blow', 'strength', [0, 6]); g.knob('comb', 'blow', 'most', [0, 10000]); g.knob('gravity', 'blow', 'y', [0, 1500]); g.knob('wind', 'blow', 'x', [0, 300]); g.knob('wind', 'blow', 'push', [0, 1500]);
      g.put('hold', 4, 0.6, 'holdtogether', { params: { longest: w('points') } }); g.wire('blow', 'hold', 'points'); g.wire('grow', 'hold', 'shape'); g.wire(['in', 'volume'], 'hold', 'volume'); g.knob('stiff', 'hold');
      g.put('end', 5, 0.6, 'pointsend', { params: { fade: 0 } }); g.wire('hold', 'end', 'points'); g.knob('calm', 'end', 'drag');
      from = 'end';
    } else {
      // (without a memory the wind bends the strand itself, on top of how it grew)
      g.wire(['in', 'push'], 'grow', 'direction'); g.knob('comb', 'grow', 'strength', [0, 0.002]); g.knob('gravity', 'grow', 'droop'); g.knob('stiff', 'grow');
      g.put('gust', 1, 2.4, 'math', { params: { op: 'expression', expr: 'a + 0.6 * b' } }); g.wire(['in', 'messy'], 'gust', 'a'); g.wire(['in', 'wind'], 'gust', 'b'); g.nodes.grow.ports.push('push'); g.wire('gust', 'grow', PORT + 'push');
    }
    g.put('draw', 6, 0.6, 'renderlines', { params: { strands: w('hairs'), end: 0.15, ...(w('shadowAt') === 'every lock' ? { shadowAt: 'every strand' } : null) } }); g.wire(from, 'draw', 'points'); g.wire(['in', 'camera'], 'draw', 'camera'); g.knob('thick', 'draw', 'width'); g.knob('spread', 'draw'); g.knob('clump', 'draw');
    g.put('body', 6, 2.4, 'volumesurface', { only: 'volume' }); g.wire(['in', 'volume'], 'body', 'volume'); g.wire(['in', 'camera'], 'body', 'camera');
    g.put('skin', 7, 2.4, 'surface', { params: { gloss: 0, rough: 1, fresnel: 0 }, only: 'volume' }); g.wire(['body', 'surface'], 'skin', 'surface'); // (the shine is that of the hair)
    g.put('sun', 6, 4, 'lightsrc', { params: { kind: 'sun', colour: w('colour') } }); g.knob('light', 'sun', 'angle'); g.knob('low', 'sun', 'elevation'); g.knob('strength', 'sun', 'intensity');
    g.put('shade', 7, 0.6, 'shade', { params: { tone: 'film', environment: [0.55, 0.65, 0.8], shadowRoom: 80 } }); g.wire(['draw', 'surface'], 'shade', 'surface'); g.wire(['skin', 'surface'], 'shade', 'surface2'); g.wire(['sun', 'light'], 'shade', 'light'); g.wire(['in', 'around'], 'shade', 'around');
    // The shape the hair stands on is the world of the Shade too: it throws its shadow on the threads (lineslight.js).
    g.wire(['in', 'volume'], 'shade', 'world'); g.knob('bodyShadow', 'shade', 'shadows');
    g.knob('sky', 'shade', 'ambient'); g.knob('shine', 'shade', 'gloss'); g.knob('dull', 'shade', 'rough'); g.knob('through', 'shade', 'fresnel'); g.knob('shadow', 'shade', 'pointShadows');
    g.put('out', 8, 0.6, 'subout', { ports: [{ name: 'out' }, { name: 'points' }, { name: 'depth' }] }); g.wire('shade', 'out', 'out'); g.wire(from, 'out', 'points'); g.wire(['shade', 'depth'], 'out', 'depth');
    return { nodes: g.nodes, wires: g.wires };
  });
}

export const HANGINGLETTERS = {
  moves: true,
  group: 'Recipes', title: 'Hanging Letters', also: ['Letters on cords', 'Swinging letters', 'Pendulum', 'Mobile', 'Rope', 'String', 'Lamps', 'Garland', 'Dangling'],
  help: 'Hangs every letter of a Text on a cord. At rest they stand where the Text has them; the wind makes them swing, and what you wire into "push" does too. ' +
    'Other points work as well: "points" gives where they hang now, for a Render Points or lamps of your own. ' +
    'Inside are a Strands (the cords), a Points block with a Hold Together, and a Point Blend that brings the letters to the ends: press I to see them, and "Make editable" to change more.',
  uses: ['a title that hangs and swings', 'lamps on cords above a menu'],
  in: [{ name: 'points', type: 'points', help: 'what hangs: the points of a Text' },
    { name: 'push', type: 'vector', help: 'a direction (x, y) per place that pushes them, in pixels per second, such as the "flow" of a Pointer; "comb" says how hard' }],
  types: { out: 'color', points: 'points' },
  params: {
    length: { v: 300, min: 1, max: 4000, soft: [20, 1000], help: 'how long the cords are, in pixels' },
    wind: { v: 0.5, min: 0, max: 10, soft: [0, 2], help: 'how hard the wind blows' },
    comb: { v: 0.4, min: 0, max: 10, soft: [0, 2], help: 'how hard the mouse pushes them: what comes in at "push". 0 does nothing' },
    calm: { v: 1, min: 0, max: 20, soft: [0, 5], help: 'how soon they come to rest: 0 swing on for a long time' },
    gravity: { v: 1, min: 0.05, max: 10, soft: [0.2, 3], help: 'how heavy they are: heavy letters swing fast and stay straighter' },
    thick: { v: 1, min: 0, max: 20, soft: [0, 5], help: 'how thick the cords are, in pixels; 0 hides them' },
  },
  out: { out: out.out, points: out.out },
  inside: 'made',
};
export function hangingLetters() {
  return keep('hangingletters', [], () => {
    const g = sketch(), LONG = 16;
    g.put('in', 0, 1, 'subin', { ports: portsOf(HANGINGLETTERS), knobs: knobs(HANGINGLETTERS) });
    // Where the cord is tied: straight above the letter, "length" pixels higher (y in thousands of pixels, minus length / 1000).
    g.put('up', 1, 0.6, 'math', { name: 'where the cord is tied', params: { op: 'subtract', on: 'y', unit: 1000, value: 0.3 } }); g.wire(['in', 'points'], 'up', 'a'); g.knob('length', 'up', 'value', [0, 0.001]);
    g.put('cords', 2, 0.6, 'strands', { params: { points: String(LONG), noise: 'off', droop: 1, stiff: 0, vary: 0, messy: 0 } }); g.wire('up', 'cords', 'points'); g.knob('length', 'cords');
    g.put('begin', 3, 0.6, 'pointsbegin', { block: 'end', params: { number: 'as source', points: '65536', life: 0, stagger: 0 } }); g.wire('cords', 'begin', 'source');
    g.put('blow', 4, 0.6, 'pointforce', { params: { noise: 'curl', nscale: 700, nspeed: 0.4 } }); g.wire('begin', 'blow', 'points'); g.wire(['in', 'push'], 'blow', 'force'); g.knob('comb', 'blow', 'strength', [0, 6]); g.knob('comb', 'blow', 'most', [0, 10000]); g.knob('gravity', 'blow', 'y', [0, 1500]); g.knob('wind', 'blow', 'push', [0, 400]);
    g.put('hold', 5, 0.6, 'holdtogether', { params: { stiff: 0, longest: String(LONG) } }); g.wire('blow', 'hold', 'points'); g.wire('cords', 'hold', 'shape');
    g.put('end', 6, 0.6, 'pointsend', { params: { fade: 0 } }); g.wire('hold', 'end', 'points'); g.knob('calm', 'end', 'drag');
    g.put('draw', 7, 0, 'renderlines'); g.wire('end', 'draw', 'points'); g.knob('thick', 'draw', 'width');
    g.put('ends', 7, 1.6, 'piecepoints', { name: 'the end of every cord', params: { by: 'path', keep: 'last', turn: 'along' } }); g.wire('end', 'ends', 'points');
    g.put('there', 8, 1.6, 'pointblend', { params: { amount: 1, mix: 'place and turn' } }); g.wire(['in', 'points'], 'there', 'points'); g.wire('ends', 'there', 'target');
    g.put('letters', 9, 1.6, 'rendertype'); g.wire('there', 'letters', 'points');
    g.put('both', 10, 0.6, 'blend'); g.wire('draw', 'both', 'a'); g.wire('letters', 'both', 'b');
    g.put('out', 11, 0.6, 'subout', { ports: [{ name: 'out' }, { name: 'points' }] }); g.wire('both', 'out', 'out'); g.wire('there', 'out', 'points');
    return { nodes: g.nodes, wires: g.wires };
  });
}
