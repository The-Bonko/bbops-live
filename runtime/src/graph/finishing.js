// bbops live — Finishing: Film Finish (grain, tape, tube, subpixels), Pixel Sort and Pixel Stretch. A picture goes in, the
// same picture comes out as it would look on film, on a tape, on an old screen, or broken on purpose. Each one is a
// function of the place and the step, so it composes like any Filter and plays back the same every time.
// (After the bbops suite of Houdini COPs: the idea and the settings, not the code.)
import { LUMA } from '../core/colour.js';

const W = LUMA;
const TAU = '6.28318531';

export const filmfinish = {
  group: 'Filter', title: 'Film Finish', also: ['Grain', 'Film grain', 'VHS', 'CRT', 'Analog', 'Scanlines', 'Subpixels', 'Chromatic aberration', 'Old film', 'Dust and scratches', 'Vignette', 'Retro screen'],
  help: 'Finishes a picture as film, a tape or an old screen would show it: grain, dust, a split of the colours, the wobble and colour bleed of a tape, scanlines, a curved glass and the three stripes of a screen. ' +
    'Every part is off at 0, so one node is a light grain or a whole broken television. Put it last, before the Output.',
  in: [{ name: 'source', type: 'color', help: 'the picture to finish' }],
  types: { out: 'color' },
  moves: true,
  uses: ['a title that looks shot on film', 'a screen in an exhibition that shows an old television'],
  params: {
    grain: { v: 0.18, min: 0, max: 1, soft: [0, 0.6], help: 'how strong the grain is' },
    split: { v: 1.5, min: 0, max: 40, soft: [0, 12], px: true, help: 'how far red and blue come apart, in pixels, more towards the edges' },
    scanlines: { v: 0, min: 0, max: 1, help: 'how dark the lines of an old screen are' },
    vignette: { v: 0.25, min: 0, max: 1, help: 'how much the corners darken' },
    grainSize: { tab: 'Film', label: 'grain size', v: 1.5, min: 1, max: 12, soft: [1, 6], px: true, help: 'the size of one grain, in pixels' },
    dust: { tab: 'Film', v: 0, min: 0, max: 1, help: 'specks and scratches that come and go' },
    flicker: { tab: 'Film', v: 0, min: 0, max: 1, help: 'how much the brightness jumps from step to step' },
    bleed: { tab: 'Tape', v: 0, min: 0, max: 60, soft: [0, 24], px: true, help: 'how far the colour smears to the right, as on a video tape' },
    wobble: { tab: 'Tape', v: 0, min: 0, max: 60, soft: [0, 16], px: true, help: 'how far lines shake sideways' },
    tracking: { tab: 'Tape', v: 0, min: 0, max: 1, help: 'a band of noise that rolls down the picture' },
    lineSize: { tab: 'Screen', label: 'line size', v: 4, min: 2, max: 24, soft: [2, 10], px: true, help: 'the distance between two scanlines, in pixels' },
    curve: { tab: 'Screen', v: 0, min: 0, max: 1, help: 'how round the glass is: the picture bends in at the corners' },
    subpixels: { tab: 'Screen', v: 0, min: 0, max: 1, help: 'how clearly the red, green and blue stripes of a screen show' },
    subSize: { tab: 'Screen', label: 'stripe size', v: 6, min: 3, max: 90, soft: [3, 30], px: true, help: 'the width of one pixel of the screen (three stripes), in pixels' },
  },
  out: {
    out: (c) => `  let grid: vec2f = U.grid;
  let fr: u32 = u32(max(U.frame, 0.0));
  let mid: vec2f = grid * 0.5;
  let cq: vec2f = (p - mid) / mid;
  let k: f32 = ${c.u('curve')};
  let bent: vec2f = cq * (vec2f(1.0) + k * 0.16 * vec2f(cq.y * cq.y, cq.x * cq.x));
  var at: vec2f = mid + bent * mid;
  let inside: f32 = step(abs(bent.x), 1.0) * step(abs(bent.y), 1.0);
  let row: u32 = u32(max(floor(at.y / 2.0), 0.0));
  let wob: f32 = ${c.u('wobble')};
  at.x = at.x + wob * ((rnd(row, fr / 2u, 11u) - 0.5) * 0.5 + 0.5 * sin(at.y / grid.y * 40.0 + f32(fr) * 0.11));
  let tr: f32 = ${c.u('tracking')};
  let bandAt: f32 = fract(f32(fr) * 0.004 + 0.3) * (grid.y * 1.3) - grid.y * 0.15;
  let band: f32 = tr * smoothstep(grid.y * 0.08, 0.0, abs(at.y - bandAt));
  at.x = at.x + band * (rnd(row, fr, 13u) - 0.5) * grid.x * 0.08;
  let off: vec2f = normalize(cq + vec2f(0.0001)) * ${c.u('split')} * clamp(length(cq), 0.15, 1.5);
  let s: vec4f = ${c.in('source', 'at')};
  let sr: vec4f = ${c.in('source', 'at + off')};
  let sb: vec4f = ${c.in('source', 'at - off')};
  var col: vec3f = vec3f(sr.r, s.g, sb.b);
  var al: f32 = max(s.a, max(sr.a, sb.a));
  let bl: f32 = ${c.u('bleed')};
  if (bl > 0.5) {
    var sum: vec3f = col;
    var n: f32 = 1.0;
    for (var i: i32 = 1; i <= 6; i = i + 1) {
      let t: vec4f = ${c.in('source', 'at - vec2f(bl * f32(i) / 6.0, 0.0)')};
      sum = sum + t.rgb;
      al = max(al, t.a * 0.6);
      n = n + 1.0;
    }
    let smear: vec3f = sum / n;
    col = vec3f(dot(col, ${W})) + (smear - vec3f(dot(smear, ${W})));
  }
  let noise: f32 = rnd(u32(max(at.x / 2.0, 0.0)), row, fr + 17u);
  col = col + vec3f((noise - 0.5) * band * 0.9);
  al = max(al, band * 0.6);
  let gs: f32 = max(${c.u('grainSize')}, 1.0);
  let gp: vec2u = vec2u(u32(max(p.x / gs, 0.0)), u32(max(p.y / gs, 0.0)));
  let gn: f32 = rnd(gp.x, gp.y, fr + 1u) + rnd(gp.x, gp.y, fr + 7919u) - 1.0;
  let lum: f32 = clamp(dot(col, ${W}), 0.0, 1.0);
  col = col + vec3f(gn * ${c.u('grain')} * (0.35 + 1.3 * lum * (1.0 - lum)) * al);
  let dust: f32 = ${c.u('dust')};
  if (dust > 0.0) {
    let cell: f32 = max(grid.y / 14.0, 8.0);
    let id: vec2u = vec2u(u32(max(p.x / cell, 0.0)), u32(max(p.y / cell, 0.0)));
    let who: f32 = rnd(id.x, id.y, fr / 3u + 101u);
    let spot: vec2f = (vec2f(id) + vec2f(rnd(id.x, id.y, fr / 3u + 103u), rnd(id.x, id.y, fr / 3u + 107u))) * cell;
    let rad: f32 = cell * (0.03 + 0.12 * rnd(id.x, id.y, fr / 3u + 109u));
    let speck: f32 = step(who, dust * 0.06) * smoothstep(rad, rad * 0.4, length(p - spot));
    for (var i: u32 = 0u; i < 3u; i = i + 1u) {
      let on: f32 = step(rnd(i, fr / 9u, 131u), dust * 0.5);
      let x: f32 = rnd(i, fr / 9u, 137u) * grid.x + (rnd(i, fr, 139u) - 0.5) * 3.0;
      let line: f32 = on * smoothstep(1.4, 0.3, abs(p.x - x)) * (0.25 + 0.3 * rnd(i, fr / 9u, 141u));
      col = mix(col, vec3f(step(0.3, rnd(i, fr / 9u, 143u))) * al, line);
    }
    let light: f32 = step(0.5, rnd(id.x, id.y, fr / 3u + 149u));
    col = mix(col, vec3f(light) * al, speck);
  }
  let ls: f32 = max(${c.u('lineSize')}, 2.0);
  col = col * (1.0 + ${c.u('scanlines')} * (0.3 - (0.5 + 0.5 * cos(at.y / ls * ${TAU}))));
  let sp: f32 = ${c.u('subpixels')};
  if (sp > 0.0) {
    let w: f32 = max(${c.u('subSize')}, 3.0);
    let cx: f32 = fract(at.x / w) * 3.0;
    let which: f32 = floor(cx);
    let gap: f32 = smoothstep(0.0, 0.18, fract(cx)) * smoothstep(1.0, 0.82, fract(cx)) * smoothstep(0.0, 0.08, fract(at.y / w)) * smoothstep(1.0, 0.92, fract(at.y / w));
    let stripe: vec3f = vec3f(step(which, 0.5), step(abs(which - 1.0), 0.5), step(1.5, which)) * gap * 3.6;
    col = col * mix(vec3f(1.0), stripe, sp);
  }
  col = col * (1.0 + ${c.u('flicker')} * 0.3 * (rnd(1u, fr / 2u, 151u) - 0.5));
  col = col * (1.0 - ${c.u('vignette')} * smoothstep(0.35, 1.45, length(cq)));
  col = col * inside;
  al = mix(al, 1.0, (1.0 - inside) * step(0.001, k));
  return vec4f(clamp(col, vec3f(0.0), vec3f(al)), al);`,
  },
};

