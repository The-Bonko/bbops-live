// bbops live — Elastic: a picture as a sheet of rubber that you pull at.
//
// A grid of points lies over the canvas, always as many, so the sheet moves the same on every size of picture. Each
// remembers how far the rubber that is there now has come from its place (x, y) and how fast it goes (z, w), both in
// heights of the canvas. The picture then looks up what lies at a place minus that distance. In a step
//
//   the rubber goes on with its speed, and takes what it remembers with it,
//   a spring pulls it back to its place (or to the swell under the pointer),
//   the pointer takes it along, and what is held stays where it was put,
//   neighbours go along with each other, more so where the sheet would fold over itself.
//
// That is "near the pointer". With "the whole sheet" every point of the grid is a bit of rubber on a spring that knows
// how far it is from its own place, tied to the points around it, so a pull runs on through the sheet as a wave. How large
// a part goes along grows with how far it is pulled, so nothing has to fold and all of the sheet gives a little.
//
// A second grid of one cell keeps where the pointer was, so a place that comes in as a wire has a speed as well.

const W = 192, H = 108;
const wide = '(U.view.x / U.view.y)';

export const elasticNode = {
  moves: true,
  group: 'Simulate', title: 'Elastic', also: ['Rubber', 'Cloth', 'Liquify', 'Stretch', 'Pull', 'Drag', 'Bulge', 'Deform with the mouse', 'Jelly', 'Smudge'],
  help: 'Makes a picture a sheet of rubber. The mouse takes it along, a press holds it so you can pull it out of shape, and when you let go it swings back. It stretches and never folds over, so words stay words. ' +
    'Wire a place into "pos" for something else than the mouse, such as the "pos" of a Hand Tracker, with its "down" into "hold" and its "seen" into "on". ' +
    'For letters alone, leave "source" empty and wire "move" into "move" of their Render Type: they are pulled themselves, so they stay sharp and it costs little. With a picture of letters in "source", set "grid" of that Render Type to "fine". "move" and "grow" are for points too: into "move" (with "amount" 1) and "size" of a Point Effector.',
  in: [{ name: 'source', type: 'color', help: 'the picture on the sheet' },
    { name: 'pos', type: 'vector', help: 'where it is touched, 0 to 1 over the canvas; the mouse when nothing is wired in' },
    { name: 'hold', type: 'value', help: 'from 0 to 1: how firmly it is held; the button of the mouse when nothing is wired into "pos"' },
    { name: 'on', type: 'value', help: 'whether something touches it at all, 1 or 0' }],
  fresh: { gives: 'the whole sheet', radius: 34, time: 1.1, bounce: 0.7, most: 45 }, // an older graph keeps "near the pointer"
  types: { out: 'color', move: { type: 'vector', label: 'direction' }, strain: 'mono', grow: 'mono' },
  params: {
    gives: { v: 'near the pointer', choice: ['the whole sheet', 'near the pointer'], help: '"the whole sheet": the further you pull, the larger the part that goes along, and it runs on in waves when you let go. "near the pointer": only what lies under the pointer moves, as one piece' },
    radius: { v: 24, min: 2, max: 100, soft: [5, 60], help: 'how large the part is that you take along, in % of the canvas height' },
    swell: { v: 0.5, min: -1, max: 1, help: 'how much it swells up under the pointer: 0 is not, below 0 it is pressed in' },
    pull: { v: 0.4, min: 0, max: 1, help: 'how much it goes along with a pointer that only passes over it; held it always goes along' },
    time: { v: 0.8, min: 0.05, max: 10, soft: [0.2, 3], help: 'about how many seconds it takes to go back' },
    bounce: { v: 0.6, min: 0, max: 1, help: '0 goes back without swinging, 1 swings for a long time' },
    waves: { when: { gives: ['the whole sheet'] }, late: true, v: 0.6, min: 0, max: 1, help: 'how fast a pull runs on through the sheet: at 0 every place swings by itself' },
    most: { tab: 'Advanced', v: 30, min: 1, max: 200, soft: [5, 80], help: 'how far it can be pulled out of its place, in % of the canvas height' },
  },
  state: {
    blends: true,
    steps: (c0) => {
      const wired = c0.wired('pos'), one = (c, name, own) => (c.wired(name) ? `clamp(${c.in(name, 'U.grid * 0.5')}.x, 0.0, 1.0)` : own);
      // Where it is touched (heights of the canvas), whether it is, and how firmly it is held.
      const touch = (c) => `  let at: vec2f = ${wired ? `${c.in('pos', 'U.grid * 0.5')}.xy * vec2f(${wide}, 1.0)` : 'U.pointer * U.cell / U.view.y'};
  let on: f32 = ${one(c, 'on', wired ? '1.0' : 'U.pointerOn')};
  let held: f32 = ${one(c, 'hold', wired ? '0.0' : 'U.pointerDown')} * on;
  let was: vec4f = ${c.grid}_kRaw(vec2i(0));
`;
      if (c0.choice('gives') === 'the whole sheet') return whole(touch);
      return [{ to: '', prec: 'f32', size: [W, H], body: (c) => { c.read(`${c.grid}_k`); const s = sheet(c); return `${touch(c)}  let size: vec2f = vec2f(${wide}, 1.0);
  let p: vec2f = (vec2f(c) + 0.5) / vec2f(${W}.0, ${H}.0) * size;
  let dt: f32 = U.dt;
  // The rubber that is here now, with what it remembers.
  let here: vec4f = ${c.grid}Raw(c);
  var s: vec4f = ${s}(p - here.zw * dt);
  // The pointer: from where it was to where it is.
  let known: bool = was.z > 0.5 && on > 0.5;
  let start: vec2f = select(at, was.xy, known);
  let way: vec2f = at - start;
  let along: f32 = clamp(dot(p - start, way) / max(dot(way, way), 0.0000001), 0.0, 1.0);
  let r: f32 = max(${c.u('radius')} * 0.01, 0.005);
  let near: vec2f = (p - start - way * along) / r;
  let touch: f32 = exp(-dot(near, near) * 2.0) * on;
  let speed: vec2f = way / max(dt, 0.0001);
  // Back to its place, or to the swell: there the picture is looked up nearer to the pointer.
  let d: vec2f = p - at;
  let goal: vec2f = d * exp(-dot(d, d) / (r * r) * 2.0) * on * ${c.u('swell')} * 0.62;
  let w: f32 = 5.0 / max(${c.u('time')}, 0.05) * mix(1.0, 0.12, held);
  let z: f32 = mix(1.0 - 0.92 * clamp(${c.u('bounce')}, 0.0, 1.0), 1.0, held);
  var v: vec2f = (s.zw + (goal - s.xy) * w * w * dt) / (1.0 + 2.0 * z * w * dt + w * w * dt * dt);
  // Taken along: a passing pointer by its speed, a held sheet also when the hand is still.
  let take: f32 = touch * mix(clamp(${c.u('pull')}, 0.0, 1.0) * 0.35 * smoothstep(0.0, 0.6, length(speed)), 0.85, held);
  v = mix(v, speed, 1.0 - pow(1.0 - min(take, 0.98), dt * 60.0));
  s = vec4f(s.xy + v * dt, v);
  // Neighbours go along, more where the sheet is squeezed or pulled far.
  let e: f32 = 1.5 / ${H}.0;
  let x1: vec4f = ${s}(p + vec2f(e, 0.0));
  let x0: vec4f = ${s}(p - vec2f(e, 0.0));
  let y1: vec4f = ${s}(p + vec2f(0.0, e));
  let y0: vec4f = ${s}(p - vec2f(0.0, e));
  let gx: vec2f = (x1.xy - x0.xy) / (2.0 * e);
  let gy: vec2f = (y1.xy - y0.xy) / (2.0 * e);
  let area: f32 = (1.0 - gx.x) * (1.0 - gy.y) - gx.y * gy.x; // how much of the picture lies in a place: 1 at rest, large where it is squeezed
  let hard: f32 = max(smoothstep(1.8, 3.2, area), 1.0 - smoothstep(0.08, 0.2, area));
  let mean: vec4f = (x1 + x0 + y1 + y0) * 0.25;
  s = vec4f(mix(s.xy, mean.xy, 0.03 + 0.6 * hard), mix(s.zw, mean.zw, 0.12 + 0.6 * hard) * (1.0 - 0.3 * hard));
  let far: f32 = length(s.xy) / max(${c.u('most')} * 0.01, 0.001);
  return vec4f(s.xy / max(far, 1.0), s.zw * select(1.0, 0.8, far > 1.0));`; } },
      { to: 'k', prec: 'f32', size: [1, 1], body: (c) => `${touch(c)}  return vec4f(at, on, mix(held, was.w, exp(-U.dt * 12.0)));` },
      // The sheet says where the rubber at a place came from; what moves with it wants to know where a place goes to. So
      // for every place at rest: look for the spot whose rubber came from there.
      { to: 'f', prec: 'f32', size: [W, H], body: (c) => { c.read(c.grid); const s = sheet(c); return `  let rest: vec2f = (vec2f(c) + 0.5) / vec2f(${W}.0, ${H}.0) * vec2f(${wide}, 1.0);
  let e: f32 = 1.0 / ${H}.0;
  var p: vec2f = rest + ${s}(rest).xy * 0.5;
  for (var i: i32 = 0; i < 14; i++) {
    let u: vec2f = ${s}(p).xy;
    let gx: vec2f = (${s}(p + vec2f(e, 0.0)).xy - ${s}(p - vec2f(e, 0.0)).xy) / (2.0 * e);
    let gy: vec2f = (${s}(p + vec2f(0.0, e)).xy - ${s}(p - vec2f(0.0, e)).xy) / (2.0 * e);
    let miss: vec2f = p - u - rest;
    let area: f32 = max((1.0 - gx.x) * (1.0 - gy.y) - gx.y * gy.x, 0.06);
    let way: vec2f = vec2f((1.0 - gy.y) * miss.x + gy.x * miss.y, gx.y * miss.x + (1.0 - gx.x) * miss.y) / area;
    p = p - way * min(1.0, 0.08 / max(length(way), 0.000001));
  }
  return vec4f(p - rest, 0.0, 0.0);`; } }];
    },
  },
  out: {
    out: (c) => {
      const s = smooth(c), one = `U.view / U.render / U.cell`;
      return `  let k: f32 = U.view.y / U.cell; // cells in the height of the canvas
  let u: vec2f = ${s}(p).xy;
  let dx: vec2f = ${s}(p + vec2f(1.0, 0.0)).xy - u;
  let dy: vec2f = ${s}(p + vec2f(0.0, 1.0)).xy - u;
  let px: vec2f = ${one} * 0.25;
  let a: vec2f = vec2f(px.x, 0.0) - dx * k * px.x; // where a quarter of a pixel goes on the sheet
  let b: vec2f = vec2f(0.0, px.y) - dy * k * px.y;
  let at: vec2f = p - u * k;
  return (${c.in('source', 'at - a - b')} + ${c.in('source', 'at + a - b')} + ${c.in('source', 'at - a + b')} + ${c.in('source', 'at + a + b')}) * 0.25;`;
    },
    move: (c) => `  return vec4f(${smooth(c, '_f')}(p).xy * U.view.y, 0.0, 0.0);`,
    // How much longer the rubber is in the way it is pulled most, for the whole sheet: 1 is 1.6 times as long or more.
    strain: (c) => c.choice('gives') === 'the whole sheet' ? pulledMost(c) : `  return vec4f(clamp(length(${smooth(c)}(p).xy) / max(${c.u('most')} * 0.01, 0.001), 0.0, 1.0));`,
    grow: (c) => { const s = smooth(c); return `  let k: f32 = U.view.y / U.cell;
  let u: vec2f = ${s}(p).xy;
  let dx: vec2f = (${s}(p + vec2f(1.0, 0.0)).xy - u) * k;
  let dy: vec2f = (${s}(p + vec2f(0.0, 1.0)).xy - u) * k;
  return vec4f(1.0 / sqrt(max((1.0 - dx.x) * (1.0 - dy.y) - dx.y * dy.x, 0.06)));`; },
  },
  uses: ['words you can pull out of shape', 'a photo that gives way under a finger'],
};

