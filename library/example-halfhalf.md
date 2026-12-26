# Half and half: matte orange paint and lime pearl that pour into one glass and mix, on lavender

Matte orange paint and lime pearl that pour into one glass and mix, on lavender. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fhalfhalf
The graph as JSON: https://bbops.live/library/graphs/example-halfhalf.json

## Nodes
- text (× 2): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- scatter (× 2): Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointattribute (× 2): Point Attribute. Writes a number of its own on every point, under a name you choose.
- pointmerge: Merge Points. Two sets of points as one: first all of "points", then all of "more".
- subnet: Subnet. A graph inside a node.
- fluid3d: Fluid 3D. Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- colour: Colour. One colour, the same everywhere.
- fluidsurface: Fluid Surface. Makes one liquid skin out of points: water, paint, goo.
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- shade: Shade. Lights what has depth.
