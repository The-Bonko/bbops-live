// The graphs that tools/measure/bakebudget.mjs (on this machine) and tools/phone/bake.html (on a laptop or a phone)
// measure: what a mesh costs a picture while the camera turns, live against baked
// (plan/smart-bake-viewport-1-jan-2027.md, choice B). No imports: Node and the browser both read it.
//
// A sphere of quads, every face pushed out a little (Poly Extrude: seven places per triangle, five of them a triangle) and
// twisted (Mesh Deform): a chain of two live nodes, as a title or a tower has. "live" draws it as it is: Render Mesh works
// the chain out in every corner of every place, in each of its passes. "baked" puts a Mesh Compact before the Render
// Mesh: the chain is worked out once, and Render Mesh reads ten texels a triangle. "shade" lights it with a Shade (one
// more pass of Render Mesh for its material, and the light); "plain" is the "out" of Render Mesh alone (two passes).

const w = (a, b, c, d) => ({ from: [a, b], to: [c, d] });

// places: how many places the chain has room for (7 per triangle of the sphere); about 5 in 7 are a triangle.
// chain: how many Poly Extrudes stand in a row (each makes seven places of one; a title with bevels has two or three).
export const scene = (places, baked, shade = true, shadows = false, chain = 1) => {
  const tris = Math.max(8, Math.round(places / 7 ** chain)), cols = Math.max(4, Math.round(Math.sqrt(tris))), rows = Math.max(2, Math.round(tris / (2 * cols)));
  const last = baked ? 'mk' : 'md';
  return { format: 2, detail: 'fine', ground: '#08090b', nodes: {
    s: { type: 'shape3d', params: { shape: 'sphere', width: 60, height: 60, depth: 60, columns: cols, rows } },
    pe: { type: 'polyextrude', params: { distance: 1.5, inset: 0.2, numbers: 'kept' } },
    ...(chain > 1 ? { pe2: { type: 'polyextrude', params: { distance: 0.6, inset: 0.25, numbers: 'kept' } } } : null),
    ...(chain > 2 ? { pe3: { type: 'polyextrude', params: { distance: 0.3, inset: 0.3, numbers: 'kept' } } } : null),
    md: { type: 'meshdeform', params: { mode: 'twist', amount: 2, axis: 'y' } },
    ...(baked ? { mk: { type: 'meshcompact', params: { triangles: '1048576' } } } : null),
    ca: { type: 'cameraview', params: { turn: 30, tilt: -15, distance: 200 }, drives: { turn: { source: 'time', shape: 'spin', every: 20, from: 0, to: 360 } } },
    rm: { type: 'rendermesh', params: { facets: 'flat', cull: 'back' } },
    ...(shade ? { l: { type: 'lightsrc', params: { x: 30, y: 20, z: 60 } }, sh: { type: 'shade', params: { edges: 'off', ...(shadows ? { pointShadows: 0.85 } : null) } } } : null),
    o: { type: 'output' } },
  wires: [w('s', 'mesh', 'pe', 'mesh'), ...(chain > 1 ? [w('pe', 'mesh', 'pe2', 'mesh')] : []), ...(chain > 2 ? [w('pe2', 'mesh', 'pe3', 'mesh')] : []), w(chain > 2 ? 'pe3' : chain > 1 ? 'pe2' : 'pe', 'mesh', 'md', 'mesh'), ...(baked ? [w('md', 'mesh', 'mk', 'mesh')] : []), w(last, 'mesh', 'rm', 'mesh'), w('ca', 'out', 'rm', 'camera'),
    ...(shade ? [w('rm', 'surface', 'sh', 'surface'), w('l', 'out', 'sh', 'light'), w('sh', 'out', 'o', 'source')] : [w('rm', 'out', 'o', 'source')])] };
};
// How many places and triangles the scene has (as the graph above counts them).
export const sizeOf = (places, chain = 1) => { const tris = Math.max(8, Math.round(places / 7 ** chain)), cols = Math.max(4, Math.round(Math.sqrt(tris))), rows = Math.max(2, Math.round(tris / (2 * cols))); return { places: 2 * cols * rows * 7 ** chain, real: Math.round((2 * cols * rows - 2 * cols) * 5 ** chain) }; };

const mid = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
// In the page: the middle ms of a picture over a number of pictures, each waited for until the video card is done with it.
// backend: what observe of the feature gave (its done()).
// (WebGL2: finish() does not wait in Chrome, so a fence is looked at until the card says it is past it; one look gives up
// after a quarter second, so it is asked again)
const wait = async (backend) => { if (backend?.landed) { for (let k = 0; k < 40; k++) if (await backend.landed()) return; } else await backend?.done?.(); };
export async function measure(live, backend, frames) {
  const all = [];
  for (let i = 0; i < 4; i++) { await live.run(1); await wait(backend); }
  for (let i = 0; i < frames; i++) {
    const t0 = performance.now(); await live.run(1); await wait(backend); all.push(performance.now() - t0);
    if (i % 8 === 7) await new Promise((r) => setTimeout(r, 20)); // (room for the rest of the machine)
  }
  return mid(all);
}
// Wait until a cooked node (the Mesh Compact of "baked") is done.
export async function cooked(live) {
  for (let k = 0; k < 600; k++) { await live.run(1); const c = live.cooks(); if (!c.length || c.every((x) => !x.cooking && (x.ms > 0 || x.tris > 0))) break; await new Promise((r) => setTimeout(r, 50)); }
  await live.run(2);
  return live.cooks()[0]?.tris || 0;
}
