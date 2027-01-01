# fallingboxes: Falling Boxes
Shelf: Recipes

Boxes that fall, tumble and pile up, and in Play you can take one with the mouse and throw it. Every box is a square of points that a Hold Shape keeps in its shape, and a Point Relax keeps the boxes out of each other. Inside are a Point Pattern and a Point Code that lay out the boxes, a Points block with Point Force, Point Grab, Point Relax and Hold Shape, and a Render Points with square points: press I to see them.

## In
- pos (vector): where the hand is that takes hold, from 0 to 1 over the canvas: a finger of a Hand Tracker. Without it that is the mouse
- press (mono): above 0.5 the hand holds on. Without it that is the button of the mouse
- every slider with a number, as "p:<name>", but boxes, seed

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- boxes = 24 (1 to 2000) [takes no wire]: how many boxes fall
- small = 40 (4 to 800): the width of the smallest box, in pixels
- large = 90 (4 to 800): the width of the largest box, in pixels
- weight = 1 (-4 to 6): how hard they fall; below 0 they float up
- stiff = 1 (0 to 1): how well a box keeps its shape: 1 is wood, 0.1 is jelly
- bounce = 0.1 (0 to 1): how much they bounce off each other
- grab = 50 (0 to 1000): how large the hand is that takes hold, in pixels: 0 is none
- side = "4" (one of 3 | 4 | 5 | 6): how many points a box has along a side: more keeps it out of others better and costs more
- floor = "box" (one of box | floor): what they lie in: a box as large as the canvas, or a floor
- calm = 0.3 (0 to 20): how soon they come to rest
- seed = 1 (0 to 999) [takes no wire]: other sizes, places and colours
- colour1 = [0.86,0.96,0.3] (a list of 3): the first colour of the boxes
- colour2 = [0.96,0.42,0.35] (a list of 3): the second colour
- colour3 = [0.39,0.8,0.85] (a list of 3): the third colour
- colour4 = [0.86,0.85,0.93] (a list of 3): the fourth colour

## Used in (1, the recipes and the smallest first)
- example "Boxes that fall, tumble and stack up"
