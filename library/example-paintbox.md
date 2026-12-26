# Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender

Cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender. A demo of 26 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fpaintbox
The graph as JSON: https://bbops.live/library/graphs/example-paintbox.json

## Nodes
- text (× 3): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- scatter (× 4): Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointmerge (× 3): Merge Points. Two sets of points as one: first all of "points", then all of "more".
- pointattribute (× 4): Point Attribute. Writes a number of its own on every point, under a name you choose.
- idlepointer: Idle Pointer. The mouse or a finger, and while nobody touches the canvas a hand of its own: after "after" seconds without a touch it wanders slowly over…
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- fluid3d: Fluid 3D. Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- fluidsurface: Fluid Surface. Makes one liquid skin out of points: water, paint, goo.
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- colour: Colour. One colour, the same everywhere.
- shade: Shade. Lights what has depth.
