// A small kit for the backgrounds of the home (backgrounds.js): a canvas of its own just behind #bg, a WebGL2 context on it,
// programs from a fragment shader, float targets to read and write in turns, and one full-screen pass.
// window.BgKit = { canvas(id), gl(canvas), hex(c) }.
{
const VS = `#version 300 es
in vec2 q; out vec2 uv; void main() { uv = q * 0.5 + 0.5; gl_Position = vec4(q, 0.0, 1.0); }`;
// noise every background may use
const HEAD = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
`;
function canvas(id) {
  const bg = document.getElementById('bg'), cv = document.createElement('canvas');
  cv.id = id; cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: '0', visibility: 'hidden' });
  bg.parentNode.insertBefore(cv, bg);
  return cv;
}
function gl(cv) {
  const g = cv.getContext('webgl2', { premultipliedAlpha: false, alpha: false, antialias: false, preserveDrawingBuffer: false });
  if (!g || !(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float'))) return null;
  const shader = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
  const program = (fs) => { const p = g.createProgram(); g.attachShader(p, shader(g.VERTEX_SHADER, VS)); g.attachShader(p, shader(g.FRAGMENT_SHADER, HEAD + fs)); g.bindAttribLocation(p, 0, 'q'); g.linkProgram(p);
    const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = g.getUniformLocation(p, a.name); } return { p, u }; };
  const buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  // a target: a half-float texture with its framebuffer; nearest for a pixel look, linear otherwise
  const target = (w, h, nearest) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null);
    const f1 = nearest ? g.NEAREST : g.LINEAR; for (const [k, v] of [[g.TEXTURE_MIN_FILTER, f1], [g.TEXTURE_MAG_FILTER, f1], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); return { t, f, w, h }; };
  // two targets that take turns: read [0], write [1], then swap()
  const pair = (w, h, nearest) => { const a = [target(w, h, nearest), target(w, h, nearest)]; a.swap = () => a.reverse(); return a; };
  // one pass: textures by name, then the uniforms, then draw into a target or the screen
  const pass = (pr, into, tex = {}, set) => {
    g.useProgram(pr.p); g.bindFramebuffer(g.FRAMEBUFFER, into ? into.f : null); g.viewport(0, 0, into ? into.w : cv.width, into ? into.h : cv.height);
    let i = 0; for (const [k, v] of Object.entries(tex)) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, v.t); g.uniform1i(pr.u[k], i); i++; }
    set?.(pr.u); g.drawArrays(g.TRIANGLES, 0, 3);
  };
  // a picture (a canvas) as a texture, to start a target from: the picture the last background left
  const image = (src) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return { t }; };
  let FILL = null;
  // fill a target with a picture (and a given alpha; premul: the colour times it), then let the picture go
  const fill = (into, img, alpha = 1, premul = false) => { FILL ??= program(`uniform sampler2D I; uniform float alpha, k; void main() { o = vec4(texture(I, uv).rgb * k, alpha); }`);
    pass(FILL, into, { I: img }, (u) => { g.uniform1f(u.alpha, alpha); g.uniform1f(u.k, premul ? alpha : 1); }); g.deleteTexture(img.t); };
  const free = (...ts) => ts.flat().forEach((x) => { if (x) { g.deleteTexture(x.t); g.deleteFramebuffer(x.f); } });
  return { g, program, target, pair, pass, free, image, fill };
}
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
// the screen size of the canvas, and the number of its pixels drawn at most (a cap keeps big screens light)
const sizeOf = (cv) => { const W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight; return [W, H]; };
// detail: how fine the backgrounds draw, 1 at full; backgrounds.js lowers it per background when frames come slowly
window.BgKit = { canvas, gl, hex, sizeOf, detail: 1 };
}
