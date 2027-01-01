# pointsmooth: Point Smooth
Shelf: Points
Write "version": 2 beside its "type"

Evens points out over their neighbours, like a blur for points: the place, the size or the colour of a point becomes the average of the points before and after it. Neighbours are the rows next to it, so this works on points that have an order (a line, a circle, a spiral, the rows of a grid). Points on Edge and Scatter have no order: their rows lie all over the canvas, and smoothing them pulls them together instead. Every point reads all its neighbours, so a wide smooth costs that many times the nodes before it.

## In
- points (points): the points to smooth
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- what = "place" (one of place | size | colour | all): what is smoothed
- width = "4" (one of 1 | 2 | 4 | 8 | 16): how many neighbours to each side count
- amount = 1 (0 to 1): 0 leaves the points, 1 is the full average
- ends = "open" (one of open | closed): "closed" for a ring: the last point that is there is next to the first; rows that wait behind it (the spare rows of a Points Begin) are no part of the ring

## Used in (1, the recipes and the smallest first)
- recipe "Differential growth"
