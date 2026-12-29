# revolve: Revolve
Shelf: Points

Turns a profile of curves around an upright axis into a solid: a vase, a bottle, a ring, a chess piece. The profile is drawn on one side of the axis; a closed one makes a solid, an open one that starts and ends on the axis too. Turned less than all the way round, a closed profile gets its two ends filled. It is cooked in the background.

## In
- curves (curves): the profile: the shape of half the outline, beside the axis
- every slider with a number, as "p:<name>", but rough, metal

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- writes_caps = "caps" (text): the name of the group of the caps on the ends, for the nodes after it ("only" on name). Rename it (say "caps2" for a second one in a chain) or leave it empty to write no group
- axis = 50 (-100 to 200): where the upright axis stands, in % of the canvas width
- angle = 360 (1 to 360): how far it turns, in degrees
- steps = 64 (3 to 512): in how many steps it turns: more is rounder
- colour = [0.85,0.85,0.85] (a list of 3): its colour
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what it is made of: the highlight of clay, soft plastic, chrome or glass for a Shade behind the Render Mesh. "own" gives it sliders of its own
- rough = 0.4 (0.05 to 1) [takes no wire] [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull
- metal = 0 (0 to 1) [takes no wire] [only when material is own]: for "own": how much of a metal it is
- hard = 30 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so
