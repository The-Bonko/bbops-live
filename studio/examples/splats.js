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
};
