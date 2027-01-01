# volumerepeat: Volume Repeat
Shelf: Volume

One solid, many times: in a grid, round a ring, or mirrored. Nothing is copied, so a hundred copies cost what a few do. Every copy can have its own size, turn and colour (tab Vary), a picture in "falloff" sets the size of each copy by where it stands, and with "smooth" neighbours melt into each other. Put the shape in the middle of the pattern ("x", "y", "z": the middle of the canvas at first), and keep the copies about within their gap: a copy much larger than that is cut off. Behind it a Volume Surface and a Shade, or a Studio Look.

## In
- volume (volume): the solid that is repeated
- falloff (mono): how large each copy is, read where that copy stands: 1 is as it is, 0 is gone. A Falloff, a Ramp or a noise
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- mode = "grid" (one of grid | ring | mirror): "grid": rows and columns, and layers in depth. "ring": round a circle. "mirror": the shape and its mirror image
- columns = 3 (1 to 100): how many copies from left to right
- rows = 1 (1 to 100): how many copies from top to bottom
- layers = 1 (1 to 100): how many copies from front to back
- gapX = 30 (0.1 to 400): how far the copies are apart from left to right, in % of the canvas height
- gapY = 30 (0.1 to 400): the same from top to bottom
- gapZ = 30 (0.1 to 400): the same from front to back
- endless = "off" (one of off | x | xz | xy | xyz): along which axes the grid never ends: "xz" is a floor of copies to the horizon, "xyz" fills all of space. The count along such an axis is not used. It costs the same as a few copies: a place only asks the cells nearest to it. Every cell keeps its own number for "vary" and for the row "id"
- count = 8 (1 to 200): how many copies round the ring
- radius = 30 (0 to 400): how large the ring is, in % of the canvas height
- plane = "flat" (one of flat | upright): "flat": a ring in the canvas, as a clock. "upright": a ring that lies down, as a carousel
- face = "along" (one of along | same): "along": every copy turns with the ring, as the numbers of a clock that all point outwards. "same": they all stand as the shape does
- across = "x" (one of x | y | z | xy | xz | xyz): mirrored from left to right (x), from top to bottom (y), from front to back (z), or several of those
- smooth = 0 (0 to 400): how wide the rounded join between neighbours is, in pixels: copies that touch melt into each other
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- varySize = 0 (0 to 1): how much the size differs from copy to copy
- varyTurn = 0 (0 to 360): how far every copy is turned its own way, in degrees
- varyPlace = 0 (0 to 200): how far every copy is moved from its place, each its own way, in % of the canvas height. Keep it well below the gap, or a copy is cut off where its cell ends
- varyColour = 0 (0 to 1): how much of "tint" every copy gets: each its own share. The shape needs a colour of its own
- tint = [0.231,0.357,1] (a list of 3): the colour for "vary color"
- seed = 0 (0 to 1000): another number is another variation

## Used in (3, the recipes and the smallest first)
- example "Mushrooms: a shape written as code"
- example "Endless: one block repeated to the horizon, each cell its own size, turn and colour"
- example "Melting grid: one ball, repeated"
