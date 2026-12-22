# Delay per letter on the mouse

The Point Style moves all letters with the mouse; the Point Delay makes each next letter 70 ms later, on a spring, so the word follows like a tail.

Open it: https://bbops.live/studio/?open=recipe%2FDelay%20per%20letter%20on%20the%20mouse
The graph as JSON: https://bbops.live/library/graphs/recipe-delay-per-letter-on-the-mouse.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointer: Pointer. The mouse or a finger as numbers.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- pointdelay: Point Delay. Every point comes out as it was a moment before: the first as it is now, the next "step" milliseconds later, the one after that twice as…
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
