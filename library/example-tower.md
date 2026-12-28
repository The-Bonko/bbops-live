# Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes

Extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes. A demo of 15 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftower
The graph as JSON: https://bbops.live/library/graphs/example-tower.json

## Nodes
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- meshgroup (× 2): Mesh Group. Chooses faces of a mesh and puts them in a group by name, keeps only them or deletes them.
- polyextrude (× 3): Poly Extrude. Pushes every face of the mesh out along the way it faces, with walls around it: the panels of a sci-fi box, a title whose faces pulse, a…
- meshcompact: Mesh Compact. Keeps only the triangles a mesh really has, packed tight: what a Poly Extrude on a group left empty (its walls of the faces outside the…
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- meshcolor: Mesh Color. Colours the corners of a mesh by a picture or a field wired into "color", read where each corner is: on the canvas (front), by the uv of…
- meshmerge: Mesh Merge. Up to four meshes as one: first all triangles of "a", then of "b", "c" and "d".
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