// ------------------------------------------------------------------------------------------------------ Pixel Sort
// Along lines in the direction of "angle", a run is a stretch of pixels whose brightness lies between "from" and "to".
// Every run is put in order of brightness. A run is cut every "samples" steps, at a place that differs per line, so
// every pixel of a run sees the same run. The pixel that belongs at rank r is found by counting: three rounds of eight
// thresholds narrow the brightness down, and a last round takes the sample.
const sortBody = (c, g) => {
  c.read(g);
  const N = +c.choice('samples');
  const at = (k) => `mid + d * ((first + f32(${k}) + 0.5) * stp) + nn * lane`;
  const read = (k, v) => `let q${v}: vec2f = ${at(k)};
      let t${v}: vec4f = ${g}At(q${v});
      let l${v}: f32 = dot(t${v}.rgb, ${W});`;
  const within = (v) => `q${v}.x >= 0.0 && q${v}.y >= 0.0 && q${v}.x < U.grid.x && q${v}.y < U.grid.y && l${v} >= lo && l${v} <= hi`;
  const own = `${g}At(p)`;
  const count = `  for (var k: i32 = a; k <= b; k = k + 1) {
      let l: f32 = dot(${g}At(${at('k')}).rgb, ${W});
      lowA = lowA + vec4f(step(l, base + wide * 0.125), step(l, base + wide * 0.25), step(l, base + wide * 0.375), step(l, base + wide * 0.5));
      lowB = lowB + vec4f(step(l, base + wide * 0.625), step(l, base + wide * 0.75), step(l, base + wide * 0.875), step(l, base + wide));
    }`;
  const narrow = `  {
    var lowA: vec4f = vec4f(0.0);
    var lowB: vec4f = vec4f(0.0);
  ${count}
    let passA: vec4f = step(lowA, vec4f(rank));
    let passB: vec4f = step(lowB, vec4f(rank));
    let j: f32 = min(passA.x + passA.y + passA.z + passA.w + passB.x + passB.y + passB.z + passB.w, 7.0);
    let most: vec4f = max(lowA * passA, lowB * passB);
    under = max(under, max(max(most.x, most.y), max(most.z, most.w)));
    base = base + wide * 0.125 * j;
    wide = wide * 0.125;
  }
`;
  // With a "direction" wired every place sorts along the direction there, rounded to one of a few ("directions"): all
  // places of one patch then share their lines and their stretches, as the whole picture does with one angle.
  const turned = c.wired('direction') ? `  let way: vec2f = ${c.in('direction')}.xy;
  let part: f32 = 6.2831853 / max(floor(${c.u('directions')} + 0.5), 1.0);
  let ang: f32 = ${c.u('angle')} * 0.01745329 + select(0.0, floor(atan2(way.y, way.x) / part + 0.5) * part, dot(way, way) > 0.0000000001);
` : `  let ang: f32 = ${c.u('angle')} * 0.01745329;
`;
  return `${turned}  let d: vec2f = vec2f(cos(ang), sin(ang));
  let nn: vec2f = vec2f(-d.y, d.x);
  let mid: vec2f = U.grid * 0.5;
  let lo: f32 = ${c.u('from')};
  let hi: f32 = ${c.u('to')};
  let pos: f32 = dot(p - mid, d);
  let lane: f32 = floor(dot(p - mid, nn)) + 0.5;
  let stp: f32 = max(${c.u('length')} / ${N}.0, 1.0);
  let i: f32 = floor(pos / stp);
  let shift: f32 = floor(rnd(u32(max(lane + 8192.0, 0.0)), 29u, 3u) * ${N}.0);
  let first: f32 = floor((i + shift) / ${N}.0) * ${N}.0 - shift;
  let mine: i32 = i32(i - first);
  {
    ${read('mine', 'm')}
    if (!(${within('m')})) { return ${own}; }
  }
  var a: i32 = mine;
  for (var k: i32 = mine - 1; k >= 0; k = k - 1) {
    ${read('k', 'u')}
    if (!(${within('u')})) { break; }
    a = k;
  }
  var b: i32 = mine;
  for (var k: i32 = mine + 1; k < ${N}; k = k + 1) {
    ${read('k', 'v')}
    if (!(${within('v')})) { break; }
    b = k;
  }
  let rank: f32 = ${c.choice('order') === 'dark last' ? 'f32(b - mine)' : 'f32(mine - a)'};
  var base: f32 = lo - 0.001;
  var wide: f32 = hi - lo + 0.002;
  var under: f32 = 0.0;
${narrow.repeat(3)}  var want: f32 = rank - under;
  var pick: i32 = mine;
  for (var k: i32 = a; k <= b; k = k + 1) {
    let l: f32 = dot(${g}At(${at('k')}).rgb, ${W});
    if (l > base && l <= base + wide) {
      pick = k;
      if (want < 0.5) { break; }
      want = want - 1.0;
    }
  }
  let fine: f32 = pos - (i + 0.5) * stp;
  return ${g}At(${at('pick')} + d * fine);`;
};

