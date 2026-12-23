# Drift: a letter that is carried off on a flow

A letter that is carried off on a flow. A demo of 13 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fdrift
The graph as JSON: https://bbops.live/library/graphs/example-drift.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- noise: Noise. Soft noise between 0 and 1.
- cache: Cache. Keeps the result of everything before it in a grid, so the nodes after it do not work it out again and again.
- blockbegin: Block Begin. The start of a block.
- volumeadvect: Volume Advect. Moves a volume along a speed: a little at a time, 1/60 s of it.
- math: Math. Combines two fields.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- blockend: Block End. The end of a block.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- rampgen: Ramp. One ramp, as a picture or as a map.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
