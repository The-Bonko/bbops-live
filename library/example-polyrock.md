# A rock of distances made polygons with sharp facets, ready to save as a GLB

A rock of distances made polygons with sharp facets, ready to save as a GLB. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fpolyrock
The graph as JSON: https://bbops.live/library/graphs/example-polyrock.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumedisplace: Volume Displace. Pushes the surface of a solid in and out: with a noise in space a ball becomes a rock and letters start to wave, and with a picture or a…
- volumetomesh: Volume to Mesh. Makes polygons of a volume: its surface in a box, with sharp edges where the volume has them (dual contouring).
- meshout: Mesh Out. Saves the mesh that comes in as a file for another program: GLB (glTF, with colours, normals and uv, for Blender, Cinema 4D, a web page or…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
