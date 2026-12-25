# goop: Goop
Shelf: Recipes

Melts points into one soft shape, lit in a studio: wire points into "points" (a Pattern, a Text to Points, the points of a simulation). Every point is a ball as large as the point, and balls that come close flow into each other, with their colours. "smooth" says how far they melt. Inside are a Points to Volume ("as: goop") and a Studio Look: press I to see them, and "Make editable" to change more. "volume" gives the shape itself, for a Volume Combine with other shapes.

## In
- points (points): the points that become goop: each a ball of its own size and colour
- camera (camera): a Camera to look through; without one you look straight from the front
- light (light): more lamps, beside the one of the studio
- every slider with a number, as "p:<name>", but room

## Out
- out (color)
- surface (surface)
- volume (volume)

## Sliders (name = start value, range)
- smooth = 10 (0.1 to 200): how far the balls melt into each other, in pixels
- size = 1 (0 to 20): makes every ball larger or smaller
- floor = 80 (-100 to 200): how low the floor lies, in % of the canvas height
- strength = 2.3 (0 to 10): how bright the lamp is
- fill = 0.5 (0 to 3): how much soft light comes from all around
- material = "soft plastic" (one of none | clay | soft plastic | chrome | glass): what the goop is made of
- color = "points" (one of points | none): "points": the colours of the points, flowing into each other. "none": plain
- resolution = "96" (one of 64 | 96 | 128 | 192): how many cells the box of the goop has each way: more is sharper and heavier
- slices = "32" (one of 16 | 32 | 64): how many layers of that box one point reaches: raise it with "resolution", or when large balls are cut off in depth
- room = 80 (10 to 400) [takes no wire]: how large the box is that holds the goop, in % of the canvas height: what goes out of it is cut off
- ground = [0.9255,0.8863,0.9216] (a list of 3): the colour of the floor

## Presets
- Soft plastic: {}
- Lava: {"smooth":24,"size":1.2}
- Chrome drops: {"material":"chrome","color":"none","smooth":14}
- Clay: {"material":"clay","smooth":6,"fill":0.8}

## Used in
- example "Chrome drops: liquid metal"
- example "Slime: goop on the points of a fluid"
