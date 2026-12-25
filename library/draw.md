# draw: Draw
Shelf: Curves

Curves you draw yourself. Select the node and draw on the canvas: a click adds a corner, a click on the first anchor closes the path, Shift + click begins a new one. Drag an anchor to move it and its round grip to bend it (Alt bends one side), double-click an anchor to take it away. Closed paths are filled with "colour", open ones are a line of "width". The drawing is SVG path data in "path", in % of the canvas, so you can paste a path from another program.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- path = "" (text): the drawing as SVG path data, x in % of the width of the canvas and y in % of its height. The pen on the canvas writes it
- colour = [1,1,1] (a list of 3): what closed paths are filled with, and the colour of the line of open ones
- width = 3 (0 to 100): how thick an open path is drawn, in pixels of the canvas. A Curve Style after this gives closed paths a line as well

## Used in
- example "Drawn line: words that run along a line drawn with the pen"