export const pixelsort = {
  group: 'Filter', title: 'Pixel Sort', also: ['Sort pixels', 'Glitch', 'Datamosh look', 'Smear', 'Sorting'],
  help: 'Puts the pixels along a line in order of brightness, in every stretch that lies between "from" and "to": the bright parts of a picture melt into streaks while the rest stays. ' +
    'Turn "angle" to choose the direction. A "mask" keeps it to a part of the picture. With a "direction" wired (an Edge Flow of the same picture, a Slope, a flow) every patch of the picture sorts its own way: streaks that follow the picture.',
  in: [{ name: 'source', type: 'color', help: 'the picture to sort' },
    { name: 'direction', type: 'vector', help: 'which way the lines run, per place: an Edge Flow, a Slope, an Optical Flow. Only its direction counts, and "angle" turns it further. Nothing wired: "angle" everywhere' }],
  types: { out: 'color' },
  uses: ['a glitch across a portrait', 'a skyline that runs into streaks on a beat', 'a photo whose streaks follow its own lines'],
  params: {
    angle: { v: 90, min: -180, max: 180, help: 'the direction of the lines, in degrees: 0 is to the right, 90 down' },
    length: { v: 300, min: 8, max: 2000, soft: [20, 800], px: true, help: 'the longest stretch that is sorted as one, in pixels' },
    from: { v: 0.25, min: 0, max: 1, help: 'pixels darker than this stay where they are' },
    to: { v: 1, min: 0, max: 1, help: 'pixels brighter than this stay where they are' },
    order: { v: 'light last', choice: ['light last', 'dark last'], help: 'which end of a stretch gets the light pixels' },
    directions: { wired: 'direction', needs: 'direction', late: true, v: 12, min: 2, max: 64, step: 1, help: 'for "direction": how many directions there are, all around. Places with the same one sort together as a patch: fewer gives larger patches with harder seams, more follows the picture closer and frays' },
    samples: { tab: 'Advanced', v: '128', choice: ['64', '128', '256'], help: 'how many places along a stretch are looked at; more is finer and costs more' },
  },
  hold: {
    prec: 'f16',
    scale: () => 1,
    steps: [
      { to: '', body: (c) => `  return ${c.in('source')};` },
      { to: 'b', body: (c) => sortBody(c, c.grid) },
    ],
  },
  out: { out: (c) => { c.read(c.gridB); return `  return ${c.gridB}At(p);`; } },
};

