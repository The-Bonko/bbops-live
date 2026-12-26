# linklines: Link Lines
Shelf: Points

Draws the links of a Links node between points as they are now: for every link a row of points along a curve from one point to the other, which a Render Lines makes a line of. Wire the points the links join (out of a Points block, so the lines follow them) into "points", and the Links into "links". "shape" is a straight line, a thread that hangs, or a wire that leaves and arrives upright, as the cables in a node editor. Every point of a line carries "path" (which link) and "along" (0 at the first point, 1 at the other), and the colour goes from the one point to the other.

## In
- points (points): the points the links join, as they are now
- links (points): the pairs: a Links
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- shape = "wire" (one of straight | sag | wire): "straight" from point to point. "sag" hangs down in the middle, as a thread. "wire" leaves the one point and arrives at the other upright and bends in between, as a cable
- bend = 0.5 (0 to 2): how far it hangs or bends, as a part of its length
- way = "down" (one of down | across): for "wire": whether it leaves upright (down the canvas) or sideways
- width = 1.5 (0 to 100): how wide the lines are, in pixels; a Render Lines with "width" 1 draws them so
- tint = 1 (0 to 1): 1 lets the colour go from the one point to the other, 0 keeps the colour of the first
- segments = "16" (one of 4 | 8 | 16 | 32): how many pieces a line has; more is smoother in a bend

## Used in
- example "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map"
- example "Own cards: a card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to"
