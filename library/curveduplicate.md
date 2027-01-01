# curveduplicate: Curve Duplicate
Shelf: Curves

Copies curves in a grid, a ring, a line, or along another curve. The middle of the canvas is the middle of a copy, so keep the original there. Under Copies the copies change one after the other: with "change" on "per copy" every copy differs that much from the one before it, so a higher count gives more of them and the others stay as they are. "delay" lets every copy run behind the one before it. With "points" the copies stand on the points of a Table, a Text, a Layout or a Point Pattern, wherever the original is, and a number of each point can say how large its copy is: a box becomes bars, an icon a pin on a map.

## In
- curves (curves): the curves to work on
- along (curves): for the pattern "curve": the copies stand on the first path in here
- points (points): for the pattern "points": a copy on each of these. They have to be known before the picture is made: those of a Table, a Text, a Layout, a Point Pattern, a tracker or a Curves to Points
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- pattern = "ring" (one of grid | ring | line | curve | points): where the copies stand
- columns = 5 (1 to 200): copies next to each other
- rows = 3 (1 to 200): copies below each other
- count = 12 (1 to 5000): how many copies
- gapx = 20 (-200 to 200): from one copy to the next, sideways, in % of the canvas height
- gapy = 20 (-200 to 200): from one copy to the next, downwards, in % of the canvas height
- radius = 30 (-300 to 300): of the ring, in % of the canvas height
- arc = 360 (-360 to 360): the part of the ring that is used, in degrees
- follow = "on" (one of on | off): "on" turns every copy along with the ring or the curve
- by = "" (text): the number of a point that says how large its copy is, such as the "value" of a Table. Empty: as large as the original
- way = "both" (one of both | up | sideways | from the axis | their size): which way a copy grows with that number: as a whole, only in height, or only in width. "from the axis" makes it as long as the way from the axis of a Table to its point: bars. "their size" gives it the "width" and "height" of its point: a box around every block of a Layout
- stands = "bottom or left" (one of bottom or left | middle | top or right): which side of the copy stands on the point. A number below 0 grows the other way
- corners = "keep" (one of keep | stretch): "keep" leaves the ends as they are and only makes the middle longer, so a round bar stays round. "stretch" pulls everything along
- full = 0 (0 to 1000000): the number at which a copy is as large as the original. 0: the largest there is
- room = 0 (0 to 2): how much of the space between two points a copy takes, so it fits however many there are. 0 leaves it as it is
- ink = "their own" (one of their own | of the points): the colour of the copies: that of the original, or that of its point
- change = "at the last" (one of per copy | at the last): "per copy": what you set below is the step from one copy to the next, so more copies go on from there. "at the last": it is reached at the last copy, so more copies lie closer together
- turn = 0 (-3600 to 3600): degrees a copy is turned from the one before it (or the last copy as a whole)
- size = 1 (0 to 20): the size of the second copy (or of the last): 1 is like the first. Above 1 every next copy grows by as much, below 1 it is that part of the one before it
- opacity = 1 (0 to 1): the opacity of a copy next to the one before it (or of the last copy)
- tint = 0 (0 to 1): how far a copy goes to the colour below from the one before it (or the last copy as a whole)
- colour = [0.3,0.6,1] (a list of 3): the colour the copies go to
- delay = 0 (-10 to 10): seconds every copy runs behind the one before it (for an original that moves)

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"change":"per copy"}

## Used in (3, the recipes and the smallest first)
- recipe "Words along a shape that you pull"
- example "Type rays: words that stream out from the middle"
- example "Rubber: rings of words that you pull open"
