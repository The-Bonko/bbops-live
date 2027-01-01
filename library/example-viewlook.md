# Viewport Look: a tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group

A tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group. A demo of 6 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fviewlook
The graph as JSON: https://bbops.live/library/graphs/example-viewlook.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- meshgroup: Mesh Group. Chooses faces of a mesh and puts them in a group by name, keeps only them or deletes them.
- polyextrude: Poly Extrude. Pushes every face of the mesh out along the way it faces, with walls around it: the panels of a sci-fi box, a title whose faces pulse, a…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- viewportlook: Viewport Look. A fast light to work in: lamps that go with the view, darker folds and seams from the depth, and lines on the outline and the creases.
