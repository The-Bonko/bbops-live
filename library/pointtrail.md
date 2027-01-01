# pointtrail: Point Trail
Shelf: Points

Draws the way a point has come: behind every point it puts a row of points on the places where it was, as far back as "seconds". Show them with Render Lines; its "surface" into a Shade gives them light. It works on any points that move: out of a Points block, along a curve, or one that follows the mouse. It has a memory, so it starts at nothing and grows. Every point carries "path" (whose trail) and "along" (0 at the point itself, 1 at the end). For a picture that fades behind anything that moves there is Trail; for lines through a field without a memory there is Strands.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): the points that leave a trail
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- seconds = 1 (0.05 to 20): how long the trail is: the way a point went in this many seconds
- points = "32" (one of 8 | 16 | 32 | 64 | 128): how many points a trail has: more are smoother in a sharp bend and cost as much more. All trails together have at most 1048576
- fade = 1 (0 to 1): how much it fades towards its end: 0 not at all

## Used in (2, the recipes and the smallest first)
- recipe "Trails of light"
- example "Points that draw the way they have come, in ink"
