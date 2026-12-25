# Curves: soft edges that are worked out from the path, not blurred

Soft edges that are worked out from the path, not blurred. A demo of 3 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffeather
The graph as JSON: https://bbops.live/library/graphs/example-feather.json

## Nodes
- svgin: SVG In. An SVG file as curves, with its own fills and lines: a logo, an icon, a drawing.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- rasterize: Rasterize. Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them.
