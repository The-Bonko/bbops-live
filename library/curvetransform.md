# curvetransform: Curve Transform
Shelf: Curves

Moves, turns and scales curves. They stay lines, so nothing gets soft. "around" says which middle they turn around: that of the canvas, of everything together, or each shape its own.

## In
- curves (curves): the curves to work on
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- around = "canvas" (one of canvas | all | each shape): the middle it turns and scales around
- x = 0 (-100 to 100): move, in % of the canvas width
- y = 0 (-100 to 100): move, in % of the canvas height
- turn = 0 (-3600 to 3600): degrees
- scale = 1 (0 to 20): 2 is twice as large

## Used in
- example "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
