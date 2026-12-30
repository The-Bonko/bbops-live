// bbops live — a fluid out of points, in the space of the picture.
//
// Fluid Surface is a large node: a Render Points draws every point as a ball, a Surface Smooth melts those balls
// into one skin, and a Shade gives it light. There is no mesh and no solver: any points will do.
//
// Surface Smooth blurs a depth, but only over what belongs together: a place that lies more than "join" in front is
// another surface, and takes no part. It looks to both sides at once, so a slope stays the slope it was (after the
// narrow-range filter of Truong and Yuksel, 2018). Where the surface ends, onto nothing or onto what lies far behind it,
// that side counts as lying a little behind the middle: so the blur is as wide at a rim as in the middle of the skin,
// and the rim bends away. (Leaving such a pair out, as it once did, makes the blur shrink to nothing towards every rim:
// a band of loose balls and stripes along the outline, wider the higher "smooth" is.) What is empty stays empty, but
// for the small holes that "close" fills before the blur (closeHoles): the outline is that of the balls. It is drawn
// between the texels, a pixel of the picture wide (cover), so it has none of their steps.
//
// Its depths follow the agreement on the camera (CONCEPT.md), and so does the normal it works out from them.

import { LENS, NOTHING, TONE } from './shade.js';

const TAPS = 16; // places on either side of the middle, per pass
// How much narrower every next pass is. A wide pass skips texels, and at a rim that leaves steps as wide as what it
// skips. Half as wide would skip half as many, land on the same steps and keep them; this does not share their rhythm.
const NARROWER = 0.375;
const FAR = '100000000.0'; // from here on there is nothing

// One way of the blur, over the raw texels of a grid. depth: the grid that says what belongs together.
// part: how much of the reach this pass has. A wide pass skips texels, which leaves a pattern as fine as what it skips;
// the passes after it are narrower each time (NARROWER), and take that away.
// of: the grid that is blurred, when that is another one (the colour).
const melt = (c, depth, dir, part = 1, of = null, around = false) => {
  c.read(depth); if (of) c.read(of);
  const text = meltText(c, depth, dir, part, of);
  return around ? solidAround(c, depth) + text.replace(/return ([^;]+);/g, 'return vec4f(($1).x, solid, 0.0, 0.0);') : text;
};
// How much of the nine texels around a place holds a surface, the middle counting most: 1 inside the fluid, 0 away from
// it, and a half where its outline runs. The outline of the balls goes from texel to texel, in steps; this number goes
// up evenly across it, so the outline can be drawn between the texels (cover, below). It is kept beside the depth.
// (Past the edge of the picture the fluid goes on as it was at the edge.)
const solidAround = (c, depth) => `  var solid: f32 = 0.0;
  let rim: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  for (var j: i32 = 0; j < 9; j++) {
    let d: vec2i = vec2i(j % 3, j / 3) - vec2i(1);
    if (${depth}Raw(clamp(c + d, vec2i(0), rim)).x < ${FAR}) { solid = solid + f32((2 - abs(d.x)) * (2 - abs(d.y))) / 16.0; }
  }
`;
// How much of a place in the picture the fluid covers: 1 inside its outline, 0 outside, and in between over the width of
// one pixel of the picture, along the line where half of what is around holds a surface.
const cover = (c) => c.fn('skinCover', 'f32', () => { c.read(c.grid); return `  let wide: f32 = clamp(U.view.x / U.render.x / U.cell / ${c.scale}, 0.1, 1.5); // a pixel, in texels
  return clamp(0.5 + (${c.grid}At(p).y - 0.5) / (0.5 * wide), 0.0, 1.0);`; });
