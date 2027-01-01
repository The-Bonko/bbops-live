// bbops live studio — Retired examples: not in the list any more, kept as test graphs (tools/test.mjs example:<name>).
// The list of all examples is made in ../examples.js.

import { w, TICK } from './shared.js';

export const EXAMPLES = {
  start: {
    title: 'Text on a shape',
    // Retired in December 2026 (the studio now opens on rings); kept because many tests build on it (graph:start).
    // What an empty canvas starts with: a shape filled with noise, real text
    // on top, and a soft glow made from the shape of its letters.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape', x: 40, y: 40, params: { shape: 'circle', width: 62, height: 62, edge: 2 } },
        n2: { type: 'noise', x: 40, y: 250, params: { scale: 180, speed: 0.25, detail: 0.6 } },
        n3: { type: 'math', x: 240, y: 120, params: { op: 'multiply' } },
        n4: { type: 'text', x: 40, y: 380, params: { text: 'bbops live', size: 15, weight: 800, tracking: -0.02, letters: 'always' } },
        n5: { type: 'blur', x: 240, y: 380, params: { radius: 14 } },
        n6: { type: 'math', x: 440, y: 200, params: { op: 'add' } },
        n7: { type: 'ramp', x: 640, y: 200, params: { low: [0, 0, 0], high: [1.0, 0.45, 0.2] } },
        n9: { type: 'light', x: 840, y: 200, params: { gain: 1.2 } },
        n8: { type: 'output', x: 1040, y: 200 },
      },
      wires: [
        w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n4', 'out', 'n5', 'source'),
        w('n3', 'out', 'n6', 'a'), w('n5', 'out', 'n6', 'b'), w('n6', 'out', 'n7', 'source'), w('n7', 'out', 'n9', 'source'), w('n9', 'out', 'n8', 'source'),
      ],
    },
  },
  waves: {
    title: 'Waves around text',
    // A wave leaves a small dot every few seconds and travels over the canvas.
    // The letters are slow ground: the wave bends around them and seeps in.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape', x: 40, y: 40, params: { shape: 'circle', width: 4, height: 4, x: 50, y: 82 } },
        n2: { type: 'text', x: 40, y: 250, params: { text: 'waves', size: 20, weight: 800, letters: 'always' } },
        n3: { type: 'remap', x: 240, y: 250, params: { toLow: 1, toHigh: 7 } },
        n4: { type: 'distance', x: 440, y: 120 },
        n5: { type: 'wave', x: 640, y: 120, params: { period: 3, speed: 240 } },
        n6: { type: 'ramp', x: 840, y: 60, params: { low: [0, 0, 0], high: [1.0, 0.62, 0.3] } },
        n7: { type: 'ramp', x: 840, y: 250, params: { low: [0, 0, 0], high: [0.09, 0.2, 0.54] } },
        n8: { type: 'math', x: 1040, y: 120, params: { op: 'add' } },
        n9: { type: 'light', x: 1240, y: 120 },
        n10: { type: 'output', x: 1440, y: 120 },
      },
      wires: [
        w('n1', 'out', 'n4', 'seed'), w('n2', 'out', 'n3', 'source'), w('n3', 'out', 'n4', 'cost'),
        w('n4', 'distance', 'n5', 'distance'), w('n5', 'front', 'n6', 'source'), w('n5', 'trail', 'n7', 'source'),
        w('n6', 'out', 'n8', 'a'), w('n7', 'out', 'n8', 'b'), w('n8', 'out', 'n9', 'source'), w('n9', 'out', 'n10', 'source'),
      ],
    },
  },
  routemenu: {
    title: 'Route: wires that run to the button you choose',
    // The goal is a button. Point Buttons writes "on" on every button, and a Point Style leaves out the ones that are
    // off: what is left is the seed of the Distance. "on" swings like a spring, and a seed that changes its size moves
    // the lines, so this Point Style goes from nothing to everything at once ("low" and "high" almost the same), and
    // the buttons grow and change colour in two Point Styles of their own, beside the seed. A click on a button lets
    // the lines grow again, out of the new goal, and pulses run along them to it. Ways in 8 directions, with corners.
    graph: {
      format: 2,
      nodes: {
        pp: { type: 'pattern', x: 40, y: 40, params: { pattern: 'line', count: 5, width: 130, y: 78, size: 26, colour: [0.25, 0.4, 0.85] } },
        bt: { type: 'pointbuttons', x: 300, y: 40, params: { start: 2, grow: 0, dip: 0, tint: 0 } },
        co: { type: 'pointstyle', x: 820, y: 40, params: { by: 'name', name: 'on', tint: 1 } },
        ho: { type: 'pointstyle', x: 560, y: 40, params: { by: 'name', name: 'hover', size: 1.2 } },
        on: { type: 'pointstyle', x: 560, y: 260, params: { by: 'name', name: 'on', low: 0.45, high: 0.44, beyond: 'stop', size: 0 } },
        r1: { type: 'renderpoints', x: 820, y: 260, params: { gain: 4 } },
        no: { type: 'noise', x: 560, y: 500, params: { scale: 140, speed: 0 } },
        re: { type: 'remap', x: 820, y: 500, params: { toLow: 1, toHigh: 6 } },
        di: { type: 'distance', x: 1080, y: 320, params: { method: 'fast', directions: '8' } },
        sc: { type: 'pattern', x: 1080, y: 560, params: { pattern: 'line', count: 40, width: 170, y: 6 } },
        ro: { type: 'route', x: 1340, y: 320, params: { directions: '8', grow: 'from the goal', size: 1.5, gap: 4, points: '512', colour: [0.5, 0.7, 1.0] }, ports: ['progress'] },
        r2: { type: 'renderlines', x: 1600, y: 320, params: { width: 1.3, pattern: 'pulse', dash: 90, gap: 110, rest: 0.3, speed: 220, vary: 1 } },
        r3: { type: 'renderpoints', x: 1080, y: 40, params: { blend: 'over' } },
        bl: { type: 'blend', x: 1860, y: 160 },
        out: { type: 'output', x: 2120, y: 160 },
      },
      wires: [
        w('pp', 'out', 'bt', 'points'), w('bt', 'out', 'on', 'points'), w('on', 'out', 'r1', 'points'), w('r1', 'out', 'di', 'seed'),
        w('no', 'out', 're', 'source'), w('re', 'out', 'di', 'cost'), w('di', 'distance', 'ro', 'distance'), w('sc', 'out', 'ro', 'starts'),
        w('ro', 'out', 'r2', 'points'), w('bt', 'out', 'ho', 'points'), w('ho', 'out', 'co', 'points'), w('co', 'out', 'r3', 'points'), { ...w('bt', 'click', 'ro', 'p:progress'), range: [-0.15, 0.85] }, w('r2', 'out', 'bl', 'a'), w('r3', 'out', 'bl', 'b'), w('bl', 'out', 'out', 'source'),
      ],
    },
  },
  menupoints: {
    title: 'Menu: every choice is a point',
    // The same node with points in "places": seven points on an ellipse, one for every choice. Behind it "open" says how
    // large a point is, so the ones that are folded in are not there, "hover" makes it larger and "on" colours it.
    graph: {
      format: 2,
      nodes: {
        pp: { type: 'pattern', x: 40, y: 200, params: { pattern: 'circle', count: 7, width: 110, height: 62, size: 60, colour: [0.16, 0.19, 0.24] } },
        mn: { type: 'menu', x: 300, y: 200, params: { items: 'Home\nWork\n  Smoke\n  Water\n  Light\nAbout\nContact', size: 3.4, after: 'stay open', glide: 0.4 } },
        op: { type: 'pointstyle', x: 560, y: 200, params: { by: 'name', name: 'open', size: 0, low: 1, high: 0, beyond: 'stop' } },
        ho: { type: 'pointstyle', x: 820, y: 200, params: { by: 'name', name: 'hover', size: 1.35 } },
        on: { type: 'pointstyle', x: 1080, y: 200, params: { by: 'name', name: 'on', tint: 1, colour: [0.2, 0.28, 0.12] } },
        rp: { type: 'renderpoints', x: 1340, y: 200, params: { blend: 'over' } },
        out: { type: 'output', x: 1600, y: 200 },
      },
      wires: [w('pp', 'out', 'mn', 'places'), w('mn', 'out', 'op', 'points'), w('op', 'out', 'ho', 'points'), w('ho', 'out', 'on', 'points'), w('on', 'out', 'rp', 'points'), w('rp', 'out', 'out', 'source')],
    },
  },
  scenes: {
    title: 'Scenes: three pictures behind a menu',
    // Three buttons choose between three scenes: "chosen" of the Point Buttons goes into "pick" of the Scenes. Only the
    // scene in view is worked out; during a change both are, and a Noise on "pattern" says where the new one comes
    // first. The smoke of the second scene starts again every time it comes into view. The circle of the third grows
    // at every entry: its Keys count on "age2", the seconds since that scene came in. The buttons lie on top of all.
    graph: {
      format: 2,
      nodes: {
        pp: { type: 'pattern', x: 40, y: 40, params: { pattern: 'line', count: 3, width: 40, y: 90, size: 22, colour: [0.35, 0.4, 0.5] } },
        bt: { type: 'pointbuttons', x: 300, y: 40, params: { start: 0 } },
        rp: { type: 'renderpoints', x: 1600, y: 40, params: { blend: 'over' } },
        n1: { type: 'noise', x: 40, y: 260, params: { scale: 260, speed: 0.15, detail: 0.6 } },
        r1: { type: 'rampgen', x: 300, y: 260, params: { stops: '3', low: [0.02, 0.03, 0.1], colour1: [0.1, 0.35, 0.55], at1: 0.5, high: [1.0, 0.75, 0.45] } },
        n2: { type: 'noise', x: 40, y: 480, params: { scale: 120, speed: 0.4 } },
        c2: { type: 'compare', x: 300, y: 480, params: { value: 0.68, softness: 0.06 } },
        s2: { type: 'slope', x: 300, y: 700, params: { mode: 'curl', reach: 12, gain: 150 } },
        t2: { type: 'trail', x: 560, y: 480, params: { mode: 'brightest', fade: 4 } },
        r2: { type: 'rampgen', x: 820, y: 480, params: { low: [0, 0, 0.02], high: [0.75, 0.45, 1.0] } },
        ky: { type: 'keys', x: 560, y: 700, keys: { value: [{ f: 0, v: 2, to: 'ease out' }, { f: 60, v: 55 }] } },
        s3: { type: 'shape', x: 820, y: 700, params: { shape: 'circle', edge: 2 }, ports: ['width', 'height'] },
        r3: { type: 'rampgen', x: 1080, y: 700, params: { low: [0.05, 0.02, 0.02], high: [1.0, 0.45, 0.2] } },
        no: { type: 'noise', x: 820, y: 940, params: { scale: 160, speed: 0, detail: 0.6 } },
        sc: { type: 'scenes', x: 1340, y: 300, params: { transition: 'fade', duration: 0.8, soft: 0.2, names: 'clouds, smoke, sun' }, ports: ['pick'] },
        bl: { type: 'blend', x: 1860, y: 200 },
        out: { type: 'output', x: 2120, y: 200 },
      },
      wires: [
        w('pp', 'out', 'bt', 'points'), w('bt', 'out', 'rp', 'points'), w('bt', 'chosen', 'sc', 'p:pick'),
        w('n1', 'out', 'r1', 'source'), w('r1', 'out', 'sc', 'scene0'),
        w('n2', 'out', 'c2', 'source'), w('n2', 'out', 's2', 'source'), w('c2', 'out', 't2', 'source'), w('s2', 'out', 't2', 'flow'), w('t2', 'out', 'r2', 'source'), w('r2', 'out', 'sc', 'scene1'),
        w('sc', 'age2', 'ky', 'time'), w('ky', 'out', 's3', 'p:width'), w('ky', 'out', 's3', 'p:height'), w('s3', 'out', 'r3', 'source'), w('r3', 'out', 'sc', 'scene2'),
        w('no', 'out', 'sc', 'pattern'), w('sc', 'out', 'bl', 'a'), w('rp', 'out', 'bl', 'b'), w('bl', 'out', 'out', 'source'),
      ],
    },
  },
  stream: {
    title: 'Ink in a stream',
    // Ink wells up where a slow noise is high, drifts along a stream made
    // from the curl of another noise, fades, and stays off the letters.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'noise', x: 40, y: 40, params: { scale: 260, speed: 0.05, detail: 0.5 } },
        n2: { type: 'slope', x: 240, y: 40, params: { mode: 'curl', reach: 12, gain: 150 } },
        n3: { type: 'noise', x: 40, y: 250, params: { scale: 110, speed: 0.35 } },
        n4: { type: 'compare', x: 240, y: 250, params: { value: 0.7, softness: 0.08 } },
        n5: { type: 'trail', x: 440, y: 120, params: { mode: 'brightest', fade: 5 } },
        n6: { type: 'text', x: 240, y: 460, params: { text: 'ink', size: 24, weight: 800, letters: 'always' } },
        n7: { type: 'blur', x: 440, y: 460, params: { radius: 8 } },
        n8: { type: 'math', x: 640, y: 120, params: { op: 'cut' } },
        n9: { type: 'ramp', x: 840, y: 120, params: { low: [0, 0, 0], high: [0.35, 0.7, 1.0] } },
        n10: { type: 'light', x: 1040, y: 120 },
        n11: { type: 'output', x: 1240, y: 120 },
      },
      wires: [
        w('n1', 'out', 'n2', 'source'), w('n3', 'out', 'n4', 'source'), w('n4', 'out', 'n5', 'source'), w('n2', 'out', 'n5', 'flow'),
        w('n6', 'out', 'n7', 'source'), w('n5', 'out', 'n8', 'a'), w('n7', 'out', 'n8', 'b'),
        w('n8', 'out', 'n9', 'source'), w('n9', 'out', 'n10', 'source'), w('n10', 'out', 'n11', 'source'),
      ],
    },
  },
  plume: {
    title: 'Smoke, simple: one source and one collider',
    // The flow itself, with nothing else: smoke wells up from a small circle and goes around a ball.
    // Drag either of them on the canvas, or switch on Play (M) and stir with the mouse.
    graph: {
      format: 2, ui: { v: 2 }, // the places below are as drawn
      nodes: {
        source: { type: 'shape', x: 40, y: 60, params: { shape: 'circle', x: 50, y: 90, width: 16, height: 16, edge: 20 } },
        ball: { type: 'shape', x: 40, y: 280, params: { shape: 'circle', x: 51, y: 45, width: 26, height: 26, edge: 2 } },
        smoke: { type: 'smoke', x: 340, y: 60 },
        both: { type: 'blend', x: 640, y: 60, params: { amount: 0.3 } },
        out: { type: 'output', x: 940, y: 60 },
      },
      wires: [
        w('source', 'out', 'smoke', 'source'), w('ball', 'out', 'smoke', 'walls'), w('smoke', 'smoke', 'both', 'a'), w('ball', 'out', 'both', 'b'), w('both', 'out', 'out', 'source'),
      ],
    },
  },
  points: {
    title: 'Points on a sphere, with a Camera',
    // Points are a second kind of thing on a wire, next to pictures: a Point
    // Pattern makes them, a Camera looks at them from the side (a Time keeps it
    // turning), and Render Points draws them into a picture.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 120, params: { pattern: 'sphere', count: 3000, width: 70, height: 70, size: 2.5, colour: [1.0, 0.72, 0.4] } },
        t1: { type: 'time', x: 40, y: 320, params: { speed: 20 } },
        n2: { type: 'cameraview', x: 300, y: 120, params: { tilt: 22, distance: 160 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 120, params: { shape: 'glow', gain: 1.4 } },
        n4: { type: 'output', x: 820, y: 120 },
      },
      wires: [w('n1', 'out', 'n3', 'points'), w('t1', 'out', 'n2', 'p:turn'), w('n2', 'out', 'n3', 'camera'), w('n3', 'out', 'n4', 'source')],
    },
  },
  sine: {
    title: 'Points: a wave (Function and Ramp on points)',
    // An Adjust node does its sum on one number of every point when Points go into it. The Function reads
    // how far to the right a point is ("on: x"), makes a sine of it and pushes the point up ("to: push
    // height"); Time moves the phase. The Ramp then reads that height and gives each point a colour.
    // Try "on" of the Function: y, row or random.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern', x: 40, y: 120, params: { pattern: 'grid', columns: 110, rows: 60, width: 105, height: 70, size: 2.2 } },
        t1: { type: 'time', x: 40, y: 360, params: { speed: -0.3 } },
        fu: { type: 'function', x: 300, y: 120, params: { on: 'x', unit: 400, mode: 'sin', low: 1, to: 'push height', tounit: 120 }, ports: ['high'] },
        ra: { type: 'rampgen', x: 560, y: 120, params: { on: 'height', unit: 120, to: 'colour', stops: '3', low: [0.1, 0.2, 0.9], colour1: [0.9, 0.2, 0.5], at1: 0.5, high: [1.0, 0.9, 0.4] } },
        ca: { type: 'cameraview', x: 560, y: 360, params: { tilt: 50, distance: 230 } },
        rp: { type: 'renderpoints', x: 820, y: 120, params: { blend: 'over' } },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('n1', 'out', 'fu', 'source'), w('t1', 'out', 'fu', 'p:high'), w('fu', 'out', 'ra', 'source'), w('ra', 'out', 'rp', 'points'), w('ca', 'out', 'rp', 'camera'), w('rp', 'out', 'ou', 'source')],
    },
  },
  bumps: {
    title: 'Points: a sphere with bumps (along the normal)',
    // Every point of a Point Pattern 3D knows which way it faces outwards: its normal. A Point Effector
    // with "along: normal" pushes each point that way, as far as the Noise says at its place, so the
    // sphere gets bumps instead of being pressed flat towards you. Try "along" on the Point Effector.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 120, params: { pattern: 'sphere', count: 9000, width: 60, height: 60, size: 1.6, colour: [1.0, 0.72, 0.4] } },
        no: { type: 'noise', x: 40, y: 330, params: { scale: 140, speed: 0.4 } },
        ef: { type: 'effector', x: 300, y: 120, params: { along: 'normal', height: 90 } },
        t1: { type: 'time', x: 300, y: 380, params: { speed: 14 } },
        n2: { type: 'cameraview', x: 560, y: 330, params: { tilt: 18, distance: 170 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 120, params: { shape: 'glow', gain: 1.2 } },
        n4: { type: 'output', x: 820, y: 120 },
      },
      wires: [w('n1', 'out', 'ef', 'points'), w('no', 'out', 'ef', 'lift'), w('ef', 'out', 'n3', 'points'), w('t1', 'out', 'n2', 'p:turn'), w('n2', 'out', 'n3', 'camera'), w('n3', 'out', 'n4', 'source')],
    },
  },
  rough: {
    title: 'Points: a rough edge (Point Jitter)',
    // Points on Edge gives a fine line. A Point Jitter roughens it: "random" moves every point by itself,
    // "noise" lets points near each other move together so the line waves. "along: normal" keeps the
    // movement across the edge, in and out of the letters.
    graph: {
      format: 2,
      nodes: {
        tx: { type: 'text', x: 40, y: 120, params: { text: 'rough', size: 30, weight: 800, show: 0 } },
        ed: { type: 'edgepoints', x: 300, y: 120, params: { count: 30000, size: 1.1 } },
        j1: { type: 'pointjitter', x: 560, y: 120, params: { amount: 10, along: 'normal' } },
        j2: { type: 'pointjitter', x: 820, y: 120, params: { amount: 14, mode: 'noise', scale: 90, speed: 0.6 } },
        rp: { type: 'renderpoints', x: 1080, y: 120, params: { gain: 0.5 } },
        ou: { type: 'output', x: 1340, y: 120 },
      },
      wires: [w('tx', 'out', 'ed', 'source'), w('ed', 'out', 'j1', 'points'), w('j1', 'out', 'j2', 'points'), w('j2', 'out', 'rp', 'points'), w('rp', 'out', 'ou', 'source')],
    },
  },
  swirl: {
    title: 'Points: noise in space (Point Noise)',
    // A ball of points, each pushed by a noise read at its own place in space: x, y and z, no picture in between.
    // Click Point Noise and try the other types; "amount" pushes further, "scale" makes larger swirls.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 120, params: { pattern: 'sphere', count: 40000, width: 62, height: 62, size: 1, colour: [0.5, 0.78, 1.0] } },
        pn: { type: 'pointnoise', x: 300, y: 120, params: { type: 'warped curl', amount: 70, scale: 260, speed: 0.25 } },
        t1: { type: 'time', x: 300, y: 520, params: { speed: 10 } },
        n2: { type: 'cameraview', x: 560, y: 330, params: { tilt: 12, distance: 170 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 120, params: { shape: 'glow', gain: 0.9 } },
        n4: { type: 'output', x: 820, y: 120 },
      },
      wires: [w('n1', 'out', 'pn', 'points'), w('pn', 'out', 'n3', 'points'), w('t1', 'out', 'n2', 'p:turn'), w('n2', 'out', 'n3', 'camera'), w('n3', 'out', 'n4', 'source')],
    },
  },
  curlsmoke: {
    title: 'Points with memory: smoke that curls around a shape',
    // Points rise from below through a warped curl (the Noise section of Point Force) and slide around a disc
    // (Point Collide, flat: the disc stands through the whole depth). Point Style colours them by age.
    // Try "noise", "push", "nscale" and "nwarp" on the Point Force, and "drag" on Points End.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 65536, x: 50, y: 102, width: 18, height: 3, depth: 10, size: 1.1, colour: [1.0, 0.62, 0.34] } },
        n2: { type: 'pointsbegin', x: 300, y: 80, block: 'n6', params: { count: 65536, life: 6.5 } },
        n3: { type: 'pointforce', x: 560, y: 80, params: { y: -600, noise: 'warped curl', push: 320, nscale: 230, nspeed: 0.2 } },
        n4: { type: 'shape', x: 560, y: 320, params: { shape: 'circle', x: 50, y: 46, width: 26, height: 26 } },
        n5: { type: 'pointcollide', x: 820, y: 80, params: { bounce: 0, slide: 1, margin: 3 } },
        n6: { type: 'pointsend', x: 1080, y: 80, params: { drag: 4, fade: 0.25 } },
        n7: { type: 'pointstyle', x: 1340, y: 80, params: { by: 'age', low: 0.1, high: 0.8, colour: [0.3, 0.5, 1.0], tint: 1, size: 1.3 } },
        n8: { type: 'renderpoints', x: 1600, y: 80, params: { shape: 'glow', gain: 1.1 } },
        n9: { type: 'output', x: 1860, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'points'), w('n3', 'out', 'n5', 'points'), w('n4', 'distance', 'n5', 'distance'),
        w('n5', 'out', 'n6', 'points'), w('n6', 'out', 'n7', 'points'), w('n7', 'out', 'n8', 'points'), w('n8', 'out', 'n9', 'source')],
    },
  },
  landscape: {
    title: 'Points: a landscape from noise',
    // A grid of points, lifted by a Noise (Point Effector, lift) and coloured
    // by the same Noise through a Colour ramp. A Camera looks at it from above
    // and turns slowly.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern', x: 40, y: 80, params: { columns: 120, rows: 80, width: 150, height: 100, size: 1.6 } },
        n2: { type: 'noise', x: 40, y: 280, params: { scale: 260, speed: 0.25, detail: 0.5 } },
        n3: { type: 'ramp', x: 300, y: 420, params: { stops: '4', low: [0.02, 0.05, 0.25], colour1: [0.1, 0.5, 0.7], at1: 0.4, colour2: [1.0, 0.6, 0.25], at2: 0.7, high: [1.0, 0.95, 0.8] } },
        n4: { type: 'effector', x: 300, y: 80, params: { height: 260 } },
        t1: { type: 'time', x: 300, y: 620, params: { speed: 6 } },
        n5: { type: 'cameraview', x: 560, y: 80, params: { tilt: 58, distance: 170, zoom: 1.1, fog: 0.7 }, ports: ['turn'] },
        n6: { type: 'renderpoints', x: 820, y: 80, params: { gain: 1.2 } },
        n7: { type: 'output', x: 1080, y: 80 },
      },
      wires: [
        w('n1', 'out', 'n4', 'points'), w('n2', 'out', 'n4', 'lift'), w('n2', 'out', 'n3', 'source'), w('n3', 'out', 'n4', 'colour'),
        w('n4', 'out', 'n6', 'points'), w('t1', 'out', 'n5', 'p:turn'), w('n5', 'out', 'n6', 'camera'), w('n6', 'out', 'n7', 'source'),
      ],
    },
  },
  orbit: {
    title: 'Time on a parameter',
    // A wire into a parameter: one Time turns the dot around the middle
    // (Transform, turn), another walks its colour round the wheel (HSV Adjust,
    // hue). The block keeps what the dot left behind, so it never stands still.
    graph: {
      format: 2,
      nodes: {
        t1: { type: 'time', x: 40, y: 560, params: { speed: 70 } },
        t2: { type: 'time', x: 300, y: 700, params: { speed: 45 } },
        n1: { type: 'shape', x: 40, y: 330, params: { x: 74, width: 9, height: 9, edge: 6 } },
        n2: { type: 'transform', x: 300, y: 330, ports: ['turn'] },
        n3: { type: 'colour', x: 300, y: 560, params: { colour: [1.0, 0.45, 0.2] } },
        n4: { type: 'hsv', x: 560, y: 560, ports: ['hue'] },
        n5: { type: 'math', x: 820, y: 400, params: { op: 'multiply' } },
        n6: { type: 'blockbegin', x: 300, y: 80, block: 'n10' },
        n7: { type: 'transform', x: 560, y: 80, params: { scale: 1.012 } },
        n8: { type: 'math', x: 820, y: 80, params: { op: 'multiply', value: 0.972 } },
        n9: { type: 'blend', x: 1080, y: 80, params: { mode: 'max' } },
        n10: { type: 'blockend', x: 1340, y: 80 },
        n11: { type: 'output', x: 1600, y: 80 },
      },
      wires: [
        w('n1', 'out', 'n2', 'source'), w('t1', 'out', 'n2', 'p:turn'),
        w('n3', 'out', 'n4', 'source'), w('t2', 'out', 'n4', 'p:hue'),
        w('n2', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'),
        w('n6', 'out', 'n7', 'source'), w('n7', 'out', 'n8', 'a'), w('n8', 'out', 'n9', 'a'), w('n5', 'out', 'n9', 'b'),
        w('n9', 'out', 'n10', 'source'), w('n10', 'out', 'n11', 'source'),
      ],
    },
  },
  buttons: {
    title: 'Interaction: buttons on points (a menu)',
    // One of everything, however many buttons: a Point Pattern says where they are (set "count" to
    // 3 or to 30), one Point Buttons feels the pointer on all of them, and one Shape is both the area
    // of a button and its picture (Render Points draws it at every point, as a stamp). "chosen" is the
    // number of the button that is on; here it turns the colour of the background.
    graph: {
      format: 2,
      nodes: {
        pp: { type: 'pattern', x: 40, y: 40, params: { pattern: 'line', count: 5, width: 110, size: 44, colour: [0.25, 0.4, 0.85] } },
        sh: { type: 'shape', x: 40, y: 260, params: { shape: 'box', width: 80, height: 80, round: 0.3, edge: 6 } },
        bt: { type: 'pointbuttons', x: 300, y: 100, params: { start: 0 } },
        rp: { type: 'renderpoints', x: 560, y: 100, params: { shape: 'stamp', blend: 'over' } },
        fo: { type: 'follow', x: 560, y: 300, params: { time: 0.4 } },
        co: { type: 'colour', x: 560, y: 400, params: { colour: [0.2, 0.06, 0.05] } },
        hv: { type: 'hsv', x: 780, y: 340, ports: ['hue'] },
        bl: { type: 'blend', x: 1000, y: 160 },
        out: { type: 'output', x: 1220, y: 160 },
      },
      wires: [
        w('pp', 'out', 'bt', 'points'), w('sh', 'out', 'bt', 'area'), w('bt', 'out', 'rp', 'points'), w('sh', 'out', 'rp', 'stamp'),
        w('bt', 'chosen', 'fo', 'source'), { ...w('fo', 'out', 'hv', 'p:hue'), range: [0, 60] }, w('co', 'out', 'hv', 'source'),
        w('hv', 'out', 'bl', 'a'), w('rp', 'out', 'bl', 'b'), w('bl', 'out', 'out', 'source'),
      ],
    },
  },
  balls: {
    title: 'Points lit as small spheres',
    // Render Points gives the surface of its points beside the picture: "depth" and "normal". Shade lights that
    // with lamps that hang in space (drag them on the canvas, their z is in front of the canvas). The Shade looks
    // through the Camera of the points by itself. Set "blend" of Render Points to "depth", so the nearest covers.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'ball', count: 700, width: 62, height: 62, depth: 62, size: 13, colour: [1.0, 0.5, 0.28] } },
        n2: { type: 'pointnoise', x: 300, y: 80, params: { amount: 25, scale: 260 } },
        t1: { type: 'time', x: 40, y: 420, params: { speed: 12 } },
        c1: { type: 'cameraview', x: 300, y: 420, params: { tilt: 15, distance: 170, fog: 0 }, ports: ['turn'] },
        n3: { type: 'renderpoints', x: 560, y: 80, params: { blend: 'depth', soft: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 420, params: { x: 25, y: 20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 2 } },
        l2: { type: 'lightsrc', x: 820, y: 420, params: { x: 85, y: 75, height: 20, radius: 60, colour: [0.35, 0.5, 1.0], intensity: 1.6 } },
        n4: { type: 'shade', x: 1080, y: 80, params: { gloss: 0.8, rough: 0.3, ambient: 0.12 } },
        n5: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'points'), w('n2', 'out', 'n3', 'points'), w('t1', 'out', 'c1', 'p:turn'), w('c1', 'out', 'n3', 'camera'),
        w('n3', 'out', 'n4', 'source'), w('n3', 'depth', 'n4', 'depth'), w('n3', 'normal', 'n4', 'normal'),
        w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n4', 'light'), w('n4', 'out', 'n5', 'source')],
    },
  },
  liquid: {
    title: 'Fluid Surface: points become a liquid',
    // Any points will do: here a ball of them, pushed around by a noise in space. Fluid Surface draws a ball at every
    // point and melts those into one skin. The picture in "behind" is seen through it, and the Blend lays it over that
    // same picture. Select it and press I to see the small nodes inside.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'ball', count: 3000, width: 58, height: 58, depth: 58, size: 11, colour: [0.25, 0.7, 0.95] } },
        n2: { type: 'pointnoise', x: 300, y: 80, params: { amount: 45, scale: 300 } },
        c1: { type: 'cameraview', x: 300, y: 300, params: { turn: 20, tilt: 10, distance: 200, fog: 0 } },
        l1: { type: 'lightsrc', x: 300, y: 520, params: { x: 25, y: 12, height: 70, radius: 120, colour: [1.0, 0.95, 0.85], intensity: 2 } },
        n3: { type: 'stripes', x: 300, y: 740 },
        n4: { type: 'fluidsurface', x: 560, y: 80, params: { tone: 'film' } },
        n5: { type: 'blend', x: 820, y: 300 },
        n6: { type: 'output', x: 1080, y: 300 },
      },
      wires: [w('n1', 'out', 'n2', 'points'), w('n2', 'out', 'n4', 'points'), w('c1', 'out', 'n4', 'camera'), w('l1', 'light', 'n4', 'light'),
        w('n3', 'out', 'n4', 'behind'), w('n3', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'), w('n5', 'out', 'n6', 'source')],
    },
  },
  onelight: {
    title: 'One light: a liquid and balls on one Shade',
    // The "surface" of a Fluid Surface and of a Render Points is what it looks like without its light. Both go into one
    // Shade, so the same lamp lights them together, the nearest covers, and you see the balls and the picture in "behind" through the liquid.
    // Put a Surface in one of those wires to give it a look of its own. Drag the lamp on the canvas: it lights both.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 90, width: 46, height: 46, depth: 46, size: 26, colour: [0.35, 0.8, 0.95] } },
        n2: { type: 'rampgen', x: 560, y: 980, params: { type: 'radial', size: 160, low: [0.5, 0.62, 0.75], high: [0.04, 0.06, 0.12] } },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 40, reach: 260 } },
        n4: { type: 'pattern3d', x: 40, y: 400, params: { pattern: 'helix', turns: 2, count: 34, width: 56, height: 62, size: 14, colour: [1.0, 0.45, 0.2] } },
        n5: { type: 'renderpoints', x: 560, y: 400, params: { blend: 'depth', soft: 0 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 25, tilt: 15, distance: 190, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 25, y: 12, height: 70, radius: 130, colour: [1.0, 0.94, 0.84], intensity: 2 } },
        n6: { type: 'shade', x: 820, y: 240 },
        n7: { type: 'output', x: 1080, y: 240 },
      },
      wires: [w('n1', 'out', 'n3', 'points'), w('n4', 'out', 'n5', 'points'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n5', 'camera'),
        w('n3', 'surface', 'n6', 'surface'), w('n5', 'surface', 'n6', 'surface2'), w('l1', 'light', 'n6', 'light'), w('n2', 'out', 'n6', 'behind'), w('n6', 'out', 'n7', 'source')],
    },
  },
  rays: {
    title: 'Rays: a ring that casts a shadow and stands in a mirror',
    // The ring and the floor are one volume. A Volume Surface draws it, and the same volume goes into "world" of the
    // Shade: from there rays go to the lamp (shadows) and along the mirror ("reflections"). Drag the lamp on the canvas.
    // Raise "softness" of the Light for a softer shadow, "rough" of the Shade for a duller mirror and "clear" for glass.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', y: 44, width: 52, depth: 13, turn: -35 } },
        n2: { type: 'shape3d', x: 40, y: 300, params: { shape: 'box', y: 73, width: 150, height: 6, depth: 110, round: 0.5 } },
        n3: { type: 'volumecombine', x: 300, y: 180 },
        n4: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        c1: { type: 'cameraview', x: 300, y: 440, params: { turn: 20, tilt: -18, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 440, params: { x: 24, y: -20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 1.5, softness: 0.4 } },
        n5: { type: 'shade', x: 820, y: 180, params: { tone: 'film', reflections: 0.3, rough: 0.1, matte: 1, denoise: 1, environment: [0.5, 0.57, 0.7], ambient: 0.3 } },
        n6: { type: 'output', x: 1080, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'),
        w('n4', 'depth', 'n5', 'depth'), w('n4', 'normal', 'n5', 'normal'), w('n3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  matte: {
    title: 'Rays: the same ring in a matte mirror',
    // "matte" of the Shade scatters the rays of the mirror: what touches the floor stays clear in it, what is further
    // away gets soft. Drag "matte" and "rough" of the Shade, or turn the Camera.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', y: 44, width: 52, depth: 13, turn: -35 } },
        n2: { type: 'shape3d', x: 40, y: 300, params: { shape: 'box', y: 73, width: 150, height: 6, depth: 110, round: 0.5 } },
        n3: { type: 'volumecombine', x: 300, y: 180 },
        n4: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        c1: { type: 'cameraview', x: 300, y: 440, params: { turn: 20, tilt: -18, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 440, params: { x: 24, y: -20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 1.5, softness: 0.4 } },
        n5: { type: 'shade', x: 820, y: 180, params: { tone: 'film', reflections: 0.45, matte: 0.8, denoise: 1, environment: [0.5, 0.57, 0.7], ambient: 0.3 } },
        n6: { type: 'output', x: 1080, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'),
        w('n4', 'depth', 'n5', 'depth'), w('n4', 'normal', 'n5', 'normal'), w('n3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  marble: {
    title: 'Map: marble that stays on the stone',
    // A Noise is a flat picture. The Map lays it on the stone from three sides, in the space of the stone, so the veins turn
    // with it, and stay where they are when you turn the Camera. The same pattern gives the colours (through a Ramp) and how
    // rough it is: the dark veins are dull, the light stone shines. Set "attach" of the Map to world to see the stone turn
    // through the pattern, drag "size", or bypass the Map to see the pattern stick to the screen.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'box', width: 52, height: 52, depth: 52, round: 0.25 },
          keys: { turn: [{ f: 0, v: -180, to: 'linear' }, { f: 1440, v: 180 }] }, after: { turn: 'loop' } },
        c1: { type: 'cameraview', x: 40, y: 320, params: { turn: 10, tilt: -24, distance: 230, fog: 0 } },
        n2: { type: 'volumesurface', x: 300, y: 80, params: { steps: '128', grid: 'fine' } },
        t1: { type: 'noise', version: 2, x: 300, y: 400, params: { type: 'ridged', scale: 190, speed: 0, layers: '5', warp: 'on', seed: 4 } },
        m1: { type: 'map', version: 2, x: 560, y: 320 },
        r1: { type: 'rampgen', x: 820, y: 420, params: { stops: '3', low: [0.93, 0.91, 0.87], colour1: [0.7, 0.67, 0.63], at1: 0.6, high: [0.1, 0.12, 0.15] } },
        s1: { type: 'surface', x: 1080, y: 80, params: { gloss: 1.2, fresnel: 0.8 } },
        l1: { type: 'lightsrc', x: 1080, y: 420, params: { x: 30, y: 5, height: 70, radius: 130, colour: [1.0, 0.95, 0.88], intensity: 1.8, softness: 0.3 } },
        n5: { type: 'shade', x: 1340, y: 80, params: { tone: 'film', environment: [0.6, 0.68, 0.8], ambient: 0.35 } },
        n6: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'volume'), w('c1', 'out', 'n2', 'camera'), w('t1', 'out', 'm1', 'source'), w('n2', 'surface', 'm1', 'surface'), w('m1', 'out', 'r1', 'source'),
        w('n2', 'surface', 's1', 'surface'), w('r1', 'out', 's1', 'source'), w('m1', 'out', 's1', 'roughMap'), w('s1', 'surface', 'n5', 'surface'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  stonerelief: {
    title: 'Relief: rough stone in the light',
    // The Map lays the Noise on the stone, and "reliefMap" of the Surface reads it as a height: white is high. Only the
    // light changes, not the outline. Drag "relief" of the Surface, below 0 it turns inside out, or the lamp on the canvas.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', width: 62, depth: 24, tilt: 25, colour: [0.74, 0.69, 0.62] },
          keys: { turn: [{ f: 0, v: -180, to: 'linear' }, { f: 1440, v: 180 }] }, after: { turn: 'loop' } },
        c1: { type: 'cameraview', x: 40, y: 320, params: { turn: 10, tilt: -18, distance: 230, fog: 0 } },
        n2: { type: 'volumesurface', x: 300, y: 80, params: { steps: '128', grid: 'fine' } },
        t1: { type: 'noise', version: 2, x: 300, y: 400, params: { type: 'ridged', scale: 150, speed: 0, layers: '5', warp: 'on', seed: 4 } },
        m1: { type: 'map', version: 2, x: 560, y: 320 },
        s1: { type: 'surface', x: 820, y: 80, params: { relief: -30, gloss: 0.5, rough: 0.4, fresnel: 0.3 } },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 22, y: 2, height: 60, radius: 130, colour: [1.0, 0.93, 0.84], intensity: 2.2, softness: 0.3 } },
        n5: { type: 'shade', x: 1080, y: 80, params: { tone: 'film', environment: [0.6, 0.68, 0.8], ambient: 0.2 } },
        n6: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'volume'), w('c1', 'out', 'n2', 'camera'), w('t1', 'out', 'm1', 'source'), w('n2', 'surface', 'm1', 'surface'), w('n2', 'surface', 's1', 'surface'),
        w('m1', 'out', 's1', 'reliefMap'), w('s1', 'surface', 'n5', 'surface'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  coin: {
    title: 'Displace: your own text struck in a coin',
    // The Text goes into "height" of the Volume Displace: white comes out of the metal, so the letters throw a shadow and catch
    // the light on their sides. Write something else in the Text, or wire an Image or a pattern in. "soften" is how
    // steep the sides are, and "amount" below 0 presses it in.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'cylinder', width: 74, height: 9, depth: 74, tilt: -90, colour: [0.95, 0.68, 0.3] },
          keys: { roll: [{ f: 0, v: -8, to: 'ease' }, { f: 240, v: 8, to: 'ease' }, { f: 480, v: -8 }] }, after: { roll: 'loop' } },
        t1: { type: 'text', x: 40, y: 320, params: { text: 'live', size: 26 } },
        d1: { type: 'volumedisplace', x: 300, y: 80, params: { amount: 34, projection: 'top', soften: 9 } },
        c1: { type: 'cameraview', x: 300, y: 420, params: { turn: 24, tilt: -12, distance: 230, fog: 0 } },
        n2: { type: 'volumesurface', x: 560, y: 80, params: { grid: 'fine' } },
        l1: { type: 'lightsrc', x: 560, y: 420, params: { x: 22, y: 4, height: 50, radius: 130, colour: [1.0, 0.93, 0.84], intensity: 2.4, softness: 0.3 } },
        n5: { type: 'shade', x: 820, y: 80, params: { tone: 'film', environment: [0.6, 0.68, 0.8], ambient: 0.3 } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'out', 'd1', 'volume'), w('t1', 'out', 'd1', 'height'), w('d1', 'out', 'n2', 'volume'), w('c1', 'out', 'n2', 'camera'),
        w('n2', 'surface', 'n5', 'surface'), w('d1', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  bounce: {
    title: 'Rays: light that bounces in a corner',
    // Three shapes, each with a "color" of its own. "bounce" of the Shade lets them throw light on each other: the red wall
    // and the blue floor show in the white ring. Drag "bounce", or the lamp on the canvas.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 60, params: { shape: 'torus', x: 51, y: 47, width: 46, depth: 15, turn: -30, colour: [0.9, 0.9, 0.9] } },
        n2: { type: 'shape3d', x: 40, y: 260, params: { shape: 'box', y: 76, width: 130, height: 6, depth: 110, round: 0.5, colour: [0.25, 0.45, 0.95] } },
        n7: { type: 'shape3d', x: 40, y: 460, params: { shape: 'box', x: 30, y: 46, width: 6, height: 62, depth: 110, round: 0.5, colour: [0.95, 0.2, 0.12] } },
        n3: { type: 'volumecombine', x: 300, y: 120 },
        n8: { type: 'volumecombine', x: 520, y: 220 },
        n4: { type: 'volumesurface', x: 740, y: 80, params: { steps: '128', grid: 'fine' } },
        c1: { type: 'cameraview', x: 520, y: 440, params: { turn: -24, tilt: -16, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 740, y: 440, params: { x: 74, y: 4, height: 60, radius: 120, colour: [1.0, 0.95, 0.88], intensity: 1.2, softness: 0.4 } },
        n5: { type: 'shade', x: 980, y: 180, params: { tone: 'film', bounce: 1, denoise: 1, environment: [0.7, 0.8, 1.0], ambient: 0.25 } },
        n6: { type: 'output', x: 1220, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n8', 'a'), w('n7', 'out', 'n8', 'b'), w('n8', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'),
        w('n4', 'surface', 'n5', 'surface'), w('n8', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  splash: {
    title: 'Fluid 3D: water that falls on a ball',
    // A block of points falls as water (Fluid 3D) on the Shape 3D in its "world", and comes to rest. After four seconds
    // the ball starts to move through it. A Fluid Surface makes one liquid of the points, and one Shade lights it with
    // the ball. Try "gravity", "viscosity" and "cohesion" of the Fluid 3D, and other keys on "x" of the ball.
    graph: {
      format: 2, duration: 8,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 50000, x: 50, y: 30, width: 50, height: 30, depth: 44, size: 9, colour: [0.25, 0.62, 0.86] } },
        s1: { type: 'shape3d', x: 40, y: 400, params: { y: 78, width: 26, colour: [1.0, 0.42, 0.16] }, keys: { x: [{ f: 0, v: 50 }, { f: 240, v: 50 }, { f: 300, v: 35 }, { f: 390, v: 65 }, { f: 480, v: 50 }] } },
        n2: { type: 'fluid3d', x: 300, y: 80, params: { pressure: 'solve', substeps: 1, cohesion: 0.4, resolution: '48', width: 74, height: 90, depth: 90 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 20, tilt: -20, distance: 290, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 22, y: 5, height: 80, radius: 160, colour: [1.0, 0.95, 0.86], intensity: 2 } },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 34, reach: 200 } },
        n4: { type: 'volumesurface', x: 560, y: 400 },
        n5: { type: 'shade', x: 820, y: 240 },
        n6: { type: 'output', x: 1080, y: 240 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('s1', 'out', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('s1', 'out', 'n4', 'volume'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n4', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('n4', 'surface', 'n5', 'surface2'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source')],
    },
  },
  watersky: {
    title: 'Water under a sky: a panorama, mirrored and seen through',
    // The surroundings are one picture, a panorama: here a Kernel that paints a sky with a low sun over dark ground.
    // It goes into "around" of the Shade, which mirrors it in the water and the ball, and through a Panorama node
    // (the same sky as a backdrop, seen through the Camera) into "behind", so the clear water bends that same sky.
    // Turn the Camera: the sky stays where it is. Put an Image with a 360 photo in place of the Kernel, or a Blur
    // behind it for a dull mirror. "reflections" of the Shade is how much of a mirror everything is.
    graph: {
      format: 2, duration: 8,
      nodes: {
        n1: { type: 'pattern3d', x: 40, y: 80, params: { pattern: 'random', count: 50000, x: 50, y: 33, width: 52, height: 42, depth: 50, size: 9, colour: [0.78, 0.945, 0.99] } },
        s1: { type: 'shape3d', x: 40, y: 400, params: { y: 70, width: 23, colour: [1.0, 0.42, 0.16] } },
        n2: { type: 'fluid3d', x: 300, y: 80, params: { pressure: 'solve', substeps: 1, cohesion: 0.3, resolution: '48', width: 68, height: 78, depth: 72, calm: 1.3, viscosity: 1 } },
        c1: { type: 'cameraview', x: 300, y: 620, params: { turn: 16, tilt: -6, distance: 290, fog: 0, zoom: 0.88 } },
        l1: { type: 'lightsrc', x: 560, y: 720, params: { x: 22, y: 5, height: 80, radius: 160, colour: [1.0, 0.9, 0.75], intensity: 1.2 } },
        sky: { type: 'kernel', x: 300, y: 860, params: { code: `// A panorama: across is once around, the middle row is the horizon.
let u: vec2f = p / U.grid;
let up: f32 = (0.5 - u.y) * 3.14159265;
let round: f32 = (u.x - 0.5) * 6.2831853;
let sun: f32 = exp(-3.0 * (round + 0.6) * (round + 0.6));
let low: vec3f = mix(vec3f(0.83, 0.84, 0.86), vec3f(1.25, 0.85, 0.5), sun);
let air: vec3f = mix(low, vec3f(0.09, 0.21, 0.4), smoothstep(0.0, 0.7, up));
var col: vec3f = mix(vec3f(0.16, 0.17, 0.2), air, smoothstep(-0.05, 0.02, up));
col = col + vec3f(1.0, 0.8, 0.5) * 3.0 * exp(-400.0 * ((round + 0.6) * (round + 0.6) + (up - 0.12) * (up - 0.12)));
return vec4f(col, 1.0);` } },
        bg: { type: 'panorama', x: 560, y: 860 },
        n3: { type: 'fluidsurface', x: 560, y: 80, params: { smooth: 28, size: 1.9, join: 50, close: 40, reach: 1100, clear: 0.97, refraction: 40, haze: 0, gloss: 0.6, fresnel: 1.5 } },
        n4: { type: 'volumesurface', x: 560, y: 400 },
        n5: { type: 'shade', x: 820, y: 240, params: { ambient: 0.15, environment: [0.4, 0.5, 0.6], reflections: 0.12, index: 1.33 } },
        mix: { type: 'blend', x: 1080, y: 240, params: { mode: 'over' } },
        n6: { type: 'output', x: 1340, y: 240 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('s1', 'out', 'n2', 'world'), w('n2', 'out', 'n3', 'points'), w('s1', 'out', 'n4', 'volume'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'n4', 'camera'),
        w('n3', 'surface', 'n5', 'surface'), w('n4', 'surface', 'n5', 'surface2'), w('l1', 'light', 'n5', 'light'), w('s1', 'out', 'n5', 'world'),
        w('sky', 'out', 'n5', 'around'), w('sky', 'out', 'bg', 'source'), w('c1', 'out', 'bg', 'camera'), w('bg', 'out', 'n5', 'behind'),
        w('bg', 'out', 'mix', 'a'), w('n5', 'out', 'mix', 'b'), w('mix', 'out', 'n6', 'source')],
    },
  },
  solid: {
    title: 'Volumes: solid letters, and points that fall on them',
    // A volume is a shape in space. Extrude gives the letters a thickness, a Shape 3D adds a sphere, and a Volume
    // Combine joins them. Volume Surface walks a ray to that shape for every cell and gives a depth and a normal, which
    // a Shade lights. The same volume goes into Point Collide: the points fall on the letters and on the sphere. A Depth
    // Composite puts the points and the solid together, each in front of the other where it is nearer.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'text', x: 40, y: 60, params: { text: 'bb', size: 45, weight: 800, letters: 'never' } },
        n2: { type: 'extrude', x: 300, y: 60, params: { depth: 22, round: 4, grid: 'full', edge: 'smooth' } },
        n3: { type: 'shape3d', x: 300, y: 260, params: { x: 78, y: 66, z: 6, width: 24 } },
        n4: { type: 'volumecombine', x: 560, y: 160 },
        c1: { type: 'cameraview', x: 560, y: 420, params: { turn: 24, tilt: 10, distance: 220, fog: 0 } },
        n5: { type: 'volumesurface', x: 820, y: 160, params: { steps: '128', grid: 'fine' } },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 22, y: 10, height: 80, radius: 140, colour: [1.0, 0.95, 0.85], intensity: 2 } },
        n6: { type: 'shade', x: 1080, y: 160, params: { gloss: 1.5 } },
        p1: { type: 'pattern3d', x: 40, y: 640, params: { pattern: 'random', count: 6000, y: 4, width: 150, height: 6, depth: 34, size: 3.5, colour: [0.3, 0.7, 1.0] } },
        p2: { type: 'pointsbegin', x: 300, y: 640, block: 'p5', params: { count: 6000, life: 5, variation: 0.8 } },
        p3: { type: 'pointforce', x: 560, y: 640, params: { y: 260 } },
        p4: { type: 'pointcollide', x: 820, y: 640, params: { bounce: 0.35, slide: 0.98 } },
        p5: { type: 'pointsend', x: 1080, y: 640 },
        p6: { type: 'renderpoints', x: 1340, y: 640, params: { blend: 'depth', soft: 0.2 } },
        n7: { type: 'depthcomposite', x: 1340, y: 300 },
        n8: { type: 'output', x: 1600, y: 300 },
      },
      wires: [w('n1', 'out', 'n2', 'distance'), w('n2', 'out', 'n4', 'a'), w('n3', 'out', 'n4', 'b'), w('n4', 'out', 'n5', 'volume'), w('c1', 'out', 'n5', 'camera'),
        w('n5', 'depth', 'n6', 'depth'), w('n5', 'normal', 'n6', 'normal'), w('l1', 'light', 'n6', 'light'),
        w('p1', 'out', 'p2', 'source'), w('p2', 'out', 'p3', 'points'), w('p3', 'out', 'p4', 'points'), w('n4', 'out', 'p4', 'volume'), w('p4', 'out', 'p5', 'points'),
        w('p5', 'out', 'p6', 'points'), w('c1', 'out', 'p6', 'camera'),
        w('n6', 'out', 'n7', 'a'), w('n5', 'depth', 'n7', 'depthA'), w('p6', 'out', 'n7', 'b'), w('p6', 'depth', 'n7', 'depthB'), w('n7', 'out', 'n8', 'source')],
    },
  },
  ramp: {
    title: 'Ramp: a shape in colours, and a noise mapped to colours',
    // One Ramp node does both. With nothing wired in it draws its own shape through the stops of the
    // bar ("type"); with a Mono in "source" it maps that picture through the same kind of bar.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'rampgen', x: 300, y: 60, params: { type: 'radial', size: 140, stops: '4', low: [1.0, 0.9, 0.6], colour1: [1.0, 0.45, 0.2], at1: 0.3, colour2: [0.35, 0.1, 0.4], at2: 0.65, high: [0.02, 0.02, 0.06] } },
        n2: { type: 'noise', x: 40, y: 300, params: { basis: 'simplex', scale: 260, speed: 0.15 } },
        n3: { type: 'rampgen', x: 300, y: 300, params: { stops: '4', low: [0.0, 0.0, 0.0], colour1: [0.0, 0.0, 0.0], at1: 0.45, colour2: [0.2, 0.6, 1.0], at2: 0.7, high: [1.0, 1.0, 1.0] } },
        n4: { type: 'blend', x: 560, y: 160, params: { mode: 'add', amount: 0.6 } },
        n5: { type: 'output', x: 820, y: 160 },
      },
      wires: [w('n2', 'out', 'n3', 'source'), w('n1', 'out', 'n4', 'a'), w('n3', 'out', 'n4', 'b'), w('n4', 'out', 'n5', 'source')],
    },
  },
  letterpoints: {
    title: 'Letters as points: one dot per letter',
    // "points" of a Text gives one point per letter. The block holds as many as there are letters ("number: as source"),
    // and the Point Target springs each one to the place of its letter now: type another text, or change the font or
    // the size, and the dots fly there. The Point Style reads which word a letter is in, by name.
    graph: {
      format: 2,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'one point\nper letter', size: 22, weight: 800, letters: 'always' } },
        be: { type: 'pointsbegin', x: 300, y: 120, block: 'en', params: { number: 'as source', life: 0 } },
        ta: { type: 'pointtarget', x: 560, y: 120, params: { to: 'points', stiffness: 60, damping: 6 } },
        en: { type: 'pointsend', x: 820, y: 120, params: { drag: 0 } },
        st: { type: 'pointstyle', x: 1080, y: 120, params: { by: 'name', name: 'word', high: 3, colour: [1.0, 0.3, 0.1], tint: 1 } },
        rp: { type: 'renderpoints', x: 1340, y: 120, params: { blend: 'over', scale: 0.6 } },
        ou: { type: 'output', x: 1600, y: 120 },
      },
      wires: [w('te', 'points', 'be', 'source'), w('be', 'out', 'ta', 'points'), w('te', 'points', 'ta', 'target'), w('ta', 'out', 'en', 'points'), w('en', 'out', 'st', 'points'), w('st', 'out', 'rp', 'points'), w('rp', 'out', 'ou', 'source')],
    },
  },
  stagger: {
    title: 'Stagger: letters that come in one after another',
    // Stagger gives every letter its own moment ("t", from 0 to 1) and the Point Style makes the movement: at 0 a letter
    // is lower, turned, small and gone, at 1 it stands in its place. Another text takes just as long. To play it
    // on a click, wire the "click" of a Pointer into "time" and set "then" to "stay".
    graph: {
      format: 2,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'one after\nanother', size: 20, weight: 800 } },
        sg: { type: 'stagger', x: 300, y: 120, params: { length: 1.6, overlap: 0.75, ease: 'overshoot', then: 'back and again', rest: 1 } },
        st: { type: 'pointstyle', x: 560, y: 120, params: { by: 'name', name: 't', low: 1, high: 0, size: 0.4, turn: -40, movey: 120, opacity: 0 } },
        ty: { type: 'rendertype', x: 820, y: 120, params: { pivot: 'baseline' } },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('te', 'points', 'sg', 'points'), w('sg', 'out', 'st', 'points'), w('st', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  layout: {
    title: 'Layout: a title, a menu and a picture in blocks',
    // The Layout divides the canvas, every other node only names its block ("in"). Select the Layout and drag the borders in
    // the picture, or choose another format above the canvas: the title finds its size in its block, the menu stays at the
    // bottom left of its own, and the colours fill theirs. On a tall screen the blocks glide to a second arrangement ("tall").
    graph: {
      format: 2,
      nodes: {
        la: { type: 'layout', x: 40, y: 40, params: { rows: 'row\n  column 3\n    title 3\n    menu 1 min 60\n  picture 2', gap: 3, pad: 5, tall: 'column\n  picture 3\n  title 2\n  menu 0.6 min 40' } },
        no: { type: 'noise', x: 40, y: 260, params: { scale: 260, speed: 0.2, detail: 0.5 } },
        ra: { type: 'rampgen', x: 300, y: 260, params: { low: [0.05, 0.08, 0.3], high: [1.0, 0.55, 0.25] } },
        sh: { type: 'shape', x: 300, y: 420, params: { shape: 'box', in: 'picture', fit: 'fill', round: 0.12 } },
        ma: { type: 'math', x: 560, y: 260, params: { op: 'multiply' } },
        te: { type: 'text', x: 560, y: 440, params: { text: 'one design\nevery screen', in: 'title', fit: 'box', width: 100, height: 100, pin: 'left top', align: 'left', weight: 900, leading: 0.95 } },
        b1: { type: 'blend', x: 820, y: 260 },
        me: { type: 'text', x: 820, y: 440, params: { text: 'Work   About   Contact', in: 'menu', size: 30, width: 100, min: 16, max: 34, pin: 'left bottom', align: 'left', weight: 500 } },
        b2: { type: 'blend', x: 1080, y: 260 },
        ou: { type: 'output', x: 1340, y: 260 },
      },
      wires: [w('no', 'out', 'ra', 'source'), w('ra', 'out', 'ma', 'a'), w('sh', 'out', 'ma', 'b'), w('ma', 'out', 'b1', 'a'), w('te', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('me', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
    },
  },
  layoutsmoke: {
    title: 'Layout: smoke that flows around the block of the title',
    // The blocks of a Layout are material too. "mask" of the block "title" goes into "walls" of the Smoke, so the smoke
    // goes around it, whatever the format. Its place gives the lamp: "x" and "y" go into the Ramp behind it. Drag a border
    // of the Layout, or choose a tall format: the smoke, the glow and the words go along.
    graph: {
      format: 2,
      nodes: {
        la: { type: 'layout', x: 40, y: 60, params: { rows: 'row\n  left 1\n  column 3\n    air 1.1\n    title 1\n    floor 0.7\n  right 1', gap: 0, pad: 4, tall: 'left 0.2\nright 0.2\ntitle 0.7', block: 'title' } },
        so: { type: 'shape', x: 40, y: 380, params: { shape: 'box', x: 50, y: 99, width: 240, height: 10, edge: 60 } },
        sm: { type: 'smoke', x: 340, y: 60, params: { rise: 260, fade: 10 } },
        gl: { type: 'rampgen', x: 340, y: 340, ports: ['x', 'y'], params: { type: 'radial', size: 130, low: [1.0, 0.62, 0.3], high: [0.1, 0.14, 0.34] } },
        ma: { type: 'math', x: 640, y: 160, params: { op: 'multiply' } },
        te: { type: 'text', x: 640, y: 380, params: { text: 'flows around', in: 'title', fit: 'box', width: 88, height: 80, weight: 800 } },
        bl: { type: 'blend', x: 940, y: 160 },
        ou: { type: 'output', x: 1240, y: 160 },
      },
      wires: [w('la', 'mask', 'sm', 'walls'), w('so', 'out', 'sm', 'source'), w('la', 'x', 'gl', 'p:x'), w('la', 'y', 'gl', 'p:y'), w('sm', 'smoke', 'ma', 'a'), w('gl', 'out', 'ma', 'b'), w('ma', 'out', 'bl', 'a'), w('te', 'out', 'bl', 'b'), w('bl', 'out', 'ou', 'source')],
    },
  },
  layoutcomps: {
    title: 'Layout: three comps, each in a block of its own',
    // A Comp node with "in" stands in a block. With fit on "fill" the comp gets that block as its canvas: the smoke rises from
    // the bottom of its block, and "Card" has a Layout of its own that turns when its block is tall. Drag a border or choose
    // a tall format: the comps go on while they change size.
    graph: {
      format: 2,
      nodes: {
        la: { type: 'layout', x: 40, y: 60, params: { rows: 'row\n  smoke 2\n  column 1\n    card 1\n    marble 1', gap: 2, pad: 3, tall: 'column\n  card 1\n  smoke 2\n  marble 1' } },
        c1: { type: 'comp', x: 40, y: 300, params: { comp: 'Plume', in: 'smoke' } },
        c2: { type: 'comp', x: 40, y: 460, params: { comp: 'Marble', in: 'marble' } },
        c3: { type: 'comp', x: 40, y: 620, params: { comp: 'Card', in: 'card' } },
        b1: { type: 'blend', x: 340, y: 340 }, b2: { type: 'blend', x: 640, y: 460 }, ou: { type: 'output', x: 940, y: 460 },
      },
      wires: [w('c1', 'out', 'b1', 'a'), w('c2', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('c3', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
    },
  },
  letterwalk: {
    title: 'Point Walk: a sentence that walks away and becomes another',
    // Two Texts say where the sentence starts and where it goes. The Point Walk works out a way for every letter over a grid,
    // in straight lines, so that no two letters touch, and on the way they turn into the letters of the other Text ("letters"
    // of the Point Walk). The Letter Swap lets some of them show a wrong letter for a moment. Change the words in both Texts,
    // or drag them to another place.
    graph: {
      format: 2, duration: 18, loop: true,
      nodes: {
        te: { type: 'text', x: 40, y: 120, params: { text: 'shall we go?', font: 'Arial, sans-serif', size: 9, align: 'left', x: 6, y: 12 } },
        to: { type: 'text', x: 40, y: 420, params: { text: 'look, we made it', font: 'Arial, sans-serif', size: 9, align: 'right', x: 94, y: 86 } },
        wa: { type: 'pointwalk', x: 300, y: 120, params: { speed: 5, apart: 2, letters: 'become the other text', start: 1, then: 'back and again' } },
        sw: { type: 'letterswap', x: 560, y: 120, params: { while: 'on the way', chance: 0.5 } },
        ty: { type: 'rendertype', x: 820, y: 120 },
        ou: { type: 'output', x: 1080, y: 120 },
      },
      wires: [w('te', 'points', 'wa', 'points'), w('to', 'points', 'wa', 'target'), w('wa', 'out', 'sw', 'points'), w('sw', 'out', 'ty', 'points'), w('ty', 'out', 'ou', 'source')],
    },
  },
  blendworlds: {
    title: 'Blend Space: a quiet middle and four worlds around it',
    // Move the pointer over the canvas. In the middle is the plain shape ("bb"); towards each side it turns into one of
    // four styles, and between two sides it mixes those two. The Blend Space gives the weights, the Shape and the Colour
    // mix their states with them, by the names of the points. At most three states count at once.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'pointer', x: 40, y: 80 },
        n2: { type: 'blendspace', x: 300, y: 80, params: { points: 'bb 0.5 0.5\nwide 0.5 0\ntall 1 0.5\nround 0.5 1\nturned 0 0.5' } },
        n3: { type: 'shape', x: 560, y: 80, params: { shape: 'box', state: 0 },
          states: [{ name: 'bb', params: { width: 30, height: 30, round: 0, turn: 0, edge: 1 } }, { name: 'wide', params: { width: 90, height: 12, round: 0, turn: 0, edge: 1 } },
            { name: 'tall', params: { width: 12, height: 80, round: 0, turn: 0, edge: 1 } }, { name: 'round', params: { width: 60, height: 60, round: 1, turn: 0, edge: 30 } },
            { name: 'turned', params: { width: 36, height: 36, round: 0.2, turn: 45, edge: 1 } }] },
        n4: { type: 'colour', x: 560, y: 320, params: { state: 0 },
          states: [{ name: 'bb', params: { colour: [0.92, 0.92, 0.9] } }, { name: 'wide', params: { colour: [0.8, 1.0, 0.2] } }, { name: 'tall', params: { colour: [1.0, 0.45, 0.2] } },
            { name: 'round', params: { colour: [0.3, 0.6, 1.0] } }, { name: 'turned', params: { colour: [0.85, 0.35, 1.0] } }] },
        n5: { type: 'blend', x: 820, y: 80, params: { mode: 'multiply' } },
        n6: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'pos', 'n2', 'pos'), w('n2', 'state', 'n3', 'p:state'), w('n2', 'state', 'n4', 'p:state'), w('n3', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'), w('n5', 'out', 'n6', 'source')],
    },
  },
  spacemotion: {
    title: 'Blend Space: characters of motion, from calm to springy',
    // The same jump, four characters: the points hold how the Follow moves (its time and bounce), the size of the dot, and a number
    // of its own, "blur", that goes into the Blur. "nearest" lets the closest point win, and "soft" says how gradually.
    graph: {
      format: 2,
      nodes: {
        po: { type: 'pointer', x: 40, y: 80 },
        bs: { type: 'blendspace', x: 300, y: 80, params: { places: 'live', method: 'nearest', soft: 0.5, points: 'calm 0.12 0.15\nheavy 0.88 0.15\nspringy 0.88 0.85\nnervous 0.12 0.85', numbers: 'blur 12 0 0 3' } },
        ju: { type: 'lfo', x: 300, y: 340, params: { shape: 'square', speed: 0.5, min: 22, max: 78 } },
        fo: { type: 'follow', version: 2, x: 560, y: 200, ports: ['state'], params: { mode: 'spring', state: 0 }, states: [['calm', 1.6, 0], ['heavy', 1.1, 0.35], ['springy', 0.5, 0.85], ['nervous', 0.12, 0.7]].map(([name, time, bounce]) => ({ name, params: { time, bounce } })) },
        dt: { type: 'shape', x: 820, y: 200, ports: ['x', 'state'], params: { shape: 'circle', state: 0 }, states: [['calm', 16], ['heavy', 34], ['springy', 20], ['nervous', 9]].map(([name, width]) => ({ name, params: { width, height: width } })) },
        bl: { type: 'blur', x: 1080, y: 200, ports: ['radius'] }, ou: { type: 'output', x: 1340, y: 200 },
      },
      wires: [w('po', 'pos', 'bs', 'pos'), w('bs', 'state', 'fo', 'p:state'), w('bs', 'state', 'dt', 'p:state'), w('ju', 'out', 'fo', 'source'), w('fo', 'out', 'dt', 'p:x'), w('dt', 'out', 'bl', 'source'), w('bs', 'n0', 'bl', 'p:radius'), w('bl', 'out', 'ou', 'source')],
    },
  },
  lottie: {
    title: 'Lottie In: a tick that draws itself when you click',
    // A Lottie file as curves. Switch on Play (M), move over the disc and click: the file plays from its start. Choose a file of
    // your own in "src" (from After Effects, Figma or LottieFiles). With "play: by hand" the slider "at" goes through it.
    graph: {
      format: 2,
      nodes: {
        di: { type: 'shape', x: 40, y: 60, params: { shape: 'circle', width: 46, height: 46 } },
        st: { type: 'curvestyle', x: 300, y: 60, params: { fillcolour: [0.13, 0.15, 0.17] } },
        hi: { type: 'curvehit', x: 560, y: 60, params: { grow: 1.06, tint: 0.35, time: 0.2 } },
        ra: { type: 'rasterize', x: 820, y: 60 },
        lo: { type: 'lottiein', x: 820, y: 340, params: { src: TICK, play: 'once', size: 46 } },
        rb: { type: 'rasterize', x: 1080, y: 340 },
        b1: { type: 'blend', x: 1080, y: 60 }, ou: { type: 'output', x: 1340, y: 60 },
      },
      wires: [w('di', 'curves', 'st', 'curves'), w('st', 'out', 'hi', 'curves'), w('hi', 'out', 'ra', 'curves'), w('ra', 'out', 'b1', 'a'), w('hi', 'click', 'lo', 'time'), w('lo', 'out', 'rb', 'curves'), w('rb', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  chartsmoke: {
    title: 'Chart as a source: smoke that rises from every bar',
    // The recipe gives the top of every bar in "points". Render Points makes spots of them, and those are the source of a Smoke.
    //. Change the numbers in "rows": the smoke goes along.
    graph: {
      format: 2,
      nodes: {
        ba: { type: 'barchart', x: 40, y: 60, params: { rows: 'label, value\nCoal, 34\nOil, 27\nGas, 22\nPeat, 11\nWood, 6', y: 64, height: 42, say: '{value}%', width: 120, colour: [0.95, 0.5, 0.25] } },
        sp: { type: 'renderpoints', x: 340, y: 260, params: { scale: 9, shape: 'gaussian' } },
        sm: { type: 'smoke', x: 640, y: 260, params: { amount: 5, rise: 330, fade: 6 } },
        b1: { type: 'blend', x: 940, y: 100, params: { mode: 'over' } }, ou: { type: 'output', x: 1240, y: 100 },
      },
      wires: [w('ba', 'points', 'sp', 'points'), w('sp', 'out', 'sm', 'source'), w('sm', 'smoke', 'b1', 'a'), w('ba', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
  menu: {
    title: 'The next line at every click: one row of a Table',
    // Switch on Play (M) and click the canvas: the Counter goes to the next row, and the Text says that one. Put your own rows in the Table.
    graph: {
      format: 2,
      nodes: {
        po: { type: 'pointer', x: 40, y: 60 }, co: { type: 'counter', x: 340, y: 60, params: { max: 999 } },
        ta: { type: 'table', x: 340, y: 320, params: { rows: 'dish, price\nTomato soup, 6.5\nMushroom pie, 14\nPear and almond tart, 7.25' } },
        te: { type: 'text', x: 640, y: 160, params: { text: '{dish}\n{price:0.00}', rows: 'one', fit: 'box', width: 80, height: 50, weight: 700 } }, ou: { type: 'output', x: 940, y: 160 },
      },
      wires: [w('po', 'click', 'co', 'event'), w('co', 'out', 'te', 'p:row'), w('ta', 'points', 'te', 'data'), w('te', 'out', 'ou', 'source')],
    },
  },
  labels: {
    title: 'Labels that travel with their points',
    // Every row of the Table is a point. A Point Noise makes them drift, and the Render Type puts the text of each row beside its
    // own point, wherever it goes: "stand" says on which side. In "pick" a number of the point chooses which text it gets.
    graph: {
      format: 2,
      nodes: {
        ta: { type: 'table', x: 40, y: 60, params: { rows: 'city, degrees\nOslo, 4\nParis, 11\nRome, 17\nCairo, 26\nLima, 21', up: 'degrees', width: 130, height: 62, size: 7, glide: 1.2 } },
        no: { type: 'pointnoise', x: 340, y: 60, params: { type: 'curl', amount: 60, scale: 300 } },
        dr: { type: 'renderpoints', x: 640, y: 60 },
        te: { type: 'text', x: 340, y: 380, params: { text: '{city}  {degrees}°', size: 4.5, per: 'line', show: 0, weight: 500 } },
        ty: { type: 'rendertype', x: 640, y: 380, params: { stand: 'right of it', gap: 0.4 } },
        b1: { type: 'blend', x: 940, y: 200, params: { mode: 'over' } }, ou: { type: 'output', x: 1240, y: 200 },
      },
      wires: [w('ta', 'points', 'no', 'points'), w('no', 'out', 'dr', 'points'), w('ta', 'points', 'te', 'data'), w('no', 'out', 'ty', 'points'), w('te', 'points', 'ty', 'type'), w('dr', 'out', 'b1', 'a'), w('ty', 'out', 'b1', 'b'), w('b1', 'out', 'ou', 'source')],
    },
  },
};

// What needs other examples (any group): run once all are in.
export function after(EXAMPLES) {
EXAMPLES.layoutcomps.comps = [{ id: 'l1', name: 'Plume', graph: EXAMPLES.plume.graph }, { id: 'l2', name: 'Marble', graph: EXAMPLES.marble.graph }, { id: 'l3', name: 'Card', graph: {
  format: 2,
  nodes: {
    la: { type: 'layout', x: 40, y: 60, params: { rows: 'row\n  dot 1\n  word 2', gap: 4, pad: 8, tall: 'column\n  dot 1\n  word 1' } },
    pa: { type: 'rampgen', x: 40, y: 260, params: { low: [0.09, 0.12, 0.34], high: [0.62, 0.24, 0.3] } },
    dt: { type: 'shape', x: 40, y: 440, params: { shape: 'circle', in: 'dot', width: 60, height: 60 } },
    te: { type: 'text', x: 40, y: 620, params: { text: 'a comp in a block', in: 'word', fit: 'box', width: 92, height: 80, weight: 800 } },
    b1: { type: 'blend', x: 340, y: 340 }, b2: { type: 'blend', x: 640, y: 440 }, ou: { type: 'output', x: 940, y: 440 },
  },
  wires: [w('pa', 'out', 'b1', 'a'), w('dt', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('te', 'out', 'b2', 'b'), w('b2', 'out', 'ou', 'source')],
} }];
}
