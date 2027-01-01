# piecepoints: Piece Points
Shelf: Points

One point for every piece: its first, middle or last row, so you can draw a letter on one point of a Letter Points, or hang something at the end of every strand of a Strands. Point k is piece k; as many points come out as go in, and the ones that are no piece have no size. "turn" can turn each point the way its piece runs there (0 is straight down), and "size" makes it that many times as large. The number of the piece goes along as it is.

## In
- points (points): points in pieces: runs of rows with the same number, counted up
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- keep = "first" (one of first | middle | last): which row of every piece: the first (a Letter Points puts it in the middle of the letter), the middle one, or the last (the tip of a strand)
- turn = "keep" (one of keep | along): "along": every point is turned the way its piece runs there, from its first row to its last; 0 is straight down. "keep": the turn it had
- size = 1 (0 to 400): times as large as the point was
- by = "piece" (text): the number that says which piece a point is of, as the node that made them calls it: "piece" for a Letter Points or a Falling Boxes, "path" for a Strands. A name no point carries makes every point a piece of its own

## Used in (1, the recipes and the smallest first)
- example "A word that falls apart into letters"
