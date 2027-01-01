# branches: Branches
Shelf: Points

Grows a branching structure from a seed, as tubes in 3D: a first branch, branches on it, branches on those, "levels" deep. Each level has "count" branches that leave at "angle", turned around their parent one after the other; the last grows on from its end. "wander" bends every branch a little at random, "gravity" pulls it down (below 0: up), "taper" makes it thinner towards its end, "scale" makes each level shorter than the one before. Out of "mesh" the tubes, in groups by level: stem (the first), limbs, tips (the last); uv goes around (u) and along each branch (v). Out of "points" a leaf on the outer part of every branch of the last level: wire it into a Copy to Points with "align" normal and "by size" yes, and a small mesh (a flat Shape 3D) grows on each. One node for trees, coral, roots, lightning and veins: its presets in the library show how. The same seed grows the same, everywhere. It is cooked: a number moved grows it again in the background, and the one before stays drawn until the new one is there.

## In
- nothing
- every slider with a number, as "p:<name>", but rough, metal

## Out
- mesh (mesh)
- points (points)

## Sliders (name = start value, range)
- levels = 4 (1 to 8): how many times it branches: 1 is one branch, 4 a branch with branches with branches with branches
- count = 3 (1 to 8): how many branches grow on each branch; the last of them grows on from its end
- angle = 38 (0 to 180): how far a branch turns away from the one it grows on, in degrees
- gravity = 0.1 (-2 to 2): how much every branch bends down as it grows; below 0 it bends up
- taper = 0.55 (0 to 0.98): how much thinner a branch gets towards its end: 0 as thick all along, near 1 to a point
- seed = 1 (0 to 999): another seed, another growth: every number of the growth follows from it, the same everywhere
- length = 36 (0.5 to 400): how long the first branch is, in % of the canvas height
- scale = 0.62 (0.05 to 1.5): how long each level is, times the one before it
- radius = 2.2 (0.02 to 40): how thick the first branch is where it starts, in % of the canvas height; a branch starts as thick as its parent where it leaves it (times 0.8)
- sides = 7 (3 to 32): how many corners a tube has around: few is low-poly, more is round
- segments = 8 (2 to 32): how many pieces the first branch is made of (each level a fifth fewer): more follows "wander" and "gravity" more smoothly
- wander = 0.25 (0 to 3): how much every piece of a branch turns at random: 0 straight, 1 crooked, more jagged (lightning)
- start = 0.35 (0 to 0.95): where along a branch its branches begin, from its start (0) to its end (1)
- direction = "up" (one of up | down | left | right | towards you | away): which way the first branch grows: up (a tree, coral), down (roots, lightning), or another way
- plane = "space" (one of space | flat): "space": the branches go every way around. "flat": all of it in the plane of the canvas (veins, lightning seen from the front)
- x = 50 (-100 to 200): where the first branch starts, in % of the canvas width
- y = 80 (-100 to 200): in % of the canvas height (0 the top)
- z = 0 (-400 to 400): in % of the canvas height, above 0 towards you
- leaves = 6 (0 to 64): how many leaves (points out of "points") sit on every branch of the last level, along its outer part
- leafsize = 6 (0.1 to 100): how large a leaf is, in pixels (the size of its point, for a Copy to Points with "by size")
- leafcolour = [0.45,0.72,0.28] (a list of 3): the colour of the leaf points, a little lighter or darker each (for "tint" of a Copy to Points)
- colour = [0.85,0.85,0.85] (a list of 3): its colour
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what it is made of: the highlight of clay, soft plastic, chrome or glass for a Shade behind the Render Mesh. "own" gives it sliders of its own
- rough = 0.4 (0.05 to 1) [takes no wire] [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull
- metal = 0 (0 to 1) [takes no wire] [only when material is own]: for "own": how much of a metal it is
- tipcolour = [0.85,0.85,0.85] (a list of 3): the colour of the last level: the tubes go from "colour" at the first level to this at the last
- writes_stem = "stem" (text): the name of the group of the first branch, where it all starts (level 1), for the nodes after it ("only" on name). Rename it (say "stem2" for a second one in a chain) or leave it empty to write no group
- writes_limbs = "limbs" (text): the name of the group of the branches between the first and the last level, for the nodes after it ("only" on name). Rename it (say "limbs2" for a second one in a chain) or leave it empty to write no group
- writes_tips = "tips" (text): the name of the group of the branches of the last level, the finest, for the nodes after it ("only" on name). Rename it (say "tips2" for a second one in a chain) or leave it empty to write no group
- hard = 80 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so

## Used in (1, the recipes and the smallest first)
- example "A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind"
