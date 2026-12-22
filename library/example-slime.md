# Slime: goop on the points of a fluid

Goop on the points of a fluid. A demo of 4 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fslime
The graph as JSON: https://bbops.live/library/graphs/example-slime.json

## Nodes
- pattern3d: Point Pattern 3D. Makes points in a shape in space: a sphere, a grid with layers, a helix, or spread at random in a box or a ball.
- fluid3d: Fluid 3D. Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- goop: Goop. Melts points into one soft shape, lit in a studio: wire points into "points" (a Pattern, a Text to Points, the points of a simulation).
