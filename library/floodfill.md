# floodfill: Flood Fill
Shelf: Filter

Finds the islands of a mask: every patch that hangs together, across and up and down, is one, as every letter of a title, every blob of a thresholded noise or every stone of a photo. "out" gives each island a colour of its own, "id" a number from 0 to 1, "gradient" a slope across its box at the angle you choose. "size" is how wide and high the box of the island is in pixels, "centre" where its middle is (0 to 1, as the "pos" of a Pointer), "place" where you are inside the box (0 to 1), "distance" how far its edge is (pixels, negative inside). "cells" is all of that on one wire: into a Cell Transform every island gets its own picture, or turns and falls by itself; into a Cell Stagger each starts at its own moment. A shape that winds a lot (a spiral) needs more "rounds"; one that is not done shows as pieces.

## In
- source (mono): the mask whose islands it finds: a Text, a Shape, a thresholded Noise, a Tile Pattern
- every slider with a number, as "p:<name>"

## Out
- out (color)
- id (mono) "id"
- gradient (mono)
- size (vector)
- centre (vector)
- place (vector)
- distance (mono) "distance"
- cells (cells)

## Sliders (name = start value, range)
- level = 0.5 (0.01 to 1): from what brightness the mask counts: lower takes in more of soft edges, higher splits islands that touch softly
- angle = 0 (-180 to 180): "gradient": the direction it rises in, in degrees (0 is from left to right)
- vary = 0 (0 to 1): "gradient": how much the direction differs per island: 1 is any direction
- seed = 0 (0 to 99): another seed gives every island another "id", colour and direction
- rounds = "6" (one of 1 | 2 | 3 | 4 | 6 | 8 | 12): how often it goes over the islands: each round reaches around one more bend of a shape. 6 is enough for letters and the islands of a noise, a spiral or a maze needs more
- grid = "half" (one of full | half | quarter): how fine it looks: "half" has a cell for every 2 by 2 pixels of the grid. Islands that are closer than a cell may join; the edges of "out" stay as sharp as the mask

## Used in (2, the recipes and the smallest first)
- recipe "Colour that spreads from shapes"
- example "Flood stones: the islands of a thresholded noise, each with a gradient and a colour of its own"
