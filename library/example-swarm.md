# Swarm: points that are pulled onto a ring and drift over it

Points that are pulled onto a ring and drift over it. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fswarm
The graph as JSON: https://bbops.live/library/graphs/example-swarm.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointsend: Points End. The end of a block for points.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
