# curveresample: Curve Resample
Shelf: Curves

Draws every path again through a number of points at equal distances. Few points and "straight" make a polygon of a circle; "smooth" bends through them.

## In
- curves (curves): the curves to work on
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- count = 8 (2 to 2000): points on every path
- between = "straight" (one of straight | smooth): the line from point to point
