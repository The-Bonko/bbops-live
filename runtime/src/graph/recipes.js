// bbops live — recipes: nodes that are made of other nodes.
//
// A recipe is a few blocks with the sliders you use most on the outside. It has no kernel of its own: press I to dive in
// and see how it is made, and "Make editable" turns it into a subnet of your own. What is inside follows from its
// choices (made: below, as with a Modulate), so a block that does nothing is not there. Its numbers are the knobs inside.
//
// The rule: a block does one thing and is of use in very different situations; a recipe puts blocks together for one of
// them, with three to five sliders to begin with and three to five presets (presets.js).

import { PORT } from './types.js';
import { fluidInside } from './fluid.js';
import { keep, knobs, sketch } from './made.js';
import { BALLOON, balloon } from './balloon.js';
import { CLOTH, cloth } from './cloth.js';
import { FLOORSHADOW, floorShadow } from './floorshadow.js';
import { BALLMAZE, FALLINGBOXES, SWATCHGRAPH, ballMaze, fallingBoxes, swatchGraph } from './dynamics.js';
import { HAIR, HANGINGLETTERS, hair, hangingLetters } from './hair.js';
import { WEATHERING, weathering } from './weathering.js';
import { STUDIOLOOK, studioLook } from './studiolook.js';
import { GOOP, goopLook } from './gooprecipe.js';
import { VOLUMETRAIL, volumeTrail } from './volumetrail.js';
import { GROW, growInside } from './growrecipe.js';
import { SHAPECLONER, shapeCloner } from './cloner.js';
import { LIVINGPAINT, livingPaint } from './livingpaint.js';
import { LITPOINTS, SANDPLATE, litPoints, sandPlate } from './sand.js';
import { LENS, lens } from './lens.js';
import { DROPSHADOW, dropShadow } from './dropshadow.js';
import { EDGEDAMAGE, edgeDamage } from './edgedamage.js';
import { VIEWPORTLOOK, viewportLook } from './viewportlook.js';
import { PLEXUS, plexus } from './plexus.js';
import { RAINGLASS, rainGlass } from './rainglass.js';
import { HOLOGRAM, hologram } from './hologram.js';
import { POND, pond } from './waterpond.js';

const out = { out: () => '  return vec4f(0.0);' };

const LETTERWALK = {
  moves: true,
  group: 'Recipes', title: 'Letter Walk', also: ['Point Walk', 'Walk', 'Letters walk', 'March', 'Snake', 'Queue', 'Crowd', 'Sentence becomes another', 'Pathfinding'],
  help: 'Lets the letters of a Text walk to the places of another Text, over a grid, in straight lines and without ever touching. ' +
    'Wire "points" of one Text into "points" and those of the Text that says where they go into "target", and put a Render Type behind it. With "letters" they also become the other text on their way. ' +
    'Inside are a Grid Route (the ways), a Follow Curve (the going) and a Point Blend (the looks); for another order a Point Sort and a Point Match as well. ' +
    'How far a letter is comes along as a number, "walk", for a Letter Swap or a Point Style behind it.',
  uses: ['a sentence that walks away and becomes another', 'the letters of a title that change places one after another'],
  in: [{ name: 'points', type: 'points', help: 'the letters that walk: the points of a Text' },
    { name: 'target', type: 'points', help: 'where they go: the points of another Text' },
    { name: 'walls', type: 'curves', help: 'cells nobody may enter: the "curves" of a Shape, an SVG In' },
    { name: 'time', type: 'value', help: 'the seconds it counts on: the clock when nothing is wired in, or the seconds since a click' }],
  types: { out: 'points' },
  params: {
    speed: { v: 6, min: 0.1, max: 60, soft: [1, 20], help: 'how many cells a letter walks in a second' },
    order: { v: 'forward', choice: ['forward', 'backward', 'centre', 'edges', 'random'], fixed: true, help: 'who leaves first: the first letter, the last, the middle one, the two ends, or by chance' },
    apart: { v: 1, min: 0, max: 20, soft: [0, 6], port: false, help: 'how many steps there are between one letter that leaves and the next (0: all at once, as far as there is room)' },
    patience: { v: 0.5, min: 0, max: 1, port: false, help: 'what a letter does when another is in its way: 0 walks around, 1 waits' },
    cell: { v: 100, min: 10, max: 400, soft: [50, 200], port: false, help: 'the size of a cell: 100 is as wide as the widest letter and as high as the font. Below that letters can touch' },
    letters: { v: 'keep', choice: ['keep', 'become the other text'], fixed: true, help: 'what they say when they arrive: still the first text, or the other one. A longer text gets letters on the way, a shorter one loses some. They are drawn in the font of the first Text' },
    by: { tab: 'Time', v: 'clock', choice: ['clock', 'amount'], fixed: true, help: 'what moves it on: the clock (or a wire in "time"), or the slider "amount"' },
    amount: { show: { by: ['amount'] }, tab: 'Time', v: 0, min: 0, max: 1, help: 'how far the whole walk is: 0 is the first text, 1 the second' },
    start: { show: { by: ['clock'] }, tab: 'Time', v: 0.5, min: -600, max: 600, soft: [0, 10], help: 'how many seconds it waits before it starts' },
    then: { show: { by: ['clock'] }, tab: 'Time', v: 'stay', choice: ['stay', 'back', 'again', 'back and again'], fixed: true, help: 'what happens at the end: they stay, walk back, start again, or walk back and start again' },
    rest: { show: { by: ['clock'], then: ['back', 'again', 'back and again'] }, tab: 'Time', v: 1, min: 0, max: 600, soft: [0, 10], help: 'how many seconds they rest before they go back or start again' },
  },
  out,
  inside: 'made', // when it is asked for (MADE below)
};

