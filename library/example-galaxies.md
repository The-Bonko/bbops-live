# Cache: two galaxies, worked out once

Two galaxies, worked out once. A demo of 6 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fgalaxies
The graph as JSON: https://bbops.live/library/graphs/example-galaxies.json

## Nodes
- cachein: Cache In. A simulation that was worked out somewhere else, played back from a file: a .bbcache, with every picture of the simulation in it.
- time: Time. Seconds since the start.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- colour: Colour. One colour, the same everywhere.
- math: Math. Combines two fields.
