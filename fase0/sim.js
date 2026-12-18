// bbops live — fase 0: WebGPU-simulatie.
//
// Alles in rasterruimte: één cel = `cell` CSS-pixels van het venster.
// - Masker (rgba8): R = hindernis, G = doel. Komt van het rollen-script.
// - Afstandsveld: geodetische afstand tot het doel, om hindernissen heen.
//   Jacobi-relaxatie (Bellman-Ford op een 8-buurraster), elke frame een
//   paar tientallen iteraties, zonder "min met jezelf" zodat het veld ook
//   herstelt als de layout verspringt.
// - Deeltjes volgen de gradiënt van het veld, plus curl-ruis. Vaste tijdstap,
//   geen atomics, toeval via hash(id, generatie): deterministisch.
// - Licht: per deeltje een schaduwstraal door het masker naar de lamp.
// - Weergave: additieve sprites in een rgba16float-doel op lagere resolutie;
//   de browser schaalt het canvas op.

const COMMON = /* wgsl */ `
const INF: f32 = 1e9;
@group(0) @binding(0) var<uniform> P: array<vec4f, 16>;
// P0 (gridW, gridH, cell, dt)
// P1 (frame, numParticles, speed, steer)
// P2 (turb, shiftX, shiftY, time)
// P3 (lampX, lampY, lampRadius, lampOn)     rastercellen
// P4 lampRect (x0, y0, x1, y1)              rastercellen
// P5 (renderW, renderH, pointSize, debugMask)
// P6 (numSources, maxAge, intensity, stride)
// P7 (viewW, viewH, 0, 0)                   CSS-pixels
// P8..P15 bronrechthoeken (x0, y0, x1, y1)  rastercellen

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn rnd(a: u32, b: u32, c: u32) -> f32 {
  return f32(pcg(a ^ pcg(b ^ pcg(c))) >> 8u) / 16777216.0;
}
struct Particle { pos: vec2f, vel: vec2f, age: f32, gen: f32, light: f32, spd: f32 };
fn lifeOf(i: u32, gen: f32) -> f32 { return P[6].y * (0.65 + 0.35 * rnd(i, u32(gen), 9u)); }
`;

const RELAX = COMMON + /* wgsl */ `
@group(0) @binding(1) var mask: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> src: array<f32>;
@group(0) @binding(3) var<storage, read_write> dst: array<f32>;

@compute @workgroup_size(8, 8)
fn relax(@builtin(global_invocation_id) id: vec3u) {
  let W = i32(P[0].x); let H = i32(P[0].y); let S = u32(P[6].w);
  let c = vec2i(id.xy);
  if (c.x >= W || c.y >= H) { return; }
  let i = u32(c.y) * S + u32(c.x);
  let m = textureLoad(mask, c, 0);
  if (m.g > 0.5) { dst[i] = 0.0; return; }
  if (m.r > 0.5) { dst[i] = INF; return; }
  var best = INF;
  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) { continue; }
      let n = c + vec2i(dx, dy);
      if (n.x < 0 || n.y < 0 || n.x >= W || n.y >= H) { continue; }
      let w = select(1.0, 1.41421356, dx != 0 && dy != 0);
      best = min(best, src[u32(n.y) * S + u32(n.x)] + w);
    }
  }
  dst[i] = min(best, INF);
}
`;