function letterWalk(params) {
  const word = (k) => { const p = LETTERWALK.params[k], v = params?.[k]; return p.choice.includes(v) ? v : p.v; }, words = ['order', 'letters', 'by', 'then'].map(word), [order, letters, by, then] = words;
  return keep('letterwalk', words, () => {
    const g = sketch(), become = letters !== 'keep', sorted = order !== 'forward';
    g.put('in', 0, 0.6, 'subin', { ports: LETTERWALK.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(LETTERWALK) });
    let who = ['in', 'points'], goes = ['in', 'target'];
    if (sorted) {
      g.put('order', 1, 0, 'pointsort', { params: { order } }); g.wire(who, 'order', 'points'); who = ['order', 'out'];
      // Every letter keeps its own place in the other text, whoever goes first.
      g.put('match', 1, 1.2, 'pointmatch', { params: { by: 'name', name: 'place', ...(become ? { more: 'use every place' } : {}) } }); g.wire(goes, 'match', 'points'); g.wire(who, 'match', 'who'); goes = ['match', 'out'];
    }
    // Half a second to line up on the grid and to close up again: so many steps at this speed.
    g.put('half', 1, 2.4, 'math', { params: { op: 'multiply', value: 0.5 } }); g.wire(['in', 'speed'], 'half', 'a');
    g.put('ways', 2, 1.2, 'gridroute', { params: become ? { missing: 'come and go' } : {}, ports: ['snap'] });
    g.wire(who, 'ways', 'starts'); g.wire(goes, 'ways', 'targets'); g.wire(['in', 'walls'], 'ways', 'walls'); g.wire('half', 'ways', PORT + 'snap');
    for (const k of ['apart', 'patience', 'cell']) g.knob(k, 'ways');
    g.put('go', 3, 0, 'followcurve', { params: { by, then, more: 'stay' } });
    g.wire(who, 'go', 'points'); g.wire('ways', 'go', 'curves');
    if (by === 'clock') { g.wire(['in', 'time'], 'go', 'time'); for (const k of ['speed', 'start', ...(then === 'stay' ? [] : ['rest'])]) g.knob(k, 'go'); } else g.knob('amount', 'go');
    g.put('looks', 4, 0.6, 'pointblend', { params: { by: 'name', name: 'walk', mix: 'all but place', ...(become ? { letters: 'become the target' } : {}) } });
    g.wire('go', 'looks', 'points'); g.wire(goes, 'looks', 'target');
    g.put('out', 5, 0.6, 'subout', { ports: [{ name: 'out' }] }); g.wire('looks', 'out', 'out');
    return { nodes: g.nodes, wires: g.wires };
  });
}

