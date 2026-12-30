// bbops live — Fog: air you can see, between the camera and what stands in the picture.
//
// A Shade lights surfaces and knows no air. This node comes behind it: it takes the picture and its depth, and walks from
// the camera to what is seen at every place. Along that way the air takes the picture away (Beer's law) and gives light
// of its own. Two modes, after Fog of bbops in COPs:
//
//   depth     the air has one colour everywhere: far is paler than near
//   lit air   the air shows the light of the lamps that reaches it. What is wired into "world" keeps light out of the
//             air behind it, so beams stand between shapes; a picture in "gobo" of a Light is a stencil in front of
//             that lamp, so its beams take that shape and colour; and near a lamp the air glows.
//   screen    the air of "depth", and beams that are found in the picture itself (light shafts): every place looks
//             along the picture towards where each lamp stands in it, and counts how much of that way is open (the
//             sky where the depth says nothing stands, a picture in "opening", or what is bright in the picture). No
//             walk through the world, so it costs the same whatever stands in the picture; the beams only come from
//             what is in the picture.
//
// Nothing is left to chance. Every ray starts a part of a step further than its neighbour, in a pattern of two by two
// cells that is the same in every picture, and the picture takes the mean of the four cells around a place. How many
// steps a ray takes goes with the quality (U.shadow): Web, Desktop and Render walk the same way, each twice as fine.
// The air is worked out on the grid of the canvas and laid over the picture by the depth, so it does not leak over the
// outline of what stands in front.

import { LENS, NOTHING, TONE, VIEW_PARTS, lightOf, linear, litLamps, onScreenOver } from './shade.js';
import { FOG_LAMPS, fogMapLit } from './fogmap.js';

const CENTRE = 'vec3f(U.grid * 0.5, 0.0)';
const OWN_LIGHT = { free: 'light', tab: 'Default light' };
const LIT = { show: { mode: ['lit air'] } };
const lit = (c) => c.choice('mode') === 'lit air';
const SCREEN = { when: { mode: ['screen'] } };
const screen = (c) => c.choice('mode') === 'screen';
const rows = (c) => (c.wired('row0') ? VIEW_PARTS.slice(1).map((k) => `  let ${k}: vec4f = ${c.in(k, 'U.grid * 0.5')};\n`).join('')
  : '  let row0: vec4f = vec4f(1.0, 0.0, 0.0, 0.0);\n  let row1: vec4f = vec4f(0.0, 1.0, 0.0, 0.0);\n  let row2: vec4f = vec4f(0.0, 0.0, 1.0, 0.0);\n');
// The ray of a place of the canvas in front of the camera: from "ov" along "dv".
const RAY = (c) => `  let lens: vec4f = ${LENS(c)};
  let sp: vec2f = (p - U.grid * 0.5) / max(lens.y, 0.0001);
  var ov: vec3f = vec3f(sp, lens.x);
  var dv: vec3f = vec3f(0.0, 0.0, -1.0);
  if (lens.z > 0.5) { ov = vec3f(0.0, 0.0, lens.x); dv = normalize(vec3f(sp, -lens.x)); }
`;
// How far along its ray a place is looked at through air, in cells: to what stands there, and where nothing stands as
// far as "reach" behind the canvas. Without a depth the picture lies in the canvas.
const endOf = (c) => c.fn('airEnd', 'f32', () => `${RAY(c)}  let most: f32 = lens.x + max(${c.u('reach')}, 0.0) * 0.01 * U.grid.y;
  var far: f32 = ${c.wired('depth') ? `${c.in('depth')}.x / U.cell` : 'lens.x'};
  if (far * U.cell >= ${NOTHING} * 0.1) { far = most; }
  return min(far, most) / max(-dv.z, 0.0001);`);

