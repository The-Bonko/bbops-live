# A landscape of points

A grid of points that a noise lifts, drawn as one closed surface in the light.

Open it: https://bbops.live/studio/?open=recipe%2FA%20landscape%20of%20points
The graph as JSON: https://bbops.live/library/graphs/recipe-a-landscape-of-points.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendersheet: Render Sheet. Draws a grid of points as one closed surface with a picture on it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
