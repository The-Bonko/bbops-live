# pointinsert: Point Insert
Shelf: Points

Between Points Begin and Points End: wherever two points after each other on a line are further apart than "longest", a new point comes in the middle, in the row right after the first. So a line that is pushed apart grows longer and finer as it goes: put a Point Neighbours behind it that keeps the points apart, and a Point Smooth that keeps the line smooth, and it folds up as a coral or a brain (differential growth). The points stay in the order of their rows, so Point Smooth, Links on "chain" and Render Lines work on them as they do on any line. It needs room: a Points Begin on "as source" with "spare" rows behind the source; when they are full it stops.

## In
- points (points): the points of a line, in their order, as the Points Begin gives them
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- longest = 12 (0.5 to 400): a piece of the line that is longer than this, in pixels, is cut in two
- ends = "open" (one of open | closed): "closed" for a ring (a Circle, a Shape): the last point that is there and the first are a piece of the line as well, and it is cut when it grows too long; the new point comes right after the last one. One ring: a path does not close each of its parts

## Used in (1, the recipes and the smallest first)
- recipe "Differential growth"