const meltText = (c, depth, dir, part, of) => {
  return `  let mid: vec4f = ${of || depth}Raw(c);
  let z0: f32 = ${depth}Raw(c).x;
  if (z0 >= ${FAR}) { return mid; }
  let lens: vec4f = ${LENS(c)};
  // The reach is a length in space: further away it is smaller in the picture, as the balls are.
  let seen: f32 = lens.y * mix(1.0, lens.x / max(z0 / U.cell, 0.01 * lens.x), lens.z);
  let reach: f32 = clamp(${c.u('radius')} * seen / ${c.scale}, 0.0, 128.0)${part < 1 ? ` * ${part}` : ''};
  if (reach < 0.5) { return mid; }
  let gap: f32 = max(reach / ${TAPS}.0, 1.0);
  let join: f32 = max(${c.u('join')} * U.cell, 0.001);
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
${of ? '' : `  let back: f32 = min(0.5 * ${c.u('radius')}, 0.25 * ${c.u('join')}) * U.cell${part < 1 ? ` * ${part}` : ''};
`}  var acc: vec4f = mid;
  var total: f32 = 1.0;
  for (var k: i32 = 1; k <= ${TAPS}; k++) {
    let o: f32 = floor(f32(k) * gap + 0.5);
    if (o > reach) { break; }
    let d: vec2i = ${dir} * i32(o);
${of ? `    let ca: vec2i = c + d;
    let cb: vec2i = c - d;
    if (min(ca.x, min(ca.y, min(cb.x, cb.y))) < 0 || max(ca.x, cb.x) > last.x || max(ca.y, cb.y) > last.y) { break; }
    let za: f32 = ${depth}Raw(ca).x;
    let zb: f32 = ${depth}Raw(cb).x;
    let t: f32 = o / reach;
    let off: f32 = max(abs(za - z0), abs(zb - z0)) / join;
    let w: f32 = exp(-3.0 * t * t) * (1.0 - smoothstep(0.5, 1.0, off));
    if (w <= 0.0) { continue; }` : `    // Past the edge of the picture the surface goes on as it was at the edge.
    let za: f32 = ${depth}Raw(clamp(c + d, vec2i(0), last)).x;
    let zb: f32 = ${depth}Raw(clamp(c - d, vec2i(0), last)).x;
    // Nearer by more than "join" is another surface, in front of this one: that pair takes no part, so a slope stays the
    // slope it was. Further off than "join", or empty, is where this surface ends: there it counts as lying "back"
    // behind. So the blur is as wide at a rim as anywhere else, and the skin bends away there, as the side of a ball does.
    let off: f32 = (z0 - min(za, zb)) / join;
    let t: f32 = o / reach;
    let w: f32 = exp(-3.0 * t * t) * (1.0 - smoothstep(0.5, 1.0, off));
    if (w <= 0.0) { continue; }
    // A slope lies as far behind on one side as in front on the other; where a surface ends, it does not. (Further than
    // "join" needs no such look: a slope that steep has next to no part in this pair.)
    let ends: f32 = smoothstep(0.5, 1.0, abs(za + zb - 2.0 * z0) / join);
    let fa: f32 = (za - z0) / join;
    let fb: f32 = (zb - z0) / join;
    // (The min: the number that stands for nothing is so large that mixing with it loses the small numbers.)
    let na: f32 = mix(min(za, z0 + join), z0 + back, smoothstep(0.5, 1.0, fa) * max(ends, smoothstep(0.9, 1.0, fa)));
    let nb: f32 = mix(min(zb, z0 + join), z0 + back, smoothstep(0.5, 1.0, fb) * max(ends, smoothstep(0.9, 1.0, fb)));`}
    acc = acc + (${of ? `${of}Raw(ca) + ${of}Raw(cb)` : 'vec4f(na + nb)'}) * w;
    total = total + 2.0 * w;
  }
  return acc / total;`;
};
const ACROSS = 'vec2i(1, 0)', DOWN = 'vec2i(0, 1)';

