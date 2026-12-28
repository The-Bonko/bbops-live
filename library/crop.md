# crop: Crop
Shelf: Filter

Keeps a rectangle of the input and clears the rest. "edge" softens the sides.

## In
- source (any): what to cut
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- x = 50 (0 to 100): the middle of the rectangle, in % of the canvas width
- y = 50 (0 to 100): the middle of the rectangle, in % of the canvas height
- width = 60 (0 to 200): in % of the canvas width
- height = 60 (0 to 200): in % of the canvas height
- edge = 1 (0 to 100): how soft the sides are

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}
