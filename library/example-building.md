# A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit

Floors and columns by Poly Divide, windows by Poly Extrude, some of them lit. A demo of 16 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fbuilding
The graph as JSON: https://bbops.live/library/graphs/example-building.json

## Nodes
- shape3d (× 3): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- meshgroup (× 2): Mesh Group. Chooses faces of a mesh and puts them in a group by name, keeps only them or deletes them.
- polydivide: Poly Divide. Divides every face of a mesh into rows and columns of faces of their own: a wall into floors and bays, a panel into a grid of tiles.
- polyextrude: Poly Extrude. Pushes every face of the mesh out along the way it faces, with walls around it: the panels of a sci-fi box, a title whose faces pulse, a…
- meshcolor (× 2): Mesh Color. Colours the corners of a mesh by a picture or a field wired into "color", read where each corner is: on the canvas (front), by the uv of…
- meshmerge (× 2): Mesh Merge. Up to four meshes as one: first all triangles of "a", then of "b", "c" and "d".
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- subin: Input. What comes into this subnet from outside.
