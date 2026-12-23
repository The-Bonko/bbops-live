# Sparks in smoke

A cloud with no lamp at all: the sparks that drift through it are its light. A Light Gather adds the light of all sparks up in a box of cells, and the Volume Render reads that box in "glow", so the smoke lights up around every spark. "reach" of the Light Gather is how far a spark shines.

Open it: https://bbops.live/studio/?open=recipe%2FSparks%20in%20smoke
The graph as JSON: https://bbops.live/library/graphs/recipe-sparks-in-smoke.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- cloud: Cloud. Fills a volume with smoke that stands still: thick inside, with a soft edge that a noise in space makes billow.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- lightgather: Light Gather. Makes every point a small lamp, for as many points as you like: sparks, embers, fireflies, the letters of a neon word.
- volumerender: Volume Render. Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a…
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- blend: Blend. Lays b on top of a.
