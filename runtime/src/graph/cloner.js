// bbops live — Shape Cloner: a recipe (recipes.js) that puts one shape on many points and lets a wave run through them.
//
// Five blocks: a Point Pattern (where they stand), a Stagger (when each one moves), a Point Style (its size, turn and
// colour), a Shape whose form follows a Point Value (what it looks like meanwhile) and a Render Points.

import { keep, knobs, sketch } from './made.js';
import { PORT } from './types.js';

const out = { out: () => '  return vec4f(0.0);' };
// What "change" does to each shape: the slider of the Shape, how it is at rest and how it is at its furthest.
const CHANGES = {
  star: { slider: 'depth', from: 0.2, to: 0.88, params: { points: 4 } }, circle: { slider: 'width', from: 88, to: 8 }, lamp: { slider: 'width', from: 88, to: 88, params: { shape: 'circle' } }, ring: { slider: 'line', from: 420, to: 14 },
  box: { slider: 'round', from: 0, to: 1, params: { width: 78, height: 78 } }, polygon: { slider: 'round', from: 0, to: 1, params: { points: 3 } }, cross: { slider: 'depth', from: 0.35, to: 0.85 },
};
const ORDERS = { 'from the middle': 'from a place', 'from a place': 'from a place', 'in a direction': 'in a direction', 'one by one': 'forward', random: 'random' };

