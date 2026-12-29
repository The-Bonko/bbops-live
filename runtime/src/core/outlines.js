// bbops live — the outlines of the Shape 3D nodes on "outline" (graph/outline.js): baked into the grid of each node once
// when the graph is there and again when the outline changes, so a new outline needs no new kernels.

import { bakeOutline, OUTLINE_N } from '../graph/outline.js';

// list: [{ id, grid, path }]. changed(): draw again.
export function createOutlines(list, { backend, changed }) {
  const items = list.map((m) => ({ ...m, sentAt: '' }));
  return {
    has: (k) => items.some((m) => k === m.id + '_outline'),
    load(k, v) { const m = items.find((x) => k === x.id + '_outline'); if (!m || m.path === v) return; m.path = v; m.sentAt = ''; changed(); },
    // Before the steps of a frame: a grid that is new (or empty again) gets its balls.
    send() {
      for (const m of items) {
        const at = `${backend.allocW} ${backend.allocH}`;
        if (!backend.allocW || m.sentAt === at) continue;
        m.baked = bakeOutline(m.path); backend.writeRowsAt(m.grid, 0, OUTLINE_N, m.baked.data); m.sentAt = at;
      }
    },
    path: (id) => items.find((m) => m.id === id || m.id.endsWith('_' + id))?.path,
    forget() { for (const m of items) m.sentAt = ''; },
  };
}
