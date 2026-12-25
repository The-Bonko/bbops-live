# Type on a ribbon in space

The same drum of points wound three times (Point Pattern on "cylinder", "wind" 3) is a ribbon that rises; the Text runs along it, with a plain back, and a Transform turns it.

Open it: https://bbops.live/studio/?open=recipe%2FType%20on%20a%20ribbon%20in%20space
The graph as JSON: https://bbops.live/library/graphs/recipe-type-on-a-ribbon-in-space.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern: Point Pattern. Makes points in a pattern.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendersheet: Render Sheet. Draws a grid of points as one closed surface with a picture on it.
