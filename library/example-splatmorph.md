# Splats: a capture that becomes a word

A capture that becomes a word. A demo of 6 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsplatmorph
The graph as JSON: https://bbops.live/library/graphs/example-splatmorph.json

## Nodes
- splatin (× 2): Splat In. A Gaussian splat capture from outside (a .ply, .splat or .spz file you choose, or an address), as points: every splat a point with its…
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointblend: Point Blend. Goes from one set of points to another, point 1 to point 1: their place, and their size, colour and turn.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
