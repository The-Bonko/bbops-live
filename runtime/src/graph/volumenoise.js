// bbops live — Volume Noise: a solid that is a noise itself.
//
// A Volume Displace pushes the surface of a shape in and out; this node has no shape underneath. Every place where the
// noise is below "level" is solid, so the noise is the rock of a cave or the walls of a sponge, and it never ends: a
// camera can fly through it. Wire a shape into "inside" and it only fills that shape (a coral, a stone, a sponge in the
// form of a letter).
//
// The noise is a sum of layers in space, each half as large and half as strong as the one before it, every next one
// turned so their waves do not line up. "gyroid" is the sum of sines of a triply periodic surface; "simplex" the round
// noise of Volume Displace; "worley" cells: one point in every cell of a lattice, and the noise is how near the nearest
// point is (high at a point, so "carve" eats round bubbles and "solid" leaves the froth between them). With "push" every layer is moved by what the layers before it add up to, so the fine layers
// follow the coarse ones (the caves of Leon Denise are built that way).
//
// A noise is no distance. How far away the surface is at most is the value over how fast the noise can rise: for each
// layer its steepness times how much finer it is, so a ray never walks through a wall. "push" makes the noise steeper
// than that rule counts on; "careful" lets a ray take smaller steps where holes or rings show.
//
// "walls": the solid is where the noise is near "level", not below it: thin walls with open rooms on both sides.

import { UNIT } from './box.js';
import { PLACE, MATERIAL, ownLook, plainRow, GYRO_STEEP, GYRO_TURN, GLOW, glowRow } from './volume.js';

// How fast each noise of one layer rises at most, per unit. (worley: the distance to the nearest point never changes
// faster than the place does, and it is laid over -1 to 1, so 2 and not a hair more.)
const STEEP = { gyroid: +GYRO_STEEP, simplex: 7.1, worley: 2 };
const NOISE_OF = { gyroid: 'gyroid', simplex: 'simplex', worley: 'worley' };
// "range" on full: simplex and worley spread over -1 to 1 as a gyroid is, so the same "level" eats as deep with each kind.
// A gyroid has a spread (the root of the mean square) of 0.58 and fills its range; simplex has 0.36 around 0 and worley
// 0.35 around -0.05 (measured over 300 000 places). Each layer is moved to the middle, made GAIN times as large and kept
// within -1 and 1 (5 % of the places are cut off at an end): a spread of 0.54. It is that many times as steep too.
const GAIN = { simplex: 1.5, worley: 1.55 }, MIDDLE = { worley: 0.05 };
const spreads = (c) => c.choice('range') === 'full' && !!GAIN[c.choice('noise')];
const gainOf = (c) => (spreads(c) ? GAIN[c.choice('noise')] : 1);
const steepK = (c) => STEEP[NOISE_OF[c.choice('noise')] || 'gyroid'] * gainOf(c);
// "billow" and "ridged" fold every layer at its middle: half the range, so twice as steep.
const folds = (c) => (c.choice('type') === 'billow' || c.choice('type') === 'ridged' ? 2 : 1);
// worley: 1 at the point of a cell, down to -1 a whole cell away from every point. The 27 cells around the place are
// asked, which is exact for all that is nearer than a cell (further is -1 anyway). A point swings around the middle of
// its cell, with the time when the noise moves: where it stands comes from a hash of whole numbers, the same on every card.
// Not all 27 are worked out. The eight cells on the side of its cell the place is in go first, written out one after
// the other: on the card a loop costs more than the cell inside it. A point stays 0.05 away from the sides of its cell,
// so a point across the other side of an axis is at least that far plus the way to that side: it can only be nearer than
// the nearest of the eight when that leaves something, and only in the cells within what it leaves along the other two
// axes. Mostly that is no cell at all. The hash of a cell (sph3 of nodes.js, written out) is worked out per layer, per
// row and per cell, so most of it is shared. The same number comes out as from all 27.
// Three angles from the hash of a cell: where its point stands.
const CELL = (h) => `vec3f(f32(${h} & 1023u), f32((${h} >> 10u) & 1023u), f32((${h} >> 20u) & 1023u)) * 0.00613592315`;
// The cells of one side that the eight could not rule out: a slab, mostly none at all (a loop of no rounds).
const slabFn = (c) => c.fn('vcell_slab', 'f32', () => `  var best: f32 = b0;
  for (var oz: i32 = lo.z; oz <= hi.z; oz++) {
    let hz: u32 = sph((u32(i.z + oz) * 3407524639u) ^ s);
    for (var oy: i32 = lo.y; oy <= hi.y; oy++) {
      let hy: u32 = sph((u32(i.y + oy) * 3625334849u) ^ hz);
      for (var ox: i32 = lo.x; ox <= hi.x; ox++) {
        let h: u32 = sph((u32(i.x + ox) * 2376512323u) ^ hy);
        let turn: vec3f = ${CELL('h')};
        let to: vec3f = vec3f(f32(ox), f32(oy), f32(oz)) + vec3f(0.5) + 0.45 * sin(turn + vec3f(t)) - f;
        best = min(best, dot(to, to));
      }
    }
  }
  return best;`, ', i: vec3i, f: vec3f, s: u32, t: f32, lo: vec3i, hi: vec3i, b0: f32');
