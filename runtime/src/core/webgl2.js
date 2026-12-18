// bbops live — WebGL2 backend, the fallback for devices without WebGPU.
//
// Runs the same compiled feature as the WebGPU backend, from the same kernel
// text (converted with toGLSL). WebGL2 has no compute and no storage buffers,
// so every grid and the particles live in float textures, and each kernel
// runs as a fragment shader that draws into a texture.
//
//   grids      RGBA32F or RGBA16F; row 0 of a texture is the top of the page
//   particles  two RGBA32F textures per state: (pos, vel) and (age, gen, light, vis)
//
// Needs EXT_color_buffer_float (drawing into float textures).

import { P_COUNT, toGLSL, GLSL_SELECT } from './dialect.js';

const PW = 512; // width of the particle textures

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec4 P[${P_COUNT}];
${GLSL_SELECT}`;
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

export async function create(canvas, prog, opt) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false,
    stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('no WebGL2');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 without float textures to draw into');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const adapterName = (dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'unknown';

  const N = prog.N;
  const PH = Math.max(1, Math.ceil(N / PW));
  const api = { name: 'webgl2', adapterName, N, maxSteps: 16, allocW: 0, allocH: 0, lost: false, onLost: null, errors: [] };
  let destroyed = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); api.lost = true;
    if (!destroyed) { console.warn('bbops live: WebGL context lost'); api.onLost?.(); }
  });

  // -------------------------------------------------------------- programs
  function program(vsSrc, fsSrc, label, reads) {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const msg = `${label}: ${gl.getShaderInfoLog(s)}`;
        api.errors.push(msg);
        throw new Error('WebGL2 kernel ' + msg);
      }
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vsSrc)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`WebGL2 program ${label}: ${gl.getProgramInfoLog(p)}`);
    const loc = (n) => gl.getUniformLocation(p, n);
    return { p, P: loc('P'), partA: loc('partA'), partB: loc('partB'), sumT: loc('sumT'),
      reads: reads.map((r) => loc('r_' + r)) };
  }

  const common = toGLSL(prog.common);
  const passes = {};
  for (const [name, p] of Object.entries(prog.passes)) {
    let decl = HEAD;
    for (const r of p.reads) decl += `uniform sampler2D r_${r};\nvec4 ${r}Raw(ivec2 c) { return texelFetch(r_${r}, c, 0); }\n`;
    const body = toGLSL(p.code);
    let pr;
    if (p.kind === 'cells') {
      pr = program(VS_FULL, decl + common + body + `
out vec4 o0;
void main() { o0 = ${p.fn}(ivec2(gl_FragCoord.xy)); }`, name, p.reads);
    } else if (p.kind === 'particles') {
      pr = program(VS_FULL, decl + common + PARTS + body + `
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
void main() {
  ivec2 t = ivec2(gl_FragCoord.xy);
  uint i = uint(t.y * ${PW} + t.x);
  Particle q = loadParticle(t);
  if (i < uint(P[1].z)) { q = ${p.fn}(i, q); }
  oA = vec4(q.pos, q.vel);
  oB = vec4(q.age, q.gen, q.light, q.vis);
}`, name, p.reads);
    } else if (p.kind === 'splat') {
      const y = p.to === 'image' ? '1.0 - v.y * 2.0' : 'v.y * 2.0 - 1.0';
      pr = program(decl + common + PARTS + body + `
out vec2 vUv;
out vec4 vCol;
void main() {
  Particle q = loadParticle(partTexel(gl_InstanceID));
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec4 v = ${p.vert}(uint(gl_InstanceID), q, corner);
  vUv = corner;
  vCol = ${p.color}(uint(gl_InstanceID), q);
  gl_Position = vec4(v.x * 2.0 - 1.0, ${y}, 0.0, 1.0);
  if (v.z < 0.5) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); }
}`, decl + common + body + `
in vec2 vUv;
in vec4 vCol;
out vec4 o0;
void main() { o0 = ${p.frag}(vUv, vCol); }`, name, p.reads);
    } else {
      pr = program(VS_FULL, decl + (prog.hasSum ? 'uniform sampler2D sumT;\n' : '') + common + body + `
