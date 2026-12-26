// bbops live studio — type in motion, each with a panel for a client (the round after Spacetype, 24 Dec 2026).
// The list of all examples is made in ../examples.js.
//
// Eight works of moving type, made of simple nodes and no code. Each publishes a few of its settings on the Input of the
// graph (the arrow beside a parameter), so the Player shows them as a small panel over the picture: the words, a colour
// or two, a speed, and the one number that changes the character of the piece. A look or two at the bottom of the panel.

import { describe } from '../../runtime/src/graph/nodes.js';
import { levelOf, promote, setShown, savePanelPreset } from '../../runtime/src/graph/edit.js';
import { wiresOf } from '../recipes.js';

const LIME = [0.867, 1, 0.459], INK = [0.0314, 0.0353, 0.0431], BLUE = [0.231, 0.357, 1], CORAL = [1, 0.361, 0.2];
const ANYBODY = 'Anybody, system-ui, sans-serif';
let library;

// A graph from a chain: nodes { id: [type, params] } laid out from left to right in the order given, wires as the recipes
// write them ('a.out>b.points', with [lo,hi] for the range of a wire into a parameter), an Output "o" at the end.
// panel: [[node, param, { label, tab, range }]] in the order of the panel (range: where the slider goes, for a number); looks: [[name, { published name: value }]].
// A Points Begin is paired with the Points End of its block: block names the id of that End.
function work({ ground, nodes, wires, panel, looks = [], block }) {
  library ||= describe();
  const g = { format: 2, detail: 'fine', ground, nodes: {}, wires: wiresOf(wires) };
  Object.entries(nodes).forEach(([id, [type, params]], k) => { g.nodes[id] = { type, x: 260 + k * 230, y: 40 + (k % 2) * 60, params: params || {} }; });
  if (block) for (const [b, e] of Object.entries(block)) g.nodes[b].block = e;
  g.nodes.o = { type: 'output', x: 260 + Object.keys(nodes).length * 230, y: 40, params: {} };
  const at = levelOf(g, [], library);
  const names = [];
  for (const [id, k, shown] of panel) {
    const before = new Set(names);
    promote(at, id, k);
    const inn = Object.values(g.nodes).find((n) => n.type === 'subin');
    const name = [...(inn.knobs || []).map((x) => x.name), ...(inn.refs || []).map((x) => x.name)].find((x) => !before.has(x));
    names.push(name);
    const { range, ...rest } = shown || {};
    if (shown) setShown(at, name, rest);
    const knob = range && (inn.knobs || []).find((x) => x.name === name);
    if (knob) knob.soft = range; // (the slider of the panel goes from range[0] to range[1])
  }
  Object.values(g.nodes).find((n) => n.type === 'subin').order = names; // (the order of the panel: as listed)
  savePanelPreset(at, 'As it came');
  const inn = Object.values(g.nodes).find((n) => n.type === 'subin');
  for (const [name, set] of looks) inn.presets.push({ name, params: { ...inn.presets[0].params, ...set } });
  return g;
}

