# Colour that spreads from shapes

Every letter gets a colour of its own (Flood Fill), and the Mono to SDF carries that colour out to every place around the letters: each place takes the colour of the nearest letter.

Open it: https://bbops.live/studio/?open=recipe%2FColour%20that%20spreads%20from%20shapes
The graph as JSON: https://bbops.live/library/graphs/recipe-colour-that-spreads-from-shapes.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- floodfill: Flood Fill. Finds the islands of a mask: every patch that hangs together, across and up and down, is one, as every letter of a title, every blob of a…
- monosdf: Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
