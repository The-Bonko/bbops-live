# letterpoints: Letter Points
Shelf: Points

Fills every letter of a Text with points that carry the number of the letter ("piece"), for a Hold Shape that keeps each letter whole between Points Begin and Points End: the letters then fall, tumble and lie on each other. Wire "points" of the Text into "letters" and its picture into "shape". The first point of every letter stands in its middle, a fiftieth of the letter in size, with a quarter more on its "piece". After the Points End a Point Code with if (fract(@piece) > 0.1) { q.size = q.size * 50.0; @piece = floor(@piece); } else { @piece = -1.0; } and a Render Type with "pick" on piece draw the real letters there.

## In
- letters (points): the points of a Text: one per letter
- shape (mono) "mask": the picture of the same Text: where it covers, a letter has points
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- per = "6" (one of 4 | 6 | 8 | 10): how many points there are along a side of every letter: more holds thin strokes and costs more
- box = 1.1 (0.2 to 4): how large the square of places over a letter is, as a part of the size of the font: wider letters need more
- grow = 0.5 (0.1 to 2): how large every point is, as a part of the room between two of them: 0.5 just touch. Larger closes the gaps a corner of another letter could slip into: then set "pieces" of the Point Relax on "apart"
- cover = 0.5 (0 to 1): how much the picture has to cover a place for it to be a point

## Used in (1, the recipes and the smallest first)
- example "A word that falls apart into letters"
