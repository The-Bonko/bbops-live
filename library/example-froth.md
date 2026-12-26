# Froth: a ball of bubble skins from worley cells, turned with the mouse

A ball of bubble skins from worley cells, turned with the mouse. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffroth
The graph as JSON: https://bbops.live/library/graphs/example-froth.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumenoise: Volume Noise. A solid made of a noise itself: every place where the noise is below "level" is rock, so there is no shape underneath and it never ends.
- pointer: Pointer. The mouse or a finger as numbers.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shade: Shade. Lights what has depth.
- lightsrc: Light. A lamp.
