# Countdown: digits that stretch on every tick

Digits that stretch on every tick. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fcountdown
The graph as JSON: https://bbops.live/library/graphs/example-countdown.json

## Nodes
- time: Time. Seconds since the start.
- math: Math. Combines two fields.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
