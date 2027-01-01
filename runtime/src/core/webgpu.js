// bbops live — WebGPU backend.
//
// Runs a compiled feature (see compile() in dialect.js). Knows nothing about
// any feature: only grids, particles and the kinds of pass.
//
//   grids      float textures; a grid that a pass both reads and writes has
//              two, used in turn
//   particles  one storage buffer, updated in place
//   cells, particles and scatter passes run as compute, splat and image as render

import { P_COUNT, SCATTER_MOST, SCATTER_UNIT, mistake, withMore, cellsOf } from './dialect.js';
import { refits, copiesOf, allocOf, gridSize, roomFor, splatCorners } from './gridplan.js';
import { createTimes } from './times.js';
import { UPSCALE_PASSES } from './upscale.js';
import { SMOOTH } from './smooth.js';
import { layerName, layerOf, layersOf } from './letterlayers.js';

// The grids one pass draws into, in groups the device takes at once: at most maxColorAttachments of them, and no more
// bytes per sample than it allows (each format at a multiple of the bytes of one of its numbers, as the limit counts).
// By formats: indexes into them, in order. One group is one pass.
export function drawGroups(formats, limits) {
  const bytes = (f) => (f.startsWith('rgba32') ? [16, 4] : f.startsWith('rgba16') ? [8, 2] : f.startsWith('r32') ? [4, 4] : [4, 1]);
  const most = limits?.maxColorAttachments || 8, room = limits?.maxColorAttachmentBytesPerSample || 32, groups = [];
  let now = null, sum = 0;
  formats.forEach((f, k) => {
    const [size, align] = bytes(f), at = Math.ceil(sum / align) * align;
    if (!now || now.length >= most || at + size > room) { now = [k]; sum = size; groups.push(now); } else { now.push(k); sum = at + size; }
  });
  return groups;
}
// A pass that draws points with a depth buffer: the nearest covers.
const isDeep = (p) => p.blend === 'depth' || p.blend === 'nearest';
// A splat pass that asks for the nearest point by atomics (Render Points "nearest"): ?atomic=0 draws it with the depth
// buffer instead, as WebGL2 does (to compare the two).
const noAtomics = !!(globalThis.location && new URLSearchParams(globalThis.location.search).get('atomic') === '0');
const byAtomics = (p) => p.kind === 'splat' && p.free && p.atomic && p.blend === 'nearest' && !p.tri && !p.cols && p.to !== 'image' && !noAtomics;

const UBYTES = P_COUNT * 16;
const SLOTS = 16; // most simulation steps in one frame

const FULL_VS = /* wgsl */ `
@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

// One device for the whole page, and it stays: a graph that is built again gets the same one. What lives on
// the device beside a graph (a model, later) then does not have to be loaded again. It can do 16-bit floats
// in a kernel where the video card can, which such a model needs; our own kernels do not use them.
let shared = null;
const running = new Set(); // what has to hear that the device is gone
export function gpu() {
  return (shared ||= (async () => {
    if (!navigator.gpu) throw new Error('no WebGPU in this browser (or no secure context)');
    // (a phone that gives no adapter for the fast card may give one when nothing is asked: Samsung Internet on an S24 said 'no WebGPU adapter')
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }) || await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('no WebGPU adapter');
    const requiredFeatures = ['shader-f16', 'subgroups', 'timestamp-query'].filter((f) => adapter.features.has(f));
    // Without asking, a buffer holds 256 MB and a kernel sees 128 MB of it, whatever the card can do. The sums of points
    // that are scattered into a volume ask more than that from about 170 cells a side.
    const requiredLimits = Object.fromEntries(['maxBufferSize', 'maxStorageBufferBindingSize', 'maxColorAttachmentBytesPerSample'].map((k) => [k, adapter.limits[k]]));
    // (maxColorAttachmentBytesPerSample: 32 without asking, which is two f32 grids; a Render Mesh draws into up to five at once)
    // An adapter gives one device, so a second try needs a new adapter.
    const device = await adapter.requestDevice({ requiredFeatures, requiredLimits }).catch(async () => (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })).requestDevice());
    device.lost.then((e) => { shared = null; for (const tell of [...running]) tell(e); });
    return { adapter, device };
  })().catch((e) => { shared = null; throw e; }));
}

// Pipelines that were made, for as long as the device lives: most kernels of a graph that is built again are the same
// to the letter. The key holds everything a pipeline is made of. The ones used longest ago go first.
const MOST_KEPT = 240;
const kept = new WeakMap(); // device -> Map(key -> promise of { pipe, bgl })
let handed = 0; // how many pipelines the device was asked to make, of all graphs (api.fresh)
// They are made beside the work of the page (create…PipelineAsync): the picture that runs does not wait for them.
// now: made at once instead, and given back as it is (for a pass that is asked for in the middle of a picture).
function pipelineOf(device, kind, code, entries, rest, module, groupLayouts = [], now = false) {
  if (!kept.has(device)) kept.set(device, new Map());
  const all = kept.get(device), key = JSON.stringify([kind, entries, rest, groupLayouts]) + code;
  let made = all.get(key);
  all.delete(key);
  pipelineOf.fresh = !made || (now && !made.got); // (for the build times of the Perf panel: kept from a graph before, or made now)
  if (!made || now && !made.got) {
    handed++;
    const t0 = Date.now();
    const bgl = entries && device.createBindGroupLayout({ entries });
    const layout = entries ? device.createPipelineLayout({ bindGroupLayouts: [bgl, ...groupLayouts.map((e) => device.createBindGroupLayout({ entries: e }))] }) : 'auto';
    const m = module(code);
    const desc = kind === 'compute' ? { layout, compute: { module: m, entryPoint: 'main' } }
      : { layout, vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: rest.targets }, ...(rest.depthStencil ? { depthStencil: rest.depthStencil } : null), primitive: { topology: rest.topology } };
    if (now) made = { got: { pipe: kind === 'compute' ? device.createComputePipeline(desc) : device.createRenderPipeline(desc), bgl }, ms: Date.now() - t0 };
    else {
      const one = made = { got: null };
      one.promise = (kind === 'compute' ? device.createComputePipelineAsync(desc) : device.createRenderPipelineAsync(desc)).then((pipe) => { one.ms = Date.now() - t0; return (one.got = { pipe, bgl }); });
      one.promise.catch(() => { if (all.get(key) === one) all.delete(key); }); // one that does not build says so again the next time
    }
  }
  made.promise ||= Promise.resolve(made.got);
  pipelineOf.made = made; // (its ms, once it is there)
  all.set(key, made);
  if (all.size > MOST_KEPT) all.delete(all.keys().next().value);
  return now ? made.got : made.promise;
}

// guest: it works beside the backend of the page, for a comp that is shown as a node (instances.js). It never draws on a
// canvas of its own.
// later: the kernels that only the studio uses may come after the picture: a pass that is not there yet is skipped,
// waits(name) says so, and onReady is called when one has come. Without it they are all there before this returns.
// gently: the kernels are handed to the video card one per picture instead of all at once. A picture that runs
// meanwhile (of another backend on this device) waits behind everything that was handed over before it, and all the
// kernels of a graph at once hold it up for a few pictures.
const breath = () => new Promise((done) => { const t = setTimeout(done, 50); requestAnimationFrame(() => { clearTimeout(t); done(); }); });
// rest: the names of passes that nothing needs at the start (the scenes that are not in view, scenes.js): they are
// built after the first picture, one after another, and at once when one is asked for before that.
// stale: as on WebGL2 (webgl2.js): a newer graph came while the kernels were built, which are then not waited for.
export async function create(canvas, prog, opt, guest = false, later = false, gently = false, rest = null, stale = null) {
  const { adapter, device } = await gpu();
  const info = adapter.info || {};
  const adapterName = [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'unknown';
  const ctx = canvas.getContext('webgpu');
  if (!ctx) throw new Error('no webgpu context on the canvas');
  const format = navigator.gpu.getPreferredCanvasFormat();
  const setup = { device, format, alphaMode: 'premultiplied' };
  ctx.configure(setup);

  const N = prog.N, handedBefore = handed;
  const api = { name: 'webgpu', adapterName, N, maxSteps: SLOTS, allocW: 0, allocH: 0, lost: false, onLost: null, onReady: null, errors: [], broken: new Set(), buildSpan: {} };
  const gone = (e) => { running.delete(gone); api.lost = true; console.warn('bbops live: WebGPU device lost:', e.message); api.onLost?.(); };
  running.add(gone);
  // What the device refuses while this graph draws (a pass with the wrong grids bound, a texture too many): it drops the
  // whole picture and tells nobody but the console. Kept here, so the page can say it (problems() in index.js).
  const refused = (e) => { if (api.lost) return; const message = String(e.error?.message || e.error || 'unknown').trim(); if (!api.refused) { api.refused = { message: message.split('\n')[0], count: 0 }; console.error('bbops live: WebGPU refused a picture:', message); } api.refused.count++; };
  device.addEventListener?.('uncapturederror', refused);
  // The device stays when this graph goes, so everything made for it is given back by hand.
  const own = new Set();
  // What every texture takes on the card, in bytes, so a test can see memory come and go (memory() below).
  const held = new Map(), texel = (f) => (f.startsWith('depth') ? 4 : (f.startsWith('rgba') || f.startsWith('bgra') ? 4 : f.startsWith('rg') ? 2 : 1) * (parseInt(f.replace(/^[a-z]+/, ''), 10) || 8) / 8);
  const texture = (d) => { const t = device.createTexture(d); own.add(t); held.set(t, d.size[0] * d.size[1] * texel(d.format)); return t; };
  const drop = (t) => { if (t) { own.delete(t); held.delete(t); t.destroy(); } };
  const release = () => { running.delete(gone); device.removeEventListener?.('uncapturederror', refused); api.lost = true; own.forEach((x) => x.destroy()); own.clear(); ctx.unconfigure(); };

  // (prec "r32": one 32-bit number per cell, for a grid that is read and written many times a step and holds one number)
  const texFormat = (g) => (prog.grids[g].prec === 'f16' ? 'rgba16float' : prog.grids[g].prec === 'r32' ? 'r32float' : 'rgba32float');
  const { COMPUTE, VERTEX, FRAGMENT } = GPUShaderStage;
  const add = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
  const most = { color: { operation: 'max', srcFactor: 'one', dstFactor: 'one' }, alpha: { operation: 'max', srcFactor: 'one', dstFactor: 'one' } };
  const over = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };

  // ------------------------------------------------------------- pipelines
  const passes = {}, said = [], wrong = []; // what the compiler says of each module, and the functions it is about
  // A kernel of the studio (extra: the small pictures, the probe, the watch) that does not build is left out: it must
  // never stop the picture. broken holds the names of those.
  const leaveOut = (name, why) => { if (api.broken.has(name)) return; api.broken.add(name); console.warn(`bbops live: left out "${name}", which only the studio uses: ${why}`); };
  const tried = []; // the extra kernels that are still being checked
  const coming = []; // the pipelines that are being made
  const scopes = []; // what the device says of every kernel
  for (const [name, p] of Object.entries(prog.passes)) {
    if (gently && scopes.length) await breath();
    device.pushErrorScope('validation');
    if (p.extra) device.pushErrorScope('validation');
    const atomic = byAtomics(p);
    const vis = p.kind === 'cells' || p.kind === 'particles' || p.kind === 'scatter' || atomic ? COMPUTE : p.kind === 'splat' ? VERTEX | FRAGMENT : FRAGMENT;
    const entries = [{ binding: 0, visibility: vis, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: UBYTES } }];
    let decl = `@group(0) @binding(0) var<uniform> P: array<vec4f, ${P_COUNT}>;\n`;
    let b = 1;
    for (const r of p.reads) {
      // A row of points: a number that went from the texture into a Point untouched, and on through a few nodes, came out as
      // something else now and then (Chrome on Windows, NVIDIA; the texture itself was right). With any sum on it on the way
      // that does not happen, so here is one that changes nothing. How it was found is in plan/cloth-21-dec-2026.md.
      decl += `@group(0) @binding(${b}) var r_${r}: texture_2d<f32>;\n` +
              `fn ${r}Raw(c: vec2i) -> vec4f { return ${prog.grids[r]?.points ? `min(textureLoad(r_${r}, c, 0), vec4f(1.0e30))` : `textureLoad(r_${r}, c, 0)`}; }\n`;
      entries.push({ binding: b++, visibility: vis, texture: { sampleType: 'unfilterable-float' } });
    }
    const body = prog.common + p.code;
    let code;
    const module = (text) => {
      const m = device.createShaderModule({ code: text, label: name });
      if (!p.extra) said.push(m.getCompilationInfo().then((ci) => ci.messages.forEach((x) => {
        if (x.type === 'error') { api.errors.push(`${name}:${x.lineNum} ${x.message}`); wrong.push(mistake(text, x.lineNum, x.message)); console.error('bbops live kernel', name, x.lineNum, x.message); }
      })));
      return m;
    };
    let make, extra = null; // make: the promise of the pipeline

    if (p.kind === 'cells') {
      decl += `@group(0) @binding(${b}) var dstT: texture_storage_2d<${texFormat(p.to)}, write>;\n`;
      entries.push({ binding: b, visibility: COMPUTE, storageTexture: { access: 'write-only', format: texFormat(p.to) } });
      // More grids written by the same pass (also): their function sets more1, more2, … beside what it returns.
      (p.also || []).forEach((g, k) => {
        decl += `@group(0) @binding(${b + k + 1}) var dst${k + 1}: texture_storage_2d<${texFormat(g)}, write>;\nvar<private> more${k + 1}: vec4f;\n`;
        entries.push({ binding: b + k + 1, visibility: COMPUTE, storageTexture: { access: 'write-only', format: texFormat(g) } });
      });
      code = decl + body + /* wgsl */ `
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy);
  let size = ${prog.grids[p.to].twice || prog.grids[p.to].half ? 'vec2i(textureDimensions(dstT))' : prog.grids[p.to].full ? 'vec2i(P[2].zw)' : prog.grids[p.to].size ? `vec2i(${prog.grids[p.to].size.join(', ')})` : prog.grids[p.to].pairs ? `vec2i(ceil(P[0].xy / ${prog.grids[p.to].pairs.toFixed(4)})) * 2` : `vec2i(ceil(P[0].xy / ${prog.grids[p.to].scale.toFixed(4)}))`}; // the grid may be coarser than the page's, or finer, or of a size of its own
  if (c.x >= size.x || c.y >= size.y) { return; }
  textureStore(dstT, c, ${p.fn}(c));
