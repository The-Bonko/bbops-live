# curvestyle: Curve Style
Shelf: Curves

How curves are painted: a fill, a line along them, or both. "keep" leaves what they had.

## In
- curves (curves): the curves to work on
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- fill = "colour" (one of keep | colour | off): keep the fill there was, give it a colour, or take it off
- fillcolour = [1,0.62,0.3] (a list of 3): the colour inside
- fillalpha = 1 (0 to 1): how much the fill covers
- line = "keep" (one of keep | colour | off): keep the line there was, give it a colour and a width, or take it off
- linecolour = [1,1,1] (a list of 3): the colour of the line
- linealpha = 1 (0 to 1): how much the line covers
- width = 4 (0 to 500): thickness of the line, in pixels
- ends = "round" (one of round | butt | square): how an open line ends
- corners = "round" (one of round | miter | bevel): how two pieces of a line meet

## Used in (1, the recipes and the smallest first)
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
