# Slope blur

The Slope of a second map (here a Noise) says at every place which way is up; the Vector Blur smears the picture along it, on "stream" so the streaks bend with the slope. "gain" of the Slope and "length" of the blur say how far.

Open it: https://bbops.live/studio/?open=recipe%2FSlope%20blur
The graph as JSON: https://bbops.live/library/graphs/recipe-slope-blur.json

## Nodes
- tiles: Tile Pattern. Tiles in ten layouts: 1 inside a tile and 0 in the gaps.
- noise: Noise. Soft noise between 0 and 1.
- slope: Slope. The direction in which a field rises (x, y), per 100 pixels.
- vectorblur: Vector Blur. Smears a picture along a "flow": every place is drawn out over the way it moves while the shutter is open.
