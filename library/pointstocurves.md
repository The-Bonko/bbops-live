# pointstocurves: Points to Curves
Shelf: Curves

Draws lines between points, as curves: a line through them in row order, a line for every path of a Curves to Points, pairs, or a web in which every point is joined to its nearest neighbours. The curves stay sharp: style them with a Curve Style, or draw them with a Rasterize. It works for points that are known before the picture is made: those of a Text, a Point Pattern or a Curves to Points, where they are set out. Points that a simulation moved are on the graphics card, and are not read back (that would make the picture depend on the card).

## In
- points (points): the points to join: those of a Text, a Point Pattern or a Curves to Points
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- join = "in a row" (one of in a row | by path | pairs | web): "in a row": one line through all points, in the order of their rows (a Point Sort changes that). "by path": one line for every path number of a Curves to Points. "pairs": row 1 to row 2, row 3 to row 4. "web": every point to the ones nearest to it
- between = "straight" (one of straight | smooth): the line from point to point
- close = "open" (one of open | closed): "closed" joins the last point to the first
- links = 3 (1 to 8): how many neighbours every point is joined to, at most
- reach = 120 (1 to 2000): no line is longer than this, in pixels
