# A flock of points

Points on a ball in space, carried along by a stream.

Open it: https://bbops.live/studio/?open=recipe%2FA%20flock%20of%20points
The graph as JSON: https://bbops.live/library/graphs/recipe-a-flock-of-points.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
