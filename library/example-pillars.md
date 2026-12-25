# Volume Pillars: a field of columns that rises and falls with a noise

A field of columns that rises and falls with a noise. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fpillars
The graph as JSON: https://bbops.live/library/graphs/example-pillars.json

## Nodes
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- noise: Noise. Soft noise between 0 and 1.
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
- volumepillars: Volume Pillars. A field of pillars standing on the floor, one per cell of a grid, each as high as "height" is bright at its cell: a photo becomes a city…