const cellFn = (c) => c.fn('vcell_at', 'f32', () => { const slab = slabFn(c), bit = [0, 1];
  const one = (x, y, z) => `  { let h: u32 = sph((u32(i.x${x ? ' + n.x' : ''}) * 2376512323u) ^ hy${y}${z});
    let to: vec3f = vec3f(${x ? 'm.x' : '0.0'}, ${y ? 'm.y' : '0.0'}, ${z ? 'm.z' : '0.0'}) + vec3f(0.5) + 0.45 * sin(${CELL('h')} + vec3f(t)) - f;
    best = min(best, dot(to, to)); }`;
  return `  let i: vec3i = vec3i(floor(q));
  let f: vec3f = q - floor(q);
  // The eight cells on the side of the cell the place is in: written out, a loop costs more than the cell in it.
  let n: vec3i = vec3i(step(vec3f(0.5), f)) * 2 - vec3i(1);
  let m: vec3f = vec3f(n);
${bit.map((z) => `  let hz${z}: u32 = sph((u32(i.z${z ? ' + n.z' : ''}) * 3407524639u) ^ s);`).join('\n')}
${bit.map((z) => bit.map((y) => `  let hy${y}${z}: u32 = sph((u32(i.y${y ? ' + n.y' : ''}) * 3625334849u) ^ hz${z});`).join('\n')).join('\n')}
  var best: f32 = 1.0;
${bit.map((z) => bit.map((y) => bit.map((x) => one(x, y, z)).join('\n')).join('\n')).join('\n')}
  // The other side of an axis: a point there is at least "far" away along that axis (a point stays 0.05 away from the
  // sides of its cell), so it can only be nearer than the nearest so far when "far" is less than that, and then only in
  // the cells within what is left of it (rx, ry, rz) along the other two axes. Mostly none at all. A slab leaves out
  // the cells across a side that an earlier slab asked.
  let far: vec3f = max(f, vec3f(1.0) - f) + vec3f(0.049);
  let near: vec3f = min(f, vec3f(1.0) - f) + vec3f(0.049);
  if (best > min(far.x, min(far.y, far.z)) * min(far.x, min(far.y, far.z))) {
    let rx: f32 = sqrt(max(best - far.x * far.x, 0.0));
    let ox: vec3i = vec3i(step(f + vec3f(0.049), vec3f(rx))) * -1;
    let px: vec3i = vec3i(step(vec3f(1.049) - f, vec3f(rx)));
    if (rx > 0.0) { best = ${slab}(p, i, f, s, t, vec3i(-n.x, ox.y, ox.z), vec3i(-n.x, px.y, px.z), best); }
    let ry: f32 = sqrt(max(best - far.y * far.y, 0.0));
    let oy: vec3i = vec3i(step(f + vec3f(0.049), vec3f(ry))) * -1;
    let py: vec3i = vec3i(step(vec3f(1.049) - f, vec3f(ry)));
    let sy: i32 = n.x * i32(step(near.x, ry));
    if (ry > 0.0) { best = ${slab}(p, i, f, s, t, vec3i(min(sy, 0), -n.y, oy.z), vec3i(max(sy, 0), -n.y, py.z), best); }
    let rz: f32 = sqrt(max(best - far.z * far.z, 0.0));
    let sz: vec3i = n * vec3i(step(near, vec3f(rz)));
    if (rz > 0.0) { best = ${slab}(p, i, f, s, t, vec3i(min(sz.x, 0), min(sz.y, 0), -n.z), vec3i(max(sz.x, 0), max(sz.y, 0), -n.z), best); }
  }
  return 1.0 - 2.0 * sqrt(best);`; }, ', q: vec3f, s: u32, t: f32');
