# A word that falls apart into letters

A word that falls apart into letters. A demo of 15 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fletters
The graph as JSON: https://bbops.live/library/graphs/example-letters.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- letterpoints: Letter Points. Fills every letter of a Text with points that carry the number of the letter ("piece"), for a Hold Shape that keeps each letter whole…
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointgrab: Point Grab. Takes hold of the points under the pointer when it goes down, between Points Begin and Points End.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- pointrelease: Point Release. Holds points at their home, without speed, between Points Begin and Points End, until their moment comes: "time" after "after" seconds,…
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointrelax: Point Relax. Keeps points apart: every point moves away from the points that are closer to it than "distance".
- holdshape: Hold Shape. Keeps the points of a piece in the shape they were born in, between Points Begin and Points End, so a box, a brick or a letter made of…
- pointsend: Points End. The end of a block for points.
- piecepoints: Piece Points. One point for every piece: its first, middle or last row, so you can draw a letter on one point of a Letter Points, or hang something at…
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- colour: Colour. One colour, the same everywhere.
- blend: Blend. Lays b on top of a.
