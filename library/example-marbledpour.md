# Marbled pour: a word of ink with lime veins that falls and splashes into a puddle, the veins folding with it, on lavender

A word of ink with lime veins that falls and splashes into a puddle, the veins folding with it, on lavender. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fmarbledpour
The graph as JSON: https://bbops.live/library/graphs/example-marbledpour.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- noise: Noise. Soft noise between 0 and 1.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- fluid3d: Fluid 3D. Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- fluidsurface: Fluid Surface. Makes one liquid skin out of points: water, paint, goo.
- shade: Shade. Lights what has depth.
