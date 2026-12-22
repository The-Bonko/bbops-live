# Water: waves that meet and run through each other

Waves that meet and run through each other. A demo of 11 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fwater
The graph as JSON: https://bbops.live/library/graphs/example-water.json

## Nodes
- shape (× 3): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- pointer: Pointer. The mouse or a finger as numbers.
- math (× 3): Math. Combines two fields.
- distance: Distance. How far every place is from the seed, in pixels, going around what is expensive.
- wave: Wave 2D. A wave that travels over a distance field, worked out ("calculate") or as a surface that moves like water ("simulate").
- contourlines: Contour Lines. Draws the lines of a map: where the field has a round value (every 0.1, say), a line with a width in pixels.
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
