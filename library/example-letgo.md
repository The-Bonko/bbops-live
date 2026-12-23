# Points with memory: a picture that lets go

A picture that lets go. A demo of 11 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fletgo
The graph as JSON: https://bbops.live/library/graphs/example-letgo.json

## Nodes
- image: Image. A picture as input: a file you choose, or an address.
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- noise: Noise. Soft noise between 0 and 1.
- compare: Compare. Gives 1 where a value is above (or below) "value" and 0 elsewhere: a threshold.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- invert: Invert. One minus the input: what was 1 becomes 0.
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- effector: Point Effector. Changes points with pictures: each point reads the inputs at its own place.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
