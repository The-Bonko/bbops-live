# tiles: Tile Pattern
Shelf: Generate

Tiles in ten layouts: 1 inside a tile and 0 in the gaps. "split" cuts tiles in two again and again. Every layout has the same outputs, so another one keeps the wires behind it: "distance" is how far a place is from the edge of its tile, in pixels, negative inside, "id" a random number from 0 to 1 for every tile, "centre" where the middle of the tile is on the canvas (0 to 1, as the "pos" of a Pointer), "size" how wide and high it is in pixels, and "place" where you are inside the tile (0 to 1). "cells" is all of that on one wire, for a Cell Stagger or a Cell Transform. With a "flow" wired in the rows follow it: cobbles around a logo, parquet that bends along a photo.

## In
- density (mono): for the layout "split": where this is 1 tiles are cut as "chance" says, where it is 0 only the first two cuts are made. It is read in the middle of a tile
- flow (vector): a direction at every place (an Edge Flow of a photo, the curl of a Slope around a logo) that the rows of tiles follow, bending with it and breaking where it turns, as cobbles laid around a square. "turn" turns them against it. "split" and "polar" ignore it. "id" stays one number per tile; "centre" is right where the flow runs straight and close where it bends
- every slider with a number, as "p:<name>", but planks, levels, chance, uneven, smallest, swing, speed, phase

## Out
- out (mono) "mask"
- distance (mono)
- id (mono)
- cells (cells)
- centre (vector)
- size (vector)
- place (vector)

## Sliders (name = start value, range)
- layout = "brick" (one of brick | grid | herringbone | basket | windmill | hopscotch | hexagon | triangle | split | polar): how the tiles lie: "polar" is rings around the middle, each cut in wedges; "brick" and "grid" by width and height, "herringbone" and "basket" are planks, "windmill" is planks around a small square, "hopscotch" large and small squares, then hexagons, triangles, and "split": every tile cut in two again and again
- width = 120 (8 to 800): the width of a tile (the length of a plank, the side of a triangle, the first tile that is split, how wide a ring is)
- height = 60 (8 to 800): the height of a tile
- gap = 6 (0 to 60): the space between tiles
- shift = 0.5 (0 to 1): how far every other row moves, in tiles ("polar": how far every next ring is turned, in wedges)
- turn = 0 (-180 to 180): degrees
- round = 0 (0 to 1): how round the corners are
- wedges = 12 (1 to 96) [only when layout is polar]: how many wedges a ring is cut in
- planks = 3 (2 to 8) [takes no wire] [only when layout is herringbone or basket]: how many times as long as wide a plank is
- levels = 6 (0 to 10) [takes no wire] [only when layout is split]: how often a tile may be cut in two. Between two whole numbers the last cut opens, so with keys the tiles grow out of each other
- chance = 0.8 (0 to 1) [takes no wire] [only when layout is split]: how likely a tile is to be cut again after the first two cuts: low leaves large tiles among the small ones
- uneven = 0.7 (0 to 1) [takes no wire] [only when layout is split]: 0 cuts through the middle, 1 anywhere
- smallest = 12 (2 to 400) [takes no wire] [only when layout is split]: a side that would become shorter than this is not cut
- cuts = "two" (one of two | five) [only when layout is split]: "two" cuts a tile in two, "five" at once in five: a tile in the middle and four around it, as the blades of a windmill
- path = "wave" (one of wave | wander) [only when layout is split]: how a cut swings: to and fro as a wave, or "wander", a path that never quite comes back the same
- swing = 0.5 (0 to 1) [takes no wire] [only when layout is split]: how far the cuts go to and fro, each in its own time
- speed = 0 (-3 to 3) [takes no wire] [only when layout is split]: how fast the cuts swing, in rounds per second: 0.25 is back where it began after 4 seconds, without a jump
- phase = 0 (-100 to 100) [takes no wire] [only when layout is split]: where in their round the cuts are: 1 is all the way round. For keys or a wire
- seed = 0 (0 to 99): another seed gives every tile another "id", and with "split" other tiles
- tidy = 0.9 (0 to 1): with a "flow": 0 lets the rows shift and break often, as cobbles laid by hand; 1 keeps them whole where the flow runs straight

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in
- recipe "Slope blur"
- recipe "Height blend"
- recipe "Rings of tiles"
- recipe "Recursive grid"
- recipe "Tiles that turn over"
- recipe "Blocks in the light"
- recipe "A floor that falls where you click"
- recipe "Worn edges"
- example "Point Tracker and Corner Pin: a poster that sticks to a wall that moves"
- example "Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile"
- example "Tiles: a wall that turns over into another picture"
- example "Cobbles: rows of tiles that bend around a word, laid along the flow of its outline"
