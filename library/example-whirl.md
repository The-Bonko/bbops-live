# Motion blur: points in a curl

Points in a curl. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fwhirl
The graph as JSON: https://bbops.live/library/graphs/example-whirl.json

## Nodes
- pattern3d: Point Pattern 3D. Makes points in a shape in space: a sphere, a grid with layers, a helix, or spread at random in a box or a ball.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointsend: Points End. The end of a block for points.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
