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

import { P_COUNT, SCATTER_MOST, SCATTER_UNIT, toGLSL, mistake, withMore, GLSL_SELECT, cellsOf } from './dialect.js';
import { refits, copiesOf, allocOf, gridSize, roomFor, splatCorners, fullOf } from './gridplan.js';
import { createTimes } from './times.js';
import { SMOOTH } from './smooth.js';
import { UPSCALE_PASSES } from './upscale.js';
import { layerName, layerOf, layersOf } from './letterlayers.js';

// A pass that draws points with a depth buffer: the nearest covers.
const isDeep = (p) => p.blend === 'depth' || p.blend === 'nearest';

const PW = 512; // width of the particle textures

// The numbers of a kernel, P. As plain uniforms where the device has room for so many (a desktop has: 1024 and more),
// else as a uniform block, which every device has room for (16384 bytes, 1024 vec4s) where plain uniforms may stop at
// 224. Not a block everywhere: Chrome on Windows (ANGLE to Direct3D) builds a shader with a block half as slow again
// (the home as a graph: 6.0 s with plain uniforms, 9.6 s with a block). The values are the same to the last bit.
const head = (block) => `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
${block ? `layout(std140) uniform Numbers { vec4 P[${P_COUNT}]; };` : `uniform vec4 P[${P_COUNT}];`}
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

// A driver may build a shader again while it runs and put the new build in its place (NVIDIA does, after a few
// seconds). It may then join a multiply and an add into one step, which rounds in another way: the same kernel
// with the same input gives another last bit from one step to the next, and a run does not repeat. WebGL2 has no
// "precise". But a shader that asks isnan() is built strictly by Chrome on Windows (ANGLE: D3DCOMPILE_IEEE_STRICTNESS),
// and then the driver has to keep every sum as it is written. P[0].x is never NaN, so nothing else changes.
// Elsewhere it is a test that does nothing.
const strict = (src) => (src.includes(' vec4 P[') ? src.replace('void main() {', 'void main() {\n  if (isnan(P[0].x)) { return; }') : src);

// guest: it works beside the backend of the page, on the same canvas and so in the same context, for a comp that is
// shown as a node (instances.js). It never draws on the canvas and never changes its size.
// later: the programs that only the studio uses may come after the picture (see the WebGPU backend).
// gently: the kernels are turned into GLSL and handed to the browser one per picture instead of all at once, so a
// picture that runs meanwhile (the page, in this same context) is not held up by all of them (see the WebGPU backend).
// The next turn of the page, without the 4 ms that a timer set from a timer waits.
const soon = () => new Promise((done) => { const ch = new MessageChannel(); ch.port1.onmessage = () => { ch.port1.close(); done(); }; ch.port2.postMessage(0); });
// One picture of the page painted: the frame after the next (a hidden page has none: then 100 ms at most).
const painted = () => new Promise((done) => { const t = setTimeout(done, 100); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); done(); })); });
const breath = () => new Promise((done) => { const t = setTimeout(done, 50); requestAnimationFrame(() => { clearTimeout(t); done(); }); });
// A turn of the page given back at once (to the studio beside it, to a click), not a picture later: turning many kernels into
// GLSL was one task of 60 ms and more on a slow processor (tools/editorcalm.mjs).
const yieldNow = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((done) => setTimeout(done, 0)));
// rest: the names of passes that nothing needs at the start (the scenes that are not in view, scenes.js): their programs
// are handed to the driver after the others and nobody waits for them; one that is asked for before it is done is
// waited for at that moment.
// stale: a function that says when this backend is no longer wanted while its kernels are built (a newer graph came):
// it stops waiting for them then, lets the context go and throws an error with stale set (index.js, raise).
export async function create(canvas, prog, opt, guest = false, later = false, gently = false, rest = null, stale = null) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false,
    stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) throw new Error('no WebGL2');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 without float textures to draw into');
  // Adding up in 32 bits (a scatter pass). Without it those grids have 16 bits, and the graph says so (index.js).
  const exact = !!gl.getExtension('EXT_float_blend');
  const added = new Set(Object.values(prog.passes).filter((p) => p.kind === 'scatter').map((p) => p.to));
  const halved = (name) => prog.grids[name].prec === 'f16' || (!exact && added.has(name));
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const adapterName = (dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'unknown';

  // (?numbers=block in the address asks for the block where there is room for plain uniforms: for a test)
  const blocked = Math.min(gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS), gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)) < P_COUNT + 16 || (typeof location !== 'undefined' && /[?&]numbers=block\b/.test(location.search));
  const HEAD = head(blocked);
  // A pass that writes more grids (also) as one program with several outputs, where ANGLE draws with Vulkan, Metal or
  // OpenGL (phones, Macs, Linux): one pass and one program instead of one per grid. On Direct3D such a program builds
  // much more slowly (plan/fewer-kernels-23-dec-2026.md), so there every grid keeps a program of its own.
  // (?outs=together or ?outs=apart in the address asks for one of the two: for a test)
  const outsAsked = typeof location !== 'undefined' && location.search.match(/[?&]outs=(together|apart)\b/)?.[1];
  const together = outsAsked ? outsAsked === 'together' : !/Direct3D|D3D1/i.test(adapterName);
  const N = prog.N;
  const PH = Math.max(1, Math.ceil(N / PW));
  const api = { name: 'webgl2', adapterName, together, N, maxSteps: 16, allocW: 0, allocH: 0, lost: false, onLost: null, onReady: null, errors: [], broken: new Set(), buildMs: {}, buildSpan: {}, ctxId: (globalThis.__bbopsCtx = (globalThis.__bbopsCtx || 0) + 1), coarse: added.size > 0 && !exact };
  let destroyed = false;
  // readLater: the readings of this turn (batch), and the buffers they go into, kept for the next ones.
  let batch = null;
  const spareBuffers = [];
  let atlas = null; // (the small pictures of the nodes: atlasBegin)
  function takeBuffer(size) {
    const i = spareBuffers.findIndex((x) => x.size >= size);
    if (i >= 0) return spareBuffers.splice(i, 1)[0];
    const b = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, size, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return { b, size };
  }
  function sendBatch() {
    const x = batch;
    if (!x || x.sent) return;
    x.sent = true; if (batch === x) batch = null;
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    // Asked again at once for the first few milliseconds (a timer that sets another waits at least 4 ms in a browser, and
    // a picture that waits for its letters would wait that long every time), and every 2 ms after that.
    // A fence that does not come within 5 s (a video card that hangs) gives up these readings rather than ask for ever:
    // whoever waits for them (the letters of a picture, a Scenes) goes on without them.
    (async () => {
      const t0 = performance.now();
      let waiting = true;
      while (!api.lost && (waiting = gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED) && performance.now() - t0 < 5000) await (x.calm ? new Promise((r) => setTimeout(r, 8)) : performance.now() - t0 < 12 ? soon() : new Promise((r) => setTimeout(r, 2)));
      if (api.lost || gl.isContextLost()) throw new Error('the context is gone');
      gl.deleteSync(done);
      if (waiting) { gl.deleteBuffer(x.buf.b); throw new Error('the video card did not answer within 5 s'); }
      const all = new Float32Array(x.used / 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, x.buf.b);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, all);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      if (spareBuffers.length < 4) spareBuffers.push(x.buf); else gl.deleteBuffer(x.buf.b);
      // (each its own numbers: some are handed on to a worker, which takes the buffer with them)
      for (const p of x.parts) p.resolve({ w: p.w, h: p.h, data: all.slice(p.at, p.at + p.n) });
    })().catch((e) => { for (const p of x.parts) p.reject(e); });
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); api.lost = true;
    if (!destroyed) { console.warn('bbops live: WebGL context lost'); api.onLost?.(); }
  });

  // -------------------------------------------------------------- programs
  // In two steps: begun gives everything to the browser, which works on them beside the page and side by side; asking
  // how one went (finished) waits for it. whenDone looks now and then without waiting, where the browser can say that.
  const beside = gl.getExtension('KHR_parallel_shader_compile');
  let programs = 0; // how many were built (api.built)
  function begun(vsSrc, fsSrc, label, reads) {
    programs++; api.counts.programs = programs;
    const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, strict(vsSrc)], [gl.FRAGMENT_SHADER, strict(fsSrc)]].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      return [s, src];
    });
    gl.linkProgram(p);
    const b = { p, shaders, label, reads };
    // (how long the driver took over each, for tools/buildtime.mjs: seen from here, so side by side they overlap)
    // (and when it was handed over and was done, for the Perf panel of the studio: buildSpan)
    // (on Date.now: in a headless Chrome under load performance.now() was seen to step back some 100 ms, webgpu.js)
    if (beside) { const at = performance.now(), atNow = Date.now(), log = globalThis.__bbopsBuilds, e = Array.isArray(log) ? { label, at: Date.now(), ctx: api.ctxId } : null; if (e) log.push(e); whenDone(b).then(() => { const done = performance.now(); api.buildMs[label] = Math.round(done - at); api.buildSpan[label] = { at: atNow, done: Date.now() }; if (e) e.done = Date.now(); }, () => {}); }
    return b;
  }
  let making = true; // (until create is done: only then can it be overtaken, see stale)
  const given = () => { if (making && stale?.()) { destroyed = true; /* (let go on purpose: no warning, no recovery) */ gl.getExtension('WEBGL_lose_context')?.loseContext(); throw Object.assign(new Error('a newer graph came while this one was built'), { stale: true }); } };
  async function whenDone(b) {
    while (beside && !gl.isContextLost() && !gl.getProgramParameter(b.p, beside.COMPLETION_STATUS_KHR)) { given(); await new Promise((r) => setTimeout(r, 8)); }
  }
  // (for tools/phone/homes.html: the passes and the changes of target of the last picture, and the ms the questions
  // about programs stood still)
  api.counts = { passes: 0, targets: 0, asked: 0, programs: 0 };
  let countedPasses = 0, countedTargets = 0;
  // (without KHR_parallel_shader_compile the first question waits until the driver is done: that wait is its build)
  function finished(b) { const t = performance.now(); try { return finishedNow(b); } finally { const done = performance.now(); api.counts.asked += done - t; if (!beside && b.label && !api.buildSpan[b.label]) api.buildSpan[b.label] = { at: Date.now() - (done - t), done: Date.now() }; } }
  function finishedNow({ p, shaders, label, reads }) {
    // (how the link went first: every question waits for the browser, and a shader that did not build never links, so
    // the shaders are only asked when the link failed)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) for (const [s, src] of shaders) {
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s) || '', msg = `${label}: ${log}`;
        api.errors.push(msg);
        const wrong = [...log.matchAll(/ERROR: \d+:(\d+): (.*)/g)].map(([, line, text]) => mistake(src, +line, text));
        throw Object.assign(new Error('WebGL2 kernel ' + msg), { wrong });
      }
    }
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`WebGL2 program ${label}: ${gl.getProgramInfoLog(p)}`);
    const loc = (n) => gl.getUniformLocation(p, n);
    // (the numbers of a kernel are a block, bound at place 0; the small programs of the backend itself have a plain P)
    const block = gl.getUniformBlockIndex(p, 'Numbers');
    if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
    return { p, P: loc('P'), partA: loc('partA'), partB: loc('partB'), sumT: loc('sumT'),
      reads: reads.map((r) => loc('r_' + r)), wants: wantsOf(shaders), given: null, givenAt: -1 };
  }
  const program = (...a) => finished(begun(...a));
  // How many vec4s of P a program reads: up to the highest P[n] in its text (all of them where one is indexed by a
  // number worked out while it runs). Only those are handed over at a draw: a kernel reads a few of the 512, and every
  // vec4 handed over goes through the browser to the driver at every draw (smoke on Desktop: 15 to 25% less time on the
  // processor per step, plan/smoke-on-webgl2-29-dec-2026.md). The values a kernel reads are the same.
  function wantsOf(shaders) {
    let most = 0;
    for (const [, src] of shaders) {
      const text = src.replace(/uniform vec4 P\[\d+\];|vec4 P\[\d+\];/g, '');
      if (/\bP\[(?!\d+\])/.test(text)) return P_COUNT;
      for (const m of text.matchAll(/\bP\[(\d+)\]/g)) most = Math.max(most, +m[1] + 1);
    }
    return Math.min(P_COUNT, most);
  }

  const common = toGLSL(prog.common);
  const passes = {};
  // A kernel of the studio (extra: the small pictures, the probe, the watch) that does not build is left out: it must
  // never stop the picture. broken holds the names of those.
  const leaveOut = (name, why) => { api.broken.add(name); console.warn(`bbops live: left out "${name}", which only the studio uses: ${why}`); return null; };
  const resting = (name) => !!rest && rest.has(name.split('/')[0]) && !prog.passes[name.split('/')[0]].extra;
  // Without KHR_parallel_shader_compile (a Samsung Xclipse, 27 Dec 2026) asking how a program went waits until the
  // browser has built it, and the page stands still meanwhile: 250 to 630 ms at a time on the S24. So the programs are
  // asked AHEAD programs behind the one that is handed over, while the browser builds those, and when this turn of the
  // page has stood still for SPREAD ms a picture of the page comes first. The browser goes on building meanwhile, so
  // the first picture does not come later. (?spread=on or off in the address asks for it: for a test)
  const spreadAsked = typeof location !== 'undefined' && location.search.match(/[?&]spread=(on|off)\b/)?.[1];
  const spread = spreadAsked ? spreadAsked === 'on' : !beside && !later && !guest;
  const AHEAD = 6, SPREAD = 40;
  // Without KHR_parallel_shader_compile the first question of how a program went waits, with the whole page, until the
  // driver is done with it: seconds for a large kernel. Before that first question the page gets one picture of its own,
  // so what it shows meanwhile (a poster, the text of the page) is on the screen instead of a blank page (plan/first-picture).
  let shown = false;
  // A poster that is still on its way is waited for (at most 600 ms): once the driver holds the page, it cannot load.
  const firstPainted = async () => {
    shown = true;
    if (typeof requestAnimationFrame !== 'function') return;
    const p = canvas.ownerDocument?.querySelector?.('img.bbops-live-poster');
    if (p && !(p.complete && p.naturalWidth)) await new Promise((done) => { const t = setTimeout(done, 600); const end = () => { clearTimeout(t); done(); }; p.addEventListener('load', end, { once: true }); p.addEventListener('error', end, { once: true }); });
    await painted(); turnAt = performance.now();
  };
  let turnAt = performance.now();
  const handed = [];
  api.waited = 0; // (how often a picture of the page came first)
  async function keepUp(all = false) {
    for (const q of Object.values(passes)) if (q.begun && !q.handed && !resting(q.name)) { q.handed = true; handed.push(q); }
    while (handed.length > (all ? 0 : AHEAD)) {
      const q = handed.shift();
      if (!q.begun) continue;
      if (!shown) await firstPainted();
      settle(q);
      if (performance.now() - turnAt > SPREAD) { await breath(); api.waited++; turnAt = performance.now(); }
    }
  }
  // The passes the first picture needs go to the driver first, then the studio's own (extra), then the resting ones: a
  // browser without KHR_parallel_shader_compile works them off in that order. (The order of a sort is stable.)
  const order = (name) => (resting(name) ? 2 : prog.passes[name].extra ? 1 : 0);
  // In the studio (later) the studio's own kernels (the small pictures of the nodes, the watch of a wire) go to the driver
  // only once the passes of the picture are built, the resting ones too: else they share its threads with the work
  // light and the Shade behind it (plan/model-webgl2-build-30-dec-2026.md). Until then such a pass holds what it would build.
  let released = !later;
  // In the studio the passes that rest at the start (the full Shade behind its viewport twin, the real light behind a Work
  // Light: worklight.js workRest) go to the driver only once the passes of the first picture are built: handed over
  // with them, they shared the threads of the Direct3D compiler, and the first picture of rock waited for all of it
  // (24 s in place of 17; plan/viewport-1-jan-2027.md). One that is asked for before then is built at that moment.
  const hand = (vs, fs, label, reads) => (later && rest && resting(label) ? { held: [vs, fs, label, reads], rest: true } : released || !prog.passes[label.split('/')[0]]?.extra ? begun(vs, fs, label, reads) : { held: [vs, fs, label, reads] });
  for (const [name, p] of Object.entries(prog.passes).sort((a, b) => order(a[0]) - order(b[0]))) {
    if (gently && programs) await breath();
    if (spread) { await keepUp(); if (performance.now() - turnAt > SPREAD) { await breath(); api.waited++; turnAt = performance.now(); } }
    else if (!later && performance.now() - turnAt > 30) { await yieldNow(); turnAt = performance.now(); }
    let decl = HEAD;
    for (const r of p.reads) decl += `uniform sampler2D r_${r};\nvec4 ${r}Raw(ivec2 c) { return texelFetch(r_${r}, c, 0); }\n`;
    const body = toGLSL(p.code);
    let pr;
    if (p.kind === 'cells' && p.lazy && p.extra) { // (one that fills a model is there from the start: its grid is read at once)
      // Only asked for now and then (the probe of a wire): built the first time it runs.
      passes[name] = { ...p, name, pr: null, make: () => begun(VS_FULL, decl + common + body + `
