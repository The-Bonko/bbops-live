# Melting grid: one ball, repeated

One ball, repeated. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fmeltgrid
The graph as JSON: https://bbops.live/library/graphs/example-meltgrid.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- noise: Noise. Soft noise between 0 and 1.
- function: Function. A simple function of every value.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- volumerepeat: Volume Repeat. One solid, many times: in a grid, round a ring, or mirrored.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