${(p.also || []).map((_, k) => `  textureStore(dst${k + 1}, c, more${k + 1});\n`).join('')}}`;
      make = (now) => pipelineOf(device, 'compute', code, entries, null, module, [], now);
    } else if (p.kind === 'particles') {
      decl += `@group(0) @binding(${b}) var<storage, read_write> parts: array<Particle>;\n`;
      entries.push({ binding: b, visibility: COMPUTE, buffer: { type: 'storage' } });
      code = decl + body + /* wgsl */ `
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= u32(P[1].z)) { return; }
  parts[i] = ${p.fn}(i, parts[i]);
}`;
      make = (now) => pipelineOf(device, 'compute', code, entries, null, module, [], now);
    } else if (p.kind === 'scatter') {
      // Whole numbers only: their sum is the same in every order, which a sum of fractions is not. A sum has 64 bits
      // (atomicAdd gives what was there, so the part that does not fit goes into the second word): it never overflows.
      decl += `@group(0) @binding(${b}) var<storage, read_write> sums: array<atomic<u32>>;\n`;
      entries.push({ binding: b, visibility: COMPUTE, buffer: { type: 'storage' } });
      const [w, h] = prog.grids[p.to].size;
      code = decl + body + /* wgsl */ `
fn addTo(at: u32, v: f32) {
  let n: i32 = i32(round(clamp(v, -${SCATTER_MOST}.0, ${SCATTER_MOST}.0) * ${SCATTER_UNIT}.0));
  if (n == 0) { return; }
  let u: u32 = bitcast<u32>(n);
  let was: u32 = atomicAdd(&sums[at], u);
  let up: u32 = select(0u, 1u, was + u < was) + select(0u, 0xffffffffu, n < 0);
  if (up != 0u) { atomicAdd(&sums[at + 1u], up); }
}
@group(1) @binding(0) var<uniform> many: vec4u;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= many.x) { return; }
  let q = ${p.point}(id.x);
  for (var k = 0u; k < ${p.per}u; k++) {
    let s = ${p.fn}(q, k);
    let c = vec2i(floor(s.pos.xy));
    if (s.pos.z < 0.5 || c.x < 0 || c.y < 0 || c.x >= ${w} || c.y >= ${h}) { continue; }
    let at = u32(c.y * ${w} + c.x) * 8u;
    addTo(at, s.col.x); addTo(at + 2u, s.col.y); addTo(at + 4u, s.col.z); addTo(at + 6u, s.col.w);
  }
}`;
      const manyE = [{ binding: 0, visibility: COMPUTE, buffer: { type: 'uniform' } }], manyL = device.createBindGroupLayout({ entries: manyE });
      make = (now) => pipelineOf(device, 'compute', code, entries, null, module, [manyE], now);
      const many = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const sums = device.createBuffer({ size: w * h * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      own.add(many); own.add(sums);
      const total = pipelineOf(device, 'compute', /* wgsl */ `
@group(0) @binding(0) var<storage, read> sums: array<vec2u>;
@group(0) @binding(1) var dst: texture_storage_2d<${texFormat(p.to)}, write>;
fn sum(i: u32) -> f32 {
  let s = sums[i]; let low = bitcast<i32>(s.x); let high = bitcast<i32>(s.y);
  return select(f32(high) * 4294967296.0 + f32(s.x), f32(low), high == (low >> 31u)) / ${SCATTER_UNIT}.0;
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= ${w}u || id.y >= ${h}u) { return; }
  let i = (id.y * ${w}u + id.x) * 4u;
  textureStore(dst, vec2i(id.xy), vec4f(sum(i), sum(i + 1u), sum(i + 2u), sum(i + 3u)));
}`, null, null, (code) => device.createShaderModule({ label: name + ' total', code }));
      coming.push(total.then((t) => { passes[name].total = t.pipe; }));
      extra = { sums, many, total: null, manyGroup: device.createBindGroup({ layout: manyL, entries: [{ binding: 0, resource: { buffer: many } }] }) };
    } else if (atomic) {
      // The nearest splat of every cell without a depth buffer (Render Points "nearest", nearest.js): each splat writes
      // its nearness into a whole number per cell (atomicMax), then, where it is the one that won, its row + 1 (atomicMax
      // again: of two as near the larger row wins), and a last pass gives every cell what the fragment of that splat would
      // have been. A maximum is the same in every order. WGSL has no 64-bit atomics, so nearness and row are two passes.
      const mo = p.more ? `, mo: vec${p.more === 4 ? 4 : 2}f` : '', moArg = p.more ? ', mo' : '';
      code = decl + (p.more ? withMore(body, p.more) : body) + /* wgsl */ `
