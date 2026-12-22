// bbops live studio — Gaussian splats: captures from outside, as points.
// The list of all examples is made in ../examples.js. The captures are in ../splats/ (made by tools/makesplats.mjs).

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
};
