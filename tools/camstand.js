// The camera stand-in as a change of a graph: every Camera In becomes a Film In that plays a film of tools/camfeed.py.
// A film shows the picture of the very step that is asked for, and a tracker or a Live Depth looks at that picture before
// the step is made (runtime/src/core/trackers.js, depths.js), so such a graph draws the same picture every run. A live
// camera cannot: it gives its pictures when it has them. Used in Node (camfeed.mjs) and in the page of a test
// (graph.html).

// What a Film In keeps of a Camera In: the place in the picture. (Its own settings are only for a camera.)
const CAMERA_ONLY = ['facing', 'mirror', 'size'];

const graphsOf = (job) => [job.graph, ...(job.comps || []).map((c) => c.graph)].filter(Boolean);
export const hasCamera = (job) => graphsOf(job).some((g) => Object.values(g.nodes || {}).some((n) => n.type === 'camerain'));

// Which film a graph looks at: a face for a Face Tracker or a Live Depth, a hand for a Hand Tracker, and the face with a
// hand under its chin ("both") when it has the one and the other, so each tracker finds something. Nothing to track: a hand.
const hasType = (job, types) => graphsOf(job).some((g) => Object.values(g.nodes || {}).some((n) => types.includes(n.type)));
export const filmFor = (job) => {
  const face = hasType(job, ['facetracker', 'livedepth']);
  return face && hasType(job, ['handtracker']) ? 'both' : face ? 'face' : 'hand';
};

// steady: a Live Depth is replaced too, by a made-up depth film (camfeed.py): the model differs in its last bits from run
// to run, so a checksum would not repeat. Only for the tests; the pictures of the Library keep the model.
function standDepth(g) {
  for (const [id, n] of Object.entries(g.nodes)) {
    if (n.type !== 'livedepth') continue;
    const from = g.wires.find((w) => w.to[0] === id && w.to[1] === 'source')?.from;
    n.type = 'filmin';
    n.params = { src: '/out/camfeed/depth.mp4', end: 'loop' };
    g.wires = g.wires.filter((w) => w.to[0] !== id);
    // (what came out of its "picture" is the picture it looked at)
    if (from) for (const w of g.wires) if (w.from[0] === id && w.from[1] === 'picture') w.from = [...from];
  }
}

export function feed(job, { steady = false } = {}) {
  if (!hasCamera(job)) return job;
  const out = structuredClone(job), name = filmFor(job);
  for (const g of graphsOf(out)) {
    if (steady) standDepth(g);
    for (const n of Object.values(g.nodes)) {
      if (n.type !== 'camerain') continue;
      n.type = 'filmin';
      const params = { ...n.params };
      for (const p of CAMERA_ONLY) delete params[p];
      n.params = { ...params, src: `/out/camfeed/${name}.mp4`, end: 'loop' };
    }
  }
  out.models = '/models/';
  return out;
}