// Closes the small holes in a skin: a sheet of drops that fly apart is as thin as one point, and the gaps between those
// points are holes, onto nothing or onto the fluid behind it. A place is a hole when the skin passes nearer on both
// sides of it, along two of the four lines through it (across, down and the two diagonals), and those two sides lie
// no further apart than twice "close". A gap between two loose drops has skin on one line only, so it stays open, and
// so does the outline, but for a notch that is narrower than that. The hole gets the depth of the skin on its sides,
// by how near each side is.
// Two wide drops close to each other have skin on two lines between them as well (the line from the one to the other
// and a diagonal), and got a thin bridge there. The line along that gap finds no skin at all, on either side. In a sheet
// of drops such a bare line runs between more drops, further along it; between two drops it runs out into the open. So
// from a place with a bare line it looks once more, "close" further along that line to both sides, for skin on both
// sides across it: without that on either side the place stays open.
const SIDE = 6; // places looked at on each side of a line, up to one and a half times "close"
const closeHoles = (c, depth) => {
  c.read(depth);
  return `  let z0: f32 = ${depth}Raw(c).x;
  let reach: f32 = clamp(${c.u('close')} * (${LENS(c)}).y / ${c.scale}, 0.0, 64.0);
  if (reach < 0.5) { return vec4f(z0); }
  let gap: f32 = max(reach / 4.0, 1.0);
  let join: f32 = max(${c.u('join')} * U.cell, 0.001);
  let near: f32 = z0 - 0.5 * ${c.u('close')} * U.cell; // nearer than this is the skin around a hole
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  var sum: f32 = 0.0;
  var lines: f32 = 0.0;
  var bare: vec4f = vec4f(0.0);
  for (var j: i32 = 0; j < 4; j++) {
    if (j == 3 && lines < 0.5) { break; } // two of the four can no longer be
    let d: vec2i = vec2i(1 - i32(j == 1), i32(j > 0) - 2 * i32(j == 3));
    var za: f32 = 0.0;
    var zb: f32 = 0.0;
    var oa: f32 = 0.0;
    var ob: f32 = 0.0;
    for (var k: i32 = 1; k <= ${SIDE}; k++) {
      let o: f32 = floor(f32(k) * gap + 0.5);
      if (oa == 0.0) {
        let t: vec2i = c + d * i32(o);
        if (min(t.x, t.y) < 0 || t.x > last.x || t.y > last.y) { oa = -1.0; } else {
          let z: f32 = ${depth}Raw(t).x;
          if (z < near) { za = z; oa = o; }
        }
      }
      if (ob == 0.0) {
        let t: vec2i = c - d * i32(o);
        if (min(t.x, t.y) < 0 || t.x > last.x || t.y > last.y) { ob = -1.0; } else {
          let z: f32 = ${depth}Raw(t).x;
          if (z < near) { zb = z; ob = o; }
        }
      }
      if (oa != 0.0 && ob != 0.0) { break; }
    }
    if (oa == 0.0 && ob == 0.0) { bare = bare + vec4f(f32(j == 0), f32(j == 1), f32(j == 2), f32(j == 3)); }
    if (oa > 0.0 && ob > 0.0 && oa + ob <= 2.0 * reach + 1.0 && abs(za - zb) < join) {
      sum = sum + (za * ob + zb * oa) / (oa + ob);
      lines = lines + 1.0;
    }
  }
  if (lines < 1.5) { return vec4f(z0); }
  for (var j: i32 = 0; j < 4; j++) {
    if (dot(bare, vec4f(f32(j == 0), f32(j == 1), f32(j == 2), f32(j == 3))) < 0.5) { continue; }
    let along: vec2i = vec2i(1 - i32(j == 1), i32(j > 0) - 2 * i32(j == 3));
    let across: vec2i = vec2i(-along.y, along.x);
    var goes: bool = false; // on: drops on both sides of the line, further along it
    for (var e: i32 = -1; e <= 1; e = e + 2) {
      let start: vec2i = c + along * (e * i32(reach + 0.5));
      var sides: i32 = 0;
      for (var g: i32 = -1; g <= 1; g = g + 2) {
        for (var k: i32 = 1; k <= ${SIDE}; k++) {
          let t: vec2i = start + across * (g * i32(floor(f32(k) * gap + 0.5)));
          if (min(t.x, t.y) < 0 || t.x > last.x || t.y > last.y) { break; }
          if (${depth}Raw(t).x < near) { sides = sides + 1; break; }
        }
      }
      if (sides == 2) { goes = true; }
    }
    if (!goes) { return vec4f(z0); }
  }
  return vec4f(sum / lines);`;
};

// Tidies what "close" leaves: a small patch of another depth goes with what is around it. Around every place it looks at
// a disc as wide as "close", and counts how much of it lies as far as the place itself, how much lies nearer (in front
// by more than "join"), how much lies behind and how much is empty.
// - A hole onto the fluid behind, with the skin in front over most of the disc, takes the depth of that skin.
// - A shred in front of a fluid, far smaller than what is behind it, goes: it would be a shard of glass with a rim.
// - An empty place with fluid over most of the disc is a notch in the outline, and is filled.
// Fluid never becomes empty, so a loose drop and a thin stream in front of nothing stay as they are.
const AROUND = 24; // places in the disc, spread evenly over it
const MOST = 15; // so many of them is more than half for certain: a straight edge has 12, give or take the few it misses
const tidy = (c, depth) => {
  c.read(depth);
  const tap = `    let r: f32 = reach * sqrt((f32(k) + 0.5) / ${AROUND}.0);
    let t: vec2i = c + vec2i(floor(vec2f(cos(f32(k) * 2.399963), sin(f32(k) * 2.399963)) * r + 0.5));
    var z: f32 = ${FAR};
    if (min(t.x, t.y) >= 0 && t.x <= last.x && t.y <= last.y) { z = ${depth}Raw(t).x; }`;
  return `  let z0: f32 = ${depth}Raw(c).x;
  let reach: f32 = clamp(${c.u('close')} * (${LENS(c)}).y / ${c.scale}, 0.0, 64.0);
  if (reach < 1.5) { return vec4f(z0); }
  let join: f32 = max(${c.u('join')} * U.cell, 0.001);
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  var nearest: f32 = ${FAR};
  var same: f32 = 1.0;
  var back: f32 = 0.0;
  var backSum: f32 = 0.0;
  var fluid: f32 = 0.0;
  for (var k: i32 = 0; k < ${AROUND}; k++) {
${tap}
    if (z >= ${FAR}) { continue; }
    fluid = fluid + 1.0;
    nearest = min(nearest, z);
    if (abs(z - z0) < join) { same = same + 1.0; }
    if (z > z0 + join) { back = back + 1.0; backSum = backSum + z; }
  }
  if (z0 >= ${FAR} && fluid < ${MOST}.0) { return vec4f(z0); }
  if (z0 < ${FAR} && nearest >= z0 - join) {
    if (back > 2.0 * same) { return vec4f(backSum / back); }
    return vec4f(z0);
  }
  var front: f32 = 0.0;
  var frontSum: f32 = 0.0;
  for (var k: i32 = 0; k < ${AROUND}; k++) {
${tap}
    if (z < nearest + join) { front = front + 1.0; frontSum = frontSum + z; }
  }
  // Most of the disc has to be skin in front: a slope seen from its side has as much in front of a place as behind it,
  // and a ball in front of the edge of another fills less than half.
  if (z0 >= ${FAR} || front >= ${MOST}.0) { return vec4f(frontSum / front); }
  if (back > 2.0 * (same + front)) { return vec4f(backSum / back); }
  return vec4f(z0);`;
};

