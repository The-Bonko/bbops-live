# pointrelease: Point Release
Shelf: Points

Holds points at their home, without speed, between Points Begin and Points End, until their moment comes: "time" after "after" seconds, one after another over "spread" seconds when that is more than 0 ("order"); "touch" once the piece is held by a Point Grab or knocked further than "nudge" from its place. A piece (a letter of a Letter Points, a box of a Falling Boxes) waits and goes as a whole. Put it behind what pushes and keeps apart, so a picture stands whole first and then falls apart.

## In
- points (points): the points that wait
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- until = "time" (one of time | touch | time or touch): what lets them go: a time, a touch (held, or knocked from its place), or whichever comes first
- after = 1 (0 to 120): for a time: how many seconds they wait
- spread = 0 (0 to 60): for a time: over how many seconds more they go, one after another; 0 is all at once
- order = "bottom first" (one of bottom first | top first | left first | right first | random): for "spread": who goes first, by where its home is, or by chance
- nudge = 6 (0 to 400): for a touch: how far a piece must be pushed from its place to go, in pixels
- by = "piece" (text): the number that says which piece a point is of, as the node that made them calls it: "piece" for a Letter Points or a Falling Boxes, "path" for a Strands. A name no point carries makes every point a piece of its own
- most = "64" (one of 16 | 64 | 256 | 1024): how many points the largest piece has; more costs more
- seed = 1 (0 to 99): for "random": another seed, another order
- stays = "back" (one of back | loose): once let go: "back" holds a piece again when it comes to rest near its home (within "nudge"); "loose" never holds it again, it keeps that in a number of the point, "released"

## Used in (2, the recipes and the smallest first)
- example "A photo that cracks and falls in a heap of shards"
- example "A word that falls apart into letters"
