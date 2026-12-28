// bbops live — Living Paint: a recipe (recipes.js) for a canvas that a swarm, a hand or the mouse paints on.
//
// A Brush for the swarm and one for the mouse, a Wet Paint that lets it flow and dry, a Growth out of a few drops of it,
// and a Light Cast that makes what is wet shine.

import { keep, knobs, palette, sketch } from './made.js';

const out = () => '  return vec4f(0.0);';
const SWARM = ['a swarm and the mouse', 'a swarm, and the mouse drags', 'a swarm'], DRAGS = 'a swarm, and the mouse drags', MOUSE = ['a swarm and the mouse', DRAGS, 'the mouse'], KINDS = ['veins', 'moss', 'coral', 'frost'];

export const LIVINGPAINT = {
  moves: true,
  group: 'Recipes', title: 'Living Paint', also: ['Paint', 'Painting', 'Watercolour', 'Watercolor', 'Oil paint', 'Ink', 'Canvas', 'Aquarelle', 'Brush strokes', 'Fluid paint', 'Finger paint'],
  help: 'A canvas that never stands still: a swarm of brushes paints on it, and so does the mouse or a finger (switch on Play in the studio). The paint flows, mixes as pigment, dries, fades, and branches can grow out of it. ' +
    'Wire points of your own into "points" (a Hand Tracker, a simulation) and they paint in the place of the swarm. Wire letters or a Shape into "stencil" and the swarm only paints in there. ' +
    '"painted" is 1 where there is paint, wet or dry: with it as the mask of a Blend the paint lies over a picture of your own, such as your camera, instead of on paper. ' +
    'Inside are a Brush or two, a Wet Paint, a Growth and a Light Cast: press I to see them, and "Make editable" to change more.',
  uses: ['a wall in a museum that visitors paint on with their hands', 'a title that is painted, and pales again', 'a moving background with the look of paper and paint'],
  in: [{ name: 'points', type: 'points', help: 'points that paint in the place of the swarm, each with its own size and colour' },
    { name: 'stencil', type: 'mono', label: 'mask', help: 'where the swarm (or your points) can paint: letters, a Shape' },
    { name: 'flow', type: 'vector', label: 'flow', help: 'a stream that moves what is wet, in pixels per second: the "flow" of a Noise' }],
  types: { out: 'color', height: 'mono', wet: { type: 'mono', label: 'mask' }, painted: { type: 'mono', label: 'mask' } },
  // At most 16 sliders to be seen (CONCEPT.md): what is hidden still counts in a graph that has it, and "Make editable" shows it.
  // relief, shine and hairs follow "thick" as long as the graph says nothing about them (BYTHICK).
  params: {
    who: { v: SWARM[0], choice: [...SWARM, 'the mouse'], fixed: true, help: 'who paints. "The mouse drags": it takes along what is still wet, with a clean brush' },
    mouse: { hidden: true, show: { who: MOUSE }, v: 'paints', choice: ['paints', 'drags'], fixed: true, help: 'what the mouse or a finger does while it is pressed: paint, or drag along what is still wet with a clean brush' },
    count: { tab: 'Swarm', show: { who: SWARM }, v: 6, min: 1, max: 2000, soft: [1, 60], step: 1, port: false, help: 'how many brushes the swarm has' },
    size: { v: 60, min: 1, max: 1000, soft: [5, 200], help: 'how wide the brushes are, in pixels on a canvas that is 1080 high' },
    pace: { hidden: true, tab: 'Swarm', show: { who: SWARM }, v: 1, min: 0, max: 10, soft: [0, 3], help: 'how fast the swarm paints' },
    wet: { v: 0.7, min: 0, max: 1, help: 'how much water is in the paint' },
    spread: { tab: 'Paint', v: 0.45, min: 0, max: 1, help: 'how far wet paint creeps' },
    dry: { v: 5, min: 0.1, max: 600, soft: [0.5, 30], help: 'seconds before it is dry' },
    fade: { tab: 'Paint', v: 25, min: 0, max: 600, soft: [0, 60], help: 'seconds before dry paint has gone again; 0 is never' },
    fades: { hidden: true, tab: 'Paint', v: 'evenly', choice: ['evenly', 'at the end'], fixed: true, help: 'how dry paint goes: "evenly" pales from the moment it was laid, "at the end" stays as strong as it was for most of "fade" and goes in its last quarter' },
    thick: { tab: 'Paint', v: 0.05, min: 0, max: 1, help: 'how much body the paint has: 0 is watercolour, 1 is oil paint' },
    colours: { tab: 'Colours', v: 'four', choice: ['four', 'only the last'], fixed: true, help: 'whether the swarm paints with four colours or with one' },
    first: { show: { colours: ['four'] }, tab: 'Colours', v: [0.17, 0.24, 0.86], port: false, help: 'a colour of the swarm' },
    second: { show: { colours: ['four'] }, tab: 'Colours', v: [0.72, 0.62, 0.98], port: false, help: 'a colour of the swarm' },
    third: { show: { colours: ['four'] }, tab: 'Colours', v: [0.78, 0.92, 0.2], port: false, help: 'a colour of the swarm' },
    fourth: { tab: 'Colours', v: [0.09, 0.1, 0.2], port: false, help: 'a colour of the swarm' },
    ink: { show: { who: ['a swarm and the mouse', 'the mouse'] }, tab: 'Colours', v: [0.95, 0.35, 0.2], port: false, help: 'the colour of the mouse' },
    paper: { hidden: true, tab: 'Colours', v: [0.965, 0.955, 0.93], port: false, help: 'the colour of the paper' },
    edge: { hidden: true, tab: 'Look', v: 0.5, min: 0, max: 1, help: 'how dark the edge gets where it dries' },
    hairs: { hidden: true, tab: 'Look', v: 0.6, min: 0, max: 1, help: 'how much you see the hairs of the brush' },
    relief: { hidden: true, tab: 'Look', v: 0.3, min: 0, max: 4, help: 'how high the paint stands above the canvas in the light' },
    shine: { hidden: true, tab: 'Look', v: 0.15, min: 0, max: 3, help: 'how much wet paint shines; dry paint is mat' },
    grows: { v: 'off', choice: ['off', ...KINDS], fixed: true, help: 'what grows out of the paint' },
    growing: { show: { grows: KINDS }, tab: 'Growth', v: 0.5, min: 0, max: 1, help: 'how fast it grows' },
    reach: { hidden: true, show: { grows: KINDS }, tab: 'Growth', v: 260, min: 0, max: 4000, soft: [0, 600], px: true, help: 'about how far it grows from a drop of paint, in pixels; 0 goes on' },
    lasts: { hidden: true, show: { grows: KINDS }, tab: 'Growth', v: 9, min: 0, max: 600, soft: [0, 30], help: 'seconds before what grew dies again; 0 stays' },
    strong: { hidden: true, show: { grows: KINDS }, tab: 'Growth', v: 0.3, min: 0, max: 1, help: 'how much paint what grows lays down' },
  },
  out: { out, height: out, wet: out, painted: out },
  inside: 'made',
};

