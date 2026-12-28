// bbops live — Balloon: a recipe (recipes.js) that blows up any shape, such as a word.
//
// Inside is a Shape to Sheet (a front and a back, sewn together along the edge of the shape) in a Points block. A Hold
// Together on "sheet" with two sides keeps the skin as large as it is and presses it outwards; the folds along the seam come
// from that by themselves. A Point Target brings every piece back to its place, a hand can take hold of it.

import { keep, knobs, sketch } from './made.js';
import { PORT } from './types.js';

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
const FINE = { coarse: [128, 72], normal: [224, 126], fine: [320, 180] }; // points of one side, over all of the canvas
const FINISH = { foil: { metal: 1, gloss: 1, rough: 0.18 }, rubber: { metal: 0, gloss: 0.6, rough: 0.25 }, matt: { metal: 0, gloss: 0.08, rough: 0.8 } };
const LIT = 'Light', MOVE = 'Moving';

export const BALLOON = {
  moves: true,
  group: 'Recipes', title: 'Balloon', also: ['Inflate', 'Foil balloon', 'Balloon letters', 'Inflatable', 'Pillow', 'Cushion', 'Puffy', 'Bubble letters', 'Soft body', 'Pressure', 'Party', 'Mylar'],
  help: 'Blows up a flat shape as a balloon: wire a Text, a Shape or any mask into "shape". The skin hardly stretches, so it folds along the seam as foil does. "round" makes the skin rounder by itself, for rubber and for a ball. ' +
    'In Play you can take hold of it with the mouse and pull. Every loose part, such as a letter, moves by itself, bumps into the others (on Desktop and in a Render, see "pieces") and goes back to its place. ' +
    'Inside are a Shape to Sheet, a Points block with a Hold Together, a Render Sheet, a Light and a Shade: press I to see them, and "Make editable" to change more.',
  uses: ['a word in foil balloons', 'a logo as a cushion', 'a round balloon'],
  in: [{ name: 'shape', type: 'mono', label: 'mask', help: 'what is blown up: a Text, a Shape, any mask. Leave a little room at the edge of the canvas' },
    { name: 'picture', type: 'color', help: 'what is printed on it, over all of the canvas. It is multiplied by "colour"' },
    { name: 'gust', type: 'mono', help: 'wind that comes and goes: 0 is none, 1 a hard gust, such as an Envelope on the kick of a song' },
    { name: 'volume', type: 'volume', help: 'a shape it lies on or bumps into: a Shape 3D, an Extrude. It stands in the same light' },
    { name: 'camera', type: 'camera', help: 'a Camera to look through; without one you look straight from the front' },
    { name: 'pos', type: 'vector', help: 'where the hand is that takes hold of it, from 0 to 1 over the canvas. Without it that is the mouse' },
    { name: 'press', type: 'mono', help: 'above 0.5 the hand holds on: the pinch of a Hand Tracker. Without it that is the button of the mouse' }],
  types: { out: 'color', points: 'points', depth: { type: 'mono', label: 'depth' } },
  params: {
    pressure: { v: 4, min: -2, max: 20, soft: [0, 6], help: 'how hard it is blown up: 0 is empty, 1 is soft, 5 is tight. Wire a beat into it and it breathes' },
    round: { v: 0.1, min: 0, max: 1, help: 'how round its skin is by itself: 0 is two flat pieces of foil, 1 a body without folds' },
    thick: { tab: MOVE, v: 6, min: 0.1, max: 100, soft: [1, 40], help: 'for "round": how far from the edge it goes on getting thicker, in % of the canvas height. For a circle with its own radius here it is a ball' },
    stretch: { v: 0.3, min: 0, max: 1, help: 'how much the skin gives: 0 is foil that keeps its size and folds along the seam, 0.7 is rubber that blows up round and full' },
    wind: { tab: MOVE, v: 2.15, min: 0, max: 10, soft: [0, 4], help: 'how hard the wind blows: 0 is still air' },
    finish: { v: 'foil', choice: Object.keys(FINISH), fixed: true, help: 'what it is made of: shiny foil, rubber, or matt' },
    colour: { v: [1, 0.36, 0.58], port: false, help: 'its colour' },
    stay: { tab: MOVE, v: 40, min: 0, max: 400, soft: [0, 120], help: 'how strongly every part goes back to its place: 0 lets it float away' },
    weight: { tab: MOVE, v: 0, min: -4, max: 6, soft: [-1, 2], help: 'how heavy it is; below 0 it goes up, as with helium' },
    calm: { tab: MOVE, v: 2.5, min: 0, max: 20, soft: [0, 8], help: 'how soon it comes to rest' },
    grab: { tab: MOVE, hidden: true, v: 60, min: 0, max: 1000, soft: [0, 200], help: 'how large the hand is that takes hold of it, in pixels: 0 is none' },
    stiff: { tab: MOVE, v: 0.05, min: 0, max: 1, help: 'how well its skin resists folds: 0 is thin foil with small folds, 0.4 is a thick skin' },
    pieces: { tab: MOVE, v: 'auto', choice: ['auto', 'collide', 'pass'], fixed: true, help: '"collide": loose parts, such as the letters of a word, bump into each other. "pass" lets them go through each other, and costs about half. "auto" collides on Desktop and in a Render, and passes on Web, where a phone has no room for it' },
    facing: { tab: MOVE, v: 'free', choice: ['free', 'front'], fixed: true, help: '"front": every part keeps facing you and keeps its shape under a weight. It can move and turn in the picture, and not tip over or go in front of another, so letters that fall lie on each other and can still be read. Use it with "room" on "closed" and "pieces" on "collide"' },
    room: { tab: MOVE, v: 'open', choice: ['open', 'closed'], fixed: true, help: '"closed": the canvas is a box, with a floor, sides, a ceiling, and a pane of glass close behind and in front that you do not see, so a letter can turn and tumble but not lie down. With "stay" at 0 the balloons fall (or rise, with "weight" below 0), lie against each other and press each other out of shape. For a heap of letters you can read, also set "facing" to "front"' },
    fine: { tab: MOVE, hidden: true, v: 'normal', choice: Object.keys(FINE), fixed: true, help: 'how small its folds can be. "fine" is for a computer with a good graphics card' },
    wall: { tab: LIT, hidden: true, v: 'on', choice: ['on', 'off'], fixed: true, help: 'a wall behind it, that it throws its shadow on' },
    wallcolour: { tab: LIT, v: [0.16, 0.17, 0.34], port: false, help: 'the colour of the wall' },
    reflect: { tab: LIT, v: 1, min: 0, max: 1, help: 'how much of the colour of the wall shows in the skin, as foil mirrors the room it hangs in: 0 is none' },
    light: { tab: LIT, hidden: true, v: -120, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from above' },
    sky: { tab: LIT, hidden: true, v: 1, min: 0, max: 5, soft: [0, 2], help: 'how bright the studio is that it mirrors, and that lights its dark side' },
    strength: { hidden: true, tab: LIT, v: 1.8, min: 0, max: 10, soft: [0, 5], help: 'how bright the light is' },
    low: { hidden: true, tab: LIT, v: 48, min: 1, max: 90, help: 'how far the light stands in front, in degrees' },
    shadow: { hidden: true, tab: LIT, v: 0.75, min: 0, max: 1, help: 'how dark its shadow is' },
    turned: { hidden: true, tab: LIT, v: 0, min: -180, max: 180, help: 'turns the studio that it mirrors, in degrees' },
  },
  out: { out: out.out, points: out.out, depth: out.out },
  inside: 'made',
};

export function balloon(params) {
  const w = (k) => word(BALLOON, params, k), wall = w('wall') === 'on';
  return keep('balloon', ['fine', 'finish', 'wall', 'wallcolour', 'colour', 'pieces', 'room', 'facing'].map((k) => JSON.stringify(w(k))), () => {
    const g = sketch(), [columns, rows] = FINE[w('fine')];
    g.put('in', 0, 1, 'subin', { ports: BALLOON.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(BALLOON) });
    g.put('edge', 1, 0, 'monosdf', { params: { grid: 'full', edge: 'smooth' } }); g.wire(['in', 'shape'], 'edge', 'source');
    g.put('paint', 1, 1.6, 'colour', { params: { colour: w('colour') } });
    g.put('skin', 2, 0, 'shapesheet', { params: { columns, rows } }); g.wire('edge', 'skin', 'distance'); g.wire('paint', 'skin', 'colour'); g.knob('round', 'skin'); g.knob('thick', 'skin');
    g.put('begin', 3, 0, 'pointsbegin', { block: 'end', params: { number: 'as source', points: columns * rows * 2 > 65536 ? '262144' : '65536', life: 0, stagger: 0 } }); g.wire('skin', 'begin', 'source');
    g.put('weigh', 4, 0, 'pointforce', { params: { x: 0 } }); g.wire('begin', 'weigh', 'points'); g.knob('weight', 'weigh', 'y', [0, 1500]);
    // ("value" 0: with nothing wired into "gust" there is no gust. A Math reads 1 for an empty b.)
    const air = (id, row, expr) => { g.put(id, 4, row, 'math', { params: { op: 'expression', expr, value: 0 } }); g.wire(['in', 'wind'], id, 'a'); g.wire(['in', 'gust'], id, 'b'); };
    air('whirl', 1.6, 'min(a + 2.0 * b, 4.0) * 220');
    g.put('blow', 5, 0, 'pointforce', { params: { as: 'wind', y: 0, noise: 'curl', nscale: 520, nspeed: 0.4, catch: 2.5 } }); g.wire('weigh', 'blow', 'points'); (g.nodes.blow.ports ||= []).push('push'); g.wire('whirl', 'blow', PORT + 'push');
    g.put('home', 6, 0, 'pointtarget', { params: { damping: 1 } }); g.wire('blow', 'home', 'points'); g.knob('stay', 'home', 'stiffness');
    const front = w('facing') === 'front';
    if (front) { g.put('face', 6, -1.4, 'pointtarget', { title: 'Face the front', params: { along: 'depth', stiffness: 900, damping: 40 } }); g.wire('home', 'face', 'points'); }
    g.put('hand', 7, 0, 'pointgrab', { params: { lag: 0.06 } }); g.wire(front ? 'face' : 'home', 'hand', 'points'); g.wire(['in', 'pos'], 'hand', 'pos'); g.wire(['in', 'press'], 'hand', 'press'); g.wire(['in', 'camera'], 'hand', 'camera'); g.knob('grab', 'hand', 'radius'); g.knob('grab', 'hand', 'lift', [0, 0.1]);
    g.put('hold', 8, 0, 'holdtogether', { params: { as: 'sheet', sides: 'two', pins: 'none', margin: 2, pieces: w('pieces'), rounds: w('fine') === 'coarse' ? '20' : '40', ...(w('room') === 'closed' ? { grip: 0.03, push: 'by area' } : {}), ...(w('facing') === 'front' ? { brace: 'on', meet: 'in the picture' } : {}) } }); g.wire('hand', 'hold', 'points'); g.knob('pressure', 'hold'); g.knob('stretch', 'hold'); g.knob('stiff', 'hold');
    const closed = w('room') === 'closed';
    // (the room: all that is outside a box as large as the canvas, from the wall to a pane in front. It is bumped into and not drawn.)
    if (closed) g.put('box', 6, 3, 'volumecode', { title: 'Room', params: { code: '// all that is outside the canvas: a floor, sides and a ceiling, and a pane close behind and in front\nlet deep: f32 = {deep 9.0 1.0 50.0};\nd = -sdBox(q, vec3f(50.0 * U.grid.x / U.grid.y, 50.0, deep));' } });
    if (wall) { // what it bumps into: the wall, and the shape that comes in
      g.put('stone', 6, 1.8, 'shape3d', { params: { shape: 'box', width: 1000, height: 1000, depth: 40, z: -34 } });
      g.put('solid', 7, 1.8, 'volumecombine'); g.wire('stone', 'solid', 'a'); g.wire(['in', 'volume'], 'solid', 'b'); if (closed) g.wire('box', 'solid', 'c'); g.wire('solid', 'hold', 'volume');
    } else if (closed) { g.put('solid', 7, 1.8, 'volumecombine'); g.wire('box', 'solid', 'a'); g.wire(['in', 'volume'], 'solid', 'b'); g.wire('solid', 'hold', 'volume'); }
    else g.wire(['in', 'volume'], 'hold', 'volume');
    g.put('end', 9, 0, 'pointsend', { params: { fade: 0 } }); g.wire('hold', 'end', 'points'); g.knob('calm', 'end', 'drag');
    g.put('draw', 10, 0, 'rendersheet', { params: { sides: 'two', fit: 'whole canvas' } }); g.wire('end', 'draw', 'points'); g.wire(['in', 'picture'], 'draw', 'picture'); g.wire(['in', 'camera'], 'draw', 'camera');
    g.put('finish', 11, 0, 'surface', { params: { fresnel: 0.5, ...FINISH[w('finish')] } }); g.wire(['draw', 'surface'], 'finish', 'surface');
    g.put('sun', 11, 1.4, 'lightsrc', { params: { kind: 'sun', softness: 0.2 } }); g.knob('light', 'sun', 'angle'); g.knob('low', 'sun', 'elevation'); g.knob('strength', 'sun', 'intensity');
    g.put('studio', 11, 2.6, 'studiolight', { params: { kind: 'soft box' } }); g.knob('sky', 'studio', 'intensity', [0, 2.4]); g.knob('turned', 'studio', 'turn');
    g.put('shade', 12, 0, 'shade', { params: { tone: 'film', ambient: 0.9, shadowRoom: 95 } }); g.wire(['finish', 'surface'], 'shade', 'surface'); g.wire(['sun', 'light'], 'shade', 'light'); g.knob('shadow', 'shade', 'pointShadows');
    if (wall) { // the wall is part of the room that the skin mirrors: its colour, most of it in the half of the panorama that lies behind the balloon, and a little all around
      const [r, gr, b] = w('wallcolour').map((v) => Number(v).toFixed(4));
      g.put('room', 11, 3.2, 'kernel', { params: { gives: 'color', code: `// the wall, in the panorama\nlet u: f32 = p.x / U.grid.x;\nlet wall: f32 = smoothstep(0.40, 0.26, abs(u - 0.5));\nreturn vec4f(vec3f(${r}, ${gr}, ${b}) * mix(0.12, 1.0, wall), 1.0);` } });
      g.put('mirror', 12, 2.6, 'blend', { params: { mode: 'add' } }); g.wire('studio', 'mirror', 'a'); g.wire('room', 'mirror', 'b'); g.knob('reflect', 'mirror', 'amount'); g.wire('mirror', 'shade', 'around');
    } else g.wire('studio', 'shade', 'around');
    if (wall) {
      g.put('corners', 9, 3.8, 'pattern', { params: { pattern: 'grid', columns: 2, rows: 2, width: 1000, height: 1000, colour: w('wallcolour') } });
      g.put('back', 10, 3.8, 'transform', { name: 'behind the balloon', params: { z: -14 } }); g.wire('corners', 'back', 'source');
      g.put('wall', 11, 3.8, 'rendersheet'); g.wire('back', 'wall', 'points'); g.wire(['in', 'camera'], 'wall', 'camera');
      g.put('plaster', 12, 3.8, 'surface', { params: { gloss: 0, rough: 1, fresnel: 0 } }); g.wire(['wall', 'surface'], 'plaster', 'surface'); g.wire(['plaster', 'surface'], 'shade', 'surface2');
    }
    g.put('body', 10, 2.4, 'volumesurface', { params: { grid: 'picture' }, only: 'volume' }); g.wire(['in', 'volume'], 'body', 'volume'); g.wire(['in', 'camera'], 'body', 'camera'); g.wire(['body', 'surface'], 'shade', 'surface3');
    g.put('out', 13, 0, 'subout', { ports: [{ name: 'out' }, { name: 'points' }, { name: 'depth' }] }); g.wire('shade', 'out', 'out'); g.wire('end', 'out', 'points'); g.wire(['shade', 'depth'], 'out', 'depth');
    return { nodes: g.nodes, wires: g.wires };
  });
}