@group(1) @binding(0) var<storage, read_write> keys: array<atomic<u32>>;
@group(1) @binding(1) var<uniform> many: vec4u;
@group(1) @binding(2) var dstT: texture_storage_2d<${texFormat(p.to)}, write>;
var<private> hitF: vec4f;
var<private> hitZ: f32;
// Does the quad of a, b, d (corners -1 -1, 1 -1, -1 1) cover the middle of pixel px? Then hitF is its fragment, hitZ its depth.
fn coverAt(a: Splat, b: Splat, d: Splat, px: vec2f, wh: vec2f) -> bool {
  let pa: vec2f = a.pos.xy * wh;
  let ex: vec2f = (b.pos.xy - a.pos.xy) * wh;
  let ey: vec2f = (d.pos.xy - a.pos.xy) * wh;
  let det: f32 = ex.x * ey.y - ex.y * ey.x;
  if (abs(det) < 1e-12) { return false; }
  let q: vec2f = px - pa;
  let t: vec2f = vec2f(q.x * ey.y - q.y * ey.x, ex.x * q.y - ex.y * q.x) / det;
  if (t.x < 0.0 || t.y < 0.0 || t.x > 1.0 || t.y > 1.0) { return false; }
  let uv: vec2f = t * 2.0 - 1.0;
  let col: vec4f = a.col + (b.col - a.col) * t.x + (d.col - a.col) * t.y;
  let fw: f32 = a.fw + (b.fw - a.fw) * t.x + (d.fw - a.fw) * t.y;${p.more ? `
  let mo: vec${p.more === 4 ? 4 : 2}f = a.more + (b.more - a.more) * t.x + (d.more - a.more) * t.y;` : ''}
  hitF = ${p.frag}(uv, col, fw${moArg});
  if (hitF.a < 0.0) { return false; }
  hitZ = clamp(${p.z ? `${p.z}(uv, col, fw${moArg})` : 'a.pos.w + (b.pos.w - a.pos.w) * t.x + (d.pos.w - a.pos.w) * t.y'}, 0.0, 1.0);
  return true;
}
fn visit(i: u32, phase: u32) {
  let a: Splat = ${p.fn}(i, vec2f(-1.0, -1.0));
  if (a.pos.z < 0.5) { return; }
  let b: Splat = ${p.fn}(i, vec2f(1.0, -1.0));
  let d: Splat = ${p.fn}(i, vec2f(-1.0, 1.0));
  let wh: vec2f = vec2f(f32(many.y), f32(many.z));
  let pa: vec2f = a.pos.xy * wh;
  let ex: vec2f = (b.pos.xy - a.pos.xy) * wh;
  let ey: vec2f = (d.pos.xy - a.pos.xy) * wh;
  let lo: vec2f = min(min(pa, pa + ex), min(pa + ey, pa + ex + ey));
  let hi: vec2f = max(max(pa, pa + ex), max(pa + ey, pa + ex + ey));
  let x0: i32 = max(i32(ceil(lo.x - 0.5)), 0);
  let y0: i32 = max(i32(ceil(lo.y - 0.5)), 0);
  let x1: i32 = min(min(i32(floor(hi.x - 0.5)), i32(many.y) - 1), x0 + 511);
  let y1: i32 = min(min(i32(floor(hi.y - 0.5)), i32(many.z) - 1), y0 + 511);
  for (var y: i32 = y0; y <= y1; y++) {
    for (var x: i32 = x0; x <= x1; x++) {
      if (!coverAt(a, b, d, vec2f(f32(x) + 0.5, f32(y) + 0.5), wh)) { continue; }
      let key: u32 = 16777216u - u32(round(hitZ * 16777215.0));
      let at: u32 = (u32(y) * many.y + u32(x)) * 2u;
      if (phase == 0u) { atomicMax(&keys[at], key); }
      else if (atomicLoad(&keys[at]) == key) { atomicMax(&keys[at + 1u], i + 1u); }
    }
  }
}
@compute @workgroup_size(64) fn near(@builtin(global_invocation_id) id: vec3u) { if (id.x < many.x) { visit(id.x, 0u); } }
@compute @workgroup_size(64) fn row(@builtin(global_invocation_id) id: vec3u) { if (id.x < many.x) { visit(id.x, 1u); } }
@compute @workgroup_size(8, 8) fn resolve(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= many.y || id.y >= many.z) { return; }
  let k: u32 = atomicLoad(&keys[(id.y * many.y + id.x) * 2u + 1u]);
  var out: vec4f = vec4f(0.0);
  if (k > 0u) {
    let i: u32 = k - 1u;
    let a: Splat = ${p.fn}(i, vec2f(-1.0, -1.0));
    let b: Splat = ${p.fn}(i, vec2f(1.0, -1.0));
    let d: Splat = ${p.fn}(i, vec2f(-1.0, 1.0));
    if (coverAt(a, b, d, vec2f(id.xy) + vec2f(0.5), vec2f(f32(many.y), f32(many.z)))) { out = hitF; }
  }
  textureStore(dstT, vec2i(id.xy), out);
}`;
      const oneE = [{ binding: 0, visibility: COMPUTE, buffer: { type: 'storage' } }, { binding: 1, visibility: COMPUTE, buffer: { type: 'uniform' } },
        { binding: 2, visibility: COMPUTE, storageTexture: { access: 'write-only', format: texFormat(p.to) } }];
      make = (now) => {
        const bgl = device.createBindGroupLayout({ entries }), bgl1 = device.createBindGroupLayout({ entries: oneE });
        const layout = device.createPipelineLayout({ bindGroupLayouts: [bgl, bgl1] }), m = module(code), eps = ['near', 'row', 'resolve'];
        handed += 3;
        if (now) { const pipes = eps.map((ep) => device.createComputePipeline({ layout, compute: { module: m, entryPoint: ep } })); return { pipe: pipes[0], pipes, bgl, bgl1 }; }
        return Promise.all(eps.map((ep) => device.createComputePipelineAsync({ layout, compute: { module: m, entryPoint: ep } }))).then((pipes) => ({ pipe: pipes[0], pipes, bgl, bgl1 }));
      };
      const uni = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      own.add(uni);
      extra = { uni, keys: null, kw: 0, kh: 0, ones: new Map() };
    } else if (p.kind === 'splat' && p.free) {
      // Points without a pool: the kernel works each one out from its row number.
      // also: more grids the same pass draws into (a Render Mesh): its fragment sets more1, more2, … for them. Where the
      // card does not take them all at once (colour attachments, bytes per sample), they go in groups: the same text, each
      // with the outputs of its group, drawn one after the other.
      const outs = [p.to, ...(p.also || [])], fours = Array.from({ length: p.vary || 0 }, (_, k) => `v${k + 1}`);
      const shared = decl + (p.also || []).map((_, k) => `var<private> more${k + 1}: vec4f;\n`).join('') + fours.map((v, k) => `var<private> vary${k + 1}: vec4f;\n`).join('') + (p.more ? withMore(body, p.more) : body) + /* wgsl */ `
${p.cols ? `fn patchCorner(vi: u32) -> vec2f { // rows of squares in one strip: the first and the last corner of a row twice, so the way to the next row shows nothing
  let k = clamp(i32(vi % ${p.cols[0] * 2 + 4}u) - 1, 0, ${p.cols[0] * 2 + 1});
  return vec2f(f32(k >> 1u) / ${p.cols[0]}.0, (f32(vi / ${p.cols[0] * 2 + 4}u) + f32(k & 1)) / ${p.cols[1]}.0);
}
` : ''}struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec4f, @location(2) fw: f32${p.more ? `, @location(3) more: vec${p.more === 4 ? 4 : 2}f` : ''}${fours.map((v, k) => `, @location(${4 + k}) ${v}: vec4f`).join('')} };
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO {
  var o: VO;
  let corner = ${p.tri ? 'vec2f(f32(vi), 0.0)' : `${p.cols ? 'patchCorner(vi)' : 'vec2f(f32(vi & 1u), f32(vi >> 1u))'} * 2.0 - 1.0`};
  let s = ${p.fn}(ii, corner);${p.more ? '\n  o.more = s.more;' : ''}${fours.map((v, k) => `\n  o.${v} = vary${k + 1};`).join('')}
  o.uv = corner;
  o.fw = s.fw;
  o.col = s.col;${p.tri ? `
  o.pos = s.pos; // a triangle (mesh.js): its corner says where it is itself, before the division by w, so it is clipped near the eye and what lies on it goes along with the perspective` : `
  o.pos = vec4f(s.pos.x * 2.0 - 1.0, 1.0 - s.pos.y * 2.0, ${p.blend === 'depth' || (p.blend === 'nearest' && !p.z) ? 'clamp(s.pos.w, 0.0, 1.0)' : '0.0'}, 1.0);
  if (s.pos.z < 0.5) { o.pos = vec4f(2.0, 2.0, 0.0, 1.0); }`}
  return o;
}
`;
      const args = `i.uv, i.col, i.fw${p.more ? ', i.more' : ''}${fours.map((v) => `, i.${v}`).join('')}`;
      const fsOf = (group) => (p.z ? `struct FO { @location(0) c: vec4f, @builtin(frag_depth) z: f32 };
@fragment fn fs(i: VO) -> FO {
  let c = ${p.frag}(${args});
  if (c.a < 0.0) { discard; }
  return FO(c, clamp(${p.z}(${args}), 0.0, 1.0));
}`
        : outs.length > 1 ? `struct FO { ${group.map((g, k) => `@location(${k}) o${k}: vec4f`).join(', ')} };
