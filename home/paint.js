// Wet paint behind the home, after the Wet Paint node of the studio (runtime/src/graph/paint.js), in WebGL2: what the
// pointer lays down is wet, creeps over the paper, mixes as pigment (blue and yellow give green), dries with a dark edge
// and fades again. Wet paint shines a little. The dry paint keeps blending outward, and the whole ground drifts slowly toward
// the colours that were laid down, and back when nobody paints. window.WetPaint = { stroke(x0, y0, x1, y1, radius, rgb), frame(), clear(), canvas }.
{
const cv = document.getElementById('paint');
const gl = cv.getContext('webgl2', { premultipliedAlpha: false, alpha: false, antialias: false });
const half = gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
if (!gl || !half) { window.WetPaint = null; cv.remove(); }
else {
  const SCALE = 1 / 2;           // the paper is half the screen in each direction
  const VS = `#version 300 es
in vec2 q; out vec2 uv; void main() { uv = q * 0.5 + 0.5; gl_Position = vec4(q, 0.0, 1.0); }`;
  const LIB = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D W, D; uniform vec2 px; uniform float dt;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// the paper: a grain, and wider hollows, so the border is no row of equal teeth
float grain(vec2 p) { return vnoise(p / 2.0) * 0.5 + vnoise(p / 6.5) * 0.3 + vnoise(p / 22.0) * 0.2; }
float holds(vec2 p) { return grain(p) * 0.45 + vnoise(p / 15.0 + 23.0) * 0.35 + vnoise(p / 50.0 + 31.0) * 0.2; }
const float LIFT = 0.45;
vec3 toPaint(vec3 c) { vec3 k = clamp(c, vec3(0.02), vec3(1.0)); return -log(vec3(k.x, k.y + LIFT * max(k.z - max(k.x, k.y), 0.0), k.z)); }
vec3 fromPaint(vec3 a) { vec3 t = exp(-max(a, vec3(0.0))); float low = t.y - LIFT * (t.z - t.x); float g = t.y;
  if (t.z > t.x && low <= t.x) g = max(low, 0.0); else if (t.z > t.x && t.z > t.y) g = max((t.y - LIFT * t.z) / (1.0 - LIFT), 0.0); return vec3(t.x, g, t.z); }
const float WET = 0.95, SPREAD = 0.55, EDGE = 0.45, DRY = 11.0, FADE = 300.0, MOST = 0.25 + 1.25 * WET, BODY = 0.1;
`;
  // what leaves the water in a step: "gone" of the water, and "part" of the pigment in it
  const LEAVES = `vec2 p = gl_FragCoord.xy; float gone = MOST * dt / DRY * (0.7 + 0.6 * grain(p));
  float part = w.a < 0.02 ? 1.0 : clamp(gone / max(w.a, 0.0001), 0.0, 1.0);`;
  const DRYING = LIB + `void main() { vec4 d = texture(D, uv), w = texture(W, uv); ${LEAVES}
  d *= exp(-3.0 * dt / FADE);
  // and dry paint keeps blending outward, as if the paper stays damp: it melts into the ground
  vec2 e = px * 2.5;
  vec4 around = 0.25 * (texture(D, uv + vec2(e.x, 0)) + texture(D, uv - vec2(e.x, 0)) + texture(D, uv + vec2(0, e.y)) + texture(D, uv - vec2(0, e.y)));
  d = mix(d, around, 0.16);
  o = vec4(d.rgb + w.rgb * part, d.a + min(gone, w.a) * BODY * max(1.0 - d.a / 2.5, 0.0)); }`;
  const LAYING = LIB + `uniform vec4 seg; uniform float rad; uniform vec3 ink; uniform float t; uniform float first;
void main() { vec4 w = texture(W, uv); ${LEAVES}
  gone *= first; part *= first;
  // a slow stream moves what is wet
  vec2 way = vec2(vnoise(p / 90.0 + t * 0.05) - 0.5, vnoise(p / 90.0 + 40.0 - t * 0.04) - 0.5) * 1.4;
  vec4 there = texture(W, uv - way * px);
  w = mix(w, there, smoothstep(0.0, 0.05, max(w.a, there.a)) * 0.5 * first);
  w = vec4(w.rgb * (1.0 - part), max(w.a - gone, 0.0));
  if (rad > 0.0) {
    vec2 a = seg.xy, b = seg.zw, ab = b - a; float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
    float r = length(p - a - ab * h) / rad;
    // the hairs of the brush show in the stroke
    float hair = vnoise(vec2(dot(p - a, normalize(vec2(-ab.y, ab.x) + 1e-4)) * 0.9, 0.0));
    float cover = (1.0 - smoothstep(0.7, 1.0, r)) * (0.55 + 0.45 * smoothstep(0.25, 0.7, hair));
    if (cover > 0.001) {
      vec3 k = toPaint(ink); float more = max(MOST * cover - w.a, 0.0);
      w = vec4(w.rgb + k * more / MOST, w.a + more);
      w = vec4(mix(w.rgb, k * w.a / MOST, cover * 0.06), w.a);
    }
  }
  o = w; }`;
  const CREEPING = LIB + `void main() { vec4 w = texture(W, uv), was = w; vec2 p = gl_FragCoord.xy; float mine = holds(p), pace = 0.05 + 0.17 * SPREAD;
  for (int j = 0; j < 4; j++) {
    vec2 off = j == 0 ? vec2(1, 0) : j == 1 ? vec2(-1, 0) : j == 2 ? vec2(0, 1) : vec2(0, -1);
    vec4 n = texture(W, uv + off * px); float top = max(n.a, was.a); if (top <= 0.0) continue;
    // the paper holds the water until there is more of it than it is rough here: that is the border
    float hold = (0.03 + 0.5 * mix(0.5, (mine + holds(p + off)) * 0.5, 0.5)) * (1.15 - SPREAD);
    float both = smoothstep(0.01, 0.05, min(n.a, was.a));
    float f = pace * (n.a - was.a) * max(both * 0.6, smoothstep(hold, hold + 0.05, top));
    w += vec4((f > 0.0 ? n.rgb / max(n.a, 0.001) : was.rgb / max(was.a, 0.001)) * f, f);
    // colour goes to where the water is thinner, which is the border as well
    float z = both * 0.2 * EDGE * clamp((n.a - was.a) * 6.0, -1.0, 1.0);
    w.rgb += (z > 0.0 ? n.rgb : was.rgb) * z;
  }
  o = max(w, vec4(0.0)); }`;
  const SHOWING = LIB + `uniform vec3 paper; uniform sampler2D U; uniform float under;
// four soft taps: the paper is coarser than the screen, and its steps would show
vec4 soft(sampler2D T, vec2 q) { vec2 e = px * 0.6; return 0.25 * (texture(T, q + vec2(e.x, e.y)) + texture(T, q + vec2(-e.x, e.y)) + texture(T, q + vec2(e.x, -e.y)) + texture(T, q - e)); }
void main() { vec4 w = soft(W, uv), d = soft(D, uv); vec2 p = gl_FragCoord.xy * ${SCALE.toFixed(4)};
  vec3 a = (w.rgb * 1.2 + d.rgb) * (1.0 + 0.35 * (grain(p) - 0.5));
  vec3 col = mix(paper, texture(U, uv).rgb, under) * fromPaint(a);   // the paper, or the picture the last background left
  // wet paint stands up a little and catches the light from the top left
  float hx = texture(W, uv + vec2(px.x, 0)).a - texture(W, uv - vec2(px.x, 0)).a, hy = texture(W, uv + vec2(0, px.y)).a - texture(W, uv - vec2(0, px.y)).a;
  float shine = clamp((-hx + hy) * 1.6, -0.25, 0.6) * smoothstep(0.02, 0.4, w.a / MOST);
  o = vec4(col + shine * 0.35, 1.0); }`;

  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const program = (fs) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const P = { dry: program(DRYING), lay: program(LAYING), creep: program(CREEPING), show: program(SHOWING) };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  let w = 0, h = 0, wet = [], dry = [], sc = SCALE;
  const target = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f }; };
  function size() {
    sc = SCALE * (window.BgKit?.detail ?? 1); const W = cv.clientWidth, H = cv.clientHeight, nw = Math.max(16, Math.round(W * sc)), nh = Math.max(16, Math.round(H * sc));
    if (nw === w && nh === h) return; w = nw; h = nh; cv.width = Math.round(W * Math.min(devicePixelRatio, 1.5)); cv.height = Math.round(H * Math.min(devicePixelRatio, 1.5));
    wet = [target(), target()]; dry = [target(), target()];
  }
  const run = (pr, into, set) => { gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.f : null); gl.viewport(0, 0, into ? w : cv.width, into ? h : cv.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, wet[0].t); gl.uniform1i(pr.u.W, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dry[0].t); gl.uniform1i(pr.u.D, 1);
    gl.uniform2f(pr.u.px, 1 / w, 1 / h); gl.uniform1f(pr.u.dt, 1 / 60); set?.(pr.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const strokes = []; let t = 0;
  // the ground: what was painted lately, weighed by how much, tints the paper like a glaze; it forgets in about half a minute
  const pool = { c: [0, 0, 0], w: 0 }; let ground = null;
  // the picture the last background left: the paint goes on over it, and it pales slowly toward the paper, never all the way
  let was = null, wasAge = 0;
  window.WetPaint = {
    canvas: cv,
    stroke(x0, y0, x1, y1, rad, rgb) { strokes.push([x0, y0, x1, y1, rad, rgb]); const m = Math.hypot(x1 - x0, y1 - y0) * rad / 900; pool.w += m; pool.c = pool.c.map((v, i) => v + rgb[i] * m); },
    seed(img) { was ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, was); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); wasAge = 0; this.under = true; },
    under: false,
    clear() { w = 0; size(); pool.w = 0; pool.c = [0, 0, 0]; ground = null; this.under = false; },
    frame(paper = [0.925, 0.886, 0.922]) {
      size(); t += 1 / 60;
      const keep = Math.exp(-1 / 60 / 120); pool.w *= keep; pool.c = pool.c.map((v) => v * keep);
      const a = Math.min(0.45, pool.w / 150), tint = pool.w > 1e-3 ? pool.c.map((v) => v / pool.w) : [1, 1, 1], want = paper.map((v, i) => v * (1 - a + a * tint[i]));
      ground = ground ? ground.map((v, i) => v + (want[i] - v) * 0.006) : [...paper];
      run(P.dry, dry[1]); dry.reverse();
      const H = cv.clientHeight, k = sc, s = strokes.splice(0, 12);
      if (!s.length) s.push(null);
      s.forEach((st, i) => { run(P.lay, wet[1], (u) => { gl.uniform1f(u.first, i ? 0 : 1); if (st) { gl.uniform4f(u.seg, st[0] * k, (H - st[1]) * k, st[2] * k, (H - st[3]) * k); gl.uniform1f(u.rad, st[4] * k); gl.uniform3f(u.ink, ...st[5]); } else gl.uniform1f(u.rad, 0); gl.uniform1f(u.t, t); }); wet.reverse(); });
      for (let i = 0; i < 6; i++) { run(P.creep, wet[1]); wet.reverse(); }
      wasAge += 1 / 60; const on = this.under;
      run(P.show, null, (u) => { gl.uniform3f(u.paper, ...ground); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, on ? was : dry[1].t); gl.uniform1i(u.U, 2);
        gl.uniform1f(u.under, on ? 0.35 + 0.65 * Math.exp(-wasAge / 40) : 0); });
    },
  };
}
}
