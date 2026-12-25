# An ink trail

Two Wanders move a dot of ink over paper. The Blend in "min" keeps the darkest of the paper so far and the dot, so the ink stays where it went, and the Mix fades it slowly back to paper. The Mirror makes it an inkblot.

Open it: https://bbops.live/studio/?open=recipe%2FAn%20ink%20trail
The graph as JSON: https://bbops.live/library/graphs/recipe-an-ink-trail.json

## Nodes
- wander (× 2): Wander. A number that wanders between "min" and "max" without ever repeating: noise over time.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- colour (× 2): Colour. One colour, the same everywhere.
- mix (× 2): Mix. Blends from a to b.
- blockbegin: Block Begin. The start of a block.
- blend: Blend. Lays b on top of a.
- blockend: Block End. The end of a block.
- mirror: Mirror. Mirrors the input across a line, or repeats it side by side ("tile").
