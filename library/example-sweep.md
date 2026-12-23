# Motion blur: a camera that sweeps past

A camera that sweeps past. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsweep
The graph as JSON: https://bbops.live/library/graphs/example-sweep.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shade: Shade. Lights what has depth.
- cameramotion: Camera Motion. Says for every place of a picture how fast it moves over the canvas because the camera moves, in pixels a second.
- vectorblur: Vector Blur. Smears a picture along a "flow": every place is drawn out over the way it moves while the shutter is open.
