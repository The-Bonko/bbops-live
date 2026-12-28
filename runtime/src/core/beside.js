// bbops live — what works beside the frames (Live Depth, the trackers, Trace, the cooked meshes), as one: index.js calls
// each of these on all of them.
export const together = (list) => ({
  ...Object.fromEntries(['touch', 'film', 'again', 'update', 'live', 'destroy'].map((k) => [k, (...a) => { for (const x of list) x[k](...a); }])),
  async exact(...a) { for (const x of list) await x.exact(...a); },
  loaded: () => Promise.all(list.map((x) => x.loaded())),
  saved: () => Promise.all(list.map((x) => x.saved())),
  get problems() { return list.flatMap((x) => x.problems); },
  status: () => list.flatMap((x) => x.status()),
});