out vec4 o0;
void main() {
  vec4 sum = ${prog.hasSum ? 'texelFetch(sumT, ivec2(gl_FragCoord.xy), 0)' : 'vec4(0.0)'};
  o0 = ${p.fn}(vec2(gl_FragCoord.x, P[2].w - gl_FragCoord.y), sum);
}`, name, p.reads);
    }
    passes[name] = { ...p, name, pr };
  }

  // ------------------------------------------------------------- resources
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
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('WebGL2: framebuffer incomplete');
    return f;
  }
  const f32 = (w, h, data) => tex(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, data);
  const f16 = (w, h) => tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);

  // Particles: the same initial state as in WebGPU.
  let partsT = null, partsF = null, cur = 0; // partsT[cur] is the valid state
  if (N) {
    const initA = new Float32Array(PW * PH * 4), initB = new Float32Array(PW * PH * 4);
    for (let i = 0; i < N; i++) initB[i * 4] = -((i * 0.6180339887) % 1) * 2.5;
    partsT = [0, 1].map(() => ({ a: f32(PW, PH, initA), b: f32(PW, PH, initB) }));
    partsF = partsT.map((t) => fbo(t.a, t.b));
  }

  let maskTex = null, sum = null, sumF = null, sumW = 0, sumH = 0;
  const grids = {}; // name -> { tex: [a, b?], fbo: [..], cur }
  function alloc(w, h) {
    api.allocW = w; api.allocH = h;
    if (maskTex) gl.deleteTexture(maskTex);
    maskTex = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    for (const [name, g] of Object.entries(prog.grids)) {
      grids[name]?.tex.forEach((t) => gl.deleteTexture(t));
      grids[name]?.fbo.forEach((f) => gl.deleteFramebuffer(f));
      let data = null;
      if (g.init && g.prec !== 'f16') { data = new Float32Array(w * h * 4); for (let i = 0; i < data.length; i += 4) data.set(g.init, i); }
      const t = Array.from({ length: g.twin ? 2 : 1 }, () => (g.prec === 'f16' ? f16(w, h) : f32(w, h, data)));
      grids[name] = { tex: t, fbo: t.map((x) => fbo(x)), cur: 0 };
    }
  }

  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  // Use a program and bind what it reads; returns the next free texture unit.
  function use(p, U) {
    gl.useProgram(p.pr.p);
    gl.uniform4fv(p.pr.P, U);
    p.reads.forEach((r, u) => bind(u, r === 'mask' ? maskTex : grids[r].tex[grids[r].cur], p.pr.reads[u]));
    return p.reads.length;
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);

  Object.assign(api, {
    ensureGrid(gridW, gridH) {
      if (gridW > api.allocW || gridH > api.allocH) {
        alloc(Math.max(gridW, api.allocW, Math.ceil(screen.width * 1.1 / opt.cell) + 2),
              Math.max(gridH, api.allocH, Math.ceil(screen.height * 1.1 / opt.cell) + 2));
      }
    },
    uploadMask(maskCanvas) {
      // The whole mask canvas (same size as the texture); row 0 = top.
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
    },
    frame(f) {
      if (api.lost) return;
      if (canvas.width !== f.rw || canvas.height !== f.rh) { canvas.width = f.rw; canvas.height = f.rh; }
      if (prog.hasSum && (!sum || sumW !== f.rw || sumH !== f.rh)) {
        if (sum) { gl.deleteTexture(sum); gl.deleteFramebuffer(sumF); }
        sum = f16(f.rw, f.rh); sumF = fbo(sum); sumW = f.rw; sumH = f.rh;
      }
      const n = f.activeN;
      gl.bindVertexArray(vao);
      gl.disable(gl.BLEND);

      for (const it of f.run) {
        const p = passes[it.pass];
        const U = f.params[it.slot || 0];
        if (p.kind === 'cells') {
          const t = grids[p.to], flip = t.tex.length > 1 && p.reads.includes(p.to);
          gl.viewport(0, 0, f.gridW, f.gridH);
          for (let k = 0; k < (it.repeat || 1); k++) {
            // Unbind first: a texture that was read a moment ago may be the target now.
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            use(p, U);
            gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo[flip ? 1 - t.cur : t.cur]);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (flip) t.cur = 1 - t.cur;
          }
        } else if (p.kind === 'particles') {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          const u = use(p, U);
          bind(u, partsT[cur].a, p.pr.partA); bind(u + 1, partsT[cur].b, p.pr.partB);
          gl.bindFramebuffer(gl.FRAMEBUFFER, partsF[1 - cur]);
          gl.viewport(0, 0, PW, PH);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          cur = 1 - cur;
        } else if (p.kind === 'splat') {
          const toImage = p.to === 'image';
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          const u = use(p, U);
          bind(u, partsT[cur].a, p.pr.partA); bind(u + 1, partsT[cur].b, p.pr.partB);
          gl.bindFramebuffer(gl.FRAMEBUFFER, toImage ? sumF : grids[p.to].fbo[grids[p.to].cur]);
          if (toImage) gl.viewport(0, 0, f.rw, f.rh); else gl.viewport(0, 0, f.gridW, f.gridH);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
          gl.disable(gl.BLEND);
        } else {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          const u = use(p, U);
          if (prog.hasSum) bind(u, sum, p.pr.sumT);
          gl.viewport(0, 0, f.rw, f.rh);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }
      // Leave no texture bound that will be a draw target next.
      for (let u = 0; u < 8; u++) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null); }
    },
    done: () => { gl.finish(); return Promise.resolve(); },
    async readState(gridName) {
      if (N) {
        const out = new Float32Array(N * 8);
        const a = new Float32Array(PW * PH * 4), b = new Float32Array(PW * PH * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, partsF[cur]);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.FLOAT, a);
        gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.FLOAT, b);
        for (let i = 0; i < N; i++) { out.set(a.subarray(i * 4, i * 4 + 4), i * 8); out.set(b.subarray(i * 4, i * 4 + 4), i * 8 + 4); }
        return new Uint32Array(out.buffer);
      }
      const g = grids[gridName];
      const out = new Float32Array(api.allocW * api.allocH * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo[g.cur]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, api.allocW, api.allocH, gl.RGBA, gl.FLOAT, out);
      return new Uint32Array(out.buffer);
    },
    async readCell(gridName, x, y) {
      const g = grids[gridName];
      const out = new Float32Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo[g.cur]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, out);
      return out;
    },
    destroy() { destroyed = true; api.lost = true; gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  });
  return api;
}