// Where the surface is at a texel, in front of the camera, in cells.
const spot = (c) => c.fn('spot', 'vec3f', () => `  let lens: vec4f = ${LENS(c)};
  let away: f32 = far / U.cell;
  return vec3f((p - U.grid * 0.5) / max(lens.y * mix(1.0, lens.x / max(away, 0.01 * lens.x), lens.z), 0.0001), lens.x - away);`, ', far: f32');

export const surfaceSmooth = {
  group: 'Filter', title: 'Surface Smooth', also: ['Depth Blur', 'Bilateral', 'Screen space fluid', 'Skin', 'Melt', 'Metaballs'], mask: false,
  help: 'Melts the balls of a Render Points into one skin: it smooths a depth, and only joins what lies close together in depth, so a drop in front of the rest stays a drop. ' +
    '"normal" is where that skin faces, for a Shade. A colour wired into "source" is smoothed along with it, and comes out of "out". Fluid Surface holds all of it in one node.',
  in: [{ name: 'depth', type: 'mono', label: 'depth', default: `vec4f(${NOTHING})`, help: 'how far the surface is from the camera, in pixels: the depth of a Render Points' },
    { name: 'source', type: 'color', help: 'the colours of that surface, to smooth along with it' },
    { name: 'value', type: 'color', help: 'one more picture of that surface to smooth along with it, drawn the way its colours are: a number of the points as a grey, times how much of a point is there. It comes out of "value" as that number' }],
  types: { depth: { type: 'mono', label: 'depth' }, normal: { type: 'color', label: 'normal' }, out: 'color', value: { type: 'mono', label: 'value' } }, onAsk: ['value'],
  params: {
    radius: { v: 30, min: 0, max: 200, soft: [0, 60], px: true, help: 'how far it smooths, in pixels: about the size of a ball' },
    join: { v: 60, min: 1, max: 1000, soft: [1, 200], px: true, help: 'how far two places may lie apart in depth and still melt together, in pixels. Keep it larger than a ball: below that every ball is a surface of its own, with a dark rim, and a high "radius" makes flat blocks of them' },
    close: { late: true, v: 12, min: 0, max: 100, soft: [0, 40], px: true, help: 'how wide a hole in the skin may be and still be closed, in pixels: the gaps in a thin sheet of drops that fly apart. The outline and loose drops stay as they are. 0 closes nothing' },
    passes: { v: '3', choice: ['1', '2', '3', '4'], help: 'how many times it goes over the surface, less far each time: more is smoother, and costs more' },
    grid: { v: 'fine', choice: ['fine', 'full', 'half'], help: 'how fine the surface is worked out; "fine" is as fine as the picture of a Render Points, "half" is for a slow computer' },
  },
  hold: {
    prec: 'f32',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: (c0) => {
      const list = [
        { to: '', body: (c) => `  return vec4f(${c.in('depth')}.x);` },
        { to: 'b', body: (c) => closeHoles(c, c.grid) },
        { to: '', body: (c) => tidy(c, c.gridB) },
      ];
      const passes = +c0.choice('passes') || 1;
      for (let n = 0; n < passes; n++) list.push({ to: 'b', body: (c) => melt(c, c.grid, ACROSS, NARROWER ** n) }, { to: '', body: (c) => melt(c, c.gridB, DOWN, NARROWER ** n, null, n === passes - 1) });
      // The normal: the slope on both sides, or on one side where the other is another surface.
      if (c0.asked('normal')) list.push({ to: 'n', prec: 'f16', body: (c) => {
        c.read(c.grid);
        const at = spot(c);
        return `  let z0: f32 = ${c.grid}Raw(c).x;
  if (z0 >= ${FAR}) { return vec4f(0.0); }
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let join: f32 = max(${c.u('join')} * U.cell, 0.001);
  let here: vec3f = ${at}(p, z0);
  var slope: vec2f = vec2f(0.0);
  for (var k: i32 = 0; k < 2; k++) {
    let d: vec2i = vec2i(1 - k, k);
    let za: f32 = ${c.grid}Raw(min(c + d, last)).x;
    let zb: f32 = ${c.grid}Raw(max(c - d, vec2i(0))).x;
    let to: vec2f = vec2f(d) * ${c.scale};
    let a: vec3f = ${at}(p + to, za) - here;
    let b: vec3f = here - ${at}(p - to, zb);
    let wa: f32 = select(0.0, 1.0, abs(za - z0) < join);
    let wb: f32 = select(0.0, 1.0, abs(zb - z0) < join);
    let run: vec3f = a * wa + b * wb;
    let rise: f32 = run.z / max(select(run.y, run.x, k == 0), 0.0001);
    if (k == 0) { slope.x = rise; } else { slope.y = rise; }
  }
  return vec4f(normalize(vec3f(-slope, 1.0)), 1.0);`;
      } });
      // The colours, and with a wire into "value" that picture as well: each through the same steps.
      const along = (input, to, via) => [
        { to, prec: 'f16', body: (c) => { c.read(c.grid); return `  let me: vec4f = ${c.grid}Raw(c);
  if (me.x >= ${FAR}) {
    // The outline is drawn between the texels (cover), so a texel just outside the fluid has the colour of the fluid beside it.
    var beside: vec4f = vec4f(0.0);
    if (me.y <= 0.0) { return beside; }
    // (the colour ends a little before the depth does, so it also looks further in: as far as a texel of the fluid does, below)
    for (var j: i32 = 0; j < 18; j++) {
      let d: vec2f = vec2f(vec2i(j % 3, (j / 3) % 3) - vec2i(1)) * select(${c.scale}, 2.0, j > 8);
      let s: vec4f = ${c.in(input, 'p + d')};
      if (s.a > beside.a) { beside = s; }
      if (beside.a >= 0.999) { break; }
    }
    return beside;
  }
  var best: vec4f = ${c.in(input)};
  // The colour ends a little before the depth does. The blur would draw that empty edge inwards, and the fluid would be
  // see-through along its outline, so the edge takes the colour of the most solid place beside it.
  for (var k: i32 = 0; k < 4; k++) {
    let d: vec2f = select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), k < 2) * select(-1.5, 1.5, (k & 1) == 0);
    let s: vec4f = ${c.in(input, 'p + d')};
    if (s.a > best.a) { best = s; }
  }
  // A hole that was closed has no colour of its own: it takes that of the nearest place that has one.
  let reach: f32 = ${c.u('close')} * (${LENS(c)}).y;
  if (best.a < 0.5 && reach >= 0.5) {
    let gap: f32 = max(reach / 4.0, 1.0);
    for (var k: i32 = 1; k <= ${SIDE}; k++) {
      for (var j: i32 = 0; j < 8; j++) {
        let d: vec2f = vec2f(f32(1 - i32(j % 4 == 1)), f32(i32(j % 4 > 0) - 2 * i32(j % 4 == 3))) * select(-1.0, 1.0, j < 4);
        let s: vec4f = ${c.in(input, 'p + d * f32(k) * gap')};
        if (s.a > best.a) { best = s; }
      }
      if (best.a >= 0.5) { break; }
    }
  }
  return best;`; } },
        { to: via, prec: 'f16', body: (c) => melt(c, c.grid, ACROSS, 0.5, `${c.grid}_${to}`) },
        { to, prec: 'f16', body: (c) => melt(c, c.grid, DOWN, 0.5, `${c.grid}_${via}`) }];
      if (c0.asked('out')) list.push(...along('source', 'c', 'd'));
      if (c0.asked('value') && c0.wired('value')) list.push(...along('value', 'v', 'w'));
      return list;
    },
  },
  out: {
    // Between its texels, but never halfway between a surface and nothing, or between two surfaces.
    // The outline lies between the texels (cover): just outside the last texel of the fluid the surface goes on as it is there.
    depth: (c) => `  if (${cover(c)}(p) <= 0.0) { return vec4f(${NOTHING}); }
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let q: vec2f = p / ${c.scale} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  // The nearest texel that holds a surface.
  var near: f32 = ${FAR};
  var most: f32 = -1.0;
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let z: f32 = ${c.grid}Raw(clamp(o + a, vec2i(0), last)).x;
    let w: f32 = mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y));
    if (z < ${FAR} && w > most) { most = w; near = z; }
  }
  if (near >= ${FAR}) { return vec4f(${NOTHING}); }
  var acc: f32 = 0.0;
  var total: f32 = 0.0;
  for (var k: i32 = 0; k < 4; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let z: f32 = ${c.grid}Raw(clamp(o + a, vec2i(0), last)).x;
    if (abs(z - near) >= ${c.u('join')} * U.cell) { continue; }
    let w: f32 = mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y));
    acc = acc + z * w;
    total = total + w;
  }
  if (total < 0.0001) { return vec4f(near); }
  return vec4f(acc / total);`,
    // (the texels without a surface hold no normal: the mean of those that do, times how much the fluid covers)
    normal: (c) => { c.read(`${c.grid}_n`); return `  let nv: vec4f = ${c.grid}_nAt(p);
  if (nv.w <= 0.001) { return vec4f(0.0); }
  let covers: f32 = ${cover(c)}(p);
  return vec4f(nv.xyz / nv.w * covers, covers);`; },
    out: (c) => { c.read(`${c.grid}_c`); return `  return ${c.grid}_cAt(p) * ${cover(c)}(p);`; },
    // (a picture that comes in as colours do, times how much is there: the number itself is what is left of that)
    value: (c) => { if (!c.wired('value')) return '  return vec4f(0.0);'; c.read(`${c.grid}_v`); return `  let v: vec4f = ${c.grid}_vAt(p);
  return vec4f(select(0.0, v.x / max(v.a, 0.0001), v.a > 0.001));`; },
  },
  uses: ['balls of a liquid melted into one skin', 'a cloud of depth points made into a smooth relief'],
};

