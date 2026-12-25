# Real letters round a drum

One point for every letter round a drum (Point Pattern on "cylinder", one row), and the Render Type on "lies: in its plane": every letter lies on the drum, narrow at the sides and mirrored at the back, as the Camera sees it. They stay real text.

Open it: https://bbops.live/studio/?open=recipe%2FReal%20letters%20round%20a%20drum
The graph as JSON: https://bbops.live/library/graphs/recipe-real-letters-round-a-drum.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern: Point Pattern. Makes points in a pattern.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
