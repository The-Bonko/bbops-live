# Tiles that turn over

A picture lies on the tiles of a Tile Pattern. The Cell Stagger says when each one goes, the Cell Transform tips it over, with a thickness, to what is on the back.

Open it: https://bbops.live/studio/?open=recipe%2FTiles%20that%20turn%20over
The graph as JSON: https://bbops.live/library/graphs/recipe-tiles-that-turn-over.json

## Nodes
- text (× 2): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- colour (× 2): Colour. One colour, the same everywhere.
- blend (× 2): Blend. Lays b on top of a.
- tiles: Tile Pattern. Tiles in nine layouts: 1 inside a tile and 0 in the gaps.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
