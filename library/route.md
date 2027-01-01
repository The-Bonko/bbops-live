# route: Route
Shelf: Points

The shortest way from every start point to the goal, as a row of points. Wire the "distance" of a Distance into it (method "fast" follows a goal that moves at once) and points into "starts", for example a Scatter; show it with Render Points. The goal is the "seed" of that Distance, and its "cost" is the ground the ways go around. "progress" makes the routes grow: give it keys, a Drive or a wire. Every point carries numbers of its own, for a Point Style: "id" (which route, the first is 0), "u" (0 at the start, 1 at the goal) and "cost" (the distance that is left). At most 512 routes; more starts are left out.

## In
- distance (mono): how far the goal is, at every place: the "distance" of a Distance. The routes run to where it is 0
- starts (points): where the routes start: every point is a route
- direction (vector): the way to go at every place, for example the "direction" of the same Distance. Without it the node finds the way downhill by itself. Only with directions "free"
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- progress = 1 (0 to 1): how much of the routes is there: 0 is nothing, 1 is all of it
- grow = "together" (one of together | at one speed | from the goal): what "progress" counts. "together": every route arrives at the same moment. "at one speed": all run equally fast, so short ones arrive first. "from the goal": the routes grow out of the goal, like a tree
- directions = "free" (one of free | 8 | 4): "free" runs at any angle; "8" (straight and diagonal) and "4" (only across and up and down) run from cell to cell, with corners. Set the same on the Distance
- gap = 6 (1 to 60): the distance between two points, in pixels
- points = "256" (one of 64 | 128 | 256 | 512 | 1024): the most points a route can have. A route that is longer than this many times "gap" stops on the way
- smooth = 0 (0 to 1): rounds the corners; a lot of it cuts them off
- size = 2 (0 to 100): radius of a point, in pixels
- paint = "one colour" (one of one colour | of the start): the colour of a point: your own, or that of the start of its route
- colour = [1,1,1] (a list of 3): the colour of every point

## Used in (1, the recipes and the smallest first)
- example "Routes: the shortest ways over the hills"
