// Slosh behind the home: a feedback loop of paint. Every frame the picture is laid back on itself through a slow, sloshing
// warp, and around a moving pointer a little larger and turned; the pointer lays broad strokes of indigo, blue, lime, stone
// and white, now and then a splash of colour comes of its own, and a click throws the next colour. Nothing fades: it grows
// and stays and keeps moving. Where it comes out through a coarse ordered dither is up to the hand: fast strokes lay dither
// in blocks, slow ones lay it soft, and that mask (alpha of the loop) is carried along with the paint.
// In WebGL2 (bgkit.js). window.Feedback = { stroke(x0, y0, x1, y1, radius, rgb), press(x, y), frame(paper), clear(), canvas }.
{
const cv = BgKit.canvas('feedback'), K = BgKit.gl(cv);
if (!K) { window.Feedback = null; cv.remove(); }
else {
  const FEEDS = 1 / 3, SHOW = 1 / 1.5, CELL = 3;
  const FEED = K.program(`uniform sampler2D F; uniform vec2 at; uniform float turn, zoom, aspect, t, rad; uniform vec4 seg; uniform vec3 ink, splashInk; uniform vec3 splash; uniform float dith, splashDith, seed;
float segd(vec2 p, vec2 a, vec2 b, out float h) { vec2 ab = b - a; h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-9), 0.0, 1.0); return length(p - a - ab * h); }
void main() {
  vec2 p = uv; p.x *= aspect;
  // the slosh: a warp that wanders slowly, stronger in some places than others
  vec2 warp = (vec2(fbm(p * 1.3 + t * 0.05), fbm(p * 1.3 + 31.0 - t * 0.04)) - 0.5) * 0.004 * (0.4 + fbm(p * 0.7 + t * 0.02));
  vec2 c = at; c.x *= aspect; vec2 q = p - c; float cs = cos(turn), sn = sin(turn); q = mat2(cs, -sn, sn, cs) * q / zoom;
  float near = exp(-dot(p - c, p - c) * 6.0); q = mix(p - c, q, near); vec2 back = (c + q) + warp; back.x /= aspect;
  vec4 was = texture(F, back); vec3 v = was.rgb; float m = was.a;
  float blocks = hash(floor(p * 9.0) + seed);   // block noise: the dither a stroke lays comes in square blocks
  // a stroke of the brush: broad, a little hard at its edge, longer along the way it goes
  if (rad > 0.0) { vec2 a = seg.xy, b = seg.zw; a.x *= aspect; b.x *= aspect; float h; float d = segd(p, a, b, h) / rad;
    float edge = 1.0 - smoothstep(0.75, 1.0, d + (vnoise(p * 40.0) - 0.5) * 0.25); v = mix(v, ink, edge * 0.85);
    m = mix(m, clamp(dith * 1.6 - 0.3 + (blocks - 0.5) * 0.9, 0.0, 1.0), edge * 0.85); }
  if (splash.z > 0.0) { vec2 s = splash.xy; s.x *= aspect; float d = length(p - s) / splash.z, k = (1.0 - smoothstep(0.6, 1.0, d + (fbm(p * 9.0) - 0.5) * 0.5)) * 0.9;
    v = mix(v, splashInk, k); m = mix(m, splashDith * blocks, k); }
  o = vec4(v, m * 0.9985); }`);   // the dither stays where it was laid, then melts back to soft in ten seconds or so
  const SHOWP = K.program(`uniform sampler2D F; uniform vec2 px; uniform float t, cell;
const float B[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
vec3 tone(float i) { return i < 0.5 ? vec3(0.17, 0.2, 0.46) : i < 1.5 ? vec3(0.23, 0.36, 1.0) : i < 2.5 ? vec3(0.55, 0.52, 0.49) : i < 3.5 ? vec3(0.87, 1.0, 0.46) : vec3(0.96, 0.94, 0.95); }
void main() {
  vec2 e = px * 1.5; vec3 c = 0.4 * texture(F, uv).rgb + 0.15 * (texture(F, uv + e).rgb + texture(F, uv - e).rgb + texture(F, uv + vec2(e.x, -e.y)).rgb + texture(F, uv - vec2(e.x, -e.y)).rgb);
  // the dither, on a coarse grid of cells
  vec2 res = gl_FragCoord.xy / max(uv, vec2(1e-4)), g = floor(gl_FragCoord.xy / cell); vec3 cg = texture(F, (g + 0.5) * cell / res).rgb;
  float l = clamp(dot(cg, vec3(0.3, 0.59, 0.11)), 0.0, 0.999) * 4.0; ivec2 b = ivec2(g) & 3; float th = (B[b.y * 4 + b.x] + 0.5) / 16.0;
  vec3 d = tone(floor(l) + (fract(l) > th ? 1.0 : 0.0));
  // where it is dithered: the mask the strokes laid, read per block of cells so its edge steps
  vec2 blk = floor(gl_FragCoord.xy / (cell * 6.0)); float k = smoothstep(0.35, 0.6, texture(F, (blk + 0.5) * cell * 6.0 / res).a);
  o = vec4(mix(c, d, k) + (hash(gl_FragCoord.xy) - 0.5) / 128.0, 1); }`);
  const CLEAR = K.program(`uniform vec3 paper; void main() { o = vec4(paper, 0); }`);
  const hex = BgKit.hex, INKS = ['#2B3175', '#3B5BFF', '#8C847C', '#DDFF75', '#F4F0F2', '#BD91D2', '#B9B2AD'].map(hex), SPLASH = ['#FF5C33', '#DDFF75', '#3B5BFF', '#BD91D2', '#85C4A8'].map(hex);
  let w = 0, h = 0, F = null, speed = 0, pressAt = null, seed = Math.random() * 99, t = 0, at = [0.5, 0.5], turn = 0, last = -9, ink = 0, seg = null, rad = 0, next = 3, fresh = true, from = null;
  function size() {
    const [W, H] = BgKit.sizeOf(cv), d = BgKit.detail, nw = Math.max(16, Math.round(W * SHOW * d)), nh = Math.max(16, Math.round(H * SHOW * d));
    if (nw === w && nh === h) return; w = cv.width = nw; h = cv.height = nh; if (F) K.free(F); F = K.pair(Math.max(16, Math.round(W * FEEDS * d)), Math.max(16, Math.round(H * FEEDS * d))); fresh = true;
  }
  window.Feedback = {
    canvas: cv,
    stroke(x0, y0, x1, y1, r) { const [W, H] = BgKit.sizeOf(cv), s = [x0 / W, 1 - y0 / H, x1 / W, 1 - y1 / H]; seg = seg ? [seg[0], seg[1], s[2], s[3]] : s; rad = Math.max(rad, (r || 30) * 1.4 / H); at = [s[2], s[3]];
      turn += ((x1 - x0) / W) * 0.5; speed = Math.max(speed, Math.hypot(x1 - x0, y1 - y0)); if (t - last > 0.6) ink = Math.floor(Math.random() * INKS.length); last = t; },
    // a click: the next colour, thrown as a splash where the pointer is, dithered
    press(x, y) { const [W, H] = BgKit.sizeOf(cv); ink = (ink + 1) % INKS.length; pressAt = [x / W, 1 - y / H]; last = t; },
    seed(img) { from = K.image(img); },   // start from the picture the last background left: soft, the strokes decide where dither comes
    clear() { if (F) K.free(F); F = null; w = 0; seg = null; },
    frame() {
      size(); t += 1 / 60; const g = K.g, [W, H] = BgKit.sizeOf(cv), active = t - last < 2;
      if (fresh) { K.pass(CLEAR, F[0], {}, (u) => g.uniform3f(u.paper, ...hex('#ECE2EB'))); fresh = false; }
      if (from) { K.fill(F[0], from, 0); from = null; }
      turn *= 0.95;
      // now and then a splash of colour of its own, near where the pointer has been
      let splash = [0, 0, 0], sInk = SPLASH[0], sDith = 0;
      if (pressAt) { splash = [...pressAt, 0.1 + Math.random() * 0.08]; sInk = INKS[ink]; sDith = 1; pressAt = null; }
      else if (active && t > next) { next = t + 1.5 + Math.random() * 4; splash = [at[0] + (Math.random() - 0.5) * 0.5, at[1] + (Math.random() - 0.5) * 0.5, 0.04 + Math.random() * 0.12]; sInk = SPLASH[Math.floor(Math.random() * SPLASH.length)]; sDith = Math.random() < 0.5 ? 1 : 0; }
      K.pass(FEED, F[1], { F: F[0] }, (u) => { g.uniform2f(u.at, ...at); g.uniform1f(u.turn, 0.002 + turn * 0.04); g.uniform1f(u.zoom, active ? 1.012 : 1.0); g.uniform1f(u.aspect, W / H); g.uniform1f(u.t, t);
        g.uniform3f(u.ink, ...INKS[ink]); g.uniform3f(u.splash, ...splash); g.uniform3f(u.splashInk, ...sInk); g.uniform1f(u.splashDith, sDith); g.uniform1f(u.seed, seed); g.uniform1f(u.dith, Math.min(1, Math.max(0, (speed - 6) / 30)));
        if (seg) { g.uniform4f(u.seg, ...seg); g.uniform1f(u.rad, rad); } else g.uniform1f(u.rad, 0); });
      F.swap(); seg = null; rad = 0; speed = 0;
      K.pass(SHOWP, null, { F: F[0] }, (u) => { g.uniform2f(u.px, 1 / F[0].w, 1 / F[0].h); g.uniform1f(u.t, t); g.uniform1f(u.cell, Math.max(1, Math.round(CELL * BgKit.detail * SHOW))); });
    },
  };
}
}
