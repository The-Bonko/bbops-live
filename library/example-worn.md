# Masks: worn paint and dust on a gear

Worn paint and dust on a gear. A demo of 24 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fworn
The graph as JSON: https://bbops.live/library/graphs/example-worn.json

## Nodes
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface (× 2): Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- noise: Noise. Soft noise between 0 and 1.
- surfacemasks: Surface Masks. Finds the edges, the hollows and the top of a solid, each as a mask from 0 to 1: for worn edges, dirt in the corners and dust.
- map: Map. Lays a texture on a surface, so it stays in place when the camera moves.
- cache: Cache. Keeps the result of everything before it in a grid, so the nodes after it do not work it out again and again.
- math (× 3): Math. Combines two fields.
- levels (× 2): Levels. Stretches the values between low and high to 0…1, then bends them with gamma.
- colour (× 3): Colour. One colour, the same everywhere.
- blend (× 2): Blend. Lays b on top of a.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
