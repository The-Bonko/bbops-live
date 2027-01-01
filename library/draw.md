# draw: Draw
Shelf: Curves

Curves you draw yourself. Select the node and draw on the canvas: a click adds a sharp point, a drag a smooth one, a click on the first point closes the path, Shift + click or Esc begins a new one. Click an end of an open line to go on from there; while drawing, click an end of another line to join the two. Click a point to choose its kind here in the parameters: smooth (handles in one line), corner (each handle on its own) or sharp (no handles); or cut the line there, or delete it (also the Delete key). Double-click or Alt + click swaps sharp and smooth, Alt + drag on a handle moves that one only. Closed paths are filled with "colour", open ones are a line of "width". The drawing is SVG path data in "path", in % of the canvas, so you can paste a path from another program.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- path = "" (text): the drawing as SVG path data, x in % of the width of the canvas and y in % of its height. The pen on the canvas writes it
- colour = [1,1,1] (a list of 3): what closed paths are filled with, and the colour of the line of open ones
- width = 3 (0 to 100): how thick an open path is drawn, in pixels of the canvas. A Curve Style after this gives closed paths a line as well

## Used in (1, the recipes and the smallest first)
- example "Drawn line: words that run along a line drawn with the pen"
