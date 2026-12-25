# Letters on a helix in space

A Point Pattern on "helix" gives points in space, and the letters of the Text stand on them (its points go into "type" of the Render Type). The Camera wired into the Render Type looks at them: near letters are larger, and they stay real text.

Open it: https://bbops.live/studio/?open=recipe%2FLetters%20on%20a%20helix%20in%20space
The graph as JSON: https://bbops.live/library/graphs/recipe-letters-on-a-helix-in-space.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern: Point Pattern. Makes points in a pattern.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
