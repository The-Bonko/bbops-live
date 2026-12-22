# pointnormal: Point Normal
Shelf: Points

Gives every point a normal: the way it faces "outwards". A Point Effector can then push points along it ("along: normal"). "height" reads the slope of a picture at the point (a Noise as a relief: the normal leans away from where it is high), "from a place" faces away from a place, "velocity" faces the way the point moves, "direction" is one way for all. A Point Pattern in space and Points on Edge already give a normal; this node replaces it.

## In
- points (points): the points that get a normal
- height (mono): for "height": a picture read as a relief, white is high
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- from = "height" (one of height | from a place | velocity | direction): what the normal is made of
- relief = 100 (-1000 to 1000): for "height": how high white is, in pixels: more leans the normals further
- x = 50 (0 to 100): the place, in % of the canvas width
- y = 50 (0 to 100): the place, in % of the canvas height
- z = 0 (-300 to 300): how far towards you the place lies, in % of the canvas height
- dx = 0 (-1 to 1): to the right
- dy = -1 (-1 to 1): downwards (-1 is up)
- dz = 0 (-1 to 1): towards you