out vec4 o0;
void main() { o0 = ${p.fn}(ivec2(gl_FragCoord.xy)); }`, name, p.reads) };
      continue;
    } else if (p.kind === 'cells' && p.also && together) {
      pr = hand(VS_FULL, decl + p.also.map((_, j) => `vec4 more${j + 1};\n`).join('') + common + body + `
${[p.to, ...p.also].map((_, k) => `layout(location = ${k}) out vec4 o${k};`).join('\n')}
void main() { o0 = ${p.fn}(ivec2(gl_FragCoord.xy));${p.also.map((_, j) => ` o${j + 1} = more${j + 1};`).join('')} }`, name, p.reads);
      passes[name] = { ...p, name, pr: null, begun: pr, outs: [p.to, ...p.also] };
      continue;
    } else if (p.kind === 'cells' && p.also) {
      // A pass that writes more grids (also) draws each of them with a program of its own: the same text, of which one
      // output is kept. ANGLE builds one program with several outputs much more slowly than these, which build side by
      // side, and their numbers are the ones of a pass per grid to the last bit.
      p.split = [p.to, ...p.also].map((g, k) => {
        const part = `${name}/${k}`;
        passes[part] = { ...p, name: part, to: g, also: undefined, split: undefined, pr: null, begun: hand(VS_FULL, decl + p.also.map((_, j) => `vec4 more${j + 1};\n`).join('') + common + body + `
