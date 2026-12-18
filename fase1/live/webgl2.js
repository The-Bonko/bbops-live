// bbops live — backend WebGL2, de terugval voor apparaten zonder WebGPU.
//
// Dezelfde kernels als WebGPU (kernels.js, omgezet met toGLSL), alleen de
// invoer en uitvoer verschillen: WebGL2 heeft geen compute en geen
// storage-buffers. Het veld en de deeltjes staan daarom in float-textures,
// en elke kernel draait als een fragment-shader die naar een texture tekent.
//
//   veld      RGBA32F, twee textures om en om
//   deeltjes  twee RGBA32F-textures per toestand: (pos, vel) en (age, gen, light, vis)
//   dichtheid RGBA16F, deeltjes als kleine vierkantjes opgeteld
//
// Nodig: EXT_color_buffer_float (tekenen naar float-textures).

import { K_COMMON, K_RELAX, K_PRESS, K_STEP, K_DRAW, K_COMP, toGLSL } from './kernels.js';

const PW = 512; // breedte van de deeltjes-textures

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec4 P[16];
float select(float a, float b, bool c) { return c ? b : a; }
vec2 select(vec2 a, vec2 b, bool c) { return c ? b : a; }
vec3 select(vec3 a, vec3 b, bool c) { return c ? b : a; }
`;
const PARTS = `
uniform sampler2D partA;
uniform sampler2D partB;
Particle loadParticle(ivec2 t) {
  vec4 a = texelFetch(partA, t, 0);
  vec4 b = texelFetch(partB, t, 0);
  return Particle(a.xy, a.zw, b.x, b.y, b.z, b.w);
}
ivec2 partTexel(int i) { return ivec2(i % ${PW}, i / ${PW}); }
`;

const VS_FULL = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FS_RELAX = HEAD + `
uniform sampler2D maskT;
uniform sampler2D fieldT;
vec4 maskRaw(ivec2 c) { return texelFetch(maskT, c, 0); }
vec4 fieldRaw(ivec2 c) { return texelFetch(fieldT, c, 0); }
` + toGLSL(K_COMMON + K_RELAX) + `
out vec4 o0;
void main() { o0 = relaxCell(ivec2(gl_FragCoord.xy)); }`;

const FS_PRESS = HEAD + `
uniform sampler2D maskT;
uniform sampler2D densT;
vec4 maskRaw(ivec2 c) { return texelFetch(maskT, c, 0); }
float densRaw(ivec2 c) { return texelFetch(densT, c, 0).r; }
` + toGLSL(K_COMMON + K_PRESS) + `
out vec4 o0;
void main() { o0 = pressCell(ivec2(gl_FragCoord.xy)); }`;

const FS_STEP = HEAD + `
uniform sampler2D maskT;
uniform sampler2D fieldT;
uniform sampler2D pressT;
vec4 maskRaw(ivec2 c) { return texelFetch(maskT, c, 0); }
vec4 fieldRaw(ivec2 c) { return texelFetch(fieldT, c, 0); }
vec4 pressRaw(ivec2 c) { return texelFetch(pressT, c, 0); }
` + toGLSL(K_COMMON) + PARTS + toGLSL(K_STEP) + `
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
void main() {
  ivec2 t = ivec2(gl_FragCoord.xy);
  uint i = uint(t.y * ${PW} + t.x);
  Particle q = loadParticle(t);
  if (i < uint(P[1].y)) { q = stepParticle(i, q); }
  oA = vec4(q.pos, q.vel);
  oB = vec4(q.age, q.gen, q.light, q.vis);
}`;

const VS_DENS = HEAD + toGLSL(K_COMMON) + PARTS + toGLSL(K_DRAW) + `
out vec2 vUv;
void main() {
  Particle q = loadParticle(partTexel(gl_InstanceID));
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vUv = corner;
  gl_Position = vec4(densityUv(q, corner) * 2.0 - 1.0, 0.0, 1.0);
  if (!countsForDensity(q)) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); }
}`;
const FS_DENS = HEAD + toGLSL(K_COMMON + K_DRAW) + `
in vec2 vUv;
out vec4 o0;
void main() { o0 = vec4(densityWeight(vUv), 0.0, 0.0, 1.0); }`;

const VS_DRAW = HEAD + toGLSL(K_COMMON) + PARTS + toGLSL(K_DRAW) + `
out vec2 vUv;
out vec3 vCol;
void main() {
  Particle q = loadParticle(partTexel(gl_InstanceID));
  float fade = particleFade(uint(gl_InstanceID), q);
  vUv = vec2(0.0); vCol = vec3(0.0);
  if (fade <= 0.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  gl_Position = vec4(particleNdc(q) + spriteOffset(corner), 0.0, 1.0);
  vUv = corner;
  vCol = particleColor(q, fade);
}`;
const FS_DRAW = HEAD + toGLSL(K_COMMON + K_DRAW) + `
in vec2 vUv;
in vec3 vCol;
out vec4 o0;
void main() { o0 = vec4(vCol * spriteShape(vUv), 1.0); }`;

const FS_COMP = HEAD + `
uniform sampler2D hdrT;
uniform sampler2D maskT;
` + toGLSL(K_COMMON + K_COMP) + `
out vec4 o0;
void main() {
  vec3 c = texelFetch(hdrT, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 px = vec2(gl_FragCoord.x, P[5].y - gl_FragCoord.y);
  ivec2 cellPos = ivec2(floor(px / P[5].xy * P[7].xy / P[0].z));
  vec4 m = vec4(0.0);
  if (inGrid(cellPos)) { m = texelFetch(maskT, cellPos, 0); }
  o0 = vec4(compose(c, px, m), 1.0);
}`;

export async function create(canvas, opt) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('geen WebGL2');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 zonder float-textures om naar te tekenen');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const adapterName = (dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'onbekend';

  const N = opt.particles;
  const PH = Math.ceil(N / PW);
  const api = { name: 'webgl2', adapterName, N, maxSteps: 16, allocW: 0, allocH: 0, lost: false, errors: [] };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); api.lost = true; console.warn('WebGL-context verloren'); });

  function program(vsSrc, fsSrc, label) {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const msg = `${label}: ${gl.getShaderInfoLog(s)}`;
        api.errors.push(msg);
        throw new Error('WebGL2-shader ' + msg);
      }
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vsSrc)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`WebGL2-programma ${label}: ${gl.getProgramInfoLog(p)}`);
    const loc = (n) => gl.getUniformLocation(p, n);
    return { p, P: loc('P'), maskT: loc('maskT'), fieldT: loc('fieldT'), densT: loc('densT'), pressT: loc('pressT'), hdrT: loc('hdrT'), partA: loc('partA'), partB: loc('partB') };
  }
  const prRelax = program(VS_FULL, FS_RELAX, 'relax');
  const prStep = program(VS_FULL, FS_STEP, 'step');
  const prPress = program(VS_FULL, FS_PRESS, 'press');
  const prDens = program(VS_DENS, FS_DENS, 'dens');
  const prDraw = program(VS_DRAW, FS_DRAW, 'draw');
  const prComp = program(VS_FULL, FS_COMP, 'comp');

  function tex(w, h, internal, format, type, data = null) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  }
  function fbo(...textures) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('WebGL2: framebuffer onvolledig');
    return f;
  }
  const f32 = (w, h, data) => tex(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, data);
  const f16 = (w, h) => tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);

  // Deeltjes: zelfde begintoestand als in WebGPU.
  const initA = new Float32Array(PW * PH * 4), initB = new Float32Array(PW * PH * 4);
  for (let i = 0; i < N; i++) initB[i * 4] = -((i * 0.6180339887) % 1) * 2.5;
  const partsT = [0, 1].map(() => ({ a: f32(PW, PH, initA), b: f32(PW, PH, initB) }));
  const partsF = partsT.map((t) => fbo(t.a, t.b));
  let cur = 0; // partsT[cur] is de geldige toestand

  let maskTex, densTex, densF, pressTex, pressF, fieldT, fieldF, fcur = 0, hdr = null, hdrF = null, hdrW = 0, hdrH = 0;
  function alloc(w, h, nearR) {
    api.allocW = w; api.allocH = h;
    [maskTex, densTex, pressTex, ...(fieldT || [])].forEach((t) => t && gl.deleteTexture(t));
    [densF, pressF, ...(fieldF || [])].forEach((f) => f && gl.deleteFramebuffer(f));
    maskTex = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    densTex = f16(w, h); densF = fbo(densTex);
    pressTex = f16(w, h); pressF = fbo(pressTex);
    const a = new Float32Array(w * h * 4);
    for (let i = 0; i < a.length; i += 4) { a[i] = 1e9; a[i + 2] = nearR; }
    fieldT = [f32(w, h, a), f32(w, h, a)];
    fieldF = fieldT.map((t) => fbo(t));
    fcur = 0;
  }

  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);

  Object.assign(api, {
    ensureGrid(gridW, gridH, nearR) {
      if (gridW > api.allocW || gridH > api.allocH) {
        alloc(Math.max(gridW, api.allocW, Math.ceil(screen.width * 1.1 / opt.cell) + 2),
              Math.max(gridH, api.allocH, Math.ceil(screen.height * 1.1 / opt.cell) + 2), nearR);
      }
    },
    uploadMask(maskCanvas) {
      // Het hele maskercanvas (even groot als de texture); rij 0 = bovenkant.
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
    },
    frame(f) {
      if (api.lost) return;
      if (canvas.width !== f.rw || canvas.height !== f.rh) { canvas.width = f.rw; canvas.height = f.rh; }
      if (!hdr || hdrW !== f.rw || hdrH !== f.rh) {
        if (hdr) { gl.deleteTexture(hdr); gl.deleteFramebuffer(hdrF); }
        hdr = f16(f.rw, f.rh); hdrF = fbo(hdr); hdrW = f.rw; hdrH = f.rh;
      }
      const n = f.activeN;
      gl.bindVertexArray(vao);

      if (f.steps > 0) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, densF);
        gl.viewport(0, 0, f.gridW, f.gridH);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(prDens.p); gl.uniform4fv(prDens.P, f.params[0]);
        bind(0, partsT[cur].a, prDens.partA); bind(1, partsT[cur].b, prDens.partB);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, pressF);
        gl.useProgram(prPress.p); gl.uniform4fv(prPress.P, f.params[0]);
        bind(0, maskTex, prPress.maskT); bind(1, densTex, prPress.densT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);

      gl.useProgram(prRelax.p); gl.uniform4fv(prRelax.P, f.params[0]);
      gl.viewport(0, 0, f.gridW, f.gridH);
      bind(0, maskTex, prRelax.maskT);
      for (let k = 0; k < f.iters; k++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fieldF[1 - fcur]);
        bind(1, fieldT[fcur], prRelax.fieldT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        fcur = 1 - fcur;
      }

      if (f.steps > 0) {
        gl.useProgram(prStep.p);
        gl.viewport(0, 0, PW, PH);
        bind(0, maskTex, prStep.maskT); bind(1, fieldT[fcur], prStep.fieldT); bind(2, pressTex, prStep.pressT);
        for (let s = 0; s < f.steps; s++) {
          gl.uniform4fv(prStep.P, f.params[s]);
          gl.bindFramebuffer(gl.FRAMEBUFFER, partsF[1 - cur]);
          bind(3, partsT[cur].a, prStep.partA); bind(4, partsT[cur].b, prStep.partB);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          cur = 1 - cur;
        }
      }

      if (f.present) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, hdrF);
        gl.viewport(0, 0, f.rw, f.rh);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(prDraw.p); gl.uniform4fv(prDraw.P, f.params[0]);
        bind(0, partsT[cur].a, prDraw.partA); bind(1, partsT[cur].b, prDraw.partB);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, f.rw, f.rh);
        gl.useProgram(prComp.p); gl.uniform4fv(prComp.P, f.params[0]);
        bind(0, hdr, prComp.hdrT); bind(1, maskTex, prComp.maskT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      // Laat geen texture gebonden die straks een tekendoel is.
      for (let u = 0; u < 5; u++) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null); }
    },
    done: () => { gl.finish(); return Promise.resolve(); },
    async readParticles() {
      const out = new Float32Array(N * 8);
      const a = new Float32Array(PW * PH * 4), b = new Float32Array(PW * PH * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, partsF[cur]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.FLOAT, a);
      gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.FLOAT, b);
      for (let i = 0; i < N; i++) { out.set(a.subarray(i * 4, i * 4 + 4), i * 8); out.set(b.subarray(i * 4, i * 4 + 4), i * 8 + 4); }
      return out;
    },
  });
  return api;
}
