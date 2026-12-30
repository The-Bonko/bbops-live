// bbops live — Cache In: a simulation worked out somewhere else (Houdini, Warp, Newton, code of your own), played back
// from a file as plain points.
//
// The file is a .bbcache (core/cachefile.js): every picture of the simulation, each with the place and size (and
// colour) of every point; row k is the same point in every picture. The runtime (core/caches.js) puts the pictures a
// step looks at into the grid "cache_<id>", CACHE_SLOTS of them at a time, and tells the step in which slots its two
// pictures are and how far it is between them. The kernel only blends those two. So a step always shows the same:
// a cache scrubs, jumps and renders exactly, as a film does, and costs the same however heavy the simulation was.
//
// What the points are doing next is up to the graph: a Camera, a Render Points, a Points block that takes them as
// its source, a Points to Volume.

import { UNIT } from './box.js';
import { PLACE } from './volume.js';
import { CACHE_ACROSS } from '../core/cachefile.js';

// How many points at most, by the target of the project: Web, Desktop, Render.
const BY_TARGET = { low: 65536, high: 262144, ultra: 1048576 };
export const cacheCount = (choice, level) => (choice === 'target' ? BY_TARGET[level] || 262144 : +choice || 65536);

export const cacheIn = {
  group: 'Points', title: 'Cache In',
  also: ['Simulation', 'Sim cache', 'Baked', 'Bake', 'Alembic', 'Houdini', 'Warp', 'Newton', 'CUDA', 'bgeo', 'Point cache', 'Playback', 'Offline'],
  help: 'A simulation that was worked out somewhere else, played back from a file: a .bbcache, with every picture of the simulation in it. Write one from Houdini, NVIDIA Warp or code of your own with tools/makecache.mjs (from .ply or .npy files, one per picture) or tools/cache/bbcache.py. ' +
    'The points come out as plain points, so every node for points works on them: a Camera and a Render Points to see them, a Points block to let them go on from where the cache is, a Points to Volume for light and shadow. ' +
    'It follows the timeline and blends between two pictures of the file, so it scrubs and renders exactly, however heavy the simulation was. The cache stands in the middle, as large as "size". A chosen file stays in this browser, as a film does.',
  in: [], types: { out: 'points' },
  params: {
    src: { v: '', text: true, file: '.bbcache,.gz', asset: true, help: 'the address of a .bbcache, or choose a file' },
    start: { v: 0, min: -3600, max: 3600, soft: [0, 20], wire: false, help: 'the second of the timeline at which the cache begins. Before it the first picture stands still' },
    speed: { v: 1, min: -8, max: 8, soft: [0, 2], wire: false, help: '1 is as it was written, 0.5 half as fast, 0 holds it still. Between two pictures of the file the points go in a straight line' },
    end: { v: 'hold', fixed: true, choice: ['hold', 'loop', 'swing'], help: 'after the last picture: stay on it, start again, or run back and forth' },
    ...PLACE,
    size: { tab: 'Place', v: 80, min: 1, max: 800, soft: [5, 200], help: 'how large the cache is: the longest side of the box around all its pictures, in % of the canvas height' },
    turn: { tab: 'Place', v: 0, min: -180, max: 180, help: 'around the upright axis, in degrees' },
    tilt: { tab: 'Place', v: 0, min: -180, max: 180, help: 'forwards or backwards, in degrees' },
    dot: { v: 1, min: 0, max: 20, soft: [0, 4], help: 'how large the points are, in times what the file says. A file without sizes has points of 1/250 of its box' },
    points: { v: 'target', choice: ['target', '4096', '16384', '65536', '262144', '1048576'], help: 'how many points at most. A cache with more is thinned evenly, one with fewer leaves rows empty. "target" follows the target of the project: Web 65536, Desktop 262144, Render 1048576' },
    ready: { v: 0, hidden: true }, // 1 once pictures of the cache are in the grid (core/caches.js)
    a: { v: 0, hidden: true }, b: { v: 0, hidden: true }, mix: { v: 0, hidden: true }, // the slots of the two pictures of this step, and how far between them
    rate: { v: 0, hidden: true }, // pictures a second, for how fast a point goes
  },
  count: (get, into, level) => cacheCount(String(get('points')), level),
  out: { out: (c) => {
    c.lib('quat');
    const n = cacheCount(c.choice('points'), c.level), rows = Math.ceil(n / CACHE_ACROSS), g = c.cached(n);
    return `  let cell: vec2i = vec2i(i32(i % ${CACHE_ACROSS}u) * 2, i32(i / ${CACHE_ACROSS}u));
  let ra: vec2i = cell + vec2i(0, i32(${c.u('a')} + 0.5) * ${rows});
  let rb: vec2i = cell + vec2i(0, i32(${c.u('b')} + 0.5) * ${rows});
  let pa: vec4f = ${g}Raw(ra);
  let pb: vec4f = ${g}Raw(rb);
  let ca: vec4f = ${g}Raw(ra + vec2i(1, 0));
  let cb: vec4f = ${g}Raw(rb + vec2i(1, 0));
  let both: bool = pa.w > 0.0 && pb.w > 0.0;
  // A point that is in one of the two pictures only stands where it is there, and grows or shrinks.
  let m: f32 = clamp(${c.u('mix')}, 0.0, 1.0);
  let at: vec3f = select(select(pb.xyz, pa.xyz, pa.w > 0.0), mix(pa.xyz, pb.xyz, m), both);
  let col: vec4f = select(select(cb, ca, pa.w > 0.0), mix(ca, cb, m), both);
  let unit: f32 = max(${c.u('size')}, 0.0) * ${UNIT};
  let turned: vec4f = qTurn(radians(${c.u('turn')}), radians(${c.u('tilt')}), 0.0);
  let mid: vec3f = vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  let there: bool = ${c.u('ready')} > 0.5 && max(pa.w, pb.w) > 0.0;
  let goes: vec3f = select(vec3f(0.0), qRot(turned, pb.xyz - pa.xyz) * unit * ${c.u('rate')}, both);
  let size: f32 = mix(pa.w, pb.w, m) * unit * max(${c.u('dot')}, 0.0);
  return mkPoint(mid + qRot(turned, at) * unit, 0.0, goes, 0.0, select(vec4f(0.0), vec4f(col.rgb * col.a, col.a), there), select(0.0, size, there), 0.0, f32(i), 0.0);`;
  } },
  uses: ['a heavy simulation from Houdini or Warp that plays on a phone', 'physics worked out for hours once, scrubbed on the timeline like a film'],
};
