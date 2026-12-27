# A slow ring of glowing points in 3D

A Pattern "cylinder" of one row and no height is a ring of points in 3D. The LFO turns it once in 40 seconds ("spin" of the Transform), the Camera View looks at it a little from above ("tilt"), and Render Points with a glow and a Glow make lights of the dots.

Open it: https://bbops.live/studio/?open=recipe%2FA%20slow%20ring%20of%20glowing%20points%20in%203D
The graph as JSON: https://bbops.live/library/graphs/recipe-a-slow-ring-of-glowing-points-in-3d.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
