// bbops live — recipes of 2D dynamics (recipes.js): things that fall, hang, roll and hold together on threads.
//
// They are made of the blocks for points: a Points block with Point Force, Point Grab, Hold Together on "links"
// (holdlinks.js), Point Relax and Point Collide; Links and Link Lines (links.js) for the threads, Render Points, Render
// Lines and Render Type to draw them.

import { keep, knobs, palette, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const wordOf = (def, params) => (k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };
const LOOK = 'Look', MOVE = 'Motion';

// ---------------------------------------------------------------------------------------------------------------- Swatch Graph

const SWATCHES = `label, colour, to
#DBF54C, #DBF54C, 0
#F46B59, #F46B59, 1
#63CBDA, #63CBDA, 1
#192652, #192652, 2
#9FA976, #9FA976, 2
#DBDAED, #DBDAED, 3
#DBF54C, #DBF54C, 3
#3C486F, #3C486F, 4
#FF8575, #FF8575, 5
#3EA9B8, #3EA9B8, 5
#BDD634, #BDD634, 6
#39456A, #39456A, 7
#52C6D7, #52C6D7, 8
#F46B59, #F46B59, 9
#D8D7EB, #D8D7EB, 10
#CBE82B, #CBE82B, 11
#47C2D4, #47C2D4, 12
#1A2856, #1A2856, 13`;

export const SWATCHGRAPH = {
  moves: true,
  group: 'Recipes', title: 'Swatch Graph', also: ['Graph', 'Network', 'Falling graph', 'Colour swatches', 'Palette', 'Nodes and wires', 'Mind map', 'Bubbles', 'Physics', '2D dynamics', 'Rigid bodies', 'Soft bodies', 'Mobile'],
  help: 'A graph that falls: every row of the table is a disc with its label, joined by a soft wire to the row that "to" names (counted from 1, 0 is none). They fall, hang on each other, bump and pile up, and in Play you can take one and throw it. ' +
    'A column "colour" paints the discs, "label" is written on them. Inside are a Table, Links, a Points block with a Hold Together on "links" and a Point Relax, and Link Lines with a Render Lines: press I to see them, and "Make editable" to change more.',
  uses: ['a palette that falls as a graph of its colours', 'the parts of a story joined by threads', 'a menu of things that hang together and can be thrown around'],
  in: [{ name: 'pos', type: 'vector', help: 'where the hand is that takes hold, from 0 to 1 over the canvas: a finger of a Hand Tracker. Without it that is the mouse' },
    { name: 'press', type: 'mono', help: 'above 0.5 the hand holds on. Without it that is the button of the mouse' }],
  types: { out: 'color', points: 'points' },
  params: {
    rows: { v: SWATCHES, text: true, lines: true, table: true, help: 'one disc a line: "label" is written on it, "colour" paints it, "to" is the row it hangs on (from 1; 0 is none). More columns may stand there' },
    small: { v: 16, min: 2, max: 400, soft: [6, 80], help: 'the radius of the smallest disc, in pixels' },
    large: { v: 38, min: 2, max: 400, soft: [6, 120], help: 'the radius of the largest disc, in pixels' },
    weight: { v: 1, min: -4, max: 6, soft: [0, 2], help: 'how hard they fall; below 0 they float up' },
    stretch: { v: 0.15, min: 0, max: 1, help: 'how far the wires give: 0 is rods, more is springs' },
    bounce: { v: 0.15, min: 0, max: 1, help: 'how much they bounce off each other' },
    grab: { v: 60, min: 0, max: 1000, soft: [0, 200], help: 'how large the hand is that takes hold, in pixels: 0 is none' },
    ties: { tab: MOVE, v: 'ropes', choice: ['ropes', 'rods'], fixed: true, help: '"rods" keep their length both ways, "ropes" only keep the discs from going further apart' },
    floor: { tab: MOVE, v: 'box', choice: ['box', 'floor', 'none'], fixed: true, help: 'what they lie in: a box as large as the canvas, a floor, or nothing' },
    calm: { tab: MOVE, v: 0.4, min: 0, max: 20, soft: [0, 5], help: 'how soon they come to rest' },
    wind: { tab: MOVE, v: 0, min: 0, max: 2000, soft: [0, 200], help: 'soft gusts to the side that come and go, in pixels per second per second at their strongest: a little of it keeps a mobile alive' },
    hook: { tab: MOVE, v: 'none', choice: ['none', 'first row'], fixed: true, help: '"first row" hangs the first row on a hook at the top of the canvas, and all the rest on it: a mobile. Give it no "to"' },
    thread: { tab: MOVE, v: 0, min: 0, max: 2000, soft: [0, 300], help: 'how long every wire is, in pixels. 0: as far apart as the discs start' },
    wire: { tab: LOOK, v: 'wire', choice: ['wire', 'sag', 'straight'], fixed: true, help: '"wire" leaves a disc and arrives upright, as a cable; "sag" hangs; "straight" is straight' },
    bend: { tab: LOOK, v: 0.6, min: 0, max: 2, soft: [0, 1], help: 'how far a wire bends or hangs' },
    width: { tab: LOOK, v: 1.5, min: 0, max: 40, soft: [0.25, 8], help: 'how wide the wires are, in pixels' },
    labels: { tab: LOOK, v: 'on', choice: ['on', 'off'], fixed: true, help: 'the label of every row, written on its disc' },
    letters: { tab: LOOK, v: 1.3, min: 0.3, max: 20, soft: [0.6, 5], port: false, help: 'the size of the labels, in % of the canvas height' },
    ink: { tab: LOOK, v: [0.07, 0.07, 0.09], port: false, help: 'the colour of the labels on light discs; on dark discs they are white' },
    font: { tab: LOOK, v: 'ui-monospace, Consolas, monospace', text: true, help: 'a font family as in CSS' },
  },
  out: { out: out.out, points: out.out },
  inside: 'made',
};

// The parts both recipes share: a table of discs on links in a Points block, drawn with their wires and labels.
// w: the words of the recipe. room: the distance of what they lie in or on, or null; keep: 'inside' or 'outside'.
// How many letters the label of every row has (0 for none), from the table text: the column "label".
// The rows with one more column, "wide": how many letters the label has (for a disc as wide as its label).
function withWidths(rows) {
  const lines = String(rows || '').split(/\r?\n/), n = labelsOf(rows);
  if (!n.length || /(^|,)\s*wide\s*(,|$)/i.test(lines[0])) return rows;
  let k = -1;
  return lines.map((l) => (!l.trim() ? l : k++ < 0 ? l + ', wide' : l + ', ' + n[k - 1])).join('\n');
}

function labelsOf(rows) {
  const lines = String(rows || '').split(/\r?\n/).filter((l) => l.trim()), head = (lines[0] || '').split(',').map((x) => x.trim().toLowerCase()), at = head.indexOf('label');
  return at < 0 ? [] : lines.slice(1).map((l) => (l.split(',')[at] || '').trim().length);
}

function discs(g, w, { lay, room = null, keep = 'inside', margin = 0, say = '{label}', bottom = null, hook = false, thread = false, sides = false, blown = false }) {
  g.put('table', 1, 0, 'table', { params: { rows: withWidths(w('rows')), size: 20, ...lay } });
  // A size for every disc, by chance between "small" and "large". On a hook the first row is the hook, at the top.
  g.put('sizes', 2, 0, 'pointcode', { params: { code: '// a radius between k1 and k2 pixels, by chance\nlet r: f32 = rnd(i, 1u, 2u);\nq.size = mix(k1, k2, r * r) / U.cell;' +
    (hook ? '\n// the hook\nif (i == 0u) { q.pos = vec3f(U.grid.x * 0.5, U.grid.y * 0.04, 0.0); q.size = 5.0 / U.cell; }' : '') } }); g.wire(['table', 'points'], 'sizes', 'points');
  g.knob('small', 'sizes', 'k1', [0, 1]); g.knob('large', 'sizes', 'k2', [0, 1]);
  // A disc is at least as wide as its label, so no word sticks out over its edge: half the width of the label, by the number
  // of its letters (an average letter is some 0.58 of the size of the font), and a little room.
  const words = labelsOf(w('rows')), fits = w('labels') === 'on' && words.some((n) => n > 0);
  if (fits) {
    g.put('fit', 2, 0.7, 'pointcode', { params: { code: `// at least as wide as its label: half its width ("wide" letters, of a font that is "letters" % of the height)\n${hook ? 'if (i > 0u) { ' : ''}q.size = max(q.size, @wide * 0.29 * ${(+w('letters') || 1.3).toFixed(4)} * 0.01 * U.grid.y * 1.12 + 1.5);${hook ? ' }' : ''}` } });
    g.wire('sizes', 'fit', 'points');
  }
  const sized = fits ? 'fit' : 'sizes';
  g.put('links', 2, 1.4, 'links', { params: { join: 'columns', columns: 'to' } }); g.wire(sized, 'links', 'points');
  if (thread) g.knob('thread', 'links', 'length');
  g.put('begin', 3, 0, 'pointsbegin', { block: 'end', params: { number: 'as source', life: 0, stagger: 0 } }); g.wire(sized, 'begin', 'source');
  g.put('fall', 4, 0, 'pointforce', { params: { x: 0 } }); g.wire('begin', 'fall', 'points'); g.knob('weight', 'fall', 'y', [0, 1000]);
  // Wind: soft gusts to the side that come and go, a little different for every disc, so what hangs stays alive.
  if (blown) { g.put('wind', 4, 1.4, 'pointcode', { params: { code: '// gusts: k1 pixels per second per second at most, slowly changing, a little different for every disc\nlet gust: f32 = 0.6 * sin(t * 0.37 + 1.3) + 0.4 * sin(t * 0.91 + 0.4) + 0.3 * sin(t * 1.7 + f32(i) * 0.7);\nq.vel.x = q.vel.x + k1 * gust * dt;' } }); g.wire('fall', 'wind', 'points'); g.knob('wind', 'wind', 'k1', [0, 1]); }
  g.put('hand', 5, 0, 'pointgrab', { params: { lag: 0.04 } }); g.wire(blown ? 'wind' : 'fall', 'hand', 'points'); g.wire(['in', 'pos'], 'hand', 'pos'); g.wire(['in', 'press'], 'hand', 'press'); g.knob('grab', 'hand', 'radius');
  g.put('hold', 6, 0, 'holdtogether', { params: { as: 'links', ties: w('ties'), rounds: '20', ...(hook ? { anchor: 'first' } : {}) } }); g.wire('hand', 'hold', 'points'); g.wire('links', 'hold', 'links'); g.knob('stretch', 'hold');
  g.put('bump', 7, 0, 'pointrelax', { params: { apart: 'size', distance: 114, rounds: '2', keep, margin, roll: 'on', balance: 'on' } }); g.wire('hold', 'bump', 'points'); g.knob('bounce', 'bump');
  g.knob('large', 'bump', 'distance', [0, 2.2]);
  if (room) g.wire(room, 'bump', 'distance');
  // In a box as large as the canvas the sides of the canvas are walls, at any format.
  let last0 = 'bump';
  if (keep === 'inside' && room && sides) { g.put('sides', 7, 1.4, 'pointcollide', { params: { edges: 'sides', bounce: 0, slide: 1 } }); g.wire('bump', 'sides', 'points'); last0 = 'sides'; }
  g.put('end', 8, 0, 'pointsend', { params: { fade: 0, substeps: 4 } }); g.wire(last0, 'end', 'points'); g.knob('calm', 'end', 'drag');
  g.put('threads', 9, 1.2, 'linklines', { params: { shape: w('wire') } }); g.wire('end', 'threads', 'points'); g.wire('links', 'threads', 'links'); g.knob('bend', 'threads'); g.knob('width', 'threads');
  g.put('lines', 10, 1.2, 'renderlines', { params: { blend: 'over' } }); g.wire('threads', 'lines', 'points');
  g.put('discs', 10, 0, 'renderpoints', { params: { blend: 'over', soft: 0.02 } }); g.wire('end', 'discs', 'points');
  let last = 'lines';
  if (bottom) { g.put('under', 11, 1.2, 'blend', { params: { mode: 'over' } }); g.wire(bottom, 'under', 'a'); g.wire('lines', 'under', 'b'); last = 'under'; }
  g.put('over', 11, 0.4, 'blend', { params: { mode: 'over' } }); g.wire(last, 'over', 'a'); g.wire('discs', 'over', 'b'); last = 'over';
  if (w('labels') === 'on') {
    g.put('words', 9, 2.6, 'text', { params: { text: say, font: w('font'), size: +w('letters') || 1.3, weight: 600, colour: w('ink'), per: 'line', show: 0 } }); g.wire(['table', 'points'], 'words', 'data');
    // The letters take the size and the colour of their points: those of the labels, not of the discs. On a dark disc they are light.
    const ink = (w('ink') || [0, 0, 0]).map((v) => (+v).toFixed(4)).join(', ');
    g.put('ink', 10, 2.6, 'pointcode', { params: { code: `// the size and colour of a label\nq.size = ${(+w('letters') || 1.3).toFixed(4)} * 0.005 * U.grid.y;\nlet light: f32 = dot(q.col.rgb / max(q.col.a, 0.0001), vec3f(0.2126, 0.7152, 0.0722));\nq.col = select(vec4f(0.96, 0.96, 0.98, 1.0), vec4f(${ink}, 1.0), light > 0.35);` } }); g.wire('end', 'ink', 'points');
    g.put('type', 11, 2, 'rendertype'); g.wire('ink', 'type', 'points'); g.wire(['words', 'points'], 'type', 'type');
    g.put('on', 12, 0.6, 'blend', { params: { mode: 'over' } }); g.wire('over', 'on', 'a'); g.wire('type', 'on', 'b'); last = 'on';
  }
  g.put('out', 13, 0.6, 'subout', { ports: [{ name: 'out' }, { name: 'points' }] }); g.wire(last, 'out', 'out'); g.wire('end', 'out', 'points');
}

export function swatchGraph(params) {
  const w = wordOf(SWATCHGRAPH, params), fixed = ['rows', 'ties', 'floor', 'wire', 'labels', 'letters', 'ink', 'font', 'hook'];
  return keep('swatchgraph', fixed.map((k) => JSON.stringify(w(k))), () => {
    const g = sketch(), floor = w('floor');
    g.put('in', 0, 1, 'subin', { ports: SWATCHGRAPH.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(SWATCHGRAPH) });
    if (floor !== 'none') g.put('room', 6, 1.4, 'shape', { params: floor === 'box' ? { shape: 'box', x: 50, y: 50, width: 400, height: 98 } : { shape: 'box', x: 50, y: 149, width: 4000, height: 200 } });
    discs(g, w, { lay: { lay: 'around', x: 50, y: 42, width: 76, height: 76 }, room: floor === 'none' ? null : ['room', 'distance'], keep: floor === 'floor' ? 'outside' : 'inside', hook: w('hook') !== 'none', thread: true, sides: floor === 'box', blown: true });
    return { nodes: g.nodes, wires: g.wires };
  });
}

// ---------------------------------------------------------------------------------------------------------------- Ball Maze

// A round maze as an SVG: rings with gaps in them and walls across between them, the same for the same seed.
export function ringMaze({ rings = 5, seed = 1, open = false, wall = 0.012 } = {}) {
  let t = (seed * 2654435761) >>> 0;
  const rnd = () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  const R = 0.5 - wall, step = R / (rings + 0.6), pt = (r, a) => [(0.5 + r * Math.cos(a)).toFixed(4), (0.5 + r * Math.sin(a)).toFixed(4)];
  const arc = (r, a, b) => { const [x0, y0] = pt(r, a), [x1, y1] = pt(r, b); return `M${x0} ${y0}A${r.toFixed(4)} ${r.toFixed(4)} 0 ${b - a > Math.PI ? 1 : 0} 1 ${x1} ${y1}`; };
  const paths = [];
  for (let k = 1; k <= rings; k++) {
    const r = step * (k + 0.6), gaps = k === rings && !open ? 0 : 1 + Math.floor(rnd() * 2), gap = Math.min(0.9, (step * 1.25) / r);
    if (!gaps) { paths.push(arc(r, 0, Math.PI), arc(r, Math.PI, 2 * Math.PI)); continue; }
    const at = Array.from({ length: gaps }, (_, i) => (i + rnd() * 0.6) * (2 * Math.PI / gaps)).sort((a, b) => a - b);
    for (let i = 0; i < gaps; i++) { const a = at[i] + gap / 2, b = (i + 1 < gaps ? at[i + 1] : at[0] + 2 * Math.PI) - gap / 2; if (b - a > 0.05) { if (b - a > Math.PI) { const m = (a + b) / 2; paths.push(arc(r, a, m), arc(r, m, b)); } else paths.push(arc(r, a, b)); } }
    // Walls across, out to the next ring.
    if (k < rings) for (let n = 0, many = 1 + Math.floor(rnd() * 3); n < many; n++) { const a = rnd() * 2 * Math.PI, [x0, y0] = pt(r, a), [x1, y1] = pt(r + step, a); paths.push(`M${x0} ${y0}L${x1} ${y1}`); }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" width="1000" height="1000"><path d="${paths.join('')}" fill="none" stroke="#fff" stroke-width="${wall}" stroke-linecap="round"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const BALLS = `label, colour, to
+, #1428C8, 0
+, #1428C8, 1
+, #F2A33A, 0
+, #5B6CFF, 3
+, #E8582B, 0
+, #DFE6FF, 0
+, #0A1A9E, 6
+, #E8582B, 0`;

// One scene rather than a block for many (25 December): it is hidden from the library, and the example "Ball maze" holds it.
// It runs as it did, and an older graph keeps it.
export const BALLMAZE = {
  hidden: true,
  moves: true,
  group: 'Recipes', title: 'Ball Maze', also: ['Maze', 'Labyrinth', 'Ball labyrinth', 'Tilt maze', 'Rolling balls', 'Physics', '2D dynamics', 'Circle maze', 'Pinball'],
  help: 'Balls in a round maze that turns: they roll along its walls, fall through its gaps and hang on each other on thin wires. In Play take one with the mouse and throw it. ' +
    'The rows of the table are the balls, as in a Swatch Graph: "colour" paints them, "label" is written on them, "to" hangs a ball on another one. Inside are an SVG In with the maze, a Curve Transform that turns it, a Rasterize whose "distance" the balls roll along, and the blocks of a Swatch Graph.',
  uses: ['a maze of a museum screen that visitors tilt with their finger', 'a palette that rolls through a labyrinth'],
  in: SWATCHGRAPH.in,
  types: { out: 'color', points: 'points' },
  params: {
    rows: { v: BALLS, text: true, lines: true, table: true, help: 'one ball a line: "label" is written on it, "colour" paints it, "to" is the row it hangs on (from 1; 0 is none)' },
    small: { v: 12, min: 2, max: 200, soft: [4, 40], help: 'the radius of the smallest ball, in pixels' },
    large: { v: 20, min: 2, max: 200, soft: [4, 60], help: 'the radius of the largest ball, in pixels' },
    weight: { v: 1, min: -4, max: 6, soft: [0, 2], help: 'how hard they fall' },
    spin: { v: 12, min: -360, max: 360, soft: [-60, 60], port: false, help: 'how fast the maze turns, in degrees a second. It is built into the maze, so it takes no wire' },
    stretch: { v: 0, min: 0, max: 1, help: 'how far the wires give: 0 is rods, more is springs' },
    bounce: { v: 0.2, min: 0, max: 1, help: 'how much they bounce off each other' },
    grab: { v: 40, min: 0, max: 1000, soft: [0, 200], help: 'how large the hand is that takes hold, in pixels: 0 is none' },
    rings: { tab: MOVE, v: 5, min: 2, max: 12, step: 1, port: false, help: 'how many rings the maze has' },
    seed: { tab: MOVE, v: 3, min: 0, max: 999, step: 1, port: false, help: 'another maze' },
    exits: { tab: MOVE, v: 'closed', choice: ['closed', 'open'], fixed: true, help: '"open" leaves gaps in the outer ring too, so balls fall out' },
    ties: { tab: MOVE, v: 'rods', choice: ['rods', 'ropes'], fixed: true, help: '"rods" keep their length both ways, "ropes" only keep the balls from going further apart' },
    calm: { tab: MOVE, v: 0.3, min: 0, max: 20, soft: [0, 5], help: 'how soon they come to rest' },
    wire: { tab: LOOK, v: 'straight', choice: ['straight', 'sag', 'wire'], fixed: true, help: 'the shape of the wires between balls' },
    bend: { tab: LOOK, v: 0.4, min: 0, max: 2, soft: [0, 1], help: 'how far a wire bends or hangs' },
    width: { tab: LOOK, v: 1, min: 0, max: 40, soft: [0.25, 8], help: 'how wide the wires are, in pixels' },
    walls: { tab: LOOK, v: [0.94, 0.94, 0.96], port: false, help: 'the colour of the walls' },
    labels: { tab: LOOK, v: 'on', choice: ['on', 'off'], fixed: true, help: 'the label of every row, written on its ball' },
    letters: { tab: LOOK, v: 2.2, min: 0.3, max: 20, soft: [0.6, 5], port: false, help: 'the size of the labels, in % of the canvas height' },
    ink: { tab: LOOK, v: [0.07, 0.07, 0.09], port: false, help: 'the colour of the labels on light balls; on dark balls they are white' },
    font: { tab: LOOK, v: 'system-ui, sans-serif', text: true, help: 'a font family as in CSS' },
  },
  out: { out: out.out, points: out.out },
  inside: 'made',
};

export function ballMaze(params) {
  const w = wordOf(BALLMAZE, params), fixed = ['rows', 'rings', 'seed', 'exits', 'ties', 'wire', 'walls', 'labels', 'letters', 'ink', 'font', 'spin'];
  return keep('ballmaze', fixed.map((k) => JSON.stringify(w(k))), () => {
    const g = sketch();
    g.put('in', 0, 1, 'subin', { ports: BALLMAZE.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs({ params: Object.fromEntries(Object.entries(BALLMAZE.params).filter(([k]) => k !== 'spin')) }) });
    g.put('maze', 4, 2.4, 'svgin', { params: { src: ringMaze({ rings: Math.round(+w('rings') || 5), seed: Math.round(+w('seed') || 0), open: w('exits') === 'open' }), fit: 'size', size: 92 } });
    g.put('turn', 5, 2.4, 'curvetransform', { params: { around: 'canvas' }, drives: { turn: { source: 'time', shape: 'expression', expr: `t * ${(+w('spin') || 0).toFixed(3)}` } } }); g.wire(['maze', 'out'], 'turn', 'curves');
    const c = (w('walls') || [1, 1, 1]).map(Number);
    g.put('ink2', 6, 2.4, 'curvestyle', { params: { fill: 'off', line: 'colour', linecolour: c, width: 2 } }); g.wire(['turn', 'out'], 'ink2', 'curves');
    g.put('walls', 7, 2.4, 'rasterize', { params: { grid: 'full' } }); g.wire(['ink2', 'out'], 'walls', 'curves');
    discs(g, w, { lay: { lay: 'around', x: 50, y: 50, width: 14, height: 14 }, room: ['walls', 'distance'], keep: 'outside', margin: 2, say: '{label}', bottom: ['walls', 'out'] });
    return { nodes: g.nodes, wires: g.wires };
  });
}

// ---------------------------------------------------------------------------------------------------------------- Falling Boxes

export const FALLINGBOXES = {
  moves: true,
  group: 'Recipes', title: 'Falling Boxes', also: ['Boxes', 'Crates', 'Blocks', 'Bricks', 'Rigid bodies', 'RBD', 'Stack', 'Pile', 'Tumble', 'Physics', '2D dynamics', 'Box2D', 'Jelly', 'Bullet'],
  help: 'Boxes that fall, tumble and pile up, and in Play you can take one with the mouse and throw it. Every box is a square of points that a Hold Shape keeps in its shape, and a Point Relax keeps the boxes out of each other. ' +
    'Inside are a Point Pattern and a Point Code that lay out the boxes, a Points block with Point Force, Point Grab, Point Relax and Hold Shape, and a Render Points with square points: press I to see them.',
  uses: ['blocks that tumble down a screen and stack up', 'crates to throw around in a museum game', 'a wobbling heap of jelly'],
  in: SWATCHGRAPH.in,
  types: { out: 'color', points: 'points' },
  params: {
    boxes: { v: 24, min: 1, max: 2000, soft: [1, 120], step: 1, port: false, help: 'how many boxes fall' },
    small: { v: 40, min: 4, max: 800, soft: [10, 200], help: 'the width of the smallest box, in pixels' },
    large: { v: 90, min: 4, max: 800, soft: [10, 300], help: 'the width of the largest box, in pixels' },
    weight: { v: 1, min: -4, max: 6, soft: [0, 2], help: 'how hard they fall; below 0 they float up' },
    stiff: { v: 1, min: 0, max: 1, help: 'how well a box keeps its shape: 1 is wood, 0.1 is jelly' },
    bounce: { v: 0.1, min: 0, max: 1, help: 'how much they bounce off each other' },
    grab: { v: 50, min: 0, max: 1000, soft: [0, 200], help: 'how large the hand is that takes hold, in pixels: 0 is none' },
    side: { tab: MOVE, v: '4', choice: ['3', '4', '5', '6'], fixed: true, help: 'how many points a box has along a side: more keeps it out of others better and costs more' },
    floor: { tab: MOVE, v: 'box', choice: ['box', 'floor'], fixed: true, help: 'what they lie in: a box as large as the canvas, or a floor' },
    calm: { tab: MOVE, v: 0.3, min: 0, max: 20, soft: [0, 5], help: 'how soon they come to rest' },
    seed: { tab: MOVE, v: 1, min: 0, max: 999, step: 1, port: false, help: 'other sizes, places and colours' },
    colour1: { tab: LOOK, v: [0.86, 0.96, 0.3], port: false, help: 'the first colour of the boxes' },
    colour2: { tab: LOOK, v: [0.96, 0.42, 0.35], port: false, help: 'the second colour' },
    colour3: { tab: LOOK, v: [0.39, 0.8, 0.85], port: false, help: 'the third colour' },
    colour4: { tab: LOOK, v: [0.86, 0.85, 0.93], port: false, help: 'the fourth colour' },
  },
  out: { out: out.out, points: out.out },
  inside: 'made',
};

export function fallingBoxes(params) {
  const w = wordOf(FALLINGBOXES, params), fixed = ['boxes', 'side', 'floor', 'seed', 'colour1', 'colour2', 'colour3', 'colour4'];
  return keep('fallingboxes', fixed.map((k) => JSON.stringify(w(k))), () => {
    const g = sketch(), S = +w('side') || 4, many = Math.max(1, Math.round(+w('boxes') || 1)), seed = Math.round(+w('seed') || 0);
    const col = (k) => (w(k) || [1, 1, 1]).map((v) => (+v).toFixed(4)).join(', ');
    g.put('in', 0, 1, 'subin', { ports: FALLINGBOXES.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs({ params: Object.fromEntries(Object.entries(FALLINGBOXES.params).filter(([k]) => !['boxes', 'seed'].includes(k))) }) });
    g.put('room', 6, 1.4, 'shape', { params: w('floor') === 'box' ? { shape: 'box', x: 50, y: 50, width: 400, height: 98 } : { shape: 'box', x: 50, y: 149, width: 4000, height: 200 } });
    g.put('pattern', 1, 0, 'pattern', { params: { pattern: 'line', count: many * S * S } });
    // Every box is a square of side × side points, one after the other, with its own number "piece". They start in lanes
    // over the canvas and in rows above it, so no two overlap.
    g.put('lay', 2, 0, 'pointcode', { params: { code: `// box j: ${S} × ${S} points, between k1 and k2 pixels wide
let per: f32 = ${S * S}.0;
let j: f32 = floor(f32(i) / per);
let k: f32 = f32(i) - j * per;
let v: f32 = floor(k / ${S}.0);
let u: f32 = k - v * ${S}.0;
let J: u32 = u32(j) + ${seed}u * 7919u;
let wide: f32 = mix(min(k1, k2), k2, rnd(J, 3u, 4u)) / U.cell;
let d: f32 = wide / ${S}.0;
let most: f32 = max(k2, 1.0) / U.cell;
let cols: f32 = max(floor(U.grid.x / (most * 1.25)), 1.0);
let line: f32 = floor(j / cols);
let lane: f32 = U.grid.x / cols;
let mid: vec2f = vec2f((j - line * cols + 0.5 + (rnd(J, 3u, 5u) - 0.5) * 0.2) * lane, U.grid.y * 0.2 - line * most * 1.4);
q.pos = vec3f(mid + (vec2f(u, v) - ${((S - 1) / 2).toFixed(1)}) * d, 0.0);
q.home = q.pos;
q.size = d * 0.5;
q.vel = vec3f(0.0);
@piece = j;
@pick = rnd(J, 3u, 6u); // which of the four colours, by chance per box
q.col = vec4f(1.0);` } }); g.wire('pattern', 'lay', 'points');
    // The four colours: a Ramp on "pick" with a stop at every quarter that holds its colour up to the next.
    g.put('colours', 2, 1.2, 'rampgen', { params: palette('pick', [1, 2, 3, 4].map((k) => (w('colour' + k) || [1, 1, 1]).map(Number))) }); g.wire('lay', 'colours', 'source');
    g.knob('small', 'lay', 'k1', [0, 1]); g.knob('large', 'lay', 'k2', [0, 1]);
    g.put('begin', 3, 0, 'pointsbegin', { block: 'end', params: { number: 'as source', life: 0, stagger: 0 } }); g.wire('colours', 'begin', 'source');
    g.put('fall', 4, 0, 'pointforce', { params: { x: 0 } }); g.wire('begin', 'fall', 'points'); g.knob('weight', 'fall', 'y', [0, 1000]);
    g.put('hand', 5, 0, 'pointgrab', { params: { lag: 0.04 } }); g.wire('fall', 'hand', 'points'); g.wire(['in', 'pos'], 'hand', 'pos'); g.wire(['in', 'press'], 'hand', 'press'); g.knob('grab', 'hand', 'radius');
    g.put('bump', 6, 0, 'pointrelax', { params: { apart: 'size', distance: 30, rounds: '2', keep: w('floor') === 'box' ? 'inside' : 'outside' } }); g.wire('hand', 'bump', 'points'); g.knob('bounce', 'bump');
    g.knob('large', 'bump', 'distance', [0, 1.2 / S]);
    g.wire(['room', 'distance'], 'bump', 'distance');
    g.put('hold', 7, 0, 'holdshape', { params: { most: S * S <= 16 ? '16' : '64' } }); g.wire('bump', 'hold', 'points'); g.knob('stiff', 'hold');
    g.put('end', 8, 0, 'pointsend', { params: { fade: 0, substeps: 4 } }); g.wire('hold', 'end', 'points'); g.knob('calm', 'end', 'drag');
    // A square a little larger than its point, so the squares of a box close up into one block.
    g.put('tiles', 9, 0.8, 'pointcode', { params: { code: '// close the seams between the squares of a box\nq.size = q.size + 0.75 / U.cell;' } }); g.wire('end', 'tiles', 'points');
    g.put('draw', 10, 0, 'renderpoints', { params: { shape: 'square', blend: 'over', soft: 0.04 } }); g.wire('tiles', 'draw', 'points');
    g.put('out', 11, 0.6, 'subout', { ports: [{ name: 'out' }, { name: 'points' }] }); g.wire('draw', 'out', 'out'); g.wire('end', 'out', 'points');
    return { nodes: g.nodes, wires: g.wires };
  });
}
