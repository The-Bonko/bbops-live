// bbops live — sharp shadows of triangles from every lamp of a Shade, in one map.
//
// "point shadows" gives the triangles of a Render Mesh a sharp shadow of the first Light (pointshadow.js, mesh.js: one map
// per Render Mesh). With "mesh shadows" on "every lamp" the Shade gets one hidden Mesh Shadows instead, for all of its
// Render Meshes and all of its lamps (up to 8) together, in one grid: so a Shade with five lamps and two meshes reads one
// texture for them, where one map per lamp and mesh would read ten (16 is the most a kernel reads).
//
// The grid holds a region per lamp, laid in rows (layoutOf), each as large as its kind needs:
//
//   a sun    SUN cells each way: the world as the sun sees it, along straight lines (seenByLamp, as the first lamp's map
//            of pointshadow.js, and as large: 2048 on Desktop, 1024 on Web)
//   a lamp   six tiles of FACE cells, 2 across and 3 down, the six sides of a cube around the lamp (+x -x +y -y +z -z):
//            every way it shines, and a straight edge of a triangle stays straight in each of them, so a large face beside
//            the lamp is drawn right (512 cells on Desktop, 256 on Web: a side sees a quarter turn, so that is finer than
//            the map of the sun near the lamp, where its shadows fall)
//
// Which lamp is a sun is known before compiling (resolvePointShadows writes it into "kinds"), so a grid has room for the
// lamps there are and no more: Island at dusk (a sun and three lamps) 42 MB on Desktop, where a region of the largest
// kind for every lamp took 101 MB. The Shade reads the grid by lamp ("out" turns a place in the region of lamp k, with k
// in its y, into a cell of the grid), so it needs no layout of its own.
//
// Every cell keeps how far the nearest triangle is from the lamp (along the axis of its side, for a lamp), 0 where there
// is none. A triangle is drawn once per lamp and side; it is cut at the edge of its tile in the fragment (a tile has no
// edge of its own on the card), and a side that it does not reach costs no pixel. A triangle that glows (its material has
// emission) casts no shadow of a lamp: such a lamp mostly sits inside what glows (meshglow.js). The sun still sees it.

import { veilSearch } from './pointshadow.js';

export const MOST_LAMPS = 8;
export const MESH_SLOTS = 4;
// Cells of the map of a sun and of a side of the cube of a lamp: on the Web target half.
export const sunOf = (c) => (c.level === 'low' ? 1024 : 2048);
export const faceOf = (c) => (c.level === 'low' ? 256 : 512);
const lampCount = (c) => { let n = 0; while (n < MOST_LAMPS && c.wired(`l${n}a`)) n++; return Math.max(n, 1); };
// kinds: a letter per lamp, "s" a sun, "p" a lamp. Rows from the left top, as wide as a sun (or twice, when that would
// grow taller than the 8192 cells a grid may have): { size: [w, h], at: [[x, y] per lamp] }.
export function layoutOf(kinds, sun, face) {
  for (const W of [sun, 2 * sun, 4 * sun]) {
    let x = 0, y = 0, row = 0;
    const at = [...kinds].map((k) => {
      const [w, h] = k === 's' ? [sun, sun] : [2 * face, 3 * face];
      if (x + w > W) { x = 0; y += row; row = 0; }
      const here = [x, y];
      x += w; row = Math.max(row, h);
      return here;
    });
    if (y + row <= 8192 || W === 4 * sun) return { size: [W, Math.max(y + row, 1)], at };
  }
}
const kindsOf = (c, n) => { const k = String(c.choice('kinds') || ''); return Array.from({ length: n }, (_, j) => (k[j] === 's' ? 's' : 'p')).join(''); };
const layout = (c) => layoutOf(kindsOf(c, lampCount(c)), sunOf(c), faceOf(c));
// (lamp k in the y of a place in its region, for "out")
const BAND = '65536.0';

