# Particle life

Four kinds of points, and every kind follows or flees every other by a rule dealt by chance ("kinds" of the Point Neighbours). The Point Attribute gives every point its kind as a number, and the Ramp colours by that same number. "deal" deals the rules again: every number is another little world. "drag" of the Points End is how calm it is.

Open it: https://bbops.live/studio/?open=recipe%2FParticle%20life
The graph as JSON: https://bbops.live/library/graphs/recipe-particle-life.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointattribute: Point Attribute. Writes a number of its own on every point, under a name you choose.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointneighbours: Point Neighbours. Lets every point take something from the points within "reach" of it.
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rampgen: Ramp. One ramp, as a picture or as a map.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
