# Glass that follows its points

Points that wander, and a Point Cells that gives each of them the part of the canvas nearest to it. Every pane takes the colour the picture has in its middle. Put a tracker, a Text or a Pointer in the place of the Point Pattern.

Open it: https://bbops.live/studio/?open=recipe%2FGlass%20that%20follows%20its%20points
The graph as JSON: https://bbops.live/library/graphs/recipe-glass-that-follows-its-points.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- pointcells: Point Cells. Cells from your own points: every place joins the point that is nearest, so each point gets a piece of the canvas, and the pieces move…
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
