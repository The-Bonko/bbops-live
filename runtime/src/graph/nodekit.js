// bbops live — what the nodes of the library share: the small pieces of kernel text and the helpers that more than
// one node is written with. nodes.js puts the library together and hands these on, so import them from there.

import { SWAP, picks, picked, swapped } from './walk.js';
import { pinOf, inBlock } from './layout.js';
import { MOST_POINTS, MOST_NUMBERS, DEFAULT_POINTS, METHODS } from './blendspace.js';
import { CORNERS } from './shapes.js';
import { SHORT, UNIT } from './box.js';
import { TYPE_ROWS } from './type.js';
import { bent } from './typeaxes.js';
import { bends } from './nodes.js'; // (used inside functions only: nodes.js is not done when this file loads)

// How wide an edge is. "screen": one pixel of the picture, worked out from how fast the distance changes on the screen,
// so it stays one pixel after a Transform, a Warp or a Polar that makes it larger or smaller. "soft": one CSS pixel
// of its own space, as before version 2 (2 or 3 pixels of a sharp screen, and wider after a Transform that enlarges).
export const EDGES = { hidden: true, v: 'screen', choice: ['screen', 'soft'], help: 'how wide the edge is: one pixel of the screen, or one CSS pixel as in a graph made before' };

// The house style (brand kit 05): what a node made in the editor starts with, so new work is on brand. It goes in
// "fresh", so a graph made before keeps the values it had (fresh is only written into a new node). Ink, lavender, lime,
// and orange and blue as working colours; Anybody is the type (textfit.js knows where its file is).
export const HOUSE = { ink: [0.0314, 0.0353, 0.0431], ground: [0.9255, 0.8863, 0.9216], lime: [0.8667, 1, 0.4588], orange: [1, 0.3608, 0.2], blue: [0.2314, 0.3569, 1], font: 'Anybody, system-ui, sans-serif' };
export const UNREACHED = '1000000.0'; // a distance nothing has reached yet
// A node that works on a time takes the seconds of every point, as a Stagger writes them ("gives: seconds").
// How far a point moves, in cells: in pixels, or in parts of its own size ("unit"). The size of a point is half its height.
// "% of canvas" counts in parts of the canvas height (like the % of a Transform), so the same graph looks the same at any resolution.
export const farOf = (c, k, size = 'q.size') => ({ 'own size': `(${c.u(k)} * U.cell * 0.02 * ${size})`, '% of canvas': `(${c.u(k)} * U.cell * 0.01 * U.grid.y)` }[c.choice('unit')] || c.u(k));
// A letter that bends (the number "bend" of its point) or is pulled along ("move"), see typeaxes.js, is made of so many squares.
export const bendy = (c) => (c.wired('move') ? [c.given('bend') ? 24 : 12, 6] : c.given('bend') ? [48, 1] : null);
// A Render Type that only shows its letters inside the line they came from ("clip"). Not with a "fill": that needs the same room.
export const clipped = (c) => c.choice('clip') === 'line' && !c.given('fill');
export const fineType = (c) => (c.choice('grid') === 'fine' ? { twice: true } : null); // the picture of a Render Type, two cells along each side of a pixel
export const VARIES = ['weight', 'width', 'both']; // what a letter of a Render Type can have of its own (typeaxes.js)
// What the page reads of a Render Type: where its letters stand.
// Where a letter (a word, a line) stands beside its point: "stand" of a Render Type. grow is there, and sizes: half
// the height of the letters and half the width of this one. It makes "beside", in pixels, before the turn of the point.
export const STANDS = { 'on it': null, 'right of it': ['room.x + own.x', '0.0'], 'left of it': ['0.0 - room.x - own.x', '0.0'], 'above it': ['0.0', '0.0 - room.y - own.y'], 'below it': ['0.0', 'room.y + own.y'],
  'on its corner': ['own.x - room.x - gap', '0.0 - room.y - own.y'], 'inside it': ['0.0', '0.0'] };
