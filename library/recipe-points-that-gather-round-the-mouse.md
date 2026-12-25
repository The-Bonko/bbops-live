# Points that gather round the mouse

A few thousand points drift in a curl of noise (the "noise" of the Point Force), and its "pull" draws them to the place of the Pointer; "push" is how hard the noise carries them, "drag" of Points End how soon they calm down.

Open it: https://bbops.live/studio/?open=recipe%2FPoints%20that%20gather%20round%20the%20mouse
The graph as JSON: https://bbops.live/library/graphs/recipe-points-that-gather-round-the-mouse.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointer: Pointer. The mouse or a finger as numbers.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
