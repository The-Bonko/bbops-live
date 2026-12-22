# volumelookup: Volume Lookup
Shelf: Volume

Asks a volume at another place than where you are. "on the shape": at the nearest place on the surface of "shape", so a pattern lies on that shape and reaches straight out of it and into it (spots that become stems, a colour that stays with where something stands). "one height": at the same height everywhere, so the volume becomes columns that run up and down. It asks "shape" seven times: use a Cache or a Block Begin for it.

## In
- volume (volume): the volume that is asked: a Noise in space, the smoke or the shape of another block
- shape (volume): the shape whose surface says where: not needed for "one height"
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- at = "on the shape" (one of on the shape | one height): "on the shape": the nearest place on the surface of "shape". "one height": the place at "level", straight above or below you
- level = 50 (-100 to 200): for "one height": the height that is asked, in % of the canvas height from the top
