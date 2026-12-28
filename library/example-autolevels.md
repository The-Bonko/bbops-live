# Auto levels: a pattern that runs above 1, stretched to 0 and 1 by its own darkest and brightest

A pattern that runs above 1, stretched to 0 and 1 by its own darkest and brightest. A demo of 3 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fautolevels
The graph as JSON: https://bbops.live/library/graphs/example-autolevels.json

## Nodes
- cellular: Cellular Noise. Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type"…
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
