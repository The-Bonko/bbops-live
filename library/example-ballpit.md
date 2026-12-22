# Letters full of balls: they bump into each other

They bump into each other. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fballpit
The graph as JSON: https://bbops.live/library/graphs/example-ballpit.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- monosdf: Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
- pattern3d: Point Pattern 3D. Makes points in a shape in space: a sphere, a grid with layers, a helix, or spread at random in a box or a ball.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointrelax: Point Relax. Keeps points apart: every point moves away from the points that are closer to it than "distance".
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
