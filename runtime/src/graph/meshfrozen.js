// bbops live — the hidden node that reads the mesh of a frozen node from its file (freeze.js says what Freeze is; it
// stands apart from it so that the studio can use freeze.js without the whole library).

import { cookedMesh, slimMesh, fullLayout } from './cook.js';
import { FROZEN_MOST } from './freeze.js';

const trisOf = (c) => Math.max(1, Math.min(FROZEN_MOST, Math.round(+c.choice('tris') || 1)));

export const meshfrozen = {
  sop: true, cook: true, frozen: true, hidden: true, rule: 'verb', added: '2027-01-01', topics: ['3D'], group: 'Points', title: 'Frozen mesh',
  help: 'The mesh of a frozen node, read from the file it was kept in. The build puts it in the place of a node that is frozen (Freeze, in the menu of a mesh node); it is not a node to add.',
  in: [],
  types: { mesh: 'mesh' },
  params: {
    src: { v: '', text: true, asset: true, help: 'the file the mesh is kept in' },
    tris: { v: 1, min: 1, max: FROZEN_MOST, step: 1, help: 'how many triangles the file holds' },
    full: { v: 'off', choice: ['off', 'on'], hidden: true, help: '"on": the file holds the whole of every triangle, with its pictures and the light it gives of itself (a frozen Mesh In, a shape that glows)' },
  },
  count: (get) => Math.max(1, Math.min(FROZEN_MOST, Math.round(+get('held') || +get('tris') || 1))),
  out: { mesh: (c) => (c.choice('full') === 'on' ? slimMesh(c, c.cooked(trisOf(c), fullLayout().cells), fullLayout()) : cookedMesh(c, c.cooked(trisOf(c)))) },
  many: { mesh: (c) => `  return ${c.cooked(trisOf(c), c.choice('full') === 'on' ? fullLayout().cells : 0)}Raw(vec2i(0, 0)).x;` },
};
