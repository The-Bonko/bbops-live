// bbops live studio — Examples that stay as they are.
// The list of all examples is made in ../examples.js.

import { w, EMBER_PATH, EMBER_Z, EMBER_BOX, FLAME_BOX, LENS_HEAT, GRAB } from './shared.js';

// Grab the lamp: while pressed it follows the pointer, and glides back on release.
const GOLD_GRAB = GRAB([40, 700], [{ to: ['l1', 'x'], from: 'x', rest: 24, lo: 0, hi: 100 }, { to: ['l1', 'y'], from: 'y', rest: -20, lo: -30, hi: 100 }]);
import { HOUSE } from '../../runtime/src/graph/nodes.js';

// The depth of the Hair as lines of equal depth (a: "depth", in pixels; a line every k1 * 24 px), and where the mouse
// combs in lime (b: the "motion" of the Pointer).
const DEPTH = `let dep: f32 = a.x;
let hit: f32 = select(0.0, 1.0, dep > 0.0 && dep < 100000.0);
let gap: f32 = max(k1 * 24.0, 0.5);
let f: f32 = dep / gap;
let band: f32 = (0.5 - abs(fract(f) - 0.5)) * gap;
let line: f32 = (1.0 - smoothstep(0.6, 1.6, band)) * hit;
let ground: vec3f = mix(vec3f(0.07, 0.05, 0.04), vec3f(0.24, 0.13, 0.08), hit * clamp(1.0 - fract(f) * 0.6, 0.0, 1.0));
let comb: f32 = clamp(length(b.xy) * 0.002, 0.0, 1.0);
return vec4f(mix(mix(ground, vec3f(1.0, 0.36, 0.2), line), vec3f(0.867, 1.0, 0.459), comb), 1.0);`;

