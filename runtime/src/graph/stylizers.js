// bbops live — Stylizers: ASCII, Halftone and Dither. A picture goes in, the same picture comes out the way a printer, a
// terminal or an old screen would have shown it. Each one is a function of the place, so it composes like any Filter.
// (After the bbops suite of Houdini COPs: the idea and the settings, not the code.)
//
// The letters of ASCII are a small font of five by six dots that lives in the kernel (a ramp from empty to dense), so there is
// no atlas to carry along and it looks the same on both backends. For letters in the font of a project use a Text with
// Render Type and Point Style: those are real, sharp text.
import { LUMA } from '../core/colour.js';

const W = LUMA;

// A glyph is six rows of five dots, the top row first. In the number the top row sits highest: dot (row, column) is the bit
// 5 * (5 - row) + (4 - column).
const pack = (rows) => rows.reduce((n, r, k) => n + parseInt(r, 2) * 32 ** (5 - k), 0);
const CLASSIC = [
  ['00000', '00000', '00000', '00000', '00000', '00000'], // ' '
  ['00000', '00000', '00000', '00000', '00100', '00000'], // .
  ['00000', '00100', '00000', '00000', '00100', '00000'], // :
  ['00000', '00000', '00000', '01110', '00000', '00000'], // -
  ['00000', '00000', '01110', '00000', '01110', '00000'], // =
  ['00000', '00100', '00100', '11111', '00100', '00100'], // +
  ['00000', '10101', '01110', '11111', '01110', '10101'], // *
  ['01010', '11111', '01010', '01010', '11111', '01010'], // #
  ['11001', '11010', '00010', '00100', '01011', '10011'], // %
  ['01110', '10001', '10111', '10111', '10000', '01110'], // @
];
const BLOCKS = [
  ['00000', '00000', '00000', '00000', '00000', '00000'],
  ['10001', '00000', '00100', '00000', '10001', '00000'],
  ['10101', '01010', '10101', '01010', '10101', '01010'],
  ['11011', '01111', '11110', '11011', '01111', '11110'],
  ['11111', '11111', '11111', '11111', '11111', '11111'],
];
export const SETS = { classic: CLASSIC.length, blocks: BLOCKS.length, dots: 8 };
const chain = (name, set) => `fn ${name}(i: i32) -> u32 {\n${set.map((g, k) => `  if (i == ${k}) { return ${pack(g)}u; }`).join('\n')}\n  return 0u;\n}\n`;

export const STYLIZER_LIBS = {
  // The coverage of glyph i of a set at f, the place in its cell from 0 to 1 (y down).
  asciiglyph: /* wgsl */ `
${chain('asciiClassic', CLASSIC)}${chain('asciiBlocks', BLOCKS)}
fn asciiGlyph(kind: i32, i: i32, f: vec2f) -> f32 {
  if (kind == 2) {
    // Dots: a round one that grows with i.
    let r: f32 = 0.5 * f32(i) / 7.0;
    return clamp((r - length((f - 0.5) * vec2f(1.0, 1.1667))) * 8.0 + 0.5, 0.0, 1.0) * select(0.0, 1.0, i > 0);
  }
  var cols: f32 = 6.0;
  var rows: f32 = 7.0;
  if (kind == 1) { cols = 5.0; rows = 6.0; }
  let cx: i32 = i32(floor(f.x * cols));
  let cy: i32 = i32(floor(f.y * rows));
  if (cx > 4 || cy > 5 || cx < 0 || cy < 0) { return 0.0; }
  var bits: u32 = asciiClassic(i);
  if (kind == 1) { bits = asciiBlocks(i); }
  return f32((bits >> u32(5 * (5 - cy) + (4 - cx))) & 1u);
}
`,
  // The cutoff of a Bayer matrix at a whole place, 0 to 1 (4 ** bits steps).
};

// ------------------------------------------------------------------------------------------------------------- ASCII
const seen = (c, at, v) => `  let ${v}: vec4f = ${c.in('source', at)};
  let ${v}c: vec3f = ${v}.rgb / max(${v}.a, 0.0001);\n`;

