# curvestopoints: Curves to Points
Shelf: Curves

Puts points on curves at equal distances, in order: the first point is at the start of the first path, the last one at the end of the last. Wire them into Render Points, a Points block or Point Buttons. Each point carries two numbers of its own: "along" is how far along its path it is (0 to 1), "path" is the number of that path (Point Style reads them). Its normal points out of the shape.

## In
- curves (curves): the curves to work on
- every slider with a number, as "p:<name>", but count

## Out
- out (points)

## Sliders (name = start value, range)
- count = 200 (1 to 65536) [takes no wire]: how many points in all
- divide = "by length" (one of by length | same for every path): how the points are divided over the paths
- shift = 0 (-100 to 100): moves the points along their path; 1 is once around
- turn = "along" (one of along | none): "along" turns every point the way its path runs (you see it with a stamp)
- size = 4 (0 to 200): radius of a point, in pixels
- paint = "of the curve" (one of of the curve | one colour): the colour of a point
- colour = [1,1,1] (a list of 3): the colour of the points
