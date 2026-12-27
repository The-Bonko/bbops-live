# Dots that ripple from a click

A calm grid of dots. A click starts the Stagger from "pressed at" of the Pointer; its "then" stay holds each dot at 1 once the wave has passed, and the Math sin(a times pi) makes of it a pulse that rises and settles again, so a ring runs out and the dots behind it are calm. "reach" is how far it runs, "length" how long it takes.

Open it: https://bbops.live/studio/?open=recipe%2FDots%20that%20ripple%20from%20a%20click
The graph as JSON: https://bbops.live/library/graphs/recipe-dots-that-ripple-from-a-click.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointer: Pointer. The mouse or a finger as numbers.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- math: Math. Combines two fields.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
