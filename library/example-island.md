# A low-poly island: turn it with the mouse, the lighthouse answers the pointer

Turn it with the mouse, the lighthouse answers the pointer. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fisland
The graph as JSON: https://bbops.live/library/graphs/example-island.json

## Nodes
- meshin: Mesh In. A 3D model from outside, as a solid volume: a glTF or GLB file you choose, or an address.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- objectpick: Object Pick. An object of a model that feels the pointer.
- follow: Follow. A number that follows the number coming in, with a delay.
- lightsrc (× 2): Light. A lamp.
- shade: Shade. Lights what has depth.
