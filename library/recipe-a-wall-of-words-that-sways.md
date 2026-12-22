# A wall of words that sways

The rows slide to and fro, the lower ones further than the upper ones, as rows at different depths. "min" and "max" of the Oscillator say how far.

Open it: https://bbops.live/studio/?open=recipe%2FA%20wall%20of%20words%20that%20sways
The graph as JSON: https://bbops.live/library/graphs/recipe-a-wall-of-words-that-sways.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
