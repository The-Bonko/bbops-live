# Lines that flow

Out of every point of a ball a line goes along with a noise in space, and a Shade lights them as threads. "stiff" on 0 is pure flow.

Open it: https://bbops.live/studio/?open=recipe%2FLines%20that%20flow
The graph as JSON: https://bbops.live/library/graphs/recipe-lines-that-flow.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- strands: Strands. Grows a strand out of every point: a row of points that starts along the way the point faces and bends with a noise in space, a direction…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
