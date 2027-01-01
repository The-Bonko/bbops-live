# outline: Outline
Shelf: Light

Draws lines where a picture with a depth has an edge: the outline of a shape against what is behind it (from the depth), creases where the surface turns sharply (from the normal), and where one object meets another (from the id). Wire the picture into source and the depth of the same surface into depth; normal and id are optional. For a viewport that reads well, and for ink, toon or technical looks. "lines" gives the lines alone, white on black.

## In
- source (color): the picture to draw the lines on: a Shade, a Render Mesh, anything with the same depth. Nothing wired: the lines on white
- depth (mono): how far the surface is, in pixels: the depth of a Render Mesh, a Render Points, a Volume Surface or a Shade
- normal (color): which way the surface faces (the normal of a Render Mesh, a Render Points or a Volume Surface): lines on its creases too
- id (mono): a number per object (the id of a Render Mesh): a line where one meets another
- every slider with a number, as "p:<name>"

## Out
- out (color)
- lines (mono) "lines"

## Sliders (name = start value, range)
- width = 2 (0.5 to 20): how wide the lines are, in pixels
- colour = [0.05,0.05,0.06] (a list of 3): the colour of the lines
- outline = 1 (0 to 4): how readily the depth makes a line: at the outline of a shape, and where one stands in front of another. 0 is none
- crease = 1 (0 to 4): with a normal wired: how readily a sharp turn of the surface makes a line. 0 is none, more draws softer creases too
- amount = 1 (0 to 1): how strongly the lines cover the picture

## Used in (1, the recipes and the smallest first)
- example "Outline and Screen AO: soft shapes in ink, their folds darkened from the depth alone"
