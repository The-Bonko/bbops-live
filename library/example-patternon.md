# A pattern on a pattern: a line of points copied onto every point of a grid, each turned and grown where a Falloff passes

A line of points copied onto every point of a grid, each turned and grown where a Falloff passes. A demo of 6 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fpatternon
The graph as JSON: https://bbops.live/library/graphs/example-patternon.json

## Nodes
- pattern (× 2): Point Pattern. Makes points in a pattern.
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- pointcode: Point Code. Your own lines of WGSL for every point, like a wrangle.
- copytopoints: Copy to Points. Puts the mesh on every point: its triangles once for each point, moved to the point.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