export const EXAMPLES = {
  typedrum: {
    title: 'Type drum: a band of words that turns in space',
    short: 'Type drum', added: '2026-12-24',
    ledger: { technique: 'type on a turning drum', ground: 'blue', composition: 'drum', motion: 'spin', input: 'panel' },
    // A Point Pattern on "cylinder" lays a grid of points round a drum, the Render Sheet lays the picture of the Text over
    // it, and an Oscillator on "ramp" turns the drum through a Transform. What the panel shows: the words, their colour,
    // how fast it turns and how far the Camera looks down on it.
    graph: work({
      ground: '#3b5bff',
      nodes: {
        t: ['text', { text: 'ROUND AND ROUND AND ', font: ANYBODY, fit: 'width', width: 100, weight: 900 }],
        d: ['pattern', { pattern: 'cylinder', columns: 181, rows: 12, width: 92, height: 19, size: 3, colour: LIME }],
        l: ['lfo', { shape: 'ramp', speed: 0.06 }], x: ['transform'],
        v: ['cameraview', { tilt: 16 }], r: ['rendersheet', { grid: 'fine' }],
      },
      wires: 't.out>r.picture d.out>x.source l.out>x.p:spin[-180,180] x.out>r.points v.out>r.camera r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['d', 'colour', { tab: 'Type' }], ['d', 'height', { label: 'band', tab: 'Type', range: [8, 40] }],
        ['l', 'speed', { label: 'spin', tab: 'Motion', range: [0, 0.3] }], ['v', 'tilt', { tab: 'Motion' }]],
      looks: [['Ink', { text: 'THE OTHER SIDE OF ', colour: INK, tilt: 30 }], ['Coral, slow', { colour: CORAL, speed: 0.025, height: 30 }]],
    }),
    tips: [
      { at: 'd', text: 'A Point Pattern on "cylinder": the points of a drum. Height is how wide the band of words is.' },
      { at: 'r', text: 'The Render Sheet lays the picture of the Text over the points, front and back.' },
      { at: 'n1', text: 'What the client sees: the arrow beside a parameter puts it on this Input, and so on the panel of the Player.' },
    ],
  },

  typecoil: {
    title: 'Type coil: a ribbon of words that winds up in space',
    short: 'Type coil', added: '2026-12-24',
    ledger: { technique: 'type on a winding ribbon', ground: 'lavender', composition: 'coil', motion: 'spin', input: 'panel' },
    // The same drum wound several times ("wind"): a ribbon that climbs, with the front of the words in one colour and the
    // back of the ribbon in another.
    graph: work({
      ground: '#ece2eb',
      nodes: {
        t: ['text', { text: 'UP AND ROUND AND UP AND ROUND AND UP AND ROUND AND UP AND ROUND AND ', font: ANYBODY, fit: 'width', width: 100, weight: 900 }],
        d: ['pattern', { pattern: 'cylinder', columns: 361, rows: 8, wind: 3, width: 80, height: 62, size: 3, colour: INK }],
        l: ['lfo', { shape: 'ramp', speed: 0.05 }], x: ['transform'],
        v: ['cameraview', { tilt: 12 }], r: ['rendersheet', { grid: 'fine', back: 'plain', backcolour: CORAL }],
      },
      wires: 't.out>r.picture d.out>x.source l.out>x.p:spin[-180,180] x.out>r.points v.out>r.camera r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['d', 'colour', { label: 'front', tab: 'Type' }], ['r', 'backcolour', { label: 'back', tab: 'Type' }],
        ['d', 'wind', { label: 'turns of the ribbon', tab: 'Shape' }], ['l', 'speed', { label: 'spin', tab: 'Motion' }]],
      looks: [['Blue and lime', { colour: BLUE, backcolour: LIME }], ['Tall', { wind: 5 }]],
    }),
    tips: [
      { at: 'd', text: '"wind" is how many times the ribbon goes round: 1 is a drum, more climbs.' },
      { at: 'r', text: 'Back "plain" gives the back of the ribbon one colour of its own.' },
    ],
  },

  typebands: {
    title: 'Type bands: lines of words that swell one after another',
    short: 'Type bands', added: '2026-12-24',
    ledger: { technique: 'variable width in travelling bands', ground: 'blue', composition: 'stacked bands', motion: 'swell', input: 'panel' },
    // Every letter gets the seconds since its turn (a Stagger "in a direction", top to bottom), an Oscillator makes a wave
    // of that, and the Render Type gives each letter the width of its place in the wave.
    graph: work({
      ground: '#3b5bff',
      nodes: {
        t: ['text', { text: 'WAVE AFTER WAVE\nWAVE AFTER WAVE\nWAVE AFTER WAVE\nWAVE AFTER WAVE\nWAVE AFTER WAVE', file: 'fonts/Anybody-Variable.ttf', fit: 'box', width: 80, height: 88, weight: 900, stretch: 'normal', leading: 0.8, colour: LIME }],
        s: ['stagger', { order: 'in a direction', direction: 70, gives: 'seconds', name: 'sec', length: 2, overlap: 0.2 }],
        a: ['lfo', { on: 'name', name: 'sec', to: 'name', toname: 'wave', shape: 'sine', speed: 0.35, min: 0, max: 1 }],
        r: ['rendertype', { vary: 'width', name: 'wave', width0: 'condensed', width1: 'extra expanded', line: 'keeps its length', pivot: 'baseline' }],
      },
      wires: 't.points>s.points s.out>a.time a.out>r.points r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['t', 'colour', { tab: 'Type' }], ['r', 'width0', { label: 'narrowest', tab: 'Type' }], ['r', 'width1', { label: 'widest', tab: 'Type' }],
        ['a', 'speed', { label: 'waves per second', tab: 'Motion' }], ['s', 'direction', { label: 'the way it runs', tab: 'Motion' }], ['a', 'shape', { label: 'wave', tab: 'Motion' }]],
      looks: [['Square', { shape: 'square', speed: 0.25 }], ['Ink', { colour: INK, direction: 0 }]],
    }),
    tips: [
      { at: 's', text: 'The Stagger gives every letter its own moment, from top to bottom ("direction").' },
      { at: 'r', text: 'Vary "width": the wave picks the width of every letter, from narrowest to widest.' },
    ],
  },

  typefield: {
    title: 'Type field: a wall of words in a slow current',
    short: 'Type field', added: '2026-12-24',
    ledger: { technique: 'letters in a noise current', ground: 'lime', composition: 'field', motion: 'drift', input: 'panel' },
    // A Point Noise moves every letter where the noise pushes it, read at its home so the wall keeps its shape: a field of
    // type in a current.
    graph: work({
      ground: '#ddff75',
      nodes: {
        t: ['text', { text: 'CURRENT CURRENT CURRENT\nCURRENT CURRENT CURRENT\nCURRENT CURRENT CURRENT\nCURRENT CURRENT CURRENT\nCURRENT CURRENT CURRENT\nCURRENT CURRENT CURRENT', font: ANYBODY, fit: 'box', width: 96, height: 96, weight: 800, leading: 0.9, colour: INK }],
        n: ['pointnoise', { type: 'noise', write: 'place', along: 'flat', readat: 'home', amount: 70, scale: 360, speed: 0.25 }],
        r: ['rendertype', { grid: 'fine' }],
      },
      wires: 't.points>n.points n.out>r.points r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['t', 'colour', { tab: 'Type' }],
        ['n', 'amount', { label: 'how far', tab: 'Current' }], ['n', 'scale', { label: 'size of the current', tab: 'Current' }], ['n', 'speed', { tab: 'Current' }], ['n', 'type', { label: 'kind', tab: 'Current' }]],
      looks: [['Storm', { amount: 160, scale: 180, speed: 0.8, type: 'turbulent' }], ['Still', { amount: 25, speed: 0.08 }]],
    }),
    tips: [
      { at: 'n', text: 'Point Noise on "place": every letter moves where the noise pushes. Read at "home", so the wall stays a wall.' },
    ],
  },

  typecascade: {
    title: 'Type cascade: letters that drop in one after another',
    short: 'Type cascade', added: '2026-12-24',
    ledger: { technique: 'staggered drop-in of letters', ground: 'coral', composition: 'headline', motion: 'cascade', input: 'panel' },
    // A Stagger gives every letter a number from 0 to 1, one after another, back and again; a Point Style reads it and
    // keeps the letter above its place and see-through until its turn.
    graph: work({
      ground: '#ff5c33',
      nodes: {
        t: ['text', { text: 'ONE BY ONE\nTHEY FALL\nINTO PLACE', font: ANYBODY, fit: 'box', width: 90, height: 80, weight: 900, leading: 0.85, colour: INK }],
        s: ['stagger', { length: 2.4, overlap: 0.75, then: 'back and again', rest: 1.6, ease: 'bounce' }],
        p: ['pointstyle', { by: 'name', name: 't', low: 1, high: 0, movey: -140, opacity: 0, turn: -20 }],
        r: ['rendertype', { grid: 'fine' }],
      },
      wires: 't.points>s.points s.out>p.points p.out>r.points r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['t', 'colour', { tab: 'Type' }],
        ['s', 'length', { label: 'seconds for all', tab: 'Motion' }], ['s', 'overlap', { tab: 'Motion' }], ['s', 'ease', { label: 'landing', tab: 'Motion' }], ['s', 'order', { tab: 'Motion' }],
        ['p', 'movey', { label: 'drop from', tab: 'Motion' }]],
      looks: [['Soft', { ease: 'smooth', overlap: 0.9 }], ['From the middle', { order: 'centre', ease: 'overshoot', movey: 140 }]],
    }),
    tips: [
      { at: 's', text: 'The Stagger: who goes first ("order"), how long all of them take, and how they land ("ease").' },
      { at: 'p', text: 'Low 1, high 0: at 0 a letter is up, see-through and turned; at 1 it is at home.' },
    ],
  },

  typefall: {
    title: 'Type fall: words that drop to the floor and can be thrown',
    short: 'Type fall', added: '2026-12-24',
    ledger: { technique: 'letters under gravity on a floor', ground: 'paper', composition: 'pile', motion: 'fall', input: 'drag' },
    // Every letter a point in a block: gravity pulls, the edges of the canvas are walls, a Point Relax keeps the letters
    // from going through each other and a Point Grab lets the mouse throw them.
    graph: work({
      ground: '#f2efe8',
      nodes: {
        t: ['text', { text: 'TUMBLE', font: ANYBODY, size: 34, weight: 900, y: 25, colour: INK }],
        b: ['pointsbegin', { number: 'as source', life: 0, stagger: 0 }],
        f: ['pointforce', { y: 900 }],
        g: ['pointgrab', { radius: 40, lag: 0.04 }],
        x: ['pointrelax', { apart: 'size', distance: 100, rounds: '4', bounce: 0.2 }],
        c: ['pointcollide', { edges: 'all', bounce: 0.35, slide: 0.8 }],
        e: ['pointsend', { drag: 0.3, fade: 0, substeps: 4 }],
        r: ['rendertype', { grid: 'fine' }],
      },
      block: { b: 'e' },
      wires: 't.points>b.source b.out>f.points f.out>g.points g.out>x.points x.out>c.points c.out>e.points e.out>r.points r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['t', 'colour', { tab: 'Type' }], ['t', 'size', { tab: 'Type' }],
        ['f', 'y', { label: 'gravity', tab: 'Physics', range: [0, 2400] }], ['c', 'bounce', { tab: 'Physics' }]],
      looks: [['Moon', { y: 150, bounce: 0.7 }], ['Heavy', { y: 2000, bounce: 0.05, size: 44 }]],
    }),
    tips: [
      { at: 'f', text: 'Gravity: y is how hard the letters are pulled down.' },
      { at: 'g', text: 'Grab a letter with the mouse and throw it.' },
      { at: 'x', text: 'The Point Relax keeps the letters apart, so they pile up instead of falling through each other.' },
    ],
  },

  loosewords: {
    title: 'Loose words: they rest, wake when touched, can be thrown and fall into order',
    short: 'Loose words', added: '2026-12-26',
    ledger: { technique: 'words with weight: heat, grab and order', ground: 'lime', composition: 'scatter', motion: 'drift and rest', input: 'drag' },
    // How the cards of the graph home feel, on a handful of words. The heat is an Envelope on the seconds since the last
    // click: warm, a stream pushes and the drag is light; cold, the stream is off and the drag heavy, so the words come
    // to a real rest. "In order" in the Menu gives every word a place in a grid and turns the stream and the room
    // between the words off, so the order takes over. A Point Grab throws a word (glide), and the Render Type gives
    // every word a life that is only drawn: breathe, lean, give and lift.
    graph: work({
      ground: '#ddff75',
      nodes: {
        t: ['text', { text: 'touch these words and they wake up throw one across the page or put them all in order', font: ANYBODY, size: 5.5, weight: 900, per: 'word', colour: INK }],
        b: ['pointsbegin', { number: 'as source', life: 0, stagger: 0 }],
        me: ['menu', { items: 'Loose\nIn order', x: 50, y: 92, size: 3.2, look: 'buttons', colour: INK, font: ANYBODY, weight: 600 }],
        m: ['pointer'], a: ['math', { op: 'expression', expr: 'min(a, b)' }],
        h: ['envelope', { attack: 0, hold: 0.4, release: 2.4, curve: 'exp' }],
        s: ['math', { op: 'expression', expr: 'a * (1.0 - b)' }],
        f: ['pointforce', { y: 0, noise: 'curl', push: 0, nscale: 420 }], p: ['pointforce', { y: 0, strength: 3, most: 3000 }],
        g: ['pattern', { pattern: 'grid', columns: 6, rows: 3, width: 130, height: 52, y: 46 }],
        k: ['pointtarget', { to: 'points', how: 'spring', stiffness: 120, damping: 22 }],
        x: ['pointrelax', { apart: 'distance', distance: 130, strength: 0.4, bounce: 0 }],
        gb: ['pointgrab', { radius: 40, lag: 0.03, glide: 1.2 }],
        e: ['pointsend', { drag: 1, fade: 0 }],
        r: ['rendertype', { grid: 'fine', breathe: 4, lean: 7, give: 0.08, lift: 0.08 }],
      },
      block: { b: 'e' },
      wires: 't.points>b.source b.out>f.points f.out>p.points p.out>k.points k.out>x.points x.out>gb.points gb.out>e.points e.out>r.points r.out>o.source '
        + 'm.motion>p.force me.click>a.a m.click>a.b a.out>h.age h.out>s.a me.chosen>s.b s.out>f.p:push[0,240] h.out>e.p:drag[18,1] '
        + 'g.out>k.target me.chosen>k.mask me.chosen>x.p:strength[0.4,0]',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['t', 'colour', { tab: 'Type' }],
        ['h', 'release', { label: 'awake for', tab: 'Feel', range: [0.5, 8] }], ['gb', 'glide', { tab: 'Feel', range: [0, 3] }], ['r', 'breathe', { tab: 'Feel', range: [0, 16] }]],
      looks: [['Restless', { release: 7, breathe: 10 }], ['Heavy', { release: 0.8, glide: 0.3, breathe: 1 }]],
    }),
    tips: [
      { at: 'h', text: 'The heat: a click warms it to 1, and over "release" it cools to 0 again.' },
      { at: 'e', text: 'Cold, the drag is 18 and everything comes to rest; warm, it is 1 and the words drift.' },
      { at: 'k', text: '"In order": its mask is the choice of the Menu, which also turns the stream and the Point Relax off.' },
      { at: 'gb', text: 'Grab a word and throw it: "glide" is how long it flies on before the drag stops it.' },
      { at: 'r', text: 'Life that is only drawn: every word breathes, leans to the mouse, gives as it moves and lifts under it.' },
    ],
  },

  swatches: {
    title: 'Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row',
    short: 'Swatches', added: '2026-12-26',
    ledger: { technique: 'cards with weight: heat, grab, glide and order', ground: 'blue', composition: 'scatter of cards', motion: 'throw and rest', input: 'drag' },
    // A Table of colours, one card a row (its band is the colour), on six points in a block. Warm after a click, a slow
    // stream drifts them; cold, the drag of the Points End is 18 and they come to a real rest. A Point Grab throws a card
    // with the speed it had ("glide"), and the Point Relax lets it push the others aside. "In a row" in the Menu gives
    // every card its place in one strip and turns the stream and the room between the cards off, so the order takes over.
    graph: work({
      ground: '#3b5bff',
      nodes: {
        d: ['table', { rows: 'label; hex\nLime; #DDFF75\nOrange; #FF5C33\nBlue; #3B5BFF\nLavender; #ECE2EB\nLilac; #C7A8DB\nInk; #08090B' }],
        t: ['text', { text: '{label}\n{hex}', font: ANYBODY, size: 3.2, weight: 700, colour: INK, card: 'on', cardwidth: 7, band: 'hex', shadow: 0.35 }],
        sp: ['pattern', { pattern: 'random', count: 6, width: 120, height: 50, y: 48, size: 9, seed: 3 }],
        b: ['pointsbegin', { number: 'as source', life: 0, stagger: 0 }],
        me: ['menu', { items: 'Loose\nIn a row', x: 50, y: 92, size: 3, look: 'buttons', colour: LIME, font: ANYBODY, weight: 600 }],
        m: ['pointer'], a: ['math', { op: 'expression', expr: 'min(a, b)' }],
        h: ['envelope', { attack: 0, hold: 0.4, release: 2.4, curve: 'exp' }],
        s: ['math', { op: 'expression', expr: 'a * (1.0 - b)' }],
        f: ['pointforce', { y: 0, noise: 'curl', push: 0, nscale: 420 }], p: ['pointforce', { y: 0, strength: 3, most: 3000 }],
        g: ['pattern', { pattern: 'grid', columns: 6, rows: 1, width: 140, height: 10, y: 50 }],
        k: ['pointtarget', { to: 'points', how: 'spring', stiffness: 120, damping: 22 }],
        x: ['pointrelax', { apart: 'distance', distance: 240, strength: 0.4, bounce: 0 }],
        pc: ['pointcollide', { edges: 'all', margin: 60, bounce: 0.3 }],
        gb: ['pointgrab', { radius: 70, lag: 0.03, glide: 1.4 }],
        e: ['pointsend', { drag: 1, fade: 0 }],
        r: ['rendertype', { grid: 'fine', scale: 1.5, band: 7, breathe: 5, lean: 8, give: 0.1, lift: 0.08 }],
      },
      block: { b: 'e' },
      wires: 'd.points>t.data sp.out>b.source t.points>r.type b.out>f.points f.out>p.points p.out>k.points k.out>x.points x.out>pc.points pc.out>gb.points gb.out>e.points e.out>r.points r.out>o.source '
        + 'm.motion>p.force me.click>a.a m.click>a.b a.out>h.age h.out>s.a me.chosen>s.b s.out>f.p:push[0,160] h.out>e.p:drag[18,1] '
        + 'g.out>k.target me.chosen>k.mask me.chosen>x.p:strength[0.4,0]',
      panel: [['d', 'rows', { label: 'colours', tab: 'Cards' }], ['t', 'fill', { label: 'card', tab: 'Cards' }],
        ['h', 'release', { label: 'awake for', tab: 'Feel', range: [0.5, 8] }], ['gb', 'glide', { tab: 'Feel', range: [0, 3] }], ['r', 'give', { tab: 'Feel', range: [0, 0.3] }]],
      looks: [['Slippery', { glide: 3, release: 5 }], ['Heavy', { release: 0.8, glide: 0.3, give: 0.02 }]],
    }),
    tips: [
      { at: 'd', text: 'One card for every row: the first line of the Text is its title, and the column "hex" is the colour of its band.' },
      { at: 'h', text: 'The heat: a click warms it to 1, and over "release" it cools to 0 again.' },
      { at: 'e', text: 'Cold, the drag is 18 and the cards lie still; warm, it is 1 and they drift.' },
      { at: 'gb', text: 'Grab a card and throw it: "glide" is how long it slides on before the drag stops it.' },
      { at: 'k', text: '"In a row": its mask is the choice of the Menu, which also turns the stream and the Point Relax off.' },
    ],
  },

  typerays: {
    title: 'Type rays: words that stream out from the middle',
    short: 'Type rays', added: '2026-12-24',
    ledger: { technique: 'type along radial lines', ground: 'coral', composition: 'rays', motion: 'stream out', input: 'panel' },
    // One straight line, copied round a ring by a Curve Duplicate so that every copy points out from the middle; the Text
    // on Curve sets the words along every ray and lets them run outwards.
    graph: work({
      ground: '#ff5c33',
      nodes: {
        s: ['shape', { shape: 'line', width: 46, turn: 90 }],
        k: ['curveduplicate', { pattern: 'ring', count: 12, radius: 40 }],
        t: ['text', { text: 'OUTWARD', font: ANYBODY, size: 6, weight: 900, colour: INK }],
        c: ['textoncurve', { repeat: 'again', fit: 'spread', gap: 1.2, speed: 6, lift: 0 }],
        r: ['rendertype', { grid: 'fine' }],
      },
      wires: 's.curves>k.curves t.points>c.points k.out>c.curves c.out>r.points r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['t', 'colour', { tab: 'Type' }], ['t', 'size', { tab: 'Type' }],
        ['k', 'count', { label: 'rays', tab: 'Rays' }], ['c', 'speed', { label: 'speed outwards', tab: 'Rays' }]],
      looks: [['Many', { count: 24, size: 4 }], ['Inwards', { speed: -6, colour: LIME }]],
    }),
    tips: [
      { at: 'k', text: 'The Curve Duplicate copies one line round a ring; turned by 90 degrees, every copy points outwards.' },
      { at: 'c', text: 'Text on Curve sets the words along every ray; speed lets them run.' },
    ],
  },

  typeburst: {
    title: 'Type burst: a word that bursts open on the beat and springs back',
    short: 'Type burst', added: '2026-12-24',
    ledger: { technique: 'radial burst of letters on a beat', ground: 'lime', composition: 'centre word', motion: 'burst and return', input: 'panel' },
    // A Point Force pushes every letter away from the middle (a negative "pull") whenever the Oscillator is high, and a
    // Point Target on a spring brings the letters home in between.
    graph: work({
      ground: '#ddff75',
      nodes: {
        t: ['text', { text: 'BURST\nOPEN', font: ANYBODY, size: 26, leading: 0.85, weight: 900, stretch: 'expanded', colour: INK }],
        b: ['pointsbegin', { number: 'as source', life: 0, stagger: 0 }],
        l: ['lfo', { shape: 'square', speed: 0.5, width: 0.15 }],
        f: ['pointforce', { y: 0, pull: -4000, px: 50, py: 50 }],
        g: ['pointtarget', { stiffness: 16, damping: 3.5 }],
        e: ['pointsend', { drag: 0.5 }],
        r: ['rendertype', { grid: 'fine' }],
      },
      block: { b: 'e' },
      wires: 't.points>b.source b.out>f.points l.out>f.mask f.out>g.points g.out>e.points e.out>r.points r.out>o.source',
      panel: [['t', 'text', { label: 'words', tab: 'Type' }], ['t', 'colour', { tab: 'Type' }],
        ['l', 'speed', { label: 'bursts per second', tab: 'Burst' }], ['f', 'pull', { label: 'force', tab: 'Burst', range: [-4000, 0] }],
        ['g', 'stiffness', { label: 'spring', tab: 'Return' }], ['g', 'damping', { tab: 'Return' }]],
      looks: [['Wobbly', { damping: 1.2, stiffness: 10 }], ['Fast', { speed: 1, damping: 8 }]],
    }),
    tips: [
      { at: 'f', text: 'A negative pull pushes the letters away from the middle; the Oscillator is its mask, so it pushes in short beats.' },
      { at: 'g', text: 'The spring brings every letter home: low damping overshoots.' },
    ],
  },
};
