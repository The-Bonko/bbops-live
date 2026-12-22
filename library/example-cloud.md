# Live Depth: the picture of your camera as points in space

The picture of your camera as points in space. A demo of 6 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fcloud
The graph as JSON: https://bbops.live/library/graphs/example-cloud.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- livedepth: Live Depth. Sees depth in a flat picture: an Image, a Film In, a Camera In or anything else.
- depthtopoints: Depth to Points. Puts a point at every place of a depth, so a flat picture stands in space: look at it through a Camera.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
