# Volume Fold: a ball and a ring folded into a crystal that slowly unfolds

A ball and a ring folded into a crystal that slowly unfolds. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffoldcrystal
The graph as JSON: https://bbops.live/library/graphs/example-foldcrystal.json

## Nodes
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- volumefold: Volume Fold. Folds space into itself before the shape is asked: mirrored, moved, turned and made larger, again and again, so one ball becomes a…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
