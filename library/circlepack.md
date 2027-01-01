# circlepack: Circle Packing
Shelf: Points

Lays a circle at every point, as large as it can be between the edge of a shape and the circles laid before it: a shape filled with circles of many sizes that just touch. Give it many points (a Scatter): the first ones become circles of "largest", the later ones fill the room between them, smaller and smaller. Points with no room for "smallest" are left out. The size of every point is the radius of its circle, so a Render Points draws the circles, and the points go on to anything that takes points.

## In
- points (points): where the circles start: a Scatter over the shape gives circles of many sizes, a Pattern circles of one size
- distance (mono): the shape they fill: the "distance" of a Shape, or of a Mono to SDF behind a Text, in pixels, negative inside
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- largest = 60 (1 to 400): the radius of the first circles, in pixels; the later ones fill the room between them. Larger costs more: every circle looks as far as two of the largest
- smallest = 3 (0 to 200): a circle that would be smaller than this radius is left out: larger leaves more room open between the circles
- gap = 2 (0 to 100): the room between two circles, and between a circle and the edge, in pixels
- keep = "inside" (one of inside | outside): "inside" fills the shape, "outside" fills everything around it
- rounds = "16" (one of 8 | 16 | 32 | 64): how often every circle is worked out. Each round settles the circles that only wait for circles settled before; 16 is enough for points at random, a long row of points in order may need more. Too few leaves circles that overlap. It is worked out for every picture: fewer points and rounds are cheaper

## Used in (1, the recipes and the smallest first)
- example "Letters packed with circles that just touch"
