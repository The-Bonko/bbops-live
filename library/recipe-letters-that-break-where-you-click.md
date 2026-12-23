# Letters that break where you click

The letters themselves cut into pieces: Cells to Points keeps every cell of the Cellular Noise that has any part in a letter, and Render Cells draws on each the piece of the letters that belongs to it, so the outer edge of every piece is the edge of the letter. A click lets them fall onto the bottom of the canvas; they come home again.

Open it: https://bbops.live/studio/?open=recipe%2FLetters%20that%20break%20where%20you%20click
The graph as JSON: https://bbops.live/library/graphs/recipe-letters-that-break-where-you-click.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- rampgen: Ramp. One ramp, as a picture or as a map.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- pointer: Pointer. The mouse or a finger as numbers.
- hold (× 2): Hold. Keeps a number until it is time for a new one.
- cellular: Cellular Noise. Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type"…
- cellpoints: Cells to Points. Gives every cell of a pattern a point in its middle, as large as the cell.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- invert: Invert. One minus the input: what was 1 becomes 0.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendercells: Render Cells. Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it…
