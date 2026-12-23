# It spreads from point to point

A Point Attribute gives one point in every few hundred a 1 under the name "hot". Point Neighbours on "highest" lets every point take that number over from the points near it, so it runs through all of them, and a Ramp on "hot" colours it. "rate" is how fast it goes, "reach" how far a point looks.

Open it: https://bbops.live/studio/?open=recipe%2FIt%20spreads%20from%20point%20to%20point
The graph as JSON: https://bbops.live/library/graphs/recipe-it-spreads-from-point-to-point.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointattribute: Point Attribute. Writes a number of its own on every point, under a name you choose.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointneighbours: Point Neighbours. Lets every point take something from the points within "reach" of it.
- pointsend: Points End. The end of a block for points.
- rampgen: Ramp. One ramp, as a picture or as a map.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
