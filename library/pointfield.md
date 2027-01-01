# pointfield: Points to Field
Shelf: Points

Turns points back into pictures that other nodes can read: "density" is how many points are near each place, "velocity" is the speed they have there, and "spread" points away from where they crowd. Wire "spread" into the "force" of a Point Force inside the block and the points push each other apart.

## In
- points (points): the points to count
- every slider with a number, as "p:<name>"

## Out
- density (mono) "mask"
- velocity (vector) "flow"
- spread (vector) "direction"

## Sliders (name = start value, range)
- radius = 12 (2 to 200): how far a point counts, in pixels: larger is smoother and costs more
- gain = 1 (0 to 20): how much one point adds to "density"
- grid = "half" (one of full | half): how fine the pictures are; "half" is cheaper and smooth enough for most uses

## Used in (3, the recipes and the smallest first)
- recipe "Wandering spots"
- example "Veins: points that follow their own trail into veins"
- example "Points with memory: a crowd that makes room"
