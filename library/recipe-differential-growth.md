# Differential growth

A ring of points in a Points block that grows: Point Insert puts a new point in every piece longer than "longest", Point Neighbours keeps the points "room" apart but leaves their own neighbours on the line alone ("chain"), and Point Smooth keeps the line smooth, so it has to fold without crossing itself. Both Point Insert and Point Smooth are on "closed": the ring has no seam. "spare" on the Points Begin is how far it can grow.

Open it: https://bbops.live/studio/?open=recipe%2FDifferential%20growth
The graph as JSON: https://bbops.live/library/graphs/recipe-differential-growth.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointinsert: Point Insert. Between Points Begin and Points End: wherever two points after each other on a line are further apart than "longest", a new point comes in…
- pointneighbours: Point Neighbours. Lets every point take something from the points within "reach" of it.
- pointsmooth: Point Smooth. Evens points out over their neighbours, like a blur for points: the place, the size or the colour of a point becomes the average of the…
- pointsend: Points End. The end of a block for points.
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
