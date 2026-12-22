# A blind that turns to another picture

The stripes of a Line Pattern are cells: each slat tips over and shows the other picture on its back.

Open it: https://bbops.live/studio/?open=recipe%2FA%20blind%20that%20turns%20to%20another%20picture
The graph as JSON: https://bbops.live/library/graphs/recipe-a-blind-that-turns-to-another-picture.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- cellular: Cellular Noise. Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type"…
- stripes: Line Pattern. Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a…
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
