// bbops live — Point Sort and Point Match: which point stands in which row.
//
// Much of what is done with points goes by the row: a Stagger starts at row 0, a Point Blend takes row 5 to row 5, a
// Render Points with "over" draws the last row on top. These two nodes only change the rows; the points stay as they are.
//
//   Point Sort    the same points in another order: from the middle, by chance, left to right, by a number
//   Point Match   the points of "places" in the rows of those who go there: the same row, the same letter, the nearest
//
// Who stands where is worked out in plain code (orderplan.js) and lies in a table, so it is the same on every computer.
// Per row: the row it came from + 1 (0: nobody), and the row in which that one stands now + 1. A letter of a Text
// is found through its row number, so compile.js goes back through the same table (rowOf and rowBack below): a letter
// keeps its shape, its word and its line wherever it is put.
//
// By place and by name only work for points the processor knows itself: a Text, a Point Pattern, Curves to Points. What
// counts is where they are set out; a node in between that moves them changes nothing about the order.

export const ORDER_W = 256, ORDER_MOST = 65536;

const cell = (g, i) => `${g}Raw(vec2i(i32(${i} % 256u), i32(${i} / 256u)))`;
const PLACED = ['left to right', 'top to bottom', 'from a place', 'by name'];

export const ORDER_NODES = {
  pointsort: {
    reorders: true,
    group: 'Points', title: 'Point Sort', also: ['Order', 'Sort', 'Row number', 'Reverse', 'Shuffle', 'Reindex', 'From the middle', 'Who goes first'],
    help: 'Puts the points in another order. They stay where they are: only their row changes, and with that who goes first in a Stagger, who goes where in a Point Blend, and who lies on top in a Render Points ("over"). The letters of a Text keep their shape, word and line. ' +
      '"left to right", "top to bottom", "from a place" and "by name" look at where the points are set out, so they need the points of a Text, a Point Pattern or a Curves to Points; nodes in between that move them change nothing about the order. The other orders work on all points.',
    in: [{ name: 'points', type: 'points', help: 'the points to put in another order' }],
    types: { out: 'points' },
    params: {
      order: { v: 'centre', choice: ['forward', 'backward', 'centre', 'edges', 'random', ...PLACED], fixed: true, help: 'who comes first: as they came, the last, the middle one, the two ends, by chance, the point most to the left, the highest, the one nearest to a place, or the one with the lowest number under a name' },
      name: { show: { order: ['by name'] }, v: 'word', code: true, line: true, help: 'for "by name": the name of that number. A Text gives "word", "line", "place" and "advance" (how wide the letter is), a Curves to Points "along" and "path"' },
      px: { show: { order: ['from a place'] }, v: 50, min: 0, max: 100, port: false, help: 'for "from a place": the place, in % of the canvas width' },
      py: { show: { order: ['from a place'] }, v: 50, min: 0, max: 100, port: false, help: 'for "from a place": the place, in % of the canvas height' },
      seed: { show: { order: ['random'] }, v: 1, min: 0, max: 99, step: 1, port: false, help: 'for "random": another seed, another order (the same as in a Stagger with that seed)' },
      flip: { show: { order: PLACED }, v: 'off', choice: ['off', 'on'], fixed: true, help: 'the other way around: right to left, the furthest first, the highest number first' },
    },
    needs: (get) => (get('order') === 'by name' ? ['points', get('name')] : PLACED.includes(get('order')) ? ['points'] : []),
    // Which row it came from, and back: in which row the one of row i stands now.
    rowOf: (c) => `  if (i >= ${ORDER_MOST}u) { return i; }\n  let came: f32 = ${cell(c.order(), 'i')}.x;\n  if (came < 0.5) { return i; }\n  return u32(came - 0.5);`,
    rowBack: (c) => `  if (i < 0) { return i; }\n  return i32(${cell(c.order(), 'u32(i)')}.y + 0.5) - 1;`,
    out: { out: (c) => `  return ${c.pts('points')}(${c.rowOf('i')});` },
    uses: ['letters that leave from the middle in every node behind it', 'the photo nearest to a place on top of the others'],
  },
  pointmatch: {
    reorders: true, rowsFrom: 'who', // as many points as go there
    group: 'Points', title: 'Point Match', also: ['Pair', 'Match', 'Assign', 'Correspondence', 'Who goes where', 'Nearest', 'Same letter', 'Anagram', 'Map'],
    help: 'Says who goes where. It gives the points of "places", but in the rows of "who goes": row 5 is the place for point 5. Wire that into the "target" of a Point Blend and every point goes to its own place. ' +
      'By the row, to the same letter (one sentence becomes another made of the same letters), to the nearest free place (short ways that hardly cross), or to a place with the same number under a name. ' +
      'Nobody shares a place unless "more" says so; who has none gets a point of size 0, which a Point Blend leaves where it is.',
    in: [{ name: 'points', label: 'places', type: 'points', help: 'where they can go: the points of a Text, a Point Pattern or a Curves to Points' },
      { name: 'who', label: 'who goes', type: 'points', help: 'the points that go there, the same that go into the Point Blend' }],
    types: { out: 'points' },
    params: {
      by: { v: 'nearest', choice: ['row', 'same letter', 'nearest', 'name'], fixed: true, help: 'which place belongs to a point: the one in the same row, one with the same letter, the nearest that is free, or one with the same number under a name' },
      name: { show: { by: ['name'] }, v: 'word', code: true, line: true, help: 'for "name": that name, on both sides. "word" sends the letters of the first word to the first word. A Text gives "word", "line", "place" and "advance", a Curves to Points "along" and "path"' },
      more: { v: 'stay away', choice: ['stay away', 'share a place', 'use every place'], fixed: true, help: 'for when it does not come out even. "stay away": who finds no place has none. "share a place": they go to a place that is taken. "use every place": who finds none takes one that is left, and places nobody goes to come as extra points at the end' },
    },
    widens: (get) => (get('more') === 'use every place' ? 'points' : null),
    needs: (get) => ({ nearest: ['both'], 'same letter': ['both', 'text'], name: ['both', get('name')] })[get('by')] || [],
    rowOf: (c) => `  if (i >= ${ORDER_MOST}u) { return 0u; }\n  return u32(max(${cell(c.order(), 'i')}.x - 0.5, 0.0));`,
    rowBack: (c) => `  if (i < 0) { return i; }\n  return i32(${cell(c.order(), 'u32(i)')}.y + 0.5) - 1;`,
    out: { out: (c) => {
      if (!c.wired('who')) return `  return ${c.pts('points')}(i);`;
      c.lib('nopoint');
      return `  if (i >= ${ORDER_MOST}u) { return noPoint(i); }\n  if (${cell(c.order(), 'i')}.x < 0.5) { return noPoint(i); } // no place for this one\n  return ${c.pts('points')}(${c.rowOf('i')});`;
    } },
    uses: ['a sentence that becomes another made of the same letters', 'a cloud of dots that forms a logo without crossing ways'],
  },
};
