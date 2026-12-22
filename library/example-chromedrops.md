# Chrome drops: liquid metal

Liquid metal. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fchromedrops
The graph as JSON: https://bbops.live/library/graphs/example-chromedrops.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- goop: Goop. Melts points into one soft shape, lit in a studio: wire points into "points" (a Pattern, a Text to Points, the points of a simulation).
