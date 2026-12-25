# Attractor: forty thousand points on one tangled orbit

Forty thousand points on one tangled orbit. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fattractor
The graph as JSON: https://bbops.live/library/graphs/example-attractor.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- strangeattractor: Strange Attractor. Lets points fly along one tangled orbit, between Points Begin and Points End: every point takes its speed from where it is, by three short…
- pointsend: Points End. The end of a block for points.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
