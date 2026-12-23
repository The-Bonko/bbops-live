# Rings of tiles

A Tile Pattern on "polar": rings around the middle, each cut in wedges. Every wedge is a cell, so the Cell Stagger lets them go one after another from the middle outwards and the Cell Transform fades each one. The Ramp gives every wedge its own colour by its "id". Try "wedges", "width" and "shift" on the Tile Pattern.

Open it: https://bbops.live/studio/?open=recipe%2FRings%20of%20tiles
The graph as JSON: https://bbops.live/library/graphs/recipe-rings-of-tiles.json

## Nodes
- tiles: Tile Pattern. Tiles in ten layouts: 1 inside a tile and 0 in the gaps.
- rampgen: Ramp. One ramp, as a picture or as a map.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
