# pointneighbours: Point Neighbours
Shelf: Points

Lets every point take something from the points within "reach" of it. Between Points Begin and Points End it makes a flock: "together" pulls a point to the middle of its neighbours, "align" lets it go the way they go, "apart" keeps "room" between them. With "share" a number of the points spreads from point to point: every point takes the mean of that number among its neighbours, or the highest, a little every step ("rate"). Give a few points a 1 with a Point Attribute in front of the Points Begin and it runs through all of them; a Ramp on that number colours it. A cell of "reach" wide counts eight points: where they crowd closer than that it sees a part of them.

## In
- points (points): the points that look at each other
- every slider with a number, as "p:<name>", but deal

## Out
- out (points)

## Sliders (name = start value, range)
- reach = 80 (2 to 1000): how far a point looks around, in pixels
- within = "plane" (one of plane | space): "plane": only over the canvas, the depth of a point does not count and does not change. "space": in depth as well
- together = 0 (-4000 to 4000): how hard a point is pulled to the middle of its neighbours. Below 0 it flees from them
- align = 0 (0 to 30): how fast a point takes over the speed and the direction of its neighbours: the higher, the more they move as one
- apart = 0 (0 to 20000): how hard a point is pushed away from neighbours that are closer than "room"
- chain = "off" (one of off | 1 | 2 | 3 | 4 | 6 | 8): for a line whose points lie in the order of their rows (differential growth, a rope): a point does not look at this many rows before and after it, its neighbours on the line itself. So "apart" pushes only parts of the line that come near each other, and the line crosses itself less
- room = 24 (1 to 400): for "apart": the room every point wants around it, in pixels
- share = "off" (one of off | mean | highest): "mean": a number of every point goes to the mean of its neighbours, so differences even out. "highest": it goes to the highest among them, so a 1 spreads to all. "off": no number is touched
- name = "value" (text): for "share": the name of the number (a, b, c or d: that number itself)
- kinds = "off" (one of off | 2 | 3 | 4 | 5 | 6 | 8 | 12 | 16): particle life: the points are of this many kinds, and every kind follows or flees every other kind by a rule dealt by chance. One kind chases another that runs from it, a third gathers around both: cells, worms and swarms come of it. The kind of a point is a number from 0 to 1 that it carries (see "kind"), cut in this many parts
- kind = "kind" (text): the name of the number that says of which kind a point is: write it with a Point Attribute on "random" in front of the Points Begin. A Ramp on the same number colours the kinds
- pull = 400 (0 to 8000) [only when kinds is 2 or 3 or 4 or 5 or 6 or 8 or 12 or 16]: how hard the kinds pull at and push each other
- deal = 1 (0 to 99) [takes no wire] [only when kinds is 2 or 3 or 4 or 5 or 6 or 8 or 12 or 16]: deals the rules again: every number is another little world
- rules = "" (text): the rules written out instead of dealt: a line a kind, with for every kind a number from -1 (it flees from it) to 1 (it follows it), such as "1 0.5 -1" for the first of three. A number left out is dealt by chance; empty deals them all. The home of bbops.live writes them from how often families of nodes are used together
- rate = 4 (0 to 60): for "share": how fast a point takes the number over, between Points Begin and Points End. Outside of them it takes it over at once

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"together":60,"align":2,"apart":400}

## Used in (4, the recipes and the smallest first)
- recipe "Differential growth"
- recipe "Flock"
- recipe "It spreads from point to point"
- recipe "Particle life"
