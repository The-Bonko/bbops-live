# Fireflies

Six points wander over the canvas (Point Noise, "along" on "flat" so they stay at their height), and the Light hangs a lamp at each of them: "points" of the Light, and "lamps" says how many. The Light Cast lights a wall of Noise with them, and the Render Points draws the flies themselves on top. More points than "lamps" still fly, but only the first ones give light.

Open it: https://bbops.live/studio/?open=recipe%2FFireflies
The graph as JSON: https://bbops.live/library/graphs/recipe-fireflies.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- lightsrc: Light. A lamp.
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- lightcast: Light Cast. Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes,…
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- blend: Blend. Lays b on top of a.
