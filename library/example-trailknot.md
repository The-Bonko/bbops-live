# Trail: a ball that draws a knot in the air

A ball that draws a knot in the air. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftrailknot
The graph as JSON: https://bbops.live/library/graphs/example-trailknot.json

## Nodes
- lfo (× 3): Oscillator. A number that goes up and down between "min" and "max", again and again.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumetrail: Volume Trail. A moving shape leaves the way it went behind as a solid, in real 3D: wire a shape that moves into "shape" (a Shape 3D or an Extrude with…
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- rampgen: Ramp. One ramp, as a picture or as a map.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