// The Audio Hub: a sound and the numbers most often made of it. What was the Sound node (fronts.js makes an old one this,
// listening to the page).
const AUDIOHUB = {
  moves: true,
  group: 'Recipes', title: 'Audio Hub', also: ['Sound', 'Music', 'Audio reactive', 'React to music', 'Bass', 'Mid', 'High', 'Treble', 'Level', 'Loudness', 'Microphone', 'Mic', 'Beat', 'Kick', 'Visualizer'],
  help: 'A sound and the numbers you use most of it, at once: "level" how loud it is, "bass", "mid" and "high" three parts of it, "hit" the seconds since the last hit, "phase" and "tempo" the beat, all from 0 to 1 but the last two. ' +
    '"audio" is the sound itself, for more blocks behind it. Inside are an Audio In, four Bands, an Onset and a Beat: press I to see them, and "Make editable" to change more than the sliders here. ' +
    'From a file everything is exact; the microphone and the sound of the page are live. Select it and open the Audio view to see what it hears, and to record a take of a live sound.',
  uses: ['a music visualiser in a few minutes', 'a museum screen whose light follows the voice of a visitor'],
  in: [],
  types: { level: 'value', bass: 'value', mid: 'value', high: 'value', hit: 'value', phase: 'value', tempo: 'value', audio: 'audio' },
  params: {
    from: { v: 'file', fixed: true, choice: ['file', 'mic', 'page'], help: 'file: a sound file, exact. mic: the microphone, live (the browser asks first). page: the sound of the page, live: an <audio> or <video> with data-live-audio, while it plays' },
    src: { show: { from: ['file'] }, v: '', text: true, file: 'audio/*', asset: true, help: 'the address of a sound file, or choose one (mp3, wav, ogg, m4a or flac)' },
    end: { show: { from: ['file'] }, v: 'loop', fixed: true, choice: ['loop', 'hold'], help: 'after the end of the file: start again, or stay silent' },
    hear: { show: { from: ['file'] }, v: 'on', fixed: true, choice: ['on', 'off'], help: 'whether you hear it while the timeline plays' },
    gain: { v: 1, min: 0, max: 4, help: 'every number of loudness times this: 1 gives 0 to 1' },
    bass: { tab: 'Listen', v: 250, min: 40, max: 2000, soft: [80, 600], port: false, help: 'the frequency in Hz where the bass ends and the mid begins' },
    treble: { tab: 'Listen', v: 2000, min: 500, max: 12000, soft: [1000, 6000], port: false, help: 'the frequency in Hz where the mid ends and the high begins' },
    calm: { tab: 'Listen', v: 0.15, min: 0, max: 4, soft: [0, 2], port: false, help: 'the seconds a loudness takes to fall again: longer is calmer' },
    sensitivity: { tab: 'Listen', v: 0.5, min: 0, max: 1, port: false, help: 'for "hit": how small a rise still counts' },
  },
  out: { level: out.out, bass: out.out, mid: out.out, high: out.out, hit: out.out, phase: out.out, tempo: out.out, audio: out.out },
  inside: 'made',
};