// The steps for "the whole sheet": what the pointer holds, the rubber itself, and the same seen from the picture.
const REACH = 4; // cells to the points a point is tied to: a wave may not go further than that in a step
const whole = (touch) => [
  // Cell 0: the pointer, a little smoothed, how much of a grip it has, and whether it held. Cell 1: where it took hold, and whether it was there.
  { to: 'k', prec: 'f32', size: [2, 1], body: (c) => `${touch(c)}  let more: vec4f = ${c.grid}_kRaw(vec2i(1, 0));
  let dt: f32 = U.dt;
  let there: bool = on > 0.5;
  let comes: bool = there && more.z < 0.5;
  let goes: bool = was.w > 0.5 && held <= 0.5;
  let hand: vec2f = select(select(was.xy, mix(was.xy, at, 1.0 - exp(-26.0 * dt)), there), at, comes);
  // It takes hold softly, and firmly when it is pressed. Let go, it starts again from nothing, so the sheet is free to swing.
  let grip: f32 = select(mix(was.z, on, 1.0 - exp(-dt * select(5.0, mix(2.6, 9.0, held), there))), 0.0, comes || goes);
  // The sheet slips out from under a pointer that only passes, not from one that holds.
  let hold: vec2f = select(mix(more.xy, hand, (1.0 - exp(-dt / 0.5)) * (1.0 - held)), hand, comes || goes);
  return select(vec4f(hand, grip, held), vec4f(hold, on, 0.0), c.x == 1);` },
  // Per point of the sheet: how far it is from its place (x, y) and how fast it goes (z, w).
  { to: 'f', prec: 'f32', size: [W, H], body: (c) => { c.read(`${c.grid}_k`); const g = `${c.grid}_f`, near = (x, y) => `${g}Raw(clamp(c + vec2i(${x}, ${y}), vec2i(0), vec2i(${W - 1}, ${H - 1})))`; return `  let hand: vec4f = ${c.grid}_kRaw(vec2i(0, 0));
  let from0: vec2f = ${c.grid}_kRaw(vec2i(1, 0)).xy;
  let rest: vec2f = (vec2f(c) + 0.5) / vec2f(${W}.0, ${H}.0) * vec2f(${wide}, 1.0);
  let dt: f32 = U.dt;
  let s: vec4f = ${near(0, 0)};
  // Further than "most" goes slower and slower instead of stopping at once.
  var pull: vec2f = hand.xy - from0;
  let most: f32 = max(${c.u('most')} * 0.01, 0.001);
  pull = pull / sqrt(1.0 + dot(pull, pull) / (most * most));
  let r: f32 = max(${c.u('radius')} * 0.005, 0.0025);
  let part: f32 = max(r, length(vec2f(r * 0.75, length(pull) * 1.28)));
  let d: vec2f = rest - from0;
  let w: f32 = hand.z * exp(-dot(d, d) / (2.0 * part * part));
  let goal: vec2f = (pull * mix(sqrt(clamp(${c.u('pull')}, 0.0, 1.0)), 1.0, hand.w) + d * ${c.u('swell')} * 0.62) * w;
  // Its own spring, stiffer in the hand.
  let free: f32 = 5.0 / max(${c.u('time')}, 0.05);
  let k: f32 = mix(free * free, max(free * free, 210.0), w);
  let damp: f32 = mix(2.0 * free * (1.0 - 0.92 * clamp(${c.u('bounce')}, 0.0, 1.0)), 23.0, w);
  let x1: vec4f = ${near(REACH, 0)};
  let x0: vec4f = ${near(-REACH, 0)};
  let y1: vec4f = ${near(0, REACH)};
  let y0: vec4f = ${near(0, -REACH)};
  let speed: f32 = clamp(${c.u('waves')}, 0.0, 1.0) * 1.25 * ${H}.0 / ${REACH}.0; // points it goes on in a second
  var v: vec2f = (s.zw + dt * (k * (goal - s.xy) + speed * speed * (x1.xy + x0.xy + y1.xy + y0.xy - 4.0 * s.xy))) / (1.0 + damp * dt + k * dt * dt);
  // The points in between go along, or they would each belong to a sheet of their own.
  let mean: vec4f = (${near(1, 0)} + ${near(-1, 0)} + ${near(0, 1)} + ${near(0, -1)}) * 0.25;
  v = mix(v, mean.zw, 0.1);
  return vec4f(mix(s.xy, mean.xy, 0.02) + v * dt, v);`; } },
  // What lies at a place of the picture, and how far that has come.
  { to: '', prec: 'f32', size: [W, H], body: (c) => { c.read(`${c.grid}_f`); const s = sheet(c, '_f'); return `  let p: vec2f = (vec2f(c) + 0.5) / vec2f(${W}.0, ${H}.0) * vec2f(${wide}, 1.0);
  let e: f32 = 1.0 / ${H}.0;
  var q: vec2f = p - ${s}(p).xy * 0.5;
  for (var i: i32 = 0; i < 14; i++) {
    let gx: vec2f = (${s}(q + vec2f(e, 0.0)).xy - ${s}(q - vec2f(e, 0.0)).xy) / (2.0 * e);
    let gy: vec2f = (${s}(q + vec2f(0.0, e)).xy - ${s}(q - vec2f(0.0, e)).xy) / (2.0 * e);
    let miss: vec2f = q + ${s}(q).xy - p;
    let area: f32 = max((1.0 + gx.x) * (1.0 + gy.y) - gx.y * gy.x, 0.06);
    let way: vec2f = vec2f((1.0 + gy.y) * miss.x - gy.x * miss.y, (1.0 + gx.x) * miss.y - gx.y * miss.x) / area;
    q = q - way * min(1.0, 0.08 / max(length(way), 0.000001));
  }
  return vec4f(p - q, 0.0, 0.0);`; } }];
