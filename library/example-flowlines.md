# Threads that flow through a noise

Threads that flow through a noise. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fflowlines
The graph as JSON: https://bbops.live/library/graphs/example-flowlines.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- strands: Strands. Grows a strand out of every point: a row of points that starts along the way the point faces and bends with a noise in space, a direction…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
