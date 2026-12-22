# Tracked Labels: a note on everything that moves

A note on everything that moves. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftracklabels
The graph as JSON: https://bbops.live/library/graphs/example-tracklabels.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- colour: Colour. One colour, the same everywhere.
- blend (× 2): Blend. Lays b on top of a.
- blobtracker: Blob Tracker. Finds things in a picture and gives every one a point in its middle, with its own number and the size of its box: what is bright, dark, of…
- trackedlabels: Tracked Labels. Puts a box with words around everything a tracker found.
