// bbops live — Live Depth while it runs: a model that looks at a picture of the graph, beside the frames.
//
// For every Live Depth the graph has a pass that draws the picture it looks at (feed_<node>) and a grid for the depth
// (depth_<node>). This file takes the one to the model and puts what comes out in the other, all on the video card.
// Frames never wait for it, except where the result has to be the same every time:
//
//   live                 whenever the model is free it takes the newest picture, and the newest depth counts until the next
//   run(), step(),       before every step the depth of that very step is made, and the step waits for it. A picture
//   between()            with memory in front of it (a Trail, points) is then seen as the step before left it
//
// The model gives numbers without a scale. Which of them is "far" and which is "near" is its range. Live the range
// grows with what comes by (and slowly shrinks again with a camera, that nobody can look ahead in). Before a render
// the whole project is looked at first, in a few moments, and then the range stays.
//
// When a film is all that moves in the picture, what the model gives is kept (depthstore.js), and a picture it saw before
// is not given to it again. A depth that was just made goes through the same 16 bits as one that was kept, so there is no
// difference between the two, to the bit.

import { pane } from './pane.js';
import { gpu } from './webgpu.js';
import { film as filmOf, depthsKept } from './depthstore.js';
import { isLocal, localName } from './files.js';
import { ENGINE, MODELS, depthSize, inMB, modelBytes, modelState, onModels } from './models.js';

const DT = 1 / 60, LOOKS = 16; // moments of a project that say what its range is
const LEVELS = ['normal', 'small', 'fast']; // what "auto" goes through, down when it takes longer than SLOW
const SLOW = 24; // ms for one depth
let autoAt = 0; // for the whole page, so a graph that is built again does not start all over

// ------------------------------------------------------------- the engine
// One for the device, and one build of the model per size and file. A graph that is built again finds them here.
// Builds that nobody used for a while are let go.
let engine = null;
const KEEP = 60000;
let chain = Promise.resolve(); // one thing at a time: the engine cannot do two
const inTurn = (f) => { const p = chain.then(f); chain = p.catch(() => {}); return p; };

function engineOn(device, own) {
  if (engine?.device === device) return engine;
  const it = { device, builds: new Map(), dead: false };
  it.ready = (async () => {
    const [api, glue, wasm] = await Promise.all(Object.values(ENGINE.files).map((f) => modelBytes(f, own)));
    if (!api || !glue || !wasm) throw new Error('missing');
    const address = (bytes) => URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
    it.ort = await import(address(api)); // (an address of its own: after a lost device this is a new copy)
    it.ort.env.wasm.wasmPaths = { mjs: address(glue) };
    it.ort.env.wasm.wasmBinary = wasm;
    it.ort.env.wasm.numThreads = 1;
    it.ort.env.logLevel = 'error';
  })();
  it.ready.catch(() => { if (engine === it) engine = null; });
  device.lost.then(() => { it.dead = true; if (engine === it) engine = null; });
  return engine = it;
}
async function buildOf(en, adapter, which, w, h, own) {
  const key = `${which} ${w}x${h}`;
  let b = en.builds.get(key);
  if (!b) {
    const bytes = await modelBytes(MODELS.depth.files[which], own);
    if (!bytes) throw new Error('missing');
    // The engine asks the browser for a device of its own. It gets ours, or the two could not share a texture.
    const proto = Object.getPrototypeOf(adapter), was = proto.requestDevice;
    proto.requestDevice = async () => en.device;
    let session;
    try {
      session = await en.ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: [{ name: 'webgpu' }], preferredOutputLocation: 'gpu-buffer', enableGraphCapture: true, freeDimensionOverrides: { batch_size: 1, height: h, width: w } });
    } finally { proto.requestDevice = was; }
    const input = en.device.createBuffer({ size: w * h * 12, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
    const make = (size) => en.device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
    b = { session, input, packed: make(w * h * 2), raw: make(w * h * 4), sum: make(16), feeds: { [session.inputNames[0]]: en.ort.Tensor.fromGpuBuffer(input, { dataType: 'float32', dims: [1, 3, h, w] }) } };
    en.builds.set(key, b);
  }
  clearTimeout(b.closing);
  b.closing = setTimeout(() => inTurn(async () => { if (en.builds.get(key) !== b) return; en.builds.delete(key); if (!en.dead) { [b.input, b.packed, b.raw, b.sum].forEach((x) => x.destroy()); await b.session.release(); } }).catch(() => {}), KEEP);
  return b;
}

