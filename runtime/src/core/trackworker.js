// bbops live — the worker in which MediaPipe looks at pictures, so the page does not wait for it (trackers.js).
//
// A classic worker and not a module: the engine fetches its other half with importScripts.

/* global importScripts, postMessage */
self.exports = {}; self.module = { exports: self.exports };
// The engine writes its news as errors.
const wrong = console.error; console.error = (...a) => { if (!/^INFO:/.test(a[0])) wrong(...a); };
let files = null, tools = null;
const ready = new Map(); // "2 VIDEO" -> the model, made for that many and that way of looking
let clock = 0;
const MASK = 256; // (TRACK_MASK in graph/trackers.js)

async function start({ kind, api, glue, wasm, model }) {
  importScripts(api);
  tools = self.module.exports;
  files = { kind, wasm: { wasmLoaderPath: glue, wasmBinaryPath: wasm }, model: new Uint8Array(model) };
}
// live: it goes on from where it saw them in the picture before. Else every picture is looked at by itself, so it does
// not matter which ones came before.
async function modelFor(many, live) {
  const key = `${many} ${live ? 'VIDEO' : 'IMAGE'}`;
  if (!ready.has(key)) {
    const base = { baseOptions: { modelAssetBuffer: files.model.slice(), delegate: 'CPU' }, runningMode: live ? 'VIDEO' : 'IMAGE' };
    ready.set(key, files.kind === 'hand' ? await tools.HandLandmarker.createFromOptions(files.wasm, { ...base, numHands: many })
      : files.kind === 'body' ? await tools.PoseLandmarker.createFromOptions(files.wasm, { ...base, numPoses: many, outputSegmentationMasks: true })
      : await tools.FaceLandmarker.createFromOptions(files.wasm, { ...base, numFaces: many, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true }));
  }
  return ready.get(key);
}
// data: rows side places wide (of a square grid, or just the picture), of which the picture fills w x h from the corner.
async function look({ data, side, w, h, many, live }) {
  const model = await modelFor(many, live), t0 = performance.now(), px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0, i = y * side * 4; x < w; x++, i += 4, o += 4) { px[o] = data[i] * 255; px[o + 1] = data[i + 1] * 255; px[o + 2] = data[i + 2] * 255; px[o + 3] = 255; }
  const pic = new ImageData(px, w, h);
  clock = Math.max(clock + 1, Math.round(t0)); // (it wants every picture to be later than the last)
  const got = live ? model.detectForVideo(pic, clock) : model.detect(pic);
  const flat = (list) => { const out = new Float32Array(list.length * 3); list.forEach((p, i) => out.set([p.x, p.y, p.z], i * 3)); return out; };
  if (files.kind === 'body') {
    // Everybody it found as one mask, MASK cells each way over the whole picture: 1 on a person.
    const mask = new Float32Array(MASK * MASK);
    for (const m of got.segmentationMasks || []) {
      const v = m.getAsFloat32Array(), mw = m.width, mh = m.height;
      for (let y = 0, o = 0; y < MASK; y++) { const row = Math.min(mh - 1, Math.floor((y + 0.5) / MASK * mh)) * mw; for (let x = 0; x < MASK; x++, o++) mask[o] = Math.max(mask[o], v[row + Math.min(mw - 1, Math.floor((x + 0.5) / MASK * mw))]); }
      m.close?.();
    }
    return { found: got.landmarks.map((l) => ({ places: flat(l) })), mask, ms: performance.now() - t0 };
  }
  const found = files.kind === 'hand' ? got.landmarks.map((l, i) => ({ places: flat(l), side: got.handedness[i]?.[0]?.categoryName || '' }))
    : got.faceLandmarks.map((l, i) => ({ places: flat(l), parts: Object.fromEntries((got.faceBlendshapes[i]?.categories || []).map((c) => [c.categoryName, c.score])), matrix: [...(got.facialTransformationMatrixes[i]?.data || [])] }));
  return { found, ms: performance.now() - t0 };
}
let turn = Promise.resolve(); // one thing at a time
self.onmessage = ({ data: m }) => {
  turn = turn.then(async () => {
    try { postMessage({ id: m.id, ok: m.start ? (await start(m.start), true) : await look(m.look) }); }
    catch (e) { postMessage({ id: m.id, wrong: String(e?.message || e) }); }
  });
};
