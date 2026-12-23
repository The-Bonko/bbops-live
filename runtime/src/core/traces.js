// bbops live — the Trace nodes while they run (curves/nodes.js, curves/trace.js), beside the frames.
//
// As for a tracker (pixeltrackers.js) the graph has a pass that draws the picture to look at, small, and those pixels
// come back from the video card. Here that is all: the numbers go to the curves as they are (curves/run.js), and the
// Trace node makes its outlines of them when the curves are worked out, with the sliders of that moment.
//
//   live                 every new picture is looked at when the last one is done: the curves are a picture or two behind
//   run(), step(),       before every step the picture of that very step is looked at, so a render is exact and the
//   between()            same every time
//
// A picture that stands still is looked at once.

import { pane } from './pane.js';

// list: "traces" of the graph (compile.js). seen(id, { w, h, value, k }): the curves take it. The rest as for
// createPixelTrackers.
export function createTraces(list, { backend, feed, changed, seen }) {
  let dead = false, version = 0, pictures = 0, byHand = 0;
  const view = () => `${pane.w}x${pane.h}`;
  const items = list.map((l) => ({ ...l, busy: false, seenAt: '', message: '' }));

  // What is in the feed now. The canvas lies in the corner of a square of "side" pixels, its longest side filling it.
  async function read(x) {
    const k = x.side / Math.max(pane.w, pane.h), w = Math.max(2, Math.round(pane.w * k)), h = Math.max(2, Math.round(pane.h * k));
    const { data } = await backend.readLater(x.feed, Math.min(h, x.side));
    if (dead || backend.lost) return null;
    const value = new Float32Array(w * h);
    for (let y = 0, o = 0; y < h; y++) for (let i = 0, j = y * x.side * 4; i < w; i++, o++, j += 4) value[o] = data[j];
    return { w, h, value, k: 1 / k };
  }
  const keyOf = (x, step) => `${version} ${x.moves || x.live ? step + ' ' + pictures : ''} ${view()}`;
  const failed = (x) => (e) => { if (!dead) { x.message = String(e.message || e); console.warn('bbops live: ' + x.message); } };

  return {
    touch() { version++; },
    film() { pictures++; },
    again() {},
    update() {},
    live(step, inView = null) {
      if (byHand || dead) return;
      for (const x of items) {
        if (!x.wired || x.busy || (inView && !inView.has('m:' + x.id))) continue;
        const key = keyOf(x, step);
        if (key === x.seenAt) continue;
        x.seenAt = key; x.busy = true;
        feed(x.feed, step);
        read(x).then((pic) => { if (pic && !byHand) { seen(x.id, pic); x.message = ''; } }).catch(failed(x)).finally(() => { x.busy = false; if (!dead) changed(); });
      }
    },
    async exact(step) {
      byHand++;
      try {
        for (const x of items) {
          if (!x.wired || dead || !feed(x.feed, step)) continue;
          const pic = await read(x);
          if (pic) { seen(x.id, pic); x.seenAt = keyOf(x, step); }
        }
      } finally { byHand--; }
    },
    loaded: () => Promise.resolve(),
    saved: async () => {},
    get problems() { return items.filter((x) => x.message).map((x) => [x.id, x.message]); },
    status: () => [],
    destroy() { dead = true; },
  };
}
