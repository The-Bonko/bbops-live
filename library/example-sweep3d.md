# Sweep: a figure that waves its arms through smoke and a cloud of sparks, and takes them along

A figure that waves its arms through smoke and a cloud of sparks, and takes them along. A demo of 16 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsweep3d
The graph as JSON: https://bbops.live/library/graphs/example-sweep3d.json

## Nodes
- subnet: Subnet. A graph inside a node.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc: Light. A lamp.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shade: Shade. Lights what has depth.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- smoke3d: Smoke 3D. Smoke that moves in space: it wells up in the volume wired into "source" (a Shape 3D, letters from an Extrude, Points to Volume), rises,…
- volumerender: Volume Render. Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a…
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- math: Math. Combines two fields.
