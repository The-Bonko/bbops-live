// bbops live — Canvas: the size of the canvas as numbers, to wire into a slider.
//
// Agents kept writing it in a Kernel of their own (the width over the height, the shorter side in pixels) to fit a tile,
// a gap or a word to the canvas. Sliders with "unit: %" do that by themselves; this is for the rest, through a Math or
// a "range" on the wire. The numbers are those of the canvas as it is now: after a resize they are the new ones.

export const canvasNode = {
  group: 'Generate', title: 'Canvas', mask: false,
  also: ['Canvas size', 'Resolution', 'Screen size', 'Width', 'Height', 'Aspect', 'Aspect ratio', 'Viewport', 'Window size', 'Frame size', 'Portrait', 'Landscape'],
  help: 'The size of the canvas as numbers: "width" and "height" in pixels (the pixels the other sliders count in), "aspect" is the width over the height (above 1 is wide, below 1 is a phone upright), ' +
    '"short" and "long" are the shorter and the longer side in pixels, and "portrait" is 1 when the canvas is taller than it is wide. Wire one into a slider, with a Math or a "range" on the wire in between, ' +
    'so a tile, a gap or a word follows the canvas. For one slider "unit: %" often does it already.',
  types: { width: 'value', height: 'value', aspect: 'value', short: 'value', long: 'value', portrait: 'value' },
  params: {},
  out: {
    width: () => '  return vec4f(U.view.x);',
    height: () => '  return vec4f(U.view.y);',
    aspect: () => '  return vec4f(U.view.x / max(U.view.y, 1.0));',
    short: () => '  return vec4f(min(U.view.x, U.view.y));',
    long: () => '  return vec4f(max(U.view.x, U.view.y));',
    portrait: () => '  return vec4f(select(0.0, 1.0, U.view.y > U.view.x));',
  },
  uses: ['a tile size that follows the width of the canvas', 'another layout when a phone is held upright'],
};
