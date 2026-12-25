# Shuffle: three masks packed in one picture, the channels swapped round

Three masks packed in one picture, the channels swapped round. A demo of 6 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fshuffle
The graph as JSON: https://bbops.live/library/graphs/example-shuffle.json

## Nodes
- stripes: Line Pattern. Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a…
- noise: Noise. Soft noise between 0 and 1.
- checkerboard: Checkerboard. A checkerboard of 0 and 1, turned around the middle of the canvas.
- function: Function. A simple function of every value.
- join: Channel Join. Four numbers as the four channels of a picture.
- shuffle: Shuffle. Puts the four channels of a wire in another order, or sets one to 0 or 1: a swizzle.