// At most 16 sliders to be seen (CONCEPT.md): what is hidden still counts in a graph that has it, and "Make editable" shows it.
export const SHAPECLONER = {
  moves: true,
  group: 'Recipes', title: 'Shape Cloner', also: ['Cloner', 'Duplicator', 'Copy to Points', 'Copies', 'Instances', 'Cavalry', 'Pattern of shapes', 'Array', 'Repeat', 'MoGraph', 'Stagger shapes', 'Instancing'],
  help: 'Puts one shape on many points and lets a wave run through them: every copy opens, turns and takes a colour in its own time. ' +
    'Wire a Falloff into "falloff" and the copies near it do the same, wherever you drag it or the mouse takes it; "wave: off" leaves only that. ' +
    'Wire a picture into "shape" for a shape of your own, with a Point Value inside it for what changes. A "click" or an Onset in "time" plays the wave from there. ' +
    'Inside are a Point Pattern, a Stagger, a Point Style, a Shape with a Point Value and a Render Points: press I to see them, and "Make editable" to change more.',
  uses: ['a poster of shapes that opens on the beat', 'a loading screen, or a background that answers the mouse', 'a sign with lamps that run round'],
  in: [{ name: 'falloff', type: 'mono', label: 'mask', help: 'where the copies change whatever the wave does: a Falloff, a Noise, the "motion" of a camera. Read at the fixed place of each copy' },
    { name: 'shape', type: 'color', help: 'a shape of your own in the place of the one below: the square in the middle of this picture lies on every point. Put a Point Value in it and it differs per copy' },
    { name: 'time', type: 'value', help: 'the seconds the wave counts on: the clock when nothing is wired in, or the seconds since a click or a kick' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' }],
  types: { out: 'color', points: 'points' },
  params: {
    form: { label: 'shape', v: 'star', choice: Object.keys(CHANGES), fixed: true, help: 'what stands on every point, and how it changes: a star opens, a box gets round, a ring thin, a lamp stays as it is; with something in "shape" that is it' },
    pattern: { v: 'hex', choice: ['grid', 'hex', 'rings', 'disc', 'line', 'random'], fixed: true, help: 'how the copies lie' },
    count: { v: 150, min: 1, max: 20000, soft: [1, 600], step: 1, port: false, help: 'about how many copies there are: a grid and rings are filled up to a whole number' },
    size: { v: 1, min: 0, max: 10, soft: [0, 2], help: 'how large they are: at 1 they just touch' },
    tempo: { v: 2, min: 0.05, max: 600, soft: [0.2, 8], help: 'how many seconds the wave takes to go through all of them' },
    overlap: { tab: 'Wave', v: 0.35, min: 0, max: 1, help: 'how many move at the same time: 0 is one after another, 1 all at once' },
    change: { hidden: true, v: 1, min: 0, max: 1, help: 'how much the shape itself changes: a star opens, a box gets round, a ring thin' },
    grow: { tab: 'Look', v: 0.6, min: 0, max: 6, soft: [0, 2], help: 'how large a copy becomes when it changes: 1 stays the same, 0 is gone' },
    turn: { tab: 'Look', v: 90, min: -720, max: 720, soft: [-180, 180], help: 'how many degrees it turns meanwhile' },
    colour: { tab: 'Look', v: [0.93, 0.94, 0.96], port: false, help: 'the colour at rest' },
    accent: { tab: 'Look', v: [0.867, 1, 0.459], port: false, help: 'the colour it changes to' },
    wave: { tab: 'Wave', v: 'back and again', choice: ['back and again', 'again', 'back', 'stay', 'off'], fixed: true, help: 'what the wave does at its end: go back and start again, start again, go back once, or stay. "off": there is no wave, only what comes in at "falloff"' },
    order: { show: { wave: ['back and again', 'again', 'back', 'stay'] }, tab: 'Wave', v: 'from the middle', choice: Object.keys(ORDERS), fixed: true, help: 'who goes first' },
    px: { hidden: true, show: { order: ['from a place'] }, tab: 'Wave', v: 20, min: 0, max: 100, help: 'for "from a place": where it starts, in % of the canvas width' },
    py: { hidden: true, show: { order: ['from a place'] }, tab: 'Wave', v: 80, min: 0, max: 100, help: 'for "from a place": where it starts, in % of the canvas height' },
    direction: { show: { order: ['in a direction'] }, tab: 'Wave', v: 0, min: -180, max: 180, help: 'for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom' },
    rest: { hidden: true, tab: 'Wave', v: 0.4, min: 0, max: 600, soft: [0, 5], help: 'how many seconds it rests before it goes back or starts again' },
    ease: { tab: 'Wave', v: 'smooth', choice: ['linear', 'smooth', 'ease out', 'overshoot', 'bounce'], fixed: true, help: 'how a copy changes: at one speed, softly, fast at first, past the end and back, or with a few bounces' },
    x: { hidden: true, tab: 'Place', v: 50, min: 0, max: 100, help: 'the middle of them all, in % of the canvas width' },
    y: { hidden: true, tab: 'Place', v: 50, min: 0, max: 100, help: 'the middle of them all, in % of the canvas height' },
    width: { tab: 'Place', v: 150, min: 1, max: 400, soft: [10, 200], port: false, help: 'how wide the pattern is, in % of the canvas height' },
    height: { tab: 'Place', v: 84, min: 1, max: 400, soft: [10, 100], port: false, help: 'how high the pattern is, in % of the canvas height' },
  },
  out: { out: out.out, points: out.out },
  inside: 'made',
};

// How a pattern holds about so many: the sliders of the Point Pattern, and the room of one copy in % of the canvas height.
export function laidOut(pattern, count, w, h) {
  const n = Math.max(1, Math.round(count)), each = Math.sqrt((w * h) / n);
  if (pattern === 'line') return { sliders: { count: n }, room: w / Math.max(n - 1, 1) };
  if (pattern === 'disc') return { sliders: { count: n }, room: each * Math.sqrt(Math.PI / 4) };
  if (pattern === 'random') return { sliders: { count: n }, room: each };
  if (pattern === 'rings') { const rings = Math.max(1, Math.round((Math.sqrt(1 + (4 * Math.max(n - 1, 0)) / 3) - 1) / 2)); return { sliders: { rings, each: 6 }, room: Math.min(w, h) / 2 / rings }; }
  const columns = Math.max(1, Math.round(w / each)), rows = Math.max(1, Math.round(n / columns));
  return { sliders: { columns, rows }, room: Math.min(columns > 1 ? w / (columns - (pattern === 'hex' ? 0 : 1)) : w, rows > 1 ? h / (rows - 1) : h) };
}

const LIVE = Object.keys(SHAPECLONER.params).filter((k) => typeof SHAPECLONER.params[k].v === 'number' && SHAPECLONER.params[k].port !== false);
export function shapeCloner(params) {
  const d = SHAPECLONER.params, w = (k) => { const v = params?.[k]; return v === undefined || (d[k].choice && !d[k].choice.includes(v)) ? d[k].v : v; };
  return keep('shapecloner', Object.keys(d).filter((k) => !LIVE.includes(k)).map((k) => JSON.stringify(w(k))), () => {
    const g = sketch(), { sliders, room } = laidOut(w('pattern'), w('count'), w('width'), w('height')), order = w('order'), form = w('form'), change = CHANGES[form], wave = w('wave') !== 'off';
    g.put('in', 0, 1, 'subin', { ports: SHAPECLONER.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs({ params: Object.fromEntries(LIVE.map((k) => [k, d[k]])) }) });
    g.put('places', 1, 0, 'pattern', { params: { pattern: w('pattern'), width: w('width'), height: w('height'), size: +(room * 5.4).toFixed(3), colour: w('colour'), ...sliders } }); g.knob('x', 'places'); g.knob('y', 'places');
    let from = 'places';
    if (wave) {
      g.put('wave', 2, 0, 'stagger', { params: { order: ORDERS[order], then: w('wave'), ease: w('ease'), ...(order === 'from the middle' ? { reach: +(Math.hypot(w('width'), w('height')) / 2).toFixed(2) } : {}) } });
      g.wire('places', 'wave', 'points'); g.wire(['in', 'time'], 'wave', 'time'); g.knob('tempo', 'wave', 'length'); g.knob('overlap', 'wave'); g.knob('rest', 'wave');
      if (order === 'from a place') { g.knob('px', 'wave'); g.knob('py', 'wave'); }
      if (order === 'from the middle') { g.knob('x', 'wave', 'px'); g.knob('y', 'wave', 'py'); }
      if (order === 'in a direction') g.knob('direction', 'wave');
      from = 'wave';
    }
    // The falloff at the fixed place of each copy, on top of the wave: whichever of the two is further.
    g.put('near', 3, 0, 'pointcode', { params: { code: `@t = ${wave ? 'max(@t, A(q.home.xy).x)' : 'A(q.home.xy).x'};\nq.size = q.size * U.view.y / 1080.0; // the copies fit whatever the size of the canvas` } }); g.wire(from, 'near', 'points'); g.wire(['in', 'falloff'], 'near', 'a');
    g.put('looks', 4, 0, 'pointstyle', { params: { by: 'name', name: 't', tint: 1, colour: w('accent') } }); g.wire('near', 'looks', 'points'); g.knob('grow', 'looks', 'size'); g.knob('turn', 'looks');
    g.put('each', 2, 2.2, 'pointvalue', { params: { name: 't', low: change.from, alone: 0 } }); g.knob('change', 'each', 'high', [change.from, change.to]);
    g.put('shape', 3, 2.2, 'shape', { params: { shape: form, width: 88, height: 88, ...change.params }, ports: [change.slider] }); g.wire('each', 'shape', PORT + change.slider);
    g.put('draw', 5, 0.8, 'renderpoints', { params: { shape: 'stamp', blend: 'over', grid: 'fine' } }); g.wire('looks', 'draw', 'points'); g.wire('shape', 'draw', 'stamp'); g.wire(['in', 'shape'], 'draw', 'stamp'); g.wire(['in', 'camera'], 'draw', 'camera'); g.knob('size', 'draw', 'scale');
    g.put('out', 6, 0.8, 'subout', { ports: [{ name: 'out' }, { name: 'points' }] }); g.wire('draw', 'out', 'out'); g.wire('looks', 'out', 'points');
    return { nodes: g.nodes, wires: g.wires };
  });
}