@fragment fn fs(i: VO) -> FO { let c = ${p.frag}(${args});${isDeep(p) ? ' if (c.a < 0.0) { discard; }' : ''} return FO(${group.map((g) => (g ? `more${g}` : 'c')).join(', ')}); }`
        : `@fragment fn fs(i: VO) -> @location(0) vec4f { let c = ${p.frag}(${args});${isDeep(p) ? ' if (c.a < 0.0) { discard; }' : ''} return c; }`);
      // A fragment with an alpha below 0 is no part of the point (only asked for with "depth").
      // "depth": the nearest point covers, whatever the order of the rows (s.pos.w is the depth, 0 near).
      const restOf = (group) => ({ targets: group.map((g) => ({ format: texFormat(outs[g]), ...(p.blend === 'nearest' ? null : { blend: p.blend === 'add' ? add : p.blend === 'max' ? most : over }) })),
        ...(isDeep(p) ? { depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' } } : null), topology: p.tri ? 'triangle-list' : 'triangle-strip' });
      const groups = drawGroups(outs.map((g) => texFormat(g)), device.limits);
      code = shared + fsOf(groups[0]);
      if (groups.length === 1) make = (now) => pipelineOf(device, 'render', code, entries, restOf(groups[0]), module, [], now);
      else make = (now) => { // (parts: the pipelines of the groups after the first, and which grids each draws into)
        const all = groups.map((g) => pipelineOf(device, 'render', shared + fsOf(g), entries, restOf(g), module, [], now));
        const join = (ms) => ({ ...ms[0], outs: groups[0].map((g) => outs[g]), parts: ms.slice(1).map((m, k) => ({ pipe: m.pipe, outs: groups[k + 1].map((g) => outs[g]) })) });
        return now ? join(all) : Promise.all(all).then(join);
      };
      if (groups.length === 1 && outs.length > 1) extra = { outs };
    } else if (p.kind === 'splat') {
      decl += `@group(0) @binding(${b}) var<storage, read> parts: array<Particle>;\n`;
      entries.push({ binding: b, visibility: VERTEX, buffer: { type: 'read-only-storage' } });
      code = decl + body + /* wgsl */ `
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec4f };
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO {
  var o: VO;
  let q = parts[ii];
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let v = ${p.vert}(ii, q, corner);
  o.uv = corner;
  o.col = ${p.color}(ii, q);
  o.pos = vec4f(v.x * 2.0 - 1.0, 1.0 - v.y * 2.0, 0.0, 1.0);
  if (v.z < 0.5) { o.pos = vec4f(2.0, 2.0, 0.0, 1.0); }
  return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f { return ${p.frag}(i.uv, i.col); }`;
      const rest = { targets: [{ format: p.to === 'image' ? 'rgba16float' : texFormat(p.to), blend: add }], topology: 'triangle-strip' };
      make = (now) => pipelineOf(device, 'render', code, entries, rest, module, [], now);
    } else {
      if (prog.hasSum) {
        decl += `@group(0) @binding(${b}) var sumT: texture_2d<f32>;\n`;
        entries.push({ binding: b, visibility: FRAGMENT, texture: { sampleType: 'unfilterable-float' } });
      }
      // An edge as wide as a pixel asks how d changes next door (pixelEdge in compile.js), also inside a branch: on one line, so the lines stay counted.
      code = (body.includes('dpdx(') ? 'diagnostic(off, derivative_uniformity); ' : '') + decl + body + FULL_VS + /* wgsl */ `
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let sum = ${prog.hasSum ? 'textureLoad(sumT, vec2i(fc.xy), 0)' : 'vec4f(0.0)'};
  return ${p.fn}(fc.xy, sum);
}`;
      make = (now) => pipelineOf(device, 'render', code, entries, { targets: [{ format }], topology: 'triangle-list' }, module, [], now);
    }
    // How long it took to build, for the Perf panel (api.buildSpan, as on WebGL2): from handing it over until it was
    // there. A pipeline kept from a graph before is there at once; it carries the time it took when it was made (kept).
    if (!p.extra) {
      const raw = make;
      make = (now) => {
        pipelineOf.fresh = true; pipelineOf.made = null;
        // (Date.now: in a headless Chrome under load performance.now() was seen to step back some 100 ms between the two)
        const at = Date.now(), r = raw(now), fresh = pipelineOf.fresh, one = pipelineOf.made;
        const end = (m) => { if (!api.buildSpan[name]) { const done = Date.now(); api.buildSpan[name] = fresh ? { at, done } : { at, done, kept: true, ms: one?.ms ?? 0 }; } return m; };
        return now ? end(r) : r.then(end);
      };
    }
    const q = passes[name] = { ...p, name, pipe: null, bgl: null, make: null, ...extra };
    const take = (made) => made.then((m) => { q.pipe = m.pipe; q.bgl = m.bgl; if (m.pipes) { q.pipes = m.pipes; q.bgl1 = m.bgl1; } if (m.parts) { q.parts = m.parts; q.outs = m.outs; } });
    // A pass that is only asked for now and then (the probe of a wire) is
    // built the first time it runs: its kernel holds every node. (One that fills a model is there from the start: its grid is read at once.)
    if (p.lazy && p.extra) q.make = (now) => (now ? Object.assign(q, make(true)) : take(make()));
    else if (!p.extra && rest?.has(name)) { q.make = (now) => (now ? Object.assign(q, make(true)) : make().then((m) => { if (!q.pipe) { q.pipe = m.pipe; q.bgl = m.bgl; if (m.pipes) { q.pipes = m.pipes; q.bgl1 = m.bgl1; } if (m.parts) { q.parts = m.parts; q.outs = m.outs; } } })); q.rests = true; }
    else if (p.extra) {
      const built = take(make()).then(() => { if (later && !api.lost) api.onReady?.(); }, (e) => { if (!api.lost) leaveOut(name, e.message); });
      if (!later) tried.push(built);
    } else coming.push(take(make()));
    if (p.extra) { const seen = device.popErrorScope().then((e) => { if (e && !api.lost) leaveOut(name, e.message); }, () => {}); if (!later) tried.push(seen); }
    scopes.push(device.popErrorScope());
  }
  api.freshMade = handed - handedBefore; // (the lazy ones of the studio come later and are not counted)
  // (looked at now and then while they are built: a newer graph that came stops the wait, and this backend goes; the
  // device is shared, and the pipelines it makes meanwhile are kept for the next graph, which mostly has the same)
  const overtaken = stale ? new Promise((done) => { const look = () => (api.made ? null : stale() ? done(true) : setTimeout(look, 16)); look(); }) : null;
  const settled = Promise.allSettled(coming);
  if (overtaken && await Promise.race([settled.then(() => false), overtaken])) { api.made = true; release(); throw Object.assign(new Error('a newer graph came while this one was built'), { stale: true }); }
  api.made = true;
  const scope = Promise.all(scopes).then((list) => list.find(Boolean) || null), all = await settled;
  const bad = await scope || all.find((r) => r.status === 'rejected')?.reason;
  await Promise.all(tried);
  if (bad) {
    await Promise.all(said); // let the compiler messages arrive
    release();
    throw Object.assign(new Error('WebGPU kernels: ' + (api.errors[0] || bad.message)), { wrong });
  }

  // ------------------------------------------------------------- resources
  // Particles: staggered start (age < 0 = asleep), generation 0 = never born.
  let parts = null;
  if (N) {
    const init = new Float32Array(N * 8);
    for (let i = 0; i < N; i++) init[i * 8 + 4] = -((i * 0.6180339887) % 1) * 2.5;
    parts = device.createBuffer({ size: N * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
    own.add(parts);
    device.queue.writeBuffer(parts, 0, init);
  }
  const ubuf = device.createBuffer({ size: UBYTES * SLOTS, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  own.add(ubuf);

  const picture = (w, h) => texture({ size: [w, h], format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
  let imageTex = picture(1, 1); // the picture of an Image node
  const photos = new Map(), inPlace = new Map(); let noPhoto = null; // (keepPicture)
  let maskTex = null, textTex = null, fineTex = null, sum = null, sumW = 0, sumH = 0;
  // The letters at one texel per CSS pixel: only when a pass reads them.
  const wantsFine = Object.values(prog.passes).some((p) => p.reads.includes('fine'));
  // The letters of the 4th Text and on: three a picture, moreText[1] is "text1" (letterlayers.js). Empty for three or fewer.
  const layers = layersOf(prog), moreText = [], moreFine = [];
  const wantsFineAt = (L) => Object.values(prog.passes).some((p) => p.reads.includes(layerName('fine', L)));
  const letterTex = (r) => { const t = layerOf(r, 'text'), f = layerOf(r, 'fine'); return t > 0 ? moreText[t] : f > 0 ? moreFine[f] : null; };
  const blank = () => Object.fromEntries(prog.sheets.map((n) => [n, picture(1, 1)]));
  const sheets = blank(); // drawn curves, each as large as the image
  // Sheets that hold the same file in more instances of a comp are one texture (shareSheet): key -> { t, n }, and back.
  const shared = new Map(), sharedOf = new Map();
  const letGo = (t) => { // a sheet that leaves: its own texture goes, a shared one when nobody else shows it
    const k = sharedOf.get(t);
    if (k === undefined) { drop(t); return; }
    const x = shared.get(k);
    if (--x.n <= 0) { drop(t); shared.delete(k); sharedOf.delete(t); }
  };
  const lent = {}; // a picture another backend made (lend below), in the place of the sheet of that name
  const special = (r) => lent[r] || sheets[r] || (r === 'mask' ? maskTex : r === 'text' ? textTex : r === 'fine' ? fineTex : r === 'image' ? imageTex : letterTex(r));
  const grids = {};   // name -> { tex: [a, b?], view: [..], cur }
  const groups = new Map();

  let fullW = 1, fullH = 1; // the size of the grids that are as large as the image
  function fit(rw, rh) {
    fullW = rw; fullH = rh;
    for (const [name, w, h] of refits(prog.grids, grids, rw, rh)) {
      const tex = Array.from({ length: copiesOf(prog.grids[name]) }, () => texture({ size: [w, h], format: texFormat(name), usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST }));
      // (all of the grid of the size before: its depth and its copies too, or every new size keeps one more on the card)
      { const o = grids[name]; o.tex.forEach(drop); drop(o.depth); drop(o.was); drop(o.mid); }
      grids[name] = { tex, view: tex.map((t) => t.createView()), cur: 0, w, h };
      groups.clear();
      api.refitted?.(name); // (a grid made anew is empty: what kept it, core/still.js, has to work it out again)
    }
  }
  const anyFull = Object.values(prog.grids).some((g) => g.full);
  const small = (w, h) => texture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
  const fineOf = (w, h, L = 0) => ((L ? wantsFineAt(L) : wantsFine) ? picture(w * opt.cell * (api.fineK || 1), h * opt.cell * (api.fineK || 1)) : picture(1, 1));
  // masks false: only the grids (of the set that is in place, see enter). missing: only the grids that are not there.
  function alloc(w, h, all = false, masks = true, missing = false, kept = null) {
    api.allocW = w; api.allocH = h;
    if (masks) {
      drop(maskTex); drop(textTex); drop(fineTex);
      maskTex = small(w, h);
      textTex = small(w, h); // letters of Text nodes (graphs)
      fineTex = fineOf(w, h);
      for (let L = 1; L < layers; L++) { drop(moreText[L]); drop(moreFine[L]); moreText[L] = small(w, h); moreFine[L] = fineOf(w, h, L); }
    }
    for (const [name, g] of Object.entries(prog.grids)) {
      const plan = allocOf(name, g, grids, { all, missing, kept }); // (gridplan.js)
      if (!plan) continue;
      const { old } = plan; // what it holds stays, from the left top corner
      if (!old) grids[name]?.tex.forEach(drop);
      drop(grids[name]?.depth); drop(grids[name]?.was); drop(grids[name]?.mid);
      const [gw, gh] = gridSize(g, w, h, fullW, fullH);
      const tex = [];
      for (let k = 0; k < copiesOf(g); k++) {
        const t = texture({ size: [gw, gh], format: texFormat(name),
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT |
                 GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
        if (g.init && g.prec !== 'f16') {
          const a = new Float32Array(gw * gh * 4);
          for (let i = 0; i < a.length; i += 4) a.set(g.init, i);
          device.queue.writeTexture({ texture: t }, a, { bytesPerRow: gw * 16 }, [gw, gh]);
        }
        tex.push(t);
      }
      if (old) {
        const e = device.createCommandEncoder(), size = [Math.min(old.w, gw), Math.min(old.h, gh)];
        old.tex.forEach((t, k) => e.copyTextureToTexture({ texture: t }, { texture: tex[k] }, size));
        device.queue.submit([e.finish()]); old.tex.forEach(drop);
      }
      grids[name] = { tex, view: tex.map((t) => t.createView()), cur: old?.cur || 0, w: gw, h: gh };
    }
    groups.clear();
  }

  // Pictures that wait for their numbers before they go to the canvas (type.js).
  const pictures = [];
  function waiting(i, w, h) {
    if (!pictures.length) ctx.configure({ ...setup, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST });
    if (pictures[i]?.width === w && pictures[i].height === h) return pictures[i];
    drop(pictures[i]);
    return pictures[i] = texture({ size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  }

  // The picture made at a smaller size inside and brought to the canvas (core/upscale.js): only when a frame asks (f.up).
  // The last pass of the picture draws into "low"; EASU makes "mid" at the size of the canvas, RCAS draws that onto the
  // canvas (or the plain stretch draws "low" onto it at once).
  const ups = { low: null, mid: null, pipes: {}, nums: {}, making: {} };
  function upPipe(kind, to) {
    const key = kind + '>' + to;
    return ups.pipes[key] ||= device.createRenderPipeline(upDesc(kind, to));
  }
  function upDesc(kind, to) {
    const module = device.createShaderModule({ code: FULL_VS + `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var<uniform> Q: array<vec4f, 2>;
fn fromRaw(c: vec2i) -> vec4f {
  return textureLoad(src, clamp(c, vec2i(0), vec2i(Q[0].xy) - vec2i(1)), 0);
}
${UPSCALE_PASSES[kind]}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  return upMain(floor(pos.xy), Q[0].xy, Q[0].zw, Q[1].x);
}
` });
    ups.nums[kind] ||= device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    own.add(ups.nums[kind]);
    return { layout: 'auto', vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format: to }] }, primitive: { topology: 'triangle-list' } };
  }
  // Are the passes of an upscale (by: 'fsr' or 'bilinear') ready? If not, they are made beside the pictures, and the
  // answer is yes once they are: the governor switches only then, so the picture never waits for them (index.js).
  api.upReady = (by) => {
    let all = true;
    for (const [kind, to] of by === 'bilinear' ? [['stretch', format]] : [['easu', 'rgba8unorm'], ['rcas', format]]) {
      const key = kind + '>' + to;
      if (ups.pipes[key]) continue;
      all = false;
      ups.making[key] ||= device.createRenderPipelineAsync(upDesc(kind, to)).then((p) => { ups.pipes[key] = p; }, () => {});
    }
    return all;
  };
  const upTex = (cur, w, h, fmt) => (cur && cur.width === w && cur.height === h ? cur : (drop(cur), texture({ size: [w, h], format: fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING })));
  function upDraw(enc, kind, from, to, toFormat, inW, inH, outW, outH, sharp, timed) {
    const pipe = upPipe(kind, toFormat);
    device.queue.writeBuffer(ups.nums[kind], 0, new Float32Array([inW, inH, outW, outH, sharp, 0, 0, 0]));
    const bg = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: from.createView() }, { binding: 1, resource: { buffer: ups.nums[kind] } }] });
    const rp = enc.beginRenderPass({ ...timed, colorAttachments: [{ view: to.createView(), ...clear }] });
    rp.setPipeline(pipe); rp.setBindGroup(0, bg); rp.draw(3); rp.end();
  }

  // Smooth edges (core/smooth.js): the picture of this moment mixed with a history, only when a frame asks (f.smooth).
  // The last pass of the picture draws into "low"; the smooth pass writes the canvas (or "out", for an upscale after it)
  // and the next history, of 16 bits a channel.
  const sm = { low: null, out: null, hist: [null, null], cur: 0, pipes: {}, nums: null };
  function smPipe(to) {
    return sm.pipes[to] ||= device.createRenderPipeline({ layout: 'auto', primitive: { topology: 'triangle-list' }, vertex: { module: smModule(), entryPoint: 'vs' },
      fragment: { module: smModule(), entryPoint: 'fs', targets: [{ format: to }, { format: 'rgba16float' }] } });
  }
  let smMod = null;
  const smModule = () => (smMod ||= device.createShaderModule({ code: FULL_VS + `
