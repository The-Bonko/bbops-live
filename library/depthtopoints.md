# depthtopoints: Depth to Points
Shelf: Points

Puts a point at every place of a depth, so a flat picture stands in space: look at it through a Camera. Wire the picture into "source" for its colours. The points face the way the surface does. With the depth of a Render Points the points land where those stood, whatever Camera it was seen through.

## In
- depth (mono): a nearness (a Live Depth) or a depth in pixels (a Render Points); see "reads"
- source (color): the colours of the points; a place that is empty gets no point. Nothing wired: white
- mask (mono): where points may come: none where it is below 0.5
- every slider with a number, as "p:<name>", but count

## Out
- out (points)

## Sliders (name = start value, range)
- count = 20000 (1 to 65536) [takes no wire]: how many points at most, in even rows over the canvas
- size = 3 (0.5 to 100): radius of a point, in pixels
- reads = "auto" (one of auto | nearness | depth): what comes in: a nearness (0 is far, 1 is near: a Live Depth, or any picture as a height) or a depth in pixels (a Render Points, a Fluid Surface). "auto" goes by what the wire says it is
- near = 0.7 (0.05 to 4): how far away a nearness of 1 is: 1 is in the canvas, 0.5 is halfway between you and the canvas
- far = 1.6 (0.1 to 20): how far away a nearness of 0 is: 1 is in the canvas, 2 is as far behind it as you are in front
- spread = "straight" (one of straight | as a lens): "straight" puts every point right behind its place in the picture, a relief. "as a lens" spreads what is far, as it was in front of the camera that took the picture: through a Camera that looks straight ahead you then see the picture itself. The depth of a Render Points through a Camera always goes back to where it was

## Used in (1, the recipes and the smallest first)
- example "Live Depth: the picture of your camera as points in space"
