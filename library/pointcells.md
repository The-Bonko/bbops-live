# pointcells: Point Cells
Shelf: Points

Cells from your own points: every place joins the point that is nearest, so each point gets a piece of the canvas, and the pieces move with the points. Wire in the points of a tracker, a Pointer, a Text, a Scatter or a simulation. It gives what a Cellular Noise gives, so the same nodes go behind it: "cells" into a Cell Transform or a Cell Stagger, "distance" (how far the border is, in pixels, negative inside) for lines that are equally wide everywhere, "id" a number per cell that stays with its point, "centre" where the point is (0 to 1, as the "pos" of a Pointer) and "colour", the colour of the point over its whole cell. "out" runs from 0 at the point to 1 at the border. Points are seen flat, as they lie on the canvas; a point of size 0 has no cell.

## In
- points (points): the points that each get a cell
- every slider with a number, as "p:<name>"

## Out
- out (mono)
- id (mono) "id"
- distance (mono) "distance"
- centre (vector)
- colour (color)
- cells (cells)

## Sliders (name = start value, range)
- reach = 0 (0 to 2000): how far a cell reaches from its point, in pixels: lower gives round cells with room between them, as bubbles. 0 is no end: the cells fill the canvas
- seed = 0 (0 to 99): another seed gives every cell another "id"
- grid = "half" (one of full | half | quarter): how fine it looks for the nearest point. The borders are sharp at any choice; a coarser grid only shows where three cells meet, and joins points that lie in one of its cells

## Used in (2, the recipes and the smallest first)
- recipe "Glass that follows its points"
- example "Neighbours: every letter has its own piece of ground"
