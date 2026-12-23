# Goop: balls that melt into each other

Balls that melt into each other. A demo of 17 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fgoop
The graph as JSON: https://bbops.live/library/graphs/example-goop.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- pointstovolume: Points to Volume. Makes a volume out of points, kept in a box of cells.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- kernel: Kernel. Your own lines of WGSL, like a wrangle.
- lens: Lens. Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke.
- pointer: Pointer. The mouse or a finger as numbers.
- math (× 2): Math. Combines two fields.
- follow (× 2): Follow. A number that follows the number coming in, with a delay.
