// bbops live — the worker that turns a model into a volume (meshes.js), so the picture never waits for it.
//
// In:  { job, bytes: the file, base: its address (for files a .gltf points to), n: cells along each side }
// Out: { job, data, n, cols, size, extent, triangles } or { job, wrong: what went wrong }
// With kind "tris" (the wire "mesh", meshtris.js): n is how many triangles the grid holds, and out comes what meshTris gives;
// with bvh too the tree of boxes over them (meshbvh.js), for rays that meet the triangles themselves.

import { readGltf, readGltfObjects } from './gltf.js';
import { meshVolume } from './meshvolume.js';
import { meshTris } from './meshtris.js';
import { meshBVH } from './meshbvh.js';

const MOST = 1024; // the longest side a picture of a model is read at
async function picture(im) {
  if (!im?.bytes) return null;
  try {
    const bmp = await createImageBitmap(new Blob([im.bytes], { type: im.type || 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const k = Math.min(1, MOST / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = new OffscreenCanvas(w, h), ctx = c.getContext('2d');
    ctx.drawImage(bmp, 0, 0, w, h); bmp.close();
    return { w, h, data: ctx.getImageData(0, 0, w, h).data };
  } catch { return null; } // (a picture this browser cannot read: the model keeps the colour of its corners)
}

const fetchBytes = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`"${url.slice(0, 80)}" could not be loaded (${r.status})`); return r.arrayBuffer(); };
self.onmessage = async ({ data: { job, bytes, base, n, kind, bvh } }) => {
  if (kind === 'tris') {
    try {
      const model = await readGltfObjects(new Uint8Array(bytes), { base, fetchBytes });
      const t = meshTris(model, n, await Promise.all(model.images.map(picture)));
      if (bvh) Object.assign(t, meshBVH(t, n));
      self.postMessage({ job, ...t }, [t.tri.buffer, t.obj.buffer, t.mat.buffer, t.cdf.buffer, t.glow.buffer, ...(t.tex ? [t.tex.buffer] : []), ...(t.bvh ? [t.bvh.buffer] : [])]);
    } catch (e) { self.postMessage({ job, wrong: e.message }); }
    return;
  }
  try {
    const model = await readGltf(new Uint8Array(bytes), { base, fetchBytes: async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`"${url.slice(0, 80)}" could not be loaded (${r.status})`); return r.arrayBuffer(); } });
    const pictures = await Promise.all(model.images.map(picture));
    const v = meshVolume(model, n, pictures);
    self.postMessage({ job, ...v }, [v.data.buffer]);
  } catch (e) { self.postMessage({ job, wrong: e.message }); }
};
