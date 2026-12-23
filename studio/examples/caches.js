// bbops live studio — Caches: simulations worked out somewhere else, played back from a file.
// The list of all examples is made in ../examples.js. The caches are in ../caches/ (made by tools/makecachedemo.mjs).

import { w } from './shared.js';

const LIME = [0.867, 1, 0.459];

export const EXAMPLES = {
  galaxies: {
    title: 'Cache: two galaxies, worked out once',
    // 4,096 stars in two discs that fall through each other. Every star is pulled by every other one: 16 million pulls
    // a step, far more than a page works out live. So it was worked out once, outside the studio
    // (tools/makecachedemo.mjs, as Houdini or NVIDIA Warp would), and written as a .bbcache: 72 pictures of the
    // simulation. The Cache In only plays that file, on the timeline, and blends between two pictures: it scrubs and
    // renders exactly, and costs the same as 4,096 points that stand still. "swing" runs it back and forth. The points
    // are plain points, so the Camera and the Render Points are the ones every graph uses. Drop a .bbcache of your own
    // on the graph, or write one with tools/makecache.mjs or tools/cache/bbcache.py.
    ledger: { technique: 'a simulation from a file', ground: 'blue', composition: 'spread over the whole canvas', motion: 'two discs fall through each other, camera turns', input: 'none' },
    wall: { at: 2.4 },
    graph: {
      format: 2, ground: '#3b5bff',
      nodes: {
        ci: { type: 'cachein', x: 40, y: 80, name: 'the simulation', params: { src: 'caches/galaxies.bbcache.gz', end: 'swing', size: 200, dot: 1.6 } },
        t1: { type: 'time', x: 40, y: 420, params: { speed: 5 } },
        cv: { type: 'cameraview', x: 300, y: 380, ports: ['turn'], params: { tilt: -32, distance: 260, zoom: 1, fog: 0 } },
        rp: { type: 'renderpoints', x: 560, y: 80, params: { shape: 'gaussian', blend: 'add', grid: 'picture' } },
        c1: { type: 'colour', x: 560, y: 380, params: { colour: LIME } },
        m1: { type: 'math', x: 820, y: 80, params: { op: 'multiply' } },
        out: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('ci', 'out', 'rp', 'points'), w('t1', 'out', 'cv', 'p:turn'), w('cv', 'out', 'rp', 'camera'), w('rp', 'out', 'm1', 'a'), w('c1', 'out', 'm1', 'b'), w('m1', 'out', 'out', 'source')],
    },
  },
};
