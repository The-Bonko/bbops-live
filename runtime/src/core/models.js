// bbops live — the AI models that a node can use, and where their files come from.
//
// A model is large and is no part of this repository or of a project. Its files are fetched once, after somebody
// asked for it, and then stay in the storage of this browser. Every file has a fixed version, and is only used when
// its fingerprint (sha256) is the one written here. A page may bring its own copies: mount({ models: 'models/' })
// reads the same file names from that folder first, and then nothing has to be downloaded from anywhere else.
//
// What runs a model is fetched the same way. For a depth that is ONNX Runtime Web, which works on the video card, on
// the same device as the kernels (see gpu() in webgpu.js), so a picture never leaves the card. For hands, faces and bodies it
// is MediaPipe, which works on the processor in a worker (see trackers.js), so it also does without WebGPU.

const MB = 1 << 20;
export const ENGINE = {
  title: 'ONNX Runtime Web', version: '1.31.1', licence: 'MIT',
  from: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/',
  files: {
    api: { name: 'ort.webgpu.min.mjs', bytes: 70742, sha256: '329cd956772397a1aedd668e911195d39afefb182f6fc14aafa4f08ac8d8f379' },
    glue: { name: 'ort-wasm-simd-threaded.asyncify.mjs', bytes: 53457, sha256: '59cf781530e1a16df2a291d78798e3ec1152467edaec402d6f9599d85047c302' },
    wasm: { name: 'ort-wasm-simd-threaded.asyncify.wasm', bytes: 28747738, sha256: 'ca319e9539cd0f1e291cf56074760121eaf39650f5dbf84b6e52c07f4b2944ec' },
  },
};
export const TRACKER = {
  title: 'MediaPipe Tasks Vision', version: '1.5.0', licence: 'Apache 2.0',
  from: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/',
  files: {
    api: { name: 'vision_bundle.cjs', bytes: 168329, sha256: 'cbd6f47e45f2df99f3994f61d41c13b7a0267a3c29beacbbf8a6c6dd0fb82419' },
    glue: { name: 'vision_wasm_internal.js', folder: 'wasm/', bytes: 345233, sha256: '67b4ad679449712b3711f2979a580f893980e05e6ccec74c89149094387ed8b4' },
    wasm: { name: 'vision_wasm_internal.wasm', folder: 'wasm/', bytes: 13793926, sha256: '19a52123f13011bc106556d5c40f5deda922e01220ebb9acca9b2c7292bd0122' },
  },
};
// The geometry engine of the cooked mesh nodes (graph/cook.js): booleans, clean outlines and faces filled. Small, and no
// model: it is fetched by itself the first time a graph cooks with it (core/cooks.js), and kept as the others are.
export const MANIFOLD = {
  title: 'Manifold', version: '4.0.0', licence: 'Apache 2.0',
  from: 'https://cdn.jsdelivr.net/npm/manifold-3d@4.0.0/',
  files: {
    js: { name: 'manifold.js', bytes: 87465, sha256: '9219875177004a22843907ab8614dcc90f92e615f875a3d92d4ee928c0d6a56d' },
    wasm: { name: 'manifold.wasm', bytes: 601953, sha256: '9d749c9e04e6c2af502f2748b4f2fc667e10ecb10ed04ecd63148d8a8f001695' },
  },
};
const MEDIAPIPE = 'https://storage.googleapis.com/mediapipe-models/';
export const MODELS = {
  hand: {
    title: 'MediaPipe Hand Landmarker', version: 'float16/1', licence: 'Apache 2.0', engine: TRACKER, per: 'look',
    from: MEDIAPIPE + 'hand_landmarker/hand_landmarker/float16/1/',
    files: { full: { name: 'hand_landmarker.task', bytes: 7819105, sha256: 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1' } },
  },
  face: {
    title: 'MediaPipe Face Landmarker', version: 'float16/1', licence: 'Apache 2.0', engine: TRACKER, per: 'look',
    from: MEDIAPIPE + 'face_landmarker/face_landmarker/float16/1/',
    files: { full: { name: 'face_landmarker.task', bytes: 3758596, sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff' } },
  },
  body: {
    title: 'MediaPipe Pose Landmarker', version: 'float16/1', licence: 'Apache 2.0', engine: TRACKER, per: 'look',
    from: MEDIAPIPE + 'pose_landmarker/pose_landmarker_full/float16/1/',
    files: { full: { name: 'pose_landmarker_full.task', bytes: 9398198, sha256: '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1' } },
  },
  depth: {
    title: 'Depth Anything V2 Small', version: '4472b7362082ad9968fee890ca0f1e5aca36b93d', licence: 'Apache 2.0', engine: ENGINE, per: 'depth',
    from: 'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/',
    files: {
      full: { name: 'model_fp16.onnx', bytes: 49642442, sha256: '2df6223f206b5164e21f664ace61dabeb9bb6a49b8b5a3e00510b4807d0f5b04' },
      light: { name: 'model_q4f16.onnx', bytes: 19126267, sha256: 'eca72971aea64216d767c70c534160de53b5435b588d362bac6dbd5a73f9bf1e' },
    },
    // How many pixels it looks at, per quality; the sides are multiples of 14, in about the proportions of the canvas.
    step: 14, sizes: { fast: 252 * 140, small: 392 * 224, normal: 518 * 294, fine: 924 * 518 },
    mean: [0.485, 0.456, 0.406], spread: [0.229, 0.224, 0.225],
  },
};

const SHAPES = [5 / 12, 9 / 16, 2 / 3, 3 / 4, 1, 4 / 3, 3 / 2, 16 / 9, 12 / 5]; // every size is a build of its own, so there are only a few
export function depthSize(quality, w, h) {
  const { step, sizes } = MODELS.depth, area = sizes[quality] || sizes.normal, off = (a) => Math.abs(Math.log(a * h / w));
  const a = SHAPES.reduce((best, x) => (off(x) < off(best) ? x : best));
  return [Math.round(Math.sqrt(area * a) / step) * step, Math.round(Math.sqrt(area / a) / step) * step];
}
// The side of a square that holds the depth of this quality in every proportion ("auto" is never finer than normal).
export const DEPTH_SIDE = (quality) => Math.max(...SHAPES.flatMap((a) => depthSize(quality, a * 1000, 1000)));

// ---------------------------------------------------------------- the files
const OPEN = () => new Promise((done, fail) => {
  const r = indexedDB.open('bbops-live-models', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
});
async function ask(mode, what) {
  const db = await OPEN();
  try {
    return await new Promise((done, fail) => {
      const t = db.transaction('files', mode), r = what(t.objectStore('files'));
      t.oncomplete = () => done(r.result); t.onerror = t.onabort = () => fail(t.error || new Error('the storage of this browser is full'));
    });
  } finally { db.close(); }
}
const print = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

// Other pages and frames of this site hear it when a model came or went.
const news = typeof document === 'undefined' || typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('bbops-live-models');
const hear = new Set();
const tell = () => { news?.postMessage('changed'); for (const f of [...hear]) f(); };
if (news) news.onmessage = () => { for (const f of [...hear]) f(); };
export const onModels = (f) => { hear.add(f); return () => hear.delete(f); };

const partsOf = (kind, which) => [...Object.values(MODELS[kind].engine.files).map((f) => ({ ...f, from: MODELS[kind].engine.from + (f.folder || '') })), { ...MODELS[kind].files[which], from: MODELS[kind].from }];
export const bytesOf = (files) => files.reduce((n, f) => n + f.bytes, 0);
export const inMB = (n) => `${Math.max(1, Math.round(n / MB))} MB`;

// What of a model is in this browser: { ready, missing: the files that still have to come, bytes of those }.
export async function modelState(kind, which) {
  const keys = new Set(await ask('readonly', (s) => s.getAllKeys())), missing = partsOf(kind, which).filter((f) => !keys.has(f.sha256));
  return { ready: !missing.length, missing, bytes: bytesOf(missing) };
}
// Every file that is in this browser, for a list: [{ title, name, bytes, sha256, licence }].
export async function modelFiles() {
  const keys = new Set(await ask('readonly', (s) => s.getAllKeys()));
  const all = [...[ENGINE, TRACKER, MANIFOLD].map((e) => [e, Object.values(e.files)]), ...Object.values(MODELS).map((m) => [m, Object.values(m.files)])];
  return all.flatMap(([m, files]) => files.filter((f) => keys.has(f.sha256)).map((f) => ({ title: m.title, licence: m.licence, name: f.name, bytes: f.bytes, sha256: f.sha256 })));
}

async function fetchFile(f, base, { signal, progress } = {}) {
  let r;
  try { r = await fetch(base + f.name, { signal, credentials: 'omit' }); } catch (e) { if (e.name === 'AbortError') throw e; throw new Error(`${f.name} could not be fetched: is there a connection?`); }
  if (!r.ok) throw new Error(`${f.name} could not be fetched (${r.status})`);
  const parts = [], reader = r.body.getReader(); let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length; progress?.(value.length);
    if (n > f.bytes) { reader.cancel().catch(() => {}); break; }
  }
  const bytes = await new Blob(parts).arrayBuffer();
  if (bytes.byteLength !== f.bytes || await print(bytes) !== f.sha256) throw new Error(`${f.name} is not the file it should be, so it is not used`);
  return bytes;
}
// Fetch what is missing and keep it. Only call this when somebody asked for it. progress(bytes, of all).
export async function installModel(kind, which, { signal, progress } = {}) {
  const { missing, bytes: all } = await modelState(kind, which);
  let got = 0;
  for (const f of missing) {
    const bytes = await fetchFile(f, f.from, { signal, progress: (n) => { got += n; progress?.(Math.min(got, all), all); } });
    await ask('readwrite', (s) => s.put(new Blob([bytes]), f.sha256));
  }
  navigator.storage?.persist?.().catch(() => {}); // the browser may say no: it then clears them when the disk is full
  tell();
}
// Take files away again; those that run models go with the last model that needs them.
export async function removeModel(kind, which) {
  await ask('readwrite', (s) => s.delete(MODELS[kind].files[which].sha256));
  const left = new Set((await modelFiles()).map((f) => f.sha256)), { engine } = MODELS[kind];
  const needed = Object.values(MODELS).some((m) => m.engine === engine && Object.values(m.files).some((f) => left.has(f.sha256)));
  if (!needed) for (const f of Object.values(engine.files)) await ask('readwrite', (s) => s.delete(f.sha256));
  tell();
}

// The bytes of a file of an engine that is fetched without asking (MANIFOLD): out of the storage, else from the folders
// given (a copy the page brought, the models/ of this site), else from where it comes from, and then kept.
export async function engineBytes(f, from, folders = []) {
  const kept = await modelBytes(f, null).catch(() => null);
  if (kept) return kept;
  for (const at of [...folders, from]) {
    try {
      const bytes = await fetchFile(f, new URL(at.endsWith('/') ? at : at + '/', document.baseURI).href);
      await ask('readwrite', (s) => s.put(new Blob([bytes]), f.sha256)).catch(() => {});
      return bytes;
    } catch (e) { if (at === from) throw e; }
  }
  return null;
}
// The bytes of a file: of the copy the page brought, or out of the storage. null when it is in neither.
export async function modelBytes(f, own) {
  const blob = await ask('readonly', (s) => s.get(f.sha256)).catch(() => null);
  if (blob) { const bytes = await blob.arrayBuffer(); if (await print(bytes) === f.sha256) return bytes; await ask('readwrite', (s) => s.delete(f.sha256)); }
  return own ? fetchFile(f, new URL(own.endsWith('/') ? own : own + '/', document.baseURI).href) : null;
}