@group(0) @binding(0) var cur: texture_2d<f32>;
@group(0) @binding(1) var hist: texture_2d<f32>;
@group(0) @binding(2) var<uniform> Q: vec4f;
fn curRaw(c: vec2i) -> vec4f { return textureLoad(cur, clamp(c, vec2i(0), vec2i(textureDimensions(cur)) - vec2i(1)), 0); }
fn histRaw(c: vec2i) -> vec4f { return textureLoad(hist, clamp(c, vec2i(0), vec2i(textureDimensions(hist)) - vec2i(1)), 0); }
${SMOOTH}
struct SmoothOut { @location(0) shown: vec4f, @location(1) kept: vec4f };
@fragment fn fs(@builtin(position) pos: vec4f) -> SmoothOut {
  var o: SmoothOut;
  o.kept = smoothAt(vec2i(floor(pos.xy)), Q);
  o.shown = smoothShown(o.kept);
  return o;
}
` }));
  const smTex = (cur, w, h, fmt) => (cur && cur.width === w && cur.height === h ? cur : (drop(cur), texture({ size: [w, h], format: fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING })));
  function smDraw(enc, s, from, to, toFormat, w, h, timed) {
    const pipe = smPipe(toFormat);
    let reset = s.reset;
    for (let i = 0; i < 2; i++) { const t = smTex(sm.hist[i], w, h, 'rgba16float'); if (t !== sm.hist[i]) reset = true; sm.hist[i] = t; }
    sm.nums ||= device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    own.add(sm.nums);
    device.queue.writeBuffer(sm.nums, 0, new Float32Array([s.blend, reset ? 1 : 0, s.clip ? 1 : 0, 0]));
    const prev = sm.hist[sm.cur], next = sm.hist[1 - sm.cur];
    const bg = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: from.createView() }, { binding: 1, resource: prev.createView() }, { binding: 2, resource: { buffer: sm.nums } }] });
    const rp = enc.beginRenderPass({ ...timed, colorAttachments: [{ view: to.createView(), ...clear }, { view: next.createView(), ...clear }] });
    rp.setPipeline(pipe); rp.setBindGroup(0, bg); rp.draw(3); rp.end();
    sm.cur = 1 - sm.cur;
  }

  // A pass that is built the first time it runs (make), or one that is still on its way (later). In the studio (later)
  // it is made beside the picture; else at once, as a page or a test that reads it right after the step needs it.
  // The passes that rest at the start, right after the first picture: beside the pictures, all at once (one after
  // another they took seconds, and a scene that came into view meanwhile held the picture up for its build).
  let warmed = !rest;
  function warm() {
    for (const p of Object.values(passes)) if (p.rests && !p.pipe && !api.lost) p.make().then(() => { if (!api.lost) api.onReady?.(); }, () => { p.failed = true; if (!api.lost) api.onReady?.(); /* it says so when it is asked for */ });
  }
  // (how many passes that rest at the start are still being built: the work light waits for them, index.js)
  api.resting = () => { let n = 0; for (const p of Object.values(passes)) if (p.rests && !p.pipe && !p.failed) n++; return n; };
  function begin(p) {
    if (p.rests) { device.pushErrorScope('validation'); p.make(true); device.popErrorScope().then((e) => { if (e && !api.lost) { api.errors?.push(e.message); console.error('bbops live: ' + p.name + ': ' + e.message); } }, () => {}); return null; }
    if (!p.make || p.busy) return p.busy || null;
    device.pushErrorScope('validation');
    const out = (e) => { if (e && !api.lost) leaveOut(p.name, e.message); };
    if (later) p.busy = p.make().then(() => { if (!api.lost) api.onReady?.(); }, out);
    else { p.make(true); p.busy = Promise.resolve(); }
    device.popErrorScope().then(out, () => {});
    return p.busy;
  }

  // The bind group of a pass, for the textures that are current right now.
  function group(p, to = p.to) {
    let key = p.name + ':'; // (the colon: pass 1 with three grids is not pass 11 with two)
    for (const r of p.reads) if (grids[r]) key += grids[r].seen ? 'm' : grids[r].cur;
    if (p.kind === 'cells') key += '>' + (to !== p.to ? to : '') + grids[to].cur + (p.also || []).map((g) => grids[g].cur).join('');
    let g = groups.get(key);
    if (g) return g;
    const res = [{ buffer: ubuf, size: UBYTES }];
    for (const r of p.reads) { if (!grids[r] && !special(r)) throw new Error(`pass ${p.name} reads ${r}, which is no grid and no picture`); res.push(grids[r] ? grids[r].seen || grids[r].view[grids[r].cur] : special(r).createView()); }
    if (p.kind === 'cells') for (const g of [to, ...(p.also || [])]) { const t = grids[g]; res.push(t.view[t.tex.length > 1 && p.reads.includes(g) ? 1 - t.cur : t.cur]); }
    else if (p.kind === 'scatter') res.push({ buffer: p.sums });
    else if (p.kind === 'splat' && p.free) { /* nothing more to bind */ }
    else if (p.kind === 'particles' || p.kind === 'splat') res.push({ buffer: parts });
    else if (prog.hasSum) res.push(sum.createView());
    g = device.createBindGroup({ layout: p.bgl, entries: res.map((resource, binding) => ({ binding, resource })) });
    groups.set(key, g);
    return g;
  }

  // Two states of a grid mixed into a third, for the picture at a moment between two steps. Of points
  // only those that are the same point in both: one that was born again in between stays where it is now.
  const mixers = {};
  let mixPart = null;
  function mixer(format) {
    if (mixers[format]) return mixers[format];
    const names = ['was', 'now', 'ageWas', 'ageNow', 'lifeWas', 'lifeNow'];
    const module = device.createShaderModule({ label: 'between', code: `@group(0) @binding(0) var<uniform> part: vec4f;
