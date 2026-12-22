// bbops live — Letter Points: every letter of a Text filled with points that carry its number, so a Hold Shape keeps
// each letter whole and letters fall, tumble and lie on each other.
//
// Every letter gets a run of rows of its own: first one point in its middle, then a square of "per" × "per" places
// over the letter. A place where the picture of the text ("shape") does not cover is no point. All points of a letter
// carry its number as "piece"; the one in the middle carries a quarter more (2.25 for letter 2), which a Hold Shape
// rounds away. After the block a Point Code turns that into the letter for a Render Type with "pick" on piece, and -1
// (no letter) for all other points. (A number of its own would not fit: a point has room for four.)

const PER = ['4', '6', '8', '10'];
const perOf = (get) => +(get('per') ?? '6');

export const letterPointsNode = {
  group: 'Points', title: 'Letter Points', also: ['Letters as bodies', 'Falling letters', 'Fill letters', 'Points in letters', 'Rigid letters', 'Text to points', 'Glyph points'],
  help: 'Fills every letter of a Text with points that carry the number of the letter ("piece"), for a Hold Shape that keeps each letter whole between Points Begin and Points End: the letters then fall, tumble and lie on each other. ' +
    'Wire "points" of the Text into "letters" and its picture into "shape". The first point of every letter stands in its middle, a fiftieth of the letter in size, with a quarter more on its "piece". After the Points End a Point Code with if (fract(@piece) > 0.1) { q.size = q.size * 50.0; @piece = floor(@piece); } else { @piece = -1.0; } and a Render Type with "pick" on piece draw the real letters there.',
  uses: ['a word that falls apart into letters that tumble down', 'letters to throw around in a museum game', 'a title that is a heap of letters'],
  in: [{ name: 'letters', type: 'points', help: 'the points of a Text: one per letter' },
    { name: 'shape', type: 'mono', label: 'mask', help: 'the picture of the same Text: where it covers, a letter has points' }],
  types: { out: 'points' },
  names: () => [{ name: 'piece', slot: 'c' }], // (not b: a Points Begin counts its lives there)
  params: {
    per: { v: '6', choice: PER, help: 'how many points there are along a side of every letter: more holds thin strokes and costs more' },
    box: { v: 1.1, min: 0.2, max: 4, soft: [0.6, 2], help: 'how large the square of places over a letter is, as a part of the size of the font: wider letters need more' },
    grow: { v: 0.5, min: 0.1, max: 2, soft: [0.3, 1], help: 'how large every point is, as a part of the room between two of them: 0.5 just touch. Larger closes the gaps a corner of another letter could slip into: then set "pieces" of the Point Relax on "apart"' },
    cover: { v: 0.5, min: 0, max: 1, help: 'how much the picture has to cover a place for it to be a point' },
  },
  count: (get, into) => (1 + perOf(get) ** 2) * into('letters'),
  out: { out: (c) => {
    c.lib('nopoint');
    const S = perOf((k) => c.choice(k)), per = 1 + S * S;
    return `  let j: u32 = i / ${per}u;
  let k: u32 = i % ${per}u;
  if (j >= ${c.many('letters')}) { return noPoint(i); }
  var q: Point = ${c.pts('letters')}(j);
  // The square over the letter: "size" of a letter is half the size of its font.
  let side: f32 = q.size * 2.0 * ${c.u('box')};
  let d: f32 = side / ${S}.0;
  q.${c.slot('piece')} = f32(j);
  q.turn = 0.0;
  q.vel = vec3f(0.0);
  if (k == 0u) {
    // Its middle: tiny, so it bumps into nothing, and the place its letter is drawn (its size is a fiftieth of that of
    // the letter: a Point Code after the block gives it back with q.size * 50.0).
    q.${c.slot('piece')} = f32(j) + 0.25;
    q.size = q.size * 0.02;
    q.home = q.pos;
    return q;
  }
  let u: f32 = f32((k - 1u) % ${S}u);
  let v: f32 = f32((k - 1u) / ${S}u);
  q.pos = vec3f(q.pos.xy + (vec2f(u, v) - ${((S - 1) / 2).toFixed(1)}) * d, q.pos.z);
  q.home = q.pos;
  q.size = d * ${c.u('grow')};
  // A place the letter does not cover, or one nearer to the middle of the letter before or after it (on the same line),
  // is no part of its outline: it stays a tiny point that bumps into nothing. (It stays a point: a row without one would
  // break the run of rows of its letter.)
  var off: bool = ${c.wired('shape') ? `${c.in('shape', 'q.pos.xy')}.x < ${c.u('cover')}` : 'false'};
  let mid: vec3f = ${c.pts('letters')}(j).pos;
  let mine: f32 = distance(q.pos.xy, mid.xy);
  if (j > 0u) { let o: vec3f = ${c.pts('letters')}(j - 1u).pos; if (abs(o.y - mid.y) < side * 0.5 && distance(q.pos.xy, o.xy) < mine) { off = true; } }
  if (j + 1u < ${c.many('letters')}) { let o: vec3f = ${c.pts('letters')}(j + 1u).pos; if (abs(o.y - mid.y) < side * 0.5 && distance(q.pos.xy, o.xy) < mine) { off = true; } }
  if (off) { q.size = d * 0.001; }
  return q;`;
  } },
};
