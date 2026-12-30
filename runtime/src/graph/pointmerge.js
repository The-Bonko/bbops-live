// bbops live — Merge Points: two sets of points as one, the first and then the second.
//
// The hands of a camera and the mouse as the brushes of one Brush; the letters of two Texts in one simulation. Agents
// wrote it as a Point Code with "if (i < 21u) … else …" again and again. The numbers of its own (a, b, c, d) go along by
// place; their names are those of the first input.

export const pointMergeNode = {
  group: 'Points', title: 'Merge Points', mask: false,
  also: ['Merge', 'Combine points', 'Join points', 'Append', 'Add points', 'Concatenate', 'Both', 'Together', 'Union'],
  help: 'Two sets of points as one: first all of "points", then all of "more". Wire the fingertips of a Hand Tracker and the point of an Idle Pointer into it, and one Brush paints with both. ' +
    'The four numbers of its own of every point (a, b, c, d) go along as they are, by their place: their names are those of the first input, so give both the same numbers in the same places.',
  in: [{ name: 'points', type: 'points', help: 'the first points' }, { name: 'more', type: 'points', label: 'points', help: 'the points that come after them' }],
  types: { out: 'points' },
  params: {},
  count: (get, into) => into('points') + into('more'),
  out: { out: (c) => !c.wired('more') ? `  return ${c.pts('points')}(i);` : !c.wired('points') ? `  return ${c.pts('more')}(i);` : `  let first: u32 = ${c.many('points')};
  if (i < first) { return ${c.pts('points')}(i); }
  return ${c.pts('more')}(i - first);` },
  uses: ['the fingers of two hands and the mouse as the brushes of one Brush', 'the letters of two words in one simulation'],
};
