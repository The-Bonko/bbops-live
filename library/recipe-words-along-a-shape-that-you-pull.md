# Words along a shape that you pull

Every line of the Text goes round a shape of its own. Choose another shape in the Shape node, or wire an SVG In in its place. Elastic is a sheet of rubber: the mouse takes it along, and a press holds it. Its "move" pulls at the letters themselves; a whole picture goes into its "source".

Open it: https://bbops.live/studio/?open=recipe%2FWords%20along%20a%20shape%20that%20you%20pull
The graph as JSON: https://bbops.live/library/graphs/recipe-words-along-a-shape-that-you-pull.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- curveduplicate: Curve Duplicate. Copies curves in a grid, a ring, a line, or along another curve.
- textoncurve: Text on Curve. Sets the lines of a Text along curves: the first line along the first path, the second along the second, turned with the curve.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- elastic: Elastic. Makes a picture a sheet of rubber.