const rgb = (c) => `vec3f(${c.map((v) => (+v).toFixed(4)).join(', ')})`;
// Every brush makes one gesture after another: down at a chance place, along a bend, up again.
const gestures = (w, on) => `let beat: f32 = t * k1 * 0.4 + rnd(i, 1u, 1u) * 7.0;
let which: u32 = u32(floor(beat));
let far: f32 = fract(beat) / 0.8;
let turn: f32 = rnd(i, which, 2u) * 6.2831853;
let bend: f32 = (rnd(i, which, 3u) - 0.5) * 3.5;
let place: vec2f = vec2f(0.1 + 0.8 * rnd(i, which, 4u), 0.12 + 0.76 * rnd(i, which, 5u)) * U.grid;
let way: vec2f = vec2f(cos(turn + bend * (far - 0.5)), sin(turn + bend * (far - 0.5)));
q.pos = vec3f(place + way * (far - 0.5) * U.grid.y * (0.35 + 0.4 * rnd(i, which, 6u)), 0.0);
q.size = q.size * (0.35 + 0.65 * rnd(i, which, 7u)) * ${on ? 'step(far, 1.0)' : '0.0'};
${w('colours') === 'four' ? `@ink = (f32((i + which) % 4u) + 0.5) / 4.0; // which of the four colours: the Ramp "colours" behind this node
q.col = vec4f(1.0);` : `q.col = vec4f(${rgb(w('fourth'))}, 1.0);`}`;

