// bbops live — Shuffle: the four channels of one wire in another order (a swizzle), or set to 0 or 1.
//
// Channel Split and Channel Join do this with six nodes and four wires; this is one node with four choices. Every channel
// of the output says where it comes from: a channel of the input, or a fixed 0 or 1. With every choice on its own channel
// (r from r, g from g …) it passes the wire on unchanged.

const FROM = ['r', 'g', 'b', 'a', '0', '1'];
const pick = (v, k) => (k === '0' ? '0.0' : k === '1' ? '1.0' : `${v}.${k}`);

// Since 25 December it is in the library as Convert on "shuffle" (fronts.js): this is its engine, hidden.
export const shuffleNode = {
  hidden: true,
  icon: '<path d="M4 7h4l8 10h4M4 17h4l8-10h4"/><path d="M18 5l2 2-2 2M18 15l2 2-2 2"/>',
  group: 'Utility', title: 'Shuffle', also: ['Swizzle', 'Channel Shuffle', 'Swap channels', 'Reorder channels', 'Swap red and blue', 'BGR', 'Alpha from red', 'Mask from channel', 'xy to yx'],
  help: 'Puts the four channels of a wire in another order, or sets one to 0 or 1: a swizzle. "red" says where the red (or x) of the output comes from, and so on: ' +
    'blue from red and red from blue swaps them; coverage from red turns the red of a picture into its mask; x from y and y from x turns a vector a quarter. ' +
    'A picture holds colour times coverage, so moving coverage around also changes what the colour means; Premultiply first for the colour itself.',
  uses: ['the red, green and blue of a packed mask picture swapped round', 'the y of a vector field used as its x, for a flow at right angles'],
  in: [{ name: 'source', help: 'the wire whose channels it puts in another order' }],
  types: { out: { from: 'source' } },
  params: {
    r: { label: 'red / x', v: 'r', choice: FROM, help: 'where the first channel (red, or x) comes from: a channel of the input, or 0 or 1' },
    g: { label: 'green / y', v: 'g', choice: FROM, help: 'where the second channel (green, or y) comes from' },
    b: { label: 'blue / z', v: 'b', choice: FROM, help: 'where the third channel (blue, or z) comes from' },
    a: { label: 'coverage / w', v: 'a', choice: FROM, help: 'where the fourth channel (coverage, or w) comes from' },
  },
  out: { out: (c) => {
    const ks = ['r', 'g', 'b', 'a'].map((k) => c.choice(k));
    if (ks.join('') === 'rgba') return `  return ${c.in('source')};`;
    return `  let s: vec4f = ${c.in('source')};
  return vec4f(${ks.map((k) => pick('s', k)).join(', ')});`;
  } },
};
