# Type burst: a word that bursts open on the beat and springs back

A word that bursts open on the beat and springs back. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftypeburst
The graph as JSON: https://bbops.live/library/graphs/example-typeburst.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- subin: Input. What comes into this subnet from outside.
