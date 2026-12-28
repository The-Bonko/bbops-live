# peakpoints: Peaks to Points
Shelf: Points

Puts a point on every peak of a field: the places that are higher than all around them, such as the drops of rain in a field of water, the bright spots of a picture, or the tops of a noise. The canvas is cut into "across" by "across" squares and every square gives at most one point, on the highest top in it; a square without a top higher than "least" gives a row without a point. The point gets a size that goes with how high its top is ("ratio" times the height, in pixels) and the height itself as a number (its "name"). Into a Points Begin on "as source" every square is a row of the block: a point is born there as soon as a peak comes up in it. An Absorb behind it lets the point take up what lies under it.

## In
- field (any): the field whose peaks become points, by its first channel (red): water on glass (in pixels of height), a picture, a noise
- every slider with a number, as "p:<name>", but across

## Out
- out (points)

## Sliders (name = start value, range)
- across = 32 (2 to 256) [takes no wire]: how many squares along each side of the canvas, at most 256: one point per square, so "across" times "across" rows. A square should be about as large as the smallest distance between two peaks
- least = 0.5 (0 to 100): a top lower than this is no peak: the square gives no point
- ratio = 8 (0 to 200): the radius of a point in pixels, as so many times the height of its top: 8 for a drop of water, which is about eight times as wide as it is high. 0 gives every point the radius of one pixel
- name = "height" (text): the name of the number that carries the height of the top; a Point Style or a Ramp reads it by that name
- seed = 1 (0 to 99): another seed, other places that a square looks at first
