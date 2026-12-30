# How much is painted

Measure looks at the paint of the Brush inside its box and gives how much of it is covered: the Text writes it as a percentage. Wire "covered" into a Director ("play > won when a > 0.8") to win on it.

Open it: https://bbops.live/studio/?open=recipe%2FHow%20much%20is%20painted
The graph as JSON: https://bbops.live/library/graphs/recipe-how-much-is-painted.json

## Nodes
- brush: Brush. Draws the way that points go, as strokes of a brush with hairs: thin where it is fast, and drier the further it goes.
- fieldmeasure: Measure. How much of a field there is inside a box: "covered" is the part of it above "above" (0 to 1, 0.8 is 80%), "mean" the average value and…
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- blend: Blend. Lays b on top of a.
