# A slit-scan in space: a block of moments, cut at a slant

A block of moments, cut at a slant. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftimeblock
The graph as JSON: https://bbops.live/library/graphs/example-timeblock.json

## Nodes
- gradient: Gradient. A ramp from 0 to 1: across the canvas ("linear") or outward from a point ("radial").
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- blend: Blend. Lays b on top of a.
- timevolume: Time Volume. Stacks the last moments of a picture into a block in space: now in front, the oldest moment at the back.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
