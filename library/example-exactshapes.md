# Exact shapes: seven solids, each with a material of its own, under one lamp

Seven solids, each with a material of its own, under one lamp. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fexactshapes
The graph as JSON: https://bbops.live/library/graphs/example-exactshapes.json

## Nodes
- shape3d (× 9): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shade: Shade. Lights what has depth.
- depthoffield: Depth of Field. Blurs what is out of focus, as a camera lens does: "focus" says which distance is sharp.
