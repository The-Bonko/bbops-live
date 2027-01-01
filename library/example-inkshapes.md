# Outline and Screen AO: soft shapes in ink, their folds darkened from the depth alone

Soft shapes in ink, their folds darkened from the depth alone. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Finkshapes
The graph as JSON: https://bbops.live/library/graphs/example-inkshapes.json

## Nodes
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- screenao: Screen AO. Darkens the folds, seams and corners of a picture with a depth, from that depth alone: no rays and no world, so it is cheap and calm at…
- outline: Outline. Draws lines where a picture with a depth has an edge: the outline of a shape against what is behind it (from the depth), creases where the…