const STEP = COMMON + /* wgsl */ `
@group(0) @binding(1) var mask: texture_2d<f32>;
@group(0) @binding(2) var<storage, read> field: array<f32>;
@group(0) @binding(3) var<storage, read_write> parts: array<Particle>;

fn grid() -> vec2i { return vec2i(i32(P[0].x), i32(P[0].y)); }
fn maskAt(c: vec2i) -> vec4f {
  let g = grid();
  if (c.x < 0 || c.y < 0 || c.x >= g.x || c.y >= g.y) { return vec4f(0.0); }
  return textureLoad(mask, c, 0);
}
fn solid(p: vec2f) -> bool { return maskAt(vec2i(floor(p))).r > 0.5; }
fn fieldAt(c: vec2i) -> f32 {
  let g = grid();
  if (c.x < 0 || c.y < 0 || c.x >= g.x || c.y >= g.y) { return INF; }
  return field[u32(c.y) * u32(P[6].w) + u32(c.x)];
}
fn gradAt(c: vec2i) -> vec2f {
  let f0 = fieldAt(c);
  if (f0 >= INF * 0.5) { return vec2f(0.0); }
  var l = fieldAt(c - vec2i(1, 0)); var r = fieldAt(c + vec2i(1, 0));
  var d = fieldAt(c - vec2i(0, 1)); var u = fieldAt(c + vec2i(0, 1));
  if (l >= INF * 0.5) { l = f0; } if (r >= INF * 0.5) { r = f0; }
  if (d >= INF * 0.5) { d = f0; } if (u >= INF * 0.5) { u = f0; }
  return vec2f(r - l, u - d) * 0.5;
}
fn gradSmooth(p: vec2f) -> vec2f {
  let q = p - 0.5; let c = vec2i(floor(q)); let t = fract(q);
  let a = mix(gradAt(c), gradAt(c + vec2i(1, 0)), t.x);
  let b = mix(gradAt(c + vec2i(0, 1)), gradAt(c + vec2i(1, 1)), t.x);
  return mix(a, b, t.y);
}
fn vnoise(p: vec3f) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  var acc = 0.0;
  for (var k = 0u; k < 8u; k++) {
    let o = vec3i(i32(k & 1u), i32((k >> 1u) & 1u), i32(k >> 2u));
    let c = i + o;
    let h = rnd(bitcast<u32>(c.x), bitcast<u32>(c.y), bitcast<u32>(c.z) + 77u);
    let w = select(1.0 - u, u, vec3<bool>(o.x == 1, o.y == 1, o.z == 1));
    acc += h * w.x * w.y * w.z;
  }
  return acc;
}
fn curl(p: vec2f, t: f32) -> vec2f {
  let e = 0.1;
  let nx1 = vnoise(vec3f(p + vec2f(e, 0.0), t)); let nx0 = vnoise(vec3f(p - vec2f(e, 0.0), t));
  let ny1 = vnoise(vec3f(p + vec2f(0.0, e), t)); let ny0 = vnoise(vec3f(p - vec2f(0.0, e), t));
  return vec2f(ny1 - ny0, -(nx1 - nx0)) / (2.0 * e);
}
fn spawn(i: u32, gen: f32) -> Particle {
  var q: Particle;
  let s = u32(gen);
  let ns = u32(P[6].x);
  let r1 = rnd(i, s, 1u); let r2 = rnd(i, s, 2u); let r3 = rnd(i, s, 3u);
  if (ns > 0u) {
    let k = min(u32(r1 * f32(ns)), ns - 1u);
    let R = P[8u + k];
    q.pos = mix(R.xy, R.zw, vec2f(r2, r3));
  } else {
    let g = vec2f(grid());
    q.pos = vec2f(r2 * g.x, select(0.5, g.y - 0.5, r3 > 0.5));
  }
  q.vel = (vec2f(rnd(i, s, 4u), rnd(i, s, 5u)) - 0.5) * 8.0 + vec2f(0.0, 6.0);
  q.age = 0.0; q.gen = gen; q.light = 0.0; q.spd = 0.0;
  return q;
}

@compute @workgroup_size(64)
fn step(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= u32(P[1].y)) { return; }
  var q = parts[i];
  let dt = P[0].w;
  q.pos += P[2].yz;
  q.age += dt;
  if (q.age < 0.0) { parts[i] = q; return; }

  let g = vec2f(grid());
  let out = any(q.pos < vec2f(-8.0)) || any(q.pos > g + 8.0);
  let here = maskAt(vec2i(floor(q.pos)));
  if (q.gen < 0.5 || q.age >= lifeOf(i, q.gen) || out || here.r > 0.5 || here.g > 0.5) {
    q = spawn(i, q.gen + 1.0);
  } else {
    let gr = gradSmooth(q.pos);
    let gl = length(gr);
    var dir = vec2f(0.0);
    if (gl > 1e-4) { dir = -gr / gl; }
    let cn = curl(q.pos * 0.045, P[2].w * 0.12);
    let want = dir * P[1].z + cn * P[2].x;
    q.vel += (want - q.vel) * min(1.0, P[1].w * dt);
    var np = q.pos + q.vel * dt;
    if (solid(np)) {
      let nx = vec2f(np.x, q.pos.y); let ny = vec2f(q.pos.x, np.y);
      if (!solid(nx)) { np = nx; q.vel.y *= -0.3; }
      else if (!solid(ny)) { np = ny; q.vel.x *= -0.3; }
      else { np = q.pos; q.vel *= -0.3; }
    }
    q.pos = np;
  }

  // Licht van de lamp, met zachte schaduw door het masker.
  var light = 0.0;
  if (P[3].w > 0.5) {
    let L = P[3].xy; let rect = P[4];
    let d = L - q.pos; let dist = length(d);
    var trans = 1.0;
    for (var k = 1; k < 24; k++) {
      let s = q.pos + d * (f32(k) / 24.0);
      if (all(s >= rect.xy) && all(s <= rect.zw)) { break; }
      trans *= 1.0 - 0.45 * maskAt(vec2i(floor(s))).r;
    }
    let x = dist / P[3].z;
    light = trans / (1.0 + x * x);
  }
  q.light = light;
  q.spd = length(q.vel);
  parts[i] = q;
}
`;

