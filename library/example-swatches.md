# Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row

The colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row. A demo of 19 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fswatches
The graph as JSON: https://bbops.live/library/graphs/example-swatches.json

## Nodes
- table: Table. Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern (× 2): Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- menu: Menu. A menu: a list of choices, some with choices folded in under them.
- pointer: Pointer. The mouse or a finger as numbers.
- math (× 2): Math. Combines two fields.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- pointforce (× 2): Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointrelax: Point Relax. Keeps points apart: every point moves away from the points that are closer to it than "distance".
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointgrab: Point Grab. Takes hold of the points under the pointer when it goes down, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- subin: Input. What comes into this subnet from outside.
