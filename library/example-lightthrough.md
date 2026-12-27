# Light through a cloud: a sphere falloff in space passes through points from back to front

A sphere falloff in space passes through points from back to front. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Flightthrough
The graph as JSON: https://bbops.live/library/graphs/example-lightthrough.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- lfo (× 2): Oscillator. A number that goes up and down between "min" and "max", again and again.
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
