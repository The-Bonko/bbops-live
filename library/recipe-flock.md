# Flock

Every point looks at the points near it (Point Neighbours): it goes to their middle, turns the way they go and keeps some room. A soft noise keeps them wandering and the edges of the canvas turn them back. Drag "align" down and the flock falls apart into a cloud of gnats.

Open it: https://bbops.live/studio/?open=recipe%2FFlock
The graph as JSON: https://bbops.live/library/graphs/recipe-flock.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointneighbours: Point Neighbours. Lets every point take something from the points within "reach" of it.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointcollide: Point Collide. Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