const tells = (c) => c.choice('bound') === 'tight';
const flt = (v) => (Number.isInteger(v) ? v.toFixed(1) : v.toFixed(6));

// The steepness of the whole sum, per unit of the first layer: the weights of the layers (so the sum stays within -1 and 1)
// times how much finer each is.
const steepOf = (c, layers) => {
  const total = 2 - 2 ** (1 - layers);
  let s = 0;
  for (let k = 0; k < layers; k++) s += (0.5 ** k / total) * 2 ** k * steepK(c);
  return s;
};

// The noise at p, between -1 and 1.
const noiseFn = (c) => c.fn('vnoise_at', 'f32', () => {
  const kind = NOISE_OF[c.choice('noise')] || 'gyroid', layers = +c.choice('layers') || 3, total = 2 - 2 ** (1 - layers);
  const moves = c.has('speed'), push = c.has('push');
  if (kind === 'gyroid') c.lib('gyroid'); else { c.lib('space'); if (kind === 'simplex') c.lib('spaceone'); }
  const t = moves ? `U.time * ${c.u('speed')}` : '0.0';
  const billow = c.choice('type') === 'billow', ridged = c.choice('type') === 'ridged';
  const layer1 = kind === 'gyroid'
    ? `(gnoise(at + vec3f(f32(k) * 3.17 + ${c.u('seed')} * 0.731, 0.0, ${t} * (1.0 + 0.5 * f32(k)))) * 2.0 - 1.0)`
    : kind === 'worley' ? `${cellFn(c)}(p, at, sph(u32(max(${c.u('seed')}, 0.0)) * 8u + u32(k)), ${t} * (1.0 + 0.5 * f32(k)))`
    : `spone(at, ${t} * (1.0 + 0.5 * f32(k)), sph(u32(max(${c.u('seed')}, 0.0)) * 8u + u32(k)), ${moves})`;
  const layer0 = spreads(c) ? `clamp(${MIDDLE[kind] ? `(${layer1} + ${flt(MIDDLE[kind])})` : layer1} * ${flt(GAIN[kind])}, -1.0, 1.0)` : layer1;
  // "billow": every layer folded at its middle (its size, not its sign), so the layers pile up into soft heaps with sharp valleys.
  // "ridged": folded the other way, so the middle of every layer becomes a sharp ridge and the rest falls away from it.
  const layer = billow ? `(abs(${layer0}) * 2.0 - 1.0)` : ridged ? `(1.0 - abs(${layer0}) * 2.0)` : layer0;
  return `  var q: vec3f = w3 - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT});
  q = vec3f(q.x / max(${c.u('stretchX')}, 0.05), -q.y / max(${c.u('stretchY')}, 0.05), q.z / max(${c.u('stretchZ')}, 0.05));
  q = q / (max(${c.u('scale')}, 0.01) * ${UNIT}) + vec3f(300.0);
  var sum: f32 = 0.0;
  var w: f32 = ${flt(1 / total)};
  // (a number of rounds the compiler does not know, or the D3D compiler under WebGL2 writes the loop out)
  let many: i32 = min(${layers}, i32(U.view.x) + ${layers});
  for (var k: i32 = 0; k < many; k++) {
    let at: vec3f = q${push ? ` + vec3f(sum * ${c.u('push')})` : ''};
    sum = sum + ${layer} * w;
    q = ${kind === 'simplex' ? 'q' : GYRO_TURN('q')} * 2.0;
    w = w * 0.5;
  }
  return sum;`;
}, ', w3: vec3f'); // (w3: the place in space; a function of a node gets the place in the canvas first)

