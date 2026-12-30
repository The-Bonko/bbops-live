// bbops live — Hatch: a picture drawn with lines of ink, as with a pen. The darker a place, the more layers of lines lie
// over it, each at its own angle and each a little thicker where it is darker still: one layer for the light greys, the
// next crosses it for the darker ones. The lines may wobble as a hand does, and the paper has a grain.
// (After the pencil and ink shaders of Leon Denise: the idea of layers that come in by darkness, not the code.)
import { LUMA } from '../core/colour.js';

const W = LUMA;
// the angle of each layer, in degrees, before "turn": every next layer crosses the one before
const ANGLES = ['45.0', '-45.0', '0.0', '90.0'];

const layer = (c, k) => `  let ang${k}: f32 = (${ANGLES[k]} + ${c.u('turn')}) * 0.01745329;
  let r${k}: vec2f = vec2f(m.x * cos(ang${k}) + m.y * sin(ang${k}), m.y * cos(ang${k}) - m.x * sin(ang${k}));
  let bend${k}: f32 = (0.3 * sin(r${k}.x / sp * 0.37 + ${k}.0 * 2.1) + 0.2 * sin(r${k}.x / sp * 0.91 + ${k}.0 * 5.3)) * ${c.u('wobble')};
  let line${k}: f32 = abs(fract(r${k}.y / sp + bend${k}) - 0.5) * sp;
  let thick${k}: f32 = clamp(dark * n - ${k}.0, 0.0, 1.0) * sp * 0.25 * ${c.u('weight')};
  let cov${k}: f32 = clamp((thick${k} - line${k}) / edge + 0.5, 0.0, 1.0) * step(0.001, thick${k});
  cover = max(cover, cov${k});
`;

export const hatch = {
  group: 'Filter', title: 'Hatch', also: ['Cross hatch', 'Crosshatch', 'Pen', 'Ink drawing', 'Engraving', 'Pencil', 'Sketch', 'Etching', 'Drawing'],
  topics: ['Stylize>halftone'],
  after: ['blend', 'levels', 'blur', 'transform'],
  icon: '<path d="M3 9l6-6M3 15l12-12M3 21l18-18M9 21l12-12M15 21l6-6M3 3l18 18"/>',
  uses: ['a photo or a 3D render drawn as an ink drawing on paper', 'a poster whose shadows are crossed lines that wobble like a hand'],
  help: 'Draws a picture with lines of ink, as with a pen: the darker a place, the more layers of lines cross over it ("layers", up to four, each at its own angle), and the thicker they are. ' +
    '"wobble" bends the lines as a hand does, "grain" gives the paper a tooth. "colour" on "source" draws the lines in the colours of the picture.',
  in: [{ name: 'source', type: 'color', help: 'the picture to draw' }],
  types: { out: 'color' },
  params: {
    spacing: { v: 8, min: 2, max: 80, soft: [3, 24], px: true, help: 'the distance between two lines, in pixels' },
    layers: { v: 3, min: 1, max: 4, step: 1, help: 'how many layers of lines may cross: 1 is lines in one direction only, 4 crosses them four ways' },
    weight: { v: 1, min: 0, max: 2, help: 'how thick the lines are where it is darkest: 1 fills half the room between two lines, 2 all of it' },
    turn: { v: 0, min: -90, max: 90, help: 'turns all layers, in degrees' },
    gain: { v: 1, min: 0, max: 3, help: 'how dark it takes the picture: above 1 more lines come in' },
    wobble: { tab: 'Look', v: 0.3, min: 0, max: 1, help: 'how much the lines bend, as drawn by hand' },
    soft: { tab: 'Look', v: 0.2, min: 0, max: 1, help: 'how soft the edge of a line is' },
    grain: { tab: 'Look', v: 0.25, min: 0, max: 1, help: 'the tooth of the paper: the ink takes less where the paper is high' },
    colour: { tab: 'Look', v: 'ink', choice: ['ink', 'source'], help: '"ink": the lines in the colour of "ink". "source": the lines take the colour of the picture' },
    ink: { show: { colour: ['ink'] }, tab: 'Look', v: [0.06, 0.07, 0.12], help: 'the colour of the ink' },
    paper: { tab: 'Look', v: [0.95, 0.93, 0.88], help: 'the colour of the paper' },
  },
  out: {
    out: (c) => `  let sp: f32 = max(${c.u('spacing')}, 1.5);
  let edge: f32 = 1.0 + ${c.u('soft')} * sp * 0.3;
  let m: vec2f = p - U.grid * 0.5;
  let s: vec4f = ${c.in('source')};
  let col: vec3f = s.rgb / max(s.a, 0.0001);
  let dark: f32 = clamp((1.0 - dot(col, ${W})) * ${c.u('gain')}, 0.0, 1.0) * s.a;
  let n: f32 = max(floor(${c.u('layers')} + 0.5), 1.0);
  var cover: f32 = 0.0;
${[0, 1, 2, 3].map((k) => `  if (n > ${k}.5) {\n${layer(c, k).replace(/^/gm, '  ')}  }\n`).join('')}  let tooth: f32 = rnd(u32(max(p.x, 0.0)), u32(max(p.y, 0.0)), 3u);
  cover = cover * (1.0 - ${c.u('grain')} * tooth * 0.6);
  let ink: vec3f = ${c.choice('colour') === 'source' ? 'col * 0.85' : c.u('ink')};
  return vec4f(mix(${c.u('paper')}, ink, cover), 1.0);`,
  },
};
