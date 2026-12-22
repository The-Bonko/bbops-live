# Blend Space: one word between five styles, with a block that is a joystick

One word between five styles, with a block that is a joystick. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fspacetype
The graph as JSON: https://bbops.live/library/graphs/example-spacetype.json

## Nodes
- pointer: Pointer. The mouse or a finger as numbers.
- layout: Layout. Divides the canvas into masks with a name: rows, columns or a grid, all dragged on the canvas itself.
- follow: Follow. A number that follows the number coming in, with a delay.
- blendspace: Blend Space. States as points on a plane, and where "pos" is, a weight for each: together always 1.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- colour (× 3): Colour. One colour, the same everywhere.
- mix (× 2): Mix. Blends from a to b.
- blend: Blend. Lays b on top of a.
