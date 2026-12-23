# Words around a blob

The Trace draws a closed line around everything in the picture that is brighter than "level": here a slow Noise, but a person cut out of a film or a logo from a PNG goes in the same way. The Text on Curve sets the words along those lines, and the Rasterize draws the shapes themselves. Try "level", "smallest" and "simplify" on the Trace.

Open it: https://bbops.live/studio/?open=recipe%2FWords%20around%20a%20blob
The graph as JSON: https://bbops.live/library/graphs/recipe-words-around-a-blob.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- trace: Trace. The outlines in a picture, as curves: everything brighter than "level" gets a closed line around it, holes too.
- rasterize: Rasterize. Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- textoncurve: Text on Curve. Sets the lines of a Text along curves: the first line along the first path, the second along the second, turned with the curve.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- blend: Blend. Lays b on top of a.