// The distance in cells: the noise against "level", over how fast it may rise, in the size of the pattern. Stretched along an
// axis the pattern rises slower there, so the smallest stretch counts. Inside a shape: the larger of the two.
// both: also about how far the skin really is ("real"), for a Shade that walks to a lamp through this noise. The value a
// ray may walk by is the noise over the fastest it can rise anywhere, many times less than the distance, and read as a
// distance it puts every place near the noise in a haze of shadow. "real" is the noise over how fast it rises on
// average (USUAL: the root of the mean square of its slope, per layer; the layers add up as squares).
const USUAL = { gyroid: 2.56, simplex: 2.5, worley: 2 };
const usualOf = (c) => { const kind = NOISE_OF[c.choice('noise')] || 'gyroid', layers = +c.choice('layers') || 3;
  return USUAL[kind] * gainOf(c) * folds(c) * Math.sqrt(layers) / (2 - 2 ** (1 - layers)); };
const distance = (c, both = false) => {
  const kind = NOISE_OF[c.choice('noise')] || 'gyroid', layers = +c.choice('layers') || 3;
  const steep = steepOf(c, layers);
  const usual = `${flt(usualOf(c))}${c.has('push') ? ` * (1.0 + 0.5 * abs(${c.u('push')}))` : ''}`;
  const walls = c.choice('fill') === 'walls';
  const n = `${noiseFn(c)}(p, w3)`;
  const inside = c.wired('inside'), carve = inside && c.choice('mould') === 'carve', tight = c.choice('bound') === 'tight';
  const one = `${flt(steepK(c) * folds(c))}${c.has('push') ? ` * (1.0 + abs(${c.u('push')}))` : ''} / max(${c.u('careful')}, 0.05)`;
  const out = both ? 'vec2f(mould, mould)' : 'mould';
  // Outside the shape in "inside" the noise can only matter as far as it reaches: further away the answer is the shape
  // itself, to the last bit, and the noise is not asked (most rays of a picture never come that near).
  //   fill: the noise is at most "most" above its level, so its part is at most that over its slope.
  //   carve: the eaten skin is no further out than the shape, and the step towards it is longest where the noise is 1.
  const skip = !inside ? '' : `  let mould: f32 = ${c.vol('inside')}(w3).x;
${!carve ? `  if (mould * (${both ? usual : 'rise0'}) >= ${walls ? `(1.0 + abs(${c.u('level')}) - ${c.u('wall')})` : `(1.0 - ${c.u('level')})`} * size * 1.0001 && mould > 0.0) { return ${out}; }
` : tight ? `  let deep: f32 = max(${c.u('depth')}, 0.0) * ${UNIT};
  let eat: f32 = deep / 1.0198039;
  let fall: f32 = 0.5 * ${one} / size;
  let shore0: f32 = ${c.has('whole') ? `(0.2 + 1.0198039 * ${c.u('whole')})` : '0.2'} * eat;
  let both0: f32 = 2.0 * shore0 + eat * eat * fall;
  let rest0: f32 = shore0 * shore0 - eat * eat * 1.04;
  if (mould > 0.0 && mould >= -2.0001 * rest0 / max(both0 + sqrt(both0 * both0 + 4.0 * abs(rest0)), 0.000001)) { return ${out}; }
` : `  let deep: f32 = max(${c.u('depth')}, 0.0) * ${UNIT};
  if (mould > 0.0 && mould * deep * 1.25 * ${one} / size >= deep * ${c.has('whole') ? `(0.8039 - ${c.u('whole')})` : '0.8039'} * 1.0001) { return ${out}; }
`}`;
  return `  let size: f32 = max(${c.u('scale')}, 0.01) * ${UNIT} * min(max(${c.u('stretchX')}, 0.05), min(max(${c.u('stretchY')}, 0.05), max(${c.u('stretchZ')}, 0.05)));
  let rise0: f32 = ${flt(steep * folds(c))}${c.has('push') ? ` * (1.0 + abs(${c.u('push')}))` : ''} / max(${c.u('careful')}, 0.05);
${skip}  let rise: f32 = rise0;
  let v: f32 = ${n} - ${c.u('level')};
  var d: f32 = ${walls ? `(abs(v) - ${c.u('wall')})` : 'v'} * size / rise;
${both ? `  var real: f32 = ${walls ? `(abs(v) - ${c.u('wall')})` : 'v'} * size / (${usual});
` : ''}${c.wired('inside') ? (c.choice('mould') === 'carve' ? `  // "carve": the shape itself, eaten into by as much as the noise is high there, up to "depth" deep. (A soft square root:
  // steep where the noise is low, so the edges of the holes stay sharp, yet never steeper than 2.5 for a ray.)
  let high: f32 = clamp(0.5 * (v + ${c.u('level')}) + 0.5, 0.0, 1.0);
  // (how steep: as the first layer, the one that moves the surface most. The finer ones are steeper still, but so weak that
  // a ray that trusts the first one only oversteps them by a hair: "careful" and "dither" of the Volume Surface take that.)
  // (the noise only ever eats into the shape, so the shape itself is no further than the eaten surface: a ray goes the
  // whole way up to the shape in one step, and is only careful in the shell that the noise eats.)
${c.choice('bound') === 'tight' ? `  // "step limit" on tight. Over a way s the shape comes at most s nearer and the noise falls at most "fall" times s, so
  // the eaten skin is no nearer than the s where  -mould + s = eat * (sqrt(high + 0.04 - fall * s) - 0.2 - whole).
  // That is a square equation in s, and its root is the step: long where the noise is high and the hole deep (up to
  // 2.5 times the plain one), short at the skin. Inside the solid the same root with a minus: the same skin.
  let shore: f32 = max(-mould, 0.0) + ${c.has('whole') ? `(0.2 + 1.0198039 * ${c.u('whole')})` : '0.2'} * eat;
  let both: f32 = 2.0 * shore + eat * eat * fall;
  let rest: f32 = shore * shore - eat * eat * (high + 0.04);
  d = max(mould, -2.0 * rest / max(both + sqrt(both * both + 4.0 * abs(rest)), 0.000001));
` : `  d = max(mould, (mould + deep * ${c.has('whole') ? `((sqrt(high + 0.04) - 0.2) / 1.0198039 - ${c.u('whole')})` : '(sqrt(high + 0.04) - 0.2) / 1.0198039'}) / (1.0 + deep * 1.25 * ${flt(steepK(c) * folds(c))}${c.has('push') ? ` * (1.0 + abs(${c.u('push')}))` : ''} / max(${c.u('careful')}, 0.05) / size));
`}${both ? `  // How far really. Where the shape is "under" deep here, the skin lies where the noise is so high that it eats that
  // deep: "wanted". From the side that is as far as the noise needs to get there at its usual slope; straight up or
  // down it is as far as the value says. Both at once: as two slopes add up. Deeper than the noise can eat it is the shape.
  let under: f32 = max(-mould, 0.0);
  let wanted: f32 = ${c.has('whole') ? `${c.u('whole')} + ` : ''}under / max(deep, 0.0001);
  let value: f32 = mould + deep * ((sqrt(high + 0.04) - 0.2) / 1.0198039${c.has('whole') ? ` - ${c.u('whole')}` : ''});
  var aside: f32 = 1000000.0;
  if (wanted < 1.0) { let top: f32 = 1.0198039 * wanted + 0.2; aside = 2.0 * abs(top * top - 0.04 - high) * size / (${usual}); }
  real = min(max(mould, value * aside / sqrt(aside * aside + value * value + 0.000001)), mould + deep${c.has('whole') ? ` * max(1.0 - ${c.u('whole')}, 0.0)` : ''});
` : ''}` : both ? `  d = max(d, mould);
  real = max(real, mould);
` : `  d = max(d, mould);\n`) : ''}  return ${both ? 'vec2f(d, real)' : 'd'};`;
};
const distFn = (c) => c.fn('vdist', 'f32', () => distance(c), ', w3: vec3f');
const bothFn = (c) => c.fn('vdist2', 'vec2f', () => distance(c, true), ', w3: vec3f');
const COLOUR = { tab: 'Look', wakes: true, late: true, label: 'color', v: [0.8, 0.8, 0.8], help: 'the colour of the solid. A Volume Surface gives it in "surface" and "color"' };