// How much of a lamp gets to a place of the air past the shapes of the world. The walk of a soft shadow (rays.js) with
// fewer stops, and a ray that goes through a shape is dark at once: a soft shadow out of the distance alone lets light
// leak through a thin shape far away, and in air that takes the beams away. So the soft edge lies outside the shadow.
const shadowOf = (c) => c.fn('airShadow', 'f32', () => `  let many: i32 = clamp(i32(U.shadow) / 2, 12, 48);
  var t: f32 = 1.0;
  var open: f32 = 1.0;
  for (var k: i32 = 0; k < many; k++) {
    if (t >= far) { break; }
    let gap: f32 = ${c.vol('world')}(at + way * t).x;
    if (gap < 0.0) { return 0.0; }
    open = min(open, gap / (wide * t + 0.5));
    t = t + clamp(gap, 0.75, 0.1 * far);
  }
  return open * open * (3.0 - 2.0 * open);`, ', at: vec3f, way: vec3f, far: f32, wide: f32');

// How much air there is at a place, against "amount": thinner above the layer on the floor, and in patches that drift.
const thickOf = (c) => c.fn('airThick', 'f32', () => `  var d: f32 = 1.0;
  let layer: f32 = ${c.u('layer')} * 0.01 * U.grid.y;
  if (layer > 0.0) { d = exp(-max(${c.u('floor')} * 0.01 * U.grid.y - at.y, 0.0) / layer); }
  let patchy: f32 = clamp(${c.u('patchy')}, 0.0, 1.0);
  if (patchy > 0.0) {
    let q: vec3f = (at - ${CENTRE}) / (max(${c.u('patchSize')}, 0.5) * 0.01 * U.grid.y) + vec3f(U.time * ${c.u('drift')} * 0.1, 0.0, U.time * ${c.u('drift')} * 0.037);
    let n: f32 = 0.65 * vnoise(q) + 0.35 * vnoise(q * 2.03 + vec3f(17.0, 5.0, 11.0));
    d = d * mix(1.0, smoothstep(0.25, 0.75, n) * 2.0, patchy);
  }
  return d;`, ', at: vec3f');

// "screen": the beams at a place of the picture (cell c of the grid, for the pattern of the starts). Of every lamp the
// place where it stands in the picture (or, for a sun beside the camera, the way it lies); from p towards that place
// "length" of the way, the open parts counted, the near ones the most.
const shaftsOf = (lampsOf) => (c) => c.fn('airShafts', 'vec3f', () => {
  const { first, list } = litLamps(c, lampsOf(c, '0.3')), own = !c.wired('lamp0a');
  c.lib('lights');
  const open = (q) => {
    const parts = [];
    if (c.wired('depth')) parts.push(`select(0.0, 1.0, ${c.in('depth', q)}.x >= ${NOTHING} * 0.1)`);
    if (c.wired('opening')) parts.push(`clamp(${c.in('opening', q)}.x, 0.0, 1.0)`);
    if (!parts.length) parts.push(`dot(bright(${c.in('source', q)}, clamp(${c.u('threshold')}, 0.0, 0.999)), vec3f(0.3333))`);
    return parts.join(' * ');
  };
  return `${RAY(c)}${rows(c)}${first}  let much: f32 = max(${c.u('shafts')}, 0.0);
  if (much <= 0.0) { return vec3f(0.0); }
  let reach: f32 = clamp(${c.u('length')}, 1.0, 100.0) * 0.01;
  let many: i32 = clamp(i32(U.shadow * 0.5 * max(${c.u('detail')}, 0.1)), 4, 256);
  let shift: f32 = (f32((cell.x & 1) * 2 + (cell.y & 1) * 3 - (cell.x & 1) * (cell.y & 1) * 4) + 0.5) * 0.25;
  var all: vec3f = vec3f(0.0);
${list.map(([a, b, cc], k) => `  {
    let la: vec4f = ${a};
    let lb: vec4f = ${b};
    let lc: vec4f = ${cc};
    // (where the lamp is, as the camera sees it: v, or for a sun the way to it)
    let sun: bool = la.w > 0.5;
    var v: vec3f = vec3f(0.0);
    if (sun) {
      let l: vec3f = lampAt(la, lb, lc, vec3f(0.0)).xyz;
      v = ${own ? 'l' : 'vec3f(dot(row0.xyz, l), dot(row1.xyz, l), dot(row2.xyz, l))'};
    } else {
      let w: vec3f = vec3f(la.xyz) - ${CENTRE};
      v = vec3f(dot(row0.xyz, w) + row0.w, dot(row1.xyz, w) + row1.w, dot(row2.xyz, w) + row2.w);
    }
    var to: vec2f = vec2f(0.0);
    var facing: f32 = 1.0;
    var along: bool = false; // (the lamp stands nowhere in the picture: its light comes along a way)
    if (lens.z > 0.5) {
      let ahead: f32 = select(lens.x - v.z, -v.z, sun);
      facing = clamp(ahead / max(length(v - select(vec3f(0.0, 0.0, lens.x), vec3f(0.0), sun)), 0.0001) * 4.0, 0.0, 1.0);
      to = U.grid * 0.5 + v.xy * lens.x / max(ahead, 0.0001) * lens.y;
    } else if (sun) {
      along = true;
      facing = length(v.xy);
      to = p + v.xy / max(length(v.xy), 0.0001) * U.grid.y;
    } else {
      to = U.grid * 0.5 + v.xy * lens.y;
    }
    if (facing > 0.0) {
      var sum: f32 = 0.0;
      var weigh: f32 = 0.0;
      for (var j: i32 = 0; j < many; j++) {
        let f: f32 = (f32(j) + shift) / f32(many);
        let q: vec2f = clamp(p + (to - p) * (f * reach), vec2f(0.5), U.grid - vec2f(0.5));
        let w: f32 = 1.0 - f;
        sum = sum + ${open('q')} * w;
        weigh = weigh + w;
      }
      // (brightest near the lamp, as the air there is lit the most)
      let off: f32 = select(length(to - p), 0.0, along) / (reach * U.grid.y * 0.3);
      all = all + lb.rgb * (facing * sum / max(weigh, 0.0001) / (1.0 + off * off));
    }
  }
`).join('')}  return all * much;`;
}, ', cell: vec2i');

