# Blocks in the light

Thick tiles that each tip their own way. "normal" says where they face, so a Shade with a Light can light them.

Open it: https://bbops.live/studio/?open=recipe%2FBlocks%20in%20the%20light
The graph as JSON: https://bbops.live/library/graphs/recipe-blocks-in-the-light.json

## Nodes
- tiles: Tile Pattern. Tiles in nine layouts: 1 inside a tile and 0 in the gaps.
- cellstagger: Cell Stagger. Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- celltransform: Cell Transform. Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a…
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
