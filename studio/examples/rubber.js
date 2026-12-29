// bbops live studio — Direction A, Rubber: type that stretches, squeezes and answers.
// The list of all examples is made in ../examples.js.

import { w } from './shared.js';
import { panelOn } from './panel.js';

const INK = [0.0314, 0.0353, 0.0431], LAVENDER = [0.925, 0.886, 0.922];

// The rubber sheet of the Elastic as a grid: a is "move" (pixels), b is "strain". Lines every 36 px of the sheet at rest.
const SHEET = `let q: vec2f = (px - a.xy) / 36.0;
let g: vec2f = abs(fract(q + 0.5) - 0.5) * 36.0;
let l: f32 = 1.0 - smoothstep(0.5, 1.5, min(g.x, g.y));
let ink: vec3f = mix(vec3f(0.0314, 0.0353, 0.0431), vec3f(0.2314, 0.3569, 1.0), clamp(b.x * 1.4, 0.0, 1.0));
return vec4f(mix(vec3f(0.8667, 1.0, 0.4588), ink, l), 1.0);`;

export const EXAMPLES = {
  rings: {
    title: 'Rubber: rings of words that you pull open',
    // What the studio opens with. Six lines of text, each on a ring of its own ("fit: rings": as tall as the room to the next
    // ring, and round as often as fits, so a higher count on the Curve Duplicate gives more rings that are all full); an Elastic gives the whole sheet way where
    // the mouse pulls and lets it swing back, and how far a letter is stretched picks its colour, from ink to blue.
    ledger: { technique: 'elastic type on rings', ground: 'lime', composition: 'rings', motion: 'pull', input: 'drag' },
    wall: { at: 2.6, play: '0.3 move 40 60, 0.6 down, 1.6 move 60 40, 2.35 move 64 36' },
    graph: {
      format: 2,
      detail: 'fine',
      nodes: {
        t: { type: 'text', x: 40, y: 40, params: { text: 'PULL ME ROUND\nWORDS THAT BEND NEVER BREAK\nSTRETCH EVERY LETTER AS FAR AS IT WILL GO\nROUND AND ROUND AND ROUND THE SAME QUIET LITTLE CENTRE\nTAKE HOLD OF A CIRCLE DRAG IT OPEN LET GO AND WATCH IT SWING BACK HOME\nAND WHEN IT IS QUIET AGAIN EVERY WORD STANDS BACK WHERE IT BEGAN UNTIL YOU TOUCH', font: 'Anybody, system-ui, sans-serif', size: 1.3, weight: 850, stretch: 'extra condensed', width: 100, tracking: 0.02 } },
        s: { type: 'shape', x: 40, y: 300, params: { width: 24, height: 24 } },
        d: { type: 'curveduplicate', x: 280, y: 300, params: { pattern: 'line', count: 6, gapx: 0, gapy: 0, change: 'per copy', size: 1.92 } },
        c: { type: 'textoncurve', x: 520, y: 40, params: { repeat: 'again', fit: 'rings', fill: 0.8, gap: 0.3, speed: 0.5, turns: 'in turn', bend: 1 } },
        e: { type: 'elastic', x: 520, y: 400, params: { gives: 'the whole sheet', radius: 34, most: 45, waves: 0.6, pull: 0.5, bounce: 0.7, time: 1.1, swell: 0.5 } },
        r: { type: 'rendertype', x: 760, y: 40, params: { grid: 'fine' } },
        bg: { type: 'colour', x: 760, y: 300, params: { colour: [0.8667, 1, 0.4588] } },
        ramp: { type: 'rampgen', x: 1000, y: 420, params: { stops: '3', low: [0.0314, 0.0353, 0.0431], at0: 0.12, colour1: [0.12, 0.1, 0.35], at1: 0.6, interpolation: 'smooth', high: [0.2314, 0.3569, 1], atHigh: 1 } },
        m: { type: 'mix', x: 1240, y: 200 },
        // under the lens: the rubber sheet itself, a grid that the Elastic pulls along, bluer where it is stretched most
        sheet: { type: 'kernel', x: 1000, y: 620, params: { code: SHEET } },
        lens: { type: 'lens', x: 1480, y: 200, params: { colour: [0.0314, 0.0353, 0.0431] } },
        o: { type: 'output', x: 1720, y: 200 },
      },
      wires: [w('t', 'points', 'c', 'points'), w('s', 'curves', 'd', 'curves'), w('d', 'out', 'c', 'curves'), w('c', 'out', 'r', 'points'), w('e', 'move', 'r', 'move'),
        w('bg', 'out', 'm', 'a'), w('r', 'mask', 'm', 'by'), w('e', 'strain', 'ramp', 'source'), w('ramp', 'out', 'm', 'b'),
        w('e', 'move', 'sheet', 'a'), w('e', 'strain', 'sheet', 'b'), w('m', 'out', 'lens', 'picture'), w('sheet', 'out', 'lens', 'under'), w('lens', 'out', 'o', 'source')],
      style: { colours: { ground: '#ddff75', text: '#08090b', accent: '#3b5bff' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 850, stretch: 'extra condensed' } } },
    },
  },
  kinetic: {
    title: 'Kinetic type: letters that let go and come back',
    // Render Type puts the letters of the Text on their points again, so whatever moves the points moves real, sharp
    // letters. They are so large that they run off the frame. In the block a curl noise blows them away in gusts (the LFO
    // on "mask"), and the Point Target springs each one back to its place. The Math turns a letter by how fast it flies.
    // Type another text: nothing else changes.
    ledger: { technique: 'letters blown loose and sprung back', ground: 'lavender', composition: 'bleed', motion: 'scatter and return', input: 'panel' },
    wall: { at: 3.2 },
    // The panel: the words, how often a gust comes and its shape (square bursts on the beat), how hard it blows and the
    // spring that brings them home.
    graph: panelOn({
      format: 2, detail: 'fine', ground: '#ece2eb',
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'LET\nGO', font: 'Anybody, system-ui, sans-serif', size: 76, weight: 900, stretch: 'expanded', leading: 0.8, tracking: -0.02, y: 52, width: 100, colour: [0.0314, 0.0353, 0.0431] } },
        lf: { type: 'lfo', x: 40, y: 360, params: { shape: 'sine', speed: 0.35 } },
        be: { type: 'pointsbegin', x: 300, y: 120, block: 'en', params: { number: 'as source', life: 0 } },
        fo: { type: 'pointforce', x: 560, y: 120, params: { y: 0, noise: 'curl', push: 5200, nscale: 700 } },
        ta: { type: 'pointtarget', x: 820, y: 120, params: { to: 'points', stiffness: 26, damping: 4 } },
        en: { type: 'pointsend', x: 1080, y: 120, params: { drag: 0 } },
        ma: { type: 'math', x: 1340, y: 120, params: { on: 'speed', unit: 1000, op: 'multiply', value: 0.12, to: 'turn' } },
        ty: { type: 'rendertype', x: 1600, y: 120, params: { grid: 'fine', letters: 'never' } },
        ou: { type: 'output', x: 1860, y: 120 },
      },
      wires: [w('te', 'points', 'be', 'source'), w('be', 'out', 'fo', 'points'), w('lf', 'out', 'fo', 'mask'), w('fo', 'out', 'ta', 'points'), w('te', 'points', 'ta', 'target'),
        w('ta', 'out', 'en', 'points'), w('en', 'out', 'ma', 'a'), w('ma', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    }, [['te', 'text', { label: 'words', tab: 'Type' }], ['te', 'colour', { tab: 'Type' }],
      ['lf', 'speed', { label: 'gusts per second', tab: 'Gust', range: [0.05, 2] }], ['lf', 'shape', { label: 'gust', tab: 'Gust' }],
      ['fo', 'push', { label: 'force', tab: 'Gust', range: [0, 10000] }],
      ['ta', 'stiffness', { label: 'spring', tab: 'Return' }], ['ta', 'damping', { tab: 'Return' }]],
    [['Burst', { shape: 'square', speed: 0.5 }], ['Wobbly', { damping: 1.2, stiffness: 10 }], ['Fast', { speed: 1, damping: 8 }]]),
  },
  fit: {
    title: 'Any screen: a title that fills every format',
    // "fit: box" makes the text as large as its box allows, in every format: choose another one above the canvas. The first
    // Stagger brings the letters in from the middle; the second gives each letter its own moment to get wide or narrow,
    // and the Render Type makes a width of that ("vary"), while the rest of the line makes room. A font of your own goes
    // under "file" of the Text: it needs a width axis (Anybody has one).
    ledger: { technique: 'title that fits any format', ground: 'blue', composition: 'full frame', motion: 'arrive and breathe', input: 'format' },
    wall: { at: 3.4 },
    graph: {
      format: 2, detail: 'fine', ground: '#3b5bff',
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'ANY\nSCREEN', font: 'Anybody, system-ui, sans-serif', fit: 'box', width: 84, height: 90, weight: 900, leading: 0.86, colour: [0.8667, 1, 0.4588] } },
        sg: { type: 'stagger', x: 300, y: 120, params: { order: 'centre', length: 1.4, overlap: 0.7, ease: 'ease out' } },
        wd: { type: 'stagger', x: 560, y: 120, params: { order: 'random', seed: 4, start: 1.2, length: 2.4, overlap: 0.55, ease: 'overshoot', then: 'back and again', rest: 0.5, name: 'wide' } },
        st: { type: 'pointstyle', x: 820, y: 120, params: { by: 'name', name: 't', low: 1, high: 0, size: 0.6, movey: 80, opacity: 0, unit: 'own size' } },
        ty: { type: 'rendertype', x: 1080, y: 120, params: { pivot: 'baseline', vary: 'width', name: 'wide', width0: 'ultra condensed', width1: 'semi expanded', room: 1 } },
        ou: { type: 'output', x: 1340, y: 120 },
      },
      wires: [w('te', 'points', 'sg', 'points'), w('sg', 'out', 'wd', 'points'), w('wd', 'out', 'st', 'points'), w('st', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  arrangements: {
    title: 'Kinetic type: three arrangements of one word, without keys',
    // One Text, one Stagger, and one Point Arrange that keeps the three arrangements as states: "Set" as it is set, "Steps"
    // as a staircase and "Chance" by chance. The Stagger gives every letter its moment, and with "then: go on" it counts on
    // from one state to the next, so another text, font or format needs no other work. Click a state on the Point Arrange to
    // stand still there and change it. The Kernel prints the way the letters went in bands; move the cursor through the
    // print, and hold W to see the points.
    ledger: { technique: 'states of one word', ground: 'green', composition: 'staircase', motion: 'step', input: 'cursor' },
    wall: { at: 5 },
    graph: {
      format: 2, duration: 6, loop: true,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'BOP', font: 'Anybody, system-ui, sans-serif', weight: 900, stretch: 'expanded', leading: 1, fit: 'box', width: 84, height: 56, colour: [1, 1, 1] } },
        sg: { type: 'stagger', x: 300, y: 120, params: { start: 0.6, length: 1.3, overlap: 0.73, then: 'go on', rest: 0.7, ease: 'overshoot' } },
        ar: { type: 'pointarrange', x: 560, y: 120, params: { seed: 5, colour: [1, 1, 1], state: 0, stateby: 'name', statename: 't' },
          states: [{ name: 'Set', params: { across: 0, down: 0, scatter: 0, sizes: 0, tint: 0 } }, { name: 'Steps', params: { across: -25, down: 80, scatter: 0, sizes: 0, tint: 0 } }, { name: 'Chance', params: { across: 0, down: 0, scatter: 70, sizes: 0.5, tint: 0 } }] },
        ty: { type: 'rendertype', x: 820, y: 120, params: { letters: 'never' } },
        rp: { type: 'renderpoints', x: 820, y: 420, params: { shape: 'disc', grid: 'fine', soft: 0.12 } },
        mo: { type: 'cursor', x: 820, y: 720, params: { radius: 173 } },
        ink: { type: 'trail', x: 1080, y: 120, params: { grid: 'fine', fade: 0.26 } },
        pa: { type: 'trail', x: 1080, y: 420, params: { grid: 'fine', fade: 0.48 } },
        sh: { type: 'key', x: 1080, y: 720, params: { key: 'w' } },
        fi: { type: 'kernel', x: 1340, y: 120, params: { k1: 1, k2: 0.5, code: '// the house green, the echoes in bands of lavender and ink, the letters themselves in ink\nlet echo: f32 = max(0.0, a.x - b.x);\nlet paper: vec3f = vec3f(0.522, 0.769, 0.659);\nlet steps: f32 = 3.0 + floor(k2 * 7.0);\nlet band: f32 = ceil(echo * steps);\nlet ink: vec3f = vec3f(0.031, 0.035, 0.043);\nlet stripe: vec3f = select(vec3f(0.925, 0.886, 0.922), ink, band - 2.0 * floor(band * 0.5) > 0.5);\nlet print: vec3f = mix(paper, stripe, select(0.0, k1, echo > 0.02));\nlet word: vec3f = mix(print, ink, b.w);\nlet track: vec3f = mix(word, vec3f(0.867, 1.0, 0.459), d.x * min(c.x * 2.8, 1.0));\nreturn vec4f(track, 1.0);' } },
        ou: { type: 'output', x: 1600, y: 120 },
      },
      wires: [w('te', 'points', 'sg', 'points'), w('sg', 'out', 'ar', 'points'), w('ar', 'out', 'ty', 'points'), w('ar', 'out', 'rp', 'points'), w('ty', 'out', 'ink', 'source'), w('mo', 'motion', 'ink', 'flow'),
        w('rp', 'out', 'pa', 'source'), w('ink', 'out', 'fi', 'a'), w('ty', 'out', 'fi', 'b'), w('pa', 'out', 'fi', 'c'), w('sh', 'held', 'fi', 'd'), w('fi', 'out', 'ou', 'source')],
    },
  },
  weights: {
    title: 'Stretch and squeeze: a width for every letter',
    // A Stagger starts every letter a little later and the Oscillator makes a wave of that ("wave"). The Render Type makes a
    // width of it, and the other letters of the line make room, so every line is wide in one place and squeezed in another.
    // A Point Attribute marks every second line and a Ramp on that mark gives it the lavender of the house. It needs a font with a width axis (a variable
    // font); this one is Anybody (OFL, see fonts/), and "file" of the Text takes one of your own.
    ledger: { technique: 'width per letter in a wave', ground: 'orange', composition: 'stacked lines', motion: 'wave', input: 'panel' },
    wall: { at: 2.4 },
    // The panel: the words and their two colours, how narrow and how wide, and the wave: how fast, its shape, and the way
    // it runs ("in a direction" makes bands that travel through the lines).
    graph: panelOn({
      format: 2, detail: 'fine', ground: '#ff5c33',
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'STRETCH\nSQUEEZE\nSTRETCH\nSQUEEZE', file: 'fonts/Anybody-Variable.ttf', fit: 'box', width: 96, height: 96, weight: 900, stretch: 'extra expanded', leading: 0.8, colour: [0.0314, 0.0353, 0.0431] } },
        li: { type: 'pointattribute', x: 300, y: 120, name: 'every second line', params: { name: 'odd', from: 'every', every: 2, offset: 1, per: 'line' } },
        lc: { type: 'rampgen', x: 300, y: 300, name: 'its colour', params: { on: 'name', name: 'odd', to: 'colour', interpolation: 'constant', low: [0.0314, 0.0353, 0.0431], high: [0.925, 0.886, 0.922], atHigh: 0.5 } },
        sg: { type: 'stagger', x: 560, y: 120, params: { gives: 'seconds', name: 'sec', length: 3, overlap: 0.1 } },
        wa: { type: 'lfo', x: 820, y: 120, params: { on: 'name', name: 'sec', to: 'name', toname: 'wave', shape: 'sine', speed: 0.3, min: 0, max: 1 } },
        ty: { type: 'rendertype', x: 1080, y: 120, params: { vary: 'width', name: 'wave', width0: 'ultra condensed', width1: 'extra expanded', line: 'keeps its length', pivot: 'baseline' } },
        ou: { type: 'output', x: 1340, y: 120 },
      },
      wires: [w('te', 'points', 'li', 'points'), w('li', 'out', 'lc', 'source'), w('lc', 'out', 'sg', 'points'), w('sg', 'out', 'wa', 'time'), w('wa', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    }, [['te', 'text', { label: 'words', tab: 'Type' }], ['lc', 'low', { label: 'colour', tab: 'Type' }], ['lc', 'high', { label: 'every second line', tab: 'Type' }],
      ['ty', 'width0', { label: 'narrowest', tab: 'Type' }], ['ty', 'width1', { label: 'widest', tab: 'Type' }],
      ['wa', 'speed', { label: 'waves per second', tab: 'Motion' }], ['wa', 'shape', { label: 'wave', tab: 'Motion' }],
      ['sg', 'order', { label: 'the way it runs', tab: 'Motion' }]],
    [['Bands', { order: 'in a direction' }], ['Square', { shape: 'square', speed: 0.25 }], ['Ink', { low: LAVENDER, high: INK }]]),
  },
  louder: {
    title: 'LOUDER: rows of type that swell with the music',
    // Eleven lines of one word. The Kernel makes a direction for every place: it pulls the lines around a middle apart and
    // presses the others together, the harder the louder the music is ("level" of the Audio In on k1). Render Type moves
    // the corners of every letter by it, so the letters themselves get tall or flat and stay sharp. A Point Attribute marks
    // the middle line (the sixth of every eleven) and a Ramp on that mark gives it its lime. Choose a file of your own in the Audio In, or "mic".
    ledger: { technique: 'rows warped by loudness', ground: 'lilac', composition: 'stacked rows', motion: 'swell', input: 'sound' },
    wall: { at: 9.1 },
    graph: {
      format: 2, detail: 'fine', ground: '#bd91d2', duration: 16,
      nodes: {
        au: { type: 'audioin', x: 40, y: 420, params: { src: 'sounds/four-chords-120.mp3' } },
        te: { type: 'text', x: 40, y: 120, params: { text: Array(11).fill('LOUDER').join('\n'), font: 'Anybody, system-ui, sans-serif', fit: 'box', width: 96, height: 98, weight: 900, stretch: 'expanded', leading: 0.8, colour: [0.0314, 0.0353, 0.0431] } },
        li: { type: 'pointattribute', x: 300, y: 120, name: 'the middle line', params: { name: 'mid', from: 'every', every: 11, offset: 5, per: 'line' } },
        lc: { type: 'rampgen', x: 560, y: 300, name: 'its colour', params: { on: 'name', name: 'mid', to: 'colour', interpolation: 'constant', low: [0.0314, 0.0353, 0.0431], high: [0.867, 1.0, 0.459], atHigh: 0.5 } },
        sw: { type: 'kernel', x: 300, y: 420, params: { gives: 'vector', k1: 0.6, k2: 0.5, code: '// where every place moves to. Across: the rows get k2 times as wide. Down: the rows near a middle that wanders get taller and the rest flatter, the more the louder (k1)\nlet size: vec2f = U.view;\nlet v: f32 = clamp(px.y / size.y, 0.0, 1.0);\nlet across: f32 = (px.x - size.x * 0.5) * (1.0 + k2 * 4.0 - 1.0);\nlet loud: f32 = k1 * 24.0;\nlet mid: f32 = 0.5 + 0.14 * sin(t * 0.8);\nlet wide: f32 = 0.11;\nlet first: f32 = tanh(-mid / wide * 1.128);\nlet g: f32 = v + loud * wide * 0.886 * (tanh((v - mid) / wide * 1.128) - first);\nlet all: f32 = 1.0 + loud * wide * 0.886 * (tanh((1.0 - mid) / wide * 1.128) - first);\nreturn vec4f(across, (g / all - v) * size.y, 0.0, 0.0);' } },
        ty: { type: 'rendertype', x: 560, y: 120, params: { grid: 'fine' } },
        ou: { type: 'output', x: 820, y: 120 },
      },
      wires: [w('te', 'points', 'li', 'points'), w('li', 'out', 'lc', 'source'), w('lc', 'out', 'ty', 'points'), { ...w('au', 'level', 'sw', 'p:k1'), range: [0.05, 0.9] }, w('sw', 'out', 'ty', 'move'), w('ty', 'out', 'ou', 'source')],
    },
  },
  spacetype: {
    title: 'Blend Space: one word between five styles, with a block that is a joystick',
    // The Pointer only feels the block "pad" of the Layout ("area"; set it to "frame" for a rectangle you drag yourself), so its
    // "pos" runs from 0 to 1 in there. The Follow makes the way there a glide. Every point of the Blend Space holds a style of
    // the Text: select it, click a point on the plane and change the sliders under it. Render Type draws the letters in the
    // colour of the style. In the studio, switch on Play (M) so that the canvas gets the mouse.
    ledger: { technique: 'blend space of type styles', ground: 'lavender', composition: 'word over a pad', motion: 'glide', input: 'pointer' },
    wall: { at: 2.6, play: '0.3 move 50 80, 0.8 move 30 70, 1.6 move 20 64, 2.3 move 19 63' },
    graph: {
      format: 2, detail: 'fine', ground: '#ece2eb',
      nodes: {
        po: { type: 'pointer', x: 40, y: 80, params: { area: 'block', in: 'pad', outside: 'to rest' } },
        la: { type: 'layout', x: 40, y: 460, params: { rows: 'column\n  top 3\n  row 2\n    pad 1\n    rest 2', gap: 2, pad: 4 } },
        fo: { type: 'follow', version: 2, x: 300, y: 80, params: { mode: 'spring', time: 0.7, bounce: 0.35 } },
        bs: { type: 'blendspace', x: 560, y: 80, params: { places: 'live', points: 'plain 0.5 0.5\nloud 0.5 0\nsmall 1 0.5\nairy 0.5 1\nwarm 0 0.5' } },
        te: { type: 'text', x: 820, y: 80, ports: ['state'], params: { text: 'between', font: 'Anybody, system-ui, sans-serif', y: 32, state: 0 },
          states: [['plain', 24, 500, 0, [0.031, 0.035, 0.043]], ['loud', 30, 900, -0.03, [0.231, 0.357, 1]], ['small', 11, 700, 0.1, [0.031, 0.035, 0.043]], ['airy', 18, 100, 0.4, [0.741, 0.569, 0.824]], ['warm', 27, 800, -0.02, [0.773, 0.58, 0.463]]].map(([name, size, weight, tracking, colour]) => ({ name, params: { size, weight, tracking, colour } })) },
        ty: { type: 'rendertype', x: 1080, y: 80 },
        fr: { type: 'shape', x: 560, y: 380, params: { shape: 'box', in: 'pad', fit: 'fill', width: 100, height: 100, round: 0.1 } },
        pl: { type: 'colour', x: 560, y: 620, params: { colour: [0.925, 0.886, 0.922] } }, pk: { type: 'colour', x: 560, y: 760, params: { colour: [0.031, 0.035, 0.043] } },
        pd: { type: 'mix', x: 820, y: 460 },
        dt: { type: 'shape', x: 820, y: 620, params: { width: 7, height: 7 } }, li: { type: 'colour', x: 820, y: 760, params: { colour: [0.867, 1, 0.459] } }, dm: { type: 'mix', x: 1080, y: 460 },
        b1: { type: 'blend', x: 1340, y: 200, params: { mode: 'over' } }, ou: { type: 'output', x: 1600, y: 200 },
      },
      wires: [w('po', 'pos', 'fo', 'source'), w('fo', 'out', 'bs', 'pos'), w('bs', 'state', 'te', 'p:state'), w('te', 'points', 'ty', 'points'), w('pl', 'out', 'pd', 'a'), w('pk', 'out', 'pd', 'b'), w('fr', 'out', 'pd', 'by'),
        { ...w('po', 'x', 'dt', 'p:x'), range: [4, 32] }, { ...w('po', 'y', 'dt', 'p:y'), range: [63, 93] }, w('pd', 'out', 'dm', 'a'), w('li', 'out', 'dm', 'b'), w('dt', 'out', 'dm', 'by'), w('dm', 'out', 'b1', 'a'), w('ty', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  guest: {
    title: 'Type your name: letters that fill the screen',
    // The Text has a name under "field". Switch on Play (M), click the word and type: whatever is typed fills the screen
    // ("fit: box"), and a wave of weight runs through it, from thin to black (Stagger and Render Type, "vary: weight").
    // Every other Text that says {name} says the same name.
    ledger: { technique: 'a field that visitors type', ground: 'lime', composition: 'full frame', motion: 'weight wave', input: 'keyboard' },
    wall: { at: 1.1 },
    graph: {
      format: 2, detail: 'fine', ground: '#ddff75',
      nodes: {
        fi: { type: 'text', x: 40, y: 60, params: { text: 'your name', field: 'name', font: 'Anybody, system-ui, sans-serif', fit: 'box', width: 94, height: 86, weight: 800, leading: 0.9, colour: [0.0314, 0.0353, 0.0431] } },
        sg: { type: 'stagger', x: 300, y: 60, params: { length: 2.2, overlap: 0.8, ease: 'smooth', then: 'back and again', rest: 0.2 } },
        ty: { type: 'rendertype', x: 560, y: 60, params: { vary: 'weight', weight0: 900, weight1: 150, pivot: 'baseline' } },
        ou: { type: 'output', x: 820, y: 60 },
      },
      wires: [w('fi', 'points', 'sg', 'points'), w('sg', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  countdown: {
    title: 'Countdown: digits that stretch on every tick',
    // "left" of the Time counts down to "moment": a time such as 18:00, or a day and a time. {a:HH:mm:ss} writes seconds as
    // a clock. The Math keeps the part of a second, so the Stagger plays again on every tick, from the last digit to the
    // first, and the Render Type makes a width of it: wide at the tick, squeezed a moment later.
    ledger: { technique: 'clock digits that stretch per tick', ground: 'sand', composition: 'one line', motion: 'tick', input: 'clock' },
    wall: { at: 3.2 },
    graph: {
      format: 2, detail: 'fine', ground: '#e1bd91',
      nodes: {
        ti: { type: 'time', x: 40, y: 60, params: { moment: '2027-01-01 00:00', starts: '2026-12-31 23:59:20' } },
        fr: { type: 'math', x: 40, y: 300, params: { op: 'expression', expr: 'a - floor(a)' } },
        te: { type: 'text', x: 300, y: 60, params: { text: '{a:HH:mm:ss}', font: 'Anybody, system-ui, sans-serif', fit: 'width', width: 74, weight: 900, colour: [0.0314, 0.0353, 0.0431] } },
        sg: { type: 'stagger', x: 560, y: 60, params: { order: 'backward', length: 0.8, overlap: 0.55, ease: 'overshoot' } },
        ty: { type: 'rendertype', x: 820, y: 60, params: { vary: 'width', width0: 'extra expanded', width1: 'normal', room: 1, pivot: 'baseline' } },
        ou: { type: 'output', x: 1080, y: 60 },
      },
      wires: [w('ti', 'left', 'te', 'a'), w('ti', 'out', 'fr', 'a'), w('fr', 'out', 'sg', 'time'), w('te', 'points', 'sg', 'points'), w('sg', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  hanging: {
    title: 'Letters on cords, heavy and swinging',
    // At rest the letters hang where the Text has them, each on a cord tied above it. The wind swings them, and so does the
    // mouse (Play, M). "gravity" makes them heavy, "length" the cords long.
    ledger: { technique: 'letters on cords', ground: 'blue', composition: 'hanging row', motion: 'sway', input: 'pointer' },
    wall: { at: 3 },
    graph: {
      format: 2, detail: 'fine', ground: '#3b5bff',
      nodes: {
        t: { type: 'text', x: 40, y: 60, params: { text: 'HANG ON', font: 'Anybody, system-ui, sans-serif', size: 27, weight: 900, y: 64, width: 98, colour: [0.925, 0.886, 0.922] } },
        m: { type: 'pointer', x: 40, y: 300 },
        h: { type: 'hangingletters', x: 300, y: 60, params: { length: 380, wind: 0.4, gravity: 1.8, thick: 3 } },
        o: { type: 'output', x: 560, y: 60 },
      },
      wires: [w('t', 'points', 'h', 'points'), w('m', 'motion', 'h', 'push'), w('h', 'out', 'o', 'source')],
    },
  },
};
