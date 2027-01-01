// bbops live — the worker that cooks the meshes of the cooked nodes (graph/cook.js) one at a time, beside the frames.
// core/cooks.js sends it a job and ends it when a newer one makes it useless (a call to Manifold cannot be stopped
// halfway in a worker of one thread). Manifold (manifold-3d, Apache 2.0) comes as the bytes of its two files with the
// first job that needs it, and stays.
//
// A job: { job, kind, params, curves: { input: shapes }, meshes: { input: soup }, view: [w, h] in CSS pixels, most,
// manifold?: { js, wasm } }. It answers { job, soup, n, left, ms, note } or { job, wrong }.

import { soupOf, packSoup, packSlots } from './cookgeo.js';
import { cookJob } from './cookjob.js';

let M = null, loading = null;
async function manifold(files) {
  if (M) return M;
  if (!loading) {
    if (!files) throw new Error('Manifold is not there');
    loading = (async () => {
      // (from an address of its own it would look for its wasm beside a blob: it is given the bytes, and an address that is one)
      const text = new TextDecoder().decode(files.js).replaceAll('import.meta.url', JSON.stringify(self.location.href));
      const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
      const Module = (await import(url)).default;
      const m = await Module({ wasmBinary: files.wasm });
      m.setup();
      return M = m;
    })();
  }
  return loading;
}

self.onmessage = async ({ data: j }) => {
  const t0 = performance.now();
  try {
    // (a smart bake: the still copy as it is, without what is not there)
    if (j.kind === 'meshbake' && j.params?.mode === 'slots') { const r = packSlots(j.meshes.mesh || new Float32Array(40), j.most, j.F, j.there); self.postMessage({ job: j.job, ...r, ms: performance.now() - t0 }, [r.soup.buffer]); return; }
    if (j.kind === 'meshbake') { const r = packSoup(j.meshes.mesh || new Float32Array(40), j.most, j.F, j.there); self.postMessage({ job: j.job, ...r, ms: performance.now() - t0 }, [r.soup.buffer]); return; }
    const m = await cookJob(j, manifold);
    const { soup, n, left, corners } = soupOf(m, { hardDeg: j.params.hard ?? 30, most: j.most });
    self.postMessage({ job: j.job, soup, n, left, corners, from: m.from, ms: performance.now() - t0 }, [soup.buffer, corners.buffer]);
  } catch (e) {
    self.postMessage({ job: j.job, wrong: String(e?.message || e), ms: performance.now() - t0 });
  }
};
