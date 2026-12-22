# Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece

A word of circles and bars from an SVG file, that answers the pointer piece by piece. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Flogo
The graph as JSON: https://bbops.live/library/graphs/example-logo.json

## Nodes
- svgin: SVG In. An SVG file as curves, with its own fills and lines: a logo, an icon, a drawing.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- curvetransform: Curve Transform. Moves, turns and scales curves.
- curvehit: Curve Hit. Curves that feel the pointer: the bars of a chart, the icons of a menu, a line on a map.
- rasterize: Rasterize. Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them.
