# Words that glitch apart

A Stagger in random order, with "together" on word, gives every word a moment of its own. The Point Style reads that moment, pushes the word aside and switches its colour, without a mix in between. "seed" of the Stagger deals the order again; "length" is how fast it stutters.

Open it: https://bbops.live/studio/?open=recipe%2FWords%20that%20glitch%20apart
The graph as JSON: https://bbops.live/library/graphs/recipe-words-that-glitch-apart.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
