# volumefold: Volume Fold
Shelf: Volume

Folds space into itself before the shape is asked: mirrored, moved, turned and made larger, again and again, so one ball becomes a crystal, a box a fractal of rooms and a torus a knot of rings. Wire a Shape 3D or an Extrude into it and put it in the middle of the fold ("x", "y", "z"). "shift" and the turns are the same for every fold, so one slider changes all of it at once: drive them and it unfolds. Every fold costs a few lines per step of every ray, and stays sharp: behind it a Volume Surface and a Shade, as for any solid.

## In
- volume (volume): the solid that is folded: a ball, a box, a torus or a few of them in a Volume Combine
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- mirror = "box" (one of box | tetra | kaleidoscope): how each fold mirrors. "box": onto the positive side of every axis, as a crystal. "tetra": over the three planes of a tetrahedron, a Sierpinski kind. "kaleidoscope": in wedges around the upright axis, and up and down
- folds = 3 (0 to 12): how often space is folded. Every fold doubles what you see, and costs a little per step of a ray
- wedges = 6 (1 to 24): for "kaleidoscope": in how many wedges each fold cuts the turn around the upright axis
- shiftX = 12 (-200 to 200): how far every fold moves the place to the right, in % of the canvas height: the space between the copies
- shiftY = 12 (-200 to 200): the same, upwards
- shiftZ = 12 (-200 to 200): the same, towards you
- turn = 20 (-180 to 180): how far every fold turns around the upright axis, in degrees
- tilt = 10 (-180 to 180): how far every fold turns forwards, in degrees
- roll = 0 (-180 to 180): how far every fold turns in the plane of the canvas, in degrees
- scale = 1.3 (1 to 3): how much larger every fold makes the place, so each copy is smaller than the one before it: 1 keeps them all the same size
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas

## Used in (1, the recipes and the smallest first)
- example "Volume Fold: a ball and a ring folded into a crystal that slowly unfolds"
