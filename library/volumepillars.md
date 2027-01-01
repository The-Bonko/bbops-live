# volumepillars: Volume Pillars
Shelf: Volume

A field of pillars standing on the floor, one per cell of a grid, each as high as "height" is bright at its cell: a photo becomes a city of columns, a moving Noise a landscape that rises and falls, a Spectrum a wall of bars. "color" gives every pillar the colour of a picture at its cell. It is a solid as any other: behind it a Volume Surface and a Shade, with shadows and occlusion. What it reads is kept once per cell, so a heavy Noise costs no more than a picture. With many pillars, set the Volume Surface to grid "picture": a coarser grid blurs their many edges into each other.

## In
- height (mono): how high each pillar stands: white is "height", black is "low". It is read at the middle of each cell
- color (color): the colour of each pillar, read at the middle of its cell: wire the same picture in and the city has its colours
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- count = 32 (1 to 256): how many pillars across, and as many deep
- size = 100 (1 to 1000): how wide and deep the whole field is, in % of the canvas height
- height = 40 (0 to 400): how high a pillar stands where "height" is white, in % of the canvas height
- low = 0.02 (0 to 1): how high a pillar stands where "height" is black, as a part of "height"
- fill = 0.8 (0.05 to 1): how much of its cell a pillar fills: 1 touches its neighbours
- form = "round" (one of round | square): "round": columns. "square": blocks
- round = 0.15 (0 to 1): rounds the edges, as a part of the width of a pillar
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- colour = [0.8,0.8,0.8] (a list of 3): the colour of the pillars when nothing is wired into "color"
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- glow = 0 (0 to 50): how much light the shape gives of itself, in its own colour: it shines in the dark, and through the "bounce" of a Shade that has it in its "world" it lights the shapes around it, with soft shadow. 1 is as bright as a white wall in full light

## Used in (1, the recipes and the smallest first)
- example "Volume Pillars: a field of columns that rises and falls with a noise"
