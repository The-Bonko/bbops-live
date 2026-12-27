# scatteronsurface: Scatter on Surface
Shelf: Points

Spreads points over the surface of a mesh: as many on a part as it is large, each with the normal of the surface where it lies and its colour. Wire a field into "density" for many where it is 1 and none where it is 0, read where the point lies: seen from above (map "top": x and depth of the world on the canvas), from the front, or by the uv of the model. "up" keeps only the places that face up (1: only flat ground), for grass and trees on the land and not on walls. Put a Copy to Points behind it to stand a model on every point.

## In
- mesh (mesh): the surface: the "mesh" of a Mesh In
- density (mono) "mask": where more fall: 1 as many as "count" gives, 0 none. Read where each point lies, by "map"
- every slider with a number, as "p:<name>", but count

## Out
- out (points)

## Sliders (name = start value, range)
- count = 2000 (1 to 1048576) [takes no wire]: how many points try a place on the surface
- size = 3 (0.5 to 100): radius of a point, in pixels
- colours = "surface" (one of surface | own): "surface": the colour of the material where it lies, "own": "colour" for all
- colour = [1,1,1] (a list of 3): for "own": the colour of every point; for "surface": times this
- map = "top" (one of top | front | uv): where "density" is read: "top" as if seen from above (the canvas is the ground, its top is far away), "front" where the point is on the canvas, "uv" by the uv of the model (the picture of its material)
- up = 0 (0 to 1): only where the surface faces up: 0 everywhere, 0.7 not on slopes steeper than about 45 degrees, 1 only flat ground
- on = "" (text): only on this object of the model, or this group of the file (its name as in the file, not upper or lower case); empty is all of it
- seed = 1 (0 to 99): another seed, other places

## Used in
- example "A forest on the island: points on the land, a tree on every point"
- example "Walk on the island: click the lighthouse, the houses and the boat"
- example "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows"