const pulledMost = (c) => { const s = smooth(c); return `  let k: f32 = U.view.y / U.cell;
  let u: vec2f = ${s}(p).xy;
  let dx: vec2f = (${s}(p + vec2f(1.0, 0.0)).xy - u) * k;
  let dy: vec2f = (${s}(p + vec2f(0.0, 1.0)).xy - u) * k;
  let a: f32 = 1.0 - dx.x;
  let d: f32 = 1.0 - dy.y;
  let sum: f32 = a * a + d * d + dx.y * dx.y + dy.x * dy.x;
  let area: f32 = a * d - dx.y * dy.x;
  let least: f32 = sqrt(max(0.5 * (sum - sqrt(max(sum * sum - 4.0 * area * area, 0.0))), 0.0025));
  return vec4f(clamp((1.0 / least - 1.0) / 0.6, 0.0, 1.0));`; };

// The sheet at a place in heights of the canvas, between its points; at the edge it goes on as it is.
const sheet = (c, part = '') => c.fn('sheet' + part, 'vec4f', () => {
  const g = c.grid + part;
  return `  let q: vec2f = p / vec2f(${wide}, 1.0) * vec2f(${W}.0, ${H}.0) - 0.5;
  let a: vec2i = vec2i(floor(q));
  let f: vec2f = fract(q);
  let last: vec2i = vec2i(${W - 1}, ${H - 1});
  return mix(mix(${g}Raw(clamp(a, vec2i(0), last)), ${g}Raw(clamp(a + vec2i(1, 0), vec2i(0), last)), f.x),
    mix(${g}Raw(clamp(a + vec2i(0, 1), vec2i(0), last)), ${g}Raw(clamp(a + vec2i(1, 1), vec2i(0), last)), f.x), f.y);`;
});
// The same at a place of the picture (p in cells), as a bend without corners: straight pieces would show in the letters.
const smooth = (c, part = '') => c.fn('smooth' + part, 'vec4f', () => {
  const g = c.grid + part; c.read(g);
  return `  let q: vec2f = p * U.cell / U.view * vec2f(${W}.0, ${H}.0) - 0.5;
  let a: vec2i = vec2i(floor(q));
  let f: vec2f = fract(q);
  let last: vec2i = vec2i(${W - 1}, ${H - 1});
  let g: vec2f = 1.0 - f;
  let w0: vec2f = g * g * g / 6.0;
  let w1: vec2f = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  let w2: vec2f = (4.0 - 6.0 * g * g + 3.0 * g * g * g) / 6.0;
  let w3: vec2f = f * f * f / 6.0;
  var sum: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < 4; j++) {
    let wy: f32 = select(select(w3.y, w2.y, j == 2), select(w1.y, w0.y, j == 0), j < 2);
    for (var i: i32 = 0; i < 4; i++) {
      let wx: f32 = select(select(w3.x, w2.x, i == 2), select(w1.x, w0.x, i == 0), i < 2);
      sum = sum + ${g}Raw(clamp(a + vec2i(i - 1, j - 1), vec2i(0), last)) * wx * wy;
    }
  }
  return sum;`;
});
