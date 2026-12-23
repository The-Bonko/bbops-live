# A morph that wipes through

A Volume Combine on "morph" goes from a bar to a ring, but only inside its "mask": a hidden ball that an Oscillator moves from left to right and back. Inside the mask it is the ring already, outside still the bar; "feather" is how soft the front is.

Open it: https://bbops.live/studio/?open=recipe%2FA%20morph%20that%20wipes%20through
The graph as JSON: https://bbops.live/library/graphs/recipe-a-morph-that-wipes-through.json

## Nodes
- shape3d (× 3): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
