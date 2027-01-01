# halftone: Halftone
Shelf: Filter

Prints a picture with dots, as a newspaper does: the darker a place, the larger the dot. "mono" is one screen of ink on paper, "cmyk" four screens at four angles that mix to colour, "rgb" three screens of light. Other shapes: squares, diamonds or lines (an engraving).

## In
- source (color): the picture to print
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- size = 12 (3 to 120): the distance between two dots, in pixels
- mode = "mono" (one of mono | cmyk | rgb): "mono": one colour of ink on paper. "cmyk": cyan, magenta, yellow and black on paper. "rgb": red, green and blue light on black
- shape = "round" (one of round | square | diamond | line): the shape of the dot; "line" makes lines that grow thicker where it is dark
- turn = 0 (-90 to 90): degrees: turns all screens (for "mono" it is the angle of the screen, which is 45 by itself)
- gain = 1 (0 to 3): how much ink: above 1 the dots grow together sooner
- soft = 0 (0 to 1): how soft the edge of a dot is
- ink = [0.05,0.05,0.08] (a list of 3): the ink, for "mono"
- paper = [0.96,0.94,0.88] (a list of 3): the colour of the paper, for "mono" and "cmyk"
- background = "paper" (one of paper | clear): "clear": only the dots, nothing behind them

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (1, the recipes and the smallest first)
- recipe "A newspaper print"
