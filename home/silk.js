// Silk behind the home: calm bands of a gradient blend in soft iridescent pastels, with a thin sheen on each fold, that
// sway slowly by themselves. The pointer lays a soft round stroke of those colours and drags the silk along; what it lays
// melts quickly into the bands (faster where you move), and the bands take it back in over a minute or so.
// In WebGL2 (bgkit.js). window.Silk = { stroke(x0, y0, x1, y1, radius, rgb), seed(img), frame(paper), clear(), canvas }.
{
const cv = BgKit.canvas('silk'), K = BgKit.gl(cv);
if (!K) { window.Silk = null; cv.remove(); }
else {
  const FIELD = 1 / 2.5, DRAG = 1 / 10;
  // the bands: a slow warp, a direction that turns a little, and a sheen where each band folds
  const PAL = `vec3 pal(float x) { x = fract(x) * 6.0;
  vec3 c[7] = vec3[7](vec3(0.96, 0.70, 0.82), vec3(0.78, 0.65, 0.94), vec3(0.62, 0.82, 0.96), vec3(0.65, 0.91, 0.81), vec3(0.90, 0.96, 0.60), vec3(0.98, 0.83, 0.72), vec3(0.96, 0.70, 0.82));
  int i = int(floor(x)); return mix(c[i], c[i + 1], smoothstep(0.0, 1.0, fract(x))); }
vec3 bands(vec2 p, float t) {
  vec2 q = p + 0.35 * vec2(fbm(p * 1.1 + t * 0.020), fbm(p * 1.1 + 5.0 - t * 0.017));
  float a = 0.7 + 0.3 * sin(t * 0.013);
  float s = dot(q, vec2(cos(a), sin(a))) * 1.6 + fbm(q * 1.8 + 3.0) * 1.1 + t * 0.012;
  vec3 c = pal(s * 0.5);
  float fold = 0.5 + 0.5 * sin(s * 6.2832 * 1.5);
  c *= 0.9 + 0.1 * fold;                               // a soft shade across each band
  c = mix(c, vec3(1.0), pow(fold, 18.0) * 0.45);        // and a thin sheen on its crest
  return c; }`;
  const START = K.program(`${PAL} uniform float aspect, t; void main() { vec2 p = uv; p.x *= aspect; o = vec4(bands(p, t), 1); }`);
  // the drag of the pointer: a velocity that lingers a little and dies away
  const DRAGP = K.program(`uniform sampler2D V; uniform vec4 seg; uniform vec2 add; uniform float rad, aspect;
void main() { vec2 p = uv, a = seg.xy, b = seg.zw; p.x *= aspect; a.x *= aspect; b.x *= aspect; vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0); float d = length(p - a - ab * h);
  o = vec4(texture(V, uv).xy * 0.95 + add * exp(-d * d / rad), 0, 1); }`);
  // the silk moves: a slow sway, the drag, a little melting (more where it is dragged), and the bands taking it back
  const MOVE = K.program(`${PAL} uniform sampler2D C, V; uniform vec2 px; uniform float aspect, t, back;
void main() {
  vec2 p = uv; p.x *= aspect; vec2 v = texture(V, uv).xy;
  vec2 sway = vec2(fbm(p * 1.4 + t * 0.03) - 0.5, fbm(p * 1.4 + 9.0 - t * 0.025) - 0.5) * px * 0.6;
  vec2 q = uv - sway - v; vec3 c = texture(C, q).rgb;
  vec3 b = 0.25 * (texture(C, q + vec2(px.x, 0)).rgb + texture(C, q - vec2(px.x, 0)).rgb + texture(C, q + vec2(0, px.y)).rgb + texture(C, q - vec2(0, px.y)).rgb);
  c = mix(c, b, 0.04 + min(0.5, length(v / px) * 0.25));
  o = vec4(mix(c, bands(p, t), back), 1); }`);
  // a soft round stroke of colour along the way: full in the middle, gone at its edge
  const DAB = K.program(`uniform sampler2D C; uniform vec4 seg; uniform vec3 ink; uniform float rad, aspect;
void main() { vec2 p = uv, a = seg.xy, b = seg.zw; p.x *= aspect; a.x *= aspect; b.x *= aspect; vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0), d = length(p - a - ab * h) / rad;
  o = vec4(mix(texture(C, uv).rgb, ink, 0.55 * exp(-d * d * 2.5)), 1); }`);
  const SHOWP = K.program(`uniform sampler2D C; void main() { o = vec4(texture(C, uv).rgb + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1); }`);
  const INKS = ['#F5B3D1', '#C7A6F0', '#9ED1F5', '#A6E8CF', '#E6F59A', '#FAD3B8', '#FFFFFF'].map(BgKit.hex);
  let w = 0, h = 0, fw = 0, fh = 0, C = null, V = null, t = Math.random() * 500, from = null, acc = 0, hue = Math.random() * INKS.length, segs = [], squares = [];
  function size() {
    const [W, H] = BgKit.sizeOf(cv), d = BgKit.detail, nw = Math.max(8, Math.round(W * FIELD * d)), nh = Math.max(8, Math.round(H * FIELD * d));
    if (nw === w && nh === h) return; w = cv.width = nw; h = cv.height = nh; fw = nw; fh = nh;
    if (C) K.free(C, V); C = K.pair(fw, fh); V = K.pair(Math.max(8, Math.round(W * DRAG * d)), Math.max(8, Math.round(H * DRAG * d)));
    K.pass(START, C[0], {}, (u) => { K.g.uniform1f(u.aspect, W / H); K.g.uniform1f(u.t, t); });
  }
  window.Silk = {
    canvas: cv,
    stroke(x0, y0, x1, y1) {
      segs.push([x0, y0, x1, y1]); const L = Math.hypot(x1 - x0, y1 - y0); acc += L; hue += L / 700;
      // a soft round stroke along the way, in the colour of where the silk is in its loop, its width a slow swell
      const k = Math.floor(hue) % INKS.length; squares.push([x0, y0, x1, y1, (28 + 22 * Math.sin(acc / 300)) * Math.min(1, Math.max(0.4, BgKit.sizeOf(cv)[0] / 1000)), INKS[k]]);   // (narrower on a phone)
    },
    seed(img) { from = K.image(img); },   // start from the picture the last background left: it melts into the silk
    clear() { if (C) K.free(C, V); C = V = null; w = 0; segs = []; squares = []; },
    frame() {
      size(); t += 1 / 60; const g = K.g, [W, H] = BgKit.sizeOf(cv), aspect = W / H;
      if (from) { K.fill(C[0], from); from = null; }
      for (const s of segs.splice(0, 8)) {
        const seg = [s[0] / W, 1 - s[1] / H, s[2] / W, 1 - s[3] / H];
        K.pass(DRAGP, V[1], { V: V[0] }, (u) => { g.uniform4f(u.seg, ...seg); g.uniform2f(u.add, (seg[2] - seg[0]) * 0.35, (seg[3] - seg[1]) * 0.35); g.uniform1f(u.rad, 0.004); g.uniform1f(u.aspect, aspect); }); V.swap();
      }
      if (!segs.length) { K.pass(DRAGP, V[1], { V: V[0] }, (u) => { g.uniform1f(u.rad, 1e-9); g.uniform2f(u.add, 0, 0); g.uniform4f(u.seg, -9, -9, -9, -9); g.uniform1f(u.aspect, aspect); }); V.swap(); }
            for (const q of squares.splice(0, 8)) {
        K.pass(DAB, C[1], { C: C[0] }, (u) => { g.uniform4f(u.seg, q[0] / W, 1 - q[1] / H, q[2] / W, 1 - q[3] / H); g.uniform3f(u.ink, ...q[5]); g.uniform1f(u.rad, q[4] / H); g.uniform1f(u.aspect, aspect); }); C.swap();
      }
      K.pass(MOVE, C[1], { C: C[0], V: V[0] }, (u) => { g.uniform2f(u.px, 1 / fw, 1 / fh); g.uniform1f(u.aspect, aspect); g.uniform1f(u.t, t); g.uniform1f(u.back, 0.004); }); C.swap();
      K.pass(SHOWP, null, { C: C[0] });
    },
  };
}
}
