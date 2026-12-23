# Glass: a glass b in front of an ink b, on lime

A glass b in front of an ink b, on lime. A demo of 13 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsettle
The graph as JSON: https://bbops.live/library/graphs/example-settle.json

## Nodes
- text (× 2): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude (× 2): Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine (× 2): Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface (× 2): Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
