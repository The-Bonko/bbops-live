# Mushrooms: a shape written as code

A shape written as code. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fmushrooms
The graph as JSON: https://bbops.live/library/graphs/example-mushrooms.json

## Nodes
- volumecode: Volume Code. Your own shape, written as a distance: a few lines of WGSL that say how far a place is from its surface.
- volumerepeat: Volume Repeat. One solid, many times: in a grid, round a ring, or mirrored.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
