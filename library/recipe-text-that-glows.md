# Text that glows

The letters are lime on a deep blue (Blend, by the shape of the text), and only what is brighter than "threshold" of the Glow shines out: the letters, not the ground.

Open it: https://bbops.live/studio/?open=recipe%2FText%20that%20glows
The graph as JSON: https://bbops.live/library/graphs/recipe-text-that-glows.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- colour (× 2): Colour. One colour, the same everywhere.
- blend: Blend. Lays b on top of a.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
