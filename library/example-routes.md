# Routes: the shortest ways over the hills

The shortest ways over the hills. A demo of 18 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Froutes
The graph as JSON: https://bbops.live/library/graphs/example-routes.json

## Nodes
- noise: Noise. Soft noise between 0 and 1.
- contrast: Contrast. Pushes values away from "pivot" (above 1) or towards it (below 1): the light gets lighter and the dark darker.
- quantize: Quantize. Rounds values to a number of steps between 0 and 1: 2 levels is black and white, 4 gives four greys.
- rampgen: Ramp. One ramp, as a picture or as a map.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- pointer: Pointer. The mouse or a finger as numbers.
- colour (× 2): Colour. One colour, the same everywhere.
- follow: Follow. A number that follows the number coming in, with a delay.
- mix: Mix. Blends from a to b.
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- distance: Distance. How far every place is from the seed, in pixels, going around what is expensive.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- route: Route. The shortest way from every start point to the goal, as a row of points.
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
- blend (× 2): Blend. Lays b on top of a.
