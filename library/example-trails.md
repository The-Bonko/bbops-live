# Points that draw the way they have come, in ink

Points that draw the way they have come, in ink. A demo of 6 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftrails
The graph as JSON: https://bbops.live/library/graphs/example-trails.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointsend: Points End. The end of a block for points.
- pointtrail: Point Trail. Draws the way a point has come: behind every point it puts a row of points on the places where it was, as far back as "seconds".
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
