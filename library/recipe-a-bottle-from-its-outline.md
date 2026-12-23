# A bottle from its outline

Two flat shapes joined make the outline of a bottle. The Extrude on "around" turns the right half of it around the middle of the canvas, as on a lathe. Draw another outline and it is a vase, a bell or a pawn.

Open it: https://bbops.live/studio/?open=recipe%2FA%20bottle%20from%20its%20outline
The graph as JSON: https://bbops.live/library/graphs/recipe-a-bottle-from-its-outline.json

## Nodes
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- sdfblend: SDF Blend. Joins two distance fields (a Shape's "distance", or Mono to SDF): "union" is both shapes, "intersect" only where they overlap, "subtract"…
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- studiolook: Studio Look. Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
