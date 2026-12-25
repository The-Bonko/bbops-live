# svgin: SVG In
Shelf: Curves

An SVG file as curves, with its own fills and lines: a logo, an icon, a drawing. Text in the file has to be turned into outlines first; pictures, masks and filters are left out and a gradient becomes its first colour.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- src = "" (text): the address of an SVG file, or choose a file
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- size = 60 (0 to 400): height of the drawing, in % of the canvas height
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit
- fit = "fill" (one of fill | size): "fill" is as large as fits in the mask. "size" uses "size", in % of the height of the mask

## Used in
- example "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
- example "Curves: soft edges that are worked out from the path, not blurred"
