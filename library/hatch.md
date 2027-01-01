# hatch: Hatch
Shelf: Filter

Draws a picture with lines of ink, as with a pen: the darker a place, the more layers of lines cross over it ("layers", up to four, each at its own angle), and the thicker they are. "wobble" bends the lines as a hand does, "grain" gives the paper a tooth. "colour" on "source" draws the lines in the colours of the picture.

## In
- source (color): the picture to draw
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- spacing = 8 (2 to 80): the distance between two lines, in pixels
- layers = 3 (1 to 4): how many layers of lines may cross: 1 is lines in one direction only, 4 crosses them four ways
- weight = 1 (0 to 2): how thick the lines are where it is darkest: 1 fills half the room between two lines, 2 all of it
- turn = 0 (-90 to 90): turns all layers, in degrees
- gain = 1 (0 to 3): how dark it takes the picture: above 1 more lines come in
- wobble = 0.3 (0 to 1): how much the lines bend, as drawn by hand
- soft = 0.2 (0 to 1): how soft the edge of a line is
- grain = 0.25 (0 to 1): the tooth of the paper: the ink takes less where the paper is high
- colour = "ink" (one of ink | source): "ink": the lines in the colour of "ink". "source": the lines take the colour of the picture
- ink = [0.06,0.07,0.12] (a list of 3): the colour of the ink
- paper = [0.95,0.93,0.88] (a list of 3): the colour of the paper

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (1, the recipes and the smallest first)
- example "Hatch: the coral drawn in crossing lines of ink"