// ------------------------------------------------------------- its kernels
// The picture, smaller: the mean of the pixels under each place, in the colours the model was trained with.
const PRE = /* wgsl */ `
@group(0) @binding(0) var pic: texture_2d<f32>;
@group(0) @binding(1) var<uniform> S: vec4u;
@group(0) @binding(2) var<storage, read_write> o: array<f32>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= S.x || id.y >= S.y) { return; }
  let size = vec2f(textureDimensions(pic)); let part = size / vec2f(S.xy);
  let n = clamp(vec2i(ceil(part)), vec2i(1), vec2i(8));
  var acc = vec3f(0.0);
  for (var y = 0; y < n.y; y++) { for (var x = 0; x < n.x; x++) {
    let at = (vec2f(id.xy) + (vec2f(f32(x), f32(y)) + 0.5) / vec2f(n)) * part;
    acc += clamp(textureLoad(pic, clamp(vec2i(at), vec2i(0), vec2i(size) - 1), 0).rgb, vec3f(0.0), vec3f(1.0));
  } }
  let c = (acc / f32(n.x * n.y) - vec3f(${MODELS.depth.mean.join(', ')})) / vec3f(${MODELS.depth.spread.join(', ')});
  let i = id.y * S.x + id.x; let all = S.x * S.y;
  o[i] = c.r; o[i + all] = c.g; o[i + 2u * all] = c.b;
}`;
// The fingerprint of what the model is going to see: four sums over all its numbers, each stirred with its place.
const PRINT = /* wgsl */ `
@group(0) @binding(0) var<uniform> S: vec4u;
@group(0) @binding(1) var<storage, read> a: array<u32>;
@group(0) @binding(2) var<storage, read_write> sum: array<atomic<u32>, 4>;
fn stir(v: vec4u) -> vec4u {
  var x = v; x ^= x >> vec4u(16u); x *= 0x85ebca6bu; x ^= x >> vec4u(13u); x *= 0xc2b2ae35u; return x ^ (x >> vec4u(16u));
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let all = S.x * S.y * 3u; var t = vec4u(0u);
  for (var i = id.x * 128u; i < min(all, (id.x + 1u) * 128u); i++) {
    t += stir(stir(vec4u(a[i]) ^ vec4u(0x9e3779b1u, 0x7f4a7c15u, 0x94d049bbu, 0x2545f491u)) + vec4u(i) * vec4u(0x9e3779b1u, 0xc2b2ae3du, 0x27d4eb2fu, 0x165667b1u));
  }
  atomicAdd(&sum[0], t.x); atomicAdd(&sum[1], t.y); atomicAdd(&sum[2], t.z); atomicAdd(&sum[3], t.w);
}`;
// What the model gives as 16 bits a number, two in one, and back.
const PACK = /* wgsl */ `
@group(0) @binding(0) var<uniform> S: vec4u;
@group(0) @binding(1) var<storage, read> a: array<f32>;
@group(0) @binding(2) var<storage, read_write> o: array<u32>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x * 2u >= S.x || id.y >= S.y) { return; }
  let i = id.y * S.x / 2u + id.x;
  o[i] = pack2x16float(vec2f(a[i * 2u], a[i * 2u + 1u]));
}`;
const UNPACK = /* wgsl */ `
@group(0) @binding(0) var<uniform> S: vec4u;
@group(0) @binding(1) var<storage, read> a: array<u32>;
@group(0) @binding(2) var<storage, read_write> o: array<f32>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x * 2u >= S.x || id.y >= S.y) { return; }
  let i = id.y * S.x / 2u + id.x; let two = unpack2x16float(a[i]);
  o[i * 2u] = two.x; o[i * 2u + 1u] = two.y;
}`;
// P: width, height, how the range goes on (0 stays, 1 is that of this picture, 2 grows), is there none yet;
//    how much of the range shrinks, how much of the new depth counts, keep it, 0
const HEAD = /* wgsl */ `
struct Job { size: vec2u, how: u32, first: u32, shrink: f32, part: f32, keep: f32, none: f32 };
@group(0) @binding(0) var<uniform> P: Job;
@group(0) @binding(1) var<storage, read> raw: array<f32>;
@group(0) @binding(2) var<storage, read_write> ends: array<atomic<u32>, 2>; // the numbers are never below 0, and those go in the order of their bits
@group(0) @binding(3) var<storage, read_write> range: array<f32, 4>;
@group(0) @binding(4) var<storage, read_write> was: array<f32>;
@group(0) @binding(5) var dst: texture_storage_2d<rgba32float, write>;
`;
const ENDS = HEAD + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let i = id.y * n.x * 64u + id.x;
  if (i >= P.size.x * P.size.y) { return; }
  let v = bitcast<u32>(max(raw[i], 0.0));
  atomicMin(&ends[0], v); atomicMax(&ends[1], v);
}`;
const RANGE = HEAD + /* wgsl */ `
@compute @workgroup_size(1) fn main() {
  let lo = bitcast<f32>(atomicLoad(&ends[0])); let hi = bitcast<f32>(atomicLoad(&ends[1]));
  if (P.how == 1u || P.first == 1u) { range[0] = lo; range[1] = hi; }
  else if (P.how == 2u) { range[0] = min(mix(range[0], lo, P.shrink), lo); range[1] = max(mix(range[1], hi, P.shrink), hi); }
}`;
const WRITE = HEAD + /* wgsl */ `
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= P.size.x || id.y >= P.size.y) { return; }
  let i = id.y * P.size.x + id.x;
  let now = clamp((max(raw[i], 0.0) - range[0]) / max(range[1] - range[0], 0.0001), 0.0, 1.0);
  let v = select(mix(was[i], now, P.part), now, P.part >= 1.0);
  if (P.keep > 0.5) { was[i] = v; }
  textureStore(dst, id.xy, vec4f(v));
}`;
// The last depth once more, into a grid that was made again.
const AGAIN = /* wgsl */ `
@group(0) @binding(0) var<uniform> P: vec4u;
@group(0) @binding(1) var<storage, read> was: array<f32>;
@group(0) @binding(2) var dst: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= P.x || id.y >= P.y) { return; }
  textureStore(dst, id.xy, vec4f(was[id.y * P.x + id.x]));
}`;
const kits = new WeakMap(); // device -> the kernels
function kitOf(device) {
  if (kits.has(device)) return kits.get(device);
  const C = GPUShaderStage.COMPUTE, buffer = (type) => ({ visibility: C, buffer: { type } });
  const picture = { visibility: C, texture: { sampleType: 'unfilterable-float' } }, grid = { visibility: C, storageTexture: { access: 'write-only', format: 'rgba32float' } };
  const layout = (...list) => device.createBindGroupLayout({ entries: list.map((e, binding) => ({ binding, ...e })) });
  const u = buffer('uniform'), r = buffer('read-only-storage'), rw = buffer('storage');
  const pre = layout(picture, u, rw), post = layout(u, r, rw, rw, rw, grid), again = layout(u, r, grid), copy = layout(u, r, rw);
  const pipe = (l, code) => device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [l] }), compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } });
  const kit = { pre, post, again, copy, PRINT: pipe(copy, PRINT), PACK: pipe(copy, PACK), UNPACK: pipe(copy, UNPACK), PRE: pipe(pre, PRE), ENDS: pipe(post, ENDS), RANGE: pipe(post, RANGE), WRITE: pipe(post, WRITE), AGAIN: pipe(again, AGAIN) };
  kits.set(device, kit);
  return kit;
}
const bind = (device, layout, list) => device.createBindGroup({ layout, entries: list.map((x, binding) => ({ binding, resource: x instanceof GPUBuffer ? { buffer: x } : x })) });

// The last depth of every node, kept when its graph is built again so the picture does not blink.
const kept = new Map();
const KEPT_FOR = 4000;

// ------------------------------------------------------------- for one graph
// list: "models" of the graph (compile.js). feed(pass, step): draw the picture a model looks at, for that step; says
// whether the node is in view. ready(step): the films are at that step. changed(): there is a new depth, or news, while
// the clock stands still. own: the folder with the page's own copies. srcOf(id): which film a Film In shows now.
// work: the work the page shows (mount option work): what is kept of a node is that of the same node in the same work.
export function createDepths(list, { opt, backend, feed, ready, changed, offline, own, span, scened, srcOf, work: workId = '' }) {
  const keyOf = (id) => workId + '\n' + id;
  const usable = backend.name === 'webgpu' && backend.device.features.has('shader-f16');
  const device = usable ? backend.device : null, kit = usable ? kitOf(device) : null;
  const me = {}; // who uses what is kept of a node
  let dead = false, version = 0, pictures = 0, byHand = 0, made = null, adapter = null, waits = 0, touched = -Infinity;
  const reading = new Set(); // depths on their way from the video card to the store
  const stop = onModels(() => items.forEach((x) => { if (x.state !== 'on') load(x); else check(x); }));
  const items = list.map((l) => ({ ...l, state: 'loading', message: '', missing: 0, busy: false, sig: '', last: 0, times: [], runs: 0, made: 0, reused: 0, film: null, ms: 0, perSecond: 0, scanned: -1, fresh: true, size: null, grids: null }));

  const buffers = (x, w, h) => {
    const id = keyOf(x.id), side = w * h;
    let k = kept.get(id);
    // (another page that still draws holds them: its own, not to take and never to destroy)
    if (k && k.user && k.user !== me && !k.free) k = null;
    else if (k && (k.device !== device || k.side < side)) { if (k.device === device) k.all.forEach((b) => b.destroy()); k = null; }
    if (!k) {
      const make = (size, usage) => device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST });
      k = { device, side, first: true, w: 0, h: 0, was: make(side * 4, GPUBufferUsage.STORAGE), range: make(16, GPUBufferUsage.STORAGE), ends: make(8, GPUBufferUsage.STORAGE), job: make(32, GPUBufferUsage.UNIFORM), size: make(16, GPUBufferUsage.UNIFORM) };
      k.all = [k.was, k.range, k.ends, k.job, k.size];
      kept.set(id, k);
    }
    clearTimeout(k.closing); k.user = me; k.free = false;
    return x.k = k;
  };

  // When the video card goes away, what was under way fails a moment before the browser says why. That is no fault of the
  // model, and the page starts again by itself.
  const fail = async (x, e) => {
    if (dead) return;
    x.state = 'failed';
    if (device && await Promise.race([device.lost, new Promise((r) => setTimeout(r, 250))])) return;
    if (dead || backend.lost) return;
    x.message = `the model does not run on this computer: ${String(e.message || e).slice(0, 200)}`;
    console.warn('bbops live: ' + x.message); changed();
  };
  async function load(x) {
    if (!x.wired) { x.state = 'idle'; return; }
    if (!usable) { x.state = 'never'; x.message = backend.name === 'webgpu' ? 'Live Depth needs a video card that works with 16-bit numbers in a kernel (shader-f16), and this one does not' : 'Live Depth needs WebGPU, and this picture runs on WebGL2: the depth stays empty'; return; }
    if (x.loading) return x.loading;
    return x.loading = (async () => {
      try {
        const got = await modelState('depth', x.weights).catch(() => ({ ready: false, bytes: 0 }));
        x.missing = got.bytes;
        if (!got.ready && !own) { x.state = 'missing'; x.message = `the model for the depth is not on this computer yet (${inMB(got.bytes)}): press Download in the panel of this node`; return; }
        x.state = 'preparing'; x.message = '';
        adapter ||= (await gpu()).adapter;
        await inTurn(async () => { if (dead) return; const en = engineOn(device, own); await en.ready; await buildOf(en, adapter, x.weights, ...sizeOf(x), own); });
        x.state = 'on'; x.sig = '';
      } catch (e) { if (e.message === 'missing') { x.state = 'missing'; x.message = 'the model for the depth is not on this computer'; } else await fail(x, e); }
      finally { x.loading = null; if (!dead) changed(); }
    })();
  }
  // A model that was taken away goes on until it has to be built again; the panel does say that it is gone.
  const check = async (x) => { x.missing = (await modelState('depth', x.weights).catch(() => ({ bytes: 0 }))).bytes; };
  const level = (x, exact) => (x.quality !== 'auto' ? x.quality : exact ? 'normal' : LEVELS[autoAt]);
  const sizeOf = (x, exact = offline) => depthSize(level(x, exact), pane.w, pane.h);

  // Where the depths of what this node looks at are kept, or null: only when films are all that moves in it.
  const storeOf = (x, w, h) => {
    const srcs = (x.films || []).map(srcOf), i = adapter?.info || {};
    if (!srcs.length || !srcs.every(Boolean)) return x.film = null;
    const name = srcs.map((s) => (isLocal(s) ? localName(s) : s.split(/[?#]/)[0].split('/').pop()).slice(0, 60)).join(', ');
    return x.film = filmOf(name, JSON.stringify([1, srcs, MODELS.depth.files[x.weights].sha256, ENGINE.version, w, h, i.vendor, i.architecture, i.device, i.description]));
  };
  // A small part of the video card's memory, read back.
  const readBack = (enc, from, size) => {
    const to = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyBufferToBuffer(from, 0, to, 0, size);
    return async () => { try { await to.mapAsync(GPUMapMode.READ); return to.getMappedRange().slice(0); } finally { to.destroy(); } };
  };
  const copied = (cp, pipe, b, from, to, groups) => { cp.setPipeline(pipe); cp.setBindGroup(0, bind(device, kit.copy, [b, from, to])); cp.dispatchWorkgroups(...groups); };

  // The picture that is in the feed, through the model and into the grid.
  // how: 'stay', 'own' or 'grow' (the range). part: how much of the new depth counts. show: is it for the picture?
  const work = (x, { how, first = false, shrink = 0, part = 1, keep = true, show = true, exact = false }) => inTurn(async () => {
    if (dead || backend.lost) return false;
    const en = engineOn(device, own); await en.ready;
    const [w, h] = sizeOf(x, exact), b = await buildOf(en, adapter, x.weights, w, h, own);
    if (dead || backend.lost) return false;
    const k = buffers(x, w, h), same = k.w === w && k.h === h && !k.first;
    device.queue.writeBuffer(k.size, 0, new Uint32Array([w, h, 0, 0]));
    const t0 = performance.now();
    let enc = device.createCommandEncoder(), cp = enc.beginComputePass();
    cp.setPipeline(kit.PRE); cp.setBindGroup(0, bind(device, kit.pre, [backend.gridTexture(x.feed).createView(), k.size, b.input])); cp.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8));
    const store = storeOf(x, w, h), tiles = [Math.ceil(w / 16), Math.ceil(h / 8)];
    let print = '', had = null, out = null;
    if (store) {
      device.queue.writeBuffer(b.sum, 0, new Uint32Array(4));
      copied(cp, kit.PRINT, k.size, b.input, b.sum, [Math.ceil(w * h * 3 / 8192)]);
    }
    cp.end();
    const read = store && readBack(enc, b.sum, 16);
    device.queue.submit([enc.finish()]);
    if (store) {
      print = [...new Uint32Array(await read())].map((v) => v.toString(16).padStart(8, '0')).join('');
      had = await store.get(print);
      if (had?.byteLength !== w * h * 2) had = null;
      if (dead || backend.lost) return false;
    }
    if (had) x.reused++;
    else {
      out = (await b.session.run(b.feeds))[b.session.outputNames[0]];
      x.made++;
      if (dead || backend.lost) { out.dispose(); return false; }
    }
    const job = new ArrayBuffer(32), n = new Uint32Array(job), f = new Float32Array(job);
    n.set([w, h, { stay: 0, own: 1, grow: 2 }[how], first || k.first ? 1 : 0]); f.set([shrink, same ? part : 1, keep ? 1 : 0, 0], 4);
    device.queue.writeBuffer(k.job, 0, job);
    device.queue.writeBuffer(k.ends, 0, new Uint32Array([0xffffffff, 0]));
    if (had) device.queue.writeBuffer(b.packed, 0, had);
    enc = device.createCommandEncoder(); cp = enc.beginComputePass();
    if (store) {
      if (!had) copied(cp, kit.PACK, k.size, out.gpuBuffer, b.packed, tiles);
      copied(cp, kit.UNPACK, k.size, b.packed, b.raw, tiles);
    }
    const grid = backend.gridTexture(x.grid);
    cp.setBindGroup(0, bind(device, kit.post, [k.job, store ? b.raw : out.gpuBuffer, k.ends, k.range, k.was, grid.createView()]));
    cp.setPipeline(kit.ENDS); cp.dispatchWorkgroups(Math.min(1024, Math.ceil(w * h / 64)), Math.ceil(w * h / 65536));
    cp.setPipeline(kit.RANGE); cp.dispatchWorkgroups(1);
    if (show) { cp.setPipeline(kit.WRITE); cp.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8)); }
    cp.end();
    if (show && x.seen) { const a = backend.gridTexture(x.feed), to = backend.gridTexture(x.seen); enc.copyTextureToTexture({ texture: a }, { texture: to }, [a.width, a.height]); }
    // While somebody drags a slider every picture is another one, and none of them comes back.
    const keeps = store && !had && (exact || performance.now() - touched > 1000) ? readBack(enc, b.packed, w * h * 2) : null;
    device.queue.submit([enc.finish()]);
    out?.dispose();
    if (keeps) {
      const p = keeps().then((bytes) => store.put(print, bytes), () => {}).finally(() => reading.delete(p)); // (a lost device: then it is not kept)
      reading.add(p);
      if (exact && reading.size > 8) await Promise.race(reading);
    }
    k.first = false;
    if (show) { k.w = w; k.h = h; x.texture = grid; x.size = [w, h]; opt[x.id + '_dw'] = w; opt[x.id + '_dh'] = h; }
    if (!exact) { await device.queue.onSubmittedWorkDone(); if (out && x.runs++) x.ms = performance.now() - t0; } // (the first one also builds the kernels of the model)
    return out ? 'made' : 'kept';
  });

  // "auto": one size down when it keeps taking too long. Never up again, or it would go to and fro.
  function judge(x) {
    if (x.quality !== 'auto' || autoAt >= LEVELS.length - 1) return;
    x.times.push(x.ms);
    if (x.times.length < 25) return;
    const mid = x.times.splice(0).slice(5).sort((a, b) => a - b)[10]; // (the first ones still warm up)
    if (mid > SLOW) { autoAt++; items.forEach((y) => { y.times.length = 0; y.sig = ''; }); }
  }

  // Before a render: the range of the whole project.
  async function look(x, at) {
    const moments = x.moves && !x.live && !scened ? Array.from({ length: LOOKS }, (_, i) => Math.round(i / (LOOKS - 1) * Math.max(0, span() * 60 - 1))) : [at];
    let first = true;
    for (const step of moments) { await ready(step); if (dead) return; if (feed(x.feed, step) && await work(x, { how: 'grow', first, show: false, keep: false, exact: true })) first = false; }
    await ready(at);
  }

  items.forEach(load);
  return {
    // What changed that a depth can depend on: a slider, a film, the size of the canvas.
    touch() { version++; touched = performance.now(); },
    // A film or a camera shows its next picture: that counts live, and says nothing new about the project.
    film() { pictures++; },
    again() { for (const x of items) { x.fresh = true; x.sig = ''; } }, // back at the start
    // Right before a frame: the last depth into a grid that is new (another graph, another size).
    update() {
      for (const x of items) {
        const left = kept.get(keyOf(x.id)), k = x.k || (usable && left?.device === device && (left.free || !left.user) ? left : null);
        if (!k?.w) continue;
        const grid = backend.gridTexture(x.grid);
        if (grid === x.texture || k.w > grid.width || k.h > grid.height) continue;
        clearTimeout(k.closing); k.user = me;
        device.queue.writeBuffer(k.size, 0, new Uint32Array([k.w, k.h, 0, 0]));
        const enc = device.createCommandEncoder(), cp = enc.beginComputePass();
        cp.setPipeline(kit.AGAIN); cp.setBindGroup(0, bind(device, kit.again, [k.size, k.was, grid.createView()])); cp.dispatchWorkgroups(Math.ceil(k.w / 8), Math.ceil(k.h / 8)); cp.end();
        device.queue.submit([enc.finish()]);
        x.k = k; x.texture = grid; x.size = [k.w, k.h]; opt[x.id + '_dw'] = k.w; opt[x.id + '_dh'] = k.h;
      }
    },
    // After a frame, live: give the model the newest picture when it is free. inView: with a Scenes, what is in view.
    // It stands aside while a step is made by hand, and it leaves what such a step made as it is while the clock stands
    // still: else the next step would go on from something that depends on the moment.
    live(step, inView = null, still = false) {
      if (byHand) return;
      if (still && made && made.version === version && made.size === `${pane.w}x${pane.h}` && step >= made.step && step <= made.step + 1) return;
      const now = performance.now();
      for (const x of items) {
        if (x.state !== 'on' || x.busy || dead || (inView && !inView.has('m:' + x.id))) continue;
        const sig = `${version} ${x.moves ? step + ' ' + pictures : ''} ${pane.w}x${pane.h} ${sizeOf(x)} ${x.behind ? items.map((y) => (y === x ? '' : y.last)) : ''}`;
        if (sig === x.sig) continue;
        const gap = 1000 / Math.max(1, opt[x.id + '_rate'] || 30) - 2, wait = gap - (now - x.last);
        if (wait > 0) { clearTimeout(waits); waits = setTimeout(changed, wait + 1); continue; }
        const since = x.last ? (now - x.last) / 1000 : 1, smooth = opt[x.id + '_smooth'];
        x.sig = sig; x.last = now; x.busy = true;
        if (since < 1) x.perSecond += (1 / since - x.perSecond) * 0.1;
        feed(x.feed, step);
        work(x, { how: x.range !== 'steady' || !x.moves ? 'own' : x.scanned === version && !x.live ? 'stay' : 'grow', shrink: x.live ? 1 - Math.exp(-since / 4) : 0, part: smooth > 0 ? 1 - Math.exp(-since / smooth) : 1, exact: offline })
          .then((fresh) => { if (fresh === 'made') judge(x); }, (e) => fail(x, e)).finally(() => { x.busy = false; if (!dead) changed(); });
      }
    },
    // The depth of exactly this step, there before this is done. whole: a step of the simulation, and not a moment in between.
    async exact(step, whole = true) {
      byHand++;
      try { await this.make(step, whole); if (whole) made = { version, step, size: `${pane.w}x${pane.h}` }; } finally { byHand--; }
    },
    async make(step, whole) {
      for (const x of items) {
        if (x.state === 'loading' || x.state === 'preparing') await x.loading;
        if (x.state !== 'on' || dead) continue;
        try {
          const steady = x.range === 'steady' && x.moves;
          if (steady && x.scanned !== version) { await look(x, step); x.scanned = version; x.sig = ''; }
          const sig = `exact ${version} ${x.moves ? step : ''} ${pane.w}x${pane.h}`, smooth = opt[x.id + '_smooth'];
          if (sig === x.sig && !(smooth > 0)) continue;
          if (!feed(x.feed, step)) continue;
          await work(x, { how: steady ? 'stay' : 'own', part: smooth > 0 && !x.fresh ? 1 - Math.exp(-DT / smooth) : 1, keep: whole, exact: true });
          x.sig = sig; if (whole) x.fresh = false;
        } catch (e) { await fail(x, e); }
      }
    },
    loaded: () => Promise.all(items.map((x) => x.loading)),
    get problems() { return items.filter((x) => x.message).map((x) => [x.id, x.message]); },
    // For the panel of a node: how it goes.
    status: () => items.map((x) => ({ node: x.id, state: x.state, missing: x.missing, size: x.size, ms: x.ms, perSecond: x.perSecond, quality: level(x, offline), made: x.made, reused: x.reused, kept: x.film && { count: x.film.count, bytes: x.film.bytes } })),
    // Every depth that was made is in the storage (a page that goes away waits for this).
    async saved() { while (reading.size) await Promise.all(reading); await depthsKept(); },
    destroy() {
      if (dead) return;
      dead = true; stop(); clearTimeout(waits);
      for (const x of items) { const k = x.k; if (k) { clearTimeout(k.closing); if (k.user === me) k.free = true; k.closing = setTimeout(() => { if (k.user !== me) return; if (kept.get(keyOf(x.id)) === k) kept.delete(keyOf(x.id)); k.all.forEach((b) => b.destroy()); }, KEPT_FOR); } }
    },
  };
}
