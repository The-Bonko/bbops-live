# Text that wobbles

The flow of a Noise pushes the picture of the text aside. "amount" of the Warp is how much.

Open it: https://bbops.live/studio/?open=recipe%2FText%20that%20wobbles
The graph as JSON: https://bbops.live/library/graphs/recipe-text-that-wobbles.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- noise: Noise. Soft noise between 0 and 1.
- warp: Warp. Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.
