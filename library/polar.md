# polar: Polar
Shelf: Filter

"unwrap" lays a ring of the input out as a rectangle (the angle runs along the width, the distance from the middle up the height, so the bottom of the picture is the middle of the ring); "wrap" bends a rectangle into a ring. "radius" is the size of the ring.

## In
- source (any): what to bend
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- mode = "wrap" (one of wrap | unwrap): a rectangle into a ring, or a ring into a rectangle
- x = 50 (0 to 100): the middle, in % of the canvas width
- y = 50 (0 to 100): the middle, in % of the canvas height
- radius = 50 (1 to 200): the size of the ring, in % of the canvas height

## Used in (1, the recipes and the smallest first)
- example "Music as the grooves of a record"
