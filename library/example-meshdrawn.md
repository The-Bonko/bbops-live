# Render Mesh: a model drawn as triangles, lit like everything else

A model drawn as triangles, lit like everything else. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fmeshdrawn
The graph as JSON: https://bbops.live/library/graphs/example-meshdrawn.json

## Nodes
- meshin: Mesh In. A 3D model from outside, as a solid volume: a glTF or GLB file you choose, or an address.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc (× 2): Light. A lamp.
- shade: Shade. Lights what has depth.