export const ascii = {
  group: 'Filter', title: 'ASCII', also: ['Text mode', 'Characters', 'Terminal', 'Glyphs', 'Letters from a picture', 'Mosaic', 'Dot matrix'],
  help: 'Draws a picture as letters, one for every cell: a dense one where it is bright, an empty one where it is dark. The letters are a small font of the node itself (a ramp from " " to "@", blocks, or dots), so the node needs nothing else. ' +
    'For real text in your own font use a Text with Render Type instead.',
  in: [{ name: 'source', type: 'color', help: 'the picture to draw as letters' }],
  types: { out: 'color' },
  params: {
    size: { v: 14, min: 4, max: 120, soft: [6, 40], px: true, help: 'the height of a cell, in pixels. It is a little narrower than high' },
    set: { v: 'classic', choice: Object.keys(SETS), help: '"classic" is the ramp " .:-=+*#%@", "blocks" is five fillings from empty to full, "dots" a dot that grows' },
    colour: { v: 'cell', choice: ['cell', 'ink'], help: '"cell": every letter has the colour of the picture under it. "ink": all letters have the colour of "ink"' },
    ink: { v: [0.85, 1, 0.7], help: 'the colour of the letters when "colour" is "ink"' },
    paper: { v: 'none', choice: ['none', 'colour', 'cell'], help: 'what is behind the letters: nothing, the colour "ground", or a dark version of the cell colour' },
    ground: { show: { paper: ['colour'] }, v: [0.04, 0.05, 0.06], help: 'the colour behind the letters' },
    contrast: { v: 1.2, min: 0.2, max: 4, help: 'above 1 the letters change faster from empty to dense' },
    gamma: { v: 1, min: 0.2, max: 3, help: 'above 1 makes the picture darker before it is turned into letters' },
    invert: { v: 'off', choice: ['off', 'on'], help: '"on": dense letters where it is dark' },
  },
  out: {
    out: (c) => {
      c.lib('asciiglyph');
      const set = c.choice('set'), n = SETS[set], paper = c.choice('paper');
      const keep = c.choice('colour') === 'cell';
      return `  let cell: vec2f = vec2f(max(${c.u('size')}, 2.0) * 0.857, max(${c.u('size')}, 2.0));
  let id: vec2f = floor(p / cell);
  let f: vec2f = (p - id * cell) / cell;
  let mid: vec2f = (id + 0.5) * cell;
${seen(c, 'mid + cell * vec2f(-0.25, -0.25)', 'a')}${seen(c, 'mid + cell * vec2f(0.25, -0.25)', 'b')}${seen(c, 'mid + cell * vec2f(-0.25, 0.25)', 'd')}${seen(c, 'mid + cell * vec2f(0.25, 0.25)', 'e')}  let cov: f32 = (a.a + b.a + d.a + e.a) * 0.25;
  let rgb: vec3f = (ac * a.a + bc * b.a + dc * d.a + ec * e.a) / max(a.a + b.a + d.a + e.a, 0.0001);
  var l: f32 = dot(rgb, ${W});
  l = pow(clamp((l - 0.5) * ${c.u('contrast')} + 0.5, 0.0, 1.0), ${c.u('gamma')});
${c.choice('invert') === 'on' ? '  l = 1.0 - l;\n' : ''}  let i: i32 = min(i32(floor(l * ${n}.0)), ${n - 1});
  let g: f32 = asciiGlyph(${Object.keys(SETS).indexOf(set)}, i, f);
  let ink: vec3f = ${keep ? 'rgb / max(max(rgb.r, max(rgb.g, rgb.b)), 0.05)' : c.u('ink')};
${paper === 'none' ? '  let a1: f32 = g * cov;\n  return vec4f(ink * a1, a1);' : paper === 'colour' ? `  return vec4f(mix(${c.u('ground')}, ink, g), 1.0);` : '  return vec4f(mix(rgb * 0.18, ink, g), 1.0);'}`;
    },
  },
  uses: ['a film that is shown as letters', 'a portrait that is made of text, the colour of the picture under every letter'],
};

// ---------------------------------------------------------------------------------------------------------- Halftone
// One screen of dots: the cell the place is in, the colour of the picture in its middle, and how much of the place the dot covers.
// "v" is how much ink a cell wants (0 to 1); the dot has that part of the area of the cell.
const screen = (c, k, deg, take) => `  let ang${k}: f32 = (${deg} + ${c.u('turn')}) * 0.01745329;
  let cs${k}: vec2f = vec2f(cos(ang${k}), sin(ang${k}));
  let r${k}: vec2f = vec2f(m.x * cs${k}.x + m.y * cs${k}.y, m.y * cs${k}.x - m.x * cs${k}.y);
  let id${k}: vec2f = floor(r${k} / sz);
  let ce${k}: vec2f = (id${k} + 0.5) * sz;
  let back${k}: vec2f = vec2f(ce${k}.x * cs${k}.x - ce${k}.y * cs${k}.y, ce${k}.x * cs${k}.y + ce${k}.y * cs${k}.x) + mid;
  let s${k}: vec4f = ${c.in('source', `back${k}`)};
  let sc${k}: vec3f = s${k}.rgb / max(s${k}.a, 0.0001);
  let v${k}: f32 = clamp(${take(`sc${k}`)} * ${c.u('gain')}, 0.0, 1.0);
  let lo${k}: vec2f = r${k} - ce${k};
  let cov${k}: f32 = clamp((${c.choice('shape') === 'line' ? 'v' + k + ' * sz * 0.5 - abs(lo' + k + '.y)' : c.choice('shape') === 'square' ? 'sqrt(v' + k + ') * sz * 0.5 - max(abs(lo' + k + '.x), abs(lo' + k + '.y))' : c.choice('shape') === 'diamond' ? 'sqrt(v' + k + ') * sz * 0.75 - abs(lo' + k + '.x) - abs(lo' + k + '.y)' : 'sqrt(v' + k + ' * 0.3183099) * sz - length(lo' + k + ')'}) / edge + 0.5, 0.0, 1.0);
`;