// The sides of a cube: a way from the lamp in the space of side f, xy across, z along its axis. And which side a way falls on.
export const CUBE_TEXT = /* wgsl */ `
fn cubeSide(f: i32, v: vec3f) -> vec3f {
  if (f == 0) { return vec3f(-v.z, v.y, v.x); }
  if (f == 1) { return vec3f(v.z, v.y, -v.x); }
  if (f == 2) { return vec3f(v.x, -v.z, v.y); }
  if (f == 3) { return vec3f(v.x, v.z, -v.y); }
  if (f == 4) { return v; }
  return vec3f(-v.x, v.y, -v.z);
}
fn cubeOf(v: vec3f) -> i32 {
  let a: vec3f = abs(v);
  var f: i32 = 4;
  if (a.x >= a.y && a.x >= a.z) { f = 0; } else if (a.y >= a.z) { f = 2; }
  if ((f == 0 && v.x < 0.0) || (f == 2 && v.y < 0.0) || (f == 4 && v.z < 0.0)) { f = f + 1; }
  return f;
}
`;

const MID = 'U.grid * 0.5';
const NEAR = '0.5'; // (how near the lamp a triangle is still drawn, in cells)

export const meshShadows = {
  hidden: true, group: 'Utility', title: 'Mesh Shadows', help: 'The meshes as every lamp sees them, in one map.',
  takes: () => '', // (of a triangle it reads its corners and no more: smartbake.js)
  params: { kinds: { v: '', hidden: true, text: true, help: 'which lamp is a sun (s) and which a lamp (p), one letter each: filled in by resolvePointShadows' } },
  in: [...Array.from({ length: MESH_SLOTS }, (_, k) => ({ name: `mesh${k}`, type: 'mesh' })), { name: 'room' },
    ...Array.from({ length: MOST_LAMPS }, (_, k) => ['a', 'b', 'c'].map((s) => ({ name: `l${k}${s}` }))).flat()],
  types: { out: 'value' },
  hold: {
    prec: 'r32', scale: () => 1,
    steps: (c0) => {
      const n = lampCount(c0);
      return [{ to: '', size: layout(c0).size, count: Array.from({ length: MESH_SLOTS }, (_, k) => `mesh${k}`), per: 6 * n, blend: () => 'nearest', more: 4, tri: true,
        splat: (c) => {
          c.lib('lights'); c.lib('seenbylamp'); c.lib('cube');
          const S = sunOf(c), F = faceOf(c), kinds = kindsOf(c, n), { size: [W, H], at } = layoutOf(kinds, S, F), meshes = Array.from({ length: MESH_SLOTS }, (_, k) => `mesh${k}`).filter((m) => c.wired(m));
          const lamp = (k) => `la = ${c.in(`l${k}a`, MID)}; lb = ${c.in(`l${k}b`, MID)}; lc = ${c.in(`l${k}c`, MID)}; at = vec2f(${at[k][0]}.0, ${at[k][1]}.0); room = ${kinds[k] === 's' ? 'true' : 'false'};`;
          // (the ends first, then one chain of ifs that finds the mesh of triangle t)
          const ends = meshes.map((m, j) => `  let e${j}: u32 = ${j ? `e${j - 1}` : '0u'} + u32(max(${c.trisMany(m)}, 0.0) + 0.5);`).join('\n');
          const chain = meshes.map((m, j) => `${j ? ' else ' : '  '}if (t < e${j}) { tr = ${c.tris(m)}(t${j ? ` - e${j - 1}` : ''}); }`).join('');
          return `  var s: Splat;
  s.pos = vec4f(0.0, 0.0, -1.0, 1.0);
  s.col = vec4f(0.0);
  s.fw = 0.0;
  s.more = vec4f(0.0);
  let j: u32 = i % ${6 * n}u;
  let t: u32 = i / ${6 * n}u;
  let k: u32 = j / 6u;
  let f: i32 = i32(j % 6u);
${ends}
  var tr: Tri;
  tr.obj = 0.0;
${chain}
  if (tr.obj < 0.5) { return s; }
  var la: vec4f = vec4f(0.0);
  var lb: vec4f = vec4f(0.0);
  var lc: vec4f = vec4f(0.0);
  // (where the region of this lamp begins, in cells, and whether it has the room of a sun)
  var at: vec2f = vec2f(0.0);
  var room: bool = false;
${Array.from({ length: n }, (_, k) => `  ${k ? '} else ' : ''}if (k == ${k}u) { ${lamp(k)}`).join('\n')}
  }
  let sun: bool = la.w > 0.5;
  // (a lamp that is off, or casts no shadow, costs nothing; a sun has one side, and what glows casts no shadow of a lamp)
  if (lc.y < 0.5 || max(lb.r, max(lb.g, lb.b)) <= 0.0 || (sun && f > 0) || sun != room || (!sun && max(tr.glow.r, max(tr.glow.g, tr.glow.b)) > 0.0)) { return s; }
  let face: vec3f = cross(tr.c - tr.a, tr.b - tr.a);
  if (length(face) < 0.0000000001) { return s; }
  let r: i32 = i32(corner.x + 0.5);
  let q: vec3f = select(tr.a, select(tr.b, tr.c, r == 2), r >= 1);
  let w: vec3f = q - vec3f(${MID}, 0.0);
  let reach: f32 = ${c.in('room', MID)}.x;
  // Further from the lamp the more it is seen from its side, or a slope would lie in its own shadow (as in mesh.js).
  let l: vec3f = lampAt(la, lb, lc, q).xyz;
  let lean: f32 = clamp(abs(dot(normalize(face), l)), 0.12, 1.0);
  let slope: f32 = sqrt(1.0 - lean * lean) / lean;
  if (sun) {
    let m: vec4f = seenByLamp(la, lb, lc, reach, w);
    let far: f32 = m.z + slope * min(4.0 / (m.w * ${S}.0) + 0.3, 1.5);
    // (a row of the grid runs down, as y of clip space runs up)
    let px: vec2f = at + (m.xy * 0.5 + 0.5) * ${S}.0;
    s.pos = vec4f(px.x / ${W}.0 * 2.0 - 1.0, 1.0 - px.y / ${H}.0 * 2.0, far * m.w * 0.0625, 1.0); // (a depth in a straight line: see mesh.js)
    s.col = vec4f(far, 0.0, 0.0, 1.0);
    s.more = vec4f(m.xy, 1.0, 0.0);
    return s;
  }
  // A side of the cube around the lamp: a straight edge stays straight, and what lies behind the lamp is cut off by the card.
  let e: vec3f = cubeSide(f, w - vec3f(la.xy - ${MID}, la.z));
  let mid: vec2f = at + (vec2f(f32(f % 2), f32(f / 2)) + 0.5) * ${F}.0;
  let far: f32 = e.z + slope * min(4.0 * max(e.z, ${NEAR}) / ${F}.0 + 0.3, 1.5);
  s.pos = vec4f((mid.x / ${W}.0 * 2.0 - 1.0) * e.z + e.x * ${(F / W).toFixed(8)}, (1.0 - mid.y / ${H}.0 * 2.0) * e.z - e.y * ${(F / H).toFixed(8)}, e.z - ${NEAR}, e.z);
  s.col = vec4f(far, 0.0, 0.0, 1.0);
  s.more = vec4f(e, 0.0);
  return s;`;
        },
        // (cut at the edge of its tile)
        frag: () => `  let e: vec2f = more.xy / max(more.z, 0.000001);
  if (more.z <= 0.0 || max(abs(e.x), abs(e.y)) > 1.0) { return vec4f(0.0, 0.0, 0.0, -1.0); }
  return vec4f(col.x, 0.0, 0.0, 1.0);`,
      }];
    },
  },
  // p: a place in the region of lamp k, in cells, with k * BAND added to its y.
  out: { out: (c) => { const { size: [W, H], at } = layout(c); return `  let k: i32 = i32(floor(p.y / ${BAND}));
  var o: vec2i = vec2i(0);
${at.map(([x, y], k) => `  ${k ? 'else ' : ''}if (k == ${k}) { o = vec2i(${x}, ${y}); }`).join('\n')}
  return ${c.grid}Raw(clamp(vec2i(floor(vec2f(p.x, p.y - f32(k) * ${BAND}))) + o, vec2i(0), vec2i(${W - 1}, ${H - 1})));`; } },
};

// For the Shade: how much of the light of lamp k gets to "w" (a place of the world, from the middle of the canvas), from
// 0 to 1, by the grid of a Mesh Shadows wired into "meshveil". n: how many lamps that grid holds.
export const meshVeilOf = (c, k, n, lamp, room) => c.fn(`meshVeil${k}`, 'f32', () => {
  c.lib('lights'); c.lib('seenbylamp'); c.lib('cube');
  const S = sunOf(c), F = faceOf(c);
  return `  let a: vec4f = ${lamp[0]};
  let cc: vec4f = ${lamp[2]};
  var m: vec4f;
  // (in the region of this lamp: Mesh Shadows knows where that lies in its grid)
  var lo: vec2f = vec2f(0.0);
  var size: f32 = ${S}.0;
  var spot: vec2f;
  var k: f32;
  // (the side of a lamp has fewer cells than a sun: a wider last look keeps the steps of its edges out of sight)
  var least: f32 = 1.0;
  if (a.w > 0.5) {
    m = seenByLamp(a, ${lamp[1]}, cc, ${room}, w);
    if (max(abs(m.x), abs(m.y)) >= 1.0) { return 1.0; }
    spot = lo + (m.xy * 0.5 + 0.5) * size;
    k = m.w * ${S / 2}.0;
  } else {
    let v: vec3f = w - vec3f(a.xy - U.grid * 0.5, a.z);
    let f: i32 = cubeOf(v);
    let e: vec3f = cubeSide(f, v);
    if (e.z <= ${NEAR}) { return 1.0; }
    size = ${F}.0;
    lo = vec2f(f32(f % 2), f32(f / 2)) * size;
    spot = lo + (e.xy / e.z * 0.5 + 0.5) * size;
    // (how far along the axis of its side, as the grid keeps it; and the cells of the grid in one cell of the world there)
    m = vec4f(e.xy / e.z, e.z, 1.0 / e.z);
    k = 0.5 * size / e.z;
    least = 2.0;
  }
  let hi: vec2f = lo + vec2f(size - 1.0);
${veilSearch(c, (at, then) => `${at}{ let g: vec4f = ${c.in('meshveil', `clamp(spot + o, lo, hi) + vec2f(0.0, ${k}.0 * ${BAND})`)}; if (g.x > 0.0 && g.x < m.z - near) { ${then} } }`, 'least')}`;
}, ', w: vec3f');

// Kernel text for lampText (shade.js): lamp k of n, its light l<k>.w less where a triangle stands between it and the place.
export const meshVeilText = (c, k, n, lamp, cam) => `  {
    let lift: vec3f = at + n * 0.75${cam ? ' - vec3f(row0.w, row1.w, row2.w)' : ''};
    let free: vec3f = ${cam ? 'row0.xyz * lift.x + row1.xyz * lift.y + row2.xyz * lift.z' : 'lift'};
    if (l${k}.w > 0.0 && lc${k}.y > 0.5 && dot(n, l${k}.xyz) > 0.0) { l${k}.w = l${k}.w * mix(1.0, ${meshVeilOf(c, k, n, lamp, `max(${c.has('shadowRoom') ? c.u('shadowRoom') : '100.0'}, 1.0) * 0.01 * U.grid.y`)}(p, free), clamp(${c.u('pointShadows')}, 0.0, 1.0)); }
  }
`;
