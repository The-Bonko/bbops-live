# Plexus: drifting points, linked to their nearest as they move, with faint triangles; move the mouse through it

Drifting points, linked to their nearest as they move, with faint triangles; move the mouse through it. A demo of 16 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fplexus
The graph as JSON: https://bbops.live/library/graphs/example-plexus.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointer: Pointer. The mouse or a finger as numbers.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- links: Links. Joins points in pairs: every point to the next one, to one hub, to the rows a column of a Table names, or to its nearest neighbours.
- linklines (× 2): Link Lines. Draws the links of a Links node between points as they are now: for every link a row of points along a curve from one point to the other,…
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
- rendersheet: Render Sheet. Draws a grid of points as one closed surface with a picture on it.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- colour: Colour. One colour, the same everywhere.
- blend (× 3): Blend. Lays b on top of a.
