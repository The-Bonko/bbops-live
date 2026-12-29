# Bevel

The distance inside the letters (Mono to SDF) becomes a height that rises over "from low" pixels from the edge (Remap), and the Light Cast lights it as a relief.

Open it: https://bbops.live/studio/?open=recipe%2FBevel
The graph as JSON: https://bbops.live/library/graphs/recipe-bevel.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- monosdf: Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- lightcast: Light Cast. Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes,…
