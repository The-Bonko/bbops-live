# Letters that bounce off a shape

Every letter of the Text is a point that falls. The Point Collide keeps it out of the circle (its "distance") and inside the canvas ("edges"), and "bounce" says how much speed it keeps. The circle follows the mouse, so you can bat the letters about; wire another Shape, an SVG In or a Text into "distance" for another obstacle.

Open it: https://bbops.live/studio/?open=recipe%2FLetters%20that%20bounce%20off%20a%20shape
The graph as JSON: https://bbops.live/library/graphs/recipe-letters-that-bounce-off-a-shape.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointer: Pointer. The mouse or a finger as numbers.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- blend: Blend. Lays b on top of a.
