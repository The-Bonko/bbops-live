# edgepoints: Points on Edge
Shelf: Points

Puts points on the edge of a picture: where it crosses "level" (the outline of a Shape, of letters, a contour line of a Noise). Every point tries a few short lines at random and stops where one crosses the edge; one that finds no edge is left out. The points have no order along the edge: they are not a path yet.

## In
- source (mono): the picture whose edge is wanted: a Shape, a Text, a Noise
- every slider with a number, as "p:<name>", but count

## Out
- out (points)

## Sliders (name = start value, range)
- count = 4000 (1 to 100000) [takes no wire]: how many points look for the edge
- level = 0.5 (0 to 1): the edge is where the picture crosses this value
- reach = 80 (4 to 600): how long the lines are that look for the edge, in pixels: longer finds an edge more often, shorter spreads the points more evenly
- size = 1.5 (0.5 to 100): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of every point
- seed = 1 (0 to 99): another seed, other places
- spread = 0 (0 to 200): how wide the band of points is, in pixels: 0 is a thin line on the edge, more scatters the points to both sides of it
- soft = 0 (0 to 1): the points at the outside of the band fade: 0 is as bright all across, 1 fades to nothing at the border of the band
