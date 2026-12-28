# meshcolor: Mesh Color
Shelf: Points

Colours the corners of a mesh by a picture or a field wired into "color", read where each corner is: on the canvas (front), by the uv of the mesh, or in space (a Falloff in space, a Noise). Between corners the colour blends, so a Subdivide first gives finer colour. "uv" lays a new place on a picture over the mesh: from the front, from the top, from the side or around a sphere, for a field or a picture read "by uv" after it. With "only" on group it colours the faces of a Mesh Group alone.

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
- uv = "keep" (one of keep | front | top | side | sphere): a new uv: "keep" as it comes in, "front" as the canvas lies, "top" seen from above, "side" from the left, "sphere" around the middle of the canvas
- only = "all" (one of all | group): "all": every face. "group": only the faces a Mesh Group put in the group "bit"
- bit = 1 (1 to 32) [takes no wire] [only when only is group]: which group, 1 to 32 (as a Mesh Group says it)

## Used in
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
