# Tiles: a wall that turns over into another picture

A wall that turns over into another picture. A demo of 19 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftilewall
The graph as JSON: https://bbops.live/library/graphs/example-tilewall.json

## Nodes
- colour (× 5): Colour. One colour, the same everywhere.
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- mix (× 3): Mix. Blends from a to b.
- stripes: Line Pattern. Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a…
- pointer: Pointer. The mouse or a finger as numbers.
- time: Time. Seconds since the start.
- math: Math. Combines two fields.
- hold (× 2): Hold. Keeps a number until it is time for a new one.
- tiles: Tile Pattern. Tiles in nine layouts: 1 inside a tile and 0 in the gaps.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