out vec4 o0;
void main() { ${k ? `${p.fn}(ivec2(gl_FragCoord.xy)); o0 = more${k};` : `o0 = ${p.fn}(ivec2(gl_FragCoord.xy));`} }`, part, p.reads) };
        return part;
      });
      passes[name] = { ...p, name, pr: null };
      continue;
    } else if (p.kind === 'cells') {
      pr = hand(VS_FULL, decl + common + body + `
out vec4 o0;
void main() { o0 = ${p.fn}(ivec2(gl_FragCoord.xy)); }`, name, p.reads);
    } else if (p.kind === 'particles') {
      pr = hand(VS_FULL, decl + common + PARTS + body + `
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
    } else if (p.kind === 'scatter') {
      // Every addition is a dot of one cell, and the video card adds them up in the order they are drawn. Rounded as in WebGPU.
      const [w, h] = prog.grids[p.to].size;
      pr = hand(decl + common + body + `
out vec4 vAdd;
void main() {
  Splat s = ${p.fn}(${p.point}(uint(gl_VertexID / ${p.per})), uint(gl_VertexID % ${p.per}));
  vAdd = round(clamp(s.col, -${SCATTER_MOST}.0, ${SCATTER_MOST}.0) * ${SCATTER_UNIT}.0) / ${SCATTER_UNIT}.0;
  gl_PointSize = 1.0;
  gl_Position = vec4((floor(s.pos.xy) + 0.5) / vec2(${w}.0, ${h}.0) * 2.0 - 1.0, 0.0, 1.0);
  if (s.pos.z < 0.5) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); }
}`, HEAD + `
in vec4 vAdd;
out vec4 o0;
void main() { o0 = vAdd; }`, name, p.reads);
    } else if (p.kind === 'splat' && p.free) {
      // Points without a pool: the kernel works each one out from its row number.
      // also: more grids the same pass draws into (a Render Mesh): its fragment sets more1, more2, … for them. One
      // program that writes them all where the card takes that many at once (MAX_DRAW_BUFFERS), else in groups, each a
      // program with the same text and the outputs of its group, drawn one after the other. (?outs=apart: one each)
      const shared = p.more ? withMore(common, p.more) : common, outs = [p.to, ...(p.also || [])], fours = Array.from({ length: p.vary || 0 }, (_, k) => k + 1);
      const mores = (p.also || []).map((_, k) => `vec4 more${k + 1};\n`).join('') + fours.map((v) => `vec4 vary${v};\n`).join('');
      // (the fours of a corner beside "more" are globals the kernel sets, vary1, vary2, …, not fields of its Splat: with
      // them in the struct Direct3D built a program that read the wrong numbers, plan/viewport-1-jan-2027.md, J)
      // (group: the outputs a program writes; it carries only the fours those are made of, "needs", so a program for
      // some of the grids works out what those need and no more)
      const carried = (group) => (p.needs && group.length < outs.length ? fours.filter((v) => group.some((g) => p.needs[g]?.includes(v))) : fours);
      const vsOf = (group) => decl + mores + shared + body + `
out vec2 vUv;
out vec4 vCol;
out float vFw;${p.more ? `\nout vec${p.more === 4 ? 4 : 2} vMore;` : ''}${carried(group).map((v) => `\nout vec4 vV${v};`).join('')}
${p.cols ? `vec2 patchCorner(int vi) { // rows of squares in one strip (as in webgpu.js)
  int k = clamp(vi % ${p.cols[0] * 2 + 4} - 1, 0, ${p.cols[0] * 2 + 1});
  return vec2(float(k >> 1) / ${p.cols[0]}.0, (float(vi / ${p.cols[0] * 2 + 4}) + float(k & 1)) / ${p.cols[1]}.0);
}
` : ''}void main() {
  vec2 corner = ${p.tri ? 'vec2(float(gl_VertexID), 0.0)' : `${p.cols ? 'patchCorner(gl_VertexID)' : 'vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1))'} * 2.0 - 1.0`};
  Splat s = ${p.fn}(uint(gl_InstanceID), corner);
  vUv = corner;
  vCol = s.col;
  vFw = s.fw;${p.more ? '\n  vMore = s.more;' : ''}${carried(group).map((v) => `\n  vV${v} = vary${v};`).join('')}${p.tri ? `
  gl_Position = vec4(s.pos.x, -s.pos.y, 2.0 * s.pos.z - s.pos.w, s.pos.w); // a triangle, as in webgpu.js (rows of a grid go upwards here, depth from -1)` : `
  gl_Position = vec4(s.pos.x * 2.0 - 1.0, s.pos.y * 2.0 - 1.0, ${p.blend === 'depth' || (p.blend === 'nearest' && !p.z) ? 'clamp(s.pos.w, 0.0, 1.0) * 2.0 - 1.0' : '0.0'}, 1.0);
  if (s.pos.z < 0.5) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); }`}
}`;
      const fsOf = (group) => { const has = carried(group), args = `vUv, vCol, vFw${p.more ? ', vMore' : ''}${fours.map((v) => (has.includes(v) ? `, vV${v}` : ', vec4(0.0)')).join('')}`; return decl + mores + shared + body + `
in vec2 vUv;
in vec4 vCol;
in float vFw;${p.more ? `\nin vec${p.more === 4 ? 4 : 2} vMore;` : ''}${has.map((v) => `\nin vec4 vV${v};`).join('')}
${outs.length > 1 ? group.map((g, k) => `layout(location = ${k}) out vec4 o${k};`).join('\n') + `
void main() { vec4 c = ${p.frag}(${args});${isDeep(p) ? ' if (c.a < 0.0) { discard; }' : ''}${group.map((g, k) => ` o${k} = ${g ? `more${g}` : 'c'};`).join('')} }` : `out vec4 o0;
void main() { o0 = ${p.frag}(${args});${isDeep(p) ? ' if (o0.a < 0.0) { discard; }' : ''}${p.z ? ` gl_FragDepth = clamp(${p.z}(${args}), 0.0, 1.0);` : ''} }`}`; };
      if (outs.length > 1) {
        const most = outsAsked === 'apart' ? 1 : Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS), gl.getParameter(gl.MAX_COLOR_ATTACHMENTS)), groups = [];
        outs.forEach((_, k) => { if (k % most === 0) groups.push([]); groups[groups.length - 1].push(k); });
        if (groups.length > 1) {
          p.split = groups.map((group, k) => {
            const part = `${name}/${k}`;
            passes[part] = { ...p, name: part, also: undefined, split: undefined, outs: group.map((g) => outs[g]), pr: null, begun: hand(vsOf(group), fsOf(group), part, p.reads) };
            return part;
          });
          passes[name] = { ...p, name, pr: null };
          continue;
        }
        passes[name] = { ...p, name, pr: null, begun: hand(vsOf(groups[0]), fsOf(groups[0]), name, p.reads), outs };
        continue;
      }
      pr = hand(vsOf([0]), fsOf([0]), name, p.reads);
    } else if (p.kind === 'splat') {
      const y = p.to === 'image' ? '1.0 - v.y * 2.0' : 'v.y * 2.0 - 1.0';
      pr = hand(decl + common + PARTS + body + `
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
      pr = hand(VS_FULL, decl + (prog.hasSum ? 'uniform sampler2D sumT;\n' : '') + common + body + `
out vec4 o0;
void main() {
  vec4 sum = ${prog.hasSum ? 'texelFetch(sumT, ivec2(gl_FragCoord.xy), 0)' : 'vec4(0.0)'};
  o0 = ${p.fn}(vec2(gl_FragCoord.x, P[2].w - gl_FragCoord.y), sum);
}`, name, p.reads);
    }
    passes[name] = { ...p, name, pr: null, begun: pr };
  }
  function settle(p) {
    try { p.pr = finished(p.begun); } catch (e) { if (!p.extra || gl.isContextLost()) throw e; leaveOut(p.name, e.message); }
    p.begun = null;
  }
  // A pass that is built the first time it runs (make), or one that is still on its way (later).
  // In the studio (later) it is made beside the picture; else at once, as a page or a test that reads it right after the step needs it.
  const begin = (p) => { if (p.begun?.held) { if (!released && !p.begun.rest) return; p.begun = begun(...p.begun.held); } return beginNow(p); };
  const beginNow = (p) => (p.busy ||= !later && p.make ? (p.begun = p.make(), settle(p), Promise.resolve()) : (async () => {
    p.begun ||= p.make();
    await whenDone(p.begun);
    if (api.lost || gl.isContextLost()) return;
    settle(p); api.onReady?.();
  })().catch((e) => { if (!api.lost && !e.stale) leaveOut(p.name, e.message); }));
  if (spread) await keepUp(true);
  if (!shown && !beside && !guest && programs) await firstPainted();
  for (const p of Object.values(passes)) if (p.begun) {
    if (later && p.extra) begin(p);
    else if (resting(p.name)) { p.rests = true; if (!p.begun.held) whenDone(p.begun).then(() => { if (p.begun && !api.lost && !gl.isContextLost()) { try { settle(p); } catch { p.failed = true; /* it says so when it is asked for */ } api.onReady?.(); } }, () => {}); }
    else { await whenDone(p.begun); settle(p); }
  }
  // (the resting ones held back above: after the first picture has had its turn)
  if (Object.values(passes).some((p) => p.begun?.rest)) (async () => {
    await painted();
    for (const p of Object.values(passes)) if (p.begun?.rest && !api.lost && !gl.isContextLost()) {
      p.begun = begun(...p.begun.held);
      whenDone(p.begun).then(() => { if (p.begun && !api.lost && !gl.isContextLost()) { try { settle(p); } catch { p.failed = true; /* it says so when it is asked for */ } api.onReady?.(); } }, () => {});
    }
  })();
  // (the studio's own kernels once the picture's are there, resting ones included)
  if (!released) (async () => {
    while (!api.lost && !gl.isContextLost() && Object.values(passes).some((p) => p.rests && p.begun && !p.failed)) await new Promise((r) => setTimeout(r, 50));
    released = true;
    if (!api.lost && !gl.isContextLost()) for (const p of Object.values(passes)) if (p.begun?.held) begin(p);
  })();

  // (how many passes that rest at the start are still being built: the work light waits for them, index.js)
  api.resting = () => { let n = 0; for (const p of Object.values(passes)) if (p.rests && p.begun && !p.failed) n++; return n; };

  // ------------------------------------------------------------- resources
  // What every texture takes on the card, in bytes, so a test can see memory come and go (memory() below).
  const held = new Map(), kill = gl.deleteTexture.bind(gl);
  gl.deleteTexture = (t) => { held.delete(t); dropMulti(t); kill(t); };
  function tex(w, h, internal, format, type, data = null) {
    const t = gl.createTexture();
    held.set(t, w * h * (type === gl.FLOAT ? (format === gl.RED ? 4 : 16) : type === gl.HALF_FLOAT ? 8 : 4));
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
  // The framebuffer of a pass that writes several grids at once, by the textures it draws into (made the first time).
  const multi = new Map();
  function together4(texs) {
    const list = multi.get(texs[0]) || [];
    let x = list.find((y) => y.texs.every((t, k) => t === texs[k]));
    if (!x) { x = { texs, f: fbo(...texs) }; list.push(x); multi.set(texs[0], list); }
    return x.f;
  }
  function dropMulti(t) { // (a texture that goes takes the framebuffers it was in along)
    if (!multi.size) return;
    for (const [k, list] of multi) for (let i = list.length - 1; i >= 0; i--) if (list[i].texs.includes(t)) { gl.deleteFramebuffer(list[i].f); list.splice(i, 1); if (!list.length) multi.delete(k); }
  }
  const f32 = (w, h, data) => tex(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, data);
  const f16 = (w, h) => tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
  // (prec "r32": one 32-bit number per cell, for a grid that is read and written many times a step and holds one number)
  const r32 = (w, h) => tex(w, h, gl.R32F, gl.RED, gl.FLOAT);
  const single = (name) => prog.grids[name].prec === 'r32';

  // Particles: the same initial state as in WebGPU.
  let partsT = null, partsF = null, cur = 0; // partsT[cur] is the valid state
  if (N) {
    const initA = new Float32Array(PW * PH * 4), initB = new Float32Array(PW * PH * 4);
    for (let i = 0; i < N; i++) initB[i * 4] = -((i * 0.6180339887) % 1) * 2.5;
    partsT = [0, 1].map(() => ({ a: f32(PW, PH, initA), b: f32(PW, PH, initB) }));
    partsF = partsT.map((t) => fbo(t.a, t.b));
  }

  let imageTex = tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // the picture of an Image node
  const photos = new Map(); let noPhoto = null; // (keepPicture)
  const blank = () => Object.fromEntries(prog.sheets.map((n) => [n, { t: tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)), w: 1, h: 1 }]));
  const sheets = blank(); // drawn curves, each as large as the image
  // Sheets that hold the same file in more instances of a comp are one texture (shareSheet): key -> { t, w, h, n }. A
  // sheet that shows one says its key in "shared".
  const shared = new Map();
  const letGo = (s) => { // a sheet that leaves: its own texture goes, a shared one when nobody else shows it
    if (s.shared === undefined) { gl.deleteTexture(s.t); return; }
    const x = shared.get(s.shared);
    if (--x.n <= 0) { gl.deleteTexture(x.t); shared.delete(s.shared); }
  };
  let maskTex = null, textTex = null, fineTex = null, sum = null, sumF = null, sumW = 0, sumH = 0;
  // The letters at one texel per CSS pixel: only when a pass reads them.
  const wantsFine = Object.values(prog.passes).some((p) => p.reads.includes('fine'));
  // The letters of the 4th Text and on: three a picture, moreText[1] is "text1" (letterlayers.js). Empty for three or fewer.
  const layers = layersOf(prog), moreText = [], moreFine = [];
  const wantsFineAt = (L) => Object.values(prog.passes).some((p) => p.reads.includes(layerName('fine', L)));
  const letterTex = (r) => { const t = layerOf(r, 'text'), f = layerOf(r, 'fine'); return t > 0 ? moreText[t] : f > 0 ? moreFine[f] : null; };
  const grids = {}; // name -> { tex: [a, b?], fbo: [..], cur }
  const lent = {}; // a picture another backend in this context made (lend below), in the place of the sheet of that name
  const spaces = new Map(); // the sets of grids that wait (see enter)
  let here = '';
  const dropGrid = (g) => { g.tex.forEach((t) => gl.deleteTexture(t)); g.fbo.forEach((f) => gl.deleteFramebuffer(f)); for (const x of [g.was, g.mid]) if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } if (g.depth) gl.deleteRenderbuffer(g.depth); };
  let fullW = 1, fullH = 1; // the size of the grids that are as large as the image
  const anyFull = Object.values(prog.grids).some((g) => g.full);
  function fit(rw, rh) {
    fullW = rw; fullH = rh;
    for (const [name, w, h] of refits(prog.grids, grids, rw, rh)) { // (gridplan.js)
      grids[name].tex.forEach((t) => gl.deleteTexture(t)); grids[name].fbo.forEach((x) => gl.deleteFramebuffer(x));
      const tex = Array.from({ length: copiesOf(prog.grids[name]) }, () => (single(name) ? r32 : halved(name) ? f16 : f32)(w, h));
      grids[name] = { tex, fbo: tex.map((t) => fbo(t)), cur: 0, w, h };
      api.refitted?.(name); // (a grid made anew is empty: what kept it, core/still.js, has to work it out again)
    }
  }
  const small = (w, h) => tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
  const fineOf = (w, h, L = 0) => ((L ? wantsFineAt(L) : wantsFine) ? tex(w * opt.cell * (api.fineK || 1), h * opt.cell * (api.fineK || 1), gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE) : tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)));
  // masks false: only the grids (of the set that is in place, see enter). missing: only the grids that are not there.
  function alloc(w, h, all = false, masks = true, missing = false, kept = null) {
    api.allocW = w; api.allocH = h;
    if (masks) {
      if (maskTex) gl.deleteTexture(maskTex);
      if (textTex) { gl.deleteTexture(textTex); gl.deleteTexture(fineTex); }
      maskTex = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      textTex = small(w, h); // letters of Text nodes (graphs)
      fineTex = fineOf(w, h);
      for (let L = 1; L < layers; L++) { if (moreText[L]) { gl.deleteTexture(moreText[L]); gl.deleteTexture(moreFine[L]); } moreText[L] = small(w, h); moreFine[L] = fineOf(w, h, L); }
    }
    for (const [name, g] of Object.entries(prog.grids)) {
      const plan = allocOf(name, g, grids, { all, missing, kept }); // (gridplan.js)
      if (!plan) continue;
      const { old } = plan; // what it holds stays, from the left top corner
      if (!old) { grids[name]?.tex.forEach((t) => gl.deleteTexture(t)); grids[name]?.fbo.forEach((f) => gl.deleteFramebuffer(f)); }
      for (const x of [grids[name]?.was, grids[name]?.mid]) if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }
      let data = null;
      const [gw, gh] = gridSize(g, w, h, fullW, fullH); // the grid may be coarser than the page's
      if (g.init && g.prec !== 'f16') { data = new Float32Array(gw * gh * 4); for (let i = 0; i < data.length; i += 4) data.set(g.init, i); }
      const t = Array.from({ length: copiesOf(g) }, () => (single(name) ? r32(gw, gh) : halved(name) ? f16(gw, gh) : f32(gw, gh, data)));
      grids[name] = { tex: t, fbo: t.map((x) => fbo(x)), cur: old?.cur || 0, w: gw, h: gh };
      if (old) {
        const w0 = Math.min(old.w, gw), h0 = Math.min(old.h, gh);
        old.fbo.forEach((f, k) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, grids[name].fbo[k]); gl.blitFramebuffer(0, 0, w0, h0, 0, 0, w0, h0, gl.COLOR_BUFFER_BIT, gl.NEAREST); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        old.tex.forEach((x) => gl.deleteTexture(x)); old.fbo.forEach((f) => gl.deleteFramebuffer(f));
      }
    }
  }

  // Pictures that wait for their numbers before they go to the canvas (type.js).
  const pictures = [];
  let copier = null;
  function waiting(i, w, h) {
    const p = pictures[i];
    if (p && p.w === w && p.h === h) return p;
    if (p) { gl.deleteTexture(p.t); gl.deleteFramebuffer(p.f); }
    const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    return pictures[i] = { t, f: fbo(t), w, h };
  }
  // The picture made at a smaller size inside and brought to the canvas (core/upscale.js): only when a frame asks (f.up).
  // The last pass of the picture draws into "low"; EASU makes "mid" at the size of the canvas, RCAS draws that onto the
  // canvas (or the plain stretch draws "low" onto it at once). The same kernel text as WebGPU, through toGLSL.
  const ups = { low: null, mid: null, progs: {}, begun: {} };
  const upProg = (kind) => (ups.progs[kind] ||= ups.begun[kind] ? finished(ups.begun[kind].b) : program(...upSrc(kind)));
  // Are the programs of an upscale ready? If not, they are handed to the browser, and the answer is yes once it says
  // they are built (KHR_parallel_shader_compile), or, where it cannot say (the S24), 1.5 s later: asked then, they
  // hold the page up for little or nothing. The governor switches only then (index.js).
  api.upReady = (by) => {
    let all = true;
    for (const kind of by === 'bilinear' ? ['stretch'] : ['easu', 'rcas']) {
      if (ups.progs[kind]) continue;
      const x = ups.begun[kind] ||= { b: begun(...upSrc(kind)), at: performance.now(), done: false };
      if (x.failed) { all = false; continue; }
      if (beside && !x.waits) x.waits = whenDone(x.b).then(() => { x.done = true; });
      if (beside ? x.done : performance.now() - x.at > 1500) { try { upProg(kind); } catch { all = false; x.failed = true; } }
      else all = false;
    }
    return all;
  };
  const upSrc = (kind) => [VS_FULL, `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec4 P[2];
uniform highp sampler2D r_from;
out vec4 o0;
${GLSL_SELECT}
vec4 fromRaw(ivec2 c) { return texelFetch(r_from, clamp(c, ivec2(0), ivec2(P[0].xy) - 1), 0); }
${toGLSL(UPSCALE_PASSES[kind])}
void main() { o0 = upMain(floor(gl_FragCoord.xy), P[0].xy, P[0].zw, P[1].x); }`, 'upscale ' + kind, ['from']];
  // Smooth edges (core/smooth.js): the last pass of the picture draws into "low"; the smooth program mixes it with the
  // history into the next history (16 bits a channel), and a second one puts that on the canvas (or into "out" for an
  // upscale after it). WebGL2 cannot write the canvas and a texture in one pass.
  const sm = { low: null, out: null, hist: [null, null], cur: 0, progs: {} };
  const smHead = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec4 P[1];
out vec4 o0;
${GLSL_SELECT}
`;
  const smProg = (kind) => (sm.progs[kind] ||= kind === 'mix' ? program(VS_FULL, smHead + `uniform highp sampler2D r_cur;
uniform highp sampler2D r_hist;
vec4 curRaw(ivec2 c) { return texelFetch(r_cur, clamp(c, ivec2(0), textureSize(r_cur, 0) - 1), 0); }
vec4 histRaw(ivec2 c) { return texelFetch(r_hist, clamp(c, ivec2(0), textureSize(r_hist, 0) - 1), 0); }
${toGLSL(SMOOTH)}
void main() { o0 = smoothAt(ivec2(floor(gl_FragCoord.xy)), P[0]); }`, 'smooth', ['cur', 'hist'])
    : program(VS_FULL, smHead + `uniform highp sampler2D r_hist;
vec4 curRaw(ivec2 c) { return vec4(0.0); }
vec4 histRaw(ivec2 c) { return vec4(0.0); }
${toGLSL(SMOOTH)}
void main() { o0 = smoothShown(texelFetch(r_hist, ivec2(gl_FragCoord.xy), 0)); }`, 'smooth shown', ['hist']));
  function smF16(cur, w, h) {
    if (cur && cur.w === w && cur.h === h) return cur;
    if (cur) { gl.deleteTexture(cur.t); gl.deleteFramebuffer(cur.f); }
    const t = f16(w, h);
    return { t, f: fbo(t), w, h };
  }
  function smDraw(s, from, to, w, h) {
    let reset = s.reset;
    for (let i = 0; i < 2; i++) { const t = smF16(sm.hist[i], w, h); if (t !== sm.hist[i]) reset = true; sm.hist[i] = t; }
    const prev = sm.hist[sm.cur], next = sm.hist[1 - sm.cur];
    let pr = smProg('mix');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(pr.p); gl.uniform4fv(pr.P, new Float32Array([s.blend, reset ? 1 : 0, s.clip ? 1 : 0, 0]));
    bind(0, from, pr.reads[0]); bind(1, prev.t, pr.reads[1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, next.f); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    pr = smProg('shown');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(pr.p); gl.uniform4fv(pr.P, new Float32Array([0, 0, 0, 0])); bind(0, next.t, pr.reads[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    sm.cur = 1 - sm.cur;
  }
  function upTarget(cur, w, h) {
    if (cur && cur.w === w && cur.h === h) return cur;
    if (cur) { gl.deleteTexture(cur.t); gl.deleteFramebuffer(cur.f); }
    const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    return { t, f: fbo(t), w, h };
  }
  function upDraw(kind, from, to, inW, inH, outW, outH, sharp) {
    const pr = upProg(kind);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(pr.p); gl.uniform4fv(pr.P, new Float32Array([inW, inH, outW, outH, sharp, 0, 0, 0])); bind(0, from, pr.reads[0]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to);
    gl.viewport(0, 0, outW, outH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  // Use a program and bind what it reads; returns the next free texture unit.
  let numbers = null;
  // The numbers a program was last given in this picture (drawn): a pass that runs again (the rounds of a pressure)
  // with the same numbers need not hand them over again. Only within one picture: the numbers of a step are written
  // before the picture and stay as they are until it is drawn.
  let drawn = 0, numbersGiven = null;
  function use(p, U) {
    gl.useProgram(p.pr.p);
    if (!blocked) {
      if (p.pr.given !== U || p.pr.givenAt !== drawn) { if (p.pr.P && p.pr.wants) gl.uniform4fv(p.pr.P, U, 0, p.pr.wants * 4); p.pr.given = U; p.pr.givenAt = drawn; }
      return bound(p);
    }
    if (numbersGiven === U) { gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, numbers); return bound(p); }
    numbersGiven = U;
    numbers ||= gl.createBuffer();
    gl.bindBuffer(gl.UNIFORM_BUFFER, numbers);
    gl.bufferData(gl.UNIFORM_BUFFER, U, gl.DYNAMIC_DRAW); // (the whole of it anew: a driver then need not wait for a draw that still reads the last)
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, numbers);
    return bound(p);
  }
  function bound(p) {
    p.reads.forEach((r, u) => bind(u, lent[r] ? lent[r] : sheets[r] ? sheets[r].t : r === 'mask' ? maskTex : r === 'text' ? textTex : r === 'fine' ? fineTex : r === 'image' ? imageTex : letterTex(r) || grids[r].seen || grids[r].tex[grids[r].cur], p.pr.reads[u]));
    return p.reads.length;
  }
  // Two states of a grid mixed into a third, for the picture at a moment between two steps. Of points
  // only those that are the same point in both: one that was born again in between stays where it is now.
  const MIX = ['was', 'now', 'ageWas', 'ageNow', 'lifeWas', 'lifeNow'];
  let mixProg = null;
  function mixer() {
    if (mixProg) return mixProg;
    const pr = program(VS_FULL, `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec4 P[1];
${MIX.map((n) => `uniform sampler2D r_${n};`).join('\n')}
out vec4 o0;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 b = texelFetch(r_now, c, 0);
  bool points = P[0].y > 0.5;
  bool same = texelFetch(r_lifeWas, c, 0).w >= 0.0 && texelFetch(r_lifeNow, c, 0).w >= 0.0 && texelFetch(r_ageNow, c, 0).w >= texelFetch(r_ageWas, c, 0).w;
  o0 = points && !same ? b : mix(texelFetch(r_was, c, 0), b, P[0].x);
}`, 'between', MIX);
    return mixProg = pr;
  }
  const spare = (name, g) => { const t = (single(name) ? r32 : prog.grids[name].prec === 'f16' ? f16 : f32)(g.w, g.h); return { t, f: fbo(t) }; };

  // How long every pass takes on the video card (api.timing). The answers come a few pictures later.
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), times = timer ? createTimes() : null;
  const spareQueries = [], waitingTimes = []; // of one picture each: [[pass, query]]
  function collectTimes() {
    if (gl.getParameter(timer.GPU_DISJOINT_EXT)) { for (const list of waitingTimes.splice(0)) spareQueries.push(...list.map(([, q]) => q)); return; } // the clock of the card jumped
    while (waitingTimes.length) {
      const list = waitingTimes[0];
      if (!gl.getQueryParameter(list[list.length - 1][1], gl.QUERY_RESULT_AVAILABLE)) return;
      times.add(list.map(([name, q]) => [name, gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6]));
      spareQueries.push(...list.map(([, q]) => q)); waitingTimes.shift();
    }
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);

  Object.assign(api, {
    ensureGrid(gridW, gridH) { const room = roomFor(api, gridW, gridH, opt.cell, screen); if (room) alloc(...room); }, // (gridplan.js)
    // Every grid as it was before the first step.
    // Every grid made again, empty; but those in "kept" (a Set of names of grids of a size of their own) stay as they are.
    reset(kept = null) { if (api.allocW) alloc(api.allocW, api.allocH, true, true, false, kept); },
    // The state of a simulation, for the sim cache (index.js): a copy of these grids (its memory), both halves and the step before
    // (was), on the card. restore puts one back into grids of the same size and says whether it could.
    keep(names = Object.keys(grids)) {
      if (N) return null; // (the particles of a page with roles are not grids)
      const out = {};
      let bytes = 0;
      const blit = (from, to, w, h) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
      for (const name of names) {
        const g = grids[name];
        if (!g) continue;
        const make = (half) => { const t = single(name) ? r32(g.w, g.h) : half ? f16(g.w, g.h) : f32(g.w, g.h); bytes += g.w * g.h * (single(name) ? 4 : half ? 8 : 16); return { t, f: fbo(t) }; };
        const tex = g.fbo.map((f) => { const c = make(halved(name)); blit(f, c.f, g.w, g.h); return c; });
        let was = null;
        if (g.was) { was = make(prog.grids[name].prec === 'f16'); blit(g.was.f, was.f, g.w, g.h); }
        out[name] = { tex, was, cur: g.cur, w: g.w, h: g.h };
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { grids: out, bytes };
    },
    restore(k) {
      if (!k) return false;
      for (const [name, c] of Object.entries(k.grids)) { const g = grids[name]; if (!g || g.w !== c.w || g.h !== c.h || g.tex.length !== c.tex.length) return false; }
      const blit = (from, to, w, h) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
      for (const [name, c] of Object.entries(k.grids)) {
        const g = grids[name];
        c.tex.forEach((x, i) => blit(x.f, g.fbo[i], g.w, g.h));
        if (c.was) { g.was ||= spare(name, g); blit(c.was.f, g.was.f, g.w, g.h); }
        else if (g.was) { gl.deleteTexture(g.was.t); gl.deleteFramebuffer(g.was.f); g.was = null; }
        g.cur = c.cur; g.seen = null;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return true;
    },
    forget(k) { for (const c of Object.values(k?.grids || {})) for (const x of [...c.tex, c.was]) if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } },
    uploadMask(maskCanvas, gridW, gridH, which = 'mask', part = null) { // part: [w, h], only that corner of it
      // The whole mask canvas (same size as the texture); row 0 = top.
      if (which === 'fine' && !wantsFine) return;
      const t = layerOf(which, 'text'), f = layerOf(which, 'fine'); // (the 4th Text and on)
      if (f > 0 && !(wantsFineAt(f) && moreFine[f]) || t > 0 && !moreText[t]) return;
      gl.bindTexture(gl.TEXTURE_2D, f > 0 ? moreFine[f] : t > 0 ? moreText[t] : which === 'fine' ? fineTex : which === 'text' ? textTex : maskTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (part) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, part[0], part[1], gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
    },
    // A picture of any size, kept as colour times coverage.
    uploadImage(source, w, h) {
      gl.deleteTexture(imageTex);
      imageTex = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
    // The photos of comps that are shown more than once (graph/photos.js): kept by a name, and one of them is in place
    // for the kernels that read "image". null: none.
    keepPicture(name, source, w, h) {
      if (destroyed || photos.has(name)) return;
      const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      photos.set(name, t);
    },
    usePicture(name) { noPhoto ||= imageTex; imageTex = photos.get(name) || noPhoto; },
    dropPicture(name) { const t = photos.get(name); if (!t) return; if (imageTex === t) imageTex = noPhoto; gl.deleteTexture(t); photos.delete(name); },
    // A picture as large as the image, drawn again now and then (the curves of a Rasterize).
    // box: only this part of it is another than before.
    uploadSheet(name, source, w, h, box = null) {
      const s = sheets[name];
      if (s.shared !== undefined || s.w !== w || s.h !== h) { letGo(s); Object.assign(s, { t: tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), w, h, shared: undefined }); box = null; }
      if (box && !(box[2] && box[3])) return;
      gl.bindTexture(gl.TEXTURE_2D, s.t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      // A video brings its own size: a camera may give pictures a pixel wider than it says.
      if (source instanceof HTMLVideoElement) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else if (box) {
        const [x, y, bw, bh] = box;
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
    // A sheet that shows a file which other instances of this comp may show too (core/pics.js): one texture for every
    // sheet with the same key, uploaded once, given back when the last of them lets it go. Writing to it with
    // uploadSheet gives that sheet a texture of its own again.
    shareSheet(name, key, source, w, h) {
      if (destroyed) return;
      const s = sheets[name];
      if (s.shared === key) return;
      let x = shared.get(key);
      if (!x) {
        const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        shared.set(key, x = { t, w, h, n: 0 });
      }
      x.n++; letGo(s); Object.assign(s, { t: x.t, w: x.w, h: x.h, shared: key });
    },
    // The first rows of a 32-bit grid of a fixed size.
    writeRows(gridName, rows, data) {
      const g = grids[gridName];
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      for (const t of g.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, g.w, rows, gl.RGBA, data instanceof Uint16Array ? gl.HALF_FLOAT : gl.FLOAT, data); }
    },
    // Whole rows of a 32-bit grid, from row y on.
    writeRowsAt(gridName, y, rows, data) {
      const g = grids[gridName];
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      for (const t of g.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, g.w, rows, gl.RGBA, gl.FLOAT, data); }
    },
    // w cells of one row, from cell (x, y); from: where they start in data, in numbers.
    writeSpan(gridName, x, y, w, data, from) {
      const g = grids[gridName];
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      for (const t of g.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, 1, gl.RGBA, gl.FLOAT, data, from); }
    },
    frame(f) {
      if (api.lost) return;
      drawn++; numbersGiven = null;
      const wait = f.hold === undefined ? null : waiting(f.hold, f.rw, f.rh);
      const up = !guest && !wait && f.up ? f.up : null, outW = up ? up.w : f.rw, outH = up ? up.h : f.rh;
      if (!guest && !wait && (canvas.width !== outW || canvas.height !== outH)) { canvas.width = outW; canvas.height = outH; }
      if (up) ups.low = upTarget(ups.low, f.rw, f.rh);
      const smooth = !guest && !wait && f.smooth ? f.smooth : null;
      if (smooth && !up) sm.low = upTarget(sm.low, f.rw, f.rh);
      let drewLow = false;
      if (prog.hasSum && (!sum || sumW !== f.rw || sumH !== f.rh)) {
        if (sum) { gl.deleteTexture(sum); gl.deleteFramebuffer(sumF); }
        sum = f16(f.rw, f.rh); sumF = fbo(sum); sumW = f.rw; sumH = f.rh;
      }
      if (anyFull) fit(f.rw, f.rh);
      const n = f.activeN;
      gl.bindVertexArray(vao);
      gl.disable(gl.BLEND);
      if (times?.on || waitingTimes.length) collectTimes();
      const timed = times?.on && waitingTimes.length < 48 ? [] : null; // (pictures taken back to back are all timed: their answers come a few later)

      for (const it of f.run) {
        if (it.clear) { // that grid as it was before the first step
          const g = grids[it.clear], first = prog.grids[it.clear].prec !== 'f16' && prog.grids[it.clear].init;
          for (const x of [...g.fbo, ...(g.was ? [g.was.f] : [])]) { gl.bindFramebuffer(gl.FRAMEBUFFER, x); gl.clearBufferfv(gl.COLOR, 0, first ? [...first] : [0, 0, 0, 0]); }
          continue;
        }
        const p = passes[it.pass], to = it.to || p.to;
        for (const q of p.split ? p.split.map((n) => passes[n]) : [p]) if (q.rests && q.begun) settle(q); // (one that rested at the start and is asked for before it was done)
        if (p.split) { // (a pass that writes more grids is ready when each of its programs is)
          const parts = p.split.map((n) => passes[n]);
          for (const q of parts) if (!q.pr && q.extra && !api.broken.has(q.name)) begin(q);
          if (parts.some((q) => !q.pr && q.extra)) continue;
        } else {
          if (!p.pr && (p.extra || p.make) && !api.broken.has(it.pass)) begin(p);
          if (!p.pr && (p.extra || p.make)) continue; // left out, or not there yet
        }
        const U = f.params[it.slot || 0], clock = timed && !p.extra;
        if (clock) { const q = spareQueries.pop() || gl.createQuery(); timed.push([it.pass, q]); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
        if (p.kind === 'cells') {
          const t = grids[to], flip = t.tex.length > 1 && p.reads.includes(to);
          const [cw, ch] = cellsOf(prog.grids[to], f.gridW, f.gridH);
          if (prog.grids[to].size || prog.grids[to].full) gl.viewport(0, 0, t.w, t.h); else gl.viewport(0, 0, cw, ch);
          const whole = !!(prog.grids[to].size || prog.grids[to].full) || (cw === t.w && ch === t.h), every = [gl.COLOR_ATTACHMENT0];
          const parts = p.split ? p.split.map((n) => passes[n]) : [p]; // (a pass that writes more grids: a program for each)
          const outs = p.outs ? p.outs.map((g) => grids[g]) : null, all = outs ? outs.map((_, k) => gl.COLOR_ATTACHMENT0 + k) : every;
          for (let k = 0; k < (it.repeat || 1); k++) {
            // (the textures it reads are bound before its target is: WebGL only minds a texture that is read and drawn
            // into at the moment of the draw, and a phone pays for every change of target)
            if (outs) { // (one program that writes every grid of the pass)
              use(p, U);
              gl.bindFramebuffer(gl.FRAMEBUFFER, together4(outs.map((tq, j) => tq.tex[tq.tex.length > 1 && p.reads.includes(p.outs[j]) ? 1 - tq.cur : tq.cur]))); countedPasses++; countedTargets++;
              if (whole) gl.invalidateFramebuffer(gl.FRAMEBUFFER, all);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
            } else for (const q of parts) {
              const tq = q === p ? t : grids[q.to], fq = q === p ? flip : tq.tex.length > 1 && p.reads.includes(q.to);
              use(q, U);
              gl.bindFramebuffer(gl.FRAMEBUFFER, tq.fbo[fq ? 1 - tq.cur : tq.cur]); countedPasses++; countedTargets++;
              // Every cell is drawn over, so a phone need not first bring back what stood there. (not when the grid is smaller than its texture: around it stands what it began with)
              if (whole) gl.invalidateFramebuffer(gl.FRAMEBUFFER, every);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
            }
            if (!p.keep) for (const g of p.outs || parts.map((q) => q.to)) { const tq = grids[g]; if (tq.tex.length > 1 && p.reads.includes(g)) tq.cur = 1 - tq.cur; }
            for (const g of p.flips || []) if (grids[g].tex.length > 1) grids[g].cur = 1 - grids[g].cur;
          }
        } else if (p.kind === 'particles') {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          const u = use(p, U);
          bind(u, partsT[cur].a, p.pr.partA); bind(u + 1, partsT[cur].b, p.pr.partB);
          gl.bindFramebuffer(gl.FRAMEBUFFER, partsF[1 - cur]);
          gl.viewport(0, 0, PW, PH);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          cur = 1 - cur;
        } else if (p.kind === 'scatter') {
          const t = grids[to], many = Math.max(0, Math.round(it.count || 0)) * p.per;
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          use(p, U);
          gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo[t.cur]);
          gl.viewport(0, 0, t.w, t.h);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
          if (many) gl.drawArrays(gl.POINTS, 0, many);
          gl.disable(gl.BLEND);
        } else if (p.kind === 'splat') {
          const toImage = p.to === 'image';
          const many = p.free ? Math.max(0, Math.round(it.count || 0)) : n;
          // "depth": the nearest point covers, whatever the order of the rows.
          const deep = p.free && isDeep(p) ? grids[p.to] : null;
          // (a pass that draws into more grids: one program for all of them, or one for each group the card takes; see create)
          for (const q of p.split ? p.split.map((name) => passes[name]) : [p]) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            const u = use(q, U);
            if (!p.free) { bind(u, partsT[cur].a, p.pr.partA); bind(u + 1, partsT[cur].b, p.pr.partB); }
            gl.bindFramebuffer(gl.FRAMEBUFFER, toImage ? sumF : q.outs ? together4(q.outs.map((g) => grids[g].tex[grids[g].cur])) : grids[p.to].fbo[grids[p.to].cur]); if (q !== p && q.name !== p.split[0]) countedPasses++;
            if (toImage || prog.grids[p.to].full) gl.viewport(0, 0, ...(toImage ? [f.rw, f.rh] : fullOf(prog.grids[p.to], f.rw, f.rh))); else if (prog.grids[p.to].size) gl.viewport(0, 0, grids[p.to].w, grids[p.to].h); else gl.viewport(0, 0, ...cellsOf(prog.grids[p.to], f.gridW, f.gridH));
            if (deep) {
              if (!deep.depth) { deep.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, deep.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, deep.w, deep.h); }
              gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep.depth);
              gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.clearDepth(1);
            }
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | (deep ? gl.DEPTH_BUFFER_BIT : 0));
            if (p.blend !== 'nearest') gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, p.blend === 'over' || p.blend === 'depth' ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
            if (p.blend === 'max') gl.blendEquation(gl.MAX); // the largest stays (the slices of a volume)
            if (many) gl.drawArraysInstanced(p.tri ? gl.TRIANGLES : gl.TRIANGLE_STRIP, 0, splatCorners(p), many);
            gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
            if (deep) { gl.disable(gl.DEPTH_TEST); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); // (nobody reads it: a phone need not write it to its memory)
              gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null); }
          }
        } else {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          const u = use(p, U);
          if (prog.hasSum) bind(u, sum, p.pr.sumT);
          if (wait) gl.bindFramebuffer(gl.FRAMEBUFFER, wait.f); else if (up || smooth) { gl.bindFramebuffer(gl.FRAMEBUFFER, (up ? ups.low : sm.low).f); drewLow = true; }
          gl.viewport(0, 0, f.rw, f.rh);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        if (p.kind !== 'cells') { countedPasses++; countedTargets++; }
        if (clock) gl.endQuery(timer.TIME_ELAPSED_EXT);
      }
      if (drewLow) { // the picture to the size of the canvas
        const clock = timed ? (spareQueries.pop() || gl.createQuery()) : null;
        if (clock) { timed.push([up ? 'upscale ' + up.by : 'smooth', clock]); gl.beginQuery(timer.TIME_ELAPSED_EXT, clock); }
        let low = up ? ups.low.t : sm.low.t;
        if (smooth && !up) smDraw(smooth, low, null, f.rw, f.rh);
        else if (smooth) { sm.out = upTarget(sm.out, f.rw, f.rh); smDraw(smooth, low, sm.out.f, f.rw, f.rh); low = sm.out.t; }
        if (!up) { /* on the canvas already */ } else if (up.by === 'fsr') {
          ups.mid = upTarget(ups.mid, outW, outH);
          upDraw('easu', low, ups.mid.f, f.rw, f.rh, outW, outH, 0);
          upDraw('rcas', ups.mid.t, null, outW, outH, outW, outH, up.sharp);
        } else upDraw('stretch', low, null, f.rw, f.rh, outW, outH, 0);
        if (clock) gl.endQuery(timer.TIME_ELAPSED_EXT);
        countedPasses += (up ? (up.by === 'fsr' ? 2 : 1) : 0) + (smooth ? 2 : 0);
      }
      api.counts.passes = countedPasses; api.counts.targets = countedTargets;
      if (timed?.length) waitingTimes.push(timed);
      // Leave no texture bound that will be a draw target next.
      for (let u = 0; u < 8; u++) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null); }
    },
    // A picture that was drawn with "hold" goes to the canvas.
    show(i) {
      if (api.lost || !pictures[i]) return;
      const { t, w, h } = pictures[i];
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      // Drawn, not copied with blitFramebuffer: after that Chrome does not see that the canvas changed.
      copier ||= program(VS_FULL, `#version 300 es
precision highp float;
uniform highp sampler2D r_from;
out vec4 o0;
void main() { o0 = texelFetch(r_from, ivec2(gl_FragCoord.xy), 0); }`, 'show', ['from']);
      gl.bindVertexArray(vao); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(copier.p); bind(0, t, copier.reads[0]);
      gl.viewport(0, 0, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, null);
    },
    timing: (on) => times?.start(on),
    times: () => { if (times?.on && waitingTimes.length && !api.lost) collectTimes(); return times?.read() || null; }, // { pass: ms per picture }, or null: not asked for, not there yet, or not possible (the answers that came are taken in without a picture)
    done: () => { gl.finish(); return Promise.resolve(); },
    // When the card has done what was sent so far, without holding up the page as finish() does: a fence, looked at every
    // 2 ms (the governor's measure of the work, index.js). Null after 250 ms.
    landed: () => new Promise((res) => {
      const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) { res(null); return; }
      gl.flush(); const t0 = performance.now();
      const look = () => { const d = gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED; if (d || performance.now() - t0 > 250) { gl.deleteSync(f); res(d ? true : null); } else setTimeout(look, 2); };
      look();
    }),
    memory: () => { let n = 0; for (const b of held.values()) n += b; return n; }, // bytes of the textures this backend holds now
    // Keep what these grids hold now, to mix from after the next step. list: "blends" of a graph.
    remember(list) {
      for (const { grid } of list) {
        const g = grids[grid];
        g.was ||= spare(grid, g);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, g.fbo[g.cur]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, g.was.f);
        gl.blitFramebuffer(0, 0, g.w, g.h, 0, 0, g.w, g.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    // Until it is called again every pass reads these grids as they were at "part" of the way from
    // what was remembered to now. Nothing (or part 1) puts them back: the state itself is not touched.
    between(list, part) {
      for (const g of Object.values(grids)) g.seen = null;
      if (part >= 1 || !list.length) return;
      const pr = mixer();
      gl.bindVertexArray(vao); gl.disable(gl.BLEND);
      gl.useProgram(pr.p);
      for (const { grid, life } of list) {
        const g = grids[grid], [age, span] = (life || [grid, grid]).map((n) => grids[n]);
        g.mid ||= spare(grid, g);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.uniform4fv(pr.P, [part, life ? 1 : 0, 0, 0]);
        [g.was.t, g.tex[g.cur], age.was.t, age.tex[age.cur], span.was.t, span.tex[span.cur]].forEach((t, u) => bind(u, t, pr.reads[u]));
        gl.bindFramebuffer(gl.FRAMEBUFFER, g.mid.f);
        gl.viewport(0, 0, g.w, g.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      for (let u = 0; u < MIX.length; u++) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, null); }
      for (const { grid } of list) grids[grid].seen = grids[grid].mid.t;
    },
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
      const out = new Float32Array(g.w * g.h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo[g.cur]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, g.w, g.h, gl.RGBA, gl.FLOAT, out);
      return new Uint32Array(out.buffer);
    },
    // A whole 32-bit grid as floats: { w, h, data } with w * h * 4 numbers.
    async readGrid(gridName, rows = 0, cols = 0) { // rows, cols: only the first ones, as on WebGPU
      const g = grids[gridName], h = rows || g.h, w = cols || g.w, data = new Float32Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo[g.cur]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, data);
      return { w, h, data };
    },
    // The small pictures of the nodes (index.js thumbsLater): the tiles of the picture just drawn are made small on the video
    // card, into one atlas, and read back a moment later through a pixel buffer and a fence. (They were copied whole to the
    // processor once a set, with drawImage of the canvas: 450 to 660 ms in 3 s on a slow processor with 97 nodes.)
    // atlasBegin(w, h) clears it; atlasTile([x, y, w, h] of the canvas, [x, y, w, h] of the atlas), both from the top left;
    // atlasRead() gives the RGBA bytes row by row from the top (premultiplied, as the canvas holds them), or null.
    atlasBegin(w, h) {
      if (!atlas || atlas.w !== w || atlas.h !== h) {
        if (atlas) { gl.deleteFramebuffer(atlas.fbo); gl.deleteTexture(atlas.tex); }
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
        const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        atlas = { w, h, tex, fbo };
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, atlas.fbo); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    atlasTile([x, y, w, h], [dx, dy, dw, dh]) {
      const H = canvas.height;
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, atlas.fbo);
      gl.blitFramebuffer(x, H - y - h, x + w, H - y, dx, dy + dh, dx + dw, dy, gl.COLOR_BUFFER_BIT, gl.LINEAR); // (upside down: row 0 of the atlas is the top)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    },
    async atlasRead() {
      if (!atlas || api.lost) return null;
      const { w, h } = atlas, bytes = w * h * 4, b = gl.createBuffer();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, atlas.fbo); gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      const t0 = performance.now();
      while (!api.lost && gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 8));
      const ok = !api.lost && !gl.isContextLost() && gl.getSyncParameter(done, gl.SYNC_STATUS) === gl.SIGNALED;
      if (!gl.isContextLost()) gl.deleteSync(done);
      if (!ok) { if (!gl.isContextLost()) gl.deleteBuffer(b); return null; }
      const out = new Uint8ClampedArray(bytes);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(b);
      return { w, h, data: out };
    },
    // The same without holding up the work that goes on: the numbers come a moment later. rows, cols: only the first ones.
    // The readings asked for in one turn of the page go into one buffer and wait for one fence, and are read from the
    // buffer with one call: each call that reads waits for the video card by itself, and a graph with Scenes, a Director
    // and a Render Type asked six of them a picture (the living home on a phone, 27 Dec 2026). The numbers are the same.
    // calm: who asks often and is in no hurry (the numbers beside the sliders): the fence is asked every 8 ms, not at once.
    readLater(gridName, rows = 0, cols = 0, calm = false) {
      const g = grids[gridName];
      if (!g || api.lost) return Promise.reject(new Error(g ? 'the context is gone' : `no grid "${gridName}"`));
      const w = cols || g.w, h = rows || g.h, bytes = w * h * 16;
      if (!batch || batch.used + bytes > batch.size) { if (batch) sendBatch(); batch = { size: Math.max(bytes, 1 << 18), used: 0, parts: [], calm: true }; batch.buf = takeBuffer(batch.size); queueMicrotask(sendBatch); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo[g.cur]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, batch.buf.b);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, batch.used);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const part = { at: batch.used / 4, n: w * h * 4, w, h };
      batch.calm &&= calm;
      batch.used += bytes;
      batch.parts.push(part);
      return new Promise((resolve, reject) => Object.assign(part, { resolve, reject }));
    },
    // Fill a grid with numbers read from a grid of the same size (readGrid).
    // Says whether it did.
    writeGrid(gridName, w, h, data) {
      const g = grids[gridName];
      if (!g || g.w !== w || g.h !== h || data.length !== w * h * 4) return false;
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (single(gridName)) { const one = new Float32Array(w * h); for (let i = 0; i < one.length; i++) one[i] = data[i * 4]; for (const t of g.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, one); } return true; }
      for (const t of g.tex) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data); }
      return true;
    },
    async readCell(gridName, x, y) {
      const g = grids[gridName];
      const out = new Float32Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo[g.cur]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, out);
      return out;
    },
    gridTexture: (name) => grids[name].tex[grids[name].cur],
    // ------------------------------------------------------------- instances
    // A comp that is shown more than once is built once: one set of programs here, and for every instance a set of
    // grids of its own (instances.js). enter(key) puts the grids of one instance in place, new ones when it has none;
    // everything else then works on those. The backend of the page itself never calls it.
    // Is this pass still being made? One that is built the first time it runs begins now. prepare() waits for it.
    waits(name) { const p = passes[name]; if (p?.split) return p.split.map((n) => api.waits(n)).some(Boolean); if (!p || p.pr || api.broken.has(name)) return false; begin(p); return true; },
    async prepare(name) { const p = passes[name]; if (p?.split) { await Promise.all(p.split.map((n) => api.prepare(n))); return; } if (p && !p.pr && !api.broken.has(name)) await begin(p); },
    built: () => programs, // programs that were made: the same for one instance and for twelve
    fresh: () => programs, // … and how many of them the driver had to build (every one: nothing is kept from a graph before)
    enter(key) {
      if (key !== here) {
        spaces.set(here, { grids: { ...grids }, w: api.allocW, h: api.allocH, sheets: { ...sheets }, ...(api.ownText ? { text: textTex, fine: fineTex, moreText: [...moreText], moreFine: [...moreFine] } : null) });
        for (const k of Object.keys(grids)) delete grids[k];
        let s = spaces.get(key); spaces.delete(key); here = key;
        Object.assign(sheets, s?.sheets || blank()); // (drawn curves are of the instance as well)
        if (s && (s.w !== api.allocW || s.h !== api.allocH)) { // the page grew in between: larger grids, with what they held
          Object.assign(grids, s.grids); if (s.text) { gl.deleteTexture(s.text); gl.deleteTexture(s.fine); } for (const x of [...(s.moreText || []), ...(s.moreFine || [])]) if (x) gl.deleteTexture(x); s = null;
          alloc(api.allocW, api.allocH, false, false);
        }
        if (s) Object.assign(grids, s.grids);
        // ownText (instances.js sets it): the letters of Text nodes are of the instance as well, so every one can say its own words.
        if (api.ownText) { textTex = s?.text || (api.allocW ? small(api.allocW, api.allocH) : null); fineTex = s?.fine || (api.allocW ? fineOf(api.allocW, api.allocH) : null);
          for (let L = 1; L < layers; L++) { moreText[L] = s?.moreText?.[L] || (api.allocW ? small(api.allocW, api.allocH) : null); moreFine[L] = s?.moreFine?.[L] || (api.allocW ? fineOf(api.allocW, api.allocH, L) : null); } }
      }
      if (api.allocW && Object.keys(prog.grids).some((n) => !grids[n])) alloc(api.allocW, api.allocH, false, false, true);
    },
    // Give the grids of an instance back to the video card: all of them, or the ones that are named.
    free(key, names = null) {
      const set = key === here ? grids : spaces.get(key)?.grids, drawn = key === here ? sheets : spaces.get(key)?.sheets;
      if (!names && drawn) for (const s of Object.values(drawn)) if (s.w > 1 || s.shared !== undefined) { letGo(s); Object.assign(s, { t: tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)), w: 1, h: 1, shared: undefined }); }
      if (!set) return;
      for (const n of names || Object.keys(set)) if (set[n]) { dropGrid(set[n]); delete set[n]; }
    },
    // The grids that are in place as they were before the first step.
    again() { if (api.allocW) alloc(api.allocW, api.allocH, true, false); },
    // A picture another backend in this context made, read here as the sheet of that name; null takes it away.
    lend(name, t) { if (t) lent[name] = t; else delete lent[name]; },
    // A guest leaves the context to the backend of the page, which takes everything with it when it goes.
    destroy() { destroyed = true; api.lost = true; if (!guest) gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  });
  making = false;
  return api;
}
