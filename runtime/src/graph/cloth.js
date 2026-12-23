// bbops live — Cloth: a recipe (recipes.js) for a poster, a flag or a curtain with a picture on it.
//
// Inside is a grid of points in a Points block: a weight, a wind, a hand that takes hold of it, and a Hold Together on
// "sheet" (holdsheet.js). A Render Sheet draws it (rendersheet.js) and a Shade lights it. When all of its pins have let go
// and it has fallen, a Point Kill hangs up a new one.

import { keep, knobs, sketch } from './made.js';
import { PORT } from './types.js';

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
const SHAPES = { 'poster 5:7': [5, 7], 'wide 3:2': [3, 2], square: [1, 1], 'banner 1:3': [1, 3] }; // width and height of the sheet
const FINE = { coarse: 1200, normal: 4800, fine: 19200 }; // points in the sheet
const LIT = 'Light', HANG = 'Hanging';

export const CLOTH = {
  moves: true,
  group: 'Recipes', title: 'Cloth', also: ['Fabric', 'Poster', 'Flag', 'Curtain', 'Banner', 'Textile', 'Sheet', 'Sail', 'Tablecloth', 'Drape', 'Paper', 'Silk', 'Vellum', 'Simulation'],
  help: 'A piece of cloth with your picture on it: it hangs from pins, moves in the wind, and in Play you can take hold of it with the mouse and pull. Pull too hard and its pins let go: it falls, and a new one is hung up. ' +
    'Wire what should be on it into "picture": a Text, a film, anything. Wire a hit or a level of sound into "gust" and the wind blows with it. With a shape in "volume" it lies over that. ' +
    'Inside are a grid of points in a Points block with a Hold Together, a Render Sheet, a Light and a Shade: press I to see them, and "Make editable" to change more.',
  uses: ['a poster on a wall that visitors can pull off', 'a flag or a curtain that moves with the music', 'a cloth that drapes over an object'],
  in: [{ name: 'picture', type: 'color', help: 'what is on it: a Text, a film, any picture. It takes the middle of the canvas, with the shape of the cloth; where that is clear there is a hole' },
    { name: 'gust', type: 'mono', help: 'wind that comes and goes: 0 is none, 1 a hard gust, such as an Envelope on the kick of a song. "gusts" says how much it counts' },
    { name: 'volume', type: 'volume', help: 'a shape it lies on or blows against: a Shape 3D, an Extrude. It stands in the same light' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' },
    { name: 'pos', type: 'vector', help: 'where the hand is that takes hold of it, from 0 to 1 over the canvas: a finger of a Hand Tracker. Without it that is the mouse' },
    { name: 'press', type: 'mono', help: 'above 0.5 the hand holds on: the pinch of a Hand Tracker. Without it that is the button of the mouse' },
    { name: 'around', type: 'color', help: 'what is all around, for its shine to mirror: a Studio Light, or a photo of a room all the way round' }],
  types: { out: 'color', points: 'points', hangs: 'value', depth: { type: 'mono', label: 'depth' } },
  params: {
    size: { v: 78, min: 1, max: 400, soft: [20, 120], help: 'how high it is, in % of the canvas height' },
    x: { v: 50, min: -50, max: 150, soft: [0, 100], help: 'its middle, in % of the canvas width' },
    y: { v: 50, min: -50, max: 150, soft: [0, 100], help: 'its middle, in % of the canvas height' },
    wind: { v: 2.85, min: 0, max: 20, soft: [0, 6], help: 'how hard the wind blows: 0 is still air' },
    weight: { v: 0.6, min: -4, max: 6, soft: [0, 2], help: 'how heavy it is; below 0 it floats up' },
    stiff: { v: 0.3, min: 0, max: 1, help: 'how well it resists folds: 0 is silk, 0.3 is cotton, 1 is cardboard' },
    shape: { tab: HANG, v: 'poster 5:7', choice: Object.keys(SHAPES), fixed: true, help: 'its width and height' },
    pins: { tab: HANG, v: 'corners', choice: ['corners', 'top corners', 'top', 'left', 'none'], fixed: true, help: 'where it is held: "corners" is a poster, "top" a curtain, "left" a flag. "none" lets it fall, lying flat, onto what is in "volume"; it then stays out of itself where it folds' },
    breaks: { tab: HANG, v: 0.08, min: 0, max: 4, soft: [0, 0.5], help: 'how hard you have to pull before a pin lets go: 0.03 is easy, 0.3 is hard, 0 is never' },
    grab: { tab: HANG, v: 45, min: 0, max: 1000, soft: [0, 200], help: 'how large the hand is that takes hold of it, in pixels: 0 is none' },
    way: { tab: HANG, v: 60, min: -180, max: 180, help: 'where the wind blows to, in degrees: 0 towards you, 90 to the right, 180 away from you' },
    gusts: { tab: HANG, v: 1, min: 0, max: 10, soft: [0, 3], help: 'how hard the wind of "gust" is' },
    stretch: { tab: HANG, v: 0, min: 0, max: 1, help: 'how far it stretches: 0 is cloth, 1 is thin rubber' },
    fine: { hidden: true, tab: HANG, v: 'normal', choice: Object.keys(FINE), fixed: true, help: 'how small its folds can be: about 1200, 4800 or 19200 points. "fine" is for a computer with a good graphics card' },
    then: { hidden: true, tab: HANG, v: 'hang a new one', choice: ['hang a new one', 'stay down'], fixed: true, help: 'what happens when all of its pins have let go. "hangs" goes from 0 to 1 when a new one is there: wire it into a Counter and that into a Switch to change the picture' },
    wait: { hidden: true, tab: HANG, v: 1.2, min: 0.1, max: 30, soft: [0.2, 5], help: 'about how many seconds after it came loose the new one hangs there' },
    grip: { hidden: true, tab: HANG, v: 0.3, min: 0, max: 1, help: 'how well it holds on to what it lies on: 0 slides off, 1 sticks' },
    calm: { hidden: true, tab: HANG, v: 0.6, min: 0, max: 20, soft: [0, 5], help: 'how soon it comes to rest: 0 swings on for a long time, 5 is under water' },
    wall: { tab: LIT, v: 'on', choice: ['on', 'off'], fixed: true, help: 'a wall behind it, that it hangs against and throws its shadow on' },
    light: { tab: LIT, v: -125, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from above' },
    shine: { tab: LIT, v: 0.12, min: 0, max: 5, soft: [0, 2], help: 'how much it shines: 0 is cotton, 1 is silk' },
    wallcolour: { hidden: true, tab: LIT, v: [0.42, 0.44, 0.5], port: false, help: 'the colour of the wall' },
    backcolour: { hidden: true, tab: LIT, v: [0.8, 0.79, 0.75], port: false, help: 'the colour of the back of the cloth' },
    low: { hidden: true, tab: LIT, v: 42, min: 1, max: 90, help: 'how far the light stands in front, in degrees: low light shows every fold, 90 shines from where you look' },
    strength: { hidden: true, tab: LIT, v: 1.7, min: 0, max: 10, soft: [0, 5], help: 'how bright the light is' },
    sky: { hidden: true, tab: LIT, v: 0.35, min: 0, max: 3, soft: [0, 1], help: 'soft light from all around, so the dark side is not black' },
    dull: { hidden: true, tab: LIT, v: 0.5, min: 0, max: 1, help: 'how wide the shine is' },
    shadow: { hidden: true, tab: LIT, v: 0.85, min: 0, max: 1, help: 'how dark its shadow is' },
    colour: { hidden: true, tab: LIT, v: [1, 0.96, 0.9], port: false, help: 'the colour of the light' },
  },
  out: { out: out.out, points: out.out, hangs: out.out, depth: out.out },
  inside: 'made',
};

export function cloth(params) {
  const w = (k) => word(CLOTH, params, k), flat = w('pins') === 'none', again = !flat && w('then') === 'hang a new one', wall = w('wall') === 'on';
  return keep('cloth', ['shape', 'fine', 'pins', 'then', 'wall', 'wallcolour', 'backcolour', 'colour'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch(), [wide, high] = SHAPES[w('shape')], columns = Math.round(Math.sqrt(FINE[w('fine')] * wide / high)), rows = Math.round(columns * high / wide);
    g.put('in', 0, 1, 'subin', { ports: CLOTH.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(CLOTH) });
    g.put('grid', 1, 0, 'pattern', { params: { pattern: 'grid', columns, rows } }); g.knob('x', 'grid'); g.knob('y', 'grid'); g.knob('size', 'grid', 'height'); g.knob('size', 'grid', 'width', [0, wide / high]);
    let from = 'grid';
    // Lying flat, as a tablecloth before it falls: tilted a quarter turn, at the height "y" says, its back edge just as far behind.
    if (flat) { g.put('lay', 1, 1.4, 'transform', { params: { tilt: 90 } }); g.wire('grid', 'lay', 'source'); g.knob('y', 'lay', 'y', [-50, -49]); g.knob('y', 'lay', 'z', [50, 49]); from = 'lay'; } // (y - 50 and 50 - y)
    g.put('begin', 2, 0, 'pointsbegin', { block: 'end', params: { number: 'as source', points: '65536', life: 0, stagger: 0 } }); g.wire(from, 'begin', 'source');
    g.put('weigh', 3, 0, 'pointforce', { params: { x: 0 } }); g.wire('begin', 'weigh', 'points'); g.knob('weight', 'weigh', 'y', [0, 1500]);
    // The speed of the air: the wind and the gust, along "way", and as much of it in whirls.
    // ("value" 0: with nothing wired into "gust" there is no gust. A Math reads 1 for an empty b.)
    const air = (id, row, expr) => { g.put(id, 3, row, 'math', { params: { op: 'expression', expr, value: 0 } }); g.wire(['in', 'wind'], id, 'a'); g.wire(['in', 'gust'], id, 'b'); g.wire(['in', 'gusts'], id, 'c'); g.wire(['in', 'way'], id, 'd'); };
    air('right', 1.6, '(a + 2.5 * b * c) * 320 * sin(d * pi / 180)'); air('near', 3, '(a + 2.5 * b * c) * 320 * cos(d * pi / 180)'); air('whirl', 4.4, 'min(a + b * c, 1.0) * 260');
    g.put('blow', 4, 0, 'pointforce', { params: { as: 'wind', y: 0, noise: 'curl', nscale: 420, nspeed: 0.6, catch: 4 } }); g.wire('weigh', 'blow', 'points');
    for (const [id, k] of [['right', 'x'], ['near', 'z'], ['whirl', 'push']]) { (g.nodes.blow.ports ||= []).push(k); g.wire(id, 'blow', PORT + k); }
    g.put('hand', 5, 0, 'pointgrab', { params: { lag: 0.05 } }); g.wire('blow', 'hand', 'points'); g.wire(['in', 'pos'], 'hand', 'pos'); g.wire(['in', 'press'], 'hand', 'press'); g.wire(['in', 'camera'], 'hand', 'camera'); g.knob('grab', 'hand', 'radius'); g.knob('grab', 'hand', 'lift', [0, 0.12]);
    from = 'hand';
    if (again) {
      g.put('gone', 7, 2.4, 'follow', { params: { mode: 'smooth' } }); g.wire(['hold', 'hangs'], 'gone', 'source'); g.knob('wait', 'gone', 'time', [0, 0.4]);
      g.put('down', 8, 2.4, 'compare', { params: { mode: 'below', value: 0.08 } }); g.wire('gone', 'down', 'source');
      g.put('new', 6, 0, 'pointkill', { params: { on: 'mask', rate: 1, shrink: 0 } }); g.wire('hand', 'new', 'points'); g.wire('down', 'new', 'mask');
      from = 'new';
    }
    g.put('hold', 7, 0, 'holdtogether', { params: { as: 'sheet', pins: w('pins'), self: flat ? 'on' : 'off', rounds: { coarse: '10', normal: '20', fine: '40' }[w('fine')], margin: 3 } }); g.wire(from, 'hold', 'points'); g.knob('stiff', 'hold'); g.knob('stretch', 'hold'); g.knob('grip', 'hold'); if (!flat) g.knob('breaks', 'hold');
    // What it lies on: the wall, and the shape that comes in.
    const wired = ['in', 'volume'];
    if (wall) {
      g.put('stone', 5, 1.8, 'shape3d', { params: { shape: 'box', width: 1000, height: 1000, depth: 40, z: -22.5 } });
      g.put('solid', 6, 1.8, 'volumecombine'); g.wire('stone', 'solid', 'a'); g.wire(wired, 'solid', 'b'); g.wire('solid', 'hold', 'volume');
    } else g.wire(wired, 'hold', 'volume');
    g.put('end', 8, 0, 'pointsend', { params: { fade: 0 } }); g.wire('hold', 'end', 'points'); g.knob('calm', 'end', 'drag');
    g.put('draw', 9, 0, 'rendersheet', { params: { back: 'plain', backcolour: w('backcolour'), grid: 'picture' } }); g.wire('end', 'draw', 'points'); g.wire(['in', 'picture'], 'draw', 'picture'); g.wire(['in', 'camera'], 'draw', 'camera');
    g.put('cloth', 10, 0, 'surface', { params: { fresnel: 0.1 } }); g.wire(['draw', 'surface'], 'cloth', 'surface'); g.knob('shine', 'cloth', 'gloss'); g.knob('dull', 'cloth', 'rough');
    g.put('sun', 10, 1.4, 'lightsrc', { params: { kind: 'sun', softness: 0.18, colour: w('colour') } }); g.knob('light', 'sun', 'angle'); g.knob('low', 'sun', 'elevation'); g.knob('strength', 'sun', 'intensity');
    g.put('shade', 11, 0, 'shade', { params: { tone: 'film', environment: [0.75, 0.82, 0.95], shadowRoom: 95 } }); g.wire(['cloth', 'surface'], 'shade', 'surface'); g.wire(['sun', 'light'], 'shade', 'light'); g.wire(['in', 'around'], 'shade', 'around'); g.knob('sky', 'shade', 'ambient'); g.knob('shadow', 'shade', 'pointShadows');
    if (wall) { // the wall you see is a sheet of its own, of four points: that costs next to nothing
      g.put('corners', 8, 3.8, 'pattern', { params: { pattern: 'grid', columns: 2, rows: 2, width: 1000, height: 1000, colour: w('wallcolour') } });
      g.put('back', 9, 3.8, 'transform', { name: 'behind the cloth', params: { z: -2.5 } }); g.wire('corners', 'back', 'source');
      g.put('wall', 10, 3.8, 'rendersheet'); g.wire('back', 'wall', 'points'); g.wire(['in', 'camera'], 'wall', 'camera');
      g.put('plaster', 11, 3.8, 'surface', { params: { gloss: 0, rough: 1, fresnel: 0 } }); g.wire(['wall', 'surface'], 'plaster', 'surface'); g.wire(['plaster', 'surface'], 'shade', 'surface2');
    }
    g.put('body', 9, 2.4, 'volumesurface', { params: { grid: 'picture' }, only: 'volume' }); g.wire(wired, 'body', 'volume'); g.wire(['in', 'camera'], 'body', 'camera'); g.wire(['body', 'surface'], 'shade', 'surface3');
    g.put('out', 12, 0, 'subout', { ports: [{ name: 'out' }, { name: 'points' }, { name: 'hangs' }, { name: 'depth' }] }); g.wire('shade', 'out', 'out'); g.wire('end', 'out', 'points'); g.wire(['hold', 'hangs'], 'out', 'hangs'); g.wire(['shade', 'depth'], 'out', 'depth');
    return { nodes: g.nodes, wires: g.wires };
  });
}