export const halftone = {
  group: 'Filter', title: 'Halftone', also: ['Dots', 'Print', 'Newsprint', 'CMYK', 'Screen', 'Lines', 'Raster', 'Comic'],
  help: 'Prints a picture with dots, as a newspaper does: the darker a place, the larger the dot. "mono" is one screen of ink on paper, "cmyk" four screens at four angles that mix to colour, "rgb" three screens of light. ' +
    'Other shapes: squares, diamonds or lines (an engraving).',
  in: [{ name: 'source', type: 'color', help: 'the picture to print' }],
  types: { out: 'color' },
  params: {
    size: { v: 12, min: 3, max: 120, soft: [5, 40], px: true, help: 'the distance between two dots, in pixels' },
    mode: { v: 'mono', choice: ['mono', 'cmyk', 'rgb'], help: '"mono": one colour of ink on paper. "cmyk": cyan, magenta, yellow and black on paper. "rgb": red, green and blue light on black' },
    shape: { v: 'round', choice: ['round', 'square', 'diamond', 'line'], help: 'the shape of the dot; "line" makes lines that grow thicker where it is dark' },
    turn: { v: 0, min: -90, max: 90, help: 'degrees: turns all screens (for "mono" it is the angle of the screen, which is 45 by itself)' },
    gain: { v: 1, min: 0, max: 3, help: 'how much ink: above 1 the dots grow together sooner' },
    soft: { tab: 'Look', v: 0, min: 0, max: 1, help: 'how soft the edge of a dot is' },
    ink: { show: { mode: ['mono'] }, tab: 'Look', v: [0.05, 0.05, 0.08], help: 'the ink, for "mono"' },
    paper: { show: { mode: ['mono', 'cmyk'] }, tab: 'Look', v: [0.96, 0.94, 0.88], help: 'the colour of the paper, for "mono" and "cmyk"' },
    background: { show: { mode: ['mono'] }, tab: 'Look', v: 'paper', choice: ['paper', 'clear'], help: '"clear": only the dots, nothing behind them' },
  },
  out: {
    out: (c) => {
      const mode = c.choice('mode');
      const head = `  let sz: f32 = max(${c.u('size')}, 2.0);
  let edge: f32 = 1.0 + ${c.u('soft')} * sz * 0.4;
  let mid: vec2f = U.grid * 0.5;
  let m: vec2f = p - mid;
`;
      if (mode === 'mono') return `${head}${screen(c, 0, '45.0', (s) => `(1.0 - dot(${s}, ${W}))`)}  let ink: vec3f = ${c.u('ink')};
${c.choice('background') === 'clear' ? '  return vec4f(ink * cov0, cov0);' : `  return vec4f(mix(${c.u('paper')}, ink, cov0), 1.0);`}`;
      if (mode === 'rgb') return `${head}${screen(c, 0, '15.0', (s) => `${s}.r`)}${screen(c, 1, '75.0', (s) => `${s}.g`)}${screen(c, 2, '45.0', (s) => `${s}.b`)}  return vec4f(cov0, cov1, cov2, 1.0);`;
      // cmyk: black takes the grey out of the other three, as a printer does
      const k = (s) => `(1.0 - max(${s}.r, max(${s}.g, ${s}.b)))`;
      const ch = (i) => (s) => `((1.0 - ${s}.${'rgb'[i]} - ${k(s)}) / max(1.0 - ${k(s)}, 0.0001))`;
      return `${head}${screen(c, 0, '15.0', ch(0))}${screen(c, 1, '75.0', ch(1))}${screen(c, 2, '0.0', ch(2))}${screen(c, 3, '45.0', k)}  var col: vec3f = ${c.u('paper')};
  col = col * (vec3f(1.0) - cov0 * vec3f(1.0, 0.32, 0.08));
  col = col * (vec3f(1.0) - cov1 * vec3f(0.1, 1.0, 0.45));
  col = col * (vec3f(1.0) - cov2 * vec3f(0.0, 0.1, 1.0));
  col = col * (vec3f(1.0) - cov3 * 0.9);
  return vec4f(col, 1.0);`;
    },
  },
  uses: ['a photo as a newspaper print', 'a poster in four screens of ink that you can turn'],
};

