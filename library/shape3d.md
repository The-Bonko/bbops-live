# shape3d: Shape 3D
Shelf: Volume

A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup. It is a distance to its surface at every place, so nothing is stored and it is sharp at every size. Look at it with a Volume Surface and a Shade, cut it with a Volume Slice, join it with a Volume Combine, or let points collide with it (Point Collide). Select it and drag the arrows in the picture to move it, also while a simulation runs.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- shape = "sphere" (one of sphere | box | capsule | torus | cylinder | cup): which solid. A sphere is as wide as "width"; a capsule, a cylinder and a cup stand upright; a cup is open at the top, to hold a Fluid 3D; a torus (a ring, a donut) faces you, with "width" across the whole ring and "depth" as the thickness of its tube, so the hole is width minus twice depth
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- width = 40 (0 to 400): in % of the canvas height
- height = 40 (0 to 400): in % of the canvas height
- depth = 40 (0 to 400): in % of the canvas height
- turn = 0 (-180 to 180): around the upright axis, in degrees
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- roll = 0 (-180 to 180): in the plane of the canvas, in degrees
- round = 0 (0 to 1): rounds the corners and edges of a box
- wall = 4 (0.1 to 100): for a cup: how thick its wall and bottom are, in % of the canvas height
- colour = [0.8,0.8,0.8] (a list of 3): the colour of this shape. A Volume Surface gives it in "surface" and "color", and it shows in mirrors, through glass and in bounced light
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass

## Used in
- recipe "Hair that swings"
- example "Rays: a gold ring in a photo studio"
- example "Displace: a ball becomes a rock, in three steps"
- example "Mesh In: a model of your own in the light"
- example "Weathering: iron letters that rust while you look"
- example "Damage: painted letters with broken edges"
- example "Deform: a word that is wrung, slowly"
- example "Masks: worn paint and dust on a gear"
- example "Glass: a glass b in front of an ink b, on lime"
- example "Caustics: the light that one glass ring bends together, on orange"
- example "Water: clear water that splashes into a blue dish, with the light it bends"
- example "Volumes: a glowing ball inside a dark cloud"
