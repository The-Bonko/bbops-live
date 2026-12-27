# Inside the sphere: a Falloff in space colours lit 3D letters only where they lie inside it

A Falloff in space colours lit 3D letters only where they lie inside it. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Finsidesphere
The graph as JSON: https://bbops.live/library/graphs/example-insidesphere.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
