# A forest on the island: points on the land, a tree on every point

Points on the land, a tree on every point. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fforest
The graph as JSON: https://bbops.live/library/graphs/example-forest.json

## Nodes
- meshin (× 2): Mesh In. A 3D model from outside, as a solid volume: a glTF or GLB file you choose, or an address.
- noise: Noise. Soft noise between 0 and 1.
- scatteronsurface: Scatter on Surface. Spreads points over the surface of a mesh: as many on a part as it is large, each with the normal of the surface where it lies and its…
- copytopoints: Copy to Points. Puts the mesh on every point: its triangles once for each point, moved to the point.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh (× 2): Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
