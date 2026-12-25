# Hatch: the coral drawn in crossing lines of ink

The coral drawn in crossing lines of ink. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fhatchedcoral
The graph as JSON: https://bbops.live/library/graphs/example-hatchedcoral.json

## Nodes
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumenoise: Volume Noise. A solid made of a noise itself: every place where the noise is below "level" is rock, so there is no shape underneath and it never ends.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- hatch: Hatch. Draws a picture with lines of ink, as with a pen: the darker a place, the more layers of lines cross over it ("layers", up to four, each…
