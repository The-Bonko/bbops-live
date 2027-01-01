# celltransform: Cell Transform
Shelf: Filter

Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a thickness and a back. "amount" is how far each cell is: at 0 the picture is whole, at 1 the cell has done all that the sliders say. Wire a Cell Stagger into it and the cells go one after another. A cell stays within its own place: what goes past its edge is cut off there ("fit" makes it small enough to turn). "normal" says where every card faces: wire it with "out" into a Shade and a lamp lights the cards.

## In
- source (color): the picture on the cells. Nothing wired: every cell a grey of its own
- cells (cells): the "cells" of a Tile Pattern, a Cellular Noise, a Cracks or a Line Pattern. Nothing wired: the whole canvas is one cell
- amount (mono): how far every cell is, 0 to 1, read in the middle of the cell: a Cell Stagger, or any mask. It takes the place of the slider
- back (color): what is on the back of a cell that tips over. Nothing wired: the same picture, darker
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)
- normal (color) "normal"
- side (mono) "mask"

## Sliders (name = start value, range)
- amount = 0.2 (0 to 1): how far the cells are, when nothing is wired into "amount": 0 is the whole picture
- picture = "cut up" (one of cut up | in every cell | one colour): "cut up": every cell has its own piece of the picture. "in every cell": each shows the whole picture, small, such as a star. "one colour": a cell takes the colour in its middle, as a mosaic
- gap = 0 (0 to 100): space between the cells, on top of the gap of the pattern: for a Cellular Noise, whose cells touch
- x = 0 (-800 to 800): how far a cell has moved to the right at amount 1
- y = 0 (-800 to 800): how far a cell has moved down at amount 1
- turn = 0 (-720 to 720): how far it has turned in the plane, in degrees
- scale = 1 (0 to 4): how large it is at amount 1: 0 is gone
- fade = 0 (0 to 1): how far it has faded away
- fit = 1 (0 to 1): 1 makes a cell small enough to stay whole while it turns, 0 keeps its size and cuts it off at its edge
- flip = 180 (-1080 to 1080): how far it has tipped over, in degrees: 180 shows the back, 360 the front again
- axis = 0 (-180 to 180): the line it tips around: 0 stands upright, as in a door, 90 lies flat
- vary = 0 (0 to 1): gives every cell another axis: 0 all the same, 1 any way
- thickness = 8 (0 to 400): how thick the cards are
- side = [0.85,0.84,0.8] (a list of 3): the colour of the side of a card
- perspective = 0.4 (0 to 1): 0 is seen from far away, 1 from close by
- shade = 0.6 (0 to 1): how much darker a card is when it faces away from you. Set it to 0 when a Shade lights the cards

## Presets
- Cards: {"flip":180,"thickness":10}
- Blocks: {"flip":90,"vary":1,"thickness":60,"perspective":0.6}
- Away: {"flip":0,"turn":120,"scale":0}
- Motif: {"picture":"in every cell","flip":0,"turn":360,"fit":0}

## Used in (8, the recipes and the smallest first)
- recipe "Rings of tiles"
- recipe "A mosaic"
- recipe "Blocks in the light"
- recipe "Glass that follows its points"
- recipe "A blind that turns to another picture"
- recipe "Tiles that turn over"
- example "Neighbours: every letter has its own piece of ground"
- example "Tiles: a wall that turns over into another picture"