function audioHub(params) {
  const d = AUDIOHUB.params, word = (k) => { const v = params?.[k]; return d[k].choice ? (d[k].choice.includes(v) ? v : d[k].v) : d[k].text ? String(v ?? d[k].v) : Number.isFinite(+v) && v !== '' && v !== null && v !== undefined ? +v : d[k].v; };
  const words = ['from', 'src', 'end', 'hear', 'bass', 'treble', 'calm', 'sensitivity'].map(word), [from, src, end, hear, bass, treble, calm, sensitivity] = words;
  return keep('audiohub', words, () => {
    const g = sketch();
    // The sliders under "Listen" are numbers the runtime works the columns out with (core/audio.js), not uniforms: they
    // cannot travel over a wire, so a block says which knob it follows instead ("listen", see flatten in subnet.js).
    g.put('in', 0, 1.5, 'subin', { ports: [], knobs: knobs({ params: { gain: d.gain, bass: d.bass, treble: d.treble, calm: d.calm, sensitivity: d.sensitivity } }) });
    g.put('a', 1, 1.5, 'audioin', { params: { from, ...(from === 'file' ? { src, end, hear } : {}) } });
    const bands = [['level', 20, 20000], ['bass', 20, bass], ['mid', bass, Math.max(treble, bass + 1)], ['high', Math.max(treble, bass + 1), 20000]];
    const follows = { level: {}, bass: { high: 'bass' }, mid: { low: 'bass', high: 'treble' }, high: { low: 'treble' } };
    bands.forEach(([id, low, high], i) => { g.put(id, 2, i, 'band', { params: { low, high, attack: 0.01, release: calm }, listen: { ...follows[id], release: 'calm' } }); g.wire(['a', 'audio'], id, 'audio'); g.knob('gain', id); });
    g.put('hit', 2, 4, 'onset', { params: { sensitivity }, listen: { sensitivity: 'sensitivity' } }); g.wire(['a', 'audio'], 'hit', 'audio');
    g.put('beat', 2, 5, 'beat'); g.wire(['a', 'audio'], 'beat', 'audio');
    g.put('out', 3, 2.5, 'subout', { ports: Object.keys(AUDIOHUB.types).map((name) => ({ name })) });
    for (const [id] of bands) g.wire(id, 'out', id);
    g.wire(['hit', 'hit'], 'out', 'hit'); g.wire(['beat', 'phase'], 'out', 'phase'); g.wire(['beat', 'tempo'], 'out', 'tempo'); g.wire(['a', 'audio'], 'out', 'audio');
    return { nodes: g.nodes, wires: g.wires };
  });
}

// ---------------------------------------------------------------- charts
// Three recipes over one Table (curves/table.js). What they share: the rows, how they build up and where they stand.
const ROWS = 'label, value\nMon, 12\nTue, 18\nWed, 9\nThu, 24\nFri, 30';
const chart = (own, { width = 100, height = 60, paint = 'one colour', labels = ['{value}', '{label}'] } = {}) => ({
  rows: { v: ROWS, text: true, lines: true, asset: true, table: true, help: 'the numbers: one row a line, a name and a number. Paste them from a spreadsheet; the first line holds the names of the columns. While it runs other numbers glide to their place' },
  ...own,
  grow: { v: 1, min: 0, max: 1, help: 'how far the numbers have come: 0 is nothing, 1 is all there. Keys on it build the chart up' },
  paint: { tab: 'Look', v: paint, choice: ['one colour', 'a colour each'], fixed: true, help: 'one colour for all rows, or one for each that is easy to tell apart. A column of colours in the rows, such as #ff8800, goes first' },
  colour: { show: { paint: ['one colour'] }, tab: 'Look', v: [0.87, 1.0, 0.46], port: false, help: 'the colour of the chart' },
  say: { tab: 'Letters', v: labels[0], text: true, help: 'what stands at every number: {value}, {value:1} with one digit, {share:0}%, or any column by its name. Empty: nothing' },
  ...(labels[1] === undefined ? {} : { names: { tab: 'Letters', v: labels[1], text: true, help: 'what stands on the axis under every row. Empty: nothing' } }),
  letters: { tab: 'Letters', v: 4.5, min: 1, max: 30, soft: [2, 12], port: false, help: 'the size of the letters, in % of the height' },
  ink: { tab: 'Letters', v: [1.0, 1.0, 1.0], port: false, help: 'the colour of the letters' },
  x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the width' },
  y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the height' },
  width: { tab: 'Place', v: width, min: 1, max: 300, soft: [10, 180], help: 'in % of the canvas height, or of the width of its mask' },
  ...(height ? { height: { tab: 'Place', v: height, min: 1, max: 300, soft: [10, 100], help: 'in % of the height' } } : {}),
  in: { v: '', text: true, fixed: true, wire: false, blocks: true, tab: 'Place', help: 'the mask of a Layout node it stands in. Every place and size is then a part of that mask. "canvas" is no mask' },
});
const CHART = { group: 'Recipes', in: [], types: { out: 'color', points: 'points' }, out: { out: out.out, points: out.out }, inside: 'made', moves: true };
const BARCHART = { ...CHART,
  title: 'Bar Chart', also: ['Chart', 'Graph', 'Bars', 'Columns', 'Histogram', 'Infographic', 'Data', 'Statistics'],
  help: 'Numbers as bars, sharp at every size, with a name under each and its number on top. Type or paste the numbers in "rows". Inside are a Table, a Shape copied on its points by a Curve Duplicate, and a Text for the letters: ' +
    'press I to see them, and "Make editable" to use another shape or to put an effect on the bars. "points" gives the top of every bar, for smoke, sparks or dots.',
  uses: ['the votes on a museum screen, growing live', 'the figures of a year in a header'],
  params: chart({
    way: { v: 'up', choice: ['up', 'sideways'], fixed: true, help: 'which way the bars grow. Sideways gives long names more room' },
    thick: { v: 0.65, min: 0.02, max: 1, help: 'how much of the space for each bar it takes' },
    round: { v: 0.25, min: 0, max: 1, help: 'how round the ends are' },
  }) };