// --------------------------------------------------------------------------------------------------- Pixel Stretch
export const pixelstretch = {
  group: 'Filter', title: 'Pixel Stretch', also: ['Stretch', 'Smear', 'Slit', 'Pixel smear', 'Melt', 'Drip'],
  help: 'Pulls pixels out into stripes. "from bright parts" drags every bright pixel further in the direction of "angle", as wet paint runs. "from a line" repeats the line at "position" across everything beyond it, the look of a stretched print.',
  in: [{ name: 'source', type: 'color', help: 'the picture to pull' }],
  types: { out: 'color' },
  uses: ['letters that drip down', 'a photo that runs off the edge of a poster'],
  params: {
    mode: { v: 'from bright parts', choice: ['from bright parts', 'from a line'], help: '"from bright parts": every bright pixel is dragged on. "from a line": one line is repeated beyond it' },
    angle: { v: 90, min: -180, max: 180, help: 'the direction the pixels are pulled in, in degrees: 0 is to the right, 90 down' },
    length: { show: { mode: ['from bright parts'] }, v: 200, min: 0, max: 2000, soft: [0, 800], px: true, help: 'how far a pixel is dragged, in pixels' },
    threshold: { show: { mode: ['from bright parts'] }, v: 0.6, min: 0, max: 1, help: 'how bright a pixel must be to be dragged' },
    position: { show: { mode: ['from a line'] }, v: 50, min: 0, max: 100, help: 'where the line is, in percent of the canvas along "angle"' },
    fade: { tab: 'Look', v: 0.4, min: 0, max: 1, help: 'how much a stripe gives way to the picture further out' },
    ragged: { tab: 'Look', v: 0.3, min: 0, max: 1, help: 'how much the length or the start differs from line to line' },
  },
  out: {
    out: (c) => {
      const line = c.choice('mode') === 'from a line';
      const head = `  let ang: f32 = ${c.u('angle')} * 0.01745329;
  let d: vec2f = vec2f(cos(ang), sin(ang));
  let mid: vec2f = U.grid * 0.5;
  let s: f32 = dot(p - mid, d);
  let lane: u32 = u32(max(floor(dot(p - mid, vec2f(-d.y, d.x))) + 8192.0, 0.0));
  let jag: f32 = rnd(lane, 41u, 5u);
  let here: vec4f = ${c.in('source', 'p')};
`;
      if (line) return `${head}  let span: f32 = 0.5 * (abs(d.x) * U.grid.x + abs(d.y) * U.grid.y);
  let edge: f32 = mix(-span, span, ${c.u('position')} * 0.01) + (jag - 0.5) * ${c.u('ragged')} * span * 0.4;
  if (s <= edge) { return here; }
  let back: vec4f = ${c.in('source', 'p - d * (s - edge)')};
  let k: f32 = ${c.u('fade')} * clamp((s - edge) / max(span - edge, 1.0), 0.0, 1.0);
  return mix(back, here, k);`;
      return `${head}  let far: f32 = ${c.u('length')} * (1.0 - ${c.u('ragged')} * jag);
  let thr: f32 = ${c.u('threshold')};
  var out4: vec4f = here;
  if (dot(here.rgb, ${W}) >= thr) { return here; }
  for (var i: i32 = 1; i <= 128; i = i + 1) {
    let back: f32 = far * f32(i) / 128.0;
    let t: vec4f = ${c.in('source', 'p - d * back')};
    if (dot(t.rgb, ${W}) >= thr) {
      let deeper: vec4f = ${c.in('source', 'p - d * (back + 2.5)')};
      let whole: vec4f = select(t, deeper, dot(deeper.rgb, ${W}) > dot(t.rgb, ${W}));
      out4 = mix(whole, here, ${c.u('fade')} * back / max(far, 1.0));
      break;
    }
  }
  return out4;`;
    },
  },
};

export const FINISH_NODES = { filmfinish, pixelsort, pixelstretch };
