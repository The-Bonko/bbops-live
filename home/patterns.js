// Graphic patterns behind the home: the pointer lays sharp pieces of pattern in house colours, warped zebra ribbons,
// stepped stripes and rows of dots, which change as you go. What lies there stays, and very slowly softens
// and drifts, so new patterns come out of old ones and the ground is yours to design. In WebGL2 (bgkit.js).
// window.Patterns = { stroke(x0, y0, x1, y1, radius, rgb), frame(paper), clear(), canvas }.
{
const cv = BgKit.canvas('patterns'), K = BgKit.gl(cv);
if (!K) { window.Patterns = null; cv.remove(); }
else {
  const FIELD = 1 / 1.25;
  // softening: a little blur, read on whole pixels; no drift, since a shift of part of a pixel every frame makes fine
  // stripes shimmer
  const SOFT = K.program(`uniform sampler2D F; uniform vec2 px; uniform float t, rate;
void main() {
  vec2 q = uv; vec4 c = texture(F, q);
  vec4 b = 0.25 * (texture(F, q + vec2(px.x, 0)) + texture(F, q - vec2(px.x, 0)) + texture(F, q + vec2(0, px.y)) + texture(F, q - vec2(0, px.y)));
  o = mix(c, b, rate); }`);
  // one piece of pattern along a stretch of the pointer's way
  const STAMP = K.program(`uniform sampler2D F; uniform vec4 seg; uniform vec2 len, size; uniform float rad, mode, seed, cellPx; uniform vec3 inkA, inkB;
void main() {
  vec4 was = texture(F, uv); vec2 p = gl_FragCoord.xy;
  vec2 a = seg.xy, b = seg.zw, ab = b - a; float L = max(length(ab), 1e-3); vec2 dir = ab / L, n = vec2(-dir.y, dir.x);
  float h = clamp(dot(p - a, dir) / L, 0.0, 1.0); vec2 near = a + ab * h; float side = dot(p - near, n), along = mix(len.x, len.y, h), d = length(p - near);
  vec3 c = was.rgb; float on = 0.0;
  if (mode < 0.5) {            // a zebra ribbon, warped
    if (d < rad) { float w = side + (fbm(vec2(along, side) / 140.0 + seed) - 0.5) * 70.0 + sin(along / 90.0 + seed) * 18.0;
      on = 1.0; c = fract(w / 22.0) < 0.5 ? inkA : inkB; }
  } else if (mode < 1.5) {     // stepped stripes: the same, on a coarse grid
    vec2 g = floor(p / cellPx) * cellPx + cellPx * 0.5; vec2 hg = a + ab * clamp(dot(g - a, dir) / L, 0.0, 1.0); float sg = dot(g - hg, n), dg = length(g - hg);
    if (dg < rad) { on = 1.0; c = fract((sg + sin(mix(len.x, len.y, clamp(dot(g - a, dir) / L, 0.0, 1.0)) / 60.0 + seed) * 30.0) / 26.0) < 0.5 ? inkA : inkB; }
  } else {                     // a row of dots on a dark line
    float sp = 34.0, k = floor(along / sp + 0.5) * sp;
    if (abs(side) < 5.0 && d < 6.0) { on = 1.0; c = inkB; }
    if (k >= len.x - 0.5 && k <= len.y + 0.5) { vec2 cpos = a + dir * (k - len.x); if (length(p - cpos) < 13.0) { on = 1.0; c = inkA; } }
  }
  o = vec4(c, 1); }`);
  const SHOW = K.program(`uniform sampler2D F; void main() { o = vec4(texture(F, uv).rgb + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1); }`);
  const CLEAR = K.program(`uniform vec3 paper; void main() { o = vec4(paper, 1); }`);
  // dark grey and light grey, not black and white: it darkens the ground slowly without shouting
  const hex = BgKit.hex, INK = hex('#3B3A42'), GREY = hex('#C9C4CC'), LAV = hex('#ECE2EB');
  // each pair close together, so a pattern reads as a texture and not a shout: a grey on a lighter grey, a soft blue, a
  // lilac and a lime each on a pale of its own; the dark grey only now and then
  const IND = hex('#2B3175'), BLUE = hex('#3B5BFF'), LIME = hex('#DDFF75'), WHITE = hex('#F4F0F2'), LIL = hex('#BD91D2');
  const PAIRS = [[IND, WHITE], [BLUE, LIME], [LIL, WHITE], [BLUE, WHITE], [IND, LIME], [LIL, LIME]];
  let w = 0, h = 0, k = 1, F = null, t = 0, run = 0, motif = null, start = true, from = null;
  const strokes = [];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // a new motif every so often while drawing: ribbon, steps or dots
  const newMotif = () => { const r = Math.random(), m = r < 0.45 ? 0 : r < 0.75 ? 1 : 2, pair = pick(PAIRS);
    return { mode: m, a: m === 2 ? LIME : pair[0], b: m === 2 ? IND : pair[1], rad: 50 + Math.random() * 110, seed: Math.random() * 50, cell: 6 + Math.floor(Math.random() * 3) * 3, len: 300 + Math.random() * 600 }; };
  function size() {
    const [W, H] = BgKit.sizeOf(cv), d = BgKit.detail; k = FIELD * d; const nw = Math.max(16, Math.round(W * k)), nh = Math.max(16, Math.round(H * k));
    if (nw === w && nh === h) return; w = cv.width = nw; h = cv.height = nh; if (F) K.free(F); F = K.pair(w, h); start = true;
  }
  window.Patterns = {
    canvas: cv,
    stroke(x0, y0, x1, y1) { strokes.push([x0, y0, x1, y1]); },
    seed(img) { from = K.image(img); },   // start from the picture the last background left
    clear() { if (F) K.free(F); F = null; w = 0; motif = null; strokes.length = 0; },
    frame(paper = [0.925, 0.886, 0.922]) {
      size(); t += 1 / 60; const g = K.g, [W, H] = BgKit.sizeOf(cv);
      // a narrow screen (a phone) gets a narrower band with finer cells, as the home thins its line there
      const z = Math.min(1, Math.max(0.4, W / 1000));
      if (start) { K.pass(CLEAR, F[0], {}, (u) => g.uniform3f(u.paper, ...LAV)); start = false; }
      if (from) { K.fill(F[0], from); from = null; }
      K.pass(SOFT, F[1], { F: F[0] }, (u) => { g.uniform2f(u.px, 1 / w, 1 / h); g.uniform1f(u.t, t); g.uniform1f(u.rate, 0.2); }); F.swap();
      for (const s of strokes.splice(0, 8)) {
        const L = Math.hypot(s[2] - s[0], s[3] - s[1]);
        if (!motif || run > motif.len) { motif = newMotif(); run = 0; }
        const a = [s[0] * k, (H - s[1]) * k], b = [s[2] * k, (H - s[3]) * k], m = motif;
        K.pass(STAMP, F[1], { F: F[0] }, (u) => { g.uniform4f(u.seg, ...a, ...b); g.uniform2f(u.len, run * k, (run + L) * k); g.uniform1f(u.rad, m.rad * z * k); g.uniform1f(u.mode, m.mode); g.uniform1f(u.seed, m.seed);
          g.uniform1f(u.cellPx, Math.max(3, m.cell * z) * k * 2); g.uniform3f(u.inkA, ...m.a); g.uniform3f(u.inkB, ...m.b); }); F.swap();
        run += L;
      }
      K.pass(SHOW, null, { F: F[0] });
    },
  };
}
}
