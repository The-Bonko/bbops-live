# boolean: Boolean
Shelf: Points

Cuts one mesh out of another, joins them, or keeps what they share, with sharp edges where they meet: a title with a tube cut through it, a box with round holes. Both meshes have to be closed solids (a Shape 3D, an Extrude, a Bevel Extrude). It is cooked: a number moved cooks it again in the background, and the one before stays drawn until the new one is there. A mesh from a live node is taken as a still copy.

## In
- a (mesh): the first solid: what is cut, or one of the two to join
- b (mesh): the second solid: what cuts
- every slider with a number, as "p:<name>"

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- writes_cut = "cut" (text): the name of the group of the faces made where the solids cut each other, for the nodes after it ("only" on name). Rename it (say "cut2" for a second one in a chain) or leave it empty to write no group
- op = "subtract" (one of subtract | union | intersect): "subtract": a without b. "union": the two as one, inner walls gone. "intersect": only what lies in both
- hard = 30 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so

## Used in (1, the recipes and the smallest first)
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