const LINECHART = { ...CHART,
  title: 'Line Chart', also: ['Chart', 'Graph', 'Sparkline', 'Trend', 'Time series', 'Infographic', 'Data', 'Statistics'],
  help: 'Numbers as a line, sharp at every size, with a dot, a name and its number at each. Type or paste the numbers in "rows". Inside are a Table, a Points to Curves and a Text: ' +
    'press I to see them, and "Make editable" to change more. "points" gives every number as a point, for smoke, sparks or labels of your own.',
  uses: ['a temperature that goes on, day by day', 'a small trend line beside a number'],
  params: chart({
    between: { v: 'smooth', choice: ['straight', 'smooth'], fixed: true, help: 'the line from number to number' },
    line: { v: 5, min: 0.5, max: 60, soft: [1, 20], help: 'how thick the line is, in pixels' },
    dots: { v: 2, min: 0, max: 20, soft: [0, 6], help: 'how large the dots are, in % of the height' },
  }) };
const RINGCHART = { ...CHART,
  title: 'Ring Chart', also: ['Chart', 'Pie', 'Donut', 'Doughnut', 'Circle', 'Progress', 'Percentage', 'Infographic', 'Data'],
  help: 'Numbers as parts of a ring, sharp at every size, each with its name beside it. Type or paste the numbers in "rows". Inside are a Table that lays the rows around, a circle that a Curve Trim cuts in pieces, and a Text: ' +
    'press I to see them, and "Make editable" to use another line than a circle. "points" gives the middle of every part.',
  uses: ['how a budget is divided', 'a ring around a photo that fills up'],
  params: chart({
    line: { v: 40, min: 0.5, max: 300, soft: [2, 120], help: 'how thick the ring is, in pixels' },
    gap: { v: 6, min: 0, max: 100, soft: [0, 30], help: 'the space between two parts, in pixels' },
    beside: { v: 26, min: -200, max: 200, soft: [-60, 80], help: 'how far the letters stand from the ring, in % of the height. 0 is on the line, below 0 inside' },
  }, { width: 50, height: 0, paint: 'a colour each', labels: ['{label}\n{share:0}%'] }) };

