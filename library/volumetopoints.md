# volumetopoints: Volume to Points
Shelf: Points

Points in a volume, or on its surface, live: as many tries as "count" in a box (tab Box), and those inside the shape are kept ("inside"), or every try is moved onto the surface along the way the distance grows ("surface", with the normal there). With the colour of the volume where it has one. For a Points block that starts from the shape, sand that fills a letter, dust on the skin of a rock. When the volume moves or changes, the points follow at once.

## In
- volume (volume): the volume: a Shape 3D, an Extrude, a Volume Combine, any volume
- every slider with a number, as "p:<name>", but count, shell

## Out
- out (points)

## Sliders (name = start value, range)
- count = 4000 (1 to 1048576) [takes no wire]: how many points try a place (inside: about the part of the box the shape fills is kept)
- on = "inside" (one of inside | surface): "inside": the tries inside the shape, "surface": every try moved onto the surface (a try far from it lands where the surface is nearest)
- shell = 100 (0.1 to 400) [takes no wire] [only when on is surface]: for "surface": only tries nearer to the surface than this, in % of the canvas height (smaller: more even over a shape that fills little of its box)
- size = 2 (0.5 to 100): radius of a point, in pixels
- colours = "volume" (one of volume | own): "volume": the colour of the volume there (white without one), "own": "colour" for all
- colour = [1,1,1] (a list of 3): for "own": the colour of every point; for "volume": times this
- seed = 1 (0 to 99): another seed, other places
- x = 50 (-100 to 200): the middle of the box the points are tried in, in % of the width of the canvas
- y = 50 (-100 to 200): its middle, in % of the height
- z = 0 (-200 to 200): how far towards you, in % of the height
- width = 100 (1 to 400): how wide the box is, in % of the canvas height: as small as the shape makes the most of the tries
- height = 100 (1 to 400): how tall
- depth = 100 (1 to 400): how deep

## Used in (1, the recipes and the smallest first)
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
