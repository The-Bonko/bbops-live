# Reaction: two substances that grow shells inside shells

Two substances that grow shells inside shells. A demo of 27 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Freaction
The graph as JSON: https://bbops.live/library/graphs/example-reaction.json

## Nodes
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- blockbegin (× 2): Block Begin. The start of a block.
- volumeblur (× 2): Volume Blur. One row of a volume becomes the mean of what lies around each place.
- math (× 9): Math. Combines two fields.
- remap (× 2): Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- blockend (× 2): Block End. The end of a block.
- volumedistance: Volume Distance. Makes a true distance out of any volume: how far every place is from its surface, in the whole box and not only near the shape.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- volumemeasure: Volume Measure. What a shape is like at each place, as a number from 0 to 1 in its row "density": whether it faces up (snow), is an edge or a fold, lies…
- rampgen: Ramp. One ramp, as a picture or as a map.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
