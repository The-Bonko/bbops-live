# polyextrude: Poly Extrude
Shelf: Points

Pushes every face of the mesh out along the way it faces, with walls around it: the panels of a sci-fi box, a title whose faces pulse, a sphere that grows spikes on a sound. "inset" makes the face smaller before it goes out, "twist" turns it. Wire a Falloff, a Noise or any mask into "amount" for more where it is light (read at the middle of every face), or a sound into "distance" itself. With "only" on name it works on the faces of one group alone. A quad (two triangles) goes out as one face, and its roof is a quad again. The faces it makes are groups of their own: "top" (the roofs) and "side" (the walls), so a second Poly Extrude on group "top" goes on from the roofs, and a third from those: a tower, a greeble. Their names are under Writes groups: rename them ("top2" for a second one) or empty one to write none.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- amount (mono) "mask": how far each face goes, as a part of "distance": read at its middle (1 fully, 0 not). It also scales inset and twist
- insets (mono) "mask": how much of "inset" each face gets, read at its middle: a Falloff, a Noise, a Falloff in space with a volume
- twists (mono) "mask": how much of "twist" each face gets, read at its middle
- every slider with a number, as "p:<name>", but bit

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- distance = 5 (-100 to 100): how far the faces go out, in % of the canvas height; below 0 they go in
- inset = 0 (0 to 1): how much smaller the face gets towards its middle before it goes out: 0 as large, 1 a point
- twist = 0 (-360 to 360): how far the face turns around the way it faces, in degrees
- only = "all" (one of all | group | name): "all": every face. "name": only the faces of the group "named" (made by a Mesh Group, or by a node itself: "top" and "side" of a Poly Extrude, "front", "back", "bevel" and "side" of a Bevel Extrude, "cut" of a Boolean, "caps" of a Revolve or Sweep). "group": only those of a group by its number, 1 to 32
- bit = 1 (1 to 32) [takes no wire] [only when only is group]: which group, 1 to 32 (as a Mesh Group says it)
- named = "" (text) [only when only is name]: the name of the group: one a node before it makes (the list) or a Mesh Group wrote
- writes_top = "top" (text): the name of the group of the roofs it pushes out, for the nodes after it ("only" on name). Rename it (say "top2" for a second one in a chain) or leave it empty to write no group
- writes_side = "side" (text): the name of the group of the walls it makes, for the nodes after it ("only" on name). Rename it (say "side2" for a second one in a chain) or leave it empty to write no group

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"numbers":"kept"}

## Used in (5, the recipes and the smallest first)
- example "Viewport Look: a tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group"
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
- example "Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes"
- example "A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
