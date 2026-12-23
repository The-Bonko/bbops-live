# rendercells: Render Cells
Shelf: Points

Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it goes, with its size and turn. Wire the same "cells" into both. A piece is a card with a thickness: "tumble" tips it over as it gets further from home. A later point lies over an earlier one. The pattern has to stand still, because a piece is cut out of it anew in every picture.

## In
- points (points): the points of a Cells to Points, after anything that moves them
- cells (cells): the "cells" of a Tile Pattern, a Cellular Noise, a Cracks or a Line Pattern. Nothing wired: the whole canvas is one cell
- source (color): the picture that is cut up. Nothing wired: pieces in the colour of their point
- back (color): what is on the back of a piece. Nothing wired: the same picture, darker
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- scale = 1 (0 to 10): makes every piece larger or smaller; at 1 a point that has not changed gives a piece that fits
- gap = 0 (0 to 200): takes this much off the edges, in pixels, so there is room between the pieces
- tumble = 120 (-3600 to 3600): how far a piece has tipped over once it is its own size away from home, in degrees. 0 keeps it flat
- turn = 40 (-3600 to 3600): the same in the plane of the canvas: how far it has turned, half of the pieces to the left and half to the right
- thickness = 12 (0 to 400): how thick a piece is, in pixels
- unit = "pixels" (one of pixels | %): what "gap" and "thickness" counts in: pixels, or % of the shorter side of the canvas (the height of a wide one, the width of a phone in portrait), so it looks the same on every canvas (1 is about 11 pixels on a canvas of 1920 by 1080)
- side = [0.85,0.84,0.8] (a list of 3): the colour of the edge of a piece
- perspective = 0.4 (0 to 1): how strongly the part of a piece that comes near looks larger
- shade = 0.6 (0 to 1): makes a piece darker as it turns away from you

## Used in
- recipe "A floor that falls where you click"
- recipe "Letters that break where you click"
- recipe "A picture that breaks into pieces"
- recipe "Glass that breaks and falls"
- example "Cracks: break through a palette of glass"
- example "A photo that cracks and falls in a heap of shards"
