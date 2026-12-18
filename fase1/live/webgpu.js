// bbops live — backend WebGPU.
//
// Alleen invoer en uitvoer: buffers, textures en passes. Alle rekenregels
// komen uit kernels.js. Het veld en de deeltjes staan in storage-buffers en
// worden met compute-passes bijgewerkt.

import { K_COMMON, K_RELAX, K_PRESS, K_STEP, K_DRAW, K_COMP } from './kernels.js';

const HEAD = /* wgsl */ `
@group(0) @binding(0) var<uniform> P: array<vec4f, 16>;
fn fieldIdx(c: vec2i) -> u32 { return u32(c.y) * u32(P[6].w) + u32(c.x); }
`;

const RELAX = HEAD + /* wgsl */ `
@group(0) @binding(1) var maskT: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> src: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> dst: array<vec4f>;
fn maskRaw(c: vec2i) -> vec4f { return textureLoad(maskT, c, 0); }
fn fieldRaw(c: vec2i) -> vec4f { return src[fieldIdx(c)]; }
` + K_COMMON + K_RELAX + /* wgsl */ `
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy);
  if (!inGrid(c)) { return; }
  dst[fieldIdx(c)] = relaxCell(c);
}
`;

const STEP = HEAD + /* wgsl */ `
@group(0) @binding(1) var maskT: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> fieldB: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> parts: array<Particle>;
@group(0) @binding(4) var pressT: texture_2d<f32>;
fn maskRaw(c: vec2i) -> vec4f { return textureLoad(maskT, c, 0); }
fn fieldRaw(c: vec2i) -> vec4f { return fieldB[fieldIdx(c)]; }
fn pressRaw(c: vec2i) -> vec4f { return textureLoad(pressT, c, 0); }
` + K_COMMON + K_STEP + /* wgsl */ `
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= u32(P[1].y)) { return; }
  parts[i] = stepParticle(i, parts[i]);
}
`;

const DENS = HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
` + K_COMMON + K_DRAW + /* wgsl */ `
struct DO { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> DO {
  var o: DO;
  let q = parts[ii];
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let uv = densityUv(q, corner);
  o.uv = corner;
  o.pos = vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
  if (!countsForDensity(q)) { o.pos = vec4f(2.0, 2.0, 0.0, 1.0); }
  return o;
}
@fragment fn fs(i: DO) -> @location(0) vec4f { return vec4f(densityWeight(i.uv), 0.0, 0.0, 1.0); }
`;

const FULL_VS = /* wgsl */ `
@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const PRESS = HEAD + /* wgsl */ `
@group(0) @binding(1) var maskT: texture_2d<f32>;
@group(0) @binding(2) var densT: texture_2d<f32>;
fn maskRaw(c: vec2i) -> vec4f { return textureLoad(maskT, c, 0); }
fn densRaw(c: vec2i) -> f32 { return textureLoad(densT, c, 0).r; }
` + K_COMMON + K_PRESS + FULL_VS + /* wgsl */ `
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  return pressCell(vec2i(fc.xy));
}
`;

const DRAW = HEAD + /* wgsl */ `
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
` + K_COMMON + K_DRAW + /* wgsl */ `
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec3f };
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO {
  var o: VO;
  let q = parts[ii];
  let fade = particleFade(ii, q);
  if (fade <= 0.0) { o.pos = vec4f(2.0, 2.0, 0.0, 1.0); return o; }
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  o.pos = vec4f(particleNdc(q) + spriteOffset(corner), 0.0, 1.0);
  o.uv = corner;
  o.col = particleColor(q, fade);
  return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  return vec4f(i.col * spriteShape(i.uv), 1.0);
}
`;

const COMP = HEAD + /* wgsl */ `
@group(0) @binding(1) var hdrT: texture_2d<f32>;
@group(0) @binding(2) var maskT: texture_2d<f32>;
` + K_COMMON + K_COMP + FULL_VS + /* wgsl */ `
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let c = textureLoad(hdrT, vec2i(fc.xy), 0).rgb;
  let cellPos = vec2i(floor(fc.xy / P[5].xy * P[7].xy / P[0].z));
  var m = vec4f(0.0);
  if (inGrid(cellPos)) { m = textureLoad(maskT, cellPos, 0); }
  return vec4f(compose(c, fc.xy, m), 1.0);
}
`;

const SLOTS = 16; // meeste simulatiestappen in één frame

export async function create(canvas, opt) {
  if (!navigator.gpu) throw new Error('geen WebGPU in deze browser (of geen veilige context)');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('geen WebGPU-adapter');
  const device = await adapter.requestDevice();
  const info = adapter.info || {};
  const adapterName = [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'onbekend';
  const ctx = canvas.getContext('webgpu');
  if (!ctx) throw new Error('geen webgpu-context op het canvas');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });

