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
const LIT = 'Light', HANG = 'Hanging', HELD = 'held back', FLICKS = 'held back, a tap flicks';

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
    x: { tab: HANG, v: 50, min: -50, max: 150, soft: [0, 100], help: 'its middle, in % of the canvas width' },
    y: { tab: HANG, v: 50, min: -50, max: 150, soft: [0, 100], help: 'its middle, in % of the canvas height' },
    wind: { v: 2.85, min: 0, max: 20, soft: [0, 6], help: 'how hard the wind blows: 0 is still air' },
    weight: { v: 0.6, min: -4, max: 6, soft: [0, 2], help: 'how heavy it is; below 0 it floats up' },
    stiff: { v: 0.3, min: 0, max: 1, help: 'how well it resists folds: 0 is silk, 0.3 is cotton, 1 is cardboard' },
    shape: { tab: HANG, v: 'poster 5:7', choice: Object.keys(SHAPES), fixed: true, help: 'its width and height' },
    pins: { tab: HANG, v: 'corners', choice: ['corners', 'top corners', 'top', 'left', 'none'], fixed: true, help: 'where it is held: "corners" is a poster, "top" a curtain, "left" a flag. "none" lets it fall, lying flat, onto what is in "volume"; it then stays out of itself where it folds' },
    breaks: { tab: HANG, v: 0.08, min: 0, max: 4, soft: [0, 0.5], help: 'how hard you have to pull before a pin lets go: 0.03 is easy, 0.3 is hard, 0 is never' },
    grab: { tab: HANG, v: 45, min: 0, max: 1000, soft: [0, 200], help: 'how large the hand is that takes hold of it, in pixels: 0 is none' },
    way: { tab: HANG, v: 60, min: -180, max: 180, help: 'where the wind blows to, in degrees: 0 towards you, 90 to the right, 180 away from you' },
    gusts: { needs: 'gust', tab: HANG, v: 1, min: 0, max: 10, soft: [0, 3], help: 'how hard the wind of "gust" is' },
    stretch: { tab: HANG, v: 0, min: 0, max: 1, help: 'how far it stretches: 0 is cloth, 1 is thin rubber' },
    flick: { late: true, tab: HANG, when: { hand: [FLICKS] }, v: 0.25, min: 0, max: 10, soft: [0, 3], help: 'how hard a tap pushes the cloth: 0.25 sends a small wave, 1 makes the whole cloth billow' },
    flicksize: { late: true, tab: HANG, when: { hand: [FLICKS] }, v: 12, min: 1, max: 200, soft: [5, 60], help: 'how large the place is that a tap pushes, in % of the canvas height' },
    hand: { tab: HANG, v: 'free', choice: ['free', HELD, FLICKS], fixed: true, help: '"held back": the hand can pull the cloth only so far from where it took hold ("reach"), more and more stiffly, and it lifts what it holds as far as "lift" says. "held back, a tap flicks": a short tap without dragging also pushes the cloth under the finger, so a wave runs through it. Both are for the mouse or a finger on the screen. "free" goes wherever the pointer goes ("pos" too), and lifts more the larger "grab" is' },
    reach: { late: true, tab: HANG, when: { hand: [HELD, FLICKS] }, v: 10, min: 0.5, max: 100, soft: [2, 40], help: 'how far the hand can pull the cloth from where it took hold, in % of the canvas: beyond it, it gives less and less' },
    lift: { late: true, tab: HANG, when: { hand: [HELD, FLICKS] }, v: 3, min: -50, max: 100, soft: [0, 20], help: 'how far towards you what the hand holds comes, in % of the canvas height' },
    heads: { late: true, hidden: true, tab: HANG, when: { pins: ['corners', 'top corners'] }, v: 'none', choice: ['none', 'round'], fixed: true, help: '"round" draws a pin at every corner that holds, lit and with its shadow, as large as the piece of cloth it holds, so no corner of cloth sticks out from under it. "none": draw your own' },
    pincolour: { late: true, hidden: true, tab: HANG, when: { heads: ['round'] }, v: [0.18, 0.42, 1], port: false, help: 'the colour of the pins' },
    handedge: { late: true, hidden: true, tab: HANG, when: { hand: [HELD, FLICKS] }, v: 0, min: 0, max: 1, help: 'how soft the edge of the hand is: 0 holds all it took as one stiff plate, with a ring of small folds around it when the hand is large; 1 holds only the middle firmly and the rest ever more loosely, so the cloth folds round the hand. A new Cloth starts at 1' },
    fold: { wakes: true, late: true, hidden: true, tab: LIT, v: 0, min: 0, max: 2, help: 'how dark it gets where one part of it lies over another: the seam under a flap, the inside of a deep fold. 0 is none; a new Cloth starts at 1.5' },
    smooth: { hidden: true, tab: HANG, late: true, v: 'off', choice: ['off', 'on'], fixed: true, help: '"on" draws the cloth as smooth curved patches, so a fold that the hand pulls tight is a clean line and not a row of steps. It costs about four times the drawing, not the simulation' },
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
    air: { hidden: true, tab: LIT, v: [0.75, 0.82, 0.95], port: false, help: 'the colour of the soft light from all around, which also tints the shadow: blue sky by default, warm for a room' },
  },
  out: { out: out.out, points: out.out, hangs: out.out, depth: out.out },
  fresh: { handedge: 1, smooth: 'on', fold: 1.5 }, // an older graph keeps the stiff hand, the flat squares and no seams
  inside: 'made',
};

