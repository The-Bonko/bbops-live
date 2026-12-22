# A floor that falls where you click

Every tile is a point in a Points block. The Cell Stagger, started by a click, says who lets go: gravity for those, and the way home for the others.

Open it: https://bbops.live/studio/?open=recipe%2FA%20floor%20that%20falls%20where%20you%20click
The graph as JSON: https://bbops.live/library/graphs/recipe-a-floor-that-falls-where-you-click.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- pointer: Pointer. The mouse or a finger as numbers.
- hold (× 2): Hold. Keeps a number until it is time for a new one.
- tiles: Tile Pattern. Tiles in nine layouts: 1 inside a tile and 0 in the gaps.
- cellpoints: Cells to Points. Gives every cell of a pattern a point in its middle, as large as the cell.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- invert: Invert. One minus the input: what was 1 becomes 0.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendercells: Render Cells. Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it…