// The air along the ray of one cell: its light (times how much of it is seen), and how much of the picture it covers.
const airBody = (lampsOf) => (c) => {
  const g = c.grid, air = lit(c), { first, list } = air ? litLamps(c, lampsOf(c, '0.3')) : { first: '', list: [] };
  const own = !c.wired('lamp0a'), world = air && c.wired('world'), gobos = air && !own ? list.map((_, k) => k).filter((k) => c.wired(`lamp${k}g`)) : [];
  if (air) c.lib('lights');
  c.read(g + '_d');
  const picked = (s) => list.map((_, k) => (k ? `      if (k == ${k}) { ${s} = l${s[1]}${k}; }\n` : '')).join('');
  const shafts = screen(c) ? `  let shafts: vec3f = ${shaftsOf(lampsOf)(c)}(p, c);\n` : '';
  return `${shafts}${RAY(c)}${rows(c)}  let o: vec3f = row0.xyz * (ov.x - row0.w) + row1.xyz * (ov.y - row1.w) + row2.xyz * (ov.z - row2.w) + ${CENTRE};
  let d: vec3f = row0.xyz * dv.x + row1.xyz * dv.y + row2.xyz * dv.z;
  let start: f32 = 0.02 * lens.x * lens.z;
  let end: f32 = ${g}_dRaw(c).x;
  let colour: vec3f = ${lightOf(c, c.u('colour'))};
  let loss: f32 = max(${c.u('amount')}, 0.0) / U.grid.y;
  if (end <= start || loss <= 0.0) { return vec4f(${shafts ? 'shafts' : '0.0'}${shafts ? ', 0.0' : ''}); }
  let many: i32 = clamp(i32(U.shadow * 0.5 * max(${c.u('detail')}, 0.1)), 4, 512);
  let stride: f32 = (end - start) / f32(many);
  // (two by two cells, each a quarter of a step further: the picture takes the mean of four of them)
  let shift: f32 = (f32((c.x & 1) * 2 + (c.y & 1) * 3 - (c.x & 1) * (c.y & 1) * 4) + 0.5) * 0.25;
${air ? `${first}${list.map(([a, b, cc], k) => `  let la${k}: vec4f = ${a};
  let lb${k}: vec4f = ${b};
  let lc${k}: vec4f = ${cc};
`).join('')}  let g: f32 = clamp(${c.u('glow')}, -0.95, 0.95);
  let soft: vec3f = colour * ${c.u('ambient')};
  let lamps: i32 = min(${list.length}, many);
` : ''}  var left: f32 = 1.0;
  var sum: vec3f = vec3f(0.0);
  for (var j: i32 = 0; j < many; j++) {
    if (left < 0.003) { break; }
    let at: vec3f = o + d * (start + stride * (f32(j) + shift));
    let lets: f32 = exp(-${thickOf(c)}(p, at) * loss * stride);
${air ? `    var light: vec3f = soft;
    for (var k: i32 = 0; k < lamps; k++) {
      var la: vec4f = la0;
      var lb: vec4f = lb0;
      var lc: vec4f = lc0;
${picked('la')}${picked('lb')}${picked('lc')}${own ? `      var l: vec4f = lampAt(la, lb, lc, at - ${CENTRE});
      l = vec4f(row0.xyz * l.x + row1.xyz * l.y + row2.xyz * l.z, l.w); // the light of the node itself stays with the viewer
` : `      let l: vec4f = lampAt(vec4f(la.xy - U.grid * 0.5, la.zw), lb, lc, at - ${CENTRE});
`}      var gets: vec3f = lb.rgb * (l.w * (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * dot(l.xyz, d), 0.0001), 1.5));
${world ? `      if (lc.y > 0.5) {
        var far: f32 = 2.0 * (U.grid.x + U.grid.y);
        if (la.w < 0.5) { far = distance(vec3f(la.xy, la.z), at); }
${c.wired('fogMap') ? `        // ("beam shadows" on map: what the lamp sees of the world, fogmap.js)
        var open: f32 = 1.0;
        if (k < ${FOG_LAMPS}) { open = ${fogMapLit(c)}(p, at, la, lc, k); }
        else { open = ${shadowOf(c)}(p, at, l.xyz, far, 0.02 + 0.5 * max(lc.x, 0.0)); }
        gets = gets * mix(1.0, open, clamp(${c.u('shadows')}, 0.0, 1.0));` : `        gets = gets * mix(1.0, ${shadowOf(c)}(p, at, l.xyz, far, 0.02 + 0.5 * max(lc.x, 0.0)), clamp(${c.u('shadows')}, 0.0, 1.0));`}
      }
` : ''}${gobos.map((k) => `      if (k == ${k}) {
        // Its stencil lies in the canvas: the line from the lamp through this place of the air meets it somewhere.
        let s: vec2f = at.xy - l.xy * (at.z / select(l.z, 0.0001, abs(l.z) < 0.0001));
        gets = gets * ${lightOf(c, `${c.in(`lamp${k}g`, 's')}.rgb`)};
      }
`).join('')}      light = light + gets * colour;
    }
