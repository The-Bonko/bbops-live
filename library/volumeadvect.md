# volumeadvect: Volume Advect
Shelf: Volume

Moves a volume along a speed: a little at a time, 1/60 s of it. Made for a block that keeps a volume (Block Begin and Block End): there it moves on at every step, so a shape sinks, drifts off or follows a field, and smoke is carried along. "x", "y" and "z" are one speed everywhere; "velocity" is a speed that differs per place: a Vector picture (a Noise "flow") pushes sideways on the canvas, a volume gives its own speed (the smoke of a Smoke 3D). Outside a block it only shifts the volume a hair. Put a Cache before a picture in "velocity": the block asks it at every cell.

## In
- volume (volume): the volume that is moved
- velocity (vector): a speed that differs per place: a Vector picture (x and y on the canvas), or a volume with a speed of its own
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- x = 0 (-400 to 400): how fast it goes to the right, in % of the canvas height a second
- y = 0 (-400 to 400): how fast it goes down, in % of the canvas height a second (below 0: up)
- z = 0 (-400 to 400): how fast it comes towards you, in % of the canvas height a second
- strength = 10 (-1000 to 1000): how much of "velocity" counts: for a Vector picture 1 in the picture is this many % of the canvas height a second; for a volume 1 is its own speed

## Used in (1, the recipes and the smallest first)
- example "Drift: a letter that is carried off on a flow"
