// Ink in water behind the home: a real fluid (stable fluids, after Jos Stam and Pavel Dobryakov's WebGL version) on a pale
// ground. The pointer stirs the water and lets out soft ink in fresh pastels, now and then a burst of lime and now and then
// white, which curls and spreads; where inks meet their colours average, so they stay light and clean instead of going
// to mud, and new ink wins over old. It stays, so the water keeps the colours you gave it. The water is coarse and the
// ink thick: little curl and heavy water, so it folds and pushes like custard, not smoke. In WebGL2 (bgkit.js).
// window.InkWater = { stroke(x0, y0, x1, y1, radius, rgb), frame(paper), clear(), canvas }.
{
const cv = BgKit.canvas('ink'), K = BgKit.gl(cv);
if (!K) { window.InkWater = null; cv.remove(); }
else {
  const SIM = 1 / 7, DYE = 1 / 3, SHOW = 1 / 1.5;
  const P = {
    curl: K.program(`uniform sampler2D V; uniform vec2 px;
void main() { float l = texture(V, uv - vec2(px.x, 0)).y, r = texture(V, uv + vec2(px.x, 0)).y, b = texture(V, uv - vec2(0, px.y)).x, t = texture(V, uv + vec2(0, px.y)).x; o = vec4(0.5 * (r - l - t + b), 0, 0, 1); }`),
    swirl: K.program(`uniform sampler2D V, C; uniform vec2 px; uniform float eps, dt;
void main() { float l = abs(texture(C, uv - vec2(px.x, 0)).x), r = abs(texture(C, uv + vec2(px.x, 0)).x), b = abs(texture(C, uv - vec2(0, px.y)).x), t = abs(texture(C, uv + vec2(0, px.y)).x), c = texture(C, uv).x;
  vec2 f = 0.5 * vec2(t - b, r - l); f /= length(f) + 1e-4; f *= eps * c * vec2(1, -1); o = vec4(texture(V, uv).xy + f * dt, 0, 1); }`),
    splat: K.program(`uniform sampler2D T; uniform vec4 seg; uniform vec3 add; uniform float rad, aspect;
void main() { vec2 p = uv, a = seg.xy, b = seg.zw; p.x *= aspect; a.x *= aspect; b.x *= aspect; vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0); float d = length(p - a - ab * h);
  o = vec4(texture(T, uv).xyz + add * exp(-d * d / rad), 1); }`),
    // the ink: rgb is colour times amount, a is the amount; more than CAP of it is scaled down, so new ink wins over old
    inkAdd: K.program(`uniform sampler2D T; uniform vec4 seg; uniform vec4 add; uniform float rad, aspect, cap;
void main() { vec2 p = uv, a = seg.xy, b = seg.zw; p.x *= aspect; a.x *= aspect; b.x *= aspect; vec2 ab = b - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0); float d = length(p - a - ab * h);
  vec4 c = texture(T, uv) + add * exp(-d * d / rad); o = c.a > cap ? c * (cap / c.a) : c; }`),
    inkMove: K.program(`uniform sampler2D V, T; uniform vec2 px; uniform float dt, keep;
void main() { vec2 back = uv - dt * texture(V, uv).xy * px; o = texture(T, back) * keep; }`),
    div: K.program(`uniform sampler2D V; uniform vec2 px;
void main() { float l = texture(V, uv - vec2(px.x, 0)).x, r = texture(V, uv + vec2(px.x, 0)).x, b = texture(V, uv - vec2(0, px.y)).y, t = texture(V, uv + vec2(0, px.y)).y;
  vec2 c = texture(V, uv).xy; if (uv.x - px.x < 0.0) l = -c.x; if (uv.x + px.x > 1.0) r = -c.x; if (uv.y + px.y > 1.0) t = -c.y; if (uv.y - px.y < 0.0) b = -c.y;
  o = vec4(0.5 * (r - l + t - b), 0, 0, 1); }`),
    keep: K.program(`uniform sampler2D T; uniform float k; void main() { o = vec4(texture(T, uv).xyz * k, 1); }`),
    press: K.program(`uniform sampler2D Pr, Dv; uniform vec2 px;
void main() { float l = texture(Pr, uv - vec2(px.x, 0)).x, r = texture(Pr, uv + vec2(px.x, 0)).x, b = texture(Pr, uv - vec2(0, px.y)).x, t = texture(Pr, uv + vec2(0, px.y)).x;
  o = vec4((l + r + b + t - texture(Dv, uv).x) * 0.25, 0, 0, 1); }`),
    sub: K.program(`uniform sampler2D Pr, V; uniform vec2 px;
void main() { float l = texture(Pr, uv - vec2(px.x, 0)).x, r = texture(Pr, uv + vec2(px.x, 0)).x, b = texture(Pr, uv - vec2(0, px.y)).x, t = texture(Pr, uv + vec2(0, px.y)).x;
  o = vec4(texture(V, uv).xy - vec2(r - l, t - b), 0, 1); }`),
    move: K.program(`uniform sampler2D V, T; uniform vec2 px; uniform float dt, keep;
void main() { vec2 back = uv - dt * texture(V, uv).xy * px; o = vec4(texture(T, back).xyz * keep, 1); }`),
    show: K.program(`uniform sampler2D T; uniform vec2 px; uniform vec3 ground;
void main() { vec2 e = px * 1.2; vec4 d = 0.4 * texture(T, uv) + 0.15 * (texture(T, uv + vec2(e.x, e.y)) + texture(T, uv - vec2(e.x, e.y)) + texture(T, uv + vec2(e.x, -e.y)) + texture(T, uv - vec2(e.x, -e.y)));
  vec3 ink = d.rgb / max(d.a, 1e-4);                   // the colour of the ink here: the average of what was let out
  float cover = 1.0 - exp(-d.a * 3.0);                 // and how much of it there is
  vec3 c = mix(ground, ink, cover);
  c += (hash(gl_FragCoord.xy) - 0.5) / 128.0; o = vec4(c, 1); }`),
  };
  // the inks, fresh pastels of the house colours in an order that never repeats a neighbour: lime comes back often and
  // full, white comes by to clear the water; [colour, how much]
  const ink = (c, k) => [BgKit.hex(c), k], LIME = ink('#DDFF75', 0.5), WHITE = ink('#FFFFFF', 0.6);
  const INKS = [LIME, ink('#A9C4F0', 0.35), WHITE, ink('#C9A6E0', 0.35), ink('#9FD8BC', 0.35), LIME, ink('#F2B8D0', 0.35), WHITE, ink('#FFAE94', 0.3), ink('#A9C4F0', 0.35), LIME, WHITE];
  const GROUND = BgKit.hex('#F7F2F6');
  let from = null, w = 0, h = 0, sw = 0, sh = 0, dw = 0, dh = 0, V, Pr, Dv, Cu, Dye, t = 0;
  const strokes = [];
  function size() {
    const [W, H] = BgKit.sizeOf(cv), d = BgKit.detail, nw = Math.round(W * SHOW * d), nh = Math.round(H * SHOW * d);
    if (nw === w && nh === h) return; w = cv.width = nw; h = cv.height = nh;
    if (V) K.free(V, Pr, Dv, Cu, Dye);
    sw = Math.max(16, Math.round(W * SIM * d)); sh = Math.max(16, Math.round(H * SIM * d)); dw = Math.max(16, Math.round(W * DYE * d)); dh = Math.max(16, Math.round(H * DYE * d));
    V = K.pair(sw, sh); Pr = K.pair(sw, sh); Dv = K.target(sw, sh); Cu = K.target(sw, sh); Dye = K.pair(dw, dh);
  }
  window.InkWater = {
    canvas: cv,
    stroke(x0, y0, x1, y1, rad) { strokes.push([x0, y0, x1, y1, rad]); },
    seed(img) { from = K.image(img); },   // start from the picture the last background left, as ink already in the water
    clear() { if (V) K.free(V, Pr, Dv, Cu, Dye); V = null; w = 0; strokes.length = 0; },
    frame() {
      size(); t += 1 / 60; const g = K.g, dt = 1 / 60, [W, H] = BgKit.sizeOf(cv), aspect = W / H, spx = [1 / sw, 1 / sh];
      const pxs = (u) => g.uniform2f(u.px, ...spx);
      if (from) { K.fill(Dye[0], from, 2.5, true); from = null; }   // a lot of ink: the picture shows as it was, no lighter
      K.pass(P.curl, Cu, { V: V[0] }, pxs);
      K.pass(P.swirl, V[1], { V: V[0], C: Cu }, (u) => { pxs(u); g.uniform1f(u.eps, 9); g.uniform1f(u.dt, dt); }); V.swap();
      const [col, much] = INKS[Math.floor(t / 1.8) % INKS.length];
      for (const s of strokes.splice(0, 8)) {
        const seg = [s[0] / W, 1 - s[1] / H, s[2] / W, 1 - s[3] / H], dx = (s[2] - s[0]) * sw / W, dy = -(s[3] - s[1]) * sh / H, sp = Math.hypot(dx, dy);
        K.pass(P.splat, V[1], { T: V[0] }, (u) => { g.uniform4f(u.seg, ...seg); g.uniform3f(u.add, dx * 60, dy * 60, 0); g.uniform1f(u.rad, 0.0024); g.uniform1f(u.aspect, aspect); }); V.swap();
        const amt = Math.min(much, 0.08 + sp * 0.06);
        K.pass(P.inkAdd, Dye[1], { T: Dye[0] }, (u) => { g.uniform4f(u.seg, ...seg); g.uniform4f(u.add, col[0] * amt, col[1] * amt, col[2] * amt, amt); g.uniform1f(u.rad, 0.003); g.uniform1f(u.aspect, aspect); g.uniform1f(u.cap, 1.2); }); Dye.swap();
      }
      K.pass(P.div, Dv, { V: V[0] }, pxs);
      K.pass(P.keep, Pr[1], { T: Pr[0] }, (u) => g.uniform1f(u.k, 0.8)); Pr.swap();
      for (let i = 0, n = Math.round(6 + 8 * BgKit.detail); i < n; i++) { K.pass(P.press, Pr[1], { Pr: Pr[0], Dv }, pxs); Pr.swap(); }
      K.pass(P.sub, V[1], { Pr: Pr[0], V: V[0] }, pxs); V.swap();
      K.pass(P.move, V[1], { V: V[0], T: V[0] }, (u) => { pxs(u); g.uniform1f(u.dt, dt); g.uniform1f(u.keep, 0.982); }); V.swap();
      K.pass(P.inkMove, Dye[1], { V: V[0], T: Dye[0] }, (u) => { pxs(u); g.uniform1f(u.dt, dt); g.uniform1f(u.keep, 0.9997); }); Dye.swap();
      K.pass(P.show, null, { T: Dye[0] }, (u) => { g.uniform2f(u.px, 1 / dw, 1 / dh); g.uniform3f(u.ground, ...GROUND); });
    },
  };
}
}