// What the three have in common: the Table and the letters over the picture. draw(g, table) adds what is between and says what it ends in.
function chartOf(type, def, params, textParams, draw) {
  const d = def.params, word = (k) => (d[k].choice ? (d[k].choice.includes(params?.[k]) ? params[k] : d[k].v) : params?.[k] ?? d[k].v);
  const uniform = (k) => typeof d[k].v === 'number' && k !== 'letters', words = Object.keys(d).filter((k) => !uniform(k)).map((k) => JSON.stringify(word(k)));
  return keep(type, words, () => {
    const g = sketch(), block = word('in') ? { in: word('in') } : {};
    g.put('in', 0, 1, 'subin', { ports: [], knobs: knobs({ params: Object.fromEntries(Object.entries(d).filter(([k]) => uniform(k))) }) });
    // (the rows are no number, so no wire: the Table listens to them, as in an Audio Hub)
    const table = (id, row, more) => { g.put(id, 1, row, 'table', { params: { rows: word('rows'), up: 'value', apart: 0.4, paint: word('paint'), colour: word('colour'), size: 4, ...block, ...more }, listen: { rows: 'rows' } }); for (const k of ['grow', 'x', 'y']) g.knob(k, id); };
    const { picture, labels, foot = '' } = draw({ g, word, block, table });
    let end = picture;
    if (word('say') || foot) {
      g.put('letters', 4, 1.4, 'text', { params: { text: word('say'), foot, size: +word('letters') || 4.5, weight: 500, leading: 1.15, colour: word('ink'), ...block, ...textParams(word) } }); g.wire([labels, 'points'], 'letters', 'data');
      g.put('ink', 4, 0.2, 'colour', { params: { colour: word('ink') } });
      g.put('over', 5, 0.6, 'blend'); g.wire(picture, 'over', 'a'); g.wire('ink', 'over', 'b'); g.wire('letters', 'over', 'mask'); end = 'over';
    }
    g.put('out', 6, 0.8, 'subout', { ports: [{ name: 'out' }, { name: 'points' }] }); g.wire(end, 'out', 'out'); g.wire([labels, 'points'], 'out', 'points');
    return { nodes: g.nodes, wires: g.wires };
  });
}
const barChart = (params) => chartOf('barchart', BARCHART, params, (word) => (word('way') === 'up' ? { align: 'center', shiftY: -0.8 } : { align: 'left', shiftX: 0.5 }), ({ g, word, block, table }) => {
  table('table', 0.8, { lay: word('way') === 'up' ? 'across' : 'down' }); g.knob('width', 'table'); g.knob('height', 'table');
  g.put('shape', 1, 2.4, 'shape', { params: { shape: 'box', width: 12, height: 30 } }); g.knob('round', 'shape');
  g.put('bars', 2, 1.6, 'curveduplicate', { params: { pattern: 'points', way: 'from the axis', ink: 'of the points' } });
  g.wire(['shape', 'curves'], 'bars', 'curves'); g.wire(['table', 'points'], 'bars', 'points'); g.knob('thick', 'bars', 'room');
  g.put('draw', 3, 0.6, 'rasterize'); g.wire('bars', 'draw', 'curves');
  return { picture: 'draw', labels: 'table', foot: word('names') };
});
const lineChart = (params) => chartOf('linechart', LINECHART, params, () => ({ align: 'center', shiftY: -1.1 }), ({ g, word, table }) => {
  table('table', 0.8, { lay: 'across' }); g.knob('width', 'table'); g.knob('height', 'table');
  g.put('join', 2, 0, 'pointstocurves', { params: { between: word('between') } }); g.wire(['table', 'points'], 'join', 'points');
  g.put('style', 3, 0, 'curvestyle', { params: { fill: 'off', line: 'colour', linecolour: word('colour') } }); g.wire('join', 'style', 'curves'); g.knob('line', 'style', 'width');
  g.put('line', 5, 0, 'rasterize'); g.wire('style', 'line', 'curves');
  g.put('dot', 1, 2.4, 'shape', { params: { shape: 'circle' } }); g.knob('dots', 'dot', 'width'); g.knob('dots', 'dot', 'height');
  g.put('dots', 2, 1.6, 'curveduplicate', { params: { pattern: 'points', ink: 'of the points' } }); g.wire(['dot', 'curves'], 'dots', 'curves'); g.wire(['table', 'points'], 'dots', 'points');
  g.put('dotted', 3, 1.6, 'rasterize'); g.wire('dots', 'dotted', 'curves');
  g.put('both', 5, 1.6, 'blend'); g.wire('line', 'both', 'a'); g.wire('dotted', 'both', 'b');
  return { picture: 'both', labels: 'table', foot: word('names') };
});
const ringChart = (params) => chartOf('ringchart', RINGCHART, params, () => ({ align: 'center' }), ({ g, block, table }) => {
  table('table', 0.8, { lay: 'around' }); g.knob('width', 'table'); g.knob('width', 'table', 'height');
  // The letters stand on a ring of their own, further out.
  g.put('wider', 0.9, 3.6, 'math', { params: { op: 'add' } }); g.wire(['in', 'width'], 'wider', 'a'); g.wire(['in', 'beside'], 'wider', 'b');
  table('around', 2.4, { lay: 'around' }); for (const k of ['width', 'height']) g.wire('wider', 'around', PORT + k);
  g.put('circle', 2, 0, 'shape', { params: { shape: 'ring', ...block } }); g.knob('width', 'circle'); g.knob('width', 'circle', 'height'); for (const k of ['line', 'x', 'y']) g.knob(k, 'circle');
  g.put('parts', 3, 0.6, 'curvetrim', { params: { end: 1 } }); g.wire(['circle', 'curves'], 'parts', 'curves'); g.wire(['table', 'points'], 'parts', 'points'); g.knob('gap', 'parts');
  g.put('draw', 4, 0.6, 'rasterize'); g.wire('parts', 'draw', 'curves');
  return { picture: 'draw', labels: 'around' };
});

