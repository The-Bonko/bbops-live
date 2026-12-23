# A thousand sparks light a wall

More lamps than a Light can be: the sparks are drawn twice. Once as wide soft dots (the Render Points on "glow"), and that picture goes into "glow" of the Light Cast, which lights the wall with it from where it is brightest. And once small, on top. "scale" of the wide one is how far a spark shines; "lean" on the Light Cast how much the relief shows.

Open it: https://bbops.live/studio/?open=recipe%2FA%20thousand%20sparks%20light%20a%20wall
The graph as JSON: https://bbops.live/library/graphs/recipe-a-thousand-sparks-light-a-wall.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- renderpoints (× 2): Render Points. Draws points as a picture: every point a dot of its own size and colour.
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- lightcast: Light Cast. Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes,…
- blend: Blend. Lays b on top of a.
