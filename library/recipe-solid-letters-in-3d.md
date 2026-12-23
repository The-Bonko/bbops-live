# Solid letters in 3D

The Extrude gives the letters a thickness, a Camera looks at them from the side and a lamp lights them.

Open it: https://bbops.live/studio/?open=recipe%2FSolid%20letters%20in%203D
The graph as JSON: https://bbops.live/library/graphs/recipe-solid-letters-in-3d.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- monosdf: Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
