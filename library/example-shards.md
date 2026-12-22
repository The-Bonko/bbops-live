# A photo that cracks and falls in a heap of shards

A photo that cracks and falls in a heap of shards. A demo of 12 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fshards
The graph as JSON: https://bbops.live/library/graphs/example-shards.json

## Nodes
- image: Image. A picture as input: a file you choose, or an address.
- cracks: Cracks. Cracks that grow, and the pieces between them.
- cellpoints: Cells to Points. Gives every cell of a pattern a point in its middle, as large as the cell.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- pointrelax: Point Relax. Keeps points apart: every point moves away from the points that are closer to it than "distance".
- pointcode: Point Code. Your own lines of WGSL for every point, like a wrangle.
- pointsend: Points End. The end of a block for points.
- rendercells: Render Cells. Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it…
- colour: Colour. One colour, the same everywhere.
- blend: Blend. Lays b on top of a.