const TRACKEDLABELS = {
  moves: true, group: 'Recipes', title: 'Tracked Labels', also: ['Labels', 'Boxes', 'Bounding box', 'Blob Tracker', 'Surveillance', 'Callout', 'Tag', 'Annotation', 'Data overlay'],
  help: 'Puts a box with words around everything a tracker found. Wire "points" of a Blob Tracker into it, and lay it over the film with a Blend. The words can hold what is known of each one: {id}, {x:0}, {y:0}, {width:0}, {height:0}, {area:0.0} (% of the picture), {speed:0} (pixels a second), {age:0.0} (seconds). ' +
    'Inside are a Shape copied by a Curve Duplicate and a Text: press I to see them, and "Make editable" to use a shape of your own.',
  uses: ['boxes with numbers around whoever walks by', 'blocks with words in them that go along with things in a film'],
  in: [{ name: 'points', type: 'points', help: 'the points of a Blob Tracker. Those of a Point Tracker have no size: they get words and no box' }],
  types: { out: 'color' }, out: { out: out.out }, inside: 'made',
  params: {
    say: { v: '{id}\n{speed:0} px/s', text: true, lines: true, help: 'the words. What stands between { } is filled in for every one' },
    boxes: { v: 'line', choice: ['line', 'filled', 'off'], fixed: true, help: 'a line around it, a filled block over it, or only the words' },
    side: { v: 'above its box', label: 'words', choice: ['on the point', 'above its box', 'below its box', 'in its corner'], fixed: true, help: 'where the words stand' },
    line: { show: { boxes: ['line'] }, v: 2, min: 0.5, max: 60, soft: [1, 12], help: 'how thick the line is, in pixels' },
    round: { v: 0, min: 0, max: 1, help: 'how round the corners of the box are' },
    colour: { tab: 'Look', v: [0.87, 1.0, 0.46], port: false, help: 'the colour of the boxes' },
    ink: { tab: 'Look', v: [1.0, 1.0, 1.0], port: false, help: 'the colour of the words' },
    letters: { tab: 'Look', v: 2.6, min: 0.5, max: 30, soft: [1, 10], port: false, help: 'the size of the words, in % of the canvas height' },
    font: { tab: 'Look', v: 'ui-monospace, Consolas, monospace', text: true, help: 'a font family as in CSS' },
  },
};
const trackedLabels = (params) => {
  const d = TRACKEDLABELS.params, word = (k) => params?.[k] ?? d[k].v, live = ['line', 'round'];
  return keep('trackedlabels', Object.keys(d).filter((k) => !live.includes(k)).map((k) => JSON.stringify(word(k))), () => {
    const g = sketch(), boxes = word('boxes');
    g.put('in', 0, 1, 'subin', { ports: [{ name: 'points' }], knobs: knobs({ params: Object.fromEntries(live.map((k) => [k, d[k]])) }) });
    g.put('letters', 3, 1.8, 'text', { params: { text: word('say'), font: word('font'), size: +word('letters') || 2.6, weight: 500, leading: 1.2, colour: word('ink'), side: word('side'), align: 'center', shiftY: { 'above its box': -0.35, 'below its box': 0.35, 'in its corner': 0.35 }[word('side')] || 0, shiftX: word('side') === 'in its corner' ? 0.4 : 0 } });
    g.wire(['in', 'points'], 'letters', 'data');
    g.put('ink', 3, 0.4, 'colour', { params: { colour: word('ink') } });
    g.put('over', 5, 0.8, 'blend');
    if (boxes !== 'off') {
      g.put('shape', 0, 2.6, 'shape', { params: { shape: 'box', width: 20, height: 20 } }); g.knob('round', 'shape');
      g.put('style', 1, 2.6, 'curvestyle', { params: boxes === 'line' ? { fill: 'off', line: 'colour', linecolour: word('colour') } : { fill: 'colour', fillcolour: word('colour'), line: 'off' } }); g.wire(['shape', 'curves'], 'style', 'curves'); if (boxes === 'line') g.knob('line', 'style', 'width');
      g.put('boxes', 2, 0.6, 'curveduplicate', { params: { pattern: 'points', way: 'their size', change: 'per copy' } }); g.wire('style', 'boxes', 'curves'); g.wire(['in', 'points'], 'boxes', 'points');
      g.put('draw', 3, -0.8, 'rasterize'); g.wire('boxes', 'draw', 'curves'); g.wire('draw', 'over', 'a');
    }
    g.wire('ink', 'over', 'b'); g.wire('letters', 'over', 'mask');
    g.put('out', 6, 0.8, 'subout', { ports: [{ name: 'out' }] }); g.wire('over', 'out', 'out');
    return { nodes: g.nodes, wires: g.wires };
  });
};

