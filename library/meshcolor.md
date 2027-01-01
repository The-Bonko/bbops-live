# meshcolor: Mesh Color
Shelf: Points

Colours the corners of a mesh by a picture or a field wired into "color", read where each corner is: on the canvas (front), by the uv of the mesh, or in space (a Falloff in space, a Noise). Between corners the colour blends, so a Subdivide first gives finer colour. "uv" lays a new place on a picture over the mesh: from the front, from the top, from the side, around a sphere or a cylinder, or as a box (every face from the side it faces), for a field or a picture read "by uv" after it. With "only" on group it colours the faces of a Mesh Group alone.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- color (color): the colour: a picture, a Ramp, a Noise. Without it "colour" below
- every slider with a number, as "p:<name>", but bit

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- read = "front" (one of front | uv | space): where "color" is read: "front" where the corner is on the canvas, "uv" by the uv of the mesh (after "uv" below), "space" at its place in space (for a Falloff or Noise in space)
- colour = [1,1,1] (a list of 3): the colour without a wire in "color", or times what comes in
- amount = 1 (0 to 1): how much of the new colour: 0 none, 1 all
- uv = "keep" (one of keep | front | top | side | sphere | cylinder | box): a new uv: "keep" as it comes in, "front" as the canvas lies, "top" seen from above, "side" from the left, "sphere" around the middle of the canvas, "cylinder" around the line up through the middle (as a label on a can), "box" for every face front, top or side, whichever it looks at most (as a crate: no stretching on any side)
- only = "all" (one of all | group | name): "all": every face. "name": only the faces of the group "named" (made by a Mesh Group, or by a node itself: "top" and "side" of a Poly Extrude, "front", "back", "bevel" and "side" of a Bevel Extrude, "cut" of a Boolean, "caps" of a Revolve or Sweep). "group": only those of a group by its number, 1 to 32
- bit = 1 (1 to 32) [takes no wire] [only when only is group]: which group, 1 to 32 (as a Mesh Group says it)
- named = "" (text) [only when only is name]: the name of the group: one a node before it makes (the list) or a Mesh Group wrote

## Used in (4, the recipes and the smallest first)
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
- example "Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes"
- example "A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
