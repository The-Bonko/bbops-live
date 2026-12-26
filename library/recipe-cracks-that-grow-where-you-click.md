# Cracks that grow where you click

A click starts the Envelope, and that is the "progress" of the Cracks. The two Holds remember where you clicked.

Open it: https://bbops.live/studio/?open=recipe%2FCracks%20that%20grow%20where%20you%20click
The graph as JSON: https://bbops.live/library/graphs/recipe-cracks-that-grow-where-you-click.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- rampgen: Ramp. One ramp, as a picture or as a map.
- pointer: Pointer. The mouse or a finger as numbers.
- hold (× 2): Hold. Keeps a number until it is time for a new one.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- cracks: Cracks. Cracks that grow, and the pieces between them.
- colour: Colour. One colour, the same everywhere.
- blend: Blend. Lays b on top of a.
