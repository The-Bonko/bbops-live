// bbops live — the weights of a Blend Space (blendspace.js) for what lives on the page: the numbers of a Text.
//
// Where they come from decides when they are known, as for the scenes of a Scenes (scenes.js):
//
//   its sliders and their keys    at the step itself, by the same sum in plain code (mixOf)
//   a wire, a Drive, wander       only the video card knows them: a hidden node writes them down at every step and they
//                                 are read back. They count LATE steps later; made step by step (a render) always exactly so.

import { mixOf } from './blendspace.js';
import { LATE, LOG } from './scenes.js';

// list: [{ id, points, pieces, method, reach, x, y, soft (the names of its numbers), grid (its log, or null) }]
export function createSpaces(list, backend) {
  const by = new Map(list.map((s) => [s.id, { ...s, known: new Map() }])), pending = new Set();
  let epoch = 0, seen = -1;
  const logs = [...by.values()].filter((s) => s.grid);
  const reset = () => { epoch++; seen = -1; for (const s of logs) s.known.clear(); };
  return {
    // The weight of every point at a step. num(name): a number as it is at that step. null: nothing is known yet.
    weights(id, step, num) {
      const s = by.get(id);
      if (!s.grid) return mixOf({ ...s, soft: +num(s.soft) }, { x: +num(s.x), y: +num(s.y) });
      let at = -1, v = null;
      for (const [f, w] of s.known) if (f <= step - LATE && f > at) { at = f; v = w; }
      return v;
    },
    move(id, patch) { if (by.has(id)) Object.assign(by.get(id), patch); },
    read(step) {
      if (step < seen) reset(); // (it went back: what was read belongs to another time)
      seen = step;
      if (pending.size > 4 * logs.length) return;
      const mine = epoch;
      for (const s of logs) {
        const p = backend.readLater(s.grid).then((r) => {
          if (mine !== epoch) return;
          let last = -1;
          for (let c = 0; c < LOG; c++) { const f = r.data[c * 4 + 1] - 1; if (f >= 0) { s.known.set(f, [1, 2].flatMap((row) => [...r.data.slice((row * LOG + c) * 4, (row * LOG + c) * 4 + 4)])); last = Math.max(last, f); } }
          for (const f of s.known.keys()) if (f < last - LOG) s.known.delete(f);
        }).catch(() => {}).finally(() => pending.delete(p));
        pending.add(p);
      }
    },
    settle: () => Promise.all([...pending]),
    reset,
  };
}
