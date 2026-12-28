# polyextrude: Poly Extrude
Shelf: Points

Pushes every face of the mesh out along the way it faces, with walls around it: the panels of a sci-fi box, a title whose faces pulse, a sphere that grows spikes on a sound. "inset" makes the face smaller before it goes out, "twist" turns it. Wire a Falloff, a Noise or any mask into "amount" for more where it is light (read at the middle of every face), or a sound into "distance" itself. With "only" on group it works on the faces of a Mesh Group alone. A quad (two triangles) goes out as one face.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- amount (mono) "mask": how far each face goes, as a part of "distance": read at its middle (1 fully, 0 not)
- every slider with a number, as "p:<name>", but bit

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- distance = 5 (-100 to 100): how far the faces go out, in % of the canvas height; below 0 they go in
- inset = 0 (0 to 1): how much smaller the face gets towards its middle before it goes out: 0 as large, 1 a point
- twist = 0 (-360 to 360): how far the face turns around the way it faces, in degrees
- only = "all" (one of all | group): "all": every face. "group": only the faces a Mesh Group put in the group "bit"
- bit = 1 (1 to 32) [takes no wire] [only when only is group]: which group, 1 to 32 (as a Mesh Group says it)

## Used in
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
