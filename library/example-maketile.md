# Make it tile: a noise that does not repeat, faded into itself along its seams and laid three times across

A noise that does not repeat, faded into itself along its seams and laid three times across. A demo of 4 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fmaketile
The graph as JSON: https://bbops.live/library/graphs/example-maketile.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- transform (× 2): Transform. Moves, turns and scales the input around the middle of the canvas.
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