export const volumeNoise = {
  group: 'Volume', title: 'Volume Noise', gizmo: { kind: 'space' }, fresh: { bound: 'tight', range: 'full' },
  also: ['Noise volume', 'Noise solid', 'Cave', 'Cavern', 'Gyroid', 'Sponge', 'Sea sponge', 'Sculpture', 'Lattice', 'Porous', 'Foam', 'Coral', 'Rock', 'Terrain 3D', 'Isosurface', 'TPMS', 'Fly through', 'Tunnel', 'Membrane', 'Worley 3D', 'Cellular 3D', 'Voronoi 3D', 'Cells', 'Bubbles', 'Froth', 'Swiss cheese', 'Pumice', 'Ridged', 'Ridges', 'Billow', 'Spray'],
  help: 'A solid made of a noise itself: every place where the noise is below "level" is rock, so there is no shape underneath and it never ends. ' +
    'Put a Camera inside it and fly through a cave, or wire a Shape 3D or an Extrude into "inside" for a coral, a sponge or a stone in that form. "walls" keeps only thin walls around the level, with open rooms on both sides. ' +
    '"gyroid" is waves that run into each other, "simplex" round lumps, "worley" round cells (bubbles, froth, a cheese with holes); "type" folds every layer into heaps (billow) or sharp ridges (ridged); "push" lets every finer layer follow the coarser ones, for folded rock. Behind it a Volume Surface and a Shade, and a Volume Displace or a Volume Combine (holes from a Volume Repeat) as for any solid. ' +
    'Many layers and a small "scale" are steep, and a ray then takes many steps: raise "steps" of the Volume Surface, and lower "careful" when holes show.',
  topics: ['3D>volumecode'], after: ['volumesurface', 'volumecombine', 'volumedisplace', 'shade'],
  icon: '<path d="M3 17c2-3 4-3 6-1s4 2 6-1 4-3 6 0"/><path d="M3 11c2-3 4-3 6-1s4 2 6-1 4-3 6 0"/><circle cx="7" cy="5.5" r="1.5"/><circle cx="16" cy="6" r="1"/>',
  uses: ['a cave of folded rock that a camera flies through, with water on its floor', 'a coral or a sponge in the form of a letter, from a gyroid inside an Extrude'],
  in: [{ name: 'inside', type: 'volume', help: 'optional: a solid the noise only fills, as a mould. Without it the noise fills all of space' }],
  types: { out: 'volume' },
  params: {
    noise: { v: 'gyroid', choice: ['gyroid', 'simplex', 'worley'], help: '"gyroid": waves that run into each other, the walls of a sponge, a membrane or a cave. "simplex": round lumps, as a Volume Displace has. "worley": cells, one point in each, and the noise is highest at the points: on "solid" what is left is the froth between round bubbles (raise "level" for thicker walls), on "walls" the skins of the bubbles, and "carve" eats round pits into the shape. It costs more than the others, about three times a gyroid: few "layers"' },
    fill: { v: 'solid', choice: ['solid', 'walls'], help: '"solid": all that is below "level" is rock. "walls": only what is near "level", as thin walls with rooms on both sides (a sponge, bone, foam)' },
    scale: { v: 30, min: 1, max: 1000, soft: [5, 150], help: 'how large the coarsest layer is, in % of the canvas height' },
    layers: { v: '3', choice: ['1', '2', '3', '4', '5', '6'], help: 'how many layers, each half as large and half as strong as the one before it: more is rougher, and every one costs a noise per step of every ray' },
    type: { late: true, v: 'smooth', choice: ['smooth', 'billow', 'ridged'], help: '"smooth": every layer as it is. "billow": every layer folded at its middle, so they pile up into soft heaps with sharp seams between them, as the Noise in 2D does; with "push" and many layers a gyroid becomes spray and foam. "ridged": folded the other way, sharp ridges with soft valleys between them: veins, cracks and creases, and with "carve" thin grooves cut into the shape' },
    range: { late: true, when: { noise: ['simplex', 'worley'] }, v: 'own', choice: ['own', 'full'], help: 'how far simplex and worley reach. "own": as they come, which is much less far than a gyroid, so the same "level" eats less of them, as older graphs have it. "full": spread over the whole range as a gyroid is, so the three kinds are alike under one "level" and one "depth": deeper holes and more contrast. A new Volume Noise has it on full' },
    mould: { late: true, needs: 'inside', v: 'fill', choice: ['fill', 'carve'], help: 'what the shape in "inside" does. "fill": the noise only fills it, as a mould. "carve": the shape stays whole and the noise eats into its surface, as deep as "depth" where the noise is highest: a ball of spray, a stone worn into' },
    depth: { late: true, when: { mould: ['carve'] }, v: 20, min: 0, max: 200, soft: [0, 60], help: 'for "carve": how deep the noise eats into the shape at most, in % of the canvas height. Deep holes take a ray many steps: when parts go missing, set "stop" of the Volume Surface to skin, or raise its "steps". Deeper than the shape is thick, the noise eats right through it and the holes are real' },
    whole: { late: true, when: { mould: ['carve'] }, v: 0, min: 0, max: 1, soft: [0, 0.6], help: 'for "carve": the part of the noise that leaves the shape as it is. 0: the noise eats wherever it is above its lowest. 0.25: where the noise is low the skin of the shape stays whole, smooth between the holes, and the holes are less deep' },
    level: { v: 0, min: -1, max: 1, help: 'where the surface lies in the noise: higher is more rock and narrower rooms, lower more air' },
    wall: { show: { fill: ['walls'] }, v: 0.08, min: 0.005, max: 1, soft: [0.01, 0.3], help: 'for "walls": how thick the walls are, in the units of the noise' },
    push: { wakes: true, late: true, v: 0, min: 0, max: 3, soft: [0, 1.5], help: 'every finer layer is pushed aside by what the layers before it add up to, so the fine ones follow the coarse ones: folded, flowing rock. 0 is off. It makes the noise steeper: lower "careful" when holes show' },
    speed: { wakes: true, late: true, v: 0, min: 0, max: 10, soft: [0, 2], help: 'how fast the rock changes where it is: 0 stands still' },
    seed: { v: 0, min: 0, max: 1000, step: 1, help: 'another number is another rock' },
    ...PLACE,
    stretchX: { tab: 'Place', label: 'stretch x', v: 1, min: 0.05, max: 20, soft: [0.2, 5], help: 'draws the pattern out from left to right: 3 is three times as long' },
    stretchY: { tab: 'Place', label: 'stretch y', v: 1, min: 0.05, max: 20, soft: [0.2, 5], help: 'the same up and down: below 1 gives layers of rock that lie flat' },
    stretchZ: { tab: 'Place', label: 'stretch z', v: 1, min: 0.05, max: 20, soft: [0.2, 5], help: 'the same from front to back: above 1 is a tunnel that runs into the distance' },
    careful: { tab: 'Advanced', late: true, v: 1, min: 0.1, max: 1, help: 'makes a ray take smaller steps: lower it when the solid shows holes or rings, which "push" and many layers can cause' },
    bound: { tab: 'Advanced', label: 'step limit', late: true, v: 'plain', choice: ['plain', 'tight'], help: 'how this noise answers a ray. "plain": as older graphs have it. "tight": it also says about how far its skin really is, so the shadows and the occlusion of a Shade that has it as "world" see the shape the camera sees, where they else lay a haze of shadow over it; and for "carve" a ray may step up to 2.5 times as far where a hole is deep, so fewer steps run out. With "stop" of the Volume Surface on skin the shape is the same. A new Volume Noise has it on tight' },
    colour: COLOUR,
    ...MATERIAL,
    glow: GLOW,
  },
  out: { out: () => '' },
  volume: {
    // (tight: y says that z is about how far the skin really is; see c.leans in compile.js)
    sdf: (c) => (tells(c) ? `  let both: vec2f = ${bothFn(c)}(p.xy, p);
  return vec4f(both.x, 1.0, both.y, 0.0);` : `  return vec4f(${distFn(c)}(p.xy, p));`),
    heat: glowRow((c) => `  return vec4f(${distFn(c)}(p.xy, p));`),
    color: (c) => (c.has('colour') ? `  return vec4f(${c.u('colour')}, 1.0);` : '  return vec4f(0.0);'),
    look: ownLook,
    density: (c) => plainRow('density', `${distFn(c)}(p.xy, p)`),
    own: (c) => `  return vec4f((p - vec3f(U.grid * vec2f(${c.u('x')}, ${c.u('y')}) * 0.01, ${c.u('z')} * ${UNIT})), 1.0);`,
  },
};
