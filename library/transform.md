# transform: Transform
Shelf: Filter

Moves, turns and scales the input around the middle of the canvas. A volume (a Shape 3D, an Extrude, a Mesh In) too: then it moves, turns and scales it in space, around the middle of the canvas, and has "z", "spin" and "tilt" besides. And Points: every point goes along, with its home, its speed and its turn, and "z", "spin" and "tilt" move and turn them in space (a tilt of 90 lays a flat grid down on the floor).

## In
- source (any): what to move
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- x = 0 (-100 to 100): move, in % of the canvas width
- y = 0 (-100 to 100): move, in % of the canvas height
- turn = 0 (-180 to 180): degrees. A volume: in the plane of the canvas
- scale = 1 (0.05 to 5): 2 is twice as large
- z = 0 (-400 to 400): a volume or points: move towards you (above 0) or away, in % of the canvas height
- spin = 0 (-180 to 180): a volume or points: turn around the upright axis, in degrees
- tilt = 0 (-180 to 180): a volume or points: tilt forwards or backwards, in degrees

## Used in
- example "Feedback in a block: a square that repeats itself into a tunnel"
- example "Point Tracker and Corner Pin: a poster that sticks to a wall that moves"
- example "A slit-scan in space: a block of moments, cut at a slant"
