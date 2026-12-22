# Points with memory: a crowd that makes room

A crowd that makes room. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fcrowd
The graph as JSON: https://bbops.live/library/graphs/example-crowd.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointfield: Points to Field. Turns points back into pictures that other nodes can read: "density" is how many points are near each place, "velocity" is the speed they…
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointer: Pointer. The mouse or a finger as numbers.
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- math: Math. Combines two fields.
- distance: Distance. How far every place is from the seed, in pixels, going around what is expensive.
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
