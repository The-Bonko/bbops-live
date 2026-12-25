# Type fall: words that drop to the floor and can be thrown

Words that drop to the floor and can be thrown. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftypefall
The graph as JSON: https://bbops.live/library/graphs/example-typefall.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointgrab: Point Grab. Takes hold of the points under the pointer when it goes down, between Points Begin and Points End.
- pointrelax: Point Relax. Keeps points apart: every point moves away from the points that are closer to it than "distance".
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- subin: Input. What comes into this subnet from outside.
