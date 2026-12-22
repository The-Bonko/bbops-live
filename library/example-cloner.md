# Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again

A poster of shapes that opens on the beat, flies apart and stands tight again. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fcloner
The graph as JSON: https://bbops.live/library/graphs/example-cloner.json

## Nodes
- audioin: Audio In. A sound file as input.
- beat: Beat. The beat of the music.
- math: Math. Combines two fields.
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- stagger (× 2): Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- pointvalue: Point Value. Gives a number of the point a picture is drawn at, so every copy can be another shape.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
