# Letters that melt together

The letters come in from apart, one after another. A Blur makes their picture soft and the Remap makes it hard again: where two letters are close their soft edges add up, so they melt into one shape and let go as they part. "radius" of the Blur is how far they reach for each other; the Ramp gives the colours.

Open it: https://bbops.live/studio/?open=recipe%2FLetters%20that%20melt%20together
The graph as JSON: https://bbops.live/library/graphs/recipe-letters-that-melt-together.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- blur: Blur. Softens the input.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- rampgen: Ramp. One ramp, as a picture or as a map.
