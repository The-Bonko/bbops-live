// bbops live — one rule for colour (30 Dec 2026). A colour of the graph is a colour of the screen (sRGB); light adds
// up in linear light. Every place that turns one into the other uses the exact sRGB curve (as toLight and toScreen of
// the Shade, shade.js LINEAR), not the power 2.2 that some places had; and how bright a colour is, is one weighting:
// Rec. 709 (the primaries of sRGB), not Rec. 601 that some places had.
//
// The kernels have toLight and toScreen as functions (c.lib('linear')); LUMA is the weighting as kernel text.

export const LUMA = 'vec3f(0.2126, 0.7152, 0.0722)';
// The same in JavaScript, one channel at a time (0 and below stays 0).
export const toLight = (c) => (c <= 0.04045 ? Math.max(c, 0) / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const fromLight = (c) => (c <= 0.0031308 ? Math.max(c, 0) * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
