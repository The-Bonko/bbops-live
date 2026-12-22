# pointmeasure: Point Measure
Shelf: Points

Where a set of points is, as numbers: the box around them ("low" is its left top corner, "high" the right bottom one, "middle" its middle, all three 0 to 1 over the canvas as a Pointer gives a place), its "width" and "height" in pixels, and how many points there are. Wire them into sliders: a second Text beside the real width of the first (wire "high" into its place, with a range of 0 to 100), a frame that grows with the words, a camera that keeps everything in view. "by: size" counts each point with its size, so the box holds the letters and not only their middles.

## In
- points (points): the points to measure: the letters of a Text, copies, the points of a block
- every slider with a number, as "p:<name>"

## Out
- middle (vector)
- low (vector)
- high (vector)
- width (value)
- height (value)
- count (value)

## Sliders (name = start value, range)
- by = "size" (one of size | middles): "size": the box holds every point with its size (half of it on each side). "middles": only the middles of the points