export function cloth(params) {
  const w = (k) => word(CLOTH, params, k), flat = w('pins') === 'none', flick = w('hand') === FLICKS, held = w('hand') !== 'free', again = !flat && w('then') === 'hang a new one', wall = w('wall') === 'on';
  return keep('cloth', ['shape', 'fine', 'pins', 'then', 'wall', 'wallcolour', 'backcolour', 'colour', 'air', 'hand', 'smooth', 'heads', 'pincolour'].map((k) => JSON.stringify(w(k))).concat(+w('handedge') > 0 ? ['edge'] : [], +w('fold') > 0 ? ['fold'] : []), () => {
    const g = sketch(), [wide, high] = SHAPES[w('shape')], columns = Math.round(Math.sqrt(FINE[w('fine')] * wide / high)), rows = Math.round(columns * high / wide);
    g.put('in', 0, 1, 'subin', { ports: CLOTH.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(CLOTH, params) });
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
    g.put('hand', 5, 0, 'pointgrab', { params: { lag: 0.05 } }); g.wire('blow', 'hand', 'points'); g.wire(['in', 'press'], 'hand', 'press'); g.wire(['in', 'camera'], 'hand', 'camera'); g.knob('grab', 'hand', 'radius');
    if (held) g.put('finger', 4, 5.8, 'pointer');
    if (held) { // the place of the finger, held back softly to "reach" from where it went down: b + L tanh((a - b) / L)
      g.put('reach', 5, 5.8, 'math', { name: 'held back', params: { op: 'expression', expr: 'b + c * 0.01 * (1.0 - exp(-200.0 * (a - b) / c)) / (1.0 + exp(-200.0 * (a - b) / c))' } });
      g.wire(['finger', 'pos'], 'reach', 'a'); g.wire(['finger', 'pressed'], 'reach', 'b'); g.wire(['in', 'reach'], 'reach', 'c'); g.wire('reach', 'hand', 'pos'); g.knob('lift', 'hand', 'lift'); if (+w('handedge') > 0) g.knob('handedge', 'hand', 'edge');
    } else { g.wire(['in', 'pos'], 'hand', 'pos'); g.knob('grab', 'hand', 'lift', [0, 0.12]); }
    from = 'hand';
    if (flick) { // a press shorter than 0.3 s pushes towards you under where it went down, for a moment after it came up
      g.put('after', 5, 7.2, 'envelope', { params: { attack: 0.01, hold: 0, release: 0.12, curve: 'smooth' } }); g.wire(['finger', 'release'], 'after', 'age');
      g.put('tapped', 6, 7.2, 'math', { name: 'a short tap', params: { op: 'expression', expr: 'a * step(b - c, 0.3) * d * 2800' } });
      g.wire('after', 'tapped', 'a'); g.wire(['finger', 'click'], 'tapped', 'b'); g.wire(['finger', 'release'], 'tapped', 'c'); g.wire(['in', 'flick'], 'tapped', 'd');
      g.put('spot', 6, 5.8, 'shape', { version: 2, params: { shape: 'circle', edge: 60 } }); g.wire(['finger', 'pressed'], 'spot', 'pos'); g.knob('flicksize', 'spot', 'width'); g.knob('flicksize', 'spot', 'height');
      g.put('push', 5.5, 0.8, 'pointforce', { name: 'flick', params: { x: 0, y: 0, z: 0 } }); g.wire('hand', 'push', 'points'); g.wire('spot', 'push', 'mask'); (g.nodes.push.ports ||= []).push('z'); g.wire('tapped', 'push', PORT + 'z');
      from = 'push';
    }
    if (again) {
      g.put('gone', 7, 2.4, 'follow', { params: { mode: 'smooth' } }); g.wire(['hold', 'hangs'], 'gone', 'source'); g.knob('wait', 'gone', 'time', [0, 0.4]);
      g.put('down', 8, 2.4, 'compare', { params: { mode: 'below', value: 0.08 } }); g.wire('gone', 'down', 'source');
      g.put('new', 6, 0, 'pointkill', { params: { on: 'mask', rate: 1, shrink: 0 } }); g.wire(from, 'new', 'points'); g.wire('down', 'new', 'mask');
      from = 'new';
    }
    g.put('hold', 7, 0, 'holdtogether', { params: { as: 'sheet', pins: w('pins'), self: flat ? 'on' : 'off', rounds: { coarse: '10', normal: '20', fine: '40' }[w('fine')], margin: 3 } }); g.wire(from, 'hold', 'points'); g.knob('stiff', 'hold'); g.knob('stretch', 'hold'); g.knob('grip', 'hold'); if (!flat) g.knob('breaks', 'hold');
    // What it lies on: the wall, and the shape that comes in.
    const wired = ['in', 'volume'];
    if (wall) {
      g.put('stone', 5, 1.8, 'shape3d', { params: { shape: 'box', width: 1000, height: 1000, depth: 40, z: -22.5 } });
      g.put('solid', 6, 1.8, 'volumecombine'); g.wire('stone', 'solid', 'a'); g.wire(wired, 'solid', 'b'); g.wire('solid', 'hold', 'volume');
    } else g.wire(wired, 'hold', 'volume');
    g.put('end', 8, 0, 'pointsend', { params: { fade: 0 } }); g.wire('hold', 'end', 'points');
    if (held) { // after a drag (not a tap) the cloth calms down hard for a moment, so it does not jump up past its pins
      g.put('letgo', 7, 8.6, 'envelope', { params: { attack: 0, hold: 0.12, release: 0.6, curve: 'smooth' } }); g.wire(['finger', 'release'], 'letgo', 'age');
      g.put('calm', 8, 8.6, 'math', { name: 'calm after letting go', params: { op: 'expression', expr: 'a + 14.0 * b * step(0.3, c - d)' } });
      g.wire(['in', 'calm'], 'calm', 'a'); g.wire('letgo', 'calm', 'b'); g.wire(['finger', 'click'], 'calm', 'c'); g.wire(['finger', 'release'], 'calm', 'd'); (g.nodes.end.ports ||= []).push('drag'); g.wire('calm', 'end', PORT + 'drag');
    } else g.knob('calm', 'end', 'drag');
    g.put('draw', 9, 0, 'rendersheet', { params: { back: 'plain', backcolour: w('backcolour'), grid: 'picture', ...(w('smooth') === 'on' ? { smooth: 'on' } : null) } }); if (+w('fold') > 0) g.knob('fold', 'draw'); g.wire('end', 'draw', 'points'); g.wire(['in', 'picture'], 'draw', 'picture'); g.wire(['in', 'camera'], 'draw', 'camera');
    g.put('cloth', 10, 0, 'surface', { params: { fresnel: 0.1 } }); g.wire(['draw', 'surface'], 'cloth', 'surface'); g.knob('shine', 'cloth', 'gloss'); g.knob('dull', 'cloth', 'rough');
    g.put('sun', 10, 1.4, 'lightsrc', { params: { kind: 'sun', softness: 0.18, colour: w('colour') } }); g.knob('light', 'sun', 'angle'); g.knob('low', 'sun', 'elevation'); g.knob('strength', 'sun', 'intensity');
    g.put('shade', 11, 0, 'shade', { params: { tone: 'film', environment: w('air'), shadowRoom: 95 } }); g.wire(['cloth', 'surface'], 'shade', 'surface'); g.wire(['sun', 'light'], 'shade', 'light'); g.wire(['in', 'around'], 'shade', 'around'); g.knob('sky', 'shade', 'ambient'); g.knob('shadow', 'shade', 'pointShadows');
    if (wall) { // the wall you see is a sheet of its own, of four points: that costs next to nothing
      g.put('corners', 8, 3.8, 'pattern', { params: { pattern: 'grid', columns: 2, rows: 2, width: 1000, height: 1000, colour: w('wallcolour') } });
      g.put('back', 9, 3.8, 'transform', { name: 'behind the cloth', params: { z: -2.5 } }); g.wire('corners', 'back', 'source');
      g.put('wall', 10, 3.8, 'rendersheet'); g.wire('back', 'wall', 'points'); g.wire(['in', 'camera'], 'wall', 'camera');
      g.put('plaster', 11, 3.8, 'surface', { params: { gloss: 0, rough: 1, fresnel: 0 } }); g.wire(['wall', 'surface'], 'plaster', 'surface'); g.wire(['plaster', 'surface'], 'shade', 'surface2');
    }
    const corners = { corners: [0, columns - 1, (rows - 1) * columns, rows * columns - 1], 'top corners': [0, columns - 1] }[w('pins')];
    if (corners && w('heads') === 'round') { // a pin on each corner that holds: where it was hung (home), as large as the piece it holds
      const [r, gr, b] = w('pincolour');
      g.put('heads', 9, 5.2, 'pointcode', { name: 'pin heads', params: { code: `let k: u32 = i;
let pin: bool = ${corners.map((k) => `k == ${k}u`).join(' || ')};
let step: f32 = length(P(1u).home - P(0u).home);
q.pos = q.home + vec3f(0.0, 0.0, step * 3.0);
q.size = select(0.0, step * 2.6, pin);
q.col = vec4f(${[r, gr, b].map((v) => (+v).toFixed(4)).join(', ')}, 1.0);` } }); g.wire('end', 'heads', 'points');
      g.put('heads3', 10, 5.2, 'renderpoints', { params: { shape: 'disc', blend: 'depth', soft: 0.2 } }); g.wire('heads', 'heads3', 'points'); g.wire(['in', 'camera'], 'heads3', 'camera');
      g.put('metal', 11, 5.2, 'surface', { params: { gloss: 0.6, rough: 0.3, fresnel: 0.2 } }); g.wire(['heads3', 'surface'], 'metal', 'surface'); g.wire(['metal', 'surface'], 'shade', 'surface4');
    }
    g.put('body', 9, 2.4, 'volumesurface', { params: { grid: 'picture' }, only: 'volume' }); g.wire(wired, 'body', 'volume'); g.wire(['in', 'camera'], 'body', 'camera'); g.wire(['body', 'surface'], 'shade', 'surface3');
    g.put('out', 12, 0, 'subout', { ports: [{ name: 'out' }, { name: 'points' }, { name: 'hangs' }, { name: 'depth' }] }); g.wire('shade', 'out', 'out'); g.wire('end', 'out', 'points'); g.wire(['hold', 'hangs'], 'out', 'hangs'); g.wire(['shade', 'depth'], 'out', 'depth');
    return { nodes: g.nodes, wires: g.wires };
  });
}
