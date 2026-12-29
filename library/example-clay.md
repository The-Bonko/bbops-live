# Sculpt: a face pushed into a lump of clay, stroke after stroke, and back

A face pushed into a lump of clay, stroke after stroke, and back. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fclay
The graph as JSON: https://bbops.live/library/graphs/example-clay.json

## Nodes
- sculpt: Sculpt. Clay that strokes push out, carve in, smooth, inflate, pinch, flatten, groove and drag: the volume that goes in, with every stroke on it,…
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