// ------------------------------------------------------------------------------------------------------------ Dither
// A threshold at every place, from 0 to 1: a Bayer matrix of 2, 4 or 8 by 8 (a bit twist of the place), white noise, or
// interleaved gradient noise, which has fewer clumps than white noise and needs no table.
const bayer = (bits, x, y) => {
  let r = '0.0';
  for (let i = 0; i < bits; i++) r = `(${r} * 4.0 + f32((((${x} ^ ${y}) >> ${i}u) & 1u) * 2u + ((${y} >> ${i}u) & 1u)))`;
  return `(${r} + 0.5) / ${4 ** bits}.0`;
};

export const dither = {
  group: 'Adjust', title: 'Dither', also: ['Bayer', 'Ordered dither', 'Stipple', 'Posterize', 'Retro', 'Gameboy', '1-bit', 'Palette', 'Noise dither', 'Blue noise', 'Pixelate', 'Mosaic', 'Chunky pixels', 'Pixel art'],
  help: 'Gives a picture only a few values per channel and hides the steps with a pattern: from 2 levels (black and white, or the two colours of "duotone") to 32. "bayer" is the regular pattern of old screens and prints, "noise" is grain, "gradient" a grain without clumps. ' +
    'Make "size" larger and every dot becomes a pixel of the old screen.',
  in: [{ name: 'source', type: 'color', help: 'the picture to dither' }],
  types: { out: 'color' },
  params: {
    method: { v: 'bayer 4', choice: ['bayer 2', 'bayer 4', 'bayer 8', 'noise', 'gradient'], help: 'the pattern of the thresholds. "bayer 2", "bayer 4" and "bayer 8" are matrices 2, 4 and 8 pixels wide' },
    levels: { v: 2, min: 2, max: 32, step: 1, help: 'how many values a channel keeps: 2 is black or white per channel' },
    size: { v: 1, min: 1, max: 40, soft: [1, 8], px: true, help: 'the size of a dot, in pixels: larger gives chunky pixels' },
    amount: { v: 1, min: 0, max: 1, help: 'how strong the pattern is: 0 is a plain posterize' },
    palette: { v: 'source', choice: ['source', 'duotone'], help: '"source": every channel keeps its own colour. "duotone": the brightness is dithered between "dark" and "light"' },
    dark: { show: { palette: ['duotone'] }, v: [0.06, 0.09, 0.07], help: 'the colour for the dark dots' },
    light: { show: { palette: ['duotone'] }, v: [0.78, 0.9, 0.55], help: 'the colour for the light dots' },
    animate: { show: { method: ['noise', 'gradient'] }, v: 'off', choice: ['off', 'on'], help: '"on": the grain changes with every picture' },
  },
  out: {
    out: (c) => {
      const m = c.choice('method');
      const thr = m.startsWith('bayer') ? bayer(+m.slice(6) === 2 ? 1 : +m.slice(6) === 4 ? 2 : 3, 'gx', 'gy')
        : m === 'noise' ? 'rnd(gx, gy, t)' : 'fract(52.9829189 * fract(dot(vec2f(f32(gx), f32(gy)) + f32(t) * 5.588238, vec2f(0.06711056, 0.00583715))))';
      return `  let s0: f32 = max(floor(${c.u('size')} + 0.5), 1.0);
  let cellp: vec2f = floor(p / s0);
  let at: vec2f = select(p, (cellp + 0.5) * s0, s0 > 1.5);
  let gx: u32 = u32(max(cellp.x, 0.0));
  let gy: u32 = u32(max(cellp.y, 0.0));
  let t: u32 = ${c.choice('animate') === 'on' && !m.startsWith('bayer') ? 'u32(max(U.frame, 0.0)) + 1u' : '1u'};
  let s: vec4f = ${c.in('source', 'at')};
  let col: vec3f = s.rgb / max(s.a, 0.0001);
  let thr: f32 = 0.5 + (${thr} - 0.5) * ${c.u('amount')};
  let n: f32 = floor(${c.u('levels')} + 0.5) - 1.0;
${c.choice('palette') === 'duotone' ? `  let v: f32 = floor(dot(col, ${W}) * n + thr) / n;
  let out3: vec3f = mix(${c.u('dark')}, ${c.u('light')}, clamp(v, 0.0, 1.0));` : '  let out3: vec3f = clamp(floor(col * n + vec3f(thr)) / n, vec3f(0.0), vec3f(1.0));'}
  return vec4f(out3 * s.a, s.a);`;
    },
  },
  uses: ['a clip as a game of 1 bit', 'a gradient that does not show steps, in two colours'],
};

export const STYLIZER_NODES = { ascii, halftone, dither };
