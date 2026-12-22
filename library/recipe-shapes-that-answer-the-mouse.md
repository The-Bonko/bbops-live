# Shapes that answer the mouse

A Falloff on the pointer drives a Point Style: the copies near it get small and turn. Drag the Falloff on the canvas instead when you take the Pointer away.

Open it: https://bbops.live/studio/?open=recipe%2FShapes%20that%20answer%20the%20mouse
The graph as JSON: https://bbops.live/library/graphs/recipe-shapes-that-answer-the-mouse.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointer: Pointer. The mouse or a finger as numbers.
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