export const EXAMPLES = {
  // This one reads the roles of a page (source, obstacle, trigger, lamp).
  // On the empty canvas there are none, so the studio only lists them when a
  // page with roles is loaded.
  spread: {
    page: true,
    title: 'Waves around a page (needs roles)',
    ledger: { technique: 'distance field around a page', ground: 'ink', composition: 'page', motion: 'flow', input: 'page' },
    // The feature "spread", rebuilt from nodes: a distance around the
    // obstacles from every source and from the last trigger, a wave over each
    // distance, two colours, and the lamp on top.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'source', x: 40, y: 40 },
        n2: { type: 'obstacle', x: 40, y: 120 },
        n3: { type: 'noise', x: 40, y: 200, params: { scale: 90, speed: 0, detail: 0 } },
        // How hard each place is to cross: the noise makes it uneven (0.45 to 1.55), an obstacle six times as slow.
        n4: { type: 'math', x: 240, y: 120, name: 'how hard to cross', params: { op: 'expression', expr: '(0.45 + 1.1 * b) * (1 + 5 * a)' } },
        n5: { type: 'distance', x: 440, y: 60 },
        n6: { type: 'wave', x: 640, y: 60 },
        n7: { type: 'trigger', x: 40, y: 330 },
        n8: { type: 'distance', x: 440, y: 300 },
        n9: { type: 'wave', x: 640, y: 300 },
        n10: { type: 'math', x: 840, y: 60, params: { op: 'add' } },
        n11: { type: 'math', x: 840, y: 200, params: { op: 'add' } },
        n12: { type: 'ramp', x: 1040, y: 60, params: { low: [0, 0, 0], high: [1.0, 0.62, 0.3] } },
        n13: { type: 'ramp', x: 1040, y: 200, params: { low: [0, 0, 0], high: [0.09, 0.2, 0.54] } },
        n14: { type: 'math', x: 1240, y: 120, params: { op: 'add' } },
        n15: { type: 'lamp', x: 1040, y: 330 },
        n17: { type: 'math', x: 1240, y: 330, params: { op: 'multiply', value: 2 } },
        n16: { type: 'math', x: 1440, y: 120, params: { op: 'brighten' } },
        n19: { type: 'light', x: 1640, y: 120, params: { gain: 0.75 } },
        n18: { type: 'output', x: 1840, y: 120 },
      },
      wires: [
        w('n2', 'out', 'n4', 'a'), w('n3', 'out', 'n4', 'b'),
        w('n1', 'out', 'n5', 'seed'), w('n4', 'out', 'n5', 'cost'), w('n5', 'distance', 'n6', 'distance'),
        w('n7', 'area', 'n8', 'seed'), w('n4', 'out', 'n8', 'cost'), w('n8', 'distance', 'n9', 'distance'), w('n7', 'age', 'n9', 'age'),
        w('n6', 'front', 'n10', 'a'), w('n9', 'front', 'n10', 'b'), w('n6', 'trail', 'n11', 'a'), w('n9', 'trail', 'n11', 'b'),
        w('n10', 'out', 'n12', 'source'), w('n11', 'out', 'n13', 'source'), w('n12', 'out', 'n14', 'a'), w('n13', 'out', 'n14', 'b'),
        w('n15', 'out', 'n17', 'a'), w('n14', 'out', 'n16', 'a'), w('n17', 'out', 'n16', 'b'), w('n16', 'out', 'n19', 'source'), w('n19', 'out', 'n18', 'source'),
      ],
    },
  },
  gold: {
    title: 'Rays: a gold ring in a photo studio',
    ledger: { technique: 'raytraced metal', ground: 'ink', composition: 'centred', motion: 'still', input: 'none' },
    // Metal scatters no light: it mirrors what is around it, in its own colour. "metal" of the Shade is on 1,
    // the ring has the colour of gold and the floor that of steel. What they mirror is a photo studio, a panorama that a
    // Studio Light paints: a warm and a cool strip. It goes into "around" of the Shade. Drag "rough" of the Shade
    // for polished or brushed metal, "kind" of the Studio Light for another studio, and give the ring another "color" for copper.
    // The light of a studio is brighter than white: keep "tone" of the Shade on film, or the highlights clip.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { shape: 'torus', y: 44, width: 52, depth: 13, turn: -35, colour: [1.0, 0.78, 0.34] } },
        n2: { type: 'shape3d', x: 40, y: 300, params: { shape: 'box', y: 73, width: 240, height: 6, depth: 200, round: 0.5, colour: [0.6, 0.62, 0.66] } },
        n3: { type: 'volumecombine', x: 300, y: 180 },
        n4: { type: 'volumesurface', x: 560, y: 80, params: { grid: 'picture', steps: '128' } },
        c1: { type: 'cameraview', x: 300, y: 440, params: { turn: 20, tilt: -18, distance: 230, fog: 0 } },
        l1: { type: 'lightsrc', x: 560, y: 440, params: { x: 24, y: -20, height: 70, radius: 110, colour: [1.0, 0.92, 0.8], intensity: 1.5, softness: 0.4 } },
        k1: { type: 'studiolight', x: 560, y: 680, params: { kind: 'two strips', softness: 0.3 } },
        n5: { type: 'shade', x: 820, y: 180, params: { edges: 'smooth', tone: 'film', metal: 1, rough: 0.3, gloss: 1.2, matte: 1, denoise: 1 } },
        lens: { type: 'lens', x: 1080, y: 180, params: { colour: [1, 0.784, 0.341] } },
        ...GOLD_GRAB.nodes,
        n6: { type: 'output', x: 1340, y: 180 },
      },
      wires: [w('n1', 'out', 'n3', 'a'), w('n2', 'out', 'n3', 'b'), w('n3', 'out', 'n4', 'volume'), w('c1', 'out', 'n4', 'camera'), w('n4', 'surface', 'n5', 'surface'),
        w('n3', 'out', 'n5', 'world'), w('l1', 'light', 'n5', 'light'), w('k1', 'out', 'n5', 'around'), w('n5', 'out', 'lens', 'picture'), w('n4', 'normal', 'lens', 'under'), w('lens', 'out', 'n6', 'source'), ...GOLD_GRAB.wires],
      style: { colours: { ground: '#0e0f12', text: '#f4e6c8', accent: '#ffc857' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 700, stretch: 'normal' } } },
      notes: { t1: { kind: 'note', x: 820, y: 40, w: 230, h: 110, text: 'A studio light is brighter than white. With "tone" on film it rolls off softly; set it to off and the highlights in the gold clip to flat white.', colour: 'yellow' } },
    },
  },
  ember: {
    title: 'Volumes: a glowing ball inside a dark cloud',
    ledger: { technique: 'volume glow', ground: 'ink', composition: 'centred', motion: 'drift', input: 'none' },
    // The reference scene for smoke: a small ball that glows moves through a large cloud, with no floor. Two Clouds, one
    // cut out of the other, fill the Smoke 3D in the first forty steps ("amount" has keys); after that the smoke only
    // drifts. The ball goes into "world" of the Smoke 3D, so it pushes the smoke aside, and a Light travels with it and
    // lights the smoke from inside. A second Light stands beside the cloud, high on the right and a little behind it, so
    // every puff has a light and a dark side. The depth comes from that and from three values of the Volume Render: a high
    // "density" (what is in front covers what is behind), a "shadow" above 1, and a low "scatter" (the shadows stay dark).
    // "carry" of the Smoke 3D is on crisp, so the cloud keeps rolling, and "pressure" on two sizes makes that cheap: set
    // "resolution" to 192 for finer wisps, at about three times the work. A Volume Detail behind it eats wisps out of the
    // edges with a noise that travels with the smoke, and a Volume Cache of 256 cells keeps that for the Volume Render.
    // The Volume Render adds its lamps up as light ("tone" on open), and the Tone Map at the end bends the sum as film does.
    graph: {
      format: 2, duration: 16, detail: 'fine',
      nodes: {
        s1: { type: 'shape3d', x: 40, y: 80, params: { x: 50, y: 52, width: 105, height: 105, depth: 105 } },
        s2: { type: 'cloud', x: 300, y: 80, params: { amount: 1, soft: 90, billow: 260, scale: 36, layers: '5', seed: 3 } },
        s3: { type: 'shape3d', x: 40, y: 230, params: { x: 50, y: 52, width: 90, height: 90, depth: 90 } },
        s4: { type: 'cloud', x: 300, y: 230, params: { amount: 1, soft: 50, billow: 520, scale: 15, layers: '4', seed: 11 } },
        s5: { type: 'volumecombine', x: 560, y: 150, params: { mode: 'subtract' } },
        n1: { type: 'shape3d', x: 40, y: 400, params: { x: 50, y: 54, width: 5.5 }, drives: { ...EMBER_PATH, z: EMBER_Z } },
        n2: { type: 'smoke3d', x: 820, y: 80, params: { resolution: '128', carry: 'crisp', pressure: 'two sizes', ...EMBER_BOX, rise: 40, curl: 3, fade: 60, eddies: 140, scale: 30, drag: 0.25, layers: '2' },
          keys: { amount: [{ f: 0, v: 0.8, to: 'constant' }, { f: 40, v: 0.02 }] } },
        d1: { type: 'volumedetail', x: 1080, y: 80, params: { erosion: 0.7, core: 0.1, grain: 0.5, turbulence: 8, scale: 5, hold: 2.5, ...EMBER_BOX } },
        d2: { type: 'volumecache', x: 1340, y: 80, params: { keep: 'density', resolution: '256', ...EMBER_BOX } },
        n3: { type: 'volumerender', x: 1600, y: 80, params: { density: 6, colour: [0.86, 0.88, 0.92], shadow: 3, scatter: 0.15, bounces: 'spread', spread: 0.3, sky: 'on', forward: 0.4, ambient: 0.06, environment: [0.35, 0.5, 1.0], steps: '256', lightGrid: '96', tone: 'open', ...EMBER_BOX } },
        g1: { type: 'glow', x: 1860, y: 80, params: { radius: 220, exposure: 0.35, threshold: 0.7, falloff: 1.2, blend: 'screen', outer: [1.0, 0.6, 0.3] } },
        t1: { type: 'tonemap', x: 2120, y: 80, params: { exposure: 0, light: 'linear' } },
        n4: { type: 'output', x: 2380, y: 80 },
        c1: { type: 'cameraview', x: 40, y: 760, params: { distance: 230, zoom: 1.2 }, drives: { turn: { source: 'time', shape: 'expression', expr: '10 * sin(t * 0.2)' } } },
        l1: { type: 'lightsrc', x: 300, y: 760, params: { x: 95, y: -5, height: -15, radius: 160, intensity: 1.6, softness: 0.2, colour: [0.72, 0.85, 1.0] } },
        l2: { type: 'lightsrc', x: 560, y: 760, params: { x: 50, y: 54, height: 0, radius: 17, intensity: 6, colour: [1.0, 0.6, 0.22], shadows: 'off' }, drives: { ...EMBER_PATH, height: EMBER_Z } },
        b1: { type: 'volumesurface', x: 300, y: 400, params: { grid: 'fine' } },
        b2: { type: 'colour', x: 300, y: 560, params: { colour: [1.0, 0.64, 0.25] } },
        b3: { type: 'blend', x: 560, y: 400 },
        b4: { type: 'glow', x: 820, y: 440, params: { radius: 70, exposure: 0.9, threshold: 0 } },
      },
      wires: [w('s1', 'out', 's2', 'volume'), w('s2', 'out', 's5', 'a'), w('s3', 'out', 's4', 'volume'), w('s4', 'out', 's5', 'b'), w('s5', 'out', 'n2', 'source'), w('n1', 'out', 'n2', 'world'), w('n2', 'out', 'd1', 'volume'), w('d1', 'out', 'd2', 'volume'), w('d2', 'out', 'n3', 'volume'), w('n1', 'out', 'n3', 'world'),
        w('n3', 'out', 'g1', 'source'), w('g1', 'out', 't1', 'source'), w('t1', 'out', 'n4', 'source'), w('c1', 'out', 'n3', 'camera'), w('c1', 'out', 'b1', 'camera'), w('l1', 'light', 'l2', 'lights'), w('l2', 'light', 'n3', 'light'),
        w('n1', 'out', 'b1', 'volume'), w('b2', 'out', 'b3', 'b'), w('b1', 'mask', 'b3', 'mask'), w('b3', 'out', 'b4', 'source'), w('b4', 'out', 'n3', 'behind'), w('b1', 'depth', 'n3', 'depth')],
    },
  },
  flame: {
    title: 'Volumes: a fire, and the smoke it leaves',
    ledger: { technique: 'fire volume', ground: 'ink', composition: 'centred', motion: 'flicker', input: 'none' },
    // A flat ball gives smoke that is hot ("heat" of the Smoke 3D is on). Heat rises harder than smoke and is gone in
    // half a second ("cool"), so there is a flame at the source and dark smoke above it. The Volume Render makes what is
    // hot glow (its tab Glow), and the glow lights the smoke around it. A Volume Detail and a Volume Cache give the smoke
    // its wisps; a Glow makes the flame bloom, and a Tone Map keeps the hot core from clipping to flat white.
    // All of it adds up as light ("tone" of the Volume Render on open, "light" of the Tone Map on linear). The lamp is a warm
    // white: blue light on smoke that glows red would turn it pink.
    graph: {
      format: 2, duration: 12,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { x: 50, y: 90, width: 15, height: 6, depth: 15 } },
        n2: { type: 'smoke3d', x: 300, y: 80, params: { resolution: '128', carry: 'crisp', pressure: 'two sizes', heat: 'on', warmth: 1.6, cool: 0.55, lift: 2600, amount: 7, rise: 250, curl: 4, fade: 4, eddies: 500, ...FLAME_BOX } },
        n3: { type: 'volumedetail', x: 560, y: 80, params: { erosion: 0.6, core: 0.2, grain: 0.4, turbulence: 6, scale: 5, hold: 0.5, ...FLAME_BOX } },
        n4: { type: 'volumecache', x: 820, y: 80, params: { keep: 'density', resolution: '256', ...FLAME_BOX } },
        n5: { type: 'volumerender', x: 1080, y: 80, params: { density: 4, colour: [0.55, 0.53, 0.5], shadow: 1.6, scatter: 0.3, ambient: 0.03, glow: 10, glowLight: 0.4, glowColour: [1.0, 0.6, 0.18], steps: '128', lightGrid: '64', dither: 'settle', tone: 'open', ...FLAME_BOX } },
        n6: { type: 'glow', x: 1340, y: 80, params: { radius: 160, exposure: 0.6, threshold: 0.6, falloff: 1.2, blend: 'screen', outer: [1.0, 0.5, 0.2] } },
        t1: { type: 'tonemap', x: 1600, y: 80, params: { exposure: -0.2, light: 'linear' } },
        n7: { type: 'output', x: 1860, y: 80 },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 10, y: 20, height: 40, radius: 200, intensity: 1, colour: [1.0, 0.95, 0.88] } },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'volume'), w('n3', 'out', 'n4', 'volume'), w('n4', 'out', 'n5', 'volume'), w('l1', 'light', 'n5', 'light'), w('n5', 'out', 'n6', 'source'), w('n6', 'out', 't1', 'source'), w('t1', 'out', 'n7', 'source')],
    },
  },
  housefire: {
    title: 'Volumes: the fire in house colours',
    ledger: { technique: 'fire volume, gradient map', ground: 'ink', composition: 'centred', motion: 'flicker', input: 'none' },
    // The fire of "Fire", from a bigger source and with more eddies, then mapped onto the house palette. A Convert takes the
    // brightness of the lit fire (after the Tone Map, so it is between 0 and 1), and a Ramp turns that brightness into
    // colour: the dark is ink, the smoke goes violet and lavender, the flame is orange, and its hottest core is lime.
    // A Glow after the Ramp blooms the lime. Drag the stops of the Ramp to recolour the whole fire; the sim is untouched.
    graph: {
      format: 2, duration: 12,
      nodes: {
        n1: { type: 'shape3d', x: 40, y: 80, params: { x: 50, y: 90, width: 18, height: 6, depth: 18 } },
        n2: { type: 'smoke3d', x: 300, y: 80, params: { resolution: '128', carry: 'crisp', pressure: 'two sizes', heat: 'on', warmth: 1.6, cool: 0.5, lift: 2600, amount: 8, rise: 260, curl: 5, fade: 3.5, eddies: 650, ...FLAME_BOX } },
        n3: { type: 'volumedetail', x: 560, y: 80, params: { erosion: 0.65, core: 0.2, grain: 0.45, turbulence: 7, scale: 5, hold: 0.5, ...FLAME_BOX } },
        n4: { type: 'volumecache', x: 820, y: 80, params: { keep: 'density', resolution: '256', ...FLAME_BOX } },
        n5: { type: 'volumerender', x: 1080, y: 80, params: { density: 5, colour: [0.6, 0.6, 0.6], shadow: 1.8, scatter: 0.25, ambient: 0.05, glow: 10, glowLight: 0.5, glowColour: [1.0, 0.75, 0.4], steps: '128', lightGrid: '64', dither: 'settle', tone: 'open', ...FLAME_BOX } },
        t1: { type: 'tonemap', x: 1340, y: 80, params: { exposure: 0, light: 'linear' } },
        c1: { type: 'convert', x: 1600, y: 80, params: { to: 'mono' } },
        r1: { type: 'rampgen', x: 1860, y: 80, params: { stops: '5', interpolation: 'smooth',
          low: HOUSE.ink, at0: 0, colour1: [0.1, 0.05, 0.22], at1: 0.12, colour2: [0.48, 0.34, 0.74], at2: 0.4, colour3: HOUSE.orange, at3: 0.5, high: HOUSE.lime, atHigh: 0.86 } },
        g1: { type: 'glow', x: 2120, y: 80, params: { radius: 140, exposure: 0.25, threshold: 0.8, falloff: 1.2, blend: 'screen', outer: HOUSE.lime } },
        n7: { type: 'output', x: 2380, y: 80 },
        l1: { type: 'lightsrc', x: 820, y: 420, params: { x: 10, y: 20, height: 40, radius: 200, intensity: 1, colour: [1.0, 0.97, 0.94] } },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'volume'), w('n3', 'out', 'n4', 'volume'), w('n4', 'out', 'n5', 'volume'), w('l1', 'light', 'n5', 'light'),
        w('n5', 'out', 't1', 'source'), w('t1', 'out', 'c1', 'source'), w('c1', 'out', 'r1', 'source'), w('r1', 'out', 'g1', 'source'), w('g1', 'out', 'n7', 'source')],
    },
  },
  beams: {
    title: 'Fog: beams of light between letters',
    ledger: { technique: 'fog with beams of light', ground: 'ink', composition: 'centred', motion: 'drift', input: 'none' },
    // A Fog behind the Shade shows the air. Its mode is "lit air": the lamp hangs behind the letters, and what is wired into
    // "world" keeps its light out of the air, so beams stand between the letters and come towards you. Drag the Light on the
    // canvas, or "amount" and "glow" of the Fog. Set "mode" to depth for air without lamps: far is paler than near.
    graph: {
      format: 2,
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'bbops', size: 36, weight: 800 } },
        n2: { type: 'extrude', x: 300, y: 80, params: { depth: 5, round: 1, grid: 'fine', edge: 'smooth', x: 50, y: 50, colour: [0.06, 0.07, 0.06] } },
        c1: { type: 'cameraview', x: 300, y: 420, params: { tilt: -4, distance: 230, fog: 0 }, drives: { turn: { source: 'time', shape: 'expression', expr: '16 * sin(t * 0.3)' } } },
        n3: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        g1: { type: 'lightsrc', x: 560, y: 420, params: { x: 50, y: 50, height: -30, radius: 70, colour: [0.867, 1.0, 0.459], intensity: 4, softness: 0.05 },
          drives: { x: { source: 'time', shape: 'expression', expr: '50 + 14 * sin(t * 0.45)' } } },
        g2: { type: 'lightsrc', x: 820, y: 420, params: { x: 22, y: 8, height: 90, radius: 200, colour: [0.8, 0.88, 1.0], intensity: 0.5, softness: 0.4 } },
        n5: { type: 'shade', x: 820, y: 80, params: { tone: 'film', gloss: 0.9, rough: 0.3, environment: [0.3, 0.36, 0.3], ambient: 0.25 } },
        f1: { type: 'fog', x: 1080, y: 80, params: { mode: 'lit air', tone: 'film', amount: 0.3, colour: [0.9, 0.95, 0.9], glow: 0.6, ambient: 0, reach: 40, patchy: 0.35, patchSize: 35, drift: 1.5 } },
        n6: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('t1', 'out', 'n2', 'distance'), w('n2', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'), w('n3', 'surface', 'n5', 'surface'), w('n3', 'color', 'n5', 'source'), w('n2', 'out', 'n5', 'world'),
        w('g1', 'light', 'g2', 'lights'), w('g2', 'light', 'n5', 'light'), w('n5', 'out', 'f1', 'source'), w('n5', 'depth', 'f1', 'depth'), w('n2', 'out', 'f1', 'world'), w('g1', 'light', 'f1', 'light'), w('f1', 'out', 'n6', 'source')],
    },
  },
  smokebeams: {
    title: 'Fog and smoke: a cloud that drifts through the beams and cuts them',
    short: 'Smoke in the beams', added: '2026-12-29',
    ledger: { technique: 'smoke shadows in lit air', ground: 'ink', composition: 'centred', motion: 'drift', input: 'none' },
    // "beams" with a cloud between the lamp and the letters. The Volume Render shows the cloud, lit by the same Light as the
    // Fog: so the Fog, with "beam shadows" on map, lets the cloud keep the light out of the air too. Its shadow is a cone
    // of dark air that moves with it, and the beams between the letters thin out where it passes.
    tips: [{ at: 'v1', text: 'The Volume Render and the Fog share the Light g1: that is all the Fog needs to let this smoke cut its beams. Its density and shadow say how dark.' },
      { at: 'f1', text: 'beam shadows map: the lamp looks once at the letters and once at the smoke. Set it to walk and the cloud no longer cuts the beams.' }],
    graph: {
      format: 2, duration: 16, detail: 'fine',
      nodes: {
        t1: { type: 'text', x: 40, y: 80, params: { text: 'bbops', size: 36, weight: 800 } },
        n2: { type: 'extrude', x: 300, y: 80, params: { depth: 5, round: 1, grid: 'fine', edge: 'smooth', x: 50, y: 50, colour: [0.06, 0.07, 0.06] } },
        c1: { type: 'cameraview', x: 300, y: 420, params: { tilt: -4, distance: 230, fog: 0 } },
        n3: { type: 'volumesurface', x: 560, y: 80, params: { steps: '128', grid: 'fine' } },
        s1: { type: 'shape3d', x: 40, y: 700, params: { shape: 'sphere', x: 42, y: 40, z: -12, width: 34, height: 26, depth: 20 },
          drives: { x: { source: 'time', shape: 'expression', expr: '50 + 16 * sin(t * 0.39)' } } },
        k1: { type: 'cloud', x: 300, y: 700, params: { amount: 1.2, soft: 40, billow: 60, scale: 14 } },
        g1: { type: 'lightsrc', x: 560, y: 420, params: { x: 50, y: 50, height: -30, radius: 70, colour: HOUSE.lime, intensity: 4, softness: 0.05 } },
        g2: { type: 'lightsrc', x: 820, y: 600, params: { x: 22, y: 8, height: 90, radius: 200, colour: [0.8, 0.88, 1.0], intensity: 0.5, softness: 0.4 } },
        n5: { type: 'shade', x: 820, y: 80, params: { tone: 'film', gloss: 0.9, rough: 0.3, environment: [0.3, 0.36, 0.3], ambient: 0.25 } },
        v1: { type: 'volumerender', x: 1080, y: 420, params: { tone: 'film', density: 4, shadow: 1, colour: [0.8, 0.85, 0.8], ambient: 0.05, steps: '64', lightGrid: '48', dither: 'settle', grain: 'blue' } },
        f1: { type: 'fog', x: 1340, y: 80, params: { mode: 'lit air', tone: 'film', beamShadows: 'map', amount: 0.3, colour: [0.9, 0.95, 0.9], glow: 0.6, ambient: 0, reach: 40, patchy: 0.35, patchSize: 35, drift: 1.5 } },
        n6: { type: 'output', x: 1600, y: 80, params: { denoise: 'on' } },
      },
      wires: [w('t1', 'out', 'n2', 'distance'), w('n2', 'out', 'n3', 'volume'), w('c1', 'out', 'n3', 'camera'), w('n3', 'surface', 'n5', 'surface'), w('n3', 'color', 'n5', 'source'), w('n2', 'out', 'n5', 'world'),
        w('g1', 'light', 'g2', 'lights'), w('g2', 'light', 'n5', 'light'), w('s1', 'out', 'k1', 'volume'), w('k1', 'out', 'v1', 'volume'), w('n5', 'out', 'v1', 'behind'), w('n5', 'depth', 'v1', 'depth'),
        w('c1', 'out', 'v1', 'camera'), w('g1', 'light', 'v1', 'light'), w('n2', 'out', 'v1', 'world'),
        w('v1', 'out', 'f1', 'source'), w('n5', 'depth', 'f1', 'depth'), w('n2', 'out', 'f1', 'world'), w('g1', 'light', 'f1', 'light'), w('f1', 'out', 'n6', 'source')],
    },
  },
  planes: {
    title: 'Planes: 24 tiles that vary, push and flow',
    ledger: { technique: 'tiles from one comp', ground: 'mixed', composition: 'grid', motion: 'push', input: 'pointer' },
    // One comp, "Tile", in a mask that a Layout has 24 times. Vary makes every copy another one, the Layout lets them push each
    // other and flow, and what comes back in is new again. The six sliders of "Planes" are those of the nodes inside it
    // (double click). How many there are is a line in the Layout. "Seed" under the picture draws the whole composition again.
    graph: {
      format: 2, duration: 20,
      nodes: {
        pl: { type: 'subnet', title: 'Planes', x: 340, y: 120, params: {}, refs: [['flow', 'la', 'speed'], ['push', 'la', 'push'], ['variation', 'la', 'uneven'], ['field', 'la', 'swell'], ['space', 'la', 'gap'], ['reach', 'la', 'reach']].map(([name, node, param]) => ({ name, node, param })), graph: {
          format: 2,
          nodes: {
            in: { type: 'subin', x: 40, y: 60, ports: [], knobs: [] },
            la: { type: 'layout', x: 40, y: 240, params: { rows: 'grid 6\n' + '  tile\n'.repeat(23) + '  tile', gap: 1.2, pad: 1.2, speed: 0.12, push: 2.4, uneven: 0.35, swell: 0.3, reach: 26, pace: 0.08 },
              drives: { pushx: { source: 'time', shape: 'wander', every: 5, from: 5, to: 95 }, pushy: { source: 'time', shape: 'wander', every: 6.5, from: 5, to: 95, seed: 4 } } },
            ti: { type: 'comp', x: 340, y: 240, params: { comp: 'Tile', in: 'tile' }, vary: {
              v_seed: { how: 'random', from: 0, to: 99, seed: 1 }, v_pattern: { how: 'random', list: ['stripes', 'truchet', 'weave'], seed: 2 }, v_scale: { how: 'random', from: 34, to: 110, seed: 3 }, v_turn: { how: 'random', list: [0, 45, 90, 135], seed: 4 },
              v_ink: { how: 'random', list: [[0.87, 1, 0.46], [1, 0.36, 0.2], [0.93, 0.92, 0.88], [0.36, 0.5, 1], [1, 0.68, 0.75]], seed: 5 },
              v_ground: { how: 'random', list: [[0.05, 0.055, 0.08], [0.11, 0.1, 0.3], [0.3, 0.07, 0.1], [0.03, 0.2, 0.17]], seed: 6 } } },
            ou: { type: 'subout', x: 640, y: 240, ports: [{ name: 'out' }] },
          },
          wires: [w('ti', 'out', 'ou', 'out')],
        } },
        ou: { type: 'output', x: 640, y: 120 },
      },
      wires: [w('pl', 'out', 'ou', 'source')],
    },
  },
  marbling: {
    title: 'Marbling: drops of ink that push each other into rings, combed by hand',
    ledger: { technique: 'marbling', ground: 'paper', composition: 'full-bleed', motion: 'drops and drift', input: 'click and drag' },
    // A Block keeps the colour of the bath. Every step a slow curl Noise lets it drift (a Warp), the Ink Comb pulls it where the
    // pointer is dragged, and an Ink Drop pushes it outward from a new drop, keeping its area: older drops become thin rings.
    // The Color Regions on "memory" makes every edge a little steeper each step, so the colours never blur into each other;
    // the one after the block draws the edges one pixel of the screen wide. Click to drop ink, drag to comb it.
    graph: {
      format: 2, detail: 'fine', ground: '#EFECE4',
      nodes: {
        bg: { type: 'colour', x: 40, y: 40, name: 'the paper', params: { colour: [0.937, 0.925, 0.894] } },
        vb: { type: 'blockbegin', block: 've', x: 300, y: 40 },
        fl: { type: 'noise', version: 2, x: 300, y: 260, name: 'a slow drift', params: { basis: 'simplex', scale: 900, speed: 0.03, layers: '1' } },
        wp: { type: 'warp', x: 560, y: 40, params: { amount: 0.25 } },
        cb: { type: 'inkcomb', x: 820, y: 40 },
        dr: { type: 'inkdrop', x: 1080, y: 40 },
        kr: { type: 'colorregions', x: 1340, y: 40, params: { as: 'memory' } },
        ve: { type: 'blockend', x: 1600, y: 40, params: { type: 'color', grid: 'fine', precision: 'full' } },
        rp: { type: 'colorregions', x: 1860, y: 40 },
        o: { type: 'output', x: 2120, y: 40 },
      },
      wires: [w('bg', 'out', 'vb', 'init'), w('vb', 'out', 'wp', 'source'), w('fl', 'flow', 'wp', 'by'), w('wp', 'out', 'cb', 'source'), w('cb', 'out', 'dr', 'source'),
        w('dr', 'out', 'kr', 'source'), w('kr', 'out', 've', 'source'), w('ve', 'out', 'rp', 'source'), w('rp', 'out', 'o', 'source')],
    },
  },
  ripples: {
    title: 'Ripples: a word under a thin film of water, the finger drags waves through it and a tap drops a stone',
    ledger: { technique: 'water', ground: 'paper', composition: 'centred word', motion: 'waves', input: 'move and tap' },
    // One Water Surface: the pointer pushes the water where it moves, a press drops a stone, a slow rain keeps it alive.
    // What lies under it (a word on paper) is bent by the slope of the water and lit where it tilts.
    graph: {
      format: 2, detail: 'fine', ground: '#EFECE4',
      nodes: {
        bg: { type: 'colour', x: 40, y: 40, name: 'the paper', params: { colour: [0.937, 0.925, 0.894] } },
        t: { type: 'text', x: 40, y: 220, params: { text: 'FLOW', fit: 'width', width: 80, weight: 900, colour: [0.086, 0.086, 0.102] } },
        bl: { type: 'blend', x: 300, y: 40, name: 'the word on the paper' },
        ws: { type: 'watersurface', x: 560, y: 40 },
        o: { type: 'output', x: 820, y: 40 },
      },
      wires: [w('bg', 'out', 'bl', 'a'), w('t', 'ink', 'bl', 'b'), w('bl', 'out', 'ws', 'under'), w('ws', 'out', 'o', 'source')],
    },
  },
  livingpaint: {
    title: 'Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches',
    ledger: { technique: 'wet paint that grows', ground: 'paper', composition: 'full-bleed', motion: 'grow', input: 'drag' },
    // Sixteen brushes (points of a Point Code): eight wash the canvas above and below the word, eight cross the word, where
    // the letters of a Text let the paint through. The band of the word stays paper around the letters, so it stays legible. Then the paint creeps, dries and pales, and branches grow out of a few drops of it until the next word.
    // Press Play and drag over the word: what is still wet goes along, what is dry stays. Change the words in the two Texts.
    graph: {
      format: 2, detail: 'fine', duration: 32,
      nodes: {
        ti: { type: 'time', x: 40, y: 40 },
        tu: { type: 'math', x: 300, y: 40, name: 'which word', params: { op: 'expression', expr: 'floor(a / 16) - 2 * floor(a / 32)' } },
        gr: { type: 'math', x: 300, y: 220, name: 'when it grows', params: { op: 'expression', expr: '0.5 * step(0.4, a / 16 - floor(a / 16))' } },
        w1: { type: 'text', x: 300, y: 400, params: { text: 'WATER', fit: 'width', width: 86, weight: 800 } },
        w2: { type: 'text', x: 300, y: 620, params: { text: 'PAINT', fit: 'width', width: 86, weight: 800 } },
        wo: { type: 'switch', x: 600, y: 400, name: 'the word' },
        p: { type: 'pattern', x: 300, y: 840, params: { pattern: 'line', count: 16 } },
        bd: { type: 'shape', x: 300, y: 1060, name: 'the band of the word', params: { shape: 'box', width: 400, height: 38 } },
        st: { type: 'math', x: 600, y: 620, name: 'the word, and all but its band', params: { op: 'expression', expr: 'max(a, 1 - b)' } },
        br: { type: 'pointcode', x: 600, y: 840, name: 'the brushes', params: { code: `// Each brush has a height of its own. The first eight wash the whole canvas with wide strokes, the other eight cross the
// word, one after another at the start of a turn.
let part: f32 = fract(t / 16.0);
let turn: f32 = floor(t / 16.0);
let all: f32 = floor(row * 15.0 + 0.5);
let wash: bool = all < 7.5;
let lane: f32 = all - select(8.0, 0.0, wash);
let far: f32 = (part * 16.0 - 0.4 - lane * 0.3 - select(0.6, 0.0, wash)) / 3.4;
let back: f32 = select(far, 1.0 - far, wash && fract(lane * 0.5) > 0.25); // the wash goes to and fro
q.pos.x = U.grid.x * (0.04 + 0.92 * back);
q.pos.y = select(U.grid.y * 0.5 + U.grid.x * (0.17 * (lane / 7.0 - 0.5) + 0.02 * sin(far * 21.0 + lane * 2.0)),
  U.grid.y * (select(0.06, 0.5, lane > 3.5) + 0.075 * lane + 0.03 * sin(far * 9.0 + lane * 3.0 + turn)), wash); // above and below the word
q.size = select(0.031, 0.055, wash) * U.grid.x * select(0.0, 1.0, far > 0.0 && far < 1.0); // (size 0: lifted)
let hue: f32 = fract((all + turn * 3.0 + floor(far * 3.0)) / 4.0) * 4.0;
// which colour of "the inks": the four of the strokes, then the same four lighter for the wash, so the word stays in front
@ink = (floor(hue + 0.5) + select(0.0, 4.0, wash) + 0.5) / 8.0;
q.col = vec4f(1.0);` } },
        inks: { type: 'rampgen', x: 900, y: 840, name: 'the inks', params: { on: 'name', name: 'ink', to: 'colour', interpolation: 'constant', stops: '8', low: [0.17, 0.24, 0.86], colour1: [0.72, 0.62, 0.98], at1: 0.125, colour2: [0.78, 0.92, 0.2], at2: 0.25, colour3: [0.09, 0.1, 0.2], at3: 0.375, colour4: [0.4465, 0.4885, 0.881], at4: 0.5, colour5: [0.804, 0.7355, 0.959], at5: 0.625, colour6: [0.843, 0.9305, 0.452], at6: 0.75, high: [0.3945, 0.3975, 0.452], atHigh: 0.875 } },
        l: { type: 'livingpaint', x: 900, y: 400, params: { who: 'a swarm, and the mouse drags', size: 60, wet: 0.85, spread: 0.42, dry: 6, fade: 20, thick: 0.15, edge: 0.6, hairs: 0.6, relief: 0.4, shine: 0.15, grows: 'veins', lasts: 8, reach: 120, strong: 0.3 } },
        thick: { type: 'kernel', x: 1200, y: 640, params: { code: LENS_HEAT([0.82, 0.8, 0.82], [0.231, 0.357, 1], [0.03, 0.035, 0.045]), k1: 0.5 } },
        lens: { type: 'lens', x: 1200, y: 400 },
        o: { type: 'output', x: 1460, y: 400 },
      },
      wires: [w('ti', 'out', 'tu', 'a'), w('ti', 'out', 'gr', 'a'), w('w1', 'out', 'wo', 'a'), w('w2', 'out', 'wo', 'b'), w('tu', 'out', 'wo', 'p:pick'), w('p', 'out', 'br', 'points'),
        w('br', 'out', 'inks', 'source'), w('inks', 'out', 'l', 'points'), w('wo', 'out', 'st', 'a'), w('bd', 'out', 'st', 'b'), w('st', 'out', 'l', 'stencil'), w('gr', 'out', 'l', 'p:growing'), w('l', 'out', 'lens', 'picture'), w('l', 'height', 'thick', 'a'), w('thick', 'out', 'lens', 'under'), w('lens', 'out', 'o', 'source')],
      style: { colours: { ground: '#f7f1f6', text: '#08090b', accent: '#ff5c33' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 800, stretch: 'normal' } } },
    },
  },
  cloner: {
    title: 'Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again',
    ledger: { technique: 'shape cloner', ground: 'ink', composition: 'grid', motion: 'burst', input: 'sound' },
    // One Shape on 135 points. Every beat a wave runs out from the middle: the "t" of a Stagger sets the size, the turn and
    // the colour of a copy (Point Style) and its form (Point Value, on "depth" of the Shape). On the third beat of a bar a
    // second Stagger lets the points go one after another, and holds them again on the fourth: "its number" on both forces.
    // Give the Shape another form, or drag "x" and "y" of the waves. The recipe Shape Cloner is the same without the flying.
    graph: {
      format: 2, detail: 'fine', duration: 16,
      nodes: {
        au: { type: 'audioin', x: 40, y: 620, params: { src: 'sounds/four-chords-120.mp3' } },
        be: { type: 'beat', x: 300, y: 620 },
        ba: { type: 'math', x: 560, y: 760, name: 'seconds in the bar', params: { op: 'expression', expr: '(a - 4 * floor(a / 4) + b) * 0.5' } },
        p: { type: 'pattern', x: 40, y: 60, params: { pattern: 'hex', columns: 15, rows: 9, width: 152, height: 84, size: 50, colour: [0.93, 0.94, 0.96] } },
        b: { type: 'pointsbegin', x: 300, y: 60, block: 'e', params: { number: 'as source', life: 0, stagger: 0 } },
        go: { type: 'stagger', x: 560, y: 60, name: 'who lets go', params: { order: 'from a place', reach: 88, start: 1, length: 0.3, overlap: 0.5, then: 'back', rest: 0.15, name: 'free' } },
        f: { type: 'pointforce', x: 820, y: 60, params: { y: 0, noise: 'curl', nscale: 380, push: 7000, maskat: 'its number', maskname: 'free' } },
        h: { type: 'pointtarget', x: 1080, y: 60, params: { stiffness: 260, damping: 24, maskat: 'the rest of its number', maskname: 'free' } },
        e: { type: 'pointsend', x: 1340, y: 60, params: { drag: 1, fade: 0 } },
        s: { type: 'stagger', x: 820, y: 440, name: 'the wave', params: { order: 'from a place', reach: 88, length: 0.27, overlap: 0.4, then: 'back', rest: 0 } },
        l: { type: 'pointstyle', x: 1080, y: 440, params: { by: 'name', name: 't', size: 0.72, turn: 90, tint: 1, colour: [0.867, 1, 0.459] } },
        v: { type: 'pointvalue', x: 820, y: 860, params: { name: 't', low: 0.2, high: 0.8, alone: 0.5 } },
        sh: { type: 'shape', x: 1080, y: 860, params: { shape: 'star', points: 4, width: 88, height: 88 } },
        r: { type: 'renderpoints', x: 1340, y: 640, params: { shape: 'stamp', blend: 'over', grid: 'fine' } },
        o: { type: 'output', x: 1600, y: 640 },
      },
      wires: [w('au', 'audio', 'be', 'audio'), w('be', 'beat', 'ba', 'a'), w('be', 'phase', 'ba', 'b'), w('ba', 'out', 'go', 'time'), w('be', 'hit', 's', 'time'),
        w('p', 'out', 'b', 'source'), w('b', 'out', 'go', 'points'), w('go', 'out', 'f', 'points'), w('f', 'out', 'h', 'points'), w('h', 'out', 'e', 'points'), w('e', 'out', 's', 'points'),
        w('s', 'out', 'l', 'points'), w('l', 'out', 'r', 'points'), w('v', 'out', 'sh', 'p:depth'), w('sh', 'out', 'r', 'stamp'), w('r', 'out', 'o', 'source')],
    },
  },
  posters: {
    title: 'Posters: a photo and a title of its own on every poster, and new ones keep coming in',
    ledger: { technique: 'photo posters from one comp', ground: 'lavender', composition: 'grid', motion: 'arrive', input: 'pointer' },
    // The comp Poster holds one Image and one Text. Both are put outside, and on the Comp node both have a list that goes in
    // order, so a photo keeps its title. The photos are pictures of other examples.
    graph: null, // (below)
  },
  cards: {
    title: 'Cards: one designed card, and every copy has its own title, number, colours and drawing',
    ledger: { technique: 'varied cards from one comp', ground: 'lavender', composition: 'grid', motion: 'push', input: 'pointer' },
    // The comp Card is the design: a Layout of its own with a number, a drawing and a title. What may differ is put outside on
    // its Input; the Comp node in the main comp says how, under Copies. A card that comes in takes the next title and number.
    graph: null, // (below)
  },
  space: {
    title: 'Living space: planes that make room for each other and for the mouse',
    ledger: { technique: 'planes that make room', ground: 'lavender', composition: 'grid', motion: 'push', input: 'pointer' },
    // The mouse says where the Layout pushes. How large a plane is decides its lines (their weight and distance, both by "size"),
    // its age fades them in and out, and the same field that pushes the planes colours the paper and thickens the thin lines on it.
    graph: null, // (below)
  },
  relight: {
    title: 'Live Depth: a new lamp in the picture of your camera',
    ledger: { technique: 'relight with live depth', ground: 'photo', composition: 'full-bleed', motion: 'follow', input: 'camera' },
    // Live Depth sees what is near and what is far in a flat picture. Depth to Normal makes a surface of that, and the Shade
    // lights it. Drag the lamp on the canvas. Put an Image or a Film In in the place of the Camera In for a picture of your
    // own. The first time, press Download in the panel of the Live Depth: the model is 75 MB and then stays in this browser.
    // (no rim mirror and hardly any shine: the depth of a camera has a step around you and grain behind you, and both
    // show as a bright edge and glitter)
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'livedepth', x: 300, y: 80, params: { sync: 'yes', smooth: 0.1 } },
        n3: { type: 'depthtonormal', x: 560, y: 240, params: { strength: 1.5, reach: 16 } },
        l1: { type: 'lightsrc', x: 560, y: 520, params: { x: 25, y: 20, height: 90, radius: 120, colour: [1.0, 0.75, 0.45], intensity: 1.2 } },
        n4: { type: 'shade', x: 820, y: 80, params: { ambient: 0.45, fresnel: 0, gloss: 0.15, rough: 0.6 } },
        n5: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'out', 'n3', 'depth'), w('n2', 'picture', 'n4', 'source'), w('n3', 'out', 'n4', 'normal'), w('n3', 'depth', 'n4', 'depth'),
        w('l1', 'light', 'n4', 'light'), w('n4', 'out', 'n5', 'source')],
    },
  },
  cloud: {
    title: 'Live Depth: the picture of your camera as points in space',
    ledger: { technique: 'camera as point cloud', ground: 'ink', composition: 'centred', motion: 'turn', input: 'camera' },
    // Every place of the picture becomes a point at its own depth, and a slow turn of the Camera shows that it has space.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'livedepth', x: 300, y: 80, params: { sync: 'yes', smooth: 0.1 } },
        n3: { type: 'depthtopoints', x: 560, y: 80, params: { count: 60000, size: 2, spread: 'as a lens' } },
        t1: { type: 'lfo', x: 300, y: 480, params: { shape: 'sine', speed: 0.08, min: -25, max: 25 } },
        c1: { type: 'cameraview', x: 560, y: 480, params: { tilt: 6, fog: 0 }, ports: ['turn'] },
        n4: { type: 'renderpoints', x: 820, y: 80, params: { blend: 'depth' } },
        n5: { type: 'output', x: 1080, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'picture', 'n3', 'source'), w('n2', 'out', 'n3', 'depth'), w('n3', 'out', 'n4', 'points'), w('t1', 'out', 'c1', 'p:turn'),
        w('c1', 'out', 'n4', 'camera'), w('n4', 'out', 'n5', 'source')],
    },
  },
  airmouse: {
    title: 'Hand Tracker: a light that you hold between your fingers',
    ledger: { technique: 'hand tracker', ground: 'photo', composition: 'full-bleed', motion: 'follow', input: 'camera' },
    // Hold a hand in front of the camera: lines run along its bones, and a light hangs between your thumb and index finger.
    // Let the two touch and it grows ("down", through a Follow, into the size of the Shape). The first time, press
    // Download in the panel of the Hand Tracker: the model then stays in this browser.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'handtracker', x: 300, y: 80, params: { many: '1', size: 2, colour: [0.55, 0.85, 1.0] } },
        n3: { type: 'renderlines', x: 560, y: 80 },
        n4: { type: 'follow', x: 560, y: 420, params: { time: 0.2 } },
        n5: { type: 'shape', x: 820, y: 420, params: { shape: 'circle' }, ports: ['width', 'height'] },
        n6: { type: 'glow', x: 1080, y: 420, params: { threshold: 0, outer: [1.0, 0.55, 0.2] } },
        n7: { type: 'blend', x: 820, y: 80, params: { mode: 'over' } },
        n8: { type: 'blend', x: 1080, y: 80, params: { mode: 'add' } },
        n9: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'points', 'n3', 'points'), w('n2', 'down', 'n4', 'source'), w('n2', 'pos', 'n5', 'pos'),
        { ...w('n4', 'out', 'n5', 'p:width'), range: [3, 12] }, { ...w('n4', 'out', 'n5', 'p:height'), range: [3, 12] }, w('n5', 'out', 'n6', 'source'),
        w('n1', 'out', 'n7', 'a'), w('n3', 'out', 'n7', 'b'), w('n7', 'out', 'n8', 'a'), w('n6', 'out', 'n8', 'b'), w('n8', 'out', 'n9', 'source')],
    },
  },
  handpaint: {
    title: 'Hand Tracker: paint in the air with your fingers, or with the mouse',
    ledger: { technique: 'hand tracker paints a living paint', ground: 'paper', composition: 'full-bleed', motion: 'paint', input: 'camera' },
    // Hold a hand in front of the camera and stretch out a finger: it paints. A fist lifts the brushes, an open hand paints
    // with five fingers, each in its own colour. The mouse paints as well, every stroke in the next colour, and while
    // nobody is there an Idle Pointer paints by itself. The round button at the bottom left goes to the next palette: the
    // house colours, old masters, the sea, ink. The first time, allow the camera and press Download in the panel of the
    // Hand Tracker: the model then stays in this browser. No code of its own: the fingertips know how far they are
    // stretched ("bent: lifts"), and Merge Points makes the hands and the mouse the brushes of one Living Paint.
    wall: { at: 9 },
    graph: {
      format: 2, detail: 'fine',
      nodes: {
        cam: { type: 'camerain', x: 40, y: 80 },
        hands: { type: 'handtracker', x: 300, y: 80, name: 'the fingertips', params: { points: 'fingertips', bent: 'lifts', many: '2', size: 30, colour: [0.09, 0.1, 0.2] } },
        ip: { type: 'idlepointer', x: 40, y: 360, name: 'the mouse, or a hand of its own while nobody is there', params: { drives: 'every node', after: 8, size: 44, strokes: 0.55 } },
        mouse: { type: 'pointer', x: 40, y: 620 },
        strokes: { type: 'counter', x: 300, y: 620, name: 'strokes of the mouse', params: { end: 'wrap', min: 0, max: 4 } },
        area: { type: 'shape', x: 40, y: 900, name: 'the round button', params: { shape: 'circle', x: 6, y: 90, width: 9, height: 9, edge: 1 } },
        bt: { type: 'button', x: 300, y: 900, params: { mode: 'plain' } },
        pal: { type: 'counter', x: 560, y: 900, name: 'the palette', params: { end: 'wrap', min: 0, max: 3 } },
        free: { type: 'invert', x: 560, y: 1080, name: 'all but the button' },
        tipink: { type: 'math', x: 560, y: 80, name: 'a colour per finger', params: { on: 'name', name: 'joint', op: 'expression', expr: '(a / 4 - 1 + b * 5 + 0.5) / 20', to: 'name', toname: 'ink' } },
        alone: { type: 'math', x: 300, y: 360, name: 'not while a hand is there', params: { on: 'row', op: 'expression', expr: '1 - b * c', to: 'size' } },
        mouseink: { type: 'math', x: 560, y: 360, name: 'every stroke the next colour', params: { on: 'row', op: 'expression', expr: '(b + c * 5 + 0.5) / 20', to: 'name', toname: 'ink' } },
        all: { type: 'pointmerge', x: 820, y: 80, name: 'the brushes' },
        inks: { type: 'rampgen', x: 1080, y: 80, name: 'the palettes: house, old masters, sea, ink', params: { on: 'name', name: 'ink', to: 'colour', interpolation: 'constant', stops: '20', low: [0.23, 0.36, 1.0], colour1: [0.867, 1.0, 0.459], at1: 0.05, colour2: [1.0, 0.36, 0.2], at2: 0.1, colour3: [0.74, 0.57, 0.82], at3: 0.15, colour4: [0.09, 0.1, 0.2], at4: 0.2, colour5: [0.12, 0.16, 0.5], at5: 0.25, colour6: [0.86, 0.22, 0.12], at6: 0.3, colour7: [0.85, 0.62, 0.2], at7: 0.35, colour8: [0.1, 0.42, 0.34], at8: 0.4, colour9: [0.3, 0.18, 0.1], at9: 0.45, colour10: [0.05, 0.15, 0.35], at10: 0.5, colour11: [0.0, 0.5, 0.55], at11: 0.55, colour12: [0.45, 0.82, 0.8], at12: 0.6, colour13: [0.98, 0.45, 0.4], at13: 0.65, colour14: [0.93, 0.78, 0.5], at14: 0.7, colour15: [0.06, 0.06, 0.07], at15: 0.75, colour16: [0.78, 0.12, 0.1], at16: 0.8, colour17: [0.15, 0.18, 0.35], at17: 0.85, colour18: [0.45, 0.45, 0.47], at18: 0.9, high: [0.62, 0.58, 0.52], atHigh: 0.95 } },
        lp: { type: 'livingpaint', x: 1340, y: 80, params: { who: 'a swarm', size: 60, wet: 0.5, dry: 7, fade: 40, fades: 'at the end', thick: 0.7, hairs: 0.2, edge: 0.25 } },
        ringop: { type: 'math', x: 560, y: 220, name: 'where the fingers are, faint', params: { on: 'row', op: 'expression', expr: '0.55', to: 'opacity' } },
        ring: { type: 'shape', x: 820, y: 520, params: { shape: 'ring', width: 40, height: 40, line: 6, edge: 1 } },
        rr: { type: 'renderpoints', x: 1080, y: 360, params: { shape: 'stamp', blend: 'over', scale: 1.4 } },
        size: { type: 'canvas', x: 820, y: 1080 },
        dotsize: { type: 'math', x: 1080, y: 1260, name: 'a dot is 2.4% of the height, more under the mouse', params: { op: 'expression', expr: 'a * 0.024 * (1 + 0.15 * b)' } },
        dots: { type: 'pattern', x: 1080, y: 1080, name: 'the palette in the button', params: { pattern: 'circle', count: 5, x: 6, y: 90, width: 6, height: 6 } },
        dotink: { type: 'math', x: 1340, y: 1080, name: 'the colours of the palette that is on', params: { on: 'row', op: 'expression', expr: '(a * 4 + b * 5 + 0.5) / 20', to: 'name', toname: 'ink' } },
        dotinks: { type: 'rampgen', x: 1600, y: 1080, name: 'the palettes: house, old masters, sea, ink', params: { on: 'name', name: 'ink', to: 'colour', interpolation: 'constant', stops: '20', low: [0.23, 0.36, 1.0], colour1: [0.867, 1.0, 0.459], at1: 0.05, colour2: [1.0, 0.36, 0.2], at2: 0.1, colour3: [0.74, 0.57, 0.82], at3: 0.15, colour4: [0.09, 0.1, 0.2], at4: 0.2, colour5: [0.12, 0.16, 0.5], at5: 0.25, colour6: [0.86, 0.22, 0.12], at6: 0.3, colour7: [0.85, 0.62, 0.2], at7: 0.35, colour8: [0.1, 0.42, 0.34], at8: 0.4, colour9: [0.3, 0.18, 0.1], at9: 0.45, colour10: [0.05, 0.15, 0.35], at10: 0.5, colour11: [0.0, 0.5, 0.55], at11: 0.55, colour12: [0.45, 0.82, 0.8], at12: 0.6, colour13: [0.98, 0.45, 0.4], at13: 0.65, colour14: [0.93, 0.78, 0.5], at14: 0.7, colour15: [0.06, 0.06, 0.07], at15: 0.75, colour16: [0.78, 0.12, 0.1], at16: 0.8, colour17: [0.15, 0.18, 0.35], at17: 0.85, colour18: [0.45, 0.45, 0.47], at18: 0.9, high: [0.62, 0.58, 0.52], atHigh: 0.95 } },
        rs: { type: 'renderpoints', x: 1860, y: 1080, params: { blend: 'over', grid: 'fine' } },
        b1: { type: 'blend', x: 1600, y: 80 },
        b2: { type: 'blend', x: 1860, y: 80 },
        o: { type: 'output', x: 2120, y: 80 },
      },
      wires: [w('cam', 'out', 'hands', 'source'), w('hands', 'points', 'tipink', 'a'), w('pal', 'out', 'tipink', 'b'),
        w('ip', 'points', 'alone', 'a'), w('hands', 'seen', 'alone', 'b'), w('ip', 'idle', 'alone', 'c'),
        w('alone', 'out', 'mouseink', 'a'), w('strokes', 'out', 'mouseink', 'b'), w('pal', 'out', 'mouseink', 'c'),
        w('mouse', 'click', 'strokes', 'event'), w('area', 'out', 'bt', 'area'), w('bt', 'click', 'pal', 'event'), w('area', 'out', 'free', 'source'),
        w('tipink', 'out', 'all', 'points'), w('mouseink', 'out', 'all', 'more'), w('all', 'out', 'inks', 'source'), w('inks', 'out', 'lp', 'points'), w('free', 'out', 'lp', 'stencil'),
        w('hands', 'points', 'ringop', 'a'), w('ringop', 'out', 'rr', 'points'), w('ring', 'out', 'rr', 'stamp'),
        w('size', 'height', 'dotsize', 'a'), w('bt', 'hover', 'dotsize', 'b'), w('dotsize', 'out', 'dots', 'p:size'), { ...w('bt', 'hover', 'dots', 'p:width'), range: [6, 6.9] }, { ...w('bt', 'hover', 'dots', 'p:height'), range: [6, 6.9] },
        w('dots', 'out', 'dotink', 'a'), w('pal', 'out', 'dotink', 'b'), w('dotink', 'out', 'dotinks', 'source'), w('dotinks', 'out', 'rs', 'points'),
        w('lp', 'out', 'b1', 'a'), w('rr', 'out', 'b1', 'b'), w('b1', 'out', 'b2', 'a'), w('rs', 'out', 'b2', 'b'), w('b2', 'out', 'o', 'source')],
    },
  },
  facelines: {
    title: 'Face Tracker: lines of light on your face, brighter when you open your mouth',
    ledger: { technique: 'face tracker', ground: 'photo', composition: 'full-bleed', motion: 'follow', input: 'camera' },
    // The outline, the eyes and the mouth as lines over the picture of your camera. "mouth" steers the glow. The first
    // time, press Download in the panel of the Face Tracker: the model then stays in this browser.
    graph: {
      format: 2,
      nodes: {
        n1: { type: 'camerain', x: 40, y: 80 },
        n2: { type: 'facetracker', x: 300, y: 80, params: { size: 1.5, colour: [0.45, 1.0, 0.85] } },
        n3: { type: 'renderlines', x: 560, y: 80 },
        n4: { type: 'glow', x: 820, y: 80, params: { threshold: 0, outer: [0.2, 0.8, 1.0] }, ports: ['exposure'] },
        n5: { type: 'blend', x: 1080, y: 80, params: { mode: 'add' } },
        n6: { type: 'output', x: 1340, y: 80 },
      },
      wires: [w('n1', 'out', 'n2', 'source'), w('n2', 'points', 'n3', 'points'), w('n3', 'out', 'n4', 'source'), { ...w('n2', 'mouth', 'n4', 'p:exposure'), range: [0.2, 3] },
        w('n1', 'out', 'n5', 'a'), w('n4', 'out', 'n5', 'b'), w('n5', 'out', 'n6', 'source')],
    },
  },
  sandgold: {
    title: 'Sand, gold and glass on music',
    ledger: { technique: 'sand plate', ground: 'ink', composition: 'centred', motion: 'settle', input: 'sound' },
    // Three quarters of a million grains on a plate that rings (Sand Plate). The music with it is made for bbops live (sounds/); choose
    // a file of your own in the Audio In. Every chord draws a figure of its own and every kick runs over the plate as a ring. Without sound a click throws the sand.
    // The gold ring and the glass ball look through the "camera" of the Sand Plate and stand in its light; the dust in
    // the air is a Lit Points of its own.
    graph: {
      format: 2,
      nodes: {
        a: { type: 'audioin', x: 40, y: 40, params: { src: 'sounds/four-chords-120.mp3' } },
        c: { type: 'pointer', x: 40, y: 230 },
        p: { type: 'sandplate', x: 640, y: 40, params: { wide: 1.4, zoom: 1.05, blur: 14, throw: 1.6, flying: [1, 0.62, 0.2] } },
        e: { type: 'studiolight', x: 340, y: 1750 },
        t: { type: 'time', x: 40, y: 420, params: { speed: 4 } },
        ring: { type: 'shape3d', x: 40, y: 610, params: { shape: 'torus', width: 104, height: 104, depth: 2.6, z: 0, colour: [1, 0.72, 0.4] } },
        rs: { type: 'volumesurface', x: 340, y: 610, params: { grid: 'picture' } },
        rm: { type: 'surface', x: 340, y: 800, params: { metal: 1, gloss: 1.6, rough: 0.25, fresnel: 1 } },
        ball: { type: 'shape3d', x: 40, y: 990, params: { shape: 'sphere', width: 15, height: 15, depth: 15, z: 9, colour: [0.9, 0.97, 1] } },
        bs: { type: 'volumesurface', x: 340, y: 990, params: { grid: 'picture' } },
        bm: { type: 'surface', x: 340, y: 1180, params: { clear: 0.97, gloss: 2, rough: 0.08, fresnel: 1.2, refraction: 60, reach: 900 } },
        d: { type: 'pattern3d', x: 40, y: 1370, params: { pattern: 'random', count: 2600, width: 170, height: 90, depth: 120, size: 1.1, colour: [1, 0.86, 0.62] } },
        dn: { type: 'pointnoise', x: 340, y: 1370, params: { type: 'curl', amount: 60, scale: 420, speed: 0.15 } },
        dl: { type: 'litpoints', x: 640, y: 1370, params: { size: 1, heap: 0, shadow: 0, blur: 34, sky: 0.35, shine: 0, strength: 4.2, rim: 0.6 } },
        m: { type: 'blend', x: 940, y: 40, params: { mode: 'add' } },
        o: { type: 'output', x: 1240, y: 40 },
      },
      wires: [w('a', 'audio', 'p', 'audio'), w('c', 'click', 'p', 'hit'), w('t', 'out', 'p', 'p:turn'), w('e', 'out', 'p', 'around'), w('p', 'camera', 'rs', 'camera'), w('ring', 'out', 'rs', 'volume'), w('rs', 'surface', 'rm', 'surface'), w('rm', 'surface', 'p', 'surface'), w('p', 'camera', 'bs', 'camera'), w('ball', 'out', 'bs', 'volume'), w('bs', 'surface', 'bm', 'surface'), w('bm', 'surface', 'p', 'surface2'), w('d', 'out', 'dn', 'points'), w('dn', 'out', 'dl', 'points'), w('p', 'camera', 'dl', 'camera'), w('p', 'out', 'm', 'a'), w('dl', 'out', 'm', 'b'), w('m', 'out', 'o', 'source')],
    },
  },
  balloons: {
    title: 'Letters as foil balloons: pull at them',
    ledger: { technique: 'foil balloon letters', ground: 'red', composition: 'centred', motion: 'spring', input: 'drag' },
    // The Balloon blows up any mask: type another word in the Text, or wire in a Shape. In Play (M) take hold of a letter and pull;
    // it goes back to its place. The slow wave on "pressure" makes them breathe.
    graph: {
      format: 2,
      nodes: {
        t: { type: 'text', params: { text: '2027', size: 62, weight: 900, font: 'Arial Black, Arial, sans-serif' } }, l: { type: 'lfo', params: { speed: 0.12 } },
        p: { type: 'balloon', params: { colour: [1, 0.68, 0.2], wallcolour: [0.36, 0.03, 0.08] } }, o: { type: 'output' },
      },
      wires: [w('t', 'out', 'p', 'shape'), { ...w('l', 'out', 'p', 'p:pressure'), range: [3, 5.5] }, w('p', 'out', 'o', 'source')],
    },
  },
  ballpit: {
    title: 'Letters full of balls: they bump into each other',
    ledger: { technique: 'balls that collide', ground: 'lime', composition: 'centred', motion: 'slosh', input: 'none' },
    // Point Relax keeps every ball out of the others and inside the letters (the distance of the Text is wired into it), so the
    // letters are glasses with balls in them. The slow wave on the Point Force tips the gravity to the left and to the right.
    // Try "distance" on the Point Relax together with "size" on the Pattern 3D, and type another word.
    graph: {
      format: 2, ground: '#ddff75',
      nodes: {
        t: { type: 'text', params: { text: 'LIVE', size: 62, weight: 900, font: 'Arial Black, Arial, sans-serif' } }, d: { type: 'monosdf', params: { grid: 'full' } },
        s: { type: 'pattern3d', params: { pattern: 'random', count: 1500, x: 50, y: 50, width: 170, height: 60, depth: 0, size: 5, colour: [0.098, 0.11, 0.129] } },
        b: { type: 'pointsbegin', block: 'e', params: { number: 'as source', life: 0, stagger: 0 } }, l: { type: 'lfo', params: { speed: 0.1 } },
        f: { type: 'pointforce', params: { x: 0, y: 700 } }, h: { type: 'pointrelax', params: { distance: 10, keep: 'inside', rounds: '2' } },
        e: { type: 'pointsend', params: { fade: 0, drag: 0.6, substeps: 4 } }, r: { type: 'renderpoints', params: { shape: 'disc' } }, o: { type: 'output' },
      },
      wires: [w('t', 'out', 'd', 'source'), w('s', 'out', 'b', 'source'), w('b', 'out', 'f', 'points'), { ...w('l', 'out', 'f', 'p:x'), range: [-900, 900] }, w('f', 'out', 'h', 'points'), w('d', 'out', 'h', 'distance'),
        w('h', 'out', 'e', 'points'), w('e', 'out', 'r', 'points'), w('r', 'out', 'o', 'source')],
    },
  },
  circlepack: {
    title: 'Letters packed with circles that just touch',
    ledger: { technique: 'circle packing', ground: 'lime', composition: 'centred', motion: 'still', input: 'none' },
    // A Scatter throws points into the letters; Circle Packing lays a circle at every point, in the order of their numbers,
    // as large as it can be between the edge of the letters and the circles laid before. The first ones are large, the
    // later ones fill the room between them. Try "largest", "smallest" and "gap", the seed of the Scatter, or another word.
    graph: {
      format: 2, ground: '#ddff75',
      nodes: {
        t: { type: 'text', params: { text: 'PACK', size: 50, weight: 900, font: 'Arial Black, Arial, sans-serif' } }, d: { type: 'monosdf', params: { grid: 'full' } },
        s: { type: 'scatter', params: { count: 8000, size: 2, colour: [0.098, 0.11, 0.129] } },
        p: { type: 'circlepack', params: { largest: 40, smallest: 2, gap: 2 } },
        r: { type: 'renderpoints', params: { shape: 'disc', blend: 'over', soft: 0.05, grid: 'picture' } }, o: { type: 'output' },
      },
      wires: [w('t', 'out', 'd', 'source'), w('t', 'out', 's', 'mask'), w('s', 'out', 'p', 'points'), w('d', 'out', 'p', 'distance'), w('p', 'out', 'r', 'points'), w('r', 'out', 'o', 'source')],
    },
  },
  neighbours: {
    title: 'Neighbours: every letter has its own piece of ground',
    ledger: { technique: 'cells from points', ground: 'orange', composition: 'full', motion: 'drift', input: 'none' },
    // Point Cells gives every point the part of the canvas that is nearest to it. Here the points are the letters of a
    // Text, which a Point Noise lets wander: every letter keeps its own colour, and the borders move with the letters.
    // "cells" goes into a Cell Transform as the cells of any pattern would. Try "gap", "reach" on the Point Cells
    // (round cells, as bubbles), another word, or a Cell Stagger into "amount" with "flip" on 180.
    graph: {
      format: 2, detail: 'fine', ground: '#ff5c33',
      nodes: {
        t: { type: 'text', version: 2, params: { text: 'NEIGH\nBOURS', size: 19, weight: 900, font: 'Anybody, system-ui, sans-serif', leading: 1.7, tracking: 0.9, colour: [0.098, 0.11, 0.129] } },
        n: { type: 'pointnoise', params: { type: 'curl', amount: 34, scale: 180, speed: 0.2, layers: '1' } },
        v: { type: 'pointcells', params: { seed: 4 } },
        r: { type: 'rampgen', params: { interpolation: 'constant', stops: '5', low: [0.867, 1, 0.459], colour1: [0.784, 0.725, 1], at1: 0.2, colour2: [0.937, 0.925, 0.894], at2: 0.4, colour3: [0.231, 0.357, 1], at3: 0.6, colour4: [0.784, 0.725, 1], at4: 0.8, high: [0.867, 1, 0.459] } },
        c: { type: 'celltransform', params: { picture: 'cut up', amount: 0, gap: 6, flip: 0 } },
        rt: { type: 'rendertype', params: {} }, b: { type: 'blend', params: { mode: 'over' } }, o: { type: 'output' },
      },
      wires: [w('t', 'points', 'n', 'points'), w('n', 'out', 'v', 'points'), w('v', 'id', 'r', 'source'), w('r', 'out', 'c', 'source'), w('v', 'cells', 'c', 'cells'),
        w('n', 'out', 'rt', 'points'), w('c', 'out', 'b', 'a'), w('rt', 'out', 'b', 'b'), w('b', 'out', 'o', 'source')],
    },
  },
  life: {
    title: 'Life: cells that are born and die by their neighbours',
    ledger: { technique: 'cellular automaton in a block', ground: 'lavender', composition: 'full', motion: 'generations', input: 'press' },
    // A block keeps a picture of cells. The Kernel between its Begin and End counts the eight neighbours of every cell:
    // three bring one to life, two or three keep it alive (Conway's Life). A Noise is the first generation. Hold the mouse
    // down to bring cells to life; "cell" on the Kernel is how large they are. Asking the neighbours is what only code does here.
    graph: {
      format: 2, detail: 'fine', ground: '#ece2eb',
      nodes: {
        n: { type: 'noise', version: 2, params: { scale: 3, speed: 0 } }, bb: { type: 'blockbegin', block: 'be' },
        k: { type: 'kernel', title: 'Life', params: { gives: 'mono', code: `let s: f32 = {cell 8 2 40} / U.cell;
let q: vec2f = (floor(p / s) + 0.5) * s;
var n: f32 = 0.0;
for (var j: i32 = -1; j <= 1; j++) {
  for (var i: i32 = -1; i <= 1; i++) {
    if (i != 0 || j != 0) { n = n + step(0.5, A(q + vec2f(f32(i), f32(j)) * s).x); }
  }
}
let alive: bool = A(q).x > 0.5;
var next: f32 = select(step(2.5, n) * step(n, 3.5), step(1.5, n) * step(n, 3.5), alive);
// the mouse, held down, brings cells to life
if (U.pointerDown > 0.5 && distance(q, U.pointer) < 3.0 * s) { next = 1.0; }
return vec4f(next);` } },
        be: { type: 'blockend', params: { type: 'mono' } },
        r: { type: 'rampgen', params: { low: [0.925, 0.886, 0.922], high: [0.231, 0.357, 1] } }, o: { type: 'output' },
      },
      wires: [w('n', 'out', 'bb', 'init'), w('bb', 'out', 'k', 'a'), w('k', 'out', 'be', 'source'), w('be', 'out', 'r', 'source'), w('r', 'out', 'o', 'source')],
    },
  },
  veins: {
    title: 'Veins: points that follow their own trail into veins',
    ledger: { technique: 'agents on their own trail', ground: 'lavender', composition: 'network', motion: 'grow', input: 'none' },
    // Thirty thousand points each look a little ahead, to the left and to the right, and turn to where the trail is thickest
    // (the Point Code). Where they are becomes a picture (Points to Field) that a Trail lets fade, and that trail is what
    // they follow. Try "look", "turn" and "wander" on the Point Code, and "fade" on the Trail.
    graph: {
      format: 2, detail: 'fine', ground: '#ece2eb',
      nodes: {
        p: { type: 'pattern', params: { pattern: 'random', count: 30000, width: 170, height: 100, size: 1.5 } },
        b: { type: 'pointsbegin', block: 'e', params: { number: 'as source', life: 0, stagger: 0 } },
        c: { type: 'pointcode', title: 'Follow the trail', params: { names: 'trail', code: `if (q.age <= dt) { @dir = rnd(i, 3u, 7u) * 6.2831853; }
let look: f32 = {look 22 2 120} / U.cell;
let wide: f32 = {wide 0.6 0.1 1.5};
let ahead: f32 = A(q.pos.xy + vec2f(cos(@dir), sin(@dir)) * look).x;
let left: f32 = A(q.pos.xy + vec2f(cos(@dir - wide), sin(@dir - wide)) * look).x;
let right: f32 = A(q.pos.xy + vec2f(cos(@dir + wide), sin(@dir + wide)) * look).x;
var to: f32 = @dir;
if (left > ahead && left > right) { to = to - {turn 0.35 0 1.5}; }
if (right > ahead && right > left) { to = to + {turn 0.35 0 1.5}; }
@dir = to + (rnd(i, u32(t * 60.0), 5u) - 0.5) * {wander 0.7 0 2};
q.vel = vec3f(cos(@dir), sin(@dir), 0.0) * {speed 140 0 600};
// off one side, back in on the other
q.pos.x = q.pos.x - floor(q.pos.x / U.grid.x) * U.grid.x;
q.pos.y = q.pos.y - floor(q.pos.y / U.grid.y) * U.grid.y;` } },
        e: { type: 'pointsend', params: { drag: 0, fade: 0 } },
        f: { type: 'pointfield', params: { radius: 3, gain: 0.06 } }, t: { type: 'trail', params: { mode: 'brightest', fade: 1.2 } },
        r: { type: 'rampgen', params: { stops: '3', low: [0.925, 0.886, 0.922], colour1: [0.784, 0.725, 1], at1: 0.3, high: [0.098, 0.11, 0.129] } }, o: { type: 'output' },
      },
      wires: [w('p', 'out', 'b', 'source'), w('b', 'out', 'c', 'points'), w('t', 'out', 'c', 'a'), w('c', 'out', 'e', 'points'), w('e', 'out', 'f', 'points'), w('f', 'density', 't', 'source'), w('t', 'out', 'r', 'source'), w('r', 'out', 'o', 'source')],
    },
  },
  attractor: {
    title: 'Attractor: forty thousand points on one tangled orbit',
    ledger: { technique: 'points on a formula', ground: 'lavender', composition: 'object', motion: 'orbit', input: 'none' },
    // Every point gets its speed from where it is, by three short formulas (the Strange Attractor between Points Begin and
    // Points End), and all of them end up on the same shape: the attractor of Thomas. A Camera turns around it. Try the
    // other systems (Lorenz with size 10); "damp" changes how tangled it is.
    graph: {
      format: 2, detail: 'fine', ground: '#ece2eb',
      nodes: {
        p: { type: 'pattern', params: { pattern: 'random 3d', count: 40000, width: 60, height: 60, depth: 60, size: 1.2, colour: [0.231, 0.357, 1] } },
        b: { type: 'pointsbegin', block: 'e', params: { number: 'as source', life: 0, stagger: 0 } },
        c: { type: 'strangeattractor', params: { system: 'thomas', size: 28, damp: 0.19, speed: 1 } },
        e: { type: 'pointsend', params: { drag: 0, fade: 0 } },
        l: { type: 'lfo', params: { shape: 'saw', speed: 0.03, min: -180, max: 180 } }, v: { type: 'cameraview', params: { tilt: 15, distance: 260 } },
        r: { type: 'renderpoints', version: 2, params: { blend: 'over' } }, o: { type: 'output' },
      },
      wires: [w('p', 'out', 'b', 'source'), w('b', 'out', 'c', 'points'), w('c', 'out', 'e', 'points'), w('e', 'out', 'r', 'points'), w('l', 'out', 'v', 'p:turn'), w('v', 'out', 'r', 'camera'), w('r', 'out', 'o', 'source')],
    },
  },
  swarm: {
    title: 'Swarm: points that are pulled onto a ring and drift over it',
    short: 'Swarm', added: '2026-12-25',
    ledger: { technique: 'points pulled to a volume', ground: 'lavender', composition: 'object', motion: 'swarm', input: 'none' },
    // A Point Force with a Shape 3D in its "volume" pulls twenty thousand points onto the skin of a ring; "hold" takes away
    // their swing through it, and its curl noise keeps them drifting over it as a swarm. A Camera turns around it.
    graph: {
      format: 2, detail: 'fine', ground: '#ece2eb',
      nodes: {
        p: { type: 'pattern', params: { pattern: 'random 3d', count: 20000, width: 90, height: 90, depth: 90, size: 1.4, colour: [0.231, 0.357, 1] } },
        s: { type: 'shape3d', params: { shape: 'torus', width: 52, depth: 12, tilt: 60 } },
        b: { type: 'pointsbegin', block: 'e', params: { number: 'as source', life: 0, stagger: 0 } },
        f: { type: 'pointforce', params: { y: 0, attract: 2500, hold: 8, noise: 'curl', push: 350 } },
        e: { type: 'pointsend', params: { drag: 0.6, fade: 0 } },
        l: { type: 'lfo', params: { shape: 'saw', speed: 0.03, min: -180, max: 180 } }, v: { type: 'cameraview', params: { tilt: 15, distance: 260 } },
        r: { type: 'renderpoints', version: 2, params: { blend: 'over' } }, o: { type: 'output' },
      },
      wires: [w('p', 'out', 'b', 'source'), w('b', 'out', 'f', 'points'), w('s', 'out', 'f', 'volume'), w('f', 'out', 'e', 'points'), w('e', 'out', 'r', 'points'), w('l', 'out', 'v', 'p:turn'), w('v', 'out', 'r', 'camera'), w('r', 'out', 'o', 'source')],
    },
    tips: [
      { at: 's', text: 'The shape that pulls: try a box, or wire an Extrude of a word or a Mesh In in its place.' },
      { at: 'f', text: 'Attract is the pull (negative pushes away), hold stops the swing, push is the drift of the noise.' },
    ],
  },
  rainwindow: {
    title: 'Rain on a window: drops run, the glass mists over',
    ledger: { technique: 'wet glass', ground: 'photo', composition: 'full', motion: 'rain', input: 'pointer' },
    // Wet Glass remembers the water on the glass: drops land, the large ones run down and leave a trail, and the dry glass
    // mists over. Behind the glass a heron (a CC0 photo, see photos/SOURCES.md); every drop is a lens that shows it upside
    // down. Move the pointer over the canvas to wipe the window; try "rain", "size", "stick" and "fog", or wire in your own photo.
    graph: {
      format: 2,
      nodes: {
        ph: { type: 'image', params: { src: 'photos/heron.webp' } },
        pt: { type: 'pointer', params: {} }, g: { type: 'wetglass', params: {} }, o: { type: 'output' },
      },
      wires: [w('ph', 'out', 'g', 'source'), w('pt', 'glow', 'g', 'wipe'), w('g', 'out', 'o', 'source')],
    },
  },
  rainonglass: {
    title: 'Rain on a window, made of blocks: drops are born on the peaks the rain makes',
    short: 'Rain on glass', added: '2026-12-28',
    ledger: { technique: 'wet glass', ground: 'photo', composition: 'full', motion: 'rain', input: 'pointer' },
    // The recipe Rain on Glass: the same window as "rainwindow", but built from blocks (press I on it). A Block keeps the
    // water on the glass, a Points block on a Peaks to Points makes a drop of every peak the rain makes, an Absorb lets it
    // take up the water under it, a Fuse joins drops that touch and a Point Code lets it stick and slip.
    tips: [{ at: 'g', text: 'Rain, size, stick, mist and bend are outside; the rest is under More. Try the presets, and press I to see the drops run.' }],
    graph: {
      format: 2,
      nodes: {
        ph: { type: 'image', params: { src: 'photos/heron.webp' } },
        pt: { type: 'pointer', params: {} }, g: { type: 'rainglass', params: {} }, o: { type: 'output' },
      },
      wires: [w('ph', 'out', 'g', 'source'), w('pt', 'glow', 'g', 'wipe'), w('g', 'out', 'o', 'source')],
    },
  },
  hologram: {
    title: 'A word in the air as a hologram',
    ledger: { technique: 'hologram', ground: 'ink', composition: 'centred', motion: 'flicker', input: 'pointer' },
    // Holo on "projection": the word becomes the light of a projector, with lines that run, colours a little apart, a
    // glowing edge, flicker and now and then a band that slips. The pointer tilts it. Try "look" on "foil".
    graph: {
      format: 2, ground: '#0b1018',
      nodes: {
        t: { type: 'text', params: { text: 'HOLO', size: 46, weight: 900, font: 'Arial Black, Arial, sans-serif' } },
        pt: { type: 'pointer', params: {} }, h: { type: 'holo', params: {} }, gl: { type: 'glow', params: {} }, o: { type: 'output' },
      },
      wires: [w('t', 'out', 'h', 'source'), { ...w('pt', 'x', 'h', 'p:tiltx'), range: [-1, 1] }, { ...w('pt', 'y', 'h', 'p:tilty'), range: [-1, 1] }, w('h', 'out', 'gl', 'source'), w('gl', 'out', 'o', 'source')],
    },
  },
  hologramblocks: {
    title: 'A word in the air as a hologram, made of blocks',
    short: 'Hologram of blocks', added: '2026-12-28',
    ledger: { technique: 'hologram', ground: 'ink', composition: 'centred', motion: 'flicker', input: 'pointer' },
    // The recipe Hologram: the "projection" of Holo, but of blocks (press I on it): a Kernel for the tilt and the slip, a
    // Channel Split with two Transforms for the colours apart, an Edge Detect, a Line Pattern and a Kernel for the light.
    tips: [{ at: 'h', text: 'Lines, split, edge and glitch are outside; press I to see the blocks, and try the preset Broken signal.' }],
    graph: {
      format: 2, ground: '#0b1018',
      nodes: {
        t: { type: 'text', params: { text: 'HOLO', size: 46, weight: 900, font: 'Arial Black, Arial, sans-serif' } },
        pt: { type: 'pointer', params: {} }, h: { type: 'hologram', params: {} }, gl: { type: 'glow', params: {} }, o: { type: 'output' },
      },
      wires: [w('t', 'out', 'h', 'source'), { ...w('pt', 'x', 'h', 'p:tiltx'), range: [-1, 1] }, { ...w('pt', 'y', 'h', 'p:tilty'), range: [-1, 1] }, w('h', 'out', 'gl', 'source'), w('gl', 'out', 'o', 'source')],
    },
  },
  foilblocks: {
    title: 'Foil letters of blocks that shine as the pointer moves over them',
    short: 'Foil of blocks', added: '2026-12-28',
    ledger: { technique: 'foil', ground: 'ink', composition: 'centred', motion: 'tilt', input: 'pointer' },
    // The recipe Hologram on "foil": the foil of Holo, of blocks (press I on it): a Kernel for where on the rainbow a
    // place lies, a Ramp that is the rainbow, and a Kernel for the silver and the glitter. A Noise is the relief.
    tips: [{ at: 'h', text: 'Move the pointer to tilt the foil. Press I: the rainbow is a Ramp, make your own colours.' }],
    graph: {
      format: 2, ground: '#0b1018',
      nodes: {
        t: { type: 'text', params: { text: 'FOIL', size: 50, weight: 900, font: 'Arial Black, Arial, sans-serif' } }, n: { type: 'noise', params: {} },
        pt: { type: 'pointer', params: {} }, h: { type: 'hologram', params: { look: 'foil' } }, o: { type: 'output' },
      },
      wires: [w('t', 'out', 'h', 'source'), w('n', 'out', 'h', 'height'),
        { ...w('pt', 'x', 'h', 'p:tiltx'), range: [-1, 1] }, { ...w('pt', 'y', 'h', 'p:tilty'), range: [-1, 1] }, w('h', 'out', 'o', 'source')],
    },
  },
  pondblocks: {
    title: 'A photo under water that the hand stirs, made of blocks',
    short: 'Pond of blocks', added: '2026-12-28',
    ledger: { technique: 'water surface', ground: 'photo', composition: 'full', motion: 'ripples', input: 'pointer' },
    // The recipe Pond: Water Surface of blocks (press I on it): a Block that runs three small steps of the waves in a
    // Kernel, a Kernel for what pushes the water, and a Warp and a Kernel for what is seen through it.
    tips: [{ at: 'w', text: 'Move over the water to stir it, press to drop a stone. Speed, fade, rain, drag and bend are outside.' }],
    graph: {
      format: 2,
      nodes: {
        ph: { type: 'image', params: { src: 'photos/heron.webp' } }, w: { type: 'pond', params: {} }, o: { type: 'output' },
      },
      wires: [w('ph', 'out', 'w', 'under'), w('w', 'out', 'o', 'source')],
    },
  },
  foilcard: {
    title: 'Foil letters that shine as the pointer moves over them',
    ledger: { technique: 'foil', ground: 'ink', composition: 'centred', motion: 'tilt', input: 'pointer' },
    // Holo on "foil": a rainbow over silver that moves as the letters tilt, and glitter that lights up at some angles. The
    // pointer tilts them; a Noise as "height" is the relief pressed into the foil.
    graph: {
      format: 2, ground: '#0b1018',
      nodes: {
        t: { type: 'text', params: { text: 'FOIL', size: 50, weight: 900, font: 'Arial Black, Arial, sans-serif' } }, n: { type: 'noise', params: {} },
        pt: { type: 'pointer', params: {} }, h: { type: 'holo', params: { look: 'foil' } }, o: { type: 'output' },
      },
      wires: [w('t', 'out', 'h', 'source'), w('n', 'out', 'h', 'height'),
        { ...w('pt', 'x', 'h', 'p:tiltx'), range: [-1, 1] }, { ...w('pt', 'y', 'h', 'p:tilty'), range: [-1, 1] }, w('h', 'out', 'o', 'source')],
    },
  },
  timeblock: {
    title: 'A slit-scan in space: a block of moments, cut at a slant',
    ledger: { technique: 'time volume', ground: 'ink', composition: 'centred', motion: 'orbit', input: 'none' },
    // A word that swings over a gradient goes into a Time Volume with "threshold" and "bright" at 0: every moment is
    // solid, so the last moments are one block, now in front. The cut in the tab Cut takes the front away at a slant:
    // on its face every column of the picture is another moment, so the word is smeared through time. Turn "slant" and
    // "spin" of the Time Volume, or drag "cut" to walk through the block.
    graph: {
      format: 2, ground: '#0b1018',
      nodes: {
        g: { type: 'gradient', params: { turn: 90 } },
        t: { type: 'text', params: { text: 'SLIT', size: 34, weight: 900, font: 'Arial Black, Arial, sans-serif', colour: [0.05, 0.06, 0.1] } },
        lx: { type: 'lfo', params: { speed: 0.5 } }, m: { type: 'transform' },
        b: { type: 'blend', params: { mode: 'over' } },
        tv: { type: 'timevolume', params: { depth: 120, threshold: 0, bright: 0, cut: 0.5, slant: 50, spin: 0, scale: 0.7, frames: '64', every: '2' } },
        vs: { type: 'volumesurface', params: { grid: 'picture', steps: '128' } },
        cam: { type: 'cameraview', params: { distance: 260, tilt: -15 }, drives: { turn: { source: 'time', shape: 'expression', expr: '30 * sin(t * 0.3) - 25' } } },
        l: { type: 'lightsrc', params: { x: 30, y: -10, height: 90, radius: 160, intensity: 1.3, softness: 0.6 } },
        sh: { type: 'shade', params: { edges: 'smooth', tone: 'film', matte: 1 } }, o: { type: 'output' },
      },
      wires: [{ ...w('lx', 'out', 'm', 'p:x'), range: [-25, 25] }, w('t', 'out', 'm', 'source'), w('g', 'out', 'b', 'a'), w('m', 'out', 'b', 'b'), w('b', 'out', 'tv', 'source'), w('tv', 'out', 'vs', 'volume'),
        w('cam', 'out', 'vs', 'camera'), w('vs', 'surface', 'sh', 'surface'), w('tv', 'out', 'sh', 'world'), w('l', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  timesculpture: {
    title: 'A moving dot as a sculpture of its way through time',
    ledger: { technique: 'time volume', ground: 'ink', composition: 'centred', motion: 'orbit', input: 'none' },
    // A dot that swings across the canvas goes into a Time Volume: the last moments stacked into a block, now in front.
    // The Volume Surface shows where the dot was, as one solid tube; the Camera turns around it.
    // Try "depth" and "threshold" on the Time Volume, or wire a Text or a film into it.
    graph: {
      format: 2, ground: '#0b1018',
      nodes: {
        t: { type: 'shape', params: { shape: 'circle', width: 14, height: 14 } }, lx: { type: 'lfo', params: { speed: 0.4 } }, ly: { type: 'lfo', params: { speed: 0.65 } },
        tv: { type: 'timevolume', params: { depth: 160, frames: '64', every: '2' } },
        vs: { type: 'volumesurface', params: { grid: 'picture', steps: '128' } },
        cam: { type: 'cameraview', params: { distance: 260, tilt: -10 }, drives: { turn: { source: 'time', shape: 'expression', expr: '35 * sin(t * 0.25) - 30' } } },
        l: { type: 'lightsrc', params: { x: 30, y: -10, height: 80, radius: 140, intensity: 1.4, softness: 0.5 } },
        sh: { type: 'shade', params: { softShadows: 'whole lamp', softOnWeb: 'on', edges: 'smooth', tone: 'film' } }, o: { type: 'output' },
      },
      wires: [{ ...w('lx', 'out', 't', 'p:x'), range: [22, 78] }, { ...w('ly', 'out', 't', 'p:y'), range: [25, 75] }, w('t', 'out', 'tv', 'source'), w('tv', 'out', 'vs', 'volume'), w('cam', 'out', 'vs', 'camera'), w('vs', 'surface', 'sh', 'surface'), w('tv', 'out', 'sh', 'world'), w('l', 'light', 'sh', 'light'), w('sh', 'out', 'o', 'source')],
    },
  },
  roundballoon: {
    title: 'A round balloon that the wind plays with',
    ledger: { technique: 'balloon in the wind', ground: 'colour', composition: 'centred', motion: 'sway', input: 'none' },
    // A circle with a small triangle below it: "round" on 1 and "thick" on the radius of the circle make a ball of it.
    graph: {
      format: 2,
      nodes: {
        c: { type: 'shape', params: { shape: 'circle', width: 56, height: 56, y: 45 } }, k: { type: 'shape', params: { shape: 'polygon', points: 3, width: 9, height: 9, y: 75 } }, m: { type: 'math', params: { op: 'max' } },
        p: { type: 'balloon', params: { finish: 'rubber', colour: [0.9, 0.06, 0.08], wallcolour: [0.5, 0.62, 0.72], round: 1, thick: 28, pressure: 5, stiff: 0.25, stay: 10, wind: 2.6, calm: 1.5, grab: 120, pieces: 'pass' } }, o: { type: 'output' },
      },
      wires: [w('c', 'out', 'm', 'a'), w('k', 'out', 'm', 'b'), w('m', 'out', 'p', 'shape'), w('p', 'out', 'o', 'source')],
    },
  },
  posterwall: {
    title: 'Poster wall: pull a poster off, and the next one hangs there',
    ledger: { technique: 'cloth posters', ground: 'grey', composition: 'grid', motion: 'tear', input: 'drag' },
    // Everything that hangs there is an ordinary graph: two colours and a Text, or Stripes that move. In Play (M) take hold of the
    // poster and pull. Pull hard and its pins let go: it falls, and "hangs" of the Cloth makes the Counter go on, which picks the
    // next one in the Switch. The prints stand still, so that you see the cloth move.
    graph: {
      format: 2,
      nodes: {
        n: { type: 'counter', params: { mode: 'level', max: 2 } },
        ink: { type: 'colour', params: { colour: [0.03, 0.03, 0.035] } }, lime: { type: 'colour', params: { colour: [0.72, 0.95, 0.1] } }, red: { type: 'colour', params: { colour: [0.95, 0.2, 0.1] } }, white: { type: 'colour', params: { colour: [0.92, 0.91, 0.87] } }, blue: { type: 'colour', params: { colour: [0.1, 0.2, 0.9] } },
        ta: { type: 'text', params: { text: 'PULL\nME\nOFF', size: 23, weight: 900, leading: 0.86, font: 'Arial Black, Arial, sans-serif' } }, tb: { type: 'text', params: { text: 'loud\nloud\nloud', size: 26, weight: 700, leading: 0.9, font: 'Arial, sans-serif', tracking: -0.05 } }, tc: { type: 'text', params: { text: '&', size: 92, weight: 700, font: 'Georgia, serif', y: 46 } },
        w: { type: 'stripes', params: { type: 'waves', period: 46, width: 0.5, turn: 90, bend: 0.5, length: 6, speed: 0 } },
        a: { type: 'mix' }, bg: { type: 'mix' }, b: { type: 'mix' }, c: { type: 'mix' }, pick: { type: 'switch' },
        p: { type: 'cloth', params: { size: 84, wind: 1.75, gusts: 0.6, breaks: 0.05 } }, o: { type: 'output' },
      },
      wires: [w('p', 'hangs', 'n', 'event'), w('n', 'out', 'pick', 'p:pick'),
        w('lime', 'out', 'a', 'a'), w('ink', 'out', 'a', 'b'), w('ta', 'out', 'a', 'by'), w('red', 'out', 'bg', 'a'), w('white', 'out', 'bg', 'b'), w('w', 'out', 'bg', 'by'), w('bg', 'out', 'b', 'a'), w('ink', 'out', 'b', 'b'), w('tb', 'out', 'b', 'by'), w('white', 'out', 'c', 'a'), w('blue', 'out', 'c', 'b'), w('tc', 'out', 'c', 'by'),
        w('a', 'out', 'pick', 'a'), w('b', 'out', 'pick', 'b'), w('c', 'out', 'pick', 'c'), w('pick', 'out', 'p', 'picture'), w('p', 'out', 'o', 'source')],
    },
  },
  hair: {
    title: 'Hair that swings, and the mouse combs it',
    ledger: { technique: 'hair strands', ground: 'ink', composition: 'centred', motion: 'sway', input: 'pointer' },
    // Every point of the sphere is a lock of hair (the recipe Hair). An LFO moves the points and the ball together, and the hair
    // swings after them. Switch on Play (M) and move over it: the mouse combs. Try the presets: fur, wool, under water.
    graph: {
      format: 2,
      nodes: {
        l: { type: 'lfo', params: { speed: 0.12 } }, m: { type: 'pointer' },
        d: { type: 'pattern', params: { pattern: 'sphere', count: 12000, width: 24, height: 42, depth: 42, y: 38, colour: [0.72, 0.36, 0.16] }, ports: ['x'] },
        b: { type: 'shape3d', params: { shape: 'sphere', width: 42, height: 42, depth: 42, y: 38, colour: [0.1, 0.05, 0.03] }, ports: ['x'] },
        h: { type: 'hair', params: { length: 300, stiff: 0.08, messy: 0.15, hairs: '8', points: '32', gravity: 1.1, wind: 0.15, shadowAt: 'every lock' } },
        // under the lens: how deep the hair is, as lines of equal depth, and the comb of the mouse in lime
        deep: { type: 'kernel', params: { code: DEPTH, k1: 0.5 } }, lens: { type: 'lens' }, o: { type: 'output' },
      },
      wires: [{ ...w('l', 'out', 'd', 'p:x'), range: [45, 55] }, { ...w('l', 'out', 'b', 'p:x'), range: [45, 55] }, w('d', 'out', 'h', 'points'), w('b', 'out', 'h', 'volume'), w('m', 'motion', 'h', 'push'),
        w('h', 'depth', 'deep', 'a'), w('m', 'motion', 'deep', 'b'), w('h', 'out', 'lens', 'picture'), w('deep', 'out', 'lens', 'under'), w('lens', 'out', 'o', 'source')],
      style: { colours: { ground: '#120d0a', text: '#f3e6da', accent: '#ff5c33' }, type: { title: { font: 'Anybody, system-ui, sans-serif', weight: 700, stretch: 'normal' } } },
    },
  },
  empty: {
    title: 'Empty',
    graph: { format: 2, ground: '#ece2eb', nodes: { n1: { type: 'output', x: 520, y: 120 } }, wires: [] },
  },
};

// Paint in the air, over the picture of your camera instead of on paper: the same graph as handpaint, and the paint
// lies over you where Living Paint says "painted". "over" is gouache on a mirror: the paint covers you, lit as it is.
// "into" is the other way round: the paper covers you, and every stroke opens a window onto you, in the colour of its paint.
function overCamera(how) {
  const g = JSON.parse(JSON.stringify(EXAMPLES.handpaint.graph)), at = (id, x, y, n) => (g.nodes[id] = { x, y, ...n });
  if (how === 'over') at('you', 1600, -160, { type: 'blend', name: 'the paint over you' });
  else {
    // (half a multiply and a little screen: you take the colour of the paint and stay light, also in a dark room)
    at('tint', 1600, -480, { type: 'blend', name: 'you, in the colour of the paint', params: { mode: 'multiply', amount: 0.55 } });
    at('lift', 1600, -320, { type: 'blend', name: 'and lighter', params: { mode: 'screen', amount: 0.4 } });
    at('you', 1600, -160, { type: 'blend', name: 'where it is painted, you' });
  }
  g.wires = g.wires.filter((x) => !(x.to[0] === 'b1' && x.to[1] === 'a'));
  if (how === 'over') g.wires.push(w('cam', 'out', 'you', 'a'), w('lp', 'out', 'you', 'b'));
  else g.wires.push(w('cam', 'out', 'tint', 'a'), w('lp', 'out', 'tint', 'b'), w('tint', 'out', 'lift', 'a'), w('lp', 'out', 'lift', 'b'), w('lp', 'out', 'you', 'a'), w('lift', 'out', 'you', 'b'));
  g.wires.push(w('lp', 'painted', 'you', 'mask'), w('you', 'out', 'b1', 'a'));
  return g;
}
EXAMPLES.selfpaint = {
  title: 'Hand Tracker: paint over yourself with your fingers',
  short: 'Paint over yourself', added: '2026-12-24',
  ledger: { technique: 'hand tracker paints over the camera', ground: 'photo', composition: 'full-bleed', motion: 'paint', input: 'camera' },
  // As "Paint in the air", but the paint lies on the picture of your camera: you see yourself, and paint over yourself.
  // "painted" of the Living Paint is the mask of the Blend, so the paint covers you where it is, and fades off you again.
  graph: overCamera('over'),
  tips: [
    { at: 'cam', text: 'Allow the camera and stretch out a finger: it paints on you. A fist lifts the brushes.' },
    { at: 'you', text: 'The Blend lays the paint over your camera, with "painted" of the Living Paint as its mask.' },
    { at: 'lp', text: 'Fade is how long a stroke stays on you before you come back.' },
  ],
};
EXAMPLES.paintwindow = {
  title: 'Hand Tracker: paint yourself onto the paper',
  short: 'Paint yourself in', added: '2026-12-24',
  ledger: { technique: 'hand tracker paints windows onto the camera', ground: 'paper', composition: 'full-bleed', motion: 'paint', input: 'camera' },
  // The other way round: the paper covers you, and every stroke opens it onto you, in the colour of its paint (half a
  // Blend "multiply", then a little "screen" so you stay light). When the paint fades the paper closes again.
  graph: overCamera('into'),
  tips: [
    { at: 'cam', text: 'Allow the camera and paint with a fingertip: where you paint, you appear.' },
    { at: 'tint', text: 'Amount is how much you take the colour of the paint: 0 shows you as you are.' },
    { at: 'lift', text: 'Screen makes you lighter, for a dark room.' },
    { at: 'area', text: 'The round button changes the palette, and so the colour you appear in.' },
  ],
};
// Which points of the Face Tracker ("key points") burn: the two irises always, the two lips as wide as the mouth is open.
const FIRE_SPOTS = `let j = @joint;
let eye = select(0.0, 1.0, abs(j - 468.0) < 0.5 || abs(j - 473.0) < 0.5);
let lip = select(0.0, 1.0, abs(j - 13.0) < 0.5 || abs(j - 14.0) < 0.5);
q.size = (eye * {eyes 14 0 60} + lip * {mouth 30 0 120} * k1) / U.cell;`;
EXAMPLES.firebreath = {
  title: 'Face Tracker: fire from your eyes, and from your mouth when you open it',
  short: 'Fire breath', added: '2026-12-28',
  ledger: { technique: 'face tracker lights a smoke over the camera', ground: 'photo', composition: 'full-bleed', motion: 'flicker', input: 'camera' },
  // The Face Tracker finds your irises and your lips. A Point Code keeps only those, and makes the lips as big as your
  // mouth is open ("mouth" of the Face Tracker on k1). Render Points draws them as soft spots, and the spots are the
  // source of a Smoke 2D that rises fast and fades quickly, so it burns rather than drifts. You are dimmed a little, and lit up as you breathe fire. A Ramp gives its heat the
  // house colours (violet at the tips, orange in the body, lime in the core), a Glow blooms it, and it is added onto you.
  // The first time, press Download in the panel of the Face Tracker: the model then stays in this browser.
  graph: {
    format: 2,
    nodes: {
      cam: { type: 'camerain', x: 40, y: 80 },
      face: { type: 'facetracker', x: 300, y: 80, params: { points: 'key points' } },
      spots: { type: 'pointcode', x: 560, y: 80, name: 'eyes and mouth', params: { code: FIRE_SPOTS } },
      dots: { type: 'renderpoints', x: 820, y: 80, params: { shape: 'gaussian' } },
      src: { type: 'convert', x: 1080, y: 80, params: { to: 'mono' } },
      fire: { type: 'smoke', x: 1340, y: 80, params: { amount: 10, fade: 1.2, rise: 600, curl: 380, blow: 3, stir: 0.3 } },
      hot: { type: 'math', x: 1600, y: 80, name: 'heat where there is smoke', params: { op: 'expression', expr: 'a * (0.35 + 0.65 * b)' } },
      tint: { type: 'rampgen', x: 1860, y: 80, params: { stops: '5', interpolation: 'smooth',
        low: [0, 0, 0], at0: 0, colour1: [0.35, 0.05, 0.12], at1: 0.12, colour2: HOUSE.orange, at2: 0.35, colour3: [1, 0.72, 0.25], at3: 0.6, high: HOUSE.lime, atHigh: 0.85 } },
      bloom: { type: 'glow', x: 2120, y: 80, params: { radius: 120, exposure: 0.45, threshold: 0.45, falloff: 1.3, outer: HOUSE.orange } },
      dusk: { type: 'hsv', x: 2120, y: 320, name: 'you, in the dark', params: { saturation: 0.75, value: 0.6 } },
      onyou: { type: 'blend', x: 2380, y: 80, name: 'the fire on you', params: { mode: 'add' } },
      o: { type: 'output', x: 2640, y: 80 },
    },
    wires: [w('cam', 'out', 'face', 'source'), w('face', 'points', 'spots', 'points'), { ...w('face', 'mouth', 'spots', 'p:k1'), range: [0, 1.4] },
      w('spots', 'out', 'dots', 'points'), w('dots', 'out', 'src', 'source'), w('src', 'out', 'fire', 'source'),
      w('fire', 'smoke', 'hot', 'a'), w('fire', 'heat', 'hot', 'b'), w('hot', 'out', 'tint', 'source'), w('tint', 'out', 'bloom', 'source'),
      w('cam', 'out', 'dusk', 'source'), { ...w('face', 'mouth', 'dusk', 'p:value'), range: [0.55, 0.9] }, w('dusk', 'out', 'onyou', 'a'), w('bloom', 'out', 'onyou', 'b'), w('onyou', 'out', 'o', 'source')],
  },
  tips: [
    { at: 'face', text: 'Allow the camera and press Download here once. Your eyes start to burn; open your mouth and breathe fire.' },
    { at: 'spots', text: '"eyes" and "mouth" are how big the fire is at its source. The mouth goes by how far it is open (k1).' },
    { at: 'fire', text: 'Fade is how long a flame lasts; rise is how fast it goes up. Longer fade gives smoke instead of fire.' },
    { at: 'tint', text: 'Drag the stops to recolour the fire: the left end is where it is thin and cool, the right end its core.' },
  ],
};

// Where the sparks of "fireworks" are born: the irises always, the lips only while the mouth is open (k1). The other key
// points get no size, and a Points Begin (version 2) is born only from points with a size.
const SPARK_SPOTS = `let j = @joint;
let eye = select(0.0, 1.0, abs(j - 468.0) < 0.5 || abs(j - 473.0) < 0.5);
let lip = select(0.0, 1.0, abs(j - 13.0) < 0.5 || abs(j - 14.0) < 0.5);
q.size = (eye + lip * step(0.15, k1)) * 4.0 / U.cell;
q.col = vec4f(1.0); // (full heat: the colour a spark is born with, read by its look)`;
// The fingertips give their sparks a lower heat: five bursts side by side ran together into one white blot, where the two
// of the eyes stay apart. The look reads it from the colour a spark carries from its birth.
const HAND_HEAT = `q.col = vec4f(vec3f({hand 0.45 0 1}), 1.0);`;
// How a spark looks over its life: born white hot, it cools into its own colour (mostly gold, some lime, orange or
// lilac), crackles as it dies (it flickers on and off, by a chance per step) and fades out. "u" is 0 at birth, 1 at death.
// A spark lights up over its first moments ("ignite", in seconds): the thousands of a burst are born on the same spot, and
// all at full heat they burnt the eyes out to one white blot; so they are bright once they have flown apart.
const SPARK_LOOK = `let u = clamp(q.age / max(q.life, 0.001), 0.0, 1.0);
let there = select(0.0, 1.0, q.size > 0.0 && q.life > 0.0); // (a row that waits for its birth stays empty)
let pick = rnd(i, u32(q.b), 7u);
var tint = vec3f(1.0, 0.7, 0.26);
if (pick > 0.5) { tint = vec3f(0.867, 1.0, 0.459); }
if (pick > 0.75) { tint = vec3f(1.0, 0.36, 0.2); }
if (pick > 0.92) { tint = vec3f(0.74, 0.57, 0.82); }
let c = mix(vec3f(1.0, 0.97, 0.9), tint, smoothstep(0.0, {cool 0.15 0 1}, u));
let blink = step(0.45, rnd(i, u32(t * 30.0), 9u)) * 1.6;
let tw = mix(1.0, blink, smoothstep(0.4, 0.75, u) * {crackle 0.8 0 1});
let fade = 1.0 - smoothstep(0.3, 1.0, u);
let lit = smoothstep(0.0, {ignite 0.15 0 0.5}, q.age);
let heat = q.col.r; // (1 from the face, lower from the fingertips: HAND_HEAT)
q.col = vec4f(c * fade * lit * heat * tw * {bright 0.9 0 6}, fade) * there;
q.size = {size 3 0 20} * (1.0 - 0.5 * u) / U.cell * there;`;
EXAMPLES.fireworks = {
  title: 'Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips',
  short: 'Fireworks', added: '2026-12-30',
  ledger: { technique: 'trackers are the source of sparks and bursts over the camera', ground: 'photo', composition: 'full-bleed', motion: 'sparks and bursts', input: 'camera' },
  // Two blocks of points share one source: the irises, the open mouth (Face Tracker) and the stretched fingertips (Hand
  // Tracker). The first block is a steady stream of sparks that fall and slow down; the second is a burst: its mask is
  // shut until an Event opens it for a tenth of a second, and then thousands of sparks leave at once, fast, all around.
  // The Event fires when you open your mouth, when you open your hand, and every few seconds by itself (the Modulate:
  // set its "to" to 0 for none). One Point Code gives both their look over their life, Render Points draws them as
  // streaks, a Glow blooms them and they are added onto you, dimmed, with a flash on every burst.
  graph: {
    format: 2,
    nodes: {
      cam: { type: 'camerain', x: 40, y: 80 },
      face: { type: 'facetracker', x: 300, y: 80, params: { points: 'key points' } },
      hand: { type: 'handtracker', x: 300, y: 400, params: { points: 'fingertips', bent: 'lifts', size: 4 } },
      spots: { type: 'pointcode', title: 'Spark sources on a face', x: 560, y: 80, name: 'eyes and open mouth', params: { code: SPARK_SPOTS } },
      handheat: { type: 'pointcode', title: 'Fingertip sparks less hot', x: 560, y: 400, name: 'fingertips, a little dimmer', params: { code: HAND_HEAT } },
      src: { type: 'pointmerge', x: 820, y: 200, name: 'where sparks are born' },
      auto: { type: 'modulate', x: 560, y: 600, name: 'a burst every few seconds', params: { source: 'time', shape: 'loop', every: 3.5, from: 0, to: 1 } },
      go: { type: 'event', x: 820, y: 600, name: 'mouth open, hand open, or the clock', params: { mode: 'any' } },
      pulse: { type: 'envelope', x: 1080, y: 600, name: 'the burst', params: { attack: 0, hold: 0.08, release: 0.04, curve: 'linear' } },
      sb: { type: 'pointsbegin', version: 2, x: 1080, y: 80, block: 'se', name: 'the stream', params: { count: 4000, points: '4096', birth: 'rate', rate: 1800, life: 1.4, variation: 0.6, speed: 420, cone: 360 } },
      sf: { type: 'pointforce', x: 1340, y: 80, name: 'gravity and crackle', params: { fieldat: 'each', unit: '%', y: 30, noise: 'turbulent', push: 60, nscale: 6, nspeed: 1.5 } },
      se: { type: 'pointsend', x: 1600, y: 80, params: { drag: 1.4, fade: 0 } },
      bb: { type: 'pointsbegin', version: 2, x: 1080, y: 340, block: 'be', name: 'the burst', params: { count: 2000, points: '4096', birth: 'rate', rate: 12000, life: 1.8, variation: 0.45, speed: 1100, cone: 360, seed: 7 } },
      bf: { type: 'pointforce', x: 1340, y: 340, name: 'gravity', params: { fieldat: 'each', unit: '%', y: 22 } },
      be: { type: 'pointsend', x: 1600, y: 340, params: { drag: 2.2, fade: 0 } },
      all: { type: 'pointmerge', x: 1860, y: 200, name: 'stream and burst' },
      look: { type: 'pointcode', title: 'Firework spark look', x: 2120, y: 200, name: 'white hot, then gold, then out', params: { code: SPARK_LOOK } },
      dots: { type: 'renderpoints', version: 2, x: 2380, y: 200, params: { shape: 'glow', blend: 'add', streaks: 'on', stretch: 0.07 } },
      bloom: { type: 'glow', x: 2640, y: 200, params: { fieldat: 'each', radius: 90, exposure: 0.5, threshold: 0.7, falloff: 1.2, outer: HOUSE.orange } },
      dusk: { type: 'hsv', x: 2640, y: 460, name: 'you, at night', params: { fieldat: 'each', saturation: 0.7, value: 0.42 } },
      onyou: { type: 'blend', x: 2900, y: 200, name: 'the sparks on you', params: { mode: 'add' } },
      o: { type: 'output', x: 3160, y: 200 },
    },
    wires: [w('cam', 'out', 'face', 'source'), w('cam', 'out', 'hand', 'source'), w('face', 'points', 'spots', 'points'), { ...w('face', 'mouth', 'spots', 'p:k1'), range: [0, 1.4] },
      w('spots', 'out', 'src', 'points'), w('hand', 'points', 'handheat', 'points'), w('handheat', 'out', 'src', 'more'),
      { ...w('face', 'mouth', 'go', 'a'), range: [0, 1.4] }, w('hand', 'open', 'go', 'b'), w('auto', 'out', 'go', 'c'), w('go', 'age', 'pulse', 'age'),
      w('src', 'out', 'sb', 'source'), w('sb', 'out', 'sf', 'points'), w('sf', 'out', 'se', 'points'),
      w('src', 'out', 'bb', 'source'), w('pulse', 'out', 'bb', 'mask'), w('bb', 'out', 'bf', 'points'), w('bf', 'out', 'be', 'points'),
      w('se', 'out', 'all', 'points'), w('be', 'out', 'all', 'more'), w('all', 'out', 'look', 'points'), w('look', 'out', 'dots', 'points'),
      w('dots', 'out', 'bloom', 'source'), w('cam', 'out', 'dusk', 'source'), { ...w('pulse', 'out', 'dusk', 'p:value'), range: [0.42, 0.75] },
      w('dusk', 'out', 'onyou', 'a'), w('bloom', 'out', 'onyou', 'b'), w('onyou', 'out', 'o', 'source')],
  },
  tips: [
    { at: 'face', text: 'Allow the camera and press Download here and on the Hand Tracker once. Sparks fly from your eyes; open your mouth for more.' },
    { at: 'go', text: 'A burst: when you open your mouth, when you open your hand, and every few seconds by itself.' },
    { at: 'auto', text: 'Every is the seconds between the bursts that come by themselves; set To to 0 for none.' },
    { at: 'bb', text: 'Speed is how far a burst flies before the drag of the Points End stops it; rate times the hold of the Envelope is how many sparks.' },
    { at: 'handheat', text: 'Hand is how bright the sparks of your fingertips are next to those of your eyes: five bursts close together add up.' },
    { at: 'look', text: 'Cool is how soon a spark loses its white heat, crackle how much it flickers as it dies, ignite how long it takes to light up once born.' },
  ],
};

const LAYOUT = { weight: 900, leading: 0.86, colour: [0.086, 0.086, 0.1] }; // (the three Texts of "layouts")
EXAMPLES.layouts = {
  title: 'Point Switch: a headline that sets itself anew on every tap',
  short: 'Next layout', added: '2026-12-24',
  ledger: { technique: 'three layouts of one text, switched by a tap', ground: 'paper', composition: 'headline', motion: 'fly', input: 'tap' },
  // Three Texts with the same words in three layouts. A tap counts on, the Point Switch takes the next layout, and the
  // Point Delay lets every letter fly there on a spring of its own, one after another. Without code.
  graph: {
    format: 2, detail: 'fine',
    nodes: {
      t1: { type: 'text', x: 40, y: 40, name: 'stacked left', params: { text: 'TYPE\nIN\nMOTION', ...LAYOUT, align: 'left', fit: 'box', width: 84, height: 80, x: 7, y: 50 } },
      t2: { type: 'text', x: 40, y: 300, name: 'one line', params: { text: 'TYPE IN MOTION', ...LAYOUT, align: 'center', fit: 'width', width: 90, x: 50, y: 50 } },
      t3: { type: 'text', x: 40, y: 560, name: 'stacked in the middle', params: { text: 'TYPE\nIN\nMOTION', ...LAYOUT, align: 'center', fit: 'box', width: 60, height: 70, x: 50, y: 50 } },
      p: { type: 'pointer', x: 40, y: 820 },
      n: { type: 'counter', x: 300, y: 820, name: 'taps', params: { end: 'free' } },
      sw: { type: 'pointswitch', x: 300, y: 300 },
      d: { type: 'pointdelay', x: 560, y: 300, params: { step: 70, follow: 'spring', time: 0.45, bounce: 0.55 } },
      ty: { type: 'rendertype', x: 820, y: 300 },
      gr: { type: 'colour', x: 820, y: 40, params: { colour: [0.937, 0.925, 0.894] } },
      bl: { type: 'blend', x: 1080, y: 300, params: { mode: 'over' } },
      o: { type: 'output', x: 1340, y: 300 },
    },
    wires: [w('t1', 'points', 'sw', 'a'), w('t2', 'points', 'sw', 'b'), w('t3', 'points', 'sw', 'c'), w('p', 'click', 'n', 'event'), w('n', 'out', 'sw', 'p:pick'),
      w('sw', 'out', 'd', 'points'), w('d', 'out', 'ty', 'points'), w('gr', 'out', 'bl', 'a'), w('ty', 'out', 'bl', 'b'), w('bl', 'out', 'o', 'source')],
  },
  tips: [
    { at: 'sw', text: 'Tap in Play: the Counter counts on and the Point Switch takes the next Text. Past the last one it starts again.' },
    { at: 'd', text: 'Step is how many milliseconds each next letter leaves later; Bounce is how far it shoots past.' },
    { at: 't3', text: 'Change a layout here: the same words, another size, place or alignment. A fourth Text goes into "d".' },
  ],
};

// What needs other examples (any group): run once all are in.
export function after(EXAMPLES) {
EXAMPLES.planes.comps = [{ id: 't1', name: 'Tile', graph: {
  format: 2,
  nodes: {
    in: { type: 'subin', x: 40, y: 60, ports: [], knobs: [{ name: 'seed', v: 0, min: 0, max: 99, step: 1 }, { name: 'scale', v: 60, min: 8, max: 300 }, { name: 'turn', v: 0, min: -180, max: 180 }], refs: [{ name: 'pattern', node: 'pa', param: 'type' }, { name: 'ink', node: 'a', param: 'colour' }, { name: 'ground', node: 'b', param: 'colour' }] },
    pa: { type: 'stripes', x: 340, y: 60, params: { type: 'truchet' } },
    b: { type: 'colour', x: 340, y: 300, params: { colour: [0.05, 0.055, 0.08] } }, a: { type: 'colour', x: 340, y: 460, params: { colour: [0.87, 1, 0.46] } },
    m: { type: 'mix', x: 640, y: 160 }, o: { type: 'output', x: 940, y: 160 },
  },
  wires: [w('in', 'seed', 'pa', 'p:seed'), w('in', 'scale', 'pa', 'p:period'), w('in', 'turn', 'pa', 'p:turn'), w('b', 'out', 'm', 'a'), w('a', 'out', 'm', 'b'), w('pa', 'out', 'm', 'by'), w('m', 'out', 'o', 'source')],
} }];
{
  const hex = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4));
  const INK = hex('#08090B'), PALE = hex('#ECE2EB'), LILA = hex('#BD91D2'), BLUE = hex('#8DAEE1'), LIME = hex('#DDFF75'), SAGE = hex('#A7CABB'), PAPER = hex('#D9D5D3');
  const tile = { format: 2, nodes: {
    in: { type: 'subin', x: 40, y: 60, ports: [], knobs: [{ name: 'seed', v: 0, min: 0, max: 99, step: 1 }, { name: 'line', v: 0.06, min: 0, max: 1 }, { name: 'period', v: 20, min: 6, max: 120 }, { name: 'turn', v: 0, min: -180, max: 180 }, { name: 'show', v: 1, min: 0, max: 1 }], refs: [{ name: 'lines', node: 'li', param: 'type' }, { name: 'light', node: 'ra', param: 'low' }, { name: 'deep', node: 'ra', param: 'high' }, { name: 'ink', node: 'ik', param: 'colour' }] },
    no: { type: 'noise', version: 2, x: 340, y: 60, params: { basis: 'simplex', scale: 520, detail: 0.1, speed: 0.06, contrast: 1.5 } },
    ra: { type: 'rampgen', x: 640, y: 60, params: { interpolation: 'smooth', low: PALE, high: LILA } },
    li: { type: 'stripes', x: 340, y: 300, params: { type: 'waves', bend: 1.4, length: 14, edge: 1, speed: 0.05 } },
    ik: { type: 'colour', x: 340, y: 500, params: { colour: INK } }, sh: { type: 'math', x: 640, y: 300, params: { op: 'multiply' } },
    m: { type: 'mix', x: 940, y: 160 }, o: { type: 'output', x: 1240, y: 160 },
  }, wires: [w('in', 'seed', 'no', 'p:seed'), w('no', 'out', 'ra', 'source'), w('in', 'line', 'li', 'p:width'), w('in', 'period', 'li', 'p:period'), w('in', 'turn', 'li', 'p:turn'), w('in', 'seed', 'li', 'p:seed'), w('li', 'out', 'sh', 'a'), w('in', 'show', 'sh', 'b'), w('ra', 'out', 'm', 'a'), w('ik', 'out', 'm', 'b'), w('sh', 'out', 'm', 'by'), w('m', 'out', 'o', 'source')] };
  const col = (a, b) => `    column\n      plane ${a}\n      plane ${b}\n`;
  const main = { format: 2, duration: 30, nodes: {
    la: { type: 'layout', title: 'Space', x: 40, y: 60, params: { rows: 'row\n  words 640px\n  row 1\n' + col(2, 1) + col(1, 1.6) + col(1.4, 1) + col(1, 2.4) + col(1.8, 1), gap: 0.9, pad: 5, speed: 0.07, push: 2.6, reach: 30, uneven: 0.3, swell: 0.22, pace: 0.05 } },
    po: { type: 'pointer', x: -260, y: 60, params: {} },
    pl: { type: 'comp', x: 40, y: 640, params: { comp: 'Plane', in: 'plane' }, vary: {
      v_seed: { how: 'random', from: 0, to: 99, seed: 1 }, v_turn: { how: 'random', list: [0, 90, 0, 45], seed: 4 }, v_lines: { how: 'random', list: ['waves', 'stripes'], seed: 2 },
      v_light: { how: 'random', list: [PALE, LIME, PALE, BLUE, SAGE], seed: 3 }, v_deep: { how: 'random', list: [LILA, BLUE, SAGE, LILA, INK], seed: 7 },
      v_line: { how: 'size', from: 0.05, to: 0.2 }, v_period: { how: 'size', from: 11, to: 34 }, v_show: { how: 'age', list: [0, 0.9, 0.9, 0.9, 0] } } },
    cl: { type: 'noise', version: 2, x: 40, y: 900, params: { basis: 'simplex', scale: 620, detail: 0.15, speed: 0.05, contrast: 1.3 } },
    gr: { type: 'rampgen', x: 340, y: 900, params: { interpolation: 'smooth', low: PAPER, high: PALE } },
    wa: { type: 'rampgen', x: 340, y: 1100, params: { stops: '3', interpolation: 'smooth', low: LILA, at1: 0.5, colour1: BLUE, high: LIME } },
    ba: { type: 'mix', x: 640, y: 900 },
    fl: { type: 'stripes', x: 340, y: 60, params: { type: 'stripes', period: 12, turn: 90, edge: 1 } },
    ik: { type: 'colour', x: 340, y: 300, params: { colour: INK } }, li: { type: 'mix', x: 940, y: 700 }, bl: { type: 'blend', x: 1240, y: 500 },
    te: { type: 'text', x: 940, y: 60, params: { text: 'Live visuals\nin your browser.', in: 'words', x: 3, y: 50, align: 'left', fit: 'width', width: 88, font: 'Arial, sans-serif', weight: 700, leading: 0.95, tracking: -0.055, colour: INK, letters: 'never' } },
    br: { type: 'text', x: 940, y: 300, params: { text: 'bbops.live', x: 2.8, y: 7, align: 'left', size: 2.6, font: 'Arial, sans-serif', weight: 700, tracking: -0.03, colour: INK, letters: 'never' } },
    b2: { type: 'mix', x: 1540, y: 400 }, b3: { type: 'mix', x: 1840, y: 300 }, ou: { type: 'output', x: 2140, y: 300 },
  }, wires: [{ ...w('po', 'x', 'la', 'p:pushx'), range: [0, 100] }, { ...w('po', 'y', 'la', 'p:pushy'), range: [0, 100] }, w('cl', 'out', 'gr', 'source'), w('cl', 'out', 'wa', 'source'), w('gr', 'out', 'ba', 'a'), w('wa', 'out', 'ba', 'b'), { ...w('la', 'field', 'ba', 'by'), range: [0.05, 0.85] },
    { ...w('la', 'field', 'fl', 'p:width'), range: [0.07, 0.17] }, w('ba', 'out', 'li', 'a'), w('ik', 'out', 'li', 'b'), w('fl', 'out', 'li', 'by'), w('li', 'out', 'bl', 'a'), w('pl', 'out', 'bl', 'b'), w('bl', 'out', 'b2', 'a'), w('ik', 'out', 'b2', 'b'), w('te', 'out', 'b2', 'by'), w('b2', 'out', 'b3', 'a'), w('ik', 'out', 'b3', 'b'), w('br', 'out', 'b3', 'by'), w('b3', 'out', 'ou', 'source')] };
  EXAMPLES.space.graph = main; EXAMPLES.space.comps = [{ id: 'p1', name: 'Plane', graph: tile }];
}
{
  const hex = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4));
  const INK = hex('#08090B'), PALE = hex('#ECE2EB'), LILA = hex('#BD91D2'), BLUE = hex('#8DAEE1'), LIME = hex('#DDFF75'), SAGE = hex('#A7CABB'), RED = hex('#FF5C33');
  const T = { font: 'Arial, sans-serif', weight: 700, tracking: -0.04, leading: 0.95, colour: INK };
  const card = { format: 2, nodes: {
    in: { type: 'subin', x: 0, y: 0, ports: [], knobs: [{ name: 'size', v: 50, min: 0, max: 100 }, { name: 'turn', v: 0, min: -180, max: 180 }], refs: [{ name: 'paper', node: 'bg', param: 'colour' }, { name: 'accent', node: 'ac', param: 'colour' }, { name: 'title', node: 'ti', param: 'text' }, { name: 'nr', node: 'nr', param: 'text' }, { name: 'form', node: 'sh', param: 'shape' }] },
    la: { type: 'layout', x: 0, y: 200, params: { rows: 'column\n  head 0.5\n  art 2\n  title 1.1', gap: 3, pad: 8, tall: '' } },
    bg: { type: 'colour', x: 0, y: 400, params: { colour: PALE } }, ac: { type: 'colour', x: 0, y: 550, params: { colour: RED } }, ik: { type: 'colour', x: 0, y: 700, params: { colour: INK } },
    sh: { type: 'shape', x: 300, y: 200, params: { shape: 'circle', in: 'art', width: 80, height: 80 } },
    ti: { type: 'text', x: 300, y: 400, params: { ...T, text: 'Field notes', in: 'title', fit: 'box', width: 100, height: 100, align: 'left', x: 0, y: 50 } },
    nr: { type: 'text', x: 300, y: 600, params: { ...T, text: '01', in: 'head', fit: 'box', width: 100, height: 90, align: 'left', x: 0, y: 50 } },
    m1: { type: 'mix', x: 600, y: 200 }, m2: { type: 'mix', x: 900, y: 200 }, m3: { type: 'mix', x: 1200, y: 200 }, o: { type: 'output', x: 1500, y: 200 },
  }, wires: [w('in', 'size', 'sh', 'p:width'), w('in', 'size', 'sh', 'p:height'), w('in', 'turn', 'sh', 'p:turn'), w('bg', 'out', 'm1', 'a'), w('ac', 'out', 'm1', 'b'), w('sh', 'out', 'm1', 'by'), w('m1', 'out', 'm2', 'a'), w('ik', 'out', 'm2', 'b'), w('ti', 'out', 'm2', 'by'), w('m2', 'out', 'm3', 'a'), w('ik', 'out', 'm3', 'b'), w('nr', 'out', 'm3', 'by'), w('m3', 'out', 'o', 'source')] };
  const main = { format: 2, duration: 20, nodes: {
    la: { type: 'layout', x: 0, y: 0, params: { rows: 'grid 4\n' + '  card\n'.repeat(12).trimEnd(), gap: 1.4, pad: 1.4, speed: 0.15, push: 1.6, pushx: 40, pushy: 45, reach: 35, uneven: 0.25 } },
    c: { type: 'comp', x: 0, y: 300, params: { comp: 'Card', in: 'card' }, vary: {
      v_paper: { how: 'random', list: [PALE, LIME, BLUE, SAGE, LILA], seed: 1 }, v_accent: { how: 'random', list: [RED, INK, hex('#3B5BFF'), hex('#FFFFFF')], seed: 2 },
      v_title: { how: 'order', list: ['Field notes', 'Slow light', 'Open studio', 'Soft machine', 'Night shift', 'Loose ends', 'Paper trail'] }, v_nr: { how: 'order', list: Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, '0')) },
      v_form: { how: 'random', list: ['circle', 'box'], seed: 4 }, v_size: { how: 'size', from: 35, to: 100 }, v_turn: { how: 'random', list: [0, 45, 20], seed: 6 } } },
    o: { type: 'output', x: 300, y: 300 } }, wires: [w('c', 'out', 'o', 'source')] };
  EXAMPLES.cards.graph = main; EXAMPLES.cards.comps = [{ id: 'p1', name: 'Card', graph: card }];
}
{
  const hex = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4));
  const LIST = [['gold', 'Gold ring'], ['ember', 'Ember sky'], ['hair', 'Hair day'], ['marble', 'Marble'], ['caustics', 'Three glasses'], ['liquid', 'Loud water'], ['onelight', 'One light'], ['stonerelief', 'Soft stone'], ['watersky', 'Still pool'], ['sandgold', 'Gold sand']];
  const T = { font: 'Arial, sans-serif', weight: 700, tracking: -0.045, leading: 0.92 };
  const poster = { format: 2, nodes: {
    in: { type: 'subin', x: 0, y: 0, ports: [], knobs: [], refs: [{ name: 'photo', node: 'ph', param: 'src' }, { name: 'title', node: 'ti', param: 'text' }, { name: 'paper', node: 'bg', param: 'colour' }] },
    la: { type: 'layout', x: 0, y: 160, params: { rows: 'column\n  photo 3.4\n  title 1', gap: 0, pad: 0 } },
    ph: { type: 'image', x: 0, y: 420, params: { src: 'photos/gold.webp', in: 'photo' } },
    bg: { type: 'colour', x: 0, y: 640, params: { colour: hex('#ECE2EB') } }, ik: { type: 'colour', x: 0, y: 780, params: { colour: hex('#08090B') } },
    ti: { type: 'text', x: 300, y: 640, params: { ...T, text: 'Gold ring', in: 'title', fit: 'box', width: 88, height: 74, align: 'left', x: 6, y: 50 } },
    m1: { type: 'blend', x: 600, y: 420 }, m2: { type: 'mix', x: 900, y: 420 }, o: { type: 'output', x: 1200, y: 420 },
  }, wires: [w('bg', 'out', 'm1', 'a'), w('ph', 'out', 'm1', 'b'), w('m1', 'out', 'm2', 'a'), w('ik', 'out', 'm2', 'b'), w('ti', 'out', 'm2', 'by'), w('m2', 'out', 'o', 'source')] };
  const main = { format: 2, duration: 20, nodes: {
    po: { type: 'pointer', x: -260, y: 0, params: {} },
    la: { type: 'layout', x: 0, y: 0, params: { rows: 'row\n' + ['1', '1.4', '1', '1.2', '1.6'].map((n) => `  column ${n}\n    poster ${n === '1.4' ? 1.5 : 1}\n    poster ${n === '1' ? 1.4 : 1}`).join('\n'), gap: 1, pad: 1, speed: 0.12, push: 1.8, reach: 34, uneven: 0.2 } },
    c: { type: 'comp', x: 0, y: 320, params: { comp: 'Poster', in: 'poster' }, vary: {
      v_photo: { how: 'order', list: LIST.map(([f]) => `photos/${f}.webp`) }, v_title: { how: 'order', list: LIST.map(([, t]) => t) },
      v_paper: { how: 'random', list: ['#ECE2EB', '#DDFF75', '#8DAEE1', '#A7CABB', '#BD91D2'].map(hex), seed: 3 } } },
    o: { type: 'output', x: 300, y: 320 } },
  wires: [{ ...w('po', 'x', 'la', 'p:pushx'), range: [0, 100] }, { ...w('po', 'y', 'la', 'p:pushy'), range: [0, 100] }, w('c', 'out', 'o', 'source')] };
  EXAMPLES.posters.graph = main; EXAMPLES.posters.comps = [{ id: 'p1', name: 'Poster', graph: poster }];
}
}
