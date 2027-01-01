// bbops live — the node library, part "generate". runtime/src/graph/nodes.js puts the parts together.

import { SHAPES, EDGES, shapeDistance, boxDistance, HOUSE, imagePixelAt, FILM_PLACE, filmPixelAt, SPOT, TURN, upTo, MORE, noiseAt, noiseSize, PER_TIME, NO_EVENT } from '../nodekit.js';
import { shapeCurves } from '../../curves/nodes.js';
import { inBlock } from '../layout.js';
import { SAYS } from '../holes.js';
import { stripes } from '../linepattern.js';
import { CORNERS } from '../shapes.js';
import { TILE_TYPES, LAYOUTS, TILE_PARAMS, TILE_OUT, isOldWall } from '../tiles.js';
import { unitPct, sized } from '../box.js';
import { countPieces } from '../letters.js';
import { STRETCH } from '../textfit.js';
import { tileAt, cellAt, cellMore } from '../nodes.js'; // (used inside functions only: nodes.js is not done when this file loads)

// An Oscillator that wanders is a Wander (fronts.js).
const WANDER = { shape: ['wander'] };

export const GENERATE = {
  shape: {
    version: 2, // 1: every edge was 1 CSS pixel wide, 2 or 3 pixels of a sharp screen (migrate() gives it "edges: soft")
    // gizmo.round: the dot inside a corner that rounds it (studio/gizmo.js): "round" is a part of the smaller half
    group: 'Generate', title: 'Shape', also: ['Polygon', 'Star', 'Cross', 'Gear', 'Triangle', 'Hexagon'], gizmo: { kind: 'box', round: { param: 'round', part: true, when: { shape: ['box'] } } },
    help: 'A circle, box, ring, line, polygon, star, cross or gear on the canvas. "out" is the shape itself (1 inside), "distance" is how far every place is from its edge, in pixels, negative inside, "curves" is the same shape as a line, for the Curves nodes. ' +
      'Place and size are parts of the canvas, so it keeps its proportions on every screen.',
    in: [{ name: 'pos', type: 'vector', help: 'where the middle is, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y' }],
    params: {
      shape: { tab: 'Shape', v: 'circle', choice: [...Object.keys(SHAPES), ...Object.keys(CORNERS)], help: 'which shape. "polygon", "star" and "gear" have as many corners, points or teeth as "points" says' },
      points: { when: { shape: ['polygon', 'star', 'gear'] }, port: true, tab: 'Shape', v: 6, min: 3, max: 64, soft: [3, 24], step: 1, help: 'how many corners, points or teeth: 3 is a triangle, 6 a hexagon' },
      depth: { when: { shape: ['star', 'cross', 'gear'] }, port: true, tab: 'Shape', v: 0.5, min: 0, max: 1, help: 'how deep it is cut in: high gives a thin star, thin arms or long teeth' },
      hole: { when: { shape: ['gear'] }, port: true, tab: 'Shape', v: 0.4, min: 0, max: 0.95, help: 'how large the hole in the middle of a gear is' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 40, min: 0, max: 200, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 40, min: 0, max: 200, help: 'in % of the canvas height' },
      turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'degrees' },
      ...inBlock(),
      fit: { placed: true, v: 'size', choice: ['size', 'fill'], fixed: true, tab: 'Place', help: '"size" uses width and height, in % of the height of the mask. "fill" is as large as the mask, a panel behind what stands in it' },
      round: { show: { shape: ['box', 'polygon', 'star', 'cross'] }, tab: 'Shape', v: 0, min: 0, max: 1, help: 'rounds the corners' },
      line: { show: { shape: ['ring', 'line'] }, tab: 'Shape', v: 12, min: 0.5, max: 200, help: 'thickness of a ring or line, in pixels' },
      edge: { tab: 'Shape', v: 1, min: 0.5, max: 200, help: 'softness of the edge, in pixels: 1 is as sharp as the screen, also after a Transform that makes it larger' },
      edges: EDGES,
    },
    types: { out: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' }, curves: 'curves' },
    out: {
      // A ring and a line are drawn as a box filter, with an edge never sharper than a pixel of the picture (also on a canvas
      // shown smaller than its format): thinner than a pixel they get fainter instead of breaking up. (Filled shapes as before.)
      out: (c) => {
        if (c.choice('edges') !== 'soft') {
          c.lib('pixeledge');
          const w = `pixelEdge(d) + max(${c.u('edge')} - 1.0, 0.0)`;
          if (!['ring', 'line'].includes(c.choice('shape'))) return `  let d: f32 = ${shapeDistance(c)}(p);\n  return vec4f(clamp(0.5 - d / ${w}, 0.0, 1.0));`;
          c.lib('cover');
          return `  let d: f32 = ${shapeDistance(c)}(p);\n  return vec4f(lineCover(d, max(${c.u('line')}, 0.0) * 0.5, ${w}));`;
        }
        if (!['ring', 'line'].includes(c.choice('shape'))) return `  return vec4f(1.0 - smoothstep(-0.5, 0.5, ${shapeDistance(c)}(p) / max(${c.u('edge')}, 0.5)));`;
        c.lib('cover');
        return `  return vec4f(lineCover(${shapeDistance(c)}(p), max(${c.u('line')}, 0.0) * 0.5, max(max(${c.u('edge')}, 0.5), U.cell * pixelCells())));`;
      },
      distance: (c) => `  return vec4f(${shapeDistance(c)}(p));`,
      curves: () => '  return vec4f(0.0);', // never asked for by a kernel: see ../curves/nodes.js
    },
    curves: { curves: shapeCurves },
    uses: ['a button or a dot in a layout', 'a mask that keeps smoke inside a form'],
  },
  box: {
    version: 2, // 1: its edge was 1 CSS pixel wide (migrate() gives it "edges: soft")
    // gizmo.round: the dot inside a corner that rounds it (studio/gizmo.js): "corners" is in pixels of the canvas
    group: 'Generate', title: 'Box', also: ['Panel', 'Card', 'Button', 'Rectangle', 'Frame', 'Border', 'Background'], gizmo: { kind: 'box', round: { param: 'corners' } },
    help: 'A filled rectangle with a line around it and round corners: a panel, a card or a button behind a text. In a block of a Layout it fills that block. ' +
      'It can follow a box of the style of the project, so all your panels change together. "out" is the picture (blend it over what lies behind), "mask" is 1 inside and "distance" is how far every place is from its edge, in pixels, negative inside.',
    params: {
      fill: { tab: 'Look', v: [0.098, 0.11, 0.129], help: 'its colour' },
      solid: { tab: 'Look', v: 1, min: 0, max: 1, help: 'how much of that colour there is: 0 leaves only the line' },
      line: { tab: 'Look', v: [0.169, 0.184, 0.216], help: 'the colour of the line around it' },
      thick: { tab: 'Look', v: 1, min: 0, max: 100, soft: [0, 12], help: 'how thick that line is, in pixels, inside the edge. 0 is no line' },
      corners: { tab: 'Look', v: 12, min: 0, max: 1000, soft: [0, 60], help: 'how round the corners are, in pixels' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      width: { tab: 'Place', v: 60, min: 0, max: 200, help: 'in % of the canvas height' },
      height: { tab: 'Place', v: 40, min: 0, max: 200, help: 'in % of the canvas height' },
      ...inBlock(),
      fit: { placed: true, v: 'fill', choice: ['fill', 'size'], fixed: true, tab: 'Place', help: '"fill" is as large as the block. "size" uses width and height, in % of the height of the block' },
      edges: EDGES,
    },
    types: { out: 'color', mask: { type: 'mono', label: 'mask' }, distance: { type: 'mono', label: 'distance' } },
    out: {
      out: (c) => (c.choice('edges') !== 'soft' ? (c.lib('pixeledge'), `  let d: f32 = ${boxDistance(c)}(p);
  let w: f32 = pixelEdge(d);
  let border: f32 = clamp(0.5 + (d + ${c.u('thick')}) / w, 0.0, 1.0) * min(${c.u('thick')} / w, 1.0);
  return mix(vec4f(${c.u('fill')}, 1.0) * ${c.u('solid')}, vec4f(${c.u('line')}, 1.0), border) * clamp(0.5 - d / w, 0.0, 1.0);`) : `  let d: f32 = ${boxDistance(c)}(p);
  let border: f32 = smoothstep(-0.5, 0.5, d + ${c.u('thick')}) * min(${c.u('thick')}, 1.0);
  return mix(vec4f(${c.u('fill')}, 1.0) * ${c.u('solid')}, vec4f(${c.u('line')}, 1.0), border) * (1.0 - smoothstep(-0.5, 0.5, d));`),
      mask: (c) => (c.choice('edges') !== 'soft' ? (c.lib('pixeledge'), `  let d: f32 = ${boxDistance(c)}(p);\n  return vec4f(clamp(0.5 - d / pixelEdge(d), 0.0, 1.0));`) : `  return vec4f(1.0 - smoothstep(-0.5, 0.5, ${boxDistance(c)}(p)));`),
      distance: (c) => `  return vec4f(${boxDistance(c)}(p));`,
    },
    uses: ['a panel behind a text, or behind every block of a Layout', 'a button in the colours of the project'],
  },
  text: {
    version: 2, // 1: the letters a kernel draws were a picture at one texel per CSS pixel, soft at their edge (migrate() gives it "edges: soft")
    group: 'Generate', title: 'Text', also: ['Label', 'Title', 'Text Field', 'Input', 'Form', 'Type in', 'HTML', 'Headline', 'Responsive text', 'Fit to screen', 'Typography', 'Copy'], gizmo: { kind: 'text' },
    fresh: { font: HOUSE.font, colour: HOUSE.ink }, // ink: a new project has the light ground of the house (ground.js)
    help: 'Real text on the canvas: drawn by the browser, so sharp at every size. "out" is the shape of its letters, to build effects on; "ink" is the same letters in the colour of the text, clear around them. ' +
      'The real letters lie on top of the picture as long as their shape reaches it in place. When every way to the picture goes through a node that moves or smears it (a Blur, a Warp, a Trail), ' +
      'the letters are left to the picture, so the effect is what you see. "letters" overrules that. A graph can hold twelve Text nodes whose letters are drawn, and more that only give points. ' +
      '"points" gives one point in the middle of every letter (or word, or line: see "per"), in reading order, with half the font size as its size and the colour of the text. Every node for points works on them. ' +
      'Beside each point stand "word" and "line" (which one it is in, the first is 0), "place" (0 for the first letter of its line, 1 for the last, counted in letters) and "advance" (its width in pixels): a Point Style or an Adjust node reads them by name. In a block, set "number" of the Points Begin to "as source". ' +
      'A part in a colour of its own: [#ddff75]●[/] (a hex colour, closed by [/]), as the dot behind a name; the words stay the same, only that part has the other colour (on the real letters on the page). ' +
      'A text can have holes: with a number wired into "a", {a} is that number, {a:0.0} has one digit behind the point, {a:mm:ss} is a time and {a: home | smoke | water} picks a word by it. {name} is what the page gives under that name, {name=guest} says guest until then. ' +
      'With the points of a Table (or others that are known before the picture is made) in "data", the text is written once for every one of them, on its place, and the words between { } are filled in: {label}, {value}, or any column by its name. ' +
      '{value:1} has one digit behind the point. When something reads "points", those texts are the lines of this Text instead, one for each row: with "per" on line a Render Type puts them wherever you like.',
    asks: ['data'], asksMaybe: true,
    in: [{ name: 'data', type: 'points', aside: true, help: 'writes the text once for each of these points, with what they hold filled in: those of a Table, a Layout, a Point Pattern or a Curves to Points' },
      ...SAYS.map((name) => ({ name, type: 'value', help: `a number the text writes where it says {${name}}` }))],
    grow: { names: SAYS, min: 1 },
    params: {
      text: { tab: 'Text', v: 'Type', text: true, lines: true, dom: true, help: 'the words; a new line starts a new line' },
      field: { tab: 'Data', v: '', text: true, dom: true, help: 'a name makes this a field that visitors can type in, such as name. What they type then stands here, and a Text with {name} says it too, everywhere; a Page In with that name knows when, and how long it is. Until somebody types it shows its own text. Enter is done, Shift+Enter a new line. In the studio switch on Play (M) first' },
      font: { tab: 'Text', v: 'system-ui, sans-serif', text: true, dom: true, help: 'a font family as in CSS, for example Georgia, serif' },
      file: { tab: 'Text', v: '', text: true, dom: true, file: '.woff2,.woff,.ttf,.otf', help: 'a font of your own: choose a file (WOFF2, WOFF, TTF or OTF) and it travels inside the project, or give its address. "font" is used for what it does not have. Only use a font you may put on the web' },
      fit: { tab: 'Type', v: 'off', choice: ['off', 'width', 'box'], dom: true, help: 'lets the text find its own size, on every screen: "width" makes the longest line as wide as "width" says, "box" makes the text as large as fits in "width" by "height". "off" uses "size"' },
      size: { show: { fit: ['off'] }, tab: 'Type', v: 18, min: 1, max: 80, dom: true, help: 'height of the letters, in % of the canvas height' },
      weight: { tab: 'Type', v: 700, min: 100, max: 900, dom: true, help: '100 is thin, 400 normal, 900 black (when the font has it)' },
      stretch: { tab: 'Type', v: 'normal', choice: Object.keys(STRETCH), dom: true, help: 'how wide the letters are, from 50% to 200% (when the font has it)' },
      tracking: { tab: 'Type', v: 0, min: -0.1, max: 1, dom: true, help: 'space between the letters, in em' },
      leading: { tab: 'Type', v: 1.05, min: 0.6, max: 2.5, dom: true, help: 'height of a line' },
      align: { tab: 'Type', v: 'center', choice: ['left', 'center', 'right'], dom: true, help: 'how the lines stand against each other' },
      per: { tab: 'Points', v: 'letter', choice: ['letter', 'word', 'line'], dom: true, fixed: true, help: 'for "points": one point for every letter, word or line. Spaces get none. Scripts with joined letters, such as Arabic, always go per word' },
      x: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas width' },
      y: { tab: 'Place', v: 50, min: 0, max: 100, dom: true, help: 'in % of the canvas height' },
      width: { tab: 'Place', v: 90, min: 5, max: 100, dom: true, help: 'the widest a line gets, in % of the canvas width' },
      height: { show: { fit: ['box'] }, tab: 'Place', v: 80, min: 5, max: 100, dom: true, help: 'for "box": how high the text may get, in % of the canvas height' },
      ...inBlock({}, true),
      shiftX: { needs: 'data', tab: 'Data', label: 'shift x', v: 0, min: -20, max: 20, soft: [-3, 3], dom: true, help: 'how far each text stands to the right of its point, in times the size of its letters' },
      shiftY: { needs: 'data', tab: 'Data', label: 'shift y', v: 0, min: -20, max: 20, soft: [-3, 3], dom: true, help: 'how far each text stands below its point, in times the size of its letters. Below 0 is above it' },
      side: { needs: 'data', tab: 'Data', label: 'stands', v: 'on the point', choice: ['on the point', 'above its box', 'below its box', 'in its corner'], dom: true, help: 'for points with a size, such as those of a Blob Tracker or a Layout: where the text stands against the box. The last three begin at its left edge' },
      rows: { needs: 'data', tab: 'Data', v: 'all', choice: ['all', 'one'], dom: true, help: 'all: the text once for every point, at its place. one: only for the row that "row" says, at the place of this Text itself' },
      row: { needs: 'data', show: { rows: ['one'] }, tab: 'Data', v: 0, min: 0, max: 4095, soft: [0, 20], dom: true, says: true, help: 'which row: 0 is the first, and after the last one it starts again. Wire a Counter in for the next one at every click' },
      lay: { needs: 'data', tab: 'Data', label: 'points', v: 'as lines', choice: ['as lines', 'on their points'], fixed: true, help: 'for "points" of a Text with data. as lines: the texts are the lines of one text, for a Render Type that puts them on other points. on their points: every letter stands where you see it in its label, so the letters can fly off by themselves' },
      update: { needs: ['data', ...SAYS], tab: 'Data', v: 10, min: 0, max: 60, dom: true, help: 'how many times a second numbers that change are written again: faster than about 10 nobody can read them. 0 is every step. Their places always follow every step' },
      card: { needs: 'data', tab: 'Card', v: 'off', choice: ['off', 'on'], dom: true, fixed: true, help: 'on: every row is a card of its own, with a picture, its text and a link, instead of a line. Its points are then one for every card, so a Render Type carries whole cards over a swarm. The first line of the text is the title' },
      picture: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: '', code: true, line: true, dom: true, help: 'the column that holds the address of the picture of a card, such as pic. Empty: no picture' },
      link: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: '', code: true, line: true, dom: true, help: 'the column that holds where a card goes when it is clicked: an address of this site, or http(s). Empty: no link' },
      band: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: '', code: true, line: true, dom: true, help: 'the column of colours (such as #85C4A8) for the band at the top of a card. Empty: no band' },
      fill: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: [1.0, 1.0, 1.0], dom: true, help: 'the colour of a card' },
      cardwidth: { needs: 'data', show: { card: ['on'] }, tab: 'Card', label: 'card width', v: 8, min: 1, max: 40, soft: [2, 20], dom: true, help: 'how wide a card is, in times the size of its letters' },
      tier: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: '', code: true, line: true, dom: true, late: true, help: 'the column that says how much each card shows: "big" is a card that is wider (see "big width"), "label" is only its first line, with the band as a dot in front of it; any other word, or none, is an ordinary card. Empty: every card the same. Featured work beside the rest, or the many small things of a register beside the few that matter' },
      bigwidth: { needs: 'data', show: { card: ['on'] }, tab: 'Card', label: 'big width', v: 2, min: 1, max: 6, soft: [1, 4], dom: true, late: true, help: 'for "tier": how many times as wide as the others a big card is' },
      edge: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: [0.03, 0.035, 0.045], dom: true, late: true, help: 'the colour of the thin line around a card ("edge width") and of its shadow' },
      edgewidth: { needs: 'data', show: { card: ['on'] }, tab: 'Card', label: 'edge width', v: 0, min: 0, max: 8, soft: [0, 3], dom: true, late: true, help: 'how thick the line around a card is, in pixels. 0: no line. 1 with "edge opacity" at 0.25 is a quiet line that holds a light card apart from a light page' },
      edgeopacity: { needs: 'data', show: { card: ['on'] }, tab: 'Card', label: 'edge opacity', v: 0.25, min: 0, max: 1, dom: true, late: true, help: 'how much of "edge" the line around a card shows: low lets the page through, so it stays a hairline' },
      shadow: { needs: 'data', show: { card: ['on'] }, tab: 'Card', v: 0, min: 0, max: 1, dom: true, late: true, help: 'a shadow under every card, in the colour of "edge": 0 none; low is a hard line just below the card, as a sheet of paper on a table; higher lifts the card off the page, softer and further' },
      cardhtml: { needs: 'data', show: { card: ['on'] }, tab: 'Card', label: 'card html', v: '', code: true, dom: true, late: true, wire: false, port: false, help: 'the HTML of one card, written by you, instead of the card that is built in: <article class="card"><img src="{pic}"><h3>{name}</h3><p>{sentence}</p></article>. {column} writes what the row holds in that column, as text, also in href, src, alt, class and style. One element at the top. No script runs: the same rules as the HTML node. Empty: the card that is built in' },
      cardcss: { needs: 'data', show: { card: ['on'] }, tab: 'Card', label: 'card css', v: '', code: true, dom: true, late: true, wire: false, port: false, help: 'the CSS of "card html". It holds only inside these cards. {column} is what the row holds there (border-color: {band}). A Render Type that carries the cards gives each one data-level ("card", "name" or "dot", by its size on the screen, see "detail") and the numbers of its point as variables (var(--focus), see "numbers" there), so .card[data-level="name"] p { display: none } and opacity: calc(0.4 + 0.6 * var(--focus)) work. Transitions are kept, so a card can come up softly. 1em is the size of the Text' },
      foot: { needs: 'data', tab: 'Data', v: '', text: true, dom: true, help: 'a second text for every point of a Table, where it stands on the axis, such as {label}. It shifts the other way' },
      colour: { tab: 'Look', v: [1.0, 1.0, 1.0], dom: true, help: 'of the text itself' },
      show: { tab: 'Look', v: 1, min: 0, max: 1, dom: true, help: 'how visible the text itself is; at 0 only its shape is left for the graph' },
      letters: { tab: 'Look', v: 'auto', choice: ['auto', 'always', 'never'], dom: true, help: 'the real letters on top: "auto" hides them when an effect changes their shape' },
      n: { v: -1, max: 65536, hidden: true, asked: true }, // how many points there are now, filled in by the runtime
      edges: { ...EDGES, help: 'how sharp the letters are where an effect draws them: as sharp as the screen at any size (kept as distances), or as a picture of one texel per CSS pixel as in a graph made before' },
    },
    types: { out: { type: 'mono', label: 'mask' }, ink: 'color', points: 'points' },
    count: (get) => (get('n') >= 0 ? get('n') : countPieces(get('text'), get('per'))),
    letters: { beside: (c) => {
      const g = c.letters();
      return `  if (i >= u32(max(${c.u('n')}, 0.0) + 0.5)) { return vec4f(0.0); }
  return ${g}Raw(vec2i(i32(i % 256u), i32(i / 256u) * 3 + 2));`;
    }, place: (c) => `  return ${c.letters()}Raw(vec2i(i32(i % 256u), i32(i / 256u) * 3));` },
    out: { out: (c) => `  return vec4f(${c.textAt()});`,
      // The letters in the colour of the text, clear around them: to lay over a picture with a Blend, or to put under a Water Surface.
      // (The colour lives on the page, and in the kernels too while this output is read: compile.js inKernel.)
      // (A small picture of a node that nothing reads has the colour written in.)
      ink: (c) => { const k = c.choice('colour');
        const col = c.asked('ink') ? c.u('colour') : `vec3f(${(Array.isArray(k) ? k : [1, 1, 1]).map((v) => (+v).toFixed(4)).join(', ')})`;
        return `  let m: f32 = ${c.textAt()};
  return vec4f(${col} * m, m);`; },
      points: (c) => {
      const g = c.letters();
      c.lib('nopoint');
      return `  if (i >= u32(max(${c.u('n')}, 0.0) + 0.5)) { return noPoint(i); }
  let at: vec2i = vec2i(i32(i % 256u), i32(i / 256u) * 3);
  let q: vec4f = ${g}Raw(at);
  return mkPoint(vec3f(q.xy / U.cell, 0.0), 0.0, vec3f(0.0), 0.0, ${g}Raw(at + vec2i(0, 1)), q.w / U.cell, q.z, 0.0, 0.0);`;
    } },
    uses: ['a headline that stays real text', 'points for letters that move one by one', 'a label with live numbers in it, or a field that visitors type in'],
  },
  image: {
    group: 'Generate', title: 'Image', gizmo: { kind: 'image' },
    help: 'A picture as input: a file you choose, or an address. It keeps its own sharpness, whatever the quality. ' +
      '"cover" fills the canvas, "contain" shows all of it, "stretch" ignores its proportions. "mask" is where the picture is. "repeat" lays it again and again past its edges, for a texture: wired into a Map, the picture then covers a surface of any size. A graph can hold more than one Image (a colour, a normal map and a roughness of one material), each a picture of its own.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      src: { v: '', text: true, file: 'image/*', asset: true, help: 'the address of a picture, or choose a file' },
      fit: { v: 'cover', choice: ['cover', 'contain', 'stretch'], help: '"cover" fills the canvas, "contain" shows all of the picture, "stretch" ignores its proportions' },
      x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      scale: { v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
      repeat: { v: 'off', choice: ['off', 'tile', 'mirror'], help: 'past the edges of the picture: nothing ("off"), the picture again ("tile", for a picture made to tile), or the picture again with every other one turned over ("mirror": any picture then runs on without a seam). Not in a block of a Layout' },
      ...inBlock({ tab: undefined }),
      iw: { v: 1, hidden: true }, ih: { v: 1, hidden: true }, // the size of the picture, filled in when it has loaded
    },
    out: {
      out: (c) => `  return ${imagePixelAt(c)}(p);`,
      mask: (c) => `  return vec4f(${imagePixelAt(c)}(p).a);`,
    },
    uses: ['a photo as the picture itself', 'a texture that pushes points aside'],
  },
  filmin: {
    group: 'Generate', title: 'Film In', also: ['Video', 'Movie', 'Clip', 'Footage', 'mp4'], gizmo: { kind: 'image' }, film: 'film',
    help: 'A film as input: a file you choose, or an address. Its sound is heard and goes into a render as loud as "volume" says (0: not at all), while the film is in view.  It follows the timeline, so scrubbing shows the picture of that moment and a render takes every picture exactly. ' +
      'A chosen film stays in this browser and is not inside the project file: on another computer you choose it again, or you give it an address. "mask" is where the picture is.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      src: { v: '', text: true, file: 'video/*', asset: true, help: 'the address of a film, or choose a file (mp4 or webm)' },
      start: { v: 0, min: 0, max: 36000, soft: [0, 60], wire: false, help: 'which second of the film plays at the start of the timeline. With keys on it and "speed" at 0 you decide for every moment which second you see' },
      speed: { v: 1, min: -8, max: 8, soft: [0, 4], wire: false, help: '1 is as it was filmed, 0.5 is half as fast, 0 holds it still and below 0 it runs backwards (that one is only smooth in a render)' },
      end: { v: 'loop', fixed: true, choice: ['loop', 'hold'], help: 'after the last picture: start again, or stay on that picture' },
      volume: { v: 0, min: 0, max: 2, soft: [0, 1], wire: false, help: 'how loud the sound of the film is, under the music of an Audio In: 0 is silent, 1 as it was filmed. Only while the film is in view (in a montage: while its clip shows)' },
      ...FILM_PLACE,
    },
    out: { out: (c) => `  return ${filmPixelAt(c)}(p);`, mask: (c) => `  return vec4f(${filmPixelAt(c)}(p).a);` },
    uses: ['a clip under a title', 'the movement of a film that drives particles'],
  },
  camerain: {
    group: 'Generate', title: 'Camera In', also: ['Webcam', 'Live', 'Video', 'Selfie'], gizmo: { kind: 'image' }, film: 'camera',
    help: 'What the camera of this computer or phone sees, live. The browser asks for permission first; until then, and without a camera, the node gives nothing. The picture stays on this computer. ' +
      'It is live, so it does not scrub, and a render has no camera: use a Film In there. For the camera you look through in 3D, use Camera.',
    types: { out: 'color', mask: { type: 'mono', label: 'mask' } },
    params: {
      facing: { v: 'front', fixed: true, choice: ['front', 'back'], help: 'on a phone: the camera that looks at you, or the one at the back' },
      mirror: { v: 'on', choice: ['on', 'off'], help: 'left and right swapped, as in a mirror' },
      size: { v: '720', fixed: true, choice: ['480', '720', '1080'], help: 'how many rows of pixels to ask the camera for; it gives what comes closest' },
      ...FILM_PLACE,
    },
    out: { out: (c) => `  return ${filmPixelAt(c, c.choice('mirror') === 'on')}(p);`, mask: (c) => `  return vec4f(${filmPixelAt(c, c.choice('mirror') === 'on')}(p).a);` },
    uses: ['a mirror in a museum', 'a picture for a Hand Tracker'],
  },
  gradient: {
    group: 'Generate', title: 'Gradient', gizmo: { kind: 'ramp' },
    hidden: true, // older graphs keep it; a new one is the Ramp node (rampgen)
    help: 'A ramp from 0 to 1: across the canvas ("linear") or outward from a point ("radial").',
    params: {
      mode: { v: 'linear', choice: ['linear', 'radial'] },
      x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
      y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
      size: { v: 100, min: 1, max: 300, help: 'length of the ramp, in % of the canvas height' },
      turn: { show: { mode: ['linear'] }, v: 0, min: -180, max: 180, help: 'direction of a linear ramp, in degrees' },
    },
    out: { out: (c) => `  let v: vec2f = (p - ${SPOT(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let len: f32 = max(${c.u('size')} * 0.01 * U.view.y, 0.01);
  return vec4f(clamp(${c.choice('mode') === 'radial' ? 'length(q) / len * 2.0' : 'q.x / len + 0.5'}, 0.0, 1.0));` },
  },
  noise: {
    stillIf: (p) => p.speed !== undefined && +p.speed === 0 && !+p.driftX && !+p.driftY, // (a Noise that does not go: it stands still, stillness.js)
    moves: true,
    fresh: { basis: 'simplex' }, // what a Noise made in the editor starts with ("value" shows its lattice); an older graph keeps "value"
    version: 2, // 1: a drift, a seed and "evolve" only counted with a choice "animation" on (migrate() brings it along)
    group: 'Generate', title: 'Noise', also: ['Fractal', 'Fbm', 'Turbulence', 'Clouds', 'Marble', 'Domain warp', 'Organic', 'Flowing', 'Gyroid', 'Sponge', 'Membrane', 'Noise TOP'],
    help: 'Soft noise between 0 and 1. It is fixed to the document, so it scrolls along with the page. "flow" is a stream that goes around its hills, as a direction (x, y). Everything that moves it is under Motion. It is a sum of layers, each finer than the one before: Layers says how they differ, Warp folds the pattern, Range sets what comes out. ' +
      '"volume" is the same noise at every place in space, as the density of a volume: for a Math or a Remap on a volume, or a Volume Render.',
    in: [
      { name: 'shift', type: 'vector', help: 'moves the noise sideways, in pixels (x, y)' },
      { name: 'time', help: 'what it counts on, in seconds; the clock when nothing is wired in' },
    ],
    types: { out: 'mono', flow: { type: 'vector', label: 'flow' }, volume: 'volume' },
    tabs: { Motion: true, Shape: true, Layers: false, Warp: false, Range: false },
    together: ['seed', 'driftX', 'driftY', 'evolve', 'stretch', 'angle', 'offsetX', 'offsetY', 'contrast', 'balance', 'low', 'high'],
    params: {
      scale: { v: 120, min: 5, max: 800, px: true, help: 'size of the pattern, in pixels (or in % of the canvas height: "unit")' },
      unit: { v: 'pixels', choice: ['pixels', '%'], help: 'what "scale" counts in. "%" is % of the canvas height: the pattern is then as large on every canvas, and it fits a volume, which counts that way too (14 is about 150 pixels on a canvas 1080 high)' },
      speed: { tab: 'Motion', v: 0.2, min: 0, max: 3, help: 'how fast the pattern changes where it is; 0 holds it still' },
      detail: { v: 0.5, min: 0, max: 1, help: 'how much fine structure: how strong every next layer is against the one before it (roughness)' },
      basis: { label: 'noise', tab: 'Shape', v: 'value', choice: ['value', 'perlin', 'simplex', 'worley', 'gyroid'], help: 'the noise underneath: "value" is soft blobs (smoothly blended, no lattice lines), "perlin" has more structure and no flat spots, "simplex" is rounder and without a grid in it, "worley" is cells (the distance to the nearest of scattered points), "gyroid" is waves that run into each other as the walls of a sponge or a membrane, with "ridged" thin walls and with "push" rock' },
      type: { label: 'fractal', tab: 'Shape', v: 'smooth', choice: ['smooth', 'ridged', 'billow'], help: '"ridged" makes sharp ridges, "billow" sharp valleys (cloud edges)' },
      stretch: { wakes: true, late: true, tab: 'Shape', v: 1, min: 0.1, max: 50, soft: [0.1, 10], help: 'draws the pattern out along "angle": 4 is four times as long (wood, brushed metal, streaks)' },
      angle: { wakes: true, late: true, tab: 'Shape', v: 0, min: -180, max: 180, help: 'turns the pattern around the middle of the canvas, in degrees; with "stretch" the way it is drawn out (0 is sideways, 90 is down)' },
      offsetX: { wakes: true, late: true, tab: 'Shape', v: 0, min: -10000, max: 10000, soft: [-500, 500], px: true, help: 'moves the pattern to the right, in pixels' },
      offsetY: { wakes: true, late: true, tab: 'Shape', v: 0, min: -10000, max: 10000, soft: [-500, 500], px: true, help: 'moves the pattern down, in pixels' },
      layers: { tab: 'Layers', v: '3', choice: upTo(1, 8), count: [1, 8], help: 'how many layers of finer noise are added (octaves); "detail" says how strong each next one is' },
      lacunarity: { show: MORE, tab: 'Layers', late: true, v: 2, min: 1.2, max: 4, help: 'how much finer every next layer is: 2 is twice as fine' },
      terrain: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: 0, max: 1, help: 'where the fine layers show: 0 is everywhere, 1 only on the bright parts, so the dark valleys stay smooth and the tops get rough' },
      layerX: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: -10000, max: 10000, soft: [-300, 300], px: true, help: 'moves every next layer this much further to the right than the one before it, in pixels; with keys or a Drive the layers slide over each other' },
      layerY: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: -10000, max: 10000, soft: [-300, 300], px: true, help: 'the same, downwards' },
      layerturn: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: -180, max: 180, help: 'turns every next layer this much further, in degrees, around the middle of the canvas' },
      push: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 0, min: 0, max: 3, soft: [0, 1.5], help: 'every next layer is pushed aside by what the layers before it add up to, so the fine ones follow the coarse ones: folded rock, flowing cells. 0 is off' },
      layerstretch: { show: MORE, wakes: true, late: true, tab: 'Layers', v: 1, min: 0.1, max: 8, soft: [0.1, 4], help: 'draws every next layer out this much more than the one before it: the coarse shapes stay round and the fine ones become fibres (below 1 they go the other way)' },
      slice: { tab: 'Shape', v: 'off', choice: ['off', 'on'], help: 'the noise fills space, and this picture is one flat cut through it: "on" lets you move that cut with "z"' },
      z: { show: { slice: ['on'] }, tab: 'Shape', late: true, v: 0, min: -4000, max: 4000, soft: [-400, 400], px: true, help: 'for "slice": where the cut is, in pixels towards you. A Point Noise of the type "noise" with the same scale, speed and layers (and here the noise "value") reads the same space' },
      warp: { tab: 'Warp', v: 'off', choice: ['off', 'on'], help: '"on" pushes the places around with noise of its own (domain warp): the pattern swirls and folds' },
      warpby: { show: { warp: ['on'] }, tab: 'Warp', late: true, v: 0.5, min: 0, max: 3, help: 'for the warp: how far places are pushed, in sizes of the pattern' },
      warpsize: { show: { warp: ['on'] }, wakes: true, late: true, tab: 'Warp', v: 0.59, min: 0.1, max: 10, soft: [0.1, 4], help: 'for the warp: how large the folds are, in sizes of the pattern: small is crumpled, large is a slow bend' },
      folds: { show: { warp: ['on'] }, tab: 'Warp', v: '1', choice: upTo(1, 4), count: [1, 4], help: 'for the warp: how often the folded pattern is folded again (marble, smoke, liquid). Each time costs two more noises' },
      seed: { wakes: 'use', v: 0, min: 0, max: 99, help: 'another seed is another pattern; a wire on it makes the pattern jump' },
      driftX: { wakes: 'use', tab: 'Motion', v: 0, min: -500, max: 500, px: true, help: 'the pattern slides sideways, in pixels per second', soft: [-100, 100] },
      driftY: { wakes: 'use', tab: 'Motion', v: 0, min: -500, max: 500, px: true, help: 'the pattern slides up or down, in pixels per second', soft: [-100, 100] },
      evolve: { show: MORE, label: 'fine speed', wakes: 'use', tab: 'Motion', v: 0, min: 0, max: 3, help: 'how much faster every next, finer layer changes than the one before it (turbulence that develops); 0 is all at the same "speed"' },
      loop: { tab: 'Motion', v: 'off', choice: ['off', 'on'], help: 'comes back to where it began after "period" seconds, without a jump (twice the work)' },
      period: { show: { loop: ['on'] }, tab: 'Motion', v: 4, min: 0.1, max: 60, help: 'for "loop": the seconds of one round' },
      turns: { hidden: true, v: 'all', choice: ['all', 'pattern'], help: 'what "loop" brings back: all of it, or (in a graph from before version 2) the pattern alone, while a drift and the warp go on' },
      contrast: { wakes: true, late: true, tab: 'Range', v: 1, min: 0, max: 20, soft: [0, 5], help: 'around the middle grey: above 1 is harder, below 1 flatter. What goes past black or white is cut off' },
      balance: { wakes: true, late: true, tab: 'Range', v: 0.5, min: 0, max: 1, help: 'more dark or more light, while black and white stay: 0.5 leaves it, lower leaves only the tops, higher only the valleys' },
      low: { wakes: true, late: true, tab: 'Range', v: 0, min: -10, max: 10, soft: [0, 1], help: 'what comes out where the noise is 0; with "low" above "high" it is turned round' },
      high: { wakes: true, late: true, tab: 'Range', v: 1, min: -10, max: 10, soft: [0, 1], help: 'what comes out where the noise is 1' },
    },
    out: {
      out: (c) => `  return vec4f(${noiseAt(c)}(p));`,
      // The slope of the noise turned a quarter, per 100 pixels.
      flow: (c) => `  let e: f32 = max(${noiseSize(c)} * 0.05, 0.5);
  let dx: f32 = ${noiseAt(c)}(p + vec2f(e, 0.0)) - ${noiseAt(c)}(p - vec2f(e, 0.0));
  let dy: f32 = ${noiseAt(c)}(p + vec2f(0.0, e)) - ${noiseAt(c)}(p - vec2f(0.0, e));
  return vec4f(vec2f(dy, -dx) / (2.0 * e * U.cell) * 100.0, 0.0, 0.0);`,
      volume: () => '',
    },
    // The noise fills space ("slice" cuts it): as a volume it is a density, with no surface.
    volume: { density: (c) => `  return vec4f(${noiseAt(c, true)}(p.xy, p.z));` },
    uses: ['clouds or marble as a picture', 'a field that bends a wire or pushes points'],
  },
  value: {
    group: 'Generate', title: 'Value', also: ['Constant'], help: 'One number, the same everywhere.',
    types: { out: 'value' },
    params: { value: { v: 1, min: 0, max: 10, help: 'the number' } },
    out: { out: (c) => `  return vec4f(${c.u('value')});` },
    uses: ['one slider that steers five nodes', 'a fixed number into a Math'],
  },
  colour: {
    group: 'Generate', title: 'Colour', also: ['Constant', 'Color', 'Solid', 'Fill', 'Flat colour', 'Background'], help: 'One colour, the same everywhere.',
    fresh: { colour: HOUSE.ground }, // most often a ground: the light one of the house
    types: { out: 'color' },
    params: { colour: { v: [1.0, 0.62, 0.3], help: 'the colour' } },
    out: { out: (c) => `  return vec4f(${c.u('colour')}, 1.0);` },
    uses: ['a background', 'one accent colour shared by text and light'],
  },
  time: {
    moves: true,
    group: 'Generate', title: 'Time', also: ['Clock', 'Countdown', 'Time of day', 'Date', 'Timer', 'Seconds'],
    help: 'Seconds since the start. "day" is the time on the wall, in seconds since midnight, and "left" the seconds until a moment: wire one into "a" of a Text and write {a:HH:mm:ss}. Both follow the clock of the computer; a render starts at the time you give, so it can be made again.',
    types: { out: 'value', day: 'value', left: 'value' }, onAsk: ['day', 'left'],
    params: {
      speed: { v: 1, min: 0, max: 10, help: 'how fast it counts' },
      moment: { tab: 'Clock', v: '2027-01-01 00:00', text: true, asset: true, help: 'for "left": the moment it counts down to, as 2027-01-01 00:00. Only a time, as 18:00, is the next time it is that late' },
      starts: { tab: 'Clock', v: '12:00', text: true, asset: true, help: 'for "day" and "left" in a render: the time at its first picture, as 12:00 or 2026-12-31 23:59:50. Without a date it is the day of the moment' },
      dayAt: { outs: ['day'], v: 0, hidden: true }, leftAt: { outs: ['left'], v: 0, hidden: true }, // the same at step 0, filled in by the runtime
    },
    out: {
      out: (c) => `  return vec4f(U.time * ${c.u('speed')});`,
      day: (c) => `  let t: f32 = U.time + ${c.u('dayAt')};\n  return vec4f(t - floor(t / 86400.0) * 86400.0);`,
      left: (c) => `  return vec4f(max(${c.u('leftAt')} - U.time, 0.0));`,
    },
    uses: ['the clock for a pattern that moves', 'the seconds into an expression'],
  },
  // Numbers that move by themselves, to shape what drives a parameter. Each
  // counts on the clock, or on what is wired into "time" (a Time, a Follow).
  lfo: {
    moves: true, perPoint: PER_TIME,
    group: 'Generate', title: 'Oscillator', also: ['LFO', 'Wave', 'Sine', 'Triangle', 'Square', 'Saw', 'Cycle', 'Loop', 'Period', 'Back and forth', 'Swing', 'Wander', 'Value Noise', 'Random', 'Drift', 'Jitter', 'Noise over time', 'CHOP', 'LFO CHOP'],
    help: 'A number that goes up and down between "min" and "max", again and again. Wire it into a parameter (the dot beside a slider). ' +
      'With "shape" on "wander" it wanders between them without ever repeating (Wander): noise over time, another "seed" another way.',
    in: [{ name: 'time', help: 'what it counts on, in seconds; the clock when nothing is wired in' }],
    types: { out: 'value' },
    params: {
      // "wander" is the Wander (fronts.js), with the sliders below; not for every point.
      shape: { v: 'sine', choice: ['sine', 'triangle', 'square', 'saw', 'ramp', 'bounce', 'ease', 'wander'], help: 'the way up and down: a smooth sine, straight lines, a jump, a slow rise and a fall at once (or the other way round), a bouncing ball, a triangle with soft ends, or "wander": a smooth random drift that never repeats (the Wander of before)' },
      speed: { v: 0.5, min: 0, max: 10, help: 'rounds per second' },
      min: { v: 0, min: -100, max: 100, help: 'the lowest number it gives', soft: [-2, 2] },
      max: { v: 1, min: -100, max: 100, help: 'the highest number it gives', soft: [-2, 2] },
      phase: { v: 0, min: 0, max: 1, help: 'where in its round it starts' },
      width: { show: { shape: ['square'] }, v: 0.5, min: 0, max: 1, help: 'for "square": the part of a round it is high' },
      detail: { show: WANDER, when: WANDER, v: 0.3, min: 0, max: 1, help: 'for "wander": how much small, faster movement lies on top' },
      seed: { show: WANDER, when: WANDER, v: 1, min: 0, max: 99, step: 1, help: 'for "wander": another seed, another way' },
      loop: { show: WANDER, v: 'off', choice: ['off', 'on'], help: 'for "wander": on, after a number of turns it comes back to where it began, without a seam' },
      rounds: { show: { ...WANDER, loop: ['on'] }, when: { ...WANDER, loop: ['on'] }, port: true, v: 6, min: 1, max: 600, step: 1, help: 'for "wander": the turns after which it begins again' },
      rest: { show: WANDER, v: 'off', choice: ['off', 'on'], help: 'for "wander": on, it stands still at every new number before it goes to the next: random numbers, one per turn' },
      hold: { show: { ...WANDER, rest: ['on'] }, when: { ...WANDER, rest: ['on'] }, port: true, v: 0.5, min: 0, max: 1, help: 'for "wander": the part of a turn that it stands still: 1 jumps from number to number' },
    },
    out: { out: (c) => {
      const t = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
      const w = { sine: '0.5 - 0.5 * cos(ph * 6.2831853)', triangle: '1.0 - abs(ph * 2.0 - 1.0)', square: `1.0 - step(${c.u('width')}, ph)`, saw: 'ph',
        ramp: '1.0 - ph', bounce: 'abs(sin(ph * 3.1415927))', ease: 'smoothstep(0.0, 1.0, 1.0 - abs(ph * 2.0 - 1.0))' }[c.choice('shape')] || 'ph';
      return `  let ph: f32 = fract(${t} * ${c.u('speed')} + ${c.u('phase')});
  return vec4f(mix(${c.u('min')}, ${c.u('max')}, ${w}));`;
    } },
    uses: ['a lamp that breathes', 'a camera that sways from side to side'],
  },
  // Since 25 December it is in the library as an Oscillator on "wander" (fronts.js): this is its engine, hidden.
  wander: {
    hidden: true,
    moves: true,
    group: 'Generate', title: 'Wander', also: ['Value Noise', 'Random', 'Noise', 'Drift', 'Jitter'],
    help: 'A number that wanders between "min" and "max" without ever repeating: noise over time. Another "seed" wanders another way.',
    in: [{ name: 'time', help: 'what it counts on, in seconds; the clock when nothing is wired in' }],
    types: { out: 'value' },
    params: {
      speed: { v: 0.5, min: 0, max: 10, help: 'how fast it wanders: turns per second, roughly' },
      min: { v: 0, min: -100, max: 100, help: 'the lowest number it gives', soft: [-2, 2] },
      max: { v: 1, min: -100, max: 100, help: 'the highest number it gives', soft: [-2, 2] },
      detail: { v: 0.3, min: 0, max: 1, help: 'how much small, faster movement lies on top' },
      seed: { v: 1, min: 0, max: 99, step: 1, help: 'another seed, another way' },
      loop: { v: 'off', choice: ['off', 'on'], help: 'on: after a number of turns it comes back to where it began, without a seam' },
      rounds: { show: { loop: ['on'] }, when: { loop: ['on'] }, port: true, v: 6, min: 1, max: 600, step: 1, help: 'the turns after which it begins again' },
      rest: { v: 'off', choice: ['off', 'on'], help: 'on: it stands still at every new number before it goes to the next: random numbers, one per turn' },
      hold: { show: { rest: ['on'] }, when: { rest: ['on'] }, port: true, v: 0.5, min: 0, max: 1, help: 'the part of a turn that it stands still: 1 jumps from number to number' },
    },
    out: { out: (c) => {
      // Standing still: the turns themselves wait at every whole one. The little extra keeps a jump on its own step.
      const turns = (t) => (c.choice('rest') === 'on' ? `  let y: f32 = ${t} * ${c.u('speed')} + 0.0001;
  let x: f32 = floor(y) + clamp((fract(y) - ${c.u('hold')}) / max(1.0 - ${c.u('hold')}, 0.0001), 0.0, 1.0);
` : `  let x: f32 = ${t} * ${c.u('speed')};
`);
      if (c.choice('loop') === 'on') {
        c.lib('wanderloop');
        return turns(c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time') + `\
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  let d: f32 = clamp(${c.u('detail')}, 0.0, 1.0);
  let n: f32 = max(floor(${c.u('rounds')} + 0.5), 1.0);
  let w: f32 = (wanderLoop(x, s, n) + d * wanderLoop(x * 3.0, s + 101u, n * 3.0)) / (1.0 + d);
  return vec4f(mix(${c.u('min')}, ${c.u('max')}, w));`;
      }
      c.lib('wander');
      const t = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
      return turns(t) + `\
  let s: u32 = u32(max(${c.u('seed')}, 0.0) + 0.5);
  let d: f32 = clamp(${c.u('detail')}, 0.0, 1.0);
  let w: f32 = (wander1(x, s) + d * wander1(x * 2.7 + 13.1, s + 101u)) / (1.0 + d);
  return vec4f(mix(${c.u('min')}, ${c.u('max')}, w));`;
    } },
  },
  envelope: {
    moves: true, perPoint: PER_TIME,
    group: 'Generate', title: 'Envelope', also: ['Pulse', 'Decay', 'ADSR', 'Flash', 'Impulse', 'Attack Release'],
    help: 'Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release". ' +
      'Wire the "age" of a Key, the "click" of a Pointer or a Button into "age", and the output into a slider: a flash, a kick or a ripple on every click.',
    in: [{ name: 'age', default: NO_EVENT, help: 'the seconds since the event (it falls back to 0 on a new one)' }],
    types: { out: 'value' },
    params: {
      attack: { v: 0.05, min: 0, max: 5, help: 'seconds to rise' },
      hold: { v: 0, min: 0, max: 5, help: 'seconds it stays at the top' },
      release: { v: 0.8, min: 0, max: 10, help: 'seconds to die away' },
      curve: { v: 'smooth', choice: ['linear', 'smooth', 'exp'], help: 'the shape of the rise and the fall; "exp" starts fast and ends slowly' },
      base: { v: 0, min: -100, max: 100, help: 'the number before and after', soft: [-2, 2] },
      peak: { v: 1, min: -100, max: 100, help: 'the number at the top', soft: [-2, 2] },
    },
    out: { out: (c) => {
      // F(x) goes from 1 to 0 as x goes from 0 to 1; the rise is 1 - F.
      const F = (x) => ({ linear: `(1.0 - ${x})`, smooth: `(1.0 - smoothstep(0.0, 1.0, ${x}))`, exp: `((exp(-5.0 * ${x}) - 0.006737947) / 0.993262053)` })[c.choice('curve')];
      return `  let t: f32 = ${c.in('age', 'U.grid * 0.5')}.x;
  let a: f32 = max(${c.u('attack')}, 0.0);
  let u: f32 = clamp(t / max(a, 0.0001), 0.0, 1.0);
  let d: f32 = clamp((t - a - max(${c.u('hold')}, 0.0)) / max(${c.u('release')}, 0.0001), 0.0, 1.0);
  let e: f32 = (1.0 - ${F('u')}) * ${F('d')};
  return vec4f(mix(${c.u('base')}, ${c.u('peak')}, e));`;
    } },
    uses: ['a flash after a click', 'a letter that swells when it is its turn'],
  },
  position: {
    group: 'Generate', title: 'Position', also: ['Canvas Info', 'Canvas size', 'Resolution', 'Width', 'Height', 'Aspect', 'UV', 'Coordinates'],
    help: 'Where on the page: "uv" runs from 0 to 1 over the window, "pixels" is in CSS pixels. Both as (x, y). "width" and "height" are the size of the canvas in CSS pixels, and "aspect" is the width divided by the height: numbers to wire into a slider, so a piece fits a tall screen as well as a wide one.',
    types: { uv: { type: 'vector', label: 'uv' }, pixels: 'vector', width: 'value', height: 'value', aspect: 'value' },
    out: {
      uv: () => '  return vec4f(p / U.grid, 0.0, 0.0);',
      pixels: () => '  return vec4f(p * U.cell, 0.0, 0.0);',
      width: () => '  return vec4f(U.view.x);',
      height: () => '  return vec4f(U.view.y);',
      aspect: () => '  return vec4f(U.view.x / max(U.view.y, 1.0));',
    },
    uses: ['a gradient from left to right', 'the place of a pixel in a formula'],
  },

  checkerboard: {
    group: 'Generate', title: 'Checkerboard', also: ['Checker'],
    help: 'A checkerboard of 0 and 1, turned around the middle of the canvas. "edge" softens the squares.',
    types: { out: 'mono' },
    params: {
      size: { v: 80, min: 4, max: 800, px: true, help: 'the width of a square' },
      turn: { v: 0, min: -180, max: 180, help: 'degrees' },
      edge: { v: 1, min: 0, max: 40, px: true, help: 'how soft the edges are' },
    },
    out: { out: (c) => `  let v: vec2f = p - U.grid * 0.5;
${TURN(c, 'v', c.u('turn'))}  let s: f32 = max(${c.u('size')}, 0.5);
  let t: f32 = sin(3.14159265 * q.x / s) * sin(3.14159265 * q.y / s);
  let w: f32 = max(${c.u('edge')}, 0.05) * 3.14159265 / s;
  return vec4f(smoothstep(-w, w, t));` },
    uses: ['a floor or a game board', 'a mask that switches every other tile'],
  },
  stripes, // Line Pattern (linepattern.js)
  tiles: {
    moves: 'speed',
    group: 'Generate', title: 'Tile Pattern', also: ['Bricks', 'Tiles', 'Parquet', 'Floor', 'Recursive Tiles', 'Recursive Grid', 'Subdivide', 'Quadtree', 'Mondrian'],
    help: 'Tiles in ten layouts: 1 inside a tile and 0 in the gaps. "split" cuts tiles in two again and again. Every layout has the same outputs, so another one keeps the wires behind it: "distance" is how far a place is from the edge of its tile, in pixels, negative inside, ' +
      '"id" a random number from 0 to 1 for every tile, "centre" where the middle of the tile is on the canvas (0 to 1, as the "pos" of a Pointer), "size" how wide and high it is in pixels, and "place" where you are inside the tile (0 to 1). "cells" is all of that on one wire, for a Cell Stagger or a Cell Transform. ' +
      'With a "flow" wired in the rows follow it: cobbles around a logo, parquet that bends along a photo.',
    in: [{ name: 'density', type: 'mono', help: 'for the layout "split": where this is 1 tiles are cut as "chance" says, where it is 0 only the first two cuts are made. It is read in the middle of a tile' },
      { name: 'flow', type: 'vector', help: 'a direction at every place (an Edge Flow of a photo, the curl of a Slope around a logo) that the rows of tiles follow, bending with it and breaking where it turns, as cobbles laid around a square. "turn" turns them against it. "split" and "polar" ignore it. "id" stays one number per tile; "centre" is right where the flow runs straight and close where it bends' }],
    types: TILE_TYPES,
    tabs: { Split: true, Motion: true },
    together: ['round', 'seed'],
    params: {
      layout: { v: 'brick', choice: LAYOUTS, help: 'how the tiles lie: "polar" is rings around the middle, each cut in wedges; "brick" and "grid" by width and height, "herringbone" and "basket" are planks, "windmill" is planks around a small square, "hopscotch" large and small squares, then hexagons, triangles, and "split": every tile cut in two again and again' },
      width: { v: 120, min: 8, max: 800, px: true, help: 'the width of a tile (the length of a plank, the side of a triangle, the first tile that is split, how wide a ring is)' },
      height: { show: { layout: ['brick', 'grid', 'split'] }, v: 60, min: 8, max: 800, px: true, help: 'the height of a tile' },
      gap: { v: 6, min: 0, max: 60, px: true, help: 'the space between tiles' },
      shift: { show: { layout: ['brick', 'polar'] }, v: 0.5, min: 0, max: 1, help: 'how far every other row moves, in tiles ("polar": how far every next ring is turned, in wedges)' },
      turn: { v: 0, min: -180, max: 180, help: 'degrees' },
      ...TILE_PARAMS,
    },
    out: {
      ...TILE_OUT,
      out: (c) => (isOldWall(c) ? `  return vec4f(${tileAt(c)}(p).x);` : TILE_OUT.out(c)),
      id: (c) => (isOldWall(c) ? `  return vec4f(${tileAt(c)}(p).y);` : TILE_OUT.id(c)),
    },
    uses: ['a brick wall', 'a number per tile, so every tile turns at its own moment'],
  },
  cellular: {
    moves: 'speed',
    group: 'Generate', title: 'Cellular Noise', also: ['Worley', 'Voronoi', 'Cells'],
    help: 'Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type" says. ' +
      '"edge" is 0 on the borders between cells, "id" is a different number for every cell; a cell keeps its number when the points move. ' +
      '"distance" is how far the border is, in pixels, negative inside, so lines drawn with it are equally wide everywhere, and "centre" is where the point of the cell is on the canvas (0 to 1, as the "pos" of a Pointer). "cells" is all of that on one wire, for a Cell Stagger or a Cell Transform.',
    types: { out: 'mono', edge: 'mono', id: { type: 'mono', label: 'id' }, distance: 'mono', centre: 'vector', cells: 'cells' },
    params: {
      scale: { v: 120, min: 8, max: 800, px: true, help: 'the size of a cell, in pixels (or in % of the canvas: "unit")' },
      unit: unitPct('"scale"'),
      jitter: { v: 1, min: 0, max: 1, help: '0 puts the points on a grid, 1 spreads them freely' },
      type: { v: 'F1', choice: ['F1', 'F2', 'F2 - F1'], help: 'what "out" gives: "F1" is the distance to the nearest point, "F2" to the second nearest, "F2 - F1" is how much further that one is: 0 on the borders, so it draws cracks and nets' },
      metric: { v: 'euclidean', choice: ['euclidean', 'manhattan', 'chebyshev'], help: 'how the distance is measured: "euclidean" is straight through (round cells), "manhattan" along x and y, as through the streets of a city (diamonds), "chebyshev" the longer of the two (squares)' },
      seed: { wakes: true, late: true, v: 0, min: 0, max: 99, step: 1, help: 'another seed is another pattern' },
      speed: { wakes: true, late: true, tab: 'Motion', v: 0, min: -3, max: 3, soft: [0, 1], help: 'the points wander around in their cells, in rounds per second: 0.25 is back where it began after 4 seconds, without a jump' },
      phase: { wakes: true, late: true, tab: 'Motion', v: 0, min: -100, max: 100, soft: [0, 1], help: 'where in their round the points are: 1 is all the way round. For keys or a wire, to move them by hand' },
    },
    out: {
      out: (c) => `  return vec4f(${cellAt(c)}(p).${{ F2: 'x + ' + cellAt(c) + '(p).y', 'F2 - F1': 'y' }[c.choice('type')] || 'x'});`,
      edge: (c) => `  return vec4f(clamp(${cellAt(c)}(p).y * 4.0, 0.0, 1.0));`,
      id: (c) => `  return vec4f(${cellAt(c)}(p).z);`,
      distance: (c) => `  return vec4f(-${cellMore(c)}(p).z * max(${sized(c, 'scale')}, 0.5) * U.cell);`,
      centre: (c) => `  return vec4f(${cellMore(c)}(p).xy * max(${sized(c, 'scale')}, 0.5) / U.grid, 0.0, 0.0);`,
      cells: (c) => `  return vec4f(${cellAt(c)}(p).z);`, // all of it on one wire (cells.js); seen by itself it is the id
    },
    uses: ['cracks in dry earth', 'living cells that each have a colour'],
  },
};
