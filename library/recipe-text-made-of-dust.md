# Text made of dust

Points lie on the letters, and a noise makes them restless.

Open it: https://bbops.live/studio/?open=recipe%2FText%20made%20of%20dust
The graph as JSON: https://bbops.live/library/graphs/recipe-text-made-of-dust.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
