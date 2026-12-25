# Type around a cylinder

The picture of the Text lies on a sheet of points rolled into a drum (Point Pattern on "cylinder"), and a Transform turns it round. The colour of the points is the colour of the letters; the Camera tilts it so you see the back of the ring, and "speed" of the Oscillator is how fast it turns.

Open it: https://bbops.live/studio/?open=recipe%2FType%20around%20a%20cylinder
The graph as JSON: https://bbops.live/library/graphs/recipe-type-around-a-cylinder.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern: Point Pattern. Makes points in a pattern.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendersheet: Render Sheet. Draws a grid of points as one closed surface with a picture on it.
