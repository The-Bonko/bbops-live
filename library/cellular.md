# cellular: Cellular Noise
Shelf: Generate

Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type" says. "edge" is 0 on the borders between cells, "id" is a different number for every cell; a cell keeps its number when the points move. "distance" is how far the border is, in pixels, negative inside, so lines drawn with it are equally wide everywhere, and "centre" is where the point of the cell is on the canvas (0 to 1, as the "pos" of a Pointer). "cells" is all of that on one wire, for a Cell Stagger or a Cell Transform.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (mono)
- edge (mono)
- id (mono) "id"
- distance (mono)
- centre (vector)
- cells (cells)

## Sliders (name = start value, range)
- scale = 120 (8 to 800): the size of a cell, in pixels (or in % of the canvas: "unit")
- unit = "pixels" (one of pixels | %): what "scale" counts in: pixels, or % of the shorter side of the canvas (the height of a wide one, the width of a phone in portrait), so it looks the same on every canvas (1 is about 11 pixels on a canvas of 1920 by 1080)
- jitter = 1 (0 to 1): 0 puts the points on a grid, 1 spreads them freely
- type = "F1" (one of F1 | F2 | F2 - F1): what "out" gives: "F1" is the distance to the nearest point, "F2" to the second nearest, "F2 - F1" is how much further that one is: 0 on the borders, so it draws cracks and nets
- metric = "euclidean" (one of euclidean | manhattan | chebyshev): how the distance is measured: "euclidean" is straight through (round cells), "manhattan" along x and y, as through the streets of a city (diamonds), "chebyshev" the longer of the two (squares)
- seed = 0 (0 to 99): another seed is another pattern
- speed = 0 (-3 to 3): the points wander around in their cells, in rounds per second: 0.25 is back where it began after 4 seconds, without a jump
- phase = 0 (-100 to 100): where in their round the points are: 1 is all the way round. For keys or a wire, to move them by hand

## Used in
- recipe "A mosaic"
- recipe "Letters that break where you click"
- recipe "A picture that breaks into pieces"
- recipe "A blind that turns to another picture"
- example "Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them"
- example "Auto levels: a pattern that runs above 1, stretched to 0 and 1 by its own darkest and brightest"