const DRAW = COMMON + /* wgsl */ `
@group(0) @binding(1) var<storage, read> parts: array<Particle>;
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) col: vec3f };

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO {
  var o: VO;
  let q = parts[ii];
  let life = lifeOf(ii, q.gen);
  let fade = select(0.0, smoothstep(0.0, 0.35, q.age) * (1.0 - smoothstep(life * 0.75, life, q.age)), q.gen > 0.5 && q.age >= 0.0);
  if (fade <= 0.0) { o.pos = vec4f(2.0, 2.0, 0.0, 1.0); return o; }
  let corner = vec2f(f32(vi & 1u), f32(vi >> 1u)) * 2.0 - 1.0;
  let css = q.pos * P[0].z;
  let ndc = vec2f(css.x / P[7].x * 2.0 - 1.0, 1.0 - css.y / P[7].y * 2.0);
  let off = corner * P[5].z / P[5].xy * 2.0;
  o.pos = vec4f(ndc + off, 0.0, 1.0);
  o.uv = corner;
  let sp = clamp(q.spd / max(P[1].z, 1e-3), 0.0, 1.6);
  let base = vec3f(0.07, 0.11, 0.24) + vec3f(0.03, 0.10, 0.22) * sp;
  let warm = vec3f(1.0, 0.58, 0.24);
  o.col = (base + warm * q.light * 2.6) * fade * P[6].z;
  return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let r2 = dot(i.uv, i.uv);
  if (r2 > 1.0) { discard; }
  let f = (1.0 - r2) * (1.0 - r2);
  return vec4f(i.col * f, 1.0);
}
`;

const COMPOSITE = COMMON + /* wgsl */ `
@group(0) @binding(1) var hdr: texture_2d<f32>;
@group(0) @binding(2) var mask: texture_2d<f32>;

@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let c = textureLoad(hdr, vec2i(fc.xy), 0).rgb;
  let uv = fc.xy / P[5].xy;
  let g = uv * P[7].xy / P[0].z;
  let x = length(g - P[3].xy) / (P[3].z * 1.3);
  let bg = vec3f(0.019, 0.022, 0.038) + vec3f(0.55, 0.32, 0.14) * 0.09 * P[3].w / (1.0 + x * x);
  var col = bg + (1.0 - exp(-c * 1.4));
  if (P[5].w > 0.5) {
    let m = textureLoad(mask, vec2i(floor(g)), 0);
    col = mix(col, vec3f(1.0, 0.15, 0.15), m.r * 0.55);
    col = mix(col, vec3f(0.15, 1.0, 0.3), m.g * 0.55);
  }
  return vec4f(col, 1.0);
}
`;

