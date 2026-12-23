# Smoke: light smoke that rises around two lime shapes, on deep green

Light smoke that rises around two lime shapes, on deep green. A demo of 12 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsmoke
The graph as JSON: https://bbops.live/library/graphs/example-smoke.json

## Nodes
- shape (× 3): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- math: Math. Combines two fields.
- smoke: Smoke 2D. Smoke that wells up at "source", rises while it is warm, curls, and goes around "walls".
- colour (× 3): Colour. One colour, the same everywhere.
- mix (× 2): Mix. Blends from a to b.
- kernel: Kernel. Your own lines of WGSL, like a wrangle.
- lens: Lens. Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke.
