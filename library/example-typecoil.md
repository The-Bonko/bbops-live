# Type coil: a ribbon of words that winds up in space

A ribbon of words that winds up in space. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftypecoil
The graph as JSON: https://bbops.live/library/graphs/example-typecoil.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern: Point Pattern. Makes points in a pattern.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendersheet: Render Sheet. Draws a grid of points as one closed surface with a picture on it.
- subin: Input. What comes into this subnet from outside.
