# Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them

Two heights laid over each other by how high they stand, with worn rims and dirt between them. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fstonesinsand
The graph as JSON: https://bbops.live/library/graphs/example-stonesinsand.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- cellular: Cellular Noise. Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type"…
- invert: Invert. One minus the input: what was 1 becomes 0.
- blend (× 4): Blend. Lays b on top of a.
- colour (× 4): Colour. One colour, the same everywhere.
- cache: Cache. Keeps the result of everything before it in a grid, so the nodes after it do not work it out again and again.
- heighttonormal: Height to Normal. Turns a height into a normal: which way every place of a relief faces.
