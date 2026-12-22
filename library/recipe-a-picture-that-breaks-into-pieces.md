# A picture that breaks into pieces

Shards of a Cellular Noise blow away one after another and fly back. Put your own picture in the place of the Ramp.

Open it: https://bbops.live/studio/?open=recipe%2FA%20picture%20that%20breaks%20into%20pieces
The graph as JSON: https://bbops.live/library/graphs/recipe-a-picture-that-breaks-into-pieces.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- cellular: Cellular Noise. Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type"…
- cellpoints: Cells to Points. Gives every cell of a pattern a point in its middle, as large as the cell.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- invert: Invert. One minus the input: what was 1 becomes 0.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendercells: Render Cells. Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it…
