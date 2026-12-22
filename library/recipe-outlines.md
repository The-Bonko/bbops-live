# Outlines

Only the edges of a shape or a text, with a little glow.

Open it: https://bbops.live/studio/?open=recipe%2FOutlines
The graph as JSON: https://bbops.live/library/graphs/recipe-outlines.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- edge: Edge Detect. Finds edges: 0 where the input is flat, bright where it changes quickly.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
