# Neighbours: every letter has its own piece of ground

Every letter has its own piece of ground. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fneighbours
The graph as JSON: https://bbops.live/library/graphs/example-neighbours.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- pointcells: Point Cells. Cells from your own points: every place joins the point that is nearest, so each point gets a piece of the canvas, and the pieces move…
- rampgen: Ramp. One ramp, as a picture or as a map.
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- blend: Blend. Lays b on top of a.
