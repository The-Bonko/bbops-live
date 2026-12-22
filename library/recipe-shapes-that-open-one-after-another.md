# Shapes that open one after another

One Shape on every point. The Stagger gives each its own moment, and the Point Value hands that number to a slider of the Shape. Shape Cloner is this in one node.

Open it: https://bbops.live/studio/?open=recipe%2FShapes%20that%20open%20one%20after%20another
The graph as JSON: https://bbops.live/library/graphs/recipe-shapes-that-open-one-after-another.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointvalue: Point Value. Gives a number of the point a picture is drawn at, so every copy can be another shape.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
