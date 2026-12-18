// bbops live — WebGPU backend.
//
// Runs a compiled feature (see compile() in dialect.js). Knows nothing about
// any feature: only grids, particles and the four kinds of pass.
//
//   grids      float textures; a grid that a pass both reads and writes has
//              two, used in turn
//   particles  one storage buffer, updated in place
//   cells and particles passes run as compute, splat and image as render

import { P_COUNT } from './dialect.js';

const UBYTES = P_COUNT * 16;
const SLOTS = 16; // most simulation steps in one frame

const FULL_VS = /* wgsl */ `
@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export async function create(canvas, prog, opt) {
  if (!navigator.gpu) throw new Error('no WebGPU in this browser (or no secure context)');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('no WebGPU adapter');
  const device = await adapter.requestDevice();
  const info = adapter.info || {};
  const adapterName = [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'unknown';
  const ctx = canvas.getContext('webgpu');
  if (!ctx) throw new Error('no webgpu context on the canvas');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'premultiplied' });

  const N = prog.N;
  const api = { name: 'webgpu', adapterName, N, maxSteps: SLOTS, allocW: 0, allocH: 0, lost: false, onLost: null, errors: [] };
  let destroyed = false;
  device.lost.then((e) => {
    api.lost = true;
    if (!destroyed) { console.warn('bbops live: WebGPU device lost:', e.message); api.onLost?.(); }
  });

  const texFormat = (g) => (prog.grids[g].prec === 'f16' ? 'rgba16float' : 'rgba32float');
  const { COMPUTE, VERTEX, FRAGMENT } = GPUShaderStage;
  const add = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } };

  // ------------------------------------------------------------- pipelines
  const passes = {};
  device.pushErrorScope('validation');
  for (const [name, p] of Object.entries(prog.passes)) {
    const vis = p.kind === 'cells' || p.kind === 'particles' ? COMPUTE : p.kind === 'splat' ? VERTEX | FRAGMENT : FRAGMENT;
    const entries = [{ binding: 0, visibility: vis, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: UBYTES } }];
    let decl = `@group(0) @binding(0) var<uniform> P: array<vec4f, ${P_COUNT}>;\n`;
    let b = 1;
    for (const r of p.reads) {
      decl += `@group(0) @binding(${b}) var r_${r}: texture_2d<f32>;\n` +
              `fn ${r}Raw(c: vec2i) -> vec4f { return textureLoad(r_${r}, c, 0); }\n`;
      entries.push({ binding: b++, visibility: vis, texture: { sampleType: 'unfilterable-float' } });
    }
    const body = prog.common + p.code;
    let code, pipe;
    const layoutOf = () => {
      const bgl = device.createBindGroupLayout({ entries });
      return { bgl, layout: device.createPipelineLayout({ bindGroupLayouts: [bgl] }) };
    };
    const module = (text) => {
      const m = device.createShaderModule({ code: text, label: name });
      m.getCompilationInfo().then((ci) => ci.messages.forEach((x) => {
        if (x.type === 'error') { api.errors.push(`${name}:${x.lineNum} ${x.message}`); console.error('bbops live kernel', name, x.lineNum, x.message); }
      }));
      return m;
    };
    let bgl, layout;

    if (p.kind === 'cells') {
      decl += `@group(0) @binding(${b}) var dstT: texture_storage_2d<${texFormat(p.to)}, write>;\n`;
      entries.push({ binding: b, visibility: COMPUTE, storageTexture: { access: 'write-only', format: texFormat(p.to) } });
      code = decl + body + /* wgsl */ `
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = vec2i(id.xy);
  if (!inGrid(c)) { return; }
  textureStore(dstT, c, ${p.fn}(c));
}`;
      ({ bgl, layout } = layoutOf());
      pipe = device.createComputePipeline({ layout, compute: { module: module(code), entryPoint: 'main' } });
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
      ({ bgl, layout } = layoutOf());
      pipe = device.createComputePipeline({ layout, compute: { module: module(code), entryPoint: 'main' } });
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
      ({ bgl, layout } = layoutOf());
      const m = module(code);
      pipe = device.createRenderPipeline({ layout,
        vertex: { module: m, entryPoint: 'vs' },
        fragment: { module: m, entryPoint: 'fs', targets: [{ format: p.to === 'image' ? 'rgba16float' : texFormat(p.to), blend: add }] },
        primitive: { topology: 'triangle-strip' } });
    } else {
      if (prog.hasSum) {
        decl += `@group(0) @binding(${b}) var sumT: texture_2d<f32>;\n`;
        entries.push({ binding: b, visibility: FRAGMENT, texture: { sampleType: 'unfilterable-float' } });
      }
      code = decl + body + FULL_VS + /* wgsl */ `
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let sum = ${prog.hasSum ? 'textureLoad(sumT, vec2i(fc.xy), 0)' : 'vec4f(0.0)'};
  return ${p.fn}(fc.xy, sum);
}`;
      ({ bgl, layout } = layoutOf());
      const m = module(code);
      pipe = device.createRenderPipeline({ layout,
        vertex: { module: m, entryPoint: 'vs' },
        fragment: { module: m, entryPoint: 'fs', targets: [{ format }] },
        primitive: { topology: 'triangle-list' } });
    }
    passes[name] = { ...p, name, pipe, bgl };
  }
  const bad = await device.popErrorScope();
  if (bad) {
    await new Promise((r) => setTimeout(r, 50)); // let the compiler messages arrive
    device.destroy(); destroyed = true;
    throw new Error('WebGPU kernels: ' + (api.errors[0] || bad.message));
  }

  // ------------------------------------------------------------- resources
  // Particles: staggered start (age < 0 = asleep), generation 0 = never born.
  let parts = null;
  if (N) {
    const init = new Float32Array(N * 8);
    for (let i = 0; i < N; i++) init[i * 8 + 4] = -((i * 0.6180339887) % 1) * 2.5;
    parts = device.createBuffer({ size: N * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
    device.queue.writeBuffer(parts, 0, init);
  }
  const ubuf = device.createBuffer({ size: UBYTES * SLOTS, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

  let maskTex = null, sum = null, sumW = 0, sumH = 0;
  const grids = {};   // name -> { tex: [a, b?], view: [..], cur }
  const groups = new Map();

  function alloc(w, h) {
    api.allocW = w; api.allocH = h;
    maskTex?.destroy();
    maskTex = device.createTexture({ size: [w, h], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    for (const [name, g] of Object.entries(prog.grids)) {
      grids[name]?.tex.forEach((t) => t.destroy());
      const tex = [];
      for (let k = 0; k < (g.twin ? 2 : 1); k++) {
        const t = device.createTexture({ size: [w, h], format: texFormat(name),
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT |
                 GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST });
        if (g.init && g.prec !== 'f16') {
          const a = new Float32Array(w * h * 4);
          for (let i = 0; i < a.length; i += 4) a.set(g.init, i);
          device.queue.writeTexture({ texture: t }, a, { bytesPerRow: w * 16 }, [w, h]);
        }
        tex.push(t);
      }
      grids[name] = { tex, view: tex.map((t) => t.createView()), cur: 0 };
    }
    groups.clear();
  }

  // The bind group of a pass, for the textures that are current right now.
  function group(p) {
    let key = p.name;
    for (const r of p.reads) if (r !== 'mask') key += grids[r].cur;
    if (p.kind === 'cells') key += '>' + grids[p.to].cur;
    let g = groups.get(key);
    if (g) return g;
    const res = [{ buffer: ubuf, size: UBYTES }];
    for (const r of p.reads) res.push(r === 'mask' ? maskTex.createView() : grids[r].view[grids[r].cur]);
    if (p.kind === 'cells') { const t = grids[p.to]; res.push(t.view[t.tex.length > 1 && p.reads.includes(p.to) ? 1 - t.cur : t.cur]); }
    else if (p.kind === 'particles' || p.kind === 'splat') res.push({ buffer: parts });
    else if (prog.hasSum) res.push(sum.createView());
    g = device.createBindGroup({ layout: p.bgl, entries: res.map((resource, binding) => ({ binding, resource })) });
    groups.set(key, g);
    return g;
  }

  const clear = { loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] };

  Object.assign(api, {
    // A grid big enough for the whole screen: resizing then allocates nothing.
    ensureGrid(gridW, gridH) {
      if (gridW > api.allocW || gridH > api.allocH) {
        alloc(Math.max(gridW, api.allocW, Math.ceil(screen.width * 1.1 / opt.cell) + 2),
              Math.max(gridH, api.allocH, Math.ceil(screen.height * 1.1 / opt.cell) + 2));
      }
    },
    uploadMask(maskCanvas, gridW, gridH) {
      device.queue.copyExternalImageToTexture({ source: maskCanvas }, { texture: maskTex }, [gridW, gridH]);
    },
    // f: { params: Float32Array[], run: [{ pass, repeat, slot }], gridW, gridH, activeN, rw, rh }
    frame(f) {
      if (api.lost) return;
      if (canvas.width !== f.rw || canvas.height !== f.rh) { canvas.width = f.rw; canvas.height = f.rh; }
      if (prog.hasSum && (!sum || sumW !== f.rw || sumH !== f.rh)) {
        sum?.destroy();
        sum = device.createTexture({ size: [f.rw, f.rh], format: 'rgba16float',
          usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
        sumW = f.rw; sumH = f.rh; groups.clear();
      }
      f.params.forEach((U, s) => device.queue.writeBuffer(ubuf, UBYTES * s, U));

      const enc = device.createCommandEncoder();
      const n = f.activeN;
      const wx = Math.ceil(f.gridW / 8), wy = Math.ceil(f.gridH / 8);
      for (const it of f.run) {
        const p = passes[it.pass];
        const off = [(it.slot || 0) * UBYTES];
        if (p.kind === 'cells') {
          const cp = enc.beginComputePass();
          cp.setPipeline(p.pipe);
          const t = grids[p.to], flip = t.tex.length > 1 && p.reads.includes(p.to);
          for (let k = 0; k < (it.repeat || 1); k++) {
            cp.setBindGroup(0, group(p), off);
            cp.dispatchWorkgroups(wx, wy);
            if (flip) t.cur = 1 - t.cur;
          }
          cp.end();
        } else if (p.kind === 'particles') {
          const cp = enc.beginComputePass();
          cp.setPipeline(p.pipe); cp.setBindGroup(0, group(p), off);
          cp.dispatchWorkgroups(Math.ceil(n / 64));
          cp.end();
        } else if (p.kind === 'splat') {
          const toImage = p.to === 'image';
          const view = toImage ? sum.createView() : grids[p.to].view[grids[p.to].cur];
          const rp = enc.beginRenderPass({ colorAttachments: [{ view, ...clear }] });
          if (!toImage) rp.setViewport(0, 0, f.gridW, f.gridH, 0, 1);
          rp.setPipeline(p.pipe); rp.setBindGroup(0, group(p), off); rp.draw(4, n); rp.end();
        } else {
          const rp = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), ...clear }] });
          rp.setPipeline(p.pipe); rp.setBindGroup(0, group(p), off); rp.draw(3); rp.end();
        }
      }
      device.queue.submit([enc.finish()]);
    },
    done: () => device.queue.onSubmittedWorkDone(),
    // The whole state as raw floats, for the determinism check: the particles,
    // or else the named grid.
    async readState(gridName) {
      let size, copy;
      if (N) {
        size = N * 32;
        copy = (enc, rb) => enc.copyBufferToBuffer(parts, 0, rb, 0, size);
      } else {
        const g = grids[gridName], bpp = prog.grids[gridName].prec === 'f16' ? 8 : 16;
        const row = Math.ceil(api.allocW * bpp / 256) * 256;
        size = row * api.allocH;
        copy = (enc, rb) => enc.copyTextureToBuffer({ texture: g.tex[g.cur] }, { buffer: rb, bytesPerRow: row }, [api.allocW, api.allocH]);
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
    // One cell of a 32-bit grid.
    async readCell(gridName, x, y) {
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
    destroy() { destroyed = true; api.lost = true; device.destroy(); },
  });
  return api;
}
