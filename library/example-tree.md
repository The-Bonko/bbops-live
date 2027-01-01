# A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind

Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftree
The graph as JSON: https://bbops.live/library/graphs/example-tree.json

## Nodes
- branches: Branches. Grows a branching structure from a seed, as tubes in 3D: a first branch, branches on it, branches on those, "levels" deep.
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- copytopoints: Copy to Points. Puts the mesh on every point: its triangles once for each point, moved to the point.
- meshmerge (× 2): Mesh Merge. Up to four meshes as one: first all triangles of "a", then of "b", "c" and "d".
- meshcompact: Mesh Compact. Keeps only the triangles a mesh really has, packed tight: what a Poly Extrude on a group left empty (its walls of the faces outside the…
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- meshdeform: Mesh Deform. Bends a mesh as space bends: "noise" wobbles it, "bend" curves it along "axis", "twist" turns it more the further along, "taper" makes it…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- subin: Input. What comes into this subnet from outside.