// Thick paint stands up, shines and shows its hairs.
const BYTHICK = { relief: '0.25 + 0.9 * a', shine: '0.13 + 0.4 * a', hairs: 'min(0.585 + 0.28 * a, 1)' };
const LIVE = Object.keys(LIVINGPAINT.params).filter((k) => typeof LIVINGPAINT.params[k].v === 'number' && LIVINGPAINT.params[k].port !== false);
export function livingPaint(params) {
  const d = LIVINGPAINT.params, w = (k) => { const v = params?.[k]; return v === undefined || (d[k].choice && !d[k].choice.includes(v)) ? d[k].v : v; };
  return keep('livingpaint', Object.keys(d).filter((k) => !LIVE.includes(k)).map((k) => JSON.stringify(w(k))).concat(Object.keys(BYTHICK).filter((k) => params?.[k] === undefined)), () => {
    const g = sketch(), swarm = SWARM.includes(w('who')), hand = MOUSE.includes(w('who')), paints = w('mouse') === 'paints' && w('who') !== DRAGS, grows = w('grows') !== 'off';
    g.put('in', 0, 1, 'subin', { ports: LIVINGPAINT.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs({ params: Object.fromEntries(LIVE.map((k) => [k, d[k]])) }) });
    const look = (k, id, param = k) => { // a slider that follows "thick" until the graph says something else
      if (params?.[k] !== undefined) return g.knob(k, id, param);
      if (!g.nodes[k + 's']) { g.put(k + 's', 1, 2.4 + Object.keys(BYTHICK).indexOf(k) * 1.1, 'math', { params: { op: 'expression', expr: BYTHICK[k] } }); g.wire(['in', 'thick'], k + 's', 'a'); }
      g.wire(k + 's', id, 'p:' + param);
    };
    // The swarm: a point per brush. It stays when only the mouse paints, for points that come in from outside.
    g.put('brushes', 1, 0, 'pattern', { params: { pattern: 'line', count: swarm ? Math.max(1, Math.round(w('count'))) : 1, size: 30 } });
    g.put('gestures', 2, 0, 'pointcode', { params: { code: gestures(w, swarm) } }); g.wire('brushes', 'gestures', 'points'); g.knob('pace', 'gestures', 'k1');
    let brushes = 'gestures';
    if (w('colours') === 'four') { g.put('colours', 2, 0.8, 'rampgen', { params: palette('ink', ['first', 'second', 'third', 'fourth'].map((k) => w(k).map(Number))) }); g.wire('gestures', 'colours', 'source'); brushes = 'colours'; }
    // sizes follow the height of the canvas: 60 on the knob is 60 pixels when it is 1080 high
    g.put('fit', 1, 1.2, 'math', { params: { op: 'expression', expr: 'a / 60' } }); g.wire(['in', 'size'], 'fit', 'a');
    g.put('swarm', 3, 0, 'brush'); g.wire(brushes, 'swarm', 'points'); g.wire(['in', 'points'], 'swarm', 'points'); look('hairs', 'swarm'); g.wire('fit', 'swarm', 'p:scale');
    g.put('stencil', 4, 0, 'math', { params: { op: 'multiply', value: 1 } }); g.wire(['swarm', 'fresh'], 'stencil', 'a'); g.wire(['in', 'stencil'], 'stencil', 'b');
    g.put('along', 4, 0.8, 'math', { params: { op: 'multiply', value: 1 } }); g.wire(['swarm', 'push'], 'along', 'a'); g.wire(['in', 'stencil'], 'along', 'b');
    let paint = 'stencil', push = 'along';
    if (hand) {
      g.put('hand', 3, 1.4, 'brush', { params: { colour: w('ink'), dry: 0.2 } }); g.knob('size', 'hand'); look('hairs', 'hand');
      g.put('drag', 5, 1.4, 'math', { params: { op: 'add' } }); g.wire('along', 'drag', 'a'); g.wire(['hand', 'push'], 'drag', 'b'); push = 'drag';
      if (paints) { g.put('both', 5, 0, 'blend'); g.wire('stencil', 'both', 'a'); g.wire(['hand', 'fresh'], 'both', 'b'); paint = 'both'; }
    }
    if (grows) {
      // A few drops of the paint are the seeds. What grows is laid into the same Wet Paint, at the front where it is
      // growing, so it is paint as well: it mixes as pigment, creeps and dries with an edge, instead of lying over it.
      g.put('drops', 5, 2.2, 'noise', { version: 2, params: { scale: 34, speed: 0.15, layers: '1' } });
      g.put('seeds', 6, 1.8, 'math', { params: { op: 'expression', expr: 'a * step(0.8, b)' } }); g.wire(paint, 'seeds', 'a'); g.wire('drops', 'seeds', 'b');
      g.put('growth', 7, 1.8, 'growth', { params: { kind: w('grows') } }); g.wire('seeds', 'growth', 'source'); g.knob('growing', 'growth', 'speed'); g.knob('lasts', 'growth'); g.knob('reach', 'growth');
      g.put('front', 8, 1.8, 'math', { params: { op: 'expression', expr: 'a * (1 - smoothstep(0.02, 0.08, b))' } }); g.wire(['growth', 'colour'], 'front', 'a'); g.wire(['growth', 'age'], 'front', 'b');
      g.put('strength', 9, 1.8, 'math', { params: { op: 'multiply' } }); g.wire('front', 'strength', 'a'); g.knob('strong', 'strength', 'value');
      g.put('laid', 9, 0.8, 'blend'); g.wire(paint, 'laid', 'a'); g.wire('strength', 'laid', 'b'); paint = 'laid';
    }
    g.put('paint', 10, 0.4, 'wetpaint', { params: { paper: w('paper'), ...(w('fades') !== 'evenly' ? { fades: w('fades') } : null) } }); g.wire(paint, 'paint', 'paint'); g.wire(push, 'paint', 'push'); g.wire(['in', 'flow'], 'paint', 'flow');
    for (const k of ['wet', 'spread', 'dry', 'fade', 'thick', 'edge']) g.knob(k, 'paint');
    const picture = 'paint', height = ['paint', 'height'];
    // Light from the top left that leaves flat paper the colour it has.
    g.put('light', 11, 0.4, 'lightcast', { params: { elevation: 50, intensity: 1, sky: 0.234, tint: [1, 1, 1], shadow: 0.5, rough: 0.28, occlusion: 0.5, reach: 6, grid: 'fine' } });
    g.wire(picture, 'light', 'source'); g.wire(height, 'light', 'height'); g.wire(['paint', 'wet'], 'light', 'gloss'); look('relief', 'light', 'depth'); look('shine', 'light', 'specular');
    g.put('out', 12, 0.4, 'subout', { ports: [{ name: 'out' }, { name: 'height' }, { name: 'wet' }, { name: 'painted' }] }); g.wire('light', 'out', 'out'); g.wire(height, 'out', 'height'); g.wire(['paint', 'wet'], 'out', 'wet');
    g.wire(['paint', 'painted'], 'out', 'painted'); // (where there is paint, wet or dry: lay "out" over a picture of your own with it)
    return { nodes: g.nodes, wires: g.wires };
  });
}
