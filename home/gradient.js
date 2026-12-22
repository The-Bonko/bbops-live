// Pastel waves behind the home: a field of soft house colours, laid in waves that run every which way, that keeps flowing
// and mixing by itself. The pointer lays a wide band of a new pastel and stirs it in; nothing fades back, so the colours go
// on mixing into new gradients and the ground becomes what you made of it. In WebGL2 (bgkit.js).
// window.SoftGradient = { stroke(x0, y0, x1, y1, radius, rgb), frame(paper), clear(), canvas }.
{
const cv = BgKit.canvas('gradient'), K = BgKit.gl(cv);
if (!K) { window.SoftGradient = null; cv.remove(); }
else {
  const FIELD = 1 / 5, SHOW = 1 / 2;
  const PAL = `vec3 pal(float x) { x = fract(x) * 6.0; vec3 c[7] = vec3[7](vec3(0.93, 0.98, 0.74), vec3(1.0, 0.80, 0.72), vec3(0.95, 0.91, 0.94), vec3(0.85, 0.76, 0.90), vec3(0.79, 0.86, 0.95), vec3(0.78, 0.90, 0.85), vec3(0.93, 0.98, 0.74));
  int i = int(floor(x)); float f = smoothstep(0.0, 1.0, fract(x)); return mix(c[i], c[i + 1], f); }`;
  // the start: waves in several directions at once, each bent by noise
  const START = K.program(`${PAL} uniform float aspect, seed;
void main() { vec2 p = uv; p.x *= aspect; float s = 0.0;
  for (int i = 0; i < 4; i++) { float a = seed + float(i) * 2.1; vec2 d = vec2(cos(a), sin(a)); s += sin(dot(p, d) * (2.0 + float(i)) + fbm(p * 1.5 + float(i) * 7.0) * 3.0) * 0.25; }
  o = vec4(pal(s * 0.5 + 0.5 + seed * 0.1), 1); }`);
  // the field flows along slow waves whose direction differs from place to place, and the pointer lays and stirs colour
  const FLOW = K.program(`uniform sampler2D C; uniform float t, aspect, rad; uniform vec4 seg; uniform vec3 ink;
void main() {
  vec2 p = uv; p.x *= aspect;
  float e = 0.02, n0 = fbm(p * 1.2 + t * 0.01), nx = fbm(p * 1.2 + vec2(e, 0) + t * 0.01), ny = fbm(p * 1.2 + vec2(0, e) + t * 0.01);
  vec2 flow = vec2(ny - n0, -(nx - n0)) / e * 0.9;            // a curl: it swirls and never piles up
  flow += vec2(sin(p.y * 3.0 + t * 0.2), cos(p.x * 2.5 - t * 0.15)) * 0.25;
  vec2 stir = vec2(0); float lay = 0.0;
  if (rad > 0.0) { vec2 a = seg.xy, b = seg.zw; a.x *= aspect; b.x *= aspect; vec2 ab = b - a; float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0); float d = length(p - a - ab * h) / rad;
    lay = exp(-d * d * 1.5) * 0.08; stir = (seg.zw - seg.xy) * exp(-d * d); }
  vec3 c = texture(C, uv - flow * 0.0006 * vec2(1.0 / aspect, 1.0) - stir * 0.6).rgb;
  o = vec4(mix(c, ink, lay), 1); }`);
  const SHOWP = K.program(`uniform sampler2D C; void main() { vec3 c = texture(C, uv).rgb; o = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 128.0, 1); }`);
  const mixw = (h, k) => BgKit.hex(h).map((v) => v + (1 - v) * k);
  const INKS = [mixw('#DDFF75', 0.3), mixw('#FF5C33', 0.5), mixw('#BD91D2', 0.35), mixw('#8DAEE1', 0.35), mixw('#85C4A8', 0.35), mixw('#D3A5C0', 0.3), mixw('#E1BD91', 0.3)];
  let w = 0, h = 0, fw = 0, fh = 0, C = null, from = null, t = 0, seed = Math.random() * 6, ink = 0, seg = null, last = 0;
  function size() {
    const [W, H] = BgKit.sizeOf(cv), d = BgKit.detail, nw = Math.max(8, Math.round(W * SHOW * d)), nh = Math.max(8, Math.round(H * SHOW * d));
    if (nw === w && nh === h) return; w = cv.width = nw; h = cv.height = nh;
    if (C) K.free(C); fw = Math.max(16, Math.round(W * FIELD * d)); fh = Math.max(16, Math.round(H * FIELD * d)); C = K.pair(fw, fh);
    K.pass(START, C[0], {}, (u) => { K.g.uniform1f(u.aspect, W / H); K.g.uniform1f(u.seed, seed); });
  }
  window.SoftGradient = {
    canvas: cv,
    stroke(x0, y0, x1, y1) { const [W, H] = BgKit.sizeOf(cv), s = [x0 / W, 1 - y0 / H, x1 / W, 1 - y1 / H]; seg = seg ? [seg[0], seg[1], s[2], s[3]] : s; if (t - last > 1.2) ink = (ink + 1) % INKS.length; last = t; },
    seed(img) { from = K.image(img); },   // start from the picture the last background left
    clear() { if (C) K.free(C); C = null; w = 0; seg = null; seed = Math.random() * 6; },
    frame() {
      size(); t += 1 / 60; const g = K.g, [W, H] = BgKit.sizeOf(cv);
      if (from) { K.fill(C[0], from); from = null; }
      K.pass(FLOW, C[1], { C: C[0] }, (u) => { g.uniform1f(u.t, t); g.uniform1f(u.aspect, W / H); g.uniform3f(u.ink, ...INKS[ink]);
        if (seg) { g.uniform4f(u.seg, ...seg); g.uniform1f(u.rad, 0.09); } else g.uniform1f(u.rad, 0); });
      C.swap(); seg = null;
      K.pass(SHOWP, null, { C: C[0] });
    },
  };
}
}
