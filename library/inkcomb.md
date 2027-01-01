# inkcomb: Ink Comb
Shelf: Filter

The pointer pulls colour along the way it moves, most on its own line and less further away, as a stylus pulled through ink on water. Nothing is lost: colour goes round the end of a stroke, so regions keep their area. "tines" pulls several parallel lines at once, a comb. Put it between a Block Begin and a Block End (type color), with a Color Regions on "memory", so the strokes add up and stay sharp.

## In
- source (color): the colour of the step before: the Block Begin
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- when = "pressed" (one of pressed | always): pull only while the pointer is pressed, or whenever it moves
- strength = 1 (0 to 4): how far colour on the line goes along: 1 as far as the pointer moves
- reach = 2.5 (0.1 to 40): how far beside the line it still pulls: half as much at this distance, in % of the shorter side of the canvas
- length = 8 (1 to 60): how long the part of a stroke is that pulls at once, in % of the shorter side
- tines = "1" (one of 1 | 2 | 3 | 5 | 7 | 9): how many parallel lines pull at once
- spacing = 7 (0.5 to 40): how far apart the tines are, in % of the shorter side

## Used in (1, the recipes and the smallest first)
- example "Marbling: drops of ink that push each other into rings, combed by hand"
