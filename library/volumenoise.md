# volumenoise: Volume Noise
Shelf: Volume

A solid made of a noise itself: every place where the noise is below "level" is rock, so there is no shape underneath and it never ends. Put a Camera inside it and fly through a cave, or wire a Shape 3D or an Extrude into "inside" for a coral, a sponge or a stone in that form. "walls" keeps only thin walls around the level, with open rooms on both sides. "gyroid" is waves that run into each other, "simplex" round lumps, "worley" round cells (bubbles, froth, a cheese with holes); "type" folds every layer into heaps (billow) or sharp ridges (ridged); "push" lets every finer layer follow the coarser ones, for folded rock. Behind it a Volume Surface and a Shade, and a Volume Displace or a Volume Combine (holes from a Volume Repeat) as for any solid. Many layers and a small "scale" are steep, and a ray then takes many steps: raise "steps" of the Volume Surface, and lower "careful" when holes show.

## In
- inside (volume): optional: a solid the noise only fills, as a mould. Without it the noise fills all of space
- every slider with a number, as "p:<name>", but depth, whole

## Out
- out (volume)

## Sliders (name = start value, range)
- noise = "gyroid" (one of gyroid | simplex | worley): "gyroid": waves that run into each other, the walls of a sponge, a membrane or a cave. "simplex": round lumps, as a Volume Displace has. "worley": cells, one point in each, and the noise is highest at the points: on "solid" what is left is the froth between round bubbles (raise "level" for thicker walls), on "walls" the skins of the bubbles, and "carve" eats round pits into the shape. It costs more than the others, about three times a gyroid: few "layers"
- fill = "solid" (one of solid | walls): "solid": all that is below "level" is rock. "walls": only what is near "level", as thin walls with rooms on both sides (a sponge, bone, foam)
- scale = 30 (1 to 1000): how large the coarsest layer is, in % of the canvas height
- layers = "3" (one of 1 | 2 | 3 | 4 | 5 | 6): how many layers, each half as large and half as strong as the one before it: more is rougher, and every one costs a noise per step of every ray
- type = "smooth" (one of smooth | billow | ridged): "smooth": every layer as it is. "billow": every layer folded at its middle, so they pile up into soft heaps with sharp seams between them, as the Noise in 2D does; with "push" and many layers a gyroid becomes spray and foam. "ridged": folded the other way, sharp ridges with soft valleys between them: veins, cracks and creases, and with "carve" thin grooves cut into the shape
- range = "own" (one of own | full) [only when noise is simplex or worley]: how far simplex and worley reach. "own": as they come, which is much less far than a gyroid, so the same "level" eats less of them, as older graphs have it. "full": spread over the whole range as a gyroid is, so the three kinds are alike under one "level" and one "depth": deeper holes and more contrast. A new Volume Noise has it on full
- mould = "fill" (one of fill | carve): what the shape in "inside" does. "fill": the noise only fills it, as a mould. "carve": the shape stays whole and the noise eats into its surface, as deep as "depth" where the noise is highest: a ball of spray, a stone worn into
- depth = 20 (0 to 200) [takes no wire] [only when mould is carve]: for "carve": how deep the noise eats into the shape at most, in % of the canvas height. Deep holes take a ray many steps: when parts go missing, set "stop" of the Volume Surface to skin, or raise its "steps". Deeper than the shape is thick, the noise eats right through it and the holes are real
- whole = 0 (0 to 1) [takes no wire] [only when mould is carve]: for "carve": the part of the noise that leaves the shape as it is. 0: the noise eats wherever it is above its lowest. 0.25: where the noise is low the skin of the shape stays whole, smooth between the holes, and the holes are less deep
- level = 0 (-1 to 1): where the surface lies in the noise: higher is more rock and narrower rooms, lower more air
- wall = 0.08 (0.005 to 1): for "walls": how thick the walls are, in the units of the noise
- push = 0 (0 to 3): every finer layer is pushed aside by what the layers before it add up to, so the fine ones follow the coarse ones: folded, flowing rock. 0 is off. It makes the noise steeper: lower "careful" when holes show
- speed = 0 (0 to 10): how fast the rock changes where it is: 0 stands still
- seed = 0 (0 to 1000): another number is another rock
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- stretchX = 1 (0.05 to 20): draws the pattern out from left to right: 3 is three times as long
- stretchY = 1 (0.05 to 20): the same up and down: below 1 gives layers of rock that lie flat
- stretchZ = 1 (0.05 to 20): the same from front to back: above 1 is a tunnel that runs into the distance
- careful = 1 (0.1 to 1): makes a ray take smaller steps: lower it when the solid shows holes or rings, which "push" and many layers can cause
- bound = "plain" (one of plain | tight): how this noise answers a ray. "plain": as older graphs have it. "tight": it also says about how far its skin really is, so the shadows and the occlusion of a Shade that has it as "world" see the shape the camera sees, where they else lay a haze of shadow over it; and for "carve" a ray may step up to 2.5 times as far where a hole is deep, so fewer steps run out. With "stop" of the Volume Surface on skin the shape is the same. A new Volume Noise has it on tight
- colour = [0.8,0.8,0.8] (a list of 3): the colour of the solid. A Volume Surface gives it in "surface" and "color"
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- glow = 0 (0 to 50): how much light the shape gives of itself, in its own colour: it shines in the dark, and through the "bounce" of a Shade that has it in its "world" it lights the shapes around it, with soft shadow. 1 is as bright as a white wall in full light

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"bound":"tight","range":"full"}

## Used in
- example "Volume Noise: a coral of gyroid walls inside a ball, lit from the sky"
- example "Hatch: the coral drawn in crossing lines of ink"
- example "Soft spray: a ball eaten by folded gyroid noise, turned with the mouse"
- example "Froth: a ball of bubble skins from worley cells, turned with the mouse"