export const stands = (c) => c.choice('vary') === 'off' && !!STANDS[c.choice('stand')];
export const standing = (c, sizes) => (!stands(c) ? '' : `  let letters: vec2f = ${sizes};
  let room: vec2f = vec2f(${c.given('width') ? `q.${c.given('width')} * 0.5` : 'q.size * U.cell'}, ${c.given('height') ? `q.${c.given('height')} * 0.5` : 'q.size * U.cell'}); // half the size of what it stands at
${c.choice('stand') === 'inside it' ? `  grow = select(0.0, min(room.x / max(letters.y, 0.000001), room.y / max(letters.x, 0.000001)) * ${c.u('scale')}, q.size > 0.0);
` : ''}  let gap: f32 = ${c.u('gap')} * letters.x * 2.0 * grow;
  let own: vec2f = vec2f(letters.y, letters.x) * grow + gap;
  let beside: vec2f = vec2f(${STANDS[c.choice('stand')].join(', ')});
`);
// "lies: in its plane": the letter lies in the plane of its point, across its normal, upright along the down of the
// world (of the Camera when one looks: it turns the normal and that down along, see "carries" of the Camera), and turned in
// that plane by the turn of the point. lax: the way across the letter and the way down it, as they are seen in the picture
// (shorter when the letter is seen from the side, mirrored from behind). A point without a normal stands upright.
export const flatType = (c) => c.choice('lies') === 'in its plane' && !VARIES.includes(c.choice('vary'));
export const lieAxes = (c) => `  var lh: vec3f = vec3f(1.0, 0.0, 0.0);
  var lv: vec3f = vec3f(0.0, 1.0, 0.0);
  if (dot(q.nrm, q.nrm) > 0.00000001) {
    let ln: vec3f = normalize(q.nrm);
    let lx: vec3f = cross(${c.choice('seen') === 'camera' ? 'q.axes' : 'vec3f(0.0, 1.0, 0.0)'}, ln);
    if (dot(lx, lx) > 0.00000001) { lh = normalize(lx); } else { lh = normalize(vec3f(1.0, 0.0, 0.0) - ln * ln.x + vec3f(0.0, 0.0000001, 0.0)); }
    lv = cross(ln, lh);
  }
  let lc: f32 = cos(q.turn);
  let ls: f32 = sin(q.turn);
  let lax: vec4f = vec4f((lh * lc + lv * ls).xy, (lv * lc - lh * ls).xy);
`;
// "numbers" of a Render Type: the numbers of a point its card gets as CSS variables (type.js), in a row of their own
// behind the others. Without them the rows are what they were.
export const cardNumbers = (text) => String(text ?? '').split(/[\s,]+/).filter((k) => /^[A-Za-z_]\w*$/.test(k)).slice(0, 4);
// "which rank: by a wire" (a budget of cards): the number that says which column counts rides along in that row, as its
// fourth (so "numbers" has three then).
export const RANK_WIRE = 'by a wire';
const rankWired = (c) => c.choice('whichrank') === RANK_WIRE;
const numbered = (c) => { const names = cardNumbers(c.choice('numbers')); return rankWired(c) ? [names[0], names[1], names[2], RANK_WIRE] : names; };
export const rowsEach = (c) => (flatType(c) ? 3 : 2) + (numbered(c).length ? 1 : 0);
export const typeRow = (c) => (numbered(c).length ? { to: 'row', prec: 'f32', size: [256, TYPE_ROWS * rowsEach(c)], body: rowBody(flatType(c) ? 3 : 2, numbered(c)) } : flatType(c) ? TYPE_ROW_FLAT : TYPE_ROW);
const rowBody = (r, extra = []) => (c) => {
    const t = c.type();
    if (!t) return '  return vec4f(0.0);';
    const g = t.rows(), varies = VARIES.includes(c.choice('vary')); // (then it has another table)
    if (extra.length) {
      const R = r + 1, plain = rowBody(r)(c).replace(/c\.y \/ \d/, 'cy / ' + r).replace(/c\.y % /g, 'cy % ');
      return `  let cy: i32 = (c.y / ${R}) * ${r} + min(c.y % ${R}, ${r - 1});
  if (c.y % ${R} == ${r}) {
    let q: Point = ${c.pts('points')}(u32((c.y / ${R}) * 256 + c.x));
    return vec4f(${[0, 1, 2, 3].map((k) => (extra[k] === RANK_WIRE ? c.u('rankpick') : extra[k] ? c.own(extra[k]) : '0.0')).join(', ')});
  } // (the last row of a point: the numbers its card gets as variables)
${plain}`;
    }
    return `  let i: u32 = u32((c.y / ${r}) * 256 + c.x);
  let q: Point = ${c.pts('points')}(i);${r === 3 ? `
  if (c.y % 3 == 2) {
${lieAxes(c)}    return lax;
  } // (the third row of a letter that lies in its plane: its axes in the picture, for the matrix of its HTML letter)` : ''}
${c.given(SWAP) || t.back || picks(c) ? `  let n: u32 = u32(max(${t.n}, 0.0) + 0.5);
  var k: u32 = ${t.row('i')} % max(n, 1u);
${picked(c)}${swapped(c)}  if (c.y % ${r} == 1) { return vec4f(q.col.rgb, clamp(q.col.a, 0.0, 1.0) + ${t.back || picks(c) ? '2.0 * f32(k + 1u)' : 'select(0.0, 2.0 * f32(k + 1u), swap >= 1.0)'}); } // (which letter it shows goes along with the cover)` : `  if (c.y % ${r} == 1) { return q.col; }
  let k: u32 = i % max(u32(max(${t.n}, 0.0) + 0.5), 1u);`}
  let rest: f32 = ${g}Raw(vec2i(i32(k % 256u), i32(k / 256u) * ${varies ? '2' : '3'} + 2)).x;
${stands(c) ? `  var grow: f32 = q.size * U.cell / max(rest, 0.000001) * ${c.u('scale')};
${standing(c, `${g}Raw(vec2i(i32(k % 256u), i32(k / 256u) * 3 + 2)).xy`)}${picks(c) ? '  if (chosen < 0.0) { grow = 0.0; }\n' : ''}  return vec4f(q.pos.xy * U.cell + vec2f(beside.x * cos(q.turn) - beside.y * sin(q.turn), beside.x * sin(q.turn) + beside.y * cos(q.turn)), q.turn, grow);`
    : `  return vec4f(q.pos.xy * U.cell, q.turn, q.size * U.cell / max(rest, 0.000001) * ${c.u('scale')}${picks(c) ? ' * select(1.0, 0.0, chosen < 0.0)' : ''});`}`;
};
export const TYPE_ROW = { to: 'row', prec: 'f32', size: [256, TYPE_ROWS * 2], body: rowBody(2) };
const TYPE_ROW_FLAT = { to: 'row', prec: 'f32', size: [256, TYPE_ROWS * 3], body: rowBody(3) };
// A Trail stamps what it sees once a step. A letter that moves many pixels in a step would leave steps along its way, so
// a Render Type that a Trail reads draws a second picture: the letters in up to SWEEP places between the step before
// (what "row" still holds) and now, one every SWEEP_APART pixels. A jump of more than a fifth of the picture is none.
export const SWEEP = 12, SWEEP_APART = '1.5';
export const sweeping = (c, main, row) => (!c.swept ? [...main, row] : [...main, {
  ...main[0], to: 'sw', per: SWEEP, blend: () => 'max',
  splat: (c) => {
    if (!c.type()) return main[0].splat(c);
    c.read(`${c.grid}_row`);
    const here = `  let step: u32 = i % ${SWEEP}u;
  let before: vec4f = ${c.grid}_rowRaw(vec2i(i32((i / ${SWEEP}u) % 256u), i32((i / ${SWEEP}u) / 256u) * ${rowsEach(c)}));
  let anchor: vec2f = q.pos.xy * U.cell${stands(c) ? ' + vec2f(beside.x * cos(q.turn) - beside.y * sin(q.turn), beside.x * sin(q.turn) + beside.y * cos(q.turn))' : ''};
  let way: vec2f = before.xy - anchor;
  let size: f32 = select(1.0, before.w / max(grow, 0.000001), before.w > 0.0);
  let far: f32 = length(way) + abs(1.0 - size) * q.size * U.cell;
  let moved: bool = before.w > 0.0 && far < U.view.x * 0.2;
  var steps: u32 = 1u;
  if (moved) { steps = u32(clamp(ceil(far / ${SWEEP_APART}), 1.0, ${SWEEP}.0)); }
  let left: f32 = select(0.0, 1.0 - f32(min(step + 1u, steps)) / f32(steps), moved);
  to = anchor + (to - anchor) * mix(1.0, size, left) + way * left;
`;
    // (every place of a letter is the same letter: "i" of the plain picture is i / SWEEP here)
    return main[0].splat(c, '/*sweep*/').replace(/\bi\b/g, `(i / ${SWEEP}u)`).replace('let to: vec2f', 'var to: vec2f').replace('/*sweep*/', () => here);
  },
}, row]);
export const PER_TIME = { on: 'name', name: 't', to: 'size', time: true };
export const NO_EVENT = 'vec4f(1000000.0)'; // an age: it has never happened
// One number that stays between steps: a grid 32 times coarser than the canvas
// in which every cell holds the same four numbers (read with Raw(vec2i(0))).
export const MEMO = { prec: 'f32', scale: 32 };
// Something happened since the last step. An event is the age of the last one
// (it falls back to 0 when a new one comes: Pointer click, Key age, Trigger age);
// a level is a number that crosses 0.5 on its way up. prev is what it was.
export const fires = (c, now, prev) => (c.choice('mode') === 'level' ? `(${now} > 0.5 && ${prev} <= 0.5)` : `(${now} < ${prev})`);
// The parameters of Wave, which the small nodes inside it share.
export const WAVE = {
  speed: { v: 190, min: 20, max: 800, help: 'pixels per second' },
  period: { v: 4.5, min: 0, max: 15, help: 'seconds between waves (without "age"); at 0 it never stops: wave after wave, for as long as it runs' },
  reach: { v: 1100, min: 100, max: 4000, help: 'distance over which a wave fades' },
  front: { v: 0.16, min: 0.02, max: 2, help: 'seconds the bright edge lasts' },
  trail: { v: 1.6, min: 0.1, max: 8, help: 'seconds the glow behind it lasts' },
  bands: { v: 3, min: 0, max: 10, help: 'bands per second behind the front' },
  bandMix: { v: 0.85, min: 0, max: 1, help: 'how strong the bands are' },
};
// Four waves of a series count. The oldest fades out in the time it takes the next one to leave, so none is
// ever gone at once. The kernel of Wave and the small nodes inside it share this line.
export const WAVE_GOES = (period) => `1.0 - smoothstep(0.0, 1.0, U.time / ${period} - floor(U.time / ${period}))`;
// With "period" at 0 the source never stops. One wave then goes on for good: its front comes back every HELD_SPAN
// seconds (as often as the simulated Wave goes up and down), its trail keeps its bands and does not die away.
// Wave clock says so to the small nodes behind it with HELD as the age of the fourth wave.
export const HELD = '-60000.0', IS_HELD = 'a.w <= -50000.0';
export const HELD_SPAN = (front) => `max(4.0 * ${front}, 0.15)`;
// The knobs of Button, which the small nodes inside it share.
export const BUTTON = {
  glide: { v: 0.25, min: 0.05, max: 5, help: 'seconds for "hover" to glide to 0 or 1' },
  spring: { v: 0.35, min: 0.05, max: 5, help: 'about how many seconds "on" takes to swing to its new place' },
  bounce: { v: 0.6, min: 0, max: 1, help: '0 arrives without swinging, 1 swings for a long time' },
};
// The knobs of Smoke.
export const SMOKE = {
  amount: { v: 2.2, min: 0, max: 10, help: 'how much smoke the source gives' },
  fade: { v: 7, min: 0.2, max: 30, help: 'seconds before it has faded' },
  blow: { tab: 'Push', v: 1.2, min: -10, max: 10, help: 'how hard the source blows; below 0 it draws in' },
  rise: { v: 150, min: -600, max: 600, help: 'how hard warm smoke rises; below 0 it sinks, like fog' },
  curl: { v: 260, min: 0, max: 1000, help: 'how much it curls' },
  stir: { tab: 'Push', v: 0.6, min: 0, max: 3, help: 'how hard the pointer drags it along; 0 is not at all' },
};
export const BUTTON_KNOBS = Object.entries(BUTTON).map(([name, p]) => ({ name, ...p }));
export const WAVE_KNOBS = Object.entries(WAVE).map(([name, p]) => ({ name, ...p }));

// A place and a size given in parts of the canvas, as the kernel needs them.
export const SPOT = (c) => `vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid`; // in cells
export const TURN = (c, v, deg) => `  let ang: f32 = ${deg} * 0.01745329;
  let cs: vec2f = vec2f(cos(ang), sin(ang));
  let q: vec2f = vec2f(${v}.x * cs.x + ${v}.y * cs.y, ${v}.y * cs.x - ${v}.x * cs.y);
`;

// The stops of a ramp, written out: leaves the colour at t in "col". Shared by
// the Colour ramp of older graphs and by Ramp.
export const RAMP_WAYS = ['linear', 'smooth', 'ease in', 'ease out', 'constant'];
export const RAMP_MAX = 24; // the most stops of a Ramp
export const upTo = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
export const RAMP_STOPS = {
  interpolation: { v: 'linear', choice: RAMP_WAYS, help: '"linear" is a straight blend, "smooth" eases in and out of every colour, "ease in" starts slow, "ease out" ends slow, "constant" holds a colour until the next stop' },
};
// With a name in "cover" it leaves the coverage (the alpha of the stops) there as well.
// free: the first and the last stop have a place of their own (at0, atHigh) instead of 0 and 1;
// before the first and after the last the colour holds.
export function rampStops(c, t, cover = '', free = false) {
  const end = free ? c.u('atHigh') : '1.0';
  const n = +c.choice('stops') || 2, all = c.choice('interpolation');
  let seg = 0; // the stretch being written: from stop seg to the next one
  const ease = (f) => {
    const own = c.choice('ease' + seg++), mode = own && own !== 'auto' ? own : all;
    return { smooth: `smoothstep(0.0, 1.0, ${f})`, 'ease in': `${f} * ${f}`, 'ease out': `${f} * (2.0 - ${f})`, constant: `step(1.0, ${f})` }[mode] || f;
  };
  // From stop to stop: each colour takes over from the one before it,
  // between the position of that one and its own.
  let code = `  let t: f32 = ${t};\n  var col: vec3f = ${c.u('low')};\n  var last: f32 = ${free ? c.u('at0') : '0.0'};\n` + (cover ? `  var ${cover}: f32 = ${c.u('alpha0')};\n` : '');
  const to = (colour, alpha, f) => { const e = ease(f); return `  col = mix(col, ${c.u(colour)}, ${e});\n` + (cover ? `  ${cover} = mix(${cover}, ${c.u(alpha)}, ${e});\n` : ''); };
  for (let i = 1; i <= n - 2; i++) {
    code += `  let at${i}: f32 = max(${c.u('at' + i)}, last);\n${to('colour' + i, 'alpha' + i, `clamp((t - last) / max(at${i} - last, 0.0001), 0.0, 1.0)`)}  last = at${i};\n`;
  }
  return code + to('high', 'alphaHigh', `clamp((t - last) / max(${end} - last, 0.0001), 0.0, 1.0)`);
}

export const SHAPES = {
  // d: signed distance to the edge in CSS pixels, negative inside. h: half the size.
  circle: '  let d: f32 = (length(q / max(h, vec2f(0.01))) - 1.0) * min(h.x, h.y);',
  box: `  let r: f32 = clamp(${'ROUND'}, 0.0, 1.0) * min(h.x, h.y);
  let e: vec2f = abs(q) - h + r;
  let d: f32 = length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r;`,
  ring: `  let d: f32 = abs((length(q / max(h, vec2f(0.01))) - 1.0) * min(h.x, h.y)) - ${'LINE'} * 0.5;`,
  line: `  let d: f32 = max(abs(q.y) - ${'LINE'} * 0.5, abs(q.x) - h.x);`,
};
export { FIELD_AT } from './fieldat.js'; // (in a file of its own, so volume.js and shade.js can take it without a loop of imports)
// ------------------------------------------------------------------ Falloff
// An older Falloff (none of what came with Edge, Rings, Grow, "with" and the eases) writes the kernel it always wrote,
// to the letter, so older graphs keep their checksums.
export const FALLOFF_NEW = ['round', 'offset', 'strength', 'grow', 'start'];
export const falloffPlain = (c) => c.choice('in') !== 'space' && c.choice('ease') === 'linear' && c.choice('edge') === 'off' && c.choice('rings') === 'off' && !c.wired('with') && !FALLOFF_NEW.some((k) => c.has(k));
export const falloffCentre = (c) => (c.wired('pos') ? `(${c.in('pos', 'U.grid * 0.5')}.xy * U.grid)` : `vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid`);
export function falloffOld(c) {
  if (c.wired('distance')) return (c.choice('invert') === 'on' ? '  return vec4f(1.0) - vec4f(pow(' : '  return vec4f(pow(') + `clamp(1.0 - ${c.in('distance')}.x / max(${c.u('reach')}, 0.01), 0.0, 1.0), ${c.u('curve')}));`;
  return `  let v: vec2f = (p - ${falloffCentre(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = max(vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y, vec2f(0.5));
${c.choice('shape') === 'linear' ? '  let d: f32 = q.x;' : SHAPES[c.choice('shape') === 'box' ? 'box' : 'circle'].replace('ROUND', '0.0')}
  let near: f32 = pow(clamp(1.0 - d / max(${c.u('reach')}, 0.01), 0.0, 1.0), ${c.u('curve')});
  return vec4f(${c.choice('invert') === 'on' ? '1.0 - ' : ''}near);`;
}
// The noise of Edge at p, between 0 and 1.
export const falloffNoise = (c) => { c.lib('noises'); return `snoise(vec3f(p * U.cell / max(${c.u('size')}, 0.5), U.time * ${c.u('evolve')} + 0.5))`; };
// How far p is from the edge, in pixels, below 0 inside: of the shape, or of the "distance" wired in; with the offset,
// the growth and a ragged edge in it. A function, so "direction" can ask it at the places around.
// In space, the same at a place x (a vec3f), so that "direction" can ask the places around it in x, y and z.
export function falloffDist3(c) {
  return c.fn('dist3', 'f32', () => {
    let s = falloffSpace(c, 'x');
    if (c.has('offset')) s += `  d = d - ${c.u('offset')};\n`;
    if (c.has('grow')) s += `  d = d - ${c.u('grow')} * max(U.time - ${c.has('start') ? c.u('start') : '0.0'}, 0.0);\n`;
    if (c.choice('edge') === 'ragged') s += `  d = d + (${falloffNoise(c)} - 0.5) * 2.0 * ${c.u('amount')} * ${c.u('size')};\n`;
    return s + '  return d;';
  }, ', x: vec3f');
}
export function falloffDist(c) {
  return c.fn('dist', 'f32', () => {
    let s = '';
    if (c.wired('distance')) s += `  var d: f32 = ${c.in('distance')}.x;\n`;
    else if (c.choice('in') === 'space') s += falloffSpace(c);
    else {
      const shape = c.choice('shape');
      s += `  let v: vec2f = (p - ${falloffCentre(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = max(vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y, vec2f(0.5));
${shape === 'linear' ? '  let d0: f32 = q.x;' : SHAPES[shape === 'box' ? 'box' : 'circle'].replace('ROUND', c.has('round') ? c.u('round') : '0.0').replace('let d: f32', 'let d0: f32')}
  var d: f32 = d0;
`;
    }
    if (c.has('offset')) s += `  d = d - ${c.u('offset')};\n`;
    if (c.has('grow')) s += `  d = d - ${c.u('grow')} * max(U.time - ${c.has('start') ? c.u('start') : '0.0'}, 0.0);\n`;
    if (c.choice('edge') === 'ragged') s += `  d = d + (${falloffNoise(c)} - 0.5) * 2.0 * ${c.u('amount')} * ${c.u('size')};\n`;
    return s + '  return d;';
  });
}
// A Falloff in space: how far the place a reader asks for (a point, a place in a volume; on a picture its pixel on the
// plane of the canvas) is from a sphere, a box or a wipe that stands in space, in pixels. z is towards you.
function falloffSpace(c, at = c.space3()) {
  const solid = c.choice('solid');
  let s = `  let v3: vec3f = (${at} - vec3f(${falloffCentre(c)}, ${c.u('z')} * 0.01 * U.grid.y)) * U.cell;
${TURN(c, 'v3', c.u('turn'))}  let q3: vec3f = vec3f(q, v3.z);
`;
  // (a volume: its own distance, in cells, as pixels; where it stands is its own)
  if (solid === 'volume') return s + `  let d0: f32 = ${c.wired('volume') ? `${c.vol('volume')}(${at}).x * U.cell` : '1000000.0'};
  var d: f32 = d0;
`;
  if (solid === 'wipe') return s + `  let up: f32 = ${c.u('tilt')} * 0.01745329;
  let d0: f32 = dot(q3, vec3f(cos(up), 0.0, sin(up)));
  var d: f32 = d0;
`;
  s += `  let h3: vec3f = max(vec3f(${c.u('width')}, ${c.u('height')}, ${c.u('depth')}) * 0.005 * U.view.y, vec3f(0.5));
`;
  if (solid === 'box') return s + `  let r: f32 = clamp(${c.has('round') ? c.u('round') : '0.0'}, 0.0, 1.0) * min(h3.x, min(h3.y, h3.z));
  let e: vec3f = abs(q3) - h3 + r;
  let d0: f32 = length(max(e, vec3f(0.0))) + min(max(e.x, max(e.y, e.z)), 0.0) - r;
  var d: f32 = d0;
`;
  return s + `  let d0: f32 = (length(q3 / h3) - 1.0) * min(h3.x, min(h3.y, h3.z));
  var d: f32 = d0;
`;
}
export const FALLOFF_EASE = { smooth: 't * t * (3.0 - 2.0 * t)', smoother: 't * t * t * (t * (t * 6.0 - 15.0) + 10.0)', 'ease in': 't * t', 'ease out': 't * (2.0 - t)' };
export const FALLOFF_RINGS = { sine: '0.5 + 0.5 * cos(ph * 6.2831853)', triangle: 'abs(ph * 2.0 - 1.0)', saw: '1.0 - ph', pulse: '1.0 - step(0.5, ph)' };
export const FALLOFF_WITH = { multiply: 'o * t', max: 'max(o, t)', add: 'min(o + t, 1.0)', subtract: 'max(o - t, 0.0)', min: 'min(o, t)' };
export function falloffNew(c) {
  const ease = FALLOFF_EASE[c.choice('ease')], edge = c.choice('edge'), rings = FALLOFF_RINGS[c.choice('rings')];
  let s = `  let d: f32 = ${falloffDist(c)}(p);
  var t: f32 = clamp(1.0 - d / max(${c.u('reach')}, 0.01), 0.0, 1.0);
`;
  if (ease) s += `  t = ${ease};\n`;
  s += `  t = pow(t, ${c.u('curve')});\n`;
  if (edge === 'multiply') s += `  t = t * mix(1.0, ${falloffNoise(c)}, ${c.u('amount')});\n`;
  if (edge === 'add') s += `  t = clamp(t + (${falloffNoise(c)} - 0.5) * 2.0 * ${c.u('amount')}, 0.0, 1.0);\n`;
  if (rings) s += `  let ph: f32 = fract(d / max(${c.u('wavelength')}, 0.5) - U.time * ${c.u('speed')});
  let w: f32 = ${rings};
  t = ${c.choice('area') === 'everywhere' ? 'w' : 't * w'};
`;
  if (c.has('strength')) s += `  t = t * ${c.u('strength')};\n`;
  if (c.choice('invert') === 'on') s += '  t = 1.0 - t;\n';
  if (c.wired('with')) s += `  let o: f32 = clamp(${c.in('with')}.x, 0.0, 1.0);\n  t = ${FALLOFF_WITH[c.choice('combine')] || FALLOFF_WITH.multiply};\n`;
  return s + '  return vec4f(t);';
}

// One direction of a blur: up to 65 samples of a grid, spread over two and a
// half times the width of the bell.
export function blurPass(c, from, dir, radius = 'radius', pct = false) {
  c.read(from);
  const drive = c.wired('drive') ? ` * max(1.0 + ${c.u('drive')} * (${c.in('drive')}.x - 1.0), 0.0)` : '';
  return `  let sigma: f32 = max(${pct ? `(${c.u(radius)} * U.cell * ${SHORT})` : c.u(radius)} * 0.5${drive}, 0.001);
  let texel: f32 = ${c.scale};
  let gap: f32 = max(sigma * 2.5 / 32.0, texel);
  var acc: vec4f = vec4f(0.0);
  var total: f32 = 0.0;
  for (var k: i32 = -32; k <= 32; k++) {
    let d: f32 = f32(k) * gap;
    let w: f32 = exp(-0.5 * d * d / (sigma * sigma));
    if (w < 0.002) { continue; }
    acc = acc + ${from}At(p + ${dir} * d) * w;
    total = total + w;
  }
  return acc / max(total, 0.000001);`;
}
// "drive": one parameter of a node steered per place by a mono (the convention
// of the plan: a "drive" input and one Drive slider per target). At 1 the
// parameter is itself times the drive, at 0 the wire does nothing, a negative
// number turns it around. Without a wire the text is the plain parameter.
export const DRIVE_IN = (what) => ({ name: 'drive', type: 'mono', help: `how much of ${what}, per place: white is all of it, black none (see "drive")` });
export const DRIVE = (what) => ({ late: true, v: 1, min: -2, max: 2, help: `how strongly the input "drive" steers ${what}: 0 is off, 1 is ${what} times drive, negative turns it around` });
export const driven = (c, k) => (c.wired('drive') ? `(${c.u(k)} * max(1.0 + ${c.u('drive')} * (${c.in('drive')}.x - 1.0), 0.0))` : c.u(k));
// Adjusting a picture: work on the colour without its coverage (v), and put
// the coverage of the source (s) back on the result (r).
export const straight = (c, s, v) => (c.typeOf('source') === 'color'
  ? `  let ${v}: vec4f = vec4f(${s}.rgb / max(${s}.a, 0.0001), 1.0);\n` : `  let ${v}: vec4f = ${s};\n`);
export const covered = (c, s, r) => (c.typeOf('source') === 'color' ? `vec4f(${r}.rgb * ${s}.a, ${s}.a)` : r);
export const MORE = { layers: upTo(2, 8) }; // the sliders of a Noise that say how its layers differ
// space: the same noise at a place in space, as fn(p, z): z in cells towards the viewer (its output "volume").
// "scale" in cells: it counts in pixels, or with "unit" on "%" in % of the canvas height (the same pattern on any canvas).
export const noiseSize = (c) => (c.choice('unit') === '%' ? `${c.u('scale')} * U.cell * ${UNIT}` : c.u('scale'));
export function noiseAt(c, space = false) {
  return c.fn(space ? 'nz' : 'n', 'f32', () => {
    // What it counts on: the clock, or what is wired into "time".
    const T = c.wired('time') ? `${c.in('time', 'U.grid * 0.5')}.x` : 'U.time';
    const wave = { smooth: 'n', ridged: '1.0 - abs(2.0 * n - 1.0)', billow: 'abs(2.0 * n - 1.0)' }[c.choice('type')] || 'n';
    const NL = +c.choice('layers'), warp = c.choice('warp') === 'on', loop = c.choice('loop') === 'on';
    // A seed, a drift and "evolve" are only in the text once the graph says something about one of them, and so is
    // every slider further down: a Noise that leaves them alone has the kernel it always had (and its checksum).
    const any = (...ks) => ks.some((k) => c.has(k)), or = (k, v) => (c.has(k) ? c.u(k) : v);
    const full = loop || any('seed', 'driftX', 'driftY', 'evolve');
    // The noise underneath: "value" is the one it always was, the others come from LIBS.
    const basis = { perlin: 'pnoise', simplex: 'snoise', worley: 'wnoise', gyroid: 'gnoise' }[c.choice('basis')] || 'qnoise';
    c.lib('noises');
    if (basis === 'gnoise') c.lib('gyroid');
    const vnoise = basis; // the name the text below calls
    const size = `max(${noiseSize(c)}, 0.01)`;
    const bent = any('stretch', 'angle'), bends = any('layerturn', 'layerstretch'), apart = bends || any('layerX', 'layerY');
    if (bent || bends) c.lib('noisebend');
    // Value noise: every layer is turned a little, so the lattices of the layers do not line up into a grid.
    const QP = (at) => (basis === 'qnoise' || basis === 'gnoise' ? `qturn(${at}, k)` : at);
    // "push": every layer reads a place moved by what the layers below it add up to, so the fine ones follow the
    // coarse ones (as in the gyroid caves of Leon Denise). Only in the text when the graph sets it.
    const push = c.has('push') ? c.u('push') : null;
    const pushed = (at, v) => (push ? `(${at} + vec2f(${v}) * ${push})` : at);
    const pushedZ = (v) => (push ? ` + ${v} * ${push}` : '');
    // "z": which slice of the space this is. A Point Noise of the type "noise" reads that same space.
    const Z = (f) => (space ? ` + (z${c.choice('slice') !== 'on' ? '' : ` + ${c.u('z')}`}) / ${size} * ${f}` : c.choice('slice') !== 'on' ? '' : ` + ${c.u('z')} / ${size} * ${f}`);
    // Domain warp: the place is pushed around by the same kind of noise, so the pattern swirls. Every fold
    // pushes the places that the one before it left; they share the strength, or the pattern falls to dust.
    const times = +c.choice('folds') || 1;
    const often = c.has('warpsize') ? `/ max(${c.u('warpsize')}, 0.05)` : '* 1.7';
    const warped = (q, t) => (!warp ? '' : Array.from({ length: times }, (_, j) => `  ${q} = ${q} + (vec2f(${vnoise}(vec3f(${q} ${often} + ${(11.3 + j * 9.2).toFixed(1)}, ${t} * ${c.u('speed')})), ${vnoise}(vec3f(${q} ${often} + ${(57.1 + j * 9.2).toFixed(1)}, ${t} * ${c.u('speed')} + 3.7))) - 0.5) * ${times > 1 ? (2 / times).toFixed(4) : '2.0'} * ${c.u('warpby')};\n`).join(''));
    // The place q in the pattern at the moment t: moved, drawn out around the middle of the canvas, warped.
    const moved = any('offsetX', 'offsetY') ? ` - vec2f(${or('offsetX', '0.0')}, ${or('offsetY', '0.0')})` : '';
    const middle = bent || bends ? `  let mid: vec2f = U.grid * 0.5 / ${size};\n` : '';
    const place = (q, t) => `  ${warp || bent ? 'var' : 'let'} ${q}: vec2f = (p + U.scroll + ${c.in('shift')}.xy / U.cell${moved}${full ? ` + vec2f(${c.u('driftX')}, ${c.u('driftY')}) * ${t}` : ''}) / ${size}${full ? ` + vec2f(${c.u('seed')} * 17.13, ${c.u('seed')} * 9.71)` : ''};
${bent ? `  ${q} = noisebend(${q}, mid, radians(${or('angle', '0.0')}), ${or('stretch', '1.0')});\n` : ''}${warped(q, t)}`;
    // Where layer k reads: every layer a step further on than the one below it.
    const own = (q) => (!apart ? '' : `    ${bends ? 'var' : 'let'} qk: vec2f = ${q} - f32(k) * vec2f(${or('layerX', '0.0')}, ${or('layerY', '0.0')}) / ${size};
${bends ? `    qk = noisebend(qk, mid, radians(${or('layerturn', '0.0')}) * f32(k), pow(max(${or('layerstretch', '1.0')}, 0.1), f32(k)));\n` : ''}`);
    // What layer k adds to v. With "terrain" it counts less where the layers below it are dark.
    const rough = c.has('terrain');
    const adds = (v, amp, at) => (rough ? `    let n: f32 = ${at};
    let s: f32 = ${wave};
    ${v} = ${v} + ${amp} * mix(0.5, s, w${v});
    w${v} = w${v} * mix(1.0, smoothstep(0.3, 0.7, s), ${c.u('terrain')});
` : full || wave !== 'n' ? `    let n: f32 = ${at};\n    ${v} = ${v} + ${amp} * (${wave});\n` : `    ${v} = ${v} + ${amp} * ${at};\n`);
    const weight = (v) => (rough ? `  var w${v}: f32 = 1.0;\n` : '');
    // The last step: more or less contrast, the balance between dark and light, and the two ends.
    const range = (v) => (!any('contrast', 'balance', 'low', 'high') ? `  return ${v};` : `  var r: f32 = ${v};
${c.has('contrast') ? `  r = clamp((r - 0.5) * ${c.u('contrast')} + 0.5, 0.0, 1.0);\n` : ''}${c.has('balance') ? `  r = r / ((1.0 / clamp(${c.u('balance')}, 0.01, 0.99) - 2.0) * (1.0 - r) + 1.0);\n` : ''}  return ${any('low', 'high') ? `mix(${or('low', '0.0')}, ${or('high', '1.0')}, r)` : 'r'};`);
    if (!full) {
      return middle + place('q', T) + `  var v: f32 = 0.0;
${weight('v')}  var amp: f32 = 1.0;
  var total: f32 = 0.0;
  var freq: f32 = 1.0;
  for (var k: i32 = 0; k < ${NL}; k++) {
${own('q')}${adds('v', 'amp', `${vnoise}(vec3f(${QP(`${pushed(apart ? 'qk' : 'q', 'v')} * freq`)}, ${T} * ${c.u('speed')} + f32(k) * 7.3${Z('freq')}${pushedZ('v')}))`)}    total = total + amp;
    amp = amp * ${c.u('detail')};
    freq = freq * ${c.u('lacunarity')};
  }
${range('v / total')}`;
    }
    // The layers at one moment tv. A layer k is a part "evolve" faster than the one below it.
    const layers = (tv, v, q = 'q') => `  var ${v}: f32 = 0.0;
${weight(v)}  var amp${v}: f32 = 1.0;
  var freq${v}: f32 = 1.0;
  for (var k: i32 = 0; k < ${NL}; k++) {
${own(q)}${adds(v, 'amp' + v, `${vnoise}(vec3f(${QP(`${pushed(apart ? 'qk' : q, v)} * freq${v}`)}, ${tv} * ${c.u('speed')} * (1.0 + f32(k) * ${c.u('evolve')}) + f32(k) * 7.3 + ${c.u('seed')} * 31.7${Z('freq' + v)}${pushedZ(v)}))`)}    amp${v} = amp${v} * ${c.u('detail')};
    freq${v} = freq${v} * ${c.u('lacunarity')};
  }
`;
    const total = `  var total: f32 = 0.0;
  var amp: f32 = 1.0;
  for (var k: i32 = 0; k < ${NL}; k++) { total = total + amp; amp = amp * ${c.u('detail')}; }
`;
    // A loop: two moments one period apart, faded into each other, so that the
    // end meets the start. What moves the places (a drift, the warp) goes along in both.
    if (loop) {
      const round = `  let per: f32 = max(${c.u('period')}, 0.05);
  let tau: f32 = fract(${T} / per) * per;
`;
      const ends = c.choice('turns') === 'all' && (warp || any('driftX', 'driftY')) ? ['q2', middle + round + place('q', 'tau') + place('q2', '(tau - per)') + total] : ['q', middle + place('q', T) + total + round];
      return ends[1] + layers('tau', 'v1') + layers('(tau - per)', 'v2', ends[0]) + range('mix(v1, v2, tau / per) / total');
    }
    return middle + place('q', T) + total + layers(T, 'v') + range('v / total');
  }, space ? ', z: f32' : '');
}
// A noise in space as a push, at a place x in cells: the name of a function (p, x) -> vec3f. The four kinds and
// their strengths are those of bbops Force (bbc_force in bb_curl.h): a typical push is about 2 long.
// k names the parameters of the node that asks: { kind, evolve, layers, scale, speed, stretch, angle, warp, seed }.
// The mask and the weight that every node with a behaviour of points shares ("Weight x Mask" in bbops):
// how much it counts for each point. weighs(c) is the line that works it out as w, or '' when nothing is
// asked of it, so a graph without them keeps its kernels.
// The edges of the canvas as walls (Point Collide "edges"): a point stays inside by its size, at any format, and what
// was left of its speed into the wall is what "bounce" says; along the wall "slide" keeps it.
export function canvasEdges(c) {
  const how = c.choice('edges');
  if (how === 'wrap') return `  q.pos = vec3f(q.pos.xy - floor(q.pos.xy / U.grid) * U.grid, q.pos.z); // out at one edge, in at the other
`;
  if (how !== 'sides' && how !== 'all') return '';
  const hit = (k) => (hits(c) ? `impact = max(impact, abs(q.vel.${k})); ` : '');
  const wall = (k, low, high) => `  if (q.pos.${k} < r) { q.pos.${k} = r; if (q.vel.${k} < 0.0) { ${hit(k)}q.vel = vec3f(q.vel.xy * vec2f(${low}), q.vel.z); } }
  if (q.pos.${k} > U.grid.${k} - r) { q.pos.${k} = U.grid.${k} - r; if (q.vel.${k} > 0.0) { ${hit(k)}q.vel = vec3f(q.vel.xy * vec2f(${high}), q.vel.z); } }
`;
  const b = `-${c.u('bounce')}`, s = c.u('slide'), x = `${b}, ${s}`, y = `${s}, ${b}`;
  return `  let r: f32 = min(q.size, U.grid.x * 0.25) + ${c.u('margin')};
${wall('x', x, x)}${how === 'all' ? wall('y', y, y) : ''}`;
}
// Point Collide "hits": how hard the last blow was, as a number of the point (0 to 1) that fades, for nodes after it to read.
// A point that is just born starts at 0, whatever its source left in that place.
export const hits = (c) => c.choice('hits') === 'on';
export const hitStart = (c) => (hits(c) ? '  var impact: f32 = 0.0; // the speed into the wall, in cells per second\n' : '');
export const hitWrite = (c) => (hits(c) ? `  q.${c.slot(c.choice('hitname'))} = max(q.${c.slot(c.choice('hitname'))} * step(${c.dt} * 1.5, q.age) * exp(-${c.dt} / max(${c.u('fades')}, 0.01)), clamp(impact / max(${c.u('hard')}, 1.0), 0.0, 1.0));
` : '');
export const WEIGHT_MASK = { name: 'mask', type: 'mono', label: 'mask', help: 'where it works, read at the place of each point: 1 is fully, 0 not at all' };
export const BY_NUMBER = ['its number', 'the rest of its number'];
export const WEIGHT = {
  weight: { tab: 'Weight', wakes: true, late: true, v: 1, min: 0, max: 1, help: 'how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied' },
  maskat: { tab: 'Weight', v: 'place', choice: ['place', 'home', ...BY_NUMBER], help: 'where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others' },
  maskname: { tab: 'Weight', show: { maskat: BY_NUMBER }, v: 't', code: true, line: true, help: 'for "its number": the name of the number, as a Stagger or a Point Attribute writes it' },
};
export const maskPlace = (c) => (c.choice('maskat') === 'home' ? 'q.home.xy' : 'q.pos.xy');
export const byNumber = (c) => BY_NUMBER.includes(c.choice('maskat'));
export const weighed = (c) => c.wired('mask') || c.has('weight') || byNumber(c); // does it count for some points more than for others?
export const weighs = (c) => (weighed(c)
  ? `  let w: f32 = ${[byNumber(c) ? `clamp(${c.choice('maskat') === BY_NUMBER[0] ? '' : '1.0 - '}${c.own(c.choice('maskname'))}, 0.0, 1.0)` : c.wired('mask') ? `clamp(${c.in('mask', maskPlace(c))}.x, 0.0, 1.0)` : '', c.has('weight') ? `clamp(${c.u('weight')}, 0.0, 1.0)` : ''].filter(Boolean).join(' * ')};\n` : '');
export const readsMask = (get, wired) => (BY_NUMBER.includes(get('maskat')) ? [get('maskname')] : wired('mask') && get('maskat') === 'home' ? ['home'] : []);
export const SPACE_KINDS = ['curl', 'turbulent', 'vortex', 'warped curl'];
export function spacePush(c, k) {
  return c.fn('push', 'vec3f', () => {
    const kind = c.choice(k.kind), flow = c.choice(k.evolve) === 'flow', warped = kind === 'warped curl';
    c.lib('space');
    if (kind === 'vortex') c.lib('spacevortex'); else c.lib(flow ? 'spaceflow' : 'spacemorph');
    const at = (q, t, s) => (kind === 'vortex' ? `spvortex(${q}, ${t}, ${s}, ${flow ? '1.0' : '0.0'})` : `${flow ? 'spflow' : 'spnoise'}(${q}, ${t}, ${s})`);
    return `  let t: f32 = U.time * ${c.u(k.speed)};
  let s0: u32 = sph(u32(max(${c.u(k.seed)}, 0.0) + 0.5) * 625341585u + 5369127u);
  // The pattern is drawn out "stretch" times along "angle" in the plane of the canvas: m0, m1, m2 are the rows of that map.
  let ang: f32 = radians(${c.u(k.angle)});
  let m0: vec3f = vec3f(cos(ang), sin(ang), 0.0) / max(${c.u(k.stretch)}, 0.001);
  let m1: vec3f = vec3f(-sin(ang), cos(ang), 0.0);
  let m2: vec3f = vec3f(0.0, 0.0, 1.0);
  let y: vec3f = (x + vec3f(U.scroll, 0.0)) / max(${c.u(k.scale)}, 0.01);
  ${warped ? 'var' : 'let'} q: vec3f = vec3f(dot(m0, y), dot(m1, y), dot(m2, y));
${warped ? `  // The places are pushed around by a slower noise first, which folds the streams.
  let wk: f32 = 2.5 * ${c.u(k.warp)};
  let wj: Jac = ${flow ? 'spflow' : 'spnoise'}(q * 0.5 + vec3f(7.1, 3.3, 5.9), t * 0.5, sph(s0 ^ 2769414579u));
  q = q + wj.val * wk;
` : ''}  var gx: vec3f = vec3f(0.0);
  var gy: vec3f = vec3f(0.0);
  var gz: vec3f = vec3f(0.0);
  var amp: f32 = 1.0;
  var freq: f32 = 1.0;
  for (var k: i32 = 0; k < ${+c.choice(k.layers) || 1}; k++) {
    let j: Jac = ${at('q * freq', 't * (1.0 + 0.5 * f32(k))', 'sph(s0 + 2654435769u * u32(k))')};
    gx = gx + j.x * amp;
    gy = gy + j.y * amp;
    gz = gz + j.z * amp;
    amp = amp * 0.5;
    freq = freq * 2.0;
  }
${kind === 'turbulent' ? '  return spmap(gx, m0, m1, m2) * -0.92;' : `${warped ? `  let w0: vec3f = vec3f(1.0, 0.0, 0.0) + wj.x * (0.5 * wk);
  let w1: vec3f = vec3f(0.0, 1.0, 0.0) + wj.y * (0.5 * wk);
  let w2: vec3f = vec3f(0.0, 0.0, 1.0) + wj.z * (0.5 * wk);
  gx = spmap(gx, w0, w1, w2);
  gy = spmap(gy, w0, w1, w2);
  gz = spmap(gz, w0, w1, w2);
` : ''}  return spcurl(spmap(gx, m0, m1, m2), spmap(gy, m0, m1, m2), spmap(gz, m0, m1, m2)) * ${
      kind === 'vortex' ? '5.27' : warped ? `(0.91 / (1.0 + 1.55 * abs(${c.u(k.warp)})))` : '0.91'};`}`;
  }, ', x: vec3f');
}
// The knobs of that noise for a node; "on" says when they show.
export const spaceKnobs = (names, on, tab) => {
  const all = (kinds) => ({ show: on(kinds || SPACE_KINDS), ...(tab ? { tab } : {}) });
  return {
    [names.scale]: { ...all(), late: true, v: 220, min: 5, max: 4000, soft: [5, 800], px: true, help: 'the size of the swirls, in pixels' },
    [names.speed]: { ...all(), late: true, v: 0.3, min: 0, max: 5, soft: [0, 2], help: 'how fast the pattern changes (0 stands still)' },
    [names.layers]: { ...all(), v: '2', choice: upTo(1, 5), count: [1, 5], help: 'how many layers of finer swirls are added, each half as large and half as strong; every layer costs as much again' },
    [names.warp]: { ...all(['warped curl']), late: true, v: 1, min: 0, max: 4, soft: [0, 2], help: 'for "warped curl": how far the streams are folded' },
    [names.stretch]: { ...all(), late: true, v: 1, min: 0.1, max: 20, soft: [0.1, 8], help: 'draws the pattern out along "angle": 4 is four times as long' },
    [names.angle]: { ...all(), late: true, v: 0, min: -180, max: 180, help: 'for "stretch": which way, in degrees (0 is sideways, 90 is down)' },
    [names.evolve]: { ...all(), v: 'morph', choice: ['morph', 'flow'], help: 'how it changes in time: "morph" becomes another pattern, "flow" turns its swirls where they are' },
    [names.seed]: { ...all(), late: true, v: 1, min: 0, max: 99, step: 1, help: 'another seed is another pattern' },
  };
};
// ---- a node in a block of a Layout (layout.js)
export const isPlaced = (c) => !!c.choice('in');
// Kernel text: from "want" (its size in pixels before the limits) the size "dim" and the middle "mid", both in pixels.
export const inPlaceOf = (c) => { const pin = pinOf(c.choice('pin')) || [0, 0]; return `  let top: f32 = select(1000000.0, ${c.u('max')}, ${c.u('max')} > 0.0);
  let dim: vec2f = max(want * (max(min(want.y, top), ${c.u('min')}) / max(want.y, 0.001)), vec2f(0.001));
  let mid: vec2f = A.xy + A.zw * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 + vec2f(${pin[0]}.0, ${pin[1]}.0) * (A.zw - dim) * 0.5;
`; };
export const BLOCK = (c) => `  let A: vec4f = vec4f(${c.u('ax')}, ${c.u('ay')}, max(${c.u('aw')}, 1.0), max(${c.u('ah')}, 1.0));
`;
// A picture in its block: where in the picture this place is (uv). What lies outside the block is not there.
export const pictureInBlock = (c, fit, [w, h] = ['iw', 'ih']) => `  let size: vec2f = max(vec2f(${c.u(w)}, ${c.u(h)}), vec2f(1.0));
${BLOCK(c)}  let r: vec2f = A.zw / size;
  let want: vec2f = ${fit === 'stretch' ? 'r' : `vec2f(${fit === 'contain' ? 'min' : 'max'}(r.x, r.y))`} * max(${c.u('scale')}, 0.001) * size;
${inPlaceOf(c)}  let at: vec2f = p * U.cell;
  if (at.x < A.x || at.y < A.y || at.x >= A.x + A.z || at.y >= A.y + A.w) { return vec4f(0.0); }
  let uv: vec2f = (at - mid) / dim + 0.5;
`;
// The "repeat" of an Image: uv past 0..1 brought back into the picture ("off" keeps the kernel text it had).
const REPEAT = { tile: 'fract(uv)', mirror: '(1.0 - abs(fract(uv * 0.5) * 2.0 - 1.0))' };
export function imagePixelAt(c) {
  return c.fn('px', 'vec4f', () => {
    const at = c.image();
    const fit = c.choice('fit');
    if (isPlaced(c)) return pictureInBlock(c, fit) + `  return ${at}(uv, size);`;
    return `  let size: vec2f = vec2f(${c.u('iw')}, ${c.u('ih')});
  let r: vec2f = U.view / size;
  let s: vec2f = ${fit === 'stretch' ? 'r' : `vec2f(${fit === 'contain' ? 'min' : 'max'}(r.x, r.y))`} * max(${c.u('scale')}, 0.001);
  let uv: vec2f = (p - ${SPOT(c)}) * U.cell / (s * size) + 0.5;
  return ${at}(${REPEAT[c.choice('repeat')] || 'uv'}, size);`;
  });
}
// The same for a film or a camera. size 0: there is no picture yet.
export function filmPixelAt(c, mirror) {
  return c.fn('px', 'vec4f', () => {
    const fit = c.choice('fit'), at = c.film();
    if (isPlaced(c)) return pictureInBlock(c, fit) + `  return ${at}(${mirror ? 'vec2f(1.0 - uv.x, uv.y)' : 'uv'}, vec2f(${c.u('iw')}, ${c.u('ih')}));`;
    return `  let size: vec2f = vec2f(${c.u('iw')}, ${c.u('ih')});
  let r: vec2f = U.view / max(size, vec2f(1.0));
  let s: vec2f = ${fit === 'stretch' ? 'r' : `vec2f(${fit === 'contain' ? 'min' : 'max'}(r.x, r.y))`} * max(${c.u('scale')}, 0.001);
  let uv: vec2f = (p - ${SPOT(c)}) * U.cell / (s * max(size, vec2f(1.0))) + 0.5;
  return ${at}(${mirror ? 'vec2f(1.0 - uv.x, uv.y)' : 'uv'}, size);`;
  });
}
// The picture of a comp (a Comp node), in the middle of the canvas at its own size. size 0: there is none yet.
export function compPixelAt(c) {
  return c.fn('px', 'vec4f', () => {
    const at = c.comp();
    // In a block of a Layout. "fill": the comp was worked out in the size of the block, so its picture is as large as that.
    if (isPlaced(c)) {
      if (c.choice('fit') === 'fill') return `${BLOCK(c)}  let uv: vec2f = (p * U.cell - A.xy) / A.zw;
  return ${at}(uv, vec2f(${c.u('tw')}, ${c.u('th')}));`;
      return pictureInBlock(c, c.choice('fit'), ['cw', 'ch']) + `  return ${at}(uv, vec2f(${c.u('tw')}, ${c.u('th')}));`;
    }
    return `  let size: vec2f = vec2f(${c.u('cw')}, ${c.u('ch')});
  let uv: vec2f = (p * U.cell - (U.view - size) * 0.5) / max(size, vec2f(1.0));
  return ${at}(uv, vec2f(${c.u('tw')}, ${c.u('th')}));`;
  });
}
// A comp in a block. Filling it, there is nothing to place: the comp lays itself out in that size.
export const COMP_PLACE = (() => {
  const b = inBlock(), scaled = { show: { fit: ['contain', 'cover'] } }, more = { placed: true, late: true, tab: 'Place', ...scaled };
  return { in: b.in,
    fit: { placed: true, v: 'fill', choice: ['fill', 'contain', 'cover'], fixed: true, tab: 'Place', help: '"fill": the comp gets the size of the mask as its canvas, so a Layout, a Text or smoke in it sets itself out for that size. "contain" and "cover" keep the comp in its own format (or that of the canvas) and scale its picture: all of it, or as large as fills the mask' },
    x: { ...more, v: 50, min: 0, max: 100, help: 'centre, in % of the width of the mask' }, y: { ...more, v: 50, min: 0, max: 100, help: 'centre, in % of the height of the mask' },
    scale: { ...more, v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
    ...Object.fromEntries(['pin', 'min', 'max'].map((k) => [k, { ...b[k], ...scaled }])), ...Object.fromEntries(['ax', 'ay', 'aw', 'ah'].map((k) => [k, b[k]])) };
})();
export const FILM_PLACE = {
  fit: { v: 'cover', choice: ['cover', 'contain', 'stretch'], help: '"cover" fills the canvas, "contain" shows all of the picture, "stretch" ignores its proportions' },
  x: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas width' },
  y: { v: 50, min: 0, max: 100, help: 'centre, in % of the canvas height' },
  scale: { v: 1, min: 0.05, max: 5, help: '2 is twice as large' },
  ...inBlock({ tab: undefined }),
  iw: { v: 0, hidden: true }, ih: { v: 0, hidden: true }, // the size of the picture, filled in when it is there
};
export const drawnShape = (c) => (CORNERS[c.choice('shape')] ? CORNERS[c.choice('shape')](c) : (SHAPES[c.choice('shape')] || SHAPES.circle).replace('ROUND', c.u('round')).replace('LINE', c.u('line')));
// The distance to a rectangle whose corners are so many pixels round (Box).
export const boxDistance = (c) => c.fn('sd', 'f32', () => `${isPlaced(c)
    ? `${BLOCK(c)}  let want: vec2f = ${c.choice('fit') === 'fill' ? 'A.zw' : `vec2f(${c.u('width')}, ${c.u('height')}) * 0.01 * A.w`};\n${inPlaceOf(c)}  let v: vec2f = p * U.cell - mid;\n  let h: vec2f = dim * 0.5;`
    : `  let v: vec2f = (p - ${SPOT(c)}) * U.cell;\n  let h: vec2f = vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y;`}
  let r: f32 = min(${c.u('corners')}, min(h.x, h.y));
  let e: vec2f = abs(v) - h + r;
  return length(max(e, vec2f(0.0))) + min(max(e.x, e.y), 0.0) - r;`);
export function shapeDistance(c) {
  if (isPlaced(c)) return c.fn('sd', 'f32', () => `${BLOCK(c)}  let want: vec2f = ${c.choice('fit') === 'fill' ? 'A.zw' : `vec2f(${c.u('width')}, ${c.u('height')}) * 0.01 * A.w`};
${inPlaceOf(c)}  let v: vec2f = p * U.cell - ${c.wired('pos') ? `${c.in('pos', 'U.grid * 0.5')}.xy * U.view` : 'mid'};
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = dim * 0.5;
${drawnShape(c)}
  return d;`);
  return c.fn('sd', 'f32', () => `  let v: vec2f = (p - ${c.wired('pos') ? `(${c.in('pos', 'U.grid * 0.5')}.xy * U.grid)` : SPOT(c)}) * U.cell;
${TURN(c, 'v', c.u('turn'))}  let h: vec2f = vec2f(${c.u('width')}, ${c.u('height')}) * 0.005 * U.view.y;
${drawnShape(c)}
  return d;`);
}

export const BLEND = {
  over: 'b + a * (1.0 - clamp(b.a, 0.0, 1.0))', add: 'a + b', multiply: 'a * mix(vec4f(1.0), top, k)',
  screen: 'a + b - a * b', max: 'max(a, b)', subtract: 'max(a - b, vec4f(0.0))',
  pigment: 'asPigment(a, b)', // as paint: see paint.js
  min: 'mix(a, min(a, top), k)', // keeps the darkest: ink on paper, the trail of a moving mark
};

export const role = (title, channel, help) => ({
  group: 'Page', title, help,
  types: { out: { type: 'mono', label: 'mask' } },
  out: { out: (c) => { c.lib('mask'); c.read('mask'); return `  return vec4f(maskAt(vec2i(floor(p))).${channel});`; } },
});

export const MATH = {
  add: 'a + b', subtract: 'a - b', multiply: 'a * b',
  divide: 'a / max(b, vec4f(0.0001))', min: 'min(a, b)', max: 'max(a, b)',
  difference: 'abs(a - b)', power: 'pow(max(a, vec4f(0.0)), b)',
  brighten: 'a * (1.0 + b)', cut: 'a * (1.0 - clamp(b, vec4f(0.0), vec4f(1.0)))',
  // what is left of a after the whole times b: 7 mod 3 is 1, and it goes on the same way below 0 (-1 mod 3 is 2)
  mod: 'a - max(abs(b), vec4f(0.0001)) * floor(a / max(abs(b), vec4f(0.0001)))',
};

// What the two Point Pattern nodes share: the box they fill, and the point they give back.
// How many points "rings" has: one in the middle, and every next ring "each" more than the one inside it.
export const ringsOf = (get) => { const r = Math.max(1, Math.round(get('rings'))), e = Math.max(1, Math.round(get('each'))); return { total: 1 + (e * r * (r + 1)) / 2 }; };
export const PLACE = { grid: (c) => `  let cols: f32 = max(floor(${c.u('columns')} + 0.5), 1.0);
  let rows: f32 = max(floor(${c.u('rows')} + 0.5), 1.0);
  let cx: f32 = k - floor(k / cols) * cols;
  let cy: f32 = floor(k / cols);
  at = vec3f((select(0.5, cx / max(cols - 1.0, 1.0), cols > 1.5) - 0.5) * box.x, (select(0.5, cy / max(rows - 1.0, 1.0), rows > 1.5) - 0.5) * box.y, 0.0);
` };
// Every next point turns on by the golden angle. As a sum that runs up, the angle of point 100,000 is too coarse to tell
// it from the next one, and the points gather in spokes; from there on it is worked out in whole numbers.
export const GOLDEN = 'select(k * 2.3999632, f32(i * 1640531527u) * 0.00000000146291808, k >= 100000.0)';
export const shared = (c, k) => (c.share === 1 ? c.u(k) : `(${c.u(k)} * ${c.share.toFixed(8)})`); // (see grains.js)
export function pointPattern(c, depth, places) {
  const place = places[c.choice('pattern')] || '';
  return `  let mid: vec2f = vec2f(${c.u('x')}, ${c.u('y')}) * 0.01 * U.grid;
  let box: vec3f = vec3f(${c.u('width')}, ${c.u('height')}, ${depth}) * 0.01 * U.grid.y;
  let n: f32 = max(floor(${shared(c, 'count')} + 0.5), 1.0);
  let k: f32 = f32(i);
  var at: vec3f = vec3f(0.0);
  var nrm: vec3f = vec3f(0.0, 0.0, 1.0); // a flat pattern faces the viewer
` + (typeof place === 'function' ? place(c) : place) + `  var q: Point = mkPoint(vec3f(mid, 0.0) + at, 0.0, vec3f(0.0), 0.0, vec4f(${c.u('colour')}, 1.0), ${c.u('size')}${c.share === 1 ? '' : ` * ${(1 / Math.sqrt(c.share)).toFixed(6)}`}, 0.0, k, 0.0);
  q.nrm = nrm;
  return q;`;
}

// Is the pointer on a point of a Point Buttons? A private function of that node: p.x is the row
// number, the answer is 1 or 0. A point is felt in the square around it in which Render Points draws
// a stamp (its size and its turn); with an "area" wired in, only where that picture is above the threshold.
export function pointHit(c) {
  return c.fn('hit', 'vec4f', () => `  let q: Point = ${c.pts('points')}(u32(p.x + 0.5));
  let d: vec2f = U.pointer - q.pos.xy;
  let ca: f32 = cos(q.turn);
  let sa: f32 = sin(q.turn);
  let uv: vec2f = vec2f(d.x * ca + d.y * sa, d.y * ca - d.x * sa) / max(q.size * ${c.u('reach')}, 0.0001);
  var inside: f32 = select(0.0, 1.0, U.pointerOn > 0.5 && q.size > 0.0 && p.x < ${c.u('n')} - 0.5);
` + (c.wired('area')
    ? `  if (max(abs(uv.x), abs(uv.y)) > 1.0) { return vec4f(0.0); }
${c.lends('area').line(c.lends('area').texts().map((t) => t.replace(/\bi\b/g, 'u32(p.x + 0.5)')))}  inside = inside * select(0.0, 1.0, ${c.in('area', 'U.grid * 0.5 + uv * 0.5 * min(U.grid.x, U.grid.y)')}.x > ${c.u('threshold')});
`
    : `  inside = inside * select(0.0, 1.0, dot(uv, uv) <= 1.0);
`) + '  return vec4f(inside);');
}

// The size of the dot of a Pointer: it only exists while something reads the dot (and a preview is no reader).
export const DOT_SIZE = { outs: ['glow', 'motion'], v: 90, min: 5, max: 400, px: true, help: 'for "glow" and "motion": the size of the dot' };
export const POINTER_TYPES = { x: 'value', y: 'value', pos: 'vector', down: 'value', click: 'value', release: 'value', speed: 'value', inside: 'value', pressure: 'value', tilt: 'vector', glow: { type: 'mono', label: 'mask' }, motion: { type: 'vector', label: 'flow' }, pressed: { type: 'vector', label: 'pressed at' } };
// Where the pointer went down last, 0 to 1 over the canvas; the middle before the first press.
export const PRESSED = 'select(vec2f(0.5), vec2f(U.pressX, U.pressY) * U.cell / U.view, U.pressX > -100000.0)';
export const dotOf = (c) => { if (!c.has('radius')) throw new Error('nothing reads the dot'); return c.u('radius'); };

// A Blend Space (blendspace.js). The two ways it works share what the studio and the wires see.
export const LIVE = { when: { places: ['live'] } };
export const SPACE_TYPES = { state: 'value', ...Object.fromEntries(Array.from({ length: MOST_POINTS }, (_, i) => ['w' + i, 'value'])), ...Object.fromEntries(Array.from({ length: MOST_NUMBERS }, (_, i) => ['n' + i, 'value'])) };
export const SPACE_PARAMS = {
  points: { v: DEFAULT_POINTS, tab: 'As text', text: true, lines: true, asset: true, help: 'one point a line: its name and its place on the plane, x and y from 0 to 1 (y downwards). At most ' + MOST_POINTS + '. For "method: reach" a line may go on with "reach 0.3" (how far it counts) and with "rest" (the point that has the weight where no other has). # starts a note' },
  x: { v: 0.5, min: 0, max: 1, help: 'where on the plane, from left to right' },
  y: { v: 0.5, min: 0, max: 1, help: 'where on the plane, from top to bottom' },
  method: { v: 'triangles', choice: METHODS, help: 'who has a weight: "triangles" the three points around the place, "reach" every point as far as its circle goes, "nearest" the closest point' },
  soft: { ...LIVE, v: 1, min: 0, max: 1, help: 'how gradually one point goes over into the next: 1 all the way, 0 at once' },
  wander: { ...LIVE, tab: 'Move', v: 0, min: 0, max: 1, port: true, help: 'how far the points drift around their places by themselves. They never touch, however high it is. 0 is still and costs nothing' },
  speed: { ...LIVE, tab: 'Move', v: 0.35, min: 0, max: 4, soft: [0, 1.5], port: true, help: 'how fast they drift' },
  push: { ...LIVE, tab: 'Move', v: 0, min: 0, max: 4, soft: [0, 1.5], port: true, help: 'how much faster they go while "pos" moves: with a Pointer, while the mouse does' },
  numbers: { v: '', tab: 'As text', text: true, lines: true, asset: true, help: 'numbers of your own on the points: a name and a value for each point a line, such as "glow 0 0.2 1 0 0.5". Mixed with the weights they come out as "n0" to "n3"' },
  places: { v: 'built', hidden: true, choice: ['built', 'live'], help: 'whether the places are numbers that can move while it runs, or stand in the kernel as in older graphs' },
  held: { ...LIVE, v: 0, min: 0, max: 1, hidden: true, port: false, help: '1 while "pos" is asleep and x and y count, so you can work on one point' },
};
// The point with the most weight, from a and b.
export const heaviest = '  var i: f32 = 0.0;\n  var m: f32 = a.x;\n' + [...'yzw'].map((k, j) => `  if (a.${k} > m) { m = a.${k}; i = ${j + 1}.0; }\n`).join('') + [...'xyzw'].map((k, j) => `  if (b.${k} > m) { m = b.${k}; i = ${j + 4}.0; }\n`).join('') + '  return vec4f(i);';

// A kept grid read with a curve that has no bends (a cubic B-spline): four straight reads, each between four cells. Where
// the straight read shows the cells as diamonds and steps, this is round, and a little softer. s: cells of the canvas per
// cell of the grid.
export const BETWEEN = { tab: 'Advanced', v: 'straight', choice: ['straight', 'smooth'], help: 'how it is read between its cells: "straight" (each cell to the next, the cells can show as diamonds when it is made larger) or "smooth", round and a little softer; with a Sharp Edge after it a soft mask becomes sharp again' };
export const bsplineRead = (g, s) => `  let q: vec2f = p / ${s} - 0.5;
  let i: vec2f = floor(q);
  let f: vec2f = q - i;
  let f2: vec2f = f * f;
  let f3: vec2f = f2 * f;
  let w0: vec2f = (vec2f(1.0) - 3.0 * f + 3.0 * f2 - f3) / 6.0;
  let w1: vec2f = (vec2f(4.0) - 6.0 * f2 + 3.0 * f3) / 6.0;
  let w2: vec2f = (vec2f(1.0) + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
  let w3: vec2f = f3 / 6.0;
  let g0: vec2f = w0 + w1;
  let g1: vec2f = w2 + w3;
  let a: vec2f = (i - 0.5 + w1 / g0) * ${s};
  let b: vec2f = (i + 1.5 + w3 / g1) * ${s};
  return g0.y * (g0.x * ${g}At(a) + g1.x * ${g}At(vec2f(b.x, a.y))) + g1.y * (g0.x * ${g}At(vec2f(a.x, b.y)) + g1.x * ${g}At(b));`;
export const readKept = (c, scales) => (c.choice('between') === 'smooth' ? bsplineRead(c.grid, (scales[c.choice('grid')] || 1).toFixed(1)) : `  return ${c.grid}At(p);`);
