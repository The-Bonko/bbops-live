# fuse: Fuse
Shelf: Points

Points that touch become one: the larger takes the smaller in, and grows by its volume ("as": the cube of the size adds up, as drops of water do) or by its area (as spots of ink do). Of two of the same size the first row stays. The one that is taken in is gone; in a Points block it is free again to be born anew at the source. Between Points Begin and Points End it works every step: drops on a window that run into each other, cells that merge, a crowd of bubbles that pop into larger ones. It looks only "reach" around a point: no two points larger together than that should be able to touch.

## In
- points (points): the points that may fuse
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- touch = 0.8 (0 to 2): how close two points have to be to fuse, as a part of the sum of their sizes: 1 is when their edges meet, less lets them overlap first
- reach = 60 (2 to 1000): how far a point looks for others, in pixels: at least twice the size of the largest point
- as = "volume" (one of volume | area): what adds up: "volume" (the cube of the size, as for drops and balls) or "area" (the square, as for flat spots)
- speed = "mean" (one of mean | fastest): the speed of the point that comes of it: "mean" of both by how much each had, "fastest" the speed of the fastest of them (a running drop goes on at its speed when it takes up one that stood still)
