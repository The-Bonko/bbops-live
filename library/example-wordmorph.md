# Word morph: one word becomes another

One word becomes another. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fwordmorph
The graph as JSON: https://bbops.live/library/graphs/example-wordmorph.json

## Nodes
- text (× 2): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude (× 2): Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
