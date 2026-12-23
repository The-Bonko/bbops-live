# One solid, two letters

One block that is an A from the front and a B from the side. Each letter is an Extrude, deep enough to go through the other; the second one is turned a quarter. A Volume Combine on "intersect" keeps only what lies inside both. The Oscillator turns the Camera so you see it change. A third Extrude, tilted a quarter, gives the view from above.

Open it: https://bbops.live/studio/?open=recipe%2FOne%20solid%2C%20two%20letters
The graph as JSON: https://bbops.live/library/graphs/recipe-one-solid-two-letters.json

## Nodes
- text (× 2): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- monosdf (× 2): Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
- extrude (× 2): Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
