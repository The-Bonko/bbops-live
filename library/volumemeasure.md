# volumemeasure: Volume Measure
Shelf: Volume

What a shape is like at each place, as a number from 0 to 1 in its row "density": whether it faces up (snow), is an edge or a fold, lies in a hollow (rust, dirt), how thick it is, how high it lies, how far it is from another shape. The shape itself goes through. Put a Remap or a Ramp behind it with "on: density": to "colour" it paints the shape, in the "b" of a Math in a block it says where the shape grows.

## In
- volume (volume): the shape that is measured
- from (volume): for "distance": the shape the distance is counted from (the shape before it grew). Without one: the shape itself
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- measure = "from above" (one of from above | curvature | hollow | thickness | height | distance | edges): "from above": 1 where the surface faces up, 0.5 on a wall, 0 underneath. "curvature": 0.5 where it is flat, towards 1 on edges and points, towards 0 in folds. "hollow": 1 deep in a hole or a corner, 0 in the open. "thickness": 1 where the shape is thick, less where it is a thin sheet or a tip. "height": 0 at the bottom of the canvas, 1 at the top. "distance": 0 on the shape in "from", 1 at "radius" away from it. "edges": 0 on a flat side and in a fold, 1 on the edge of a right angle and more on a sharper one (clamped at 1): into "mask" of a Volume Combine on subtract it cuts only the edges (Edge Damage)
- radius = 3 (0.1 to 100): how far around a place it looks, in % of the canvas height: the size of the edges, holes and sheets it finds, and for "distance" how far away gives 1

## Used in
- example "Reaction: two substances that grow shells inside shells"
- example "Sponge: the same reaction from many specks"
