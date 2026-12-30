// bbops live studio: where a place in space is on the screen, and back.
//
// Plain sums, without a page, so tools/gizmo3d.mjs can test them against the kernels. They follow the agreement on the
// camera (CONCEPT.md; the kernels: "camera" in runtime/src/graph/nodes.js and cameraParts in shade.js). Change one and
// change the other.
//
// A place is [x, y, z] in % of the canvas height from the middle of the canvas: x to the right, y down, z towards you.
// A place on the screen is [x, y], also in % of the canvas height from the middle.

const rad = (d) => ((+d || 0) * Math.PI) / 180;
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// The rows of a camera that turns, tilts and rolls (degrees): right on the screen, down on the screen, and back (towards
// you). The same as the kernels (cameraParts in shade.js); the view camera (viewcam.js) uses them too.
export function rowsOf({ turn, tilt, roll }) {
  const y = rad(turn), x = rad(tilt), z = rad(roll), { sin, cos } = Math;
  const a = [cos(y), 0, sin(y)], b = [sin(y) * sin(x), cos(x), -cos(y) * sin(x)];
  return [plus(a.map((q) => q * cos(z)), b, -sin(z)), plus(a.map((q) => q * sin(z)), b, cos(z)), [-sin(y) * cos(x), sin(x), cos(y) * cos(x)]];
}

// cam: the parameters of a Camera, or null: straight from the front, without a vanishing point.
// to(P) gives { at, s }: the place on the screen and how large one unit is there; null behind the camera.
// ray(at) gives { o, d }: the line in space that is seen as that one place on the screen.
// look: the way the camera looks, as a direction in space.
export function eyeOf(cam) {
  const c = { mode: 'orbit', turn: 0, tilt: 0, roll: 0, distance: 200, zoom: 1, projection: 'flat', right: 0, up: 0, back: 200, lens: 200, ...cam };
  const free = c.mode === 'free', flat = free ? c.ortho === 'on' : c.projection === 'flat', zoom = Math.max(+c.zoom, 0.0001);
  const rows = rowsOf(c);
  const from = free ? [+c.right, -c.up, +c.back] : [0, 0, 0], far = Math.max(free ? +c.lens : +c.distance, 1);
  const stands = free ? 0 : far; // the z of the camera in its own space
  const back = (v) => [0, 1, 2].map((i) => rows[0][i] * v[0] + rows[1][i] * v[1] + rows[2][i] * v[2]);
  return {
    look: rows[2].map((q) => -q),
    to(P) {
      const p = plus(P, from, -1), v = rows.map((r) => dot(r, p)), w = stands - v[2];
      if (!flat && w <= far * 0.02) return null;
      const s = flat ? zoom : (zoom * far) / w;
      return { at: [v[0] * s, v[1] * s], s };
    },
    ray([sx, sy]) {
      const o = flat ? [sx / zoom, sy / zoom, 0] : [0, 0, stands], d = flat ? [0, 0, -1] : [sx / zoom, sy / zoom, -far];
      return { o: plus(back(o), from), d: back(d), flat };
    },
  };
}

// How far along the line through P (direction A, of length 1) the ray comes nearest to it.
export function alongLine({ o, d }, P, A) {
  const r = plus(P, o, -1), b = dot(A, d), c = dot(d, d), k = c - b * b;
  return k > c * 1e-6 ? (b * dot(d, r) - c * dot(A, r)) / k : null;
}
// Where the ray meets the plane through P with the normal N; null when it never does, or only behind the camera.
export function onPlane({ o, d, flat }, P, N) {
  const k = dot(d, N), t = dot(plus(P, o, -1), N) / k;
  return Math.abs(k) > 1e-9 && (flat || t > 0) ? plus(o, d, t) : null;
}

// The numbers of a camera between several, as a Camera Blend mixes them: what is no number is that of the first.
export function blendCams(list, at) {
  if (list.length < 2) return list[0] || null;
  const s = Math.min(1, Math.max(0, +at || 0)) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(s)), out = { ...list[0] };
  for (const [k, v] of Object.entries(out)) if (typeof v === 'number') out[k] = list[i][k] + (list[i + 1][k] - list[i][k]) * (s - i);
  return out;
}

// From the turn of a Shape 3D back to space ("local" in runtime/src/graph/volume.js, the other way round).
export function turned([x, y, z], { turn, tilt, roll }) {
  const a = rad(turn), b = rad(tilt), c = rad(roll), { sin, cos } = Math;
  [x, z] = [x * cos(a) + z * sin(a), z * cos(a) - x * sin(a)];
  [y, z] = [y * cos(b) - z * sin(b), z * cos(b) + y * sin(b)];
  [x, y] = [x * cos(c) - y * sin(c), y * cos(c) + x * sin(c)];
  return [x, y, z];
}

// ------------------------------------------------------------------ which camera
const CAMS = ['cameraview', 'cameramix'], DEEP = ['shade', 'volumesurface', 'volumerender', 'fluidsurface'];
export const MIX_SLOTS = 8;
// Through which camera one level of a graph shows the node id: { cam } with the id of a Camera or a Camera Blend, or
// null for the camera of the project (or none). { flat } when no node behind it looks at depth.
// shown: the nodes whose picture is on the canvas. seen says whether the node is on the way to them.
export function cameraFor(g, id, shown) {
  const wires = (g.wires || []).filter((w) => g.nodes[w.from[0]] && g.nodes[w.to[0]]);
  const walk = (start, from, to) => {
    const list = [...start], been = new Set(list);
    for (const at of list) for (const w of wires) if (w[from][0] === at && !been.has(w[to][0])) { been.add(w[to][0]); list.push(w[to][0]); }
    return list;
  };
  // The node a wire comes from, as if there were no Nulls.
  const origin = (w) => {
    const been = new Set();
    while (w && g.nodes[w.from[0]].type === 'null' && !been.has(w)) { been.add(w); const at = w.from[0]; w = wires.find((q) => q.to[0] === at && q.to[1] === 'source'); }
    return w?.from[0];
  };
  const camOf = (n) => {
    if (g.nodes[n].type === 'camera') return n;
    if (!CAMS.includes(g.nodes[n].type)) for (const w of wires) if (w.to[0] === n) { const o = origin(w); if (CAMS.includes(g.nodes[o]?.type)) return o; }
    return null;
  };
  const up = new Set(walk(shown, 'to', 'from')), seen = up.has(id), after = walk([id], 'from', 'to').slice(1), list = seen ? after.filter((n) => up.has(n)) : after;
  for (const n of list) { const cam = camOf(n); if (cam) return { cam, seen }; }
  // A Shade without a camera of its own takes the one its depth was made with.
  for (const n of list) if (g.nodes[n].type === 'shade') for (const m of walk([n], 'to', 'from')) { const cam = camOf(m); if (cam) return { cam, seen }; }
  return { cam: null, seen, flat: !list.some((n) => DEEP.includes(g.nodes[n].type)) };
}
