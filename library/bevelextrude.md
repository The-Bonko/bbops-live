# bevelextrude: Bevel Extrude
Shelf: Points

Makes curves a solid with a round bevel on both faces, as a title in Cinema 4D: an SVG logo, the outlines of a Trace of a Text, or any shape of Curves. The outlines are moved inwards along their corners in rows of a quarter circle; where the bevel is wider than the narrowest part of a letter it breaks, as it does there. It is cooked in the background; the result is a closed solid for a Boolean.

## In
- curves (curves): the closed shapes to extrude: holes stay holes
- every slider with a number, as "p:<name>", but rough, metal

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- writes_front = "front" (text): the name of the group of the face towards you, for the nodes after it ("only" on name). Rename it (say "front2" for a second one in a chain) or leave it empty to write no group
- writes_back = "back" (text): the name of the group of the face away from you, for the nodes after it ("only" on name). Rename it (say "back2" for a second one in a chain) or leave it empty to write no group
- writes_bevel = "bevel" (text): the name of the group of the round bevel between the faces and the sides, for the nodes after it ("only" on name). Rename it (say "bevel2" for a second one in a chain) or leave it empty to write no group
- writes_side = "side" (text): the name of the group of the walls it makes, for the nodes after it ("only" on name). Rename it (say "side2" for a second one in a chain) or leave it empty to write no group
- depth = 10 (0.1 to 200): how deep it is, in % of the canvas height
- bevel = 1.2 (0 to 50): how wide the round of the bevel is, in % of the canvas height: 0 is a straight edge
- rows = 4 (1 to 24): how many rows the round of the bevel has: more is rounder
- colour = [0.85,0.85,0.85] (a list of 3): its colour
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what it is made of: the highlight of clay, soft plastic, chrome or glass for a Shade behind the Render Mesh. "own" gives it sliders of its own
- rough = 0.4 (0.05 to 1) [takes no wire] [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull
- metal = 0 (0 to 1) [takes no wire] [only when material is own]: for "own": how much of a metal it is
- hard = 30 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so

## Used in (1, the recipes and the smallest first)
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
