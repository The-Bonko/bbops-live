# Marbles: seven hundred balls of glass on the points of a Scatter, each one exact

Seven hundred balls of glass on the points of a Scatter, each one exact. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fmarbles
The graph as JSON: https://bbops.live/library/graphs/example-marbles.json

## Nodes
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointspheres: Point Spheres. Every point becomes a ball, as a solid: exact and sharp at any distance, and thousands cost about what a few do.
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shade: Shade. Lights what has depth.
