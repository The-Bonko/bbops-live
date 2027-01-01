# shape: Shape
Shelf: Generate
Write "version": 2 beside its "type"

A circle, box, ring, line, polygon, star, cross or gear on the canvas. "out" is the shape itself (1 inside), "distance" is how far every place is from its edge, in pixels, negative inside, "curves" is the same shape as a line, for the Curves nodes. Place and size are parts of the canvas, so it keeps its proportions on every screen.

## In
- pos (vector): where the middle is, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y
- every slider with a number, as "p:<name>"

## Out
- out (mono) "mask"
- distance (mono) "distance"
- curves (curves)

## Sliders (name = start value, range)
- shape = "circle" (one of circle | box | ring | line | polygon | star | cross | gear): which shape. "polygon", "star" and "gear" have as many corners, points or teeth as "points" says
- points = 6 (3 to 64) [only when shape is polygon or star or gear]: how many corners, points or teeth: 3 is a triangle, 6 a hexagon
- depth = 0.5 (0 to 1) [only when shape is star or cross or gear]: how deep it is cut in: high gives a thin star, thin arms or long teeth
- hole = 0.4 (0 to 0.95) [only when shape is gear]: how large the hole in the middle of a gear is
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- width = 40 (0 to 200): in % of the canvas height
- height = 40 (0 to 200): in % of the canvas height
- turn = 0 (-180 to 180): degrees
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit
- fit = "size" (one of size | fill): "size" uses width and height, in % of the height of the mask. "fill" is as large as the mask, a panel behind what stands in it
- round = 0 (0 to 1): rounds the corners
- line = 12 (0.5 to 200): thickness of a ring or line, in pixels
- edge = 1 (0.5 to 200): softness of the edge, in pixels: 1 is as sharp as the screen, also after a Transform that makes it larger

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (60, the recipes and the smallest first)
- recipe "Something that breathes"
- recipe "Smoke that rises"
- recipe "Rings that travel outwards"
- recipe "Steer with the keys"
- recipe "Something that follows the mouse"
- recipe "A trail behind the mouse"
- recipe "Smoke from the mouse"
- recipe "Scroll turns it"
- recipe "Roll it by tilting"
- recipe "A button that reacts"
- recipe "A click that changes it"
- recipe "A key that lights it up"
- and 48 more
