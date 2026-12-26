# surfacesmooth: Surface Smooth
Shelf: Filter

Melts the balls of a Render Points into one skin: it smooths a depth, and only joins what lies close together in depth, so a drop in front of the rest stays a drop. "normal" is where that skin faces, for a Shade. A colour wired into "source" is smoothed along with it, and comes out of "out". Fluid Surface holds all of it in one node.

## In
- depth (mono): how far the surface is from the camera, in pixels: the depth of a Render Points
- source (color): the colours of that surface, to smooth along with it
- value (color): one more picture of that surface to smooth along with it, drawn the way its colours are: a number of the points as a grey, times how much of a point is there. It comes out of "value" as that number
- every slider with a number, as "p:<name>"

## Out
- depth (mono) "depth"
- normal (color) "normal"
- out (color)
- value (mono) "value"

## Sliders (name = start value, range)
- radius = 30 (0 to 200): how far it smooths, in pixels: about the size of a ball
- join = 60 (1 to 1000): how far two places may lie apart in depth and still melt together, in pixels. Keep it larger than a ball: below that every ball is a surface of its own, with a dark rim, and a high "radius" makes flat blocks of them
- close = 12 (0 to 100): how wide a hole in the skin may be and still be closed, in pixels: the gaps in a thin sheet of drops that fly apart. The outline and loose drops stay as they are. 0 closes nothing
- passes = "3" (one of 1 | 2 | 3 | 4): how many times it goes over the surface, less far each time: more is smoother, and costs more
- grid = "fine" (one of fine | full | half): how fine the surface is worked out; "fine" is as fine as the picture of a Render Points, "half" is for a slow computer
