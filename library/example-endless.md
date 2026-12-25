# Endless: one block repeated to the horizon, each cell its own size, turn and colour

One block repeated to the horizon, each cell its own size, turn and colour. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fendless
The graph as JSON: https://bbops.live/library/graphs/example-endless.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumerepeat: Volume Repeat. One solid, many times: in a grid, round a ring, or mirrored.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- blend: Blend. Lays b on top of a.
