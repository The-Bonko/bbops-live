# pointvalue: Point Value
Shelf: Points

Gives a number of the point a picture is drawn at, so every copy can be another shape. Put it in the picture that goes into the "stamp" of a Render Points and wire it into a slider: the "depth" of a Star that opens, the "pick" of a Switch that chooses between shapes, the "time" of a Keys. "by" picks the number: "name" is one a node wrote on the points (the "t" of a Stagger), "row" runs from 0 at the first point to 1 at the last, "random" is a chance per point. "low" and "high" say what 0 and 1 become; an overshoot goes past them. Outside a stamp there is no point, and it gives what "alone" makes of it. A node that keeps its picture (a Blur, a Trail) works it out once for all points: put that behind the Render Points.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- by = "name" (one of name | row | random | size | speed | age): the number of the point: one by its name, its place in the row (0 to 1), a chance (0 to 1), its size in pixels, its speed in pixels per second, or how far it is in its life
- name = "t" (text): the name of the number, as a Stagger or a Point Attribute writes it
- low = 0 (-1000 to 1000): what 0 becomes
- high = 1 (-1000 to 1000): what 1 becomes
- alone = 0.5 (0 to 1): the number while there is no point, when you look at the shape by itself: 0 gives "low", 1 gives "high"

## Used in (2, the recipes and the smallest first)
- recipe "Shapes that open one after another"
- example "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again"
