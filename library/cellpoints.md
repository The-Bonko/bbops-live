# cellpoints: Cells to Points
Shelf: Points

Gives every cell of a pattern a point in its middle, as large as the cell. The points are like any others: draw something on each of them, or wire them into a Points Begin (with "number" on "as source") so the cells fall, blow away and come back. A Render Cells after that draws the pieces of the picture on them. The point carries the number of its cell as "id".

## In
- cells (cells): the "cells" of a Tile Pattern, a Cellular Noise, a Cracks or a Line Pattern. Nothing wired: the whole canvas is one cell
- colour (color): a picture that gives every point the colour it has in the middle of the cell
- mask (mono): which cells get a point: those where it is above 0.5 in the middle, or anywhere in the cell (see "keep")
- every slider with a number, as "p:<name>", but look

## Out
- out (points)

## Sliders (name = start value, range)
- look = 8192 (16 to 65536) [takes no wire]: in how many squares of the canvas it looks for a cell. More finds smaller cells: raise it when cells are left out
- margin = 300 (0 to 4000): how far outside the canvas it looks as well, in pixels: a cell that is only partly in sight can have its middle out there
- size = 1 (0 to 10): how large the points are: 1 is as large as the cell
- keep = "middle" (one of middle | any part): which cells the mask keeps: those whose middle is in it, or every cell that has any part in it. "any part" with the letters of a Text as the mask and a Render Cells with those letters as its "source" cuts the letters themselves into pieces: the outer edge of every piece is the edge of the letter, as sharp as the letter

## Used in
- recipe "A floor that falls where you click"
- recipe "Letters that break where you click"
- recipe "A picture that breaks into pieces"
- recipe "Glass that breaks and falls"
- example "Cracks: break through a palette of glass"
- example "A photo that cracks and falls in a heap of shards"
