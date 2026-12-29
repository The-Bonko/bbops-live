// bbops live studio — Gaussian splats: captures from outside, as points.
// The list of all examples is made in ../examples.js. The captures are in ../splats/ (made by tools/makesplats.mjs and
// tools/makeglaze.mjs).

import { w } from './shared.js';

export const EXAMPLES = {
  splatmorph: {
    title: 'Splats: a capture that becomes a word',
    // Two captures as Splat In: an avocado (made of the CC0 Avocado of the Khronos samples) and the word "live" in lime.
    // A Stagger sends a wave from left to right through the rows, a Point Blend takes every splat of the avocado to the
    // splat in the same row of the word (the rows of both run along the same curve through space, so they go to nearby
    // places), and a Render Points draws them as splats, sorted back to front. It only goes by the clock, so scrubbing
    // is exact. Choose your own .ply, .splat or .spz in "src" of a Splat In, or drop one on the graph.
    ledger: { technique: 'gaussian splats, morph', ground: 'blue', composition: 'object in the middle', motion: 'wave from left to right', input: 'none' },
    wall: { at: 3 },
    graph: {
      format: 2, ground: '#3b5bff',
      nodes: {
        a1: { type: 'splatin', x: 40, y: 80, name: 'avocado', params: { src: 'splats/avocado.spz', size: 64, x: 50, y: 50, turn: 0, tilt: -10 } },
        a2: { type: 'splatin', x: 40, y: 380, name: 'the word', params: { src: 'splats/live.spz', size: 92, x: 50, y: 50 } },
        st: { type: 'stagger', x: 300, y: 80, name: 'the wave', params: { order: 'in a direction', direction: 0, length: 3.2, overlap: 0.82, start: 0.8, then: 'back and again', rest: 1.6, ease: 'smooth' } },
        pb: { type: 'pointblend', x: 560, y: 80, params: { by: 'name', name: 't', path: 'arc', bend: 0.2 } },
        cv: { type: 'cameraview', x: 560, y: 420, params: { turn: 24, tilt: -12, distance: 260, zoom: 1, fog: 0 } },
        rp: { type: 'renderpoints', x: 820, y: 80, params: { shape: 'splat', blend: 'sorted', grid: 'picture' } },
        out: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('a1', 'out', 'st', 'points'), w('st', 'out', 'pb', 'points'), w('a2', 'out', 'pb', 'target'), w('pb', 'out', 'rp', 'points'), w('cv', 'out', 'rp', 'camera'), w('rp', 'out', 'out', 'source')],
    },
  },
  splatglaze: {
    title: 'Splats: a glazed ring blown to dust',
    // A capture with the colour by the angle (made by tools/makeglaze.mjs: a ring of dark blue glaze with a white and a
    // lime lamp mirrored in it, in all three bands of its spherical harmonics). The Camera swings round it, and on
    // Desktop and Render the highlights slide over the glaze as they would on the real thing; on Web the colour stays.
    // In a Points block a curl noise blows the ring apart into a cloud of splats, and a spring brings every splat back
    // to where it was: each keeps its own turn, stretch and glint all the way, also in the cloud.
    ledger: { technique: 'gaussian splats, colour by the angle, simulation', ground: 'blue', composition: 'object in the middle', motion: 'blown apart and back, camera swings', input: 'none' },
    wall: { at: 2.6 },
    graph: {
      format: 2, duration: 8, ground: '#3b5bff',
      nodes: {
        s1: { type: 'splatin', x: 40, y: 80, name: 'glazed ring', params: { src: 'splats/glaze.spz', size: 70, x: 50, y: 50, tilt: -24, points: '65536' } },
        b1: { type: 'pointsbegin', block: 'e1', x: 300, y: 80, params: { number: 'as source', life: 0, stagger: 0, speed: 0 } },
        f1: { type: 'pointforce', x: 560, y: 80, name: 'the blow', params: { y: 0, noise: 'curl', push: 0 },
          keys: { push: [{ f: 0, v: 0 }, { f: 100, v: 0, to: 'smooth' }, { f: 150, v: 700, to: 'smooth' }, { f: 230, v: 0 }] } },
        t1: { type: 'pointtarget', x: 820, y: 80, name: 'back home', params: { to: 'home', how: 'spring', stiffness: 30, damping: 9 },
          keys: { stiffness: [{ f: 0, v: 30 }, { f: 110, v: 30, to: 'smooth' }, { f: 140, v: 1 }, { f: 250, v: 1, to: 'smooth' }, { f: 340, v: 30 }] } },
        e1: { type: 'pointsend', x: 1080, y: 80, params: { drag: 1.2, fade: 0 } },
        cv: { type: 'cameraview', x: 1080, y: 380, params: { turn: -40, tilt: -14, distance: 260, zoom: 1, fog: 0 },
          keys: { turn: [{ f: 0, v: -40, to: 'smooth' }, { f: 240, v: 40, to: 'smooth' }, { f: 480, v: -40 }] } },
        rp: { type: 'renderpoints', x: 1340, y: 80, params: { shape: 'splat', blend: 'sorted', grid: 'picture' } },
        out: { type: 'output', x: 1600, y: 80 },
      },
      wires: [w('s1', 'out', 'b1', 'source'), w('b1', 'out', 'f1', 'points'), w('f1', 'out', 't1', 'points'), w('t1', 'out', 'e1', 'points'), w('e1', 'out', 'rp', 'points'), w('cv', 'out', 'rp', 'camera'), w('rp', 'out', 'out', 'source')],
    },
  },
  splatfigure: {
    title: 'Figure as splats: a modelled figure drawn by a ray through every pixel, or as discs on its skin',
    short: 'Figure as splats', added: '2026-12-29',
    // One Model (double click it): a lime figure with orange arms, legs and antenna, mirrored in x. Scene 0 draws it as
    // a Volume Surface does, a ray through every pixel in every picture. Scene 1 turns its skin into opaque discs once
    // (Volume to Splats: only again when the Model changes) and draws those every picture with a Render Points on the
    // blend "nearest": the nearest disc wins without sorting, and a small plane through its neighbours smooths colour and
    // normal. Both go into the same light. "pick" on the Scenes switches between the two.
    ledger: { technique: 'volume to splats, nearest splats, neighbour filter, ray march beside it', ground: 'blue', composition: 'one figure', motion: 'camera swings', input: 'none' },
    wall: { at: 2 },
    tips: [
      { at: 'm', text: 'The figure as a Model: double click to change it. The splats are made again only when it changes.' },
      { at: 'vs', text: 'Volume to Splats: a disc wherever the skin passes a cell of its box. "detail" is how fine.' },
      { at: 'rp', text: 'Blend "nearest": the nearest disc wins in every pixel, and its neighbours smooth it.' },
      { at: 'sc', text: '"pick" 0 is the ray through every pixel, 1 the splats. Only the one in view is worked out.' },
    ],
    graph: {
      format: 2, ground: '#3b5bff',
      nodes: {
        m: { type: 'subnet', kind: 'model', title: 'Figure', x: 40, y: 80, graph: {
          nodes: {
            in: { type: 'subin', x: -300, y: 0, ports: [], knobs: [] },
            body: { type: 'shape3d', x: 0, y: 0, params: { shape: 'capsule', x: 50, y: 56, width: 21, height: 30, depth: 17, colour: [0.867, 1, 0.459] } },
            head: { type: 'shape3d', x: 0, y: 200, params: { shape: 'sphere', x: 50, y: 31, width: 21, colour: [0.867, 1, 0.459] } },
            arm: { type: 'shape3d', x: 0, y: 400, params: { shape: 'capsule', x: 58.5, y: 55, width: 6.5, height: 22, depth: 6.5, roll: 28, colour: [1, 0.36, 0.2] } },
            leg: { type: 'shape3d', x: 0, y: 600, params: { shape: 'capsule', x: 53.4, y: 76, width: 7.5, height: 17, depth: 7.5, colour: [1, 0.36, 0.2] } },
            eye: { type: 'shape3d', x: 0, y: 800, params: { shape: 'sphere', x: 52.6, y: 29, z: 8.6, width: 4, colour: [1, 1, 1] } },
            stalk: { type: 'shape3d', x: 0, y: 1000, params: { shape: 'capsule', x: 50, y: 17.5, width: 1.6, height: 9, depth: 1.6, colour: [1, 0.36, 0.2] } },
            bulb: { type: 'shape3d', x: 0, y: 1200, params: { shape: 'sphere', x: 50, y: 12.5, width: 5, colour: [1, 0.36, 0.2] } },
            join: { type: 'volumecombine', x: 300, y: 0, params: { opb: 'union', blendb: 3, opc: 'union', blendc: 2, opd: 'union', blendd: 2, ope: 'union', blende: 0.6, opf: 'union', blendf: 1, opg: 'union', blendg: 0.8 } },
            shape: { type: 'volumedeform', x: 560, y: 0, params: { twist: 0, mirror: 'x' } },
            mesh: { type: 'volumetomesh', x: 820, y: 220 },
            out: { type: 'subout', x: 1080, y: 0, ports: [{ name: 'volume' }, { name: 'mesh' }] },
          },
          wires: [w('body', 'out', 'join', 'a'), w('head', 'out', 'join', 'b'), w('arm', 'out', 'join', 'c'), w('leg', 'out', 'join', 'd'), w('eye', 'out', 'join', 'e'), w('stalk', 'out', 'join', 'f'), w('bulb', 'out', 'join', 'g'),
            w('join', 'out', 'shape', 'volume'), w('shape', 'out', 'out', 'volume'), w('shape', 'out', 'mesh', 'volume'), w('mesh', 'mesh', 'out', 'mesh')],
        } },
        c1: { type: 'cameraview', x: 300, y: 420, params: { tilt: -10, distance: 220, fog: 0 }, drives: { turn: { source: 'time', shape: 'pingpong', from: -40, to: 40, every: 12 } } },
        g1: { type: 'lightsrc', x: 300, y: 620, params: { x: 30, y: -10, height: 120, radius: 260, colour: [1.0, 0.97, 0.92], intensity: 2.2, softness: 0.3 } },
        n3: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine', rays: 'exact', stop: 'skin' } },
        s0: { type: 'shade', x: 820, y: 80, params: { tone: 'film', gloss: 0.3, rough: 0.45, environment: [0.8, 0.85, 1], ambient: 0.5 } },
        vs: { type: 'volumesplats', x: 300, y: 220, params: { width: 70, height: 80, depth: 70, y: 46 } },
        rp: { type: 'renderpoints', x: 560, y: 260, params: { shape: 'splat', blend: 'nearest', grid: 'picture' } },
        s1: { type: 'shade', x: 820, y: 260, params: { tone: 'film', gloss: 0.3, rough: 0.45, environment: [0.8, 0.85, 1], ambient: 0.5 } },
        sc: { type: 'scenes', x: 1080, y: 80, params: { transition: 'cut', pick: 1, names: 'ray march, splats' } },
        out: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('m', 'volume', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'), w('n3', 'surface', 's0', 'surface'), w('g1', 'light', 's0', 'light'),
        w('m', 'volume', 'vs', 'volume'), w('vs', 'out', 'rp', 'points'), w('c1', 'out', 'rp', 'camera'), w('rp', 'surface', 's1', 'surface'), w('g1', 'light', 's1', 'light'),
        w('s0', 'out', 'sc', 'scene0'), w('s1', 'out', 'sc', 'scene1'), w('sc', 'out', 'out', 'source')],
    },
  },
};
