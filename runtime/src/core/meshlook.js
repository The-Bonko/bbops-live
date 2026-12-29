// What a mesh wire holds, counted from the cells of the pass "meshlook" (compile.js): four per triangle, as
//   a.xyz, obj | b.xyz, copy | c.xyz, rows (1 uv, 2 smooth normals, 4 colours per corner) | face, edge, group low, group high
// Corners are in % of the canvas height (the unit of the mesh), from its middle.

export function lookStats(data, n, { groups = [] } = {}) {
  let real = 0, uv = 0, smooth = 0, corners = 0, hard = 0, outer = 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const faces = new Set(), objects = new Set(), copies = new Set();
  const named = groups.map(([name, bit]) => ({ name, mask: 2 ** (bit - 1), tris: 0, faces: new Set() }));
  for (let t = 0; t < n; t++) {
    const at = t * 16;
    if (!(data[at + 3] > 0.5)) continue; // (not a triangle: room that is not used)
    real++;
    for (const k of [0, 4, 8]) for (let a = 0; a < 3; a++) { const v = data[at + k + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    objects.add(Math.round(data[at + 3])); copies.add(Math.round(data[at + 7]));
    const rows = Math.round(data[at + 11]);
    if (rows & 1) uv++;
    if (rows & 2) smooth++;
    if (rows & 4) corners++;
    const face = Math.round(data[at + 12]), edge = Math.round(data[at + 13]);
    faces.add(face);
    if (edge & 56) hard++;
    if (edge & 7) outer++;
    const group = Math.round(data[at + 14]) + Math.round(data[at + 15]) * 65536;
    if (group) for (const g of named) if (Math.floor(group / g.mask) % 2) { g.tris++; g.faces.add(face); }
  }
  return {
    slots: n, real, faces: faces.size, objects: objects.size, copies: copies.size,
    box: real ? { lo, hi, size: hi.map((h, a) => h - lo[a]) } : null,
    rows: { uv, smooth, corners, hard, outer },
    groups: named.map((g) => ({ name: g.name, tris: g.tris, faces: g.faces.size })),
  };
}