export const RECIPE_NODES = { floorshadow: FLOORSHADOW, viewportlook: VIEWPORTLOOK, weathering: WEATHERING, studiolook: STUDIOLOOK, goop: GOOP, volumetrail: VOLUMETRAIL, grow: GROW, letterwalk: LETTERWALK, audiohub: AUDIOHUB, barchart: BARCHART, linechart: LINECHART, ringchart: RINGCHART, litpoints: LITPOINTS, sandplate: SANDPLATE, hair: HAIR, hangingletters: HANGINGLETTERS, cloth: CLOTH, balloon: BALLOON, trackedlabels: TRACKEDLABELS, shapecloner: SHAPECLONER, livingpaint: LIVINGPAINT, lens: LENS, dropshadow: DROPSHADOW, swatchgraph: SWATCHGRAPH, ballmaze: BALLMAZE, fallingboxes: FALLINGBOXES, edgedamage: EDGEDAMAGE, plexusweb: PLEXUS, rainglass: RAINGLASS, hologram: HOLOGRAM, pond: POND };
// type -> (params) => the graph inside (insideOf in subnet.js)
export const MADE = { floorshadow: floorShadow, viewportlook: viewportLook, weathering, studiolook: studioLook, goop: goopLook, volumetrail: volumeTrail, grow: growInside, letterwalk: letterWalk, audiohub: audioHub, barchart: barChart, linechart: lineChart, ringchart: ringChart, fluidsurface: fluidInside, litpoints: litPoints, sandplate: sandPlate, hair, hangingletters: hangingLetters, cloth, balloon, trackedlabels: trackedLabels, shapecloner: shapeCloner, livingpaint: livingPaint, lens, dropshadow: dropShadow, swatchgraph: swatchGraph, ballmaze: ballMaze, fallingboxes: fallingBoxes, edgedamage: edgeDamage, plexusweb: plexus, rainglass: rainGlass, hologram, pond };
