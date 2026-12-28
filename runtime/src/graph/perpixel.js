// bbops live — sliders of 2D nodes that read a field wired into them at every pixel.
//
// A slider with "perPixel" reads a field on its port at the place it works on (u() in compile.js) instead of the one
// number at the middle of the canvas. Which sliders can, node by node, is written here in one list: each is used once
// per pixel in the kernel of its node, so reading it per pixel costs one more read of the field and nothing else.
//
// Old graphs draw what they drew: the behaviour is the hidden choice "fieldat" (FIELD_AT in nodekit.js). A node without
// it takes the middle; a node made in the editor starts at "each" (fresh), and the word on its port switches it. A
// slider without a field wired into it writes the same kernel either way.
//
// Left at the middle, on purpose (plan/falloffs-and-smart-wires-27-dec-2026.md, "28 Dec"): sliders that set a loop, a
// pyramid or a reach that has to be known for the whole picture (Glow radius, Depth of Field blur, Optical Flow calm,
// Vector Blur), sliders read outside the kernel (seeds, counts, rates) and sliders that are multiplied with the place
// (scale, period, turn, x and y of a pattern), which would tear the pattern apart.

import { FIELD_AT } from './fieldat.js';

export const PER_PIXEL = {
  // Adjust and Combine: a number used once on the value of the pixel.
  math: ['value'],
  mix: ['amount'],
  levels: ['low', 'high', 'gamma'],
  tonemap: ['exposure', 'white'],
  remap: ['fromLow', 'fromHigh', 'toLow', 'toHigh', 'low', 'high', 'gamma'],
  clamp: ['low', 'high'],
  function: ['low', 'high', 'value', 'softness'],
  compare: ['value', 'softness'], // (the engine of a Function on "above" and "below": fronts.js)
  hsv: ['hue', 'saturation', 'value'],
  contrast: ['amount', 'pivot'],
  quantize: ['levels'],
  light: ['gain'],
  blend: ['amount', 'offset', 'contrast'],
  sdfblend: ['radius'],
  sdfadjust: ['offset', 'thickness'],
  autolevels: ['low', 'high', 'gamma'],
  // Generate: how soft an edge is, how thick a line, how much is filled. Not the size, the place or the period.
  shape: ['edge', 'line'],
  box: ['solid', 'thick'],
  noise: ['contrast', 'balance', 'low', 'high'],
  checkerboard: ['edge'],
  stripes: ['edge'],
  tiles: ['gap', 'round'],
  cracks: ['width', 'progress'],
  standingwave: ['width'],
  falloff: ['reach', 'curve', 'strength', 'offset', 'amount'],
  // Filters and stylizers: how strong, how hard, how thick. Not a reach that sets how far a kernel looks, nor a size
  // of a cell (Halftone, ASCII, Dither), which would tear the screen apart.
  slope: ['gain'],
  edge: ['strength'],
  sharpedge: ['level', 'soft'],
  sharpen: ['amount'],
  crop: ['edge'],
  filmfinish: ['grain', 'scanlines', 'vignette', 'dust', 'flicker', 'tracking', 'subpixels', 'curve', 'wobble', 'split', 'bleed'],
  hatch: ['weight', 'gain', 'soft', 'grain', 'wobble'],
  halftone: ['gain', 'soft'],
  ascii: ['contrast', 'gamma'],
  timefield: ['depth', 'curve', 'offset'],
  contourlines: ['width', 'thick', 'offset'],
  dither: ['amount'],
  holo: ['amount', 'edge', 'glitter'],
  heighttonormal: ['relief'],
};

// Sliders that only count for one choice of their node ("when") take no wire unless they say "port: true". These do, so
// a field can go into them as well; their port is there for every choice, and a wire on it stays when the choice changes
// (it does nothing while the slider does not count), as with every other slider of a choice that has a port.
export const PORTED = {
  remap: ['low', 'high', 'gamma'], // "as: levels"
  function: ['value', 'softness'], // "above", "below"
  blend: ['offset', 'contrast'], // "height"
  falloff: ['amount'], // "edge"
};

// Gives each slider of the list "perPixel", and its node the hidden choice and a fresh "each".
export function perPixelSliders(nodes, list = PER_PIXEL) {
  for (const [type, keys] of Object.entries(list)) {
    const d = nodes[type];
    if (!d) continue; // (a slim export keeps only the nodes its graph uses; tools/perpixel.mjs says when one is missing)
    for (const k of keys) {
      const p = d.params?.[k];
      if (!p || typeof p.v !== 'number') throw new Error(`perpixel.js: "${type}" has no number "${k}"`);
      if (!p.perPixel) p.perPixel = true;
    }
    for (const k of list === PER_PIXEL ? PORTED[type] || [] : []) d.params[k].port = true;
    d.params.fieldat ??= FIELD_AT;
    d.fresh = { ...(d.fresh || {}), fieldat: 'each' };
  }
}