export async function createSim(canvas, opt) {
  if (!navigator.gpu) throw new Error('geen WebGPU in deze browser (of geen veilige context: http via LAN-IP telt niet)');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('geen WebGPU-adapter');
  const device = await adapter.requestDevice();
  const info = adapter.info || {};
  const adapterName = [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'onbekend';
  device.lost.then((e) => console.warn('device lost', e.message));

  const gpuCtx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  gpuCtx.configure({ device, format, alphaMode: 'opaque' });

  const N = opt.particles;
  const cell = opt.cell;
  const DT = 1 / 60;

  // Raster voor de grootste vensterafmeting die we verwachten: verslepen
  // hoeft dan niets opnieuw aan te maken.
  let allocW = 0, allocH = 0, maskTex, fieldA, fieldB;
  const maskCanvas = document.createElement('canvas');
  function alloc(w, h) {
    allocW = w; allocH = h;
    maskCanvas.width = w; maskCanvas.height = h;
    maskTex?.destroy(); fieldA?.destroy(); fieldB?.destroy();
    maskTex = device.createTexture({
      size: [w, h], format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    const mk = () => {
      const b = device.createBuffer({ size: w * h * 4, usage: GPUBufferUsage.STORAGE, mappedAtCreation: true });
      new Float32Array(b.getMappedRange()).fill(1e9); b.unmap(); return b;
    };
    fieldA = mk(); fieldB = mk();
    bindDirty = true;
  }

  // Deeltjes: gespreide start (age < 0 = slapend), generatie 0 = nog nooit geboren.
  const init = new Float32Array(N * 8);
  for (let i = 0; i < N; i++) init[i * 8 + 4] = -((i * 0.6180339887) % 1) * 2.5;
  const parts = device.createBuffer({ size: N * 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(parts, 0, init);

  const SLOTS = 4;
  const ubuf = device.createBuffer({ size: 256 * SLOTS, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const U = new Float32Array(64);

  const mod = (code) => {
    const m = device.createShaderModule({ code });
    m.getCompilationInfo().then((ci) => ci.messages.forEach((x) => console[x.type === 'error' ? 'error' : 'log'](x.lineNum + ': ' + x.message)));
    return m;
  };
  const relaxPipe = device.createComputePipeline({ layout: 'auto', compute: { module: mod(RELAX), entryPoint: 'relax' } });
  const stepPipe = device.createComputePipeline({ layout: 'auto', compute: { module: mod(STEP), entryPoint: 'step' } });
  const drawMod = mod(DRAW);
  const drawPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: drawMod, entryPoint: 'vs' },
    fragment: {
      module: drawMod, entryPoint: 'fs',
      targets: [{ format: 'rgba16float', blend: {
        color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
        alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' } } }],
    },
    primitive: { topology: 'triangle-strip' },
  });
  const compMod = mod(COMPOSITE);
  const compPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: compMod, entryPoint: 'vs' },
    fragment: { module: compMod, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  });

  let hdr = null, hdrW = 0, hdrH = 0;
  let bindDirty = true, bgRelax, bgStep, bgDraw, bgComp;
  const uslot = (s) => ({ buffer: ubuf, offset: 256 * s, size: 256 });
  function rebind() {
    bgRelax = [
      device.createBindGroup({ layout: relaxPipe.getBindGroupLayout(0), entries: [
        { binding: 0, resource: uslot(0) }, { binding: 1, resource: maskTex.createView() },
        { binding: 2, resource: { buffer: fieldA } }, { binding: 3, resource: { buffer: fieldB } }] }),
      device.createBindGroup({ layout: relaxPipe.getBindGroupLayout(0), entries: [
        { binding: 0, resource: uslot(0) }, { binding: 1, resource: maskTex.createView() },
        { binding: 2, resource: { buffer: fieldB } }, { binding: 3, resource: { buffer: fieldA } }] }),
    ];
    bgStep = [];
    for (let s = 0; s < SLOTS; s++) {
      bgStep.push(device.createBindGroup({ layout: stepPipe.getBindGroupLayout(0), entries: [
        { binding: 0, resource: uslot(s) }, { binding: 1, resource: maskTex.createView() },
        { binding: 2, resource: { buffer: fieldA } }, { binding: 3, resource: { buffer: parts } }] }));
    }
    bgDraw = device.createBindGroup({ layout: drawPipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: uslot(0) }, { binding: 1, resource: { buffer: parts } }] });
    bgComp = device.createBindGroup({ layout: compPipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: uslot(0) }, { binding: 1, resource: hdr.createView() },
      { binding: 2, resource: maskTex.createView() }] });
    bindDirty = false;
  }

  let frameNo = 0, acc = 0, last = 0, pendingShift = 0;
  const scene = { gridW: 1, gridH: 1, lamp: null, sources: [], maskDirty: false };
  const state = { debugMask: false, renderW: 0, renderH: 0, stepsLastSecond: 0 };

  return {
    adapterName, N, cell, maskCanvas, state,
    // Het rollen-script vraagt het raster op en tekent het masker zelf.
    ensureGrid(gridW, gridH) {
      if (gridW > allocW || gridH > allocH) {
        alloc(Math.max(gridW, allocW, Math.ceil(screen.width * 1.1 / cell) + 2),
              Math.max(gridH, allocH, Math.ceil(screen.height * 1.1 / cell) + 2));
      }
      scene.gridW = gridW; scene.gridH = gridH;
      return maskCanvas;
    },
    setScene({ lamp, sources }) { scene.lamp = lamp; scene.sources = sources; scene.maskDirty = true; },
    scroll(dyCss) { pendingShift += dyCss; },

    frame(now) {
      const el = last ? Math.min((now - last) / 1000, 0.1) : DT;
      last = now; acc += el;
      let steps = 0;
      while (acc >= DT && steps < SLOTS) { acc -= DT; steps++; }
      if (steps === SLOTS) acc = Math.min(acc, DT);

      const dpr = Math.min(devicePixelRatio || 1, opt.maxDpr);
      const rw = Math.max(1, Math.round(innerWidth * dpr * opt.scale));
      const rh = Math.max(1, Math.round(innerHeight * dpr * opt.scale));
      if (canvas.width !== rw || canvas.height !== rh) { canvas.width = rw; canvas.height = rh; }
      if (!hdr || hdrW !== rw || hdrH !== rh) {
        hdr?.destroy();
        hdr = device.createTexture({ size: [rw, rh], format: 'rgba16float',
          usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
        hdrW = rw; hdrH = rh; bindDirty = true;
      }
      if (bindDirty) rebind();
      state.renderW = rw; state.renderH = rh;

      if (scene.maskDirty) {
        device.queue.copyExternalImageToTexture({ source: maskCanvas }, { texture: maskTex }, [scene.gridW, scene.gridH]);
        scene.maskDirty = false;
      }

      const L = scene.lamp;
      const fill = (s, frameIdx, shiftY) => {
        U.fill(0);
        U.set([scene.gridW, scene.gridH, cell, DT], 0);
        U.set([frameIdx, N, opt.speed / cell, opt.steer], 4);
        U.set([opt.turb / cell, 0, shiftY, frameIdx * DT], 8);
        if (L) { U.set([L.x, L.y, L.r, 1], 12); U.set(L.rect, 16); }
        U.set([rw, rh, opt.pointSize * dpr * opt.scale, state.debugMask ? 1 : 0], 20);
        U.set([Math.min(scene.sources.length, 8), opt.life, opt.intensity, allocW], 24);
        U.set([innerWidth, innerHeight, 0, 0], 28);
        scene.sources.slice(0, 8).forEach((r, k) => U.set(r, 32 + k * 4));
        device.queue.writeBuffer(ubuf, 256 * s, U);
      };
      const shiftCells = -pendingShift / cell;
      for (let s = 0; s < Math.max(steps, 1); s++) fill(s, frameNo + s, s === 0 && steps > 0 ? shiftCells : 0);
      if (steps > 0) pendingShift = 0;

      const enc = device.createCommandEncoder();
      const cp = enc.beginComputePass();
      cp.setPipeline(relaxPipe);
      const wx = Math.ceil(scene.gridW / 8), wy = Math.ceil(scene.gridH / 8);
      const iters = opt.iters & ~1;
      for (let k = 0; k < iters; k++) { cp.setBindGroup(0, bgRelax[k & 1]); cp.dispatchWorkgroups(wx, wy); }
      if (steps > 0) {
        cp.setPipeline(stepPipe);
        for (let s = 0; s < steps; s++) { cp.setBindGroup(0, bgStep[s]); cp.dispatchWorkgroups(Math.ceil(N / 64)); }
      }
      cp.end();

      const rp = enc.beginRenderPass({ colorAttachments: [{ view: hdr.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
      rp.setPipeline(drawPipe); rp.setBindGroup(0, bgDraw); rp.draw(4, N); rp.end();

      const op = enc.beginRenderPass({ colorAttachments: [{ view: gpuCtx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      op.setPipeline(compPipe); op.setBindGroup(0, bgComp); op.draw(3); op.end();

      device.queue.submit([enc.finish()]);
      frameNo += steps;
      return steps;
    },
    get frameNo() { return frameNo; },
    gpuDone: () => device.queue.onSubmittedWorkDone(),
  };
}
