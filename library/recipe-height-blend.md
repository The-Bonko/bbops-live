# Height blend

The Blend on "height" lays b where it stands higher than a: here the bricks of a Tile Pattern come up through a Noise. "offset" lifts them, "contrast" makes the border hard; "which" is where b lies on top, for the colours.

Open it: https://bbops.live/studio/?open=recipe%2FHeight%20blend
The graph as JSON: https://bbops.live/library/graphs/recipe-height-blend.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- tiles: Tile Pattern. Tiles in ten layouts: 1 inside a tile and 0 in the gaps.
- blend: Blend. Lays b on top of a.
