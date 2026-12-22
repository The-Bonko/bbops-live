# Glass that breaks and falls

A click cracks the pane, and then the pieces of the Cracks fall, from the middle outwards. They come back by themselves.

Open it: https://bbops.live/studio/?open=recipe%2FGlass%20that%20breaks%20and%20falls
The graph as JSON: https://bbops.live/library/graphs/recipe-glass-that-breaks-and-falls.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- pointer: Pointer. The mouse or a finger as numbers.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- cracks: Cracks. Cracks that grow, and the pieces between them.
- colour: Colour. One colour, the same everywhere.
- mix: Mix. Blends from a to b.
- cellpoints: Cells to Points. Gives every cell of a pattern a point in its middle, as large as the cell.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- invert: Invert. One minus the input: what was 1 becomes 0.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendercells: Render Cells. Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it…
