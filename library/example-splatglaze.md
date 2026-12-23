# Splats: a glazed ring blown to dust

A glazed ring blown to dust. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsplatglaze
The graph as JSON: https://bbops.live/library/graphs/example-splatglaze.json

## Nodes
- splatin: Splat In. A Gaussian splat capture from outside (a .ply, .splat or .spz file you choose, or an address), as points: every splat a point with its…
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
