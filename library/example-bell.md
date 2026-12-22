# Curve Hit: a bell on a sign that feels the pointer, and rings

A bell on a sign that feels the pointer, and rings. A demo of 20 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fbell
The graph as JSON: https://bbops.live/library/graphs/example-bell.json

## Nodes
- svgin (× 2): SVG In. An SVG file as curves, with its own fills and lines: a logo, an icon, a drawing.
- curvestyle: Curve Style. How curves are painted: a fill, a line along them, or both.
- curvehit: Curve Hit. Curves that feel the pointer: the bars of a chart, the icons of a menu, a line on a map.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- math: Math. Combines two fields.
- curvetransform (× 2): Curve Transform. Moves, turns and scales curves.
- rasterize (× 2): Rasterize. Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them.
- toggle: Toggle. Flips between 0 and 1 each time something happens.
- follow: Follow. A number that follows the number coming in, with a delay.
- colour (× 2): Colour. One colour, the same everywhere.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- mix: Mix. Blends from a to b.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- blend (× 3): Blend. Lays b on top of a.
