# Kinetic type: three arrangements of one word, without keys

Three arrangements of one word, without keys. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Farrangements
The graph as JSON: https://bbops.live/library/graphs/example-arrangements.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointarrange: Point Arrange. Puts the points in another arrangement: in steps from the first to the last, scattered by chance, larger, turned or in a colour.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- cursor: Cursor. "glow" is a soft dot at the cursor.
- trail (× 2): Trail. Remembers what came in and lets it fade.
- key: Key. One key of the keyboard.
- kernel: Kernel. Your own lines of WGSL, like a wrangle.
