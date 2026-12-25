# swatchgraph: Swatch Graph
Shelf: Recipes

A graph that falls: every row of the table is a disc with its label, joined by a soft wire to the row that "to" names (counted from 1, 0 is none). They fall, hang on each other, bump and pile up, and in Play you can take one and throw it. A column "colour" paints the discs, "label" is written on them. Inside are a Table, Links, a Points block with a Hold Together on "links" and a Point Relax, and Link Lines with a Render Lines: press I to see them, and "Make editable" to change more.

## In
- pos (vector): where the hand is that takes hold, from 0 to 1 over the canvas: a finger of a Hand Tracker. Without it that is the mouse
- press (mono): above 0.5 the hand holds on. Without it that is the button of the mouse
- every slider with a number, as "p:<name>", but letters

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- rows = "label, colour, to\n#DBF54C, #DBF54C, 0\n#F46B59, #F46B59, 1\n#63CBDA, #63CBDA, 1\n#192652, #192652, 2\n#9FA976, #9FA976, 2\n#DBDAED, #DBDAED, 3\n#DBF54C, #DBF54C, 3\n#3C486F, #3C486F, 4\n#FF8575, #FF8575, 5\n#3EA9B8, #3EA9B8, 5\n#BDD634, #BDD634, 6\n#39456A, #39456A, 7\n#52C6D7, #52C6D7, 8\n#F46B59, #F46B59, 9\n#D8D7EB, #D8D7EB, 10\n#CBE82B, #CBE82B, 11\n#47C2D4, #47C2D4, 12\n#1A2856, #1A2856, 13" (text): one disc a line: "label" is written on it, "colour" paints it, "to" is the row it hangs on (from 1; 0 is none). More columns may stand there
- small = 16 (2 to 400): the radius of the smallest disc, in pixels
- large = 38 (2 to 400): the radius of the largest disc, in pixels
- weight = 1 (-4 to 6): how hard they fall; below 0 they float up
- stretch = 0.15 (0 to 1): how far the wires give: 0 is rods, more is springs
- bounce = 0.15 (0 to 1): how much they bounce off each other
- grab = 60 (0 to 1000): how large the hand is that takes hold, in pixels: 0 is none
- ties = "ropes" (one of ropes | rods): "rods" keep their length both ways, "ropes" only keep the discs from going further apart
- floor = "box" (one of box | floor | none): what they lie in: a box as large as the canvas, a floor, or nothing
- calm = 0.4 (0 to 20): how soon they come to rest
- wind = 0 (0 to 2000): soft gusts to the side that come and go, in pixels per second per second at their strongest: a little of it keeps a mobile alive
- hook = "none" (one of none | first row): "first row" hangs the first row on a hook at the top of the canvas, and all the rest on it: a mobile. Give it no "to"
- thread = 0 (0 to 2000): how long every wire is, in pixels. 0: as far apart as the discs start
- wire = "wire" (one of wire | sag | straight): "wire" leaves a disc and arrives upright, as a cable; "sag" hangs; "straight" is straight
- bend = 0.6 (0 to 2): how far a wire bends or hangs
- width = 1.5 (0 to 40): how wide the wires are, in pixels
- labels = "on" (one of on | off): the label of every row, written on its disc
- letters = 1.3 (0.3 to 20) [takes no wire]: the size of the labels, in % of the canvas height
- ink = [0.07,0.07,0.09] (a list of 3): the colour of the labels on light discs; on dark discs they are white
- font = "ui-monospace, Consolas, monospace" (text): a font family as in CSS

## Used in
- example "A mobile: discs that hang from one hook"
- example "The library as a graph that falls: groups and their nodes"
