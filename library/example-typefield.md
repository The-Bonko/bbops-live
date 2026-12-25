# Type field: a wall of words in a slow current

A wall of words in a slow current. A demo of 4 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftypefield
The graph as JSON: https://bbops.live/library/graphs/example-typefield.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- subin: Input. What comes into this subnet from outside.
