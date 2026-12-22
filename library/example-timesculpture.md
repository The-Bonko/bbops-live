# A moving dot as a sculpture of its way through time

A moving dot as a sculpture of its way through time. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftimesculpture
The graph as JSON: https://bbops.live/library/graphs/example-timesculpture.json

## Nodes
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- lfo (× 2): Oscillator. A number that goes up and down between "min" and "max", again and again.
- timevolume: Time Volume. Stacks the last moments of a picture into a block in space: now in front, the oldest moment at the back.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
