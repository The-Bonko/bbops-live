# A mosaic

Every cell of a Cellular Noise takes the colour the picture has in its middle. Put your own picture in the place of the Ramp.

Open it: https://bbops.live/studio/?open=recipe%2FA%20mosaic
The graph as JSON: https://bbops.live/library/graphs/recipe-a-mosaic.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- cellular: Cellular Noise. Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type"…
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
