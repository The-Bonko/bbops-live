# Flood stones: the islands of a thresholded noise, each with a gradient and a colour of its own

The islands of a thresholded noise, each with a gradient and a colour of its own. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffloodstones
The graph as JSON: https://bbops.live/library/graphs/example-floodstones.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- floodfill: Flood Fill. Finds the islands of a mask: every patch that hangs together, across and up and down, is one, as every letter of a title, every blob of a…
- ramp (× 2): Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
- blend (× 2): Blend. Lays b on top of a.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- colour: Colour. One colour, the same everywhere.
