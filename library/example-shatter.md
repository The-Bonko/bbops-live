# Cracks: break through a palette of glass

Break through a palette of glass. A demo of 48 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fshatter
The graph as JSON: https://bbops.live/library/graphs/example-shatter.json

## Nodes
- shape (× 4): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- button (× 2): Button. An area that feels the pointer, as a button.
- toggle: Toggle. Flips between 0 and 1 each time something happens.
- math (× 14): Math. Combines two fields.
- pointer: Pointer. The mouse or a finger as numbers.
- hold (× 2): Hold. Keeps a number until it is time for a new one.
- counter (× 2): Counter. Counts events: "add" is added each time something happens in "event" (see Toggle).
- rampgen (× 2): Ramp. One ramp, as a picture or as a map.
- noise: Noise. Soft noise between 0 and 1.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- cracks: Cracks. Cracks that grow, and the pieces between them.
- colour (× 3): Colour. One colour, the same everywhere.
- mix (× 2): Mix. Blends from a to b.
- cellpoints: Cells to Points. Gives every cell of a pattern a point in its middle, as large as the cell.
- cellstagger (× 2): Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- invert: Invert. One minus the input: what was 1 becomes 0.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendercells: Render Cells. Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it…
- blend (× 3): Blend. Lays b on top of a.