  const N = opt.particles;
  const api = { name: 'webgpu', adapterName, N, maxSteps: SLOTS, allocW: 0, allocH: 0, lost: false };
  device.lost.then((e) => { api.lost = true; console.warn('WebGPU-device verloren:', e.message); });

  const errors = [];
  const mod = (code, label) => {
    const m = device.createShaderModule({ code, label });
    m.getCompilationInfo().then((ci) => ci.messages.forEach((x) => {
      if (x.type === 'error') { errors.push(`${label}:${x.lineNum} ${x.message}`); console.error(label, x.lineNum, x.message); }
    }));
    return m;
  };
  const compute = (code, label) => device.createComputePipeline({ layout: 'auto', compute: { module: mod(code, label), entryPoint: 'main' } });
  const add = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };
  const render = (code, label, target, topology) => {
    const m = mod(code, label);
    return device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: m, entryPoint: 'vs' },
      fragment: { module: m, entryPoint: 'fs', targets: [target] },
      primitive: { topology },
    });
  };
  device.pushErrorScope('validation');
  const relaxPipe = compute(RELAX, 'relax');
  const stepPipe = compute(STEP, 'step');
  const densPipe = render(DENS, 'dens', { format: 'rgba16float', blend: add }, 'triangle-strip');
  const pressPipe = render(PRESS, 'press', { format: 'rgba16float' }, 'triangle-list');
  const drawPipe = render(DRAW, 'draw', { format: 'rgba16float', blend: add }, 'triangle-strip');
  const compPipe = render(COMP, 'comp', { format }, 'triangle-list');
  const bad = await device.popErrorScope();
  if (bad) throw new Error('WebGPU-kernels: ' + (errors[0] || bad.message));

  // Deeltjes: gespreide start (age < 0 = slapend), generatie 0 = nooit geboren.
  const init = new Float32Array(N * 8);
  for (let i = 0; i < N; i++) init[i * 8 + 4] = -((i * 0.6180339887) % 1) * 2.5;
  const parts = device.createBuffer({ size: N * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
  device.queue.writeBuffer(parts, 0, init);

  const ubuf = device.createBuffer({ size: 256 * SLOTS, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const uslot = (s) => ({ buffer: ubuf, offset: 256 * s, size: 256 });

  let maskTex, densTex, pressTex, fieldA, fieldB, hdr = null, hdrW = 0, hdrH = 0;
  let dirty = true, bgRelax, bgStep, bgDens, bgPress, bgDraw, bgComp;

  function alloc(w, h, nearR) {
    api.allocW = w; api.allocH = h;
    maskTex?.destroy(); densTex?.destroy(); pressTex?.destroy(); fieldA?.destroy(); fieldB?.destroy();
    maskTex = device.createTexture({ size: [w, h], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    densTex = device.createTexture({ size: [w, h], format: 'rgba16float',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
    pressTex = device.createTexture({ size: [w, h], format: 'rgba16float',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT });
    const mk = () => {
      const b = device.createBuffer({ size: w * h * 16, usage: GPUBufferUsage.STORAGE, mappedAtCreation: true });
      const a = new Float32Array(b.getMappedRange());
      for (let i = 0; i < a.length; i += 4) { a[i] = 1e9; a[i + 2] = nearR; }
      b.unmap(); return b;
    };
    fieldA = mk(); fieldB = mk();
    dirty = true;
  }

  function rebind() {
    const bg = (pipe, entries) => device.createBindGroup({ layout: pipe.getBindGroupLayout(0),
      entries: entries.map((resource, binding) => ({ binding, resource })) });
    const mv = maskTex.createView(), dv = densTex.createView();
    bgRelax = [
      bg(relaxPipe, [uslot(0), mv, { buffer: fieldA }, { buffer: fieldB }]),
      bg(relaxPipe, [uslot(0), mv, { buffer: fieldB }, { buffer: fieldA }]),
    ];
    bgStep = [];
    for (let s = 0; s < SLOTS; s++) bgStep.push(bg(stepPipe, [uslot(s), mv, { buffer: fieldA }, { buffer: parts }, pressTex.createView()]));
    bgDens = bg(densPipe, [uslot(0), { buffer: parts }]);
    bgPress = bg(pressPipe, [uslot(0), mv, dv]);
    bgDraw = bg(drawPipe, [uslot(0), { buffer: parts }]);
    bgComp = bg(compPipe, [uslot(0), hdr.createView(), mv]);
    dirty = false;
  }

  Object.assign(api, {
    errors,
    // Raster groot genoeg voor het hele scherm: verslepen maakt dan niets nieuws aan.
    ensureGrid(gridW, gridH, nearR) {
      if (gridW > api.allocW || gridH > api.allocH) {
        alloc(Math.max(gridW, api.allocW, Math.ceil(screen.width * 1.1 / opt.cell) + 2),
              Math.max(gridH, api.allocH, Math.ceil(screen.height * 1.1 / opt.cell) + 2), nearR);
      }
    },
    uploadMask(maskCanvas, gridW, gridH) {
      device.queue.copyExternalImageToTexture({ source: maskCanvas }, { texture: maskTex }, [gridW, gridH]);
    },
    // f: { params: Float32Array(64)[], steps, gridW, gridH, activeN, iters, rw, rh, present }
    frame(f) {
      if (api.lost) return;
      if (canvas.width !== f.rw || canvas.height !== f.rh) { canvas.width = f.rw; canvas.height = f.rh; }
      if (!hdr || hdrW !== f.rw || hdrH !== f.rh) {
        hdr?.destroy();
        hdr = device.createTexture({ size: [f.rw, f.rh], format: 'rgba16float',
          usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
        hdrW = f.rw; hdrH = f.rh; dirty = true;
      }
      if (dirty) rebind();
      f.params.forEach((U, s) => device.queue.writeBuffer(ubuf, 256 * s, U));

      const enc = device.createCommandEncoder();
      const n = f.activeN;

      if (f.steps > 0) {
        const dp = enc.beginRenderPass({ colorAttachments: [{ view: densTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
        dp.setViewport(0, 0, f.gridW, f.gridH, 0, 1);
        dp.setPipeline(densPipe); dp.setBindGroup(0, bgDens); dp.draw(4, n); dp.end();
        const pp = enc.beginRenderPass({ colorAttachments: [{ view: pressTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
        pp.setViewport(0, 0, f.gridW, f.gridH, 0, 1);
        pp.setPipeline(pressPipe); pp.setBindGroup(0, bgPress); pp.draw(3); pp.end();
      }

      const cp = enc.beginComputePass();
      cp.setPipeline(relaxPipe);
      const wx = Math.ceil(f.gridW / 8), wy = Math.ceil(f.gridH / 8);
      const iters = f.iters & ~1; // even: het resultaat eindigt in fieldA
      for (let k = 0; k < iters; k++) { cp.setBindGroup(0, bgRelax[k & 1]); cp.dispatchWorkgroups(wx, wy); }
      if (f.steps > 0) {
        cp.setPipeline(stepPipe);
        for (let s = 0; s < f.steps; s++) { cp.setBindGroup(0, bgStep[s]); cp.dispatchWorkgroups(Math.ceil(n / 64)); }
      }
      cp.end();

      if (f.present) {
        const rp = enc.beginRenderPass({ colorAttachments: [{ view: hdr.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
        rp.setPipeline(drawPipe); rp.setBindGroup(0, bgDraw); rp.draw(4, n); rp.end();
        const op = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
        op.setPipeline(compPipe); op.setBindGroup(0, bgComp); op.draw(3); op.end();
      }
      device.queue.submit([enc.finish()]);
    },
    done: () => device.queue.onSubmittedWorkDone(),
    // Alle deeltjes teruglezen, voor de determinisme-controle.
    async readParticles() {
      const rb = device.createBuffer({ size: N * 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const enc = device.createCommandEncoder();
      enc.copyBufferToBuffer(parts, 0, rb, 0, N * 32);
      device.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const out = new Float32Array(rb.getMappedRange().slice(0));
      rb.unmap(); rb.destroy();
      return out;
    },
  });
  return api;
}