${c.wired('glow') ? `    light = light + ${lightOf(c, `${c.vol('glow', 'color')}(at).rgb`)} * colour; // the light of many points, gathered in a box (a Light Gather)
` : ''}    sum = sum + light * (left * (1.0 - lets));
` : '    sum = sum + colour * (left * (1.0 - lets));\n'}    left = left * lets;
  }
  return vec4f(sum${shafts ? ' + shafts' : ''}, 1.0 - left);`;
};

// The mean of the cells around a cell, each as far as its neighbours shifted its start: three by three with the middle
// counting most, so each of the four starts counts for a quarter and the pattern of the steps is gone. Only cells that
// looked about as far count.
const meanBody = (c) => {
  const g = c.grid;
  c.read(g + '_r'); c.read(g + '_d');
  return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let far: f32 = ${g}_dRaw(c).x;
  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
  let taps: i32 = min(9, max(i32(U.shadow), 16));
  for (var k: i32 = 0; k < taps; k++) {
    let a: vec2i = vec2i(k % 3, k / 3) - vec2i(1);
    let cc: vec2i = clamp(c + a, vec2i(0), last);
    let off: f32 = (${g}_dRaw(cc).x - far) / (1.0 + 0.02 * far);
    let w: f32 = f32((2 - abs(a.x)) * (2 - abs(a.y))) / (1.0 + off * off);
    sum = sum + ${g}_rRaw(cc) * w;
    all = all + w;
  }
  return sum / all;`;
};

// lampsOf: the lamps of a reader, from nodes.js.
export const fogNode = (lampsOf) => ({
  group: 'Light', title: 'Fog', also: ['Mist', 'Haze', 'Air', 'Atmosphere', 'Volumetric', 'Volumetric light', 'God rays', 'Light shafts', 'Light beams', 'Lit air', 'Depth fog', 'Gobo', 'Dust'], mask: false,
  help: 'Air you can see, between the camera and what stands in the picture. Wire the picture of a Shade (or a Render Points) into "source" and its depth into "depth". ' +
    '"depth" makes far paler than near. "lit air" shows the light of the lamps in the air: wire a Light in, and the same shapes as the Shade has into "world" for beams between them. ' +
    'A picture in "gobo" of a Light is a stencil in front of that lamp: letters or a pattern become beams of light. Without a depth the picture lies in the canvas, so it also works on a flat picture.',
  in: [{ name: 'source', type: 'color', help: 'the picture that stands in the air: the "out" of a Shade, for example' },
    { name: 'depth', type: 'mono', label: 'depth', help: 'how far what is in the picture is from the camera, in pixels: the "depth" of a Shade, a Render Points or a Volume Surface. Nothing wired: the picture lies in the canvas' },
    { name: 'world', type: 'volume', help: 'for "lit air": solid shapes that keep the light out of the air behind them, so beams stand between them. The same volume as in "world" of the Shade' },
    { name: 'camera', type: 'camera', help: 'the Camera the depth was made with. Nothing wired: the one the picture in front of this node was made with' },
    { name: 'glow', type: 'volume', help: 'for "lit air": the light of many points, gathered in space (a Light Gather): every spark gets a halo in the air' },
    { name: 'light', type: 'light', help: 'for "lit air" and "screen": a Light, or a row of Lights. Nothing wired: the default light of this node' },
    { name: 'opening', type: 'mono', help: 'for "screen": where the light comes into the picture (white), such as a window or the sky. Nothing wired: where the depth says nothing stands, or without a depth what is bright in the picture' }],
  types: { out: 'color', air: 'color' },
  fresh: { tone: 'film', beamShadows: 'map' },
  params: {
    mode: { v: 'depth', choice: ['depth', 'lit air', 'screen'], help: '"depth": the air has one colour, and what is far fades into it. "lit air": the air shows the light of the lamps, with beams past the shapes in "world" and through the stencil of a Light (its "gobo"). "screen": the air of "depth", with beams found in the picture itself, from where it is open towards each lamp (the sky, a window in "opening"): cheap, whatever stands in the picture, but only from what is in it' },
    amount: { v: 1, min: 0, max: 50, soft: [0, 4], help: 'how thick the air is: at 1 about a third is left of what lies one canvas height away' },
    colour: { v: [0.75, 0.8, 0.9], help: 'the colour of the air' },
    reach: { v: 100, min: 0, max: 2000, soft: [0, 400], help: 'how far the air goes on behind the canvas, in % of its height: where nothing stands, that is how much air you look into' },
    ambient: { ...LIT, tab: 'Light', v: 0.08, min: 0, max: 3, soft: [0, 1], help: 'how bright the air is where no lamp reaches it' },
    glow: { ...LIT, tab: 'Light', v: 0.35, min: -0.9, max: 0.9, help: 'how much the air glows around a lamp you look towards: 0 is as bright from every side, higher gives a glow around the lamp and brighter beams that come towards you' },
    beamShadows: { label: 'beam shadows', tab: 'Light', when: { mode: ['lit air'] }, needs: 'world', late: true, fixed: true, v: 'walk', choice: ['walk', 'map'], help: 'how the air finds out where the shapes of "world" keep the light out. "walk": every step of the air walks to every lamp. "map": every lamp looks once at the world for a map of how far its light gets, and the air reads that: the same beams for a fraction of the work, the edges as soft as a cell of the map. Lamps after the fourth still walk. With map, a Volume Render that shares a Light with this Fog keeps that light out of the air behind its smoke too, as dark as its density and shadow say (wire the same Light into both). Only with a Light wired' },
    shadows: { ...LIT, tab: 'Light', needs: 'world', v: 1, min: 0, max: 1, help: 'how dark the air is behind the shapes of "world": this is what makes beams. A Light can be set to cast none' },
    layer: { tab: 'Layer', v: 0, min: 0, max: 400, soft: [0, 100], help: 'how thick the layer of fog on the floor is, in % of the canvas height: above it the air thins out. 0 is the same air everywhere' },
    floor: { tab: 'Layer', v: 100, min: -400, max: 400, soft: [0, 100], help: 'where the floor is for "layer", in % of the canvas height from the top: 100 is the bottom of the canvas' },
    patchy: { tab: 'Patches', v: 0, min: 0, max: 1, help: 'how uneven the air is: 0 is smooth, 1 is banks of fog with clear air between them' },
    patchSize: { label: 'patch size', tab: 'Patches', v: 40, min: 1, max: 400, soft: [5, 150], help: 'how large the banks of fog are, in % of the canvas height' },
    drift: { tab: 'Patches', v: 1, min: -20, max: 20, soft: [-5, 5], help: 'how fast the banks of fog drift by' },
    detail: { tab: 'Quality', v: 1, min: 0.25, max: 8, soft: [0.5, 4], help: 'how many steps a ray takes through the air, against what the quality gives (16 for Web, 32 for Desktop, 64 in a Render). Raise it when beams show bands' },
    grid: { tab: 'Quality', v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine the air is worked out; "half" is four times cheaper and softer, "fine" four times the work' },
    ...TONE('Tone'),
    angle: { ...OWN_LIGHT, v: -135, min: -180, max: 180, help: 'where the light comes from, in degrees: 0 is from the right, -90 from above, -135 from the top left' },
    elevation: { ...OWN_LIGHT, v: 30, min: 1, max: 90, help: 'how far the light stands in front of the canvas, in degrees: 90 shines from where you look' },
    intensity: { ...OWN_LIGHT, v: 1.5, min: 0, max: 10, help: 'how bright' },
    shafts: { ...SCREEN, tab: 'Light', late: true, v: 1, min: 0, max: 20, soft: [0, 4], help: 'how bright the beams are, against the light of the lamp' },
    length: { ...SCREEN, tab: 'Light', late: true, v: 60, min: 1, max: 100, help: 'how far every place looks towards the lamp for an opening, in % of the way: longer beams, softer' },
    threshold: { ...SCREEN, tab: 'Light', late: true, v: 0.8, min: 0, max: 1, help: 'with nothing in "opening" and no depth: how bright the picture has to be to let light through' },
  },
  hold: {
    prec: 'f16',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    steps: [
      { to: 'd', prec: 'f32', body: (c) => `  return vec4f(${endOf(c)}(p));` },
      { to: 'r', body: airBody(lampsOf) },
      { to: '', body: meanBody },
    ],
  },
  out: {
    out: (c) => `  let s: vec4f = ${airAt(c)}(p);
  let src: vec4f = ${c.in('source')};
  return ${linear(c) ? onScreenOver(c, 's', 'src') : 's + src * (1.0 - s.a)'};`,
    // The air alone: its light, and in the coverage how much of the picture it takes away.
    air: (c) => `  let s: vec4f = ${airAt(c)}(p);
  return ${linear(c) ? onScreenOver(c, 's', 'vec4f(0.0)') : 's'};`,
  },
  uses: ['beams of light between letters', 'a stage that fades into mist', 'light through a stencil, as from a projector'],
});

// The air at a place of the picture, which is finer than the grid it was worked out on: of the four cells around it those
// that looked as far as this place does. So the air of what lies behind does not leak over an outline.
const airAt = (c) => c.fn('airAt', 'vec4f', () => {
  const g = c.grid;
  c.read(g); c.read(g + '_d');
  return `  let far: f32 = ${endOf(c)}(p);
  let last: vec2i = vec2i(ceil(U.grid / ${c.scale})) - vec2i(1);
  let q: vec2f = p / ${c.scale} - 0.5;
  let o: vec2i = vec2i(floor(q));
  let t: vec2f = fract(q);
  var sum: vec4f = vec4f(0.0);
  var all: f32 = 0.0;
  let taps: i32 = min(4, max(i32(U.shadow), 16));
  for (var k: i32 = 0; k < taps; k++) {
    let a: vec2i = vec2i(k & 1, k >> 1u);
    let cc: vec2i = clamp(o + a, vec2i(0), last);
    let off: f32 = (${g}_dRaw(cc).x - far) / (1.0 + 0.02 * far);
    let w: f32 = (mix(1.0 - t.x, t.x, f32(a.x)) * mix(1.0 - t.y, t.y, f32(a.y)) + 0.0001) / (1.0 + off * off);
    sum = sum + ${g}Raw(cc) * w;
    all = all + w;
  }
  return sum / all;`;
});

// ------------------------------------------------------------------ the same air in what a Shade mirrors
// A Fog lies over the picture of a Shade, so it knows how far each place is from the eye, not how far a ray went on
// from a mirror or through glass. So the Shade in front of it gets the air itself: how thick it is and its colour, as a
// hidden node (a Fog holds its picture, and a wire from the Fog back to its own Shade would be a loop). What that Shade
// sees in a mirror or through glass then fades into the air over the way of the ray, as the rest of the picture does.
// It is the even air: the layer on the floor, the patches and the beams of "lit air" are not in a mirror.
const AIR = ['mode', 'amount', 'colour', 'ambient'];
export const fogAir = {
  title: 'Fog Air', hidden: true, group: 'Utility', help: 'The air of a Fog, for the Shade in front of it.', in: [], types: { out: 'value' },
  params: { mode: { v: 'depth', choice: ['depth', 'lit air', 'screen'] }, amount: { v: 1, min: 0, max: 50 }, colour: { v: [0.75, 0.8, 0.9] }, ambient: { v: 0.08, min: 0, max: 3 } },
  out: { out: (c) => `  return vec4f(${c.u('colour')}${c.choice('mode') === 'lit air' ? ` * ${c.u('ambient')}` : ''}, max(${c.u('amount')}, 0.0) / U.grid.y);` },
};
export function resolveFogAir(graph) {
  const nodes = graph?.nodes || {}, wires = graph?.wires || [];
  const fogs = Object.keys(nodes).filter((id) => nodes[id].type === 'fog' && !nodes[id].bypass);
  if (!fogs.length) return graph;
  const out = { ...graph, nodes: { ...nodes }, wires: [...wires] };
  let any = false;
  const pick = (o) => o && Object.fromEntries(AIR.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  for (const id of fogs) {
    const from = wires.find((w) => w.to[0] === id && w.to[1] === 'source')?.from;
    if (!from || nodes[from[0]]?.type !== 'shade' || from[1] !== 'out' || wires.some((w) => w.to[0] === from[0] && w.to[1] === 'fogAir')) continue;
    const air = `${id}_air`, n = nodes[id];
    out.nodes[air] = { type: 'fogair', x: n.x || 0, y: n.y || 0, owner: id, params: pick(n.params) || {}, ...(n.drives ? { drives: pick(n.drives) } : {}), ...(n.keys ? { keys: pick(n.keys) } : {}) };
    for (const w of wires) if (w.to[0] === id && AIR.some((k) => w.to[1] === 'p:' + k)) out.wires.push({ ...w, to: [air, w.to[1]] });
    out.wires.push({ from: [air, 'out'], to: [from[0], 'fogAir'] });
    any = true;
  }
  return any ? out : graph;
}
