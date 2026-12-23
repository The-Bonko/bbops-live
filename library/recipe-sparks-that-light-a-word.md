# Sparks that light a word

A hundred and sixty sparks drift around solid letters, and every one of them is a small lamp: a Light Gather adds their light up in a box of cells in space, and the Shade reads that box in "glow". "reach" is how far a spark shines. The same sparks are drawn on top by a Render Points through the same Camera.

Open it: https://bbops.live/studio/?open=recipe%2FSparks%20that%20light%20a%20word
The graph as JSON: https://bbops.live/library/graphs/recipe-sparks-that-light-a-word.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- monosdf: Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- lightgather: Light Gather. Makes every point a small lamp, for as many points as you like: sparks, embers, fireflies, the letters of a neon word.
- shade: Shade. Lights what has depth.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- blend: Blend. Lays b on top of a.
