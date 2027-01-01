# copytopoints: Copy to Points
Shelf: Points

Puts the mesh on every point: its triangles once for each point, moved to the point. The mesh is taken as it lies around the middle of the canvas (a Mesh In at x 50, y 50, z 0), so make it there and as large as one copy should be. "align" "normal" stands its up along the normal of the point (out of a Scatter on Surface: upright on the ground, straight out of a wall), "upright" keeps it standing as it is. "spin" turns every copy around its up by a different amount. "by size" makes a copy as large as its point ("base" pixels is the size as made), and "tint" colours it by the colour of the point. It is one mesh again: a Render Mesh draws all copies at once. An Object Pick feels them all as one, or with "copies" "each" every copy by itself. Points into "shape" instead of a mesh are copied the same way: the pattern on every point, out of "points" (a ring of a Point Pattern on every point of a grid), each copy turned, scaled and tinted as a mesh would be, with its number as @copy for a Point Code or a Point Value. Then the mesh is left out.

## In
- mesh (mesh): what is copied: the "mesh" of a Mesh In, around the middle of the canvas
- points (points): where it goes: a Scatter on Surface, a Point Pattern, a simulation
- shape (points): optional: points to copy instead of a mesh (a pattern around the middle of the canvas), out of "points"
- every slider with a number, as "p:<name>"

## Out
- mesh (mesh)
- points (points)

## Sliders (name = start value, range)
- scale = 1 (0 to 20): how large every copy is, against the mesh as it comes in
- align = "normal" (one of normal | upright): "normal": its up along the normal of the point, "upright": standing as it is
- spin = 180 (0 to 180): how far each copy turns around its up, at random, in degrees either way
- bysize = "no" (one of no | yes): "yes": a copy is as large as its point, a point of "base" pixels giving the mesh as made
- base = 3 (0.1 to 100): for "by size": the radius of a point, in pixels, that gives a copy as large as the mesh
- tint = 0 (0 to 1): how much the colour of the point colours the copy: 0 not, 1 fully
- seed = 1 (0 to 99): another seed, another spin

## Used in (4, the recipes and the smallest first)
- example "A pattern on a pattern: a line of points copied onto every point of a grid, each turned and grown where a Falloff passes"
- example "Model baked: two hundred copies of one mushroom, its mesh made once and drawn as triangles"
- example "A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind"
- example "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows"