// The knobs of Fluid Surface. Its order is that of the numbers in the kernels: only add at the end.
const FLUID = {
  size: { v: 1.5, min: 0.1, max: 20, soft: [0.5, 10], help: 'how large the ball around every point is, in sizes of the point. Larger closes the holes between points that lie apart, and those holes are what flickers' },
  smooth: { v: 30, min: 0, max: 200, soft: [0, 60], help: 'how far the balls melt into each other, in pixels: about the size of a ball. 0 shows the loose balls' },
  join: { tab: 'Skin', v: 60, min: 1, max: 1000, soft: [1, 200], help: 'how far apart in depth two parts may lie and still be one skin, in pixels. Keep it larger than a ball: below that every ball is a skin of its own, with a dark rim, and a high "smooth" makes flat blocks of them' },
  gloss: { v: 0.8, min: 0, max: 5, help: 'how strong the shine of the lamps is' },
  fresnel: { tab: 'Light', v: 0.8, min: 0, max: 3, help: 'how strongly it mirrors what is around it at its rim' },
  clear: { tab: 'Look through', v: 0.85, min: 0, max: 1, help: 'how much of the picture in "behind" you see through it; it needs a wire into "behind"' },
  refraction: { v: 50, min: -500, max: 500, soft: [-100, 100], help: 'how far it bends what is behind it, in pixels' },
  haze: { tab: 'Look through', v: 16, min: 0, max: 200, soft: [0, 60], help: 'how blurry what is behind it gets where it is thick, in pixels; 0 is as clear as glass' },
  reach: { tab: 'Look through', v: 80, min: 1, max: 5000, soft: [10, 400], help: 'how thick it is, in pixels, where what is behind it takes on the colour of the points; thinner is clearer, thicker is darker' },
  close: { tab: 'Skin', late: true, v: 12, min: 0, max: 100, soft: [0, 40], help: 'how wide a hole in the skin may be and still be closed, in pixels: the gaps in a thin sheet of drops that fly apart. The outline and loose drops stay as they are. 0 closes nothing' },
};
// A number of the points as a picture of the skin: which material is where.
const MATERIAL = { material: { tab: 'Skin', v: '', code: true, line: true, late: true, port: false, help: 'the name of a number on the points that says which material a point is, such as the "material" a Point Attribute wrote: 0 on one paint, 1 on the other. The output "material" is then that number over the skin, as smooth as its colours: wire it into the "look mask" of a Surface behind "surface", and the fluid has one look where it is 0 and another where it is 1. Empty: no such picture' } };
// How fine the skin is worked out: "fine" is a texel for every CSS pixel (as fine as the picture of a Render Points),
// "full" one for every cell of the canvas, a quarter of the texels. The governor of the runtime asks for "full" on a
// device that cannot keep up (weblimits.js coarserSkins): the skin is most of what a fluid costs there, and it does not
// get cheaper with fewer pixels in the picture, as its grids go with the page and not with the picture.
const SKIN = { grid: { tab: 'Skin', v: 'fine', choice: ['fine', 'full'], port: false, help: 'how fine the skin is worked out: "fine" has a texel for every pixel of the page, "full" a quarter of those, for a slow computer: softer at the rim, and about a quarter of the cost' } };
const FLUID_TONE = TONE('Light');
const PORTS = [
  { name: 'points', type: 'points', help: 'the points the fluid is made of; their colour is its colour' },
  { name: 'behind', type: 'color', help: 'what lies behind the fluid, seen through it and bent. Nothing wired: the fluid is not see-through, like paint' },
  { name: 'camera', type: 'camera', help: 'a Camera (or a Camera Blend) to look through; without one you look straight from the front' },
  { name: 'light', type: 'light', help: 'a Light, or a row of Lights, with a place and a z. Nothing wired: a light from the top left' },
  { name: 'around', type: 'color', help: 'a panorama of what is all around, which the fluid mirrors at its rim ("fresnel"): its width is once around, its middle row the horizon. Show the same panorama behind the fluid with a Panorama node into "behind". Nothing wired: a plain colour' },
  { name: 'picture', type: 'color', help: 'a picture to lay on the fluid, an Image or any other: every point shows it where the point was made (its home), and the skin carries that place along, so a photo or a logo pours, spreads and folds with the liquid, as sharp as the picture where it is not stretched. It takes the place of the colours of the points. Nothing wired: their colours' },
];
export const fluidSurface = {
  group: 'Points', title: 'Fluid Surface', also: ['Water', 'Liquid', 'Screen space fluid', 'Metaballs', 'Blobs', 'Skin', 'Goo', 'Splash'],
  help: 'Makes one liquid skin out of points: water, paint, goo. Any points will do, standing still or in a block. Make "size" so large that the balls overlap, then raise "smooth" until they melt. ' +
    'Wire a picture into "behind" to look through it: the thicker the fluid, the more it bends, colours and blurs that picture. It covers only the fluid: put it over a background with a Blend. "surface" is the fluid with its look but without its light, for a Shade that lights it together with other surfaces ("light" and "behind" then go into that Shade). The other outputs are the surface without the light, to give it a look of your own: "depth" and "normal" after the smoothing, "thickness", and "mask" where there is fluid, for another Shade, a Depth Composite or any other node. Dive in to see the small nodes it is made of.',
  in: PORTS,
  types: { out: 'color', surface: 'surface', depth: { type: 'mono', label: 'depth' }, normal: { type: 'color', label: 'normal' }, thickness: { type: 'mono', label: 'thickness' }, mask: { type: 'mono', label: 'mask' }, material: { type: 'mono', label: 'material' } },
  // What a Fluid Surface made in the editor starts with: its own light adds up as light, as in a Shade. An older graph keeps what it had.
  fresh: { tone: 'film' },
  params: { ...FLUID, ...FLUID_TONE, ...MATERIAL, ...SKIN },
  out: { out: () => '  return vec4f(0.0);', surface: () => '  return vec4f(0.0);', depth: () => `  return vec4f(${NOTHING});`, normal: () => '  return vec4f(0.0);', thickness: () => '  return vec4f(0.0);', mask: () => '  return vec4f(0.0);', material: () => '  return vec4f(0.0);' },
  inside: {
    nodes: {
      in: { type: 'subin', x: 40, y: 80, ports: PORTS.map(({ name, help }) => ({ name, help })), knobs: Object.entries(FLUID).map(([name, p]) => ({ name, ...p })) },
      balls: { type: 'renderpoints', x: 340, y: 80, params: { blend: 'depth', soft: 0, grid: 'fine' }, ports: ['scale'] },
      skin: { type: 'surfacesmooth', x: 640, y: 80, ports: ['radius', 'join', 'close'] },
      thick: { type: 'blur', x: 640, y: 360, params: { grid: 'half' }, ports: ['radius'] },
      // What is behind gets blurry with the thickness. Without a picture behind it there is nothing to blur.
      deep: { type: 'kernel', x: 940, y: 360, only: 'behind', params: { gives: 'mono', code: '// 0 where it is thin, towards 1 where it is thicker than "reach".\nreturn vec4f(1.0 - exp(-max(a.x, 0.0) / max(b.x, 1.0)));' } },
      haze: { type: 'blur', x: 1240, y: 360, only: 'behind', params: { grid: 'fine' }, ports: ['radius'] },
      shade: { type: 'shade', x: 1540, y: 80, params: { rough: 0.25 }, ports: ['gloss', 'fresnel', 'clear', 'refraction', 'reach'] },
      out: { type: 'subout', x: 1840, y: 80, ports: [{ name: 'out' }, { name: 'surface' }, { name: 'depth' }, { name: 'normal' }, { name: 'thickness' }, { name: 'mask' }] },
      look: { type: 'surface', x: 1540, y: 840, params: { rough: 0.25 }, ports: ['gloss', 'fresnel', 'clear', 'refraction', 'reach', 'haze'] },
      cover: { type: 'split', x: 1540, y: 640 },
      // With a picture: every point draws its home (where it was made, from 0 to 1 over the canvas) as its colour, the
      // skin smooths that place as it smooths colours, and the picture is read at the place the skin holds at every pixel.
      home: { type: 'pointcode', x: 140, y: 280, only: 'picture', title: 'home as colour', params: { code: '// Where the point was made, from 0 to 1 over the canvas, as its colour (times its coverage, as colours are).\nq.col = vec4f(vec3f(q.home.x / U.grid.x, q.home.y / U.grid.y, 0.0) * q.col.a, q.col.a);' } },
      paint: { type: 'kernel', x: 940, y: 80, only: 'picture', title: 'the picture at home', params: { gives: 'color', code: '// The skin holds, at every pixel, the home of the fluid there (times how much fluid). The picture is read at that home.\nlet cover = a.a;\nlet home = a.xy / max(cover, 0.0001) * U.grid;\nlet pic = B(home);\nreturn vec4f(pic.rgb, 1.0) * cover;' } },
    },
    wires: [
      ['in.points', 'balls.points', { unless: 'picture' }], ['in.camera', 'balls.camera'], ['in.size', 'balls.p:scale'],
      ['in.points', 'home.points'], ['home.out', 'balls.points'], ['skin.out', 'paint.a'], ['in.picture', 'paint.b'], ['paint.out', 'shade.source'], ['paint.out', 'look.source'],
      ['balls.depth', 'skin.depth'], ['balls.out', 'skin.source'], ['in.smooth', 'skin.p:radius'], ['in.join', 'skin.p:join'], ['in.close', 'skin.p:close'],
      ['balls.thickness', 'thick.source'], ['in.smooth', 'thick.p:radius'],
      ['skin.out', 'shade.source', { unless: 'picture' }], ['skin.depth', 'shade.depth'], ['skin.normal', 'shade.normal'], ['thick.out', 'shade.thickness'],
      ['thick.out', 'deep.a'], ['in.reach', 'deep.b'], ['in.behind', 'haze.source'], ['deep.out', 'haze.drive'], ['in.haze', 'haze.p:radius'], ['haze.out', 'shade.behind'], ['in.light', 'shade.light'], ['in.around', 'shade.around'],
      ['in.gloss', 'shade.p:gloss'], ['in.fresnel', 'shade.p:fresnel'], ['in.clear', 'shade.p:clear'], ['in.refraction', 'shade.p:refraction'], ['in.reach', 'shade.p:reach'],
      ['shade.out', 'out.out'], ['skin.depth', 'out.depth'], ['skin.normal', 'out.normal'], ['thick.out', 'out.thickness'],
      ['skin.normal', 'cover.source'], ['cover.a', 'out.mask'],
      ['skin.out', 'look.source', { unless: 'picture' }], ['skin.depth', 'look.depth'], ['skin.normal', 'look.normal'], ['thick.out', 'look.thickness'],
      ['in.gloss', 'look.p:gloss'], ['in.fresnel', 'look.p:fresnel'], ['in.clear', 'look.p:clear'], ['in.refraction', 'look.p:refraction'], ['in.reach', 'look.p:reach'], ['in.haze', 'look.p:haze'],
      ['look.surface', 'out.surface'],
    ].map(([from, to, more]) => ({ from: from.split('.'), to: to.split('.'), ...more })),
  },
  uses: ['water with light in it', 'paint that melts together on a flat canvas'],
};
// What is inside goes with "tone": without it the graph above, as it always was; with it the Shade in there works with
// light, and "exposure" is one more knob. The output "surface" has no light, so it stays the same.
const toned = new Map();
// With "material": the points once more, now with that number as their colour, through the same skin.
export const fluidInside = (params) => {
  const tone = params?.tone ?? 'off', { exposure } = FLUID_TONE, name = String(params?.material ?? '').trim().replace(/[^\w]/g, '');
  const coarse = params?.grid === 'full';
  if (tone === 'off' && !name && !coarse) return fluidSurface.inside;
  const key = tone + ' ' + name + (coarse ? ' full' : '');
  if (!toned.has(key)) {
    const g = structuredClone(fluidSurface.inside), wire = (from, to) => g.wires.push({ from: from.split('.'), to: to.split('.') });
    if (tone !== 'off') {
      g.nodes.in.knobs.push({ name: 'exposure', v: exposure.v, min: exposure.min, max: exposure.max, soft: exposure.soft, tab: exposure.tab, late: true, help: exposure.help });
      Object.assign(g.nodes.shade.params, { tone }); g.nodes.shade.ports.push('exposure');
      wire('in.exposure', 'shade.p:exposure');
    }
    if (name) {
      g.nodes.tag = { type: 'pointcode', x: 340, y: 600, title: 'material as colour', params: { code: `// The number "${name}" of every point as its colour, so it can be drawn and smoothed as colours are.\nq.col = vec4f(vec3f(@${name}) * q.col.a, q.col.a);` } };
      g.nodes.which = { type: 'renderpoints', x: 640, y: 600, params: { blend: 'depth', soft: 0, grid: 'fine' }, ports: ['scale'] };
      g.nodes.out.ports.push({ name: 'material' });
      wire('in.points', 'tag.points'); wire('tag.out', 'which.points'); wire('in.camera', 'which.camera'); wire('in.size', 'which.p:scale'); wire('which.out', 'skin.value'); wire('skin.value', 'out.material');
    }
    if (coarse) for (const k of ['balls', 'which', 'skin']) if (g.nodes[k]) g.nodes[k].params = { ...g.nodes[k].params, grid: 'full' };
    toned.set(key, g);
  }
  return toned.get(key);
};
