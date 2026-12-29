# sweep: Sweep
Shelf: Points

Carries a profile of curves along a path of curves: a tube along a line, a neon sign from a handwritten word, a ribbon that twists. The profile is taken around its own middle; the path lies in the plane of the canvas. A closed path makes a ring; an open one gets its two ends filled. It is cooked in the background.

## In
- profile (curves): the shape that is carried: its closed outlines, around their own middle
- path (curves): the way it goes: the first path of these curves
- every slider with a number, as "p:<name>", but rough, metal

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- writes_caps = "caps" (text): the name of the group of the caps on the ends, for the nodes after it ("only" on name). Rename it (say "caps2" for a second one in a chain) or leave it empty to write no group
- size = 1 (0 to 20): how large the profile is: 1 as it is drawn
- twist = 0 (-3600 to 3600): how far it turns around the path from start to end, in degrees
- end = 1 (0 to 10): how large it is at the end, times its size at the start
- colour = [0.85,0.85,0.85] (a list of 3): its colour
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what it is made of: the highlight of clay, soft plastic, chrome or glass for a Shade behind the Render Mesh. "own" gives it sliders of its own
- rough = 0.4 (0.05 to 1) [takes no wire] [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull
- metal = 0 (0 to 1) [takes no wire] [only when material is own]: for "own": how much of a metal it is
- hard = 30 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so
