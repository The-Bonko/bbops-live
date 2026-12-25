# Softbox: a cube with round edges in a studio that is not there

A cube with round edges in a studio that is not there. A demo of 4 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsoftbox
The graph as JSON: https://bbops.live/library/graphs/example-softbox.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shade: Shade. Lights what has depth.
