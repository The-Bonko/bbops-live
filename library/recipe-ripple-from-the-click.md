# Ripple from the click

A click starts the Stagger, and "pressed at" of the Pointer is the place it starts from: the letters near it go first, the wave runs out from there and comes back.

Open it: https://bbops.live/studio/?open=recipe%2FRipple%20from%20the%20click
The graph as JSON: https://bbops.live/library/graphs/recipe-ripple-from-the-click.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointer: Pointer. The mouse or a finger as numbers.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
