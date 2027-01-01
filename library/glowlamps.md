# glowlamps: Glow Lamps
Shelf: Light

The parts of a model that glow, as points: one at the middle of every part whose material gives light of itself (the emission of the glTF), the brightest first, at most 8, in the colour of its light and as large as the part. Wire "out" into the "points" of a Light: each becomes a lamp ("lamps" says how many of them), so the lamp of a lighthouse or a lit window lights the ground and the walls around it, in the one Shade, with its falloff ("radius") and its shine. Give the Shade "point shadows" with "mesh shadows" on every lamp for sharp shadows of these lamps. A part that glows casts no shadow of a lamp itself.

## In
- mesh (mesh): the model: the "mesh" of a Mesh In
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- least = 0 (0 to 100): leaves out a part whose light is weaker than this (emission times its strength), so only real lamps light the rest

## Used in (1, the recipes and the smallest first)
- example "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows"
