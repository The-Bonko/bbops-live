# Letters packed with circles that just touch

Letters packed with circles that just touch. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fcirclepack
The graph as JSON: https://bbops.live/library/graphs/example-circlepack.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- monosdf: Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- circlepack: Circle Packing. Lays a circle at every point, as large as it can be between the edge of a shape and the circles laid before it: a shape filled with…
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
