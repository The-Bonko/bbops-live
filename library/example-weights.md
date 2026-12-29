# Stretch and squeeze: a width for every letter

A width for every letter. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fweights
The graph as JSON: https://bbops.live/library/graphs/example-weights.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointattribute: Point Attribute. Writes a number of its own on every point, under a name you choose.
- rampgen: Ramp. One ramp, as a picture or as a map.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- subin: Input. What comes into this subnet from outside.
