// bbops live — what the materials of a model file have that a ray meeting its triangles needs (graph/meshin.js, rays.js):
// a metal, a normal map. Known once the file was read in this browser (core/meshes.js notes it, and it is kept for the
// next visit). A graph is built without that part of a kernel while it is not known: on WebGL2 the metal alone is two
// seconds more to build. A file that has it is built once more when it is first read (index.js, relook); one without never.
const KEY = 'bbops-live-mesh-looks', MOST = 64;
const LOOKS = new Map(); // src -> { metal, maps }
try { for (const [k, v] of JSON.parse(globalThis.localStorage?.getItem(KEY) || '[]')) LOOKS.set(k, v); } catch { /* (none kept, or not readable) */ }
export const meshLook = (src) => LOOKS.get(String(src ?? '')) || null;
// Notes what a file has. Gives true when that is a part that a graph built before did not know of.
export function noteMeshLook(src, looks) {
  const key = String(src ?? ''), was = LOOKS.get(key), now = { metal: !!looks?.metal, maps: !!looks?.maps };
  LOOKS.delete(key); LOOKS.set(key, now);
  while (LOOKS.size > MOST) LOOKS.delete(LOOKS.keys().next().value);
  if (!was || was.metal !== now.metal || was.maps !== now.maps) try { globalThis.localStorage?.setItem(KEY, JSON.stringify([...LOOKS])); } catch { /* (full, or not allowed) */ }
  return (now.metal || now.maps) && !(was?.metal || was?.maps);
}