${names.map((n, i) => `@group(0) @binding(${i + 1}) var ${n}: texture_2d<f32>;`).join('\n')}
@group(0) @binding(7) var dst: texture_storage_2d<${format}, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy);
  let size = vec2i(textureDimensions(now));
  if (c.x >= size.x || c.y >= size.y) { return; }
  let b = textureLoad(now, c, 0);
  let points = part.y > 0.5;
  let same = textureLoad(lifeWas, c, 0).w >= 0.0 && textureLoad(lifeNow, c, 0).w >= 0.0 && textureLoad(ageNow, c, 0).w >= textureLoad(ageWas, c, 0).w;
  if (points && !same) { textureStore(dst, c, b); return; }
  textureStore(dst, c, mix(textureLoad(was, c, 0), b, part.x));
}` });
    const entries = [{ binding: 0, visibility: COMPUTE, buffer: { type: 'uniform' } },
      ...names.map((_, i) => ({ binding: i + 1, visibility: COMPUTE, texture: { sampleType: 'unfilterable-float' } })),
      { binding: 7, visibility: COMPUTE, storageTexture: { access: 'write-only', format } }];
    const bgl = device.createBindGroupLayout({ entries });
    return mixers[format] = { bgl, pipe: device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bgl] }), compute: { module, entryPoint: 'main' } }) };
  }

  const clear = { loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] };
  const spaces = new Map(), dropGrid = (g) => { g.tex.forEach(drop); drop(g.depth); drop(g.was); drop(g.mid); };
  let here = ''; // the set of grids that is in place (see enter)

  // How long every pass takes on the video card (api.timing): a time before and after it, read back a moment later.
  const CLOCKS = 256, times = device.features.has('timestamp-query') ? createTimes() : null;
  let clocks = null; // { set, resolve, free: [buffers to read from] }
  function clockOf() {
    if (!times?.on) return null;
    if (!clocks) {
      const size = CLOCKS * 16, resolve = device.createBuffer({ size, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
      const free = Array.from({ length: 4 }, () => device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }));
      const set = device.createQuerySet({ type: 'timestamp', count: CLOCKS * 2 });
      [set, resolve, ...free].forEach((x) => own.add(x));
      clocks = { set, resolve, free };
    }
    const back = clocks.free.pop();
    if (!back) return null; // all of them are still on their way: this picture is not measured
    const names = [];
    return {
      of(name) { if (names.length >= CLOCKS) return null; const k = names.push(name) - 1; return { timestampWrites: { querySet: clocks.set, beginningOfPassWriteIndex: k * 2, endOfPassWriteIndex: k * 2 + 1 } }; },
      close(enc) { if (names.length) { enc.resolveQuerySet(clocks.set, 0, names.length * 2, clocks.resolve, 0); enc.copyBufferToBuffer(clocks.resolve, 0, back, 0, names.length * 16); } },
      read() {
        if (!names.length) { clocks.free.push(back); return; }
        back.mapAsync(GPUMapMode.READ, 0, names.length * 16).then(() => {
          let t; try { t = new BigUint64Array(back.getMappedRange(0, names.length * 16).slice(0)); } catch { return; } // (the device went away in between: a mount that was taken down)
          back.unmap(); clocks.free.push(back);
          const list = names.map((n, k) => [n, Number(t[k * 2 + 1] - t[k * 2]) / 1e6]);
          times.add(list);
          if (api.exact) for (const [n, ms] of list) if (ms >= 0) heavy.set(n, ms); // (an offline render: what the last picture took, see CHUNK)
        }, () => {});
      },
    };
  }

  // A render that is not seen (api.exact) is safe from a video card that stops answering: Windows takes the driver down when
  // one list of work runs longer than about 2 s (a dense room in path tracing did, 21 Dec 2026). So there every pass goes to
  // the card on its own, and the picture, when it took longer than CHUNK the last time, is drawn in bands that go one by one.
  // The same pixels, in more pieces: nothing in the picture changes. Each pass is timed on the card for that.
  const CHUNK = 400, heavy = new Map(); // ms; pass -> ms the last time

  Object.assign(api, {
    // A grid big enough for the whole screen: resizing then allocates nothing.
    ensureGrid(gridW, gridH) { const room = roomFor(api, gridW, gridH, opt.cell, screen); if (room) alloc(...room); }, // (gridplan.js)
    // Every grid as it was before the first step.
    // Every grid made again, empty; but those in "kept" (a Set of names of grids of a size of their own) stay as they are.
    reset(kept = null) { if (api.allocW) alloc(api.allocW, api.allocH, true, true, false, kept); },
    // The state of a simulation, for the sim cache (index.js): a copy of these grids (its memory) on the card, both halves and the
    // step before (was), card to card. restore puts one back into grids of the same size and says whether it could.
    keep(names = Object.keys(grids)) {
      if (api.lost) return null;
      if (N) return null; // (the particles of a page with roles are not grids)
      const e = device.createCommandEncoder(), out = {};
      let bytes = 0;
      for (const name of names) {
        const g = grids[name];
        if (!g) continue;
        const format = texFormat(name);
        const copy = (t) => { const c = texture({ size: [g.w, g.h], format, usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST }); e.copyTextureToTexture({ texture: t }, { texture: c }, [g.w, g.h]); bytes += g.w * g.h * texel(format); return c; };
        out[name] = { tex: g.tex.map(copy), was: g.was ? copy(g.was) : null, cur: g.cur, w: g.w, h: g.h };
      }
      device.queue.submit([e.finish()]);
      return { grids: out, bytes };
    },
    restore(k) {
      if (api.lost) return false;
      if (!k) return false;
      for (const [name, c] of Object.entries(k.grids)) { const g = grids[name]; if (!g || g.w !== c.w || g.h !== c.h || g.tex.length !== c.tex.length) return false; }
      const e = device.createCommandEncoder();
      for (const [name, c] of Object.entries(k.grids)) {
        const g = grids[name];
        c.tex.forEach((t, i) => e.copyTextureToTexture({ texture: t }, { texture: g.tex[i] }, [g.w, g.h]));
        if (c.was) { g.was ||= texture({ size: [g.w, g.h], format: texFormat(name), usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT }); e.copyTextureToTexture({ texture: c.was }, { texture: g.was }, [g.w, g.h]); }
        else if (g.was) { drop(g.was); g.was = null; }
        g.cur = c.cur; g.seen = null;
      }
      device.queue.submit([e.finish()]);
      groups.clear();
      return true;
    },
    forget(k) { for (const c of Object.values(k?.grids || {})) { c.tex.forEach(drop); drop(c.was); } },
    // The sim cache on disk (core/simcache.js): what these grids hold now, read back to the CPU, and put back later. The copy is
    // asked for now, in the order of the work, so the steps after it do not change it. In bands of at most 64 MB.
    // readOut gives { size, grids: { name: { cur, w, h, parts: [Uint8Array of each texture: the halves, then was] } } }.
    sizeOf(names) { let n = 0; for (const name of names) { const g = grids[name]; if (g) n += g.w * g.h * texel(texFormat(name)) * (g.tex.length + (g.was ? 1 : 0)); } return n; },
    readOut(names) {
      if (api.lost) return null;
      const e = device.createCommandEncoder(), jobs = [], out = { size: 0, grids: {} };
      for (const name of names) {
        const g = grids[name];
        if (!g) continue;
        const row = g.w * texel(texFormat(name)), pitch = Math.ceil(row / 256) * 256, rows = Math.max(1, Math.floor((64 << 20) / pitch));
        const entry = out.grids[name] = { cur: g.cur, w: g.w, h: g.h, row, parts: [] };
        for (const t of [...g.tex, ...(g.was ? [g.was] : [])]) {
          const bands = [];
          for (let y = 0; y < g.h; y += rows) {
            const n = Math.min(rows, g.h - y), buf = device.createBuffer({ size: pitch * n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
            e.copyTextureToBuffer({ texture: t, origin: { x: 0, y } }, { buffer: buf, bytesPerRow: pitch }, [g.w, n]);
            bands.push({ buf, n, pitch });
          }
          jobs.push([entry, bands, row]);
          out.size += row * g.h;
        }
        entry.was = !!g.was;
      }
      device.queue.submit([e.finish()]);
      return (async () => {
        for (const [entry, bands, row] of jobs) {
          const all = new Uint8Array(row * entry.h);
          let at = 0;
          for (const { buf, n, pitch } of bands) {
            await buf.mapAsync(GPUMapMode.READ);
            const got = new Uint8Array(buf.getMappedRange());
            for (let r = 0; r < n; r++) all.set(got.subarray(r * pitch, r * pitch + row), (at + r) * row);
            buf.unmap(); buf.destroy(); at += n;
          }
          entry.parts.push(all);
        }
        return out;
      })();
    },
    // Puts back what readOut gave, into grids of the same size. Says whether it could.
    writeIn(k) {
      if (api.lost) return false;
      for (const [name, c] of Object.entries(k.grids)) { const g = grids[name]; if (!g || g.w !== c.w || g.h !== c.h || g.tex.length + (c.was ? 1 : 0) !== c.parts.length) return false; }
      for (const [name, c] of Object.entries(k.grids)) {
        const g = grids[name];
        if (c.was) g.was ||= texture({ size: [g.w, g.h], format: texFormat(name), usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
        else if (g.was) { drop(g.was); g.was = null; }
        const rows = Math.max(1, Math.floor((64 << 20) / c.row));
        [...g.tex, ...(c.was ? [g.was] : [])].forEach((t, i) => { for (let y = 0; y < g.h; y += rows) { const n = Math.min(rows, g.h - y); device.queue.writeTexture({ texture: t, origin: { x: 0, y } }, c.parts[i].subarray(y * c.row, (y + n) * c.row), { bytesPerRow: c.row }, [g.w, n]); } });
        g.cur = c.cur; g.seen = null;
      }
      groups.clear();
      return true;
    },
    uploadMask(maskCanvas, gridW, gridH, which = 'mask', part = null) { // part: [w, h], only that corner of it
      if (which === 'fine') { if (wantsFine) device.queue.copyExternalImageToTexture({ source: maskCanvas }, { texture: fineTex }, part || [maskCanvas.width, maskCanvas.height]); return; }
      const t = layerOf(which, 'text'), f = layerOf(which, 'fine'); // (the 4th Text and on)
      if (f > 0) { if (wantsFineAt(f) && moreFine[f]) device.queue.copyExternalImageToTexture({ source: maskCanvas }, { texture: moreFine[f] }, part || [maskCanvas.width, maskCanvas.height]); return; }
      if (t > 0) { if (moreText[t]) device.queue.copyExternalImageToTexture({ source: maskCanvas }, { texture: moreText[t] }, part || [gridW, gridH]); return; }
      device.queue.copyExternalImageToTexture({ source: maskCanvas }, { texture: which === 'text' ? textTex : maskTex }, part || [gridW, gridH]);
    },
    // A picture of any size, kept as colour times coverage.
    uploadImage(source, w, h) {
      if (api.lost) return;
      drop(imageTex);
      imageTex = picture(w, h);
      device.queue.copyExternalImageToTexture({ source }, { texture: imageTex, premultipliedAlpha: true }, [w, h]);
      groups.clear();
    },
    // The photos of comps that are shown more than once (graph/photos.js): kept by a name, and one of them is in place
    // for the kernels that read "image". null: none. Every instance keeps its bind groups, so those only go when its photo is another.
    keepPicture(name, source, w, h) {
      if (api.lost || photos.has(name)) return;
      const t = picture(w, h);
      device.queue.copyExternalImageToTexture({ source }, { texture: t, premultipliedAlpha: true }, [w, h]);
      photos.set(name, t);
    },
    usePicture(name) {
      noPhoto ||= imageTex; imageTex = photos.get(name) || noPhoto;
      if (inPlace.get(here) !== imageTex) { inPlace.set(here, imageTex); groups.clear(); }
    },
    dropPicture(name) { const t = photos.get(name); if (!t) return; if (imageTex === t) { imageTex = noPhoto; groups.clear(); } drop(t); photos.delete(name); },
    // A picture as large as the image, drawn again now and then (the curves of a Rasterize).
    // box: only this part of it is another than before.
    uploadSheet(name, source, w, h, box = null) {
      if (api.lost) return;
      if (sharedOf.has(sheets[name]) || sheets[name].width !== w || sheets[name].height !== h) { letGo(sheets[name]); sheets[name] = picture(w, h); groups.clear(); box = null; }
      const [x, y, bw, bh] = box || [0, 0, w, h];
      if (bw && bh) device.queue.copyExternalImageToTexture({ source, origin: [x, y] }, { texture: sheets[name], origin: [x, y], premultipliedAlpha: true }, [bw, bh]);
    },
    // A sheet that shows a file which other instances of this comp may show too (core/pics.js): one texture for every
    // sheet with the same key, uploaded once, given back when the last of them lets it go. Writing to it with
    // uploadSheet gives that sheet a texture of its own again.
    shareSheet(name, key, source, w, h) {
      if (api.lost) return;
      let x = shared.get(key);
      if (x && sheets[name] === x.t) return;
      if (!x) {
        const t = picture(w, h);
        device.queue.copyExternalImageToTexture({ source }, { texture: t, premultipliedAlpha: true }, [w, h]);
        shared.set(key, x = { t, n: 0 }); sharedOf.set(t, key);
      }
      x.n++; letGo(sheets[name]); sheets[name] = x.t; groups.clear();
    },
    // The first rows of a grid of a fixed size: 32-bit numbers, or the bits of half floats (a Uint16Array) for a grid of f16.
    writeRows(gridName, rows, data) {
      if (api.lost) return;
      const g = grids[gridName];
      for (const t of g.tex) device.queue.writeTexture({ texture: t }, data, { bytesPerRow: g.w * (data instanceof Uint16Array ? 8 : 16) }, [g.w, rows]);
    },
    // Whole rows of a 32-bit grid, from row y on.
    writeRowsAt(gridName, y, rows, data) {
      if (api.lost) return;
      const g = grids[gridName];
      for (const t of g.tex) device.queue.writeTexture({ texture: t, origin: { x: 0, y } }, data, { bytesPerRow: g.w * 16 }, [g.w, rows]);
    },
    // w cells of one row, from cell (x, y); from: where they start in data, in numbers.
    writeSpan(gridName, x, y, w, data, from) {
      if (api.lost) return;
      const g = grids[gridName];
      for (const t of g.tex) device.queue.writeTexture({ texture: t, origin: { x, y } }, data, { offset: from * 4, bytesPerRow: w * 16 }, [w, 1]);
    },
    // f: { params: Float32Array[], run: [{ pass, repeat, slot, to }], gridW, gridH, activeN, rw, rh }
    // to: another grid of the same kind than the pass names. { clear: grid }: that grid as it was before the first step.
    frame(f) {
      if (api.lost) return;
      const wait = f.hold === undefined ? null : waiting(f.hold, f.rw, f.rh);
      const up = !guest && !wait && !api.exact && f.up ? f.up : null, outW = up ? up.w : f.rw, outH = up ? up.h : f.rh;
      if (!guest && !wait && (canvas.width !== outW || canvas.height !== outH)) { canvas.width = outW; canvas.height = outH; }
      if (up) ups.low = upTex(ups.low, f.rw, f.rh, format);
      const smooth = !guest && !wait && !api.exact && f.smooth ? f.smooth : null;
      if (smooth && !up) sm.low = smTex(sm.low, f.rw, f.rh, format);
      let drewLow = false;
      if (prog.hasSum && (!sum || sumW !== f.rw || sumH !== f.rh)) {
        drop(sum);
        sum = texture({ size: [f.rw, f.rh], format: 'rgba16float',
          usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
        sumW = f.rw; sumH = f.rh; groups.clear();
      }
      if (anyFull) fit(f.rw, f.rh);
      f.params.forEach((U, s) => device.queue.writeBuffer(ubuf, UBYTES * s, U));

      // An extra pass goes to the GPU apart from the rest: a list of commands with a mistake in it is thrown away
      // as a whole, and the steps of the simulation must not go with it.
      if (api.exact && times && !times.on) times.start(true); // (the times of the passes, for the bands below)
      const main = device.createCommandEncoder(), lists = [main], clock = clockOf();
      let enc = main;
      const n = f.activeN;

      if (!warmed) { warmed = true; setTimeout(warm, 0); }
      for (const it of f.run) {
        const extra = passes[it.pass]?.extra;
        if (extra && api.broken.has(it.pass)) continue;
        if (extra) lists.push(enc = device.createCommandEncoder()); else if (api.exact) lists.push(enc = device.createCommandEncoder()); else enc = main;
        if (it.clear) {
          const g = grids[it.clear], first = prog.grids[it.clear].prec !== 'f16' && prog.grids[it.clear].init;
          for (const view of [...g.view, ...(g.was ? [g.was.createView()] : [])]) enc.beginRenderPass({ colorAttachments: [{ view, ...clear, ...(first ? { clearValue: [...first] } : null) }] }).end();
          continue;
        }
        const p = passes[it.pass], to = it.to || p.to, timed = (!extra && clock?.of(it.pass)) || {};
        const off = [(it.slot || 0) * UBYTES];
        if (!p.pipe) begin(p);
        if (!p.pipe) continue; // not there yet (see later)
        if (p.kind === 'cells') {
          const cp = enc.beginComputePass(timed);
          cp.setPipeline(p.pipe);
          const t = grids[to], flip = t.tex.length > 1 && p.reads.includes(to);
          const fixed = prog.grids[to].size || prog.grids[to].full;
          const [cw, ch] = cellsOf(prog.grids[to], f.gridW, f.gridH), wx = Math.ceil((fixed ? t.w : cw) / 8), wy = Math.ceil((fixed ? t.h : ch) / 8);
          for (let k = 0; k < (it.repeat || 1); k++) {
            cp.setBindGroup(0, group(p, to), off);
            cp.dispatchWorkgroups(wx, wy);
            if (flip && !p.keep) t.cur = 1 - t.cur;
            if (!p.keep) for (const g of p.also || []) if (grids[g].tex.length > 1 && p.reads.includes(g)) grids[g].cur = 1 - grids[g].cur;
            for (const g of p.flips || []) if (grids[g].tex.length > 1) grids[g].cur = 1 - grids[g].cur;
          }
          cp.end();
        } else if (p.kind === 'particles') {
          const cp = enc.beginComputePass(timed);
          cp.setPipeline(p.pipe); cp.setBindGroup(0, group(p), off);
          cp.dispatchWorkgroups(Math.ceil(n / 64));
          cp.end();
        } else if (p.kind === 'scatter') {
          const many = Math.max(0, Math.round(it.count || 0)), t = grids[to];
          device.queue.writeBuffer(p.many, 0, new Uint32Array([many, 0, 0, 0]));
          enc.clearBuffer(p.sums);
          const cp = enc.beginComputePass(timed);
          if (many) { cp.setPipeline(p.pipe); cp.setBindGroup(0, group(p), off); cp.setBindGroup(1, p.manyGroup); cp.dispatchWorkgroups(Math.ceil(many / 64)); }
          let all = groups.get(p.name + '=' + t.cur);
          if (!all) groups.set(p.name + '=' + t.cur, all = device.createBindGroup({ layout: p.total.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: p.sums } }, { binding: 1, resource: t.view[t.cur] }] }));
          cp.setPipeline(p.total); cp.setBindGroup(0, all); cp.dispatchWorkgroups(Math.ceil(t.w / 8), Math.ceil(t.h / 8));
          cp.end();
        } else if (p.pipes) { // (the nearest splat of every cell by atomics: see create)
          const g = grids[p.to], spec = prog.grids[p.to], [W, H] = spec.size || spec.full ? [g.w, g.h] : cellsOf(spec, f.gridW, f.gridH);
          if (!p.keys || p.kw !== W || p.kh !== H) {
            if (p.keys) { own.delete(p.keys); p.keys.destroy(); }
            p.keys = device.createBuffer({ size: Math.max(8, W * H * 8), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
            own.add(p.keys); p.kw = W; p.kh = H; p.ones.clear();
          }
          const many = Math.max(0, Math.round(it.count || 0));
          device.queue.writeBuffer(p.uni, 0, new Uint32Array([many, W, H, 0]));
          let one = p.ones.get(g.view[g.cur]);
          if (!one) p.ones.set(g.view[g.cur], one = device.createBindGroup({ layout: p.bgl1, entries: [{ binding: 0, resource: { buffer: p.keys } }, { binding: 1, resource: { buffer: p.uni } }, { binding: 2, resource: g.view[g.cur] }] }));
          enc.clearBuffer(p.keys);
          const cp = enc.beginComputePass(timed);
          if (many) for (const pipe of p.pipes.slice(0, 2)) { cp.setPipeline(pipe); cp.setBindGroup(0, group(p), off); cp.setBindGroup(1, one); cp.dispatchWorkgroups(Math.ceil(many / 64)); }
          cp.setPipeline(p.pipes[2]); cp.setBindGroup(0, group(p), off); cp.setBindGroup(1, one); cp.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(H / 8));
          cp.end();
        } else if (p.kind === 'splat') {
          const toImage = p.to === 'image';
          const view = toImage ? sum.createView() : grids[p.to].view[grids[p.to].cur];
          let deep = null;
          if (p.free && isDeep(p)) {
            const g = grids[p.to];
            g.depth ||= texture({ size: [g.w, g.h], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
            deep = { view: g.depth.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' };
          }
          const many = p.free ? Math.max(0, Math.round(it.count || 0)) : n;
          // (a pass that draws into more grids: all at once, or in the groups the card takes; see create)
          for (const part of [p, ...(p.parts || [])]) {
            const rp = enc.beginRenderPass({ ...timed, colorAttachments: part.outs ? part.outs.map((g) => ({ view: grids[g].view[grids[g].cur], ...clear })) : [{ view, ...clear }], ...(deep ? { depthStencilAttachment: deep } : null) });
            if (!toImage && prog.grids[p.to].size) rp.setViewport(0, 0, grids[p.to].w, grids[p.to].h, 0, 1); // a grid of a size of its own (the slices of a volume)
            else if (!toImage && !prog.grids[p.to].full) rp.setViewport(0, 0, ...cellsOf(prog.grids[p.to], f.gridW, f.gridH), 0, 1);
            rp.setPipeline(part.pipe); rp.setBindGroup(0, group(p), off); if (many) rp.draw(splatCorners(p), many); rp.end();
          }
        } else {
          const target = (wait || (up ? ups.low : smooth ? sm.low : ctx.getCurrentTexture())), bands = api.exact ? Math.min(64, Math.ceil((heavy.get(it.pass) || 0) / (api.chunk || CHUNK))) : 1;
          if (bands <= 1) {
            const rp = enc.beginRenderPass({ ...timed, colorAttachments: [{ view: target.createView(), ...clear }] });
            rp.setPipeline(p.pipe); rp.setBindGroup(0, group(p), off); rp.draw(3); rp.end();
            if (up || smooth) drewLow = true;
          } else {
            // In bands, each its own list of work: the first clears, the others keep what is there. Timed from the start of the
            // first to the end of the last.
            const tw = timed.timestampWrites, h = target.height, step = Math.ceil(h / bands);
            api.banded = (api.banded || 0) + 1; // (how many pictures went in bands: the render says so)
            for (let b = 0; b * step < h; b++) {
              if (b) lists.push(enc = device.createCommandEncoder());
              const last = (b + 1) * step >= h;
              const t2 = tw && (b === 0 || last) ? { timestampWrites: { querySet: tw.querySet, ...(b === 0 ? { beginningOfPassWriteIndex: tw.beginningOfPassWriteIndex } : null), ...(last ? { endOfPassWriteIndex: tw.endOfPassWriteIndex } : null) } } : {};
              const rp = enc.beginRenderPass({ ...t2, colorAttachments: [{ view: target.createView(), ...(b ? { loadOp: 'load', storeOp: 'store' } : clear) }] });
              rp.setScissorRect(0, b * step, target.width, Math.min(step, h - b * step));
              rp.setPipeline(p.pipe); rp.setBindGroup(0, group(p), off); rp.draw(3); rp.end();
            }
          }
        }
      }
      if (drewLow) { // the picture to the size of the canvas
        lists.push(enc = device.createCommandEncoder());
        const screen = ctx.getCurrentTexture();
        let low = up ? ups.low : sm.low;
        if (smooth && !up) smDraw(enc, smooth, low, screen, format, f.rw, f.rh, clock?.of('smooth') || {});
        else if (smooth) { sm.out = smTex(sm.out, f.rw, f.rh, format); smDraw(enc, smooth, low, sm.out, format, f.rw, f.rh, clock?.of('smooth') || {}); low = sm.out; }
        if (!up) { /* on the canvas already */ } else if (up.by === 'fsr') {
          ups.mid = upTex(ups.mid, outW, outH, 'rgba8unorm');
          upDraw(enc, 'easu', low, ups.mid, 'rgba8unorm', f.rw, f.rh, outW, outH, 0, clock?.of('upscale easu') || {});
          upDraw(enc, 'rcas', ups.mid, screen, format, outW, outH, outW, outH, up.sharp, clock?.of('upscale rcas') || {});
        } else upDraw(enc, 'stretch', low, screen, format, f.rw, f.rh, outW, outH, 0, clock?.of('upscale stretch') || {});
      }
      if (api.exact) lists.push(enc = device.createCommandEncoder()); // (the times are read after the last pass)
      clock?.close(api.exact ? enc : main);
      for (const l of lists) device.queue.submit([l.finish()]);
      clock?.read();
    },
    // A picture that was drawn with "hold" goes to the canvas.
    show(i) {
      const t = pictures[i];
      if (api.lost || !t) return;
      if (canvas.width !== t.width || canvas.height !== t.height) { canvas.width = t.width; canvas.height = t.height; }
      const enc = device.createCommandEncoder();
      enc.copyTextureToTexture({ texture: t }, { texture: ctx.getCurrentTexture() }, [t.width, t.height]);
      device.queue.submit([enc.finish()]);
    },
    // Is this pass still being made? One that is built the first time it runs begins now. prepare() waits for it.
    waits(name) { const p = passes[name]; if (!p || p.pipe || api.broken.has(name)) return false; begin(p); return true; },
    async prepare(name) { const p = passes[name]; if (p && !p.pipe && !api.broken.has(name)) await begin(p); },
    timing: (on) => times?.start(on),
    times: () => times?.read() || null, // { pass: ms per picture }, or null: not asked for, not there yet, or not possible
    done: () => device.queue.onSubmittedWorkDone(),
    // When the card has done what was sent so far, without holding up the page (the governor's measure of the work, index.js).
    landed: () => device.queue.onSubmittedWorkDone(),
    memory: () => { let n = 0; for (const b of held.values()) n += b; return n; }, // bytes of the textures this backend holds now
    // Keep what these grids hold now, to mix from after the next step. list: "blends" of a graph.
    remember(list) {
      if (api.lost) return;
      const enc = device.createCommandEncoder();
      for (const { grid } of list) {
        const g = grids[grid];
        g.was ||= texture({ size: [g.w, g.h], format: texFormat(grid), usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
        enc.copyTextureToTexture({ texture: g.tex[g.cur] }, { texture: g.was }, [g.w, g.h]);
      }
      device.queue.submit([enc.finish()]);
    },
    // Until it is called again every pass reads these grids as they were at "part" of the way from
    // what was remembered to now. Nothing (or part 1) puts them back: the state itself is not touched.
    between(list, part) {
      if (api.lost) return;
      for (const g of Object.values(grids)) g.seen = null;
      if (part >= 1 || !list.length) return;
      mixPart ||= [0, 1].map(() => { const b = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); own.add(b); return b; });
      mixPart.forEach((b, points) => device.queue.writeBuffer(b, 0, new Float32Array([part, points, 0, 0])));
      const enc = device.createCommandEncoder(), cp = enc.beginComputePass();
      for (const { grid, life } of list) {
        const g = grids[grid], m = mixer(texFormat(grid)), [age, span] = (life || [grid, grid]).map((n) => grids[n]);
        if (!g.mid) { g.mid = texture({ size: [g.w, g.h], format: texFormat(grid), usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING }); g.midView = g.mid.createView(); }
        const res = [{ buffer: mixPart[life ? 1 : 0] }, ...[g.was, g.tex[g.cur], age.was, age.tex[age.cur], span.was, span.tex[span.cur]].map((t) => t.createView()), g.midView];
        cp.setPipeline(m.pipe);
        cp.setBindGroup(0, device.createBindGroup({ layout: m.bgl, entries: res.map((resource, binding) => ({ binding, resource })) }));
        cp.dispatchWorkgroups(Math.ceil(g.w / 8), Math.ceil(g.h / 8));
      }
      cp.end();
      device.queue.submit([enc.finish()]);
      for (const { grid } of list) grids[grid].seen = grids[grid].midView;
    },
    // The whole state as raw floats, for the determinism check: the particles,
    // or else the named grid.
    async readState(gridName) {
      if (api.lost) return null;
      let size, copy;
      if (N) {
        size = N * 32;
        copy = (enc, rb) => enc.copyBufferToBuffer(parts, 0, rb, 0, size);
      } else {
        const g = grids[gridName], bpp = prog.grids[gridName].prec === 'f16' ? 8 : prog.grids[gridName].prec === 'r32' ? 4 : 16;
        const row = Math.ceil(g.w * bpp / 256) * 256;
        size = row * g.h;
        copy = (enc, rb) => enc.copyTextureToBuffer({ texture: g.tex[g.cur] }, { buffer: rb, bytesPerRow: row }, [g.w, g.h]);
      }
      const rb = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      copy(enc, rb);
      device.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const out = new Uint32Array(rb.getMappedRange().slice(0));
      rb.unmap(); rb.destroy();
      return out;
    },
    // A whole 32-bit grid as floats (or its first rows): { w, h, data } with w * h * 4 numbers.
    async readGrid(gridName, rows = 0, cols = 0) {
      if (api.lost) return null; // (a backend that was let go, while a read or a write was on its way: its textures are gone)
      const g = grids[gridName], h = rows || g.h, w = cols || g.w, half = prog.grids[gridName].prec === 'f16';
      if (half && typeof Float16Array === 'undefined') return null; // an older browser: no way to read halves
      if (prog.grids[gridName].prec === 'r32') { // one number per cell: given as (number, 0, 0, 1), as WebGL2 reads it
        const row1 = Math.ceil(w * 4 / 256) * 256, rb1 = device.createBuffer({ size: row1 * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), enc1 = device.createCommandEncoder();
        enc1.copyTextureToBuffer({ texture: g.tex[g.cur] }, { buffer: rb1, bytesPerRow: row1 }, [w, h]);
        device.queue.submit([enc1.finish()]);
        await rb1.mapAsync(GPUMapMode.READ);
        const one = new Float32Array(rb1.getMappedRange().slice(0)), data = new Float32Array(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { data[(y * w + x) * 4] = one[y * (row1 / 4) + x]; data[(y * w + x) * 4 + 3] = 1; }
        rb1.unmap(); rb1.destroy();
        return { w, h, data };
      }
      const row = Math.ceil(w * (half ? 8 : 16) / 256) * 256;
      const rb = device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      enc.copyTextureToBuffer({ texture: g.tex[g.cur] }, { buffer: rb, bytesPerRow: row }, [w, h]);
      device.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const raw = rb.getMappedRange().slice(0);
      const all = half ? new Float16Array(raw) : new Float32Array(raw), data = new Float32Array(w * h * 4), per = row / (half ? 2 : 4);
      for (let y = 0; y < h; y++) data.set(all.subarray(y * per, y * per + w * 4), y * w * 4);
      rb.unmap(); rb.destroy();
      return { w, h, data };
    },
    // The same without holding up the work that goes on (here reading never does). rows, cols: only the first ones.
    readLater: (gridName, rows, cols) => api.readGrid(gridName, rows, cols),
    // Fill a grid with numbers read from a grid of the same size (readGrid).
    // Says whether it did.
    writeGrid(gridName, w, h, data) {
      if (api.lost) return false;
      const g = grids[gridName];
      if (!g || g.w !== w || g.h !== h || data.length !== w * h * 4) return false;
      const half = prog.grids[gridName].prec === 'f16';
      if (half && typeof Float16Array === 'undefined') return false;
      if (prog.grids[gridName].prec === 'r32') { const one = new Float32Array(w * h); for (let i = 0; i < one.length; i++) one[i] = data[i * 4]; for (const t of g.tex) device.queue.writeTexture({ texture: t }, one, { bytesPerRow: w * 4 }, [w, h]); return true; }
      const bytes = half ? new Float16Array(data) : data;
      for (const t of g.tex) device.queue.writeTexture({ texture: t }, bytes, { bytesPerRow: w * (half ? 8 : 16) }, [w, h]);
      return true;
    },
    // One cell of a 32-bit grid.
    async readCell(gridName, x, y) {
      if (api.lost) return null;
      const g = grids[gridName];
      const rb = device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      enc.copyTextureToBuffer({ texture: g.tex[g.cur], origin: [x, y] }, { buffer: rb }, [1, 1]);
      device.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const out = new Float32Array(rb.getMappedRange().slice(0));
      rb.unmap(); rb.destroy();
      return out;
    },
    // The texture of a grid, for what fills or reads one beside the kernels (depths.js).
    gridTexture: (name) => grids[name].tex[grids[name].cur],
    // ------------------------------------------------------------- instances
    // A comp that is shown more than once is built once: one set of pipelines here, and for every instance a set of
    // grids of its own (instances.js). enter(key) puts the grids of one instance in place, new ones when it has none;
    // everything else then works on those. The backend of the page itself never calls it.
    built: () => Object.values(passes).filter((p) => p.pipe).length, // pipelines that were made: the same for one instance and for twelve
    fresh: () => api.freshMade, // … and how many of them the device had to make: the others were kept from a graph before (pipelineOf)
    enter(key) {
      if (key !== here) {
        spaces.set(here, { grids: { ...grids }, groups: new Map(groups), w: api.allocW, h: api.allocH, sheets: { ...sheets }, ...(api.ownText ? { text: textTex, fine: fineTex, moreText: [...moreText], moreFine: [...moreFine] } : null) });
        for (const k of Object.keys(grids)) delete grids[k];
        groups.clear();
        let s = spaces.get(key); spaces.delete(key); here = key;
        Object.assign(sheets, s?.sheets || blank()); // (drawn curves are of the instance as well)
        if (s && (s.w !== api.allocW || s.h !== api.allocH)) { // the page grew in between: larger grids, with what they held
          Object.assign(grids, s.grids); drop(s.text); drop(s.fine); (s.moreText || []).forEach(drop); (s.moreFine || []).forEach(drop); s = null;
          alloc(api.allocW, api.allocH, false, false);
        }
        if (s) { Object.assign(grids, s.grids); for (const [k, g] of s.groups) groups.set(k, g); }
        // ownText (instances.js sets it): the letters of Text nodes are of the instance as well, so every one can say its own words.
        if (api.ownText) { textTex = s?.text || (api.allocW ? small(api.allocW, api.allocH) : null); fineTex = s?.fine || (api.allocW ? fineOf(api.allocW, api.allocH) : null);
          for (let L = 1; L < layers; L++) { moreText[L] = s?.moreText?.[L] || (api.allocW ? small(api.allocW, api.allocH) : null); moreFine[L] = s?.moreFine?.[L] || (api.allocW ? fineOf(api.allocW, api.allocH, L) : null); } }
      }
      if (api.allocW && Object.keys(prog.grids).some((n) => !grids[n])) alloc(api.allocW, api.allocH, false, false, true);
    },
    // Give the grids of an instance back to the video card: all of them, or the ones that are named.
    free(key, names = null) {
      const drawn = key === here ? sheets : spaces.get(key)?.sheets;
      if (!names && drawn) for (const n of Object.keys(drawn)) if (drawn[n].width > 1 || sharedOf.has(drawn[n])) { letGo(drawn[n]); drawn[n] = picture(1, 1); }
      const set = key === here ? grids : spaces.get(key)?.grids;
      if (!set) return;
      for (const n of names || Object.keys(set)) if (set[n]) { dropGrid(set[n]); delete set[n]; }
      if (key === here) groups.clear(); else spaces.get(key).groups.clear();
    },
    // The grids that are in place as they were before the first step.
    again() { if (api.allocW) alloc(api.allocW, api.allocH, true, false); },
    // A picture another backend on this device made, read here as the sheet of that name; null takes it away.
    lend(name, t) { if ((lent[name] || null) !== (t || null)) { if (t) lent[name] = t; else delete lent[name]; groups.clear(); } },
    destroy: release,
    device, // for what shares it
  });
  return api;
}
