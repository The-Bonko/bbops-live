# Pop: orange letters of liquid that fall into a glass, on lavender

Orange letters of liquid that fall into a glass, on lavender. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fwaterletters
The graph as JSON: https://bbops.live/library/graphs/example-waterletters.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- subnet: Subnet. A graph inside a node.
- fluid3d: Fluid 3D. Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- colour: Colour. One colour, the same everywhere.
- fluidsurface: Fluid Surface. Makes one liquid skin out of points: water, paint, goo.
- shade: Shade. Lights what has depth.
- kernel: Kernel. Your own lines of WGSL, like a wrangle.
- lens: Lens. Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke.
